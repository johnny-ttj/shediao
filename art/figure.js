// ───────── 绘制人物（分部件骨骼 · 水墨描边 + 明暗） ─────────
// 头身比约 1:6.5：腿 40、躯干 28、颈 3、头高约 14（单位：逻辑像素，y 向上）
const LEN = { th: 20, sh: 20, to: 28, ua: 15, fa: 14, hr: 6.7 };
const HEAD_K = LEN.hr / 8.6;
function drawFigure(g, X, Y, face, s, Pd, st, o) {
  o = o || {};
  const R = D2R, t = o.t || 0, bulk = st.bulk || 1, fem = !!st.female;
  const wind = o.wind || 0, fall = o.fall || 0;
  const fl1 = Pd.fl1 * R, fl2 = Pd.fl2 * R, bl1 = Pd.bl1 * R, bl2 = Pd.bl2 * R;
  const leg = (a1, a2) => { const k = [Math.sin(a1) * LEN.th, -Math.cos(a1) * LEN.th]; return [k, [k[0] + Math.sin(a1 + a2) * LEN.sh, k[1] - Math.cos(a1 + a2) * LEN.sh]]; };
  const LF = leg(fl1, fl2), LB = leg(bl1, bl2);
  const hipY = (Pd.air > 0.5 ? 40 : Math.max(-LF[1][1], -LB[1][1])) + Pd.lift;
  const hip = [0, hipY];
  const breath = Math.sin(t * 2.3);
  const ln = Pd.lean * R; const sp = [Math.sin(ln), Math.cos(ln)]; const pv = [sp[1], -sp[0]];
  const toL = LEN.to + breath * 0.45;
  const neck = [hip[0] + sp[0] * toL, hip[1] + sp[1] * toL];
  const hd = (Pd.lean + Pd.head) * R;
  const head = [neck[0] + Math.sin(hd) * (LEN.hr + 2.4), neck[1] + Math.cos(hd) * (LEN.hr + 2.4)];
  const sh = [neck[0] - sp[0] * 3.6, neck[1] - sp[1] * 3.6 + breath * 0.25];
  const arm = (a1, a2) => { const e = [sh[0] + Math.sin(a1) * LEN.ua, sh[1] - Math.cos(a1) * LEN.ua]; return [e, [e[0] + Math.sin(a1 + a2) * LEN.fa, e[1] - Math.cos(a1 + a2) * LEN.fa]]; };
  const AF = arm(Pd.fa1 * R, Pd.fa2 * R), AB = arm(Pd.ba1 * R, Pd.ba2 * R);
  const flash = o.flash, glow = o.glow;
  const C = c => flash ? '#fffaf0' : c;
  const outline = flash ? 'rgba(255,255,255,.9)' : INK;
  const at = (p, a, b) => [p[0] + pv[0] * a + sp[0] * b, p[1] + pv[1] * a + sp[1] * b]; // 以躯干为坐标系取点
  const ln2 = (a, b) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
  const poly = (pts, fill, lw) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); g.fillStyle = fill; g.fill(); if (lw) { g.lineWidth = lw; g.strokeStyle = outline; g.stroke(); } };
  g.save();
  g.translate(X, Y); g.scale(face * s, -s);
  if (Pd.rot) { const py = o.pivot != null ? o.pivot : 30; g.translate(0, py); g.rotate(Pd.rot * R); g.translate(0, -py); }
  if (o.alpha != null) g.globalAlpha *= o.alpha;
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (glow) { g.shadowColor = glow; g.shadowBlur = 14; }
  const W0 = 7 * bulk, W1 = (fem ? 4.6 : 5.6) * bulk;
  const waist = at(hip, 0, 4);
  // ── 1. 身后：长发、飘带、背负之物
  g.save(); g.translate(head[0], head[1]); g.scale(HEAD_K, HEAD_K); headBack(g, st, t, C, outline, wind, fall); g.restore();
  if (st.backStaff && !o.weapon) { g.strokeStyle = outline; g.lineWidth = 4.6; const a = at(neck, -8, 9), b = at(hip, 9, -12); ln2(a, b); g.strokeStyle = C('#5fb36e'); g.lineWidth = 2.6; ln2(a, b); g.strokeStyle = C('#2f6b3a'); g.lineWidth = 0.9; for (let k = 0.15; k < 1; k += 0.22) { const m = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; g.beginPath(); g.arc(m[0], m[1], 1.4, 0, TAU); g.stroke(); } }
  if (st.gourd) { const c = at(neck, -8, -9); g.fillStyle = C('#9a2a1a'); g.strokeStyle = outline; g.lineWidth = 1.3; g.beginPath(); g.arc(c[0], c[1] - 3, 4.4, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.arc(c[0], c[1] + 3.6, 3, 0, TAU); g.fill(); g.stroke(); }
  // 腰带飘尾（身后）
  { const b0 = at(waist, -W1 + 0.5, 0); const sw = Math.sin(t * 6) * 2, L = 13 + wind * 5;
    g.strokeStyle = outline; g.lineWidth = 4.2; g.beginPath(); g.moveTo(b0[0], b0[1]); g.quadraticCurveTo(b0[0] - 6 - wind * 3, b0[1] - 5 + sw + fall * 3, b0[0] - L * 0.8 - wind * 6, b0[1] - L + sw * 1.5 + fall * 8); g.stroke();
    g.strokeStyle = C(st.sash); g.lineWidth = 2.6; g.stroke();
    g.strokeStyle = outline; g.lineWidth = 3.6; g.beginPath(); g.moveTo(b0[0], b0[1]); g.quadraticCurveTo(b0[0] - 4 - wind * 3, b0[1] - 6 - sw, b0[0] - L * 0.45 - wind * 5, b0[1] - L * 0.9 - sw + fall * 7); g.stroke();
    g.strokeStyle = C(shade(st.sash, -0.2)); g.lineWidth = 2; g.stroke(); }
  // ── 2. 后臂
  drawArm(g, sh, AB, st, true, Pd, C, outline, bulk, t, o);
  if (o.weaponBack) o.weaponBack(g, AB, sh);
  // ── 3. 腿与下摆
  const kB = [hip[0] + LB[0][0], hip[1] + LB[0][1]], fB = [hip[0] + LB[1][0], hip[1] + LB[1][1]];
  const kF = [hip[0] + LF[0][0], hip[1] + LF[0][1]], fF = [hip[0] + LF[1][0], hip[1] + LF[1][1]];
  const flap = (k, f, col, front) => {
    const tgt = st.long ? [f[0], f[1] - 4] : [hip[0] + (k[0] - hip[0]) * 1.02, hip[1] + (k[1] - hip[1]) * 1.02];
    let dx = tgt[0] - waist[0], dy = tgt[1] - waist[1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    let nx = -dy, ny = dx; if (nx * pv[0] + ny * pv[1] < 0) { nx = -nx; ny = -ny; }
    const fl = Math.sin(t * 7 + (front ? 0 : 1.7)) * (0.6 + Math.abs(wind) * 0.8);
    const e = [tgt[0] - wind * (st.long ? 5 : 3) + fl * 0.5, tgt[1] + fall * (st.long ? 8 : 4)];
    const wb = (st.long ? 7.4 : 6.6) * bulk;
    const pts = [at(waist, W1 + 0.6, 0), [e[0] + nx * wb, e[1] + ny * wb], [e[0] - nx * wb * 0.9 + fl, e[1] - ny * wb * 0.9], at(waist, -W1 - 0.4, 0)];
    poly(pts, col, 1.8);
    if (st.trim) { g.strokeStyle = C(st.trim); g.lineWidth = 1.6; ln2(pts[1], pts[2]); }
    // 衣褶
    g.strokeStyle = C(shade(st.robe2 || st.robe, -0.32)); g.lineWidth = 0.9; ln2([waist[0] * 0.5 + e[0] * 0.5 + nx * 2, waist[1] * 0.5 + e[1] * 0.5 + ny * 2], [e[0] + nx * 3, e[1] + ny * 3]);
    return pts;
  };
  const robe2 = st.robe2 || st.robe;
  drawLeg(g, hip, kB, fB, st, true, C, outline, bulk);
  if (!st.long) flap(kB, fB, C(shade(robe2, -0.22)), false);
  drawLeg(g, hip, kF, fF, st, false, C, outline, bulk);
  if (st.long) {
    // 长袍：中幅连接前后两片
    const hemY = Math.min(fF[1], fB[1]) + 4 + fall * 8;
    const xF = Math.max(fF[0], fB[0], kF[0]) + 4 - wind * 4, xB = Math.min(fF[0], fB[0], kB[0]) - 5 - wind * 6;
    poly([at(waist, W1, 0), [xF, hemY + 1], [(xF + xB) / 2, hemY - 1.2 + Math.sin(t * 5) * 0.8], [xB, hemY + 1.5], at(waist, -W1, 0)], C(shade(robe2, -0.14)), 1.8);
    flap(kB, fB, C(shade(robe2, -0.08)), false);
  }
  // ── 4. 颈
  { const nb = at(neck, 0.5, -2), ht = [head[0] - sp[0] * 3, head[1] - sp[1] * 3]; g.strokeStyle = outline; g.lineWidth = 6.6; ln2(nb, ht); g.strokeStyle = C(shade(st.skin, -0.12)); g.lineWidth = 4.2; ln2(nb, ht); }
  // ── 5. 躯干
  const nF = at(neck, 2.6, 0), nB = at(neck, -3.4, 0), wF = at(hip, W1, 2), wB = at(hip, -W1, 2);
  const chestC = at(neck, W0 + (fem ? 1.8 : 1.4), -9), backC = at(neck, -W0 - 1.6, -11);
  const robeC = C(st.robe);
  g.beginPath(); g.moveTo(nF[0], nF[1]); g.quadraticCurveTo(chestC[0], chestC[1], wF[0], wF[1]); g.lineTo(wB[0], wB[1]); g.quadraticCurveTo(backC[0], backC[1], nB[0], nB[1]); g.closePath();
  g.fillStyle = robeC; g.fill(); g.lineWidth = 2; g.strokeStyle = outline; g.stroke();
  // 背光一侧暗部
  if (!flash) {
    const m0 = at(neck, -0.8, -1), m1 = at(hip, -1.2, 2);
    g.beginPath(); g.moveTo(m0[0], m0[1]); g.lineTo(nB[0], nB[1]); g.quadraticCurveTo(backC[0], backC[1], wB[0], wB[1]); g.lineTo(m1[0], m1[1]); g.closePath();
    g.fillStyle = 'rgba(20,12,8,.2)'; g.fill();
    g.strokeStyle = 'rgba(255,250,235,.28)'; g.lineWidth = 1.4; const h0 = at(neck, 3.4, -3), h1 = at(neck, W0 * 0.9, -13); g.beginPath(); g.moveTo(h0[0], h0[1]); g.quadraticCurveTo(chestC[0] - pv[0] * 1.5, chestC[1] - pv[1] * 1.5, h1[0], h1[1]); g.stroke();
  }
  if (st.patch && !flash) { const pc = at(neck, -1.5, -15); g.save(); g.translate(pc[0], pc[1]); g.rotate(-ln + 0.2); g.fillStyle = st.patch; g.fillRect(-2.6, -2.6, 5.2, 5); g.strokeStyle = 'rgba(20,12,8,.5)'; g.lineWidth = 0.6; g.setLineDash([1, 1]); g.strokeRect(-2.6, -2.6, 5.2, 5); g.setLineDash([]); g.restore(); }
  if (st.armor) { g.strokeStyle = C(st.armor); g.lineWidth = 1.1; for (let k = 0; k < 4; k++) { const y = -7 - k * 4.2; ln2(at(neck, -W0 + 1, y), at(neck, W0 - 0.5 - k * 0.2, y)); } g.fillStyle = C(st.armor); for (let k = 0; k < 3; k++) { const c = at(neck, -3 + k * 3.6, -9 - (k % 2) * 4.2); g.fillRect(c[0] - 0.6, c[1] - 0.6, 1.2, 1.2); } }
  if (st.openChest) { const a = at(neck, 0.6, 0.4), b = at(neck, 5.2, -0.5), c = at(neck, 2.6, -12); poly([a, b, c], C(shade(st.skin, -0.06)), 1.2); g.strokeStyle = C(shade(st.skin, -0.35)); g.lineWidth = 0.8; ln2(at(neck, 2.6, -4), at(neck, 3.6, -8)); }
  else {
    // 交领：内领 + 外襟斜线
    g.strokeStyle = C(st.collar || '#e8e0cc'); g.lineWidth = 2.6; ln2(at(neck, -0.6, 0.4), at(neck, 3.8, -6.5));
    g.strokeStyle = outline; g.lineWidth = 0.9; ln2(at(neck, -1.4, -0.4), at(neck, 3.2, -7.4));
    g.strokeStyle = C(st.trim || shade(st.robe, -0.42)); g.lineWidth = st.trim ? 2 : 1.4; const c0 = at(neck, 3.6, -6.5), c1 = at(hip, W1 * 0.55, 5); g.beginPath(); g.moveTo(at(neck, 2.2, 0.2)[0], at(neck, 2.2, 0.2)[1]); g.lineTo(c0[0], c0[1]); g.quadraticCurveTo(at(neck, 2, -14)[0], at(neck, 2, -14)[1], c1[0], c1[1]); g.stroke();
  }
  if (st.kasaya) { g.strokeStyle = outline; g.lineWidth = 6.4; const a = at(neck, 2.5, -1), b = at(hip, -W1, 3); ln2(a, b); g.strokeStyle = C(st.kasaya); g.lineWidth = 4.4; ln2(a, b); }
  if (st.beads) { g.fillStyle = C('#3a2a20'); for (let k = 0; k <= 6; k++) { const u = k / 6; const c = at(neck, -1 + u * (W0 + 0.6) * 1.05, -1 - Math.sin(u * Math.PI) * 9 - u * 3); g.beginPath(); g.arc(c[0], c[1], 1.3, 0, TAU); g.fill(); } }
  // 前片下摆
  if (st.long) flap(kF, fF, C(robe2), true); else flap(kF, fF, C(robe2), true);
  // ── 6. 腰带
  { const a = at(waist, W1 + 0.9, 0), b = at(waist, -W1 - 0.6, 0);
    g.strokeStyle = outline; g.lineWidth = 6; ln2(a, b); g.strokeStyle = C(st.sash); g.lineWidth = 4; ln2(a, b);
    if (st.belt) { g.strokeStyle = C(st.belt); g.lineWidth = 1.8; ln2(at(waist, W1 + 0.8, -1), at(waist, -W1 - 0.5, -1)); const bk = at(waist, W1 - 1, -1); g.fillStyle = C('#b9a06a'); g.fillRect(bk[0] - 1.4, bk[1] - 1.4, 2.8, 2.8); }
    const kn = at(waist, W1 - 0.5, 0.2); g.fillStyle = C(shade(st.sash, -0.15)); g.strokeStyle = outline; g.lineWidth = 1; g.beginPath(); g.ellipse(kn[0], kn[1], 2, 1.6, 0, 0, TAU); g.fill(); g.stroke();
    if (st.ginseng) { const c = at(waist, W1 - 1, -3); g.strokeStyle = C('#d8b060'); g.lineWidth = 2.2; g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(c[0] + 1, c[1] - 6); g.stroke(); g.lineWidth = 0.8; g.beginPath(); g.moveTo(c[0] + 1, c[1] - 6); g.lineTo(c[0] - 1, c[1] - 9); g.moveTo(c[0] + 1, c[1] - 6); g.lineTo(c[0] + 3, c[1] - 9); g.stroke(); }
  }
  // ── 7. 头
  g.save(); g.translate(head[0], head[1]); g.scale(HEAD_K, HEAD_K); headFront(g, st, t, C, outline, o, Pd, wind); g.restore();
  // ── 8. 前臂（护甲肩）
  if (st.armor) { g.fillStyle = C(shade(st.armor, -0.25)); g.strokeStyle = outline; g.lineWidth = 1.3; g.beginPath(); g.ellipse(sh[0] + pv[0] * 1.5, sh[1] - 1.5, 5.2 * bulk, 3.6, Math.atan2(AF[0][1] - sh[1], AF[0][0] - sh[0]), 0, TAU); g.fill(); g.stroke(); }
  drawArm(g, sh, AF, st, false, Pd, C, outline, bulk, t, o);
  if (st.armor) { g.fillStyle = C(st.armor); g.strokeStyle = outline; g.lineWidth = 1.3; g.beginPath(); g.arc(sh[0] + pv[0] * 1.2, sh[1] - 0.5, 3.6 * bulk, 0, TAU); g.fill(); g.stroke(); }
  g.restore();
  return { hand: AF[1], head, hip, face, s };
}
function drawLeg(g, hip, k, f, st, dark, C, outline, bulk) {
  const pc = C(dark ? shade(st.pants, -0.28) : st.pants), bc = C(dark ? shade(st.boot || INK, -0.3) : (st.boot || INK));
  const bt = [k[0] + (f[0] - k[0]) * 0.4, k[1] + (f[1] - k[1]) * 0.4];
  g.strokeStyle = outline; g.lineWidth = 7.6 * bulk + 2.6; g.beginPath(); g.moveTo(hip[0], hip[1]); g.lineTo(k[0], k[1]); g.stroke();
  g.lineWidth = 6.2 * bulk + 2.6; g.beginPath(); g.moveTo(k[0], k[1]); g.lineTo(f[0], f[1]); g.stroke();
  g.strokeStyle = pc; g.lineWidth = 7.6 * bulk; g.beginPath(); g.moveTo(hip[0], hip[1]); g.lineTo(k[0], k[1]); g.stroke();
  g.lineWidth = 6.4 * bulk; g.beginPath(); g.moveTo(k[0], k[1]); g.lineTo(bt[0], bt[1]); g.stroke();
  g.strokeStyle = bc; g.lineWidth = 5.8 * bulk; g.beginPath(); g.moveTo(bt[0] - (f[0] - k[0]) * 0.06, bt[1] - (f[1] - k[1]) * 0.06); g.lineTo(f[0], f[1]); g.stroke();
  // 靴
  g.fillStyle = bc; g.strokeStyle = outline; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(f[0] - 3.4, f[1] + 3); g.lineTo(f[0] - 3.6, f[1] - 1.6); g.lineTo(f[0] + 5.4, f[1] - 1.6); g.quadraticCurveTo(f[0] + 7.6, f[1] - 0.6, f[0] + 5.2, f[1] + 1.6); g.lineTo(f[0] + 0.8, f[1] + 3.2); g.closePath(); g.fill(); g.stroke();
}
function drawArm(g, sh, A, st, back, Pd, C, outline, bulk, t, o) {
  const e = A[0], w = A[1];
  const rc = C(back ? shade(st.robe, -0.3) : st.robe);
  const ex = w[0] - e[0], ey = w[1] - e[1], el = Math.hypot(ex, ey) || 1, ux = ex / el, uy = ey / el;
  const cuff = [e[0] + ex * 0.74, e[1] + ey * 0.74];
  const wa = 6.2 * bulk, wf = 5.2 * bulk;
  g.strokeStyle = outline; g.lineWidth = wa + 2.6; g.beginPath(); g.moveTo(sh[0], sh[1]); g.lineTo(e[0], e[1]); g.stroke();
  g.lineWidth = wf + 2.4; g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(cuff[0], cuff[1]); g.stroke();
  g.strokeStyle = rc; g.lineWidth = wa; g.beginPath(); g.moveTo(sh[0], sh[1]); g.lineTo(e[0], e[1]); g.stroke();
  g.lineWidth = wf; g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(cuff[0], cuff[1]); g.stroke();
  // 手腕
  const skin = C(st.ironHand && Pd.palm > 0.5 ? st.ironHand : st.skin);
  g.strokeStyle = outline; g.lineWidth = 4.4; g.beginPath(); g.moveTo(cuff[0], cuff[1]); g.lineTo(w[0], w[1]); g.stroke();
  g.strokeStyle = skin; g.lineWidth = 2.4; g.stroke();
  if (st.sleeve === 'wide') {
    // 广袖：下垂的袖兜
    let nx = -uy, ny = ux; if (ny > 0) { nx = -nx; ny = -ny; }
    const fl = Math.sin(t * 5 + (back ? 1 : 0)) * 0.8 - (o.wind || 0) * 1.5;
    const pts = [[e[0] + nx * 2, e[1] + ny * 2], [cuff[0] + nx * 6.5 + fl, cuff[1] + ny * 6.5 - 1], [cuff[0] + nx * 4 + ux * 2.5, cuff[1] + ny * 4 + uy * 2.5], [cuff[0] - nx * 3 + ux * 1.4, cuff[1] - ny * 3 + uy * 1.4]];
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.quadraticCurveTo(cuff[0] + nx * 5 - ux * 4, cuff[1] + ny * 5 - uy * 4, pts[1][0], pts[1][1]); g.lineTo(pts[2][0], pts[2][1]); g.lineTo(pts[3][0], pts[3][1]); g.closePath();
    g.fillStyle = rc; g.fill(); g.lineWidth = 1.5; g.strokeStyle = outline; g.stroke();
    if (st.trim) { g.strokeStyle = C(st.trim); g.lineWidth = 1.5; g.beginPath(); g.moveTo(pts[2][0], pts[2][1]); g.lineTo(pts[3][0], pts[3][1]); g.stroke(); }
  } else {
    g.fillStyle = C(shade(st.robe, back ? -0.2 : 0.1)); g.strokeStyle = outline; g.lineWidth = 1.3;
    g.beginPath(); g.ellipse(cuff[0], cuff[1], 3.6 * bulk, 2.6 * bulk, Math.atan2(uy, ux) + Math.PI / 2, 0, TAU); g.fill(); g.stroke();
    if (st.guard) { g.strokeStyle = outline; g.lineWidth = 5.6; const a = [e[0] + ex * 0.42, e[1] + ey * 0.42]; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(cuff[0] - ux * 1.5, cuff[1] - uy * 1.5); g.stroke(); g.strokeStyle = C(back ? shade(st.guard, -0.3) : st.guard); g.lineWidth = 3.6; g.stroke(); }
  }
  if (!back && o.weapon) o.weapon(g, A, sh, C, outline);
  // 手
  const big = Pd.palm > 0.5;
  g.fillStyle = skin; g.strokeStyle = outline; g.lineWidth = 1.4;
  g.beginPath(); if (big) g.ellipse(w[0] + ux * 1.2, w[1] + uy * 1.2, 3.8, 3, Math.atan2(uy, ux), 0, TAU); else g.arc(w[0], w[1], 2.8, 0, TAU); g.fill(); g.stroke();
  if (big) { g.lineWidth = 0.7; g.beginPath(); g.moveTo(w[0] + ux * 2.6 - uy * 1.6, w[1] + uy * 2.6 + ux * 1.6); g.lineTo(w[0] + ux * 4.4 - uy * 0.8, w[1] + uy * 4.4 + ux * 0.8); g.stroke(); }
  if (st.claws && !back) { g.strokeStyle = C('#f4f0e4'); g.lineWidth = 1.2; for (let k = -1; k <= 1; k++) { const a = Math.atan2(uy, ux) + k * 0.38; g.beginPath(); g.moveTo(w[0] + Math.cos(a) * 2.4, w[1] + Math.sin(a) * 2.4); g.quadraticCurveTo(w[0] + Math.cos(a) * 6, w[1] + Math.sin(a) * 6 + 1, w[0] + Math.cos(a + 0.25) * 8.6, w[1] + Math.sin(a + 0.25) * 8.6); g.stroke(); } }
}
// 头部（局部坐标：中心 0,0，半径 8.6，y 向上，+x 为面朝方向）
function headBack(g, st, t, C, outline, wind, fall) {
  const r = 8.6, hair = C(st.hairCol || INK), wv = wind * 6, fv = fall * 6;
  if (st.hair === 'huang') {
    g.fillStyle = hair; g.strokeStyle = outline; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(-5, 3); g.quadraticCurveTo(-15 - Math.sin(t * 3) * 2 - wv, -10 + fv, -11 + Math.sin(t * 2.6) * 3 - wv * 1.4, -27 + fv * 2); g.lineTo(-6 - wv, -23 + fv * 2); g.quadraticCurveTo(-7, -8, -1, -3); g.closePath(); g.fill();
    g.strokeStyle = C(st.band); g.lineWidth = 2.2; for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(-6, 9); g.quadraticCurveTo(-14 - k * 4 - wv, 3 + Math.sin(t * 4 + k) * 4 + fv, -23 - k * 3 - wv * 1.8, -3 + Math.sin(t * 5 + k) * 5 + fv * 1.5); g.stroke(); }
  }
  if (st.hair === 'mei') {
    g.fillStyle = hair; g.beginPath(); g.moveTo(3, 10); g.bezierCurveTo(-28 - wv, 11 + Math.sin(t * 3) * 5, -32 + Math.sin(t * 2) * 6 - wv * 2, -20 + fv, -20 + Math.sin(t * 2.4) * 8 - wv * 2.4, -48 + fv * 2); g.lineTo(-12 - wv * 2, -46 + fv * 2); g.bezierCurveTo(-16, -18, -10, -2, 2, -5); g.closePath(); g.fill();
    g.strokeStyle = hair; g.lineWidth = 1.2; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-6, 4 - k * 4); g.quadraticCurveTo(-22 - k * 3 - wv, -6 - k * 6 + Math.sin(t * 3 + k) * 4, -30 - k * 2 - wv * 2, -18 - k * 8 + Math.sin(t * 2 + k) * 6); g.stroke(); }
  }
  if (st.hair === 'oyf' || st.hair === 'wild') {
    g.fillStyle = hair; g.strokeStyle = outline; g.lineWidth = 1.1; g.beginPath(); g.moveTo(4, 9);
    for (let k = 0; k < 8; k++) { const a = Math.PI * (0.38 + k * 0.15); const rr = r + 6 + (k % 2) * 5 + Math.sin(t * 3 + k) * 1.5; g.lineTo(Math.cos(a) * rr - 2 - wv * (k / 8), Math.sin(a) * rr + (k > 5 ? -4 : 0)); g.lineTo(Math.cos(a + 0.08) * (r + 1) - 2, Math.sin(a + 0.08) * (r + 1)); }
    g.lineTo(-4, -8); g.closePath(); g.fill(); g.stroke();
  }
  if (st.hair === 'hood') { g.fillStyle = C(st.hood); g.strokeStyle = outline; g.lineWidth = 1.6; g.beginPath(); g.moveTo(7, 9); g.quadraticCurveTo(0, 15, -9, 6); g.lineTo(-15 - wv, -16 + fv); g.lineTo(-2, -10); g.closePath(); g.fill(); g.stroke(); }
  if (st.hair === 'scholar2' || st.hair === 'scholar') { g.strokeStyle = C(st.hair === 'scholar' ? '#b08a3a' : '#2f6b5a'); g.lineWidth = 2.2; for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(-6, 8); g.quadraticCurveTo(-16 - wv - k * 3, 4 + Math.sin(t * 3 + k) * 3 + fv, -24 - wv * 1.6 - k * 2, -5 + Math.sin(t * 4 + k) * 3 + fv * 1.4); g.stroke(); } }
  if ((st.hair === 'topknot') && st.band) { g.strokeStyle = C(st.band); g.lineWidth = 2.4; for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(-7, 5); g.quadraticCurveTo(-14 - wv, 3 + Math.sin(t * 5 + k) * 3 + fv, -22 - wv * 1.6 - k * 3, 1 + Math.sin(t * 6 + k) * 4 - k * 3 + fv * 1.4); g.stroke(); } }
  if (st.hair === 'turban') { g.strokeStyle = C(st.turban); g.lineWidth = 3; g.beginPath(); g.moveTo(-8, 4); g.quadraticCurveTo(-15 - wv, -2 + Math.sin(t * 5) * 2, -18 - wv, -8 + fv); g.stroke(); }
}
function headFront(g, st, t, C, outline, o, Pd, wind) {
  const r = 8.6, hair = C(st.hairCol || INK), fem = !!st.female;
  const sk = C(st.skin);
  // 脸型：后脑 → 额 → 鼻 → 下巴 → 下颌
  g.fillStyle = sk; g.strokeStyle = outline; g.lineWidth = 1.9;
  g.beginPath(); g.moveTo(-8.4, 1); g.bezierCurveTo(-8.8, 8.6, -2, 10.4, 1.8, 9.8); g.bezierCurveTo(7, 9.2, 9.2, 5.2, 8.8, 1.8);
  if (fem) { g.lineTo(9.3, -0.8); g.lineTo(8.5, -1.8); g.quadraticCurveTo(8.4, -6, 4.6, -8); g.quadraticCurveTo(1, -9, -2.4, -6.6); }
  else { g.lineTo(9.8, -1.2); g.lineTo(8.7, -2.4); g.quadraticCurveTo(8.8, -6.8, 5.4, -8.8); g.quadraticCurveTo(1.2, -10, -2.6, -7.4); }
  g.quadraticCurveTo(-6.8, -5.6, -8.4, 1); g.closePath(); g.fill(); g.stroke();
  if (!o.flash) {
    g.fillStyle = 'rgba(110,60,30,.16)'; g.beginPath(); g.ellipse(-4.4, -1.6, 3.8, 6.2, 0.2, 0, TAU); g.fill();
    if (fem || st.blush) { g.fillStyle = 'rgba(232,110,110,.32)'; g.beginPath(); g.ellipse(4.4, -2.8, 2.3, 1.3, 0, 0, TAU); g.fill(); }
  }
  // 耳
  g.fillStyle = sk; g.lineWidth = 1.1; g.beginPath(); g.ellipse(-1.8, -0.8, 1.7, 2.5, 0, 0, TAU); g.fill(); g.stroke();
  // 眼
  const hurt = Pd && Pd.head < -8;
  if (st.blind) { g.fillStyle = C('#f2efe8'); g.beginPath(); g.ellipse(5.2, 0.6, 1.9, 1, 0, 0, TAU); g.fill(); g.strokeStyle = C(INK); g.lineWidth = 1.1; g.beginPath(); g.moveTo(3.1, 1.5); g.quadraticCurveTo(5.2, 2.4, 7.2, 1.2); g.stroke(); }
  else if (hurt) { g.strokeStyle = C(INK); g.lineWidth = 1.3; g.beginPath(); g.moveTo(3.4, 1.6); g.lineTo(5.4, 0.6); g.lineTo(7.2, 1.6); g.stroke(); }
  else {
    g.fillStyle = C('#fbf7ee'); g.beginPath(); g.ellipse(5.2, 0.6, fem ? 2.1 : 1.9, fem ? 1.35 : 1.1, 0, 0, TAU); g.fill();
    g.fillStyle = C(INK); g.beginPath(); g.arc(5.8, 0.5, fem ? 1.2 : 1, 0, TAU); g.fill();
    if (!o.flash) { g.fillStyle = '#fff'; g.beginPath(); g.arc(6.1, 0.9, 0.35, 0, TAU); g.fill(); }
    g.strokeStyle = C(INK); g.lineWidth = 1.4; g.beginPath(); g.moveTo(3, 1.5); g.quadraticCurveTo(5.2, 2.5, 7.3, 1.2); if (fem) g.lineTo(7.9, 1.9); g.stroke();
  }
  // 眉
  g.strokeStyle = C(st.old ? st.hairCol : INK); g.lineWidth = st.brow === 'thin' ? 0.9 : st.brow === 'angry' ? 1.7 : 1.5;
  g.beginPath();
  if (st.brow === 'angry') { g.moveTo(2.6, 4.6); g.lineTo(7.6, 2.8); }
  else if (st.brow === 'thin') { g.moveTo(2.8, 3.6); g.quadraticCurveTo(5.2, 5, 7.6, 3.6); }
  else { g.moveTo(2.6, 3.6); g.quadraticCurveTo(5, 4.6, 7.6, 3.8); }
  g.stroke();
  // 口
  if (st.lips || fem) { g.fillStyle = C(st.lips || '#c8505a'); g.beginPath(); g.ellipse(7.2, -4.7, 1.1, 0.65, 0, 0, TAU); g.fill(); }
  else { g.strokeStyle = C('#6a3424'); g.lineWidth = 1; g.beginPath(); g.moveTo(5.6, st.smirk ? -5.1 : -4.8); g.quadraticCurveTo(6.8, -4.9, 8, st.smirk ? -4.1 : -4.6); g.stroke(); }
  if (st.old && !o.flash) { g.strokeStyle = 'rgba(80,40,20,.45)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(3, 6.2); g.lineTo(6.5, 6); g.moveTo(7.6, -2.6); g.quadraticCurveTo(6.6, -3.6, 6.8, -5.4); g.stroke(); }
  if (st.mask) { g.fillStyle = C(st.mask); g.beginPath(); g.moveTo(9.4, -1.6); g.lineTo(-1.6, -1.6); g.lineTo(0, -8); g.quadraticCurveTo(6, -10.4, 8.6, -6); g.closePath(); g.fill(); }
  // 胡须
  if (st.beard) {
    const bc = C(st.beard), sw = Math.sin(t * 2.4) * 1 - (wind || 0) * 1.5;
    g.fillStyle = bc; g.strokeStyle = bc;
    switch (st.beardType) {
      case 'long': g.beginPath(); g.moveTo(8.4, -3.4); g.quadraticCurveTo(9, -9, 6.2 + sw, -18); g.quadraticCurveTo(4.6 + sw, -22, 3.2 + sw * 1.4, -24); g.quadraticCurveTo(3.4, -14, 1, -7.4); g.quadraticCurveTo(4.6, -8.6, 8.4, -3.4); g.fill(); g.lineWidth = 1.2; g.beginPath(); g.moveTo(9, -3); g.quadraticCurveTo(7, -4.4, 4.4, -6.4); g.stroke(); break;
      case 'full': g.beginPath(); g.moveTo(9.2, -3); g.quadraticCurveTo(9.8, -9, 6 + sw, -14); g.quadraticCurveTo(1, -15, -3, -9); g.quadraticCurveTo(-5, -5, -4, -1); g.quadraticCurveTo(-1, -6, 3, -6.4); g.quadraticCurveTo(6.6, -6, 9.2, -3); g.fill(); break;
      case 'goatee': g.beginPath(); g.moveTo(7.4, -6.6); g.quadraticCurveTo(7.6, -11, 5 + sw * 0.5, -14); g.quadraticCurveTo(4.6, -10, 4, -8); g.closePath(); g.fill(); g.lineWidth = 1.1; g.beginPath(); g.moveTo(9.2, -3.2); g.quadraticCurveTo(7.6, -3.8, 6.2, -5.4); g.stroke(); break;
      case 'stub': if (!o.flash) { g.fillStyle = 'rgba(30,20,15,.35)'; g.beginPath(); g.moveTo(8.6, -3); g.quadraticCurveTo(8.8, -7, 5.4, -8.8); g.quadraticCurveTo(1.2, -10, -2.6, -7.4); g.quadraticCurveTo(1, -6, 3, -3.6); g.closePath(); g.fill(); } break;
    }
  }
  // 前发 / 冠帽
  g.fillStyle = hair; g.strokeStyle = outline; g.lineWidth = 1.5;
  const cap = (a0, a1, rr) => { g.beginPath(); g.arc(-0.2, 0.6, rr || r + 0.6, Math.PI * a0, Math.PI * a1); g.closePath(); g.fill(); };
  switch (st.hair) {
    case 'topknot': case 'topknot2':
      cap(0.16, 1.08); g.beginPath(); g.arc(-2, r + 3.4, 4.2, 0, TAU); g.fill(); g.stroke();
      if (st.band && st.hair === 'topknot') { g.strokeStyle = C(st.band); g.lineWidth = 2.4; g.beginPath(); g.arc(-0.2, 0.6, r + 0.2, Math.PI * 0.22, Math.PI * 0.95); g.stroke(); g.lineWidth = 1.8; g.beginPath(); g.arc(-2, r + 2, 3.4, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      break;
    case 'huang':
      cap(0.14, 1.1, r + 0.9);
      g.beginPath(); g.arc(-4.4, r + 1.6, 4.8, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.arc(3.2, r + 2.4, 3.6, 0, TAU); g.fill(); g.stroke();
      g.strokeStyle = C('#d8a93a'); g.lineWidth = 1.2; g.beginPath(); g.moveTo(-9, r + 4); g.lineTo(4, r + 0.4); g.stroke();
      g.fillStyle = C('#e2b440'); g.beginPath(); g.arc(4.4, r + 0.3, 1.5, 0, TAU); g.fill(); g.fillStyle = C(st.band); g.beginPath(); g.arc(-7.6, r - 0.6, 2.1, 0, TAU); g.fill(); g.beginPath(); g.arc(1, r + 4.6, 1.5, 0, TAU); g.fill();
      g.fillStyle = hair; g.beginPath(); g.moveTo(-0.6, 6); g.quadraticCurveTo(1.4, -2, -0.4, -7); g.lineTo(-1.8, -6); g.quadraticCurveTo(-0.4, 0, -2.4, 5.2); g.closePath(); g.fill();
      break;
    case 'mei': cap(0.08, 1.22, r + 1.2); g.beginPath(); g.moveTo(7.6, 5); g.quadraticCurveTo(10, -2, 8, -8); g.lineTo(7, -6); g.quadraticCurveTo(8, -1, 6, 4); g.closePath(); g.fill(); break;
    case 'helmet':
      g.fillStyle = C(st.helm); g.beginPath(); g.moveTo(-r - 2.4, 2.4); g.quadraticCurveTo(-r, r + 4, 1, r + 9); g.quadraticCurveTo(r, r + 3, r + 2, 2.4); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = C('#7a5a3a'); g.fillRect(-r - 3, 1, 2 * r + 6, 3.4); g.strokeRect(-r - 3, 1, 2 * r + 6, 3.4);
      g.fillStyle = C(st.helm); g.beginPath(); g.moveTo(-r - 2, 1); g.lineTo(-r - 4, -7); g.lineTo(-r + 3, -6); g.lineTo(-r + 3, 1); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = C(st.plume); g.lineWidth = 2.8; g.beginPath(); g.moveTo(1, r + 9); g.quadraticCurveTo(-7, r + 17, -13 - (wind || 0) * 5, r + 10 + Math.sin(t * 6) * 2); g.stroke();
      break;
    case 'helmet2':
      g.fillStyle = C(st.helm); g.beginPath(); g.arc(-0.2, 1.2, r + 2.2, Math.PI * 0.02, Math.PI * 0.98); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-r - 2.6, 1.2); g.lineTo(-r - 3.4, -7); g.lineTo(-r + 3, -7); g.lineTo(-r + 3.4, 1.2); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = C('#c9962a'); g.lineWidth = 1.4; g.beginPath(); g.arc(-0.2, 1.2, r + 0.6, Math.PI * 0.08, Math.PI * 0.92); g.stroke();
      g.fillStyle = C('#c9962a'); g.beginPath(); g.arc(0, r + 3.6, 2, 0, TAU); g.fill();
      break;
    case 'turban':
      g.fillStyle = C(st.turban); g.beginPath(); g.ellipse(-1, 4.4, r + 2.6, 6, 0, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(-2, 8.4, r - 1, 4, 0, 0, TAU); g.fill(); g.stroke();
      g.strokeStyle = C(shade(st.turban, -0.3)); g.lineWidth = 0.8; g.beginPath(); g.moveTo(-8, 2.4); g.quadraticCurveTo(0, 6, 9, 3); g.stroke();
      break;
    case 'hat':
      cap(0.1, 1.05); g.fillStyle = C(st.hat); g.beginPath(); g.moveTo(-7, 4); g.lineTo(6, 4); g.lineTo(5, 14); g.lineTo(-6, 14); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = C(st.hat); g.lineWidth = 2.4; g.beginPath(); g.moveTo(-6, 9); g.lineTo(-19, 11 + Math.sin(t * 3) * 1.5); g.moveTo(5, 9); g.lineTo(13, 10); g.stroke();
      if (st.trim) { g.fillStyle = C(st.trim); g.fillRect(-1.6, 7, 3.2, 2.6); }
      break;
    case 'bald': if (!o.flash) { g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(1.5, 6.6, 3.4, 1.6, -0.4, 0, TAU); g.fill(); } if (st.shine) { g.fillStyle = hair; g.beginPath(); g.arc(-4, 0, 3.6, Math.PI * 0.6, Math.PI * 1.4); g.fill(); } break;
    case 'hood': g.fillStyle = C(st.hood); cap(0.04, 1.16, r + 1.6); g.stroke(); break;
    case 'band': cap(0.2, 1.05); g.strokeStyle = C('#a3201a'); g.lineWidth = 2.2; g.beginPath(); g.arc(-0.2, 0.6, r, Math.PI * 0.25, Math.PI * 0.95); g.stroke(); break;
    case 'old': cap(0.28, 1.06); g.beginPath(); g.arc(-2, r + 2.4, 3.8, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = C(shade(st.hairCol, -0.25)); g.lineWidth = 0.7; g.beginPath(); g.moveTo(-6, 5); g.quadraticCurveTo(-2, 8.6, 3, 8.4); g.stroke(); break;
    case 'scholar': cap(0.2, 1.05); g.fillStyle = C(st.hat); g.beginPath(); g.moveTo(-6.5, 5); g.lineTo(6, 5); g.lineTo(5, 14); g.lineTo(-6, 14); g.closePath(); g.fill(); g.stroke(); g.fillStyle = C('#b08a3a'); g.fillRect(-1.5, 9, 3, 2.4); break;
    case 'scholar2': cap(0.2, 1.1); g.fillStyle = C(st.hat); g.beginPath(); g.moveTo(-7, 5); g.lineTo(6, 5); g.lineTo(3.4, 14.4); g.lineTo(-5, 14.4); g.closePath(); g.fill(); g.stroke(); g.fillStyle = C('#9fd3b8'); g.beginPath(); g.arc(-0.6, 9, 1.5, 0, TAU); g.fill(); break;
    case 'lama': g.fillStyle = C(st.hat); g.beginPath(); g.moveTo(-r - 1.4, 3); g.quadraticCurveTo(-6, 22, 2, 26); g.quadraticCurveTo(9, 27, 13, 22); g.quadraticCurveTo(7, 22, 6, 14); g.quadraticCurveTo(8, 8, r + 1.4, 3); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = C(shade(st.hat, -0.3)); g.lineWidth = 0.9; g.beginPath(); g.moveTo(-6, 8); g.quadraticCurveTo(0, 18, 8, 22); g.stroke(); g.fillStyle = C('#a3201a'); g.fillRect(-r - 1.4, 2, 2 * r + 2.8, 2.6); break;
    case 'oyf': cap(0.16, 1.05, r + 1); g.strokeStyle = C(st.band); g.lineWidth = 2.4; g.beginPath(); g.arc(-0.2, 0.6, r + 0.3, Math.PI * 0.15, Math.PI * 0.95); g.stroke(); break;
    case 'wild': cap(0.12, 1.05, r + 1.2); break;
  }
  if (st.bangs) { g.strokeStyle = hair; g.lineWidth = 1.3; g.beginPath(); g.moveTo(2, 9.4); g.quadraticCurveTo(5, 8, 5.6, 5); g.moveTo(4.4, 9); g.quadraticCurveTo(7.6, 7.6, 8, 5.4); g.stroke(); }
}
