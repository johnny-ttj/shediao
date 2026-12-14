# 品红底抠图：按与背景色的色度距离生成 alpha，并去掉边缘的品红溢色
from PIL import Image
import numpy as np, sys

def key(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    H, W, _ = im.shape
    border = np.concatenate([im[:8].reshape(-1, 3), im[-8:].reshape(-1, 3), im[:, :8].reshape(-1, 3), im[:, -8:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    # 色度：减去亮度
    def chroma(x):
        l = x.mean(axis=-1, keepdims=True); return x - l
    d = np.linalg.norm(chroma(im) - chroma(bg), axis=-1)
    # 也考虑亮度差（深色墨线亮度低）
    dl = np.abs(im.mean(axis=-1) - bg.mean())
    score = d + dl * 0.6
    lo, hi = 28, 70
    a = np.clip((score - lo) / (hi - lo), 0, 1)
    # 去溢色：把偏品红的像素往其亮度靠（降低 R、B 相对 G 的超出）
    out = im.copy()
    r, g, b = out[..., 0], out[..., 1], out[..., 2]
    spill = np.minimum(r, b) - g
    m = spill > 0
    # 边缘半透明处更强去色
    k = np.where(m, np.clip(spill / 80.0, 0, 1) * (1.0 - a * 0.3), 0)
    out[..., 0] = r - k * spill * 0.9
    out[..., 2] = b - k * spill * 0.9
    rgba = np.dstack([np.clip(out, 0, 255), a * 255]).astype(np.uint8)
    return Image.fromarray(rgba, 'RGBA')

for n in ['guo', 'huang', 'hys', 'oyf']:
    im = key(f'src/{n}-sheet.jpg')
    im.save(f'src/{n}-sheet.png')
    a = np.asarray(im)[..., 3]
    # 分割左右两个人物：按列统计
    cols = (a > 40).sum(axis=0)
    gap = np.where(cols == 0)[0]
    # 找中间空白
    mid = [x for x in gap if im.width * 0.3 < x < im.width * 0.7]
    print(n, im.size, 'mid gap', (min(mid), max(mid)) if mid else None)
