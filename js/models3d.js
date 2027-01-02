// Buildings and objects that were modelled and painted elsewhere (docs/adr/0076): a keep, a gate, houses, a cart. Each comes three times: for near, for the
// middle distance and for far, with fewer faces and smaller pictures each time. The pictures are its colour, with how much of it is lit from within; and how its surface leans, how rough it is, how open to the sky. As many of each as are wanted are drawn in one go.
// What is where comes from whoever puts it up (js/city.js); which of it is seen, and how finely, is settled here, for the eye, for the sun and for the river.
import { PROPDATA } from './propdata.js';
import { fetchAgain } from './again.js';
export const PROP_STRIDE = 16, SEAT = 48;

// the light is that of everything else (LIT in js/gfx.js), told only what the surface is and what of it shines
export const litFor = (LIT) => {
  const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('props: the light has changed: ' + a.slice(0, 60)); return s.replace(a, b); };
  let s = swap(LIT, '@group(1) @binding(0) var<uniform> o: O;', 'var<private> o: O; var<private> propGlow: f32; var<private> propShine: vec3f; var<private> propOpen: f32 = 1.0;');
  s = swap(s, 'if (kind() > 3.5) { sf = Surf(i.col, n0, select(0.82, skinRough, skinRough >= 0.0), skinMetal, 1.0); }', 'if (true) { sf = Surf(i.col, n0, skinRough, 0.0, propOpen); }');
  return swap(s, 'var emis = 0.0; var glow = 0.0; var shine = vec3f(2.7, 1.02, 0.19);', 'var emis = propGlow; var glow = 0.0; var shine = propShine;');
};
export const PROPS = /* wgsl */`
@group(1) @binding(0) var propTex: texture_2d_array<f32>;
@group(1) @binding(1) var propSmp: sampler;
struct PO { @builtin(position) pos: vec4f, @location(0) wpos: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) @interpolate(flat) look: vec2f };
// a point lies in a box from -1 to 1; at: where the box stands (the middle of its foot) and how it is turned; size: half its width, its height, half its depth; look: lighter or darker, and how much its windows shine
// tip: how it lies over, for what floats: about its width, about its length, and how high over its foot it turns
fn tipped(v: vec3f, t: vec3f) -> vec3f { let a = cos(t.x); let b = sin(t.x); let c = cos(t.y); let d = sin(t.y); let u = vec3f(v.x * c - v.y * d, v.x * d + v.y * c, v.z); return vec3f(u.x, u.y * a - u.z * b, u.y * b + u.z * a); }
fn placed(p: vec3f, at: vec4f, size: vec3f, tip: vec3f) -> vec3f { let c = cos(at.w); let s = sin(at.w); let k = vec3f(0.0, tip.z, 0.0); let q = tipped(vec3f(p.x * size.x, (p.y * 0.5 + 0.5) * size.y, p.z * size.z) - k, tip) + k; return vec3f(at.x + q.x * c + q.z * s, at.y + q.y, at.z - q.x * s + q.z * c); }
@vertex fn vsProp(@location(0) p: vec4f, @location(1) n: vec4f, @location(2) uv: vec2f, @location(3) at: vec4f, @location(4) size: vec4f, @location(5) look: vec4f) -> PO {
  var v: PO; v.wpos = placed(p.xyz, at, size.xyz, look.yzw); let c = cos(at.w); let s = sin(at.w); let m = tipped(n.xyz / vec3f(size.x, size.y * 0.5, size.z), look.yzw); v.n = normalize(vec3f(m.x * c + m.z * s, m.y, -m.x * s + m.z * c)); v.uv = uv; v.look = vec2f(size.w, look.x); v.pos = g.viewProj * vec4f(v.wpos, 1.0); return v;
}
@vertex fn vsPropShadow(@location(0) p: vec4f, @location(3) at: vec4f, @location(4) size: vec4f, @location(5) look: vec4f) -> @builtin(position) vec4f { return g.lightVP * vec4f(placed(p.xyz, at, size.xyz, look.yzw), 1.0); }
@fragment fn fsProp(h: PO) -> @location(0) vec4f {
  let c = textureSample(propTex, propSmp, h.uv, 0); let q = textureSample(propTex, propSmp, h.uv, 1); let dpx = dpdx(h.wpos); let dpy = dpdy(h.wpos); let dux = dpdx(h.uv); let duy = dpdy(h.uv);
  if (under(h.wpos)) { discard; }
  o.params = vec4f(1.0, 0.0, 0.0, 0.0); o.tint = vec4f(0.0);
  var i: VO; i.pos = h.pos; i.wpos = h.wpos; i.a = -4.5; let N = normalize(h.n); let away = distance(h.wpos, g.camPos.xyz);
  // the way the picture lies on it, from how both change from one pixel to the next
  let r1 = cross(dpy, N); let r2 = cross(N, dpx); let sg = sign(dot(dpx, r1)); let T = (r1 * dux.x + r2 * duy.x) * sg; let B = (r1 * dux.y + r2 * duy.y) * sg; let big = max(dot(T, T), dot(B, B)); let m = (q.xy * 2.0 - 1.0) * step(1e-20, big);
  i.n = normalize(N + (T * m.x + B * m.y) * inverseSqrt(max(big, 1e-20)));
  var alb = pow(c.rgb, vec3f(1.6)) * 1.04 * h.look.x * (1.0 + 0.9 * c.a); skinRough = mix(0.45, 1.0, q.b);
  i.col = alb; propOpen = q.a * (1.12 + 0.50 * (1.0 - abs(N.y)));      /* (light thrown back from the street and the house across it) */ propGlow = c.a * h.look.y; propShine = c.rgb * c.rgb * vec3f(2.7, 1.9, 1.15) + c.rgb * 0.10;
  if (SLIM) { given = vec4f(skinRough, propGlow, propOpen, 0.0); givenShine = propShine; return vec4f(shadeSlim(i).rgb, away); }
  return vec4f(shade(i).rgb, away);
}`;

