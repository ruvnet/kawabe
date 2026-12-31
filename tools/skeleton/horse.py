# horse.py raw.npz tex.png: the horse. Its shape and coat come from Higgsfield (picture 32726150, model a04834eb, Tripo H3.1); here it is brought to size, thinned, given the four-legged
# skeleton of critter.py by nearness to its bones, and written in the same file format (cast/horse.js), with a place for a rider.
import sys, numpy as np
from PIL import Image
import critter as C
from critter import V, QJ, QP, Made, weights, fewer, compact, legs, mirror
S=1.36/.6926; d=np.load(sys.argv[1]); P=d['P'].copy(); P[:,1]+=.4426; P*=S; N=d['N']/np.linalg.norm(d['N'],axis=1,keepdims=True).clip(1e-9); U=d['U']; I=d['I'].astype(int)
at=lambda x,y,z:V(x,(y+.4426),z)*S
J=mirror({'root':at(0,.13,-.24),'spine':at(0,.13,-.08),'chest':at(0,.12,.08),'neck':at(.005,.16,.17),'neck2':at(.01,.27,.25),'head':at(.015,.355,.335),'jaw':at(.02,.21,.39),'earL':at(.070,.395,.35),
 'tail1':at(0,.20,-.405),'tail2':at(0,.06,-.455),'tail3':at(0,-.10,-.465),'FLa':at(.075,.01,.155),'FLb':at(.080,-.215,.115),'FLc':at(.084,-.372,.112),'HLa':at(.080,.03,-.30),'HLb':at(.084,-.195,-.372),'HLc':at(.088,-.375,-.355),
 '_f':(.045*S,.026*S,.022*S),'_h':(.060*S,.027*S,.022*S),'_toe':.055*S}); J['earR']=at(-.028,.395,.35)
r=lambda *a:[v*S for v in a]
bones=[('root',J['root']+V(0,-.02,-.12)*S,J['spine']+V(0,-.02,-.02)*S,*r(.105,.115)),('spine',J['spine']+V(0,-.03,0)*S,J['chest']+V(0,-.04,-.03)*S,*r(.120,.120)),('chest',J['chest']+V(0,-.05,.02)*S,J['neck']+V(0,-.10,0)*S,*r(.115,.090)),
 ('neck',J['neck'],J['neck2'],*r(.085,.070)),('neck2',J['neck2'],J['head']+V(0,-.03,-.04)*S,*r(.068,.058)),('head',J['head']+V(0,-.03,.01)*S,at(.025,.165,.455),*r(.055,.036)),
 ('earL',J['earL'],J['earL']+V(.012,.05,.01)*S,*r(.012,.006)),('earR',J['earR'],J['earR']+V(-.012,.05,.01)*S,*r(.012,.006)),('tail1',J['tail1'],J['tail2'],*r(.026,.036)),('tail2',J['tail2'],J['tail3'],*r(.036,.040)),('tail3',J['tail3'],at(0,-.28,-.48),*r(.036,.020))]+legs(J)
W=weights(P,J,QP,QJ,bones,.075); names=QJ
# what is strapped on does not bend with what is under it: saddle and blanket go with the back, whole; nothing of the trunk follows the legs above the belly's line; ears only above the poll
z=P[:,2]/S; y=P[:,1]/S-.4426; x=P[:,0]/S; T=np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(float)/255; h,w=T.shape[:2]; col=T[np.clip((U[:,1]*h).astype(int),0,h-1),np.clip((U[:,0]*w).astype(int),0,w-1)]
strap=(z>-.175)&(z<.09)&((y>.215)|((y>.03)&(col[:,2]>col[:,0]*1.15))); back=np.zeros(26); back[names.index('spine')]=.75; back[names.index('chest')]=.25; W[strap]=back
print('strapped',strap.sum(),'of',len(P)); assert strap.sum()>300
keep=lambda F:F
F0=fewer(P,I,11000,.02); F1=fewer(P,I,4200,.06); F2=fewer(P,I,1500,.2)
u=np.unique(F0); back2=np.full(len(P),-1); 
allv=np.unique(np.concatenate([F0.reshape(-1),F1.reshape(-1),F2.reshape(-1)])); back2[allv]=np.arange(len(allv)); M=Made(); M.add(P[allv],N[allv],U[allv],W[allv],[back2[F] for F in (F0,F1,F2)])
img=np.asarray(Image.open(sys.argv[2]).convert('RGB').resize((1024,1024),Image.LANCZOS)).astype(float)/255; img=np.clip((img-.5)*1.02+.5,0,1)
Q=np.array([J[n] for n in QJ],float); M.write('horse',Q,{'kind':'quad','par':QP,'neckdown':1.35,'lie':.42,'fold':1,'tail':'swish','run':1,'seat':[0,round(float((.225+.4426)*S),3),round(float(-.055*S),3)]},img,q=82,note='a sturdy bay with a wooden saddle')
