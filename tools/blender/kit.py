# Modelling helpers for Kawabe's people. Shapes are written in the game's space (x to the figure's right as the game
# counts it, y up, z to the front, metres, feet at y = 0) and become Blender meshes (Z up, facing -Y; x is mirrored).
import bpy, bmesh, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TAU = math.tau
SLOTS = ['skin', 'hair', 'robe', 'trim', 'sash', 'legs', 'wraps', 'shoes', 'guards', 'under', 'tie', 'vest', 'apron', 'scarf', 'hat', 'straw', 'strawdark',
         'wood', 'brass', 'iron', 'paper', 'eye', 'white', 'blush', 'mouth', 'brows', 'inside', 'glow', 'mask', 'pin', 'beard', 'satchel', 'hood', 'slit', 'strap', 'green', 'ink', 'stone', 'hand', 'ember', 'staff', 'cuff', 'sole', 'steel']
PREVIEW = {'skin': (0.93, 0.76, 0.62), 'hair': (0.13, 0.10, 0.09), 'robe': (0.26, 0.35, 0.60), 'trim': (0.9, 0.86, 0.76), 'sash': (0.78, 0.18, 0.15), 'legs': (0.2, 0.26, 0.46), 'wraps': (0.9, 0.86, 0.76),
           'shoes': (0.95, 0.92, 0.84), 'straw': (0.70, 0.60, 0.35), 'strawdark': (0.4, 0.33, 0.2), 'wood': (0.5, 0.38, 0.26), 'brass': (0.92, 0.7, 0.27), 'iron': (0.5, 0.52, 0.56), 'paper': (0.97, 0.88, 0.66),
           'eye': (0.1, 0.07, 0.07), 'white': (1, 1, 1), 'blush': (1.0, 0.6, 0.55), 'mouth': (0.62, 0.26, 0.24), 'inside': (0.1, 0.12, 0.2), 'glow': (1.3, 0.9, 0.35), 'scarf': (0.82, 0.19, 0.16)}
FLAGS = {'': 0, 'eye': 1, 'lit': 2, 'glow': 3}                 # the game's .1 (an eye, which blinks), .4 and .7 (self-lit)

def g2b(p): return Vector((-p[0], -p[2], p[1]))
def b2g(v): return (-v[0], v[2], -v[1])
def sstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
def vlerp(a, b, t): return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))

_mats = {}
def material(slot):
    if slot not in _mats:
        m = bpy.data.materials.new('k_' + slot); c = PREVIEW.get(slot, (0.6, 0.6, 0.6)); m.diffuse_color = (min(1, c[0]), min(1, c[1]), min(1, c[2]), 1); _mats[slot] = m
    return _mats[slot]

class Shape:
    """Vertices and faces in game space, with a material slot per face. Shapes can be joined; make() turns one into a Blender object."""
    def __init__(self): self.v, self.f, self.s = [], [], []
    def add(self, verts, faces, slot):
        b = len(self.v); self.v += [tuple(p) for p in verts]; self.f += [tuple(b + i for i in f) for f in faces]; self.s += [slot] * len(faces); return self
    def join(self, other):
        b = len(self.v); self.v += other.v; self.f += [tuple(b + i for i in f) for f in other.f]; self.s += other.s; return self
    def moved(self, fn): self.v = [tuple(fn(p)) for p in self.v]; return self

# ---------------------------------------------------------------- primitives (each returns a Shape)
def rings(loops, slot, closed=True, cap0=False, cap1=False):
    """A skin over a list of loops (each a list of n points): the workhorse for limbs, robes, sleeves."""
    s = Shape(); n = len(loops[0]); verts = [p for lp in loops for p in lp]; faces = []
    for i in range(len(loops) - 1):
        for j in range(n if closed else n - 1):
            a = i * n + j; b = i * n + (j + 1) % n; c = (i + 1) * n + (j + 1) % n; d = (i + 1) * n + j; faces.append((a, b, c, d))
    if cap0: faces.append(tuple(range(n - 1, -1, -1)))
    if cap1: faces.append(tuple((len(loops) - 1) * n + j for j in range(n)))
    return s.add(verts, faces, slot)

def ring(c, rx, rz, n, y=None, phase=0.0, fn=None):
    """n points round an upright axis through c: an ellipse (rx across, rz front to back), optionally shaped by fn(angle) -> scale."""
    out = []
    for j in range(n):
        a = phase + j / n * TAU; k = fn(a) if fn else 1.0
        out.append((c[0] + math.cos(a) * rx * k, c[1] if y is None else y, c[2] + math.sin(a) * rz * k))
    return out

