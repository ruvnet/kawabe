# What can be asked of Blender. Every job starts from an empty file, reads and writes only the paths it is given, and answers with plain numbers.
import bpy, bmesh, math, os, random, inspect as look_at
import numpy as np
from mathutils import Matrix, Vector
import parts as PT, paints, recipes, bones
C = bpy.context; D = bpy.data
def empty(): bpy.ops.wm.read_factory_settings(use_empty=True); C.scene.render.fps = 30; w = D.worlds.new('w'); C.scene.world = w; w.use_nodes = True
def meshes(): return [o for o in C.scene.objects if o.type == 'MESH']
def only(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    C.view_layer.objects.active = objs[0]
def tris(o): o.data.calc_loop_triangles(); return len(o.data.loop_triangles)
def box(objs=None):
    P = [o.matrix_world @ Vector(c) for o in (objs or meshes()) for c in o.bound_box]; return Vector([min(p[i] for p in P) for i in range(3)]), Vector([max(p[i] for p in P) for i in range(3)])
def size_of(): a, b = box(); d = b - a; return {'width': round(d.x, 3), 'height': round(d.z, 3), 'depth': round(d.y, 3)}
def load(path):
    empty(); e = os.path.splitext(path)[1].lower()
    if e == '.blend': bpy.ops.wm.open_mainfile(filepath=path, load_ui=False, use_scripts=False)
    elif e in ('.glb', '.gltf'): bpy.ops.import_scene.gltf(filepath=path)
    elif e == '.fbx': bpy.ops.import_scene.fbx(filepath=path)
    elif e == '.obj': bpy.ops.wm.obj_import(filepath=path)
    elif e == '.stl': bpy.ops.wm.stl_import(filepath=path)
    elif e == '.ply': bpy.ops.wm.ply_import(filepath=path)
    else: raise ValueError('cannot read ' + e)
    for o in list(C.scene.objects):
        if o.name.startswith('Icosphere') and not o.data.materials and len(o.data.vertices) < 50: D.objects.remove(o)      # (the glTF reader's stand-in for a bone)
    if not meshes(): raise ValueError('there is no mesh in it')
def save(path):
    e = os.path.splitext(path)[1].lower()
    if e == '.blend': bpy.ops.wm.save_as_mainfile(filepath=path, check_existing=False, compress=True)
    elif e == '.glb': bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=not any(o.type == 'ARMATURE' for o in C.scene.objects), export_animations=True, export_animation_mode='ACTIONS', export_image_format='AUTO', export_yup=True)
    elif e == '.fbx': bpy.ops.export_scene.fbx(filepath=path, path_mode='COPY', embed_textures=True)
    elif e == '.obj': bpy.ops.wm.obj_export(filepath=path)
    elif e == '.stl': bpy.ops.wm.stl_export(filepath=path)
    else: raise ValueError('cannot write ' + e)
    return {'file': path, 'bytes': os.path.getsize(path)}

def info(): return {'version': bpy.app.version_string, 'engines': ['CYCLES (processor)'], 'shapes': list(PT.SHAPES), 'paints': list(paints.KINDS), 'rigs': list(bones.RIGS), 'clips': list(bones.CLIPS), 'recipes': {k: {'about': v[1], 'measures': {n: p.default for n, p in look_at.signature(v[0]).parameters.items()}} for k, v in recipes.RECIPES.items()}}
def recipe(name, measures):
    if name not in recipes.RECIPES: raise ValueError('no such recipe: ' + name + '. There are: ' + ', '.join(recipes.RECIPES))
    return {'parts': recipes.RECIPES[name][0](**measures)}

def make(name, parts, custom, out):
    empty(); P = paints.Paints(custom); R = random.Random(7); made = []; n = {}
    if not parts: raise ValueError('a model needs at least one part')
    for q in parts:
        k = q.get('name', q['shape']); obs = PT.build(q, P, k); n[k] = n.get(k, 0) + len(obs)
        if q.get('holes'): H = [o for h in q['holes'] for o in PT.build({**h, 'bevel': 0}, P, 'hole')]; PT.cut(obs, H)
        else: H = []
        C.view_layer.update(); dg = C.evaluated_depsgraph_get()
        for o in obs:
            me = D.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); o.modifiers.clear(); o.data = me; V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); span = np.ptp(V, 0) if len(V) else np.ones(3); off = np.array([R.uniform(-9, 9) for _ in range(3)], np.float32) * (1 if q['shape'] not in ('roof', 'cloth') else 0)
            a = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', (V + off).ravel()); b = me.attributes.new('long', 'FLOAT', 'POINT'); b.data.foreach_set('value', np.full(len(V), float(np.argmax(span)), np.float32)); made.append(o)
        for h in H: D.objects.remove(h)
    only(made); bpy.ops.object.join() if len(made) > 1 else None; o = C.view_layer.objects.active; o.name = o.data.name = name; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    lo, hi = box(); return {'parts': n, 'triangles': tris(o), 'size': size_of(), 'foot': round(lo.z, 3), **{'saved': save(out)}}

