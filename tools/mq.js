const puppeteer = require('/workspace/shediao/tools/node_modules/puppeteer-core');
(async () => { const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.emulate({ viewport: { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true }, userAgent: 'Mozilla/5.0 (Linux; Android 12) Mobile' });
await p.goto('http://127.0.0.1:18791/?x=' + Date.now()); await new Promise(r => setTimeout(r, 500));
await p.evaluate(() => { SDX.stage('play', 1); }); await new Promise(r => setTimeout(r, 300)); await p.evaluate(() => SDX.evalIn('pauseGame()')); console.log(await p.evaluate(() => { const e = document.querySelector('#pause .paper'); const cs = getComputedStyle(e); return [cs.display, cs.width, document.getElementById('pause').className, getComputedStyle(document.getElementById('bResume')).width]; }));
await b.close(); })();
