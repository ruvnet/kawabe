# the hero as one module: quantised vertices + 16-bit indices, gzipped, and the painted texture as WebP
import numpy as np, gzip, json, struct, base64, io
from PIL import Image, ImageEnhance
d=np.load('rigged.npz'); p=d['p']; V=len(p); assert V<65536
arm=(np.abs(d['T'][:,0])>.13)&(d['T'][:,1]>.9); kind=np.where(arm,.75,.25)*np.where(d['side']<0,-1,1)
up_=np.where(arm,d['armw'],d['legw']); lo=np.where(arm,d['low'],d['kneew']); u8=lambda x:np.clip(np.round(x*255),0,255).astype('u1')
b=np.zeros(V,dtype=[('p','<i2',4),('n','i1',4),('uv','<u2',2),('a','u1',4),('b','u1',4)])
b['p'][:,:3]=np.round(p/2*32767); b['p'][:,3]=np.round(kind*32767); b['n'][:,:3]=np.round(np.clip(d['n'],-1,1)*127); b['n'][:,3]=np.round(np.clip(d['sway'],0,1)*127); b['uv']=np.round(np.clip(d['uv'],0,1)*65535)
b['a']=np.stack([u8(up_),u8(lo),u8(d['headw']),u8(d['hand']*arm)],1); b['b'][:,0]=u8(d['up']); b['b'][:,1]=u8(d['tw'])
I=d['i'].astype('<u2'); raw=b.tobytes()+I.tobytes(); gz=gzip.compress(raw,9)
im=Image.open('tex_Color.jpeg').convert('RGB').resize((1536,1536),Image.LANCZOS)
a=np.asarray(im)/255.; a=a**0.80*1.06; l=a@np.array([.3,.59,.11]); a=l[...,None]+(a-l[...,None])*1.16; im=Image.fromarray((np.clip(a,0,1)*255).astype('u1'))
o=io.BytesIO(); im.save(o,'WEBP',quality=80,method=6); tex=o.getvalue()
g=d['grip']; head=dict(v=V,i=int(I.size),stride=24,grip=[[round(float(x),4) for x in g[0]],[round(float(x),4) for x in g[1]]])
B=lambda x:base64.b64encode(x).decode()
open('/home/claude/game/js/hero-data.js','w').write("// The wayfarer's body: the user's own Higgsfield model (Tripo H3.5), slimmed, given joints and its arms lowered (tools/hero).\n// mesh: gzip of 24-byte vertices then 16-bit indices; skin: a WebP. Read by js/herobody.js.\nexport const HERO = "+json.dumps(head,separators=(',',':'))[:-1]+",mesh:'"+B(gz)+"',skin:'"+B(tex)+"'};\n")
print('mesh',len(raw),'gz',len(gz),'texture',len(tex),head)
