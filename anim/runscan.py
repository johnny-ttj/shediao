import json,numpy as np
from PIL import Image
from runstat import stat,m
ids=sorted({k.split('@')[0] for k in m if '@run_' in k})
for i in ids:
    s=stat(i); H=np.array([r['h'] for r in s]); med=np.median(H)
    heads=np.array([r['head'] for r in s]); tor=np.array([r['torso'] for r in s])
    flags=[r['k'] for r in s if r['h']<med*.88 or r['w']>1.6*np.median([q['w'] for q in s])]
    print('%-10s N=%d Hmed=%3d Hrange=%3d..%3d torso-range=%6.1f head-range=%6.1f spread=%s %s'%(i,len(s),med,H.min(),H.max(),np.ptp(tor),np.ptp(heads),[r['spread'] for r in s],('OUTLIER '+','.join(flags)) if flags else ''))
