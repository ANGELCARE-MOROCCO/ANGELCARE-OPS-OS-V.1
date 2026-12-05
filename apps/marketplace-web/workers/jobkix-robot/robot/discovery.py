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


# Strategies rely on observable links and job facts; no guessed URLs or executable scripts.
PLATFORMS=(
 ("workday",("myworkdayjobs.com","workday.com"),("myworkdayjobs","workday careers")),
 ("teamtailor",("teamtailor.com",),("teamtailor",)),
 ("greenhouse",("greenhouse.io",),("greenhouse.io","grnhse")),
 ("lever",("lever.co",),("jobs.lever.co",)),
 ("smartrecruiters",("smartrecruiters.com",),("smartrecruiters",)),
 ("successfactors",("successfactors.com","successfactors.eu"),("successfactors",)),
 ("oracle",("oraclecloud.com",),("oraclecloud.com","candidateexperience")),
 ("workable",("workable.com",),("workable.com",)),
 ("icims",("icims.com",),("icims.com",)),
 ("recruitee",("recruitee.com",),("recruitee",)),
 ("wordpress",(),("wp-content/","wp-includes/")),
)
CAREERS=re.compile(r"^(?:careers?|jobs?|vacancies|recruitment|work with us|join (?:us|our team)|current (?:vacancies|opportunities|openings)|view (?:all )?(?:jobs|vacancies|open positions)|offres d emploi|recrutement|nous rejoindre|emplois|karriere|stellenangebote|trabaja con nosotros|وظائف|التوظيف|انضم الينا)$",re.I)
COMMERCIAL={
 "childcare":r"\b(?:childcare|child care|early years|early childhood|nursery|daycare|day care|preschool|pre school|kindergarten|montessori|nanny|childminder|nounou|creche|maternelle|petite enfance|pediatric|paediatric|pediatrie|neonatal|postpartum|kids club|child welfare|child protection|special needs|teaching assistant|primary school|international school)\b",
 "nanny":r"\b(?:nanny|childminder|nounou|governess|gouvernante|garde d enfants)\b",
 "nursery":r"\b(?:nursery|daycare|day care|creche|early years|early childhood|petite enfance)\b",
 "montessori":r"\bmontessori\b",
 "preschool":r"\b(?:preschool|pre school|kindergarten|maternelle|pre primaire)\b",
 "schools":r"\b(?:international school|primary school|school teacher|classroom|teaching assistant|ecole internationale)\b",
 "therapy":r"\b(?:special needs|special education|speech therapy|speech therapist|occupational therapist|autism|orthophoniste|educateur specialise)\b",
 "pediatrics":r"\b(?:pediatric\w*|paediatric\w*|pediatr\w*)\b",
 "maternity":r"\b(?:maternity nurse|neonatal|postpartum|midwife|sage femme|maternite|newborn care)\b",
 "hospitality":r"\b(?:kids club|children s club|club enfants|childcare attendant)\b",
 "welfare":r"\b(?:child protection|child welfare|child safeguarding|protection de l enfance)\b",
 "overseas":r"\b(?:visa sponsorship|relocation assistance|overseas applicants|international applicants|visa support|sponsorship provided)\b",
}
def technology(markup,base):
    host=(urlsplit(base).hostname or "").lower()
    for key,hosts,_ in PLATFORMS:
        if any(host==h or host.endswith("."+h) for h in hosts):return key
    sample=markup[:2000000].lower()
    hits=[key for key,_,patterns in PLATFORMS if any(x in sample for x in patterns)]
    return hits[0] if len(hits)==1 else "unknown"

def career_entry(markup,base,domains,includes=(),excludes=()):
    tree=tree_of(markup)
    if tree is None:return ""
    found=[]
    for el in tree.xpath("//a[@href]")[:5000]:
        # A careers entry is often inside the visible header/navigation.
        if any("hidden" in n.attrib or n.get("aria-hidden")=="true" or re.search(r"display\s*:\s*none|visibility\s*:\s*hidden",n.get("style",""),re.I) for n in [el,*el.iterancestors()]):continue
        if not CAREERS.fullmatch(fold(el.get("aria-label") or text(el))):continue
        url=link(el.get("href"),base)
        if not url or same_page(url,base):continue
        try:permitted(url,domains,includes,excludes)
        except RobotFailure:continue
        found.append(url)
    candidates=list(dict.fromkeys(found))
    return candidates[0] if len(candidates)==1 else ""

