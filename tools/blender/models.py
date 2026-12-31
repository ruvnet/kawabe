# Kawabe's people, modelled in Blender: about five heads tall, long in the leg, with a shaped face (a jaw, a chin, a neck)
# and hair that ends in points. Every figure is put together from the modules made here, so villagers can differ by
# trade, hair, hat and what they carry. Shapes are written in the game's space (see kit.py); colours are slots that the
# game fills in, and shading (how much sky each point can see) is baked into the vertices.
import math, random
from mathutils import Vector
from kit import *
import rig as R

K, H, E, S, NK, HD = R.KNEE, R.HIP, R.ELBOW, R.SHOULDER, R.NECK, R.HAND
LX, SX, HX = R.LEG_X, R.SHOULDER_X, R.HAND_X
MODULES = {}                                                        # name -> pieces
def mod(name, *obs):
    for ob in obs: ob['module'] = name
    MODULES.setdefault(name, []).extend(obs); return obs[0] if obs else None

def rot_x(p, a, py, pz=0.0):
    c, s = math.cos(a), math.sin(a); y, z = p[1] - py, p[2] - pz; return (p[0], py + y * c - z * s, pz + y * s + z * c)
def rot_y(p, a):
    c, s = math.cos(a), math.sin(a); return (p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c)

# ---------------------------------------------------------------- the head: a shield, not a ball. Widest at the cheekbone, a jaw with a corner, a pointed chin
HEAD_ROWS = [  # height, half-width, depth in front, depth behind
    (1.340, 0.013, 0.074, 0.018), (1.354, 0.043, 0.089, 0.050), (1.376, 0.067, 0.099, 0.080), (1.404, 0.088, 0.106, 0.104), (1.440, 0.105, 0.111, 0.121),
    (1.485, 0.116, 0.113, 0.132), (1.535, 0.117, 0.110, 0.133), (1.580, 0.108, 0.099, 0.122), (1.615, 0.086, 0.076, 0.094), (1.636, 0.048, 0.042, 0.052)]
HEAD_TOP, HEAD_C = 1.646, (0.0, 1.49, -0.010)
def head_at(y):
    rows = HEAD_ROWS
    if y <= rows[0][0]: return rows[0][1:]
    if y >= rows[-1][0]:
        t = min(1.0, (y - rows[-1][0]) / (HEAD_TOP - rows[-1][0])); k = math.sqrt(max(0.0, 1 - t * t)); return tuple(v * k for v in rows[-1][1:])
    for i in range(len(rows) - 1):
        if y <= rows[i + 1][0]:
            t = (y - rows[i][0]) / (rows[i + 1][0] - rows[i][0])
            return tuple(lerp(rows[i][k], rows[i + 1][k], t) for k in (1, 2, 3))
def head_pt(y, a, out=0.0):
    """A point on the head at height y and bearing a (0 is the figure's right, pi/2 the front), stood off by `out`."""
    w, zf, zb = head_at(y); c, s = math.cos(a), math.sin(a); n = 2.3
    cx = abs(c) ** (2 / n) * (1 if c >= 0 else -1); sz = abs(s) ** (2 / n) * (1 if s >= 0 else -1)
    return (w * cx + out * c, y, (zf if s >= 0 else zb) * sz + out * s - 0.004)
def hp(y, deg, out=0.0): return head_pt(y, math.radians(deg), out)

def build_head():
    n = 18; ys = [r[0] for r in HEAD_ROWS]
    loops = [[head_pt(y, j / n * TAU) for j in range(n)] for y in ys]
    sh = rings(loops, 'skin'); b = len(sh.v)
    sh.add([(0, 1.333, 0.030), (0, HEAD_TOP, -0.004)], [], 'skin')
    for j in range(n): sh.f.append((b, (j + 1) % n, j)); sh.s.append('skin'); sh.f.append((b + 1, (len(ys) - 1) * n + j, (len(ys) - 1) * n + (j + 1) % n)); sh.s.append('skin')
    head = make('head', sh, 11); obs = [head]
    for sx in (-1, 1):                                              # ears, set a little back
        e = ellipsoid((sx * 0.119, 1.470, -0.014), (0.014, 0.034, 0.023), 4, 6, 'skin'); obs.append(make('ear', e, 11))
    tree = bvh_of([head])
    def decal(name, pts, slot, out, flag=''):
        s2 = Shape(); c = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
        v = [(c[0], c[1], 0.4)] + [(p[0], p[1], 0.4) for p in pts]; f = [(0, 1 + i, 1 + (i + 1) % len(pts)) for i in range(len(pts))]
        s2.add(v, f, slot); project(s2, tree, (0, 0, -1), out); return make(name, s2, 11, flag=flag, outward=HEAD_C, weld=False)
    def oval(cx, cy, rx, ry, n=10, tilt=0.0):
        return [(cx + math.cos(t) * rx * math.cos(tilt) - math.sin(t) * ry * math.sin(tilt), cy + math.cos(t) * rx * math.sin(tilt) + math.sin(t) * ry * math.cos(tilt)) for t in [k / n * TAU for k in range(n)]]
    EX, EY = 0.049, R.EYE_Y
    for sx in (-1, 1):
        # tall eyes: the white, a dark iris with a light in it, and a heavy upper lash that ends in a flick
        white = [(sx * (EX + x), y + EY) for x, y in [(-0.024, 0.000), (-0.020, 0.021), (-0.006, 0.031), (0.010, 0.031), (0.023, 0.021), (0.027, 0.002), (0.021, -0.020), (0.005, -0.029), (-0.013, -0.025)]]
        obs.append(decal('eye_white', white, 'white', 0.0016, 'eye'))
        obs.append(decal('eye_iris', oval(sx * (EX - 0.002), EY - 0.001, 0.0160, 0.0245, 10), 'eye', 0.0030, 'eye'))
        obs.append(decal('eye_pupil', oval(sx * (EX - 0.002), EY - 0.003, 0.0075, 0.0125, 8), 'ink', 0.0040, 'eye'))
        obs.append(decal('eye_light', oval(sx * (EX - 0.002) + 0.0065, EY + 0.011, 0.0058, 0.0075, 6), 'white', 0.0050, 'eye'))
        lid = [(sx * (EX + x), EY + y) for x, y in [(-0.027, 0.010), (-0.020, 0.027), (-0.005, 0.037), (0.012, 0.037), (0.027, 0.026), (0.039, 0.024), (0.029, 0.016), (0.012, 0.028), (-0.005, 0.028), (-0.018, 0.019)]]
        obs.append(decal('eye_lid', lid, 'ink', 0.0044, 'eye'))
        obs.append(decal('blush', oval(sx * 0.074, 1.420, 0.020, 0.012, 8, sx * 0.25), 'blush', 0.0012))
    zf = head_at(1.432)[1]
    nose = Shape().add([(0, 1.452, zf - 0.005), (-0.010, 1.420, zf - 0.006), (0.010, 1.420, zf - 0.006), (0, 1.423, zf + 0.017)], [(0, 1, 3), (0, 3, 2), (1, 2, 3)], 'skin')
    obs.append(make('nose', nose, 11, outward=(0, 1.44, 0.0), smooth=True))
    mouth = [(-0.017, 1.391), (-0.008, 1.3865), (0.0, 1.385), (0.008, 1.3865), (0.017, 1.391), (0.010, 1.381), (0.0, 1.3785), (-0.010, 1.381)]
    obs.append(decal('mouth', mouth, 'mouth', 0.0015))
    mod('head', *obs)
    # brows are a module of their own: a stroke with a little attitude
    bro = []
    for sx in (-1, 1):
        pts = [(sx * x, y + R.EYE_Y) for x, y in [(0.018, 0.049), (0.038, 0.060), (0.060, 0.062), (0.080, 0.052), (0.078, 0.046), (0.059, 0.053), (0.039, 0.050), (0.020, 0.040)]]
        bro.append(decal('brow', pts, 'brows', 0.0030))
    mod('brows', *bro)
    return head

