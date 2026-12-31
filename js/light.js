// Light, beyond the sun and its shadow map (the reasons are in docs/adr/0006 to 0008):
//   ENV       the sky's table gathered into nine numbers per colour, so that every surface is lit by the sky that is really overhead
//   PCSS      shadows that are sharp where they start and soft where they end
//   LAMPS     up to sixteen lanterns near the camera, each lighting what is round it
//   SSIL      what near surfaces hide from each other, and the colour they throw on each other, from the finished picture (visibility bitmask)
//   BLOOM     a chain of ever smaller pictures, added back together
//   AGX       the film curve at the very end
export const LAMP_MAX = 16;
export const LAMPSTRUCT = `struct Lamps { n: vec4f, at: array<vec4f, ${LAMP_MAX}>, col: array<vec4f, ${LAMP_MAX}> };      // at: where, and how far it reaches\n`;

export const ENV = (GSTRUCT, SKYLOOK) => GSTRUCT + /* wgsl */`
@group(0) @binding(0) var<uniform> g: G;
@group(0) @binding(1) var skyLut: texture_2d<f32>;
@group(0) @binding(2) var linSmp: sampler;
@group(0) @binding(3) var<storage, read_write> sh: array<vec4f, 9>;
${SKYLOOK}
@compute @workgroup_size(1) fn main() {
  var c: array<vec3f, 9>; let NA = 20; let NE = 10; let sun = max(normalize(g.sunDir.xyz).y, 0.0) * g.sunCol.rgb; let floor_ = (g.ground.rgb * 0.8 + sun * 0.28) * vec3f(0.34, 0.40, 0.24);
  for (var j = 0; j < NE; j++) { let y = (f32(j) + 0.5) / f32(NE) * 2.0 - 1.0; let q = sqrt(1.0 - y * y);
    for (var i = 0; i < NA; i++) { let a = (f32(i) + 0.5) / f32(NA) * 6.2831853; let d = vec3f(cos(a) * q, y, sin(a) * q); let L = select(floor_, skyLight(d), y > 0.0); let w = 4.0 * 3.14159265 / f32(NA * NE);
      c[0] += L * 0.282095 * w; c[1] += L * 0.488603 * d.y * w; c[2] += L * 0.488603 * d.z * w; c[3] += L * 0.488603 * d.x * w; c[4] += L * 1.092548 * d.x * d.y * w; c[5] += L * 1.092548 * d.y * d.z * w; c[6] += L * 0.315392 * (3.0 * d.y * d.y - 1.0) * w; c[7] += L * 1.092548 * d.x * d.z * w; c[8] += L * 0.546274 * (d.x * d.x - d.z * d.z) * w; } }
  // as much light in all as the hand-set sky colour gives, so that a scene keeps its exposure and only gains the sky's true colours and directions
  let up = c[0] * 0.282095 + c[1] * 0.488603 * 0.6667 + c[6] * 0.315392 * 2.0 * 0.25; let k = clamp(dot(g.sky.rgb, vec3f(0.3, 0.6, 0.1)) / max(dot(up, vec3f(0.3, 0.6, 0.1)), 0.02), 0.3, 3.0);
  var z = array<f32, 9>(1.0, 0.6667, 0.6667, 0.6667, 0.25, 0.25, 0.25, 0.25, 0.25); for (var i = 0; i < 9; i++) { sh[i] = vec4f(c[i] * z[i] * k, 0.0); }
}`;
export const ENVLOOK = /* wgsl */`
fn skyOn(n: vec3f) -> vec3f { if (g.camPos.w > 1.5) { return mix(g.ground.rgb, g.sky.rgb, n.y * 0.5 + 0.5); } let s = &env.sh; return max((*s)[0].rgb * 0.282095 + 0.488603 * ((*s)[1].rgb * n.y + (*s)[2].rgb * n.z + (*s)[3].rgb * n.x) + 1.092548 * ((*s)[4].rgb * n.x * n.y + (*s)[5].rgb * n.y * n.z + (*s)[7].rgb * n.x * n.z) + (*s)[6].rgb * 0.315392 * (3.0 * n.y * n.y - 1.0) + (*s)[8].rgb * 0.546274 * (n.x * n.x - n.z * n.z), vec3f(0.0)); }`;

