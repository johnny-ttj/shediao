import sys
from PIL import Image
ids=sys.argv[2:]; out=sys.argv[1]
ims=[Image.open(f'web/{i}_{p}.webp').convert('RGBA') for i in ids for p in ('idle','atk')]
H=max(i.height for i in ims)+10
rows=[ims[j:j+8] for j in range(0,len(ims),8)]
W=max(sum(i.width+10 for i in r) for r in rows)+10
S=Image.new('RGB',(W,H*len(rows)),(205,200,192))
for ri,r in enumerate(rows):
    x=10
    for i in r: S.paste(i,(x,ri*H+H-5-i.height),i); x+=i.width+10
S.save(out,quality=88)
