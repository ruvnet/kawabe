# Eight Higgsfield sprays on a flat colour -> tex/leaves.webp (colour, bled past the edge) and tex/leafmask.webp (a signed distance to the edge, 0.5 on it).
# A distance, not a cut-out: it can be sampled small and still give a clean edge, and each smaller copy is re-levelled so that a tree does not go bald with distance (js/flora.js).
import cv2, numpy as np
src='/home/claude/dl/leaf/'; S=512; C=np.zeros((S*2,S*4,3),'u1'); M=np.zeros((S*2,S*4),'u1'); names='blossom leaf maple pine cedar willow bamboo fern'.split()
for i,n in enumerate(names):
    im=cv2.imread(src+f'l{i}.png'); im=cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA); f=im.astype('f4'); b,g,r=f[...,0],f[...,1],f[...,2]
    key=(b-np.maximum(r,g)) if i<3 else (np.minimum(r,b)-g)                          # how much of the backdrop's own colour a pixel has
    full=np.median(np.concatenate([key[:12].ravel(),key[-12:].ravel()])) if n!='willow' else np.percentile(key,95); a=np.clip(1-(key-full*.12)/(full*.55),0,1)
    hard=(a>.5).astype('u1'); hard=cv2.morphologyEx(hard,cv2.MORPH_OPEN,np.ones((2,2),'u1')); solid=(cv2.erode(hard,np.ones((3,3),'u1'))>0)
    spill=f.copy()                                                                    # take the backdrop's cast out of the edges
    if i<3: spill[...,0]=np.minimum(b,np.maximum(r,g)*1.02)
    else: spill[...,0]=np.minimum(b,g*.82); spill[...,2]=np.minimum(r,g*1.2)
    inp=cv2.distanceTransformWithLabels((~solid).astype('u1'),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); lab=inp[1]; ys,xs=np.nonzero(solid); look=np.zeros(lab.max()+1,'i4'); look[lab[solid]]=np.arange(len(ys)); near=look[lab]; col=spill[ys[near],xs[near]]      # every empty pixel takes the colour of the nearest leaf
    d=cv2.distanceTransform(hard,cv2.DIST_L2,5)-cv2.distanceTransform(1-hard,cv2.DIST_L2,5); sd=np.clip(.5+d/40.,0,1)
    x,y=i%4*S,i//4*S; C[y:y+S,x:x+S]=cv2.resize(np.clip(col,0,255).astype('u1'),(S,S),interpolation=cv2.INTER_AREA); M[y:y+S,x:x+S]=(cv2.resize(sd.astype('f4'),(S,S),interpolation=cv2.INTER_AREA)*255).round(); print(n,'covers',round(float(hard.mean()),3))
cv2.imwrite('/home/claude/game/tex/leaves.webp',C,[cv2.IMWRITE_WEBP_QUALITY,82]); cv2.imwrite('/home/claude/game/tex/leafmask.webp',M,[cv2.IMWRITE_WEBP_QUALITY,80])
m=cv2.imread('/home/claude/game/tex/leafmask.webp',0); show=C.copy(); show[m<128]=(150,120,90); cv2.imwrite('/tmp/leaves.png',cv2.resize(show,(1600,800),interpolation=cv2.INTER_AREA))
import os; print({f:os.path.getsize('/home/claude/game/tex/'+f) for f in ('leaves.webp','leafmask.webp')})
