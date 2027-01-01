# The model as the game gets it (<name>.bin and its pictures), from the front, near, further off and far:  python3 -I see.py <props folder> <name> <out.jpg>
import sys, re, json, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from look import view
d, name, out = sys.argv[1:4]; D = json.load(open(f'{d}/{name}.json')); S = 420; sh = Image.new('RGB', (S*len(D['levels']), S))
for k, L in enumerate(D['levels']):
    b = open(f'{d}/{name}-{k}.bin', 'rb').read(); n = L['points']; V = np.frombuffer(b, np.int16, n*8).reshape(n, 8); P = V[:, :3]/32767*np.array(D['size'])/2; UV = np.frombuffer(b, np.uint16, n*8).reshape(n, 8)[:, 6:8]/65535; I = np.frombuffer(b, np.uint32 if L.get('wide') else np.uint16, -1, n*16); sh.paste(view(P/max(D['size']), P, UV, I.reshape(-1, 3).astype(int), Image.open(f'{d}/{name}-{k}c.webp').convert('RGB'), -.5, .25, S), (k*S, 0)); print(name, k, n, len(I)//3)
sh.save(out, quality=88)
