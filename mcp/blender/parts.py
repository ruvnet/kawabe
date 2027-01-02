# A model is a list of parts. Each part is a shape with a size, a place, a turn and a paint. Measures are metres in the game's own frame: x to the right, y up, z towards whoever looks at its front.
import bpy, bmesh, math, random
from mathutils import Matrix, Vector, Euler, noise

TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))      # y up to z up. Blender's glTF writer turns it back

def _box(bm, s, o): bmesh.ops.create_cube(bm, size=1); _scale(bm, s)
def _scale(bm, s): bmesh.ops.transform(bm, matrix=Matrix.Diagonal((s[0], s[1], s[2], 1)), verts=bm.verts)
def _up(bm): bmesh.ops.transform(bm, matrix=Matrix.Rotation(-math.pi / 2, 4, 'X'), verts=bm.verts)      # Blender's cones stand along z: stand them along y
def _cone(bm, s, o):
    if o['rings'] > 1: k = int(o['rings']); return _lathe(bm, s, {**o, 'profile': [[(1 + (o['top'] - 1) * i / k) / 2, i / k - .5] for i in range(k + 1)]}) or _scale(bm, s)      # rings: cut across its length, so that it can bend when it is rigged
    bmesh.ops.create_cone(bm, cap_ends=True, segments=o['sides'], radius1=.5, radius2=.5 * o['top'], depth=1); _up(bm); _scale(bm, s)
def _ball(bm, s, o): bmesh.ops.create_uvsphere(bm, u_segments=o['sides'], v_segments=max(6, o['sides'] // 2), radius=.5); _up(bm); _scale(bm, s)
def _ring(bm, rings, close=True, caps=True):      # skin over rings of points
    V = [[bm.verts.new(p) for p in r] for r in rings]; n = len(V[0])
    for a, b in zip(V, V[1:]):
        for i in range(n if close else n - 1):
            q = [a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]]
            if len({v.index if v.index >= 0 else id(v) for v in q}) == 4: bm.faces.new(q)
    if caps and close: bm.faces.new(V[0][::-1]); bm.faces.new(V[-1])
def _torus(bm, s, o):      # s: across, thickness of the ring, across
    n, m, r = max(12, o['sides']), 10, s[1] / 2; R = s[0] / 2 - r
    rings = [[((R + r * math.cos(b)) * math.cos(a), r * math.sin(b), (R + r * math.cos(b)) * math.sin(a) * s[2] / s[0]) for b in (j / m * math.tau for j in range(m))] for a in (i / n * math.tau for i in range(n))]; _ring(bm, rings + [rings[0]], caps=False); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
def _loft(bm, s, o):      # sections: [[[x, y, z], ...], ...], the same number of points in each: a skin over them, shut at both ends. For hulls and other long curved things
    _ring(bm, [[tuple(p) for p in r] for r in o['sections']]); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
def _lathe(bm, s, o):      # profile: [[radius, height], ...] from the foot up, in metres
    n = o['sides']; P = o['profile']; _ring(bm, [[(max(r, 1e-4) * math.cos(a), y, -max(r, 1e-4) * math.sin(a)) for a in (i / n * math.tau for i in range(n))] for r, y in P])
def _slab(bm, s, o):      # outline: [[x, y], ...] anticlockwise, in metres; s[2] is how thick
    f = bm.faces.new([bm.verts.new((x, y, -s[2] / 2)) for x, y in o['outline']]); g = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, 0, s[2]), verts=[v for v in g['geom'] if isinstance(v, bmesh.types.BMVert)])
def _tube(bm, s, o):      # path: [[x, y, z], ...]; s[0] is how thick, and s[1] (if given) how thick at its end
    P = [Vector(p) for p in o['path']]; L = []
    for i in range(len(P) - 1):      # a smooth way through the points
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for k in range(o['smooth']): t = k / o['smooth']; L.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    L.append(P[-1]); n = o['sides']; r0, r1 = s[0] / 2, s[1] / 2; up = Vector((0, 1, 0)); rings = []; side = None
    for i, p in enumerate(L):
        d = (L[min(i + 1, len(L) - 1)] - L[max(i - 1, 0)]).normalized(); side = (side - d * side.dot(d)).normalized() if side else (d.cross(up if abs(d.y) < .9 else Vector((1, 0, 0)))).normalized(); w = side.cross(d); r = r0 + (r1 - r0) * i / (len(L) - 1); rings.append([p + (side * math.cos(a) + w * math.sin(a)) * r for a in (j / n * math.tau for j in range(n))])
    _ring(bm, rings)
