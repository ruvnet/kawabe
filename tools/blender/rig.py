# Kawabe's people: the rig and the actions, authored in Blender and sampled for the game.
#
# Run with Blender's Python (bpy 5.x):   python tools/blender/build.py
#
# The game poses a figure in its vertex shader from 24 numbers a frame (see figurePose in js/gfx.js). This file builds a
# matching armature (so the same numbers pose the mesh in Blender too), writes every action as keyframes on that
# armature, lets Blender's F-curves do the easing (Bezier handles, Back and Sine interpolation), and samples the curves.
#
# Blender space: Z up, the figure faces -Y, its left is +X.  Game space: Y up, front +Z, its left is -X (x is mirrored).
import bpy, math, struct, base64, json
from mathutils import Vector, Matrix

FPS = 30
# The figure's joints, in metres on an unscaled figure with its feet at 0: about five heads tall, long in the leg.
# This is the one place they are written down: the models are built round them, and the game reads them from actions.js.
KNEE, HIP, ELBOW, SHOULDER, NECK, HAND = 0.42, 0.78, 0.96, 1.22, 1.30, 0.70
LEG_X, SHOULDER_X, ARM_X, HAND_X = 0.085, 0.17, 0.205, 0.215
EYE_Y = 1.475                                                   # eyes close towards this height when they blink
FIG = 1.12                                                      # the game draws people this much larger than life, so they read at a distance
LEN = 1.5                                                       # the actions' distances (a crouch, a hop) were first written for shorter legs
RIG = dict(knee=KNEE, hip=HIP, elbow=ELBOW, shoulder=SHOULDER, neck=NECK, hand=HAND, legX=LEG_X, shoulderX=SHOULDER_X, handX=HAND_X, eyeY=EYE_Y, fig=FIG)

# channel -> (pose bone, property, index, sign). Angles are the game's: a positive pitch swings the far end of a limb backward.
CHANNELS = [
    ('hipL', 'thigh.L', 'rot', 0, 1), ('hipR', 'thigh.R', 'rot', 0, 1), ('kneeL', 'shin.L', 'rot', 0, 1), ('kneeR', 'shin.R', 'rot', 0, 1),
    ('shL', 'upper_arm.L', 'rot', 0, 1), ('shR', 'upper_arm.R', 'rot', 0, 1), ('elL', 'forearm.L', 'rot', 0, 1), ('elR', 'forearm.R', 'rot', 0, 1),
    ('abL', 'upper_arm.L', 'rot', 2, 1), ('abR', 'upper_arm.R', 'rot', 2, -1), ('lean', 'spine', 'rot', 0, 1), ('twist', 'spine', 'rot', 1, -1),
    ('nod', 'head', 'rot', 0, 1), ('turn', 'head', 'rot', 1, -1), ('tilt', 'head', 'rot', 2, -1), ('bend', 'spine', 'rot', 2, -1),
    ('drop', 'root', 'loc', 1, -1), ('fwd', 'root', 'loc', 2, 1), ('spreadL', 'thigh.L', 'rot', 2, 1), ('spreadR', 'thigh.R', 'rot', 2, -1),
    ('wrist', 'prop.R', 'rot', 0, 1), ('side', 'root', 'loc', 0, -1), ('spare', 'root', 'rot', 1, 1), ('flags', 'root', 'rot', 2, 1),
]
NAMES = [c[0] for c in CHANNELS]

def build_rig(scene):
    arm = bpy.data.armatures.new('KawabeRig'); rig = bpy.data.objects.new('KawabeRig', arm); scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
    def bone(name, head, parent=None, length=0.12):
        b = arm.edit_bones.new(name); b.head = head; b.tail = (head[0], head[1], head[2] + length); b.roll = 0.0
        b.align_roll((0.0, -1.0, 0.0))                       # every bone stands upright with its local Z towards the front, so local X is the pitch axis
        if parent: b.parent = arm.edit_bones[parent]
        return b
    bone('root', (0, 0, 0)); bone('spine', (0, 0, HIP), 'root', 0.45); bone('head', (0, 0, NECK), 'spine', 0.5)
    for s, sx in (('L', 1), ('R', -1)):
        bone('thigh.' + s, (sx * LEG_X, 0, HIP), 'root', 0.1); bone('shin.' + s, (sx * LEG_X, 0, KNEE), 'thigh.' + s, 0.1)
        bone('upper_arm.' + s, (sx * SHOULDER_X, 0, SHOULDER), 'spine', 0.1); bone('forearm.' + s, (sx * ARM_X, 0, ELBOW), 'upper_arm.' + s, 0.1)
    bone('prop.R', (-HAND_X, 0, HAND), 'forearm.R', 0.1)
    bpy.ops.object.mode_set(mode='POSE')
    for pb in rig.pose.bones: pb.rotation_mode = 'XYZ'
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.animation_data_create()
    return rig