# ---------------------------------------------------------------- hair: a close cap, and over it locks that end in points
def blade(pts, w, th=0.013, slot='hair', blunt=0.0, root=0.7):
    """A lock of hair through pts: flat to the head, widest a third of the way along, drawn to a point (or, with blunt, cut square)."""
    loops = []; m = len(pts)
    for i, p in enumerate(pts):
        a = Vector(pts[max(0, i - 1)]); b = Vector(pts[min(m - 1, i + 1)]); t = (b - a).normalized(); P = Vector(p)
        nr = Vector((p[0] - HEAD_C[0], (p[1] - HEAD_C[1]) * 0.35, p[2] - HEAD_C[2])); nr = nr - t * nr.dot(t); nr = nr.normalized() if nr.length > 1e-6 else Vector((0, 0, 1))
        u = t.cross(nr).normalized(); f = i / (m - 1); k = lerp(root, 1.0, sstep(0.0, 0.3, f)) * lerp(1.0, blunt, sstep(0.4, 1.0, f) ** 1.3) + 0.03; h = th * (0.4 + 0.6 * k)
        loops.append([tuple(P + u * w * k), tuple(P + nr * h), tuple(P - u * w * k), tuple(P - nr * h * 0.5)])
    return rings(loops, slot, cap0=True, cap1=True)
def sweep(y0, d0, y1, d1, o0=0.014, o1=0.022, k=5, lift=0.0):
    """Points over the head from (height, bearing) to (height, bearing), standing off from o0 to o1."""
    return [hp(lerp(y0, y1, t), lerp(d0, d1, t), lerp(o0, o1, t) + lift * math.sin(math.pi * t)) for t in [i / (k - 1) for i in range(k)]]
def hang(y0, deg, y1, o0=0.014, o1=0.020, ymid=1.50, drift=(0.0, 0.0), k=3):
    """From the head at y0 down past where the jaw draws in: follows the head to ymid, then hangs."""
    top = [hp(lerp(y0, ymid, t), deg, lerp(o0, o1, t)) for t in (0, 0.5, 1)]; m = top[-1]
    return top + [(m[0] + drift[0] * t * t, lerp(ymid, y1, t), m[2] + drift[1] * t * t) for t in [i / k for i in range(1, k + 1)]]
def stand(y, deg, vec, w, th=0.016, bend=(0, 0, 0)):
    """A tuft that leaves the head: from a root on it, along vec."""
    r = hp(y, deg, 0.004); mid = (r[0] + vec[0] * 0.5 + bend[0], r[1] + vec[1] * 0.5 + bend[1], r[2] + vec[2] * 0.5 + bend[2])
    return blade([r, vlerp(r, mid, 0.5), mid, vlerp(mid, (r[0] + vec[0], r[1] + vec[1], r[2] + vec[2]), 0.55), (r[0] + vec[0], r[1] + vec[1], r[2] + vec[2])], w, th, root=0.85)
def hairline(style):
    brow = {'kid': 1.562, 'bob': 1.580, 'top': 1.566}.get(style, 1.572); nape = {'kid': 1.430, 'top': 1.425, 'spiky': 1.420}.get(style, 1.405)
    def line(a):
        s = math.sin(a)
        if s >= 0: return lerp(1.490, brow, sstep(0.22, 0.80, s)) - 0.040 * math.exp(-(((s - 0.30) / 0.10) ** 2))       # down a little before each ear
        return lerp(1.490, nape, sstep(0.0, 0.55, -s))
    return line
def hair_cap(style, n=30, rows=5):
    line = hairline(style); loops = []; top = HEAD_TOP + 0.012
    for i in range(rows + 1):
        t = i / rows; lp = []
        for j in range(n):
            a = j / n * TAU; y = lerp(HEAD_TOP - 0.008, line(a), 1 - (1 - t) ** 1.6)
            lp.append(head_pt(y, a, 0.003 if i == rows else lerp(0.014, 0.010, t) + 0.006 * max(0.0, -math.sin(a)) * (1 - t)))
        loops.append(lp)
    sh = rings(loops, 'hair'); b = len(sh.v); sh.add([(0, top, -0.010)], [], 'hair')
    for j in range(n): sh.f.append((b, (j + 1) % n, j)); sh.s.append('hair')
    return make('hair_' + style, sh, 11, outward=HEAD_C, paint='hair')

def fringe(spec, o1=0.024, blunt=0.0, th=0.013):
    """Locks over the brow: each (bearing at the root, bearing at the tip, height of the tip, half-width)."""
    sh = Shape()
    for d0, d1, y1, w in spec: sh.join(blade(sweep(1.630, d0, y1, d1, 0.012, o1, lift=0.006), w, th, blunt=blunt))
    return sh
def shock(lift=1.0):
    """The back of a head of loose hair: locks from the crown that stand away from the head as they fall, and a ragged nape."""
    sh = Shape()
    for d0, d1, y1, w, o in [(262, 250, 1.500, 0.046, 0.058), (278, 292, 1.495, 0.046, 0.060), (270, 270, 1.455, 0.050, 0.070), (222, 208, 1.470, 0.040, 0.048), (318, 332, 1.470, 0.040, 0.048),
                             (190, 182, 1.455, 0.032, 0.034), (350, 358, 1.455, 0.032, 0.034)]:
        sh.join(blade(sweep(1.628, d0, y1, d1, 0.010, o * lift, lift=0.010), w, 0.016))
    for d, y1, w in [(238, 1.385, 0.034), (270, 1.375, 0.036), (302, 1.385, 0.034)]: sh.join(blade(sweep(1.520, d, y1, d, 0.012, 0.040 * lift), w, 0.014))
    return sh
