/* 四種情況的 fps、面數、繪製次數（真實時間跑，含規則與音效） */
await ev(`globalThis.__auto = 1; __sn.play(); 1`); await sleep(600); await ev(`__sn.set('play'); __sn.game.hurt = () => {}; __sn.game.p.hp = 1e6;`);
const put = (x, z, yaw, pitch, zoom, y = 3) => ev(`(() => { const s = __sn, g = s.game, p = g.p; p.x = ${x}; p.z = ${z}; p.y = g.w.floor(${x}, ${y}, ${z}, 1, 12); p.yaw = ${yaw}; p.pitch = ${pitch}; p.zoom = ${zoom}; p.vx = p.vz = 0; })()`), run = async (n, t = 4000) => { await sleep(900); await ev('__sn.ft.length = 0'); await sleep(t); log(n, await ev(`(() => { const a = [...__sn.ft].sort((x, y) => x-y), i = __sn.view.r.info.render; return 'fps '+(1000*a.length/a.reduce((s, v) => s+v, 0)).toFixed(0)+'｜最慢 1% '+(1000/a[Math.floor(a.length*.99)]).toFixed(0)+'｜面 '+(i.triangles/1e4).toFixed(0)+' 萬｜繪製 '+i.drawCalls; })()`)); };
log('畫素', await ev('__sn.view.W+"x"+__sn.view.H+" "+__sn.view.api'));
await put(-72, 1, -1.57, 0, 0); await run('街上'); await put(-24, 19, -1.38, 0, 2); await run('10 倍鏡看對岸');
/* 爆頭當下：連續三個人在眼前中彈 */
await put(-24, 19, -1.38, 0, 0); await ev(`globalThis.__iv = setInterval(() => { const g = __sn.game, p = g.p, c = [p.x+6, p.y+1.6, p.z+1.2]; __sn.fx.blood({ p: c, d: [.98, 0, .17], zone: 'head', kill: true }); __sn.fx.impact({ p: [c[0]+1, p.y+.3, c[2]], n: [0, 1, 0], d: [1, 0, 0], m: 'stone', mine: true }); }, 350); 1`); await run('爆頭當下'); await ev('clearInterval(globalThis.__iv)');
/* 十個人全部排在面前開火 */
await ev(`(() => { const g = __sn.game, p = g.p; g.en.forEach((e, i) => { e.x = p.x-10+(i%5)*1.6; e.z = p.z-8-(i/5|0)*3; e.y = g.w.floor(e.x, p.y+1, e.z, 3, 6) ?? p.y; e.path = null; e.goal = 1; e.moved = 1e9; e.st = 'combat'; }); p.yaw = .7; p.pitch = -.03; p.zoom = 0; })()`); await run('十個敵人同框'); await shot(out+'_en.jpg');
