const SD = require('./engine.js');
const { test, assert } = require('./testlib.js');
console.log('【核心规则】');
function fresh(o) { const g = new SD.Game(Object.assign({ chapter: 1, diff: 'easy', seed: 3, intro: false }, o || {})); g.drain(); return g; }
function run(g, sec) { for (let i = 0; i < sec * 60; i++) g.step(); }
function tap(g, a) { g.key(a, true); g.step(); g.key(a, false); }
function dummy(g, kind, dx) { g.lockArena(g.hero().x); const e = g.mkEnemy(kind || 'jinbing', g.hero().x + (dx == null ? 40 : dx), 'R'); e.state = 'idle'; e.cd = 99; g.enemies.push(e); return e; }

test('数据完整：每章有剧情、检查点在首领前、敌人与人物都存在', () => {
  assert.strictEqual(SD.CHAPTERS.length, 5);
  SD.CHAPTERS.forEach(ch => {
    assert.ok(ch.intro.length && ch.outro.length && ch.couplet.length === 2, ch.title);
    const bi = ch.segs.findIndex(s => s.boss); assert.ok(bi > 0, ch.title + ' 无首领');
    assert.ok(ch.segs[bi - 1].cp, ch.title + ' 首领前应有检查点');
    let last = 0; ch.segs.forEach(s => { assert.ok(s.at > last); last = s.at; if (s.wave) s.wave.forEach(g => g.forEach(([k]) => assert.ok(SD.ENEMIES[k], k))); if (s.boss) assert.ok(SD.ENEMIES[s.boss].boss); if (s.elite) assert.ok(SD.ENEMIES[s.elite].elite || SD.ENEMIES[s.elite].boss); });
    [].concat(ch.intro, ch.outro, ...ch.segs.map(s => s.pre || [])).forEach(([sp, txt]) => { assert.ok(SD.SPEAKERS[sp], sp); assert.ok(txt.length > 0 && txt.length < 60, txt); });
    if (ch.unlock) assert.ok(SD.SKILLS[ch.unlock]);
  });
  Object.values(SD.ENEMIES).forEach(d => (d.phases ? d.phases.flatMap(p => p.atks) : d.atks).forEach(a => { if (a.proj) assert.ok(SD.PROJ[a.proj], a.proj); if (a.kind) assert.ok(SD.ENEMIES[a.kind]); }));
});

test('伤害：郭靖轻击按难度倍率扣血并获得内力', () => {
  const g = fresh(); const e = dummy(g, 'jinbing', 40); const qi0 = g.qi;
  tap(g, 'light'); run(g, 0.2);
  assert.strictEqual(e.maxHp - e.hp, Math.round(9 * 1.2));
  assert.ok(g.qi > qi0); assert.strictEqual(e.state, 'hurt');
  const gh = fresh({ diff: 'hard' }); const e2 = dummy(gh, 'jinbing', 40); tap(gh, 'light'); run(gh, 0.2);
  assert.strictEqual(e2.maxHp - e2.hp, 9);
});

test('连招：轻击三段依次衔接', () => {
  const g = fresh(); dummy(g, 'yapu', 40).cd = 99; const seen = [];
  for (let i = 0; i < 60; i++) { if (i % 8 === 0) g.key('light', true); else g.key('light', false); g.step(); if (g.hero().moveKey && seen[seen.length - 1] !== g.hero().moveKey) seen.push(g.hero().moveKey); }
  assert.deepStrictEqual(seen.slice(0, 3), ['g_l1', 'g_l2', 'g_l3']);
});

