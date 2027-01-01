/* 三角形 BVH：子彈、視線、走路碰撞共用。離線建好存檔，瀏覽器直接讀 */
export const MOVE = 1, SHOT = 2;
export function build(P, flags, n, order = false) {                         // P: 每個三角形 9 個 float
  const idx = new Uint32Array(n), C = new Float32Array(n*3), B = new Float32Array(n*6); for (let i = 0; i < n; i++) { idx[i] = i; for (let k = 0; k < 3; k++) { const a = P[i*9+k], b = P[i*9+3+k], c = P[i*9+6+k], lo = Math.min(a, b, c), hi = Math.max(a, b, c); B[i*6+k] = lo; B[i*6+3+k] = hi; C[i*3+k] = (lo+hi)/2; } }
  const box = [], meta = []; let cnt = 0; const NB = 16;
  const node = () => { box.push(0, 0, 0, 0, 0, 0); meta.push(0, 0); return cnt++; };
  const area = b => { const x = b[3]-b[0], y = b[4]-b[1], z = b[5]-b[2]; return x < 0 ? 0 : x*y+y*z+z*x; }, E0 = () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], grow = (b, i) => { for (let k = 0; k < 3; k++) { if (B[i*6+k] < b[k]) b[k] = B[i*6+k]; if (B[i*6+3+k] > b[3+k]) b[3+k] = B[i*6+3+k]; } }, join = (a, b) => { for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], b[k]); a[3+k] = Math.max(a[3+k], b[3+k]); } };
  const st = [[node(), 0, n]];
  while (st.length) {
    const [me, s, e] = st.pop(), bb = E0(), cb = E0(); for (let q = s; q < e; q++) { const i = idx[q]; grow(bb, i); for (let k = 0; k < 3; k++) { cb[k] = Math.min(cb[k], C[i*3+k]); cb[3+k] = Math.max(cb[3+k], C[i*3+k]); } } for (let k = 0; k < 6; k++) box[me*6+k] = bb[k];
    let best = 1e18, ax = -1, sp = 0; if (e-s > 4) for (let k = 0; k < 3; k++) { const w = cb[3+k]-cb[k]; if (w < 1e-6) continue; const bn = Array.from({ length: NB }, E0), bc = new Uint32Array(NB); for (let q = s; q < e; q++) { const i = idx[q], b = Math.min(NB-1, (C[i*3+k]-cb[k])/w*NB | 0); bc[b]++; grow(bn[b], i); } const R = new Float64Array(NB); let a = E0(), c = 0; for (let b = NB-1; b > 0; b--) { join(a, bn[b]); c += bc[b]; R[b] = area(a)*c; } a = E0(); c = 0; for (let b = 0; b < NB-1; b++) { join(a, bn[b]); c += bc[b]; const v = area(a)*c+R[b+1]; if (c && c < e-s && v < best) { best = v; ax = k; sp = b+1; } } }
    if (ax < 0) { meta[me*2] = s; meta[me*2+1] = e-s; continue; }
    const w = cb[3+ax]-cb[ax]; let i = s, j = e-1; while (i <= j) { if (Math.min(NB-1, (C[idx[i]*3+ax]-cb[ax])/w*NB | 0) < sp) i++; else { const t = idx[i]; idx[i] = idx[j]; idx[j--] = t; } } if (i === s || i === e) i = s+e >> 1;
    const l = node(); node(); meta[me*2] = l; meta[me*2+1] = 0; st.push([l, s, i], [l+1, i, e]);
  }
  if (order) return { box: new Float32Array(box), meta: new Uint32Array(meta), idx };
  const T = new Float32Array(n*9), F = new Uint8Array(n); for (let q = 0; q < n; q++) { T.set(P.subarray(idx[q]*9, idx[q]*9+9), q*9); F[q] = flags[idx[q]]; }
  return { box: new Float32Array(box), meta: new Uint32Array(meta), tri: T, flag: F };
}
const S = new Uint32Array(256);
/* 回傳距離（沒打到是 Infinity）；H.i 是三角形編號、H.n 是朝向射線來源的法線 */
export const H = { i: -1, n: [0, 0, 0] };
export function ray(b, ox, oy, oz, dx, dy, dz, max, mask, any = false) {
  const X = b.box, M = b.meta, T = b.tri, ix = 1/(dx || 1e-12), iy = 1/(dy || 1e-12), iz = 1/(dz || 1e-12); let sp = 0, best = max; S[sp++] = 0; H.i = -1;
  while (sp) {
    const n = S[--sp], o = n*6; let a = (X[o]-ox)*ix, c = (X[o+3]-ox)*ix, t0 = a < c ? a : c, t1 = a < c ? c : a; a = (X[o+1]-oy)*iy; c = (X[o+4]-oy)*iy; t0 = Math.max(t0, a < c ? a : c); t1 = Math.min(t1, a < c ? c : a); a = (X[o+2]-oz)*iz; c = (X[o+5]-oz)*iz; t0 = Math.max(t0, a < c ? a : c); t1 = Math.min(t1, a < c ? c : a); if (t1 < Math.max(t0, 0) || t0 > best) continue;
    const s = M[n*2], k = M[n*2+1]; if (!k) { S[sp++] = s; S[sp++] = s+1; continue; }
    for (let i = s; i < s+k; i++) { if (!(b.flag[i] & mask)) continue; const p = i*9, x = T[p], y = T[p+1], z = T[p+2], e1 = T[p+3]-x, e2 = T[p+4]-y, e3 = T[p+5]-z, f1 = T[p+6]-x, f2 = T[p+7]-y, f3 = T[p+8]-z, px = dy*f3-dz*f2, py = dz*f1-dx*f3, pz = dx*f2-dy*f1, d = e1*px+e2*py+e3*pz; if (d < 1e-12 && d > -1e-12) continue; const v = 1/d, tx = ox-x, ty = oy-y, tz = oz-z, u = (tx*px+ty*py+tz*pz)*v; if (u < 0 || u > 1) continue; const qx = ty*e3-tz*e2, qy = tz*e1-tx*e3, qz = tx*e2-ty*e1, w = (dx*qx+dy*qy+dz*qz)*v; if (w < 0 || u+w > 1) continue; const t = (f1*qx+f2*qy+f3*qz)*v; if (t > 1e-5 && t < best) { best = t; H.i = i; if (any) return t; } }
  }
  if (H.i < 0) return Infinity; const p = H.i*9, e1 = T[p+3]-T[p], e2 = T[p+4]-T[p+1], e3 = T[p+5]-T[p+2], f1 = T[p+6]-T[p], f2 = T[p+7]-T[p+1], f3 = T[p+8]-T[p+2]; let nx = e2*f3-e3*f2, ny = e3*f1-e1*f3, nz = e1*f2-e2*f1; const l = Math.hypot(nx, ny, nz) || 1, g = nx*dx+ny*dy+nz*dz > 0 ? -1/l : 1/l; H.n[0] = nx*g; H.n[1] = ny*g; H.n[2] = nz*g; return best;
}
/* 球推出：把球心 c 推離所有重疊的三角形。回傳接觸面裡最朝上的法線 y */
export function push(b, c, r, mask, out) {
  const X = b.box, M = b.meta, T = b.tri; let sp = 0, up = -1; S[sp++] = 0;
  while (sp) {
    const n = S[--sp], o = n*6; if (X[o] > c[0]+r || X[o+3] < c[0]-r || X[o+1] > c[1]+r || X[o+4] < c[1]-r || X[o+2] > c[2]+r || X[o+5] < c[2]-r) continue; const s = M[n*2], k = M[n*2+1]; if (!k) { S[sp++] = s; S[sp++] = s+1; continue; }
    for (let i = s; i < s+k; i++) { if (!(b.flag[i] & mask)) continue; near(T, i*9, c); const x = c[0]-Q[0], y = c[1]-Q[1], z = c[2]-Q[2], d2 = x*x+y*y+z*z; if (!(d2 < r*r && d2 > 1e-12)) continue; /* 壓扁的三角形會算出 NaN，寫成「不成立就跳過」 */ const d = Math.sqrt(d2), g = (r-d)/d; c[0] += x*g; c[1] += y*g; c[2] += z*g; if (y/d > up) { up = y/d; } if (out) { out[0] += x/d; out[1] += y/d; out[2] += z/d; } }
  } return up;
}
const Q = [0, 0, 0];
function near(T, o, p) {                                     // 點到三角形最近點（Ericson）
  const ax = T[o], ay = T[o+1], az = T[o+2], abx = T[o+3]-ax, aby = T[o+4]-ay, abz = T[o+5]-az, acx = T[o+6]-ax, acy = T[o+7]-ay, acz = T[o+8]-az, apx = p[0]-ax, apy = p[1]-ay, apz = p[2]-az, d1 = abx*apx+aby*apy+abz*apz, d2 = acx*apx+acy*apy+acz*apz, set = (v, w) => { Q[0] = ax+abx*v+acx*w; Q[1] = ay+aby*v+acy*w; Q[2] = az+abz*v+acz*w; };
  if (d1 <= 0 && d2 <= 0) return set(0, 0); const bx = apx-abx, by = apy-aby, bz = apz-abz, d3 = abx*bx+aby*by+abz*bz, d4 = acx*bx+acy*by+acz*bz; if (d3 >= 0 && d4 <= d3) return set(1, 0); const vc = d1*d4-d3*d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return set(d1/(d1-d3), 0);
  const cx = apx-acx, cy = apy-acy, cz = apz-acz, d5 = abx*cx+aby*cy+abz*cz, d6 = acx*cx+acy*cy+acz*cz; if (d6 >= 0 && d5 <= d6) return set(0, 1); const vb = d5*d2-d1*d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return set(0, d2/(d2-d6)); const va = d3*d6-d5*d4; if (va <= 0 && d4-d3 >= 0 && d5-d6 >= 0) { const w = (d4-d3)/((d4-d3)+(d5-d6)); return set(1-w, w); } const q = 1/(va+vb+vc); set(vb*q, vc*q);
}
