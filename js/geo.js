// Math, terrain, mesh building and the structure kit.
// Units: 1 world unit = 1 m. Villager height 1.6 m. Doorway clearance 2.0 x 1.1 m.

import { eroded } from './atmos.js';
export const N = 120;            // playable area is N x N metres
export const WATER_Y = -0.38;
export const VERT = 10;         // floats per vertex: pos3 normal3 color3 sway1

// ---------- math (column-major mat4) ----------
export const M = {
  ident() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  trs(x, y, z, yaw) {
    const m = M.ident(), c = Math.cos(yaw), s = Math.sin(yaw);
    m[0] = c; m[2] = -s; m[8] = s; m[10] = c; m[12] = x; m[13] = y; m[14] = z; return m;
  },
  persp(fovy, asp, n, f) {
    const t = 1 / Math.tan(fovy / 2), m = new Float32Array(16);
    m[0] = t / asp; m[5] = t; m[10] = f / (n - f); m[11] = -1; m[14] = n * f / (n - f); return m;
  },
  ortho(l, r, b, t, n, f) {
    const m = M.ident();
    m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = 1 / (n - f);
    m[12] = (l + r) / (l - r); m[13] = (t + b) / (b - t); m[14] = n / (n - f); return m;
  },
  lookAt(e, c, up) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
    let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    const m = M.ident();
    m[0] = xx; m[4] = xy; m[8] = xz; m[1] = yx; m[5] = yy; m[9] = yz; m[2] = zx; m[6] = zy; m[10] = zz;
    m[12] = -(xx * e[0] + xy * e[1] + xz * e[2]);
    m[13] = -(yx * e[0] + yy * e[1] + yz * e[2]);
    m[14] = -(zx * e[0] + zy * e[1] + zz * e[2]);
    return m;
  },
  xf(m, x, y, z) {
    return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
  },
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
function h2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h2(xi, yi), h2(xi + 1, yi), u), lerp(h2(xi, yi + 1), h2(xi + 1, yi + 1), u), v);
}

// ---------- terrain ----------
// Geography: a river with a wide pool, a pond in the east that drains to it by a
// stream, a flat-topped hill in the west, a road in from the south, and a ring
// of mountains with passes where the river and the road leave the valley.
//
// The home valley is Kawabe. Beyond the far road lie other valleys (js/lands.js): each is the same kind of place, laid out
// differently, from a card kept in the browser. The card is read once, as the page loads, and everything below is drawn
// from it. With no card this is Kawabe, exactly as it has always been. All positions in a card are fractions of the ground.
const HOME = { grove: [0.74, 0.52], rc: 0.38, ra: [6.5, 2.5, 5], rf: [0.085, 0.21, 0.034], rp: [0.4, 1.3, 2.0], pool: 0.6, road: 0.62, ponds: [[0.76, 0.22, 5.5], [0.14, 0.70, 4.8]], mids: [[0.58, 0.27, 0.31], [0.24, 0.66, 0.62]],
  hills: [[0.15, 0.28, 4.2, 9], [0.84, 0.74, 5.0, 10]], terraces: [[0.585, 0.125, 5.6, 14], [0.185, 0.865, 5.0, 13], [0.88, 0.44, 5.4, 13], [0.21, 0.46, 4.2, 10]],
  spur: { a: [1 + 4 / 120, 0.585], b: [0.80, 0.60], h: 6.2, w: 4.6 }, gorge: [36, 20], edge: 3.6, ox: 0, oz: 0, relief: 1 };
function readLand() { try { const id = localStorage.getItem('kawabe-land'); if (!id) return null; const one = JSON.parse(localStorage.getItem('kawabe-lands') || '{}')[id]; return one && one.geo && Array.isArray(one.geo.hills) ? one : null; } catch { return null; } }
export const LAND = typeof localStorage !== 'undefined' ? readLand() : null;      // null at home
const L = LAND ? LAND.geo : HOME;
// Kinds of valley beyond the pass (a card's `biome`): each grows its own trees in place of some of the usual ones and tints its ground.
// A card without one, and Kawabe itself, grow exactly what they always did.
export const BIOMES = ['maple', 'ginkgo', 'cedar', 'birch', 'bamboo'];
export const BIOME = LAND && BIOMES.includes(LAND.biome) ? LAND.biome : null;
const TINT = BIOME ? { maple: [1.06, 0.98, 0.90], ginkgo: [1.06, 1.04, 0.86], cedar: [0.84, 0.94, 0.90], birch: [1.02, 1.05, 1.0], bamboo: [1.0, 1.05, 0.88] }[BIOME] : null;
export const POOL_Z = N * L.pool, ROAD_F = L.road;
export function riverX(z) { return N * L.rc + L.ra[0] * Math.sin(z * L.rf[0] + L.rp[0]) + L.ra[1] * Math.sin(z * L.rf[1] + L.rp[1]) + L.ra[2] * Math.sin(z * L.rf[2] + L.rp[2]); }
export function riverWiden(z) { const t = (z - N * L.pool) / 7; return 2.2 * Math.exp(-t * t); }
export function roadX(z) { return N * L.road + 0.5 + 2.2 * Math.sin(z * 0.11 + 0.5); }
export function roadDist(x, z) { return z < N - 15 ? 99 : Math.abs(x - roadX(z)) + Math.max(0, N - 11 - z) * 0.6; }
// two ponds, one each side of the river, each draining to it by a stream
export const POND = { x: N * L.ponds[0][0], z: N * L.ponds[0][1], r: L.ponds[0][2] }, POND2 = { x: N * L.ponds[1][0], z: N * L.ponds[1][1], r: L.ponds[1][2] }, PONDS = [POND, POND2];
const STREAM = [[POND.x, POND.z], [N * L.mids[0][0], N * L.mids[0][1]], [riverX(N * L.mids[0][2]), N * L.mids[0][2]]];
const STREAM2 = [[POND2.x, POND2.z], [N * L.mids[1][0], N * L.mids[1][1]], [riverX(N * L.mids[1][2]), N * L.mids[1][2]]];
// flat-topped hills: x, z, height, spread
export const HILLS = L.hills.map(h => [N * h[0], N * h[1], h[2], h[3]]);
function segDist(px, pz, a, b) {
  const vx = b[0] - a[0], vz = b[1] - a[1], t = clamp(((px - a[0]) * vx + (pz - a[1]) * vz) / (vx * vx + vz * vz), 0, 1);
  return Math.hypot(px - a[0] - vx * t, pz - a[1] - vz * t);
}
// distance to the nearest water feature, on a scale where 2.3 is the edge of the deep channel
export function riverDist(x, z) {
  const rx = riverX(z);
  let d = Math.abs(x - rx) - 2.3 - riverWiden(z);
  if (LAND) {                                                                  // another valley: its ponds and streams may lie anywhere
    if (Math.abs(x - POND.x) < 60 && Math.abs(z - POND.z) < 60) d = Math.min(d, segDist(x, z, STREAM[0], STREAM[1]) + 0.9, segDist(x, z, STREAM[1], STREAM[2]) + 0.9, Math.hypot(x - POND.x, z - POND.z) - POND.r);
    if (Math.abs(x - POND2.x) < 60 && Math.abs(z - POND2.z) < 60) d = Math.min(d, segDist(x, z, STREAM2[0], STREAM2[1]) + 0.9, segDist(x, z, STREAM2[1], STREAM2[2]) + 0.9, Math.hypot(x - POND2.x, z - POND2.z) - POND2.r);
  }
  else if (x > rx) { if (z < N * 0.45) d = Math.min(d, segDist(x, z, STREAM[0], STREAM[1]) + 0.9, segDist(x, z, STREAM[1], STREAM[2]) + 0.9, Math.hypot(x - POND.x, z - POND.z) - POND.r); }
  else if (z > N * 0.45) d = Math.min(d, segDist(x, z, STREAM2[0], STREAM2[1]) + 0.9, segDist(x, z, STREAM2[1], STREAM2[2]) + 0.9, Math.hypot(x - POND2.x, z - POND2.z) - POND2.r);
  return d + 2.3;
}
// Relief beyond the two hills. Broad rises cut into terraces, as hill farmers cut them (x, z, height, spread); the foot of the
// mountains stepping up all round the valley; and in the north the river runs in a gorge between rock shoulders.
export const TERRACES = L.terraces.map(t => [N * t[0], N * t[1], t[2], t[3]]);
// a rocky spur that runs in from the eastern mountains: from, to, height at the root, half-width
export const SPUR = L.spur ? { a: [N * L.spur.a[0], N * L.spur.a[1]], b: [N * L.spur.b[0], N * L.spur.b[1]], h: L.spur.h, w: L.spur.w } : { a: [N + 40, 0], b: [N + 41, 0], h: 0, w: 1 };
export const STEP = 0.45;                                    // the height of one terrace
const stepped = (t) => { const k = t / STEP, f = k - Math.floor(k); return (Math.floor(k) + sstep(0.5, 1, f)) * STEP; };      // half of each step is level ground, half the bank up to the next
// how much the terraced ground rises here, before it is cut into steps; hill is how far up one of the two hills this is (their tops stay level)
export function riseAt(x, z, hill = 0) {
  let rise = 0;
  for (const [tx, tz, amp, sg] of TERRACES) { const dx = x - tx, dz = z - tz, q = dx * dx + dz * dz; if (q < sg * sg * 10) rise += amp * Math.exp(-q / (2 * sg * sg)); }
  if (LAND) rise *= 1 - hill;                                                 // in a valley laid out by number, a rise may lie near a hill: the hilltop stays level
  const edge = Math.min(x, z, N - x, N - z);
  if (edge < 20) rise += L.edge * sstep(20, 0, edge) * sstep(6, 18, Math.abs(x - riverX(z))) * (z > N - 26 ? sstep(4, 12, Math.abs(x - roadX(z))) : 1) * (1 - hill);
  return rise;
}
// how far up the eastern spur this is: 1 on the crest at its root, 0 away from it
export function spurAt(x, z) {
  const ax = SPUR.a[0], az = SPUR.a[1], vx = SPUR.b[0] - ax, vz = SPUR.b[1] - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1.2), d = Math.hypot(x - ax - vx * t, z - az - vz * t);
  return d < SPUR.w * 3 ? (1 - sstep(0.15, 1.1, t)) * Math.exp(-d * d / (2 * SPUR.w * SPUR.w)) : 0;
}
const hillAt = (x, z) => { let k = 0; for (const [hx, hz, , sg] of HILLS) { const dx = x - hx, dz = z - hz, q = dx * dx + dz * dz; if (q < sg * sg * 12) k = Math.max(k, Math.min(1, 1.35 * Math.exp(-q / (2 * sg * sg)))); } return k; };
const rimAt = (x, z) => { const out = Math.hypot(Math.max(0, -x, x - N), Math.max(0, -z, z - N)), r = 1 - Math.abs(2 * vnoise(x * 0.018 + 31, z * 0.018 + 17) - 1); return sstep(6, 100, out) * (9 + 50 * r * r + 9 * vnoise(x * 0.07 + 2, z * 0.07 + 9)); };
// (worn = false: the mountains before the rain. What is planted where is decided on that, so the valley's own trees and stones stay where they always were.)
// The marshes and the grain fields: found once from the lie of the land (level, clear of road and hills, the marshes low and near water). heightAt levels the marshes a
// little, so that pools can stand in them; nothing else moves.
let patchList = null, finding = false;
export function patches() {
  if (patchList) return patchList; finding = true; const out = { swamps: [], fields: [] };
  const spot = (r, ok, score) => { let best = null; for (let z = 10; z < N - 10; z += 3) for (let x = 10; x < N - 10; x += 3) { const d = riverDist(x, z); if (!ok(x, z, d)) continue; if (Math.abs(x - roadX(z)) < 16 && z > N - 30) continue; if (HILLS.some(h => Math.hypot(x - h[0], z - h[1]) < h[3] + r + 2)) continue; if ([...out.swamps, ...out.fields].some(p => Math.hypot(x - p.x, z - p.z) < p.r + r + 8)) continue;
    let lo = 99, hi = -99; for (let i = 0; i < 8; i++) { const a = i * 0.785, y = heightAt(x + Math.cos(a) * r, z + Math.sin(a) * r); lo = Math.min(lo, y); hi = Math.max(hi, y); } const q = score(x, z, d, hi - lo); if (q != null && (!best || q < best.q)) best = { x, z, r, q, y: heightAt(x, z) }; } return best; };
  for (let i = 0; i < 2; i++) { const p = spot(8, (x, z, d) => d > 9 && d < 30 && roadDist(x, z) > 9, (x, z, d, range) => (range < 1.7 ? heightAt(x, z) + range * 1.5 + d * 0.02 : null)); if (p) out.swamps.push(p); }
  for (let i = 0; i < 2; i++) { const p = spot(6.5, (x, z, d) => d > 9 && roadDist(x, z) > 4.5, (x, z, d, range) => (range < 1.5 ? range + Math.abs(x - roadX(z)) * 0.012 + Math.abs(z - (N - 40)) * 0.006 : null)); if (p) out.fields.push(p); }
  finding = false; return (patchList = out);
}
export const inPatch = (list, x, z, soft = 0.3) => { let k = 0; for (const p of list) k = Math.max(k, 1 - sstep(p.r * (1 - soft), p.r * 1.12, Math.hypot(x - p.x, z - p.z))); return k; };

// Past the valley's own square the land is worked out by js/beyond.js, from the world's seed, and it has no edge. Inside the square nothing changes.
let BEYOND = null;
export function setBeyond(b) { BEYOND = b; }
export function heightAt(x, z, worn = true) { return BEYOND ? BEYOND.height(x, z, worn) : homeHeight(x, z, worn); }
export function homeHeight(x, z, worn = true) {
  let base = 0.75 + 2.3 * L.relief * vnoise(x * 0.045 + 3.1 + L.ox, z * 0.045 + 7.7 + L.oz) + 0.9 * vnoise(x * 0.11 + 11 + L.ox, z * 0.11 + 5 + L.oz) + 0.12 * vnoise(x * 0.6, z * 0.6), hill = 0;
  for (const [hx, hz, amp, sg] of HILLS) { const dx = x - hx, dz = z - hz, q = dx * dx + dz * dz; if (q < sg * sg * 12) { const k = Math.min(1, 1.35 * Math.exp(-q / (2 * sg * sg))); base += amp * k; hill = Math.max(hill, k); } }   // hills with level tops
  base += stepped(riseAt(x, z, hill));
  const gz = L.gorge; if (gz && (gz[0] > gz[1] ? z < gz[0] : z > gz[0])) { const rd = Math.abs(x - riverX(z)) - riverWiden(z); if (rd < 24) base += 4.2 * sstep(gz[0], gz[1], z) * sstep(4.2, 7.2, rd) * (1 - sstep(10, 24, rd)) * (LAND ? 1 - hill : 1); }      // the gorge: a cliff to the water, a long slope away from it
  base += SPUR.h * spurAt(x, z) * (0.82 + 0.36 * vnoise(x * 0.35 + 7, z * 0.35 + 3)) * (LAND ? 1 - hill : 1);      // the spur: highest at its root, a narrow crest, steep on both sides
  // a valley laid out by number has one sure crossing: there the ground comes down low and easy to the water on both banks, so that a bridge can stand
  if (LAND && L.cross != null) { const dz = Math.abs(z - L.cross); if (dz < 16) { const rd = Math.abs(x - riverX(z)); if (rd < 24) { const w = sstep(16, 6, dz) * sstep(24, 10, rd) * (1 - hill); base = lerp(base, Math.min(base, 1.45 + 0.5 * vnoise(x * 0.11 + 3, z * 0.11 + 8)), w); } } }
  const out = Math.hypot(Math.max(0, -x, x - N), Math.max(0, -z, z - N));
  if (out > 6) {                                                                 // mountain rim
    const m = sstep(6, 100, out), r = 1 - Math.abs(2 * vnoise(x * 0.018 + 31, z * 0.018 + 17) - 1);
    const open = worn ? Math.max(0, Math.min(1, (out - 14) / 96)) : 0, wind = open * 17 * (vnoise(z * 0.021 + 5, x * 0.004 + 9) - 0.5), wide = open * (0.75 + 0.6 * vnoise(x * 0.03 + 61, z * 0.03 + 7));      // (what is planted goes by the old, narrow lie)
    const pass = sstep(5 + 5 * wide, 34 + 26 * wide, Math.abs(x - riverX(z))) * (z > N ? sstep(4 + 9 * wide, 26 + 40 * wide, Math.abs(x - roadX(z) - wind)) : 1);
    base += m * (9 + 50 * r * r + 9 * vnoise(x * 0.07 + 2, z * 0.07 + 9)) * pass;
    if (worn && out > 10 && pass > 0) base += eroded(rimAt, x, z, 6.5) * sstep(10, 42, out) * pass * Math.min(1, rimAt(x, z) / 16);      // what rain has cut into it: gullies down every slope, spurs between them
  }
  if (!finding) for (const p of patches().swamps) { const k = 1 - sstep(p.r * 0.55, p.r * 1.35, Math.hypot(x - p.x, z - p.z)); if (k > 0) base = lerp(base, p.y - 0.12, k * 0.92); }
  const bank = sstep(2.3, 7.5, riverDist(x, z));
  return lerp(-1.25 + 0.25 * vnoise(x * 0.8, z * 0.8), base, bank);
}

function mix3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
export function terrainColor(x, z, y, ny) {
  const d = riverDist(x, z);
  const n1 = vnoise(x * 0.16 + 40, z * 0.16), n2 = vnoise(x * 0.9, z * 0.9 + 9), n3 = vnoise(x * 0.05 + 12, z * 0.05 + 44);
  let g = mix3([0.27, 0.37, 0.17], [0.39, 0.46, 0.21], n1);            // darker than the grass that grows on it            // meadow greens
  g = mix3(g, [0.56, 0.52, 0.32], sstep(0.55, 0.85, vnoise(x * 0.07 + 90, z * 0.07 + 20)) * 0.75); // dry straw patches
  g = mix3(g, [0.18, 0.28, 0.17], n2 * 0.3);
  if (TINT) g = [g[0] * TINT[0], g[1] * TINT[1], g[2] * TINT[2]];
  const out = Math.hypot(Math.max(0, -x, x - N), Math.max(0, -z, z - N));
  g = mix3(g, mix3([0.20, 0.33, 0.20], [0.32, 0.42, 0.22], n1), sstep(8, 30, out) * 0.85);                      // dark forest floor on the slopes
  const dirt = mix3([0.44, 0.36, 0.25], [0.52, 0.45, 0.31], n2);
  const sand = mix3([0.46, 0.42, 0.32], [0.56, 0.51, 0.39], n2);                  // damp earth at the bank
  const bed = mix3([0.36, 0.38, 0.31], [0.55, 0.54, 0.44], n2);
  const rock = mix3([0.44, 0.44, 0.46], [0.60, 0.57, 0.52], n1 * 0.6 + n2 * 0.4);
  g = mix3(g, mix3([0.56, 0.49, 0.37], [0.47, 0.40, 0.30], n2), (1 - sstep(0.9, 1.9, roadDist(x, z))) * 0.92);   // the road
  let c = mix3(sand, g, sstep(3.9, 5.4, d + n2 * 0.9));                           // sandy margins
  c = mix3(bed, c, sstep(WATER_Y - 0.2, WATER_Y + 0.22, y));
  { const p = patches(), wet = inPatch(p.swamps, x, z, 0.5), sown = inPatch(p.fields, x, z, 0.1); if (wet > 0) c = mix3(c, mix3([0.17, 0.17, 0.10], [0.25, 0.27, 0.13], n2), wet * 0.85); if (sown > 0) c = mix3(c, mix3([0.34, 0.25, 0.14], [0.42, 0.32, 0.18], n2), sown * 0.9); }      // marsh mud; turned earth
  c = mix3(dirt, c, sstep(0.62, 0.8, ny));                                        // steeper ground shows soil
  { const r = riseAt(x, z, hillAt(x, z)); if (r > STEP * 0.5 && out < 4) { const f = r / STEP - Math.floor(r / STEP); c = mix3(c, mix3([0.47, 0.42, 0.33], [0.56, 0.53, 0.46], n2), sstep(0.5, 0.62, f) * (1 - sstep(0.9, 1, f)) * 0.7); } }      // the bank of each terrace: earth and field stone
  c = mix3(rock, c, Math.max(sstep(0.52, 0.68, ny), 1 - sstep(13, 22, y + n3 * 6)));   // rock on cliffs, and everywhere above the tree line
  { const sp = spurAt(x, z); if (sp > 0.12) c = mix3(c, rock, sstep(0.16, 0.5, sp + (n2 - 0.5) * 0.2) * 0.85); }                          // bare rock along the spur
  c = mix3(c, [0.96, 0.97, 1.0], sstep(36, 44, y + n3 * 10) * sstep(0.45, 0.7, ny + 0.2));                              // snow caps
  return c;
}

