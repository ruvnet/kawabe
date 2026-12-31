# scene two, picture: the castle, the surf, the pearl.  Starts on the frame after scene one ends; one encoded file.   scene.py [frame ...]
import subprocess,numpy as np,cv2,sys,os
W,H,F=2520,1080,24; cv2.setNumThreads(2)
A,B,C=120,94,int(os.environ.get('DIVE','180'))       # frames: castle to the song's next bar (48.55 s), surf to 52.46 s, the dive and its light
LATE=11                                              # the dive begins this many frames in, so that his fingers reach the pearl on the chord
FLASH=int(os.environ.get('FLASH','120'))             # the dive's own frame where the pearl opens; the song's big chord falls there
def rd(f):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    return np.frombuffer(r,'u1').reshape(-1,946,2206,3)
up=lambda i:cv2.resize(i.astype('f4')/255,(W,H),interpolation=cv2.INTER_LANCZOS4).clip(0,1)
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(float(np.clip((v-a)/(b-a),0,1)))
RR=np.hypot((np.arange(W)[None,:]-W*.52)/(W*.5),(np.arange(H)[:,None]-H*.55)/(W*.5)).astype('f4')
def frame(V,i):
    if i<A: return up(V[1][min(i,len(V[1])-1)])
    i-=A
    if i<B: 
        im=up(V[2][min(i+len(V[2])-B,len(V[2])-1)]); k=ss(B-9,B+3,i)
        if k>0: im=1-(1-im)*(1-up(V[3][LATE-B+i if i>B-LATE else 0])*k)            # the spray turns to bubbles
        return im
    i-=B; im=up(V[3][min(i+LATE,len(V[3])-1)]); k=ss(9,-3,i)
    if k>0: im=1-(1-im)*(1-up(V[2][-1])*k*.8)
    g=ss(FLASH-2,FLASH+26,i); im=im*(1-g)+np.array([1,.955,.86])*g*(.93+.07*ss(FLASH,FLASH+10,i))      # the light goes on opening past the last of the clip
    q=ss(C-32,C-2,i)                                     # and sinks back to an ember, from the edges in, gold before red before dark
    if q>0: im=im*(np.array([1-q,(1-q)**1.9,(1-q)**3.0])*np.exp(-(RR/(1.9*(1-q)**1.5+.05))**2*q*2)[...,None])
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
