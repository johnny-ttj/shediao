#!/usr/bin/env python3
"""新角色 AI 精灵流水线：灰底双姿势图 → 抠图 → 自动分左右 → 以 idle 高度归一到 256 → 墨色描边 → web/<id>_{idle,atk}.webp + meta.json
用法：python3 pipeline.py id [id...]   （配置见 sheets.json：{id: {src, flip_idle, flip_atk}}）"""
import sys, os, json, shutil
import numpy as np
from PIL import Image, ImageOps, ImageFilter
os.chdir(os.path.dirname(os.path.abspath(__file__)))
from cutgray import key_gray
CFG = json.load(open('sheets.json', encoding='utf-8'))
REF_H, PAD = 256, 8
def outline(im, r_in=1.5, r_out=4, strength=0.55, color=(38, 30, 26)):
    a = np.asarray(im).astype(np.float32); al = a[..., 3] / 255
    dil = np.asarray(Image.fromarray((al * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(r_out * 2 + 1)))
    dil = np.asarray(Image.fromarray(dil).filter(ImageFilter.GaussianBlur(r_in))).astype(np.float32) / 255
    ring = np.clip(dil - al, 0, 1) * strength
    outA = al + ring * (1 - al)
    w = al / np.maximum(outA, 1e-6)
    rgb = a[..., :3] * w[..., None] + np.array(color, np.float32) * (1 - w[..., None])
    return Image.fromarray(np.dstack([rgb, outA * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
def components_split(alpha):
    cols = (alpha > 30).sum(axis=0)
    W = len(cols); lo, hi = int(W * 0.3), int(W * 0.7)
    best, bx = None, W // 2
    # 在中间区域找最长的空列段
    run = 0; start = 0
    for x in range(lo, hi):
        if cols[x] <= 1:
            if run == 0: start = x
            run += 1
            if best is None or run > best: best, bx = run, start + run // 2
        else: run = 0
    if best is None:  # 没有完全空的列：取最少像素的列
        bx = lo + int(np.argmin(cols[lo:hi]))
    return bx
meta = json.load(open('web/meta.json', encoding='utf-8'))
for cid in sys.argv[1:]:
    c = CFG[cid]
    keyed = key_gray(c['src'])
    keyed.save(f'src/{cid}-sheet-keyed.png')
    if c.get('drop_small'):  # 去掉零散小块（飘落花瓣等），否则描边后像一个个小方块
        arr = np.asarray(keyed).copy(); m = arr[..., 3] > 0
        from collections import deque
        seen = np.zeros_like(m); H2, W2 = m.shape
        for y0, x0 in zip(*np.nonzero(m)):
            if seen[y0, x0]: continue
            q = deque([(y0, x0)]); seen[y0, x0] = True; pts = []
            while q:
                y, x = q.popleft(); pts.append((y, x))
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        ny, nx = y + dy, x + dx
                        if 0 <= ny < H2 and 0 <= nx < W2 and m[ny, nx] and not seen[ny, nx]: seen[ny, nx] = True; q.append((ny, nx))
            if len(pts) < c['drop_small']:
                pa = np.array(pts); arr[pa[:, 0], pa[:, 1], 3] = 0
        keyed = Image.fromarray(arr, 'RGBA')
    a = np.asarray(keyed)[..., 3]
    sx = c.get('split') or components_split(a)
    crops = []
    for i, (x0, x1) in enumerate([(0, sx), (sx, keyed.width)]):
        cc = keyed.crop((x0, 0, x1, keyed.height)); aa = np.asarray(cc)[..., 3]
        ys, xs = np.where(aa > 30)
        cc = cc.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
        if c.get('drop_small'):  # 分割线切下的另一姿势残片
            ar = np.asarray(cc).copy(); mm = ar[..., 3] > 0
            from collections import deque
            sn = np.zeros_like(mm); H3, W3 = mm.shape
            for y0, x0 in zip(*np.nonzero(mm)):
                if sn[y0, x0]: continue
                q = deque([(y0, x0)]); sn[y0, x0] = True; pts = []
                while q:
                    y, x = q.popleft(); pts.append((y, x))
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            ny, nx = y + dy, x + dx
                            if 0 <= ny < H3 and 0 <= nx < W3 and mm[ny, nx] and not sn[ny, nx]: sn[ny, nx] = True; q.append((ny, nx))
                if len(pts) < 60:
                    pa = np.array(pts); ar[pa[:, 0], pa[:, 1], 3] = 0
            cc = Image.fromarray(ar, 'RGBA'); aa = ar[..., 3]
            ys, xs = np.where(aa > 30)
            cc = cc.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
        if (i == 0 and c.get('flip_idle')) or (i == 1 and c.get('flip_atk')): cc = ImageOps.mirror(cc)
        crops.append(cc)
    # 归一化高度按"身体"算：从上往下第一行不透明宽度 ≥ 18px 的位置（忽略高举的枪尖、叉尖等细长兵器）
    a0 = np.asarray(crops[0])[..., 3] > 60
    wide = np.where(a0.sum(axis=1) >= 18)[0]
    body_top = int(wide.min()) if len(wide) else 0
    k = REF_H / (crops[0].height - body_top)
    for i, cc in enumerate(crops):
        pose = 'idle' if i == 0 else 'atk'
        cc = cc.resize((max(1, round(cc.width * k)), max(1, round(cc.height * k))), Image.LANCZOS)
        al = np.asarray(cc)[..., 3] > 40
        rows = np.where(al.any(axis=1))[0]; bottom = int(rows.max())
        band = al[max(0, bottom - int(REF_H * 0.09)):bottom + 1]
        xs = np.where(band.any(axis=0))[0]; fx = float((xs.min() + xs.max()) / 2)
        cols = np.where(al.any(axis=0))[0]; rx = int(cols.max())
        ys = np.where(al[:, max(0, rx - 6):rx + 1].any(axis=1))[0]; hy = float(ys.mean())
        pad = Image.new('RGBA', (cc.width + 2 * PAD, cc.height + 2 * PAD), (0, 0, 0, 0)); pad.paste(cc, (PAD, PAD))
        o = outline(pad)
        out = f'web/{cid}_{pose}.webp'; o.save(out, 'WEBP', quality=72, method=6)
        meta[f'{cid}_{pose}'] = {'w': o.width, 'h': o.height, 'fx': round(fx + PAD, 1), 'fy': bottom + 1 + PAD, 'hx': rx + PAD, 'hy': round(hy + PAD, 1), 'bodyH': REF_H}
        print(cid, pose, o.size, 'split', sx, os.path.getsize(out), 'B')
json.dump(meta, open('web/meta.json', 'w', encoding='utf-8'), ensure_ascii=False)
