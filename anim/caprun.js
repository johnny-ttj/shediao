// 跑步对比录制（60fps 手动步进）：node caprun.js <url> <outdir> <hero> [plan: run|stop]
const puppeteer = require('/workspace/shediao/tools/node_modules/puppeteer-core');
const [url, outdir, hero] = process.argv.slice(2);
const fs = require('fs'); fs.mkdirSync(outdir, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  await p.evaluateOnNewDocument(() => { window.__raf = null; window.__now = 0; window.requestAnimationFrame = cb => { window.__raf = cb; return 1; }; });
  await p.goto(url, { waitUntil: 'load' });
  const step = n => p.evaluate(n => { for (let i = 0; i < n; i++) { const cb = window.__raf; window.__raf = null; window.__now += 1000 / 60; if (cb) cb(window.__now); } }, n);
  await step(3); await p.evaluate(() => SDX.evalIn('setArtStyle("ai")'));
  await p.evaluate(() => SDX.evalIn('for (const k in FIG_CHUNKS) loadFigChunk(k)'));
  await p.evaluate(() => { SDX.seg(1, 0); }); await new Promise(r => setTimeout(r, 4000));
  await p.evaluate((hero) => { SDX.seg(1, 0); const g = SDX.game(); g.enemies.length = 0; g.activeKey = hero; const h = g.hero(); h.face = 1; h.x -= 200; }, hero);
  await step(20);
  const plan = [[10, 'right+'], [150, 'right-'], [190, 'left+'], [300, 'left-'], [330, 'right+'], [340, 'right-'], [350, 'right+'], [420, 'right-']];
  for (let f = 0; f < 480; f++) {
    for (const [at, a] of plan) if (at === f) await p.evaluate((k, d) => SDX.game().key(k, d), a.slice(0, -1), a.endsWith('+'));
    await step(1);
    const [x, y] = await p.evaluate(() => SDX.evalIn('[sx(game.hero().x), sy(game.hero().y)]'));
    const cx = Math.max(0, Math.min(1280 - 480, x * 1.6 - 240)), cy = Math.max(0, Math.min(720 - 400, y * 1.6 - 330));
    await p.screenshot({ path: `${outdir}/f${String(f).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 90, clip: { x: cx, y: cy, width: 480, height: 400 }, captureBeyondViewport: false });
  }
  await b.close();
})();
