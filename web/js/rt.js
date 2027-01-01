/* 顯示卡光線追蹤：烘焙光照與遊戲內倒影共用同一份走訪程式。three 與瀏覽器物件都不碰 */
import { build } from './sim/bvh.js';
/* 每種材質給光線看的平均反照率；tint 對應 mats.js 的色調 */
const PAINT = [[.20, .045, .025], [.035, .085, .13], [.23, .15, .035], [.10, .13, .10], [.16, .155, .14]];
export const ALB = { brickwall: [.24, .145, .11], inner: [.34, .32, .27], brick: [.25, .13, .09], trim: [.30, .29, .27], wood: [.14, .105, .075], metal: [.13, .13, .12], corr: [.17, .12, .09], conc: [.27, .26, .24], stripe: [.35, .27, .05], rust: [.13, .075, .045], crane: [.36, .24, .03], roof: [.09, .088, .085], broken: [.30, .28, .25], plaster: [.38, .35, .29], floor: [.20, .195, .18], burlap: [.26, .22, .15], rail: [.16, .13, .11], ground: [.13, .125, .115], tread: [.12, .10, .075], sign: [.3, .28, .24], paper: [.42, .39, .32], dark: [.03, .03, .032], lamp: [1, 1, 1], prop: [.14, .11, .09] }, paint = t => PAINT[Math.min(4, t*5 | 0)];
const pk = c => Math.min(255, c[0]*255+.5) | (Math.min(255, c[1]*255+.5) << 8) | (Math.min(255, c[2]*255+.5) << 16);
/* 把世界幾何打包成顯示卡讀得懂的兩塊：節點（每個 8 個 uint）、三角形（每個 16 個 uint） */
export function pack(world, extra = [], { lamps = true, light, vid } = {}) {
  const M = world.meta, v = world.v, q = 1/M.q, names = M.groups.filter(g => !g.startsWith('far/') && !['wire', 'glass'].includes(g) && (lamps || g !== 'lamp')); let n = 0; for (const g of names) n += v[g+'.i'].length/3; for (const e of extra) n += e.tri.length/9;
  const T = new Float32Array(n*9), A = new Uint32Array(n*7); let o = 0; for (const g of names) { const P = v[g+'.p'], I = v[g+'.i'], l = v[g+'.l'], a = v[g+'.a'], c0 = ALB[g] || [.25, .24, .22], li = light?.[g]; for (let i = 0; i < I.length; i += 3, o++) { let E = [0, 0, 0]; for (let j = 0; j < 3; j++) { const s = I[i+j]; T[o*9+j*3] = P[s*3]*q; T[o*9+j*3+1] = P[s*3+1]*q; T[o*9+j*3+2] = P[s*3+2]*q; if (l) A[o*7+j] = l[s*2] | (l[s*2+1] << 16); if (vid && !A[o*7+j]) A[o*7+j] = vid[g]+s; if (li) for (let k = 0; k < 3; k++) E[k] += li[s*3+k]/3; } const t = a[I[i]*4+3]/255; A[o*7+3] = pk(g === 'paint' ? paint(t) : c0) | (g === 'lamp' ? (1+Math.min(4, t*5 | 0)) << 24 : 0); A[o*7+4] = pk(E.map(x => x/255)); A[o*7+5] = l && (l[I[i]*2] || l[I[i]*2+1]) ? 1 : 0; } }
  for (const [ei, e] of extra.entries()) for (let i = 0; i < e.tri.length; i += 9, o++) { if (vid) A[o*7] = A[o*7+1] = A[o*7+2] = vid.extra[ei]+i/9; T.set(e.tri.subarray(i, i+9), o*9); A[o*7+3] = pk(e.c || ALB.prop); A[o*7+4] = e.light?.[i/9] || 0; }
  const b = build(T, null, n, true), N = new Uint32Array(b.meta.length/2*8), Nf = new Float32Array(N.buffer); for (let i = 0; i < b.meta.length/2; i++) { Nf.set(b.box.subarray(i*6, i*6+3), i*8); N[i*8+3] = b.meta[i*2]; Nf.set(b.box.subarray(i*6+3, i*6+6), i*8+4); N[i*8+7] = b.meta[i*2+1]; }
  const R = new Uint32Array(n*16), Rf = new Float32Array(R.buffer); for (let i = 0; i < n; i++) { const s = b.idx[i], t = s*9, d = i*16; for (let k = 0; k < 3; k++) { Rf[d+k] = T[t+k]; Rf[d+4+k] = T[t+3+k]-T[t+k]; Rf[d+8+k] = T[t+6+k]-T[t+k]; } R[d+3] = A[s*7]; R[d+7] = A[s*7+1]; R[d+11] = A[s*7+2]; R[d+12] = A[s*7+3]; R[d+13] = A[s*7+4]; R[d+14] = A[s*7+5]; } return { nodes: N, tris: R, n };
}
/* 走訪。傳指標，烘焙頁與 three 的節點材質都能用 */
export const WGSL = {
  hit: `struct RtHit { t: f32, u: f32, v: f32, i: u32, back: u32 }`,
  trace: `fn rtTrace(N: ptr<storage, array<vec4u>, read>, T: ptr<storage, array<vec4u>, read>, o: vec3f, d: vec3f, tmax: f32, anyHit: bool) -> RtHit {
  var h = RtHit(tmax, 0.0, 0.0, 0xffffffffu, 0u); let iv = 1.0/select(d, vec3f(1e-9), abs(d) < vec3f(1e-9)); var st: array<u32, 32>; var sp = 0; var n = 0u;
  for (var it = 0; it < 700; it++) { let a = (*N)[n*2u]; let b = (*N)[n*2u+1u]; var pop = true;
    if (b.w == 0u) { let l = a.w; let l0 = bitcast<vec3f>((*N)[l*2u].xyz); let l1 = bitcast<vec3f>((*N)[l*2u+1u].xyz); let r0 = bitcast<vec3f>((*N)[l*2u+2u].xyz); let r1 = bitcast<vec3f>((*N)[l*2u+3u].xyz);
      let a0 = (l0-o)*iv; let a1 = (l1-o)*iv; let b0 = (r0-o)*iv; let b1 = (r1-o)*iv; let an = min(a0, a1); let ax = max(a0, a1); let bn = min(b0, b1); let bx = max(b0, b1);
      let ta = max(max(an.x, an.y), max(an.z, 0.0)); let tA = min(min(ax.x, ax.y), min(ax.z, h.t)); let tb = max(max(bn.x, bn.y), max(bn.z, 0.0)); let tB = min(min(bx.x, bx.y), min(bx.z, h.t)); let ha = ta <= tA; let hb = tb <= tB;
      if (ha && hb) { let first = select(l+1u, l, ta <= tb); if (sp < 31) { st[sp] = select(l, l+1u, ta <= tb); sp++; } n = first; pop = false; } else if (ha) { n = l; pop = false; } else if (hb) { n = l+1u; pop = false; } }
    else { for (var i = a.w; i < a.w+b.w; i++) { let q0 = (*T)[i*4u]; let p = bitcast<vec3f>(q0.xyz); let e1 = bitcast<vec3f>((*T)[i*4u+1u].xyz); let e2 = bitcast<vec3f>((*T)[i*4u+2u].xyz); let c = cross(d, e2); let det = dot(e1, c); if (abs(det) < 1e-12) { continue; } let f = 1.0/det; let s = o-p; let u = dot(s, c)*f; if (u < 0.0 || u > 1.0) { continue; } let q = cross(s, e1); let v = dot(d, q)*f; if (v < 0.0 || u+v > 1.0) { continue; } let t = dot(e2, q)*f; if (t > 1e-4 && t < h.t) { h = RtHit(t, u, v, i, select(0u, 1u, det < 0.0)); if (anyHit) { return h; } } } }
    if (pop) { if (sp == 0) { break; } sp--; n = st[sp]; } }
  return h; }`,
};
