// 回归：多结局（四个选择点 / 侠义值 / 好·坏·隐藏结局 / 存档）
const SD = require('./engine.js');
SD.autoChoice = null; // 本套件自己做选择（testlib 默认会自动「出手」）
const { test, assert } = require('./testlib.js');
SD.autoChoice = null;
const fs = require('fs'), path = require('path');
console.log('【多结局：回归】');
const KEYS = ['mei', 'wyk', 'honglie', 'oyf'];
function segOf(key) { for (const c of SD.CHAPTERS) { const i = c.segs.findIndex(s => s.choice === key); if (i >= 0) return { ch: c.id, i, seg: c.segs[i] }; } }
function mk(key, o) { const { ch, i, seg } = segOf(key); const g = new SD.Game(Object.assign({ chapter: ch, diff: 'normal', seed: 5, intro: false, skills: ['kanglong', 'dagou'] }, o || {})); g.drain(); g.segIdx = i; g.hero().x = seg.at; g.triggerSeg(seg); if (g.mode === 'dialog' && !g.dlg.choice) g.resume(); return g; }
function upd(g, sec) { for (let i = 0; i < Math.round(sec * 60); i++) g.update(1 / 60); }
function drainAll(g) { let ev = []; for (let n = 0; n < 12 && g.mode === 'dialog'; n++) { ev = ev.concat(g.drain()); g.resume(); } return ev.concat(g.drain()); }

test('四个选择点位置：梅超风(1)、完颜康(2)、完颜洪烈(5 中段精英)、欧阳锋(5 末)', () => {
  assert.deepStrictEqual(KEYS.map(k => segOf(k).ch), [1, 2, 5, 5]);
  assert.strictEqual(segOf('honglie').seg.elite, 'wanyanhonglie'); assert.strictEqual(segOf('oyf').seg.boss, 'ouyangfeng');
  assert.deepStrictEqual(KEYS.map(k => [SD.CHOICES[k].spare, SD.CHOICES[k].fight]), [[1, 0], [1, 0], [-2, 1], [2, 0]]);
});

test('侠义值与结局：≥3 好、≤0 坏、1～2 普通；没记录按「出手」算（旧存档 = 普通）', () => {
  const E = c => SD.endingOf({ choices: c, trials: [] });
  assert.strictEqual(SD.endingOf({}), 'normal'); assert.strictEqual(SD.endingOf(SD.defaultSave()), 'normal');
  assert.strictEqual(E({ mei: 'fight', wyk: 'fight', honglie: 'fight', oyf: 'fight' }), 'normal');
  assert.strictEqual(E({ mei: 'spare', wyk: 'spare', honglie: 'fight', oyf: 'fight' }), 'good'); // 0+1+1+1=3
  assert.strictEqual(E({ honglie: 'fight', oyf: 'spare' }), 'good'); // 1+2
  assert.strictEqual(E({ mei: 'spare' }), 'normal'); // 2
  assert.strictEqual(E({ honglie: 'spare' }), 'bad'); // -2
  assert.strictEqual(E({ honglie: 'spare', mei: 'spare', wyk: 'spare' }), 'bad'); // 0
  assert.strictEqual(E({ honglie: 'spare', mei: 'spare', wyk: 'spare', oyf: 'spare' }), 'normal'); // 2
  assert.strictEqual(SD.xiaScore({ honglie: 'spare' }), -2);
});

test('隐藏结局：三个隐藏试炼全胜 + 放过欧阳锋；少一个试炼或没放过都不算；隐藏优先于侠义值', () => {
  const all = SD.TRIALS.map(t => t.id);
  assert.deepStrictEqual(all.slice().sort(), ['hongqigong', 'hys_ng', 'oyf_ni']);
  assert.strictEqual(SD.endingOf({ trials: all, choices: { oyf: 'spare' } }), 'hidden');
  assert.strictEqual(SD.endingOf({ trials: all, choices: { oyf: 'spare', honglie: 'spare' } }), 'hidden', '优先级最高');
  assert.strictEqual(SD.endingOf({ trials: all.slice(1), choices: { oyf: 'spare' } }), 'good', '少一个试炼：不是隐藏，按侠义 3 分算好结局');
  assert.strictEqual(SD.endingOf({ trials: all, choices: { oyf: 'fight' } }), 'normal');
  assert.strictEqual(SD.endingOf({ trials: all, choices: {} }), 'normal');
  assert.ok(SD.hiddenReady({ trials: all }) && !SD.hiddenReady({ trials: ['hongqigong'] }) && !SD.hiddenReady({}));
});

test('结局数据：四个结局都有名字/四句诗/3~5 行故事', () => {
  SD.ENDING_IDS.forEach(id => { const E = SD.ENDINGS[id]; assert.ok(E.name && E.poem.length === 4 && E.story.length >= 3 && E.story.length <= 5 && E.cast.length, id); });
  assert.deepStrictEqual(SD.ENDING_IDS.map(i => SD.ENDINGS[i].name), ['全书终', '侠之大者', '风雪孤行', '九阴归一']);
});

