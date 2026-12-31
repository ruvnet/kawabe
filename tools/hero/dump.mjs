import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import fs from 'fs';
const rq = createRequire('/home/claude/dl/gt/'); const im = async n => import(pathToFileURL(rq.resolve(n)).href);
const { NodeIO } = await im('@gltf-transform/core'); const { ALL_EXTENSIONS } = await im('@gltf-transform/extensions');
const d = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2]); const p = d.getRoot().listMeshes()[0].listPrimitives()[0];
const w = (n, a) => fs.writeFileSync('/home/claude/hero/' + n, Buffer.from(a.buffer, a.byteOffset, a.byteLength));
w('pos.f32', new Float32Array(p.getAttribute('POSITION').getArray())); w('nrm.f32', new Float32Array(p.getAttribute('NORMAL').getArray())); w('uv.f32', new Float32Array(p.getAttribute('TEXCOORD_0').getArray())); w('idx.u32', new Uint32Array(p.getIndices().getArray()));
