# scene two, picture: the castle, the surf, the pearl.  Starts on the frame after scene one ends; one encoded file.   scene.py [frame ...]
import subprocess,numpy as np,cv2,sys,os
W,H,F=2520,1080,24; cv2.setNumThreads(2)
OPEN=1                                              # 1: the light runs straight on into scene three; 0: it sinks to an ember and the film ends here
A,B,C=126,90,144+(36 if OPEN else 72)                                  # frames: a beat of the day track is 18, a bar 72. Castle 7 beats, surf 5, the dive 8 to the pearl and 4 for its light
LATE=0; TOUCH=131                                    # the dive's own frame where his fingers reach the pearl
FLASH=144                                            # ... which falls on the bar
def rd(f):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    return np.frombuffer(r,'u1').reshape(-1,946,2206,3)
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); gx,gy=np.meshgrid(np.arange(2206,dtype='f4'),np.arange(946,dtype='f4')); FL={}
def between(V,s):                                    # a frame that was never shot: both neighbours moved along the flow
    a=min(int(s),len(V)-1); f=s-a
    if f<.02 or a+1>=len(V): return V[a]
    if a not in FL: g=[cv2.cvtColor(v,cv2.COLOR_RGB2GRAY) for v in (V[a],V[a+1])]; FL.clear(); FL[a]=(dis.calc(g[0],g[1],None),dis.calc(g[1],g[0],None))
    p,q=FL[a]; m=lambda v,fl,k:cv2.remap(v,gx+fl[...,0]*k,gy+fl[...,1]*k,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype('f4')
    return m(V[a],p,-f)*(1-f)+m(V[a+1],q,-(1-f))*f
up=lambda i:cv2.resize(i.astype('f4')/255,(W,H),interpolation=cv2.INTER_LANCZOS4).clip(0,1)
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(float(np.clip((v-a)/(b-a),0,1)))
RR=np.hypot((np.arange(W)[None,:]-W*.52)/(W*.5),(np.arange(H)[:,None]-H*.55)/(W*.5)).astype('f4')
def frame(V,i):
    if i<A: return up(between(V[1],i*(len(V[1])-1)/(A-1)))
    i-=A
    if i<B: 
        im=up(V[2][min(i+len(V[2])-B,len(V[2])-1)]); k=ss(B-9,B+3,i)
        if k>0: im=1-(1-im)*(1-up(V[3][0])*k)            # the spray turns to bubbles
        return im
    i-=B; im=up(between(V[3],i*TOUCH/FLASH if i<FLASH else TOUCH+i-FLASH)); k=ss(9,-3,i)
    if k>0: im=1-(1-im)*(1-up(V[2][-1])*k*.8)
    g=ss(FLASH-2,FLASH+(20 if OPEN else 26),i); im=im*(1-g)+np.array([1,.955,.86])*g*(.93+.07*ss(FLASH,FLASH+10,i))      # the light goes on opening past the last of the clip
    q=ss(C-44,C-6,i)                                     # and sinks back to an ember, from the edges in, gold before red before dark
    if q>0 and not OPEN: im=im*(np.array([1-q,(1-q)**1.9,(1-q)**3.0])*np.exp(-(RR/(1.9*(1-q)**1.5+.05))**2*q*2)[...,None])
    return im
if __name__=='__main__':
    only=[int(a) for a in sys.argv[1:]]; V={k:rd(f'd{k}.mp4') for k in (1,2,3)}; print({k:len(v) for k,v in V.items()}); rng=np.random.default_rng(4)
    if only:
        for i in only: cv2.imwrite(f'chk{i}.jpg',(frame(V,i)[...,::-1]*255).clip(0,255).astype('u1'))
        sys.exit()
    out=subprocess.Popen('ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 2520x1080 -r 24 -i - -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -r 24 -g 48 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -video_track_timescale 24000 s2.tmp.mp4'.split(),stdin=subprocess.PIPE)
    for i in range(A+B+C):
        im=frame(V,i); g=cv2.resize(rng.standard_normal((H//2,W//2)).astype('f4'),(W,H))*1.1/255
        out.stdin.write(((im+g[...,None]*(im.max()>.01)).clip(0,1)*255+.5).astype('u1').tobytes())
    out.stdin.close(); assert out.wait()==0; os.rename('s2.tmp.mp4','s2.mp4')
