// The sea (docs/adr/0083): a port to WebGPU of the two simulations in NVIDIA WaveWorks 2.2.
//   wind waves    four cascades of one JONSWAP sea and a swell from further off, each an inverse FFT of height and of both sideways shifts; where the shifted surface folds over itself foam is made, which
//                 spreads, thins and is gone in a few seconds
//   local waves   what disturbs the water near the eye (a swimmer, a horse, a hull) goes out as real waves do, long ones faster than short: forward FFT, one step in frequency space, and back
// Ported from the HLSL of github.com/NVIDIA-RTX/WaveWorks-Library: UpdateH0, UpdateHtAndRows, UpdateColumnsAndWriteDisplacements, FFT, BlurFoamAndCalculateGradients, InjectAndBlurFoam, and the
// LocalWaves shaders. Copyright (c) 2026, NVIDIA CORPORATION. MIT licence, in full in docs/waveworks-LICENSE.txt. What was changed for the web:
//   no doubles    a browser has none. Every frequency is rounded to a whole number of turns in 240 seconds, so the sea repeats exactly after four minutes and the clock never grows large
//   one dispatch  for all four cascades, which lie in layers of one texture beside the river's own waves, so the picture's shaders need no more textures than before
//   foam          blurred both ways and added to in one pass instead of two
//   no edge       the local waves live on a torus laid over the world, so they stay where they are while the eye moves; what comes near the seam is damped
export const CASCADES = 4, STEP = 5.23, PERIOD = 190, LOOP = 240, SEA = { grad: 2, disp: 6, lgrad: 10, ldisp: 11, layers: 12 }, LOCAL = 64;      // LOCAL: how many metres of sea the local waves cover
// WaveWorks' own table for the Beaufort scale, 0 to 12: wind in m/s, over how many km, how peaked, when it foams, how fast, how it spreads, what is left after a second
const B = { amp: [0.1, 1.4, 1.4, 1.4, 1.4, 1.4, 1.4, 1.4, 1.4, 1.4, 1.4, 1.4, 1.4], wind: [0.1, 0.8, 2.4, 4.3, 6.7, 9.3, 12.3, 15.5, 18.9, 22.6, 26.4, 30.5, 40], peak: [1, 3.3, 3.3, 3.3, 3.3, 5, 5, 5, 5, 5, 5, 5, 5], caps: [0.5, 0.5, 0.4, 0.35, 0.38, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], from: [0.1, 0.1, 0.1, 0.05, 0.15, 0.23, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25], rate: [0, 0, 0, 6, 6, 6, 7.5, 7.5, 7.5, 7.5, 7.5, 7.5, 7.5], spread: [0, 0, 0, 0.3125, 0.3906, 1.5625, 1.5625, 1.5625, 1.5625, 1.5625, 1.9531, 2.3438, 2.3438], left: [0.47, 0.47, 0.47, 0.364, 0.47, 0.47, 0.47, 0.547, 0.47, 0.605, 0.636, 0.669, 0.704] };
export const beaufort = (b) => { b = Math.max(0, Math.min(12, b)); const i = Math.min(11, Math.floor(b)), f = b - i; return Object.fromEntries(Object.entries(B).map(([k, v]) => [k, v[i] + (v[i + 1] - v[i]) * f])); };

