# scene three, picture: the house goes up, lantern night, the old man's ginger.  Opens out of the pearl's light; one encoded file.   scene.py [frame ...]
import subprocess,numpy as np,cv2,sys,os
W,H,F=2520,1080,24; cv2.setNumThreads(2)
OPEN=0                                              # 1: runs on into the next scene; 0: fades out here
A,B,C=108,108,96                                    # the house, six beats of the day track; the dance; the sparks
def rd(f):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    return np.frombuffer(r,'u1').reshape(-1,946,2206,3)
up=lambda i:cv2.resize(i.astype('f4')/255,(W,H),interpolation=cv2.INTER_LANCZOS4).clip(0,1)
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(float(np.clip((v-a)/(b-a),0,1)))
WHITE=np.array([1,.955,.86],'f4')
def frame(V,i):
    if i<A:
        im=up(V[1][min(i+6,len(V[1])-1)]); k=1-ss(0,26,i); return 1-(1-im)*(1-WHITE*k) if k>0 else im
    i-=A
    if i<B: return up(V[2][min(i+len(V[2])-B,len(V[2])-1)])
    i-=B; im=up(V[3][min(i,len(V[3])-1)]); return im if OPEN else im*(1-ss(C-30,C-3,i))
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
