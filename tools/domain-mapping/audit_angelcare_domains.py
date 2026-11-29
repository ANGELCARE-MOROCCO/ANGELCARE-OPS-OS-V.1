#!/usr/bin/env python3
"""Read-only external AngelCare domain/Google endpoints audit. No credentials or writes to target sites."""
import concurrent.futures, datetime, hashlib, html.parser, json, os, re, socket, ssl, subprocess, tempfile, urllib.parse, urllib.request, xml.etree.ElementTree as ET

UTC=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")
HOSTS=["angelcarehub.com","www.angelcarehub.com","my.angelcarehub.com"]
URLS=[
"https://angelcarehub.com/",
"https://www.angelcarehub.com/",
"https://my.angelcarehub.com/",
"https://my.angelcarehub.com/angelcare-marketplace/fr",
"https://my.angelcarehub.com/angelcare-marketplace/en",
"https://my.angelcarehub.com/angelcare-marketplace/ar",
"https://angelcarehub.com/robots.txt",
"https://angelcarehub.com/sitemap.xml",
"https://angelcarehub.com/ads.txt",
"https://my.angelcarehub.com/robots.txt",
"https://my.angelcarehub.com/sitemap.xml",
"https://my.angelcarehub.com/ads.txt",
"https://my.angelcarehub.com/angelcare-marketplace/publisher-sitemap.xml",
"http://angelcarehub.com/",
"http://www.angelcarehub.com/",
"http://my.angelcarehub.com/",
]
SELLER="google.com, pub-3739265101116240, DIRECT, f08c47fec0942fa0"
def dns(host):
    out={"host":host,"resolved_v4":[],"resolved_v6":[],"queries":{},"errors":[]}
    try:
        infos=socket.getaddrinfo(host,443,type=socket.SOCK_STREAM)
        out["resolved_v4"]=sorted({v[4][0] for v in infos if v[0]==socket.AF_INET})
        out["resolved_v6"]=sorted({v[4][0] for v in infos if v[0]==socket.AF_INET6})
    except Exception as e:
        out["errors"].append("system DNS: "+str(e))
    types=["A","AAAA","CNAME"]+(["NS","MX"] if host=="angelcarehub.com" else [])
    for typ in types:
        try:
            u="https://dns.google/resolve?"+urllib.parse.urlencode({"name":host,"type":typ})
            request=urllib.request.Request(u,headers={"Accept":"application/dns-json","User-Agent":"AngelCareDomainAudit/1.0"})
            with urllib.request.urlopen(request,timeout=6) as resp:
                payload=json.loads(resp.read(200000))
            out["queries"][typ]={"status":payload.get("Status"),"answers":[{"value":x.get("data"),"ttl":x.get("TTL")} for x in payload.get("Answer",[])]}
        except Exception as e:
            out["queries"][typ]={"error":str(e)[:180]}
    try:
        ctx=ssl.create_default_context()
        with socket.create_connection((host,443),timeout=6) as raw:
            with ctx.wrap_socket(raw,server_hostname=host) as s:
                cert=s.getpeercert()
                out["tls"]={"verified":True,"subject":str(cert.get("subject"))[:200],
                  "issuer":str(cert.get("issuer"))[:200],"not_after":cert.get("notAfter")}
    except Exception as e:
        out["tls"]={"verified":False,"error":str(e)[:250]}
    return out

class Page(html.parser.HTMLParser):
    def __init__(self):
        super().__init__()
        self.title=""; self.canonicals=[]; self.robots=[];self.h1_count=0;self._title=False
    def handle_starttag(self,tag,attrs):
        d=dict(attrs)
        if tag=="title": self._title=True
        if tag=="h1": self.h1_count+=1
        if tag=="link" and "canonical" in str(d.get("rel","")).lower().split():
            self.canonicals.append(d.get("href"))
        if tag=="meta" and d.get("name","").lower() in ("robots","googlebot"):
            self.robots.append({"name":d.get("name"),"content":d.get("content")})
    def handle_endtag(self,tag):
        if tag=="title":self._title=False
    def handle_data(self,s):
        if self._title:self.title+=s

