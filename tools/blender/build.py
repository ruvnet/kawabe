# Build Kawabe's people in headless Blender: rig, actions, (and, further down, the models). Writes js/actions.js.
import bpy, sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import rig as R, actions as A
GAME = os.path.dirname(os.path.dirname(HERE))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene; scene.render.fps = R.FPS
rig = R.build_rig(scene)

# ---- check that every channel turns its bone the way the game's shader will (so the numbers mean the same in both)
def probe(ch, value=0.5):
    _, bname, prop, idx, sign = R.CHANNELS[R.NAMES.index(ch)]
    for pb in rig.pose.bones: pb.rotation_euler = (0, 0, 0); pb.location = (0, 0, 0)
    pb = rig.pose.bones[bname]
    if prop == 'rot': pb.rotation_euler[idx] = value * sign
    else: pb.location[idx] = value * sign
    bpy.context.view_layer.update()
    return {b.name: (b.head.copy(), b.tail.copy(), b.matrix.copy()) for b in rig.pose.bones}
rest = probe('hipL', 0.0)
def moved(ch, bone, end, axis):
    p = probe(ch); i = 'xyz'.index(axis); a = rest[bone][0 if end == 'head' else 1][i]; b = p[bone][0 if end == 'head' else 1][i]; return b - a
checks = [   # channel, bone, which end, axis, expected sign of the move for a positive channel value (Blender axes: +Y is behind, +X is the figure's left)
    ('hipL', 'shin.L', 'head', 'y', +1), ('kneeL', 'shin.L', 'tail', 'y', -1), ('shL', 'forearm.L', 'head', 'y', +1), ('elR', 'forearm.R', 'tail', 'y', -1),
    ('abL', 'forearm.L', 'head', 'x', +1), ('abR', 'forearm.R', 'head', 'x', -1), ('lean', 'head', 'head', 'y', -1), ('twist', 'upper_arm.L', 'head', 'y', -1),
    ('nod', 'head', 'tail', 'y', -1), ('tilt', 'head', 'tail', 'x', +1), ('bend', 'head', 'head', 'x', +1), ('drop', 'root', 'head', 'z', -1), ('fwd', 'root', 'head', 'y', -1),
    ('spreadL', 'shin.L', 'head', 'x', +1), ('spreadR', 'shin.R', 'head', 'x', -1), ('wrist', 'prop.R', 'tail', 'y', -1), ('side', 'root', 'head', 'x', -1),
]
bad = []
for ch, bone, end, axis, want in checks:
    d = moved(ch, bone, end, axis)
    if d * want <= 1e-6: bad.append((ch, round(d, 4), want))
p = probe('turn'); fz = p['head'][2].col[2]          # the head's local Z points to the front; a positive turn swings it towards the figure's right (-X here)
if not fz.x < -1e-6: bad.append(('turn', round(fz.x, 4), -1))
probe('hipL', 0.0)
print('rig check:', 'all %d channels turn the right way' % (len(checks) + 1) if not bad else 'WRONG SIGNS %s' % bad)
if bad: sys.exit(1)

clips = A.make_actions(rig)
for c in clips: c.bake()
out = R.export_actions(clips, os.path.join(GAME, 'js', 'actions.js'))
print('actions:', len(clips), 'clips,', sum(c['n'] for c in out['clips'].values()), 'frames,', os.path.getsize(os.path.join(GAME, 'js', 'actions.js')), 'bytes')
for name, c in out['clips'].items(): print('  %-13s %3d frames %s %s' % (name, c['n'], 'loop' if c['loop'] else '    ', c['note']))
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'out', 'kawabe_people.blend'))

# ------------------------------------------------------------------ the models: build, shade, export
import struct, json, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import kit as KIT, models as MODELS
mods = MODELS.build_all()

def tris_of(ob):
    """Triangles of a piece as (position, normal, slot) corners, in Blender space."""
    me = KIT.evaluated(ob); slots = ob['slots'].split(','); cn = me.corner_normals; out = []
    for t in me.loop_triangles:
        slot = slots[min(t.material_index, len(slots) - 1)]
        out.append([(me.vertices[me.loops[l].vertex_index].co.copy(), Vector(cn[l].vector) if t.use_smooth else t.normal.copy(), slot) for l in t.loops])
    bpy.data.meshes.remove(me); return out

geom = {name: [(ob, tris_of(ob)) for ob in obs] for name, obs in mods.items()}
def tree_of(names):
    verts = []; faces = []
    for n in names:
        for ob, tris in geom[n]:
            for tri in tris: b = len(verts); verts += [c[0] for c in tri]; faces.append((b, b + 1, b + 2))
    return BVHTree.FromPolygons(verts, faces, all_triangles=True)

# rays over a hemisphere, weighted towards straight out
RAYS = []
for i in range(40):
    z = (i + 0.5) / 40; r = math.sqrt(1 - z * z); a = i * 2.39996323; RAYS.append((math.cos(a) * r, math.sin(a) * r, z))
