import json,sys,glob,os
import numpy as np
from PIL import Image
m=json.load(open('frames/meta.json'))
def stat(i):
    out=[]
    ks=sorted([k for k in m if k.startswith(i+'@run_')],key=lambda k:int(k.split('_')[1]))
    for k in ks:
        v=m[k]; a=np.array(Image.open('frames/%s/%s.webp'%(i,k.split('@')[1])).convert('RGBA'))[:,:,3]>40
        ys,xs=np.nonzero(a); y0,y1=ys.min(),ys.max(); H=y1-y0
        def cx(lo,hi):
            r=a[int(y0+H*lo):int(y0+H*hi)]; yy,xx=np.nonzero(r); return xx.mean() if len(xx) else np.nan
        head=cx(0,.18); torso=cx(.25,.6); allc=xs.mean()
        # 脚：底部 12% 的列簇
        r=a[int(y1-H*.12):y1+1]; yy,xx=np.nonzero(r)
        out.append(dict(k=k.split('@')[1],h=H,w=xs.max()-xs.min(),fx=v['fx'],head=head-v['fx'],torso=torso-v['fx'],cen=allc-v['fx'],feet_l=xx.min()-v['fx'],feet_r=xx.max()-v['fx'],spread=xx.max()-xx.min(),top=v['fy']-y0))
    return out
if __name__=='__main__':
    for i in sys.argv[1:]:
        print(i)
        for r in stat(i): print('  %-6s H%4d W%4d fx%6.1f head%6.1f torso%6.1f cen%6.1f feet[%6.1f..%6.1f] spread%4d'%(r['k'],r['h'],r['w'],r['fx'],r['head'],r['torso'],r['cen'],r['feet_l'],r['feet_r'],r['spread']))
