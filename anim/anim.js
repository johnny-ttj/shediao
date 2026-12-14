// ───────── 新版画风 · 逐帧动画（手绘帧：跑 8 帧、跳起/顶/落、翻滚、受击/倒地/起身、每招 预备/出手/收势） ─────────
// 帧图 key：<id>@<序列>_<帧>（如 guo@run_3、guo@punch_s），与两姿势精灵同在 FIG/FIG_META，按回目分包。
// 该角色的帧没加载齐 → 返回 null，退回两姿势精灵 → 再退回旧版小人。
const ANIM = {}; let animIndexed = false; // id → Set(帧名)；FIG_META 在后面定义，首次绘制时再建索引
function animIndex() { if (animIndexed) return; animIndexed = true; for (const k in FIG_META) { const i = k.indexOf('@'); if (i > 0) { const id = k.slice(0, i); (ANIM[id] || (ANIM[id] = new Set())).add(k.slice(i + 1)); } } }
const animOk = {};
function animReady(id) {
  if (animOk[id]) return true; const S = ANIM[id]; if (!S) return false;
  for (const n of S) if (!FIG[id + '@' + n]) return false;
  return (animOk[id] = true);
}
function animSeqLen(id, seq) { let n = 0; while (ANIM[id].has(seq + '_' + n)) n++; return n; }
// 跑步相位：按「走过的距离」驱动（R.animD[key] 逻辑单位），一个周期 = run_0 的 meta.rc（源图像素）× 缩放，脚不打滑；
// 从非跑状态切进跑时相位归零（从 run_0 蹬地帧起步）；frame 间隔太久没调用也视为重新起跑。
let animS = 1; const animRunSt = new WeakMap();
function animRunFrame(own, id, key, dist) {
  const N = animSeqLen(id, 'run'); if (!N) return null;
  const m0 = FIG_META[id + '@run_0'] || {}, unit = FIG_BODY_H / (m0.bodyH || 230), cyc = Math.max(20, (m0.rc || 300) * unit * animS);
  let S = animRunSt.get(own); if (!S) animRunSt.set(own, S = { d0: dist, t: -9 });
  if (R.time - S.t > 0.1) S.d0 = dist; S.t = R.time;
  const f = ((dist - S.d0) / cyc % 1 + 1) % 1, i = Math.floor(f * N) % N, nm = 'run_' + i, m = FIG_META[id + '@' + nm];
  return { n: nm, bob: m && m.b != null ? 1 - m.b : 0.5 };
}
// 站桩帧：有 idle_0 用它；没有（部分小兵）就用跑步里腿并得最拢的一帧，避免退回两姿势精灵「跳变」
function animIdleName(id) {
  if (animHas(id, 'idle_0')) return 'idle_0';
  const S = ANIM[id]; if (!S) return null; if (S._idle !== undefined) return S._idle;
  let best = null, bb = 9; for (let i = 0; S.has('run_' + i); i++) { const m = FIG_META[id + '@run_' + i]; const v = m && m.b != null ? m.b : 0.5; if (v < bb) { bb = v; best = 'run_' + i; } }
  return (S._idle = best);
}
function animHas(id, n) { return ANIM[id] && ANIM[id].has(n); }
// 招式 → 帧组（<组>_a 预备 / _s 出手 / _f 收势；单帧组用 <组>_0）
const ANIM_MOVE = {
  g_l1: 'punch', g_l2: 'punch2', g_l3: 'palm', g_in: 'palm', g_hv: 'heavy', g_hv2: 'heavy', g_ctr: 'heavy', g_sk: ['charge_0', 'dragon_0', 'dragon_0'], g_air: ['jump_1', 'air_0', 'air_0'], g_land: ['slam_0', 'slam_0', 'slam_0'],
  h_l1: 'palm', h_l2: 'palm2', h_l3: 'rise', h_l4: 'spin', h_in: 'spin', h_hv: 'flick', h_airhv: 'flick', h_air: ['jump_1', 'air_0', 'air_0'], h_sk: 'staff', h_ctr: 'staff', h_l5: 'staff'
};
function animClip(id, c) {
  if (Array.isArray(c)) return c.every(n => animHas(id, n)) ? c : null;
  const a = [c + '_a', c + '_s', c + '_f']; return a.every(n => animHas(id, n)) ? a : null;
}
const animSt = new WeakMap();
function animFirst(id, ...names) { for (const n of names) if (n && animHas(id, n)) return n; return null; }
// 选帧 + 补间：返回 { n 帧名, dx, dy 逻辑单位偏移, sx, sy 缩放（脚底为原点）, rot 是否沿用骨骼旋转, lift 是否沿用骨骼起伏 }
function heroAnimFrame(h, id, Pd) {
  const t = h.t, r = { n: null, dx: 0, dy: 0, sx: 1, sy: 1, rot: false, lift: false };
  const idle = () => { r.n = animIdleName(id); const b = Math.sin(R.time * 2.6); r.sy = 1 + b * 0.012; r.sx = 1 - b * 0.006; };
  switch (h.state) {
    case 'idle': idle(); break;
    case 'run': {
      const q = animRunFrame(h, id, h.key, R.animD[h.key] || 0); if (!q) break;
      r.n = q.n; r.dy = q.bob * 1.6; break;
    }
    case 'jump': {
      if (h.key === 'huang' && h.jumpsLeft === 0 && h.vy > -200 && animHas(id, 'dodge_1')) { r.n = 'dodge_1'; r.rot = true; break; } // 二段跳翻身
      r.n = h.vy > 220 ? 'jump_0' : h.vy > -220 ? 'jump_1' : 'jump_2';
      const st = clamp(h.vy / 9000, -0.05, 0.07); r.sy = 1 + st; r.sx = 1 - st * 0.6; break;
    }
    case 'dive': r.n = animFirst(id, 'slam_0', 'jump_2'); r.sy = 1.05; r.sx = 0.97; break;
    case 'dodge': {
      const k = clamp(t / h.def.dodge.dur, 0, 1);
      if (k < 0.16) { r.n = 'dodge_0'; r.sy = 0.96; }
      else if (k < 0.8) { r.n = 'dodge_1'; r.rot = true; r.dy = Math.sin(k * Math.PI) * 6; }
      else { r.n = 'dodge_2'; const q = (k - 0.8) / 0.2; r.sy = 0.94 + 0.06 * q; r.sx = 1.04 - 0.04 * q; }
      break;
    }
    case 'hurt': { r.n = 'hurt_0'; const q = clamp(t / 0.25, 0, 1); r.dx = -3 * (1 - q) + Math.sin(t * 70) * 0.8 * (1 - q); break; }
    case 'down': {
      if (h.y > 2 || t < 0.2) { r.n = 'down_0'; break; }
      if (t < 0.55) { r.n = 'down_1'; const q = clamp((t - 0.2) / 0.08, 0, 1); r.sy = 1.12 - 0.12 * q; r.sx = 0.96 + 0.04 * q; break; } // 落地一震
      r.n = 'down_2'; break;
    }
    case 'dead': r.n = 'down_1'; break;
    case 'charge': { r.n = animFirst(id, 'charge_0', 'heavy_a', 'flick_a'); const full = t > 0.6; if (full) r.dx = Math.sin(R.time * 60) * 0.5; r.sy = 1 - Math.min(1, t / 0.6) * 0.03; break; }
    case 'attack': {
      const m = h.move; if (!m) { idle(); break; }
      const c = animClip(id, ANIM_MOVE[h.moveKey]); if (!c) { idle(); break; }
      const hits = m.hits.length ? m.hits.map(x => x.t) : (m.spawn ? m.spawn.map(x => x.t) : [m.dur * 0.4]);
      const hitT = hits[0], a0 = hitT * 0.8;
      if (t < a0) { r.n = c[0]; const q = ease(t / Math.max(0.01, a0)); r.dx = -1.6 * q; r.sy = 1 - 0.025 * q; r.sx = 1 + 0.015 * q; }
      else {
        // 多段：每一段命中前后在 出手/收势 间切换
        let i = 0; while (i + 1 < hits.length && t >= hits[i + 1] - 0.02) i++;
        const ti = t - hits[i];
        if (hits.length > 1) r.n = (i % 2 === 0) ? c[1] : c[2];
        else r.n = t < hitT + 0.1 ? c[1] : t < m.dur * 0.82 ? c[2] : (animFirst(id, 'idle_0') || c[2]);
        const imp = clamp(1 - (ti + 0.02) / 0.09, 0, 1); r.dx = 2.2 * imp; r.sx = 1 + 0.035 * imp; r.sy = 1 - 0.02 * imp; // 出手一冲
      }
      break;
    }
  }
  return r;
}
function enemyAnimFrame(e, id, Pd) {
  const t = e.t, a = e.atk, r = { n: null, dx: 0, dy: 0, sx: 1, sy: 1, rot: false, lift: false };
  const idle = () => { r.n = animIdleName(id); const b = Math.sin((e.anim || R.time) * 2.4); r.sy = 1 + b * 0.012; r.sx = 1 - b * 0.006; };
  const run = () => { const q = animRunFrame(e, id, e.id, R.animD[e.id] || 0); if (!q) return idle(); r.n = q.n; r.dy = q.bob * 1.4; };
  switch (e.state) {
    case 'idle': case 'enter': case 'intro': case 'flee':
      if (Math.abs(e.vx) > 8) run(); else idle(); break;
    case 'windup': {
      if (a && (a.type === 'leap') && e.y > 2) { r.n = animFirst(id, 'jump_1', 'atk_a'); break; }
      r.n = animFirst(id, 'atk_a', 'idle_0'); const q = ease(clamp(t / Math.max(0.05, e.wind), 0, 1)); r.dx = -1.8 * q; r.sy = 1 - 0.03 * q; r.sx = 1 + 0.02 * q;
      if (q > 0.7) r.dx += Math.sin(R.time * 50) * 0.4; break;
    }
    case 'active': {
      if (a && a.type === 'dash') { if (animHas(id, 'run_0')) run(); else r.n = animFirst(id, 'atk_s'); break; } // 冲撞：快跑
      if (a && a.type === 'leap' && !e.landed) { r.n = animFirst(id, 'jump_1', 'atk_s'); break; }
      if (a && (a.type === 'summon' || a.type === 'wave' || a.type === 'rain')) { r.n = animFirst(id, 'cast_0', 'atk_s'); break; } // 施放/召唤
      if (a && a.type === 'flurry') { r.n = (e.hitIdx % 2) ? animFirst(id, 'atk_f', 'atk_s') : 'atk_s'; break; }
      r.n = animFirst(id, 'atk_s'); const imp = clamp(1 - t / 0.09, 0, 1); r.dx = 2 * imp; r.sx = 1 + 0.03 * imp; break;
    }
    case 'recover': { const k = t / Math.max(0.1, a ? a.recover : 0.4); r.n = k < 0.6 ? animFirst(id, 'atk_f', 'atk_s') : animFirst(id, 'idle_0'); break; }
    case 'hurt': { r.n = animFirst(id, 'hurt_0'); const q = clamp(t / 0.25, 0, 1); r.dx = -3 * (1 - q) + Math.sin(t * 70) * 0.8 * (1 - q); break; }
    case 'stagger': r.n = animFirst(id, 'down_2', 'hurt_0'); r.dx = Math.sin(R.time * 3) * 0.8; break;
    case 'down': { const k = t / (e.stun + 0.4); r.n = (e.y > 2 || k < 0.18) ? animFirst(id, 'down_0', 'hurt_0') : k < 0.72 ? animFirst(id, 'down_1') : animFirst(id, 'down_2', 'down_1'); break; }
    case 'dead': r.n = animFirst(id, 'down_1'); break;
    case 'phase': r.n = animFirst(id, 'atk_a', 'idle_0'); r.dx = Math.sin(R.time * 40) * 0.6; break;
    default: idle();
  }
  return r;
}
function drawAnimFigure(g, X, Y, face, s, Pd, o, head) {
  animIndex(); const id = o.ai.id; if (!ANIM[id] || !animReady(id)) return null;
  const own = o.ai.owner; animS = s;
  let r = o.ai.fk || null;
  if (!r) {
    if (own && own.def && own.def.dodge) r = heroAnimFrame(own, id, Pd);
    else if (own && own.def) { if (own._inv) return null; r = enemyAnimFrame(own, id, Pd); }
    else r = { n: animFirst(id, 'idle_0'), dx: 0, dy: 0, sx: 1, sy: 1, rot: false };
  }
  if (!r || !r.n || !animHas(id, r.n)) return null;
  if (own) animLast.set(own, r);
  const key = id + '@' + r.n, m = FIG_META[key], im = FIG[key]; if (!m || !im) return null;
  const unit = FIG_BODY_H / (m.bodyH || 230);
  g.save(); g.translate(X, Y); g.scale(face * s, s);
  if (r.rot && Pd.rot) { const py = o.pivot != null ? o.pivot : 30; g.translate(0, -py); g.rotate(-Pd.rot * D2R); g.translate(0, py); }
  if (o.alpha != null) g.globalAlpha *= o.alpha;
  g.translate(r.dx, -r.dy); g.scale(r.sx, r.sy);
  // 跑 ↔ 站 切换：上一帧淡出 0.08 秒，不「啪」地换
  let prevIm = null, fadeK = 1;
  if (own) {
    let X_ = animXf.get(own); if (!X_) animXf.set(own, X_ = { n: r.n, from: null, t: -9 });
    if (X_.n !== r.n) { const a = X_.n.slice(0, 4) === 'run_', b = r.n.slice(0, 4) === 'run_'; if (a !== b && (a || b) && (animHas(id, X_.n))) { X_.from = X_.n; X_.t = R.time; } else X_.from = null; X_.n = r.n; }
    if (X_.from) { fadeK = (R.time - X_.t) / 0.08; if (fadeK >= 1) X_.from = null; else { const km = FIG_META[id + '@' + X_.from]; if (km) prevIm = { im: FIG[id + '@' + X_.from], m: km }; } }
  }
  if (prevIm) { const pm = prevIm.m, pu = FIG_BODY_H / (pm.bodyH || 230); g.save(); g.drawImage(prevIm.im, -pm.fx * pu, -pm.fy * pu, pm.w * pu, pm.h * pu); g.restore(); }
  const put = (img, alpha) => { if (alpha <= 0.01) return; g.save(); g.globalAlpha *= alpha; g.drawImage(img, -m.fx * unit, -m.fy * unit, m.w * unit, m.h * unit); g.restore(); };
  const tint = o.tint;
  const isTell = o.glow && /^rgba\((255|200,40)/.test(o.glow);
  if (o.glow && !tint) {
    const col = o.glow.replace(/,[^,]*\)$/, ',1)'), sil = figTint(key, col);
    const a0 = isTell ? 0.85 : Math.min(0.5, parseFloat(o.glow.split(',')[3]) || 0.35), d = isTell ? 2.2 : 1.4;
    g.save(); g.shadowColor = col; g.shadowBlur = isTell ? 10 : 0;
    for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) { g.save(); g.translate(dx, dy); put(sil, a0 * 0.6); g.restore(); }
    g.restore();
  }
  put(tint ? figTint(key, tint) : im, fadeK);
  if (o.flash && !tint) put(figTint(key, '#fffaf0'), 0.55);
  if (isTell && !tint) { const col = o.glow.replace(/,[^,]*\)$/, ',1)'); put(figTint(key, col), 0.3 + 0.12 * Math.sin((o.t || 0) * 18)); }
  g.restore();
  const hx = ((m.hx - m.fx) * unit * r.sx + r.dx), hy = (m.fy - m.hy) * unit * r.sy + r.dy;
  return { hand: [hx, hy], head, face, s, ai: true, anim: r.n };
}
const animXf = new WeakMap();
const animLast = new WeakMap(); // 残影沿用本体当帧
