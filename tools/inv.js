const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800 });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CERR', m.text()));
  await p.goto('http://127.0.0.1:18791/', { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 600));
  await p.evaluate(() => { SDX.stage('boss', 5); }); await new Promise(r => setTimeout(r, 300));
  await p.evaluate(() => { SDX.skipDialog(); }); await new Promise(r => setTimeout(r, 1500));
  await p.evaluate(() => { const g = SDX.game(); const b = g.boss; b.hp = Math.floor(b.maxHp * 0.3); g.checkPhase(b); g.checkPhase(b); g.hero().x = b.x - 220; }); await new Promise(r => setTimeout(r, 3000));
  await p.screenshot({ path: '/workspace/shediao/shots/g-oyf-p3.png' });
  console.log(await p.evaluate(() => { const g = SDX.game(); return JSON.stringify({ e: window.__lastErr, m: SDX.ui.mode, gm: g.mode, hx: g.hero().x, cam: SDX.R.camX, b: g.boss && [g.boss.x, g.boss.state, g.boss.phase] }); }));
  await b.close();
})();
