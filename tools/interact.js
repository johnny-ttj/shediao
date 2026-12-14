const puppeteer = require('puppeteer-core');
const OUT = '/workspace/shediao/shots/';
const URL = process.argv[2] || 'http://127.0.0.1:18791/';
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const errors = []; const log = (...a) => console.log(...a);
  const p = await browser.newPage(); await p.setViewport({ width: 1280, height: 800 });
  p.on('pageerror', e => errors.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(URL, { waitUntil: 'load' }); await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'load' }); await wait(500);
  await p.click('#bStart'); await wait(300);
  log('help shown:', await p.$eval('#help', e => e.classList.contains('on')));
  await p.screenshot({ path: OUT + 'desk-0-help.png' });
  await p.click('#bHelpOk'); await wait(1500);
  log('card shown:', await p.$eval('#card', e => e.classList.contains('on')));
  await p.click('#card'); await wait(400);
  log('dialog shown:', await p.$eval('#dlg', e => e.classList.contains('on')));
  for (let i = 0; i < 12 && await p.$eval('#dlg', e => e.classList.contains('on')); i++) { await p.keyboard.press('Enter'); await wait(120); await p.keyboard.press('Enter'); await wait(120); }
  log('after dialog ui.mode=', await p.evaluate(() => SDX.ui.mode), 'game.mode=', await p.evaluate(() => SDX.game().mode));
  await p.keyboard.down('KeyD'); await wait(2500); await p.keyboard.up('KeyD');
  const st1 = await p.evaluate(() => { const g = SDX.game(); return { x: Math.round(g.hero().x), arena: !!g.arena, enemies: g.enemies.length }; });
  log('walked:', st1);
  for (let i = 0; i < 40; i++) { await p.keyboard.press('KeyJ'); await wait(90); if (i % 10 === 5) { await p.keyboard.press('KeyL'); } }
  const st2 = await p.evaluate(() => { const g = SDX.game(); return { hurtEnemies: g.enemies.filter(e => e.hp < e.maxHp || e.dead).length, total: g.enemies.length, qi: Math.round(g.qi), hp: Math.round(g.hero().hp) }; });
  log('after attacks:', st2);
  // 蓄力
  await p.keyboard.down('KeyK'); await wait(300); log('charging state:', await p.evaluate(() => SDX.game().hero().state)); await wait(500); await p.keyboard.up('KeyK'); await wait(60);
  log('after release:', await p.evaluate(() => SDX.game().hero().moveKey));
  await p.keyboard.press('KeyQ'); await wait(200); log('swap ->', await p.evaluate(() => SDX.game().activeKey));
  await p.keyboard.press('Escape'); await wait(200); log('paused:', await p.$eval('#pause', e => e.classList.contains('on')), await p.evaluate(() => SDX.ui.mode));
  await p.keyboard.press('Escape'); await wait(200); log('resumed:', await p.evaluate(() => SDX.ui.mode));
  // 死亡流程
  await p.evaluate(() => { const g = SDX.game(); g.heroes.guo.hp = 0; g.heroes.guo.state = 'dead'; const h = g.hero(); h.invuln = 0; h.hp = 1; g.hitHero(99, h.x + 5, { kb: 100 }, null); });
  await wait(3200); log('dead overlay:', await p.$eval('#dead', e => e.classList.contains('on')));
  await p.screenshot({ path: OUT + 'desk-7-dead.png' });
  await p.click('#bDeadRetry'); await wait(300); log('retry ->', await p.evaluate(() => ({ ui: SDX.ui.mode, mode: SDX.game().mode, hp: SDX.game().hero().hp })));
  // 首领出招截图
  await p.evaluate(() => SDX.stage('boss', 3)); await wait(300); await p.evaluate(() => SDX.skipDialog());
  let got = false;
  for (let i = 0; i < 80 && !got; i++) { await wait(100); got = await p.evaluate(() => { const g = SDX.game(); const b = g.boss; if (!b) return false; const h = g.hero(); if (Math.abs(h.x - b.x) > 160) { g.key('right', b.x > h.x); g.key('left', b.x < h.x); } else { g.key('left', false); g.key('right', false); } return b.state === 'windup' && b.t > b.wind * 0.65 && b.state !== 'intro'; }); }
  await p.screenshot({ path: OUT + 'desk-8-boss-tell.png' });
  // 第三阶段（碧海潮生）
  await p.evaluate(() => { const g = SDX.game(); const b = g.boss; b.hp = Math.floor(b.maxHp * 0.3); g.checkPhase(b); g.checkPhase(b); });
  await wait(2600);
  for (let i = 0; i < 60; i++) { await wait(100); const ok = await p.evaluate(() => SDX.game().projs.some(q => q.kind === 'ring' || q.kind === 'fall')); if (ok) { await wait(250); break; } }
  await p.screenshot({ path: OUT + 'desk-9-boss-phase3.png' });
  // 结束后存档
  log('save:', await p.evaluate(() => localStorage.getItem('shediao-v1')));
  // 手机触屏
  const m = await browser.newPage(); await m.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true });
  m.on('pageerror', e => errors.push('m pageerror ' + e.message));
  await m.goto(URL + '?touch=1', { waitUntil: 'load' }); await wait(400);
  await m.evaluate(() => { SDX.stage('play', 2); }); await wait(500);
  const box = await (await m.$('#tbLight')).boundingBox();
  await m.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await wait(30);
  log('touch attack ->', await m.evaluate(() => SDX.game().hero().state + ':' + SDX.game().hero().moveKey));
  const z = await (await m.$('#stickZone')).boundingBox();
  const cdp = await m.target().createCDPSession();
  const sxp = z.x + 80, syp = z.y + z.height - 80;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sxp, y: syp }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sxp + 50, y: syp }] });
  await wait(400);
  log('stick right held:', await m.evaluate(() => SDX.game().held.right), 'state', await m.evaluate(() => SDX.game().hero().state));
  await m.screenshot({ path: OUT + 'phone-7-stick.png' });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(100);
  log('stick released:', await m.evaluate(() => !SDX.game().held.right));
  await m.evaluate(() => { SDX.auto(true); }); await wait(4000);
  await m.screenshot({ path: OUT + 'phone-8-fight.png' });
  await m.evaluate(() => { SDX.auto(true); SDX.stage('boss', 1); }); await wait(300); await m.evaluate(() => SDX.skipDialog()); await wait(5000);
  await m.screenshot({ path: OUT + 'phone-9-boss.png' });
  log('errors:', errors.length ? errors : 'none');
  await browser.close();
})();
