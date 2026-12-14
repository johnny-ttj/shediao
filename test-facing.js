// 攻击中转向：出招瞬间按住的方向、前摇、连招衔接、预输入、蓄力、空中、绝招/弹指弹道方向；判定/收招期间不转身
const SD = require('./engine.js');
const { test, assert } = require('./testlib.js');
console.log('【攻击中转向】');
const DT = SD.DT;
function fresh(hero) {
  const g = new SD.Game({ chapter: 1, diff: 'normal', seed: 5, intro: false, skills: ['kanglong', 'dagou', 'feilong', 'shuanglong'] });
  g.drain(); g.mode = 'play';
  if (hero) g.activeKey = hero;
  const h = g.hero(); h.x = 400; h.face = 1; h.state = 'idle'; h.y = 0; h.vx = 0;
  g.enemies.length = 0; g.lockArena(400, 1400);
  return g;
}
function step(g, n) { for (let i = 0; i < (n || 1); i++) { if (g.mode === 'dialog') g.resume(); g.step(); } }
function tap(g, a) { g.key(a, true); g.key(a, false); }
function hold(g, dir) { g.key('left', dir < 0); g.key('right', dir > 0); }
function untilActive(g) { // 推进到本招第一下判定/弹道出现的那一帧之前
  const h = g.hero(); let n = 0;
  while (h.state === 'attack' && h.t + DT < g.moveStartupEnd(h.move) && n < 120) { step(g); n++; }
}

test('出招瞬间：面朝右，按住左再按轻击 → 判定出现前已转身向左，前冲也向左', () => {
  const g = fresh(); const h = g.hero();
  hold(g, -1); tap(g, 'light'); step(g);
  assert.strictEqual(h.moveKey, 'g_l1'); assert.strictEqual(h.face, -1);
  untilActive(g); assert.strictEqual(h.face, -1); assert.ok(h.vx <= 0, 'vx ' + h.vx);
});

test('出招瞬间：方向键先按后松（点一下，0.1 秒内出招）仍按那个方向转身', () => {
  const g = fresh(); const h = g.hero();
  h.face = 1;
  hold(g, -1); step(g, 1); hold(g, 0); step(g, 3);   // 方向只点一下就松
  h.face = 1;                                         // 假装还面朝右
  tap(g, 'light'); step(g);
  assert.strictEqual(h.face, -1);
});

test('预输入：出招收招中先按住反方向并按轻击，随后松开方向，下一段仍朝那个方向', () => {
  const g = fresh(); const h = g.hero();
  tap(g, 'light'); step(g); untilActive(g); step(g, 3);
  hold(g, -1); tap(g, 'light'); step(g, 1); hold(g, 0);
  let n = 0; while (h.moveKey === 'g_l1' && h.state === 'attack' && n < 60) { step(g); n++; }
  assert.strictEqual(h.moveKey, 'g_l2'); assert.strictEqual(h.face, -1);
});

test('前摇中转身：先出招，前摇里按反方向 → 判定前转身；前冲方向跟着翻', () => {
  const g = fresh(); const h = g.hero();
  tap(g, 'light'); step(g); assert.strictEqual(h.face, 1);
  hold(g, -1); step(g, 2);
  assert.strictEqual(h.face, -1); assert.ok(h.vx < 0, 'vx ' + h.vx);
});

test('判定期间不转身：判定出现后再按反方向，朝向不变', () => {
  const g = fresh(); const h = g.hero();
  tap(g, 'light'); step(g); untilActive(g); step(g);
  assert.ok(h.t >= g.moveStartupEnd(h.move) - 1e-9);
  hold(g, -1); step(g, 2);
  assert.strictEqual(h.face, 1);
});

test('前摇里只转一次：前摇中左右来回按，不会每帧来回抖', () => {
  const g = fresh(); const h = g.hero();
  tap(g, 'light'); step(g);
  let flips = 0, prev = h.face;
  for (let i = 0; i < 4; i++) { hold(g, i % 2 ? 1 : -1); step(g); if (h.face !== prev) flips++; prev = h.face; if (h.t >= g.moveStartupEnd(h.move)) break; }
  assert.ok(flips <= 1, 'flips ' + flips);
});

test('连招：第一段打完、衔接窗口里按住反方向，第二段朝反方向打出', () => {
  const g = fresh(); const h = g.hero();
  tap(g, 'light'); step(g);
  // 等到可衔接
  let n = 0; while (!(h.state === 'attack' && h.t >= h.move.cancel) && n < 60) { step(g); n++; }
  hold(g, -1); tap(g, 'light'); step(g, 2);
  assert.strictEqual(h.moveKey, 'g_l2'); assert.strictEqual(h.face, -1);
});