def inspect(file):
    load(file); out = []
    for o in meshes():
        me = o.data; bm = bmesh.new(); bm.from_mesh(me); loose = sum(1 for v in bm.verts if not v.link_faces); open_ = sum(1 for e in bm.edges if len(e.link_faces) == 1); many = sum(1 for e in bm.edges if len(e.link_faces) > 2); bm.free(); mats = []
        for m in me.materials:
            if m: pics = [n.image for n in (m.node_tree.nodes if m.use_nodes else []) if n.type == 'TEX_IMAGE' and n.image]; mats.append({'name': m.name, 'pictures': [f'{i.name} {i.size[0]}x{i.size[1]}' for i in pics]})
        out.append({'name': o.name, 'points': len(me.vertices), 'triangles': tris(o), 'unwrapped': bool(me.uv_layers), 'loose_points': loose, 'open_edges': open_, 'edges_with_over_two_faces': many, 'materials': mats, 'bone_groups': len(o.vertex_groups), 'shape_keys': len(me.shape_keys.key_blocks) - 1 if me.shape_keys else 0})
    arms = [{'name': a.name, 'bones': [b.name for b in a.data.bones]} for a in C.scene.objects if a.type == 'ARMATURE']; total = sum(m['triangles'] for m in out); say = []
    if total > 60000: say.append('Too many triangles for one object in the game: slim it to 30,000 or fewer for near.')
    if any(not m['unwrapped'] for m in out): say.append('Not unwrapped: bake it before it goes into the game.')
    if any(m['loose_points'] for m in out): say.append('It has points that belong to no face.')
    lo, _ = box(); 
    if abs(lo.z) > .02: say.append(f'Its foot is at height {lo.z:.2f} m, not 0.')
    return {'meshes': out, 'triangles': total, 'size': size_of(), 'skeletons': arms, 'clips': [{'name': a.name, 'frames': [int(v) for v in a.frame_range]} for a in D.actions], 'advice': say}

VIEWS = {'front': (0, 8), 'right': (90, 8), 'back': (180, 8), 'left': (-90, 8), 'top': (0, 80), 'corner': (-35, 20), 'low': (-25, 2), 'high': (35, 42)}
def sunny(strength=1.0):
    w = C.scene.world; w.use_nodes = True; T = w.node_tree; b = T.nodes.get('Background') or T.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value = (.62, .74, .92, 1); b.inputs[1].default_value = .55 * strength
    o = T.nodes.get('World Output') or T.nodes.new('ShaderNodeOutputWorld'); T.links.new(b.outputs[0], o.inputs[0]); s = D.objects.new('sun', D.lights.new('sun', 'SUN')); C.collection.objects.link(s); s.data.energy = 3.4 * strength; s.data.angle = .05; s.data.color = (1, .93, .82); s.rotation_euler = (math.radians(48), 0, math.radians(-38))
def cycles(samples):
    import addon_utils
    addon_utils.enable('cycles'); S = C.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = samples; S.cycles.use_denoising = samples > 1; S.cycles.max_bounces = 4; S.render.threads_mode = 'AUTO'; return S
