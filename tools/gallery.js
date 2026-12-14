const puppeteer = require('puppeteer-core');
const OUT = '/workspace/shediao/shots/';
const URL = 'http://127.0.0.1:18791/';
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const errors = [];
  const p = await browser.newPage(); await p.setViewport({ width: 1280, height: 800 });
  p.on('pageerror', e => errors.push('pageerror ' + e.message));
  await p.goto(URL, { waitUntil: 'load' });
  await p.evaluate(() => { localStorage.setItem('shediao-v1', JSON.stringify({ cleared: [1, 2, 3, 4], maxCh: 5, seenHelp: true })); });
  await p.reload({ waitUntil: 'load' }); await wait(300);
  // 黄蓉打狗棒法
  await p.evaluate(() => { SDX.stage('play', 4); SDX.auto(true); }); await wait(2500);
  await p.evaluate(() => { const g = SDX.game(); g.swapCd = 0; g.key('swap', true); g.key('swap', false); }); await wait(1200);
  await p.evaluate(() => { const g = SDX.game(); g.qi = 100; SDX.auto(false); g.key('skill', true); g.key('skill', false); }); await wait(450);
  await p.screenshot({ path: OUT + 'g-huang-dagou.png' });
  await wait(900);
  await p.evaluate(() => { const g = SDX.game(); g.key('heavy', true); g.key('heavy', false); }); await wait(160);
  await p.screenshot({ path: OUT + 'g-huang-mantian.png' });
  // 欧阳锋三阶段
  await p.evaluate(() => { SDX.auto(true); SDX.stage('boss', 5); }); await wait(300); await p.evaluate(() => SDX.skipDialog()); await wait(1500);
  await p.evaluate(() => { const g = SDX.game(); const b = g.boss; b.hp = Math.floor(b.maxHp * 0.6); g.checkPhase(b); }); await wait(4000);
  await p.screenshot({ path: OUT + 'g-oyf-p2.png' });
  await p.evaluate(() => { const g = SDX.game(); const b = g.boss; b.hp = Math.floor(b.maxHp * 0.3); g.checkPhase(b); }); await wait(4500);
  await p.screenshot({ path: OUT + 'g-oyf-p3.png' });
  // 桃花岛小兵
  await p.evaluate(() => { SDX.stage('play', 3); SDX.auto(false); }); await wait(4500);
  await p.screenshot({ path: OUT + 'g-ch3-mobs.png' });
  // 第4回 精英
  await p.evaluate(() => { const g = SDX.game(); }); 
  await p.evaluate(() => { SDX.start(4, 2, { noCard: true }); const g = SDX.game(); g.hero().x = g.ch.segs[3].at; SDX.auto(true); }); await wait(300); await p.evaluate(() => SDX.skipDialog()); await wait(5000);
  await p.screenshot({ path: OUT + 'g-ch4-elite.png' });
  // 章节选择
  await p.evaluate(() => { SDX.auto(false); SDX.stage('title'); }); await wait(200); await p.click('#bSelect'); await wait(300);
  await p.screenshot({ path: OUT + 'g-select.png' });
  console.log('errors:', errors.length ? errors : 'none', await p.evaluate(() => window.__lastErr || 'noLastErr'));
  await browser.close();
})();
