// Kagari, the city of lanterns, as plain numbers (docs/adr/0074): its streets, its canal, its houses in rows, its castle on a terrace of stone. In its own frame the way in is from +z
// and the castle lies at -z. js/beyond.js shapes the ground by it, js/city.js puts it up. Everything follows from one number, so it comes out the same every time.
import { WATER_Y } from './geo.js';
export const R0 = 98, UP = 0.14, E = Math.PI / 2;            // how far it reaches; how far the paving lies above the ground
export const CANAL = { z: 14, hw: 4.3, to: 90, bed: WATER_Y - 1.55 }, LEVEL = WATER_Y + 1.5;
export const TERR = { z: -63, hx: 27, hz: 18, h: 6.4, batter: 2.6 }, RAMP = { hw: 4.2, z0: -28, z1: -45 }, KEEP = { x: 0, z: -67 }, GATE = 89;
export const GROVE = { x: -60, z: 62, rx: 25, rz: 22 }, FAIR = { x: -32, z: -19, r: 11 }, TEMPLE = { x: 30, z: 62 }, TOWER = { x: -17.6, z: 30.5, h: 15.2 };
const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// paved ground: [x0, z0, x1, z1], and how it is laid (0 great wet flags, 1 smaller stone, 2 trodden sand)
export const PAVED = [
  [-4.9, 18.3, 4.9, 96, 0], [-4.9, -28, 4.9, 9.7, 0],                                 // the great street, and the avenue beyond the bridge
  [-88, 18.3, -4.9, 24.2, 0], [4.9, 18.3, 88, 24.2, 0], [-88, 3.9, -4.9, 9.7, 0], [4.9, 3.9, 88, 9.7, 0],        // the quays
  [48.6, 24.2, 55.4, 84, 1], [14.6, 44, 48.6, 50, 1],                                  // the back lane, and the way to it past the temple
  [-46, -30, -17, -7.5, 2], [-17, -21, -4.9, -15.6, 1], [-34.6, -7.5, -29.4, 3.9, 1],  // the fair, and the two ways into it
  [14.6, 50, 46, 78, 2],                                                              // the temple's yard
  [-88, -12.6, -46, -7.2, 1], [16.5, -12.6, 88, -7.2, 1], [-29, 65, -23.5, 84, 1], [-29, 34, -23.5, 56, 1], [-34.8, -12.6, -29.2, -7.5, 1],      // lanes behind the quay and behind the west row
  [4.9, -28, 40, -22.4, 1], [-34, 58, -14.2, 63, 1],                                   // before the lords' houses; the path into the bamboo
];
// the houses in rows. kinds are what may be gone into; the rest are somebody's home
export function plan(seed) {
  const Q = rnd(seed), houses = [], rects = [], put = (x, z, yaw, w, d, o) => { const side = Math.abs(Math.sin(yaw)) > 0.5; houses.push({ x, z, yaw, w, d, hx: (side ? d : w) / 2, hz: (side ? w : d) / 2, v: Math.floor(Q() * 1e6), ...o }); };
  const KINDS = ['ramen', 'tea', 'bakery', 'sake', 'smithy', 'music', 'shop', 'tea', 'ramen', 'shop', 'sake', 'shop'], GRAND = { west: [0], east: [0, 5, 9] }; let nk = 0;
  // a row of houses from a to b along a line, its fronts on that line. dir: the way they face
  function row(axis, line, a, b, yaw, o = {}) {
    const s = Math.sign(b - a); let t = a, n = 0, open = true, last = null;
    while ((b - t) * s > 5.2) {
      const w = [5.4, 6.0, 6.6, 7.2][Math.floor(Q() * 4)]; if ((b - t) * s < w) break; const c = t + s * w / 2, D = o.d || 9, out = D / 2;
      const grand = (GRAND[o.name] || []).includes(n), two = Q() < (o.low ?? 0.86), H1 = 2.75 + Q() * 0.25, H2 = two ? 2.1 + Q() * 0.75 : 0, kind = o.shops && (n % 2 === (o.odd || 0)) ? KINDS[nk++ % KINDS.length] : 'house';
      const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)], x = axis === 'z' ? line - fx * out : c, z = axis === 'z' ? c : line - fz * out;
      put(x, z, yaw, w, D, { kind, h1: H1, h2: grand ? 2.5 : H2, h3: grand ? 2.4 : 0, rise: 1.9 + Q() * 0.5, tone: Q(), cloth: Math.floor(Q() * 6), row: o.name, ends: 0 });
      // which of its sides can be seen (1: toward -x of its own frame, 2: toward +x)
      const hh = houses[houses.length - 1], ax = axis === 'z' ? -Math.sin(yaw) * s : Math.cos(yaw) * s, back = ax > 0 ? 1 : 2, on = ax > 0 ? 2 : 1, gap = n % 3 === 2 && o.gaps !== false; if (open) hh.ends |= back; if (gap) hh.ends |= on; open = gap; last = [hh, on];
      n++; t += s * (w + (gap ? 2.1 : 0.06));
    }
    if (last) last[0].ends |= last[1];
  }
  row('z', -5.0, 84, 25.0, E, { shops: true, low: 1, name: 'west' }); row('z', 5.0, 84, 25.0, -E, { shops: true, odd: 1, name: 'east' });
  row('z', -5.0, 3.2, -14.6, E, { shops: true, odd: 1, low: 1, name: 'avenue' }); row('z', 5.0, 3.2, -21.6, -E, { shops: true, name: 'avenue' });
  for (const s of [-1, 1]) { row('x', 24.3, s * 21.5, s * 87, Math.PI, { shops: s > 0, low: 0.8, name: 'quay' }); if (s > 0) row('x', 3.8, 16, 87, 0, { shops: true, odd: 1, low: 0.8, name: 'quay' }); }
  row('x', 3.8, -16, -29.0, 0, { low: 0.9, name: 'quay' }); row('x', 3.8, -35.0, -87, 0, { shops: true, odd: 1, low: 0.8, name: 'quay' });
  row('z', 48.5, 82, 51, E, { d: 7.5, low: 0.6, gaps: false, name: 'lane' }); row('z', 55.5, 82, 35, -E, { d: 7.5, low: 0.6, name: 'lane' });
  row('x', -12.7, -47, -87, 0, { shops: true, low: 0.75, name: 'north' }); row('x', -12.7, 17.5, 87, 0, { shops: true, odd: 1, low: 0.75, name: 'north' });
  row('z', -23.4, 84, 66, -E, { d: 8, low: 0.7, name: 'back' }); row('z', -23.4, 55, 35, -E, { d: 8, low: 0.7, name: 'back' });
  return { houses, rects };
}

