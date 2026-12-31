#!/usr/bin/env python3
# Makes css/edo.css from tools/gui/edo.src.css. The brush strokes are drawn here, by seeded chance, and set into the
# sheet as small pictures: a name between @@ and @@ in the source is replaced by the picture of that name. (docs/adr/0036)
import random, math, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))


def enc(svg):
    return 'url("data:image/svg+xml,' + svg.replace('%', '%25').replace('#', '%23').replace('"', "'").replace('<', '%3C').replace('>', '%3E') + '")'


def stroke(seed, W=240, H=60, fill='#14161b', op=1.0, L=30, R=46, fray=1.0, wob=2.0, holes=7, pad=5):
    """One pull of a loaded brush, left to right: a blunt start, edges that wander, and a dry end that breaks into hairs."""
    rnd = random.Random(seed); pts = []
    top = lambda x: pad + wob * (0.5 * math.sin(x * 0.045 + seed) + 0.3 * math.sin(x * 0.13 + seed * 2)) + rnd.uniform(-0.6, 0.6) * wob * 0.5
    bot = lambda x: H - pad - wob * (0.5 * math.sin(x * 0.05 + seed * 3) + 0.3 * math.sin(x * 0.11 + seed)) - rnd.uniform(-0.6, 0.6) * wob * 0.5
    x0, x1 = L * 0.42, W - R + 4
    x = x0
    while x < x1: pts.append((x, top(x))); x += rnd.uniform(2.5, 5)
    n = max(3, int((H - 2 * pad) / 7)); band = (H - 2 * pad) / n; y = pad
    for i in range(n):
        ext = x1 + rnd.uniform(5, R - 6) * fray * (0.45 + 0.55 * abs(math.sin(i * 1.7 + seed))); ext = max(x1 + 2, min(W - 1, ext))
        ya = y + rnd.uniform(0.05, 0.25) * band; yb = y + band - rnd.uniform(0.05, 0.25) * band
        pts += [(x1 - rnd.uniform(0, 4), y), (x1 + 2, ya), (ext - rnd.uniform(3, 8), ya - 0.2), (ext, (ya + yb) / 2), (ext - rnd.uniform(3, 8), yb + 0.2), (x1 + 2, yb)]
        y += band
    pts.append((x1 - 2, H - pad))
    x = x1 - 4
    while x > x0: pts.append((x, bot(x))); x -= rnd.uniform(2.5, 5)
    n2 = max(3, int((H - 2 * pad) / 10)); band = (H - 2 * pad) / n2; y = H - pad
    for i in range(n2):
        ext = max(1.0, x0 - rnd.uniform(2, L * 0.5) * (0.4 + 0.6 * fray))
        pts += [(x0 + rnd.uniform(0, 3), y), (ext + rnd.uniform(2, 5), y - band * 0.25), (ext, y - band * 0.5), (ext + rnd.uniform(2, 5), y - band * 0.75)]
        y -= band
    d = 'M' + ' '.join(f'{x:.1f},{y:.1f}' for x, y in pts) + 'Z'
    for i in range(holes):                                                      # where the bristles ran dry: slivers of bare paper near the two ends
        right = rnd.random() < 0.7; cx = rnd.uniform(x1 - R * 0.9, x1 - 2) if right else rnd.uniform(x0 + 2, x0 + L * 0.7); cy = rnd.uniform(pad + 5, H - pad - 5); l = rnd.uniform(8, 26) * (1 if right else 0.6); t = rnd.uniform(0.5, 1.4)
        d += f'M{cx:.1f},{cy:.1f}l{l:.1f},{-t * 0.3:.1f}l{-l * 0.2:.1f},{t:.1f}l{-l * 0.8:.1f},{t * 0.2:.1f}Z'
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><path fill="{fill}" fill-opacity="{op}" fill-rule="evenodd" d="{d}"/></svg>'


def enso(seed=4, S=140, fill='#f7eedb', op=0.78):
    """A circle in one breath: thick where the brush lands, thin and broken where it lifts, not quite closed."""
    rnd = random.Random(seed); c = S / 2; r = S * 0.41; a0 = math.radians(-118); sweep = math.radians(336); N = 90; out = []; inn = []
    for i in range(N + 1):
        u = i / N; a = a0 + sweep * u; t = (10.5 * (1 - u) ** 0.8 + 2.0) * (0.35 + 0.65 * min(1, u * 14)) + rnd.uniform(-0.5, 0.5); rr = r + 1.6 * math.sin(u * 9 + seed)
        out.append((c + (rr + t * 0.55) * math.cos(a), c + (rr + t * 0.55) * math.sin(a))); inn.append((c + (rr - t * 0.45) * math.cos(a), c + (rr - t * 0.45) * math.sin(a)))
    d = 'M' + ' '.join(f'{x:.1f},{y:.1f}' for x, y in out + inn[::-1]) + 'Z'
    for k in range(5):                                                          # hairs that trail on past the lift, and gaps inside the last quarter
        u0 = rnd.uniform(0.80, 0.97); u1 = u0 + rnd.uniform(0.06, 0.13); off = rnd.uniform(-4.5, 4.5); w = rnd.uniform(0.5, 1.1); seg = []
        for j in range(9):
            u = u0 + (u1 - u0) * j / 8; a = a0 + sweep * u; seg.append((c + (r + off) * math.cos(a), c + (r + off) * math.sin(a)))
        back = [(x + w * math.cos(a0 + sweep * u1), y + w * math.sin(a0 + sweep * u1)) for x, y in seg[::-1]]
        d += 'M' + ' '.join(f'{x:.1f},{y:.1f}' for x, y in seg + back) + 'Z'
    for k in range(6):
        u = rnd.uniform(0.45, 0.9); a = a0 + sweep * u; off = rnd.uniform(-2.5, 2.5); l = rnd.uniform(0.05, 0.11); seg = []
        for j in range(7):
            uu = u + l * j / 6; aa = a0 + sweep * uu; seg.append((c + (r + off) * math.cos(aa), c + (r + off) * math.sin(aa)))
        back = [(x + 0.7 * math.cos(a), y + 0.7 * math.sin(a)) for x, y in seg[::-1]]
        d += 'M' + ' '.join(f'{x:.1f},{y:.1f}' for x, y in seg + back) + 'Z'
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}"><path fill="{fill}" fill-opacity="{op}" fill-rule="evenodd" d="{d}"/></svg>'