def _roof(bm, s, o):      # s: along the ridge, height, across; lift: how far the corners sweep up; hip: how much shorter the ridge is than the eaves (0: a plain gable)
    nx, nz, lift, hip, th = 14, 8, o['lift'], o['hip'], o['thick']; W, H, D = s; top, low = [], []
    for j in range(-nz, nz + 1):
        v = j / nz; a = abs(v); row, und = [], []
        for i in range(-nx, nx + 1):
            u = i / nx; half = W / 2 * (1 - hip * (1 - a)); x = u * half; fall = 1 - (1 - a) ** 1.35 if o['sweep'] else a; y = H * (1 - fall) + lift * (abs(u) ** 3) * a ** 2; row.append(bm.verts.new((x, y, v * D / 2))); und.append(bm.verts.new((x, y - th, v * D / 2)))
        top.append(row); low.append(und)
    for G, flip in ((top, False), (low, True)):
        for r, q in zip(G, G[1:]):
            for i in range(2 * nx): f = [r[i], q[i], q[i + 1], r[i + 1]]; bm.faces.new(f[::-1] if flip else f)
    rim = lambda A, B: [bm.faces.new((A[i], A[i + 1], B[i + 1], B[i])) for i in range(len(A) - 1)]; rim(top[0], low[0]); rim(low[-1], top[-1]); rim([r[0] for r in low], [r[0] for r in top]); rim([r[-1] for r in top], [r[-1] for r in low])
def _hipped(bm, s, o):      # four slopes. s: width and depth at the eaves, height between; ridge: how long and how wide it is at the top (a width leaves room for a wall or a second roof); lift: how far the corners sweep up
    n, m, lift, th = 12, 9, o['lift'], o['thick']; W, H, D = s[0] / 2, s[1], s[2] / 2; rx, rz = (v / 2 for v in o['ridge']); rx, rz = max(rx, .02), max(rz, .02); rings = []
    for under in (0, 1):
        for j in range(m + 1):
            t = j / m; x, z = W + (rx - W) * t, D + (rz - D) * t; y = H * (t ** 1.4 if o['sweep'] else t); row = []
            for a, b, c, d in ((-1, 1, 1, 1), (1, 1, 1, -1), (1, -1, -1, -1), (-1, -1, -1, 1)):
                for i in range(n): u = i / n; k = abs(2 * u - 1); row.append(bm.verts.new(((a + (c - a) * u) * x, y + lift * k ** 3.2 * (1 - t) ** 2 - under * th, (b + (d - b) * u) * z)))
            rings.append(row)
    N = 4 * n; skin = lambda A, B, flip: [bm.faces.new([A[i], A[(i + 1) % N], B[(i + 1) % N], B[i]][::-1 if flip else 1]) for i in range(N)]
    for j in range(m): skin(rings[j], rings[j + 1], False); skin(rings[m + 1 + j], rings[m + 2 + j], True)
    skin(rings[m + 1], rings[0], False); bm.faces.new(rings[m]); bm.faces.new(rings[-1][::-1])
def _rock(bm, s, o):
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=.5); k = Vector((o['seed'] * 7.3, o['seed'] * 3.1, 0)); cut = random.Random(o['seed']); planes = [(Vector((cut.gauss(0, 1), cut.gauss(0, 1), cut.gauss(0, 1))).normalized(), .30 + .14 * cut.random()) for _ in range(9)]
    for v in bm.verts:
        p = v.co.copy()
        for n, d in planes: h = p.dot(n) - d; p -= n * max(0, h) * .85
        v.co = p * (1 + .22 * noise.fractal(p * 2.2 + k, .9, 2, 4)) + p.normalized() * .018 * noise.noise(p * 14 + k)
    _scale(bm, s)
