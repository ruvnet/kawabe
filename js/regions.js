// The kinds of country the far land is made of, and where each of them lies (docs/adr/0061). Like the rest of the far country it is all worked out from the world's
// seed and the place asked about, so nothing is kept. Kawabe stands in green country. One great patch of each other kind lies round it, each in its own direction,
// so that there is always somewhere different within a few minutes' walk; further out they come in no order.
//   north snow   east the sea   south dunes   west old forest   north-east stone pillars   south-east blossom hills   south-west pampas moor   north-west the burnt land
export const KINDS_OF_LAND = ['green', 'coast', 'snow', 'dunes', 'forest', 'moor', 'karst', 'blossom', 'ember'];
export const GREEN = 0, COAST = 1, SNOW = 2, DUNES = 3, FOREST = 4, MOOR = 5, KARST = 6, BLOSSOM = 7, EMBER = 8;
export const NR = KINDS_OF_LAND.length;
export const SAID = [
  ['The green country', 'woods, rivers and villages'],
  ['The sea coast', 'sand, black pines, and water with no far side'],
  ['The snow country', 'white all year, and very quiet'],
  ['The dunes', 'sand that walks a little every night'],
  ['The old forest', 'trees that were old before the first house'],
  ['The pampas moor', 'silver grass to the shoulder, and open sky'],
  ['The stone forest', 'pillars of rock with pines on their heads'],
  ['The blossom hills', 'wisteria, plum, and no hurry at all'],
  ['The burnt land', 'black stone, red earth, warm underfoot'],
];
const SIZE = 440, BAND = 185, HOME = [60, 60];
const RING = { '0,0': GREEN, '0,-1': SNOW, '1,0': COAST, '2,0': COAST, '0,1': DUNES, '-1,0': FOREST, '1,-1': KARST, '1,1': BLOSSOM, '-1,1': MOOR, '-1,-1': EMBER };
const FARTHER = [GREEN, GREEN, GREEN, COAST, COAST, SNOW, SNOW, DUNES, FOREST, FOREST, MOOR, MOOR, KARST, BLOSSOM, BLOSSOM, EMBER];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function createRegions(seed, noise, hash, beyondBy) {
  const S = seed | 0, cells = new Map(), near = new Float64Array(9), who = new Int8Array(9);
  function cell(i, j) {
    const key = i * 65536 + j; let c = cells.get(key); if (c) return c;
    const set = RING[`${i},${j}`], jit = set === undefined ? 0.24 : 0.07;
    c = { x: HOME[0] + (i + (hash(i, j, S + 401) - 0.5) * 2 * jit) * SIZE, z: HOME[1] + (j + (hash(i, j, S + 403) - 0.5) * 2 * jit) * SIZE, t: set !== undefined ? set : FARTHER[Math.floor(hash(i, j, S + 405) * FARTHER.length)] };
    cells.set(key, c); if (cells.size > 3000) cells.clear(); return c;
  }
  // how much of each kind of country there is at a point, written into `out` (the nine add up to one). Borders wander, and one kind gives way to the next over some paces
  let lx = NaN, lz = NaN; const last = new Float32Array(NR);
  function at(x, z, out) {
    if (x !== lx || z !== lz) {
      lx = x; lz = z; last.fill(0);
      const px = x + (noise(x / 150 + 9, z / 150, 407) - 0.5) * 190 + (noise(x / 41, z / 41 + 3, 408) - 0.5) * 34, pz = z + (noise(x / 150, z / 150 + 21, 409) - 0.5) * 190 + (noise(x / 41 + 7, z / 41, 410) - 0.5) * 34;
      const ci = Math.round((px - HOME[0]) / SIZE), cj = Math.round((pz - HOME[1]) / SIZE); let n = 0, least = 1e9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const c = cell(ci + i, cj + j), d = Math.hypot(c.x - px, c.z - pz); near[n] = d; who[n] = c.t; n++; if (d < least) least = d; }
      let sum = 0; for (let k = 0; k < 9; k++) { const s = 1 - (near[k] - least) / BAND; if (s > 0) { const q = s * s; last[who[k]] += q; sum += q; } }
      // close about the valley the land stays green
      const f = ss(60, 210, beyondBy(x, z)); let other = 0; for (let k = 1; k < NR; k++) { last[k] = last[k] / sum * f; other += last[k]; } last[0] = 1 - other;
    }
    for (let k = 0; k < NR; k++) out[k] = last[k];
    return out;
  }
  const own = new Float32Array(NR);
  const main = (x, z) => { at(x, z, own); let b = 0; for (let k = 1; k < NR; k++) if (own[k] > own[b]) b = k; return b; };

  // ---------------------------------------------------------------- the lie of each land. h is the land as the green country would have it
  function shape(x, z, h, w) {
    if (w[SNOW] > 0) h += w[SNOW] * (2.1 * noise(x / 52, z / 52, 431) - 0.6 + 0.4 * (noise(x / 12, z / 12, 433) - 0.5));
    if (w[FOREST] > 0) h += w[FOREST] * (2.0 * (noise(x / 29, z / 29, 435) - 0.5) + 0.7);
    if (w[MOOR] > 0) h = lerp(h, 1.5 + 1.7 * noise(x / 140, z / 140, 437) + 0.2 * (noise(x / 17, z / 17, 438) - 0.5), w[MOOR] * 0.94);
    if (w[BLOSSOM] > 0) h = lerp(h, 1.2 + 6.8 * ss(0.34, 0.82, noise(x / 94, z / 94, 439)) + 0.8 * noise(x / 31, z / 31, 440), w[BLOSSOM] * 0.86);
    if (w[KARST] > 0) h = lerp(h, 1.5 + 1.6 * noise(x / 66, z / 66, 441), w[KARST] * 0.8);
    if (w[EMBER] > 0) { const r = 1 - Math.abs(2 * noise(x / 47, z / 47, 443) - 1), q = 1 - Math.abs(2 * noise(x / 19, z / 19, 444) - 1); h += w[EMBER] * (r * r * 3.8 + q * q * 0.9 - 1.3); }
    if (w[DUNES] > 0) {      // long crests across the wind: up gently, down steeply; here and there a pool with green round it
      const u = (x * 0.82 + z * 0.57 + noise(x / 74, z / 74, 445) * 52) / 54, d = u - Math.floor(u), p = d < 0.72 ? ss(0, 0.72, d) : 1 - ss(0.72, 1, d);
      let t = 0.55 + p * (2.2 + 6.4 * noise(x / 128, z / 128, 447)) + 0.22 * (noise(x / 9, z / 9, 449) - 0.5); const oasis = ss(0.735, 0.80, noise(x / 130 + 3, z / 130, 451)); t = lerp(t, -1.3, oasis);
      h = lerp(h, t, w[DUNES]);
    }
    if (w[COAST] > 0) {      // the land comes down to a beach, and the beach goes under; islands, and stacks of rock standing in the surf
      const s = ss(0.06, 0.92, w[COAST]), beach = -0.05 + 0.85 * ss(0.42, 0.8, noise(x / 37, z / 37, 453)), isle = ss(0.70, 0.80, noise(x / 112 + 5, z / 112, 455)) * 3.0, sea = -2.1 + 0.6 * (noise(x / 19, z / 19, 457) - 0.5) + isle;
      h = s < 0.55 ? lerp(h, beach, ss(0, 0.55, s)) : lerp(beach, sea, ss(0.55, 0.84, s));
      const st = noise(x / 23 + 11, z / 23, 459); if (s > 0.8 && st > 0.80) h = Math.max(h, (st - 0.80) / 0.2 * 11 - 1.2);
    }
    return h;
  }
  // how much of the mountain country there may be here
  const flat = (w) => 1 - Math.min(1, w[COAST] + w[DUNES] + w[MOOR] + w[KARST] * 0.8 + w[BLOSSOM] * 0.6 + w[FOREST] * 0.3);

  // the colour of the ground: c is what the green country would show, and is changed where it is
  const mix = (c, r, g, b, t) => { c[0] += (r - c[0]) * t; c[1] += (g - c[1]) * t; c[2] += (b - c[2]) * t; };
  function tint(x, z, y, c, w, n1, n2) {
    if (w[COAST] > 0.004) { const grassy = ss(1.15, 2.1, y + (n1 - 0.5) * 1.3); mix(c, lerp(lerp(0.80, 0.90, n2), 0.40, grassy), lerp(lerp(0.71, 0.82, n2), 0.50, grassy), lerp(lerp(0.50, 0.62, n2), 0.27, grassy), w[COAST]); }
    if (w[SNOW] > 0.004) { const blue = ss(0.4, 0.75, noise(x / 11, z / 11, 475)); mix(c, lerp(0.66, 0.80, n1) - blue * 0.05, lerp(0.72, 0.84, n1) - blue * 0.02, lerp(0.83, 0.90, n1), w[SNOW]); }
    if (w[DUNES] > 0.004) { const rip = 1 + 0.10 * Math.sin((x * 0.82 + z * 0.57) * 2.3 + noise(x / 4.5, z / 4.5, 461) * 8), green = 1 - ss(0.55, 1.0, y); mix(c, lerp(lerp(0.86, 0.94, n1) * rip, 0.36, green), lerp(lerp(0.62, 0.72, n1) * rip, 0.46, green), lerp(lerp(0.32, 0.42, n1) * rip, 0.21, green), w[DUNES]); }
    if (w[FOREST] > 0.004) { const litter = ss(0.56, 0.72, noise(x / 8.5, z / 8.5, 463)); mix(c, lerp(lerp(0.13, 0.27, n1), 0.33, litter), lerp(lerp(0.23, 0.37, n1), 0.23, litter), lerp(lerp(0.11, 0.14, n1), 0.12, litter), w[FOREST] * 0.95); }
    if (w[MOOR] > 0.004) { const g = ss(0.34, 0.86, noise(x / 41 + n2 * 0.5, z / 41, 465)); mix(c, lerp(0.63, 0.47, g) + (n2 - 0.5) * 0.08, lerp(0.56, 0.50, g) + (n2 - 0.5) * 0.06, lerp(0.30, 0.24, g), w[MOOR]); }
    if (w[KARST] > 0.004) mix(c, lerp(0.27, 0.42, n1), lerp(0.37, 0.48, n1), lerp(0.22, 0.29, n1), w[KARST] * 0.9);
    if (w[BLOSSOM] > 0.004) { mix(c, lerp(0.35, 0.50, n1), lerp(0.52, 0.62, n1), lerp(0.23, 0.29, n1), w[BLOSSOM] * 0.85); const petals = ss(0.62, 0.78, noise(x * 1.15, z * 1.15, 467)) * ss(0.42, 0.62, noise(x / 13, z / 13, 468)); mix(c, 0.95, 0.68, 0.76, w[BLOSSOM] * petals * 0.75); }
    if (w[EMBER] > 0.004) { const red = ss(0.6, 0.84, noise(x / 33, z / 33, 469)), ash = ss(0.52, 0.72, noise(x / 13, z / 13, 477)), crack = (1 - ss(0.012, 0.034, Math.abs(noise(x / 7.5, z / 7.5, 471) - 0.5))) * ss(0.5, 0.68, noise(x / 41, z / 41, 473)); mix(c, lerp(lerp(0.13, 0.28, n1), 0.34, red), lerp(lerp(0.11, 0.25, n1), 0.18, red), lerp(lerp(0.11, 0.245, n1), 0.13, red), w[EMBER]); mix(c, 0.44, 0.42, 0.40, w[EMBER] * ash * 0.75); mix(c, 1.0, 0.40, 0.05, w[EMBER] * crack); }
    return c;
  }
  return { at, main, shape, flat, tint };
}
