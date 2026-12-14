// 回归：境界 10 级后「亢龙有悔」内力满却放不出（预输入太短：重击/蓄力/顿帧里按键被吞）
const fs = require('fs'), path = require('path');
const SD = require('./engine.js');
const { test, assert } = require('./testlib.js');
console.log('【亢龙有悔放不出：回归】');
const PROG = { lv: 10, talents: { g_qihai: 2, g_mianchang: 2, g_shengqi: 1, g_zhangli: 3, g_zhanye: 1 }, equip: ['xianglong', 'dashouyin', 'jiuyin_c'], manuals: ['xianglong', 'dashouyin', 'jiuyin_c'] };
const SK = ['kanglong', 'dagou', 'feilong', 'shuanglong'];
function fresh(ch, extra) { const g = new SD.Game(Object.assign({ chapter: ch, diff: 'normal', seed: 5, intro: false, prog: PROG, skills: SK }, extra || {})); g.drain(); g.heroes.guo.hp = g.heroes.guo.maxHp; return g; }
function run(g, n) { const ev = []; for (let i = 0; i < n; i++) { if (g.mode === 'dialog') g.resume(); g.step(); ev.push(...g.drain()); } return ev; }
const casts = ev => ev.filter(e => e.t === 'skill').length;

test('10 级存档（双龙取水 + 3 格心法 + 天赋）：内力满，各回按绝招都能放出并扣内力', () => {
  for (let ch = 1; ch <= 5; ch++) {
    const g = fresh(ch); run(g, 10); g.qi = g.qiMax; const q0 = g.qi, cost = g.skillCost(g.hero());
    assert.ok(Number.isFinite(cost) && cost >= 15 && cost <= 50 && Number.isFinite(g.qiMax));
    g.key('skill', true); g.key('skill', false);
    assert.strictEqual(casts(run(g, 3)), 1, '第' + ch + '回'); assert.strictEqual(g.hero().moveKey, 'g_sk'); assert.strictEqual(Math.round(q0 - g.qi), cost);
  }
});

test('重击收招期间（旧版预输入 0.2 秒会被吞）按绝招，收招后照样放出', () => {
  for (const hk of ['g_hv', 'g_hv2', 'g_l3', 'g_land']) {
    const g = fresh(1); run(g, 5); g.qi = g.qiMax; g.startMove(g.hero(), hk);
    g.key('skill', true); g.key('skill', false);   // 出招瞬间就按（最苛刻）
    assert.strictEqual(casts(run(g, 50)), 1, hk);
  }
});

test('蓄力降龙掌时按绝招：打断蓄力直接放亢龙有悔', () => {
  const g = fresh(1); run(g, 5); g.qi = g.qiMax;
  g.key('heavy', true); run(g, 20); assert.strictEqual(g.hero().state, 'charge');
  g.key('skill', true); g.key('skill', false); const ev = run(g, 3);
  assert.strictEqual(casts(ev), 1); assert.strictEqual(g.hero().moveKey, 'g_sk');
});

test('顿帧（命中停顿）不吞掉绝招按键', () => {
  const g = fresh(1); run(g, 5); g.qi = g.qiMax; g.startMove(g.hero(), 'g_hv');
  g.hitstop = 14; g.key('skill', true); g.key('skill', false);
  assert.strictEqual(casts(run(g, 14 + 60)), 1);
});

test('正在放绝招时再按不会连放第二次（不白耗内力）', () => {
  const g = fresh(1); run(g, 5); g.qi = g.qiMax; g.key('skill', true); g.key('skill', false); run(g, 3);
  const q = g.qi; g.key('skill', true); g.key('skill', false); const ev = run(g, 80);
  assert.strictEqual(casts(ev), 0); assert.ok(g.qi >= q - 1e-6);
});

test('内力不足时仍然提示「内力不足」，不乱放', () => {
  const g = fresh(1); run(g, 5); g.qi = 5; g.key('skill', true); g.key('skill', false); const ev = run(g, 5);
  assert.strictEqual(casts(ev), 0); assert.ok(ev.some(e => e.t === 'deny' && e.why === 'qi'));
});

test('收招太久、预输入过期时给「招式未收」提示（不再毫无反应）', () => {
  const g = fresh(1); run(g, 5); g.qi = g.qiMax; const h = g.hero(); h.state = 'hurt'; h.t = 0; h.stunT = 2; h.move = null;
  g.key('skill', true); g.key('skill', false); const ev = run(g, 40);
  assert.ok(ev.some(e => e.t === 'deny' && e.why === 'busy'));
});

