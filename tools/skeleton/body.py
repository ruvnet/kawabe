# body.py name [key=value..]: from a rigged GLB (dl/rig/name.glb) and the slimmed model it was made from (cast/name) to game/cast/name.js
# keys: tall (1.66), tex (768), light, sat, skirt (how far the two legs share a robe, 0..1), turn (0 when the slimmed model is the rigged one itself)
import sys, json, gzip, base64, io, ctypes, numpy as np
from PIL import Image
from scipy.spatial import cKDTree
sys.path.insert(0,__file__.rsplit('/',1)[0]); from glb import *
name=sys.argv[1]; opt=dict(a.split('=') for a in sys.argv[2:]); num=lambda k,d: float(opt.get(k,d)); D=f'/home/claude/cast/{name}/'
g=Glb(f'/home/claude/dl/rig/{name}.glb'); t=(lambda a:np.stack([-a[:,2],a[:,1],a[:,0]],1)) if num('turn',1) else (lambda a:a)                      # (turn=0: the slimmed model already faces the way the rigged one does)
P=np.fromfile(D+'pos.f32','f4').reshape(-1,3).astype(float); N=np.fromfile(D+'nrm.f32','f4').reshape(-1,3).astype(float); U=np.fromfile(D+'uv.f32','f4').reshape(-1,2).astype(float); I=[np.fromfile(D+f'i{k}.u32','u4') for k in range(3)]
P=t(P); N=t(N); lo=P.min(0); hi=P.max(0); s=1.7/(hi[1]-lo[1]); P=(P-[(lo[0]+hi[0])/2,lo[1],0])*s; off=g.P.mean(0)*0; off[2]=((g.P.max(0)+g.P.min(0))/2-(P.max(0)+P.min(0))/2)[2]; P=P+off
d,k=cKDTree(g.P).query(P,k=4); w=1/(d+1e-4)**2; w/=w.sum(1,keepdims=True); W=(g.W[k]*w[...,None]).sum(1)                       # each point takes the weights of the same place on the rigged copy
if d[:,0].max()>.02: print('!! rigged copy differs by',d[:,0].max())
# ---- legs the rigging service placed wrongly (both at the middle of the two): bones put where the legs are, and each point below the hem given to the leg it belongs to (legs.json: knee, ankle, ball, tip of each)
import os; LG=json.load(open(__file__.rsplit('/',1)[0]+'/legs.json')).get(name) if os.path.exists(__file__.rsplit('/',1)[0]+'/legs.json') else None
if LG:
    top=LG['hem']; dist=[]; new=np.zeros_like(W); ramp=lambda a,b,v:np.clip((v-a)/(b-a),0,1)**2*(3-2*np.clip((v-a)/(b-a),0,1))
    for sd in ('Left','Right'):
        k,an,ba,ti=[np.array(v,float) for v in LG[sd]]; u=g.joint[B[sd+'UpLeg']]; g.joint[B[sd+'Leg']]=k; g.joint[B[sd+'Foot']]=an; g.joint[B[sd+'ToeBase']]=ba; g.tip[sd+'ToeBase']=ti
        sg=lambda a,b:np.linalg.norm(P-a-np.clip(((P-a)@(b-a))/((b-a)@(b-a)),0,1)[:,None]*(b-a),axis=1); dist.append(np.minimum.reduce([sg(u,k)*.8,sg(k,an),sg(an,ba),sg(ba,ti)]))
        al=lambda a,b,c:((P-b)@((c-b)/np.linalg.norm(c-b)+(b-a)/np.linalg.norm(b-a)))/2                      # how far past a joint a point lies, along the bend
        kn=ramp(-.06,.06,al(u,k,an)); ft=ramp(-.03,.03,al(k,an,ba))*kn; to=ramp(-.02,.02,al(an,ba,ti))*ft; new[:,B[sd+'UpLeg']]=1-kn; new[:,B[sd+'Leg']]=kn-ft; new[:,B[sd+'Foot']]=ft-to; new[:,B[sd+'ToeBase']]=to
    isl=(dist[0]<dist[1])[:,None]; Li=[B['Left'+k] for k in ('UpLeg','Leg','Foot','ToeBase')]; Ri=[B['Right'+k] for k in ('UpLeg','Leg','Foot','ToeBase')]; new[:,Li]*=isl; new[:,Ri]*=~isl
    arms=W[:,[B[a+b] for a in ('Left','Right') for b in ('Arm','ForeArm','Hand')]].sum(1); dn=(ramp(0,1,(top-P[:,1])/.03)*(arms<.3))[:,None]; W=W*(1-dn)+new*dn
