# Ten Higgsfield texture scans -> tex/albedo.webp (each divided by its own mean, so the valley's palette still sets the colour) and tex/height.webp.
# Both are 5 x 2 sheets of 512 px tiles. js/surfaces.js turns the heights into normals, roughness and occlusion as it loads them.
import numpy as np, sys
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
src='/home/claude/dl/tex/'; S=512; A=np.zeros((S*2,S*5,3),'u1'); H=np.zeros((S*2,S*5),'u1')
def tile(a,m=44):                                   # cross-fade a border into the opposite side, so that it repeats without a seam
    n=a.shape[0]; o=n-m; out=a[:o,:o].copy(); t=np.linspace(0,1,m)[:,None,None]
    out[:m,:]=a[:m,:o]*t+a[o:,:o]*(1-t); q=np.concatenate([a[:m,o:]*t+a[o:,o:]*(1-t),a[m:o,o:]],0); t=t.transpose(1,0,2); out[:,:m]=out[:,:m]*t+q*(1-t); return out
names='grass forest dirt rock pebble thatch wood plaster stone tile'.split()
for i,n in enumerate(names):
    im=np.asarray(Image.open(src+f't{i}.png').convert('RGB').resize((S+44,S+44),Image.LANCZOS))/255.; im=np.clip(tile(im),0,1)
    lo=np.stack([gf(im[...,c],70,mode='wrap') for c in range(3)],-1); k={'dirt':.75,'forest':.45,'tile':.8,'thatch':.4,'plaster':.5}.get(n,.35)
    flat=im/(lo*k+im.mean((0,1))*(1-k)); l=flat@np.array([.3,.59,.11]); sat={'grass':.55,'pebble':.8,'forest':.8}.get(n,.7); flat=l[...,None]+(flat-l[...,None])*sat
    A[i//5*S:i//5*S+S,i%5*S:i%5*S+S]=np.clip(flat*.42*255,0,255).round()
    h=gf(l,.8,mode='wrap')-gf(l,22,mode='wrap')*.8; h=(h-np.percentile(h,1))/(np.percentile(h,99)-np.percentile(h,1)); H[i//5*S:i//5*S+S,i%5*S:i%5*S+S]=(np.clip(h,0,1)*255).round()
    print(n,flat.mean().round(3),flat.max().round(2))
Image.fromarray(A).save('/home/claude/game/tex/albedo.webp',quality=74,method=6); Image.fromarray(H).convert('RGB').save('/home/claude/game/tex/height.webp',quality=66,method=6)
import os; print({f:os.path.getsize('/home/claude/game/tex/'+f) for f in os.listdir('/home/claude/game/tex')})
