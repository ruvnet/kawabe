# scene one, picture: four shots, two captions, one encoded file.   scene.py [frame ...] draws only those frames
import subprocess,numpy as np,cv2,sys,os
from cap import make,lay,W,H
F=24; cv2.setNumThreads(2)
def rd(f):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    return np.frombuffer(r,'u1').reshape(-1,946,2206,3)
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); gx,gy=np.meshgrid(np.arange(2206,dtype='f4'),np.arange(946,dtype='f4')); FL={}
def between(V,s):                  # a frame that was never shot: both neighbours moved along the flow to the moment asked for
    a=min(int(s),len(V)-1); f=s-a
    if f<.02 or a+1>=len(V): return V[a].astype('f4')/255
    if a not in FL:
        g=[cv2.cvtColor(v,cv2.COLOR_RGB2GRAY) for v in (V[a],V[a+1])]; FL.clear(); FL[a]=(dis.calc(g[0],g[1],None),dis.calc(g[1],g[0],None))
    p,q=FL[a]; m=lambda v,fl,k:cv2.remap(v,gx+fl[...,0]*k,gy+fl[...,1]*k,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype('f4')
    return (m(V[a],p,-f)*(1-f)+m(V[a+1],q,-(1-f))*f)/255
def ink(im):                       # the same picture as a drawing: flat tones, brush grain and ink lines, to lead into Old Toki's drawn shot and out of it
    a=cv2.resize(im,(1260,540),interpolation=cv2.INTER_AREA); b=a.copy()
    for _ in range(5): b=cv2.bilateralFilter(b,9,.09,7)
    y=b@np.array([.3,.6,.1],'f4'); n=9; q=np.floor(y*n)+np.clip((y*n%1-.5)*5+.5,0,1); b=np.clip(b*(q/n/np.maximum(y,.02))[...,None],0,1); m=b.mean(-1,keepdims=True); b=np.clip(m+(b-m)*1.28,0,1)*1.05+.012
    g=cv2.cvtColor(im,cv2.COLOR_RGB2GRAY)**.6; d=cv2.GaussianBlur(g,(0,0),1.7)-.985*cv2.GaussianBlur(g,(0,0),3.4); line=np.clip(1+np.tanh((d+LIGHT)*95),0,1)
    b=cv2.resize(b,(W,H),interpolation=cv2.INTER_CUBIC); return np.clip(b*(.12+.88*line)[...,None]*(1+GRAIN),0,1).astype('f4')
LIGHT=.012; PAINT=.55              # how strong an edge must be to get a line; how much paint lies over the winter shots, so that Barb's painted one sits among its own kind
_r=np.random.default_rng(9); GRAIN=cv2.resize(_r.standard_normal((H//3,W//9)).astype('f4'),(W,H),interpolation=cv2.INTER_CUBIC)[...,None]*.035
def drawn(im,k): return im if k<=0 else im*(1-k)+ink(im)*k
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(float(np.clip((v-a)/(b-a),0,1)))
up=lambda i:cv2.resize(i,(W,H),interpolation=cv2.INTER_LANCZOS4).clip(0,1)
C1=make('四十年前、歳の鐘は黙した。','Forty winters ago, the Year Bell fell silent.',150,860); C3=make('谷は今、風に乗る旅人を待つ。','Now the valley waits for a stranger on the wind.',150,330)
T2,T3,T4,END=4.55,9.5,13.5,23.2
OPEN=551                           # frames, when the film runs straight on into scene two (0: fade out here)
K=4.16                             # the flight keeps its own speed to here, then time slowly lengthens as he glides
def fly(t):
    if t<K: return t
    u=t-K; L=END-T4-K; v1=2*(7.0-K)/L-1; return K+u+(v1-1)*u*u/(2*L)
def frame(V,i):
    t=i/F
    if t<T3:
        im=None
        if t<T2+.5: im=lay(drawn(up(V[1][min(i,len(V[1])-1)].astype('f4')/255),PAINT),C1,t,.7,4.75)
        if t>=T2:
            b=up(V[2][min((i-int(T2*F)+3)//2*2,len(V[2])-1)].astype('f4')/255); k=np.clip((t-T2)/.5,0,1); k=k*k*(3-2*k); im=b if im is None else im*(1-k)+b*k
    elif t<T4: im=lay(drawn(up(V[3][min(i-int(T3*F),len(V[3])-1)].astype('f4')/255),PAINT*(1-ss(T4-.9,T4-.1,t))),C3,(t-T3)*1.45+.25,0,5.6)
    else: im=up(between(V[4],fly(t-T4)*F))
    im=im*float(np.clip(t/.8,0,1))*(1 if OPEN else float(np.clip((END-.1-t)/1.3,0,1))**1.2)
    return im
if __name__=='__main__':
    only=[int(a) for a in sys.argv[1:]]; V={k:rd(f'c{k}.mp4') for k in (1,2,3,4) if os.path.exists(f'c{k}.mp4')}; print({k:len(v) for k,v in V.items()}); rng=np.random.default_rng(2)
    if only:
        for i in only: cv2.imwrite(f'chk{i}.jpg',(frame(V,i)[...,::-1]*255).clip(0,255).astype('u1'))
        sys.exit()
    out=subprocess.Popen('ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 2520x1080 -r 24 -i - -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -r 24 -g 48 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -video_track_timescale 24000 s1.tmp.mp4'.split(),stdin=subprocess.PIPE)
    for i in range(OPEN or int(END*F)):
        im=frame(V,i); g=cv2.resize(rng.standard_normal((H//2,W//2)).astype('f4'),(W,H))*1.1/255
        out.stdin.write(((im+g[...,None]*(im.max()>.01)).clip(0,1)*255+.5).astype('u1').tobytes())
    out.stdin.close(); assert out.wait()==0; os.rename('s1.tmp.mp4','s1.mp4')
