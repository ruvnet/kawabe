# critter.py [cow sheep fox dog cat raccoon tanuki pigeon eagle trout koi]: the animals. Shapes are blended solids (round-ended cones and balls run into each other), cut into a net, unwrapped,
# and painted point by point; each has its own skeleton (js/critter.js moves it). Written in the people's file format as game/cast/<name>.js, with `rig` beside it: what kind of body it is, and its joints by name.
import sys, io, json, gzip, base64, ctypes, os, subprocess, numpy as np
from PIL import Image
from scipy import ndimage
from skimage import measure
import xatlas, meshoptimizer as mo
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); from beast import Noise,unit,mix,st,octa,tube,fixwind
V=lambda *a:np.array(a,float); no=Noise(77); OUT='/home/claude/game/cast/'
if not os.path.exists('/tmp/cor.so'): subprocess.run(['gcc','-O3','-march=native','-shared','-fPIC',HERE+'/cor.c','-o','/tmp/cor.so','-lm'],check=True)
QJ=['root','spine','chest','neck','neck2','head','jaw','earL','earR','tail1','tail2','tail3','FLa','FLb','FLc','FRa','FRb','FRc','HLa','HLb','HLc','HRa','HRb','HRc']; QP=[-1,0,1,2,3,4,5,5,5,0,9,10,2,12,13,2,15,16,0,18,19,0,21,22]
BJ=['root','neck','head','tail','wL1','wL2','wL3','wR1','wR2','wR3','gL','fL','gR','fR']; BP=[-1,0,1,0,0,4,5,0,7,8,0,10,0,12]
FJ=['root','s1','s2','s3','s4','s5','pL','pR','jaw']; FP=[-1,0,1,2,3,4,0,0,0]
def cone(p,a,b,ra,rb,sq=None):                                             # a round-ended cone; sq: flattened by so much in x, y, z
    a,b=np.array(a,float),np.array(b,float)
    if sq is not None: s=np.array(sq,float); m=s.min(); p=p/s; a=a/s; b=b/s
    v=b-a; L=v@v+1e-12; t=np.clip(((p-a)@v)/L,0,1); d=np.linalg.norm(p-a-t[...,None]*v,axis=-1)-(ra+(rb-ra)*t); return d*(m if sq is not None else 1)
class Shape:
    def __init__(s): s.parts=[]
    def c(s,a,b,ra,rb=None,k=.05,sq=None): s.parts.append((a,b,ra,ra if rb is None else rb,k,sq)); return s
    def pair(s,a,b,ra,rb=None,k=.05,sq=None):
        for q in (1,-1): s.c([a[0]*q,*a[1:]],[b[0]*q,*b[1:]],ra,rb,k,sq)
        return s
    def d(s,p):
        o=None
        for a,b,ra,rb,k,sq in s.parts:
            e=cone(p,a,b,ra,rb,sq)
            if o is None: o=e; continue
            h=np.clip(.5+.5*(o-e)/k,0,1); o=o+(e-o)*h-k*h*(1-h)
        return o
def surface(f,lo,hi,res):
    lo,hi=np.array(lo,float),np.array(hi,float); h=(hi-lo).max()/res; n=np.ceil((hi-lo)/h).astype(int)+1; ax=[lo[i]+h*np.arange(n[i]) for i in range(3)]; vol=np.empty(n,'f4')
    for i in range(0,n[0],8): g=np.stack(np.meshgrid(ax[0][i:i+8],ax[1],ax[2],indexing='ij'),-1); vol[i:i+8]=f(g)
    P,F,_,_=measure.marching_cubes(vol,0,spacing=(h,)*3); P=P+lo; F=F[:,::-1]; g=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); 
    if (g*(f(P[F].mean(1)+g/np.linalg.norm(g,axis=1,keepdims=True).clip(1e-9)*h)>0)[:,None]*2-g).sum()*0+ (f(P[F].mean(1)+unit(g)*h).mean()<0): F=F[:,::-1]
    return P,F
def grad(f,P,e=.004): return unit(np.stack([f(P+np.eye(3)[i]*e)-f(P-np.eye(3)[i]*e) for i in range(3)],-1))
def fewer(P,F,tris,err=.05):
    I=np.ascontiguousarray(F.reshape(-1).astype('u4')); D=np.zeros_like(I); r=np.zeros(1,'f4'); n=mo.simplify(D,I,np.ascontiguousarray(P.astype('f4')),len(I),len(P),12,int(tris)*3,err,0,r); return D[:n].reshape(-1,3).astype(int)
def compact(P,F): u,i=np.unique(F,return_inverse=True); return P[u],i.reshape(F.shape)
def weights(P,J,par,names,bones,tau):                                       # bones: (joint, from, to, radius): how near each point is to the stretch each joint carries
    D=np.stack([cone(P,a,b,r,r2) for _,a,b,r,r2 in bones],1); D=D-D.min(1,keepdims=True); w=np.exp(-(D/tau)**1.3*3); w[w<.03]=0; W=np.zeros((len(P),26))
    for i,(n,*_) in enumerate(bones): W[:,names.index(n)]+=w[:,i]
    return W/W.sum(1,keepdims=True)
def bake(P,N,U,F,paint,size,part=None):
    pos=np.zeros((size,size,3)); nor=np.zeros((size,size,3)); hit=np.zeros((size,size),bool); uv=U*size-.5
    for t in F:
        a=uv[t]; lo=np.maximum(np.floor(a.min(0)).astype(int)-1,0); hi=np.minimum(np.ceil(a.max(0)).astype(int)+2,size); x,y=np.meshgrid(np.arange(lo[0],hi[0]),np.arange(lo[1],hi[1])); d=(a[1,1]-a[2,1])*(a[0,0]-a[2,0])+(a[2,0]-a[1,0])*(a[0,1]-a[2,1])
        if abs(d)<1e-9: continue
        l0=((a[1,1]-a[2,1])*(x-a[2,0])+(a[2,0]-a[1,0])*(y-a[2,1]))/d; l1=((a[2,1]-a[0,1])*(x-a[2,0])+(a[0,0]-a[2,0])*(y-a[2,1]))/d; l2=1-l0-l1; m=(l0>-.15)&(l1>-.15)&(l2>-.15); m&=~(hit[y,x]&((l0<0)|(l1<0)|(l2<0)))
        if not m.any(): continue
        L=np.stack([l0,l1,l2],-1)[m]; pos[y[m],x[m]]=L@P[t]; nor[y[m],x[m]]=L@N[t]; hit[y[m],x[m]]=True
    img=np.zeros((size,size,3)); img[hit]=np.clip(paint(pos[hit],unit(nor[hit])),0,1); i=ndimage.distance_transform_edt(~hit,return_distances=False,return_indices=True); return img[i[0],i[1]]
