# rig.py name [key=value...]: joints for any T-posed figure. It measures the model (where the arms leave the body, how long they are, where the neck is), fits it to
# the game's own skeleton (tools/blender/rig.py: knee .42, hip .78, elbow .96, shoulder 1.22, neck 1.30, hand .70), lets the arms down and curls the hands, and gives
# every point its share in each joint. Writes game/cast/<name>.js, which js/castbody.js reads. Same points and shares as the wayfarer's body, so the same shader poses it.
import sys, numpy as np, scipy.sparse as sp, gzip, json, base64, io, os
from PIL import Image
name=sys.argv[1]; o=dict(a.split('=') for a in sys.argv[2:]); num=lambda k,d: float(o.get(k,d)); D=f'/home/claude/cast/{name}/'
L=lambda f,t,k: np.fromfile(D+f,t).reshape(-1,k)
P,N,UV=L('pos.f32','f4',3),L('nrm.f32','f4',3),L('uv.f32','f4',2); I=[L(f'i{k}.u32','u4',3) for k in range(3)]
p=np.stack([-P[:,2],P[:,1],P[:,0]],1).astype('f8'); n=np.stack([-N[:,2],N[:,1],N[:,0]],1).astype('f8'); p[:,1]-=p[:,1].min(); H=p[:,1].max()
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
x,y,z=p.T; ax=np.abs(x); sd=np.where(x<0,-1.,1.); X=ax.max()
# ---- measure
fit={}
for s in (1,-1):
    q=(x*s>X*.62)&(x*s<X*.86); cy=[];cz=[];cx=[]
    for a in np.linspace(.62,.84,9)*X:
        m=(x*s>=a)&(x*s<a+.03*X)
        if m.sum()<4: continue
        yy=y[m]; top=np.percentile(yy,96); th=min(top-np.percentile(yy,4),.075*H); cy.append(top-th/2); cz.append(np.median(z[m])); cx.append(a+.015*X)
    fit[s]=(np.polyfit(cx,cy,1),np.polyfit(cx,cz,1))
armY=np.mean([np.polyval(fit[s][0],.30*X) for s in fit]); axisY=np.where(sd>0,np.polyval(fit[1][0],ax),np.polyval(fit[-1][0],ax)); axisZ=np.where(sd>0,np.polyval(fit[1][1],ax),np.polyval(fit[-1][1],ax))
wide=[(ax[(y>=a)&(y<a+.012*H)&(ax<.2*H)].max(initial=0) if ((y>=a)&(y<a+.012*H)).any() else 9,a) for a in np.linspace(armY+.03*H,armY+.12*H,12)]; neck=o.get('neck'); neck=float(neck)*H if neck else min(wide)[1]
hip=num('hip',.475)*H; knee=num('knee',.255)*H; S=1.22/armY; print(f'{name:9s} H {H:.3f} span {X:.3f} arm {armY/H:.3f} neck {neck/H:.3f} scale {S:.3f}',end=' ')
# ---- fit to the skeleton: heights by pieces, widths by one scale, arms to their own length
hs=[0,knee,hip,armY,neck,H]; ht=[0,.42,.78,1.22,max(1.30,1.22+(neck-armY)*S*.9),0]; ht[5]=ht[4]+(H-neck)*S*num('head',1.06)
fy=lambda v: np.interp(v,hs,ht); T=np.stack([x*S,fy(y),z*S],1); T[:,2]-=np.median(T[(ax<.12*H)&(y>hip)&(y<armY)][:,2])-.0
aY=fy(axisY); aY=1.22+(axisY-armY)*S; x,y,z=T.T; ax=np.abs(x); X=ax.max(); SX,SY=num('sx',.158),1.215; aZ=np.where(sd>0,np.median(z[(sd>0)&(ax>X*.6)]),np.median(z[(sd<0)&(ax>X*.6)]))
sleeve=num('sleeve',0); robe=num('robe',0)
reach=X-.095; EL=SX+(reach-SX)*.5                                   # the middle of the palm, and the elbow halfway to it
key=np.round(T,5); _,rep=np.unique(key,axis=0,return_inverse=True); rep=rep.ravel(); M=rep.max()+1
W=rep[I[0]]; e=np.concatenate([W[:,[0,1]],W[:,[1,2]],W[:,[2,0]]]); A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(M,M)).tocsr(); A=((A+A.T)>0).astype(float); Dg=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1)); Lp=Dg@A; cnt=np.bincount(rep,minlength=M)
def smooth(w,k,mix=.6):
    q=np.bincount(rep,w,minlength=M)/cnt
    for _ in range(k): q=q*(1-mix)+(Lp@q)*mix
    return q[rep]
