import sys, glob, os
from PIL import Image
out, d = sys.argv[1], sys.argv[2]
segs = sorted({int(f.split('-s')[-1][:-4]) for f in glob.glob(d + '/desk-ai-s*.png')})
rows = []
for sg in segs:
    for dev, (W, H) in (('desk', (640, 360)), ('phone', (640, 296))):
        rows.append([Image.open(f'{d}/{dev}-{st}-s{sg}.png').convert('RGB').resize((W, H)) for st in ('classic', 'ai')])
Ht = sum(r[0].height for r in rows)
S = Image.new('RGB', (1280, Ht), 'white'); y = 0
for r in rows:
    S.paste(r[0], (0, y)); S.paste(r[1], (640, y)); y += r[0].height
S.save(out, quality=82)
print(out, S.size)
