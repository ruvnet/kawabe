// Small things in the air, moved by a compute shader and drawn as soft quads (docs/adr/0009): petals and leaves that fall, lie, and drift off on the river; mist and
// spray at the falls and at the stones; motes by day and fireflies by night; drops and dust thrown up on request (`emits`).
// Each particle's number says what it is, so that nothing needs sorting out: the shares are below.
export const SHARES = [0.34, 0.22, 0.26, 0.18];                    // petals, falls and spray, motes, drops
export const PARTSTRUCT = /* wgsl */`
struct P { at: vec4f, v: vec4f };                                   // where, and life left (0..1); how fast, and its own number
struct U { a: vec4f, b: vec4f, c: vec4f, fall: vec4f, fall2: vec4f, pet: vec4f, emit: array<vec4f, 24>, tree: array<vec4f, 48> };   // a: time, step, count, trees   b: where the camera looks, wind   c: night, how many petals, how many fireflies, emits   pet: the petals' colour, how many settle`;
export const PARTSIM = /* wgsl */`${PARTSTRUCT}
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read_write> p: array<P>;
@group(0) @binding(2) var flowTex: texture_2d<f32>;
@group(0) @binding(3) var hTex: texture_2d<f32>;
@group(0) @binding(4) var linSmp: sampler;
fn rnd(i: u32, k: f32) -> f32 { return fract(sin(f32(i) * 12.9898 + k * 78.233 + u.a.x * 3.17) * 43758.5453); }
fn sheet(i: u32, k: f32) -> f32 { return fract(sin(f32(i) * 7.13 + k * 41.7) * 9371.33); }      // a number that stays with the particle
fn ground(q: vec2f) -> f32 { let c = clamp((q + 30.0) / 0.75, vec2f(0.0), vec2f(239.0)); let i = vec2i(c); let f = c - floor(c); return mix(mix(textureLoad(hTex, i, 0).r, textureLoad(hTex, i + vec2i(1, 0), 0).r, f.x), mix(textureLoad(hTex, i + vec2i(0, 1), 0).r, textureLoad(hTex, i + vec2i(1, 1), 0).r, f.x), f.y); }
fn flowAt(q: vec2f) -> vec4f { let s = textureSampleLevel(flowTex, linSmp, (q + 30.0) / 180.0, 0.0); return vec4f((s.rg * 255.0 - 128.0) / 127.0 * 2.5, s.b * 3.0, s.a); }
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x; let n = u32(u.a.z); if (i >= n) { return; } var q = p[i]; let dt = u.a.y; let f = f32(i) / f32(n); let t = u.a.x; let WY = -0.38;
  if (f < ${SHARES[0]}) {                                                                                   // petals
    if (q.at.w <= 0.0) {
      if (rnd(i, 1.0) > dt * 0.9 || sheet(i, 2.0) > u.c.y || u.a.w < 0.5) { p[i].at.w = 0.0; return; }
      let k = u.tree[u32(rnd(i, 3.0) * u.a.w) % 48u]; let a = rnd(i, 4.0) * 6.283; let r = sqrt(rnd(i, 5.0)) * 2.6 * k.w; q.at = vec4f(k.x + cos(a) * r, k.y - rnd(i, 6.0) * 1.4, k.z + sin(a) * r, 1.0); q.v = vec4f(0.0, -0.4, 0.0, sheet(i, 7.0));
    } else {
      let s = q.v.w * 50.0; let g = ground(q.at.xz); let fl = flowAt(q.at.xz); let wet = fl.z > 0.03 && g < WY; let rest = select(g, WY, wet) + 0.035;
      if (q.at.y > rest + 0.01) { let sw = vec2f(sin(t * (1.6 + q.v.w) + s), cos(t * (1.3 + q.v.w) + s * 1.7)); let want = vec3f(u.b.w * 0.9 + sw.x * 0.75, -0.75 - 0.3 * sin(t * 3.1 + s), u.b.w * 0.35 + sw.y * 0.75); let vv = mix(q.v.xyz, want, min(dt * 2.6, 1.0)); q.v = vec4f(vv, q.v.w); q.at += vec4f(vv * dt, -dt * 0.02); q.at.y = max(q.at.y, rest); }
      else if (wet) { q.at.x += fl.x * dt * 0.9; q.at.z += fl.y * dt * 0.9; q.at.y = WY + 0.03; q.v = vec4f(fl.x, 0.0, fl.y, q.v.w); q.at.w -= dt * 0.05; }
      else { q.v = vec4f(0.0, 0.0, 0.0, q.v.w); q.at.w -= dt * 0.16; }
    }
  } else if (f < ${(SHARES[0] + SHARES[1]).toFixed(2)}) {                                                   // the falls: heavy spray thrown up, light mist that hangs; and a little at the stones
    let mist = sheet(i, 1.0) < 0.45;
    if (q.at.w <= 0.0) {
      if (u.fall.w < 0.5 || rnd(i, 1.0) > dt * select(5.0, 1.1, mist)) { return; }
      let a = rnd(i, 2.0) * 6.283; let r = sqrt(rnd(i, 3.0)) * u.fall2.x; let half = vec3f(cos(a) * r * 0.7, 0.0, sin(a) * r); q.at = vec4f(u.fall.xyz + half + vec3f(0.0, 0.1, 0.0), 1.0); q.v = vec4f(select(vec3f((rnd(i, 4.0) - 0.5) * 2.2 - u.fall2.y * 0.9, 1.6 + rnd(i, 5.0) * 2.2, (rnd(i, 6.0) - 0.5) * 2.4), vec3f(-u.fall2.y * 0.35 + (rnd(i, 4.0) - 0.5) * 0.4, 0.55 + rnd(i, 5.0) * 0.6, (rnd(i, 6.0) - 0.5) * 0.4), mist), sheet(i, 7.0));
    } else if (mist) { q.v = vec4f(mix(q.v.xyz, vec3f(u.b.w * 0.5 - u.fall2.y * 0.2, 0.12, u.b.w * 0.2), dt * 0.7), q.v.w); q.at += vec4f(q.v.xyz * dt, -dt * 0.26); }
    else { q.v.y -= 9.0 * dt; q.at += vec4f(q.v.xyz * dt, -dt * 0.9); if (q.at.y < WY) { q.at.w = 0.0; } }
  } else if (f < ${(SHARES[0] + SHARES[1] + SHARES[2]).toFixed(2)}) {                                        // motes in the sun, fireflies in the dark
    if (q.at.w <= 0.0) {
      if (rnd(i, 1.0) > dt * 1.2 || sheet(i, 2.0) > mix(0.8, u.c.z, u.c.x)) { return; }
      let a = rnd(i, 2.0) * 6.283; let r = sqrt(rnd(i, 3.0)) * 16.0; let x = u.b.x + cos(a) * r; let z = u.b.z + sin(a) * r; q.at = vec4f(x, max(ground(vec2f(x, z)), WY) + 0.25 + rnd(i, 4.0) * mix(3.2, 1.5, u.c.x), z, 1.0); q.v = vec4f(0.0, 0.0, 0.0, sheet(i, 7.0));
    } else { let s = q.v.w * 60.0; let w = vec3f(sin(t * 0.7 + s) * 0.35 + u.b.w * 0.15, sin(t * 0.5 + s * 1.3) * 0.16, cos(t * 0.6 + s * 0.7) * 0.35); q.v = vec4f(mix(q.v.xyz, w, dt), q.v.w); q.at += vec4f(q.v.xyz * dt, -dt * 0.13); }
  } else {                                                                                                  // drops and dust
    if (q.at.w > 0.0) { let dust = u.emit[u32(q.v.w) * 3u + 1u].w > 0.5; q.v.y -= select(9.0, 0.6, dust) * dt; if (dust) { let k = 1.0 - min(dt * 2.2, 0.9); q.v.x *= k; q.v.y *= k; q.v.z *= k; } q.at += vec4f(q.v.xyz * dt, -dt * select(1.25, 1.1, dust)); let g = max(ground(q.at.xz), WY); if (!dust && q.at.y < g) { q.at.w = 0.0; } }
    let first = u32(${(SHARES[0] + SHARES[1] + SHARES[2]).toFixed(2)} * f32(n)) + 1u; let mine = i - min(first, i); let m = u32(u.c.w);
    for (var k = 0u; k < m; k++) { let e = u.emit[k * 3u]; let h = u.emit[k * 3u + 1u]; let s = u32(u.emit[k * 3u + 2u].w); if (mine < s || mine >= s + u32(e.w)) { continue; }
      let a = rnd(i, 2.0) * 6.283; let up = rnd(i, 3.0); q.at = vec4f(e.xyz + vec3f(cos(a), 0.0, sin(a)) * 0.12, 0.75 + 0.25 * rnd(i, 5.0)); q.v = vec4f(vec3f(cos(a) * (0.3 + 0.7 * rnd(i, 4.0)), 0.6 + up * 0.9, sin(a) * (0.3 + 0.7 * rnd(i, 4.0))) * h.x, f32(k)); }
  }
  p[i] = q;
}`;
export const PARTDRAW = (GSTRUCT, SKYLOOK) => GSTRUCT + PARTSTRUCT + /* wgsl */`
@group(0) @binding(0) var<uniform> g: G;
@group(1) @binding(0) var<uniform> u: U;
@group(1) @binding(1) var<storage, read> p: array<P>;
@group(1) @binding(2) var sceneT: texture_2d<f32>;
struct V { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) col: vec4f, @location(2) w: vec4f, @location(3) @interpolate(flat) kind: i32 };
fn sheet(i: u32, k: f32) -> f32 { return fract(sin(f32(i) * 7.13 + k * 41.7) * 9371.33); }
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) i: u32) -> V {
  var c = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, 1.0)); let q = p[i]; var v: V; let life = q.at.w; let f = f32(i) / u.a.z; v.pos = vec4f(0.0, 0.0, 2.0, 1.0); if (life <= 0.0) { return v; }
  let k = c[vi]; let to = normalize(g.camPos.xyz - q.at.xyz); var X = normalize(cross(vec3f(0.0, 1.0, 0.0), to)); var Y = cross(to, X); var size = 0.05; let lit = g.sunCol.rgb * 0.75 + g.sky.rgb * 0.75; let night = g.sunDir.w; v.kind = 0; var soft = 0.10;
  if (f < ${SHARES[0]}) {                                                            // a petal: a small leaf that turns over as it falls, and lies flat
    let s = q.v.w * 50.0; let still = length(q.v.xyz) < 0.05 || abs(q.v.y) < 0.001; let a = g.misc.x * (2.0 + q.v.w * 2.0) + s; var up = normalize(vec3f(sin(a), 0.6 + 0.4 * cos(a * 0.7), cos(a * 0.8))); if (still) { up = vec3f(0.0, 1.0, 0.0); } let h = select(a * 0.5, s, still); X = normalize(cross(up, vec3f(cos(h), 0.1, sin(h)))); Y = cross(up, X); size = 0.075 + 0.03 * sheet(i, 9.0);
    v.kind = 1; v.col = vec4f(u.pet.rgb * (0.85 + 0.3 * sheet(i, 8.0)) * (g.sky.rgb * 0.75 + g.sunCol.rgb * (0.35 + 0.5 * abs(up.y))), min(life * 5.0, 1.0)); soft = 0.0;
  } else if (f < ${(SHARES[0] + SHARES[1]).toFixed(2)}) {
    if (sheet(i, 1.0) < 0.45) { size = mix(1.5, 0.45, life); v.col = vec4f(lit * 0.86, 0.075 * sin(life * 3.1416)); soft = 0.7; } else { size = 0.028 + 0.02 * sheet(i, 3.0); X = normalize(q.v.xyz + vec3f(0.001)); Y = normalize(cross(to, X)); X *= 1.0 + length(q.v.xyz) * 0.35; v.col = vec4f(lit * 1.05, 0.55 * min(life * 3.0, 1.0)); }
  } else if (f < ${(SHARES[0] + SHARES[1] + SHARES[2]).toFixed(2)}) {
    let blink = pow(max(sin(g.misc.x * (1.1 + q.v.w) + q.v.w * 60.0), 0.0), 3.0); let e = sin(life * 3.1416); size = mix(0.016, 0.085, night); v.col = vec4f(mix(g.sunCol.rgb * 1.1, vec3f(1.5, 2.1, 0.55) * 1.5, night), mix(0.40 * e, blink * e, night)); v.kind = 2;
  } else { let k3 = u32(q.v.w) * 3u; let dust = u.emit[k3 + 1u].w > 0.5; let col = u.emit[k3 + 2u].rgb; if (dust) { size = mix(0.55, 0.14, life); v.col = vec4f(col * lit, 0.20 * life); soft = 0.4; } else { size = 0.035 * u.emit[k3 + 1u].y; X = normalize(q.v.xyz + vec3f(0.001)); Y = normalize(cross(to, X)); X *= 1.0 + length(q.v.xyz) * 0.25; v.col = vec4f(col * lit, 0.8 * min(life * 3.0, 1.0)); } }
  let w = q.at.xyz + (X * k.x + Y * k.y) * size; v.pos = g.viewProj * vec4f(w, 1.0); v.uv = k; v.w = vec4f(w, soft); return v;
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  let own = distance(v.w.xyz, g.camPos.xyz); let gap = textureLoad(sceneT, vec2i(v.pos.xy), 0).a - own; if (gap < -0.02) { discard; } let r = length(v.uv); var a = v.col.a; var c = v.col.rgb;
  if (v.kind == 1) { let d = length(vec2f(v.uv.x * 1.5, v.uv.y)) + max(0.0, v.uv.y) * abs(v.uv.x) * 0.4; let notch = length(v.uv - vec2f(0.0, 1.02)) - 0.16; if (d > 0.98 || notch < 0.0) { discard; } c *= 0.82 + 0.30 * smoothstep(-0.9, 0.8, v.uv.y); }      // drawn from its distance to the edge, notch and all
  else if (v.kind == 2) { a *= exp(-r * r * 5.0) + 0.25 * exp(-r * r * 1.6) * (1.0 - r); } else { a *= smoothstep(1.0, 0.15, r); }
  if (v.w.w > 0.0) { a *= clamp(gap / v.w.w, 0.0, 1.0); }
  c = c * 1.12 / (1.0 + c * 0.30); return vec4f(c, clamp(a, 0.0, 1.0));
}`;
