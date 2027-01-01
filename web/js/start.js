/* 手機沒有滑鼠鍵盤，玩不了，就不讓它下載三十幾 MB */
if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) { document.body.dataset.s = 'phone'; document.querySelector('#msg').textContent = 'This one needs a computer with a mouse and keyboard. Open this page there to play.'; document.querySelector('#go').hidden = true; } else import('./main.js');
