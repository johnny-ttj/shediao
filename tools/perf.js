// 性能：CPU 4x 降速下，统计 rAF 帧率与单帧 drawWorld 耗时（before/after，电脑 + 手机横屏）
const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] });
  for (const ver of ['before', 'after']) for (const [tag, vp, q] of [['desk', { width: 1280, height: 800 }, ''], ['phone', { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, '?touch=1']]) {
    const p = await b.newPage(); await p.setViewport(vp);
    const cdp = await p.target().createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await p.goto('http://127.0.0.1:18792/' + ver + '/' + q, { waitUntil: 'load' }); await wait(800);
    await p.evaluate(() => { SDX.auto(true); SDX.stage('play', 3); }); await wait(2500);
    const r = await p.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); let worst = 0, last = t0; function f(now) { n++; worst = Math.max(worst, now - last); last = now; if (now - t0 < 4000) requestAnimationFrame(f); else res({ fps: +(n / ((now - t0) / 1000)).toFixed(1), worst: +worst.toFixed(1), enemies: SDX.game().enemies.length }); } requestAnimationFrame(f); }));
    const d = await p.evaluate(() => SDX.evalIn('(() => { const t0 = performance.now(); for (let i = 0; i < 60; i++) drawWorld(0); return +((performance.now() - t0) / 60).toFixed(2); })()'));
    console.log(ver, tag, JSON.stringify(r), 'drawWorld ms/frame (4x CPU):', d);
    await p.close();
  }
  await b.close();
})();