def build_hair():
    P = lambda name, sh, part=11, slot_paint='hair': make(name, sh, part, paint=slot_paint)
    for style in ('tail', 'spiky', 'top', 'bun', 'low', 'bob', 'kid', 'bald', 'curly'):
        obs = []
        if style == 'bald':                                         # a ring of hair from ear to ear, below a bare crown
            n = 26; loops = [[head_pt(y, math.pi * 0.93 + j / (n - 1) * math.pi * 1.14, out) for j in range(n)] for y, out in ((1.530, 0.003), (1.512, 0.016), (1.46, 0.018), (1.415, 0.015), (1.400, 0.003))]
            obs.append(make('hair_ring', rings(loops, 'hair', closed=False), 11, outward=HEAD_C, paint='hair'))
        else: obs.append(hair_cap(style))
        if style == 'tail':                                         # the wayfarer: a swept fringe, locks before the ears, a shock behind, and a tail tied high
            sh = fringe([(74, 50, 1.512, 0.033), (90, 76, 1.522, 0.036), (106, 108, 1.508, 0.034), (122, 138, 1.498, 0.032), (58, 30, 1.486, 0.030)])
            for d, dr in ((24, -0.010), (156, 0.010)): sh.join(blade(hang(1.600, d, 1.372, drift=(dr, 0.006)), 0.025, 0.013))
            sh.join(shock())
            obs.append(P('hair_locks', sh))
            obs.append(make('hair_tie', ellipsoid((0, 1.612, -0.128), (0.032, 0.030, 0.032), 5, 8, 'tie'), 11))
            path = [(0, 1.624, -0.150), (0, 1.650, -0.205), (0, 1.612, -0.275), (0, 1.530, -0.322), (0, 1.440, -0.338), (0, 1.360, -0.325)]
            obs.append(make('hair_tail', tube(path, [0.032, 0.050, 0.056, 0.046, 0.030, 0.005], 7, 'hair'), 14, paint='hair'))
        elif style == 'spiky':                                      # short and unruly: the fringe falls one way, the crown stands up
            sh = fringe([(106, 130, 1.515, 0.033), (90, 104, 1.525, 0.036), (74, 72, 1.510, 0.034), (58, 42, 1.500, 0.032), (122, 150, 1.490, 0.030)])
            for d, dr in ((22, -0.008), (158, 0.008)): sh.join(blade(hang(1.590, d, 1.410, drift=(dr, 0.004)), 0.022, 0.012))
            sh.join(shock(0.85))
            for d, vec, w in [(90, (0.020, 0.062, -0.030), 0.030), (40, (0.050, 0.050, -0.020), 0.028), (140, (-0.050, 0.050, -0.020), 0.028), (270, (0.0, 0.050, -0.062), 0.034), (200, (-0.040, 0.046, -0.050), 0.028), (340, (0.040, 0.046, -0.050), 0.028)]:
                sh.join(stand(1.628, d, vec, w, bend=(0, 0.012, 0)))
            obs.append(P('hair_locks', sh))
        elif style == 'top':                                        # combed back and tied in a knot on the crown
            sh = Shape()
            for d in (48, 69, 90, 111, 132): sh.join(blade(sweep(1.572, d, 1.640, 90 + (d - 90) * 0.45, 0.012, 0.014), 0.026, 0.011, blunt=0.7, root=0.9))
            for d in (20, 160): sh.join(blade(hang(1.570, d, 1.445), 0.020, 0.011))
            for d0, d1 in ((205, 232), (335, 308), (270, 270)): sh.join(blade(sweep(1.470, d0, 1.628, d1, 0.012, 0.014), 0.036, 0.011, blunt=0.7, root=0.9))
            obs.append(P('hair_locks', sh))
            knot = tube([(0, 1.640, -0.026), (0, 1.690, -0.040), (0, 1.736, -0.066), (0, 1.760, -0.100)], [0.026, 0.034, 0.030, 0.008], 8, 'hair')
            obs.append(P('hair_knot', knot)); obs.append(make('hair_tie', tube([(0, 1.648, -0.028), (0, 1.672, -0.034)], 0.031, 8, 'tie'), 11))
        elif style in ('bun', 'low'):                               # parted in the middle, drawn back past the temples
            sh = Shape()
            for sx in (-1, 1):
                d0, d1 = 90 + sx * 5, 90 + sx * 62; top = sweep(1.636, d0, 1.500, d1, 0.012, 0.020, k=6, lift=0.004); m = top[-1]
                sh.join(blade(top + [(m[0] - sx * 0.003, 1.452, m[2] - 0.004), (m[0] - sx * 0.010, 1.398 if style == 'low' else 1.420, m[2] - 0.010)], 0.046, 0.013, root=0.5))
                sh.join(blade(sweep(1.630, 90 + sx * 30, 1.470, 90 + sx * 100, 0.012, 0.016, k=5), 0.050, 0.011, blunt=0.6, root=0.6))
            obs.append(P('hair_locks', sh))
            if style == 'bun':
                obs.append(P('hair_bun', ellipsoid((0, 1.530, -0.168), (0.060, 0.056, 0.050), 6, 10, 'hair')))
                obs.append(make('hair_pin', tube([(-0.094, 1.556, -0.176), (0.094, 1.520, -0.176)], 0.007, 5, 'pin'), 11))
            else:                                                   # tied at the nape, and hanging down the back
                obs.append(make('hair_tie', ellipsoid((0, 1.392, -0.118), (0.030, 0.022, 0.028), 4, 8, 'tie'), 11))
                path = [(0, 1.410, -0.112), (0, 1.372, -0.132), (0, 1.300, -0.142), (0, 1.200, -0.150), (0, 1.110, -0.152), (0, 1.040, -0.146)]
                obs.append(make('hair_fall', tube(path, [0.026, 0.036, 0.040, 0.036, 0.024, 0.004], 7, 'hair', flat=1.25), 14, paint='hair'))
        elif style == 'bob':                                        # cut straight: a fringe to the brow, the sides to the jaw
            sh = fringe([(d, 90 + (d - 90) * 1.12, 1.536, 0.026) for d in (58, 74, 90, 106, 122)], o1=0.019, blunt=0.75, th=0.011)
            for d, w in ((28, 0.034), (4, 0.036), (340, 0.036), (152, 0.034), (176, 0.036), (200, 0.036)):
                sx = 1 if (d < 90 or d > 270) else -1; sh.join(blade(hang(1.612, d, 1.388, 0.012, 0.022, drift=(-sx * 0.014, 0.0)), w, 0.013, blunt=0.55))
            for d in (226, 255, 285, 314): sh.join(blade(hang(1.612, d, 1.386, 0.012, 0.022, drift=(0.0, 0.012)), 0.040, 0.013, blunt=0.55))
            obs.append(P('hair_locks', sh))
        elif style == 'kid':                                        # a short fringe, and two little knots
            sh = fringe([(70, 58, 1.530, 0.030), (90, 90, 1.540, 0.032), (110, 122, 1.530, 0.030)], o1=0.020)
            for sx in (-1, 1): sh.join(ellipsoid((sx * 0.094, 1.654, -0.030), (0.040, 0.040, 0.040), 5, 8, 'hair'))
            obs.append(P('hair_locks', sh))
            tie = Shape()
            for sx in (-1, 1): tie.join(tube([(sx * 0.074, 1.612, -0.028), (sx * 0.084, 1.632, -0.030)], 0.022, 7, 'tie'))
            obs.append(make('hair_tie', tie, 11))
        elif style == 'curly':                                      # a mop of loose curls: rounded lumps for the mass, open rings of hair over them
            mass = Shape(); curls = Shape(); k = 0
            rows = [(1.640, 6, 0, 360), (1.612, 9, 0, 360), (1.585, 12, 0, 360), (1.545, 9, 150, 390), (1.505, 8, 172, 368), (1.465, 7, 190, 350), (1.428, 5, 212, 328)]
            for ri, (y, n, d0, d1) in enumerate(rows):
                full = d1 - d0 == 360
                for i in range(n):
                    d = d0 + (d1 - d0) * ((i + 0.5 * (ri % 2)) / n if full else i / (n - 1)); k += 1; big = 1.0 - 0.10 * max(0, ri - 2)
                    c = hp(y, d, 0.020 * big); mass.join(ellipsoid(c, (0.036 * big, 0.031 * big, 0.036 * big), 4, 7, 'hair'))
                    o = (Vector(hp(y, d, 0.05)) - Vector(hp(y, d, 0.0))).normalized(); a = k * 2.4; up = Vector((0, 1, 0)); t = o.cross(up); t = t.normalized() if t.length > 1e-3 else Vector((1, 0, 0)); b = o.cross(t).normalized()
                    u = t * math.cos(a) + b * math.sin(a); m = Vector(hp(y, d, 0.044 * big)); R = (0.019 + 0.004 * math.sin(k * 1.7)) * big
                    pts = [tuple(m + u * R * math.cos(q) + (o * 0.55 + u.cross(o) * 0.8) * R * math.sin(q) + o * 0.004 * q) for q in [j / 6 * TAU * 0.86 for j in range(7)]]
                    curls.join(tube(pts, [0.006, 0.0095, 0.0105, 0.0105, 0.0095, 0.008, 0.003], 5, 'hair'))
            for d, y in ((62, 1.560), (78, 1.552), (94, 1.558), (110, 1.550), (124, 1.562)):       # a few fall over the brow
                c = hp(y, d, 0.022); mass.join(ellipsoid(c, (0.021, 0.019, 0.017), 4, 6, 'hair'))
            obs.append(P('hair_mass', mass)); obs.append(P('hair_curls', curls))
        mod('hair_' + style, *obs)
    # an old man's beard
    b = Shape().join(ellipsoid((0, 1.332, 0.060), (0.050, 0.056, 0.038), 5, 8, 'beard')); b.join(tube([(0, 1.310, 0.066), (0, 1.255, 0.082), (0, 1.200, 0.092)], [0.040, 0.030, 0.004], 6, 'beard'))
    mod('beard', make('beard', b, 11))

