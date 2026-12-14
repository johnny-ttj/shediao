// 游戏内前后对比：战斗、首领、手机横屏、对话、首领登场
const puppeteer = require('puppeteer-core');
const OUT = '/workspace/shediao/shots/';
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const errors = [];
  for (const ver of (process.argv[2] ? process.argv[2].split(',') : ['before', 'after'])) {
    for (const [tag, vp, q] of [['desk', { width: 1280, height: 800 }, ''], ['phone', { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true }, '?touch=1']]) {
      const p = await b.newPage(); await p.setViewport(vp);
      p.on('pageerror', e => errors.push(ver + tag + ' ' + e.message)); p.on('console', m => m.type() === 'error' && errors.push(ver + tag + ' ' + m.text()));
      await p.goto('http://127.0.0.1:18792/' + ver + '/' + q, { waitUntil: 'load' }); await wait(800);
      if (tag === 'desk') {
        await p.evaluate(() => { SDX.stage('play', 2); SDX.auto(true); }); await wait(4200);
        await p.screenshot({ path: OUT + 'art-' + ver + '-fight.png' });
        await p.evaluate(() => { SDX.auto(false); SDX.stage('boss', 1); }); await wait(900);
        await p.screenshot({ path: OUT + 'art-' + ver + '-dialog.png' });
        await p.evaluate(() => { SDX.skipDialog(); }); await wait(1100);
        await p.screenshot({ path: OUT + 'art-' + ver + '-bosscard.png' });
        await p.evaluate(() => { SDX.auto(true); }); await wait(3500);
        await p.screenshot({ path: OUT + 'art-' + ver + '-boss.png' });
        await p.evaluate(() => { SDX.auto(true); SDX.stage('boss', 5); }); await wait(400); await p.evaluate(() => SDX.skipDialog()); await wait(4500);
        await p.screenshot({ path: OUT + 'art-' + ver + '-boss5.png' });
      } else {
        await p.evaluate(() => { SDX.stage('play', 1); SDX.auto(true); }); await wait(4200);
        await p.screenshot({ path: OUT + 'art-' + ver + '-phone-fight.png' });
        await p.evaluate(() => { SDX.auto(true); SDX.stage('boss', 3); }); await wait(400); await p.evaluate(() => SDX.skipDialog()); await wait(4500);
        await p.screenshot({ path: OUT + 'art-' + ver + '-phone-boss.png' });
      }
      const le = await p.evaluate(() => window.__lastErr || null); if (le) errors.push(ver + tag + ' lastErr ' + le);
      await p.close();
    }
  }
  console.log('errors:', errors.length ? errors : 'none');
  await b.close();
})();
