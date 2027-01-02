# Paints worked out by Blender's own noise: no picture is loaded. A paint is a name, or { kind, colour, colour2, rough, metal, size, relief, glow, wear }.
import bpy
KINDS = {      # colour, second colour, roughness, metal, size of the pattern, how deep it is, kind of pattern
    'wood': ((.30, .17, .085), (.15, .075, .035), .68, 0, 1.0, .35, 'grain'), 'dark-wood': ((.085, .050, .032), (.030, .018, .012), .62, 0, 1.0, .35, 'grain'), 'old-wood': ((.34, .30, .25), (.15, .125, .10), .85, 0, 1.0, .55, 'grain'),
    'vermilion': ((.47, .048, .020), (.28, .026, .013), .42, 0, 1.0, .12, 'grain'), 'black-lacquer': ((.012, .011, .012), (.030, .022, .020), .22, 0, 1.0, .03, 'plain'),
    'stone': ((.34, .335, .32), (.16, .165, .155), .88, 0, 1.0, .55, 'stone'), 'mossy-stone': ((.30, .30, .28), (.095, .15, .045), .92, 0, 1.0, .6, 'moss'), 'plaster': ((.78, .75, .68), (.60, .56, .49), .90, 0, 1.0, .12, 'stone'),
    'tile': ((.085, .095, .11), (.035, .040, .050), .48, 0, 1.0, .9, 'rows'), 'thatch': ((.38, .29, .15), (.17, .12, .060), .96, 0, 1.0, .9, 'straw'), 'bamboo': ((.36, .42, .14), (.20, .27, .085), .46, 0, 1.0, .2, 'nodes'),
    'bronze': ((.30, .20, .085), (.085, .17, .13), .44, 1, 1.0, .25, 'stone'), 'iron': ((.075, .075, .080), (.13, .065, .035), .52, 1, 1.0, .3, 'stone'), 'gold': ((.85, .56, .18), (.62, .36, .09), .28, 1, 1.0, .06, 'plain'),
    'rope': ((.56, .45, .26), (.32, .24, .12), .95, 0, 1.0, .9, 'twist'), 'cloth': ((.10, .13, .30), (.065, .085, .21), .92, 0, 1.0, .35, 'weave'), 'paper': ((.86, .80, .66), (.74, .66, .50), .88, 0, 1.0, .05, 'plain'), 'lit-paper': ((1.0, .78, .44), (.95, .62, .27), .88, 0, 1.0, .05, 'glow'),
    'leaf': ((.10, .24, .045), (.045, .12, .020), .72, 0, 1.0, .3, 'stone'), 'earth': ((.20, .135, .080), (.10, .065, .038), .97, 0, 1.0, .7, 'stone'), 'plain': ((.5, .5, .5), (.5, .5, .5), .7, 0, 1.0, 0, 'plain') }

class Paints:
    def __init__(self, custom=None): self.made = {}; self.custom = custom or {}
    def __call__(self, want):
        key = str(want)
        if key in self.made: return self.made[key]
        q = dict(self.custom.get(want, {'kind': want}) if isinstance(want, str) else want); kind = q.get('kind', 'plain')
        if kind not in KINDS: raise ValueError(f'no such paint: {kind}. There are: ' + ', '.join(KINDS))
        c1, c2, rough, metal, size, relief, pat = KINDS[kind]
        if 'colour' in q: c1 = q['colour']; c2 = q.get('colour2', [v * .55 for v in c1])
        m = self.made[key] = make(f'{kind}-{len(self.made)}', c1, q.get('colour2', c2), q.get('rough', rough), q.get('metal', metal), q.get('size', size), q.get('relief', relief), pat, q.get('glow', 2.2 if pat == 'glow' else 0), q.get('wear', .5)); return m

