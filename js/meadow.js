// The meadow. No blade of grass is kept anywhere: every frame, small programs on the graphics card walk three grids of ground round the wayfarer (fine, middling, coarse), and at
// each square decide, from numbers that belong to that square for good, whether a tuft stands there, how high, which way it was combed, what presses on it and what light it gets.
// Only tufts in view are written down, and the blades themselves are bent out of nothing in the vertex shader. (docs/adr/0014)
//   clumps      each tuft belongs to the nearest of some scattered centres (Voronoi) and takes its height, its hue and its lean from it, so grass grows in cushions and not in rows
//   grooming    blades lie away from their clump's middle, downhill, and with the wind
//   tread       where people and animals walk it is pressed down, and rises again over some seconds: a sheet of ground that follows the wayfarer remembers it
//   no popping  grids overlap, and a tuft sinks into the ground where the next grid's tufts rise out of it; a blade is never drawn thinner than a pixel
export const RINGS = [
  { cell: 0.24, n: 96, blades: 9, segs: 3, wide: 0.0085, inner: [-2, -1], outer: [8.6, 11.3], cap: 7000 },
  { cell: 0.42, n: 160, blades: 7, segs: 2, wide: 0.0125, inner: [7.4, 11.0], outer: [25, 33], cap: 14000 },
  { cell: 0.90, n: 178, blades: 6, segs: 1, wide: 0.026, inner: [22, 32], outer: [60, 79], cap: 18000 },
];
// the corners of one tuft's triangles: first the flower's head (three corners of its own, after all the blades'), then blade by blade, so that a cheaper setting simply stops sooner
export function bladeIndex({ blades, segs }) { const per = segs * 2 + 1, o = [blades * per, blades * per + 1, blades * per + 2]; for (let b = 0; b < blades; b++) { const a = b * per; for (let r = 0; r < segs - 1; r++) { const q = a + r * 2; o.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } const q = a + (segs - 1) * 2; o.push(q, q + 1, q + 2); } if (o.length & 1) o.push(o[2]); return new Uint16Array(o); }
export const cornersOf = (r, blades) => 3 + blades * (r.segs * 6 - 3);
export const TREAD_N = 128, TREAD_CELL = 0.25, MOVERS = 32, TUFT = 64;
export const MAP_N = 480, MAP_LO = -30;

// where grass may grow: r how much of it, g how dry, b how near the river, for squares of about 30 cm. free(x, z): not under a house or a path
export function meadowMap({ N, riverDist, roadDist, vnoise, heightAt, water, thin = () => 1 }) {
  const span = N + 60, k = span / MAP_N, base = new Uint8Array(MAP_N * MAP_N * 4), ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  for (let j = 0; j < MAP_N; j++) for (let i = 0; i < MAP_N; i++) {
    const x = MAP_LO + (i + 0.5) * k, z = MAP_LO + (j + 0.5) * k, o = (j * MAP_N + i) * 4, d = riverDist(x, z); if (d < 4.3) continue; const h = heightAt(x, z); if (h < water + 0.05) continue;
    const patch = vnoise(x * 0.13 + 70, z * 0.13 + 33), fine = vnoise(x * 0.45 + 11, z * 0.45 + 47), dry = ss(0.5, 0.8, vnoise(x * 0.07 + 90, z * 0.07 + 20)), bank = 1 - ss(4.6, 9.5, d), road = roadDist(x, z);
    const s = Math.hypot(heightAt(x + 0.5, z) - heightAt(x - 0.5, z), heightAt(x, z + 0.5) - heightAt(x, z - 0.5)), steep = 1 - ss(0.75, 1.35, s);      // bare rock where it is too steep to hold earth
    base[o] = 255 * Math.min(1, (0.40 + 0.52 * patch + 0.22 * (fine - 0.5) + bank * 0.5) * ss(0.85, 2.6, road) * steep * ss(4.3, 5.1, d) * ss(water + 0.05, water + 0.28, h)) * Math.max(0, thin(x, z)); base[o + 1] = 255 * dry; base[o + 2] = 255 * bank; base[o + 3] = 255;
  }
  const out = new Uint8Array(base.length);
  return { data: out, clear(blocked) {                                      // blocked(i, j): is this metre of ground built on or trodden
    out.set(base); const B = new Uint8Array((N + 2) * (N + 2)); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (blocked(i, j)) B[(j + 1) * (N + 2) + i + 1] = 1; const at = (i, j) => i < -1 || j < -1 || i > N || j > N ? 0 : B[(j + 1) * (N + 2) + i + 1];
    for (let j = 0; j < MAP_N; j++) for (let i = 0; i < MAP_N; i++) { const o = (j * MAP_N + i) * 4; if (!out[o]) continue; const x = MAP_LO + (i + 0.5) * k - 0.5, z = MAP_LO + (j + 0.5) * k - 0.5, a = Math.floor(x), b = Math.floor(z); const fx = x - a, fz = z - b, u = (at(a, b) * (1 - fx) + at(a + 1, b) * fx) * (1 - fz) + (at(a, b + 1) * (1 - fx) + at(a + 1, b + 1) * fx) * fz; if (u > 0) out[o] *= Math.max(0, 1 - u * 1.9); }
    return out;
  } };
}

