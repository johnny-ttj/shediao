#!/usr/bin/env python3
"""逐帧切图：anim/sheets.json → anim/frames/<id>/<name>.webp + anim/frames/meta.json
每个角色一个 upx（源图像素→逻辑单位），个别图可单独给 upx；输出 BODYH 像素 = 90 单位（与两姿势精灵的 bodyH 同口径）"""
import os, sys, json
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); os.chdir(here)
sys.path.insert(0, here); sys.path.insert(0, '/workspace/shediao/aiart')
from sheetlib import keyed, figures
src = open('/workspace/shediao/aiart/pipeline.py', encoding='utf-8').read()
ns = {}; exec(src.split('def components_split')[0].replace("os.chdir(os.path.dirname(os.path.abspath(__file__)))", "").replace("from cutgray import key_gray", "").replace("CFG = json.load(open('sheets.json', encoding='utf-8'))", ""), ns)
outline = ns['outline']
BODYH = 230; PPU = BODYH / 90; PAD = 8
CFG = json.load(open('sheets.json', encoding='utf-8'))
only = set(sys.argv[1:])
meta = json.load(open('frames/meta.json')) if os.path.exists('frames/meta.json') else {}
for cid, c in CFG.items():
    if only and cid not in only: continue
    os.makedirs(f'frames/{cid}', exist_ok=True)
    for k in [k for k in meta if k.startswith(cid + '@')]: del meta[k]
    for f in os.listdir(f'frames/{cid}'): os.remove(f'frames/{cid}/{f}')
    tot = 0; n = 0
    for sh in c['sheets']:
        k = keyed(sh['src']); lab, figs = figures(k)
        if len(figs) != len(sh['names']): raise SystemExit(f"{sh['src']}: {len(figs)} figures, want {len(sh['names'])}")
        if 'ref' in sh:  # 按该图里某一帧的高度定标：ref = [帧名, 该帧应有的逻辑高度]
            rf = figs[sh['names'].index(sh['ref'][0])]['box']; sc = sh['ref'][1] * PPU / (rf[3] - rf[1])
        else: sc = (sh.get('upx') or c['upx']) * PPU
        sc *= sh.get('k', 1)
        for f, name in zip(figs, sh['names']):
            if not name: continue
            x0, y0, x1, y1 = f['box']; x0 = max(0, x0 - 3); y0 = max(0, y0 - 3); x1 += 3; y1 += 3
            sub = k[y0:y1, x0:x1].copy(); keep = np.isin(lab[y0:y1, x0:x1], f['ids'])
            from scipy import ndimage
            keep = ndimage.binary_dilation(keep, iterations=2)
            sub[..., 3] = np.where(keep, sub[..., 3], 0)
            im = Image.fromarray(sub, 'RGBA'); im = im.resize((max(1, round(im.width * sc)), max(1, round(im.height * sc))), Image.LANCZOS)
            al = np.asarray(im)[..., 3] > 40; rows = np.where(al.any(axis=1))[0]; cols = np.where(al.any(axis=0))[0]
            bottom = int(rows.max()); top = int(rows.min())
            band = al[max(0, bottom - int(10 * PPU)):bottom + 1]; xs = np.where(band.any(axis=0))[0]
            fx = float((xs.min() + xs.max()) / 2) + sh.get('dx', {}).get(name, 0) * PPU
            # 出手点：上身 70% 范围内最靠前的不透明像素
            lim = top + int((bottom - top) * 0.7); up = al[top:lim + 1]; ucols = np.where(up.any(axis=0))[0]; hx = int(ucols.max()); hy = top + int(np.where(up[:, hx])[0].mean())
            pad = Image.new('RGBA', (im.width + 2 * PAD, im.height + 2 * PAD), (0, 0, 0, 0)); pad.paste(im, (PAD, PAD))
            o = outline(pad)
            p = f'frames/{cid}/{name}.webp'; o.save(p, 'WEBP', quality=70, alpha_quality=55, method=6); tot += os.path.getsize(p); n += 1
            meta[f'{cid}@{name}'] = {'w': o.width, 'h': o.height, 'fx': round(fx + PAD, 1), 'fy': bottom + 1 + PAD, 'hx': hx + PAD, 'hy': hy + PAD, 'bodyH': BODYH}
    print(cid, n, 'frames', tot, 'B')
json.dump(meta, open('frames/meta.json', 'w'), separators=(',', ':'))
