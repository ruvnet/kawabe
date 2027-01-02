// The country beyond the last square that is really there, and the mountains behind it (docs/adr/0086).
//   near     from the edge of the streamed land to two and a half kilometres: the true lie of the land and its true colours, looked at every forty metres (js/landwork.js sends them)
//   ranges   from there to twenty-six kilometres: chains of mountains cut by water, of the world's own reckoning: they stand where they stand, slide past one another as one walks, and sink
//            away before anybody reaches them
// The ground's height is worked out once on the graphics chip, whenever the wayfarer has gone far enough, and a ring of triangles takes its heights from that. Far things are drawn close together
// at the back of the depth buffer, in their true order. The gullies are a filter laid over the heights, after the published idea of Clay John, Fewes and Rune Skovbo Johansen (2018 to 2026):
// stripes that run down the slope, cell by cell, each octave bent by the slope of the one before. Written anew here; none of their code is used.
export const LAND_N = 128, LAND_SPAN = 5120;                                  // what js/landwork.js sends: so many points a side, over so many metres
const SPAN = 53248, R0 = 90, R1 = 26000, GULLY = /* wgsl */`
fn h2(p: vec2f) -> vec2f { return fract(sin(vec2f(dot(p, vec2f(127.1, 311.7)), dot(p, vec2f(269.5, 183.3)))) * 43758.5453); }
// one octave of gullies: stripes square to the slope's own way, one cell blended into the next. x: how high, yz: how it leans. size: metres to a cell
fn gully(p: vec2f, slope: vec2f, size: f32) -> vec3f {
  let q = p / size; let c = floor(q); let L = length(slope); if (L < 1e-4) { return vec3f(0.0); } let way = vec2f(-slope.y, slope.x) / L * 6.2831853; var o = vec3f(0.0); var w = 0.0;
  for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) { let k = c + vec2f(f32(i), f32(j)); let e = q - k - 0.2 - 0.6 * h2(k); let b = max(1.0 - dot(e, e) * 0.52, 0.0); let b2 = b * b; let a = dot(e, way); o += vec3f(cos(a), -sin(a) * way) * b2; w += b2; } }
  o /= max(w, 1e-4); let m = length(vec2f(o.x, dot(o.yz, way) / 39.478)); return o * min(1.0 / max(m, 1e-3), 1.9);      // where neighbours cancel, the crest is brought back to its full height
}`;
const BAKE = /* wgsl */`
struct A { at: vec4f, size: vec4f };
@group(0) @binding(0) var<uniform> a: A;      // at: the middle, in metres; the seed's own shift.   size: metres across, points a side, octaves
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i32(i & 1u) * 4 - 1), f32(i32(i >> 1u) * 4 - 1), 0.0, 1.0); }
${GULLY}
fn nd(p: vec2f) -> vec3f { let i = floor(p); let f = p - i; let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); let du = 30.0 * f * f * (f * (f - 2.0) + 1.0); let A = h2(i).x; let B = h2(i + vec2f(1.0, 0.0)).x; let C = h2(i + vec2f(0.0, 1.0)).x; let D = h2(i + vec2f(1.0, 1.0)).x;      // noise, and how it leans
  return vec3f(A + (B - A) * u.x + (C - A) * u.y + (A - B - C + D) * u.x * u.y, du * (vec2f(B - A, C - A) + (A - B - C + D) * u.yx)); }
fn chains(p: vec2f) -> vec3f {      // ridged: crests that stay sharp, the finer ones strongest upon the coarse
  var s = vec3f(0.0); var am = 0.5; var f = 1.0 / 6100.0; var w = 1.0; var q = p;
  for (var k = 0; k < 4; k++) { let n = nd(q * f + 17.3 * f32(k)); let r = 1.0 - abs(2.0 * n.x - 1.0); let dr = -sign(2.0 * n.x - 1.0) * 2.0 * n.yz * f; s += vec3f(r * r, 2.0 * r * dr) * am * w; w = clamp(r * 1.55, 0.0, 1.0); am *= 0.5; f *= 2.13; } return s;
}
fn cone(p: vec2f) -> vec4f {      // here and there an old fire mountain stands by itself, its sides hollow
  let c = floor(p / 19000.0); var o = vec4f(0.0);
  for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) { let k = c + vec2f(f32(i), f32(j)); let r = h2(k + 71.0); if (r.x < 0.42) { continue; } let m = (k + 0.2 + 0.6 * h2(k + 5.0)) * 19000.0; let d = p - m; let l = length(d); let hi = 1500.0 + 1150.0 * r.y; let wide = 2300.0 + 900.0 * r.x; let e = exp(-max(l - 190.0, 0.0) / wide) * hi; if (e > o.x) { o = vec4f(e, -d / max(l, 1.0) * e / wide * step(190.0, l), smoothstep(0.10, 0.34, e / hi)); } } } return o;
}
@fragment fn fs(@builtin(position) f: vec4f) -> @location(0) vec4f {
  let rel = (f.xy / a.size.y - 0.5) * a.size.x; let w = rel + a.at.xy; let p = w + a.at.zw; let r = length(rel);
  let big = nd(p / 12500.0 + 3.0); let here = smoothstep(0.30, 0.62, big.x); let dhere = select(0.0, 1.0, here > 0.0 && here < 1.0) * big.yz / 12500.0 * 3.4; let c = chains(p); let foot = nd(p / 1500.0 + 40.0);
  var h = 24.0 + 130.0 * foot.x * foot.x + 2150.0 * c.x * here; var s = 260.0 * foot.x * foot.yz / 1500.0 + 2150.0 * (c.yz * here + c.x * dhere);
  let v = cone(p); let t = v.w; h = mix(h, max(h * 0.5, 0.0) + v.x, t); s = mix(s, s * 0.5 + v.yz, t);
  // what the rain has cut
  var size = 1350.0; var am = 0.165; var rid = 0.0; var hold = smoothstep(0.03, 0.34, length(s)); var g = s; let tall = clamp(h / 900.0, 0.12, 1.0);
  for (var k = 0; k < i32(a.size.z); k++) { let e = gully(p, g, size); let up = am * size * tall * hold; h += (e.x - 0.25) * up; let lean = e.yz / size * up; s += lean; g += sign(e.yz) * min(abs(lean) * 1.4, vec2f(0.9)); rid = mix(rid, e.x, 0.62 * hold); hold *= 1.0 - 0.42 * smoothstep(0.45, 1.0, abs(e.x)); size *= 0.47; am *= 1.02; }
  return vec4f(max(h, 2.0), s.x, s.y, rid);
}`;
const LEAN = /* wgsl */`
@group(0) @binding(0) var high: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i32(i & 1u) * 4 - 1), f32(i32(i >> 1u) * 4 - 1), 0.0, 1.0); }
@fragment fn first(@builtin(position) f: vec4f) -> @location(0) vec4f {      // how it lies (from the heights themselves, so that light and outline agree), its ridges, and how open it is
  let n = vec2i(textureDimensions(high)); let i = vec2i(f.xy); let m = f32(n.x); let cell = ${SPAN}.0 / m; let at = array<vec2i, 8>(vec2i(1, 0), vec2i(-1, 0), vec2i(0, 1), vec2i(0, -1), vec2i(4, 1), vec2i(-4, -1), vec2i(-1, 4), vec2i(1, -4)); var h: array<f32, 8>; for (var k = 0; k < 8; k++) { h[k] = textureLoad(high, clamp(i + at[k], vec2i(0), n - 1), 0).x; }
  let c = textureLoad(high, i, 0); let g = vec2f(h[0] - h[1], h[2] - h[3]) / (2.0 * cell); let nn = normalize(vec3f(-g.x, 1.0, -g.y)); var shut = 0.0; for (var k = 4; k < 8; k++) { shut += max(0.0, (h[k] - c.x) / (4.12 * cell)); } return vec4f(nn.xz * 0.5 + 0.5, c.w * 0.5 + 0.5, 1.0 / (1.0 + shut * 0.62));
}
@fragment fn half(@builtin(position) f: vec4f) -> @location(0) vec4f { let i = vec2i(f.xy) * 2; return 0.25 * (textureLoad(high, i, 0) + textureLoad(high, i + vec2i(1, 0), 0) + textureLoad(high, i + vec2i(0, 1), 0) + textureLoad(high, i + vec2i(1, 1), 0)); }`;
// drawn with the light of everything else (SH: the common part of js/gfx.js)
const DRAW = (WATER_Y) => /* wgsl */`
struct Far { at: vec4f, more: vec4f, round: vec4f };      // at: the middle of the ring, and the seed's shift.   more: how much of the near land is known, metres between points of the heights.   round: where the streamed land lies, and how far it reaches
@group(3) @binding(0) var<uniform> far: Far;
@group(3) @binding(1) var high: texture_2d<f32>;
@group(3) @binding(2) var lean: texture_2d<f32>;
@group(3) @binding(3) var nearH: texture_2d<f32>;
@group(3) @binding(4) var nearC: texture_2d<f32>;
@group(3) @binding(5) var edge: sampler;
${GULLY}
fn airy(c: vec3f, w: vec3f) -> vec3f { let a = airAt(w); return c * a[1] + a[0] * (1.0 - a[1]); }
struct RO { @builtin(position) pos: vec4f, @location(0) w: vec3f, @location(1) known: f32 };
const SPANF = ${SPAN}.0; const NEARF = ${LAND_SPAN}.0;
@vertex fn vsRange(@location(0) q: vec2f) -> RO {      // q: which way, and how far along (both 0 to 1)
  let a = q.x * 6.2831853; let r = ${R0}.0 * pow(${(R1 / R0).toFixed(4)}, q.y); let rel = vec2f(cos(a), sin(a)) * r; var o: RO; let lod = max(log2(r * ${(0.0164).toFixed(4)} / far.more.y) - 0.6, 0.0);
  var h = textureSampleLevel(high, edge, rel / SPANF + 0.5, lod).x * smoothstep(1900.0, 5200.0, r); let n = (1.0 - smoothstep(1500.0, 2450.0, r)) * far.more.x; if (n > 0.0) { h = mix(h + 6.0, textureSampleLevel(nearH, edge, rel / NEARF + 0.5, 0.0).x, n); }
  h = max(h, ${WATER_Y.toFixed(2)}) - 1.2 * (1.0 - smoothstep(430.0, 700.0, r)) - r * r / 12740000.0; o.w = vec3f(rel.x + far.at.x, h, rel.y + far.at.y); o.known = n;
  let v = o.w - g.camPos.xyz; let d = length(v); let k = select(1.0, (760.0 + 400.0 * (1.0 - exp(-(d - 760.0) / 7000.0))) / d, d > 760.0); o.pos = g.viewProj * vec4f(g.camPos.xyz + v * k, 1.0); return o;
}
@fragment fn fsRange(i: RO) -> @location(0) vec4f {
  if (distance(i.w.xz, far.round.xy) < far.round.z) { discard; } let rel = i.w.xz - far.at.xy; let p = i.w.xz + far.at.zw; let v = i.w - g.camPos.xyz; let d = length(v); let rd = v / d; let l = normalize(g.sunDir.xyz); let px = d * g.atm.x; let y = i.w.y + dot(rel, rel) / 12740000.0;
  let m = textureSample(lean, edge, rel / SPANF + 0.5); let r = length(rel); let tall = smoothstep(1900.0, 5200.0, r); var s = (m.xy - 0.5) * 2.0 * tall; var ridge = m.z * 2.0 - 1.0; var ao = mix(1.0, m.w, tall);
  let snow = g.sunCol.w; let autumn = g.sky.w; var n: vec3f; var alb: vec3f;
  if (i.known > 0.55 || (y < 14.0 && i.known > 0.05)) {      // the country itself: fields, woods and water as they are
    let uv = rel / NEARF + 0.5; let e = 1.0 / ${LAND_N}.0; let gx = textureSampleLevel(nearH, edge, uv + vec2f(e, 0.0), 0.0).x - textureSampleLevel(nearH, edge, uv - vec2f(e, 0.0), 0.0).x; let gz = textureSampleLevel(nearH, edge, uv + vec2f(0.0, e), 0.0).x - textureSampleLevel(nearH, edge, uv - vec2f(0.0, e), 0.0).x; let c = textureSampleLevel(nearC, edge, uv, 0.0);
    if (y < ${(WATER_Y + 0.06).toFixed(2)}) { let up = normalize(vec3f(rd.x + (vn(i.w.xz * 0.11 + g.misc.x * 0.4) - 0.5) * 0.10, max(-rd.y, 0.03) + 0.05, rd.z)); let f = 0.03 + 0.97 * pow(1.0 - clamp(-rd.y, 0.0, 1.0), 5.0); let sea = mix(vec3f(0.020, 0.075, 0.105) * (g.sky.rgb + g.sunCol.rgb * 0.5), skyLight(up), f * 0.82); return vec4f(airy(grade(sea), i.w), 1400.0); }
    let wood = c.a * (1.0 - smoothstep(3.0, 9.0, px)); let crown = vn(i.w.xz * 0.16) * 0.6 + vn(i.w.xz * 0.37 + 9.0) * 0.4; n = normalize(vec3f(-gx * ${(LAND_N / LAND_SPAN / 2).toFixed(5)} - (vn(i.w.xz * 0.16 + vec2f(0.35, 0.0)) - vn(i.w.xz * 0.16)) * 2.2 * wood, 1.0, -gz * ${(LAND_N / LAND_SPAN / 2).toFixed(5)})); alb = pow(c.rgb, vec3f(1.12)) * mix(1.0, 0.45 + 1.05 * crown, c.a * 0.85); ao = mix(1.0, 0.55 + 0.6 * crown, c.a); alb = mix(alb, dot(alb, vec3f(0.3, 0.6, 0.1)) * vec3f(1.5, 0.86, 0.36), autumn * c.a * 0.55 * step(0.45, vn(i.w.xz * 0.05)));
    alb = mix(alb, vec3f(0.80, 0.86, 0.94), snow * (0.86 - 0.5 * c.a) * smoothstep(0.55, 0.85, n.y));
  } else {
    // finer gullies than the heights could hold, for as long as they are wider than a pixel
    if (!SLIM) { var g2 = -s / max(sqrt(max(1.0 - dot(s, s), 0.05)), 0.2); var size = 96.0; for (var k = 0; k < 2; k++) { let on = (1.0 - smoothstep(size * 0.16, size * 0.42, px)) * tall * smoothstep(0.10, 0.45, length(g2)); if (on > 0.01) { let e = gully(p, g2, size); g2 += e.yz / size * size * 0.13 * on; ridge = mix(ridge, e.x, 0.34 * on); ao *= 1.0 - 0.16 * on * (1.0 - e.x) * 0.5; } size *= 0.46; } n = normalize(vec3f(-g2.x, 1.0, -g2.y)); } else { n = vec3f(s.x, sqrt(max(1.0 - dot(s, s), 0.05)), s.y); }
    let broad = vn(p * 0.0011) * 0.6 + vn(p * 0.0043 + 7.0) * 0.4; let fine = vn(p * 0.021 + y * 0.01) * 0.6 + vn(p * 0.055) * 0.4; let steep = 1.0 - n.y;
    let line = 980.0 + (broad - 0.5) * 620.0 - ridge * 120.0; let wood = (1.0 - smoothstep(line - 150.0, line + 130.0, y)) * (1.0 - smoothstep(0.44, 0.62, steep + (fine - 0.5) * 0.2));
    let bed = vn(vec2f(y * 0.021 + vn(p * 0.0016) * 7.0, 3.0)); var rock = mix(vec3f(0.145, 0.145, 0.165), vec3f(0.34, 0.305, 0.275), clamp(bed * 0.55 + fine * 0.35 + ridge * 0.18, 0.0, 1.0));
    let turf = mix(vec3f(0.15, 0.20, 0.085), vec3f(0.30, 0.29, 0.14), broad); let leaf = mix(mix(vec3f(0.030, 0.070, 0.045), vec3f(0.085, 0.145, 0.060), fine), mix(vec3f(0.36, 0.13, 0.045), vec3f(0.44, 0.30, 0.07), fine), autumn * smoothstep(0.35, 0.75, broad + (fine - 0.5) * 0.5) * 0.85);
    alb = mix(rock, turf, (1.0 - smoothstep(0.20, 0.42, steep)) * (1.0 - smoothstep(line + 300.0, line + 800.0, y))); alb = mix(alb, leaf * (0.8 + 0.4 * fine), wood); alb = mix(mix(vec3f(0.17, 0.22, 0.10), leaf, smoothstep(0.35, 0.6, broad)), alb, smoothstep(10.0, 90.0, y));
    // snow: lowest in the gullies, blown off the ribs; the old snow of the heights all the year, and down to the feet in winter
    let low = mix(1780.0, 210.0, snow); let lies = smoothstep(low - 130.0, low + 260.0, y - ridge * 170.0 + (fine - 0.5) * 210.0 + (broad - 0.5) * 300.0) * smoothstep(0.66, 0.40, steep + ridge * 0.07 + (fine - 0.5) * 0.10); alb = mix(alb, vec3f(0.84, 0.885, 0.95), lies * (1.0 - wood * 0.55 * (1.0 - snow * 0.6)));
  }
  var sun = clamp(dot(n, l) * 1.08 + 0.04, 0.0, 1.0);
  if (!SLIM && sun > 0.01 && tall > 0.0) { var q = vec3f(rel.x, y, rel.y); let st = 260.0; let way = l / max(length(l.xz), 0.05); for (var k = 1; k < 7; k++) { let t = st * f32(k) * (1.0 + 0.35 * f32(k)); let h = textureSampleLevel(high, edge, (q.xz + way.xz * t) / SPANF + 0.5, 1.0).x; sun *= 1.0 - clamp((h - q.y - way.y * t) / 70.0, 0.0, 0.92); } }      // the shade one mountain throws on the next
  sun *= mix(1.0, cloud(i.w.xz), 0.8); let open = mix(mix(g.ground.rgb, g.sky.rgb, n.y * 0.5 + 0.5), skyOn(n), 0.55) * (0.45 + 0.55 * ao); return vec4f(airy(grade(alb * (open + g.sunCol.rgb * sun)), i.w), 1400.0);
}`;
const half = (() => { const f = new Float32Array(1), u = new Uint32Array(f.buffer); return (v) => { f[0] = v; const x = u[0], s = x >> 16 & 0x8000, e = (x >> 23 & 255) - 112, m = x >> 13 & 1023; return e <= 0 ? s : e > 30 ? s | 0x7bff : s | e << 10 | m; }; })();

