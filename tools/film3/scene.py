# scene three, picture: the house goes up, lantern night, the old man's ginger.  Opens out of the pearl's light; one encoded file.   scene.py [frame ...]
import subprocess,numpy as np,cv2,sys,os
sys.path.insert(0,'..'); from paint import drawn,PAINT
W,H,F=2520,1080,24; cv2.setNumThreads(2)
OPEN=0                                              # 1: runs on into the next scene; 0: fades out here
A,B,C=107,107,107                                   # eight beats of the song each: the house, the dance, the sparks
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
WHITE=np.array([1,.955,.86],'f4')
def frame(V,i):
    if i<A:
        im=drawn(up(V[1][min(i+6,len(V[1])-1)]),PAINT); k=1-ss(0,26,i); return 1-(1-im)*(1-WHITE*k) if k>0 else im
    i-=A
    if i<B: return drawn(up(V[2][min(i+len(V[2])-B,len(V[2])-1)]),PAINT)        # the village is painted lightly all through, because its last shot is a painting
    i-=B; im=up(between(V[3],i if i<60 else 60+(i-60)*(len(V[3])-61)/(C-61))); return im if OPEN else im*(1-ss(C-30,C-3,i))
if __name__=='__main__':
    only=[int(a) for a in sys.argv[1:]]; V={k:rd(f'e{k}.mp4') for k in (1,2,3)}; print({k:len(v) for k,v in V.items()}); rng=np.random.default_rng(6)
    if only:
        for i in only: cv2.imwrite(f'chk{i}.jpg',(frame(V,i)[...,::-1]*255).clip(0,255).astype('u1'))
        sys.exit()
    out=subprocess.Popen('ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 2520x1080 -r 24 -i - -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -r 24 -g 48 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -video_track_timescale 24000 s3.tmp.mp4'.split(),stdin=subprocess.PIPE)
    for i in range(A+B+C):
        im=frame(V,i); g=cv2.resize(rng.standard_normal((H//2,W//2)).astype('f4'),(W,H))*1.1/255
        out.stdin.write(((im+g[...,None]*(im.max()>.01)).clip(0,1)*255+.5).astype('u1').tobytes())
    out.stdin.close(); assert out.wait()==0; os.rename('s3.tmp.mp4','s3.mp4')
