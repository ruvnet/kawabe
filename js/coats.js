// Horses of every colour, painted from one bay (cast/horse.js). Two small sheets made by tools/skeleton/coats.py say where the coat is, where the mane, tail and dark legs are, and where the bridle lies;
// and how high on the horse each spot is, which patch it falls in, and where a blaze would run. A coat is a recipe, so a foal can have one of its own, mixed from its parents'. (docs/adr/0030)
import { fetchAgain } from './again.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
// body and mane as they look in plain light; patch: how much of it is white, 0..1; sock: how far the white goes up each leg (metres); blaze; dapple; sheen: how far the light and dark of the bay are kept
export const COATS = {
  bay:       { name: 'bay', body: [147, 87, 57], mane: [58, 43, 39] },
  chestnut:  { name: 'chestnut', body: [168, 82, 42], mane: [196, 128, 72], sock: 0.30, blaze: 1 },
  black:     { name: 'black', body: [44, 42, 47], mane: [28, 27, 31] },
  grey:      { name: 'dapple grey', body: [150, 153, 158], mane: [92, 95, 102], dapple: 1 },
  cream:     { name: 'cream', body: [208, 172, 116], mane: [236, 224, 196], sock: 0.22 },
  dun:       { name: 'dun', body: [184, 144, 92], mane: [54, 44, 38] },
  pinto:     { name: 'pinto', body: [128, 68, 42], mane: [62, 44, 38], patch: 0.52, sock: 0.46, blaze: 1 },
  white:     { name: 'white', body: [226, 222, 212], mane: [240, 238, 230] },
  storm:     { name: 'storm', body: [74, 80, 94], mane: [206, 208, 212], dapple: 0.6, sock: 0.24 },
};
const BASE = [147, 87, 57], DARK = [58, 43, 39]; let sheets = null;
const load = () => sheets || (sheets = Promise.all(['horsemask', 'horsefield'].map(async n => { const im = await createImageBitmap(await (await fetchAgain(`./tex/${n}.webp`)).blob()), c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 1024, 1024); im.close?.(); return x.getImageData(0, 0, 1024, 1024).data; })).catch(e => { sheets = null; throw e; }));
// skin: the bay as it came;  c: a recipe;  bare: no bridle, and none of its marks on the face.  cloth: the blanket's colour, as a turn round the wheel
export async function paintHorse(skin, c, bare, cloth = 0) {
  const [A, F] = await load(), W = 1024, cv = document.createElement('canvas'); cv.width = cv.height = W; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(skin, 0, 0, W, W); const im = x.getImageData(0, 0, W, W), d = im.data, body = c.body, mane = c.mane, th = c.patch ? 1 - (0.30 + 0.42 * c.patch) : 2, sock = c.sock || 0, dap = c.dapple || 0, light = (body[0] + body[1] + body[2]) / 3 > 120 ? 0.72 : 0.95, kc = Math.cos(cloth), ks = Math.sin(cloth), third = 1 / 3, rt = Math.sqrt(third);
  let from = performance.now(); for (let i = 0; i < d.length; i += 4) { if ((i & 32767) === 0 && performance.now() - from > 3) { await new Promise(r => setTimeout(r, 12)); from = performance.now(); }      // (a little at a time: a million points at once is a picture or ten missed)
    const wc = A[i] / 255, wp = A[i + 1] / 255, wb = A[i + 2] / 255; let r = d[i], g = d[i + 1], b = d[i + 2]; const sum = wc + wp + (bare ? wb : 0);
    if (sum < 0.02) { if (cloth && b > r + 6) { const m = (r + g + b) * third * (1 - kc), q = rt * ks; const nr = r * kc + m + (b - g) * q, ng = g * kc + m + (r - b) * q, nb = b * kc + m + (g - r) * q; d[i] = clamp(nr, 0, 255); d[i + 1] = clamp(ng, 0, 255); d[i + 2] = clamp(nb, 0, 255); } continue; }
    const L = 0.35 * r + 0.55 * g + 0.10 * b, sc = Math.pow(clamp(L / 105, 0.10, 1.9), light), sp = Math.pow(clamp(L / 48, 0.25, 2.2), 0.85), y = F[i] / 255 * 1.1, pn = F[i + 1] / 255, bz = F[i + 2] / 255; let cr = body[0] * sc, cg = body[1] * sc, cb = body[2] * sc;
    if (dap && bz < 0.5) { const q = clamp((bz * 2.08 - 0.50) * 5.5, -1, 1) * 0.20 * dap; cr *= 1 + q; cg *= 1 + q; cb *= 1 + q; }
    let mr = mane[0] * sp, mg = mane[1] * sp, mb = mane[2] * sp, white = 0; const ws = clamp(sc * 0.55 + sp * 0.10 + 0.45, 0.42, 1.08); if (pn > th - 0.02) white = clamp((pn - th + 0.02) / 0.04, 0, 1); if (sock && y < sock + 0.05 + (pn - 0.5) * 0.10) white = Math.max(white, clamp((sock + 0.05 + (pn - 0.5) * 0.10 - y) / 0.03, 0, 1) * (y > 0.075 ? 1 : 0.25)); if (c.blaze && bz > 0.52) white = Math.max(white, clamp((bz - 0.56) * 4, 0, 1));
    if (white) { const wr = 232 * ws, wg = 226 * ws, wl = 214 * ws; cr = mix(cr, wr, white); cg = mix(cg, wg, white); cb = mix(cb, wl, white); if (y < 0.7 || c.patch) { const k = white * (y < 0.7 ? 1 : 0.9); mr = mix(mr, wr, k); mg = mix(mg, wg, k); mb = mix(mb, wl, k); } }
    let br = 0, bg = 0, bb = 0; if (bare && wb) { br = body[0] * 0.92 * wb; bg = body[1] * 0.92 * wb; bb = body[2] * 0.92 * wb; } const k = Math.max(0, 1 - sum); d[i] = clamp(r * k + cr * wc + mr * wp + br, 0, 255); d[i + 1] = clamp(g * k + cg * wc + mg * wp + bg, 0, 255); d[i + 2] = clamp(b * k + cb * wc + mb * wp + bb, 0, 255);
  }
  for (let i = 3; i < d.length; i += 4) d[i] = 238;                       // (hair, not cloth: js/gfx.js puts no weave on what is a little smooth)
  x.putImageData(im, 0, 0); return cv;
}
// a foal takes after both: its colours lie between, or it is the picture of one of them, and now and then neither
export function blend(a, b, rnd = Math.random) {
  const u = rnd(), pick = (k) => (rnd() < 0.5 ? a[k] : b[k]) || 0, lerp3 = (p, q, t) => p.map((v, i) => Math.round(mix(v, q[i], t))); if (u < 0.10) { const L = Object.values(COATS), c = L[(rnd() * L.length) | 0]; return { ...c }; } const t = u < 0.35 ? 0 : u < 0.6 ? 1 : 0.3 + rnd() * 0.4;
  const patch = +clamp((pick('patch') || 0) * (0.7 + rnd() * 0.6), 0, 0.9).toFixed(2), own = t === 0 ? a.name : t === 1 ? b.name : 'mixed'; return { name: patch > 0.2 ? 'pinto' : own === 'pinto' ? 'chestnut' : own, body: lerp3(a.body, b.body, t), mane: lerp3(a.mane, b.mane, rnd()), patch, sock: +clamp(pick('sock') + (rnd() - 0.4) * 0.15, 0, 0.55).toFixed(2), blaze: pick('blaze') ? 1 : 0, dapple: +pick('dapple').toFixed(1) };
}
export const checkCoat = (c) => { if (typeof c === 'string') return COATS[c] || COATS.bay; if (!c || !Array.isArray(c.body) || !Array.isArray(c.mane)) return COATS.bay; const n3 = (a) => [0, 1, 2].map(i => clamp(a[i] | 0, 0, 255)); return { name: String(c.name || 'mixed').replace(/[^a-z ]/gi, '').slice(0, 20), body: n3(c.body), mane: n3(c.mane), patch: clamp(+c.patch || 0, 0, 1), sock: clamp(+c.sock || 0, 0, 0.6), blaze: c.blaze ? 1 : 0, dapple: clamp(+c.dapple || 0, 0, 1) }; };
// how it is built: a stretch of the one body and its bones together
export const BUILDS = {
  sturdy: { name: 'sturdy', f: null, run: 1, turn: 1, hit: 1, wind: 1 }, light: { name: 'light', f: (x, y, z) => [x * 0.90, y * (y < 0.8 ? 1.05 : 1.03), z * 0.98], run: 1.13, turn: 1.15, hit: 0.8, wind: 0.85 }, heavy: { name: 'heavy', f: (x, y, z) => [x * 1.17, y * 0.985, z * 0.99], run: 0.90, turn: 0.85, hit: 1.5, wind: 1.35 },
  foal: { name: 'foal', f: (x, y, z) => { const t = clamp((-0.70 - z) / 0.1, 0, 1), yy = y < 0.74 ? y * 1.06 : 0.784 + (y - 0.74) * 0.80; return [x * (y < 0.7 ? 0.95 : 0.80) * (1 - 0.35 * t), t > 0 && y < 1.15 ? mix(yy, 1.15 * 0.95 - (1.15 - y) * 0.42, t) : yy, z * 0.80]; }, run: 0.7, turn: 1.3, hit: 0, wind: 0.6 } };