test('闪避：无敌帧内不受伤，精准闪避加内力并触发慢动作', () => {
  const g = fresh(); const h = g.hero(); g.qi = 0;
  tap(g, 'dodge'); assert.strictEqual(h.state, 'dodge'); run(g, 0.03);
  const r = g.hitHero(20, h.x + 30, { kb: 200 }, null);
  assert.strictEqual(r, 'dodged'); assert.strictEqual(h.hp, h.maxHp);
  assert.strictEqual(g.qi, 15); assert.ok(g.slowT > 0);
  const r2 = g.hitHero(20, h.x + 30, { kb: 200 }, null); assert.strictEqual(r2, 'dodged'); assert.strictEqual(g.qi, 15, '一次闪避只奖励一次');
  run(g, 0.6);
  const r3 = g.hitHero(20, h.x + 30, { kb: 200 }, null);
  assert.strictEqual(r3, 'hit'); assert.strictEqual(h.hp, h.maxHp - Math.round(20 * 0.6 * (SD.CH_EDMG[g.chNum] || 1))); // 难度重调：第一回敌人伤害 ×1.24
  assert.ok(h.invuln > 0, '受击后短暂无敌');
});

test('内力：绝招需要内力且会消耗；黄蓉未学打狗棒法时不能放', () => {
  const g = fresh(); g.qi = 30; tap(g, 'skill'); assert.notStrictEqual(g.hero().moveKey, 'g_sk');
  g.qi = 60; tap(g, 'skill'); assert.strictEqual(g.hero().moveKey, 'g_sk'); assert.strictEqual(g.qi, 10);
  const e = dummy(g, 'jinbing', 150); run(g, 1.0); assert.ok(e.hp < e.maxHp, '金龙命中');
  const g2 = fresh(); run(g2, 2); tap(g2, 'swap'); run(g2, 0.5); assert.strictEqual(g2.activeKey, 'huang');
  g2.qi = 100; tap(g2, 'skill'); assert.notStrictEqual(g2.hero().moveKey, 'h_sk'); assert.strictEqual(g2.qi, 100);
  const g3 = fresh({ skills: ['dagou'] }); g3.activeKey = 'huang'; g3.qi = 100; tap(g3, 'skill'); assert.strictEqual(g3.hero().moveKey, 'h_sk'); assert.strictEqual(g3.qi, 60);
});

test('切换角色：各自血量、冷却、阵亡自动换人、两人都倒下才算失败', () => {
  const g = fresh(); const guo = g.heroes.guo, huang = g.heroes.huang;
  guo.hp = 100; tap(g, 'swap'); assert.strictEqual(g.activeKey, 'huang'); assert.ok(Math.abs(guo.hp - 100) < 1); assert.strictEqual(g.hero().moveKey, 'h_in');
  tap(g, 'swap'); assert.strictEqual(g.activeKey, 'huang', '冷却中不能再换');
  run(g, 2); assert.ok(guo.hp > 100, '后台角色缓慢回血');
  tap(g, 'swap'); assert.strictEqual(g.activeKey, 'guo');
  run(g, 1);
  guo.invuln = 0; guo.hp = 5; g.hitHero(50, guo.x + 10, { kb: 100 }, null);
  assert.strictEqual(guo.state, 'dead'); assert.strictEqual(g.activeKey, 'huang'); assert.ok(huang.invuln > 1);
  run(g, 0.5); tap(g, 'swap'); assert.strictEqual(g.activeKey, 'huang', '不能换到倒下的人');
  run(g, 2); huang.invuln = 0; huang.hp = 3; g.hitHero(50, huang.x + 10, { kb: 100 }, null);
  run(g, 2); assert.strictEqual(g.mode, 'dead');
});

test('简单难度：倒下的同伴一段时间后自动醒来', () => {
  const g = fresh(); const guo = g.heroes.guo; guo.hp = 1; g.hitHero(50, guo.x + 10, { kb: 100 }, null);
  assert.strictEqual(guo.state, 'dead'); run(g, 26); assert.notStrictEqual(guo.state, 'dead'); assert.ok(guo.hp > 0);
});

