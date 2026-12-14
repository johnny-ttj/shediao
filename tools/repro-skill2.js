const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
const URL = 'http://127.0.0.1:18745/';
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800 });
  p.on('console', m => { if (m.type()==='error') console.log('CONSOLE', m.text().slice(0,300)); }); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto(URL, { waitUntil: 'load' }); await wait(500);
  const info = () => p.evaluate(() => { const g = SDX.game(), h = g.hero(); return { ui: SDX.ui.mode, gm: g.mode, key: g.activeKey, st: h.state, mv: h.moveKey, qi: Math.round(g.qi), qiMax: g.qiMax, cost: g.skillCost(h), has: g.has(h.def.skillReq), shl: g.has('shuanglong'), buf: JSON.stringify(g.buf), projs: g.projs.length, spar: g.spar, hp: Math.round(h.hp), events: 0 }; });
  await p.evaluate(() => {
    const s = SDX.save(); Object.assign(s, { lv: 10, xp: 500, cleared: [1, 2], maxCh: 3, skills: ['kanglong', 'dagou', 'feilong'], seenHelp: true,
      manuals: ['baigu', 'jiuyin_c', 'guimen', 'shenxian', 'xianglong', 'dashouyin'], equip: ['xianglong', 'dashouyin', 'jiuyin_c'], talents: { g_qihai: 2, g_mianchang: 2, g_shengqi: 1, g_zhangli: 3, g_zhanye: 1 } });
  });
  await p.evaluate(() => { SDX.start(3, 8, { noCard: true, noIntro: true }); });  // cp idx for 5800?
  await wait(300);
  console.log('start', await info(), await p.evaluate(() => SDX.game().hero().x));
  // PC: skill key before spar
  await p.evaluate(() => { SDX.game().qi = SDX.game().qiMax; });
  await p.keyboard.press('KeyU'); await wait(200);
  console.log('U before spar', await info());
  await wait(1200);
  await p.evaluate(() => { const g = SDX.game(); g.hero().x = 6405; g.qi = g.qiMax; });
  let started = false;
  for (let i = 0; i < 100 && !started; i++) { await wait(120); const i2 = await info(); if (i2.ui === 'dialog') { await p.evaluate(() => SDX.skipDialog()); continue; } started = await p.evaluate(() => { const g = SDX.game(); return !!(g.spar && g.boss); }); }
  console.log('spar started', started, await info());
  await wait(1500);
  let won = false;
  for (let i = 0; i < 100; i++) {
    const st = await p.evaluate(() => { const g = SDX.game(); return { spar: g.spar, boss: !!g.boss, gm: g.mode, skills: g.skills.has('shuanglong') }; });
    if (st.skills) { console.log('unlocked'); won = true; break; }
    if (st.gm === 'dialog') { await p.evaluate(() => SDX.skipDialog()); continue; }
    await p.evaluate(() => { const g = SDX.game(); g.hero().invuln = 1; if (g.boss) { g.boss.hp = Math.min(g.boss.hp, 1); g.boss.x = g.hero().x + 45; g.hero().face = 1; g.boss.state = 'idle'; } });
    await p.keyboard.press('KeyJ'); await wait(150);
  }
  console.log('won', won);
  for (let i = 0; i < 10; i++) { const i3 = await info(); if (i3.ui === 'play' && i3.gm === 'play' && !i3.spar) break; await p.evaluate(() => SDX.skipDialog()); await wait(300); }
  await wait(1500);
  // continue: boss fight with U spam
  await p.evaluate(() => { const g = SDX.game(); g.hero().x = 7595; g.hero().hp = g.hero().maxHp; });
  for (let i = 0; i < 60; i++) { await wait(150); const m = await p.evaluate(() => SDX.game().mode); if (m === 'dialog') await p.evaluate(() => SDX.skipDialog()); else if (await p.evaluate(() => !!SDX.game().boss)) break; }
  await wait(1500);
  let ok = 0, fail = 0; const fails = [];
  for (let n = 0; n < 40; n++) {
    await p.evaluate(() => { const g = SDX.game(); g.qi = g.qiMax; g.hero().hp = g.hero().maxHp; });
    const before = await p.evaluate(() => ({ st: SDX.game().hero().state, mv: SDX.game().hero().moveKey, qi: SDX.game().qi, held: JSON.stringify(SDX.game().held) }));
    await p.keyboard.down('KeyU'); await wait(60); await p.keyboard.up('KeyU'); await wait(250);
    const after = await p.evaluate(() => ({ st: SDX.game().hero().state, mv: SDX.game().hero().moveKey, qi: SDX.game().qi, mode: SDX.game().mode, ui: SDX.ui.mode }));
    if (after.qi < before.qi - 10 || after.mv === 'g_sk') ok++; else { fail++; fails.push({ before, after }); }
    await wait(900);
  }
  console.log('boss fight U spam ok', ok, 'fail', fail, JSON.stringify(fails.slice(0, 6)));
  console.log('lastErr', await p.evaluate(() => window.__lastErr)); await b.close();
})();
