// The map of the valley, for the corner of the screen and for the journal: shaded ground, a veil over what has not
// been walked yet, a named mark for each place worth knowing, and the wayfarer's own mark.
import { N, OUT, WATER_Y, heightAt, riverX, POND, POND2, HILLS, LAND as VALLEY } from './geo.js';

const T = N + 2 * OUT, G = 60, CELL = N / G;                                             // the veil is kept on a coarse grid
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PAL = {                                                           // ground low, ground high, water, shore, road, wood: the colours of a printed map on old paper
  spring: [[176, 188, 132], [226, 214, 168], [96, 140, 172], [70, 104, 128], [244, 232, 198], [92, 132, 88]],
  summer: [[158, 180, 116], [220, 208, 156], [86, 134, 170], [62, 98, 124], [242, 230, 194], [76, 120, 78]],
  autumn: [[196, 180, 116], [232, 210, 160], [92, 132, 160], [70, 98, 118], [244, 230, 196], [176, 104, 58]],
  winter: [[222, 224, 216], [244, 242, 234], [158, 186, 204], [120, 148, 168], [232, 224, 208], [128, 150, 138]],
};
export const KIND = {                                                   // how each kind of place is drawn and named in the key
  shrine: 'Shrine', keeper: 'The Keeper', house: 'House', store: 'Storehouse', tower: 'Watchtower', bridge: 'Bridge', bellhouse: 'Bell house', pool: 'The pool',
  field: 'Rice field', workshop: 'Workshop', market: 'Market', school: 'School', mill: 'Mill',
  sign: 'Carpenter\u2019s mark', pearl: 'Pearl', knot: 'Hush-knot', person: 'Someone waiting', pin: 'Pointed out', way: 'Your mark', gate: 'Far road',
  place: 'Old place', rumour: 'Heard of', dig: 'Something buried', menace: 'A menace', curio: 'By the way',
};

// the lie of the land, named once the ground there is known
const NM = VALLEY ? VALLEY.names : { pond1: 'Lantern Pond', pond2: 'Reed Pond', hill1: 'West Hill', hill2: 'East Hill', river: 'The Kawa' };      // another valley has names of its own
const LAND = [[NM.pond1, POND.x, POND.z + POND.r + 3.5], [NM.pond2, POND2.x, POND2.z + POND2.r + 3.5], [NM.hill1, HILLS[0][0], HILLS[0][1] + 5], [NM.hill2, HILLS[1][0], HILLS[1][1] + 5], [NM.river, riverX(N * 0.40) + 1, N * 0.40], ['Old Road', N * (VALLEY ? VALLEY.geo.road : 0.62) - 2.4, N * 0.93]];

