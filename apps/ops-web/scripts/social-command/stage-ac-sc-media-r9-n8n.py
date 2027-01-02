#!/usr/bin/env python3
"""Read-only production graph staging. No n8n API calls, writes or executions.

Run on Coolify after the new API is qualified, with its stable origin and a
private output directory. Active and unpublished versions remain separate.
"""
import argparse, copy, hashlib, json, os, re, sqlite3
from pathlib import Path
from urllib.parse import urlsplit

RESOLVE='Resolve Reserved Media'
PREPARE='Prepare Media Accessibility Checks'
PROBE='Probe Media Delivery'
REQUIRED={RESOLVE,PREPARE,PROBE,'Reserved Content Validation','Media Accessibility Gate','Release Unpublished Reservation','Media Failure Final Result'}
CODE=r'''const r = $('Reserved Content Validation').first().json;
const response = $input.first().json;
const assets = response.data?.assets ?? response.body?.data?.assets ?? [];
if (!Array.isArray(assets)) throw new Error('INVALID_NATIVE_MEDIA_RESPONSE');
return r.asset_ids.map(id => {
  const assetId = String(id).toLowerCase();
  const a = assets.find(v => String(v.id).toLowerCase() === assetId);
  const candidate = typeof a?.preview_url === 'string' ? a.preview_url.trim() : '';
  const valid = /^https:\/\/[^/]+\//i.test(candidate) && candidate.includes('/media/' + assetId + '/') && !/[\x00-\x20\x7f\\#]/.test(candidate) && /\?token=[A-Za-z0-9._%~-]+(?:&|$)/.test(candidate);
  return {json:{asset_id:id,expected_mime:a?.mime_type??null,expected_size:a?.size_bytes??null,delivery_url:valid?candidate:null,resolvable:Boolean(a&&valid&&a.mime_type&&Number(a.size_bytes)>0),resolution_reason:a?.reason??(valid?'DELIVERY_URL_RESOLVED':'NATIVE_PREVIEW_URL_MISSING')}};
});'''

def digest(value):return hashlib.sha256(json.dumps(value,sort_keys=True,separators=(',',':')).encode()).hexdigest()

def patch_graph(nodes,connections,origin):
    nodes=copy.deepcopy(nodes)
    byname={n['name']:n for n in nodes}
    if len(byname)!=len(nodes) or not REQUIRED.issubset(byname):raise ValueError('WORKFLOW_CONTRACT_DRIFT')
    if any(byname[k].get('disabled') for k in REQUIRED):raise ValueError('REQUIRED_NODE_DISABLED')
    resolver=byname[RESOLVE];prepare=byname[PREPARE];probe=byname[PROBE]
    if not resolver.get('credentials',{}).get('httpHeaderAuth') or resolver.get('type')!='n8n-nodes-base.httpRequest':raise ValueError('RESOLVER_AUTHORITY_DRIFT')
    if '/api/social-command/media-vault/library' not in resolver['parameters'].get('url',''):raise ValueError('RESOLVER_SOURCE_DRIFT')
    if 'preview_url' not in prepare['parameters'].get('jsCode','') or probe['parameters'].get('method')!='HEAD':raise ValueError('MEDIA_PROBE_SOURCE_DRIFT')
    p=resolver['parameters'];p.update({'method':'POST','url':origin+'/api/social-command/media-vault/resolve','sendBody':True,'specifyBody':'json','jsonBody':"={{ JSON.stringify({dispatchId: $('Reserved Content Validation').first().json.dispatch_id, campaignId: $('Reserved Content Validation').first().json.campaign_id, format: $('Reserved Content Validation').first().json.format, assetIds: $('Reserved Content Validation').first().json.asset_ids}) }}"})
    p.setdefault('options',{})['timeout']=240000
    p.pop('queryParameters',None);p.pop('sendQuery',None);p.pop('bodyParameters',None)
    resolver.update({'retryOnFail':True,'maxTries':3,'waitBetweenTries':3000})
    prepare['parameters']['jsCode']=CODE
    # Original HEAD gate, release, publication/notification logic, credentials,
    # scheduling, node IDs and all connections remain exactly unchanged.
    return nodes

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--origin',required=True);ap.add_argument('--output',required=True);ap.add_argument('--database',default='/mnt/enterprise-ai/state/n8n/database.sqlite');args=ap.parse_args()
    url=urlsplit(args.origin);origin=args.origin.rstrip('/')
    if url.scheme not in ('http','https') or not url.hostname or url.username or url.password or url.query or url.fragment or url.path not in ('','/') or re.search(r'-\d{8}T\d{6}',url.hostname):raise SystemExit('STABLE_NATIVE_OPS_ORIGIN_REQUIRED')
    os.umask(0o077);out=Path(args.output);out.mkdir(mode=0o700,parents=True,exist_ok=False)
    db=sqlite3.connect(Path(args.database).resolve().as_uri()+'?mode=ro',uri=True,timeout=5);db.row_factory=sqlite3.Row
    rows=db.execute("SELECT * FROM workflow_entity WHERE name LIKE 'AngelCare | Social Command | % | % Autopilot' ORDER BY name").fetchall();manifest=[];held=0
    for row in rows:
        wid=row['id'];name=row['name'];result={'id':wid,'name':name,'active':bool(row['active']),'version':row['versionId'],'active_version':row['activeVersionId']}
        try:
            draft=dict(row);live=draft
            if row['active']:
                live=db.execute('SELECT * FROM workflow_history WHERE versionId=?',(row['activeVersionId'],)).fetchone()
                if not live:raise ValueError('PUBLISHED_VERSION_NOT_FOUND')
                live=dict(live)
                if digest(json.loads(draft['nodes']))!=digest(json.loads(live['nodes'])) or digest(json.loads(draft['connections']))!=digest(json.loads(live['connections'])):raise ValueError('UNPUBLISHED_GRAPH_CHANGES')
            graph=json.loads(live['nodes']);connections=json.loads(live['connections'])
            updated=patch_graph(graph,connections,origin)
            result.update({'original_nodes_sha256':digest(graph),'candidate_nodes_sha256':digest(updated),'connections_sha256':digest(connections),'result':'STAGED'})
            # Store graph-only candidates, not a whole workflow import that could
            # overwrite draft settings, schedules, or credential bindings.
            (out/(wid+'.json')).write_text(json.dumps({'id':wid,'active':bool(row['active']),'versionId':row['versionId'],'activeVersionId':row['activeVersionId'],'originalNodes':graph,'nodes':updated,'connections':connections},ensure_ascii=False,indent=2))
        except (ValueError,KeyError,TypeError) as e:result['result']=str(e);held+=1
        manifest.append(result)
    (out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2));print(f'DISCOVERED={len(rows)} STAGED={len(rows)-held} HELD={held}');print('PRODUCTION_WORKFLOW_WRITES=0 PUBLICATIONS=0');return 2 if held or not rows else 0
if __name__=='__main__':raise SystemExit(main())
