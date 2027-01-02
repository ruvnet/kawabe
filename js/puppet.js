// The skeleton that moves the valley's people: 22 joints and closing hands, played from Higgsfield's motion library (cast/moves.js, made by tools/skeleton).
// Every body stands in one shared rest pose (arms level, legs straight), so a movement is the same numbers for a child, a monk or a stone guardian.
// What is done to a movement before it is seen, in order:
//   the gait     idle, walk and run are mixed so that the ground passes under the feet exactly as fast as the body moves: the feet do not slide
//   inertia      a new action starts from the pose the body is really in, and the difference dies away (inertialisation), so nothing is ever two poses at once
//   the arms     what is carried changes how the arms hang: a lantern is held out, a spear stands up, a cane is leaned on
//   the spine    looking, stooping, breathing, leaning into a turn: small turns added joint by joint
//   the feet     each foot finds the ground beneath it, and the hips sink as far as the lower foot needs (two-bone inverse kinematics)
//   the hands    a hand near the shaft of what the other holds takes hold of it; fingers close
// Its result is a turn and a place for each joint, which js/gfx.js bends the body with (centres of rotation, see SKEL there). (docs/adr/0013)
import { importAgain } from './again.js';
const SWIM = [[0.12, 0.97, 0.20, -0.04, 0.99, 0.12], [0.93, 0.10, 0.30, 0.55, -0.62, 0.52], [0.36, -0.52, 0.66, -0.34, 0.62, 0.70]];      // the stroke: upper arm and forearm, reaching, pulled, gathered in
/* The crawl, one arm through one turn: [when, upper arm x y z, forearm x y z], in the chest's own frame (x outwards, y towards the head, z ahead, which is down when he lies on the water):
   in ahead of him, catch, pull under the chest with a high elbow, push past the hip, out, and over the water with the elbow leading */
const CRAWL = [[0, 0.12, 0.97, 0.16, -0.02, 0.97, 0.22], [0.14, 0.26, 0.80, 0.50, 0.02, 0.45, 0.88], [0.30, 0.50, 0.18, 0.76, -0.34, -0.42, 0.84], [0.46, 0.34, -0.80, 0.34, 0.02, -0.96, 0.24], [0.56, 0.48, -0.66, -0.50, 0.12, -0.86, -0.10], [0.70, 0.84, 0.08, -0.54, 0.42, 0.10, 0.62], [0.85, 0.50, 0.84, -0.20, 0.06, 0.74, 0.58]];
const around = (K, u, o) => { let i = K.length - 1; while (i > 0 && K[i][0] > u) i--; const n = K.length, at = (k) => K[((k % n) + n) % n], b = at(i), c = at(i + 1), a = at(i - 1), d = at(i + 2), t0 = b[0], t1 = c[0] > t0 ? c[0] : c[0] + 1, t = (u - t0) / (t1 - t0), t2 = t * t, t3 = t2 * t; for (let k = 1; k < 7; k++) o[k - 1] = 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3); return o; }, ARM6 = new Float32Array(6);      // (a smooth line through the keys, round and round)
/* A climber's four holds: which limb, where it rests (in hip heights: out, up) and when in the turn it lets go. A hand and the other foot go together */
const HOLDS = [['R', 1, 0.40, 1.80, 0], ['L', 0, 0.30, 0.36, 0.06], ['L', 1, 0.40, 1.80, 0.5], ['R', 0, 0.30, 0.36, 0.56]];
export const REACH = 0.62, STAY = 0.66;      // how far a hold passes the body before it is let go, and the part of a turn it is held for (js/grip.js turns the wheel by these, so that a hand does not slide on the rock)
export const NB = 22, NX = 26, PAL = NX * 8;
const PA = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20, 9, 22, 13, 24];
const HIPS = 0, SP2 = 1, SP1 = 2, SP = 3, NECK = 4, HEAD = 5, L = { sh: 6, arm: 7, fore: 8, hand: 9, up: 14, leg: 15, foot: 16, toe: 17, fin: 22, x: 1 }, R = { sh: 10, arm: 11, fore: 12, hand: 13, up: 18, leg: 19, foot: 20, toe: 21, fin: 24, x: -1 };
export const TOOL = 1, LAN_R = 2, LAN_L = 4, BELL = 8;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (x) => x * x * (3 - 2 * x), step = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1));

// ---------------------------------------------------------------- the movements
let CL = null, loading = null;
const unzip = async (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); };
export const moves = () => CL;
export function loadMoves() {
  return loading || (loading = importAgain('../cast/moves.js').then(async ({ MOVES: m }) => {
    const raw = await unzip(m.data), dv = new DataView(raw.buffer), out = {};
    for (const [name, c] of Object.entries(m.clips)) {
      const n = c.n, hip = new Float32Array(n * 3), q = new Float32Array(n * NB * 4); let at = c.at;
      for (let t = 0; t <= NB; t++) for (let a = 0; a < 3; a++) { let v = 0; for (let f = 0; f < n; f++) { v = ((v + dv.getInt16(at, true) + 32768) & 65535) - 32768; at += 2; if (t === 0) hip[f * 3 + a] = v / m.hip; else q[(f * NB + t - 1) * 4 + a] = v / m.q; } }
      for (let i = 0; i < n * NB; i++) { const o = i * 4; q[o + 3] = Math.sqrt(Math.max(0, 1 - q[o] ** 2 - q[o + 1] ** 2 - q[o + 2] ** 2)); }
      out[name] = { name, n, fps: c.fps, loop: !!c.loop, gait: c.gait || 0, hip, q, secs: n / c.fps };
    }
    CL = out; return out;
  }));
}
// How the actions the game asks for are done. keys: where in the movement (frames) each part of the action (0..1) falls, so that a blow lands when the game counts it:
// the wind-up is at .18 and the stroke is through by .32 (js/foes.js, js/quest.js).    turn: the whole body is turned by so much (radians)     use: what is held is being used, not carried
const A = (clip, keys, o = {}) => ({ clip, keys, ...o });
export const ACTS = {
  swing1: A('cut1', [[0, 7], [0.18, 11], [0.32, 19], [1, 30]], { use: 1 }), swing2: A('cut2', [[0, 7], [0.18, 11], [0.32, 20], [1, 30]], { use: 1 }), swing3: A('cut3', [[0, 6], [0.18, 11], [0.32, 20], [1, 40]], { use: 1 }),
  rising: A('rising', [[0, 8], [0.18, 17], [0.32, 31], [1, 56]], { use: 1 }), slash: A('thrust', [[0, 4], [0.18, 9], [0.32, 17], [1, 30]], { use: 1 }),
  thrust: A('guard', null, { use: 1, lunge: [[0, 0], [0.1, -1], [0.22, 1], [0.5, 1], [1, 0]] }),
  reap1: A('reap', [[0, 8], [0.18, 15], [0.32, 26], [1, 36]], { use: 1 }), reap2: A('reap', [[0, 34], [0.18, 38], [0.32, 48], [1, 58]], { use: 1 }), reap3: A('reap', [[0, 58], [0.18, 64], [0.32, 77], [1, 92]], { use: 1 }),
  slam: A('slam', [[0, 22], [0.2, 38], [0.4, 48], [1, 55]], { use: 1 }), spin: A('spin', [[0, 4], [0.15, 9], [0.35, 26], [1, 52]], { use: 1 }), draw: A('shoot', [[0, 8], [0.6, 52], [0.7, 60], [1, 78]], { use: 1 }),
  // the open hand and the foot: the body is taken from the guard or from a kick, and the fist is sent out along a line of its own (`fist`: how far out, by parts of the action; side; how high)
  jab: A('guard', null, { use: 1, fist: { side: 'L', up: 0.10, k: [[0, 0], [0.14, -0.25], [0.30, 1], [0.44, 1], [1, 0]] } }), cross: A('guard', null, { use: 1, fist: { side: 'R', up: 0.12, k: [[0, 0], [0.18, -0.35], [0.33, 1], [0.48, 1], [1, 0]] } }),
  upper: A('elbow', [[0, 4], [0.18, 9], [0.34, 26], [1, 38]], { use: 1, fist: { side: 'R', up: 0.52, k: [[0, 0], [0.2, -0.3], [0.34, 0.8], [0.5, 0.8], [1, 0]] } }),
  kick1: A('highkick', [[0, 12], [0.18, 23], [0.32, 31], [0.45, 34], [1, 48]]), kick2: A('spinkick', [[0, 22], [0.18, 29], [0.36, 40], [0.5, 43], [1, 49]]), kick3: A('sweep', [[0, 3], [0.18, 8], [0.34, 15], [1, 32]]), heavy: A('slam', [[0, 18], [0.24, 34], [0.40, 48], [1, 55]], { use: 1 }),
  knee: A('knee'), elbow: A('elbow'), highkick: A('highkick'), sweep: A('sweep'), spinkick: A('spinkick'), punches: A('punches'), form: A('form'),
  leap: A('run', [[0, 5], [0.22, 7.6], [0.55, 9], [0.82, 11], [1, 13]], { air: 1 }), roll: A('roll', null, { air: 1 }), hurt: A('hurt'), down: A('down', null, { air: 1 }), work: A('slam', [[0, 14], [0.5, 38], [0.66, 48], [0.85, 55], [1, 55]], { use: 1, every: 1.9 }), forage: A('forage', null, { low: 1 }), sit: A('sit', null, { low: 1 }),
  talk: A('talk'), listen: A('idle'), wave: A('wave'), bow: A('bow'), cheer: A('cheer'), receive: A('cheer', [[0, 0], [0.3, 7], [1, 8]], { over: 0.9 }), bell: null, lantern_out: null,
  still_wind: A('slam', [[0, 20], [1, 38]], { use: 1 }), still_strike: A('slam', [[0, 38], [0.7, 48], [1, 50]], { use: 1 }), still_rest: A('slam', [[0, 50], [1, 55]], { use: 1 }), still_stun: A('hurt', [[0, 4], [0.5, 14], [1, 4]], { every: 1.6 }),
  mf_guard: A('guard'), brace: A('guard', null, { use: 1 }), mf_jump: A('spinkick'), mf_kick: A('highkick'), mf_leap: A('knee'), mf_duck: A('sweep'), mf_elbow: A('elbow'), mf_punch: A('punches'), mf_form: A('form'), dance: A('form', null, { every: 11 }), drum: A('punches', null, { low: 1, every: 2.2 }),
};
// the same request, done as each weapon is truly used
const WAYS = {
  nito: { swing1: 'slash', swing2: 'swing2', swing3: 'spin' }, staff: { swing1: 'swing1', swing2: 'swing2', swing3: 'reap3' }, naginata: { swing1: 'reap1', swing2: 'reap2', swing3: 'reap3' }, yari: {}, kanabo: { swing1: 'reap1', swing3: 'slam' }, tessen: { swing2: 'slash' }, dancer: { swing1: 'spin', swing2: 'spin' }, katana: {}, yumi: {},
};
const warp = (keys, u) => { for (let i = 1; i < keys.length; i++) if (u <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; return x + (y - x) * (u - a) / Math.max(1e-6, b - a); } return keys[keys.length - 1][1]; };

