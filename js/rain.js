// Rain and snow: streaks and flakes with no memory. Each works out where it is from its own number and the clock, inside a box that goes with the eye; what leaves the box on one side
// comes in on the other, so the fall stands still in the world while the camera moves. Drawn after everything solid. (docs/adr/0019)
export const FALL_MAX = [700, 1500, 2800, 4200];                      // by quality
// deep: the solid scene's distances can be read (High and Ultra); otherwise the depth buffer does it
export const FALLING = (GSTRUCT, deep) => GSTRUCT + /* wgsl */`
@group(0) @binding(0) var<uniform> g: G;
${deep ? '@group(1) @binding(0) var sceneT: texture_2d<f32>;' : ''}
struct V { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) col: vec4f, @location(2) w: vec3f, @location(3) @interpolate(flat) flake: f32 };
fn rnd(i: u32, k: f32) -> f32 { return fract(sin(f32(i) * 12.9898 + k * 78.233) * 43758.5453); }
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) i: u32) -> V {
  var c = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, 1.0)); let k = c[vi]; let S = g.at.w; let H = S * 0.66; var v: V;
  let h = vec3f(rnd(i, 1.0), rnd(i, 2.0), rnd(i, 3.0)); let own = rnd(i, 4.0); let snowy = own * (g.wx.x + g.wx.z) < g.wx.z; let wind = g.drift.z;
  let vel = select(vec3f(wind * 2.3, -19.0 - own * 4.0, wind * 1.1), vec3f(wind * 1.7, -1.5 - own * 0.9, wind * 0.8), snowy); let blown = g.drift.x * vec2f(vel.x, vel.z) / max(wind, 0.01);
  var p = vec3f(h.x * S + blown.x, h.y * H + vel.y * g.drift.y, h.z * S + blown.y); let foot = vec3f(g.at.x - S * 0.5, g.at.y - 4.0, g.at.z - S * 0.5); p = foot + fract((p - foot) / vec3f(S, H, S)) * vec3f(S, H, S);
  if (snowy) { let s = own * 60.0; p += vec3f(sin(g.misc.x * 1.3 + s), 0.0, cos(g.misc.x * 1.1 + s * 1.7)) * 0.22; }
  let toEye = g.camPos.xyz - p; let away = length(toEye); let to = toEye / away; let px = g.atm.x * away; var X: vec3f; var Y: vec3f;
  let edge = 1.0 - smoothstep(0.38, 0.5, max(abs(p.x - g.at.x), abs(p.z - g.at.z)) / S); var a = edge * smoothstep(3.0, 7.5, away);
  if (snowy) { let r = max(0.034 + 0.040 * h.x, px * 1.2); let d = normalize(vel + vec3f(0.001)); X = normalize(cross(d, to)) * r; Y = normalize(cross(to, X)) * r * (1.0 + max(wind - 1.0, 0.0) * 1.6); a *= 0.95; }      // in a gale they are drawn out along the wind
  else { let d = normalize(vel); X = normalize(cross(d, to)) * max(0.007, px * 0.75); Y = d * (0.26 + 0.30 * own); a *= 0.46; }
  let lv = clamp(1.0 - distance(p, g.lamp.xyz) / max(g.lamp.w, 0.01), 0.0, 1.0); var col = g.sky.rgb * select(1.25, 1.45, snowy) + g.sunCol.rgb * select(0.45, 1.0, snowy) + g.lampCol.rgb * lv * lv * 0.8;
  var warm = 0.0; var gone = 0.0;                                    // near a fire that burns out of doors what falls is lit by it, and right over it nothing is left to fall
  for (var j = 0; j < 4; j++) { let f = g.melt[j]; if (f.w <= 0.0) { continue; } let d = distance(p.xz, f.xy); let up = max(p.y - g.hero.y - 0.3, 0.0); let q = (d + up * 0.7) / (f.z * 2.4); warm += f.w * max(1.0 - q, 0.0); gone = max(gone, f.w * (1.0 - smoothstep(0.25, 0.6, d / f.z)) * (1.0 - smoothstep(2.0, 4.5, up))); }
  col += vec3f(1.55, 0.86, 0.36) * warm * warm * select(0.55, 1.25, snowy); a *= 1.0 - gone;
  let w = p + X * k.x + Y * k.y; v.pos = g.viewProj * vec4f(w, 1.0); v.uv = k; v.col = vec4f(col, a); v.w = w; v.flake = select(0.0, 1.0, snowy); return v;
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  ${deep ? 'if (textureLoad(sceneT, vec2i(v.pos.xy), 0).a < distance(v.w, g.camPos.xyz)) { discard; }' : ''}
  var a = v.col.a; if (v.flake > 0.5) { a *= smoothstep(1.0, 0.35, length(v.uv)); } else { a *= (1.0 - abs(v.uv.x)) * smoothstep(-1.0, 0.6, v.uv.y) * smoothstep(1.0, 0.8, v.uv.y); }
  let c = v.col.rgb * 1.12 / (1.0 + v.col.rgb * 0.30); return vec4f(c, clamp(a, 0.0, 1.0));
}`;