const HASH = /* wgsl */`
fn pcg(v: vec2u) -> vec2u { var p = v * 1664525u + 1013904223u; p.x += p.y * 1664525u; p.y += p.x * 1664525u; p = p ^ (p >> vec2u(16u)); p.x += p.y * 1664525u; p.y += p.x * 1664525u; return p ^ (p >> vec2u(16u)); }
fn h2(c: vec2i, k: u32) -> vec2f { return vec2f(pcg(vec2u(bitcast<u32>(c.x) + k * 7919u, bitcast<u32>(c.y) ^ (k * 104729u)))) / 4294967295.0; }
`;
// what the feet of passers-by have done to it
export const TREAD = HASH + /* wgsl */`
struct M { at: vec4f, who: array<vec4f, ${MOVERS}> };                              // at: the middle, how many, seconds since last time
@group(0) @binding(0) var<uniform> m: M;
@group(0) @binding(1) var<storage, read_write> bent: array<vec4f>;            // which way, how far, and which piece of ground this is
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= ${TREAD_N}u || id.y >= ${TREAD_N}u) { return; } let lo = vec2i(floor(m.at.xy / ${TREAD_CELL})) - ${TREAD_N / 2}; let c = lo + vec2i(id.xy); let w = ((c % ${TREAD_N}) + ${TREAD_N}) % ${TREAD_N}; let i = u32(w.y * ${TREAD_N} + w.x);
  let key = f32((c.x & 4095) * 4096 + (c.y & 4095)); var b = bent[i]; if (b.w != key) { b = vec4f(0.0, 0.0, 0.0, key); } let p = (vec2f(c) + 0.5) * ${TREAD_CELL};
  b = vec4f(b.xyz * exp(-m.at.w * mix(0.9, 0.22, b.z)), key);                   // hardly at all while it is flat, faster as it straightens
  for (var k = 0; k < i32(m.at.z); k++) { let q = m.who[k]; let d = p - q.xy; let l = length(d); if (l < q.z) { let f = (1.0 - smoothstep(q.z * 0.35, q.z, l)) * q.w; if (f > b.z * 0.98) { let dir = d / max(l, 0.05); b = vec4f(mix(b.xy, dir * f, 0.5), f, key); } } }
  bent[i] = b;
}`;

