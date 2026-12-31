# the last shot: the ring gathers, time slows, the name comes up, the camera sinks a little
import subprocess,numpy as np,cv2,os,sys
W,H,F=2520,1080,24; SECS=8.4; T0=3.3
w0,h0=2206,946
r=subprocess.run(['ffmpeg','-v','error','-i','D.mp4','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
V=np.frombuffer(r,'u1').reshape(-1,h0,w0,3); n=len(V)
def src(t):       # true speed to 3.4 s, then easing down so that the six seconds last the shot
    k=3.4; 
    if t<k: s=t
    else:
        u=(t-k)/(SECS-k); m=(n-1)/F-k; v=(SECS-k)/m   # starts at speed 1, ends slow
        a=v; s=k+m*(u*a+(1-a)*(1-(1-u)**2) if False else 1-(1-u)**(v))
    return min(s*F,n-1)
cv2.setNumThreads(2); rng=np.random.default_rng(1); only=[int(x) for x in sys.argv[1:]]
out=None if only else subprocess.Popen('ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 2520x1080 -r 24 -i - -c:v libx264 -preset medium -crf 8 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 D2.tmp.mp4'.split(),stdin=subprocess.PIPE)
for i in (only or range(int(SECS*F))):
    t=i/F; s=src(t); a=int(s); f=s-a; im=V[a].astype('f4')
    if f>1e-3 and a+1<n: im=im*(1-f)+V[a+1]*f
    im=cv2.resize(im,(W,H),interpolation=cv2.INTER_CUBIC)/255
    p=f'tt/{int((t-T0)*F):04d}.png'
    if t>=T0 and os.path.exists(p):
        q=cv2.imread(p,cv2.IMREAD_UNCHANGED).astype('f4')/255; A=q[...,3:]; im=im*(1-A)+q[...,2::-1]*A
    z=1+.035*max(0,(t-2)/(SECS-2))**1.3; M=np.array([[z,0,W/2*(1-z)],[0,z,H*.487*(1-z)]],'f4')
    im=cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    im=im*float(np.clip((SECS-.12-t)/1.15,0,1))**1.3
    g=cv2.resize(rng.standard_normal((H//2,W//2)).astype('f4'),(W,H))*1.4/255
    b=(np.clip(im+g[...,None]*(im.max()>0),0,1)*255+.5).astype('u1')
    if only: cv2.imwrite(f'chk{i}.jpg',b[...,::-1])
    else: out.stdin.write(b.tobytes())
if out: out.stdin.close(); assert out.wait()==0; os.rename('D2.tmp.mp4','D2.mp4')