const HEAD = (N) => /* wgsl */`
const N = ${N}u; const H = ${N / 2}u; const NP = ${N + 1}u; const LAST = ${(N + 1) * (N + 1) - 1}u; const BITS = ${32 - Math.log2(N)}u; const TAU = 6.283185307;
struct Casc { win: vec4f, foam: vec4f };                                       // win: the lengths this cascade has, in and out; its frequency scale; choppiness.   foam: texels a metre, kept each step, how far it spreads (uv), threshold
struct U { t: vec4f, base: vec4f, base2: vec4f, far: vec4f, far2: vec4f, c: array<Casc, ${CASCADES}> };      // t: the time, foam made each step, scale of wind sea and swell
@group(0) @binding(0) var<uniform> u: U;`;
// one butterfly after another over three complex signals at once: each thread keeps two values and trades one of them at every stage
const FFT3 = (N) => /* wgsl */`
var<workgroup> wu: array<vec2f, ${N / 2}>; var<workgroup> wv: array<vec2f, ${N / 2}>; var<workgroup> ww: array<vec2f, ${N / 2}>;
var<private> a: array<vec2f, 2>; var<private> b: array<vec2f, 2>; var<private> d: array<vec2f, 2>;
fn rot(v: vec2f, w: vec2f) -> vec2f { return vec2f(w.x * v.x - w.y * v.y, w.y * v.x + w.x * v.y); }
fn cross3() { let p = a[1]; let q = b[1]; let r = d[1]; a[1] = a[0] - p; a[0] += p; b[1] = b[0] - q; b[0] += q; d[1] = d[0] - r; d[0] += r; }
fn give(i: u32, up: bool) { if (up) { wu[i] = a[0]; wv[i] = b[0]; ww[i] = d[0]; } else { wu[i] = a[1]; wv[i] = b[1]; ww[i] = d[1]; } }
fn fft(i: u32) {
  cross3(); var up = (i & 1u) != 0u; give(i, up); workgroupBarrier(); var scale = 1.5707963268;
  for (var s = 2u; s < N; s = s << 1u) {
    let k = i ^ (s - 1u); let j = i & (s - 1u); if (up) { a[0] = wu[k]; b[0] = wv[k]; d[0] = ww[k]; } else { a[1] = wu[k]; b[1] = wv[k]; d[1] = ww[k]; }
    let w = vec2f(cos(f32(j) * scale), sin(f32(j) * scale)); a[1] = rot(a[1], w); b[1] = rot(b[1], w); d[1] = rot(d[1], w); cross3(); up = (i & s) != 0u; give(k, up); workgroupBarrier(); scale *= 0.5;
  }
}`;
export const H0 = (N) => HEAD(N) + /* wgsl */`
@group(0) @binding(1) var<storage, read> gauss: array<vec2f>;
@group(0) @binding(2) var<storage, read_write> h0: array<vec2f>;
// energy at this wave number for a wind (direction, speed, metres of open water), JONSWAP with the spread of Donelan and Banner
fn jonswap(k: vec2f, w0: vec4f, w1: vec4f) -> f32 {
  let kl = length(k); let G = 9.81; let v = max(w0.z, 1e-6); let fetch = w0.w; let st = 0.074 / 1000.0; let om = sqrt(kl * G + kl * kl * kl * st); let dom = 0.5 * (G + 3.0 * kl * kl * st) / om;
  let op = 22.0 * pow(G * G / (v * fetch), 0.33); let alpha = 0.076 * pow(v * v / (fetch * G), 0.22); let sg = select(0.09, 0.07, om < op); let r = exp(-(om - op) * (om - op) / (2.0 * sg * sg * op * op));
  var e = alpha * G * G * exp(-1.25 * pow(op / om, 4.0)) * pow(w1.w, r) / pow(om, 5.0) * 0.5 * 2.0 * TAU * 3.14159265 * dom / (kl * 2.0);
  let q = om / op; var beta = 1.24; if (q < 1.6) { beta = 2.28 * pow(q, -1.3); } if (q < 0.95) { beta = 2.61 * pow(q, 1.3); }
  var th = atan2(k.y, k.x) - atan2(w0.y, w0.x); if (th > 3.14159265) { th -= TAU; } if (th < -3.14159265) { th += TAU; }
  let sech = 2.0 / (exp(beta * th) + exp(-beta * th)); e *= (1.0 - w1.x) / TAU + w1.x * beta * sech * sech / (2.0 * tanh(beta * 3.14159265));
  if (TAU / kl < w1.y) { e *= 1.0 - w1.z; } return e;
}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = id.z; let off = c * (LAST + 1u); let n = vec2i(id.xy) - i32(H); let m = length(vec2f(n)); var e = 0.0; let q = u.c[c].win;
  if (m > 0.0 && m >= q.x && m < q.y) { let k = vec2f(n) * q.z; e = sqrt(u.t.z * u.t.z * jonswap(k, u.base, u.base2) + u.t.w * u.t.w * jonswap(k, u.far, u.far2)) * q.z / TAU; }
  let i = id.y * NP + id.x; h0[off + i] = e * gauss[c * N * N + id.y * N + id.x]; if (id.x == 0u || id.y == 0u) { h0[off + LAST - i] = vec2f(0.0); }
}`;
export const ROWS = (N) => HEAD(N) + FFT3(N) + /* wgsl */`
@group(0) @binding(1) var<storage, read> h0: array<vec2f>;
@group(0) @binding(2) var<storage, read_write> ht: array<vec2f>;
@group(0) @binding(3) var<storage, read_write> dt: array<vec4f>;
fn turns(k: f32) -> vec2f { let om = sqrt(9.81 * k + k * k * k * 0.000074); let n = round(om * ${(LOOP / (2 * Math.PI)).toFixed(6)}); let p = fract(n * u.t.x / ${LOOP}.0) * TAU; return vec2f(cos(p), sin(p)); }
@compute @workgroup_size(${N / 2}) fn main(@builtin(local_invocation_index) i: u32, @builtin(workgroup_id) g: vec3u) {
  let c = g.y; let off = c * (LAST + 1u); let rev = reverseBits(i * 2u) >> BITS; let nx = f32(i32(rev) - i32(H)); let ny = f32(rev); let nz = f32(i32(g.x) - i32(H)); let fs = u.c[c].win.z;
  let p = g.x * NP + rev; let q = p + H; let ai = h0[off + p]; let aj = h0[off + LAST - p]; let bi = h0[off + q]; let bj = h0[off + LAST - q]; let l0 = length(vec2f(nx, nz)); let l1 = length(vec2f(ny, nz)); let w0 = turns(l0 * fs); let w1 = turns(l1 * fs);
  a[0] = vec2f((ai.x + aj.x) * w0.x - (ai.y + aj.y) * w0.y, (ai.x - aj.x) * w0.y + (ai.y - aj.y) * w0.x);
  a[1] = vec2f((bi.x + bj.x) * w1.x - (bi.y + bj.y) * w1.y, (bi.x - bj.x) * w1.y + (bi.y - bj.y) * w1.x);
  let d0 = vec2f(-a[0].y, a[0].x) / max(l0, 1e-6); let d1 = vec2f(-a[1].y, a[1].x) / max(l1, 1e-6); b[0] = nx * d0; b[1] = ny * d1; d[0] = nz * d0; d[1] = nz * d1;
  fft(i); let o = c * N * N + g.x * N + i; ht[o] = a[0]; ht[o + H] = a[1]; dt[o] = vec4f(b[0], d[0]); dt[o + H] = vec4f(b[1], d[1]);
}`;
export const COLS = (N) => HEAD(N) + FFT3(N) + /* wgsl */`
@group(0) @binding(1) var<storage, read> ht: array<vec2f>;
@group(0) @binding(2) var<storage, read> dt: array<vec4f>;
@group(0) @binding(3) var img: texture_storage_2d_array<rgba16float, write>;      // xy: sideways, z: up
@compute @workgroup_size(${N / 2}) fn main(@builtin(local_invocation_index) i: u32, @builtin(workgroup_id) g: vec3u) {
  let c = g.y; let rev = reverseBits(i * 2u) >> BITS; let p = c * N * N + rev * N + g.x; let q = c * N * N + (H - rev) * N + g.x; let f = vec2f(1.0, -1.0);
  a[0] = ht[p]; a[1] = ht[q] * f; let di = dt[p]; let dj = dt[q]; b[0] = di.xy; b[1] = dj.xy * f; d[0] = di.zw; d[1] = dj.zw * f; fft(i);
  let sg = select(1.0, -1.0, ((i + g.x) & 1u) == 1u); let s = u.c[c].win.w * sg;
  textureStore(img, vec2u(g.x, i), c, vec4f(b[0].x * s, d[0].x * s, a[0].x * sg, 0.0)); textureStore(img, vec2u(g.x, i + H), c, vec4f(b[1].x * s, d[1].x * s, a[1].x * sg, 0.0));
}`;
// slopes, how far the surface has folded (J: 1 flat, 0 and under it breaks), and foam
export const GRADS = (N) => HEAD(N) + /* wgsl */`
@group(0) @binding(1) var disp: texture_2d_array<f32>;
@group(0) @binding(2) var was: texture_2d_array<f32>;
@group(0) @binding(3) var img: texture_storage_2d_array<rgba16float, write>;
@group(0) @binding(4) var smp: sampler;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = id.z; let p = vec2i(id.xy); let m = i32(N) - 1; let q = u.c[c].foam; let C = textureLoad(disp, p, c, 0).xyz * q.x; let L = textureLoad(disp, vec2i((p.x + m) & m, p.y), c, 0).xyz * q.x; let R = textureLoad(disp, vec2i((p.x + 1) & m, p.y), c, 0).xyz * q.x; let K = textureLoad(disp, vec2i(p.x, (p.y + m) & m), c, 0).xyz * q.x; let F = textureLoad(disp, vec2i(p.x, (p.y + 1) & m), c, 0).xyz * q.x;
  let g = -0.5 * vec2f((C.z - L.z) / max(0.1, C.x - L.x + 1.0) + (R.z - C.z) / max(0.1, R.x - C.x + 1.0), (F.z - C.z) / max(0.1, F.y - C.y + 1.0) + (C.z - K.z) / max(0.1, C.y - K.y + 1.0));
  let Dx = R.xy - L.xy; let Dy = F.xy - K.xy; let J = (1.0 + Dx.x) * (1.0 + Dy.y) - Dx.y * Dy.x;
  let uv = (vec2f(id.xy) + 0.5) / f32(N); let o = q.z; var f = 0.0; for (var k = 0; k < 4; k++) { let e = (f32(k) - 1.5) * 1.333 * o; f += textureSampleLevel(was, smp, uv + vec2f(e, 0.0), c, 0.0).w + textureSampleLevel(was, smp, uv + vec2f(0.0, e), c, 0.0).w; }
  f = f * 0.125 * q.y + max(0.0, 1.0 - max(J, 0.0) - q.w) * u.t.y; textureStore(img, id.xy, c, vec4f(g, J, min(f, 1.0)));
}`;
export const HALVE = /* wgsl */`
@group(0) @binding(0) var a: texture_2d_array<f32>; @group(0) @binding(1) var b: texture_storage_2d_array<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) { if (any(id.xy >= textureDimensions(b))) { return; } let p = id.xy * 2u; textureStore(b, id.xy, id.z, 0.25 * (textureLoad(a, p, id.z, 0) + textureLoad(a, p + vec2u(1u, 0u), id.z, 0) + textureLoad(a, p + vec2u(0u, 1u), id.z, 0) + textureLoad(a, p + vec2u(1u, 1u), id.z, 0))); }`;