test('模板：键盘/触屏的「新按下」会先清掉残留的按住状态，不会因漏掉松开事件而卡死', () => {
  const tpl = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
  assert.ok(/if \(game\.held\[KEYMAP\[code\]\]\) game\.key\(KEYMAP\[code\], false\)/.test(tpl));
  assert.ok(/if \(game\.held\[a\]\) game\.key\(a, false\)/.test(tpl));
  const g = fresh(1); run(g, 5); g.qi = g.qiMax; g.held.skill = true; // 模拟卡住
  g.key('skill', false); g.key('skill', true); g.key('skill', false);
  assert.strictEqual(casts(run(g, 3)), 1);
});

test('旧存档迁移不送资源：10 级存档读出后修为/心法不变', () => {
  const s = SD.parseSave(JSON.stringify(Object.assign(SD.defaultSave(), { lv: 10, xp: 33, skills: SK, manuals: PROG.manuals, equip: PROG.equip, talents: PROG.talents, cleared: [1, 2], maxCh: 3 })));
  assert.strictEqual(s.xp, 33); assert.deepStrictEqual(s.equip, PROG.equip); assert.ok(s.skills.includes('shuanglong'));
});

test('龙战于野：按绝招后金龙真的飞出去（曾经一出生就被当成落地弹道删掉），且更大；不点时金龙尺寸不变', () => {
  for (const tal of [{}, { g_zhangli: 3, g_zhanye: 1 }]) {
    const g = new SD.Game({ chapter: 1, diff: 'normal', seed: 5, intro: false, prog: { lv: 10, talents: tal, equip: [], manuals: [] }, skills: SK }); g.drain(); run(g, 30);
    g.qi = g.qiMax; g.key('skill', true); g.key('skill', false);
    let d = null, frames = 0; for (let i = 0; i < 90; i++) { if (g.mode === 'dialog') g.resume(); g.step(); const p = g.projs.find(p => p.kind === 'dragon'); if (p) { frames++; d = d || { w: p.w, h: p.h, y: p.y }; } }
    assert.ok(frames > 30, '金龙存在的帧数 ' + frames + ' ' + JSON.stringify(tal));
    assert.ok(d.y >= -10, '金龙底边不能在地下 ' + d.y);
    const k = tal.g_zhanye ? 1.35 : 1; assert.ok(Math.abs(d.w - 130 * k) < 0.5 && Math.abs(d.h - 92 * k) < 0.5, '金龙尺寸 ' + JSON.stringify(d));
  }
});

test('绝招放不出的提示停留约 2.5 秒且有底衬', () => {
  const tpl = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
  assert.ok(/case 'deny': if \(game\) \{ const h = game\.hero\(\); denyText\(/.test(tpl));
  assert.ok(/life: 2\.5, type: 'text', deny: true/.test(tpl));
  assert.ok(/ctx\.globalAlpha = p\.deny \? Math\.min\(1, \(p\.life - p\.t\) \/ 0\.5\) : 1 - k;/.test(tpl));
});

test('金龙（亢龙有悔）命中敌人不回内力：一群敌人也不回', () => {
  const g = new SD.Game({ chapter: 1, diff: 'normal', seed: 5, intro: false, skills: ['kanglong'] }); g.drain(); run(g, 30);
  g.enemies.length = 0; for (let k = 0; k < 5; k++) { const e = g.mkEnemy('jinbing', g.hero().x + 80 + k * 55, 'R'); e.state = 'idle'; g.enemies.push(e); }
  g.qi = g.qiMax; const c = g.skillCost(g.hero()); g.key('skill', true); g.key('skill', false);
  for (let i = 0; i < 130; i++) { for (const e of g.enemies) e.hp = e.maxHp = 1e6; if (g.mode === 'dialog') g.resume(); g.step(); }
  assert.ok(g.qi - (g.qiMax - c) < 8, '放出后内力 ' + Math.round(g.qi) + '，扣费后应为 ' + (g.qiMax - c));
});

test('绝招不能连放：内力一直是满的、不停按绝招，郭靖/黄蓉 20 秒内最多放 3 次（冷却 8 秒）；金龙命中不再回内力', () => {
  for (const hero of ['guo', 'huang']) {
    const g = new SD.Game({ chapter: 3, diff: 'normal', seed: 5, intro: false, skills: ['kanglong', 'dagou', 'shuanglong'] }); g.drain(); run(g, 30);
    g.activeKey = hero; g.enemies.length = 0;
    const e = g.mkEnemy('jinbing', g.hero().x + 90, 'R'); e.state = 'idle'; g.enemies.push(e);
    let casts = 0;
    for (let i = 0; i < 60 * 20; i++) { e.hp = e.maxHp = 1e6; g.qi = g.qiMax; if (i % 6 === 0) { g.key('skill', true); g.key('skill', false); } if (g.mode === 'dialog') g.resume(); g.step(); casts += g.drain().filter(x => x.t === 'skill').length; }
    assert.ok(casts >= 2 && casts <= 3, hero + ' 20 秒放出 ' + casts + ' 次');
  }
});
