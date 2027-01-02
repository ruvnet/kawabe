// The country beyond the valley: it has no edge. All of it is worked out, when it is asked for, from one number (the world's seed) and the place asked about, so the
// same seed is always the same land and nothing need be kept but where the wayfarer has been. (docs/adr/0059)
//   height   the valley's own square is left exactly as it was made; past it the ground turns, over some two hundred paces, into this
//   country  meadows and fields, woods of several kinds, rivers and lakes, and mountain country with snow on its tops
//   lands    the sea coast, the snow country, dunes, old forest, pampas moor, stone forest, blossom hills, burnt land (js/regions.js)
//   places   one or none to every square of 190 paces: villages, mountain villages, hot springs, tea houses, shrines, great trees, ruins
//   kinds of country besides: flower plains, marshes, gorges among the mountains, bare steaming ground, terraced fields round the villages
//   eyries   on the high summits: a flat lip to leap from, and eagles
//   secrets  marked on no map until they are walked into: walled hollows, islands in still pools, rings of old stones
// Nothing here draws or touches the page (js/roam.js does that).

import { KINDS as COMMS, BY_LAND, REACH as COMM_R } from './communities.js';
import { createIsle } from './isle.js';
import { createRegions, NR, COAST, SNOW, DUNES, FOREST, MOOR, KARST, BLOSSOM, EMBER } from './regions.js';

export const EDGE_LO = -150, EDGE_HI = 270;      // the square geo.js draws itself (its mountains' coarse ground): inside it the land is the valley's
export const CELL = 190;                         // one place, or none, to a square of this many paces
const BLEND = 210;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const hash = (x, y, s) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

// how far out past the valley's square a point is
export const beyondBy = (x, z) => { const dx = x < EDGE_LO ? EDGE_LO - x : x > EDGE_HI ? x - EDGE_HI : 0, dz = z < EDGE_LO ? EDGE_LO - z : z > EDGE_HI ? z - EDGE_HI : 0; return dx && dz ? Math.hypot(dx, dz) : dx + dz; };

export const WOODS = ['cherry', 'maple', 'birch', 'cedar', 'bamboo', 'pine'];
const FLOOR = { cherry: [0.34, 0.38, 0.22], maple: [0.33, 0.30, 0.17], birch: [0.36, 0.42, 0.22], cedar: [0.19, 0.24, 0.16], bamboo: [0.35, 0.39, 0.19], pine: [0.26, 0.30, 0.18] };

import { planOf, REACH } from './townplan.js';
import { groundAt as cityGround, LEVEL as CITY_Y } from './cityplan.js';
export const KINDS_OF_PLACE = {
  village: { name: 'village', r: 27, icon: 'house', c: '#efe2c6' },
  mvillage: { name: 'mountain village', r: 24, icon: 'house', c: '#d9e4ee' },
  onsen: { name: 'hot spring', r: 15, icon: 'spring', c: '#a9e6dc' },
  teahouse: { name: 'tea house', r: 11, icon: 'teahouse', c: '#f0b48a' },
  shrine: { name: 'shrine', r: 11, icon: 'shrine', c: '#f3b8c8' },
  tree: { name: 'great tree', r: 10, icon: 'tree', c: '#b7d89a' },
  ruins: { name: 'ruins', r: 14, icon: 'stones', c: '#d8d0bc' },
  town: { name: 'town', r: 46, icon: 'house', c: '#ffd9c2' },
  castle: { name: 'castle', r: 56, icon: 'beacon', c: '#ffd45e' },
  city: { name: 'city', r: REACH.city, icon: 'beacon', c: '#ffae52' },
  eyrie: { name: 'eagle summit', r: 9, icon: 'beacon', c: '#ffd9a0' },
  // the great places, where the old records are kept (js/landmarks.js)
  camphor: { name: 'great tree', r: 14, icon: 'tree', c: '#c9f0a0' },
  cherry: { name: 'great cherry', r: 14, icon: 'tree', c: '#ffc9dc' },
  gate: { name: 'gate in the water', r: 14, icon: 'shrine', c: '#ff9a8a' },
  spires: { name: 'ice spires', r: 14, icon: 'stones', c: '#d4f0ff' },
  cave: { name: 'a cave', r: 14, icon: 'stones', c: '#c9b79a' },
  ring: { name: 'standing stones', r: 14, icon: 'stones', c: '#f0e0b0' },
  arch: { name: 'stone bridge', r: 14, icon: 'stones', c: '#e0d0c0' },
  tideisle: { name: 'island', r: 46, icon: 'curio', c: '#8fd0ea' }, harbour: { name: 'landing', r: 17, icon: 'village', c: '#bfe0ee' },      // (js/isle.js, js/voyage.js)
  monastery: { name: 'mountain monastery', r: 46, icon: 'shrine', c: '#ffcf8a' },      // (one, high up: js/monastery.js)
  hollow: { name: 'hidden hollow', r: 17, icon: 'curio', c: '#f6b7d2', secret: true },
  isle: { name: 'hidden isle', r: 8, icon: 'curio', c: '#9fd8ee', secret: true },
  stones: { name: 'old stones', r: 9, icon: 'curio', c: '#cfc9e8', secret: true },
};
for (const [k, v] of Object.entries(COMMS)) KINDS_OF_PLACE[k] = { name: v.name, r: COMM_R, icon: v.icon, c: v.c };
export const SECRET = 230, EYRIE = 280;
// names are two small words put together, each with its meaning, so that a name always says something about its place
const FIRST = [['Shira', 'white'], ['Kiri', 'mist'], ['Matsu', 'pine'], ['Ume', 'plum'], ['Tsuki', 'moon'], ['Hoshi', 'star'], ['Kaze', 'wind'], ['Yuki', 'snow'], ['Taka', 'hawk'], ['Shika', 'deer'], ['Kuri', 'chestnut'], ['Momo', 'peach'], ['Fuji', 'wisteria'], ['Sawa', 'marsh'], ['Iwa', 'rock'], ['Asa', 'morning'], ['Aki', 'autumn'], ['Haru', 'spring'], ['Midori', 'green'], ['Ao', 'blue'], ['Kin', 'gold'], ['Gin', 'silver'], ['Tsuru', 'crane'], ['Kame', 'tortoise'], ['Kitsune', 'fox'], ['Sugi', 'cedar'], ['Take', 'bamboo'], ['Hana', 'flower'], ['Koi', 'carp'], ['Hi', 'sun']];
const LAST = {
  village: [['mura', 'village'], ['zato', 'hamlet'], ['hara', 'plain'], ['gawa', 'river'], ['hashi', 'bridge'], ['no', 'field'], ['oka', 'hill']],
  mvillage: [['mine', 'peak'], ['dani', 'gorge'], ['zaka', 'slope'], ['toge', 'pass'], ['yama', 'mountain'], ['take', 'heights']],
  onsen: [['yu', 'bath'], ['izumi', 'spring'], ['dani', 'gorge'], ['sawa', 'marsh']],
  other: [['mori', 'wood'], ['oka', 'hill'], ['hara', 'plain'], ['zaki', 'point'], ['ike', 'pond'], ['be', 'side']],
};
// a village of another kind of country ends its name after its own land
const LANDS = [null, [['hama', 'beach'], ['ura', 'bay'], ['saki', 'cape'], ['tsu', 'harbour']], [['shiro', 'white'], ['dani', 'valley'], ['hara', 'field']], [['suna', 'sand'], ['oka', 'hill'], ['izumi', 'spring']], [['mori', 'forest'], ['kage', 'shade'], ['hara', 'plain']], [['no', 'moor'], ['hara', 'plain'], ['kaya', 'thatch grass']], [['iwa', 'rock'], ['dani', 'gorge'], ['mine', 'peak']], [['sono', 'garden'], ['oka', 'hill'], ['zato', 'hamlet']], [['yake', 'burnt'], ['yama', 'mountain'], ['yu', 'bath']]];
function nameFor(kind, a, b, land = 0) {
  const L = (land && LANDS[land] && (kind === 'village' || kind === 'mvillage')) ? LANDS[land] : LAST[kind] || LAST.other, f = FIRST[Math.floor(a * FIRST.length)], l = L[Math.floor(b * L.length)], word = f[0] + l[0], means = `${f[1]} ${l[1]}`;
  const name = kind === 'onsen' ? `${word} hot spring` : kind === 'teahouse' ? `${word} tea house` : kind === 'shrine' ? `${word} shrine` : kind === 'tree' ? `The old tree of ${word}` : kind === 'ruins' ? `${word} ruins` : word;
  return { word, name, means };
}

