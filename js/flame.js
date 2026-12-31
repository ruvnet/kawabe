// Fire. Every flame in the valley, out of doors and in, is one picture-sized patch that faces the eye and is worked out point by point: noise that rises, bent by the curl of another noise, so that
// tongues roll over, split and let go. Beside it: a bed of coals that breathes, sparks that fly, fall and bounce, smoke that thickens and thins, and hot air that bends what is seen through it.
// The brightness is kept low on purpose, as a camera set for the flame and not for the night would have it. (docs/adr/0025)
//   what a fire is:   { x, y, z, s, kind }   s: its height in metres, near enough
//   kinds: camp (coals, sparks, smoke), hearth (the same, indoors: little smoke), torch, brazier, candle (a stone lantern's small steady flame), kiln (a mouth: coals and smoke, hardly a flame)
export const KIND = { blaze: { flame: 1.15, coals: 0, spark: 14, smoke: 1.5, haze: 1 }, camp: { flame: 1, coals: 1, spark: 9, smoke: 0.55, haze: 1 }, hearth: { flame: 0.8, coals: 1, spark: 4, smoke: 0.22, haze: 0.7 }, torch: { flame: 1, coals: 0, spark: 5, smoke: 0.25, haze: 0.7 }, brazier: { flame: 1.1, coals: 0.8, spark: 8, smoke: 0.4, haze: 1 }, candle: { flame: 0.8, coals: 0, spark: 0, smoke: 0, haze: 0.35 }, kiln: { flame: 0.35, coals: 1, spark: 3, smoke: 1, haze: 0.9 }, steam: { flame: 0, coals: 0, spark: 0, smoke: 1, haze: 0, white: 1 }, stack: { flame: 0, coals: 0, spark: 0, smoke: 0.75, haze: 0 } };      // steam: no fire at all, only its white breath, over a width r
const STRIDE = 12, CAP = 420, SPARKS = 72;
// how a flame's light wavers: never a rhythm, now and then a dip as if it caught its breath. mild: a candle behind paper
const h1 = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }, n1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h1(i) + (h1(i + 1) - h1(i)) * u; };
export function flicker(t, seed = 0, wild = 1) { const a = n1(t * 7.3 + seed * 13.7), b = n1(t * 17.9 + seed * 5.1), c = n1(t * 1.7 + seed * 29.3); return 1 + wild * (0.26 * (a - 0.5) + 0.14 * (b - 0.5) - 0.30 * Math.max(0, c - 0.72) / 0.28); }

