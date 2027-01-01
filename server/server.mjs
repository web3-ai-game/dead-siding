#!/usr/bin/env node
/* Dead Siding 伺服器：發網頁檔、Google 登入、雲端存檔。零依賴，只用 Node 內建模組。

PORT            預設 8793
GOOGLE_ID       選填，Google 登入的 Client ID（公開值）。沒填就只有訪客
FIRESTORE       選填，projects/P/databases/D。沒填存記憶體，重開就沒了
ORIGIN          選填，允許呼叫 API 的網址，逗號分隔。沒填只收與網址列同一個主機的請求

不需要任何 secret：工作階段是亂數，資料庫只存雜湊；Google 的人只認 sub 的雜湊，不拿信箱與姓名。 */
import http from 'node:http'; import crypto from 'node:crypto'; import { createReadStream, readFileSync, existsSync, statSync } from 'node:fs'; import { join, dirname, extname, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
import { Google, CLIENT_ID } from './google.mjs'; import { Memory, Firestore } from './store.mjs'; import * as P from '../web/js/sim/profile.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), MIME = { '.js': 'text/javascript; charset=utf-8', '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.glb': 'model/gltf-binary' };
const sha = s => crypto.createHash('sha256').update(s).digest('hex'), rnd = () => crypto.randomBytes(32).toString('base64url'), DAY = 864e5, TTL = 30*DAY;
/* 每個來源一段時間內最多幾次 */
class Limit { constructor(n, ms) { this.n = n; this.ms = ms; this.m = new Map(); } hit(k, t = Date.now()) { if (this.m.size > 2e4) for (const [q, e] of this.m) if (t-e.t > this.ms) this.m.delete(q); let e = this.m.get(k); if (!e || t-e.t > this.ms) this.m.set(k, e = { n: 0, t }); return ++e.n <= this.n; } }
class Bad extends Error { constructor(code, error) { super(error); this.code = code; } }

export function createServer({ googleId = '', store = new Memory(), origins = null, load, now = Date.now, rate = 180 } = {}) {
  const F = JSON.parse(readFileSync(join(ROOT, 'web/data/feel.json'))), google = googleId ? new Google(googleId, { now, load }) : null, all = new Limit(rate, 6e4), sign = new Limit(20, 6e5);
  const dist = existsSync(join(ROOT, 'dist.json')) ? JSON.parse(readFileSync(join(ROOT, 'dist.json'))) : null, dir = join(ROOT, dist ? 'dist' : 'web'), raw = () => readFileSync(join(dir, 'index.html'), 'utf8');
  /* 首頁不快取；其他檔案放在帶版本號的路徑下，可以永久快取 */
  const page = () => { const s = raw(); return dist ? s.replace('<head>', `<head><base href="/v/${dist.ver}/">`) : s; }, home = dist ? page() : null, csp = html => { const q = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`).join(' '); return `default-src 'self'; script-src 'self' ${q}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'`; };
  const SAFE = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'strict-transport-security': 'max-age=31536000' };
  const cookies = q => Object.fromEntries((q.headers.cookie || '').split(';').map(c => c.trim().split('=')).filter(c => c.length === 2)), secure = q => q.headers['x-forwarded-proto'] === 'https', name = (q, n) => secure(q) ? '__Host-'+n : n, set = (q, n, v, age) => `${name(q, n)}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure(q) ? '; Secure' : ''}`;
  const who = async q => { const t = cookies(q)[name(q, 's')]; if (!t || t.length > 100) return null; const e = await store.get('sessions', sha(t)); return e && e.d.exp > now() ? { uid: e.d.uid, sid: sha(t) } : null; };
  /* 讀出來、改、寫回去；中途被別的分頁改過就重來 */
  const edit = async (uid, f) => { for (let i = 0; i < 5; i++) { const e = await store.get('players', uid); if (!e) throw new Bad(401, 'signed_out'); const d = { ...e.d, save: P.clean(e.d.save, F) }, r = f(d); if (await store.put('players', uid, d, e.ver)) return { ...r, save: d.save }; } throw new Bad(409, 'busy'); };
  const need = async q => { const w = await who(q); if (!w) throw new Bad(401, 'signed_out'); return w; }, rule = w => { if (w) throw new Bad(400, w); };
  const API = {
    async 'GET me'(q) { const w = await who(q), e = w && await store.get('players', w.uid); return { google: google ? googleId : null, user: e ? { name: e.d.name } : null, save: e ? P.clean(e.d.save, F) : null }; },
    async 'POST google/start'(q, b, r) { if (!google) throw new Bad(404, 'off'); const n = rnd(); r.setHeader('set-cookie', set(q, 'n', n, 600)); return { nonce: sha(n) }; },
    async 'POST google'(q, b, r, ip) {
      if (!google) throw new Bad(404, 'off'); if (!sign.hit(ip)) throw new Bad(429, 'slow'); const n = cookies(q)[name(q, 'n')]; if (!n) throw new Bad(400, 'bad_google'); let p; try { p = await google.verify(b.token); } catch (e) { if (e.down) throw new Bad(503, 'google_down'); throw e; } if (!p || p.nonce !== sha(n)) throw new Bad(400, 'bad_google');
      if (!await store.get('players', p.g)) await store.put('players', p.g, { name: 'Operator '+(1000+crypto.randomInt(9000)), at: now(), save: P.fresh(F) }, null); const t = rnd(); await store.put('sessions', sha(t), { uid: p.g, exp: now()+TTL }); r.setHeader('set-cookie', [set(q, 's', t, TTL/1000), set(q, 'n', '', 0)]); return {};
    },
    async 'POST logout'(q, b, r) { const w = await who(q); if (w) await store.del('sessions', w.sid); r.setHeader('set-cookie', set(q, 's', '', 0)); return {}; },
    async 'POST buy'(q, b) { const w = await need(q); return edit(w.uid, d => { rule(P.buy(d.save, F, b.k)); }); },
    async 'POST equip'(q, b) { const w = await need(q); return edit(w.uid, d => { rule(P.equip(d.save, F, b.k, b.at)); }); },
    /* 上一場沒結算就再開一場，上一場算沒出來 */
    async 'POST raid/start'(q) { const w = await need(q), id = rnd(); return edit(w.uid, d => { if (d.raid) P.settle(d.save, F, { win: false }); d.raid = { id, at: now() }; return { id }; }); },
    async 'POST raid/end'(q, b) { const w = await need(q); return edit(w.uid, d => { if (!d.raid || d.raid.id !== b.id) throw new Bad(409, 'no_raid'); const s = (now()-d.raid.at)/1000; d.raid = null; return P.settle(d.save, F, b, s > F.raid.time+900 ? 0 : s); }); },
  };
  const json = (r, code, d) => { const s = JSON.stringify(d); r.writeHead(code, { ...SAFE, 'content-type': 'application/json', 'cache-control': 'no-store', 'content-length': Buffer.byteLength(s) }); r.end(s); };
  const same = q => { const o = q.headers.origin; if (!o) return false; if (origins) return origins.includes(o); try { return new URL(o).host === q.headers.host; } catch { return false; } };
  const body = q => new Promise((ok, no) => { let s = '', n = 0; q.on('data', c => { if ((n += c.length) > 8192) { no(new Bad(413, 'big')); q.destroy(); } else s += c; }); q.on('end', () => { try { const d = JSON.parse(s || '{}'); if (!d || typeof d !== 'object' || Array.isArray(d)) throw 0; ok(d); } catch { no(new Bad(400, 'json')); } }); q.on('error', no); });
  async function api(q, r, path) {
    try { const ip = (q.headers['x-forwarded-for'] || '').split(',').pop().trim() || q.socket.remoteAddress; if (!all.hit(ip)) throw new Bad(429, 'slow'); const key = q.method+' '+path, f = Object.hasOwn(API, key) && API[key]; if (!f) throw new Bad(404, 'none'); let b = {}; if (q.method === 'POST') { if (!same(q) || !/^application\/json\b/.test(q.headers['content-type'] || '')) throw new Bad(403, 'origin'); b = await body(q); } json(r, 200, await f(q, b, r, ip)); } catch (e) { if (!(e instanceof Bad)) console.error(path, e.message); if (!r.headersSent) json(r, e.code && e instanceof Bad ? e.code : 500, { error: e instanceof Bad ? e.message : 'server' }); }
  }
  function file(q, r, path) {
    const v = /^\/v\/([0-9a-f]{12})\/(.*)$/.exec(path); let p; try { p = normalize(decodeURIComponent(v ? v[2] : path.slice(1))); } catch { p = '..'; } const miss = () => { r.writeHead(404, { ...SAFE, 'content-type': 'text/plain' }); r.end('Not found'); };
    if (p === '.' || p === '' || p === 'index.html') { const s = home || page(); r.writeHead(200, { ...SAFE, 'content-type': MIME['.html'], 'cache-control': 'no-cache', 'content-security-policy': csp(s), 'content-length': Buffer.byteLength(s) }); return r.end(q.method === 'HEAD' ? undefined : s); }
    if (p.startsWith('..') || p.startsWith('/') || p.includes('\0') || /(^|\/)\./.test(p) || (dist ? !Object.hasOwn(dist.files, p) : !existsSync(join(dir, p)) || !statSync(join(dir, p)).isFile())) return miss();
    const ok = (q.headers['accept-encoding'] || '').split(',').map(s => s.split(';')[0].trim()), enc = dist ? dist.files[p].find(e => ok.includes(e)) : null, f = join(dir, p)+(enc === 'br' ? '.br' : enc ? '.gz' : ''), H = { ...SAFE, 'content-type': MIME[extname(p)] || 'application/octet-stream', 'cache-control': dist && v && v[1] === dist.ver ? 'public, max-age=31536000, immutable' : 'no-cache', 'content-length': statSync(f).size, vary: 'accept-encoding' }; if (enc) H['content-encoding'] = enc; r.writeHead(200, H); if (q.method === 'HEAD') return r.end(); createReadStream(f).on('error', () => r.destroy()).pipe(r);
  }
  return http.createServer((q, r) => { const path = q.url.split('?')[0]; if (path.startsWith('/api/')) return api(q, r, path.slice(5)); if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405); return r.end(); } file(q, r, path); });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const E = process.env, id = (E.GOOGLE_ID || '').trim(), db = (E.FIRESTORE || '').trim(); if (id && !CLIENT_ID.test(id)) { console.error('GOOGLE_ID 格式不對'); process.exit(1); } if (db && !/^projects\/[a-z0-9-]+\/databases\/[a-z0-9()-]+$/.test(db)) { console.error('FIRESTORE 格式不對'); process.exit(1); }
  /* 正式環境開了登入卻沒接資料庫，玩家的存檔會憑空消失，所以拒絕啟動 */
  if (E.K_SERVICE && id && !db) { console.error('開了 Google 登入就一定要設 FIRESTORE'); process.exit(1); }
  const s = createServer({ googleId: id, store: db ? new Firestore(db) : new Memory(), origins: E.ORIGIN ? E.ORIGIN.split(',').map(x => x.trim()) : null }), port = +(E.PORT || 8793); s.listen(port, E.K_SERVICE ? '0.0.0.0' : '127.0.0.1', () => console.log(`http://127.0.0.1:${port}  Google 登入：${id ? '開' : '關'}  存檔：${db ? 'Firestore' : '記憶體'}`)); process.on('SIGTERM', () => { s.close(() => process.exit(0)); setTimeout(() => process.exit(0), 8000).unref(); });
}
