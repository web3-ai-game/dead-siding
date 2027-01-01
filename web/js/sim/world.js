/* 讀烘焙好的地圖：幾何、碰撞、導航。node 與瀏覽器共用 */
import { ray, push, H, MOVE, SHOT } from './bvh.js';
export { H, MOVE, SHOT };
const K = { Int16Array, Uint16Array, Int8Array, Uint8Array, Uint32Array, Int32Array, Float32Array };
export class World {
  constructor(meta, buf) {
    const v = this.v = {}; for (const k in meta.views) { const [t, at, n] = meta.views[k]; v[k] = new K[t](buf, at, n); } this.meta = meta;
    for (const g of meta.groups) { const d = v[g+'.i'], o = new Uint32Array(d.length); let l = 0; for (let i = 0; i < d.length; i++) o[i] = l += d[i]; v[g+'.i'] = o; }
    const T = v['b.tri'], tri = new Float32Array(T.length), m = v['b.meta'], n = m.length/2, box = new Float32Array(n*6); for (let i = 0; i < T.length; i++) tri[i] = T[i]/meta.q;
    for (let i = n-1; i >= 0; i--) { const s = m[i*2], c = m[i*2+1], o = i*6; if (c) { for (let k = 0; k < 3; k++) { let a = 1e9, b = -1e9; for (let j = s*9+k; j < (s+c)*9; j += 3) { if (tri[j] < a) a = tri[j]; if (tri[j] > b) b = tri[j]; } box[o+k] = a-1e-3; box[o+3+k] = b+1e-3; } } else for (let k = 0; k < 3; k++) { box[o+k] = Math.min(box[s*6+k], box[s*6+6+k]); box[o+3+k] = Math.max(box[s*6+3+k], box[s*6+9+k]); } }
    this.b = { box, meta: m, tri, flag: v['b.flag'] }; this.np = v['nav.p']; this.lo = v['nav.lo']; this.hi = v['nav.hi']; this.nn = this.np.length/3; const l = v['nav.l']; this.nl = new Int32Array(l.length); for (let i = 0; i < l.length; i++) this.nl[i] = l[i] ? (i>>3)+l[i] : -1;
    this.grid = new Map(); for (let i = 0; i < this.nn; i++) { const k = this.key(this.np[i*3], this.np[i*3+2]); (this.grid.get(k) || this.grid.set(k, []).get(k)).push(i); } this.g = new Float32Array(this.nn); this.from = new Int32Array(this.nn); this.mark = new Uint32Array(this.nn); this.run = 0;
  }
  key(x, z) { return Math.round((x+126)/.8)*1000+Math.round((z+76)/.8); }
  ray(p, d, max, mask = SHOT, any = false) { return ray(this.b, p[0], p[1], p[2], d[0], d[1], d[2], max, mask, any); }
  clear(a, b) { const x = b[0]-a[0], y = b[1]-a[1], z = b[2]-a[2], l = Math.hypot(x, y, z); return l < 1e-4 || ray(this.b, a[0], a[1], a[2], x/l, y/l, z/l, l, SHOT, true) === Infinity; }
  floor(x, y, z, up = .6, down = 6) { const t = ray(this.b, x, y+up, z, 0, -1, 0, up+down, MOVE); return t === Infinity ? null : y+up-t; }
  node(x, y, z, R = 4) { let b = -1, d = 1e9; const cx = Math.round((x+126)/.8), cz = Math.round((z+76)/.8); for (let r = 0; r <= R; r++) { for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; for (const n of this.grid.get((cx+i)*1000+cz+j) || []) { const e = Math.hypot(this.np[n*3]-x, (this.np[n*3+1]-y)*2, this.np[n*3+2]-z); if (e < d) { d = e; b = n; } } } if (b >= 0 && d < 3) return b; } return b; }
  /* 從出生點走得到的節點 */
  reach(a) { if (this.rc?.a === a) return this.rc.r; const r = new Uint8Array(this.nn), q = [a]; r[a] = 1; while (q.length) { const i = q.pop(); for (let d = 0; d < 8; d++) { const m = this.nl[i*8+d]; if (m >= 0 && !r[m]) { r[m] = 1; q.push(m); } } } this.rc = { a, r }; return r; }
  /* A*，回傳節點座標陣列（已拉直） */
  path(a, b, max = 14000) {
    if (a < 0 || b < 0) return null; if (a === b) return []; const P = this.np, L = this.nl, r = ++this.run, h = i => Math.hypot(P[i*3]-P[b*3], (P[i*3+1]-P[b*3+1])*1.5, P[i*3+2]-P[b*3+2]), hp = [[h(a), a]]; this.g[a] = 0; this.from[a] = -1; this.mark[a] = r; let n = 0;
    const up = e => { let i = hp.length; hp.push(e); while (i) { const p = i-1>>1; if (hp[p][0] <= e[0]) break; hp[i] = hp[p]; i = p; } hp[i] = e; }, pop = () => { const t = hp[0], e = hp.pop(); if (hp.length) { let i = 0; for (;;) { let c = i*2+1; if (c >= hp.length) break; if (c+1 < hp.length && hp[c+1][0] < hp[c][0]) c++; if (hp[c][0] >= e[0]) break; hp[i] = hp[c]; i = c; } hp[i] = e; } return t; };
    while (hp.length && n++ < max) { const [f, i] = pop(); if (i === b) { const o = []; for (let k = b; k >= 0; k = this.from[k]) o.push([P[k*3], P[k*3+1], P[k*3+2]]); return o.reverse(); } if (f > this.g[i]+h(i)+1e-3) continue; for (let d = 0; d < 8; d++) { const m = L[i*8+d]; if (m < 0) continue; const c = this.g[i]+Math.hypot(P[m*3]-P[i*3], P[m*3+1]-P[i*3+1], P[m*3+2]-P[i*3+2])*(d%2 ? 1.03 : 1)+(this.hi[m] || this.lo[m] ? .12 : 0); if (this.mark[m] !== r || c < this.g[m]-1e-4) { this.mark[m] = r; this.g[m] = c; this.from[m] = i; up([c+h(m), m]); } } } return null;
  }
  /* 走路：膠囊用三顆球近似；p 是腳底 */
  walk(p, v, dt, h, r = .3) {
    const n = Math.max(1, Math.ceil(Math.hypot(v[0], v[1], v[2])*dt/.12)); let g = false; for (let k = 0; k < n; k++) { for (let i = 0; i < 3; i++) p[i] += v[i]*dt/n; for (const y of [r, Math.max(r+.02, h*.55), h-r]) { const c = [p[0], p[1]+y, p[2]], o = c.slice(), N = [0, 0, 0], up = push(this.b, c, r, MOVE, N); if (up < -1+1e-9 && N[1] === 0 && N[0] === 0) continue; if (y === r && up > .62) { p[1] += c[1]-o[1]+Math.hypot(c[0]-o[0], c[2]-o[2])*.0; g = true; if (v[1] < 0) v[1] = 0; if (N[1] < .9*Math.hypot(...N)) { p[0] += c[0]-o[0]; p[2] += c[2]-o[2]; } } else { p[0] += c[0]-o[0]; p[1] += c[1]-o[1]; p[2] += c[2]-o[2]; const l = Math.hypot(...N); if (l > 1e-6) { const d = (v[0]*N[0]+v[1]*N[1]+v[2]*N[2])/(l*l); if (d < 0) { v[0] -= N[0]*d; v[1] -= N[1]*d; v[2] -= N[2]*d; } } } } } return g;
  }
}
