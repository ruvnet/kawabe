// Kagari, the city of lanterns (docs/adr/0074). The numbers are in js/cityplan.js; here it is put up as the wayfarer comes near, in pieces of some forty paces, each of them made twice: whole, and
// plain for when it is far off. What a front is made of (lattice, paper, the light behind it) is drawn by the shader, so a house is some two hundred faces and a whole street is light to draw.
// Its roofs can be walked on, its walls stop whoever runs into them, and its people go about their business along its streets.
import { MB, M, C, MATS, WATER_Y, hipRoof } from './geo.js';
import { CANAL, PAVED, TERR, RAMP, KEEP, GATE, GROVE, FAIR, TEMPLE, TOWER, BRIDGES, SPAN, UP, R0, E, roofAt, archAt } from './cityplan.js';

const FLAG = [0.30, 0.31, 0.34], FLAG2 = [0.38, 0.37, 0.36], SAND = [0.56, 0.50, 0.40], KOSHI = [0.15, 0.105, 0.08], BEAM = [0.17, 0.12, 0.09], PLANK = [0.25, 0.18, 0.13], CREAM = [0.80, 0.75, 0.64], CHALK = [0.88, 0.87, 0.84], GOLD = [0.86, 0.64, 0.20], ROPE = [0.20, 0.15, 0.11], PAPER = [0.90, 0.56, 0.27], GLOWN = 16, RED = [0.56, 0.14, 0.09], IRON = [0.10, 0.10, 0.11];
const WALLS = [0.50, 0.49, 0.47], DECK = [0.47, 0.37, 0.26];      // (dressed stone in courses; boards underfoot)
const CITYMATS = new Map([...MATS, [WALLS, 18], [DECK, 17], [FLAG, 14], [FLAG2, 14], [KOSHI, 15], [BEAM, 3], [PLANK, 17], [CREAM, 5], [CHALK, 5], [RED, 10]]);
const CLOTH = [[0.13, 0.17, 0.36], [0.55, 0.13, 0.09], [0.16, 0.30, 0.26], [0.62, 0.42, 0.16], [0.30, 0.15, 0.30], [0.84, 0.80, 0.70]];
const FRIEZE = [0.36, 0.25, 0.16]; for (const c of CLOTH) CITYMATS.set(c, 19); CITYMATS.set(FRIEZE, 25); CITYMATS.set(SAND, 20); CITYMATS.set(C.stone, 26); CITYMATS.set(C.stoneD, 26);
const ROOFS = { col: C.tile, col2: C.tile2, under: C.tileD, rings: 3, thick: 0.22, pow: 1.35 };
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---------------------------------------------------------------- pieces. L: the list a lamp is written to, in the city's own frame
function chochin(mb, x, y, z, s = 1, n = 7) {      // a paper lantern
  const k = mb.sw, R = [[0.27, 0.10, 0.9], [0.17, 0.185, 0.45], [0, 0.208, 0], [-0.17, 0.185, -0.45], [-0.27, 0.10, -0.9]], T = mb.T, P = (q, [yy, r, up]) => { const c = Math.cos(q), d = Math.sin(q), l = Math.hypot(1, up), nx = c / l, ny = up / l, nz = d / l; return [M.xf(T, x + c * r * s, y + yy * s, z + d * r * s), [T[0] * nx + T[4] * ny + T[8] * nz, T[1] * nx + T[5] * ny + T[9] * nz, T[2] * nx + T[6] * ny + T[10] * nz]]; };      // (its normals are those of a round thing)
  for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, A = P(b, R[j + 1]), B = P(a, R[j + 1]), D = P(a, R[j]), F = P(b, R[j]); for (const v of [A, B, D, A, D, F]) mb.raw(v[0], v[1], PAPER, -GLOWN); }
  mb.sw = k; mb.cyl(x, y + 0.25 * s, z, 0.11 * s, 0.11 * s, 0.05 * s, 6, IRON); mb.cyl(x, y - 0.30 * s, z, 0.11 * s, 0.11 * s, 0.05 * s, 6, IRON);
}
const rope = (mb, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * 0.018, nz = dx / l * 0.018; for (const [p, q] of [[[nx, 0, nz], [-nx, 0, -nz]], [[0, 0.018, 0], [0, -0.018, 0]]]) { const A = a.map((v, i) => v + p[i]), B = b.map((v, i) => v + p[i]), D = b.map((v, i) => v + q[i]), F = a.map((v, i) => v + q[i]); mb.quad(A, B, D, F, ROPE); mb.quad(F, D, B, A, ROPE); } };
// lanterns on a line that hangs between two points
function string(mb, a, b, n, sag, s = 1) { const at = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]; const k = n + 1; for (let i = 0; i < k; i++) rope(mb, at(i / k), at((i + 1) / k)); for (let i = 1; i < k; i++) { const p = at(i / k); chochin(mb, p[0], p[1] - 0.36 * s, p[2], s, 6); } }
const post = (mb, x, y, z, h, w = 0.16, c = BEAM) => mb.box(x, y + h / 2, z, w, h, w, c);

function pitched(mb, W, D, y, h, t = 0.2) {      // a tiled roof, its ridge along x
  mb.gable(-W / 2, W / 2, y, D, h, t, C.tile, C.tileD); mb.box(0, y + h + 0.10, 0, W + 0.1, 0.30, 0.34, C.tileD); for (const s of [-1, 1]) { mb.box(s * (W / 2 + 0.02), y + h + 0.17, 0, 0.16, 0.46, 0.44, C.tileD); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) mb.beam([s * (W / 2 - 0.05), y + 0.05, q * D / 2], [s * (W / 2 - 0.05), y + h + 0.05, 0], 0.085, 0.085, C.tile2, 5);
}
// one house of a row. In its own frame it stands at 0 with its front to +z
function house(mb, h, plain) {
  const { w, d, h1, h2, h3 } = h, W = w - 0.05, H = h1 + h2 + h3 + 0.15, zf = d / 2, body = h.tone > 0.62 ? CREAM : PLANK, cloth = CLOTH[h.cloth], shop = h.kind !== 'house';
  mb.box(0, H / 2, 0, W, H, d, body); for (const s of [-1, 1]) mb.tri([s * W / 2, H - 0.1, s * (zf + 0.2)], [s * W / 2, H - 0.1, -s * (zf + 0.2)], [s * W / 2, H + h.rise * 0.9, 0], body);
  if (plain) { mb.box(0, h1 * 0.45, zf + 0.04, W * 0.8, 1.7, 0.1, KOSHI); if (h2) mb.box(0, h1 + 0.35 + h2 / 2, zf + 0.04, W * 0.84, h2 * 0.55, 0.1, KOSHI); mb.gable(-W / 2 - 0.1, W / 2 + 0.1, H, d + 1.5, h.rise, 0.2, C.tile, C.tileD); return; }
  // below: a lattice, a door with its cloth, and the little roof that keeps the rain off both
  const side = h.v & 1 ? 1 : -1, dw = 1.55, lw = W - dw - 0.5, lx = -side * (dw / 2 + 0.08), dx = side * (W / 2 - dw / 2 - 0.18);
  mb.box(0, 0.16, zf + 0.10, W, 0.32, 0.34, C.stone); mb.box(lx, 1.30, zf + 0.06, lw, 1.95, 0.12, KOSHI); mb.box(lx, 2.36, zf + 0.09, lw + 0.1, 0.14, 0.2, BEAM);
  mb.sw = -27; mb.quad([dx - dw / 2, 0.3, zf + 0.03], [dx + dw / 2, 0.3, zf + 0.03], [dx + dw / 2, 2.25, zf + 0.03], [dx - dw / 2, 2.25, zf + 0.03], [0.5, 0.35, 0.2]); mb.sw = 0;
  for (let i = 0; i < 3; i++) { const cx = dx - dw / 2 + dw / 6 + i * dw / 3, hw = dw / 6 - 0.025, z = zf + 0.215; mb.box(cx, 1.90, zf + 0.19, dw / 3 - 0.05, 0.85, 0.03, cloth); if (shop && h.cloth % 2 === 0) mb.panel(21, [cx - hw, 1.475, z], [cx + hw, 1.475, z], [cx + hw, 2.325, z], [cx - hw, 2.325, z], [i / 3, 0, (i + 0.96) / 3, 0.55]); } if (shop) mb.box(dx, 1.95, zf + 0.225, 0.34, 0.34, 0.02, C.white);
  for (const x of [-W / 2 + 0.08, dx - side * (dw / 2 + 0.06), W / 2 - 0.08]) post(mb, x, 0, zf + 0.12, h1, 0.17); mb.box(0, h1 - 0.08, zf + 0.12, W, 0.2, 0.2, BEAM);
  const e = zf + 1.35; mb.quad([-W / 2, h1, e], [W / 2, h1, e], [W / 2, h1 + 0.52, zf], [-W / 2, h1 + 0.52, zf], C.tile); mb.quad([W / 2, h1 - 0.14, e], [-W / 2, h1 - 0.14, e], [-W / 2, h1 + 0.30, zf], [W / 2, h1 + 0.30, zf], C.woodD); mb.box(0, h1 - 0.06, e, W, 0.17, 0.08, C.tileD);
  for (const s of [-1, 1]) { mb.tri([s * W / 2, h1 - 0.14, e], [s * W / 2, h1, e], [s * W / 2, h1 + 0.5, zf], C.woodD); mb.tri([s * W / 2, h1, e], [s * W / 2, h1 - 0.14, e], [s * W / 2, h1 + 0.5, zf], C.woodD); post(mb, s * (W / 2 - 0.10), 0, e - 0.12, h1 - 0.1, 0.12); }
  chochin(mb, dx - side * 1.05, h1 - 0.62, zf + 0.95, shop ? 1.25 : 0.9); if (shop) chochin(mb, dx + side * 0.62, h1 - 0.62, zf + 0.95, 1.25);
  if (shop) { const sx = -side * (W / 2 - 0.55); mb.box(sx, h1 + 0.95, zf + 0.72, 0.09, 1.15, 0.52, cloth); mb.box(sx, h1 + 1.55, zf + 0.72, 0.16, 0.08, 0.66, C.tileD); for (const k of [-0.26, 0.05, 0.34]) mb.box(sx, h1 + 0.95 + k, zf + 0.72, 0.11, 0.18, 0.26, GOLD); }
  let y = h1 + 0.15;
  if (h2 && !h3) { mb.box(0, y + h2 * 0.56, zf + 0.05, W - 0.9, h2 * 0.50, 0.12, KOSHI); mb.box(0, y + h2 * 0.84, zf + 0.08, W - 0.7, 0.1, 0.2, BEAM); mb.box(0, y + h2 * 0.28, zf + 0.08, W - 0.7, 0.1, 0.2, BEAM); for (const s of [-1, 1]) post(mb, s * (W / 2 - 0.08), y, zf + 0.06, h2, 0.16); }
  if (h3) for (let i = 0; i < 2; i++) {      // an inn: two floors of lit rooms behind galleries, and lanterns all along them
    const hh = i ? h3 : h2, g = zf + 0.95; mb.box(0, y + hh * 0.52, zf + 0.05, W - 0.35, hh * 0.72, 0.12, KOSHI); mb.box(0, y + 0.06, zf + 0.5, W, 0.12, 1.0, C.wood); mb.box(0, y + 0.72, g, W, 0.07, 0.08, RED); mb.box(0, y + 0.40, g, W, 0.05, 0.05, RED);
    for (let k = 0; k <= 6; k++) mb.box(-W / 2 + 0.06 + k * (W - 0.12) / 6, y + 0.4, g, 0.06, 0.66, 0.06, RED); for (const s of [-1, 1]) post(mb, s * (W / 2 - 0.07), y, g, hh, 0.13); for (let k = 0; k < 4; k++) chochin(mb, -W / 2 + 0.9 + k * (W - 1.8) / 3, y + hh - 0.48, g, 0.95, 6); y += hh;
    if (!i) { mb.quad([-W / 2 - 0.1, y - 0.12, zf + 1.45], [W / 2 + 0.1, y - 0.12, zf + 1.45], [W / 2 + 0.1, y + 0.22, zf], [-W / 2 - 0.1, y + 0.22, zf], C.tile); mb.quad([W / 2, y - 0.2, zf + 1.45], [-W / 2, y - 0.2, zf + 1.45], [-W / 2, y + 0.1, zf], [W / 2, y + 0.1, zf], C.woodD); }
  }
  for (const s of [-1, 1]) if (h.ends & (s < 0 ? 1 : 2)) {      // a wall that can be seen from the side: boards below, posts and plaster above, a window or two
    const X0 = s * W / 2; mb.box(X0 + s * 0.03, h1 * 0.42, 0, 0.08, h1 * 0.84, d - 0.1, PLANK); mb.box(X0 + s * 0.05, h1 * 0.86, 0, 0.12, 0.12, d, BEAM); mb.box(X0 + s * 0.05, H - 0.2, 0, 0.12, 0.16, d, BEAM); for (let k = 0; k <= 4; k++) mb.box(X0 + s * 0.05, H / 2, -d / 2 + 0.08 + k * (d - 0.16) / 4, 0.12, H, 0.15, BEAM); mb.box(X0 + s * 0.05, 1.5, d * 0.12, 0.13, 0.95, 1.5, KOSHI); if (h2) { mb.box(X0 + s * 0.05, h1 + 0.2 + h2 * 0.5, -d * 0.13, 0.13, 0.9, 1.6, KOSHI); mb.box(X0 + s * 0.05, h1 + 0.2 + h2 * 0.5, d * 0.36, 0.13, 0.9, 1.3, KOSHI); } mb.beam([X0 + s * 0.06, H, 0], [X0 + s * 0.06, H + h.rise * 0.85, 0], 0.09, 0.09, BEAM, 4);
  }
  mb.box(0, h1 * 0.55, -zf - 0.03, 1.5, 1.0, 0.08, KOSHI); mb.push(M.trs(0, 0, 0, 0)); pitched(mb, W + 0.2, d + 1.5, H, h.rise); mb.pop();
}