SHAPES = {'box': _box, 'cylinder': _cone, 'cone': _cone, 'ball': _ball, 'ring': _torus, 'lathe': _lathe, 'loft': _loft, 'slab': _slab, 'tube': _tube, 'roof': _roof, 'hip-roof': _hipped, 'rock': _rock}
DEFAULT = dict(ridge=(1, 0), rings=1, sides=24, top=1.0, smooth=6, seed=1, lift=.25, hip=.0, thick=.12, sweep=True)

def place(q):
    r = Euler([math.radians(a) for a in q.get('turn', (0, 0, 0))], 'XYZ').to_matrix().to_4x4(); return Matrix.Translation(Vector(q.get('at', (0, 0, 0)))) @ r

def build(q, paints, name):
    sh = q['shape']
    if sh not in SHAPES: raise ValueError(f'no such shape: {sh}. There are: ' + ', '.join(SHAPES))
    o = {**DEFAULT, **{k: v for k, v in q.items() if k in ('rings', 'sides', 'top', 'smooth', 'seed', 'lift', 'hip', 'ridge', 'thick', 'sweep', 'profile', 'outline', 'path', 'sections')}}; o['sides'] = max(3, min(96, int(o['sides'])))
    if sh == 'cone' and 'top' not in q: o['top'] = 0.0
    need = {'lathe': 'profile', 'slab': 'outline', 'tube': 'path', 'loft': 'sections'}.get(sh)
    if need and not o.get(need): raise ValueError(f'a {sh} needs "{need}"')
    s = list(q.get('size', (1, 1, 1))); s += [s[-1]] * (3 - len(s)); bm = bmesh.new(); SHAPES[sh](bm, s, o)
    if q.get('taper'):      # how wide its top is, as a share of its foot
        lo, hi = min(v.co.y for v in bm.verts), max(v.co.y for v in bm.verts)
        for v in bm.verts: k = 1 + (q['taper'] - 1) * (v.co.y - lo) / max(1e-6, hi - lo); v.co.x *= k; v.co.z *= k
    if q.get('bend'):      # bows its length up in the middle by so many metres (along x)
        if sh == 'box': bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.x - e.verts[1].co.x) > 1e-4], cuts=14)
        half = max(abs(v.co.x) for v in bm.verts)
        for v in bm.verts: v.co.y += q['bend'] * (1 - (v.co.x / half) ** 2)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(paints(q.get('paint', 'wood')))
    smooth = q.get('smooth_shade', sh not in ('box', 'slab'))
    for p in me.polygons: p.use_smooth = smooth
    spots = [Matrix()]
    if q.get('repeat'): n, st = int(q['repeat']['count']), Vector(q['repeat']['step']); spots = [Matrix.Translation(st * i) for i in range(min(n, 200))]
    if q.get('ring'): n, R = int(q['ring']['count']), q['ring'].get('radius', 0); spots = [Matrix.Rotation(i / n * math.tau, 4, 'Y') @ Matrix.Translation((0, 0, R)) for i in range(min(n, 200))]
    at = place(q); all_ = [(sp @ at) if q.get('ring') is None else (sp @ at) for sp in spots]
    for ax in q.get('mirror', ''): k = Matrix.Diagonal([-1 if ax == c else 1 for c in 'xyz'] + [1]); all_ += [k @ m for m in all_]
    objs = []
    for i, m in enumerate(all_):
        ob = bpy.data.objects.new(f'{name}.{i:03d}', me.copy() if m.determinant() < 0 else me); bpy.context.collection.objects.link(ob)
        if m.determinant() < 0: ob.data.transform(TO_BLENDER @ m); ob.data.flip_normals()
        else: ob.matrix_world = TO_BLENDER @ m
        if q.get('bevel', .012 if sh in ('box', 'slab', 'cylinder') else 0) > 0: b = ob.modifiers.new('edge', 'BEVEL'); b.width = q.get('bevel', .012); b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40); b.harden_normals = False
        objs.append(ob)
    return objs

def cut(objs, holes):      # takes the shapes in `holes` out of the objects
    for ob in objs:
        for h in holes: m = ob.modifiers.new('hole', 'BOOLEAN'); m.object = h; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