// ---------- mesh builder ----------
// A mesh is a flat triangle list. Structures are built from "parts"; each part
// belongs to a construction stage and carries a key that orders it within the
// stage, so the build animation can advance a draw range part by part.
// growable float buffer: the scenery runs to millions of floats, too many for a plain array
class FBuf {
  constructor() { this.a = new Float32Array(1024); this.length = 0; }
  push(...v) { if (this.length + v.length > this.a.length) { const b = new Float32Array(Math.max(this.a.length * 2, this.length + v.length)); b.set(this.a.subarray(0, this.length)); this.a = b; } this.a.set(v, this.length); this.length += v.length; }
  view() { return this.a.subarray(0, this.length); }
}
export class MB {
  constructor() { this.parts = []; this.cur = null; this.stack = [M.ident()]; this.sw = 0; this.ao = 0; this.mats = null; this.part(0, 0); }
  // run fn with the material that belongs to this colour (if any) written into the attribute slot
  _m(col, fn) { const m = this.sw === 0 && this.mats ? this.mats.get(col) : 0; if (m) { this.sw = -m; fn(); this.sw = 0; } else fn(); }
  get T() { return this.stack[this.stack.length - 1]; }
  push(m) { this.stack.push(M.mul(this.T, m)); return this; }
  pop() { this.stack.pop(); return this; }
  part(stage, key) { this.cur = { stage, key, v: new FBuf() }; this.parts.push(this.cur); return this; }
  tri(a, b, c, col, sa = this.sw, sb = this.sw, sc = this.sw) { if (this.mute) return;
    if (this.mats && sa === 0 && sb === 0 && sc === 0) { const m = this.mats.get(col); if (m) sa = sb = sc = -m; }
    const T = this.T, A = M.xf(T, a[0], a[1], a[2]), B = M.xf(T, b[0], b[1], b[2]), C = M.xf(T, c[0], c[1], c[2]);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const v = this.cur.v, g = Array.isArray(col[0]), ca = g ? col[0] : col, cb = g ? col[1] : col, cc = g ? col[2] : col;   // one colour, or one per vertex
    v.push(A[0], A[1], A[2], nx, ny, nz, ca[0], ca[1], ca[2], sa, B[0], B[1], B[2], nx, ny, nz, cb[0], cb[1], cb[2], sb, C[0], C[1], C[2], nx, ny, nz, cc[0], cc[1], cc[2], sc);
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  // a, b are the lower edge, c, d the upper edge: shades from lo to hi
  quadG(a, b, c, d, lo, hi) { this.tri(a, b, c, [lo, lo, hi]); this.tri(a, c, d, [lo, hi, hi]); }
  raw(p, n, c, sw = 0) { if (this.mute) return; this.cur.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], sw); }
  // axis-aligned box in the current frame. top face may take a different colour.
  box(cx, cy, cz, sx, sy, sz, col, top) { this._m(col, () => this._box(cx, cy, cz, sx, sy, sz, col, top)); }
  _box(cx, cy, cz, sx, sy, sz, col, top) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    const side = [col[0] * 0.9, col[1] * 0.9, col[2] * 0.9];
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], top || col);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], side);
    const k = 1 - this.ao * Math.min(1, sy / 1.2), lo = [col[0] * k, col[1] * k, col[2] * k], slo = [side[0] * k, side[1] * k, side[2] * k];   // baked contact shade towards the base
    this.quadG([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], lo, col);
    this.quadG([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], lo, col);
    this.quadG([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], slo, side);
    this.quadG([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], slo, side);
  }
  // tapered box: bottom w0 x d0 at y, top w1 x d1 at y+h
  frustum(cx, y, cz, w0, d0, w1, d1, h, col, top) { this._m(col, () => this._frustum(cx, y, cz, w0, d0, w1, d1, h, col, top)); }
  _frustum(cx, y, cz, w0, d0, w1, d1, h, col, top) {
    const a = [[cx - w0 / 2, y, cz - d0 / 2], [cx + w0 / 2, y, cz - d0 / 2], [cx + w0 / 2, y, cz + d0 / 2], [cx - w0 / 2, y, cz + d0 / 2]];
    const b = [[cx - w1 / 2, y + h, cz - d1 / 2], [cx + w1 / 2, y + h, cz - d1 / 2], [cx + w1 / 2, y + h, cz + d1 / 2], [cx - w1 / 2, y + h, cz + d1 / 2]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(a[j], a[i], b[i], b[j], i % 2 ? [col[0] * 0.88, col[1] * 0.88, col[2] * 0.88] : col); }
    this.quad(b[0], b[3], b[2], b[1], top || col);
    this.quad(a[0], a[1], a[2], a[3], [col[0] * 0.6, col[1] * 0.6, col[2] * 0.6]);
  }
  cyl(cx, y, cz, r0, r1, h, n, col) { this._m(col, () => this._cyl(cx, y, cz, r0, r1, h, n, col)); }
  _cyl(cx, y, cz, r0, r1, h, n, col) {
    for (let i = 0; i < n; i++) {
      const a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832, s = 0.86 + 0.14 * Math.cos(a0 * 2);
      const c = [col[0] * s * 1.1, col[1] * s * 1.1, col[2] * s * 1.06], lo = [col[0] * s * 0.7, col[1] * s * 0.74, col[2] * s * 0.82];
      const p0 = [cx + Math.cos(a0) * r0, y, cz + Math.sin(a0) * r0], p1 = [cx + Math.cos(a1) * r0, y, cz + Math.sin(a1) * r0];
      const q0 = [cx + Math.cos(a0) * r1, y + h, cz + Math.sin(a0) * r1], q1 = [cx + Math.cos(a1) * r1, y + h, cz + Math.sin(a1) * r1];
      this.quadG(p1, p0, q0, q1, lo, c);
      if (r1 > 0.01) this.tri([cx, y + h, cz], q1, q0, col);
    }
  }
  blob(cx, cy, cz, rx, ry, rz, col, R, jit = 0.18, cj = 0.1) {
    const LA = 4, LO = 6, pts = [];
    for (let a = 0; a <= LA; a++) {
      const row = [];
      for (let o = 0; o < LO; o++) {
        const th = a / LA * Math.PI, ph = o / LO * 6.2832 + a * 0.5, k = (a === 0 || a === LA) ? 1 : 1 + (R() - 0.5) * 2 * jit;
        row.push([cx + Math.sin(th) * Math.cos(ph) * rx * k, cy + Math.cos(th) * ry * k, cz + Math.sin(th) * Math.sin(ph) * rz * k]);
      }
      pts.push(row);
    }
    for (let a = 0; a < LA; a++) for (let o = 0; o < LO; o++) {
      const o1 = (o + 1) % LO, s = 1 + (R() - 0.5) * 2 * cj;
      const C = (q) => { const f = s * (0.7 + 0.42 * clamp((q[1] - cy) / ry * 0.5 + 0.5, 0, 1)), b = f < 0.9 ? 1.08 : 1; return [col[0] * f, col[1] * f, Math.min(1, col[2] * f * b)]; };   // sunlit crown, cooler underside
      if (a > 0) this.tri(pts[a][o], pts[a][o1], pts[a + 1][o1], [C(pts[a][o]), C(pts[a][o1]), C(pts[a + 1][o1])]);
      if (a < LA - 1) this.tri(pts[a][o], pts[a + 1][o1], pts[a + 1][o], [C(pts[a][o]), C(pts[a + 1][o1]), C(pts[a + 1][o])]);
      else if (a === 0) { /* covered above */ }
    }
  }
  // one slice of a gabled roof. ridge runs along X at height y+h; eaves at z = +-d/2.
  gable(x0, x1, y, d, h, th, col, under) { this._m(col, () => this._gable(x0, x1, y, d, h, th, col, under)); }
  _gable(x0, x1, y, d, h, th, col, under) {
    const zr = 0, e = d / 2;
    for (const s of [1, -1]) {
      const a = [x0, y, s * e], b = [x1, y, s * e], c = [x1, y + h, zr], dd = [x0, y + h, zr];
      const a2 = [x0, y - th, s * e], b2 = [x1, y - th, s * e], c2 = [x1, y + h - th, zr], d2 = [x0, y + h - th, zr];
      if (s > 0) { this.quad(a, b, c, dd, col); this.quad(b2, a2, d2, c2, under); this.quad(a2, b2, b, a, under); }
      else { this.quad(b, a, dd, c, col); this.quad(a2, b2, c2, d2, under); this.quad(b2, a2, a, b, under); }
      // slice end caps
      if (s > 0) { this.quad(a2, a, dd, d2, under); this.quad(b, b2, c2, c, under); }
      else { this.quad(a, a2, d2, dd, under); this.quad(b2, b, c, c2, under); }
    }
  }
  // tapered limb between two points, smooth-shaded
  limb(a, b, r0, r1, col, n = 5, s0 = 0, s1 = 0) {
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
    let ux = Math.abs(dy) < 0.9 ? -dz : 0, uy = Math.abs(dy) < 0.9 ? 0 : dz, uz = Math.abs(dy) < 0.9 ? dx : -dy; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux, ring = [];
    for (let i = 0; i <= n; i++) { const t = i / n * 6.2832, c = Math.cos(t), s = Math.sin(t); ring.push([ux * c + vx * s, uy * c + vy * s, uz * c + vz * s]); }
    const lo = [col[0] * 0.8, col[1] * 0.8, col[2] * 0.85];
    for (let i = 0; i < n; i++) {
      const d0 = ring[i], d1 = ring[i + 1];
      const p0 = [a[0] + d0[0] * r0, a[1] + d0[1] * r0, a[2] + d0[2] * r0], p1 = [a[0] + d1[0] * r0, a[1] + d1[1] * r0, a[2] + d1[2] * r0];
      const q0 = [b[0] + d0[0] * r1, b[1] + d0[1] * r1, b[2] + d0[2] * r1], q1 = [b[0] + d1[0] * r1, b[1] + d1[1] * r1, b[2] + d1[2] * r1];
      this.raw(p0, d0, lo, s0); this.raw(p1, d1, lo, s0); this.raw(q1, d1, col, s1);
      this.raw(p0, d0, lo, s0); this.raw(q1, d1, col, s1); this.raw(q0, d0, col, s1);
    }
  }
  // limb() writes its points as given; this one puts them in the current frame first, so a beam can be laid inside push()
  beam(a, b, r0, r1, col, n) { const T = this.T; this.limb(M.xf(T, a[0], a[1], a[2]), M.xf(T, b[0], b[1], b[2]), r0, r1, col, n); }
  // leaves() writes its points as given; this one puts the middle of the cloud in the current frame first
  crown(c, rad, count, cols, R, sw, o) { this.leaves(M.xf(this.T, c[0], c[1], c[2]), rad, count, cols, R, sw, o); }
  // a cloud of small leaves around a point. Normals point outward so the mass shades as one soft volume.
  leaves(c, rad, count, cols, R, sw, o = {}) {
    const len = (o.len || 0.26) * (LEAF < 1 ? 1.25 : 1), wid = (o.wid || 0.09) * (LEAF < 1 ? 1.25 : 1), sq = o.squash || 1, droop = o.droop || 0; count = Math.max(3, Math.round(count * LEAF));
    for (let i = 0; i < count; i++) {
      const u = R() * 2 - 1, th = R() * 6.2832, k = Math.sqrt(1 - u * u), dx = k * Math.cos(th), dy = u, dz = k * Math.sin(th), rr = rad * (0.45 + 0.55 * Math.sqrt(R()));
      const p = [c[0] + dx * rr, c[1] + dy * rr * sq, c[2] + dz * rr];
      let nx = dx * 0.75, ny = dy * 0.75 + 0.65, nz = dz * 0.75; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
      const a1 = R() * 6.2832, t1 = [Math.cos(a1) * wid, (R() - 0.5) * wid, Math.sin(a1) * wid];
      const a2 = a1 + 1.57 + (R() - 0.5), l = len * (0.7 + R() * 0.6), t2 = [Math.cos(a2) * l + dx * l * 0.4, (R() - 0.5) * l * 0.6 - droop * l, Math.sin(a2) * l + dz * l * 0.4];
      const base = cols[(R() * cols.length) | 0], sh = (0.66 + 0.4 * clamp(dy * 0.5 + 0.5 + (rr / rad - 0.7), 0, 1)) * (0.94 + R() * 0.12), col = [base[0] * sh, base[1] * sh, base[2] * sh];
      const n = [nx, ny, nz];
      this.raw([p[0] + t1[0], p[1] + t1[1], p[2] + t1[2]], n, col, sw); this.raw([p[0] - t1[0], p[1] - t1[1], p[2] - t1[2]], n, col, sw); this.raw([p[0] + t2[0], p[1] + t2[1], p[2] + t2[2]], n, col, sw);
    }
  }
  // smooth ellipsoid with a chosen attribute value (figures use it to tag which limb a vertex belongs to)
  ball(cx, cy, cz, rx, ry, rz, col, attr = 0, LA = 5, LO = 8) {
    const P = [];
    for (let a = 0; a <= LA; a++) { const row = []; for (let o = 0; o < LO; o++) {
      const th = a / LA * Math.PI, ph = o / LO * 6.2832, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)], f = 0.82 + 0.22 * (d[1] * 0.5 + 0.5);
      let n = [d[0] / rx, d[1] / ry, d[2] / rz]; const l = Math.hypot(...n); n = n.map(v => v / l);
      row.push({ p: [cx + d[0] * rx, cy + d[1] * ry, cz + d[2] * rz], n, c: [col[0] * f, col[1] * f, col[2] * f] });
    } P.push(row); }
    const t = (a, b, c) => { for (const v of [a, b, c]) this.raw(v.p, v.n, v.c, attr); };
    for (let a = 0; a < LA; a++) for (let o = 0; o < LO; o++) { const o1 = (o + 1) % LO; if (a > 0) t(P[a][o], P[a][o1], P[a + 1][o1]); if (a < LA - 1) t(P[a][o], P[a + 1][o1], P[a + 1][o]); }
  }
  // a rock (attribute -4 = stone material): a lump that has split along a few flat faces and been worn round at its edges, with moss where it faces the sky.
  // It draws exactly the lots the old round stone drew (32, in the same order), so nothing that is placed after a stone has moved. Small ones are made of fewer points.
  stone(cx, cy, cz, rx, ry, rz, col, R, jit = 0.18) {
    const K = []; for (let i = 0; i < 32; i++) K.push((R() - 0.5) * 2);                    // -1..1; once the bulges of four rings of eight
    const big = Math.max(rx, ry, rz) > 0.42, LA = big ? 6 : 5, LO = big ? 9 : 8, u = (i) => K[i & 31], cut = [];
    const face = (x, y, z, d) => { const l = Math.hypot(x, y, z); cut.push([x / l, y / l, z / l, d]); };
    face(0.34 * u(0), 1, 0.34 * u(1), 0.80 + 0.10 * u(2));                                // the top, a little tilted
    for (let i = 0; i < 4; i++) { const a = (i + 0.42 * u(3 + i)) * 1.5708 + u(7) * 0.7; face(Math.cos(a), 0.30 * u(8 + i), Math.sin(a), 0.83 + 0.12 * u(12 + i)); }      // four sides
    face(Math.cos(u(16) * 3.1416), 0.75, Math.sin(u(16) * 3.1416), 0.85 + 0.10 * u(17)); face(Math.cos(u(18) * 3.1416), 0.55 + 0.3 * u(19), Math.sin(u(18) * 3.1416), 0.88 + 0.08 * u(20));      // two shoulders
    const bulge = (th, ph) => { const fa = th / Math.PI * 5, fo = ((ph / 6.2832) % 1 + 1) % 1 * 8, a0 = Math.min(4, Math.floor(fa)), o0 = Math.floor(fo) % 8, ta = fa - a0, to = fo - Math.floor(fo), at = (a, o) => (a <= 0 || a >= 5) ? 0 : K[(a - 1) * 8 + (o % 8)]; return 1.03 + jit * ((at(a0, o0) * (1 - to) + at(a0, o0 + 1) * to) * (1 - ta) + (at(a0 + 1, o0) * (1 - to) + at(a0 + 1, o0 + 1) * to) * ta); };
    const sd = u(21) * 40, fine = (d) => { const v = Math.sin(d[0] * 9.1 + sd) * Math.sin(d[1] * 8.3 + sd * 1.7) * Math.sin(d[2] * 9.7 - sd) + 0.5 * Math.sin(d[0] * 21 - sd) * Math.sin(d[2] * 19 + d[1] * 17 + sd); return 1 + 0.03 * v * (jit / 0.18); };
    const P = [];
    for (let a = 0; a <= LA; a++) { const row = []; for (let o = 0; o < LO; o++) {
      const th = a / LA * Math.PI, ph = (o + (a % 2) * 0.5) / LO * 6.2832, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      let r = bulge(th, ph); for (const c of cut) { const t = c[3] / Math.max(d[0] * c[0] + d[1] * c[1] + d[2] * c[2], 0.18), h = Math.max(0, Math.min(1, 0.5 + 0.5 * (t - r) / 0.07)); r = t + (r - t) * h - 0.07 * h * (1 - h); }      // each face takes off what stands beyond it; the edge between is worn
      r *= fine(d); row.push({ p: [cx + d[0] * rx * r, cy + d[1] * ry * r, cz + d[2] * rz * r], d });
    } P.push(row); }
    const T = []; for (let a = 0; a < LA; a++) for (let o = 0; o < LO; o++) { const o1 = (o + 1) % LO, A = P[a][o], B = P[a][o1], C = P[a + 1][o1], D = P[a + 1][o]; if (a % 2) { if (a > 0) T.push([A, B, D]); if (a < LA - 1) T.push([B, C, D]); else if (a === 0) T.push([A, C, D]); } else { if (a > 0) T.push([A, B, C]); if (a < LA - 1) T.push([A, C, D]); } }
    for (const t of T) { const [A, B, C] = t, e1 = [B.p[0] - A.p[0], B.p[1] - A.p[1], B.p[2] - A.p[2]], e2 = [C.p[0] - A.p[0], C.p[1] - A.p[1], C.p[2] - A.p[2]]; let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); const out = n[0] * (A.d[0] + B.d[0] + C.d[0]) + n[1] * (A.d[1] + B.d[1] + C.d[1]) + n[2] * (A.d[2] + B.d[2] + C.d[2]); t.flip = out < 0; t.n = t.flip ? n.map(v => -v) : n; for (const v of t) (v.f = v.f || []).push(t); }
    const moss = [0.30 * 0.9 + col[0] * 0.25, 0.37 * 0.9 + col[1] * 0.25, 0.17 * 0.9 + col[2] * 0.2];
    for (const t of T) { const vs = t.flip ? [t[0], t[2], t[1]] : [t[0], t[1], t[2]]; for (const v of vs) {
      let n = [0, 0, 0]; for (const f of v.f) if (f.n[0] * t.n[0] + f.n[1] * t.n[1] + f.n[2] * t.n[2] > 0.80) { n[0] += f.n[0]; n[1] += f.n[1]; n[2] += f.n[2]; }      // faces that nearly agree share a normal: the rest keep their edge
      const l = Math.hypot(...n) || 1; n = n.map(x => x / l);
      const up = v.d[1] * 0.5 + 0.5, f = 0.70 + 0.36 * up, patch = Math.sin(v.p[0] * 5.1 + sd) * Math.sin(v.p[2] * 4.7 - sd) + 0.6 * Math.sin(v.p[0] * 11 + v.p[2] * 13), m = big ? Math.max(0, Math.min(1, (n[1] - 0.62) * 3.2)) * Math.max(0, Math.min(1, 0.5 + patch * 0.9)) * 0.62 : 0, damp = 1 - 0.16 * Math.max(0, 1 - up * 2.2);
      this.raw(v.p, n, [(col[0] * f * (1 - m) + moss[0] * m) * damp, (col[1] * f * (1 - m) + moss[1] * m) * damp, (col[2] * f * (1 - m) + moss[2] * m) * damp], -4); } }
  }
  // a fire that burns here: { kind } as in js/flame.js, s its height in metres
  fire(x, y, z, s, kind = 'camp') { (this.fires = this.fires || []).push({ x: this.T ? M.xf(this.T, x, y, z)[0] : x, y: this.T ? M.xf(this.T, x, y, z)[1] : y, z: this.T ? M.xf(this.T, x, y, z)[2] : z, s, kind }); }
  finish() {
    const parts = this.parts.filter(p => p.v.length);
    parts.sort((a, b) => a.stage - b.stage || a.key - b.key);
    let n = 0; for (const p of parts) n += p.v.length;
    const data = new Float32Array(n), cum = [], stages = [];
    let o = 0;
    for (const p of parts) { data.set(p.v.view(), o); o += p.v.length; cum.push(o / VERT); stages.push(p.stage); }
    return { data, count: n / VERT, cum, stages, fires: this.fires };
  }
}

