# what a GLB holds: primitives with their materials, textures and UV ranges; the joints; the animations.  python3 -I glbinfo.py file.glb [more]
import sys, json, struct
def load(p):
    b=open(p,'rb').read(); n=struct.unpack_from('<I',b,12)[0]; j=json.loads(b[20:20+n]); o=20+n; m=struct.unpack_from('<I',b,o)[0]; return j, b[o+8:o+8+m]
CT={5120:'b',5121:'B',5122:'h',5123:'H',5125:'I',5126:'f'}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(j,bin,i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; n=NC[a['type']]; f=CT[a['componentType']]; sz=struct.calcsize(f)*n; st=v.get('byteStride',sz); off=v.get('byteOffset',0)+a.get('byteOffset',0)
    return [struct.unpack_from('<'+f*n,bin,off+k*st) for k in range(a['count'])]
for p in sys.argv[1:]:
    j,bin=load(p); print('==',p.split('/')[-1], 'meshes',len(j['meshes']),'materials',len(j.get('materials',[])),'images',len(j.get('images',[])),'skins',len(j.get('skins',[])),'nodes',len(j['nodes']))
    for mi,m in enumerate(j['meshes']):
        for pr in m['primitives']:
            mat=j['materials'][pr['material']]; pb=mat.get('pbrMetallicRoughness',{}); t=pb.get('baseColorTexture'); img=j['textures'][t['index']]['source'] if t else None
            uv=acc(j,bin,pr['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in pr['attributes'] else []; us=[u[0] for u in uv]; vs=[u[1] for u in uv]
            print('  mesh',mi,(m.get('name') or '')[:18].ljust(18),'mat',mat.get('name','')[:16].ljust(16),'img',img,'verts',j['accessors'][pr['attributes']['POSITION']]['count'],'tris',j['accessors'][pr['indices']]['count']//3,'uv',('%.2f..%.2f %.2f..%.2f'%(min(us),max(us),min(vs),max(vs))) if uv else '-','factor',[round(x,2) for x in pb.get('baseColorFactor',[1,1,1,1])],'alpha',mat.get('alphaMode','OPAQUE'),'2side',mat.get('doubleSided',False),'extra',[k for k in mat if k not in('name','pbrMetallicRoughness','doubleSided','alphaMode')])
    for ii,im in enumerate(j.get('images',[])):
        v=j['bufferViews'][im['bufferView']]; d=bin[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]; w,h=struct.unpack_from('>II',d,16) if d[:4]==b'\x89PNG' else (0,0); print('  image',ii,im.get('name','')[:24],im.get('mimeType'),w,h,len(d)//1024,'kB')
    for s in j.get('skins',[]): print('  joints',len(s['joints']),' '.join(j['nodes'][n].get('name','?') for n in s['joints'])[:900])
    print('  anims',[(a.get('name'),len(a['channels'])) for a in j.get('animations',[])])
    mn=[1e9]*3; mx=[-1e9]*3
    for m in j['meshes']:
        for pr in m['primitives']:
            a=j['accessors'][pr['attributes']['POSITION']]; mn=[min(x,y) for x,y in zip(mn,a['min'])]; mx=[max(x,y) for x,y in zip(mx,a['max'])]
    print('  bounds',[round(x,3) for x in mn],[round(x,3) for x in mx])
