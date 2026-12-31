// Surfaces that nobody painted: eight of them are worked out by the graphics chip as the game starts, from noise that repeats at its edges, so they cost no download.
// One picture holds all that a look needs: red the tone (128 leaves the colour alone), green and blue the slope, alpha the roughness. One look, where a scan takes two. (docs/adr/0022)
export const GRAINS = ['bark', 'weave', 'tatami', 'moss', 'paint', 'snow', 'sand', 'bamboo', 'drift', 'trod'];      // the last two: snow the wind has packed, snow that has been walked on. Matsynth grows better ones over them where it can (js/matsynth.js)
const N = GRAINS.length, DEEP = [7.0, 1.6, 2.2, 5.0, 2.2, 3.0, 3.4, 3.0, 3.2, 4.2];          // how steeply each is cut
const MAKE = /* wgsl */`
@group(0) @binding(0) var out: texture_storage_2d_array<rgba8unorm, write>;
fn h2(i: vec2f, s: f32) -> f32 { let q = fract(vec3f(i.x, i.y, i.x + s) * vec3f(0.1031, 0.1030, 0.0973)); let r = q + dot(q, q.yzx + 33.33 + s); return fract((r.x + r.y) * r.z); }
fn wrap(i: vec2f, p: vec2f) -> vec2f { return i - p * floor(i / p); }
fn pn(x: vec2f, p: vec2f, s: f32) -> f32 { let i = floor(x); let f = x - i; let u = f * f * (3.0 - 2.0 * f); return mix(mix(h2(wrap(i, p), s), h2(wrap(i + vec2f(1.0, 0.0), p), s), u.x), mix(h2(wrap(i + vec2f(0.0, 1.0), p), s), h2(wrap(i + 1.0, p), s), u.x), u.y); }
fn fbm(uv: vec2f, p: vec2f, s: f32) -> f32 { return pn(uv * p, p, s) * 0.5 + pn(uv * p * 2.0, p * 2.0, s + 3.0) * 0.27 + pn(uv * p * 4.0, p * 4.0, s + 7.0) * 0.15 + pn(uv * p * 8.0, p * 8.0, s + 11.0) * 0.08; }
fn cells(uv: vec2f, p: vec2f, s: f32) -> vec3f { let x = uv * p; let i = floor(x); var a = 9.0; var b = 9.0; var id = 0.0; for (var y = -1; y < 2; y++) { for (var k = -1; k < 2; k++) { let c = i + vec2f(f32(k), f32(y)); let w = wrap(c, p); let q = c + 0.15 + 0.7 * vec2f(h2(w, s), h2(w, s + 5.0)) - x; let d = dot(q, q); if (d < a) { b = a; a = d; id = h2(w, s + 9.0); } else if (d < b) { b = d; } } } return vec3f(sqrt(a), sqrt(b), id); }
struct G { h: f32, tone: f32, rough: f32 };
fn made(k: u32, uv: vec2f) -> G {
  switch (k) {
    case 0u: {                                                       // bark: ridges that run up the trunk, part and meet again, with cracks across them
      let x = uv + vec2f((fbm(uv, vec2f(3.0, 2.0), 1.0) - 0.5) * 0.20, (fbm(uv, vec2f(4.0, 3.0), 5.0) - 0.5) * 0.10); let a = cells(x, vec2f(7.0, 2.0), 2.0); let b = cells(x + 0.37, vec2f(15.0, 5.0), 3.0); let plate = smoothstep(0.02, 0.42, a.y - a.x); let small = smoothstep(0.0, 0.30, b.y - b.x); let line = pn(vec2f(x.x * 56.0, uv.y * 6.0), vec2f(56.0, 6.0), 6.0);
      let h = clamp(plate * (0.55 + 0.27 * small + 0.18 * line), 0.0, 1.0); return G(h, 0.44 + 0.86 * h + 0.22 * (a.z - 0.5) * plate, 0.97 - 0.10 * h); }
    case 1u: {                                                       // cloth: over one, under one, the threads not all alike
      let n = 48.0; let p = uv * n; let c = floor(p); let thick = vec2f(0.82 + 0.34 * pn(vec2f(c.x, uv.y * 6.0), vec2f(n, 6.0), 1.0), 0.82 + 0.34 * pn(vec2f(c.y, uv.x * 6.0), vec2f(n, 6.0), 2.0)); let q = (p - c - 0.5) * 2.0;
      let warp = sqrt(max(1.0 - pow(q.x / thick.x, 2.0), 0.0)); let weft = sqrt(max(1.0 - pow(q.y / thick.y, 2.0), 0.0)); let over = (i32(c.x) + i32(c.y)) % 2 == 0; let a = select(warp * (0.42 - 0.30 * q.y * q.y), warp * (1.0 - 0.38 * q.y * q.y), over); let b = select(weft * (1.0 - 0.38 * q.x * q.x), weft * (0.42 - 0.30 * q.x * q.x), over);
      let h = max(a, b); return G(h, 0.70 + 0.36 * h + 0.14 * (h2(select(vec2f(c.y, 91.0), vec2f(c.x, 17.0), a > b), 3.0) - 0.5) + 0.10 * (fbm(uv, vec2f(4.0), 5.0) - 0.5), 0.94 - 0.08 * h); }
    case 2u: {                                                       // rush matting: thin stalks side by side, tied down by hidden threads
      let r = uv.y * 56.0; let row = floor(r); let q = (r - row - 0.5) * 2.0; let tie = abs(fract(uv.x * 12.0 + 0.5 * fract(row * 0.5) * 2.0) - 0.5) * 2.0; let h = sqrt(max(1.0 - q * q, 0.0)) * (0.55 + 0.45 * smoothstep(0.0, 0.35, tie)); let shade = h2(vec2f(row, 4.0), 2.0);
      return G(h, 0.68 + 0.34 * h + 0.24 * (shade - 0.5) + 0.12 * (pn(vec2f(uv.x * 20.0, row), vec2f(20.0, 56.0), 6.0) - 0.5), 0.78 - 0.18 * h); }
    case 3u: {                                                       // moss: cushions on cushions
      let a = cells(uv, vec2f(9.0), 1.0); let b = cells(uv, vec2f(26.0), 2.0); let c = cells(uv, vec2f(60.0), 3.0); let h = clamp((1.0 - a.x) * 0.52 + (1.0 - b.x) * 0.30 + (1.0 - c.x) * 0.22, 0.0, 1.0); return G(h, 0.42 + 0.92 * h + 0.20 * (a.z - 0.5), 0.98); }
    case 4u: {                                                       // old paint on timber: fine cracks along the grain, and flakes gone
      let c = cells(uv + vec2f(0.0, (fbm(uv, vec2f(4.0), 1.0) - 0.5) * 0.06), vec2f(16.0, 5.0), 4.0); let worn = smoothstep(0.35, 0.60, fbm(uv + 0.5, vec2f(4.0), 12.0)); let crack = 1.0 - worn * (1.0 - smoothstep(0.01, 0.055, c.y - c.x)); let gone = smoothstep(0.60, 0.66, fbm(uv, vec2f(5.0, 3.0), 7.0) + 0.10 * (c.z - 0.5)); let grain = pn(vec2f(uv.x * 40.0, uv.y * 4.0), vec2f(40.0, 4.0), 9.0);
      return G(mix(0.86 + 0.14 * crack, 0.24 + 0.22 * grain, gone), mix(0.90 + 0.12 * crack + 0.08 * (c.z - 0.5), 0.56 + 0.22 * grain, gone), mix(0.46, 0.90, gone)); }
    case 5u: {                                                       // snow: soft hollows, and here and there a crystal that catches the light
      let h = fbm(uv, vec2f(4.0), 2.0); let c = cells(uv, vec2f(64.0), 5.0); let spark = step(0.86, c.z) * smoothstep(0.32, 0.12, c.x); return G(h * 0.8 + 0.03 * c.x, 0.93 + 0.12 * h + 0.10 * spark, mix(0.74, 0.22, spark)); }
    case 6u: {                                                       // sand: ripples, and the grains themselves
      let w = fbm(uv, vec2f(3.0, 3.0), 3.0); let r = 0.5 + 0.5 * sin(6.28318 * (uv.y * 9.0 + w * 1.7)); let g = h2(floor(uv * 256.0), 4.0); return G(pow(r, 0.7) * 0.8 + g * 0.08, 0.80 + 0.24 * r + 0.20 * (g - 0.5), 0.92); }
    case 7u: {                                                       // bamboo: a smooth culm with fine lines up it, and two joints to a length
      let y = fract(uv.y * 2.0); let j = abs(y - 0.5); let ring = smoothstep(0.045, 0.012, j); let below = smoothstep(0.0, 0.03, y - 0.5) * smoothstep(0.16, 0.05, y - 0.5); let line = pn(vec2f(uv.x * 72.0, uv.y * 3.0), vec2f(72.0, 3.0), 2.0); let blot = fbm(uv, vec2f(5.0, 4.0), 4.0);
      return G(0.4 + 0.5 * ring + 0.10 * line, 0.90 + 0.14 * line + 0.18 * (blot - 0.5) - 0.34 * ring + 0.12 * below, mix(0.40, 0.75, ring)); }
    case 8u: {                                                       // snow the wind has packed: low ridges that lean one way, steep on the lee side
      let w = fbm(uv, vec2f(3.0, 2.0), 5.0); let r = fract(uv.x * 7.0 + uv.y * 2.0 + w * 2.2); let ridge = smoothstep(0.0, 0.72, r) * smoothstep(1.0, 0.86, r); let h = ridge * (0.55 + 0.45 * fbm(uv + 0.3, vec2f(6.0, 5.0), 9.0)) * 0.8 + 0.2 * fbm(uv, vec2f(9.0), 2.0);
      return G(h, 0.94 + 0.10 * h, 0.80); }
    default: {                                                       // snow that has been walked on: broken into lumps, the hollows between them in shade
      let a = cells(uv, vec2f(10.0), 3.0); let b = cells(uv + 0.21, vec2f(23.0), 6.0); let h = clamp(smoothstep(0.0, 0.5, a.y - a.x) * (0.45 + 0.35 * a.z) + 0.30 * smoothstep(0.0, 0.4, b.y - b.x), 0.0, 1.0);
      return G(h, 0.84 + 0.22 * h, 0.84); }
  }
}
const DEEP = array<f32, ${N}>(${DEEP.map(v => v.toFixed(2)).join(', ')});
struct P { h: f32, tr: u32 };
@group(0) @binding(1) var<storage, read_write> mem: array<P>;
@compute @workgroup_size(8, 8) fn first(@builtin(global_invocation_id) id: vec3u) { let n = textureDimensions(out).x; let a = made(id.z, (vec2f(id.xy) + 0.5) / f32(n)); mem[(id.z * n + id.y) * n + id.x] = P(a.h, pack2x16unorm(vec2f(a.tone * 0.5, a.rough))); }
@compute @workgroup_size(8, 8) fn slope(@builtin(global_invocation_id) id: vec3u) {
  let n = textureDimensions(out).x; let m = n - 1u; let z = id.z * n; let e = n / 256u; let a = unpack2x16unorm(mem[(z + id.y) * n + id.x].tr);
  let sx = (mem[(z + id.y) * n + ((id.x + e) & m)].h - mem[(z + id.y) * n + ((id.x - e) & m)].h) * DEEP[id.z]; let sy = (mem[(z + ((id.y + e) & m)) * n + id.x].h - mem[(z + ((id.y - e) & m)) * n + id.x].h) * DEEP[id.z]; let l = 1.0 / sqrt(sx * sx + sy * sy + 1.0);
  textureStore(out, id.xy, id.z, vec4f(a.x, 0.50196 - sx * l * 0.498, 0.50196 - sy * l * 0.498, a.y));
}`;
const HALF = /* wgsl */`
@group(0) @binding(0) var out: texture_storage_2d_array<rgba8unorm, write>; @group(0) @binding(1) var big: texture_2d_array<f32>;
@compute @workgroup_size(8, 8) fn half(@builtin(global_invocation_id) id: vec3u) { let p = id.xy * 2u; textureStore(out, id.xy, id.z, 0.25 * (textureLoad(big, p, id.z, 0) + textureLoad(big, p + vec2u(1u, 0u), id.z, 0) + textureLoad(big, p + vec2u(0u, 1u), id.z, 0) + textureLoad(big, p + 1u, id.z, 0))); }`;
export function growGrains(device, size) { return grainStack(device, size).view; }
export function grainStack(device, size) {
  const levels = Math.log2(size) + 1, tex = device.createTexture({ size: [size, size, N], mipLevelCount: levels, format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_DST }), at = (k) => tex.createView({ dimension: '2d-array', baseMipLevel: k, mipLevelCount: 1 });
  const pipe = (code, entryPoint) => device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code }), entryPoint } }), both = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 4, storageTexture: { format: 'rgba8unorm', viewDimension: '2d-array' } }, { binding: 1, visibility: 4, buffer: { type: 'storage' } }] }), mod = device.createShaderModule({ code: MAKE }), step = (entryPoint) => device.createComputePipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [both] }), compute: { module: mod, entryPoint } }), mem = device.createBuffer({ size: size * size * N * 8, usage: GPUBufferUsage.STORAGE }),
    b = pipe(HALF, 'half'), enc = device.createCommandEncoder(), p = enc.beginComputePass();
