// Raw WebGPU renderer.
// Passes: shadow map -> scene (4x MSAA, HDR) with lit meshes, instanced grass, water, blended
//         -> clouds and mist, marched at a quarter of the size (js/atmos.js) -> motion blur, clouds laid over the scene
//         -> bright downsample -> blur H/V -> final composite (tilt-shift blur, bloom, colour grade).
// The scene's alpha is not coverage: it carries how far away each pixel is, in metres, for the passes that follow.
// Quality (g.atm.z). 3: a true mirror picture for the water, twice the rays for near light, more in the air. 2: everything else: simulated waves and ripples, traced
// refraction and reflection, light between near surfaces, shadows of true softness, clouds, mist and shafts of sun, motion blur, particles.
// 1: the scene alone, with its scanned surfaces. 0: plain colours, as on a slow device.
// Frame, at 2 and up: [compute: waves, ripples, sky light, particles] -> sky table -> shadows -> (mirror) -> opaque scene, 4x MSAA -> near light, half size -> settled:
// that laid on, then water, falls, glows and particles -> clouds, mist, shafts, quarter size -> motion blur -> bloom chain -> grade.
import { VERT, N, WATER_Y } from './geo.js';
import { ACT } from './actions.js';
import { SKYLOOK, SKYLUT, VOLUME, ERODE, ERODE_SIZE, LUT_W, LUT_H } from './atmos.js';
import { blankSurfaces, cloudNoise } from './surfaces.js';
import { createProps } from './models3d.js';
import { createRanges } from './ranges.js';
import { createSea, SEA } from './waveworks.js';
import { WAVE_N, WAVE_TILES, RIP_N, RIP_CELL, spectrum, FFT, RIPPLE, WATERFACE } from './water.js';
import { ENV, ENVLOOK, PCSS, LAMPSTRUCT, LAMP_MAX, LAMPLOOK, SSIL, DENOISE, SETTLE, BLOOM, AGX } from './light.js';
import { PARTSIM, PARTDRAW } from './particles.js';
import { FALLING, FALL_MAX } from './rain.js';
import { fetchAgain } from './again.js';
import { grainStack, GRAINLOOK } from './grain.js';
import { createMatsynth, pretend, GROWN } from './matsynth.js';
import { chipOf, leanBuffers, openGpu, sideBySide } from './chip.js';
const DRIFT_WIDE = GROWN[0].wide.toFixed(2), TROD_WIDE = GROWN[1].wide.toFixed(2);      // how many metres one square of Matsynth's snow covers
import { createFlames, flicker } from './flame.js';
import { createPuppet } from './puppet.js';
import { RINGS, bladeIndex, cornersOf, TREAD, TREAD_N, MOVERS, TUFT, MAP_N, SOWER, BLADES } from './meadow.js';
import { FLORA, STRIDE, LAYERS as LEAVES } from './flora.js';

const J = ACT.rig, fmt = (v) => v.toFixed(3);                              // the figure's joints, as Blender's rig has them

export const AO_SIZE = 384, AO_MIN = -12, AO_SPAN = N + 24;   // contact-shade map covers the valley

// atm: metres a pixel covers for each metre of distance, cloud cover, quality, mist.   sunT: where the sun stands in the sky, by day and by night, and how strongly motion blurs.   glow: the sun's light on the high clouds, and how wide the eye stands open to the sky (js/sun.js)
const GSTRUCT = `const SLIM = false;
struct G { viewProj: mat4x4f, lightVP: mat4x4f, sunDir: vec4f, sunCol: vec4f, sky: vec4f, ground: vec4f, camPos: vec4f, fog: vec4f, misc: vec4f, lamp: vec4f, lampCol: vec4f, hero: vec4f, invVP: mat4x4f, prevVP: mat4x4f, atm: vec4f, sunT: vec4f, wx: vec4f, at: vec4f, drift: vec4f, melt: array<vec4f, 4>, snowA: vec4f, snowB: vec4f, land: vec4f, cold: vec4f, glow: vec4f };      // wx: rain, how wet things are, snow falling, lightning   at: where the camera looks, and the side of the box rain falls in   drift: how far the wind has blown, seconds, wind
`;
// SLIM is turned to true for phones and tablets when the shaders are made (createRenderer): what only a large screen shows is then not in them at all (docs/adr/0085)
const COMMON = GSTRUCT + /* wgsl */`
struct O { model: mat4x4f, tint: vec4f, params: vec4f, j: array<vec4f, 6> };
@group(0) @binding(0) var<uniform> g: G;
@group(1) @binding(0) var<uniform> o: O;
// attribute 3: > 0 wind sway weight; -1 emissive paper (glows at dusk); -1.25 self-lit (glows always, in its own colour);
// <= -2 material id (2 thatch, 3 wood, 4 stone, 5 plaster, 6 tile)
// Mode 4, a person. The attribute names the body part, and the figure is posed here from 24 numbers a frame (o.j), which
// js/anim.js plays from actions keyframed in Blender (tools/blender, js/actions.js):
//   j[0] hip L, hip R, knee L, knee R        j[1] shoulder L, R, elbow L, R         j[2] arm raised sideways L, R, lean, twist
//   j[3] nod, head turn, head tilt, side bend j[4] drop, step forward, leg spread L, R  j[5] wrist (staff or tool), step aside, -, what is held
// Parts: 0 body, 1/2 legs (5/6 their lower halves, from older meshes), 3/4 arms (7/8 forearms), 9 tool, 10 lantern, 11 head,
// 12 the wayfarer's staff, 13 their lantern, 14 whatever trails (scarf, tied hair), 15 their bell. A head vertex tagged .1 is an eye: it blinks.
// Joints (knee, hip, elbow, shoulder, neck, hand) come from the rig in tools/blender/rig.py. Knees and elbows bend over a short span, not at a seam.
// A positive pitch swings the far end of a limb backward. params.z is how fast the figure is moving (what trails, streams);
// params.x is how much larger than an adult's the head is (children).
struct Fig { p: vec3f, n: vec3f };
fn fx(f: Fig, py: f32, ang: f32) -> Fig {                               // pitch, about the side-to-side axis at height py
  let c = cos(ang); let s = sin(ang); let d = f.p.yz - vec2f(py, 0.0);
  return Fig(vec3f(f.p.x, py + d.x * c - d.y * s, d.x * s + d.y * c), vec3f(f.n.x, f.n.y * c - f.n.z * s, f.n.y * s + f.n.z * c));
}
fn fy(f: Fig, ang: f32) -> Fig {                                        // turn, about the upright axis
  let c = cos(ang); let s = sin(ang);
  return Fig(vec3f(f.p.x * c + f.p.z * s, f.p.y, -f.p.x * s + f.p.z * c), vec3f(f.n.x * c + f.n.z * s, f.n.y, -f.n.x * s + f.n.z * c));
}
fn fz(f: Fig, px: f32, py: f32, ang: f32) -> Fig {                      // roll, about the front-to-back axis through (px, py)
  let c = cos(ang); let s = sin(ang); let d = f.p.xy - vec2f(px, py);
  return Fig(vec3f(px + d.x * c - d.y * s, py + d.x * s + d.y * c, f.p.z), vec3f(f.n.x * c - f.n.y * s, f.n.x * s + f.n.y * c, f.n.z));
}
fn figure(p: vec3f, n0: vec3f, a: f32) -> Fig {
  var f = Fig(p, n0); let limb = i32(floor(a + 0.2));
  let legR = limb == 2 || limb == 6; let isLeg = legR || limb == 1 || limb == 5;
  let armR = limb == 4 || limb == 8 || limb == 9 || limb == 10 || limb == 12;
  let armL = limb == 3 || limb == 7 || limb == 13 || limb == 15;
  let held = limb == 9 || limb == 10 || limb == 12 || limb == 13 || limb == 15;
  let fl = u32(o.j[5].w + 0.5);
  if ((limb == 9 && (fl & 1u) == 0u) || (limb == 10 && (fl & 2u) == 0u) || (limb == 13 && (fl & 4u) == 0u) || (limb == 15 && (fl & 8u) == 0u)) { f.p = vec3f(select(${fmt(J.handX)}, ${fmt(-J.handX)}, armL), ${fmt(J.hand)}, 0.0); }   // what is not in use folds away into the hand
  if (isLeg) {
    let hip = select(o.j[0].x, o.j[0].y, legR); let knee = select(o.j[0].z, o.j[0].w, legR); let spread = select(-o.j[4].z, o.j[4].w, legR);
    f = fx(f, ${fmt(J.knee)}, knee * (1.0 - smoothstep(${fmt(J.knee - 0.06)}, ${fmt(J.knee + 0.06)}, p.y)));
    f = fz(f, select(${fmt(-J.legX)}, ${fmt(J.legX)}, legR), ${fmt(J.hip)}, spread);
    f = fx(f, ${fmt(J.hip)}, hip);
  } else {
    if (armL || armR) {
      let sh = select(o.j[1].x, o.j[1].y, armR); let el = select(o.j[1].z, o.j[1].w, armR); let ab = select(-o.j[2].x, o.j[2].y, armR);
      if (limb == 12 || limb == 9) { f = fx(f, ${fmt(J.hand)}, o.j[5].x); }
      f = fx(f, ${fmt(J.elbow)}, el * select(1.0 - smoothstep(${fmt(J.elbow - 0.05)}, ${fmt(J.elbow + 0.05)}, p.y), 1.0, held));
      f = fz(f, select(${fmt(-J.shoulderX)}, ${fmt(J.shoulderX)}, armR), ${fmt(J.shoulder)}, ab);
      f = fx(f, ${fmt(J.shoulder)}, sh);
    }
    if (limb == 11) {
      let part = a - f32(limb);
      if (part > 0.05 && part < 0.25) {                                                    // eyes close for a moment, now and then
        let t = fract(g.misc.x * 0.26 + o.model[3].x * 0.37 + o.model[3].z * 0.53);
        f.p.y = mix(f.p.y, ${fmt(J.eyeY)}, smoothstep(0.95, 0.965, t) * (1.0 - smoothstep(0.985, 1.0, t)) * 0.88);
      }
      f.p = vec3f(f.p.x, f.p.y - ${fmt(J.neck)}, f.p.z) * (1.0 + o.params.x) + vec3f(0.0, ${fmt(J.neck)}, 0.0);                    // a child's head is large for its body
      f = fy(f, o.j[3].y); f = fz(f, 0.0, ${fmt(J.neck)}, o.j[3].z); f = fx(f, ${fmt(J.neck)}, o.j[3].x);
    }
    if (limb == 14) {                                                                      // a scarf trails and flutters; tied hair also goes where the head goes
      let hw = smoothstep(${fmt(J.neck + 0.10)}, ${fmt(J.neck + 0.26)}, p.y);
      f.p = mix(f.p, vec3f(f.p.x, f.p.y - ${fmt(J.neck)}, f.p.z) * (1.0 + o.params.x) + vec3f(0.0, ${fmt(J.neck)}, 0.0), hw);
      f = fy(f, o.j[3].y * hw); f = fz(f, 0.0, ${fmt(J.neck)}, o.j[3].z * hw); f = fx(f, ${fmt(J.neck)}, o.j[3].x * hw);
      let w = clamp((-p.z - 0.11) * 2.6, 0.0, 1.0); let m = o.params.z;
      f.p.y += sin(g.misc.x * 7.0 + p.z * 9.0) * 0.05 * w * (0.5 + m); f.p.x += sin(g.misc.x * 5.3 + p.z * 7.0) * 0.045 * w; f.p.y += m * 0.16 * w;
    }
    let up = select(smoothstep(${fmt(J.hip - 0.05)}, ${fmt(J.hip + 0.13)}, p.y), 1.0, limb > 0);
    f = fz(f, 0.0, ${fmt(J.hip)}, o.j[3].w * up);
    f = fy(f, o.j[2].w * select(smoothstep(${fmt(J.hip - 0.06)}, ${fmt(J.hip + 0.36)}, p.y), 1.0, limb > 0));
    f = fx(f, ${fmt(J.hip)}, o.j[2].z * up);
  }
  f.p += vec3f(o.j[5].y, -o.j[4].x, o.j[4].y);
  return f;
}
fn figurePos(p: vec3f, a: f32) -> vec3f { return (o.model * vec4f(figure(p, vec3f(0.0, 1.0, 0.0), a).p, 1.0)).xyz; }
fn worldPos(p: vec3f, a: f32) -> vec3f {
  var q = p; if (o.params.y < 0.5 && o.params.z > 0.0) { q.x += sin(p.z * 9.0 + o.params.w) * o.params.z * smoothstep(0.22, -0.30, p.z); }      // a fish: the body bends, more toward the tail
  var w = (o.model * vec4f(q, 1.0)).xyz;
  let sway = max(a, 0.0);
  if (abs(o.params.y - 1.0) < 0.5) {            // mode 1, falling petals: the attribute is a per-petal seed
    let t = fract(sway * 7.31 + g.misc.x * (0.045 + 0.05 * sway));
    let up = 1.0 - t;
    w.y += up * (2.6 + 2.2 * sway);
    w.x += up * 1.6 * sin(sway * 31.0) + sin(g.misc.x * 0.9 + sway * 50.0) * 0.45 * up;
    w.z += up * 1.6 * cos(sway * 17.0) + cos(g.misc.x * 0.7 + sway * 23.0) * 0.45 * up;
    return w;
  }
  if (o.params.y > 3.5) { return figurePos(p, a); }
  let ph = g.misc.x * 1.6 + w.x * 0.35 + w.z * 0.27;
  let gust = sin(g.misc.x * 0.6 + w.x * 0.07 + w.z * 0.05);
  w.x += (sin(ph) * 0.07 + gust * 0.06) * sway * g.misc.w;
  w.z += cos(ph * 0.8) * 0.06 * sway * g.misc.w;
  return w;
}
@vertex fn vsShadow(@location(0) p: vec3f, @location(3) sway: f32) -> @builtin(position) vec4f {
  return g.lightVP * vec4f(worldPos(p, sway), 1.0);
}`;

const CLOUDSHADE = `fn cloud(p: vec2f) -> f32 { if (g.camPos.w > 1.5) { return 1.0; } let l = normalize(g.sunDir.xyz); let q = p + l.xz / max(l.y, 0.2) * 60.0; let c = vn(q * 0.0125 + vec2f(g.misc.x * 0.014, g.misc.x * 0.0054)) * 0.72 + vn(q * 0.041 + 9.0) * 0.36; return 1.0 - 0.36 * smoothstep(0.62 - 0.24 * g.atm.y, 0.86 - 0.24 * g.atm.y, c); }`;
// the rings raindrops leave on standing water, as a slope
const RAINRINGS = `fn rings(p: vec2f) -> vec2f { var s = vec2f(0.0); for (var k = 0; k < 2; k++) { let q = p * (2.3 + f32(k) * 1.7) + f32(k) * 7.3; let c = floor(q); let h = hash(c + f32(k) * 3.1); let u = fract(g.misc.x * (1.3 + h * 0.6) + h * 9.0); let d = q - c - vec2f(0.32 + 0.36 * hash(c + 31.0), 0.32 + 0.36 * hash(c + 57.0)); let r = length(d); let w = (r - u * 0.32) * 26.0; s += d / max(r, 0.01) * sin(w) * exp(-w * w * 0.35) * (1.0 - u) * step(h, g.wx.x * 1.1); } return s; }
`;
const AIR = /* wgsl */`// The air between the eye and a thing (docs/adr/0087). Haze lies low and thins upward (g.cold.w: how many metres to a third of it), and the clear air above takes its blue from whatever is far enough off. How much
// haze there is along the way has a closed form, so that a valley can lie in it while the summits over it stand clear, and nothing need be marched. rgb: what the air adds; a: how much of the thing is left, as green sees it
fn airAt(wpos: vec3f) -> array<vec3f, 2> {
  let v = wpos - g.camPos.xyz; let d = length(v); let dir = v / max(d, 0.01); let H = max(abs(g.cold.w), 5.0); let dy = clamp(v.y / H, -14.0, 14.0); var k = 1.0 - 0.5 * dy; if (abs(dy) > 0.02) { k = (1.0 - exp(-dy)) / dy; }
  let haze = g.fog.a * d * exp(-max(g.camPos.y - g.land.z, 0.0) / H) * k; let blue = 0.0000135 * d; let left = exp(-haze * vec3f(0.92, 1.0, 1.10) - blue * vec3f(0.50, 1.15, 2.60));
  let low = skyLight(vec3f(dir.x, max(dir.y, 0.0) * 0.5 + 0.035, dir.z)); let night = g.sunDir.w; let s = max(dot(dir, normalize(vec3f(g.sunT.x, max(g.sunT.y, 0.02), g.sunT.z))), 0.0);
  let part = haze / max(haze + blue * 1.3, 1e-5); let gold = g.glow.rgb * (1.0 - night) * (0.10 * s * s + 0.30 * pow(s, 9.0)) * part; return array<vec3f, 2>(mix(low, g.fog.rgb, 0.22 + 0.30 * part * (1.0 - 0.5 * g.misc.y)) + gold, left);      // it is the colour of the sky behind, more milky where it is haze, and bright toward the sun
}`;
const SHARED = RAINRINGS + /* wgsl */`
// how warm the ground is here from the fires that burn out of doors: 1 beside one, 0 beyond its ring. melt: x, z, how far it reaches, how strong (js/flame.js)
fn meltAt(p: vec2f) -> f32 {
  var m = 0.0; if (g.melt[0].w <= 0.0) { return m; }                    // no fire burns out of doors near here (they are listed from the first place on)
  for (var k = 0; k < 4; k++) { let f = g.melt[k]; if (f.w <= 0.0) { continue; } let d = p - f.xy; let q = length(d) / f.z; if (q >= 1.2) { continue; }
    let rag = 0.11 * sin(d.x * 4.3 + f.x) * sin(d.y * 3.7 + f.y) + 0.05 * sin(d.x * 11.0 - d.y * 9.0); m = max(m, f.w * (1.0 - smoothstep(0.30, 1.0, q + rag))); }
  return m;
}
// here and there a crystal lies just so and throws the light back; which one changes as the eye moves. Never finer than a pixel. w: where, v: to the eye, l: to the light, d: how far off
fn sparkle(w: vec3f, v: vec3f, l: vec3f, d: f32) -> f32 {
  let cell = 0.014 * exp2(ceil(log2(max(d * g.atm.x * 1.5 / 0.014, 1.0)))); let q = w.xz / cell; let id = floor(q);
  let r = fract(sin(vec3f(dot(id, vec2f(127.1, 311.7)), dot(id, vec2f(269.5, 183.3)), dot(id, vec2f(419.2, 371.9)))) * 43758.5453);
  let facet = normalize(vec3f(r.x - 0.5, 0.42, r.y - 0.5)); let h = normalize(l + v);
  return smoothstep(0.986, 0.998, dot(facet, h)) * smoothstep(0.48, 0.16, length(fract(q) - 0.5)) * step(0.35, r.z) * 0.014 / cell;
}
@group(2) @binding(0) var shadowTex: texture_depth_2d;
@group(2) @binding(1) var shadowSmp: sampler_comparison;
@group(2) @binding(2) var aoTex: texture_2d<f32>;
@group(2) @binding(3) var linSmp: sampler;
@group(2) @binding(4) var skyLut: texture_2d<f32>;
@group(2) @binding(5) var surfColor: texture_2d_array<f32>;
@group(2) @binding(6) var surfDetail: texture_2d_array<f32>;
@group(2) @binding(7) var splatTex: texture_2d<f32>;
@group(2) @binding(8) var wornTex: texture_2d<f32>;
@group(2) @binding(9) var repSmp: sampler;
@group(2) @binding(10) var waveTex: texture_2d_array<f32>;
struct Env { sh: array<vec4f, 9> };
${LAMPSTRUCT}@group(2) @binding(11) var<uniform> env: Env;
@group(2) @binding(12) var<uniform> lamps: Lamps;
@group(2) @binding(13) var grainTex: texture_2d<f32>;
@group(2) @binding(14) var grains: texture_2d_array<f32>;
@group(2) @binding(16) var archColor: texture_2d_array<f32>;      // what buildings are made of (js/surfaces.js), two sheets to each: colour and height; then how it leans, how rough it is, how open to the sky
@group(2) @binding(15) var printTex: texture_2d<f32>;      // what has been trodden into snow and sand: 51.2 paces square, laid end to end over the world (js/tracks.js)
${ENVLOOK}
${PCSS}
${SKYLOOK}
fn hash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
// smooth noise: one look at a small sheet of random numbers, placed so that the sampler's own blending does the rest (it was sixteen sines)
fn vn(p: vec2f) -> f32 { let i = floor(p); let f = p - i; return textureSampleLevel(grainTex, repSmp, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0, 0.0).r; }
fn shadowTap(wpos: vec3f) -> f32 {
  let lp = g.lightVP * vec4f(wpos, 1.0);
  let uv = lp.xy * vec2f(0.5, -0.5) + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || lp.z > 1.0) { return 1.0; }
  return textureSampleCompareLevel(shadowTex, shadowSmp, uv, lp.z - 0.0022);
}
// soft shadow: nine taps on a disc that is rotated per pixel, about 0.35 m wide on the ground
fn shadow(wpos: vec3f, n: vec3f, frag: vec2f) -> f32 {
  let lp = g.lightVP * vec4f(wpos + n * 0.08, 1.0);
  let uv = lp.xy * vec2f(0.5, -0.5) + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || lp.z > 1.0) { return 1.0; }
  if (SLIM) {      // four looks, each the sampler's own blend of four: at a phone's size the penumbra's true width is not to be seen
    let a = fract(52.9829189 * fract(dot(frag, vec2f(0.06711056, 0.00583715)))) * 6.2832; let q = vec2f(cos(a), sin(a)) * g.misc.z * 0.72; let z = lp.z - 0.0022;
    let s = textureSampleCompareLevel(shadowTex, shadowSmp, uv + q, z) + textureSampleCompareLevel(shadowTex, shadowSmp, uv - q, z); if (distance(wpos, g.camPos.xyz) > 60.0) { return s * 0.5; }
    return 0.25 * (s + textureSampleCompareLevel(shadowTex, shadowSmp, uv + vec2f(-q.y, q.x), z) + textureSampleCompareLevel(shadowTex, shadowSmp, uv + vec2f(q.y, -q.x), z));
  }
  if (g.atm.z > 1.5) { return softShadow(lp.xyz, uv, frag); }
  let a = fract(52.9829189 * fract(dot(frag, vec2f(0.06711056, 0.00583715)))) * 6.2832;
  let rot = mat2x2f(cos(a), sin(a), -sin(a), cos(a));
  let far = distance(wpos, g.camPos.xyz) > 60.0;
  if (far) { let q = rot * vec2f(g.misc.z * 0.6, 0.0); return 0.5 * (textureSampleCompareLevel(shadowTex, shadowSmp, uv + q, lp.z - 0.0022) + textureSampleCompareLevel(shadowTex, shadowSmp, uv - q, lp.z - 0.0022)); }
  var s = textureSampleCompareLevel(shadowTex, shadowSmp, uv, lp.z - 0.0022); for (var k = 1; k < 8; k += 2) { let t = f32(k) * 0.7854; s += textureSampleCompareLevel(shadowTex, shadowSmp, uv + rot * vec2f(cos(t), sin(t)) * g.misc.z, lp.z - 0.0022); }
  if (s < 0.01 || s > 4.99) { return s / 5.0; }                                   // the middle and the rim agree: wholly in the light, or wholly out of it
  for (var k = 0; k < 8; k += 2) {
    let t = f32(k) * 0.7854; let r = g.misc.z * (0.45 + 0.55 * f32(k % 2));
    s += textureSampleCompareLevel(shadowTex, shadowSmp, uv + rot * vec2f(cos(t), sin(t)) * r, lp.z - 0.0022);
  }
  return s / 9.0;
}
fn contact(xz: vec2f) -> f32 { if (g.camPos.w > 1.5) { return 1.0; }      // indoors (js/rooms.js) nothing of the valley is overhead
  let u = (xz - ${AO_MIN.toFixed(1)}) / ${AO_SPAN.toFixed(1)}; if (any(u < vec2f(0.0)) || any(u > vec2f(1.0))) { return 1.0; }
  return textureSampleLevel(aoTex, linSmp, u, 0.0).r; }
// the shadow of the cloud deck overhead: the same field the clouds themselves are drawn from (deck() in atmos.js), carried down the sun's light
${CLOUDSHADE}
fn grade(c: vec3f) -> vec3f { let x = max(c, vec3f(0.0)); return x * 1.12 / (1.0 + x * 0.30); }
// ---- seen from under the water (g.cold.z: the eye is under)
const SEA: f32 = ${WATER_Y.toFixed(2)};
fn seaNet(p: vec2f) -> f32 { let t = g.misc.x; let a = vn(p * 0.62 + vec2f(t * 0.31, -t * 0.22)); let b = vn(p * 0.97 + vec2f(-t * 0.27, t * 0.25) + 7.0); let c = 1.0 - min(abs(a + b - 1.0) * 5.5, 1.0); return c * c; }      // light gathered by the waves into a moving net
fn dayIn() -> f32 { return clamp(dot(g.sunCol.rgb, vec3f(0.30, 0.45, 0.15)) * 0.85 + dot(g.sky.rgb, vec3f(0.3, 0.5, 0.2)) * 0.75, 0.05, 1.4); }
fn seaCol(y: f32) -> vec3f { let d = clamp((SEA - y) / 9.0, 0.0, 1.0); return mix(vec3f(0.13, 0.66, 0.70), vec3f(0.025, 0.24, 0.38), sqrt(d)) * dayIn(); }
// the top of the water from below: a round window onto the sky straight up, and outside it a mirror of the deep
fn ceiling(p: vec3f, dir: vec3f, seen: vec3f, real: f32) -> vec3f {
  let t = g.misc.x; let w = vec2f(vn(p.xz * 0.9 + vec2f(t * 0.7, t * 0.3)) - 0.5, vn(p.zx * 0.9 + vec2f(-t * 0.5, t * 0.6) + 11.0) - 0.5) + 0.5 * vec2f(vn(p.xz * 2.7 - vec2f(t, t * 0.6)) - 0.5, vn(p.zx * 2.7 + vec2f(t * 0.8, -t) + 5.0) - 0.5);
  let up = dir.y + w.x * 0.22; let win = smoothstep(0.60, 0.74, up); let bent = normalize(vec3f(dir.x * 1.35 + w.x * 0.5, max(dir.y - 0.42, 0.06), dir.z * 1.35 + w.y * 0.5));
  let sky = mix(skyLight(bent) * 1.15, seen, real * 0.7) + g.sunCol.rgb * pow(max(dot(bent, normalize(g.sunDir.xyz)), 0.0), 60.0) * 2.2;
  return mix(seaCol(SEA - 3.0) * (0.75 + 0.5 * w.y) + vec3f(0.35, 0.62, 0.62) * seaNet(p.xz * 1.3) * 0.22 * dayIn(), sky, win);
}
fn drowned(col: vec3f, wpos: vec3f, sky: bool) -> vec3f {
  let eye = g.camPos.xyz; let v = wpos - eye; var d = length(v); let dir = v / max(d, 0.001); var c = col; var end = wpos;
  if (sky && dir.y <= 0.015) { d = 160.0; c = seaCol(eye.y - 6.0); end = eye + dir * d; }
  else if (sky || wpos.y > SEA) { d = min((SEA - eye.y) / max(dir.y, 0.015), 160.0); end = eye + dir * d; c = ceiling(end, dir, col, select(1.0, 0.0, sky)); }
  else { let l = normalize(g.sunDir.xyz); let deep = SEA - wpos.y; c = col * exp(-deep * vec3f(0.036, 0.016, 0.012)) * (1.02 + 1.5 * seaNet(wpos.xz + l.xz / max(l.y, 0.3) * deep) * exp(-deep * 0.16) * smoothstep(0.02, 0.25, g.sunDir.y) * (1.0 - g.sunDir.w)); }
  let t = exp(-d * vec3f(0.066, 0.043, 0.039)); let mid = eye + dir * min(d, 14.0) * 0.5; var fill = seaCol(mid.y + dir.y * 3.0) * (0.80 + 0.45 * clamp(dir.y, -0.6, 1.0));
  // shafts: the same net of light, seen edge on as it comes down
  let l = normalize(g.sunDir.xyz); if (g.sunDir.w < 0.6 && l.y > 0.05) { var s = 0.0; let far = min(d, 20.0); let j = fract(52.9829189 * fract(dot(floor(dir.xz * 900.0), vec2f(0.0671, 0.00584)))); for (var i = 0; i < 6; i++) { let p = eye + dir * far * (f32(i) + 0.3 + 0.5 * j) / 6.0; if (p.y > SEA) { break; } let q = p.xz + l.xz / max(l.y, 0.35) * (SEA - p.y); s += smoothstep(0.45, 0.95, vn(q * 0.42 + vec2f(g.misc.x * 0.10, -g.misc.x * 0.07)) * 0.75 + seaNet(q * 0.8) * 0.35) * exp(-(SEA - p.y) * 0.14); } fill += g.sunCol.rgb * vec3f(0.30, 0.62, 0.60) * s / 6.0 * far * 0.026 * (1.0 - g.sunDir.w); }
  return c * t + fill * (1.0 - t);
}
${AIR}
fn fogged(col: vec3f, wpos: vec3f) -> vec3f {
  if (g.atm.z > 1.5 && g.cold.w > 0.0 && g.cold.z < 0.5 && g.camPos.w <= 1.5) { return col; }      // (on the higher settings the air is laid over the finished picture, once for every pixel and not once for everything that was painted there: COMBINE)
  if (g.cold.z > 0.5) { return drowned(col, wpos, false); } if (g.camPos.w > 1.5) { return mix(g.fog.rgb, col, exp(-distance(wpos, g.camPos.xyz) * g.fog.a)); }
  let air = airAt(wpos); var out = col * air[1] + air[0] * (1.0 - air[1]);
  if (g.atm.z < 1.5) {      // where nothing is marched (the lower settings), what mist there is lies on the low ground as a veil
    let m = groundMist(wpos); if (m > 0.004) { out = mix(out, mix(g.fog.rgb, air[0], 0.5) * 1.04 + g.sunCol.rgb * 0.06, m); } }
  return out;
}
fn groundMist(w: vec3f) -> f32 {
  let amt = g.atm.w; if (amt < 0.03) { return 0.0; } let low = exp(-max(w.y - g.land.z, 0.0) * 0.85); if (low < 0.03) { return 0.0; } let t = g.misc.x * vec2f(0.5, 0.22); let n = vn((w.xz + t) * 0.021) * 0.62 + vn((w.xz + t * 1.9) * 0.063) * 0.38;
  return smoothstep(0.78 - 0.46 * amt, 1.02 - 0.20 * amt, n) * low * smoothstep(6.0, 30.0, distance(w.xz, g.hero.xz)) * smoothstep(10.0, 40.0, distance(w, g.camPos.xyz)) * 0.55 * amt;
}`;

