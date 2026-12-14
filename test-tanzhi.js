// 回归：黄蓉弹指神通不能再靠远距离无脑风筝过关；正常混合打法仍能打过
const SD = require('./engine.js');
const B = require('./bot.js');
const BAL = require('./balance.js');
const { test, assert } = require('./testlib.js');
console.log('【弹指神通削弱：回归】');

test('数值：石子更慢更近、收招加长、最多 4 枚、有内力消耗、伤害随距离衰减', () => {
  const p = SD.PROJ.pellet, m = SD.MOVES.h_hv;
  assert.ok(p.speed <= 880 && p.life <= 0.5, '射程应收短');
  assert.ok(p.speed * p.life <= 430, '最大射程约 400 出头，不再超过 600');
  assert.ok(m.cancel >= 0.38 && m.dur >= 0.5, '收招应变慢');
  assert.strictEqual(SD.PELLET_MAX, 4);
  assert.strictEqual(SD.pelletCount(false, 0), 1);
  assert.strictEqual(SD.pelletCount(true, 0), 3);
  assert.strictEqual(SD.pelletCount(true, 1), 4);
  assert.strictEqual(SD.pelletCount(true, 9), 4);
  assert.strictEqual(SD.pelletCost(1), 4);
  assert.strictEqual(SD.pelletCost(3), 8);
  assert.strictEqual(SD.pelletFalloff(0), 1);
  assert.strictEqual(SD.pelletFalloff(160), 1);
  assert.ok(Math.abs(SD.pelletFalloff(280) - 0.7) < 0.03);
  assert.strictEqual(+SD.pelletFalloff(400).toFixed(2), 0.4);
  assert.strictEqual(SD.pelletFalloff(600), 0.4);
  assert.strictEqual(SD.TALENTS.huang.find(n => n.id === 'h_mantian').eff.pelletN, 1);
  assert.ok(!('pelletN' in SD.MANUALS.tanzhi_m.eff));
  assert.ok(/最多 4 枚/.test(SD.TALENTS.huang.find(n => n.id === 'h_mantian').desc));
  assert.ok(/内力|乏力|近处/.test(SD.SKILLS.mantian.desc));
});

test('近处满伤害、远处约四成；内力不够放不出', () => {
  const g = new SD.Game({ chapter: 4, diff: 'normal', intro: false, skills: ['kanglong', 'dagou', 'feilong', 'mantian'], seed: 3 });
  g.drain();
  const h = g.heroes.huang; g.activeKey = 'huang'; h.x = 200; h.state = 'idle'; h.y = 0;
  // dummy
  const e = g.mkEnemy ? null : null;
  // 用石子直接打一个站桩敌人
  function dummyAt(x) {
    const g2 = new SD.Game({ chapter: 4, diff: 'normal', intro: false, skills: ['kanglong', 'dagou', 'feilong', 'mantian'], seed: 3 });
    g2.drain(); g2.activeKey = 'huang'; const hh = g2.heroes.huang; hh.x = 200; hh.y = 0; hh.state = 'idle'; hh.face = 1;
    const foe = { id: 99, kind: 'jinbing', def: SD.ENEMIES.jinbing, x, y: 0, vx: 0, vy: 0, face: -1, hp: 5000, maxHp: 5000, state: 'idle', t: 0, scale: 1, w: 36, h: 76, dead: false, invuln: 0, flash: 0, poise: 9999, maxPoise: 9999, boss: false, elite: false, pressure: 0 };
    g2.enemies = [foe];
    g2.qi = g2.qiMax; g2.key('heavy', true); g2.key('heavy', false);
    for (let i = 0; i < 90 && foe.hp === 5000; i++) g2.step();
    return { dmg: 5000 - foe.hp, n: g2.pelletCount(hh), cost: g2.pelletCost(hh) };
  }
  const close = dummyAt(280); // 80 距离，满伤
  const mid = dummyAt(200 + 260);
  const far = dummyAt(200 + 390);
  assert.ok(close.dmg > 0 && close.n === 3 && close.cost === 8);
  assert.ok(far.dmg > 0);
  assert.ok(far.dmg < close.dmg * 0.6, '远处应明显更弱 close=' + close.dmg + ' far=' + far.dmg);
  assert.ok(mid.dmg < close.dmg && mid.dmg > far.dmg * 0.7, '中距介于两者之间');
  // 内力不足
  const g3 = new SD.Game({ chapter: 4, diff: 'normal', intro: false, skills: ['mantian', 'kanglong', 'dagou'], seed: 1 });
  g3.drain(); g3.activeKey = 'huang'; g3.qi = 3; const hh = g3.heroes.huang; hh.state = 'idle';
  g3.key('heavy', true); g3.key('heavy', false); const ev = [];
  for (let i = 0; i < 8; i++) { g3.step(); ev.push(...g3.drain()); }
  assert.ok(ev.some(e => e.t === 'deny' && e.why === 'qi'));
  assert.ok(hh.moveKey !== 'h_hv');
});

function playBoss(ch, opt, botFn) {
  const segs = SD.CHAPTERS[ch - 1].segs, bi = segs.findIndex(s => s.boss);
  let cp = -1; for (let i = 0; i < bi; i++) if (segs[i].cp) cp = i;
  const skills = ['kanglong', 'dagou', 'feilong', 'mantian', 'jiuyin'].slice(0, ch);
  const g = new SD.Game({ chapter: ch, diff: 'normal', skills, seed: opt.seed, prog: opt.prog, cp, intro: false });
  const bot = botFn(opt);
  let steps = 0, deaths = 0;
  const maxT = opt.maxT || 400;
  while (steps < maxT * 60) {
    bot(g);
    if (g.mode === 'play') { g.step(); steps++; }
    else if (g.mode === 'dead') { deaths++; break; }
    else if (g.mode === 'clear') break;
    else if (g.mode === 'dialog') g.resume();
    g.drain();
  }
  const b = g.boss;
  const bossHpLeft = b && !b.dead ? Math.round(100 * b.hp / b.maxHp) : (g.mode === 'clear' ? 0 : 100);
  return { clear: g.mode === 'clear', bossHpLeft, time: Math.round(steps / 60) };
}

