// 前后对比截图：before = backup-before-art 版本，after = 当前版本
const puppeteer = require('puppeteer-core');
const OUT = '/workspace/shediao/shots/';
const BASE = 'http://127.0.0.1:18792/';
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const errors = [];
  for (const ver of (process.argv[2] ? process.argv[2].split(',') : ['before', 'after'])) {
    const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800 });
    p.on('pageerror', e => errors.push(ver + ' ' + e.message)); p.on('console', m => m.type() === 'error' && errors.push(ver + ' ' + m.text()));
    await p.goto(BASE + ver + '/', { waitUntil: 'load' }); await wait(700);
    // 冻结主循环，直接调用页面内的绘制函数
    await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
    await wait(100);
    const scenes = {
      closeup: () => {
        hideAll(); ctx.setTransform(V.scale, 0, 0, V.scale, 0, 0); drawBackground('peach', 0, 1); drawPaperAndVignette();
        const t = 1.3;
        drawFigure(ctx, V.w * 0.33, V.ground + 40, 1, 3.3, Object.assign({}, KP.guard), STYLES.guo, { t, sashTail: 2 });
        drawFigure(ctx, V.w * 0.68, V.ground + 40, -1, 3.1, Object.assign({}, KP.guard), STYLES.huang, { t });
      },
      bosses: () => {
        hideAll(); ctx.setTransform(V.scale, 0, 0, V.scale, 0, 0); drawBackground('huashan', 0, 1); drawPaperAndVignette();
        const list = ['chen', 'sha', 'oyk', 'qqz', 'lama', 'mei', 'liang', 'hys', 'qqr', 'oyf'];
        const W = { mei: 'claw', chen: 'claw', sha: 'oar', oyk: 'fan', qqz: 'fan', hys: 'flute', oyf: 'snakestaff' };
        list.forEach((k, i) => { const row = i < 5 ? 0 : 1; const x = V.w * (0.12 + (i % 5) * 0.19), y = row ? V.ground + 10 : V.ground - 175; ctx.font = '700 15px serif'; ctx.fillStyle = '#2a1d14'; ctx.textAlign = 'center'; ctx.fillText(k, x, y + 18);
          drawFigure(ctx, x, y, 1, 1.75, Object.assign({}, KP.guard), STYLES[k], { t: 1 + i, weapon: W[k] && W[k] !== 'claw' ? WEAPONS[W[k]] : null, claw: W[k] === 'claw' }); });
      },
      mobs: () => {
        hideAll(); ctx.setTransform(V.scale, 0, 0, V.scale, 0, 0); drawBackground('desert', 0, 1); drawPaperAndVignette();
        const list = [['jin', 'saber'], ['bandit', 'saber'], ['guard', 'spear'], ['guard', 'shield'], ['palace', 'saber'], ['mute', null], ['snakeman', null], ['iron', null], ['iron2', 'saber']];
        list.forEach(([k, w], i) => { const x = V.w * (0.07 + i * 0.108); drawFigure(ctx, x, V.ground - 20, 1, 1.9, Object.assign({}, KP.guard), STYLES[k], { t: i, weapon: w ? WEAPONS[w] : null }); });
      },
      anim: () => {
        hideAll(); ctx.setTransform(V.scale, 0, 0, V.scale, 0, 0); drawBackground('palace', 0, 1); drawPaperAndVignette();
        const poses = [['待机', KP.guard], ['跑', runPose(0.9, 1, 12)], ['跑2', runPose(2.6, 1, 12)], ['跳', KP.jumpUp], ['轻击', AP.punch[1]], ['重击', AP.palm[1]], ['亢龙有悔', AP.dragon[1]], ['受击', KP.hurt]];
        poses.forEach(([n, p], i) => { const x = V.w * (0.07 + i * 0.122); const y = V.ground - 175; ctx.font = '700 15px serif'; ctx.fillStyle = '#2a1d14'; ctx.textAlign = 'center'; ctx.fillText(n, x, y + 22); drawFigure(ctx, x, y - (n === '跳' ? 20 : 0), 1, 1.7, Object.assign({}, p), STYLES.guo, { t: i }); });
        const hp = [['待机', KP.guard], ['跑', runPose(0.9, 1, 12)], ['弹指', AP.flick[1]], ['掌', AP.hpalm[1]], ['旋踢', AP.spinkick[1]], ['空踢', AP.airkick[1]], ['闪避', KP.tuck], ['倒地', KP.lying]];
        hp.forEach(([n, p], i) => { const x = V.w * (0.07 + i * 0.122); const y = V.ground + 10; ctx.font = '700 15px serif'; ctx.fillStyle = '#2a1d14'; ctx.textAlign = 'center'; ctx.fillText(n, x, y + 22); drawFigure(ctx, x, y - (p.air ? 20 : 0), 1, 1.7, Object.assign({}, p), STYLES.huang, { t: i, pivot: n === '倒地' ? 0 : 30 }); });
      }
    };
    for (const name of Object.keys(scenes)) {
      await p.evaluate(src => SDX.evalIn(src), '(' + scenes[name].toString() + ')()');
      await p.screenshot({ path: OUT + 'art-' + ver + '-' + name + '.png' });
    }
    await p.close();
  }
  console.log('errors:', errors.length ? errors : 'none');
  await b.close();
})();
