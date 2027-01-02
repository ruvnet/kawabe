// A body with nobody holding it up (docs/adr/0094). Sixteen points of the skeleton, joined by the lengths of the bones, fall, strike the ground that is really there, slide and come to rest.
// Knees bend only backwards and elbows only forwards, the back bends a little, the head a little more. js/puppet.js (limp) lays the skin on it; the same points carry the wayfarer and the fallen.
import { WATER_Y } from './geo.js';

// the points, by the joint each stands at (js/puppet.js): pelvis, chest, neck, crown; left shoulder, elbow, hand; right; left hip, knee, ankle; right
export const AT = [0, 3, 4, 5, 7, 8, 9, 11, 12, 13, 14, 15, 16, 18, 19, 20], CROWN = 0.20;
const RAD = [0.13, 0.14, 0.07, 0.11, 0.09, 0.055, 0.05, 0.09, 0.055, 0.05, 0.11, 0.07, 0.065, 0.11, 0.07, 0.065], LIGHT = [0.35, 0.35, 0.6, 0.7, 0.5, 1, 1.3, 0.5, 1, 1.3, 0.45, 0.8, 1, 0.45, 0.8, 1];
// [a, b, least, most] as parts of the distance at rest; equal: a bone
const LINKS = [[0, 10, 1, 1], [0, 13, 1, 1], [10, 13, 1, 1], [1, 4, 1, 1], [1, 7, 1, 1], [4, 7, 1, 1], [1, 2, 1, 1], [2, 4, 1, 1], [2, 7, 1, 1], [0, 1, 1, 1], [0, 2, 0.88, 1.01], [10, 4, 0.74, 1.04], [13, 7, 0.74, 1.04], [10, 7, 0.78, 1.04], [13, 4, 0.78, 1.04], [2, 3, 1, 1], [3, 1, 0.80, 1.02], [3, 4, 0.74, 1.22], [3, 7, 0.74, 1.22], [4, 5, 1, 1], [5, 6, 1, 1], [7, 8, 1, 1], [8, 9, 1, 1], [10, 11, 1, 1], [11, 12, 1, 1], [13, 14, 1, 1], [14, 15, 1, 1]];
const APART = [[4, 6, 0.24], [7, 9, 0.24], [10, 12, 0.34], [13, 15, 0.34], [11, 14, 0.15], [12, 15, 0.11], [6, 0, 0.17], [9, 0, 0.17], [6, 1, 0.19], [9, 1, 0.19], [5, 0, 0.18], [8, 0, 0.18], [11, 1, 0.42], [14, 1, 0.42], [6, 9, 0.08], [6, 3, 0.13], [9, 3, 0.13]];      // (metres, for a grown man)
const H = 1 / 100;

/* from: a puppet that has been posed; m: the matrix it was drawn with; J: its joints; v: how it was moving; spin: turning, about x and z (radians a second)
   o: { floor(x, z), stones(x, z), hit(speed, point) } */
