const puppeteer = require('puppeteer-core');
(async () => { const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true });
await p.goto('http://127.0.0.1:18791/?touch=1', { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 600));
await p.evaluate(() => { SDX.stage('boss', 3); }); await new Promise(r => setTimeout(r, 400)); await p.evaluate(() => SDX.skipDialog()); await new Promise(r => setTimeout(r, 3000));
console.log(await p.evaluate(() => { const g = SDX.game(); const R = SDX.R; const bs = [...document.querySelectorAll('.tb')].map(b => b.id + ':' + Math.round(b.getBoundingClientRect().left)); return JSON.stringify({ aw: g.arenaW, l: g.arena && g.arena.l, r: g.arena && g.arena.r, cam: R.camX, iw: innerWidth, ih: innerHeight, bs }); }));
await b.close(); })();
