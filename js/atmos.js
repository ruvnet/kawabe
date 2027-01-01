// Air, weather and worn ground: the WGSL for the sky's light (through Rayleigh air, haze and ozone, with the light that bounces more than once, kept in a small table),
// for clouds and mist (marched through a block of noise at a quarter of the size), and for erosion (gullies that run down whatever slope there is).
// gfx.js binds it; `eroded` is the same erosion in JavaScript, for the mountains themselves (geo.js).
export const LUT_W = 128, LUT_H = 64;

// how a direction finds its place in the sky's table: more of it is given to the horizon, where the colour changes fastest
export const SKYLOOK = /* wgsl */`
fn skyUV(d: vec3f) -> vec2f { let e = asin(clamp(d.y, -1.0, 1.0)) / 1.5707963; return vec2f(atan2(d.z, d.x) / 6.2831853 + 0.5, 0.5 + 0.5 * sign(e) * sqrt(abs(e))); }
fn skyLight(d: vec3f) -> vec3f { let uv = skyUV(d); let c = textureSampleLevel(skyLut, linSmp, vec2f(clamp(uv.x, 0.004, 0.996), clamp(uv.y, 0.01, 0.99)), 0.0).rgb; return mix(c, dot(c, vec3f(0.3, 0.5, 0.2)) * vec3f(1.10, 1.16, 1.24), min(g.drift.w * 1.7, 0.92)); }`;