const LIT = COMMON + SHARED + GRAINLOOK + /* wgsl */`
// what a pipeline is for is told to it when it is made, so that what cannot happen in it is not in it: above all discard, which stops a phone's chip from skipping what is hidden (docs/adr/0022)
override KIND: f32 = -1.0; override EYE: bool = true; override HOLE: bool = true; override CUT: bool = true;      // CUT: what is drawn may be stippled away before the wayfarer, or lose its leaves
fn kind() -> f32 { if (KIND >= 0.0) { return KIND; } return o.params.y; }
struct VO { @builtin(position) pos: vec4f, @location(0) wpos: vec3f, @location(1) n: vec3f, @location(2) col: vec3f, @location(3) a: f32 };
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f, @location(3) a: f32) -> VO {
  var v: VO;
  if (o.params.y > 3.5) { let f = figure(p, n, a); v.wpos = (o.model * vec4f(f.p, 1.0)).xyz; v.n = (o.model * vec4f(f.n, 0.0)).xyz; }      // a person: limbs carry their normals round with them
  else { v.wpos = worldPos(p, a); v.n = (o.model * vec4f(n, 0.0)).xyz; }
  v.pos = g.viewProj * vec4f(v.wpos, 1.0); if (abs(o.params.y - 2.0) < 0.5) { v.pos.z = v.pos.w * 0.999999; }      // (the sky lies behind everything, however large its box is)
  v.col = c; v.a = a; return v;
}
// procedural surface detail so nothing reads as a flat colour
// The front of a town house, drawn here and not in its mesh: thin upright bars before paper, a rail every so often, and behind the paper a room that is lit or is not (docs/adr/0074).
// x: how much of this point is timber; y: how brightly the paper behind it glows
fn koshi(w: vec3f, n: vec3f, d: f32) -> vec2f {
  let u = select(w.x, w.z, abs(n.x) > abs(n.z)); let pane = floor(vec2f(u / 0.92, w.y / 1.9)); let far = smoothstep(16.0, 46.0, d); let e = 0.06 + d * 0.011;
  let bu = abs(fract(u / 0.115) - 0.5) * 2.0; let ru = abs(fract(w.y / 0.62 + 0.25) - 0.5) * 2.0; let pu = abs(fract(u / 0.92) - 0.5) * 2.0;
  let bars = mix(smoothstep(0.56 - e, 0.56 + e, bu), 0.40, far); let rail = smoothstep(0.90 - e * 0.4, 0.90 + e * 0.4, ru) * (1.0 - far * 0.5); let post = smoothstep(0.90 - e * 0.3, 0.90 + e * 0.3, pu);
  let h = hash(pane + floor(vec2f(w.x + w.z, w.z - w.x) / 9.0) * 3.7); let room = select(0.10, 0.45 + 0.75 * hash(pane + 11.0), h > 0.26); let low = 0.72 + 0.42 * (1.0 - fract(w.y / 1.9));
  return vec2f(max(max(bars, rail), post), room * low * (0.94 + 0.06 * sin(g.misc.x * (2.0 + h * 3.0) + h * 40.0)));
}
// Some fronts stand open behind their bars, and there is a room in there: one of four pictures, set back from the wall so that it shifts as one walks by (after van Dongen's interior mapping).
// rgb: what is seen of it; a: whether this window is open at all
fn room(w: vec3f, n: vec3f, v: vec3f, d: f32, always: bool) -> vec4f {
  if (textureDimensions(archColor).x < 2) { return vec4f(0.0); } let side = abs(n.x) > abs(n.z); let u = select(w.x, w.z, side); let cell = floor(vec2f(u / 1.84, w.y / 1.9)); let h = hash(cell * 1.7 + floor((w.x + w.z + w.y) / 23.0) + 2.0); if (h < 0.52 && !always) { return vec4f(0.0); }
  let vu = select(v.x, v.z, side); let vn2 = max(abs(dot(v, n)), 0.22); var p = vec2f(u / 1.84, w.y / 1.9) - cell; let off = vec2f(vu, v.y) / vn2 * 0.55; p -= off / vec2f(1.84, 1.9) * 0.62; p = (p - 0.5) * 0.80 + 0.5; let edge = smoothstep(0.0, 0.03, min(min(p.x, 1.0 - p.x), min(p.y, 1.0 - p.y)));
  p = clamp(p, vec2f(0.012), vec2f(0.988)); let q = floor(h * 97.0) % 4.0; let uv = (vec2f(p.x, 1.0 - p.y) + vec2f(q % 2.0, floor(q / 2.0))) * 0.5; return vec4f(textureSampleLevel(archColor, repSmp, uv, 20, min(max(log2(d * g.atm.x * 560.0) - 0.4, 0.0), 5.0)).rgb * (0.25 + 0.75 * edge), 1.0);
}
fn matDetail(col: vec3f, a: f32, w: vec3f, n: vec3f) -> vec3f {
  if (a > -1.5) { return col; }
  let m = i32(round(-a)); var c = col;
  let h = vec2f(w.x + w.z * 0.7, w.z - w.x * 0.7);
  if (m == 2) {                                                   // thatch: fine strands combed down the slope, weathering
    var dir = vec2f(1.0, 0.0); if (dot(n.xz, n.xz) > 0.0004) { dir = normalize(n.xz); }
    let across = dot(w.xz, vec2f(-dir.y, dir.x)); let down = dot(w.xz, dir) * 0.5 + w.y;
    c *= 0.74 + 0.40 * vn(vec2f(across * 24.0, down * 1.3)) * (0.6 + 0.8 * vn(vec2f(across * 7.0, down * 0.6)));
    c *= 0.90 + 0.10 * smoothstep(0.0, 0.5, fract(down * 1.7 + vn(vec2f(across * 1.5, 0.0)) * 0.8));
    c = mix(c, c * vec3f(0.78, 0.90, 0.72), smoothstep(0.45, 0.8, vn(h * 0.4)) * 0.5);
  } else if (m == 3) {                                            // wood grain
    c *= 0.78 + 0.34 * vn(vec2f((h.x + h.y) * 8.0, w.y * 1.0)); c *= 0.94 + 0.10 * vn(h * 2.0 + w.y);
  } else if (m == 4) {                                            // stone: blotches, speckle, moss on top
    c *= 0.76 + 0.36 * vn(h * 2.1 + w.y); c *= 0.90 + 0.20 * vn(h * 12.0 + w.y * 9.0);
    c = mix(c, vec3f(0.33, 0.40, 0.24), smoothstep(0.5, 0.78, vn(h * 0.8 + 3.0)) * clamp(n.y, 0.0, 1.0) * 0.6);
  } else if (m == 5) {                                            // plaster: stains
    c *= 0.88 + 0.16 * vn(vec2f(h.x * 1.3, w.y * 1.2)); c *= 0.96 + 0.07 * vn(h * 19.0);
  } else if (m == 6) {                                            // tile courses
    c *= 0.78 + 0.26 * smoothstep(0.0, 0.35, fract(w.y * 3.3)); c *= 0.88 + 0.18 * vn(vec2f(h.x * 5.0, floor(w.y * 3.3)));
  }
  return c;
}
struct Surf { alb: vec3f, n: vec3f, rough: f32, metal: f32, ao: f32 };
var<private> farOff: f32 = 0.0; var<private> skinRough: f32 = -1.0; var<private> skinMetal: f32 = 0.0; var<private> hairT: vec3f = vec3f(0.0); var<private> hairS: f32 = 0.0;                              // set by a textured figure (fsHero)
fn lodAt(d: f32, tile: f32) -> f32 { return max(log2(d * g.atm.x * 512.0 / tile) - 0.35, 0.0); }
// one of the ten surfaces, laid along an axis: n turned by its grain, colour as a multiple of the palette's own
fn lay(s: Surf, k: i32, uv: vec2f, T: vec3f, B: vec3f, lod: f32, bump: f32, tint: f32) -> Surf { return laid(s, textureSampleLevel(surfColor, repSmp, uv, k, lod), k, uv, T, B, lod, bump, tint); }
fn laid(s: Surf, c: vec4f, k: i32, uv: vec2f, T: vec3f, B: vec3f, lod: f32, bump: f32, tint: f32) -> Surf {
  let fine = 1.0 - smoothstep(select(38.0, 15.0, SLIM), select(62.0, 24.0, SLIM), farOff); if (fine <= 0.0) { return Surf(s.alb * mix(vec3f(1.0), c.rgb / 0.42, tint), s.n, 0.88, 0.0, 0.90); }      // so far off that no bump is left to see: a third of the ground on the screen, and one look saved for each
  let d = mix(vec4f(0.50196, 0.50196, 0.88, 0.90), textureSampleLevel(surfDetail, repSmp, uv, k, max(lod - f32(9u - textureNumLevels(surfDetail)), 0.0)), fine); let h = (d.rg * 255.0 - 128.0) / 127.0;
  return Surf(s.alb * mix(vec3f(1.0), c.rgb / 0.42, tint), normalize(s.n + (T * h.x + B * h.y) * bump), d.b, 0.0, d.a);
}
fn mossy(s: Surf, uv: vec2f, T: vec3f, B: vec3f, d: f32, much: f32) -> Surf { if (SLIM) { let m = smoothstep(0.25, 0.75, much) * 0.8; return Surf(mix(s.alb, vec3f(0.23, 0.29, 0.13), m), s.n, mix(s.rough, 0.97, m), 0.0, s.ao); } let q = grainOf(3, uv, d, 1.1); let m = smoothstep(0.25, 0.75, much + (q.tone - 1.0) * 0.45); return Surf(mix(s.alb, vec3f(0.23, 0.29, 0.13) * q.tone, m * 0.85), normalize(s.n + (T * q.h.x + B * q.h.y) * 0.9 * m), mix(s.rough, 0.97, m), 0.0, mix(s.ao, 0.5 + 0.5 * q.tone, m * 0.7)); }
// One of the materials of js/surfaces.js ARCH, laid on a face. q: the place on it in metres, along T and B; size: how many metres the picture covers; deep: how far its hollows go in, in metres.
// Near by, the line of sight is walked down into its heights, so that a stone stands before the joint behind it, and a short walk toward the light says what its own stones shade.
fn arch(s: Surf, k: i32, q0: vec2f, size: vec2f, T: vec3f, B: vec3f, w: vec3f, n: vec3f, d: f32, deep: f32, bump: f32, tint: f32) -> Surf {
  let lod = max(log2(d * g.atm.x * f32(textureDimensions(archColor).x) / min(size.x, size.y)) - 0.45, 0.0); var q = q0 / size; var shade1 = 1.0; let near = (1.0 - smoothstep(11.0, 19.0, d)) * step(1.5, g.atm.z);
  if (!SLIM && near > 0.01 && deep > 0.004) {
    let v = (g.camPos.xyz - w) / d; let up = max(dot(v, n), 0.30); let along = vec2f(dot(v, T), dot(v, B)) / up * (deep * near) / size; let steps = select(8, 14, g.atm.z > 2.5); let st = 1.0 / f32(steps); var y = 1.0; var h = textureSampleLevel(archColor, repSmp, q, k * 2, lod).a; var was = 0.0;
    for (var i = 0; i < steps; i++) { if (y <= h) { break; } was = y - h; y -= st; q -= along * st; h = textureSampleLevel(archColor, repSmp, q, k * 2, lod).a; }
    let over = max(h - y, 0.0); let f = over / max(over + was, 0.001); q += along * st * f; y += st * f;
    if (g.atm.z > 2.5) { let l = normalize(g.sunDir.xyz); let lu = dot(l, n); if (lu > 0.02) { let sl = vec2f(dot(l, T), dot(l, B)) / max(lu, 0.25) * (deep * near) / size; for (var i = 1; i < 4; i++) { let t = f32(i) * 0.22; shade1 = min(shade1, 1.0 - clamp((textureSampleLevel(archColor, repSmp, q + sl * t, k * 2, lod).a - y - t) * 3.2, 0.0, 0.62)); } } }
  }
  let c = textureSampleLevel(archColor, repSmp, q, k * 2, lod); if (SLIM && d > 22.0) { return Surf(s.alb * mix(vec3f(1.0), c.rgb / 0.42, tint), n, 0.82, 0.0, 0.92); } let e = textureSampleLevel(archColor, repSmp, q, k * 2 + 1, lod); let h2 = (e.rg * 255.0 - 127.5) / 127.5;
  return Surf(s.alb * mix(vec3f(1.0), c.rgb / 0.42, tint) * mix(1.0, shade1, 0.75), normalize(n + (T * h2.x + B * h2.y) * bump), e.b, 0.0, min(e.a, shade1 * 0.4 + 0.6));
}
// Timber has a grain, and it runs the long way of whatever was cut from it: geo.js writes that way into the number of its material (.2 along x, .35 along z, nothing: upright)
fn timber(s: Surf, k: i32, a: f32, w: vec3f, n: vec3f, d: f32, size: vec2f, deep: f32, bump: f32, tint: f32) -> Surf {
  let f = fract(-a); let an = abs(n); var way = vec3f(0.0, 1.0, 0.0); if (f > 0.28 && f < 0.42) { way = vec3f(0.0, 0.0, 1.0); } else if (f > 0.1 && f < 0.28) { way = vec3f(1.0, 0.0, 0.0); } else if (an.y > 0.72) { way = vec3f(0.0, 0.0, 1.0); }
  let dom = select(select(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), an.x > an.z), vec3f(0.0, 1.0, 0.0), an.y > max(an.x, an.z));
  if (dot(dom, way) > 0.5) { let T = dom.yzx; let B = dom.zxy; var e = arch(s, k, vec2f(dot(w, T), dot(w, B) * 0.12), size * 0.6, T, B, w, n, d, 0.0, bump * 0.4, tint * 0.6); e.alb *= 0.72; return e; }      // (sawn across: the end of the grain, darker)
  let T = abs(cross(dom, way)); let own3 = hash(floor(vec2f(dot(w, T) * 0.37 + dot(w, dom) * 0.7, dot(w, dom) * 0.9))); return arch(s, k, vec2f(dot(w, T) + own3 * 3.1, dot(w, way) + own3 * 5.7), size, T, way, w, n, d, deep, bump, tint);
}
// water that has run down a wall for years: pale or dark streaks under the eaves, and green where it never dries
fn stained(s: Surf, w: vec3f, n: vec3f, d: f32, much: f32) -> Surf {
  if (SLIM) { return s; } let u = select(w.x, w.z, abs(n.x) > abs(n.z)); let run = vn(vec2f(u * 3.1, w.y * 0.22)) * 0.55 + vn(vec2f(u * 9.7 + 3.0, w.y * 0.5)) * 0.45; let blot = vn(vec2f(u, w.y) * 0.55 + 9.0) * 0.6 + vn(vec2f(u, w.y) * 2.3) * 0.4; var o = s;
  o.alb *= 1.0 - much * (0.34 * smoothstep(0.52, 0.86, run) + 0.20 * smoothstep(0.50, 0.85, blot)) * (1.0 - abs(n.y)); return o;
}
fn built(col: vec3f, a: f32, w: vec3f, n: vec3f, d: f32) -> Surf {                                   // timber, stone, thatch, plaster, tile, trodden earth: laid from the side it is seen from
  var s = Surf(col, n, 0.86, 0.0, 1.0); if (a > -1.5) { return s; }
  let m = i32(round(-a)); let an = abs(n); var k = 8; var tile = 1.5; var bump = 0.9; var tint = 0.9;
  if (m == 2) { k = 5; tile = 1.7; bump = 1.1; } else if (m == 3) { k = 6; tile = 1.35; bump = 0.8; } else if (m == 5) { k = 7; tile = 2.4; bump = 0.7; } else if (m == 6) { k = 9; tile = 1.1; bump = 0.6; } else if (m == 7) { k = 2; tile = 2.1; bump = 1.0; }
  if (textureDimensions(archColor).x > 1) {      // (until they are here, as it was)
    let side = an.x > an.z; let TH = select(vec3f(1.0, 0.0, 0.0), vec3f(0.0, 0.0, 1.0), side); let UPV = vec3f(0.0, -1.0, 0.0); let flatU = an.y > 0.72; let P = select(vec2f(dot(w, TH), -w.y), w.xz, flatU); let T1 = select(TH, vec3f(1.0, 0.0, 0.0), flatU); let B1 = select(UPV, vec3f(0.0, 0.0, 1.0), flatU);
    if (m == 3) { var t = timber(s, 2, a, w, n, d, vec2f(0.62, 1.25), 0.0, 0.55, 0.62); t.rough = clamp(t.rough + 0.30, 0.45, 0.92); return t; }
    if (m == 17) { return stained(timber(s, 1, a, w, n, d, vec2f(1.9, 1.9), 0.022, 1.0, 0.92), w, n, d, 0.8); }
    if (m == 10) { var t = timber(s, 7, a, w, n, d, vec2f(1.05, 1.05), 0.006, 0.8, 0.0); let c0 = textureSampleLevel(archColor, repSmp, vec2f(dot(w, TH), w.y) / 1.05, 14, lodAt(d, 0.55)); let old = smoothstep(0.66, 0.86, vn(w.xz * 1.3 + w.y * 0.9) * 0.55 + vn(vec2f(dot(w, TH) * 5.0, w.y * 2.0)) * 0.45 + (c0.r - c0.b) * 0.5) * 0.85; let lum1 = dot(c0.rgb, vec3f(0.3, 0.6, 0.1)) / 0.42;
      t.alb = mix(col * (0.88 + 0.20 * lum1 * 0.5), vec3f(0.27, 0.205, 0.15) * lum1, old); t.rough = mix(0.34, 0.82, old); return stained(t, w, n, d, 0.5); }
    if (m == 5) { let o2 = vec2f(hash(floor(P / 2.7)), hash(floor(P / 2.7) + 7.0)) * 0.0; var t = arch(s, 3, P + o2, vec2f(2.6, 2.6), T1, B1, w, n, d, 0.0, 1.1, 0.75); let t2 = textureSampleLevel(archColor, repSmp, P.yx / 4.3 + 0.37, 6, lodAt(d, 4.3) + 1.0); t.alb *= mix(vec3f(1.0), t2.rgb / 0.42, 0.45); return stained(t, w, n, d, 1.0); }
    if (m == 18 || (m == 4 && !flatU && d > 0.0 && f32(a) < -3.9 && f32(a) > -4.1 && col.r < 0.0)) { var t = arch(s, 0, P, vec2f(3.3, 3.3), T1, B1, w, n, d, 0.13, 1.25, 0.95); let wet = (1.0 - smoothstep(${WATER_Y.toFixed(2)} + 0.15, ${WATER_Y.toFixed(2)} + 1.5, w.y + vn(P * 1.1) * 0.7)) * (1.0 - n.y); t.alb = mix(t.alb, t.alb * vec3f(0.42, 0.52, 0.36), wet * 0.85); t.rough = mix(t.rough, 0.36, wet * 0.7); let g2 = smoothstep(0.58, 0.82, vn(P * 0.5 + 3.0) * 0.6 + vn(P * 2.1) * 0.4) * 0.8; if (g2 > 0.03) { t = mossy(t, P, T1, B1, d, g2); } return stained(t, w, n, d, 0.7); }
    if (m == 6) {
      if (an.y < 0.34) {      // the edge of a roof, seen from the front: a row of round ends, one to each ridge of tiles
        let p = vec2f(fract(dot(w, TH) / 0.30 + 0.0) - 0.5, 0.0); let bead = smoothstep(0.30, 0.20, abs(p.x)); s.alb = col * (0.68 + 0.50 * bead); s.n = normalize(n + TH * p.x * 2.4 * bead); s.rough = 0.5; return s; }
      let dir = normalize(vec3f(n.x, 0.0, n.z) + vec3f(0.0001, 0.0, 0.0)); let T2 = vec3f(-dir.z, 0.0, dir.x); let B2 = normalize(vec3f(dir.x * n.y, -length(n.xz), dir.z * n.y)); let run2 = vec2f(dot(w, T2), dot(w, dir) * 1.22);
      var t = arch(s, 5, run2, vec2f(1.20, 1.45), T2, B2, w, n, d, 0.075, 1.15, 1.0); let old = smoothstep(0.55, 0.85, vn(run2 * 0.45 + 5.0) * 0.6 + vn(run2 * 1.7) * 0.4); t.alb *= 0.92 + 0.26 * vn(run2 * vec2f(0.5, 0.18)); t.alb = mix(t.alb, t.alb * vec3f(0.88, 0.98, 0.74) + vec3f(0.012, 0.018, 0.0), old * 0.55 * (1.0 - t.ao * 0.5)); return t; }
    if (m == 27) { let r = room(w, n, normalize(g.camPos.xyz - w), d, true); s.alb = r.rgb * 0.6; s.rough = 0.9; s.ao = 0.6; return s; }
    if (m == 20) { var t = arch(s, 15, w.xz, vec2f(2.8, 2.8), vec3f(1.0, 0.0, 0.0), vec3f(0.0, 0.0, 1.0), w, n, d, 0.03, 1.1, 0.95); t.alb *= 0.86 + 0.26 * vn(w.xz * 0.35); return t; }      // raked gravel
    if (m == 26) { var t = arch(s, 14, P, vec2f(1.5, 1.5), T1, B1, w, n, d, 0.0, 0.7, 0.62); return stained(t, w, n, d, 0.4); }      // granite, cut and left out in the rain
    if (m == 25) { var t = arch(s, 13, vec2f(dot(w, TH), -w.y), vec2f(1.5, 1.5), TH, UPV, w, n, d, 0.05, 1.5, 0.9); t.rough = 0.62; return t; }      // carved boards
    if (m >= 21 && m <= 24) {      // a picture set on a face: where on it is told in the place of the colour (js/city.js panel)
      var k2 = 8; var deep2 = 0.05; var b2 = 1.4; if (m == 21) { k2 = 9; deep2 = 0.0; b2 = 0.8; } else if (m == 22) { k2 = 11; deep2 = 0.03; b2 = 1.3; } else if (m == 24) { k2 = 12; deep2 = 0.0; b2 = 0.9; }
      var t = arch(Surf(vec3f(0.42), n, 0.8, 0.0, 1.0), k2, col.rg, vec2f(1.0, 1.0), T1 * select(-1.0, 1.0, col.b > 0.5), B1, w, n, d * 0.6, deep2, b2, 1.0);
      t.alb *= 0.9; if (m == 21) { let fold = sin(dot(w, TH) * 11.0 + sin(w.y * 2.0 + w.x) * 0.8); t.n = normalize(t.n + TH * fold * 0.24); t.alb *= 0.86 + 0.16 * fold; } if (m == 24) { t.metal = 0.35; t.rough = 0.38; } return t; }
    if (m == 19) { var t = arch(s, 6, P, vec2f(0.42, 0.42), T1, B1, w, n, d, 0.0, 0.9, 0.8); let fold = sin(dot(w, TH) * 11.0 + sin(w.y * 2.0 + w.x) * 0.8); t.n = normalize(t.n + TH * fold * 0.22 * (1.0 - an.y)); t.rough = 0.9; return t; }
  }
  var uv = w.xz; var T = vec3f(1.0, 0.0, 0.0); var B = vec3f(0.0, 0.0, 1.0);
  if (an.y < select(0.72, 0.97, m == 2)) { B = vec3f(0.0, -1.0, 0.0); let y = -w.y * select(1.0, 1.35, m == 2); if (an.x > an.z) { uv = vec2f(w.z, y); T = vec3f(0.0, 0.0, 1.0); } else { uv = vec2f(w.x, y); } }
  if (m == 16) { s.rough = 0.8; return s; }
  if (m == 15) { let q = koshi(w, n, d); let TH = select(vec3f(1.0, 0.0, 0.0), vec3f(0.0, 0.0, 1.0), an.x > an.z); let u = dot(w, TH); var bar = col; var pap = vec3f(0.62, 0.55, 0.40); s.rough = mix(0.88, 0.62, q.x);
    if (textureDimensions(archColor).x > 1) { let lo = lodAt(d, 0.5); bar *= 0.55 + 0.9 * dot(textureSampleLevel(archColor, repSmp, vec2f(u / 0.5, w.y / 1.2), 4, lo).rgb, vec3f(0.79)); pap *= 0.45 + 0.55 * textureSampleLevel(archColor, repSmp, vec2f(u, w.y) / 0.6, 12, lo).g / 0.42; }
    { let r = room(w, n, normalize(g.camPos.xyz - w), d, false); pap = mix(pap, r.rgb * 0.55, r.a); }
    let edge3 = (fract(u / 0.115) - 0.5) * 2.0; s.n = normalize(n - TH * sign(edge3) * (1.0 - smoothstep(0.55, 1.0, abs(edge3))) * 0.9 * q.x * (1.0 - smoothstep(10.0, 24.0, d))); s.alb = mix(pap, bar, q.x); s.ao = 0.55 + 0.45 * q.x; return s; }
  if (m == 14 && textureDimensions(archColor).x > 1) {      // a street of worn flags, always a little wet: where the water lies it is dark and throws the lanterns back
    let U3 = vec3f(1.0, 0.0, 0.0); let V3 = vec3f(0.0, 0.0, 1.0); let turnQ = hash(floor(w.xz / 11.0)); var t = arch(s, 4, w.xz, vec2f(3.0, 3.0), U3, V3, w, n, d, 0.028, 1.35, 0.95); let high = textureSampleLevel(archColor, repSmp, w.xz / 3.0, 8, lodAt(d, 1.5)).a; let t3 = textureSampleLevel(archColor, repSmp, w.zx / 7.9 + 0.31, 8, lodAt(d, 7.9) + 1.0).rgb / 0.42;
    t.alb *= mix(vec3f(1.0), t3, 0.35); let damp2 = smoothstep(0.30, 0.78, vn(w.xz * 0.31 + 4.0) * 0.58 + vn(w.xz * 1.2) * 0.30 + (1.0 - high) * 0.34); let lowq = smoothstep(0.62, 0.90, damp2 + (1.0 - high) * 0.30);
    t.alb *= mix(vec3f(0.92), vec3f(0.46, 0.48, 0.52), damp2); t.rough = mix(t.rough * 0.85, 0.14, damp2 * 0.8 + lowq * 0.2); t.n = normalize(mix(t.n, n, lowq * 0.75)); return t;
  }
  if (m == 14) {      // a street of great flags, worn smooth and always a little wet: laid in courses, each stone its own shade, the joints dark between them
    let course = floor(w.z / 0.52); let p = vec2f(w.x / 0.84 + hash(vec2f(course, 3.0)) * 0.9, w.z / 0.52); let id = floor(p); let f = abs(fract(p) - 0.5) * 2.0; let far = smoothstep(14.0, 60.0, d); let e = 0.02 + d * 0.006;
    let gap = max(smoothstep(0.955 - e, 0.985, f.x), smoothstep(0.935 - e, 0.975, f.y)) * (1.0 - far); let own2 = hash(id + 5.0); let t = textureSampleLevel(surfColor, repSmp, w.xz / 1.9 + own2 * 3.0, 8, lodAt(d, 1.9));
    let damp2 = smoothstep(0.34, 0.72, vn(w.xz * 0.33 + 4.0) * 0.62 + vn(w.xz * 1.3) * 0.38); let tilt = (vec2f(hash(id + 1.0), hash(id + 2.0)) - 0.5) * 0.045 * (1.0 - far); let grit2 = (vec2f(vn(w.xz * 9.0), vn(w.xz * 9.0 + 31.0)) - 0.5) * 0.10 * (1.0 - far) * (1.0 - damp2 * 0.6);
    s.alb = col * (0.74 + 0.42 * own2) * mix(0.75, 1.25, t.a) * mix(1.0, 0.62, damp2) * (1.0 - 0.72 * gap); s.n = normalize(vec3f(tilt.x + grit2.x, 1.0, tilt.y + grit2.y)); s.rough = mix(0.44, 0.16, damp2) + 0.4 * gap; s.ao = 1.0 - 0.5 * gap; return s;
  }
  if (m == 13) {      // ice: smooth, deep, with cracks and trapped air lying at several depths under the face
    let v = normalize(g.camPos.xyz - w); var deep = 0.0; for (var i = 0; i < 3; i++) { let p = w - v * (0.10 + 0.24 * f32(i)); let c = abs(vn(vec2f(p.x * 1.7 + p.y * 0.9, p.z * 1.7 - p.y * 1.1) + f32(i) * 7.0) - 0.5); deep += (1.0 - smoothstep(0.0, 0.045, c)) * (0.5 - 0.13 * f32(i)); } let air = vn(vec2f(w.x + w.z, w.y * 0.6) * 2.3) * 0.5 + vn(vec2f(w.x - w.z, w.y) * 6.1) * 0.25;
    s.alb = col * (0.74 + 0.22 * air) + vec3f(0.20, 0.24, 0.26) * deep; s.rough = 0.16 + 0.22 * air; return s;
  }
  if (m >= 8) {                                                      // what the graphics chip made for itself (js/grain.js): bark, rushes, painted timber, bamboo
    var j = 7; var wide = 0.9; if (m == 8) { j = 0; wide = 1.0; } else if (m == 9) { j = 2; wide = 0.55; } else if (m == 10) { j = 4; wide = 1.3; } else if (m == 12) { j = 1; wide = 0.32; } let q = grainOf(j, uv, d, wide); s.alb = col * mix(1.0, q.tone, 0.95); s.n = normalize(n + (T * q.h.x + B * q.h.y) * select(0.9, 1.3, m == 8)); s.rough = q.rough; s.ao = min(1.0, 0.45 + 0.6 * q.tone); if (m == 10) { s.alb = mix(s.alb, vec3f(0.30, 0.23, 0.17) * q.tone * 1.3, smoothstep(0.80, 0.88, q.rough)); } return s; }
  s = lay(s, k, uv / tile, T, B, lodAt(d, tile), bump, tint);
  let h = vec2f(w.x + w.z * 0.7, w.z - w.x * 0.7);
  if (m == 2) { s.alb *= 0.90 + 0.20 * vn(h * 0.5); s.alb = mix(s.alb, s.alb * vec3f(0.78, 0.92, 0.70), smoothstep(0.45, 0.8, vn(h * 0.4)) * 0.55); }
  else if (m == 4) { let g1 = smoothstep(0.5, 0.78, vn(h * 0.8 + 3.0)) * clamp(n.y, 0.0, 1.0) * 0.7; if (g1 > 0.02) { s = mossy(s, w.xz, vec3f(1.0, 0.0, 0.0), vec3f(0.0, 0.0, 1.0), d, g1 * 1.25); } }
  else if (m == 6) { let c = fract(w.y * 3.3); s.alb *= 0.78 + 0.26 * smoothstep(0.0, 0.35, c); s.n = normalize(s.n + vec3f(0.0, 0.30, 0.0) * (1.0 - smoothstep(0.0, 0.3, c))); s.ao *= 0.7 + 0.3 * smoothstep(0.0, 0.25, c); }
  return s;
}
// Parallax occlusion: the line of sight is walked down into the surface's own heights, so that a stone hides what lies behind it. uv in tiles, deep in tiles, along: how the sight slants
struct Dug { uv: vec2f, shade: f32 };
fn dig(k: i32, uv: vec2f, along: vec2f, sunward: vec2f, deep: f32, lod: f32, steps: i32) -> Dug {
  let st = 1.0 / f32(steps); let dv = along * deep * st; var q = uv; var y = 1.0; var h = textureSampleLevel(surfColor, repSmp, q, k, lod).a; var was = 0.0;
  for (var i = 0; i < steps; i++) { if (y <= h) { break; } was = y - h; y -= st; q -= dv; h = textureSampleLevel(surfColor, repSmp, q, k, lod).a; }
  let over = max(h - y, 0.0); let f = over / max(over + was, 0.001); q += dv * f; y += st * f; var s = 1.0;
  if (steps > 9) { for (var i = 1; i < 4; i++) { let t = f32(i) * 0.25; let hh = textureSampleLevel(surfColor, repSmp, q + sunward * deep * t, k, lod).a; s = min(s, 1.0 - clamp((hh - y - t) * 3.5, 0.0, 0.6)); } }        // and its bumps shade each other
  return Dug(q, s);
}
fn soil(col: vec3f, w: vec3f, n0: vec3f, d: f32) -> Surf {                                           // the ground: turf, and whatever else lies here, one breaking through the other where its grain stands higher
  let uv = (w.xz - g.land.xy) / 180.0; let inside = uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0; var m: vec4f; var n = n0; var hollow = 0.5;      // m: earth, rock, pebbles, forest floor
  var rag = vn(w.xz * 1.7) - 0.5; if (!SLIM) { rag = (rag + 0.5) * 0.6 + vn(w.xz * 5.3) * 0.4 - 0.5; }
  let ro = 1.0 - smoothstep(0.62, 0.80, n0.y + rag * 0.16 - smoothstep(16.0, 40.0, w.y) * 0.22); m = vec4f(0.0, ro, 0.0, 1.0 - ro);
  if (inside) {
    let rim = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)); let known = smoothstep(0.004, 0.11, rim + rag * 0.03);      // what is known of the ground close by gives way over twenty paces to what is guessed of the ground beyond
    m = mix(m, textureSampleLevel(splatTex, linSmp, (uv * 240.0 + 0.5) / 241.0, 0.0), known); let e = textureSampleLevel(wornTex, linSmp, uv, 0.0); let sl = (e.rg - 0.5) / 0.35 * known;
    n = normalize(n0 / max(n0.y, 0.25) + vec3f(-sl.x, 0.0, -sl.y)); hollow = mix(0.5, e.b, known); m.g = max(m.g, e.a * 0.92 * known);
  }
  { let steep = 1.0 - smoothstep(0.66, 0.84, n0.y); m.g += m.a * steep * 0.7; m.a *= 1.0 - steep; }      // (leaves do not lie on a steep bank: laid from above they were drawn out into streaks)
  var k = 2; var t = m.r; var tile = 2.2; if (m.g > t) { k = 3; t = m.g; tile = 5.0; } if (m.b > t) { k = 4; t = m.b; tile = 1.9; } if (m.a > t) { k = 1; t = m.a; tile = 3.0; }
  let base = Surf(col, n, 0.9, 0.0, 1.0); let up = vec3f(0.0, 0.0, 1.0); let side = vec3f(1.0, 0.0, 0.0);
  var a = base; var b = base; let la = lodAt(d, 2.6);
  let ca = textureSampleLevel(surfColor, repSmp, w.xz / 2.6, 0, la); let ha = ca.a; var buv = w.xz; var T = side; var B = up;
  if (k == 3 && n0.y < 0.80) { B = vec3f(0.0, -1.0, 0.0); if (abs(n.x) > abs(n.z)) { buv = vec2f(w.z, -w.y * 1.2); T = up; } else { buv = vec2f(w.x, -w.y * 1.2); } }
  let lb = lodAt(d, tile); var alt = 0.0; var cuv = buv; var CT = T; var CB = B;                          // steep rock is laid from its two best sides, and blended where they meet
  if (k == 3) { let w3 = abs(n0); if (n0.y < 0.80) { cuv = w.xz; CT = side; CB = up; alt = smoothstep(0.62, 0.82, n0.y); } else { B = vec3f(0.0, 0.0, 1.0); } }
  var spot = buv / tile; var dug = 1.0; let white = smoothstep(0.52, 0.74, col.b) * smoothstep(-0.012, 0.03, col.b - col.r); let near = (1.0 - smoothstep(20.0, 34.0, d)) * (1.0 - smoothstep(0.1, 0.5, white));      // (under lasting snow nothing is dug: its cuts would show through as dark dashes)
  if (!SLIM && g.atm.z > 1.5 && t > 0.18 && near > 0.0) { let v = (g.camPos.xyz - w) / d; let l = normalize(g.sunDir.xyz); let up1 = max(dot(v, n0), 0.28); let q = dig(k, spot, vec2f(dot(v, T), dot(v, B)) / up1, vec2f(dot(l, T), dot(l, B)) / max(dot(l, n0), 0.3), select(select(0.045, 0.030, k == 1), 0.055, k == 4 || k == 3) * near, lb, select(8, 14, g.atm.z > 2.5)); spot = q.uv; dug = q.shade; }
  var cb = vec4f(0.42, 0.42, 0.42, 0.5); if (!SLIM || t > 0.12) { cb = textureSampleLevel(surfColor, repSmp, spot, k, lb); } let hb = cb.a; let f = smoothstep(0.36, 0.64, t + (hb - ha) * 0.34 + rag * 0.22);
  if (f < 1.0) { a = laid(base, ca, 0, w.xz / 2.6, side, up, la, 0.8, 0.75); } if (f > 0.0) { b = laid(base, cb, k, spot, T, B, lb, select(1.0, 1.5, k == 3 || k == 4), 0.95); }
  if (!SLIM && f > 0.0 && alt > 0.0) { let q = lay(base, k, cuv / tile, CT, CB, lb, 1.5, 0.95); b = Surf(mix(b.alb, q.alb, alt), normalize(mix(b.n, q.n, alt)), mix(b.rough, q.rough, alt), 0.0, mix(b.ao, q.ao, alt)); }
  var s = Surf(mix(a.alb, b.alb, f), normalize(mix(a.n, b.n, f)), mix(a.rough, b.rough, f), 0.0, mix(a.ao, b.ao, f)); s.ao *= 0.62 + 0.76 * hollow; s.alb *= 0.80 + 0.40 * hollow;
  s.ao *= mix(1.0, dug, f); s.alb *= mix(1.0, 0.5 + 0.5 * dug, f);
  if (!SLIM && k == 3 && f > 0.05 && d < 90.0) { let m1 = smoothstep(0.46, 0.74, vn(w.xz * 0.42 + 5.0) + (hb - 0.5) * 0.5) * smoothstep(0.45, 0.85, n0.y) * f * (1.0 - smoothstep(18.0, 28.0, w.y)); if (m1 > 0.02) { s = mossy(s, w.xz, side, up, d, m1); } }      // where rock lies level and damp, moss
  let by = 1.0 - smoothstep(0.35, 1.05, abs(w.y - ${(WATER_Y + 0.05).toFixed(2)})); if (!SLIM && by > 0.02 && d < 70.0 && m.b < 0.75) { let q = grainOf(6, w.xz, d, 2.1); let e = by * (1.0 - smoothstep(0.35, 0.75, m.b)) * (1.0 - smoothstep(0.3, 0.8, m.g)); s.alb *= mix(1.0, q.tone, e); s.n = normalize(s.n + (side * q.h.x + up * q.h.y) * 0.7 * e); }      // the river leaves its ripples in what it lays down
  let wet = 1.0 - smoothstep(${(WATER_Y + 0.02).toFixed(2)}, ${(WATER_Y + 0.42).toFixed(2)}, w.y + rag * 0.12); s.alb *= 1.0 - 0.42 * wet; s.rough = mix(s.rough, 0.30, wet * 0.8);
  let far = smoothstep(34.0, 80.0, d) * smoothstep(4.5, 10.0, w.y) * smoothstep(3.0, 16.0, max(max(-w.x, w.x - ${N}.0), max(-w.z, w.z - ${N}.0)));      // (never on the valley's own ground, which is looked down on from far off when building)
      // a mountainside seen from afar: gullies, woods lying in them, and snow that the ribs of rock come through
  if (far > 0.01) {
    let k2 = smoothstep(0.38, 0.62, abs(n0.x) / (abs(n0.x) + abs(n0.z) + 0.001)); var u = w.x; var h = 0.0; var du = 0.0;      // (nearer than the great peaks and covering more of the picture: two octaves do)
    if (k2 < 0.999) { let q = vec2f(warp(w.x, w.y), w.y * 0.034); let c = rib2(q); h += c * (1.0 - k2); du += (rib2(q + vec2f(0.142, 0.0)) - c) / 1.2 * (1.0 - k2); }
    if (k2 > 0.001) { let q = vec2f(warp(w.z + 91.0, w.y), w.y * 0.034); let c = rib2(q); h += c * k2; du += (rib2(q + vec2f(0.142, 0.0)) - c) / 1.2 * k2; if (k2 > 0.5) { u = w.z + 91.0; } }
    h = clamp(h * 1.2, 0.0, 1.0);
    let pale = smoothstep(0.66, 0.84, min(col.r, col.g)); var alb = s.alb;
    let bare = smoothstep(9.0, 22.0, w.y); alb = mix(alb, alb * vec3f(0.60, 0.62, 0.70) * (0.55 + 0.95 * h), bare * (1.0 - pale));
    let line = 31.0 + (vn(w.xz * 0.035) - 0.5) * 24.0 + (0.45 - h) * 14.0;
    let wood = (1.0 - smoothstep(line - 3.0, line + 4.0, w.y)) * smoothstep(0.40, 0.62, n0.y + (vn(w.xz * 0.16) - 0.5) * 0.4) * smoothstep(0.34, 0.56, vn(w.xz * 0.045 + 3.0) * 0.75 + (0.5 - h) * 0.5 + 0.12);
    if (wood > 0.01) { let firs = vn(w.xz * 0.62) * 0.65 + vn(w.xz * 1.45) * 0.35; alb = mix(alb, mix(vec3f(0.035, 0.085, 0.085), vec3f(0.15, 0.22, 0.12), smoothstep(0.28, 0.74, firs)), wood); }
    let rib = smoothstep(0.50, 0.66, h + (0.74 - n0.y) * 0.55 + (vn(vec2f(u * 0.8, w.y * 0.6)) - 0.5) * 0.3); alb = mix(alb, vec3f(0.17, 0.18, 0.23) * (0.75 + 0.6 * h), pale * rib * 0.92);
    s.alb = mix(s.alb, alb, far); s.ao *= mix(1.0, 0.70 + 0.55 * h, far); s.n = normalize(s.n - vec3f(1.0 - k2, 0.0, k2) * du * 3.2 * far * (1.0 - n0.y * n0.y * 0.7));
  }
  return s;
}
// Cook-Torrance: how much of the sun is thrown straight back (GGX), and how much of the sky (the split-sum, after Karis)
fn glint(n: vec3f, v: vec3f, l: vec3f, rough: f32, f0: vec3f) -> vec3f {
  let h = normalize(v + l); let nl = max(dot(n, l), 0.0); let nv = max(dot(n, v), 0.02); let nh = max(dot(n, h), 0.0); let a = max(rough * rough, 0.015); let a2 = a * a; let q = nh * nh * (a2 - 1.0) + 1.0;
  let V = 0.5 / max(mix(2.0 * nl * nv, nl + nv, a), 0.001); let s = a2 / (3.1416 * q * q) * V; return (f0 + (1.0 - f0) * pow(1.0 - max(dot(v, h), 0.0), 5.0)) * s / (1.0 + s * 0.3) * nl;      // (a low sun on a wet road shines, and does not burn a hole in the picture)
}
fn mirror(n: vec3f, v: vec3f, rough: f32, f0: vec3f) -> vec3f {
  let r = reflect(-v, n); let nv = max(dot(n, v), 0.0); let sky = mix(skyLight(vec3f(r.x, max(r.y, 0.03), r.z)), g.sky.rgb, rough * 0.75); let e = mix(g.ground.rgb * 0.55, sky, smoothstep(-0.35, 0.35, r.y));
  let q = rough * vec4f(-1.0, -0.0275, -0.572, 0.022) + vec4f(1.0, 0.0425, 1.04, -0.04); let k = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y; return e * (f0 * (-1.04 * k + q.z) + (1.04 * k + q.w));
}
// the sky's sheen on what is dull: nearly the same from every side, so on a phone it is not looked up
fn sheen(n: vec3f, v: vec3f, rough: f32, f0: vec3f) -> vec3f { if (SLIM && rough > 0.60) { let nv = max(dot(n, v), 0.0); return mix(g.ground.rgb * 0.55, g.sky.rgb, smoothstep(-0.35, 0.35, n.y)) * (f0 * (1.02 - 0.55 * rough) + 0.06 * (1.0 - rough) * (1.0 - nv)); } return mirror(n, v, rough, f0); }
${LAMPLOOK}
// The night sky: three depths of stars, the river of heaven (the pale band the old stories call a river) and now and then a falling star.
// starLayer: one star to a square of the sky at most. px is how wide a pixel is there, so that no star is thinner than one and none of them crawls
fn starLayer(q: vec2f, px: f32, rare: f32, size: f32, seed: f32) -> vec3f {
  let c = floor(q); let h = hash(c + seed); if (h < rare) { return vec3f(0.0); }
  let at = vec2f(hash(c + seed + 3.1), hash(c + seed + 7.7)) * 0.7 + 0.15; let k = hash(c + seed + 9.2);
  let own = size * (0.55 + 0.9 * hash(c + seed + 1.3)); let r = max(own, px * 0.85); let core = 1.0 - smoothstep(r * 0.25, r, length(fract(q) - at));
  let twinkle = 0.72 + 0.28 * sin(g.misc.x * (1.1 + 3.0 * hash(c + seed + 5.9)) + h * 60.0);
  let tint = mix(mix(vec3f(0.62, 0.74, 1.0), vec3f(1.0, 0.98, 0.95), smoothstep(0.0, 0.45, k)), vec3f(1.0, 0.78, 0.55), smoothstep(0.74, 1.0, k));
  return tint * core * twinkle * min(1.0, own * own / (r * r) + 0.35);
}
fn stars(d: vec3f) -> vec3f {
  let night = smoothstep(0.15, 0.85, g.sunDir.w); if (night <= 0.001 || d.y <= 0.0) { return vec3f(0.0); }
  let flat0 = d.xz / (d.y + 0.35); let a = g.misc.x * 0.0012; let q = vec2f(flat0.x * cos(a) - flat0.y * sin(a), flat0.x * sin(a) + flat0.y * cos(a));      // the whole sky turns, slowly
  let px = g.atm.x / (d.y + 0.35);
  var s = starLayer(q * 17.0, px * 17.0, 0.91, 0.055, 0.0) * 3.0 + starLayer(q * 41.0, px * 41.0, 0.87, 0.085, 41.0) * 1.5 + starLayer(q * 93.0, px * 93.0, 0.82, 0.12, 83.0) * 0.7;
  let off = dot(d, vec3f(0.447, 0.506, -0.737)); let cl = vn(q * 6.0 + 2.0) * 0.6 + vn(q * 15.0 + 4.0) * 0.4;
  let river = exp(-off * off * 20.0) * smoothstep(0.22, 0.85, cl) * (1.0 - 0.7 * smoothstep(0.48, 0.68, vn(q * 10.0 + 9.0)));      // lanes of dust lie along it
  if (river > 0.01) { s += vec3f(0.40, 0.45, 0.70) * river * 0.42 + starLayer(q * 140.0, px * 140.0, 0.68, 0.22, 131.0) * river * 1.5; }
  let n = floor(g.misc.x / 9.0); let u = fract(g.misc.x / 9.0) * 11.0;      // a falling star, most nights a few in a minute
  if (u < 1.0 && hash(vec2f(n, 3.0)) > 0.35) {
    let way = normalize(vec2f(hash(vec2f(n, 11.0)) - 0.5, hash(vec2f(n, 13.0)) - 0.5) + vec2f(0.001, 0.0)); let head = vec2f(hash(vec2f(n, 5.0)) - 0.5, hash(vec2f(n, 7.0)) - 0.5) * 1.7 + way * u * 0.65;
    let rel = q - head; let along = clamp(dot(rel, -way), 0.0, 0.24); s += vec3f(0.85, 0.92, 1.0) * (1.0 - smoothstep(0.0, max(0.006, px * 1.4), length(rel + way * along))) * (1.0 - along / 0.24) * sin(u * 3.14159) * 3.5;
  }
  return s * night * smoothstep(0.0, 0.16, d.y);
}
fn skyColor(d: vec3f) -> vec3f {
  let l = normalize(g.sunT.xyz); let dusk = g.misc.y; let night = g.sunDir.w; var col = skyLight(vec3f(d.x, max(d.y, 0.0), d.z)); col = mix(col, g.fog.rgb, (1.0 - smoothstep(-0.02, 0.10, d.y)) * (0.55 - 0.33 * dusk * (1.0 - night)));
  col *= mix(vec3f(1.0), vec3f(0.16, 0.19, 0.36), night * smoothstep(0.02, 0.42, d.y));      // overhead the night is deep indigo
  col += stars(d) * (1.0 - g.sunCol.w * 0.8);      // (little is seen of them while snow falls)
  let s = max(dot(d, select(l, normalize(g.sunDir.xyz), night > 0.5)), 0.0); let disc = g.sunCol.rgb * mix(vec3f(1.0), vec3f(1.0, 0.62, 0.36), smoothstep(0.16, 0.0, l.y) * (1.0 - night)); col += disc * (smoothstep(0.99955, 0.9998, s) * 7.0 + pow(s, 900.0) * (2.0 - 1.2 * dusk));
  let lit0 = g.glow.rgb * (1.0 - night) + g.sunCol.rgb * night * 0.35; let ls = normalize(vec3f(l.x, max(l.y, 0.02), l.z)); let toSun = max(dot(d, ls), 0.0);
  // a veil of ice very far up: combed out by the wind, first to catch the sun and last to lose it
  if (d.y > 0.015) {
    let q = d.xz / (d.y + 0.10) * 0.62 + vec2f(g.misc.x * 0.0016, g.misc.x * 0.0007); let bent = q + (vn(q * 0.8) - 0.5) * vec2f(1.3, -0.9); let r = vec2f(bent.x * 0.83 + bent.y * 0.56, bent.y * 0.83 - bent.x * 0.56);
    let c = vn(r * vec2f(1.1, 3.6)) * 0.52 + vn(r * vec2f(2.6, 11.0) + 5.0) * 0.30 + vn(r * vec2f(6.0, 27.0) + 13.0) * 0.18; let place = smoothstep(0.34, 0.70, vn(q * 0.55 + 60.0) + 0.10 * g.atm.y);
    let v = smoothstep(0.42, 0.86, c) * place * smoothstep(0.015, 0.16, d.y) * (1.0 - 0.75 * g.drift.w);
    if (v > 0.002) { let glint = 0.62 + 0.55 * pow(toSun, 5.0) + 0.9 * pow(toSun, 40.0); let e = lit0 * glint + skyLight(vec3f(0.0, 1.0, 0.0)) * 0.30; col = mix(col, e / (1.0 + dot(e, vec3f(0.3, 0.55, 0.15)) * 0.35), v * (0.62 - 0.40 * night)); }
  }
  if (g.atm.z > 1.5) { return col; }                                                                // (the clouds are marched, and laid over this)
  let p = d.xz / (max(d.y, 0.0) + 0.16) * 1.3 + vec2f(g.misc.x * 0.006, g.misc.x * 0.002); let c = vn(p) * 0.58 + vn(p * 2.3 + 7.0) * 0.30 + vn(p * 5.1) * 0.12;
  let toward = normalize(ls.xz + vec2f(0.0001)) * 0.16; let ahead = vn(p + toward) * 0.62 + vn((p + toward) * 2.3 + 7.0) * 0.38;      // how thick the cloud is on the side the sun comes from
  let m = smoothstep(0.50, 0.66, c) * smoothstep(0.0, 0.14, d.y); let open = clamp(0.62 + (c - ahead) * 3.4, 0.12, 1.0); let edge = 1.0 - smoothstep(0.52, 0.70, c);
  let e = lit0 * (open * 0.78 + edge * (0.25 + 1.3 * pow(toSun, 6.0))) + skyLight(vec3f(0.0, 1.0, 0.0)) * 0.38 + g.sky.rgb * mix(0.22, 0.12, night);
  return mix(col, e / (1.0 + dot(e, vec3f(0.3, 0.55, 0.15)) * 0.30), m * 0.92);
}
fn under(w: vec3f) -> bool { if (!EYE) { return false; } return g.camPos.y < ${WATER_Y.toFixed(2)} && w.y < ${(WATER_Y - 0.01).toFixed(2)}; }      // the mirror's eye is under the water, and sees only what stands above it
@fragment fn fs(i: VO) -> @location(0) vec4f { if (under(i.wpos)) { discard; } return vec4f(shade(i).rgb, select(distance(i.wpos, g.camPos.xyz), 2000.0, abs(kind() - 2.0) < 0.5)); }
@fragment fn fsBlend(i: VO) -> @location(0) vec4f { return shade(i); }
@fragment fn fsSlim(i: VO) -> @location(0) vec4f { return vec4f(shadeSlim(i).rgb, distance(i.wpos, g.camPos.xyz)); }
@fragment fn fsSlimBlend(i: VO) -> @location(0) vec4f { return shadeSlim(i); }
@fragment fn fsSky(i: VO) -> @location(0) vec4f { if (g.cold.z > 0.5) { return vec4f(drowned(vec3f(0.0), i.wpos, true), 2000.0); } return vec4f(skyColor(normalize(i.wpos - g.camPos.xyz)), 2000.0); }
@fragment fn fsSlimMirror(i: VO) -> @location(0) vec4f { if (under(i.wpos)) { discard; } if (abs(kind() - 2.0) < 0.5) { return vec4f(skyColor(normalize(i.wpos - g.camPos.xyz)), 2000.0); } return vec4f(shadeSlim(i).rgb, distance(i.wpos, g.camPos.xyz)); }
// the great peaks: seen from very far, so their stone and snow are worked out here and not in the mesh. Ribs of rock run down between gullies, and the snow lies in the gullies and on whatever is flat enough
// Ridged noise that keeps its crests sharp: each finer octave is laid on where the coarser one stood high
fn crag(q: vec2f) -> f32 {
  var p = q; var s = 0.0; var a = 0.56; var w = 1.0;
  for (var i = 0; i < 4; i++) { var r = 1.0 - abs(2.0 * vn(p) - 1.0); r *= r; s += r * a * w; w = clamp(r * 1.8, 0.3, 1.0); p = vec2f(p.x * 2.03 + p.y * 0.21, p.y * 2.17 - p.x * 0.19) + 19.7; a *= 0.52; }
  return s;
}
// the face of a great mountain. u runs across the slope and y up it: gullies and spurs run down, much finer across than down, and wander as they go
fn warp(u: f32, y: f32) -> f32 { return (u + y * 0.16 + (vn(vec2f(u * 0.05, y * 0.06)) - 0.5) * 7.0 + (vn(vec2f(u * 0.21, y * 0.24) + 7.0) - 0.5) * 3.2) * 0.118; }
// (the two broadest octaves alone: enough to say which way the stone lies, at half the price)
fn rib2(q: vec2f) -> f32 { var a = 1.0 - abs(2.0 * vn(q) - 1.0); a *= a; var b = 1.0 - abs(2.0 * vn(vec2f(q.x * 2.03 + q.y * 0.21, q.y * 2.17 - q.x * 0.19) + 19.7) - 1.0); return a * 0.56 + b * b * 0.29 * clamp(a * 1.8, 0.3, 1.0); }
// x: how high the stone stands here; y, z: how that changes across and up
fn lie(u: f32, y: f32) -> vec3f { let q = vec2f(warp(u, y), y * 0.034); let c = rib2(q); return vec3f(crag(q), (rib2(q + vec2f(0.165, 0.0)) - c) / 1.4, (rib2(q + vec2f(0.0, 0.048)) - c) / 1.4); }
fn peak(col: vec3f, w: vec3f, n0: vec3f, d: f32) -> Surf {      // w: the place in the mountains' own reckoning (they go with the wayfarer, and their stone must go with them)
  let k = smoothstep(0.38, 0.62, abs(n0.x) / (abs(n0.x) + abs(n0.z) + 0.001)); var f = vec3f(0.0); var u = 0.0;
  if (k < 0.999) { f += lie(w.x, w.y) * (1.0 - k); u = w.x; }
  if (k > 0.001) { f += lie(w.z + 91.0, w.y) * k; if (k > 0.5) { u = w.z + 91.0; } }
  var h = f.x; var du = f.y; let dv = f.z;
  let steep = 1.0 - n0.y * n0.y * 0.8;
  let close = 1.0 - smoothstep(45.0, 130.0, d); if (close > 0.01) { let a = crag(vec2f(u * 0.55, w.y * 0.32)); h += (a - 0.5) * 0.35 * close; du += (crag(vec2f((u + 0.4) * 0.55, w.y * 0.32)) - a) * 1.1 * close; }      /* near to, there is finer stone in the stone */
  let n = normalize(n0 - vec3f(1.0 - k, 0.0, k) * du * 6.0 * steep - vec3f(0.0, 1.0, 0.0) * dv * 3.0 * steep);
  // what the wind does to snow on a steep face: narrow flutes that run straight down it, close together
  let fu = u * 0.36 + (vn(vec2f(u * 0.06, w.y * 0.05)) - 0.5) * 5.0 + w.y * 0.03; let fl = vec2f(vn(vec2f(fu, w.y * 0.028)), vn(vec2f(fu + 0.22, w.y * 0.028)));
  // bare stone: dark slate and warm grey in beds that lie nearly level
  let bed = vn(vec2f(u * 0.014, (w.y + vn(vec2f(u * 0.05, w.y * 0.02)) * 9.0) * 0.19));
  var rock = mix(vec3f(0.085, 0.10, 0.145), vec3f(0.30, 0.27, 0.27), smoothstep(0.22, 0.80, h * 0.75 + bed * 0.45 - 0.12));
  rock *= 0.82 + 0.30 * vn(vec2f(u * 0.9, w.y * 0.75) + 2.0) + 0.42 * smoothstep(0.55, 0.80, vn(vec2f(u * 0.03 + 4.0, (w.y + vn(vec2f(u * 0.07, w.y * 0.04)) * 9.0) * 0.36)));      // (and level beds cross the gullies)
  // below the tree line, dark woods, speckled with the points of the firs and ragged at the top
  let line = 36.0 + (vn(w.xz * 0.035) - 0.5) * 30.0 + (h - 0.45) * 16.0;
  let wood = (1.0 - smoothstep(line - 4.0, line + 5.0, w.y)) * smoothstep(0.30, 0.55, n0.y + (vn(vec2f(u * 0.11, w.y * 0.09)) - 0.5) * 0.35);
  var firs = 0.5; if (wood > 0.01) { firs = vn(vec2f(u * 0.62, w.y * 0.40)) * 0.65 + vn(vec2f(u * 1.45, w.y * 0.95)) * 0.35; rock = mix(rock, mix(vec3f(0.030, 0.075, 0.085), vec3f(0.125, 0.19, 0.11), smoothstep(0.30, 0.74, firs * 0.7 + vn(w.xz * 0.028 + 3.0) * 0.45)), wood); }
  // snow: it lies in the gullies and on whatever is flat enough, and the ribs of rock stand dark through it
  let speck = vn(vec2f(u * 1.9, w.y * 1.7) + 5.0); let grit = vn(vec2f(u * 0.85, w.y * 0.95)) - 0.5 + (speck - 0.5) * 0.6;      // the ragged edge of it
  let ledge = smoothstep(0.55, 0.80, vn(vec2f(u * 0.045, (w.y + vn(vec2f(u * 0.09, w.y * 0.05)) * 11.0) * 0.30)));      // snow lodges on the ledges, in thin level lines
  let snow = smoothstep(62.0, 70.0, w.y + (0.5 - h) * 34.0 + (vn(vec2f(u * 0.31, w.y * 0.23)) - 0.5) * 13.0 + grit * 9.0 + ledge * 9.0) * smoothstep(0.0, 0.055, n0.y - 0.36 + (0.46 - h) * 0.62 + (vn(vec2f(u * 0.55, w.y * 0.14)) - 0.5) * 0.24 + grit * 0.17 + ledge * 0.16 + smoothstep(105.0, 185.0, w.y) * 0.16);
  // where the wind has scoured it the snow is only a dusting: the stone shows through it grain by grain, so that no edge is a cut edge
  let dust = smoothstep(62.0, 78.0, w.y) * smoothstep(0.34, 0.72, speck * 0.55 + (0.62 - h) * 0.45 + ledge * 0.35 + grit * 0.25 + n0.y * 0.30) * 0.62;
  let white = mix(vec3f(0.70, 0.79, 0.98), vec3f(0.99, 0.985, 0.975), smoothstep(0.18, 0.62, h * 0.7 + fl.x * 0.3));
  let shade = mix(0.62 + 0.62 * h, 0.55 + 0.9 * firs, wood);
  let lies = max(snow * (0.90 + 0.10 * smoothstep(0.2, 0.5, speck)), dust); let flute = (fl.y - fl.x) * steep * snow;
  let nw = normalize(mix(n, n0, 0.18) - vec3f(1.0 - k, 0.0, k) * (flute * 2.2));
  return Surf(mix(rock, white, lies), normalize(mix(n, nw, snow)), 0.9, 0.0, mix(shade, 0.72 + 0.34 * h + 0.14 * (fl.x - 0.5) * steep, lies));
}
// Light on a fibre of hair, after Marschner and others (2003), in the plain form that games use: it leaves a fibre by three paths. R glances off its outside: the colour of the
// light, and thrown a little to one side of where a mirror would throw it, because the fibre's scales are tilted. TRT goes in, off the far wall and out again: the hair's own colour,
// broader, and thrown to the other side. TT goes straight through: seen when the light is behind the hair. t: the way the strand runs; jit: a small number of this strand's own.
fn fibre(t: vec3f, v: vec3f, l: vec3f, alb: vec3f, jit: f32) -> vec3f {
  let sl = dot(t, l); let sv = dot(t, v); let cl = sqrt(max(1.0 - sl * sl, 0.0)); let cv = sqrt(max(1.0 - sv * sv, 0.0));
  let cphi = clamp((dot(l, v) - sl * sv) / max(cl * cv, 0.001), -1.0, 1.0); let ch = sqrt(0.5 + 0.5 * cphi);      // the turn about the fibre from the light to the eye, and the cosine of half of it
  let cd = cos(0.5 * abs(asin(clamp(sv, -1.0, 1.0)) - asin(clamp(sl, -1.0, 1.0)))); let fr = 0.047 + 0.953 * pow(1.0 - cd * ch, 5.0); let x = sl + sv + jit;
  let r = exp(-(x + 0.11) * (x + 0.11) / 0.0265) * 3.47 * 0.11 * ch * fr;
  let trt = exp(-(x - 0.19) * (x - 0.19) / 0.106) * 1.73 * exp(3.4 * (cphi - 1.0)) * (1.0 - fr) * (1.0 - fr) * 0.40 * pow(max(alb, vec3f(0.002)), vec3f(0.8 / max(cd, 0.3)));
  let tt = exp(-(x - 0.05) * (x - 0.05) / 0.0098) * 5.7 * exp(-3.6 * (cphi + 1.0)) * (1.0 - fr) * (1.0 - fr) * pow(max(alb, vec3f(0.002)), vec3f(0.45 / max(cd, 0.3)));
  return (vec3f(r) + trt + tt) / max(cd * cd, 0.12) * cl;
}
// ---- The same things as shade(), made short, for phones and tablets: every surface is one look at its picture, by a table and not by a chain of questions; bumps only underfoot; no mirror of the sky in what is dull.
// A chip gives every pixel room for the largest thing its shader might do, so a short shader is quicker even where the long one would have skipped the rest (docs/adr/0085)
// kind of material -> which picture (of archColor: the number; of surfColor: 100 and the number; none: -1), metres it covers, how much of its colour it gives, how rough
const WARES = array<vec4f, 28>(vec4f(-1.0, 1.0, 0.0, 0.86), vec4f(-1.0, 1.0, 0.0, 0.86), vec4f(105.0, 1.7, 0.9, 0.95), vec4f(4.0, 1.0, 0.62, 0.72), vec4f(108.0, 1.5, 0.9, 0.9), vec4f(6.0, 2.6, 0.75, 0.9), vec4f(10.0, 1.3, 1.0, 0.55), vec4f(102.0, 2.1, 0.9, 0.95), vec4f(-1.0, 1.0, 1.0, 0.9), vec4f(-1.0, 1.0, 1.0, 0.9),
  vec4f(14.0, 1.05, 0.35, 0.42), vec4f(-1.0, 1.0, 1.0, 0.8), vec4f(-1.0, 1.0, 1.0, 0.5), vec4f(-1.0, 1.0, 0.6, 0.2), vec4f(8.0, 3.0, 0.95, 0.34), vec4f(4.0, 0.9, 0.7, 0.7), vec4f(-1.0, 1.0, 0.0, 0.8), vec4f(2.0, 1.9, 0.92, 0.85), vec4f(0.0, 3.3, 0.95, 0.88), vec4f(12.0, 0.42, 0.8, 0.9), vec4f(30.0, 2.8, 0.95, 0.95), vec4f(18.0, 1.0, 1.0, 0.85), vec4f(22.0, 1.0, 1.0, 0.8), vec4f(16.0, 1.0, 1.0, 0.8), vec4f(24.0, 1.0, 1.0, 0.4), vec4f(26.0, 1.5, 0.9, 0.62), vec4f(28.0, 1.5, 0.62, 0.8), vec4f(-1.0, 1.0, 0.0, 0.9));
var<private> given: vec4f = vec4f(-1.0, 0.0, 1.0, 0.0); var<private> givenShine: vec3f;      // a surface that is known already (js/models3d.js): how rough, how much it shines of itself, how open to the sky
fn shadeSlim(i: VO) -> vec4f {
  let n0 = normalize(i.n); let l = normalize(g.sunDir.xyz); let toEye = g.camPos.xyz - i.wpos; let away = length(toEye); let v = toEye / away; let ground = kind() > 2.5 && kind() < 3.5; let w = i.wpos; var n = n0; var emis = 0.0; var glow = 0.0; var shine = vec3f(2.7, 1.02, 0.19);
  if (CUT && !ground && g.hero.w > 0.0 && w.y > g.hero.y + 2.5) { let toH = g.hero.xyz + vec3f(0.0, 0.9, 0.0) - g.camPos.xyz; let t = dot(w - g.camPos.xyz, toH) / dot(toH, toH); if (t > 0.0 && t < 0.98 && hash(floor(i.pos.xy)) < (1.0 - smoothstep(g.hero.w * 0.45, g.hero.w, length(w - g.camPos.xyz - toH * t))) * 0.92) { discard; } }
  var alb = i.col; var rough = 0.9; var ao = 1.0; var sway = 0.0; var pale = 0.0; let snow = g.sunCol.w; let autumn = g.sky.w; let heat = meltAt(w.xz);
  if (given.x >= 0.0) { rough = given.x; emis = given.y; ao = given.z; shine = givenShine; let lie = snow * (1.0 - smoothstep(0.04, 0.62, heat)) * 0.9 * smoothstep(0.35, 0.8, n.y); alb = mix(alb, g.snowA.rgb, lie); emis *= 1.0 - lie; }
  else if (ground) {
    let uv = (w.xz - g.land.xy) / 180.0; var m = vec4f(0.0, 1.0 - smoothstep(0.60, 0.80, n0.y), 0.0, 0.25); let rag = vn(w.xz * 1.7) - 0.5; if (uv.x > 0.01 && uv.x < 0.99 && uv.y > 0.01 && uv.y < 0.99) { m = textureSampleLevel(splatTex, linSmp, (uv * 240.0 + 0.5) / 241.0, 0.0); let e = textureSampleLevel(wornTex, linSmp, uv, 0.0); let sl = (e.rg - 0.5) / 0.35; n = normalize(n0 / max(n0.y, 0.25) + vec3f(-sl.x, 0.0, -sl.y)); ao = 0.72 + 0.56 * e.b; m.g = max(m.g, e.a * 0.9); }
    var k = 2; var t = m.r; var tile = 2.2; if (m.g > t) { k = 3; t = m.g; tile = 5.0; } if (m.b > t) { k = 4; t = m.b; tile = 1.9; } if (m.a > t) { k = 1; t = m.a; tile = 3.0; } var q = w.xz; if (k == 3 && n0.y < 0.80) { q = select(vec2f(w.x, -w.y * 1.2), vec2f(w.z, -w.y * 1.2), abs(n0.x) > abs(n0.z)); }
    let turf = textureSampleLevel(surfColor, repSmp, w.xz / 2.6, 0, lodAt(away, 2.6)); let near = textureSampleLevel(surfColor, repSmp, q / tile, k, lodAt(away, tile)); let broad = textureSampleLevel(surfColor, repSmp, q.yx / (tile * 7.3) + 0.37, k, lodAt(away, tile * 7.3)); let other = mix(near, (near + broad) * 0.5, smoothstep(14.0, 60.0, away)); let f = smoothstep(0.36, 0.64, t + (other.a - turf.a) * 0.34 + rag * 0.25); alb *= mix(mix(vec3f(1.0), turf.rgb / 0.42, 0.75), other.rgb / 0.42, f) * (0.88 + 0.24 * vn(w.zx * 0.31 + 5.0));
    if (away < 17.0) { let d = textureSampleLevel(surfDetail, repSmp, select(w.xz / 2.6, q / tile, f > 0.5), select(0, k, f > 0.5), lodAt(away, 2.6)); let h = (d.rg * 255.0 - 128.0) / 127.0; if (n0.y > 0.75) { n = normalize(n + vec3f(h.x, 0.0, h.y) * 0.9 * smoothstep(17.0, 11.0, away)); } ao *= mix(1.0, d.a, smoothstep(17.0, 11.0, away)); }
    let wet = 1.0 - smoothstep(${(WATER_Y + 0.02).toFixed(2)}, ${(WATER_Y + 0.42).toFixed(2)}, w.y); alb *= (1.0 - 0.42 * wet) * mix(0.55, 1.0, contact(w.xz)); let lum = dot(alb, vec3f(0.3, 0.6, 0.1)); alb = mix(alb, lum * vec3f(1.25, 1.02, 0.60), autumn * 0.5);
    pale = smoothstep(0.52, 0.74, i.col.b) * smoothstep(-0.012, 0.03, i.col.b - i.col.r); if (pale > 0.01) { let h = clamp(other.a * 0.6 + vn(w.xz * 0.19 + w.y * 0.11) * 0.7, 0.0, 1.0); alb = mix(alb, mix(vec3f(0.17, 0.175, 0.20), vec3f(0.38, 0.36, 0.34), h), pale); }
    let own = max(g.cold.x, pale); let lie = own * (1.0 - smoothstep(0.04, 0.62, heat)) * smoothstep(0.50, 0.80, mix(n.y, n0.y, 0.5) + rag * 0.16 + (vn(w.xz * 0.13 + 4.0) - 0.5) * 0.24 * pale) * step(${(WATER_Y + 0.05).toFixed(2)}, w.y); if (lie > 0.01) { alb = mix(alb, mix(g.snowA.rgb, g.snowB.rgb, g.snowB.w), lie * 0.94); ao = mix(ao, 1.0, lie); rough = 0.6; n = normalize(mix(n, n0, lie * 0.6)); }
    if (g.cold.y > 0.5 && away < 16.0) { let e = 0.055 / 51.2; let u = w.xz / 51.2; let sand = smoothstep(0.50, 0.66, i.col.r) * smoothstep(0.10, 0.22, i.col.r - i.col.b); let soft = max(lie, sand * 0.8); if (soft > 0.15) { let p = textureSampleLevel(printTex, repSmp, u, 0.0).r; let px = textureSampleLevel(printTex, repSmp, u + vec2f(e, 0.0), 0.0).r - p; let pz = textureSampleLevel(printTex, repSmp, u + vec2f(0.0, e), 0.0).r - p; n = normalize(n + vec3f(px, 0.0, pz) * 5.0 * soft); alb *= mix(vec3f(1.0), vec3f(0.50, 0.50, 0.55), p * soft); } }
    if (w.y < ${(WATER_Y + 0.05).toFixed(2)}) { let t2 = g.misc.x; let u = w.xz + l.xz * 0.3; var net = 1.0 - smoothstep(0.0, 0.11, abs(vn(u * 1.9 + vec2f(t2 * 0.32, t2 * 0.5)) - vn(u.yx * 2.1 - vec2f(t2 * 0.38, t2 * 0.21) + 4.0))); alb *= 1.1 + net * net * 0.9 * (1.0 - g.camPos.w); }
  } else if (i.a > -1.5) {      // leaves, paper, whatever is only coloured
    sway = select(max(i.a, 0.0), 0.0, kind() > 3.5); if (kind() > 3.5) { glow = step(0.3, i.a - floor(i.a + 0.2)); } else if (i.a < 0.0 && i.a > -1.1) { emis = -i.a; } else if (i.a <= -1.1) { glow = 1.0; } let bark = i.a >= 0.0 && i.a < 0.42 && i.col.r > i.col.g * 1.17 && i.col.r < 0.42; if (bark) { alb *= 0.72 + 0.5 * vn(vec2f((w.x + w.z) * 7.0, w.y * 1.6)); } rough = select(0.9, 0.62, sway > 0.0 && !bark);
    if (sway > 0.0) { let h = hash(floor(w.xz * 5.0) + floor(w.y * 5.0)); let lum = dot(alb, vec3f(0.3, 0.6, 0.1)); if (abs(i.a - 0.55) < 0.004) { if (CUT && h < snow * 0.88) { discard; } alb = mix(mix(lum * vec3f(0.62, 0.92, 0.42), alb, g.ground.w), lum * vec3f(1.45, 0.62, 0.22), autumn); } else if (i.a >= 0.45) { if (CUT && h < snow * 0.5) { discard; } alb = mix(mix(alb, lum * vec3f(1.30, 0.95, 0.36), autumn * 0.65), lum * vec3f(0.85, 0.80, 0.70), snow * 0.6); } else { alb = mix(alb, g.snowA.rgb * 0.985, snow * 0.45 * clamp(n.y, 0.0, 1.0)); } }
  } else if (i.a < -39.0) { let p = w - o.model[3].xyz; let h = crag(vec2f((p.x + p.z) * 0.10, p.y * 0.05)); alb = mix(mix(vec3f(0.10, 0.11, 0.15), vec3f(0.34, 0.32, 0.32), h), vec3f(0.82, 0.87, 0.95), smoothstep(0.35, 0.62, n0.y + (0.5 - h) * 0.5)); ao = 0.6 + 0.5 * h; }
  else {
    let m = clamp(i32(round(-i.a)), 0, 27); let an = abs(n0); let side = an.x > an.z; let flatU = an.y > 0.72; let f = fract(-i.a); var P = vec2f(select(w.x, w.z, side), -w.y); var T = select(vec3f(1.0, 0.0, 0.0), vec3f(0.0, 0.0, 1.0), side); if (flatU) { P = w.xz; T = vec3f(1.0, 0.0, 0.0); }
    let way = select(select(0, 3, f > 0.28 && f < 0.42), 1, f > 0.1 && f <= 0.28); if (m == 3 || m == 10 || m == 17) { let along = select(select(w.y, w.z, way == 3), w.x, way == 1); let across = select(select(select(w.x, w.z, side), select(w.y, w.x, flatU), way == 3), select(w.y, w.z, flatU), way == 1); P = vec2f(across, along * 0.5); }
    if (m == 6 && !(an.y < 0.34)) { let dir = normalize(vec3f(n0.x, 0.0, n0.z) + vec3f(0.0001, 0.0, 0.0)); P = vec2f(dot(w.xz, vec2f(-dir.z, dir.x)), dot(w.xz, dir.xz) * 1.22); } if (m >= 21 && m <= 24) { P = i.col.rg; alb = vec3f(0.42); }
    let c = WARES[m]; rough = c.w; var tone = vec4f(0.42, 0.42, 0.42, 0.5); let there = textureDimensions(archColor).x > 1; if (c.x >= 99.0 || (c.x >= 0.0 && !there)) { tone = textureSampleLevel(surfColor, repSmp, P / c.y, i32(select(6.0, c.x - 100.0, c.x >= 99.0)), lodAt(away, c.y)); } else if (c.x >= 0.0) { tone = textureSampleLevel(archColor, repSmp, P / c.y, i32(c.x), max(log2(away * g.atm.x * f32(textureDimensions(archColor).x) / c.y) - 0.3, 0.0)); } else if (c.z > 0.5) { tone = vec4f(vec3f(0.42 * (0.70 + 0.60 * vn(P * vec2f(7.0, 1.6)))), 0.5); }
    alb *= mix(vec3f(1.0), tone.rgb / 0.42, c.z); ao = 0.80 + 0.34 * tone.a;
    if (m == 15) { let q = koshi(w, n0, away); let pap = vec3f(0.62, 0.55, 0.40) * 0.8; alb = mix(pap, alb, q.x); emis = (1.0 - q.x) * q.y * 0.9; } else if (m == 16) { emis = (0.36 + 0.44 * clamp(dot(n0, v), 0.0, 1.0)); } else if (m == 27) { let rm = room(w, n0, v, away, true); alb = rm.rgb * 0.5; shine = rm.rgb * rm.rgb * vec3f(2.3, 1.75, 1.05) + rm.rgb * 0.22; emis = 0.95 * rm.a; }
    if (m == 4 || m == 18 || m == 26) { alb = mix(alb, vec3f(0.23, 0.29, 0.13) * (0.7 + 0.6 * tone.a), smoothstep(0.52, 0.80, vn(P * 0.8 + 3.0)) * clamp(n0.y + 0.15, 0.0, 1.0) * 0.6); }
    let lie = snow * (1.0 - smoothstep(0.04, 0.62, heat)) * 0.9 * smoothstep(0.35, 0.8, n.y); alb = mix(alb, mix(g.snowA.rgb, g.snowB.rgb, g.snowB.w * 0.6), lie);
  }
  let soak = g.wx.y; var pd = 0.0; if (soak > 0.01 && w.y > ${(WATER_Y + 0.05).toFixed(2)}) { let open = soak * mix(0.30, 1.0, smoothstep(0.10, 0.75, n0.y)); alb *= 1.0 - 0.32 * open; rough = mix(rough, 0.36, open * 0.75); if (n0.y > 0.97 && (ground || i.a <= -1.5)) { pd = smoothstep(0.57, 0.71, vn(w.xz * 0.46 + 3.0)) * open; alb *= 1.0 - 0.36 * pd; rough = mix(rough, 0.07, pd); n = normalize(mix(n, n0, pd)); } }
  let sun = shadow(w, n0, i.pos.xy) * cloud(w.xz); let lit = clamp((dot(n, l) + 0.3) / 1.3, 0.0, 1.0) * sun; var amb = mix(mix(g.ground.rgb, g.sky.rgb, n.y * 0.5 + 0.5), skyOn(n), select(0.0, 0.55, g.atm.z > 1.5)) * mix(vec3f(0.86, 0.93, 1.10), vec3f(1.0), lit) * ao;
  var col = alb * (amb + g.sunCol.rgb * lit); if (rough < 0.70) { let f0 = vec3f(0.04 + 0.16 * pd); let k = select(1.0, 0.4, sway > 0.0); col += glint(n, v, l, rough, f0) * g.sunCol.rgb * sun * 1.5 * k; if (rough < 0.45) { col += mirror(n, v, rough, f0) * ao; } } else { col += g.sky.rgb * 0.02 * ao; }
  if (sway > 0.0) { col += alb * g.sunCol.rgb * sway * 0.22 * pow(max(dot(-v, l), 0.0), 2.0) * lit; }
  let lv = g.lamp.xyz - w; let la = clamp(1.0 - length(lv) / max(g.lamp.w, 0.01), 0.0, 1.0); col += alb * g.lampCol.rgb * la * la * (0.45 + 0.55 * clamp(dot(n, normalize(lv + vec3f(0.0, 0.0001, 0.0))), 0.0, 1.0)); if (lamps.n.x > 0.5) { col += lampsOn(w, n, v, alb, max(rough, 0.4), vec3f(0.04)); }
  col = mix(mix(col, shine, emis * g.misc.y), i.col * 2.4, glow); return vec4f(fogged(mix(grade(col), o.tint.rgb, o.tint.a), w), o.params.x);
}
fn shade(i: VO) -> vec4f {
  if (abs(kind() - 2.0) < 0.5) { if (g.cold.z > 0.5) { return vec4f(drowned(vec3f(0.0), i.wpos, true), 1.0); } return vec4f(skyColor(normalize(i.wpos - g.camPos.xyz)), 1.0); }
  let n0 = normalize(i.n); let l = normalize(g.sunDir.xyz); let toEye = g.camPos.xyz - i.wpos; let away = length(toEye); farOff = away; let v = toEye / away; let rich = g.atm.z > 0.5;
  var sway = max(i.a, 0.0); var emis = 0.0; var glow = 0.0; var shine = vec3f(2.7, 1.02, 0.19);      // (shine: the colour of what is lit from within)
  if (i.a < 0.0 && i.a > -1.1) { emis = -i.a; } else if (i.a <= -1.1 && i.a > -1.5) { glow = 1.0; }
  if (i.a <= -15.5 && i.a > -16.5 && kind() < 0.5) { let rib = 0.80 + 0.20 * smoothstep(0.10, 0.45, abs(fract(i.wpos.y * 17.0) - 0.5)); let nv = clamp(dot(n0, v), 0.0, 1.0); emis = mix(rib, 0.92, smoothstep(10.0, 26.0, away)) * (0.34 + 0.44 * nv) * (0.95 + 0.05 * sin(g.misc.x * 2.3 + i.wpos.x * 3.0 + i.wpos.z * 1.7)); }
  if (i.a < -26.5 && i.a > -27.5 && kind() < 0.5) { let rm = room(i.wpos, n0, v, away, true); if (rm.a > 0.5) { shine = rm.rgb * rm.rgb * vec3f(2.3, 1.75, 1.05) + rm.rgb * 0.22; } else { shine = vec3f(1.3, 0.52, 0.12); } emis = 0.95; }      // an open door
  if (i.a < -14.5 && i.a > -15.5 && kind() < 0.5) { let q = koshi(i.wpos, n0, away); let v4 = v / max(abs(dot(v, n0)), 0.35); let back = koshi(i.wpos - v4 * 0.05, n0, away); let rm = room(i.wpos, n0, v, away, false); if (rm.a > 0.5) { shine = rm.rgb * rm.rgb * vec3f(2.3, 1.75, 1.05) + rm.rgb * 0.22; emis = (1.0 - q.x) * 0.92; } else { emis = (1.0 - q.x) * q.y * (1.0 - 0.45 * back.x * (1.0 - smoothstep(9.0, 20.0, away))); } }
  if (kind() > 3.5) { sway = 0.0; emis = 0.0; glow = step(0.3, i.a - floor(i.a + 0.2)); }   // a person: no wind; parts tagged .4 or .7 are self-lit
  if (CUT && kind() < 0.5 && g.hero.w > 0.0 && i.wpos.y > g.hero.y + 2.5) {                 // whatever stands between the camera and the hero is stippled away
    let toH = g.hero.xyz + vec3f(0.0, 0.9, 0.0) - g.camPos.xyz; let toF = i.wpos - g.camPos.xyz; let t = dot(toF, toH) / dot(toH, toH);
    if (t > 0.0 && t < 0.98) { let d = length(toF - toH * t); if (hash(floor(i.pos.xy)) < (1.0 - smoothstep(g.hero.w * 0.45, g.hero.w, d)) * 0.92) { discard; } }
  }
  var sf: Surf;
  if (kind() > 3.5) { sf = Surf(i.col, n0, select(0.82, skinRough, skinRough >= 0.0), skinMetal, 1.0); }
  else if (kind() > 2.5 && rich) { sf = soil(i.col, i.wpos, n0, away); }
  else if (rich && i.a < -39.0) { sf = peak(i.col, i.wpos - o.model[3].xyz, n0, away); }
  else if (rich) { let bark = i.a >= 0.0 && i.a < 0.42 && i.col.r > i.col.g * 1.17 && i.col.r < 0.42; sf = built(i.col, select(i.a, -8.0, bark), i.wpos, n0, away); if (i.a > 0.0 && !bark) { sf.rough = 0.62; } }
  else { sf = Surf(matDetail(i.col, select(i.a, 0.0, i.a < -39.0), i.wpos, n0), n0, 0.9, 0.0, 1.0); }
  var n = sf.n;
  let wrap = clamp((dot(n, l) + 0.3) / 1.3, 0.0, 1.0); let sun = shadow(i.wpos + l * select(0.0, 0.22, dot(hairT, hairT) > 0.25), n0, i.pos.xy) * cloud(i.wpos.xz);      /* (hair looks for its shade a little way toward the sun: its own cards would lie on it in blocks) */
  let lit = wrap * sun; let isHair = dot(hairT, hairT) > 0.25; var litD = lit; if (isHair) { let tl = dot(hairT, l); litD = mix(wrap, sqrt(max(1.0 - tl * tl, 0.0)), 0.5) * sun; }      // (a fibre is lit most when the light is square to it, whichever way its card happens to face)
  var amb = mix(g.ground.rgb, g.sky.rgb, n.y * 0.5 + 0.5); if (g.atm.z > 1.5) { amb = mix(amb, skyOn(n), 0.60); }      // the sky as it is, gathered from every side
  amb *= mix(vec3f(0.86, 0.93, 1.10), vec3f(1.0), lit);
  var alb = sf.alb; let open0 = amb; amb *= sf.ao; let below = i.wpos.y < ${(WATER_Y + 0.05).toFixed(2)} && kind() > 2.5;
  let snow = g.sunCol.w; let autumn = g.sky.w; let bloom = g.ground.w;
  // the high ground and the snow country keep snow all year: it is painted into the colour of the ground, a white with blue in it, and is laid here as real snow is
  var pale = 0.0; if (kind() > 2.5 && kind() < 3.5) { pale = smoothstep(0.52, 0.74, i.col.b) * smoothstep(-0.012, 0.03, i.col.b - i.col.r) * smoothstep(-0.02, 0.02, i.col.b - i.col.g); }
  if (pale > 0.0) { let calm = clamp(pale * 3.0, 0.0, 1.0) * 0.7; n = normalize(mix(n, n0, calm)); }
  let own = select(snow, max(g.cold.x, pale), kind() > 2.5 && kind() < 3.5);
  let heat = meltAt(i.wpos.xz); let lie = own * (1.0 - smoothstep(0.04, 0.62, heat));      // lie: the snow that lies here. Beside a fire that burns out of doors there is none
  let lum = dot(alb, vec3f(0.3, 0.6, 0.1));
  if (sway > 0.0 && kind() < 0.5) {                             // foliage follows the seasons
    let hsh = hash(floor(i.wpos.xz * 5.0) + floor(i.wpos.y * 5.0));
    if (abs(i.a - 0.55) < 0.004) {                                  // blossom trees: pink in spring, green in summer, red-gold in autumn, bare in winter
      if (CUT && hsh < snow * 0.88) { discard; }
      alb = mix(lum * vec3f(0.62, 0.92, 0.42), alb, bloom);
      alb = mix(alb, lum * vec3f(1.45, 0.62, 0.22), autumn);
    } else if (i.a >= 0.45) {                                       // other broadleaves yellow, then thin out
      if (CUT && hsh < snow * 0.5) { discard; }
      alb = mix(alb, lum * vec3f(1.30, 0.95, 0.36), autumn * 0.65);
      alb = mix(alb, lum * vec3f(0.85, 0.80, 0.70), snow * 0.6);
    } else {                                                        // evergreens only take a dusting
      alb = mix(alb, g.snowA.rgb * 0.985, lie * 0.45 * clamp(n.y, 0.0, 1.0));
    }
  } else if (i.a <= -1.5) {                                         // roofs, stones, paving: snow settles on what faces up
    alb = mix(alb, mix(g.snowA.rgb, g.snowB.rgb, g.snowB.w * 0.6), lie * 0.9 * smoothstep(0.35, 0.8, n.y));
  }
  if (kind() > 2.5 && kind() < 3.5) {                       // mode 3, ground
    if (HOLE && kind() < 3.1 && lamps.n.w > 0.0 && all(abs(i.wpos.xz - lamps.n.yz) < vec2f(lamps.n.w * 0.60)) && g.camPos.y > ${WATER_Y.toFixed(2)}) { discard; }      // (here the raised ground is drawn instead: NEARGROUND. The common ground runs on under its rim)
    if (kind() > 3.1) { let far = abs(i.wpos.xz - lamps.n.yz) / max(lamps.n.w, 0.01); if ((max(far.x, far.y) - 0.80) / 0.18 > 0.12 + 0.76 * (vn(i.wpos.xz * 1.9) * 0.6 + vn(i.wpos.xz * 6.1) * 0.4)) { discard; } }      // and the raised ground gives out raggedly, not along a line
    if (SLIM) { alb *= 0.88 + 0.24 * vn(i.wpos.zx * 0.31 + 5.0); } else { alb *= 0.88 + 0.24 * vn(i.wpos.xz * 1.7) * vn(i.wpos.zx * 0.31 + 5.0) * 2.0; }
    alb = mix(alb, lum * vec3f(1.25, 1.02, 0.60), autumn * 0.5 * (1.0 - smoothstep(0.75, 0.9, min(alb.r, min(alb.g, alb.b)))));
    if (heat > 0.01 && snow > 0.05) { alb = mix(alb, lum * vec3f(0.60, 1.12, 0.34) + vec3f(0.0, 0.012, 0.0), heat * snow * 0.45); }      // where a fire has thawed the ground the turf shows, and it is green
    if (pale > 0.01) {      // where it cannot lie there is bare rock, in bands
      let band = vn(vec2f(i.wpos.y * 0.55 + vn(i.wpos.xz * 0.09) * 5.0, 3.0)) * 0.6 + vn(vec2f(i.wpos.y * 1.9, i.wpos.x * 0.05 + i.wpos.z * 0.05)) * 0.4;
      alb = mix(alb, alb / max(dot(i.col, vec3f(0.3, 0.6, 0.1)), 0.25) * mix(vec3f(0.22, 0.23, 0.27), vec3f(0.40, 0.38, 0.37), band), pale);
    }
    let lying = lie * 0.92 * smoothstep(0.5 - 0.16 * lie, 0.85 - 0.14 * lie, mix(n.y, n0.y, clamp(pale * 4.0, 0.0, 1.0)) + vn(i.wpos.xz * 0.6) * 0.15 + pale * ((vn(i.wpos.xz * 0.13 + 4.0) - 0.5) * 0.22 + (vn(i.wpos.xz * 0.41) - 0.5) * 0.14)) * step(${(WATER_Y + 0.05).toFixed(2)}, i.wpos.y);
    if (lying > 0.01) {
      var white = g.snowA.rgb * mix(vec3f(1.0), vec3f(0.84, 0.88, 0.94), pale);
      n = normalize(mix(n, n0, clamp(pale * 3.0, 0.0, 1.0) * max(lying, 0.4)));      // what is under it does not show through
      if (!SLIM && pale > 0.05 && away < 150.0) {      // it is never flat: long low drifts across the wind, and smaller ones on them
        let p = vec2f(i.wpos.x * 0.80 + i.wpos.z * 0.60, i.wpos.z * 0.80 - i.wpos.x * 0.60); let e = 0.35; let a = vec2f(0.17, 0.07); let b = vec2f(0.62, 0.27);
        let h0 = vn(p * a) * 2.6 + vn(p * b + 9.0) * 0.62; let hx = vn((p + vec2f(e, 0.0)) * a) * 2.6 + vn((p + vec2f(e, 0.0)) * b + 9.0) * 0.62; let hz = vn((p + vec2f(0.0, e)) * a) * 2.6 + vn((p + vec2f(0.0, e)) * b + 9.0) * 0.62;
        let d = vec2f(hx - h0, hz - h0) / e; let k = 0.62 * pale * (1.0 - smoothstep(90.0, 150.0, away)); n = normalize(n + vec3f(-(d.x * 0.80 - d.y * 0.60), 0.0, -(d.x * 0.60 + d.y * 0.80)) * k);
      }
      if (rich && away < select(80.0, 30.0, SLIM)) {
        var q = grainOf(5, i.wpos.xz, away, 1.7);
        let packed = smoothstep(0.46, 0.66, vn(i.wpos.xz * 0.043 + 7.3)) * smoothstep(0.82, 0.95, n0.y) * smoothstep(0.55, 0.9, own);      // where the ground lies open and level the wind packs it into low ridges
        if (!SLIM && packed > 0.02 && away < 46.0) { let d = grainOf(8, i.wpos.xz, away, ${DRIFT_WIDE}); q = Grain(mix(q.tone, d.tone, packed), mix(q.h, d.h, packed), mix(q.rough, d.rough, packed)); }
        let uv = (i.wpos.xz - g.land.xy) / 180.0;
        if (!SLIM && away < 34.0 && uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {                               // on the road it is trodden: lumps, and a shade greyer
          let road = smoothstep(0.35, 0.8, textureSampleLevel(splatTex, linSmp, (uv * 240.0 + 0.5) / 241.0, 0.0).r) * smoothstep(0.85, 0.97, n0.y);
          if (road > 0.02) { let d = grainOf(9, i.wpos.xz, away, ${TROD_WIDE}); q = Grain(mix(q.tone, d.tone, road), mix(q.h, d.h, road), mix(q.rough, d.rough, road)); white *= 1.0 - 0.07 * road; }
        }
        white *= q.tone; n = normalize(mix(n, normalize(n0 + vec3f(q.h.x, 0.0, q.h.y) * 0.9 * smoothstep(0.45, 0.90, n0.y)), lying)); sf.rough = mix(sf.rough, q.rough, lying);
      }
      let slushy = clamp(max(g.snowB.w, smoothstep(0.0, 0.3, heat) * 0.9), 0.0, 1.0);                       // rained on, or at the edge of a thaw, it is wet: greyer, bluer, and it shines
      white = mix(white, g.snowB.rgb * (white / max(g.snowA.rgb, vec3f(0.01))), slushy); sf.rough = mix(sf.rough, 0.42, slushy * lying);
      alb = mix(alb, white, lying); let filled = lying * 0.9; amb = mix(amb, open0, filled); sf.ao = mix(sf.ao, 1.0, filled);      // (the hollows of the ground under it are filled)
    }
    if (g.cold.y > 0.5 && away < select(25.0, 16.0, SLIM)) {      // footprints: pressed in, their floors in shadow, a little lip thrown up round them
      let sand = smoothstep(0.50, 0.66, i.col.r) * smoothstep(0.10, 0.22, i.col.r - i.col.b); let soft = max(lying, sand * 0.8);
      if (soft > 0.15) { let q = i.wpos.xz / 51.2; let e = 0.055 / 51.2; let t = textureSampleLevel(printTex, repSmp, q, 0.0).r; let tx = textureSampleLevel(printTex, repSmp, q + vec2f(e, 0.0), 0.0).r - textureSampleLevel(printTex, repSmp, q - vec2f(e, 0.0), 0.0).r; let tz = textureSampleLevel(printTex, repSmp, q + vec2f(0.0, e), 0.0).r - textureSampleLevel(printTex, repSmp, q - vec2f(0.0, e), 0.0).r;
        let k = soft * smoothstep(25.0, 17.0, away); n = normalize(n + vec3f(tx, 0.0, tz) * 3.0 * k); alb *= mix(vec3f(1.0), mix(vec3f(0.40, 0.47, 0.62), vec3f(0.58, 0.50, 0.42), sand), t * k); }
    }
    if (i.wpos.y < ${(WATER_Y + 0.05).toFixed(2)}) {                // pebbled riverbed
      let pb = vn(i.wpos.xz * 4.5) * vn(i.wpos.xz * 9.0 + 3.0); if (!rich) { alb = mix(alb * 0.7, alb * 1.35 + 0.04, smoothstep(0.18, 0.42, pb)); } else { alb = alb * 1.15; }
    }
    alb *= mix(0.55, 1.0, contact(i.wpos.xz));
  }
  let soaked = max(g.wx.y, heat * snow * 0.85);                                  // how wet: from the rain, or from snow a fire has thawed
  var pd = 0.0; if (soaked > 0.01 && !below) {                                    // rain darkens what it soaks and leaves a skin that shines; where the ground is level it stands in puddles
    let open = soaked * (1.0 - lie * 0.8) * mix(0.30, 1.0, smoothstep(0.10, 0.75, n0.y)); alb *= 1.0 - 0.32 * open; sf.rough = mix(sf.rough, 0.36, open * 0.75);
    let lies = (kind() > 2.5 && kind() < 3.5) || (i.a <= -1.5 && kind() < 0.5);
    if (lies && n0.y > 0.97) { let dip = vn(i.wpos.xz * 0.46 + 3.0) * 0.66 + vn(i.wpos.xz * 1.7 + 11.0) * 0.34; pd = smoothstep(0.57, 0.71, dip + (soaked - 1.0) * 0.16) * smoothstep(0.975, 0.995, n0.y) * open; alb *= 1.0 - 0.36 * pd; sf.rough = mix(sf.rough, 0.07, pd); let rr = rings(i.wpos.xz) * 0.34; n = normalize(mix(n, vec3f(rr.x, 1.0, rr.y), pd)); }
  }
  var col = alb * (1.0 - sf.metal) * (amb + g.sunCol.rgb * litD);
  if (rich) {                                                       // what is thrown back: the sun's glint, the sky's sheen
    let f0 = mix(vec3f(0.04 + 0.16 * pd), alb, sf.metal); let snowy = lie * smoothstep(0.4, 0.8, n.y) * select(0.0, 1.0, kind() < 3.5); let rg = mix(sf.rough, 0.55, snowy);
    if (!SLIM && snowy > 0.3 && away < 42.0 && g.snowB.w < 0.5) { let fade = snowy * (1.0 - g.snowB.w * 2.0) * smoothstep(42.0, 30.0, away); let lp = g.lamp.xyz - i.wpos; let ld = length(lp);
      col += (g.sunCol.rgb * sun * sparkle(i.wpos, v, l, away) + g.lampCol.rgb * sparkle(i.wpos + 3.7, v, lp / max(ld, 0.01), away) * clamp(1.0 - ld / max(g.lamp.w, 0.01), 0.0, 1.0)) * fade * 9.0; }
    if (isHair) { col += mirror(n, v, 0.72, f0) * 0.22; } else { col += (glint(n, v, l, rg, f0) * g.sunCol.rgb * sun * 1.7 + sheen(n, v, rg, f0) * sf.ao) * select(1.0, 0.45, i.a > 0.0 && kind() < 0.5); }
    if (below) {                                                    // light, bent by the waves, runs in a net over the bed
      let q = i.wpos.xz + l.xz * 0.3; let t = g.misc.x; let deep = ${WATER_Y.toFixed(2)} - i.wpos.y;
      var net = 0.0; if (g.atm.z > 1.5) { let at = i.wpos.xz + l.xz / max(l.y, 0.3) * 0.75 * deep; let k = textureSampleLevel(waveTex, repSmp, at / ${WAVE_TILES[0].toFixed(3)}, 0, 0.0).w * 1.5 + textureSampleLevel(waveTex, repSmp, at / ${WAVE_TILES[1].toFixed(3)}, 1, 0.0).w * 0.32; net = clamp(1.0 / max(abs(1.0 + min(deep, 0.9) * 0.62 * k), 0.16) - 0.86, 0.0, 3.4) * 0.52; }      // a wave is a lens: where its curve brings light together, the bed is bright
      else { net = 1.0 - smoothstep(0.0, 0.11, abs(vn(q * 1.9 + vec2f(t * 0.32, t * 0.5)) - vn(q.yx * 2.1 - vec2f(t * 0.38, t * 0.21) + 4.0))); net *= net; }
      col += alb * g.sunCol.rgb * net * sun * 0.95 * (1.0 - g.camPos.w) * smoothstep(0.02, 0.25, ${WATER_Y.toFixed(2)} - i.wpos.y);
    }
  }
  if (isHair) { col += fibre(hairT, v, l, alb, hairS) * g.sunCol.rgb * sun * 1.7; }      // hair's own shine, on every level: it is most of what makes hair look like hair
  col += alb * g.sunCol.rgb * sway * 0.22 * pow(max(dot(-v, l), 0.0), 2.0) * lit;      // light through leaves
  col *= 1.0 + 0.12 * sway * sin(i.wpos.x * 0.22 + i.wpos.z * 0.17 - g.misc.x * 1.3);
  if (!rich) { col += g.sky.rgb * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.12 * (n.y * 0.5 + 0.5); }
  if (kind() > 3.5) { col += (g.sunCol.rgb * 0.55 + g.sky.rgb * 0.45) * pow(1.0 - max(dot(n, v), 0.0), 2.4) * select(0.5, 0.26, skinRough >= 0.0) * (0.45 + 0.55 * lit) * select(1.0, 0.06, isHair); }   // people: a rim of light lifts them off the ground behind
  let lv = g.lamp.xyz - i.wpos; let la = clamp(1.0 - length(lv) / max(g.lamp.w, 0.01), 0.0, 1.0);
  col += alb * g.lampCol.rgb * la * la * (0.45 + 0.55 * clamp(dot(n, normalize(lv + vec3f(0.0, 0.0001, 0.0))), 0.0, 1.0));   // the lantern the hero carries
  if (lamps.n.x > 0.5) { let flag = kind() < 0.5 && i.a < -13.5 && i.a > -14.5; col += lampsOn(i.wpos, n, v, alb * select(1.0, 1.5, flag), sf.rough, vec3f(select(0.04, 0.16, flag))); }                                                                       // and those that hang about the valley
  col = mix(col, shine, emis * g.misc.y);
  col = mix(col, i.col * 2.4, glow);
  col = grade(col);
  col = mix(col, o.tint.rgb, o.tint.a);
  return vec4f(fogged(col, i.wpos), select(o.params.x, 1.0, kind() > 3.5));
}
// water: waves that run with the river, light lost with depth, the sky and the dark banks in its face, a glitter where the sun is, and foam at the edges
fn waves(p: vec2f, t: f32) -> vec3f {                                                              // height, and its slope along x and z
  var d = array<vec4f, 6>(vec4f(0.12, -0.99, 1.25, 0.30), vec4f(0.48, -0.88, 2.10, 0.21), vec4f(-0.52, -0.85, 3.30, 0.14), vec4f(0.86, -0.51, 5.10, 0.085), vec4f(-0.80, -0.60, 7.90, 0.052), vec4f(0.20, -0.98, 11.7, 0.034));
  var h = vec3f(0.0); let warp = (vn(p * 0.55 + vec2f(0.0, t * 0.22)) - 0.5) * 2.2;
  for (var k = 0; k < 6; k++) { let w = d[k]; let a = dot(p, w.xy) * w.z - t * sqrt(w.z * 9.8) * 0.42 + warp * (0.6 + 0.3 * f32(k)) + f32(k) * 1.7; let c = exp(sin(a) - 1.0); h += vec3f(c, c * cos(a) * w.z * w.xy) * w.w; }      // crests sharper than the troughs
  return h;
}
@vertex fn vsWater(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f, @location(3) a: f32) -> VO {
  var v: VO; v.wpos = (o.model * vec4f(p, 1.0)).xyz; if (g.atm.z > 0.5) { v.wpos.y += (waves(v.wpos.xz, g.misc.x).x - 0.36) * 0.075 * smoothstep(0.15, 0.7, c.r) * (1.0 - g.camPos.w); } v.n = n; v.pos = g.viewProj * vec4f(v.wpos, 1.0); v.col = c; v.a = a; return v;
}
@fragment fn fsWater(i: VO) -> @location(0) vec4f {
  let t = g.misc.x; let p = i.wpos.xz; let depth = i.col.r; let away = distance(g.camPos.xyz, i.wpos); let v = (g.camPos.xyz - i.wpos) / away; let l = normalize(g.sunDir.xyz);
  let calm = 0.30 + 0.70 * smoothstep(0.04, 0.5, depth); let w = waves(p, t); let e = 0.06; let r0 = vn(p * 6.1 + vec2f(t * 0.4, t * 1.3)); let rip = vec2f(vn((p + vec2f(e, 0.0)) * 6.1 + vec2f(t * 0.4, t * 1.3)) - r0, vn((p + vec2f(0.0, e)) * 6.1 + vec2f(t * 0.4, t * 1.3)) - r0) / e * 0.045;
  let near = 1.0 - smoothstep(25.0, 120.0, away) * 0.8; let n = normalize(vec3f(-(w.y * 0.30 + rip.x * 1.6) * calm * near, 1.0, -(w.z * 0.30 + rip.y * 1.6) * calm * near));
  let sh = shadow(i.wpos, vec3f(0, 1, 0), i.pos.xy) * cloud(p); let nv = max(dot(n, v), 0.0); let fres = 0.03 + 0.97 * pow(1.0 - nv, 4.2);
  let path = depth * 0.62 / max(v.y, 0.35); let keep = exp(-path * vec3f(3.1, 1.45, 1.75)); let body = clamp(1.0 - dot(keep, vec3f(0.35, 0.4, 0.25)), 0.0, 0.93);
  var col = mix(vec3f(0.36, 0.56, 0.46), vec3f(0.11, 0.31, 0.29), smoothstep(0.05, 0.95, depth)) * (0.80 + 0.34 * w.x); col = mix(col, vec3f(0.34, 0.42, 0.48), g.sunCol.w * 0.5);
  col *= g.sky.rgb * 0.95 + g.ground.rgb * 0.35 + g.sunCol.rgb * (0.12 + 0.40 * sh); col += vec3f(0.10, 0.30, 0.22) * g.sunCol.rgb * sh * smoothstep(0.45, 0.85, w.x) * pow(max(dot(-v, l), 0.0), 2.0);      // light through a crest
  let r = reflect(-v, n); var sky = skyLight(vec3f(r.x, max(r.y, 0.05), r.z)); { let q = r.xz / max(r.y, 0.2) * 0.9 + vec2f(t * 0.006, t * 0.002); sky = mix(sky, g.sunCol.rgb * 0.55 + g.sky.rgb * 0.55, smoothstep(0.50, 0.72, vn(q) * 0.62 + vn(q * 2.7 + 5.0) * 0.38) * 0.6); }
  let banks = g.ground.rgb * vec3f(0.34, 0.42, 0.26) + g.sunCol.rgb * vec3f(0.02, 0.035, 0.015); sky = mix(banks, sky, smoothstep(0.10, 0.46, r.y + (vn(p * 0.31) - 0.5) * 0.24));
  sky += stars(vec3f(r.x, max(r.y, 0.08), r.z)) * 0.8;      // the stars lie in it too
  var alpha = body + fres * (1.0 - body); col = (col * body * (1.0 - fres) + sky * fres * 1.15) / max(alpha, 0.02);
  let spark = min(glint(n, v, l, 0.13 + 0.25 * smoothstep(20.0, 140.0, away), vec3f(0.02)), vec3f(3.0)) * g.sunCol.rgb * sh * 2.6; col += spark; alpha = clamp(alpha + dot(spark, vec3f(0.4)), 0.0, 1.0);
  let lace = vn(vec2f(p.x * 5.0, p.y * 3.2 + t * 1.1)) * 0.6 + vn(vec2f(p.x * 11.0 - t * 0.3, p.y * 8.0 + t * 1.9)) * 0.4;                  // foam: lace along the banks, a little on the tallest crests
  let foam = clamp(smoothstep(0.50, 0.70, lace + 0.12 * sin(t * 1.4 + p.y * 0.7)) * (1.0 - smoothstep(0.03, 0.24, depth)) * 0.75 + smoothstep(0.52, 0.74, w.x) * smoothstep(0.50, 0.70, lace) * 0.55, 0.0, 1.0) * near;
  col = mix(col, (g.sky.rgb * 0.95 + g.sunCol.rgb * sh * 0.75) * 0.92, foam); alpha = max(alpha, foam * 0.85);
  { let lv = g.lamp.xyz - i.wpos; let la = clamp(1.0 - length(lv) / max(g.lamp.w, 0.01), 0.0, 1.0); col += g.lampCol.rgb * la * la * (0.10 + 2.0 * pow(max(dot(n, normalize(normalize(lv) + v)), 0.0), 60.0)); }
  let ice = g.camPos.w;
  if (ice > 0.004) { let f = frozen(i.wpos, v, l, sh, ice); col = mix(col, f.rgb, f.a); alpha = mix(alpha, 0.985, ice); }
  let lit = biolum(p, i.wpos.y, depth * 0.85, foam * 0.6, away); let thick = clamp(alpha + max(lit.b, lit.g) * 0.8, 0.0, 1.0);      // (the glow is light added over the water, however thin the water is there)
  return vec4f(fogged((grade(col) * alpha + lit) / max(thick, 0.02), i.wpos), thick);
}
fn frozen(w: vec3f, v: vec3f, l: vec3f, sh: f32, ice: f32) -> vec4f {                      // a frosted sheet: pale, cracked, snow-drifted, hard glints
  let p = w.xz; var ic = mix(vec3f(0.56, 0.70, 0.78), vec3f(0.84, 0.90, 0.94), vn(p * 0.33 + 4.0));
  let c1 = 1.0 - smoothstep(0.0, 0.035, abs(vn(p * 0.9 + 3.0) - vn(p.yx * 0.63 - 5.0))); let c2 = 1.0 - smoothstep(0.0, 0.02, abs(vn(p * 2.3 - 1.0) - 0.5));
  ic = mix(ic, vec3f(0.93, 0.97, 1.0), clamp(c1 * 0.75 + c2 * 0.25, 0.0, 1.0)); ic = mix(ic, vec3f(0.95, 0.96, 0.99), smoothstep(0.55, 0.8, vn(p * 0.5 + 9.0)) * 0.8);
  ic *= g.sky.rgb * 0.85 + g.ground.rgb * 0.35 + g.sunCol.rgb * (0.22 + 0.5 * sh); ic += g.sunCol.rgb * pow(max(dot(reflect(-l, vec3f(0.0, 1.0, 0.0)), v), 0.0), 60.0) * 0.6 * sh;
  let lv = g.lamp.xyz - w; let la = clamp(1.0 - length(lv) / max(g.lamp.w, 0.01), 0.0, 1.0); ic += vec3f(0.80, 0.88, 0.95) * g.lampCol.rgb * la * la * 0.7;
  return vec4f(ic, ice);
}
// Living light in the water: a plankton that wakes when the sun is low (g.misc.y: dusk, night and dawn alike) and shines where it is stirred. It drifts in clouds, lies thick where the
// water laps land and stone, and flares round whoever wades. Each spark beats in its own time; far off, where a spark is less than a pixel, only their sum is drawn.
fn biolum(p: vec2f, y: f32, depth: f32, stirred: f32, away: f32) -> vec3f {
  let wake = smoothstep(0.35, 0.96, g.misc.y); if (wake <= 0.001 || g.camPos.w > 0.004) { return vec3f(0.0); }
  let t = g.misc.x; let d = vec2f(t * 0.055, -t * 0.038);
  let cloudy = smoothstep(0.46, 0.80, vn(p * 0.09 + d * 0.4) * 0.6 + vn(p * 0.31 - d) * 0.4);
  let edge = 1.0 - smoothstep(0.02, 0.46, depth + (vn(p * 1.7 + d * 6.0) - 0.5) * 0.20);
  let wading = (1.0 - smoothstep(0.35, 2.2, distance(p, g.hero.xz))) * step(0.5, g.hero.w) * step(g.hero.y, y + 0.25);
  let roused = clamp(edge * (0.55 + 0.45 * sin(t * 1.5 + (p.x + p.y) * 0.8 + vn(p * 0.5) * 6.0)) + stirred + wading * (0.9 + 0.4 * sin(distance(p, g.hero.xz) * 9.0 - t * 7.0)), 0.0, 1.7);
  var spark = 0.0;
  for (var k = 0; k < 2; k++) {
    let q = (p + d * (0.6 + f32(k))) * (3.4 + f32(k) * 4.3) + f32(k) * 17.3; let c = floor(q); let at = vec2f(hash(c + 5.1), hash(c + 9.7)) * 0.6 + 0.2;
    let beat = 0.5 + 0.5 * sin(t * (0.9 + 2.6 * hash(c + 2.3)) + hash(c) * 40.0);
    spark += step(0.86 - 0.50 * clamp(roused + cloudy * 0.5, 0.0, 1.0), hash(c + 3.7)) * beat * beat * beat * (1.0 - smoothstep(0.05, 0.25, length(fract(q) - at)));
  }
  let motes = mix(spark, 0.08, smoothstep(14.0, 55.0, away)) * clamp(0.14 + cloudy * 0.8 + roused, 0.0, 1.6);
  let haze = cloudy * 0.11 + roused * 0.30 + roused * roused * 0.22;
  return (vec3f(0.015, 0.26, 0.90) * haze * 0.40 + vec3f(0.28, 0.78, 1.0) * motes * 0.85) * wake * (0.85 + 0.15 * g.sunDir.w);      // (a soft light, not a lamp)
}
// the falls: threads of water that stretch as they drop, over a thin clear sheet. colour: across, how far down, how near the edge
@fragment fn fsFalls(i: VO) -> @location(0) vec4f { return cascade(i); }
fn cascade(i: VO) -> vec4f {
  let t = g.misc.x; let u = i.col.r * 2.6; let d = i.col.g; let nl = max(length(i.n), 0.001); let air = clamp(nl - 1.0, 0.0, 1.0); let edge = i.col.b;      // (js/water.js makes the normal longer where the water is in the air)
  let run = d * 0.9 + 0.5 * sqrt(d + 0.2) - t * (3.1 + 1.4 * air);                         // it gathers speed as it goes down, and more where nothing holds it
  let a = vn(vec2f(u * 7.0 + vn(vec2f(u * 3.0, run * 0.5)) * 0.7, run * 0.85)); let b = vn(vec2f(u * 19.0, run * 1.9 - t * 1.2)); let c = vn(vec2f(u * 2.2, run * 0.42)); let fine = vn(vec2f(u * 43.0, run * 3.6 - t * 2.0));
  let thread = a * 0.5 + b * 0.32 + c * 0.35 + (fine - 0.5) * 0.16 * (0.4 + air);
  let sh = shadow(i.wpos, vec3f(0.0, 1.0, 0.0), i.pos.xy) * cloud(i.wpos.xz); let froz = g.camPos.w;
  let white = smoothstep(0.38 - 0.16 * air, 0.78 - 0.12 * air, thread + 0.10 * smoothstep(0.0, 3.0, d));      // in the air it breaks into white
  let lit = g.sky.rgb * 0.85 + g.ground.rgb * 0.2 + g.sunCol.rgb * (0.10 + 0.70 * sh);
  var col = mix(vec3f(0.26, 0.50, 0.49), vec3f(0.95, 0.99, 1.0), white) * lit;
  let v = normalize(g.camPos.xyz - i.wpos); let n = normalize(i.n / nl + vec3f((a - 0.5) * 0.7, 0.0, (b - 0.5) * 0.7)); let h = normalize(normalize(g.sunDir.xyz) + v);
  col += g.sunCol.rgb * sh * pow(max(dot(n, h), 0.0), 60.0) * 1.6 * (1.0 - froz);          // the sun on the moving skin
  col += g.sky.rgb * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.25 * (1.0 - white);           // and the sky, where the eye skims it
  col = mix(col, vec3f(0.80, 0.90, 0.97) * (g.sky.rgb + g.sunCol.rgb * sh * 0.6), froz * 0.8);
  let lit2 = vec3f(0.02, 0.24, 0.80) * white * 0.30 * smoothstep(0.35, 0.96, g.misc.y) * (1.0 - froz);      // a little of the living light goes over the falls
  col += lit2; let body = mix(0.30, 0.24, air) + 0.75 * white + 0.10 * g.wx.y;                           // after rain there is more of it
  let alpha = clamp(body * smoothstep(0.0, 0.35 + 0.30 * air, edge + (thread - 0.5) * (0.5 + 0.7 * air)), 0.0, 0.96) * smoothstep(0.0, 0.5, d + 0.1); return vec4f(fogged(grade(col), i.wpos), alpha);
}`;

