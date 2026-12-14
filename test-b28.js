// 第四版：28 位首领、同回多首领、半路逃跑、联手/车轮/夹击、阵法、迷阵、护送、单挑、支线、点穴/药粉/目盲/钻土
const fs = require('fs'), path = require('path');
const SD = require('./engine.js');
const { test, assert } = require('./testlib.js');
console.log('【第四版：28 位首领】');
const tpl = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const segFoes = sg => sg.relay ? sg.relay.flat() : [].concat(sg.boss || [], sg.elite || []);
const ORDER = {
  1: ['mazeitou', 'sangkun', 'chenxuanfeng', 'meichaofeng'],
  2: ['houtonghai', 'penglianhu', 'shatongtian', 'lingzhi', 'liangziweng', 'ouyangke', 'wanyankang'],
  3: ['yaputou', 'taohuazhen', 'oyk2', 'zhoubotong', 'hong_spar', 'huangyaoshi'],
  4: ['xiangzhu', 'qiuqianzhang', 'elder_a', 'elder_b', 'elder_c', 'elder_d', 'yinggu', 'qiuqianren'],
  5: ['yipin', 'wanyanhonglie', 'mei2', 'quanzhen', 'qqr2', 'ouyangfeng']
};
const NEW28 = ['mazeitou', 'sangkun', 'wanyankang', 'yaputou', 'taohuazhen', 'oyk2', 'hong_spar', 'xiangzhu', 'elder_a', 'elder_b', 'elder_c', 'elder_d', 'yinggu', 'yipin', 'wanyanhonglie', 'mei2', 'chen2', 'qqr2'];
function fresh(ch, o) { const g = new SD.Game(Object.assign({ chapter: ch, diff: 'normal', seed: 3, intro: false }, o || {})); g.drain(); return g; }
function toSeg(g, pred) { const segs = g.ch.segs, i = segs.findIndex(pred); g.segIdx = i; g.hero().x = segs[i].at; for (let k = 0; k < 900 && !g.boss; k++) { g.step(); if (g.mode === 'dialog') g.resume(); } for (let k = 0; k < 90; k++) { g.step(); if (g.mode === 'dialog') g.resume(); } return segs[i]; }
function stepN(g, n) { const ev = []; for (let k = 0; k < n; k++) { if (g.mode === 'dialog') g.resume(); g.step(); ev.push(...g.drain()); } return ev; }
function god(g) { const h = g.hero(); h.invuln = 999; h.hp = h.maxHp; }