export function createRag(from, m, J, v, spin, o) {
  const n = AT.length, p = new Float32Array(n * 3), q = new Float32Array(n * 3), s = Math.hypot(m[4], m[5], m[6]), rest = [], T = J[1];
  const put = (i, x, y, z) => { p[i * 3] = m[0] * x + m[4] * y + m[8] * z + m[12]; p[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; p[i * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; };
  const X = from.X, D = from.D, j0 = (b, k) => J[b * 3 + k]; AT.forEach((b, i) => { let x = X[b * 3], y = X[b * 3 + 1], z = X[b * 3 + 2]; if (i === 3) { const a = b * 4, c = CROWN * T; x += 2 * (D[a] * D[a + 1] - D[a + 2] * D[a + 3]) * c; y += (1 - 2 * (D[a] ** 2 + D[a + 2] ** 2)) * c; z += 2 * (D[a + 1] * D[a + 2] + D[a] * D[a + 3]) * c; } put(i, x, y, z); });
  const r0 = (i) => { const b = AT[i]; return [j0(b, 0), j0(b, 1) + (i === 3 ? CROWN * T : 0), j0(b, 2)]; }; for (const [a, b, lo, hi] of LINKS) { const A = r0(a), B = r0(b), d = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) * s; rest.push(a, b, d * lo, d * hi); }
  const cx = p[0], cy = p[1], cz = p[2]; for (let i = 0; i < n; i++) { const dx = p[i * 3] - cx, dy = p[i * 3 + 1] - cy, dz = p[i * 3 + 2] - cz, w = (Math.sin(i * 12.9) * 0.5) * 0.5; q[i * 3] = p[i * 3] - (v[0] + (spin[2] || 0) * -dy + (spin[1] || 0) * dz + w) * H; q[i * 3 + 1] = p[i * 3 + 1] - (v[1] + (spin[2] || 0) * dx - (spin[0] || 0) * dz) * H; q[i * 3 + 2] = p[i * 3 + 2] - (v[2] + (spin[0] || 0) * dy - (spin[1] || 0) * dx) * H; }
  const G = { p, s, t: 0, still: 0, asleep: false, touch: 0, fast: 0, wet: false, struck: 0 }; G.air = 8; let owed = 0, beat = 0, went = 0, met = -99; const com = [v[0], v[1], v[2]];
  const pull = (a, b, lo, hi) => { const i = a * 3, j = b * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.hypot(dx, dy, dz) || 1e-5, want = d < lo ? lo : d > hi ? hi : d; if (want === d) return; const wa = LIGHT[a], wb = LIGHT[b], k = (d - want) / d / (wa + wb); p[i] += dx * k * wa; p[i + 1] += dy * k * wa; p[i + 2] += dz * k * wa; p[j] -= dx * k * wb; p[j + 1] -= dy * k * wb; p[j + 2] -= dz * k * wb; };
  // a joint that bends one way: the middle of the limb is kept on its own side of the line between the ends
  const hinge = (a, mid, c, l, r, lo, up, way) => { const X0 = p[l * 3] - p[r * 3], Y0 = p[l * 3 + 1] - p[r * 3 + 1], Z0 = p[l * 3 + 2] - p[r * 3 + 2], X1 = p[up * 3] - p[lo * 3], Y1 = p[up * 3 + 1] - p[lo * 3 + 1], Z1 = p[up * 3 + 2] - p[lo * 3 + 2]; let fx = Y0 * Z1 - Z0 * Y1, fy = Z0 * X1 - X0 * Z1, fz = X0 * Y1 - Y0 * X1; const l1 = way / (Math.hypot(fx, fy, fz) || 1); fx *= l1; fy *= l1; fz *= l1; const e = (p[mid * 3] - (p[a * 3] + p[c * 3]) / 2) * fx + (p[mid * 3 + 1] - (p[a * 3 + 1] + p[c * 3 + 1]) / 2) * fy + (p[mid * 3 + 2] - (p[a * 3 + 2] + p[c * 3 + 2]) / 2) * fz - 0.015 * s; if (e >= 0) return; const k = -e * 0.5; p[mid * 3] += fx * k; p[mid * 3 + 1] += fy * k; p[mid * 3 + 2] += fz * k; for (const g of [a, c]) { p[g * 3] -= fx * k * 0.5; p[g * 3 + 1] -= fy * k * 0.5; p[g * 3 + 2] -= fz * k * 0.5; } };
  function ground() {
    for (let i = 0; i < n; i++) {
      const k = i * 3, x = p[k], z = p[k + 2], r = RAD[i] * s, f = o.floor(x, z); let nx = 0, ny = 1, nz = 0, pen = 0; if (p[k + 1] - r < f) { const e = 0.16, gx = (o.floor(x + e, z) - o.floor(x - e, z)) / (2 * e), gz = (o.floor(x, z + e) - o.floor(x, z - e)) / (2 * e), l = 1 / Math.hypot(gx, 1, gz); nx = -gx * l; ny = l; nz = -gz * l; pen = (f - p[k + 1] + r) * ny; }
      else if (o.stones) for (const c of o.stones(x, z)) { const cy2 = c.y ?? o.floor(c.x, c.z), dx = x - c.x, dy = p[k + 1] - cy2, dz = z - c.z, d = Math.hypot(dx, dy, dz), m2 = c.rr * 0.9 + r; if (d < m2 && d > 1e-3) { nx = dx / d; ny = dy / d; nz = dz / d; pen = m2 - d; break; } }
      if (pen <= 0) continue; G.touch++; const vx = p[k] - q[k], vy = p[k + 1] - q[k + 1], vz = p[k + 2] - q[k + 2], vn = vx * nx + vy * ny + vz * nz; pen = Math.min(pen, 0.6);
      if (vn < 0) { const hit = -vn / H; if (i < 4 && hit > G.struck) G.struck = hit; }
      p[k] += nx * pen; p[k + 1] += ny * pen; p[k + 2] += nz * pen; const tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz, hold = ny > 0.75 ? 0.80 : 0.95, up = vn < 0 ? -vn * 0.16 : vn; q[k] = p[k] - tx * hold - nx * up; q[k + 1] = p[k + 1] - ty * hold - ny * up; q[k + 2] = p[k + 2] - tz * hold - nz * up;
    }
  }
  G.step = (dt) => {
    if (G.asleep) return; G.t += dt; owed = Math.min(owed + dt, 0.08); let fast = 0;
    while (owed >= H) {
      owed -= H; G.struck = 0; G.touch = 0; fast = 0;
      for (let i = 0; i < n; i++) { const k = i * 3, sea = p[k + 1] < WATER_Y && (o.sea ? o.sea(p[k], p[k + 2]) : false), damp = sea ? 0.955 : 0.9985; if (sea) G.wet = true; let vx = (p[k] - q[k]) * damp, vy = (p[k + 1] - q[k + 1]) * damp, vz = (p[k + 2] - q[k + 2]) * damp; const l = Math.hypot(vx, vy, vz), top = 46 * H; if (l > top) { vx *= top / l; vy *= top / l; vz *= top / l; } if (i < 4) fast = Math.max(fast, l / H); q[k] = p[k]; q[k + 1] = p[k + 1]; q[k + 2] = p[k + 2]; p[k] += vx; p[k + 1] += vy + (sea ? Math.min(1, (WATER_Y - p[k + 1]) * 2.2) * 34 - 24 : -24) * H * H; p[k + 2] += vz; }
      for (let it = 0; it < 7; it++) { for (let k = 0; k < rest.length; k += 4) pull(rest[k], rest[k + 1], rest[k + 2], rest[k + 3]); for (const [a, b, d] of APART) pull(a, b, d * s, 1e9); if (it % 2 === 0) { hinge(10, 11, 12, 10, 13, 0, 1, 1); hinge(13, 14, 15, 10, 13, 0, 1, 1); hinge(4, 5, 6, 4, 7, 0, 2, -1); hinge(7, 8, 9, 4, 7, 0, 2, -1); } }
      if (++beat % 6 === 0) { let a = 0, b = 0, c = 0; for (let i = 0; i < 3; i++) { a += p[i * 3] - q[i * 3]; b += p[i * 3 + 1] - q[i * 3 + 1]; c += p[i * 3 + 2] - q[i * 3 + 2]; } const v2 = Math.hypot(a, b, c) / 3 / H; if (G.air < 4 && beat - met > 30 && v2 < went - 6) o.hit?.(went - v2 + 8, G, true); went = v2; }      // (brought up short, against whatever it was)
      ground(); if (G.touch) { if (G.air > 7) { const x = p[0], z = p[2], e = 0.5, gx = (o.floor(x + e, z) - o.floor(x - e, z)) / (2 * e), gz = (o.floor(x, z + e) - o.floor(x, z - e)) / (2 * e), l = 1 / Math.hypot(gx, 1, gz), v1 = -(com[0] * -gx * l + com[1] * l + com[2] * -gz * l); if (v1 > 3) { met = beat; o.hit?.(v1, G, true); } } else if (G.struck > 3) o.hit?.(G.struck * 0.7, G, false); G.air = 0; }      // (what a landing is worth is how fast the whole of him was going, not the first foot to touch)
      else { G.air++; com[0] = com[1] = com[2] = 0; for (let i = 0; i < 3; i++) for (let c = 0; c < 3; c++) com[c] += (p[i * 3 + c] - q[i * 3 + c]) / H / 3; }
    }
    G.fast = fast; G.still = fast < 0.55 && G.touch > 2 ? G.still + dt : 0; if (G.still > 0.5 || G.t > 12) G.asleep = true;
  };
  // a blow to it, at the height it landed
  G.push = (x, y, z, at = 1) => { G.asleep = false; G.still = 0; for (let i = 0; i < n; i++) { const w = i === at ? 1.5 : i < 4 ? 1 : 0.6; q[i * 3] -= x * w * H; q[i * 3 + 1] -= y * w * H; q[i * 3 + 2] -= z * w * H; } };
  return G;
}