const slit = (mb, x, y, z, w, h, side) => mb.box(x, y, z, side ? 0.08 : w, h, side ? w : 0.08, KOSHI);
function wallRun(mb, x0, z0, x1, z1, y, h = 2.5) {      // a white wall under tiles, loopholed
  const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0); mb.push(M.trs((x0 + x1) / 2, y, (z0 + z1) / 2, a)); mb.box(0, 0.3, 0, L, 0.9, 1.0, C.stone); mb.box(0, 0.7 + h / 2, 0, L, h, 0.62, CHALK); for (let x = -L / 2 + 1.2; x < L / 2 - 0.5; x += 2.4) for (const s of [-1, 1]) mb.box(x, 1.3 + h * 0.3, s * 0.32, 0.22, 0.4, 0.03, IRON); mb.gable(-L / 2, L / 2, h + 0.72, 1.5, 0.5, 0.14, C.tile, C.tileD); mb.box(0, h + 1.28, 0, L, 0.18, 0.24, C.tileD); mb.pop();
}
function yagura(mb, x, z, y, w = 5.4, floors = 2) {
  mb.push(M.trs(x, y, z, 0)); let yy = 0; for (let i = 0; i < floors; i++) { const q = w - i * 1.5, h = 2.5; mb.box(0, yy + h / 2, 0, q, h, q, CHALK); mb.box(0, yy + 0.3, 0, q + 0.08, 0.6, q + 0.08, PLANK); for (const s of [-1, 1]) { mb.box(0, yy + 1.5, s * (q / 2 + 0.02), q * 0.6, 0.8, 0.08, KOSHI); mb.box(s * (q / 2 + 0.02), yy + 1.5, 0, 0.08, 0.8, q * 0.6, KOSHI); } yy += h; hipRoof(mb, 0, 0, yy, q + 1.9, q + 1.9, i === floors - 1 ? 1.9 : 1.2, i === floors - 1 ? ROOFS : { ...ROOFS, tMax: 0.55 }); mb.part(0, 0); yy += 0.55; }
  mb.pop();
}
// the keep: five floors of white plaster over stone, each smaller than the one below, with gables on its roofs and gold on its ridge. T is what stands where, for its roofs to be stood on
export const KEEPS = [[17.5, 14.5, 3.7], [14.6, 11.8, 3.4], [11.6, 9.4, 3.1], [9.0, 7.2, 2.9], [6.6, 5.4, 2.7]], BASE = 4.4, RIDGE = 2.7;
export const keepTop = BASE + KEEPS.reduce((a, t) => a + t[2] + 0.5, 0) - 0.5 + RIDGE;
function keep(mb, plain) {
  mb.frustum(0, -0.3, 0, 22, 19, 18.6, 15.6, BASE + 0.3, WALLS, C.stoneD); let y = BASE;
  KEEPS.forEach(([w, d, h], i) => {
    mb.box(0, y + h / 2, 0, w, h, d, CHALK); mb.box(0, y + 0.45, 0, w + 0.1, 0.9, d + 0.1, PLANK); mb.box(0, y + h - 0.14, 0, w + 0.14, 0.24, d + 0.14, BEAM);
    const n = Math.max(2, Math.round(w / 2.6)), m = Math.max(2, Math.round(d / 2.6)); for (const s of [-1, 1]) { for (let k = 0; k < n; k++) slit(mb, -w / 2 + (k + 0.5) * w / n, y + h * 0.58, s * (d / 2 + 0.02), 1.38, h * 0.34); for (let k = 0; k < m; k++) slit(mb, s * (w / 2 + 0.02), y + h * 0.58, -d / 2 + (k + 0.5) * d / m, 1.38, h * 0.34, true); }
    y += h; const last = i === KEEPS.length - 1, W = w + 3.3, D = d + 3.3; hipRoof(mb, 0, 0, y, W, D, last ? RIDGE : 1.7, last ? { ...ROOFS, rings: plain ? 2 : 4 } : { ...ROOFS, rings: plain ? 1 : 3, tMax: 0.5 }); mb.part(0, 0);
    if (!last && !plain) for (const s of [-1, 1]) {      // the gables that stand out of the roofs: one wide or two narrow on the long sides, one on the short
      const one = i % 2 === 0, gab = (gx, gz, gw, gh, yaw) => { mb.push(M.trs(gx, y + 0.1, gz, yaw)); const dd = 2.6; mb.tri([-gw / 2, 0, 0], [gw / 2, 0, 0], [0, gh, 0], CHALK); mb.box(0, gh * 0.28, 0.05, gw * 0.34, gh * 0.3, 0.08, KOSHI); for (const q of [-1, 1]) { const A = [q * (gw / 2 + 0.35), -0.22, 0.35], B = [0, gh + 0.12, 0.35], D2 = [0, gh + 0.12, -dd], F = [q * (gw / 2 + 0.35), -0.22, -dd]; if (q > 0) { mb.quad(A, F, D2, B, C.tile); mb.quad(B, D2, F, A, C.tileD); } else { mb.quad(B, D2, F, A, C.tile); mb.quad(A, F, D2, B, C.tileD); } mb.beam([q * (gw / 2 + 0.3), -0.2, 0.36], [0, gh + 0.1, 0.36], 0.1, 0.1, CREAM, 4); } mb.box(0, gh + 0.2, -dd / 2 + 0.2, 0.28, 0.24, dd + 0.3, C.tileD); mb.box(0, gh + 0.34, 0.42, 0.16, 0.34, 0.16, GOLD); mb.pop(); };
      if (one) gab(0, s * (D / 2 - 0.85), w * 0.42, 2.1, s > 0 ? 0 : Math.PI); else for (const q of [-1, 1]) gab(q * w * 0.24, s * (D / 2 - 0.85), w * 0.27, 1.5, s > 0 ? 0 : Math.PI);
      if (i < 3) gab(s * (W / 2 - 0.85), 0, d * 0.36, 1.7, s > 0 ? E : -E);
    }
    y += 0.5;
  });
  const top = y - 0.5 + RIDGE, hx = (KEEPS[4][0] - KEEPS[4][1]) / 2; mb.box(0, top + 0.06, 0, hx * 2 + 1.6, 0.34, 0.4, C.tileD); for (const s of [-1, 1]) { mb.beam([s * (hx + 0.7), top + 0.2, 0], [s * (hx + 1.0), top + 0.9, 0], 0.18, 0.1, GOLD, 6); mb.beam([s * (hx + 1.0), top + 0.9, 0], [s * (hx + 0.72), top + 1.45, 0], 0.1, 0.03, GOLD, 6); }
  mb.box(0, 1.5, 9.1, 3.0, 3.2, 1.2, C.dark); mb.sw = -0.45; mb.quad([-1.2, 0.1, 9.75], [1.2, 0.1, 9.75], [1.2, 2.7, 9.75], [-1.2, 2.7, 9.75], [0.5, 0.35, 0.2]); mb.sw = 0; for (const q of [-1, 1]) mb.panel(24, [q * 0.98 - 0.42, 0.1, 9.79], [q * 0.98 + 0.42, 0.1, 9.79], [q * 0.98 + 0.42, 2.7, 9.79], [q * 0.98 - 0.42, 2.7, 9.79], q < 0 ? [0, 0, 0.34, 1] : [0.66, 0, 1, 1]); for (const s of [-1, 1]) { post(mb, s * 1.6, 0, 9.9, 3.2, 0.4, RED); chochin(mb, s * 2.3, 2.3, 10.2, 1.9, 8); } mb.push(M.trs(0, 0, 9.8, 0)); mb.gable(-2.5, 2.5, 3.3, 2.6, 0.9, 0.16, C.tile, C.tileD); mb.pop();
}
function gatehouse(mb, x, z, y, w, open, two) {      // a gate with rooms over it: the passage is `open` wide
  mb.push(M.trs(x, y, z, 0)); for (const s of [-1, 1]) { const q = (w - open) / 2, cx = s * (open / 2 + q / 2); mb.box(cx, 2.2, 0, q, 4.4, 3.4, two ? RED : PLANK); mb.box(cx, 0.35, 0, q + 0.2, 0.7, 3.6, C.stone); post(mb, s * (open / 2 + 0.15), 0, 1.8, 4.3, 0.44, two ? RED : BEAM); post(mb, s * (w / 2 - 0.2), 0, 1.8, 4.3, 0.44, two ? RED : BEAM); post(mb, s * (open / 2 + 0.15), 0, -1.8, 4.3, 0.44, two ? RED : BEAM); mb.box(s * (open / 2 - 0.1), 1.9, -1.2, 0.2, 3.7, 2.5, PLANK); }
  mb.box(0, 4.5, 0, w + 0.9, 0.5, 4.3, BEAM); for (const s of [-1, 1]) mb.box(0, 4.5, s * 2.17, w + 0.5, 0.46, 0.06, FRIEZE); if (two) { mb.box(0, 4.95, 0, w + 1.6, 0.16, 5.4, C.wood); for (const s of [-1, 1]) { mb.box(0, 5.65, s * 2.6, w + 1.6, 0.1, 0.1, RED); for (let k = 0; k <= 10; k++) mb.box(-w / 2 - 0.75 + k * (w + 1.5) / 10, 5.3, s * 2.6, 0.08, 0.7, 0.08, RED); } }
  const yy = two ? 5.0 : 4.7; mb.box(0, yy + 1.35, 0, w - 0.6, 2.7, 3.6, CHALK); for (const s of [-1, 1]) { mb.box(0, yy + 1.5, s * 1.83, w - 2.2, 1.15, 0.1, KOSHI); for (let k = 0; k <= 4; k++) post(mb, -w / 2 + 0.5 + k * (w - 1.0) / 4, yy, s * 1.84, 2.7, 0.2, two ? RED : BEAM); } hipRoof(mb, 0, 0, yy + 2.7, w + 3.2, 7.2, 2.6, { ...ROOFS, rings: 4 }); mb.part(0, 0); mb.box(0, yy + 5.4, 0, w - 3.2, 0.34, 0.4, C.tileD);
  for (const s of [-1, 1]) for (const q of [-1, 1]) chochin(mb, s * (open / 2 - 0.55), 3.55, q * 2.3, 2.1, 8);
  mb.pop();
}
function pagoda(mb, x, z, y) {
  mb.push(M.trs(x, y, z, 0)); mb.frustum(0, -0.2, 0, 8.6, 8.6, 8.0, 8.0, 1.0, WALLS); let yy = 0.8; for (let i = 0; i < 5; i++) { const w = 5.2 - i * 0.55, h = 2.5 - i * 0.1; mb.box(0, yy + h / 2, 0, w, h, w, CHALK); for (const s of [-1, 1]) { for (const q of [-1, -0.34, 0.34, 1]) { post(mb, q * w / 2, yy, s * w / 2, h, 0.22, RED); post(mb, s * w / 2, yy, q * w / 2, h, 0.22, RED); } mb.box(0, yy + h * 0.5, s * (w / 2 + 0.02), w * 0.30, h * 0.66, 0.1, KOSHI); mb.box(s * (w / 2 + 0.02), yy + h * 0.5, 0, 0.1, h * 0.66, w * 0.30, KOSHI); mb.box(0, yy + 0.62, s * (w / 2 + 0.5), w + 1.0, 0.08, 0.08, RED); mb.box(s * (w / 2 + 0.5), yy + 0.62, 0, 0.08, 0.08, w + 1.0, RED); } yy += h; mb.box(0, yy - 0.15, 0, w + 1.0, 0.3, w + 1.0, RED); for (const s of [-1, 1]) { mb.box(0, yy - 0.5, s * (w / 2 + 0.07), w, 0.42, 0.06, FRIEZE); mb.box(s * (w / 2 + 0.07), yy - 0.5, 0, 0.06, 0.42, w, FRIEZE); } hipRoof(mb, 0, 0, yy, w + 3.8, w + 3.8, i === 4 ? 2.3 : 1.35, i === 4 ? ROOFS : { ...ROOFS, tMax: 0.52 }); mb.part(0, 0); for (const s of [-1, 1]) for (const q of [-1, 1]) chochin(mb, s * (w / 2 + 1.75), yy - 0.42, q * (w / 2 + 1.75), 0.8, 6); yy += i === 4 ? 2.2 : 0.62; }
  mb.cyl(0, yy, 0, 0.13, 0.05, 5.2, 8, GOLD); for (let k = 0; k < 8; k++) mb.cyl(0, yy + 0.9 + k * 0.42, 0, 0.5 - k * 0.035, 0.5 - k * 0.035, 0.08, 10, GOLD); mb.pop();
}
function bridge(mb, b, y) {
  const n = b.hw > 2 ? 16 : 10, red = b.hw > 2 ? RED : C.wood, P = (i) => { const u = -1 + 2 * i / n; return [CANAL.z + u * SPAN, y + UP + b.rise * (1 - u * u)]; };
  for (let i = 0; i < n; i++) { const [z0, y0] = P(i), [z1, y1] = P(i + 1); mb.quad([b.x - b.hw, y1, z1], [b.x + b.hw, y1, z1], [b.x + b.hw, y0, z0], [b.x - b.hw, y0, z0], DECK); mb.quad([b.x - b.hw, y0 - 0.32, z0], [b.x + b.hw, y0 - 0.32, z0], [b.x + b.hw, y1 - 0.32, z1], [b.x - b.hw, y1 - 0.32, z1], BEAM); for (const s of [-1, 1]) { const x = b.x + s * b.hw, A = [x, y0 - 0.42, z0], B = [x, y1 - 0.42, z1], D = [x, y1 + 0.05, z1], F = [x, y0 + 0.05, z0]; if (s > 0) mb.quad(B, A, F, D, red); else mb.quad(A, B, D, F, red); for (const k of [0.45, 0.92]) mb.beam([x, y0 + k, z0], [x, y1 + k, z1], k > 0.5 ? 0.075 : 0.05, k > 0.5 ? 0.075 : 0.05, red, 5); if (i % 2 === 0 || i === n) mb.box(x, y0 + 0.45, z0, 0.13, 0.95, 0.13, red); } }
  for (const s of [-1, 1]) for (const i of [0, n]) { const [z, yy] = P(i); mb.box(b.x + s * b.hw, yy + 0.6, z, 0.26, 1.3, 0.26, red); mb.cyl(b.x + s * b.hw, yy + 1.25, z, 0.15, 0.03, 0.3, 8, GOLD); }
  for (const s of [-1, 1]) for (const k of [-1, 1]) { const u = 0.42 * k, yy = y + b.rise * (1 - u * u); mb.box(b.x + s * (b.hw - 0.4), (yy + WATER_Y - 1.6) / 2, CANAL.z + u * SPAN, 0.34, yy - WATER_Y + 1.6, 0.34, red); mb.box(b.x, yy - 0.34, CANAL.z + u * SPAN, b.hw * 2 - 0.4, 0.3, 0.3, red); }
}
const toro = (mb, x, y, z) => { mb.cyl(x, y, z, 0.42, 0.36, 0.22, 6, C.stone); mb.cyl(x, y + 0.2, z, 0.15, 0.13, 0.95, 8, C.stone); mb.cyl(x, y + 1.12, z, 0.16, 0.36, 0.16, 6, C.stone); const k = mb.sw; mb.sw = -GLOWN; mb.box(x, y + 1.47, z, 0.38, 0.40, 0.38, PAPER); mb.sw = k; for (const a of [-1, 1]) for (const b of [-1, 1]) mb.box(x + a * 0.2, y + 1.47, z + b * 0.2, 0.08, 0.42, 0.08, C.stone); mb.cyl(x, y + 1.68, z, 0.56, 0.10, 0.34, 6, C.stoneD); mb.cyl(x, y + 2.0, z, 0.08, 0.02, 0.16, 6, C.stone); };
const barrel = (mb, x, y, z, s = 1) => { mb.cyl(x, y, z, 0.34 * s, 0.40 * s, 0.4 * s, 9, C.woodL); mb.cyl(x, y + 0.4 * s, z, 0.40 * s, 0.34 * s, 0.4 * s, 9, C.woodL); for (const k of [0.12, 0.62]) mb.cyl(x, y + k * s, z, 0.405 * s, 0.405 * s, 0.05 * s, 9, IRON); };
const cart = (mb, x, y, z, a) => { mb.push(M.trs(x, y, z, a)); mb.box(0, 0.82, 0, 1.4, 0.12, 2.4, C.wood); for (const s of [-1, 1]) { mb.box(s * 0.68, 1.02, 0, 0.08, 0.3, 2.4, C.woodD); mb.beam([s * 0.5, 0.82, 1.1], [s * 0.42, 0.7, 2.9], 0.05, 0.04, C.wood, 5); for (let k = 0; k < 10; k++) { const p = k / 10 * 6.2832, q = (k + 1) / 10 * 6.2832; mb.beam([s * 0.84, 0.62 + Math.sin(p) * 0.6, Math.cos(p) * 0.6], [s * 0.84, 0.62 + Math.sin(q) * 0.6, Math.cos(q) * 0.6], 0.055, 0.055, C.woodD, 4); if (k % 2) mb.beam([s * 0.84, 0.62, 0], [s * 0.84, 0.62 + Math.sin(p) * 0.58, Math.cos(p) * 0.58], 0.03, 0.03, C.wood, 4); } } for (let i = 0; i < 6; i++) barrel(mb, (i % 2 - 0.5) * 0.64, 0.88 + Math.floor(i / 4) * 0.7, -0.7 + (i % 4 >> 1) * 0.72 + (i > 3 ? 0.35 : 0), 0.85); mb.pop(); };
const boat = (mb, x, z, a, lit) => { mb.push(M.trs(x, WATER_Y, z, a)); const S = [[-3.2, 0.1, 0.62], [-2.2, 0.55, 0.30], [0, 0.78, 0.22], [2.2, 0.62, 0.30], [3.4, 0.12, 0.72]]; for (let i = 0; i < 4; i++) { const [z0, w0, y0] = S[i], [z1, w1, y1] = S[i + 1]; for (const s of [-1, 1]) { const A = [s * w0, y0, z0], B = [s * w1, y1, z1], D = [s * w1 * 0.7, -0.25, z1], F = [s * w0 * 0.7, -0.25, z0]; mb.quad(A, B, D, F, PLANK); mb.quad(F, D, B, A, PLANK); } mb.quad([-w0 * 0.7, 0.0, z0], [-w1 * 0.7, 0.0, z1], [w1 * 0.7, 0.0, z1], [w0 * 0.7, 0.0, z0], C.wood); } for (const k of [-1.2, 1.3]) mb.box(0, 0.24, k, 1.3, 0.07, 0.3, C.woodL); mb.beam([0, 0.2, 2.5], [0, 1.9, 2.6], 0.04, 0.03, C.woodD, 5); if (lit) chochin(mb, 0, 1.6, 2.62, 1.3, 7); mb.pop(); };

