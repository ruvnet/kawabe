# Skeletons and movement. A skeleton is a list of bones, each [name, parent, head, tail], in shares of the model's own box: 0 to 1 from left to right, foot to top, back to front (the game's frame: y up).
import bpy, math
from mathutils import Vector, Euler
def _both(rows): return [r for q in rows for r in ([q] if 'Left' not in q[0] else [q, [q[0].replace('Left', 'Right'), q[1].replace('Left', 'Right'), [1 - q[2][0], *q[2][1:]], [1 - q[3][0], *q[3][1:]]]])]
# a person standing with the arms straight out (the names are those of the game's own bodies, docs/kit.md). Left is the figure's own left: to the right as one looks at its front
HUMAN = _both([['Hips', None, [.5, .53, .5], [.5, .58, .5]], ['Spine02', 'Hips', [.5, .58, .5], [.5, .65, .5]], ['Spine01', 'Spine02', [.5, .65, .5], [.5, .72, .5]], ['Spine', 'Spine01', [.5, .72, .5], [.5, .82, .5]], ['neck', 'Spine', [.5, .82, .5], [.5, .87, .5]], ['Head', 'neck', [.5, .87, .5], [.5, 1, .5]],
    ['LeftShoulder', 'Spine', [.52, .80, .5], [.60, .805, .5]], ['LeftArm', 'LeftShoulder', [.60, .805, .5], [.755, .805, .5]], ['LeftForeArm', 'LeftArm', [.755, .805, .5], [.90, .805, .5]], ['LeftHand', 'LeftForeArm', [.90, .805, .5], [1, .805, .5]], ['LeftUpLeg', 'Hips', [.555, .52, .5], [.56, .285, .5]], ['LeftLeg', 'LeftUpLeg', [.56, .285, .5], [.56, .05, .45]], ['LeftFoot', 'LeftLeg', [.56, .05, .45], [.56, .01, .8]]])
BEAST = _both([['Hips', None, [.5, .72, .22], [.5, .74, .42]], ['Spine', 'Hips', [.5, .74, .42], [.5, .74, .66]], ['Neck', 'Spine', [.5, .74, .66], [.5, .90, .80]], ['Head', 'Neck', [.5, .90, .80], [.5, .88, 1]], ['Tail', 'Hips', [.5, .72, .20], [.5, .55, .02]], ['LeftFrontUp', 'Spine', [.66, .66, .66], [.66, .34, .66]], ['LeftFrontLow', 'LeftFrontUp', [.66, .34, .66], [.66, .02, .67]], ['LeftBackUp', 'Hips', [.66, .66, .22], [.66, .36, .20]], ['LeftBackLow', 'LeftBackUp', [.66, .36, .20], [.66, .02, .18]]])
CHAIN = [[f'Link{i}', f'Link{i - 1}' if i else None, [.5, i / 5, .5], [.5, (i + 1) / 5, .5]] for i in range(5)]      # a banner, a rope, a tree that sways
RIGS = {'human': HUMAN, 'beast': BEAST, 'chain': CHAIN}

def rig(kind, custom, objs, bounds):
    B = custom or RIGS.get(kind)
    if not B: raise ValueError('no such skeleton: ' + str(kind) + '. There are: ' + ', '.join(RIGS))
    names = [b[0] for b in B]; 
    for n, p, *_ in B:
        if p is not None and p not in names: raise ValueError(f'the bone {n} hangs from {p}, which is not there')
    lo, hi = bounds; d = hi - lo; spot = lambda q: Vector((lo.x + q[0] * d.x, hi.y - q[2] * d.y, lo.z + q[1] * d.z)); arm = bpy.data.objects.new('skeleton', bpy.data.armatures.new('skeleton')); bpy.context.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT'); E = arm.data.edit_bones
    for n, p, a, b in B: e = E.new(n); e.head, e.tail = spot(a), spot(b); e.parent = E[p] if p else None
    bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    arm.select_set(True); bpy.context.view_layer.objects.active = arm; how = 'heat'
    try: bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    except RuntimeError: how = 'nearest'
    short = 0      # Blender's own way gives up on models made of separate pieces: points it left loose are tied to the nearest bones instead
    seg = [(b.name, arm.matrix_world @ b.head_local, arm.matrix_world @ b.tail_local) for b in arm.data.bones]
    for o in objs:
        for n in names:
            if n not in o.vertex_groups: o.vertex_groups.new(name=n)
        if not any(m.type == 'ARMATURE' for m in o.modifiers): m = o.modifiers.new('skeleton', 'ARMATURE'); m.object = arm; o.parent = arm
        for v in o.data.vertices:
            if sum(g.weight for g in v.groups) > .01: continue
            p = o.matrix_world @ v.co; L = []
            for n, a, b in seg: t = max(0, min(1, (p - a).dot(b - a) / max(1e-9, (b - a).length_squared))); L.append(((p - a.lerp(b, t)).length, n))
            L.sort(); w = [1 / max(1e-4, q[0]) ** 4 for q in L[:3]]; s = sum(w); [o.vertex_groups[n].add([v.index], k / s, 'REPLACE') for (_, n), k in zip(L[:3], w)]; short += 1
        bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.mode_set(mode='WEIGHT_PAINT'); bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4); bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False); bpy.ops.object.mode_set(mode='OBJECT')
    total = sum(len(o.data.vertices) for o in objs); return {'bones': names, 'points': total, 'tied_by_heat': total - short, 'tied_to_the_nearest_bone': short}

