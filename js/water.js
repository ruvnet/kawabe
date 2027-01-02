// Water. What moves it, and what is seen in it (gfx.js binds and draws; the reasons are in docs/adr/0004 and 0005):
//   flow      a stream function solved once over the river, so that the current keeps to the banks and parts round every stone
//   waves     a wind-sea spectrum turned into heights, slopes and curvature by an inverse FFT on the GPU, two tiles of it
//   ripples   a small wave-equation field that travels with the camera: feet, fish, falls and floats disturb it, and it carries the foam
//   the face  refraction and reflection both traced through the drawn scene (or a true mirror picture, on the highest setting), light lost with
//             the way it goes through the water, the sun's glitter, foam where the current breaks
import { N, WATER_Y, GROUND, STONES, heightAt, riverX, riverWiden, riverDist, POND, POND2, LAND, MB, rng } from './geo.js';

import { SEA, CASCADES, STEP, PERIOD, LOCAL } from './waveworks.js';
export const WAVE_N = 128, WAVE_TILES = [15.1, 4.3], RIP_N = 256, RIP_CELL = 0.12;
const LO = -30, SPAN = N + 60, FLOW_N = 512, FMAX = 2.5;
const cl = (v, a, b) => v < a ? a : v > b ? b : v, wy = WATER_Y.toFixed(2);

// ------------------------------------------------------------------ the current
export function solveFlow() {
  const n = FLOW_N, c = SPAN / n, w = GROUND.n, Y = GROUND.heights, wet = new Uint8Array(n * n), psi = new Float32Array(n * n), fixed = new Uint8Array(n * n), out = new Uint8Array(n * n * 4), dist = new Float32Array(n * n).fill(9);
  for (let j = 0; j < n; j++) {
    const z = LO + (j + 0.5) * c, rx = riverX(z), hw = 3.4 + riverWiden(z), v = Math.min(w - 1.001, (j + 0.5) * c / 0.75), jj = v | 0, b = v - jj;
    for (let i = 0; i < n; i++) {
      const x = LO + (i + 0.5) * c, u = Math.min(w - 1.001, (i + 0.5) * c / 0.75), ii = u | 0, a = u - ii, k = ii + jj * w, q = i + j * n;
      const h = (Y[k] * (1 - a) + Y[k + 1] * a) * (1 - b) + (Y[k + w] * (1 - a) + Y[k + w + 1] * a) * b, t = cl((x - rx) / (2 * hw) + 0.5, 0, 1);
      wet[q] = h < WATER_Y - 0.01 ? 1 : 0; if (wet[q]) psi[q] = t * t * (3 - 2 * t); else { psi[q] = x > rx ? 1 : 0; fixed[q] = 1; }
    }
  }
  const wakes = [];
  for (const s of STONES) { if (Math.abs(s.x - riverX(s.z)) > 9) continue; const ci = Math.floor((s.x - LO) / c), cj = Math.floor((s.z - LO) / c), r = Math.ceil(s.r / c); if (ci < 2 || cj < 2 || ci > n - 3 || cj > n - 3 || !wet[ci + cj * n]) continue; const keep = psi[ci + cj * n]; wakes.push(s);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = ci + i + (cj + j) * n; if (q < 0 || q >= n * n || Math.hypot(i, j) * c > s.r) continue; psi[q] = keep; fixed[q] = 1; wet[q] = 0; } }
  const free = []; for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) if (!fixed[i + j * n]) free.push(i + j * n);
  const list = Int32Array.from(free); for (let it = 0; it < 160; it++) for (let k = 0; k < list.length; k++) { const q = list[k]; psi[q] += 1.72 * ((psi[q - 1] + psi[q + 1] + psi[q - n] + psi[q + n]) * 0.25 - psi[q]); }      // Laplace, over-relaxed: smooth water, no whirl
  for (let q = 0; q < n * n; q++) if (!wet[q]) dist[q] = 0;                                                    // how far the shore is, in two sweeps
  const D = 1.4142; for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const q = i + j * n; dist[q] = Math.min(dist[q], dist[q - 1] + 1, dist[q - n] + 1, dist[q - n - 1] + D, dist[q - n + 1] + D); }
  for (let j = n - 2; j > 0; j--) for (let i = n - 2; i > 0; i--) { const q = i + j * n; dist[q] = Math.min(dist[q], dist[q + 1] + 1, dist[q + n] + 1, dist[q + n + 1] + D, dist[q + n - 1] + D); }
  const turb = new Float32Array(n * n), Q = 6.0;
  for (const s of wakes) { const len = 1.2 + s.r * 5; for (let dz = -s.r * 1.6; dz < len; dz += c) for (let dx = -s.r * 1.8; dx <= s.r * 1.8; dx += c) { const i = Math.floor((s.x + dx - LO) / c), j = Math.floor((s.z - dz - LO) / c); if (i < 0 || j < 0 || i >= n || j >= n) continue; const k = Math.exp(-((dx / (s.r * 1.15)) ** 2)) * (dz < 0 ? 0.9 : 1 - dz / len); if (k > turb[i + j * n]) turb[i + j * n] = k; } }      // white water at each stone's shoulder and in its lee
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const q = i + j * n, o = q * 4; out[o] = out[o + 1] = 128; out[o + 2] = cl(dist[q] * c / 3, 0, 1) * 255; if (!wet[q]) continue;
    const u = (psi[q + n] - psi[q - n]) / (2 * c) * Q, v = -(psi[q + 1] - psi[q - 1]) / (2 * c) * Q, sp = Math.hypot(u, v), k = sp > FMAX ? FMAX / sp : 1;
    out[o] = 128 + u * k / FMAX * 127; out[o + 1] = 128 + v * k / FMAX * 127; out[o + 3] = cl(turb[q] * 0.85 + (sp - 1.25) * 0.5, 0, 1) * 255;
  }
  FLOW.data = out; return { n, data: out };
}
const FLOW = { data: null };
export function flowAt(x, z) { const d = FLOW.data, i = Math.floor((x - LO) / SPAN * FLOW_N), j = Math.floor((z - LO) / SPAN * FLOW_N); if (!d || i < 0 || j < 0 || i >= FLOW_N || j >= FLOW_N) return [0, 0, 0]; const o = (i + j * FLOW_N) * 4; return [(d[o] - 128) / 127 * FMAX, (d[o + 1] - 128) / 127 * FMAX, d[o + 2] / 255 * 3]; }

