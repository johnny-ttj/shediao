# 品红底抠图 v2：连通的背景 → 软边 alpha（与背景色的距离）→ 反混色去溢色 → 边缘带按局部前景色去色
from PIL import Image, ImageOps
import numpy as np

def dilate(m, r=1):
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            out |= np.roll(np.roll(m, dy, 0), dx, 1)
    return out

def erode(m, r=1):
    return ~dilate(~m, r)

def key(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    H, W, _ = im.shape
    border = np.concatenate([im[:6].reshape(-1, 3), im[-6:].reshape(-1, 3), im[:, :6].reshape(-1, 3), im[:, -6:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    dist = np.linalg.norm(im - bg, axis=-1)
    # 1) 连通背景：从边框泛洪，穿过“接近背景色”的像素
    cand = dist < 60
    bgmask = np.zeros_like(cand)
    bgmask[0, :] = cand[0, :]; bgmask[-1, :] = cand[-1, :]; bgmask[:, 0] = cand[:, 0]; bgmask[:, -1] = cand[:, -1]
    while True:
        grown = dilate(bgmask) & cand
        if (grown == bgmask).all(): break
        bgmask = grown
    # 2) alpha：背景 0；前景核心 1；边界带用距离做软过渡
    band = dilate(bgmask, 2) & ~bgmask          # 前景一侧的边缘带
    lo, hi = 35, 150
    soft = np.clip((dist - lo) / (hi - lo), 0, 1)
    a = np.ones((H, W), np.float32)
    a[bgmask] = 0
    a[band] = soft[band]
    # 3) 反混色：C = a*F + (1-a)*bg  →  F = (C-(1-a)*bg)/a
    F = im.copy()
    m = (a > 0.05) & (a < 0.98)
    F[m] = (im[m] - (1 - a[m, None]) * bg) / a[m, None]
    F = np.clip(F, 0, 255)
    a[a <= 0.05] = 0
    # 4) 去溢色：边缘带（含发丝）中，凡是比“局部前景色”更偏品红的，往局部前景色拉
    core = erode(a > 0.9, 3)
    # 局部前景色 = 以核心像素做加权均值（盒式模糊近似，多轮扩散）
    num = np.where(core[..., None], F, 0).astype(np.float32); den = core.astype(np.float32)
    for _ in range(14):
        num = sum(np.roll(np.roll(num, dy, 0), dx, 1) for dy in (-2, 0, 2) for dx in (-2, 0, 2)) / 9
        den = sum(np.roll(np.roll(den, dy, 0), dx, 1) for dy in (-2, 0, 2) for dx in (-2, 0, 2)) / 9
    local = num / np.maximum(den, 1e-4)[..., None]
    def magentaness(c):
        return np.minimum(c[..., 0], c[..., 2]) - c[..., 1]
    edge = (a > 0) & ~core
    excess = magentaness(F) - magentaness(local)
    fix = edge & (excess > 6) & (den > 0.01)
    # 把品红分量替换掉：降低 R、B，使 min(R,B)-G 不超过局部前景
    r, g, b = F[..., 0], F[..., 1], F[..., 2]
    lr, lg, lb = local[..., 0], local[..., 1], local[..., 2]
    # 目标：保持亮度感，但色相靠近局部前景 → 直接与局部前景混合，混合量随 excess
    w = np.clip(excess / 60.0, 0, 1) * 0.9
    for ch in range(3):
        F[..., ch] = np.where(fix, F[..., ch] * (1 - w) + local[..., ch] * w, F[..., ch])
    # 极细的发丝若整体仍偏品红且半透明，进一步降低 alpha
    rem = magentaness(F) - magentaness(local)
    thin = fix & (rem > 25) & (a < 0.7)
    a = np.where(thin, a * 0.6, a)
    rgba = np.dstack([np.clip(F, 0, 255), a * 255]).astype(np.uint8)
    return Image.fromarray(rgba, 'RGBA')

if __name__ == '__main__':
    for n in ['guo', 'huang', 'hys', 'oyf']:
        key(f'src/{n}-sheet.jpg').save(f'src/{n}-sheet-v2.png')
    print('ok')
