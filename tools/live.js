const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const errs = [];
  for (const vp of [[1280,800,''],[844,390,'?touch=1']]) {
    const p = await b.newPage(); await p.setViewport({ width: vp[0], height: vp[1] });
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.goto('https://shediao-play.1234567ghostmoon.workers.dev/' + vp[2] + (vp[2] ? '&' : '?') + 'auto=1', { waitUntil: 'load' });
    await new Promise(r => setTimeout(r, 500));
    await p.evaluate(() => { SDX.stage('boss', 3); }); await new Promise(r => setTimeout(r, 400));
    await p.evaluate(() => { SDX.skipDialog(); SDX.auto(); }); await new Promise(r => setTimeout(r, 4000));
    await p.screenshot({ path: `/workspace/shediao/shots/live-${vp[0]}.png` });
  }
  console.log('errors:', errs.length ? errs : 'none');
  await b.close();
})();