// ------------------------------------------------------------------ the spring that falls into the river: at the highest bank there is
export function findFalls() {
  let best = null; for (let z = 7; z < N - 16; z += 0.5) for (const side of [-1, 1]) {
    const edge = 2.3 + riverWiden(z), x = riverX(z), top = heightAt(x + side * (edge + 5.0), z), foot = heightAt(x + side * (edge + 0.6), z); if (foot > WATER_Y + 1.2) continue;
    const s = top - Math.abs(heightAt(x + side * (edge + 5), z - 1.4) - top) - Math.abs(heightAt(x + side * (edge + 5), z + 1.4) - top) - Math.abs(z - 15) * 0.02 * (LAND ? 0 : 1); if (!best || s > best.s) best = { s, x, z, side, edge, top };
  }
  if (!best || best.top < WATER_Y + 3.2) return null;
  const P = []; let peak = -9; for (let u = best.edge + 6.2; u > best.edge - 1.4; u -= 0.3) { const x = best.x + best.side * u, y = Math.max(heightAt(x, best.z), heightAt(x, best.z - 0.6), heightAt(x, best.z + 0.6)); P.push([x, y, u]); if (y > peak) peak = y; }
  let first = P.findIndex(p => p[1] > peak - 0.25); if (first < 0) first = 0; const run = P.slice(first); for (let i = 1; i < run.length; i++) run[i][1] = Math.min(run[i][1], run[i - 1][1]);      // it only ever goes down
  const last = run.findIndex(p => p[1] < WATER_Y - 0.05), path = last > 0 ? run.slice(0, last + 1) : run; path[path.length - 1][1] = WATER_Y - 0.02;
  const foot = path[path.length - 1]; return { x: foot[0], z: best.z, side: best.side, top: path[0][1], topX: path[0][0], width: 1.15, path };
}
export function buildFalls(f) {                                 // a sheet of water: it lies on the rock where the rock is gentle, and where the rock drops away it shoots out and falls free. colour: across, how far down, how near the edge
  const mb = new MB(), W = 10, rows = [], P = f.path, sheet = []; let down = 0, prev = null, vy = 0, sp = 1.3, air = 0;
  // the water's own height over each point of the path: what a thrown stone would do, unless the rock is there first
  for (let i = 0; i < P.length; i++) { const rock = P[i][1] + 0.11; if (!i) { sheet.push([rock, 0]); continue; }
    const dx = Math.max(0.05, Math.abs(P[i][2] - P[i - 1][2])), t = dx / Math.max(0.8, sp), fly = sheet[i - 1][0] + vy * t - 4.9 * t * t;
    if (fly > rock + 0.03 && i < P.length - 1) { vy -= 9.8 * t; air = Math.min(1, air + 0.5); sheet.push([fly, air]); }      // in the air it keeps the pace it left the rock with
    else { vy = Math.max(-6, Math.min(0, (rock - sheet[i - 1][0]) / t)) * 0.55; air = Math.max(0, air - 0.5); sheet.push([rock, air]); sp = Math.min(2.3, Math.sqrt(1.7 + 2 * 9.8 * 0.10 * Math.max(0, sheet[0][0] - rock))); } }
  P.forEach((p, i) => { const y = sheet[i][0], a = sheet[i][1]; if (prev) down += Math.hypot(p[0] - prev[0], y - prev[1]); prev = [p[0], y];
    const wide = f.width * (0.55 + 0.45 * Math.min(1, i / 5)) * (1 + 0.35 * i / P.length) * (1 - 0.16 * a), row = [];      // in the air the sheet draws together
    for (let k = 0; k <= W; k++) { const c = k / W * 2 - 1, fray = a * 0.05 * Math.sin(i * 1.9 + k * 2.3); row.push([[p[0] - f.side * (0.10 + (0.16 + 0.10 * a) * (1 - c * c) + fray), y + (0.10 - 0.04 * a) * (1 - c * c), f.z + c * wide], [k / W, down, 1 - Math.abs(c) ** 3], a]); } rows.push(row); });
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < W; k++) { const a = rows[i][k], b = rows[i + 1][k], c = rows[i + 1][k + 1], d = rows[i][k + 1], e1 = [b[0][0] - a[0][0], b[0][1] - a[0][1], b[0][2] - a[0][2]], e2 = [d[0][0] - a[0][0], d[0][1] - a[0][1], d[0][2] - a[0][2]]; let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l * (n[1] < 0 ? -1 : 1)); for (const v of [a, b, c, a, c, d]) mb.raw(v[0], n.map(x => x * (1 + v[2])), v[1], 0); }      // the normal is made longer by as much as the water is in the air there: the drawing code reads it off its length
  f.air = sheet.map(s => s[1]); f.sheet = sheet.map(s => s[0]);
  return mb.finish();
}
export function buildFallsRocks(f) { const mb = new MB(), R = rng(77); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, x = f.topX + f.side * (0.7 + 0.5 * Math.cos(a)), z = f.z + Math.sin(a) * 1.35, r = 0.35 + R() * 0.4; mb.stone(x, heightAt(x, z) + r * 0.3, z, r * 1.2, r * 0.9, r, [0.46, 0.46, 0.43], R, 0.2); } for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const p = f.path[Math.min(f.path.length - 1, 3 + i * Math.floor(f.path.length / 5))], z = f.z + s * (f.width * 1.25 + R() * 0.3), r = 0.28 + R() * 0.35; mb.stone(p[0], heightAt(p[0], z) + r * 0.2, z, r, r * 0.8, r * 1.1, [0.42, 0.43, 0.40], R, 0.2); } return mb.finish(); }