# clips: for each bone, what it turns by (degrees about its own x, y, z) at shares of the clip's length
_s = lambda a, n=8, ph=0: [[i / n, [round(a * math.sin(math.tau * (i / n + ph)), 2), 0, 0]] for i in range(n + 1)]
_bend = lambda a, n=8, ph=0: [[i / n, [round(a * max(0, math.sin(math.tau * (i / n + ph))), 2), 0, 0]] for i in range(n + 1)]
_down = {'LeftArm': [[0, [0, 0, 0]]], 'RightArm': [[0, [0, 0, 0]]]}
CLIPS = {'idle': dict(secs=3.2, loop=True, turn={'Spine01': _s(1.6), 'Head': _s(1.2, ph=.2)}, arms=72), 'walk': dict(secs=1.1, loop=True, turn={'LeftUpLeg': _s(26), 'RightUpLeg': _s(26, ph=.5), 'LeftLeg': _bend(38, ph=.30), 'RightLeg': _bend(38, ph=.80), 'Spine02': _s(2, ph=.1)}, arms=74, swing=24), 'run': dict(secs=.66, loop=True, turn={'LeftUpLeg': _s(44), 'RightUpLeg': _s(44, ph=.5), 'LeftLeg': _bend(78, ph=.30), 'RightLeg': _bend(78, ph=.80), 'Spine02': [[0, [10, 0, 0]], [1, [10, 0, 0]]]}, arms=70, swing=46),
         'bow': dict(secs=2.4, loop=False, turn={'Spine02': [[0, [0, 0, 0]], [.35, [26, 0, 0]], [.65, [26, 0, 0]], [1, [0, 0, 0]]], 'Spine01': [[0, [0, 0, 0]], [.35, [16, 0, 0]], [.65, [16, 0, 0]], [1, [0, 0, 0]]], 'Head': [[0, [0, 0, 0]], [.35, [14, 0, 0]], [.65, [14, 0, 0]], [1, [0, 0, 0]]]}, arms=76), 'trot': dict(secs=.8, loop=True, turn={'LeftFrontUp': _s(28), 'RightFrontUp': _s(28, ph=.5), 'LeftBackUp': _s(28, ph=.5), 'RightBackUp': _s(28), 'LeftFrontLow': _bend(36, ph=.3), 'RightFrontLow': _bend(36, ph=.8), 'LeftBackLow': _bend(36, ph=.8), 'RightBackLow': _bend(36, ph=.3), 'Tail': _s(9), 'Head': _s(4, ph=.25)}),
         'sway': dict(secs=4, loop=True, turn={f'Link{i}': _s(3 + i * 1.6, ph=-.09 * i) for i in range(1, 5)})}
def clip(arm, c):
    q = dict(CLIPS[c['name']]) if c['name'] in CLIPS and 'turn' not in c else {}; q.update({k: v for k, v in c.items() if v is not None}); fps = bpy.context.scene.render.fps = 30; secs = q.get('secs', 1); n = max(1, round(secs * fps)); have = {b.name for b in arm.pose.bones}; turn = dict(q.get('turn', {})); gone = [b for b in turn if b not in have]
    arm.animation_data_create(); act = bpy.data.actions.new(c['name']); arm.animation_data.action = act; used = 0; W = {b.name: b.bone.matrix_local.to_3x3() for b in arm.pose.bones}
    for b in arm.pose.bones: b.rotation_mode = 'QUATERNION'; b.rotation_quaternion = (1, 0, 0, 0)
    def key(name, share, deg):      # degrees are given in the game's frame (x: nod forward, y: turn, z: lean to its left), whatever way the bone lies
        r = Euler([math.radians(v) for v in (deg[0], -deg[2], deg[1])], 'XYZ').to_matrix(); m = W[name]; b = arm.pose.bones[name]; b.rotation_quaternion = (m.inverted() @ r @ m).to_quaternion(); b.keyframe_insert('rotation_quaternion', frame=round(share * n))
    for name, keys in turn.items():
        if name not in have: continue
        used += 1; [key(name, t, d) for t, d in keys]
    a = q.get('arms')
    if a and {'LeftArm', 'RightArm'} <= have:      # the arms hang from a body that stands with them straight out
        for side, s in (('Left', 1), ('Right', -1)):
            for i in range(9): t = i / 8; sw = q.get('swing', 0) * math.sin(math.tau * (t + (.5 if s > 0 else 0))); arms_(arm, W, side + 'Arm', s, a, sw, round(t * n))
            used += 1
    for b in q.get('move', {}):
        if b in have:
            for t, d in q['move'][b]: p = arm.pose.bones[b]; p.location = W[b].inverted() @ Vector((d[0], -d[2], d[1])); p.keyframe_insert('location', frame=round(t * n))
    if not used: raise ValueError(f'none of the bones of the clip {c["name"]} are in this skeleton')
    act.use_fake_user = True; t = arm.animation_data.nla_tracks.new(); t.name = c['name']; t.strips.new(c['name'], 0, act); t.mute = True; arm.animation_data.action = None
    for b in arm.pose.bones: b.rotation_quaternion = (1, 0, 0, 0); b.location = (0, 0, 0)
    return {'name': act.name, 'secs': secs, 'frames': n, 'bones_moved': used, 'bones_not_found': gone}
def arms_(arm, W, name, s, down, swing, frame):
    from mathutils import Matrix
    r = Matrix.Rotation(math.radians(swing), 3, 'X') @ Matrix.Rotation(math.radians(down * s), 3, 'Y'); m = W[name]; b = arm.pose.bones[name]; b.rotation_quaternion = (m.inverted() @ r @ m).to_quaternion(); b.keyframe_insert('rotation_quaternion', frame=frame)
