// The streaming of the country beyond the valley (js/beyond.js). Nothing of it is kept: it is made as the wayfarer comes to it and thrown away behind them.
//   squares   of sixty paces: ground at two paces a corner near, six far; its water; its rocks; its trees (whole ones near, plain shapes far off)
//   window    the maps the close ground is drawn from (heights, kinds, colours, grass) cover 180 paces and move with the wayfarer (docs/adr/0059)
// All of it is made a few milliseconds at a time, the nearest first.
import { MB, WATER_Y, N, GROUND, riverDist, terrainColor, groundKind, heightAt } from './geo.js';
import { EDGE_LO, EDGE_HI, beyondBy, hash } from './beyond.js';
import { NR, COAST, SNOW, DUNES, FOREST, MOOR, KARST, BLOSSOM, EMBER } from './regions.js';

const CH = 60, NC = Math.round((EDGE_HI - EDGE_LO) / CH);      // squares are numbered from the corner of the valley's own square, and the first NC each way lie inside it
const W = 241, STEP = 0.75, SPAN = 180, MAP = 480, HOME = [-30, -30];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const fract = (v) => v - Math.floor(v);
const inGrid = (x, z, m) => x > -m && x < N + m && z > -m && z < N + m;
const FARCOL = { oak: [0.30, 0.42, 0.18], zelkova: [0.36, 0.48, 0.22], aspen: [0.42, 0.54, 0.26], cherry: [0.86, 0.62, 0.68], maple: [0.55, 0.30, 0.16], willow: [0.36, 0.48, 0.22], ginkgo: [0.56, 0.58, 0.20], birch: [0.40, 0.52, 0.24], pine: [0.17, 0.29, 0.19], cedar: [0.13, 0.25, 0.18], bamboo: [0.42, 0.52, 0.22], spruce: [0.14, 0.24, 0.19], dwarfpine: [0.18, 0.27, 0.18], palm: [0.28, 0.42, 0.18], snowpine: [0.62, 0.72, 0.76], camphor: [0.17, 0.30, 0.14], charred: [0.09, 0.08, 0.08], plum: [0.82, 0.62, 0.68], wisteria: [0.54, 0.42, 0.70], pillar: [0.38, 0.39, 0.36], basalt: [0.12, 0.11, 0.11], susuki: [0.74, 0.66, 0.46], drift: [0.90, 0.93, 0.98], log: [0.28, 0.22, 0.14], driftwood: [0.55, 0.50, 0.42], snag: [0.24, 0.21, 0.18] };
// how near the middle of each a person may come
const TRUNK = { oak: 0.42, zelkova: 0.42, aspen: 0.26, dwarfpine: 0.25, willow: 0.48, cedar: 0.48, ginkgo: 0.48, camphor: 1.05, palm: 0.28, snowpine: 0.4, charred: 0.3, plum: 0.3, wisteria: 0.3, snag: 0.25 };
const UP = [0, 1, 0];