for (const key of KEYS) {
  test(key + '：前置对话后出现「放过/出手」；选「出手」才出首领并记录', () => {
    const g = mk(key); assert.strictEqual(g.mode, 'dialog'); assert.ok(g.dlg.choice && g.dlg.choice.key === key, '选择对话');
    assert.ok(!g.enemies.some(e => e.boss || e.elite), '选之前没有首领');
    g.resume(); assert.strictEqual(g.mode, 'dialog', '不能跳过选择（否则场地锁着没首领）');
    assert.ok(g.choose('fight')); assert.strictEqual(g.choices[key], 'fight');
    assert.ok(g.enemies.some(e => e.boss || e.elite), '出手 → 首领登场'); assert.strictEqual(g.mode, 'play');
    assert.ok(g.drain().some(e => e.t === 'choice' && e.key === key && e.v === 'fight'));
    assert.ok(!g.choose('spare'), '选完不能再选');
  });
  test(key + '：选「放过」不开战；没有修为/心法/掉落；' + (SD.CHOICES[key].final ? '直接通关本回（clear 带 spared）' : '关卡继续（解锁场地）'), () => {
    const g = mk(key); const lv = g.prog.lv;
    assert.ok(g.choose('spare')); assert.strictEqual(g.choices[key], 'spare');
    const ev = drainAll(g);
    assert.ok(!g.enemies.length && !g.boss, '没有任何敌人');
    assert.ok(!ev.some(e => e.t === 'manual' || e.t === 'pickup'), '没有心法/掉落'); assert.strictEqual(g.xpRun || 0, 0, '修为 0');
    if (SD.CHOICES[key].final) { const c = ev.find(e => e.t === 'clear'); assert.ok(c && c.spared === key && !c.trial, 'clear.spared'); assert.strictEqual(g.mode, 'clear'); }
    else { assert.strictEqual(g.mode, 'play'); assert.ok(!g.arena, '场地解锁'); assert.ok(ev.some(e => e.t === 'go')); const si = g.segIdx; upd(g, 3); assert.ok(!g.enemies.length && g.segIdx === si, '不会补刷这场的敌人'); }
  });
}

test('欧阳锋：已满足隐藏条件(opts.hidden)时提示多一行，放过走「念原文」台词；否则走普通放过台词', () => {
  const g = mk('oyf', { hidden: true }); assert.ok(g.dlg.lines.length === 2 && /九阴真经全本/.test(g.dlg.lines[1][1]));
  g.choose('spare'); const txt = JSON.stringify(g.dlg.lines); assert.ok(/原文/.test(txt) && /东邪、北丐/.test(txt) && !/我是谁/.test(txt));
  const h = mk('oyf'); assert.strictEqual(h.dlg.lines.length, 1); h.choose('spare'); assert.ok(/我是谁/.test(JSON.stringify(h.dlg.lines)));
});

test('隐藏试炼里不出选择（试炼首领直接开打）', () => {
  const t = SD.TRIALS.find(x => x.id === 'oyf_ni'); const g = new SD.Game({ chapter: t.ch, trial: t.id, diff: 'normal', seed: 3, intro: false }); g.drain();
  g.puzzleSolved[t.id] = true; g.hero().x = 430; upd(g, 0.3); let n = 0; while (g.mode === 'dialog' && n++ < 6) { assert.ok(!g.dlg.choice); g.resume(); } assert.ok(g.boss);
});

test('改选：存档里 choices 被新选择覆盖，结局随之改变；endings 保留', () => {
  let s = SD.defaultSave(); s.trials = SD.TRIALS.map(t => t.id); s.endings = ['normal'];
  s.choices = { honglie: 'spare' }; assert.strictEqual(SD.endingOf(s), 'bad');
  s.choices.honglie = 'fight'; s.choices.mei = 'spare'; s.choices.wyk = 'spare'; assert.strictEqual(SD.endingOf(s), 'good');
  s.choices.oyf = 'spare'; assert.strictEqual(SD.endingOf(s), 'hidden');
  const p = SD.parseSave(JSON.stringify(s)); assert.deepStrictEqual(p.choices, s.choices); assert.deepStrictEqual(p.endings, ['normal']);
  const ng = SD.newGamePlus ? SD.newGamePlus(p) : null; if (ng) { assert.deepStrictEqual(ng.choices, {}); assert.deepStrictEqual(ng.endings, ['normal']); }
});

test('存档：choices/endings 是可选字段——旧档没有也安全；非法值被过滤；其他字段不动；不送任何资源', () => {
  const d0 = SD.defaultSave(); const o = Object.assign({}, d0, { lv: 5, xp: 123, trials: ['hongqigong'] });
  const p0 = SD.parseSave(JSON.stringify(o)); assert.ok(!p0.choices || !Object.keys(p0.choices).length); assert.ok(!p0.endings || !p0.endings.length);
  assert.strictEqual(p0.lv, 5); assert.strictEqual(p0.xp, 123); assert.deepStrictEqual(p0.trials, ['hongqigong']);
  const bad = SD.parseSave(JSON.stringify(Object.assign({}, o, { choices: { mei: 'spare', zzz: 'spare', wyk: 'maybe' }, endings: ['good', 'x', 'good'] })));
  assert.deepStrictEqual(bad.choices, { mei: 'spare' }); assert.deepStrictEqual(bad.endings, ['good']);
  const junk = SD.parseSave(JSON.stringify(Object.assign({}, o, { choices: 'a', endings: 5 }))); assert.strictEqual(junk.lv, 5);
  assert.strictEqual(SD.endingOf(p0), 'normal');
  const v1 = SD.parseSave(JSON.stringify({ v: 1, cleared: [1, 2], skills: ['kanglong'] })); assert.strictEqual(SD.endingOf(v1), 'normal'); assert.strictEqual(v1.xp, 0);
});

test('界面：选择按钮 / 结局页 / 结局图鉴 都接好了；旧结局页文案保留', () => {
  const tpl = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
  ['id="dlgChoice"', 'id="bSpare"', 'id="bFight"', 'id="gallery"', 'id="bGallery"', 'id="endPic"', 'save.endings', 'save.choices', 'SD.endingOf(save)', 'game.choose('].forEach(k => assert.ok(tpl.indexOf(k) >= 0, '缺 ' + k));
  assert.ok(tpl.indexOf('开启二周目') >= 0 && tpl.indexOf('隐藏试炼') >= 0);
});