def render(file, out, views, size, samples, night, frame, clip, floor):
    load(file); [D.objects.remove(o) for o in list(C.scene.objects) if o.type in ('LIGHT', 'CAMERA')]; S = cycles(samples); sunny(.06 if night else 1)
    if clip: 
        a = D.actions.get(clip); arm = next((o for o in C.scene.objects if o.type == 'ARMATURE'), None)
        if not a or not arm: raise ValueError('no such clip: ' + clip + '. There are: ' + ', '.join(x.name for x in D.actions))
        arm.animation_data_create(); [setattr(t, 'mute', True) for t in arm.animation_data.nla_tracks]; arm.animation_data.action = a
        if hasattr(a, 'slots') and a.slots: arm.animation_data.action_slot = a.slots[0]
        if frame is None: frame = int(sum(a.frame_range) / 2)
    if frame is not None: S.frame_set(int(frame))
    C.view_layer.update(); lo, hi = box(); mid = (lo + hi) / 2; r = max((hi - lo).length / 2, 1e-3); cam = D.objects.new('eye', D.cameras.new('eye')); C.collection.objects.link(cam); S.camera = cam; cam.data.angle = math.radians(34); cam.data.clip_end = r * 60; cam.data.clip_start = r * .01; cam.visible_shadow = False
    if floor: bpy.ops.mesh.primitive_plane_add(size=r * 40, location=(mid.x, mid.y, 0 if lo.z < 0 < mid.z else lo.z)); g = C.object; m = paints.Paints()({'kind': 'plain', 'colour': [.30, .31, .27], 'rough': .95}); g.data.materials.append(m)
    S.render.resolution_x = S.render.resolution_y = size; S.render.resolution_percentage = 100; S.view_settings.view_transform = 'AgX'; S.render.image_settings.file_format = 'PNG'; px = []
    for v in views:
        yaw, pitch = VIEWS[v] if isinstance(v, str) else v; y, p = math.radians(yaw), math.radians(pitch); d = r / math.tan(math.radians(17)) * 1.02; cam.location = mid + Vector((math.sin(y) * math.cos(p), -math.cos(y) * math.cos(p), math.sin(p))) * d; cam.rotation_euler = (mid - cam.location).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = out + '.part.png'; bpy.ops.render.render(write_still=True); im = D.images.load(S.render.filepath, check_existing=False); a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); px.append(a.reshape(size, size, 4)); D.images.remove(im)
    os.remove(out + '.part.png'); cols = min(len(px), 3 if len(px) not in (2, 4) else 2); rows = math.ceil(len(px) / cols); sheet = np.ones((rows * size, cols * size, 4), np.float32)
    for i, a in enumerate(px): x, y = i % cols, rows - 1 - i // cols; sheet[y * size:(y + 1) * size, x * size:(x + 1) * size] = a
    im = D.images.new('sheet', cols * size, rows * size); im.pixels.foreach_set(sheet.ravel()); im.filepath_raw = out; im.file_format = 'JPEG'; im.save(quality=88); return {'picture': out, 'pixels': [cols * size, rows * size], 'views': views}

def slim(file, levels, out):
    done = []
    for i, want in enumerate(levels):
        load(file); obs = meshes(); have = sum(tris(o) for o in obs); k = min(1, want / max(1, have))
        for o in obs:
            if k >= 1: continue
            C.view_layer.objects.active = o; bm = bmesh.new(); bm.from_mesh(o.data)
            if not o.data.uv_layers: bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
            bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); m = o.modifiers.new('fewer', 'DECIMATE'); m.ratio = k; m.use_collapse_triangulate = True; only([o]); bpy.ops.object.modifier_move_to_index(modifier='fewer', index=0); bpy.ops.object.modifier_apply(modifier='fewer')
        got = sum(tris(o) for o in meshes()); done.append({'asked': want, 'triangles': got, **save(f'{out}-l{i}.glb')})
    return {'before': have, 'levels': done}