export const SKYLUT = (GSTRUCT) => GSTRUCT + /* wgsl */`
@group(0) @binding(0) var<uniform> g: G;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i32(i & 1u) * 4 - 1), f32(i32(i >> 1u) * 4 - 1), 0.0, 1.0); }
const RE = 6360.0; const RA = 6430.0;                                                            // kilometres
const BR = vec3f(0.0058, 0.0135, 0.0331); const BO = vec3f(0.00065, 0.00188, 0.000085);          // what air and ozone take from each colour, per kilometre
fn dens(h: f32) -> vec3f { return vec3f(exp(-h / 8.0), exp(-h / 1.2), max(0.0, 1.0 - abs(h - 25.0) / 15.0)); }
fn toTop(p: vec3f, d: vec3f) -> f32 { let b = dot(p, d); return -b + sqrt(max(b * b - dot(p, p) + RA * RA, 0.0)); }
fn blocked(p: vec3f, d: vec3f) -> f32 { let b = dot(p, d); let c = length(p + d * max(-b, 0.0)); return select(1.0, smoothstep(RE - 9.0, RE + 6.0, c), b < 0.0); }   // the earth's own shadow, with a soft edge
fn depthAlong(p: vec3f, d: vec3f) -> vec3f { let L = toTop(p, d) / 8.0; var s = vec3f(0.0); for (var i = 0; i < 8; i++) { s += dens(length(p + d * (f32(i) + 0.5) * L) - RE) * L; } return s; }
// Light that has bounced twice or more, gathered over every direction at once (after Hillaire 2020; worked out beforehand by tools/sky/air.py). Rows: 0, 2.4, 9.8 and 22 km up.
// Columns: the sine of the sun's height, v|v| for v from -0.5 to 1. In thousandths. Without it a low sun leaves the sky a dirty yellow, and no violet follows it down
var<private> BOUNCED: array<vec3f, 64> = array<vec3f, 64>(vec3f(7.51e-07, 4.4e-08, 4.16e-10), vec3f(0.00087, 0.000264, 0.00015), vec3f(0.0502, 0.0232, 0.0327), vec3f(0.611, 0.344, 0.433), vec3f(1.7, 1.1, 1.18), vec3f(2.24, 1.51, 1.54), vec3f(2.89, 2.02, 1.97), vec3f(4.68, 3.85, 3.63), vec3f(7.44, 7.17, 7.35), vec3f(11, 11.6, 13), vec3f(15.2, 16.7, 19.6), vec3f(20.2, 22.5, 26.9), vec3f(26, 29.1, 34.9), vec3f(32.6, 36.4, 43.7), vec3f(40.1, 44.5, 53.4), vec3f(48.3, 53.5, 63.8), vec3f(3.82e-06, 2.64e-07, 6.82e-09), vec3f(0.00182, 0.000518, 0.000348), vec3f(0.0691, 0.0312, 0.0481), vec3f(0.767, 0.436, 0.61), vec3f(2.25, 1.45, 1.68), vec3f(2.96, 2.02, 2.21), vec3f(3.72, 2.71, 2.85), vec3f(5.75, 5.06, 5.41), vec3f(8.64, 9, 10.9), vec3f(12.1, 13.8, 18.2), vec3f(16.2, 19, 26), vec3f(20.9, 24.6, 33.7), vec3f(26.2, 30.7, 41.6), vec3f(32.4, 37.4, 49.8), vec3f(39.3, 44.9, 58.5), vec3f(46.9, 53, 67.9), vec3f(6.49e-05, 5.44e-06, 1.38e-07), vec3f(0.00477, 0.0013, 0.00158), vec3f(0.104, 0.0478, 0.089), vec3f(1.17, 0.662, 1.02), vec3f(2.78, 2.16, 3), vec3f(3.39, 2.85, 4.02), vec3f(4.02, 3.6, 5.19), vec3f(5.79, 5.93, 9.1), vec3f(8.36, 9.59, 15.3), vec3f(11.5, 13.8, 22.1), vec3f(15.1, 18.3, 28.4), vec3f(19.4, 23.1, 34.5), vec3f(24.3, 28.3, 40.5), vec3f(29.9, 34.1, 46.7), vec3f(36.2, 40.5, 53.3), vec3f(43.2, 47.4, 60.3), vec3f(0.000121, 3.86e-05, 7.27e-05), vec3f(0.00758, 0.00278, 0.00666), vec3f(0.133, 0.0664, 0.162), vec3f(1.27, 0.841, 1.78), vec3f(2.5, 2.1, 4.47), vec3f(2.96, 2.64, 5.51), vec3f(3.44, 3.22, 6.56), vec3f(4.88, 5, 9.65), vec3f(7.12, 7.81, 14.1), vec3f(9.92, 11.2, 18.8), vec3f(13.2, 14.8, 23.4), vec3f(17.2, 18.8, 27.9), vec3f(21.7, 23.3, 32.5), vec3f(26.8, 28.2, 37.3), vec3f(32.7, 33.7, 42.5), vec3f(39.1, 39.7, 48.1));
fn bounced(h: f32, s: f32) -> vec3f {
  let x = clamp((sign(s) * sqrt(abs(s)) + 0.5) * 10.0, 0.0, 14.999); let y = clamp(sqrt(h / 22.0) * 3.0, 0.0, 2.999); let i = i32(x); let j = i32(y); let f = fract(x); let k = j * 16 + i;
  return mix(mix(BOUNCED[k], BOUNCED[k + 1], f), mix(BOUNCED[k + 16], BOUNCED[k + 17], f), fract(y)) * 0.001;
}
fn sunlit(d: vec3f, l: vec3f, haze: f32) -> vec3f {      // the air along one line of sight, lit by the sun (it may stand below the horizon)
  let p0 = vec3f(0.0, RE + 0.35, 0.0); let L = toTop(p0, d); let mu = dot(d, l); let G = 0.78;
  let phR = 0.0597 * (1.0 + mu * mu); let phM = 0.1194 * (1.0 - G * G) * (1.0 + mu * mu) / ((2.0 + G * G) * pow(1.0 + G * G - 2.0 * G * mu, 1.5));
  var od = vec3f(0.0); var c = vec3f(0.0); var t0 = 0.0;
  for (var i = 1; i <= 20; i++) {
    let t1 = L * pow(f32(i) / 20.0, 2.2); let dt = t1 - t0; let p = p0 + d * (t0 + dt * 0.5); t0 = t1; let far = length(p); let r = dens(far - RE) * dt; od += r * 0.5;
    let s = depthAlong(p, l); let A = exp(-(BR * od.x + vec3f(haze * 1.1) * od.y + BO * od.z)); let S = exp(-(BR * s.x + vec3f(haze * 1.1) * s.y + BO * s.z)) * blocked(p, l);
    let R = BR * r.x; let M = vec3f(haze * r.y); c += A * (S * (R * phR + M * phM) + bounced(far - RE, dot(p, l) / far) * (R + M)); od += r * 0.5;
  }
  return c;
}
@fragment fn fs(@builtin(position) q: vec4f) -> @location(0) vec4f {
  let uv = q.xy / vec2f(${LUT_W}.0, ${LUT_H}.0); let az = (uv.x - 0.5) * 6.2831853; let ev = uv.y * 2.0 - 1.0; let el = max(sign(ev) * ev * ev * 1.5707963, 0.004);
  let d = vec3f(cos(el) * cos(az), sin(el), cos(el) * sin(az)); let night = g.sunDir.w; let haze = 0.0045 + 0.010 * g.atm.w; var c = vec3f(0.0);
  if (g.glow.w > 0.0) {
    let ls = normalize(g.sunT.xyz); var e = sunlit(d, ls, haze) * g.glow.w; let lum = dot(e, vec3f(0.25, 0.60, 0.15));
    e = mix(e, lum * vec3f(1.16, 0.90, 1.08), 0.62 * smoothstep(0.35, -0.75, dot(d.xz, normalize(ls.xz + vec2f(1e-4)))) * smoothstep(0.07, -0.02, ls.y));      // the side away from a sun that has gone is a soft rose, not a red: ground and sea throw back a paler light than this small model knows of
        // as an eye would take it: partly each colour by itself, which bleaches, and more by the light as a whole, which keeps the hue of a bright sky
    c = min(mix(vec3f(1.0) - exp(-e * 1.15), e / max(lum, 1e-5) * (1.0 - exp(-lum * 1.15)) * 0.94, 0.66), vec3f(1.15));
  }
  let moonlit = smoothstep(0.42, 1.0, night);
  if (moonlit > 0.0) { let e = sunlit(d, normalize(g.sunDir.xyz), haze) * 24.0; c = vec3f(1.0) - (vec3f(1.0) - min(c, vec3f(1.0))) * (vec3f(1.0) - (vec3f(1.0) - exp(-e * 1.15)) * moonlit); }
  let up = smoothstep(0.0, 0.6, d.y); let moon = max(dot(d, normalize(g.sunDir.xyz)), 0.0);
  c = max(c, mix(vec3f(0.045, 0.070, 0.135), vec3f(0.012, 0.022, 0.066), up) * night + vec3f(0.10, 0.13, 0.20) * pow(moon, 18.0) * night * 0.5);
  return vec4f(c, 1.0);
}`;