def probe(url):
    with tempfile.TemporaryDirectory() as d:
        body=os.path.join(d,"body");header=os.path.join(d,"header")
        cmd=["curl","--silent","--show-error","--location","--compressed","--max-time","22",
          "--connect-timeout","8","--max-redirs","6","--max-filesize","15000000",
          "--dump-header",header,"--output",body,"--write-out","%{json}",url]
        try:
            p=subprocess.run(cmd,capture_output=True,text=True,timeout=28)
            meta=json.loads(p.stdout) if p.stdout.strip().startswith("{") else {}
            raw_headers=open(header,"r",errors="replace").read() if os.path.exists(header) else ""
            blocks=[b for b in re.split(r"\r?\n\r?\n",raw_headers) if b.startswith("HTTP/")]
            final_headers={}
            if blocks:
                for line in blocks[-1].splitlines()[1:]:
                    if ":" in line:
                        key,value=line.split(":",1)
                        final_headers[key.lower().strip()]=value.strip()
            data=open(body,"rb").read() if os.path.isfile(body) else b""
            result={"url":url,"code":meta.get("http_code"),"curl_exit":p.returncode,
              "error":p.stderr.strip()[:250],"final_url":meta.get("url_effective"),
              "remote_ip":meta.get("remote_ip"),"redirects":meta.get("num_redirects"),
              "ssl_verify_result":meta.get("ssl_verify_result"),"content_type":meta.get("content_type"),
              "bytes":len(data),"sha256":hashlib.sha256(data).hexdigest() if data else None,
              "headers":{k:final_headers.get(k) for k in
                ("server","via","location","content-type","cache-control","x-powered-by","x-robots-tag")
                if final_headers.get(k)}}
            pth=urllib.parse.urlparse(url).path
            text=data.decode("utf-8","replace")
            if pth=="/ads.txt":
                lines=[line.strip() for line in text.splitlines() if line.strip() and not line.strip().startswith("#")]
                result["ads_txt"]={"expected_line":SELLER in lines,"lines_count":len(lines),"first_5":lines[:5]}
            elif pth=="/robots.txt":
                result["robots_txt"]={"sitemaps":re.findall(r"(?im)^\s*Sitemap:\s*(\S+)",text),
                   "user_agents":re.findall(r"(?im)^\s*User-agent:\s*(.+)",text)[:15],
                   "disallows":re.findall(r"(?im)^\s*Disallow:\s*(.*)",text)[:30],
                   "first_20_lines":text.splitlines()[:20]}
            elif pth.endswith(".xml"):
                try:
                    root=ET.fromstring(data)
                    locs=[x.text for x in root.iter() if x.tag.endswith("}loc") or x.tag=="loc"]
                    result["xml"]={"valid":True,"root":root.tag,"loc_count":len(locs),"first_5_locs":locs[:5]}
                except Exception as e:
                    result["xml"]={"valid":False,"error":str(e)[:160]}
            elif "text/html" in str(meta.get("content_type")) or data[:50].lower().find(b"<html")>=0:
                parser=Page()
                try: parser.feed(text)
                except Exception: pass
                result["html"]={"title":parser.title.strip()[:300],"canonicals":parser.canonicals[:6],
                    "robots_meta":parser.robots[:6],"h1_count":parser.h1_count}
            return result
        except Exception as e:
            return {"url":url,"error":str(e)[:300],"curl_exit":-1}

with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    dns_rows=list(pool.map(dns,HOSTS))
    http_rows=list(pool.map(probe,URLS))
result={"audited_at":UTC,"scope":"READ_ONLY_NO_CONFIG_CHANGES","expected_application_origin":"https://my.angelcarehub.com",
    "note":"DNS/HTTP reflects GitHub-hosted public runner, not the local Dell; source and live are independent.",
    "dns":dns_rows,"http":http_rows}
