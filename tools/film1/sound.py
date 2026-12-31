# the film's sound: the studio intro as it is, and scene one laid on the same bed, with the song taken up where the intro left it
import subprocess,numpy as np,os
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.ndimage import gaussian_filter1d
SR=48000; S=21.25; END=22.6; T=S+END; N=int(SR*T); LEAP=S+13.5; HIT=LEAP+float(os.environ.get('CRACK','.47'))
def load(f,ss=0,t=None):
    r=subprocess.run(['ffmpeg','-v','error','-ss',str(ss)]+(['-t',str(t)] if t else [])+['-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(r,'f4').reshape(-1,2).astype('f8').copy()
rng=np.random.default_rng(5); tt=np.arange(N)/SR; mix=np.zeros((N,2)); rev=np.zeros((N,2))
env=lambda *p:np.interp(tt,[a for a,_ in p],[b for _,b in p]); soft=lambda e,s=.12:gaussian_filter1d(e[::480],s*100).repeat(480)[:N]
fl=lambda x,k,f:sosfilt(butter(2,f,k,fs=SR,output='sos'),x,axis=0)
def put(x,at,g,fi,fo,send=0):
    n=len(x); e=np.ones(n); a,b=max(1,int(fi*SR)),max(1,int(fo*SR)); e[:a]*=np.sin(np.linspace(0,np.pi/2,a))**2; e[-b:]*=np.cos(np.linspace(0,np.pi/2,b))**2
    i=int(at*SR); m=min(n,N-i); y=x[:m]*e[:m,None]*g; mix[i:i+m]+=y; rev[i:i+m]+=y*send
def bed(lo,hi): x=fl(rng.standard_normal((N,2)),'band',[lo,hi]); return x/x.std()
gust=1+.16*np.sin(tt*.9+.4)+.1*np.sin(tt*2.1)
lvl=soft(env((0,0),(20.2,0),(21.6,.9),(S+9,1),(S+12.5,1.35),(HIT,1.5),(HIT+.6,2.6),(HIT+3.6,2.3),(HIT+5,1.2),(S+20,.9),(T-.2,0)),.3)*gust
mix+=(bed(70,360)*.026+bed(360,1600)*.013+bed(1600,6000)*.0035)*lvl[:,None]
air=soft(env((0,0),(HIT-.05,0),(HIT+.5,1),(HIT+3.3,.8),(HIT+4.6,.25),(T-1,.1),(T,0)),.18); mix+=bed(500,3000)*.016*air[:,None]          # the rush past him
for f,a in ((58.27,.6),(116.54,.34),(174.8,.12)):                                                                                       # the same low note as the intro
    for c,d in ((0,-.11),(1,.13)): mix[:,c]+=.05*a*np.sin(2*np.pi*(f+d)*tt+c)*soft(env((0,0),(20.4,0),(22.5,1.1),(S+5,.9),(S+8,.4),(S+12,.5),(HIT,.9),(HIT+2,.3),(T-1,.2),(T,0)),.3)
# what is heard of the place itself, kept low and even so that no cut can be heard
put(fl(load('c1.mp4',1.2),'high',180),S+1.2,1.15,.4,1.2,.25)     # ice
put(fl(load('c2.mp4',.6,2.2),'high',300),S+4.55+.5,.8,.4,.6,.2) # her breath and the flame
put(fl(load('c3.mp4',1.5,1.6),'high',300),S+9.5+1.5,.38,.3,.5,.3) # the ring of the staff
if os.path.exists('c4.mp4'): put(fl(load('c4.mp4',0,2.2),'high',90),LEAP,.60,.01,1.4,.25)
t=np.arange(int(SR*3))/SR; th=np.sin(2*np.pi*(42*t+1.2*(1-np.exp(-t/.06))))*np.exp(-t/.45); put(np.stack([th,th],1),HIT,.30,.003,1,.2)
# the song goes on from the bar where the intro let it go; it draws breath as he does, and opens with the wing
a0=S+4.2; so=25.79-(HIT-a0); put(load('/mnt/user-data/uploads/The_mountains_of_Japan.wav',so,T-a0),a0,.80,.6,.05,.12)
L=int(SR*3.4); q=np.arange(L)/SR; ir=fl(rng.standard_normal((L,2)),'band',[110,4200])*np.exp(-q/.8)[:,None]; ir/=np.sqrt((ir**2).sum(0))
mix+=np.stack([fftconvolve(rev[:,c],ir[:,c])[:N] for c in (0,1)],1)*.8
mix*=(np.clip((T-.05-tt)/1.5,0,1)**1.2)[:,None]; mix=np.tanh(mix*1.1)/1.05
one=np.fromfile('../ident/mix.f32','f4').reshape(-1,2); mix[:len(one)]+=one[:N]
mix.astype('f4').tofile('mix.f32'); print('song from',round(so,2),'peak',abs(mix).max())
for j in range(38,int(T*2)): print(f'{j/2}:{20*np.log10(np.sqrt((mix[j*SR//2:(j+1)*SR//2]**2).mean())+1e-9):.0f}',end=' ')