const WGSL = (GSTRUCT, soft) => GSTRUCT + /* wgsl */`
@group(0) @binding(0) var<uniform> g: G;
${soft ? '@group(1) @binding(0) var sceneT: texture_2d<f32>;' : ''}
@group(2) @binding(9) var repSmp: sampler; @group(2) @binding(13) var grainTex: texture_2d<f32>;
struct VO { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) kind: f32, @location(2) @interpolate(flat) p: vec4f, @location(3) wpos: vec3f };
@vertex fn vs(@builtin(vertex_index) i: u32, @location(0) a: vec4f, @location(1) b: vec4f, @location(2) c: vec4f) -> VO {
  let q = vec2f(f32(i & 1u) * 2.0 - 1.0, f32((i >> 1u) & 1u)); var v: VO; let kind = b.w; let toEye = g.camPos.xyz - a.xyz; var w = a.xyz;
  if (kind < 0.5) { let r = normalize(vec3f(toEye.z, 0.0, -toEye.x)); let back = normalize(vec3f(toEye.x, 0.0, toEye.z)); w += r * q.x * a.w * 0.80 + vec3f(b.x, 1.0, b.z) * ((q.y * 1.62 - 0.08) * a.w) + back * 0.03; }      // a flame: upright, turned to the eye; b.xz: which way it leans
  else if (kind < 1.5) { let f = normalize(toEye); let r = normalize(cross(vec3f(0.0, 1.0, 0.0), f)); let u = cross(f, r); let t = c.x * 6.28 + c.y * 1.4; let e = vec2f(q.x, q.y * 2.0 - 1.0); let k = vec2f(e.x * cos(t) - e.y * sin(t), e.x * sin(t) + e.y * cos(t)); w += (r * k.x + u * k.y) * a.w; }      // smoke
  else if (kind < 2.5) { let l = max(length(b.xyz), 0.001); let d = b.xyz / l; let r = normalize(cross(d, toEye)); w += r * q.x * a.w + b.xyz * (q.y - 1.0) - d * a.w * (1.0 - q.y); }      // a spark, drawn out along its way
  else { w += vec3f(q.x, 0.0, q.y * 2.0 - 1.0) * a.w; }                                              // coals: flat on the ground
  v.pos = g.viewProj * vec4f(w, 1.0); v.uv = q; v.kind = kind; v.p = c; v.wpos = w; return v;
}
fn vn(p: vec2f) -> f32 { let i = floor(p); let f = p - i; return textureSampleLevel(grainTex, repSmp, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0, 0.0).r; }
fn curl(p: vec2f) -> vec2f { let e = 0.35; let n = vn(p); return vec2f(vn(p + vec2f(0.0, e)) - n, n - vn(p + vec2f(e, 0.0))) / e; }      // a field that turns and never piles up: what makes the edge of a flame roll
fn heat(t: f32) -> vec3f { return mix(mix(vec3f(0.30, 0.028, 0.005), vec3f(0.92, 0.23, 0.030), smoothstep(0.04, 0.46, t)), vec3f(1.42, 0.68, 0.17), smoothstep(0.50, 1.0, t)); }
@fragment fn fs(v: VO) -> @location(0) vec4f {
  let t = g.misc.x; var o = vec4f(0.0); let seed = v.p.x * 61.7; let big = 0.75 + 0.75 * clamp(v.p.y, 0.0, 1.4);
  if (v.kind < 0.5) {
    let y = v.uv.y * 1.12 - 0.06; let still = v.p.z; let up = t * mix(2.5, 0.9, still); var p = vec2f(v.uv.x * 1.05, y);
    let c1 = curl(vec2f(p.x * 1.7 * big + seed, p.y * 1.5 * big - up * 0.72)); let c2 = curl(vec2f(p.x * 3.9 * big - seed, p.y * 3.2 * big - up * 1.35)); let loose = smoothstep(0.02, 0.85, y) * mix(1.0, 0.28, still);
    p += (c1 * 0.24 + c2 * 0.085) * loose; p.x += (vn(vec2f(seed, t * 1.3)) - 0.5) * 0.35 * y * mix(1.0, 0.3, still);
    let wide = 0.70 * pow(max(1.0 - p.y, 0.0), 0.72) * smoothstep(-0.12, 0.06, p.y); let d = abs(p.x) / max(wide, 0.001);
    let eat = vn(vec2f(p.x * 3.4 * big + seed, p.y * 2.3 * big - up)) * 0.62 + vn(vec2f(p.x * 8.1 * big - seed, p.y * 5.4 * big - up * 1.9)) * 0.38;      // what tears it open, more the higher it goes
    let body = 1.0 - smoothstep(0.30, 1.0, d + (eat - 0.36) * mix(0.55, 1.75, y) * mix(1.0, 0.45, still)); if (body <= 0.004) { discard; }
    let hot = clamp(body * (1.02 - 0.72 * y) * (0.34 + 0.95 * eat), 0.0, 1.0); var col = heat(hot) * body * mix(0.92, 0.62, clamp(v.p.y - 0.3, 0.0, 1.0));      // a big fire is no brighter on the picture than a small one: the lens is closed down for it col += vec3f(0.05, 0.10, 0.34) * smoothstep(0.20, 0.0, y) * body * 0.6;      // blue where it leaves the wood
    o = vec4f(col * v.p.w, body * 0.30 * v.p.w);
  } else if (v.kind < 1.5) {
    let e = vec2f(v.uv.x, v.uv.y * 2.0 - 1.0); let r = length(e); if (r >= 1.0) { discard; } let q = e * 1.5 + seed; let c = curl(q * 0.9 + vec2f(0.0, -t * 0.35)) * 0.45; let n = vn(q * 1.3 + c - vec2f(0.0, t * 0.22)) * 0.62 + vn(q * 3.1 + c * 1.6 - vec2f(0.0, t * 0.4)) * 0.38;
    let dens = smoothstep(0.30, 0.86, n + (1.0 - r) * 0.55 - 0.12) * (1.0 - r * r) * v.p.w; let lit = mix(g.ground.rgb, g.sky.rgb, 0.7) * 0.42 + g.sunCol.rgb * 0.10 + vec3f(1.0, 0.36, 0.09) * 0.55 * pow(max(1.0 - v.p.y * 1.7, 0.0), 2.0); let breath = (g.sky.rgb * 0.75 + g.ground.rgb * 0.35 + vec3f(0.16, 0.17, 0.18)); var bright = mix(lit, breath, step(0.5, v.p.z)); if (v.p.z > 1.5) { bright = (g.sky.rgb * 0.5 + g.sunCol.rgb * 0.35 + 0.05) * vec3f(1.0, 0.76, 0.48); } o = vec4f(bright * dens, dens);      // lit from below while it is young; steam (p.z) is as bright as what is round it
  } else if (v.kind < 2.5) {
    let tail = v.uv.y; let core = 1.0 - v.uv.x * v.uv.x; let k = core * pow(tail, 1.6) * v.p.w; o = vec4f(heat(0.35 + 0.65 * v.p.w * tail) * k * 1.5, k * 0.2);
  } else {
    let e = vec2f(v.uv.x, v.uv.y * 2.0 - 1.0); let r = length(e); if (r >= 1.0) { discard; } let q = e * 4.2 + seed; let i = floor(q); var a = 9.0; var id = 0.0; for (var y = -1; y < 2; y++) { for (var x = -1; x < 2; x++) { let c = i + vec2f(f32(x), f32(y)); let h = fract(sin(vec2f(dot(c, vec2f(127.1, 311.7)), dot(c, vec2f(269.5, 183.3)))) * 43758.5453); let d = length(c + 0.2 + 0.6 * h - q); if (d < a) { a = d; id = h.x; } } }
    let breath = 0.5 + 0.5 * sin(t * (0.55 + 0.5 * id) + id * 40.0); let draught = vn(q * 0.45 + vec2f(t * 0.5, -t * 0.3)); let glow = smoothstep(0.62, 0.10, a) * (0.22 + 0.55 * breath * draught + 0.45 * draught * draught); let k = glow * smoothstep(1.0, 0.55, r) * v.p.w;      // each coal in its own time, and a breath of air that goes across them all
    o = vec4f(heat(0.12 + glow * 0.62) * k * 1.35, smoothstep(1.0, 0.7, r) * 0.35 * v.p.w);
  }
  ${soft ? 'let gap = textureLoad(sceneT, vec2i(v.pos.xy), 0).a - distance(v.wpos, g.camPos.xyz); if (gap < -0.02) { discard; } if (v.kind < 1.5) { o *= clamp(gap * 5.0 + 0.1, 0.0, 1.0); }' : ''}
  let mist = exp(-pow(distance(v.wpos, g.camPos.xyz) * g.fog.a, 2.0)); return o * mist;
}`;
export function createFlames({ device, GSTRUCT, HDR, SAMPLES, bglG, bglS, see, buffer }) {
  const inst = new Float32Array(CAP * STRIDE), sparks = [], F = { list: [], n: 0, heat: new Float32Array(28) }; let buf = null, pSoft = null, pPlain = null, empty = null, last = 0, seedN = 1;
  const blend = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } }, V = { arrayStride: STRIDE * 4, stepMode: 'instance', attributes: [0, 1, 2].map(k => ({ shaderLocation: k, offset: k * 16, format: 'float32x4' })) };
  const make = (soft) => { const m = device.createShaderModule({ code: WGSL(GSTRUCT, soft) }); F.modules = [...(F.modules || []), m]; const g1 = soft ? see : device.createBindGroupLayout({ entries: [] }); if (!soft) empty = device.createBindGroup({ layout: g1, entries: [] });
    return device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [bglG, g1, bglS] }), vertex: { module: m, entryPoint: 'vs', buffers: [V] }, fragment: { module: m, entryPoint: 'fs', targets: [{ format: HDR, blend, writeMask: 7 }] }, primitive: { topology: 'triangle-strip' }, ...(soft ? {} : { depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'less' }, multisample: { count: SAMPLES } }) }); };
  const R = Math.random;
  // Rain and fire (docs/adr/0041). A fire that burns under the open sky is worn down by rain: it shrinks, smokes, steams, and after a long rain goes out; when the rain stops it catches again from its coals.
  // Snow does the same, slowly. A fire under a roof, behind paper or in a room knows nothing of the weather. EXPOSED: how fast each kind soaks (a house on fire takes a long rain)
  const EXPOSED = { camp: 1, torch: 0.8, brazier: 0.8, blaze: 0.32 }, REACH = { camp: 2.7, blaze: 4.4, brazier: 2.0, torch: 1.15, kiln: 1.9, hearth: 1.6, steam: 2.4 }, soaks = new Map(), wx = { rain: 0, snow: 0, out: true, dt: 0 }, meltOut = new Float32Array(16); let swept = 0;
  const keyOf = (f) => Math.round(f.x * 2) + ':' + Math.round(f.z * 2);
  F.weather = (dt, rain, snow, indoor) => { wx.dt = Math.min(0.1, Math.max(0, dt)); wx.rain = rain || 0; wx.snow = snow || 0; wx.out = !indoor; };
  const soakAll = (L, time) => {
    for (const f of L) { f.soak = 0; f.steam = 0; f.warm = wx.out ? 1 : 0; if (!wx.out || f.moves || f.roof) { f.warm = 0; continue; } const rate = EXPOSED[f.kind], k = keyOf(f); let st = soaks.get(k); if (!st) soaks.set(k, st = { v: 0, warm: f.d > 24 ? 1 : 0, cold: 0, seen: time });      // seen first from far off, it has been burning a while: its ring is already thawed
      st.seen = time; st.warm = Math.min(1, st.warm + wx.dt * 0.22); f.warm = st.warm; if (!rate) continue;
      const fall = wx.rain + wx.snow * 0.25; st.v = Math.max(0, Math.min(1, st.v + wx.dt * (fall > 0.04 ? fall * 0.024 * rate : -0.02))); st.cold = st.v >= 1 ? st.cold + wx.dt : 0; f.soak = st.v; f.cold = st.cold / 25;
      f.steam = st.v > 0.015 && fall > 0.03 ? Math.min(1, wx.rain * 1.8 + wx.snow * 0.6) * (0.30 + 0.70 * Math.sin(Math.PI * Math.min(1, st.v))) * Math.max(0, 1 - st.cold / 25) : 0; }
    if (time - swept > 20 || time < swept) { swept = time; for (const [k, st] of soaks) if (time - st.seen > 90 || time < st.seen) soaks.delete(k); }
  };
  // how soaked the fire nearest this spot is (its lamp dims with it)
  F.soakAt = (x, z) => { let best = 2.6, v = 0; for (const f of F.list) { const d = (f.x - x) * (f.x - x) + (f.z - z) * (f.z - z); if (d < best) { best = d; v = f.soak || 0; } } return v; };
  // where the ground is warm: [x, z, how far, how strong] for the four nearest fires out of doors. Snow does not lie there, and what it leaves is wet (gfx.js, meltAt)
  F.melt = () => { meltOut.fill(0); if (!wx.out) return meltOut; let n = 0; for (const f of F.list) { const r = REACH[f.kind]; if (!r || n >= 4 || f.cold) continue; /* cold: the white breath of a waterfall is no warmth */ const s = (f.warm ?? 1) * (1 - 0.8 * (f.soak || 0)) * Math.max(0, Math.min(1, (66 - f.d) / 8)) * (f.kind === 'steam' ? 0.85 : 1); if (s <= 0.02) continue;
    meltOut.set([f.x, f.z, f.kind === 'steam' ? (f.r || 0.8) + 1.7 : r * Math.max(0.7, Math.min(1.8, Math.sqrt(f.s))), s], n * 4); n++; } return meltOut; };
  // which fires burn this frame: whatever is drawn may bring some with it (mesh.fires), carried by its own matrix
  F.gather = (draws, held, eye, extra) => {
    const L = F.list; L.length = 0; const take = (fires, m) => { for (const f of fires) { const x = m[0] * f.x + m[4] * f.y + m[8] * f.z + m[12], y = m[1] * f.x + m[5] * f.y + m[9] * f.z + m[13], z = m[2] * f.x + m[6] * f.y + m[10] * f.z + m[14], d = Math.hypot(x - eye[0], y - eye[1], z - eye[2]); if (d < 70) L.push({ x, y, z, s: f.s * Math.hypot(m[4], m[5], m[6]), kind: f.kind, d, seed: f.seed ?? ((Math.abs(m[12] * 0.37 + m[14] * 0.73 + f.x * 3.1 + f.z * 1.7)) % 1) }); } };
    for (const d of draws) { if (d.mesh.fires && d.count > 0) take(d.mesh.fires, d.obj.data); if (d.boned) for (const h of d.boned.shown) if (h.it.mesh.fires) take(h.it.mesh.fires, h.o.data); } if (extra) for (const f of extra) { f._mv = f._x !== undefined && Math.abs(f._x - f.x) + Math.abs(f._z - f.z) > 0.02 ? 40 : Math.max(0, (f._mv || 0) - 1); f._x = f.x; f._z = f.z; L.push({ ...f, moves: f._mv > 0, d: Math.hypot(f.x - eye[0], f.y - eye[1], f.z - eye[2]), seed: f.seed ?? 0.3 }); }      // moves: a fire that is carried is not kept track of
    L.sort((a, b) => a.d - b.d); if (L.length > 14) L.length = 14; soakAll(L, last); return L;
  };
  // sparks fly, are blown about, cool, fall, and bounce off whatever they come down on
  F.step = (time, ground, wind) => {
    const dt = Math.min(0.05, Math.max(0, time - last)); last = time; for (const f of F.list) { const k = KIND[f.kind] || KIND.camp; if (!k.spark || f.d > 26) continue; let n = k.spark * dt * Math.min(1.6, f.s) * (0.4 + 1.4 * n1(time * 0.9 + f.seed * 50)) * (1 - (f.soak || 0)) ** 2; while (n > 0 && sparks.length < SPARKS) { if (R() < n) { const a = R() * 6.283, r = 0.16 * f.s * R(), pop = R() < 0.18 ? 1.7 : 1; sparks.push({ x: f.x + Math.cos(a) * r, y: f.y + 0.12 * f.s, z: f.z + Math.sin(a) * r, vx: Math.cos(a) * (0.25 + R() * 0.7) * pop, vy: (1.1 + R() * 1.7) * pop, vz: Math.sin(a) * (0.25 + R() * 0.7) * pop, t: 0, life: 0.9 + R() * 1.5, r: 0.006 + R() * 0.006, w: R() * 40 }); } n -= 1; } }
    for (const s of sparks) { s.t += dt; const u = s.t / s.life, k = Math.exp(-dt * 1.1); s.vx = s.vx * k + (Math.sin(time * 5 + s.w) * 1.5 + wind * 0.5) * dt; s.vz = s.vz * k + Math.cos(time * 4.3 + s.w * 1.7) * 1.5 * dt; s.vy = s.vy * k + (u < 0.3 ? 0.9 : -4.6) * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.vy < 0) { const y = ground(s.x, s.z) + 0.012; if (s.y < y) { s.y = y; s.vy *= -0.42; s.vx *= 0.62; s.vz *= 0.62; s.t += 0.10; if (s.vy < 0.25) { s.vy = 0; s.vx *= 0.3; s.vz *= 0.3; } } } }
    for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].t >= sparks[i].life) sparks.splice(i, 1);
  };
  // everything as patches, the furthest first
  F.build = (time, level, indoor, wind) => {
    const out = []; for (const f of F.list) { const k = KIND[f.kind] || KIND.camp, near = Math.max(0, Math.min(1, (70 - f.d) / 14)), wet = f.soak || 0; if (k.coals && f.d < 40) out.push([f.d + 0.4, f.x, f.y + 0.02, f.z, 0.30 * f.s, 0, 0, 0, 3, f.seed, 0, 0, k.coals * near * (1 - 0.78 * wet)]); if (k.flame && wet < 0.97) out.push([f.d, f.x, f.y, f.z, f.s * k.flame * (1 - 0.55 * wet), f.kind === 'torch' ? wind * 0.05 : wind * 0.12, 0, 0, 0, f.seed, f.s, f.kind === 'candle' ? 1 : 0, near * (0.86 + 0.14 * flicker(time, f.seed * 9)) * (1 - wet) ** 1.3]);
      if (f.steam > 0.02 && f.d < 40) { const n = level > 1 ? 6 : 4, w = 0.24 * f.s + 0.12; for (let i = 0; i < n; i++) { const a = (time * (0.21 + 0.05 * f.seed) + i / n + f.seed) % 1, th = i * 2.4 + f.seed * 9, q = w * Math.sqrt((i + 0.5) / n); out.push([f.d + 0.15 - a * 0.1, f.x + Math.cos(th) * q + wind * a * 0.9, f.y + 0.10 * f.s + (1.3 + 0.9 * f.s) * a, f.z + Math.sin(th) * q, (0.22 + 0.50 * a) * (0.5 + 0.4 * f.s), 0, 0, 0, 1, (i * 0.37 + f.seed) % 1, a, 1, f.steam * near * Math.min(1, a * 5) * Math.pow(1 - a, 1.1) * 0.55]); } }      // steam: the rain that reaches the embers
      if (k.white && f.d < 46) { const n = level > 1 ? 9 : 6, w = f.r || 0.8, H = f.h || 1.5; for (let i = 0; i < n; i++) { const a = (time * (0.075 + 0.02 * f.seed) + i / n + f.seed) % 1, th = i * 2.4 + f.seed * 9, q = w * Math.sqrt((i + 0.5) / n); out.push([f.d + 0.2 - a * 0.1, f.x + Math.cos(th) * q + Math.sin(time * 0.5 + i) * 0.12 + wind * a * 0.6, f.y + 0.12 + H * a, f.z + Math.sin(th) * q * 0.7, (0.30 + 0.55 * a) * (0.45 + w * 0.62), 0, 0, 0, 1, (i * 0.37 + f.seed) % 1, a, 1, f.s * near * Math.min(1, a * 4) * Math.pow(1 - a, 0.9) * 0.62]); } }
      else if (k.smoke && f.d < 34) { const n = level > 1 ? 9 : 6, H = indoor ? 1.7 : 3.6 * f.s + 0.8; for (let i = 0; i < n; i++) { const a = (time * (0.13 + 0.03 * f.seed) + i / n + f.seed) % 1, sway = Math.sin(time * 0.7 + i * 2.1 + f.seed * 9) * 0.16 * a; out.push([f.d + 0.2 - a * 0.1, f.x + sway + wind * a * a * 1.7, f.y + f.s * 0.85 + H * Math.pow(a, 0.85), f.z + Math.cos(time * 0.6 + i * 1.3) * 0.12 * a, (0.16 + 0.62 * a) * (0.5 + 0.5 * f.s), 0, 0, 0, 1, (i * 0.37 + f.seed) % 1, a, 0, k.smoke * near * Math.min(1, a * 6) * Math.pow(1 - a, 1.25) * (indoor ? 0.6 : 0.75) * (1 + 1.5 * (f.soak || 0)) * (f.kind === 'blaze' ? 1 : 1 - 0.75 * Math.min(1, (f.cold || 0)))]); } } }
    for (const s of sparks) { const u = s.t / s.life, d = 0; out.push([d, s.x, s.y, s.z, s.r, s.vx * 0.045, s.vy * 0.045, s.vz * 0.045, 2, 0, 0, 0, (1 - u) * (1 - u * 0.3) * (0.7 + 0.3 * Math.sin(time * 40 + s.w))]); }
    for (const c of F.puffs) out.push([c.d ?? 5, c.x, c.y, c.z, c.r, 0, 0, 0, 1, c.seed, 1, c.sand ? 2 : 1, c.a]);      // (snow thrown up by an avalanche: js/mountain.js)
    out.sort((a, b) => b[0] - a[0]); const n = F.n = Math.min(CAP, out.length); for (let i = 0; i < n; i++) inst.set(out[out.length - n + i].slice(1), i * STRIDE); if (!n) return; if (!buf) buf = buffer(CAP * STRIDE * 4, GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST); device.queue.writeBuffer(buf, 0, inst, 0, n * STRIDE);
  };
  F.draw = (pass, gBind, sBind, scene) => { if (!F.n) return; if (scene) { pass.setPipeline(pSoft || (pSoft = make(true))); pass.setBindGroup(1, scene); } else { pass.setPipeline(pPlain || (pPlain = make(false))); pass.setBindGroup(1, empty); } pass.setBindGroup(0, gBind); pass.setBindGroup(2, sBind); pass.setVertexBuffer(0, buf); pass.draw(4, F.n); };
  // where hot air stands on the screen: [across, up, how tall, how far] for the six nearest, and how strong
  F.haze = (vp, fov, aspect) => { const H = F.heat; H.fill(0); let n = 0; for (const f of F.list) { if (n >= 6 || f.d > 30) break; const k = KIND[f.kind] || KIND.camp, y = f.y + f.s * 0.35, w = vp[3] * f.x + vp[7] * y + vp[11] * f.z + vp[15]; if (w < 0.4) continue; const x = (vp[0] * f.x + vp[4] * y + vp[8] * f.z + vp[12]) / w * 0.5 + 0.5, v = 0.5 - (vp[1] * f.x + vp[5] * y + vp[9] * f.z + vp[13]) / w * 0.5; if (x < -0.3 || x > 1.3 || v < -0.3 || v > 1.6) continue; H.set([x, v, f.s * 2.4 * k.haze * (1 - (f.soak || 0)) / (2 * Math.tan(fov / 2) * w), f.d], 4 + n * 4); n++; } H[0] = n; H[1] = aspect; return H; };
  F.puffs = []; F.sparks = sparks; F.soaks = soaks; return F;
}