// ------------------------------------------------------------------ the wave spectrum (JONSWAP, with a broad fan), made once
export function spectrum(seed = 11, n = WAVE_N) {
  const out = new Float32Array(n * n * 4 * WAVE_TILES.length), R = rng(seed), gauss = () => Math.sqrt(-2 * Math.log(1 - R() * 0.999999)) * Math.cos(6.2832 * R()), G = 9.81;
  WAVE_TILES.forEach((L, c) => {
    const re = new Float32Array(n * n), im = new Float32Array(n * n), dk = 2 * Math.PI / L, hi = c === 0 ? 64 * dk * 0.34 : 30, lo = c === 0 ? 0 : 64 / WAVE_TILES[0] * 2 * Math.PI * 0.34, kp = c === 0 ? 2.3 : 9, want = c === 0 ? 0.17 : 0.10; let slope = 0;      // each tile has its own band of lengths; want: how steep it is, on average
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const kx = (x < n / 2 ? x : x - n) * dk, kz = (y < n / 2 ? y : y - n) * dk, k = Math.hypot(kx, kz), q = x + y * n; const a = gauss(), b = gauss(); if (k < 1e-6 || k > hi || k < lo || x === n / 2 || y === n / 2) continue;
      const w = Math.sqrt(G * k), wp = Math.sqrt(G * kp), s = w <= wp ? 0.07 : 0.09, peak = 3.3 ** Math.exp(-((w - wp) ** 2) / (2 * s * s * wp * wp)), S = w ** -5 * Math.exp(-1.25 * (wp / w) ** 4) * peak, cos = -kz / k, fan = 0.25 + 0.75 * Math.max(0, cos) ** 2, A = Math.sqrt(S * fan * 0.5 * Math.sqrt(G / k) / k) * dk;
      re[q] = a * A; im[q] = b * A; slope += 2 * k * k * (re[q] ** 2 + im[q] ** 2);
    }
    const f = want / Math.sqrt(slope / 1); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = x + y * n, m = ((n - x) % n) + ((n - y) % n) * n, o = (q + c * n * n) * 4; out[o] = re[q] * f; out[o + 1] = im[q] * f; out[o + 2] = re[m] * f; out[o + 3] = -im[m] * f; }
  });
  return out;
}
export const FFT = (M = WAVE_N) => { const many = Math.log2(M), end = many & 1 ? 'B' : 'A'; return /* wgsl */`
const N = ${M}u;
@group(0) @binding(0) var<uniform> u: vec4f;                          // time
@group(0) @binding(1) var<storage, read> h0: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> f: array<vec4f>;       // two complex fields at a time: xy = height + i(slope x), zw = slope z + i(curvature)
@group(0) @binding(3) var img: texture_storage_2d_array<rgba16float, write>;
var<workgroup> A: array<vec4f, ${M}>; var<workgroup> B: array<vec4f, ${M}>;
fn turn(v: vec4f, w: vec2f) -> vec4f { return vec4f(v.x * w.x - v.y * w.y, v.x * w.y + v.y * w.x, v.z * w.x - v.w * w.y, v.z * w.y + v.w * w.x); }
// one butterfly of each of the seven stages (Stockham: it needs no reordering, and reads one array while it writes the other)
fn stage(i: u32, s: u32) {
  let p = 1u << s; let k = i & (p - 1u); let a = 3.14159265 * f32(k) / f32(p); let w = vec2f(cos(a), sin(a)); let j = ((i - k) << 1u) + k;
  if ((s & 1u) == 0u) { let x = A[i]; let y = turn(A[i + N / 2u], w); B[j] = x + y; B[j + p] = x - y; } else { let x = B[i]; let y = turn(B[i + N / 2u], w); A[j] = x + y; A[j + p] = x - y; }
}
fn wave(x: u32, y: u32, c: u32) -> vec4f {
  var tile = array<f32, 2>(${WAVE_TILES.map(v => v.toFixed(3)).join(', ')}); let dk = 6.2831853 / tile[c]; let kx = f32(select(i32(x), i32(x) - i32(N), x >= N / 2u)) * dk; let kz = f32(select(i32(y), i32(y) - i32(N), y >= N / 2u)) * dk;
  let k = sqrt(kx * kx + kz * kz); let s = h0[x + y * N + c * N * N]; let ph = sqrt(9.81 * k) * u.x; let e = vec2f(cos(ph), sin(ph));
  let h = vec2f(s.x * e.x - s.y * e.y, s.x * e.y + s.y * e.x) + vec2f(s.z * e.x + s.w * e.y, -s.z * e.y + s.w * e.x);
  let m = kz - k * k; return vec4f(h * (1.0 - kx), -h.y * m, h.x * m);                                                  // h + i(i kx h);  i kz h + i(-k² h)
}
@compute @workgroup_size(${M / 2}) fn rows(@builtin(local_invocation_index) i: u32, @builtin(workgroup_id) g: vec3u) {
  A[i] = wave(i, g.x, g.y); A[i + N / 2u] = wave(i + N / 2u, g.x, g.y); workgroupBarrier();
  for (var s = 0u; s < 7u; s++) { stage(i, s); workgroupBarrier(); }
  let o = g.x * N + g.y * N * N; f[o + i] = ${end}[i]; f[o + i + N / 2u] = ${end}[i + N / 2u];
}
@compute @workgroup_size(${M / 2}) fn cols(@builtin(local_invocation_index) i: u32, @builtin(workgroup_id) g: vec3u) {
  let o = g.x + g.y * N * N; A[i] = f[o + i * N]; A[i + N / 2u] = f[o + (i + N / 2u) * N]; workgroupBarrier();
  for (var s = 0u; s < 7u; s++) { stage(i, s); workgroupBarrier(); }
  textureStore(img, vec2u(g.x, i), g.y, ${end}[i]); textureStore(img, vec2u(g.x, i + N / 2u), g.y, ${end}[i + N / 2u]);
}`; };

