const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  for (const [tag, url] of [['old(backup)', 'http://127.0.0.1:18748/'], ['new', 'http://127.0.0.1:18746/']]) {
    const r = [];
    for (let i = 0; i < 5; i++) {
      const p = await b.newPage(); const c = await p.createCDPSession(); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 1.5e6 / 8, uploadThroughput: 1e6 / 8 });
      await c.send('Network.setCacheDisabled', { cacheDisabled: true });
      const t = Date.now(); await p.goto(url, { waitUntil: 'load' }); const ld = Date.now() - t;
      r.push(ld); await p.close();
    }
    console.log(tag, 'load ms @1.5Mbps (5 runs)', r.join(','), 'median', r.sort((a, b) => a - b)[2]);
  }
  await b.close();
})();
