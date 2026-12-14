// 回归：人物画风切换（旧版代码绘制 / 新版 AI 水墨精灵）——独立键 shediao-art，不动存档 shediao-v1，没有 AI 精灵的角色回退旧版
const fs = require('fs'), http = require('http'), path = require('path');
const puppeteer = require('./tools/node_modules/puppeteer-core');
const assert = require('assert'); let nFail = 0;
async function test(name, fn) { try { await fn(); console.log('  ✓ ' + name); } catch (e) { nFail++; console.log('  ✗ ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n      ') : e)); } }
const PORT = 18747;
const site = path.join(__dirname, 'site');
const srv = http.createServer((req, res) => {
  const f = path.join(site, req.url === '/' || req.url.startsWith('/?') ? 'index.html' : req.url.split('?')[0]);
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); res.end(d); } });
}).listen(PORT);
const wait = ms => new Promise(r => setTimeout(r, ms));
const tpl = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');

(async () => {
  console.log('【人物画风切换：回归】');
  await test('画风选择用独立的 localStorage 键 shediao-art，不写进 shediao-v1', () => {
    assert.ok(tpl.includes("const ART_STYLE_KEY = 'shediao-art'"));
    const eng = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8');
    assert.ok(!eng.includes('shediao-art'), '引擎/存档不认识画风键');
    const fn = tpl.slice(tpl.indexOf('function setArtStyle'), tpl.indexOf('function refreshArtBtns'));
    assert.ok(!fn.includes('persist('), '切换画风不调用存档写入');
  });
  await test('旧版绘制保留：drawFigure 只在新版且该角色有精灵时才替换', () => {
    // 新版链路：逐帧动画 → 两姿势精灵 → 旧版（逐帧没加载齐时 drawAnimFigure 返回 null）
    assert.ok(/if \(artStyle === 'ai' && o\.ai && o\.ai\.id && !o\.noAi\) \{\s*const an = drawAnimFigure\([^\n]*if \(an\) return an;[^\n]*\n\s*const drawn = drawAiFigure/.test(tpl));
    assert.ok(tpl.includes('function enemyFigId(e) { if (e.mounted || e.def.static || e.under) return null;'), '骑马/石阵/遁地保持旧版');
  });
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' }); await wait(1200);
  const E = src => p.evaluate(s => SDX.evalIn(s), src);

  await test('默认新版；标题页与暂停菜单都有「人物画风」按钮，点击切换并记住（刷新后仍生效）', async () => {
    await p.evaluate(() => localStorage.removeItem('shediao-art')); await p.reload({ waitUntil: 'load' }); await wait(1000);
    let s = await E(`({ style: artStyle, t: document.getElementById('bArt').textContent, p: document.getElementById('bPArt').textContent })`);
    assert.strictEqual(s.style, 'ai'); assert.ok(s.t.includes('新版水墨') && s.p.includes('新版水墨'));
    await p.click('#bArt'); await wait(200);
    s = await E(`({ style: artStyle, key: localStorage.getItem('shediao-art'), t: document.getElementById('bArt').textContent })`);
    assert.strictEqual(s.style, 'classic'); assert.strictEqual(s.key, 'classic'); assert.ok(s.t.includes('旧版'));
    await p.reload({ waitUntil: 'load' }); await wait(1000);
    assert.strictEqual(await E('artStyle'), 'classic', '刷新后记住旧版');
    await E('pauseGame.toString()');
    await p.evaluate(() => SDX.seg(1, 0)); await wait(400);
    await E('pauseGame()'); await wait(300);
    await p.click('#bPArt'); await wait(200);
    s = await E(`({ style: artStyle, key: localStorage.getItem('shediao-art'), p: document.getElementById('bPArt').textContent })`);
    assert.strictEqual(s.style, 'ai'); assert.strictEqual(s.key, 'ai'); assert.ok(s.p.includes('新版水墨'));
  });

  await test('切换画风不改动存档 shediao-v1；旧版存档照常读取', async () => {
    await p.evaluate(() => localStorage.setItem('shediao-v1', JSON.stringify({ v: 2 })));
    const before = await p.evaluate(() => localStorage.getItem('shediao-v1'));
    await E('setArtStyle("classic"); setArtStyle("ai")'); await wait(200);
    assert.strictEqual(await p.evaluate(() => localStorage.getItem('shediao-v1')), before);
    const SD = require('./engine.js');
    const sv = SD.parseSave ? SD.parseSave(before) : null;
    assert.ok(sv === null || typeof sv === 'object');
  });

  await test('分包：首屏只内嵌郭靖、黄蓉和第一回角色；其余回目的精灵在后台预取到位', async () => {
    const r = await E(`({ core: Object.keys(FIG_SRC.img).map(k => k.replace(/_(idle|atk)$/, '')).filter((v, i, a) => a.indexOf(v) === i).sort(), chunks: FIG_CHUNKS })`);
    assert.ok(r.core.includes('guo') && r.core.includes('huang'), '主角内嵌');
    assert.ok(!r.core.includes('hys') && !r.core.includes('oyf'), '后面回目的首领不在首屏');
    for (const n in r.chunks) assert.ok(/^(c[2-5]|a[0-5])\.[0-9a-f]{10}\.json$/.test(r.chunks[n]), r.chunks[n]); // cN 两姿势精灵；aN 逐帧动画帧
    for (let i = 0; i < 40; i++) { const ok = await E(`Object.keys(FIG_CHUNKS).every(n => figChunkState[n] === 'ok')`); if (ok) break; await wait(250); }
    assert.ok(await E(`Object.keys(FIG_CHUNKS).every(n => figChunkState[n] === 'ok')`), '后台预取完成');
  });

  await test('新版：有精灵的角色用 AI 精灵；没有精灵的敌人回退旧版绘制', async () => {
    await E('setArtStyle("ai")'); await wait(300);
    const r = await E(`(() => {
      const c = mkCanvas(400, 300), g = c.getContext('2d');
      const res = {};
      for (const id of Object.keys(FIG_META).filter(k => !k.includes('@')).map(k => k.replace(/_(idle|atk)$/, '')).filter((v, i, a) => a.indexOf(v) === i)) {
        res[id] = !!drawAiFigure(g, 200, 250, 1, 1, { rot: 0, lift: 0 }, { ai: { id: AI_SKIN[id] } }, [0, 0]);
      }
      res.__none = !!drawAiFigure(g, 200, 250, 1, 1, { rot: 0, lift: 0 }, { ai: { id: AI_SKIN['__nosuch'] } }, [0, 0]);
      return res;
    })()`);
    assert.strictEqual(r.__none, false, '没有精灵 → 旧版');
    for (const k in r) if (k !== '__none') assert.strictEqual(r[k], true, k);
    assert.ok(r.guo && r.huang && r.hys && r.oyf);
  });

  await test('离线/分包拉取失败：不报错，该角色继续用旧版绘制', async () => {
    const p2 = await b.newPage(); const errs2 = []; p2.on('pageerror', e => errs2.push(e.message));
    await p2.setRequestInterception(true);
    p2.on('request', r => r.url().includes('/fig/') ? r.abort() : r.continue());
    await p2.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' }); await wait(4500); // 分包多了 aN，依次预取要多等一会
    const r = await p2.evaluate(() => SDX.evalIn(`(() => { const g = mkCanvas(10, 10).getContext('2d'); return { st: Object.keys(FIG_CHUNKS).map(n => figChunkState[n]), hys: !!drawAiFigure(g, 0, 0, 1, 1, { rot: 0 }, { ai: { id: AI_SKIN.hys } }, [0, 0]), guo: !!drawAiFigure(g, 0, 0, 1, 1, { rot: 0 }, { ai: { id: 'guo' } }, [0, 0]) }; })()`));
    assert.ok(r.st.every(x => x === 'fail'), JSON.stringify(r.st));
    assert.strictEqual(r.hys, false); assert.strictEqual(r.guo, true);
    await p2.evaluate(() => SDX.seg(3, 11)); await wait(800);
    assert.deepStrictEqual(errs2, []);
    await p2.close();
  });

  await test('页面无 JS 错误', () => { assert.deepStrictEqual(errs, []); });
  await b.close(); srv.close(); console.log(nFail ? '失败 ' + nFail + ' 项' : '全部通过'); process.exit(nFail ? 1 : 0);
})();