# ---------------------------------------------------------------- hats, and the Still One's hood and mask
def build_hats():
    # a wide straw hat, worn tipped back: a shallow cone with a darker underside and cords under the chin
    n = 20; tip = lambda p: rot_x(p, -0.16, 1.62)
    top = lathe([(0.335, 1.612), (0.235, 1.682), (0.105, 1.762), (0.0, 1.800)], n, 'straw', cz=-0.016, fn=lambda a, y: 1 + 0.012 * math.cos(a * 10)).moved(tip)
    under = lathe([(0.0, 1.748), (0.225, 1.660), (0.330, 1.605)], n, 'strawdark', cz=-0.016).moved(tip)
    rim = torus((0, 1.609, -0.016), 0.332, 0.008, n, 5, 'strawdark', axis='y').moved(tip)
    cords = Shape()
    for sx in (-1, 1): cords.join(tube([tip((sx * 0.13, 1.650, 0.02)), (sx * 0.098, 1.44, 0.070), (0, 1.336, 0.082)], 0.005, 4, 'strawdark'))
    mod('hat_straw', make('straw_top', top, 11, outward=(0, 1.5, 0), paint='straw'), make('straw_under', under, 11, outward=(0, 1.95, 0)), make('straw_rim', rim, 11), make('straw_cords', cords, 11))
    # a headband, knotted behind, with two tails
    yb = 1.566; m = 28; band = rings([[head_pt(yb - 0.020, j / m * TAU, 0.034) for j in range(m)], [head_pt(yb - 0.012, j / m * TAU, 0.042) for j in range(m)], [head_pt(yb + 0.012, j / m * TAU, 0.042) for j in range(m)], [head_pt(yb + 0.020, j / m * TAU, 0.034) for j in range(m)]], 'hat')
    knot = ellipsoid((0, yb, -0.172), (0.024, 0.022, 0.018), 4, 6, 'hat'); tails = Shape()
    for sx, ln in ((-1, 0.20), (1, 0.15)): tails.join(ribbon([(sx * 0.012, yb, -0.172), (sx * 0.035, yb - 0.04, -0.232), (sx * 0.05, yb - ln * 0.6, -0.292), (sx * 0.055, yb - ln, -0.322)], [0.016, 0.017, 0.015, 0.009], 'hat', across=(1, 0.2, 0), thick=0.006))
    mod('hat_band', make('band', band, 11, outward=HEAD_C), make('band_knot', knot, 11), make('band_tails', tails, 14))
    # a soft cap with a band
    m = 26; cap = rings([[head_pt(y, j / m * TAU, o) for j in range(m)] for y, o in ((1.568, 0.036), (1.596, 0.046), (1.624, 0.052), (1.642, 0.060))], 'hat'); b = len(cap.v); cap.add([(0, 1.716, -0.02)], [], 'hat')
    for j in range(m): cap.f.append((b, 3 * m + j, 3 * m + (j + 1) % m)); cap.s.append('hat')
    brim = rings([[head_pt(1.554, j / m * TAU, 0.040) for j in range(m)], [head_pt(1.576, j / m * TAU, 0.044) for j in range(m)]], 'strawdark')
    mod('hat_cap', make('cap', cap, 11, outward=HEAD_C), make('cap_band', brim, 11, outward=HEAD_C))
    # the Still One: a deep hood, and a pale blank plate with two lit slits
    n = 22; ys = [1.300, 1.345, 1.40, 1.46, 1.52, 1.575, 1.615, 1.640]; loops = [[head_pt(y, j / n * TAU, 0.032 + (0.034 if y < 1.36 else 0)) for j in range(n)] for y in ys]
    hood = rings(loops, 'hood'); b = len(hood.v); hood.add([(0, HEAD_TOP + 0.040, -0.02)], [], 'hood')
    for j in range(n): hood.f.append((b, (len(ys) - 1) * n + j, (len(ys) - 1) * n + (j + 1) % n)); hood.s.append('hood')
    hood_ob = make('hood', hood, 11, outward=HEAD_C)
    drape = lathe([(0.170, 1.235), (0.135, 1.285), (0.094, 1.335)], 16, 'hood', cz=-0.02, sz=0.8)
    tree = bvh_of([hood_ob]); plate = Shape(); pts = [(math.cos(t) * 0.080 * (1 - 0.20 * max(0, -math.sin(t))), 1.478 + math.sin(t) * 0.104) for t in [k / 16 * TAU for k in range(16)]]
    plate.add([(0, 1.478, 0.4)] + [(x, y, 0.4) for x, y in pts], [(0, 1 + i, 1 + (i + 1) % 16) for i in range(16)], 'mask'); project(plate, tree, (0, 0, -1), 0.006)
    slits = Shape()
    for sx in (-1, 1): slits.join(box((sx * 0.038, 1.494, 0.0), (0.042, 0.011, 0.01), 'slit'))
    slits.moved(lambda p: (p[0], p[1] - abs(p[0]) * 0.12, head_pt(p[1], math.pi / 2 - p[0] * 2.4, 0.044)[2] + p[2]))
    mod('head_mask', hood_ob, make('hood_drape', drape, 0, outward=(0, 1.2, -0.02)), make('mask', plate, 11, outward=HEAD_C, weld=False), make('mask_slits', slits, 11, flag='glow'))

# ---------------------------------------------------------------- the body
TORSO = [(0.800, 0.128, 0.092), (0.840, 0.122, 0.089), (0.900, 0.116, 0.085), (0.980, 0.127, 0.092), (1.080, 0.150, 0.103), (1.170, 0.161, 0.099), (1.215, 0.149, 0.086), (1.245, 0.096, 0.070), (1.272, 0.058, 0.056)]
def torso_r(y):
    T = TORSO
    for i in range(len(T) - 1):
        if y <= T[i + 1][0]: t = max(0.0, (y - T[i][0]) / (T[i + 1][0] - T[i][0])); return lerp(T[i][1], T[i + 1][1], t), lerp(T[i][2], T[i + 1][2], t)
    return T[-1][1], T[-1][2]