# ---- fingers: two more joints a hand, so that it can close round something
BN=BONES+['LeftFingers','LeftTips','RightFingers','RightTips']; PA=PARENT+[B['LeftHand'],22,B['RightHand'],24]; J=np.vstack([g.joint,np.zeros((4,3))]); W=np.hstack([W,np.zeros((len(W),4))]); reach={}
for sd,x,f0 in (('Left',1,22),('Right',-1,24)):
    h=g.joint[B[sd+'Hand']]; wh=W[:,B[sd+'Hand']]; m=wh>.5; X=(P[:,0]-h[0])*x; L=np.quantile(X[m],.985); zc=np.median(P[m&(X>L*.35)&(X<L*.6),2]) if (m&(X>L*.35)&(X<L*.6)).any() else h[2]; yc=np.median(P[m&(X>L*.4),1]); kn=L*.52; tp=L*.76
    J[f0]=[h[0]+x*kn,yc,zc]; J[f0+1]=[h[0]+x*tp,yc,zc]; reach[sd]=(L,yc,zc); sm=lambda a,b,v:np.clip((v-a)/(b-a),0,1)**2*(3-2*np.clip((v-a)/(b-a),0,1)); a=sm(kn-.018,kn+.018,X)*wh; b=sm(tp-.014,tp+.014,X)*wh; W[:,B[sd+'Hand']]-=a; W[:,f0]=a-b; W[:,f0+1]=b
# ---- feet that stand close together must not pull at each other: below the ankle a point belongs wholly to the leg it is nearer to
seg=lambda p,a,b:np.linalg.norm(p-a-np.clip(((p-a)@(b-a))/((b-a)@(b-a)),0,1)[:,None]*(b-a),axis=1)
Lb=[B['Left'+k] for k in ('UpLeg','Leg','Foot','ToeBase')]; Rb=[B['Right'+k] for k in ('UpLeg','Leg','Foot','ToeBase')]; low=0 if LG else np.clip((max(g.joint[Lb[2]][1],g.joint[Rb[2]][1])+.09-P[:,1])/.05,0,1)
dl=np.minimum(seg(P,g.joint[Lb[1]],g.joint[Lb[2]]),seg(P,g.joint[Lb[2]],g.tip['LeftToeBase'])); dr=np.minimum(seg(P,g.joint[Rb[1]],g.joint[Rb[2]]),seg(P,g.joint[Rb[2]],g.tip['RightToeBase'])); isL=dl<dr
for a_,b_ in zip(Lb,Rb):
    m1=W[:,b_]*low*isL; m2=W[:,a_]*low*~isL; W[:,a_]+=m1-m2; W[:,b_]+=m2-m1
# ---- a robe that hangs over both legs: they share it across the middle, so that it does not tear when one leg goes forward
sk=num('skirt',0)
if sk>0:
    Lh=['LeftUpLeg','LeftLeg']; Rh=['RightUpLeg','RightLeg']; cx=(g.joint[B['LeftUpLeg']][0]+g.joint[B['RightUpLeg']][0])/2; hw=abs(g.joint[B['LeftUpLeg']][0]-cx)*2.2; f=np.clip((P[:,0]-cx)/hw*.5+.5,0,1)[:,None]; f=f*f*(3-2*f); yk=g.joint[B['LeftFoot']][1]; hem=np.clip((P[:,1]-yk*.9)/.08,0,1)[:,None]*sk
    l=[B[n] for n in Lh]; r=[B[n] for n in Rh]; tot=W[:,l]+W[:,r]; W[:,l]=W[:,l]*(1-hem)+tot*f*hem; W[:,r]=W[:,r]*(1-hem)+tot*(1-f)*hem
o=np.argsort(-W,1); 
for c in range(4,W.shape[1]): W[np.arange(len(W)),o[:,c]]=0
W[W<.012]=0; W/=W.sum(1,keepdims=True)
# ---- into the pose that everybody shares, and to the game's size
K=np.concatenate([g.canon(),np.tile(np.eye(3),(4,1,1))]); K[22]=K[23]=K[B['LeftHand']]; K[24]=K[25]=K[B['RightHand']]
if LG:                                                                      # and the feet flat, both pointing ahead
    for sd in ('Left','Right'):
        an,ba,ti=[np.array(v,float) for v in LG[sd][1:]]; K[B[sd+'Foot']]=between(ba-an,np.array(LG.get('foot',[0,-.09,.082]))); K[B[sd+'ToeBase']]=between(ti-ba,np.array([0,-.013,.065]))