// ------------------------------------------------------------------ local waves. s: height and velocity potential, both complex; d: the two sideways shifts
const LHEAD = (N) => /* wgsl */`
const N = ${N}u; const H = ${N / 2}u; const BITS = ${32 - Math.log2(N)}u; const SIZE = ${LOCAL}.0;
struct T { t: vec4f, eye: vec4f, foam: vec4f, d: array<vec4f, 16> };            // t: the step, how many touches, height scale, sideways scale.   eye: where the patch is centred.   d: x, z, how wide, how hard
@group(0) @binding(0) var<uniform> l: T;`;
const FFT4 = (N, sign) => /* wgsl */`
var<workgroup> wu: array<vec4f, ${N / 2}>; var<workgroup> wv: array<vec4f, ${N / 2}>; var<private> a: array<vec4f, 2>; var<private> b: array<vec4f, 2>;
fn rot(v: vec4f, w: vec2f) -> vec4f { return vec4f(w.x * v.x - w.y * v.y, w.y * v.x + w.x * v.y, w.x * v.z - w.y * v.w, w.y * v.z + w.x * v.w); }
fn cross2() { let p = a[1]; let q = b[1]; a[1] = a[0] - p; a[0] += p; b[1] = b[0] - q; b[0] += q; }
fn fft(i: u32) {
  cross2(); var up = (i & 1u) != 0u; if (up) { wu[i] = a[0]; wv[i] = b[0]; } else { wu[i] = a[1]; wv[i] = b[1]; } workgroupBarrier(); var scale = 1.5707963268;
  for (var s = 2u; s < N; s = s << 1u) { let k = i ^ (s - 1u); let j = i & (s - 1u); if (up) { a[0] = wu[k]; b[0] = wv[k]; } else { a[1] = wu[k]; b[1] = wv[k]; } let w = vec2f(cos(f32(j) * scale), ${sign}sin(f32(j) * scale)); a[1] = rot(a[1], w); b[1] = rot(b[1], w); cross2(); up = (i & s) != 0u; if (up) { wu[k] = a[0]; wv[k] = b[0]; } else { wu[k] = a[1]; wv[k] = b[1]; } workgroupBarrier(); scale *= 0.5; }
}`;
const LBUF = `@group(0) @binding(1) var<storage, read_write> s: array<vec4f>; @group(0) @binding(2) var<storage, read_write> q: array<vec4f>;`;
// the texel that lies under a place, and the place a texel stands for: the one nearest the eye of all that it could be
const PLACE = `fn place(t: vec2u) -> vec2f { let p = (vec2f(t) + 0.5) / f32(N) * SIZE; return p + round((l.eye.xy - p) / SIZE) * SIZE; }`;
export const LTOUCH = (N) => LHEAD(N) + LBUF + PLACE + /* wgsl */`
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) { let i = id.y * N + id.x; let p = place(id.xy); var v = s[i]; v.y = 0.0; v.w = 0.0;
  let e = max(abs(p.x - l.eye.x), abs(p.y - l.eye.y)) / (SIZE * 0.5); let f = clamp((e - 0.80) / 0.17, 0.0, 1.0); let keep = exp(-f * f * l.t.x * 9.0) * select(1.0, 0.0, e > 0.985); v.x *= keep; v.z *= keep;      // (0.985 and over is the seam: what stood there belongs to the other side of the patch)
  for (var k = 0; k < i32(l.t.y); k++) { let d = l.d[k]; let r = length(p - d.xy) / d.z; if (r < 1.0) { let c = (1.0 - r * r) * (1.0 - r * r); v.x -= c * d.w; v.z -= c * d.w * 1.5; } } s[i] = v; }`;
