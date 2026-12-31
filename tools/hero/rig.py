import numpy as np, scipy.sparse as sp
from prep import *
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
p=G.copy(); n=GN.copy(); r_,g_,b_=C.T; V=len(p)
p[:,2]-=0.03; T=p.copy()
x,y,z=T.T; ax=np.abs(x); sd=np.sign(x)
SX,SY,EL=0.165,1.22,0.395
blue=b_>r_*1.08; straw=(r_>b_*1.45)&(r_>.30)&~blue
# weld map: the same point on both sides of a texture seam moves as one
key=np.round(T,5); _,rep=np.unique(key,axis=0,return_inverse=True); rep=rep.ravel(); M=rep.max()+1
W=rep[I]; e=np.concatenate([W[:,[0,1]],W[:,[1,2]],W[:,[2,0]]]); A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(M,M)).tocsr(); A=((A+A.T)>0).astype(float); D=sp.diags(1/np.maximum(A.sum(1).A1 if hasattr(A.sum(1),'A1') else np.asarray(A.sum(1)).ravel(),1)); Lp=D@A
cnt=np.bincount(rep,minlength=M)
def smooth(w,k,mix=.6):
    q=np.bincount(rep,w,minlength=M)/cnt
    for _ in range(k): q=q*(1-mix)+(Lp@q)*mix
    return q[rep]
rd=np.hypot(y-1.362,z+0.112-0.14*x); roll=(rd<0.094)&(ax<0.36)&(y>1.288)&~((ax<.16)&(z>-.045))
hat=(y>1.425)&~(roll&(y<1.43)); arm_y=(y>1.08)&(y<1.34)
# ---- head: hat, face, hair, neck; the hat's cord hangs from it and gives way as it reaches the chest
rad=np.hypot(x,z-0.02); headw=np.where(hat,1.0,np.where(roll,0.0,ss(1.265,1.335,y)*(1-ss(.115,.15,rad))))
cord=(ax<0.035)&(z>0.115)&(y>1.10)&(y<1.36)&~blue; headw=np.where(cord,np.maximum(headw,ss(1.12,1.33,y)),headw)
headw=smooth(headw,2)
# ---- arms: the sleeve turns with the shoulder; the straw over it only partly, the roll on the back not at all
sl=ss(.135,.265,ax)*ss(1.055,1.135,y-0.0)                          # the side of the chest stays
far=ss(.30,.40,ax); sl=np.maximum(sl,far*(ax>.30))
cape=straw&(ax<.42)&(z<.2)&~roll&(y>.88)
front=ss(-.10,.02,z); cw=ss(.13,.34,ax)*(0.50+0.30*front)
armw=np.where(roll,0,np.where(cape,cw,sl)); armw=np.where(hat|(y<1.0)&~cape,0,armw); armw=np.where(headw>.5,0,armw); armw=np.where(cape,smooth(armw,14),smooth(armw,5))
armw=np.where(ax>.40,1.0,armw); armw=np.where(roll,0,armw)
low=ss(EL-.06,EL+.06,ax)*(ax>.3)*(y>1.1)*(~roll)*(~cape); hand=ss(.535,.585,ax)
# ---- legs
kx=np.clip(ax/.06,0,1); legw=ss(.84,.58,y)*(kx+(1-kx)*ss(.64,.56,y)); legw=np.where((ax>.28)|(cape),0,legw); legw=smooth(legw,3); kneew=ss(.51,.33,y)
isarm=(y>.88); up=np.where(cape|roll,1,ss(.74,.92,y)); tw=np.where(cape|roll,1,ss(.72,1.14,y)); up=np.where(ax>.24,1,up)*(y>.6); tw=np.where(ax>.24,1,tw)*(y>.6)
sway=np.where(cape&(z<0),ss(1.16,.92,y),0)*1.0+np.where(cape&(z>=0),ss(1.2,1.02,y)*.35,0); sway=smooth(sway,2)
np.savez('w.npz',p=T,n=n,uv=UV,i=I,c=np.stack([armw,headw,np.where(isarm,sway,legw)],1),c2=np.stack([low,roll*1.,hand],1),c3=np.stack([cape*1.,up,tw],1))

