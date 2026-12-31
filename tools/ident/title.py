# the title: ink that comes up out of the water, stroke by stroke, inside the ring of petals.  title.py W H fps secs outdir
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W,H,FPS,SECS=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),float(sys.argv[4]); out=sys.argv[5]; S=H/1080
cx,cy=W*0.497,H*0.487
def layer(draw):
    im=Image.new('L',(W,H),0); draw(ImageDraw.Draw(im)); return np.asarray(im,'f4')/255
F=lambda n,s: ImageFont.truetype(n+'.ttf',int(s*S))
def spaced(d,t,f,y,sp):
    w=sum(f.getlength(c) for c in t)+sp*S*(len(t)-1); x=cx-w/2
    for c in t: d.text((x,cy+y*S),c,font=f,fill=255,anchor='lm'); x+=f.getlength(c)+sp*S
kj=layer(lambda d:d.text((cx,cy-62*S),'川辺',font=F('film-brush',268),fill=255,anchor='mm'))
nm=layer(lambda d:spaced(d,'KAWABE',F('film-caps',70),142,26))
by=layer(lambda d:spaced(d,'a rUv production',F('film-italic',40),226,3))
ln=layer(lambda d:d.line([(cx-120*S,cy+190*S),(cx+120*S,cy+190*S)],fill=255,width=max(1,int(1.6*S))))
rng=np.random.default_rng(7)
def noise(k): return np.asarray(Image.fromarray((rng.random((H//k+2,W//k+2))*255).astype('u1')).resize((W,H),Image.BICUBIC),'f4')/255
n=noise(int(60*S))*.55+noise(int(18*S))*.3+noise(int(6*S))*.15; yy,xx=np.mgrid[0:H,0:W].astype('f4')
sweep=np.clip((yy-(cy-210*S))/(330*S),0,1)*.45+np.clip((xx-(cx-280*S))/(560*S),0,1)*.35
glow=lambda a,r:np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype('u1')).filter(ImageFilter.GaussianBlur(r*S)),'f4')/255
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
ink=np.array([1.0,.95,.87]); amber=np.array([1.0,.62,.30])
for i in range(int(FPS*SECS)):
    t=i/FPS; th=t/1.5*1.5; k=kj*ss(0,.22,th-(sweep+n*.55)); a=k; hot=k*ss(0,.10,th-(sweep+n*.55))*(1-ss(.10,.75,th-(sweep+n*.55)))
    a2=nm*float(ss(1.25,2.1,t))+ln*.7*float(ss(1.7,2.5,t)); a3=by*float(ss(1.9,2.8,t))*.92
    al=np.clip(a+a2+a3,0,1); g=glow(a+a2*.6,16)*.42+glow(hot,7)*.9
    col=ink*al[...,None]+amber*(g*(1-al*.6))[...,None]+amber*hot[...,None]*.35
    A=np.clip(al+g*.55,0,1); rgb=col/np.maximum(A,1e-3)[...,None]; rgb=np.clip(rgb/np.maximum(rgb.max(-1,keepdims=True),1),0,1)
    Image.fromarray((np.dstack([rgb,A])*255).astype('u1'),'RGBA').save(f'{out}/{i:04d}.png',compress_level=1)
