/* 帳號：登入的人存在伺服器，訪客存在這台瀏覽器。沒有伺服器（純靜態開）就只有訪客 */
import * as P from './sim/profile.js';
const KEY = 'sn.guest', LOW = { headers: { 'content-type': 'application/json' }, method: 'POST', credentials: 'same-origin' };
export class Account {
  constructor(F) { this.F = F; this.user = null; this.google = null; this.raid = null; this.old = localStorage.getItem(KEY); let s = null; try { s = JSON.parse(this.old); } catch { } this.s = P.clean(s, F); }
  get guest() { return !this.user; }
  /* 之前以訪客身分進來過 */
  get known() { return !!this.user || this.old !== null; }
  async open() { try { const r = await fetch('/api/me', { credentials: 'same-origin' }), d = r.ok && /json/.test(r.headers.get('content-type') || '') ? await r.json() : null; if (!d) return; this.google = d.google || null; if (d.user) { this.user = d.user; this.s = P.clean(d.save, this.F); } } catch { } }
  keep() { this.old = JSON.stringify(this.s); localStorage.setItem(KEY, this.old); }
  async post(path, body = {}) { const r = await fetch('/api/'+path, { ...LOW, body: JSON.stringify(body) }), d = await r.json().catch(() => ({})); if (r.status === 401) { location.reload(); throw new Error('signed out'); } if (!r.ok) throw new Error(d.error || 'server'); if (d.save) this.s = P.clean(d.save, this.F); return d; }
  async buy(k) { if (this.user) { await this.post('buy', { k }); return; } const w = P.buy(this.s, this.F, k); if (w) throw new Error(w); this.keep(); }
  async equip(k, at) { if (this.user) { await this.post('equip', { k, at }); return; } const w = P.equip(this.s, this.F, k, at); if (w) throw new Error(w); this.keep(); }
  why(k) { return P.why(this.s, this.F, k); }
  kit() { return P.kit(this.s); }
  /* 進場先跟伺服器領一張場次編號，結算時要帶回去 */
  async start() { this.raid = this.user ? (await this.post('raid/start')).id : 'guest'; if (!this.user) this.keep(); }
  async end(r) { const id = this.raid; this.raid = null; if (!id) return; if (this.user) { await this.post('raid/end', { id, ...r }); return; } P.settle(this.s, this.F, r); this.keep(); }
  async out() { await this.post('logout'); location.reload(); }
}