def waves(S=100, base='#8f2713', line='#f0cc86'):
    """Seigaiha, the blue-sea-wave pattern, for the foot of the great button: rows of scales, each over the one behind."""
    r = 11.0; rows = []
    for row in range(4):
        y = 76 + row * r * 0.5; off = r if row % 2 else 0; x = -r + off - 2 * r
        while x < S + r:
            rows.append(f'<g transform="translate({x:.1f} {y:.1f})"><circle r="{r}" fill="{base}"/><circle r="{r - 0.9:.1f}"/><circle r="{r * 0.66:.1f}"/><circle r="{r * 0.34:.1f}"/></g>'); x += 2 * r
    curl = ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}"><defs><clipPath id="c"><circle cx="50" cy="50" r="46.5"/></clipPath></defs><g clip-path="url(#c)" fill="none" stroke="{line}" stroke-width="1" stroke-opacity=".78">{"".join(rows)}{curl}</g></svg>'


def sprig(col='#e6bd6e'):
    """Bamboo leaves for a heading's corner."""
    leaf = lambda x, y, a, l: f'<path transform="translate({x} {y}) rotate({a})" d="M0 0C{l * 0.3:.1f} {-l * 0.16:.1f} {l * 0.75:.1f} {-l * 0.13:.1f} {l} 0C{l * 0.75:.1f} {l * 0.09:.1f} {l * 0.3:.1f} {l * 0.12:.1f} 0 0Z"/>'
    L = [(30, 30, -150, 24), (30, 30, -118, 20), (30, 30, -186, 21), (44, 22, -28, 23), (44, 22, 4, 19), (44, 22, -62, 17), (20, 14, -200, 14), (52, 34, 30, 15)]
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="72" height="44" viewBox="0 0 72 44"><path d="M4 40C22 34 44 24 68 8" fill="none" stroke="{col}" stroke-width="1.3" stroke-linecap="round"/><g fill="{col}">{"".join(leaf(*l) for l in L)}</g></svg>'


def chev(col='#a6321b', way='r'):
    d = {'r': 'M9 5l7 7-7 7', 'd': 'M5 9l7 7 7-7', 'u': 'M5 15l7-7 7 7'}[way]
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="{d}" fill="none" stroke="{col}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'


def tick():
    return '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="2.5" fill="#a6321b" stroke="#7d2110"/><path d="M6 12.5l4.2 4.3L18 7.5" fill="none" stroke="#fff6e6" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'


def box():
    return '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><rect x="2.5" y="2.5" width="19" height="19" rx="2.5" fill="#fff6e6" fill-opacity=".5" stroke="#98662e" stroke-width="1.4"/></svg>'


PICS = {
    'ink': stroke(3, 240, 60, '#121419', 0.92),
    'ink2': stroke(9, 240, 60, '#121419', 0.92, fray=0.8),
    'slip': stroke(21, 200, 48, '#121419', 0.94, L=22, R=30, fray=0.7, wob=1.5, holes=4),
    'head': stroke(7, 400, 64, '#18202a', 1.0, L=18, R=22, fray=0.5, wob=1.3, holes=5, pad=3),
    'tabs': stroke(13, 400, 64, '#18202a', 1.0, L=16, R=18, fray=0.4, wob=1.2, holes=3, pad=3),
    'red': stroke(11, 220, 52, '#a6321b', 1.0, L=22, R=30, fray=0.75, wob=1.6, holes=5, pad=4),
    'gold': stroke(15, 220, 52, '#e9bf6c', 1.0, L=22, R=30, fray=0.75, wob=1.6, holes=5, pad=4),
    'tab': stroke(5, 96, 64, '#a6321b', 1.0, L=12, R=14, fray=0.45, wob=1.4, holes=2, pad=3),
    'chip': stroke(17, 120, 40, '#a6321b', 1.0, L=14, R=18, fray=0.5, wob=1.1, holes=2, pad=3),
    'line': stroke(19, 140, 9, '#a6321b', 1.0, L=6, R=22, fray=0.9, wob=0.5, holes=0, pad=2),
    'enso': enso(), 'waves': waves(), 'sprig': sprig(), 'chev': chev(), 'chevd': chev(way='d'), 'chevu': chev(way='u'), 'chevw': chev('#fff0d6'), 'tick': tick(), 'box': box(),
}


def main():
    src = open(os.path.join(HERE, 'edo.src.css')).read(); miss = set(re.findall(r'@@(\w+)@@', src)) - set(PICS)
    if miss: sys.exit('no picture called: ' + ', '.join(sorted(miss)))
    out = re.sub(r'@@(\w+)@@', lambda m: enc(PICS[m.group(1)]), src); os.makedirs(os.path.join(ROOT, 'css'), exist_ok=True)
    open(os.path.join(ROOT, 'css', 'edo.css'), 'w').write(out); print('css/edo.css', len(out), 'bytes from', len(src))
    if '--show' in sys.argv:
        for k, v in PICS.items(): open(f'/tmp/pic_{k}.svg', 'w').write(v)


if __name__ == '__main__': main()
