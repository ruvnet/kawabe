# prep.py in.glb out.glb [shot.png]: one of the Takenomori villagers (Collection 02, the mobile level) made ready for tools/skeleton:
# its cloths and its painted points baked into one picture on one set of new UVs, one material, the game's names for its bones, tips added, 1.7 tall, feet on the ground.
# (Blender; the model is somebody else's file, so nothing in it is run: it is only read by Blender's own importer.)
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; src, out = a[0], a[1]; shot = a[2] if len(a) > 2 else None; SIZE = 2048
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); meshes = [o for o in bpy.data.objects if o.type == 'MESH']
me = max(meshes, key=lambda o: len(o.data.vertices)); [bpy.data.objects.remove(o) for o in meshes if o is not me]; M = me.data
print('mesh', me.name, len(M.vertices), 'verts', len(M.polygons), 'faces', 'materials', [m.name for m in M.materials], 'uv', [u.name for u in M.uv_layers], 'colours', [(c.name, c.domain, c.data_type) for c in M.color_attributes])
B = arm.data.bones; W = arm.matrix_world
bpy.ops.object.select_all(action='DESELECT'); me.select_set(True); bpy.context.view_layer.objects.active = me
# ---- new UVs: the head is made bigger while they are laid out, so that the face gets more of the picture than its size would give it
gi = me.vertex_groups['Head'].index; hp = B['Head'].head_local.copy(); head = [v.index for v in M.vertices if any(g.group == gi and g.weight > 0.5 for g in v.groups)]; keep = {i: M.vertices[i].co.copy() for i in head}; K = 2.6
for i in head: M.vertices[i].co = hp + (M.vertices[i].co - hp) * K
old = M.uv_layers[0] if M.uv_layers else None; at = M.uv_layers.new(name='atlas', do_init=False); M.uv_layers.active = at
if old: old.active_render = True
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.002, area_weight=0.0, correct_aspect=True, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
for i, c in keep.items(): M.vertices[i].co = c
print('head points', len(head), 'of', len(M.vertices))
# ---- every material shines with its own colour (its cloth, or its paint, times the colour of its points), and that is baked
img = bpy.data.images.new('skin', SIZE, SIZE, alpha=False); img.generated_color = (0.5, 0.45, 0.4, 1); col = M.color_attributes[0].name if M.color_attributes else None
for m in M.materials:
    T = m.node_tree; N = T.nodes; L = T.links; pb = next((n for n in N if n.type == 'BSDF_PRINCIPLED'), None); outn = next(n for n in N if n.type == 'OUTPUT_MATERIAL'); base = pb.inputs['Base Color'] if pb else None
    tex = next((n for n in N if n.type == 'TEX_IMAGE' and n.image), None); fac = tuple(base.default_value) if base else (1, 1, 1, 1); linked = base.links[0].from_node.type if base and base.links else None
    print('  material', m.name, 'tex', tex.image.name if tex else None, 'base from', linked, 'factor', [round(x, 2) for x in fac], 'metal', round(pb.inputs['Metallic'].default_value, 2) if pb else None)
    em = N.new('ShaderNodeEmission'); mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1.0
    if tex: L.new(tex.outputs['Color'], mix.inputs[6])
    else: mix.inputs[6].default_value = (1, 1, 1, 1) if base and base.links else fac                      # (a linked base colour is the points' own colour: nothing to multiply by)
    if col: va = N.new('ShaderNodeVertexColor'); va.layer_name = col; L.new(va.outputs['Color'], mix.inputs[7])
    else: mix.inputs[7].default_value = (1, 1, 1, 1)
    L.new(mix.outputs[2], em.inputs['Color']); L.new(em.outputs[0], outn.inputs['Surface'])
    tgt = N.new('ShaderNodeTexImage'); tgt.image = img; tgt.select = True; N.active = tgt
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4; sc.cycles.use_denoising = False
bpy.ops.object.bake(type='EMIT', use_selected_to_active=False, margin=10, use_clear=True); print('baked', tuple(img.size))
img.filepath_raw = out.replace('.glb', '.png'); img.file_format = 'PNG'; img.save(); img.pack()
# ---- one material with that picture; the old UVs and the colours of the points go
mat = bpy.data.materials.new('skin'); mat.use_nodes = True; pb = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); tn = mat.node_tree.nodes.new('ShaderNodeTexImage'); tn.image = img; mat.node_tree.links.new(tn.outputs['Color'], pb.inputs['Base Color']); pb.inputs['Roughness'].default_value = 0.85; pb.inputs['Metallic'].default_value = 0
M.materials.clear(); M.materials.append(mat)
for p in M.polygons: p.material_index = 0
for u in [u for u in M.uv_layers if u.name != 'atlas']: M.uv_layers.remove(u)
while M.color_attributes: M.color_attributes.remove(M.color_attributes[0])
M.uv_layers['atlas'].active_render = True
# smooth, except across a real edge
try:
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception as e: print('no custom normals to clear', str(e)[:60])
    bpy.ops.mesh.faces_shade_smooth(); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.mesh.select_mode(type='EDGE'); bpy.ops.mesh.edges_select_sharp(sharpness=math.radians(52)); bpy.ops.mesh.mark_sharp(); bpy.ops.object.mode_set(mode='OBJECT')
