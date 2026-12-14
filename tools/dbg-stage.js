const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  await p.goto('http://127.0.0.1:18746/', { waitUntil: 'load' }); await wait(1000);
  await p.evaluate(() => { SDX.seg(3, 11); });
  for (let i = 0; i < 12; i++) {
    await wait(400);
    console.log(i, JSON.stringify(await p.evaluate(() => SDX.evalIn('({ ui: ui.mode, gm: game.mode, boss: game.boss ? game.boss.kind + ":" + game.boss.state : null, seg: game.segIdx, hx: Math.round(game.hero().x), enemies: game.enemies.map(e => e.kind + ":" + e.state).join(",") })'))));
    await p.evaluate(() => SDX.skipDialog());
  }
  await b.close();
})();