export function createRoam({ R, beyond, flora, low, homeBlocked, homeGrass, setChunks, obj }) {
  const chunks = new Map(), queue = [];
  const T = { beyond, flora, window: HOME.slice(), job: null, away: false, at: [60, 60], sinceScan: 1e9, built: 0, ms: 0, onBlock: null, onFree: null };
  const colorAt = (x, z, y, ny) => { const w = beyond.weight(x, z); if (w >= 1) return beyond.color(x, z, y, ny); if (w <= 0) return terrainColor(x, z, y, ny); const a = terrainColor(x, z, y, ny), b = beyond.color(x, z, y, ny); return [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)]; };
  const kindAt = (x, z, y, ny) => { const w = beyond.weight(x, z); if (w >= 1) return beyond.kind(x, z, y, ny); if (w <= 0) return groundKind(x, z, y, ny); const a = groundKind(x, z, y, ny), b = beyond.kind(x, z, y, ny); return [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w), lerp(a[3], b[3], w)]; };

  // ---------------------------------------------------------------- what grows in one square (the same every time, near or far)
  function trees(a, b) {
    const x0 = EDGE_LO + a * CH, z0 = EDGE_LO + b * CH, rand = rng((hash(a, b, beyond.seed + 211) * 4294967295) >>> 0), list = [], G = 11, cell = CH / G, P = new Float32Array(NR);
    const level = (x, z, d) => Math.abs(heightAt(x + 1, z) - heightAt(x - 1, z)) < d && Math.abs(heightAt(x, z + 1) - heightAt(x, z - 1)) < d;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const x = x0 + (i + 0.12 + 0.76 * rand()) * cell, z = z0 + (j + 0.12 + 0.76 * rand()) * cell, u = rand(), pick = rand(), size = rand(), yaw = rand() * 6.2832, tint = rand(), other = rand();
      if (inGrid(x, z, 62)) continue;                                   // the valley plants its own
      // which country this one stands in: near a border, now one and now the other
      beyond.parts(x, z, P); let land = 0; for (let k = 0, q = fract(other * 7.31 + tint * 3.7); k < NR; k++) { q -= P[k]; if (q < 0) { land = k; break; } }
      const f = beyond.woodland(x, z); if (u > 0.035 + f * 0.82 + P[BLOSSOM] * 0.12 + P[KARST] * 0.05 + P[EMBER] * 0.17) continue;
      const y = heightAt(x, z); if (y < WATER_Y + 0.24 || y > 37 || riverDist(x, z) < 6) continue;
      if (beyond.path(x, z) < 2.8 || beyond.fields(x, z) > 0.3) continue;
      if (beyond.clear(x, z) || beyond.sulfur(x, z) > 0.3 || beyond.marsh(x, z) > 0.5 || beyond.flowers(x, z) * (1 - f) > 0.5) continue;
      if (Math.abs(heightAt(x + 1, z) - heightAt(x - 1, z)) > 1.9 || Math.abs(heightAt(x, z + 1) - heightAt(x, z - 1)) > 1.9) continue;
      const m = beyond.mount(x, z), wood = beyond.wood(x, z);
      let kind = y > 24 ? 'dwarfpine' : m > 0.6 && y > 10 ? (pick < 0.62 ? 'spruce' : 'cedar') : y < 0.75 ? (pick < 0.55 ? 'willow' : wood)
        : f < 0.2 ? ['cherry', 'maple', 'pine', 'ginkgo', 'birch', 'cherry'][Math.floor(pick * 6)] : other < 0.1 ? ['cherry', 'maple', 'pine', 'birch'][Math.floor(pick * 4)] : wood;
      if (land === SNOW) kind = y > 24 ? (pick < 0.6 ? 'snowpine' : 'dwarfpine') : pick < 0.74 ? 'snowpine' : pick < 0.9 ? 'spruce' : 'snag';
      else if (land === COAST) kind = y < 1.5 ? (pick < 0.45 ? 'palm' : pick < 0.75 ? 'dwarfpine' : null) : pick < 0.5 ? 'pine' : pick < 0.72 ? 'palm' : 'dwarfpine';
      else if (land === DUNES) kind = y < 1.3 ? (pick < 0.85 ? 'palm' : 'willow') : pick < 0.25 ? 'snag' : null;
      else if (land === FOREST) kind = y > 24 ? 'dwarfpine' : pick < 0.2 ? 'camphor' : pick < 0.62 ? 'cedar' : pick < 0.72 ? 'ginkgo' : pick < 0.8 ? 'snag' : 'maple';
      else if (land === MOOR) kind = pick < 0.3 ? 'pine' : pick < 0.42 ? 'snag' : null;
      else if (land === KARST) kind = y > 24 ? 'dwarfpine' : pick < 0.4 ? 'pine' : pick < 0.6 ? 'bamboo' : pick < 0.8 ? 'dwarfpine' : 'maple';
      else if (land === BLOSSOM) kind = pick < 0.36 ? 'cherry' : pick < 0.66 ? 'plum' : pick < 0.84 ? 'wisteria' : pick < 0.93 ? 'maple' : 'willow';
      else if (land === EMBER) kind = y > 30 ? null : pick < 0.72 ? 'charred' : pick < 0.86 ? 'snag' : 'dwarfpine';
      { const q = fract(tint * 13.7 + size * 5.1); if (kind === 'birch' && q < 0.55) kind = 'aspen'; else if (kind === 'maple' && land !== BLOSSOM && q < 0.5) kind = 'oak'; else if (kind === 'ginkgo' && q < 0.6) kind = 'zelkova'; else if (kind === 'cherry' && land === 0 && f > 0.2 && q < 0.35) kind = 'zelkova'; }      // the broad trees of an ordinary wood stand among the others
      if (land !== SNOW && (kind === 'spruce' || kind === 'cedar') && beyond.snowy(x, z, y) > 0.5) kind = 'snowpine';
      if (!kind || (kind === 'camphor' && ((i + j) % 2 || !level(x, z, 1.1) || beyond.path(x, z) < 5.5))) continue;      // (a giant wants room)
      const s = kind === 'dwarfpine' ? 0.7 + size * 0.7 : kind === 'camphor' ? 0.85 + size * 0.55 : 0.72 + size * 0.56;
      if (kind === 'bamboo') { for (let k = 0; k < 4; k++) { const ax = x + Math.cos(k * 2.3 + yaw) * (0.5 + k * 0.35), az = z + Math.sin(k * 2.3 + yaw) * (0.5 + k * 0.35); list.push({ kind, x: ax, y: heightAt(ax, az) - 0.05, z: az, s: s * (0.85 + k * 0.08), yaw: yaw + k, t: (tint + k * 0.23) % 1, r: k ? 0 : 0.5 }); } continue; }
      list.push({ kind, x, y: y - 0.08, z, s, yaw, t: tint, r: (TRUNK[kind] || 0.34) * (kind === 'camphor' ? s : 1) });
    }
    // the larger things that stand or lie about: rock pillars, black columns, drifts, fallen trunks
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = x0 + (i + 0.15 + 0.7 * rand()) * CH / 4, z = z0 + (j + 0.15 + 0.7 * rand()) * CH / 4, u = rand(), size = rand(), yaw = rand() * 6.2832, tint = rand();
      if (inGrid(x, z, 62)) continue;
      beyond.parts(x, z, P); const y = heightAt(x, z); if (y > 36) continue;
      let kind = null, s = 0.75 + size * 0.6, r = 0, sink = 0.15;
      if (u < P[KARST] * 0.8) { kind = 'pillar'; s = 0.6 + size * size * 1.25; r = 1.25 * s; sink = 0.5; }
      else if (u < P[KARST] * 0.8 + P[EMBER] * 0.4 + (y < 1.3 ? P[COAST] * 0.25 : 0)) { kind = 'basalt'; s = 0.8 + size * 1.0; r = 0.85 * s; }
      else if (u < P[SNOW] * 0.55) { kind = 'drift'; s = 0.8 + size * 1.1; sink = 0.1; }
      else if (u < P[FOREST] * 0.45) { kind = 'log'; r = 0.45; sink = 0.08; }
      else if (y < 1.4 && u < P[COAST] * 0.6) { kind = 'driftwood'; sink = 0.05; }
      if (!kind || (y < WATER_Y - 0.1 && kind !== 'pillar' && kind !== 'basalt') || y < WATER_Y - 0.9) continue;
      if (beyond.path(x, z) < 2.6 + r || beyond.clear(x, z, r + 0.5) || riverDist(x, z) < 6 + r || !level(x, z, kind === 'pillar' ? 3 : 1.4)) continue;
      list.push({ kind, x, y: y - sink, z, s, yaw, t: tint, r });
    }
    return list;
  }
  // flowers, reeds and lotus: small things, only planted close by
  function blooms(a, b) {
    const x0 = EDGE_LO + a * CH, z0 = EDGE_LO + b * CH, rand = rng((hash(a, b, beyond.seed + 229) * 4294967295) >>> 0), list = [], P = new Float32Array(NR);
    // what each kind of country has underfoot: clumps, a patch keeping to one thing
    const more = rng((hash(a, b, beyond.seed + 233) * 4294967295) >>> 0);
    for (let c = 0; c < 46; c++) {
      const cx = x0 + more() * CH, cz = z0 + more() * CH, u = more(), v = more(), tone = more(), many = more();
      if (inGrid(cx, cz, 62)) continue;
      beyond.parts(cx, cz, P); let land = 0; for (let k = 0, q = v; k < NR; k++) { q -= P[k]; if (q < 0) { land = k; break; } }
      let kind = null, n = 1, spread = 0, s0 = 1;
      if (land === MOOR) { if (u < 0.95) { kind = 'susuki'; n = 7 + many * 9 | 0; spread = 4.5; } }
      else if (land === DUNES) { if (u < 0.45) { kind = 'dunegrass'; n = 4 + many * 6 | 0; spread = 3; } }
      else if (land === COAST) { if (u < 0.5) { kind = 'dunegrass'; n = 4 + many * 7 | 0; spread = 3.2; } else if (u < 0.58) { kind = 'hydrangea'; n = 3; spread = 2; } }
      else if (land === SNOW) { if (u < 0.28) { kind = 'drift'; n = 1 + many * 3 | 0; spread = 2.4; s0 = 0.55; } else if (u < 0.36) { kind = 'dunegrass'; n = 4; spread = 1.6; } }
      else if (land === FOREST) { if (u < 0.34) { kind = 'fern'; n = 5 + many * 8 | 0; spread = 2.8; s0 = 1.35; } else if (u < 0.52) { kind = 'mushroom'; n = 2 + many * 3 | 0; spread = 1.6; } else if (u < 0.6) { kind = 'hydrangea'; n = 3 + many * 3 | 0; spread = 2.4; } }
      else if (land === KARST) { if (u < 0.3) { kind = 'fern'; n = 4 + many * 5 | 0; spread = 2.4; } else if (u < 0.42) { kind = 'iris'; n = 5; spread = 1.8; } }
      else if (land === BLOSSOM) { if (u < 0.22) { kind = 'hydrangea'; n = 3 + many * 4 | 0; spread = 2.6; } else if (u < 0.44) { kind = 'iris'; n = 7 + many * 8 | 0; spread = 2.6; } else if (u < 0.62) { kind = 'daisy'; n = 6 + many * 6 | 0; spread = 2.4; } }
      else if (land === EMBER) { if (u < 0.14) { kind = 'spiderlily'; n = 5 + many * 8 | 0; spread = 2.2; } else if (u < 0.3) { kind = 'basalt'; n = 1; s0 = 0.3; } }
      else if (u < 0.07) { kind = 'hydrangea'; n = 3; spread = 2; } else if (u < 0.12) { kind = 'iris'; n = 5; spread = 1.8; } else if (u < 0.2) { kind = 'susuki'; n = 3; spread = 2.2; }
      for (let i = 0; kind && i < n; i++) {
        const q = more() * 6.2832, r = Math.sqrt(more()) * spread, x = cx + Math.cos(q) * r, z = cz + Math.sin(q) * r, size = more(), yaw = more() * 6.2832, y = heightAt(x, z);
        if (y < WATER_Y + 0.14 || y > 34 || beyond.path(x, z) < 2.2 || beyond.clear(x, z, 0) || riverDist(x, z) < 6) continue;
        list.push({ kind, x, y: y - 0.03, z, s: s0 * (0.75 + size * 0.55), yaw, t: (tone + i * 0.0004) % 1 });
      }
    }
    for (let i = 0; i < 620; i++) {
      const x = x0 + rand() * CH, z = z0 + rand() * CH, u = rand(), size = rand(), yaw = rand() * 6.2832, tint = rand();
      if (inGrid(x, z, 62)) continue;
      const fl = beyond.flowers(x, z), fen = beyond.marsh(x, z); if (fl < 0.3 && fen < 0.3) continue;
      const y = heightAt(x, z);
      if (fen >= 0.3) { if (u > fen * 0.6) continue; const kind = y < WATER_Y - 0.08 ? (tint < 0.4 ? 'lotus' : null) : y < WATER_Y + 0.35 ? 'cattail' : 'fern'; if (kind) list.push({ kind, x, y: kind === 'lotus' ? WATER_Y + 0.01 : y - 0.04, z, s: 0.75 + size * 0.6, yaw, t: tint }); continue; }
      if (u > fl * 0.85 || y < WATER_Y + 0.2 || beyond.path(x, z) < 2.4 || beyond.clear(x, z, 0)) continue;
      const k = beyond.bloom(x, z), kind = ['daisy', 'spiderlily', 'lupine'][k];      /* (the other countries keep their own: beyond.flowers is nothing there) */ list.push({ kind, x, y: y - 0.02, z, s: (k === 0 ? 0.9 : 1.0) + size * 0.5, yaw, t: k === 0 ? 0.05 + tint * 0.02 : tint });
    }
    // under deep water: reefs in the sea, forests of kelp where it is deepest, meadows of eelgrass on the sand between; in lakes and tarns grass alone
    { const Q = rng((beyond.seed ^ Math.imul(a + 977, 7919) ^ Math.imul(b + 313, 104729)) >>> 0), P = new Float32Array(NR), REEF = ['staghorn', 'tablecoral', 'heapcoral', 'braincoral', 'tubecoral', 'fancoral', 'heapcoral', 'staghorn'], step = 3.0, n = Math.floor(CH / step); let many = 0;
      for (let j = 0; j < n && many < 420; j++) for (let i = 0; i < n; i++) {
        const x = x0 + (i + Q()) * step, z = z0 + (j + Q()) * step, u = Q(), w = Q(), t = Q(), yaw = Q() * 6.2832; if (inGrid(x, z, 62)) continue; const y = heightAt(x, z), deep = WATER_Y - y; if (deep < 1.5) continue;
        beyond.parts(x, z, P); const sea = P[COAST] > 0.35, reef = sea ? ss(0.50, 0.66, beyond.noise(x / 24 + 3, z / 24 + 8, 641)) : 0, wood = ss(0.56, 0.68, beyond.noise(x / 31 + 40, z / 31, 643)) * ss(3.0, 4.6, deep), grass = ss(0.44, 0.62, beyond.noise(x / 17, z / 17 + 60, 645));
        if (u < reef * 0.95) { const big = 0.75 + w * w * 1.5; list.push({ kind: REEF[Math.floor(beyond.noise(x / 7, z / 7, 647) * 5.99 + t * 2) % 8], x, y: y - 0.05, z, s: big, yaw, t }); many++; for (let k = 0; k < 2; k++) { const q = Q() * 6.2832, r = 0.7 + Q() * 0.9, xx = x + Math.cos(q) * r, zz = z + Math.sin(q) * r; list.push({ kind: Q() < 0.5 ? 'anemone' : Q() < 0.5 ? 'seastar' : REEF[Math.floor(Q() * 8)], x: xx, y: heightAt(xx, zz) - 0.02, z: zz, s: 0.5 + Q() * 0.6, yaw: q, t: Q() }); many++; } }
        else if (u < Math.max(wood * 0.75, reef)) { list.push({ kind: 'kelp', x, y: y - 0.05, z, s: Math.min(1.25, (deep - 0.6) / 5.2) * (0.75 + w * 0.4), yaw, t }); many++; }
        else if (u < grass * 0.85) { for (let k = 0; k < 3; k++) { const xx = x + (Q() - 0.5) * 2.4, zz = z + (Q() - 0.5) * 2.4; list.push({ kind: 'eelgrass', x: xx, y: heightAt(xx, zz) - 0.03, z: zz, s: 0.8 + Q() * 0.7, yaw: Q() * 6.2832, t: Q() }); many++; } }
        else if (sea && t < 0.03) { list.push({ kind: 'seastar', x, y, z, s: 0.8 + w * 0.6, yaw, t }); many++; }
      } }
    return list;
  }
  // boulders: where it is rocky, and a few in the meadows
  function rocks(a, b) {
    const x0 = EDGE_LO + a * CH, z0 = EDGE_LO + b * CH, rand = rng((hash(a, b, beyond.seed + 223) * 4294967295) >>> 0), list = [];
    for (let i = 0; i < 26; i++) {
      const x = x0 + rand() * CH, z = z0 + rand() * CH, u = rand(), size = rand(), seed = (rand() * 4294967295) >>> 0;
      if (inGrid(x, z, 62)) continue;
      const m = beyond.mount(x, z), y = heightAt(x, z), bank = y < WATER_Y + 0.5 && y > WATER_Y - 0.6, P = beyond.parts(x, z, new Float32Array(NR));
      if (u > (bank ? 0.6 : Math.max(0.01, 0.08 + m * 0.55 + P[KARST] * 0.3 + P[EMBER] * 0.3 - P[DUNES] * 0.07))) continue; if (beyond.path(x, z) < 2.6) continue;
      if (beyond.clear(x, z, 0.5)) continue;
      const s = 0.3 + size * size * (0.8 + m * 1.6); list.push({ x, y, z, s, seed });
    }
    return list;
  }

  // ---------------------------------------------------------------- the meshes of one square
  function groundMesh(x0, z0, step) {
    const n = Math.round(CH / step), w = n + 3, H = new Float32Array(w * w), V = [];
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) H[i + j * w] = heightAt(x0 + (i - 1) * step, z0 + (j - 1) * step);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const k = i + 1 + (j + 1) * w, x = x0 + i * step, z = z0 + j * step, y = H[k], gx = (H[k + 1] - H[k - 1]) / (2 * step), gz = (H[k + w] - H[k - w]) / (2 * step), l = Math.hypot(gx, 1, gz);
      V.push({ p: [x, y, z], n: [-gx / l, 1 / l, -gz / l], c: colorAt(x, z, y, 1 / l) });
    }
    { const s = Math.round(6 / step); if (s > 1) for (let i = 0; i <= n; i++) { const a = Math.floor(i / s) * s, b = Math.min(n, a + s), t = (i - a) / s; if (!t) continue;      /* (the border of a fine square is laid along that of a coarse one, or there would be cracks between them) */
      for (const f of [(k) => V[k], (k) => V[k + n * (n + 1)], (k) => V[k * (n + 1)], (k) => V[n + k * (n + 1)]]) f(i).p[1] = lerp(f(a).p[1], f(b).p[1], t); } }
    const mb = new MB(), at = (i, j) => V[i + j * (n + 1)], t = (a, b, c) => { mb.raw(a.p, a.n, a.c); mb.raw(b.p, b.n, b.c); mb.raw(c.p, c.n, c.c); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j); if (Math.abs(a.p[1] - c.p[1]) < Math.abs(b.p[1] - d.p[1])) { t(a, b, c); t(a, c, d); } else { t(a, b, d); t(b, c, d); } }
    const drop = step * 1.5 + 2, skirt = (a, b) => { const a2 = { p: [a.p[0], a.p[1] - drop, a.p[2]], n: a.n, c: a.c }, b2 = { p: [b.p[0], b.p[1] - drop, b.p[2]], n: b.n, c: b.c }; t(a, b, b2); t(a, b2, a2); };      // hides the seam with a neighbour of another fineness
    for (let i = 0; i < n; i++) { skirt(at(i + 1, 0), at(i, 0)); skirt(at(i, n), at(i + 1, n)); skirt(at(0, i), at(0, i + 1)); skirt(at(n, i + 1), at(n, i)); }
    let wet = null;
    { const S = step, m = Math.round(CH / S), Y = (i, j) => H[i + 1 + (j + 1) * w], Z = [new Float32Array(NR), new Float32Array(NR), new Float32Array(NR), new Float32Array(NR)]; [[0, 0], [CH, 0], [0, CH], [CH, CH]].forEach(([dx, dz], k) => beyond.parts(x0 + dx, z0 + dz, Z[k])); const K = Z.map(q => clamp((q[COAST] - 0.12) / 0.3, 0, 1)), salt = (u, v) => lerp(lerp(K[0], K[1], u), lerp(K[2], K[3], u), v), fine = step === 2 && Math.max(...K) > 0 && !T.plain ? 2 : 1;      // (how far this is the sea: js/waveworks.js moves it. Near by it is laid twice as fine)
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
        if (Math.min(Y(i, j), Y(i + 1, j), Y(i, j + 1), Y(i + 1, j + 1)) > WATER_Y + 0.3) continue;
        wet = wet || new MB(); const P = (u, v) => { const e = WATER_Y - lerp(lerp(Y(i, j), Y(i + 1, j), u), lerp(Y(i, j + 1), Y(i + 1, j + 1), u), v); return [[x0 + (i + u) * S, WATER_Y, z0 + (j + v) * S], [clamp(e / 0.85, 0, 1), clamp(e / 7, 0, 1), salt((i + u) / m, (j + v) / m)]]; };
        for (let q = 0; q < fine; q++) for (let r = 0; r < fine; r++) { const a = P(r / fine, q / fine), b = P(r / fine, (q + 1) / fine), c = P((r + 1) / fine, (q + 1) / fine), d = P((r + 1) / fine, q / fine); for (const v of [a, b, c, a, c, d]) wet.raw(v[0], UP, v[1]); }
      } }
    return { ground: mb.finish(), water: wet ? wet.finish() : null };
  }
  // A leafy crown seen from far off: a lumpy round of a few dozen faces, lit as a round thing is, dark beneath and bright above, and no two alike
  const RINGS = [[-0.92, 0.34], [-0.45, 0.90], [0.18, 1.0], [0.68, 0.66], [1.0, 0.0]];
  function crown(mb, x, y, z, rx, ry, c, seed, sw, n = 6) {
    const P = RINGS.map(([h, w], j) => { const o = []; for (let i = 0; i < n; i++) { const g = Math.sin(seed * 12.9 + (i % n) * 78.2 + j * 37.7) * 43758.5, q = g - Math.floor(g), a = (i + j * 0.5) / n * Math.PI * 2 + seed, r = w * (0.80 + 0.36 * q), k = 0.70 + 0.40 * (h * 0.5 + 0.5) + (q - 0.5) * 0.14, nx = Math.cos(a) * w, nz = Math.sin(a) * w, l = Math.hypot(nx, h, nz) || 1;
      o.push([[x + Math.cos(a) * r * rx, y + (h + (q - 0.5) * 0.22 * w) * ry, z + Math.sin(a) * r * rx], [nx / l, h / l, nz / l], [c[0] * k, c[1] * k, c[2] * k]]); } return o; });
    const f = (a, b, d) => { mb.raw(...a, sw); mb.raw(...b, sw); mb.raw(...d, sw); };
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < n; i++) { const a = P[j][i], b = P[j][(i + 1) % n], d = P[j + 1][(i + 1) % n], e = P[j + 1][i]; f(a, e, b); if (j < P.length - 2) f(b, e, d); }
  }
  const BARK = [0.20, 0.16, 0.12], LEAFFALL = new Set(['oak', 'zelkova', 'aspen', 'maple', 'willow', 'ginkgo', 'birch']);
  function decorMesh(a, b, far) {
    const mb = new MB(); mb.ao = 0.3;
    for (const k of rocks(a, b)) { if (far && k.s < 0.9) continue; const Q = rng(k.seed), tone = 0.44 + Q() * 0.14; const at = mb.stone(k.x, k.y + k.s * 0.15, k.z, k.s, k.s * (0.6 + Q() * 0.4), k.s * (0.75 + Q() * 0.4), [tone, tone * 0.98, tone * 0.93], Q, 0.22);
      if (k.s > 0.4 && beyond.snowy(k.x, k.z, k.y) > 0.5) mb.cap(at); }      // (snow lies on it)
    if (far) for (const t of trees(a, b)) { if (t.kind === 'bamboo' && !t.r) continue; const c = FARCOL[t.kind] || FARCOL.pine, s = t.s, needle = t.kind === 'pine' || t.kind === 'cedar' || t.kind === 'spruce';
      const low = [c[0] * 0.82, c[1] * 0.82, c[2] * 0.82]; mb.sw = 0.3; if (needle) { const h = (t.kind === 'cedar' ? 8 : 5.6) * s; mb.cyl(t.x, t.y, t.z, 0.2 * s, 0.16 * s, 1.1 * s, 3, BARK); mb.cyl(t.x, t.y + 0.8 * s, t.z, 1.9 * s, 0.35 * s, h * 0.56, 6, low); mb.cyl(t.x, t.y + 0.8 * s + h * 0.42, t.z, 1.25 * s, 0, h * 0.58, 6, c); }
      else if (t.kind === 'dwarfpine') mb.cyl(t.x, t.y, t.z, 1.1 * s, 0, 1.6 * s, 5, c);
      else if (t.kind === 'pillar') { mb.sw = 0; mb.cyl(t.x, t.y, t.z, 1.3 * s, 0.95 * s, ([7.0, 10.5, 8.4][Math.floor(t.t * 977) % 3]) * s, 6, c); mb.cyl(t.x, t.y + ([7.0, 10.5, 8.4][Math.floor(t.t * 977) % 3]) * s, t.z, 1.6 * s, 0, 1.3 * s, 5, [0.17, 0.29, 0.17]); }
      else if (t.kind === 'snowpine') mb.cyl(t.x, t.y + 0.6 * s, t.z, 1.7 * s, 0, 6 * s, 6, c);
      else if (t.kind === 'camphor') { mb.cyl(t.x, t.y, t.z, 0.6 * s, 0.4 * s, 4.4 * s, 6, [0.20, 0.15, 0.11]); mb.cyl(t.x, t.y + 3.8 * s, t.z, 2.4 * s, 4.4 * s, 2.2 * s, 8, c); mb.cyl(t.x, t.y + 6.0 * s, t.z, 4.4 * s, 0.6 * s, 2.6 * s, 8, [c[0] * 1.14, c[1] * 1.14, c[2] * 1.14]); }
      else if (t.kind === 'charred' || t.kind === 'snag') mb.cyl(t.x, t.y, t.z, 0.22 * s, 0.04, 3.2 * s, 4, c);
      else if (t.kind === 'basalt' || t.kind === 'drift' || t.kind === 'log' || t.kind === 'driftwood') { if (t.kind !== 'driftwood' && t.kind !== 'log') mb.cyl(t.x, t.y, t.z, 0.9 * s, 0.4 * s, (t.kind === 'basalt' ? 1.8 : 0.4) * s, 5, c); }
      else { const tall = t.kind === 'aspen' || t.kind === 'birch' || t.kind === 'ginkgo' ? 1.35 : 1; mb.cyl(t.x, t.y, t.z, 0.17 * s, 0.12 * s, 2.0 * s, 3, BARK); const seed = t.x * 0.37 + t.z * 0.71, sw = t.kind === 'cherry' ? 0.55 : LEAFFALL.has(t.kind) ? 0.5 : 0.2;      /* (the number says how its leaves take the seasons: js/gfx.js) */
        if (tall > 1) { crown(mb, t.x, t.y + 3.3 * s, t.z, 1.35 * s, 1.5 * s, c, seed, sw); crown(mb, t.x + Math.cos(seed) * 0.35 * s, t.y + 4.9 * s, t.z + Math.sin(seed) * 0.35 * s, 0.95 * s, 1.35 * s, c, seed + 2, sw, 5); }
        else for (let i = 0; i < (low ? 2 : 3); i++) { const g = seed * 3 + i * 2.2, r = (i ? 0.95 : 0.35) * s; crown(mb, t.x + Math.cos(g) * r, t.y + (i ? 2.45 + (seed * 7 % 1 + 1) % 1 * 0.5 * i : 3.25) * s, t.z + Math.sin(g) * r, (i ? 1.25 : 1.45) * s, (i ? 0.95 : 1.15) * s, c, seed + i, sw, i ? 5 : 6); } }
      mb.sw = 0; }
    const out = mb.finish(); return out.count ? out : null;
  }
  const up = (m) => { const mesh = R.mesh(m); return mesh; };
  function drop(c) {
    if (c.ground) c.ground.destroy(); if (c.water) c.water.destroy(); if (c.decor) c.decor.destroy(); c.ground = c.water = c.decor = null;
    if (c.plants) { flora.ungroup(c.key); c.plants = false; } if (c.small) { flora.ungroup('f' + c.key); c.small = false; } if (c.blocks) { T.onFree?.(c.blocks); c.blocks = null; }
  }
  // level: 2 near (fine ground, whole trees, collisions), 1 middling (coarse ground, whole trees), 0 far (coarse ground, plain trees)
  function make(c, level) {
    const x0 = EDGE_LO + c.a * CH, z0 = EDGE_LO + c.b * CH, step = level === 2 ? 2 : 6;
    if (!c.home && (c.step !== step || !c.ground)) { const g = groundMesh(x0, z0, step); if (c.ground) c.ground.destroy(); if (c.water) c.water.destroy(); c.ground = up(g.ground); c.water = g.water && up(g.water); c.step = step; }
    const whole = level >= 1;
    if (whole && !c.plants) { flora.group(c.key, x0 + CH / 2, z0 + CH / 2, CH * 0.75, trees(c.a, c.b)); c.plants = true; } else if (!whole && c.plants) { flora.ungroup(c.key); c.plants = false; }
    if (level === 2 && !c.small) { flora.group('f' + c.key, x0 + CH / 2, z0 + CH / 2, CH * 0.75, blooms(c.a, c.b)); c.small = true; } else if (level < 2 && c.small) { flora.ungroup('f' + c.key); c.small = false; }
    const look = c.home ? (whole ? 1 : -1) : whole ? 1 : 0;
    if (look !== c.look) { if (c.decor) c.decor.destroy(); c.decor = null; if (look >= 0) { const d = decorMesh(c.a, c.b, look === 0); c.decor = d && up(d); } c.look = look; }
    if (level === 2 && !c.blocks) { c.blocks = []; for (const t of trees(c.a, c.b)) if (t.r) c.blocks.push({ x: t.x, z: t.z, rr: t.r }); for (const k of rocks(c.a, c.b)) if (k.s > 0.45) c.blocks.push({ x: k.x, z: k.z, rr: k.s * 0.85 }); T.onBlock?.(c.blocks); }
    else if (level < 2 && c.blocks) { T.onFree?.(c.blocks); c.blocks = null; }
    c.level = level;
  }
  // the nearest growing thing of one kind among the squares now standing: somewhere for a creature to keep to (and for the tests to look at)
  T.find = (kind, x, z, most = 1e9) => { let best = null, bd = most; for (const c of chunks.values()) for (const t of trees(c.a, c.b).concat(c.level === 2 ? blooms(c.a, c.b) : [])) { const d = Math.hypot(t.x - x, t.z - z); if (t.kind === kind && d < bd) bd = d, best = t; } return best; };
  // which squares ought there to be, and at what level, seen from here
  function scan(x, z) {
    const near = low ? 62 : 80, mid = low ? 96 : 150, far = low ? 300 : 420, want = new Map();
    const a0 = Math.floor((x - far - EDGE_LO) / CH), a1 = Math.floor((x + far - EDGE_LO) / CH), b0 = Math.floor((z - far - EDGE_LO) / CH), b1 = Math.floor((z + far - EDGE_LO) / CH);
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
      const cx = EDGE_LO + (a + 0.5) * CH, cz = EDGE_LO + (b + 0.5) * CH, dx = Math.max(0, Math.abs(x - cx) - CH / 2), dz = Math.max(0, Math.abs(z - cz) - CH / 2), d = Math.hypot(dx, dz), home = a >= 0 && a < NC && b >= 0 && b < NC;
      if (d > (home ? mid : far)) continue;
      if (home && inGrid(cx, cz, 32)) continue;                        // wholly the valley's own
      want.set(a * 4096 + b, { a, b, home, d, level: d < near ? 2 : d < mid ? 1 : 0 });
    }
    for (const [key, c] of chunks) if (!want.has(key)) { drop(c); chunks.delete(key); }
    queue.length = 0;
    for (const [key, w] of want) {
      let c = chunks.get(key); if (!c) chunks.set(key, c = { key, a: w.a, b: w.b, home: w.home, level: -1, look: -1, step: 0 });
      // (a square keeps its fineness a little past the line, so that walking to and fro along it makes nothing twice)
      let level = w.level; if (c.level > level && w.d < (c.level === 2 ? near : mid) + 16) level = c.level;
      if (level !== c.level) queue.push({ c, level, d: w.d - (c.level < 0 ? 1000 : 0) });
    }
    queue.sort((p, q) => q.d - p.d);      // the nearest last, to be taken first
  }

  // ---------------------------------------------------------------- the window the close ground is drawn from
  function* windowJob(ox, oz) {
    const H = new Float32Array(W * W), kinds = new Uint8Array(W * W * 4), cols = new Uint8Array(W * W * 4), md = new Uint8Array(MAP * MAP * 4);
    for (let j = 0; j < W; j++) { for (let i = 0; i < W; i++) H[i + j * W] = heightAt(ox + i * STEP, oz + j * STEP); if (j % 6 === 5) yield; }
    for (let j = 0; j < W; j++) {
      for (let i = 0; i < W; i++) {
        const k = i + j * W, x = ox + i * STEP, z = oz + j * STEP, i0 = i ? k - 1 : k, i1 = i < W - 1 ? k + 1 : k, j0 = j ? k - W : k, j1 = j < W - 1 ? k + W : k, ny = 1 / Math.hypot((H[i1] - H[i0]) / (2 * STEP), 1, (H[j1] - H[j0]) / (2 * STEP));
        const kd = kindAt(x, z, H[k], ny), c = colorAt(x, z, H[k], ny); for (let q = 0; q < 4; q++) kinds[k * 4 + q] = Math.round(clamp(kd[q], 0, 1) * 255); for (let q = 0; q < 3; q++) cols[k * 4 + q] = Math.round(clamp(c[q], 0, 1) * 255);
      }
      if (j % 4 === 3) yield;
    }
    // where grass may grow, taken from what has just been worked out: how much of it, how dry, how near water
    const s = SPAN / MAP, P = new Float32Array(NR);
    for (let j = 0; j < MAP; j++) {
      for (let i = 0; i < MAP; i++) {
        const u = (i + 0.5) * s / STEP, v = (j + 0.5) * s / STEP, i0 = Math.min(W - 2, u | 0), j0 = Math.min(W - 2, v | 0), a = u - i0, b = v - j0, k = i0 + j0 * W;
        const y = lerp(lerp(H[k], H[k + 1], a), lerp(H[k + W], H[k + W + 1], a), b); if (y < WATER_Y + 0.08) continue;
        const x = ox + (i + 0.5) * s, z = oz + (j + 0.5) * s; if (homeBlocked(x, z) || (beyond.holds.length && beyond.held(x, z)) || beyond.built(x, z)) continue;
        const slope = Math.hypot(lerp(H[k + 1] - H[k], H[k + W + 1] - H[k + W], b), lerp(H[k + W] - H[k], H[k + W + 1] - H[k + 1], a)) / STEP * 1.0, q = k * 4;
        const earth = kinds[q] / 255, rock = kinds[q + 1] / 255, peb = kinds[q + 2] / 255, floor = kinds[q + 3] / 255, patch = beyond.noise(x * 0.13 + 70, z * 0.13 + 33, 307), dry = ss(0.5, 0.8, beyond.noise(x * 0.07 + 90, z * 0.07 + 20, 311)), bank = 1 - ss(WATER_Y + 0.4, WATER_Y + 1.4, y);
        beyond.parts(x, z, P); const bare = Math.min(1, P[SNOW] + P[DUNES] + P[EMBER] + P[COAST] * (1 - ss(1.1, 2.2, y)) + P[FOREST] * 0.5);
        const grow = (1 - bare) * (0.42 + 0.52 * patch + bank * 0.4 + P[MOOR] * 0.3) * (1 - ss(0.25, 0.7, earth)) * (1 - ss(0.3, 0.75, rock)) * (1 - peb) * (1 - 0.6 * floor) * (1 - ss(0.75, 1.35, slope)) * ss(WATER_Y + 0.08, WATER_Y + 0.32, y) * (1 - ss(30, 40, y));
        const o = (j * MAP + i) * 4; md[o] = 255 * clamp(grow, 0, 1); md[o + 1] = 255 * clamp(dry + P[MOOR] * 0.8 - P[FOREST] - P[BLOSSOM], 0, 1); md[o + 2] = 255 * bank; md[o + 3] = 255;
      }
      if (j % 12 === 11) yield;
    }
    const w = { ox, oz, H, kinds, cols, md }; w.tufts = yield* tufts(w); return w;
  }
  const under = (H, u, v) => { const a = u * (W - 1), b = v * (W - 1), i = Math.min(W - 2, a | 0), j = Math.min(W - 2, b | 0), k = i + j * W; return lerp(lerp(H[k], H[k + 1], a - i), lerp(H[k + W], H[k + W + 1], a - i), b - j); };      // the ground under a spot of the window, from the heights already worked out
  // tufts for the plainer settings, which draw grass from a list and not from the map
  function* tufts(w) {      // (tens of thousands of them: given up a little at a time, like the rest of the job)
    const rand = rng((hash(w.ox, w.oz, beyond.seed + 307) * 4294967295) >>> 0), want = low ? 36000 : 70000, CG = 16, nc = Math.ceil(SPAN / CG), bins = Array.from({ length: nc * nc }, () => []);
    for (let tries = 0, n = 0; tries < want * 3 && n < want; tries++) {
      if ((tries & 1023) === 1023) yield;
      const u = rand(), v = rand(), x = w.ox + u * SPAN, z = w.oz + v * SPAN, o = (Math.floor(v * MAP) * MAP + Math.floor(u * MAP)) * 4; if (rand() * 255 > w.md[o]) continue;
      const dry = w.md[o + 1] / 255, bank = w.md[o + 2] / 255, m = rand(), c = [lerp(0.30, 0.46, m), lerp(0.42, 0.54, m), lerp(0.19, 0.25, m)], d = dry * 0.8;
      bins[Math.floor(u * SPAN / CG) + Math.floor(v * SPAN / CG) * nc].push(x, under(w.H, u, v) - 0.02, z, (0.24 + 0.32 * rand()) * (1 + bank * 0.7), rand() * 6.2832, rand() * 6.2832, lerp(c[0], 0.70, d), lerp(c[1], 0.66, d), lerp(c[2], 0.42, d)); n++;
    }
    let total = 0; for (const b of bins) total += b.length / 9; const data = new Float32Array(total * 9), list = []; let first = 0;
    bins.forEach((b, k) => { if (!b.length) return; data.set(b, first * 9); list.push({ x: w.ox + (k % nc + 0.5) * CG, z: w.oz + (Math.floor(k / nc) + 0.5) * CG, first, count: b.length / 9 }); first += b.length / 9; });
    return { data, count: total, list };
  }
  function apply(w) {
    R.setGround({ n: W, heights: w.H, splat: w.kinds, colors: w.cols }, [w.ox, w.oz]); R.setMeadow(w.md);
    R.grass.setInstances(w.tufts.data, w.tufts.count); setChunks(w.tufts.list);
    T.window = [w.ox, w.oz]; T.away = true;
  }
  function goHome() {
    R.setGround(GROUND, HOME); T.window = HOME.slice(); T.away = false; T.job = null; homeGrass();
  }
  const wanted = (x, z) => { let ox = Math.round((x - SPAN / 2) / 6) * 6, oz = Math.round((z - SPAN / 2) / 6) * 6; if (Math.abs(ox - HOME[0]) <= 36 && Math.abs(oz - HOME[1]) <= 36) return HOME; return [ox, oz]; };
  function slide(x, z, ms, leapt) {
    const off = Math.max(Math.abs(x - T.window[0] - SPAN / 2), Math.abs(z - T.window[1] - SPAN / 2)), sudden = leapt && off > 40;      // (only after a leap is it all done in one frame: there is a dip to dark to hide it. On foot or on the wing it is never more than a few thousandths of a second)
    if (!T.job && off > 36) {
      const [ox, oz] = wanted(x, z);
      if (ox === T.window[0] && oz === T.window[1]) return;
      if (ox === HOME[0] && oz === HOME[1]) { goHome(); return; }
      T.job = windowJob(ox, oz);
    }
    if (!T.job) return;
    const t0 = performance.now(); for (;;) { const step = T.job.next(); if (step.done) { T.job = null; apply(step.value); break; } if (!sudden && performance.now() - t0 > (off > 70 ? ms * 3 : ms)) break; }
  }

  // ---------------------------------------------------------------- each frame
  T.update = (x, z, { ms = 5, all = false } = {}) => {
    const jump = Math.hypot(x - T.at[0], z - T.at[1]) > 40; if (jump) { all = true; T.job = null; }
    T.sinceScan += Math.hypot(x - T.at[0], z - T.at[1]); T.at = [x, z];
    if (T.sinceScan > 8 || jump) { T.sinceScan = 0; scan(x, z); }
    const t0 = performance.now();
    while (queue.length) {
      const q = queue[queue.length - 1];
      if (performance.now() - t0 > ms && !(all && q.d < 70)) break;      // after a leap, everything close by is made at once
      queue.pop(); if (chunks.get(q.c.key) === q.c) { make(q.c, q.level); T.built++; }
    }
    slide(x, z, ms, jump);
    T.ms = performance.now() - t0;
  };
  // what is to be drawn: the ground (with the valley's own, after everything that stands on it), the water, and the rocks
  T.collect = (ground, water, opaque, still) => {
    for (const c of chunks.values()) {
      if (c.ground) ground.push({ mesh: c.ground, obj: still, count: c.ground.count, kind: 3 });
      if (c.water) water.push({ mesh: c.water, obj: still, count: c.water.count });
      if (c.decor) opaque.push({ mesh: c.decor, obj: still, count: c.decor.count, still: true });
    }
  };
  T.stats = () => ({ groups: flora.groups, items: flora.items, drawn: flora.st.drawn, levels: [0, 1, 2].map(l => [...chunks.values()].filter(c => c.level === l).length), chunks: chunks.size, waiting: queue.length, building: !!T.job, window: T.window.slice(), built: T.built, ms: T.ms });
  T.clear = () => { for (const c of chunks.values()) drop(c); chunks.clear(); queue.length = 0; T.sinceScan = 1e9; };
  // something has been built, or pulled down: the squares it stands in are planted again, and the grass laid again
  T.redo = (spots, r = 6) => {
    for (const c of chunks.values()) {
      const x0 = EDGE_LO + c.a * CH, z0 = EDGE_LO + c.b * CH; if (c.level < 0 || !spots.some((s) => s.x + r > x0 && s.x - r < x0 + CH && s.z + r > z0 && s.z - r < z0 + CH)) continue;
      const level = c.level; if (c.plants) { flora.ungroup(c.key); c.plants = false; } if (c.small) { flora.ungroup('f' + c.key); c.small = false; } if (c.decor) { c.decor.destroy(); c.decor = null; } c.look = -2; if (c.blocks) { T.onFree?.(c.blocks); c.blocks = null; } c.step = 0; make(c, level);      /* the ground too: it has been levelled */
    }
    if (T.window[0] !== HOME[0] || T.window[1] !== HOME[1]) T.job = windowJob(T.window[0], T.window[1]);
  };
  return T;
}