// percentage-closer soft shadows: look for what stands in the way, take its distance, and blur by that much. The sun is drawn some five times too wide, for the eye.
export const PCSS = /* wgsl */`
fn softShadow(lp: vec3f, uv: vec2f, frag: vec2f) -> f32 {
  let per = g.misc.z / 0.17; let turn = fract(52.9829189 * fract(dot(frag, vec2f(0.06711056, 0.00583715)))) * 6.2832; let dim = vec2f(textureDimensions(shadowTex)); let z = lp.z - 0.0016;
  var zb = 0.0; var nb = 0.0; let look = 0.95 * per;
  for (var k = 0; k < 8; k++) { let r = f32(k) / 7.5 * look; let a = f32(k) * 2.39996 + turn; let d = textureLoad(shadowTex, vec2i(clamp(uv + vec2f(cos(a), sin(a)) * r, vec2f(0.0), vec2f(0.9995)) * dim), 0); if (d < z) { zb += d; nb += 1.0; } }
  if (nb < 0.5) { return 1.0; }                                                     // nothing in the way: done, in eight looks
  let gap = (z - zb / nb) * 219.0; let wide = clamp(gap * 0.055, 0.035, 0.95) * per; var s = 0.0; let n = select(select(10, 16, wide > 0.35 * per), 5, nb > 7.5 && wide < 0.5 * per);
  for (var k = 0; k < n; k++) { let r = sqrt((f32(k) + 0.5) / f32(n)) * wide; let a = f32(k) * 2.39996 + turn; s += textureSampleCompareLevel(shadowTex, shadowSmp, uv + vec2f(cos(a), sin(a)) * r, z); }
  return s / f32(n);
}`;
export const LAMPLOOK = /* wgsl */`
fn lampsOn(p: vec3f, n: vec3f, v: vec3f, alb: vec3f, rough: f32, f0: vec3f) -> vec3f {
  var c = vec3f(0.0); let m = i32(lamps.n.x);
  for (var k = 0; k < m; k++) { let d = lamps.at[k].xyz - p; let q = dot(d, d); let r = lamps.at[k].w; if (q > r * r) { continue; } let len = sqrt(q); let l = d / max(len, 0.001); let edge = 1.0 - (len / r) * (len / r); let fall = edge * edge / (0.35 + q * 0.42); let nl = clamp((dot(n, l) + 0.25) / 1.25, 0.0, 1.0);
    c += lamps.col[k].rgb * fall * (alb * nl + glint(n, v, l, max(rough, 0.2), f0) * 1.6); }
  return c;
}`;