// ---------- terrain + scenery meshes ----------
// what lies on the ground at a point, for the surfaces in gfx.js: earth, bare rock, pebbles, forest floor (the rest is turf). The same rules as terrainColor.
export function groundKind(x, z, y, ny) {
  const d = riverDist(x, z), n2 = vnoise(x * 0.9, z * 0.9 + 9), n3 = vnoise(x * 0.05 + 12, z * 0.05 + 44), out = Math.hypot(Math.max(0, -x, x - N), Math.max(0, -z, z - N));
  const road = 1 - sstep(0.9, 1.9, roadDist(x, z)), bed = 1 - sstep(WATER_Y - 0.05, WATER_Y + 0.35, y), bank = 1 - sstep(3.9, 5.4, d + n2 * 0.9), hill = hillAt(x, z), rise = riseAt(x, z, hill);
  let earth = Math.max(road, bank * 0.8, (1 - sstep(0.62, 0.8, ny)) * 0.9), rock = 1 - Math.max(sstep(0.52, 0.68, ny), 1 - sstep(13, 22, y + n3 * 6)) * (1 - sstep(24, 34, y + n3 * 8));
  if (rise > STEP * 0.5 && out < 4) { const f = rise / STEP - Math.floor(rise / STEP); earth = Math.max(earth, sstep(0.5, 0.62, f) * (1 - sstep(0.9, 1, f)) * 0.7); }
  { const sp = spurAt(x, z); if (sp > 0.12) rock = Math.max(rock, sstep(0.16, 0.5, sp + (n2 - 0.5) * 0.2) * 0.95); }
  return [earth * (1 - bed), rock * (1 - bed), Math.max(bed, bank * sstep(0.45, 0.75, n2) * 0.8), sstep(5, 24, out) * (1 - rock)];
}
export const GROUND = { n: 0, heights: null, splat: null, colors: null };            // filled by buildTerrain: the height and kind of the ground on its 0.75 m grid
const FAR = { F: null };                                                 // the mountains' own grid
export const seenAt = (x, z) => { if (!FAR.F || (x > -30 && x < N + 30 && z > -30 && z < N + 30)) return heightAt(x, z); const u = clamp((x - FAR.O) / FAR.S, 0, FAR.w - 1.001), v = clamp((z - FAR.O) / FAR.S, 0, FAR.w - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = i + j * FAR.w; return lerp(lerp(FAR.F[k], FAR.F[k + 1], a), lerp(FAR.F[k + FAR.w], FAR.F[k + FAR.w + 1], a), b); };
export function buildTerrain() {
  const mb = new MB(), step = 0.75, lo = -30, hi = N + 30, n = Math.round((hi - lo) / step), V = [], w = n + 1, Y = new Float32Array(w * w), kind = new Uint8Array(w * w * 4), paint = new Uint8Array(w * w * 4);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) Y[i + j * w] = heightAt(lo + i * step, lo + j * step);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {            // valley floor: smooth normals and per-vertex colour
    const x = lo + i * step, z = lo + j * step, y = Y[i + j * w], e = 0.4, inner = x > -8 && x < N + 8 && z > -8 && z < N + 8; let gx, gz;
    if (inner || !i || !j || i === n || j === n) { gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e); gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e); }
    else { gx = (Y[i + 1 + j * w] - Y[i - 1 + j * w]) / (2 * step); gz = (Y[i + (j + 1) * w] - Y[i + (j - 1) * w]) / (2 * step); }
    const l = Math.hypot(gx, 1, gz); V.push({ p: [x, y, z], n: [-gx / l, 1 / l, -gz / l], c: terrainColor(x, z, y, 1 / l) });
    const k = groundKind(x, z, y, 1 / l), q = (i + j * w) * 4; for (let c = 0; c < 4; c++) kind[q + c] = Math.round(clamp(k[c], 0, 1) * 255); const tc = V[V.length - 1].c; for (let c = 0; c < 3; c++) paint[q + c] = Math.round(clamp(tc[c], 0, 1) * 255);
  }
  GROUND.n = w; GROUND.heights = Y; GROUND.splat = kind; GROUND.colors = paint;
  const P = (i, j) => V[i + j * w], t = (a, b, c) => { for (const v of [a, b, c]) mb.raw(v.p, v.n, v.c); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j);
    if ((i + j) & 1) { t(a, b, c); t(a, c, d); } else { t(a, b, d); t(b, c, d); }
  }
  const skirt = (a, b) => { const a2 = { p: [a.p[0], a.p[1] - 7, a.p[2]], n: a.n, c: a.c }, b2 = { p: [b.p[0], b.p[1] - 7, b.p[2]], n: b.n, c: b.c }; t(a, b, b2); t(a, b2, a2); };
  for (let i = 0; i < n; i++) { skirt(P(i, 0), P(i + 1, 0)); skirt(P(i, n), P(i + 1, n)); skirt(P(0, i), P(0, i + 1)); skirt(P(n, i), P(n, i + 1)); }   // hides the seam with the coarse ring
  // the mountains round it: a coarser grid, smooth, with the gullies the rain has cut
  const S = 3, O = -150, m = Math.round((N + 300) / S), mw = m + 1, F = new Float32Array(mw * mw), W = new Array(mw * mw), a0 = (lo - O) / S, a1 = (hi - O) / S;
  for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) F[i + j * mw] = i > a0 + 1 && i < a1 - 1 && j > a0 + 1 && j < a1 - 1 ? 0 : heightAt(O + i * S, O + j * S);
  if (BEYOND) for (let i = 1; i < m; i += 2) for (const k of [i, i + m * mw, i * mw, m + i * mw]) { const s = k === i || k === i + m * mw ? 1 : mw; F[k] = (F[k - s] + F[k + s]) / 2; }      // its outer border is laid along the six-pace line of the country beyond (js/roam.js)
  FAR.S = S; FAR.O = O; FAR.w = mw; FAR.F = F;
  const at = (i, j) => { const k = i + j * mw; if (W[k]) return W[k]; const x = O + i * S, z = O + j * S, i0 = Math.max(0, i - 1), i1 = Math.min(m, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(m, j + 1), gx = (F[i1 + j * mw] - F[i0 + j * mw]) / ((i1 - i0) * S), gz = (F[i + j1 * mw] - F[i + j0 * mw]) / ((j1 - j0) * S), l = Math.hypot(gx, 1, gz); return W[k] = { p: [x, F[k], z], n: [-gx / l, 1 / l, -gz / l], c: terrainColor(x, z, F[k], 1 / l) }; };
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    if (i >= a0 && i < a1 && j >= a0 && j < a1) continue;
    const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j);
    if (Math.abs(a.p[1] - c.p[1]) < Math.abs(b.p[1] - d.p[1])) { t(a, b, c); t(a, c, d); } else { t(a, b, d); t(b, c, d); }      // split along the ridge, not across it
  }
  for (let i = 0; i < m; i++) { skirt(at(i, 0), at(i + 1, 0)); skirt(at(i, m), at(i + 1, m)); skirt(at(0, i), at(0, i + 1)); skirt(at(m, i), at(m, i + 1)); }      // and both its borders hang down a little, so that nothing shows between it and its neighbours
  for (let i = a0; i < a1; i++) { skirt(at(i, a0), at(i + 1, a0)); skirt(at(i, a1), at(i + 1, a1)); skirt(at(a0, i), at(a0, i + 1)); skirt(at(a1, i), at(a1, i + 1)); }
  return mb.finish();
}