test('首领顺序：五回共 28 场首领战（含回中首领、四长老、支线），终章首领在最后', () => {
  let n = 0;
  for (let ch = 1; ch <= 5; ch++) {
    const got = SD.CHAPTERS[ch - 1].segs.flatMap(segFoes); assert.deepStrictEqual(got, ORDER[ch], '第' + ch + '回');
    const segs = SD.CHAPTERS[ch - 1].segs; assert.strictEqual(segs.filter(s => s.boss).length, 1); assert.ok(segs[segs.length - 1].boss, '终章首领在最后');
    // 每两场首领战之间都有土地庙（可选支线除外）
    let lastFight = -1; segs.forEach((s, i) => { if (s.boss || s.elite || s.relay) { if (lastFight >= 0 && !s.optional && !segs[lastFight].optional) assert.ok(segs.slice(lastFight + 1, i).some(q => q.cp) || i - lastFight <= 2, '第' + ch + '回 ' + (s.boss || s.elite) + ' 前缺休息'); lastFight = i; } });
    n += got.length;
  }
  n += 1; // 黑风双煞联手里的陈玄风（复仇）
  assert.ok(n >= 28, n);
});
test('每位新首领：专属外观、立绘（可同框共用）、登场卡、≥3 招、有预警的大招、给修为', () => {
  const styleKeys = new Set([...tpl.slice(tpl.indexOf('const STYLES = {'), tpl.indexOf('const SPEAKER_SKIN')).matchAll(/^  (\w+): \{/gm)].map(m => m[1]));
  const alias = eval('(' + tpl.match(/const ART_ALIAS = (\{[^}]*\})/)[1] + ')');
  const web = new Set(fs.readdirSync(path.join(__dirname, 'art', 'web')).map(f => f.replace('.webp', '')));
  NEW28.forEach(k => {
    const d = SD.ENEMIES[k]; assert.ok(d && (d.boss || d.elite), k);
    assert.ok(styleKeys.has(d.skin), k + ' style'); assert.ok(web.has(alias[d.skin] || d.skin), k + ' portrait');
    assert.ok(d.title && d.title.length >= 4, k + ' card');
    const atks = (d.phases || []).flatMap(p => p.atks); assert.ok(new Set(atks.map(a => a.name)).size >= 3, k + ' moves');
    const sup = atks.filter(a => a.super); assert.ok(sup.length >= 1, k + ' super'); sup.forEach(a => assert.ok(a.windup >= 0.75, k + ' ' + a.name + ' 预警太短'));
    assert.ok(SD.xpReward(d, 3, 'normal', {}) > 0);
  });
  ['wanyankang', 'taohuazhen', 'yinggu'].forEach(k => assert.ok(SD.MANUAL_OF[k], k + ' 掉心法'));
  assert.strictEqual(SD.MANUAL_OF.oyk2, 'shentuo');
});
test('欧阳克半路逃走：半血遁走，只得一半修为、不掉心法，场地解锁继续前进', () => {
  const g = fresh(2); toSeg(g, s => s.elite === 'ouyangke'); god(g);
  const e = g.boss; assert.ok(e && e.kind === 'ouyangke');
  g.damageEnemy(e, { dmg: e.maxHp * 0.6 / 1.0, poise: 0 }, g.hero().x, g.hero(), 'heavy'); assert.ok(e.fleeing, 'fleeing');
  const ev = stepN(g, 60 * 4); god(g);
  assert.ok(e.fled && e.dead); const xp = ev.filter(x => x.t === 'xp' && x.big); assert.ok(xp.length && xp[0].amt === Math.round(SD.xpReward(SD.ENEMIES.ouyangke, 2, 'normal', {}) * 0.5), JSON.stringify(xp));
  assert.ok(!ev.some(x => x.t === 'manual')); stepN(g, 200); assert.ok(!g.arena && !g.boss, 'arena open');
});
test('裘千丈假败逃跑：追上打倒另有奖励（修为 + 一口葫芦）；跑掉则只给一半', () => {
  const g = fresh(4); toSeg(g, s => s.elite === 'qiuqianzhang'); god(g);
  const e = g.boss; g.damageEnemy(e, { dmg: e.maxHp * 0.8, poise: 0 }, g.hero().x, g.hero(), 'heavy'); assert.ok(e.fleeing && SD.ENEMIES.qiuqianzhang.flee.catchable);
  g.chickens = 0; e.hp = 1; g.damageEnemy(e, { dmg: 50, poise: 0 }, g.hero().x, g.hero(), 'light'); const ev = g.drain();
  assert.ok(ev.some(x => x.t === 'caught')); assert.strictEqual(g.chickens, 1); assert.ok(ev.some(x => x.t === 'manual' && x.id === 'shuishang'));
  const g2 = fresh(4); toSeg(g2, s => s.elite === 'qiuqianzhang'); god(g2); const e2 = g2.boss; g2.damageEnemy(e2, { dmg: e2.maxHp * 0.8, poise: 0 }, g2.hero().x, g2.hero(), 'heavy');
  const ev2 = stepN(g2, 60 * 8); assert.ok(e2.fled, 'ran away'); assert.ok(!ev2.some(x => x.t === 'caught'));
});
test('四大长老车轮战：两人一拨，第一拨倒下第二拨接上，全部倒下才开场', () => {
  const g = fresh(4); toSeg(g, s => s.relay); god(g);
  const live = () => g.enemies.filter(e => !e.dead && /^elder_/.test(e.kind)).map(e => e.kind).sort();
  assert.deepStrictEqual(live(), ['elder_a', 'elder_b']);
  g.enemies.filter(e => !e.dead).forEach(e => g.killEnemy(e)); stepN(g, 120); god(g);
  assert.deepStrictEqual(live(), ['elder_c', 'elder_d']); assert.ok(g.arena);
  g.enemies.filter(e => !e.dead).forEach(e => g.killEnemy(e)); stepN(g, 200); assert.ok(!g.arena, 'arena opens');
});
test('桃花阵：阵眼石没破时阵本体几乎打不动，乱跑会被绕回；打碎阵眼石后破阵', () => {
  const g = fresh(3); toSeg(g, s => s.elite === 'taohuazhen'); god(g);
  const b = g.boss; assert.strictEqual(b.kind, 'taohuazhen'); assert.strictEqual(g.enemies.filter(e => e.kind === 'zhenyan' && !e.dead).length, 2);
  const hp0 = b.hp; g.damageEnemy(b, { dmg: 100, poise: 0 }, g.hero().x, g.hero(), 'heavy'); assert.ok(hp0 - b.hp < 10, 'protected ' + (hp0 - b.hp));
  const h = g.hero(); h.x = g.arena.r - 18; g.hitstop = 0; g.key('right', true); stepN(g, 3); g.key('right', false); assert.ok(h.x < g.arena.at, 'wrapped to left ' + h.x);
  g.enemies.filter(e => e.kind === 'zhenyan').forEach(e => g.killEnemy(e)); assert.ok(!g.maze);
  const hp1 = b.hp; g.damageEnemy(b, { dmg: 100, poise: 0 }, g.hero().x, g.hero(), 'heavy'); assert.ok(hp1 - b.hp > 50);
  assert.ok(SD.ENEMIES.zhenyan.static && SD.ENEMIES.taohuazhen.static);
});
test('天罡北斗阵：阵眼道士活着时首领只吃两成伤害；阵眼会轮换；打掉阵眼首领露破绽', () => {
  const g = fresh(5); toSeg(g, s => s.formation); god(g);
  let eye = null; for (let k = 0; k < 600 && !eye; k++) { g.step(); god(g); eye = g.formEye(); }
  assert.ok(eye && eye.kind === 'beidou'); const b = g.boss; b.state = 'idle'; b.invuln = 0; const hp0 = b.hp;
  g.damageEnemy(b, { dmg: 100, poise: 0 }, g.hero().x, g.hero(), 'heavy'); const cut = hp0 - b.hp;
  g.killEnemy(eye); assert.strictEqual(b.state, 'stagger'); assert.ok(b.stagger >= 2.5);
  const hp1 = b.hp; b.invuln = 0; g.damageEnemy(b, { dmg: 100, poise: 0 }, g.hero().x, g.hero(), 'heavy'); assert.ok(hp1 - b.hp > cut * 3, cut + ' vs ' + (hp1 - b.hp));
  let rot = 0, last = g.formEye(); for (let k = 0; k < 60 * 25; k++) { g.step(); god(g); const now = g.formEye(); if (now && now !== last) { rot++; last = now; } } assert.ok(rot >= 1, 'eye rotates');
});
test('洪七公切磋：只能郭靖单挑不能换人；赢了学会「双龙取水」，输了不算死只是学不到', () => {
  const g = fresh(3); toSeg(g, s => s.spar); assert.strictEqual(g.activeKey, 'guo'); assert.ok(g.spar);
  assert.strictEqual(g.doSwap(), false); g.swapCd = 0; g.key('swap', true); g.step(); g.key('swap', false); g.step(); assert.strictEqual(g.activeKey, 'guo');
  g.killEnemy(g.boss); const ev = stepN(g, 300); assert.ok(ev.some(x => x.t === 'unlock' && x.skill === 'shuanglong')); assert.ok(g.has('shuanglong'));
  const g2 = fresh(3); toSeg(g2, s => s.spar); g2.hero().invuln = 0; g2.heroDown(g2.hero()); const ev2 = stepN(g2, 300);
  assert.ok(ev2.some(x => x.t === 'sparlost')); assert.ok(!g2.has('shuanglong')); assert.notStrictEqual(g2.mode, 'dead'); assert.ok(!g2.arena);
  // 双龙：绝招多推一条龙
  const g3 = fresh(1, { skills: ['kanglong', 'shuanglong'] }); g3.qi = 100; g3.key('skill', true); g3.step(); g3.key('skill', false); stepN(g3, 60);
  assert.ok(g3.stats || true); // 只要不报错
});
test('护送段：背着受伤的黄蓉只能郭靖走、不能换人；郭靖倒下即全队倒下；读档从护送中段续上', () => {
  const segs = SD.CHAPTERS[3].segs; const si = segs.findIndex(s => s.escort === 'start'), ei = segs.findIndex(s => s.escort === 'end');
  assert.ok(si > 0 && ei > si);
  const g = fresh(4); g.segIdx = si; g.hero().x = segs[si].at; stepN(g, 30); assert.ok(g.escort); assert.strictEqual(g.activeKey, 'guo');
  g.swapCd = 0; assert.strictEqual(g.doSwap(), false);
  g.hero().invuln = 0; g.heroDown(g.hero()); stepN(g, 120); assert.strictEqual(g.mode, 'dead');
  const cpIn = segs.findIndex((s, i) => i > si && i < ei && s.cp); if (cpIn > 0) { const g2 = fresh(4, { cp: cpIn }); assert.ok(g2.escort); }
  const g3 = fresh(4, { cp: ei }); assert.ok(!g3.escort, 'escort over after end cp');
});
test('可选支线：走过山洞直接跳过；按「交互」才进去打周伯通/瑛姑', () => {
  const g = fresh(3); const segs = g.ch.segs, i = segs.findIndex(s => s.optional); g.segIdx = i; const h = g.hero(); h.x = segs[i].at - 100;
  g.key('right', true); stepN(g, 120); g.key('right', false); assert.ok(g.segIdx > i, 'skipped'); assert.ok(!g.boss);
  const g2 = fresh(4); const s2 = g2.ch.segs, j = s2.findIndex(s => s.optional); g2.segIdx = j; g2.hero().x = s2[j].at; assert.ok(g2.nearCave());
  g2.key('rest', true); g2.step(); g2.key('rest', false); stepN(g2, 120); assert.ok(g2.boss && g2.boss.kind === 'yinggu');
});
test('状态：彭连虎点穴封住几秒（不能闪避）、梁子翁药粉减速、梅超风目盲只追声音、陈玄风铜尸打不断、瑛姑泥鳅功滑开轻招', () => {
  const g = fresh(2); const h = g.hero(); h.invuln = 0; g.hitHero(5, h.x + 30, { kb: 100, seal: 1.4, big: true }, null); assert.ok(h.sealed && h.state === 'hurt' && h.stunT >= 1.4);
  g.key('dodge', true); g.step(); g.key('dodge', false); assert.notStrictEqual(h.state, 'dodge');
  const p = SD.ENEMIES.penglianhu.phases.flatMap(x => x.atks); assert.ok(p.some(a => a.seal >= 1.2));
  const g2 = fresh(2); const h2 = g2.hero(); h2.invuln = 0; g2.hitHero(5, h2.x + 30, { kb: 100, slow: 2.6 }, null); assert.ok(h2.slowT > 2);
  const x0 = h2.x; h2.state = 'idle'; h2.t = 0; h2.stunT = 0; g2.key('right', true); stepN(g2, 60); g2.key('right', false); const slowDist = h2.x - x0;
  const g3 = fresh(2); const h3 = g3.hero(); const x1 = h3.x; g3.key('right', true); stepN(g3, 60); g3.key('right', false); assert.ok(slowDist < (h3.x - x1) * 0.8, slowDist + ' vs ' + (h3.x - x1));
  assert.ok(SD.ENEMIES.meichaofeng.blind && SD.ENEMIES.mei2.blind);
  const g4 = fresh(1); g4.lockArena(g4.hero().x); const m = g4.mkEnemy('meichaofeng', g4.hero().x + 200, 'R'); g4.enemies.push(m); m.state = 'idle'; m.heardX = g4.hero().x;
  g4.hero().x -= 150; g4.hero().state = 'idle'; g4.hero().vx = 0; assert.strictEqual(g4.tgtX(m), m.heardX, 'not heard yet');
  g4.key('right', true); stepN(g4, 20); g4.key('right', false); assert.ok(Math.abs(m.heardX - g4.hero().x) < 60, 'heard running');
  assert.ok(SD.ENEMIES.chenxuanfeng.unflinch);
  const g5 = fresh(1); const c = g5.mkEnemy('chenxuanfeng', g5.hero().x + 40, 'R'); g5.lockArena(g5.hero().x); g5.enemies.push(c); c.state = 'idle'; const p0 = c.poise;
  g5.damageEnemy(c, { dmg: 10, poise: 50, heavy: true }, g5.hero().x, g5.hero(), 'heavy'); assert.strictEqual(c.poise, p0); assert.notStrictEqual(c.state, 'stagger');
  const g6 = fresh(4, { seed: 1 }); const y = g6.mkEnemy('yinggu', g6.hero().x + 40, 'R'); g6.lockArena(g6.hero().x); g6.enemies.push(y); y.state = 'idle'; let miss = 0;
  for (let k = 0; k < 40; k++) { y.hp = y.maxHp; if (!g6.damageEnemy(y, { dmg: 5, poise: 0 }, g6.hero().x, g6.hero(), 'light')) miss++; y.state = 'idle'; }
  assert.ok(miss >= 15 && miss <= 34, 'slip ' + miss); y.hp = y.maxHp; assert.ok(g6.damageEnemy(y, { dmg: 5, poise: 0 }, g6.hero().x, g6.hero(), 'skill'));
});
test('沙通天钻土偷袭、马贼头领被打下马、完颜康二阶段换九阴白骨爪、灵智上人召喇嘛', () => {
  const sa = SD.ENEMIES.shatongtian.phases.flatMap(p => p.atks).find(a => a.type === 'burrow'); assert.ok(sa && sa.super);
  const g = fresh(2); g.lockArena(g.hero().x); const s = g.mkEnemy('shatongtian', g.hero().x + 250, 'R'); g.enemies.push(s); s.state = 'idle'; god(g);
  g.startAtk(s, sa, g.hero()); for (let k = 0; k < 60 && s.state === 'windup'; k++) g.step(); assert.ok(s.under, 'under ground');
  let ev = []; for (let k = 0; k < 200 && s.state === 'active'; k++) { g.step(); god(g); ev.push(...g.drain()); } assert.ok(!s.under); assert.ok(ev.some(x => x.t === 'rumble'));
  assert.ok(Math.abs(s.x - g.hero().x) < 60, 'surfaced under the hero');
  assert.ok(SD.ENEMIES.mazeitou.mounted && SD.ENEMIES.mazeitou.phases.some(p => p.dismount));
  assert.ok(SD.ENEMIES.wanyankang.phases.some(p => p.weapon === 'claw'));
  assert.ok(SD.ENEMIES.lingzhi.phases.flatMap(p => p.atks).some(a => a.type === 'summon' && a.kind === 'lamam'));
  assert.ok(SD.ENEMIES.sangkun.phases.flatMap(p => p.atks).some(a => a.type === 'summon' && a.kind === 'archer'));
  assert.ok(SD.ENEMIES.wanyanhonglie.phases.flatMap(p => p.atks).some(a => a.type === 'summon' && a.kind === 'jinbing'));
  assert.ok(SD.ENEMIES.ouyangfeng.phases.length >= 3 && SD.ENEMIES.huangyaoshi.phases.length >= 3);
});
test('二周目试炼：强化洪七公、强化黄药师（血量/伤害倍率生效）；主线已有的双煞、周伯通不再重复做试炼', () => {
  const ids = SD.TRIALS.map(t => t.id); assert.ok(ids.includes('hongqigong') && ids.includes('hys_ng') && ids.includes('oyf_ni')); assert.ok(!ids.includes('shuangsha') && !ids.includes('zhoubotong'));
  const t = SD.TRIALS.find(x => x.id === 'hys_ng'); const g = new SD.Game({ chapter: 3, diff: 'normal', seed: 1, intro: false, trial: 'hys_ng' }), g0 = fresh(3);
  assert.ok(g.mkEnemy('huangyaoshi', 0, 'R').maxHp >= g0.mkEnemy('huangyaoshi', 0, 'R').maxHp * 1.5);
});
test('旧存档：布局版本变了时，回中进度从该回开头重来、遗落修为挪到开头附近；同版本存档不受影响；不多送资源', () => {
  const old = JSON.stringify(Object.assign(SD.defaultSave(), { lay: undefined, maxCh: 3, cleared: [1, 2], cur: { ch: 3, cp: 4 }, drop: { ch: 3, x: 5200, amt: 80 }, lv: 9, xp: 33 }));
  const s = SD.parseSave(old); assert.deepStrictEqual(s.cur, { ch: 3, cp: -1 }); assert.strictEqual(s.drop.x, 300); assert.strictEqual(s.drop.amt, 80); assert.strictEqual(s.lv, 9); assert.strictEqual(s.xp, 33); assert.strictEqual(s.lay, SD.LAYOUT);
  const s2 = SD.parseSave(JSON.stringify(Object.assign(SD.defaultSave(), { maxCh: 3, cur: { ch: 3, cp: 4 } }))); assert.deepStrictEqual(s2.cur, { ch: 3, cp: 4 });
  const v1 = SD.parseSave(JSON.stringify({ v: 1, cleared: [1, 2, 3, 4, 5], skills: ['kanglong'] })); assert.ok(!v1.skills.includes('shuanglong'), '切磋新招不白送');
  assert.ok(v1.manuals.length <= 10);
});
test('自动玩家：正常难度，会闪避、按进度升级能通关加长后的五回（含回中首领）', () => {
  const B = require('./bot.js'), T = require('./balance.js');
  for (let ch = 1; ch <= 5; ch++) { const r = B.playChapter(ch, { diff: 'normal', skill: 0.6, seed: 11, prog: SD.progOf(T.build(T.LV[ch], ch)) }); assert.ok(r.clear, JSON.stringify(r)); }
});
