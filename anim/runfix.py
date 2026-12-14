#!/usr/bin/env python3
"""跑步帧后处理（cut.py 之后运行）：python3 runfix.py [ids…] [--nofill]
1) 以躯干（头+胸）为锚点对齐 x、以脚底对齐 y（原来用双脚中点，脚分得越开身体晃得越远）
2) 循环顺序：暴力搜最平滑的环，并用「最低脚相对躯干后移」判定跑向，起点转到脚分得最开的一帧
3) 相邻帧之间用光流补一帧中间帧（4→8、6→12、8→16 帧），去掉「跳帧」感
4) 写 meta：每帧 b（起伏 0..1，随腿张开度）、run_0.rc（一个完整周期对应的源图像素，按步幅算，用于按位移驱动相位）
原始帧存 anim/frames-raw/<id>/，重切图后需先删 frames-raw/<id>。"""
import os, sys, json, itertools, shutil
import numpy as np, cv2
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); os.chdir(here)
args = [a for a in sys.argv[1:] if not a.startswith('--')]; NOFILL = '--nofill' in sys.argv
meta = json.load(open('frames/meta.json'))
RAWM = json.load(open('frames-raw/meta.json')) if os.path.exists('frames-raw/meta.json') else {}
os.makedirs('frames-raw', exist_ok=True)
PAD = 8
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
QMAX = float(os.environ.get('QMAX', '0.12')); QS = []

def load_raw(cid):
    n = 0; fr = []
    if not os.path.isdir(f'frames-raw/{cid}'):
        os.makedirs(f'frames-raw/{cid}')
        for k in sorted(k for k in meta if k.startswith(cid + '@run_')):
            nm = k.split('@')[1]; shutil.copy(f'frames/{cid}/{nm}.webp', f'frames-raw/{cid}/{nm}.webp'); RAWM[k] = meta[k]
        for nm in ('idle_0',):
            k = f'{cid}@{nm}'
            if k in meta: RAWM[k] = meta[k]
    while f'{cid}@run_{n}' in RAWM: 
        im = np.asarray(Image.open(f'frames-raw/{cid}/run_{n}.webp').convert('RGBA')); fr.append((im, RAWM[f'{cid}@run_{n}'])); n += 1
    return fr

def cx(a, lo, hi, y0, H):
    r = a[int(y0 + H * lo):max(int(y0 + H * hi), int(y0 + H * lo) + 1)]; yy, xx = np.nonzero(r); return xx.mean() if len(xx) else np.nan

def feat(im):
    a = im[..., 3] > 40; ys, xs = np.nonzero(a); y0, y1 = ys.min(), ys.max(); H = y1 - y0
    anchor = 0.5 * (cx(a, 0, .18, y0, H) + cx(a, .25, .6, y0, H))
    band = a[int(y1 - H * .12):y1 + 1]; bx = np.nonzero(band.any(axis=0))[0]
    low = a[max(0, y1 - max(2, int(H * .025))):y1 + 1]; lx = np.nonzero(low.any(axis=0))[0]
    return dict(anchor=anchor, bottom=y1, h=H, w=xs.max() - xs.min(), spread=bx.max() - bx.min(), lowx=lx.mean() - anchor)

