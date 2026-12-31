# view.py in.npz out.png mode views ortho cx cy cz res   (mode tex | key of an nx3 colour array in the file)
import bpy,sys,math,numpy as np
from mathutils import Vector
a=sys.argv[1:]; d=np.load(a[0]); out=a[1]; mode=a[2]; views=[tuple(map(float,v.split('/'))) for v in a[3].split(',')]; sc=float(a[4]); c=[float(v) for v in a[5].split(',')]; res=int(a[6])
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
p=d['p']; me=bpy.data.meshes.new('m'); me.from_pydata([(-x,-z,y) for x,y,z in p.tolist()] if False else [(x,-z,y) for x,y,z in p.tolist()],[],d['i'].tolist()); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
ob=bpy.data.objects.new('o',me); s.collection.objects.link(ob)
mat=bpy.data.materials.new('m'); mat.use_nodes=True; nt=mat.node_tree; bs=nt.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value=.9; me.materials.append(mat)
if mode=='tex':
    uv=me.uv_layers.new(name='u'); l=d['i'].reshape(-1); u=d['uv'][l].copy(); u[:,1]=1-u[:,1]; uv.data.foreach_set('uv',u.reshape(-1).astype('f4'))
    t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load('/home/claude/hero/tex_Color.jpeg'); nt.links.new(t.outputs[0],bs.inputs['Base Color'])
else:
    ca=me.color_attributes.new('c','FLOAT_COLOR','POINT'); q=np.ones((len(p),4),'f4'); q[:,:3]=d[mode]; ca.data.foreach_set('color',q.reshape(-1)); t=nt.nodes.new('ShaderNodeVertexColor'); t.layer_name='c'; nt.links.new(t.outputs[0],bs.inputs['Base Color'])
s.render.engine='CYCLES'; s.cycles.samples=10; s.cycles.use_denoising=False; s.render.resolution_x=res*len(views); s.render.resolution_y=res; s.view_settings.view_transform='Standard'
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.78,.85,1)
sun=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); sun.data.energy=2.2; s.collection.objects.link(sun)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=sc
s.render.resolution_x=res; C=Vector((c[0],-c[2],c[1])); import os
for i,(az,el) in enumerate(views):
    r=math.radians(az); e=math.radians(el); D=Vector((math.sin(r)*math.cos(e),-math.cos(r)*math.cos(e),math.sin(e))); cam.location=C+D*8; cam.rotation_euler=(C-cam.location).to_track_quat('-Z','Y').to_euler(); sun.rotation_euler=(math.radians(45),0,r+.5)
    s.render.filepath=f'/tmp/v_{os.getpid()}_{i}.png'; bpy.ops.render.render(write_still=True)
print('VIEWS',os.getpid(),len(views))
