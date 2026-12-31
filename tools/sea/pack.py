# three corals grown by Infinigen, at three finenesses each, packed small: positions as 16-bit steps of a box, normals as bytes, corners as 16-bit
import numpy as np, base64, json
out={}
for n in ('tube','cauliflower','brain'):
    L=[]
    for l in range(3):
        d=np.load(f'{n}_{l}.npz'); P=d['P'][:,[0,2,1]]*np.array([1,1,-1]); N=d['N'][:,[0,2,1]]*np.array([1,1,-1]); T=d['T']; lo=P.min(0); P=P-[np.mean([P[:,0].min(),P[:,0].max()]),lo[1],np.mean([P[:,2].min(),P[:,2].max()])]; s=np.abs(P).max(); L.append(dict(s=round(float(s),4),p=base64.b64encode((P/s*32767).astype('<i2').tobytes()).decode(),n=base64.b64encode((N*127).astype('i1').tobytes()).decode(),i=base64.b64encode(T.astype('<u2').tobytes()).decode()))
    out[n]=L
js="// Three corals grown by Infinigen (Princeton Vision & Learning Lab; BSD 3-Clause, see sea-LICENSE.txt), slimmed and packed by tools/sea. Points are 16-bit steps of s, normals bytes.\nexport const SEA = "+json.dumps(out,separators=(',',':'))+";\n"
open('/home/claude/game/cast/sea.js','w').write(js); print(len(js)//1024,'kB')
