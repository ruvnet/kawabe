# The film for a phone held upright, 3:4: each shot framed again on what matters in it, the captions set anew.   tall.py /path/to/work   ->  tall.mp4 (picture only)
import sys,subprocess,numpy as np,cv2
W0=sys.argv[1]; import importlib.util as u; sp=u.spec_from_file_location('reel',__file__.replace('tall.py','reel.py')); R=u.module_from_spec(sp); sp.loader.exec_module(R)
from PIL import Image,ImageDraw,ImageFont,ImageFilter
R.lay=lambda im,*a:im; W,H,w=2520,1080,810; F=24
V0,CITY,RUN,SURF,DIVE,PEARL,HOUSE,FIGHT,DANCE,GINGER,PASS,LEAP,CASTLE,STREET,LAST,FIN=[getattr(R,k) for k in 'V0 CITY RUN SURF DIVE PEARL HOUSE FIGHT DANCE GINGER PASS LEAP CASTLE STREET LAST FIN'.split()]
RING=310                                            # (the petals: that shot is shown whole, smaller)
K=[(0,.50),(95,.50),(96,.30),(124,.32),(141,.66),(186,.66),(187,.50),(309,.50),(V0,.55),(CITY-1,.57),(CITY,.5),(RUN-1,.5),(RUN,.44),(RUN+30,.46),(RUN+70,.49),(SURF-1,.47),(SURF,.47),(DIVE-1,.5),(DIVE,.30),(DIVE+50,.34),(DIVE+110,.52),(PEARL,.64),(HOUSE-1,.64),(HOUSE,.45),(FIGHT-1,.45),
   (FIGHT,.50),(FIGHT+25,.47),(DANCE-1,.50),(DANCE,.50),(GINGER-1,.53),(GINGER,.55),(GINGER+60,.55),(PASS-1,.40),(PASS,.70),(LEAP-1,.72),(LEAP,.60),(LEAP+60,.58),(CASTLE-1,.58),(CASTLE,.36),(CASTLE+30,.46),(CASTLE+52,.58),(CASTLE+80,.58),(STREET-1,.47),(STREET,.53),(STREET+35,.50),(LAST-1,.50),(LAST,.505),(FIN,.505)]
def cap(ja,en):
    im=Image.new('L',(w,H),0); d=ImageDraw.Draw(im); J=ImageFont.truetype('mincho.ttf',46); E=ImageFont.truetype('film-italic.ttf',38); d.text((w/2,0+60),ja,font=J,fill=255,anchor='mm'); d.text((w/2,60+62),en,font=E,fill=255,anchor='mm'); s=im.filter(ImageFilter.GaussianBlur(14)); return np.asarray(im,'f4')/255,np.clip(np.asarray(s,'f4')/255*1.6,0,1)
C={1:cap('四十年前、歳の鐘は黙した。','Forty winters ago, the Year Bell fell silent.'),2:cap('谷は今、風に乗る旅人を待つ。','Now the valley waits for a stranger on the wind.')}
ss=R.ss
def words(im,n,y,k):
    a,s=[np.roll(v,y,0) for v in C[n]]; im=im*(1-s*k*.55)[...,None]; return im*(1-(a*k)[...,None])+np.array([1,.95,.87],'f4')*(a*k)[...,None]
src=subprocess.Popen(['ffmpeg','-v','error','-i',f'{W0}/kawabe-film.mp4','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
only=[int(x) for x in sys.argv[2:]]; out=None if only else subprocess.Popen(f'ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s {w}x{H} -r 24 -i - -c:v libx264 -preset veryfast -crf 12 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 {W0}/tall.mp4'.split(),stdin=subprocess.PIPE,stderr=subprocess.DEVNULL)
for i in range(FIN):
    b=src.stdout.read(W*H*3); 
    if len(b)<W*H*3: break
    if only and i not in only: continue
    im=np.frombuffer(b,'u1').reshape(H,W,3)
    if V0<=i<CITY or PASS<=i<LEAP: im=(R.frame(i)*255).astype('u1')
    if RING-17<=i<V0:
        z=.72; q=cv2.resize(im,None,fx=z,fy=z,interpolation=cv2.INTER_AREA); x=int(q.shape[1]*.497-w/2); q=q[:,x:x+w]; o=np.zeros((H,w,3),'u1'); y=(H-q.shape[0])//2; o[y:y+q.shape[0]]=q; m=np.ones(H,'f4'); r=np.linspace(0,1,70); m[:y]=0; m[y:y+70]=r; m[y+q.shape[0]-70:y+q.shape[0]]=r[::-1]; m[y+q.shape[0]:]=0; ring=(o*m[:,None,None]); k=ss(RING-17,RING,i)
        x=int(W*.5-w/2); o=(im[:,x:x+w]*(1-k)+ring*k).astype('u1')
    else: c=np.interp(i,[a for a,_ in K],[v for _,v in K]); x=int(np.clip(c*W-w/2,0,W-w)); o=im[:,x:x+w]
    if V0<=i<CITY: o=(words(o.astype('f4')/255,1,H-230,ss(V0+18,V0+45,i)*(1-ss(CITY-26,CITY-8,i)))*255).clip(0,255).astype('u1')
    if PASS<=i<LEAP: o=(words(o.astype('f4')/255,2,40,ss(PASS+6,PASS+28,i)*(1-ss(LEAP-22,LEAP-6,i)))*255).clip(0,255).astype('u1')
    if only: cv2.imwrite(f'{W0}/reel/t{i}.jpg',o[...,::-1]); 
    else: out.stdin.write(o.tobytes())
    if only and i>=max(only): break
if out: out.stdin.close(); out.wait()
