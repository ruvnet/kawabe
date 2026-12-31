import { createRequire } from 'module'; const rq = createRequire('/home/claude/dl/gt/');
import { pathToFileURL } from 'url'; const im = async n => import(pathToFileURL(rq.resolve(n)).href);
const { NodeIO } = await im('@gltf-transform/core'); const { ALL_EXTENSIONS } = await im('@gltf-transform/extensions');
const F = await im('@gltf-transform/functions'); const { MeshoptSimplifier } = await im('meshoptimizer'); const sharp = rq('sharp'); const fs = await import('fs');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS); const d = await io.read('/home/claude/dl/hero/hero.glb');
await d.transform(F.dequantize()); await MeshoptSimplifier.ready;
for (const t of d.getRoot().listTextures()) { const m = await sharp(t.getImage()).metadata(); console.log(t.getName(), t.getImage().length, m.width, m.height, m.format); fs.writeFileSync('/home/claude/hero/tex_' + t.getName().split('_')[0] + '.' + m.format, t.getImage()); }
const p = d.getRoot().listMeshes()[0].listPrimitives()[0]; const pos = new Float32Array(p.getAttribute('POSITION').getArray()), nrm = new Float32Array(p.getAttribute('NORMAL').getArray()), uv = new Float32Array(p.getAttribute('TEXCOORD_0').getArray()), idx = new Uint32Array(p.getIndices().getArray());
// connected pieces, by position
const n = pos.length / 3, key = new Map(), rep = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = pos[i*3].toFixed(5)+','+pos[i*3+1].toFixed(5)+','+pos[i*3+2].toFixed(5); if (!key.has(k)) key.set(k, i); rep[i] = key.get(k); }
const par = rep.slice(); const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
for (let t = 0; t < idx.length; t += 3) { const a = find(rep[idx[t]]), b = find(rep[idx[t+1]]); par[a] = b; const c = find(rep[idx[t+2]]); par[find(b)] = c; }
const cs = new Map(); for (let t = 0; t < idx.length; t += 3) { const c = find(rep[idx[t]]); let o = cs.get(c); if (!o) cs.set(c, o = { t: 0, lo: [9,9,9], hi: [-9,-9,-9] }); o.t++; for (let q = 0; q < 3; q++) for (let k = 0; k < 3; k++) { const v = pos[idx[t+q]*3+k]; o.lo[k] = Math.min(o.lo[k], v); o.hi[k] = Math.max(o.hi[k], v); } }
const L = [...cs.values()].sort((a, b) => b.t - a.t); console.log('pieces', L.length); for (const o of L.slice(0, 14)) console.log(o.t, o.lo.map(v => v.toFixed(3)).join(' '), '|', o.hi.map(v => v.toFixed(3)).join(' '));
for (const target of [40000, 24000, 16000]) {
  const attr = new Float32Array(n * 5); for (let i = 0; i < n; i++) { attr.set([nrm[i*3], nrm[i*3+1], nrm[i*3+2], uv[i*2], uv[i*2+1]], i * 5); }
  let [ix, err] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, attr, 5, [0.35, 0.35, 0.35, 1.0, 1.0], null, target * 3, 0.05, []);
  const map = new Map(), P = [], N = [], U = [], I = new Uint32Array(ix.length); for (let i = 0; i < ix.length; i++) { const v = ix[i]; if (!map.has(v)) { map.set(v, map.size); P.push(pos[v*3], pos[v*3+1], pos[v*3+2]); N.push(nrm[v*3], nrm[v*3+1], nrm[v*3+2]); U.push(uv[v*2], uv[v*2+1]); } I[i] = map.get(v); }
  console.log('target', target, 'got', ix.length / 3, 'verts', map.size, 'error', err.toFixed(5));
  const buf = d.getRoot().listBuffers()[0], q = d.createPrimitive().setMaterial(p.getMaterial()); const acc = (a, t) => d.createAccessor().setType(t).setArray(a).setBuffer(buf);
  q.setAttribute('POSITION', acc(new Float32Array(P), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(N), 'VEC3')).setAttribute('TEXCOORD_0', acc(new Float32Array(U), 'VEC2')).setIndices(acc(I, 'SCALAR'));
  const mesh = d.getRoot().listMeshes()[0]; for (const o of mesh.listPrimitives()) mesh.removePrimitive(o); mesh.addPrimitive(q); await io.write(`/home/claude/hero/slim${target / 1000}.glb`, d);
}
