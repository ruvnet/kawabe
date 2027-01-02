// Shapes made of distances (docs/adr/0068). A shape is a function: how far is this point from the surface, less than nothing inside. Small functions join: the nearer
// of two is both together, a soft minimum melts them into one, the farther of one and the other turned inside out cuts a hole. Overhangs, caves and arches cost
// nothing extra, which a sheet of ground can never have.
//   Nothing is marched through at every pixel of every frame. A shape is worked out once on a small lattice, the surface is lifted off it (surface nets: one point in
//   each cell the surface crosses, at the middle of the crossings), and what is kept is triangles, with the shade of each point asked of the same function: a few
//   steps out along the normal, how much nearer is something else than it should be?

const hash = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
// noise, -1..1, in three directions
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w), l = (p, q, t) => p + (q - p) * t;
  return l(l(l(hash(i, j, k), hash(i + 1, j, k), a), l(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b), l(l(hash(i, j, k + 1), hash(i + 1, j, k + 1), a), l(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), a), b), c) * 2 - 1;
}
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const ball = (x, y, z, rx, ry = rx, rz = rx) => { const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return k1 > 1e-6 ? k0 * (k0 - 1) / k1 : -Math.min(rx, ry, rz); };
export const slab = (x, y, z, a, b, c, r = 0) => { const p = Math.abs(x) - a + r, q = Math.abs(y) - b + r, s = Math.abs(z) - c + r; return Math.hypot(Math.max(p, 0), Math.max(q, 0), Math.max(s, 0)) + Math.min(Math.max(p, q, s), 0) - r; };
// a limb from a to b, ra thick at the one end and rb at the other
export const limb = (x, y, z, a, b, ra, rb) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(px - dx * h, py - dy * h, pz - dz * h) - ra + (rb - ra) * h; };

