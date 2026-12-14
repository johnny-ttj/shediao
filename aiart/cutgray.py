from PIL import Image
import numpy as np
from cut2 import dilate, erode

def key_gray(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    H, W, _ = im.shape
    border = np.concatenate([im[:6].reshape(-1, 3), im[-6:].reshape(-1, 3), im[:, :6].reshape(-1, 3), im[:, -6:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    dist = np.linalg.norm(im - bg, axis=-1)
    cand = dist < 22
    bgmask = np.zeros_like(cand)
    bgmask[0, :] = cand[0, :]; bgmask[-1, :] = cand[-1, :]; bgmask[:, 0] = cand[:, 0]; bgmask[:, -1] = cand[:, -1]
    while True:
        grown = dilate(bgmask) & cand
        if (grown == bgmask).all(): break
        bgmask = grown
    # 被包住的背景（弓弦与弓身之间、手臂圈出的空隙）：不与边框相连、但颜色平、面积够大的近背景色连通块，也算背景
    inner = cand & ~bgmask
    if inner.any():
        from collections import deque
        seen = np.zeros_like(inner); H2, W2 = inner.shape
        ys, xs = np.nonzero(inner)
        for y0, x0 in zip(ys, xs):
            if seen[y0, x0]: continue
            q = deque([(y0, x0)]); seen[y0, x0] = True; pts = []
            while q:
                y, x = q.popleft(); pts.append((y, x))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < H2 and 0 <= nx < W2 and inner[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True; q.append((ny, nx))
            if len(pts) >= 120:
                arr = np.array(pts); col = im[arr[:, 0], arr[:, 1]]
                if col.std(axis=0).max() < 5.0: bgmask[arr[:, 0], arr[:, 1]] = True
    band = dilate(bgmask, 2) & ~bgmask
    a = np.ones((H, W), np.float32); a[bgmask] = 0
    soft = np.clip((dist - 10) / (70 - 10), 0, 1)
    a[band] = soft[band]
    F = im.copy()
    m = (a > 0.05) & (a < 0.98)
    F[m] = (im[m] - (1 - a[m, None]) * bg) / a[m, None]
    F = np.clip(F, 0, 255)
    a[a <= 0.05] = 0
    return Image.fromarray(np.dstack([F, a * 255]).astype(np.uint8), 'RGBA')

if __name__ == '__main__':
    key_gray('src/oyf-sheet-gray.jpg').save('src/oyf-sheet-gray.png')
