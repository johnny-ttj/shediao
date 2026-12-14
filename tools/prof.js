const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800 });
  const cdp = await p.target().createCDPSession(); if (process.argv[2]) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.goto('http://127.0.0.1:18791/', { waitUntil: 'load' }); await wait(600);
  await p.evaluate(() => { SDX.auto(true); SDX.stage('play', 3); }); await wait(2500);
  const r = await p.evaluate(() => SDX.evalIn(`(() => {
    const T = f => { const t0 = performance.now(); for (let i = 0; i < 30; i++) f(); return +((performance.now() - t0) / 30).toFixed(2); };
    const out = {}; out.world = T(() => drawWorld(0));
    out.camp = T(() => drawCamp(120)); out.splats = T(() => drawSplats()); out.parts = R.parts.length; out.mode = ui.mode + '/' + game.mode; out.mode = ui.mode + '/' + game.mode;

    const h = game.hero(); out.hero = T(() => drawHero(h, game));
    out.enemies = T(() => game.enemies.forEach(e => drawEnemy(e, game)));
    return JSON.stringify(out); })()`));
  console.log(r); await b.close();
})();
