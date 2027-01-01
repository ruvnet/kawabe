# The film's sound.  The song is laid once, from its first note, and never cut; the levels only breathe a little.  Under it one bed of wind from end to end and, low, what is heard of each place.
# Run after ident/sound.py with FILM=1 (the bell and the intro's air, without music).   reelsound.py /path/to/work
import subprocess,numpy as np,sys,os
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.ndimage import gaussian_filter1d
W=os.path.abspath(sys.argv[1]); SR=48000; LAND=7.344; BEAT=60/108; S=21.25; B=lambda b:round((LAND+b*4*BEAT)*24)/24
CITY,RUN,SURF,DIVE,PEARL,HOUSE,FIGHT,DANCE,GINGER,PASS,HIT,CASTLE,STREET,LAST,FIN=[B(b) for b in (9,11,13,14.75,18,18.5,20,22,24,26,28,32,34,36,39.5)]; LEAP=HIT-11/24; T=FIN; N=int(SR*T)
def load(f,ss=0,t=None):
    r=subprocess.run(['ffmpeg','-v','error','-ss',str(ss)]+(['-t',str(t)] if t else [])+['-i',f'{W}/{f}','-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(r,'f4').reshape(-1,2).astype('f8').copy()
rng=np.random.default_rng(5); tt=np.arange(N)/SR; mix=np.zeros((N,2)); rev=np.zeros((N,2))
env=lambda *p:np.interp(tt,[a for a,_ in p],[b for _,b in p]); soft=lambda e,s=.12:np.pad(gaussian_filter1d(e[::480],s*100).repeat(480),(0,480),mode='edge')[:N]
fl=lambda x,k,f:sosfilt(butter(2,f,k,fs=SR,output='sos'),x,axis=0)
def put(x,at,g,fi,fo,send=0):
    n=len(x); e=np.ones(n); a,b=max(1,int(fi*SR)),max(1,int(fo*SR)); e[:a]*=np.sin(np.linspace(0,np.pi/2,a))**2; e[-b:]*=np.cos(np.linspace(0,np.pi/2,b))**2
    i=int(at*SR); m=min(n,N-i); y=x[:m]*e[:m,None]*g; mix[i:i+m]+=y; rev[i:i+m]+=y*send
def bed(lo,hi): x=fl(rng.standard_normal((N,2)),'band',[lo,hi]); return x/x.std()
gust=1+.16*np.sin(tt*.9+.4)+.1*np.sin(tt*2.1)
lvl=soft(env((0,0),(20.2,0),(21.6,.9),(CITY,1),(RUN,1),(SURF,1.1),(DIVE,1),(DIVE+.6,.7),(HOUSE,.6),(GINGER,.6),(PASS,.9),(HIT-1,1.3),(HIT,1.5),(HIT+.6,2.4),(HIT+4,2.1),(HIT+6,1.3),(CASTLE,1.6),(LAST,1.5),(LAST+3,1),(T-.2,0)),.3)*gust
under=soft(env((0,0),(DIVE-.1,0),(DIVE+.45,1),(PEARL-.5,1),(PEARL+.25,0),(T+1,0)),.1)
mix+=bed(70,360)*.022*lvl[:,None]+(bed(360,1600)*.011+bed(1600,6000)*.003)*(lvl*(1-.85*under))[:,None]
air=soft(env((0,0),(CITY-.2,0),(CITY+.3,.55),(RUN-.3,.55),(RUN,.15),(HIT-.1,.1),(HIT+.4,1),(HIT+4,.6),(CASTLE,.6),(LAST-.3,.7),(LAST+1.5,.15),(T,0)),.18); mix+=bed(500,3000)*.014*air[:,None]
# the places
for f,at,ss_,hp,g,fi,fo in (('film1/c1',S+1.2,1.0,180,.9,.4,1.2),('film4/f1',CITY,0,200,.55,.4,.5),('film4/f2',RUN,0,120,.7,.2,.4),('film2/d2',SURF-.1,.04,90,.6,.25,.45),('film2/d3',DIVE,0,60,.5,.35,1.0),('film4/f3',FIGHT,.25,150,.75,.2,.5),
    ('film3/e2',DANCE-.1,.5,700,.35,.25,.5),('film3/e3',GINGER-.05,.55,200,.75,.2,.9),('film1/c3',PASS+.3,.3,300,.38,.5,.5),('film1/c4',LEAP,0,90,.6,.01,1.4),('film2/d1',CASTLE-.1,.2,250,.42,.5,.5),('film4/f4',STREET-.1,.48,200,.6,.3,.6),('film4/f5',LAST,0,200,.6,.4,2.0)):
    if os.path.exists(f'{W}/{f}.mp4'): x=load(f+'.mp4',ss_); put(fl(x,'high',hp),at,g,fi,min(fo,len(x)/SR/2),.2)
e=load('film3/e1.mp4',.9,3.2); e*=np.interp(np.arange(len(e))/SR,[1.4,1.65],[.2,1])[:,None]; put(fl(e,'high',120),HOUSE-.1,.7,.5,.4,.2)
t=np.arange(int(SR*3))/SR; th=np.sin(2*np.pi*(42*t+1.2*(1-np.exp(-t/.06))))*np.exp(-t/.45); th=np.stack([th,th],1); put(th,HIT,.26,.003,1,.2); put(th,PEARL,.16,.02,1,.3)
t=np.arange(int(SR*6))/SR; gl=np.zeros((len(t),2))
for k,(f,d) in enumerate(((466.2,0),(698.5,.07),(932.3,.15),(1396.9,.24),(1864.7,.34))):
    u=np.clip(t-d,0,None); s=np.sin(2*np.pi*f*u)*np.exp(-u/1.5)*(1-np.exp(-u/.012)); gl[:,0]+=s*(.7-.1*k); gl[:,1]+=s*(.3+.1*k)
put(gl,PEARL,.05,.001,2,.9)
# the song: one piece, from its first breath to the fade
a=6.36; m=load('bard.wav',3.54-(LAND-a),T-a+.1); song=np.zeros((N,2)); i=int(a*SR); m=m[:N-i]; song[i:i+len(m)]=m
song*=soft(env((0,0),(a,0),(a+.7,.84),(16.3,.84),(20,1.12),(HIT-6,1.16),(HIT-.3,1.06),(HIT+.1,.97),(LAST-1.5,.97),(LAST+1.5,1.2),(T-4.2,1.2),(T-1.0,.35),(T-.1,0)),.1)[:,None]
w=(.3*under)[:,None]; song=song*(1-w)+fl(fl(song,'low',900),'low',1400)*w*1.15; mix+=song; rev+=song*.10
L=int(SR*3.4); q=np.arange(L)/SR; ir=fl(rng.standard_normal((L,2)),'band',[110,4200])*np.exp(-q/.8)[:,None]; ir/=np.sqrt((ir**2).sum(0))
mix+=np.stack([fftconvolve(rev[:,c],ir[:,c])[:N] for c in (0,1)],1)*.8; mix*=np.clip((T-.03-tt)/.7,0,1)[:,None]
mix=np.tanh(mix*1.1)/1.05; one=np.fromfile(f'{W}/ident/mix.f32','f4').reshape(-1,2); mix[:len(one)]+=one[:N]; mix.astype('f4').tofile(f'{W}/film.f32'); print('ends',round(T,3),'peak',round(abs(mix).max(),2))
for j in range(0,int(T),3): print(f'{j}:{20*np.log10(np.sqrt((mix[j*SR:(j+3)*SR]**2).mean())+1e-9):.0f}',end=' ')