def process(cid):
    fr = load_raw(cid)
    if len(fr) < 3: print(cid, 'skip: run frames', len(fr)); return
    F = [feat(im) for im, _ in fr]; Hm = np.median([f['h'] for f in F]); Am = np.median([f['w'] / f['h'] for f in F]); keep = []
    # 同一套里与其余帧「形状」差太多的（蹲伏/飞扑/兵器横着）= 抽到了别的动作，剔除
    sm = []
    for im, _ in fr:
        a_ = (im[..., 3] > 40); ys, xs = np.nonzero(a_); c_ = np.zeros((256, 160), np.float32)
        sub = a_[ys.min():ys.max() + 1, xs.min():xs.max() + 1].astype(np.float32); sub = cv2.resize(sub, (int(max(1, sub.shape[1] * 220 / sub.shape[0])), 220))
        w_ = min(160, sub.shape[1]); c_[:220, :w_] = sub[:, :w_]; sm.append(cv2.resize(c_, None, fx=.25, fy=.25))
    md = [np.mean([np.abs(sm[i] - sm[j]).mean() for j in range(len(fr)) if j != i]) for i in range(len(fr))]; mmed = np.median(md)
    for i, f in enumerate(F):
        why = None
        if f['h'] < Hm * 0.88: why = 'h %d vs %d' % (f['h'], Hm)
        elif f['w'] / f['h'] > Am * 1.3: why = 'aspect %.2f vs %.2f' % (f['w'] / f['h'], Am)
        elif len(fr) >= 5 and md[i] > mmed * 1.9: why = 'shape %.3f vs %.3f' % (md[i], mmed)
        if why: print('  drop outlier run_%d (%s)' % (i, why)); continue
        keep.append(i)
    fr = [fr[i] for i in keep]; F = [F[i] for i in keep]; N = len(fr)
    # 目标躯干偏移 c：与 idle_0 对齐（有的话），否则取各帧均值，保证 idle↔run 不跳
    rel = [f['anchor'] - m['fx'] for f, (im, m) in zip(F, fr)]
    if f'{cid}@idle_0' in RAWM or f'{cid}@idle_0' in meta:
        mi = meta[f'{cid}@idle_0']; ii = np.asarray(Image.open(f'frames/{cid}/idle_0.webp').convert('RGBA')); c = feat(ii)['anchor'] - mi['fx']
        c = float(np.clip(c, min(rel) - 10, max(rel) + 10))
    else: c = float(np.mean(rel))
    # 公共画布：锚点放 CXa，脚底放 B
    L = max(f['anchor'] for f in F) + 4; R_ = max(im.shape[1] - f['anchor'] for (im, _), f in zip(fr, F)) + 4; T_ = max(f['bottom'] for f in F) + 4; Bm = max(im.shape[0] - f['bottom'] for (im, _), f in zip(fr, F)) + 4
    CXa = int(round(L)); W = int(CXa + R_); B = int(T_); Hh = int(T_ + Bm)
    can = []; hand = []
    for (im, m), f in zip(fr, F):
        cv = np.zeros((Hh, W, 4), np.uint8); ox = int(round(CXa - f['anchor'])); oy = int(B - f['bottom'])
        y0 = oy; x0 = ox; cv[y0:y0 + im.shape[0], x0:x0 + im.shape[1]] = im[:Hh - y0 if y0 + im.shape[0] > Hh else None, :W - x0 if x0 + im.shape[1] > W else None] if False else 0
        hh, ww = im.shape[:2]; ys0 = max(0, y0); xs0 = max(0, x0); ye = min(Hh, y0 + hh); xe = min(W, x0 + ww)
        cv[ys0:ye, xs0:xe] = im[ys0 - y0:ye - y0, xs0 - x0:xe - x0]
        can.append(cv); hand.append((m['hx'] + ox, m['hy'] + oy))
    def small(cv): return cv2.resize(cv.astype(np.float32) * (cv[..., 3:4] / 255.0 if False else 1), None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA)
    SM = []
    for cv in can:
        p = cv.astype(np.float32); p[..., :3] *= p[..., 3:4] / 255.0; SM.append(cv2.resize(p, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA))
    D = np.zeros((N, N))
    for i in range(N):
        for j in range(N): D[i, j] = np.abs(SM[i] - SM[j]).mean()
    def cost(o): return sum(D[o[k], o[(k + 1) % N]] for k in range(N))
    best = min(((0,) + p for p in itertools.permutations(range(1, N))), key=cost); orig = tuple(range(N))
    order = best if cost(best) < cost(orig) * 0.9 else orig
    # 跑向：最低脚相对躯干「后移的步数」应多于「前移」
    def dirscore(o): return sum(np.sign(F[o[(k + 1) % N]]['lowx'] - F[o[k]]['lowx']) for k in range(N))
    if dirscore(order) > 0: order = (order[0],) + tuple(reversed(order[1:]))
    st = int(np.argmax([F[i]['spread'] for i in order])); order = order[st:] + order[:st]
    print('  %s N=%d cost orig %.2f -> %.2f, order %s, dir %d' % (cid, N, cost(orig), cost(order), order, dirscore(order)))
    # 近重复帧（与前一帧几乎一样）剔除
    ds = [D[order[k], order[(k + 1) % N]] for k in range(N)]; med = np.median(ds)
    o2 = [order[0]]
    for k in range(1, N):
        if D[o2[-1], order[k]] < 0.3 * med and len(o2) + (N - k - 1) >= 3: print('  drop near-duplicate', order[k]); continue
        o2.append(order[k])
    order = tuple(o2); N = len(order)
    seq = [(can[i], hand[i]) for i in order]; sp = [F[i]['spread'] for i in order]
    out = []  # (canvas, hand, spread)
    for k in range(N):
        A, hA = seq[k]; Bc, hB = seq[(k + 1) % N]
        out.append((A, hA, sp[k]))
        if NOFILL: continue
        gA = cv2.cvtColor(np.where(A[..., 3:4] > 40, A[..., :3], 128).astype(np.uint8), cv2.COLOR_RGB2GRAY); gB = cv2.cvtColor(np.where(Bc[..., 3:4] > 40, Bc[..., :3], 128).astype(np.uint8), cv2.COLOR_RGB2GRAY)
        def fin(cv, g): return (0.5 * g.astype(np.float32) + 0.5 * cv2.GaussianBlur(cv[..., 3].astype(np.float32), (0, 0), 3)).astype(np.uint8)
        gA2, gB2 = fin(A, gA), fin(Bc, gB)
        f01 = dis.calc(gA2, gB2, None); f10 = dis.calc(gB2, gA2, None)
        gy, gx = np.mgrid[0:Hh, 0:W].astype(np.float32)
        def pm(c): p = c.astype(np.float32); p[..., :3] *= p[..., 3:4] / 255.0; return p
        wa = cv2.remap(pm(A), gx - .5 * f01[..., 0], gy - .5 * f01[..., 1], cv2.INTER_LINEAR, borderValue=0)
        wb = cv2.remap(pm(Bc), gx - .5 * f10[..., 0], gy - .5 * f10[..., 1], cv2.INTER_LINEAR, borderValue=0)
        qa = (wa[..., 3] > 127); qb = (wb[..., 3] > 127); q = (qa ^ qb).sum() / max(1, (qa | qb).sum())
        if q > QMAX: print('   pair %d->%d: mismatch %.2f > %.2f, no in-between' % (k, (k + 1) % N, q, QMAX)); continue
        QS.append(q); print('   pair %d->%d q=%.3f' % (k, (k + 1) % N, q))
        M = 0.5 * (wa + wb); al = M[..., 3]; rgb = M[..., :3] / np.maximum(al[..., None], 1) * 255.0
        al2 = np.clip((al - 255 * .30) / (255 * .5), 0, 1) * 255
        mid = np.dstack([np.clip(rgb, 0, 255), al2]).astype(np.uint8)
        a_ = mid[..., 3] > 40
        if a_.any():
            bot = np.nonzero(a_.any(axis=1))[0].max(); sh = B - bot
            if sh: mid = np.roll(mid, sh, axis=0)
        out.append((mid, ((hA[0] + hB[0]) / 2, (hA[1] + hB[1]) / 2), (sp[k] + sp[(k + 1) % N]) / 2))
    M2 = len(out)
    spr = np.array([o[2] for o in out], float); spr = 0.25 * np.roll(spr, 1) + 0.5 * spr + 0.25 * np.roll(spr, -1)
    bb = (spr - spr.min()) / max(1e-6, spr.max() - spr.min())
    # 周期距离：2 步，每步≈最大张腿宽度
    top2 = sorted(sp)[-2:]; rc = float(np.clip(2 * np.mean(top2), 200, 440))
    for k in [k for k in meta if k.startswith(cid + '@run_')]: del meta[k]
    for f in os.listdir(f'frames/{cid}'):
        if f.startswith('run_'): os.remove(f'frames/{cid}/{f}')
    tot = 0
    for n, (cv, (hx, hy), _) in enumerate(out):
        a_ = cv[..., 3] > 8; ys, xs = np.nonzero(a_)
        x0 = max(0, xs.min() - 2); x1 = min(W, xs.max() + 3); y0 = max(0, ys.min() - 2); y1 = min(Hh, B + 1 + 4)
        sub = cv[y0:y1, x0:x1]; im = Image.fromarray(sub, 'RGBA')
        p = f'frames/{cid}/run_{n}.webp'; im.save(p, 'WEBP', quality=70, alpha_quality=55, method=6); tot += os.path.getsize(p)
        mt = {'w': im.width, 'h': im.height, 'fx': round(CXa - x0 - c, 1), 'fy': B + 1 - y0, 'hx': int(round(hx - x0)), 'hy': int(round(hy - y0)), 'bodyH': 230, 'b': round(float(bb[n]), 3)}
        if n == 0: mt['rc'] = round(rc, 1)
        meta[f'{cid}@run_{n}'] = mt
    print('  %s: %d -> %d run frames, %d B, rc %.0f, c %.1f' % (cid, len(fr), M2, tot, rc, c))

ids = args or sorted({k.split('@')[0] for k in meta if '@run_' in k})
for cid in ids: print(cid); process(cid)
def _j(o):
    if isinstance(o, (np.integer,)): return int(o)
    if isinstance(o, (np.floating,)): return float(o)
    raise TypeError(type(o))
for fn, obj in (('frames/meta.json', meta), ('frames-raw/meta.json', RAWM)):
    s_ = json.dumps(obj, separators=(',', ':'), default=_j); open(fn + '.tmp', 'w').write(s_); os.replace(fn + '.tmp', fn)
