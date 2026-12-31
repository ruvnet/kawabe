# Things of the sea bed, grown by Infinigen (Princeton Vision & Learning Lab, BSD-3-Clause) in Blender without a window, slimmed there, and saved as plain points.
import bpy, sys, numpy as np, time, traceback
from infinigen.core.util.math import FixedSeed
import infinigen.assets.objects.corals.generate as cg, infinigen.assets.objects.underwater.seaweed as sw, infinigen.assets.objects.underwater.urchin as ur, infinigen.assets.objects.mollusk.shell as sh
def coral(base):
    def go(seed):
        f = cg.CoralFactory(seed, base_factory=getattr(cg, base), coarse=False) if False else getattr(cg, base.replace('BaseCoral','Coral'))(seed) if hasattr(cg, base.replace('BaseCoral','Coral')) else cg.CoralFactory(seed)
        return f.create_asset(face_size=0.03, realize=True, i=0, distance=5, location=(0,0,0), rotation=(0,0,0))
    return go
def plain(F):
    return lambda seed: F(seed).create_asset(face_size=0.03, i=0, distance=5, location=(0,0,0), rotation=(0,0,0))
JOBS = {'fan': (coral('FanBaseCoralFactory'), 3, 3400), 'table': (coral('TableBaseCoralFactory'), 5, 1400), 'elkhorn': (coral('ElkhornBaseCoralFactory'), 7, 3000), 'brain': (coral('BrainBaseCoralFactory'), 2, 1500), 'tube': (coral('TubeBaseCoralFactory'), 4, 1500), 'bush': (coral('BushBaseCoralFactory'), 6, 1700), 'star': (coral('StarBaseCoralFactory'), 1, 1400), 'cauliflower': (coral('CauliflowerBaseCoralFactory'), 8, 2200),
  'kelp': (plain(sw.SeaweedFactory), 3, 900), 'weed': (plain(sw.SeaweedFactory), 11, 900), 'urchin': (plain(ur.UrchinFactory), 2, 700), 'scallop': (plain(lambda s: sh.ScallopBaseFactory(s)), 2, 500)}
import os
K = float(os.environ.get('K', '1')); TAG = os.environ.get('LODTAG', '')
want = sys.argv[1:] or list(JOBS)
for name in want:
    go, seed, tris = JOBS[name]; t = time.time()
    try:
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        with FixedSeed(seed): o = go(seed)
        bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); V = []; F = []; n = 0
        for q in [o] + list(o.children_recursive):
            if q.type != 'MESH': continue
            m = q.evaluated_get(dg).to_mesh(); m.calc_loop_triangles(); v = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', v); f = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('vertices', f)
            v = v.reshape(-1, 3); M = np.array(q.matrix_world); v = v @ M[:3, :3].T + M[:3, 3]; V.append(v); F.append(f.reshape(-1, 3) + n); n += len(v)
        V = np.concatenate(V); F = np.concatenate(F); me = bpy.data.meshes.new('j'); me.from_pydata(V.tolist(), [], F.tolist()); j = bpy.data.objects.new('j', me); bpy.context.scene.collection.objects.link(j)
        r = j.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = float(__import__('os').environ.get('VOX', '0.022')); r.use_smooth_shade = True; k = j.modifiers.new('k', 'SMOOTH'); k.factor = 0.4; k.iterations = 2; d = j.modifiers.new('d', 'DECIMATE'); bpy.context.view_layer.update(); d.show_viewport = False; bpy.context.view_layer.update(); full = len(j.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh().loop_triangles) or 1; mm = j.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); mm.calc_loop_triangles(); full = len(mm.loop_triangles); d.show_viewport = True; d.ratio = min(1, K * tris / full); bpy.context.view_layer.update(); m = j.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles()
        P = np.array([v.co[:] for v in m.vertices], np.float32); N = np.array([v.normal[:] for v in m.vertices], np.float32); T = np.array([t.vertices[:] for t in m.loop_triangles], np.int32)
        np.savez_compressed(f'{name}{TAG}.npz', P=P, N=N, T=T); print('OK', name, 'from', len(F), 'to', len(T), 'size', np.round(P.max(0) - P.min(0), 2), f'{time.time() - t:.0f}s', flush=True)
    except Exception as e: print('NO', name, repr(e)[:300], traceback.format_exc()[-500:], flush=True)