function kiteBot(opt) {
  const near = 260, far = 400;
  const prev = {};
  const ACTS = ['left', 'right', 'jump', 'light', 'heavy', 'dodge', 'skill', 'swap', 'item'];
  let dodgeCd = 0;
  return function (g) {
    if (g.mode === 'dialog') { g.resume(); return; }
    const w = {}; const h = g.hero();
    if (dodgeCd > 0) dodgeCd -= SD.DT;
    if (h.key !== 'huang' && !g.noSwap() && g.swapCd <= 0 && g.heroes.huang.state !== 'dead') w.swap = true;
    else {
      let tgt = null, best = 1e9;
      for (const e of g.enemies) { if (e.dead) continue; const d = Math.abs(e.x - h.x); if (d < best) { best = d; tgt = e; } }
      let danger = false;
      for (const e of g.enemies) {
        if (e.dead || !e.atk) continue;
        const adx = Math.abs(e.x - h.x);
        if (e.state === 'windup' && e.wind - e.t < 0.12 && adx < 200) danger = true;
        if (e.state === 'active' && (e.atk.type === 'dash' || e.atk.type === 'leap') && adx < 160) danger = true;
      }
      if (danger && dodgeCd <= 0 && h.state !== 'dodge') { w.dodge = true; dodgeCd = 0.45; if (tgt) w[h.x > tgt.x ? 'right' : 'left'] = true; }
      else if (!tgt) w.right = true;
      else {
        const dx = tgt.x - h.x, adx = Math.abs(dx);
        if (adx < near) w[dx > 0 ? 'left' : 'right'] = true;
        else if (adx > far) w[dx > 0 ? 'right' : 'left'] = true;
        else { if (Math.sign(dx) !== h.face) w[dx > 0 ? 'right' : 'left'] = true; else w.heavy = true; }
      }
    }
    for (const a of ACTS) {
      const isHold = a === 'left' || a === 'right';
      let v = !!w[a]; if (!isHold && v && prev[a]) v = false;
      g.key(a, v); prev[a] = v;
    }
  };
}

test('只靠黄蓉重击风筝：升级后也打不过第四、五回终章首领', () => {
  const seeds = [1000, 1037, 1074, 1111, 1148, 1185];
  let wins = 0, hp = 0;
  [4, 5].forEach(ch => {
    const prog = SD.progOf(BAL.build(BAL.LV[ch], ch));
    seeds.forEach(seed => {
      const r = playBoss(ch, { seed, prog, maxT: 400 }, opt => kiteBot(opt));
      if (r.clear) wins++; hp += r.bossHpLeft;
    });
  });
  const n = seeds.length * 2;
  console.log('      风筝 第4~5回（升级，各 ' + seeds.length + ' 次）：胜 ' + wins + '/' + n + '，首领平均剩血 ' + Math.round(hp / n) + '%');
  assert.ok(wins <= 1, '风筝仍太强 ' + wins);
  assert.ok(hp / n >= 40, '风筝应明显打不掉首领，剩血 ' + Math.round(hp / n) + '%');
});

test('正常混合打法：升级后第3~5回终章首领仍能稳定打过', () => {
  const seeds = [1000, 1037, 1074, 1111, 1148, 1185];
  let wins = 0;
  [3, 4, 5].forEach(ch => {
    const prog = SD.progOf(BAL.build(BAL.LV[ch], ch));
    seeds.forEach(seed => { if (playBoss(ch, { seed, prog, maxT: 400 }, opt => B.makeBot(Object.assign({ skill: 0.7 }, opt))).clear) wins++; });
  });
  const n = seeds.length * 3;
  console.log('      混合 第3~5回（升级，各 ' + seeds.length + ' 次）：胜 ' + wins + '/' + n);
  assert.ok(wins >= Math.ceil(n * 0.7), '混合打法被连带削弱过多 ' + wins + '/' + n);
});

test('旧存档迁移不送资源：弹指心法仍在，不白给修为或石子', () => {
  const raw = JSON.stringify({ v: 2, lv: 12, xp: 40, diff: 'normal', cleared: [1, 2, 3], maxCh: 4, skills: ['kanglong', 'dagou', 'feilong', 'mantian'], manuals: ['tanzhi_m', 'jiuyin_c'], equip: ['tanzhi_m', 'jiuyin_c'], talents: { h_ruanwei: 1, h_tanzhi: 2, h_mantian: 1 } });
  const s = SD.parseSave(raw);
  assert.strictEqual(s.xp, 40);
  assert.ok(s.manuals.includes('tanzhi_m'));
  assert.deepStrictEqual(s.equip.slice().sort(), ['jiuyin_c', 'tanzhi_m'].sort());
  assert.strictEqual(s.talents.h_mantian, 1);
  assert.strictEqual(s.talents.h_tanzhi, 2);
  const M = SD.computeMods(SD.progOf(s));
  assert.ok(!M.huang.pelletN || M.huang.pelletN <= 1, '满天星只 +1 枚，心法不再加枚数');
});
