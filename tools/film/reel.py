# The film after the intro, cut to the unbroken song.  Each shot (or run of shots with a soft change inside) is its own encoded file, so one can be redone alone.
#   reel.py /path/to/work            every shot that is missing        reel.py /path/to/work name [name ...]   those again        reel.py /path/to/work -f frame [frame ...]   single frames, by film frame
import subprocess,numpy as np,cv2,sys,os
W0=os.path.abspath(sys.argv[1]); os.chdir(W0+'/film1'); sys.path[:0]=[W0,W0+'/film1']
from cap import make,lay,W,H
from PIL import Image,ImageDraw,ImageFont,ImageFilter
cv2.setNumThreads(2); F=24; BEAT=60/108; LAND=7.344                     # The Wandering Bard is at 108; its flute enters at LAND, and bar 28 is the first chorus
B=lambda bar:round((LAND+bar*4*BEAT)*F)
V0=510; CITY,RUN,SURF,DIVE,PEARL,HOUSE,FIGHT,DANCE,GINGER,PASS,HIT,CASTLE,STREET,LAST,FIN=[B(b) for b in (9,11,13,14.75,18,18.5,20,22,24,26,28,32,34,36,39.5)]; LEAP=HIT-11
CLIP=dict(valley='film1/c1',pass_='film1/c3',leap='film1/c4',castle='film2/d1',surf='film2/d2',dive='film2/d3',house='film3/e1',dance='film3/e2',ginger='film3/e3',city='film4/f1',run='film4/f2',fight='film4/f3',street='film4/f4',last='film4/f5')
_c={}
def clip(n):
    if n not in _c:
        while len(_c)>1: _c.pop(next(iter(_c)))
        r=subprocess.run(['ffmpeg','-v','error','-i',f'{W0}/{CLIP[n]}.mp4','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout; _c[n]=np.frombuffer(r,'u1').reshape(-1,946,2206,3)
    return _c[n]
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); gx,gy=np.meshgrid(np.arange(2206,dtype='f4'),np.arange(946,dtype='f4')); FL={}
def at(n,s):                                         # the clip at frame s; between two frames, both are moved along the flow to the moment asked for
    V=clip(n); s=min(max(s,0),len(V)-1); a=int(s); f=s-a
    if f<.02 or a+1>=len(V): im=V[a].astype('f4')
    else:
        if (n,a) not in FL: g=[cv2.cvtColor(v,cv2.COLOR_RGB2GRAY) for v in (V[a],V[a+1])]; FL.clear(); FL[n,a]=(dis.calc(g[0],g[1],None),dis.calc(g[1],g[0],None))
        p,q=FL[n,a]; m=lambda v,fl,k:cv2.remap(v,gx+fl[...,0]*k,gy+fl[...,1]*k,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype('f4'); im=m(V[a],p,-f)*(1-f)+m(V[a+1],q,-(1-f))*f
    return cv2.resize(im/255,(W,H),interpolation=cv2.INTER_LANCZOS4).clip(0,1)
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(float(np.clip((v-a)/(b-a),0,1)))
fit=lambda n,i,a,z,late=0:at(n,late+(i-a)*(len(clip(n))-1-late)/(z-1-a) if z-a>len(clip(n))-late else i-a+max(late,0))      # its own speed; a little slower if the place is longer than the clip
tail=lambda n,i,z:at(n,len(clip(n))-(z-i))                                                                             # so that the clip's last frame is the shot's last
WHITE=np.array([1,.955,.86],'f4'); screen=lambda a,b:1-(1-a)*(1-b); _k={}
def words(n):
    if n not in _k: _k[n]=make('四十年前、歳の鐘は黙した。','Forty winters ago, the Year Bell fell silent.',150,860) if n==1 else make('谷は今、風に乗る旅人を待つ。','Now the valley waits for a stranger on the wind.',150,330)
    return _k[n]
def title():                                         # the last card
    if 't' not in _k:
        im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im); cx,cy=TX,TY; d.text((cx,cy),'川辺',font=ImageFont.truetype('film-brush.ttf',200),fill=255,anchor='mm'); f=ImageFont.truetype('film-caps.ttf',52); w=sum(f.getlength(c) for c in 'KAWABE')+24*5; x=cx-w/2
        for c in 'KAWABE': d.text((x,cy+148),c,font=f,fill=255,anchor='lm'); x+=f.getlength(c)+24
        g=lambda r:np.asarray(im.filter(ImageFilter.GaussianBlur(r)),'f4')/255; _k['t']=(np.asarray(im,'f4')/255,np.clip(g(30)*1.4,0,1))
    return _k['t']
TX,TY=W*.505,H*.17
def frame(i):
    t=i/F
    if i<CITY:
        im=lay(fit('valley',i,V0,CITY),words(1),(i-V0)/F,.9,(CITY-V0)/F-.35); return im*min(1,(i-V0)/F/.8)
    if i<RUN: return fit('city',i,CITY,RUN)
    if i<SURF: return fit('run',i,RUN,SURF,2)
    if i<DIVE:
        im=tail('surf',i,DIVE); k=ss(DIVE-9,DIVE+3,i); return screen(im,at('dive',0)*k) if k else im                      # spray turns to bubbles
    if i<PEARL:
        im=at('dive',(i-DIVE)*131/(PEARL-DIVE)); k=ss(DIVE+9,DIVE-3,i); return screen(im,at('surf',999)*k*.8) if k else im   # his fingers reach the pearl (131) on the bar
    if i<HOUSE+10:
        g=ss(PEARL-2,PEARL+20,i); im=at('dive',131+(i-PEARL)*.45)*(1-g)+WHITE*g; k=ss(HOUSE-8,HOUSE+10,i); return im*(1-k)+at('house',24+i-HOUSE)*k if k else im
    if i<FIGHT: return at('house',24+i-HOUSE)                              # the beam knocks home on the third beat, the mallets on the fifth
    if i<DANCE: return fit('fight',i,FIGHT,DANCE,6)               # begun here, all four blows fall on the beat
    if i<GINGER: return tail('dance',i,GINGER)
    if i<PASS: return tail('ginger',i,PASS)
    if i<LEAP: return lay(at('pass_',(i-PASS)*96/(LEAP-PASS)),words(2),(i-PASS)/F*1.35+.1,0,5.3)
    if i<CASTLE:                                     # the flight keeps its own speed while he falls, and lengthens as he glides
        n=CASTLE-LEAP; u=i-LEAP; K=100; L=n-K; m=168-K; v=2*m/L-1; return at('leap',u if u<K else K+(u-K)+(v-1)*(u-K)**2/(2*L))
    if i<STREET: return fit('castle',i,CASTLE,STREET,6)
    if i<LAST: return tail('street',i,LAST)                          # out of the gate on the sixth beat, up the castle at the end
    im=fit('last',i,LAST,FIN); a,s=title(); k=ss(LAST+50,LAST+85,i); im=im*(1-s*k*.35)[...,None]; im=im*(1-(a*k)[...,None])+np.array([1,.95,.87],'f4')*(a*k)[...,None]; return im*(1-ss(FIN-34,FIN-4,i))
PARTS=dict(valley=(V0,CITY),city=(CITY,RUN),run=(RUN,SURF),sea=(SURF,FIGHT),fight=(FIGHT,DANCE),dance=(DANCE,GINGER),ginger=(GINGER,PASS),leap=(PASS,CASTLE),castle=(CASTLE,STREET),street=(STREET,LAST),last=(LAST,FIN))
if __name__=='__main__':
    os.makedirs(W0+'/reel',exist_ok=True); a=sys.argv[2:]
    if a[:1]==['-f']:
        for i in a[1:]: cv2.imwrite(f'{W0}/reel/f{i}.jpg',(frame(int(i))[...,::-1]*255).clip(0,255).astype('u1'))
        sys.exit()
    for n in (a or [p for p in PARTS if not os.path.exists(f'{W0}/reel/{p}.mp4')]):
        s,e=PARTS[n]; rng=np.random.default_rng(s); tmp=f'{W0}/reel/{n}.tmp.mp4'
        out=subprocess.Popen(f'ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s {W}x{H} -r 24 -i - -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -r 24 -g 48 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -video_track_timescale 24000 {tmp}'.split(),stdin=subprocess.PIPE,stderr=subprocess.DEVNULL)
        for i in range(s,e):
            im=frame(i); g=cv2.resize(rng.standard_normal((H//2,W//2)).astype('f4'),(W,H))*1.1/255; out.stdin.write(((im+g[...,None]*(im.max()>.01)).clip(0,1)*255+.5).astype('u1').tobytes())
        out.stdin.close(); assert out.wait()==0; os.rename(tmp,f'{W0}/reel/{n}.mp4'); print(n,e-s,'frames',flush=True)