// ---------------------------------------------------------------- where everything is, sorted into pieces
function pieces(P, y) {
  const bins = new Map(), lamps = [], bin = (x, z) => { const k = `${Math.floor((x + 120) / 40)},${Math.floor((z + 120) / 40)}`; let b = bins.get(k); if (!b) bins.set(k, b = { k, full: [], far: [], lamps: [], x: (Math.floor((x + 120) / 40) + 0.5) * 40 - 120, z: (Math.floor((z + 120) / 40) + 0.5) * 40 - 120 }); return b; };
  const put = (x, z, fn, far) => { const b = bin(x, z); b.full.push(fn); if (far) b.far.push(far === true ? fn : far); }, lamp = (x, yy, z, r = 8, k = 1) => { bin(x, z).lamps.push([x, yy, z, 0, 0, r, k]); };
  const Q = rnd(P.houses.length * 977 + 5);
  // streets, in squares of six paces so that what is out of sight can be left out
  for (const [x0, z0, x1, z1, kind] of PAVED) { const nx = Math.ceil((x1 - x0) / 7), nz = Math.ceil((z1 - z0) / 7), col = [FLAG, FLAG2, SAND][kind]; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x0 + (x1 - x0) * i / nx, b = x0 + (x1 - x0) * (i + 1) / nx, c = z0 + (z1 - z0) * j / nz, d = z0 + (z1 - z0) * (j + 1) / nz, t = y + UP - (kind === 2 ? 0.05 : 0); put((a + b) / 2, (c + d) / 2, (mb) => { mb.quad([a, t, d], [b, t, d], [b, t, c], [a, t, c], col); const k = C.stoneD; if (!i) mb.quad([a, y - 0.3, c], [a, y - 0.3, d], [a, t, d], [a, t, c], k); if (i === nx - 1) mb.quad([b, y - 0.3, d], [b, y - 0.3, c], [b, t, c], [b, t, d], k); if (!j) mb.quad([b, y - 0.3, c], [a, y - 0.3, c], [a, t, c], [b, t, c], k); if (j === nz - 1) mb.quad([a, y - 0.3, d], [b, y - 0.3, d], [b, t, d], [a, t, d], k); }, true); } }
  // the canal: dressed stone down both banks, a coping along the edge, and bollards
  for (let x = -CANAL.to; x < CANAL.to - 1; x += 6) for (const s of [-1, 1]) { const z = CANAL.z + s * CANAL.hw; put(x + 3, z + s, (mb) => { const a = [x, CANAL.bed - 0.3, z], b = [x + 6, CANAL.bed - 0.3, z], c = [x + 6, y + UP, z], d = [x, y + UP, z]; if (s < 0) mb.quad(a, b, c, d, WALLS); else mb.quad(b, a, d, c, WALLS); if (!BRIDGES.some((q) => Math.abs(x + 3 - q.x) < q.hw + 3)) mb.box(x + 3, y + UP + 0.06, z + s * 0.24, 5.96, 0.24, 0.5, C.stone); mb.box(x + 3, y + UP - 0.02, z + s * 0.95, 6, 0.05, 1.0, C.stoneD); }, true); }
  for (const b of BRIDGES) put(b.x, CANAL.z, (mb) => bridge(mb, b, y), true);
  for (const h of P.houses) {
    const T = M.trs(h.x, y, h.z, h.yaw); put(h.x, h.z, (mb) => { mb.push(T); house(mb, h); mb.pop(); }, (mb) => { mb.push(T); house(mb, h, true); mb.pop(); });
    const f = h.d / 2 + 1.5; lamp(h.x + Math.sin(h.yaw) * f, y + 2.1, h.z + Math.cos(h.yaw) * f, h.h3 ? 11 : 8, h.h3 ? 0.9 : 0.62);
  }
  // lanterns strung from eave to eave over the great street and the avenue, and along the quays
  let n = 0; for (let z = 82; z > 22; z -= 5.2) { const k = n++ % 3, yy = y + [5.7, 6.5, 5.2][k]; put(0, z, (mb) => string(mb, [-4.9, yy, z], [4.9, yy + 0.3, z - 1.6], 6, 0.75, 1.15), (mb) => string(mb, [-4.9, yy, z], [4.9, yy + 0.3, z - 1.6], 6, 0.75, 1.15)); lamp(0, yy - 0.9, z - 0.8, 14, 1.5); }
  for (let z = 1; z > -24; z -= 5.2) { const yy = y + 5.1 + (n++ % 2) * 0.6; put(0, z, (mb) => string(mb, [-4.9, yy, z], [4.9, yy, z - 1.2], 6, 0.75, 1.15), true); lamp(0, yy - 0.9, z - 0.6, 14, 1.5); }
  for (const s of [-1, 1]) for (let x = 8; x < 84; x += 9) { put(s * x, CANAL.z + 5.2, (mb) => toro(mb, s * x, y + UP, CANAL.z + 5.35), true); put(s * (x + 4), CANAL.z - 5.2, (mb) => toro(mb, s * (x + 4), y + UP, CANAL.z - 5.35), true); lamp(s * x, y + 1.7, CANAL.z + 5.35, 7.5, 0.9); lamp(s * (x + 4), y + 1.7, CANAL.z - 5.35, 7.5, 0.9); }
  for (const s of [-1, 1]) for (let x = 11; x < 60; x += 16) { put(s * x, CANAL.z, (mb) => { for (const [k, c] of [[-1, 0], [1, 0]]) post(mb, s * x, y + UP, CANAL.z + k * 5.0, 4.3, 0.14); string(mb, [s * x, y + 4.3, CANAL.z - 5.0], [s * x, y + 4.3, CANAL.z + 5.0], 7, 0.7, 1.1); }, true); lamp(s * x, y + 3.0, CANAL.z, 13, 1.3); }
  for (const [x, z, a, l] of [[9, 12.2, E + 0.05, 1], [-14, 15.8, -E + 0.06, 1], [27, 15.4, E, 0], [-36, 12.4, E - 0.05, 1], [58, 13.0, -E, 1], [-62, 15.2, E, 0]]) { put(x, z, (mb) => boat(mb, x, z, a, l), true); if (l) lamp(x + Math.sin(a) * 2.6, WATER_Y + 1.6, z + Math.cos(a) * 2.6, 7, 0.9); }
  // what stands about in the streets
  for (let z = 80; z > 27; z -= 8.5) { const s = Q() < 0.5 ? -1 : 1, x = s * (4.05 + Q() * 0.2), k = Q(); put(x, z, (mb) => { if (k < 0.45) { barrel(mb, x, y + UP, z); barrel(mb, x - s * 0.15, y + UP, z + 0.85); barrel(mb, x, y + UP + 0.8, z + 0.42); } else if (k < 0.75) { mb.box(x, y + UP + 0.42, z, 0.7, 0.1, 1.8, RED); for (const q of [-0.7, 0.7]) mb.box(x, y + UP + 0.2, z + q, 0.6, 0.4, 0.1, C.woodD); } else for (let i = 0; i < 4; i++) { mb.box(x - s * (i % 2) * 0.1, y + UP + 0.28 + (i >> 1) * 0.56, z + (i % 2) * 0.78, 0.7, 0.54, 0.72, C.woodL); } }); }
  for (const [x, z, a2, w, hh] of [[-4.05, 66, E, 2.1, 2.1], [4.05, 52, -E, 2.1, 1.4], [-4.05, 33, E, 1.4, 1.4], [-17.9, -24, E, 2.1, 2.1], [21, 24.0, Math.PI, 2.1, 1.4], [-60, 24.0, Math.PI, 2.1, 2.1], [30, 4.2, 0, 2.1, 1.4], [17.2, 70, E, 2.1, 2.1]]) put(x, z, (mb) => { mb.push(M.trs(x, y + UP, z, a2)); mb.box(0, hh / 2, -0.16, w - 0.06, hh - 0.04, 0.62, C.thatch2); mb.panel(23, [-w / 2, 0, 0.17], [w / 2, 0, 0.17], [w / 2, hh, 0.17], [-w / 2, hh, 0.17], [0, 1 - hh / 2.1, w / 2.1, 1]); for (const q of [-1, 1]) { const P0 = [q * w / 2, 0, q > 0 ? 0.17 : -0.47], P1 = [q * w / 2, 0, q > 0 ? -0.47 : 0.17]; mb.panel(23, P0, P1, [P1[0], hh, P1[2]], [P0[0], hh, P0[2]], [0.35, 1 - hh / 2.1, 0.65, 1]); } mb.pop(); });
  put(-3.7, 47, (mb) => cart(mb, -3.5, y + UP, 47, 0.12)); put(14, 21, (mb) => cart(mb, 15, y + UP, 22.6, E + 0.2)); put(51, 30, (mb) => cart(mb, 50.2, y + UP, 31, 0.1));
  // the south gate and its walls; the fire tower
  put(0, GATE, (mb) => { gatehouse(mb, 0, GATE, y + UP - 0.1, 13, 6.4, true); }, true); for (const s of [-1, 1]) { put(s * 20, GATE, (mb) => wallRun(mb, s * 6.8, GATE, s * 31, GATE, y), true); put(s * 33, GATE, (mb) => yagura(mb, s * 33, GATE, y, 4.6, 2), true); lamp(s * 2.6, y + 3.4, GATE + 2.3, 11, 1.2); lamp(s * 2.6, y + 3.4, GATE - 2.3, 11, 1.2); }
  put(TOWER.x, TOWER.z, (mb) => { const h = TOWER.h; mb.push(M.trs(TOWER.x, y, TOWER.z, 0)); const leg = (u) => 1.75 - 0.75 * u; for (const a of [-1, 1]) for (const b of [-1, 1]) mb.beam([a * leg(0), -0.2, b * leg(0)], [a * leg(1), h, b * leg(1)], 0.17, 0.13, BEAM, 6); for (let k = 1; k < 6; k++) { const u = k / 6, r = leg(u), yy = h * u; for (const s of [-1, 1]) { mb.box(0, yy, s * r, r * 2, 0.14, 0.12, BEAM); mb.box(s * r, yy, 0, 0.12, 0.14, r * 2, BEAM); const r0 = leg((k - 1) / 6), y0 = h * (k - 1) / 6; mb.beam([-r0, y0, s * r0], [r, yy, s * r], 0.06, 0.06, C.wood, 4); } } mb.box(0, h, 0, 3.6, 0.2, 3.6, C.wood); for (const s of [-1, 1]) { mb.box(0, h + 0.8, s * 1.7, 3.5, 0.1, 0.1, BEAM); if (s < 0) mb.box(s * 1.7, h + 0.8, 0, 0.1, 0.1, 3.5, BEAM); for (const q of [-1, 1]) post(mb, s * 1.65, h, q * 1.65, 2.6, 0.15); } hipRoof(mb, 0, 0, h + 2.6, 5.0, 5.0, 1.9, ROOFS); mb.part(0, 0); mb.cyl(0, h + 1.4, 0, 0.3, 0.2, 0.55, 9, [0.24, 0.30, 0.26]); rope(mb, [0, h + 2.6, 0], [0, h + 1.9, 0]); chochin(mb, 1.5, h + 1.9, 1.5, 1.3); for (let k = 0; k < 26; k++) mb.box(2.0 - 0.029 * k, 0.5 + k * 0.58, 0, 0.07, 0.07, 0.7, C.woodL); for (const s of [-1, 1]) mb.beam([2.05, 0, s * 0.36], [1.25, h + 0.9, s * 0.36], 0.05, 0.05, C.woodL, 4); mb.pop(); }, true); lamp(TOWER.x + 1.5, y + TOWER.h + 1.9, TOWER.z + 1.5, 9, 1);
  // the temple: its tower of five roofs, a gate, and lanterns in rows
  put(TEMPLE.x + 4, TEMPLE.z + 5, (mb) => pagoda(mb, TEMPLE.x + 4, TEMPLE.z + 5, y + 0.08), true); put(TEMPLE.x - 8, 52, (mb) => { for (const s of [-1, 1]) { mb.cyl(TEMPLE.x + s * 2.6, y, 51, 0.32, 0.26, 5.0, 10, RED); mb.cyl(TEMPLE.x + s * 2.6, y, 51, 0.44, 0.40, 0.5, 10, C.stone); } mb.box(TEMPLE.x, y + 3.9, 51, 5.8, 0.28, 0.3, RED); mb.box(TEMPLE.x, y + 4.8, 51, 6.9, 0.36, 0.44, RED); mb.box(TEMPLE.x, y + 5.08, 51, 7.4, 0.2, 0.58, C.tileD); }, true);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const x = TEMPLE.x + s * 3.4, z = 54 + k * 2.6; if (z < 62) { put(x, z, (mb) => toro(mb, x, y + 0.08, z)); } } lamp(TEMPLE.x, y + 2.2, 56, 11, 1); lamp(TEMPLE.x + 4, y + 3.6, TEMPLE.z + 0.6, 10, 1);
  // the fair: a stage for the drum, and lines of lanterns from it to the edge of the square
  put(FAIR.x, FAIR.z, (mb) => { const { x, z } = FAIR; for (const a of [-1, 1]) for (const b of [-1, 1]) post(mb, x + a * 1.7, y, z + b * 1.7, 6.4, 0.2, BEAM); mb.box(x, y + 2.1, z, 3.9, 0.18, 3.9, C.wood); for (const s of [-1, 1]) { mb.box(x, y + 1.25, z + s * 1.9, 3.7, 1.5, 0.05, s > 0 ? RED : CLOTH[5]); mb.box(x + s * 1.9, y + 1.25, z, 0.05, 1.5, 3.7, CLOTH[5]); mb.box(x, y + 2.8, z + s * 1.8, 3.7, 0.08, 0.08, RED); mb.box(x + s * 1.8, y + 2.8, z, 0.08, 0.08, 3.7, RED); } mb.push(M.trs(x, y + 6.4, z, 0)); hipRoof(mb, 0, 0, 0, 5.2, 5.2, 1.5, ROOFS); mb.part(0, 0); mb.pop(); mb.push(M.trs(x, y + 3.25, z, 0.5)); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.2832, b = (k + 1) / 14 * 6.2832; mb.quad([-0.6, Math.sin(a) * 0.62, Math.cos(a) * 0.62], [0.6, Math.sin(a) * 0.62, Math.cos(a) * 0.62], [0.6, Math.sin(b) * 0.62, Math.cos(b) * 0.62], [-0.6, Math.sin(b) * 0.62, Math.cos(b) * 0.62], RED); for (const s of [-1, 1]) { const A = [s * 0.6, 0, 0], B = [s * 0.6, Math.sin(a) * 0.62, Math.cos(a) * 0.62], D = [s * 0.6, Math.sin(b) * 0.62, Math.cos(b) * 0.62]; if (s > 0) mb.tri(A, D, B, CREAM); else mb.tri(A, B, D, CREAM); } } mb.pop();
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * 6.2832, ex = x + Math.cos(a) * 11.5, ez = z + Math.sin(a) * 9.4; post(mb, ex, y, ez, 3.9, 0.13); string(mb, [x + Math.cos(a) * 1.9, y + 6.0, z + Math.sin(a) * 1.9], [ex, y + 3.9, ez], 7, 0.5, 1.1); } for (let k = 0; k < 4; k++) chochin(mb, x - 1.5 + k, y + 5.7, z + 2.0, 1.1); }, true); for (let k = 0; k < 4; k++) { const a = (k + 0.5) / 4 * 6.2832; lamp(FAIR.x + Math.cos(a) * 6.2, y + 3.9, FAIR.z + Math.sin(a) * 5.4, 12, 1.15); }
  for (const [x, z, c] of [[-44, -27, 1], [-44, -22, 3], [-44, -17, 0], [-20, -28, 2], [-25, -28.6, 1]]) put(x, z, (mb) => { mb.push(M.trs(x, y, z, x < -40 ? E : 0)); for (const a of [-1.3, 1.3]) for (const b of [-0.7, 0.7]) post(mb, a, 0, b, 2.2, 0.1, C.wood); mb.gable(-1.7, 1.7, 2.15, 2.2, 0.55, 0.06, CLOTH[c], CLOTH[c]); mb.box(0, 0.5, 0.4, 2.6, 0.95, 0.8, C.woodL); { const o = (x * 7 + z * 3) % 5 / 9; mb.box(0, 1.02, 0.42, 2.7, 0.1, 0.96, C.woodL); mb.panel(22, [-1.3, 1.0, 0.92], [1.3, 1.0, 0.92], [1.3, 1.24, 0.0], [-1.3, 1.24, 0.0], [o, 0.1 + o, o + 1, 0.1 + o + 0.37]); } for (const a of [-1, 0, 1]) chochin(mb, a, 1.75, 1.05, 0.85, 6); mb.pop(); });
  // the castle: the terrace, the way up, walls and towers round its rim, and the keep
  put(0, TERR.z, (mb) => { const T = TERR; mb.frustum(0, y - 0.3, T.z, (T.hx + T.batter) * 2, (T.hz + T.batter) * 2, T.hx * 2, T.hz * 2, T.h + 0.3, WALLS, SAND); }, true);
  put(0, -36, (mb) => { const n = 20, h = TERR.h, dz = (RAMP.z1 - RAMP.z0) / n; for (let i = 0; i < n; i++) { const yy = h * (i + 1) / n; mb.box(0, y + yy / 2, RAMP.z0 + dz * (i + 0.5), RAMP.hw * 2, yy, Math.abs(dz) + 0.02, C.stone); } for (const s of [-1, 1]) { const x = s * (RAMP.hw + 0.35), A = [x, y, RAMP.z0 + 0.6], B = [x, y + h, RAMP.z1]; mb.beam([x, y + 0.5, RAMP.z0 + 0.4], [x, y + h + 0.5, RAMP.z1], 0.36, 0.36, C.stone, 4); for (let k = 0; k < 4; k++) { const u = (k + 0.5) / 4; toro(mb, x + s * 1.0, y + h * u - 0.1, RAMP.z0 + (RAMP.z1 - RAMP.z0) * u); mb.box(x + s * 1.0, y + h * u / 2 - 0.1, RAMP.z0 + (RAMP.z1 - RAMP.z0) * u, 1.3, h * u, 1.6, C.stone); } } }, true);
  for (const s of [-1, 1]) for (const k of [0.2, 0.7]) lamp(s * 5.4, y + TERR.h * k + 1.9, RAMP.z0 + (RAMP.z1 - RAMP.z0) * k, 9, 1.1);
  { const T = TERR, t = y + T.h, x = T.hx - 0.9, z0 = T.z + T.hz - 0.9, z1 = T.z - T.hz + 0.9; for (const [a, b, c, d] of [[-x, z0, -6.0, z0], [6.0, z0, x, z0], [-x, z1, x, z1], [-x, z1, -x, z0], [x, z0, x, z1]]) put((a + c) / 2, (b + d) / 2, (mb) => wallRun(mb, a, b, c, d, t, 1.9), true); for (const a of [-1, 1]) for (const b of [z0, z1]) put(a * x, b, (mb) => yagura(mb, a * (x - 1.2), b + (b === z0 ? -1.2 : 1.2), t, 5.2, 2), true); put(0, z0, (mb) => gatehouse(mb, 0, z0, t, 11, 5.6, false), true); lamp(-2.2, t + 3.4, z0 + 2.3, 11, 1.2); lamp(2.2, t + 3.4, z0 - 2.3, 11, 1.2);
    put(KEEP.x, KEEP.z, (mb) => { mb.push(M.trs(KEEP.x, t, KEEP.z, 0)); keep(mb); mb.pop(); }, (mb) => { mb.push(M.trs(KEEP.x, t, KEEP.z, 0)); keep(mb, true); mb.pop(); }); lamp(0, t + 2.6, KEEP.z + 11.4, 12, 1.4); for (const a of [-1, 1]) { put(a * 12, KEEP.z + 12, (mb) => toro(mb, a * 8, t, KEEP.z + 13)); lamp(a * 8, t + 1.7, KEEP.z + 13, 9, 1.1); } }
  // the lords' houses before the castle: a white wall with a garden behind it
  for (const s of [1]) { put(24, -26, (mb) => { wallRun(mb, 8.5, -29, 42, -29, y, 1.5); }, true); }
  return [...bins.values()];
}

