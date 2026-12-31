# Takes the saddle off cast/horse.js, makes the back under it, and bakes where coat, mane, socks and patches lie (tex/horsemask.webp, tex/horsefield.webp). (docs/adr/0030)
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
b,P,I,skin=load('horse.json'); pos,uv,col,bo,we=geo(b,P,skin); h,w=skin.shape[:2]
def feats(T):
    c=uv[T].mean(1); k=np.stack([skin[np.clip((uv[T][:,i]*0.6+c*0.4)[:,1]*h,0,h-1).astype(int),np.clip((uv[T][:,i]*0.6+c*0.4)[:,0]*w,0,w-1).astype(int)].astype(float) for i in range(3)]).mean(0); return k,pos[T].mean(1)
def tack(T):
    k,p=feats(T); R,G,B=k.T; x,y,z=p.T; ax=np.abs(x); sat=(R-B)/np.maximum(R,1); coat=(R-B>48)&(sat>0.45); blue=(B>R*0.98)&(z>-0.48)&(z<0.24)&(y>0.80)
    zone=(z>-0.42)&(z<0.20)
    saddle=zone&(y>1.285)&~((z>0.10)&(y<1.40)&(R<75)&(ax<0.05)&(z>0.17))&(~coat|(y>1.36)); blanket=zone&(y>0.90)&(ax>0.10)&~coat
    strap=(z>-0.02)&(z<0.17)&(y>0.55)&(y<=0.95)&~coat&(ax<0.33)
    head=(z>0.52)&(y>1.02); eye=(np.hypot(y-1.478,z-0.80)<0.040); dark=(sat<0.42)&(R<125)
    bridle=head&dark&~eye&(z<0.915)&(y<1.60)&(ax>0.030)&~((z<0.62)&(y>1.30)&(ax<0.10))
    rein=(z>0.14)&(z<0.95)&(y>0.90)&(y<1.33)&(sat<0.45)&(R<110)&~((y>1.22)&(z<0.50)&(ax<0.09))
    return (blue|saddle|blanket|strap),bridle,rein
if __name__=='__main__':
    T=I[:b['i'][0]].reshape(-1,3); s,br,re=tack(T); print(s.sum(),br.sum(),re.sum()); allt=s|br|re; ims=[]
    for a in (1.57,0.6,2.4): ims.append(draw(pos,uv,skin,T[~allt],a,size=560,c0=(0,1.0,0),scale=330)); ims.append(draw(pos,uv,skin,T[allt],a,size=560,c0=(0,1.0,0),scale=330))
    Image.fromarray(np.vstack([np.hstack(ims[0::2]),np.hstack(ims[1::2])])).save('hs.png')
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt, gaussian_filter
L=[]; at=0
for n in b['i']: L.append(I[at:at+n].reshape(-1,3)); at+=n
T=L[0]; s,br,re_=tack(T)
# reins that hang free go with the saddle; those lying on the coat stay (they are painted out by the mask)
k,p=feats(T); free=re_&(p[:,2]>0.18)&(p[:,1]<1.30)
def tackOnly(T):
    s,br,r=tack(T); k,p=feats(T); st_=(k[:,0]-k[:,2])/np.maximum(k[:,0],1); f=(k[:,0]<100)&(st_<0.6)&(p[:,2]>0.19)&(p[:,2]<0.93)&(p[:,1]>1.045)&(p[:,1]<np.where(p[:,2]>0.64,1.31,1.232)); bits=((p[:,2]>-0.42)&(p[:,2]<0.13)&(p[:,1]>1.345))|((p[:,2]>-0.37)&(p[:,2]<0.09)&(p[:,1]>1.290)&(abs(p[:,0])<0.17))|((p[:,2]>-0.415)&(p[:,2]<0.150)&(abs(np.arctan2(p[:,0],p[:,1]-1.0))<1.25)&~((k[:,0]<75)&(p[:,2]>0.11)&(st_<0.45))); return s|f|bits