// the height of a pitched roof at a point of its own frame (ridge along x, front at +z)
export function roofAt(h, lx, lz) {
  const top = h.h1 + h.h2 + h.h3 + 0.15, half = h.d / 2 + 0.75, a = Math.abs(lz);
  if (Math.abs(lx) <= h.w / 2 + 0.12 && a <= half) return top + h.rise * (1 - a / half);
  if (Math.abs(lx) <= h.w / 2 && lz > 0 && lz <= h.d / 2 + 1.35 && (h.h2 || h.h3)) return h.h1 + 0.52 * (1 - (lz - h.d / 2) / 1.35);      // the little roof over the shop front
  return null;
}
// how the ground lies: level, but for the canal, whose banks are cut back under the quays so that they never show through the stone
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function groundAt(lx, lz, y) { const d = Math.abs(lz - CANAL.z), a = Math.abs(lx); if (d > 7.2 || a > CANAL.to + 4) return y; return y + (CANAL.bed - y) * (1 - ss(5.0, 7.0, d)) * (1 - ss(CANAL.to - 4, CANAL.to + 2, a)); }
// the arch of a bridge across the canal
export const BRIDGES = [{ x: 0, hw: 3.4, rise: 1.75 }, { x: -46, hw: 1.7, rise: 1.25 }, { x: 44, hw: 1.7, rise: 1.25 }], SPAN = 6.1;
export const archAt = (b, lz) => { const u = (lz - CANAL.z) / SPAN; return Math.abs(u) > 1 ? null : UP + b.rise * (1 - u * u); };

// for js/townplan.js: what the ground, the grass and the trees are kept from
export function planCity(p, at, a) {
  const P = plan(p.seed), plots = [], odd = Math.abs(Math.sin(a)) > 0.5, plot = (x, z, hx, hz, m = 0.2, c = 0) => { const [wx, wz] = at(x, z); plots.push({ c, x: wx, z: wz, hx: (odd ? hz : hx) + m, hz: (odd ? hx : hz) + m }); };
  // c: how it is coloured on the map (1 street, 2 water, 3 stone, 4 the keep, and 0 a roof)
  for (const [x0, z0, x1, z1] of PAVED) plot((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0.1, 1);
  for (const h of P.houses) plot(h.x, h.z, h.hx, h.hz, 0.6);
  plot(0, CANAL.z, CANAL.to, 7.2, 0, 1); plot(0, CANAL.z, CANAL.to, CANAL.hw, 0, 2); plot(0, CANAL.z, 3.4, SPAN, 0, 0); plot(0, TERR.z, TERR.hx + TERR.batter, TERR.hz + TERR.batter, 0.5, 3); plot(KEEP.x, KEEP.z, 9, 7.5, 0, 4); plot(0, (RAMP.z0 + RAMP.z1) / 2, RAMP.hw + 0.6, 9, 0.2, 1); plot(0, GATE, 34, 2.2, 0.2); plot(TOWER.x, TOWER.z, 2.4, 2.4, 0.2);
  return { city: P, items: [], plots };
}
