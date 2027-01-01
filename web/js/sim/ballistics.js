/* 彈道：等加速度，直接用解析式，步長不影響落點 */
export const at = (s, t, o = [0, 0, 0]) => { for (let k = 0; k < 3; k++) o[k] = s.p[k]+s.v[k]*t+.5*s.a[k]*t*t; return o; };
/* 歸零：把槍口抬高到 zero 公尺處正中準星 */
export const zeroAngle = (speed, drop, zero) => .5*Math.asin(Math.min(1, drop*zero/(speed*speed)));
export function shoot(p, yaw, pitch, w, wind) { const e = pitch+zeroAngle(w.speed, w.drop, w.zero), c = Math.cos(e); return { p: p.slice(), v: [-Math.sin(yaw)*c*w.speed, Math.sin(e)*w.speed, -Math.cos(yaw)*c*w.speed], a: [wind[0]*w.wind, -w.drop, wind[1]*w.wind], t: 0 }; }
/* 在 d 公尺處，落點比準星低多少、偏多少（公尺） */
export const offset = (w, d, cross) => { const t = d/w.speed; return { t, drop: .5*w.drop*t*t-d*Math.tan(zeroAngle(w.speed, w.drop, w.zero)), drift: .5*w.wind*cross*t*t }; };
/* 線段對膠囊，回傳進入點比例 0..1，沒中是 -1 */
export function segCap(p, q, a, b, r) {
  const d = [q[0]-p[0], q[1]-p[1], q[2]-p[2]], e = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], w = [p[0]-a[0], p[1]-a[1], p[2]-a[2]], dot = (x, y) => x[0]*y[0]+x[1]*y[1]+x[2]*y[2], ee = dot(e, e), de = dot(d, e), dd = dot(d, d), we = dot(w, e), wd = dot(w, d); let best = 2; const A = dd*ee-de*de, B = wd*ee-we*de, C = (dot(w, w)-r*r)*ee-we*we;
  if (A > 1e-12) { const D = B*B-A*C; if (D < 0) return -1; const t = (-B-Math.sqrt(D))/A, y = we+t*de; if (y >= 0 && y <= ee && t >= 0 && t <= 1) best = t; }
  for (const c of [a, b]) { const m = [p[0]-c[0], p[1]-c[1], p[2]-c[2]], bb = dot(m, d), cc = dot(m, m)-r*r, D = bb*bb-dd*cc; if (D < 0) continue; const t = (-bb-Math.sqrt(D))/dd; if (t >= 0 && t <= 1 && t < best) best = t; } return best > 1 ? -1 : best;
}