tk=[tackOnly(t) for t in L]; print([int(t.sum()) for t in tk])
# ---- what is under the saddle: the barrel, carried across from its edges
body=np.unique(T[~tk[0]]); q=pos[body]; C=(0.0,1.0); th=np.arctan2(q[:,0],q[:,1]-C[1]); r=np.hypot(q[:,0],q[:,1]-C[1]); c=col[body].astype(float); coat=(c[:,0]-c[:,2])>45
m=coat&(q[:,2]>-0.62)&(q[:,2]<0.34)&(r>0.2)&(r<0.5)&~((q[:,2]>-0.42)&(q[:,2]<0.18)&(abs(th)<0.9)); print('samples',m.sum())
X=np.c_[th[m],q[m][:,2]*2.2]; ex=abs(th[m])>1.7; X=np.r_[X,np.c_[(th[m]-np.sign(th[m])*2*np.pi)[ex],X[ex,1]]]; rs=np.r_[r[m],r[m][ex]]; f=RBFInterpolator(X,rs,smoothing=0.02,kernel='thin_plate_spline',neighbors=160)
i16=np.frombuffer(P.tobytes(),np.int16).reshape(-1,16); tree=cKDTree(pos); U=[]; raws=[]; base=len(P)
def patch(nz,na,z0,z1,a0,a1,rect,sym):
    global base
    Z=np.linspace(z0,z1,nz); A=np.linspace(a0,a1,na); rr=f(np.array([[a,z*2.2] for z in Z for a in A])).reshape(nz,na)
    if sym: rr=(rr+rr[:,::-1])/2
    e=np.minimum(1,np.minimum.outer(np.minimum(np.arange(nz),np.arange(nz)[::-1])/1.0,np.minimum(np.arange(na),np.arange(na)[::-1])/1.0)); rr=rr-0.004-0.004*(1-e); print('top',rr[:,na//2].round(3))
    V=np.array([[np.sin(a)*rr[i,j],C[1]+np.cos(a)*rr[i,j],z] for i,z in enumerate(Z) for j,a in enumerate(A)]); g=V.reshape(nz,na,3); N_=np.cross(np.gradient(g,axis=1),np.gradient(g,axis=0)); N_/=np.linalg.norm(N_,axis=2,keepdims=True); o=np.sum(N_*np.stack([g[...,0],g[...,1]-1.0,0*g[...,0]],2),axis=2); N_[o<0]*=-1
    _,near=tree.query(V); raw=P[near].copy(); vi=raw.view(np.int16).reshape(-1,16); vu=raw.view(np.uint16).reshape(-1,16); vb=raw.view(np.int8); u0,u1,v0,v1=rect
    vi[:,:3]=np.clip(V*16383.5,-32767,32767).astype(np.int16); vi[:,3]=0; vb[:,8:11]=(N_.reshape(-1,3)*127).astype(np.int8); vb[:,11]=0; tu=tone_uv(V); vu[:,6]=(tu[:,0]*65535).astype(np.uint16); vu[:,7]=(tu[:,1]*65535).astype(np.uint16); vi[:,12:15]=vi[:,:3]; vi[:,15]=0
    for i in range(nz-1):
        for j in range(na-1): q_=base+i*na+j; U.extend([[q_,q_+1,q_+na+1],[q_,q_+na+1,q_+na]])
    raws.append(raw); base+=len(V)
from scipy.ndimage import map_coordinates,uniform_filter
Wd=1024; SK=np.array(Image.fromarray(skin).resize((Wd,Wd),Image.LANCZOS)).astype(float); SB=np.stack([uniform_filter(SK[...,k_],7) for k_ in range(3)],2); LUM=SB@np.array([0.35,0.55,0.10]); satS=(SB[...,0]-SB[...,2])/np.maximum(SB[...,0],1)
bcoat=body[coat]; lumB=(col[bcoat].astype(float)@np.array([0.35,0.55,0.10])); rg=np.random.default_rng(2); best=(9e9,None)
for _ in range(60000):
    a0=rg.uniform([0.33,0.42],[0.76,0.76]); a1=rg.uniform([0.33,0.42],[0.76,0.76]); ln_=np.hypot(*(a1-a0))
    if ln_<0.05 or ln_>0.22: continue
    tt=np.linspace(0,1,24); pts=a0+(a1-a0)*tt[:,None]; ix_=(pts*Wd).astype(int); l=LUM[ix_[:,1],ix_[:,0]]; sa=satS[ix_[:,1],ix_[:,0]]
    if sa.min()<0.52 or l[0]>78 or l[-1]<112: continue
    err=np.abs(l-np.linspace(l[0],l[-1],24)).max()-0.05*(l[-1]-l[0]);
    if err<best[0]: best=(err,(a0,a1,l[0],l[-1]))
seg=best[1]; print('line',best)
def tone_uv(points3):
    th_=np.arctan2(points3[:,0],points3[:,1]-1.0); qb=pos[bcoat]; tb=np.arctan2(qb[:,0],qb[:,1]-1.0); tr=cKDTree(np.c_[tb*0.36,qb[:,2]]); d_,n_=tr.query(np.c_[th_*0.36,points3[:,2]],k=40); w_=1/(d_+0.03)**2; L_=(lumB[n_]*w_).sum(1)/w_.sum(1); t_=np.clip((L_-seg[2])/(seg[3]-seg[2]),0.02,0.98); jit=0*t_; return np.c_[seg[0][0]+(seg[1][0]-seg[0][0])*t_,seg[0][1]+(seg[1][1]-seg[0][1])*t_]
patch(14,26,-0.436,0.180,-1.93,1.93,(0.43,0.655,0.465,0.560),True)
# the girth: the strap's own shape, let in a little and painted as coat
kk,pp0=feats(T); gt=T[tk[0]&(pp0[:,1]<0.985)&(pp0[:,2]>-0.05)&(pp0[:,2]<0.19)]; gv=gt.reshape(-1); gi=np.arange(len(gv)).reshape(-1,3); raw=P[gv].copy(); vi=raw.view(np.int16).reshape(-1,16); vu=raw.view(np.uint16).reshape(-1,16); pg=pos[gv].copy(); rad=np.stack([pg[:,0],pg[:,1]-1.0],1); ln=np.linalg.norm(rad,axis=1,keepdims=True); pg[:,:2]-=rad/ln*0.013; vi[:,:3]=np.clip(pg*16383.5,-32767,32767).astype(np.int16); vi[:,12:15]=vi[:,:3]
tu=tone_uv(pos[gv]); vu[:,6]=(tu[:,0]*65535).astype(np.uint16); vu[:,7]=(tu[:,1]*65535).astype(np.uint16); raws.append(raw); U.extend((gi+base).tolist()); base+=len(gv); print('girth',len(gt)); raw=np.vstack(raws)
U=np.array(U); P2=np.vstack([P,raw]); order=[]; parts=[]; cnt=[]
for t,k_ in zip(L,tk): order+=[t[k_],t[~k_],U]; parts.append([int(k_.sum()*3),int((~k_).sum()*3),len(U)*3]); cnt.append(sum(parts[-1]))
idx=np.concatenate(order).astype(np.uint16).reshape(-1); print(cnt,parts,len(P2))
# ---- where on the horse each spot of the paint lies
W=1024; PM=np.zeros((W,W,3)); has=np.zeros((W,W),bool); TK=np.zeros((W,W),bool)
for t,fl in zip(T,tk[0]):
    x=uv[t,0]*W-0.5; y=uv[t,1]*W-0.5; x0,x1=int(max(0,np.floor(x.min())-1)),int(min(W-1,np.ceil(x.max())+1)); y0,y1=int(max(0,np.floor(y.min())-1)),int(min(W-1,np.ceil(y.max())+1)); d=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
    if abs(d)<1e-9: continue
    gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); a=((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/d; bb=((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/d; cc_=1-a-bb; mm=(a>-0.02)&(bb>-0.02)&(cc_>-0.02); pp=a[...,None]*pos[t[0]]+bb[...,None]*pos[t[1]]+cc_[...,None]*pos[t[2]]; PM[y0:y1+1,x0:x1+1][mm]=pp[mm]; has[y0:y1+1,x0:x1+1][mm]=True; TK[y0:y1+1,x0:x1+1][mm]=fl
_,ix=distance_transform_edt(~has,return_indices=True); PM=PM[ix[0],ix[1]]; TK=TK[ix[0],ix[1]]; print('covered',has.mean())
S=skin.astype(float) if skin.shape[0]==W else np.array(Image.fromarray(skin).resize((W,W),Image.LANCZOS)).astype(float); R_,G_,B_=S[...,0],S[...,1],S[...,2]; x,y,z=PM[...,0],PM[...,1],PM[...,2]; ax=abs(x); sat=(R_-B_)/np.maximum(R_,1); ss=lambda a,b_,v: np.clip((v-a)/(b_-a),0,1)**2*(3-2*np.clip((v-a)/(b_-a),0,1))
dark=1-ss(0.34,0.52,sat)*ss(62,96,R_)
legs=ss(0.66,0.44,y); crest=(z>0.10)&(z<0.86)&(y>1.20+0.28*np.clip((z-0.15)/0.45,0,1)); forelock=(z>0.62)&(y>1.50)&(ax<0.07); tail=(z<-0.70)&(y<1.32)
LS=0.35*R_+0.55*G_+0.10*B_; eye=(np.hypot(y-1.478,z-0.80)<0.050)&(LS<46); muzzle=ss(0.885,0.935,z)*(y<1.40)
hair=np.clip(((crest|forelock|tail)*dark),0,1); head=(z>0.50)&(y>0.95)
from scipy.ndimage import binary_dilation; strap_=head&~crest&~forelock&~(np.hypot(y-1.478,z-0.80)<0.050)&(z<0.925)&(((LS<74)&(sat<0.60))|(LS<50)); bridle=binary_dilation(strap_,iterations=3).astype(float)*(1-muzzle)*(~eye)*(~crest); reinpaint=np.where((z>0.12)&(z<=0.60)&(y>0.90)&(y<1.30)&~crest,dark,0); bridle=np.maximum(bridle,reinpaint)
points=np.maximum(hair,legs*np.maximum(dark,0.55*legs)); points=np.where(TK,0,points); bridle=np.where(TK,0,bridle)*(1-points); coatw=np.where(TK,0,1-points-bridle); coatw=np.clip(coatw,0,1)*(~eye)
sm=lambda a: gaussian_filter(a.astype(float),0.7)
A1=np.stack([sm(coatw),sm(points),sm(bridle)],2)
# a field of slow noise through the body for patches, a fine one for dapples, the blaze down the face, the height for socks
rng=np.random.default_rng(5); 
def noise3(p,f,seed):
    r=np.random.default_rng(seed); g=r.random((24,24,24)); q=(p*f+7.3)%23; i=np.floor(q).astype(int); t=q-i; t=t*t*(3-2*t); v=0
    for dx in (0,1):
        for dy in (0,1):
            for dz in (0,1): v=v+g[(i[...,0]+dx)%24,(i[...,1]+dy)%24,(i[...,2]+dz)%24]*(t[...,0] if dx else 1-t[...,0])*(t[...,1] if dy else 1-t[...,1])*(t[...,2] if dz else 1-t[...,2])
    return v
Q=np.stack([ax*1.3+x*0.55,y,z],2); patch=noise3(Q,2.6,3)*0.72+noise3(Q,5.6,4)*0.28; dap=noise3(PM,15,8)*0.6+noise3(PM,27,9)*0.4; blaze=ss(0.052,0.020,ax+0.012*(noise3(PM,20,11)-0.5)*2)*ss(1.02,1.10,y)*ss(0.70,0.76,z)*ss(1.60,1.54,y)
A2=np.stack([np.clip(y/1.1,0,1),np.clip(patch,0,1),np.clip(np.where(blaze>0.02,0.5+blaze*0.5,np.clip(dap,0,1)*0.48),0,1)],2)
for n_,a in (('horsemask',A1),('horsefield',A2)): Image.fromarray((a*255).astype(np.uint8)).save(f'{n_}.png'); Image.fromarray((a*255).astype(np.uint8)).save(f'/home/claude/game/tex/{n_}.webp',quality=82,method=6)
np.savez('horsebake.npz',P=P2,idx=idx); json.dump({'parts':parts,'i':cnt,'v':len(P2)},open('hparts.json','w'))
import os; print([os.path.getsize(f'/home/claude/game/tex/{n}.webp') for n in ('horsemask','horsefield')])
print('coat mean',(S*A1[...,:1]).sum((0,1))/A1[...,0].sum(),'points mean',(S*A1[...,1:2]).sum((0,1))/A1[...,1].sum())
Image.fromarray(np.hstack([(A1*255).astype(np.uint8)[::2,::2],(A2*255).astype(np.uint8)[::2,::2]])).save('hm.png')