// ---------------------------------------------------------------- quaternions, in place (o: array, i: offset)
const T0 = new Float32Array(4), T1 = new Float32Array(4), T2 = new Float32Array(4), V0 = new Float32Array(3), V1 = new Float32Array(3), V2 = new Float32Array(3), V3 = new Float32Array(3);
const mul = (o, i, a, j, b, k) => { const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3]; o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; };
const conj = (o, a, j) => { o[0] = -a[j]; o[1] = -a[j + 1]; o[2] = -a[j + 2]; o[3] = a[j + 3]; };
const norm = (o, i) => { const l = 1 / Math.hypot(o[i], o[i + 1], o[i + 2], o[i + 3]); o[i] *= l; o[i + 1] *= l; o[i + 2] *= l; o[i + 3] *= l; };
const rot = (o, a, j, x, y, z) => { const qx = a[j], qy = a[j + 1], qz = a[j + 2], qw = a[j + 3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); o[0] = x + qw * tx + qy * tz - qz * ty; o[1] = y + qw * ty + qz * tx - qx * tz; o[2] = z + qw * tz + qx * ty - qy * tx; };
const axis = (o, x, y, z, a) => { const s = Math.sin(a / 2); o[0] = x * s; o[1] = y * s; o[2] = z * s; o[3] = Math.cos(a / 2); return o; };
const arc = (o, ax, ay, az, bx, by, bz) => { const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, w = 1 + ax * bx + ay * by + az * bz; if (w < 1e-5) { o[0] = 0; o[1] = 0; o[2] = 1; o[3] = 0; } else { o[0] = x; o[1] = y; o[2] = z; o[3] = w; norm(o, 0); } return o; };      // the shortest turn from one direction to another
const toward = (o, i, b, k, w) => { const s = o[i] * b[k] + o[i + 1] * b[k + 1] + o[i + 2] * b[k + 2] + o[i + 3] * b[k + 3] < 0 ? -w : w, r = 1 - w; o[i] = o[i] * r + b[k] * s; o[i + 1] = o[i + 1] * r + b[k + 1] * s; o[i + 2] = o[i + 2] * r + b[k + 2] * s; o[i + 3] = o[i + 3] * r + b[k + 3] * s; norm(o, i); };
const pre = (o, i, t) => { T2[0] = o[i]; T2[1] = o[i + 1]; T2[2] = o[i + 2]; T2[3] = o[i + 3]; mul(o, i, t, 0, T2, 0); };

// one movement at one moment into q (joints' own turns) and h (the hips); w < 1 mixes it over what is there
const S = new Float32Array(NB * 4);
function sample(clip, frame, q, h, w) {
  const n = clip.n; let a, b, t; if (clip.loop) { frame = ((frame % n) + n) % n; a = Math.floor(frame); t = frame - a; a %= n; b = (a + 1) % n; } else { frame = clamp(frame, 0, n - 1); a = Math.floor(frame); t = frame - a; b = Math.min(n - 1, a + 1); }
  const Q = clip.q, H = clip.hip, i0 = a * NB * 4, i1 = b * NB * 4, u = 1 - t;
  for (let k = 0; k < NB * 4; k += 4) { const s = Q[i0 + k] * Q[i1 + k] + Q[i0 + k + 1] * Q[i1 + k + 1] + Q[i0 + k + 2] * Q[i1 + k + 2] + Q[i0 + k + 3] * Q[i1 + k + 3] < 0 ? -t : t; for (let c = 0; c < 4; c++) S[k + c] = Q[i0 + k + c] * u + Q[i1 + k + c] * s; norm(S, k); }
  if (w >= 1) q.set(S); else for (let k = 0; k < NB * 4; k += 4) toward(q, k, S, k, w);
  for (let c = 0; c < 3; c++) { const v = H[a * 3 + c] * u + H[b * 3 + c] * t; h[c] = w >= 1 ? v : h[c] * (1 - w) + v * w; }
}

