# the sound of the studio intro, made as one piece from end to end so nothing changes at a cut:
# a steady bed of wind and a low note, one blow on the bell, then the game's own music, unbroken.
import subprocess,numpy as np
from scipy.signal import butter,sosfilt,sosfiltfilt,fftconvolve
from scipy.ndimage import gaussian_filter1d
SR=48000; T=21.25; N=int(SR*T); HIT=5.86; LAND=7.30   # LAND: the music's first full note, half a second ahead of the valley
def load(f,ss=0,t=None):
    r=subprocess.run(['ffmpeg','-v','error','-ss',str(ss)]+(['-t',str(t)] if t else [])+['-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(r,'f4').reshape(-1,2).astype('f8').copy()
rng=np.random.default_rng(3); tt=np.arange(N)/SR; mix=np.zeros((N,2)); rev=np.zeros((N,2))
env=lambda *p:np.interp(tt,[a for a,_ in p],[b for _,b in p])
soft=lambda e,s=.12:gaussian_filter1d(e[::480],s*100).repeat(480)[:N]
bp=lambda x,lo,hi:sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),x,axis=0)
def put(x,at,g,fi,fo,send=0):
    n=len(x); e=np.ones(n); a,b=max(1,int(fi*SR)),max(1,int(fo*SR)); e[:a]*=np.sin(np.linspace(0,np.pi/2,a))**2; e[-b:]*=np.cos(np.linspace(0,np.pi/2,b))**2
    i=int(at*SR); m=min(n,N-i); y=x[:m]*e[:m,None]*g; mix[i:i+m]+=y; rev[i:i+m]+=y*send
# the bed
def bed(lo,hi): 
    x=bp(rng.standard_normal((N,2)),lo,hi); return x/x.std()
gust=1+.16*np.sin(tt*.9+.4)+.1*np.sin(tt*2.1)
lvl=soft(env((0,0),(1.2,1),(5.8,1.05),(7,1.1),(9.5,1.25),(12,1),(15,.7),(19.5,.6),(21,0)),.35)*gust
mix+=(bed(70,360)*.026+bed(360,1600)*.013+bed(1600,6000)*.0035)*lvl[:,None]
# a low B flat, the note of the bell and of the song, holding the shots together
for f,a in ((58.27,.6),(116.54,.34),(174.8,.12),(233.1,.05)):
    for c,d in ((0,-.11),(1,.13)): mix[:,c]+=.05*a*np.sin(2*np.pi*(f+d)*tt+c)*soft(env((0,0),(2.5,.7),(5.7,1.5),(7,1.2),(9,.55),(18,.45),(20.8,0)),.3)
# the bell
t=np.arange(int(SR*14))/SR; bell=np.zeros((len(t),2))
for f,a,d in ((58.27,.8,6.5),(116.54,1,5.2),(138.6,.16,2.2),(174.6,.46,3.2),(233.1,.36,2.5),(293.7,.2,1.7),(349.2,.16,1.3),(466,.12,.8),(698,.08,.5),(932,.05,.3)):
    for c,p in ((0,0),(1,1.1)): bell[:,c]+=a*np.exp(-t/d)*(.74*np.sin(2*np.pi*f*t+p)+.26*np.sin(2*np.pi*(f+.4+.1*c)*t))
bell+=bp(rng.standard_normal((len(t),2))*np.exp(-t/.035)[:,None],70,900)*2.2; bell/=abs(bell).max()
put(bell,HIT,.60,.002,3,.4)
put(load('B.mp4',2.835,1.6),HIT,.9,.002,1.45,.35)          # the real blow from the clip, melting into the tail
s=np.sin(2*np.pi*(34*t+.81*(1-np.exp(-t/.09))))*np.exp(-t/.7); put(np.stack([s,s],1)[:SR*4],HIT,.36,.003,1)
# the game's music, from its first breath, played straight through
S0=3.555; a=HIT+.35; m=load('/mnt/user-data/uploads/The_mountains_of_Japan.wav',S0-(LAND-a),T-a); put(m,a,.80,.5,.05,.16)
k=soft(env((0,1),(19.62,1),(20.14,0),(22,0)),.12); i=int(a*SR); 
music=np.zeros((N,2)); music[i:i+len(m)]=m[:N-i]*.8; mix-=music*(1-k)[:,None]*np.clip((tt-19)*10,0,1)[:,None]   # let its phrase end, not the next one begin
put(bell,16.22,.13,.01,3,.5)                               # far off, under the name
L=int(SR*3.4); q=np.arange(L)/SR; ir=bp(rng.standard_normal((L,2)),110,4200)*np.exp(-q/.8)[:,None]; ir/=np.sqrt((ir**2).sum(0))
rev*=np.where(tt>19.62,np.maximum(k,.0),1)[:,None]
mix+=np.stack([fftconvolve(rev[:,c],ir[:,c])[:N] for c in (0,1)],1)*.8
mix*=np.clip((T-.05-tt)/.7,0,1)[:,None]
mix=np.tanh(mix*1.1)/1.05; mix.astype('f4').tofile('mix.f32')
for j in range(0,int(T*2)): print(f'{j/2}:{20*np.log10(np.sqrt((mix[j*SR//2:(j+1)*SR//2]**2).mean())+1e-9):.0f}',end=' ')