// A body of the cast: one painted mesh on a skeleton of 26 joints (js/puppet.js), four of them to a point. The turns are mixed as quaternions, and the point is carried round its own
// centre of rotation (worked out by tools/skeleton/cor.c), which goes where the joints would take it: cloth and flesh keep their fulness at a bent elbow, and do not twist thin at a wrist.
const SKEL = /* wgsl */`
struct Fig2 { p: vec3f, n: vec3f };
fn rotq(q: vec4f, v: vec3f) -> vec3f { let t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
fn skel(p4: vec4f, n4: vec4f, j: vec4u, w: vec4f, c4: vec4f) -> Fig2 {
  let p = p4.xyz * 2.0; let c = c4.xyz * 2.0; let q0 = bones[j.x * 2u]; var q = q0 * w.x; var at = w.x * (rotq(q0, c) + bones[j.x * 2u + 1u].xyz);
  if (w.y > 0.0) { let k = bones[j.y * 2u]; q += k * select(-w.y, w.y, dot(q0, k) >= 0.0); at += w.y * (rotq(k, c) + bones[j.y * 2u + 1u].xyz); }
  if (w.z > 0.0) { let k = bones[j.z * 2u]; q += k * select(-w.z, w.z, dot(q0, k) >= 0.0); at += w.z * (rotq(k, c) + bones[j.z * 2u + 1u].xyz); }
  if (w.w > 0.0) { let k = bones[j.w * 2u]; q += k * select(-w.w, w.w, dot(q0, k) >= 0.0); at += w.w * (rotq(k, c) + bones[j.w * 2u + 1u].xyz); }
  q = normalize(q); return Fig2(rotq(q, p - c) + at, rotq(q, n4.xyz));
}
`;
const HERO_SHADOW = COMMON + /* wgsl */`
@group(2) @binding(0) var<uniform> bones: array<vec4f, 52>;
` + SKEL + /* wgsl */`
@vertex fn vsHeroShadow(@location(0) p: vec4f, @location(1) n: vec4f, @location(3) j: vec4u, @location(4) w: vec4f, @location(5) c: vec4f) -> @builtin(position) vec4f { return g.lightVP * vec4f((o.model * vec4f(skel(p, n, j, w, c).p, 1.0)).xyz, 1.0); }`;
const HERO = LIT + /* wgsl */`
@group(3) @binding(0) var skinTex: texture_2d<f32>;
@group(3) @binding(1) var skinSmp: sampler;
@group(3) @binding(2) var<uniform> bones: array<vec4f, 52>;
` + SKEL + /* wgsl */`
/* A face that moves (docs/adr/0078). What it does just now is in the figure's own numbers: o.j[0] = how far the lids are shut, a smile (or its opposite), the brows; o.j[1] = where the eyeballs' middle is, up and forward,
   and where they look; o.j[2] = how high the mouth is, how far forward, and how high the brows are. mark: for a point of a lid, how far it turns when the eye shuts (1 to 127 the upper, from 128 the lower) */
fn faceOf(p0: vec3f, n0: vec3f, mark: f32) -> Fig2 {
  var p = p0; var n = n0; let F = o.j[0]; let E = o.j[1]; let M = o.j[2]; if (E.x == 0.0 || p.z < E.y - 0.07) { return Fig2(p, n); }
  if (mark > 0.5) { let a = select((mark / 127.0) * 0.95 * F.x, -((mark - 128.0) / 127.0) * 0.95 * clamp(F.x + max(F.y, 0.0) * 0.30, 0.0, 1.0), mark > 127.5); let s = sin(a); let c = cos(a); let y = p.y - E.x; let z = p.z - E.y; p.y = E.x + y * c - z * s; p.z = E.y + y * s + z * c; n = vec3f(n.x, n.y * c - n.z * s, n.y * s + n.z * c); }
  let sx = select(-1.0, 1.0, p0.x > 0.0); let x = abs(p0.x); let r = vec3f(x - 0.0235, p0.y - M.x, p0.z - M.y + 0.010); let g1 = exp(-dot(r, r) / 0.00022); p += vec3f(sx * 0.0030, 0.0046, -0.0022) * g1 * F.y;      // the corners of the mouth, and the cheeks they lift
  let r2 = vec3f(x - 0.038, p0.y - M.x - 0.030, p0.z - M.y + 0.026); p += vec3f(sx * 0.0010, 0.0022, 0.0016) * exp(-dot(r2, r2) / 0.00036) * max(F.y, 0.0);
  let r3 = vec2f(x - 0.026, p0.y - M.z); p.y += 0.0042 * exp(-dot(r3, r3) / 0.00040) * F.z * step(0.5, 1.0 - step(0.5, mark)); let r4 = vec2f(x - 0.011, p0.y - M.z + 0.003); p += vec3f(-sx * 0.0016, -0.0030, 0.0) * exp(-dot(r4, r4) / 0.00014) * max(-F.z, 0.0);      // the brows, raised or drawn together
  return Fig2(p, n);
}
struct HO { @builtin(position) pos: vec4f, @location(0) wpos: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) ink: vec3f };
var<private> hairF: f32 = 1.0; var<private> eyeN: vec3f = vec3f(0.0, 0.0, 1.0);
fn lidsAt(x: f32) -> vec2f { let a = (x + 0.0005) / 0.0140; let b = (x - 0.0010) / 0.0150; return vec2f(0.0042 * (1.0 - a * a) - 0.0004, -0.0044 * pow(max(1.0 - b * b, 0.0), 0.7) - 0.0006); }      // (how high the lids' edges stand over the middle of the eye, x toward the temple: the same rule as in js/kit.js)
fn pore(q: vec2f, lip: f32) -> f32 { let c = floor(q); var d = 1.0; for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let o2 = vec2f(f32(x), f32(y)); let r = vec2f(hash(c + o2), hash(c + o2 + 37.0)); let v = o2 + r - (q - c); d = min(d, dot(v, v)); } } let w = vn(q * 0.45 + 9.0); return mix(smoothstep(0.02, 0.30, d) * 0.7 + w * 0.5, vn(q) * 0.8 + 0.3 * vn(q * vec2f(2.1, 1.0)), lip); }
fn fine1(x: f32) -> f32 { let i = floor(x); let f = x - i; return mix(hash(vec2f(i, 5.0)), hash(vec2f(i + 1.0, 5.0)), f * f * (3.0 - 2.0 * f)); }
struct FO { @location(0) col: vec4f, @builtin(sample_mask) mask: u32 };
override MS: u32 = 4u;      // how many samples a pixel of this picture has
@vertex fn vsHero(@location(0) p: vec4f, @location(1) n: vec4f, @location(2) uv: vec2f, @location(3) j: vec4u, @location(4) w: vec4f, @location(5) c: vec4f, @builtin(instance_index) away: u32) -> HO {
  let kit = p.w < -0.99 && n.w >= 0.0 && c.w == 0.0; var p1 = p; var n1 = n; if (kit) { let e = faceOf(p.xyz * 2.0, n.xyz, select(0.0, round((p.w + 1.0) * 32767.0), n.w < 0.004)); p1 = vec4f(e.p * 0.5, p.w); n1 = vec4f(e.n, n.w); } var f = skel(p1, n1, j, w, c); var v: HO;      // a point of the open character kit (js/kit.js); on its hair the fourth number of the direction says how free the point is to swing
  if (kit && n.w > 0.012) { let t = n.w * n.w; var s = o.j[5].xyz + vec3f(sin(g.misc.x * 2.3 + f.p.y * 9.0 + f.p.x * 5.0), 0.0, cos(g.misc.x * 1.9 + f.p.y * 7.0 + f.p.z * 5.0)) * (0.003 + 0.011 * g.misc.w); s -= f.n * min(dot(s, f.n), 0.0) * 0.85; f.p += s * t; }      // the free end of a card of hair lags behind the head (js/quest.js) and stirs in the wind, but not into the head
  v.wpos = (o.model * vec4f(f.p, 1.0)).xyz; v.n = (o.model * vec4f(f.n, 0.0)).xyz; v.pos = g.viewProj * vec4f(v.wpos, 1.0); v.uv = uv; v.ink = vec3f(p.w, n.w, c.w); if (p.w < -0.002) { v.ink = select(vec3f(0.0), abs(v.ink), away > 0u); } if (kit) { let q = u32(round((p.w + 1.0) * 32767.0)); v.ink = select(vec3f(-0.5, n.w, select(0.5, 0.9, p.x > 0.0)), vec3f(-0.5 - f32(q & 15u) / 75.0, n.w, 0.5 + f32(q >> 4u) / 37.5), n.w > 0.004); } return v;      // (on hair: how deep in it the point lies, and how far from the root)
           // a painted body also carries its colour point by point, for when it is far off and drawn with fewer corners
}
@fragment fn fsHero(h: HO) -> FO {
  if (under(h.wpos)) { discard; }
  var i: VO; i.pos = h.pos; i.wpos = h.wpos; i.n = h.n; let paint = textureSample(skinTex, skinSmp, h.uv); i.col = paint.rgb; let kit = h.ink.x < -0.25 && h.ink.z > 0.25;      // a point of the open character kit (js/kit.js): its mark is in its three spare numbers
  let dpx = dpdx(h.wpos); let dpy = dpdy(h.wpos); let dux = dpdx(h.uv); let duy = dpdy(h.uv); let aw = fwidth(paint.a); let hair = kit && h.ink.y > 0.004; var mask = 0xFFFFFFFFu;
  if (hair) {                                                         // hair (js/hair.js): its paint says how much of the pixel its strands cover, and that share of the pixel's samples is drawn: no sorting, no blending
    let tiny = clamp(0.5 * log2(max(dot(dux, dux), dot(duy, duy)) * 1048576.0), 0.0, 1.0);      // 0 where the paint is seen larger than it is, 1 where half as large or less
    var cov = mix(clamp((paint.a - 0.5) / max(aw, 0.02) + 0.5, 0.0, 1.0), clamp(paint.a * 1.15, 0.0, 1.0), tiny) * select(1.0, smoothstep(0.0, 0.03, (h.ink.z - 0.5) * 2.5 - 0.11 * hash(vec2f(floor(h.uv.x * 420.0), 1.0))) * (1.0 - smoothstep(0.0, 0.16, (h.ink.z - 0.5) * 2.5 - 0.60 - 0.34 * hash(vec2f(floor(h.uv.x * 420.0), 2.0)))), h.ink.y > 0.012); let dice = hash(floor(h.pos.xy) + floor(h.pos.z * 16000.0) * vec2f(7.0, 11.0));      /* (a throw of its own for each card at a pixel, or all that lie over one another would fill the same samples and never add up; and a strand leaves the skin at a place of its own, not all along one line) */
    if (h.ink.y > 0.012 && h.uv.x > 0.25) { let fr = fract((h.uv.x - 0.25) * 16.0); let edge = min(fr - 0.07, 0.93 - fr) / 0.86; let w = abs(dux.x) + abs(duy.x); let a1 = fine1(h.uv.x * 760.0) * (1.0 - smoothstep(0.35, 1.0, w * 760.0)); cov *= smoothstep(0.0, 0.10, edge - 0.10 * hash(vec2f(floor(h.uv.x * 420.0), floor(h.uv.y * 24.0)))) * clamp(1.0 - a1 * 1.5 * smoothstep(0.30, 1.0, (h.ink.z - 0.5) * 2.5), 0.0, 1.0); hairF = 1.0 - 0.55 * a1 - 0.50 * fine1(h.uv.x * 2300.0) * (1.0 - smoothstep(0.35, 1.0, w * 2300.0)); }      // (close by, hairs finer than the paint can hold: they part toward the ends, and a card's edge is strands too)
    let k = u32(clamp(cov * f32(MS) + dice * 0.999, 0.0, f32(MS))); if (k == 0u) { discard; }
    let turn = u32(dice * 7.0) % MS; let bits = (1u << k) - 1u; mask = ((bits << turn) | (bits >> (MS - turn))) & ((1u << MS) - 1u);
    i.col = paint.rgb / max(paint.a, 0.08) * hairF; let far01 = clamp((h.ink.z - 0.5) * 2.5, 0.0, 1.0); let dip = textureSampleLevel(skinTex, skinSmp, vec2f(0.5117, 0.7383), 0.0); i.col = mix(i.col, dip.rgb * (0.7 + 0.5 * dot(i.col, vec3f(0.333)) / max(dot(dip.rgb, vec3f(0.333)), 0.05)), dip.a * smoothstep(0.42, 0.92, far01) * step(0.012, h.ink.y));      // (ends of another colour)
    if (h.ink.y > 0.012) { i.col *= mix(0.74, 1.12, smoothstep(0.0, 0.34, far01)) * (1.0 - 0.45 * clamp((-h.ink.x - 0.5) * 5.0, 0.0, 1.0)); }      // (darker at the root, and the deeper it lies)
                             // (kept multiplied by its cover, so that the edge of a strand does not go dark)
    var t = (dpy * dux.x - dpx * duy.x) * sign(duy.y * dux.x - dux.y * duy.x); if (h.ink.y < 0.012) { t = -t; }      // the way the strands run: along the paint, from root to end (on the shell the paint runs the other way)
    let hn = normalize(h.n); t = select(vec3f(0.0, -1.0, 0.0), normalize(t), dot(t, t) > 1e-16); t -= hn * dot(t, hn) * 0.9; hairT = normalize(t + vec3f(0.0, -0.02, 0.0));      /* (laid along the head's own curve: taken flat from each triangle the shine would jump from one to the next) */ hairS = (hash(vec2f(floor(h.uv.x * 512.0), 3.0)) - 0.5) * 0.34;
  }
  let skinny = kit && !hair && paint.a > 0.40 && paint.a < 0.72; var wet = 0.0;
  if (kit && !hair && paint.a > 0.25 && paint.a < 0.32) {             // an eye: a wet ball behind two lids
    let a = vec2f(h.uv.x - 0.625, 0.625 - h.uv.y) * 8.907; let sd = select(-1.0, 1.0, h.ink.z > 0.7); let th = length(a); let q = a * select(1.0, sin(th) / max(th, 0.001), th > 0.001) * 0.01564; let X = q.x * sd; let lids = lidsAt(X); let shut = o.j[0].x; let mid = lids.y + 0.12 * (lids.x - lids.y); let yU = mix(lids.x, mid, shut); let yL = mix(lids.y, mid, clamp(shut + max(o.j[0].y, 0.0) * 0.30, 0.0, 1.0));
    let g2 = a - o.j[1].zw; let ti = length(g2); let uv = vec2f(0.625) + vec2f(g2.x, -g2.y) / 8.907; var c = textureSampleGrad(skinTex, skinSmp, uv, dux, duy).rgb; let white = smoothstep(0.34, 0.40, ti);
    c *= mix(vec3f(1.0), vec3f(0.84, 0.79, 0.76), white); let corner = smoothstep(0.0065, 0.0140, abs(X)); c = mix(c, c * vec3f(0.98, 0.66, 0.60), corner * 0.75 * white); c = mix(c, vec3f(0.42, 0.17, 0.14), smoothstep(-0.0100, -0.0122, X) * 0.85);      // (redder to the corners; and in the inner one the small pink flesh)
    let dark = mix(0.34, 1.0, smoothstep(-0.0006, 0.0036, yU - q.y)) * mix(0.50, 1.0, smoothstep(-0.0003, 0.0020, q.y - yL)) * mix(0.55, 1.0, smoothstep(0.0150, 0.0100, abs(X))); i.col = c * dark * 1.12;      // (the lids, and the lashes, keep light from it)
    let det = sign(dux.x * duy.y - duy.x * dux.y); let U = normalize((dpx * duy.y - dpy * dux.y) * det + vec3f(1e-9)); let V = -normalize((dpy * dux.x - dpx * duy.x) * det + vec3f(1e-9)); var N = normalize(h.n); N = normalize(N + (U * g2.x + V * g2.y) * 0.75 * smoothstep(0.50, 0.30, ti)); i.n = N; eyeN = N; wet = dark;      // (the clear front of it stands out like a watch glass, and catches the light there)
  }
  if (kit && !hair && paint.a < 0.25) { discard; }                             // where its paint has nothing (the ends of strands of hair), nothing is drawn
  if (kit && !hair && paint.a > 0.49 && paint.a < 0.90) { let t = dot(normalize(h.n), normalize(g.sunDir.xyz)); i.col *= vec3f(1.0) + vec3f(0.26, 0.05, 0.01) * exp(-(t - 0.04) * (t - 0.04) / 0.07); }      // skin: where light turns to shade it is warmer, as light that has gone a little way through flesh is
  if (h.ink.y < -0.004) { return FO(vec4f(h.ink * h.ink * 4.0, distance(h.wpos, g.camPos.xyz)), mask); }      // an eye or an ember: it has a light of its own
  if (!kit && h.ink.x + h.ink.y + h.ink.z > 0.001) { i.col = h.ink * h.ink; }          // (a drawn figure brings its colour with its points)
  if (o.params.w != 0.0 && !hair) {                                 // the same clothes from another dyer: the colour of cloth is turned round the wheel; skin, straw and grey are left alone
    let c = i.col; let hi = max(c.r, max(c.g, c.b)); let lo = min(c.r, min(c.g, c.b)); let sat = (hi - lo) / max(hi, 0.02); let warm = select(0.0, 1.0 - smoothstep(0.14, 0.26, abs((c.g - c.b) / max(c.r - c.b, 0.02) - 0.46)), c.r > c.g && c.g > c.b); let rosy = smoothstep(0.22, 0.36, hi) * (1.0 - smoothstep(0.50, 0.66, sat)) * step(max(c.g, c.b), c.r + 0.004);      // skin in any light: it leans to red and is never vivid
    let k = cos(o.params.w); let q = sin(o.params.w); let a = vec3f(0.57735); let t = c * k + cross(a, c) * q + a * dot(a, c) * (1.0 - k); i.col = mix(c, max(t * dot(c, vec3f(0.3, 0.6, 0.1)) / max(dot(t, vec3f(0.3, 0.6, 0.1)), 0.02), vec3f(0.0)), smoothstep(0.10, 0.28, sat) * (1.0 - max(warm, rosy))); i.col = mix(vec3f(dot(i.col, vec3f(0.3, 0.6, 0.1))), i.col, 0.86);
  }
 i.a = 0.0; skinRough = select(0.80 * paint.a, 0.5, hair); if (wet > 0.0) { skinRough = 0.09; }
  if (skinny && g.atm.z > 0.5) {                                      // skin from close by: pores and fine lines, smaller than its paint can hold; and on the lips, creases that run up and down
    let fw = max(length(dux), length(duy)); let lip = 1.0 - smoothstep(0.455, 0.475, paint.a); let f1 = mix(vec2f(1150.0), vec2f(1500.0, 260.0), lip); let k1 = 1.0 - smoothstep(0.25, 0.85, fw * max(f1.x, f1.y));
    if (k1 > 0.01) { let q = h.uv * f1; let e = 0.35; let b0 = pore(q, lip); let b = vec2f(pore(q + vec2f(e, 0.0), lip) - b0, pore(q + vec2f(0.0, e), lip) - b0); let det = sign(dux.x * duy.y - duy.x * dux.y); let U = normalize((dpx * duy.y - dpy * dux.y) * det + vec3f(1e-9)); let V = normalize((dpy * dux.x - dpx * duy.x) * det + vec3f(1e-9)); i.n = normalize(normalize(i.n) - (U * b.x + V * b.y) * mix(0.42, 0.50, lip) * k1); i.col *= 1.0 - 0.16 * (1.0 - b0) * k1; skinRough *= mix(1.0, 0.86 + 0.3 * b0, k1); }
    skinRough = mix(skinRough, 0.27, lip * 0.8);
  }      // (armour, js/suits.js: how smooth it is comes with its paint)
  let near = distance(h.wpos, g.camPos.xyz); if (g.atm.z > 0.5 && near < 11.0 && paint.a > 0.96 && !hair) {                    // cloth has a weave, seen from close by; skin and straw have none
    let c = i.col; let hi = max(c.r, max(c.g, c.b)); let lo = min(c.r, min(c.g, c.b)); let warm = step(c.b, c.g + 0.012) * step(c.g, c.r) * smoothstep(0.10, 0.22, (hi - lo) / max(hi, 0.01)); let e = (1.0 - warm) * (1.0 - smoothstep(6.0, 11.0, near)) * step(0.02, hi);
    if (e > 0.02) { let q = grainOf(1, h.uv, near * 0.14, 0.055); let N = normalize(i.n); let T = normalize(cross(vec3f(0.0, 1.0, 0.02), N)); i.col *= mix(1.0, q.tone, e * 0.9); i.n = normalize(N + (T * q.h.x + cross(N, T) * q.h.y) * 0.55 * e); skinRough = mix(0.80, q.rough, e); }
  } var lit = shade(i).rgb; if (wet > 0.0) { let v = normalize(g.camPos.xyz - h.wpos); let side = normalize(cross(vec3f(0.0, 1.0, 0.0), v)); let hv = normalize(v + normalize(v * 0.9 + vec3f(0.0, 0.34, 0.0) - side * 0.42)); let s = smoothstep(0.9930, 0.9965, dot(eyeN, hv)); let hv2 = normalize(v + normalize(v * 0.9 - vec3f(0.0, 0.5, 0.0) + side * 0.6)); lit += vec3f(1.0, 0.98, 0.95) * (s * 1.5 + pow(max(dot(eyeN, hv2), 0.0), 260.0) * 0.10) * clamp(dot(g.sky.rgb + g.sunCol.rgb * 0.30, vec3f(0.333)), 0.03, 1.2) * smoothstep(0.12, 0.40, wet); }      // (the bright window every living eye has in it)
  return FO(vec4f(lit, distance(h.wpos, g.camPos.xyz)), mask);
}`;

