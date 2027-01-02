// The map, drawn on the graphics card (docs/adr/0088). Squares of ground (js/mapland.js) are fetched as the eye comes to them, coarse ones first, and every line on them is worked out at the pixel:
// contours, shores, paths, woods and waves stay sharp however near one looks. What is not known lies under black lacquer, with the lie of the land drawn on it in gold dust,
// and round whatever is known stand gold clouds, as on a painted screen. Nothing is drawn unless something has changed.
import { N, WATER_Y, heightAt } from './geo.js';
import { LEVELS, SIDE, EDGE } from './mapland.js';

const LAYERS = 72, CELLS = 512, FOV = 0.42, GRID = 36;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const SEASON = { spring: [0, 0], summer: [0.1, 0], autumn: [1, 0], winter: [0, 1] };

const CODE = /* wgsl */`
struct Look { vp: mat4x4f, cam: vec4f, how: vec4f, year: vec4f, up: vec4f };      // cam: x, z, points of the screen to a metre, time;  how: how tall the land stands, small map, the screen's points to a point of the page, zoomed-out-ness
@group(0) @binding(0) var<uniform> u: Look;
@group(0) @binding(1) var land: texture_2d_array<f32>;
@group(0) @binding(2) var wash: texture_2d_array<f32>;
@group(0) @binding(3) var smp: sampler;
@group(0) @binding(4) var home: texture_2d<f32>;      // r seen, g walked, b seen from near by
@group(0) @binding(5) var far: texture_2d<f32>;       // r been there, g been near there
override GRID: u32 = 1u; override SMALL: bool = false;
struct V { @builtin(position) pos: vec4f, @location(0) p: vec2f, @location(1) uv: vec2f, @location(2) @interpolate(flat) at: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32, @location(0) a: vec4f, @location(1) b: vec4f) -> V {
  let q = i / 6u; let k = i % 6u; let c = vec2f(f32(q % GRID) + select(0.0, 1.0, k == 1u || k == 2u || k == 4u), f32(q / GRID) + select(0.0, 1.0, k == 2u || k == 4u || k == 5u)) / f32(GRID);
  var o: V; o.p = a.xy + c * a.z; o.uv = (b.xy + c * b.z) * ${SIDE}.0 / ${EDGE}.0 + 1.0 / ${EDGE}.0; o.at = vec2f(a.w, b.w); var y = 0.0; if (GRID > 1u) { let h = textureSampleLevel(land, smp, o.uv, i32(a.w), 0.0); y = max(h.r, ${WATER_Y.toFixed(2)}) * u.how.x; }
  o.pos = u.vp * vec4f(o.p.x, y, o.p.y, 1.0); return o;
}
fn hash(p: vec2f) -> f32 { var q = fract(p * vec2f(0.1031, 0.1030)); q += dot(q, q.yx + 33.33); return fract((q.x + q.y) * q.x); }
fn hash2(p: vec2f) -> vec2f { return vec2f(hash(p), hash(p + 71.7)); }
fn vn(p: vec2f) -> f32 { let i = floor(p); let f = fract(p); let w = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2f(1, 0)), w.x), mix(hash(i + vec2f(0, 1)), hash(i + vec2f(1, 1)), w.x), w.y); }
fn lobes(p: vec2f) -> f32 { let i = floor(p); var d = 9.0; for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let c = i + vec2f(f32(x), f32(y)); let q = c + 0.2 + 0.6 * hash2(c) - p; d = min(d, dot(q, q)); } } return 1.0 - sqrt(d); }
// the size of a pattern, in metres, so that it keeps about this many points on the page; and how far on the way to the next size it is
fn stepOf(px: f32) -> vec2f { let l = log2(px * u.how.z / u.cam.z); return vec2f(exp2(floor(l)), fract(l)); }
fn trees(p: vec2f, s: f32, thick: f32) -> vec2f {      // x: how much of the leaf, y: its dark side
  let r = vec2f(dot(p, vec2f(-u.up.y, u.up.x)), dot(p, u.up.xy)) / s; let row = floor(r.y); let c = vec2f(floor(r.x + 0.5 * (row % 2.0)), row); let q = vec2f(r.x + 0.5 * (row % 2.0), r.y) - c - 0.5 - (hash2(c) - 0.5) * 0.3; if (hash(c + 9.1) > thick) { return vec2f(0.0); } let aa = u.how.z * 1.0 / (u.cam.z * s);
  let kind = hash(c + 3.3); var d = 0.0; if (kind < 0.55) { d = max(abs(q.x) * 1.9 + q.y * 0.9 - 0.36, -q.y - 0.34); } else { d = length(q * vec2f(1.0, 1.1)) - 0.33; } return vec2f(1.0 - smoothstep(-aa, aa, d), smoothstep(-0.1, 0.3, q.x - q.y * 0.5));
}
@fragment fn fs(i: V) -> @location(0) vec4f {
  let L = i32(i.at.x); let lv = i.at.y; let ht = textureSampleLevel(land, smp, i.uv, L, 0.0); let c = textureSampleLevel(wash, smp, i.uv, L, 0.0); let e = 1.0 / ${EDGE}.0; let size = ${LEVELS[0]}.0 * pow(4.0, lv); let m = size / ${SIDE}.0;
  let g = vec2f(textureSampleLevel(land, smp, i.uv + vec2f(e, 0.0), L, 0.0).r - textureSampleLevel(land, smp, i.uv - vec2f(e, 0.0), L, 0.0).r, textureSampleLevel(land, smp, i.uv + vec2f(0.0, e), L, 0.0).r - textureSampleLevel(land, smp, i.uv - vec2f(0.0, e), L, 0.0).r) / (2.0 * m);
  let px = u.how.z / u.cam.z; let p = i.p; let slope = length(g); let bold = 1.0 + 0.9 * lv; let n = normalize(vec3f(-g.x * bold, 1.0, -g.y * bold)); let shade = dot(n, normalize(vec3f(-0.55, 0.85, -0.60))) / 0.722; let fh = max(fwidth(ht.r), 0.0001); let fw = max(fwidth(ht.a), 0.0004); let fp = max(fwidth(ht.b), px * 0.5);
  // ---- what is known
  let hu = p / ${N}.0; let inside = smoothstep(-5.0, 5.0, min(min(p.x, p.y), ${N}.0 - max(p.x, p.y)) + (vn(p * 0.06 + 3.0) - 0.5) * 16.0); let hk = textureSampleLevel(home, smp, hu, 0.0); let fk = textureSampleLevel(far, smp, (p / 30.0 + ${CELLS / 2}.0) / ${CELLS}.0, 0.0);
  let seen = mix(fk.r, hk.r, inside); let walked = mix(1.0, hk.g, inside); let close = mix(fk.g, max(hk.b, fk.g * 0.4), inside);
  var rim = 0.0; if (SMALL) { rim = (vn(p * 0.11) - 0.5) * 0.5; } else { let s = stepOf(44.0); let drift = vec2f(u.cam.w * 0.012, u.cam.w * 0.004); rim = mix(lobes(p / s.x + drift), lobes(p / (s.x * 2.0) + drift), s.y) - 0.52; }
  let open = seen * 2.0 - 1.0 + rim * 1.15; let ow = max(fwidth(open), 0.001); let clear = smoothstep(-ow, ow, open); let b2 = close + rim * 0.55 - 0.235; let bw = max(fwidth(b2), 0.001);
  // ---- the painted land
  var col = c.rgb; col = mix(col, col * vec3f(1.13, 0.95, 0.72), u.year.x * 0.75); col = mix(col, vec3f(0.90, 0.905, 0.90), max(c.a, u.year.y * 0.62));
  let steep = smoothstep(0.30, 1.05, slope * bold); col *= clamp(0.30 + 0.70 * shade, 0.62, 1.16); col = mix(col, col * vec3f(0.93, 0.95, 1.06), clamp(1.0 - shade, 0.0, 1.0) * 0.8);
  if (!SMALL) {
    let fibre = vn(p / px * 0.9) * 0.5 + vn(vec2f(p.x * 0.23, p.y * 1.7) / px) * 0.5; col *= 0.955 + 0.085 * fibre;
    if (steep > 0.02) { let dir = g / max(slope, 0.001); var s = 0.0; for (var k = -3; k <= 3; k++) { s += hash(floor((p + dir * f32(k) * px * 2.1) / (px * 1.5))); } let brush = smoothstep(0.40, 0.66, s / 7.0); col = mix(col, vec3f(0.20, 0.19, 0.24), steep * (1.0 - brush) * (0.42 - 0.26 * c.a) * mix(0.6, 1.0, smoothstep(0.05, 0.4, px)) * clamp(1.5 - shade, 0.25, 1.0)); }      // the strokes of a dry brush run down the slope, heavier where the light does not come
    let iv = select(select(select(select(40.0, 20.0, px < 9.0), 10.0, px < 3.2), 5.0, px < 1.1), 2.5, px < 0.42); let hh = ht.r / iv; let line = 1.0 - smoothstep(0.3, 1.25, abs(fract(hh - 0.5) - 0.5) * iv / fh * 1.0 / u.how.z); let fifth = step(abs(fract(hh / 4.0 + 0.5) - 0.5), 0.12); if (ht.a < 0.0) { col = mix(col, vec3f(0.42, 0.28, 0.18), line * (0.17 + 0.17 * fifth) * smoothstep(0.9, 2.4, iv / fh / u.how.z)); }
  }
  let grown = mix(ht.g, hk.a, inside); if (grown > 0.04 && ht.a < 0.0) { let s = stepOf(select(11.0, 9.0, SMALL)); let thick = smoothstep(0.10, 0.75, grown) * 0.95; var t = trees(p, s.x, thick); if (!SMALL) { t = mix(t, trees(p, s.x * 2.0, thick), smoothstep(0.35, 0.65, s.y)); } let leaf = mix(mix(vec3f(0.36, 0.47, 0.31), vec3f(0.66, 0.37, 0.20), u.year.x * 0.8), vec3f(0.44, 0.51, 0.47), max(u.year.y * 0.7, c.a * 0.8)); col = mix(col, leaf * 1.25, 0.28 * thick); col = mix(col, mix(leaf * 1.12, leaf * 0.62, t.y), t.x * 0.88); }
  // paths: pale, with a fine sepia edge
  { let w = max(1.5, px * select(0.95, 1.5, SMALL)); let edge = smoothstep(w + fp * 1.6, w + fp * 0.4, ht.b); let way = smoothstep(w + fp * 0.3, w - fp * 0.5, ht.b); if (ht.a < 0.05) { col = mix(col, vec3f(0.45, 0.30, 0.19), edge * 0.62); col = mix(col, vec3f(0.96, 0.89, 0.73), way * 0.94); } }
  // water: deep blue drawn out to nothing at the shore, a line of ink, and waves like scales
  { let d = ht.a; let wet = smoothstep(-fw * 0.5, fw * 0.5, d); let ink = 1.0 - smoothstep(0.4, 1.5, abs(d) / fw / u.how.z);
    var sea = mix(vec3f(0.60, 0.735, 0.745), vec3f(0.135, 0.285, 0.44), 1.0 - exp(-max(d, 0.0) * 0.62)); sea = mix(sea, vec3f(0.24, 0.41, 0.55), exp(-max(d, 0.0) * 9.0) * 0.55); sea = mix(sea, vec3f(0.82, 0.87, 0.89), u.year.y * 0.35 * exp(-max(d, 0.0) * 1.2));
    if (!SMALL && wet > 0.0) { let s = stepOf(17.0).x; var q = p / s * vec2f(1.0, 2.0) + vec2f(u.cam.w * 0.02, 0.0); var wave = 0.0; for (var k = 0; k < 2; k++) { let r = floor(q.y) + f32(k); let o = vec2f(0.5 * (r % 2.0), 0.0); let a = vec2f(fract(q.x + o.x) - 0.5, (q.y - r) * 0.5 + 0.5 * 0.0); let l = length(vec2f(a.x, a.y)) * 2.0; if (k == 0 && l < 1.0) { let rr = fract(l * 3.0); wave = smoothstep(0.66, 0.82, rr) * smoothstep(1.0, 0.94, rr); } } sea = mix(sea, vec3f(0.86, 0.92, 0.92), wave * 0.20 * smoothstep(0.5, 1.6, d)); }
    col = mix(col, sea, wet); col = mix(col, vec3f(0.12, 0.16, 0.24), ink * select(0.75, 0.5, SMALL)); }
  col = mix(mix(col, vec3f(dot(col, vec3f(0.33, 0.5, 0.17))) * vec3f(1.05, 1.0, 0.9) * 0.55 + 0.37, 0.50), col, walked);      // seen from a way off: paler than what has been walked
  // ---- what is not known: lacquer, gold dust along the contours, and gold clouds where the known ground ends
  if (clear < 0.999) {
    var dark = mix(vec3f(0.070, 0.085, 0.125), vec3f(0.095, 0.115, 0.165), vn(p / px * 0.004)); let gold = vec3f(0.835, 0.690, 0.400);
    if (!SMALL) { let iv = select(select(40.0, 20.0, px < 7.0), 10.0, px < 2.0); let l = 1.0 - smoothstep(0.2, 1.2, abs(fract(ht.r / iv - 0.5) - 0.5) * iv / fh / u.how.z); let dust = step(0.42, hash(floor(p / px * 1.1))); if (ht.a < 0.0) { dark = mix(dark, gold, l * dust * 0.34 * smoothstep(1.2, 3.0, iv / fh / u.how.z)); dark += gold * max(shade - 1.0, 0.0) * 0.13; } else { dark = mix(dark, vec3f(0.05, 0.075, 0.13), 0.6); } dark += gold * step(0.9975, hash(floor(p / px * 0.55))) * 0.5; }
    // leaf: laid in squares, each a little different, with a brighter line where two overlap
    let s = select(stepOf(64.0).x, 40.0, SMALL); let sq = p / s; let id = floor(sq); let f = fract(sq); let lap = 1.0 - smoothstep(0.0, px / s * 1.6, min(f.x, f.y)); var leaf = gold * (0.90 + 0.14 * hash(id)) + vec3f(0.08, 0.07, 0.04) * lap; leaf *= 0.93 + 0.12 * vn(p / px * 0.33) + 0.10 * vn(p / px * 0.018 + u.cam.w * 0.03);
    let depth = clamp(-open, 0.0, 1.0); leaf = mix(leaf * vec3f(1.10, 1.09, 1.06), leaf * vec3f(0.90, 0.85, 0.74), smoothstep(0.0, 0.55, depth));
    let on = smoothstep(-bw, bw, b2); var veil = mix(dark, leaf, on); veil = mix(veil, vec3f(0.42, 0.28, 0.11), (1.0 - smoothstep(0.6, 1.9, abs(b2) / bw / u.how.z)) * 0.8);
    veil = mix(veil, vec3f(0.47, 0.31, 0.12), (1.0 - smoothstep(0.6, 2.0, abs(open) / ow / u.how.z)) * 0.9); col = mix(col * (1.0 - 0.32 * (1.0 - smoothstep(0.0, 0.34, open))), veil, 1.0 - clear);
  }
  return vec4f(col, 1.0);
}`;

