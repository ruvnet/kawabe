# beast.py [golem|briar|wraith]: the still things, made here: shapes and painted skins worked out in numpy, on the skeleton the people have (their own proportions), written as game/cast/<name>.js
#   golem   boulders, each cut flat by a dozen planes, one or more to a bone;  every boulder has its own square of the skin, painted with strata, cracks, lichen and moss where it faces up
#   briar   bundles of vines wound along the bones, with thorns and dead leaves
#   wraith  a hollow hood and robe in folds, torn at the hem, with long hanging sleeves
import sys, io, json, gzip, base64, numpy as np
from PIL import Image, ImageFilter
BN=['Hips','Spine02','Spine01','Spine','neck','Head','LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RightUpLeg','RightLeg','RightFoot','RightToeBase','LeftFingers','LeftTips','RightFingers','RightTips']; B={n:i for i,n in enumerate(BN)}
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def joints(hip,sp,neck,head,shx,shy,elb,hand,lx,knee,foot,fx=.05,fz=.10):
    J=np.zeros((26,3)); J[0]=[0,hip,0]
    for i in range(3): J[1+i]=[0,hip+(sp-hip)*(i+1)/3,0]
    J[4]=[0,neck,.01]; J[5]=[0,head,.03]
    for s,a,l,f in ((1,6,14,22),(-1,10,18,24)):
        J[a]=[s*.05,shy,0]; J[a+1]=[s*shx,shy,0]; J[a+2]=[s*elb,shy,0]; J[a+3]=[s*hand,shy,0]; J[f]=[s*(hand+.10),shy,0]; J[f+1]=[s*(hand+.15),shy,0]
        J[l]=[s*lx,hip-.05,0]; J[l+1]=[s*lx,knee,0]; J[l+2]=[s*lx,foot,0]; J[l+3]=[s*(lx+fx*.5),.03,fz]
    return J
# ---------------------------------------------------------------- noise
class Noise:
    def __init__(s,seed): s.t=np.random.RandomState(seed).rand(64,64,64)
    def at(s,p):
        i=np.floor(p).astype(int); f=p-i; f=f*f*(3-2*f); o=0
        for a in (0,1):
            for b in (0,1):
                for c in (0,1): o=o+s.t[(i[...,0]+a)&63,(i[...,1]+b)&63,(i[...,2]+c)&63]*np.where(a,f[...,0],1-f[...,0])*np.where(b,f[...,1],1-f[...,1])*np.where(c,f[...,2],1-f[...,2])
        return o
    def fbm(s,p,n=5): return sum(s.at(p*2.03**k+k*7.7)*.5**k for k in range(n))/sum(.5**k for k in range(n))
    def ridge(s,p,n=4): return sum((1-np.abs(2*s.at(p*2.1**k+k*5.1)-1))*.5**k for k in range(n))/sum(.5**k for k in range(n))