except Exception as e: print('smoothing skipped:', str(e)[:120]); bpy.ops.object.mode_set(mode='OBJECT')
for n in ('Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftDrape', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'HemFront', 'HemBack'):
    b = B[n]; h = W @ b.head_local; t = W @ b.tail_local; print(f'{n:12s} head {h.x:6.2f} {h.y:6.2f} {h.z:6.2f}  tail {t.x:6.2f} {t.y:6.2f} {t.z:6.2f}  parent {b.parent.name if b.parent else None}')
# how much of the cloth below the hips hangs on the hem bones rather than on the legs
low = [v for v in M.vertices if (me.matrix_world @ v.co).z < (W @ B['Hips'].head_local).z - 0.1]; names = {g.index: g.name for g in me.vertex_groups}; tot = {}
for v in low:
    for g in v.groups: tot[names[g.group]] = tot.get(names[g.group], 0) + g.weight
print('below the hips:', len(low), 'points;', ', '.join(f'{k} {v / max(1, len(low)):.2f}' for k, v in sorted(tot.items(), key=lambda x: -x[1])[:8]))
for oldn, new in (('Spine', 'Spine02'), ('Spine1', 'Spine01'), ('Spine2', 'Spine'), ('Neck', 'neck')): B[oldn].name = new
# 1.7 tall, standing on the ground, in the middle
vs = [me.matrix_world @ v.co for v in M.vertices]; lo = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs))); hi = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs))); k = 1.7 / (hi.z - lo.z); print('stood', [round(x, 3) for x in lo], [round(x, 3) for x in hi], 'scale', round(k, 4))
bpy.ops.object.select_all(action='DESELECT')
for o in (arm, me): o.select_set(True)
bpy.context.view_layer.objects.active = arm; arm.location = Vector((-(lo.x + hi.x) / 2 * k, arm.location.y * k, -lo.z * k)) + Vector((arm.location.x * k, 0, arm.location.z * k)); arm.scale = arm.scale * k
if me.parent != arm: me.location = arm.location; me.scale = me.scale * k
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# tips: where the head, the hands and the toes end
bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT'); E = arm.data.edit_bones
def tip(name, parent, at): e = E.new(name); e.head = at; e.tail = at + Vector((0, 0, 0.03)); e.parent = E[parent]; e.use_connect = False
tip('head_end', 'Head', Vector((E['Head'].head.x, E['Head'].head.y, E['Head'].head.z + (E['Head'].head.z - E['neck'].head.z) * 2.2)))
for sd in ('Left', 'Right'):
    tip(sd + 'Hand_End', sd + 'Hand', E[sd + 'HandMiddle3'].tail.copy()); f = E[sd + 'ToeBase']; d = f.head - E[sd + 'Foot'].head; tip(sd + 'Toe_end', sd + 'ToeBase', f.head + d.normalized() * d.length * 0.8)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=False, export_skins=True, export_yup=True, export_apply=False, export_image_format='AUTO', export_tangents=False, export_materials='EXPORT')
print('wrote', out)
if shot:
    sc.cycles.samples = 16; sc.render.resolution_x = 1500; sc.render.resolution_y = 760; sc.render.film_transparent = False; sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.64, 0.68, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.1
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.0; sun.rotation_euler = (math.radians(55), 0, math.radians(-30)); sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 4.3; sc.collection.objects.link(cam); sc.camera = cam; cam.location = (0, -9, 0.9); cam.rotation_euler = (math.radians(90), 0, 0)
    sc.render.resolution_x = 560; sc.render.resolution_y = 760; cam.data.ortho_scale = 1.95; hz = (arm.matrix_world @ arm.data.bones['Head'].head_local).z
    for i, (rot, scale, z) in enumerate(((0, 1.95, 0.9), (150, 1.95, 0.9), (25, 0.62, hz + 0.1))):
        arm.rotation_euler.z = math.radians(rot); cam.data.ortho_scale = scale; cam.location.z = z; sc.render.filepath = shot.replace('.png', f'_{i}.png'); bpy.ops.render.render(write_still=True)
    print('shots', shot)