const FLOWLOOK = /* wgsl */`fn flowAt(p: vec2f) -> vec4f { let u = (p + ${(-LO).toFixed(1)}) / ${SPAN.toFixed(1)}; if (any(u < vec2f(0.0)) || any(u > vec2f(1.0))) { return vec4f(0.0, 0.0, 1.5, 0.0); } let s = textureSampleLevel(flowTex, linSmp, u, 0.0); return vec4f((s.rg * 255.0 - 128.0) / 127.0 * ${FMAX}, s.b * 3.0, s.a); }`;
// ------------------------------------------------------------------ ripples: r height now, g height a moment ago, b foam
export const RIPPLE = /* wgsl */`
struct R { at: vec4f, p: vec4f, fall: vec4f, d: array<vec4f, 16> };              // at: this frame's corner, the last one's.  p: step, how many, time, ice.  d: x, z, how wide, how hard
@group(0) @binding(0) var<uniform> r: R;
@group(0) @binding(1) var was: texture_2d<f32>;
@group(0) @binding(2) var now: texture_storage_2d<rgba16float, write>;
@group(0) @binding(3) var flowTex: texture_2d<f32>;
@group(0) @binding(4) var linSmp: sampler;
const CELL = ${RIP_CELL}; const SIZE = ${(RIP_N * RIP_CELL).toFixed(4)};
${FLOWLOOK}
fn hash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn at(p: vec2f) -> vec4f { let uv = (p - r.at.zw) / SIZE; if (any(uv < vec2f(0.004)) || any(uv > vec2f(0.996))) { return vec4f(0.0); } return textureSampleLevel(was, linSmp, uv, 0.0); }
fn near(p: vec2f, own: f32) -> f32 { return select(at(p).r, own, flowAt(p).z < 0.02); }                              // a wave that meets the bank is thrown back
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = r.at.xy + (vec2f(id.xy) + 0.5) * CELL; let fl = flowAt(p); if (fl.z < 0.012) { textureStore(now, id.xy, vec4f(0.0)); return; }
  let up = p - fl.xy * r.p.x; let s = at(up); let e = vec2f(CELL, 0.0);
  let lap = near(up + e, s.r) + near(up - e, s.r) + near(up + e.yx, s.r) + near(up - e.yx, s.r) - 4.0 * s.r;
  var h = (2.0 * s.r - s.g + lap * 0.16) * 0.988; var foam = s.b * (1.0 - r.p.x * 0.55);
  for (var k = 0; k < i32(r.p.y); k++) { let d = r.d[k]; let q = length(p - d.xy) / d.z; if (q < 1.0) { let b = 1.0 - q * q; h -= b * b * d.w / (1.0 + 2.2 * abs(d.w)); foam = max(foam, min(foam + b * b * abs(d.w) * 1.0, 0.50)); } }      // (a hard splash does not dig a pit, and its foam stays a lace: only falls and rapids make it solid)
  if (r.fall.w > 0.0) { let q = length(p - r.fall.xy) / r.fall.z; if (q < 1.0) { h += (hash(p * 31.0 + r.p.z) - 0.5) * 0.10 * (1.0 - q) ; foam += (1.0 - q) * r.p.x * 5.0; } }                       // the falls never let it rest
  foam += fl.w * fl.w * r.p.x * 1.5 * (0.4 + 1.2 * hash(floor(p * 5.0) + floor(r.p.z * 3.0))) + (1.0 - smoothstep(0.02, 0.22, fl.z)) * r.p.x * 0.20;
  textureStore(now, id.xy, vec4f(clamp(h, -0.4, 0.4) * (1.0 - r.p.w), s.r * (1.0 - r.p.w), clamp(foam, 0.0, 1.0), 0.0));
}`;