const SCREEN = /* wgsl */`
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i32(i & 1u) * 4 - 1), f32(i32(i >> 1u) * 4 - 1), 0.0, 1.0); }
fn ign(p: vec2f) -> f32 { return fract(52.9829189 * fract(dot(floor(p), vec2f(0.06711056, 0.00583715)))); }`;
// half size. rgb: light that arrives from what is near; a: how open the place is
export const SSIL = (GSTRUCT) => GSTRUCT + /* wgsl */`
@group(0) @binding(0) var<uniform> g: G;
@group(1) @binding(0) var scene: texture_2d<f32>;
${SCREEN}
var<private> r0: vec3f; var<private> rx: vec3f; var<private> ry: vec3f; var<private> dim: vec2f;
fn at(px: vec2f) -> vec4f { return textureLoad(scene, vec2i(clamp(px, vec2f(0.0), dim - 1.0)), 0); }
fn dir(px: vec2f) -> vec3f { let u = (px + 0.5) / dim; return normalize(r0 + rx * (u.x * 2.0 - 1.0) + ry * (1.0 - u.y * 2.0)); }
fn sector(a: f32, n: f32) -> f32 { return clamp((a - n) / 3.14159265 + 0.5, 0.0, 1.0); }
@fragment fn fs(@builtin(position) q: vec4f) -> @location(0) vec4f {
  dim = vec2f(textureDimensions(scene)); { let c = g.invVP * vec4f(0.0, 0.0, 1.0, 1.0); let x = g.invVP * vec4f(1.0, 0.0, 1.0, 1.0); let y = g.invVP * vec4f(0.0, 1.0, 1.0, 1.0); r0 = c.xyz / c.w - g.camPos.xyz; rx = x.xyz / x.w - c.xyz / c.w; ry = y.xyz / y.w - c.xyz / c.w; }
  let px = floor(q.xy) * 2.0; let here = at(px); if (here.a > 140.0) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  let d0 = dir(px); let P = d0 * here.a; let V = -d0; let e = 2.0;
  let xa = at(px + vec2f(e, 0.0)).a; let xb = at(px - vec2f(e, 0.0)).a; let ya = at(px + vec2f(0.0, e)).a; let yb = at(px - vec2f(0.0, e)).a;
  let dx = select(P - dir(px - vec2f(e, 0.0)) * xb, dir(px + vec2f(e, 0.0)) * xa - P, abs(xa - here.a) < abs(xb - here.a)); let dy = select(P - dir(px - vec2f(0.0, e)) * yb, dir(px + vec2f(0.0, e)) * ya - P, abs(ya - here.a) < abs(yb - here.a));
  var N = normalize(cross(dy, dx)); if (dot(N, V) < 0.0) { N = -N; }
  let reach = clamp(1.7 / (here.a * g.atm.x), 6.0, dim.y * 0.16); let jit = ign(q.xy); let jit2 = ign(q.xy + 41.7); let X = normalize(rx); let Y = normalize(ry); let S = i32(select(1.0, 2.0, g.atm.z > 2.5)); let K = 5; let thick = 0.55;
  var open = 0.0; var gi = vec3f(0.0);
  for (var s = 0; s < S; s++) {
    let ph = (f32(s) + jit) / f32(S) * 3.14159265; let om = vec2f(cos(ph), sin(ph)); var T = X * om.x - Y * om.y; T = normalize(T - V * dot(T, V)); let axis = cross(T, V); let pn = N - axis * dot(N, axis); let ln = max(length(pn), 0.001); let na = sign(dot(pn, T)) * acos(clamp(dot(pn, V) / ln, -1.0, 1.0));
    var bits = 0u;
    for (var side = -1.0; side < 2.0; side += 2.0) { for (var k = 0; k < K; k++) {
      let f = (f32(k) + 0.25 + 0.75 * jit2) / f32(K); let sp = px + om * side * (f * f * reach + 1.5); if (any(sp < vec2f(0.0)) || any(sp >= dim)) { break; }
      let c = at(sp); let D = dir(sp) * c.a - P; let len = length(D); if (len > 3.4) { continue; } let u = D / max(len, 0.0001);
      let a = side * acos(clamp(dot(u, V), -1.0, 1.0)); let b = side * acos(clamp(dot(normalize(D - V * thick), V), -1.0, 1.0)); let lo = sector(min(a, b), na); let hi = sector(max(a, b), na);
      let start = u32(lo * 32.0); let cnt = u32(round((hi - lo) * 32.0)); if (cnt == 0u || start > 31u) { continue; } var m = 0xffffffffu; if (cnt < 32u) { m = (1u << cnt) - 1u; } m = m << start;
      let fresh = f32(countOneBits(m & ~bits)) / 32.0; bits |= m; gi += min(c.rgb, vec3f(2.0)) * fresh * clamp(dot(N, u) + 0.1, 0.0, 1.0);
    } }
    open += 1.0 - f32(countOneBits(bits)) / 32.0;
  }
  let far = smoothstep(80.0, 140.0, here.a); return vec4f(gi / f32(S) * (1.0 - far), mix(open / f32(S), 1.0, far));
}`;
// the noise of that is a pattern four pixels wide: average it away, but never across an edge
export const DENOISE = /* wgsl */`
@group(0) @binding(0) var ao: texture_2d<f32>;
@group(0) @binding(1) var scene: texture_2d<f32>;
${SCREEN}
@fragment fn fs(@builtin(position) q: vec4f) -> @location(0) vec4f {
  let d = vec2i(textureDimensions(ao)); let full = vec2i(textureDimensions(scene)); let p = vec2i(q.xy); let z = textureLoad(scene, min(p * 2, full - 1), 0).a; var s = vec4f(0.0); var w = 0.0;
  for (var y = -2; y <= 2; y++) { for (var x = -2; x <= 2; x++) { let t = clamp(p + vec2i(x, y), vec2i(0), d - 1); let zz = textureLoad(scene, min(t * 2, full - 1), 0).a; let k = exp(-abs(zz - z) / (0.06 + z * 0.012)) * select(1.0, 0.5, abs(x) == 2 || abs(y) == 2); s += textureLoad(ao, t, 0) * k; w += k; } }
  return s / w;
}`;
// the opaque picture, with that laid over it; the water and all that is see-through are drawn on top of this one
export const SETTLE = /* wgsl */`
@group(0) @binding(0) var scene: texture_2d<f32>;
@group(0) @binding(1) var ao: texture_2d<f32>;
${SCREEN}
@fragment fn fs(@builtin(position) q: vec4f) -> @location(0) vec4f {
  let c = textureLoad(scene, vec2i(q.xy), 0); let full = vec2f(textureDimensions(scene)); let d = vec2f(textureDimensions(ao)); let vp = q.xy * 0.5 - 0.25; let vi = floor(vp); let f = vp - vi; var A = vec4f(0.0); var ws = 0.0;
  for (var k = 0; k < 4; k++) { let o = vec2f(f32(k & 1), f32(k >> 1)); let t = clamp(vi + o, vec2f(0.0), d - 1.0); let z = textureLoad(scene, vec2i(min(t * 2.0, full - 1.0)), 0).a; let b = mix(1.0 - f.x, f.x, o.x) * mix(1.0 - f.y, f.y, o.y); let w = (b + 0.01) / (0.02 + abs(z - c.a) / max(c.a, 1.0)); A += textureLoad(ao, vec2i(t), 0) * w; ws += w; }
  A /= ws; let lum = dot(c.rgb, vec3f(0.3, 0.6, 0.1)); let shut = mix(1.0, pow(clamp(A.a * 1.12, 0.0, 1.0), 1.25), 0.85 - 0.45 * smoothstep(0.35, 1.2, lum));
  let alb = c.rgb / (lum + 0.30); return vec4f(c.rgb * shut + A.rgb * alb * 0.75, c.a);
}`;

