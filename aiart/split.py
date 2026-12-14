from PIL import Image
import numpy as np
tiles = []
for n, split in [('guo', 590), ('huang', 540), ('hys', 490), ('oyf', 530)]:
    im = Image.open(f'src/{n}-sheet.png')
    for i, (x0, x1) in enumerate([(0, split), (split, im.width)]):
        c = im.crop((x0, 0, x1, im.height))
        a = np.asarray(c)[..., 3]
        ys, xs = np.where(a > 30)
        c = c.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
        c.save(f'src/{n}-{"idle" if i == 0 else "atk"}.png')
        print(n, i, c.size)
        tiles.append((n, c))
# preview on light parchment bg
H = 360; pads = []
for n, c in tiles:
    k = H / c.height; pads.append(c.resize((int(c.width * k), H), Image.LANCZOS))
W = sum(p.width for p in pads) + 20 * len(pads)
sheet = Image.new('RGBA', (W, H + 20), (236, 228, 210, 255))
x = 10
for p in pads: sheet.paste(p, (x, 10), p); x += p.width + 20
sheet.convert('RGB').save('/tmp/ai-cut-preview.jpg', quality=88)