export function createRanges({ device, SH, bglG, bglO, bglS, HDR, SAMPLES, WATER_Y, small, soft, own }) {
  const U = GPUTextureUsage, N = soft ? 512 : small ? 768 : 1024, NA = small ? 512 : 1024, NR = small ? 72 : 132, SEC = 16, mod = (code) => device.createShaderModule({ code }), uA = device.createBuffer({ size: 32, usage: 72 }), uF = device.createBuffer({ size: 48, usage: 72 }), edge = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge', maxAnisotropy: small ? 1 : 4 });
  const LV = 5, tex = (n, format, levels = 1, usage = 0) => device.createTexture({ size: [n, n], format, mipLevelCount: levels, usage: U.TEXTURE_BINDING | usage }), high = tex(N, 'rgba16float', LV, U.RENDER_ATTACHMENT), lean = tex(N, 'rgba8unorm', LV, U.RENDER_ATTACHMENT), nearH = tex(LAND_N, 'r16float', 1, U.COPY_DST), nearC = tex(LAND_N, 'rgba8unorm', 1, U.COPY_DST), one = (t, m) => t.createView({ baseMipLevel: m, mipLevelCount: 1 });
  const pass = (m, entryPoint, format) => device.createRenderPipeline({ layout: 'auto', vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint, targets: [{ format }] }, primitive: { topology: 'triangle-list' } }); let made = null, pipes = null, ib = null, vb = null, per = 0, bind = null; const R = { ready: false, at: null, known: 0, seed: NaN, shift: [0, 0], tris: 0 };
  const bgl = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 3, buffer: {} }, ...[1, 2, 3, 4].map(binding => ({ binding, visibility: 3, texture: {} })), { binding: 5, visibility: 3, sampler: {} }] });
  function build() {
    const B = mod(BAKE), L = mod(LEAN); made = { bake: pass(B, 'fs', 'rgba16float'), first: pass(L, 'first', 'rgba8unorm'), halfH: pass(L, 'half', 'rgba16float'), halfL: pass(L, 'half', 'rgba8unorm') }; const m = mod(SH + DRAW(WATER_Y)), lay = device.createPipelineLayout({ bindGroupLayouts: [bglG, bglO, bglS, bgl] });
    const pipe = (count) => device.createRenderPipeline({ layout: lay, vertex: { module: m, entryPoint: 'vsRange', buffers: [{ arrayStride: 4, attributes: [{ shaderLocation: 0, offset: 0, format: 'unorm16x2' }] }] }, fragment: { module: m, entryPoint: 'fsRange', targets: [{ format: HDR }] }, primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' }, multisample: { count } }); pipes = { main: pipe(SAMPLES), m };
    // the ring: sixteen slices of it, so that only those before the eye are drawn; in each the near triangles first
    const P = new Uint16Array((NA + 1) * (NR + 1) * 2), I = new Uint32Array(NA * NR * 6); for (let j = 0, k = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) { P[k++] = Math.round(i / NA * 65535); P[k++] = Math.round(j / NR * 65535); } let k = 0; const w = NA / SEC; for (let s = 0; s < SEC; s++) for (let j = 0; j < NR; j++) for (let i = s * w; i < (s + 1) * w; i++) { const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1; I[k++] = a; I[k++] = c; I[k++] = b; I[k++] = b; I[k++] = c; I[k++] = d; }
    per = I.length / SEC; vb = device.createBuffer({ size: P.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST }); ib = device.createBuffer({ size: I.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST }); device.queue.writeBuffer(vb, 0, P); device.queue.writeBuffer(ib, 0, I);
    bind = device.createBindGroup({ layout: bgl, entries: [{ binding: 0, resource: { buffer: uF } }, { binding: 1, resource: high.createView() }, { binding: 2, resource: lean.createView() }, { binding: 3, resource: nearH.createView() }, { binding: 4, resource: nearC.createView() }, { binding: 5, resource: edge }] }); R.pipes = pipes;
  }
  const go = (enc, p, view, entries) => { const q = enc.beginRenderPass({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store' }] }); q.setPipeline(p); q.setBindGroup(0, device.createBindGroup({ layout: p.getBindGroupLayout(0), entries })); q.draw(3); q.end(); };
  // the middle of it all is put where the wayfarer is, a hundred metres to a step
  function move(x, z, seed) {
    if (!made) build(); R.at = [Math.round(x / 104) * 104, Math.round(z / 104) * 104]; if (seed !== R.seed) { R.seed = seed; const h = (k) => { let t = Math.imul((seed | 0) ^ k, 0x5bd1e995); t ^= t >>> 15; return (Math.imul(t, 0x27d4eb2d) >>> 0) / 4294967296; }; R.shift = [Math.round(h(11) * 4000) * 104, Math.round(h(29) * 4000) * 104]; }
    device.queue.writeBuffer(uA, 0, new Float32Array([...R.at, ...R.shift, SPAN, N, small || soft ? 4 : 5, 0])); const enc = device.createCommandEncoder(); go(enc, made.bake, one(high, 0), [{ binding: 0, resource: { buffer: uA } }]); go(enc, made.first, one(lean, 0), [{ binding: 0, resource: one(high, 0) }]); for (let k = 1; k < LV; k++) { go(enc, made.halfH, one(high, k), [{ binding: 0, resource: one(high, k - 1) }]); go(enc, made.halfL, one(lean, k), [{ binding: 0, resource: one(lean, k - 1) }]); } device.queue.submit([enc.finish()]); R.ready = true;
  }
  // where: the middle the near land was looked at from. It is taken as the middle of all the rest too, so that both lie still together
  R.land = (w, seed) => { const H = new Uint16Array(LAND_N * LAND_N); for (let k = 0; k < H.length; k++) H[k] = half(w.high[k]); R.known = 1; move(w.x, w.z, seed); device.queue.writeTexture({ texture: nearH }, H, { bytesPerRow: LAND_N * 2 }, [LAND_N, LAND_N]); device.queue.writeTexture({ texture: nearC }, w.cols, { bytesPerRow: LAND_N * 4 }, [LAND_N, LAND_N]); };
  R.far = (x, z) => (R.at ? Math.hypot(x - R.at[0], z - R.at[1]) : 1e9);
  R.draw = (pass, gBind, oBind, sBind, { look, eye, fov, wide, covered }) => {
    if (!R.ready) return 0; device.queue.writeBuffer(uF, 0, new Float32Array([...R.at, ...R.shift, R.known, SPAN / N, 0, 0, ...(covered || [0, 0, 0]), 0])); pass.setPipeline(pipes.main); pass.setBindGroup(0, gBind); pass.setBindGroup(1, oBind); pass.setBindGroup(2, sBind); pass.setBindGroup(3, bind); pass.setVertexBuffer(0, vb); pass.setIndexBuffer(ib, 'uint32');
    const yaw = Math.atan2(look[2] - eye[2], look[0] - eye[0]), down = Math.atan2(eye[1] - look[1], Math.hypot(look[0] - eye[0], look[2] - eye[2])), across = Math.atan(Math.tan(fov / 2) * wide) + 0.25 + Math.max(0, down - 0.3) * 1.6, step = Math.PI * 2 / SEC; if (down - fov / 2 > 0.30 && eye[1] < 60) return 0; let n = 0, from = -1;      // (looking steeply down, none of it is in the picture)
    const seen = (s) => { let a = (s + 0.5) * step - yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(a) < across + step / 2; }; for (let s = 0; s <= SEC; s++) { const on = s < SEC && seen(s); if (on && from < 0) from = s; if (!on && from >= 0) { pass.drawIndexed(per * (s - from), 1, per * from); n += per * (s - from) / 3; from = -1; } } R.tris = n; return n * 3;
  };
  return R;
}
