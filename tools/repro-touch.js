const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  for (const vp of [{ width: 844, height: 390 }, { width: 915, height: 412 }, { width: 2400/3, height: 1080/3 }]) {
    const p = await b.newPage(); await p.setViewport({ ...vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true });
    p.on('pageerror', e => console.log('PAGEERR', e.message));
    await p.goto('http://127.0.0.1:18745/', { waitUntil: 'load' }); await wait(400);
    await p.evaluate(() => { const s = SDX.save(); Object.assign(s, { lv: 10, xp: 500, cleared: [1, 2], maxCh: 3, skills: ['kanglong','dagou','feilong','shuanglong'], seenHelp: true, manuals: ['baigu','jiuyin_c','guimen','shenxian','xianglong','dashouyin'], equip: ['xianglong','dashouyin','jiuyin_c'], talents: { g_qihai: 2, g_mianchang: 2, g_shengqi: 1, g_zhangli: 3, g_zhanye: 1 } }); SDX.start(3, 8, { noCard: true, noIntro: true }); });
    await wait(500);
    let res = [];
    for (let n = 0; n < 5; n++) {
      await p.evaluate(() => { SDX.game().qi = SDX.game().qiMax; });
      const pos = await p.evaluate(() => { const r = document.getElementById('tbSkill').getBoundingClientRect(); const x = r.left + r.width/2, y = r.top + r.height/2; const el = document.elementFromPoint(x, y); return { x, y, hit: el && (el.id || el.className || el.tagName), vis: r.width }; });
      await p.touchscreen.tap(pos.x, pos.y); await wait(250);
      const st = await p.evaluate(() => ({ mv: SDX.game().hero().moveKey, qi: Math.round(SDX.game().qi) }));
      res.push({ hit: pos.hit, ...st }); await wait(1000);
    }
    console.log(JSON.stringify(vp), JSON.stringify(res));
    await p.close();
  }
  await b.close();
})();
