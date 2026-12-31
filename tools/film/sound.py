# the whole film's sound in one piece: one bed of wind from end to end, one unbroken run of the game's day music, and what is heard of each place laid low under them.
# Run in the work folder after ident/sound.py (its mix.f32 is the first 21.25 s).   sound.py /path/to/work [end in seconds]
import subprocess,numpy as np,sys
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.ndimage import gaussian_filter1d
W=sys.argv[1]; sys.path.insert(0,W); from music import day,night,BAR
SR=48000; S=21.25; LEAP=S+13.5; S2=1061/24; HIT=S2-9; SEA=S2+126/24; DIVE=SEA+90/24; PEARL=DIVE+6; HOUSE=PEARL+1.5; NIGHT=HOUSE+4.5; SPARK=NIGHT+4.5
T=float(sys.argv[2]) if len(sys.argv)>2 else SPARK+4; N=int(SR*T)
def load(f,ss=0,t=None):
    r=subprocess.run(['ffmpeg','-v','error','-ss',str(ss)]+(['-t',str(t)] if t else [])+['-i',f'{W}/{f}','-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(r,'f4').reshape(-1,2).astype('f8').copy()
rng=np.random.default_rng(5); tt=np.arange(N)/SR; mix=np.zeros((N,2)); rev=np.zeros((N,2))
env=lambda *p:np.interp(tt,[a for a,_ in p],[b for _,b in p]); soft=lambda e,s=.12:gaussian_filter1d(e[::480],s*100).repeat(480)[:N]
fl=lambda x,k,f:sosfilt(butter(2,f,k,fs=SR,output='sos'),x,axis=0)
def put(x,at,g,fi,fo,send=0):
    n=len(x); e=np.ones(n); a,b=max(1,int(fi*SR)),max(1,int(fo*SR)); e[:a]*=np.sin(np.linspace(0,np.pi/2,a))**2; e[-b:]*=np.cos(np.linspace(0,np.pi/2,b))**2
    i=int(at*SR); m=min(n,N-i); y=x[:m]*e[:m,None]*g; mix[i:i+m]+=y; rev[i:i+m]+=y*send
def bed(lo,hi): x=fl(rng.standard_normal((N,2)),'band',[lo,hi]); return x/x.std()
gust=1+.16*np.sin(tt*.9+.4)+.1*np.sin(tt*2.1)
lvl=soft(env((0,0),(20.2,0),(21.6,.9),(S+9,1),(S+12.5,1.35),(HIT,1.5),(HIT+.6,2.6),(HIT+3.6,2.3),(HIT+5,1.3),(S2-1,1.2),(S2+1.5,1.9),(SEA-.5,1.8),(SEA+1,1.5),(DIVE-.3,1.5),(DIVE+.5,.9),(PEARL,.8),(HOUSE,.7),(NIGHT,.5),(T-1.5,.5),(T-.1,0)),.3)*gust
under=soft(env((0,0),(DIVE-.1,0),(DIVE+.45,1),(PEARL-.5,1),(PEARL+.25,0),(T+1,0)),.1)                                 # under water: the air goes out of the wind, and a little out of the song
mix+=bed(70,360)*.026*lvl[:,None]+(bed(360,1600)*.013+bed(1600,6000)*.0035)*(lvl*(1-.85*under))[:,None]
air=soft(env((0,0),(HIT-.05,0),(HIT+.5,1),(HIT+3.3,.8),(HIT+4.6,.3),(S2,.35),(S2+1.5,.6),(SEA-.4,.55),(SEA+.4,.2),(DIVE,.1),(DIVE+.3,0),(T,0)),.18); mix+=bed(500,3000)*.016*air[:,None]
for f,a in ((73.42,.6),(146.83,.34),(220,.12)):
    for c,d in ((0,-.11),(1,.13)): mix[:,c]+=.05*a*np.sin(2*np.pi*(f+d)*tt+c)*soft(env((0,0),(20.4,0),(22.5,1.1),(S+5,.9),(S+8,.4),(S+12,.5),(HIT,.9),(HIT+2,.3),(DIVE-.5,.25),(DIVE+1.5,1),(PEARL,1.1),(HOUSE+1,.3),(NIGHT,.4),(T-1,.3),(T,0)),.3)
# what is heard of each place
put(fl(load('film1/c1.mp4',1.2),'high',180),S+1.2,1.15,.4,1.2,.25); put(fl(load('film1/c2.mp4',.6,2.2),'high',300),S+5.05,.8,.4,.6,.2)
put(fl(load('film1/c3.mp4',1.5,1.6),'high',300),S+11,.38,.3,.5,.3); put(fl(load('film1/c4.mp4',0,2.2),'high',90),LEAP,.60,.01,1.4,.25)
put(fl(load('film2/d1.mp4'),'high',250),S2-.1,.45,.6,.6,.15); put(fl(load('film2/d2.mp4',.1),'high',70),SEA-.15,.60,.25,.45,.15); put(load('film2/d3.mp4'),DIVE,.55,.35,1.0,.3)
e=load('film3/e1.mp4',.25); e*=np.interp(np.arange(len(e))/SR,[2.0,2.3],[.3,1])[:,None]; put(fl(e,'high',120),HOUSE,.75,.8,.4,.2)      # the shout kept far off, the beam's knock and the mallets close; put(fl(load('film3/e2.mp4',.54-.1),'high',60),NIGHT-.1,.7,.25,.5,.25); put(fl(load('film3/e3.mp4'),'high',200),SPARK-.05,.8,.2,1.4,.3)
t=np.arange(int(SR*3))/SR; th=np.sin(2*np.pi*(42*t+1.2*(1-np.exp(-t/.06))))*np.exp(-t/.45); th=np.stack([th,th],1); put(th,HIT,.30,.003,1,.2); put(th,PEARL,.20,.02,1,.3)
t=np.arange(int(SR*6))/SR; gl=np.zeros((len(t),2))                                                                       # the pearl: small bells of the music's own chord
for k,(f,d) in enumerate(((587.33,0),(880,.07),(1174.66,.15),(1760,.24),(2349.3,.34))):
    u=np.clip(t-d,0,None); s=np.sin(2*np.pi*f*u)*np.exp(-u/1.5)*(1-np.exp(-u/.012)); gl[:,0]+=s*(.7-.1*k); gl[:,1]+=s*(.3+.1*k)
put(gl,PEARL,.05,.001,2,.9)
def lay(m,at,*g):
    y=np.zeros((N,2)); i=int(at*SR); m=m[:N-i]; y[i:i+len(m)]=m; return y*soft(env((0,0),*g,(T+1,g[-1][1])),.08)[:,None]
# the day: high phrase opening with the wing, home to D as the pearl opens, on through the building of the house
song=lay(day(W,BAR(8)-(HIT-(HIT-.75)),NIGHT+2-HIT),HIT-.75,(HIT-.75,0),(HIT+.06,1.38),(S2,1.38),(DIVE,1.4),(PEARL-.2,1.35),(PEARL+.1,1.5),(HOUSE,1.45),(NIGHT-.5,1.4),(NIGHT+.35,0))
# the night: under the frozen valley and the last lantern (the flute's highest note is hers), and again on lantern night
winter=lay(night(W,25.7-(S+5.2-(S-.2)),HIT-S+1.2),S-.2,(S-.2,0),(S+1.5,.8),(S+4.6,.85),(S+9.5,.8),(HIT-3,.62),(HIT-.6,.55),(HIT+.35,0)); winter=fl(winter,'low',2600)     # no crickets in the snow
summer=lay(night(W,12.7-.5,T-NIGHT+.5),NIGHT-.5,(NIGHT-.5,0),(NIGHT+.3,1.12),(SPARK-.5,1.0),(SPARK+.5,1.15),(T,1.3))
song+=winter+summer
w=(.5*under)[:,None]; song=song*(1-w)+fl(fl(song,'low',900),'low',1400)*w*1.15; mix+=song; rev+=song*.22
L=int(SR*3.4); q=np.arange(L)/SR; ir=fl(rng.standard_normal((L,2)),'band',[110,4200])*np.exp(-q/.8)[:,None]; ir/=np.sqrt((ir**2).sum(0))
out=soft(env((0,1),(T-1.9,1),(T-.7,.25),(T-.05,0)),.1); mix=mix*out[:,None]; mix+=np.stack([fftconvolve(rev[:,c]*out,ir[:,c])[:N] for c in (0,1)],1)*.8*np.clip((T-tt)/.6,0,1)[:,None]
mix=np.tanh(mix*1.1)/1.05; one=np.fromfile(f'{W}/ident/mix.f32','f4').reshape(-1,2); mix[:len(one)]+=one[:N]; mix.astype('f4').tofile(f'{W}/film.f32'); print('ends',round(T,3),'peak',round(abs(mix).max(),2))
for n,x in (('leap',LEAP),('castle',S2),('surf',SEA),('dive',DIVE),('pearl',PEARL),('house',HOUSE),('night',NIGHT),('sparks',SPARK)):
    r=lambda a,b:20*np.log10(np.sqrt((mix[int(a*SR):int(b*SR)]**2).mean())); print(f'{n} {x:.2f}: {r(x-.4,x):.1f} -> {r(x,x+.4):.1f} dB')
