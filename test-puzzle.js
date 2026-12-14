// 回归：隐藏试炼·机关（先破机关，再见首领）
const SD = require('./engine.js');
const { test, assert } = require('./testlib.js');
const fs = require('fs'), path = require('path');
console.log('【隐藏试炼·机关：回归】');
function mk(id, seed, opts) { const t = SD.TRIALS.find(x => x.id === id); const g = new SD.Game(Object.assign({ chapter: t.ch, trial: id, diff: 'normal', seed: seed || 7, intro: false, skills: ['kanglong', 'dagou'] }, opts || {})); g.drain(); return g; }
function upd(g, sec) { for (let i = 0; i < Math.round(sec * 60); i++) g.update(1 / 60); }
function tough(g) { for (const k of ['guo', 'huang']) { g.heroes[k].maxHp = g.heroes[k].hp = 1e6; } }
function enter(g) { g.hero().x = 430; upd(g, 0.2); assert.ok(g.puzzle, '走到 420 触发机关'); }
function swing(g, i) { const n = g.puzzle.nodes[i], h = g.hero(); h.x = n.x - 40; h.face = 1; h.vx = 0; g.key('light', true); upd(g, 0.05); g.key('light', false); upd(g, 0.5); }
function stand(g, i) { const n = g.puzzle.nodes[i], h = g.hero(); h.x = n.x; h.vx = 0; upd(g, 0.65); h.x = n.x + 60; upd(g, 0.1); }
function act(g, i) { if (g.puzzle.type === 'step') stand(g, i); else swing(g, i); }
function waitPlay(g) { let n = 0; while (g.puzzle && g.puzzle.state === 'show' && n++ < 600) upd(g, 0.1); }
function solve(g) { waitPlay(g); const seq = g.puzzle.seq.slice(); for (const i of seq) { act(g, i); } }
function drain(g) { return g.drain(); }
function finish(g) { upd(g, 1.6); let n = 0; while (g.mode === 'dialog' && n++ < 6) g.resume(); }
const IDS = SD.TRIALS.map(t => t.id);

test('每个隐藏试炼都有机关，类型各不相同；首领都有入场动画条目', () => {
  assert.ok(IDS.length >= 3);
  const types = SD.TRIALS.map(t => t.puzzle && t.puzzle.type); assert.ok(types.every(Boolean), '都有 puzzle');
  assert.strictEqual(new Set(types).size, types.length, '类型互不相同');
  SD.TRIALS.forEach(t => assert.ok(SD.BOSS_INTRO[t.boss], t.id + ' 首领有入场条目'));
});