def build_torso():
    n = 18; body = rings([ring((0, y, -0.004), rx, rz, n) for y, rx, rz in TORSO], 'robe', cap1=True)
    torso = make('torso', body, 0, outward=(0, 1.0, 0))
    neck = make('neck', tube([(0, 1.235, -0.010), (0, 1.300, -0.010), (0, 1.372, -0.010)], [0.043, 0.038, 0.040], 10, 'skin', cap0=False, cap1=False), 0, outward=(0, 1.30, -0.014))
    # the sash: a wide band, tied behind in a flat bow whose ends hang
    sash = rings([ring((0, y, -0.004), torso_r(y)[0] + o, torso_r(y)[1] + o, n) for y, o in ((0.842, 0.004), (0.858, 0.013), (0.890, 0.016), (0.922, 0.013), (0.938, 0.004))], 'sash')
    bow = Shape()
    for sx in (-1, 1):
        bow.join(ellipsoid((sx * 0.052, 0.905, -0.118), (0.052, 0.034, 0.020), 4, 8, 'sash').moved(lambda p, sx=sx: rot_y((p[0] - sx * 0.052, p[1], p[2] + 0.118), sx * 0.35)).moved(lambda p, sx=sx: (p[0] + sx * 0.052, p[1], p[2] - 0.118)))
        bow.join(ribbon([(sx * 0.018, 0.895, -0.112), (sx * 0.035, 0.82, -0.128), (sx * 0.046, 0.745, -0.132)], [0.020, 0.022, 0.017], 'sash', across=(1, 0, 0), thick=0.008))
    bow.join(ellipsoid((0, 0.902, -0.112), (0.024, 0.026, 0.020), 4, 6, 'sash'))
    def chest(x, y, out):                                           # the front of the torso at (x, y), stood off by `out`
        rx, rz = torso_r(y); return (x, y, (rz + out) * math.sqrt(max(0.03, 1 - (x / (rx + out)) ** 2)) - 0.004)
    def laid(pts, widths, slot, out):                               # a band of cloth lying on the chest, its edges turned in
        loops = []
        for (x, y), w in zip(pts, widths): loops.append([chest(x - w, y, 0.0005), chest(x - w, y, out), chest(x, y, out), chest(x + w, y, out), chest(x + w, y, 0.0005)])
        return rings(loops, slot, closed=False)
    under = rings([[chest(-w, y, 0.004), chest(0, y, 0.004), chest(w, y, 0.004)] for y, w in ((1.262, 0.042), (1.215, 0.028), (1.170, 0.014), (1.128, 0.001))], 'under', closed=False)
    lap_under = laid([(0.040, 1.262), (0.026, 1.215), (0.012, 1.170), (0.000, 1.130)], [0.016, 0.018, 0.018, 0.016], 'trim', 0.007)
    lap_over = laid([(-0.040, 1.262), (-0.024, 1.205), (0.004, 1.130), (0.034, 1.050), (0.058, 0.985), (0.074, 0.940)], [0.016, 0.019, 0.021, 0.022, 0.022, 0.021], 'trim', 0.011)
    band = lathe([(0.062, 1.252), (0.060, 1.276), (0.049, 1.292)], 14, 'trim', cz=-0.008)
    mod('torso', torso, neck, make('sash', sash, 0, outward=(0, 0.89, 0)))
    mod('knot', make('bow', bow, 0))
    mod('badge', make('badge', box((0.066, 1.130, 0.096), (0.050, 0.032, 0.010), 'white'), 0, smooth=False))                 # a plain cloth patch on the chest
    mod('collar', make('under', under, 0, outward=(0, 1.2, 0)), make('lapel_under', lap_under, 0, outward=(0, 1.1, 0)), make('lapel_over', lap_over, 0, outward=(0, 1.1, 0)), make('collar_band', band, 0, outward=(0, 1.27, -0.008)))
    # the front and back of a short robe hang free below the sash; the sides swing with the legs (see legs)
    flaps = Shape()
    for sz, zz in ((1, 0.086), (-1, -0.094)):
        flaps.join(ribbon([(0, 0.850, zz), (0, 0.760, zz + sz * 0.018), (0, 0.660, zz + sz * 0.030)], [0.078, 0.088, 0.098], 'robe', across=(1, 0, 0), thick=0.010))
        flaps.join(ribbon([(0, 0.676, zz + sz * 0.0305), (0, 0.656, zz + sz * 0.0335)], [0.100, 0.100], 'trim', across=(1, 0, 0), thick=0.013))
    mod('flaps', make('flaps', flaps, 0))
    # a sleeveless vest, open down the front
    g = 0.42; vn = 20; loops = []
    for y, o in ((0.790, 0.020), (0.90, 0.017), (1.00, 0.017), (1.10, 0.018), (1.19, 0.018), (1.238, 0.014)):
        rx, rz = torso_r(y); loops.append([(math.cos(a) * (rx + o), y, math.sin(a) * (rz + o) - 0.004) for a in [math.pi / 2 + g + j / (vn - 1) * (TAU - 2 * g) for j in range(vn)]])
    mod('vest', make('vest', rings(loops, 'vest', closed=False), 0, outward=(0, 1.0, 0), solidify=0.010))
    # an apron tied at the waist
    ap = ribbon([(0, 0.925, 0.094), (0, 0.84, 0.108), (0, 0.72, 0.126), (0, 0.600, 0.138)], [0.070, 0.084, 0.092, 0.094], 'apron', across=(1, 0, 0), thick=0.009)
    mod('apron', make('apron', ap, 0))

def build_arms():
    for sx, part in ((-1, 3), (1, 4)):
        P0 = (sx * SX, S, 0.0); P1 = (sx * 0.205, E, 0.0); P2 = (sx * HX, 0.745, 0.004); side = 'L' if sx < 0 else 'R'
        # the sleeve: full, open below the elbow, with a band at the cuff and shadow inside
        ax = lambda t: vlerp(P0, (sx * 0.208, 0.885, -0.004), t)
        loops = [ring(ax(t), r, r * k, 10, phase=0.3) for t, r, k in ((-0.065, 0.016, 1.0), (-0.030, 0.040, 1.0), (0.06, 0.055, 1.02), (0.30, 0.060, 1.05), (0.62, 0.066, 1.10), (0.85, 0.072, 1.16), (1.0, 0.076, 1.20))]
        sl = rings(loops, 'robe', cap0=True); cuff = rings([ring(ax(t), r, r * 1.2, 10, phase=0.3) for t, r in ((0.90, 0.0765), (1.0, 0.0805), (1.02, 0.078))], 'trim')
        inside = rings([ring(ax(1.0), 0.076, 0.091, 10, phase=0.3), ring(ax(0.86), 0.036, 0.038, 10, phase=0.3)], 'inside')
        fore = tube([(sx * 0.204, 0.985, 0.0), (sx * 0.209, 0.86, 0.002), P2], [0.042, 0.040, 0.033], 8, 'guards', cap0=True, cap1=True)
        hand = ellipsoid((sx * HX, 0.694, 0.006), (0.034, 0.050, 0.040), 5, 8, 'hand'); hand.join(ellipsoid((sx * (HX - 0.026), 0.708, 0.030), (0.014, 0.026, 0.016), 4, 6, 'hand'))
        mod('arm_' + side, make('sleeve', sl, part, outward=ax(0.5)), make('cuff', cuff, part, outward=ax(0.95)), make('sleeve_in', inside, part, outward=(sx * 0.208, 0.7, 0)), make('forearm', fore, part), make('hand', hand, part))

