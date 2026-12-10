// Jenca Studio local UI — zero-dependency Node server. Key lives only here (.env or X-Jenca-Key header).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
// minimal .env loader
try {
  for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch {}
const PORT = +process.env.PORT || 8787;
const HOST = process.env.HOST || '0.0.0.0';
const BASE = (process.env.JENCA_BASE_URL || 'https://api.jencastudio.com').replace(/\/$/, '');
const OUT = path.join(ROOT, 'outputs');
const HIST = path.join(ROOT, 'data', 'history.json');
let ARCHIVE_OK = true;
try {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(path.dirname(HIST), { recursive: true });
  fs.accessSync(OUT, fs.constants.W_OK);
} catch { ARCHIVE_OK = false; console.warn('outputs/ is not writable — results will be shown from their original Jenca URLs'); }

const MIME = { '.woff2': 'font/woff2', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.srt': 'text/plain; charset=utf-8' };

const SITE_USER = process.env.SITE_USER || 'yuri';
const SITE_PASSWORD = process.env.SITE_PASSWORD || '';
const safeEq = (a, b) => { const A = Buffer.from(a), B = Buffer.from(b); return A.length === B.length && crypto.timingSafeEqual(A, B); };
function authorized(req) {
  if (!SITE_PASSWORD) return false; // fail closed
  const m = /^Basic (\S+)$/i.exec(req.headers.authorization || '');
  if (!m) return false;
  const dec = Buffer.from(m[1], 'base64').toString('utf8'); const i = dec.indexOf(':');
  if (i < 0) return false;
  const u = safeEq(dec.slice(0, i), SITE_USER), p = safeEq(dec.slice(i + 1), SITE_PASSWORD);
  return u && p;
}

const keyFor = (req) => (req.headers['x-jenca-key'] || '').toString().trim() || process.env.JENCA_API_KEY || '';
const send = (res, code, obj) => { const b = typeof obj === 'string' ? obj : JSON.stringify(obj); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(b); };
const readBody = (req) => new Promise((ok, bad) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => ok(Buffer.concat(c))); req.on('error', bad); });
const loadHist = () => { try { return JSON.parse(fs.readFileSync(HIST, 'utf8')); } catch { return []; } };
const saveHist = (h) => fs.writeFileSync(HIST, JSON.stringify(h, null, 1));
const mask = (k) => (k ? k.slice(0, 9) + '…' + k.slice(-4) : '');

