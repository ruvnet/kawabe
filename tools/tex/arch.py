# What buildings and things are made of (docs/adr/0075): seven Poly Haven scans (CC0) with the heights, slopes, roughness and hollows that were measured, and one roof of tiles worked out from
# the shape of the tiles themselves. Each is 1024 across, eight to a sheet, 4 x 2.   arch.py <folder for downloads> <game folder>
#   arch-color.webp   colour, each divided by its own mean so that the palette still sets it
#   arch-shape.webp   red, green: which way the surface leans; blue: how rough
#   arch-high.webp    red: height; green: how open to the sky
import numpy as np, sys, os, json, urllib.request
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, gaussian_filter1d as g1
src, game = sys.argv[1], sys.argv[2]; S = 1024; UA = {'User-Agent': 'kawabe-texture-bake'}
def fetch(url, to):
    if not os.path.exists(to): open(to, 'wb').write(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90).read())
    return to
def scan(n, res='2k'):
    d = json.load(open(fetch(f'https://api.polyhaven.com/files/{n}', f'{src}/{n}.json'))); out = {}
    for k, m in (('Diffuse', 'RGB'), ('nor_gl', 'RGB'), ('Rough', 'L'), ('AO', 'L'), ('Displacement', 'L')):
        r = d[k][res if res in d[k] else '1k']; f = r.get('png') if k == 'Displacement' and 'png' in r else r['jpg']; im = Image.open(fetch(f['url'], f'{src}/{n}_{k}.{f["url"].split(".")[-1]}'))
        a = np.asarray(im).astype(float); a = a / (65535 if a.max() > 255 else 255); a = a[..., None].repeat(3, -1) if a.ndim == 2 and m == 'RGB' else a[..., 0] if a.ndim == 3 and m == 'L' else a[..., :3] if m == 'RGB' else a
        q = a.shape[0] // S; w = a.shape[1] // S; out[k] = a[:S * q, :S * w].reshape(S, q, S, w, *a.shape[2:]).mean((1, 3)) if q >= 1 and w >= 1 else np.asarray(Image.fromarray((a * 255).astype('u1')).resize((S, S))) / 255.
    return out
def even(c, k, sat, wide=90):      # the light in the picture made even, and its own hue drawn back towards grey
    lo = np.stack([gf(c[..., i], wide, mode='wrap') for i in range(3)], -1); f = c / (lo * k + c.mean((0, 1)) * (1 - k)); l = f @ np.array([.3, .59, .11]); return l[..., None] + (f - l[..., None]) * sat
def norm(h, wide): h = h - gf(h, wide, mode='wrap') if wide else h; lo, hi = np.percentile(h, (.4, 99.6)); return np.clip((h - lo) / (hi - lo), 0, 1)
C = np.zeros((2 * S, 4 * S, 3)); N = np.zeros_like(C); H = np.zeros_like(C)
def put(i, c, nx, ny, rough, ao, h):
    y, x = i // 4 * S, i % 4 * S; C[y:y + S, x:x + S] = np.clip(c * .42, 0, 1); N[y:y + S, x:x + S] = np.stack([nx * .5 + .5, ny * .5 + .5, rough], -1).clip(0, 1); H[y:y + S, x:x + S] = np.stack([h, ao, ao * 0 + .5], -1).clip(0, 1)
#     place, scan, evenness of light, its own hue, breadth of its forms (0: as measured), turn it a quarter
for i, n, k, sat, wide, turn, rs in ((0, 'japanese_stone_wall', .5, .8, 0, 0, 1), (1, 'weathered_planks', .45, .7, 0, 0, 1), (2, 'wood_table_001', .7, .45, 60, 0, 1.25), (3, 'white_plaster_02', .35, .6, 120, 0, 1), (4, 'red_sandstone_pavement', .6, .35, 0, 0, .85), (6, 'rough_linen', .6, .3, 40, 0, 1), (7, 'wood_peeling_paint_weathered', .6, .9, 0, 1, 1)):
    a = scan(n); c = even(a['Diffuse'], k, sat); nx, ny = a['nor_gl'][..., 0] * 2 - 1, 1 - a['nor_gl'][..., 1] * 2; h, ao, r = norm(a['Displacement'], wide), a['AO'], a['Rough'] * rs
    if turn: c, h, ao, r, nx, ny = np.rot90(c), np.rot90(h), np.rot90(ao), np.rot90(r), np.rot90(ny), -np.rot90(nx)
    put(i, c, nx, ny, r, ao, h); print(n, 'rough', r.mean().round(2), 'colour', (a['Diffuse'].mean((0, 1)) * 255).astype(int))
