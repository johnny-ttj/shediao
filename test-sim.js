const B = require('./bot.js');
const { test, assert } = require('./testlib.js');
console.log('【自动玩家通关模拟】');
for (let ch = 1; ch <= 5; ch++) {
  test('第' + ch + '回：简单难度、几乎不闪避的自动玩家也能通关，用时合理', () => {
    const rs = [1, 2, 3].map(s => B.playChapter(ch, { diff: 'easy', skill: 0.2, seed: s * 101 }));
    rs.forEach(r => assert.ok(r.clear, JSON.stringify(r)));
    const avg = rs.reduce((a, r) => a + r.time, 0) / rs.length;
    console.log('      平均 ' + Math.round(avg) + ' 秒（自动玩家），死亡 ' + rs.reduce((a, r) => a + r.deaths, 0) + ' 次');
    assert.ok(avg > 80 && avg < 600);
  });
}
const SD = require('./engine.js'); const T = require('./balance.js');
// 困难难度现在按“要练级”设计：给自动玩家该章应有的境界（再高 3 级）、天赋与心法
test('困难难度：会闪避、练过级的自动玩家能通关全部章节', () => {
  for (let ch = 1; ch <= 5; ch++) { const r = B.playChapter(ch, { diff: 'hard', skill: 0.8, seed: 77, prog: SD.progOf(T.build(T.LV[ch] + 3, ch)) }); assert.ok(r.clear, JSON.stringify(r)); }
});
test('正常难度（新默认）：会闪避、按进度升级的自动玩家能通关全部章节', () => {
  for (let ch = 1; ch <= 5; ch++) { const r = B.playChapter(ch, { diff: 'normal', skill: 0.6, seed: 5, prog: SD.progOf(T.build(T.LV[ch], ch)) }); assert.ok(r.clear, JSON.stringify(r)); console.log('      第' + ch + '回 ' + r.time + ' 秒，倒下 ' + r.deaths + ' 次'); }
});
test('手机窄场地（620）：简单难度同样能通关', () => {
  for (let ch = 1; ch <= 5; ch++) { const r = B.playChapter(ch, { diff: 'easy', skill: 0.2, seed: 9, arenaW: 620 }); assert.ok(r.clear, JSON.stringify(r)); }
});