Q=J.copy()
for b in range(1,26): p=PA[b]; Q[b]=Q[p]+K[p]@(J[b]-J[p])
V=np.einsum('vb,bvi->vi',W,np.einsum('bij,bvj->bvi',K,P[None]-J[:,None])+Q[:,None]); n=np.einsum('vb,bij,vj->vi',W,K,N); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-6)
foot=(W[:,[B['LeftFoot'],B['LeftToeBase'],B['RightFoot'],B['RightToeBase']]].sum(1)>.5); gy=np.quantile(V[foot,1],.01) if foot.any() else V[:,1].min(); S=num('tall',1.66)/(V[:,1].max()-gy); cz=(Q[14,2]+Q[18,2])/2
V=(V-[0,gy,cz])*S; Q=(Q-[0,gy,cz])*S
# ---- centres of rotation
T=I[0].reshape(-1,3); ct=V[T].mean(1).astype('f4'); ar=(np.linalg.norm(np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]),axis=1)/2).astype('f4'); wt=W[T].mean(1).astype('f4'); C=np.zeros((len(V),4),'f4'); fp=lambda a:a.ctypes.data_as(ctypes.POINTER(ctypes.c_float)); wv=W.astype('f4'); wt=np.ascontiguousarray(wt)
ctypes.CDLL('/tmp/cor.so').cor(len(V),len(T),W.shape[1],fp(wv),fp(wt),fp(ct),fp(ar),fp(C)); none=C[:,3]==0; C=np.where(none[:,None],V,C[:,:3])
# ---- pack: 32 bytes a point
o=np.argsort(-W,1)[:,:4]; q=np.take_along_axis(W,o,1); q8=np.round(q/q.sum(1,keepdims=True)*255).astype(int); q8[:,0]+=255-q8.sum(1); u=np.mod(U,1.0); R=2.0
rec=np.zeros(len(V),dtype=[('p','<i2',4),('n','i1',4),('u','<u2',2),('j','u1',4),('w','u1',4),('c','<i2',4)]); rec['p'][:,:3]=np.clip(np.round(V/R*32767),-32767,32767); rec['n'][:,:3]=np.round(n*127); rec['u']=np.round(u*65535); rec['j']=o; rec['w']=q8; rec['c'][:,:3]=np.clip(np.round(C/R*32767),-32767,32767)
raw=rec.tobytes()+b''.join(i.astype('<u2').tobytes() for i in I); size=int(num('tex',768))
im=np.asarray(Image.open(D+'color.png').convert('RGB').resize((size,size),Image.LANCZOS))/255.; im=im**num('light',.82)*1.05; l=im@np.array([.3,.59,.11]); im=l[...,None]+(im-l[...,None])*num('sat',1.12); im=Image.fromarray((np.clip(im,0,1)*255).astype('u1')); f=io.BytesIO(); im.save(f,'WEBP',quality=int(num('q',82)),method=6); im.save(D+'skin.png')
hold={sd:[round(float(v),4) for v in (Q[f0]+[0,-.030*S,0]+np.array([(-1 if sd=='Left' else 1)*.012,0,0]))] for sd,f0 in (('Left',22),('Right',24))}
head={'v':len(V),'i':[len(i) for i in I],'stride':32,'tall':num('tall',1.66),'joints':[round(float(v),4) for v in Q.reshape(-1)],'grip':[hold['Right'],hold['Left']]}
B64=lambda b:base64.b64encode(b).decode(); mesh=gzip.compress(raw,9); out=opt.get('out',f'/home/claude/game/cast/{name}.js')
open(out,'w').write(f"// {name}: a Higgsfield model (Tripo H3.5) with the skeleton its rigging fitted, made ready by tools/skeleton. mesh: gzip of 32-byte points, then three lists of 16-bit corners; skin: WebP\nexport const BODY = "+json.dumps(head,separators=(',',':'))[:-1]+",mesh:'"+B64(mesh)+"',skin:'"+B64(f.getvalue())+"'};\n")
np.savez(D+'body.npz',V=V,n=n,W=W,Q=Q,C=C,U=U,i0=I[0]); print(name,'points',len(V),'kB',(len(mesh)*4//3+len(f.getvalue())*4//3)//1000,'fit',round(float(d[:,0].max()),4),'hip',Q[0].round(2).tolist(),'arm',Q[7].round(2).tolist(),'hand',Q[9].round(2).tolist(),'multi',round(float((~none).mean()),2))