// Displacement: on the highest level the ground round the wayfarer is a fine net of its own, 19 cm to a mesh, raised by the height of what lies on it: ruts, stones, rock
const NEAR_N = 144, NEAR_SIZE = 28;
const NEARGROUND = LIT + /* wgsl */`
@group(3) @binding(0) var hTex: texture_2d<f32>;
@group(3) @binding(1) var cTex: texture_2d<f32>;
fn hAt(q: vec2f) -> f32 { let c = clamp((q - g.land.xy) / 0.75, vec2f(0.0), vec2f(239.99)); let i = vec2i(c); let f = c - floor(c); return mix(mix(textureLoad(hTex, i, 0).r, textureLoad(hTex, i + vec2i(1, 0), 0).r, f.x), mix(textureLoad(hTex, i + vec2i(0, 1), 0).r, textureLoad(hTex, i + vec2i(1, 1), 0).r, f.x), f.y); }
fn raised(q: vec2f, edge: f32) -> f32 {
  let uv = ((q - g.land.xy) / 180.0 * 240.0 + 0.5) / 241.0; let m = textureSampleLevel(splatTex, linSmp, uv, 0.0); let s = array<f32, 5>(textureSampleLevel(surfColor, repSmp, q / 2.6, 0, 2.0).a, textureSampleLevel(surfColor, repSmp, q / 2.2, 2, 2.0).a, textureSampleLevel(surfColor, repSmp, q / 5.0, 3, 2.0).a, textureSampleLevel(surfColor, repSmp, q / 1.9, 4, 1.5).a, 0.5);
  let turf = max(1.0 - m.r - m.g - m.b, 0.0); return ((s[0] - 0.5) * 0.05 * turf + (s[1] - 0.55) * 0.075 * m.r + (s[2] - 0.5) * 0.20 * m.g + (s[3] - 0.5) * 0.11 * m.b) * edge;
}
fn snowOver(q: vec2f) -> f32 { let c = textureSampleLevel(cTex, linSmp, ((q - g.land.xy) / 180.0 * 240.0 + 0.5) / 241.0, 0.0).rgb; return max(smoothstep(0.52, 0.74, c.b) * smoothstep(-0.012, 0.03, c.b - c.r), g.cold.x * 0.6); }
fn deepAt(q: vec2f) -> f32 { let p = snowOver(q); if (p < 0.02) { return 0.0; } return p * (0.10 - 0.13 * textureSampleLevel(printTex, repSmp, q / 51.2, 0.0).r * g.cold.y); }
@vertex fn vsNear(@builtin(vertex_index) vi: u32) -> VO {
  let cell = vi / 6u; let k = array<vec2f, 6>(vec2f(0.0, 0.0), vec2f(0.0, 1.0), vec2f(1.0, 1.0), vec2f(0.0, 0.0), vec2f(1.0, 1.0), vec2f(1.0, 0.0))[vi % 6u]; let g0 = (vec2f(f32(cell % ${NEAR_N}u), f32(cell / ${NEAR_N}u)) + k) / ${NEAR_N}.0 * 2.0 - 1.0;
  let q = lamps.n.yz + g0 * lamps.n.w; let e = 1.0 - smoothstep(0.80, 0.98, max(abs(g0.x), abs(g0.y))); let d = 0.4; var v: VO; v.wpos = vec3f(q.x, hAt(q) + raised(q, e) * (1.0 - 0.85 * snowOver(q)) + deepAt(q) * e - select(0.0, 2.5, max(abs(g0.x), abs(g0.y)) > 0.999), q.y);      // (its last row hangs down, a hem)
 
  v.n = normalize(vec3f(hAt(q - vec2f(d, 0.0)) - hAt(q + vec2f(d, 0.0)), 2.0 * d, hAt(q - vec2f(0.0, d)) - hAt(q + vec2f(0.0, d)))); v.col = textureSampleLevel(cTex, linSmp, ((q - g.land.xy) / 180.0 * 240.0 + 0.5) / 241.0, 0.0).rgb; v.a = 0.0; v.pos = g.viewProj * vec4f(v.wpos, 1.0); return v;
}`;