// returns { mesh, blockers:[{x,z,r}], cherries }
let LEAF = 1;                                              // leaf density; lowered on phones
export function setDetail(f) { LEAF = f; }
export const FLORA = [];                                               // every plant that js/flora.js is to grow: { kind, x, y, z, s, yaw, t }
export const OUT = 28;                                                  // how far past the last field a wayfarer may walk before the land becomes another valley
export const STONES = [];                                              // the stones in and along the water: { x, z, r }, for the current to part round
export const BOULDERS = [];                                            // the big rocks standing round the valley: { x, z, r }, so that nothing is built into one
export const TREES = [];                                               // every tree that stands in the valley itself, once the scenery is built: { x, z, kind }
export function buildScenery() {
  TREES.length = FLORA.length = BOULDERS.length = 0;
  const mb = new MB(), R = rng(20261201), blockers = [], cherries = [];
  const inV = (x, z, m = 0) => x > -m && x < N + m && z > -m && z < N + m;
  const block = (x, z, r, rr) => { if (inV(x, z, OUT + 2)) blockers.push({ x, z, r, rr }); };   // rr: how wide a walker finds it (boulders are wider than the cells they block)
  const ford = (x, z) => !!LAND && L.cross != null && Math.abs(z - L.cross) < 9 && Math.abs(x - riverX(z)) < 16;      // nothing grows or lies on a far valley's crossing
  const BARK = [0.27, 0.21, 0.18], BARK2 = [0.22, 0.18, 0.15]; mb.mats = new Map([[BARK, 8]]);

  // --- distant trees stay simple; they are only ever seen small
  // Trees and bushes are grown and drawn by js/flora.js. What used to model them here still runs, with its pen lifted (mb.mute): it draws the same random numbers in the same
  // order, and so everything that is decided after them, down to the last stone, stays where every saved game expects it.
  const plant = (kind, x, z, s, dy = 0.05) => { const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1; FLORA.push({ kind, x, y: seenAt(x, z) - dy, z, s: s * (0.88 + h * 0.34), yaw: h * 39.7 % 6.2832, t: h * 7.31 % 1 }); };
  const farTree = (x, z, kind) => {
    const y = seenAt(x, z) - 0.05, s = 0.85 + R() * 0.5; mb.sw = 0;
    if (kind === 'cherry') { mb.cyl(x, y, z, 0.2 * s, 0.12 * s, 2.0 * s, 5, BARK); mb.sw = 0.55; for (let i = 0; i < 4; i++) { const a = R() * 6.28, r = R() * 1.1 * s; mb.blob(x + Math.cos(a) * r, y + (2.2 + R() * 1.1) * s, z + Math.sin(a) * r, 1.05 * s, 0.75 * s, 1.05 * s, [0.90, 0.74, 0.76], R, 0.25, 0.06); } }
    else if (kind === 'maple') { mb.cyl(x, y, z, 0.2 * s, 0.12 * s, 1.8 * s, 5, BARK); mb.sw = 0.5; for (let i = 0; i < 4; i++) { const a = R() * 6.28, r = R() * 1.2 * s; mb.blob(x + Math.cos(a) * r, y + (2.0 + R() * 0.9) * s, z + Math.sin(a) * r, 1.15 * s, 0.6 * s, 1.15 * s, R() < 0.5 ? [0.80, 0.24, 0.14] : [0.88, 0.42, 0.15], R, 0.25, 0.06); } }
    else if (kind === 'ginkgo') { mb.cyl(x, y, z, 0.2 * s, 0.1 * s, 2.6 * s, 5, BARK); mb.sw = 0.5; for (let i = 0; i < 3; i++) mb.blob(x, y + (2.6 + i * 1.5) * s, z, (1.25 - i * 0.3) * s, 1.1 * s, (1.25 - i * 0.3) * s, [0.64, 0.68, 0.23], R, 0.22, 0.06); }
    else if (kind === 'birch') { mb.cyl(x, y, z, 0.12 * s, 0.06 * s, 3.4 * s, 5, [0.86, 0.85, 0.80]); mb.sw = 0.5; for (let i = 0; i < 3; i++) { const a = R() * 6.28, r = R() * 0.7 * s; mb.blob(x + Math.cos(a) * r, y + (3.0 + i * 0.9) * s, z + Math.sin(a) * r, 0.95 * s, 0.75 * s, 0.95 * s, [0.54, 0.68, 0.31], R, 0.25, 0.06); } }
    else if (kind === 'cedar') { mb.cyl(x, y, z, 0.26 * s, 0.1 * s, 3.2 * s, 5, [0.36, 0.23, 0.17]); mb.sw = 0.2; for (let i = 0; i < 4; i++) mb.cyl(x, y + (2.2 + i * 1.7) * s, z, (1.35 - i * 0.27) * s, 0, 2.6 * s, 7, [0.10 + i * 0.015, 0.21 + i * 0.025, 0.16 + i * 0.01]); }
    else { mb.cyl(x, y, z, 0.22 * s, 0.1 * s, 2.2 * s, 5, BARK); mb.sw = 0.2; for (let i = 0; i < 3; i++) mb.cyl(x, y + (1.5 + i * 1.25) * s, z, (1.7 - i * 0.42) * s, 0, 1.9 * s, 7, [0.13 + i * 0.02, 0.25 + i * 0.03, 0.19 + i * 0.01]); }
    mb.sw = 0;
  };
  // --- near trees are grown: a branching trunk, then leaves at the branch ends
  const grow = (p, d, len, rad, depth, o, tips) => {
    const e = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len];
    mb.limb(p, e, rad, rad * 0.68, depth > 1 ? BARK : BARK2, depth > 1 ? 6 : 4, 0, depth < 2 ? 0.25 : 0);
    if (depth === 0) { tips.push(e); return; }
    const n = depth >= o.depth ? o.fork : 2 + (R() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832 + R() * 1.4, sp = o.spread * (0.7 + R() * 0.6);
      let nd = [d[0] + Math.cos(a) * sp, d[1] * o.rise + 0.15, d[2] + Math.sin(a) * sp]; const l = Math.hypot(...nd); nd = nd.map(v => v / l);
      grow(e, nd, len * (0.62 + R() * 0.2), rad * 0.62, depth - 1, o, tips);
    }
    if (depth <= 2 && R() < 0.5) tips.push(e);
  };
  const cherry = (x, z) => {
    const y = heightAt(x, z) - 0.08, s = 0.9 + R() * 0.45, tips = [], lean = [(R() - 0.5) * 0.35, 1, (R() - 0.5) * 0.35];
    grow([x, y, z], lean.map(v => v / Math.hypot(...lean)), 1.5 * s, 0.2 * s, 3, { depth: 3, fork: 3, spread: 0.85, rise: 0.75 }, tips);
    const PINK = [[0.93, 0.77, 0.79], [0.96, 0.84, 0.85], [0.90, 0.70, 0.74], [0.97, 0.89, 0.89]];
    for (const t of tips) mb.leaves(t, (0.5 + R() * 0.3) * s, 84, PINK, R, 0.55, { len: 0.11, wid: 0.06, squash: 0.7 });
    cherries.push({ x, z, s }); block(x, z, 0.8);
  };
  const willow = (x, z) => {
    const y = heightAt(x, z) - 0.08, s = 0.9 + R() * 0.4, tips = [], lean = [(R() - 0.5) * 0.5, 1, (R() - 0.5) * 0.5];
    grow([x, y, z], lean.map(v => v / Math.hypot(...lean)), 2.1 * s, 0.26 * s, 3, { depth: 3, fork: 3, spread: 0.8, rise: 0.8 }, tips);
    const GRN = [[0.38, 0.48, 0.28], [0.46, 0.55, 0.31], [0.32, 0.42, 0.25]];
    for (const t of tips) {
      mb.leaves(t, 0.7 * s, 30, GRN, R, 0.6, { len: 0.3, wid: 0.07, droop: 0.6 });
      for (let k = 0; k < 4; k++) {                                   // hanging strands, a chain of narrow leaves
        const a = R() * 6.28, ox = Math.cos(a), oz = Math.sin(a), L = (1.6 + R() * 1.7) * s, n = Math.round(L / 0.15);
        let px = t[0] + ox * 0.3, py = t[1] + 0.1, pz = t[2] + oz * 0.3;
        for (let i = 0; i < n; i++) {
          const f = i / n, col = GRN[(R() * 3) | 0], sh = 0.75 + 0.35 * (1 - f), c = [col[0] * sh, col[1] * sh, col[2] * sh], sw = 0.35 + f * 1.1;
          px += ox * 0.05 * (1 - f); pz += oz * 0.05 * (1 - f); py -= 0.15;
          if (py < heightAt(px, pz, false) + 0.25 && py < Math.max(heightAt(px, pz, false), WATER_Y) + 0.25) break;
          const sd = (i & 1 ? 1 : -1) * 0.11, nrm = [ox * 0.6, 0.7, oz * 0.6];
          mb.raw([px, py + 0.07, pz], nrm, c, sw); mb.raw([px - oz * sd, py - 0.02, pz + ox * sd], nrm, c, sw); mb.raw([px + ox * 0.03, py - 0.15, pz + oz * 0.03], nrm, c, sw);
        }
      }
    }
    block(x, z, 0.9);
  };
  const pine = (x, z) => {
    const y = heightAt(x, z) - 0.08, s = 0.9 + R() * 0.5, H = 6.2 * s, NEED = [[0.16, 0.27, 0.20], [0.20, 0.32, 0.22], [0.13, 0.22, 0.18]];
    mb.limb([x, y, z], [x + (R() - 0.5) * 0.3, y + H, z + (R() - 0.5) * 0.3], 0.22 * s, 0.04, BARK, 6, 0, 0.3);
    for (let w = 0; w < 6; w++) {
      const f = w / 5, hy = y + H * (0.26 + 0.7 * f), reach = (2.3 - 1.9 * f) * s, nb = 6 - (w > 5 ? 2 : 0);
      for (let b = 0; b < nb; b++) {
        const a = b / nb * 6.2832 + w * 0.9 + R() * 0.4, dx = Math.cos(a), dz = Math.sin(a), e = [x + dx * reach, hy - reach * 0.22, z + dz * reach];
        mb.limb([x, hy, z], e, 0.05 * s, 0.015, BARK2, 3, 0.1, 0.4);
        for (let q = 0; q < 3; q++) { const t = 0.35 + 0.65 * q / 2; mb.leaves([x + dx * reach * t, hy - reach * 0.22 * t + 0.05, z + dz * reach * t], 0.6 * s * (1.1 - f * 0.4), 10, NEED, R, 0.3, { len: 0.5, wid: 0.13, squash: 0.4, droop: 0.2 }); }
      }
    }
    mb.leaves([x, y + H, z], 0.4 * s, 16, NEED, R, 0.4, { len: 0.3, wid: 0.06 });
    block(x, z, 0.9);
  };
  // --- trees of the valleys beyond the pass
  const maple = (x, z) => {                                             // low and wide, in layers; some are red all year, the green ones turn in autumn
    const y = heightAt(x, z) - 0.08, s = 0.85 + R() * 0.45, tips = [], lean = [(R() - 0.5) * 0.4, 1, (R() - 0.5) * 0.4], red = R() < 0.55;
    grow([x, y, z], lean.map(v => v / Math.hypot(...lean)), 1.25 * s, 0.19 * s, 3, { depth: 3, fork: 3, spread: 1.05, rise: 0.6 }, tips);
    const COL = red ? [[0.80, 0.20, 0.13], [0.88, 0.33, 0.13], [0.66, 0.13, 0.13], [0.92, 0.46, 0.15]] : [[0.44, 0.58, 0.24], [0.52, 0.64, 0.26], [0.37, 0.50, 0.22]];
    for (const t of tips) mb.leaves(t, (0.6 + R() * 0.3) * s, 84, COL, R, red ? 0.5 : 0.55, { len: 0.21, wid: 0.14, squash: 0.5 });
    cherries.push({ x, z, s }); block(x, z, 0.8);
  };
  const ginkgo = (x, z) => {                                            // tall and narrow, its branches reaching up
    const y = heightAt(x, z) - 0.08, s = 0.9 + R() * 0.4, H = 7.5 * s, top = [x + (R() - 0.5) * 0.3, y + H, z + (R() - 0.5) * 0.3], GOLD = [[0.62, 0.66, 0.22], [0.70, 0.72, 0.25], [0.54, 0.60, 0.20]];
    mb.limb([x, y, z], top, 0.24 * s, 0.05, BARK, 6, 0, 0.25);
    for (let w = 0; w < 6; w++) {
      const f = w / 5, hy = y + H * (0.26 + 0.6 * f), reach = (2.0 - 1.2 * f) * s;
      for (let b = 0; b < 4; b++) {
        const a = b / 4 * 6.2832 + w * 1.1 + R() * 0.5, dx = Math.cos(a), dz = Math.sin(a);
        mb.limb([x, hy, z], [x + dx * reach, hy + reach * 0.75, z + dz * reach], 0.06 * s, 0.02, BARK2, 4, 0.1, 0.35);
        for (let q = 0; q < 3; q++) { const t = 0.3 + 0.35 * q; mb.leaves([x + dx * reach * t, hy + reach * 0.75 * t, z + dz * reach * t], 0.78 * s, 44, GOLD, R, 0.5, { len: 0.21, wid: 0.17, squash: 0.9 }); }
      }
    }
    mb.leaves(top, 0.7 * s, 44, GOLD, R, 0.5, { len: 0.2, wid: 0.16 });
    cherries.push({ x, z, s }); block(x, z, 0.9);
  };
  const cedar = (x, z) => {                                             // very tall, straight and dark, bare for the first third
    const y = heightAt(x, z) - 0.08, s = 0.9 + R() * 0.45, H = 10.5 * s, DARK = [[0.12, 0.24, 0.17], [0.15, 0.28, 0.19], [0.10, 0.20, 0.15]];
    mb.limb([x, y, z], [x + (R() - 0.5) * 0.25, y + H, z + (R() - 0.5) * 0.25], 0.3 * s, 0.05, [0.36, 0.23, 0.17], 6, 0, 0.2);
    for (let w = 0; w < 9; w++) {
      const f = w / 8, hy = y + H * (0.34 + 0.63 * f), reach = (1.55 - 1.25 * f) * s;
      for (let b = 0; b < 5; b++) {
        const a = b / 5 * 6.2832 + w * 0.8 + R() * 0.4, dx = Math.cos(a), dz = Math.sin(a);
        mb.limb([x, hy, z], [x + dx * reach, hy - reach * 0.3, z + dz * reach], 0.045 * s, 0.012, BARK2, 3, 0.1, 0.3);
        for (let q = 0; q < 2; q++) { const t = 0.45 + 0.55 * q; mb.leaves([x + dx * reach * t, hy - reach * 0.3 * t, z + dz * reach * t], 0.55 * s * (1.1 - f * 0.5), 9, DARK, R, 0.3, { len: 0.44, wid: 0.12, squash: 0.55, droop: 0.5 }); }
      }
    }
    mb.leaves([x, y + H, z], 0.35 * s, 12, DARK, R, 0.3, { len: 0.3, wid: 0.07 });
    block(x, z, 1.0);
  };
  const birch = (x, z) => {                                             // slender white stems, two or three together
    const n = 1 + (R() * 2.6 | 0), LF = [[0.52, 0.66, 0.30], [0.60, 0.72, 0.34], [0.46, 0.60, 0.28]], WHITE = [0.86, 0.85, 0.80], MARK = [0.20, 0.20, 0.19];
    for (let k = 0; k < n; k++) {
      const a0 = R() * 6.28, bx = x + (k ? Math.cos(a0) * 0.55 : 0), bz = z + (k ? Math.sin(a0) * 0.55 : 0), y = heightAt(bx, bz) - 0.08, s = 0.85 + R() * 0.4, H = 6.4 * s, lx = (R() - 0.5) * 0.9, lz = (R() - 0.5) * 0.9, at = (f) => [bx + lx * f * f, y + H * f, bz + lz * f * f];
      mb.limb(at(0), at(0.5), 0.12 * s, 0.085 * s, WHITE, 5, 0, 0.1); mb.limb(at(0.5), at(1), 0.085 * s, 0.025, WHITE, 5, 0.1, 0.4);
      for (let q = 0; q < 5; q++) { const f = 0.08 + q * 0.11 + R() * 0.04, pt = at(f), rr = 0.125 * s * (1 - f * 0.4); mb.limb(pt, [pt[0], pt[1] + 0.07, pt[2]], rr, rr, MARK, 5); }
      for (let b = 0; b < 8; b++) {
        const f = 0.4 + b * 0.075, pt = at(f), a = b * 2.4 + R(), r = (1.6 - f * 0.9) * s, e = [pt[0] + Math.cos(a) * r, pt[1] + r * 0.55, pt[2] + Math.sin(a) * r], m = [(pt[0] + e[0]) / 2, (pt[1] + e[1]) / 2, (pt[2] + e[2]) / 2];
        mb.limb(pt, e, 0.03 * s, 0.01, WHITE, 3, 0.2, 0.5); mb.leaves(e, 0.75 * s, 44, LF, R, 0.5, { len: 0.19, wid: 0.13, squash: 0.8, droop: 0.25 }); mb.leaves(m, 0.6 * s, 30, LF, R, 0.5, { len: 0.19, wid: 0.13, squash: 0.8, droop: 0.25 });
      }
      mb.leaves(at(1), 0.75 * s, 48, LF, R, 0.5, { len: 0.19, wid: 0.13 });
    }
    block(x, z, 0.75);
  };
  const culm = (x, z) => {                                              // one stem of bamboo
    const was = mb.mute; mb.mute = true; const y = heightAt(x, z) - 0.05, h = 4.5 + R() * 3, lx = (R() - 0.5) * 0.9, lz = (R() - 0.5) * 0.9;
    mb.limb([x, y, z], [x + lx * 0.3, y + h * 0.6, z + lz * 0.3], 0.07, 0.055, [0.44, 0.52, 0.28], 4, 0, 0.3);
    mb.limb([x + lx * 0.3, y + h * 0.6, z + lz * 0.3], [x + lx, y + h, z + lz], 0.055, 0.02, [0.48, 0.56, 0.30], 4, 0.3, 0.9);
    for (let q = 0; q < 4; q++) { const f = 0.55 + q * 0.14; mb.leaves([x + lx * f + (R() - 0.5) * 0.5, y + h * f, z + lz * f + (R() - 0.5) * 0.5], 0.5, 12, [[0.40, 0.54, 0.26], [0.48, 0.60, 0.30]], R, 0.9, { len: 0.34, wid: 0.045, squash: 0.5, droop: 0.4 }); }
    mb.mute = was; plant('bamboo', x, z, h / 6.2 * 1.02);
  };
  const clump = (x, z) => { const n = 6 + (R() * 4 | 0); for (let i = 0; i < n; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 1.2; culm(x + Math.cos(a) * r, z + Math.sin(a) * r); } block(x, z, 0.8); };
  const swap = (kind, near) => {                                        // what grows here, in this kind of valley
    const u = R();
    if (BIOME === 'maple') return kind === 'cherry' ? 'maple' : kind === 'pine' && near && u < 0.5 ? 'maple' : kind;
    if (BIOME === 'ginkgo') return kind === 'cherry' ? (u < 0.8 ? 'ginkgo' : 'cherry') : kind === 'pine' && near && u < 0.4 ? 'ginkgo' : kind;
    if (BIOME === 'cedar') return kind === 'pine' ? 'cedar' : kind === 'cherry' && u < 0.4 ? 'cedar' : kind;
    if (BIOME === 'birch') return kind === 'pine' ? (u < 0.7 ? 'birch' : 'pine') : kind === 'cherry' && u < 0.6 ? 'birch' : kind;
    return kind === 'pine' && near && u < 0.45 ? 'clump' : kind;       // bamboo
  };
  const tree = (x, z, kind) => { if (ford(x, z)) return; const near = inV(x, z, 10); if (BIOME) kind = swap(kind, near); if (!near) { const far = kind === 'willow' ? 'cherry' : kind === 'pine' && Math.abs(Math.sin(x * 4.1 + z * 7.7)) < 0.8 ? 'cedar' : kind; mb.mute = true; farTree(x, z, kind === 'willow' ? 'cherry' : kind); mb.mute = false; if (far === 'clump') for (let i = 0; i < 5; i++) plant('bamboo', x + Math.cos(i * 1.3) * (0.4 + i * 0.2), z + Math.sin(i * 1.3) * (0.4 + i * 0.2), 1); else plant(far, x, z, far === 'cedar' ? 0.82 : 1.05); return; } if (inV(x, z)) TREES.push({ x, z, kind }); mb.mute = true; ({ cherry, willow, pine, maple, ginkgo, cedar, birch, clump })[kind](x, z); mb.mute = false; if (kind !== 'clump') plant(kind, x, z, kind === 'pine' ? 1.12 : 1.05, 0.08); if (kind === 'birch') { const a = x * 3.1 + z; plant('birch', x + Math.cos(a) * 0.7, z + Math.sin(a) * 0.7, 0.86, 0.08); } };

  // riverside cherries and willows
  for (let z = -26; z < N + 26; z += 5.2) for (const side of [-1, 1]) {
    if (R() < 0.42) continue;
    const zz = z + R() * 3, x = riverX(zz) + side * (5.8 + riverWiden(zz) + R() * 2.4);
    if (riverDist(x, zz) < 5.2) continue;
    tree(x, zz, R() < 0.55 ? 'cherry' : 'willow');
  }
  for (const PD of PONDS) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + 0.4, r = PD.r + 4.6 + R() * 1.5, x = PD.x + Math.cos(a) * r, z = PD.z + Math.sin(a) * r; if (riverDist(x, z) > 5.4) tree(x, z, i % 3 ? 'cherry' : 'willow'); }
  // lily pads
  for (const PD of PONDS) for (let i = 0; i < 18; i++) {
    const a = R() * 6.28, r = R() * (PD.r + 0.6), x = PD.x + Math.cos(a) * r, z = PD.z + Math.sin(a) * r, s = 0.3 + R() * 0.25;
    if (heightAt(x, z) > WATER_Y - 0.25) continue;
    mb.cyl(x, WATER_Y + 0.01, z, s, s, 0.03, 8, [0.26, 0.42, 0.26]);
    if (R() < 0.4) mb.leaves([x + 0.08, WATER_Y + 0.12, z], 0.1, 7, [[0.95, 0.80, 0.84], [0.98, 0.94, 0.90]], R, 0, { len: 0.12, wid: 0.05 });
  }
  // bamboo grove
  for (let i = 0; L.grove && i < 130; i++) {
    const a = R() * 6.28, r = Math.sqrt(R()) * 8, x = N * L.grove[0] + Math.cos(a) * r * 1.2, z = N * L.grove[1] + Math.sin(a) * r, y = heightAt(x, z) - 0.05, h = 4.5 + R() * 3, lx = (R() - 0.5) * 0.9, lz = (R() - 0.5) * 0.9;
    if (riverDist(x, z) < 6 || (LAND && (ford(x, z) || roadDist(x, z) < 3.4))) continue;
    plant('bamboo', x, z, h / 6.2 * 1.02); mb.mute = true;
    mb.limb([x, y, z], [x + lx * 0.3, y + h * 0.6, z + lz * 0.3], 0.07, 0.055, [0.44, 0.52, 0.28], 4, 0, 0.3);
    mb.limb([x + lx * 0.3, y + h * 0.6, z + lz * 0.3], [x + lx, y + h, z + lz], 0.055, 0.02, [0.48, 0.56, 0.30], 4, 0.3, 0.9);
    for (let q = 0; q < 4; q++) { const f = 0.55 + q * 0.14; mb.leaves([x + lx * f + (R() - 0.5) * 0.5, y + h * f, z + lz * f + (R() - 0.5) * 0.5], 0.5, 12, [[0.40, 0.54, 0.26], [0.48, 0.60, 0.30]], R, 0.9, { len: 0.34, wid: 0.045, squash: 0.5, droop: 0.4 }); }
    mb.mute = false; if (i % 3 === 0) block(x, z, 0.8);
  }
  if (BIOME === 'bamboo') {                                             // a bamboo valley has groves wherever there is room for one
    const groves = L.grove ? [[N * L.grove[0], N * L.grove[1]]] : []; let tries = 0;
    while (groves.length < 5 && tries++ < 500) {
      const x = 14 + R() * (N - 28), z = 14 + R() * (N - 36);
      if (riverDist(x, z) < 13 || roadDist(x, z) < 9 || (Math.abs(x - roadX(z)) < 10 && z > N - 30) || ford(x, z) || Math.hypot(x - riverX(POOL_Z), z - POOL_Z) < 22 || PONDS.some(pd => Math.hypot(x - pd.x, z - pd.z) < pd.r + 12) || HILLS.some(h => Math.hypot(x - h[0], z - h[1]) < h[3] + 7) || groves.some(g => Math.hypot(x - g[0], z - g[1]) < 22)) continue;
      groves.push([x, z]);
      for (let i = 0; i < 100; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 6.5, cx = x + Math.cos(a) * r * 1.2, cz = z + Math.sin(a) * r; if (riverDist(cx, cz) < 6 || roadDist(cx, cz) < 3.4) continue; culm(cx, cz); if (i % 3 === 0) block(cx, cz, 0.8); }
      for (let i = 0; i < 9; i++) { const a = R() * 6.28, r = 6.5 + R() * 2.5, cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r; mb.cyl(cx, heightAt(cx, cz) - 0.03, cz, 0.1, 0.012, 0.3 + R() * 0.3, 5, [0.44, 0.34, 0.22]); }      // shoots coming up round its edge
    }
  }
  // boulders
  const boulder = (x, z, r) => { if (ford(x, z)) return; BOULDERS.push({ x, z, r }); const was = mb.mute, tip = inV(x, z, 6) ? 0 : Math.hypot(seenAt(x + 1.5, z) - seenAt(x - 1.5, z), seenAt(x, z + 1.5) - seenAt(x, z - 1.5)) / 3, sink = tip > 0.7 ? r * tip * 0.75 : 0; mb.mute = was || !inV(x, z, OUT + 2) && tip > 0.8; /* on a cliff no boulder stays: it is only counted */ mb.stone(x, seenAt(x, z) + r * 0.25 - sink, z, r * (0.9 + R() * 0.5), r * (0.6 + R() * 0.3), r * (0.9 + R() * 0.4), [0.50 + R() * 0.06, 0.49 + R() * 0.05, 0.46], R, 0.22); mb.mute = was; block(x, z, r * 0.8, r * 1.12); };
  for (const [hx, hz, , sg] of HILLS) for (let i = 0; i < 16; i++) { const a = R() * 6.28, r = sg * 0.95 + R() * 4.5; boulder(hx + Math.cos(a) * r, hz + Math.sin(a) * r, 0.7 + R() * 0.9); }
  for (let i = 0; i < 150; i++) { const x = -60 + R() * (N + 120), z = -60 + R() * (N + 120), inside = inV(x, z, 2); if (riverDist(x, z) < 8 || (inside && R() < 0.85)) continue; boulder(x, z, 0.9 + R() * (inside ? 0.8 : 2.6)); }
  // pines
  for (let i = 0; i < 2100; i++) {
    const x = -95 + R() * (N + 190), z = -95 + R() * (N + 190), inside = x > 2 && x < N - 2 && z > 2 && z < N - 2;
    if (riverDist(x, z) < 9 || roadDist(x, z) < 3.2 || Math.abs(x - roadX(z)) < 3.2 && z > N - 4) continue;
    if (inside && (vnoise(x * 0.07 + 5, z * 0.07 + 60) < 0.72 || HILLS.some(h => Math.hypot(x - h[0], z - h[1]) < h[3] * 0.9) || Math.hypot(x - roadX(z), z - (N - 10)) < 13)) continue;   // keep a clearing where the road arrives
    if (!inside && (heightAt(x, z, false) > 24 || R() < 0.25)) continue;
    tree(x, z, R() < (inside ? 0.8 : 0.93) ? 'pine' : 'cherry');
  }
  // stones lining the banks, a few standing in the stream
  STONES.length = 0;
  const bankStone = (x, z, r) => { const a = 1 + R() * 0.5, b = 0.55 + R() * 0.25, c = 0.9 + R() * 0.4; STONES.push({ x, z, r: r * 1.15, w: r * (a + c) * 0.46, top: Math.max(heightAt(x, z), WATER_Y - 0.25) + r * (0.22 + b) - Math.max(heightAt(x, z), WATER_Y - 0.5) }); return mb.stone(x, Math.max(heightAt(x, z), WATER_Y - 0.25) + r * 0.22, z, r * a, r * b, r * c, [0.47 + R() * 0.1, 0.47 + R() * 0.08, 0.44 + R() * 0.05], R, 0.16); };
  for (let z = -16; z < N + 16; z += 0.5) for (const side of [-1, 1]) {
    if (R() < 0.3) continue;
    const zz = z + R() * 0.5, rx = riverX(zz); let u = 1.6 + riverWiden(zz);
    while (u < 9 && heightAt(rx + side * u, zz) < WATER_Y + 0.02) u += 0.12;
    bankStone(rx + side * (u + (R() - 0.6) * 0.7), zz, 0.2 + R() * R() * 0.75);
  }
  for (const PD of PONDS) for (let i = 0; i < 46; i++) { const a = i / 46 * 6.28, r = PD.r + 1.75 + R() * 0.5; bankStone(PD.x + Math.cos(a) * r, PD.z + Math.sin(a) * r, 0.2 + R() * 0.4); }
  for (let i = 0; i < 120; i++) { const z = -10 + R() * (N + 20), x = riverX(z) + (R() - 0.5) * 2 * (2.5 + riverWiden(z)); bankStone(x, z, 0.25 + R() * 0.45); }
  // irises and rushes on the banks
  const iris = (x, z) => {
    const y = heightAt(x, z), n = 5 + (R() * 5 | 0), G1 = [0.30, 0.43, 0.27], G2 = [0.42, 0.55, 0.32];
    for (let i = 0; i < n; i++) { const a = R() * 6.28, ox = x + (R() - 0.5) * 0.3, oz = z + (R() - 0.5) * 0.3, h = 0.45 + R() * 0.45, lx = Math.cos(a) * 0.25, lz = Math.sin(a) * 0.25, w = 0.035; mb.tri([ox - lz * w * 4, y, oz + lx * w * 4], [ox + lz * w * 4, y, oz - lx * w * 4], [ox + lx, y + h, oz + lz], [G1, G1, G2], 0, 0, 0.8); }
    const f = 1 + (R() * 3 | 0);
    for (let i = 0; i < f; i++) { const ox = x + (R() - 0.5) * 0.3, oz = z + (R() - 0.5) * 0.3, h = 0.6 + R() * 0.3; mb.leaves([ox, y + h, oz], 0.09, 6, [[0.36, 0.33, 0.72], [0.48, 0.44, 0.84], [0.30, 0.26, 0.62]], R, 0.8, { len: 0.13, wid: 0.05, droop: 0.5 }); mb.tri([ox - 0.012, y, oz], [ox + 0.012, y, oz], [ox, y + h, oz], G1, 0, 0, 0.8); }
  };
  for (let i = 0; i < 6800; i++) {
    const x = -8 + R() * (N + 16), z = -8 + R() * (N + 16), d = riverDist(x, z);
    if (d < 4.7 || d > 8.5 || R() > 0.22 + 0.5 * vnoise(x * 0.2 + 3, z * 0.2)) continue;
    iris(x, z);
  }
  // reeds at the pond
  for (const PD of PONDS) for (let i = 0; i < 110; i++) {
    const a = R() * 6.28, r = PD.r + 1.5 + R() * 1.1, x = PD.x + Math.cos(a) * r, z = PD.z + Math.sin(a) * r, y = Math.max(heightAt(x, z), WATER_Y - 0.1), h = 0.9 + R() * 0.8;
    mb.tri([x - 0.05, y, z], [x + 0.05, y, z], [x + (R() - 0.5) * 0.3, y + h, z + (R() - 0.5) * 0.3], [[0.28, 0.40, 0.22], [0.28, 0.40, 0.22], [0.56, 0.62, 0.36]], 0, 0, 1);
    if (R() < 0.3) mb.box(x, y + h * 0.9, z, 0.07, 0.3, 0.07, [0.36, 0.26, 0.18]);
  }
  // shrubs and ferns under and between the trees
  for (let i = 0; i < 1300; i++) {
    const x = -10 + R() * (N + 20), z = -10 + R() * (N + 20);
    if (riverDist(x, z) < 5.2 || roadDist(x, z) < 2 || R() > 0.25 + 0.75 * vnoise(x * 0.09 + 50, z * 0.09 + 8)) continue;
    const y = heightAt(x, z), r = 0.35 + R() * 0.5, fern = R() < 0.4; plant(fern ? 'fern' : 'shrub', x, z, fern ? 0.9 + r * 0.5 : r * 1.7, 0.04); mb.mute = true;
    mb.leaves([x, y + r * 0.6, z], r, fern ? 26 : 44, fern ? [[0.30, 0.44, 0.22], [0.38, 0.52, 0.26]] : [[0.26, 0.38, 0.22], [0.34, 0.46, 0.25], [0.22, 0.32, 0.20]], R, 0.5, { len: fern ? 0.42 : 0.2, wid: fern ? 0.06 : 0.08, squash: fern ? 0.5 : 0.8, droop: fern ? 0.5 : 0.1 }); mb.mute = false;
  }
  if (BIOME === 'birch') for (let i = 0; i < 560; i++) {                // heather between the birches
    const x = R() * N, z = R() * N; if (riverDist(x, z) < 6 || roadDist(x, z) < 2.2 || vnoise(x * 0.11 + 7, z * 0.11 + 70) < 0.5) continue;
    const y = heightAt(x, z), r = 0.3 + R() * 0.35; mb.leaves([x, y + r * 0.5, z], r, 34, [[0.70, 0.36, 0.58], [0.80, 0.48, 0.68], [0.34, 0.44, 0.26]], R, 0.5, { len: 0.12, wid: 0.06, squash: 0.6 });
  }
  if (BIOME === 'cedar') for (let i = 0; i < 220; i++) {                // old stumps under the cedars, capped with moss, and more fern
    const x = R() * N, z = R() * N; if (riverDist(x, z) < 7 || roadDist(x, z) < 2.6 || vnoise(x * 0.07 + 5, z * 0.07 + 60) < 0.55) continue;
    const y = heightAt(x, z);
    if (i % 3 === 0) { mb.sw = 0; mb.cyl(x, y - 0.06, z, 0.3, 0.24, 0.42, 7, [0.33, 0.25, 0.19]); mb.blob(x, y + 0.36, z, 0.27, 0.07, 0.27, [0.30, 0.45, 0.22], R, 0.2, 0.06); }
    else mb.leaves([x, y + 0.3, z], 0.5, 26, [[0.26, 0.42, 0.22], [0.34, 0.50, 0.25]], R, 0.5, { len: 0.42, wid: 0.06, squash: 0.5, droop: 0.5 });
  }
  if (BIOME === 'maple' || BIOME === 'ginkgo') {                        // fallen leaves lie under the trees
    const COL = BIOME === 'maple' ? [[0.72, 0.22, 0.12], [0.84, 0.40, 0.14], [0.60, 0.16, 0.12]] : [[0.86, 0.74, 0.20], [0.92, 0.82, 0.30], [0.78, 0.66, 0.18]]; mb.sw = 0;
    for (const t of cherries) { if (!inV(t.x, t.z, 4)) continue; for (let i = 0; i < 22; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 3.2 * t.s, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r, y = heightAt(x, z) + 0.035, c = COL[(R() * 3) | 0], b = R() * 6.28, w = 0.1 + R() * 0.07; if (y < WATER_Y + 0.1) continue; for (const d of [0, 2.1, 4.2]) mb.raw([x + Math.cos(b + d) * w, y + (d ? 0 : 0.03), z + Math.sin(b + d) * w], [0, 1, 0], c, 0); } }
  }
  // meadow flowers
  for (let i = 0; i < 2300; i++) {
    const x = R() * N, z = R() * N; if (riverDist(x, z) < 5 || roadDist(x, z) < 1.4) continue;
    const y = heightAt(x, z);
    mb.leaves([x, y + 0.32 + R() * 0.2, z], 0.06, 5, R() < 0.5 ? [[0.96, 0.93, 0.84]] : [[0.93, 0.80, 0.36]], R, 0.8, { len: 0.07, wid: 0.035 });
  }
  // split-bamboo fences beside the road
  mb.mats = MATS;
  const fence = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 1.25), yaw = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n), y = heightAt(x, z); mb.box(x, y + 0.5, z, 0.11, 1.05, 0.11, C.bamboo); block(x, z, 0.5); }
    for (let i = 0; i < n; i++) { const xa = lerp(x0, x1, i / n), za = lerp(z0, z1, i / n), xb = lerp(x0, x1, (i + 1) / n), zb = lerp(z0, z1, (i + 1) / n); for (const hh of [0.42, 0.82]) mb.limb([xa, heightAt(xa, za) + hh, za], [xb, heightAt(xb, zb) + hh, zb], 0.035, 0.035, C.bamboo, 4); }
  };
  fence(roadX(N - 2) - 3.6, N - 1.5, roadX(N - 7) - 3.6, N - 6.5); fence(roadX(N - 9) + 3.4, N - 8.5, roadX(N - 13) + 3.6, N - 12.5);
  mb.mats = null;
  // ---- last of all (so that everything before stays where saved games expect it): the marshes, the grain fields, and what grows higher up
  { const Q = rng(77003), p = patches(), at = (kind, x, z, s, dy = 0.03) => FLORA.push({ kind, x, y: seenAt(x, z) - dy, z, s, yaw: Q() * 6.2832, t: Q(), extra: true });
    const around = (c, n, r0, r1, put) => { for (let i = 0; i < n; i++) { const a = Q() * 6.2832, r = Math.sqrt(r0 * r0 + Q() * (r1 * r1 - r0 * r0)); put(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r); } };
    for (const c of p.swamps) {
      const pools = [[0, 0, 2.6]]; for (let i = 0; i < 40 && pools.length < 9; i++) { const a = Q() * 6.28, r = Math.sqrt(Q()) * c.r * 0.68, x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.9 + Q() * 1.2; if (pools.every(o => Math.hypot(o[0] - x, o[1] - z) > (o[2] + s) * 0.72)) pools.push([x, z, s]); }
      for (const [dx, dz, s] of pools) { let y = -99; for (let i = 0; i < 6; i++) y = Math.max(y, seenAt(c.x + dx + Math.cos(i) * s * 0.5, c.z + dz + Math.sin(i) * s * 0.5)); FLORA.push({ kind: 'puddle', x: c.x + dx, y: y + 0.015 + pools.length * 0.0004, z: c.z + dz, s, yaw: Q() * 6.28, t: Q() }); if (s > 1.3) FLORA.push({ kind: 'lotus', x: c.x + dx + (Q() - 0.5) * s * 0.6, y: y + 0.03, z: c.z + dz + (Q() - 0.5) * s * 0.6, s: Math.min(1.2, s * 0.6), yaw: Q() * 6.28, t: Q() });
        around({ x: c.x + dx, z: c.z + dz }, 3, s * 0.8, s * 1.15, (x, z) => at('cattail', x, z, 0.7 + Q() * 0.5)); }
      around(c, 55, c.r * 0.55, c.r * 1.15, (x, z) => { if (riverDist(x, z) > 5) at('cattail', x, z, 0.6 + Q() * 0.6); });
      around(c, 40, 1, c.r * 1.2, (x, z) => at('fern', x, z, 0.8 + Q() * 0.7));
      around(c, 7, c.r * 0.35, c.r * 1.05, (x, z) => { at('snag', x, z, 0.7 + Q() * 0.6, 0.15); block(x, z, 0.3); });
      around(c, 6, c.r * 1.05, c.r * 1.4, (x, z) => { if (riverDist(x, z) > 5.5 && roadDist(x, z) > 3) { at('willow', x, z, 0.8 + Q() * 0.25, 0.1); block(x, z, 0.5); } });
    }
    for (const c of p.fields) { const turn = Q() * 3.14, ca = Math.cos(turn), sa = Math.sin(turn); for (let u = -5.2; u <= 5.2; u += 0.8) for (let v = -4.2; v <= 4.2; v += 0.55) { const x = c.x + u * ca - v * sa + (Q() - 0.5) * 0.14, z = c.z + u * sa + v * ca + (Q() - 0.5) * 0.14; if (roadDist(x, z) > 2.8 && riverDist(x, z) > 6) at('wheat', x, z, 0.85 + Q() * 0.3); } }
    // up the sides of the valley: spruces, then pines bent low, then only flowers (js/flora.js sows those itself)
    for (let i = 0; i < 2600; i++) { const x = -70 + Q() * (N + 140), z = -70 + Q() * (N + 140), y = seenAt(x, z); if (y < 6 || y > 27 || riverDist(x, z) < 9 || roadDist(x, z) < 4 || vnoise(x * 0.09 + 61, z * 0.09 + 17) < 0.45) continue;
      const high = y > 15 + Q() * 4; if (!high && Q() < 0.45) continue; at(high ? 'dwarfpine' : 'spruce', x, z, high ? 0.7 + Q() * 0.7 : 0.6 + Q() * 0.55, 0.15); if (!high && y > 8 && inV(x, z, 10)) block(x, z, 0.2); }      /* (the low ones stand on ground a house may want: they give way to it) */
  }
  return { mesh: mb.finish(), blockers, cherries };
}

