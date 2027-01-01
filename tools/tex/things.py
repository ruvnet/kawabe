# Eight more materials for things and fronts, from Higgsfield pictures (docs/adr/0075), each made to repeat where it has to and given a height, and from that its slopes and hollows.
# Written below the eight of arch.py on the same three sheets (4 x 4).   things.py <folder with the pictures> <game folder>      (after arch.py)
import numpy as np, sys, os
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
src, game = sys.argv[1], sys.argv[2]; S = 1024; W = np.array([.3, .59, .11])
def load(n): im = Image.open(f'{src}/{n}.png').convert('RGB'); return np.asarray(im.resize((S, S), Image.LANCZOS)).astype(float) / 255
def wrap(a, m=150):      # lay the picture over itself moved half a side, and let the middle of each cover the other's seams along a ragged line
    b = np.roll(a, (S // 2, S // 2), (0, 1)); y, x = np.mgrid[0:S, 0:S]; e = np.minimum(np.minimum(x, S - 1 - x), np.minimum(y, S - 1 - y)).astype(float); rng = np.random.default_rng(3); n = gf(rng.random((S, S)), 14, mode='wrap'); n = (n - n.mean()) / n.std()
    k = np.clip((e - m * .45 + n * 20) / 26, 0, 1)[..., None]; return a * k + b * (1 - k)
def height(c, parts):      # parts: (breadth in points, how much): broad forms from broad light, fine grain from fine light
    l = c @ W; h = np.zeros((S, S)); last = l
    for s, k in parts: g = gf(l, s, mode='wrap'); d = last - g; h += d / (d.std() + 1e-6) * k; last = g
    return h
def finish(h, deep, lo=1.0, hi=99.0):
    a, b = np.percentile(h, (lo, hi)); h = np.clip((h - a) / (b - a), 0, 1); h = gf(h, .7, mode='wrap'); dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * deep; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * deep; l = np.sqrt(dx * dx + dy * dy + 1)
    ao = np.clip(1 - (gf(h, 22, mode='wrap') - h).clip(0) * 1.9 - (gf(h, 6, mode='wrap') - h).clip(0) * 1.6, .15, 1); return h, -dx / l, -dy / l, ao
C, N, H = [np.asarray(Image.open(f'{game}/tex/arch-{k}.webp').convert('RGB')).astype(float)[:2 * S] / 255 for k in ('color', 'shape', 'high')]
C, N, H = [np.concatenate([a, np.zeros_like(a)]) for a in (C, N, H)]
def put(i, c, f, rough):
    h, nx, ny, ao = f; y, x = i // 4 * S, i % 4 * S; C[y:y + S, x:x + S] = np.clip(c, 0, 1); N[y:y + S, x:x + S] = np.stack([nx * .5 + .5, ny * .5 + .5, np.broadcast_to(rough, h.shape)], -1).clip(0, 1); H[y:y + S, x:x + S] = np.stack([h, ao, ao * 0 + .5], -1).clip(0, 1)
flat = lambda c, k=.42: c / c.mean((0, 1)) * k                          # for what the palette colours
has = lambda n: os.path.exists(f'{src}/{n}.png')
if has('kegs'):
    c = load('kegs'); u, v = (np.mgrid[0:S, 0:S][::-1] + .5) / S * 3 % 1 - .5; r = np.maximum(np.abs(u), np.abs(v)); body = np.sqrt(np.clip(1 - (r / .52) ** 3.2, 0, 1)); l = c @ W; gap = np.clip(l / .16, 0, 1); put(8, c * .95, finish(body * 3.2 * gap + height(c, ((2, .10), (7, .22))) * gap - (1 - gap) * 1.5, 46, .5, 99.8), .84)
if has('noren'): c = wrap(load('noren'), 90); put(9, c * .9, finish(height(c, ((1.5, 1.0), (5, .35))), 5), .88)
if has('rooms'):      # each of the four rooms is cut out of its frame and laid to a quarter of its own
    a = load('rooms'); c = np.zeros_like(a); k = S / 700
    for i, (x0, y0, x1, y1) in enumerate(((20, 68, 338, 342), (366, 68, 690, 342), (20, 384, 338, 678), (366, 384, 690, 678))): c[i // 2 * 512:i // 2 * 512 + 512, i % 2 * 512:i % 2 * 512 + 512] = np.asarray(Image.fromarray((a[int(y0 * k):int(y1 * k), int(x0 * k):int(x1 * k)] * 255).astype('u1')).resize((512, 512), Image.LANCZOS)) / 255.
    put(10, c, finish(height(c, ((3, 1),)), 1), .6)
if has('goods'): c = wrap(load('goods')); put(11, c * .95, finish(height(c, ((2, .25), (7, .6), (20, 1.0), (48, .5))), 30), .58)
if has('gold'): c = load('gold'); put(12, c * .95, finish(height(c, ((1.5, .6), (6, .5))), 7), .36)
if has('frieze'): c = wrap(load('frieze'), 110); put(13, flat(c), finish(height(c, ((2, .2), (8, .7), (24, 1.1), (60, .5))), 44), .62)
if has('granite'): c = wrap(load('granite')); put(14, flat(c, .45), finish(height(c, ((1.2, .6), (5, .8), (18, .9))), 16), .86)
if has('gravel'): c = wrap(load('gravel'), 120); put(15, flat(c, .45), finish(height(c, ((1.5, .5), (6, .8), (26, 1.3))), 26), .9)
im = lambda a: Image.fromarray((a * 255).round().astype('u1')); T = f'{game}/tex'
for a, k, q in ((C, 'color', 74), (N, 'shape', 74), (H, 'high', 66)): i = im(a); i.save(f'{T}/arch-{k}.webp', quality=q, method=6); i.resize((2 * S, 2 * S), Image.LANCZOS).save(f'{T}/arch-{k}-s.webp', quality=q + 4, method=6)      # (and at half the size, for a phone)
print({f: os.path.getsize(f'{T}/{f}') // 1000 for f in os.listdir(T) if f.startswith('arch')}); im(np.concatenate([C, N, H], 1)).resize((2400, 800)).save(f'{src}/look.jpg')