/* A puppet: one person's skeleton in motion. style: { idle, walk, run: movements;  heavy: pace of small motions;  way: how the weapon in hand is used (see WAYS);  carry: 'up' a long thing stood upright, 'low' a blade held low, 'cane', null } */
const Q2 = new Float32Array(NX * 4), H2 = new Float32Array(3), UPPER = [SP2, SP1, SP, NECK, HEAD, 6, 7, 8, 9, 10, 11, 12, 13];
export function createPuppet() {
  const q = new Float32Array(NX * 4), h = new Float32Array(3), was = new Float32Array(NB * 4), wasH = new Float32Array(3), off = new Float32Array(NB * 4), offH = new Float32Array(3), D = new Float32Array(NX * 4), X = new Float32Array(NX * 3), pal = new Float32Array(PAL), add = new Float32Array(4);
  for (let i = 3; i < NB * 4; i += 4) off[i] = 1; for (let i = 3; i < NX * 4; i += 4) q[i] = 1;
  const P = { pal, D, X, key: null, t: Math.random() * 20, seed: Math.random() * 6.28, turn: Math.random(), speed: 0, still: 0, px: null, pz: 0, k: 1, y: 8, look: 0, stoop: 0, use: 0, lanL: 0, lanR: 0, bell: 0, gl: 0, gr: 0, sink: 0, yaw: 0, lean: 0, twoL: 0, slot: { R: new Float32Array(16), L: new Float32Array(16) }, solved: false };
  const armTo = (s, ux, uy, uz, fx, fy, fz, roll, w) => {                // an arm put somewhere: directions in the chest's own frame (x outwards, y up, z ahead); roll: the forearm turned, so the thumb is up at 1
    if (w < 0.01) return; const l = 1 / Math.hypot(ux, uy, uz), m = 1 / Math.hypot(fx, fy, fz); arc(T0, s.x, 0, 0, ux * l * s.x, uy * l, uz * l); toward(q, s.arm * 4, T0, 0, w); arc(T1, s.x, 0, 0, fx * m * s.x, fy * m, fz * m);
    if (roll) { axis(add, fx * m * s.x, fy * m, fz * m, roll * 1.5708 * -s.x); mul(T2, 0, add, 0, T1, 0); T1.set(T2); } T0[0] = -T0[0]; T0[1] = -T0[1]; T0[2] = -T0[2]; const t = V3q; mul(t, 0, T0, 0, T1, 0); toward(q, s.fore * 4, t, 0, w); t[0] = t[1] = t[2] = 0; t[3] = 1; toward(q, s.hand * 4, t, 0, w);
  }, V3q = new Float32Array(4);
  function limb(J, a, b, c, tx, ty, tz) {                                // two bones reach for a point: the second joint bends as it already bends
    const ax = X[a * 3], ay = X[a * 3 + 1], az = X[a * 3 + 2], bx = X[b * 3], by = X[b * 3 + 1], bz = X[b * 3 + 2], cx = X[c * 3], cy = X[c * 3 + 1], cz = X[c * 3 + 2];
    const l1 = Math.hypot(bx - ax, by - ay, bz - az), l2 = Math.hypot(cx - bx, cy - by, cz - bz), d0 = Math.hypot(cx - ax, cy - ay, cz - az), d = clamp(Math.hypot(tx - ax, ty - ay, tz - az), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.999); if (d0 < 1e-4) return;
    // first the bend at the middle joint
    const now = Math.acos(clamp((l1 * l1 + l2 * l2 - d0 * d0) / (2 * l1 * l2), -1, 1)), want = Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
    let nx = (ay - by) * (cz - bz) - (az - bz) * (cy - by), ny = (az - bz) * (cx - bx) - (ax - bx) * (cz - bz), nz = (ax - bx) * (cy - by) - (ay - by) * (cx - bx), nl = Math.hypot(nx, ny, nz); if (nl < 1e-5) { rot(V0, D, a * 4, a > 13 ? -1 : 0, a > 13 ? 0 : 1, 0); nx = V0[0]; ny = V0[1]; nz = V0[2]; nl = 1; }
    axis(add, nx / nl, ny / nl, nz / nl, want - now); pre(D, b * 4, add); rot(V0, add, 0, cx - bx, cy - by, cz - bz); let ex = bx + V0[0] - ax, ey = by + V0[1] - ay, ez = bz + V0[2] - az;
    // then the whole limb is swung to the point
    const el = 1 / Math.hypot(ex, ey, ez), gl = 1 / Math.hypot(tx - ax, ty - ay, tz - az); arc(T1, ex * el, ey * el, ez * el, (tx - ax) * gl, (ty - ay) * gl, (tz - az) * gl); pre(D, a * 4, T1); pre(D, b * 4, T1);
    rot(V0, T1, 0, bx - ax, by - ay, bz - az); X[b * 3] = ax + V0[0]; X[b * 3 + 1] = ay + V0[1]; X[b * 3 + 2] = az + V0[2]; rot(V0, T1, 0, ex, ey, ez); X[c * 3] = ax + V0[0]; X[c * 3 + 1] = ay + V0[1]; X[c * 3 + 2] = az + V0[2];
  }
  const place = (J, b) => { const p = PA[b]; rot(V0, D, p * 4, J[b * 3] - J[p * 3], J[b * 3 + 1] - J[p * 3 + 1], J[b * 3 + 2] - J[p * 3 + 2]); X[b * 3] = X[p * 3] + V0[0]; X[b * 3 + 1] = X[p * 3 + 1] + V0[1]; X[b * 3 + 2] = X[p * 3 + 2] + V0[2]; };

  /* The skin laid on a body that is only falling (js/ragdoll.js): each bone is turned the shortest way from where its parent holds it to where its points are. R.p: 16 points in the world; m: the matrix he is drawn with */
  const W3 = (R, m, i, o) => { const x = R.p[i * 3] - m[12], y = R.p[i * 3 + 1] - m[13], z = R.p[i * 3 + 2] - m[14]; for (let c = 0; c < 3; c++) { const a = m[c * 4], b = m[c * 4 + 1], d = m[c * 4 + 2]; o[c] = (a * x + b * y + d * z) / (a * a + b * b + d * d); } return o; }, A3 = new Float32Array(3), B3 = new Float32Array(3), C3 = new Float32Array(3), E3 = new Float32Array(3);
  const frame = (o, i, rx, ry, rz, ux, uy, uz) => { let l = 1 / (Math.hypot(rx, ry, rz) || 1); rx *= l; ry *= l; rz *= l; const d = rx * ux + ry * uy + rz * uz; ux -= d * rx; uy -= d * ry; uz -= d * rz; l = 1 / (Math.hypot(ux, uy, uz) || 1); ux *= l; uy *= l; uz *= l; const fx = ry * uz - rz * uy, fy = rz * ux - rx * uz, fz = rx * uy - ry * ux, t = rx + uy + fz; let x, y, z, w; if (t > 0) { const k = 0.5 / Math.sqrt(t + 1); w = 0.25 / k; x = (uz - fy) * k; y = (fx - rz) * k; z = (ry - ux) * k; } else if (rx > uy && rx > fz) { const k = 2 * Math.sqrt(1 + rx - uy - fz); w = (uz - fy) / k; x = 0.25 * k; y = (ux + ry) / k; z = (fx + rz) / k; } else if (uy > fz) { const k = 2 * Math.sqrt(1 + uy - rx - fz); w = (fx - rz) / k; x = (ux + ry) / k; y = 0.25 * k; z = (fy + uz) / k; } else { const k = 2 * Math.sqrt(1 + fz - rx - uy); w = (ry - ux) / k; x = (fx + rz) / k; y = (fy + uz) / k; z = 0.25 * k; } o[i] = x; o[i + 1] = y; o[i + 2] = z; o[i + 3] = w; norm(o, i); };
  function limp(Rg, m, J) {
    W3(Rg, m, 0, A3); const px = A3[0], py = A3[1], pz = A3[2]; X[0] = px; X[1] = py; X[2] = pz;
    W3(Rg, m, 10, A3); W3(Rg, m, 13, B3); W3(Rg, m, 1, C3); frame(D, 0, A3[0] - B3[0], A3[1] - B3[1], A3[2] - B3[2], C3[0] - px, C3[1] - py, C3[2] - pz);
    W3(Rg, m, 4, A3); W3(Rg, m, 7, B3); W3(Rg, m, 2, C3); frame(D, SP * 4, A3[0] - B3[0], A3[1] - B3[1], A3[2] - B3[2], C3[0] - px, C3[1] - py, C3[2] - pz);
    for (const [b, w] of [[SP2, 0.33], [SP1, 0.67]]) { for (let c = 0; c < 4; c++) D[b * 4 + c] = D[c]; T0[0] = D[SP * 4]; T0[1] = D[SP * 4 + 1]; T0[2] = D[SP * 4 + 2]; T0[3] = D[SP * 4 + 3]; toward(D, b * 4, T0, 0, w); place(J, b); } place(J, SP);
    const swing = (b, from, dx, dy, dz, i, k, w = 1) => { W3(Rg, m, i, A3); W3(Rg, m, k, B3); rot(E3, D, from * 4, dx, dy, dz); let l = 1 / (Math.hypot(E3[0], E3[1], E3[2]) || 1); const ex = E3[0] * l, ey = E3[1] * l, ez = E3[2] * l; let tx = B3[0] - A3[0], ty = B3[1] - A3[1], tz = B3[2] - A3[2]; l = 1 / (Math.hypot(tx, ty, tz) || 1); arc(T1, ex, ey, ez, tx * l, ty * l, tz * l); if (w < 1) { T1[0] *= w; T1[1] *= w; T1[2] *= w; norm(T1, 0); } mul(D, b * 4, T1, 0, D, from * 4); place(J, b); };
    const same = (b, a) => { for (let c = 0; c < 4; c++) D[b * 4 + c] = D[a * 4 + c]; place(J, b); };
    swing(NECK, SP, 0, 1, 0, 2, 3, 0.5); swing(HEAD, SP, 0, 1, 0, 2, 3, 0.9);
    for (const [s, a] of [[L, 4], [R, 7]]) { same(s.sh, SP); swing(s.arm, SP, s.x, 0, 0, a, a + 1); swing(s.fore, s.arm, s.x, 0, 0, a + 1, a + 2); same(s.hand, s.fore); }
    for (const [s, a] of [[L, 10], [R, 13]]) { swing(s.up, 0, 0, -1, 0, a, a + 1); swing(s.leg, s.up, 0, -1, 0, a + 1, a + 2); same(s.foot, s.leg); rot(E3, D, s.leg * 4, 1, 0, 0); pre(D, s.foot * 4, axis(add, E3[0], E3[1], E3[2], 0.5)); place(J, s.toe); for (let c = 0; c < 4; c++) D[s.toe * 4 + c] = D[s.foot * 4 + c]; }
    // remembered as an ordinary pose, so that whatever he does next begins from here
    for (let b = NB - 1; b > 0; b--) { conj(T0, D, PA[b] * 4); mul(was, b * 4, T0, 0, D, b * 4); } for (let c = 0; c < 4; c++) was[c] = D[c]; for (let c = 0; c < 3; c++) wasH[c] = X[c] / J[1]; P.key = 'limp'; P.k = 9; P.speed = 0; P.gl = P.gr = P.sink = 0; P.px = null;
  }

  // the knee turned outwards about the line from hip to ankle
  const knee = (J, s, a) => { const h = s.up * 3, b = s.leg * 3, c = s.foot * 3; let ux = X[c] - X[h], uy = X[c + 1] - X[h + 1], uz = X[c + 2] - X[h + 2]; const l = 1 / Math.max(1e-5, Math.hypot(ux, uy, uz)); axis(add, ux * l, uy * l, uz * l, -s.x * a); pre(D, s.up * 4, add); pre(D, s.leg * 4, add); rot(V0, add, 0, X[b] - X[h], X[b + 1] - X[h + 1], X[b + 2] - X[h + 2]); for (let k = 0; k < 3; k++) X[b + k] = X[h + k] + V0[k]; };

  // req: what js/anim.js was last asked for; body: { joints, grip, tall }; m: the person's own matrix; o: { ground(x, z), detail 0..2, style, items }
  P.solve = (req, body, m, o) => {
    if (!CL) return false; const J = body.joints, st = o.style, dt = Math.min(0.1, req.dt || 0); req.dt = 0; if (P.solved && dt === 0 && req.act === P.lastAct && req.u === P.lastU && m[12] === P.px && m[14] === P.pz && Math.atan2(m[8], m[10]) === P.yaw) return true; P.lastAct = req.act; P.lastU = req.u;
    const sc = Math.hypot(m[0], m[1], m[2]) || 1, high = J[1] * sc; P.t += dt;
    // ---- how fast the body truly moves over the ground
    const yaw = Math.atan2(m[8], m[10]); if (P.px === null) { P.px = m[12]; P.pz = m[14]; P.yaw = yaw; }
    const dx = m[12] - P.px, dz = m[14] - P.pz, gone = Math.hypot(dx, dz); let dy = yaw - P.yaw; if (dy > Math.PI) dy -= 2 * Math.PI; if (dy < -Math.PI) dy += 2 * Math.PI; P.px = m[12]; P.pz = m[14]; P.yaw = yaw;
    if (dt > 0) { let v = gone > 2 ? P.speed : gone / dt; if (v < 0.05 && req.amp > 0.3) { v = (req.amp > 1 ? CL.run.gait : CL.walk.gait * 1.6) * high * Math.min(1, req.amp); } P.speed += (v - P.speed) * Math.min(1, dt * 12); P.lean += (clamp(-dy / dt * P.speed * 0.012, -0.22, 0.22) - P.lean) * Math.min(1, dt * 6); }
    const limpNow = req.rag; if (limpNow) { limp(limpNow, m, J); }
    if (!limpNow) {
    // ---- the movement asked for
    let name = req.act, act = name ? ACTS[(WAYS[st.way] || {})[name] || name] : null; const clip = act ? CL[act.clip] : null, key = clip ? (act === ACTS[name] ? name : name + '/' + st.way) : 'gait';
    if (key !== P.key) {                                                  // a new one: remember how far the body is from it, and let that die away
      P.fresh = P.key !== null; P.key = key; P.at = 0; P.y = 5.2 / Math.max(0.03, req.fade ?? (clip ? 0.14 : 0.22));
    } else P.at += dt * (req.rate || 1);
    const half = clip && req.half;      // (only from the waist up: the legs go on with what they were doing)
    if (clip && !half) { const u = req.u != null ? req.u : act.every ? (P.at / act.every) % 1 : null; sample(clip, act.keys ? warp(act.keys, u != null ? u : Math.min(1, P.at / (act.over || clip.secs))) : u != null ? u * (clip.n - 1) : P.at * clip.fps, q, h, 1); }
    else {
      const W = CL[st.walk] || CL.walk, N = CL.run, I = (!req.ride && CL[st.idle]) || CL.idle, vw = W.gait * high, vr = N.gait * high, v = req.ride || req.swim || req.climb || req.hang ? 0 : P.speed, wr = clamp((v - vw * 1.15) / (vr - vw * 1.15), 0, 1), wm = step(0.05, 0.45 * Math.min(1, vw), v), pace = vw * 1.15 + (vr - vw * 1.15) * wr, secs = 1 / ((1 - wr) / W.secs * 1.15 + wr / N.secs);
      const sd = st.stride || 1;      /* (a kimono or a long robe: the step is that much shorter, and so that much quicker, or the hem is pulled wide) */
      P.turn = (P.turn + dt / secs * (v / Math.max(0.05, pace)) / sd) % 1; sample(I, P.t * I.fps * (st.heavy ? 0.6 : 1), q, h, 1); if (wm > 0) { if (wr < 1) sample(W, P.turn * W.n, q, h, wm * sd); if (wr > 0) sample(N, P.turn * N.n, q, h, wr * wm * sd); }
    }
    if (half) { const u = req.u != null ? req.u : Math.min(1, P.at / clip.secs); sample(clip, act.keys ? warp(act.keys, u) : u * (clip.n - 1), Q2, H2, 1); for (const b of UPPER) for (let c = 0; c < 4; c++) q[b * 4 + c] = Q2[b * 4 + c]; }
    if (P.fresh) { P.fresh = false; for (let k = 0; k < NB * 4; k += 4) { conj(T0, q, k); mul(off, k, was, k, T0, 0); if (off[k + 3] < 0) for (let c = 0; c < 4; c++) off[k + c] *= -1; } for (let c = 0; c < 3; c++) offH[c] = wasH[c] - h[c]; P.k = 0; }
    if (P.k < 1.5) { P.k += dt; const e = P.k * P.y, w = (1 + e) * Math.exp(-e); if (w < 0.004) P.k = 9; else { for (let k = 0; k < NB * 4; k += 4) { T1[0] = off[k] * w; T1[1] = off[k + 1] * w; T1[2] = off[k + 2] * w; T1[3] = off[k + 3] * w + 1 - w; norm(T1, 0); pre(q, k, T1); } for (let c = 0; c < 3; c++) h[c] += offH[c] * w; } }
    was.set(q.subarray(0, NB * 4)); wasH.set(h);
    // ---- the arms, by what is carried
    const e = Math.min(1, dt * 8 + (P.solved ? 0 : 1)), pr = req.props | 0, busy = clip && (act.use || act.low || act.air || name === 'bow' || name === 'receive' || name === 'cheer' || name === 'hurt'); P.use += ((busy ? 1 : 0) - P.use) * Math.min(1, dt * 14 + (P.solved ? 0 : 1)); const free = 1 - P.use, sway = Math.sin(P.t * 2.1 + P.seed) * 0.03;
    P.lanL += (((pr & LAN_L) && !busy ? 1 : 0) - P.lanL) * e; P.lanR += (((pr & (LAN_R | 16)) && !busy ? 1 : 0) - P.lanR) * e; P.bell += ((name === 'bell' ? 1 : 0) - P.bell) * e;
    if (st.carry === 'up') armTo(R, 0.34, -0.90, 0.22 + sway, 0.12, 0.10 + sway, 0.95, 1, 0.92 * free); else if (st.carry === 'cane') armTo(R, 0.22, -0.93, 0.26, 0.05, -0.36 + sway, 0.92, 0, 0.9 * free);
    if (req.ride) armTo(L, 0.10, -0.66, 0.50 + sway * 2, -0.42, 0.06 + sway * 2, 0.90, 0.5, 0.9 * free * (1 - P.lanL));
    P.hang = (P.hang || 0) + ((req.hang || 0) - (P.hang || 0)) * Math.min(1, dt * 12); if (P.hang > 0.02) for (const s of [L, R]) armTo(s, 0.34, 0.90, 0.24 + sway, 0.02, 0.98, 0.14, 0.2, Math.min(1, P.hang * 1.1));      // both hands on the bar overhead
    // in the water: arms reach ahead, sweep out and down, and gather in; upright, they stroke to and fro
    // (k: lying flat; c: how much of it is the crawl; g: stretched out like an arrow, in a dive or after a hard kick)
    if (req.swim) {
      const sw = req.swim, w = sw.k, cr = w * (sw.c || 0), g = sw.g || 0, a = (sw.ph / 6.28318) % 1, i = a < 0.16 ? 2 : a < 0.44 ? 0 : a < 0.66 ? 1 : 2, u0 = i === 2 ? (a < 0.16 ? -0.34 : 0.66) : i ? 0.44 : 0.16, t0 = clamp((a - u0) / (i === 2 ? 0.34 : i ? 0.22 : 0.28), 0, 1), t = smooth(t0), A = SWIM[i], B = SWIM[(i + 1) % 3], c = Math.sin(sw.ph) * 0.3, f = [0.72, -0.42, 0.34 + c, 0.42, -0.05 - c * 0.4, 0.86], v = A.map((x, k) => { const y = x + (B[k] - x) * t; return f[k] + (y - f[k]) * w; });
      for (const s of [L, R]) { armTo(s, ...v, 0.3, 0.96); if (cr > 0.01) { const o = around(CRAWL, (a + (s.x > 0 ? 0 : 0.5)) % 1, ARM6); armTo(s, o[0], o[1], o[2], o[3], o[4], o[5], 0.2, cr); } if (g > 0.01) armTo(s, 0.10, 0.99, 0.10, -0.16, 0.98, 0.08, 0.2, g); }
    }
    // in the air: arms thrown up with the leap, spread in the fall, wheeling if it is a long one; and the staff held up to the sky (js/storm.js)
    { const A = req.air; P.air = (P.air || 0) + ((A ? 1 : 0) - (P.air || 0)) * Math.min(1, dt * (A ? 16 : 12)); if (A) { P.airV = A.v; P.airT = A.t; P.airS = A.side; } P.diveK = A ? clamp((A.dive || 0) / 1.1, 0, 1) : 0; P.dip = (P.dip || 0) + ((req.dip || 0) - (P.dip || 0)) * Math.min(1, dt * 24);
      if (P.air > 0.02 && !(act && act.air && name !== 'leap')) { const V = P.airV, up = step(1.5, 5.5, V), dn = step(-2.5, -8, V), top = 1 - up - dn, far = step(0.75, 1.5, P.airT) * dn; for (const s of [L, R]) { const lead = s.x * P.airS < 0, c = Math.cos(P.t * 9 + s.x), d = Math.sin(P.t * 9 + s.x); armTo(s, 0.42 * up + 0.72 * top + 0.90 * dn, (lead ? 0.30 : -0.72) * up - 0.30 * top + (0.22 + 0.5 * c * far) * dn, (lead ? 0.80 : -0.36) * up + 0.30 * top + (-0.14 + 0.6 * d * far) * dn, 0.16 * up + 0.40 * top + 0.80 * dn, (lead ? 0.86 : -0.20) * up + 0.20 * top + (0.58 + 0.3 * c * far) * dn, (lead ? 0.42 : 0.50) * up + 0.76 * top + 0.20 * dn, 0.4, P.air * 0.9 * (1 - P.diveK)); if (P.diveK > 0.01) armTo(s, 0.12, 0.99, 0.12, -0.16, 0.98, 0.10, 0.2, P.diveK); } }
      P.raise = (P.raise || 0) + ((req.raise ? 1 : 0) - (P.raise || 0)) * Math.min(1, dt * 11); if (P.raise > 0.01) { armTo(R, 0.24, 0.66, 0.66, 0.02, 0.62, 0.78, 1, P.raise * 0.97); armTo(L, 0.66, -0.50, -0.20 + sway, 0.50, -0.70, 0.26, 0.3, P.raise * 0.7); } }
    if (P.lanL > 0.01) armTo(L, 0.32, -0.80, 0.42 + sway, 0.02, 0.10 + sway, 0.98, 0.5, P.lanL * (name === 'lantern_out' ? 1 : 0.95)); if (P.lanR > 0.01) armTo(R, 0.32, -0.80, 0.42 + sway, 0.02, 0.10 + sway, 0.98, 0.5, P.lanR * 0.95);
    if (name === 'lantern_out') armTo(L, 0.18, 0.16, 0.95, 0.0, 0.36, 0.93, 0.5, e < 1 ? step(0, 0.15, P.at) : 1); if (P.bell > 0.01) { const r = Math.sin(P.t * 26) * 0.22; armTo(L, 0.30, 0.05, 0.92, 0.05 + r, 0.70, 0.70, 1, P.bell); }
    // ---- joint by joint from the hips out, with the small turns added
    P.look += ((req.look == null ? 0 : clamp(req.look, -1.2, 1.2)) - P.look) * Math.min(1, dt * 5); P.stoop += ((req.stoop || 0) - P.stoop) * e; P.twist = (P.twist || 0) + (clamp(req.twist || 0, -1.5, 1.5) - (P.twist || 0)) * Math.min(1, dt * 14); const tw = Math.abs(P.twist) > 0.01 ? P.twist / 3 : 0; const br = Math.sin(P.t * (st.heavy ? 0.9 : 1.6) + P.seed) * 0.012, idleTurn = !clip && req.look == null && P.speed < 0.2 ? 0.22 * Math.sin(P.t * 0.5 + P.seed * 5) : 0, lk = P.look + idleTurn, chest = P.stoop * 0.42 + br;
    const rise = Math.max(0, P.speed / high - 2) * 0.02;
    if (req.climb) { X[0] = Math.sin(req.climb.ph) * 0.06 * J[1] * req.climb.go; X[1] = J[1] * (1 - 0.03 * Math.abs(Math.cos(req.climb.ph))); X[2] = 0; } else if (req.ride || req.hang || req.swim) { X[0] = X[2] = 0; X[1] = J[1]; } else { X[0] = h[0] * J[1]; X[1] = h[1] * J[1]; X[2] = h[2] * J[1]; }
    // (in the water and on the rock the back is long and the face looks the way he is going, whatever stance the body had before)
    const long = req.swim ? 0.35 + 0.6 * req.swim.k : req.climb ? 0.85 : req.hang ? 0 : P.diveK || 0; if (long > 0.01) for (const b of [SP2, SP1, SP, NECK, HEAD]) { const i = b * 4, r = 1 - long; q[i] *= r; q[i + 1] *= r; q[i + 2] *= r; norm(q, i); const a = req.swim ? (b === NECK ? -0.24 : b === HEAD ? -0.30 : -0.05) * req.swim.k * (1 - 0.9 * (req.swim.g || 0)) : req.climb ? (b === NECK ? -0.20 : b === HEAD ? -0.24 : -0.03) : 0; if (a) { axis(T0, 1, 0, 0, a); mul(T1, 0, q, i, T0, 0); q[i] = T1[0]; q[i + 1] = T1[1]; q[i + 2] = T1[2]; q[i + 3] = T1[3]; } }
    for (let b = 0; b < NB; b++) {
      if (b === 0) { D[0] = q[0]; D[1] = q[1]; D[2] = q[2]; D[3] = q[3]; if (req.ride || req.hang || req.swim || req.climb) { const s = D[3] < 0 ? -1 : 1; D[0] *= s * 0.2; D[1] *= s * 0.15; D[2] *= s * 0.2; D[3] = D[3] * s * 0.2 + 0.8; norm(D, 0); }      /* in the saddle: square to the horse, whatever stance the feet would have taken */ if (P.lean && !req.climb && !req.swim) pre(D, 0, axis(add, 0, 0, 1, P.lean)); if (req.climb) pre(D, 0, axis(add, 0, 0, 1, Math.sin(req.climb.ph) * -0.09 * req.climb.go)); if (act?.turn) pre(D, 0, axis(add, 0, 1, 0, act.turn)); continue; }
      mul(D, b * 4, D, PA[b] * 4, q, b * 4); place(J, b);
      if (tw && (b === SP || b === SP1 || b === SP2)) pre(D, b * 4, axis(add, 0, 1, 0, tw));      // in the saddle the hips stay with the horse, and only what is above them turns
      if (req.bump) { const k = req.bump; if (b === SP || b === SP1 || b === SP2) { pre(D, b * 4, axis(add, 1, 0, 0, k[0] * 0.36)); pre(D, b * 4, axis(add, 0, 0, 1, k[1] * 0.36)); pre(D, b * 4, axis(add, 0, 1, 0, k[2] * 0.33)); } else if (b === HEAD || b === NECK) { pre(D, b * 4, axis(add, 1, 0, 0, k[3] * 0.5)); pre(D, b * 4, axis(add, 0, 0, 1, k[4] * 0.5)); } }      // what a blow has set going (js/bodies.js)
      if (b === SP2 || b === SP1) pre(D, b * 4, axis(add, 1, 0, 0, chest * 0.8 + rise)); else if (b === SP) { pre(D, b * 4, axis(add, 1, 0, 0, chest)); if (lk) pre(D, b * 4, axis(add, 0, 1, 0, lk * 0.16)); } else if (b === NECK) { pre(D, b * 4, axis(add, 1, 0, 0, -P.stoop * 0.5 - rise)); if (lk) pre(D, b * 4, axis(add, 0, 1, 0, lk * 0.34)); } else if (b === HEAD) { if (P.stoop) pre(D, b * 4, axis(add, 1, 0, 0, -P.stoop * 0.55)); if (lk) pre(D, b * 4, axis(add, 0, 1, 0, lk * 0.5)); }
    }
    // ---- a straight thrust, which no movement in the library is: the back leg drives, the front foot goes out, the hands run the shaft along its own line
    let push = 0; if (act && act.lunge) {
      push = warp(act.lunge, req.u != null ? req.u : Math.min(1, P.at / 0.8)); const f = Math.max(0, push), T = J[1], fx = [L.foot, R.foot].map(b => [X[b * 3], X[b * 3 + 1], X[b * 3 + 2]]); for (let b = 0; b < NB; b++) { X[b * 3 + 2] += push * 0.13 * T; X[b * 3 + 1] -= Math.abs(push) * 0.075 * T; }
      limb(J, L.up, L.leg, L.foot, fx[0][0], fx[0][1], fx[0][2] + f * 0.36 * T); place(J, L.toe); limb(J, R.up, R.leg, R.foot, fx[1][0], fx[1][1], fx[1][2]); place(J, R.toe);
      const c = SP * 3; limb(J, R.arm, R.fore, R.hand, X[c] - 0.16 * T + f * 0.10 * T, X[c + 1] - 0.13 * T + push * 0.06 * T, X[c + 2] + (0.14 + push * 0.34) * T); axis(T0, 0, 0, 1, 1.15); D.set(T0, R.hand * 4);
    }
    if (act && act.fist) { const F = act.fist, p = warp(F.k, req.u != null ? req.u : Math.min(1, P.at / 0.5)), T = J[1], s = F.side === 'L' ? L : R, c = SP * 3, w = clamp(Math.abs(p), 0, 1), f = Math.max(0, p); for (let b = 0; b < NB; b++) X[b * 3 + 2] += p * 0.10 * T;
      const h = s.hand * 3, tx = X[c] + s.x * 0.04 * T, ty = X[c + 1] + F.up * T * (0.4 + 0.6 * f), tz = X[c + 2] + (p < 0 ? 0.12 : 0.30 + 0.42 * p) * T; limb(J, s.arm, s.fore, s.hand, X[h] + (tx - X[h]) * w, X[h + 1] + (ty - X[h + 1]) * w, X[h + 2] + (tz - X[h + 2]) * w); axis(T0, 0, 0, 1, 1.15 * s.x * -1); D.set(T0, s.hand * 4); }
    P.push = push;
    // ---- in the saddle: the thighs lie along her sides, the feet hang where the stirrups would be, and the left hand has the reins
    if (req.ride) { const T = J[1]; for (const s of [L, R]) { limb(J, s.up, s.leg, s.foot, X[0] + s.x * 0.41 * T, X[1] - 0.66 * T, X[2] + 0.10 * T); const a = s.up * 3, b = s.leg * 3, c = s.foot * 3; let ux = X[c] - X[a], uy = X[c + 1] - X[a + 1], uz = X[c + 2] - X[a + 2]; const ul = 1 / Math.hypot(ux, uy, uz); ux *= ul; uy *= ul; uz *= ul; axis(add, ux, uy, uz, -s.x * 0.62); pre(D, s.up * 4, add); pre(D, s.leg * 4, add); rot(V0, add, 0, X[b] - X[a], X[b + 1] - X[a + 1], X[b + 2] - X[a + 2]); for (let k = 0; k < 3; k++) X[b + k] = X[a + k] + V0[k]; place(J, s.toe); } }
    // ---- in the water: the legs beat, straight behind him, or tread
    if (req.swim) {
      const T = J[1], sw = req.swim, w = sw.k, cr = sw.c || 0, g = sw.g || 0, a = (sw.ph / 6.28318) % 1; X[0] = X[2] = 0;
      for (const s of [L, R]) {
        const o = s.x > 0 ? 0 : Math.PI, b = Math.sin(sw.ph * 2 + o), q2 = Math.cos(sw.ph * 2 + o);
        // treading: each foot goes round its own small wheel
        let x = 0.22 + 0.07 * q2, y = 0.72 + 0.07 * b, z = 0.07 + 0.14 * q2 * s.x, toe = 0.35;
        // the breast stroke: heels drawn up, feet out and round and snapped together, and then a long still glide
        const up = step(0.30, 0.52, a) * (1 - step(0.56, 0.74, a)), wide = step(0.42, 0.60, a) * (1 - step(0.64, 0.80, a)), fx = 0.07 + 0.34 * wide + 0.08 * up, fy = 0.94 - 0.36 * up, fz = -0.16 * up;
        // the crawl: six quick beats to a turn, from the hip. Stretched out, both legs go as one
        const k6 = Math.sin(sw.ph * 3 + o) * 0.13, kd = Math.sin(sw.ph * 2) * 0.16, lx = fx + (0.08 - fx) * cr, ly = fy + (0.93 - fy) * cr, lz = fz + (k6 - fz) * cr;
        x += (lx + (0.05 - lx) * g - x) * w; y += (ly + (0.94 - ly) * g - y) * w; z += (lz + (kd - lz) * g - z) * w; toe += (1.15 - 0.9 * wide * (1 - cr) * (1 - g) - toe) * w;
        limb(J, s.up, s.leg, s.foot, X[0] + s.x * x * T, X[1] - y * T, X[2] + z * T);
        const out = 0.8 * Math.max(up, wide) * w * (1 - cr) * (1 - g) + 0.35 * (1 - w); if (out > 0.02) knee(J, s, out);
        axis(add, 1, 0, 0, toe); pre(D, s.foot * 4, add); place(J, s.toe);
      }
    }
    // ---- on a face of rock: each hand and foot stays on its hold while the body goes by it, then lets go and finds the next
    if (req.climb) {
      const T = J[1], C = req.climb, u0 = C.ph / 6.28318, z = C.z * T;
      for (const [side, hand, hx, hy, off] of HOLDS) {
        const s = side === 'L' ? L : R, u = (((u0 - off) % 1) + 1) % 1, held = u > 1 - STAY, p = held ? (u - 1 + STAY) / STAY : smooth(u / (1 - STAY)), e = held ? 0.5 - p : p - 0.5, lift = held ? 0 : Math.sin(Math.PI * u / (1 - STAY)) * C.go, d = e * REACH * (C.range ?? 1), x = s.x * hx + C.dx * d * 0.8, y = hy + C.dy * d + (hand ? 0.04 * Math.sin(P.t * 1.3 + s.x) * (1 - C.go) * 0.3 : 0);
        if (hand) { limb(J, s.arm, s.fore, s.hand, X[0] + x * T, y * T, z - 0.03 * T - lift * 0.16 * T); axis(add, 1, 0, 0, -0.9); D[s.hand * 4] = D[s.fore * 4]; D[s.hand * 4 + 1] = D[s.fore * 4 + 1]; D[s.hand * 4 + 2] = D[s.fore * 4 + 2]; D[s.hand * 4 + 3] = D[s.fore * 4 + 3]; }
        else { limb(J, s.up, s.leg, s.foot, X[0] + x * T, (y + 0.07) * T, z - 0.13 * T - lift * 0.12 * T); knee(J, s, 0.95); axis(add, 1, 0, 0, -0.25); pre(D, s.foot * 4, add); place(J, s.toe); }
      }
    }
    // ---- in the air: going up one knee leads; at the top he gathers himself; coming down the legs reach for the ground, and in a long fall they search for it
    if (P.air > 0.01) {
      const T = J[1], V = P.airV, up = step(1.5, 5.5, V), dn = step(-2.5, -8, V), top = 1 - up - dn, far = step(0.75, 1.5, P.airT) * dn, w = P.air * (act && act.air && name !== 'leap' ? 0 : 1);
      if (w > 0.01) for (const s of [L, R]) { const lead = s.x * P.airS > 0, c = Math.sin(P.t * 8 + s.x * 1.57) * far, f = s.foot * 3, e = P.diveK, r = 1 - e, x = (0.11 + 0.03 * top + 0.06 * dn) * r + 0.06 * e, y = ((lead ? 0.58 : 0.88) * up + (lead ? 0.60 : 0.68) * top + ((lead ? 0.74 : 0.86) - 0.12 * Math.abs(c)) * dn) * r + 0.95 * e, z = ((lead ? 0.26 : -0.30) * up + (lead ? 0.12 : -0.14) * top + ((lead ? 0.20 : -0.10) + c * 0.24) * dn) * r; limb(J, s.up, s.leg, s.foot, X[f] + (X[0] + s.x * x * T - X[f]) * w, X[f + 1] + (X[1] - y * T - X[f + 1]) * w, X[f + 2] + (X[2] + z * T - X[f + 2]) * w); axis(add, 1, 0, 0, (0.55 * up + 0.25 * top - 0.05 * dn) * w); pre(D, s.foot * 4, add); place(J, s.toe); }
    }
    // ---- coming down hard: the knees take it
    if (P.dip > 0.01 && !req.ride && !req.hang && !req.swim && !req.climb && P.air < 0.5) { const T = J[1], k = P.dip, was3 = [L, R].map((s) => [X[s.foot * 3], X[s.foot * 3 + 1], X[s.foot * 3 + 2]]); for (let b = 0; b < NB; b++) { X[b * 3 + 1] -= k * 0.40 * T; X[b * 3 + 2] -= k * 0.10 * T; } [L, R].forEach((s, i) => { const [x, y, z] = was3[i], m = k * (1 - Math.min(1, P.speed * 0.25)); limb(J, s.up, s.leg, s.foot, x + (s.x * 0.17 * T - x) * m, y + (J[s.foot * 3 + 1] - y) * m, z + (s.x * 0.06 * T - z) * m); place(J, s.toe); }); }
    // ---- hanging: the legs trail, one a little behind the other, and swing
    if (req.hang) { const T = J[1], w = req.hang; for (const s of [L, R]) { const k = Math.sin(P.t * 2.3 + s.x) * 0.045, f = s.foot * 3; limb(J, s.up, s.leg, s.foot, X[f] + (X[0] + s.x * 0.11 * T - X[f]) * w, X[f + 1] + (X[1] - (0.86 + s.x * 0.05) * T - X[f + 1]) * w, X[f + 2] + (X[2] - (0.24 + s.x * 0.09 + k) * T - X[f + 2]) * w); axis(add, 1, 0, 0, 0.75 * w); pre(D, s.foot * 4, add); place(J, s.toe); } }
    // ---- the feet
    if (o.detail > 0 && o.ground && !req.ride && !req.hang && !req.swim && !req.climb && P.air < 0.5 && !(act && act.air)) {
      const cs = m[0] / sc, sn = m[2] / sc, at = (b) => { const x = X[b * 3] * sc, z = X[b * 3 + 2] * sc; return clamp((o.ground(m[12] + x * m[0] / sc + z * m[8] / sc, m[14] + x * m[2] / sc + z * m[10] / sc) - m[13]) / sc, -0.45, 0.45); };
      const e2 = P.solved ? Math.min(1, dt * 14) : 1; P.gl += (at(L.foot) - P.gl) * e2; P.gr += (at(R.foot) - P.gr) * e2; const drop = Math.min(P.gl, P.gr, 0); P.sink += (drop - P.sink) * e2;
      if (Math.abs(P.gl) + Math.abs(P.gr) + Math.abs(P.sink) > 0.004) { for (let b = 0; b < NB; b++) X[b * 3 + 1] += P.sink; for (const [s, g] of [[L, P.gl], [R, P.gr]]) { const f = s.foot, ty = X[f * 3 + 1] - P.sink + g; limb(J, s.up, s.leg, f, X[f * 3], ty, X[f * 3 + 2]); place(J, s.toe); } }
    }
    }
    const act = req.act && !limpNow ? ACTS[(WAYS[st.way] || {})[req.act] || req.act] : null, name = limpNow ? null : req.act, pr = limpNow ? 0 : req.props | 0, free = limpNow ? 0 : 1 - P.use, push = P.push || 0;
    // ---- the hands: where what is held sits, and the other hand on its shaft
    const items = o.items, main = items && items.main, G = body.grip; let shut = [0.35, 0.35];
    for (const [s, g, n] of [[R, G[0], 0], [L, G[1], 1]]) { if (n === 0 && main && st.carry === 'low' && free > 0.01) { axis(add, 1, 0, 0, 0.62 * free); pre(D, s.hand * 4, add); } const f = V1; rot(V0, D, s.hand * 4, g[0] - J[s.hand * 3], g[1] - J[s.hand * 3 + 1], g[2] - J[s.hand * 3 + 2]); f[0] = X[s.hand * 3] + V0[0]; f[1] = X[s.hand * 3 + 1] + V0[1]; f[2] = X[s.hand * 3 + 2] + V0[2]; const M = P.slot[n ? 'L' : 'R']; M[12] = f[0]; M[13] = f[1]; M[14] = f[2]; }
    const lead = main && main.side === 'L' ? L : R, other = lead === R ? L : R;
    const two = main && main.shaft ? main : items && items.other && (pr & TOOL) ? items.other : null; if (two && o.detail > 0 && !limpNow) {
      const M = P.slot[lead === R ? 'R' : 'L'], O = P.slot[lead === R ? 'L' : 'R']; rot(V2, D, lead.hand * 4, 0, 0, 1); let k = (O[12] - M[12]) * V2[0] + (O[13] - M[13]) * V2[1] + (O[14] - M[14]) * V2[2]; const [a, b] = two.shaft; k = act && act.lunge ? 0.62 - Math.max(0, push) * 0.12 : clamp(k, a, b); if (Math.abs(k) < 0.09) k = k < 0 || b < 0.1 ? -0.09 : 0.09;
      const tx = M[12] + V2[0] * k, ty = M[13] + V2[1] * k, tz = M[14] + V2[2] * k, far = Math.hypot(tx - O[12], ty - O[13], tz - O[14]); P.twoL += ((P.lanL > 0.3 || P.bell > 0.3 ? 0 : act && act.lunge ? 1 : P.use * step(0.50, 0.26, far)) - P.twoL) * Math.min(1, dt * 12 + (P.solved ? 0 : 1));
      if (P.twoL > 0.02) { const w = P.twoL, hx = X[other.hand * 3], hy = X[other.hand * 3 + 1], hz = X[other.hand * 3 + 2]; limb(J, other.arm, other.fore, other.hand, hx + (tx - O[12]) * w, hy + (ty - O[13]) * w, hz + (tz - O[14]) * w); O[12] += (tx - O[12]) * w; O[13] += (ty - O[13]) * w; O[14] += (tz - O[14]) * w; shut[lead === R ? 1 : 0] = 0.35 + 0.65 * w; }
    } else P.twoL = 0;
    if (main) shut[lead === R ? 0 : 1] = 1; if (items && items.other && (pr & TOOL)) shut[0] = 1; if (P.lanL > 0.3 || P.bell > 0.3) shut[1] = 1; if (P.lanR > 0.3 || st.carry === 'cane') shut[0] = 1; if (act && act.fist) shut = [1, 1];
    for (const [s, k] of [[R, shut[0]], [L, shut[1]]]) for (let i = 0; i < 2; i++) { const b = s.fin + i; axis(T0, 0, 0, 1, -s.x * k * (i ? 1.55 : 1.35)); mul(D, b * 4, D, PA[b] * 4, T0, 0); place(J, b); }
    // ---- for the shader: each joint's turn, and where it takes a point that stands at the origin
    for (let b = 0; b < NX; b++) { const i = b * 8, d = b * 4; pal[i] = D[d]; pal[i + 1] = D[d + 1]; pal[i + 2] = D[d + 2]; pal[i + 3] = D[d + 3]; rot(V0, D, d, J[b * 3], J[b * 3 + 1], J[b * 3 + 2]); pal[i + 4] = X[b * 3] - V0[0]; pal[i + 5] = X[b * 3 + 1] - V0[1]; pal[i + 6] = X[b * 3 + 2] - V0[2]; }
    P.solved = true; return true;
  };
  // where a held thing is: it.side R or L; it.hang: it hangs from the hand, whichever way the hand is turned; it.axis: 'y' a shaft modelled upright, 'z' one modelled lying forwards. Returns a matrix in the world
  const IM = new Float32Array(16), WM = new Float32Array(16);
  P.item = (it, m) => {
    if (it.on === 'head') { const c = IM, d = HEAD * 4, q = HEAD * 8; for (let k = 0; k < 3; k++) { rot(V0, D, d, k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0); c[k * 4] = V0[0]; c[k * 4 + 1] = V0[1]; c[k * 4 + 2] = V0[2]; c[k * 4 + 3] = 0; } c[12] = P.pal[q + 4]; c[13] = P.pal[q + 5]; c[14] = P.pal[q + 6]; c[15] = 1; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) WM[i * 4 + j] = m[j] * c[i * 4] + m[4 + j] * c[i * 4 + 1] + m[8 + j] * c[i * 4 + 2] + m[12 + j] * c[i * 4 + 3]; return WM; }      // hair, a helmet: drawn where the head is at rest, and carried from there
    const s = it.side === 'L' ? L : R, G = P.slot[it.side === 'L' ? 'L' : 'R'], c = IM;
    if (it.hang) { rot(V0, D, s.fore * 4, s.x, 0, 0); const a = it.free ? P.t * 1.7 : 0, y = Math.atan2(V0[0], V0[2]), sw = Math.sin(P.t * 2.3 + P.seed) * 0.05 * (1 + P.speed * 0.4), cy = Math.cos(y), sy = Math.sin(y); c[0] = cy; c[1] = 0; c[2] = -sy; c[4] = sy * sw; c[5] = 1; c[6] = cy * sw; c[8] = sy; c[9] = 0; c[10] = cy; }
    else { const d = s.hand * 4, x = s.x; if (it.axis === 'z') { rot(V0, D, d, 0, x, 0); c[0] = V0[0]; c[1] = V0[1]; c[2] = V0[2]; rot(V0, D, d, -x, 0, 0); c[4] = V0[0]; c[5] = V0[1]; c[6] = V0[2]; rot(V0, D, d, 0, 0, 1); c[8] = V0[0]; c[9] = V0[1]; c[10] = V0[2]; } else { rot(V0, D, d, 0, x, 0); c[0] = V0[0]; c[1] = V0[1]; c[2] = V0[2]; rot(V0, D, d, 0, 0, 1); c[4] = V0[0]; c[5] = V0[1]; c[6] = V0[2]; rot(V0, D, d, x, 0, 0); c[8] = V0[0]; c[9] = V0[1]; c[10] = V0[2]; } }
    c[12] = G[12]; c[13] = G[13]; c[14] = G[14]; c[15] = 1; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) WM[i * 4 + j] = m[j] * c[i * 4] + m[4 + j] * c[i * 4 + 1] + m[8 + j] * c[i * 4 + 2] + m[12 + j] * c[i * 4 + 3]; return WM;
  };
  return P;
}
