import sys,json
from PIL import Image,ImageDraw
m=json.load(open('frames/meta.json'))
def strip(i,out,anchor='fx'):
    ks=sorted([k for k in m if k.startswith(i+'@run_')],key=lambda k:int(k.split('_')[1]))
    ims=[Image.open('frames/%s/%s.webp'%(i,k.split('@')[1])).convert('RGBA') for k in ks]
    W=max(im.width for im in ims)+120; H=max(im.height for im in ims)
    o=Image.new('RGB',(W*len(ims)//1,H+20),(225,210,175)); d=ImageDraw.Draw(o)
    for n,(k,im) in enumerate(zip(ks,ims)):
        v=m[k]; fx=v['fx'] if anchor=='fx' else v.get('ax',v['fx']); x=n*W+W//2-int(fx); y=H-im.height
        o.paste(im,(x,y),im); d.line([(n*W+W//2,0),(n*W+W//2,H)],fill=(200,0,0)); d.text((n*W+4,H+4),k.split('@')[1],fill=(0,0,0))
    o.save(out)
if __name__=='__main__': strip(sys.argv[1],sys.argv[2],sys.argv[3] if len(sys.argv)>3 else 'fx')
