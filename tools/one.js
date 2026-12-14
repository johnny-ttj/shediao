const puppeteer = require('puppeteer-core');
(async () => { const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 900, height: 700 }); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:18792/after/', { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 600));
await p.evaluate(() => { window.requestAnimationFrame = () => 0; }); await new Promise(r => setTimeout(r, 100));
const src = process.argv[2];
await p.evaluate(s => SDX.evalIn(s), `hideAll(); ctx.setTransform(V.scale,0,0,V.scale,0,0); ctx.fillStyle='#e8e0d0'; ctx.fillRect(0,0,V.w,V.h); ${src}`);
await p.screenshot({ path: '/workspace/shediao/shots/tmp-one.png' }); await b.close(); })();