# ================= from the T-pose to standing with the arms down
def rot(q,m,axis,cen,ang):
    """turn points q and normals m about an axis (0,1,2) through cen, each by its own angle"""
    a,b=[(1,2),(2,0),(0,1)][axis]; c,s=np.cos(ang),np.sin(ang); d0=q[:,a]-cen[a]; d1=q[:,b]-cen[b]; q=q.copy(); m=m.copy()
    q[:,a]=cen[a]+d0*c-d1*s; q[:,b]=cen[b]+d0*s+d1*c; m0=m[:,a].copy(); m1=m[:,b].copy(); m[:,a]=m0*c-m1*s; m[:,b]=m0*s+m1*c; return q,m
# the hands: fingers curl round a grip
KN=.652; info={}
for s in (1,-1):
    h=(x*s>.60); f=(x*s>KN); fx=x[f]*s; k=np.polyfit(fx,z[f],1); zc=lambda u:np.polyval(k,u)
    Lf=(x[f]*s).max()-KN; TH=3.5; R=Lf/TH; u=np.clip(p[f][:,0]*s-KN,0,None); hh=p[f][:,2]-zc(p[f][:,0]*s); zb=zc(KN); th=u/R
    q=p[f].copy(); q[:,0]=s*(KN+(R-hh)*np.sin(th)); q[:,2]=zb+R-(R-hh)*np.cos(th); p[f]=q
    m=n[f].copy(); a=th; nx=m[:,0]*s; nz=m[:,2]; m[:,0]=s*(nx*np.cos(a)-nz*np.sin(a)); m[:,2]=nx*np.sin(a)+nz*np.cos(a); n[f]=m
    info[s]=np.array([s*KN,np.mean(y[f]),zb+R]); print('hand',s,'grip',info[s].round(3),'R',round(R,4),'slope',k.round(3))
    thumb=(x*s>.585)&(x*s<.70)&(y>info[s][1]+.028); t=ss(info[s][1]+.02,info[s][1]+.07,y)*thumb           # the thumb closes over them
    p,n=rot(p,n,0,(0,info[s][1]+.02,zb-.0),t*0.9)
grip={s:info[s].copy() for s in info}
armc={s:np.array([0,1.205,.0 if s>0 else -.012]) for s in (1,-1)}
for s in (1,-1):
    m_=(sd==s); tws=ss(.36,.56,ax)*m_*(~cape)*(~roll)*(y>1.05)*1.35                                        # forearms turn so the palms face in
    cen=(0,1.222,.02 if s>0 else .005); p,n=rot(p,n,0,cen,tws); g=grip[s][None].copy(); g,_=rot(g,g,0,cen,np.array([1.35])); grip[s]=g[0]
def stretch(q):
    a=np.abs(q[:,0]); s=np.sign(q[:,0]); d=a-SX; e=EL-SX; o=np.where(d<0,d,np.where(d<e,d*(.26/e),.26+(d-e)*(.26/(.655-EL)))); return s*(SX+o)
wst=(armw>.02)&~cape&~roll; nx=stretch(p); p[:,0]=np.where(wst,p[:,0]+(nx-p[:,0])*np.clip(armw*1.5,0,1),p[:,0])
for s in grip: grip[s][0]=stretch(grip[s][None])[0]
DOWN=np.radians(77)
for s in (1,-1):
    m_=(sd==s); p,n=rot(p,n,2,(s*SX,SY,0),-s*DOWN*armw*m_); g=grip[s][None].copy(); g,_=rot(g,g,2,(s*SX,SY,0),np.array([-s*DOWN])); grip[s]=g[0]
    p,n=rot(p,n,2,(s*.085,.78,0),-s*0.085*legw*m_*(y<.86))
