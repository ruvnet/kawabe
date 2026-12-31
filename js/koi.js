// Koi. A small school keeps to whatever deep water is near: it drifts, holds its place against the current, noses up to the top now and then, and is gone
// in a flick if someone comes to the edge. Its members steer by three rules (stay together, not too close, the same way); the body bends in the vertex shader.
import { WATER_Y, MB, heightAt, rng } from './geo.js';
import { flowAt } from './water.js';
import { createCritter } from './critter.js';

const COATS = [[[0.98, 0.95, 0.90], [0.93, 0.36, 0.10]], [[0.95, 0.45, 0.12], [0.98, 0.93, 0.86]], [[0.98, 0.96, 0.92], [0.86, 0.22, 0.12], [0.12, 0.12, 0.15]], [[0.97, 0.74, 0.22], [0.99, 0.88, 0.55]], [[0.22, 0.25, 0.32], [0.90, 0.88, 0.84]]];
function buildKoi(k) {                                       // nose toward +z, 0.5 m long
  const mb = new MB(), R = rng(400 + k), C = COATS[k], spots = Array.from({ length: 4 }, () => [(R() - 0.5) * 0.12, R() * 0.44 - 0.20, 0.05 + R() * 0.06, C[1 + (R() * (C.length - 1) | 0)]]);
  const L = 11, S = 8, prof = (t) => Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.07)), 0.62) * (t < 0.55 ? 1 : 1 - (t - 0.55) * 1.35), P = [];
  const paint = (x, y, z) => { if (y < -0.012) return [0.96, 0.92, 0.86].map((v, i) => v * 0.6 + C[0][i] * 0.4); for (const s of spots) if (Math.hypot(x - s[0], (z - s[1]) * 0.8) < s[2]) return s[3]; return C[0]; };
  for (let i = 0; i <= L; i++) { const t = i / L, z = 0.24 - t * 0.42, r = Math.max(0.004, prof(t) * 0.058), row = []; for (let j = 0; j < S; j++) { const a = j / S * 6.2832, x = Math.cos(a) * r, y = Math.sin(a) * r * 1.12; row.push({ p: [x, y, z], n: [Math.cos(a), Math.sin(a), 0.15 * (t - 0.4)], c: paint(x, y, z) }); } P.push(row); }
  const tri = (a, b, c) => { for (const v of [a, b, c]) mb.raw(v.p, v.n, v.c, 0); };
  for (let i = 0; i < L; i++) for (let j = 0; j < S; j++) { const k2 = (j + 1) % S; tri(P[i][j], P[i][k2], P[i + 1][k2]); tri(P[i][j], P[i + 1][k2], P[i + 1][j]); }
  const fin = (pts, n) => { const c = [0.98, 0.90, 0.80].map((v, i) => v * 0.55 + C[1][i] * 0.45); for (const s of [1, -1]) for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) mb.raw(p, n.map(v => v * s), c, 0); };
  fin([[0, 0, -0.17], [0, 0.075, -0.30], [0, 0.02, -0.265], [0, -0.06, -0.295]], [1, 0, 0]); fin([[0, 0.05, 0.05], [0, 0.10, -0.03], [0, 0.045, -0.09]], [1, 0, 0]);
  for (const s of [-1, 1]) fin([[s * 0.045, -0.02, 0.12], [s * 0.13, -0.035, 0.05], [s * 0.055, -0.03, 0.06]], [0, 1, 0]);
  return mb.finish();
}
export function createKoi(R, body) {                          // body(name): the dressed mesh of a fish with a spine, once there is one (js/animals.js)
  const mesh = COATS.map((_, k) => R.mesh(buildKoi(k))), fish = [], home = { x: 0, z: 0, on: false }; let look = 0;
  const deep = (x, z) => flowAt(x, z)[2] > 0.75 && heightAt(x, z) < WATER_Y - 0.5;
  function settle(cx, cz) {                                  // deep water within sight, for the school to be in
    let best = null; for (let i = 0; i < 70; i++) { const a = i * 2.4, r = 2 + i * 0.32, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (!deep(x, z)) continue; const f = flowAt(x, z), s = f[2] - Math.hypot(f[0], f[1]) * 0.7 - r * 0.04; if (!best || s > best.s) best = { s, x, z }; }
    if (!best) { home.on = false; return; } home.x = best.x; home.z = best.z; home.on = true;
    if (!fish.length) for (let i = 0; i < 11; i++) fish.push({ k: i % 5, s: 0.8 + (i * 0.37 % 1) * 0.55, n: i, x: 0, z: 0, yaw: i, v: 0.3, ph: i * 1.7, y: -0.3 - (i % 4) * 0.07, up: 3 + i * 1.3, obj: R.object(), away: 1 });
    for (const f of fish) { f.x = best.x + Math.sin(f.ph * 5) * 0.8; f.z = best.z + Math.cos(f.ph * 3) * 0.8; }
  }
  return {
    fish, home,
    step(dt, at, H, ice, out, disturb, splash) {
      if ((look -= dt) < 0) { look = 1.5; if (!home.on || Math.hypot(home.x - at[0], home.z - at[2]) > 30) settle(at[0], at[2]); } if (!home.on || ice > 0.5 || !fish.length) return;
      let mx = 0, mz = 0; for (const f of fish) { mx += f.x; mz += f.z; } mx /= fish.length; mz /= fish.length; const t = performance.now() / 1000;
      if (Math.hypot(mx - home.x, mz - home.z) > 5) { home.x = mx * 0.5 + home.x * 0.5; }
      for (const f of fish) {
        let ax = (mx - f.x) * 0.25 + (home.x - f.x) * 0.30, az = (mz - f.z) * 0.25 + (home.z - f.z) * 0.30; const fl = flowAt(f.x, f.z);
        for (const o of fish) { if (o === f) continue; const dx = f.x - o.x, dz = f.z - o.z, q = dx * dx + dz * dz; if (q < 0.45) { ax += dx / (q + 0.05) * 0.16; az += dz / (q + 0.05) * 0.16; } else if (q < 3) { ax += Math.sin(o.yaw) * 0.05; az += Math.cos(o.yaw) * 0.05; } }
        ax += Math.sin(t * 0.5 + f.ph * 3) * 0.5 - fl[0] * 0.8; az += Math.cos(t * 0.43 + f.ph * 2) * 0.5 - fl[1] * 0.8;
        const hx = f.x - H.x, hz = f.z - H.z, hd = Math.hypot(hx, hz); if (hd < 3.4 && H.moving) { if (f.away > 0.8) { f.away = 0; disturb?.(f.x, f.z, 0.35, 0.05); } } f.away = Math.min(1, f.away + dt * 0.45); if (f.away < 0.9) { ax += hx / (hd + 0.1) * 5; az += hz / (hd + 0.1) * 5; }
        const e = 0.55, sx = flowAt(f.x + e, f.z)[2] - flowAt(f.x - e, f.z)[2], sz = flowAt(f.x, f.z + e)[2] - flowAt(f.x, f.z - e)[2]; if (fl[2] < 0.8) { ax += sx * 5; az += sz * 5; }      // away from the bank
        const want = Math.atan2(ax, az); let d = (want - f.yaw) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832; const turn = Math.max(-2.6, Math.min(2.6, d * 2.4)); f.yaw += turn * dt;
        const go = 0.22 + Math.min(0.9, Math.hypot(ax, az) * 0.20) + (1 - f.away) * 2.0 + Math.hypot(fl[0], fl[1]) * 0.9; f.v += (go - f.v) * Math.min(1, dt * 3);
        const nx = f.x + (Math.sin(f.yaw) * f.v + fl[0] * 0.9) * dt, nz = f.z + (Math.cos(f.yaw) * f.v + fl[1] * 0.9) * dt; if (flowAt(nx, nz)[2] > 0.22) { f.x = nx; f.z = nz; } else f.yaw += dt * 4;
        f.ph += dt * (3 + f.v * 7); if ((f.up -= dt) < 0) { if (f.up < -1.2) { f.up = 7 + Math.random() * 12; disturb?.(f.x + Math.sin(f.yaw) * 0.2, f.z + Math.cos(f.yaw) * 0.2, 0.22, 0.03); } }
        // now and then a trout comes right out of the water
        const trout = f.k % 5 !== 0 && f.k !== 3; if (trout && ice < 0.1 && (f.leapT = (f.leapT ?? 9 + f.ph * 3 % 30) - dt) < 0 && fl[2] > 0.8) { f.leap = 0.0001; f.leapT = 25 + Math.random() * 60; disturb?.(f.x, f.z, 0.3, 0.06); splash?.(f.x, f.z); }
        let hop = 0, nod = 0; if (f.leap) { f.leap += dt / 0.85; if (f.leap >= 1) { f.leap = 0; disturb?.(f.x, f.z, 0.4, 0.08); splash?.(f.x, f.z); } else { hop = Math.sin(f.leap * Math.PI) * 0.75 - f.y * 0.6; nod = -Math.cos(f.leap * Math.PI) * 0.95; f.x += Math.sin(f.yaw) * dt * 1.1; f.z += Math.cos(f.yaw) * dt * 1.1; } }
        const ms = body && body(trout ? 'trout' : 'koi'); if (ms?.as.body) { if (!f.cr) f.cr = createCritter(f.ph); const k = f.s * (trout ? 1.15 : 1.05), y1 = WATER_Y + (f.up < 0 ? -0.07 : f.y) + hop, c1 = Math.cos(f.yaw) * k, s1 = Math.sin(f.yaw) * k; f.obj.set(new Float32Array([c1, 0, -s1, 0, 0, k, 0, 0, s1, 0, c1, 0, f.x, y1, f.z, 1]), null, 0, 0, 0, 0, f.cr.pose(dt, { v: f.v * 1.4 + (f.leap ? 2 : 0), turn: turn * 0.5, nod })); out.push({ mesh: ms, obj: f.obj, count: ms.count, noShadow: !f.leap }); continue; }
        const y = WATER_Y + (f.up < 0 ? -0.09 : f.y), c = Math.cos(f.yaw) * f.s, s = Math.sin(f.yaw) * f.s, m = new Float32Array([c, 0, -s, 0, 0, f.s, 0, 0, s, 0, c, 0, f.x, y, f.z, 1]);
        f.obj.set(m, null, 1, 0, 0.05 + Math.min(0.06, f.v * 0.03) + Math.abs(turn) * 0.008, f.ph); out.push({ mesh: mesh[f.k], obj: f.obj, count: mesh[f.k].count, noShadow: true });
      }
    },
  };
}
