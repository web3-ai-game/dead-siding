/* 商店：滑鼠鎖定時用自己畫的游標，數字鍵與字母鍵也能買；開著時遊戲停住 */
const KEY = { armor: 'V', ammo: 'R', nade: 'G', med: 'F' }, ORDER = ['smg', 'shotgun', 'ak', 'carbine', 'rifle', 'bolt', 'pistol', 'magnum'], GEAR = ['armor', 'ammo', 'nade', 'med'];
const WHAT = { armor: 'Takes 60% of each hit', ammo: 'Fills all three weapons', nade: 'Carry up to 4', med: 'Full health, carry 3' };
export class Shop {
  constructor(F, game, buy) {
    this.F = F; this.game = game; this.buy = buy; this.on = false; this.el = document.querySelector('#shop'); this.x = innerWidth/2; this.y = innerHeight/2; const tile = (k, i) => { const g = F.guns[k]; return g ? `<button data-k="${k}"><img src="assets/icons/${k}.webp" alt=""><kbd>${i+1}</kbd><span class="n">${g.name}</span><span class="p"></span><small>${g.mag} rounds, ${g.pellets > 1 ? g.pellets+' pellets' : Math.round(60/g.bolt)+' per minute'}</small></button>` : `<button class="s" data-k="${k}"><kbd>${KEY[k]}</kbd><span class="n">${F.gear[k].name}</span><span class="p"></span><small>${WHAT[k]}</small></button>`; };
    this.el.innerHTML = `<div class="in"><header><h2>Buy</h2><b></b></header><div class="g">${ORDER.map(tile).join('')}</div><div class="g">${GEAR.map(tile).join('')}</div><footer>A new primary replaces the one in your hands. Press B to get back in.</footer></div><svg id="cur" viewBox="0 0 18 24"><path d="M1 1v19l5-5 3.5 8 3.5-1.5-3.5-7.5h7z" fill="#fff" stroke="#14110e" stroke-width="1.5"/></svg>`; this.cur = this.el.querySelector('#cur'); this.B = [...this.el.querySelectorAll('button')];
  }
  show(v) { if (this.on === v) return; this.on = v; this.el.hidden = !v; if (v) { this.x = innerWidth/2; this.y = innerHeight*.5; this.draw(); this.hover(); } }
  draw() { const g = this.game(), p = g.p; this.el.querySelector('header b').textContent = '$'+p.money; for (const b of this.B) { const k = b.dataset.k, why = g.can(k), c = (this.F.guns[k] || this.F.gear[k]).price; b.classList.toggle('have', why === 'have'); b.classList.toggle('poor', why === 'poor'); b.querySelector('.p').textContent = why === 'have' ? this.F.guns[k] ? 'Carried' : 'Full' : c ? '$'+c : 'Free'; } }
  hover() { this.cur.style.transform = `translate(${this.x}px,${this.y}px)`; const t = document.elementFromPoint(this.x, this.y)?.closest?.('#shop button'); if (t !== this.t) { this.t?.classList.remove('h'); t?.classList.add('h'); this.t = t; } }
  move(mx, my, cx, cy) { if (mx === null) { this.x = cx; this.y = cy; } else { this.x = Math.max(2, Math.min(innerWidth-4, this.x+mx)); this.y = Math.max(2, Math.min(innerHeight-4, this.y+my)); } this.hover(); }
  take(k) { this.buy(k); this.draw(); }
  click() { if (this.t) this.take(this.t.dataset.k); }
  key(c) { const n = c.startsWith('Digit') ? +c.slice(5) : 0; if (n && ORDER[n-1]) return this.take(ORDER[n-1]); const k = Object.keys(KEY).find(k => 'Key'+KEY[k] === c); if (k) this.take(k); }
}