// Clouds. high: a deck far up, over the whole sky (its shadow is cloud() in gfx.js, the same field). low: banks that lie round the valley's rim, and mist along the river.
// Fog that lies on the land follows the ground about the wayfarer (the heights of the near window, js/roam.js), and out in the mountains a sea of clouds fills the valleys below the summits.
export const VOLUME = (GSTRUCT, N, WATER_Y) => GSTRUCT + /* wgsl */`
@group(0) @binding(0) var<uniform> g: G;
@group(1) @binding(0) var scene: texture_2d<f32>;
@group(1) @binding(1) var linSmp: sampler;
@group(1) @binding(2) var noise: texture_3d<f32>;
@group(1) @binding(3) var repSmp: sampler;
@group(1) @binding(4) var skyLut: texture_2d<f32>;
@group(1) @binding(5) var shadowTex: texture_depth_2d;
@group(1) @binding(6) var shadowSmp: sampler_comparison;
@group(1) @binding(7) var<uniform> lamps: Lamps;
@group(1) @binding(8) var ground: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i32(i & 1u) * 4 - 1), f32(i32(i >> 1u) * 4 - 1), 0.0, 1.0); }
${SKYLOOK}
fn hash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn vn(p: vec2f) -> f32 { let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2f(1, 0)), u.x), mix(hash(i + vec2f(0, 1)), hash(i + vec2f(1, 1)), u.x), u.y); }
fn puff(p: vec3f) -> vec2f { return textureSampleLevel(noise, repSmp, p, 0.0).rg; }
const LOW0 = 7.0; const LOW1 = 30.0; const HI0 = 150.0; const HI1 = 235.0; const SEA0 = 15.0; const SEA1 = 32.0;
// the height of the ground under a point: from the near window where it reaches (three quarters of a metre to a square), and elsewhere the level of the low ground about the wayfarer (g.land.z)
fn floorAt(p: vec2f) -> f32 {
  let uv = (p - g.land.xy) / 0.75; let n = vec2f(textureDimensions(ground)); if (any(uv < vec2f(0.0)) || any(uv >= n - 1.0)) { return g.land.z; }
  let i = vec2i(uv); let f = fract(uv);
  return mix(mix(textureLoad(ground, i, 0).r, textureLoad(ground, i + vec2i(1, 0), 0).r, f.x), mix(textureLoad(ground, i + vec2i(0, 1), 0).r, textureLoad(ground, i + vec2i(1, 1), 0).r, f.x), f.y);
}
// fog that lies on the land: a few metres deep, thickest in the low places, torn into patches that drift, and thinned about the wayfarer so that he is never lost in it
fn lying(p: vec3f, amt: f32) -> f32 {
  let y = max(floorAt(p.xz), ${WATER_Y.toFixed(2)}); let h = p.y - y; if (h > 6.5 || h < -1.0) { return 0.0; }
  let w = vec3f(g.misc.x * 0.9, g.misc.x * 0.1, g.misc.x * 0.4);
  let n = puff((p + w) * vec3f(0.029, 0.060, 0.029)); let m = puff((p + w * 2.3) * vec3f(0.093, 0.13, 0.093)).g;
  let patchy = smoothstep(0.81 - 0.19 * amt, 0.97 - 0.17 * amt, n.r * 0.86 + m * 0.34); if (patchy <= 0.0) { return 0.0; }
  let low = 1.0 - 0.75 * smoothstep(1.5, 10.0, y - g.land.z);
  return patchy * exp(-max(h, 0.0) * 0.48) * low * (0.12 + 0.88 * smoothstep(4.0, 17.0, distance(p.xz, g.hero.xz)));
}
// the sea of clouds: billows of uneven height, level underneath, gathered in the mountain country
fn sea(p: vec3f) -> f32 {
  let y = (p.y - SEA0) / (SEA1 - SEA0); if (y <= 0.0 || y >= 1.0) { return 0.0; }
  let w = vec3f(g.misc.x * 0.7, 0.0, g.misc.x * 0.3); let n = puff((p + w) * vec3f(0.0105, 0.021, 0.0105)); let m = puff((p + w * 1.6) * 0.039);
  let cover = smoothstep(0.42, 0.74, n.r * 0.78 + m.g * 0.34); if (cover <= 0.0) { return 0.0; }
  let top = 0.40 + 0.60 * clamp(n.r * 0.7 + m.r * 0.55 - 0.15, 0.0, 1.0);
  return cover * smoothstep(0.0, 0.18, y) * (1.0 - smoothstep(top - 0.22, top, y)) * smoothstep(12.0, 40.0, distance(p.xz, g.hero.xz)) * g.land.w;
}
fn bank(p: vec3f) -> f32 {
  let r = length(p.xz - vec2f(${(N / 2).toFixed(1)})); let edge = smoothstep(${(N * 0.62).toFixed(1)}, ${(N * 0.95).toFixed(1)}, r + (vn(p.xz * 0.03) - 0.5) * 26.0); if (edge <= 0.0) { return 0.0; }
  let y = (p.y - LOW0) / (LOW1 - LOW0); let shape = smoothstep(0.0, 0.18, y) * (1.0 - smoothstep(0.30, 1.0, y)); let w = vec3f(g.misc.x * 0.55, 0.0, g.misc.x * 0.22);
  let n = puff((p + w) * vec3f(0.016, 0.030, 0.016)); let m = puff((p + w * 1.8) * 0.052).g;
  return clamp(n.r * 0.92 + m * 0.28 - (1.02 - 0.42 * g.atm.w) + shape * 0.34, 0.0, 1.0) * shape * edge * 1.5;
}
fn mist(p: vec3f) -> f32 { let y = max(p.y + 0.4, 0.0); if (y > 6.0) { return 0.0; } let n = puff(vec3f(p.x + g.misc.x * 0.35, p.y * 1.5, p.z + g.misc.x * 0.16) * 0.030); return exp(-y * 0.85) * smoothstep(0.30, 0.85, n.r * 0.75 + n.g * 0.4) * g.atm.w; }
fn heap(p: vec3f) -> f32 {      // the body of a cloud in the deck, without its torn edge: enough for the shadow one throws on itself
  let y = (p.y - HI0) / (HI1 - HI0); let n = puff((p + vec3f(g.misc.x * 1.4, 0.0, g.misc.x * 0.5)) * 0.0085);
  let q = p.xz + (n - vec2f(0.54)) * 70.0;      // the cloud's outline wanders as it rises, so that its flanks are not straight walls
  let cover = smoothstep(0.64 - 0.26 * g.atm.y, 0.84 - 0.24 * g.atm.y, vn(q * 0.0125 + vec2f(g.misc.x * 0.014, g.misc.x * 0.0054)) * 0.70 + vn(q * 0.041 + 9.0) * 0.38);
  if (cover <= 0.01) { return 0.0; } let shape = smoothstep(0.0, 0.07, y) * (1.0 - smoothstep(0.22 + 0.55 * cover, 1.0, y));
  return clamp(cover * shape * 1.45 - (1.0 - n.r) * 0.70 - (1.0 - n.g) * 0.12, 0.0, 1.0);
}
fn deck(p: vec3f) -> f32 {
  let d = heap(p); if (d <= 0.0) { return 0.0; }
  let fine = puff((p + vec3f(g.misc.x * 2.1, g.misc.x * 0.3, g.misc.x * 0.8)) * 0.034);
  return clamp(d * 1.25 - (1.0 - fine.g) * 0.42 * (1.0 - d) - (1.0 - fine.r) * 0.10, 0.0, 1.0);
}
fn hg(mu: f32, k: f32) -> f32 { return (1.0 - k * k) / pow(1.0 + k * k - 2.0 * k * mu, 1.5) * 0.0796; }
@fragment fn fs(@builtin(position) q: vec4f) -> @location(0) vec4f {
  if (g.cold.z > 0.5) { return vec4f(0.0, 0.0, 0.0, 1.0); }      // (under water there is no air to march through)
  let dim = vec2f(textureDimensions(scene)); let px = floor(q.xy) * 4.0 + 1.5; let dist = textureLoad(scene, vec2i(min(px, dim - 1.0)), 0).a; let nd = vec2f(px.x / dim.x * 2.0 - 1.0, 1.0 - px.y / dim.y * 2.0);
  let far = g.invVP * vec4f(nd, 1.0, 1.0); let ro = g.camPos.xyz; let rd = normalize(far.xyz / far.w - ro); let l = normalize(g.sunDir.xyz); let mu = dot(rd, l);
  let jit = fract(52.9829189 * fract(dot(floor(q.xy), vec2f(0.06711056, 0.00583715))) + fract(g.misc.x * 7.0));
  let ph = mix(hg(mu, 0.58), hg(mu, -0.18), 0.42) * 9.0 * (1.0 - 0.42 * g.misc.y * (1.0 - g.sunDir.w)); let sunC = g.sunCol.rgb * (0.55 + ph); let amb = mix(skyLight(vec3f(0.0, 1.0, 0.0)), g.sky.rgb, 0.5) + skyLight(normalize(vec3f(rd.x, 0.12, rd.z))) * 0.35;
  var T = 1.0; var L = vec3f(0.0); let flash = 1.0;
  // fog lying on the land (steps lie close together near the eye and farther apart farther off)
  let outside = g.camPos.w <= 1.5;
  if (outside) { let amt = clamp(g.atm.w, 0.0, 1.0); let t1 = min(dist, 150.0); let n = select(13, 20, g.atm.z > 2.5);
    for (var i = 0; i < n; i++) { let u = (f32(i) + 0.2 + 0.6 * jit) / f32(n); let p = ro + rd * (t1 * u * sqrt(u)); let s = lying(p, amt) * (0.17 + 0.20 * amt); if (s < 0.0008) { continue; }
      let dt = t1 * 1.5 * sqrt(u) / f32(n); let shade = exp(-lying(p + vec3f(l.x, max(l.y, 0.5), l.z) * 2.2, amt) * 1.4); let e = exp(-s * dt);
      let c = sunC * shade * 0.46 + amb * (0.78 + 0.22 * shade); L += T * (1.0 - e) * c; T *= e; if (T < 0.06) { break; } } }
  // near: mist on the water and in the hollows, then the banks along the rim
  { let t1 = min(dist, 330.0); var a = 0.0; var b = t1; let hi = select(LOW1, 6.0, false);
    if (abs(rd.y) > 1e-4) { let u = (-0.6 - ro.y) / rd.y; let v = (hi - ro.y) / rd.y; a = max(min(u, v), 0.0); b = min(max(u, v), t1); }
    if (b > a) { let n = 18; let dt = (b - a) / f32(n);
      for (var i = 0; i < n; i++) { let p = ro + rd * (a + (f32(i) + 0.2 + 0.6 * jit) * dt); let mi = mist(p) * 0.085; let ba = bank(p) * 0.11; let s = mi + ba; if (s < 0.0008) { continue; }
        let shade = exp(-bank(p + l * 3.5) * 1.5 - bank(p + l * 9.0) * 1.7); let e = exp(-s * dt); let c = sunC * mix(shade, 0.75, mi / s) * 0.72 + amb * (0.62 + 0.3 * clamp((p.y - LOW0) / 14.0, 0.0, 1.0)); L += T * (1.0 - e) * c; T *= e; if (T < 0.03) { break; } } } }
  // the sea of clouds, far below the summits
  if (outside && g.land.w > 0.02) { var a = 0.0; var b = min(dist, 520.0);
    if (abs(rd.y) > 1e-4) { let u = (SEA0 - ro.y) / rd.y; let v = (SEA1 - ro.y) / rd.y; a = max(min(u, v), 0.0); b = min(max(u, v), b); } else if (ro.y < SEA0 || ro.y > SEA1) { b = 0.0; }
    if (b > a) { let n = select(16, 24, g.atm.z > 2.5); let dt = (b - a) / f32(n);
      for (var i = 0; i < n; i++) { let t = a + (f32(i) + 0.2 + 0.6 * jit) * dt; let p = ro + rd * t; let s = sea(p) * 0.19; if (s < 0.001) { continue; }
        let shade = exp(-sea(p + l * 3.0) * 1.7 - sea(p + l * 8.0) * 1.2); let e = exp(-s * dt); let h = clamp((p.y - SEA0) / (SEA1 - SEA0), 0.0, 1.0);
        let c = mix(sunC * shade * (0.40 + 0.55 * h) + amb * (0.48 + 0.66 * h), g.fog.rgb, smoothstep(150.0, 520.0, t) * 0.55); L += T * (1.0 - e) * c; T *= e; if (T < 0.04) { break; } } } }
  // shafts of sun: the air near the eye is lit only where the sun gets through to it (the shadow map says where)
  { let t1 = min(dist, 95.0); let n = 16; let dt = t1 / f32(n); let den = (0.0010 + 0.0045 * g.atm.w) * (1.0 - 0.7 * g.sunDir.w); /* (the fog itself lies in banks now: less of it is spread evenly) */ let pf = (mix(hg(mu, 0.55), 0.0796, 0.35)) * 12.566; var sum = 0.0;
    for (var i = 0; i < n; i++) { let p = ro + rd * (f32(i) + jit) * dt; let q = g.lightVP * vec4f(p, 1.0); let uv = q.xy * vec2f(0.5, -0.5) + 0.5; var s = 1.0; if (all(uv > vec2f(0.0)) && all(uv < vec2f(1.0)) && q.z < 1.0) { s = textureSampleCompareLevel(shadowTex, shadowSmp, uv, q.z - 0.001); } sum += s * exp(-max(p.y, 0.0) * 0.10); }
    let w = sum * dt * den * pf; L += g.sunCol.rgb * w; T *= exp(-w * 0.35); }
  // the glow round each lantern: light on its way through damp air, gathered along the line of sight (it has a closed form)
  { let m = i32(lamps.n.x); for (var k = 0; k < m; k++) { let c = ro - lamps.at[k].xyz; let b = dot(rd, c); let h = sqrt(max(dot(c, c) - b * b, 0.02)); let r = lamps.at[k].w; if (h > r) { continue; } let l0 = (atan((dist + b) / h) - atan(b / h)) / h; let e = 1.0 - h / r; L += lamps.col[k].rgb * l0 * e * e * (0.010 + 0.030 * g.atm.w) * select(1.0, lamps.col[k].w, lamps.col[k].w > 0.0); } }
  if (dist > 1500.0 && rd.y > 0.02 && T > 0.03) {                                                  // the deck, only where there is sky to see
    let a = (HI0 - ro.y) / rd.y; let b = min((HI1 - ro.y) / rd.y, a + 520.0); let n = select(26, 34, g.atm.z > 2.5); let dt = (b - a) / f32(n); let fade = exp(-a * 0.00095); var Td = 1.0; var Ld = vec3f(0.0); let deep = g.atm.z > 2.5;
    // The deck stands high: the sun it sees is its own (g.glow), redder and later than the land's, and when that sun is down its light comes from a little below and catches the undersides.
    // Light that goes on through a cloud from drop to drop is reckoned as three generations, each weaker, less turned aside and reaching deeper than the one before (after Wrenninge)
    let byDay = g.sunDir.w < 0.5; let hl = select(l, normalize(vec3f(g.sunT.x, max(g.sunT.y, -0.10), g.sunT.z)), byDay); let hm = dot(rd, hl); let paler = 0.55 * smoothstep(0.2, -0.8, hm) * smoothstep(0.07, -0.02, g.sunT.y); let highSun = select(g.sunCol.rgb, mix(g.glow.rgb, dot(g.glow.rgb, vec3f(0.35, 0.50, 0.15)) * vec3f(1.20, 0.92, 1.04), paler), byDay);
    let phs = vec3f(mix(hg(hm, 0.72), hg(hm, -0.2), 0.35) * 9.0 + 0.25, (mix(hg(hm, 0.42), hg(hm, -0.1), 0.35) * 9.0 + 0.25) * 0.50, 0.30);
    let highAmb = mix(skyLight(vec3f(0.0, 1.0, 0.0)), g.sky.rgb, 0.35) + skyLight(normalize(vec3f(rd.x, 0.14, rd.z))) * 0.30;
    for (var i = 0; i < n; i++) { let p = ro + rd * (a + (f32(i) + jit) * dt); let s = deck(p) * 0.12 * (1.0 - 0.45 * g.sunDir.w); if (s < 0.0005) { continue; }
      var od = heap(p + hl * 8.0) * 10.0 + heap(p + hl * 24.0) * 19.0; if (deep) { od += heap(p + hl * 58.0) * 38.0; }
      let beer = phs.x * exp(-od * 0.11) + phs.y * exp(-od * 0.042) + phs.z * exp(-od * 0.013); let powder = 1.0 - exp(-s * 26.0); let e = exp(-s * dt); let h = clamp((p.y - HI0) / (HI1 - HI0), 0.0, 1.0);
      let c = (highSun * beer * mix(powder, 1.0, 0.55) + highAmb * (0.40 + 0.70 * h)) * (1.0 - 0.72 * g.sunDir.w); Ld += Td * (1.0 - e) * c; Td *= e; if (Td < 0.03) { break; } }
    Td = mix(1.0, Td, fade); L += T * Ld * fade; T *= Td; }
  { let lum = dot(L, vec3f(0.30, 0.55, 0.15)); L = mix(L / (1.0 + L * 0.62), L / (1.0 + lum * 1.02), 0.78); }      // (taken down by the light as a whole more than colour by colour: a fire-red bank stays red)
  return vec4f(L * flash, T);
}`;

