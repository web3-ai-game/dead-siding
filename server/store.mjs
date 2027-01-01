/* 存檔。正式環境用 Firestore（走 REST，金鑰由 Cloud Run 的服務帳號即時換發，程式裡沒有任何密鑰）；本機沒設 FIRESTORE 就存記憶體。
   ver 是樂觀鎖：null 代表這筆必須還不存在，對不上就回 false，由呼叫端重讀重做 */
export class Memory {
  constructor() { this.m = new Map(); this.n = 0; }
  async get(c, id) { const e = this.m.get(c+'/'+id); return e ? { d: JSON.parse(e.d), ver: e.ver } : null; }
  async put(c, id, d, ver) { const k = c+'/'+id, e = this.m.get(k); if (ver === null ? e : ver !== undefined && e?.ver !== ver) return false; this.m.set(k, { d: JSON.stringify(d), ver: String(++this.n) }); return true; }
  async del(c, id) { this.m.delete(c+'/'+id); }
}
const META = 'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token';
export class Firestore {
  /* db 形如 projects/P/databases/D */
  constructor(db) { this.base = `https://firestore.googleapis.com/v1/${db}/documents/`; this.tok = null; this.until = 0; }
  async token() { if (Date.now() < this.until) return this.tok; return this.job ||= (async () => { const r = await fetch(META, { headers: { 'metadata-flavor': 'Google' }, signal: AbortSignal.timeout(4000) }); if (!r.ok) throw new Error('metadata '+r.status); const d = await r.json(); this.tok = d.access_token; this.until = Date.now()+(d.expires_in-120)*1000; return this.tok; })().finally(() => { this.job = null; }); }
  async call(method, path, body) { const r = await fetch(this.base+path, { method, headers: { authorization: 'Bearer '+await this.token(), 'content-type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000) }); return r; }
  async get(c, id) { const r = await this.call('GET', c+'/'+id); if (r.status === 404) return null; if (!r.ok) throw new Error('firestore get '+r.status); const d = await r.json(); return { d: JSON.parse(d.fields.d.stringValue), ver: d.updateTime }; }
  async put(c, id, d, ver) { const q = ver === null ? '?currentDocument.exists=false' : ver !== undefined ? '?currentDocument.updateTime='+encodeURIComponent(ver) : '', fields = { d: { stringValue: JSON.stringify(d) } }; if (d.exp) fields.exp = { timestampValue: new Date(d.exp).toISOString() }; const r = await this.call('PATCH', c+'/'+id+q, { fields }); if (r.ok) return true; if ([400, 404, 409, 412].includes(r.status)) { const e = await r.json().catch(() => null); if (['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'NOT_FOUND', 'ABORTED'].includes(e?.error?.status)) return false; } throw new Error('firestore put '+r.status); }
  async del(c, id) { const r = await this.call('DELETE', c+'/'+id); if (!r.ok && r.status !== 404) throw new Error('firestore del '+r.status); }
}
