# clip.py look name..            : what is in a motion: its length, where it goes, when each hand moves fastest
# clip.py build                  : every clip of clips.json into game/cast/moves.js
# A clip is each joint's turn from the shared rest pose, relative to its parent, so any body plays it. The hips' place is in hip heights. (docs/adr/0013)
import sys, json, gzip, base64, numpy as np
from scipy.spatial.transform import Rotation as Ro, Slerp
HERE=__file__.rsplit('/',1)[0]; sys.path.insert(0,HERE); from glb import *
SRC='/home/claude/dl/rig/'
def load(name):
    g=Glb(SRC+name+'.glb'); D,h,dt=g.motion(); K=g.canon(); Dc=D@K.transpose(0,2,1)[None]; Q=g.joint.copy()
    for b in range(1,NB): p=PARENT[b]; Q[b]=Q[p]+K[p]@(g.joint[b]-g.joint[p])
    top=g.joint[0,1]; low=min(Q[B['LeftToeBase'],1],Q[B['RightToeBase'],1]); Hc=top-low+min(g.joint[B['LeftToeBase'],1],g.joint[B['RightToeBase'],1]); hip=h.copy(); hip[:,1]/=Hc; hip[:,[0,2]]=(hip[:,[0,2]]-g.joint[0,[0,2]])/Hc
    return Dc,hip,dt,Q-Q[0]+[0,Hc,0],Hc
def points(Dc,hip,Q,Hc):                                                # where every joint is, frame by frame, in the source's own size
    F=len(Dc); X=np.zeros((F,NB,3)); X[:,0]=hip*Hc
    for b in range(1,NB): p=PARENT[b]; X[:,b]=X[:,p]+np.einsum('fij,j->fi',Dc[:,p],Q[b]-Q[p])
    return X
def look(n):
    Dc,hip,dt,Q,Hc=load(n); X=points(Dc,hip,Q,Hc); F=len(Dc); feet=X[:,[B['LeftToeBase'],B['RightToeBase']],1].min(1); out=[]
    for s in ('Right','Left'):
        r=X[:,B[s+'Hand']]-X[:,0]; v=np.r_[0,np.linalg.norm(np.diff(r,axis=0),axis=1)/dt]; v=np.convolve(v,np.ones(3)/3,'same'); pk=[i for i in range(2,F-2) if v[i]==v[max(0,i-6):i+7].max() and v[i]>2.2]; out.append(s[0]+' '+' '.join(f'{i}:{v[i]:.1f}' for i in pk))
    fw=Dc[:,0]@np.array([0,0,1.]); yaw=np.degrees(np.unwrap(np.arctan2(fw[:,0],fw[:,2]))); ch=Dc[:,3]@np.array([0,0,1.]); cy=np.degrees(np.unwrap(np.arctan2(ch[:,0],ch[:,2])))
    print(f"{n:12s} frames {F} at {1/dt:.0f}  goes {((hip[-1]-hip[0])*Hc).round(2).tolist()}  height {hip[:,1].min():.2f}..{hip[:,1].max():.2f}  low foot {feet.min():.2f}..{feet.max():.2f}  hips face {[round(yaw[int(F*k)]) for k in (0,.25,.5,.75,.99)]}  chest {[round(cy[int(F*k)]) for k in (0,.25,.5,.75,.99)]}\n             hands {' | '.join(out)}")
def cycle(D,h,lo,hi):                                                   # where a walk comes round again
    q=m2q(D); best=None
    for P in range(lo,min(hi,len(D)-2)):
        for a in range(0,max(1,len(D)-P-1),2):
            e=(1-np.abs((q[a]*q[a+P]).sum(-1))).sum()+(1-np.abs((q[a+1]*q[a+P+1]).sum(-1))).sum()
            if best is None or e<best[0]: best=(e,a,P)
    return best
