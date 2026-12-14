// 输出：每个精灵 id 首次出场的回目（id = 敌人 kind 或 skin；主角 guo/huang 记 1）
const SD = require('../engine.js');
const E = SD.ENEMIES, first = {};
const note = (id, ch) => { if (!(id in first) || ch < first[id]) first[id] = ch; };
function walk(x, ch) {
  if (!x) return;
  if (Array.isArray(x)) return x.forEach(v => walk(v, ch));
  if (typeof x === 'object') return Object.values(x).forEach(v => walk(v, ch));
  if (typeof x === 'string' && E[x]) {
    note(x, ch); note(E[x].skin, ch);
    for (const a of (E[x].atks || [])) if (a && a.kind && E[a.kind]) { note(a.kind, ch); note(E[a.kind].skin, ch); }
    for (const ph of (E[x].phases || [])) walk(ph, ch);
  }
}
SD.CHAPTERS.forEach((c, i) => walk(c.segs, i + 1));
(SD.TRIALS || []).forEach(t => walk(t.boss, t.ch || SD.CHAPTERS.length));
// 召唤物（写在阶段/招式里的 kind）兜底
for (const k in E) { const s = JSON.stringify(E[k]); for (const m of s.matchAll(/"kind":"([a-z0-9_]+)"/g)) if (E[m[1]] && first[k] != null) { note(m[1], first[k]); note(E[m[1]].skin, first[k]); } }
note('guo', 1); note('huang', 1);
console.log(JSON.stringify(first));