below=aY-y                                                          # how far under the line of the arm a point hangs
rad=np.hypot(x,z); headw=ss(ht[4]-.045,ht[4]+.03,y)*np.where((y>1.40),1,1-ss(.13,.17,rad)); headw=smooth(headw,2)
armw=ss(num('arm0',.135),num('arm1',.27),ax)*ss(.20,.09,below); hang=(ax>.27)&(below>-.12)&(y>(.70 if sleeve else 1.0)); armw=np.where(hang,1.,armw); armw=np.where((y<(.70 if sleeve else 1.0)),0,armw); armw=np.where(headw>.5,0,armw); armw=smooth(armw,int(num('blend',6))); armw=np.where(ax>.42,1.,armw)
arm=(ax>.13)&(y>.70)&(armw>.004)
low=ss(EL-.06,EL+.06,ax)*arm; hand=ss(reach-.10,reach-.045,ax)*arm
kx=np.clip(ax/.06,0,1); legw=ss(.84,.58,y)*(kx+(1-kx)*ss(.64,.56,y))*(1-.18*robe); legw=np.where(arm&(armw>.3),0,legw); legw=smooth(legw,4 if robe else 2); kneew=ss(.51,.33,y)*(1-.35*robe)
up=np.where(armw>.3,1,ss(.74,.92,y)); tw=np.where(armw>.3,1,ss(.72,1.14,y)); sway=np.where(robe>0,ss(.62,.05,y)*.35,0)*(1-arm)
# ---- from the T-pose to standing
def rot(q,m,axis,cen,ang):
    a,b=[(1,2),(2,0),(0,1)][axis]; ang=np.broadcast_to(ang,len(q)); c,s=np.cos(ang),np.sin(ang); d0=q[:,a]-cen[a]; d1=q[:,b]-cen[b]; q=q.copy(); m=m.copy(); q[:,a]=cen[a]+d0*c-d1*s; q[:,b]=cen[b]+d0*s+d1*c; m0=m[:,a].copy(); m1=m[:,b].copy(); m[:,a]=m0*c-m1*s; m[:,b]=m0*s+m1*c; return q,m
p=T.copy(); slim=1-(1-num('slim',.74))*ss(.12,.20,ax)*ss(.46,.33,ax)*np.clip(armw*1.6,0,1); p[:,1]=aY+(p[:,1]-aY)*slim; p[:,2]=aZ+(p[:,2]-aZ)*slim          # a sleeve that stood out in the T-pose lies closer when the arm hangs
drop=np.where(armw>.2,np.maximum(below-.07,0),0); p[:,1]+=drop*(.55 if sleeve else 0)*armw          # a hanging sleeve is gathered up, or it would lie across the legs
curl=num('curl',1.); KN=reach-.012; grip={}
for s in (1,-1):
    f=(x*s>KN)&arm; zc=aZ[f].mean() if f.any() else 0; yc=y[f].mean() if f.any() else 1.22; Lf=max(X-KN,.04); R=Lf/(3.3*curl+.01); u=np.clip(p[f][:,0]*s-KN,0,None); hh=p[f][:,2]-zc; hv=p[f][:,1]-yc; th=u/R
    # palms face down in a T-pose: the fingers curl downwards round a grip lying along z
    q=p[f].copy(); q[:,0]=s*(KN+(R+hv)*np.sin(th)); q[:,1]=yc-R+(R+hv)*np.cos(th); p[f]=q; m=n[f].copy(); nx=m[:,0]*s; ny=m[:,1]; m[:,0]=s*(nx*np.cos(th)+ny*np.sin(th)); m[:,1]=-nx*np.sin(th)+ny*np.cos(th); n[f]=m; grip[s]=np.array([s*KN,yc-R*.9,zc])
