# the sound of the ident: the clips' own sound, a temple bell with a long tail, wind, and the last chord of the song
import subprocess,numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
SR=48000; T=21.3; N=int(SR*T)
def load(f,ss=0,t=None):
    r=subprocess.run(['ffmpeg','-v','error','-ss',str(ss)]+(['-t',str(t)] if t else [])+['-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(r,'f4').reshape(-1,2).astype('f8').copy()
mix=np.zeros((N,2)); rev=np.zeros((N,2)); rng=np.random.default_rng(3)
def put(x,at,g=1,fi=.02,fo=.05,send=0):
    n=len(x); e=np.ones(n); a,b=max(1,int(fi*SR)),max(1,int(fo*SR)); e[:a]*=np.sin(np.linspace(0,np.pi/2,a))**2; e[-b:]*=np.cos(np.linspace(0,np.pi/2,b))**2
    i=int(at*SR); m=min(n,N-i); y=x[:m]*e[:m,None]*g; mix[i:i+m]+=y; rev[i:i+m]+=y*send
bp=lambda x,lo,hi:sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),x,axis=0)
hp=lambda x,f:sosfilt(butter(4,f,'high',fs=SR,output='sos'),x,axis=0)
HIT=5.86
put(load('A.mp4'),0,2.2,.5,.3); b=load('B.mp4',.98); k=np.arange(len(b))/SR+.98; b*=np.interp(k,[2.4,2.5,2.79,2.83],[1,.28,.28,1])[:,None]   # his grunt as he lets go, kept to a breath
put(b,4,1.5,.15,1.2,.25)
put(hp(load('C.mp4',2.6),500),10.2,2.2,1.2,.8); put(load('D.mp4',.3,2.6),13.2,1.5,.5,.8,.4)
# the bell: a low hum that beats slowly, with the bright partials dying first
t=np.arange(int(SR*13))/SR; bell=np.zeros((len(t),2))
for f,a,d in ((58,.75,6.5),(116.5,1,5.2),(139,.5,3.8),(176,.42,3.0),(233,.36,2.4),(311,.22,1.6),(402,.17,1.1),(523,.12,.8),(690,.08,.5),(905,.05,.3)):
    for c,(df,p) in enumerate(((.38,0),(.52,1.1))): bell[:,c]+=a*np.exp(-t/d)*(.72*np.sin(2*np.pi*f*t+p)+.28*np.sin(2*np.pi*(f+df)*t))
thud=rng.standard_normal((len(t),2))*np.exp(-t/.035)[:,None]; bell+=bp(thud,70,900)*2.2; bell/=abs(bell).max(); put(bell,HIT,.62,.002,2.5,.35)
sub=np.sin(2*np.pi*(34*t-0+9*.09*(1-np.exp(-t/.09))))*np.exp(-t/.7); put(np.stack([sub,sub],1),HIT,.38,.003,1)
# wind: held low before the blow, then rushing out with the wave
n=rng.standard_normal((N,2)); tt=np.arange(N)/SR
g=lambda c,w:np.exp(-((tt-c)/w)**2)
low=bp(n,60,320); mid=bp(n,300,1500); air=bp(n,1500,6500)
gust=.75+.25*np.sin(tt*1.7+.6)*np.sin(tt*.53)
rush=np.where(tt<9.6,g(9.6,1.5),g(9.6,2.6))
mix+=low*(gust*.05*np.clip(tt/1.5,0,1)*np.clip((14-tt)/4,0,1)+rush*.11)[:,None]+mid*(rush*.075)[:,None]+air*(rush*.028+.9*.03*g(HIT+.12,.22))[:,None]
# the song's last bars: the final chord lands as the name comes up
s=load('/mnt/user-data/uploads/The_mountains_of_Japan.wav',196.4+8); put(s,8,.95,3.6,.1,.12)
put(bell,16.28,.30,.004,2,.4)   # the same bell, far off, under the name
# a hall
L=int(SR*3.2); q=np.arange(L)/SR; ir=bp(rng.standard_normal((L,2)),120,4200)*np.exp(-q/.75)[:,None]; ir/=np.sqrt((ir**2).sum(0))
mix+=np.stack([fftconvolve(rev[:,c],ir[:,c])[:N] for c in (0,1)],1)*.8
mix*=np.clip((T-tt)/1.3,0,1)[:,None]**1.2
mix=np.tanh(mix*1.15)/1.05; print('peak',abs(mix).max()); 
for i in range(0,int(T)+1): print(i,round(20*np.log10(np.sqrt((mix[i*SR:(i+1)*SR]**2).mean())+1e-9),1),end=' | ')
mix.astype('f4').tofile('mix.f32')
