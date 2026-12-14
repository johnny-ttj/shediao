// 用法：node chshots.js <url> <ch> <seg,seg,...> <outdir>  —— 每个战斗点：新版/旧版各一张（桌面 16:9 + 手机横屏），并拼一张对比图
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const wait = ms => new Promise(r => setTimeout(r, ms));
const [URL, CH, SEGS, OUT] = [process.argv[2], +process.argv[3], process.argv[4].split(',').map(Number), process.argv[5]];
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const errs = [];
  for (const dev of [{ tag: 'desk', vp: { width: 1280, height: 720 } }, { tag: 'phone', vp: { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true } }]) {
    const p = await b.newPage(); await p.setViewport(dev.vp);
    p.on('pageerror', e => errs.push(dev.tag + ' ' + e.message));
    await p.goto(URL, { waitUntil: 'load' }); await wait(1000);
    await p.evaluate(() => SDX.evalIn('setArtStyle("ai")'));
    for (let i = 0; i < 60; i++) { if (await p.evaluate(() => SDX.evalIn('Object.keys(FIG_CHUNKS).every(n => figChunkState[n] === "ok")'))) break; await wait(250); }
    for (const sg of SEGS) {
      await p.evaluate((ch, sg) => { SDX.seg(ch, sg); SDX.evalIn('game.hero().x += 6'); }, CH, sg);
      for (let i = 0; i < 30; i++) { await wait(150); const m = await p.evaluate(() => SDX.evalIn('ui.mode')); if (m === 'dialog') await p.evaluate(() => SDX.skipDialog()); }
      await wait(2600);
      await p.evaluate(() => SDX.evalIn(`(() => { R.bossCard = null; const g = game, h = g.hero(); h.hp = h.maxHp; const es = g.enemies.filter(e => !e.dead); if (es.length) { const xs = es.map(e => e.x).concat([h.x]); R.camX = (Math.min(...xs) + Math.max(...xs)) / 2 - V.w * 0.5; } })()`));
      await wait(80);
      await p.screenshot({ path: `${OUT}/${dev.tag}-ai-s${sg}.png` });
      await p.evaluate(() => SDX.evalIn('setArtStyle("classic")')); await wait(60);
      await p.screenshot({ path: `${OUT}/${dev.tag}-classic-s${sg}.png` });
      await p.evaluate(() => SDX.evalIn('setArtStyle("ai")'));
      console.log(dev.tag, 'seg', sg, JSON.stringify(await p.evaluate(() => SDX.evalIn('game.enemies.filter(e => !e.dead).map(e => e.kind + (enemyFigId(e) ? "" : "(旧)")).join(",")'))));
    }
    await p.close();
  }
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
