/* 選單背景與按下開始之後 */
await sleep(2500); await shot(out+'1.jpg'); await ev(`globalThis.__auto = 1; __sn.set('play')`); await sleep(1500); log(await ev(`JSON.stringify({ gun: __sn.view.u.gun.value, fov: __sn.view.cam.fov.toFixed(1), st: document.body.dataset.s })`)); await shot(out+'2.jpg');
