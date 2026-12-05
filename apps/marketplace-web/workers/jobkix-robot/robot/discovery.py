"""Runtime-observed discovery using the existing session, budget and checkpoint."""
from __future__ import annotations
import hashlib,re,json
from urllib.parse import urlsplit,parse_qs
from lxml import html,etree
from .smart_extract import link,postings,fold,text,visible,enrich,is_apply,same_page
from .contracts import RobotFailure
from .security import permitted

MARKER="R28_NATIVE_DISCOVERY:"
JOB_ROUTE=re.compile(r"/(?:jobs?|job-details?|vacanc(?:y|ies)|positions?|requisitions?|detail|careers)/(?:[^/?#]+/)*[^/?#]+/?$",re.I)
GENERIC=re.compile(r"^(jobs?|careers?|search|all|list|listing|opportunities|open positions|view all|see all|home|details|next|previous|apply(?: now)?)$",re.I)
NEXT=re.compile(r"^(next(?: page)?|suivant(?:e)?|page suivante|weiter|siguiente|volgende|التالي|الصفحة التالية|›|»)$",re.I)

def tree_of(markup):
    try:return html.fromstring(markup)
    except (ValueError,etree.ParserError):return None

def job_path(href):
    u=urlsplit(href);last=u.path.rstrip("/").split("/")[-1]
    if re.fullmatch(r"(?:search|all|list|listing|index|home|careers|jobs|opportunities|apply|login|register|privacy|about|contact|[a-z]{2})",last,re.I):return False
    return bool(JOB_ROUTE.search(u.path) or any(k.lower() in ("jobid","job_id","gh_jid","requisitionid","vacancyid") for k in parse_qs(u.query)))

def discover(markup,base):
    tree=tree_of(markup)
    if tree is None:return [],""
    found={}
    for job in postings(tree):
        url=link(job.get("url"),base);title=job.get("title")
        if url and not same_page(url,base) and isinstance(title,str) and title.strip():found[url]=title.strip()
    for el in tree.xpath("//a[@href]")[:5000]:
        if not visible(el):continue
        href=link(el.get("href"),base);title=text(el)
        if not href or same_page(href,base) or not job_path(href) or is_apply(title):continue
        if GENERIC.fullmatch(fold(title)):
            parents=el.xpath("ancestor::article[1]|ancestor::li[1]|ancestor::*[@role='listitem'][1]")
            headings=parents[0].xpath(".//h2|.//h3|.//h4") if parents else []
            title=text(headings[0]) if len(headings)==1 else ""
        if len(title)>=3 and not GENERIC.fullmatch(fold(title)):found.setdefault(href,title[:240])
    nxt=[]
    for el in tree.xpath("//a[@href]|//link[@rel='next'][@href]")[:5000]:
        if el.tag!="link" and not visible(el):continue
        if "next" not in (el.get("rel") or "").lower().split() and not NEXT.fullmatch((el.get("aria-label") or text(el)).strip()):continue
        if el.get("aria-disabled")=="true":continue
        href=link(el.get("href"),base)
        if href and not same_page(href,base):nxt.append(href)
    next_links=list(dict.fromkeys(nxt))
    return list(found.items())[:2000],next_links[0] if len(next_links)==1 else ""

def detail_record(markup,base,expected=""):
    tree=tree_of(markup)
    if tree is None:return None
    headings=list(dict.fromkeys(text(x) for x in tree.xpath("//h1") if visible(x)))
    jobs=[x for x in postings(tree) if isinstance(x.get("title"),str) and (same_page(link(x.get("url"),base),base) or not x.get("url") and fold(x["title"]) in [fold(y) for y in headings])]
    if len(jobs)==1:title=jobs[0]["title"].strip()
    else:
        if len(headings)!=1 or GENERIC.fullmatch(fold(headings[0])) or len(headings[0])<3:return None
        title=headings[0]
        if not expected or fold(expected)!=fold(title):return None
    if not title:return None
    data={"title":title[:240],"url":base}
    proof={"title":{"url":base,"observed":True,"step":"native-discovery"}}
    if not enrich(data,proof,base,markup):return None
    if len(jobs)!=1 and not (data.get("applyUrl") or data.get("description")):return None
    return data,proof

async def run_discovery(e,routes):
    for route_index,start in enumerate(routes):
        if route_index<e.next_route:continue
        state=e.checkpoint.setdefault("r28Discovery",{})
        if state.get("route")!=route_index:
            state.clear();state.update(route=route_index,url=start,index=0,visited=[])
        while state.get("url"):
            await e.boundary()
            listing=state["url"]
            await e.session.navigate(listing);e.remember_page(listing)
            markup=await e.session.page.content()
            direct=detail_record(markup,e.session.page.url)
            if direct:
                await e.queue_record(*direct)
                state["url"]="";await e.persist(force=True);break
            links,next_url=discover(markup,e.session.page.url)
            signature=hashlib.sha256(json.dumps(links,ensure_ascii=False).encode()).hexdigest()
            if signature!=state.get("signature"):state.update(signature=signature,index=0)
            if not links:
                if e.record_count+len(e.pending)==0:raise RobotFailure("DISCOVERY_NO_JOB_LINKS","intervention_required")
                raise RobotFailure("DISCOVERY_END_UNCONFIRMED","partial")
            parent=e.session.page;detail=None
            try:
                detail=await e.session.context.new_page()
                for i in range(int(state.get("index",0)),len(links)):
                    e.session.page=parent
                    await e.boundary()
                    href,expected=links[i]
                    record=None
                    try:
                        permitted(href,e.meta["allowedDomains"],e.meta.get("includeRoutes",[]),e.meta.get("excludeRoutes",[]))
                        e.session.page=detail
                        await e.session.navigate(href);e.remember_page(href)
                        record=detail_record(await detail.content(),detail.url,expected)
                    except RobotFailure as exc:
                        if exc.code in ("HUMAN_INTERVENTION_REQUIRED","PRIVATE_DESTINATION_BLOCKED","DNS_UNAVAILABLE","LEASE_LOST","OPERATOR_CONTROL","EXECUTION_SLICE_COMPLETE","TIME_BUDGET_REACHED","RESULT_BUDGET_REACHED","PAGE_BUDGET_REACHED","BACKEND_UNAVAILABLE","BATCH_ACK_INVALID","SOURCE_UNAUTHORIZED") or exc.state in ("queued","paused","cancelled","partial"):raise
                    except Exception:
                        pass
                    # Do not absorb a transport failure or advance a cursor after it.
                    if record:await e.queue_record(*record)
                    else:e.rejected+=1
                    state["index"]=i+1
                    await e.nap(e.controls["paceMs"]/1000)
            finally:
                e.session.page=parent
                if detail:await detail.close()
            visited=(state.get("visited",[])+[listing])[-128:]
            if next_url and next_url in visited:raise RobotFailure("PAGINATION_CYCLE","partial")
            if next_url:permitted(next_url,e.meta["allowedDomains"],e.meta.get("includeRoutes",[]),e.meta.get("excludeRoutes",[]))
            state.update(url=next_url,index=0,signature="",visited=visited)
            await e.persist(force=True)
        e.next_route=route_index+1;e.checkpoint.pop("r28Discovery",None)
        await e.persist(force=True)
    if e.record_count==0:raise RobotFailure("DISCOVERY_NO_VALID_RECORDS","intervention_required")
    return {"records":e.record_count,"pages":e.page_count,"assertions":e.assertions,"assertionsPassed":e.qualified_records>0,"samples":e.samples,"duplicates":e.duplicates,"rejected":e.rejected}
