// Namikage, the island off the coast, and the landing that looks out to it (docs/adr/0097). Every world has both: the place is looked for where the sea is widest, and where there is too little of it, it is given more.
// Only the shape of the ground is here (js/beyond.js lays it); what stands and who lives there is in js/voyage.js. Measures are in the island's own frame: +z is towards the landing.
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
export const TIDE = { far: 240, shore: 50, gate: [0, 128], wreck: [-54, 98], cove: [50, 4], top: [0, -34], stacks: [[-76, -28, 5.2, 15], [-88, 10, 4.4, 11], [-57, -66, 6, 18], [-66, -4, 3.6, 9]], islets: [[108, 92, 9], [-120, 58, 10], [-98, -106, 9]], pier: [46, 68] };
export function createIsle({ S, hash, noise, wild, coast, beyondBy, riverDist, allNear, byGreat, greatOf, WATER_Y }) {
  let isle = null, port = null; const I = { at: null };
  const frame = (o) => { const c = Math.cos(o.yaw), s = Math.sin(o.yaw); return Object.assign(o, { c, s, at: (lx, lz) => [o.x + lx * c + lz * s, o.z - lx * s + lz * c], to: (x, z) => [(x - o.x) * c - (z - o.z) * s, (x - o.x) * s + (z - o.z) * c] }); };
  I.seek = () => {
    let best = null, top = -1e9;
    for (let t = 0; t < 420; t++) {
      const a = hash(t, 1, S + 1201) * 6.2832, d = 560 + 860 * hash(t, 2, S + 1201), x = 60 + Math.cos(a) * d, z = 60 + Math.sin(a) * d; let w = coast(x, z); if (w < 0.25 || beyondBy(x, z) < 300 || riverDist(x, z) < 250) continue;
      let wet = wild(x, z) < WATER_Y - 1 ? 1 : 0, high = 0; for (let q = 0; q < 12; q++) { const r = q % 2 ? 170 : 90, X = x + Math.cos(q * 0.5236) * r, Z = z + Math.sin(q * 0.5236) * r, h = wild(X, Z); if (h < WATER_Y - 1) wet++; high = Math.max(high, h); w += coast(X, Z); }
      let score = w / 13 * 60 + wet / 13 * 60 - Math.abs(d - 800) * 0.035 - Math.max(0, high - 6) * 2; if (score <= top) continue; let town = false; for (let q = 0; q < 9 && !town; q++) { const g = greatOf(x + (q % 3 - 1) * 300, z + (Math.floor(q / 3) - 1) * 300); town = !!g && Math.hypot(g.x - x, g.z - z) < g.r + 260; } if (town) continue; for (const p of allNear(x, z, 340)) { const e = Math.hypot(p.x - x, p.z - z), great = /town|castle|city|monastery/.test(p.kind) || p.key[0] === 'c'; score -= great ? 400 : e < 215 ? 22 : 0; } if (score > top) { top = score; best = { x, z }; }
    }
    if (!best || top < -60) return; let b = null, least = 1e9;
    for (let q = 0; q < 72; q++) { const a = q / 72 * 6.2832, sx = Math.sin(a), sz = Math.cos(a); for (let r = 214; r < 760; r += 9) { const x = best.x + sx * r, z = best.z + sz * r, y = wild(x, z); if (y < WATER_Y + 0.3) continue; const y1 = wild(x + sx * 14, z + sz * 14), y2 = wild(x + sx * 30, z + sz * 30); if (y1 < WATER_Y + 0.3 || y2 < WATER_Y + 0.2) continue;
      const score = Math.hypot(x - 60, z - 60) + Math.abs(r - 330) * 0.5 + Math.max(0, y2 - 5) * 30 + Math.max(0, y1 - 3) * 40 + (beyondBy(x, z) < 60 || riverDist(x, z) < 40 ? 2000 : 0) + allNear(x, z, 60).length * 300 + (byGreat(x, z, 40) ? 5000 : 0); if (score < least) { least = score; b = { a, r, x, z }; } break; } }
    if (!b) return; const seed = (hash(5, 9, S + 1207) * 4294967295) >>> 0;
    isle = I.at = frame({ key: 'v', kind: 'tideisle', r: 46, x: best.x, z: best.z, y: 1.4, yaw: b.a, turn: 0, seed, country: 1, word: 'Namikage', name: 'Namikage', means: 'the shadow of the wave', away: b.r });
    port = I.port = frame({ key: 'w', kind: 'harbour', r: 17, x: b.x, z: b.z, y: 0.85, yaw: b.a + Math.PI, turn: 0, seed: seed ^ 77, country: 1, word: 'Hamanasu', name: 'Hamanasu landing', means: 'where the beach rose grows' });
  };
  // is this ground the sea's now? Then nothing else is set down on it
  I.takes = (x, z, r = 10) => { if (!isle) return false; if (Math.hypot(x - isle.x, z - isle.z) < 200 + r) return true; const [px, pz] = port.to(x, z); return Math.abs(px) < 36 + r && pz > -24 - r && pz < isle.away; };
  const near = (x, z, m = 0) => { if (!isle) return null; const dx = x - isle.x, dz = z - isle.z; if (dx > TIDE.far + m || dx < -TIDE.far - m || dz > TIDE.far + m || dz < -TIDE.far - m) return null; const d = Math.hypot(dx, dz); return d < TIDE.far + m ? { lx: dx * isle.c - dz * isle.s, lz: dx * isle.s + dz * isle.c, d } : null; }; I.near = near;
  I.salt = (x, z) => { const q = near(x, z); return q ? 1 - ss(186, TIDE.far, worn(x, z, q.d)) : 0; }; const worn = (x, z, d) => d + (52 * noise(x / 64, z / 64, 907) + 46 * noise(x / 27, z / 27, 909)) * ss(120, 200, d);
  const edge = (lx, lz) => 57 + 30 * (noise(lx / 31 + 7, lz / 31 + 3, 911) - 0.5) + 5 * (noise(lx / 7, lz / 7, 913) - 0.5);
  // the height of the ground, where the country would have it at h
  I.ground = (x, z, h) => {
    if (!isle) return h;
    { const [px, pz] = port.to(x, z); if (pz > -34 && pz < isle.away && Math.abs(px) < 44) {      // the landing is level, and the water before it deep enough for a keel, all the way over
      const d = Math.hypot(px, pz + 4); if (d < 34 && pz < 10) h = lerp(h, 0.85 + 0.15 * (noise(x / 5, z / 5, 919) - 0.5), (1 - ss(15, 33, d)) * (1 - ss(2, 9, pz)));
      if (pz > 3) { const w = 1 - ss(15, 34, Math.abs(px)); h = lerp(h, Math.min(h, WATER_Y - 0.5 - 4.6 * ss(4, 17, pz)), w); } } }
    const q = near(x, z); if (!q) return h; const { lx, lz, d } = q, n1 = noise(x / 19, z / 19, 901), n2 = noise(x / 6, z / 6, 903);
    let b = WATER_Y - 6.2 - 2.6 * ss(80, 130, d) * (1 - ss(165, 215, d)) + 1.5 * (n1 - 0.5) + 0.5 * (n2 - 0.5);
    { const g = Math.hypot(lx - TIDE.gate[0], lz - TIDE.gate[1]); if (g < 46) b = lerp(b, WATER_Y - 3.0, 1 - ss(18, 44, g + 14 * n1)); }
    for (const [sx, sz, r, t] of TIDE.stacks) { const g = Math.hypot(lx - sx, lz - sz); if (g < r + 5) { const e = r * (0.86 + 0.34 * (noise(x / 3.1, z / 3.1, 905) - 0.2)); b = lerp(b, t + 1.4 * (n2 - 0.5) - 0.06 * g * g, 1 - ss(e - 0.4, e + 1.9, g)); } }
    for (const [sx, sz, r] of TIDE.islets) { const g = Math.hypot(lx - sx, lz - sz); if (g < r + 13) b = lerp(b, 1.0 + 0.5 * (n2 - 0.5), 1 - ss(r - 3, r + 12, g + 4 * (n1 - 0.5))); }
    if (d < 88) {
      let t = 1.1 + 21 * ss(42, -28, lz) + 2.6 * (n1 - 0.5) * ss(40, 10, lz) + 0.5 * (n2 - 0.5), e = edge(lx, lz); const g = Math.hypot(lx - TIDE.top[0], lz - TIDE.top[1]); t = lerp(t, 22.4, 1 - ss(11, 18, g));
      const soft = lerp(4.5, 27, ss(-8, 34, lz)), on = 1 - ss(e - soft * 0.55, e + soft * 0.45, d); let y = lerp(b, t, on);
      const cx = lx - TIDE.cove[0], cz = lz - TIDE.cove[1], r = Math.hypot(cx, cz), pool = Math.max(1 - ss(10, 15, r), cx > 0 ? (1 - ss(8, 14, Math.abs(cz))) : 0), ledge = (1 - ss(23, 31, r)) * (cx > 14 ? 1 - ss(14, 22, cx) : 1);      // the cove: a pool a ship can lie in, sand round it, rock behind
      y = lerp(y, 0.75 + 0.3 * (n2 - 0.5), ledge * ss(WATER_Y - 2, 0.5, y)); y = lerp(y, Math.min(y, WATER_Y - 3.6), pool); b = y;
    }
    return lerp(b, h, ss(190, TIDE.far, worn(x, z, d)));      // (so that the coast about it does not run in a circle)
  };
  // how far from the trodden way: up from the pier to the shrine, in bends, and round to the cove
  I.way = (x, z) => { let m = 99; const q = near(x, z); if (q && q.d < 64) { const { lx, lz } = q; if (lz > -24 && lz < 50) m = Math.abs(lx - 9 * Math.sin(lz / 12.5) * ss(50, 38, lz)) - 0.9; if (lz > 26 && lz < 36 && lx > 0 && lx < 46) m = Math.min(m, Math.abs(lz - 31 + 3 * Math.sin(lx / 9)) - 0.8); } if (port) { const [px, pz] = port.to(x, z); if (Math.abs(px) < 30 && pz > -40 && pz < 6) m = Math.min(m, Math.abs(px - 3 * Math.sin(pz / 9)) - 1.1); } return m; };
  // kept clear of trees and boulders
  I.clear = (x, z, m) => { const q = near(x, z); if (q) { const { lx, lz, d } = q; if (d > 62 || Math.hypot(lx, lz - TIDE.top[1]) < 11 + m || Math.hypot(lx - TIDE.cove[0], lz - TIDE.cove[1]) < 25 + m || lz > 30 || I.way(x, z) < 1 + m) return true; } if (port) { const [px, pz] = port.to(x, z); if (Math.hypot(px, pz + 4) < 17 + m || (Math.abs(px) < 20 && pz > 0 && pz < 60)) return true; } return false; };
  I.wood = (x, z) => { const q = near(x, z); return !q ? null : q.d > 60 ? 0 : 0.62 * ss(34, 14, q.lz) * (1 - ss(46, 56, q.d)); };
  return I;
}
