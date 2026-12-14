// 攻击前摇中转身：新旧画风各截一张（转身前 / 转身向左后）
const puppeteer = require('puppeteer-core'); const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const errs = [];
  for (const style of ['ai', 'classic']) {
    const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
    p.on('pageerror', e => errs.push(style + ' ' + e.message));
    await p.goto('http://127.0.0.1:18746/', { waitUntil: 'load' }); await wait(800);
    await p.evaluate(s => SDX.evalIn(`setArtStyle("${s}")`), style); await wait(2500);
    await p.evaluate(() => { SDX.seg(1, 0); const g = SDX.game(); g.enemies.length = 0; const h = g.hero(); h.face = 1; });
    await p.evaluate(() => SDX.evalIn(`(() => { const h = game.hero(); const e = game.mkEnemy('jinbing', h.x - 70, 'R'); e.cd = 99; game.enemies.push(e); game.key('light', true); game.key('light', false); })()`));
    await wait(40);
    const f1 = await p.evaluate(() => SDX.evalIn('game.hero().face + " " + game.hero().moveKey'));
    await p.screenshot({ path: `../shots/facing/${style}-1-attack-right.png`, clip: { x: 250, y: 300, width: 780, height: 400 } });
    await p.evaluate(() => SDX.evalIn(`game.key('left', true)`));
    await wait(50);
    const f2 = await p.evaluate(() => SDX.evalIn('game.hero().face + " " + game.hero().moveKey + " t=" + game.hero().t.toFixed(3)'));
    await p.screenshot({ path: `../shots/facing/${style}-2-turned-left.png`, clip: { x: 250, y: 300, width: 780, height: 400 } });
    console.log(style, 'before:', f1, '| after holding left:', f2);
    await p.close();
  }
  console.log('errors', JSON.stringify(errs)); await b.close();
})();
