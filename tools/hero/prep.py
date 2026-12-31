import numpy as np
from PIL import Image
P=np.fromfile('pos.f32','f4').reshape(-1,3); N=np.fromfile('nrm.f32','f4').reshape(-1,3); UV=np.fromfile('uv.f32','f4').reshape(-1,2); I=np.fromfile('idx.u32','u4').reshape(-1,3)
G=np.stack([-P[:,2],P[:,1],P[:,0]],1); GN=np.stack([-N[:,2],N[:,1],N[:,0]],1)
S=1.66; G=G*S; G[:,1]-=G[:,1].min()
im=np.asarray(Image.open('tex_Color.jpeg').convert('RGB')); h,w=im.shape[:2]
C=im[np.clip((UV[:,1]%1*h).astype(int),0,h-1),np.clip((UV[:,0]%1*w).astype(int),0,w-1)]/255.
np.savez('t.npz',p=G,n=GN,uv=UV,i=I,c=C)
if __name__=='__main__':
    print(G.min(0),G.max(0))
    r,g,b=C.T; blue=(b>r*1.1); skin=(r>g*1.25)&(r>.35); straw=(r>b*1.3)&~skin
    print('blue',blue.sum(),'skin',skin.sum(),'straw',straw.sum())
    for y in np.arange(0,1.64,.06):
        m=(G[:,1]>=y)&(G[:,1]<y+.06)
        q=G[m]; L=q[(q[:,0]<0)]
        print(f'{y:.2f} n{m.sum():5d} x {q[:,0].min():.3f} {q[:,0].max():.3f} z {q[:,2].min():.3f} {q[:,2].max():.3f}  left x {L[:,0].min():.3f}..{L[:,0].max():.3f} mean {L.mean(0).round(3)} straw {straw[m].mean():.2f} skin {skin[m].mean():.2f}')
    print('arm slices')
    for x in np.arange(.10,.78,.04):
        for s in (1,-1):
            m=(G[:,0]*s>=x)&(G[:,0]*s<x+.04)&(G[:,1]>1.0)&(~straw)&(G[:,1]<1.4)
            q=G[m]
            if len(q): print(f'{s*x:+.2f} n{m.sum()} y {q[:,1].min():.3f} {q[:,1].max():.3f} mid {(q[:,1].min()+q[:,1].max())/2:.3f} z {q[:,2].min():.3f} {q[:,2].max():.3f} skin {skin[m].mean():.2f}')
