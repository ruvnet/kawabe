# Seven of the ten surfaces from Poly Haven scans (CC0), with the heights that were measured and not guessed from the light; the other three keep the sheets pack.py made.
# -> tex/albedo.webp, tex/height.webp (5 x 2 tiles of 512) and tex/bark.webp (red: tone, green: height). usage: python3 scans.py <folder with <name>_Diffuse.jpg, _Displacement.png or .jpg> <game folder>
import numpy as np, sys, os
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
src, game = sys.argv[1], sys.argv[2]; S = 512
A = np.asarray(Image.open(f'{src}/albedo.webp').convert('RGB')).copy(); H = np.asarray(Image.open(f'{src}/height.webp').convert('L')).copy()
def load(n, m, mode):
    p = next(f'{src}/{n}_{m}.{e}' for e in ('png', 'jpg') if os.path.exists(f'{src}/{n}_{m}.{e}')); a = np.asarray(Image.open(p)).astype(float); a = a / (65535 if a.max() > 255 else 255)
    if mode == 'L' and a.ndim > 2: a = a[..., 0]
    f, g = a.shape[0] // S, a.shape[1] // S; return a.reshape(S, f, S, g, *a.shape[2:]).mean((1, 3))      # (the bark is twice as tall as it is wide, and is laid that way: js/flora.js)
def height(n, wide, fine):      # the broad lie of the ground is left out (the land has its own), and a little of what the light shows is added, finer than the scan could measure
    h = load(n, 'Displacement', 'L'); h = h - gf(h, wide, mode='wrap'); h /= h.std(); l = load(n, 'Diffuse', 'RGB') @ np.array([.3, .59, .11]); e = l - gf(l, 3, mode='wrap'); e /= e.std(); h = h + fine * e
    lo, hi = np.percentile(h, (0.7, 99.3)); return np.clip((h - lo) / (hi - lo), 0, 1)
#        place, scan, how even its light is made, how much of its own colour it keeps, breadth of its forms, fine grain
for i, n, k, sat, wide, fine in ((0, 'leafy_grass', .5, .5, 26, .25), (1, 'forest_leaves_03', .45, .85, 40, .2), (2, 'brown_mud_dry', .75, .7, 50, .2), (3, 'rock_face_03', .5, .55, 90, .18), (4, 'ganges_river_pebbles', .35, .9, 60, .12), (5, 'thatch_roof_angled', .5, .5, 40, .3), (8, 'rock_boulder_dry', .55, .5, 60, .3)):
    im = load(n, 'Diffuse', 'RGB'); lo = np.stack([gf(im[..., c], 70, mode='wrap') for c in range(3)], -1); flat = im / (lo * k + im.mean((0, 1)) * (1 - k)); l = flat @ np.array([.3, .59, .11]); flat = l[..., None] + (flat - l[..., None]) * sat
    y, x = i // 5 * S, i % 5 * S; A[y:y + S, x:x + S] = np.clip(flat * .42 * 255, 0, 255).round(); H[y:y + S, x:x + S] = (height(n, wide, fine) * 255).round(); print(n, flat.max().round(2))
Image.fromarray(A).save(f'{game}/tex/albedo.webp', quality=78, method=6); Image.fromarray(H).convert('RGB').save(f'{game}/tex/height.webp', quality=74, method=6)
b = 'japanese_cedar_bark'; l = load(b, 'Diffuse', 'RGB') @ np.array([.3, .59, .11]); l = l / (gf(l, 60, mode='wrap') * .7 + l.mean() * .3); h = height(b, 24, .15); l = np.clip(l, .2, 1.8) * (0.30 + 1.15 * np.clip(h * 1.5 - .1, 0, 1)); l /= l.mean()      # (its clefts are dark: no light gets into them)
Image.fromarray(np.stack([np.clip(l * .45 * 255, 0, 255), h * 255, h * 255], -1).round().astype('u1')).save(f'{game}/tex/bark.webp', quality=80, method=6)
print({f: os.path.getsize(f'{game}/tex/' + f) for f in os.listdir(f'{game}/tex')}); Image.fromarray(np.concatenate([np.clip(A.astype(int) * 2, 0, 255).astype('u1'), np.repeat(H[..., None], 3, -1)], 0)).resize((2560, 2048)).save(f'{src}/packed.jpg', quality=85)
