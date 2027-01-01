/* 搜刮撤離：進場、翻箱子和屍體、在時限內從對面的出口離開。帶出去的才算你的 */
import { Game } from './game.js';
const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Raid extends Game {
  constructor(w, F, seed, kit) { const R = F.raid; super(w, { ...F, enemy: { ...F.enemy, ...R.enemy }, waves: { ...F.waves, ...R.waves, size: [R.guards.length] } }, seed); if (kit) this.reset(seed, kit); }
  get R() { return this.F.raid; }
  /* kit：大廳配好的裝備 { guns, armor, nade, med }；沒給就沿用上一場的 */
  reset(seed, kit = this.kit) { const B = this.base ||= this.F; if (kit) { this.kit = kit; this.F = { ...B, start: { ...B.start, ...kit, guns: kit.guns.slice() } }; } super.reset(seed); this.p.money = 0; }
  begin() {
    const R = this.R, w = this.w, p = this.p, rnd = this.rnd; this.raid = true; this.left = R.time; this.bag = 0; this.found = []; this.use = null; this.hold_ = 0; this.out = 0; this.late = 0; this.home = [p.x, p.z]; this.alive = 0; this.queue = []; this.pause = 0; this.quiet = 0;
    /* 離進場點夠遠的出口才開 */
    this.exits = w.meta.exits.map(([x, z, r, n]) => ({ x, z, r, n, y: w.floor(x, 2, z) ?? 0, on: Math.hypot(x-p.x, z-p.z) > R.far }));
    const S = w.meta.loot.map(([x, z, y, ry]) => ({ x, z, ry, y: w.floor(x, y+.3, z, .6, 3) })).filter(s => s.y !== null); for (let i = S.length-1; i > 0; i--) { const j = rnd()*(i+1) | 0; [S[i], S[j]] = [S[j], S[i]]; } this.crates = S.slice(0, R.crates).map((s, i) => ({ ...s, i, open: false, items: Array.from({ length: 1+(rnd()*2.6 | 0) }, () => this.roll()) }));
    for (const k of R.guards) this.put(k, true); this.total = this.en.length;
  }
  roll() { const L = this.R.items, s = L.reduce((a, b) => a+b.w, 0); let r = this.rnd()*s; for (const i of L) if ((r -= i.w) <= 0) return i; return L[0]; }
  /* 擊殺不直接給錢，要去翻 */
  earn() { }
  /* 裝備在大廳買，場內不賣 */
  can() { return 'closed'; }
  /* 手邊能翻的東西：箱子或還沒翻過的屍體 */
  near() {
    const p = this.p, R = this.R; let b = null, bd = R.reach; const look = (o, x, y, z, kind) => { const d = Math.hypot(x-p.x, z-p.z); if (d > bd || Math.abs(y-p.y) > 1.1 || d > .45 && Math.abs(ang(Math.atan2(-(x-p.x), -(z-p.z))-p.yaw)) > 1.0) return; b = { o, kind, x, y, z }; bd = d; };
    for (const c of this.crates) if (!c.open) look(c, c.x, c.y, c.z, 'crate'); for (const e of this.en) if (e.dead && !e.gone && !e.looted && this.t-e.diedAt > .8) look(e, e.J[0][0], e.J[0][1]-.15, e.J[0][2], 'body'); return b;
  }
  take(it) { const p = this.p, F = this.F; if (it.k === 'med' || it.k === 'nade') p[it.k] = Math.min(F.gear[it.k].max, p[it.k]+1); else if (it.k === 'armor') p.armor = Math.min(100, p.armor+it.a); else if (it.k === 'ammo') for (const s of p.slots) { const g = F.guns[s]; p.guns[s].res = Math.min(g.reserve, p.guns[s].res+Math.ceil(g.reserve*.5)); } else { this.bag += it.v; this.found.push(it); } this.ev.push({ t: 'loot', n: it.n, v: it.v || 0 }); }
  step(dt, I) { this.I = I; super.step(dt, I); }
  waves(dt) {
    if (this.over) return; const p = this.p, R = this.R, I = this.I; this.left -= dt; if (this.left <= 0) { this.over = { win: false, t: .001, stars: 0, by: 'time' }; p.dead = true; this.ev.push({ t: 'dead' }); return; }
    const n = this.near(); this.can_ = n; if (n && I.use && !p.zoom && p.speed < 2.6 && !(I.held && p.guns[p.wp].mag)) { if (this.use !== n.o) { this.use = n.o; this.hold_ = 0; this.ev.push({ t: 'search', k: n.kind, p: [n.x, n.y, n.z] }); } this.hold_ += dt/(n.kind === 'crate' ? R.search : R.body); if (this.hold_ >= 1) { this.use = null; this.hold_ = 0; if (n.kind === 'crate') { n.o.open = true; this.ev.push({ t: 'open', i: n.o.i, p: [n.x, n.y, n.z] }); for (const it of n.o.items) this.take(it); } else { n.o.looted = true; const c = 60+(this.rnd()*12 | 0)*20; this.take({ n: 'Cash', v: c }); if (this.rnd() < .7) this.take(R.items.find(i => i.k === 'ammo')); if (this.rnd() < (n.o.kind === 'heavy' ? 1 : .18)) this.take(this.roll()); } } } else { this.use = null; this.hold_ = Math.max(0, this.hold_-dt*3); }
    /* 撤離：站在出口裡撐滿秒數 */
    const x = this.exits.find(e => e.on && Math.hypot(e.x-p.x, e.z-p.z) < e.r && Math.abs(e.y-p.y) < 2.5); this.at_ = x || null; if (x) { if (!this.out) this.ev.push({ t: 'leaving', n: x.n }); this.out += dt; if (this.out >= R.out) { this.over = { win: true, t: .001, stars: 0, by: x.n }; this.ev.push({ t: 'win' }); } } else this.out = 0;
    /* 最後幾分鐘增援一批批進來，直接往你這邊找 */
    if (this.left < R.late) { this.late -= dt; if (this.late <= 0) { this.late = R.lateGap; this.ev.push({ t: 'late' }); for (let i = 0; i < R.lateSize && this.alive < this.F.waves.alive; i++) this.put(this.rnd() < .6 ? 'rush' : 'inf'); } }
    this.quiet = this.ev.some(e => e.t === 'fire' || e.t === 'efire') ? 0 : this.quiet+dt;
  }
  walk(dt, I) { super.walk(dt, I); const p = this.p; for (const c of this.crates || []) { if (Math.abs(c.y-p.y) > .6) continue; const x = p.x-c.x, z = p.z-c.z, a = Math.cos(c.ry), b = Math.sin(c.ry), u = x*a-z*b, v = x*b+z*a, dx = .78-Math.abs(u), dz = .58-Math.abs(v); if (dx <= 0 || dz <= 0) continue; if (dx < dz) { const s = Math.sign(u)*dx; p.x += s*a; p.z -= s*b; } else { const s = Math.sign(v)*dz; p.x += s*b; p.z += s*a; } } }
}