def sky(tree, p, n, reach=0.34):
    """How open a point is: 1 in the clear, towards 0.4 in a crease or under an overhang."""
    n = n.normalized(); t = n.cross(Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))).normalized(); b = n.cross(t); o = p + n * 0.006; occ = 0.0; tot = 0.0
    for x, y, z in RAYS:
        d = t * x + b * y + n * z; hit = tree.ray_cast(o, d, reach); tot += z
        if hit[0] is not None: occ += z * (1 - hit[3] / reach) ** 0.7
    return 1 - 0.62 * occ / tot

BODY = ['torso', 'collar', 'arm_L', 'arm_R', 'leg_L', 'leg_R', 'skirt_L', 'skirt_R', 'flaps', 'head', 'hair_bob']
CONTEXT = {'hakama_L': ['torso', 'arm_L', 'arm_R', 'hakama_L', 'hakama_R', 'head'], 'hakama_R': ['torso', 'arm_L', 'arm_R', 'hakama_L', 'hakama_R', 'head'], 'head_mask': ['torso', 'arm_L', 'arm_R', 'head_mask'],
           'head': ['torso', 'collar', 'head', 'hair_bun'], 'brows': ['head', 'hair_bun']}
for h in ('tail', 'spiky', 'top', 'bun', 'low', 'bob', 'kid', 'bald', 'curly'): CONTEXT['hair_' + h] = ['torso', 'head', 'hair_' + h]
for h in ('straw', 'band', 'cap'): CONTEXT['hat_' + h] = ['torso', 'head', 'hair_bun', 'hat_' + h]
def paint(kind, g):                                               # a little hand-painting on top of the baked shade
    if kind == 'hair': a = math.atan2(g[2], g[0]); return 0.93 + 0.09 * math.sin(a * 17 + g[1] * 60)
    if kind == 'straw': a = math.atan2(g[2] + 0.012, g[0]); return 0.94 + 0.08 * math.sin(a * 40)
    return 1.0

header = {'v': 1, 'slots': KIT.SLOTS, 'rig': R.RIG, 'scale': 8192, 'modules': {}}
vbytes = bytearray(); ibytes = bytearray(); total_t = 0
for name in mods:
    tree = tree_of(sorted(set(CONTEXT.get(name, BODY) + [name]))); index = {}; verts = []; idx = []
    for ob, tris in geom[name]:
        part = int(ob['part']); flag = KIT.FLAGS[ob['flag']]; pk = ob['paint']
        for tri in tris:
            for co, n, slot in tri:
                g = KIT.b2g(co); gn = KIT.b2g(n); key = (round(g[0], 4), round(g[1], 4), round(g[2], 4), round(gn[0], 2), round(gn[1], 2), round(gn[2], 2), slot, part, flag)
                if key not in index:
                    lit = 1.0 if flag else sky(tree, co, n) * (0.90 + 0.10 * (gn[1] * 0.5 + 0.5)) * paint(pk, g)      # what glows is not shaded
                    index[key] = len(verts); verts.append((g, gn, KIT.SLOTS.index(slot), max(0, min(255, round(lit * 200))), part | (flag << 4)))
                idx.append(index[key])
    assert len(verts) < 65536, name
    header['modules'][name] = {'v0': len(vbytes) // 12, 'vn': len(verts), 'i0': len(ibytes) // 2, 'in': len(idx)}
    for g, gn, slot, shade, pf in verts:
        vbytes += struct.pack('<3h3b3B', *[max(-32767, min(32767, round(c * 8192))) for c in g], *[max(-127, min(127, round(c * 127))) for c in gn], slot, shade, pf)
    ibytes += struct.pack('<%dH' % len(idx), *idx); total_t += len(idx) // 3
hj = json.dumps(header, separators=(',', ':')).encode(); hj += b' ' * (-len(hj) % 4)
# The game reads the models as a module (js/people-data.js), like the actions: one import, nothing to fetch.
import base64
blob = b'KWBP' + struct.pack('<I', len(hj)) + hj + bytes(vbytes) + bytes(ibytes)
with open(os.path.join(HERE, 'out', 'people.bin'), 'wb') as f: f.write(blob)
with open(os.path.join(GAME, 'js', 'people-data.js'), 'w') as f:
    f.write('// Generated by tools/blender/build.py from tools/blender/models.py: the people of the valley, modelled in Blender.\n')
    f.write('// %d modules, %d vertices, %d triangles. A header (JSON), then 12 bytes a vertex, then 16-bit indices; all base64.\n' % (len(mods), len(vbytes) // 12, total_t))
    f.write("export const PEOPLE = '" + base64.b64encode(blob).decode() + "';\n")
print('models: %d modules, %d vertices, %d triangles, %d bytes' % (len(mods), len(vbytes) // 12, total_t, len(blob)))
print('  ' + ', '.join('%s %d' % (n, m['in'] // 3) for n, m in header['modules'].items()))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'out', 'kawabe_people.blend'))
