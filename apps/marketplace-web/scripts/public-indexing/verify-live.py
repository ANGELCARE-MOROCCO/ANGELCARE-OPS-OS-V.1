#!/usr/bin/env python3
"""Read-only production reconciliation, XML validation and canonical smoke checks."""
import argparse,concurrent.futures,json,re,sys,time,urllib.request,urllib.parse,xml.etree.ElementTree as ET
from html.parser import HTMLParser
ORIGIN='https://my.angelcarehub.com'
WORLDS=('angelcare','kidflix','sanila','jobkix')
NS={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
PRIVATE=re.compile(r'/(api|admin|auth|login|account|candidate|hirer|workspace|preview|checkout|payment|demo-access)(/|$)',re.I)
def fetch(url):
 for attempt in range(2):
  try:
   with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'AngelCare-Sitemap-Health/1.0'}),timeout=25) as r:
    data=r.read(50*1024*1024+1)
    if len(data)>50*1024*1024:raise ValueError('Protocol size limit')
    return data
  except Exception:
   if attempt:raise
   time.sleep(.2)
def locs(root):return [n.text or '' for n in root.findall('.//s:loc',NS)]
def section(url):
 root=ET.fromstring(fetch(url))
 if root.tag!='{'+NS['s']+'}urlset':raise ValueError('Nested index or invalid XML: '+url)
 urls=locs(root)
 if len(urls)>50000 or len(urls)!=len(set(urls)):raise ValueError('Protocol limit or duplicate URL: '+url)
 for u in urls:
  v=urllib.parse.urlsplit(u)
  if 'https://'+v.netloc!=ORIGIN or v.query or v.fragment or PRIVATE.search(urllib.parse.unquote(v.path)):raise ValueError('Noncanonical/private URL: '+u)
 return {'sitemap':url,'urls':len(urls),'sample':urls[0] if urls else None}
class Meta(HTMLParser):
 def __init__(self):super().__init__();self.canonical=[];self.noindex=False
 def handle_starttag(self,t,attributes):
  a=dict(attributes)
  if t=='link' and a.get('rel')=='canonical':self.canonical.append(a.get('href'))
  if t=='meta' and a.get('name') in ('robots','googlebot') and 'noindex' in a.get('content','').lower():self.noindex=True
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--origin',choices=[ORIGIN,'https://angelcarehub.com'],default=ORIGIN);parser.add_argument('--full',action='store_true');parser.add_argument('--report');args=parser.parse_args();report={'state':'failed','origin':args.origin,'errors':[]}
 try:
  health=json.loads(fetch(args.origin+'/indexing-status.json'))
  if health.get('state')!='healthy' or any(health.get('worlds',{}).get(w,{}).get('sourceRows',0)<=0 for w in WORLDS):raise ValueError('Native reconciliation incomplete')
  root=ET.fromstring(fetch(args.origin+'/sitemap.xml'))
  if root.tag!='{'+NS['s']+'}sitemapindex':raise ValueError('Master must be a sitemap index')
  maps=locs(root)
  if len(maps)>50000 or len(maps)!=len(set(maps)) or any(not u.startswith(ORIGIN+'/sitemaps/') for u in maps):raise ValueError('Invalid master sections')
  required=[]
  for w in WORLDS:
   group=[u for u in maps if '/sitemaps/'+w+'/' in u]
   if not group:raise ValueError('Missing world: '+w)
   required.extend([group[0],group[-1]])
  chosen=maps if args.full else list(dict.fromkeys(required+maps[::max(1,len(maps)//32)]))[:48]
  with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:sections=list(pool.map(section,chosen))
  for w in WORLDS:
   sample=next((s['sample'] for s in sections if '/sitemaps/'+w+'/' in s['sitemap'] and s['sample']),None)
   if not sample:raise ValueError('No public URLs found for '+w)
   page=Meta();page.feed(fetch(sample).decode('utf-8',errors='replace'))
   if page.noindex or page.canonical!=[sample]:raise ValueError('Canonical/indexability mismatch: '+sample)
  for host in (ORIGIN,'https://angelcarehub.com'):
   robots=fetch(host+'/robots.txt').decode()
   if 'Sitemap: '+ORIGIN+'/sitemap.xml' not in robots or re.search(r'^Disallow:\s*/\s*$',robots,re.M):raise ValueError('Robots mismatch: '+host)
  report.update(state='passed',health=health,masterSections=len(maps),checkedSections=len(sections),full=args.full,sections=sections)
 except Exception as e:report['errors'].append(str(e))
 output=json.dumps(report,ensure_ascii=False,indent=2);print(output)
 if args.report:
  with open(args.report,'w',encoding='utf-8') as f:f.write(output+'\n')
 return 0 if report['state']=='passed' else 1
if __name__=='__main__':sys.exit(main())