// ---------------------------------------------------------------- what can be stood on, and what cannot be walked through
function shapeOf(P) {
  const G = new Map(), key = (i, j) => i * 512 + j, boxes = [], add = (b) => { boxes.push(b); for (let i = Math.floor((b.x0 - 2) / 8); i <= Math.floor((b.x1 + 2) / 8); i++) for (let j = Math.floor((b.z0 - 2) / 8); j <= Math.floor((b.z1 + 2) / 8); j++) { const k = key(i + 64, j + 64), L = G.get(k); if (L) L.push(b); else G.set(k, [b]); } };
  const near = (x, z) => G.get(key(Math.floor(x / 8) + 64, Math.floor(z / 8) + 64)) || [];
  // a house: w0..: the walls that stop a body; top(x, z): its roof
  for (const h of P.houses) { const c = Math.round(Math.cos(h.yaw)), s = Math.round(Math.sin(h.yaw)), m = 1.4; add({ x0: h.x - h.hx - (s ? m : 0.1), x1: h.x + h.hx + (s ? m : 0.1), z0: h.z - h.hz - (c ? m : 0.1), z1: h.z + h.hz + (c ? m : 0.1), w0: h.x - h.hx, w1: h.x + h.hx, w2: h.z - h.hz, w3: h.z + h.hz, house: h, top: (x, z) => roofAt(h, (x - h.x) * c - (z - h.z) * s, (x - h.x) * s + (z - h.z) * c) }); }
  const solid = (x, z, hx, hz, h, o = {}) => add({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, w0: x - hx, w1: x + hx, w2: z - hz, w3: z + hz, top: () => h, ...o });
  const roof = (x, z, hx, hz, fn) => add({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, top: fn });
  const hip = (x, z, w, d, y0, h) => roof(x, z, w / 2, d / 2, (px, pz) => { const t = Math.min((w / 2 - Math.abs(px - x)) / (d / 2), 1 - Math.abs(pz - z) / (d / 2)); return t < 0 ? null : y0 + h * Math.pow(Math.min(1, t), 1.35); });
  const T = TERR.h, z0 = TERR.z + TERR.hz - 0.9, z1 = TERR.z - TERR.hz + 0.9, x = TERR.hx - 0.9;
  for (const s of [-1, 1]) { solid(s * 4.85, GATE, 1.65, 1.8, 4.9); solid(s * 20, GATE, 13.2, 0.6, 3.8); solid(s * 33, GATE, 2.4, 2.4, 5); } hip(0, GATE, 16.2, 7.2, 7.75, 2.6); roof(0, GATE, 7.2, 2.6, () => 5.1);
  for (const s of [-1, 1]) { solid(s * 4.15, z0, 1.4, 1.8, T + 4.7, { from: T }); solid(s * (6 + x) / 2, z0, (x - 6) / 2, 0.55, T + 3.2, { from: T }); solid(s * x, TERR.z, 0.55, TERR.hz - 0.9, T + 3.2, { from: T }); for (const b of [z0 - 1.2, z1 + 1.2]) solid(s * (x - 1.2), b, 2.7, 2.7, T + 5, { from: T }); } solid(0, z1, x, 0.55, T + 3.2, { from: T }); hip(0, z0, 14.2, 7.2, T + 7.4, 2.6);
  solid(KEEP.x, KEEP.z, 10.2, 8.7, T + BASE, { from: T }); solid(KEEP.x, KEEP.z + 9.2, 1.7, 0.9, T + 3.4, { from: T }); { let yy = T + BASE; KEEPS.forEach(([w, d, h], i) => { solid(KEEP.x, KEEP.z, w / 2, d / 2, yy + h, { from: yy - 0.3 }); yy += h; const last = i === KEEPS.length - 1; hip(KEEP.x, KEEP.z, w + 3.3, d + 3.3, yy, last ? RIDGE : 1.7); yy += 0.5; }); roof(KEEP.x, KEEP.z, 1.6, 0.42, () => T + keepTop + 0.24); }
  solid(TEMPLE.x + 4, TEMPLE.z + 5, 3.3, 3.3, 14); for (const s of [-1, 1]) solid(TEMPLE.x + s * 2.6, 51, 0.35, 0.35, 5); solid(FAIR.x, FAIR.z, 1.95, 1.95, 2.2); solid(25, -29, 16.8, 0.6, 2.9);
  for (const a of [-1, 1]) for (const b of [-1, 1]) solid(TOWER.x + a * 1.5, TOWER.z + b * 1.5, 0.22, 0.22, TOWER.h); roof(TOWER.x, TOWER.z, 1.8, 1.8, () => TOWER.h + 0.1);
  for (const [cx, cz, hx, hz] of [[-3.5, 47, 0.95, 1.5], [15, 22.6, 1.5, 0.95], [50.2, 31, 0.95, 1.5]]) solid(cx, cz, hx, hz, 1.6);
  return { boxes, near };
}
const inTerr = (x, z) => Math.abs(x) < TERR.hx && Math.abs(z - TERR.z) < TERR.hz, onRamp = (x, z) => Math.abs(x) < RAMP.hw + 0.1 && z < RAMP.z0 && z > RAMP.z1 - 0.2;
// the floor of the place itself: paving, bridges, the way up to the castle and the terrace; null where it is plain ground
function street(x, z, hy = 99) {
  if (inTerr(x, z)) return TERR.h; if (onRamp(x, z)) return TERR.h * Math.min(1, (RAMP.z0 - z) / (RAMP.z0 - RAMP.z1));
  for (const b of BRIDGES) if (Math.abs(x - b.x) < b.hw) { const a = archAt(b, z); if (a != null && hy > a - 1.3) return a; }      // (and below it, for whoever goes under)
  for (const q of PAVED) if (x > q[0] && x < q[2] && z > q[1] && z < q[3]) return UP; return null;
}