def lathe(prof, n, slot, cx=0.0, cz=0.0, sz=1.0, fn=None, cap0=False, cap1=False):
    """A surface of revolution about an upright axis: prof is [(radius, y), ...] from the bottom up. sz flattens it front to back."""
    return rings([ring((cx, y, cz), r, r * sz, n, fn=(lambda a, y=y: fn(a, y)) if fn else None) for r, y in prof], slot, cap0=cap0, cap1=cap1)

def smooth_profile(prof, steps):
    """Catmull-Rom through a profile [(r, y)], so a few control points make a soft curve."""
    out = []
    for i in range(len(prof) - 1):
        p0 = prof[max(0, i - 1)]; p1 = prof[i]; p2 = prof[i + 1]; p3 = prof[min(len(prof) - 1, i + 2)]
        for k in range(steps):
            t = k / steps; t2 = t * t; t3 = t2 * t
            out.append(tuple(0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3) for d in range(2)))
    out.append(tuple(prof[-1])); return out

def tube(path, radii, n, slot, cap0=True, cap1=True, flat=1.0, phase=0.0):
    """A round limb along a path of points; radii per point. flat squeezes it along the path's side axis."""
    loops = []
    for i, p in enumerate(path):
        a = Vector(path[max(0, i - 1)]); b = Vector(path[min(len(path) - 1, i + 1)]); t = (b - a).normalized()
        ref = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0)); u = t.cross(ref).normalized(); w = t.cross(u).normalized()
        r = radii[i] if isinstance(radii, (list, tuple)) else radii
        loops.append([tuple(Vector(p) + (u * math.cos(phase + j / n * TAU) * r * flat + w * math.sin(phase + j / n * TAU) * r)) for j in range(n)])
    return rings(loops, slot, cap0=cap0, cap1=cap1)

def ellipsoid(c, r, la, lo, slot, t0=0.0, t1=math.pi):
    """An ellipsoid, or the band of one between two latitudes measured from the top."""
    s = Shape(); verts = []; faces = []; top = t0 <= 1e-6; bot = t1 >= math.pi - 1e-6; rows = []
    for i in range(la + 1):
        th = t0 + (t1 - t0) * i / la
        if (i == 0 and top) or (i == la and bot): rows.append([len(verts)]); verts.append((c[0], c[1] + math.cos(th) * r[1], c[2])); continue
        row = []
        for j in range(lo):
            ph = j / lo * TAU; row.append(len(verts)); verts.append((c[0] + math.sin(th) * math.cos(ph) * r[0], c[1] + math.cos(th) * r[1], c[2] + math.sin(th) * math.sin(ph) * r[2]))
        rows.append(row)
    for i in range(la):
        A, B = rows[i], rows[i + 1]
        for j in range(lo):
            k = (j + 1) % lo
            if len(A) == 1: faces.append((A[0], B[k], B[j]))
            elif len(B) == 1: faces.append((A[j], A[k], B[0]))
            else: faces.append((A[j], A[k], B[k], B[j]))
    return s.add(verts, faces, slot)

def box(c, size, slot):
    x, y, z = size[0] / 2, size[1] / 2, size[2] / 2
    v = [(c[0] + sx * x, c[1] + sy * y, c[2] + sz * z) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    return Shape().add(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], slot)

def torus(c, R, r, n, m, slot, axis='z'):
    """A ring: axis names the direction it faces (z: it stands across the front-to-back axis; y: it lies flat)."""
    loops = []
    for i in range(n):
        a = i / n * TAU; lp = []
        for j in range(m):
            b = j / m * TAU; rr = R + math.cos(b) * r; h = math.sin(b) * r
            lp.append((c[0] + math.cos(a) * rr, c[1] + math.sin(a) * rr, c[2] + h) if axis == 'z' else (c[0] + math.cos(a) * rr, c[1] + h, c[2] + math.sin(a) * rr))
        loops.append(lp)
    loops.append(loops[0]); return rings(loops, slot)

def cubesphere(c, r, n, slot, shape=None):
    """A sphere with even quads and no poles (a cube, cut n times and blown round): the head starts here. shape(d) -> scale along direction d."""
    verts = {}; out = []; faces = []
    def vid(p):
        k = (round(p[0], 6), round(p[1], 6), round(p[2], 6))
        if k not in verts:
            d = Vector(p).normalized(); k2 = shape(d) if shape else 1.0; verts[k] = len(out); out.append((c[0] + d.x * r[0] * k2, c[1] + d.y * r[1] * k2, c[2] + d.z * r[2] * k2))
        return verts[k]
    def tanmap(t): return math.tan(t * math.pi / 4)                 # evens out the quads
    for ax in range(3):
        for sgn in (-1, 1):
            for i in range(n):
                for j in range(n):
                    quad = []
                    for (di, dj) in ((0, 0), (1, 0), (1, 1), (0, 1)):
                        u = tanmap((i + di) / n * 2 - 1); w = tanmap((j + dj) / n * 2 - 1); p = [0, 0, 0]; p[ax] = sgn; p[(ax + 1) % 3] = u; p[(ax + 2) % 3] = w; quad.append(vid(tuple(p)))
                    faces.append(tuple(quad if sgn > 0 else quad[::-1]))
    return Shape().add(out, faces, slot)

