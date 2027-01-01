/* 大廳：登入、配裝、商城、操作說明。背景是即時畫面，士兵拿著目前選的槍 */
import { Soldiers } from './soldiers.js'; import { pose, joints } from './sim/pose.js'; import { signIn } from './signin.js';
const $ = q => document.querySelector(q), GUNS = ['smg', 'shotgun', 'ak', 'carbine', 'rifle', 'bolt', 'pistol', 'magnum'], GEAR = ['armor', 'nade', 'med'], esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const WHAT = { armor: 'Takes 60% of each hit', nade: 'Carry up to 4', med: 'Full health, carry 3' };
/* 士兵站的位置與鏡頭 */
export const AT = { x: -3, z: 5.6, yaw: 1.2, aim: .3 }, CAM = { x: -.7, z: 6.3, h: 1.35, pitch: -.05, fov: 44, off: .30 };
export class Lobby {
  constructor(acc, F, view, S, G, world, go) {
    Object.assign(this, { acc, F, v: view, w: world, G, go, el: $('#lobby'), tab: 'play', slot: 0, show: null, busy: false, t: 0 }); this.men = new Soldiers(view, S, G, world);
    const y = world.floor(AT.x, 1, AT.z) ?? 0, e = this.e = { id: 0, kind: 'inf', dead: false, x: AT.x, y, z: AT.z, yaw: AT.yaw, ty: AT.yaw, tp: 0, aim: AT.aim, cr: 0, ph: 0, sp: 0, fl: 0, fr: 0, br: 0, J: joints(), W: { p: [0, 0, 0], d: [0, 0, 1] } }; pose(e, e.J, e.W); this.men.add(e); const o = this.o = this.men.L[0]; o.u.tone = 1.5; this.mag = o.gun.clone(); this.mag.matrix.identity(); this.mag.userData = o.gun.userData; o.gun.add(this.mag); this.men.hide(0);
    const over = e => { const b = e.target.closest?.('[data-gun]'); if (b) this.hold(b.dataset.gun); }; this.el.addEventListener('pointerover', over); this.el.addEventListener('focusin', over); this.el.addEventListener('pointerleave', () => this.hold());
    this.el.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) this.act(b.dataset.do, b.dataset.k, b); });
  }
  get s() { return this.acc.s; }
  /* 主武器要放哪一格 */
  get at() { return this.slot === 2 ? 0 : this.slot; }
  /* 手上拿哪把：滑過的優先，不然是選中的那格 */
  hold(k = this.s.guns[this.slot]) { if (this.show === k) return; this.show = k; const g = this.G[k].geo; this.o.gun.geometry = g.body; this.mag.visible = !!g.mag; if (g.mag) this.mag.geometry = g.mag; }
  open(tab = this.acc.known ? 'play' : 'sign') { this.tab = tab; for (const m of [this.o.hi, this.o.lo, this.o.hel, this.o.gun]) this.v.s.add(m); this.o.off = false; this.el.hidden = false; this.draw(); this.hold(); }
  close() { this.el.hidden = true; $('#keep').append($('#keys'), $('#opt')); this.men.hide(0); if (this.men.bl) this.men.bl.count = 0; }
  say(t) { const n = $('#note'); n.textContent = t; n.classList.add('on'); clearTimeout(this.nt); this.nt = setTimeout(() => n.classList.remove('on'), 4000); }
  async act(d, k, b) {
    if (d === 'tab') { this.tab = k; return this.draw(); } if (d === 'sign') { this.tab = 'sign'; return this.draw(); } if (d === 'guest') { this.acc.keep(); return this.open('play'); }
    if (d === 'slot') { this.slot = +k; this.tab = 'store'; this.hold(); return this.draw(); } if (d === 'pick') { this.slot = +k; this.hold(); return this.draw(); }
    if (this.busy) return; this.busy = true; const wear = () => this.acc.equip(k, this.F.guns[k].slot === 2 ? 2 : this.at);
    try { if (d === 'google') await signIn(this.acc.google); else if (d === 'go') { b.disabled = true; b.textContent = 'Going in'; await this.go(); } else if (d === 'out') await this.acc.out(); else if (d === 'wear') await wear(); else if (d === 'buy') { await this.acc.buy(k); if (this.F.guns[k]) await wear(); } } catch (e) { this.say({ poor: 'Not enough money. Carry more out of the yard.', have: 'You already have that.' }[e.message] || 'The server did not answer. Try again.'); }
    this.busy = false; if (this.el.hidden) return; this.show = null; this.hold(); this.draw();
  }
  head() {
    const u = this.acc.user, T = [['play', 'Play'], ['store', 'Store'], ['set', 'Controls']];
    return `<header><h1>Dead Siding</h1><nav>${T.map(([k, n]) => `<button data-do="tab" data-k="${k}"${this.tab === k ? ' aria-current="page"' : ''}>${n}</button>`).join('')}</nav><p class="who"><b>$${this.s.money}</b>${u ? `<span>${esc(u.name)}</span><button data-do="out">Sign out</button>` : `<span>Guest</span>${this.acc.google ? '<button data-do="sign">Sign in</button>' : ''}`}</p></header>`;
  }
  sign() { return `<div class="sign"><h1>Dead Siding</h1><p>Search the rail yard, then leave by a gate on the far side. You keep what you carry out.</p>${this.acc.google ? '<button class="big" data-do="google">Sign in with Google</button><button class="alt" data-do="guest">Play as guest</button><small>Guest progress stays in this browser.</small>' : '<button class="big" data-do="guest">Play as guest</button><small>Your progress stays in this browser.</small>'}</div>`; }
  play() {
    const s = this.s, F = this.F, N = ['First weapon', 'Second weapon', 'Sidearm'];
    return `<div class="side"><h2>Loadout</h2><div class="kit">${s.guns.map((k, i) => `<button data-do="slot" data-k="${i}" data-gun="${k}"><img src="assets/icons/${k}.webp" alt=""><span>${F.guns[k].name}</span><small>${N[i]}</small></button>`).join('')}</div><dl><div><dt>Armor</dt><dd>${s.armor}</dd></div><div><dt>Grenades</dt><dd>${s.nade} of ${F.gear.nade.max}</dd></div><div><dt>Medkits</dt><dd>${s.med} of ${F.gear.med.max}</dd></div></dl><button class="alt" data-do="tab" data-k="store">Buy gear</button></div><div class="start"><p>${s.raids ? `You got out ${s.outs} of ${s.raids} times. Best haul $${s.best}.<br>` : ''}If you die, armor, grenades and medkits are gone. Guns and money stay.</p><button class="big" data-do="go">Go in</button></div>`;
  }
  store() {
    const s = this.s, F = this.F, gun = k => { const g = F.guns[k], have = s.own.includes(k), on = s.guns.includes(k), poor = s.money < g.price; return `<button data-gun="${k}" data-k="${k}" data-do="${have ? 'wear' : 'buy'}" class="${on ? 'on' : have ? 'have' : poor ? 'poor' : ''}"><img src="assets/icons/${k}.webp" alt=""><span class="n">${g.name}</span><span class="p">${on ? 'Equipped' : have ? 'Equip' : '$'+g.price}</span><small>${g.mag} rounds, ${g.pellets > 1 ? g.pellets+' pellets' : Math.round(60/g.bolt)+' per minute'}</small></button>`; };
    const gear = k => { const q = F.gear[k], w = this.acc.why(k); return `<button class="s ${w === 'have' ? 'on' : w}" data-do="buy" data-k="${k}"><span class="n">${q.name}</span><span class="p">${w === 'have' ? 'Full' : '$'+q.price}</span><small>You have ${s[k]}. ${WHAT[k]}</small></button>`; };
    return `<div class="store"><div class="row"><h2>Store</h2><p>Put rifles in ${[0, 1].map(i => `<button data-do="pick" data-k="${i}" aria-pressed="${this.at === i}">${i ? 'Second slot' : 'First slot'}</button>`).join('')}</p></div><div class="g">${GUNS.map(gun).join('')}</div><div class="g g3">${GEAR.map(gear).join('')}</div></div><div class="start"><button class="big" data-do="go">Go in</button></div>`;
  }
  set() { return '<div class="side" id="setpane"><h2>Controls</h2></div>'; }
  draw() {
    const was = document.activeElement?.closest?.('#lobby [data-do]'), at = was && [was.dataset.do, was.dataset.k]; $('#keep').append($('#keys'), $('#opt')); this.el.dataset.tab = this.tab; this.el.innerHTML = this.tab === 'sign' ? this.sign() : this.head()+this[this.tab](); if (this.tab === 'set') $('#setpane').append($('#opt'), $('#keys')); if (at) [...this.el.querySelectorAll('[data-do]')].find(b => b.dataset.do === at[0] && b.dataset.k === at[1])?.focus({ preventScroll: true });
  }
  /* 士兵站著呼吸、慢慢左右張望；寬螢幕把人推到右半邊，讓出左邊給面板 */
  step(dt) {
    const t = this.t += dt, e = this.e, c = this.v.cam, y = this.w.floor(CAM.x, 1, CAM.z) ?? 0, wide = innerWidth/innerHeight, big = wide > 1.2; e.br += dt; e.x = AT.x; e.z = AT.z; e.y = this.w.floor(AT.x, 1, AT.z) ?? 0; e.yaw = AT.yaw; e.aim = AT.aim; e.ty = e.yaw+Math.sin(t*.31)*.28; e.tp = Math.sin(t*.23)*.05; pose(e, e.J, e.W);
    const yaw = Math.atan2(-(AT.x-CAM.x), -(AT.z-CAM.z))+(big ? CAM.off*Math.min(1, wide/1.7) : 0)+Math.sin(t*.13)*.012; c.position.set(CAM.x+Math.sin(t*.17)*.03, y+CAM.h+Math.sin(t*.21)*.012, CAM.z); c.rotation.set(CAM.pitch, yaw, 0, 'YXZ'); c.fov = big ? CAM.fov : CAM.fov+14; c.updateProjectionMatrix(); c.updateMatrixWorld(); this.men.step(Math.max(dt, 1e-4), c, 1, () => {});
    const U = this.v.u; U.exp.value += (this.v.li.level(c.position.toArray(), [-Math.sin(yaw), 0, -Math.cos(yaw)])-U.exp.value)*Math.min(1, dt*3); U.gun.value = U.hurt.value = U.dead.value = U.scope.value = 0;
  }
}