def fcurves_of(action):
    if hasattr(action, 'fcurves') and len(getattr(action, 'layers', [])) == 0: return list(action.fcurves)
    out = []
    for layer in action.layers:
        for strip in layer.strips:
            for bag in getattr(strip, 'channelbags', []): out += list(bag.fcurves)
    return out

class Clip:
    """One action. key(frame, pose, ease) sets the channels named in pose; Blender interpolates each channel between its own keys."""
    def __init__(self, rig, name, length, loop=False, props=0, note=''):
        self.rig, self.name, self.length, self.loop, self.props, self.note = rig, name, length, loop, props, note
        self.keys = {}                                       # channel -> [(frame, value, ease)]
    def key(self, frame, pose, ease=None):
        for ch, v in pose.items():
            assert ch in NAMES, ch
            self.keys.setdefault(ch, []).append((frame, v, ease))
        return self
    def bake(self):
        act = bpy.data.actions.new(self.name); act.use_fake_user = True; self.rig.animation_data.action = act; self.action = act
        self.curves = {}
        for ch, keys in self.keys.items():
            _, bname, prop, idx, sign = CHANNELS[NAMES.index(ch)]
            path = f'pose.bones["{bname}"].' + ('rotation_euler' if prop == 'rot' else 'location')
            fc = act.fcurve_ensure_for_datablock(self.rig, path, index=idx)
            keys = sorted(keys)
            if self.loop:                                    # the same keys a cycle before and after, so the handles at the seam are smooth
                keys = [(f - self.length, v, e) for f, v, e in keys] + keys + [(f + self.length, v, e) for f, v, e in keys]
            for f, v, e in keys:
                kp = fc.keyframe_points.insert(f, v * sign, options={'FAST'})
                kp.interpolation = 'BEZIER'; kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
                if e:                                        # e.g. 'BACK_OUT', 'SINE_IN_OUT', 'LINEAR', 'VECTOR', 'AUTO'
                    if e in ('LINEAR', 'CONSTANT'): kp.interpolation = e
                    elif e == 'VECTOR': kp.handle_left_type = kp.handle_right_type = 'VECTOR'
                    elif e == 'AUTO': kp.handle_left_type = kp.handle_right_type = 'AUTO'
                    else:
                        kind, _, way = e.partition('_'); kp.interpolation = kind; kp.easing = {'IN': 'EASE_IN', 'OUT': 'EASE_OUT', 'IN_OUT': 'EASE_IN_OUT'}[way]
            fc.update(); self.curves[ch] = (fc, sign)
        return self
    def sample(self):
        n = self.length if self.loop else self.length + 1    # a loop's last frame is its first again
        rows = []
        for f in range(n):
            row = [0.0] * len(NAMES)
            for ch, (fc, sign) in self.curves.items(): row[NAMES.index(ch)] = fc.evaluate(f) * sign * (LEN if ch in ('drop', 'fwd', 'side') else 1.0)
            rows.append(row)
        return rows

def export_actions(clips, path):
    Q = 4096.0
    out = {'fps': FPS, 'q': Q, 'channels': NAMES, 'rig': RIG, 'clips': {}}
    for c in clips:
        rows = c.sample(); flat = [max(-32767, min(32767, round(v * Q))) for r in rows for v in r]
        out['clips'][c.name] = {'n': len(rows), 'loop': c.loop, 'props': c.props, 'note': c.note, 'data': base64.b64encode(struct.pack('<%dh' % len(flat), *flat)).decode()}
    js = ('// Generated by tools/blender/build.py from keyframed actions on the Kawabe rig in Blender (%s). Do not edit by hand.\n'
          '// Each clip: n frames at fps, 24 channels a frame, little-endian int16, value = int / q.\n'
          'export const ACT = %s;\n') % (bpy.app.version_string, json.dumps(out, separators=(',', ':')))
    open(path, 'w').write(js)
    return out
