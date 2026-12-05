"""Native read-only field completion for browser and HTTP detail pages."""
from __future__ import annotations
import json, re, unicodedata
from urllib.parse import urljoin, urlsplit, urlunsplit, parse_qsl
from lxml import html, etree

def fold(value):
    value=unicodedata.normalize("NFKD",str(value or "")).casefold()
    return " ".join(re.sub(r"[^\w]+"," ","".join(c for c in value if not unicodedata.combining(c))).split())

def text(node):
    return " ".join(node.text_content().split())

def scalar(value):
    return value.strip() if isinstance(value,str) else ""

def link(value,base):
    if not isinstance(value,str) or not value.strip(): return ""
    try:
        u=urlsplit(urljoin(base,value.strip()))
        host=u.hostname or ""
        if u.scheme!="https" or u.username or u.password or u.port or not re.fullmatch(r"(?:[a-z0-9-]+\.)+[a-z]{2,63}",host,re.I): return ""
        if host.endswith((".local",".internal",".localhost",".invalid",".test",".example")): return ""
        if any(re.search(r"password|token|secret|session|authorization|access_key|api_key",k,re.I) for k,_ in parse_qsl(u.query)): return ""
        return urlunsplit((u.scheme,u.netloc,u.path,u.query,""))
    except (ValueError,TypeError): return ""

def same_page(a,b):
    return bool(a and b and a.rstrip("/")==b.rstrip("/"))

def postings(tree):
    result=[]
    def walk(obj,depth=0):
        if depth>8: return
        if isinstance(obj,list):
            for x in obj[:1000]: walk(x,depth+1)
        elif isinstance(obj,dict):
            kinds=obj.get("@type",[])
            if kinds=="JobPosting" or isinstance(kinds,list) and "JobPosting" in kinds: result.append(obj)
            for key in ("@graph","mainEntity","itemListElement","item"):
                if key in obj: walk(obj[key],depth+1)
    for script in tree.xpath("//script[@type='application/ld+json']")[:50]:
        try: walk(json.loads(script.text or ""))
        except (ValueError,TypeError,RecursionError): pass
    return result

def clean_markup(value):
    if not isinstance(value,str) or not value: return ""
    try:
        root=html.fragment_fromstring(value,create_parent="div")
        for n in root.xpath(".//script|.//style|.//noscript"): n.drop_tree()
        for n in root.xpath(".//p|.//li|.//h2|.//h3|.//h4|.//br"): n.tail="\n"+(n.tail or "")
        return root.text_content().strip()[:12000]
    except (ValueError,etree.ParserError): return value[:12000]

def unique(values):
    distinct=list(dict.fromkeys(v for v in values if v))
    return distinct[0] if len(distinct)==1 else ""

APPLY=re.compile(r"^(?:apply(?: now| here| for (?:this|the) (?:job|role|position|vacancy))?|submit (?:your |an )?application|postuler(?: maintenant| ici| a cette offre)?|candidater(?: maintenant)?|envoyer (?:ma|votre) candidature|jetzt bewerben|bewerben|solicitar empleo|postular(?: ahora)?|candidatar se|solliciteren|قدم الان|تقدم الان|قدم طلبك)$",re.I)
def is_apply(label): return bool(APPLY.fullmatch(fold(label)))

def visible(node):
    for item in [node,*node.iterancestors()]:
        if item.tag in ("header","footer","nav","template","script","noscript") or "hidden" in item.attrib or item.get("aria-hidden")=="true" or re.search(r"display\s*:\s*none|visibility\s*:\s*hidden",item.get("style",""),re.I): return False
    return True

def apply_link(tree,base,posting):
    candidates=[]
    for key in ("applicationUrl","applyUrl"):
        candidate=link(posting.get(key),base)
        if candidate: candidates.append(candidate)
    for el in tree.xpath("//a[@href]|//button[@data-href or @data-url or @data-apply-url or @data-application-url or @onclick]|//*[@role='button' and (@data-href or @data-url or @data-apply-url or @data-application-url)]")[:2000]:
        if not visible(el) or not any(is_apply(label) for label in (text(el),el.get("aria-label"),el.get("title"))): continue
        href=el.get("href") or el.get("data-href") or el.get("data-url") or el.get("data-apply-url") or el.get("data-application-url") or ""
        if not href:
            # Literal navigation target only, never execute page scripts or click Apply.
            match=re.fullmatch(r"\s*(?:window\.)?location(?:\.href)?\s*=\s*(['\"])([^'\"<>]+)\1\s*;?\s*",el.get("onclick",""))
            if match: href=match.group(2)
        if href.startswith("#"):
            matches=tree.xpath("//*[@id=$id]",id=href[1:])
            if len(matches)==1 and (matches[0].tag=="form" or matches[0].xpath(".//form")): candidates.append(base)
            continue
        candidate=link(href,base)
        if candidate and urlsplit(candidate).path not in ("","/","/careers","/jobs","/careers/","/jobs/"): candidates.append(candidate)
    for form in tree.xpath("//form")[:50]:
        if visible(form) and form.xpath(".//input[@type='email' or @type='file']") and any(is_apply(text(x) or x.get("value") or x.get("aria-label")) for x in form.xpath(".//button|.//input[@type='submit']")): candidates.append(base)
    return unique(candidates)