export const LLINES = (N, inverse, cols) => LHEAD(N) + LBUF + FFT4(N, inverse ? '' : '-') + /* wgsl */`
fn at(i: u32, line: u32) -> u32 { return ${cols ? 'i * N + line' : 'line * N + i'}; }
@compute @workgroup_size(${N / 2}) fn main(@builtin(local_invocation_index) i: u32, @builtin(workgroup_id) g: vec3u) { let r = reverseBits(i * 2u) >> BITS; let p = at(r, g.x); let o = at(r + H, g.x); a[0] = s[p]; a[1] = s[o]; b[0] = q[p]; b[1] = q[o]; workgroupBarrier(); fft(i); s[at(i, g.x)] = a[0]; s[at(i + H, g.x)] = a[1]; q[at(i, g.x)] = b[0]; q[at(i + H, g.x)] = b[1]; }`;
export const LSTEP = (N) => LHEAD(N) + LBUF + /* wgsl */`
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let k2 = vec2f(vec2i(id.xy) - select(vec2i(0), vec2i(i32(N)), id.xy >= vec2u(H))); let k = length(k2); let kp = k * 6.283185307 / SIZE; let acc = 9.81 + kp * kp * 0.000074; let om = sqrt(kp * acc); let inv = select(1.0 / max(om, 1e-6), 0.0, k == 0.0); let keep = pow(0.80, l.t.x) * exp(-kp * kp * l.t.x * 0.0012) / f32(N * N);      // (the very short ones die soonest)
  let c = cos(om * l.t.x) * keep; let sn = sin(om * l.t.x) * kp * inv * keep; let t = sin(om * l.t.x) * acc * inv * keep; let i = id.y * N + id.x; let v = s[i]; let h = c * v.xy + sn * v.zw; s[i] = vec4f(h, c * v.zw - t * v.xy);
  var d = vec4f(0.0); if (k > 0.0) { d = vec4f(vec2f(-h.y, h.x) * k2.x / k, vec2f(-h.y, h.x) * k2.y / k); } q[i] = d;
}`;
export const LOUT = (N) => LHEAD(N) + LBUF + /* wgsl */`
@group(0) @binding(3) var was: texture_2d_array<f32>; @group(0) @binding(4) var img: texture_storage_2d_array<rgba16float, write>; @group(0) @binding(5) var smp: sampler;      // layer 0: slopes, fold, foam; 1: shift and height
fn dd(x: i32, y: i32) -> vec3f { let m = i32(N) - 1; let i = u32(((y + i32(N)) & m) * i32(N) + ((x + i32(N)) & m)); return vec3f(q[i].x * l.t.w, q[i].z * l.t.w, s[i].x * l.t.z); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) { let x = i32(id.x); let y = i32(id.y); let per = f32(N) / SIZE; let L = dd(x - 1, y) * per; let R = dd(x + 1, y) * per; let K = dd(x, y - 1) * per; let F = dd(x, y + 1) * per; let g = 0.5 * vec2f(L.z - R.z, K.z - F.z); let Dx = R.xy - L.xy; let Dy = F.xy - K.xy; let J = (1.0 + Dx.x) * (1.0 + Dy.y) - Dx.y * Dy.x;
  let uv = (vec2f(id.xy) + 0.5) / f32(N); let o = l.foam.y; var f = 0.0; for (var k = 0; k < 4; k++) { let e = (f32(k) - 1.5) * 1.333 * o; f += textureSampleLevel(was, smp, uv + vec2f(e, 0.0), 0, 0.0).w + textureSampleLevel(was, smp, uv + vec2f(0.0, e), 0, 0.0).w; } f = f * 0.125 * l.foam.x + max(0.0, 1.0 - max(J, 0.0) - l.foam.z) * l.foam.w;
  textureStore(img, id.xy, 0, vec4f(g, J, min(f, 1.0))); textureStore(img, id.xy, 1, vec4f(dd(x, y), 0.0)); }`;