mix=lambda a,b,t:a+(b-a)*t; st=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
class Body:
    def __init__(s): s.P=[];s.N=[];s.U=[];s.W=[];s.C=[];s.K=[];s.I=[[],[],[]];s.n=0
    def add(s,P,N,U,W,I,K=None,C=None):
        s.P.append(P);s.N.append(N);s.U.append(U);s.W.append(W);s.K.append(np.zeros((len(P),3)) if K is None else np.broadcast_to(K,(len(P),3)));s.C.append(P if C is None else C)
        for a,b in zip(s.I,I): a.append(np.asarray(b).reshape(-1)+s.n)
        s.n+=len(P)
    def write(s,name,J,img,q=84,grip=None,note=''):
        P,N,U,W,K,C=[np.concatenate(a) for a in (s.P,s.N,s.U,s.W,s.K,s.C)]; I=[np.concatenate(a).astype(int) for a in s.I]; assert len(P)<65536; S=1.66/P[:,1].max(); P=P*S; C=C*S; J=J*S
        o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); w8=np.round(w/w.sum(1,keepdims=True)*255).astype(int); w8[:,0]+=255-w8.sum(1)
        r=np.zeros(len(P),dtype=[('p','<i2',4),('n','i1',4),('u','<u2',2),('j','u1',4),('w','u1',4),('c','<i2',4)]); r['p'][:,:3]=np.clip(np.round(P/2*32767),-32767,32767); r['n'][:,:3]=np.round(unit(N)*127); r['u']=np.round(np.clip(U,0,1)*65535); r['j']=o; r['w']=w8; r['c'][:,:3]=np.clip(np.round(C/2*32767),-32767,32767)
        k=np.sqrt(np.clip(K/4,0,1)); hot=K.sum(1)>0; r['p'][:,3]=np.where(hot,k[:,0]*32767,0); r['n'][:,3]=np.where(hot,-np.maximum(1,k[:,1]*127),0); r['c'][:,3]=np.where(hot,k[:,2]*32767,0)      # a light of its own: its green goes in with the sign turned (js/gfx.js, fsHero)
        raw=r.tobytes()+b''.join(i.astype('<u2').tobytes() for i in I); f=io.BytesIO(); im=Image.fromarray((np.clip(img,0,1)*255).astype('u1')); im.save(f,'WEBP',quality=q,method=6); im.save(f'/home/claude/beast/{name}.png'); g=J[[24,22]]+np.array([[.0,-.03,0]]*2)
        head={'v':len(P),'i':[len(i) for i in I],'stride':32,'tall':1.66,'joints':[round(float(v),4) for v in J.reshape(-1)],'grip':[[round(float(v),4) for v in a] for a in g]}; m=gzip.compress(raw,9); e=lambda b:base64.b64encode(b).decode()
        open(f'/home/claude/game/cast/{name}.js','w').write(f"// {name}: {note}, made by tools/skeleton/beast.py. mesh: gzip of 32-byte points, then three lists of 16-bit corners; skin: WebP\nexport const BODY = "+json.dumps(head,separators=(',',':'))[:-1]+",mesh:'"+e(m)+"',skin:'"+e(f.getvalue())+"'};\n")
        print(name,'points',len(P),'triangles',[len(i)//3 for i in I],'kB',(len(m)+len(f.getvalue()))*4//3//1000)
one=lambda n,b:np.eye(26)[np.full(n,B[b] if isinstance(b,str) else b)]
# a ball from an eight-sided one, face by face, so that each face can have its own corner of the skin's square; the coarser nets use some of the same points
def octa(n):
    D=[];U=[];F={1:[],2:[],4:[],8:[],16:[]}
    for sx in (1,-1):
        for sy in (1,-1):
            for sz in (1,-1):
                base=len(D); at={}
                for i in range(n+1):
                    for j in range(n+1-i):
                        a,b=i/n,j/n; c=1-a-b; at[i,j]=base+len(at); D.append([sx*a,sy*c,sz*b]); u,v=sx*a,sz*b
                        if sy<0: u,v=sx*(1-b),sz*(1-a)
                        U.append([(u+1)/2,(v+1)/2])
                for k in F:
                    if n%k: continue
                    for i in range(0,n,k):
                        for j in range(0,n-i,k):
                            t=[(at[i,j],at[i+k,j],at[i,j+k])]
                            if i+j+2*k<=n: t.append((at[i+k,j],at[i+k,j+k],at[i,j+k]))
                            for x in t: F[k].append(x if sx*sy*sz<0 else x[::-1])
    return np.array(D),np.array(U),F
def undir(u,v):                                                          # the way each place in a square looks
    x=u*2-1; z=v*2-1; y=1-np.abs(x)-np.abs(z); X=np.where(y<0,(1-np.abs(z))*np.where(x<0,-1,1),x); Z=np.where(y<0,(1-np.abs(x))*np.where(z<0,-1,1),z); return unit(np.stack([X,y,Z],-1))

def golem():
    J=joints(.66,1.06,1.20,1.27,.40,1.10,.70,.98,.20,.36,.11); b=Body(); rs=np.random.RandomState(11); no=Noise(3); T=6; px=170; size=T*px; img=np.ones((size,size,3))*.3
    rocks=[]; R=lambda bone,c,r,**k:rocks.append((bone,np.array(c,float),np.array(r,float),k))
    R('Spine',[0,1.03,-.02],[.37,.25,.27],n=3); R('Spine02',[0,.80,0],[.24,.16,.20],n=2); R('Hips',[0,.65,0],[.26,.15,.21],n=2); R('Head',[0,1.32,.13],[.155,.135,.15],n=3,face=1); R('Head',[0,1.27,.24],[.115,.055,.07],n=2)      # a heavy brow and jaw, set low between the shoulders
    R('Spine',[.13,1.24,-.13],[.16,.11,.14],n=2,moss=1); R('Spine',[-.15,1.20,-.15],[.13,.13,.12],n=2,moss=1); R('Spine',[0,1.05,-.24],[.20,.19,.12],n=2,moss=1)
    for s,S in ((1,'Left'),(-1,'Right')):
        R(S+'Arm',[s*.43,1.13,0],[.185,.165,.18],n=3,moss=1); R(S+'Arm',[s*.60,1.09,0],[.115,.095,.10],n=2); R(S+'ForeArm',[s*.80,1.09,0],[.155,.125,.135],n=3); R(S+'ForeArm',[s*.73,1.10,.05],[.09,.08,.09],n=2)
        R(S+'Hand',[s*1.05,1.08,0],[.125,.115,.135],n=3)
        for k,(z,y) in enumerate(((.085,.03),(.02,.045),(-.05,.03))): R(S+'Fingers',[s*1.18,1.08+y*.4,z],[.065,.05,.036],n=1)
        R(S+'Hand',[s*1.05,1.05,.13],[.05,.045,.06],n=1)
        R(S+'UpLeg',[s*.20,.50,0],[.135,.135,.14],n=2); R(S+'Leg',[s*.20,.27,0],[.13,.14,.14],n=3); R(S+'Foot',[s*.21,.075,.045],[.125,.075,.17],n=2)
    nets={n:octa(8 if n==3 else 4 if n==2 else 2) for n in (1,2,3)}
    for q,(bone,c,r,k) in enumerate(rocks):
        m=14; pn=unit(rs.normal(size=(m,3))); pd=rs.uniform(.70,.93,m)
        def rad(d):
            d=d.astype(float); s=np.full(d.shape[:-1],1.0); t=d@pn.T; lim=np.where(t>.2,pd/np.maximum(t,.2),9); lim=np.concatenate([lim,np.full(lim.shape[:-1]+(1,),1.0)],-1); s=-np.log(np.exp(-lim*22).sum(-1))/22
            return s*(1+.10*(no.fbm(d*2.1+q*3.1,4)-.5))
        D,U,F=nets[k['n']]; d=unit(D); P=d*rad(d)[:,None]*r; e=1e-3; a=unit(np.cross(d,[.3,.9,.2])); bb=np.cross(d,a); pa=unit(d+a*.09); pb=unit(d+bb*.09); N=unit(np.cross(pa*rad(pa)[:,None]*r-P,pb*rad(pb)[:,None]*r-P)); N*=np.sign((N*d).sum(1,keepdims=True)); P=P+c
        tx,ty=q%T,q//T; pad=3/px; UV=(np.array([tx,ty])+pad+U*(1-2*pad))/T
        g=(np.arange(px)+.5)/px; gu,gv=np.meshgrid((g-pad)/(1-2*pad),(g-pad)/(1-2*pad)); dd=undir(np.clip(gu,0,1),np.clip(gv,0,1)); r0=rad(dd); X=dd*r0[...,None]*r+c
        e=.02; ea=unit(np.cross(dd,[.3,.9,.2])); eb=np.cross(dd,ea); pa=unit(dd+ea*e); pb=unit(dd+eb*e); n=unit(np.cross(pa*rad(pa)[...,None]*r-(X-c),pb*rad(pb)[...,None]*r-(X-c))); n*=np.sign((n*dd).sum(-1,keepdims=True))
        f=no.fbm(X*9+q,5); fine=no.fbm(X*46+q*2,4); strata=no.fbm(np.stack([X[...,0]*3,X[...,1]*34+4*f,X[...,2]*3],-1)+q*5,3); crack=st(.90,.985,no.ridge(X*7.5+q*1.7+.35*np.stack([fine,f,fine],-1),2)); pit=st(.62,.80,no.fbm(X*30+9,2))
        col=mix(np.array([.36,.355,.34]),np.array([.58,.565,.53]),st(.3,.72,f*.55+strata*.45)[...,None]); col=col*(.72+.56*fine)[...,None]; warm=st(.55,.75,no.fbm(X*4+31,3)); col=mix(col,col*np.array([1.16,1.0,.80]),warm[...,None]*.7)
        relief=(no.fbm((X+n*0+np.array([.004,.006,.003]))*46+q*2,4)-fine)*6; col=col*np.clip(1-relief,.72,1.3)[...,None]; edge=np.abs(sum(np.abs(np.roll(n,h,ax)-n).sum(-1) for ax in (0,1) for h in (1,-1))); col=col*(1+np.clip(edge*.5,0,.35))[...,None]      # the arrises are worn pale
        col=col*(1-.72*crack-.25*pit)[...,None]; li=st(.60,.66,no.fbm(X*13+71,3))*st(.2,.5,n[...,1]+.4); col=mix(col,np.array([.62,.66,.48])*(.7+.5*fine)[...,None],li[...,None]*.55)
        up=n[...,1]*.8+(.35 if k.get('moss') else 0)+(f-.5)*1.7; ms=st(.42,.66,up); green=mix(np.array([.12,.19,.065]),np.array([.34,.42,.15]),st(.3,.75,no.fbm(X*60+5,3))[...,None]); col=mix(col,green,ms[...,None]*.93); col=col*(.60+.40*st(-1,.35,n[...,1]))[...,None]
        img[ty*px:(ty+1)*px,tx*px:(tx+1)*px]=col; big=8 if k['n']==3 else 4 if k['n']==2 else 2
        b.add(P,N,UV,one(len(P),bone),[F[1],F[2],F[min(4,big)] if big>2 else F[2]])
    # eyes: two coals under the brow, and a line of light in the breast
    D,U,F=octa(4); d=unit(D)
    for s in (1,-1): P=d*np.array([.030,.018,.02])+np.array([s*.062,1.325,.262]); b.add(P,d,np.zeros((len(P),2)),one(len(P),'Head'),[F[2],F[2],F[4]],K=np.array([3.6,1.7,.35]))
    b.write('golem',J,img,q=86,note='a stillstone, boulders on a skeleton')

def tube(path,rad,sides,twist=0,flat=1.0):                                 # a tube along a path; returns points, normals, (round, along) and corners
    path=np.asarray(path,float); n=len(path); t=unit(np.gradient(path,axis=0)); up=np.array([.13,.21,.97]); P=[];N=[];U=[]; a=unit(np.cross(t[0],up))
    for i in range(n):
        a=unit(a-t[i]*(a@t[i])); b=np.cross(t[i],a)
        for k in range(sides+1): th=2*np.pi*k/sides+twist*i; d=a*np.cos(th)+b*np.sin(th)*flat; P.append(path[i]+d*rad[i]); N.append(d); U.append([k/sides,i/(n-1)])
    q=lambda hs,ks:[c for i in range(0,n-1,hs) for k in range(0,sides,ks) for c in ((i*(sides+1)+k,i*(sides+1)+k+ks,min(i+hs,n-1)*(sides+1)+k),(i*(sides+1)+k+ks,min(i+hs,n-1)*(sides+1)+k+ks,min(i+hs,n-1)*(sides+1)+k))]
    return np.array(P),np.array(N),np.array(U),q
def fixwind(P,N,F): F=np.array(F); g=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); s=(g*N[F].sum(1)).sum(1)<0; F[s]=F[s][:,::-1]; return F
def along(P,J,chain,soft=.05):                                            # weights along a chain of joints: each point to the bone whose stretch it is beside, shared across the bend
    W=np.zeros((len(P),26)); best=np.full(len(P),9.); seg=np.zeros(len(P),int); tt=np.zeros(len(P))
    for i in range(len(chain)): 
        a=J[chain[i]]; e=J[chain[i+1]] if i+1<len(chain) else a+(a-J[chain[i-1]])*.6; v=e-a; L=v@v; t=np.clip((P-a)@v/L,0,1); d=np.linalg.norm(P-a-t[:,None]*v,axis=1); m=d<best-1e-6; best[m]=d[m]; seg[m]=i; tt[m]=(t*np.sqrt(L))[m]
    for i,(s,t) in enumerate(zip(seg,tt)):
        L=np.linalg.norm(J[chain[s+1]]-J[chain[s]]) if s+1<len(chain) else 9; k=1.0
        if s>0 and t<soft: k=.5+.5*t/soft; W[i,chain[s-1]]+=1-k
        elif s+1<len(chain) and L-t<soft: k=.5+.5*(L-t)/soft; W[i,chain[s+1]]+=1-k
        W[i,chain[s]]+=k
    return W

def briar():
    J=joints(.93,1.26,1.38,1.44,.17,1.32,.42,.68,.10,.50,.10); b=Body(); rs=np.random.RandomState(5); no=Noise(8); h,w=1024,1024; img=np.zeros((h,w,3)); y,x=np.mgrid[0:h,0:w]/1024.
    # skin: left half bark (round, along), right half: thorn (pale to dark) above, dead leaf below
    X=np.stack([np.cos(x*2*np.pi*2)*1.2,np.sin(x*2*np.pi*2)*1.2,y*26],-1); f=no.fbm(X*3,5); gr=no.ridge(np.stack([np.cos(x*4*np.pi)*5,np.sin(x*4*np.pi)*5,y*9+f],-1),4); bark=mix(np.array([.105,.075,.075]),np.array([.36,.27,.22]),st(.35,.85,gr*.7+f*.3)[...,None])*(.75+.5*f)[...,None]; ms=st(.60,.70,no.fbm(X*1.3+9,3)); bark=mix(bark,np.array([.20,.24,.11]),ms[...,None]*.6)
    thorn=mix(np.array([.80,.72,.60]),np.array([.24,.12,.12]),st(0,.32,y)[...,None])*(.8+.4*f)[...,None]; vein=np.abs(((x-.75)*4+np.abs((y-.75)*4)*.0)); lf=mix(np.array([.42,.16,.09]),np.array([.62,.34,.12]),f[...,None]); rib=st(.06,.0,np.abs(x-.75))+.6*st(.1,.0,np.abs(((y*40+np.abs(x-.75)*50)%1)-.5)); lf=lf*(1-.45*np.clip(rib,0,1))[...,None]
    img=np.where((x<.5)[...,None],bark,np.where((y<.5)[...,None],thorn,lf)); D,U8,F8=octa(4)
    def vine(path,rad,W=None,chain=None,sides=6,th=0,tl=.05,leaf=0):
        path=np.asarray(path,float); P,N,U,q=tube(path,rad,sides); w0=along(P,J,chain) if W is None else np.broadcast_to(W,(len(P),26)); u0=rs.rand()*.0; UV=np.stack([U[:,0]*.48+.01,U[:,1]*.98+.01],1); I=[fixwind(P,N,q(1,1)),fixwind(P,N,q(2,2)),fixwind(P,N,q(3,3))] if sides==6 else [fixwind(P,N,q(1,1)),fixwind(P,N,q(2,1)),fixwind(P,N,q(4,2))]; b.add(P,N,UV,w0,I)
        T=unit(np.gradient(path,axis=0))
        for _ in range(th):
            i=rs.randint(1,len(path)-1); d=unit(np.cross(T[i],unit(rs.normal(size=3)))); d=unit(d+T[i]*.45); p=path[i]+d*rad[i]*.6; L=tl*rs.uniform(.7,1.4); a=unit(np.cross(d,[.2,.3,.9])); bb=np.cross(d,a); r=L*.20; Q=np.array([p+(a*np.cos(k*2.0944)+bb*np.sin(k*2.0944))*r for k in range(3)]+[p+d*L+T[i]*L*.25]); QN=unit(np.array([a*np.cos(k*2.0944)+bb*np.sin(k*2.0944) for k in range(3)]+[d])); I=fixwind(Q,QN,[(0,1,3),(1,2,3),(2,0,3)]); ww=along(Q[:1],J,chain)[0] if W is None else W; b.add(Q,QN,np.array([[.6,.46],[.75,.46],[.9,.46],[.75,.02]]),np.broadcast_to(ww,(4,26)),[I,I,I[:0]])
        for _ in range(leaf):
            i=rs.randint(1,len(path)-1); d=unit(rs.normal(size=3)+np.array([0,-.5,0])); a=unit(np.cross(d,T[i]+.01)); n=np.cross(d,a); p=path[i]+d*rad[i]; L=rs.uniform(.06,.10); Q=np.array([p,p+d*L*.5+a*L*.3+n*L*.1,p+d*L-n*L*.15,p+d*L*.5-a*L*.3+n*L*.1]); ww=along(Q[:1],J,chain)[0] if W is None else W
            for s in (1,-1): QN=np.broadcast_to(n*s,(4,3)); I=fixwind(Q,QN,[(0,1,2),(0,2,3)]); b.add(Q,QN,np.array([[.75,.52],[.97,.75],[.75,.98],[.53,.75]]),np.broadcast_to(ww,(4,26)),[I,I,I[:0]])
    def bundle(A,E,n,r0,r1,thick,chain=None,W=None,turns=.8,th=3,m=9,leaf=0,bulge=.25,tail=0):   # vines wound round the line from A to E
        A=np.array(A,float); E=np.array(E,float); v=E-A; L=np.linalg.norm(v); t=v/L; a=unit(np.cross(t,[.2,.31,.9])); bb=np.cross(t,a)
        for k in range(n):
            p0=2*np.pi*k/n+rs.uniform(-.2,.2); tr=turns*rs.uniform(.7,1.2)*(1 if k%3 else -1); s=np.linspace(-.04,1+tail*rs.uniform(.3,1),m); R=(r0+(r1-r0)*s)*(1+bulge*np.sin(np.pi*np.clip(s,0,1)))*rs.uniform(.75,1.05); ang=p0+tr*2*np.pi*s; path=A+v*s[:,None]+(a*np.cos(ang)[:,None]+bb*np.sin(ang)[:,None])*R[:,None]+rs.normal(size=(m,3))*.006; vine(path,thick*rs.uniform(.75,1.2)*(1-.55*np.clip(s,0,1)**3)*np.where(s>1,np.clip(1.6-s,.15,1),1),W=W,chain=chain,th=th,leaf=leaf)
    sp=[0,1,2,3,4]; bundle([0,.90,0],[0,1.36,-.01],9,.105,.15,.026,chain=sp,turns=.45,th=4,leaf=1,bulge=.25); bundle([0,.95,0],[0,1.33,0],4,.04,.05,.035,chain=sp,turns=.5,th=0)      # the trunk, and something dark inside it
    for i,yy in enumerate((1.10,1.18,1.26)):                              # ribs of bramble
        for s in (1,-1): a=np.linspace(0,np.pi*.86,8); vine(np.stack([s*np.sin(a)*(.15+.012*i),yy-.05*np.sin(a)-.02*a,-np.cos(a)*.125],1),np.linspace(.017,.007,8),W=one(1,'Spine' if i>1 else 'Spine01')[0],th=2,tl=.04)
    bundle([0,1.33,0],[0,1.47,.02],5,.035,.03,.016,chain=[3,4,5],turns=.4,th=1,m=5)
    H=one(1,'Head')[0]; c=np.array([0,1.53,.035])
    for k in range(13):                                                     # the head: a knot of vines, drawn out into horns
        ax=unit(rs.normal(size=3)); u=unit(np.cross(ax,[.3,.8,.1])); v=np.cross(ax,u); a=np.linspace(0,2*np.pi*rs.uniform(.6,1),10); vine(c+(u*np.cos(a)[:,None]*np.array([.085,.105,.095])+v*np.sin(a)[:,None]*np.array([.085,.105,.095])),np.full(10,.017)*rs.uniform(.7,1.1),W=H,th=1,tl=.035)
    for s in (1,-1):
        for q,(l,o,bk) in enumerate(((.34,.16,.06),(.22,.20,-.03),(.15,.09,.12))): t=np.linspace(0,1,8); vine(np.stack([s*(.05+o*t+.03*np.sin(t*5)),1.60+l*t**.8*(.85),.01-bk*t],1),.020*(1-t)**.8+.003,W=H,th=4,tl=.045)
    d=unit(D); 
    for s in (1,-1): P=d*np.array([.021,.014,.016])+np.array([s*.036,1.545,.128]); b.add(P,d,np.zeros((len(P),2)),one(len(P),'Head'),[F8[1],F8[2],F8[4]],K=np.array([3.4,.55,.35]))
    P=d*np.array([.052,.062,.05])+np.array([0,1.20,.045]); b.add(P,d,np.zeros((len(P),2)),one(len(P),'Spine01'),[F8[1],F8[2],F8[4]],K=np.array([1.5,.18,.22]))                    # the ember of a heart
    for s,S in ((1,'Left'),(-1,'Right')):
        ch=[B[S+n] for n in ('Shoulder','Arm','ForeArm','Hand')]; bundle([s*.06,1.33,0],[s*.44,1.32,0],6,.05,.042,.020,chain=ch,th=3,leaf=1); bundle([s*.40,1.32,0],[s*.70,1.32,0],6,.042,.050,.019,chain=ch,th=4,bulge=.35)
        for k in range(5): z=(k-2)*.026; t=np.linspace(0,1,7); vine(np.stack([s*(.66+.25*t),1.325-.05*t**2+.012*np.sin(t*3),z*(1+1.4*t)],1),.015*(1-t)**.7+.002,chain=[B[S+n] for n in ('Hand','Fingers','Tips')],th=1,tl=.03)      # long hooked fingers
        lg=[B[S+n] for n in ('UpLeg','Leg','Foot')]; bundle([s*.085,.93,0],[s*.10,.52,.0],6,.062,.048,.022,chain=[0]+lg,th=3,leaf=1); bundle([s*.10,.54,0],[s*.10,.09,0],6,.050,.040,.020,chain=lg,th=4,bulge=.3)
        for k in range(5): a=(k-2)*.5; t=np.linspace(0,1,6); vine(np.stack([s*.10+np.sin(a)*.17*t,.085*(1-t)+.018,np.cos(a)*.19*t-.01],1),.020*(1-t)**.6+.004,W=mix(one(1,S+'Foot')[0],one(1,S+'ToeBase')[0],.35),th=1,tl=.03)          # roots for feet
    b.write('briar',J,img,q=84,note='a thorn-thing, vines wound on a skeleton')

def wraith():
    J=joints(.92,1.27,1.40,1.46,.16,1.33,.42,.68,.09,.50,.12); b=Body(); rs=np.random.RandomState(9); no=Noise(21); h=1024; y,x=np.mgrid[0:h,0:h]/1024.
    TH,HT=72,44; th=np.linspace(0,2*np.pi,TH+1); v=np.linspace(0,1,HT+1)        # round from the back (0) by the left side to the front (half way), and from the crown (0) to the hem (1)
    ky=[0,.03,.08,.15,.22,.28,.33,.40,.55,.75,1]; Y=np.interp(v,ky,[1.78,1.765,1.70,1.60,1.49,1.41,1.36,1.24,.92,.50,.10]); RX=np.interp(v,ky,[.0,.055,.105,.130,.125,.115,.165,.175,.17,.21,.27]); RZ=np.interp(v,ky,[.0,.06,.115,.150,.145,.125,.12,.13,.135,.18,.25]); CZ=np.interp(v,ky,[-.10,-.055,-.005,.02,.025,.012,0,0,0,-.01,-.05])
    def fold(t,v): return (np.sin(t*9+v*2.2+1.3*np.sin(t*2))*.55+np.sin(t*17-v*3+2)*.25+np.sin(t*5+1)*.35)*st(.33,1.0,v)*.062
    hem=.13*(no.at(np.stack([np.cos(th)*7+20,np.sin(th)*7+20,th*0+3],1))-.5)*2; hem[-1]=hem[0]; rag=np.array([(.22 if k%6 in (0,1) else 0)*rs.uniform(.4,1) for k in range(TH+1)]); rag[-1]=rag[0]
    P=np.zeros((HT+1,TH+1,3)); 
    for i in range(HT+1):
        r=1+fold(th,v[i])/max(.12,RX[i]); P[i,:,0]=np.sin(th)*RX[i]*r; P[i,:,2]=CZ[i]-np.cos(th)*RZ[i]*r; P[i,:,1]=Y[i]+(hem+rag)*st(.62,1,v[i])
        if v[i]>.33: P[i,:,2]-=.10*st(.5,1,v[i])**2                       # it trails behind
    front=np.exp(-((th-np.pi)/.66)**4); open_=front[None]*(st(.055,.10,v)*st(.315,.25,v))[:,None]; P[...,2]-=open_*.150; P[...,0]*=1-open_*.12         # the hood is hollow
    G=np.zeros_like(P); gu=np.zeros_like(P); gu[:,1:-1]=P[:,2:]-P[:,:-2]; gu[:,0]=gu[:,-1]=P[:,1]-P[:,-2]; gv=np.gradient(P,axis=0); N=unit(np.cross(gu,gv)); cen=np.stack([P[...,0]*0,P[...,1]*0,np.broadcast_to(CZ[:,None],P.shape[:2])],-1); out=((P-cen)*np.array([1,0,1])*N).sum(-1); N*=np.sign(out[HT//2].sum()); N[0]=[0,1,0]
    idx=lambda i,j:i*(TH+1)+j; q=lambda a,c:[t for i in range(0,HT,a) for j in range(0,TH,c) for t in ((idx(i,j),idx(i,j+c),idx(min(HT,i+a),j)),(idx(i,j+c),idx(min(HT,i+a),j+c),idx(min(HT,i+a),j)))]
    p=P.reshape(-1,3); n=N.reshape(-1,3); vv=np.repeat(v,TH+1); W=np.zeros((len(p),26)); s=lambda a,c:st(a,c,vv); lad=[(5,.0),(5,.27),(4,.30),(3,.35),(2,.43),(1,.49),(0,.56),(0,1)]
    for k in range(len(lad)-1): (a,va),(c,vc)=lad[k],lad[k+1]; m=(vv>=va)&(vv<=vc); t=(vv[m]-va)/(vc-va); W[m]*=0; W[m,a]+=1-t; W[m,c]+=t
    lg=st(.60,.95,vv)*.8; side=np.clip(p[:,0]/.30*.5+.5,0,1); W*=(1-lg)[:,None]; kn=st(.70,.95,vv); W[:,B['LeftUpLeg']]+=lg*side*(1-kn); W[:,B['LeftLeg']]+=lg*side*kn; W[:,B['RightUpLeg']]+=lg*(1-side)*(1-kn); W[:,B['RightLeg']]+=lg*(1-side)*kn
    F0=np.array(q(1,1)); g=np.cross(p[F0[:,1]]-p[F0[:,0]],p[F0[:,2]]-p[F0[:,0]]); flip=(g*n[F0].sum(1)).sum()<0; fl=lambda F:np.array(F)[:,::-1] if flip else np.array(F)
    uv=np.stack([np.tile(np.linspace(0,1,TH+1),HT+1)*.98+.01,vv*.70+.005],1); I=[fl(q(1,1)),fl(q(2,2)),fl(q(4,4))]; b.add(p,n,uv,W,I); low=vv>.5; Ib=[a[:,::-1][low[a].all(1)] for a in I[:2]]; b.add(p-n*.004,-n,np.stack([uv[:,0]*.2+.01,np.full(len(uv),.985)],1),W,[Ib[0],Ib[1],Ib[1][:0]])      # the lining shows at the hem
    for sd,S in ((1,'Left'),(-1,'Right')):                                    # sleeves: narrow at the shoulder, a hand's length wider at the wrist, hanging
        M,K=16,20; t=np.linspace(0,1,M+1); a=np.linspace(0,2*np.pi,K+1); X=.10+.62*t; ry=np.interp(t,[0,.35,1],[.075,.062,.055]); dr=np.interp(t,[0,.35,.7,1],[.0,.02,.16,.33]); rz=np.interp(t,[0,.5,1],[.075,.060,.085]); Q=np.zeros((M+1,K+1,3))
        for i in range(M+1): c=np.cos(a); Q[i,:,0]=sd*X[i]; Q[i,:,1]=1.335+np.where(c>0,c*ry[i],c*(ry[i]+dr[i]))+.02*np.sin(a*4)*t[i]*(c<0); Q[i,:,2]=np.sin(a)*rz[i]*(1+.12*np.sin(a*6+3*t[i]))*np.where(c<0,1-.45*np.abs(c)*t[i],1); Q[i,:,0]+=sd*np.where(c<-.2,-.05*t[i]*np.abs(np.sin(a*5)),0)
        gu=np.zeros_like(Q); gu[:,1:-1]=Q[:,2:]-Q[:,:-2]; gu[:,0]=gu[:,-1]=Q[:,1]-Q[:,-2]; n2=unit(np.cross(gu,np.gradient(Q,axis=0))); ax=Q-np.stack([Q[...,0],np.full(Q.shape[:2],1.335)-np.interp(t,[0,1],[0,.12])[:,None],Q[...,2]*0],-1); n2*=np.sign((n2*ax).sum()); p2=Q.reshape(-1,3); nn=n2.reshape(-1,3); w2=along(np.stack([p2[:,0],np.full(len(p2),J[7][1]),p2[:,2]*0],1),J,[B[S+k] for k in ('Shoulder','Arm','ForeArm','Hand')],.08); id2=lambda i,j:i*(K+1)+j
        q2=lambda A,C:np.array([z for i in range(0,M,A) for j in range(0,K,C) for z in ((id2(i,j),id2(i,j+C),id2(i+A,j)),(id2(i,j+C),id2(i+A,j+C),id2(i+A,j)))]); f0=q2(1,1); g=np.cross(p2[f0[:,1]]-p2[f0[:,0]],p2[f0[:,2]]-p2[f0[:,0]]); s2=(g*nn[f0].sum(1)).sum()<0; f3=lambda F:F[:,::-1] if s2 else F
        U2=np.stack([np.tile(a/(2*np.pi),M+1)*.98+.01,np.repeat(t,K+1)*.20+.735],1); I=[f3(q2(1,1)),f3(q2(2,2)),f3(q2(4,5))]; b.add(p2,nn,U2,w2,I); inn=[F[:,::-1] for F in I[:2]]; b.add(p2-nn*.004,-nn,np.stack([U2[:,0]*.2+.01,np.full(len(U2),.985)],1),w2,[inn[0],inn[1],inn[1][:0]])
        for k in range(4):                                                    # fingers like peeled twigs
            z=(k-1.5)*.030; T=np.linspace(0,1,7); pa=np.stack([sd*(.66+(.30-.025*abs(k-1.5))*T),1.315-.035*T-.05*T**2+.02*np.sin(T*6),z*(1+.9*T)],1); P3,N3,U3,q3=tube(pa,.0125*(1-T)**.6+.0025,5); I=[fixwind(P3,N3,q3(1,1)),fixwind(P3,N3,q3(2,1)),fixwind(P3,N3,q3(3,5))[:0]]; b.add(P3,N3,np.stack([U3[:,0]*.2+.75,np.full(len(U3),.985)],1),along(P3,J,[B[S+k] for k in ('Hand','Fingers','Tips')],.03),I)
    D,U,F=octa(4); d=unit(D)
    for s_ in (1,-1): P4=d*np.array([.017,.024,.012])+np.array([s_*.034,1.555,.055]); b.add(P4,d,np.zeros((len(P4),2)),one(len(P4),'Head'),[F[1],F[2],F[4]],K=np.array([.9,2.6,3.9]))
    # skin: cloth like old paper in moonlight, darker in the folds and towards the hem; a dark hollow in the hood; a row of worn marks round the hem
    vt=np.clip((y-.005)/.70,0,1); tt=np.clip((x-.01)/.98,0,1)*2*np.pi; fd=(np.sin(tt*9+vt*2.2+1.3*np.sin(tt*2))*.55+np.sin(tt*17-vt*3+2)*.25)*st(.33,.6,vt); C3=np.stack([np.cos(tt)*4,np.sin(tt)*4,vt*7],-1); f=no.fbm(C3,5); wv=no.fbm(np.stack([x*180,y*180,x*0],-1),2); streak=no.fbm(np.stack([np.cos(tt)*16,np.sin(tt)*16,vt*2.2],-1),4)
    cloth=mix(np.array([.30,.35,.42]),np.array([.70,.73,.72]),np.clip(.52+.30*fd+.55*(f-.5)+.45*(streak-.5),0,1)[...,None])*(.86+.28*wv)[...,None]; cloth=mix(cloth,np.array([.10,.13,.20])*(.6+.8*streak)[...,None],(st(.55,1.02,vt)*.85)[...,None]); stain=st(.60,.72,no.fbm(C3*1.7+40,4)); cloth=cloth*(1-.35*stain)[...,None]
    dark=np.exp(-((tt-np.pi)/.60)**4)*st(.062,.092,vt)*st(.310,.262,vt); cloth=mix(cloth,np.array([.012,.016,.028]),np.clip(dark*1.15,0,1)[...,None]); rim=np.clip(np.exp(-((tt-np.pi)/.82)**6)*st(.045,.06,vt)*st(.345,.32,vt)-dark*1.4,0,1); cloth=cloth*(1+.30*rim)[...,None]
    cell=(tt/(2*np.pi)*30); cx=(cell%1)-.5; cy=(vt-.80)/.040; kx=np.floor(cell); r1=np.abs(np.hypot(cx*1.5,cy*.8)-.42)<.075; r2=(np.abs(cx)<.055)&(np.abs(cy)<.95)&(kx%2==0); r3=(np.abs(cy+.2)<.13)&(np.abs(cx)<.36)&(kx%3==0); mk=(r1|r2|r3)&(np.abs(cy)<1)&(np.abs(cx)<.46); cloth=np.where(mk[...,None],mix(cloth,np.array([.42,.62,.74]),.40*st(.35,.6,f)[...,None]),cloth)
    sl=(y>.725)&(y<.955); t2=np.clip((y-.735)/.20,0,1); cloth2=mix(np.array([.30,.35,.42]),np.array([.66,.69,.69]),np.clip(.55+.5*(streak-.5)+.4*(f-.5)-.30*t2+.18*np.sin(x*40+t2*4),0,1)[...,None])*(.86+.28*wv)[...,None]; cloth2=cloth2*(1-.45*st(.8,1,t2))[...,None]
    img=np.where(sl[...,None],cloth2,cloth); img=np.where((y>.965)[...,None],np.where((x<.5)[...,None],np.array([.055,.07,.11]),np.array([.52,.50,.42])),img); b.write('wraith',J,img,q=86,note='a hollow robe, a cold light in the hood')
if __name__=='__main__':
    for n in sys.argv[1:] or ('golem','briar','wraith'): globals()[n]()