for (const id of IDS) {
  test(id + '：机关阶段没有首领；脚本解法能解开；解开后首领登场并播入场动画；然后正常战斗', () => {
    const g = mk(id); tough(g); enter(g);
    assert.ok(!g.boss && !g.enemies.some(e => e.boss), '机关阶段没有首领');
    assert.ok(g.puzzle.clue && g.puzzle.how && g.puzzle.nodes.length >= 5);
    upd(g, 3); assert.ok(!g.boss, '拖时间也不会出首领');
    solve(g); assert.strictEqual(g.puzzle.state, 'solved', '解开');
    assert.ok(!g.boss, '解开瞬间首领还没出');
    const ev = drain(g); assert.ok(ev.some(e => e.t === 'puzzle' && e.ev === 'solved' && e.id === id));
    finish(g);
    assert.ok(g.boss && !g.puzzle, '特效后首领登场'); assert.ok(g.puzzleSolved[id]);
    assert.ok(g.cine, '首领有入场动画'); upd(g, 3); assert.ok(!g.cine);
    g.killEnemy(g.boss, 1); upd(g, 3); { let n = 0; while (g.mode === 'dialog' && n++ < 8) { g.resume(); upd(g, 0.5); } } upd(g, 1); assert.ok(g.mode === 'clear', '首领可被击败，通关：' + g.mode);
    const evs = g.drain(); assert.ok(g.mode === 'clear' || evs.some(e => e.t === 'clear' || e.t === 'win' || e.t === 'trialclear') || g.bossDeadT >= 0 || g.mode !== 'play', '首领可被击败：' + g.mode);
  });
  test(id + '：做错一步只清零本步骤，不会卡死；杂兵惩罚有上限；错多了出提示；之后仍可解开', () => {
    const g = mk(id, 11); tough(g); enter(g); waitPlay(g);
    const pz = g.puzzle, seq = pz.seq.slice();
    act(g, seq[0]); assert.strictEqual(pz.step, 1, '第一步对');
    const wrong = pz.nodes.findIndex((n, i) => i !== seq[0] && i !== seq[1]);
    act(g, wrong); const evs = g.drain();
    assert.ok(evs.some(e => e.t === 'puzzle' && e.ev === 'bad'), '错误反馈事件');
    assert.strictEqual(pz.step, 0, '进度清零'); assert.ok(pz.nodes.every(n => !n.ok));
    assert.ok(g.aliveEnemies().length >= 1 && g.aliveEnemies().length <= 3, '惩罚杂兵 1~3 个');
    for (let k = 0; k < 4; k++) { waitPlay(g); act(g, wrong); }
    assert.ok(g.aliveEnemies().length <= 3, '杂兵上限 3');
    assert.ok(pz.fails >= 4 && pz.hintLv === 2, '错满 4 次直接亮答案'); assert.ok(pz.hint1 && pz.hint2.indexOf('答案') === 0);
    g.enemies.forEach(e => { e.dead = true; e.t = 9; }); g.enemies = [];
    solve(g); assert.strictEqual(pz.state, 'solved', '错了很多次之后仍能解开');
    finish(g); assert.ok(g.boss);
  });
  test(id + '：Boss 战里死亡重开不需要重解；机关阶段死亡则重来机关', () => {
    const g = mk(id, 3); tough(g); enter(g); solve(g); finish(g); upd(g, 3); assert.ok(g.boss);
    const h = g.hero(); g.heroes.guo.hp = 0; g.heroes.huang.hp = 0; h.hp = 0; g.mode = 'dead'; g.restart(false);
    assert.ok(g.puzzleSolved[id] && !g.puzzle && !g.boss);
    g.hero().x = 430; upd(g, 0.3);
    assert.ok(!g.puzzle, '不再出现机关'); let n = 0; while (g.mode === 'dialog' && n++ < 6) g.resume();
    assert.ok(g.boss, '直接是首领');
    const g2 = mk(id, 3); tough(g2); enter(g2); const nodes = g2.puzzle.nodes.length; g2.restart(false);
    assert.ok(!g2.puzzleSolved[id] && !g2.puzzle); g2.hero().x = 430; upd(g2, 0.3); assert.ok(g2.puzzle && g2.puzzle.nodes.length === nodes && !g2.boss, '没解开就重开 → 机关重新来');
  });
}

test('错步惩罚与进度：order 击中已对的酒坛不算错；step 路过卦位（不站定）不触发', () => {
  const g = mk('hongqigong', 5); tough(g); enter(g); const pz = g.puzzle; act(g, pz.seq[0]); act(g, pz.seq[0]); assert.strictEqual(pz.fails, 0); assert.strictEqual(pz.step, 1);
  const h = mk('hys_ng', 5); tough(h); enter(h); const hz = h.puzzle; h.key('right', true); const x0 = h.hero().x; for (let i = 0; i < 60; i++) { h.hero().x += 2; h.update(1 / 60); } h.key('right', false);
  assert.strictEqual(hz.fails, 0, '快速路过不算'); assert.strictEqual(hz.step, 0);
});

test('逆练铜钟：先演示一遍钟序，演示期间敲击无效，之后要倒着敲；敲顺序（正序）算错', () => {
  const g = mk('oyf_ni', 9); tough(g); enter(g); const pz = g.puzzle;
  assert.strictEqual(pz.state, 'show'); assert.deepStrictEqual(pz.seq, pz.song.slice().reverse());
  const lit = []; for (let i = 0; i < 80 && pz.state === 'show'; i++) { upd(g, 0.1); g.drain().forEach(e => { if (e.t === 'puzzle' && e.ev === 'note') lit.push(e.i); }); }
  assert.deepStrictEqual(lit, pz.song, '演示次序 = song'); assert.strictEqual(pz.state, 'play');
  act(g, pz.song[0]); assert.strictEqual(pz.fails, 1, '正着敲算错'); assert.strictEqual(pz.state, 'show', '错后重新演示');
});

test('存档：puzzles 字段迁移安全（旧档没有 → 不报错；有 → 过滤非法 id）；不动其他字段', () => {
  const d0 = SD.defaultSave(); const s = SD.parseSave(JSON.stringify(d0)); assert.ok(!s.puzzles || s.puzzles.length === 0);
  const o = Object.assign({}, d0, { puzzles: ['hongqigong', 'xx', 'hongqigong'], trials: ['hongqigong'] }); const p = SD.parseSave(JSON.stringify(o));
  assert.deepStrictEqual(p.puzzles, ['hongqigong']); assert.deepStrictEqual(p.trials, ['hongqigong']);
  const tpl = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8'); assert.ok(/save\.puzzles/.test(tpl), 'template 记录 save.puzzles');
});