p.setBindGroup(0, device.createBindGroup({ layout: both, entries: [{ binding: 0, resource: at(0) }, { binding: 1, resource: { buffer: mem } }] })); for (const e of ['first', 'slope']) { p.setPipeline(step(e)); p.dispatchWorkgroups(size / 8, size / 8, N); } p.setPipeline(b);
  for (let k = 1; k < levels; k++) { const s = Math.max(1, size >> k); p.setBindGroup(0, device.createBindGroup({ layout: b.getBindGroupLayout(0), entries: [{ binding: 0, resource: at(k) }, { binding: 1, resource: at(k - 1) }] })); p.dispatchWorkgroups(Math.ceil(s / 8), Math.ceil(s / 8), N); }
  p.end(); device.queue.submit([enc.finish()]); device.queue.onSubmittedWorkDone().then(() => mem.destroy());
  // the smaller sizes again, after somebody has written new layers into the top one
  const remip = () => { const e = device.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(b); for (let k = 1; k < levels; k++) { const s = Math.max(1, size >> k); q.setBindGroup(0, device.createBindGroup({ layout: b.getBindGroupLayout(0), entries: [{ binding: 0, resource: at(k) }, { binding: 1, resource: at(k - 1) }] })); q.dispatchWorkgroups(Math.ceil(s / 8), Math.ceil(s / 8), N); } q.end(); device.queue.submit([e.finish()]); };
  return { view: tex.createView({ dimension: '2d-array' }), tex, size, levels, top: at(0), remip, layer: (name) => GRAINS.indexOf(name),
    // a scan laid over one of them: red its tone, green its height (tex/bark.webp)
    lay(name, img, deep) {
      const i = GRAINS.indexOf(name), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), n = size, m = n - 1; c.width = c.height = n; x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, n, n); const s = x.getImageData(0, 0, n, n).data, d = new Uint8Array(n * n * 4), a = deep * n / 256 / 255;
      for (let y = 0, q = 0; y < n; y++) for (let u = 0; u < n; u++, q += 4) { const h = (X, Y) => s[((Y & m) * n + (X & m)) * 4 + 1], sx = (h(u + 1, y) - h(u - 1, y)) * a, sy = (h(u, y + 1) - h(u, y - 1)) * a, l = 1 / Math.hypot(sx, sy, 1); d[q] = s[q] * 1.11; d[q + 1] = 128 - sx * l * 127; d[q + 2] = 128 - sy * l * 127; d[q + 3] = 250 - s[q + 1] * 0.16; }
      device.queue.writeTexture({ texture: tex, origin: [0, 0, i] }, d, { bytesPerRow: n * 4 }, [n, n]); remip();
    } };
}
// how the rest of the drawing code looks at them
export const GRAINLOOK = /* wgsl */`
struct Grain { tone: f32, h: vec2f, rough: f32 };
fn grainOf(k: i32, uv: vec2f, d: f32, tile: f32) -> Grain { let c = textureSampleLevel(grains, repSmp, uv / tile, k, max(log2(d * g.atm.x * f32(textureDimensions(grains).x) / tile) - 0.35, 0.0)); return Grain(c.r * 2.0, (c.gb * 255.0 - 128.0) / 127.0, c.a); }
`;
