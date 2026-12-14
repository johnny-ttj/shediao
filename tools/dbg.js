const puppeteer = require('puppeteer-core');
(async () => { const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
for (const v of ['before','after']) { const p = await b.newPage(); p.on('pageerror', e => console.log(v, 'ERR', e.message)); p.on('console', m => console.log(v, m.type(), m.text()));
await p.goto('http://127.0.0.1:18792/' + v + '/', { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 800)); console.log(v, await p.evaluate(() => typeof window.SDX)); }
await b.close(); })();