for s in (1,-1):                                                       # the grip comes to lie on the arm's own line, so whatever is held turns inside the fist
    dn=np.clip((SY-p[:,1])/(SY-.70),0,1.15)*(sd==s)*armw*(~cape)*(~roll)*(ax>.2); p[:,2]-=grip[s][2]*dn; grip[s][2]=0
HS=1.12; c0=np.array([0,1.285,.0]); p=np.where(headw[:,None]>0,p+(p-c0)*(HS-1)*headw[:,None]+np.array([0,.012,0])*headw[:,None],p)
p[:,1]-=p[:,1].min()
n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
print('grips',{s:grip[s].round(3) for s in grip},'height',p[:,1].max().round(3))
E=lambda q:np.max([np.linalg.norm(q[I[:,a]]-q[I[:,b]],axis=1) for a,b in((0,1),(1,2),(2,0))],axis=0)
cr=roll[I].any(1)&~roll[I].all(1); bad=(E(p)>.03)&(E(p)>1.7*E(T)); print('torn away',(bad&cr).sum(),'other long faces',(bad&~cr).sum()); I=I[~(bad&cr)]
def tidy(I,least):
    q=rep[I]; ee=np.concatenate([q[:,[0,1]],q[:,[1,2]]]); g=sp.coo_matrix((np.ones(len(ee)),(ee[:,0],ee[:,1])),(M,M)); from scipy.sparse.csgraph import connected_components as cc
    _,l=cc(g,False); f=np.bincount(l[q[:,0]]); k=f[l[q[:,0]]]>=least; print('loose bits dropped',(~k).sum()); return I[k]
I=tidy(I,60)
# the jacket's shoulder, under the straw where the roll was fused to it
for s_ in (1,-1):
    nu,nv=14,9; c=np.array([s_*.200,1.170,-.035]); R3=np.array([.092,.128,.088]); vs=[];ns=[];us=[]
    for j in range(nv):
        for i in range(nu+1):
            a=2*np.pi*i/nu; b=np.pi*(j/(nv-1)); d=np.array([np.sin(b)*np.cos(a),np.cos(b),np.sin(b)*np.sin(a)]); vs.append(c+d*R3); q=d/R3; ns.append(q/np.linalg.norm(q)); us.append([.325+.035*np.cos(a),.41+.05*(j/(nv-1))])
    b0=len(p); fs=[]
    for j in range(nv-1):
        for i in range(nu): k=b0+j*(nu+1)+i; fs+=[(k,k+1,k+nu+2),(k,k+nu+2,k+nu+1)]
    k=len(vs); p=np.vstack([p,vs]); n=np.vstack([n,ns]); UV=np.vstack([UV,us]); I=np.vstack([I,fs]); add=lambda w,v:np.concatenate([w,np.full(k,v,float)])
    armw=add(armw,.62); low=add(low,0); hand=add(hand,0); headw=add(headw,0); legw=add(legw,0); kneew=add(kneew,0); up=add(up,1); tw=add(tw,1); sway=add(sway,0); sd=add(sd,s_); T=np.vstack([T,vs])
used=np.unique(I); mp=np.zeros(len(p),int); mp[used]=np.arange(len(used)); I=mp[I]
p,n,UV,T=p[used],n[used],UV[used],T[used]; armw,low,hand,headw,legw,kneew,up,tw,sway,sd=[w[used] for w in (armw,low,hand,headw,legw,kneew,up,tw,sway,sd)]
print('final',len(p),'vertices',len(I),'triangles')
np.savez('rest.npz',p=p,n=n,uv=UV,i=I,c=np.stack([armw,headw,sway],1))
np.savez('rigged.npz',p=p,n=n,uv=UV,i=I,armw=armw,low=low,hand=hand,headw=headw,legw=legw,kneew=kneew,up=up,tw=tw,sway=sway,side=sd,T=T,grip=np.array([grip[1],grip[-1]]))
