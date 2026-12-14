const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800 });
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto(process.argv[2], { waitUntil: 'load' }); await wait(500);
  await p.evaluate(() => { const s = SDX.save(); Object.assign(s, { lv: 10, xp: 500, cleared: [1, 2], maxCh: 3, skills: ['kanglong','dagou','feilong','shuanglong'], seenHelp: true, manuals: ['baigu','jiuyin_c','xianglong','dashouyin'], equip: ['xianglong','dashouyin','jiuyin_c'], talents: { g_qihai: 2, g_shengqi: 1 } }); SDX.start(3, 8, { noCard: true, noIntro: true }); });
  await wait(500);
  const res = {};
  const q = () => p.evaluate(() => ({ mv: SDX.game().hero().moveKey, qi: Math.round(SDX.game().qi), st: SDX.game().hero().state }));
  // 重击后立刻按 U
  for (const [name, f] of [['K then U immediately', async () => { await p.keyboard.press('KeyK'); await wait(30); await p.keyboard.press('KeyU'); }],
    ['hold K (charge) then U', async () => { await p.keyboard.down('KeyK'); await wait(300); await p.keyboard.press('KeyU'); await p.keyboard.up('KeyK'); }],
    ['J J J then U', async () => { for (let i = 0; i < 3; i++) { await p.keyboard.press('KeyJ'); await wait(60); } await p.keyboard.press('KeyU'); }]]) {
    await p.evaluate(() => { const g = SDX.game(); g.qi = g.qiMax; g.heroes.guo.state = 'idle'; g.heroes.guo.moveKey = null; });
    await wait(1200);
    const before = await q(); await f(); await wait(900);
    const after = await q(); res[name] = { before, after, cast: after.qi < before.qi - 10 || after.mv === 'g_sk' };
  }
  console.log(JSON.stringify(res, null, 1)); console.log('lastErr', await p.evaluate(() => window.__lastErr));
  await b.close();
})();