// --- instanced grass -------------------------------------------------------
// one tuft: four tapered blades. Vertex = x, y (height fraction), z, t, lean x, lean z
export function buildTuft() {
  const R = rng(5), v = [];
  for (let b = 0; b < 9; b++) {
    const a = b * 0.75 + R(), sp = b ? 0.06 + R() * 0.20 : 0, ox = Math.cos(a) * sp, oz = Math.sin(a) * sp, ya = R() * 6.28, px = Math.cos(ya), pz = Math.sin(ya);
    const w = 0.017 + R() * 0.012, hf = 0.55 + R() * 0.45, lm = 0.4 + R() * 1.0, lx = Math.cos(a) * lm, lz = Math.sin(a) * lm, m = 0.55;   // blades splay outward from the clump
    const P = (side, t, k) => v.push(ox + px * w * side * k, hf * t, oz + pz * w * side * k, t, lx, lz);
    P(-1, 0, 1); P(1, 0, 1); P(1, m, 0.8); P(-1, 0, 1); P(1, m, 0.8); P(-1, m, 0.8); P(-1, m, 0.8); P(1, m, 0.8); P(0, 1, 0);
  }
  return new Float32Array(v);
}
// instance = x, y, z, height, yaw, seed, r, g, b. Random order, so drawing the first n thins the field evenly.
export function buildGrass(count) {
  const R = rng(909), out = new Float32Array(count * 9); let n = 0, tries = 0;
  const lo = -14, span = N + 28;
  while (n < count && tries++ < count * 4) {
    const x = lo + R() * span, z = lo + R() * span, d = riverDist(x, z);
    if (d < 4.55 || roadDist(x, z) < 1.25) continue;
    const y = heightAt(x, z); if (heightAt(x, z, false) < WATER_Y + 0.06) continue;
    const patch = vnoise(x * 0.13 + 70, z * 0.13 + 33), dry = sstep(0.5, 0.8, vnoise(x * 0.07 + 90, z * 0.07 + 20)), bank = 1 - sstep(4.6, 9.5, d);
    if (R() > 0.45 + 0.55 * patch + bank) continue;
    const h = (0.26 + 0.34 * R()) * (0.8 + 0.6 * patch) + bank * (0.45 + 0.55 * R()) + dry * 0.3 * R();
    let c = mix3([0.30, 0.42, 0.19], [0.46, 0.54, 0.25], vnoise(x * 0.16 + 40, z * 0.16));
    c = mix3(c, [0.70, 0.66, 0.42], Math.max(dry * 0.85, R() < 0.12 ? 0.7 : 0) * (0.6 + 0.4 * R()));
    c = mix3(c, [0.58, 0.60, 0.34], bank * 0.45);
    if (TINT) c = [c[0] * TINT[0], c[1] * TINT[1], c[2] * TINT[2]];
    const j = 0.88 + R() * 0.24, o = n * 9;
    out[o] = x; out[o + 1] = y - 0.02; out[o + 2] = z; out[o + 3] = h; out[o + 4] = R() * 6.2832; out[o + 5] = R() * 6.2832; out[o + 6] = c[0] * j; out[o + 7] = c[1] * j; out[o + 8] = c[2] * j;
    n++;
  }
  return { data: out, count: n };
}

// water surface wherever the ground dips below the water line (river, pool, stream, pond).
// Each vertex stores water depth in its red channel for the shader.
export function buildWater() {
  const mb = new MB(), up = [0, 1, 0], lo = -40, n = N + 80, Hh = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) Hh[i + j * (n + 1)] = heightAt(lo + i, lo + j);
  const V = (i, j) => [[lo + i, WATER_Y, lo + j], [clamp((WATER_Y - Hh[i + j * (n + 1)]) / 0.85, 0, 1), 0, 0]];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = i + j * (n + 1);
    if (Math.min(Hh[k], Hh[k + 1], Hh[k + n + 1], Hh[k + n + 2]) > WATER_Y + 0.3) continue;
    const a = V(i, j), b = V(i, j + 1), c = V(i + 1, j + 1), d = V(i + 1, j);
    for (const v of [a, b, c, a, c, d]) mb.raw(v[0], up, v[1]);
  }
  const W = (u, z) => { const x = riverX(z) + u; return [[x, WATER_Y, z], [clamp((WATER_Y - heightAt(x, z)) / 0.85, 0, 1), 0, 0]]; };
  for (const [z0, z1] of [[-150, lo], [lo + n, N + 150]]) for (let z = z0; z < z1; z += 2) for (let u = -10; u < 10; u += 2) {   // the river beyond the valley
    const a = W(u, z), b = W(u, z + 2), c = W(u + 2, z + 2), d = W(u + 2, z);
    for (const v of [a, b, c, a, c, d]) mb.raw(v[0], up, v[1]);
  }
  return mb.finish();
}
// petals under each cherry; the shader lifts and drifts them by a per-petal seed
export function buildPetals(cherries) {
  const mb = new MB(), R = rng(77), up = [0, 1, 0];
  for (const t of cherries) {
    if (t.x < -6 || t.x > N + 6 || t.z < -6 || t.z > N + 6) continue;
    for (let i = 0; i < 16; i++) {
      const x = t.x + (R() - 0.5) * 6, z = t.z + (R() - 0.5) * 6, y = Math.max(heightAt(x, z), WATER_Y) + 0.06, a = R() * 6.28, seed = 0.03 + R() * 0.97, r = 0.09 + R() * 0.05;
      const col = R() < 0.4 ? [1.0, 0.86, 0.9] : [1.0, 0.68, 0.78];
      mb.raw([x + Math.cos(a) * r, y, z + Math.sin(a) * r], up, col, seed); mb.raw([x + Math.cos(a + 2.1) * r, y + 0.05, z + Math.sin(a + 2.1) * r], up, col, seed); mb.raw([x + Math.cos(a + 4.2) * r, y, z + Math.sin(a + 4.2) * r], up, col, seed);
    }
  }
  return mb.finish();
}

// ---------- the structure kit ----------
// Every structure is authored in a stable local frame: origin at the footprint
// centre, y = 0 at the finished floor, +Z towards the entrance. Footprint,
// entrance and steps live in that frame; placement applies one translation,
// yaw and elevation to all of them together.
export const C = {
  stone: [0.52, 0.52, 0.49], stoneD: [0.40, 0.41, 0.39], wood: [0.36, 0.27, 0.20], woodD: [0.24, 0.18, 0.14], woodL: [0.52, 0.42, 0.30], woodL2: [0.47, 0.37, 0.26],
  plaster: [0.74, 0.71, 0.63], thatch: [0.55, 0.49, 0.36], thatch2: [0.50, 0.44, 0.32], thatchD: [0.36, 0.31, 0.23], tile: [0.27, 0.29, 0.31], tile2: [0.31, 0.33, 0.36], tileD: [0.18, 0.19, 0.21],
  tatami: [0.60, 0.60, 0.40], red: [0.60, 0.23, 0.17], paper: [0.95, 0.90, 0.74], white: [0.78, 0.77, 0.73], bamboo: [0.55, 0.57, 0.36], dark: [0.10, 0.09, 0.08],
};
// material ids read by the shader for surface detail
export const MATS = new Map([[C.thatch, 2], [C.thatch2, 2], [C.thatchD, 2], [C.wood, 3], [C.woodD, 3], [C.woodL, 3], [C.woodL2, 3], [C.red, 10], [C.bamboo, 11], [C.tatami, 9], [C.stone, 4], [C.stoneD, 4], [C.plaster, 5], [C.white, 5], [C.tile, 6], [C.tile2, 6], [C.tileD, 6]]);


