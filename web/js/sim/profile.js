/* 帳號的錢與裝備。純邏輯，瀏覽器與伺服器跑同一份。槍買一次就一直有；護甲、手榴彈、醫療包是消耗品，活著帶出來才留著 */
const int = (v, a, b) => Math.max(a, Math.min(b, Math.floor(Number(v)) || 0));
export const fresh = F => ({ v: 1, money: F.start.money, own: F.start.guns.slice(), guns: F.start.guns.slice(), armor: F.start.armor, nade: F.start.nade, med: F.start.med, raids: 0, outs: 0, kills: 0, best: 0 });
/* 外來的存檔一律重建，不認得的東西丟掉 */
export function clean(s, F) {
  const o = fresh(F); if (!s || typeof s !== 'object') return o; const G = F.guns, has = k => typeof k === 'string' && Object.hasOwn(G, k);
  o.money = int(s.money ?? o.money, 0, F.raid.bankMax); if (Array.isArray(s.own)) o.own = [...new Set([...F.start.guns, ...s.own.filter(has)])]; if (Array.isArray(s.guns) && s.guns.length === 3 && s.guns.every(k => o.own.includes(k)) && s.guns[0] !== s.guns[1] && G[s.guns[0]].slot === 1 && G[s.guns[1]].slot === 1 && G[s.guns[2]].slot === 2) o.guns = s.guns.slice();
  o.armor = int(s.armor ?? o.armor, 0, 100); for (const k of ['nade', 'med']) o[k] = int(s[k] ?? o[k], 0, F.gear[k].max); for (const k of ['raids', 'outs', 'kills', 'best']) o[k] = int(s[k], 0, 1e9); return o;
}
/* 不能買的原因：'' 可以買 */
export function why(s, F, k) { const g = Object.hasOwn(F.guns, k) && F.guns[k], q = Object.hasOwn(F.gear, k) && k !== 'ammo' && F.gear[k]; if (!g && !q) return 'none'; if (g ? s.own.includes(k) : k === 'armor' ? s.armor >= 100 : s[k] >= q.max) return 'have'; return s.money < (g || q).price ? 'poor' : ''; }
export function buy(s, F, k) { const w = why(s, F, k); if (w) return w; s.money -= (F.guns[k] || F.gear[k]).price; if (F.guns[k]) s.own.push(k); else if (k === 'armor') s.armor = 100; else s[k]++; return ''; }
/* 主武器放第 0 或 1 格，手槍固定第 2 格；已在另一格就對調 */
export function equip(s, F, k, at = 0) { if (!s.own.includes(k)) return 'none'; if (F.guns[k].slot === 2) { s.guns[2] = k; return ''; } if (at !== 0 && at !== 1) return 'slot'; const j = s.guns.indexOf(k); if (j >= 0 && j !== at) s.guns[j] = s.guns[at]; s.guns[at] = k; return ''; }
export const kit = s => ({ guns: s.guns.slice(), armor: s.armor, nade: s.nade, med: s.med });
/* 一場結束。r 可能來自玩家自己的瀏覽器，所以每個數字都夾在合理範圍 */
export function settle(s, F, r, secs = Infinity) {
  const R = F.raid, win = r?.win === true && secs >= R.minTime, bag = win ? int(r.bag, 0, R.bagMax) : 0; s.raids++; s.kills += int(r?.kills, 0, R.killMax); if (win) { s.outs++; s.money = Math.min(R.bankMax, s.money+bag); s.best = Math.max(s.best, bag); s.armor = int(r.armor, 0, 100); s.nade = int(r.nade, 0, F.gear.nade.max); s.med = int(r.med, 0, F.gear.med.max); } else s.armor = s.nade = s.med = 0; return { win, bag };
}
