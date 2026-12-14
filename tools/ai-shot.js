const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.goto('http://127.0.0.1:18746/', { waitUntil: 'load' }); await wait(1500);
  console.log(await p.evaluate(() => SDX.evalIn(`({ artStyle, figs: Object.keys(FIG), btns: [document.getElementById('bArt').textContent, document.getElementById('bPArt').textContent] })`)));
  console.log('errors', errs);
  await b.close();
})();
