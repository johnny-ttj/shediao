# 立绘压缩：art/src/*.jpg -> art/web/*.webp（头像 360px，标题图 1280x720 水平翻转）
from PIL import Image, ImageOps
import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
tot = 0
for f in sorted(os.listdir('src')):
    im = Image.open('src/' + f).convert('RGB'); n = f[:-4]
    if n == 'keyart': im = ImageOps.mirror(im.resize((1280, 720), Image.LANCZOS)); q = 58
    else: im = im.resize((288, 288), Image.LANCZOS); q = 60
    out = 'web/' + n + '.webp'; im.save(out, 'WEBP', quality=q, method=6); tot += os.path.getsize(out)
print('art total bytes', tot)
