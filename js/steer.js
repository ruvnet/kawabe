// Where people put their feet. Each walker looks two seconds ahead, tries a fan of headings and paces, and takes the one that costs least: a little for turning, a little for slowing down,
// and a great deal for whoever or whatever would be walked into on the way, the sooner the dearer. What is left over is put right afterwards: no two bodies, and no body and thing, may share the same ground. (docs/adr/0024)
import { N } from './geo.js';
import { SEES } from './footing.js';
const FAN = [0, 0.3, -0.3, 0.62, -0.62, 1.0, -1.0, 1.45, -1.45, 2.1, -2.1], PACE = [1, 0.5], CELL = 2, LOOK = 2.1;
const key = (x, z) => (Math.floor(x / CELL) + 64) * 512 + Math.floor(z / CELL) + 64;

/* o: { people(): walkers, others(): [{ x, z, r, vx, vz }] who are not steered from here, things(): what stands about [{ x, z, r }], stones(x, z): round stones near a place, walkable(i, j), radius(v), footing } */
export function createSteer(o) {
  const T = { hits: 0 }, grid = new Map(), fixed = new Map(), snag = new Float32Array(N * N), big = [], F = o.footing, cand = []; let fixedAt = -1, fixedN = -1, clock = 0; const none = [];
  // what a path through this cell costs beyond the walking: something stands in it, or people have found it troublesome
  T.cost = (k) => 1 + snag[k] + (F && !globalThis.__nofoot ? Math.min(4, F.trouble[k]) * 0.4 : 0);
  const put = (m, b) => { const k = key(b.x, b.z), L = m.get(k); if (L) L.push(b); else m.set(k, [b]); };
  const open = (x, z) => o.walkable(Math.floor(x), Math.floor(z)), fits = (x, z, r = 0.22) => open(x, z) && open(x + r, z) && open(x - r, z) && open(x, z + r) && open(x, z - r);
  const each = (m, x, z, f) => { const a = Math.floor(x / CELL) + 64, b = Math.floor(z / CELL) + 64; for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const L = m.get(i * 512 + j); if (L) for (const q of L) f(q); } };
  // once a tick, before anybody moves: who is where, and how fast they are going
  T.begin = (dt) => {
    clock += dt; grid.clear(); for (const v of o.people()) { if (v.px != null && dt > 0) { const k = Math.min(1, dt * 8), ux = (v.x - v.px) / dt, uz = (v.z - v.pz) / dt; if (ux * ux + uz * uz < 60) { v.ux = (v.ux || 0) + (ux - (v.ux || 0)) * k; v.uz = (v.uz || 0) + (uz - (v.uz || 0)) * k; } } v.px = v.x; v.pz = v.z; if (!o.gone(v)) put(grid, v); }
    for (const b of o.others()) put(grid, b); const L = o.things(); if (L.length !== fixedN || clock - fixedAt > 3) { fixedAt = clock; fixedN = L.length; fixed.clear(); snag.fill(0); big.length = 0; for (const t of L) if (t.r > 0 && !t.gone && !t.hide) { if (t.r > 1.5) big.push(t); else put(fixed, t); if (t.r >= 0.3) for (let j = Math.floor(t.z - t.r - 0.25); j <= t.z + t.r + 0.25; j++) for (let i = Math.floor(t.x - t.r - 0.25); i <= t.x + t.r + 0.25; i++) if (i >= 0 && j >= 0 && i < N && j < N && Math.hypot(i + 0.5 - t.x, j + 0.5 - t.z) < t.r + 0.25) snag[j * N + i] = 5; } }
    F?.tick(dt);
  };
  const stand = (x, z, f) => { each(fixed, x, z, f); for (const b of big) f(b); };
  // one step towards (tx, tz): returns how far was left to go
  T.go = (v, tx, tz, speed, dt) => {
    const dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz) || 1e-4, want = Math.atan2(dx, dz), ra = o.radius(v), sp = Math.min(speed, d / Math.max(dt, 1e-3)), near = []; each(grid, v.x, v.z, (b) => { if (b === v) return; const px = b.x - v.x, pz = b.z - v.z, q = px * px + pz * pz; if (q < 12) near.push(px, pz, b.ux || b.vx || 0, b.uz || b.vz || 0, ra + (b.r || (o.radius(b))) + 0.10); });
    stand(v.x, v.z, (b) => { const px = b.x - v.x, pz = b.z - v.z; if (px * px + pz * pz < (b.r + 2.6) ** 2 && Math.hypot(b.x - tx, b.z - tz) > b.r + ra) near.push(px, pz, 0, 0, ra + b.r + 0.06); }); for (const b of o.stones(v.x, v.z) || none) near.push(b.x - v.x, b.z - v.z, 0, 0, ra + b.rr);
    let best = 0, pace = 1, bc = 1e9; const s0 = Math.sin(want), c0 = Math.cos(want);
    let chose = -1;
    if (near.length || (v.av && Math.abs(v.av) > 0.05) || !fits(v.x + s0 * 0.5, v.z + c0 * 0.5)) {
     let risk = null, lean = 0;
     if (F) { const q = F.sheet(); let r = 0; for (const a of FAN) { const hx = Math.sin(want + a), hz = Math.cos(want + a), w1 = fits(v.x + hx * 0.45, v.z + hz * 0.45), w2 = open(v.x + hx * 0.95, v.z + hz * 0.95); let block = 0, crowd = 0; for (let i = 0; i < near.length; i += 5) { const along = near[i] * hx + near[i + 1] * hz, side = Math.abs(near[i] * hz - near[i + 1] * hx); if (along > 0 && side < near[i + 4] + 0.15) { const k = Math.max(0, 1 - (along - near[i + 4]) / 2); if (near[i + 2] || near[i + 3]) crowd = Math.max(crowd, k); else block = Math.max(block, k); } } const trb = F.cell(v.x + hx * 0.8, v.z + hz * 0.8) / 6; for (const p of PACE) { const o9 = r * SEES; q[o9] = w1 ? 0 : 1; q[o9 + 1] = w2 ? 0 : 1; q[o9 + 2] = Math.min(1, block); q[o9 + 3] = Math.min(1, crowd); q[o9 + 4] = Math.abs(a) / 2.1; q[o9 + 5] = a / 2.1; q[o9 + 6] = p; q[o9 + 7] = trb; q[o9 + 8] = Math.min(1, near.length / 30); r++; } } risk = F.risk(); if (risk) lean = 3.2 * F.trust * (0.5 + 0.5 * Math.min(1, (v.paces || 0) / 120)); }
     let row = -1;
     for (const a of FAN) {
      const hx = Math.sin(want + a), hz = Math.cos(want + a), wall = (fits(v.x + hx * 0.45, v.z + hz * 0.45) ? 0 : 7) + (open(v.x + hx * 0.95, v.z + hz * 0.95) ? 0 : 1.6);
      for (const p of PACE) {
        row++;
        let c = Math.abs(a) * 0.85 + (a < 0 ? 0.10 : 0) + (1 - p) * 1.0 + Math.abs(a - (v.av || 0)) * 0.22 + wall + (risk ? risk[row] * lean : 0); if (c >= bc) continue; const wx = hx * sp * p, wz = hz * sp * p;
        for (let i = 0; i < near.length && c < bc; i += 5) {
          const px = near[i], pz = near[i + 1], rx = wx - near[i + 2], rz = wz - near[i + 3], R = near[i + 4], cc = px * px + pz * pz - R * R, b = px * rx + pz * rz; if (cc < 0) { if (b > 0) c += 3 + 6 * b / (Math.hypot(rx, rz) * Math.hypot(px, pz) + 0.01); continue; }
          if (b <= 0) continue; const aa = rx * rx + rz * rz, disc = b * b - aa * cc; if (disc <= 0 || aa < 1e-4) continue; const t = (b - Math.sqrt(disc)) / aa; if (t < LOOK) c += 2.6 * (1 - t / LOOK) + 0.35 / (t + 0.08);
        }
        if (c < bc) { bc = c; best = a; pace = p; chose = row; }
      }
     }
     if (F && chose >= 0 && v.path) F.took(v, chose);
    }
    if (bc > 9 && bc < 1e8) pace = 0;                                      // hemmed in: stand, and let them by
    v.av = (v.av || 0) + (best - (v.av || 0)) * Math.min(1, dt * 7); const h = want + v.av, m = sp * pace * dt, x = v.x + Math.sin(h) * m, z = v.z + Math.cos(h) * m;
    F?.going(v, m); if (!open(x, z) && open(v.x, v.z)) v.bumps = (v.bumps || 0) + 1;
    if (open(x, z) || !open(v.x, v.z)) { v.x = x; v.z = z; } else if (open(x, v.z)) v.x = x; else if (open(v.x, z)) v.z = z;
    if (pace > 0) { let t = h - v.yaw; t = Math.atan2(Math.sin(t), Math.cos(t)); v.yaw += t * Math.min(1, dt * 9); } v.easy = pace; return Math.hypot(tx - v.x, tz - v.z);
  };
  // afterwards: whoever still overlaps is moved apart, and out of whatever they stand in
  T.settle = (dt) => {
    const most = Math.max(0.02, dt * 3.2), move = (v, x, z) => { const l = Math.hypot(x, z); if (l > most) { x *= most / l; z *= most / l; } if (open(v.x + x, v.z + z) || !open(v.x, v.z)) { v.x += x; v.z += z; } else if (open(v.x + x, v.z)) v.x += x; else if (open(v.x, v.z + z)) v.z += z; };
    for (const v of o.people()) { if (o.gone(v)) continue; const ra = o.radius(v);
      each(grid, v.x, v.z, (b) => { if (b === v) return; const dx = v.x - b.x, dz = v.z - b.z, d = Math.hypot(dx, dz), m = ra + (b.r || o.radius(b)); if (d >= m) return; if (d < m - 0.14 && v.path) v.bumps = (v.bumps || 0) + 1; const n = d > 1e-3, nx = n ? dx / d : Math.sin(v.bob || 1), nz = n ? dz / d : Math.cos(v.bob || 1), mine = b.steered === false ? 1 : o.firm(v) ? (o.firm(b) ? 0.5 : 0.12) : o.firm(b) ? 0.88 : 0.5; move(v, nx * (m - d) * mine, nz * (m - d) * mine); });
      const out = (cx, cz, m) => { const dx = v.x - cx, dz = v.z - cz, d = Math.hypot(dx, dz); if (d < m - 0.08 && v.path) v.bumps = (v.bumps || 0) + 1; if (d < m && d > 1e-3) move(v, dx / d * (m - d), dz / d * (m - d)); }; stand(v.x, v.z, (b) => out(b.x, b.z, b.r + ra, true)); for (const b of o.stones(v.x, v.z) || none) out(b.x, b.z, b.rr + ra * 0.5, true); }
  };
  // a place of one's own beside where one means to go: ten people bound for one door do not all stand on its step
  T.berth = (v, x, z) => {
    const taken = (px, pz) => { for (const b of o.people()) if (b !== v && !o.gone(b)) { const g = b.goal; if ((g && Math.hypot(g.x - px, g.z - pz) < 0.85) || (!b.path && Math.hypot(b.x - px, b.z - pz) < 0.85)) return true; } let hit = false; each(fixed, px, pz, (b) => { if (Math.hypot(b.x - px, b.z - pz) < b.r + 0.35) hit = true; }); return hit; };
    if (!taken(x, z)) return { x, z }; for (let r = 1; r < 4.2; r += 0.8) for (let k = 0, a = Math.random() * 6.28; k < 7; k++, a += 0.9) { const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (px > 1 && pz > 1 && px < N - 1 && pz < N - 1 && fits(px, pz) && !taken(px, pz)) return { x: px, z: pz }; } return { x, z };
  };
  return T;
}