async function proxy(req, res, url) {
  const key = keyFor(req);
  const target = BASE + url.pathname.replace(/^\/api\/jenca/, '') + url.search;
  if (!/^\/v1\//.test(target.slice(BASE.length))) return send(res, 400, { error: 'bad path' });
  const headers = {};
  if (key) headers.Authorization = 'Bearer ' + key;
  if (req.headers['content-type']) headers['Content-Type'] = req.headers['content-type'];
  const init = { method: req.method, headers, signal: AbortSignal.timeout(120000) };
  if (!['GET', 'HEAD'].includes(req.method)) init.body = await readBody(req);
  try {
    const r = await fetch(target, init);
    const buf = Buffer.from(await r.arrayBuffer());
    res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') || 'application/json', 'Cache-Control': 'no-store', ...(r.headers.get('retry-after') ? { 'Retry-After': r.headers.get('retry-after') } : {}) });
    res.end(buf);
  } catch (e) { send(res, 502, { error: 'Не удалось связаться с Jenca API: ' + (e.cause?.code || e.message) }); }
}

async function archive(req, res) {
  const { url: u, kind, meta } = JSON.parse((await readBody(req)).toString() || '{}');
  if (!u) return send(res, 400, { error: 'url required' });
  const abs = /^https?:/.test(u) ? u : BASE + (u.startsWith('/') ? '' : '/') + u;
  const host = new URL(abs).host;
  if (!/(^|\.)jencastudio\.com$/.test(host) && !meta?.allowExternal) { /* external hosts (CDN) are allowed too but sent without key */ }
  const key = keyFor(req);
  const hdr = host === new URL(BASE).host && key ? { Authorization: 'Bearer ' + key } : {};
  let r;
  try { r = await fetch(abs, { headers: hdr, signal: AbortSignal.timeout(180000) }); } catch (e) { return send(res, 502, { error: 'download failed: ' + e.message }); }
  if (!r.ok) return send(res, 502, { error: 'download failed: HTTP ' + r.status });
  const ct = (r.headers.get('content-type') || '').split(';')[0];
  let ext = path.extname(new URL(abs).pathname).toLowerCase();
  if (!MIME[ext]) ext = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'video/mp4': '.mp4', 'audio/mpeg': '.mp3', 'audio/wav': '.wav', 'text/plain': '.txt' }[ct] || '.bin';
  const id = Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  const file = id + ext;
  const data = Buffer.from(await r.arrayBuffer());
  if (!ARCHIVE_OK) return send(res, 200, { id, file: abs, url: abs, kind: kind || 'file', created: new Date().toISOString(), meta: meta || {}, remote: true });
  try { fs.writeFileSync(path.join(OUT, file), data); } catch {
    ARCHIVE_OK = false;
    return send(res, 200, { id, file: abs, url: abs, kind: kind || 'file', created: new Date().toISOString(), meta: meta || {}, remote: true });
  }
  const item = { id, file, url: '/outputs/' + file, kind: kind || 'file', created: new Date().toISOString(), meta: meta || {} };
  try { const h = loadHist(); h.unshift(item); saveHist(h); } catch { ARCHIVE_OK = false; }
  send(res, 200, item);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end('ok'); }
  if (!authorized(req)) { res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Jenca Studio", charset="UTF-8"', 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Требуется вход'); }
  try {
    if (url.pathname === '/api/config') {
      const k = keyFor(req);
      return send(res, 200, { hasEnvKey: !!process.env.JENCA_API_KEY, keyMask: mask(k), base: BASE });
    }
    if (url.pathname.startsWith('/api/jenca/')) return await proxy(req, res, url);
    if (url.pathname === '/api/archive' && req.method === 'POST') return await archive(req, res);
    if (url.pathname === '/api/history' && req.method === 'GET') return send(res, 200, { items: loadHist() });
    if (url.pathname === '/api/history' && req.method === 'DELETE') {
      const id = url.searchParams.get('id'); const h = loadHist(); const it = h.find((x) => x.id === id);
      if (it) { try { fs.unlinkSync(path.join(OUT, it.file)); } catch {} saveHist(h.filter((x) => x.id !== id)); }
      return send(res, 200, { ok: true });
    }
    // static
    let p = decodeURIComponent(url.pathname); if (p === '/') p = '/index.html';
    const base = p.startsWith('/outputs/') ? OUT : path.join(ROOT, 'public');
    const rel = p.startsWith('/outputs/') ? p.slice(9) : p;
    const f = path.normalize(path.join(base, rel));
    if (!f.startsWith(base + path.sep)) return send(res, 403, { error: 'forbidden' });
    const st = fs.statSync(f); if (!st.isFile()) throw 0;
    const ext = path.extname(f).toLowerCase();
    const range = req.headers.range;
    const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' };
    if (range) { const m = /bytes=(\d*)-(\d*)/.exec(range); const s = m[1] ? +m[1] : 0, e = m[2] ? +m[2] : st.size - 1;
      res.writeHead(206, { ...headers, 'Content-Range': `bytes ${s}-${e}/${st.size}`, 'Content-Length': e - s + 1 }); return fs.createReadStream(f, { start: s, end: e }).pipe(res); }
    res.writeHead(200, { ...headers, 'Content-Length': st.size });
    fs.createReadStream(f).pipe(res);
  } catch (e) {
    if (!res.headersSent) send(res, e === 0 || e?.code === 'ENOENT' ? 404 : 500, { error: e === 0 || e?.code === 'ENOENT' ? 'not found' : String(e.message || e) });
  }
}).listen(PORT, HOST, () => console.log(`Jenca Studio UI: http://${HOST}:${PORT}  (key ${process.env.JENCA_API_KEY ? 'loaded from .env' : 'NOT set — enter in UI settings'})`));