def build():
    T=json.load(open(HERE+'/clips.json')); out={}; blob=b''
    for name,c in T.items():
        Dc,hip,dt,Q,Hc=load(c['from']); a,b=c.get('cut',[0,len(Dc)-1]); b=min(b,len(Dc)-1); note=''
        if c.get('cycle'): e,a,P=cycle(Dc,hip,*c['cycle']); b=a+P; note=f'cycle {a}+{P} err {e:.3f}'
        fps=c.get('fps',20); n=max(2,int(round((b-a)*dt*fps))+(0 if c.get('loop') else 1)); at=np.linspace(a,b,n+1)[:n] if c.get('loop') else np.linspace(a,b,n)
        L=np.empty((len(Dc),NB,3,3)); L[:,0]=Dc[:,0]
        for k in range(1,NB): L[:,k]=np.einsum('fji,fjk->fik',Dc[:,PARENT[k]],Dc[:,k])
        fr=np.arange(len(Dc)); q=np.stack([Slerp(fr,Ro.from_matrix(L[:,k]))(at).as_quat() for k in range(NB)],1); hp=np.stack([np.interp(at,fr,hip[:,i]) for i in range(3)],1)
        if c.get('turn'): r=Ro.from_euler('y',c['turn'],degrees=True); q[:,0]=(r*Ro.from_quat(q[:,0])).as_quat(); hp=r.apply(hp)
        if c.get('loop'):                                              # the two ends are drawn together over the last fifth
            m=max(2,n//5); aft=min(len(Dc)-1,b); qe=np.stack([Slerp(fr,Ro.from_matrix(L[:,k]))([aft]).as_quat()[0] for k in range(NB)]); 
            if c.get('turn'): qe[0]=(r*Ro.from_quat(qe[0])).as_quat()
            for k in range(NB):
                d=Ro.from_quat(q[0,k])*Ro.from_quat(qe[k]).inv(); v=d.as_rotvec()
                for i in range(m): w=(i+1)/(m+1); w=w*w*(3-2*w); q[n-m+i,k]=(Ro.from_rotvec(v*w)*Ro.from_quat(q[n-m+i,k])).as_quat()
            pe=np.array([np.interp(aft,fr,hip[:,i]) for i in range(3)]); hp[:,[0,2]]-=np.outer(np.arange(n)/n,(pe-hip[a])[[0,2]] if not c.get('turn') else (r.apply(pe)-r.apply(hip[a]))[[0,2]]); hp[:,1]-=np.linspace(0,1,n)*(pe[1]-hip[a][1])
        else: hp[:,[0,2]]-=np.outer(np.linspace(0,1,n),(hp[-1]-hp[0])[[0,2]])
        base=hp[:,[0,2]].mean(0) if c.get('loop') else hp[0,[0,2]]; hp[:,[0,2]]-=base; k=c.get('stay',1); hp[:,[0,2]]*=k
        gait=None
        if c.get('gait'):                                              # a step begins with the left foot furthest forward, and the ground passes as fast as the foot that stands on it
            D=np.empty((n,NB,3,3)); D[:,0]=Ro.from_quat(q[:,0]).as_matrix()
            for k in range(1,NB): D[:,k]=D[:,PARENT[k]]@Ro.from_quat(q[:,k]).as_matrix()
            X=points(D,hp,Q,Hc); fl,frr=X[:,B['LeftFoot']],X[:,B['RightFoot']]; i0=int(np.argmax(fl[:,2]-frr[:,2])); q=np.roll(q,-i0,0); hp=np.roll(hp,-i0,0); X=np.roll(X,-i0,0); T=(b-a)*dt; sp=[]
            for f in ('LeftToeBase','RightToeBase'):
                y=X[:,B[f],1]; v=(np.roll(X[:,B[f],2],-1)-np.roll(X[:,B[f],2],1))/(2*T/n); low=y<y.min()+(y.max()-y.min())*.18; sp+=list(-v[low&(v<0)])
            gait=float(np.median(sp))/Hc; note+=f' speed {gait*Hc:.2f} m/s, one turn {T:.2f}s'
        q*=np.where(q[...,3:]<0,-1,1); raw=np.zeros((n,NB+1,3),'<i2'); raw[:,1:]=np.round(q[...,:3]*32767); raw[:,0]=np.round(hp*8000); raw=raw.transpose(1,2,0).copy(); d=np.diff(raw.astype(int),axis=2,prepend=0); d=((d+32768)%65536-32768).astype('<i2')    # each number's run of frames together, as steps: it packs far smaller
        out[name]={k:v for k,v in dict(at=len(blob),n=n,fps=round(n/((b-a)*dt),3) if c.get('loop') else round((n-1)/((b-a)*dt),3),loop=bool(c.get('loop')) or None,gait=round(gait,4) if gait else None).items() if v is not None}; blob+=d.tobytes(); print(f"{name:12s} {c['from']:10s} {n:4d} frames {n/out[name]['fps']:.2f}s {note}")
    gz=gzip.compress(blob,9); bd=json.dumps(dict(joints=NB,q=32767,hip=8000,clips=out),separators=(',',':'))
    open('/home/claude/game/cast/moves.js','w').write("// Every movement of the valley's people: Higgsfield's motion library, taken off the characters it was fitted to by tools/skeleton/clip.py. Do not edit by hand.\n// For each clip and joint, x y z of its turn from the shared rest pose (relative to its parent), frame by frame, as steps; the first track is where the hips are.\nexport const MOVES = "+bd[:-1]+",data:'"+base64.b64encode(gz).decode()+"'};\n"); print(len(out),'clips',len(gz)*4//3//1000,'kB')
if __name__=='__main__':
    if sys.argv[1]=='look': [look(n) for n in sys.argv[2:]]
    else: build()