// instanced grass tufts; all lighting happens per vertex so the fragment stage stays cheap
const GRASS = GSTRUCT + /* wgsl */`
@group(0) @binding(0) var<uniform> g: G;
` + SHARED + /* wgsl */`
struct VO { @builtin(position) pos: vec4f, @location(0) col: vec3f, @location(1) wpos: vec3f };
@vertex fn vs(@location(0) p: vec3f, @location(1) tl: vec3f, @location(2) ip: vec3f, @location(3) im: vec3f, @location(4) tint: vec3f) -> VO {
  return blade(p, tl, ip, im, tint, 1.0, shadowTap(ip + vec3f(0.0, 0.25 + im.x * 0.5, 0.0) + normalize(g.sunDir.xyz) * 0.15) * cloud(ip.xz), contact(ip.xz));
}
// the same, for tufts that SOW has already looked at: what the sun and the ground do to one is worked out once, not at every corner of every blade
@vertex fn vsSown(@location(0) p: vec3f, @location(1) tl: vec3f, @location(2) a: vec4f, @location(3) b: vec4f, @location(4) c: vec4f) -> VO { return blade(p, tl, a.xyz, vec3f(a.w, b.x, b.y), c.xyz, c.w, b.z, b.w); }
fn blade(p0: vec3f, tl: vec3f, ip: vec3f, im: vec3f, tint: vec3f, broad: f32, sunny: f32, open: f32) -> VO {
  let p = vec3f(p0.x * broad, p0.y, p0.z * broad);
  let snow = g.sunCol.w * (1.0 - smoothstep(0.04, 0.62, meltAt(ip.xz))); let autumn = g.sky.w;
  let h = im.x * (1.0 - 0.45 * snow); let c = cos(im.y); let s = sin(im.y); let t = tl.x; let bend = t * t * h;
  var l = vec3f(p.x, 0.0, p.z) + vec3f(tl.y, 0.0, tl.z) * bend * 0.5;
  var w = ip + vec3f(l.x * c + l.z * s, p.y * h * (1.0 - 0.12 * t * length(tl.yz)), -l.x * s + l.z * c);
  let ph = g.misc.x * 1.7 + ip.x * 0.31 + ip.z * 0.23 + im.z * 2.0;
  let gust = sin(g.misc.x * 0.6 + ip.x * 0.07 + ip.z * 0.05);
  w.x += (sin(ph) * 0.07 + gust * 0.11) * bend * g.misc.w;
  w.z += cos(ph * 0.8) * 0.05 * bend * g.misc.w;
  let hd = w.xz - g.hero.xz; let hl = length(hd);                                          // grass parts around the wayfarer's feet
  let push = (1.0 - smoothstep(0.2, 1.1, hl)) * bend * step(0.5, g.hero.w);
  w.x += hd.x / max(hl, 0.06) * push * 0.6; w.z += hd.y / max(hl, 0.06) * push * 0.6; w.y -= push * 0.25;
  let sun = normalize(g.sunDir.xyz);
  let lit = sunny * (0.45 + 0.4 * max(sun.y, 0.0) + 0.2 * t);
  var amb = mix(g.ground.rgb, g.sky.rgb, 0.82) * mix(vec3f(0.86, 0.93, 1.10), vec3f(1.0), lit);
  var tn = mix(tint, dot(tint, vec3f(0.3, 0.6, 0.1)) * vec3f(1.35, 1.08, 0.52), autumn * 0.7);
  tn = mix(tn, vec3f(0.90, 0.92, 0.95), snow * (0.35 + 0.55 * t));
  var col = mix(tn * 0.50, tn * 1.12 + vec3f(0.03, 0.03, 0.0), pow(t, 0.7)) * (amb + g.sunCol.rgb * lit);
  col *= mix(mix(0.5, 1.0, open), 1.0, t * 0.5);
  col *= 1.0 + 0.14 * sin(ip.x * 0.22 + ip.z * 0.17 - g.misc.x * 1.3) * t;
  if (g.atm.z > 0.5) { let vd = normalize(w - g.camPos.xyz); col += tn * g.sunCol.rgb * lit * t * pow(max(dot(vd, sun), 0.0), 3.0) * 1.5; }      // blades glow when the sun is behind them
  let lv = g.lamp.xyz - w; let la = clamp(1.0 - length(lv) / max(g.lamp.w, 0.01), 0.0, 1.0);
  col += tn * g.lampCol.rgb * la * la * (0.55 + 0.45 * t);
  var o: VO; o.wpos = w; o.pos = g.viewProj * vec4f(w, 1.0); o.col = grade(col); return o;
}
@fragment fn fs(i: VO) -> @location(0) vec4f { return vec4f(fogged(i.col, i.wpos), distance(i.wpos, g.camPos.xyz)); }`;

// Every tuft of the field, once a frame, on the GPU: is it in view, is it near enough to keep (far off, fewer stand, and those are broader), and what light falls on it?
// What is left goes into one of two lists, whole tufts and simple ones, each drawn with a single indirect call.
const SOW = GSTRUCT + /* wgsl */`
struct Draw { verts: u32, n: atomic<u32>, first: u32, zero: u32 };
@group(0) @binding(0) var<uniform> g: G;
@group(0) @binding(1) var<uniform> u: vec4f;                                   // how many tufts, how thick, how far, room in a list
@group(0) @binding(2) var<storage, read> field: array<f32>;
@group(0) @binding(3) var<storage, read_write> sown: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> calls: array<Draw, 2>;
@group(0) @binding(5) var shadowTex: texture_depth_2d;
@group(0) @binding(6) var shadowSmp: sampler_comparison;
@group(0) @binding(7) var grainTex: texture_2d<f32>;
@group(0) @binding(8) var repSmp: sampler;
@group(0) @binding(9) var aoTex: texture_2d<f32>;
@group(0) @binding(10) var linSmp: sampler;
fn vn(p: vec2f) -> f32 { let i = floor(p); let f = p - i; return textureSampleLevel(grainTex, repSmp, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0, 0.0).r; }
${CLOUDSHADE}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x; if (i >= u32(u.x)) { return; } let o = i * 9u; let ip = vec3f(field[o], field[o + 1u], field[o + 2u]); let h = field[o + 3u];
  let c = g.viewProj * vec4f(ip + vec3f(0.0, h * 0.5, 0.0), 1.0); let m = 1.2 + 0.03 * c.w; if (c.w < -0.5 || abs(c.x) > c.w + m * 2.0 || c.y > c.w + m || c.y < -c.w - m * 2.4) { return; }
  let away = distance(ip, g.camPos.xyz); let keep = u.y * (1.0 - 0.72 * smoothstep(24.0, 62.0, away)) * (1.0 - smoothstep(u.z - 14.0, u.z, away)); let r = fract(f32(i) * 0.61803399); if (r > keep) { return; }
  let sun = normalize(g.sunDir.xyz); let lp = g.lightVP * vec4f(ip + vec3f(0.0, 0.25 + h * 0.5, 0.0) + sun * 0.15, 1.0); let uv = lp.xy * vec2f(0.5, -0.5) + 0.5; var s = 1.0;
  if (all(uv > vec2f(0.0)) && all(uv < vec2f(1.0)) && lp.z < 1.0) { let e = 0.0011; s = (textureSampleCompareLevel(shadowTex, shadowSmp, uv + vec2f(e, e), lp.z - 0.0022) + textureSampleCompareLevel(shadowTex, shadowSmp, uv - vec2f(e, -e), lp.z - 0.0022) + textureSampleCompareLevel(shadowTex, shadowSmp, uv + vec2f(-e, -e), lp.z - 0.0022) + textureSampleCompareLevel(shadowTex, shadowSmp, uv + vec2f(e, -e), lp.z - 0.0022)) * 0.25; }
  let open = textureSampleLevel(aoTex, linSmp, (ip.xz - ${AO_MIN.toFixed(1)}) / ${AO_SPAN.toFixed(1)}, 0.0).r; let far = away > 34.0; let k = select(0u, 1u, far); let at = atomicAdd(&calls[k].n, 1u); let room = u32(u.w); if (at >= room) { return; }
  let q = (at + k * room) * 3u; sown[q] = vec4f(ip, h * mix(1.0, 1.15, smoothstep(24.0, 62.0, away))); sown[q + 1u] = vec4f(field[o + 4u], field[o + 5u], s * cloud(ip.xz), open); sown[q + 2u] = vec4f(field[o + 6u], field[o + 7u], field[o + 8u], select(1.0, 1.9, far) * (1.0 + 0.6 * smoothstep(30.0, 62.0, away)));
}`;

// the scene, smeared along the way each point has moved since the last frame, with the clouds and mist laid over it
const COMBINE = GSTRUCT + /* wgsl */`
@group(0) @binding(0) var<uniform> g: G;
@group(1) @binding(0) var scene: texture_2d<f32>;
@group(1) @binding(1) var smp: sampler;
@group(1) @binding(2) var vol: texture_2d<f32>;
@group(1) @binding(3) var skyLut: texture_2d<f32>;
@group(1) @binding(4) var linSmp: sampler;
${SKYLOOK}
${AIR}
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i32(i & 1u) * 4 - 1), f32(i32(i >> 1u) * 4 - 1), 0.0, 1.0); }
@fragment fn fs(@builtin(position) q: vec4f) -> @location(0) vec4f {
  let dim = vec2f(textureDimensions(scene)); let uv = q.xy / dim; let c0 = textureLoad(scene, vec2i(q.xy), 0); let dist = c0.a; var c = c0.rgb;
  if (g.sunT.w > 0.01) {
    let far = g.invVP * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 1.0, 1.0); let wp = g.camPos.xyz + normalize(far.xyz / far.w - g.camPos.xyz) * min(dist, 900.0);
    let was = g.prevVP * vec4f(wp, 1.0); var vel = (uv - (was.xy / max(was.w, 0.01) * vec2f(0.5, -0.5) + 0.5)) * dim * g.sunT.w; let own = distance(wp.xz, g.hero.xz);
    vel *= smoothstep(1.0, 1.9, max(own, abs(wp.y - g.hero.y - 0.9)));                             // the wayfarer keeps pace with the camera, and stays sharp
    let len = length(vel); let cap = dim.y * 0.022; if (len > cap) { vel *= cap / len; }
    if (len > 0.8) { let j = fract(52.9829189 * fract(dot(q.xy, vec2f(0.06711056, 0.00583715)))) - 0.5; var w = 1.0;
      for (var k = 0; k < 8; k++) { let s = textureSampleLevel(scene, smp, uv + vel * ((f32(k) + 0.5 + j) / 8.0 - 0.5) / dim, 0.0); let ok = select(0.0, 1.0, s.a > dist - 2.0); c += s.rgb * ok; w += ok; } c /= w; }
  }
  if (dist < 1385.0 && g.cold.z < 0.5 && g.camPos.w <= 1.5) {      // the air between (the sky and the far mountains have theirs already: js/ranges.js)
    let end = g.invVP * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 1.0, 1.0); let air = airAt(g.camPos.xyz + normalize(end.xyz / end.w - g.camPos.xyz) * dist); let k = 1.0 - smoothstep(1180.0, 1385.0, dist); c = mix(c, c * air[1] + air[0] * (1.0 - air[1]), k);
  }
  let vd = vec2f(textureDimensions(vol)); let vp = q.xy / 4.0 - 0.5; let vi = floor(vp); let f = vp - vi; var V = vec4f(0.0); var ws = 0.0;      // the quarter-size clouds, taken only from texels that looked as far as this pixel does
  for (var k = 0; k < 4; k++) { let o = vec2f(f32(k & 1), f32(k >> 1)); let t = clamp(vi + o, vec2f(0.0), vd - 1.0); let td = textureLoad(scene, vec2i(min(t * 4.0 + 1.5, dim - 1.0)), 0).a; let b = mix(1.0 - f.x, f.x, o.x) * mix(1.0 - f.y, f.y, o.y); let w = (b + 0.002) / (0.04 + abs(td - dist) / max(dist, 1.0)); V += textureLoad(vol, vec2i(t), 0) * w; ws += w; }
  V /= ws;
  if (dist > 45.0) { var S = vec4f(0.0);      /* (far off and in the sky no edge is near enough to matter) */  for (var k = 0; k < 9; k++) { let o = vec2f(f32(k % 3) - 1.0, f32(k / 3) - 1.0); S += textureSampleLevel(vol, smp, (q.xy + o * 5.0) / (vd * 4.0), 0.0); } V = S / 9.0; }
  return vec4f(c * V.a + V.rgb, dist);
}`;