const PLOT = 5, GREAT = 640, LAKE = 300, MARK = 420, COMM = 330;
export function createBeyond(seed, { WATER_Y, riverDist, homeHeight }) {
  // plots the wayfarer has levelled to build on (js/holdings.js): { x, z, r, y }
  const holds = [];
  const S = seed | 0;
  function noise(x, y, k) {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), s = S + k;
    return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), a), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), a), b);
  }
  const fbm = (x, y, k) => noise(x, y, k) * 0.57 + noise(x * 2.07 + 5.2, y * 2.07 + 1.3, k + 1) * 0.29 + noise(x * 4.31 + 8.1, y * 4.31 + 2.8, k + 2) * 0.14;
  const ridge = (x, y, k) => { const a = 1 - Math.abs(2 * noise(x, y, k) - 1), b = 1 - Math.abs(2 * noise(x * 2.3 + 3, y * 2.3 + 7, k + 1) - 1), c = 1 - Math.abs(2 * noise(x * 5.1 + 9, y * 5.1 + 2, k + 2) - 1); return a * a * 0.68 + b * b * a * 0.24 + c * 0.08 * a; };

  let tide = null; const R1 = createRegions(S, noise, hash, beyondBy), R = { ...R1, at(x, z, out) { const r = R1.at(x, z, out), k = tide ? tide.salt(x, z) : 0; if (k > 0) for (let i = 0; i < NR; i++) out[i] = out[i] + ((i === COAST ? 1 : 0) - out[i]) * k; return r; }, main: (x, z) => (tide && tide.salt(x, z) > 0.5 ? COAST : R1.main(x, z)) }, W = new Float32Array(NR), W2 = new Float32Array(NR);
  // how much this is mountain country
  const mount = (x, z) => ss(0.52, 0.68, fbm(x / 430, z / 430, 11)) * R.flat(R.at(x, z, W2));
  // wild rivers: the line where a slow noise passes its middle, in the low country
  const course = (x, z) => Math.abs(noise(x / 340, z / 340, 17) * 0.72 + noise(x / 150 + 3, z / 150 + 9, 18) * 0.28 - 0.5);

  // the land itself, before anything has been levelled or trodden
  function land(x, z) {
    const w = R.at(x, z, W), m = mount(x, z);
    let h = 0.9 + 6.2 * fbm(x / 170, z / 170, 23) + 1.3 * (noise(x / 23, z / 23, 29) - 0.5) + 0.3 * (noise(x / 6, z / 6, 31) - 0.5) + 8 * ss(0.55, 0.85, noise(x / 92, z / 92, 37));
    if (m > 0.001) { const r = ridge(x / 215, z / 215, 41); h += m * (5 + 60 * r + 4 * ridge(x / 58, z / 58, 47)); }
    h = R.shape(x, z, h, w);
    const low = (1 - ss(0.05, 0.6, m)) * (1 - Math.min(1, w[COAST] * 1.5 + w[DUNES] * 1.2 + w[EMBER] * 0.8 + w[KARST] * 0.3));
    if (low > 0) {
      const d = course(x, z);
      if (d < 0.075) { h = lerp(h, 0.55, (1 - ss(0.018, 0.075, d)) * low * 0.9); if (d < 0.024) h = lerp(h, -1.25, (1 - ss(0.007, 0.024, d)) * low); }
      const lake = ss(0.76, 0.84, noise(x / 255 + 11, z / 255 + 4, 53)) * low; if (lake > 0) h = lerp(h, -1.7, lake);
    }
    // the river of the valley goes on for ever, and keeps a valley of its own through whatever stands in its way
    const rd = riverDist(x, z);
    if (rd < 46) { h = lerp(Math.min(h, 3.2 + rd * 0.06), h, ss(9, 46, rd)); h = lerp(-1.25, h, ss(2.3, 7.5, rd)); }
    return h;
  }

  // ---------------------------------------------------------------- places
  const cells = new Map(), hid = new Map(), tops = new Map(), num = (i, j) => i * 1048576 + j;
  function placeAt(ci, cj) { const p = placeAt0(ci, cj); return p && tide?.takes(p.x, p.z, p.r) ? null : p; }
  function placeAt0(ci, cj) {
    const k = num(ci, cj), key = `${ci},${cj}`; let p = cells.get(k); if (p !== undefined) return p;
    p = null;
    if (hash(ci, cj, S + 61) < 0.86) {
      for (let t = 0; t < 4 && !p; t++) {
        const x = (ci + 0.26 + 0.48 * hash(ci, cj, S + 67 + t)) * CELL, z = (cj + 0.26 + 0.48 * hash(ci, cj, S + 71 + t)) * CELL;
        if (beyondBy(x, z) < 70 || byMonk(x, z, 40) || byGreat(x, z, 56)) continue;
        const y = land(x, z); if (y < 0.5 || y > 46 || riverDist(x, z) < 34 || onBrink(x, z, KINDS_OF_PLACE.mvillage.r)) continue;
        const m = mount(x, z), u = hash(ci, cj, S + 79), kind = m > 0.35 ? (u < 0.44 ? 'mvillage' : u < 0.82 ? 'onsen' : 'shrine')
          : u < 0.44 ? 'village' : u < 0.57 ? 'teahouse' : u < 0.69 ? 'onsen' : u < 0.81 ? 'shrine' : u < 0.91 ? 'tree' : 'ruins';
        const country = R.main(x, z), n = nameFor(kind, hash(ci, cj, S + 83), hash(ci, cj, S + 89), country);
        p = { key, ci, cj, x, z, y: Math.max(0.7, y), country, kind, r: KINDS_OF_PLACE[kind].r, turn: Math.floor(hash(ci, cj, S + 97) * 8), seed: (hash(ci, cj, S + 101) * 4294967295) >>> 0, ...n };
      }
    }
    cells.set(k, p); if (cells.size > 4000) cells.clear();
    return p;
  }
  // great towns and walled castles: one to a great square, far enough in from its edges never to reach into the next
  const greats = new Map();
  const CASTLES = [['Shirasagi', 'the white heron'], ['Kurogane', 'black iron'], ['Aoba', 'green leaves'], ['Tsurugane', 'the hanging bell'], ['Kinka', 'golden flower'], ['Unkai', 'sea of clouds'], ['Takamine', 'the high peak'], ['Hoshizora', 'starry sky']];
  const TOWNS = [['Ichinomiya', 'first shrine'], ['Nakamachi', 'the middle town'], ['Minatoya', 'the harbour house'], ['Sakurabashi', 'cherry bridge'], ['Yanagimachi', 'willow town'], ['Komebashi', 'rice bridge'], ['Asahi', 'morning sun'], ['Tsukimino', 'moon-viewing field'], ['Hinode', 'daybreak'], ['Matsubara', 'pine plain']];
  // Kagari, the city of lanterns: there is one, in the nearest great square (but those two) with enough low, level ground for it
  let site; function citySite() {
    if (site !== undefined) return site; site = null; const L = []; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (!(j === 0 && (i === 0 || i === -1))) L.push([i, j, Math.hypot((i + 0.5) * GREAT - 60, (j + 0.5) * GREAT - 60)]);
    L.sort((a, b) => a[2] - b[2]); const R1 = REACH.city;
    for (const strict of [2, 1, 0]) for (const [i, j, far] of L) if (strict < 2 || far < 1300) for (let t = 0; t < 30; t++) {
      const x = (i + 0.25 + 0.5 * hash(i, j, S + 701 + t)) * GREAT, z = (j + 0.25 + 0.5 * hash(i, j, S + 751 + t)) * GREAT;
      if (byMonk(x, z, R1) || beyondBy(x, z) < R1 + 60 || mount(x, z) > 0.1 || riverDist(x, z) < R1 + 20) continue;
      if (strict > 1 && ![0, 4, 7].includes(R.main(x, z))) continue;      // (rather in the green country, or among the blossom)
      let sum = 0, n = 0, hi = -1e9; for (const [f, m] of [[0, 1], [0.5, 8], [1, 14], [1.35, 14]]) for (let q = 0; q < m; q++) { const a = q / m * 6.2832, h = land(x + Math.cos(a) * R1 * f, z + Math.sin(a) * R1 * f); sum += Math.max(h, -0.5); n++; hi = Math.max(hi, h); }
      if (sum / n > (strict ? 5.5 : 9) || hi > (strict ? 11 : 19)) continue;
      const c = { key: `t${i},${j}`, ci: i, cj: j, x, z, y: CITY_Y, kind: 'city', r: R1, country: R.main(x, z), turn: Math.floor(hash(i, j, S + 239) * 4), seed: (hash(i, j, S + 243) * 4294967295) >>> 0, word: 'Kagari', name: 'Kagari', means: 'watch fire' };
      return site = Object.assign(c, planOf(c));
    }
    return site;
  }
  // Kumoi-ji, the monastery: one high, level place among the mountains, walled round by its own rim, with one way in (docs/adr/0089). It is found before anything else, and everything else keeps clear of it
  const MON = { r: 42, out: 96, far: 152 }; let monk; function monastery() {
    if (monk !== undefined) return monk; monk = null; let b = null, best = -1e9;
    for (let t = 0; t < 1400; t++) {
      const a = hash(t, 1, S + 801) * 6.2832, d = 360 + 1150 * hash(t, 2, S + 801), x = 60 + Math.cos(a) * d, z = 60 + Math.sin(a) * d; if (mount(x, z) < 0.6 || beyondBy(x, z) < MON.out + 90 || riverDist(x, z) < MON.out + 20) continue; const y = land(x, z); if (y < 20 || y > 52) continue;
      let inn = 0, ring = 0; for (let q = 0; q < 8; q++) { const c = Math.cos(q * 0.7854), s = Math.sin(q * 0.7854); inn += land(x + c * 30, z + s * 30) / 8; ring += land(x + c * 84, z + s * 84) / 8; } const at = (y + inn) / 2, score = at * 0.5 + Math.min(14, ring - at) * 0.7 - Math.abs(d - 620) * 0.022 - (R.main(x, z) === EMBER ? 30 : 0); if (score > best) { best = score; b = { x, z, y: at - 2 }; }
    }
    if (!b) return null; let turn = 0, least = 1e9; for (let q = 0; q < 24; q++) { const a = q / 24 * 6.2832, sx = Math.sin(a), sz = Math.cos(a), lo = land(b.x + sx * MON.far, b.z + sz * MON.far); let rough = Math.abs(lo - b.y) * 1.2 + (lo < 1 ? 60 : 0); for (const r of [60, 90, 120]) rough += Math.abs(land(b.x + sx * r, b.z + sz * r) - (b.y + (lo - b.y) * ss(42, MON.far, r))) * 0.5; if (rough < least) { least = rough; turn = a; } }
    const c = Math.cos(turn), s = Math.sin(turn), low = land(b.x + s * MON.far, b.z + c * MON.far); return (monk = { key: 'm', kind: 'monastery', r: KINDS_OF_PLACE.monastery.r, ...b, low, turn: 0, yaw: turn, c, s, seed: (hash(3, 5, S + 811) * 4294967295) >>> 0, country: R.main(b.x, b.z), word: 'Kumoi-ji', name: 'Kumoi-ji', means: 'the temple where the clouds live', at: (lx, lz) => [b.x + lx * c + lz * s, b.z - lx * s + lz * c] });
  }
  const byMonk = (x, z, m) => { const k = monk === undefined ? monastery() : monk; if (!k) return false; const dx = x - k.x, dz = z - k.z, d2 = dx * dx + dz * dz; if (d2 > (MON.far + m) ** 2) return false; if (d2 < (MON.out - 20 + m) ** 2) return true; const lx = dx * k.c - dz * k.s, lz = dx * k.s + dz * k.c; return lz > 0 && Math.abs(lx) < 14 + m; };
  const inMonk = (x, z) => { const k = monk === undefined ? monastery() : monk; if (!k) return null; const dx = x - k.x, dz = z - k.z; if (dx > MON.far + 8 || dx < -MON.far - 8 || dz > MON.far + 8 || dz < -MON.far - 8) return null; return { k, lx: dx * k.c - dz * k.s, lz: dx * k.s + dz * k.c, d: Math.hypot(dx, dz) }; };
  // 1 on its green ground, 0 on the mountain outside
  const lushAt = (x, z) => { const q = inMonk(x, z); return q ? 1 - ss(47, 70, q.d) : 0; };
  function bowl(x, z, h) {
    const q = inMonk(x, z); if (!q) return h; const { k, lx, lz, d } = q;
    if (d < MON.out) { const way = lz > 0 ? 1 - ss(8, 19, Math.abs(lx)) : 0, lift = ss(44, 74, d) * (1 - ss(78, MON.out, d)) * (1 - way); h = lerp(h, Math.max(h, k.y + 1.5) + lift * (6 + 9 * noise(x / 15, z / 15, 821) + 3 * noise(x / 5, z / 5, 823)), 1 - ss(74, MON.out, d)); }
    if (d < 82) { const stair = 1 - ss(3.2, 4.0, Math.abs(lx)), floor = k.y + 2.4 * lerp(1 - ss(-16.6, -10.4, lz), Math.max(0, Math.min(1, (-9.9 - lz) / 7)), stair) - 0.12 * stair * (1 - ss(-10.5, -10, lz)) * ss(-17.2, -16.6, lz) + 0.22 * (noise(x / 9, z / 9, 825) - 0.5) * ss(12, 26, d) + 0.5 * (1 - ss(6.0, 6.7, Math.abs(lx))) * (1 - ss(3.7, 4.7, Math.abs(lz - 33))); h = lerp(h, floor, 1 - ss(MON.r, 80, d)); }
    if (lz > 34) { const on = (1 - ss(3.4, 11, Math.abs(lx))) * (1 - ss(MON.far - 16, MON.far, lz)); if (on > 0) h = lerp(h, lerp(k.y + 0.5 * (1 - ss(36.7, 37.7, lz)), k.low, ss(40, MON.far, lz)), on); }
    return h;
  }
  function greatAt(ci, cj) {
    const k = num(ci, cj); let p = greats.get(k); if (p !== undefined) return p;
    p = null; { const c = citySite(); if (c && c.ci === ci && c.cj === cj) { greats.set(k, c); return c; } }
    const first = ci === 0 && cj === 0, second = ci === -1 && cj === 0;      // (a town and a castle are sure to be within a walk of the valley)
    if (first || second || hash(ci, cj, S + 231) < 0.7) {
      const want = second ? 'castle' : first ? 'town' : hash(ci, cj, S + 233) < 0.42 ? 'castle' : 'town', R0 = REACH[want];
      for (let t = 0; t < 24 && !p; t++) {
        const x = (ci + 0.2 + 0.6 * hash(ci, cj, S + 241 + t)) * GREAT, z = (cj + 0.2 + 0.6 * hash(ci, cj, S + 271 + t)) * GREAT;
        if (byMonk(x, z, R0) || beyondBy(x, z) < R0 + 60 || mount(x, z) > 0.28 || riverDist(x, z) < R0 + 14) continue;
        let sum = 0, n = 0, wet = 0, lo = 1e9, hi = -1e9;
        for (const [f, m] of [[0, 1], [0.55, 8], [1, 12]]) for (let i = 0; i < m; i++) { const a = i / m * 6.2832, h = land(x + Math.cos(a) * R0 * f, z + Math.sin(a) * R0 * f); if (h < 0.15) wet++; else { sum += h; n++; } lo = Math.min(lo, h); hi = Math.max(hi, h); }
        if (wet > (t < 12 ? 1 : 4) || !n) continue;
        const y = sum / n; if (y > 30 || hi - lo > (t < 12 ? 9 : 16)) continue;
        const L = want === 'castle' ? CASTLES : TOWNS, m = L[Math.floor(hash(ci, cj, S + 237) * L.length)];
        p = { key: `t${ci},${cj}`, ci, cj, x, z, y: Math.max(WATER_Y + 0.7, y), kind: want, r: R0, country: R.main(x, z), turn: Math.floor(hash(ci, cj, S + 239) * 4), seed: (hash(ci, cj, S + 243) * 4294967295) >>> 0, word: m[0], name: want === 'castle' ? `${m[0]} Castle` : `${m[0]} town`, means: m[1] };
        Object.assign(p, planOf(p));
      }
    }
    greats.set(k, p); if (greats.size > 600) greats.clear();
    return p;
  }
  const greatOf = (x, z) => greatAt(Math.floor(x / GREAT), Math.floor(z / GREAT));
  const byGreat = (x, z, m) => { const g = greatOf(x, z); return !!g && Math.hypot(g.x - x, g.z - z) < g.r + m; };
  const made = (kind, key, x, z, y, a, b, extra) => { const n = kind === 'eyrie' ? { word: a, name: `${a} summit`, means: b } : { word: a, name: a, means: b }; return { key, x, z, y, kind, r: KINDS_OF_PLACE[kind].r, ...n, ...extra }; };
  const byPlace = (x, z, m) => { const p = placeAt(Math.floor(x / CELL), Math.floor(z / CELL)); return !!p && Math.hypot(p.x - x, p.z - z) < p.r + m; };
  // nothing is built, and no summit taken, on the lip of a gorge: levelled ground there would end in a wall of rock
  const onBrink = (x, z, r) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].some(([a, b]) => gorge(x + a * r, z + b * r) > 0.04);
  // the eyrie of a square of mountain country: the highest of a handful of spots, if any is high enough
  function eyrieAt(ci, cj) { const p = eyrieAt0(ci, cj); return p && tide?.takes(p.x, p.z, p.r) ? null : p; }
  function eyrieAt0(ci, cj) {
    const k = num(ci, cj); let p = tops.get(k); if (p !== undefined) return p;
    p = null; let bx = 0, bz = 0, by = 17;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = (ci + 0.14 + 0.24 * i + 0.1 * hash(ci * 4 + i, cj * 4 + j, S + 171)) * EYRIE, z = (cj + 0.14 + 0.24 * j + 0.1 * hash(ci * 4 + i, cj * 4 + j, S + 173)) * EYRIE; if (beyondBy(x, z) < 90 || mount(x, z) < 0.55 || byMonk(x, z, 20)) continue; const y = land(x, z); if (y > by && riverDist(x, z) > 30 && !onBrink(x, z, 14) && !byPlace(x, z, 14)) { by = y; bx = x; bz = z; } }
    if (by > 17) { const n = nameFor('mvillage', hash(ci, cj, S + 179), hash(ci, cj, S + 181)); p = made('eyrie', `e${ci},${cj}`, bx, bz, by, n.word, n.means, { seed: (hash(ci, cj, S + 191) * 4294967295) >>> 0, turn: Math.floor(hash(ci, cj, S + 193) * 8) }); }
    tops.set(k, p); if (tops.size > 3000) tops.clear();
    return p;
  }
  const HOLLOWS = [['Petal Hollow', 'a fold in the hills that keeps its blossom'], ['The Quiet Bowl', 'walled round, and no wind in it'], ['Sleeping Fox Dell', 'somebody has been here, long ago'], ['The Green Room', 'a hollow with one way in'], ['Moon Cup', 'the hills hold it like water']];
  const ISLES = [['Heron Isle', 'alone in still water'], ['The Turtle\u2019s Back', 'a hump of green in a round pool'], ['Lantern Isle', 'something was left out here'], ['Isle of the Small Gate', 'a gate with no road to it']];
  const RINGS = [['The Seven Sleepers', 'stones standing in a ring'], ['The Counting Stones', 'nobody agrees how many there are'], ['The Listening Ring', 'it is very quiet in the middle'], ['The Old Men', 'grey, and leaning together']];
  function secretAt(ci, cj) { const p = secretAt0(ci, cj); return p && tide?.takes(p.x, p.z, p.r) ? null : p; }
  function secretAt0(ci, cj) {
    const k = num(ci, cj); let p = hid.get(k); if (p !== undefined) return p;
    p = null;
    if (hash(ci, cj, S + 201) < 0.8) for (let t = 0; t < 4 && !p; t++) {
      const x = (ci + 0.2 + 0.6 * hash(ci, cj, S + 203 + t)) * SECRET, z = (cj + 0.2 + 0.6 * hash(ci, cj, S + 207 + t)) * SECRET;
      if (beyondBy(x, z) < 110 || byMonk(x, z, 40) || riverDist(x, z) < 40 || byPlace(x, z, 44) || byGreat(x, z, 50)) continue;
      const y = land(x, z); if (y < 0.5 || y > 34) continue;
      const u = hash(ci, cj, S + 211), kind = u < 0.45 && y < 16 ? 'hollow' : u < 0.7 && y < 5 && mount(x, z) < 0.2 ? 'isle' : 'stones';
      if (kind !== 'stones' && beyondBy(x, z) < BLEND * 0.9) continue;      // a walled hollow or a pool wants the country's own ground all round
      const L = kind === 'hollow' ? HOLLOWS : kind === 'isle' ? ISLES : RINGS, n = L[Math.floor(hash(ci, cj, S + 213) * L.length)];
      p = made(kind, `s${ci},${cj}`, x, z, Math.max(0.9, y), n[0], n[1], { seed: (hash(ci, cj, S + 217) * 4294967295) >>> 0, turn: Math.floor(hash(ci, cj, S + 219) * 8), gap: hash(ci, cj, S + 221) * 6.2832 });
    }
    hid.set(k, p); if (hid.size > 3000) hid.clear();
    return p;
  }
  const around = (at, size, x, z, r, out) => { for (let j = Math.floor((z - r) / size); j <= Math.floor((z + r) / size); j++) for (let i = Math.floor((x - r) / size); i <= Math.floor((x + r) / size); i++) { const p = at(i, j); if (p && Math.hypot(p.x - x, p.z - z) < r) out.push(p); } return out; };
  // everything of note about a point: the places everybody knows of, the summits and the secrets
  const allNear = (x, z, r) => { const L = others(x, z, r), k = monastery(); if (k && Math.hypot(k.x - x, k.z - z) < r) L.push(k); if (tide?.at) for (const q of [tide.at, tide.port]) if (Math.hypot(q.x - x, q.z - z) < r) L.push(q); return L; }, others = (x, z, r) => around(secretAt, SECRET, x, z, r, around(eyrieAt, EYRIE, x, z, r, placesNear(x, z, r)));
  // is this ground kept clear of trees and boulders? (and what the wayfarer has built on: js/holdings.js)
  // under a town's roofs and walls nothing grows
  const FLOORS = [[0, -26.5, 10.6, 9], [20.5, -22, 5, 5], [-20, -22, 5.2, 5.2], [-26.5, 7, 5.4, 8], [0, 33, 7, 4.6], [21, 6, 7.8, 5.5], [0, -13.2, 3.9, 4.2]];      // (what stands in the monastery: no grass grows through it)
  function built(x, z, m = 0) { { const q = inMonk(x, z); if (q && q.d < 46) for (const [a, b, c, d] of FLOORS) if (Math.abs(q.lx - a) < c + m && Math.abs(q.lz - b) < d + m) return true; } for (const g of [greatOf(x, z), commOf(x, z)]) { if (!g || Math.abs(x - g.x) > g.r + 8 || Math.abs(z - g.z) > g.r + 8) continue; for (const q of g.plots) if (Math.abs(x - q.x) < q.hx + m && Math.abs(z - q.z) < q.hz + m) return true; } return false; }
  function held(x, z, m = 0) { for (const h of holds) if (Math.abs(x - h.x) < h.r + m && Math.hypot(x - h.x, z - h.z) < h.r + m) return true; return false; }
  function clear(x, z, m = 1) {
    if (holds.length && held(x, z, m + 2.2)) return true;      // (the crowns of trees reach further than their trunks)
    if (byGreat(x, z, m + 4) || byComm(x, z, m + 3)) return true; { const q = inMonk(x, z); if (q && (q.d < 41 + m || (q.lz > 0 && q.lz < MON.far && Math.abs(q.lx) < 4 + m))) return true; }
    if (tide?.clear(x, z, m)) return true; const mk = markOf(x, z); if (mk && Math.hypot(x - mk.x, z - mk.z) < mk.r + m) return true;
    const p = placeAt(Math.floor(x / CELL), Math.floor(z / CELL)); if (p && Math.hypot(x - p.x, z - p.z) < p.r + (p.kind === 'shrine' || p.kind === 'tree' ? m : m + 2)) return true;
    const e = eyrieAt(Math.floor(x / EYRIE), Math.floor(z / EYRIE)); if (e && Math.hypot(x - e.x, z - e.z) < e.r + m) return true;
    const q = secretAt(Math.floor(x / SECRET), Math.floor(z / SECRET)); return !!q && Math.hypot(x - q.x, z - q.z) < (q.kind === 'hollow' ? 9 : q.r) + m * 0.5;
  }
  const cellOf = (x, z) => placeAt(Math.floor(x / CELL), Math.floor(z / CELL));
  // ---------------------------------------------------------------- tarns, and the great places (docs/adr/0062)
  // is a round of ground of this size untouched by any place, town or secret?
  function free(x, z, m) {
    const a = Math.floor(x / CELL), b = Math.floor(z / CELL); for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) { const p = placeAt(i, j); if (p && Math.hypot(p.x - x, p.z - z) < p.r * 1.8 + m) return false; }
    if (byGreat(x, z, m + 20) || byMonk(x, z, m + 10)) return false;
    const c = Math.floor(x / SECRET), d = Math.floor(z / SECRET); for (let j = d - 1; j <= d + 1; j++) for (let i = c - 1; i <= c + 1; i++) { const q = secretAt(i, j); if (q && Math.hypot(q.x - x, q.z - z) < 40 + m) return false; }
    const e = eyrieAt(Math.floor(x / EYRIE), Math.floor(z / EYRIE)); return !(e && Math.hypot(e.x - x, e.z - z) < e.r + m + 12);
  }
  const lakes = new Map();
  function lakeAt(ci, cj) {
    const k = num(ci, cj); let p = lakes.get(k); if (p !== undefined) return p;
    p = null;
    if (hash(ci, cj, S + 301) < 0.6) {
      const x = (ci + 0.2 + 0.6 * hash(ci, cj, S + 303)) * LAKE, z = (cj + 0.2 + 0.6 * hash(ci, cj, S + 307)) * LAKE, r = 14 + 18 * hash(ci, cj, S + 311);
      if (beyondBy(x, z) > r + 55 && mount(x, z) < 0.08 && free(x, z, r * 1.2)) {
        let hi = land(x, z); for (let i = 0; i < 8; i++) hi = Math.max(hi, land(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r));
        if (hi < 5.5) p = { x, z, r, turn: hash(ci, cj, S + 313) * 6.28 };
      }
    }
    lakes.set(k, p); if (lakes.size > 2000) lakes.clear();
    return p;
  }
  const marks = new Map();
  const MARKS = {
    camphor: [['The Listening Camphor', 'it keeps what is said under it'], ['The Grandmother Tree', 'older than any name for it']],
    cherry: [['The Thousand-Spring Cherry', 'it has not missed one'], ['The Waiting Cherry', 'planted by someone who did not see it bloom']],
    gate: [['The Gate in the Water', 'a door with nothing behind it but the sky'], ['The Drowned Torii', 'the shrine it led to is under the tarn']],
    spires: [['The Frozen Choir', 'they ring when the wind is in the north'], ['The White Teeth', 'ice that no summer finishes']],
    ring: [['The Sitting Stones', 'nine who would not get up'], ['The Watchers on the Moor', 'each faces a different road']],
    cave: [['The Hollow Hill', 'someone has always slept here'], ['Where the Bear Listened', 'put your ear to the wall']],
    arch: [['The Sky Bridge', 'nobody built it, and it has never fallen'], ['The Bent Old Man', 'stone that stoops to let you by']],
  };
  const MARK_BY = ['camphor', 'gate', 'spires', 'ring', 'camphor', 'ring', 'arch', 'cherry', 'arch'], CAVED = [1, 0, 1, 0, 1, 1, 1, 0, 0];      // by kind of country; and where there may be a cave instead
  function markAt(ci, cj) { const p = markAt0(ci, cj); return p && tide?.takes(p.x, p.z, p.r) ? null : p; }
  function markAt0(ci, cj) {
    const k = num(ci, cj); let p = marks.get(k); if (p !== undefined) return p;
    p = null;
    for (let t = 0; t < 14 && !p; t++) {
      const x = (ci + 0.18 + 0.64 * hash(ci, cj, S + 331 + t)) * MARK, z = (cj + 0.18 + 0.64 * hash(ci, cj, S + 351 + t)) * MARK;
      if (beyondBy(x, z) < 90 || mount(x, z) > 0.24 || riverDist(x, z) < 44 || !free(x, z, 26)) continue;
      const lk = lakeAt(Math.floor(x / LAKE), Math.floor(z / LAKE)); if (lk && Math.hypot(lk.x - x, lk.z - z) < lk.r * 1.6 + 28) continue;
      let lo = 1e9, hi = -1e9; const y = land(x, z); for (let i = 0; i < 8; i++) { const h = land(x + Math.cos(i * 0.785) * 16, z + Math.sin(i * 0.785) * 16); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      if (y < 0.4 || y > 24 || hi - lo > (t < 7 ? 5 : 9)) continue;
      const country = R.main(x, z), kind = CAVED[country] && hash(ci, cj, S + 375) < 0.5 ? 'cave' : MARK_BY[country], L = MARKS[kind], [name, means] = L[Math.floor(hash(ci, cj, S + 371) * L.length)], turn = Math.floor(hash(ci, cj, S + 373) * 8), a = turn * Math.PI / 4, d = kind === 'gate' ? 15.5 : 10.5;
      p = { key: `k${ci},${cj}`, x, z, y: Math.max(WATER_Y + 0.6, y), kind, r: 14, country, name, word: name, means, turn, sx: x + Math.sin(a) * d, sz: z + Math.cos(a) * d, seed: (hash(ci, cj, S + 377) * 4294967295) >>> 0 };
    }
    marks.set(k, p); if (marks.size > 2000) marks.clear();
    return p;
  }
  // the smaller communities, one kind to each kind of country (js/communities.js): most squares of 330 paces have one
  const comms = new Map(), WETS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  function commAt(ci, cj) { const p = commAt0(ci, cj); return p && tide?.takes(p.x, p.z, p.r) ? null : p; }
  function commAt0(ci, cj) {
    const k = num(ci, cj); let p = comms.get(k); if (p !== undefined) return p;
    p = null; const R0 = COMM_R;
    if (hash(ci, cj, S + 501) < 0.9) for (let t = 0; t < 30 && !p; t++) {
      const x = (ci + 0.2 + 0.6 * hash(ci, cj, S + 503 + t)) * COMM, z = (cj + 0.2 + 0.6 * hash(ci, cj, S + 541 + t)) * COMM;
      if (beyondBy(x, z) < 62 || mount(x, z) > 0.3 || riverDist(x, z) < R0 + 14 || !free(x, z, 22) || holds.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + R0 + 6)) continue;
      const lk = lakeAt(Math.floor(x / LAKE), Math.floor(z / LAKE)); if (lk && Math.hypot(lk.x - x, lk.z - z) < lk.r * 1.3 + R0 + 6) continue;
      const mk = markAt(Math.floor(x / MARK), Math.floor(z / MARK)); if (mk && Math.hypot(mk.x - x, mk.z - z) < R0 + 44) continue;
      const country = R.main(x, z), kind = BY_LAND[country]; let sum = 0, n = 0, wet = 0, lo = 1e9, hi = -1e9;
      for (const [f, m] of [[0, 1], [0.6, 6], [1, 8]]) for (let i = 0; i < m; i++) { const a = i / m * 6.2832, h = land(x + Math.cos(a) * R0 * f, z + Math.sin(a) * R0 * f); if (h < 0.1) wet++; else { sum += h; n++; } lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const sea = kind === 'harbour'; if (!n || wet > (sea ? 7 : 1) || hi - lo > (t < 14 ? 6 : 10)) continue; const y = sum / n; if (y > 28) continue;
      // a harbour turns its back to the water and pulls its boats up there
      let turn = Math.floor(hash(ci, cj, S + 581) * 4); if (sea) { let best = 9e9; for (let q = 0; q < 4; q++) { const [sx, sz] = WETS[q], h = land(x - sx * (R0 + 14), z - sz * (R0 + 14)); if (h < best) { best = h; turn = q; } } }
      const L = COMMS[kind].names, m = L[Math.floor(hash(ci, cj, S + 583) * L.length)];
      p = { key: `c${ci},${cj}`, ci, cj, x, z, y: Math.max(WATER_Y + 0.8, y), kind, comm: true, r: R0, country, turn, seed: (hash(ci, cj, S + 587) * 4294967295) >>> 0, word: m[0], name: m[0], means: m[1] };
      Object.assign(p, planOf(p));
    }
    comms.set(k, p); if (comms.size > 900) comms.clear();
    return p;
  }
  const commOf = (x, z) => commAt(Math.floor(x / COMM), Math.floor(z / COMM));
  const byComm = (x, z, m) => { const g = commOf(x, z); return !!g && Math.hypot(g.x - x, g.z - z) < g.r + m; };
  const markOf = (x, z) => markAt(Math.floor(x / MARK), Math.floor(z / MARK));
  function marksNear(x, z, r) { const out = [], a = Math.floor((x - r) / MARK), b = Math.floor((x + r) / MARK), c = Math.floor((z - r) / MARK), d = Math.floor((z + r) / MARK); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const p = markAt(i, j); if (p && Math.hypot(p.x - x, p.z - z) < r) out.push(p); } return out; }
  function placesNear(x, z, r) {
    const out = [], a = Math.floor((x - r) / CELL), b = Math.floor((x + r) / CELL), c = Math.floor((z - r) / CELL), d = Math.floor((z + r) / CELL);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const p = placeAt(i, j); if (p && Math.hypot(p.x - x, p.z - z) < r) out.push(p); }
    return out;
  }
  // paths run from each place to the next one east and the next one south, winding as they go
  function toPath(x, z, a, b) {
    if (!a || !b) return 99;
    const vx = b.x - a.x, vz = b.z - a.z, l2 = vx * vx + vz * vz, t = clamp(((x - a.x) * vx + (z - a.z) * vz) / l2, 0, 1), l = Math.sqrt(l2);
    const side = ((x - a.x) * vz - (z - a.z) * vx) / l, sway = Math.sin(t * Math.PI) * Math.sin(t * 7.3 + (a.seed % 628) / 100) * 13, along = t <= 0 ? Math.hypot(x - a.x, z - a.z) : t >= 1 ? Math.hypot(x - b.x, z - b.z) : Math.abs(side - sway);
    return along;
  }
  const trails = new Map();
  function trailAt(ci, cj) {
    const k = num(ci, cj); let t = trails.get(k); if (t !== undefined) return t; t = null; const e = eyrieAt(ci, cj);
    if (e) { let b = null, bd = 230; for (let j = Math.floor((cj * EYRIE) / CELL); j <= Math.floor(((cj + 1) * EYRIE) / CELL); j++) for (let i = Math.floor((ci * EYRIE) / CELL); i <= Math.floor(((ci + 1) * EYRIE) / CELL); i++) { const p = placeAt(i, j); if (!p || Math.floor(p.x / EYRIE) !== ci || Math.floor(p.z / EYRIE) !== cj) continue; const d = Math.hypot(p.x - e.x, p.z - e.z); if (d > 24 && d < bd) { bd = d; b = p; } }
      // (with no place in its square it starts from the lowest edge of the mountain near by)
      let from = b; if (!from) { let lo = 1e9; for (let q = 0; q < 24; q++) { const a = q * 0.2618, r = 90, x = e.x + Math.cos(a) * r, z = e.z + Math.sin(a) * r; if (Math.floor(x / EYRIE) !== ci || Math.floor(z / EYRIE) !== cj) continue; const y = land(x, z); if (y < lo && y > 0) { lo = y; from = { x, z }; } } }
      if (from) t = { a: from, b: e, l: Math.hypot(from.x - e.x, from.z - e.z), turns: Math.max(3, Math.round(Math.hypot(from.x - e.x, from.z - e.z) / 26)), foot: b ? b.r * 0.7 : 0, name: e.name }; }
    trails.set(k, t); if (trails.size > 1500) trails.clear(); return t;
  }
  // it goes up in bends: how far aside of the straight line it is at each part of the way
  const bends = (t, u) => Math.sin(u * t.turns * Math.PI) * 11 * Math.min(1, u * 6, (1 - u) * 6);
  function toTrail(x, z, t) {
    const vx = (t.b.x - t.a.x) / t.l, vz = (t.b.z - t.a.z) / t.l, along = (x - t.a.x) * vx + (z - t.a.z) * vz, side = (x - t.a.x) * vz - (z - t.a.z) * vx; if (along < 0 || along > t.l || Math.abs(side) > 16) return 99;
    const u = along / t.l, slope = Math.cos(u * t.turns * Math.PI) * 11 * t.turns * Math.PI / t.l; return Math.abs(side - bends(t, u)) / Math.sqrt(1 + slope * slope);
  }
  const trailPoint = (t, u) => { const vx = (t.b.x - t.a.x) / t.l, vz = (t.b.z - t.a.z) / t.l, s = bends(t, u); return [t.a.x + vx * t.l * u + vz * s, t.a.z + vz * t.l * u - vx * s]; };
  function path(x, z) {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), here = placeAt(i, j);
    let d = 99;
    if (here) d = Math.min(toPath(x, z, here, placeAt(i + 1, j)), toPath(x, z, here, placeAt(i, j + 1)));
    const w = placeAt(i - 1, j), n = placeAt(i, j - 1);
    if (w) d = Math.min(d, toPath(x, z, w, here));
    if (n) d = Math.min(d, toPath(x, z, n, here));
    // a trail winds up to an eagle's summit from whatever place lies nearest to it
    const te = trailAt(Math.floor(x / EYRIE), Math.floor(z / EYRIE)); if (te) d = Math.min(d, toTrail(x, z, te));
    // the streets of a town, and the road in at a castle's gate
    const g = greatOf(x, z);
    if (g) {
      const dx = x - g.x, dz = z - g.z; if (dx * dx + dz * dz < (g.r + 30) * (g.r + 30)) {
        const a = g.turn * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), lx = dx * c - dz * s, lz = dx * s + dz * c;
        if (g.kind === 'town') { if (Math.abs(lz) < g.r + 24) d = Math.min(d, Math.hypot(lx, Math.max(0, Math.abs(lz) - g.r - 6)) - 0.8); if (Math.abs(lx) < g.r) d = Math.min(d, Math.hypot(lz, Math.max(0, Math.abs(lx) - g.r + 6)) - 0.8); }
        else if (g.kind === 'city') { if (lz > 88 && lz < g.r + 26) d = Math.min(d, Math.abs(lx) - 2.2); }
        else if (lz > -2 && lz < g.r + 24) d = Math.min(d, Math.abs(lx) - 0.8);
      }
    }
    { const q = inMonk(x, z); if (q && q.lz > -10 && q.lz < MON.far) { d = Math.min(d, Math.abs(q.lx) - 1.1); if (q.d < 44) d = Math.min(d, Math.abs(Math.hypot(q.lx, q.lz - 4) - 8.6) - 0.3, Math.abs(q.lx) < 20 && Math.abs(q.lz - 4) < 3 && Math.abs(q.lx) > 8 ? Math.abs(q.lz - 4) - 0.3 : 99); } }
    if (tide) d = Math.min(d, tide.way(x, z));
    const q = commOf(x, z);      // the lane into a smaller community, and its yard
    if (q) { const dx = x - q.x, dz = z - q.z; if (dx * dx + dz * dz < (q.r + 22) * (q.r + 22)) { const a = q.turn * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), lx = dx * c - dz * s, lz = dx * s + dz * c; if (lz > -3) d = Math.min(d, Math.abs(lx) - 0.6 + Math.max(0, lz - q.r - 12)); d = Math.min(d, Math.hypot(lx, lz - 5) - 3.4); } }
    return d;
  }
  // ---------------------------------------------------------------- kinds of country
  const bare = (x, z) => { const w = R.at(x, z, W2); return Math.min(1, w[COAST] + w[SNOW] + w[DUNES] + w[EMBER] + w[FOREST] * 0.7); };
  const flowers = (x, z) => ss(0.68, 0.76, noise(x / 118 + 31, z / 118 + 7, 151)) * (1 - ss(0.05, 0.4, mount(x, z))) * (1 - bare(x, z));
  const bloom = (x, z) => Math.min(2, Math.floor(clamp((noise(x / 390 + 2, z / 390 + 5, 153) - 0.3) / 0.4, 0, 0.999) * 3));      // which flower: yellow rape, red spider lily, violet lupin
  const marsh = (x, z) => ss(0.72, 0.80, noise(x / 196 + 63, z / 196 + 12, 157)) * (1 - ss(0.02, 0.25, mount(x, z))) * ss(12, 40, riverDist(x, z)) * (1 - bare(x, z));
  const sulfur = (x, z) => { const e = R.at(x, z, W2)[EMBER]; return ss(0.74 - 0.14 * e, 0.81 - 0.12 * e, noise(x / 165 + 9, z / 165 + 81, 163)) * Math.max(ss(0.12, 0.45, mount(x, z)), e); };
  const gorge = (x, z) => { const m = ss(0.45, 0.85, mount(x, z)); if (m <= 0) return 0; return (1 - ss(0.006, 0.095, Math.abs(noise(x / 270 + 21, z / 270 + 3, 167) * 0.7 + noise(x / 90, z / 90, 169) * 0.3 - 0.5))) * m; };
  // round a village the slopes are cut into steps and sown
  function terrace(x, z, p) {
    if (!p || (p.kind !== 'village' && p.kind !== 'mvillage')) return 0; const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > p.r * 3.6 || d < p.r * 1.5) return 0;
    const side = (dx * Math.cos(p.turn * 0.785) + dz * Math.sin(p.turn * 0.785)) / d; return ss(0.0, 0.45, side) * ss(p.r * 1.5, p.r * 2.0, d) * (1 - ss(p.r * 2.9, p.r * 3.6, d));
  }
  const turned = (x, z, p) => Math.abs(Math.atan2(Math.sin(Math.atan2(z - p.z, x - p.x) - p.gap), Math.cos(Math.atan2(z - p.z, x - p.x) - p.gap)));
  // how much snow lies here the whole year round: in the snow country everywhere, elsewhere on the heights
  const snowLine = (y, w, n3) => ss(44 - 37 * w[SNOW], 70 - 54 * w[SNOW], y + n3 * 16) * (1 - w[EMBER]);
  const snowy = (x, z, y) => { const green = lushAt(x, z); return green >= 1 ? 0 : snowy0(x, z, y) * (1 - green); }, snowy0 = (x, z, y) => { const w = R.at(x, z, W2), k = weight(x, z); return k <= 0 ? 0 : Math.min(1, w[SNOW] + snowLine(y, w, noise(x * 0.05 + 12, z * 0.05 + 44, 131))) * k; };
  // crags: on the high ground the smooth hills break into ribs, steps and gullies
  function crags(x, z, h) {
    const m = mount(x, z); if (m < 0.3 || h < 9) return 0; const k = ss(0.3, 0.7, m) * ss(9, 26, h), a = noise(x / 44, z / 44, 601) * 9, r1 = 1 - Math.abs(2 * noise((x + a) / 27, (z - a) / 27, 603) - 1), r2 = 1 - Math.abs(2 * noise(x / 10.5, z / 10.5, 605) - 1);
    const t = h / 6.5 + noise(x / 34, z / 34, 607) * 1.4, f = t - Math.floor(t), step = (ss(0.55, 0.9, f) - f) * 6.5 * 0.55 * ss(0.45, 0.62, noise(x / 60, z / 60, 609));      // here and there a cliff, and a ledge above it
    return k * ((r1 * r1 - 0.42) * 8.5 + (r2 - 0.5) * 1.7 + step);
  }
  // the ground as it is walked: the land, shaped by the kind of country and by what stands on it, with shallow fords where a path crosses water
  function wild(x, z) {
    let h = land(x, z);
    { const c = crags(x, z, h); if (c) { const d = path(x, z); h += c * (d < 7 ? ss(2, 7, d) : 1); } }
    // the sea, and any other water that is more than a wade, is deep: what lay a little under the surface lies far under it (the river keeps its bed)
    { const d = WATER_Y - 0.72 - h; if (d > 0) { const w = R.at(x, z, W2)[COAST], k = lerp(4.2, 7.4, ss(0.3, 0.8, w)) * ss(7, 16, riverDist(x, z)); if (k > 0) h -= d * k + ss(0.25, 0.9, d) * k * 0.30 * (noise(x / 13, z / 13, 621) - 0.55 + 0.4 * (noise(x / 5.2, z / 5.2, 623) - 0.5)); } }
    const g = gorge(x, z); if (g > 0) h -= g * Math.min(13, Math.max(0, h + 1.1));
    const fen = marsh(x, z); if (fen > 0) h = lerp(h, WATER_Y + 0.16 + (noise(x / 4.6, z / 4.6, 171) - 0.5) * 0.85, fen);
    const lk = lakeAt(Math.floor(x / LAKE), Math.floor(z / LAKE));      // a tarn, with an uneven shore
    if (lk) { const dx = x - lk.x, dz = z - lk.z; if (dx * dx + dz * dz < lk.r * lk.r * 2.8) { const a = Math.atan2(dz, dx), rr = lk.r * (1 + 0.2 * Math.sin(a * 3 + lk.turn) + 0.12 * Math.sin(a * 5 - lk.turn * 2)); const far = Math.hypot(dx, dz); h = lerp(h, Math.min(h, WATER_Y - 1.0), 1 - ss(rr * 0.72, rr * 1.2, far)); h = lerp(h, Math.min(h, WATER_Y - 2.4 - lk.r * 0.12 + 1.1 * (noise(x / 6, z / 6, 625) - 0.5)), 1 - ss(rr * 0.30, rr * 0.94, far)); } }
    const p = cellOf(x, z);
    if (p) {
      const t = terrace(x, z, p); if (t > 0) { const s = h / 1.1, f = Math.floor(s); h = lerp(h, (f + ss(0.72, 1.0, s - f)) * 1.1, t); }
      const d = Math.hypot(x - p.x, z - p.z); if (d < p.r * 1.75) h = lerp(h, p.y, 1 - ss(p.r * 0.95, p.r * 1.75, d));
    }
    const q = secretAt(Math.floor(x / SECRET), Math.floor(z / SECRET));
    if (q) {
      const d = Math.hypot(x - q.x, z - q.z);
      if (q.kind === 'hollow' && d < 36) { h = lerp(h, q.y, 1 - ss(14, 20, d)); h += 9.5 * ss(15, 21, d) * (1 - ss(25, 35, d)) * ss(0.16, 0.36, turned(x, z, q)) * (0.85 + 0.3 * noise(x / 4, z / 4, 173)); if (turned(x, z, q) < 0.3 && d < 34) h = lerp(h, q.y, (1 - ss(0.14, 0.3, turned(x, z, q))) * (1 - ss(24, 34, d))); }
      else if (q.kind === 'isle' && d < 24) { const pool = 1 - ss(16, 23, d); h = lerp(h, -3.6, pool); if (d < 10) h = lerp(h, 0.55, 1 - ss(5.5, 9.5, d)); if (turned(x, z, q) < 0.2) h = Math.max(h, lerp(h, WATER_Y - 0.12, 1 - ss(0.1, 0.2, turned(x, z, q)))); }      // (stepping shallows, on one side only)
      else if (q.kind === 'stones' && d < 16) h = lerp(h, q.y, 1 - ss(9, 16, d));
    }
    const e = eyrieAt(Math.floor(x / EYRIE), Math.floor(z / EYRIE));
    if (e) { const d = Math.hypot(x - e.x, z - e.z); if (d < 13) h = lerp(h, e.y, 1 - ss(7, 13, d)); }
    h = bowl(x, z, h); if (tide) h = tide.ground(x, z, h);
    if (h < WATER_Y + 0.02) { const d = path(x, z); if (d < 3.4 && h > WATER_Y - 2.6) h = lerp(h, WATER_Y - 0.1, (1 - ss(1.6, 3.4, d)) * ss(-2.6, -1.7, h - WATER_Y)); }      // (no causeway over the deeps: they are swum)
    return h;
  }
  // how much of the answer at a point is the wild country's: 0 in the valley's square, 1 well away from it
  const weight = (x, z) => { const d = beyondBy(x, z); return d <= 0 ? 0 : d >= BLEND ? 1 : ss(0, BLEND, d); };
  function height(x, z, worn = true) {
    let h = natural(x, z, worn);
    // a great place has level ground about it, and the gate a pool
    const mk = markOf(x, z); if (mk) { const d = Math.hypot(x - mk.x, z - mk.z); if (d < 29) { h = lerp(h, mk.y, 1 - ss(17, 29, d)); if (mk.kind === 'gate' && d < 14) h = lerp(h, WATER_Y - 0.75, 1 - ss(9, 14, d)); } }
    // a town or a castle stands on ground made level for it
    const g = greatOf(x, z); if (g) { const d = Math.hypot(x - g.x, z - g.z); if (g.kind === 'city') { if (d < g.r + 52) { h = lerp(h, g.y, 1 - ss(g.r + 2, g.r + 52, d)); if (d < g.r) { const a = g.turn * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), dx = x - g.x, dz = z - g.z; h = cityGround(dx * c - dz * s, dx * s + dz * c, h); } } } else if (d < g.r + 26) h = lerp(h, g.y, 1 - ss(g.r + 3, g.r + 26, d)); }
    const cm = commOf(x, z); if (cm) { const d = Math.hypot(x - cm.x, z - cm.z); if (d < cm.r + 22) h = lerp(h, cm.y, 1 - ss(cm.r + 1, cm.r + 22, d)); }
    for (const q of holds) { const dx = x - q.x; if (dx > q.r + PLOT || dx < -q.r - PLOT) continue; const d = Math.hypot(dx, z - q.z); if (d < q.r + PLOT) h = lerp(h, q.y, 1 - ss(q.r, q.r + PLOT, d)); }
    return h;
  }
  function natural(x, z, worn = true) {
    const w = weight(x, z);
    if (w >= 1) return wild(x, z);
    if (w <= 0) return homeHeight(x, z, worn);
    let h = lerp(homeHeight(x, z, worn), wild(x, z), w);
    // where the valley's hills give way to the country's, what is built there still stands level: at the height its own middle comes to
    const level = (q, r0, r1) => { if (!q) return; const d = Math.hypot(x - q.x, z - q.z); if (d < r1) h = lerp(h, lerp(homeHeight(q.x, q.z, worn), q.y, weight(q.x, q.z)), 1 - ss(r0, r1, d)); };
    const c = cellOf(x, z); if (c) level(c, c.r * 0.95, c.r * 1.75);
    level(eyrieAt(Math.floor(x / EYRIE), Math.floor(z / EYRIE)), 7, 13);
    const s = secretAt(Math.floor(x / SECRET), Math.floor(z / SECRET)); if (s?.kind === 'stones') level(s, 9, 16);
    return tide ? tide.ground(x, z, h) : h;
  }

  // ---------------------------------------------------------------- what grows and what lies where
  // how thickly the trees stand: the old forest is nearly all wood, the moor and the sand hardly any
  const woodland = (x, z) => { { const t = tide?.wood(x, z); if (t != null) return t; } const q = inMonk(x, z); if (q && q.d < 74) return q.d < 42 || (q.lz > 0 && Math.abs(q.lx) < 9) ? 0 : 0.55 * (1 - ss(62, 74, q.d)) + (q.d > 62 ? woodland0(x, z) * ss(62, 74, q.d) : 0); return woodland0(x, z); }, woodland0 = (x, z) => { const w = R.at(x, z, W2), f = ss(0.46, 0.60, fbm(x / 145, z / 145, 103)); return clamp(f * (1 - w[DUNES] - w[MOOR] * 0.95 - w[EMBER] * 0.7 - w[COAST] * 0.6 - w[SNOW] * 0.3) + w[FOREST] * 0.9, 0, 1); };
  const wood = (x, z) => WOODS[Math.min(WOODS.length - 1, Math.floor(clamp((noise(x / 265, z / 265, 107) - 0.18) / 0.64, 0, 0.999) * WOODS.length))];
  // patches of grain in the open low country, in long strips
  const fields = (x, z) => ss(0.70, 0.76, noise(x / 74 + 5, z / 74, 109)) * (1 - woodland(x, z)) * (1 - ss(0.04, 0.3, mount(x, z))) * (1 - bare(x, z)) * (1 - R.at(x, z, W2)[KARST]);

  // the trodden floor of a cave
  const den = (x, z) => { const p = markAt(Math.floor(x / MARK), Math.floor(z / MARK)); if (!p || p.kind !== 'cave') return 0; const d = Math.hypot(x - p.x, z - p.z); if (d > 14) return 0; const a = p.turn * Math.PI / 4, along = (x - p.x) * Math.sin(a) + (z - p.z) * Math.cos(a), off = Math.abs((x - p.x) * Math.cos(a) - (z - p.z) * Math.sin(a)); return Math.max(1 - ss(5.0, 6.6, d), along > 0 ? (1 - ss(1.3, 2.6, off)) * (1 - ss(8.5, 11, along)) : 0); };
  function color(x, z, y, ny) {
    const n1 = noise(x * 0.16 + 40, z * 0.16, 113), n2 = noise(x * 0.9, z * 0.9 + 9, 127), n3 = noise(x * 0.05 + 12, z * 0.05 + 44, 131);
    let c = mix3([0.27, 0.38, 0.17], [0.41, 0.48, 0.21], n1);
    c = mix3(c, [0.56, 0.53, 0.31], ss(0.55, 0.85, noise(x * 0.033 + 90, z * 0.033 + 20, 137)) * 0.8);
    c = mix3(c, [0.18, 0.29, 0.17], n2 * 0.3);
    const f = woodland(x, z); if (f > 0.01) c = mix3(c, mix3(FLOOR[wood(x, z)], [0.30, 0.26, 0.17], n2 * 0.5), f * 0.82);
    const fl = flowers(x, z) * (1 - f); if (fl > 0.02) c = mix3(c, [[0.78, 0.68, 0.16], [0.66, 0.16, 0.12], [0.45, 0.34, 0.62]][bloom(x, z)], fl * ss(0.42, 0.66, noise(x * 0.55, z * 0.55, 141)) * 0.85);
    const fen = marsh(x, z); if (fen > 0.01) c = mix3(c, mix3([0.20, 0.27, 0.15], [0.33, 0.34, 0.17], n2), fen * 0.85);
    const hot = sulfur(x, z); if (hot > 0.01) c = mix3(c, mix3(mix3([0.66, 0.56, 0.32], [0.84, 0.80, 0.68], n1), [0.56, 0.30, 0.16], ss(0.55, 0.8, noise(x * 0.08, z * 0.08, 143))), hot * 0.92);
    const step = terrace(x, z, cellOf(x, z)); if (step > 0.01) { const s = land(x, z) / 1.1, fr = s - Math.floor(s); c = mix3(c, fr > 0.7 ? [0.44, 0.37, 0.24] : mix3([0.30, 0.52, 0.20], [0.56, 0.62, 0.24], noise(x / 13, z / 13, 147)), step * 0.9); }
    const sown = fields(x, z); if (sown > 0.01) { const strip = Math.abs((((x + z * 0.35) / 3.1) % 1 + 1) % 1 - 0.5) < 0.34 ? 1 : 0.35; c = mix3(c, mix3([0.62, 0.52, 0.22], [0.74, 0.65, 0.30], n2), sown * strip); }
    const w = R.at(x, z, W), sandy = Math.min(1, w[COAST] + w[DUNES]); R.tint(x, z, y, c, w, n1, n2);
    const d = path(x, z); if (d < 2.6) c = mix3(c, mix3(mix3([0.56, 0.49, 0.37], [0.47, 0.40, 0.30], n2), [0.50, 0.53, 0.60], w[SNOW]), (1 - ss(1.0, 2.2, d)) * 0.92 * (1 - sandy * 0.6));
    c = mix3(mix3(mix3([0.46, 0.42, 0.32], [0.56, 0.51, 0.39], n2), mix3([0.70, 0.60, 0.42], [0.80, 0.70, 0.50], n2), sandy), c, ss(WATER_Y + 0.1, WATER_Y + 0.75 + n2 * 0.4, y));
    c = mix3(mix3(mix3([0.36, 0.38, 0.31], [0.55, 0.54, 0.44], n2), mix3([0.62, 0.55, 0.40], [0.74, 0.66, 0.48], n2), sandy), c, ss(WATER_Y - 0.2, WATER_Y + 0.2, y));
    c = mix3(mix3([0.44, 0.36, 0.25], [0.52, 0.45, 0.31], n2), c, ss(0.62, 0.80, ny));
    const rock = mix3(mix3([0.43, 0.43, 0.45], [0.61, 0.58, 0.53], n1 * 0.6 + n2 * 0.4), [0.20, 0.16, 0.15], w[EMBER]);
    c = mix3(rock, c, Math.max(ss(0.52, 0.68, ny), 1 - ss(17, 30, y + n3 * 8)));
    c = mix3(c, [0.80, 0.86, 0.95], Math.max(snowLine(y, w, n3) * Math.max(w[SNOW], ss(0.56, 0.86, ny + (n1 - 0.5) * 0.35)), ss(0.45, 0.85, w[SNOW])) * (d < 2.2 ? 0.45 : 1) * (1 - den(x, z)));
    { const g = lushAt(x, z); if (g > 0) { const moss = mix3(mix3([0.245, 0.335, 0.135], [0.37, 0.43, 0.185], n1), [0.18, 0.27, 0.11], n2 * 0.6), way = 1 - ss(0.4, 1.4, d); c = mix3(c, mix3(moss, mix3([0.60, 0.55, 0.45], [0.52, 0.47, 0.38], n2), way), g * ss(0.50, 0.72, ny)); } }
    const lair = den(x, z); if (lair > 0) c = mix3(c, mix3([0.40, 0.34, 0.26], [0.33, 0.28, 0.22], n2), lair);
    return c;
  }
  // [earth, rock, pebbles, forest floor] for the close ground (the shader picks the surface by these)
  function kind(x, z, y, ny) {
    const n2 = noise(x * 0.9, z * 0.9 + 9, 127), n3 = noise(x * 0.05 + 12, z * 0.05 + 44, 131), sea = R.at(x, z, W)[COAST] * ss(-0.9, -1.8, y), bed = (1 - ss(WATER_Y - 0.05, WATER_Y + 0.35, y)) * (1 - 0.9 * sea), road = 1 - ss(1.0, 2.2, path(x, z)), bank = 1 - ss(WATER_Y + 0.3, WATER_Y + 0.85, y);
    const w = R.at(x, z, W), soft = Math.min(1, w[DUNES] + w[COAST] * (1 - ss(1.2, 2.2, y)));
    const earth = Math.max(road, bank * 0.7, (1 - ss(0.62, 0.8, ny)) * 0.9, fields(x, z) * 0.45, sulfur(x, z) * 0.95, soft * 0.9, w[SNOW] * 0.55, w[FOREST] * 0.35, w[EMBER] * 0.7, den(x, z)), rock = 1 - Math.max(ss(0.52, 0.68, ny), 1 - ss(17, 30, y + n3 * 6)) * (1 - ss(32, 44, y + n3 * 8));
    const green = lushAt(x, z); if (green > 0) return [Math.max(road, earth * (1 - green)), rock * (1 - green * ss(0.5, 0.7, ny)), 0, Math.max(0, green * 0.35 * n2)];
    return [earth * (1 - bed), rock * (1 - bed), Math.max(bed, bank * ss(0.45, 0.75, n2) * 0.8), woodland(x, z) * 0.9 * (1 - rock) * (1 - road) * (1 - w[SNOW])];
  }

  // what kind of country a point is in: the number of the greatest part, and every part
  const country = R.main, parts = R.at;
  { const P0 = new Float32Array(NR), t = createIsle({ S, hash, noise, wild, coast: (x, z) => { R1.at(x, z, P0); return P0[COAST]; }, beyondBy, riverDist, allNear, byGreat, greatOf, WATER_Y }); t.seek(); tide = t; }
  return { tide, monastery, lushAt, city: citySite, country, parts, seed: S, height, wild, land, weight, color, kind, mount, woodland, wood, fields, path, placeAt, placesNear, allNear, secretAt, eyrieAt, greatAt, greatOf, commAt, commOf, snowy, trailAt, trailPoint, built, lakeAt, markAt, marksNear, clear, holds, held, natural, cellOf, noise, flowers, bloom, marsh, sulfur, gorge, terrace };
}