export const SOWER = (GSTRUCT, CLOUDSHADE, AO_MIN, AO_SPAN) => GSTRUCT + HASH + /* wgsl */`
const SPAN: f32 = 180.0;
struct Ring { mid: vec2f, cell: f32, n: f32, reach: vec4f, more: vec4f, tread: vec4f };       // reach: grows in over x..y, dies out over z..w    more: how thick, how many fit, which list, all of it (0..1)    tread: the middle of that sheet
struct Draw { corners: u32, n: atomic<u32>, first: u32, base: u32, zero: u32 };
@group(0) @binding(0) var<uniform> g: G;
@group(0) @binding(1) var<uniform> r: Ring;
@group(0) @binding(2) var<storage, read_write> sown: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> calls: array<Draw, 3>;
@group(0) @binding(4) var<storage, read> bent: array<vec4f>;
@group(0) @binding(5) var shadowTex: texture_depth_2d;
@group(0) @binding(6) var shadowSmp: sampler_comparison;
@group(0) @binding(7) var grainTex: texture_2d<f32>;
@group(0) @binding(8) var repSmp: sampler;
@group(0) @binding(9) var aoTex: texture_2d<f32>;
@group(0) @binding(10) var linSmp: sampler;
@group(0) @binding(11) var hTex: texture_2d<f32>;
@group(0) @binding(12) var meadow: texture_2d<f32>;
fn vn(p: vec2f) -> f32 { let i = floor(p); let f = p - i; return textureSampleLevel(grainTex, repSmp, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0, 0.0).r; }
${CLOUDSHADE}
fn high(q: vec2f) -> f32 {                                                      // the ground, on the very triangles it is drawn with
  let c = clamp((q - g.land.xy) / 0.75, vec2f(0.0), vec2f(239.99)); let i = vec2i(c); let f = c - floor(c); let a = textureLoad(hTex, i, 0).r; let b = textureLoad(hTex, i + vec2i(1, 0), 0).r; let d = textureLoad(hTex, i + vec2i(0, 1), 0).r; let e = textureLoad(hTex, i + vec2i(1, 1), 0).r;
  return min(select(a + (b - a) * f.x + (e - b) * f.y, a + (e - d) * f.x + (d - a) * f.y, f.y > f.x), mix(mix(a, b, f.x), mix(d, e, f.x), f.y) + 0.02);
}
fn pressed(p: vec2f) -> vec3f { let c = vec2i(floor(p / ${TREAD_CELL})); if (any(abs(p - r.tread.xy) > vec2f(${(TREAD_N * TREAD_CELL / 2 - 0.6).toFixed(2)}))) { return vec3f(0.0); } let w = ((c % ${TREAD_N}) + ${TREAD_N}) % ${TREAD_N}; return bent[u32(w.y * ${TREAD_N} + w.x)].xyz; }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(r.n); if (i32(id.x) >= n || i32(id.y) >= n) { return; } let c = vec2i(floor(r.mid / r.cell)) - n / 2 + vec2i(id.xy); let a = h2(c, u32(r.more.z) * 3u + 1u); let b = h2(c, u32(r.more.z) * 3u + 2u); let p = (vec2f(c) + 0.5 + (a - 0.5) * 0.95) * r.cell;
  // is it here at all, and how far out of the ground?
  let dc = distance(p, r.mid); let here = smoothstep(r.reach.x, r.reach.y, dc) * (1.0 - smoothstep(r.reach.z, r.reach.w, dc)) * r.more.w; if (here < 0.01) { return; } var k = smoothstep(b.x * 0.7, b.x * 0.7 + 0.3, here); if (k < 0.03) { return; }
  // in view? asked first, of the ground alone, since most squares are not
  let y = high(p); let cl = g.viewProj * vec4f(p.x, y + 0.25, p.y, 1.0); let pad = 1.3 + 0.03 * cl.w; if (cl.w < -0.5 || abs(cl.x) > cl.w + pad * 1.6 || cl.y > cl.w + pad || cl.y < -cl.w - pad * 1.8) { return; }
  let uv = (p - g.land.xy) / SPAN; if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return; } let m = textureSampleLevel(meadow, linSmp, uv, 0.0); let grow = m.r * r.more.x; let need = b.y * 0.40 + 0.03; if (grow < need) { return; } let rise = smoothstep(need, need + 0.30, grow); k *= 0.35 + 0.65 * rise;
  // behind a rise in the ground? walk the line to the eye; only where the eye is low enough for that to happen
  let eye = g.camPos.xyz; let top = vec3f(p.x, y + 0.9, p.y); let sight = eye - top; let flat = length(sight.xz); if (flat > 12.0 && sight.y < flat * 0.75) { for (var i = 1; i < 9; i++) { let f = f32(i * i) * 0.0123; let q = top + sight * f; if (all(abs(q.xz - g.land.xy - 90.0) < vec2f(88.0)) && high(q.xz) > q.y + 0.25) { return; } } }
  // the clump it belongs to: the nearest of the middles strewn about
  let v = p / 1.55; let vi = vec2i(floor(v)); var best = 9.0; var who = vi; var away = vec2f(0.0); for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) { let q = vi + vec2i(i, j); let d = v - (vec2f(q) + h2(q, 41u)); let l = dot(d, d); if (l < best) { best = l; who = q; away = d; } } }
  let own = h2(who, 43u); let dry = m.g; let wide = vn(p * 0.21 + 9.0);
  var h = (0.13 + 0.17 * own.x * own.x + 0.11 * wide) * (1.10 - 0.45 * sqrt(best)) * (0.8 + 0.4 * a.y) + m.b * (0.16 + 0.42 * own.x) + dry * (0.06 + 0.16 * own.y); h *= mix(0.55, 1.0, m.r); h *= k * (1.0 - 0.45 * g.sunCol.w);
  let e = 0.35; let slope = vec2f(high(p + vec2f(e, 0.0)) - high(p - vec2f(e, 0.0)), high(p + vec2f(0.0, e)) - high(p - vec2f(0.0, e))) / (2.0 * e); let down = -slope;
  let turn = own.y * 6.2832; let comb = away * 0.75 + vec2f(cos(turn), sin(turn)) * 0.30 + down * 0.55 + (h2(c, 7u) - 0.5) * 0.35; let push = pressed(p);
  // light, once for the whole tuft
  let sun = normalize(g.sunDir.xyz); let lp = g.lightVP * vec4f(vec3f(p.x, y + 0.16 + h * 0.4, p.y) + sun * 0.15, 1.0); let su = lp.xy * vec2f(0.5, -0.5) + 0.5; var s = 1.0;
  if (all(su > vec2f(0.0)) && all(su < vec2f(1.0)) && lp.z < 1.0) { let t = 0.0009; s = (textureSampleCompareLevel(shadowTex, shadowSmp, su + vec2f(t, t), lp.z - 0.0020) + textureSampleCompareLevel(shadowTex, shadowSmp, su + vec2f(-t, t * 0.4), lp.z - 0.0020) + textureSampleCompareLevel(shadowTex, shadowSmp, su + vec2f(t * 0.3, -t), lp.z - 0.0020)) / 3.0; }
  let open = textureSampleLevel(aoTex, linSmp, (p - ${AO_MIN.toFixed(1)}) / ${AO_SPAN.toFixed(1)}, 0.0).r;
  let L = u32(r.more.z); let at = atomicAdd(&calls[L].n, 1u); if (at >= u32(r.more.y)) { return; } let q = at * 4u;
  // flowers keep to patches, one kind to a clump
  let bed = vn(p * 0.17 + 40.0); let flower = select(0.0, 1.0 + floor(own.x * 3.99), L < 2u && fract(a.x * 37.0) < smoothstep(0.55, 0.85, bed) * 0.22 && m.b < 0.8 && g.sunCol.w < 0.3 && k > 0.7);
  let wd = vec2f(0.86, 0.51); let wave = vn(p * 0.16 - wd * g.misc.x * 0.55); let ripple = vn(p * 0.62 - wd * g.misc.x * 1.5 + 17.0); let lie = mix(comb * 0.55, push.xy * 1.6, clamp(push.z, 0.0, 1.0) * 0.92) + wd * g.misc.w * (0.10 + 0.75 * wave * wave + 0.22 * ripple) * (1.0 - clamp(push.z, 0.0, 1.0) * 0.85);      // the wind goes over it in waves, with a ripple on them
  sown[q] = vec4f(p.x, y - 0.015, p.y, h); sown[q + 1u] = vec4f(lie, slope); sown[q + 2u] = vec4f(clamp(push.z, 0.0, 1.0), wave, 0.0, s * cloud(p)); sown[q + 3u] = vec4f(f32((c.x & 1023) * 1024 + (c.y & 1023)), open, own.x * 0.45 + wide * 0.55, dry + 2.0 * floor(m.b * 15.0) + 64.0 * flower);
}`;