def bake(file, size, samples, margin, out, unwrap):
    load(file); obs = meshes(); only(obs); bpy.ops.object.join() if len(obs) > 1 else None; o = C.view_layer.objects.active; S = cycles(1)
    if unwrap or not o.data.uv_layers:
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name='sheet'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=margin / size, area_weight=.2); bpy.ops.object.mode_set(mode='OBJECT')
    else:
        old = o.data.uv_layers[0].name; o.data.uv_layers.active = o.data.uv_layers[0]
    if not any(m for m in o.data.materials): o.data.materials.append(paints.Paints()('plain'))
    mats = [m for m in {m.name: m for m in o.data.materials if m}.values()]; pics = {}
    def onto(name, colour): im = D.images.new(name, size, size, alpha=False, float_buffer=False); im.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'; pics[name] = im; return im
    def target(im):
        for m in mats:
            m.use_nodes = True; T = m.node_tree; n = T.nodes.get('bake-here') or T.nodes.new('ShaderNodeTexImage'); n.name = 'bake-here'; n.image = im; n.select = True; T.nodes.active = n
    def channel(name, socket, colour, times=None):      # what goes into one input of the surface, shown as light and written down
        undo = []
        for m in mats:
            T = m.node_tree; b = next((n for n in T.nodes if n.type == 'BSDF_PRINCIPLED'), None); end = next((n for n in T.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None); e = T.nodes.new('ShaderNodeEmission'); was = end.inputs[0].links[0].from_socket if end.inputs[0].links else None; i = b.inputs[socket] if b else None
            if i is not None and i.links: T.links.new(i.links[0].from_socket, e.inputs[0])
            elif i is not None: v = i.default_value; e.inputs[0].default_value = tuple(v) if hasattr(v, '__len__') else (v, v, v, 1)
            if times and b: e.inputs[1].default_value = min(1.0, b.inputs[times].default_value)
            T.links.new(e.outputs[0], end.inputs[0]); undo.append((T, e, was, end))
        target(onto(name, colour)); bpy.ops.object.bake(type='EMIT', margin=margin, use_clear=True)
        for T, e, was, end in undo: T.nodes.remove(e); was and T.links.new(was, end.inputs[0])
    channel('colour', 'Base Color', True); channel('rough', 'Roughness', False); channel('metal', 'Metallic', False); channel('glow', 'Emission Color', True, times='Emission Strength')
    target(onto('normal', False)); S.cycles.samples = max(4, samples // 2); bpy.ops.object.bake(type='NORMAL', margin=margin, use_clear=True, normal_space='TANGENT'); S.cycles.samples = samples; C.scene.world.light_settings.distance = max(size_of().values()) * .25; target(onto('open', False)); bpy.ops.object.bake(type='AO', margin=margin, use_clear=True)
    def px(n): a = np.empty(size * size * 4, np.float32); pics[n].pixels.foreach_get(a); return a.reshape(-1, 4)
    orm = np.ones((size * size, 4), np.float32); orm[:, 0], orm[:, 1], orm[:, 2] = px('open')[:, 0], px('rough')[:, 0], px('metal')[:, 0]; onto('orm', False).pixels.foreach_set(orm.ravel()); lit = float((px('glow')[:, :3].max(1) > .05).mean())
    m = D.materials.new('baked'); m.use_nodes = True; T = m.node_tree; b = T.nodes['Principled BSDF']; pic = lambda n: [t := T.nodes.new('ShaderNodeTexImage'), setattr(t, 'image', pics[n]), pics[n].pack()][0]
    T.links.new(pic('colour').outputs[0], b.inputs['Base Color']); sp = T.nodes.new('ShaderNodeSeparateColor'); T.links.new(pic('orm').outputs[0], sp.inputs[0]); T.links.new(sp.outputs[1], b.inputs['Roughness']); T.links.new(sp.outputs[2], b.inputs['Metallic']); nm = T.nodes.new('ShaderNodeNormalMap'); T.links.new(pic('normal').outputs[0], nm.inputs['Color']); T.links.new(nm.outputs[0], b.inputs['Normal'])
    if lit > 0: T.links.new(pic('glow').outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1
    o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.material_index = 0
    for a in ('rest', 'long'):
        if a in o.data.attributes: o.data.attributes.remove(o.data.attributes[a])
    return {'triangles': tris(o), 'size': size_of(), 'sheet': size, 'glowing_share': round(lit, 4), 'saved': save(out)}

def rig(file, kind, custom, out): load(file); return {**bones.rig(kind, custom, meshes(), box()), 'saved': save(out)}
def animate(file, clips, out):
    load(file); arm = next((o for o in C.scene.objects if o.type == 'ARMATURE'), None)
    if not arm: raise ValueError('it has no skeleton: rig it first')
    return {'clips': [bones.clip(arm, c) for c in clips], 'saved': save(out)}
def convert(file, out): load(file); return {'triangles': sum(tris(o) for o in meshes()), 'size': size_of(), 'saved': save(out)}
def python(code, file, out):
    if os.environ.get('KAWABE_MCP_PYTHON') != '1': raise PermissionError('running free code is switched off')
    import io, contextlib
    load(file) if file else empty(); say = io.StringIO(); g = {'bpy': bpy, 'np': np, 'math': math, 'D': D, 'C': C, 'result': {}}
    with contextlib.redirect_stdout(say): exec(compile(code, 'given', 'exec'), g)
    r = {'printed': say.getvalue()[-6000:], 'result': g.get('result')}
    if out: r['saved'] = save(out)
    return r
OPS = dict(info=info, recipe=recipe, make=make, inspect=inspect, render=render, slim=slim, bake=bake, rig=rig, animate=animate, convert=convert, python=python)