// Erosion: from the height of the ground, once, a map of what the rain would have done to it. rg how the slope is turned, b hollows dark and ridges light, a rock laid bare.
export const ERODE_SIZE = 1024;
export const ERODE = (n) => /* wgsl */`
@group(0) @binding(0) var heights: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i32(i & 1u) * 4 - 1), f32(i32(i >> 1u) * 4 - 1), 0.0, 1.0); }
fn h2(p: vec2f) -> vec2f { let q = vec2f(dot(p, vec2f(127.1, 311.7)), dot(p, vec2f(269.5, 183.3))); return fract(sin(q) * 43758.5453); }
fn H(p: vec2f) -> f32 { let i = floor(p); let f = p - i; let a = vec2i(i); let m = vec2i(${n - 1}); let r = textureLoad(heights, clamp(a, vec2i(0), m), 0).r; let s = textureLoad(heights, clamp(a + vec2i(1, 0), vec2i(0), m), 0).r; let t = textureLoad(heights, clamp(a + vec2i(0, 1), vec2i(0), m), 0).r; let u = textureLoad(heights, clamp(a + vec2i(1, 1), vec2i(0), m), 0).r; let k = f * f * (3.0 - 2.0 * f); return mix(mix(r, s, k.x), mix(t, u, k.x), k.y); }
// stripes that run along the slope: x their height, yz their own slope
fn gully(p: vec2f, across: vec2f) -> vec3f {
  let i = floor(p); let f = p - i; var v = vec3f(0.0); var w = 0.0;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let c = vec2f(f32(x), f32(y)); let d = f - c - 0.15 - 0.7 * h2(i + c); let k = exp(-dot(d, d) * 2.4); let a = dot(d, across) * 6.2831853; v += vec3f(cos(a), -sin(a) * across * 6.2831853) * k; w += k; } }
  return v / w;
}
@fragment fn fs(@builtin(position) q: vec4f) -> @location(0) vec4f {
  let size = ${((n - 1) * 0.75).toFixed(1)}; let m = q.xy / ${ERODE_SIZE}.0 * size; let P = m / 0.75; let e = 1.3;                                // metres from the map's corner, and the same in cells
  let g0 = vec2f(H(P + vec2f(e, 0.0)) - H(P - vec2f(e, 0.0)), H(P + vec2f(0.0, e)) - H(P - vec2f(0.0, e))) / (2.0 * e * 0.75);
  let slope = length(g0); let strong = smoothstep(0.10, 0.75, slope); var gr = g0; var sum = 0.0; var d = vec2f(0.0); var amp = 0.42; var fr = 0.32; var tot = 0.0;
  for (var o = 0; o < 4; o++) { let along = gr / max(length(gr), 0.05); let ac = vec2f(-along.y, along.x) * min(length(gr) * 2.2, 1.0); let v = gully(m * fr + f32(o) * 17.3, ac); sum += v.x * amp; tot += amp; let dv = v.yz * amp * fr; d += dv; gr += dv * 0.55; amp *= 0.52; fr *= 2.05; }
  d *= strong * 0.62; let hollow = sum / tot;
  return vec4f(clamp(d * 0.35 + 0.5, vec2f(0.0), vec2f(1.0)), clamp(0.5 + hollow * 0.5 * strong, 0.0, 1.0), smoothstep(0.45, 1.05, slope + hollow * 0.22));
}`;