def ribbon(pts, widths, slot, across=(1, 0, 0), thick=0.0):
    """A strip through pts, of the given half-widths, lying across the direction `across`. thick > 0 makes it a slab."""
    A = Vector(across).normalized(); top = []; bot = []
    for i, p in enumerate(pts):
        w = widths[i] if isinstance(widths, (list, tuple)) else widths; P = Vector(p); top.append(tuple(P - A * w)); bot.append(tuple(P + A * w))
    if thick <= 0: return rings([top, bot] if False else [[top[i], bot[i]] for i in range(len(pts))], slot, closed=False)
    a = Vector(pts[min(1, len(pts) - 1)]) - Vector(pts[0]); nrm = a.cross(A).normalized() * (thick / 2); loops = []
    for i in range(len(pts)): t = Vector(top[i]); b = Vector(bot[i]); loops.append([tuple(t + nrm), tuple(b + nrm), tuple(b - nrm), tuple(t - nrm)])
    return rings(loops, slot, cap0=True, cap1=True)

# ---------------------------------------------------------------- Blender objects
ALL = []                                                            # every piece made, in order
def make(name, shape, part, flag='', smooth=True, sharp=None, subsurf=0, solidify=0.0, inner=None, bevel=0.0, outward=None, paint=None, module=None, weld=True):
    """One piece of a figure. part: the game's body part; flag: eye/lit/glow; sharp: edges over this angle stay crisp;
    solidify: cloth thickness (inner names the slot of the inside faces); outward: 'closed' (default) or a point the faces look away from."""
    slots = []
    for s in shape.s:
        if s not in slots: slots.append(s)
    if inner and inner not in slots: slots.append(inner)
    me = bpy.data.meshes.new(name); bm = bmesh.new(); vs = [bm.verts.new(g2b(p)) for p in shape.v]
    for f, s in zip(shape.f, shape.s):
        try: face = bm.faces.new([vs[i] for i in f][::-1]); face.material_index = slots.index(s); face.smooth = smooth
        except ValueError: pass                                         # a face laid twice
    if weld: bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
    bm.normal_update()
    if outward is None: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    else:
        o = g2b(outward)
        for face in bm.faces:
            if face.normal.dot(face.calc_center_median() - o) < 0: face.normal_flip()
    if sharp is not None:
        lim = math.radians(sharp)
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.link_faces[0].normal.angle(e.link_faces[1].normal, 0) > lim: e.smooth = False
    bm.to_mesh(me); bm.free()
    for s in slots: me.materials.append(material(s))
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    if solidify:
        m = ob.modifiers.new('cloth', 'SOLIDIFY'); m.thickness = solidify; m.offset = -1.0; m.use_rim = True; m.use_even_offset = True
        if inner: m.material_offset = slots.index(inner) - 0 if len(set(shape.s)) == 1 else 0; m.material_offset_rim = 0
    if subsurf: m = ob.modifiers.new('smooth', 'SUBSURF'); m.levels = subsurf; m.render_levels = subsurf
    if bevel: m = ob.modifiers.new('soften', 'BEVEL'); m.width = bevel; m.segments = 2; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(40)
    ob['part'] = float(part); ob['flag'] = flag; ob['paint'] = paint or ''; ob['module'] = module or ''; ob['slots'] = ','.join(slots)
    ALL.append(ob); return ob

def evaluated(ob):
    """The piece as it will be exported: modifiers applied, triangles, a normal per corner."""
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg); me.calc_loop_triangles()
    return me

def bvh_of(objs):
    verts = []; tris = []
    for ob in objs:
        me = evaluated(ob); b = len(verts); verts += [v.co.copy() for v in me.vertices]; tris += [tuple(b + i for i in t.vertices) for t in me.loop_triangles]; bpy.data.meshes.remove(me)
    return BVHTree.FromPolygons(verts, tris, all_triangles=True)

def project(shape, target, toward=(0, 0, -1), out=0.004, start=0.6):
    """Lay a flat shape on a surface: each point travels along `toward` (game space) until it meets the target, then stands off by `out`."""
    tree = target if isinstance(target, BVHTree) else bvh_of([target]); d = g2b(toward).normalized(); res = []
    for p in shape.v:
        o = g2b(p) - d * start; hit = tree.ray_cast(o, d, start * 2)
        if hit[0] is None: raise RuntimeError('a point of a decal missed the surface it was to lie on: %r' % (p,))
        else: res.append(b2g(hit[0] + hit[1] * out))
    shape.v = res; return shape
