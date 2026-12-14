#!/usr/bin/env python3
"""AI 水墨立绘精灵打包：src/*-sheet*.png（已抠图的双姿势图）→ web/<id>_<pose>.webp + web/meta.json
同一角色的 idle / atk 用同一缩放系数（以 idle 高度归一到 256px），脚底对齐；记录脚点与手/兵器尖锚点。"""
from PIL import Image, ImageOps
import numpy as np, os, json
os.chdir(os.path.dirname(os.path.abspath(__file__)))
os.makedirs('web', exist_ok=True)
# id, 分割列, 抠图后的图, 是否左右翻转 idle（图里朝左的）
SHEETS = [('guo', 590, 'guo-sheet-v2', False), ('huang', 540, 'huang-sheet-v2', False), ('hys', 490, 'hys-sheet-v2', True), ('oyf', 530, 'oyf-sheet-gray', False)]
REF_H = 256
meta = {}; tot = 0
for n, split, sheet, flip_idle in SHEETS:
    im = Image.open(f'src/{sheet}.png')
    crops = []
    for i, (x0, x1) in enumerate([(0, split), (split, im.width)]):
        c = im.crop((x0, 0, x1, im.height))
        a = np.asarray(c)[..., 3]
        ys, xs = np.where(a > 30)
        c = c.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
        if flip_idle and i == 0: c = ImageOps.mirror(c)
        crops.append(c)
    k = REF_H / crops[0].height
    for i, c in enumerate(crops):
        pose = 'idle' if i == 0 else 'atk'
        c = c.resize((max(1, round(c.width * k)), max(1, round(c.height * k))), Image.LANCZOS)
        a = np.asarray(c)[..., 3] > 40
        rows = np.where(a.any(axis=1))[0]; bottom = int(rows.max())
        band = a[max(0, bottom - int(REF_H * 0.09)):bottom + 1]
        xs = np.where(band.any(axis=0))[0]
        fx = float((xs.min() + xs.max()) / 2)
        # 前向最远点（手 / 兵器尖）：最右侧不透明列的纵向中心
        cols = np.where(a.any(axis=0))[0]; rx = int(cols.max())
        ys = np.where(a[:, max(0, rx - 6):rx + 1].any(axis=1))[0]
        hy = float(ys.mean())
        out = f'web/{n}_{pose}.webp'
        c.save(out, 'WEBP', quality=72, method=6)
        sz = os.path.getsize(out); tot += sz
        meta[f'{n}_{pose}'] = {'w': c.width, 'h': c.height, 'fx': round(fx, 1), 'fy': bottom + 1, 'hx': rx, 'hy': round(hy, 1)}
        print(n, pose, c.size, 'foot', round(fx, 1), bottom, 'hand', rx, round(hy, 1), sz, 'bytes')
json.dump(meta, open('web/meta.json', 'w'), ensure_ascii=False)
print('total sprite bytes', tot)
