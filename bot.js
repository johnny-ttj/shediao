// 自动玩家：用于验证每章可通关（node bot.js [diff] [skill]）
const SD = require('./engine.js'); SD.autoChoice = SD.autoChoice || 'fight';
const ACTS = ['left', 'right', 'jump', 'light', 'heavy', 'dodge', 'skill', 'swap', 'item'];

function reachOf(a, e) {
  if (!a) return 80;
  if (a.hit) return ((a.hit.x || 0) + a.hit.w) * e.scale + 30;
  if (a.type === 'leap') return (a.aoe || 100) * e.scale / 2 + 30;
  if (a.type === 'dash') return 9999;
  return 0;
}

function makeBot(opt) {
  opt = opt || {};
  const skill = opt.skill == null ? 0.75 : opt.skill; // 反应成功率
  const rnd = SD.mkRng(((opt.seed || 7) * 7919 + 13) >>> 0); // 可复现（不用 Math.random）
  const prev = {};
  let dodgeCd = 0, lastDecision = {}, react = new Map();
  function want(g) {
    const w = {};
    const h = g.hero();
    if (dodgeCd > 0) dodgeCd -= SD.DT;
    const es = g.enemies.filter(e => !e.dead && e.state !== 'enter');
    let tgt = null, best = 1e9;
    for (const e of g.enemies) { if (e.dead) continue; const d = Math.abs(e.x - h.x); if (d < best) { best = d; tgt = e; } }
    // 危险判断
    let danger = false;
    for (const e of es) {
      const a = e.atk; if (!a) continue;
      const adx = Math.abs(e.x - h.x);
      let threat = false;
      if (e.state === 'windup' && e.wind - e.t < 0.1) {
        if (a.type === 'melee' || a.type === 'flurry') threat = adx < reachOf(a, e);
        else if (a.type === 'dash') threat = adx < 260;
      }
      if (e.state === 'active' && a.type === 'leap' && e.vy < 0 && Math.abs(e.x - h.x) < reachOf(a, e) && e.y < 90) threat = true;
      if (e.state === 'active' && a.type === 'dash' && Math.sign(h.x - e.x) === e.face && adx < 110) threat = true;
      if (e.state === 'active' && a.type === 'flurry' && adx < reachOf(a, e)) threat = true;
      if (threat) {
        const key = e.id + ':' + e.atk.name + ':' + Math.floor(g.time * 2);
        if (!react.has(key)) react.set(key, rnd() < skill);
        if (react.get(key)) danger = true;
      }
    }
    for (const p of g.projs) {
      if (p.team !== 'e') continue;
      const d = p.x - h.x; const appro = (p.vx === 0) || Math.sign(-d) === Math.sign(p.vx);
      if ((Math.abs(d) < 70 && appro && p.kind !== 'fall') || (p.kind === 'fall' && Math.abs(d) < 30 && p.y < 160)) {
        const key = 'p' + p.id; if (!react.has(key)) react.set(key, rnd() < skill);
        if (react.get(key)) danger = true;
      }
    }
    if (react.size > 2000) react = new Map();
    const free = h.state === 'idle' || h.state === 'run' || h.state === 'jump' || (h.state === 'attack' && h.t > (h.move.cancel || 0.2));
    if (danger && dodgeCd <= 0 && h.state !== 'dodge') {
      w.dodge = true; dodgeCd = 0.45;
      if (tgt) { const away = rnd() < 0.5; const dir = Math.sign(tgt.x - h.x) * (away ? -1 : 1); if (dir > 0) w.right = true; else w.left = true; }
      return w;
    }
    const o = g.other();
    if (h.hp < h.maxHp * 0.35 && o.state !== 'dead' && o.hp > o.maxHp * 0.5 && g.swapCd <= 0) { w.swap = true; return w; }
    if (h.hp < h.maxHp * 0.4 && g.chickens > 0 && best > 170 && h.y === 0) { w.item = true; return w; }
    const cost = g.skillCost ? g.skillCost(h) : h.def.skillCost;
    if (h.counterT > 0 && h.M && h.M.counter && h.y === 0 && tgt && best < 160) { w[rnd() < 0.5 ? 'light' : 'heavy'] = true; return w; }
    if (g.qi >= cost && g.has(h.def.skillReq) && tgt && best < 220 && free) { w.skill = true; w[tgt.x > h.x ? 'right' : 'left'] = true; return w; }
    if (!tgt) { w.right = true; return w; }
    const dx = tgt.x - h.x, adx = Math.abs(dx);
    const reach = h.key === 'huang' ? 50 : 56;
    const ranged = h.key === 'huang' && adx > 140 && adx < 480 && Math.abs(tgt.y - h.y) < 40;
    if (ranged && rnd() < 0.5) { if (Math.sign(dx) !== h.face) w[dx > 0 ? 'right' : 'left'] = true; else w.heavy = true; return w; }
    if (adx > reach) { w[dx > 0 ? 'right' : 'left'] = true; }
    else {
      if (Math.sign(dx) !== h.face) w[dx > 0 ? 'right' : 'left'] = true;
      if (h.key === 'guo' && rnd() < 0.08) w.heavy = true; else w.light = true;
    }
    return w;
  }
  return function (g) {
    if (g.mode === 'dialog') { g.resume(); return; }
    const w = want(g);
    for (const a of ACTS) {
      const isHold = a === 'left' || a === 'right';
      let v = !!w[a];
      if (!isHold && v && prev[a]) v = false; // 轻点
      g.key(a, v); prev[a] = v;
    }
  };
}

function playChapter(ch, opt) {
  opt = opt || {};
  const skills = opt.skills || ['kanglong', 'dagou', 'feilong', 'mantian', 'jiuyin'].slice(0, ch);
  const g = new SD.Game({ chapter: ch, diff: opt.diff || 'easy', skills, seed: opt.seed || 7, arenaW: opt.arenaW, prog: opt.prog, cp: opt.cp, cleared: opt.cleared });
  const bot = makeBot(opt);
  const maxT = opt.maxT || 1500;
  let steps = 0, deaths = 0, xp = 0, bossTime = 0;
  while (steps < maxT * 60) {
    bot(g);
    if (g.mode === 'play') { g.step(); steps++; if (g.boss && g.boss.boss) bossTime++; }
    else if (g.mode === 'dead') { deaths++; if (deaths > (opt.maxDeaths == null ? 30 : opt.maxDeaths)) break; g.restart(false); }
    else if (g.mode === 'clear') break;
    for (const e of g.drain()) if (e.t === 'xp') xp += e.amt;
  }
  const b = g.boss; const bossHpLeft = b && !b.dead ? Math.round(100 * b.hp / b.maxHp) : (g.mode === 'clear' ? 0 : 100);
  return { ch, clear: g.mode === 'clear', time: Math.round(steps / 60), deaths, perfect: g.stats.perfect, cp: g.cpIdx, seg: g.segIdx, xp, bossTime: Math.round(bossTime / 60), bossHpLeft };
}

module.exports = { makeBot, playChapter };
if (require.main === module) {
  const diff = process.argv[2] || 'easy'; const skill = parseFloat(process.argv[3] || '0.75');
  for (let ch = 1; ch <= 5; ch++) for (let s = 1; s <= 3; s++) console.log(JSON.stringify(playChapter(ch, { diff, skill, seed: s * 31 })));
}