g=lambda s: grip[s][None].copy()
for s in (1,-1):                                                    # forearms turn so that the palms face the body, then the arms swing down
    m_=(sd==s); cen=(0,1.22,aZ[m_].mean()); t=num('twist',0.)
    k=ss(EL-.12,reach-.08,ax)*m_*arm*(1-.6*sleeve); p,n=rot(p,n,0,cen,-t*k*s*0+t*k*-1.0); q,_=rot(g(s),g(s),0,cen,-t); grip[s]=q[0]
def stretch(v): a=np.abs(v[:,0]); s=np.sign(v[:,0]); d=a-SX; return s*(SX+np.where(d<0,d,d*(.52/(reach-SX))))
nx=stretch(p); p[:,0]+= (nx-p[:,0])*np.clip(armw*1.4,0,1)
for s in (1,-1): grip[s][0]=stretch(g(s))[0]
DOWN=np.radians(num('down',78))
for s in (1,-1):
    m_=(sd==s); p,n=rot(p,n,2,(s*SX,SY,0),-s*DOWN*armw*m_); q,_=rot(g(s),g(s),2,(s*SX,SY,0),-s*DOWN); grip[s]=q[0]; spread=num('legs',.05); p,n=rot(p,n,2,(s*.085,.78,0),-s*spread*legw*m_*(y<.86)*(1-robe))
    dn=np.clip((SY-p[:,1])/(SY-.70),0,1.15)*m_*armw; p[:,2]-=grip[s][2]*dn; grip[s][2]=0
p[:,1]-=p[:,1].min(); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
print('grip',grip[1].round(3),grip[-1].round(3),'tall',p[:,1].max().round(3))
np.savez(D+'rest.npz',p=p,n=n,uv=UV,i=I[0],c=np.stack([armw,headw,legw],1))
# ---- pack
V=len(p); armpart=arm&(armw>.02); kind=np.where(armpart,.75,.25)*sd; u8=lambda v:np.clip(np.round(v*255),0,255).astype('u1'); b=np.zeros(V,dtype=[('p','<i2',4),('n','i1',4),('uv','<u2',2),('a','u1',4),('b','u1',4)])
b['p'][:,:3]=np.round(np.clip(p/2,-1,1)*32767); b['p'][:,3]=np.round(kind*32767); b['n'][:,:3]=np.round(np.clip(n,-1,1)*127); b['n'][:,3]=np.round(np.clip(sway,0,1)*127); b['uv']=np.round(np.clip(UV,0,1)*65535)
b['a']=np.stack([u8(np.where(armpart,armw,legw)),u8(np.where(armpart,low,kneew)),u8(headw),u8(hand*armpart)],1); b['b'][:,0]=u8(up); b['b'][:,1]=u8(tw)
ix=np.concatenate([i.ravel() for i in I]).astype('<u2'); gz=gzip.compress(b.tobytes()+ix.tobytes(),9); size=int(num('tex',512))
im=Image.open(D+'color.png').convert('RGB').resize((size,size),Image.LANCZOS); a=np.asarray(im)/255.; a=a**num('light',.82)*1.05; l=a@np.array([.3,.59,.11]); a=l[...,None]+(a-l[...,None])*num('sat',1.12); im=Image.fromarray((np.clip(a,0,1)*255).astype('u1')); im.save(D+'skin.png'); f=io.BytesIO(); im.save(f,'WEBP',quality=80,method=6); tex=f.getvalue()
head=dict(v=V,i=[int(k.size) for k in I],stride=24,grip=[[round(float(v),4) for v in grip[1]],[round(float(v),4) for v in grip[-1]]],tall=round(float(p[:,1].max()),3)); B=lambda v:base64.b64encode(v).decode()
out=f'/home/claude/game/cast/{name}.js'; open(out,'w').write(f"// {name}: a Higgsfield model (Tripo H3.5), slimmed and given joints by tools/cast. mesh: gzip of 24-byte points, then three lists of 16-bit corners; skin: WebP\nexport const BODY = "+json.dumps(head,separators=(',',':'))[:-1]+",mesh:'"+B(gz)+"',skin:'"+B(tex)+"'};\n"); print('   ->',os.path.getsize(out)//1024,'KB')