export const KIT = {
  house: {
    name: 'House', w: 6, d: 5, h: 5.0, tiers: 2, dur: 9,
    cost: [{ wood: 12, stone: 4 }, { wood: 16, stone: 8, rice: 10 }],
    tierName: ['Thatched house', 'Two-tier house'], change: ['', 'Adds a stepped upper roof and a veranda. Houses 2 villagers.'],
    stageNames: ['Foundation', 'Posts', 'Beams', 'Walls', 'Roof', 'Veranda', 'Upper frame', 'Upper roof'],
  },
  store: {
    name: 'Storehouse', w: 5, d: 6, h: 5.2, tiers: 2, dur: 10,
    cost: [{ wood: 16, stone: 10 }, { wood: 20, stone: 14 }],
    tierName: ['Storehouse', 'Vented storehouse'], change: ['', 'Adds a ridge vent cupola and rain barrels. Doubles stone income.'],
    stageNames: ['Foundation', 'Posts', 'Beams', 'Walls', 'Roof', 'Barrels', 'Cupola frame', 'Cupola roof'],
  },
  tower: {
    name: 'Watchtower', w: 3, d: 3, h: 7.4, tiers: 2, dur: 8,
    cost: [{ wood: 14, stone: 8 }, { wood: 12, stone: 12 }],
    tierName: ['Watchtower', 'Bannered watchtower'], change: ['', 'Adds a skirt roof and a signal banner.'],
    stageNames: ['Foundation', 'Posts', 'Bracing', 'Gallery', 'Roof', 'Skirt roof', 'Banner pole', 'Banner'],
  },
  bridge: {
    name: 'Bridge', w: 10, d: 2.4, h: 1.6, tiers: 1, dur: 9, cost: [{ wood: 18, stone: 6 }],
    tierName: ['Timber bridge'], change: [''], stageNames: ['Abutments', 'Beams', 'Deck', 'Rails'],
  },
  // what a village builds once it has learned how (js/society.js): each is unlocked by a discovery, and most are paid for partly from the treasury
  field: {
    name: 'Rice field', w: 7, d: 6, h: 1.9, tiers: 1, dur: 5, cost: [{ wood: 4, stone: 2 }],
    tierName: ['Rice field'], change: [''], stageNames: ['Banks', 'Water', 'Shoots', 'Scarecrow'],
  },
  workshop: {
    name: 'Workshop', w: 5, d: 5, h: 4.4, tiers: 2, dur: 9,
    cost: [{ wood: 14, stone: 6, mon: 40 }, { wood: 8, stone: 16, mon: 60 }],
    tierName: ['Weaving shed', 'Weaving shed and forge'], change: ['', 'Adds a stone hearth, a chimney and an anvil. Smiths can work here.'],
    stageNames: ['Foundation', 'Posts', 'Beams', 'Walls', 'Roof', 'Hearth', 'Anvil', 'Chimney cap'],
  },
  market: {
    name: 'Market', w: 7, d: 5, h: 4.6, tiers: 2, dur: 10,
    cost: [{ wood: 20, stone: 8, mon: 80 }, { wood: 12, stone: 6, mon: 120 }],
    tierName: ['Market hall', 'Bannered market'], change: ['', 'Adds a banner mast and a row of lanterns. Caravans carry more.'],
    stageNames: ['Foundation', 'Posts', 'Beams', 'Stalls', 'Roof', 'Mast', 'Banner', 'Lanterns'],
  },
  school: {
    name: 'School', w: 6, d: 5, h: 5.6, tiers: 1, dur: 10, cost: [{ wood: 18, stone: 10, mon: 100 }],
    tierName: ['Schoolhouse'], change: [''], stageNames: ['Foundation', 'Posts', 'Beams', 'Walls', 'Roof', 'Turret', 'Bell', 'Turret roof'],
  },
  // the village's public life (js/civic.js)
  shop: {
    name: 'Shop', w: 5, d: 5, h: 4.4, tiers: 1, dur: 8, cost: [{ wood: 14, stone: 6, mon: 30 }],
    tierName: ['General store'], change: [''], stageNames: ['Foundation', 'Posts', 'Beams', 'Walls', 'Roof', 'Awning', 'Sign'],
  },
  hall: {
    name: 'Council hall', w: 7, d: 6, h: 6.2, tiers: 1, dur: 12, cost: [{ wood: 26, stone: 16, mon: 90 }],
    tierName: ['Council hall'], change: [''], stageNames: ['Foundation', 'Posts', 'Beams', 'Walls', 'Lower roof', 'Upper frame', 'Upper roof', 'Drum'],
  },
  jail: {
    name: 'Lock-up', w: 5, d: 4, h: 3.8, tiers: 1, dur: 8, cost: [{ wood: 10, stone: 20, mon: 40 }],
    tierName: ['Lock-up'], change: [''], stageNames: ['Foundation', 'Stone walls', 'Bars', 'Door', 'Roof'],
  },
  grave: {
    name: 'Burial ground', w: 7, d: 6, h: 2.2, tiers: 1, dur: 5, cost: [{ wood: 6, stone: 8 }],
    tierName: ['Burial ground'], change: [''], stageNames: ['Fence', 'Path', 'Offering stone', 'Lanterns'],
  },
  post: {
    name: 'Guard post', w: 5, d: 5, h: 5.0, tiers: 1, dur: 9, cost: [{ wood: 18, stone: 12, mon: 60 }],
    tierName: ['Guard post'], change: [''], stageNames: ['Foundation', 'Posts', 'Beams', 'Walls', 'Roof', 'Rack', 'Alarm board'],
  },
  mill: {
    name: 'Mill', w: 5, d: 5, h: 4.6, tiers: 1, dur: 10, cost: [{ wood: 22, stone: 12, mon: 80 }],
    tierName: ['Water mill'], change: [''], stageNames: ['Foundation', 'Posts', 'Beams', 'Walls', 'Roof', 'Axle', 'Spokes', 'Rim'],
  },
};

const W3 = -3;                                             // wood material id, for limbs and balls (they bypass the colour lookup)
const rotXm = (x, y, z, ang) => { const m = M.ident(), c = Math.cos(ang), s = Math.sin(ang); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; m[12] = x; m[13] = y; m[14] = z; return m; };
export function plinthAndSteps(mb, w, d, f, porch) {
  const SR = rng(11);                      // fixed seed: a rebuilt mesh (ghost, upgrade) matches the first one exactly
  mb.part(0, 0); mb.box(0, -f.pd / 2, 0, w + 0.5, f.pd, d + 0.5, C.stone, C.stone);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mb.stone(sx * (w / 2 + 0.28), -f.pd + 0.3, sz * (d / 2 + 0.28), 0.34, 0.26, 0.34, [0.50, 0.50, 0.47], SR, 0.12);   // corner stones
  mb.part(0, 1); mb.box(0, 0.03, 0, w - 0.1, 0.06, d - 0.1, C.tatami);
  const n = Math.max(1, Math.ceil(f.drop / 0.2)), rise = f.drop / n;
  for (let i = 0; i < n; i++) {           // steps descend from the threshold to the surveyed ground
    mb.part(0, 2 + i);
    const top = -(i + 1) * rise + 0.001, hgt = f.pd - (i + 1) * rise + 0.3;
    mb.box(0, top - Math.max(0.2, hgt) / 2, d / 2 + 0.25 + 0.17 + i * 0.34, 1.5, Math.max(0.2, hgt), 0.34, C.stoneD, C.stone);
  }
  if (porch) {                             // a plank veranda either side of the steps, on short posts
    let k = 20;
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 5; i++) { mb.part(0, k++); mb.box(sx * (1.0 + 0.42 * i), -0.07, d / 2 + 0.62, 0.4, 0.08, 0.95, i % 2 ? C.woodL : C.woodL2); }
      mb.part(0, k++); mb.box(sx * 1.85, -0.16, d / 2 + 1.05, 2.1, 0.1, 0.1, C.wood);
      for (const px of [0.85, 2.85]) mb.box(sx * px, -0.16 - f.pd / 2, d / 2 + 1.05, 0.12, f.pd, 0.12, C.wood);
    }
  }
}
// timber frame: sills, posts and top plates, then rails that sit proud of the plaster
export function frame(mb, w, d, hgt, cols, sideZ = [0]) {
  const zs = [-d / 2 + 0.15, d / 2 - 0.15], xe = w / 2 - 0.11; let k = 0;
  mb.part(1, k++); for (const z of zs) mb.box(0, 0.09, z, w, 0.18, 0.24, C.woodD); for (const sx of [-1, 1]) mb.box(sx * xe, 0.09, 0, 0.24, 0.18, d - 0.3, C.woodD);
  for (const z of zs) for (const x of cols) { mb.part(1, k++); mb.box(x, hgt / 2, z, 0.2, hgt, 0.2, C.wood); }
  for (const sx of [-1, 1]) for (const z of sideZ) { mb.part(1, k++); mb.box(sx * xe, hgt / 2, z, 0.2, hgt, 0.2, C.wood); }
  mb.part(2, 0); mb.box(0, hgt, zs[0], w, 0.2, 0.24, C.woodD);
  mb.part(2, 1); mb.box(0, hgt, zs[1], w, 0.2, 0.24, C.woodD);
  mb.part(2, 2); mb.box(-xe, hgt, 0, 0.24, 0.2, d - 0.3, C.woodD);
  mb.part(2, 3); mb.box(xe, hgt, 0, 0.24, 0.2, d - 0.3, C.woodD);
}
export function walls(mb, w, d, hgt, col, doorW, skirt, rails = [0.72, 1.95]) {
  const t = 0.1, zf = d / 2 - 0.15, x = w / 2 - 0.11; let k = 0;
  const panel = (cx, cy, cz, sx, sy, sz) => {
    mb.part(3, k++);
    if (skirt) { mb.box(cx, 0.45, cz, sx + (sx > sz ? 0 : 0.06), 0.9, sz + (sz > sx ? 0 : 0.06), skirt); mb.box(cx, cy + 0.45, cz, sx, sy - 0.9, sz, col); }
    else mb.box(cx, cy, cz, sx, sy, sz, col);
  };
  panel(0, hgt / 2, -zf, w - 0.4, hgt - 0.1, t);
  panel(-x, hgt / 2, 0, t, hgt - 0.1, d - 0.5);
  panel(x, hgt / 2, 0, t, hgt - 0.1, d - 0.5);
  const side = (w - 0.4 - doorW) / 2;
  panel(-(doorW / 2 + side / 2), hgt / 2, zf, side, hgt - 0.1, t);
  panel(doorW / 2 + side / 2, hgt / 2, zf, side, hgt - 0.1, t);
  mb.part(3, k++); mb.box(0, 2.0 + (hgt - 2.0) / 2, zf, doorW, hgt - 2.0, t, C.woodD);      // lintel above a 2.0 m opening
  mb.part(3, k++); mb.box(0, 1.0, -zf + 0.2, w - 0.6, 2.0, 0.05, C.dark);                    // interior shadow
  for (const yy of rails) {                                                                  // horizontal rails tie the posts together
    mb.part(3, k++); mb.box(0, yy, -zf, w - 0.3, 0.11, 0.15, C.wood);
    for (const sx of [-1, 1]) mb.box(sx * x, yy, 0, 0.15, 0.11, d - 0.4, C.wood);
    if (yy < 2) for (const sx of [-1, 1]) mb.box(sx * (doorW / 2 + side / 2), yy, zf, side, 0.11, 0.15, C.wood); else mb.box(0, yy, zf, w - 0.3, 0.11, 0.15, C.wood);
  }
}
// A hipped roof laid in courses from the eaves up. t runs 0 at the eave to 1 at the ridge (along X).
// convex gives a rounded thatch; otherwise the slope is concave, with eaves that kick out.
export function hipRoof(mb, stage, key, y0, W, D, h, o) {
  const rings = o.rings || 5, inset = o.inset ?? D / 2, t1 = o.tMax ?? 1, pw = o.pow || 1.5;
  const R = (i) => { const t = t1 * i / rings, prof = o.convex ? 1 - Math.pow(1 - t, pw) : Math.pow(t, pw); return { hx: W / 2 - t * inset, hz: D / 2 * (1 - t), y: y0 + h * prof }; };
  const r0 = R(0), th = o.thick ?? 0.25, yb = r0.y - th;
  mb.part(stage, key);                                       // eave edge and the underside
  mb.quad([-r0.hx, yb, r0.hz], [r0.hx, yb, r0.hz], [r0.hx, r0.y, r0.hz], [-r0.hx, r0.y, r0.hz], o.under);
  mb.quad([r0.hx, yb, -r0.hz], [-r0.hx, yb, -r0.hz], [-r0.hx, r0.y, -r0.hz], [r0.hx, r0.y, -r0.hz], o.under);
  mb.quad([r0.hx, yb, r0.hz], [r0.hx, yb, -r0.hz], [r0.hx, r0.y, -r0.hz], [r0.hx, r0.y, r0.hz], o.under);
  mb.quad([-r0.hx, yb, -r0.hz], [-r0.hx, yb, r0.hz], [-r0.hx, r0.y, r0.hz], [-r0.hx, r0.y, -r0.hz], o.under);
  mb.quad([-r0.hx, yb, -r0.hz], [r0.hx, yb, -r0.hz], [r0.hx, yb, r0.hz], [-r0.hx, yb, r0.hz], o.soffit || o.under);
  for (let i = 0; i < rings; i++) {
    const a = R(i), b = R(i + 1), col = i % 2 ? (o.col2 || o.col) : o.col;
    mb.part(stage, key + 1 + i);
    mb.quad([-a.hx, a.y, a.hz], [a.hx, a.y, a.hz], [b.hx, b.y, b.hz], [-b.hx, b.y, b.hz], col);
    mb.quad([a.hx, a.y, -a.hz], [-a.hx, a.y, -a.hz], [-b.hx, b.y, -b.hz], [b.hx, b.y, -b.hz], col);
    mb.quad([a.hx, a.y, a.hz], [a.hx, a.y, -a.hz], [b.hx, b.y, -b.hz], [b.hx, b.y, b.hz], col);
    mb.quad([-a.hx, a.y, -a.hz], [-a.hx, a.y, a.hz], [-b.hx, b.y, b.hz], [-b.hx, b.y, -b.hz], col);
  }
  const top = R(rings);
  if (o.ribs) {                                              // raised tile ribs running up the two long slopes
    mb.part(stage, key + rings + 1);
    for (let x = -top.hx; x <= top.hx + 0.01; x += o.ribs) for (const sz of [-1, 1]) for (let i = 0; i < rings; i++) { const a = R(i), b = R(i + 1); mb.limb([x, a.y + 0.03, sz * a.hz], [x, b.y + 0.03, sz * b.hz], 0.045, 0.045, o.col2 || o.col, 4, -6, -6); }
  }
  return top;
}

export function paperWin(mb, x, y, z, w, h, alongX, bars = 1) {
  const t = 0.05, sx = alongX ? w : t, sz = alongX ? t : w;
  mb.sw = -1; mb.box(x, y, z, sx, h, sz, C.paper); mb.sw = 0;
  const e = 0.035, ox = alongX ? 0 : Math.sign(x) * e, oz = alongX ? Math.sign(z) * e : 0;
  for (let i = 1; i <= bars; i++) { const q = -w / 2 + w * i / (bars + 1); mb.box(x + ox + (alongX ? q : 0), y, z + oz + (alongX ? 0 : q), alongX ? 0.04 : t, h, alongX ? t : 0.04, C.woodD); }   // lattice
  mb.box(x + ox, y, z + oz, alongX ? w : t, 0.05, alongX ? t : w, C.woodD);
  mb.box(x + ox, y + h / 2, z + oz, alongX ? w + 0.1 : t, 0.07, alongX ? t : w + 0.1, C.woodD);
  mb.box(x + ox, y - h / 2, z + oz, alongX ? w + 0.1 : t, 0.07, alongX ? t : w + 0.1, C.woodD);
}
export function lantern(mb, x, y, z, s, col) {
  mb.box(x, y + s * 0.62, z, s * 1.25, s * 0.18, s * 1.25, C.woodD);
  mb.sw = -1; mb.box(x, y, z, s, s * 1.1, s, col || C.paper); mb.sw = 0;
  mb.box(x, y - s * 0.62, z, s * 0.9, s * 0.14, s * 0.9, C.woodD);
}
function buildHouse(mb, tier, f) {
  const w = 6, d = 5, H = 2.4, zf = d / 2 - 0.15;
  plinthAndSteps(mb, w, d, f, true);
  frame(mb, w, d, H, [-2.85, -0.7, 0.7, 2.85]);
  walls(mb, w, d, H, C.plaster, 1.2);
  mb.part(3, 30); paperWin(mb, -1.85, 1.35, d / 2 - 0.08, 1.0, 0.85, true, 3);
  mb.part(3, 31); paperWin(mb, 1.85, 1.35, d / 2 - 0.08, 1.0, 0.85, true, 3);
  mb.part(3, 32); paperWin(mb, -w / 2 + 0.04, 1.35, 1.2, 1.3, 0.85, false, 3);
  mb.part(3, 33); paperWin(mb, w / 2 - 0.04, 1.35, 1.2, 1.3, 0.85, false, 3);
  mb.part(3, 34); paperWin(mb, 0, 1.35, -d / 2 + 0.08, 1.6, 0.85, true, 4);
  // a sliding door stands half open: timber kick panel below, papered lattice above
  mb.part(3, 35); mb.box(-0.3, 0.3, zf + 0.06, 0.6, 0.56, 0.05, C.woodL); mb.sw = -1; mb.box(-0.3, 1.27, zf + 0.06, 0.6, 1.36, 0.04, C.paper); mb.sw = 0;
  for (const dx of [-0.3, 0, 0.3]) mb.box(-0.3 + dx, 1.0, zf + 0.085, 0.04, 1.95, 0.03, C.woodD);
  for (const yy of [0.6, 1.05, 1.5, 1.95]) mb.box(-0.3, yy, zf + 0.085, 0.62, 0.04, 0.03, C.woodD);
  mb.part(3, 36); mb.sw = 0.3; for (let i = 0; i < 3; i++) mb.box(-0.4 + i * 0.4, 1.78, zf + 0.13, 0.36, 0.46, 0.02, [0.18, 0.24, 0.40]); mb.sw = 0;   // door curtain
  mb.box(0, 2.03, zf + 0.13, 1.3, 0.05, 0.05, C.woodD);
  mb.part(3, 37); lantern(mb, 0.95, 1.8, d / 2 + 0.12, 0.24);
  mb.part(3, 39); for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) { const z0 = -1.7 + i * 0.19 + r * 0.095; mb.limb([w / 2 - 0.02, 0.1 + r * 0.165, z0], [w / 2 + 0.24, 0.1 + r * 0.165, z0], 0.09, 0.09, i % 2 ? C.woodL : C.wood, 6, W3, W3); }   // firewood stacked against the wall
  mb.part(3, 40); mb.box(1.9, 0.22, d / 2 + 0.72, 0.9, 0.06, 0.3, C.woodL); for (const sx of [-1, 1]) mb.box(1.9 + sx * 0.36, 0.08, d / 2 + 0.72, 0.06, 0.24, 0.26, C.wood);   // bench on the veranda
  // thatch laid in courses, rounded and thick at the eaves
  const top = hipRoof(mb, 4, 0, H - 0.3, w + 1.7, d + 2.1, 2.55, { rings: 6, inset: 2.05, convex: true, pow: 1.65, thick: 0.4, col: C.thatch, col2: C.thatch2, under: C.thatchD, soffit: C.woodD });
  mb.part(4, 20); mb.box(0, top.y + 0.06, 0, top.hx * 2 + 0.5, 0.26, 0.6, C.thatchD);
  for (let i = 0; i < 5; i++) {                                         // crossed ridge poles hold the cap down
    const x = -top.hx + top.hx * 2 * i / 4; mb.part(4, 21 + i);
    for (const sg of [-1, 1]) { mb.push(rotXm(x, top.y + 0.12, 0, sg * 0.62)); mb.box(0, 0.12, 0, 0.09, 0.95, 0.09, C.woodL); mb.pop(); }
  }
  if (tier >= 2) {
    let k = 0;
    for (let i = 0; i < 9; i++) { mb.part(5, k++); mb.box(-w / 2 - 0.62, -0.07, -1.9 + i * 0.5, 0.95, 0.08, 0.46, i % 2 ? C.woodL : C.woodL2); }   // side veranda
    mb.part(5, k++); mb.box(-w / 2 - 1.05, -0.16, 0.1, 0.1, 0.1, 4.5, C.wood); for (const z of [-2, 0.1, 2.2]) mb.box(-w / 2 - 1.05, -0.16 - f.pd / 2, z, 0.12, f.pd, 0.12, C.wood);
    k = 0;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { mb.part(6, k++); mb.box(sx * 1.35, H + 2.0, sz * 0.8, 0.16, 1.6, 0.16, C.wood); }
    mb.part(6, k++); mb.box(0, H + 2.25, 0.8, 2.7, 1.0, 0.08, C.plaster); paperWin(mb, 0, H + 2.3, 0.84, 1.3, 0.5, true, 3);
    mb.part(6, k++); mb.box(0, H + 2.25, -0.8, 2.7, 1.0, 0.08, C.plaster); paperWin(mb, 0, H + 2.3, -0.84, 1.3, 0.5, true, 3);
    mb.part(6, k++); mb.box(-1.35, H + 2.25, 0, 0.08, 1.0, 1.6, C.plaster);
    mb.part(6, k++); mb.box(1.35, H + 2.25, 0, 0.08, 1.0, 1.6, C.plaster);
    const t2 = hipRoof(mb, 7, 0, H + 2.74, 4.3, 3.2, 1.0, { rings: 4, inset: 1.2, pow: 1.5, thick: 0.14, col: C.tile, col2: C.tile2, under: C.tileD, soffit: C.woodD, ribs: 0.45 });
    mb.part(7, 12); mb.box(0, t2.y + 0.05, 0, t2.hx * 2 + 0.3, 0.14, 0.22, C.tileD); for (const sx of [-1, 1]) mb.box(sx * (t2.hx + 0.15), t2.y + 0.14, 0, 0.14, 0.26, 0.26, C.tileD);
  }
}