test('首领：血量过阈值进入下一阶段，转阶段时无敌', () => {
  const g = fresh({ chapter: 3 }); g.lockArena(g.hero().x);
  const b = g.mkEnemy('huangyaoshi', g.hero().x + 200, 'R'); b.state = 'idle'; g.enemies.push(b); g.boss = b;
  assert.strictEqual(b.phase, 0);
  g.damageEnemy(b, { dmg: Math.ceil(b.maxHp * 0.36 / 1.2) }, b.x - 50, null);
  assert.strictEqual(b.phase, 1); assert.strictEqual(b.state, 'phase');
  const hp = b.hp; g.damageEnemy(b, { dmg: 50 }, b.x - 50, null); assert.strictEqual(b.hp, hp, '转阶段无敌');
  run(g, 2); g.damageEnemy(b, { dmg: Math.ceil(b.maxHp * 0.4 / 1.2) }, b.x - 50, null);
  assert.strictEqual(b.phase, 2);
  assert.ok(g.atkList(b).some(a => a.name === '碧海潮生曲'));
});

test('首领架势：被打崩后硬直且受伤加成', () => {
  const g = fresh(); g.lockArena(g.hero().x); const b = g.mkEnemy('meichaofeng', g.hero().x + 60, 'R'); b.state = 'idle'; b.cd = 99; g.enemies.push(b);
  let n = 0; while (b.state !== 'stagger' && n++ < 100) g.damageEnemy(b, { dmg: 10, heavy: true }, b.x - 30, null);
  assert.strictEqual(b.state, 'stagger'); const hp = b.hp; g.damageEnemy(b, { dmg: 10 }, b.x - 30, null); assert.strictEqual(hp - b.hp, Math.round(10 * 1.2 * 1.35));
});

test('盾兵：正面挡住轻击，重击可破', () => {
  const g = fresh(); const e = dummy(g, 'shield', 40); e.face = -1;
  assert.strictEqual(g.damageEnemy(e, { dmg: 10 }, g.hero().x, null), false); assert.strictEqual(e.hp, e.maxHp);
  assert.strictEqual(g.damageEnemy(e, { dmg: 10, heavy: true }, g.hero().x, null), true); assert.ok(e.hp < e.maxHp);
});

test('叫化鸡：回血并消耗一只，满血不吃', () => {
  const g = fresh(); const h = g.hero(); const c0 = g.chickens; tap(g, 'item'); assert.strictEqual(g.chickens, c0, '满血不吃');
  h.hp = 50; tap(g, 'item'); run(g, 0.8); assert.strictEqual(g.chickens, c0 - 1); assert.ok(h.hp > 50 + 90);
});

test('黄蓉软猬甲：近身打她的敌人会反伤', () => {
  const g = fresh(); g.activeKey = 'huang'; const e = dummy(g, 'jinbing', 30); const hp = e.hp;
  g.hitHero(10, e.x, { kb: 100, melee: true }, e); assert.strictEqual(e.hp, hp - 4);
});

test('检查点：触发后记录，死亡从检查点重来并回满', () => {
  const g = fresh(); const cpIdx = g.ch.segs.findIndex(s => s.cp);
  g.segIdx = cpIdx; g.heroes.guo.hp = 10; g.triggerSeg(g.ch.segs[cpIdx]);
  assert.strictEqual(g.cpIdx, cpIdx); assert.strictEqual(g.heroes.guo.hp, g.heroes.guo.maxHp);
  g.heroes.guo.x = 9999; g.mode = 'dead'; g.restart(false);
  assert.strictEqual(g.hero().x, g.ch.segs[cpIdx].at); assert.strictEqual(g.segIdx, cpIdx + 1); assert.strictEqual(g.mode, 'play');
});

test('首领战流程：开战前对话→击败→章末对话→通关事件', () => {
  const g = fresh({ cp: SD.CHAPTERS[0].segs.findIndex(s => s.boss) - 1 });
  const bi = g.bossSegIndex(); g.hero().x = g.ch.segs[bi].at; g.step();
  assert.strictEqual(g.mode, 'dialog'); g.resume(); assert.ok(g.dlg && g.dlg.choice, '放过/出手'); g.choose('fight'); assert.ok(g.boss && g.boss.kind === 'meichaofeng');
  g.killEnemy(g.boss, 1); run(g, 2.5);
  assert.strictEqual(g.mode, 'dialog'); assert.strictEqual(g.dlg.tag, 'outro'); g.resume();
  assert.strictEqual(g.mode, 'clear'); assert.ok(g.drain().some(e => e.t === 'clear' && e.unlock === 'dagou'));
});

