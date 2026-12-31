# glb.py: reads a rigged, animated character as Higgsfield's rigging returns it (glTF, one skin of 28 joints), in plain numpy
import json, struct, numpy as np
BONES=['Hips','Spine02','Spine01','Spine','neck','Head','LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RightUpLeg','RightLeg','RightFoot','RightToeBase']
PARENT=[-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,16,0,18,19,20]; B={n:i for i,n in enumerate(BONES)}; NB=len(BONES)
TIP={'Head':'head_end','LeftHand':'LeftHand_End','RightHand':'RightHand_End','LeftToeBase':'LeftToe_end','RightToeBase':'RightToe_end'}
T={5120:'i1',5121:'u1',5122:'i2',5123:'u2',5125:'u4',5126:'f4'}; W={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def q2m(q):
    q=np.asarray(q,float); q=q/np.linalg.norm(q,axis=-1,keepdims=True); x,y,z,w=np.moveaxis(q,-1,0)
    return np.stack([np.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],-1),np.stack([2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],-1),np.stack([2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],-1)],-2)
def m2q(M):
    M=np.asarray(M,float); s=M.shape[:-2]; m=M.reshape(-1,3,3); K=np.empty((len(m),4,4)); t=np.einsum('nii->n',m)
    for i,(a,b,c) in enumerate([(0,1,2)]):
        pass
    K[:,0,0]=m[:,0,0]-m[:,1,1]-m[:,2,2]; K[:,1,1]=m[:,1,1]-m[:,0,0]-m[:,2,2]; K[:,2,2]=m[:,2,2]-m[:,0,0]-m[:,1,1]; K[:,3,3]=t
    K[:,0,1]=K[:,1,0]=m[:,0,1]+m[:,1,0]; K[:,0,2]=K[:,2,0]=m[:,0,2]+m[:,2,0]; K[:,1,2]=K[:,2,1]=m[:,1,2]+m[:,2,1]
    K[:,0,3]=K[:,3,0]=m[:,2,1]-m[:,1,2]; K[:,1,3]=K[:,3,1]=m[:,0,2]-m[:,2,0]; K[:,2,3]=K[:,3,2]=m[:,1,0]-m[:,0,1]
    v=np.linalg.eigh(K/3)[1][:,:,3]; v*=np.where(v[:,3:]<0,-1,1); return v.reshape(*s,4)
def between(a,b):                                                       # the shortest turn that takes direction a to direction b
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); v=np.cross(a,b); c=a@b; V=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+V+V@V/(1+c)
class Glb:
    def __init__(s,path):
        f=open(path,'rb').read(); n=struct.unpack('<I',f[12:16])[0]; s.j=json.loads(f[20:20+n]); s.b=f[28+n:]; j=s.j
        nm=[x.get('name','') for x in j['nodes']]; par={c:i for i,x in enumerate(j['nodes']) for c in x.get('children',[])}
        p=j['meshes'][0]['primitives'][0]; A=p['attributes']; s.P=s.acc(A['POSITION']).astype(float); s.N=s.acc(A['NORMAL']).astype(float); s.U=s.acc(A['TEXCOORD_0']).astype(float); s.I=s.acc(p['indices']).reshape(-1)
        J=s.acc(A['JOINTS_0']).astype(int); WW=s.acc(A['WEIGHTS_0']).astype(float); sk=j['skins'][0]; ibm=s.acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float); names=[nm[i] for i in sk['joints']]
        inv=np.linalg.inv(ibm); s.at={n:inv[i][:3,3] for i,n in enumerate(names)}; s.rest={}
        for i,n in enumerate(names): m=inv[i][:3,:3]; s.rest[n]=m/np.linalg.norm(m,axis=0)
        own=np.zeros((len(names),NB)) 
        for i,n in enumerate(names):
            k=n
            while k not in B:                                           # (a joint above the hips, such as a root, goes with the hips)
                i0=nm.index(k); k=nm[par[i0]] if i0 in par else 'Hips'
            own[i,B[k]]=1
        s.W=np.zeros((len(s.P),NB))
        for c in range(4): s.W+=WW[:,c:c+1]*own[J[:,c]]
        s.W/=np.maximum(s.W.sum(1,keepdims=True),1e-9); s.names=nm; s.par=par
        s.joint=np.array([s.at[n] for n in BONES]); s.tip={k:s.at[v] for k,v in TIP.items()}
    def acc(s,i):
        a=s.j['accessors'][i]; v=s.j['bufferViews'][a['bufferView']]; w=W[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); t=np.dtype('<'+T[a['componentType']]); st=v.get('byteStride')
        if st and st!=w*t.itemsize: raw=np.frombuffer(s.b,'u1',st*(a['count']-1)+w*t.itemsize,o); return np.stack([np.frombuffer(raw[k*st:k*st+w*t.itemsize].tobytes(),t) for k in range(a['count'])])
        r=np.frombuffer(s.b,t,a['count']*w,o).reshape(a['count'],w)
        return r/{'u1':255,'u2':65535}[T[a['componentType']]] if a.get('normalized') else r
    def motion(s):                                                      # every bone's turn from its rest, in the world, and where the hips are: (frames, 22, 3, 3), (frames, 3), seconds a frame
        an=s.j['animations'][0]; nodes=s.j['nodes']; ch={}; t=None
        for c in an['channels']: sm=an['samplers'][c['sampler']]; ch[(c['target']['node'],c['target']['path'])]=s.acc(sm['output']); tt=s.acc(sm['input']).reshape(-1); t=tt if t is None or len(tt)>len(t) else t
        F=len(t); G={}
        def world(i):
            if i in G: return G[i]
            x=nodes[i]; M=np.tile(np.eye(4),(F,1,1)); r=ch.get((i,'rotation')); tr=ch.get((i,'translation')); r=np.tile(x.get('rotation',[0,0,0,1]),(F,1)) if r is None else r; tr=np.tile(x.get('translation',[0,0,0]),(F,1)) if tr is None else tr
            if len(r)!=F: r=r[np.linspace(0,len(r)-1,F).round().astype(int)]
            if len(tr)!=F: tr=tr[np.linspace(0,len(tr)-1,F).round().astype(int)]
            M[:,:3,:3]=q2m(r); M[:,:3,3]=tr; G[i]=world(s.par[i])@M if i in s.par else M; return G[i]
        D=np.stack([world(s.names.index(n))[:,:3,:3]@s.rest[n].T for n in BONES],1); hip=world(s.names.index('Hips'))[:,:3,3]; return D,hip,float(t[-1]-t[0])/(F-1)
    def canon(s):                                                       # the turn each bone needs to stand in the one T-pose that everybody shares: arms level and straight out, legs straight down
        K=np.tile(np.eye(3),(NB,1,1)); X=np.array([1.,0,0]); Y=np.array([0,-1.,0])
        for sd,x in (('Left',X),('Right',-X)):
            a,f,h=[s.joint[B[sd+k]] for k in ('Arm','ForeArm','Hand')]; K[B[sd+'Arm']]=between(f-a,x); K[B[sd+'ForeArm']]=between(h-f,x); K[B[sd+'Hand']]=between(s.tip[sd+'Hand']-h,x)
            u,l,o=[s.joint[B[sd+k]] for k in ('UpLeg','Leg','Foot')]; K[B[sd+'UpLeg']]=between(l-u,Y); K[B[sd+'Leg']]=between(o-l,Y)
        return K