export function createMap({ solid, roadDist }) {
  const M = { fog: new Float32Array(G * G), trod: new Uint8Array(G * G), key: '', base: null, dirty: true };      // fog: what has been seen; trod: where the wayfarer has actually been
  const VW = G * 6, canvas = (w) => { const c = document.createElement('canvas'); c.width = c.height = w; return c; }, veil = canvas(VW), dim = canvas(G), pale = canvas(G); let veilKey = -1, seen = 0;

  // ---- the ground, drawn once per season: height tints, light from the north-west, water, roads, woods
  M.paint = (season) => {
    if (season === M.key && M.base) return M.base;
    const R = 1.5, W = Math.round(T * R), cv = document.createElement('canvas'); cv.width = cv.height = W; const c = cv.getContext('2d'), im = c.createImageData(W, W), P = PAL[season] || PAL.spring, hs = new Float32Array((W + 1) * (W + 1));
    for (let j = 0; j <= W; j++) for (let i = 0; i <= W; i++) hs[i + j * (W + 1)] = heightAt(i / R - OUT, j / R - OUT);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const h = hs[i + j * (W + 1)], o = (i + j * W) * 4, x = (i + 0.5) / R - OUT, z = (j + 0.5) / R - OUT, past = Math.max(-x, -z, x - N, z - N, 0); let col;
      if (h < WATER_Y) { const d = clamp((WATER_Y - h) / 1.2, 0, 1); col = [P[2][0] - d * 14, P[2][1] - d * 12, P[2][2] - d * 6]; if (WATER_Y - h < 0.14) col = col.map(v => v * 0.6); else if (j % 5 === 0 && (i + ((j / 5) | 0) * 7) % 13 < 5) col = col.map(v => v + 24); }      // an inked bank, and short strokes for the ripples
      else {
        const t = clamp(h / 6, 0, 1), dx = hs[i + 1 + j * (W + 1)] - h, dz = hs[i + (j + 1) * (W + 1)] - h, lit = clamp(1 + (dx + dz) * 0.5, 0.86, 1.1), shore = clamp(1 - (h - WATER_Y) / 0.35, 0, 1);
        col = [0, 1, 2].map(k => (P[0][k] + (P[1][k] - P[0][k]) * t) * lit);
        if (past <= 0 && solid(Math.floor(x), Math.floor(z))) { const w = ((i * 7 + j * 13) % 5 < 2) ? 0.8 : 0.5; col = col.map((v, k) => v + (P[5][k] - v) * w); }       // woods and thickets, stippled
        { const rd = roadDist(x, z); if (rd < 1.1) col = rd > 0.72 ? [156, 124, 80] : P[4]; }
        if (shore > 0) col = col.map((v, k) => v + (P[3][k] - v) * shore * 0.55);
        { const a = Math.floor(h / 0.9), b2 = Math.floor(hs[i + 1 + j * (W + 1)] / 0.9), c2 = Math.floor(hs[i + (j + 1) * (W + 1)] / 0.9); if (a !== b2 || a !== c2) { const k = Math.max(a, b2, c2) % 4 === 0 ? 0.5 : 0.24; col = col.map((v, q) => v + ([118, 84, 44][q] - v) * k); } }      // contour lines every 0.9 m of height, every fourth one heavier
      }
      if (past > 0 && !M.world) { const f = 1 - 0.30 * Math.min(1, past / 6) - 0.25 * clamp((past - OUT + 5) / 5, 0, 1); col = col.map((v, q) => v + ([208, 190, 150][q] - v) * Math.min(1, (1 - f) * 1.5)); }      // the wild margin: the print fades into bare paper, past the last field
      const gr = ((((i * 73856093) ^ (j * 19349663)) >>> 0) % 9) - 4; im.data[o] = col[0] + gr; im.data[o + 1] = col[1] + gr; im.data[o + 2] = col[2] + gr; im.data[o + 3] = M.world ? 255 * (1 - clamp((past - 8) / (OUT - 8), 0, 1)) : 255;      // (the grain of the paper)
    }
    c.putImageData(im, 0, 0); M.base = cv; M.key = season; return cv;
  };

  // ---- the veil: ground becomes known as it is walked
  M.reveal = (x, z, r = 21) => {
    const i0 = Math.max(0, Math.floor((x - r - 5) / CELL)), i1 = Math.min(G - 1, Math.floor((x + r + 5) / CELL)), j0 = Math.max(0, Math.floor((z - r - 5) / CELL)), j1 = Math.min(G - 1, Math.floor((z + r + 5) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - z), v = clamp(1 - (d - r) / 5, 0, 1), k = i + j * G; if (v > M.fog[k]) { M.fog[k] = v; seen++; } }
  };
  // ground stepped on: a narrow way, which is what has been walked and not merely looked over
  M.tread = (x, z, r = 4.5) => { for (let j = Math.max(0, Math.floor((z - r) / CELL)); j <= Math.min(G - 1, Math.floor((z + r) / CELL)); j++) for (let i = Math.max(0, Math.floor((x - r) / CELL)); i <= Math.min(G - 1, Math.floor((x + r) / CELL)); i++) if (!M.trod[i + j * G] && Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - z) <= r) { M.trod[i + j * G] = 1; seen++; } };
  M.walked = (x, z) => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); return i >= 0 && j >= 0 && i < G && j < G && !!M.trod[i + j * G]; };
  M.trodShare = () => { let n = 0; for (let k = 0; k < G * G; k++) n += M.trod[k]; return n / (G * G); };
  M.known = (x, z) => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); return i >= 0 && j >= 0 && i < G && j < G && M.fog[i + j * G] > 0.35; };
  M.revealAll = () => { M.fog.fill(1); seen++; };
  M.share = () => { let n = 0; for (let k = 0; k < G * G; k++) if (M.fog[k] > 0.5) n++; return n / (G * G); };
  const veilCanvas = () => {
    if (veilKey === seen) return veil; veilKey = seen;
    const layer = (cv, paint) => { const c = cv.getContext('2d'), im = c.createImageData(G, G); for (let k = 0; k < G * G; k++) { const [r, g, b, a] = paint(k); im.data[k * 4] = r; im.data[k * 4 + 1] = g; im.data[k * 4 + 2] = b; im.data[k * 4 + 3] = a; } c.putImageData(im, 0, 0); };
    layer(dim, (k) => [66, 62, 78, Math.round((1 - M.fog[k]) * 222)]);                        // never seen: inked over
    layer(pale, (k) => [228, 212, 172, Math.round(M.fog[k] * (M.trod[k] ? 0 : 1) * 108)]);      // seen from a way off, not yet walked: paper laid over it
    const c = veil.getContext('2d'); c.clearRect(0, 0, VW, VW); c.imageSmoothingEnabled = true; c.drawImage(dim, 0, 0, VW, VW);
    c.save(); c.globalCompositeOperation = 'source-atop'; c.strokeStyle = 'rgba(236,222,190,.20)'; c.lineWidth = 1.4; c.beginPath(); for (let d = -VW; d < VW; d += 9) { c.moveTo(d, VW); c.lineTo(d + VW, 0); } c.stroke(); c.restore();      // hatched, so that it reads as unknown and not as night
    c.drawImage(pale, 0, 0, VW, VW);
    c.save(); c.globalCompositeOperation = 'destination-out'; const E = VW * 0.06; for (const [x0, y0, x1, y1, x, y, w, h] of [[0, 0, E, 0, 0, 0, E, VW], [VW, 0, VW - E, 0, VW - E, 0, E, VW], [0, 0, 0, E, 0, 0, VW, E], [0, VW, 0, VW - E, 0, VW - E, VW, E]]) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x, y, w, h); } c.restore();      // (the ink thins out at the edge of the sheet instead of stopping at a ruled line)
    return veil;
  };
  const pack = (on) => { let s = ''; for (let k = 0; k < G * G; k += 6) { let v = 0; for (let b = 0; b < 6; b++) if (on(k + b)) v |= 1 << b; s += String.fromCharCode(48 + v); } return s; };
  M.save = () => pack((k) => M.fog[k] > 0.5) + pack((k) => M.trod[k]);
  M.load = (s) => { M.fog.fill(0); M.trod.fill(0); if (typeof s === 'string') for (let k = 0; k < G * G; k++) { const at = Math.floor(k / 6), v = s.charCodeAt(at) - 48, w = s.charCodeAt(G * G / 6 + at) - 48; if (v > 0 && (v >> (k % 6)) & 1) M.fog[k] = 1; if (w > 0 && (w >> (k % 6)) & 1) M.trod[k] = 1; } seen++; };

  // ---- marks
  const icon = (c, kind, x, y, s, m) => {
    const col = m.c || (kind === 'shrine' ? '#c8432a' : '#fbf1dc'); c.save(); c.translate(x, y); c.lineJoin = c.lineCap = 'round'; c.lineWidth = Math.max(1.2, s * 0.2); c.strokeStyle = 'rgba(18,24,22,.9)'; c.fillStyle = col;
    const fs = () => { c.fill(); c.stroke(); };
    if (kind === 'shrine') {                                              // a gate: two posts, a lintel and a rail
      c.lineWidth = s * 0.56; c.strokeStyle = 'rgba(18,24,22,.9)'; const gate = () => { c.beginPath(); c.moveTo(-s * 0.62, s * 0.95); c.lineTo(-s * 0.5, -s * 0.5); c.moveTo(s * 0.62, s * 0.95); c.lineTo(s * 0.5, -s * 0.5); c.moveTo(-s * 1.05, -s * 0.62); c.lineTo(s * 1.05, -s * 0.62); c.moveTo(-s * 0.7, -s * 0.08); c.lineTo(s * 0.7, -s * 0.08); c.stroke(); };
      gate(); c.lineWidth = s * 0.3; c.strokeStyle = col; gate();
    } else if (kind === 'keeper' || kind === 'person') { c.beginPath(); c.arc(0, -s * 0.45, s * 0.42, 0, 6.2832); fs(); c.beginPath(); c.moveTo(-s * 0.7, s * 0.95); c.quadraticCurveTo(0, -s * 0.5, s * 0.7, s * 0.95); c.closePath(); fs(); }
    else if (kind === 'house' || kind === 'store') { c.beginPath(); c.moveTo(-s * 0.9, -s * 0.05); c.lineTo(0, -s * 0.85); c.lineTo(s * 0.9, -s * 0.05); c.lineTo(s * 0.62, -s * 0.05); c.lineTo(s * 0.62, s * 0.75); c.lineTo(-s * 0.62, s * 0.75); c.lineTo(-s * 0.62, -s * 0.05); c.closePath(); fs(); if (kind === 'store') { c.beginPath(); c.moveTo(-s * 0.62, s * 0.35); c.lineTo(s * 0.62, s * 0.35); c.stroke(); } }
    else if (kind === 'tower') { c.beginPath(); c.rect(-s * 0.4, -s * 0.9, s * 0.8, s * 1.75); fs(); c.beginPath(); c.moveTo(-s * 0.75, -s * 0.9); c.lineTo(s * 0.75, -s * 0.9); c.stroke(); }
    else if (kind === 'bridge') { c.lineWidth = s * 0.62; c.beginPath(); c.arc(0, s * 0.9, s * 1.1, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); c.strokeStyle = col; c.lineWidth = s * 0.34; c.stroke(); }
    else if (kind === 'bellhouse' || kind === 'pool') { c.beginPath(); c.moveTo(-s * 0.8, s * 0.7); c.quadraticCurveTo(-s * 0.7, -s * 0.9, 0, -s * 0.9); c.quadraticCurveTo(s * 0.7, -s * 0.9, s * 0.8, s * 0.7); c.closePath(); fs(); c.beginPath(); c.arc(0, s * 0.82, s * 0.2, 0, 6.2832); fs(); }
    else if (kind === 'sign') { c.beginPath(); c.rect(-s * 0.7, -s * 0.8, s * 1.4, s * 0.9); fs(); c.beginPath(); c.moveTo(0, s * 0.1); c.lineTo(0, s * 0.95); c.stroke(); }
    else if (kind === 'knot') { c.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.2832, r = k % 2 ? s * 0.4 : s * 0.95; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); fs(); }
    else if (kind === 'way') { c.beginPath(); c.moveTo(-s * 0.45, s); c.lineTo(-s * 0.45, -s); c.stroke(); c.beginPath(); c.moveTo(-s * 0.45, -s); c.lineTo(s * 0.9, -s * 0.5); c.lineTo(-s * 0.45, 0); c.closePath(); fs(); }
    else if (kind === 'pin' || kind === 'gate') { c.beginPath(); c.moveTo(0, -s * 1.1); c.lineTo(s * 0.8, 0); c.lineTo(0, s * 1.1); c.lineTo(-s * 0.8, 0); c.closePath(); fs(); }
    // the old places (js/sites.js), each with a sign of its own
    else if (kind === 'beacon') { c.beginPath(); c.moveTo(-s * 0.75, s * 0.95); c.lineTo(-s * 0.3, s * 0.3); c.lineTo(s * 0.3, s * 0.3); c.lineTo(s * 0.75, s * 0.95); c.stroke(); c.beginPath(); c.moveTo(0, -s * 1.1); c.quadraticCurveTo(s * 0.95, -s * 0.1, 0, s * 0.4); c.quadraticCurveTo(-s * 0.95, -s * 0.1, 0, -s * 1.1); fs(); }
    else if (kind === 'teahouse') { c.beginPath(); c.moveTo(-s * 0.85, -s * 0.15); c.lineTo(s * 0.85, -s * 0.15); c.quadraticCurveTo(s * 0.75, s * 0.9, 0, s * 0.9); c.quadraticCurveTo(-s * 0.75, s * 0.9, -s * 0.85, -s * 0.15); fs(); c.strokeStyle = col; c.lineWidth = Math.max(1, s * 0.16); for (const x of [-0.3, 0.3]) { c.beginPath(); c.moveTo(x * s, -s * 0.45); c.quadraticCurveTo((x + 0.22) * s, -s * 0.75, x * s, -s * 1.05); c.stroke(); } }
    else if (kind === 'spring') { c.beginPath(); c.ellipse(0, s * 0.5, s * 0.95, s * 0.45, 0, 0, 6.2832); fs(); c.lineWidth = Math.max(1, s * 0.17); c.strokeStyle = col; for (const x of [-0.45, 0, 0.45]) { c.beginPath(); c.moveTo(x * s, -s * 0.2); c.quadraticCurveTo((x + 0.24) * s, -s * 0.55, x * s, -s * 0.9); c.stroke(); } }
    else if (kind === 'kiln') { c.beginPath(); c.moveTo(-s * 0.9, s * 0.8); c.lineTo(-s * 0.9, s * 0.1); c.quadraticCurveTo(-s * 0.9, -s * 0.85, 0, -s * 0.85); c.quadraticCurveTo(s * 0.9, -s * 0.85, s * 0.9, s * 0.1); c.lineTo(s * 0.9, s * 0.8); c.closePath(); fs(); c.fillStyle = 'rgba(18,24,22,.9)'; c.beginPath(); c.arc(0, s * 0.8, s * 0.36, Math.PI, 0); c.fill(); }
    else if (kind === 'stones') { for (const [x, h] of [[-0.62, 0.9], [0, 1.5], [0.62, 1.1]]) { c.beginPath(); c.moveTo((x - 0.2) * s, s * 0.8); c.lineTo((x - 0.16) * s, (0.8 - h) * s); c.lineTo((x + 0.16) * s, (0.8 - h) * s); c.lineTo((x + 0.2) * s, s * 0.8); c.closePath(); fs(); } }
    else if (kind === 'tree') { c.beginPath(); c.moveTo(0, s * 0.95); c.lineTo(0, 0); c.stroke(); c.beginPath(); c.arc(0, -s * 0.25, s * 0.78, 0, 6.2832); fs(); }
    else if (kind === 'jizo') { for (const x of [-0.55, 0.55]) { c.beginPath(); c.arc(x * s, -s * 0.4, s * 0.3, 0, 6.2832); fs(); c.beginPath(); c.moveTo((x - 0.36) * s, s * 0.9); c.quadraticCurveTo(x * s, -s * 0.35, (x + 0.36) * s, s * 0.9); c.closePath(); fs(); } }
    else if (kind === 'pier') { c.beginPath(); c.moveTo(-s * 0.55, -s * 0.1); c.lineTo(-s * 0.55, s * 0.9); c.moveTo(s * 0.55, -s * 0.1); c.lineTo(s * 0.55, s * 0.9); c.stroke(); c.beginPath(); c.rect(-s * 0.95, -s * 0.45, s * 1.9, s * 0.42); fs(); }
    else if (kind === 'mine') { c.beginPath(); c.moveTo(-s * 0.85, s * 0.85); c.lineTo(-s * 0.85, -s * 0.1); c.quadraticCurveTo(-s * 0.85, -s * 0.9, 0, -s * 0.9); c.quadraticCurveTo(s * 0.85, -s * 0.9, s * 0.85, -s * 0.1); c.lineTo(s * 0.85, s * 0.85); c.closePath(); fs(); c.fillStyle = 'rgba(18,24,22,.92)'; c.beginPath(); c.moveTo(-s * 0.42, s * 0.85); c.lineTo(-s * 0.42, 0); c.quadraticCurveTo(0, -s * 0.6, s * 0.42, 0); c.lineTo(s * 0.42, s * 0.85); c.closePath(); c.fill(); }
    else if (kind === 'graves') { c.beginPath(); c.moveTo(-s * 0.5, s * 0.7); c.lineTo(-s * 0.5, -s * 0.4); c.quadraticCurveTo(-s * 0.5, -s * 0.95, 0, -s * 0.95); c.quadraticCurveTo(s * 0.5, -s * 0.95, s * 0.5, -s * 0.4); c.lineTo(s * 0.5, s * 0.7); c.closePath(); fs(); c.beginPath(); c.rect(-s * 0.85, s * 0.6, s * 1.7, s * 0.3); fs(); }
    else if (kind === 'rumour') { c.beginPath(); c.arc(0, 0, s * 0.9, 0, 6.2832); c.fillStyle = 'rgba(20,28,25,.82)'; c.fill(); c.strokeStyle = col; c.lineWidth = Math.max(1.2, s * 0.16); c.setLineDash([s * 0.3, s * 0.22]); c.stroke(); c.setLineDash([]); c.fillStyle = col; c.font = `700 ${Math.round(s * 1.35)}px ui-rounded, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 0, s * 0.08); }
    else if (kind === 'curio') { c.beginPath(); c.moveTo(0, -s * 0.8); c.lineTo(s * 0.62, 0); c.lineTo(0, s * 0.8); c.lineTo(-s * 0.62, 0); c.closePath(); fs(); }      // a small lozenge
    else if (kind === 'menace') { c.beginPath(); c.moveTo(0, -s * 1.05); c.quadraticCurveTo(s * 0.95, -s * 0.9, s * 0.8, s * 0.1); c.quadraticCurveTo(s * 0.6, s * 1.0, 0, s * 1.1); c.quadraticCurveTo(-s * 0.6, s * 1.0, -s * 0.8, s * 0.1); c.quadraticCurveTo(-s * 0.95, -s * 0.9, 0, -s * 1.05); fs(); c.fillStyle = 'rgba(18,24,22,.92)'; for (const x of [-0.36, 0.36]) { c.beginPath(); c.ellipse(x * s, -s * 0.1, s * 0.2, s * 0.09, x > 0 ? -0.25 : 0.25, 0, 6.2832); c.fill(); } }      // a mask
    else if (kind === 'dig') { c.lineWidth = s * 0.5; c.beginPath(); c.moveTo(-s * 0.6, -s * 0.6); c.lineTo(s * 0.6, s * 0.6); c.moveTo(s * 0.6, -s * 0.6); c.lineTo(-s * 0.6, s * 0.6); c.stroke(); c.strokeStyle = col; c.lineWidth = s * 0.24; c.stroke(); }
    else { c.beginPath(); c.arc(0, 0, s * 0.55, 0, 6.2832); fs(); }           // pearl and anything else: a bead
    c.restore();
  };
  M.icon = icon; M.stamp = () => seen;      // (M.stamp: changes whenever something more is known)

  /* view: { cx, cz, zoom } (zoom 1 shows the whole valley). data: { season, hero, target, marks, people, way, sel }.
     opt: { mini: true } keeps far marks pinned to the rim and draws no names. Returns the marks as drawn, for picking. */
  M.draw = (cv, view, data, opt = {}) => {
    const c = cv.getContext('2d'), W = cv.width, k = W / N * view.zoom, ox = W / 2 - view.cx * k, oy = W / 2 - view.cz * k, u = W / 100, drawn = [];
    const X = (x) => x * k + ox, Y = (z) => z * k + oy;
    c.clearRect(0, 0, W, W); c.imageSmoothingEnabled = true; M.world?.draw(c, X, Y, k, W, data.season, opt); c.drawImage(M.paint(data.season), ox - OUT * k, oy - OUT * k, T * k, T * k);      // (the country beyond goes under the valley's own print)
    c.globalAlpha = opt.mini ? 0.62 : 1; c.drawImage(veilCanvas(), ox, oy, N * k, N * k); c.globalAlpha = 1;      // the corner map keeps unwalked ground readable
    if (!opt.mini) {
      c.font = `italic 600 ${Math.round(u * 3.1)}px "Kawabe Serif", Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      for (const [name, x, z] of LAND) if (M.known(x, z)) { c.lineWidth = u * 0.8; c.strokeStyle = 'rgba(246,232,203,.82)'; c.strokeText(name, X(x), Y(z)); c.fillStyle = 'rgba(34,40,58,.9)'; c.fillText(name, X(x), Y(z)); }
      if (data.trail && data.trail.length > 1) { c.fillStyle = 'rgba(166,50,27,.5)'; for (let i = 0; i < data.trail.length; i += 2) { c.beginPath(); c.arc(X(data.trail[i]), Y(data.trail[i + 1]), Math.max(1, u * 0.32), 0, 6.2832); c.fill(); } }
    }
    const way = data.marks.find(m => m.kind === 'way');
    if (way) { c.save(); c.setLineDash([u * 1.6, u * 1.6]); c.lineWidth = Math.max(1, u * (opt.mini ? 0.9 : 0.5)); c.strokeStyle = 'rgba(166,50,27,.9)'; c.beginPath(); c.moveTo(X(data.hero.x), Y(data.hero.z)); c.lineTo(X(way.x), Y(way.z)); c.stroke(); c.restore(); }
    if (data.people && !opt.mini && view.zoom > 1.3) { c.fillStyle = 'rgba(34,40,58,.72)'; for (const v of data.people) if (M.known(v.x, v.z)) { c.beginPath(); c.arc(X(v.x), Y(v.z), u * 0.45, 0, 6.2832); c.fill(); } }
    const size = (m) => u * (opt.mini ? 3.3 : 2.1) * (m.kind === 'shrine' ? 1.15 : m.kind === 'pearl' || m.kind === 'dig' ? 0.62 : m.kind === 'house' || m.kind === 'store' || m.kind === 'tower' ? 0.8 : 1);
    for (const m of data.marks) {
      if (!m.always && !M.known(m.x, m.z) && !M.world?.known(m.x, m.z)) continue;
      let x = X(m.x), y = Y(m.z), far = false;
      if (opt.mini) { const pad = u * 5; if (x < pad || y < pad || x > W - pad || y > W - pad) { if (!m.always || m.nopin) continue; x = clamp(x, pad, W - pad); y = clamp(y, pad, W - pad); far = true; } }
      else if (x < -20 || y < -20 || x > W + 20 || y > W + 20) continue;
      const s = size(m) * (far ? 0.7 : 1); c.globalAlpha = far ? 0.8 : 1; icon(c, m.kind, x, y, s, m); c.globalAlpha = 1; drawn.push({ m, x, y, s });
      if (data.sel && data.sel === m.id) { c.strokeStyle = '#a6321b'; c.lineWidth = u * 0.6; c.beginPath(); c.arc(x, y, s * 1.9, 0, 6.2832); c.stroke(); }
    }
    if (!opt.mini && (view.zoom >= 1.6 || data.sel)) {                     // names, once there is room for them
      c.font = `600 ${Math.round(u * 3.4)}px "Kawabe Serif", Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'top'; c.lineJoin = 'round';
      for (const d of drawn) if (d.m.label && (view.zoom >= 1.6 || d.m.id === data.sel)) { c.lineWidth = u * 0.9; c.strokeStyle = 'rgba(246,232,203,.9)'; c.strokeText(d.m.label, d.x, d.y + d.s * 1.3); c.fillStyle = '#22283a'; c.fillText(d.m.label, d.x, d.y + d.s * 1.3); }
    }
    if (data.target) { const x = clamp(X(data.target.x), u * 4, W - u * 4), y = clamp(Y(data.target.z), u * 4, W - u * 4), r = u * (opt.mini ? 5 : 3.6) * (1 + 0.22 * Math.sin(performance.now() / 260)); c.strokeStyle = '#c4472c'; c.lineWidth = u * (opt.mini ? 1.5 : 1.1); c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.stroke(); }
    const h = data.hero, s = u * (opt.mini ? 5 : 3.4); c.save(); c.translate(X(h.x), Y(h.z)); c.rotate(-h.yaw + Math.PI); c.fillStyle = '#fff6e2'; c.strokeStyle = '#8e2414'; c.lineWidth = u * (opt.mini ? 1.3 : 0.9); c.lineJoin = 'round';
    c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.7, s * 0.8); c.lineTo(0, s * 0.35); c.lineTo(-s * 0.7, s * 0.8); c.closePath(); c.fill(); c.stroke(); c.restore();
    if (!opt.mini) {                                                       // north, and a measure of the ground
      const bar = 20 * k, bx = u * 4, by = W - u * 5; c.strokeStyle = 'rgba(16,22,20,.8)'; c.lineWidth = u * 1.3; c.lineCap = 'butt'; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + bar, by); c.stroke(); c.strokeStyle = '#fbf9f1'; c.lineWidth = u * 0.6; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + bar, by); c.stroke();
      c.font = `italic 600 ${Math.round(u * 3)}px "Kawabe Serif", Georgia, serif`; c.textAlign = 'left'; c.textBaseline = 'bottom'; c.lineWidth = u * 0.8; c.strokeStyle = 'rgba(246,232,203,.9)'; c.strokeText('20 paces', bx, by - u * 1.2); c.fillStyle = '#22283a'; c.fillText('20 paces', bx, by - u * 1.2);
      c.textAlign = 'center'; c.strokeText('N', W - u * 6, u * 9.6); c.fillText('N', W - u * 6, u * 9.6); c.beginPath(); c.moveTo(W - u * 6, u * 2); c.lineTo(W - u * 4.6, u * 5.4); c.lineTo(W - u * 7.4, u * 5.4); c.closePath(); c.lineWidth = u * 0.7; c.stroke(); c.fill();
    }
    return { drawn, k, ox, oy };
  };
  // keep a view inside the valley
  M.fit = (v) => { if (M.world) { v.zoom = clamp(v.zoom, 0.07, 5); return v; } v.zoom = clamp(v.zoom, N / T, 5);      /* (with a country round it the map goes where it is dragged) */ const half = N / 2 / v.zoom; v.cx = clamp(v.cx, half - OUT, N - half + OUT); v.cz = clamp(v.cz, half - OUT, N - half + OUT); return v; };
  return M;
}