// f: the shape. box: [x0, y0, z0, x1, y1, z1]. step: how wide a cell is. Returns { n, P, N, A, I }: points, normals, shade (0..1), triangles.
export function lift(f, [x0, y0, z0, x1, y1, z1], step, reach = 0.5) {
  const nx = Math.ceil((x1 - x0) / step) + 1, ny = Math.ceil((y1 - y0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1, V = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = f(x0 + i * step, y0 + j * step, z0 + k * step);
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], c = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { c[q] = V[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (c[q] < 0) m |= 1 << q; } if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, s = 0; for (const [a, b] of E) if ((c[a] < 0) !== (c[b] < 0)) { const t = c[a] / (c[a] - c[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; s++; }
    id[at(i, j, k)] = P.length / 3; P.push(x0 + (i + sx / s) * step, y0 + (j + sy / s) * step, z0 + (k + sz / s) * step);
  }
  const I = [], face = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (flip) I.push(a, d, b, a, e, d); else I.push(a, b, d, a, d, e); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {      // (from the very first row: a stone that reaches into it had a hole there)
    const v = V[at(i, j, k)] < 0;
    if (j && k && v !== V[at(i + 1, j, k)] < 0) face(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !v);
    if (i && k && v !== V[at(i, j + 1, k)] < 0) face(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !v);
    if (i && j && v !== V[at(i, j, k + 1)] < 0) face(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !v);
  }
  const n = P.length / 3, N = new Float32Array(n * 3), A = new Float32Array(n), e = step * 0.35;
  for (let q = 0; q < n; q++) {
    let x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2], gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; N.set([gx, gy, gz], q * 3);
    let o = 0, w = 1, s = 0; for (let r = 1; r <= 4; r++) { const d = reach * r / 4; o += w * Math.max(0, d - f(x + gx * d, y + gy * d, z + gz * d)) / d; s += w; w *= 0.62; } A[q] = 1 - Math.min(1, o / s * 1.15);
  }
  return { n, P: Float32Array.from(P), N, A, I: n < 65536 ? Uint16Array.from(I) : Uint32Array.from(I) };
}

// ---------------------------------------------------------------- stones
// A stone is a lump that has been split along flat faces and worn round at its edges; some were laid down in beds, and the softer ones have weathered back.
const dice = (n) => () => { n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function stoneField(seed, { faces = 9, worn = 0.10, beds = 0, rough = 0.10, split = 0 }) {
  const R = dice(seed), cut = [], o = R() * 50; cut.push([0.2 * (R() - 0.5), 1, 0.2 * (R() - 0.5), 0.74 + 0.16 * R()]);
  for (let i = 0; i < faces; i++) { const a = (i + 0.7 * R()) / faces * 6.283 * 2, y = (R() * 1.5 - 0.55), c = Math.sqrt(Math.max(0.1, 1 - y * y * 0.7)); cut.push([Math.cos(a) * c, y, Math.sin(a) * c, 0.70 + 0.24 * R()]); }
  for (const c of cut) { const l = Math.hypot(c[0], c[1], c[2]); c[0] /= l; c[1] /= l; c[2] /= l; } const tilt = (R() - 0.5) * 0.5, sa = R() * 6.283, sx = Math.cos(sa), sz = Math.sin(sa);
  return (x, y, z) => {
    let d = Math.hypot(x, y, z) - 1.02; for (const c of cut) d = smax(d, x * c[0] + y * c[1] + z * c[2] - c[3], worn);
    if (split) { const q = x * sx + z * sz + 0.12 * noise3(x * 2 + o, y * 2, z * 2) - 0.12; d = smax(d, 0.055 - Math.abs(q) + Math.max(0, -y) * 0.12, 0.05); }      // cracked in two by the frost
    if (beds) { const b = (y + x * tilt) * beds + 0.6 * noise3(x * 1.4 + o, y * 1.4, z * 1.4); d += 0.050 * (Math.abs((b - Math.floor(b)) * 2 - 1) ** 3 - 0.3) + 0.03 * (hash(Math.floor(b), seed, 5) - 0.5); }
    return d + rough * (0.62 * noise3(x * 2.2 + o, y * 2.2, z * 2.2 - o) + 0.28 * noise3(x * 5.1, y * 5.1 + o, z * 5.1));
  };
}
const SORTS = [{}, { faces: 7, worn: 0.18, rough: 0.12 }, { beds: 3.4, worn: 0.06 }, { faces: 11, worn: 0.05 }, { beds: 5.2, faces: 8, worn: 0.08, rough: 0.07 }, { split: 1, worn: 0.09 }, { faces: 6, worn: 0.30, rough: 0.08 }, { faces: 10, beds: 2.4, worn: 0.07 }];
const FINE = [0.52, 0.34, 0.20], made = new Map(), BOX = [-1.3, -1.3, -1.3, 1.3, 1.3, 1.3];
// one of eight stones about one metre in radius; fine: 0 for a pebble (some 90 triangles), 1, 2 for a boulder (some 700)
export function stoneOf(sort, fine) { const k = sort * 3 + fine; if (!made.has(k)) made.set(k, lift(stoneField(4100 + sort * 37, SORTS[sort]), BOX, FINE[fine], 0.4)); return made.get(k); }
// the snow that lies on it: the same stone held up a little and drawn in, less the stone itself
export function capOf(sort, fine) { const k = 100 + sort * 3 + fine; if (!made.has(k)) { const f = stoneField(4100 + sort * 37, SORTS[sort]); made.set(k, lift((x, y, z) => { const deep = 0.20 + 0.05 * noise3(x * 1.7 + 9, 0, z * 1.7); return smax(smin(f(x, y - deep, z) + 0.055, f(x * 1.02, y - deep * 0.7, z * 1.02) + 0.09, 0.08), -f(x, y, z) - 0.17, 0.03); }, BOX, FINE[fine] * 0.9, 0.4)); } return made.get(k); }

// ---------------------------------------------------------------- great shapes, in metres, about the middle of their own ground
const fbm = (x, y, z) => noise3(x, y, z) * 0.6 + noise3(x * 2.1 + 7, y * 2.1, z * 2.1) * 0.28 + noise3(x * 4.3, y * 4.3 + 3, z * 4.3) * 0.12;
const GREAT = {
  // a bridge of rock the wind has left: thick feet, a waist worn thin, beds of harder stone standing out, and a second, smaller window
  arch(o) {
    const lean = (hash(o, 1, 2) - 0.5) * 0.5; return { box: [-11, -1.6, -4.6, 11, 11, 4.6], step: 0.46, f: (x, y, z) => {
      const bend = 0.7 * noise3(x * 0.13 + o, y * 0.13, 2), q = z + bend + lean * y * 0.12, r = Math.hypot(x, (y + 0.6) * 0.98), up = Math.max(0, Math.min(1, y / 7.4)), thick = 2.35 - 1.25 * up * up, d0 = Math.hypot(r - 7.3, q * 0.86) - thick;
      let d = smin(d0, ball(x - 7.6, y + 0.6, q, 3.5, 2.6, 3.3), 1.4); d = smin(d, ball(x + 7.4, y + 0.6, q + 0.4, 3.8, 3.2, 3.0), 1.4); d = smin(d, ball(x + 5.2, y - 6.3, q, 2.0, 1.9, 1.6), 1.2);
      d = smax(d, -(Math.hypot((x - 8.6) * 1.1, y - 2.0) - 0.95), 0.5);
      const b = y * 1.05 + x * 0.10 + 0.8 * noise3(x * 0.4, y * 0.4 + o, z * 0.4); return (d + 0.16 * (Math.abs((b - Math.floor(b)) * 2 - 1) ** 2 - 0.4) + 0.42 * fbm(x * 0.42 + o, y * 0.42, z * 0.42)) * 0.8; } };
  },
  // a hill of rock with a room in it: one mouth, toward +z, and a hole in the roof the light comes down through
  cave(o) {
    return { box: [-10.4, -1.4, -10.4, 10.4, 7.6, 10.6], step: 0.48, f: (x, y, z) => {
      let d = smin(ball(x, y + 0.8, z + 0.8, 9.0, 7.0, 8.4), ball(x + 5, y, z - 2.5, 4.6, 4.2, 4.6), 2.2); d = smin(d, ball(x - 5.4, y + 0.4, z - 3.2, 4.0, 3.4, 4.2), 1.8);
      let h = smin(ball(x, y - 0.3, z + 0.9, 5.4, 4.0, 5.2), limb(x, y, z, [0, 0.9, 1], [0.6, 1.0, 11], 2.1, 2.5), 1.4); h = smin(h, limb(x, y, z, [-1.2, 3, -1], [-1.9, 9, -1.8], 0.9, 1.2), 0.8);
      const rough = 0.5 * fbm(x * 0.38 + o, y * 0.38, z * 0.38), b = y * 0.95 + 0.9 * noise3(x * 0.3, y * 0.3 + o, z * 0.3), bed = 0.14 * (Math.abs((b - Math.floor(b)) * 2 - 1) ** 2 - 0.4);
      let r = smax(d + rough + bed, -(h - rough * 0.5), 0.6);
      for (let i = 0; i < 7; i++) { const a = i * 0.898 + o, q = 2.4 + (i % 3) * 0.9, px = Math.cos(a) * q, pz = Math.sin(a) * q - 0.9, l = 0.7 + (i * 7 % 5) * 0.22; r = smin(r, limb(x, y, z, [px, 4.6, pz], [px, 3.9 - l, pz], 0.42, 0.05), 0.45); }      // what the drip has built down from the roof
      return r * 0.8; } };
  },
};
// kind, and which of four of its kind
export function great(kind, which) { const k = kind + which; if (!made.has(k)) { const G = GREAT[kind](which * 7 + 3), S = lift(G.f, G.box, G.step, kind === 'cave' ? 1.6 : 1.1); made.set(k, S); } return made.get(k); }

// Lay a shape into a mesh builder. to: a point and a normal of the shape -> where it stands. col(p, n, shade): its colour. tag: the material (js/geo.js).
export function lay(mb, S, place, turn, col, tag) {
  const Q = new Array(S.n); for (const q of S.I) { let v = Q[q]; if (!v) { const p = place(S.P[q * 3], S.P[q * 3 + 1], S.P[q * 3 + 2]), n = turn(S.N[q * 3], S.N[q * 3 + 1], S.N[q * 3 + 2]); v = Q[q] = { p, n, c: col(p, n, S.A[q]) }; } mb.raw(v.p, v.n, v.c, tag); }
}
export const triangles = (S) => S.I.length / 3;