test('章节解锁与武功：通关解锁下一章与新武功', () => {
  let s = SD.defaultSave(); assert.ok(SD.chapterUnlocked(s, 1)); assert.ok(!SD.chapterUnlocked(s, 2));
  s = SD.applyClear(s, 1); assert.ok(SD.chapterUnlocked(s, 2)); assert.ok(s.skills.includes('dagou')); assert.deepStrictEqual(s.cur, { ch: 2, cp: -1 });
  s = SD.applyClear(s, 2); s = SD.applyClear(s, 3); s = SD.applyClear(s, 4);
  assert.deepStrictEqual(s.skills.sort(), ['dagou', 'feilong', 'jiuyin', 'kanglong', 'mantian']);
  s = SD.applyClear(s, 5); assert.ok(s.ending); assert.strictEqual(s.maxCh, 5); assert.strictEqual(s.cur, null);
  const s2 = SD.applyClear(s, 1); assert.strictEqual(s2.cleared.filter(n => n === 1).length, 1, '重复通关不重复记录');
});

test('存档：读写往返、坏存档与异常存储都不崩', () => {
  const mem = {}; const st = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
  let s = SD.loadSave(st); assert.deepStrictEqual(s, SD.defaultSave());
  s = SD.applyClear(s, 1); s.diff = 'hard'; s.cur = { ch: 2, cp: 2 }; assert.ok(SD.writeSave(st, s));
  assert.ok(mem['shediao-v1']); const r = SD.loadSave(st); assert.strictEqual(r.diff, 'hard'); assert.deepStrictEqual(r.cur, { ch: 2, cp: 2 }); assert.ok(r.skills.includes('dagou'));
  ['{bad json', 'null', '[]', '42', '"str"', JSON.stringify({ maxCh: 'x', cleared: 'y', skills: [1, 'nope', 'feilong'], diff: 'insane', cur: { ch: 9 } }), JSON.stringify({ cleared: [3, 3, 99, -1], cur: { ch: 2, cp: 0 } })].forEach(bad => {
    mem['shediao-v1'] = bad; const x = SD.loadSave(st);
    assert.ok(x.maxCh >= 1 && x.maxCh <= 5); assert.ok(Array.isArray(x.cleared)); assert.ok(x.skills.includes('kanglong')); assert.ok(['easy', 'normal', 'hard'].includes(x.diff));
    if (x.cur) { assert.ok(x.cur.ch <= x.maxCh); assert.ok(x.cur.cp === -1 || SD.CHAPTERS[x.cur.ch - 1].segs[x.cur.cp].cp); }
  });
  const x = SD.parseSave(JSON.stringify({ cleared: [3] })); assert.ok(x.skills.includes('mantian')); assert.strictEqual(x.maxCh, 4);
  const boom = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('full'); } };
  assert.deepStrictEqual(SD.loadSave(boom), SD.defaultSave()); assert.strictEqual(SD.writeSave(boom, s), false);
  const g = new SD.Game({ chapter: 2, cp: 0 }); assert.strictEqual(g.cpIdx, -1, '非法检查点回退到章首');
});

test('敌人会出招并能打到人（有前摇）', () => {
  const g = fresh(); const e = dummy(g, 'jinbing', 50); e.cd = 0; const h = g.hero(); let saw = false;
  for (let i = 0; i < 180 && h.hp === h.maxHp; i++) { g.step(); if (e.state === 'windup') saw = true; }
  assert.ok(saw, '应有前摇'); assert.ok(h.hp < h.maxHp, '应能命中');
});
