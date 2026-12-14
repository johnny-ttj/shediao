const puppeteer = require('puppeteer-core');
const OUT = '/workspace/shediao/shots/';
const BASE = 'https://shediao-play.1234567ghostmoon.workers.dev/';
const wait = ms => new Promise(r => setTimeout(r, ms));
const only = process.argv[2] ? process.argv[2].split(',') : null;
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  async function page(phone) {
    const p = await b.newPage();
    if (phone) await p.emulate({ viewport: { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true }, userAgent: 'Mozilla/5.0 (Linux; Android 12; NOH-AN00) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36' });
    else await p.setViewport({ width: 1280, height: 800 });
    p.on('pageerror', e => errors.push((phone ? 'phone ' : '') + e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await p.goto(BASE, { waitUntil: 'load' }); await wait(600);
    // 演示存档：境界 9，已学若干天赋，持两本心法
    await p.evaluate(() => SDX.evalIn(`(() => { const s = save; s.lv = 9; s.xp = 1500; s.cleared = [1,2,3]; s.manuals = ['xianglong_pre', 'jiuyin'].filter(()=>false); return 1; })()`));
    return p;
  }
  const setup = `(() => { const s = save; s.lv = 9; s.xp = 1460; s.cleared = [1, 2, 3, 4]; s.cur = { ch: 5, cp: -1 };
    s.manuals = ['baigu', 'jiuyin_c', 'guimen', 'shentuo', 'shenxian', 'tanzhi_m', 'chafa'];
    s.talents = {}; const want = ['guo','huang']; let n = 0;
    for (const k of want) for (const t of SD.TALENTS[k]) { if (n >= 9) break; if (SD.canLearn(s, t.id) === 'ok') { SD.learn(s, t.id); n++; } }
    s.equip = s.manuals.slice(0, 2); return JSON.stringify({ fp: SD.freePoints(s), t: s.talents, m: s.manuals }); })()`;
  const shots = {
    async talent(p) { console.log(await p.evaluate(s => SDX.evalIn(s), setup)); await p.evaluate(() => SDX.stage('rest', 5)); await wait(400); await p.evaluate(() => { document.querySelector('.rtab[data-tab="guo"]').click(); }); await wait(200); const tn = await p.$$('#restBody .node'); if (tn[3]) await tn[3].click(); await wait(300); },
    async rest(p) { await p.evaluate(s => SDX.evalIn(s), setup); await p.evaluate(() => SDX.evalIn('save.xp = 2600')); await p.evaluate(() => SDX.stage('rest', 5)); await wait(300); await p.evaluate(() => { document.querySelector('.rtab[data-tab="lv"]').click(); }); await wait(300); },
    async world(p) { await p.evaluate(s => SDX.evalIn(s), setup); await p.evaluate(() => { SDX.stage('play', 2); SDX.evalIn(`game.hero().x = 170; R.camX = -60; save.drop = { ch: 2, x: 420, amt: 380 }; game.drop = save.drop;`); }); await wait(900); },
    async boss(p) { await p.evaluate(s => SDX.evalIn(s), setup); await p.evaluate(() => { SDX.stage('boss', 5); SDX.auto(true); }); await wait(500); await p.evaluate(() => SDX.skipDialog()); await wait(5500); await p.evaluate(() => SDX.skipDialog()); await wait(1600); },
    async newboss(p) { await p.evaluate(s => SDX.evalIn(s), setup); await p.evaluate(() => { SDX.evalIn("save.ending = 1"); SDX.stage('trial', 'hongqigong'); SDX.auto(true); }); for (let i = 0; i < 8; i++) { await wait(500); await p.evaluate(() => SDX.skipDialog()); } await wait(2500); },
    async newboss2(p) { await p.evaluate(s => SDX.evalIn(s), setup); await p.evaluate(() => { SDX.evalIn("save.ending = 1"); SDX.stage('trial', 'oyf_ni'); SDX.auto(true); }); for (let i = 0; i < 8; i++) { await wait(500); await p.evaluate(() => SDX.skipDialog()); } await wait(2500); },
    async quanzhen(p) { await p.evaluate(s => SDX.evalIn(s), setup); await p.evaluate(() => { SDX.stage('trial', 'quanzhen'); SDX.auto(true); }); for (let i = 0; i < 8; i++) { await wait(500); await p.evaluate(() => SDX.skipDialog()); } await wait(3000); },
    async select(p) { await p.evaluate(s => SDX.evalIn(s), setup); await p.evaluate(() => { SDX.evalIn("save.ending = 1; buildSelect(); hideAll(); show('select', true); ui.mode='select'"); }); await wait(400); },
    async confirm(p) { await p.evaluate(() => { SDX.stage('title'); }); await wait(300); await p.click('#bReset'); await wait(300); },
    async pause(p) { await p.evaluate(() => { SDX.stage('play', 1); }); await wait(400); await p.evaluate(() => SDX.evalIn('pauseGame()')); await wait(300); },
    async resetflow(p) { const r = await p.evaluate(async () => { localStorage.setItem('daming-test', '1'); localStorage.setItem('other', '2'); SDX.evalIn('save.lv = 7; persist()'); SDX.stage('title'); const w = ms => new Promise(r => setTimeout(r, ms));
        document.getElementById('bReset').click(); await w(100); const s1 = getComputedStyle(document.getElementById('confirm')).display; document.getElementById('cfYes').click(); await w(100); const still = localStorage.getItem('shediao-v1') ? JSON.parse(localStorage.getItem('shediao-v1')).lv : null; document.getElementById('cfYes').click(); await w(100);
        return { s1, afterFirst: still, after: localStorage.getItem('shediao-v1'), keys: Object.keys(localStorage).sort(), lv: SDX.save().lv }; }); console.log('resetflow', JSON.stringify(r)); },
    async title(p) { await p.evaluate(() => { SDX.stage('title'); }); await wait(400); },
  };
  for (const phone of [false, true]) {
    for (const name of Object.keys(shots)) {
      if (only && !only.includes(name)) continue;
      const p = await page(phone);
      try { await shots[name](p); } catch (e) { errors.push(name + ': ' + e.message); }
      const le = await p.evaluate(() => window.__lastErr || null); if (le) errors.push(name + ' lastErr ' + le);
      await p.screenshot({ path: OUT + 'live-' + (phone ? 'phone-' : '') + name + '.png' });
      await p.close();
    }
  }
  console.log('errors:', errors.length ? errors : 'none');
  await b.close();
})();
