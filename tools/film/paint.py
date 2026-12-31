# A light coat of paint over a filmed frame: flat tones, brush grain and fine ink lines where the edges are strong.
import numpy as np,cv2
W,H=2520,1080
def ink(im):                       # the same picture as a drawing: flat tones, brush grain and ink lines, to lead into Old Toki's drawn shot and out of it
    a=cv2.resize(im,(1260,540),interpolation=cv2.INTER_AREA); b=a.copy()
    for _ in range(5): b=cv2.bilateralFilter(b,9,.09,7)
    y=b@np.array([.3,.6,.1],'f4'); n=9; q=np.floor(y*n)+np.clip((y*n%1-.5)*5+.5,0,1); b=np.clip(b*(q/n/np.maximum(y,.02))[...,None],0,1); m=b.mean(-1,keepdims=True); b=np.clip(m+(b-m)*1.28,0,1)*1.05+.012
    g=cv2.cvtColor(im,cv2.COLOR_RGB2GRAY)**.6; d=cv2.GaussianBlur(g,(0,0),1.7)-.985*cv2.GaussianBlur(g,(0,0),3.4); line=np.clip(1+np.tanh((d+LIGHT)*95),0,1)
    b=cv2.resize(b,(W,H),interpolation=cv2.INTER_CUBIC); return np.clip(b*(.12+.88*line)[...,None]*(1+GRAIN),0,1).astype('f4')
LIGHT=.012; PAINT=0                # how strong an edge must be to get a line; how much paint lies over a shot (0: none anywhere, the film is lifelike all through)
_r=np.random.default_rng(9); GRAIN=cv2.resize(_r.standard_normal((H//3,W//9)).astype('f4'),(W,H),interpolation=cv2.INTER_CUBIC)[...,None]*.035
def drawn(im,k): return im if k<=0 else im*(1-k)+ink(im)*k
