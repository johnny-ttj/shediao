// 重新开始 / 章节重打 / 二周目 / 隐藏试炼 / 新增首领
const SD = require('./engine.js');
const B = require('./bot.js');
const { test, assert } = require('./testlib.js');
console.log('【重新开始、二周目与新首领】');
function mockStore(init) { const m = new Map(Object.entries(init || {})); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), keys: () => Array.from(m.keys()).sort(), m }; }
const NEW_BOSSES = ['houtonghai', 'penglianhu', 'zhoubotong', 'quanzhen', 'hongqigong', 'oyf_ni'];
const segFoes = sg => [].concat(sg.boss || [], sg.elite || [], sg.with || [], sg.relay ? sg.relay.flat() : []);

test('重新开始：只清除 shediao-v1，不碰同域其他游戏的存档', () => {
  const st = mockStore({ 'shediao-v1': JSON.stringify(Object.assign(SD.defaultSave(), { lv: 12, xp: 900, cleared: [1, 2] })), 'daming-save': 'x', 'farmer-one': 'y', 'shediao-v1-bak': 'z' });
  const s = SD.clearSave(st);
  assert.deepStrictEqual(st.keys(), ['daming-save', 'farmer-one', 'shediao-v1-bak']);
  assert.strictEqual(s.lv, 1); assert.strictEqual(s.xp, 0); assert.deepStrictEqual(s.cleared, []);
  assert.strictEqual(SD.loadSave(st).lv, 1);
});
test('二周目：保留境界、天赋、心法；清空章节进度；敌人更肉更痛、修为更多', () => {
  let s = Object.assign(SD.defaultSave(), { lv: 15, xp: 300, cleared: [1, 2, 3, 4, 5], ending: true, manuals: ['baigu', 'hama'], equip: ['hama'], cur: { ch: 5, cp: 2 } });
  SD.learn(s, 'g_zhangli');
  const n = SD.startNewGamePlus(s);
  assert.strictEqual(n.ng, 1); assert.strictEqual(n.lv, 15); assert.strictEqual(n.xp, 300); assert.deepStrictEqual(n.cleared, []); assert.ok(!n.ending); assert.strictEqual(n.cur, null);
  assert.strictEqual(n.talents.g_zhangli, 1); assert.deepStrictEqual(n.manuals, ['baigu', 'hama']); assert.deepStrictEqual(n.equip, ['hama']);
  const g0 = new SD.Game({ chapter: 1, diff: 'normal', seed: 1, intro: false }), g1 = new SD.Game({ chapter: 1, diff: 'normal', seed: 1, intro: false, ng: 1 });
  const e0 = g0.mkEnemy('meichaofeng', 500, 'R'), e1 = g1.mkEnemy('meichaofeng', 500, 'R');
  assert.ok(e1.maxHp > e0.maxHp * 1.5, e0.maxHp + ' ' + e1.maxHp);
  assert.ok(SD.xpReward(SD.ENEMIES.meichaofeng, 1, 'normal', { ng: 1 }) > SD.xpReward(SD.ENEMIES.meichaofeng, 1, 'normal', {}));
  assert.strictEqual(SD.parseSave(JSON.stringify(n)).ng, 1);
});
test('章节重打：已通关章节可重打刷修为，首领修为减半但仍有', () => {
  const full = SD.xpReward(SD.ENEMIES.meichaofeng, 1, 'normal', {}), again = SD.xpReward(SD.ENEMIES.meichaofeng, 1, 'normal', { cleared: true });
  assert.ok(again > 0 && again < full);
  const g = new SD.Game({ chapter: 1, diff: 'normal', seed: 5, intro: false, cleared: true }); g.drain();
  const e = g.mkEnemy('meichaofeng', g.hero().x + 50, 'R'); g.enemies.push(e); g.killEnemy(e); const ev = g.drain();
  const xp = ev.find(x => x.t === 'xp'); assert.ok(xp && xp.amt === again, JSON.stringify(xp));
});
test('隐藏试炼：解锁条件正确，能开打并在击败后发出 clear(trial)', () => {
  const s = SD.defaultSave();
  assert.ok(!SD.TRIALS.some(t => t.id === 'shuangsha'), '双煞已并入第五回主线');
  assert.ok(!SD.trialUnlocked(s, 'hongqigong')); s.ending = true; assert.ok(SD.trialUnlocked(s, 'hongqigong'));
  assert.ok(!SD.trialUnlocked(s, 'oyf_ni')); s.trials = ['hongqigong']; assert.ok(SD.trialUnlocked(s, 'oyf_ni'));
  assert.ok(SD.trialUnlocked(Object.assign(SD.defaultSave(), { ng: 1 }), 'oyf_ni'));
  SD.TRIALS.forEach(t => {
    const g = new SD.Game({ chapter: t.ch, diff: 'easy', seed: 9, intro: false, trial: t.id }); g.drain();
    g.hero().x = 422; g.step(); assert.ok(g.puzzle && !g.boss, t.id + ' 先有机关'); { let k = 0; while (g.puzzle.state === 'show' && k++ < 900) g.step(); g.puzzle.seq.slice().forEach(i => { g.puzzle.cd = 0; g.puzzleNode(i); }); } // 先破机关
    for (let i = 0; i < 600 && !g.enemies.some(e => e.boss); i++) { g.step(); if (g.mode === 'dialog') g.resume(); }
    const boss = g.boss; assert.ok(boss && boss.def === SD.ENEMIES[t.boss], t.id + ' boss ' + (boss && boss.def.name));
    if (t.duo) assert.ok(g.enemies.some(e => e.def === SD.ENEMIES[t.duo]), 'duo partner');
    g.enemies.filter(e => !e.dead).forEach(e => g.killEnemy(e)); let clr = null;
    for (let i = 0; i < 600 && !clr; i++) { g.step(); for (const ev of g.drain()) if (ev.t === 'clear') clr = ev; if (g.mode === 'dialog') g.resume(); }
    assert.ok(clr && clr.trial === t.id, t.id + ' clear ' + JSON.stringify(clr));
  });
});
test('双煞联手（第五回主线）：前后夹击，主首领倒下后另一位接过首领身份，全部倒下才算过关', () => {
  const segs = SD.CHAPTERS[4].segs, i = segs.findIndex(sg => sg.elite === 'mei2');
  const g = new SD.Game({ chapter: 5, diff: 'easy', seed: 9, intro: false }); g.drain(); g.segIdx = i; g.hero().x = segs[i].at;
  for (let k = 0; k < 600 && g.enemies.filter(e => !e.dead).length < 2; k++) { g.step(); if (g.mode === 'dialog') g.resume(); }
  const mei = g.enemies.find(e => e.kind === 'mei2'), chen = g.enemies.find(e => e.kind === 'chen2');
  assert.ok(mei && chen); assert.ok(Math.sign(mei.x - g.hero().x) !== Math.sign(chen.x - g.hero().x), '前后夹击');
  assert.ok(SD.ENEMIES.mei2.skin !== SD.ENEMIES.meichaofeng.skin && SD.ENEMIES.chen2.skin !== SD.ENEMIES.chenxuanfeng.skin, '双煞复仇有自己的外观');
  g.killEnemy(mei); g.step(); assert.ok(g.boss === chen, 'partner becomes boss'); assert.ok(g.arena, 'arena still locked');
  g.killEnemy(chen); for (let k = 0; k < 300 && g.arena; k++) { g.step(); if (g.mode === 'dialog') g.resume(); } assert.ok(!g.arena, 'arena opens');
});
test('新增首领 6 位：专属外观、立绘、≥3 招、掉落心法，并出现在关卡或试炼里', () => {
  const inLevels = new Set(); SD.CHAPTERS.forEach(c => c.segs.forEach(sg => segFoes(sg).forEach(k => inLevels.add(k))));
  const fs = require('fs');
  NEW_BOSSES.forEach(k => {
    const d = SD.ENEMIES[k]; assert.ok(d, k); assert.ok(d.boss || d.elite, k + ' boss/elite');
    const atks = new Set(); (d.phases || [{ atks: d.atks }]).forEach(p => (p.atks || []).forEach(a => atks.add(a.name))); assert.ok(atks.size >= 3, k + ' moves ' + atks.size);
    assert.ok(d.title || d.sub || d.card, k + ' card subtitle');
    assert.ok(fs.existsSync(__dirname + '/art/web/' + d.skin + '.webp'), k + ' portrait ' + d.skin);
    assert.ok(SD.MANUAL_OF[k] && SD.MANUALS[SD.MANUAL_OF[k]], k + ' manual');
    const where = inLevels.has(k) || SD.TRIALS.some(t => t.boss === k);
    assert.ok(where, k + ' appears');
  });
  const skins = new Set(NEW_BOSSES.map(k => SD.ENEMIES[k].skin)); assert.strictEqual(skins.size, NEW_BOSSES.length);
});
test('侯通海、彭连虎都在第二回拦路（侯通海从第一回移到第二回开头）', () => {
  const has = (ch, k) => SD.CHAPTERS[ch - 1].segs.some(sg => segFoes(sg).includes(k));
  assert.ok(!has(1, 'houtonghai')); assert.ok(has(2, 'houtonghai')); assert.ok(has(2, 'penglianhu'));
  assert.strictEqual(SD.CHAPTERS[1].segs.find(sg => sg.elite || sg.boss).elite, 'houtonghai');
});