// what is drawn over the settled scene: it has no depth buffer there, and looks at the scene's own distances instead, so that glows fade into what they touch
const OVER = LIT + WATERFACE + /* wgsl */`
fn gapAt(i: VO) -> f32 { return textureLoad(sceneT, vec2i(i.pos.xy), 0).a - distance(i.wpos, g.camPos.xyz); }
@fragment fn fsBlendSoft(i: VO) -> @location(0) vec4f { let q = gapAt(i); if (q < -0.03) { discard; } let c = shade(i); return vec4f(c.rgb, c.a * clamp(q / 0.22 + 0.25, 0.0, 1.0)); }
@fragment fn fsFallsSoft(i: VO) -> @location(0) vec4f { let q = gapAt(i); if (q < -0.03) { discard; } let c = cascade(i); return vec4f(c.rgb, c.a * clamp(q / 0.12 + 0.3, 0.0, 1.0)); }`;

const POST = /* wgsl */`
struct P { a: vec4f, b: vec4f, lift: vec4f, gamma: vec4f, gain: vec4f, film: vec4f, air: array<vec4f, 7> };            // a: texel.xy, dir.xy   b: time, dof, bloom, dusk   the grade: lift + saturation, gamma + contrast, gain + vignette, haze in the blacks, how much of the film curve, its own exposure, exposure
@group(0) @binding(0) var<uniform> u: P;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var smp: sampler;
@group(0) @binding(3) var src2: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i32(i & 1u) * 4 - 1), f32(i32(i >> 1u) * 4 - 1), 0.0, 1.0); }
@fragment fn fsBright(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let uv = p.xy * u.a.xy; var c = vec3f(0.0);
  for (var y = -1; y <= 1; y += 2) { for (var x = -1; x <= 1; x += 2) { c += textureSampleLevel(src, smp, uv + vec2f(f32(x), f32(y)) * u.a.xy * 0.25, 0.0).rgb; } }
  c *= 0.25; let l = max(c.r, max(c.g, c.b));
  return vec4f(c * smoothstep(0.78, 1.25, l), 1.0);
}
@fragment fn fsBlur(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let uv = p.xy * u.a.xy; let d = u.a.zw * u.a.xy;
  var c = textureSampleLevel(src, smp, uv, 0.0).rgb * 0.227;
  c += (textureSampleLevel(src, smp, uv + d * 1.385, 0.0).rgb + textureSampleLevel(src, smp, uv - d * 1.385, 0.0).rgb) * 0.316;
  c += (textureSampleLevel(src, smp, uv + d * 3.231, 0.0).rgb + textureSampleLevel(src, smp, uv - d * 3.231, 0.0).rgb) * 0.070;
  return vec4f(c, 1.0);
}
// hot air over a fire: what lies behind it is seen a little out of its place, and the place keeps changing. Only behind: the picture's fourth part says how far off each point is
fn wob(p: vec2f) -> f32 { let i = floor(p); let f = p - i; let w = f * f * (3.0 - 2.0 * f); let h = fract(sin(vec4f(dot(i, vec2f(127.1, 311.7)), dot(i + vec2f(1.0, 0.0), vec2f(127.1, 311.7)), dot(i + vec2f(0.0, 1.0), vec2f(127.1, 311.7)), dot(i + 1.0, vec2f(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, w.x), mix(h.z, h.w, w.x), w.y); }
fn hotAir(uv: vec2f) -> vec2f {
  var o = vec2f(0.0); let n = i32(u.air[0].x); let t = u.b.x; for (var k = 0; k < n; k++) { let f = u.air[k + 1]; let d = vec2f((uv.x - f.x) * u.air[0].y, f.y - uv.y) / max(f.z, 0.001); if (abs(d.x) > 0.5 || d.y < -0.12 || d.y > 1.0) { continue; }
    let m = smoothstep(0.16 + 0.30 * d.y, 0.02, abs(d.x)) * smoothstep(-0.12, 0.12, d.y) * smoothstep(1.0, 0.30, d.y); if (m <= 0.0 || textureSampleLevel(src, smp, uv, 0.0).a < f.w - 0.25) { continue; }
    let q = vec2f(d.x * 9.0 + f.x * 40.0, d.y * 6.5 - t * 1.9); let a = wob(q) * 0.65 + wob(q * 2.3 + vec2f(3.0, -t * 1.6)) * 0.35; let b = wob(q + 17.0) * 0.65 + wob(q * 2.1 + vec2f(9.0, -t * 1.4)) * 0.35; o += vec2f((a - 0.5) / u.air[0].y, (b - 0.5) * 0.55) * m * f.z * 0.052; }
  return o;
}
@fragment fn fsFinal(@builtin(position) p: vec4f) -> @location(0) vec4f {
  var uv = p.xy * u.a.xy; if (u.air[0].x > 0.5) { uv += hotAir(uv); }
  // tilt-shift: sharp across the middle band, soft toward the top and bottom of the frame
  let r = smoothstep(0.20, 0.52, abs(uv.y - 0.54)) * u.b.y * (1.0 - 0.82 * smoothstep(40.0, 105.0, textureSampleLevel(src, smp, uv, 0.0).a));      // (but what lies far off is left sharp: the mountains are there to be seen)
  var c = textureSampleLevel(src, smp, uv, 0.0).rgb;
  if (u.a.z > 0.0 && r < 0.6) {                                 // drawn smaller than the screen: put the edge back, but never past what is really next to it
    let e = u.a.zw; let n = textureSampleLevel(src, smp, uv - vec2f(0.0, e.y), 0.0).rgb; let s = textureSampleLevel(src, smp, uv + vec2f(0.0, e.y), 0.0).rgb; let w = textureSampleLevel(src, smp, uv - vec2f(e.x, 0.0), 0.0).rgb; let q = textureSampleLevel(src, smp, uv + vec2f(e.x, 0.0), 0.0).rgb;
    let lo = min(c, min(min(n, s), min(w, q))); let hi = max(c, max(max(n, s), max(w, q))); c = clamp(c + (c - (n + s + w + q) * 0.25) * 0.55, lo, hi);
  }
  if (r > 0.02) {
    let a0 = fract(52.9829189 * fract(dot(p.xy, vec2f(0.06711056, 0.00583715)))) * 6.2832;
    for (var k = 0; k < 8; k++) { let t = f32(k) * 0.7854 + a0; c += textureSampleLevel(src, smp, uv + vec2f(cos(t), sin(t)) * u.a.xy * r * (0.5 + 0.5 * f32(k % 2)), 0.0).rgb; }
    c /= 9.0;
  }
  c += textureSampleLevel(src2, smp, uv, 0.0).rgb * u.b.z; c *= u.film.w;
  c = min(c, 0.82 + (c - 0.82) / (1.0 + max(c - 0.82, vec3f(0.0)) * 1.6));     // soft shoulder
  // the grade: dark, middle and bright each with a colour of their own (lift, gamma, gain), then saturation, contrast on a film's curve, and the lens's darker corners
  if (u.film.y > 0.001) { c = mix(c, agx(pow(max(c, vec3f(0.0)), vec3f(2.2)) * u.film.z), u.film.y); }
  c = pow(max(c * u.gain.rgb + u.lift.rgb * (1.0 - c), vec3f(0.0)), 1.0 / u.gamma.rgb);
  let l = dot(c, vec3f(0.299, 0.587, 0.114)); c = max(mix(vec3f(l), c, u.lift.a), vec3f(0.0));
  c = mix(c, c * c * (3.0 - 2.0 * c), u.gamma.a);
  c = mix(c, vec3f(0.80, 0.84, 0.76), u.film.x);
  let q = uv - vec2f(0.5, 0.48); c *= 1.0 - dot(q, q) * u.gain.a;
  c += (hash(p.xy + u.b.x) - 0.5) * 0.018;
  return vec4f(clamp(c, vec3f(0.0), vec3f(1.0)), 1.0);
}
fn hash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
${AGX}`;

