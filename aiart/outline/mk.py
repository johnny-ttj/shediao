from PIL import Image, ImageFilter
import numpy as np, os, json
SRC='/workspace/shediao/aiart/web'
names=['guo_idle','guo_atk','huang_idle','huang_atk','hys_idle','hys_atk','oyf_idle','oyf_atk']
def outline(im, r_in=2, r_out=5, strength=0.62, color=(38,30,26)):
    a=np.asarray(im).astype(np.float32); al=a[...,3]/255
    A=Image.fromarray((al*255).astype(np.uint8))
    dil=np.asarray(A.filter(ImageFilter.MaxFilter(r_out*2+1))).astype(np.float32)/255
    dil=np.asarray(Image.fromarray((dil*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r_in))).astype(np.float32)/255
    ring=np.clip(dil-al,0,1)*strength
    outA=al+ring*(1-al)
    rgb=a[...,:3]
    col=np.array(color,np.float32)
    # composite: sprite over outline
    w_s=al/np.maximum(outA,1e-6)
    outRGB=rgb*w_s[...,None]+col*(1-w_s[...,None])
    o=np.dstack([outRGB,outA*255]).clip(0,255).astype(np.uint8)
    return Image.fromarray(o,'RGBA')
PAD=8
rows=[]
for n in names:
    im=Image.open(f'{SRC}/{n}.webp').convert('RGBA')
    c=Image.new('RGBA',(im.width+2*PAD,im.height+2*PAD),(0,0,0,0)); c.paste(im,(PAD,PAD))
    for tag,kw in [('o1',dict(r_in=1.5,r_out=4,strength=0.55)),('o2',dict(r_in=2,r_out=6,strength=0.75))]:
        outline(c,**kw).save(f'{n}_{tag}.png')
    c.save(f'{n}_orig.png')