export function createCity(Q) {
  const { X, H, U, sound } = Q, { R } = X, p = X.beyond.city(), K = { site: p, live: null, far: 190 }; if (!p) return K;
  const a = p.turn * E, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), obj = R.object(), P = p.city, shape = shapeOf(P), y = p.y; obj.set(null, null, 1);
  const into = (x, z) => { const dx = x - p.x, dz = z - p.z; return [dx * c - dz * s, dx * s + dz * c]; }; K.into = into; K.at = p.at; K.turn = a; K.y = y; K.street = (x, z) => { const [lx, lz] = into(x, z), v = street(lx, lz); return v == null ? null : y + v; };
  K.near = (x, z, m = 0) => Math.hypot(x - p.x, z - p.z) < R0 + m; K.inside = (x = H.x, z = H.z) => K.near(x, z, -4);
  // what is under somebody who stands at height hy
  K.floor = (x, z, hy = H.y) => { if (!K.near(x, z, 8)) return null; const [lx, lz] = into(x, z); let g = street(lx, lz, hy - y); for (const b of shape.near(lx, lz)) { if (lx < b.x0 || lx > b.x1 || lz < b.z0 || lz > b.z1) continue; const t = b.top(lx, lz); if (t != null && (g == null || t > g) && hy - y > t - (H.hop ? 1.2 : 0.85)) g = t; } return g == null ? null : y + g; };
  // the highest thing over a point, for the eye
  K.roof = (x, z) => { if (!K.near(x, z, 8)) return -99; const [lx, lz] = into(x, z); let g = -99; for (const b of shape.near(lx, lz)) if (b.w0 != null && lx > b.w0 && lx < b.w1 && lz > b.w2 && lz < b.w3) { const t = b.top(lx, lz); if (t != null && t > g) g = t; } return g + y; };
  // out of the walls: whoever is lower than the top of what he has run into is put back at its nearest side. Returns whether he was
  K.push = (b, r = 0.3) => {
    if (!K.near(b.x, b.z, 8)) return false; let [lx, lz] = into(b.x, b.z), hit = false; const hy = (b.y ?? y) - y;
    for (let k = 0; k < 2; k++) for (const q of shape.near(lx, lz)) {
      if (q.w0 == null || lx < q.w0 - r || lx > q.w1 + r || lz < q.w2 - r || lz > q.w3 + r) continue; if (q.from != null && hy < q.from - 0.9) continue; const t = q.top(Math.max(q.w0, Math.min(q.w1, lx)), Math.max(q.w2, Math.min(q.w3, lz))); if (t == null || hy > t - (H.hop ? 1.2 : 0.85)) continue;
      const L = lx - q.w0 + r, Rr = q.w1 + r - lx, B = lz - q.w2 + r, F = q.w3 + r - lz, m = Math.min(L, Rr, B, F); if (m === L) lx = q.w0 - r; else if (m === Rr) lx = q.w1 + r; else if (m === B) lz = q.w2 - r; else lz = q.w3 + r; hit = true;
      if (b === H && H.hop && !H.kicked && H.vy < 3 && hy > 0.5 && t - hy < 3.7 && !Q.air.aloft) { H.kicked = true; H.vy = 7.4; H.hopT = 0.05; sound.sfx('leap'); }      // (against a wall in the air he kicks off it, once, and is up on the roof)
    }
    // the terrace is a cliff of stone to whoever is below it
    if (hy < TERR.h - 0.9 && !onRamp(lx, lz)) { const hx = TERR.hx + 1.2 + r, h2 = TERR.hz + 1.2 + r, dz = lz - TERR.z; if (Math.abs(lx) < hx && Math.abs(dz) < h2 && !(Math.abs(lx) < RAMP.hw && lz > TERR.z + TERR.hz - 1)) { if (hx - Math.abs(lx) < h2 - Math.abs(dz)) lx = Math.sign(lx || 1) * hx; else lz = TERR.z + Math.sign(dz || 1) * h2; hit = true; } }
    if (hit) { const q = p.at(lx, lz); b.x = q[0]; b.z = q[1]; } return hit;
  };

  // ---------------------------------------------------------------- putting it up and taking it down
  let bins = null, todo = [], L = null; const make = (b, far) => { const mb = new MB(); mb.ao = 0.32; mb.mats = CITYMATS; mb.push(M.trs(p.x, 0, p.z, a)); for (const f of far ? b.far : b.full) f(mb); const m = mb.finish(); if (!m.count) return null; m.lamps = b.lamps.map(([x, yy, z, ...o]) => { const q = p.at(x, z); return [q[0], yy, q[1], ...o]; }); return R.mesh(m, far ? 0 : 20); };
  const WALKS = [[[-2.6, 84], [-2.4, 27]], [[2.5, 26], [2.7, 83]], [[1.4, 84], [1.2, 21], [0.8, 14], [1.0, 4], [1.5, -24]], [[-1.2, -23], [-1.0, 5], [-0.8, 14], [-1.4, 22], [-1.6, 80]], [[-84, 21.2], [-6, 21.6], [6, 21.0], [84, 21.4]], [[80, 22.3], [6, 22.6], [-80, 22.4]], [[-82, 6.6], [-5, 6.2], [5, 6.8], [82, 6.4]], [[78, 7.3], [-78, 7.5]], [[52, 82], [51.4, 26]], [[-32, 3.4], [-32, -8.5], [-24, -10.5], [-20, -18.2], [-3, -18.2]], [[4, -25], [38, -25.2]], [[10, 47], [44, 47.5]]];
  function raise() {
    bins = pieces(P, y); K.live = bins; const order = (b) => Math.hypot(...[into(H.x, H.z)].map(([x, z]) => Math.hypot(b.x - x, b.z - z))); bins.sort((q, r) => order(q) - order(r)); for (const b of bins) todo.push([b, 1]); for (const b of bins) todo.push([b, 0]);
    L = { p, things: [], blocks: [], fires: [], folk: [], groups: [] }; Q.hamlets.live.set(p.key, L); const kit = Q.hamlets.kit; doors(kit); people(kit); plants(kit);
  }
  K.fall = () => { if (!bins) return; for (const b of bins) { b.mesh?.destroy(); b.plain?.destroy(); } bins = K.live = null; todo = []; if (Q.hamlets.live.get(p.key) === L) Q.hamlets.drop(p.key); L = null; };
  function doors(kit) {
    let n = 0; for (const h of P.houses) { n++; if (h.kind === 'house' && h.v % 3) continue; const f = h.d / 2 + 0.95, [x, z] = p.at(h.x + Math.sin(h.yaw) * f, h.z + Math.cos(h.yaw) * f), num = n, it = { kind: h.kind, x: p.at(h.x, h.z)[0], z: p.at(h.x, h.z)[1], yaw: h.yaw + a, size: [h.w, h.d], tier: 0 };
      if (h.kind === 'shop') kit.thing(L, { x, z, r: 0, use: { label: 'Shop', icon: 'shop', r: 1.9, act: () => { const who = NAMES[num % NAMES.length]; U.say([[who, 'Look as long as you like. The lanterns are lit until the last customer.']], null, [{ label: 'Buy and sell', pri: true, act: () => Q.openShop(who) }, { label: 'Just looking' }]); } } });
      else kit.thing(L, { x, z, r: 0, use: { label: 'Enter', icon: 'house', r: 1.8, act: () => Q.towns.enter(Q.towns.doorway(p, it, num)) } }); }
    { const [x, z] = p.at(0, KEEP.z + 11.2), [kx, kz] = p.at(KEEP.x, KEEP.z); kit.thing(L, { x, z, y: y + TERR.h, r: 0, use: { label: 'The keep', icon: 'hall', r: 2.4, act: () => Q.towns.enter(Q.towns.lordsHall(p, { k: 'keep', x: kx, z: kz, yaw: a, front: 11.4 })) } }); }
    { const [x, z] = p.at(TOWER.x + 2.6, TOWER.z); kit.thing(L, { x, z, r: 0, use: { label: 'Climb', icon: 'hand', r: 1.7, act: () => K.climb(TOWER.x + 0.6, TOWER.z, TOWER.h + 0.1) } }); }
    for (const [lx, lz, tx, tz, h] of LADDERS(P)) { const [x, z] = p.at(lx, lz); kit.thing(L, { x, z, r: 0, use: { label: 'Climb', icon: 'hand', r: 1.5, act: () => K.climb(tx, tz, h) } }); }
  }
  // up a ladder: a moment of dark, and he is at the top
  K.climb = (lx, lz, h) => { const [x, z] = p.at(lx, lz); sound.sfx('step'); Q.fadeOut = 1; H.x = x; H.z = z; H.y = y + h + 0.05; H.vx = H.vz = 0; H.hop = false; X.cam.ty = H.y + 1; };
  const NAMES = ['Sayo', 'Tome', 'Osen', 'Ine', 'Genta', 'Kichi', 'Jinbei', 'Sosuke', 'Fuyu', 'Chiyo', 'Rin', 'Naka', 'Tokuzo', 'Matsuji', 'Heiji', 'Yasuke'];
  const SAID = ['The lanterns are lit at dusk and nobody has ever had to ask whose turn it is.', 'If you can climb, go up. The roofs are half of this city.', 'There is a fair tonight, by the drum. There is a fair every night. We like fairs.', 'Mind the canal. The boats do not stop for anybody.', 'Kagari means a watch fire. We kept one, in the bad years. We never put it out.', 'They say you can see the sea from the top of the keep. They say it is worth the scolding.', 'The bamboo past the west wall is no place to walk alone after dark.', 'Eat at the one with the longest queue. That is the whole secret of this street.'];
  function people(kit) {
    const few = [9, 13, 22, 30][X.level ? Math.min(3, X.level()) : 2]; let n = 0;
    for (let k = 0; n < few; k++) { const W = WALKS[k % WALKS.length], from = ((k * 0.618) % 1), pts = W.map(([x, z]) => p.at(x + (k % 3 - 1) * 0.45, z + (k % 2) * 0.4)), i = Math.min(pts.length - 2, Math.floor(from * (pts.length - 1))), u = from * (pts.length - 1) - i; n++;
      const v = kit.folk(L, p, pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u, [0, 1, 5, 2, 4, 0, 3, 5, 1, 2][k % 10], { name: NAMES[k % NAMES.length], act: (q) => Q.talk.person({ id: `town:${p.key}:${q.name}${k}`, name: q.name, what: 'someone who lives and works in Kagari, the city of lanterns', facts: `True things, which must not be contradicted: ${q.name} lives in Kagari (the name means a watch fire), a great castle city of lantern-lit streets, a canal with a red bridge, a temple tower, a nightly fair with a drum, and a white keep of five floors on a stone terrace.`, hints: ['Where should I eat?', 'What is there to see?', 'Who lives in the castle?'] }, () => U.say([[q.name, SAID[(k + (X.S.day | 0)) % SAID.length]]])) });
      v.route = pts; v.leg = i + 1; v.dir = k % 2 ? 1 : 1; v.pace = 0.85 + (k % 5) * 0.09; }
    for (const q of [-1, 1]) { const [x, z] = p.at(q * 2.5, GATE + 2.6); kit.folk(L, p, x, z, 6, { name: NAMES[6 + q], yaw: a, act: (v) => U.say([[v.name, 'Kagari. Mind the carts, keep off the roofs.'], [v.name, 'That is what I am told to say. Everybody goes on the roofs.']]) }); }
    if (few > 9) for (const q of [-1, 1]) { const [x, z] = p.at(q * 2.3, TERR.z + TERR.hz + 1.6), v = kit.folk(L, p, x, z, 6, { name: NAMES[9 + q], yaw: a, act: (v) => U.say([[v.name, 'His lordship sees anyone who can manage the stairs.']]) }); v.thing.y = y + TERR.h; }
    for (let k = 0; k < Math.min(8, few >> 2); k++) { const g = k / Math.min(8, few >> 2) * 6.2832, [x, z] = p.at(FAIR.x + Math.cos(g) * 5.2, FAIR.z + Math.sin(g) * 5.2), v = kit.folk(L, p, x, z, [0, 5, 4, 0, 1, 5, 2, 3][k], { name: NAMES[(k + 3) % NAMES.length] }); v.ring = { x: p.at(FAIR.x, FAIR.z)[0], z: p.at(FAIR.x, FAIR.z)[1], r: 5.2, g: Math.atan2(z - p.at(FAIR.x, FAIR.z)[1], x - p.at(FAIR.x, FAIR.z)[0]) }; }
  }
  function plants(kit) {
    const q = rnd(p.seed ^ 77), list = [], tree = (lx, lz, kind, s0 = 0.85, r = 0.45) => { const [x, z] = p.at(lx, lz); if (r) kit.block(L, x, z, r); list.push({ kind, x, y: y + UP - 0.1, z, s: s0 + q() * 0.25, yaw: q() * 6.28, t: q() }); };
    for (const s0 of [-1, 1]) for (let x = 13; x < 86; x += 12.5) { tree(s0 * x, CANAL.z + 6.4, x % 25 < 12.5 ? 'cherry' : 'willow', 0.72); tree(s0 * (x + 6), CANAL.z - 6.4, x % 25 < 12.5 ? 'willow' : 'cherry', 0.72); }
    for (const [x, z, k] of [[20, 56, 'pine'], [42, 74, 'pine'], [20, 74, 'cherry'], [41, 54, 'maple'], [24, 79, 'maple'], [12, -33, 'pine'], [22, -35, 'cherry'], [33, -34, 'pine'], [-14, -34, 'pine'], [-28, -36, 'cherry'], [-40, -38, 'pine'], [40, -44, 'maple'], [-38, -58, 'pine'], [38, -66, 'pine'], [-20, 78, 'maple'], [-20, 42, 'cherry']]) tree(x, z, k, 0.9);
    { const t = TERR.h; for (const [x, z, k] of [[-20, -50, 'pine'], [20, -50, 'pine'], [-19, -62, 'cherry'], [19, -74, 'cherry'], [-17, -75, 'pine']]) { tree(x, z, k, 0.75); list[list.length - 1].y = y + t - 0.05; } }
    // the bamboo beyond the west houses, with a clearing in it
    for (let i = 0; i < 620; i++) { const x = GROVE.x + (q() * 2 - 1) * GROVE.rx, z = GROVE.z + (q() * 2 - 1) * GROVE.rz, dx = (x - GROVE.x) / 10.5, dz = (z - GROVE.z) / 8.5, path = z > 58 && z < 63.4 && x > GROVE.x; if (dx * dx + dz * dz < 1 || path) continue; tree(x, z, 'bamboo', 0.85, i % 3 ? 0 : 0.22); list[list.length - 1].s *= 0.9 + q() * 0.45; }
    X.flora.group(p.key, p.x, p.z, R0, list); L.groups.push(p.key);
  }

  // ---------------------------------------------------------------- each moment
  K.step = () => {
    if (!H.hop) H.kicked = false; const d = Math.hypot(H.x - p.x, H.z - p.z); if (!bins) { if (d < K.far && !Q.room && Q.hamlets) raise(); return; } if (d > K.far + 60) return K.fall();
    if (L && Q.hamlets.live.get(p.key) !== L) { for (const b of bins) { b.mesh?.destroy(); b.plain?.destroy(); } bins = K.live = null; todo = []; L = null; return; }
    const t0 = performance.now(); while (todo.length && performance.now() - t0 < 5) { const [b, far] = todo.shift(); if (far) b.plain = make(b, true); else b.mesh = make(b, false); }
  };
  K.ready = () => !!bins && !todo.length;
  K.draw = (opaque) => {
    if (!bins || Q.room) return; const e = X.cam, [cx, cz] = into(e.tx, e.tz), lvl = X.level ? X.level() : 2, reach = [34, 44, 62, 84][Math.min(3, lvl)];
    for (const b of bins) { const d = Math.hypot(Math.max(0, Math.abs(b.x - cx) - 20), Math.max(0, Math.abs(b.z - cz) - 20)), m = d < reach ? b.mesh || b.plain : b.plain || b.mesh; if (m) opaque.push({ mesh: m, obj, count: m.count, still: true, noShadow: d > 50 }); }
  };
  K.stats = () => ({ pieces: bins?.length, full: bins?.reduce((a, b) => a + (b.mesh?.count || 0), 0), plain: bins?.reduce((a, b) => a + (b.plain?.count || 0), 0), things: L?.things.length });
  return K;
}
// ladders up to the roofs of the two rows along the great street: [foot x, z, top x, z, height], in the city's frame
export function LADDERS(P) {
  const out = []; for (const row of ['west', 'east']) { const H = P.houses.filter((h) => h.row === row); for (const h of [H[0], H[Math.floor(H.length / 2)]]) { if (!h) continue; const s = Math.sign(h.x), t = h.h1 + h.h2 + h.h3 + 0.15 + h.rise * 0.45; out.push([h.x + s * (h.d / 2 + 0.9), h.z, h.x + s * 2.6, h.z, t]); } } return out;
}
