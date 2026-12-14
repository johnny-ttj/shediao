const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  await p.goto('http://127.0.0.1:18746/', { waitUntil: 'load' }); await wait(1200);
  const g = () => p.evaluate(() => localStorage.getItem('shediao-v1'));
  const a = await g();
  await p.evaluate(() => SDX.evalIn('setArtStyle("classic"); setArtStyle("ai")')); await wait(300);
  const c = await g();
  await p.evaluate(() => SDX.seg(3, 11)); await wait(800);
  const d = await g();
  console.log('toggle alone changes save:', a !== c, '| staging changes save:', c !== d);
  console.log('art keys in save:', /art/i.test(d || '') ? (d.match(/"[a-zA-Z]*art[a-zA-Z]*"/gi)) : 'none');
  await b.close();
})();
