const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => { const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
for (const ver of ['before', 'after']) { const p = await b.newPage(); await p.setViewport({ width: 844, height: 390, deviceScaleFactor: 2 });
const cdp = await p.target().createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await p.goto('http://127.0.0.1:18792/' + ver + '/?touch=1', { waitUntil: 'load' }); await wait(600); await p.evaluate(() => { window.requestAnimationFrame = () => 0; }); await wait(50);
const ms = await p.evaluate(() => SDX.evalIn(`(() => { ctx.setTransform(V.scale,0,0,V.scale,0,0); const ks = ['guo','huang','jin','guard','hys','oyf','mei','lama','sha','oyk']; const t0 = performance.now(); for (let i = 0; i < 600; i++) { const k = ks[i % 10]; drawFigure(ctx, 100 + (i % 10) * 70, V.ground, 1, 1, runPose(i * 0.3, 1, 12), STYLES[k], { t: i * 0.02 }); } ctx.getImageData(0,0,1,1); return +((performance.now() - t0) / 600).toFixed(3); })()`));
console.log(ver, 'ms per figure (4x CPU, incl. raster flush):', ms); await p.close(); }
await b.close(); })();
