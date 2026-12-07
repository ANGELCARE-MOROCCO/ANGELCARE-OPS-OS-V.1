/* Component verification only. No Next/container/image build; no environment files or live database. */
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), http = require('node:http');
const esbuild = require('esbuild');
const app = path.resolve(__dirname, '../..');
const data = process.env.KIDFLIX_HOME_QA_DATA;
if (!data) throw Error('Set KIDFLIX_HOME_QA_DATA to a directory containing catalogue-fr-all.json, catalogue-en-all.json and catalogue-ar-all.json containing arrays of public discovery rows (empty arrays are valid for readiness verification).');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'kidflix-home-qa-'));
const stub = path.join(work, 'next.tsx');
fs.writeFileSync(stub, `import React from 'react';export const useLinkStatus=()=>({pending:false});export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push:u=>location.assign(u),replace:u=>location.replace(u)});export const useParams=()=>({locale:location.pathname.split('/')[2]});export default function Link({href,prefetch,children,...props}){return <a href={href} {...props}>{children}</a>}`);
esbuild.buildSync({ entryPoints: [path.join(__dirname, 'preview-entry.tsx')], bundle: true, outfile: path.join(work, 'client.js'), jsx: 'automatic', nodePaths: [path.join(app, 'node_modules'), path.join(app, '../../node_modules')], alias: {
    '@/angelcare-marketplace/bd-network/public-actions': require('node:path').resolve(__dirname,'../bd-network-r1/browser-public-actions.ts'), 'next/link': stub, 'next/navigation': stub, '@': app }, external: ['/kidflix/*'], logLevel: 'warning' });
const snapshots = Object.fromEntries(['en', 'fr', 'ar'].map(l => [l, JSON.parse(fs.readFileSync(path.join(data, 'catalogue-' + l + '-all.json'), 'utf8'))]));
const mime = file => file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.webp') ? 'image/webp' : file.endsWith('.ttf') ? 'font/ttf' : 'image/png';
const json = (res, value) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(value)); };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname === '/__qa/studio') { res.setHeader('Content-Type', 'text/html'); return res.end('<iframe title="Actual imagery preview" src="/kidflix/fr?imageryPreview=1" style="width:1440px;height:1000px;border:0"></iframe>'); }
  if (u.pathname === '/__qa/catalogue') {
    const rows = snapshots[u.searchParams.get('locale') || 'fr'];
    return json(res, { rows, total: rows.length, counts: Object.fromEntries([...new Set(rows.map(r => r.family))].map(f => [f, rows.filter(r => r.family === f).length])) });
  }
  if (u.pathname === '/api/kidflix/imagery') return json(res, { config: { version: 1, slots: {} }, shared: { version: 1, slots: {} } });
  if (u.pathname === '/api/kidflix/cover') {
    const key = u.searchParams.get('key') || '';
    if (!/^[a-z0-9._-]+$/.test(key)) { res.writeHead(400); return res.end(); }
    const f = path.join(data, 'reference-assets', key + '.img');
    if (fs.existsSync(f)) { res.setHeader('Content-Type', 'image/png'); return fs.createReadStream(f).pipe(res); }
    res.writeHead(404); return res.end();
  }
  if (u.pathname.endsWith('/love')) return json(res, { count: 0, liked: false });
  if (u.pathname.endsWith('/engagement')) return json(res, { available: true, threshold: 5, views: null, clicks: null, nativeAvailable: true });
  if (u.pathname.startsWith('/api/')) return json(res, { edition: {}, rows: [], received: true });
  let f;
  if (u.pathname === '/client.js' || u.pathname === '/client.css') f = path.join(work, path.basename(u.pathname));
  else if (/\.(webp|png|jpg|svg|ttf)$/.test(u.pathname)) {
    f = path.resolve(app, 'public', '.' + decodeURIComponent(u.pathname));
    if (!f.startsWith(path.join(app, 'public') + path.sep)) { res.writeHead(400); return res.end(); }
  }
  if (f) { if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.setHeader('Content-Type', mime(f)); return fs.createReadStream(f).pipe(res); }
  res.setHeader('Content-Type', 'text/html'); res.end('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/client.css"><style>body{margin:0}button,input{font:inherit}</style></head><body><div id="root"></div><script src="/client.js"></script></body></html>');
});
globalThis.__kidflixHomeQAReady = new Promise(resolve => server.listen(Number(process.env.KIDFLIX_HOME_QA_PORT || 4326), '127.0.0.1', () => { console.log('KIDFLIX_HOME_COMPONENT_QA_READY'); resolve(server); }));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
