const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  await p.goto('http://127.0.0.1:18746/', { waitUntil: 'load' }); await wait(1000);
  await p.evaluate(() => { SDX.seg(3, 11); SDX.evalIn('game.hero().x += 6'); });
  for (let i = 0; i < 30; i++) { await wait(200); const st = await p.evaluate(() => SDX.evalIn('ui.mode')); if (st === 'dialog') await p.evaluate(() => SDX.skipDialog()); }
  await wait(3000);
  console.log(JSON.stringify(await p.evaluate(() => SDX.evalIn(`(() => { const b = game.boss; return b ? { state: b.state, t: +b.t.toFixed(2), invuln: +b.invuln.toFixed(2), phase: b.phase, hp: Math.round(b.hp / b.maxHp * 100), style: artStyle } : 'noboss'; })()`))));
  await p.screenshot({ path: '/tmp/dbg-hys.png' });
  await b.close();
})();
