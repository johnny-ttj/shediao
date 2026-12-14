import json,sys
from PIL import Image, ImageDraw
m=json.load(open('frames/meta.json')); ids=sys.argv[2:]; out=sys.argv[1]
S=0.42; CW=int(150*S*1.0)+70; rows=[]
for cid in ids:
    ks=sorted([k for k in m if k.startswith(cid+'@run_')],key=lambda k:int(k.split('_')[1])); rows.append((cid,ks))
mx=max(len(k) for _,k in rows); H=int(250*S)+14
im=Image.new('RGB',(mx*CW+60,H*len(rows)),(226,212,178)); d=ImageDraw.Draw(im)
for r,(cid,ks) in enumerate(rows):
    d.text((2,r*H+4),cid,fill=(0,0,0))
    for c,k in enumerate(ks):
        f=Image.open('frames/%s/%s.webp'%(cid,k.split('@')[1])).convert('RGBA'); mt=m[k]
        f=f.resize((max(1,int(f.width*S)),max(1,int(f.height*S))))
        x=60+c*CW+int(CW/2-m[k]['fx']*S); y=r*H+int(250*S)-int(m[k]['fy']*S)+10
        im.paste(f,(x,y),f); d.line([(60+c*CW+CW//2,r*H),(60+c*CW+CW//2,r*H+H)],fill=(220,40,40))
im.save(out,quality=85)
