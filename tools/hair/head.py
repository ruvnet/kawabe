# The kit's own neutral head as numbers (cast/kit.js, cast/kitwear.js): its skin, and the shell of hair that js/hair.js measures a head by.
import re, json, gzip, base64, io
import numpy as np
def js(path, name):
    s = open(path).read(); i = s.index(f'export const {name}'); i = s.index('=', i)+1; return s, i
def field(s, key, after=0): i = s.index(key, after)+len(key); q = s[i]; j = s.index(q, i+1); return s[i+1:j]
def load(root):
    s, i = js(root+'/cast/kit.js', 'BODY'); v = int(re.search(r'[{,]"?v"?:(\d+)', s[i:]).group(1)); ix = json.loads(re.search(r'"?i"?:(\[[\d,]+\])', s[i:]).group(1)); raw = gzip.decompress(base64.b64decode(re.search(r'"?mesh"?:[\'"]([A-Za-z0-9+/=]+)', s[i:]).group(1)))
    r = np.frombuffer(raw, np.int16, v*16).reshape(v, 16); P = r[:, :3]/(32767/2); N = np.frombuffer(raw, np.int8, v*32).reshape(v, 32)[:, 8:11]/127.; F = np.frombuffer(raw, np.uint16, ix[0], v*32).reshape(-1, 3).astype(int); marks = json.loads(re.search(r'"?marks"?:(\{.*?\]\})', s[i:]).group(1))
    w = open(root+'/cast/kitwear.js').read(); pieces = json.loads(re.search(r'"?pieces"?:(\[.*?\])\s*,\s*"?data', w, re.S).group(1)); d = gzip.decompress(base64.b64decode(re.search(r'"?data"?:[\'"]([A-Za-z0-9+/=]+)', w).group(1))); q = 0; shells = {}
    for p in pieces:
        rec = np.frombuffer(d, np.uint8, p['v']*32, q).reshape(-1, 32); q += p['v']*32+p['v']*14+p['i']*2+p['cover']*2
        if p['kind'] == 'hair': a = np.frombuffer(rec.tobytes(), np.int16).reshape(-1, 16); u = np.frombuffer(rec.tobytes(), np.uint16).reshape(-1, 16); shells[p['id']] = (a[:, :3]/(32767/2), u[:, 7]/65535)
    return P, N, F, marks, shells
# the egg js/hair.js lays into a head: its middle and its three half measures
def egg(shell):
    P, V = shell; Q = P[V >= .12]; x0, x1, z0, z1, top = Q[:, 0].min(), Q[:, 0].max(), Q[:, 2].min(), Q[:, 2].max(), Q[:, 1].max(); cx, cz, rx, rz = (x0+x1)/2, (z0+z1)/2, (x1-x0)/2, (z1-z0)/2; m = abs(Q[:, 0]-cx) > rx*.94; cy = Q[m, 1].mean(); return dict(cx=cx, cy=cy, cz=cz, rx=rx, rz=rz, ry=max(.05, top-cy), top=top)
if __name__ == '__main__':
    import sys; P, N, F, m, s = load(sys.argv[1]); print(len(P), m); [print(k, egg(v)) for k, v in s.items() if len(v[0]) > 500]
