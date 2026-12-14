const puppeteer = require('puppeteer-core');
const OUT = '/workspace/shediao/shots/';
const URL = process.argv[2] || 'http://127.0.0.1:18791/';
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  async function page(vp, q) {
    const p = await browser.newPage();
    await p.setViewport(vp);
    p.on('console', m => { if (m.type() === 'error') errors.push(vp.width + ':' + m.text()); });
    p.on('pageerror', e => errors.push(vp.width + ': pageerror ' + e.message));
    await p.goto(URL + (q || ''), { waitUntil: 'load' });
    await p.evaluate(() => localStorage.clear());
    await p.reload({ waitUntil: 'load' });
    await new Promise(r => setTimeout(r, 600));
    return p;
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const sets = [['desk', { width: 1280, height: 800 }, ''], ['phone', { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true }, '?touch=1']];
  for (const [tag, vp, q] of sets) {
    const p = await page(vp, q);
    await p.screenshot({ path: OUT + tag + '-1-title.png' });
    await p.evaluate(() => SDX.stage('card', 1)); await wait(2200);
    await p.screenshot({ path: OUT + tag + '-2-card.png' });
    await p.evaluate(() => SDX.stage('dialog', 1)); await wait(1500);
    await p.screenshot({ path: OUT + tag + '-3-dialog.png' });
    for (const ch of [1, 3]) {
      await p.evaluate(c => { SDX.stage('play', c); SDX.auto(true); }, ch); await wait(3800);
      await p.screenshot({ path: OUT + tag + '-4-fight-ch' + ch + '.png' });
    }
    for (const ch of (tag === 'desk' ? [1, 2, 3, 4, 5] : [1, 5])) {
      await p.evaluate(c => { SDX.auto(true); SDX.stage('boss', c); }, ch); await wait(400);
      await p.evaluate(() => SDX.skipDialog()); await wait(4200);
      await p.screenshot({ path: OUT + tag + '-5-boss-ch' + ch + '.png' });
    }
    await p.evaluate(() => { SDX.auto(false); SDX.stage('clear', 1); }); await wait(500);
    await p.screenshot({ path: OUT + tag + '-6-clear.png' });
    const err = await p.evaluate(() => window.__lastErr || null); if (err) errors.push(tag + ' lastErr ' + err);
    await p.close();
  }
  console.log('errors:', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