def make(name, c1, c2, rough, metal, size, relief, pat, glow, wear):
    m = bpy.data.materials.new(name); m.use_nodes = True; T = m.node_tree; N, L = T.nodes, T.links; b = N['Principled BSDF']; add = lambda t, **k: [n := N.new(t), [setattr(n, a, v) for a, v in k.items()]][0]
    co = add('ShaderNodeAttribute', attribute_name='rest'); mp = add('ShaderNodeMapping'); L.new(co.outputs['Vector'], mp.inputs['Vector'])      # (each part's own frame, kept in the mesh: parts can be joined and still carry their pattern)
    mp.inputs['Scale'].default_value = [1 / size] * 3
    def noisy(scale, stretch=(1, 1, 1), detail=6, rough_=.6): k = add('ShaderNodeMapping'); L.new(mp.outputs[0], k.inputs[0]); k.inputs['Scale'].default_value = stretch; n = add('ShaderNodeTexNoise'); L.new(k.outputs[0], n.inputs['Vector']); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough_; return n.outputs[0]
    def waves(scale, direction, distort=1.0, along=None): w = add('ShaderNodeTexWave', bands_direction=direction); L.new(mp.outputs[0], w.inputs['Vector']); w.inputs['Scale'].default_value = scale; w.inputs['Distortion'].default_value = distort; w.inputs['Detail'].default_value = 2; return w.outputs[1]
    def math_(op, a, c, clamp=True): n = add('ShaderNodeMath', operation=op, use_clamp=clamp); [L.new(v, n.inputs[i]) if hasattr(v, 'links') else setattr(n.inputs[i], 'default_value', v) for i, v in enumerate((a, c))]; return n.outputs[0]
    def ramp(v, lo, hi): r = add('ShaderNodeMapRange'); L.new(v, r.inputs[0]); r.inputs[1].default_value = lo; r.inputs[2].default_value = hi; return r.outputs[0]
    big = noisy(1.6, detail=3)
    at = add('ShaderNodeAttribute', attribute_name='long')      # wood's grain runs the long way of the part: 0 along x, 1 along y, 2 along z (ops.py writes it)
    if pat == 'grain':
        g = [noisy(34, tuple(.05 if a == k else 1 for a in range(3)), 8, .68) for k in range(3)]; i0 = math_('COMPARE', at.outputs['Fac'], 0); i1 = math_('COMPARE', at.outputs['Fac'], 1); i2 = math_('COMPARE', at.outputs['Fac'], 2); h = math_('ADD', math_('ADD', math_('MULTIPLY', g[0], i0), math_('MULTIPLY', g[1], i1)), math_('MULTIPLY', g[2], i2)); h = ramp(h, .30, .70)
    elif pat == 'rows': h = math_('MULTIPLY', ramp(waves(1.15, 'X', 0), .05, .8), ramp(waves(1.0, 'Z', 0), .0, .30))
    elif pat == 'straw': h = ramp(noisy(60, (1, .06, .06), 6, .7), .32, .68)
    elif pat == 'nodes': h = ramp(waves(.9, 'Y', 0), .02, .10)
    elif pat == 'twist': h = ramp(waves(6, 'DIAGONAL', .4), .1, .9)
    elif pat == 'weave': h = math_('MULTIPLY', waves(30, 'X', 0), waves(30, 'Y', 0))
    elif pat in ('plain', 'glow'): h = noisy(5, detail=4)
    else: h = ramp(noisy(5.5, detail=10, rough_=.66), .28, .72)
    k = h
    if pat == 'moss': geo = add('ShaderNodeNewGeometry'); sep = add('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], sep.inputs[0]); up = ramp(sep.outputs[2], -.1, .9); k = math_('SUBTRACT', 1.0, ramp(math_('ADD', math_('MULTIPLY', up, .42), math_('ADD', math_('MULTIPLY', noisy(3.2, detail=7), .62), math_('MULTIPLY', h, .16), False), False), .60, .86))
    mix = add('ShaderNodeMix', data_type='RGBA'); L.new(k, mix.inputs[0]); mix.inputs[6].default_value = (*c2[:3], 1); mix.inputs[7].default_value = (*c1[:3], 1)
    dull = add('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); dull.inputs[0].default_value = wear if pat != 'glow' else 0; L.new(mix.outputs[2], dull.inputs[6]); g2 = ramp(big, .25, .75); lo = add('ShaderNodeMapRange'); L.new(g2, lo.inputs[0]); lo.inputs[3].default_value = .62; lo.inputs[4].default_value = 1.12; cmb = add('ShaderNodeCombineColor'); [L.new(lo.outputs[0], i) for i in cmb.inputs[:3]]; L.new(cmb.outputs[0], dull.inputs[7]); L.new(dull.outputs[2], b.inputs['Base Color'])
    rr = add('ShaderNodeMapRange'); L.new(h, rr.inputs[0]); rr.inputs[3].default_value = min(1, rough + .10); rr.inputs[4].default_value = max(.05, rough - .08); L.new(rr.outputs[0], b.inputs['Roughness']); b.inputs['Metallic'].default_value = metal
    if relief > 0: bp = add('ShaderNodeBump'); bp.inputs['Strength'].default_value = min(1, relief); bp.inputs['Distance'].default_value = .012 * size; L.new(h, bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    if glow: L.new(dull.outputs[2], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = glow
    return m