// the blades: number and pieces are set for each grid. Put after GSTRUCT and SHARED (gfx.js)
export const BLADES = HASH + /* wgsl */`
override COUNT: u32 = 9u; override PIECES: u32 = 3u; override WIDE: f32 = 0.009; override CELL: f32 = 0.24;
struct VO { @builtin(position) pos: vec4f, @location(0) col: vec3f, @location(1) wpos: vec3f };
fn rnd(s: u32) -> vec4f { let a = pcg(vec2u(s, s * 31u + 7u)); let b = pcg(a); return vec4f(vec2f(a), vec2f(b)) / 4294967295.0; }
@vertex fn vs(@builtin(vertex_index) vi: u32, @location(0) A: vec4f, @location(1) B: vec4f, @location(2) C: vec4f, @location(3) E: vec4f) -> VO {
  let per = PIECES * 2u + 1u; let isHead = vi >= COUNT * per; let blade = select(vi / per, 0u, isHead); let k = select(vi % per, 0u, isHead); let R = rnd(u32(E.x) * 16u + blade); let R2 = rnd(u32(E.x) * 16u + blade + 7777777u); let snow = g.sunCol.w; let autumn = g.sky.w; let flower = floor(E.w / 64.0); let rest = E.w - flower * 64.0; let bank = floor(rest / 2.0) / 15.0; let dry = rest - floor(rest / 2.0) * 2.0;
  // which corner: two to a row and one at the tip, each worked out once however many triangles meet there (bladeIndex, below)
  let row = k / 2u; let side = select(select(-1.0, 1.0, (k & 1u) == 1u), 0.0, row == PIECES);
  let t = f32(row) / f32(PIECES);
  let ang = R.x * 6.2832; let rad = sqrt(R.y) * CELL * 0.72; let off = vec2f(cos(ang), sin(ang)) * rad; let isF = flower > 0.5 && blade == 0u;
  var tall = A.w * (0.55 + 0.62 * R.z); if (isF) { tall = max(A.w * 1.25, 0.20); }
  // how it lies: combed with its clump, a little its own way, and wherever it was trodden
  let press = C.x; let wave = C.y; var lean = B.xy + ((R2.xy - 0.5) * 0.75 + off * 1.2) * (1.0 - press * 0.9);
  let shiver = sin(g.misc.x * (3.2 + R2.z * 2.2) + R2.w * 6.28) * 0.05 * g.misc.w * (0.4 + wave); lean += vec2f(-0.51, 0.86) * shiver;
  let ll = length(lean); let l = min(ll, 1.35); let dir = lean / max(ll, 0.001); let flat = l / sqrt(1.0 + l * l); let up = sqrt(max(1.0 - flat * flat, 0.0)) * (1.0 - 0.55 * press);
  // a bent blade: root, belly, tip
  let root = vec3f(A.x + off.x, A.y + dot(B.zw, off), A.z + off.y); let tip = root + vec3f(dir.x * flat * tall, up * tall + dot(B.zw, dir) * flat * tall * 0.5, dir.y * flat * tall); let belly = root + vec3f(dir.x * flat * tall * 0.18, tall * (0.62 - 0.25 * press), dir.y * flat * tall * 0.18);
  let u = 1.0 - t; var w = root * u * u + belly * 2.0 * u * t + tip * t * t; let tang = normalize((belly - root) * u + (tip - belly) * t + vec3f(0.0, 0.001, 0.0));
  let eye = g.camPos.xyz - w; let away = length(eye); let v = eye / away; let fa = R.w * 6.2832; let ownSide = normalize(cross(tang, vec3f(cos(fa), 0.12, sin(fa)))); let toSide = normalize(cross(tang, v)); let sd = normalize(mix(ownSide * sign(dot(ownSide, toSide) + 0.0001), toSide, 0.55));
  let px = away * g.atm.x; var wide = max(WIDE * (0.7 + 0.6 * R2.x) * (1.0 + bank * 0.5) * (1.0 + 0.5 * step(4.0, away) * smoothstep(8.0, 30.0, away)), px * 0.72); wide = min(wide, tall * 0.4); let taper = select(1.0 - 0.45 * t * t, 0.4, isF); w += sd * side * wide * taper * select(1.0, 0.0, t > 0.999);
  if (isHead) { if (!isF) { var no: VO; no.pos = vec4f(0.0, 0.0, 2.0, 1.0); return no; } let big = max(0.020 + 0.010 * R.y, px * 1.4); let q = vi - COUNT * per; let up2 = normalize(cross(toSide, v)); let ctr = root * 0.04 + belly * 0.32 + tip * 0.64; w = ctr + select(select(-toSide, toSide, q == 1u) * big + up2 * big * 0.75, -up2 * big * 0.9, q == 2u); }
  // colour: the ground's own green at the root, the clump's hue above it, straw where it is dry, light at the tip
  let hue = clamp(E.z + (R2.y - 0.5) * 0.35, 0.0, 1.0); var tn = mix(vec3f(0.255, 0.420, 0.130), vec3f(0.470, 0.590, 0.190), hue); tn = mix(tn, vec3f(0.690, 0.640, 0.330), clamp(dry * 0.75 + select(0.0, 0.7, R2.z < 0.07 + 0.10 * dry), 0.0, 1.0) * (0.45 + 0.55 * t)); tn = mix(tn, vec3f(0.36, 0.46, 0.20), bank * 0.35);
  tn = mix(tn, dot(tn, vec3f(0.3, 0.6, 0.1)) * vec3f(1.45, 1.06, 0.46), autumn * 0.72); tn = mix(tn, vec3f(0.90, 0.92, 0.95), snow * (0.30 + 0.60 * t)); tn *= 1.0 - 0.20 * g.wx.y;
  if (isHead) { let f = i32(flower); tn = select(select(select(vec3f(0.95, 0.93, 0.86), vec3f(0.96, 0.78, 0.22), f == 2), vec3f(0.60, 0.46, 0.86), f == 3), vec3f(0.94, 0.55, 0.62), f == 4); }
  let sun = normalize(g.sunDir.xyz); let nrm = normalize(cross(sd, tang) * sign(dot(cross(sd, tang), v) + 0.0001) + sd * side * 0.45 + vec3f(0.0, 0.85, 0.0));
  let deep = mix(0.46, 1.0, pow(t, 0.7)); let lit = C.w * mix(0.50, 1.0, t); let open = mix(mix(0.45, 1.0, E.y), 1.0, t * 0.4);
  var amb = mix(g.ground.rgb, g.sky.rgb, 0.5 + 0.5 * nrm.y); 
  var col = tn * (amb * deep * open + g.sunCol.rgb * lit * (0.30 + 0.70 * clamp(dot(nrm, sun) * 0.8 + 0.2, 0.0, 1.0)));
  col += tn * vec3f(1.05, 1.15, 0.45) * g.sunCol.rgb * lit * pow(max(dot(-v, sun), 0.0), 4.0) * 1.5 * (0.25 + 0.75 * t);      // the sun behind a blade shines through it
  let hv = normalize(v + sun); col += g.sunCol.rgb * lit * pow(max(dot(normalize(nrm + sd * side * 0.4), hv), 0.0), 26.0) * 0.16 * t * (1.0 - snow);          // and slides along the ones it falls on
  let lv = g.lamp.xyz - w; let la = clamp(1.0 - length(lv) / max(g.lamp.w, 0.01), 0.0, 1.0); col += tn * g.lampCol.rgb * la * la * (0.45 + 0.55 * t); for (var i = 0; i < i32(lamps.n.x); i++) { let d = lamps.at[i].xyz - w; let q = dot(d, d) / (lamps.at[i].w * lamps.at[i].w); if (q < 1.0) { let b = 1.0 - q; col += tn * lamps.col[i].rgb * b * b / (0.35 + dot(d, d) * 0.42) * (0.3 + 0.7 * t); } }
  var o: VO; o.wpos = w; o.pos = g.viewProj * vec4f(w, 1.0); o.col = grade(col); return o;
}
@fragment fn fs(i: VO) -> @location(0) vec4f { return vec4f(fogged(i.col, i.wpos), distance(i.wpos, g.camPos.xyz)); }
`;