def foot(sx, part):
    x = sx * LX; out = []
    # a split-toed sock, on a straw sandal with a cord
    secs = [(-0.066, 0.030, 0.044), (-0.045, 0.040, 0.062), (0.0, 0.045, 0.066), (0.060, 0.047, 0.052), (0.110, 0.045, 0.040), (0.148, 0.034, 0.026)]
    loops = [[(x + math.cos(a) * w, 0.020 + (h * 0.5) * (1 + math.sin(a)) * (1.0 if math.sin(a) > -0.2 else 0.9), z) for a in [j / 8 * TAU for j in range(8)]] for z, w, h in secs]
    out.append(make('sock', rings(loops, 'shoes', cap0=True, cap1=True), part))
    out.append(make('sole', box((x, 0.011, 0.040), (0.108, 0.022, 0.250), 'sole'), part, bevel=0.006, smooth=False))
    cord = Shape()
    for s2 in (-1, 1): cord.join(tube([(x, 0.050, 0.118), (x + s2 * 0.030, 0.062, 0.070), (x + s2 * 0.048, 0.030, 0.010)], 0.0055, 4, 'strap'))
    out.append(make('cord', cord, part)); return out
def build_legs():
    for sx, part in ((-1, 1), (1, 2)):
        x = sx * LX; side = 'L' if sx < 0 else 'R'
        # trousers gathered below the knee, and wrappings down to the ankle
        tr = rings([ring((x, y, 0.0), r, r * 1.06, 8, phase=0.39) for y, r in ((0.815, 0.060), (0.76, 0.076), (0.66, 0.076), (0.56, 0.070), (0.48, 0.064), (0.44, 0.061), (0.40, 0.061), (0.36, 0.064), (0.335, 0.066), (0.315, 0.058))], 'legs', cap1=False)
        wr = rings([ring((x, y, 0.0), r, r * 1.04, 8, phase=0.39) for y, r in ((0.325, 0.055), (0.27, 0.058), (0.19, 0.050), (0.11, 0.041), (0.06, 0.040))], 'wraps')
        cf = rings([ring((x, y, 0.0), r, r * 1.04, 8, phase=0.39) for y, r in ((0.345, 0.058), (0.338, 0.069), (0.300, 0.067), (0.292, 0.057))], 'cuff')
        # the side of a short robe: it swings with the leg
        an = 9; sk = []
        for y, rx, rz in ((0.846, 0.124, 0.090), (0.800, 0.134, 0.097), (0.740, 0.154, 0.111), (0.680, 0.170, 0.123), (0.660, 0.176, 0.127)):
            arc = [(sx * math.cos(a) * rx, y, math.sin(a) * rz - 0.004) for a in [-math.pi / 2 * 0.80 + j / (an - 1) * math.pi * 0.80 for j in range(an)]]
            sk.append(arc + [(sx * 0.050, y, arc[-1][2] - 0.020), (sx * 0.050, y, arc[0][2] + 0.020)])
        skirt = rings(sk[:4], 'robe'); hem = rings(sk[3:], 'trim')
        mod('leg_' + side, make('trouser', tr, part, outward=(x, 0.55, 0)), make('wrap', wr, part, outward=(x, 0.2, 0)), make('cuff', cf, part, outward=(x, 0.32, 0)), *foot(sx, part))
        mod('skirt_' + side, make('skirt', skirt, part, outward=(sx * 0.07, 0.75, 0)), make('skirt_hem', hem, part, outward=(sx * 0.07, 0.67, 0)))
        # wide pleated trousers to the ankle, for those in long clothes
        def pleat(a, y): return 1 + 0.035 * math.cos(a * 5) * sstep(0.80, 0.30, y)
        hk = rings([ring((x * c, y, 0.0), rx, rz, 12, phase=0.2, fn=lambda a, y=y: pleat(a, y)) for y, c, rx, rz in ((0.870, 0.74, 0.062, 0.084), (0.80, 0.90, 0.080, 0.096), (0.70, 1.0, 0.086, 0.104), (0.58, 1.02, 0.088, 0.108), (0.48, 1.04, 0.089, 0.110), (0.42, 1.05, 0.090, 0.112), (0.36, 1.06, 0.092, 0.114), (0.26, 1.08, 0.097, 0.120), (0.15, 1.10, 0.104, 0.128), (0.115, 1.10, 0.106, 0.130))], 'legs')
        hk_in = rings([ring((x * 1.10, 0.125, 0.0), 0.103, 0.127, 12, phase=0.2), ring((x, 0.16, 0.0), 0.040, 0.040, 12, phase=0.2)], 'inside')
        ank = rings([ring((x, y, 0.0), r, r, 8, phase=0.39) for y, r in ((0.20, 0.042), (0.11, 0.040), (0.06, 0.040))], 'shoes')
        mod('hakama_' + side, make('hakama', hk, part, outward=(x, 0.5, 0)), make('hakama_in', hk_in, part, outward=(x, 0.6, 0)), make('ankle', ank, part, outward=(x, 0.1, 0)), *foot(sx, part))

