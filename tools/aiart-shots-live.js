const puppeteer = require('puppeteer-core');
const fs = require('fs');
const wait = ms => new Promise(r => setTimeout(r, ms));
const URL = process.argv[2] || 'https://shediao-play.1234567ghostmoon.workers.dev/';
const OUT = '/workspace/shediao/shots/aiart-live/';
fs.mkdirSync(OUT, { recursive: true });
const SCENES = [
  { name: 'hys', ch: 3, seg: 11, hero: 'guo' },
  { name: 'oyf', ch: 5, seg: 12, hero: 'huang' },
];
async function stage(p, sc, act) {
  await p.evaluate((ch, idx) => { SDX.seg(ch, idx); SDX.evalIn('game.hero().x += 6'); }, sc.ch, sc.seg);
  for (let i = 0; i < 40; i++) {
    await wait(150);
    const st = await p.evaluate(() => SDX.evalIn('({ ui: ui.mode, boss: !!(game && game.boss) })'));
    if (st.ui === 'dialog') await p.evaluate(() => SDX.skipDialog());
    if (st.boss && st.ui === 'play') break;
  }
  await wait(4200);
  await p.evaluate((hero, act) => SDX.evalIn(`(() => {
    const g = game, b = g.boss; if (!b) return;
    if (g.activeKey !== '${hero}') { const o = g.heroes['${hero}']; o.x = g.hero().x; g.activeKey = '${hero}'; }
    const h = g.hero(); h.x = b.x - 150; h.face = 1; b.face = -1;
    h.hp = h.maxHp; g.qi = g.qiMax;
    g.held = {}; g.buf = {};
    if ('${act}' === 'atk') { g.key(h.key === 'guo' ? 'skill' : 'heavy', true); g.key(h.key === 'guo' ? 'skill' : 'heavy', false); }
    for (let i = 0; i < 60; i++) { if (b.state === 'active' || (b.state === 'windup' && b.t > b.wind * 0.7)) break; g.step(); }
    for (let i = 0; i < 60; i++) { if ('${act}' !== 'atk') break; const hh = g.hero(); if (hh.state === 'attack' && hh.t > 0.32) break; g.step(); }
    R.camX = (h.x + b.x) / 2 - V.w * 0.5;
  })()`), sc.hero, act);
  await p.evaluate(() => SDX.evalIn('R.bossCard = null'));
  await wait(60);
}
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const errs = [];
  for (const dev of [{ tag: 'desk', vp: { width: 1280, height: 720 } }, { tag: 'phone', vp: { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true } }]) {
    const p = await b.newPage(); await p.setViewport(dev.vp);
    p.on('pageerror', e => errs.push(dev.tag + ' pageerror ' + e.message));
    await p.goto(URL, { waitUntil: 'load' }); await wait(1200);
    for (const style of ['classic', 'ai']) {
      await p.evaluate(s => SDX.evalIn(`setArtStyle('${s}')`), style);
      for (const sc of SCENES) for (const act of ['idle', 'atk']) {
        await stage(p, sc, act);
        await p.screenshot({ path: `${OUT}${dev.tag}-${style}-${sc.name}-${act}.png` });
      }
    }
    await p.close();
  }
  console.log('errors', errs);
  await b.close();
})();
