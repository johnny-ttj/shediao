// 跑步诊断：60fps 手动步进，记录状态/速度/相位/所选帧；node diag-run.js <hero> <url> <out.json>
const puppeteer = require('/workspace/shediao/tools/node_modules/puppeteer-core');
const [hero, url, out] = process.argv.slice(2);
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  await p.evaluateOnNewDocument(() => { window.__raf = null; window.__now = 0; window.requestAnimationFrame = cb => { window.__raf = cb; return 1; }; });
  await p.goto(url, { waitUntil: 'load' });
  const step = n => p.evaluate(n => { for (let i = 0; i < n; i++) { const cb = window.__raf; window.__raf = null; window.__now += 1000 / 60; if (cb) cb(window.__now); } }, n);
  await step(3);
  await p.evaluate(() => SDX.evalIn('setArtStyle("ai")'));
  await new Promise(r => setTimeout(r, 3500));
  await p.evaluate((hero) => { SDX.seg(1, 0); const g = SDX.game(); g.enemies.length = 0; g.activeKey = hero; const h = g.hero(); h.face = 1; h.x -= 200; }, hero);
  await step(20);
  const log = [];
  const plan = [[0, 'right+'], [240, 'right-'], [300, 'left+'], [420, 'left-'], [470, 'right+'], [500, 'right-'], [520, 'right+'], [530, 'right-'], [560, 'end']];
  for (let f = 0; f < 560; f++) {
    for (const [at, a] of plan) if (at === f && a !== 'end') await p.evaluate((k, d) => SDX.game().key(k, d), a.slice(0, -1), a.endsWith('+'));
    await step(1);
    log.push(await p.evaluate(() => SDX.evalIn('(() => { const h = game.hero(); const fk = (typeof animLast !== "undefined" && animLast.get(h)) || null; return [h.x, h.vx, h.state, R.runPh[h.key] || 0, fk, h.face]; })()')));
  }
  require('fs').writeFileSync(out, JSON.stringify(log)); await b.close();
})();
