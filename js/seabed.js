// What lives under the water, and what lies there (docs/adr/0069): schools of fish that part round a swimmer, a turtle, lanterns of jelly after dark, clams with a pearl in
// them, and now and then a chest that went down with somebody's boat. Coral and weed are plants like any other (js/flora.js, js/roam.js).
import { M, MB, WATER_Y, heightAt } from './geo.js';
import { lift, ball, smax } from './field.js';

const CELL = 34, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const SORTS = [      // nose toward +z. long, high, wide; back, side, belly, and what marks it; how they keep together
  { long: 0.24, high: 0.115, wide: 0.036, c: [[0.10, 0.26, 0.78], [0.16, 0.42, 0.92], [0.92, 0.78, 0.20]], bar: null, many: 14, v: 1.0, spread: 1.7 },
  { long: 0.17, high: 0.040, wide: 0.026, c: [[0.30, 0.44, 0.52], [0.80, 0.88, 0.92], [0.95, 0.97, 0.98]], bar: null, many: 20, v: 1.6, spread: 1.5 },
  { long: 0.21, high: 0.100, wide: 0.044, c: [[0.95, 0.42, 0.08], [0.98, 0.52, 0.12], [0.98, 0.60, 0.20]], bar: [0.97, 0.96, 0.93], many: 7, v: 0.7, spread: 1.1 },
  { long: 0.46, high: 0.150, wide: 0.075, c: [[0.10, 0.50, 0.48], [0.20, 0.68, 0.62], [0.86, 0.46, 0.55]], bar: [0.90, 0.40, 0.60], many: 5, v: 0.9, spread: 2.4 },
  { long: 0.62, high: 0.200, wide: 0.090, c: [[0.46, 0.14, 0.12], [0.86, 0.30, 0.24], [0.96, 0.78, 0.72]], bar: null, many: 4, v: 1.1, spread: 2.8 },      // sea bream
];
function buildFish(S) {
  const mb = new MB(), L = 9, W = 8, P = [], prof = (t) => Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.05)), 0.7) * (1 - 0.62 * Math.max(0, t - 0.55) / 0.45);
  for (let i = 0; i <= L; i++) { const t = i / L, z = (0.5 - t * 0.86) * S.long, h = Math.max(0.004, prof(t) * S.high / 2), w = Math.max(0.003, prof(t) * S.wide), row = []; for (let j = 0; j < W; j++) { const a = j / W * 6.2832, y = Math.sin(a), x = Math.cos(a), c = y > 0.45 ? S.c[0] : y < -0.45 ? S.c[2] : S.c[1], bar = S.bar && (Math.abs(t - 0.24) < 0.06 || Math.abs(t - 0.56) < 0.07) ? S.bar : c; const l = Math.hypot(x / w, y / h); row.push({ p: [x * w, y * h, z], n: [x / w / l, y / h / l, 0], c: bar }); } P.push(row); }
  const tri = (a, b, c) => { for (const v of [a, b, c]) mb.raw(v.p, v.n, v.c, 0); };
  for (let i = 0; i < L; i++) for (let j = 0; j < W; j++) { const k = (j + 1) % W; tri(P[i][j], P[i][k], P[i + 1][k]); tri(P[i][j], P[i + 1][k], P[i + 1][j]); }
  const fin = (pts, c) => { for (const s of [1, -1]) for (let i = 1; i < pts.length - 1; i++) for (const p of s > 0 ? [pts[0], pts[i], pts[i + 1]] : [pts[0], pts[i + 1], pts[i]]) mb.raw(p, [s, 0, 0], c, 0); }, l = S.long, h = S.high, f = S.bar || S.c[2];
  fin([[0, 0, -0.32 * l], [0, h * 0.52, -0.54 * l], [0, h * 0.06, -0.44 * l], [0, -h * 0.50, -0.54 * l]], f); fin([[0, h * 0.36, 0.20 * l], [0, h * 0.74, 0.02 * l], [0, h * 0.40, -0.22 * l]], S.c[0]); fin([[0, -h * 0.34, 0.02 * l], [0, -h * 0.64, -0.12 * l], [0, -h * 0.26, -0.20 * l]], f);
  for (const s of [-1, 1]) { mb.ball(s * S.wide * 0.78, h * 0.09, 0.33 * l, h * 0.075, h * 0.075, h * 0.075, [0.04, 0.04, 0.05], 0, 4, 6); }
  return mb.finish();
}
const paint = (mb, S, col, k = 1, tag = 0) => { for (const q of S.I) { const p = [S.P[q * 3] * k, S.P[q * 3 + 1] * k, S.P[q * 3 + 2] * k], n = [S.N[q * 3], S.N[q * 3 + 1], S.N[q * 3 + 2]], c = col(p, n), f = 0.6 + 0.4 * S.A[q]; mb.raw(p, n, [c[0] * f, c[1] * f, c[2] * f], tag); } };
function buildTurtle() {
  const mb = new MB(), shell = lift((x, y, z) => smax(ball(x, y - 0.02, z, 0.46, 0.21, 0.56) + 0.012 * Math.sin(x * 21) * Math.sin(z * 17), -(y + 0.06), 0.05), [-0.6, -0.2, -0.7, 0.6, 0.35, 0.7], 0.062, 0.2);
  paint(mb, shell, (p, n) => { const cell = Math.sin(p[0] * 12.5) * Math.sin(p[2] * 10.5 + 1); return n[1] < -0.2 ? [0.86, 0.78, 0.52] : Math.abs(cell) < 0.22 ? [0.52, 0.48, 0.24] : [0.24, 0.27, 0.12]; });
  mb.ball(0, 0.0, 0.70, 0.105, 0.09, 0.15, [0.42, 0.44, 0.24], 0, 6, 9); mb.limb([0, -0.02, 0.45], [0, -0.01, 0.62], 0.085, 0.075, [0.52, 0.52, 0.32], 8); for (const s of [-1, 1]) { mb.ball(s * 0.085, 0.025, 0.755, 0.018, 0.022, 0.022, [0.03, 0.03, 0.03], 0, 4, 6); mb.ball(s * 0.30, -0.05, -0.52, 0.09, 0.022, 0.19, [0.40, 0.42, 0.22], 0, 4, 8); }
  return mb.finish();
}
const buildFlipper = () => { const mb = new MB(), f = lift((x, y, z) => smax(ball(x - 0.30, y, z + 0.10 * x * x * 4, 0.34, 0.032, 0.115), -(x + 0.02), 0.02), [-0.05, -0.08, -0.4, 0.75, 0.08, 0.25], 0.045, 0.1); paint(mb, f, (p) => (Math.sin(p[0] * 40) * Math.sin(p[2] * 46) > 0.3 ? [0.55, 0.55, 0.34] : [0.36, 0.39, 0.20])); return mb.finish(); };
// a round thing given by its outline: at(u 0..1 from the middle out, a round it) -> a point. Drawn on both sides, each with its own colour
function round(mb, at, nu, na, col, inner, tag = 0) {
  const nrm = (u, a) => { const e = 0.02, p = at(Math.max(0.001, u - e), a), q = at(Math.min(1, u + e), a), r = at(Math.max(u, 0.05), a - 0.05), t = at(Math.max(u, 0.05), a + 0.05), A = q.map((v, i) => v - p[i]), B = t.map((v, i) => v - r[i]), n = [B[1] * A[2] - B[2] * A[1], B[2] * A[0] - B[0] * A[2], B[0] * A[1] - B[1] * A[0]], l = Math.hypot(...n) || 1; return n.map((v) => v / l); };
  const V = []; for (let i = 0; i <= nu; i++) for (let j = 0; j < na; j++) { const u = i / nu, a = j / na * 6.28319; V.push({ p: at(u, a), n: nrm(u, a), c: col(u, a), k: inner(u, a) }); }
  const T = (x, y, z) => { for (const v of [x, y, z]) mb.raw(v.p, v.n, v.c, tag); for (const v of [x, z, y]) mb.raw(v.p.map((q, i) => q - v.n[i] * 0.006), v.n.map((q) => -q), v.k, tag); };
  for (let i = 0; i < nu; i++) for (let j = 0; j < na; j++) { const k = (j + 1) % na, x = V[i * na + j], y = V[i * na + k], z = V[(i + 1) * na + k], w = V[(i + 1) * na + j]; if (i) T(x, y, z); T(x, z, w); }
}
function buildJelly() {      // a bell and its threads: lit from within
  const mb = new MB(); round(mb, (u, a) => { const t = u * 1.72, r = 0.25 * Math.sin(t) * (1 + 0.045 * u * u * Math.cos(a * 12)), y = 0.19 * Math.cos(t) - (u > 0.9 ? 0.03 * Math.sin(a * 12) ** 2 : 0); return [Math.cos(a) * r, y, Math.sin(a) * r]; }, 9, 36, (u, a) => { const rib = 0.75 + 0.25 * Math.cos(a * 12); return [0.20 + 0.22 * u * rib, 0.38 + 0.25 * u * rib, 0.62 + 0.20 * u]; }, () => [0.30, 0.34, 0.62], -0.42);
  for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.4; mb.ball(Math.cos(a) * 0.075, 0.08, Math.sin(a) * 0.075, 0.045, 0.03, 0.045, [0.85, 0.50, 0.75], -0.5, 5, 8); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, r = i % 3 ? 0.225 : 0.07, n = i % 3 ? 6 : 4; let p = [Math.cos(a) * r, i % 3 ? -0.04 : 0.02, Math.sin(a) * r]; for (let k = 0; k < n; k++) { const q = [p[0] + Math.sin(k * 1.3 + i) * 0.022, p[1] - 0.12, p[2] + Math.cos(k * 1.1 + i * 2) * 0.022]; mb.limb(p, q, i % 3 ? 0.005 : 0.018 * (1 - k * 0.2), i % 3 ? 0.004 : 0.014 * (1 - k * 0.2), [0.42, 0.42, 0.70], i % 3 ? 3 : 5, -0.35, -0.25); p = q; } } return mb.finish();
}
// a scallop: two ribbed valves on a hinge at the back, and between them, when it is open, the pearl's bed
function clamOf(open) {
  const mb = new MB(), fan = (up, tip) => { const c = Math.cos(tip), s = Math.sin(tip); return (u, a) => { const back = Math.max(0, -Math.cos(a)), r = u * (0.21 - 0.05 * back * back) * (1 + (u > 0.7 ? 0.05 * Math.cos(a * 22) : 0)), x = Math.sin(a) * r, z = 0.17 + Math.cos(a) * r, y = 0.075 * (1 - u * u) + 0.007 * u * Math.cos(a * 22); return [x, up * (y * c + z * s) + 0.045, z * c - y * s]; }; };
  const out = (u, a) => { const b = 0.72 + 0.28 * Math.cos(a * 22), g = 0.85 + 0.15 * Math.cos(u * 26); return [0.70 * b * g, 0.40 * b * g, 0.34 * b * g]; }, inn = (u) => [0.95, 0.88 - 0.12 * u, 0.86 - 0.08 * u];
  round(mb, fan(1, open ? 0.95 : 0.06), 5, 44, inn, out); { const f = fan(1, 0.06), g = (u, a) => { const p = f(u, -a); return [p[0], 0.085 - p[1], p[2]]; }; round(mb, g, 5, 44, inn, out); }
  if (open) mb.ball(0, 0.075, 0.18, 0.055, 0.03, 0.05, [0.92, 0.72, 0.70], 0, 5, 9); return mb.finish();
}
function buildChest() { const mb = new MB(), W = [0.33, 0.24, 0.16], I = [0.30, 0.31, 0.30]; mb.box(0, 0.20, 0, 0.84, 0.44, 0.52, W); mb.box(0, 0.47, 0, 0.90, 0.12, 0.58, [0.28, 0.20, 0.13]); for (const x of [-0.30, 0.30]) { mb.box(x, 0.27, 0, 0.07, 0.56, 0.60, I); } mb.box(0, 0.38, 0.28, 0.14, 0.16, 0.05, [0.72, 0.56, 0.20]); return mb.finish(); }