// The same, for the mountains' own shape. base(x, z) is the ground before the rain; returns how much is to be added there.
const h1 = (x, y, a, b) => { const s = Math.sin(x * a + y * b) * 43758.5453; return s - Math.floor(s); };
export function eroded(base, x, z, reach) {
  const e = 2.5, y = base(x, z); let gx = (base(x + e, z) - y) / e, gz = (base(x, z + e) - y) / e; const slope = Math.hypot(gx, gz), strong = Math.min(1, Math.max(0, (slope - 0.12) / 0.6));
  if (strong <= 0) return 0;
  let sum = 0, amp = 1, fr = 0.040;
  for (let o = 0; o < 3; o++) {
    const L = Math.hypot(gx, gz) || 1, k = Math.min(L * 1.6, 1) / L, ax = -gz * k, az = gx * k, px = x * fr + o * 17.3, pz = z * fr + o * 17.3, ix = Math.floor(px), iz = Math.floor(pz); let v = 0, dx = 0, dz = 0, w = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = ix + i, cz = iz + j, ex = px - cx - 0.15 - 0.7 * h1(cx, cz, 127.1, 311.7), ez = pz - cz - 0.15 - 0.7 * h1(cx, cz, 269.5, 183.3), q = Math.exp(-(ex * ex + ez * ez) * 2.4), a = (ex * ax + ez * az) * 6.2831853, s = -Math.sin(a) * 6.2831853 * q; v += Math.cos(a) * q; dx += s * ax; dz += s * az; w += q; }
    sum += v / w * amp; gx += dx / w * amp * fr * reach * 0.5; gz += dz / w * amp * fr * reach * 0.5; amp *= 0.5; fr *= 2.1;
  }
  return (sum - 0.35) * reach * strong;
}
