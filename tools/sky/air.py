# our own small model of the air, to choose numbers by eye and to work out, once, the light that has bounced more than once
import numpy as np
from PIL import Image
RE,RA=6360.,6430.; BR=np.array([.0058,.0135,.0331]); BO=np.array([.00065,.00188,.000085])
def dens(h): return np.stack([np.exp(-h/8),np.exp(-h/1.2),np.maximum(0,1-abs(h-25)/15)],-1)
def ln(v): return np.sqrt((v*v).sum(-1))
def toTop(p,d,R=RA): b=(p*d).sum(-1); return -b+np.sqrt(np.maximum(b*b-(p*p).sum(-1)+R*R,0))
def blocked(p,d):
    b=(p*d).sum(-1); c=ln(p+d*np.maximum(-b,0)[...,None]); t=np.clip((c-(RE-9))/15,0,1); return np.where(b<0,t*t*(3-2*t),1.)
def depth(p,d,n=8):
    L=toTop(p,d)/n; s=0
    for i in range(n): s=s+dens(np.maximum(ln(p+d*((i+.5)*L)[...,None])-RE,0))*L[...,None]
    return s
def trans(od,haze): return np.exp(-(BR*od[...,:1]+haze*1.1*od[...,1:2]+BO*od[...,2:3]))
def ms(haze,els,hs,nd=128,steps=30,alb=.25):
    k=np.arange(nd)+.5; y=1-2*k/nd; a=k*np.pi*(1+5**.5); D=np.stack([np.sqrt(1-y*y)*np.cos(a),y,np.sqrt(1-y*y)*np.sin(a)],-1); out=np.zeros((len(hs),len(els),3))
    for i,h in enumerate(hs):
        for j,e in enumerate(els):
            l=np.array([np.cos(e),np.sin(e),0]); p0=np.array([0,RE+h,0.]); P=np.broadcast_to(p0,D.shape); b=(P*D).sum(-1); disc=b*b-(P*P).sum(-1)+RE*RE; hit=(b<0)&(disc>0); L=np.where(hit,-b-np.sqrt(np.maximum(disc,0)),toTop(P,D))
            L2=np.zeros((nd,3)); F=np.zeros((nd,3)); T=np.ones((nd,3))
            for s in range(steps):
                t=(s+.5)/steps*L; dt=L/steps; p=P+D*t[:,None]; r=dens(np.maximum(ln(p)-RE,0)); sc=BR*r[:,:1]+haze*r[:,1:2]; ext=BR*r[:,:1]+haze*1.1*r[:,1:2]+BO*r[:,2:3]
                S=trans(depth(p,np.broadcast_to(l,p.shape)),haze)*blocked(p,np.broadcast_to(l,p.shape))[:,None]; st=np.exp(-ext*dt[:,None]); g=(1-st)/np.maximum(ext,1e-9)*T
                L2+=g*sc*S/(4*np.pi); F+=g*sc; T*=st
            q=P+D*L[:,None]; up=q/ln(q)[:,None]; S=trans(depth(q,np.broadcast_to(l,q.shape)),haze)*blocked(q,np.broadcast_to(l,q.shape))[:,None]; L2+=np.where(hit[:,None],T*S*np.maximum((up*l).sum(-1),0)[:,None]*alb/np.pi,0)
            out[i,j]=L2.mean(0)/(1-F.mean(0))
    return out
ELS=np.sin(np.radians([-14,-10,-7,-4.5,-2,0,2.5,6,12,22,38,60])); HS=[0.3,3.,9.,22.]
def interp(tab,h,ly):
    x=np.interp(ly,ELS,np.arange(len(ELS))); i=np.minimum(x.astype(int),len(ELS)-2); fx=(x-i)[...,None]; y=np.interp(h,HS,np.arange(len(HS))); j=np.minimum(y.astype(int),len(HS)-2); fy=(y-j)[...,None]
    return (tab[j,i]*(1-fx)+tab[j,i+1]*fx)*(1-fy)+(tab[j+1,i]*(1-fx)+tab[j+1,i+1]*fx)*fy
def table(e,haze,tab,W=192,H=96,n=20,G=.78):
    x=((np.arange(W)+.5)/W-.5)*2*np.pi; ev=(np.arange(H)+.5)/H; el=np.maximum(ev*ev*np.pi/2,.004); X,E=np.meshgrid(x,el); d=np.stack([np.cos(E)*np.cos(X),np.sin(E),np.cos(E)*np.sin(X)],-1); l=np.array([np.cos(e),np.sin(e),0]); LL=np.broadcast_to(l,d.shape)
    p0=np.array([0,RE+.35,0]); L=toTop(np.broadcast_to(p0,d.shape),d); mu=(d*l).sum(-1); pR=.0597*(1+mu*mu); pM=.1194*(1-G*G)*(1+mu*mu)/((2+G*G)*(1+G*G-2*G*mu)**1.5)
    od=0; C=np.zeros(d.shape); t0=0
    for i in range(1,n+1):
        t1=L*(i/n)**2.2; dt=t1-t0; p=p0+d*(t0+dt*.5)[...,None]; t0=t1; h=ln(p)-RE; r=dens(h)*dt[...,None]; od=od+r*.5; A=trans(od,haze); S=trans(depth(p,LL),haze)*blocked(p,LL)[...,None]
        up=p/ln(p)[...,None]; ly=(up*l).sum(-1); M=interp(tab,h,ly)
        C+=A*(S*(BR*(r[...,:1]*pR[...,None])+haze*r[...,1:2]*pM[...,None])+M*(BR*r[...,:1]+haze*r[...,1:2])); od=od+r*.5
    return C
if __name__=='__main__':
    import sys
    haze=.0075; els=np.arcsin(ELS); tab=ms(haze,els,HS); np.save('ms.npy',tab); print(np.round(tab,5).tolist())