export function createSeabed(Q) {
  const { X, H, sound } = Q, { R, toast, S } = X, B = X.beyond, Z = { pearls: 0, live: new Map() }, taken = new Set(), schools = [], jellies = [];
  let mesh = null, look = 0, turtle = null; const at = { x: 0, z: 0, y: 0 }, deepAt = (x, z) => WATER_Y - X.groundY(x, z), seed = (B?.seed || 7) | 0;
  const hash = (i, j, s) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s + seed, 974634777) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const make = () => { mesh = { fish: SORTS.map((s) => R.mesh(buildFish(s))), turtle: R.mesh(buildTurtle()), flipper: R.mesh(buildFlipper()), jelly: R.mesh(buildJelly()), clam: R.mesh(clamOf(false)), open: R.mesh(clamOf(true)), chest: R.mesh(buildChest()) }; };
  // deep water some way off, for a school to be in
  function water(r0, r1, least) { for (let t = 0; t < 14; t++) { const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0), x = H.x + Math.cos(a) * r, z = H.z + Math.sin(a) * r; if (deepAt(x, z) > least) return [x, z]; } return null; }
  function treasure() {
    const ci = Math.floor(H.x / CELL), cj = Math.floor(H.z / CELL), want = new Set();
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      const key = i + ',' + j; want.add(key); if (Z.live.has(key)) continue; const L = []; Z.live.set(key, L); const u = hash(i, j, 11), n = u < 0.62 ? 1 + (hash(i, j, 12) < 0.35 ? 1 : 0) : 0;
      for (let k = 0; k < n; k++) { const id = key + '/' + k; if (taken.has(id)) continue; const x = (i + 0.15 + 0.7 * hash(i, j, 21 + k)) * CELL, z = (j + 0.15 + 0.7 * hash(i, j, 31 + k)) * CELL, y = X.groundY(x, z), deep = WATER_Y - y; if (deep < 2.4) continue; const chest = k === 0 && deep > 4.2 && hash(i, j, 41) < 0.24; L.push(lay(id, x, y, z, chest, hash(i, j, 51 + k))); }
    }
    for (const [key, L] of Z.live) if (!want.has(key)) { for (const t of L) drop(t); Z.live.delete(key); }
  }
  function drop(t) { t.gone = true; const i = Q.things.indexOf(t); if (i >= 0) Q.things.splice(i, 1); t.obj?.destroy?.(); }
  function lay(id, x, y, z, chest, r) {
    const t = Q.add({ x, z, y, r: 0, mesh: chest ? mesh.chest : mesh.clam, noShadow: true, use: { label: chest ? 'Open' : 'Take', icon: 'hand', r: 1.9, when: () => H.y - y < 1.6, act: () => (chest ? open(t, id, r) : pearl(t, id, r)) } }); t.obj.set(M.trs(x, y + (chest ? -0.08 : 0.02), z, r * 6.283), null); return t;
  }
  function pearl(t, id, r) {
    taken.add(id); t.use = null; t.mesh = mesh.open; t.count = undefined; sound.sfx('item'); Z.pearls++; const fine = r > 0.86, mon = fine ? 24 : 7 + Math.floor(r * 6); H.mon += mon; Q.path.gain(fine ? 10 : 4); for (let i = 0; i < 6; i++) Q.fxAdd('puff', { x: t.x, y: t.y + 0.2, z: t.z, vx: (Math.random() - 0.5) * 0.5, vz: (Math.random() - 0.5) * 0.5, vy: 1 + Math.random(), g: -0.2, life: 1.2, s: 0.04, col: [0.8, 1, 1.1] });
    const was = lungs(Z.pearls - 1), now = lungs(Z.pearls); if (now > was) { Q.swim.lung = now; toast(`${Z.pearls} pearls. You have learned to breathe as the pearl divers do, and can stay down longer.`); } else toast(fine ? `A black pearl, perfectly round. Worth ${mon} mon.` : Z.pearls === 1 ? `A pearl. Worth ${mon} mon, and divers say the more you find, the longer you can stay.` : `A pearl, worth ${mon} mon.`); X.persist();
  }
  function open(t, id, r) {
    taken.add(id); sound.sfx('door'); const mon = 30 + Math.floor(r * 55), what = r < 0.34 ? 'ward' : r < 0.67 ? 'rice' : 'timber', n = what === 'ward' ? 1 : 3, got = Q.pack.add(what, n, true); H.mon += mon; Q.path.gain(16); sound.sfx('coin'); t.use = null; toast(`A strongbox from a boat that did not come home: ${mon} mon${got ? `, and ${got} ${got > 1 ? Q.pack.plural(what) : Q.pack.ITEMS[what]?.name?.toLowerCase() || what}` : ''}.`); X.persist();
  }
  const lungs = (n) => (n >= 30 ? 2.4 : n >= 15 ? 1.9 : n >= 6 ? 1.45 : 1);

  Z.step = (dt) => {
    if (Q.room || !B) return; if ((look -= dt) > 0) return; look = 0.8; const deep = Q.swim.on || deepAt(H.x, H.z) > 1.0; Z.awake = deep; if (!deep || Q.ice > 0.6) { if (schools.length && !deep) schools.length = 0; return; } if (!mesh) make(); treasure();
    for (let i = schools.length - 1; i >= 0; i--) if (Math.hypot(schools[i].x - H.x, schools[i].z - H.z) > 44) { for (const f of schools[i].L) f.obj.destroy?.(); schools.splice(i, 1); }
    B.parts(H.x, H.z, P); const sea = P[1] > 0.3, most = X.level() > 1 ? 4 : 2;
    if (schools.length < most) { const w = water(schools.length ? 9 : 6, schools.length ? 24 : 12, 2.2); if (w) { const k = sea ? Math.floor(Math.random() * SORTS.length) : Math.random() < 0.6 ? 1 : 4, T = SORTS[k], floor = X.groundY(w[0], w[1]); schools.push({ k, T, x: w[0], z: w[1], y: Math.min(WATER_Y - 0.8, floor + 0.8 + Math.random() * Math.max(0.2, WATER_Y - floor - 2)), yaw: Math.random() * 6.28, turn: 0, t: Math.random() * 9, L: Array.from({ length: Math.round(T.many * (X.level() > 1 ? 1 : 0.6)) }, (_, i) => ({ a: i * 2.4, r: Math.sqrt((i + 0.5) / T.many), h: (Math.random() - 0.5), ph: Math.random() * 6.28, s: 0.8 + Math.random() * 0.4, x: w[0], z: w[1], y: floor + 1, vx: 0, vy: 0, vz: 0, yaw: 0, obj: R.object() })) }); } }
    if (sea && !turtle && Math.random() < 0.06) { const w = water(14, 26, 3.5); if (w) turtle = { x: w[0], z: w[1], y: WATER_Y - 2, yaw: Math.random() * 6.28, t: 0, obj: R.object(), arm: [R.object(), R.object()] }; } if (turtle && Math.hypot(turtle.x - H.x, turtle.z - H.z) > 50) turtle = null;
    const dark = S.nightF > 0.5; if (sea && dark && jellies.length < (X.level() > 1 ? 9 : 5)) { const w = water(6, 24, 3); if (w) jellies.push({ x: w[0], z: w[1], y: WATER_Y - 1.2 - Math.random() * 3, ph: Math.random() * 6.28, s: 0.7 + Math.random() * 0.8, obj: R.object() }); } for (let i = jellies.length - 1; i >= 0; i--) if (!dark || Math.hypot(jellies[i].x - H.x, jellies[i].z - H.z) > 36) jellies.splice(i, 1);
  };
  const P = new Float32Array(9), D3 = (x, y, z, yaw, pit, s) => { const c = Math.cos(yaw), q = Math.sin(yaw), p = Math.cos(pit), r = Math.sin(pit); return new Float32Array([c * s, 0, -q * s, 0, q * r * s, p * s, c * r * s, 0, q * p * s, -r * s, c * p * s, 0, x, y, z, 1]); };
  Z.draw = (dt, opaque) => {
    if (!mesh || Q.room || !Z.awake) return; dt = Math.min(dt, 0.06);
    for (const c of schools) {
      c.t += dt; const T = c.T, dx = c.x - H.x, dz = c.z - H.z, d = Math.hypot(dx, dz), fear = Q.swim.on && d < 3.6 ? 1 - d / 3.6 : 0; c.turn += ((Math.sin(c.t * 0.37 + c.k) * 0.5 + (d > 13 ? Q.angDiff(Math.atan2(-dx, -dz), c.yaw) * 0.8 : 0)) - c.turn) * dt; c.yaw += c.turn * dt * 1.4;
      const v = T.v * (1 + fear * 1.4), nx = c.x + Math.sin(c.yaw) * v * dt, nz = c.z + Math.cos(c.yaw) * v * dt, fl = X.groundY(nx, nz); if (WATER_Y - fl > 1.8) { c.x = nx; c.z = nz; } else c.yaw += dt * 1.8; const lo = fl + 0.55, hi = WATER_Y - 0.55; c.y += (clamp(c.y + Math.sin(c.t * 0.23) * 0.3, lo, Math.max(lo, hi)) - c.y) * dt * 1.5;
      for (const f of c.L) {
        const a = f.a + c.t * 0.14, r = f.r * T.spread, tx = c.x + Math.cos(a) * r, tz = c.z + Math.sin(a) * r, ty = c.y + f.h * T.spread * 0.7 + Math.sin(c.t * 0.9 + f.ph) * 0.08; let ax = (tx - f.x) * 1.5, ay = (ty - f.y) * 1.5, az = (tz - f.z) * 1.5; const ex = f.x - H.x, ey = f.y - H.y - 0.9, ez = f.z - H.z, e = Math.hypot(ex, ey, ez); if (e < 1.9) { const k = (1.9 - e) * 9 / (e + 0.1); ax += ex * k; ay += ey * k * 0.6; az += ez * k; }
        ax += Math.sin(c.yaw) * v; az += Math.cos(c.yaw) * v; const k = Math.min(1, dt * 3.2); f.vx += (ax - f.vx) * k; f.vy += (ay - f.vy) * k; f.vz += (az - f.vz) * k; const s = Math.hypot(f.vx, f.vz), top = T.v * 3.4; if (s > top) { f.vx *= top / s; f.vz *= top / s; } f.x += f.vx * dt; f.y = Math.min(WATER_Y - 0.25, f.y + f.vy * dt); f.z += f.vz * dt;
        f.yaw += Q.angDiff(Math.atan2(f.vx, f.vz), f.yaw) * Math.min(1, dt * 6); f.ph += dt * (5 + s * 7); f.obj.set(D3(f.x, f.y, f.z, f.yaw, clamp(-f.vy * 0.35, -0.6, 0.6), f.s), null, 1, 0, 0.018 + Math.min(0.04, s * 0.014), f.ph); opaque.push({ mesh: mesh.fish[c.k], obj: f.obj, count: mesh.fish[c.k].count, noShadow: true });
      }
    }
    if (turtle) { const t = turtle; t.t += dt; t.yaw += Math.sin(t.t * 0.21) * dt * 0.22; const nx = t.x + Math.sin(t.yaw) * dt * 0.75, nz = t.z + Math.cos(t.yaw) * dt * 0.75, fl = X.groundY(nx, nz); if (WATER_Y - fl > 2.2) { t.x = nx; t.z = nz; } else t.yaw += dt; const want = Math.max(fl + 0.9, WATER_Y - 1.7 + Math.sin(t.t * 0.17) * 1.3), vy = clamp((want - t.y) * 0.5, -0.4, 0.4); t.y = Math.min(WATER_Y - 0.25, t.y + vy * dt); const m = D3(t.x, t.y, t.z, t.yaw, -vy * 0.7, 1.0); t.obj.set(m, null); opaque.push({ mesh: mesh.turtle, obj: t.obj, count: mesh.turtle.count }); const beat = Math.sin(t.t * 1.5) * 0.55 + 0.1; for (const s of [-1, 1]) { const c = Math.cos(beat), q = Math.sin(beat), r = s > 0 ? new Float32Array([c, -q, 0, 0, q, c, 0, 0, 0, 0, 1, 0, 0.34, 0, 0.34, 1]) : new Float32Array([-c, -q, 0, 0, q * -1, c, 0, 0, 0, 0, -1, 0, -0.34, 0, 0.34, 1]); t.arm[s > 0 ? 0 : 1].set(M.mul(m, r), null); opaque.push({ mesh: mesh.flipper, obj: t.arm[s > 0 ? 0 : 1], count: mesh.flipper.count }); } }
    for (const j of jellies) { j.ph += dt * 1.6; const b = Math.sin(j.ph), w = j.s * (1 + 0.14 * b), h = j.s * (1 - 0.16 * b), up = Math.max(0, Math.cos(j.ph)) * 0.32 - 0.10; j.y = clamp(j.y + up * dt, X.groundY(j.x, j.z) + 1.1, WATER_Y - 0.5); const m = M.trs(j.x, j.y, j.z, j.ph * 0.05); for (let k = 0; k < 3; k++) { m[k] *= w; m[4 + k] *= h; m[8 + k] *= w; } j.obj.set(m, null); opaque.push({ mesh: mesh.jelly, obj: j.obj, count: mesh.jelly.count, noShadow: true }); }
  };
  Z.save = () => (Z.pearls || taken.size ? { p: Z.pearls, t: [...taken].slice(-400) } : undefined);
  Z.load = (d) => { taken.clear(); Z.pearls = 0; if (d && typeof d === 'object') { Z.pearls = Math.max(0, Math.min(9999, d.p | 0)); if (Array.isArray(d.t)) for (const k of d.t) if (typeof k === 'string' && k.length < 24) taken.add(k); } Q.swim.lung = lungs(Z.pearls); for (const L of Z.live.values()) for (const t of L) drop(t); Z.live.clear(); };
  Z.schools = schools;
  Z.peek = () => { const d = (o) => Math.hypot(o.x - H.x, o.z - H.z), L = schools.map((c) => ({ n: 's' + c.k, x: c.L[0].x, y: c.L[0].y, z: c.L[0].z, yaw: c.L[0].yaw, r: 2.2, d: d(c) })); if (turtle) L.push({ n: 'turtle', x: turtle.x, y: turtle.y, z: turtle.z, yaw: turtle.yaw, r: 3, d: d(turtle) }); if (jellies[0]) L.push({ n: 'jelly', x: jellies[0].x, y: jellies[0].y, z: jellies[0].z, yaw: 0, r: 2.5, d: d(jellies[0]) }); for (const t of [...Z.live.values()].flat()) L.push({ n: t.mesh === mesh.chest ? 'chest' : 'clam', x: t.x, y: t.y + 0.2, z: t.z, yaw: 0, r: 2.6, d: d(t) }); return L; };      // (for tests)
  return Z;
}
