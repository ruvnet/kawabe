# a caption: a line of Japanese over a line of English, coming up like breath on glass.  returns premultiplied rgb and alpha
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
W,H=2520,1080
def make(jp,en,x,y,fs=62,es=50):
    a=[]
    J=ImageFont.truetype('mincho.ttf',fs); E=ImageFont.truetype('film-italic.ttf',es)
    im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im); px=x
    for c in jp: d.text((px,y),c,font=J,fill=255,anchor='lm'); px+=J.getlength(c)+(6 if c not in '、。' else -8)
    im2=Image.new('L',(W,H),0); ImageDraw.Draw(im2).text((x+2,y+fs*1.35),en,font=E,fill=255,anchor='lm')
    sh=Image.fromarray(np.maximum(np.asarray(im),np.asarray(im2))).filter(ImageFilter.GaussianBlur(14))
    f=lambda i:np.asarray(i,'f4')/255
    return f(im),f(im2),np.clip(f(sh)*1.5,0,1)
S=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
def lay(img,cap,t,t0,t1):     # img 0..1
    if t<t0 or t>t1: return img
    j,e,s=cap; xx=np.linspace(0,1,W)[None,:]; out=1-S(t1-.7,t1,t)
    aj=j*S(0,.9,(t-t0)-xx*1.6)*out; ae=e*S(0,1,(t-t0-.7)-xx*1.2)*out; al=np.clip(aj+ae,0,1)[...,None]; sh=(s*S(t0,t0+1.2,t)*out*.45)[...,None]
    return img*(1-sh)*(1-al)+np.array([1,.95,.87])*al
if __name__=='__main__':
    for g,o,jp,en,x,y in (('g1','k1','四十年前、歳の鐘は黙した。','Forty winters ago, the Year Bell fell silent.',150,860),('g3','k3','谷は今、風に乗る旅人を待つ。','Now the valley waits for a stranger on the wind.',150,330)):
        i=np.asarray(Image.open(g+'.png').convert('RGB').resize((W,H)),'f4')/255
        Image.fromarray((np.clip(lay(i,make(jp,en,x,y),3,0,9),0,1)*255).astype('u1')).resize((1260,540)).save(o+'.jpg')
