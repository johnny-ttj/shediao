// 回归：新版水墨 · 逐帧动画（选帧与命中时机对齐、转身翻转、分包与回退、旧版与存档不受影响）
const fs = require('fs'), http = require('http'), path = require('path');
const puppeteer = require('./tools/node_modules/puppeteer-core');
const assert = require('assert'); let nFail = 0;
async function test(name, fn) { try { await fn(); console.log('  ✓ ' + name); } catch (e) { nFail++; console.log('  ✗ ' + name + '\n      ' + String(e && e.message || e).slice(0, 600)); } }
const PORT = 18749, site = path.join(__dirname, 'site');
const srv = http.createServer((req, res) => {
  const f = path.join(site, req.url === '/' || req.url.startsWith('/?') ? 'index.html' : req.url.split('?')[0]);
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/json' }); res.end(d); } });
}).listen(PORT);
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  console.log('【逐帧动画：回归】');
  const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
  const figs = fs.readdirSync(path.join(site, 'fig'));
  await test('分包：逐帧帧不在首屏 HTML，郭靖/黄蓉的帧在 a0 分包（页面一开就后台拉），各回角色在 aN', () => {
    const a0 = figs.find(f => /^a0\.[0-9a-f]{10}\.json$/.test(f)); assert.ok(a0, '有 a0 分包');
    const j = JSON.parse(fs.readFileSync(path.join(site, 'fig', a0), 'utf8'));
    assert.ok(Object.keys(j.img).every(k => /^(guo|huang)@/.test(k)), 'a0 只有主角');
    for (const n of ['run_0', 'run_7', 'jump_1', 'dodge_1', 'hurt_0', 'down_1', 'idle_0']) { assert.ok(j.img['guo@' + n], 'guo@' + n); assert.ok(j.img['huang@' + n], 'huang@' + n); }
    const m = html.match(/const FIG_SRC = (\{.*?\});\n/s); const F = JSON.parse(m[1]);
    assert.ok(!Object.keys(F.img).some(k => k.includes('@')), '首屏 img 不含逐帧帧'); assert.ok(F.img.guo_idle && F.img.huang_idle, '两姿势精灵仍在首屏（兜底）');
    assert.ok(F.chunks.a0, 'FIG_CHUNKS 有 a0');
  });
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const errs = [];
  const open = async (block) => {
    const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 }); p.on('pageerror', e => errs.push(e.message));
    if (block) { await p.setRequestInterception(true); p.on('request', r => /\/fig\/a\d/.test(r.url()) ? r.abort() : r.continue()); }
    await p.evaluateOnNewDocument(() => { localStorage.setItem('shediao-art', 'ai'); });
    await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    for (let i = 0; i < 40; i++) { await wait(150); if (block || await p.evaluate(() => SDX.evalIn('animReady("guo") && animReady("huang")'))) break; }
    return p;
  };
  const p = await open(false); const E = src => p.evaluate(s => SDX.evalIn(s), src);
  await test('a1 到了以后郭靖、黄蓉逐帧就绪', async () => { assert.strictEqual(await E('animReady("guo") && animReady("huang")'), true); });
  await p.evaluate(() => SDX.seg(1, 0)); await wait(200);
  const fr = (key, setup) => E(`(() => { const h = game.heroes['${key}']; const bak = JSON.stringify({ s: h.state, t: h.t, mk: h.moveKey, vy: h.vy, y: h.y }); const mv = h.move; ${setup}; const r = heroAnimFrame(h, '${key}', heroPoseOf(h)); const o = JSON.parse(bak); h.state = o.s; h.t = o.t; h.moveKey = o.mk; h.vy = o.vy; h.y = o.y; h.move = mv; return r; })()`);
  await test('跑步按距离出帧：一个步态周期走遍全部帧、顺序递增，起跑从 run_0 开始，脚不随时间乱跳', async () => {
    const r = await E(`(() => { const h = game.heroes.guo; const N = animSeqLen('guo', 'run'); const m0 = FIG_META['guo@run_0'], unit = FIG_BODY_H / m0.bodyH, cyc = m0.rc * unit * heroScale(h); animS = heroScale(h);
      R.time += 1; R.animD.guo = 500; const first = animRunFrame(h, 'guo', 'guo', 500).n; const seq = [];
      for (let k = 0; k < 4 * N; k++) { seq.push(+animRunFrame(h, 'guo', 'guo', 500 + k / (4 * N) * cyc * 0.9999).n.slice(4)); }
      R.time += 1; const again = animRunFrame(h, 'guo', 'guo', 777).n; R.time += 0.01; const hold = animRunFrame(h, 'guo', 'guo', 777).n;
      return { N, first, seq, again, hold, rc: m0.rc, b: FIG_META['guo@run_3'].b }; })()`);
    assert.ok(r.N >= 8, '跑步帧数 ' + r.N); assert.strictEqual(r.first, 'run_0'); assert.strictEqual(r.again, 'run_0'); assert.strictEqual(r.hold, 'run_0');
    assert.deepStrictEqual([...new Set(r.seq)], Array.from({ length: r.N }, (_, i) => i)); assert.ok(r.seq.every((v, i) => i === 0 || v >= r.seq[i - 1]), '帧序递增');
    assert.ok(r.rc > 100 && r.rc < 600 && r.b >= 0 && r.b <= 1);
  });
  await test('跑 ↔ 站切换有 0.08s 淡入淡出（上一帧垫底），其余切换不淡', async () => {
    const r = await E(`(() => { const h = game.heroes.guo; const c = mkCanvas(300, 300), g = c.getContext('2d'); const o = { ai: { id: 'guo', atk: 0, owner: h, dt: 0.016 }, t: 0 }; const out = [];
      const draw = st => { h.state = st; h.vx = st === 'run' ? 200 : 0; return drawAnimFigure(g, 150, 250, 1, 1, heroPoseOf(h), o, 0); };
      h.state = 'idle'; draw('idle'); R.time += 0.5; draw('idle'); R.time += 0.016; draw('run'); const f1 = animXf.get(h).from; R.time += 0.2; draw('run'); const f2 = animXf.get(h).from; h.state = 'idle'; return { f1, f2 }; })()`);
    assert.strictEqual(r.f1, 'idle_0'); assert.strictEqual(r.f2, null);
  });
  await test('出招帧与命中时机对齐：预备 → 命中时刻出手 → 收势（郭靖 g_l1 / 黄蓉 h_l4）', async () => {
    for (const [k, mk, c] of [['guo', 'g_l1', 'punch'], ['huang', 'h_l4', 'spin'], ['guo', 'g_hv', 'heavy']]) {
      const m = await E(`JSON.stringify(SD.MOVES.${mk})`).catch(() => null) || await p.evaluate(mk => JSON.stringify(SDX.game().constructor && null), mk);
      const hitT = await E(`(SD.MOVES || MOVES).${mk}.hits[0].t`), dur = await E(`(SD.MOVES || MOVES).${mk}.dur`);
      const at = t => fr(k, `h.state = 'attack'; h.moveKey = '${mk}'; h.move = (SD.MOVES || MOVES).${mk}; h.t = ${t}`);
      assert.strictEqual((await at(hitT * 0.4)).n, c + '_a', mk + ' 预备');
      assert.strictEqual((await at(hitT)).n, c + '_s', mk + ' 命中那一刻是出手帧');
      assert.strictEqual((await at(hitT + 0.05)).n, c + '_s', mk + ' 命中后仍出手');
      assert.strictEqual((await at(dur * 0.7)).n, c + '_f', mk + ' 收势');
    }
  });
  await test('多段（打狗棒 h_sk 六段）：每段命中在出手/收势间交替', async () => {
    const hits = await E('(SD.MOVES || MOVES).h_sk.hits.map(h => h.t)'); const ns = [];
    for (const t of hits) ns.push((await fr('huang', `h.state = 'attack'; h.moveKey = 'h_sk'; h.move = (SD.MOVES || MOVES).h_sk; h.t = ${t + 0.01}`)).n);
    assert.deepStrictEqual(ns, ['staff_s', 'staff_f', 'staff_s', 'staff_f', 'staff_s', 'staff_f']);
  });
  await test('跳（起/顶/落）、翻滚（扑/团身旋转/起身）、受击、倒地（飞出/躺/起身）', async () => {
    assert.strictEqual((await fr('guo', `h.state = 'jump'; h.vy = 600; h.y = 40`)).n, 'jump_0');
    assert.strictEqual((await fr('guo', `h.state = 'jump'; h.vy = 0; h.y = 120`)).n, 'jump_1');
    assert.strictEqual((await fr('guo', `h.state = 'jump'; h.vy = -600; h.y = 40`)).n, 'jump_2');
    const dd = await E('game.heroes.guo.def.dodge.dur');
    assert.strictEqual((await fr('guo', `h.state = 'dodge'; h.t = ${dd * 0.05}`)).n, 'dodge_0');
    const mid = await fr('guo', `h.state = 'dodge'; h.t = ${dd * 0.5}`); assert.strictEqual(mid.n, 'dodge_1'); assert.strictEqual(mid.rot, true, '团身帧沿用骨骼旋转');
    assert.strictEqual((await fr('guo', `h.state = 'dodge'; h.t = ${dd * 0.9}`)).n, 'dodge_2');
    assert.strictEqual((await fr('huang', `h.state = 'hurt'; h.t = 0.05`)).n, 'hurt_0');
    assert.strictEqual((await fr('huang', `h.state = 'down'; h.t = 0.05; h.y = 0`)).n, 'down_0');
    assert.strictEqual((await fr('huang', `h.state = 'down'; h.t = 0.4; h.y = 0`)).n, 'down_1');
    assert.strictEqual((await fr('huang', `h.state = 'down'; h.t = 0.7; h.y = 0`)).n, 'down_2');
  });
  const ef = (kind, setup) => E(`(() => { const e = game.mkEnemy('${kind}', game.hero().x + 120, 'R'); ${setup}; const id = enemyFigId(e); return animIndex(), Object.assign({ id, ready: animReady(id) }, enemyAnimFrame(e, id, enemyPoseOf(e))); })()`);
  await test('敌人选帧：杂兵 跑/预备/出手/受击/倒地；站着不动没有 idle 帧 → 用并腿的跑步帧站桩', async () => {
    for (let i = 0; i < 30 && !(await E('animReady("jinbing")')); i++) await wait(200);
    const atk = `e.atk = e.def.atks[0]`;
    assert.strictEqual((await ef('jinbing', `e.state = 'idle'; e.vx = 120; R.runPh[e.id] = 1`)).n.slice(0, 4), 'run_');
    { const n0 = (await ef('jinbing', `e.state = 'idle'; e.vx = 0`)).n; assert.ok(n0 === 'idle_0' || /^run_/.test(n0), '没有 idle 帧时用跑步里腿并得最拢的一帧站桩：' + n0); }
    assert.strictEqual((await ef('jinbing', `${atk}; e.state = 'windup'; e.wind = 0.5; e.t = 0.2`)).n, 'atk_a');
    assert.strictEqual((await ef('jinbing', `${atk}; e.state = 'active'; e.t = 0.01`)).n, 'atk_s');
    assert.strictEqual((await ef('jinbing', `e.state = 'hurt'; e.t = 0.05`)).n, 'hurt_0');
    assert.strictEqual((await ef('jinbing', `e.state = 'down'; e.stun = 0.6; e.t = 0.5`)).n, 'down_1');
  });
  await test('敌人选帧：首领 站姿/跳扑在空中/施放/倒地起身', async () => {
    const k = await E(`Object.keys(SD.ENEMIES || {}).find(k => (SD.ENEMIES[k].skin === 'chen'))`) || 'chenxuanfeng';
    for (let i = 0; i < 30 && !(await E('animReady("chen")')); i++) await wait(200);
    assert.strictEqual((await ef(k, `e.state = 'idle'; e.vx = 0`)).n, 'idle_0');
    assert.strictEqual((await ef(k, `e.atk = { type: 'leap', recover: 0.5 }; e.state = 'active'; e.landed = false; e.y = 60`)).n, 'jump_1');
    assert.strictEqual((await ef(k, `e.atk = { type: 'summon', recover: 0.5 }; e.state = 'active'; e.t = 0.1`)).n, 'cast_0');
    assert.strictEqual((await ef(k, `e.state = 'down'; e.stun = 0.6; e.t = 0.95`)).n, 'down_2');
  });
  await test('随朝向翻转：face = -1 时画面是 face = 1 的镜像（攻击中转身同样翻转）', async () => {
    const r = await E(`(() => { const h = game.heroes.guo; h.state = 'attack'; h.moveKey = 'g_l1'; h.move = (SD.MOVES || MOVES).g_l1; h.t = h.move.hits[0].t;
      const cx = f => { const c = mkCanvas(300, 300), g = c.getContext('2d'); const o = drawFigure(g, 150, 250, f, 1, heroPoseOf(h), STYLES.guo, { ai: { id: 'guo', atk: 1, owner: h, dt: 0.016 }, t: 0 });
        const d = g.getImageData(0, 0, 300, 300).data; let sx = 0, n = 0; for (let y = 0; y < 300; y++) for (let x = 0; x < 300; x++) { const a = d[(y * 300 + x) * 4 + 3]; if (a > 100) { sx += x; n++; } } return { m: sx / n - 150, n, anim: o.anim, hand: o.hand[0] }; };
      const a = cx(1), b = cx(-1); h.state = 'idle'; h.move = null; return { a, b }; })()`);
    assert.strictEqual(r.a.anim, 'punch_s'); assert.strictEqual(r.b.anim, 'punch_s');
    assert.ok(r.a.m > 3 && Math.abs(r.a.m + r.b.m) < 1.5, '质心左右对称 ' + JSON.stringify(r)); assert.ok(Math.abs(r.a.n - r.b.n) < r.a.n * 0.02);
  });
  await test('旧版画风不受影响：classic 下仍用代码绘制的小人', async () => {
    const r = await E(`(() => { setArtStyle('classic'); const h = game.heroes.guo; const c = mkCanvas(200, 200); const o = drawFigure(c.getContext('2d'), 100, 180, 1, 1, heroPoseOf(h), STYLES.guo, { ai: { id: 'guo', atk: 0, owner: h, dt: 0.016 }, t: 0 }); setArtStyle('ai'); return { ai: !!(o && o.ai), anim: (o && o.anim) || null }; })()`);
    assert.deepStrictEqual(r, { ai: false, anim: null });
  });
  await test('存档 shediao-v1 不被画风切换/分包加载/逐帧绘制改写', async () => {
    const v0 = await p.evaluate(() => localStorage.getItem('shediao-v1'));
    await E(`(() => { setArtStyle('classic'); setArtStyle('ai'); for (const k in FIG_CHUNKS) loadFigChunk(k); const h = game.heroes.huang; const c = mkCanvas(200, 200); for (const st of ['idle', 'run', 'jump', 'hurt']) { h.state = st; drawFigure(c.getContext('2d'), 100, 180, 1, 1, heroPoseOf(h), STYLES.huang, { ai: { id: 'huang', atk: 0, owner: h, dt: 0.016 }, t: 0 }); } h.state = 'idle'; })()`);
    await wait(1500);
    assert.strictEqual(await p.evaluate(() => localStorage.getItem('shediao-v1')), v0);
  });
  await p.close();
  const q = await open(true); const Q = src => q.evaluate(s => SDX.evalIn(s), src);
  await test('a 分包拉不到：回退两姿势精灵（不报错、不出现逐帧）', async () => {
    await wait(800); await q.evaluate(() => SDX.seg(1, 0)); await wait(300);
    const r = await Q(`(() => { const h = game.heroes.guo; const c = mkCanvas(200, 200); const o = drawFigure(c.getContext('2d'), 100, 180, 1, 1, heroPoseOf(h), STYLES.guo, { ai: { id: 'guo', atk: 0, owner: h, dt: 0.016 }, t: 0 }); return { ready: animReady('guo'), ai: !!(o && o.ai), anim: (o && o.anim) || null, st: figChunkState.a0 }; })()`);
    assert.deepStrictEqual(r, { ready: false, ai: true, anim: null, st: 'fail' });
  });
  await test('页面无报错', () => assert.deepStrictEqual(errs, []));
  await b.close(); srv.close();
  console.log(nFail ? `失败 ${nFail}` : '全部通过'); process.exit(nFail ? 1 : 0);
})();