# ---------------------------------------------------------------- what is worn over, and what is carried
def build_props():
    # the wayfarer's scarf: wound at the neck, two ends streaming behind
    wrap = lathe([(0.062, 1.262), (0.082, 1.285), (0.086, 1.318), (0.070, 1.345), (0.050, 1.352)], 14, 'scarf', cz=-0.012)
    tails = Shape()
    for x0, ln, w, dy in ((0.030, 0.52, 0.036, 0.10), (-0.028, 0.36, 0.030, 0.16)):
        pts = [(x0 * (1 + 0.6 * t), 1.318 - dy * t - 0.03 * math.sin(t * 3.1), -0.070 - ln * t) for t in [k / 6 for k in range(7)]]
        tails.join(ribbon(pts, [w * (1 - 0.25 * t) for t in [k / 6 for k in range(7)]], 'scarf', across=(1, 0, 0), thick=0.012))
    mod('scarf', make('scarf_wrap', wrap, 0, outward=(0, 1.30, -0.012)), make('scarf_tails', tails, 14))
    # a straw hat slung on the back
    ks = lathe([(0.245, 0.0), (0.16, 0.055), (0.0, 0.115)], 16, 'straw', fn=lambda a, y: 1 + 0.012 * math.cos(a * 10)); ku = lathe([(0.0, 0.085), (0.16, 0.04), (0.243, -0.006)], 16, 'strawdark')
    place = lambda p: (lambda q: (q[0], q[1] + 1.03, q[2] - 0.128))(rot_x(p, -1.30, 0.0))
    mod('kasa_back', make('kasa', ks.moved(place), 0, outward=(0, 1.03, 0.1), paint='straw'), make('kasa_under', ku.moved(place), 0, outward=(0, 1.03, -0.6)))
    mod('satchel', make('satchel', box((-0.150, 0.800, 0.045), (0.070, 0.110, 0.130), 'satchel'), 0, bevel=0.012), make('satchel_flap', box((-0.156, 0.842, 0.045), (0.074, 0.040, 0.138), 'strap'), 0, bevel=0.008))
    # a carrying basket
    bk = lathe([(0.092, 0.86), (0.108, 0.98), (0.128, 1.17)], 12, 'straw', cz=-0.205, fn=lambda a, y: 1 + 0.02 * math.cos(a * 12)); rimb = torus((0, 1.172, -0.205), 0.130, 0.010, 12, 5, 'strawdark', axis='y')
    greens = lathe([(0.0, 1.185), (0.10, 1.160), (0.124, 1.150)], 12, 'green', cz=-0.205); bottom = lathe([(0.0, 0.855), (0.092, 0.860)], 12, 'strawdark', cz=-0.205)
    mod('basket', make('basket', bk, 0, outward=(0, 1.0, -0.205), smooth=False, paint='straw'), make('basket_rim', rimb, 0), make('basket_greens', greens, 0, outward=(0, 0.5, -0.205)), make('basket_bottom', bottom, 0, outward=(0, 1.0, -0.205)))
    # in the right hand
    X = HX + 0.004
    cane = tube([(X - 0.03, HD + 0.055, 0.045), (X, HD + 0.065, 0.045), (X + 0.012, HD + 0.02, 0.05), (X + 0.012, 0.0, 0.15)], [0.014, 0.016, 0.016, 0.012], 6, 'wood')
    mod('cane', make('cane', cane, 8))
    hoe = tube([(X, HD, -0.26), (X, HD + 0.04, 0.76)], 0.014, 6, 'wood'); blade = box((X, HD - 0.045, 0.775), (0.150, 0.170, 0.022), 'iron')
    mod('tool_hoe', make('hoe', hoe, 9), make('hoe_blade', blade, 9, bevel=0.005, smooth=False))
    mod('tool_hammer', make('hammer', tube([(X, HD, -0.04), (X, HD + 0.03, 0.34)], 0.015, 6, 'wood'), 9), make('hammer_head', box((X, HD + 0.03, 0.355), (0.066, 0.150, 0.070), 'iron'), 9, bevel=0.008, smooth=False))
    mal = tube([(X - 0.085, HD + 0.03, 0.34), (X + 0.085, HD + 0.03, 0.34)], 0.058, 10, 'wood')
    mod('tool_mallet', make('mallet', tube([(X, HD, -0.04), (X, HD + 0.03, 0.34)], 0.016, 6, 'wood'), 9), make('mallet_head', mal, 9, sharp=40))
    def lantern(x, part, slot, name):
        pole = tube([(x, HD + 0.01, 0.02), (x, HD + 0.075, 0.36)], 0.010, 5, 'wood'); cord = tube([(x, HD + 0.075, 0.36), (x, HD - 0.02, 0.36)], 0.004, 4, 'ink')
        body = lathe(smooth_profile([(0.036, HD - 0.215), (0.085, HD - 0.165), (0.092, HD - 0.115), (0.085, HD - 0.065), (0.036, HD - 0.02)], 2), 10, slot, cx=x, cz=0.36, fn=lambda a, y: 1 + 0.03 * math.cos((y - HD) * 190))
        caps = lathe([(0.0, HD - 0.232), (0.046, HD - 0.222), (0.046, HD - 0.205)], 8, 'ink', cx=x, cz=0.36).join(lathe([(0.046, HD - 0.03), (0.046, HD - 0.012), (0.0, HD - 0.006)], 8, 'ink', cx=x, cz=0.36))
        mod(name, make('lan_pole', pole, part), make('lan_cord', cord, part), make('lan_body', body, part, flag='lit', outward=(x, HD - 0.115, 0.36)), make('lan_caps', caps, part, outward=(x, HD - 0.115, 0.36), smooth=False))
    lantern(X, 10, 'paper', 'lantern_R'); lantern(-X, 13, 'ember', 'lantern_L')
    # the hand bell, in the left hand
    bx = -X
    bell = lathe(smooth_profile([(0.082, HD - 0.230), (0.066, HD - 0.200), (0.050, HD - 0.145), (0.030, HD - 0.105), (0.0, HD - 0.094)], 2), 10, 'brass', cx=bx, cz=0.02)
    mod('bell', make('bell_handle', tube([(bx, HD - 0.01, 0.02), (bx, HD - 0.10, 0.02)], 0.012, 5, 'wood'), 15), make('bell', bell, 15, outward=(bx, HD - 0.20, 0.02)), make('bell_tongue', ellipsoid((bx, HD - 0.222, 0.02), (0.024, 0.024, 0.024), 4, 6, 'glow'), 15, flag='glow'))
    # the pilgrim's staff, and what crowns it
    SXp, SZ = X + 0.014, 0.052
    for name, top, r in (('staff', 1.82, 0.021), ('staff_long', 2.05, 0.022)):
        mod(name, make(name, tube([(SXp, 0.015, SZ), (SXp, top * 0.5, SZ), (SXp, top, SZ)], [r * 1.08, r, r * 0.9], 7, 'staff'), 12))
    top = 1.82
    for name, pairs in (('crown1', 1), ('crown3', 3)):
        cr = Shape().join(tube([(SXp, top - 0.03, SZ), (SXp, top + 0.035, SZ)], 0.029, 8, 'brass')).join(torus((SXp, top + 0.118, SZ), 0.076, 0.013, 14, 6, 'brass'))
        for k in range(pairs):
            for s2 in (-1, 1): cr.join(torus((SXp + s2 * 0.074, top + 0.070 - k * 0.042, SZ + (0.016 if k % 2 else -0.016)), 0.030, 0.0075, 9, 4, 'brass'))
        obs = [make(name, cr, 12)]
        if pairs > 1: obs.append(make('crown_gem', ellipsoid((SXp, top + 0.118, SZ), (0.034, 0.034, 0.034), 5, 8, 'glow'), 12, flag='glow'))
        mod(name, *obs)

