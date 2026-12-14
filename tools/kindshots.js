// 用法：node kindshots.js <url> <ch> <kind,kind,...> <outdir> <tag> —— 直接在场景里放出指定敌人（支线/车轮战后半等不好走到的），新旧画风各截一张
const puppeteer = require('puppeteer-core'); const fs = require('fs');
const wait = ms => new Promise(r => setTimeout(r, ms));
const [URL, CH, KINDS, OUT, TAG] = [process.argv[2], +process.argv[3], process.argv[4].split(','), process.argv[5], process.argv[6] || 'k'];
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const errs = []; const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL, { waitUntil: 'load' }); await wait(1000);
  await p.evaluate(() => SDX.evalIn('setArtStyle("ai")'));
  for (let i = 0; i < 60; i++) { if (await p.evaluate(() => SDX.evalIn('Object.keys(FIG_CHUNKS).every(n => figChunkState[n] === "ok")'))) break; await wait(250); }
  await p.evaluate((ch, ks) => { SDX.seg(ch, 0); const g = SDX.game(), h = g.hero(); g.enemies.length = 0; ks.forEach((k, i) => { const e = g.mkEnemy(k, h.x + 160 + i * 130, 'R'); e.cd = 99; g.enemies.push(e); }); }, CH, KINDS);
  await wait(1500);
  await p.evaluate(() => SDX.evalIn(`(() => { R.bossCard = null; const g = game, h = g.hero(); h.hp = h.maxHp; const xs = g.enemies.map(e => e.x).concat([h.x]); R.camX = (Math.min(...xs) + Math.max(...xs)) / 2 - V.w * 0.5; })()`));
  await wait(80); await p.screenshot({ path: `${OUT}/desk-ai-${TAG}.png` });
  await p.evaluate(() => SDX.evalIn('setArtStyle("classic")')); await wait(60);
  await p.screenshot({ path: `${OUT}/desk-classic-${TAG}.png` });
  console.log(TAG, JSON.stringify(await p.evaluate(() => SDX.evalIn('game.enemies.map(e => e.kind + (enemyFigId(e) ? "" : "(旧)")).join(",")'))));
  console.log('errors', JSON.stringify(errs)); await b.close();
})();
