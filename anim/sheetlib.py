# 帧图工具：抠灰底 → 连通块（小碎片并入最近的大块）→ 按行排序
import sys, os
sys.path.insert(0, '/workspace/shediao/aiart')
import numpy as np
from PIL import Image
from scipy import ndimage
from cutgray import key_gray

def keyed(path):
    kp = path.rsplit('.', 1)[0] + '-keyed.png'
    if os.path.exists(kp) and os.path.getmtime(kp) > os.path.getmtime(path): return np.asarray(Image.open(kp).convert('RGBA'))
    k = key_gray(path); k.save(kp); return np.asarray(k)

def figures(k, big=2500, small=60, near=28):
    a = k[..., 3] > 30
    lab, n = ndimage.label(a, structure=np.ones((3, 3)))
    if n == 0: return lab, []
    sizes = ndimage.sum(a, lab, range(1, n + 1)); objs = ndimage.find_objects(lab)
    bigs = [i for i in range(n) if sizes[i] >= big]
    groups = {i: [i] for i in bigs}
    for i in range(n):
        if i in groups or sizes[i] < small: continue
        sy, sx = objs[i]; best = None
        for j in bigs:
            by, bx = objs[j]
            dx = max(0, bx.start - sx.stop, sx.start - bx.stop); dy = max(0, by.start - sy.stop, sy.start - by.stop)
            d = max(dx, dy)
            if d <= near and (best is None or d < best[0]): best = (d, j)
        if best: groups[best[1]].append(i)
    figs = []
    for j, mem in groups.items():
        ys = [objs[i][0] for i in mem]; xs = [objs[i][1] for i in mem]
        y0 = min(s.start for s in ys); y1 = max(s.stop for s in ys); x0 = min(s.start for s in xs); x1 = max(s.stop for s in xs)
        figs.append({'ids': [i + 1 for i in mem], 'box': (x0, y0, x1, y1), 'n': int(sum(sizes[i] for i in mem))})
    H = k.shape[0]
    figs.sort(key=lambda f: (f['box'][1] + f['box'][3]) / 2)
    rows = []
    for f in figs:
        cy = (f['box'][1] + f['box'][3]) / 2
        if rows and abs(cy - rows[-1][0]) < H * 0.22: rows[-1][1].append(f)
        else: rows.append([cy, [f]])
    out = []
    for _, r in rows: out += sorted(r, key=lambda f: f['box'][0])
    return lab, out

if __name__ == '__main__':
    for p in sys.argv[1:]:
        k = keyed(p); lab, fs = figures(k)
        print(os.path.basename(p), len(fs), [(f['box'][3] - f['box'][1], f['box'][2] - f['box'][0]) for f in fs])