with open("domain_mapping_report.json","w") as f:json.dump(result,f,indent=2,ensure_ascii=False)
def cell(s):
    return str(s if s is not None else "").replace("|","\\|").replace("\n"," ")[:155]
md=["# AngelCare Domain Mapping — Live Public Runner Evidence", "",f"UTC: {UTC}",
    "Scope: read-only DNS + TLS + HTTPS/HTTP; **no DNS, Coolify, Caddy, application or database changes**.","",
    "## DNS and TLS","",
    "| Host | A records | AAAA records | CNAME | Certificate verified |",
    "|---|---|---|---|---|"]
for d in dns_rows:
    cn=d["queries"].get("CNAME",{}).get("answers",[])
    md.append("| "+" | ".join(cell(x) for x in [d["host"],", ".join(d["resolved_v4"]),", ".join(d["resolved_v6"]),
      ", ".join(x.get("value","") for x in cn),d.get("tls",{}).get("verified")])+" |")
md+=["","## HTTP endpoints", "",
    "| Requested URL | HTTP | Effective URL | IP | Redirects | MIME |",
    "|---|---:|---|---|---:|---|"]
for r in http_rows:
    md.append("| "+" | ".join(cell(x) for x in [r["url"],r.get("code"),r.get("final_url"),r.get("remote_ip"),r.get("redirects"),r.get("content_type")])+" |")
md+=["","## Google-facing evidence", ""]
for r in http_rows:
    if any(k in r for k in ("ads_txt","robots_txt","xml","html")):
        md.append("### "+r["url"])
        md.append("- Status: "+str(r.get("code"))+"; final: "+str(r.get("final_url"))+"; curl: "+str(r.get("curl_exit")))
        if "ads_txt" in r:md.append("- ads.txt expected publisher line present: **"+str(r["ads_txt"]["expected_line"])+"**")
        if "robots_txt" in r:
            md.append("- Declared sitemaps: "+str(r["robots_txt"]["sitemaps"]))
            md.append("- Disallow rules (first 30): "+str(r["robots_txt"]["disallows"]))
        if "xml" in r:md.append("- XML: "+str(r["xml"]))
        if "html" in r:
            md.append("- HTML title: "+str(r["html"]["title"]))
            md.append("- HTML canonical: "+str(r["html"]["canonicals"]))
            md.append("- HTML robots meta: "+str(r["html"]["robots_meta"]))
        if r.get("error"):md.append("- Error: "+r["error"])
        md.append("")
md+=["## Operational conclusions",
     "- **Never infer** that root and subdomain are two separate businesses from one HTTP result; reconcile against the user-approved unified AngelCare architecture.",
     "- A missing or malformed file is a finding, **not** authorization for a DNS/Caddy change.",
     "- Cached web snapshots do not override this run's dated DNS/HTTP evidence.",
     "- AdSense Low value content still requires actual Google account and page-quality assessment.",
     ""]
with open("domain_mapping_report.md","w") as f:f.write("\n".join(md))
print("ANGELCARE_DOMAIN_MAPPING_READ_ONLY=COMPLETE")
for d in dns_rows:
    print("DNS",d["host"],"A",",".join(d["resolved_v4"]),"AAAA",",".join(d["resolved_v6"]),"TLS",d.get("tls",{}).get("verified"))
for r in http_rows:
    label="";p=urllib.parse.urlparse(r["url"]).path
    if p=="/ads.txt": label=" SELLER="+str(r.get("ads_txt",{}).get("expected_line"))
    if p.endswith(".xml"):label=" XML_VALID="+str(r.get("xml",{}).get("valid"))
    print("HTTP",r["url"],r.get("code"),r.get("final_url"),"IP="+str(r.get("remote_ip")),"REDIRECTS="+str(r.get("redirects")),label,"ERROR="+str(r.get("error",""))[:100])
print("REPORT_FILES=domain_mapping_report.json,domain_mapping_report.md")