def enrich(collected,proofs,page_url,source_html,detail_scope=True):
    """Only fill missing facts on an identified detail page. Never submit or navigate."""
    if not detail_scope or not source_html or len(source_html)>20*1024*1024: return
    base=link(page_url,page_url)
    if not same_page(base,link(collected.get("url") or page_url,page_url)): return
    title=fold(collected.get("title"))
    try: tree=html.fromstring(source_html)
    except (ValueError,etree.ParserError): return
    jobs=postings(tree)
    matches=[j for j in jobs if (not title or fold(j.get("title"))==title) and (not j.get("url") or same_page(link(j["url"],base),base))]
    if len(matches)>1: return
    posting=matches[0] if len(matches)==1 else {}
    headings=[fold(text(h)) for h in tree.xpath("//h1") if visible(h)]
    if not posting and (not title or title not in headings or len(set(headings))!=1): return
    def put(field,value,origin):
        if collected.get(field) not in (None,"",[]) or value in (None,"",[]): return
        if isinstance(value,str): value=value[:12000 if field=="description" else 1400]
        collected[field]=value
        proofs[field]={"url":base,"observed":True,"step":"smart-extract","origin":origin}
    put("title",scalar(posting.get("title")),"JobPosting.title")
    org=posting.get("hiringOrganization")
    if isinstance(org,dict): put("company",scalar(org.get("name")),"JobPosting.hiringOrganization")
    locations=posting.get("jobLocation",[])
    if isinstance(locations,dict): locations=[locations]
    if isinstance(locations,list):
        addresses=[x.get("address") for x in locations if isinstance(x,dict) and isinstance(x.get("address"),dict)]
        for field,key in (("city","addressLocality"),("region","addressRegion"),("country","addressCountry")):
            values=[]
            for addr in addresses:
                v=addr.get(key)
                if isinstance(v,dict): v=v.get("name") or v.get("identifier")
                values.append(scalar(v))
            if addresses and len(addresses)==len(locations) and all(values): put(field,unique(values),"JobPosting.jobLocation")
    put("description",clean_markup(posting.get("description")),"JobPosting.description")
    def semantic(selector):
        return unique([text(n) or scalar(n.get("content")) for n in tree.xpath(selector) if visible(n)])
    put("company",semantic("//*[@itemprop='hiringOrganization']//*[@itemprop='name']|//*[@data-automation-id='jobPostingCompany']"),"visible_employer")
    put("country",semantic("//*[@itemprop='addressCountry']"),"visible_country")
    put("city",semantic("//*[@itemprop='addressLocality']"),"visible_city")
    body_nodes=[n for n in tree.xpath("//*[@itemprop='description']|//*[@data-automation-id='jobPostingDescription']|//*[@id='job-description']") if visible(n)]
    if len(body_nodes)==1:
        put("description",clean_markup(html.tostring(body_nodes[0],encoding="unicode")),"visible_job_description")
    heading_map={"responsibilities":"duties","duties":"duties","key responsibilities":"duties","missions":"duties","responsabilites":"duties","requirements":"requirements","qualifications":"requirements","essential requirements":"requirements","profil recherche":"requirements","competences requises":"requirements","benefits":"benefits","avantages":"benefits"}
    for heading in tree.xpath("//h2|//h3|//h4|//strong"):
        field=heading_map.get(fold(text(heading)))
        if not field or not visible(heading): continue
        values=[]
        for sibling in heading.itersiblings():
            if sibling.tag in ("h1","h2","h3","h4","strong"): break
            if not visible(sibling): continue
            if sibling.tag in ("ul","ol"):
                values.extend(text(li) for li in sibling.xpath("./li") if visible(li))
            elif sibling.tag=="p": values.append(text(sibling))
            else: break
            if len(values)>=40: break
        put(field,[v[:1000] for v in values if v][:40],"visible_"+field)
    for field,key in (("duties","responsibilities"),("requirements","qualifications"),("benefits","jobBenefits")):
        val=posting.get(key)
        if isinstance(val,str): val=[x.strip() for x in clean_markup(val).splitlines() if x.strip()]
        if isinstance(val,list): put(field,[x.strip()[:1000] for x in val if isinstance(x,str) and x.strip()][:40],"JobPosting."+key)
    for field,key in (("postedAt","datePosted"),("expiresAt","validThrough")): put(field,scalar(posting.get(key)),"JobPosting."+key)
    employment=posting.get("employmentType")
    if isinstance(employment,str): employment=[employment]
    if isinstance(employment,list):
        types={str(x).upper() for x in employment}
        if len(types & {"FULL_TIME","PART_TIME"})==1: put("workSchedule","full_time" if "FULL_TIME" in types else "part_time","JobPosting.employmentType")
        if len(types & {"TEMPORARY","INTERN","SEASONAL"})==1: put("contractType",{"TEMPORARY":"temporary","INTERN":"internship","SEASONAL":"seasonal"}[next(iter(types & {"TEMPORARY","INTERN","SEASONAL"}))],"JobPosting.employmentType")
    if posting.get("jobLocationType")=="TELECOMMUTE": put("workLocation","remote","JobPosting.jobLocationType")
    pay=posting.get("baseSalary")
    if isinstance(pay,dict) and isinstance(pay.get("value"),dict):
        val=pay["value"];unit=str(val.get("unitText","")).lower();currency=scalar(pay.get("currency"))
        if unit in ("hour","day","week","month","year") and re.fullmatch("[A-Z]{3}",currency):
            for field,key in (("compensationMinimum","minValue"),("compensationMaximum","maxValue")):
                amount=val.get(key,val.get("value"))
                if isinstance(amount,(int,float)) and not isinstance(amount,bool) and 0<=amount<=1_000_000_000: put(field,str(amount),"JobPosting.baseSalary")
            put("currency",currency,"JobPosting.baseSalary");put("compensationUnit",unit,"JobPosting.baseSalary")
    put("applyUrl",apply_link(tree,base,posting),"observed_application_control")
    return True