// ------------------------------------------------------------------ the water's face. Put after LIT (gfx.js), whose light, shadow and sky it uses.
export const WATERFACE = /* wgsl */`
struct Face { rip: vec4f, opt: vec4f };                                         // rip: the ripples' corner, their size, -.   opt: is there a mirror picture, how many steps a reflection may take
@group(3) @binding(0) var<uniform> face: Face;
@group(3) @binding(1) var sceneT: texture_2d<f32>;
@group(3) @binding(2) var mirrorT: texture_2d<f32>;
@group(3) @binding(3) var flowTex: texture_2d<f32>;
@group(3) @binding(4) var ripT: texture_2d<f32>;
${FLOWLOOK}
fn wv(p: vec2f, k: i32) -> vec4f { return textureSampleLevel(waveTex, repSmp, p / ${'array<f32, 2>(' + WAVE_TILES.map(v => v.toFixed(3)).join(', ') + ')'}[k], k, 0.0); }
// the waves are carried by the current: two copies, each let go and fetched back in turn, so that neither is ever stretched far (flow maps, after Vlachos)
fn carried(p: vec2f, v: vec2f, near: f32) -> vec4f {
  let T = 2.4; let a = fract(g.misc.x / T); let b = fract(g.misc.x / T + 0.5); let wa = 1.0 - abs(2.0 * a - 1.0); let wb = 1.0 - wa; let k = 1.0 / sqrt(wa * wa + wb * wb); let pa = p - v * (a - 0.5) * T; let pb = p - v * (b - 0.5) * T + vec2f(3.7, 1.9);
  var s = wv(pa, 0) * wa + wv(pb, 0) * wb; if (near > 0.01) { s += (wv(pa * 1.03, 1) * wa + wv(pb * 1.03, 1) * wb) * vec4f(1.0, 1.0, 1.0, 0.25) * near; } return s * k;
}
fn ripple(p: vec2f) -> vec4f { let uv = (p - face.rip.xy) / face.rip.z; let e = min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y)); if (e < 0.01) { return vec4f(0.0); } let d = 1.0 / ${RIP_N}.0; let c = textureSampleLevel(ripT, linSmp, uv, 0.0); let hx = textureSampleLevel(ripT, linSmp, uv + vec2f(d, 0.0), 0.0).r; let hz = textureSampleLevel(ripT, linSmp, uv + vec2f(0.0, d), 0.0).r; let f = smoothstep(0.01, 0.10, e); return vec4f(c.r, (hx - c.r) / ${RIP_CELL}, (hz - c.r) / ${RIP_CELL}, c.b) * f; }
fn onScreen(w: vec3f) -> vec3f { let c = g.viewProj * vec4f(w, 1.0); return vec3f(c.xy / max(c.w, 0.01) * vec2f(0.5, -0.5) + 0.5, c.w); }
fn seen(uv: vec2f) -> vec4f { let d = vec2f(textureDimensions(sceneT)); return textureLoad(sceneT, vec2i(clamp(uv, vec2f(0.0), vec2f(0.9999)) * d), 0); }
// the sea (js/waveworks.js): where its four cascades have moved the surface, and how it slopes, folds and foams there. by: how much of it is left here, for the shallows and for distance
const SEAL = array<f32, 4>(${Array.from({ length: CASCADES }, (_, c) => (PERIOD / STEP ** c).toFixed(4)).join(', ')});
fn seaMoved(p: vec2f, far: f32) -> vec3f { var d = textureSampleLevel(waveTex, repSmp, p / SEAL[0], ${SEA.disp}, 0.0).xyz + textureSampleLevel(waveTex, repSmp, p / SEAL[1], ${SEA.disp + 1}, 0.0).xyz; if (far < 60.0) { d += textureSampleLevel(waveTex, repSmp, p / SEAL[2], ${SEA.disp + 2}, 0.0).xyz * (1.0 - far / 60.0); } return d.xzy; }
fn nearSea(p: vec2f) -> f32 { let e = abs(p - g.at.xz); return face.opt.z * (1.0 - smoothstep(${(LOCAL * 0.38).toFixed(1)}, ${(LOCAL * 0.47).toFixed(1)}, max(e.x, e.y))); }
struct Sea { slope: vec2f, fold: f32, foam: f32, lost: f32 };
fn seaFace(p: vec2f, away: f32) -> Sea {
  var s = Sea(vec2f(0.0), 0.0, 0.0, 0.0); let px = away * g.atm.x * face.opt.w * 1.6;
  for (var k = 0; k < ${CASCADES}; k++) { let lod = log2(max(px / SEAL[k], 0.001)); let t = textureSampleLevel(waveTex, repSmp, p / SEAL[k], ${SEA.grad} + k, max(lod, 0.0)); let f = 1.0 - smoothstep(4.5, 6.5, lod); s.slope += t.xy * f; s.fold += (1.0 - t.z) * f; s.foam += t.w * array<f32, 4>(0.34, 0.45, 0.70, 0.55)[k] * f; s.lost += smoothstep(0.5, 5.0, lod) * array<f32, 4>(0.006, 0.010, 0.012, 0.012)[k]; }
  let n = nearSea(p); if (n > 0.0) { let t = textureSampleLevel(waveTex, repSmp, p / ${LOCAL}.0, ${SEA.lgrad}, 0.0); s.slope += t.xy * n; s.fold += max(0.0, 1.0 - t.z) * n; s.foam += t.w * n; }
  return s;
}
// waves that come up a beach: lines of white that run from deep to shallow, none of them quite straight, each dragging a lace of foam behind it. deep: metres. Returns how high the front stands, and the foam
fn surf(p: vec2f, deep: f32, coast: f32) -> vec2f {
  let band = coast * smoothstep(0.02, 0.10, deep) * (1.0 - smoothstep(0.7, 2.1, deep)); if (band < 0.01) { return vec2f(0.0); } let f = fract(deep * 0.95 + g.misc.x * 0.13 + vn(p * 0.045) * 2.3 + vn(p * 0.21) * 0.35); let force = face.rip.w;
  let front = smoothstep(0.74, 0.95, f) * (1.0 - smoothstep(0.975, 1.0, f)); let some = smoothstep(0.25, 0.60, vn(p * 0.08 + g.misc.x * 0.02) + 0.18 * force); return band * vec2f(front * (0.05 + 0.06 * force), (front * 1.15 + 0.50 * f * f * f) * some * clamp(0.35 + 0.22 * force, 0.0, 1.2));
}
struct Hit { col: vec3f, w: f32, way: f32 };
fn traceUp(P: vec3f, r: vec3f, jit: f32) -> Hit {                                // what a ray thrown back from the water meets, found by walking it over the drawn scene
  var d = 0.10; var s = 0.22; let n = i32(face.opt.y);
  for (var k = 0; k < n; k++) {
    let last = d; d += s; s *= 1.28; let q = P + r * d; let u = onScreen(q); if (u.z < 0.1 || any(u.xy < vec2f(0.0)) || any(u.xy > vec2f(1.0))) { break; }
    let gap = distance(q, g.camPos.xyz) - seen(u.xy).a;
    if (gap > 0.0 && gap < s * 1.8 + 0.35) {
      var a = last; var b = d; for (var j = 0; j < 5; j++) { let m = (a + b) * 0.5; let qm = P + r * m; if (distance(qm, g.camPos.xyz) > seen(onScreen(qm).xy).a) { b = m; } else { a = m; } }
      let h = onScreen(P + r * b).xy; let e = min(min(h.x, h.y), min(1.0 - h.x, 1.0 - h.y)); return Hit(seen(h).rgb, smoothstep(0.0, 0.08, e), b);
    }
  }
  return Hit(vec3f(0.0), 0.0, 0.0);
}
fn traceDown(P: vec3f, r: vec3f, uv0: vec2f, own: f32, jit: f32) -> Hit {         // and what a ray bent into it meets below
  let base = seen(uv0); let thick = max(base.a - own, 0.0); if (thick < 0.02) { return Hit(base.rgb, 1.0, thick); }
  let s = max(thick * 1.35, 0.08) / 7.0; var way = thick; var c = base.rgb; var end = uv0;
  for (var k = 0; k < 7; k++) { let q = P + r * s * (f32(k) + 0.8); let u = onScreen(q).xy; if (any(u < vec2f(0.0)) || any(u > vec2f(1.0))) { break; } let t = seen(u); if (t.a < own - 0.10) { continue; } c = t.rgb; end = u; way = s * (f32(k) + 1.0); if (distance(q, g.camPos.xyz) >= t.a - 0.015) { break; } }
  let e = min(min(end.x, end.y), min(1.0 - end.x, 1.0 - end.y)); let w = smoothstep(0.0, 0.10, e); return Hit(mix(base.rgb, c, w), 1.0, mix(thick, way, w));      // (near the picture's edge there is nothing beyond to bend in)
}
@vertex fn vsFace(@location(0) p: vec3f, @location(1) flat_: vec3f, @location(2) c: vec3f, @location(3) a: f32) -> VO {
  var v: VO; v.wpos = (o.model * vec4f(p, 1.0)).xyz; let calm = smoothstep(0.1, 0.6, c.r) * (1.0 - g.camPos.w); let sw = c.b * smoothstep(0.03, 0.45, c.g) * (1.0 - g.camPos.w); v.wpos.y += (wv(v.wpos.xz, 0).x * 0.8 + ripple(v.wpos.xz).x * 0.6) * calm * (1.0 - 0.8 * sw); v.n = vec3f(0.0); if (c.b > 0.01) { v.wpos.y += surf(v.wpos.xz, c.g * 7.0, c.b * (1.0 - g.camPos.w)).x; }
  if (sw > 0.0) { let far = distance(v.wpos.xz, g.camPos.xz); var d = seaMoved(v.wpos.xz, far) * sw * (1.0 - smoothstep(110.0, 190.0, far)); let m = nearSea(v.wpos.xz); if (m > 0.0) { let t = textureSampleLevel(waveTex, repSmp, v.wpos.xz / ${LOCAL}.0, ${SEA.ldisp}, 0.0); d += t.xzy * m * sw; } v.wpos += d; v.n = d; } v.pos = g.viewProj * vec4f(v.wpos, 1.0); v.col = c; v.a = a; return v;
}
@fragment fn fsFace(i: VO) -> @location(0) vec4f {
  let P = i.wpos; let p = P.xz; let toEye = g.camPos.xyz - P; let away = length(toEye); let v = toEye / away; let dim = vec2f(textureDimensions(sceneT)); let uv = i.pos.xy / dim; let here = textureLoad(sceneT, vec2i(i.pos.xy), 0);
  if (here.a < away - 0.03) { discard; }                                         // something stands in front of the water
  let ice = g.camPos.w; let l = normalize(g.sunDir.xyz); let t = g.misc.x; let jit = fract(52.9829189 * fract(dot(i.pos.xy, vec2f(0.06711056, 0.00583715))));
  let fl = flowAt(p); let near = 1.0 - smoothstep(0.022, 0.075, away * g.atm.x); let still = smoothstep(0.02, 0.45, fl.z); let sea = carried(p, fl.xy, near); let rp = ripple(p); let lively = (0.30 + 0.70 * still) * (0.55 + 0.45 * clamp(length(fl.xy), 0.0, 1.6)) * (1.0 - ice);
  var rr = vec2f(0.0); if (g.wx.x > 0.01 && ice < 0.9) { rr = rings(p) * 0.30 * near * (1.0 - ice); }      // rain on the river
  let sw = i.col.b * smoothstep(0.03, 0.45, i.col.g) * (1.0 - ice); var big = Sea(vec2f(0.0), 0.0, 0.0, 0.0); if (sw > 0.004) { big = seaFace(p - i.n.xz, away); big.slope *= sw; big.fold *= sw; big.foam *= sw; }      // open sea: the river's small waves give way to it
  let n = normalize(vec3f(big.slope.x, 0.0, big.slope.y) + vec3f(-(sea.y * (1.0 - sw * 0.85) * lively * mix(0.45, 1.0, near) + rp.y * 1.5) + rr.x, 1.0, -(sea.z * (1.0 - sw * 0.85) * lively * mix(0.45, 1.0, near) + rp.z * 1.5) + rr.y));
  let sh = shadow(P, vec3f(0.0, 1.0, 0.0), i.pos.xy) * cloud(p); let nv = clamp(dot(n, v), 0.0, 1.0); let fres = 0.045 + 0.955 * pow(1.0 - nv, 4.4);
  // below
  let down = traceDown(P, refract(-v, n, 0.752), uv, away, jit); let deep = down.way; let keep = exp(-deep * vec3f(0.92, 0.34, 0.40)); let lift = clamp(mix(sea.x * 2.2, i.n.y * 0.9, sw) + 0.5, 0.0, 1.0);
  let murk = (g.sky.rgb * 0.62 + g.ground.rgb * 0.25 + g.sunCol.rgb * (0.10 + 0.42 * sh)) * mix(vec3f(0.165, 0.300, 0.285), vec3f(0.30, 0.40, 0.42), g.sunCol.w * 0.6) * (0.86 + 0.28 * lift);
  var col = down.col * keep + grade(murk) * (1.0 - keep); col += grade(vec3f(0.10, 0.34, 0.24) * g.sunCol.rgb * sh * smoothstep(0.5, 1.0, lift) * pow(max(dot(-v, l), 0.0), 2.0));      // sun through a crest
  // above
  let r0 = reflect(-v, n); let r = normalize(vec3f(r0.x, max(r0.y, 0.04), r0.z)); var up = skyLight(r); { let q = r.xz / max(r.y, 0.2) * 0.9 + vec2f(t * 0.006, t * 0.002); up = mix(up, g.sunCol.rgb * 0.5 + g.sky.rgb * 0.55, smoothstep(0.50, 0.72, vn(q) * 0.62 + vn(q * 2.7 + 5.0) * 0.38) * 0.55); }
  let bankside = grade(g.ground.rgb * vec3f(0.42, 0.50, 0.34) + g.sunCol.rgb * vec3f(0.03, 0.05, 0.02)); var above = mix(mix(bankside, grade(up), sw), grade(up), smoothstep(0.06, 0.40, r.y + (vn(p * 0.31) - 0.5) * 0.2));
  if (face.opt.x > 0.5) { let m = textureSampleLevel(mirrorT, linSmp, uv + n.xz * vec2f(0.055, 0.045) / (1.0 + away * 0.02), 0.0); above = mix(m.rgb, grade(up), smoothstep(900.0, 1500.0, m.a)); } else if (face.opt.y > 0.5) { let h = traceUp(P, r, jit); above = mix(above, h.col, h.w); }
  col = mix(col, above, clamp(fres * 1.12, 0.0, 1.0));
  col += stars(r) * clamp(fres * 3.0 + 0.10, 0.0, 0.8) * (1.0 - ice);      // the stars lie in it too, broken up by the ripples
  // the sun on it, the lanterns on it
  var hot = min(glint(n, v, l, 0.16 + 0.20 * smoothstep(20.0, 140.0, away) * (1.0 - sw) + sqrt(big.lost * sw) * 1.1, vec3f(0.02)), vec3f(3.0)) * g.sunCol.rgb * sh * 2.0; hot += lampsOn(P, n, v, vec3f(0.03), 0.16, vec3f(0.06)); col += hot;
  // foam: where the ripples carry it, along the stones and the banks. Its lace moves with the current
  let T = 1.8; let pa = fract(t / T); let pb = fract(t / T + 0.5); let wa = 1.0 - abs(2.0 * pa - 1.0); let la = lace(p - fl.xy * (pa - 0.5) * T); let lb = lace(p - fl.xy * (pb - 0.5) * T + 5.3); let web = la * wa + lb * (1.0 - wa);
  let much = clamp(rp.w * 1.30 + (1.0 - smoothstep(0.03, 0.34, select(fl.z, deep, fl.z > 1.45) + 0.05 * sin(t * 1.3 + p.y * 0.8))) * 0.55 * (1.0 - 0.6 * sw) + fl.w * 0.55 + clamp(big.foam * 1.25 + max(0.0, big.fold - 0.62) * 0.9, 0.0, 0.92) + surf(p, i.col.g * 7.0, i.col.b * (1.0 - ice)).y, 0.0, 1.0); let foam = smoothstep(1.02 - much * 0.95, 1.30 - much * 0.85, web) * smoothstep(0.02, 0.25, much) * (1.0 - ice);
  col = mix(col, grade((g.sky.rgb * 0.90 + g.ground.rgb * 0.2 + g.sunCol.rgb * sh * 0.72) * (0.80 + 0.20 * web)), foam * 0.86);
  if (ice > 0.0) { let f = frozen(P, v, l, sh, ice); col = mix(col, f.rgb, f.a); }
  col = mix(here.rgb, col, smoothstep(0.0, 0.05, here.a - away + 0.012));                       // no hard line where it meets the shore
  col += biolum(p, P.y, deep, clamp(rp.w * 1.6 + fl.w * 0.35 + foam * 0.5, 0.0, 1.2), away) * smoothstep(-0.005, 0.05, here.a - away + 0.012);
  return vec4f(fogged(col, P), away);
}
// web of foam: the edges between cells, at two sizes
fn cells(p: vec2f) -> f32 { let i = floor(p); let f = p - i; var a = 9.0; var b = 9.0; for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let c = vec2f(f32(x), f32(y)); let d = c + vec2f(hash(i + c), hash(i + c + 17.0)) - f; let q = dot(d, d); if (q < a) { b = a; a = q; } else if (q < b) { b = q; } } } return sqrt(b) - sqrt(a); }
fn lace(p: vec2f) -> f32 { return clamp(1.0 - cells(p * 3.1 + vn(p * 2.0) * 0.6) * 1.9, 0.0, 1.0) * 0.62 + clamp(1.0 - cells(p * 7.7) * 1.7, 0.0, 1.0) * 0.38 + (vn(p * 1.3) - 0.5) * 0.35; }
`;