# ---------------------------------------------------------------- arms: what the wayfarer may carry in place of the staff. All are held where the staff is held.
def build_weapons():
    X, Z = HX + 0.018, 0.052; S = 'steel'
    def blade(y0, y1, w0, back, th=0.007, tip=0.16, n=9, belly=0.0):
        """A single-edged blade from y0 to y1: its edge to the front, curving back by `back` at the point, drawn to a tip over the last `tip` of its length."""
        loops = []
        for i in range(n + 1):
            t = i / n; y = lerp(y0, y1, t); z = Z - back * t * t; k = 1.0 if t < 1 - tip else max(0.04, (1 - t) / tip); w = (w0 + belly * math.sin(math.pi * min(1.0, t / (1 - tip)))) * k
            loops.append([(X, y, z + w * 0.55), (X + th * (0.3 + 0.7 * k), y, z - w * 0.1), (X, y, z - w * 0.45), (X - th * (0.3 + 0.7 * k), y, z - w * 0.1)])
        return rings(loops, S, cap0=True, cap1=True)
    def pole(y0, y1, r=0.016, slot='wood'): return tube([(X, y0, Z), (X, (y0 + y1) / 2, Z), (X, y1, Z)], [r * 1.05, r, r * 0.95], 7, slot)
    def collar(y, r=0.024, h=0.05): return tube([(X, y, Z), (X, y + h, Z)], r, 8, 'brass')
    # katana: a wrapped grip, a round guard, a long blade with a slight curve
    grip = tube([(X, 0.585, Z), (X, 0.845, Z)], 0.019, 7, 'ink'); wrap = Shape()
    for k in range(5): wrap.join(tube([(X, 0.615 + k * 0.045, Z), (X, 0.633 + k * 0.045, Z)], 0.0215, 7, 'strap', cap0=False, cap1=False))
    guard = tube([(X, 0.846, Z), (X, 0.858, Z)], 0.046, 10, 'brass'); pommel = tube([(X, 0.570, Z), (X, 0.588, Z)], 0.022, 7, 'brass')
    mod('w_katana', make('katana_grip', grip, 12), make('katana_wrap', wrap, 12, outward=(X, 0.7, Z)), make('katana_guard', guard, 12, sharp=40), make('katana_pommel', pommel, 12), make('katana_blade', blade(0.862, 1.640, 0.034, 0.055), 12, sharp=30))
    # naginata: a long pole, a collar, a broad curved blade
    mod('w_naginata', make('nag_pole', pole(0.04, 1.60, 0.0165, 'ink'), 12), make('nag_bands', collar(1.56, 0.022, 0.035).join(collar(1.20, 0.020, 0.02)).join(collar(0.06, 0.021, 0.03)), 12), make('nag_guard', tube([(X, 1.602, Z), (X, 1.612, Z)], 0.036, 9, 'brass'), 12, sharp=40),
        make('nag_blade', blade(1.615, 2.200, 0.040, 0.130, belly=0.014), 12, sharp=30))
    # yari: a straight spear, the head a long leaf, a red tassel under it
    head = Shape(); n = 8
    loops = []
    for i in range(n + 1):
        t = i / n; y = lerp(1.800, 2.160, t); w = 0.030 * (math.sin(math.pi * min(1.0, 0.15 + t * 0.85)) ** 0.7) * (1 - t) ** 0.35 + 0.002; th = 0.009 * (1 - t * 0.8)
        loops.append([(X, y, Z + w), (X + th, y, Z), (X, y, Z - w), (X - th, y, Z)])
    head = rings(loops, S, cap0=True, cap1=True)
    tassel = ellipsoid((X, 1.715, Z), (0.034, 0.045, 0.034), 4, 8, 'strap')
    mod('w_yari', make('yari_pole', pole(0.04, 1.790, 0.0155), 12), make('yari_bands', collar(1.745, 0.021, 0.055).join(collar(0.05, 0.020, 0.03)), 12), make('yari_tassel', tassel, 12), make('yari_head', head, 12, sharp=30))
    # kanabo: a heavy club, eight-sided, studded with iron
    prof = [(0.560, 0.021), (0.860, 0.022), (0.900, 0.030), (1.250, 0.046), (1.600, 0.058), (1.640, 0.050)]
    club = rings([ring((X, y, Z), r, r, 8, phase=math.pi / 8) for y, r in prof], 'wood', cap0=True, cap1=True); studs = Shape()
    for row in range(5):
        y = 0.98 + row * 0.14; r = lerp(0.034, 0.057, (y - 0.90) / 0.70)
        for k in range(4): a = (k + (row % 2) * 0.5) * math.pi / 2 + math.pi / 4; studs.join(ellipsoid((X + math.cos(a) * r, y, Z + math.sin(a) * r), (0.014, 0.014, 0.014), 3, 5, 'iron'))
    hoops = Shape().join(tube([(X, 0.865, Z), (X, 0.895, Z)], 0.031, 8, 'iron', cap0=False, cap1=False)).join(tube([(X, 1.585, Z), (X, 1.615, Z)], 0.0595, 8, 'iron', cap0=False, cap1=False))
    kwrap = tube([(X, 0.590, Z), (X, 0.840, Z)], 0.0235, 7, 'ink', cap0=False, cap1=False)
    mod('w_kanabo', make('kanabo', club, 12, sharp=35), make('kanabo_studs', studs, 12), make('kanabo_hoops', hoops, 12, outward=(X, 1.2, Z)), make('kanabo_wrap', kwrap, 12, outward=(X, 0.7, Z)))
    # tessen: an iron war fan, open
    fan = Shape(); R0, RF, m = 0.10, 0.40, 10; py = 0.690
    for side, zz, slot in ((1, Z + 0.006, 'paper'), (-1, Z - 0.006, 'paper')):
        pts = []
        for i in range(m + 1): a = math.radians(-58 + 116 * i / m); pts.append(((X + math.sin(a) * R0, py + math.cos(a) * R0, zz), (X + math.sin(a) * RF * (1 + 0.02 * (i % 2)), py + math.cos(a) * RF * (1 + 0.02 * (i % 2)), zz + side * 0.004 * (i % 2))))
        v = [q for pr in pts for q in pr]; f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(m)]; fan.add(v, f, slot)
    sun = ellipsoid((X, py + 0.265, Z), (0.085, 0.085, 0.011), 3, 12, 'strap'); ribs = Shape()
    for i in range(0, m + 1, 2):
        a = math.radians(-58 + 116 * i / m); ribs.join(tube([(X, py - 0.02, Z), (X + math.sin(a) * RF * 1.03, py + math.cos(a) * RF * 1.03, Z)], 0.006 if 0 < i < m else 0.011, 4, S))
    pivot = ellipsoid((X, py - 0.02, Z), (0.022, 0.022, 0.016), 4, 6, 'brass')
    mod('w_tessen', make('tessen_leaf', fan, 12, outward=(X, py + 0.2, Z), weld=False, smooth=False), make('tessen_sun', sun, 12), make('tessen_ribs', ribs, 12), make('tessen_pivot', pivot, 12))
    # yumi: a tall bow, gripped a third of the way up, strung
    pts = []; n = 14
    for i in range(n + 1):
        t = i / n; y = lerp(0.060, 2.060, t); u = (y - 0.700) / (1.36 if y > 0.70 else 0.64); bend = 0.150 * (1 - u * u) - 0.045 * math.exp(-((abs(u) - 0.92) / 0.10) ** 2)
        pts.append((X, y, Z - 0.110 + bend))
    stave = tube(pts, [0.008] + [0.0125] * (n - 1) + [0.008], 6, 'wood'); string = tube([(pts[0][0], pts[0][1] + 0.01, pts[0][2]), (pts[-1][0], pts[-1][1] - 0.01, pts[-1][2])], 0.0028, 4, 'white')
    gripw = tube([(X, 0.640, Z + 0.036), (X, 0.770, Z + 0.039)], 0.0155, 6, 'strap', cap0=False, cap1=False); tips = Shape()
    for i in (1, 4, 8, 11): tips.join(tube([pts[i], vlerp(pts[i], pts[i + 1], 0.22)], 0.0138, 6, 'ink', cap0=False, cap1=False))
    mod('w_yumi', make('yumi_stave', stave, 12), make('yumi_string', string, 12), make('yumi_grip', gripw, 12, outward=(X, 0.7, Z + 0.04)), make('yumi_bands', tips, 12, outward=(X, 1.0, Z)))
    # a quiver across the back, for whoever carries the bow
    place = lambda p: (lambda q: (q[0] + 0.02, q[1] + 1.08, q[2] - 0.135))(rot_z(rot_x(p, -0.12, 0.0), 0.42))
    q = tube([(0, -0.26, 0), (0, 0.16, 0)], [0.040, 0.046], 8, 'satchel').moved(place); rim = tube([(0, 0.15, 0), (0, 0.175, 0)], 0.049, 8, 'strap').moved(place); fl = Shape()
    for dx, dz in ((0.014, 0.010), (-0.016, 0.004), (0.0, -0.016)):
        fl.join(tube([(dx, 0.16, dz), (dx, 0.30, dz)], 0.004, 4, 'wood')); fl.join(box((dx, 0.27, dz), (0.030, 0.07, 0.004), 'white')); fl.join(box((dx, 0.27, dz), (0.004, 0.07, 0.030), 'white'))
    mod('quiver', make('quiver', q, 0), make('quiver_rim', rim, 0), make('quiver_arrows', fl.moved(place), 0, smooth=False))

def rot_z(p, a):
    c, s = math.cos(a), math.sin(a); return (p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2])

def build_all():
    head = build_head(); build_hair(); build_hats(); build_torso(); build_arms(); build_legs(); build_props(); build_weapons()
    return MODULES
