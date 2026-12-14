const puppeteer = require('puppeteer-core');
const fs = require('fs');
const wait = ms => new Promise(r => setTimeout(r, ms));
const OUT = '/workspace/shediao/shots/aiart/';
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const log = []; const errs = [];
  for (const dev of [{ tag: 'desk', vp: { width: 1280, height: 720 } }, { tag: 'phone', vp: { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true } }]) {
    const p = await b.newPage(); await p.setViewport(dev.vp);
    p.on('pageerror', e => errs.push(dev.tag + ' ' + e.message));
    await p.goto('http://127.0.0.1:18746/', { waitUntil: 'load' });
    await p.evaluate(() => { localStorage.removeItem('shediao-art'); });
    await p.reload({ waitUntil: 'load' }); await wait(1500);
    const saveBefore = await p.evaluate(() => localStorage.getItem('shediao-v1'));
    const st = () => p.evaluate(() => SDX.evalIn(`({ style: artStyle, key: localStorage.getItem('shediao-art'), btn: document.getElementById('bArt').textContent, pbtn: document.getElementById('bPArt').textContent })`));
    log.push([dev.tag, 'default', await st()]);
    await p.screenshot({ path: OUT + 'toggle-' + dev.tag + '-title-ai.png' });
    await p.click('#bArt'); await wait(900);
    log.push([dev.tag, 'after title click', await st()]);
    await p.screenshot({ path: OUT + 'toggle-' + dev.tag + '-title-classic.png' });
    await p.reload({ waitUntil: 'load' }); await wait(1500);
    log.push([dev.tag, 'after reload', await st()]);
    await p.click('#bArt'); await wait(900);
    log.push([dev.tag, 'click back to ai', await st()]);
    // pause menu
    await p.evaluate(() => SDX.seg(3, 11)); await wait(600);
    await p.evaluate(() => SDX.skipDialog());
    await p.evaluate(() => SDX.evalIn(`pauseGame()`)); await wait(500);
    await p.screenshot({ path: OUT + 'toggle-' + dev.tag + '-pause-ai.png' });
    await p.click('#bPArt'); await wait(500);
    log.push([dev.tag, 'after pause click', await st()]);
    await p.screenshot({ path: OUT + 'toggle-' + dev.tag + '-pause-classic.png' });
    const saveAfter = await p.evaluate(() => localStorage.getItem('shediao-v1'));
    log.push([dev.tag, 'shediao-v1 unchanged by toggle', saveBefore === saveAfter]);
    await p.close();
  }
  console.log(JSON.stringify(log, null, 1)); console.log('errors', errs);
  await b.close();
})();
