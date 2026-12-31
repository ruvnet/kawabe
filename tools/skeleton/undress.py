# Sorts the triangles of cast/hero.js into hat, man and straw cape (docs/adr/0027). First: node -e to write BODY as hero.json. Then: python3 undress.py, which leaves order.npy and parts.json.
import json,base64,gzip,io,sys,numpy as np
from PIL import Image
def load(p):
    b=json.load(open(p)); raw=gzip.decompress(base64.b64decode(b['mesh'])); v=b['v']; st=b['stride']; P=np.frombuffer(raw[:v*st],np.uint8).reshape(v,st); I=np.frombuffer(raw[v*st:],np.uint16).astype(int); skin=np.array(Image.open(io.BytesIO(base64.b64decode(b['skin']))).convert('RGB')); return b,P,I,skin
def geo(b,P,skin):
    i16=np.frombuffer(P.tobytes(),np.int16).reshape(-1,16); pos=i16[:,:3]/16383.5; uv=i16.view(np.uint16)[:,6:8]/65535.0; h,w=skin.shape[:2]; col=skin[np.clip((uv[:,1]*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1)]; return pos,uv,col,P[:,16:20],P[:,20:24]
def comps(pos,T):
    key={}; idx=np.zeros(len(pos),int)
    for i,p in enumerate(np.round(pos*2000).astype(int)): idx[i]=key.setdefault(tuple(p),len(key))
    par=list(range(len(key)))
    def f(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for a,b,c in idx[T]: 
        a,b,c=f(a),f(b),f(c); par[b]=a; par[f(c)]=f(a)
    r=np.array([f(i) for i in idx]); u,inv=np.unique(r,return_inverse=True); return inv
def draw(pos,uv,skin,T,yaw,size=520,c0=(0,0.83,0),scale=290,only=None):
    c,s=np.cos(yaw),np.sin(yaw); X=pos[:,0]*c+pos[:,2]*s; Z=-pos[:,0]*s+pos[:,2]*c; Y=pos[:,1]; sx=size/2+X*scale; sy=size/2-(Y-c0[1])*scale; zb=np.full((size,size),-9.0); im=np.full((size,size,3),40,np.uint8); h,w=skin.shape[:2]
    for t in T:
        x=sx[t]; y=sy[t]; x0,x1=int(max(0,x.min())),int(min(size-1,x.max()+1)); y0,y1=int(max(0,y.min())),int(min(size-1,y.max()+1)); d=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
        if x1<x0 or y1<y0 or abs(d)<1e-9: continue
        gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); a=((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/d; b=((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/d; g=1-a-b; m=(a>=-1e-3)&(b>=-1e-3)&(g>=-1e-3); z=a*Z[t[0]]+b*Z[t[1]]+g*Z[t[2]]; m&=z>zb[y0:y1+1,x0:x1+1]
        if not m.any(): continue
        u=a*uv[t[0],0]+b*uv[t[1],0]+g*uv[t[2],0]; v=a*uv[t[0],1]+b*uv[t[1],1]+g*uv[t[2],1]; n=np.cross(np.array([x[1]-x[0],y[1]-y[0],Z[t[1]]*scale-Z[t[0]]*scale]),np.array([x[2]-x[0],y[2]-y[0],(Z[t[2]]-Z[t[0]])*scale])); sh=0.55+0.45*abs(n[2])/(np.linalg.norm(n)+1e-9); cc=skin[np.clip((v[m]*h).astype(int),0,h-1),np.clip((u[m]*w).astype(int),0,w-1)]*sh; im[y0:y1+1,x0:x1+1][m]=cc.astype(np.uint8); zb[y0:y1+1,x0:x1+1][m]=z[m]
    return im
b,P,I,skin=load('hero.json'); pos,uv,col,bo,we=geo(b,P,skin); h,w=skin.shape[:2]
def classify(T):
    c=uv[T].mean(1); cc=skin[np.clip((c[:,1]*h).astype(int),0,h-1),np.clip((c[:,0]*w).astype(int),0,w-1)].astype(float); cc=(cc+col[T].mean(1))/2; p=pos[T].mean(1); R,G,B=cc.T; straw=(R-B>26)&(G-B>12); x,y,z=p.T
    vr=np.hypot(pos[T][:,:,0],pos[T][:,:,2]-0.005); vy=pos[T][:,:,1]
    hat=((vy.max(1)>1.475)&(vr.max(1)>0.128)&(vy.min(1)>1.40))|(vy.min(1)>1.555)|((vy.max(1)>1.60))
    face=(np.abs(x)<0.09)&(z>0.0)&(y>1.24)&(y<1.56)
    cape=(vy.max(1)<1.475)&(y>0.86)&straw&~face&(np.abs(x)<0.42)
    cape|=(y>1.28)&(y<1.475)&(z<-0.075)&(vr.max(1)>0.10)&(B<R*1.25)
    cape|=(y>1.26)&(y<1.475)&(np.abs(x)>0.10)&(np.abs(x)<0.27)&(B<R*1.15)
    # straws that hang on by a corner: whole strands go together
    return hat,cape&~hat
if __name__=='__main__':
    at=0; out=[]; parts=[]; ims=[]
    for n in b['i']:
        T=I[at:at+n].reshape(-1,3); at+=n; H,C=classify(T); B=~H&~C; out+= [T[H],T[B],T[C]]; parts.append([int(H.sum()*3),int(B.sum()*3),int(C.sum()*3)]); print(parts[-1])
        for sel in ((B,),(B,H),(B,C)):
            k=np.zeros(len(T),bool)
            for s in sel: k|=s
            ims.append(draw(pos,uv,skin,T[k],0.5 if len(ims)%2 else 0,size=460,c0=(0,1.3,0),scale=560))
    Image.fromarray(np.vstack([np.hstack(ims[i:i+3]) for i in (0,3,6)])).save('split.png')
    np.save('order.npy',np.concatenate(out).reshape(-1)); json.dump(parts,open('parts.json','w'))
