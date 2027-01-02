"""Packs a model made by bake.py so that it is small and few files: python3 pack.py <game folder> <name> <out folder> [near sheet] [quality]
<name>-0.webp -1.webp -2.webp : the three pictures of a level (colour, lie of the surface, glow and roughness) side by side
<name>-0.js : the nearest level's points and faces;  <name>-f.js : the other two.  Sorted into planes, as differences, then deflated, as text (js/models3d.js undoes it)."""
import sys, json, zlib, base64, numpy as np
from PIL import Image
src, name, out = sys.argv[1:4]; near = int(sys.argv[4]) if len(sys.argv) > 4 else 1024; q = int(sys.argv[5]) if len(sys.argv) > 5 else 80
src = src.rstrip('/'); D = json.load(open(f'{src}/{name}.json')); STRIDE = 16; total = 0

def planes(a):      # rows x bytes -> one plane after another, each byte the difference from the one before it
    a = np.asarray(a, np.uint8); d = a.copy(); d[1:] -= a[:-1]; return d.T.tobytes()

def words(a, w):      # the same for numbers of w bytes: their difference first, so that the high bytes are nearly all nought
    a = np.asarray(a).astype(np.int64); d = np.diff(a, axis=0, prepend=np.zeros((1,) + a.shape[1:], np.int64)); d = np.where(d >= 1 << (8*w-1), d - (1 << 8*w), d); d = np.where(d < -(1 << (8*w-1)), d + (1 << 8*w), d); z = ((d << 1) ^ (d >> 63)) & ((1 << 8*w) - 1)
    return b''.join(((z[:, c] >> (8*b)) & 255).astype(np.uint8).tobytes() for c in range(z.shape[1]) for b in range(w))

def body(k):
    L = D['levels'][k]; raw = open(f'{src}/{name}-{k}.bin', 'rb').read(); n = L['points']; v = np.frombuffer(raw[:n*STRIDE], np.uint8).reshape(n, STRIDE); wide = L.get('wide'); w = 4 if wide else 2
    ix = np.frombuffer(raw[n*STRIDE:n*STRIDE + L['faces']*w], '<u4' if wide else '<u2').astype(np.int64)
    # the faces in the order they come, the points in the order the faces first ask for them: then each is near the one before
    order = np.full(n, -1, np.int64); seen = []; 
    for i in ix.tolist():
        if order[i] < 0: order[i] = len(seen); seen.append(i)
    if len(seen) != n: raise SystemExit(f'{name}-{k}: {n-len(seen)} points no face uses')
    v = v[np.array(seen)].copy(); ix = order[ix]
    xyz = np.frombuffer(v[:, 0:8].tobytes(), '<u2').reshape(n, 4); uv = np.frombuffer(v[:, 12:16].tobytes(), '<u2').reshape(n, 2)
    z = zlib.compressobj(9, zlib.DEFLATED, -15); t = z.compress(words(np.hstack([xyz, uv]), 2) + planes(v[:, 8:12]) + words(ix.reshape(-1, 3), 4)) + z.flush(); return base64.b64encode(t).decode()

for k in range(3):
    ims = [Image.open(f'{src}/{name}-{k}{e}.webp').convert('RGB') for e in 'cng']; S = min(ims[0].size[0], near >> k)
    S = min(S, ims[0].size[0]); W = Image.new('RGB', (S*3, S)); [W.paste(im.resize((S, S), Image.LANCZOS), (i*S, 0)) for i, im in enumerate(ims)]; f = f'{out}/{name}-{k}.webp'; W.save(f, quality=q, method=6); import os; total += os.path.getsize(f); print(k, S, os.path.getsize(f)//1024, end='  ')
a = f'export default {json.dumps(body(0))};\n'; b = f'export default {json.dumps([None, body(1), body(2)])};\n'; open(f'{out}/{name}-0.js', 'w').write(a); open(f'{out}/{name}-f.js', 'w').write(b); total += len(a) + len(b); D['packed'] = True
json.dump(D, open(f'{out}/{name}.json', 'w')); print(name, 'near', len(a)//1024, 'far', len(b)//1024, 'all', total//1024, 'KiB')