# The roof: round cover tiles over flat ones, four across and five down. u runs along the eave, v down the slope; every course laps the one below it
def roof():
    nu, nv, M = 4, 5, S * 2; v, u = np.mgrid[0:M, 0:M] / M; rng = np.random.default_rng(7); U, V = u * nu, v * nv; iu, iv = np.floor(U).astype(int), np.floor(V).astype(int); jit = rng.normal(0, 1, (nv, nu, 6)); J = lambda k: jit[iv % nv, iu % nu, k]
    fu, fv = U - iu - .5 + J(0) * .008, (V - iv + J(1) * .012); cover = np.sqrt(np.clip(1 - (fu / .245) ** 2, 0, 1)); pan = .16 + .10 * (np.abs(fu) * 2 - .55).clip(0) ** 1.4      # the pan rises a little to the cover beside it
    half = (V + .5) % 1.0; ch = .40 + .50 * cover + .075 * half; ph = pan + .13 * (fv % 1.0); is_c = np.abs(fu) < .245; h = np.where(is_c, ch, ph)      # covers and pans are laid half a course apart
    lip = np.where(is_c, (1 - np.abs(half - .965) / .035).clip(0, 1) * .05, 0); h = h + lip + J(2) * .008; h = gf(h, 1.6, mode='wrap')
    g = scan('white_plaster_02'); big = lambda a: np.kron(a, np.ones((2, 2) + (1,) * (a.ndim - 2))); gn = norm(g['Displacement'], 5); gl = even(g['Diffuse'], .9, .15, 30); h2 = h + (big(gn) - .5) * .012      # (clay that was smoothed by hand, and has been rained on)
    down = lambda a: a.reshape(S, 2, S, 2, *a.shape[2:]).mean((1, 3)); amp = 62.0; dx = (np.roll(h2, -1, 1) - np.roll(h2, 1, 1)) * amp * .5 * 2; dy = (np.roll(h2, -1, 0) - np.roll(h2, 1, 0)) * amp * .5 * 2; l = np.sqrt(dx * dx + dy * dy + 1); nx, ny = down(-dx / l), down(-dy / l)
    ao = np.clip(1 - (gf(h, 34, mode='wrap') - h).clip(0) * 2.6 - (gf(h, 9, mode='wrap') - h).clip(0) * 3.0, .12, 1); tone = 1 + J(3) * .10 - np.where(is_c, 0, .13) ; soot = .80 + .34 * norm(gf(rng.random((M, M)), 46, mode='wrap'), 0); streak = .88 + .2 * norm(gf(gf(rng.random((M, M)), (60, 4), mode='wrap'), 1, mode='wrap'), 0)
    tint = np.stack([1 + J(4) * .02, np.ones_like(h), 1 + J(5) * .03 + .03], -1); c = down((tone * soot * streak)[..., None] * tint) * (gl * .6 + .4); rough = .40 + .30 * (1 - down(soot)) + .10 * (1 - gn); put(5, c, nx, ny, rough, down(ao), norm(down(h2), 0))
roof()
im = lambda a: Image.fromarray((a * 255).round().astype('u1')); T = f'{game}/tex'; im(C).save(f'{T}/arch-color.webp', quality=76, method=6); im(N).save(f'{T}/arch-shape.webp', quality=80, method=6); im(H).save(f'{T}/arch-high.webp', quality=72, method=6)
print({f: os.path.getsize(f'{T}/{f}') // 1000 for f in os.listdir(T) if f.startswith('arch')}); im(np.concatenate([np.clip(C * 1.8, 0, 1), N, H])).resize((2048, 3072)).save(f'{src}/look.jpg')