class Made:
    def __init__(s): s.A=dict(P=[],N=[],U=[],W=[],K=[],H=[]); s.I=[[],[],[]]; s.n=0
    def add(s,P,N,U,W,I,K=None,hot=False):
        n=len(P); a=s.A; a['P'].append(P); a['N'].append(N); a['U'].append(U); a['W'].append(np.broadcast_to(W,(n,26))); a['K'].append(np.zeros((n,3)) if K is None else np.broadcast_to(K,(n,3))); a['H'].append(np.full(n,hot))
        for x,y in zip(s.I,I): x.append(np.asarray(y).reshape(-1).astype(int)+s.n)
        s.n+=n
    def ball(s,c,r,W,K,hot=False,n=4):
        D,U,F=octa(n); d=unit(D); s.add(d*np.array(r)+np.array(c),d,np.zeros((len(d),2)),W,[F[1],F[2],F[min(4,n)]],K,hot)
    def write(s,name,J,rig,img,q=84,note=''):
        P,N,U,W,K,H=[np.concatenate(s.A[k]) for k in 'PNUWKH']; I=[np.concatenate(x) for x in s.I]; assert len(P)<65536 and np.abs(P).max()<2; Q=np.zeros((26,3)); Q[:len(J)]=J
        T=I[0].reshape(-1,3); fp=lambda a:a.ctypes.data_as(ctypes.POINTER(ctypes.c_float)); wv=np.ascontiguousarray(W.astype('f4')); wt=np.ascontiguousarray(W[T].mean(1).astype('f4')); ct=np.ascontiguousarray(P[T].mean(1).astype('f4')); ar=np.ascontiguousarray((np.linalg.norm(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]),axis=1)/2).astype('f4')); C=np.zeros((len(P),4),'f4'); ctypes.CDLL('/tmp/cor.so').cor(len(P),len(T),26,fp(wv),fp(wt),fp(ct),fp(ar),fp(C)); C=np.where(C[:,3:]==0,P,C[:,:3])
        o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); w8=np.round(w/w.sum(1,keepdims=True)*255).astype(int); w8[:,0]+=255-w8.sum(1)
        r=np.zeros(len(P),dtype=[('p','<i2',4),('n','i1',4),('u','<u2',2),('j','u1',4),('w','u1',4),('c','<i2',4)]); r['p'][:,:3]=np.round(P/2*32767); r['n'][:,:3]=np.round(unit(N)*127); r['u']=np.round(np.clip(U,0,1)*65535); r['j']=o; r['w']=w8; r['c'][:,:3]=np.clip(np.round(C/2*32767),-32767,32767)
        on=K.sum(1)>0; k=np.sqrt(np.clip(np.where(H[:,None],K/4,np.maximum(K,.0012)),0,1)); r['p'][:,3]=np.where(on,k[:,0]*32767,0); r['n'][:,3]=np.where(on,np.where(H,-1,1)*np.maximum(1,np.round(k[:,1]*127)),0); r['c'][:,3]=np.where(on,k[:,2]*32767,0)
        raw=r.tobytes()+b''.join(i.astype('<u2').tobytes() for i in I); f=io.BytesIO(); im=Image.fromarray((np.clip(img,0,1)*255).astype('u1')); im.save(f,'WEBP',quality=q,method=6); im.save(f'/home/claude/beast/{name}.png'); m=gzip.compress(raw,9); e=lambda b:base64.b64encode(b).decode()
        head={'v':len(P),'i':[len(i) for i in I],'stride':32,'tall':round(float(P[:,1].max()),3),'joints':[round(float(v),4) for v in Q.reshape(-1)],'grip':[[0,0,0],[0,0,0]],'rig':rig}
        open(OUT+name+'.js','w').write(f"// {name}: {note}, made by tools/skeleton/critter.py. mesh: gzip of 32-byte points, then three lists of 16-bit corners; skin: WebP\nexport const BODY = "+json.dumps(head,separators=(',',':'))[:-1]+",mesh:'"+e(m)+"',skin:'"+e(f.getvalue())+"'};\n"); print(name,'points',len(P),'triangles',[len(i)//3 for i in I],'kB',(len(m)+len(f.getvalue()))*4//3//1000)
def solid(M,f,lo,hi,res,tris,Wf,paint,size=512,region=1.0,rough=None):
    g=f if rough is None else (lambda p:f(p)-rough(p)); P,F=surface(g,lo,hi,res); P,F=compact(P,fewer(P,F,tris)); vm,ix,uv=xatlas.parametrize(P.astype('f4'),F.astype('u4')); P=P[vm]; F=ix.astype(int); N=grad(g,P); I1=fewer(P,F,tris*.36,.12); I2=fewer(P,F,tris*.13,.3)
    ao=lambda p,n:np.clip(sum(g(p+n*h)/h for h in (.03,.08,.16))/3,.0,1); img=bake(P,N,uv,F,lambda p,n:paint(p,n)*(.50+.50*ao(p,n))[:,None],size); M.add(P,N,uv*region,Wf(P),[F,I1,I2]); return img
one=lambda names,b:np.eye(26)[names.index(b)]
hair=lambda p,leg,q=1.0:no.fbm(p*np.where(leg[:,None],V(70,13,70),V(70,60,13))*q,4)

def quad(name,J,S,bones,paint,box,res,tris,rig,eyes,extra=None,size=640,rough=None,tau=.05,note=''):
    J=np.array([J[n] for n in QJ],float); M=Made(); img=solid(M,S.d,box[0],box[1],res,tris,lambda P:weights(P,J,QP,QJ,bones,tau),paint,size,rough=rough); c,r,col=eyes; h=one(QJ,'head')
    f=S.d if rough is None else (lambda p:S.d(p)-rough(p)); e0=np.array([c],float)
    for _ in range(12): g=grad(f,e0,r*.4); e0=e0-g*(f(e0)[:,None]+r*.22)*.8       # the eye is set into the face wherever its surface is there: a little less than half of it shows
    n0=grad(f,e0+0,r*.6)[0]; e0=e0[0]
    for s in (1,-1): k=V(s,1,1); M.ball(e0*k,[r]*3,h,col); M.ball((e0+unit(n0+V(.1,.75,.25))*r*.84)*k,[r*.22]*3,h,V(.9,.95,1),hot=True,n=2)
    print('  eye asked',np.round(c,3),'set',np.round(e0,3))
    if extra: extra(M,J)
    M.write(name,J,{'kind':'quad','par':QP,**rig},img,note=note)
def legs(J):                                                               # the stretches the legs' joints carry
    o=[]
    for l,(ra,rb,rc) in (('F',J['_f']),('H',J['_h'])):
        for s in 'LR': a,b,c=[J[l+s+k] for k in 'abc']; o+=[(l+s+'a',a,b,ra,rb),(l+s+'b',b,c,rb,rc),(l+s+'c',c,V(c[0],.0,c[2]+J['_toe']),rc,rc)]
    return o
def mirror(J): 
    for k in list(J):
        if k[0] in 'FH' and len(k)==3 and k[1]=='L': J[k[0]+'R'+k[2]]=V(-J[k][0],*J[k][1:])
    J['earR']=V(-J['earL'][0],*J['earL'][1:]); return J

def cow():
    J=mirror(dict(root=V(0,1.08,-.55),spine=V(0,1.13,-.12),chest=V(0,1.12,.34),neck=V(0,1.14,.58),neck2=V(0,1.22,.80),head=V(0,1.29,.98),jaw=V(0,1.18,1.08),earL=V(.13,1.33,.97),tail1=V(0,1.26,-.86),tail2=V(0,.95,-.95),tail3=V(0,.62,-.96),FLa=V(.21,.98,.44),FLb=V(.20,.50,.45),FLc=V(.20,.12,.43),HLa=V(.20,1.02,-.60),HLb=V(.21,.50,-.80),HLc=V(.21,.12,-.74),_f=(.10,.062,.05),_h=(.13,.062,.05),_toe=.06))
    S=Shape(); S.c([0,1.02,-.50],[0,.98,.30],.33,.35,.05,[.92,1.05,1]); S.c([0,.92,-.15],[0,.90,.10],.33,.33,.12); S.c([0,1.20,-.62],[0,1.20,.40],.17,.17,.14); S.pair([.13,1.18,-.62],[.10,1.05,-.72],.15,.16,.12); S.c([0,1.08,.40],[0,1.20,.78],.24,.155,.12,[.75,1.15,1]); S.c([0,.84,.52],[0,.98,.74],.09,.05,.12,[.45,1.2,1])      # trunk, back, haunches, neck, dewlap
    S.c([0,1.24,.82],[0,1.30,1.00],.145,.13,.08); S.c([0,1.29,1.02],[0,1.10,1.33],.115,.078,.07,[.98,1,1]); S.c([-.035,1.075,1.345],[.035,1.075,1.345],.072,.072,.05); S.c([0,1.36,.97],[0,1.385,.96],.085,.05,.05)      # head, muzzle, poll
    S.pair([.11,1.335,.95],[.235,1.315,.925],.045,.062,.03,[1,.95,.35]); S.pair([.235,1.315,.925],[.30,1.29,.92],.058,.018,.03,[1,.95,.35]); S.pair([.075,1.40,.955],[.17,1.45,.96],.032,.026,.02); S.pair([.17,1.45,.96],[.20,1.55,.99],.026,.008,.015)      # ears and short horns
    S.pair([.18,1.00,.42],[.20,.66,.45],.15,.085,.09); S.pair([.20,.66,.45],[.20,.50,.45],.080,.066,.03); S.pair([.20,.50,.45],[.20,.16,.43],.056,.045,.03); S.pair([.20,.13,.435],[.20,.045,.475],.056,.066,.02)
    S.pair([.18,1.00,-.60],[.20,.72,-.64],.21,.125,.10); S.pair([.20,.72,-.64],[.21,.51,-.79],.105,.066,.06); S.pair([.21,.51,-.79],[.21,.16,-.74],.060,.046,.03); S.pair([.21,.13,-.735],[.21,.045,-.695],.056,.066,.02); S.c([0,.66,-.42],[0,.68,-.34],.13,.12,.06)
    S.c([0,1.24,-.84],[0,1.10,-.93],.05,.032,.04); S.c([0,1.10,-.93],[0,.70,-.96],.028,.022,.02); S.c([0,.66,-.96],[0,.48,-.955],.030,.045,.03)
    bones=[('root',V(0,1.05,-.72),V(0,1.05,-.34),.27,.29),('spine',V(0,1.05,-.34),V(0,1.05,.12),.30,.32),('chest',V(0,1.05,.12),V(0,1.05,.46),.31,.26),('neck',V(0,1.10,.50),V(0,1.20,.78),.18,.14),('neck2',V(0,1.22,.78),V(0,1.27,.92),.13,.12),('head',V(0,1.29,.98),V(0,1.12,1.36),.12,.08),('earL',V(.13,1.33,.95),V(.30,1.29,.92),.04,.03),('earR',V(-.13,1.33,.95),V(-.30,1.29,.92),.04,.03),('tail1',V(0,1.24,-.88),V(0,.97,-.95),.03,.03),('tail2',V(0,.95,-.95),V(0,.66,-.96),.03,.03),('tail3',V(0,.62,-.96),V(0,.48,-.955),.03,.04)]+legs(J)
    def paint(p,n):
        leg=p[:,1]<.72; h=hair(p,leg); pat=no.fbm(p*V(1.9,1.9,1.7)+V(3.2,8.1,5.4),3)+.05*(h-.5); blk=st(.492,.508,pat); face=(p[:,2]>.84)&(p[:,1]>1.0); blk=np.where(face,np.where(np.abs(p[:,0])<.045+.03*st(1.35,1.1,p[:,1]),0,1),blk); blk=np.where(p[:,1]<.42,0,blk); blk=np.where((p[:,1]<.72)&(p[:,2]<-.88),.0,blk)
        w=V(.86,.83,.76)*(.80+.34*h)[:,None]*mix(V(.80,.70,.55),V(1,1,1),st(.05,.55,p[:,1])[:,None]); b=V(.085,.075,.07)*(.55+1.1*h)[:,None]; c=mix(w,b,blk[:,None]); muz=st(1.285,1.33,p[:,2])*st(1.20,1.15,p[:,1]); c=mix(c,V(.80,.56,.50)*(.85+.3*h)[:,None],muz[:,None]); no_=np.exp(-(((np.abs(p[:,0])-.045)/.016)**2+((p[:,1]-1.095)/.013)**2))*(p[:,2]>1.38); c=c*(1-.85*no_)[:,None]
        horn=(p[:,1]>1.415)&(np.abs(p[:,0])>.085); c=np.where(horn[:,None],mix(V(.72,.66,.52),V(.20,.17,.14),st(1.46,1.55,p[:,1])[:,None]),c); hoof=st(.085,.075,p[:,1]); c=mix(c,V(.13,.115,.10)*(.8+.4*h)[:,None],hoof[:,None]); ud=np.exp(-((p[:,1]-.60)/.06)**2)*(np.abs(p[:,0])<.12)*(np.abs(p[:,2]+.38)<.2); c=mix(c,V(.84,.62,.56),np.clip(ud,0,1)[:,None]*.9); inner=(n[:,2]>.3)&(np.abs(p[:,0])>.15)&(p[:,1]>1.24)&(p[:,2]<1.02)&(p[:,1]<1.40); return mix(c,V(.72,.50,.44),(inner*.6)[:,None])
    quad('cow',J,S,bones,paint,([-.42,-.03,-1.06],[.42,1.60,1.48]),150,6200,{'neckdown':1.05,'lie':.46,'fold':1,'tail':'swish'},(V(.108,1.300,1.065),.026,V(.025,.016,.012)),size=768,tau=.075,note='a dairy cow')
def sheep():
    J=mirror(dict(root=V(0,.60,-.32),spine=V(0,.63,-.06),chest=V(0,.62,.20),neck=V(0,.66,.34),neck2=V(0,.75,.45),head=V(0,.84,.53),jaw=V(0,.76,.60),earL=V(.075,.85,.52),tail1=V(0,.66,-.50),tail2=V(0,.56,-.54),tail3=V(0,.47,-.54),FLa=V(.115,.54,.22),FLb=V(.11,.27,.23),FLc=V(.11,.07,.22),HLa=V(.115,.55,-.32),HLb=V(.115,.28,-.42),HLc=V(.115,.07,-.38),_f=(.06,.034,.027),_h=(.075,.036,.028),_toe=.035))
    S=Shape(); S.c([0,.60,-.28],[0,.60,.18],.225,.225,.05); S.c([0,.66,.22],[0,.78,.42],.17,.115,.08); S.c([0,.83,.47],[0,.85,.50],.10,.10,.05); B=len(S.parts); S.c([0,.84,.53],[0,.745,.715],.072,.046,.03); S.c([0,.735,.72],[0,.735,.735],.045,.04,.02); S.pair([.07,.85,.52],[.17,.815,.50],.028,.030,.015,[1,.85,.42]); S.pair([.17,.815,.50],[.20,.80,.495],.028,.010,.012,[1,.85,.42])
    S.pair([.10,.50,.22],[.11,.33,.23],.085,.050,.05); S.pair([.11,.30,.23],[.11,.09,.22],.030,.025,.02); S.pair([.11,.07,.222],[.11,.028,.243],.030,.034,.012); S.pair([.105,.52,-.31],[.11,.36,-.36],.11,.062,.05); S.pair([.112,.34,-.37],[.115,.27,-.42],.042,.034,.03); S.pair([.115,.27,-.42],[.115,.09,-.38],.031,.026,.02); S.pair([.115,.07,-.376],[.115,.028,-.355],.030,.034,.012); S.c([0,.64,-.48],[0,.48,-.54],.05,.045,.05)
    bones=[('root',V(0,.60,-.42),V(0,.60,-.20),.19,.20),('spine',V(0,.60,-.20),V(0,.60,.06),.21,.21),('chest',V(0,.60,.06),V(0,.62,.26),.21,.17),('neck',V(0,.66,.30),V(0,.73,.42),.13,.11),('neck2',V(0,.75,.43),V(0,.82,.50),.10,.09),('head',V(0,.84,.53),V(0,.74,.73),.075,.045),('earL',V(.08,.85,.52),V(.2,.8,.495),.02,.02),('earR',V(-.08,.85,.52),V(-.2,.8,.495),.02,.02),('tail1',V(0,.64,-.49),V(0,.57,-.53),.04,.04),('tail2',V(0,.56,-.53),V(0,.47,-.54),.04,.04)]+legs(J)
    def woolly(p): return st(.40,.47,p[...,1])*st(.60,.53,p[...,2]+(.86-p[...,1])*.30)*(1-((np.abs(p[...,0])>.10)&(p[...,2]>.44)&(p[...,1]>.76)))
    def rough(p): a=no.at(p*17+3); b=no.at(p*31+9); return woolly(p)*((1-np.abs(2*a-1))*.030+(1-np.abs(2*b-1))*.013)
    def paint(p,n): h=hair(p,p[:,1]<.4); w=woolly(p)[:,None]; curl=(1-np.abs(2*no.at(p*31+9)-1)); f2=no.fbm(p*V(95,95,95),3); wool=mix(V(.52,.46,.36),V(.95,.91,.82),np.clip(.15+.85*curl*.6+.45*f2,0,1)[:,None])*mix(V(.80,.74,.64),V(1,1,1),st(.42,.66,p[:,1])[:,None]); skin=V(.105,.095,.09)*(.65+.9*h)[:,None]; skin=mix(skin,V(.05,.045,.045),st(.055,.045,p[:,1])[:,None]); nose=np.exp(-(((np.abs(p[:,0])-.018)/.008)**2+((p[:,1]-.75)/.010)**2))*(p[:,2]>.745); return mix(skin,wool,w)*(1-.7*nose)[:,None]
    quad('sheep',J,S,bones,paint,([-.32,-.02,-.64],[.32,1.04,.82]),120,6200,{'neckdown':1.0,'lie':.50,'fold':1},(V(.063,.845,.595),.0135,V(.05,.035,.012)),rough=rough,tau=.04,note='a sheep, dark-faced')

def canine(name,J,P,paint,rig,eye,note,tris=5200,size=512,extra=None):               # fox, dog, cat, raccoon: one plan, many measures. P: sizes
    S=Shape(); b,ch,nk,hd=P['body'],P['chest'],P['neck'],P['head']; r,c,k=J['root'],J['chest'],P.get('k',.03)
    S.c([0,r[1]-b*.15,r[2]],[0,c[1]-ch*.22,c[2]-.02],b,ch,.03,[.86,1.06,1]); S.c([0,r[1]-b*.05,r[2]+.02],[0,c[1]-ch*.05,c[2]-.04],b*.8,ch*.8,.03,[.9,1,1]); S.c(c+V(0,-ch*.15,.02),J['neck']+V(0,.0,.02),ch*.86,nk*1.15,k*1.5); S.c(J['neck'],J['neck2'],nk*1.12,nk,k); S.c(J['neck2'],J['head']+V(0,-.01,-.02),nk,hd*.8,k)
    H=J['head']; S.c(H+V(0,.004,.0),H+V(0,.0,.03),hd,hd*.95,k,[1.06,.94,1]); S.pair(H+V(hd*.45,-hd*.35,.012),H+V(hd*.38,-hd*.42,.030),hd*.52,hd*.42,k*.7); mz=P['muzzle']; S.c(H+V(0,-hd*.30,hd*.55),H+V(0,-hd*.42,hd*.55+mz[0]),mz[1],mz[2],k*.45,[1,.86,1]); S.c(H+V(0,-hd*.72,hd*.5),H+V(0,-hd*.72,hd*.55+mz[0]*.82),mz[2]*.8,mz[2]*.62,k*.4)
    S.c(H+V(0,-hd*.30,hd*.55+mz[0]+mz[2]*.75),H+V(0,-hd*.32,hd*.55+mz[0]+mz[2]*.80),mz[2]*.40,mz[2]*.36,.006,[1.25,.9,1])      # the nose
    e=P['ear']; E=J['earL']; S.pair(E,E+V(*e[0]),e[1],e[2],.012,e[3]) if len(e)>3 else S.pair(E,E+V(*e[0]),e[1],e[2],.012)
    f,h=J['_f'],J['_h']; S.pair(J['FLa'],J['FLb'],f[0]*1.35,f[1],k); S.pair(J['FLb'],J['FLc'],f[1],f[2],k*.5); S.pair(J['FLc'],V(J['FLc'][0],f[2]*.72,J['FLc'][2]+J['_toe']),f[2],f[2]*1.18,k*.4,[1,.8,1]); mid=(J['HLa']+J['HLb'])/2+V(0,.01,P.get('stifle',.05)); S.pair(J['HLa'],mid,h[0]*1.5,h[0]*.95,k*1.3); S.pair(mid,J['HLb'],h[0]*.85,h[1],k); S.pair(J['HLb'],J['HLc'],h[1],h[2],k*.5); S.pair(J['HLc'],V(J['HLc'][0],h[2]*.72,J['HLc'][2]+J['_toe']),h[2],h[2]*1.18,k*.4,[1,.8,1])
    t=P['tail']; T=[J['tail1'],J['tail2'],J['tail3'],J['tail3']+V(*t[1])]; 
    for i in range(3): S.c(T[i],T[i+1],t[0][i],t[0][i+1],k*.8)
    bones=[('root',V(0,r[1],r[2]-b*.5),V(0,r[1],r[2]+.06),b*.85,b*.85),('spine',V(0,r[1],r[2]+.06),V(0,c[1],(J['spine'][2]+c[2])/2+.0),b*.85,ch*.85),('chest',V(0,c[1],(J['spine'][2]+c[2])/2),c+V(0,0,.03),ch*.9,ch*.8),('neck',J['neck'],J['neck2'],nk,nk*.95),('neck2',J['neck2'],mix(J['neck2'],H,.75),nk*.9,nk*.85),('head',H,H+V(0,-hd*.35,hd*.55+mz[0]),hd*.95,mz[2]),('earL',E+V(*e[0])*.25,E+V(*e[0]),e[1]*.8,e[2]),('earR',(E+V(*e[0])*.25)*V(-1,1,1),(E+V(*e[0]))*V(-1,1,1),e[1]*.8,e[2])]+[('tail'+str(i+1),T[i],T[i+1],t[0][i]*.8,t[0][i+1]*.8) for i in range(3)]+legs(J)
    lo=V(-ch*1.25-.03,-.01,T[3][2]-t[0][3]-.03); hi=V(ch*1.25+.03,max(E[1]+e[0][1]+e[2],T[3][1]+t[0][3],T[2][1]+t[0][2])+.03,H[2]+hd*.55+mz[0]+mz[2]*1.4+.03); lo[2]=min(lo[2],min(a[2] for a in T)-max(t[0])-.02); w=max(ch*1.25,J['earL'][0]+abs(e[0][0])+e[1]+.01,.09,J['HLa'][0]+h[0]*1.5,J['FLa'][0]+f[0]*1.35); lo[0]=-w-.02; hi[0]=w+.02; lo[2]=min(lo[2],r[2]-b*1.15-.02)      # (the box holds the hams and the rump, or they are cut off flat)
    fur=P.get('fur',.004); rough=lambda p:(no.fbm(p*V(60,40,22),3)-.5)*fur
    def whisk(M,J2):
        if not P.get('whisk'): return
        for s in (1,-1):
            for q in range(3): a=H+V(s*mz[2]*.7,-hd*.40-.003*q,hd*.55+mz[0]*.85); b2=a+V(s*P['whisk'],.010-.012*q,-.012); d=V(0,.0009,0); Q=np.array([a-d,a+d,b2]); N=np.tile(V(0,.3,1),(3,1)); I=[(0,1,2),(2,1,0)]; M.add(Q,N,np.zeros((3,2)),one(QJ,'head'),[I,[],[]],V(.85,.84,.80))
    quad(name,J,S,bones,paint,(lo,hi),130,tris,rig,(H+V(*eye[0]),eye[1],eye[2]),extra=(lambda M,J2:(whisk(M,J2),extra(M,J2))) if extra else whisk,size=size,rough=rough,tau=P.get('tau',.022),note=note)
def frame_(hip,L,ch,shz,hz,nk,head,ear,tail,lf,lh,knee,wr,hock,f,h,toe,x=.05):       # joints from measures
    return mirror(dict(root=V(0,hip,-L/2),spine=V(0,hip+.012,0),chest=V(0,ch,L/2),neck=V(*nk[0]),neck2=V(*nk[1]),head=V(*head),jaw=V(head[0],head[1]-.03,head[2]+.03),earL=V(*ear),tail1=V(*tail[0]),tail2=V(*tail[1]),tail3=V(*tail[2]),FLa=V(x,lf,shz),FLb=V(x,wr,shz-.005),FLc=V(x*.96,.035,shz),HLa=V(x,lh,hz),HLb=V(x,hock,hz-.085*L/.4),HLc=V(x,.035,hz-.05*L/.4),_f=f,_h=h,_toe=toe))
RGB=V
def NOSE(p,H,hd,mz): c=H+V(0,-hd*.31,hd*.55+mz[0]+mz[2]*.80); d=np.linalg.norm((p-c)*V(.85,1.05,1),axis=1); mouth=np.exp(-((p[:,1]-(H[1]-hd*.62-.25*np.abs(p[:,0])))/(mz[2]*.10))**2)*st(H[2]+hd*.55+mz[0]*.25,H[2]+hd*.55+mz[0]*.55,p[:,2])*.55; return np.clip(st(mz[2]*.62,mz[2]*.50,d)+mouth,0,1)
def fox():
    J=frame_(.355,.40,.355,.175,-.19,([0,.385,.25],[0,.425,.305]),[0,.462,.355],[.040,.512,.340],([0,.365,-.265],[0,.315,-.40],[0,.265,-.54]),.31,.32,None,.155,.150,(.034,.020,.016),(.045,.020,.016),.028,.052)
    def paint(p,n):
        leg=p[:,1]<.24; h=hair(p,leg,1.6); up=st(-.35,.25,n[:,1]); c=mix(RGB(.60,.24,.075),RGB(.82,.42,.15),h[:,None])*(.84+.22*up)[:,None]; white=RGB(.93,.90,.84)*(.82+.25*h)[:,None]; H=J['head']; z=p[:,2]-H[2]; belly=st(.10,-.45,n[:,1])*(p[:,1]>.2)*(p[:,2]>-.16); chest=st(.20,.28,p[:,2])*st(.41,.36,p[:,1])*st(.45,.1,n[:,1]); chk=st(-.002,-.022,p[:,1]-H[1]+.012+.25*np.maximum(0,.03-z))*(p[:,2]>.33); w=np.clip(np.maximum.reduce([belly*.9,chest,chk]),0,1); c=mix(c,white,w[:,None])
        sock=st(.21,.13,p[:,1])*(p[:,2]>-.33); c=mix(c,RGB(.055,.045,.042)*(.7+.7*h)[:,None],sock[:,None]); tip=st(-.60,-.645,p[:,2]+.02*(h-.5)); c=mix(c,white,tip[:,None]); back=(n[:,2]<.15)&(p[:,1]>H[1]+.055); c=mix(c,RGB(.05,.04,.04),(back*.9)[:,None]); inn=(n[:,2]>.15)&(p[:,1]>H[1]+.055); c=mix(c,RGB(.86,.76,.66),(inn*.8)[:,None]); nose=NOSE(p,H,.056,(.062,.030,.0165)); return mix(c,RGB(.03,.025,.025),nose[:,None])
    canine('fox',J,dict(body=.088,chest=.098,neck=.056,head=.056,muzzle=(.062,.030,.0165),ear=((.012,.075,-.008),.026,.007,(1,1,.5)),tail=((.026,.050,.062,.018),(0,-.03,-.125)),fur=.006,whisk=.045),paint,{'neckdown':.8,'lie':.34,'run':1},(V(.030,.008,.046),.0088,V(.10,.055,.010)),'a red fox')
def dog():
    J=frame_(.44,.42,.45,.19,-.20,([0,.49,.255],[0,.555,.305]),[0,.620,.345],[.044,.675,.325],([0,.475,-.275],[0,.565,-.315],[0,.625,-.235]),.385,.395,None,.195,.185,(.046,.028,.022),(.062,.028,.022),.034,.066)
    def paint(p,n):
        leg=p[:,1]<.30; h=hair(p,leg,1.3); c=mix(RGB(.62,.36,.15),RGB(.86,.60,.32),h[:,None])*(.86+.18*st(-.3,.4,n[:,1]))[:,None]; w=RGB(.95,.91,.83)*(.84+.22*h)[:,None]; H=J['head']; z=p[:,2]-H[2]; m=np.maximum.reduce([st(.15,-.45,n[:,1])*(p[:,1]>.24),st(.21,.29,p[:,2])*st(.545,.47,p[:,1])*st(.5,.1,n[:,1]),st(.0,-.02,p[:,1]-H[1]+.018+.3*np.maximum(0,.02-z))*(p[:,2]>.30),st(.16,.08,p[:,1])*.9,st(.03,.055,z)*st(H[1]+.012,H[1]-.012,p[:,1])]); c=mix(c,w,np.clip(m,0,1)[:,None]); brow=np.exp(-(((np.abs(p[:,0])-.026)/.012)**2+((p[:,1]-H[1]-.036)/.009)**2))*(z>.03); c=mix(c,w,np.clip(brow,0,1)[:,None]*.8)
        und=(p[:,1]>.50)&(p[:,2]<-.20)&(n[:,2]>-.2)&(n[:,1]<.3); c=mix(c,w,(und*.7)[:,None]); inn=(n[:,2]>.2)&(p[:,1]>H[1]+.062); c=mix(c,RGB(.80,.62,.52),(inn*.7)[:,None]); nose=NOSE(p,H,.071,(.055,.040,.026)); return mix(c,RGB(.03,.025,.025),nose[:,None])
    canine('dog',J,dict(body=.108,chest=.128,neck=.082,head=.071,muzzle=(.055,.040,.026),ear=((.010,.060,-.004),.028,.008,(1,1,.55)),tail=((.036,.046,.044,.018),(0,-.055,.055)),fur=.006),paint,{'neckdown':.8,'lie':.34,'run':1,'curl':1},(V(.034,.010,.060),.0098,V(.030,.016,.010)),'a curl-tailed village dog',size=576)
def cat():
    J=frame_(.235,.27,.225,.120,-.125,([0,.250,.165],[0,.280,.190]),[0,.308,.218],[.028,.343,.210],([0,.245,-.170],[0,.300,-.230],[0,.375,-.250]),.205,.21,None,.105,.100,(.026,.0165,.0135),(.036,.0165,.0135),.020,.036)
    def paint(p,n):
        leg=p[:,1]<.15; h=hair(p,leg,2.4); w=RGB(.95,.92,.86)*(.85+.2*h)[:,None]; o=mix(RGB(.70,.36,.12),RGB(.90,.58,.26),h[:,None]); k=RGB(.075,.065,.06)*(.6+.9*h)[:,None]; H=J['head']; a=no.fbm(p*V(9,9,8)+V(2.7,1.1,9.3),2); b=no.fbm(p*V(9,9,8)+V(12.7,31.1,4.3),2); up=st(-.25,.05,n[:,1]+.4*(p[:,1]-.20)/.05*.3); c=mix(w,o,(st(.50,.53,a)*up)[:,None]); c=mix(c,k,(st(.52,.55,b)*up)[:,None]); hd=(p[:,2]>.185)&(p[:,1]>H[1]-.03); c=np.where((hd&(p[:,0]>.006)&(p[:,1]>H[1]+.006))[:,None],o,c); c=np.where((hd&(p[:,0]<-.008)&(p[:,1]>H[1]+.010))[:,None],k,c); c=np.where((p[:,1]<.07)[:,None],w,c); tl=(p[:,2]<-.19)&(p[:,1]>.23); c=np.where(tl[:,None],np.where((np.sin(p[:,1]*95+p[:,2]*40)>0)[:,None],k,o),c)
        inn=(n[:,2]>.2)&(p[:,1]>H[1]+.036); c=mix(c,RGB(.90,.66,.60),(inn*.75)[:,None]); nose=NOSE(p,H,.0435,(.019,.0215,.016)); return mix(c,RGB(.82,.48,.46),nose[:,None])
    canine('cat',J,dict(body=.062,chest=.064,neck=.040,head=.0435,muzzle=(.019,.0215,.016),ear=((.006,.036,-.003),.017,.0035,(1,1,.5)),tail=((.015,.016,.016,.013),(0,.055,.022)),fur=.003,whisk=.038,k=.02,tau=.015),paint,{'neckdown':.8,'lie':.36,'run':1,'curl':1,'cat':1},(V(.0205,.006,.0355),.0083,V(.20,.32,.05)),'a three-coloured cat')
def raccoon(name='raccoon',ring=1):
    J=frame_(.245,.29,.215,.125,-.130,([0,.228,.175],[0,.250,.210]),[0,.272,.250],[.040,.312,.235],([0,.235,-.185],[0,.180,-.270],[0,.140,-.365]),.19,.20,None,.098,.094,(.032,.020,.017),(.046,.021,.017),.028,.052)
    def paint(p,n):
        leg=p[:,1]<.13; h=hair(p,leg,1.9); g=(mix(RGB(.20,.185,.165),RGB(.56,.53,.48),h[:,None]) if ring else mix(RGB(.22,.15,.095),RGB(.58,.43,.28),h[:,None])); c=g*(.80+.25*st(-.3,.5,n[:,1]))[:,None]; H=J['head']; z=p[:,2]-H[2]; pale=RGB(.86,.83,.76)*(.85+.2*h)[:,None]; dark=RGB(.05,.045,.043)*(.6+.8*h)[:,None]; y=p[:,1]-H[1]; x=np.abs(p[:,0]); face=z>.0
        c=mix(c,pale,(st(.036,.046,np.abs(y+.004-.25*(x-.02))*0+.04)*0)[:,None]); br=np.exp(-((y-.0275-.10*(x-.02))/.0085)**2)*st(-.016,-.004,z)*(x>.006); c=mix(c,pale,np.clip(br,0,1)[:,None]*.95); mask=np.exp(-((y-.004+.45*np.maximum(0,x-.034))/.0155)**4)*st(-.016,-.004,z)*st(.007,.014,x)*st(.092,.078,z); c=mix(c,dark,np.clip(mask*1.3,0,1)[:,None]); mz=st(-.012,-.022,y)*face*st(.078,.066,z*0+.05); c=mix(c,pale,(mz*(z>.012))[:,None]); mid=(x<.0075)&(z>.02)&(y>-.012); c=np.where(mid[:,None],mix(c,dark,.75),c)
        if ring: t=np.linalg.norm(p-J['tail1'],axis=1); tl=(p[:,2]<-.225)&(p[:,1]<.30)&(p[:,1]>.06)&(x<.075); c=np.where(tl[:,None],np.where((np.sin(t*92+.6*(h-.5))>.05)[:,None],dark,mix(pale,g,.35)),c)
        else: tl=(p[:,2]<-.36); c=np.where(tl[:,None],dark,c)
        c=mix(c,dark,(st(.115,.070,p[:,1])*(1 if ring==0 else .75)*(p[:,2]>-.24))[:,None]); ed=(y>.050); c=mix(c,pale if ring else dark,(ed*st(.052,.066,y)*.8)[:,None]); nose=NOSE(p,H,.056,(.036,.026,.0145)); return mix(c,RGB(.025,.02,.02),nose[:,None])
    canine(name,J,dict(body=.088,chest=.082,neck=.058,head=.056,muzzle=(.036,.026,.0145),ear=((.010,.030,-.004),.018,.012,(1,1,.55)),tail=((.030,.044,.046,.026),(0,-.018,-.085)),fur=.007,whisk=.036,k=.026,tau=.018),paint,{'neckdown':.7,'lie':.40,'run':1},(V(.0265,.002,.0475),.0082,V(.018,.012,.010)),'a ring-tailed raccoon' if ring else 'a tanuki')
def tanuki(): raccoon('tanuki',0)

# ---------------------------------------------------------------- birds: a solid body, and every flight feather its own blade, so that the wing can really fold
def bird(name,sc,B,body,feather,rig,eye,note,tris=2600,size=512):
    J={k:V(*v)*sc for k,v in B['J'].items()}
    for k in ('w','g','f'):
        for q in list(J):
            if q[0]==k and q[1]=='L': J[k+'R'+q[2:]]=J[q]*V(-1,1,1)
    Jm=np.array([J[n] for n in BJ]); S=Shape(); 
    for a in B['S']: a=list(a); a[0]=V(*a[0])*sc; a[1]=V(*a[1])*sc; a[2]*=sc; a[3]*=sc; a[4]*=sc; S.c(*a)
    for a in B['Sp']: a=list(a); a[0]=V(*a[0])*sc; a[1]=V(*a[1])*sc; a[2]*=sc; a[3]*=sc; a[4]*=sc; S.pair(*a)
    bones=[('root',J['root']+V(0,0,-.05)*sc,J['root']+V(0,0,.05)*sc,.05*sc,.05*sc),('neck',J['neck'],J['head'],.03*sc,.026*sc),('head',J['head'],J['head']+V(0,-.004,.05)*sc,.030*sc,.01*sc),('tail',J['tail'],J['tail']+V(0,-.005,-.05)*sc,.03*sc,.02*sc)]
    for s,q in (('L',1),('R',-1)): bones+=[('g'+s,J['g'+s],J['f'+s],.012*sc,.005*sc),('f'+s,J['f'+s],J['f'+s]+V(0,-.004,.03)*sc,.004*sc,.003*sc)]
    M=Made(); P0=np.array([(a if isinstance(a,np.ndarray) else np.array(a)) for p in S.parts for a in p[:2]]); lo,hi=P0.min(0)-.07*sc,P0.max(0)+.07*sc
    img=solid(M,S.d,lo,hi,130,tris,lambda P:weights(P,Jm,BP,BJ,bones,.014*sc),lambda p,n:body(p/sc,n),size,region=.75)
    full=np.zeros((1024,1024,3)); k=768; full[:k,:k]=np.asarray(Image.fromarray((img*255).astype('u1')).resize((k,k),Image.LANCZOS))/255.; yy,xx=np.mgrid[0:1024,0:1024]/1024.
    for t in range(3): u=(xx-.76-.08*t)/.076; v=yy/.75; m=(u>=0)&(u<1)&(v<1); c=feather(t,u[m],v[m]); rib=st(.05,.0,np.abs(u[m]-.42)); barb=no.fbm(np.stack([u[m]*6,(v[m]*60+np.abs(u[m]-.42)*30),u[m]*0+t],-1),2); full[m]=c*(.80+.35*barb)[:,None]*(1-.35*rib)[:,None]
    def plume(root,tip,wide,t,joint,up,curl=.0,seg=4,lod=0):               # one feather: from its root to its tip, as wide as it is, lying across `up`
        root,tip=V(*root)*sc,V(*tip)*sc; d=tip-root; L=np.linalg.norm(d); a=unit(np.cross(d,up)); n=unit(np.cross(a,d)); sh=[.35,.85,1,.90,.0] if seg==4 else [.5,1,.0]; P=[];U=[]
        for i,w in enumerate(sh): f=i/(len(sh)-1); f2=f if i<len(sh)-1 else 1.0; c=root+d*f2-n*curl*sc*f2**2; P+=[c-a*wide*sc*w*.42,c+a*wide*sc*w*.58]; U+=[[.76+.08*t+.076*(.42-.42*w),.75*min(f2,.99)],[.76+.08*t+.076*(.42+.58*w),.75*min(f2,.99)]]
        P=np.array(P); I=[x for i in range(len(sh)-1) for x in ((2*i,2*i+1,2*i+2),(2*i+1,2*i+3,2*i+2))]; Nn=np.tile(n,(len(P),1)); F=fixwind(P,Nn,I[:-1]); w=one(BJ,joint)
        for s,e in ((1,.0006),(-1,-.0006)): M.add(P+n*e*sc,Nn*s,np.array(U),w,[F if s>0 else F[:,::-1],F if s>0 else F[:,::-1],(F if s>0 else F[:,::-1]) if lod else []])
    for q,s in ((1,'L'),(-1,'R')): B['wing'](lambda r,t,*a,**k:plume(V(*r)*V(q,1,1),V(*t)*V(q,1,1),*a,**k),s)
    B['fan'](plume); h=one(BJ,'head')
    for s in (1,-1): e=(J['head']+V(eye[0][0]*s,*eye[0][1:])*sc); r=eye[1]*sc; M.ball(e,[r]*3,h,eye[2]); M.ball(e+V(s*r*.45,0,r*.18),[r*.72]*3,h,V(.012,.01,.01),n=2) if len(eye)>3 else 0; M.ball(e+unit(V(.75*s,.55,.35))*r*1.05,[r*.24]*3,h,V(.9,.95,1),hot=True,n=2)
    if 'extra' in B: B['extra'](M,J,sc)
    M.write(name,Jm,{'kind':'bird','par':BP,**rig},full,note=note)
def wing(prim,sec,ax,wl):                                                  # feathers along a wing held out: on the hand, on the forearm, on the upper arm, and the small ones that cover their roots
    def f(pl,s):
        (sx,sy,sz),(ex,ey,ez),(hx,hy,hz),(tx,ty,tz)=ax; up=V(0,1,.06); at=lambda a,b,t:[a[i]+(b[i]-a[i])*t for i in range(3)]
        for i in range(10): t=i/9; r=at(ax[2],ax[3],t*.9); ang=mix(.12,1.42,t**1.15); L=prim*(.80+.38*np.sin(np.pi*(.18+.62*t))); pl(r,[r[0]+np.sin(ang)*L,r[1]-.002*i,r[2]-np.cos(ang)*L],wl*1.0,0,'w'+s+'3',up,curl=-.004*t,lod=i%2==0)
        for i in range(9): t=i/9; r=at(ax[1],ax[2],t); L=sec*(1-.04*(1-t)); pl(r,[r[0]+.012*t,r[1]-.004,r[2]-L],wl*1.18,1,'w'+s+'2',up,lod=i%2==0)
        for i in range(4): t=i/4; r=at(ax[0],ax[1],t); pl(r,[r[0]-.004,r[1]-.004,r[2]-sec*(.80+.1*t)],wl*1.3,1,'w'+s+'1',up,lod=i%2==0)
        for a,b,j,n,L in ((0,1,'1',4,.52),(1,2,'2',7,.55),(2,3,'3',6,.46)):
            for i in range(n): t=(i+.3)/n; r=at(ax[a],ax[b],t); r=[r[0],r[1]+.005,r[2]+.010]; g=mix(.05,.9 if j=='3' else .1,t); pl(r,[r[0]+np.sin(g)*sec*L,r[1]-.002,r[2]-np.cos(g)*sec*L],wl*1.35,2,'w'+s+j,up,seg=2,lod=i%2==0)
            for i in range(n): t=(i+.6)/n; r=at(ax[a],ax[b],t); r=[r[0],r[1]+.009,r[2]+.018]; g=mix(.05,.9 if j=='3' else .1,t); pl(r,[r[0]+np.sin(g)*sec*L*.55,r[1]+.001,r[2]-np.cos(g)*sec*L*.55],wl*1.35,2,'w'+s+j,up,seg=2,lod=i%2==0)
    return f
def fan(n,L,w,root,sp):
    def f(pl):
        for i in range(n): t=(i/(n-1)-.5)*2; pl([root[0]+t*.012,root[1]+.001*(i%2),root[2]],[root[0]+t*sp*L,root[1]-.012-.002*abs(t),root[2]-L*(1-.06*t*t)],w,0,'tail',V(0,1,.1),lod=1)
    return f
def pigeon():
    ax=((.030,.150,.045),(.095,.158,.050),(.165,.160,.035),(.225,.158,.020)); Jd=dict(root=(0,.128,0),neck=(0,.160,.062),head=(0,.212,.088),tail=(0,.120,-.085),wL1=ax[0],wL2=ax[1],wL3=ax[2],gL=(.024,.085,-.005),fL=(.024,.020,.005))
    B=dict(J=Jd,S=[([0,.130,.030],[0,.120,-.055],.058,.040,.02,[.92,1,1]),([0,.120,-.06],[0,.116,-.11],.032,.012,.03),([0,.150,.050],[0,.190,.078],.042,.027,.025),([0,.205,.084],[0,.216,.092],.027,.0245,.02),([0,.212,.112],[0,.206,.134],.0075,.0025,.006),([0,.216,.113],[0,.215,.117],.0058,.0045,.003)],Sp=[([.022,.100,.0],[.024,.062,.0],.024,.0085,.02),([.024,.06,0],[.024,.012,.005],.0045,.004,.004),([.024,.007,.004],[.024,.004,.034],.004,.0028,.003),([.024,.007,.004],[.036,.004,.028],.0036,.0026,.003),([.024,.007,.004],[.012,.004,.028],.0036,.0026,.003),([.024,.007,.004],[.024,.004,-.018],.0036,.0026,.003)],wing=wing(.140,.095,ax,.030),fan=fan(9,.115,.026,(0,.118,-.092),.42))
    def body(p,n): h=no.fbm(p*V(120,120,60),3); g=mix(RGB(.36,.40,.47),RGB(.60,.65,.72),h[:,None]); nk=st(.150,.172,p[:,1])*st(.203,.186,p[:,1])*(p[:,2]>.035); a=np.arctan2(p[:,0],p[:,2]-.05)*2+p[:,1]*60; ir=np.stack([.30+.16*np.sin(a),.34+.18*np.sin(a+2.1),.36+.16*np.sin(a+4.0)],-1); c=mix(g,ir,(nk*.85)[:,None]); hd=st(.190,.204,p[:,1]); c=mix(c,RGB(.33,.38,.46)*(.8+.4*h)[:,None],(hd*.8)[:,None]); beak=(p[:,2]>.1105); c=np.where(beak[:,None],RGB(.16,.14,.14),c); cere=np.exp(-((p[:,1]-.217)/.004)**2)*(np.abs(p[:,2]-.115)<.005); c=mix(c,RGB(.92,.90,.88),cere[:,None]); rump=(p[:,2]<-.055)&(n[:,1]>.2); c=mix(c,RGB(.88,.89,.90),(rump*.6)[:,None]); return np.where((p[:,1]<.058)[:,None],RGB(.78,.28,.24)*(.8+.4*h)[:,None],c)
    def feather(t,u,v):
        if t==0: return mix(RGB(.42,.46,.53),RGB(.14,.15,.18),st(.55,.80,v)[:,None])
        if t==1: bar=st(.60,.63,v)*st(.82,.79,v); return mix(RGB(.60,.64,.70),RGB(.11,.11,.13),bar[:,None])
        return mix(RGB(.62,.66,.72),RGB(.72,.75,.80),v[:,None])
    def extra(M,J,sc):                                                     # the message, rolled in a little red case on its leg
        P,N,U,q=tube([J['fL']+V(.006,.018,0)*sc,J['fL']+V(.006,.044,0)*sc],[.0075*sc]*2,8); M.add(P,N,np.zeros((len(P),2)),one(BJ,'gL'),[fixwind(P,N,q(1,1))]*2+[[]],V(.55,.06,.05)); 
        for y in (.018,.044): M.ball(J['fL']+V(.006,y,0)*sc,V(.0078,.003,.0078)*sc,one(BJ,'gL'),V(.75,.55,.20),n=2)
    B['extra']=extra; bird('pigeon',1.0,B,body,feather,{'flap':7.5,'span':.47},(V(.0215,.004,.008),.0058,V(.75,.25,.05),1),'a messenger pigeon, with a case on its leg')
def eagle():
    ax=((.035,.160,.050),(.130,.175,.065),(.250,.178,.045),(.345,.176,.020)); Jd=dict(root=(0,.140,0),neck=(0,.160,.075),head=(0,.188,.125),tail=(0,.132,-.105),wL1=ax[0],wL2=ax[1],wL3=ax[2],gL=(.030,.095,-.020),fL=(.030,.030,-.010))
    B=dict(J=Jd,S=[([0,.140,.045],[0,.134,-.065],.062,.042,.02,[.95,1,1]),([0,.132,-.07],[0,.128,-.125],.036,.014,.03),([0,.158,.065],[0,.182,.115],.046,.030,.03),([0,.188,.122],[0,.190,.134],.0285,.026,.02),([0,.188,.150],[0,.184,.170],.0125,.008,.008),([0,.184,.170],[0,.170,.177],.008,.002,.006)],Sp=[([.028,.112,-.018],[.030,.062,-.016],.030,.014,.02),([.030,.058,-.014],[.030,.020,-.008],.0075,.0065,.006),([.030,.014,-.008],[.030,.008,.022],.0060,.0030,.004),([.030,.014,-.008],[.045,.008,.014],.0056,.0028,.004),([.030,.014,-.008],[.015,.008,.014],.0056,.0028,.004),([.030,.014,-.008],[.030,.008,-.030],.0060,.0030,.004)],wing=wing(.215,.150,ax,.042),fan=fan(11,.150,.036,(0,.128,-.110),.62))
    def body(p,n): h=no.fbm(p*V(95,95,48),3); sc=no.fbm(p*V(40,40,22),2); c=mix(RGB(.13,.085,.055),RGB(.40,.27,.17),np.clip(h*.7+sc*.4,0,1)[:,None]); hd=st(.055,.105,p[:,2]+.30*(p[:,1]-.165)); c=mix(c,mix(RGB(.62,.42,.22),RGB(.88,.68,.40),h[:,None]),(hd*.92)[:,None]); beak=p[:,2]>.1475; c=np.where(beak[:,None],mix(RGB(.86,.66,.16),RGB(.12,.11,.12),st(.158,.170,p[:,2])[:,None]),c); return np.where((p[:,1]<.055)[:,None],RGB(.86,.68,.18)*(.8+.4*h)[:,None],c)
    def feather(t,u,v):
        band=no.at(np.stack([v*9,u*2,v*0+t],-1)); c=mix(RGB(.20,.135,.085),RGB(.34,.235,.15),band[:,None])
        if t==0: return mix(mix(c,RGB(.80,.74,.62),(st(.16,.05,v)*.55)[:,None]),RGB(.065,.05,.04),st(.45,.8,v)[:,None])
        return c if t==1 else mix(c,RGB(.52,.38,.24),(st(.75,.98,v)*.7)[:,None])
    bird('eagle',1.55,B,body,feather,{'flap':3.1,'span':1.1},(V(.0225,.005,.014),.0062,V(.85,.52,.06),1),'a golden eagle',tris=3000)

# ---------------------------------------------------------------- fish: a body laid out in rings, so its skin is a plain sheet; fins are thin plates
def fish(name,L,prof,skin,fins,rig,note):
    n,m=26,16; t=np.linspace(0,1,n+1); a=np.linspace(0,2*np.pi,m+1); H=np.interp(t,*prof[0])*L; Wd=np.interp(t,*prof[1])*L; yc=np.interp(t,*prof[2])*L; z=(.42-t*.80)*L
    def sm(q): k=np.array([1,2,1])/4; e=q.copy(); e[1:-1]=np.convolve(q,k,'same')[1:-1]; return e
    H,Wd,yc=sm(H),sm(Wd),sm(yc); P=np.stack([np.sin(a)[None]*Wd[:,None],yc[:,None]-np.cos(a)[None]*H[:,None],np.broadcast_to(z[:,None],(n+1,m+1))],-1); ga=np.stack([np.cos(a)[None]*Wd[:,None],np.sin(a)[None]*H[:,None],0*P[...,0]],-1); gt=np.gradient(P,axis=0); N=unit(np.cross(ga,gt)); c=P-np.stack([P[...,0]*0,np.broadcast_to(yc[:,None],P.shape[:2]),P[...,2]],-1); N*=np.sign((N*c).sum()); p=P.reshape(-1,3); nn=N.reshape(-1,3); id=lambda i,j:i*(m+1)+j
    q=lambda A,C:np.array([x for i in range(0,n-n%A,A) for j in range(0,m,C) for x in ((id(i,j),id(i,j+C),id(i+A,j)),(id(i,j+C),id(i+A,j+C),id(i+A,j)))]); J=np.zeros((9,3)); sj=[.18,.34,.50,.64,.78,.92]; 
    for k,s in enumerate(sj): J[k]=[0,0,(.42-s*.80)*L]
    J[6]=[.06*L,-.04*L,.20*L]; J[7]=[-.06*L,-.04*L,.20*L]; J[8]=[0,-.02*L,.36*L]
    def Wt(p): s=(.42-p[:,2]/L)/.80; W=np.zeros((len(p),26)); f=np.clip(np.interp(s,[.10,.26,.42,.57,.71,.85],[0,1,2,3,4,5]),0,5); i=np.minimum(f.astype(int),4); W[np.arange(len(p)),i]=1-(f-i); W[np.arange(len(p)),i+1]+=f-i; return W
    M=Made(); fl=fixwind(p,nn,q(1,1)); M.add(p,nn,np.stack([np.tile(np.linspace(0,1,m+1),n+1),np.repeat(t,m+1)*.74+.003],1),Wt(p),[fl,fixwind(p,nn,q(2,2)),fixwind(p,nn,q(5,4))])
    for pts,ax,u0,jt in fins:
        Q=np.array(pts,float)*L; N1=np.tile(V(*ax),(len(Q),1)); I=[(0,i,i+1) for i in range(1,len(Q)-1)]; F=fixwind(Q,N1,I); uv=np.array([[u0+.22*(i/(len(Q)-1)),.985 if i else .79] for i in range(len(Q))]); W=Wt(Q) if jt is None else one(FJ,jt); 
        for s in (1,-1): M.add(Q+N1*s*.0004,N1*s,uv,W,[F if s>0 else F[:,::-1]]*3)
    for s in (1,-1): e=V(s*np.interp(.115,t,Wd)*.88,np.interp(.115,t,yc)+.018*L,(.42-.115*.80)*L); M.ball(e,[.0165*L]*3,one(FJ,'root'),V(.75,.62,.25),n=2); M.ball(e+V(s*.007*L,0,0),[.0115*L]*3,one(FJ,'root'),V(.015,.015,.02),n=2)
    y,x=np.mgrid[0:512,0:512]/512.; v=np.clip(y/.74,0,1); b=(1-np.cos(2*np.pi*x))/2; side=np.where(x<.5,x*2,2-x*2); X=np.stack([np.sin(2*np.pi*x)*1.2,-np.cos(2*np.pi*x)*1.2,v*7],-1); scal=.5+.5*np.sin((v*95+np.floor(x*34)*np.pi))*np.abs(np.sin(x*34*np.pi)); img=skin(X,v,b,scal); fin=mix(V(*rig.pop('fin')),V(*rig.pop('fin2')),((y-.78)/.22)[...,None]); ray=.75+.35*(np.sin(x*260)*.5+.5); img=np.where((y>.765)[...,None],fin*ray[...,None],img); M.write(name,J,{'kind':'fish','par':FP,'len':L,**rig},img,q=86,note=note)
FINS=[([(0,0,-.36),(0,.105,-.52),(0,.055,-.485),(0,.015,-.462),(0,-.045,-.482),(0,-.100,-.515)],(1,0,0),.02,None),([(0,.085,.07),(0,.150,.02),(0,.142,-.03),(0,.120,-.08),(0,.076,-.07)],(1,0,0),.26,None),([(0,-.065,-.17),(0,-.118,-.22),(0,-.10,-.255),(0,-.05,-.24)],(1,0,0),.26,None),([(.052,-.045,.23),(.135,-.080,.16),(.128,-.082,.125),(.075,-.060,.16)],(.3,.95,0),.5,'pL'),([(-.052,-.045,.23),(-.135,-.080,.16),(-.128,-.082,.125),(-.075,-.060,.16)],(-.3,.95,0),.5,'pR'),([(.025,-.075,.02),(.070,-.115,-.04),(.030,-.095,-.05)],(.4,.9,0),.5,None),([(-.025,-.075,.02),(-.070,-.115,-.04),(-.030,-.095,-.05)],(-.4,.9,0),.5,None)]
def trout():
    def skin(X,v,b,s): f=no.fbm(X*2.2,4); back=mix(V(.17,.22,.13),V(.42,.46,.26),f[...,None]); c=mix(V(.86,.85,.78),back,st(.42,.72,b)[...,None]); band=np.exp(-((b-.50)/.085)**2)*st(.10,.2,v); c=mix(c,V(.80,.42,.38),(band*.6)[...,None]); sp=no.at(X*V(7,7,3.2)+5); c=c*(1-.80*st(.76,.82,sp)*st(.40,.55,b))[...,None]; red=st(.80,.84,no.at(X*V(5,5,2.4)+31))*np.exp(-((b-.55)/.13)**2); c=mix(c,V(.80,.20,.12),red[...,None]); gl=np.exp(-((v-.215)/.008)**2)*st(.2,.4,b); return c*(.90+.16*s)[...,None]*(1-.45*gl)[...,None]
    fish('trout',.42,(([0,.04,.12,.25,.42,.6,.78,.9,1],[.008,.035,.062,.086,.092,.076,.048,.034,.036]),([0,.04,.12,.25,.42,.6,.78,.9,1],[.008,.026,.046,.058,.058,.046,.026,.014,.006]),([0,.2,1],[-.012,0,.004])),skin,FINS+[([(0,.050,-.235),(0,.078,-.275),(0,.046,-.27)],(1,0,0),.26,None)],{'fin':(.40,.36,.22),'fin2':(.70,.50,.34)},'a river trout')
def koi():
    def skin(X,v,b,s): f=no.fbm(X*1.0+V(2,5,8),3); c=np.broadcast_to(V(.95,.93,.88),f.shape+(3,)); c=mix(c,V(.90,.30,.08),(st(.50,.53,f)*st(.30,.45,b))[...,None]); k=no.fbm(X*1.5+V(22,9,1),2); c=mix(c,V(.08,.08,.10),(st(.62,.65,k)*st(.45,.6,b))[...,None]); gl=np.exp(-((v-.235)/.008)**2)*st(.2,.4,b); return c*(.88+.16*s)[...,None]*(1-.35*gl)[...,None]
    fish('koi',.50,(([0,.04,.12,.25,.42,.6,.78,.9,1],[.012,.046,.080,.108,.112,.090,.054,.036,.036]),([0,.04,.12,.25,.42,.6,.78,.9,1],[.012,.040,.066,.080,.078,.060,.032,.016,.006]),([0,.2,1],[-.014,0,.004])),skin,FINS,{'fin':(.92,.84,.76),'fin2':(.96,.92,.88)},'a koi')
def hare(name='hare',white=0):                                               # a brown hare: long ears with black tips, a back that rises to the hips, long hind feet, a scut. white: its winter coat (cast/snowhare.js keeps only that skin)
    J=frame_(.205,.30,.178,.118,-.130,([0,.192,.150],[0,.218,.170]),[0,.246,.194],[.018,.284,.180],([0,.215,-.172],[0,.232,-.196],[0,.242,-.210]),.158,.185,None,.082,.078,(.021,.0135,.0115),(.041,.0165,.0130),.034,.040)
    def paint(p,n):
        leg=p[:,1]<.11; h=hair(p,leg,2.0); up=st(-.35,.3,n[:,1]); H=J['head']; z=p[:,2]-H[2]
        if white: c=mix(RGB(.80,.80,.82),RGB(.96,.96,.95),h[:,None])*(.90+.12*up)[:,None]; pale=RGB(.97,.97,.96)*(.9+.12*h)[:,None]
        else:
            tick=no.fbm(p*V(160,150,60),2); c=mix(RGB(.33,.235,.14),RGB(.62,.47,.29),h[:,None])*(.80+.26*up)[:,None]; c=mix(c,RGB(.16,.12,.085),(st(.56,.72,tick)*.55*up)[:,None]); pale=RGB(.90,.86,.76)*(.84+.22*h)[:,None]
            flank=st(.05,-.35,n[:,1])*(p[:,1]<.20)*(p[:,2]<.14); c=mix(c,RGB(.72,.56,.36)*(.8+.3*h)[:,None],(flank*.6)[:,None])
        belly=st(-.25,-.75,n[:,1])*(p[:,1]<.19)*(p[:,2]>-.17); chin=st(-.004,-.024,p[:,1]-H[1]+.012)*(z>-.006); ring=np.exp(-((np.abs(p[:,0])-.0225)**2+(p[:,1]-H[1]-.006)**2+(z-.024)**2)/(2*.0105**2))*.55
        w=np.clip(np.maximum.reduce([belly*.95,chin*.8,ring]),0,1); c=mix(c,pale,w[:,None])
        scut=(p[:,2]<-.175)&(p[:,1]>.19); c=np.where(scut[:,None],np.where((n[:,1]>.25)[:,None],RGB(.07,.06,.055) if not white else pale,RGB(.96,.95,.92)*(.9+.1*h)[:,None]),c)
        ear=(p[:,1]>H[1]+.045); tip=st(.118,.146,p[:,1]-H[1])*ear; inn=ear&(n[:,2]>.25); c=mix(c,RGB(.80,.60,.52),(inn*.65)[:,None]); c=mix(c,RGB(.05,.045,.04),tip[:,None])
        nose=NOSE(p,H,.044,(.022,.021,.0150)); return mix(c,RGB(.36,.22,.20),nose[:,None])
    canine(name,J,dict(body=.070,chest=.061,neck=.040,head=.044,muzzle=(.022,.021,.0150),ear=((.005,.128,-.034),.0175,.0090,(1,1,.42)),tail=((.020,.026,.024,.015),(0,.010,-.012)),fur=.004,whisk=.036,k=.022,tau=.016,stifle=.06),paint,{'neckdown':.55,'lie':.40,'run':1,'hop':1},(V(.0215,.007,.0250),.0090,V(.07,.045,.025)),'a brown hare' if not white else 'a hare in its winter coat',tris=3800,size=512)
def snowhare(): hare('snowhare',1)
# ---------------------------------------------------------------- the wild ones of the other kinds of country (docs/adr/0061)
def horn(M,pts,radii,col,joint='head'):                                    # a tine, a tusk: a tapering tube in one flat colour
    P,N,U,q=tube([np.array(a,float) for a in pts],radii,6); M.add(P,N,np.zeros((len(P),2)),one(QJ,joint),[fixwind(P,N,q(1,1))]*2+[[]],col)
def deer(name='deer',antlers=0):                                           # a sika deer: long legs, a spotted summer coat, a white rump
    J=frame_(.76,.60,.75,.26,-.29,([0,.815,.365],[0,.965,.455]),[0,1.09,.515],[.052,1.165,.495],([0,.805,-.345],[0,.745,-.385],[0,.690,-.395]),.64,.69,None,.355,.400,(.048,.025,.019),(.080,.027,.019),.045,.082)
    def paint(p,n):
        leg=p[:,1]<.52; h=hair(p,leg,.8); up=st(-.35,.30,n[:,1]); H=J['head']; z=p[:,2]-H[2]; c=mix(RGB(.37,.20,.09),RGB(.60,.37,.18),h[:,None])*(.82+.26*up)[:,None]
        spots=st(.62,.70,no.at(p*V(21,21,19)+V(3,9,1)))*(p[:,1]>.66)*(p[:,1]<.90)*(p[:,2]<.24)*(p[:,2]>-.33)*(np.abs(p[:,0])>.05); c=mix(c,RGB(.91,.86,.74)*(.9+.14*h)[:,None],(spots*.92)[:,None])
        dorsal=st(.035,.010,np.abs(p[:,0]))*st(.55,.85,n[:,1])*(p[:,2]<.30)*(p[:,2]>-.34); c=mix(c,RGB(.13,.08,.05),(dorsal*.8)[:,None])
        belly=st(-.20,-.70,n[:,1])*(p[:,1]>.48)*(p[:,1]<.80); rump=st(-.30,-.345,p[:,2]-.20*np.abs(p[:,0]))*(p[:,1]>.62); inner=leg*st(.028,.0,np.abs(p[:,0])-.072); pale=RGB(.93,.90,.82)*(.86+.2*h)[:,None]; c=mix(c,pale,np.clip(np.maximum.reduce([belly*.9,rump,inner*.6]),0,1)[:,None])
        low=st(.42,.20,p[:,1]); c=mix(c,RGB(.36,.25,.16)*(.8+.4*h)[:,None],(low*.75)[:,None]); hoof=st(.055,.040,p[:,1]); c=mix(c,RGB(.075,.06,.05),hoof[:,None])
        inn=(n[:,2]>.2)&(p[:,1]>H[1]+.05); c=mix(c,RGB(.80,.66,.56),(inn*.75)[:,None]); muz=st(.085,.125,z)*st(.02,-.03,p[:,1]-H[1]); c=mix(c,pale,(muz*.55)[:,None]); nose=NOSE(p,H,.068,(.085,.038,.024)); return mix(c,RGB(.05,.035,.03),nose[:,None])
    def rack(M,J2):
        if not antlers: return
        H=J['head']; col=V(.33,.24,.15); tip=V(.72,.63,.47)
        for s_ in (1,-1):
            a=H+V(s_*.034,.055,-.015); b=a+V(s_*.085,.120,-.050); c=b+V(s_*.055,.140,-.005); d=c+V(s_*.005,.100,.065)
            horn(M,[a,b],[.017,.013],col); horn(M,[b,c],[.013,.010],col); horn(M,[c,d],[.010,.003],tip)
            horn(M,[a+(b-a)*.35,a+(b-a)*.35+V(s_*.012,.075,.085)],[.010,.002],tip); horn(M,[b,b+V(s_*.020,.095,.055)],[.009,.002],tip); horn(M,[c,c+V(s_*.070,.070,-.045)],[.008,.002],tip)
    canine(name,J,dict(body=.145,chest=.160,neck=.066,head=.066,muzzle=(.088,.038,.024),ear=((.052,.092,-.018),.037,.009,(1,1,.45)),tail=((.030,.038,.028,.014),(0,-.045,-.008)),fur=.003,k=.045,tau=.042,stifle=.085),paint,{'neckdown':1.12,'lie':.40,'run':1},(V(.043,.012,.052),.0105,V(.050,.025,.012)),'a sika stag, antlered' if antlers else 'a sika hind',tris=5600,extra=rack)
def stag(): deer('stag',1)
def boar():                                                                # a wild boar: all shoulder and snout, bristled along the back
    J=frame_(.53,.56,.575,.22,-.25,([0,.585,.330],[0,.575,.430]),[0,.545,.520],[.078,.665,.495],([0,.575,-.315],[0,.485,-.355],[0,.390,-.365]),.40,.40,None,.205,.215,(.064,.033,.027),(.088,.035,.027),.032,.098)
    def paint(p,n):
        leg=p[:,1]<.30; h=hair(p,leg,1.1); H=J['head']; z=p[:,2]-H[2]; c=mix(RGB(.085,.062,.048),RGB(.27,.20,.14),h[:,None])*(.85+.22*st(-.3,.4,n[:,1]))[:,None]
        griz=st(.55,.80,no.at(p*V(130,120,34))); c=mix(c,RGB(.40,.34,.26),(griz*.28*(p[:,1]>.34))[:,None]); mane=st(.060,.015,np.abs(p[:,0]))*st(.5,.85,n[:,1])*(p[:,2]>-.2); c=mix(c,RGB(.055,.042,.035),(mane*.85)[:,None])
        cheek=st(.02,.06,z)*st(-.02,-.06,p[:,1]-H[1])*(np.abs(p[:,0])>.035); c=mix(c,RGB(.55,.47,.34)*(.8+.4*h)[:,None],(cheek*.55)[:,None]); c=mix(c,RGB(.045,.035,.03),st(.20,.07,p[:,1])[:,None])
        disc=st(.180,.200,z)*(p[:,1]<H[1]); c=mix(c,RGB(.42,.27,.25)*(.85+.3*h)[:,None],disc[:,None]); nos=np.exp(-(((np.abs(p[:,0])-.020)/.010)**2+((p[:,1]-H[1]+.040)/.012)**2))*(z>.19); return mix(c,RGB(.08,.04,.04),np.clip(nos,0,1)[:,None])
    def tusks(M,J2):
        H=J['head']
        for s_ in (1,-1): a=H+V(s_*.044,-.080,.150); b=a+V(s_*.030,.012,.016); c=b+V(s_*.006,.048,-.008); horn(M,[a,b],[.012,.009],V(.80,.74,.58),'jaw'); horn(M,[b,c],[.009,.0015],V(.90,.86,.72),'jaw')
    canine('boar',J,dict(body=.165,chest=.205,neck=.135,head=.100,muzzle=(.135,.068,.041),ear=((.030,.090,-.025),.034,.008,(1,1,.45)),tail=((.022,.015,.010,.020),(0,-.060,-.006)),fur=.016,k=.055,tau=.052,stifle=.045),paint,{'neckdown':.60,'lie':.44,'run':1},(V(.072,.014,.062),.0095,V(.030,.015,.010)),'a wild boar',tris=5200,extra=tusks)
def monkey():                                                              # a macaque of the snow country: thick grey-brown fur, a red face, hardly any tail
    J=frame_(.345,.29,.375,.125,-.135,([0,.430,.180],[0,.475,.210]),[0,.522,.232],[.066,.548,.212],([0,.362,-.185],[0,.345,-.212],[0,.325,-.232]),.345,.330,None,.170,.150,(.040,.025,.021),(.056,.029,.021),.050,.082)
    def paint(p,n):
        leg=p[:,1]<.24; h=hair(p,leg,.9); H=J['head']; z=p[:,2]-H[2]; up=st(-.3,.4,n[:,1]); c=mix(RGB(.30,.245,.18),RGB(.62,.55,.43),h[:,None])*(.78+.30*up)[:,None]
        belly=st(-.1,-.6,n[:,1])*(p[:,1]>.2); c=mix(c,RGB(.72,.68,.58)*(.84+.24*h)[:,None],(belly*.7)[:,None])
        face=st(.030,.052,z)*st(.052,.040,np.abs(p[:,0]))*st(.040,.022,p[:,1]-H[1])*st(-.075,-.055,p[:,1]-H[1]); c=mix(c,RGB(.74,.27,.22)*(.88+.22*no.fbm(p*60,2))[:,None],face[:,None])
        ear=(p[:,1]>H[1]+.012)&(np.abs(p[:,0])>.058); c=mix(c,RGB(.66,.38,.30),(ear*.8)[:,None]); hands=st(.060,.040,p[:,1]); c=mix(c,RGB(.36,.20,.17),hands[:,None]); nose=np.exp(-(((np.abs(p[:,0])-.008)/.004)**2+((p[:,1]-H[1]+.028)/.004)**2))*(z>.07); return mix(c,RGB(.16,.06,.05),np.clip(nose,0,1)[:,None])
    canine('monkey',J,dict(body=.092,chest=.108,neck=.062,head=.074,muzzle=(.030,.036,.024),ear=((.024,.014,-.006),.023,.011,(1,1,.45)),tail=((.028,.024,.019,.014),(0,-.018,-.022)),fur=.014,k=.036,tau=.028,stifle=.045),paint,{'neckdown':.95,'lie':.40,'run':1},(V(.026,.004,.066),.0092,V(.38,.19,.05)),'a snow monkey',tris=5000)
def crane():                                                               # a red-crowned crane: white, with a black throat and black trailing feathers
    ax=((.022,.150,.018),(.066,.158,.023),(.120,.160,.012),(.166,.158,.004)); Jd=dict(root=(0,.135,0),neck=(0,.150,.040),head=(0,.252,.066),tail=(0,.128,-.062),wL1=ax[0],wL2=ax[1],wL3=ax[2],gL=(.015,.098,-.004),fL=(.015,.007,.006))
    B=dict(J=Jd,S=[([0,.138,.022],[0,.130,-.038],.039,.027,.02,[.9,1,1]),([0,.130,-.038],[0,.126,-.074],.023,.008,.022),([0,.150,.034],[0,.198,.054],.0145,.0092,.014),([0,.198,.054],[0,.248,.063],.0092,.0086,.008),([0,.252,.063],[0,.253,.075],.0128,.0112,.006),([0,.251,.083],[0,.243,.124],.0050,.0009,.004)],
        Sp=[([.015,.122,-.006],[.015,.098,-.004],.011,.0048,.008),([.015,.098,-.004],[.015,.052,-.008],.0038,.0031,.003),([.015,.052,-.008],[.015,.008,.005],.0033,.0030,.003),([.015,.006,.005],[.025,.003,.024],.0029,.0016,.003),([.015,.006,.005],[.013,.003,.029],.0029,.0016,.003),([.015,.006,.005],[.006,.003,.022],.0029,.0016,.003),([.015,.009,.005],[.014,.004,-.008],.0021,.0011,.002)],wing=wing(.100,.066,ax,.022),fan=fan(9,.050,.016,(0,.128,-.066),.30))
    def body(p,n):
        h=no.fbm(p*V(150,150,75),3); c=mix(RGB(.86,.86,.84),RGB(.98,.97,.94),h[:,None]); throat=st(.158,.178,p[:,1])*st(.246,.232,p[:,1])*st(-.4,.3,n[:,2]+.25*np.abs(n[:,0])); c=mix(c,RGB(.075,.072,.08)*(.8+.5*h)[:,None],throat[:,None])
        face=st(.238,.246,p[:,1])*st(.066,.074,p[:,2]); c=mix(c,RGB(.09,.08,.085),face[:,None]); crown=st(.258,.263,p[:,1])*(np.abs(p[:,2]-.069)<.011); c=np.where(crown[:,None],RGB(.82,.08,.05),c); beak=p[:,2]>.0865; c=np.where(beak[:,None],RGB(.52,.50,.34),c)
        legs=p[:,1]<.100; return np.where(legs[:,None],RGB(.17,.17,.16)*(.85+.3*h)[:,None],c)
    def feather(t,u,v):
        if t==1: return np.broadcast_to(RGB(.065,.062,.072),u.shape+(3,))*(.85+.3*no.at(np.stack([v*20,u*6,v*0],-1)))[:,None]
        return mix(RGB(.97,.96,.93),RGB(.84,.84,.83),v[:,None])
    B['extra']=None; del B['extra']; bird('crane',4.6,B,body,feather,{'flap':2.2,'span':1.5,'tuck':[.5,.2]},(V(.0112,.0025,.0035),.0030,V(.30,.14,.05),1),'a red-crowned crane',tris=2800)
def gull():                                                                # a black-tailed gull: white with a grey back and a yellow bill
    ax=((.030,.150,.045),(.100,.158,.050),(.180,.160,.035),(.255,.158,.018)); Jd=dict(root=(0,.128,0),neck=(0,.160,.062),head=(0,.208,.090),tail=(0,.120,-.085),wL1=ax[0],wL2=ax[1],wL3=ax[2],gL=(.022,.085,-.005),fL=(.022,.020,.005))
    B=dict(J=Jd,S=[([0,.130,.030],[0,.122,-.060],.052,.034,.02,[.92,1,1]),([0,.122,-.06],[0,.120,-.125],.028,.010,.03),([0,.148,.050],[0,.186,.078],.036,.024,.025),([0,.203,.086],[0,.212,.096],.0255,.023,.02),([0,.210,.114],[0,.203,.148],.0072,.0026,.006)],
        Sp=[([.020,.100,.0],[.022,.062,.0],.018,.0070,.02),([.022,.06,0],[.022,.012,.005],.0042,.0038,.004),([.022,.007,.004],[.022,.004,.034],.0038,.0026,.003),([.022,.007,.004],[.035,.004,.028],.0034,.0024,.003),([.022,.007,.004],[.010,.004,.028],.0034,.0024,.003)],wing=wing(.150,.072,ax,.026),fan=fan(9,.090,.024,(0,.120,-.095),.34))
    def body(p,n):
        h=no.fbm(p*V(120,120,60),3); c=mix(RGB(.88,.89,.90),RGB(.98,.98,.97),h[:,None]); back=st(.25,.65,n[:,1])*(p[:,2]<.035)*(p[:,2]>-.095)*(p[:,1]>.12); c=mix(c,RGB(.42,.46,.52)*(.9+.2*h)[:,None],back[:,None])
        beak=p[:,2]>.112; c=np.where(beak[:,None],RGB(.92,.72,.10),c); tipb=(p[:,2]>.137)&(p[:,2]<.145); c=np.where(tipb[:,None],RGB(.10,.06,.05),c); legs=p[:,1]<.075; return np.where(legs[:,None],RGB(.82,.66,.14),c)
    def feather(t,u,v):
        if t==0: return mix(RGB(.46,.50,.56),RGB(.07,.07,.08),st(.55,.72,v)[:,None])
        if t==1: return mix(RGB(.50,.54,.60),RGB(.95,.95,.95),st(.86,.95,v)[:,None])
        return mix(RGB(.52,.56,.62),RGB(.62,.66,.72),v[:,None])
    bird('gull',1.45,B,body,feather,{'flap':4.2,'span':.78,'tuck':[.75,.55]},(V(.0205,.004,.008),.0052,V(.85,.72,.16),1),'a black-tailed gull')
if __name__=='__main__':
    for n in sys.argv[1:] or ('cow','sheep','fox','dog','cat','raccoon','tanuki','pigeon','eagle','trout','koi','deer','stag','boar','monkey','crane','gull'): globals()[n]()
