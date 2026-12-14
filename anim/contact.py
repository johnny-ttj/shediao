# 接触表：同一角色所有帧按统一比例、脚底对齐排成一排（第一格是现行两姿势 idle），检查比例/一致性
import sys, json, os
from PIL import Image, ImageDraw
here = os.path.dirname(os.path.abspath(__file__)); os.chdir(here)
meta = json.load(open('frames/meta.json')); fm = json.load(open('/workspace/shediao/aiart/web/meta.json'))
for cid in sys.argv[1:]:
    keys = [k for k in meta if k.startswith(cid + '@')]
    def order(k):
        n = k.split('@')[1]; seqs = ['idle', 'run', 'jump', 'dodge', 'hurt', 'down', 'air']
        s = n.split('_')[0]; return (seqs.index(s) if s in seqs else 50, n)
    keys.sort(key=order)
    cells = []
    if cid + '_idle' in fm:
        m = fm[cid + '_idle']; im = Image.open(f'/workspace/shediao/aiart/web/{cid}_idle.webp'); k = 230 / m['bodyH']
        cells.append(('PAPER', im.resize((round(im.width * k), round(im.height * k))), m['fx'] * k, m['fy'] * k))
    for key in keys:
        m = meta[key]; cells.append((key.split('@')[1], Image.open(f'frames/{cid}/{key.split("@")[1]}.webp'), m['fx'], m['fy']))
    per = 10; W = 230; H = 330; rows = (len(cells) + per - 1) // per
    out = Image.new('RGB', (W * per, H * rows), (226, 210, 178)); d = ImageDraw.Draw(out)
    for i, (n, im, fx, fy) in enumerate(cells):
        cx = (i % per) * W + W // 2; gy = (i // per) * H + H - 30
        d.line([(cx - W // 2 + 4, gy), (cx + W // 2 - 4, gy)], fill=(150, 120, 90)); d.line([(cx - W // 2 + 4, gy - 230), (cx + W // 2 - 4, gy - 230)], fill=(200, 170, 140))
        out.paste(im, (int(cx - fx), int(gy - fy)), im); d.text((cx - W // 2 + 6, gy + 6), n, fill=(60, 30, 20))
    out.save(f'contact-{cid}.jpg', quality=85); print('contact', cid, len(cells))