export function createMapDraw(R, ask) {
  const dev = R.device, format = navigator.gpu.getPreferredCanvasFormat(), D = { tiles: new Map(), busy: 0, made: 0, stamp: 0, failed: 0 }; let free = Array.from({ length: LAYERS }, (_, i) => i), turn = 0;
  const tex = (f, w, n, usage = 0) => dev.createTexture({ size: [w, w, n], format: f, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | usage });
  const land = tex('rgba16float', EDGE, LAYERS), wash = tex('rgba8unorm', EDGE, LAYERS), home = tex('rgba8unorm', 60, 1), far = tex('rg8unorm', CELLS, 1), smp = dev.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const mod = dev.createShaderModule({ code: CODE }); mod.getCompilationInfo?.().then((ci) => { const e = ci.messages.find((x) => x.type === 'error'); if (e) { D.failed = 1; console.error(`map shader, line ${e.lineNum}: ${e.message}`); } }).catch(() => {});
  const bgl = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: 3, buffer: {} }, { binding: 1, visibility: 3, texture: { viewDimension: '2d-array' } }, { binding: 2, visibility: 2, texture: { viewDimension: '2d-array' } }, { binding: 3, visibility: 3, sampler: {} }, { binding: 4, visibility: 2, texture: {} }, { binding: 5, visibility: 2, texture: {} }] }), pipes = {};
  const pipe = (grid, small) => pipes[grid + small] || (pipes[grid + small] = dev.createRenderPipeline({ layout: dev.createPipelineLayout({ bindGroupLayouts: [bgl] }), vertex: { module: mod, entryPoint: 'vs', constants: { GRID: grid }, buffers: [{ arrayStride: 32, stepMode: 'instance', attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x4' }, { shaderLocation: 1, offset: 16, format: 'float32x4' }] }] },
    fragment: { module: mod, entryPoint: 'fs', constants: { SMALL: small ? 1 : 0 }, targets: [{ format }] }, primitive: { topology: 'triangle-list' }, depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less-equal' }, multisample: { count: small ? 1 : 4 } }));

  // ---- what is known. home: the valley's own fine grid (js/map.js);  far: one point for every thirty paces of country
  const cells = new Uint8Array(CELLS * CELLS * 2); let cellsNew = true;
  const spot = (i, j) => { const a = i + CELLS / 2, b = j + CELLS / 2; if (a < 0 || b < 0 || a >= CELLS || b >= CELLS) return; cells[(a + b * CELLS) * 2] = 255; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const u = a + x, v = b + y; if (u < 0 || v < 0 || u >= CELLS || v >= CELLS) continue; const k = (u + v * CELLS) * 2 + 1, w = Math.max(0, 1 - Math.hypot(x, y) / 3.6) * 255; if (w > cells[k]) cells[k] = w; } cellsNew = true; };
  D.seen = (list) => { for (const s of list) { const [i, j] = s.split(',').map(Number); spot(i, j); } D.stamp++; };
  D.home = (fog, trod, G, woods) => {
    const o = new Uint8Array(G * G * 4), R3 = 5; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const k = i + j * G; let t = 0, n = 0, near = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const a = i + x, b = j + y; if (a < 0 || b < 0 || a >= G || b >= G) continue; t += trod[a + b * G]; n++; } for (let y = -R3; y <= R3; y += 1) for (let x = -R3; x <= R3; x += 1) { const a = i + x, b = j + y; if (a < 0 || b < 0 || a >= G || b >= G || fog[a + b * G] < 0.5) continue; near = Math.max(near, 1 - Math.hypot(x, y) / (R3 + 1)); } o[k * 4] = fog[k] * 255; o[k * 4 + 1] = t / n * 255; o[k * 4 + 2] = near * 255; o[k * 4 + 3] = woods ? woods[k] * 255 : 0; }
    dev.queue.writeTexture({ texture: home }, o, { bytesPerRow: G * 4 }, [G, G]); D.stamp++;
  };

  // ---- squares: fetched when wanted, the coarse ones first, and the ones longest unseen given up
  const key = (l, i, j) => l + ':' + i + ':' + j;
  function fetch(l, i, j) {
    const k = key(l, i, j), t = { l, i, j, layer: -1, used: turn }; D.tiles.set(k, t); D.busy++; const t0 = performance.now();
    ask('map', { level: l, i, j }, (o) => {
      D.busy--; if (!free.length) { let old = null; for (const q of D.tiles.values()) if (q.layer >= 0 && (!old || q.used < old.used)) old = q; if (old.used >= turn - 1) { D.tiles.delete(k); return; } free.push(old.layer); D.tiles.delete(key(old.l, old.i, old.j)); }
      t.layer = free.pop(); dev.queue.writeTexture({ texture: land, origin: [0, 0, t.layer] }, o.h, { bytesPerRow: EDGE * 8 }, [EDGE, EDGE, 1]); dev.queue.writeTexture({ texture: wash, origin: [0, 0, t.layer] }, o.c, { bytesPerRow: EDGE * 4 }, [EDGE, EDGE, 1]); D.made++; D.stamp++; D.ms = performance.now() - t0; D.onTile?.();
    });
  }

  // ---- one sheet of it: a canvas and where one looks. cam: { x, z, span (metres across the shorter side), yaw, tilt }
  D.sheet = (canvas, small = false) => {
    const ctx = canvas.getContext('webgpu'); if (!ctx) return null; ctx.configure({ device: dev, format, alphaMode: 'opaque' });
    const S = { cam: null, w: 1, h: 1, vp: new Float32Array(16), eye: [0, 0, 0], drawn: 0, want: 0, ex: 0 }, ub = dev.createBuffer({ size: 128, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }), ib = dev.createBuffer({ size: 32 * 200, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST }), inst = new Float32Array(8 * 200);
    const bind = dev.createBindGroup({ layout: bgl, entries: [{ binding: 0, resource: { buffer: ub } }, { binding: 1, resource: land.createView({ dimension: '2d-array' }) }, { binding: 2, resource: wash.createView({ dimension: '2d-array' }) }, { binding: 3, resource: smp }, { binding: 4, resource: home.createView() }, { binding: 5, resource: far.createView() }] }); let depth = null, ms = null, groundY = null;
    S.look = (cam, w, h, dpr) => {      // w, h: the page's points
      S.cam = cam; S.w = w; S.h = h; S.dpr = dpr; const k = S.k = Math.min(w, h) / cam.span, d = S.d = h / k / 2 / Math.tan(FOV / 2), st = Math.sin(cam.tilt), ct = Math.cos(cam.tilt), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw); S.ex = Math.min(1, cam.tilt * 2.2) * (1 + Math.min(0.9, cam.span / 5200));
      const gy = Math.max(WATER_Y, heightAt(cam.x, cam.z)); groundY = groundY == null || S.ex === 0 ? gy : groundY + (gy - groundY) * 0.25; const ty = S.ty = groundY * S.ex, fx = sy, fz = -cy, rx = cy, rz = sy; S.up = [fx, fz]; S.right = [rx, rz];
      const ex = cam.x - fx * d * st, ey = ty + d * ct, ez = cam.z - fz * d * st, ux = fx * ct, uy = st, uz = fz * ct, lx = fx * st, ly = -ct, lz = fz * st, f = 1 / Math.tan(FOV / 2), a = w / h, zn = d * 0.06, zf = d * 7, A = zf / (zn - zf), B = zf * zn / (zn - zf), m = S.vp; S.eye = [ex, ey, ez];
      const row = (x, y, z) => -(x * ex + y * ey + z * ez); m[0] = rx * f / a; m[4] = 0; m[8] = rz * f / a; m[12] = row(rx, 0, rz) * f / a; m[1] = ux * f; m[5] = uy * f; m[9] = uz * f; m[13] = row(ux, uy, uz) * f; m[2] = -lx * A; m[6] = -ly * A; m[10] = -lz * A; m[14] = -row(lx, ly, lz) * A + B; m[3] = lx; m[7] = ly; m[11] = lz; m[15] = row(lx, ly, lz);
    };
    // from the ground to the page, and back (onto level ground at the height of what is looked at)
    S.at = (x, z, y) => { const m = S.vp, Y = (y == null ? (S.ex ? Math.max(WATER_Y, heightAt(x, z)) : 0) : y) * S.ex, w = m[3] * x + m[7] * Y + m[11] * z + m[15]; return [((m[0] * x + m[8] * z + m[12]) / w * 0.5 + 0.5) * S.w, (0.5 - (m[1] * x + m[5] * Y + m[9] * z + m[13]) / w * 0.5) * S.h, w > 0 ? S.d / w : 0]; };
    S.ground = (px, py) => { const t = Math.tan(FOV / 2), nx = (px / S.w * 2 - 1) * t * S.w / S.h, ny = (1 - py / S.h * 2) * t, st = Math.sin(S.cam.tilt), ct = Math.cos(S.cam.tilt), [fx, fz] = S.up, [rx, rz] = S.right; const dx = fx * st + rx * nx + fx * ct * ny, dy = -ct + st * ny, dz = fz * st + rz * nx + fz * ct * ny, k = dy < -0.02 ? (S.ty - S.eye[1]) / dy : S.d * 6; const q = Math.min(k, S.d * 6); return [S.eye[0] + dx * q, S.eye[2] + dz * q]; };
    S.draw = ({ season = 'spring', time = 0, onto = null } = {}) => {
      if (!S.cam || D.failed) return false; turn++; const W = Math.max(1, Math.round(S.w * S.dpr)), H = Math.max(1, Math.round(S.h * S.dpr)); if (canvas.width !== W || canvas.height !== H || !depth) { canvas.width = W; canvas.height = H; depth?.destroy(); ms?.destroy(); ms = null; depth = dev.createTexture({ size: [W, H], format: 'depth24plus', sampleCount: small ? 1 : 4, usage: GPUTextureUsage.RENDER_ATTACHMENT }); if (!small) ms = dev.createTexture({ size: [W, H], format, sampleCount: 4, usage: GPUTextureUsage.RENDER_ATTACHMENT }); }
      // which squares: down from the largest while one is too big on the page
      const q = [[0, 0], [S.w, 0], [0, S.h], [S.w, S.h]].map(([x, y]) => S.ground(x, y)), x0 = Math.min(...q.map((v) => v[0])), x1 = Math.max(...q.map((v) => v[0])), z0 = Math.min(...q.map((v) => v[1])), z1 = Math.max(...q.map((v) => v[1])), lift = S.ex ? 70 * S.ex * Math.tan(S.cam.tilt) : 0; let n = 0, want = []; const shown = new Set();
      const put = (l, i, j) => {
        let t = null, a = l, x = i, y = j, missing = null; while (a < LEVELS.length) { const k = D.tiles.get(key(a, x, y)); if (k) { k.used = turn; if (k.layer >= 0) { t = k; break; } } else if (a <= 2 || a === l) missing = [a, x, y]; a++; x = Math.floor(x / 4); y = Math.floor(y / 4); } if (missing) want.push(missing);
        if (!t || n >= 200) return; const s = LEVELS[l], r = 4 ** (t.l - l), o = n++ * 8; inst[o] = i * s; inst[o + 1] = j * s; inst[o + 2] = s; inst[o + 3] = t.layer; inst[o + 4] = (i - t.i * r) / r; inst[o + 5] = (j - t.j * r) / r; inst[o + 6] = 1 / r; inst[o + 7] = t.l;
      };
      const down = (l, i, j) => { const s = LEVELS[l], ax = i * s, az = j * s; if (ax > x1 || az > z1 + lift || ax + s < x0 || az + s < z0 - lift) return; if (S.cam.tilt > 0.05) { let inn = false; for (let b = 0; b <= 4 && !inn; b++) for (let a = 0; a <= 4 && !inn; a++) { const [px, py, k] = S.at(ax + a * s / 4, az + b * s / 4, 20); if (k > 0 && px > -s * S.k * k * 0.3 && px < S.w + s * S.k * k * 0.3 && py > -s * S.k * k * 0.3 && py < S.h + s * S.k * k * 0.3) inn = true; } if (!inn && !(S.cam.x > ax - s * 0.3 && S.cam.x < ax + s * 1.3 && S.cam.z > az - s * 0.3 && S.cam.z < az + s * 1.3)) return; }
        const dx = Math.max(ax - S.eye[0], 0, S.eye[0] - ax - s), dz = Math.max(az - S.eye[2], 0, S.eye[2] - az - s), near = Math.hypot(dx, dz, S.eye[1] - S.ty), big = s * S.k * S.d / near; if (l > 0 && big > (small ? 190 : S.ex ? 780 : 620)) { for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) down(l - 1, i * 4 + a, j * 4 + b); } else put(l, i, j); };
      const top = LEVELS.length - 1, T = LEVELS[top]; for (let j = Math.floor((z0 - lift) / T); j <= Math.floor((z1 + lift) / T); j++) for (let i = Math.floor(x0 / T); i <= Math.floor(x1 / T); i++) down(top, i, j);
      want = want.filter(([l, i, j]) => { const k = key(l, i, j); if (shown.has(k) || D.tiles.has(k)) return false; shown.add(k); return true; }); S.want = want.length + D.busy; if (D.busy < 2 && want.length) { const c = (w) => { const s = LEVELS[w[0]]; return -w[0] * 1e6 + Math.hypot((w[1] + 0.5) * s - S.cam.x, (w[2] + 0.5) * s - S.cam.z); }; want.sort((a, b) => c(a) - c(b)); for (const w of want.slice(0, 2 - D.busy)) fetch(...w); }
      if (cellsNew) { cellsNew = false; dev.queue.writeTexture({ texture: far }, cells, { bytesPerRow: CELLS * 2 }, [CELLS, CELLS]); }
      const U = new Float32Array(32), se = SEASON[season] || SEASON.spring; U.set(S.vp, 0); U.set([S.cam.x, S.cam.z, S.k * S.dpr, time], 16); U.set([S.ex, small ? 1 : 0, S.dpr, 0], 20); U.set([se[0], se[1], 0, 0], 24); U.set([S.up[0], S.up[1], 0, 0], 28); dev.queue.writeBuffer(ub, 0, U); dev.queue.writeBuffer(ib, 0, inst, 0, n * 8);
      const enc = dev.createCommandEncoder(), view = (onto || ctx.getCurrentTexture()).createView(), pass = enc.beginRenderPass({ colorAttachments: [{ view: ms ? ms.createView() : view, resolveTarget: ms ? view : undefined, loadOp: 'clear', storeOp: ms ? 'discard' : 'store', clearValue: small ? { r: 0.60, g: 0.49, b: 0.27, a: 1 } : { r: 0.078, g: 0.092, b: 0.135, a: 1 } }], depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'clear', depthStoreOp: 'discard', depthClearValue: 1 } }), grid = S.ex > 0 ? GRID : 1;
      pass.setPipeline(pipe(grid, small)); pass.setBindGroup(0, bind); pass.setVertexBuffer(0, ib); if (n) pass.draw(grid * grid * 6, n); pass.end(); dev.queue.submit([enc.finish()]); S.drawn = n; return true;
    };
    // the sheet as a picture of its own: to keep, and for the tests (a browser without a window shows no canvas of this kind)
    S.picture = async (o = {}) => {
      const W = canvas.width, H = canvas.height, row = Math.ceil(W * 4 / 256) * 256, t = dev.createTexture({ size: [W, H], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }); S.draw({ ...o, onto: t }); const buf = dev.createBuffer({ size: row * H, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), enc = dev.createCommandEncoder(); enc.copyTextureToBuffer({ texture: t }, { buffer: buf, bytesPerRow: row }, [W, H]); dev.queue.submit([enc.finish()]);
      await buf.mapAsync(GPUMapMode.READ); const from = new Uint8Array(buf.getMappedRange()), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), im = c.createImageData(W, H), swap = format.startsWith('bgra'); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = y * row + x * 4, b = (y * W + x) * 4; im.data[b] = from[a + (swap ? 2 : 0)]; im.data[b + 1] = from[a + 1]; im.data[b + 2] = from[a + (swap ? 0 : 2)]; im.data[b + 3] = 255; } c.putImageData(im, 0, 0); buf.unmap(); buf.destroy(); t.destroy(); return cv;
    };
    S.free = () => { depth?.destroy(); ms?.destroy(); depth = ms = null; };
    return S;
  };
  D.have = () => [...D.tiles.values()].filter((t) => t.layer >= 0).length; void clamp;
  return D;
}