test('预输入的下一段：在判定期间提前按轻击并按住反方向，下一段转身', () => {
  const g = fresh(); const h = g.hero();
  tap(g, 'light'); step(g); untilActive(g); step(g);
  hold(g, -1); tap(g, 'light');
  let n = 0; while (h.moveKey === 'g_l1' && h.state === 'attack' && n < 60) { step(g); n++; }
  assert.strictEqual(h.moveKey, 'g_l2'); assert.strictEqual(h.face, -1);
});

test('重击：前摇里可转身，判定后不可', () => {
  const g = fresh(); const h = g.hero();
  g.key('heavy', true); step(g); assert.strictEqual(h.state, 'charge');
  // 蓄力（按住重击不放）
  hold(g, -1); step(g, 3); assert.strictEqual(h.face, -1, '蓄力时可转身');
  hold(g, 1); step(g, 3); assert.strictEqual(h.face, 1, '蓄力时再转回来');
  g.key('heavy', false); step(g);
  assert.strictEqual(h.moveKey, 'g_hv');
  hold(g, -1); step(g, 2); assert.strictEqual(h.face, -1, '重击前摇转身');
  untilActive(g); step(g); hold(g, 1); step(g, 2); assert.strictEqual(h.face, -1, '重击判定后锁定');
});

test('亢龙有悔：前摇（龙形气劲发出前）可转身，气劲朝新方向飞', () => {
  const g = fresh(); const h = g.hero(); g.qi = g.qiMax;
  tap(g, 'skill'); step(g); assert.strictEqual(h.moveKey, 'g_sk'); assert.strictEqual(h.face, 1);
  hold(g, -1); step(g, 5); assert.strictEqual(h.face, -1);
  let n = 0; while (!g.projs.some(p => p.kind === 'dragon') && n < 60) { step(g); n++; }
  const d = g.projs.find(p => p.kind === 'dragon'); assert.ok(d); assert.ok(d.vx < 0, 'dragon vx ' + d.vx); assert.ok(d.x < h.x);
  hold(g, 1); step(g, 2); assert.strictEqual(h.face, -1, '气劲发出后锁定');
});

test('弹指神通（黄蓉重击）：前摇可转身，弹丸朝新方向', () => {
  const g = fresh('huang'); const h = g.hero();
  tap(g, 'heavy'); step(g); assert.strictEqual(h.moveKey, 'h_hv');
  hold(g, -1); step(g, 3); assert.strictEqual(h.face, -1);
  let n = 0; while (!g.projs.some(p => p.kind === 'pellet') && n < 60) { step(g); n++; }
  const p = g.projs.find(p => p.kind === 'pellet'); assert.ok(p); assert.ok(p.vx < 0);
});

test('空中攻击：跳跃中出招，前摇里按反方向转身', () => {
  for (const hero of ['guo', 'huang']) {
    const g = fresh(hero); const h = g.hero();
    tap(g, 'jump'); step(g, 8); assert.ok(h.y > 0);
    tap(g, 'light'); step(g); assert.strictEqual(h.moveKey, hero === 'guo' ? 'g_air' : 'h_air');
    hold(g, -1); step(g, 2); assert.strictEqual(h.face, -1, hero);
  }
});

test('判定框跟着新朝向：转身向左后，左边的敌人被打中、右边的不中', () => {
  const g = fresh(); const h = g.hero();
  const L = g.mkEnemy('jinbing', h.x - 50, 'R'), Rr = g.mkEnemy('jinbing', h.x + 50, 'L');
  L.state = 'idle'; Rr.state = 'idle'; g.enemies.push(L, Rr);
  const lhp = L.hp, rhp = Rr.hp;
  hold(g, -1); tap(g, 'light'); step(g, 20);
  assert.ok(L.hp < lhp, 'left hit'); assert.strictEqual(Rr.hp, rhp, 'right untouched');
});

test('手机摇杆与键盘同一路径：摇杆只调用 key(left/right)，效果一致', () => {
  // 摇杆代码：game.key('left', dx < -14); game.key('right', dx > 14)（template.html）
  const fs = require('fs'); const tpl = fs.readFileSync(__dirname + '/template.html', 'utf8');
  assert.ok(/game\.key\('left', dx < -14\); game\.key\('right', dx > 14\)/.test(tpl));
});

test('存档键不变：仍是 shediao-v1', () => { assert.strictEqual(SD.SAVE_KEY, 'shediao-v1'); });