function buildStore(mb, tier, f) {
  const w = 5, d = 6, H = 3.0, zf = d / 2 - 0.15;
  plinthAndSteps(mb, w, d, f);
  frame(mb, w, d, H, [-2.35, 2.35], [-1.5, 1.5]);
  walls(mb, w, d, H, C.white, 1.3, [0.26, 0.28, 0.31], [2.55]);
  mb.part(3, 30); paperWin(mb, -w / 2 + 0.04, 2.1, 0, 0.8, 0.5, false, 4);
  mb.part(3, 31); paperWin(mb, w / 2 - 0.04, 2.1, 0, 0.8, 0.5, false, 4);
  // heavy double doors, banded with iron
  mb.part(3, 32); for (const sx of [-1, 1]) { mb.box(sx * 0.325, 1.0, zf + 0.07, 0.63, 1.96, 0.09, C.woodD); for (const yy of [0.35, 1.0, 1.65]) mb.box(sx * 0.325, yy, zf + 0.125, 0.63, 0.07, 0.03, C.tileD); mb.box(sx * 0.07, 1.0, zf + 0.14, 0.05, 0.14, 0.04, C.tile2); }
  mb.part(3, 33); lantern(mb, -1.0, 1.85, d / 2 + 0.12, 0.26);
  mb.part(3, 34); lantern(mb, 1.0, 1.85, d / 2 + 0.12, 0.26);
  mb.part(4, 0); for (let i = 0; i <= 12; i++) { const z = -d / 2 - 0.6 + (d + 1.2) * i / 12; for (const sx of [-1, 1]) mb.box(sx * (w / 2 + 0.45), H + 0.02, z, 1.1, 0.1, 0.1, C.wood); }   // rafter tails under the eaves
  // broad tiled roof, ridge along the long axis
  mb.push(M.trs(0, 0, 0, Math.PI / 2));
  const top = hipRoof(mb, 4, 1, H + 0.1, d + 2.1, w + 2.1, 1.75, { rings: 5, inset: 2.1, pow: 1.55, thick: 0.2, col: C.tile, col2: C.tile2, under: C.tileD, soffit: C.woodD });
  mb.part(4, 12); mb.box(0, top.y + 0.06, 0, top.hx * 2 + 0.4, 0.2, 0.3, C.tileD); for (const sx of [-1, 1]) mb.box(sx * (top.hx + 0.2), top.y + 0.2, 0, 0.16, 0.34, 0.34, C.tileD);
  mb.pop();
  mb.part(4, 13); for (let z = -top.hx; z <= top.hx + 0.01; z += 0.5) for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) {   // tile ribs
    const R = (q) => { const t = q / 5; return [sx * (w + 2.1) / 2 * (1 - t), H + 0.13 + 1.75 * Math.pow(t, 1.55)]; }, a = R(i), b = R(i + 1);
    mb.limb([a[0], a[1], z], [b[0], b[1], z], 0.045, 0.045, C.tile2, 4, -6, -6);
  }
  if (tier >= 2) {
    mb.part(5, 0); mb.cyl(-1.7, 0, d / 2 + 0.35, 0.3, 0.34, 0.75, 10, C.woodL); mb.cyl(-1.7, 0.75, d / 2 + 0.35, 0.36, 0.36, 0.05, 10, C.woodD);
    mb.part(5, 1); mb.cyl(1.7, 0, d / 2 + 0.35, 0.3, 0.34, 0.75, 10, C.woodL); mb.cyl(1.7, 0.75, d / 2 + 0.35, 0.36, 0.36, 0.05, 10, C.woodD);
    let k = 0;
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) { mb.part(6, k++); mb.box(sx * 0.5, top.y + 0.4, sz * 0.9, 0.12, 0.8, 0.12, C.wood); }
    mb.part(6, k++); mb.box(0, top.y + 0.4, 0, 0.9, 0.5, 1.7, C.white);
    mb.push(M.trs(0, 0, 0, Math.PI / 2)); hipRoof(mb, 7, 0, top.y + 0.8, 3.0, 2.0, 0.55, { rings: 3, inset: 0.9, pow: 1.4, thick: 0.1, col: C.tile, col2: C.tile2, under: C.tileD }); mb.pop();
  }
}

function buildTower(mb, tier, f) {
  const w = 3, d = 3, H = 5.2, G = 3.7;
  plinthAndSteps(mb, w, d, f);
  let k = 0;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { mb.part(1, k++); mb.box(sx * 1.2, H / 2, sz * 1.2, 0.24, H, 0.24, C.wood); }
  k = 0;
  for (const yy of [0.3, 1.9, 3.3]) {
    mb.part(2, k++); mb.box(0, yy, -1.2, 2.4, 0.14, 0.14, C.woodD);
    mb.part(2, k++); mb.box(-1.2, yy, 0, 0.14, 0.14, 2.4, C.woodD);
    mb.part(2, k++); mb.box(1.2, yy, 0, 0.14, 0.14, 2.4, C.woodD);
  }
  for (const [y0, y1] of [[0.35, 1.85], [1.95, 3.25]]) {                // cross-bracing on the back and both sides
    mb.part(2, k++); mb.limb([-1.15, y0, -1.2], [1.15, y1, -1.2], 0.05, 0.05, C.woodL, 4, W3, W3); mb.limb([1.15, y0, -1.2], [-1.15, y1, -1.2], 0.05, 0.05, C.woodL, 4, W3, W3);
    for (const sx of [-1, 1]) { mb.part(2, k++); mb.limb([sx * 1.2, y0, -1.15], [sx * 1.2, y1, 1.15], 0.05, 0.05, C.woodL, 4, W3, W3); mb.limb([sx * 1.2, y0, 1.15], [sx * 1.2, y1, -1.15], 0.05, 0.05, C.woodL, 4, W3, W3); }
  }
  for (let i = 0; i < 9; i++) { mb.part(2, k++); mb.box(0, 0.35 + i * 0.4, 1.28, 0.7, 0.07, 0.07, C.woodL); }     // ladder rungs
  mb.part(2, k++); mb.box(-0.38, G / 2, 1.28, 0.08, G, 0.08, C.woodL);
  mb.part(2, k++); mb.box(0.38, G / 2, 1.28, 0.08, G, 0.08, C.woodL);
  mb.part(3, 0); for (let i = 0; i < 8; i++) mb.box(-1.54 + i * 0.44, G, 0, 0.42, 0.14, 3.5, i % 2 ? C.woodL : C.woodL2);   // gallery floor
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mb.limb([sx * 1.2, G - 0.9, sz * 1.2], [sx * 1.7, G - 0.08, sz * 1.7], 0.06, 0.06, C.wood, 4, W3, W3);   // brackets
  k = 1;
  for (const s of [-1, 1]) {
    mb.part(3, k++); mb.box(0, G + 0.9, s * 1.7, 3.5, 0.1, 0.1, C.woodD); mb.box(0, G + 0.45, s * 1.7, 3.4, 0.06, 0.06, C.woodD); for (let i = 1; i < 8; i++) mb.box(-1.7 + i * 0.425, G + 0.48, s * 1.7, 0.05, 0.82, 0.05, C.wood);
    mb.part(3, k++); mb.box(s * 1.7, G + 0.9, 0, 0.1, 0.1, 3.5, C.woodD); mb.box(s * 1.7, G + 0.45, 0, 0.06, 0.06, 3.4, C.woodD); for (let i = 1; i < 8; i++) mb.box(s * 1.7, G + 0.48, -1.7 + i * 0.425, 0.05, 0.82, 0.05, C.wood);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { mb.part(3, k++); mb.box(sx * 1.7, G + 0.5, sz * 1.7, 0.12, 1.0, 0.12, C.woodD); mb.ball(sx * 1.7, G + 1.05, sz * 1.7, 0.09, 0.1, 0.09, C.woodD, W3, 3, 6); }
  const top = hipRoof(mb, 4, 0, H - 0.05, 4.7, 4.7, 1.9, { rings: 5, inset: 2.3, convex: true, pow: 1.5, thick: 0.3, col: C.thatch, col2: C.thatch2, under: C.thatchD, soffit: C.woodD });
  mb.part(4, 10); mb.box(0, top.y + 0.2, 0, 0.16, 0.5, 0.16, C.woodD); mb.ball(0, top.y + 0.5, 0, 0.13, 0.15, 0.13, C.woodD, W3, 3, 6);
  mb.part(4, 11); lantern(mb, 0, H - 0.6, 0, 0.42, [1.0, 0.62, 0.42]);
  if (tier >= 2) {
    hipRoof(mb, 5, 0, 1.95, 4.4, 4.4, 1.5, { rings: 2, inset: 2.2, tMax: 0.45, pow: 1.4, thick: 0.12, col: C.tile, col2: C.tile2, under: C.tileD, soffit: C.woodD });
    mb.part(6, 0); mb.limb([1.85, G, -1.85], [1.85, G + 4.0, -1.85], 0.045, 0.035, C.bamboo, 5, W3, W3);
    mb.part(7, 0); mb.sw = 0.3; mb.box(1.85, G + 3.3, -1.42, 0.03, 1.2, 0.82, C.red); mb.sw = 0; mb.box(1.85, G + 3.92, -1.42, 0.05, 0.05, 0.9, C.woodD);
  }
}

// Bridge frame: X runs along the span, origin at the midpoint, y = 0 at the
// level of the two surveyed endpoints. The same arc() gives the walking height.
export function bridgeArc(s) { return 0.55 * (1 - 4 * s * s); }       // s in [-0.5, 0.5]
function buildBridge(mb, tier, f) {
  const L = f.L, W = 2.4, R = rng(Math.round(L * 100));
  mb.part(0, 0); mb.box(-L / 2 - 0.5, -f.dA / 2 + 0.02, 0, 1.6, f.dA, W + 0.6, C.stone, C.stone);
  for (let i = 0; i < 5; i++) mb.stone(-L / 2 - 0.5 + (R() - 0.5) * 1.6, -f.dA * (0.3 + R() * 0.6), (i % 2 ? 1 : -1) * (W / 2 + 0.3), 0.3 + R() * 0.2, 0.24, 0.3, [0.5, 0.5, 0.47], R, 0.14);
  mb.part(0, 1); mb.box(L / 2 + 0.5, -f.dB / 2 + 0.02, 0, 1.6, f.dB, W + 0.6, C.stone, C.stone);
  for (let i = 0; i < 5; i++) mb.stone(L / 2 + 0.5 + (R() - 0.5) * 1.6, -f.dB * (0.3 + R() * 0.6), (i % 2 ? 1 : -1) * (W / 2 + 0.3), 0.3 + R() * 0.2, 0.24, 0.3, [0.5, 0.5, 0.47], R, 0.14);
  const seg = Math.max(6, Math.round(L / 1.2)); let k = 0;
  const along = (i, fn) => {
    const s0 = i / seg - 0.5, s1 = (i + 1) / seg - 0.5, x0 = s0 * L, x1 = s1 * L, y0 = bridgeArc(s0), y1 = bridgeArc(s1);
    const ang = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0);
    const m = M.ident(), c = Math.cos(ang), sn = Math.sin(ang);
    m[0] = c; m[1] = sn; m[4] = -sn; m[5] = c; m[12] = (x0 + x1) / 2; m[13] = (y0 + y1) / 2;
    mb.push(m); fn(len); mb.pop();
  };
  for (const tx of [-0.22, 0.22]) {                                   // two trestles standing in the stream, braced to the beams
    mb.part(1, k++);
    for (const sz of [-1, 1]) mb.box(tx * L, bridgeArc(tx) - f.deckH / 2 - 0.5, sz * 0.9, 0.22, f.deckH + 1.2, 0.22, C.woodD);
    mb.box(tx * L, bridgeArc(tx) - 0.3, 0, 0.2, 0.2, W, C.woodD);
    mb.limb([tx * L, bridgeArc(tx) - f.deckH, -0.9], [tx * L, bridgeArc(tx) - 0.4, 0.9], 0.05, 0.05, C.wood, 4, W3, W3); mb.limb([tx * L, bridgeArc(tx) - f.deckH, 0.9], [tx * L, bridgeArc(tx) - 0.4, -0.9], 0.05, 0.05, C.wood, 4, W3, W3);
    for (const sz of [-1, 1]) for (const dir of [-1, 1]) mb.limb([tx * L, bridgeArc(tx) - 1.0, sz * 0.9], [tx * L + dir * 0.9, bridgeArc(tx + dir * 0.9 / L) - 0.28, sz * 0.85], 0.05, 0.05, C.wood, 4, W3, W3);
  }
  for (let i = 0; i < seg; i++) { mb.part(1, k++); along(i, len => { mb.box(0, -0.2, -0.85, len + 0.02, 0.2, 0.2, C.wood); mb.box(0, -0.2, 0.85, len + 0.02, 0.2, 0.2, C.wood); mb.box(0, -0.2, 0, len + 0.02, 0.16, 0.16, C.wood); }); }
  const planks = seg * 3;
  for (let i = 0; i < planks; i++) {                                   // deck planks, laid from one bank to the other
    const s = (i + 0.5) / planks - 0.5, sA = i / planks - 0.5, sB = (i + 1) / planks - 0.5;
    const ang = Math.atan2(bridgeArc(sB) - bridgeArc(sA), (sB - sA) * L);
    const m = M.ident(), c = Math.cos(ang), sn = Math.sin(ang);
    m[0] = c; m[1] = sn; m[4] = -sn; m[5] = c; m[12] = s * L; m[13] = bridgeArc(s);
    mb.part(2, i); mb.push(m); mb.box(0, -0.05, 0, L / planks - 0.03, 0.1, W, i % 2 ? C.woodL : C.woodL2); mb.pop();
  }
  k = 0;
  for (let i = 0; i <= seg; i += 2) {                                  // rail posts with rounded caps
    const s = i / seg - 0.5;
    for (const sz of [-1, 1]) { mb.part(3, k++); mb.box(s * L, bridgeArc(s) + 0.5, sz * (W / 2 - 0.08), 0.15, 1.05, 0.15, C.red); mb.ball(s * L, bridgeArc(s) + 1.1, sz * (W / 2 - 0.08), 0.1, 0.12, 0.1, C.woodD, W3, 3, 6); }
  }
  for (let i = 0; i < seg; i++) for (const sz of [-1, 1]) {            // top rail, lower rail, and balusters between
    mb.part(3, k++); along(i, len => { mb.box(0, 0.88, sz * (W / 2 - 0.08), len + 0.02, 0.1, 0.1, C.red); mb.box(0, 0.3, sz * (W / 2 - 0.08), len + 0.02, 0.07, 0.07, C.red); for (const q of [-0.25, 0.25]) mb.box(q * len, 0.59, sz * (W / 2 - 0.08), 0.05, 0.52, 0.05, C.red); });
  }
  for (const s of [-0.5, 0.5]) for (const sz of [-1, 1]) { mb.part(3, k++); lantern(mb, s * L, 1.34, sz * (W / 2 - 0.08), 0.22); }
}