def profile_accepts(profile,record,markup):
    if profile=="structured":
        tree=tree_of(markup)
        return bool(tree is not None and any(fold(j.get("title"))==fold(record.get("title")) for j in postings(tree)))
    pattern=COMMERCIAL.get(profile)
    if not pattern:return True
    haystack=fold(" ".join(str(record.get(k) or "") for k in ("title","description","company","settingId","occupationId","sponsorship","relocation","overseasApplicants")))
    return bool(re.search(pattern,haystack,re.I))

def tree_of(markup):
    try:return html.fromstring(markup)
    except (ValueError,etree.ParserError):return None

def job_path(href):
    u=urlsplit(href);last=u.path.rstrip("/").split("/")[-1]
    if re.fullmatch(r"(?:search|all|list|listing|index|home|careers|jobs|opportunities|apply|login|register|privacy|about|contact|[a-z]{2})",last,re.I):return False
    return bool(JOB_ROUTE.search(u.path) or any(k.lower() in ("jobid","job_id","gh_jid","requisitionid","vacancyid") for k in parse_qs(u.query)) or ((u.hostname or "").endswith(".lever.co") and re.fullmatch(r"[0-9a-f-]{36}",last,re.I)))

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
    match=re.search(r"R29_PROFILE=([a-z]+);",str(e.meta.get("description","")))
    profile=match.group(1) if match else ""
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
            if profile:
                detected=technology(markup,e.session.page.url)
                e.progress.update(r29Stage="website_discovery",r29Technology=detected,r29Profile=profile)
                e.checkpoint["r29Technology"]=detected
            direct=detail_record(markup,e.session.page.url)
            if direct:
                if profile and not profile_accepts(profile,direct[0],markup):
                    e.rejected+=1
                else:await e.queue_record(*direct)
                state["url"]="";await e.persist(force=True);break
            links,next_url=discover(markup,e.session.page.url)
            signature=hashlib.sha256(json.dumps(links,ensure_ascii=False).encode()).hexdigest()
            if signature!=state.get("signature"):state.update(signature=signature,index=0)
            if not links:
                if profile and not state.get("entryTried"):
                    entry=career_entry(markup,e.session.page.url,e.meta["allowedDomains"],e.meta.get("includeRoutes",[]),e.meta.get("excludeRoutes",[]))
                    if entry:
                        state.update(url=entry,index=0,entryTried=True)
                        e.progress["r29Stage"]="recruitment_entry"
                        await e.persist(force=True);continue
                if e.record_count+len(e.pending)==0:raise RobotFailure("DISCOVERY_NO_JOB_LINKS","intervention_required")
                raise RobotFailure("DISCOVERY_END_UNCONFIRMED","partial")
            if profile:
                e.progress.update(r29Stage="detail_extraction",r29ListingLinks=len(links))
                if not state.get("visited") and not e.checkpoint.get("r29EntryUrl"):
                    entry=link(e.session.page.url,e.session.page.url)
                    if entry:e.checkpoint["r29EntryUrl"]=entry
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
                        detail_markup=await detail.content()
                        record=detail_record(detail_markup,detail.url,expected)
                        if record and profile and not profile_accepts(profile,record[0],detail_markup):
                            record=None
                            e.progress["r29ProfileExcluded"]=int(e.progress.get("r29ProfileExcluded",0))+1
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
            if profile:e.progress["r29Stage"]="pagination" if next_url else "finalizing"
            state.update(url=next_url,index=0,signature="",visited=visited)
            await e.persist(force=True)
        e.next_route=route_index+1;e.checkpoint.pop("r28Discovery",None)
        await e.persist(force=True)
    if e.record_count==0:raise RobotFailure("DISCOVERY_NO_VALID_RECORDS","intervention_required")
    return {"records":e.record_count,"pages":e.page_count,"assertions":e.assertions,"assertionsPassed":e.qualified_records>0,"samples":e.samples,"duplicates":e.duplicates,"rejected":e.rejected}
