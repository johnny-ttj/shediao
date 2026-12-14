// 敌人对比录制：node capfoe.js <url> <outdir> <ch> <kind,kind,...>
// 每个敌人 150 帧（30fps）：从 260px 外跑来、自然出招（主角无敌站桩）→ 第 90 帧强制受击 → 第 105 帧强制倒地起身
const puppeteer = require('/workspace/shediao/tools/node_modules/puppeteer-core');
const [url, outdir, ch, kinds] = process.argv.slice(2);
const fs = require('fs'); fs.mkdirSync(outdir, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.evaluateOnNewDocument(() => { window.__raf = null; window.__now = 0; window.requestAnimationFrame = cb => { window.__raf = cb; return 1; }; Math.random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); });
  await p.goto(url, { waitUntil: 'load' });
  const step = n => p.evaluate(n => { for (let i = 0; i < n; i++) { const cb = window.__raf; window.__raf = null; window.__now += 1000 / 30; if (cb) cb(window.__now); } }, n);
  await step(3); await p.evaluate(() => SDX.evalIn('setArtStyle("ai")'));
  await p.evaluate(ch => { SDX.seg(+ch, 0); }, ch);
  await p.evaluate(() => SDX.evalIn('for (const k in FIG_CHUNKS) loadFigChunk(k)'));
  await new Promise(r => setTimeout(r, 4000));
  let f = 0;
  for (const kind of kinds.split(',')) {
    await p.evaluate(kind => SDX.evalIn(`(() => { game.enemies.length = 0; game.projs && (game.projs.length = 0); const h = game.hero(); h.face = 1; h.invuln = 999; h.state = 'idle'; const e = game.mkEnemy('${kind}', h.x + 260, 'R'); e.mounted = false; e.state = 'idle'; e.face = -1; e.cd = 0.6; game.enemies.push(e); window.__foe = e; })()`), kind);
    for (let i = 0; i < 150; i++) {
      if (i === 90) await p.evaluate(() => SDX.evalIn(`(() => { const e = window.__foe; e.state = 'hurt'; e.t = 0; e.stun = 0.4; e.flash = 0.15; e.vx = 160; })()`));
      if (i === 105) await p.evaluate(() => SDX.evalIn(`(() => { const e = window.__foe; e.state = 'down'; e.t = 0; e.stun = 0.6; e.vx = 220; })()`));
      await p.evaluate(() => SDX.evalIn('game.hero().invuln = 999; game.hero().hp = game.hero().maxHp'));
      await step(1);
      const pos = await p.evaluate(() => SDX.evalIn('[sx(window.__foe.x) * V.scale, sy(0) * V.scale]'));
      const W = 360, H = 380; const x = Math.max(0, Math.min(1280 - W, pos[0] - W / 2)); const y = Math.max(0, Math.min(720 - H, pos[1] - H + 30));
      await p.screenshot({ path: `${outdir}/f${String(f++).padStart(4, '0')}.png`, clip: { x, y, width: W, height: H }, captureBeyondViewport: false });
    }
  }
  console.log(url, kinds, 'frames', f, 'errors', JSON.stringify(errs.slice(0, 5)));
  await b.close();
})();