// ------------------------------------------------------------------ bloom: thirteen taps on the way down, nine on the way up (after Jimenez, 2014)
export const BLOOM = /* wgsl */`
struct B { px: vec2f, k: f32, first: f32 };
@group(0) @binding(0) var<uniform> b: B;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var smp: sampler;
${SCREEN}
fn s(uv: vec2f, x: f32, y: f32) -> vec3f { return min(textureSampleLevel(src, smp, uv + vec2f(x, y) * b.px, 0.0).rgb, vec3f(12.0)); }
@fragment fn down(@builtin(position) q: vec4f) -> @location(0) vec4f {
  let uv = q.xy * 2.0 * b.px; let c = s(uv, -1.0, -1.0) + s(uv, 1.0, -1.0) + s(uv, -1.0, 1.0) + s(uv, 1.0, 1.0); let e = s(uv, -2.0, 0.0) + s(uv, 2.0, 0.0) + s(uv, 0.0, -2.0) + s(uv, 0.0, 2.0); let f = s(uv, -2.0, -2.0) + s(uv, 2.0, -2.0) + s(uv, -2.0, 2.0) + s(uv, 2.0, 2.0);
  var o = c * 0.125 + s(uv, 0.0, 0.0) * 0.125 + e * 0.0625 + f * 0.03125; if (b.first > 0.5) { let l = max(o.r, max(o.g, o.b)); o *= smoothstep(0.86, 1.55, l); } return vec4f(o, 1.0);
}
@fragment fn up(@builtin(position) q: vec4f) -> @location(0) vec4f {
  let uv = q.xy * 0.5 * b.px; let c = s(uv, 0.0, 0.0) * 4.0 + (s(uv, -1.0, 0.0) + s(uv, 1.0, 0.0) + s(uv, 0.0, -1.0) + s(uv, 0.0, 1.0)) * 2.0 + s(uv, -1.0, -1.0) + s(uv, 1.0, -1.0) + s(uv, -1.0, 1.0) + s(uv, 1.0, 1.0); return vec4f(c / 16.0 * b.k, 1.0);
}`;
// AgX (T. Sobotka), by B. Wrensch's polynomial fit: very bright colours go toward white instead of turning garish
export const AGX = /* wgsl */`
fn agx(c0: vec3f) -> vec3f {
  let c = mat3x3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104) * max(c0, vec3f(1e-6));
  let x = clamp((log2(c) + 12.47393) / 16.5, vec3f(0.0), vec3f(1.0)); let x2 = x * x; let x4 = x2 * x2; let y = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  return clamp(mat3x3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116) * y, vec3f(0.0), vec3f(1.0));
}`;
