// 回归：首领入场过场
const SD = require('./engine.js');
const { test, assert } = require('./testlib.js');
const fs = require('fs'), path = require('path');
console.log('【首领入场动画：回归】');
function mk(ch) { const g = new SD.Game({ chapter: ch, diff: 'normal', seed: 5, intro: false, skills: ['kanglong', 'dagou'] }); g.drain(); return g; }
function bossSeg(ch, kind) { return SD.CHAPTERS[ch - 1].segs.findIndex(s => (s.boss || s.elite) === kind || (s.with || []).includes(kind)); }
function spawn(g, ch, kind) { const i = bossSeg(ch, kind); g.segIdx = i; g.triggerSeg(SD.CHAPTERS[ch - 1].segs[i]); let n = 0; while (g.mode === 'dialog' && n++ < 5) g.resume(); return g.drain(); }
function upd(g, sec) { for (let i = 0; i < Math.round(sec * 60); i++) g.update(1 / 60); }

test('重要首领第一次登场触发约 2 秒过场，带称号/名字/小字；小角色精英不触发', () => {
  for (const [ch, k] of [[1, 'meichaofeng'], [1, 'chenxuanfeng'], [5, 'ouyangfeng'], [3, 'huangyaoshi'], [5, 'mei2'], [4, 'qiuqianren']]) {
    const g = mk(ch); const ev = spawn(g, ch, k);
    assert.ok(g.cine, k + ' 应有过场'); assert.ok(!g.cine.flash); assert.ok(g.cine.dur >= 2 && g.cine.dur <= 2.5, 'dur ' + g.cine.dur);
    assert.ok(g.cine.info.epi && g.cine.info.name && g.cine.info.sub);
    assert.ok(ev.some(e => e.t === 'boss' && e.cine), 'boss 事件标记 cine');
  }
  const g = mk(1); spawn(g, 1, 'mazeitou'); assert.ok(!g.cine, '马贼头领不该有过场');
});

test('过场期间：战斗暂停，主角/敌人不动、不受伤，内力与绝招冷却不变；结束后恢复', () => {
  const g = mk(1); spawn(g, 1, 'meichaofeng'); assert.ok(g.cine);
  const h = g.hero(); h.skillCd = 5; g.qi = 77; const hp = h.hp, bhp = g.boss.hp, bx = g.boss.x, hx = h.x;
  g.key('right', true); g.key('skill', true);
  upd(g, 1.5);
  assert.ok(g.cine, '1.5 秒时仍在过场');
  assert.strictEqual(h.hp, hp); assert.strictEqual(g.boss.hp, bhp); assert.strictEqual(g.boss.x, bx); assert.strictEqual(h.x, hx);
  assert.strictEqual(h.skillCd, 5, '冷却不走'); assert.strictEqual(g.qi, 77, '内力不变');
  upd(g, 1.0); assert.ok(!g.cine, '约 2.2 秒后过场结束');
  assert.ok(!g.buf.skill && !g.held.skill && !g.held.right, '过场中按下的键被清掉，不会结束时误放绝招');
  const t0 = g.time; upd(g, 0.5); assert.ok(g.time > t0, '结束后战斗继续');
});

test('跳过：任意键/点击调用 skipCine 立即结束，且清掉输入', () => {
  const g = mk(5); spawn(g, 5, 'ouyangfeng'); assert.ok(g.cine);
  g.key('skill', true); g.skipCine(); assert.ok(!g.cine); assert.ok(!g.buf.skill);
  const tpl = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
  assert.ok(/if \(game && game\.cine && ui\.mode === 'play'\) \{ if \(!ev\.repeat\) game\.skipCine\(\); return; \}/.test(tpl), '键盘任意键跳过');
  assert.ok(/pointerdown', ev => \{ if \(game && game\.cine && ui\.mode === 'play'\)/.test(tpl), '点击/触摸跳过');
});

test('同一次出发只播一次完整过场；死亡重来后再遇只闪 0.5 秒名字', () => {
  const g = mk(1); spawn(g, 1, 'meichaofeng'); assert.ok(g.cine && !g.cine.flash);
  g.skipCine();
  g.restart(false); g.drain();
  spawn(g, 1, 'meichaofeng'); assert.ok(g.cine && g.cine.flash, '重来后再遇是闪现'); assert.ok(g.cine.dur <= 0.6);
  const g2 = mk(1); spawn(g2, 1, 'meichaofeng'); assert.ok(g2.cine && !g2.cine.flash, '新的一次出发重新播完整过场');
});
