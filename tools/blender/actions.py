# The action library: every movement the valley's people make, as keyframes. Angles in radians, lengths in metres, 30 frames a second.
# Loops marked phase are stepped by the stride in the game instead of by the clock.
from rig import Clip

TOOL, LAN_R, LAN_L, BELL = 1, 2, 4, 8                           # which hand-held things an action brings out

def lr(name, l, r=None): return {name + 'L': l, name + 'R': l if r is None else r}
def merged(*ds):
    out = {}
    for d in ds: out.update(d)
    return out

def make_actions(rig):
    C = []
    def clip(name, length, loop=False, props=0, note=''):
        c = Clip(rig, name, length, loop, props, note); C.append(c); return c

    # ------------------------------------------------------------------ standing
    c = clip('idle', 120, True, note='breathing, weight shifting from foot to foot')
    c.key(0,   merged(lr('el', -0.22), lr('ab', 0.05), lr('sh', 0.0), {'lean': 0.0, 'bend': 0.012, 'side': 0.004, 'tilt': 0.01, 'drop': 0.0}))
    c.key(30,  merged(lr('el', -0.26), lr('sh', -0.02), {'lean': 0.022, 'drop': 0.004}))
    c.key(60,  merged(lr('el', -0.22), lr('ab', 0.06), lr('sh', 0.0), {'lean': 0.0, 'bend': -0.012, 'side': -0.004, 'tilt': -0.012, 'drop': 0.0}))
    c.key(90,  merged(lr('el', -0.26), lr('sh', -0.02), {'lean': 0.022, 'drop': 0.004}))

    # ------------------------------------------------------------------ walking: 32 frames are two steps. The left foot lands at 0, the right at 16.
    def stride(c, n, hip, knee, shift=0, side='L'):
        for f, v in hip: c.key((f + shift) % n, {'hip' + side: v})
        for f, v in knee: c.key((f + shift) % n, {'knee' + side: v})
    WH = [(0, -0.56), (4, -0.40), (8, -0.06), (12, 0.30), (16, 0.52), (20, 0.26), (24, -0.30), (28, -0.62)]
    WK = [(0, 0.05), (4, 0.30), (8, 0.14), (12, 0.05), (16, 0.30), (20, 1.05), (24, 0.82), (28, 0.20)]
    def walk_body(c, n, arms=True, sway=1.0):
        h = n // 2; q = n // 4
        for f, s in ((0, 1), (h, -1)):                          # s = +1 as the left foot lands
            c.key(f, {'twist': -0.10 * s * sway, 'bend': 0.0})
            c.key(f + q, {'twist': 0.0, 'bend': 0.022 * s * sway})
            c.key(f + q // 2, {'drop': 0.022, 'nod': 0.02}); c.key(f + q + q // 2, {'drop': -0.012, 'nod': -0.01})
            if arms:
                c.key(f, {'shL': 0.42 * s, 'shR': -0.42 * s, 'elL': -0.36 + 0.12 * s, 'elR': -0.36 - 0.12 * s})
        c.key(0, {'lean': 0.07}); c.key(h, {'lean': 0.075})
    c = clip('walk', 32, True, note='phase')
    stride(c, 32, WH, WK, 0, 'L'); stride(c, 32, WH, WK, 16, 'R'); walk_body(c, 32); c.key(0, lr('ab', 0.05))
    # the wayfarer keeps the staff hand quiet, so the staff travels upright
    c = clip('hero_walk', 32, True, note='phase')
    stride(c, 32, WH, WK, 0, 'L'); stride(c, 32, WH, WK, 16, 'R'); walk_body(c, 32, arms=False)
    for f, s in ((0, 1), (16, -1)): c.key(f, {'shL': 0.40 * s, 'elL': -0.36 + 0.12 * s, 'shR': -0.10 + 0.05 * s, 'elR': -0.12})
    c.key(0, {'abL': 0.05, 'abR': 0.03, 'wrist': 0.0})

    # ------------------------------------------------------------------ running: 24 frames are two strides, with a moment in the air after each push
    RH = [(0, -0.86), (3, -0.46), (6, 0.12), (9, 0.76), (12, 0.96), (15, 0.52), (18, -0.36), (21, -0.82)]
    RK = [(0, 0.34), (3, 0.46), (6, 0.30), (9, 0.14), (12, 0.78), (15, 1.74), (18, 1.52), (21, 0.84)]
    c = clip('hero_run', 24, True, note='phase')
    stride(c, 24, RH, RK, 0, 'L'); stride(c, 24, RH, RK, 12, 'R')
    for f, s in ((0, 1), (12, -1)):
        c.key(f, {'shL': 0.85 * s - 0.05, 'elL': -1.25 + 0.15 * s, 'shR': -0.14 + 0.07 * s, 'elR': -0.14, 'twist': -0.17 * s})
        c.key(f + 3, {'drop': 0.036, 'nod': 0.0}); c.key(f + 9, {'drop': -0.03, 'nod': -0.07}); c.key(f + 6, {'twist': 0.0, 'bend': 0.03 * s})
    c.key(0, {'lean': 0.21, 'abL': 0.10, 'abR': 0.04}); c.key(12, {'lean': 0.23})
    c = clip('hero_idle', 120, True, note='at ease, the staff planted')
    c.key(0,  {'elL': -0.22, 'elR': -0.14, 'shR': -0.12, 'shL': 0.0, 'abL': 0.05, 'abR': 0.03, 'lean': 0.0, 'bend': 0.01, 'drop': 0.0, 'tilt': 0.0})
    c.key(30, {'elL': -0.27, 'shL': -0.02, 'lean': 0.024, 'drop': 0.004}); c.key(60, {'elL': -0.22, 'shL': 0.0, 'lean': 0.0, 'bend': -0.01, 'drop': 0.0, 'tilt': -0.012}); c.key(90, {'elL': -0.27, 'shL': -0.02, 'lean': 0.024, 'drop': 0.004})

    # ------------------------------------------------------------------ the staff: two sweeps and an overhead blow. Frame 30 is the end of the game's swing; the blow lands near frame 11.
    # In the hand the staff stands along the forearm. For a blow the wrist turns it to lead with its crown:
    # crown direction = shoulder + elbow + wrist (0 upright, +1.57 pointing straight ahead).
    def sweep(name, k):                                         # k = +1 sweeps from the staff side across the body; -1 comes back
        c = clip(name, 30, note='0..1')
        base = merged({'shR': -1.15, 'elR': -0.25, 'abR': 0.22, 'wrist': 2.65, 'shL': 0.45, 'elL': -0.95, 'abL': 0.15, 'lean': 0.17, 'kneeL': 0.24, 'kneeR': 0.24, 'drop': 0.03, 'nod': 0.05, 'hipL': 0.34 * k, 'hipR': -0.34 * k})
        c.key(0, merged(base, {'twist': 1.25 * k, 'turn': -0.80 * k, 'bend': 0.05 * k}))
        c.key(3, {'twist': 1.50 * k, 'turn': -0.95 * k, 'lean': 0.10, 'drop': 0.045})                      # a breath of wind-up
        c.key(11, {'twist': -0.15 * k, 'turn': 0.10 * k, 'lean': 0.24, 'drop': 0.05, 'shR': -1.36, 'elR': -0.10, 'wrist': 2.78}, 'AUTO')
        c.key(15, {'twist': -1.32 * k, 'turn': 0.80 * k, 'bend': -0.06 * k})
        c.key(19, {'twist': -1.46 * k, 'turn': 0.90 * k, 'lean': 0.20, 'shR': -1.25, 'elR': -0.18})        # carried past, then settles
        c.key(30, {'twist': -1.12 * k, 'turn': 0.70 * k, 'lean': 0.15, 'drop': 0.03, 'shR': -1.15, 'elR': -0.25, 'wrist': 2.60, 'bend': -0.03 * k})
    sweep('swing1', 1); sweep('swing2', -1)
    c = clip('swing3', 30, note='0..1')
    c.key(0, {'shR': -2.75, 'elR': -0.55, 'wrist': 2.70, 'shL': -2.50, 'elL': -0.75, 'abR': 0.10, 'abL': 0.10, 'lean': -0.20, 'hipL': 0.30, 'hipR': -0.30, 'kneeL': 0.18, 'kneeR': 0.18, 'drop': 0.0, 'nod': -0.20})
    c.key(4, {'shR': -2.95, 'shL': -2.62, 'wrist': 2.65, 'lean': -0.30, 'drop': -0.02, 'nod': -0.26})          # rising onto the toes
    c.key(11, {'shR': -1.05, 'elR': -0.14, 'wrist': 2.94, 'shL': -0.85, 'lean': 0.36, 'kneeL': 0.40, 'kneeR': 0.40, 'drop': 0.07, 'nod': 0.14}, 'AUTO')
    c.key(15, {'shR': -0.62, 'elR': -0.06, 'wrist': 2.72, 'shL': -0.50, 'lean': 0.50, 'kneeL': 0.52, 'kneeR': 0.52, 'drop': 0.09, 'nod': 0.22})
    c.key(30, {'shR': -0.72, 'elR': -0.10, 'wrist': 2.70, 'shL': -0.56, 'lean': 0.44, 'kneeL': 0.46, 'kneeR': 0.46, 'drop': 0.08, 'nod': 0.18})

    # a spear thrust: drawn back, driven out to the full reach of the arm with the weight behind it, and recovered
    c = clip('thrust', 30, note='0..1')                          # the point stays level throughout: the wrist takes up what the shoulder, the elbow and the lean give
    c.key(0, {'shR': -0.35, 'elR': -1.75, 'abR': 0.12, 'wrist': 3.55, 'shL': -1.05, 'elL': -0.60, 'abL': 0.10, 'twist': 0.90, 'turn': -0.60, 'lean': 0.05, 'hipL': -0.30, 'hipR': 0.25, 'kneeL': 0.20, 'kneeR': 0.20, 'drop': 0.03, 'fwd': 0.0, 'nod': 0.04})
    c.key(4, {'shR': -0.25, 'elR': -1.90, 'wrist': 3.65, 'twist': 1.10, 'turn': -0.72, 'lean': 0.0, 'drop': 0.04})
    c.key(7, {'shR': -0.90, 'elR': -1.00, 'wrist': 3.18, 'twist': 0.30, 'turn': -0.15, 'lean': 0.22, 'drop': 0.06, 'fwd': 0.05})
    c.key(10, {'shR': -1.50, 'elR': -0.08, 'wrist': 2.66, 'shL': -0.70, 'elL': -1.00, 'twist': -0.55, 'turn': 0.35, 'lean': 0.42, 'hipL': -0.75, 'kneeL': 0.55, 'hipR': 0.45, 'kneeR': 0.10, 'drop': 0.09, 'fwd': 0.10, 'nod': 0.10})
    c.key(14, {'shR': -1.52, 'elR': -0.08, 'wrist': 2.65, 'lean': 0.45, 'twist': -0.62})
    c.key(30, {'shR': -1.00, 'elR': -0.70, 'wrist': 3.00, 'shL': -0.90, 'elL': -0.80, 'twist': 0.20, 'turn': -0.10, 'lean': 0.20, 'hipL': -0.40, 'kneeL': 0.30, 'hipR': 0.20, 'kneeR': 0.15, 'drop': 0.04, 'fwd': 0.03, 'nod': 0.05})
    # drawing a bow held in the staff hand: raised, drawn to the cheek, held a breath, loosed (the game looses the arrow two thirds of the way through)
    c = clip('draw', 30, note='0..1')
    c.key(0, {'shR': -0.90, 'elR': -0.50, 'abR': 0.05, 'wrist': 1.40, 'shL': -0.90, 'elL': -1.20, 'abL': 0.05, 'twist': 0.0, 'turn': 0.0, 'lean': 0.0, 'hipR': -0.10, 'hipL': 0.10, 'kneeL': 0.10, 'kneeR': 0.10, 'drop': 0.01, 'nod': 0.0})
    c.key(8, {'shR': -1.52, 'elR': -0.02, 'wrist': 1.54, 'shL': -1.35, 'elL': -1.00, 'twist': -0.50, 'turn': 0.35, 'lean': -0.04, 'hipR': -0.30, 'hipL': 0.25})
    c.key(17, {'shL': -1.45, 'elL': -2.25, 'abL': 0.25, 'twist': -0.90, 'turn': 0.62, 'lean': -0.08, 'nod': 0.03})
    c.key(19, {'shL': -1.45, 'elL': -2.27, 'twist': -0.92})
    c.key(21, {'shL': -1.20, 'elL': -1.50, 'abL': 0.60, 'twist': -1.00, 'wrist': 1.60}, 'AUTO')
    c.key(30, {'shL': -0.80, 'elL': -0.90, 'abL': 0.20, 'twist': -0.70, 'turn': 0.45, 'shR': -1.40, 'wrist': 1.50, 'lean': -0.02})

    c = clip('roll', 8, note='hold')                             # tucked; the game turns the whole figure over
    c.key(0, merged(lr('hip', -0.9), lr('knee', 1.2), lr('sh', -0.6), lr('el', -1.0), {'lean': 0.7, 'drop': 0.10, 'nod': 0.3}))
    c.key(4, merged(lr('hip', -1.5), lr('knee', 1.9), lr('sh', -1.0), lr('el', -1.6), {'lean': 1.05, 'drop': 0.19, 'nod': 0.5}))
    c.key(8, merged(lr('hip', -1.5), lr('knee', 1.9), lr('sh', -1.0), lr('el', -1.6), {'lean': 1.05, 'drop': 0.19, 'nod': 0.5}))
    c = clip('hurt', 14, note='hold')                            # knocked back: the body arches, the arms fly out, then it gathers itself
    c.key(0, merged(lr('el', -0.3), {'lean': -0.10, 'nod': -0.10}))
    c.key(3, {'lean': -0.46, 'shL': 0.60, 'shR': 1.00, 'abL': 0.55, 'abR': 0.45, 'elL': -0.55, 'elR': -0.45, 'hipL': 0.05, 'hipR': -0.35, 'kneeL': 0.36, 'kneeR': 0.30, 'nod': -0.40, 'drop': 0.02}, 'AUTO')
    c.key(14, {'lean': -0.32, 'shL': 0.50, 'shR': 0.90, 'abL': 0.35, 'abR': 0.30, 'elL': -0.50, 'elR': -0.50, 'hipL': 0.05, 'hipR': -0.35, 'kneeL': 0.30, 'kneeR': 0.30, 'nod': -0.30, 'drop': 0.02})
    c = clip('receive', 24, note='hold')                         # both hands lift what was given
    c.key(0, merged(lr('el', -0.3), {'lean': 0.0}))
    c.key(10, merged(lr('sh', -1.42), lr('el', -0.72), lr('ab', -0.10), {'lean': 0.04, 'nod': -0.16, 'kneeL': 0.12, 'kneeR': 0.12, 'drop': 0.01}), 'BACK_OUT')
    c.key(24, merged(lr('sh', -1.30), lr('el', -0.80), lr('ab', -0.10), {'lean': 0.08, 'nod': 0.18, 'kneeL': 0.10, 'kneeR': 0.10, 'drop': 0.0}))
    c = clip('bell', 8, True, BELL, note='the hand bell rung overhead')
    for f, s in ((0, 1), (4, -1)): c.key(f, {'shL': -2.75 + 0.14 * s, 'elL': -0.28 - 0.16 * s, 'abL': 0.22 + 0.10 * s, 'shR': -0.10, 'elR': -0.10, 'lean': -0.06, 'nod': -0.22, 'tilt': 0.04 * s})
    c = clip('lantern_out', 12, note='hold')                     # the ember lantern thrust forward
    c.key(0, {'shL': -0.8, 'elL': -0.5, 'lean': 0.0})
    c.key(6, {'shL': -1.62, 'elL': -0.04, 'abL': 0.04, 'shR': -0.10, 'elR': -0.10, 'lean': 0.20, 'hipL': 0.26, 'hipR': -0.26, 'kneeL': 0.20, 'kneeR': 0.16, 'twist': 0.22, 'drop': 0.02}, 'BACK_OUT')
    c.key(12, {'shL': -1.50, 'elL': -0.12, 'abL': 0.04, 'shR': -0.10, 'elR': -0.10, 'lean': 0.13, 'hipL': 0.24, 'hipR': -0.24, 'kneeL': 0.16, 'kneeR': 0.16, 'twist': 0.16, 'drop': 0.015})

    # ------------------------------------------------------------------ village life
    c = clip('work', 36, True, TOOL, note='a tool raised and brought down')
    c.key(0,  {'shR': -2.20, 'elR': -0.90, 'abR': 0.16, 'shL': -0.50, 'elL': -0.80, 'lean': -0.04, 'nod': -0.10, 'kneeL': 0.08, 'kneeR': 0.08, 'hipL': -0.14, 'hipR': 0.12, 'drop': 0.0, 'wrist': 0.15, 'twist': -0.12})
    c.key(6,  {'shR': -2.42, 'elR': -0.95, 'lean': -0.12, 'nod': -0.16, 'drop': -0.012, 'wrist': -0.10, 'twist': -0.2})
    c.key(10, {'shR': -0.74, 'elR': -0.24, 'lean': 0.34, 'nod': 0.20, 'kneeL': 0.26, 'kneeR': 0.22, 'drop': 0.03, 'wrist': 1.15, 'twist': 0.12, 'shL': -0.62}, 'AUTO')
    c.key(13, {'shR': -0.96, 'elR': -0.40, 'lean': 0.28, 'wrist': 0.90})
    c.key(22, {'shR': -1.30, 'elR': -0.62, 'lean': 0.14, 'nod': 0.06, 'kneeL': 0.14, 'kneeR': 0.12, 'drop': 0.012, 'wrist': 0.45, 'twist': 0.0, 'shL': -0.52})
    c = clip('forage', 60, True, TOOL, note='bent low, hands working')
    c.key(0,  merged(lr('hip', -0.45), lr('knee', 0.50), {'lean': 0.98, 'drop': 0.045, 'nod': -0.35, 'shL': -1.05, 'shR': -1.45, 'elL': -0.30, 'elR': -0.20, 'bend': 0.04, 'abL': 0.08, 'abR': 0.08}))
    c.key(15, {'lean': 1.05, 'shL': -1.25, 'shR': -1.25, 'nod': -0.30}); c.key(30, {'lean': 0.98, 'shL': -1.45, 'shR': -1.05, 'elL': -0.20, 'elR': -0.30, 'bend': -0.04, 'nod': -0.35}); c.key(45, {'lean': 0.92, 'shL': -1.25, 'shR': -1.25, 'nod': -0.42})
    c = clip('sit', 120, True, note='resting on the ground')
    c.key(0,  merged(lr('hip', -2.28), lr('knee', 1.74), lr('spread', 0.16), lr('sh', -1.02), lr('el', -0.50), lr('ab', -0.02), {'drop': 0.435, 'lean': 0.20, 'nod': 0.02, 'tilt': 0.03}))        # down on the ground, knees drawn up, arms resting on them
    c.key(40, {'lean': 0.24, 'nod': 0.08, 'tilt': -0.02}); c.key(80, {'lean': 0.17, 'nod': -0.05, 'tilt': 0.04})
    c = clip('talk', 96, True, note='gesturing with one hand, then the other')
    for f, a, b in ((0, 'R', 'L'), (48, 'L', 'R')):
        c.key(f,      {'sh' + a: -0.30, 'el' + a: -0.90, 'ab' + a: 0.10, 'sh' + b: -0.10, 'el' + b: -0.40, 'ab' + b: 0.05})
        c.key(f + 10, {'sh' + a: -1.00, 'el' + a: -1.05, 'ab' + a: 0.34}, 'BACK_OUT')
        c.key(f + 20, {'sh' + a: -0.78, 'el' + a: -0.80, 'ab' + a: 0.22}); c.key(f + 30, {'sh' + a: -1.05, 'el' + a: -1.10, 'ab' + a: 0.40})
        c.key(f + 42, {'sh' + a: -0.40, 'el' + a: -0.80, 'ab' + a: 0.12})
    for f in range(0, 96, 24): c.key(f, {'nod': 0.10, 'lean': 0.03}); c.key(f + 12, {'nod': -0.04, 'lean': -0.01})
    c.key(0, {'tilt': 0.05, 'bend': 0.02}); c.key(48, {'tilt': -0.05, 'bend': -0.02})
    c = clip('listen', 90, True, note='hands folded, head a little to one side')
    c.key(0,  merged(lr('sh', -0.34), lr('el', -1.02), lr('ab', -0.16), {'tilt': 0.10, 'nod': 0.02, 'lean': 0.02, 'bend': 0.01}))
    c.key(30, {'nod': 0.04}); c.key(36, {'nod': 0.20}); c.key(42, {'nod': 0.03}); c.key(48, {'nod': 0.17}); c.key(56, {'nod': 0.02, 'tilt': 0.08}); c.key(75, {'tilt': 0.12, 'lean': 0.03})
    c = clip('wave', 40, True, note='a raised hand, waved')
    c.key(0, {'shR': -0.25, 'abR': 2.45, 'elR': -0.55, 'shL': 0.0, 'elL': -0.25, 'abL': 0.05, 'tilt': -0.08, 'bend': -0.04, 'lean': 0.0, 'nod': -0.05})
    for f in (0, 10, 20, 30): c.key(f, {'abR': 2.62}); c.key(f + 5, {'abR': 2.22})
    c.key(20, {'tilt': -0.05, 'bend': -0.03})
    c = clip('bow', 50, note='once')
    c.key(0, merged(lr('sh', 0.0), lr('el', -0.22), {'lean': 0.0, 'nod': 0.0, 'drop': 0.0}))
    c.key(14, merged(lr('sh', -0.72), lr('el', -0.10), lr('knee', 0.06), {'lean': 0.86, 'nod': 0.22, 'drop': 0.012}), 'SINE_IN_OUT')
    c.key(32, merged(lr('sh', -0.72), lr('el', -0.10), lr('knee', 0.06), {'lean': 0.84, 'nod': 0.22, 'drop': 0.012}))
    c.key(50, merged(lr('sh', 0.0), lr('el', -0.22), lr('knee', 0.0), {'lean': 0.0, 'nod': 0.0, 'drop': 0.0}), 'SINE_IN_OUT')
    c = clip('cheer', 20, True, note='arms thrown up, a little hop')
    c.key(0,  merged(lr('ab', 2.20), lr('sh', -0.20), lr('el', -0.35), lr('knee', 0.36), lr('hip', -0.18), {'drop': 0.035, 'lean': 0.04, 'nod': -0.12}))
    c.key(7,  merged(lr('ab', 2.62), lr('el', -0.10), lr('knee', 0.0), lr('hip', 0.0), {'drop': -0.10, 'lean': -0.05, 'nod': -0.22}), 'AUTO')
    c.key(14, merged(lr('ab', 2.40), lr('el', -0.25), lr('knee', 0.20), lr('hip', -0.10), {'drop': 0.0, 'lean': 0.0, 'nod': -0.15}))

    # ------------------------------------------------------------------ the Still One: slow, heavy, deliberate
    SH = [(0, -0.40), (10, -0.12), (20, 0.36), (25, 0.20), (30, -0.20), (36, -0.44)]
    SK = [(0, 0.10), (5, 0.26), (10, 0.12), (20, 0.20), (25, 0.70), (30, 0.55), (36, 0.16)]
    c = clip('still_walk', 40, True, note='phase')
    stride(c, 40, SH, SK, 0, 'L'); stride(c, 40, SH, SK, 20, 'R')
    for f, s in ((0, 1), (20, -1)):
        c.key(f, {'shL': -0.10 + 0.10 * s, 'shR': -0.14, 'elL': -0.18, 'elR': -0.12, 'twist': -0.06 * s, 'bend': 0.0}); c.key(f + 10, {'bend': 0.05 * s}); c.key(f + 5, {'drop': 0.03}); c.key(f + 15, {'drop': -0.006})
    c.key(0, {'lean': 0.13, 'nod': 0.16, 'abL': 0.10, 'abR': 0.06})
    c = clip('still_wind', 19, note='0..1')                      # the staff goes up, slowly: this is the warning
    c.key(0,  {'shR': -0.14, 'elR': -0.12, 'shL': -0.10, 'elL': -0.18, 'lean': 0.13, 'nod': 0.16, 'drop': 0.0, 'kneeL': 0.1, 'kneeR': 0.1, 'wrist': 0.0, 'abR': 0.06, 'abL': 0.1})
    c.key(12, {'shR': -2.80, 'elR': -0.60, 'shL': -2.40, 'elL': -0.72, 'lean': -0.16, 'nod': -0.14, 'drop': -0.01, 'wrist': 2.70}, 'SINE_IN_OUT')
    c.key(19, {'shR': -3.05, 'elR': -0.66, 'shL': -2.56, 'elL': -0.76, 'lean': -0.26, 'nod': -0.22, 'drop': -0.02, 'wrist': 2.80, 'kneeL': 0.16, 'kneeR': 0.16})
    c = clip('still_strike', 12, note='0..1')
    c.key(0,  {'shR': -3.05, 'elR': -0.66, 'shL': -2.56, 'elL': -0.76, 'lean': -0.26, 'nod': -0.22, 'drop': -0.02, 'wrist': 2.80, 'kneeL': 0.16, 'kneeR': 0.16, 'abR': 0.06, 'abL': 0.1})
    c.key(4,  {'shR': -0.80, 'elR': -0.08, 'shL': -0.60, 'elL': -0.70, 'lean': 0.46, 'nod': 0.18, 'drop': 0.08, 'wrist': 2.78, 'kneeL': 0.46, 'kneeR': 0.46}, 'AUTO')
    c.key(7,  {'shR': -0.58, 'lean': 0.54, 'drop': 0.10, 'wrist': 2.62}); c.key(12, {'shR': -0.70, 'shL': -0.56, 'lean': 0.46, 'drop': 0.08, 'wrist': 2.68, 'nod': 0.2})
    c = clip('still_rest', 28, note='0..1')                      # it stays bent over its blow for a moment: the opening
    c.key(0,  {'shR': -0.70, 'elR': -0.08, 'shL': -0.56, 'elL': -0.70, 'lean': 0.46, 'nod': 0.20, 'drop': 0.08, 'wrist': 2.68, 'kneeL': 0.46, 'kneeR': 0.46, 'abR': 0.06, 'abL': 0.1})
    c.key(12, {'shR': -0.64, 'lean': 0.44, 'drop': 0.075, 'nod': 0.24, 'wrist': 2.60})
    c.key(28, {'shR': -0.14, 'elR': -0.12, 'shL': -0.10, 'elL': -0.18, 'lean': 0.13, 'nod': 0.16, 'drop': 0.0, 'wrist': 0.0, 'kneeL': 0.1, 'kneeR': 0.1}, 'SINE_IN_OUT')
    c = clip('still_stun', 16, True, note='reeling')
    c.key(0, {'lean': -0.30, 'shL': 0.5, 'shR': 0.8, 'elL': -0.5, 'elR': -0.5, 'abL': 0.3, 'abR': 0.3, 'hipL': 0.05, 'hipR': -0.3, 'kneeL': 0.3, 'kneeR': 0.3, 'nod': -0.26, 'turn': 0.28, 'tilt': 0.10})
    c.key(8, {'lean': -0.36, 'turn': -0.28, 'tilt': -0.10, 'shL': 0.6, 'shR': 0.7})

    # ------------------------------------------------------------------ the messenger's forms: a guard, and four routines that begin and end in it (js/missions.js turns the body round in the kick)
    G = {'shL': -1.25, 'elL': -1.70, 'abL': 0.08, 'shR': -0.95, 'elR': -2.05, 'abR': 0.08, 'twist': 0.38, 'turn': -0.30, 'lean': 0.08, 'nod': 0.05, 'hipL': -0.42, 'kneeL': 0.46, 'hipR': 0.30, 'kneeR': 0.44, 'spreadL': 0.06, 'spreadR': 0.10, 'drop': 0.035, 'fwd': 0.0, 'bend': 0.0}
    c = clip('mf_guard', 32, True, note='fists up, light on the feet')
    c.key(0, G); c.key(16, {'drop': 0.012, 'kneeL': 0.34, 'kneeR': 0.32, 'shL': -1.32, 'shR': -1.02, 'twist': 0.33})
    c = clip('mf_jump', 66, note='crouch, a leap with the knees drawn up, and down into guard')
    c.key(0, merged(G, {'hipL': 0.0, 'hipR': 0.0, 'kneeL': 0.0, 'kneeR': 0.0, 'drop': 0.0, 'shL': -0.2, 'shR': -0.2, 'elL': -0.4, 'elR': -0.4, 'twist': 0.0, 'turn': 0.0}))
    c.key(13, {'hipL': -1.50, 'hipR': -1.50, 'kneeL': 2.20, 'kneeR': 2.20, 'drop': 0.285, 'lean': 0.62, 'nod': -0.30, 'shL': 0.55, 'shR': 0.55, 'elL': -0.30, 'elR': -0.30, 'spreadL': 0.16, 'spreadR': 0.16})
    c.key(19, {'hipL': 0.08, 'hipR': 0.08, 'kneeL': 0.06, 'kneeR': 0.06, 'drop': -0.10, 'lean': -0.04, 'nod': -0.10, 'shL': -1.60, 'shR': -1.60, 'elL': -0.70, 'elR': -0.70})
    c.key(27, {'hipL': -1.75, 'hipR': -1.75, 'kneeL': 1.95, 'kneeR': 1.95, 'drop': -0.50, 'lean': 0.22, 'nod': 0.05, 'shL': -1.05, 'shR': -1.05, 'elL': -1.55, 'elR': -1.55, 'spreadL': 0.34, 'spreadR': 0.34})
    c.key(34, {'hipL': -0.50, 'hipR': -0.30, 'kneeL': 0.55, 'kneeR': 0.55, 'drop': -0.22, 'spreadL': 0.15, 'spreadR': 0.15})
    c.key(40, {'hipL': -1.15, 'hipR': -0.55, 'kneeL': 1.50, 'kneeR': 1.45, 'drop': 0.150, 'lean': 0.34, 'shL': -1.25, 'elL': -1.6, 'shR': -0.8, 'elR': -1.9, 'twist': 0.30, 'turn': -0.25})
    c.key(56, G); c.key(66, G)
    c = clip('mf_kick', 66, note='a high round kick; the body turns on through, and the other foot kicks out behind')
    c.key(0, G)
    c.key(8, {'hipR': -1.45, 'kneeR': 1.90, 'spreadR': 0.30, 'hipL': 0.05, 'kneeL': 0.22, 'drop': 0.01, 'lean': -0.12, 'twist': 0.10, 'turn': -0.05})
    c.key(13, {'hipR': -2.12, 'kneeR': 0.12, 'spreadR': 0.42, 'hipL': 0.10, 'kneeL': 0.14, 'drop': -0.01, 'lean': -0.52, 'nod': 0.28, 'twist': -0.35, 'shR': 0.35, 'elR': -0.70, 'shL': -1.10}, 'AUTO')
    c.key(17, {'hipR': -2.05, 'kneeR': 0.16, 'lean': -0.50})
    c.key(23, {'hipR': -1.10, 'kneeR': 1.60, 'lean': -0.05, 'nod': 0.05, 'shR': -0.95, 'elR': -1.9, 'spreadR': 0.18})
    c.key(28, {'hipR': -0.05, 'kneeR': 0.30, 'drop': 0.02, 'spreadR': 0.05, 'twist': 0.0})
    c.key(33, {'hipL': -1.20, 'kneeL': 1.90, 'lean': 0.35, 'hipR': 0.05, 'kneeR': 0.26, 'turn': 0.70})
    c.key(38, {'hipL': 1.42, 'kneeL': 0.10, 'lean': 0.98, 'nod': -0.55, 'hipR': -0.10, 'kneeR': 0.20, 'turn': 0.85, 'shL': -0.70, 'shR': -0.60}, 'AUTO')
    c.key(42, {'hipL': 1.36, 'kneeL': 0.14, 'lean': 0.95})
    c.key(49, {'hipL': -0.10, 'kneeL': 0.90, 'lean': 0.25, 'nod': 0.0, 'turn': 0.0, 'hipR': 0.15, 'kneeR': 0.35, 'drop': 0.03})
    c.key(58, G); c.key(66, G)
    c = clip('mf_leap', 66, note='a block overhead, a straight right, and a flying strike')
    c.key(0, G); c.key(6, {'shL': -2.65, 'elL': -0.95, 'abL': -0.05, 'twist': 0.15, 'nod': -0.10}, 'BACK_OUT'); c.key(12, {'shL': -1.25, 'elL': -1.70, 'abL': 0.08})
    c.key(16, {'shR': -1.55, 'elR': -0.05, 'twist': -0.62, 'turn': 0.45, 'lean': 0.20, 'fwd': 0.05}, 'AUTO'); c.key(21, {'shR': -0.60, 'elR': -1.60, 'twist': 0.1, 'turn': 0.0, 'hipL': -0.95, 'kneeL': 1.45, 'hipR': -0.60, 'kneeR': 1.35, 'drop': 0.125, 'lean': 0.34})
    c.key(30, {'drop': -0.44, 'fwd': 0.16, 'lean': -0.10, 'nod': 0.10, 'shL': -2.35, 'elL': -0.35, 'abL': 0.75, 'shR': -2.55, 'elR': -0.55, 'abR': 0.70, 'hipL': -1.70, 'kneeL': 1.35, 'hipR': 0.42, 'kneeR': 0.75, 'twist': 0.35})
    c.key(37, {'drop': -0.18, 'fwd': 0.24, 'shR': -1.30, 'elR': -0.05, 'abR': 0.10, 'shL': -0.50, 'elL': -1.30, 'abL': 0.20, 'twist': -0.70, 'turn': 0.45, 'lean': 0.34, 'hipL': -0.90, 'kneeL': 0.60, 'hipR': 0.55, 'kneeR': 0.60}, 'AUTO')
    c.key(42, {'drop': 0.13, 'hipL': -1.15, 'kneeL': 1.40, 'hipR': 0.35, 'kneeR': 0.95, 'lean': 0.44, 'fwd': 0.26}); c.key(56, merged(G, {'fwd': 0.04})); c.key(66, G)
    c = clip('mf_duck', 66, note='a high block, down under the blow, and up with the back of the fist')
    c.key(0, G); c.key(7, {'shR': -2.85, 'elR': -0.85, 'abR': -0.05, 'bend': 0.16, 'nod': -0.12, 'lean': 0.0}, 'BACK_OUT')
    c.key(16, {'shR': -0.90, 'elR': -2.15, 'abR': 0.05, 'shL': -1.05, 'elL': -2.05, 'bend': 0.0, 'lean': 0.72, 'nod': -0.40, 'hipL': -1.50, 'kneeL': 1.90, 'hipR': -0.90, 'kneeR': 2.00, 'spreadL': 0.20, 'spreadR': 0.26, 'drop': 0.245})
    c.key(25, {'lean': 0.78, 'drop': 0.250, 'twist': 0.85, 'turn': -0.55})
    c.key(33, {'shR': -1.75, 'elR': -0.12, 'abR': 0.85, 'twist': -0.75, 'turn': 0.50, 'lean': -0.06, 'nod': 0.0, 'hipL': -0.50, 'kneeL': 0.40, 'hipR': 0.40, 'kneeR': 0.20, 'drop': 0.02, 'spreadL': 0.10, 'spreadR': 0.12}, 'AUTO')
    c.key(37, {'twist': -0.95, 'abR': 1.0}); c.key(43, {'shL': -1.50, 'elL': -0.95, 'abL': 0.45, 'twist': 0.75, 'turn': -0.45, 'shR': -0.95, 'elR': -2.0, 'abR': 0.10, 'lean': 0.14}, 'AUTO'); c.key(56, G); c.key(66, G)
    return C
