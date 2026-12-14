const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  await p.goto('http://127.0.0.1:18746/', { waitUntil: 'load' }); await wait(1000);
  await p.evaluate(() => { SDX.seg(1, 8); SDX.evalIn('game.hero().x += 6'); });
  for (let i = 0; i < 20; i++) { await wait(150); if (await p.evaluate(() => SDX.evalIn('ui.mode')) === 'dialog') await p.evaluate(() => SDX.skipDialog()); }
  await wait(3000);
  for (const st of ['ai', 'classic']) {
    await p.evaluate(s => SDX.evalIn(`setArtStyle('${s}'); (() => { const b = game.boss; b.state = 'windup'; b.atk = { type: 'melee', name: 'x' }; b.wind = 5; b.t = 2; b.hitstop = 0; ui.mode = 'pause'; R.camX = b.x - V.w / 2; })()`), st);
    await p.evaluate(() => SDX.evalIn('ui.mode = "play"')); await wait(40);
    await p.evaluate(() => SDX.evalIn('game.boss.t = 2')); await wait(40);
    await p.screenshot({ path: `/tmp/tell-${st}.png`, clip: { x: 440, y: 380, width: 400, height: 300 } });
  }
  await b.close();
})();
