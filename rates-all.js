const SD = require('./engine.js'); const B = require('./bot.js'); const T = require('./balance.js');
const N = +(process.env.N || 20); const seeds = Array.from({ length: N }, (_, i) => (+(process.env.SEED0 || 1000)) + i * 37); const res = [];
for (let ch = 1; ch <= 5; ch++) { let w = 0; for (const s of seeds) { if (B.playChapter(ch, { diff: 'normal', skill: 0.7, seed: s }).clear) w++; } res.push(w); }
const bs = [2000, 2041, 2082, 2123, 2164, 2205]; let lo = 0, hi = 0;
[3,4,5].forEach(ch => { lo += T.boss(ch,'normal',null,0.4,bs).wins; hi += T.boss(ch,'normal',SD.progOf(T.build(T.LV[ch],ch)),0.4,bs).wins; });
console.log('clears', res.join('/'), '| prog lo', lo + '/18 hi', hi + '/18');
