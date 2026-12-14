const puppeteer = require('puppeteer-core');
const OUT = '/workspace/shediao/shots/';
const BASE = 'http://127.0.0.1:18791/?v=' + Date.now();
const wait = ms => new Promise(r => setTimeout(r, ms));
const only = process.argv[2] ? process.argv[2].split(',') : null;
const setup = `(() => { const s = save; s.lv = 12; s.xp = 0; s.cleared = [1, 2, 3, 4]; s.maxCh = 5; s.seenHelp = true; s.manuals = ['baigu','jiuyin_c','guimen','shenxian']; s.equip = ['jiuyin_c','shenxian']; s.skills = ['kanglong','dagou','feilong','mantian','jiuyin']; return 1; })()`;
// [name, ch, segIdx, waitMs after boss appears, card?]
const SCENES = [
  ['mazeitou', 1, 2, 2600], ['sangkun', 1, 5, 3200], ['card-sangkun', 1, 5, 700],
  ['sha-burrow', 2, 5, 5200], ['ouyangke', 2, 11, 4200], ['wanyankang', 2, 14, 3500],
  ['taohua', 3, 3, 3000], ['cave', 3, 7, -1], ['hong-spar', 3, 9, 3000],
  ['elders', 4, 5, 3000], ['escort', 4, 9, -2], ['yinggu', 4, 7, 3000],
  ['yipin', 5, 1, 3000], ['shuangsha', 5, 5, 3000], ['card-shuangsha', 5, 5, 600], ['beidou', 5, 7, 5000], ['oyf', 5, 12, 3500]
];
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  for (const phone of [false, true]) {
    for (const [name, ch, idx, ms] of SCENES) {
      if (only && !only.includes(name)) continue;
      const p = await b.newPage();
      if (phone) await p.emulate({ viewport: { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true }, userAgent: 'Mozilla/5.0 (Linux; Android 12; NOH-AN00) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36' });
      else await p.setViewport({ width: 1280, height: 800 });
      p.on('pageerror', e => errors.push((phone ? 'phone ' : '') + name + ': ' + e.message)); p.on('console', m => m.type() === 'error' && errors.push(name + ' console: ' + m.text()));
      await p.goto(BASE, { waitUntil: 'load' }); await wait(500);
      try {
        await p.evaluate(s => SDX.evalIn(s), setup);
        await p.evaluate((ch, idx) => { SDX.seg(ch, idx); }, ch, idx);
        if (ms === -2) { await p.evaluate(() => SDX.evalIn('game.hero().x -= 260; R.camX = game.hero().x - (IS_TOUCH ? 300 : V.w / 2); game.key("right", true)')); await wait(900); await p.evaluate(() => SDX.evalIn('game.key("right", false)')); await wait(150); }
        else if (ms < 0) { await p.evaluate(() => SDX.evalIn('game.hero().x -= 30; R.camX = game.hero().x - (IS_TOUCH ? 300 : V.w / 2)')); await wait(700); }
        else {
          const sg = await p.evaluate((ch, idx) => !!SD.CHAPTERS[ch - 1].segs[idx].optional, ch, idx);
          if (sg) await p.evaluate(() => SDX.evalIn('game.triggerSeg(game.ch.segs[game.segIdx])'));
          await p.evaluate(() => SDX.auto(true));
          for (let i = 0; i < 40; i++) { await wait(120); const st = await p.evaluate(() => { SDX.skipDialog(); const g = SDX.game(); return !!g.boss || !!g.wave; }); if (st) break; }
          const t0 = Date.now(); while (Date.now() - t0 < ms) { await wait(150); await p.evaluate(() => SDX.skipDialog()); }
          if (name === 'ouyangke') { await p.evaluate(() => SDX.evalIn('const e = game.boss; if (e && !e.fleeing) { e.hp = e.maxHp * 0.52; game.damageEnemy(e, { dmg: 40, poise: 0 }, game.hero().x, game.hero(), "skill"); }')); await wait(700); }
        }
      } catch (e) { errors.push(name + ': ' + e.message); }
      await p.screenshot({ path: OUT + 'b28-' + (phone ? 'phone-' : '') + name + '.png' });
      await p.close();
    }
  }
  console.log('errors:', errors.length ? errors : 'none');
  await b.close();
})();
