# Which points of the face grow a beard, a chin beard, a moustache, and how thickly: from where the sculptures' beards are rooted (bake.py leaves that beside its strands). For the shadow of hair on
# the skin in js/kit.js.     map.py <root of the game> <folder of the strands>
import sys, os, base64, json
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import head
root, src = sys.argv[1:3]; P, N, F, M, _ = head.load(root); out = {}
for key, f in (('full', 'mane-beard'), ('chin', 'crop-beard'), ('lip', 'mane-stache')):
    R = np.load(f'{src}/{f}.npy'); t = cKDTree(R); d, _ = t.query(P, 4); d = d[:, 3]; x = np.clip((d-.0025)/(.0105-.0025), 0, 1); w = 1-x*x*(3-2*x); w[(P[:, 2] < .0) | (P[:, 1] < 1.40)] = 0; i = np.nonzero(w > .02)[0]; out[key] = [base64.b64encode(i.astype(np.uint16).tobytes()).decode(), base64.b64encode((w[i]*255).astype(np.uint8).tobytes()).decode()]; print(key, len(i))
open(root+'/cast/hairmap.js', 'w').write('// Where a beard grows on the body of cast/kit.js (tools/hair/map.py). MIT: LICENSE-kit.txt.\nexport const MAP = '+json.dumps(out, separators=(',', ':'))+';\n')
