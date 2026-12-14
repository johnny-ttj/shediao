// 逐帧确定性录制：node capture.js <hero guo|huang> <mode paper|rig|frames> <outdir>
const puppeteer = require('/workspace/shediao/tools/node_modules/puppeteer-core');
const [hero, url, outdir] = process.argv.slice(2);
const fs = require('fs'); fs.mkdirSync(outdir, { recursive: true });
// 时间轴（30fps 帧号 → 操作）
const T = [
  [0, 'idle'], [12, 'right+'], [50, 'right-'], [52, 'jump+'], [55, 'jump-'], [84, 'dodge+'], [86, 'dodge-'],
  [106, 'light+'], [108, 'light-'], [118, 'light+'], [120, 'light-'], [130, 'light+'], [132, 'light-'], [142, 'light+'], [144, 'light-'],
  [170, 'heavy+'], [174, 'heavy-'], [206, 'hurt'], [228, 'down'], [262, 'end']];
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.evaluateOnNewDocument(() => { window.__raf = null; window.__now = 0; window.requestAnimationFrame = cb => { window.__raf = cb; return 1; }; });
  await p.goto(url, { waitUntil: 'load' });
  const step = n => p.evaluate(n => { for (let i = 0; i < n; i++) { const cb = window.__raf; window.__raf = null; window.__now += 1000 / 30; if (cb) cb(window.__now); } }, n);
  await step(3);
  await p.evaluate(() => SDX.evalIn('setArtStyle("ai")'));
  await new Promise(r => setTimeout(r, 3000)); // 拉 a1 分包 + 解码图片
  await p.evaluate((hero) => { SDX.seg(1, 0); const g = SDX.game(); g.enemies.length = 0; g.activeKey = hero; const h = g.hero(); h.face = 1; h.x -= 120; }, hero);
  await step(10);
  const last = T[T.length - 1][0];
  for (let f = 0; f <= last; f++) {
    for (const [at, a] of T) if (at === f) {
      if (a.endsWith('+') || a.endsWith('-')) await p.evaluate((k, d) => SDX.game().key(k, d), a.slice(0, -1), a.endsWith('+'));
      if (a === 'hurt') await p.evaluate(() => { const h = SDX.game().hero(); h.state = 'hurt'; h.t = 0; h.stunT = 0.35; h.vx = -260; h.flash = 0.12; });
      if (a === 'down') await p.evaluate(() => { const h = SDX.game().hero(); h.state = 'down'; h.t = 0; h.vx = -200; });
    }
    await step(1);
    const pos = await p.evaluate(() => SDX.evalIn('(() => { const h = game.hero(); return [sx(h.x) * V.scale, sy(0) * V.scale, V.scale, h.state, h.moveKey || ""]; })()'));
    if (f % 50 === 0) { console.log(f, JSON.stringify(pos)); }
    const W = 320, H = 380; const x = Math.max(0, Math.min(1280 - W, pos[0] - W / 2)); const y = Math.max(0, Math.min(720 - H, sy0(pos) - H + 30));
    await p.screenshot({ path: `${outdir}/f${String(f).padStart(4, '0')}.png`, clip: { x, y, width: W, height: H }, captureBeyondViewport: false });
  }
  function sy0(pos) { return pos[1] + 0; }
  console.log(hero, url, 'anim', await p.evaluate(() => SDX.evalIn('typeof animReady === "function" ? animReady("guo") + "," + animReady("huang") : "n/a"'))), console.log('errors', JSON.stringify(errs.slice(0, 5)));
  await b.close();
})();
