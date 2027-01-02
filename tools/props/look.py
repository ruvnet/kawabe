# A plain picture of a model from its four sides and above, to see which way it faces and what its back is like: python3 -I look.py model.glb out.jpg [size]
import sys, json, struct, io
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
def load(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+n]); base = 20 + n + 8; V = j['bufferViews']
    def acc(i):
        a = j['accessors'][i]; v = V[a['bufferView']]; c = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(b, c, a['count'] * k, base + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
    p = j['meshes'][0]['primitives'][0]; A = p['attributes']; img = lambda t: Image.open(io.BytesIO(b[base + V[j['images'][j['textures'][t['index']]['source']]['bufferView']].get('byteOffset', 0):][:V[j['images'][j['textures'][t['index']]['source']]['bufferView']]['byteLength']])).convert('RGB')
    m = j['materials'][0]; return acc(A['POSITION']), acc(A['NORMAL']), acc(A['TEXCOORD_0']), acc(p['indices']).reshape(-1, 3), img(m['pbrMetallicRoughness']['baseColorTexture']), img(m['pbrMetallicRoughness']['metallicRoughnessTexture']), img(m['normalTexture'])
def shining(path):      # the picture of what shines by itself, or black if the model has none
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+n]); t = j['materials'][0].get('emissiveTexture')
    if not t: return Image.new('RGB', (64, 64))
    v = j['bufferViews'][j['images'][j['textures'][t['index']]['source']]['bufferView']]; o = 28 + n + v.get('byteOffset', 0); return Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB')
def view(P, N, UV, F, tex, yaw, pitch, S):
    c, s = np.cos(yaw), np.sin(yaw); Q = np.stack([P[:,0]*c + P[:,2]*s, P[:,1], -P[:,0]*s + P[:,2]*c], 1); c, s = np.cos(pitch), np.sin(pitch); Q = np.stack([Q[:,0], Q[:,1]*c - Q[:,2]*s, Q[:,1]*s + Q[:,2]*c], 1)
    k = S * 0.86; X = Q[:,0]*k + S/2; Y = S/2 - Q[:,1]*k; Z = Q[:,2]; out = np.full((S, S, 3), 225, np.float32); zb = np.full((S, S), -1e9); T = np.asarray(tex.resize((1024, 1024)), np.float32)
    for f in F:
        x, y, z = X[f], Y[f], Z[f]; x0, x1, y0, y1 = max(0, int(x.min())), min(S-1, int(x.max())+1), max(0, int(y.min())), min(S-1, int(y.max())+1)
        d = (x[1]-x[0])*(y[2]-y[0]) - (x[2]-x[0])*(y[1]-y[0])
        if x1 < x0 or y1 < y0 or d > -1e-9 and d < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(x0, x1+1)+.5, np.arange(y0, y1+1)+.5); b1 = ((gx-x[0])*(y[2]-y[0]) - (x[2]-x[0])*(gy-y[0]))/d; b2 = ((x[1]-x[0])*(gy-y[0]) - (gx-x[0])*(y[1]-y[0]))/d; b0 = 1-b1-b2; m = (b0 >= -1e-6) & (b1 >= -1e-6) & (b2 >= -1e-6)
        if not m.any(): continue
        zz = b0*z[0]+b1*z[1]+b2*z[2]; w = zb[y0:y1+1, x0:x1+1]; m &= zz > w
        if not m.any(): continue
        u = b0*UV[f[0],0]+b1*UV[f[1],0]+b2*UV[f[2],0]; v = b0*UV[f[0],1]+b1*UV[f[1],1]+b2*UV[f[2],1]; w[m] = zz[m]; out[y0:y1+1, x0:x1+1][m] = T[np.clip((v[m]*1024).astype(int), 0, 1023), np.clip((u[m]*1024).astype(int), 0, 1023)]
    return Image.fromarray(out.astype(np.uint8))
if __name__ == '__main__':
    P, N, UV, F, col, orm, nrm = load(sys.argv[1]); S = int(sys.argv[3]) if len(sys.argv) > 3 else 480; P = P - (P.max(0) + P.min(0)) / 2; P = P / np.ptp(P, 0).max(); sheet = Image.new('RGB', (S*3, S*2))
    for i, (y, p) in enumerate([(0, 0), (np.pi/2, 0), (np.pi, 0), (-np.pi/2, 0), (0, np.pi/2), (-.6, .4)]): sheet.paste(view(P, N, UV, F, col, y, p, S), (i % 3 * S, i // 3 * S))
    sheet.save(sys.argv[2], quality=88); print(len(P), 'points', len(F), 'faces', col.size, np.ptp(P, 0))