// ---------------------------------------------------------------- what a growing village adds: a rice field, a workshop, a market, a school, a mill
const THATCH = { rings: 5, inset: 1.9, pow: 1.5, thick: 0.22, col: C.thatch, col2: C.thatch2, under: C.thatchD, soffit: C.woodD };
const TILE = { rings: 5, inset: 2.1, pow: 1.5, thick: 0.2, col: C.tile, col2: C.tile2, under: C.tileD, soffit: C.woodD };
function buildField(mb, tier, f) {
  const w = 7, d = 6, SR = rng(23), bank = [0.40, 0.36, 0.24], turf = [0.44, 0.47, 0.26];
  mb.part(0, 0); mb.box(0, -f.pd / 2 - 0.02, 0, w, f.pd + 0.06, d, [0.36, 0.30, 0.22]);                     // the bed
  let k = 1; for (const [x, z, sx, sz] of [[0, d / 2 - 0.15, w, 0.3], [0, -d / 2 + 0.15, w, 0.3], [w / 2 - 0.15, 0, 0.3, d], [-w / 2 + 0.15, 0, 0.3, d]]) { mb.part(0, k++); mb.box(x, 0.09, z, sx, 0.22, sz, bank, turf); }
  mb.part(1, 0); mb.box(0, 0.045, 0, w - 0.6, 0.03, d - 0.6, [0.30, 0.42, 0.46]);                            // standing water
  for (let r = 0; r < 9; r++) {                                                                               // rows of shoots
    mb.part(2, r); mb.sw = 0.5;
    for (let c = 0; c < 12; c++) { const x = -w / 2 + 0.7 + c * 0.51 + (SR() - 0.5) * 0.1, z = -d / 2 + 0.7 + r * 0.575 + (SR() - 0.5) * 0.08, hgt = 0.40 + SR() * 0.16, col = c % 3 ? [0.42, 0.60, 0.24] : [0.50, 0.66, 0.28]; mb.box(x, hgt / 2 + 0.04, z, 0.045, hgt, 0.045, col); mb.box(x + 0.05, hgt * 0.4 + 0.04, z + 0.03, 0.035, hgt * 0.8, 0.035, col); mb.box(x - 0.04, hgt * 0.35 + 0.04, z - 0.04, 0.035, hgt * 0.7, 0.035, col); }
    mb.sw = 0;
  }
  const sx = w / 2 - 0.6, sz = -d / 2 + 0.6;                                                                  // a scarecrow in the corner
  mb.part(3, 0); mb.box(sx, 0.9, sz, 0.08, 1.8, 0.08, C.wood); mb.box(sx, 1.35, sz, 1.1, 0.07, 0.07, C.wood);
  mb.sw = 0.3; mb.box(sx, 1.2, sz, 0.5, 0.5, 0.16, [0.62, 0.30, 0.22]); mb.sw = 0; mb.ball(sx, 1.72, sz, 0.17, 0.17, 0.17, C.thatch); mb.cyl(sx, 1.82, sz, 0.34, 0.02, 0.16, 8, C.thatch2);
}
function buildWorkshop(mb, tier, f) {
  const w = 5, d = 5, H = 2.5;
  plinthAndSteps(mb, w, d, f);
  frame(mb, w, d, H, [-2.35, 2.35]);
  walls(mb, w, d, H, C.woodL, 2.6, C.woodD, [1.2]);                                                           // a wide doorway: the front stands open
  mb.part(3, 40);                                                                                             // inside, a loom with cloth on it
  for (const sx of [-1, 1]) { mb.box(-1.1 + sx * 0.55, 0.75, -0.6, 0.1, 1.4, 0.1, C.wood); mb.box(-1.1 + sx * 0.55, 0.45, 0.2, 0.1, 0.8, 0.1, C.wood); }
  mb.box(-1.1, 1.4, -0.6, 1.2, 0.08, 0.08, C.wood); mb.box(-1.1, 0.8, -0.2, 1.0, 0.04, 0.9, [0.86, 0.80, 0.66]);
  mb.part(3, 41); for (let i = 0; i < 3; i++) mb.box(1.3, 0.25 + i * 0.3, -1.4 + i * 0.1, 0.9, 0.26, 0.5, [[0.30, 0.38, 0.62], [0.74, 0.34, 0.26], [0.80, 0.66, 0.34]][i]);   // bolts of cloth
  mb.part(3, 42); lantern(mb, 0, 2.0, d / 2 + 0.12, 0.26);
  hipRoof(mb, 4, 1, H + 0.1, w + 1.9, d + 1.9, 1.5, THATCH);
  if (tier >= 2) {                                                                                            // the forge: a stone hearth with its chimney, embers, an anvil
    const X = w / 2 + 0.75;
    mb.part(5, 0); mb.box(X, 0.5, -0.6, 1.3, 1.0, 1.5, C.stone, C.stoneD);
    mb.part(5, 1); mb.box(X, 2.4, -0.9, 0.8, 2.8, 0.8, C.stoneD);
    mb.part(5, 2); mb.sw = -1; mb.box(X, 1.03, -0.4, 0.7, 0.06, 0.6, [1.6, 0.7, 0.2]); mb.sw = 0;
    mb.part(6, 0); mb.box(X, 0.3, 0.9, 0.4, 0.6, 0.4, C.woodD); mb.box(X, 0.68, 0.9, 0.7, 0.16, 0.3, C.tileD);
    mb.part(7, 0); mb.box(X, 3.9, -0.9, 1.0, 0.14, 1.0, C.stone);
  }
}
function buildMarket(mb, tier, f) {
  const w = 7, d = 5, H = 2.7, cloth = [[0.72, 0.26, 0.20], [0.24, 0.34, 0.58], [0.82, 0.66, 0.30], [0.36, 0.52, 0.34]], goods = [[0.90, 0.86, 0.70], [0.62, 0.42, 0.24], [0.52, 0.62, 0.30]];
  plinthAndSteps(mb, w, d, f);
  frame(mb, w, d, H, [-3.35, -1.15, 1.15, 3.35]);
  let k = 0;                                                                                                  // no walls: stalls under one roof, each with its awning
  for (const [x, z, ci] of [[-2.2, -1.2, 0], [0, -1.2, 1], [2.2, -1.2, 2], [-2.2, 1.1, 3], [2.2, 1.1, 0]]) {
    mb.part(3, k++); mb.box(x, 0.45, z, 1.5, 0.9, 0.8, C.woodL, C.woodL2);
    for (let i = 0; i < 3; i++) mb.box(x - 0.45 + i * 0.45, 1.0, z, 0.32, 0.2, 0.5, goods[(i + ci) % 3]);
    for (const sx of [-1, 1]) mb.box(x + sx * 0.8, 1.45, z + 0.6, 0.06, 1.1, 0.06, C.wood);
    mb.sw = 0.25; mb.box(x, 1.98, z + 0.1, 1.7, 0.06, 1.2, cloth[ci]); mb.sw = 0;
  }
  mb.part(3, 20); lantern(mb, -1.15, 2.15, d / 2 + 0.1, 0.28); mb.part(3, 21); lantern(mb, 1.15, 2.15, d / 2 + 0.1, 0.28);
  hipRoof(mb, 4, 1, H + 0.1, w + 2.2, d + 2.2, 1.6, TILE);
  if (tier >= 2) {                                                                                            // a banner mast, and lanterns along the front
    mb.part(5, 0); mb.box(-w / 2 - 0.5, 2.6, d / 2 + 0.4, 0.12, 5.2, 0.12, C.wood);
    mb.part(6, 0); mb.sw = 0.6; mb.box(-w / 2 - 0.05, 4.3, d / 2 + 0.4, 0.8, 1.5, 0.04, C.red); mb.sw = 0;
    for (let i = 0; i < 5; i++) { mb.part(7, i); lantern(mb, -2.4 + i * 1.2, 2.25, d / 2 + 0.75, 0.2); }
  }
}
function buildSchool(mb, tier, f) {
  const w = 6, d = 5, H = 2.6, zf = d / 2 - 0.15;
  plinthAndSteps(mb, w, d, f, true);
  frame(mb, w, d, H, [-2.85, -1.0, 1.0, 2.85]);
  walls(mb, w, d, H, C.white, 1.4, [0.30, 0.24, 0.20]);
  let k = 30; for (const x of [-1.95, 1.95]) { mb.part(3, k++); paperWin(mb, x, 1.4, d / 2 - 0.08, 1.2, 1.0, true, 4); }
  for (const sx of [-1, 1]) { mb.part(3, k++); paperWin(mb, sx * (w / 2 - 0.04), 1.4, 0, 2.2, 1.0, false, 5); }
  mb.part(3, k++); mb.box(0, 2.25, zf + 0.12, 1.5, 0.34, 0.06, C.woodD); mb.sw = -1; mb.box(0, 2.25, zf + 0.16, 1.3, 0.2, 0.02, C.paper); mb.sw = 0;   // the board over the door
  mb.push(M.trs(0, 0, 0, Math.PI / 2)); const top = hipRoof(mb, 4, 1, H + 0.1, d + 2.0, w + 2.0, 1.7, TILE); mb.pop();
  mb.part(5, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) mb.box(sx * 0.35, top.y + 0.45, sz * 0.35, 0.1, 0.9, 0.1, C.wood);                  // a bell turret on the ridge
  mb.part(6, 0); mb.cyl(0, top.y + 0.35, 0, 0.2, 0.12, 0.3, 8, [0.80, 0.62, 0.24]);
  hipRoof(mb, 7, 0, top.y + 0.9, 1.5, 1.5, 0.5, { rings: 3, inset: 0.7, pow: 1.3, thick: 0.1, col: C.tile, col2: C.tile2, under: C.tileD });
}
function buildMill(mb, tier, f) {
  const w = 5, d = 5, H = 2.8, X = -w / 2 - 0.6, Y = 1.25, RW = 1.55, TAU = 6.2832;
  plinthAndSteps(mb, w, d, f);
  frame(mb, w, d, H, [-2.35, 2.35]);
  walls(mb, w, d, H, C.plaster, 1.2, C.stoneD);
  mb.part(3, 30); paperWin(mb, 1.5, 1.6, d / 2 - 0.08, 0.9, 0.7, true, 3);
  hipRoof(mb, 4, 1, H + 0.1, w + 1.8, d + 1.8, 1.7, THATCH);
  mb.part(5, 0); mb.limb([X - 0.5, Y, 0], [-w / 2 + 0.2, Y, 0], 0.11, 0.11, C.woodD, 6);                     // the wheel on the side wall: axle, spokes, then rim and paddles
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; mb.part(6, i); for (const dx of [-0.28, 0.28]) mb.limb([X + dx, Y, 0], [X + dx, Y + Math.sin(a) * RW, Math.cos(a) * RW], 0.045, 0.045, C.wood, 4); }
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU, b = (i + 1) / 16 * TAU, ya = Y + Math.sin(a) * RW, za = Math.cos(a) * RW; mb.part(7, i);
    for (const dx of [-0.28, 0.28]) mb.limb([X + dx, ya, za], [X + dx, Y + Math.sin(b) * RW, Math.cos(b) * RW], 0.05, 0.05, C.woodD, 4);
    mb.limb([X - 0.3, ya, za], [X + 0.3, ya, za], 0.035, 0.035, C.woodL, 4);
  }
}

function buildShop(mb, tier, f) {
  const w = 5, d = 5, H = 2.5, zf = d / 2 - 0.15, goods = [[0.90, 0.86, 0.70], [0.62, 0.42, 0.24], [0.70, 0.30, 0.22], [0.30, 0.42, 0.56]];
  plinthAndSteps(mb, w, d, f, true); frame(mb, w, d, H, [-2.35, -0.95, 0.95, 2.35]); walls(mb, w, d, H, [0.86, 0.80, 0.68], 1.6, C.woodL); let k = 30;
  for (const x of [-1.65, 1.65]) { mb.part(3, k++); paperWin(mb, x, 1.45, d / 2 - 0.08, 1.0, 0.8, true, 3); mb.box(x, 0.62, d / 2 + 0.28, 1.15, 0.5, 0.5, C.woodL2); for (let i = 0; i < 3; i++) mb.box(x - 0.34 + i * 0.34, 0.95, d / 2 + 0.28, 0.26, 0.18, 0.34, goods[(i + k) % 4]); }
  hipRoof(mb, 4, 1, H + 0.1, w + 2.0, d + 2.0, 1.6, TILE);
  mb.part(5, 0); mb.sw = 0.2; for (let i = 0; i < 6; i++) mb.box(-1.95 + i * 0.78, 2.08, d / 2 + 0.55, 0.72, 0.05, 1.1, i % 2 ? [0.80, 0.30, 0.22] : [0.93, 0.89, 0.78]); mb.sw = 0;
  mb.part(6, 0); mb.box(w / 2 + 0.25, 2.2, d / 2 + 0.1, 0.5, 0.08, 0.08, C.woodD); mb.box(w / 2 + 0.38, 1.72, d / 2 + 0.1, 0.07, 0.85, 0.44, [0.93, 0.89, 0.78]); mb.part(6, 1); lantern(mb, -w / 2 - 0.2, 2.0, d / 2 + 0.2, 0.26);
}
function buildHall(mb, tier, f) {
  const w = 7, d = 6, H = 2.8, H2 = 1.3;
  plinthAndSteps(mb, w, d, f, true); frame(mb, w, d, H, [-3.35, -1.7, -0.95, 0.95, 1.7, 3.35], [-1.2, 1.2]); walls(mb, w, d, H, C.white, 1.7, C.woodL); let k = 30;
  for (const x of [-2.4, 2.4]) { mb.part(3, k++); paperWin(mb, x, 1.55, d / 2 - 0.08, 1.2, 1.1, true, 5); } for (const sx of [-1, 1]) { mb.part(3, k++); paperWin(mb, sx * (w / 2 - 0.04), 1.55, 0, 2.8, 1.1, false, 7); }
  const low = hipRoof(mb, 4, 1, H + 0.1, w + 2.6, d + 2.6, 1.9, { ...TILE, tMax: 0.62, inset: (d + 2.6) / 2, pow: 1.2 }), y = H + 0.85;
  mb.part(5, 0); mb.box(0, y + H2 / 2, 0, w - 2.6, H2, d - 2.6, C.white); for (const sx of [-1, 1]) for (const sz of [-1, 1]) mb.box(sx * (w - 2.6) / 2, y + H2 / 2, sz * (d - 2.6) / 2, 0.18, H2, 0.18, C.wood); mb.box(0, y + 0.8, (d - 2.6) / 2 + 0.03, w - 3.4, 0.5, 0.05, C.paper);
  hipRoof(mb, 6, 0, y + H2, w - 0.6, d - 0.6, 1.5, TILE);
  mb.part(7, 0); mb.box(-2.9, 0.55, d / 2 + 0.95, 0.12, 1.1, 0.5, C.wood); mb.box(-2.1, 0.55, d / 2 + 0.95, 0.12, 1.1, 0.5, C.wood); mb.push(M.trs(-2.5, 1.05, d / 2 + 0.95, Math.PI / 2)); mb.cyl(0, -0.3, 0, 0.36, 0.36, 0.6, 10, [0.62, 0.22, 0.16]); mb.pop();
  mb.part(7, 1); mb.sw = 0.5; for (const sx of [-1, 1]) mb.box(sx * 1.35, 2.0, d / 2 + 0.35, 0.5, 1.3, 0.03, [0.24, 0.32, 0.52]); mb.sw = 0;
}
function buildJail(mb, tier, f) {
  const w = 5, d = 4, H = 2.3, zf = d / 2 - 0.2; plinthAndSteps(mb, w, d, f); const st = C.stone, sd = C.stoneD;
  mb.part(1, 0); mb.box(0, H / 2, -d / 2 + 0.2, w, H, 0.4, st, sd); mb.part(1, 1); mb.box(-w / 2 + 0.2, H / 2, 0, 0.4, H, d, st, sd); mb.part(1, 2); mb.box(w / 2 - 0.2, H / 2, 0, 0.4, H, d, st, sd);
  mb.part(1, 3); mb.box(-1.95, H / 2, zf, 1.1, H, 0.4, st, sd); mb.part(1, 4); mb.box(1.95, 0.45, zf, 1.1, 0.9, 0.4, st, sd); mb.part(1, 5); mb.box(0, H - 0.12, zf, w, 0.24, 0.44, C.woodD); mb.part(1, 6); mb.box(0, 0.9, -d / 2 + 0.45, w - 0.9, 1.7, 0.05, C.dark);
  for (let i = 0; i < 9; i++) { mb.part(2, i); mb.box(-1.25 + i * 0.32 + (i > 3 ? 0.62 : 0), 1.12, zf, 0.09, 2.2, 0.09, C.woodD); } mb.part(2, 9); mb.box(0.3, 1.15, zf, 3.4, 0.1, 0.12, C.woodD);
  mb.part(3, 0); mb.box(0.32, 1.0, zf + 0.06, 0.8, 1.95, 0.08, C.wood); mb.box(0.62, 1.0, zf + 0.12, 0.1, 0.16, 0.06, [0.30, 0.31, 0.34]);
  hipRoof(mb, 4, 1, H, w + 1.4, d + 1.4, 1.2, TILE);
}
function buildGrave(mb, tier, f) {                                      // the stones themselves are set by js/civic.js, one for each who is remembered
  const w = 7, d = 6; let k = 0; const y = -f.pd + 0.02;
  mb.part(0, k++); mb.box(0, -f.pd / 2 - 0.04, 0, w, f.pd, d, [0.44, 0.47, 0.36], [0.42, 0.40, 0.33]);
  for (let i = 0; i <= 7; i++) { const x = -w / 2 + i; mb.part(0, k++); mb.box(x, 0.35, -d / 2, 0.1, 0.8, 0.1, C.bamboo); if (Math.abs(x) > 0.9) mb.box(x, 0.35, d / 2, 0.1, 0.8, 0.1, C.bamboo); } for (let i = 1; i < 6; i++) for (const sx of [-1, 1]) mb.box(sx * w / 2, 0.35, -d / 2 + i, 0.1, 0.8, 0.1, C.bamboo);
  mb.part(0, k++); mb.box(0, 0.6, -d / 2, w, 0.06, 0.06, C.bamboo); for (const sx of [-1, 1]) { mb.box(sx * w / 2, 0.6, 0, 0.06, 0.06, d, C.bamboo); mb.box(sx * (w / 4 + 0.4), 0.6, d / 2, w / 2 - 0.8, 0.06, 0.06, C.bamboo); }
  for (let i = 0; i < 5; i++) { mb.part(1, i); mb.box((i % 2 ? 0.06 : -0.06), 0.0, d / 2 - 0.5 - i * 1.0, 0.9, 0.08, 0.7, C.stone, C.stoneD); }
  mb.part(2, 0); mb.box(0, 0.35, -d / 2 + 0.55, 1.2, 0.7, 0.5, C.stoneD); mb.box(0, 0.9, -d / 2 + 0.5, 0.5, 0.9, 0.3, C.stone); mb.cyl(0, 0.7, -d / 2 + 0.95, 0.12, 0.16, 0.16, 7, C.stoneD);
  for (const sx of [-1, 1]) { mb.part(3, sx + 1); mb.box(sx * 1.05, 0.4, d / 2 - 0.1, 0.26, 0.8, 0.26, C.stone); mb.sw = -1; mb.box(sx * 1.05, 0.95, d / 2 - 0.1, 0.32, 0.3, 0.32, C.paper); mb.sw = 0; mb.frustum(sx * 1.05, 1.1, d / 2 - 0.1, 0.6, 0.6, 0.1, 0.1, 0.24, C.stoneD); }
}
export function buildStones(list, fit) {                                // rows of small stones; the newest have flowers before them
  const mb = new MB(), R = rng(77); mb.ao = 0.3; mb.mats = MATS; list.slice(-32).forEach((g, i, L) => { const col = i % 8, row = Math.floor(i / 8), x = -2.95 + col * 0.72 + (col > 3 ? 0.86 : 0), z = -1.55 + row * 1.1, h = 0.42 + R() * 0.26, t = (R() - 0.5) * 0.12; mb.push(M.trs(x, 0, z, t)); mb.box(0, 0.06, 0, 0.46, 0.12, 0.34, C.stoneD); mb.box(0, 0.12 + h / 2, 0, 0.30, h, 0.17, C.stone); mb.box(0, 0.14 + h, 0, 0.24, 0.05, 0.13, C.stone);
    if (L.length - i <= 5) { mb.sw = 0.2; for (let q = 0; q < 4; q++) mb.box(-0.09 + q * 0.06, 0.2, 0.24, 0.05, 0.05, 0.05, [[0.94, 0.55, 0.62], [0.95, 0.93, 0.86], [0.96, 0.78, 0.22]][q % 3]); mb.sw = 0; } mb.pop(); }); return mb.finish();
}
function buildPost(mb, tier, f) {
  const w = 5, d = 5, H = 2.6; plinthAndSteps(mb, w, d, f); frame(mb, w, d, H, [-2.35, -0.9, 0.9, 2.35]); walls(mb, w, d, H, [0.80, 0.77, 0.70], 1.5, [0.26, 0.24, 0.24]); let k = 30;
  for (const x of [-1.6, 1.6]) { mb.part(3, k++); for (let i = 0; i < 5; i++) mb.box(x - 0.4 + i * 0.2, 1.6, d / 2 - 0.05, 0.07, 0.8, 0.07, C.woodD); }
  hipRoof(mb, 4, 1, H + 0.1, w + 1.8, d + 1.8, 1.9, TILE);
  mb.part(5, 0); mb.box(-1.75, 0.95, d / 2 + 0.45, 1.2, 0.08, 0.1, C.woodD); for (const sx of [-1, 1]) mb.box(-1.75 + sx * 0.58, 0.55, d / 2 + 0.45, 0.08, 1.1, 0.08, C.woodD); for (let i = 0; i < 4; i++) { mb.part(5, i + 1); mb.box(-2.15 + i * 0.27, 1.15, d / 2 + 0.42, 0.045, 2.3, 0.045, C.wood); mb.frustum(-2.15 + i * 0.27, 2.3, d / 2 + 0.42, 0.09, 0.05, 0.01, 0.01, 0.3, [0.74, 0.77, 0.80]); }
  mb.part(6, 0); mb.box(1.9, 1.7, d / 2 + 0.7, 0.1, 3.4, 0.1, C.wood); mb.box(1.6, 3.2, d / 2 + 0.7, 0.8, 0.08, 0.08, C.wood); mb.box(1.35, 2.75, d / 2 + 0.7, 0.4, 0.6, 0.06, C.woodL);
}
export const BUILDERS = {};                                              // the village's businesses add theirs here (js/tradekit.js)
// (one building laid into a mesh that is being made of many: push a transform first)
export function buildInto(mb, kind, tier, fit) {
  ({ ...BUILDERS, house: buildHouse, store: buildStore, tower: buildTower, bridge: buildBridge, field: buildField, workshop: buildWorkshop, market: buildMarket, school: buildSchool, mill: buildMill, shop: buildShop, hall: buildHall, jail: buildJail, grave: buildGrave, post: buildPost })[kind](mb, tier, fit);
}
export function buildStructure(kind, tier, fit) {
  const mb = new MB(); mb.ao = 0.38; mb.mats = MATS;
  buildInto(mb, kind, tier, fit);
  return mb.finish();
}

// temporary bamboo scaffolding around a footprint (never part of the finished model)
export function buildScaffold(kind, fit) {
  const k = KIT[kind], mb = new MB(); mb.mats = MATS; const w = (kind === 'bridge' ? fit.L : k.w) + 1.4, d = k.d + 1.4, h = kind === 'bridge' ? 1.6 : k.h * 0.8;
  const nx = Math.max(2, Math.round(w / 2.2)), nz = Math.max(2, Math.round(d / 2.2));
  const base = kind === 'bridge' ? -fit.deckH - 1 : -fit.pd;
  for (let i = 0; i <= nx; i++) for (const sz of [-1, 1]) mb.box(-w / 2 + w * i / nx, (h + base) / 2, sz * d / 2, 0.09, h - base, 0.09, C.bamboo);
  for (let i = 1; i < nz; i++) for (const sx of [-1, 1]) mb.box(sx * w / 2, (h + base) / 2, -d / 2 + d * i / nz, 0.09, h - base, 0.09, C.bamboo);
  for (let yy = 1.2; yy < h; yy += 1.5) {
    for (const sz of [-1, 1]) mb.box(0, yy, sz * d / 2, w + 0.3, 0.08, 0.08, C.bamboo);
    for (const sx of [-1, 1]) mb.box(sx * w / 2, yy, 0, 0.08, 0.08, d + 0.3, C.bamboo);
  }
  return mb.finish();
}


export function buildMarker() {                                         // road-side stone lantern where villagers arrive
  const mb = new MB(); mb.ao = 0.3; mb.mats = MATS;
  mb.box(0, 0.12, 0, 0.9, 0.24, 0.9, C.stoneD); mb.box(0, 0.7, 0, 0.36, 0.95, 0.36, C.stone); mb.box(0, 1.2, 0, 0.7, 0.1, 0.7, C.stoneD); mb.sw = -1; mb.box(0, 1.45, 0, 0.42, 0.4, 0.42, C.paper); mb.sw = 0; mb.frustum(0, 1.65, 0, 0.95, 0.95, 0.12, 0.12, 0.4, C.stoneD);
  return mb.finish();
}