// How high the sea stands at up to eight places: the point of the surface that has been shifted to lie over each is found by going back and forth four times
export const TOPS = /* wgsl */`
@group(0) @binding(0) var disp: texture_2d_array<f32>; @group(0) @binding(1) var smp: sampler; @group(0) @binding(2) var<storage, read> at: array<vec2f, 8>; @group(0) @binding(3) var<storage, read_write> out: array<f32, 8>;
fn shift(p: vec2f) -> vec3f { var d = vec3f(0.0); var L = ${PERIOD}.0; for (var k = 0; k < 3; k++) { d += textureSampleLevel(disp, smp, p / L, k, 0.0).xyz; L /= ${STEP}; } return d; }
@compute @workgroup_size(8) fn main(@builtin(local_invocation_index) i: u32) { let p = at[i]; var q = p; for (var k = 0; k < 4; k++) { q = p - shift(q).xy; } out[i] = shift(q).z; }`;

// Everything on the card. tex: the texture of waves (SEA.layers layers, with its smaller copies). lively: local waves too
export function createSea(device, { N, tex, levels, repeat, comp, mod, local }) {
  const F = GPUBufferUsage, buf = (size, usage) => device.createBuffer({ size, usage }), layer = (base, count, mip = 0) => tex.createView({ dimension: '2d-array', baseArrayLayer: base, arrayLayerCount: count, baseMipLevel: mip, mipLevelCount: 1 });
  const uB = buf(80 + CASCADES * 32, F.UNIFORM | F.COPY_DST), S = { N, wind: -1, dir: [0.6, 0.8], t: 0 }, U = new Float32Array(20 + CASCADES * 8);
  const g = new Float32Array(CASCADES * N * N * 2); { let s = 90210; const R = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; for (let i = 0; i < g.length; i += 2) { const r = Math.sqrt(-2 * Math.log(1 - R() * 0.999999)), a = R() * 6.283185; g[i] = r * Math.cos(a); g[i + 1] = r * Math.sin(a); } }
  const gB = buf(g.byteLength, F.STORAGE | F.COPY_DST), h0 = buf(CASCADES * (N + 1) * (N + 1) * 8, F.STORAGE), ht = buf(CASCADES * N * N * 8, F.STORAGE), dt = buf(CASCADES * N * N * 16, F.STORAGE); device.queue.writeBuffer(gB, 0, g);
  const bind = (p, list) => device.createBindGroup({ layout: p.getBindGroupLayout(0), entries: list.map((resource, binding) => ({ binding, resource })).filter(e => e.resource) }), b = (buffer) => ({ buffer });
  const old = device.createTexture({ size: [N, N, CASCADES + 1], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }), oldV = (base, n) => old.createView({ dimension: '2d-array', baseArrayLayer: base, arrayLayerCount: n });
  const P = { h0: comp(mod('sea: spectrum', H0(N)), 'main'), rows: comp(mod('sea: rows', ROWS(N)), 'main'), cols: comp(mod('sea: columns', COLS(N)), 'main'), grads: comp(mod('sea: slopes and foam', GRADS(N)), 'main'), halve: comp(mod('sea: smaller', HALVE), 'main') };
  const Bd = { h0: bind(P.h0, [b(uB), b(gB), b(h0)]), rows: bind(P.rows, [b(uB), b(h0), b(ht), b(dt)]), cols: bind(P.cols, [b(uB), b(ht), b(dt), layer(SEA.disp, CASCADES)]), grads: bind(P.grads, [b(uB), layer(SEA.disp, CASCADES), oldV(0, CASCADES), layer(SEA.grad, CASCADES), repeat]), halve: Array.from({ length: levels - 1 }, (_, m) => bind(P.halve, [layer(SEA.grad, CASCADES, m), layer(SEA.grad, CASCADES, m + 1)])) };
  // how big the waves of a sea this wind makes are, and how steep the parts of it too small to be drawn
  S.set = (force, dirX, dirZ) => { const q = beaufort(force); S.wind = force; S.dir = [dirX, dirZ]; S.q = q; S.fresh = true; };
  function fill(time, step) { const q = S.q, top = 1.4141 * 128 / 4 * Math.min(1, N / 128); const w = S.wind, rough = Math.max(0, Math.min(1, (w - 3.1) / 2.2)); U.set([time % LOOP, q.rate * step * rough, q.amp * 0.8, 0.30 + 0.14 * Math.max(0, w - 2), S.dir[0], S.dir[1], q.wind, 9000, 0.98, 0.10, 0.8, q.peak, S.dir[0] * 0.8 - S.dir[1] * 0.6, S.dir[1] * 0.8 + S.dir[0] * 0.6, 2.6, 300000, 0.99, 6, 1, 8]);      // (a bay: nine kilometres of open water for the wind, and from the open sea beyond a long swell that comes before the weather and with it)
    for (let c = 0, inn = 0; c < CASCADES; c++) { const L = PERIOD / STEP ** c, out = c === CASCADES - 1 ? N / 2 * 1.2 : Math.min(top, N / 2), o = 20 + c * 8; U.set([inn, out, 2 * Math.PI / L, 1, N / L, Math.pow(q.left, step), Math.min(0.5, q.spread * step / (L / N)) / N, q.from], o); inn = out / STEP; } device.queue.writeBuffer(uB, 0, U); }

  // ---- local
  const Lc = { on: !!local, d: new Float32Array(12 + 64) }; if (local) { Lc.u = buf(Lc.d.byteLength + 16, F.UNIFORM | F.COPY_DST); Lc.s = buf(N * N * 16, F.STORAGE); Lc.q = buf(N * N * 16, F.STORAGE); const pipe = (name, code, use, more = []) => { const p = comp(mod('sea: ' + name, code), 'main'), all = [b(Lc.u), b(Lc.s), b(Lc.q), ...more]; return [p, bind(p, all.map((r, k) => (use.includes(k) ? r : null)))]; };      // (use: the bindings this one reads, for the others are not in its layout)
    Lc.run = [[...pipe('touch', LTOUCH(N), [0, 1]), N / 8, N / 8], [...pipe('there, rows', LLINES(N, false, false), [1, 2]), N, 1], [...pipe('there, columns', LLINES(N, false, true), [1, 2]), N, 1], [...pipe('step', LSTEP(N), [0, 1, 2]), N / 8, N / 8], [...pipe('back, rows', LLINES(N, true, false), [1, 2]), N, 1], [...pipe('back, columns', LLINES(N, true, true), [1, 2]), N, 1], [...pipe('near', LOUT(N), [0, 1, 2, 3, 4, 5], [oldV(CASCADES, 1), layer(SEA.lgrad, 2), repeat]), N / 8, N / 8]]; }
  S.local = Lc;
  // what floats asks where the surface is. points: [x, z, ...] up to eight; tops: the heights, a frame or three old
  S.points = []; S.tops = new Float32Array(8); const pT = comp(mod('sea: heights', TOPS), 'main'), ptB = buf(64, F.STORAGE | F.COPY_DST), outB = buf(32, F.STORAGE | F.COPY_SRC), back = [0, 1, 2].map(() => ({ b: buf(32, F.MAP_READ | F.COPY_DST), busy: false })), bT = bind(pT, [layer(SEA.disp, CASCADES), repeat, b(ptB), b(outB)]); let sent = null;
  S.after = () => { const r = sent; sent = null; if (r) r.b.mapAsync(1).then(() => { S.tops.set(new Float32Array(r.b.getMappedRange())); r.b.unmap(); r.busy = false; S.known = performance.now(); }, () => { /* the card is gone */ }); };
  S.step = (enc, time, step, eye, drops, near, tw) => {
    if (S.wind < 0) S.set(3, 0.6, 0.8); step = Math.min(0.05, Math.max(0.001, step)); fill(time, step); const p = enc.beginComputePass(tw ? { timestampWrites: tw } : undefined), go = (k, x, y, z = 1) => { p.setPipeline(P[k]); p.setBindGroup(0, Bd[k]); p.dispatchWorkgroups(x, y, z); };
    if (S.fresh) { S.fresh = false; go('h0', N / 64, N, CASCADES); } go('rows', N / 2 + 1, CASCADES); go('cols', N, CASCADES); go('grads', N / 8, N / 8, CASCADES); p.setPipeline(P.halve); for (let m = 0; m < levels - 1; m++) { const n = Math.max(1, Math.ceil((N >> m + 1) / 8)); p.setBindGroup(0, Bd.halve[m]); p.dispatchWorkgroups(n, n, CASCADES); }
    const many = drops.length / 4; if (Lc.on && (near || Lc.hot > 0)) { Lc.hot = many ? 14 : Math.max(0, (Lc.hot || 0) - step); const d = Lc.d; d.fill(0); d.set([step, Math.min(16, many), 1, 0.8, eye[0], eye[2], 0, 0, Math.pow(0.6, step), Math.min(0.5, 0.3 * step / (LOCAL / N)) / N, 0.45, 8 * step]); d.set(drops.slice(0, 64), 12); device.queue.writeBuffer(Lc.u, 0, d); for (const [pipe, group, x, y] of Lc.run) { p.setPipeline(pipe); p.setBindGroup(0, group); p.dispatchWorkgroups(x, y); } }
    const r = S.points.length && back.find(q => !q.busy); if (r) { const a = new Float32Array(16); a.set(S.points.slice(0, 16)); device.queue.writeBuffer(ptB, 0, a); p.setPipeline(pT); p.setBindGroup(0, bT); p.dispatchWorkgroups(1); }
    p.end(); if (r) { r.busy = true; enc.copyBufferToBuffer(outB, 0, r.b, 0, 32); sent = r; } enc.copyTextureToTexture({ texture: tex, origin: [0, 0, SEA.grad] }, { texture: old }, [N, N, CASCADES]); if (Lc.on) enc.copyTextureToTexture({ texture: tex, origin: [0, 0, SEA.lgrad] }, { texture: old, origin: [0, 0, CASCADES] }, [N, N, 1]);
  };
  return S;
}