export async function createRenderer(canvas, opts = {}) {
  if (!navigator.gpu) throw new Error('WebGPU is not available in this browser.');
  const { adapter, device, timed } = await openGpu(navigator.gpu), warm = sideBySide(device);      // (js/chip.js: with a second try for drivers that refuse the first)
  const chip = chipOf(adapter), judged = (opts.judge && opts.judge(chip)) || {}, small = judged.small ?? opts.small; if (small && !window.__notSlim) { const mk0 = device.createShaderModule.bind(device); try { device.createShaderModule = (d) => mk0({ ...d, code: (window.__wgsl || []).reduce((c, [x, y]) => c.split(x).join(y), d.code.replace('const SLIM = false;', 'const SLIM = true;')) }); } catch { /* then as on a computer */ } }      // what the chip is decides how much it is given (js/chip.js)
  const ctx = canvas.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: 'opaque' });
  const bin = [];                                                        // buffers nobody needs any more (see sweepUp)
  // Places in shared buffers. Each thing drawn keeps a few numbers on the card; to send every one of them by itself costs a phone more than the sending. So they live side by side, `per` numbers
  // each, 256 to a buffer: the page writes into its own copy, and each buffer that was touched is sent once, just before the frame is handed over.
  const shelves = []; function shelf(per, use, layout) {
    const n = 256, bytes = Math.ceil(use * 4 / 16) * 16, S_ = { blocks: [], free: [] }; shelves.push(S_);
    S_.take = () => { if (!S_.free.length) { const buf = device.createBuffer({ size: per * 4 * n, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }), blk = { buf, data: new Float32Array(per * n), lo: 1e9, hi: -1 }; S_.blocks.push(blk); for (let k = n - 1; k >= 0; k--) S_.free.push({ blk, at: k * per, data: blk.data.subarray(k * per, k * per + use), bind: null }); }
      const p = S_.free.pop(); p.data.fill(0); if (!p.bind && layout()) p.bind = device.createBindGroup({ layout: layout(), entries: [{ binding: 0, resource: { buffer: p.blk.buf, offset: p.at * 4, size: bytes } }] }); return p; };
    S_.touch = (p) => { const b = p.blk; if (p.at < b.lo) b.lo = p.at; if (p.at + use > b.hi) b.hi = p.at + use; };
    S_.res = (p) => ({ buffer: p.blk.buf, offset: p.at * 4, size: bytes }); S_.drop = (p) => bin.push({ destroy() { S_.free.push(p); } }); return S_;
  }
  const sendShelves = () => { for (const s of shelves) for (const b of s.blocks) if (b.hi > b.lo) { device.queue.writeBuffer(b.buf, b.lo * 4, b.data, b.lo, b.hi - b.lo); b.lo = 1e9; b.hi = -1; } };
  const SHADOW = 2048, SAMPLES = 4, HDR = 'rgba16float', dprCap = judged.dprCap || opts.dprCap || 2;
  const lean = await leanBuffers(device, { samples: SAMPLES, color: HDR, depth: 'depth24plus' });      // 0, or the flag for buffers that need no memory (js/chip.js)

  const bglG = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 3, buffer: {} }] });
  const bglO = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 3, buffer: {} }] });
  const bglS = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: 3, texture: { sampleType: 'depth' } }, { binding: 1, visibility: 3, sampler: { type: 'comparison' } },
    { binding: 2, visibility: 3, texture: {} }, { binding: 3, visibility: 3, sampler: {} }, { binding: 4, visibility: 2, texture: {} }, { binding: 5, visibility: 3, texture: { viewDimension: '2d-array' } }, { binding: 6, visibility: 2, texture: { viewDimension: '2d-array' } },
    { binding: 7, visibility: 3, texture: {} }, { binding: 8, visibility: 2, texture: {} }, { binding: 9, visibility: 3, sampler: {} },
    { binding: 10, visibility: 3, texture: { viewDimension: '2d-array' } }, { binding: 11, visibility: 3, buffer: {} }, { binding: 12, visibility: 3, buffer: {} }, { binding: 13, visibility: 3, texture: {} }, { binding: 14, visibility: 2, texture: { viewDimension: '2d-array' } }, { binding: 15, visibility: 3, texture: {} }, { binding: 16, visibility: 2, texture: { viewDimension: '2d-array' } }] });
  const lit = device.createShaderModule({ code: LIT }), sh = device.createShaderModule({ code: COMMON }), grassMod = device.createShaderModule({ code: GRASS }), postMod = device.createShaderModule({ code: POST });
  const vbuf = [{ arrayStride: VERT * 4, attributes: [
    { shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' },
    { shaderLocation: 2, offset: 24, format: 'float32x3' }, { shaderLocation: 3, offset: 36, format: 'float32' }] }];
  const layoutLit = device.createPipelineLayout({ bindGroupLayouts: [bglG, bglO, bglS] });
  const blend = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
  const mk = (fsEntry, blended, cull, vsEntry = 'vs', count = SAMPLES, constants = {}) => device.createRenderPipeline({
    layout: layoutLit, vertex: { module: lit, entryPoint: vsEntry, buffers: vbuf },
    fragment: { module: lit, entryPoint: fsEntry, constants, targets: [blended ? { format: HDR, blend, writeMask: 7 } : { format: HDR }] },      // (what is seen through leaves the distance behind it alone)
    primitive: { topology: 'triangle-list', cullMode: cull },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: !blended, depthCompare: 'less' },
    multisample: { count },
  });
  const slim = small && !window.__notSlim, fsA = slim ? 'fsSlim' : 'fs', main = { EYE: 0 }, pOpaque = mk(fsA, false, 'none', 'vs', SAMPLES, main), pGround = mk(fsA, false, 'none', 'vs', SAMPLES, { EYE: 0, KIND: 3, HOLE: 0 }), pGround4 = mk('fs', false, 'none', 'vs', SAMPLES, { EYE: 0, KIND: 3 }), pSky = mk(slim ? 'fsSky' : 'fs', false, 'none', 'vs', SAMPLES, { EYE: 0, KIND: 2 }), pSolid = mk(fsA, false, 'none', 'vs', SAMPLES, { EYE: 0, CUT: 0 }), pBlend = mk(slim ? 'fsSlimBlend' : 'fsBlend', true, 'back'), pWater = mk('fsWater', true, 'none', 'vsWater'), pFalls = mk('fsFalls', true, 'none'), pMirror = mk(slim ? 'fsSlimMirror' : 'fs', false, 'none', 'vs', 1);
  const pShadow = device.createRenderPipeline({
    layout: device.createPipelineLayout({ bindGroupLayouts: [bglG, bglO] }),
    vertex: { module: sh, entryPoint: 'vsShadow', buffers: vbuf },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 2, depthBiasSlopeScale: 2.5 },
  });
  const pGrass = device.createRenderPipeline({
    layout: layoutLit,
    vertex: { module: grassMod, entryPoint: 'vs', buffers: [
      { arrayStride: 24, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }] },
      { arrayStride: 36, stepMode: 'instance', attributes: [{ shaderLocation: 2, offset: 0, format: 'float32x3' }, { shaderLocation: 3, offset: 12, format: 'float32x3' }, { shaderLocation: 4, offset: 24, format: 'float32x3' }] }] },
    fragment: { module: grassMod, entryPoint: 'fs', targets: [{ format: HDR }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
    multisample: { count: SAMPLES },
  });
  // post
  const bglP = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 2, buffer: {} }, { binding: 1, visibility: 2, texture: {} }, { binding: 2, visibility: 2, sampler: {} }, { binding: 3, visibility: 2, texture: {} }] });
  const mkPost = (entry, fmt) => device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [bglP] }), vertex: { module: postMod, entryPoint: 'vs' }, fragment: { module: postMod, entryPoint: entry, targets: [{ format: fmt }] }, primitive: { topology: 'triangle-list' } });
  const pBright = mkPost('fsBright', HDR), pBlur = mkPost('fsBlur', HDR), pFinal = mkPost('fsFinal', format);
  const linear = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
  const uPost = [0, 1, 2, 3].map(() => device.createBuffer({ size: 208, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));

  const gData = new Float32Array(160); const land = [-30, -30];      // where the close ground's maps begin: they follow the wayfarer beyond the valley (js/roam.js)
  const gBuf = device.createBuffer({ size: 640, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const gBind = device.createBindGroup({ layout: bglG, entries: [{ binding: 0, resource: { buffer: gBuf } }] });
  const shadowTex = device.createTexture({ size: [SHADOW, SHADOW], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }), shadowKept = device.createTexture({ size: [SHADOW, SHADOW], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }), keptView = shadowKept.createView();
  const shadowView = shadowTex.createView();
  const aoTex = device.createTexture({ size: [AO_SIZE, AO_SIZE], format: 'r8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
  device.queue.writeTexture({ texture: aoTex }, new Uint8Array(AO_SIZE * AO_SIZE).fill(255), { bytesPerRow: AO_SIZE }, [AO_SIZE, AO_SIZE]);
  const CD_BUF = GPUBufferUsage.COPY_DST, RT_ = GPUTextureUsage.RENDER_ATTACHMENT, TB_ = GPUTextureUsage.TEXTURE_BINDING, CD_ = GPUTextureUsage.COPY_DST;
  const repeat = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' });
  const lutView = device.createTexture({ size: [LUT_W, LUT_H], format: HDR, usage: RT_ | TB_ }).createView(), noiseView = cloudNoise(device);
  const dab = (px) => { const t = device.createTexture({ size: [1, 1], format: 'rgba8unorm', usage: TB_ | CD_ }); device.queue.writeTexture({ texture: t }, new Uint8Array(px), { bytesPerRow: 4 }, [1, 1]); return t.createView(); };
  const grainView = (() => { const t = device.createTexture({ size: [256, 256], format: 'r8unorm', usage: TB_ | CD_ }), d = new Uint8Array(65536); let s = 20261227; for (let i = 0; i < 65536; i++) { s = Math.imul(s ^ (s >>> 15), 1 | s); s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s; d[i] = ((s ^ (s >>> 14)) >>> 0) & 255; s = (s + 0x6d2b79f5) | 0; } device.queue.writeTexture({ texture: t }, d, { bytesPerRow: 256 }, [256, 256]); return t.createView(); })();
  let surf = blankSurfaces(device), splatView = dab([0, 0, 0, 0]), wornView = dab([128, 128, 128, 0]);
  const U_ = GPUBufferUsage.UNIFORM | CD_BUF, SB = GPUTextureUsage.STORAGE_BINDING, buffer = (size, usage) => device.createBuffer({ size, usage });
  const WN = small || opts.waves === 128 ? WAVE_N : 256, WLEV = Math.log2(WN) - 1, waveTex = device.createTexture({ size: [WN, WN, SEA.layers], mipLevelCount: WLEV, format: HDR, usage: TB_ | SB | GPUTextureUsage.COPY_SRC }), waveView = waveTex.createView({ dimension: '2d-array' }),      /* layers: the river's two tiles, then the sea's (js/waveworks.js). A computer gets them twice as fine */ envBuf = buffer(144, U_ | GPUBufferUsage.STORAGE), lampBuf = buffer(16 + LAMP_MAX * 32, U_), lampData = new Float32Array(4 + LAMP_MAX * 8);
  const cmp = device.createSampler({ compare: 'less', magFilter: 'linear', minFilter: 'linear' }), aoView = aoTex.createView(); let sBind = null;
  const grainsAll = grainStack(device, small ? 256 : 512), grainsView = grainsAll.view, matsynth = createMatsynth(device, grainsAll, { soft: pretend(adapter), ask: opts.matsynth || 0 }), NOMELT = new Float32Array(16);           // bark, cloth, rushes, moss, old paint, snow, sand, bamboo: made here, not fetched
  const prints = { on: false, tex: device.createTexture({ size: [1024, 1024], format: 'r8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }) }, printView = prints.tex.createView();
  const setPrints = (data, x, y, w, h) => { prints.on = true; device.queue.writeTexture({ texture: prints.tex, origin: [x, y] }, data, { bytesPerRow: w }, [w, h]); };
  const bindScene = () => { sBind = device.createBindGroup({ layout: bglS, entries: [shadowView, cmp, aoView, linear, lutView, surf.color, surf.detail, splatView, wornView, repeat, waveView, { buffer: envBuf }, { buffer: lampBuf }, grainView, grainsView, printView, surf.arch].map((resource, binding) => ({ binding, resource })) }); };
  bindScene();
  const setSurfaces = (v) => { surf = { ...surf, ...v }; bindScene(); };
  // ---- the sky's table, the clouds, and what is done to the finished scene
  const full = (code, layouts, fmt, name) => { const m = device.createShaderModule({ code }); if (name) named.push([name, m]); else extra.push(m); return device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: layouts }), vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets: [{ format: fmt }] }, primitive: { topology: 'triangle-list' } }); }, extra = [];
  const bglV = device.createBindGroupLayout({ entries: [{ binding: 5, visibility: 2, texture: { sampleType: 'depth' } }, { binding: 6, visibility: 2, sampler: { type: 'comparison' } }, { binding: 7, visibility: 2, buffer: {} }, { binding: 0, visibility: 2, texture: {} }, { binding: 1, visibility: 2, sampler: {} }, { binding: 2, visibility: 2, texture: { viewDimension: '3d' } }, { binding: 3, visibility: 2, sampler: {} }, { binding: 4, visibility: 2, texture: {} }, { binding: 8, visibility: 2, texture: { sampleType: 'unfilterable-float' } }, { binding: 9, visibility: 2, texture: {} }] });
  const noGround = device.createTexture({ size: [1, 1], format: 'r32float', usage: GPUTextureUsage.TEXTURE_BINDING }).createView();      // until the near window's heights are made
  const bglC = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 2, texture: {} }, { binding: 1, visibility: 2, sampler: {} }, { binding: 2, visibility: 2, texture: {} }, { binding: 3, visibility: 2, texture: {} }, { binding: 4, visibility: 2, sampler: {} }] });
  const pLut = full(SKYLUT(GSTRUCT), [bglG], HDR), pVol = full(VOLUME(GSTRUCT + LAMPSTRUCT, N, WATER_Y), [bglG, bglV], HDR), pCombine = full(COMBINE, [bglG, bglC], HDR);
  // ---- what is worked out before anything is drawn: waves, ripples, the sky's light, small things in the air
  const mod = (name, code) => { const m = device.createShaderModule({ code }); named.push([name, m]); return m; }, named = [];
  const comp = (m, entryPoint) => device.createComputePipeline({ layout: 'auto', compute: { module: m, entryPoint } }), bindOf = (pipe, list, k = 0) => device.createBindGroup({ layout: pipe.getBindGroupLayout(k), entries: list.map(([binding, resource]) => ({ binding, resource })) });
  const W = { ready: false, drops: [], emits: [], ptr: 0, fall: [0, 0, 0, 0], fall2: [1, 0, 0, 0], trees: [], flip: 0, was: [0, 0], parts: 0 };
  function wake() {                                                                                     // made when first needed: a slow device never pays for it
    if (W.ready) return; W.ready = true;
    const h0 = spectrum(11, WN), hb = buffer(h0.byteLength, GPUBufferUsage.STORAGE | CD_BUF), fb = buffer(h0.byteLength, GPUBufferUsage.STORAGE); device.queue.writeBuffer(hb, 0, h0);
    W.sea = createSea(device, { N: WN, tex: waveTex, levels: WLEV, repeat, comp, mod, local: !small });
    const m = mod('waves', FFT(WN)); W.uT = buffer(16, U_); W.rows = comp(m, 'rows'); W.cols = comp(m, 'cols'); W.bRows = bindOf(W.rows, [[0, { buffer: W.uT }], [1, { buffer: hb }], [2, { buffer: fb }]]); W.bCols = bindOf(W.cols, [[2, { buffer: fb }], [3, waveTex.createView({ dimension: '2d-array', baseArrayLayer: 0, arrayLayerCount: WAVE_TILES.length, mipLevelCount: 1 })]]);
    W.rip = [0, 1].map(() => device.createTexture({ size: [RIP_N, RIP_N], format: HDR, usage: TB_ | SB }).createView()); W.uR = buffer(48 + 256, U_); W.pRip = comp(mod('ripples', RIPPLE), 'main');
    W.env = comp(mod('sky light', ENV(GSTRUCT, SKYLOOK)), 'main'); W.bEnv = bindOf(W.env, [[0, { buffer: gBuf }], [1, lutView], [2, linear], [3, { buffer: envBuf }]]);
    W.uP = buffer(96 + 24 * 16 + 48 * 16, U_); W.pSim = comp(mod('particles', PARTSIM), 'main'); W.uF = buffer(32, U_);
    W.bglF = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 3, buffer: {} }, { binding: 1, visibility: 2, texture: {} }, { binding: 2, visibility: 2, texture: {} }, { binding: 3, visibility: 3, texture: {} }, { binding: 4, visibility: 3, texture: {} }] });
    const over = mod('water', OVER), lay = device.createPipelineLayout({ bindGroupLayouts: [bglG, bglO, bglS, W.bglF] }), onto = (fsEntry, vsEntry, target) => device.createRenderPipeline({ layout: lay, vertex: { module: over, entryPoint: vsEntry, buffers: vbuf }, fragment: { module: over, entryPoint: fsEntry, targets: [target] }, primitive: { topology: 'triangle-list', cullMode: fsEntry === 'fsBlendSoft' ? 'back' : 'none' } }), see = { format: HDR, blend, writeMask: 7 };
    W.pFace = onto('fsFace', 'vsFace', { format: HDR }); W.pFall = onto('fsFallsSoft', 'vs', see); W.pSoft = onto('fsBlendSoft', 'vs', see);
    W.bglD = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 1, buffer: {} }, { binding: 1, visibility: 1, buffer: { type: 'read-only-storage' } }, { binding: 2, visibility: 2, texture: {} }] });
    { W.bglR = W.bglR || device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 2, texture: { sampleType: 'unfilterable-float' } }] }); const m = mod('rain and snow', FALLING(GSTRUCT, true)); W.pRain = device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [bglG, W.bglR] }), vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets: [see] }, primitive: { topology: 'triangle-list' } }); }
    const pm = mod('particles drawn', PARTDRAW(GSTRUCT, SKYLOOK)); W.pDraw = device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [bglG, W.bglD] }), vertex: { module: pm, entryPoint: 'vs' }, fragment: { module: pm, entryPoint: 'fs', targets: [see] }, primitive: { topology: 'triangle-list' } });
    const bT = (n) => device.createBindGroupLayout({ entries: Array.from({ length: n }, (_, binding) => ({ binding, visibility: 2, texture: {} })) }); W.bgl1 = bT(1); W.bgl2 = bT(2);
    W.pSsil = full(SSIL(GSTRUCT), [bglG, W.bgl1], HDR, 'near light'); W.pDen = full(DENOISE, [W.bgl2], HDR, 'near light, smoothed'); W.pSet = full(SETTLE, [W.bgl2], HDR, 'settled');
    const bm = mod('bloom', BLOOM); W.bglB = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 2, buffer: {} }, { binding: 1, visibility: 2, texture: {} }, { binding: 2, visibility: 2, sampler: {} }] }); const bl = device.createPipelineLayout({ bindGroupLayouts: [W.bglB] }), bp = (e, bld) => device.createRenderPipeline({ layout: bl, vertex: { module: bm, entryPoint: 'vs' }, fragment: { module: bm, entryPoint: e, targets: [bld ? { format: HDR, blend: { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } } } : { format: HDR }] }, primitive: { topology: 'triangle-list' } }); W.pDown = bp('down'); W.pUp = bp('up', true);
    W.gBuf2 = buffer(640, U_); W.gBind2 = device.createBindGroup({ layout: bglG, entries: [{ binding: 0, resource: { buffer: W.gBuf2 } }] });
    { const nm = mod('near ground', NEARGROUND), bgl = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 1, texture: { sampleType: 'unfilterable-float' } }, { binding: 1, visibility: 1, texture: {} }] }); W.pNear = device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [bglG, bglO, bglS, bgl] }), vertex: { module: nm, entryPoint: 'vsNear' }, fragment: { module: nm, entryPoint: 'fs', targets: [{ format: HDR }] }, primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' }, multisample: { count: SAMPLES } });
      W.bNear = device.createBindGroup({ layout: bgl, entries: [{ binding: 0, resource: W.heights }, { binding: 1, resource: W.groundColor }] }); W.oNear = object().set(null, null, 1, 3.2); }
    W.pSow = comp(mod('grass, sown', SOW), 'main'); W.uS = buffer(16, U_); W.calls = buffer(32, GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT | CD_BUF);
    W.pSown = device.createRenderPipeline({ layout: layoutLit, vertex: { module: grassMod, entryPoint: 'vsSown', buffers: [{ arrayStride: 24, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }] }, { arrayStride: 48, stepMode: 'instance', attributes: [2, 3, 4].map((shaderLocation, k) => ({ shaderLocation, offset: k * 16, format: 'float32x4' })) }] },
      fragment: { module: grassMod, entryPoint: 'fs', targets: [{ format: HDR }] }, primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' }, multisample: { count: SAMPLES } });
    named.splice(0).forEach(look1);
  }
  const setWater = ({ flow, falls, trees }) => {
    const t = device.createTexture({ size: [flow.n, flow.n], format: 'rgba8unorm', usage: TB_ | CD_ }); device.queue.writeTexture({ texture: t }, flow.data, { bytesPerRow: flow.n * 4 }, [flow.n, flow.n]); W.flow = t.createView(); W.parts = 0; W.bRip = null;
    if (falls) { W.fall = [falls.x, WATER_Y, falls.z, 1]; W.fall2 = [falls.width * 1.15, falls.side, 0, 0]; } W.trees = trees || [];
  };
  // a touch on the water: where, how wide, how hard (metres down).   something thrown up: where, how many, how fast, what colour, and whether it is dust
  const disturb = (x, z, wide, hard) => { if (W.drops.length < 16) W.drops.push(x, z, wide, hard); }, emit = (o) => { if (W.emits.length < 8) W.emits.push(o); };
  function setParts(n) {
    if (W.parts === n || !W.flow || !W.heights) return; if (W.pBuf) bin.push(W.pBuf); W.parts = n; W.pBuf = buffer(n * 32, GPUBufferUsage.STORAGE); W.bSim = bindOf(W.pSim, [[0, { buffer: W.uP }], [1, { buffer: W.pBuf }], [2, W.flow], [3, W.heights], [4, linear]]); W.bDraw = null;
  }
  // the ground's own maps: what lies where (from geo.js), and what the rain has made of the slopes (worked out here, once)
  let gt = null;
  function setGround({ n, heights, splat, colors }, at = [-30, -30]) {
    const first = !gt;
    if (first) {
      const tex = (format) => device.createTexture({ size: [n, n], format, usage: TB_ | CD_ }), color = tex('rgba8unorm'), kinds = tex('rgba8unorm'), high = tex('r32float'), worn = device.createTexture({ size: [ERODE_SIZE, ERODE_SIZE], format: 'rgba8unorm', usage: RT_ | TB_ });
      const bgl = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 2, texture: { sampleType: 'unfilterable-float' } }] });
      gt = { n, color, kinds, high, worn: worn.createView(), pipe: full(ERODE(n), [bgl], 'rgba8unorm'), bind: device.createBindGroup({ layout: bgl, entries: [{ binding: 0, resource: high.createView() }] }) };
      W.groundColor = color.createView(); splatView = kinds.createView(); wornView = gt.worn; W.heights = high.createView();
    }
    device.queue.writeTexture({ texture: gt.color }, colors, { bytesPerRow: n * 4 }, [n, n]); device.queue.writeTexture({ texture: gt.kinds }, splat, { bytesPerRow: n * 4 }, [n, n]); device.queue.writeTexture({ texture: gt.high }, heights, { bytesPerRow: n * 4 }, [n, n]);
    const enc = device.createCommandEncoder(), p = enc.beginRenderPass({ colorAttachments: [{ view: gt.worn, loadOp: 'clear', storeOp: 'store' }] }); p.setPipeline(gt.pipe); p.setBindGroup(0, gt.bind); p.draw(3); p.end(); device.queue.submit([enc.finish()]);
    land[0] = at[0]; land[1] = at[1]; if (first) { bindScene(); ow = 0; } shore(n, heights);      // (ow: the targets and their bindings are made again, with the heights)
  }
  // how far it is to the nearest water, by the square (three quarters of a metre), for `mirrored` below: a distance swept over the grid twice
  let shoreN = 0, shoreD = null; function shore(n, heights) {
    const d = new Float32Array(n * n), at = (i, j) => (i < 0 || j < 0 || i >= n || j >= n ? 1e4 : d[j * n + i]); for (let k = 0; k < n * n; k++) d[k] = heights[k] < WATER_Y + 0.1 ? 0 : 1e4;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; if (d[k]) d[k] = Math.min(d[k], at(i - 1, j) + 0.75, at(i, j - 1) + 0.75, at(i - 1, j - 1) + 1.06, at(i + 1, j - 1) + 1.06); }
    for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const k = j * n + i; if (d[k]) d[k] = Math.min(d[k], at(i + 1, j) + 0.75, at(i, j + 1) + 0.75, at(i + 1, j + 1) + 1.06, at(i - 1, j + 1) + 1.06); } shoreN = n; shoreD = d;
  }
  // can the water show this thing at all? Seen from a height above the river, only what stands near the bank is in it: a thing `top` high, `far` from the eye, reaches the picture if the water is nearer
  // to it than far * top / (eye + top). Most of a village fails this, and was drawn upside down for nothing
  function inland(eye) { const up = Math.max(0.5, eye[1] - WATER_Y); return (x, top, z, r) => { if (!shoreD) return false; const i = Math.round((x - land[0]) / 0.75), j = Math.round((z - land[1]) / 0.75); if (i < 0 || j < 0 || i >= shoreN || j >= shoreN) return x < land[0] || z < land[1] || x > land[0] + 180 || z > land[1] + 180 ? true : false; const h = Math.max(0.2, top - WATER_Y), far = Math.hypot(x - eye[0], z - eye[2]) + r; return shoreD[j * shoreN + i] - r > far * h / (up + h) + 1.6; }; }
  // ---- what grows (js/flora.js): one mesh for every species and level of detail, one list of instances for every view
  const Fl = { field: null, ready: false };
  async function setLeaves(size) {                                 // the sprays, with smaller copies whose edge is moved so that as much of each is leaf as in the first
    const [ca, ma] = await Promise.all(['./tex/leaves.webp', './tex/leafmask.webp'].map(async u => { const q = await fetchAgain(u); return createImageBitmap(await q.blob()); })), n = LEAVES.length, levels = Math.log2(size) - 1, tex = device.createTexture({ size: [size, size, n], mipLevelCount: levels, format: 'rgba8unorm', usage: TB_ | CD_ }), cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
    for (let i = 0; i < n; i++) { let want = 0; for (let k = 0; k < levels; k++) { const s = size >> k; cv.width = cv.height = s; x.imageSmoothingQuality = 'high'; x.drawImage(ma, i % 4 * 512, (i >> 2) * 512, 512, 512, 0, 0, s, s); const m = x.getImageData(0, 0, s, s).data; x.drawImage(ca, i % 4 * 512, (i >> 2) * 512, 512, 512, 0, 0, s, s); const c = x.getImageData(0, 0, s, s).data, hist = new Uint32Array(256); for (let q = 0; q < m.length; q += 4) hist[m[q]]++;
      let cut = 128; if (!k) { for (let v = 128; v < 256; v++) want += hist[v]; want /= s * s; } else { let sum = 0; for (cut = 255; cut > 40; cut--) { sum += hist[cut]; if (sum >= want * s * s) break; } } const off = 128 - cut; for (let q = 0; q < m.length; q += 4) c[q + 3] = Math.max(0, Math.min(255, m[q] + off)); device.queue.writeTexture({ texture: tex, mipLevel: k, origin: [0, 0, i] }, c, { bytesPerRow: s * 4 }, [s, s]); } }
    Fl.leaf = device.createBindGroup({ layout: Fl.bgl, entries: [{ binding: 0, resource: tex.createView({ dimension: '2d-array' }) }, { binding: 1, resource: device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' }) }] }); Fl.ready = !!Fl.vb;
  }
  function setFlora(g, field) {
    const m = device.createShaderModule({ code: LIT.replace('@group(1) @binding(0) var<uniform> o: O;', 'var<private> o: O;') + FLORA }), code = (code_, layouts) => device.createPipelineLayout({ bindGroupLayouts: layouts }); look1(['what grows', m]);
    Fl.bgl = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 2, texture: { viewDimension: '2d-array' } }, { binding: 1, visibility: 2, sampler: {} }] });
    const buffers = [{ arrayStride: STRIDE, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'snorm8x4' }, { shaderLocation: 2, offset: 16, format: 'unorm16x2' }, { shaderLocation: 3, offset: 20, format: 'unorm8x4' }] }, { arrayStride: 32, stepMode: 'instance', attributes: [{ shaderLocation: 4, offset: 0, format: 'float32x4' }, { shaderLocation: 5, offset: 16, format: 'float32x4' }] }], primitive = { topology: 'triangle-list', cullMode: 'none' }, depthStencil = { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' };
    const lay = device.createPipelineLayout({ bindGroupLayouts: [bglG, Fl.bgl, bglS] }), layS = device.createPipelineLayout({ bindGroupLayouts: [bglG, Fl.bgl] });
    Fl.p = device.createRenderPipeline({ layout: lay, vertex: { module: m, entryPoint: 'vsFlora', buffers }, fragment: { module: m, entryPoint: 'fsFlora', targets: [{ format: HDR }] }, primitive, depthStencil, multisample: { count: SAMPLES } });
    Fl.pM = device.createRenderPipeline({ layout: lay, vertex: { module: m, entryPoint: 'vsFlora', buffers }, fragment: { module: m, entryPoint: 'fsFloraMirror', targets: [{ format: HDR }] }, primitive, depthStencil });
    Fl.pS = device.createRenderPipeline({ layout: layS, vertex: { module: m, entryPoint: 'vsFloraShadow', buffers }, fragment: { module: m, entryPoint: 'fsFloraShadow', targets: [] }, primitive, depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 2, depthBiasSlopeScale: 2.5 } });
    Fl.vb = device.createBuffer({ size: g.verts.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST }); device.queue.writeBuffer(Fl.vb, 0, g.verts); Fl.ib = device.createBuffer({ size: g.index.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST }); device.queue.writeBuffer(Fl.ib, 0, g.index); Fl.inst = device.createBuffer({ size: field.data.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST }); Fl.field = field; Fl.ready = !!Fl.leaf;
  }
  const drawFlora = (pass, pipe, calls) => { if (!Fl.ready || !calls?.length) return; pass.setPipeline(pipe); pass.setBindGroup(1, Fl.leaf); pass.setVertexBuffer(0, Fl.vb); pass.setVertexBuffer(1, Fl.inst); pass.setIndexBuffer(Fl.ib, 'uint32'); for (const c of calls) pass.drawIndexed(c[0], c[1], c[2], c[3], c[4]); };
  const Pr = createProps({ device, LIT, bglG, bglS, HDR, SAMPLES, named: look1 }); Pr.bin = bin; const Rg = createRanges({ device, SH: COMMON + SHARED, bglG, bglO, bglS, HDR, SAMPLES, WATER_Y, small, soft: !!pretend(adapter), own: look1 });      /* the far land and the mountains (js/ranges.js) */      // buildings and objects that were modelled (js/models3d.js)
  const setAO = (bytes) => device.queue.writeTexture({ texture: aoTex }, bytes, { bytesPerRow: AO_SIZE }, [AO_SIZE, AO_SIZE]);

  let volTex = null, volWas = null, volSets = null, comboTex = null, bgVol = null, bgCombine = null, bgFinal2 = null, rich = -1, msTex = null, depthTex = null, sceneTex = null, bloomA = null, bloomB = null, cw = 0, ch = 0, ow = 0, oh = 0, scaleNow = 1, bw = 0, bh = 0, bgBright, bgBlurH, bgBlurV, bgFinal;
  const pbg = (i, a, b) => device.createBindGroup({ layout: bglP, entries: [{ binding: 0, resource: { buffer: uPost[i] } }, { binding: 1, resource: a.createView() }, { binding: 2, resource: linear }, { binding: 3, resource: (b || a).createView() }] });
  // the scene is drawn at a share of the screen's own size (`scale`, set by js/look.js to hold the frame rate) and laid out at full size, sharpened, in the last pass
  let fixed = null;      // a size asked for outright, whatever the screen: the film being made into a video (js/filmsave.js)
  const fix = (w, h) => { fixed = w ? [w, h] : null; }, done = () => device.queue.onSubmittedWorkDone();
  function resize(q = rich, scale = scaleNow) {
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap); if (fixed) scale = 1;
    const W0 = fixed ? fixed[0] : Math.max(2, Math.round(canvas.clientWidth * dpr)), H0 = fixed ? fixed[1] : Math.max(2, Math.round(canvas.clientHeight * dpr)), w = Math.max(2, Math.round(W0 * scale)), h = Math.max(2, Math.round(H0 * scale));
    if (W0 === ow && H0 === oh && w === cw && h === ch && (q > 1) === !!volTex && (q > 2) === !!T.mirror) return;
    if (W0 !== ow || H0 !== oh) { ow = canvas.width = W0; oh = canvas.height = H0; } scaleNow = scale; cw = w; ch = h; bw = Math.max(2, w >> 2); bh = Math.max(2, h >> 2);
    for (const t of [msTex, depthTex, sceneTex, bloomA, bloomB, volTex, volWas, comboTex, ...Object.values(T).flat()]) t?.destroy(); volTex = volWas = comboTex = null; for (const k in T) delete T[k];
    const RT = GPUTextureUsage.RENDER_ATTACHMENT, TB = GPUTextureUsage.TEXTURE_BINDING, GONE = RT | lean;      // GONE: cleared when its pass begins, thrown away when it ends, and so in no need of memory where the chip can do without
    msTex = device.createTexture({ size: [w, h], sampleCount: SAMPLES, format: HDR, usage: GONE });
    depthTex = device.createTexture({ size: [w, h], sampleCount: SAMPLES, format: 'depth24plus', usage: GONE });
    sceneTex = device.createTexture({ size: [w, h], format: HDR, usage: RT | TB });
    bloomA = device.createTexture({ size: [bw, bh], format: HDR, usage: RT | TB });
    bloomB = device.createTexture({ size: [bw, bh], format: HDR, usage: RT | TB });
    bgBright = pbg(0, sceneTex); bgBlurH = pbg(1, bloomA); bgBlurV = pbg(2, bloomB); bgFinal = pbg(3, sceneTex, bloomA);
    if (q > 1) {
      volTex = device.createTexture({ size: [Math.ceil(w / 4), Math.ceil(h / 4)], format: HDR, usage: RT | TB }); volWas = device.createTexture({ size: [Math.ceil(w / 4), Math.ceil(h / 4)], format: HDR, usage: RT | TB }); comboTex = device.createTexture({ size: [w, h], format: HDR, usage: RT | TB });
      const of = (layout, list) => device.createBindGroup({ layout, entries: list.map((resource, binding) => ({ binding, resource })) }), tex = (W_, H_, f = HDR, u = RT | TB) => device.createTexture({ size: [Math.max(1, W_), Math.max(1, H_)], format: f, usage: u }); wake();
      T.wet = tex(w, h); T.ao = [tex(w >> 1, h >> 1), tex(w >> 1, h >> 1)]; const sv = sceneTex.createView(), wv = T.wet.createView(), av = T.ao.map(t => t.createView());
      if (q > 2) { T.mirror = tex(w >> 1, h >> 1); T.mirrorZ = tex(w >> 1, h >> 1, 'depth24plus', GONE); }
      const V = { wet: wv, ao: av, mirror: T.mirror?.createView(), mirrorZ: T.mirrorZ?.createView() }; W.V = V; const none = lutView;
      W.bSsil = of(W.bgl1, [sv]); W.bDen = of(W.bgl2, [av[0], sv]); W.bSet = of(W.bgl2, [sv, av[1]]); W.bFace = null; W.bDraw = W.bRain = null; W.sv = sv; W.mv = V.mirror || none;
      volSets = [volTex, volWas].map((t, k, L) => ({ tex: t, bg: of(bglV, [wv, linear, noiseView, repeat, lutView, shadowView, cmp, { buffer: lampBuf }, W.heights || noGround, L[1 - k].createView()]), on: of(bglC, [wv, linear, t.createView(), lutView, linear]) })); bgVol = volSets[0].bg; bgCombine = volSets[0].on;      // (two of them, by turns: each looks at the other, the picture of the frame before)
      T.bloom = []; W.bl = []; let bwid = w, bhei = h, from = comboTex.createView(); const Lv = Math.min(6, Math.floor(Math.log2(Math.min(w, h))) - 3);
      for (let k = 0; k < Lv; k++) { const u = buffer(16, U_); device.queue.writeBuffer(u, 0, new Float32Array([1 / bwid, 1 / bhei, 1, k === 0 ? 1 : 0])); bwid = Math.max(1, bwid >> 1); bhei = Math.max(1, bhei >> 1); const t = tex(bwid, bhei), view = t.createView(), ub = buffer(16, U_); device.queue.writeBuffer(ub, 0, new Float32Array([1 / bwid, 1 / bhei, 0.92, 0])); T.bloom.push(t); W.bl.push({ view, down: of(W.bglB, [{ buffer: u }, from, linear]), up: of(W.bglB, [{ buffer: ub }, view, linear]) }); from = view; }
      bgFinal2 = pbg(3, comboTex, T.bloom[0]);
    }
  }
  const T = {};                                                                                       // pictures that only the higher levels need
  const PLAIN = { lift: [0, 0, 0, 1.1], gamma: [1, 1, 1, 0.16], gain: [1, 1, 1, 0.38], film: [0.035, 0, 0, 1] };
  const inverse = (m) => { const o = new Float32Array(16), a = m, b = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const r = [0, 1, 2, 3].filter(k => k !== j), c = [0, 1, 2, 3].filter(k => k !== i), e = (x, y) => a[c[x] * 4 + r[y]]; b[j * 4 + i] = ((i + j) & 1 ? -1 : 1) * (e(0, 0) * (e(1, 1) * e(2, 2) - e(1, 2) * e(2, 1)) - e(0, 1) * (e(1, 0) * e(2, 2) - e(1, 2) * e(2, 0)) + e(0, 2) * (e(1, 0) * e(2, 1) - e(1, 1) * e(2, 0))); } const d = a[0] * b[0] + a[1] * b[4] + a[2] * b[8] + a[3] * b[12]; for (let i = 0; i < 16; i++) o[i] = b[i] / d; return o; };
  let prevVP = null; const keep = { at: null, dist: 0, age: 0, n: 0, vp: null };

  // every lantern, lit window and paper lamp in a mesh gives light: found from its glowing paper (attribute -1), gathered into at most eight places
  function lightsOf(d) {
    const L = []; for (let i = 9, k = 0; i < d.length; i += VERT, k++) { if (d[i] > -0.99 || d[i] < -1.01) continue; const x = d[i - 9], y = d[i - 8], z = d[i - 7]; let c = null; for (const l of L) if (Math.hypot(l.x / l.n - x, l.y / l.n - y, l.z / l.n - z) < 1.3) { c = l; break; } if (!c) { if (L.length > 7) continue; c = { x: 0, y: 0, z: 0, nx: 0, nz: 0, n: 0, first: k }; L.push(c); } c.x += x; c.y += y; c.z += z; c.nx += d[i - 6]; c.nz += d[i - 4]; c.n++; }
    return L.length ? L.map(c => { const l = Math.hypot(c.nx, c.nz), one = l > c.n * 0.4 ? 0.4 / l : 0; return [c.x / c.n + c.nx * one, c.y / c.n, c.z / c.n + c.nz * one, c.first]; }) : null;
  }
  const withFires = (L, fires) => (fires ? [...(L || []), ...fires.map(f => [f.x, f.y + f.s * 1.2, f.z, 0, 1])] : L);      // a fire is a lamp too, and a restless one
  let lampList = [], lampT = 0;
  function gatherLamps(list, at, night, time, given) {
    if (given) { lampT = -9; return lampList = given; }
    if (night < 0.08) return lampList = [];
    if (time - lampT > 0.4 || time < lampT) { lampT = time; const all = []; for (const d of list) if (d.mesh.lights) { const m = d.obj.data; for (const l of d.mesh.lights) { if (l[3] >= (d.first || 0) + d.count) continue; const x = m[0] * l[0] + m[4] * l[1] + m[8] * l[2] + m[12], y = m[1] * l[0] + m[5] * l[1] + m[9] * l[2] + m[13], z = m[2] * l[0] + m[6] * l[1] + m[10] * l[2] + m[14]; all.push([Math.hypot(x - at[0], z - at[2]), x, y, z, l[4] || 0, l[5] || 0, l[6] || 1]); } } all.sort((a, b) => a[0] - b[0]); lampList = all.filter(l => l[0] < 60).slice(0, LAMP_MAX).map((l, i) => ({ fire: l[4], at: [l[1], l[2], l[3], l[5] || (l[4] ? 9.5 : 7.5)], col: [0, 0, 0, 0], k: l[6] * Math.min(1, (60 - l[0]) / 12), air: l[5] ? 0.13 : 1, s: l[1] * 3.1 + l[3] })); }
    for (const l of lampList) { const f = night * l.k * flicker(time, l.s, l.fire ? 1.1 : 0.28) * (l.fire ? 0.50 * (1 - 0.88 * Fi.soakAt(l.at[0], l.at[2])) : 1); l.col[0] = 2.05 * f; l.col[1] = 0.93 * f; l.col[2] = 0.27 * f; l.col[3] = l.air; } return lampList;
  }
  // a mesh as large as the valley is sorted into square tiles, so that a view draws only those it can see (docs/adr/0010)
  function tiled(m, size) {
    const d = m.data, T3 = VERT * 3, n = d.length / T3, key = new Int32Array(n);
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let o = 0; o < d.length; o += VERT) { const x = d[o], z = d[o + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }      /* the grid is laid over the mesh itself, wherever in the world it stands */
    const W = Math.min(64, Math.max(1, Math.ceil(Math.max(x1 - x0, z1 - z0) / size))), cnt = new Int32Array(W * W + 1);
    for (let i = 0; i < n; i++) { const o = i * T3, x = (d[o] + d[o + VERT] + d[o + VERT * 2]) / 3, z = (d[o + 2] + d[o + VERT + 2] + d[o + VERT * 2 + 2]) / 3, k = Math.max(0, Math.min(W - 1, Math.floor((x - x0) / size))) + Math.max(0, Math.min(W - 1, Math.floor((z - z0) / size))) * W; key[i] = k; cnt[k + 1]++; }
    for (let k = 0; k < W * W; k++) cnt[k + 1] += cnt[k]; const at = cnt.slice(), out = new Float32Array(d.length); for (let i = 0; i < n; i++) out.set(d.subarray(i * T3, i * T3 + T3), at[key[i]]++ * T3);
    const tiles = []; for (let k = 0; k < W * W; k++) { const a = cnt[k], b = cnt[k + 1]; if (a === b) continue; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let v = a * 3; v < b * 3; v++) for (let c = 0; c < 3; c++) { const q = out[v * VERT + c]; if (q < lo[c]) lo[c] = q; if (q > hi[c]) hi[c] = q; } tiles.push({ first: a * 3, count: (b - a) * 3, lo, hi }); }
    return { data: out, count: m.count, tiles, lamps: m.lamps, fires: m.fires };
  }
  // the six planes of a view, and the runs of tiles that lie before all of them (neighbours are joined, to keep the calls few)
  const planesOf = (m) => [[m[3] + m[0], m[7] + m[4], m[11] + m[8], m[15] + m[12]], [m[3] - m[0], m[7] - m[4], m[11] - m[8], m[15] - m[12]], [m[3] + m[1], m[7] + m[5], m[11] + m[9], m[15] + m[13]], [m[3] - m[1], m[7] - m[5], m[11] - m[9], m[15] - m[13]], [m[2], m[6], m[10], m[14]], [m[3] - m[2], m[7] - m[6], m[11] - m[10], m[15] - m[14]]];
  let hid = 0; function runs(tiles, view) {
    const out = []; let first = -1, count = 0;
    for (const t of tiles) { let on = true; for (const p of view.planes) if (p[0] * (p[0] > 0 ? t.hi[0] : t.lo[0]) + p[1] * (p[1] > 0 ? t.hi[1] : t.lo[1]) + p[2] * (p[2] > 0 ? t.hi[2] : t.lo[2]) + p[3] < 0) { on = false; break; }
      if (on && view.hidden && !view.turned && view.hidden((t.lo[0] + t.hi[0]) / 2, t.hi[1], (t.lo[2] + t.hi[2]) / 2, (t.hi[0] - t.lo[0]) / 2)) { on = false; hid++; }
      if (on && view.far) { const dx = Math.max(t.lo[0] - view.at[0], 0, view.at[0] - t.hi[0]), dz = Math.max(t.lo[2] - view.at[2], 0, view.at[2] - t.hi[2]); if (dx * dx + dz * dz > view.far * view.far) on = false; }
      if (!on) continue; if (first + count === t.first) count += t.count; else { if (count) out.push([first, count]); first = t.first; count = t.count; } }
    if (count) out.push([first, count]); return out;
  }
  // a ball round a mesh (its own space), for the test in `outside`
  function ballOf(d) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], step = VERT * Math.max(1, Math.floor(d.length / VERT / 6000)); for (let i = 0; i < d.length; i += step) for (let c = 0; c < 3; c++) { const v = d[i + c]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; } return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 0.3]; }
  const PERSON = [0, 1.0, 0, 2.2];
  // is this thing out of a view, too far off for it, or too small in it to matter?
  function outside(d, view) {
    const m = d.obj.data, mode = m[21], b = mode > 3.5 ? PERSON : mode > 0.5 && mode < 2.5 ? null : d.mesh.ball; if (!b || b[3] > 60) return false;
    const x = m[0] * b[0] + m[4] * b[1] + m[8] * b[2] + m[12], y = m[1] * b[0] + m[5] * b[1] + m[9] * b[2] + m[13], z = m[2] * b[0] + m[6] * b[1] + m[10] * b[2] + m[14], r = b[3] * Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10]));
    for (const p of view.planes) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r * (p[4] ??= Math.hypot(p[0], p[1], p[2]))) return true;
    if (view.at) { const q = Math.hypot(x - view.at[0], y - view.at[1], z - view.at[2]) - r; if (view.far && q > view.far) return true; if (view.tiny && q > 0 && r / q < view.tiny) return true; }
    return view.hidden ? view.hidden(x, y + r, z, r) : false;
  }
  function mesh(m, tile) { if (tile) m = tiled(m, tile);
    const buf = device.createBuffer({ size: Math.max(40, m.data.byteLength), usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(buf, 0, m.data);
    return { buf, ball: ballOf(m.data), tiles: m.tiles, lights: m.lamps || withFires(lightsOf(m.data), m.fires), fires: m.fires || null, count: m.count, cum: m.cum, stages: m.stages, destroy() { bin.push(buf); } };
  }
  // the wayfarer's own body (js/cast.js): its pipelines are made when it arrives, not before
  let pHero = null, pHeroMirror = null, pHeroShadow = null, bglK = null, bglB = null;
  let bodies = 0; function skinned(vb, ib, count, stride, image, like) {      // like: another body of the same shape, whose points it shares
    if (!pHero) {
      const mod = device.createShaderModule({ code: HERO }), at = (shaderLocation, offset, format) => ({ shaderLocation, offset, format });
      mod.getCompilationInfo?.().then((ci) => { const er = ci.messages.filter(x => x.type === 'error'); if (er.length) tell(`hero shader, line ${er[0].lineNum}: ${er[0].message}`); }).catch(() => {});
      const pos = [at(0, 0, 'snorm16x4'), at(1, 8, 'snorm8x4')], wts = [at(3, 16, 'uint8x4'), at(4, 20, 'unorm8x4'), at(5, 24, 'snorm16x4')], dark = device.createShaderModule({ code: HERO_SHADOW });
      bglK = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 2, texture: {} }, { binding: 1, visibility: 2, sampler: {} }, { binding: 2, visibility: 1, buffer: {} }] }); bglB = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 1, buffer: {} }] });
      const body = (count, more = {}, constants = { MS: count, ...more }) => device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [bglG, bglO, bglS, bglK] }), vertex: { module: mod, entryPoint: 'vsHero', buffers: [{ arrayStride: stride, attributes: [...pos, at(2, 12, 'unorm16x2'), ...wts] }] },
        fragment: { module: mod, entryPoint: 'fsHero', constants, targets: [{ format: HDR }] }, primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' }, multisample: { count } }); pHero = body(SAMPLES, { EYE: 0, KIND: 4 }); pHeroMirror = body(1);
      pHeroShadow = device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [bglG, bglO, bglB] }), vertex: { module: dark, entryPoint: 'vsHeroShadow', buffers: [{ arrayStride: stride, attributes: [...pos, ...wts] }] },
        primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 2, depthBiasSlopeScale: 2.5 } });
    }
    const four = (u) => { if (u.byteLength % 4 === 0) return u; const p = new Uint8Array(Math.ceil(u.byteLength / 4) * 4); p.set(u); return p; }, put = (u, usage) => { const d = four(u), buf = device.createBuffer({ size: d.byteLength, usage: usage | GPUBufferUsage.COPY_DST }); device.queue.writeBuffer(buf, 0, d); return buf; };
    // the paint, with its smaller copies made on a canvas (five are enough: past that its patches would run into each other)
    const W = image.width, levels = image.pixels ? 1 : 5, tex = device.createTexture({ size: [W, W], mipLevelCount: levels, format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    const lay = (image) => { let from = image; if (image.pixels) device.queue.writeTexture({ texture: tex }, image.pixels, { bytesPerRow: W * 4 }, [W, W]); else for (let k = 0; k < levels; k++) { const s = W >> k, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, s, s); device.queue.writeTexture({ texture: tex, mipLevel: k }, x.getImageData(0, 0, s, s).data, { bytesPerRow: s * 4 }, [s, s]); from = c; } }; lay(image);
    const smp = device.createSampler(image.pixels ? {} : { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 4 });
    const vbuf = like ? like.buf : put(vb, GPUBufferUsage.VERTEX), ibuf = like ? like.ib : put(ib, GPUBufferUsage.INDEX); return { id: ++bodies, painted: 1, buf: vbuf, ib: ibuf, count, paint: tex.createView(), smp, repaint: lay, free() { vbuf.destroy(); ibuf.destroy(); tex.destroy(); } };
  }
  // one person's skeleton as the graphics card sees it, and the things in their hands
  const things = shelf(64, 48, () => bglO), poses = shelf(256, 208, () => bglB);
  function boned(obj, body) {
    let b = obj.bones; if (!b) { const seat = poses.take(); b = obj.bones = { seat, dark: seat.bind, body: null, main: null, held: new Map(), shown: [] }; }
    if (b.body !== body) { b.body = body; b.main = device.createBindGroup({ layout: bglK, entries: [{ binding: 0, resource: body.paint }, { binding: 1, resource: body.smp }, { binding: 2, resource: poses.res(b.seat) }] }); } return b;
  }
  function layered(b, s) { if (!b.layers) b.layers = new Map(); let g = b.layers.get(s); if (!g) { if (b.layers.size > 4) b.layers.clear(); b.layers.set(s, g = device.createBindGroup({ layout: bglK, entries: [{ binding: 0, resource: s.paint }, { binding: 1, resource: s.smp }, { binding: 2, resource: poses.res(b.seat) }] })); } return g; }
  function suited(b, suit) { b.suitOf = suit; return b.suit = device.createBindGroup({ layout: bglK, entries: [{ binding: 0, resource: suit.paint }, { binding: 1, resource: suit.smp }, { binding: 2, resource: poses.res(b.seat) }] }); }
  // before a frame is drawn, everybody with a body takes their pose
  // (somebody out of sight still throws a shadow into view, so is not forgotten, only looked after less often: docs/adr/0033)
  let beat = 0, crew = [], restOf = [], eyes = null;
  const inSight = (m) => { if (!eyes) return true; for (const p of eyes) if (p[0] * m[12] + p[1] * (m[13] + 1) + p[2] * m[14] + p[3] < -2.6 * p[4]) return false; return true; };
  function posePeople(list) {
    beat++; const c = globals_.camPos; let n = 0; crew = []; restOf = []; eyes = planesOf(globals_.viewProj); for (const p of eyes) p[4] = Math.hypot(p[0], p[1], p[2]); W.walkers = [...(api.walkers || [])]; for (const d of list) { const m = d.obj.data; if (m[21] === 4) W.walkers.push([m[12], m[14], 0.62, 1]); }
    for (const d of list) {
      const as = d.mesh.as, body = as && as.body, pl = d.obj.player; d.boned = null; if (!body || !pl) { restOf.push(d); continue; } const m = d.obj.data, far = Math.hypot(m[12] - c[0], m[13] - c[1], m[14] - c[2]), pp = pl.puppet || (pl.puppet = createPuppet()), items = as.items; d.far = far; const rest = !inSight(m) ? 4 : far > 80 ? 4 : far > 45 ? 3 : far > 24 ? 2 : 1; if (pp.solved && rest > 1 && (beat + n) % rest) { d.boned = boned(d.obj, body); crew.push(d); n++; continue; }
      if (!pp.solve(pl.req, body, m, { ground: api.ground, detail: far < 20 && rich > 0 ? 2 : far < 34 ? 1 : 0, style: as.style, items })) { restOf.push(d); continue; } const b = d.boned = boned(d.obj, body); crew.push(d); b.seat.data.set(pp.pal); poses.touch(b.seat); if (as.dye) d.obj.dye(as.dye); n++; b.shown.length = 0;
      if (items) for (const it of items.list) { if (it.flag && !(pl.req.props & it.flag)) continue; let o = b.held.get(it.mesh); if (!o) { if (b.held.size > 6) { for (const x of b.held.values()) x.destroy(); b.held.clear(); } b.held.set(it.mesh, o = object()); } const t = m[16] || m[17] || m[18] || m[19] ? d.obj.data.subarray(16, 20) : null; o.set(pp.item(it, m), t, 1, 0); b.shown.push({ it, o }); }
    }
    // the nearest few are drawn finest; then all are put in order of body, so that the same body is not taken up twice
    crew.sort((a, b) => a.far - b.far); crew.forEach((d, i) => { d.rank = i; }); crew.sort((a, b) => a.boned.body.id - b.boned.body.id || a.far - b.far); stats.people = n;
  }
  function object() {
    const seat = things.take(), data = seat.data; data[0] = data[5] = data[10] = data[15] = 1; data[20] = 1;
    const o = {
      data, player: null, bones: null, dye(v) { if (data[23] !== v) { data[23] = v; things.touch(seat); } }, bind: seat.bind,
      // joints: for a person (mode 4), the 24 numbers of its pose (see figure() in the shader); everything else leaves them out
      set(model, tint, alpha, mode, p2, p3, joints) {
        if (model) data.set(model, 0);
        if (tint) data.set(tint, 16); else { data[16] = data[17] = data[18] = data[19] = 0; }
        data[20] = alpha ?? 1; data[21] = mode || 0; data[22] = p2 || 0; data[23] = p3 || 0;
        if (joints) { o.player = joints.player || null; data.set(joints, 24); } things.touch(seat);
        return o;
      },
      sway(x, y, z, face) { if (face) { data.set(face, 24); things.touch(seat); } if (data[44] !== x || data[45] !== y || data[46] !== z || data[47] !== 0) { data[44] = x; data[45] = y; data[46] = z; data[47] = 0; things.touch(seat); } },      /* how far the free ends of its hair hang back just now, in its own frame (a body with bones has no use for the last four of the plain figure's numbers) */
      destroy() { if (o.gone) return; o.gone = true; things.drop(seat); if (o.bones) { poses.drop(o.bones.seat); for (const x of o.bones.held.values()) x.destroy(); } },
    };
    o.set(null, null, 1);
    return o;
  }
  let globals_ = null; const api = { ground: null };
  // grass: one tuft mesh, many instances
  const grass = { tuft: null, tuftCount: 0, inst: null, cap: 0, count: 0, obj: object() };
  grass.setTuft = (data) => { grass.tuft = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST }); device.queue.writeBuffer(grass.tuft, 0, data); grass.tuftCount = data.length / 6; };
  grass.setInstances = (data, count) => {
    if (!grass.inst || grass.cap < count) { if (grass.inst) bin.push(grass.inst); grass.cap = Math.max(count, 1); grass.inst = device.createBuffer({ size: grass.cap * 36, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); W.bSow = null; }
    if (count) device.queue.writeBuffer(grass.inst, 0, data, 0, count * 9); grass.count = count;
  };

  // the compute passes of a frame
  const uR = new Float32Array(76), uP = new Float32Array(24 + 96 + 192), uF = new Float32Array(8);
  function before(enc, G, tw) {
    const dt = Math.min(G.dt || 0.016, 0.05), t = G.time % 600, S = RIP_N * RIP_CELL, ox = Math.round((G.look0[0] - S / 2) / RIP_CELL) * RIP_CELL, oz = Math.round((G.look0[2] - S / 2) / RIP_CELL) * RIP_CELL;
    device.queue.writeBuffer(W.uT, 0, new Float32Array([t, 0, 0, 0]));
    const far = Math.hypot(ox - W.was[0], oz - W.was[1]) > S; uR.set([ox, oz, far ? -1e4 : W.was[0], far ? -1e4 : W.was[1], dt, W.drops.length / 4, t, G.camPos[3], W.fall[0], W.fall[2], W.fall2[0] * 1.5, W.fall[3]]); uR.fill(0, 12); uR.set(W.drops.slice(0, 64), 12); device.queue.writeBuffer(W.uR, 0, uR); W.was = [ox, oz];
    if (!W.bRip) W.bRip = [0, 1].map(k => bindOf(W.pRip, [[0, { buffer: W.uR }], [1, W.rip[k]], [2, W.rip[1 - k]], [3, W.flow], [4, linear]]));
    uF.set([ox, oz, S, G.sea ? G.sea.force : 2, rich > 2 && G.waterSeen !== false ? 1 : 0, 14, W.sea.local.on && G.sea ? 1 : 0, WN]); device.queue.writeBuffer(W.uF, 0, uF);
    setParts(rich > 2 ? 9000 : 4000); const E = W.emits, first = Math.ceil(0.82 * W.parts) + 1, room = Math.floor(W.parts * 0.17), P = G.petals || { col: [1, 1, 1], many: 0 }; let run = W.ptr;
    uP.fill(0); uP.set([t % 97, dt, W.parts, W.trees.length, G.look0[0], G.look0[1], G.look0[2], G.sway, G.sunDir[3], P.many, G.fireflies || 0, E.length, ...W.fall, ...W.fall2, ...P.col, 0]);
    E.forEach((e, k) => { const n = Math.min(e.n, room); if (run + n > room) run = 0; uP.set([e.x, e.y, e.z, n, e.speed ?? 2, e.size ?? 1, 0, e.dust ? 1 : 0, ...(e.col || [1, 1, 1]), run], 24 + k * 12); run += n; }); W.ptr = run;
    const near = W.trees.length > 48 ? W.near(G.look0) : W.trees; near.slice(0, 48).forEach((k, i) => uP.set(k, 120 + i * 4)); uP[3] = Math.min(near.length, 48); device.queue.writeBuffer(W.uP, 0, uP);
    if (G.sea && G.waterSeen !== false) { const q = G.sea, s = W.sea; if (Math.abs(q.force - s.wind) > 0.24 || q.dir[0] * s.dir[0] + q.dir[1] * s.dir[1] < 0.97) s.set(q.force, q.dir[0], q.dir[1]); s.step(enc, G.time, dt, G.look0, W.drops, q.near, tw('sea')); }      // (only where there is a sea to be seen)
    const p = enc.beginComputePass({ timestampWrites: tw('compute') }); p.setPipeline(W.rows); p.setBindGroup(0, W.bRows); p.dispatchWorkgroups(WN, WAVE_TILES.length); p.setPipeline(W.cols); p.setBindGroup(0, W.bCols); p.dispatchWorkgroups(WN, WAVE_TILES.length);
    p.setPipeline(W.pRip); p.setBindGroup(0, W.bRip[W.flip]); p.dispatchWorkgroups(RIP_N / 8, RIP_N / 8); W.flip = 1 - W.flip;
    p.setPipeline(W.env); p.setBindGroup(0, W.bEnv); p.dispatchWorkgroups(1); if (W.bSim) { p.setPipeline(W.pSim); p.setBindGroup(0, W.bSim); p.dispatchWorkgroups(Math.ceil(W.parts / 64)); } p.end();
  }
  let nearAt = [1e9, 0], nearList = []; W.near = (at) => { if (Math.hypot(at[0] - nearAt[0], at[2] - nearAt[1]) > 4) { nearAt = [at[0], at[2]]; nearList = W.trees.map(k => [Math.hypot(k[0] - at[0], k[2] - at[2]), k]).sort((a, b) => a[0] - b[0]).slice(0, 48).map(k => k[1]); } return nearList; };
  function sow(enc, G, tw) {                                      // after the shadows, before the scene
    if (!grass.inst || !grass.count) return false; const room = Math.min(grass.count, 60000);
    if (!W.bSow) { if (W.room !== room) { if (W.sown) bin.push(W.sown); W.sown = buffer(room * 2 * 48, GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX); W.room = room; } W.bSow = bindOf(W.pSow, [[0, { buffer: gBuf }], [1, { buffer: W.uS }], [2, { buffer: grass.inst }], [3, { buffer: W.sown }], [4, { buffer: W.calls }], [5, shadowView], [6, cmp], [7, grainView], [8, repeat], [9, aoView], [10, linear]]); }
    device.queue.writeBuffer(W.uS, 0, new Float32Array([grass.count, G.grassThick ?? 1, G.grassFar ?? 74, W.room])); device.queue.writeBuffer(W.calls, 0, new Uint32Array([grass.tuftCount, 0, 0, 0, 18, 0, 0, 0]));
    const p = enc.beginComputePass({ timestampWrites: tw('grass') }); p.setPipeline(W.pSow); p.setBindGroup(0, W.bSow); p.dispatchWorkgroups(Math.ceil(grass.count / 64)); p.end(); return true;
  }
  // the meadow (js/meadow.js): three grids of tufts, sown by the graphics card round the wayfarer
  function setMeadow(data) { if (!W.meadowTex) { W.meadowTex = device.createTexture({ size: [MAP_N, MAP_N], format: 'rgba8unorm', usage: TB_ | CD_ }); W.meadow = W.meadowTex.createView(); } device.queue.writeTexture({ texture: W.meadowTex }, data, { bytesPerRow: MAP_N * 4 }, [MAP_N, MAP_N]); }
  const movers = new Float32Array(4 + MOVERS * 4);
  function raise(enc, G, tw) {
    if (!W.meadow || !W.heights) return false; const T = W.turf || (W.turf = (() => {
      const sm = mod('meadow, sown', SOWER(GSTRUCT, CLOUDSHADE, AO_MIN, AO_SPAN)), bm = mod('meadow, blades', GSTRUCT + '@group(0) @binding(0) var<uniform> g: G;\n' + SHARED + BLADES), tm = mod('meadow, trodden', TREAD), pS = comp(sm, 'main'), pT = comp(tm, 'main'), bent = buffer(TREAD_N * TREAD_N * 16, GPUBufferUsage.STORAGE), uT = buffer(16 + MOVERS * 16, U_), calls = buffer(60, GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT | CD_BUF | GPUBufferUsage.COPY_SRC);
      const rings = RINGS.map((r) => { const u = buffer(64, U_), out = buffer(r.cap * TUFT, GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX); const ix = bladeIndex(r), ib = buffer(Math.ceil(ix.byteLength / 4) * 4, GPUBufferUsage.INDEX | CD_BUF); device.queue.writeBuffer(ib, 0, ix); return { r, u, out, ib, bind: bindOf(pS, [[0, { buffer: gBuf }], [1, { buffer: u }], [2, { buffer: out }], [3, { buffer: calls }], [4, { buffer: bent }], [5, shadowView], [6, cmp], [7, grainView], [8, repeat], [9, aoView], [10, linear], [11, W.heights], [12, W.meadow]]),
        pipe: device.createRenderPipeline({ layout: layoutLit, vertex: { module: bm, entryPoint: 'vs', constants: { COUNT: r.blades, PIECES: r.segs, WIDE: r.wide, CELL: r.cell }, buffers: [{ arrayStride: TUFT, stepMode: 'instance', attributes: [0, 1, 2, 3].map(k => ({ shaderLocation: k, offset: k * 16, format: 'float32x4' })) }] }, fragment: { module: bm, entryPoint: 'fs', targets: [{ format: HDR }] }, primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' }, multisample: { count: SAMPLES } }) }; });
      return { pS, pT, bent, uT, calls, rings, bT: bindOf(pT, [[0, { buffer: uT }], [1, { buffer: bent }]]) }; })());
    if (window.__skip?.includes('sow')) return true;
    const at = G.look0, cam = G.camPos, back = Math.min(0.3, 5 / Math.max(1, G.dist || 17)), mx = at[0] + (cam[0] - at[0]) * back, mz = at[2] + (cam[2] - at[2]) * back, D = G.dist || 17, near = 1 - Math.max(0, Math.min(1, (D - 24) / 14)); let n = 0;
    for (const q of W.walkers || []) { if (n >= MOVERS) break; if (Math.abs(q[0] - mx) > 15 || Math.abs(q[1] - mz) > 15) continue; movers.set(q, 4 + n++ * 4); } movers[0] = mx; movers[1] = mz; movers[2] = n; movers[3] = Math.min(0.1, G.dt || 0); device.queue.writeBuffer(T.uT, 0, movers);
    device.queue.writeBuffer(T.calls, 0, new Uint32Array(RINGS.flatMap((r, k) => [cornersOf(r, rich > 2 ? r.blades : [7, 5, 4][k]), 0, 0, 0, 0]))); const thick = G.grassThick ?? 1;
    T.rings.forEach(({ r, u }, k) => { const fine = rich > 2 ? 1 : 0.8, inner = k === 1 ? r.inner.map(v => v * fine * near - (1 - near) * 2) : r.inner, outer = k ? r.outer : r.outer.map(v => v * fine); device.queue.writeBuffer(u, 0, new Float32Array([mx, mz, r.cell, r.n, ...inner, ...outer, 0.35 + 0.65 * thick, r.cap, k, k === 0 ? near : 1, mx, mz, 0, 0])); });
    const p = enc.beginComputePass({ timestampWrites: tw('grass') }); p.setPipeline(T.pT); p.setBindGroup(0, T.bT); p.dispatchWorkgroups(TREAD_N / 8, TREAD_N / 8); p.setPipeline(T.pS); T.rings.forEach(({ r, bind }, k) => { if (k === 0 && near <= 0) return; p.setBindGroup(0, bind); p.dispatchWorkgroups(Math.ceil(r.n / 8), Math.ceil(r.n / 8)); }); p.end(); return true;
  }
  function drawMeadow(p) { p.setBindGroup(1, grass.obj.bind); W.turf.rings.forEach(({ out, pipe, ib }, k) => { p.setPipeline(pipe); p.setVertexBuffer(0, out); p.setIndexBuffer(ib, 'uint16'); p.drawIndexedIndirect(W.turf.calls, k * 20); }); }
  // how many tufts were drawn last, near to far (for measuring only)
  async function tufts() { if (!W.turf) return null; const b = device.createBuffer({ size: 60, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), e = device.createCommandEncoder(); e.copyBufferToBuffer(W.turf.calls, 0, b, 0, 60); device.queue.submit([e.finish()]); await b.mapAsync(1); const a = new Uint32Array(b.getMappedRange().slice(0)); b.destroy(); return RINGS.map((r, k) => Math.min(r.cap, a[k * 5 + 1])); }
  // and what comes over the opaque scene
  function after(enc, G, water, blended, draw, tw) {
    const one = (pipe, sets, view, name) => { const p = enc.beginRenderPass({ timestampWrites: tw(name), colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] }); p.setPipeline(pipe); sets.forEach((b, k) => p.setBindGroup(k, b)); p.draw(3); if (name !== 'water') p.end(); return p; };
    one(W.pSsil, [gBind, W.bSsil], W.V.ao[0], 'near light'); one(W.pDen, [W.bDen], W.V.ao[1], 'smoothing');
    if (!W.bFace) W.bFace = [0, 1].map(k => device.createBindGroup({ layout: W.bglF, entries: [{ buffer: W.uF }, W.sv, W.mv, W.flow, W.rip[k]].map((resource, binding) => ({ binding, resource })) }));
    if (!W.bDraw && W.pBuf) W.bDraw = device.createBindGroup({ layout: W.bglD, entries: [{ buffer: W.uP }, { buffer: W.pBuf }, W.sv].map((resource, binding) => ({ binding, resource })) });
    const p = one(W.pSet, [W.bSet], W.V.wet, 'water'); p.setBindGroup(0, gBind); p.setBindGroup(2, sBind); p.setBindGroup(3, W.bFace[W.flip]);
    p.setPipeline(W.pFace); draw(p, water, false, W.pFace); if (G.falls) { p.setPipeline(W.pFall); draw(p, G.falls, false, W.pFall); } p.setPipeline(W.pSoft); draw(p, blended, false, W.pSoft);
    Fi.draw(p, gBind, sBind, W.bRain || (W.bRain = device.createBindGroup({ layout: W.bglR, entries: [{ binding: 0, resource: W.sv }] })));
    if (W.bDraw) { p.setPipeline(W.pDraw); p.setBindGroup(1, W.bDraw); p.draw(6, W.parts); } if (drops(G)) { p.setPipeline(W.pRain); p.setBindGroup(1, W.bRain || (W.bRain = device.createBindGroup({ layout: W.bglR, entries: [{ binding: 0, resource: W.sv }] }))); p.draw(6, drops(G)); } p.end();
  }
  // how long each pass takes on the GPU, for tests and for the numbers in docs/adr (off unless asked for)
  const stats = { on: false, once: false, gpu: null, done: null, ms: {}, names: [], busy: false, mark(name) { if (!timed || this.busy) return undefined; if (!this.set) { this.set = device.createQuerySet({ type: 'timestamp', count: 48 }); this.buf = device.createBuffer({ size: 384, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }); this.out = device.createBuffer({ size: 384, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }); } const k = this.names.length; if (k > 22) return undefined; this.names.push(name); return { querySet: this.set, beginningOfPassWriteIndex: k * 2, endOfPassWriteIndex: k * 2 + 1 }; },
    close(enc) { if (!this.names.length) return; enc.resolveQuerySet(this.set, 0, this.names.length * 2, this.buf, 0); enc.copyBufferToBuffer(this.buf, 0, this.out, 0, 384); this.go = true; },
    read() { if (!this.go) return; this.go = false; this.busy = true; const names = this.names; this.names = []; this.out.mapAsync(GPUMapMode.READ).then(() => { const b = new BigUint64Array(this.out.getMappedRange()); names.forEach((n, k) => { const v = Number(b[k * 2 + 1] - b[k * 2]) / 1e6; this.ms[n] = (this.ms[n] ?? v) * 0.8 + v * 0.2; });
      if (names.length) { let lo = b[0], hi = b[1]; for (let k = 1; k < names.length; k++) { if (b[k * 2] < lo) lo = b[k * 2]; if (b[k * 2 + 1] > hi) hi = b[k * 2 + 1]; } const v = Number(hi - lo) / 1e6; if (v > 0 && v < 500) { this.gpu = (this.gpu ?? v) * 0.8 + v * 0.2; this.gpuAt = performance.now(); } }      /* the whole frame on the chip: from the first pass's start to the last one's end */
      this.out.unmap(); this.busy = false; }, () => { this.busy = false; }); } };

  if (!W.bglR) W.bglR = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 2, texture: { sampleType: 'unfilterable-float' } }] });
  const Fi = createFlames({ device, GSTRUCT, HDR, SAMPLES, bglG, bglS, see: W.bglR, buffer });
  const drops = (G) => (G.indoor || G.under || !G.wx ? 0 : Math.floor(FALL_MAX[rich] * Math.min(1, Math.max(G.wx[0], G.wx[2]) * 1.05)));      // how many streaks or flakes are in the air
  // a pass that is not told what it already knows
  function terse(p) { let pipe = null, ib = null; const g = [], v = []; return { setPipeline(x) { if (x !== pipe) p.setPipeline(pipe = x); }, setBindGroup(i, x) { if (g[i] !== x) p.setBindGroup(i, g[i] = x); }, setVertexBuffer(i, x, o, s) { if (o !== undefined) { v[i] = null; p.setVertexBuffer(i, x, o, s); } else if (v[i] !== x) p.setVertexBuffer(i, v[i] = x); }, setIndexBuffer(x, f) { if (ib !== x) p.setIndexBuffer(ib = x, f); }, draw(...a) { p.draw(...a); }, drawIndexed(...a) { p.drawIndexed(...a); }, drawIndirect(...a) { p.drawIndirect(...a); }, drawIndexedIndirect(...a) { p.drawIndexedIndirect(...a); }, end() { p.end(); } }; }
  let beats = 0;
  /* Which of a body's lists to draw. n: how many it has (four: whole, light but painted, plain, plainest; three: without the second); q: how far off, in metres of the High setting (a body with three times
     the corners, as the villagers of Collection 02 have, says heavy: 1.5 and counts as that much further off); rank: 0 for whoever is nearest
     the eye; at: 0 the scene, 1 a shadow, 2 the river's picture. A figure at the wayfarer's own distance is some 200 pixels tall: the light list has more corners than that can show */
  function howFine(n, q, rank, at) {
    if (n === 4) return at === 1 ? (q < 15 ? 1 : q < 30 ? 2 : 3) : at === 2 ? (q < 15 ? 2 : 3) : q < 7.5 || (q < 11 && rank < 3) ? 0 : q < 28 ? 1 : q < 50 ? 2 : 3;
    return Math.min(n - 1, at === 1 ? (q < 8 ? 0 : q < 26 ? 1 : 2) : at === 2 ? (q < 26 ? 1 : 2) : q < 24 ? 0 : q < 52 ? 1 : 2);
  }
  let pRainLow = null; const plainRain = () => pRainLow || (pRainLow = (() => { const m = mod('rain and snow, plain', FALLING(GSTRUCT, false)); return device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [bglG] }), vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets: [{ format: HDR, blend, writeMask: 7 }] }, primitive: { topology: 'triangle-list' }, depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'less' }, multisample: { count: SAMPLES } }); })());
  // lists hold { mesh, obj, first, count, noShadow }
  let lastCall = null; const again = (n, as) => { if (!lastCall) return; const [G, ...rest] = lastCall; for (let i = 0; i < n; i++) frame({ ...G, ...as }, ...rest); lastCall = [G, ...rest]; };      // (for measuring: js/bench.js)
  // What is thrown away goes into the bin, and the bin is emptied two frames later: a thing may still be in the list of what this very frame draws, and a frame that uses something
  // already gone is refused whole (that was the 'Validation failure' in fights: a fallen foe was thrown away in the frame that last showed it)
  let binned = [], binOld = []; const sweepUp = () => { for (const b of binOld) b.destroy(); binOld = binned; binned = bin.splice(0); };
  function frame(globals, opaque, water, blended, capture) {
    sweepUp();
    if (!capture) lastCall = [globals, opaque, water, blended];
    rich = globals.quality ?? 2; resize(rich, globals.scale ?? 1);
    // the shadows of the ground, the trees and the houses are drawn once in a few frames and kept; only what moves is drawn over a copy of them every frame
    const every = window.__noKeep ? 1 : 4, L0 = keep.at, moved = !L0 || Math.hypot(globals.look0[0] - L0[0], globals.look0[2] - L0[2]) > 1.6 || Math.abs(globals.dist - keep.dist) > 0.5, fresh = moved || ++keep.age >= every || keep.n !== opaque.length || keep.in !== !!globals.indoor;
    if (fresh) { keep.in = !!globals.indoor; keep.age = 0; keep.at = globals.look0.slice(); keep.dist = globals.dist; keep.n = opaque.length; const m = globals.lightVP.slice(), t = SHADOW / 2; m[12] = Math.round(m[12] * t) / t; m[13] = Math.round(m[13] * t) / t; keep.vp = m; }
    globals.lightVP = keep.vp; api.seenBy = globals.viewProj; gData.set(globals.viewProj, 0); gData.set(globals.lightVP, 16); gData.set(globals.sunDir, 32); gData.set(globals.sunCol, 36);
    gData.set(globals.sky, 40); gData.set(globals.ground, 44); gData.set(globals.camPos, 48); gData.set(globals.fog, 52);
    gData.set([globals.time, globals.dusk, globals.shadowSoft, globals.sway], 56);
    gData.set(globals.lamp || [0, 0, 0, 0], 60); gData.set(globals.lampCol || [0, 0, 0, 0], 64); gData.set(globals.hero || [0, 0, 0, 0], 68);
    gData.set(inverse(globals.viewProj), 72); gData.set(prevVP || globals.viewProj, 88); prevVP = globals.viewProj.slice(); gData.set([2 * Math.tan((globals.fov || 0.5) / 2) / ch, globals.cover ?? 0.5, rich, globals.mist ?? 0], 104); gData.set([...(globals.sunTrue || globals.sunDir.slice(0, 3)), rich > 1 ? globals.blur || 0 : 0], 108);
    gData.set(globals.wx || [0, 0, 0, 0], 112); gData.set([...globals.look0, (globals.dist || 17) < 26 ? 30 : 64], 116); gData.set(globals.drift || [0, 0, 1, 0], 120); gData.set(globals.indoor ? NOMELT : Fi.melt(globals.wx), 124); { const sn = matsynth.snow, wetSnow = Math.min(1, ((globals.wx && globals.wx[0]) || 0) * 1.5); gData.set([...sn.powder, rich > 0 ? 1 : 0], 140); gData.set([...sn.slush, wetSnow], 144); }
    gData.set([land[0], land[1], globals.base || 0, globals.peaks || 0], 148); gData.set([globals.lies ?? globals.sunCol[3], prints.on ? 1 : 0, globals.under ? 1 : 0, globals.airHigh || 170, ...(globals.glow || [1, 0.95, 0.85, 26])], 152);      // cold: how much of the season's own snow lies; whether there are footprints to look up; whether the eye is under water
    device.queue.writeBuffer(gBuf, 0, gData);
    const post = (i, tx, ty, dx, dy) => device.queue.writeBuffer(uPost[i], 0, new Float32Array([tx, ty, dx, dy, globals.time % 97, globals.dof * oh / 700, globals.bloom, globals.dusk, ...look.lift, ...look.gamma, ...look.gain, ...(window.__film || look.film)])), look = globals.look || PLAIN;
    device.queue.writeBuffer(uPost[3], 96, Fi.haze(globals.viewProj, globals.fov || 0.5, ow / oh)); post(0, 1 / bw, 1 / bh, 0, 0); post(1, 1 / bw, 1 / bh, 1, 0); post(2, 1 / bw, 1 / bh, 0, 1); post(3, 1 / ow, 1 / oh, cw < ow ? 1 / cw : 0, 1 / ch);
    const enc = device.createCommandEncoder();
    globals_ = globals; posePeople(opaque); const moving = restOf.filter(d => !(d.still || d.mesh.tiles)).concat(crew); opaque = restOf.concat(crew); { const wind = globals.indoor ? 0 : 0.10 + 0.55 * Math.min(1.5, (globals.drift && globals.drift[2]) || 0); Fi.weather(globals.time - (W.fireT ?? globals.time), globals.wx ? globals.wx[0] : 0, globals.wx ? globals.wx[2] : 0, !!globals.indoor); W.fireT = globals.time; Fi.gather(opaque, null, globals.camPos, globals.fires); Fi.step(globals.time, (x, z) => (api.ground ? api.ground(x, z) : 0), wind); Fi.build(globals.time, rich, !!globals.indoor, wind); }
    // What cannot be stippled away before the wayfarer, and has no leaves to lose to the snow, is drawn by a shader that has no way to leave a pixel out. A phone's chip draws tile by tile and works out first what
    // is hidden, but not behind anything that might have holes in it (docs/adr/0085)
    const whole = !(globals.sunCol[3] > 0.004), E3 = globals.camPos, H3 = globals.hero || [0, 0, 0, 0], hw = (H3[3] || 0) + 0.4, hx = H3[0] - E3[0], hy = H3[1] + 0.9 - E3[1], hz = H3[2] - E3[2], hl = hx * hx + hy * hy + hz * hz || 1;
    const inTheWay = (b, m) => { if (!(H3[3] > 0)) return false; if (!b || b[3] > 60) return true; const s = Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10])), x = m[0] * b[0] + m[4] * b[1] + m[8] * b[2] + m[12] - E3[0], y = m[1] * b[0] + m[5] * b[1] + m[9] * b[2] + m[13] - E3[1], z = m[2] * b[0] + m[6] * b[1] + m[10] * b[2] + m[14] - E3[2], t = Math.max(0, Math.min(1, (x * hx + y * hy + z * hz) / hl)); return Math.hypot(x - hx * t, y - hy * t, z - hz * t) < b[3] * s + hw; };
    const boxInTheWay = (t) => { if (!(H3[3] > 0)) return false; for (let k = 0; k <= 10; k++) { const f = k / 10, x = E3[0] + hx * f, y = E3[1] + hy * f, z = E3[2] + hz * f, e = hw + Math.sqrt(hl) * 0.06; if (x > t.lo[0] - e && x < t.hi[0] + e && y > t.lo[1] - e && y < t.hi[1] + e && z > t.lo[2] - e && z < t.hi[2] + e) return true; } return false; };
    let view = null, drawnV = 0, culled = 0, calls = 0; const later = []; const draw = (pass, list, shadowPass, plain = pOpaque, dressed = pHero) => { later.length = 0; const own = shadowPass ? pShadow : plain; for (const d of list) { if (d.count <= 0 || (shadowPass && d.noShadow) || (!shadowPass && d.shadeOnly)) continue; if (view && !d.mesh.tiles && outside(d, view)) { culled++; continue; } calls++; pass.setBindGroup(1, d.obj.bind);
      const b = d.boned, body = b && b.body;                                                      // somebody with a body: that is drawn, at the detail its distance asks for, and then what the hands hold
      if (body) { const m = d.obj.data, c = globals.camPos, L = body.lods, far = Math.hypot(m[12] - c[0], m[13] - c[1], m[14] - c[2]), q = far * (rich > 2 ? 0.75 : rich > 1 ? 1 : 1.4) * (body.heavy || 1), at = shadowPass ? 1 : view && view.turned ? 2 : 0, lod = howFine(L.length, q, d.rank || 0, at), [i0, n0] = L[lod]; if (shadowPass && far > 52) continue;
        pass.setVertexBuffer(0, body.buf); pass.setPipeline(shadowPass ? pHeroShadow : dressed); if (shadowPass) pass.setBindGroup(2, b.dark); else pass.setBindGroup(3, b.main); pass.setIndexBuffer(body.ib, 'uint16'); pass.drawIndexed(n0, 1, i0, 0, lod < body.painted ? 0 : 1); drawnV += n0; const suit = d.mesh.as.suit;
        if (suit) { pass.setVertexBuffer(0, suit.buf); if (!shadowPass) pass.setBindGroup(3, b.suitOf === suit ? b.suit : suited(b, suit)); pass.setIndexBuffer(suit.ib, 'uint16'); pass.drawIndexed(suit.count); drawnV += suit.count; calls++; }
        const more = d.mesh.as.more, close = !shadowPass && rich > 2 && far < 7; if (more) for (const s of more) { if (!s.count || (s.strands && !close)) continue; pass.setVertexBuffer(0, s.buf); if (!shadowPass) pass.setBindGroup(3, layered(b, s)); pass.setIndexBuffer(s.ib, s.format || 'uint16'); const n = shadowPass && s.cast ? s.cast : close && s.thin && more.some(q => q.strands && q.count) ? s.thin : s.count; pass.drawIndexed(n); drawnV += n; calls++; }      /* what a kit body wears (js/kit.js); of its hair only the close-packed part throws a shadow */ /* armour: one more piece on the same bones */ if (far < (at ? 26 : 60)) for (const h of b.shown) later.push(h); continue; }
      const solid = own === pOpaque && !d.kind && whole; if (solid && !d.mesh.tiles) pass.setPipeline(inTheWay(d.mesh.ball, d.obj.data) ? pOpaque : pSolid); else pass.setPipeline(own !== pOpaque || !d.kind ? own : d.kind === 2 ? pSky : lampData[3] > 0 ? pGround4 : pGround); pass.setVertexBuffer(0, d.mesh.buf);
      if (solid && d.mesh.tiles && view) { const near = [], rest = []; for (const t of d.mesh.tiles) (boxInTheWay(t) ? near : rest).push(t); pass.setPipeline(pSolid); for (const [f0, n] of runs(rest, view)) { pass.draw(n, 1, f0); drawnV += n; } pass.setPipeline(pOpaque); for (const [f0, n] of runs(near, view)) { pass.draw(n, 1, f0); drawnV += n; } }
      else if (d.mesh.tiles && view) for (const [f0, n] of runs(d.mesh.tiles, view)) { pass.draw(n, 1, f0); drawnV += n; } else { pass.draw(d.count, 1, d.first || 0); drawnV += d.count; } }
      if (later.length) { pass.setPipeline(own); for (const h of later) { pass.setBindGroup(1, h.o.bind); pass.setVertexBuffer(0, h.it.mesh.buf); pass.draw(h.it.mesh.count); drawnV += h.it.mesh.count; } } };      // (what hands hold comes after all the bodies: fewer changes of tool)
    const high = rich > 1, clock = stats.on || stats.once ? stats : null, tw = (name) => clock ? clock.mark(name) : undefined; stats.once = false;
    { const L = rich > 0 || globals.indoor ? gatherLamps(opaque, globals.look0, globals.night || 0, globals.time, globals.lamps) : [], m = high ? Math.min(L.length, rich > 2 ? LAMP_MAX : 8) : Math.min(L.length, Math.max(rich * 4, globals.indoor ? 4 : 0)); lampData.fill(0); lampData[0] = m; if (rich > 2 && !window.__flat) { const c = NEAR_SIZE / NEAR_N, H = globals.hero || globals.look0; lampData[1] = Math.round(H[0] / c) * c; lampData[2] = Math.round(H[2] / c) * c; lampData[3] = NEAR_SIZE / 2; if (globals.under) lampData[3] = 0; else if (Math.max(Math.abs(lampData[1] - land[0] - 90), Math.abs(lampData[2] - land[1] - 90)) > N / 2 + 14) lampData[3] = 0; } for (let k = 0; k < m; k++) { lampData.set(L[k].at, 4 + k * 4); lampData.set(L[k].col, 4 + LAMP_MAX * 4 + k * 4); } device.queue.writeBuffer(lampBuf, 0, lampData); }
    if (high) before(enc, globals, tw); W.drops.length = W.emits.length = 0;
    { const p = enc.beginRenderPass({ timestampWrites: tw('sky'), colorAttachments: [{ view: lutView, loadOp: 'clear', storeOp: 'store' }] }); p.setPipeline(pLut); p.setBindGroup(0, gBind); p.draw(3); p.end(); }
    // which plants each view needs, and how finely
    const D = (slim ? [[10, 24], [12, 28], [15, 36], [20, 48]] : [[10, 24], [14, 32], [19, 44], [28, 62]])[rich], V1 = globals.viewProj, G0 = Fl.was, same = !fresh && !capture && G0 && G0.rich === rich && G0.count === Fl.field?.count && G0.sq === Fl.field?.squares.size && G0.stamp === Fl.field.stamp && Math.hypot(globals.camPos[0] - G0.at[0], globals.camPos[1] - G0.at[1], globals.camPos[2] - G0.at[2]) < 0.3 && G0.vp.every((v, i) => i > 11 || Math.abs(v - V1[i]) < 0.008);
    // (while the view has hardly moved, the plants chosen for the last frame do for this one: choosing among some thousands is most of what a frame costs the game's own code)
    const grow = same ? { main: G0.main, shadow: null, mirror: G0.mirror } : { main: null, shadow: null, mirror: null }; if (Fl.ready && !globals.indoor && !same) { const F = Fl.field, at = globals.camPos; F.begin(); F.near(globals.look0, rich > 1 ? 40 : 26); grow.main = F.view({ pad: 0.9, planes: planesOf(globals.viewProj), at, d1: D[0], d2: D[1], far: 330, hidden: globals.hidden }); if (fresh) grow.shadow = F.view({ planes: planesOf(globals.lightVP), at, d1: D[0] * 0.55, d2: D[1] * 0.75, far: 200, shadow: true });
      if (rich > 2 && globals.waterSeen !== false) { const y2 = 2 * WATER_Y, vp = globals.viewProj.slice(); for (let k = 0; k < 4; k++) { vp[12 + k] += vp[4 + k] * y2; vp[4 + k] = -vp[4 + k]; } grow.mirror = F.view({ planes: planesOf(vp), at, d1: D[0] * 0.4, d2: D[1] * 0.7, far: 90, always: inland(globals.camPos) }); } if (F.used) device.queue.writeBuffer(Fl.inst, 0, F.data, 0, F.used * 8); stats.flora = { ...F.st }; Fl.was = { main: grow.main, mirror: grow.mirror, vp: V1.slice(0, 16), at: globals.camPos.slice(), rich, count: F.count, sq: F.squares.size, stamp: F.stamp }; }
    Pr.sort(globals.indoor ? {} : { main: { planes: planesOf(globals.viewProj), hidden: globals.hidden }, shadow: fresh ? { planes: planesOf(globals.lightVP) } : null, mirror: rich > 2 && globals.waterSeen !== false && Pr.sets.size ? (() => { const y2 = 2 * WATER_Y, vp = globals.viewProj.slice(); for (let k = 0; k < 4; k++) { vp[12 + k] += vp[4 + k] * y2; vp[4 + k] = -vp[4 + k]; } return { planes: planesOf(vp), hidden: inland(globals.camPos), turned: true }; })() : null }, globals.camPos, rich);
    view = { planes: planesOf(globals.lightVP) }; const isStill = (d) => d.still || !!d.mesh.tiles;
    if (fresh) { const kp = terse(enc.beginRenderPass({ timestampWrites: tw('shadows, still'), colorAttachments: [], depthStencilAttachment: { view: keptView, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } })); kp.setPipeline(pShadow); kp.setBindGroup(0, gBind); draw(kp, opaque.filter(isStill), true); draw(kp, globals.last, true); drawFlora(kp, Fl.pS, grow.shadow); Pr.draw(kp, 'shadow'); kp.end(); }
    // below Ultra, and there too in a crowd, the shadows of what moves are drawn every other frame: a sixtieth of a second late is not to be seen, and it halves the dearest copy there is
    if (fresh || (rich > 2 && crew.length < 12) || (++beats & 1) || capture) {
      enc.copyTextureToTexture({ texture: shadowKept }, { texture: shadowTex }, [SHADOW, SHADOW]);
      const sp = terse(enc.beginRenderPass({ timestampWrites: tw('shadows'), colorAttachments: [], depthStencilAttachment: { view: shadowView, depthLoadOp: 'load', depthStoreOp: 'store' } }));
      sp.setPipeline(pShadow); sp.setBindGroup(0, gBind); draw(sp, moving, true); stats.verts = [drawnV]; sp.end();
    } else stats.verts = [0];
    const f = globals.fog;
    if (rich > 2 && globals.waterSeen !== false) {                              // the world upside down, as the river sees it: half size, no grass, simpler surfaces
      const y2 = 2 * WATER_Y, vp = globals.viewProj, m = gData.slice(); for (let k = 0; k < 4; k++) { m[12 + k] = vp[12 + k] + vp[4 + k] * y2; m[4 + k] = -vp[4 + k]; } m[49] = y2 - m[49]; m[71] = 0; m[106] = 1; m[111] = 0; device.queue.writeBuffer(W.gBuf2, 0, m);
      const p = terse(enc.beginRenderPass({ timestampWrites: tw('mirror'), colorAttachments: [{ view: W.V.mirror, clearValue: { r: f[0], g: f[1], b: f[2], a: 2000 }, loadOp: 'clear', storeOp: 'store' }], depthStencilAttachment: { view: W.V.mirrorZ, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard' } }));
      p.setBindGroup(0, W.gBind2); p.setBindGroup(2, sBind); p.setPipeline(pMirror); view = { planes: planesOf(m), at: globals.camPos, far: 85, tiny: 0.004, hidden: inland(globals.camPos), turned: true }; drawnV = 0; draw(p, opaque, false, pMirror, pHeroMirror); drawFlora(p, Fl.pM, grow.mirror); Pr.draw(p, 'mirror'); p.setPipeline(pMirror); draw(p, globals.last, false, pMirror); stats.verts.push(drawnV); p.end();
    }
    const meadow = high && !globals.indoor && raise(enc, globals, tw), sown = high && !globals.indoor && !meadow && sow(enc, globals, tw);
    const mp = terse(enc.beginRenderPass({ timestampWrites: tw('scene'),
      colorAttachments: [{ view: msTex.createView(), resolveTarget: sceneTex.createView(), clearValue: { r: f[0], g: f[1], b: f[2], a: 2000 }, loadOp: 'clear', storeOp: 'discard' }],
      depthStencilAttachment: { view: depthTex.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard' },
    }));
    mp.setBindGroup(0, gBind); mp.setBindGroup(2, sBind);
    mp.setPipeline(pOpaque); hid = 0; view = { planes: planesOf(globals.viewProj), at: globals.camPos, tiny: 0.0016, hidden: globals.hidden }; drawnV = 0; const no = window.__skip || []; if (!no.includes('opaque')) draw(mp, opaque); if (!no.includes('flora')) drawFlora(mp, Fl.p, grow.main); if (!no.includes('props')) Pr.draw(mp, 'main');
    if (meadow) { if (!no.includes('grass')) drawMeadow(mp); } else if (sown && !no.includes('grass')) { mp.setPipeline(W.pSown); mp.setBindGroup(1, grass.obj.bind); mp.setVertexBuffer(0, grass.tuft); mp.setVertexBuffer(1, W.sown, 0, W.room * 48); mp.drawIndirect(W.calls, 0); mp.setVertexBuffer(1, W.sown, W.room * 48); mp.drawIndirect(W.calls, 16); }
    else if (!sown && !globals.indoor && grass.tuft && grass.count > 0 && globals.grassDraws?.length) {           // only the chunks of the field near the camera
      mp.setPipeline(pGrass); mp.setBindGroup(1, grass.obj.bind); mp.setVertexBuffer(0, grass.tuft); mp.setVertexBuffer(1, grass.inst);
      for (const d of globals.grassDraws) if (d.count > 0) mp.draw(grass.tuftCount, d.count, 0, d.first);
    }
    if (lampData[3] > 0) { mp.setPipeline(W.pNear); mp.setBindGroup(1, W.oNear.bind); mp.setBindGroup(3, W.bNear); mp.draw(NEAR_N * NEAR_N * 6); } mp.setPipeline(pOpaque); let farOn = false; if (Rg.ready && !globals.indoor && !no.includes('ranges')) { farOn = true; } if (!no.includes('last')) { const L = no.length ? globals.last.filter((d, i) => !no.includes('last' + Math.min(i, 3))) : globals.last, sky = L.filter(d => d.kind === 2); draw(mp, L.filter(d => d.kind !== 2)); if (farOn) drawnV += Rg.draw(mp, gBind, globals.last[0].obj.bind, sBind, { look: globals.look0, eye: globals.camPos, fov: globals.fov || 0.5, wide: ow / oh, covered: globals.landFar }); draw(mp, sky); } stats.verts.push(drawnV); stats.cull = { drawn: calls, skipped: culled, behindHills: hid }; view = null;
    if (!high) { mp.setPipeline(pWater); draw(mp, water, false, pWater); if (globals.falls) { mp.setPipeline(pFalls); draw(mp, globals.falls); } mp.setPipeline(pBlend); draw(mp, blended, false, pBlend); Fi.draw(mp, gBind, sBind, null); if (drops(globals)) { mp.setPipeline(plainRain()); mp.draw(6, drops(globals)); } }
    mp.end();
    if (high) after(enc, globals, water, blended, draw, tw);
    const fs = (pipe, bg, view, name) => { const p = enc.beginRenderPass({ timestampWrites: name ? tw(name) : undefined, colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] }); p.setPipeline(pipe); p.setBindGroup(0, bg); p.draw(3); p.end(); };
    const vs = volSets && volTex ? volSets[W.volAt = 1 - (W.volAt || 0)] : null; if (vs) for (const [pipe, bg, tex, name] of [[pVol, vs.bg, vs.tex, 'clouds'], [pCombine, vs.on, comboTex, 'motion']]) { const p = enc.beginRenderPass({ timestampWrites: tw(name), colorAttachments: [{ view: tex.createView(), loadOp: 'clear', storeOp: 'store' }] }); p.setPipeline(pipe); p.setBindGroup(0, gBind); p.setBindGroup(1, bg); p.draw(3); p.end(); }
    if (high) { const go = (pipe, bg, view, load) => { const p = enc.beginRenderPass({ colorAttachments: [{ view, loadOp: load, storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] }); p.setPipeline(pipe); p.setBindGroup(0, bg); p.draw(3); p.end(); }; for (const b of W.bl) go(W.pDown, b.down, b.view, 'clear'); for (let k = W.bl.length - 1; k > 0; k--) go(W.pUp, W.bl[k].up, W.bl[k - 1].view, 'load'); }
    else { fs(pBright, bgBright, bloomA.createView()); fs(pBlur, bgBlurH, bloomB.createView()); fs(pBlur, bgBlurV, bloomA.createView()); }
    // test path: composite into an offscreen texture and read it back (headless canvases cannot be screenshotted)
    const cap = capture ? device.createTexture({ size: [ow, oh], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }) : null;
    fs(pFinal, volTex ? bgFinal2 : bgFinal, cap ? cap.createView() : ctx.getCurrentTexture().createView(), 'screen');
    clock?.close(enc);
    if (cap) {
      const cw = ow, ch = oh, bpr = Math.ceil(cw * 4 / 256) * 256, buf = device.createBuffer({ size: bpr * ch, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      enc.copyTextureToBuffer({ texture: cap }, { buffer: buf, bytesPerRow: bpr }, [cw, ch]);
      sendShelves(); device.queue.submit([enc.finish()]); W.sea?.after(); clock?.read();
      buf.mapAsync(GPUMapMode.READ).then(() => {
        const src = new Uint8Array(buf.getMappedRange()), c2 = document.createElement('canvas'); c2.width = cw; c2.height = ch;
        const x = c2.getContext('2d'), im = x.createImageData(cw, ch), bgra = format.startsWith('bgra');
        for (let y = 0; y < ch; y++) for (let i = 0; i < cw; i++) { const o = y * bpr + i * 4, t = (y * cw + i) * 4; im.data[t] = src[o + (bgra ? 2 : 0)]; im.data[t + 1] = src[o + 1]; im.data[t + 2] = src[o + (bgra ? 0 : 2)]; im.data[t + 3] = 255; }
        if (capture.raw) capture(im); else { x.putImageData(im, 0, 0); capture(c2.toDataURL('image/png')); } buf.destroy(); cap.destroy();      // (raw: the video saver takes the pixels as they are)
      });
      return;
    }
    sendShelves(); device.queue.submit([enc.finish()]); W.sea?.after(); clock?.read();
    if (clock) { const t = performance.now(); device.queue.onSubmittedWorkDone().then(() => { const v = performance.now() - t; if (v < 500) stats.done = (stats.done ?? v) * 0.8 + v * 0.2; }, () => {}); }      // how long until the chip says this frame is finished
  }
  // a real device can fail in ways a test machine does not: say so on screen instead of showing an empty valley
  var told = false; function tell(m) { console.error('WebGPU:', m); if (!told && opts.onError) { told = true; opts.onError(m); } }
  function look1([name, m]) { m.getCompilationInfo?.().then((ci) => { const er = ci.messages.filter(x => x.type === 'error'); if (er.length) tell(`${name} shader, line ${er[0].lineNum}: ${er[0].message}`); }).catch(() => {}); }
  // one refused frame passes unseen, and the next is drawn as usual; the player is told only of trouble that goes on
  const slips = []; stats.slips = 0; device.addEventListener?.('uncapturederror', e => { const m = e.error?.message || String(e), t = performance.now(); stats.slips++; console.error('WebGPU:', m); slips.push(t); while (slips.length && t - slips[0] > 4000) slips.shift(); if (slips.length >= 8) tell(m); });
  device.lost?.then((info) => { if (info.reason !== 'destroyed' && !(opts.onLost && opts.onLost())) tell('the graphics device was lost' + (info.message ? ': ' + info.message : '')); });
  for (const [name, mod] of [['scene', lit], ['shadow', sh], ['grass', grassMod], ['post', postMod], ...extra.map((m, i) => [['sky', 'clouds', 'combine', 'erosion'][i] || 'extra', m])]) mod.getCompilationInfo?.().then((ci) => { const er = ci.messages.filter(x => x.type === 'error'); if (er.length) tell(`${name} shader, line ${er[0].lineNum}: ${er[0].message}`); }).catch(() => {});
  return { sea: () => W.sea, ranges: Rg, props: Pr, bin, api, device, warm, bark: (img) => grainsAll.lay('bark', img, 6.5), mesh, skinned, object, frame, again, resize, fix, done, matsynth, fires: Fi, grass, setAO, setSurfaces, setGround, setMeadow, tufts, setWater, get leaves() { return Fl.ready; }, setLeaves, setFlora, disturb, emit, setPrints, stats, chip, lean: lean > 0, timed, info: adapter.info || {}, get size() { return [cw, ch]; }, get full() { return [ow, oh]; } };
}