export function createProps({ device, LIT, bglG, bglS, HDR, SAMPLES, named }) {
  const P = { models: new Map(), sets: new Map(), bin: [], half: false, least: false, busy: 0, stats: { drawn: 0, tris: 0 } }, VB = GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST;
  let pipe = null, bgl = null, smp = null, inst = null, cap = 0, data = new Float32Array(0);
  function pipes() {
    if (pipe) return pipe; const m = device.createShaderModule({ code: litFor(LIT) + PROPS }); named?.(['buildings and objects', m]);
    bgl = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 2, texture: { viewDimension: '2d-array' } }, { binding: 1, visibility: 2, sampler: {} }] }); smp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8, addressModeU: 'repeat', addressModeV: 'repeat' });
    const buffers = [{ arrayStride: PROP_STRIDE, attributes: [{ shaderLocation: 0, offset: 0, format: 'snorm16x4' }, { shaderLocation: 1, offset: 8, format: 'snorm8x4' }, { shaderLocation: 2, offset: 12, format: 'unorm16x2' }] }, { arrayStride: SEAT, stepMode: 'instance', attributes: [{ shaderLocation: 3, offset: 0, format: 'float32x4' }, { shaderLocation: 4, offset: 16, format: 'float32x4' }, { shaderLocation: 5, offset: 32, format: 'float32x4' }] }], primitive = { topology: 'triangle-list', cullMode: 'none' }, depthStencil = { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' }, lay = (...g) => device.createPipelineLayout({ bindGroupLayouts: g });
    pipe = { main: device.createRenderPipeline({ layout: lay(bglG, bgl, bglS), vertex: { module: m, entryPoint: 'vsProp', buffers }, fragment: { module: m, entryPoint: 'fsProp', constants: { EYE: 0, KIND: 0 }, targets: [{ format: HDR }] }, primitive, depthStencil, multisample: { count: SAMPLES } }),
      mirror: device.createRenderPipeline({ layout: lay(bglG, bgl, bglS), vertex: { module: m, entryPoint: 'vsProp', buffers }, fragment: { module: m, entryPoint: 'fsProp', targets: [{ format: HDR }] }, primitive, depthStencil }),
      shadow: device.createRenderPipeline({ layout: lay(bglG), vertex: { module: m, entryPoint: 'vsPropShadow', buffers }, primitive, depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 2, depthBiasSlopeScale: 2.5 } }) };
    return pipe;
  }
  // a model is fetched once, when something first asks for it: what is seen from a distance at once, and the finest when somebody first comes close. On phones its pictures are taken at half their size, and on the lowest setting the middle one is the finest there is
  const pic = async (u) => { const r = await fetchAgain(u); if (!r.ok) throw new Error(u); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }, plain = (t) => { const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }, rest = () => new Promise(r => setTimeout(r, 0));
  // a packed model (tools/props/pack.py): points and faces sorted into planes, as differences, deflated; its three pictures side by side in one
  async function unpack(text, L) {
    const u = new Uint8Array(await new Response(new Blob([plain(text)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()), n = L.points, cut = n * PROP_STRIDE, f = L.faces / 3, out = new ArrayBuffer(Math.ceil((cut + L.faces * (L.wide ? 4 : 2)) / 4) * 4), h = new Uint16Array(out, 0, cut / 2), b = new Uint8Array(out), ix = L.wide ? new Uint32Array(out, cut, L.faces) : new Uint16Array(out, cut, L.faces); let p = 0;
    for (let c = 0; c < 6; c++, p += 2 * n) { const at = c < 4 ? c : c + 2; for (let i = 0, v = 0; i < n; i++) { const z = u[p + i] | (u[p + n + i] << 8); v += (z >>> 1) ^ -(z & 1); h[i * 8 + at] = v; } }
    for (let c = 8; c < 12; c++, p += n) for (let i = 0, v = 0; i < n; i++) { v += u[p + i]; b[i * 16 + c] = v; }
    for (let c = 0; c < 3; c++, p += 4 * f) for (let i = 0, v = 0; i < f; i++) { const z = (u[p + i] | (u[p + f + i] << 8) | (u[p + 2 * f + i] << 16) | (u[p + 3 * f + i] << 24)) >>> 0; v += (z >>> 1) ^ -(z & 1); ix[i * 3 + c] = v; }
    return out;
  }
  async function level(name, D, k) {
    const L = D.levels[k], u = `./props/${name}-${k}`, K = D.packed, [text, col, lie0, lit0] = await Promise.all([K ? (k ? import(`../props/${name}-f.js`).then(m => m.default[k]) : import(`../props/${name}-0.js`).then(m => m.default)) : k ? import('../props/far.js').then(m => m.default[`${name}-${k}`]) : import(`../props/${name}-0.js`).then(m => m.default), ...(K ? [pic(u + '.webp')] : ['c', 'n', 'g'].map(e => pic(`${u}${e}.webp`)))]), lie = K ? 1 : lie0, lit = K ? 2 : lit0, side = col.height, raw = K ? await unpack(text, L) : plain(text), cut = L.points * PROP_STRIDE, ix = new Uint8Array(raw, cut), pad = new Uint8Array(Math.ceil(ix.length / 4) * 4); pad.set(ix);
    const vb = device.createBuffer({ size: cut, usage: VB }), ib = device.createBuffer({ size: pad.length, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST }); device.queue.writeBuffer(vb, 0, raw, 0, cut); device.queue.writeBuffer(ib, 0, pad);
    const N = P.half && !k ? side / 2 : side, levels = Math.log2(N) - 1, tex = device.createTexture({ size: [N, N, 2], mipLevelCount: levels, format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }), cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
    const read = (im, n) => { cv.width = cv.height = n; x.imageSmoothingQuality = 'high'; if (K) x.drawImage(col, im * side, 0, side, side, 0, 0, n, n); else x.drawImage(im, 0, 0, n, n); return x.getImageData(0, 0, n, n).data; };
    for (let m = 0; m < levels; m++) { const n = N >> m, a = read(K ? 0 : col, n), b = read(lit, n), c = read(lie, n); for (let i = 3; i < a.length; i += 4) { a[i] = b[i - 3]; c[i] = b[i - 2]; } device.queue.writeTexture({ texture: tex, mipLevel: m, origin: [0, 0, 0] }, a, { bytesPerRow: n * 4 }, [n, n]); device.queue.writeTexture({ texture: tex, mipLevel: m, origin: [0, 0, 1] }, c, { bytesPerRow: n * 4 }, [n, n]); if (m < 2) await rest(); }
    return { vb, ib, tex, count: L.faces, wide: L.wide, bind: device.createBindGroup({ layout: bgl, entries: [{ binding: 0, resource: tex.createView({ dimension: '2d-array' }) }, { binding: 1, resource: smp }] }) };
  }
  const junk = (v, bin) => { for (const q of v) if (q) bin.push(q.vb, q.ib, q.tex); };
  P.load = (name) => { let m = P.models.get(name); if (m) return m.soon; const D = PROPDATA[name]; if (!D) return Promise.resolve(null); pipes(); m = { D, ready: false, lv: [null, null, null], asked: false }; P.models.set(name, m);
    m.soon = Promise.all([level(name, D, 2), level(name, D, 1)]).then(([far, mid]) => { if (P.models.get(name) !== m) { junk([far, mid], P.bin); return null; } m.lv[2] = far; m.lv[1] = mid; m.ready = true; P.stamp = (P.stamp || 0) + 1; return m; }).catch((e) => { console.warn('model', name, e); P.models.delete(name); return null; }); return m.soon; };
  let busy = 0; function closer(name, m) { if (m.asked || P.least || busy > (P.half ? 0 : 1)) return; m.asked = true; P.busy = ++busy; level(name, m.D, 0).then((v) => { if (P.models.get(name) !== m) junk([v], P.bin); else m.lv[0] = v; }).catch((e) => { console.warn('model', name, 'near', e); }).finally(() => { P.busy = --busy; }); }
  P.ok = (name) => !!P.models.get(name)?.ready;
  // what stands where: a list for each place. { name, x, y, z, yaw, size: [width, height, depth], tone, lit }
  P.put = (key, list) => { for (const o of list) { o.r = Math.hypot(o.size[0], o.size[1], o.size[2]) / 2; P.load(o.name); } P.sets.set(key, list); P.stamp = (P.stamp || 0) + 1; };
  P.drop = (key, bin) => { if (!P.sets.delete(key)) return; const used = new Set([...P.sets.values()].flat().map(o => o.name)); for (const [n, m] of P.models) if (!used.has(n)) { P.models.delete(n); junk(m.lv, bin); } P.stamp++; };
  const finer = [0.42, 0.62, 0.9, 1.25];
  // one view: what of it is seen, and how finely, sorted by model and detail into `calls`
  function see(view, at, rich, o = {}) {
    const B = new Map(), planes = view.planes, k0 = finer[Math.min(3, rich)]; for (const p of planes) p[4] ??= Math.hypot(p[0], p[1], p[2]);
    for (const list of P.sets.values()) for (const q of list) {
      const m = P.models.get(q.name); if (!m?.ready) continue; const cy = q.y + q.size[1] / 2; let on = true; for (const p of planes) if (p[0] * q.x + p[1] * cy + p[2] * q.z + p[3] < -q.r * p[4]) { on = false; break; } if (!on) continue;
      const d = Math.hypot(q.x - at[0], cy - at[1], q.z - at[2]); if (o.far && d - q.r > o.far || (!o.shadow && q.r / Math.max(0.1, d - q.r) < 0.004)) continue; if (view.hidden && !view.turned && view.hidden(q.x, q.y + q.size[1], q.z, q.r)) continue; if (view.turned && view.hidden && view.hidden(q.x, q.y + q.size[1], q.z, q.r)) continue;
      const e = Math.max(0, d - q.r * 0.8) / q.r / k0; let lod = Math.min(2, (e < 2.2 ? 0 : e < 9 ? 1 : 2) + (o.worse || 0)); if (!lod && !m.lv[0]) { closer(q.name, m); lod = 1; } const key = q.name + lod; let b = B.get(key); if (!b) B.set(key, b = { m, lod, list: [] }); b.list.push(q);
    }
    return B;
  }
  let at = 0; const fill = (B) => { const calls = []; for (const b of B.values()) { const first = at; for (const q of b.list) { const w = at++ * (SEAT / 4); data[w] = q.x; data[w + 1] = q.y; data[w + 2] = q.z; data[w + 3] = q.yaw; data[w + 4] = q.size[0] / 2; data[w + 5] = q.size[1]; data[w + 6] = q.size[2] / 2; data[w + 7] = q.tone ?? 1; data[w + 8] = q.lit ?? 1; data[w + 9] = q.pitch || 0; data[w + 10] = q.roll || 0; data[w + 11] = q.pivot || 0; } calls.push([b.m, b.lod, b.list.length, first]); } return calls; };
  P.sort = ({ main, mirror, shadow }, eye, rich) => {      // all the views of a frame at once: the list on the graphics card is written one time
    P.calls = { main: [], mirror: [], shadow: [] }; if (!P.sets.size || !pipe) return; let n = 0; for (const l of P.sets.values()) n += l.length; n *= 3; if (n > cap) { cap = n + 60; data = new Float32Array(cap * SEAT / 4); inst?.destroy(); inst = device.createBuffer({ size: cap * SEAT, usage: VB }); } at = 0;
    if (main) P.calls.main = fill(see(main, eye, rich)); if (mirror) P.calls.mirror = fill(see(mirror, eye, rich, { worse: 1, far: 110 })); if (shadow) P.calls.shadow = fill(see(shadow, eye, rich, { worse: 1, shadow: true, far: 120 })); if (at) device.queue.writeBuffer(inst, 0, data, 0, at * SEAT / 4);
    P.stats.drawn = P.calls.main.reduce((a, c) => a + c[2], 0); P.stats.tris = P.calls.main.reduce((a, c) => a + c[2] * c[0].lv[c[1]].count / 3, 0); P.stats.shade = P.calls.shadow.reduce((a, c) => a + c[2] * c[0].lv[c[1]].count / 3, 0);
  };
  P.draw = (pass, which) => { const L = P.calls?.[which]; if (!L?.length) return; pass.setPipeline(pipe[which]); pass.setVertexBuffer(1, inst); for (const [m, lod, n, first] of L) { const v = m.lv[lod]; if (which !== 'shadow') pass.setBindGroup(1, v.bind); pass.setVertexBuffer(0, v.vb); pass.setIndexBuffer(v.ib, v.wide ? 'uint32' : 'uint16'); pass.drawIndexed(v.count, n, 0, 0, first); } };
  return P;
}
