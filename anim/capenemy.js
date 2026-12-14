// 敌人跑步录制（60fps）：node capenemy.js <url> <outdir> <kind> —— 敌人从 420px 外自己跑向站桩的主角，录 200 帧
const puppeteer = require('/workspace/shediao/tools/node_modules/puppeteer-core');
const [url, outdir, kind] = process.argv.slice(2);
const fs = require('fs'); fs.mkdirSync(outdir, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  await p.evaluateOnNewDocument(() => { window.__raf = null; window.__now = 0; window.requestAnimationFrame = cb => { window.__raf = cb; return 1; }; Math.random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); });
  await p.goto(url, { waitUntil: 'load' });
  const step = n => p.evaluate(n => { for (let i = 0; i < n; i++) { const cb = window.__raf; window.__raf = null; window.__now += 1000 / 60; if (cb) cb(window.__now); } }, n);
  await step(3); await p.evaluate(() => SDX.evalIn('setArtStyle("ai")'));
  await p.evaluate(() => SDX.seg(1, 0)); await p.evaluate(() => SDX.evalIn('for (const k in FIG_CHUNKS) loadFigChunk(k)'));
  await new Promise(r => setTimeout(r, 4500));
  await p.evaluate(kind => SDX.evalIn(`(() => { game.enemies.length = 0; const h = game.hero(); h.face = 1; h.invuln = 999; h.state = 'idle'; const e = game.mkEnemy('${kind}', h.x + 520, 'R'); e.mounted = false; e.state = 'idle'; e.face = -1; e.cd = 9; game.enemies.push(e); window.__foe = e; })()`), kind);
  for (let i = 0; i < 200; i++) {
    await p.evaluate(() => SDX.evalIn('game.hero().invuln = 999; game.hero().hp = game.hero().maxHp; window.__foe.cd = 9'));
    await step(1);
    const pos = await p.evaluate(() => SDX.evalIn('[sx(window.__foe.x) * V.scale, sy(0) * V.scale]'));
    const W = 320, H = 300; const x = Math.max(0, Math.min(1280 - W, pos[0] - W / 2)), y = Math.max(0, Math.min(720 - H, pos[1] - H + 30));
    await p.screenshot({ path: `${outdir}/f${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 90, clip: { x, y, width: W, height: H }, captureBeyondViewport: false });
  }
  await b.close();
})();
