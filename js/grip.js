// Climbing (docs/adr/0093). A face of rock too steep to walk up is climbed: walk into it, or leap at it, and he takes hold. The stick is then up, down and across;
// Leap throws him up to higher holds (or, pulling away, off the rock), Let go lets go. Strength runs out while he climbs and comes back while he hangs still, so a wall is
// a matter of choosing where to rest and never a wall for good. Ladders are climbed rung by rung with the same four holds (js/puppet.js, HOLDS).
// What is too steep to stand on and is not held on to, he slides down.
import { REACH, STAY } from './puppet.js';
import { WATER_Y } from './geo.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAKE = 1.5, LEAVE = 1.02, SLIDE = 1.72;      // rise over run: where he takes hold, where he stands up again, where he cannot stand
const PACE = 1.65, LASTS = 20, RESTS = 9;                  // paces a second along the rock; seconds of climbing in him; seconds of hanging still to get it all back

export function createGrip(Q) {
  const { X, H, U, sound } = Q, { toast } = X, G = { on: false, k: 0, str: 1, yaw: 0, tilt: 0, ph: 0, dx: 0, dy: 1, go: 0, leap: 0, top: 0, skid: 0, lad: null, slip: false, high: 0, climbed: 0 };
  let want = 0, loose = 0, rest = 0, told = false, scrape = 0, n0 = [0, 0, 0];
  const T = 1.02, TURN = REACH * T / STAY;                 // how much rock goes by in one turn of the four holds
  const wild = (x, z) => !Q.city?.near(x, z, 6);
  const can = () => !H.aboard && !Q.room && !Q.cage && !H.ride && !Q.air.aloft && !Q.swim.on && !Q.boat.on && H.st !== 'dead' && H.st !== 'hurt' && !U.dlg && Q.cut <= 0;
  const lean = (x, z, e = 0.5) => { const gx = (Q.floorY(x + e, z) - Q.floorY(x - e, z)) / (2 * e), gz = (Q.floorY(x, z + e) - Q.floorY(x, z - e)) / (2 * e); return [gx, gz, Math.hypot(gx, gz)]; };
  const rise = (yw, d) => (Q.floorY(H.x + Math.sin(yw) * d, H.z + Math.cos(yw) * d) - Q.floorY(H.x, H.z)) / d;
  const grit = (n, s = 0.05) => { for (let i = 0; i < n; i++) Q.fxAdd('puff', { x: H.x + (Math.random() - 0.5) * 0.5, y: H.y + 0.1 + Math.random() * 0.3, z: H.z + (Math.random() - 0.5) * 0.5, vx: (Math.random() - 0.5) * 0.8, vz: (Math.random() - 0.5) * 0.8, vy: 0.2, g: 5, life: 0.5 + Math.random() * 0.3, s: s * (0.6 + Math.random()), col: [0.66, 0.62, 0.54] }); };
  const wet = () => X.weather?.now.rain > 0.3 || X.weather?.now.snow > 0.5;
  const strong = () => 1 + 0.02 * (Q.path?.lv || 1) + (Q.gear?.trait('leaping') ? 0.25 : 0);

  function take(g) {
    G.on = true; G.slip = false; G.leap = 0; G.top = 0; want = 0; G.skid = 0; G.yaw = Math.atan2(g[0], g[1]); H.hop = false; H.high = 0; H.vy = 0; H.guard = false; H.wind = 0; H.st = 'free'; G.dx = 0; G.dy = 1; G.from = H.y; U.gripped?.(true); sound.sfx('step'); grit(3);
    if (!told) { told = true; toast('You have hold of the rock. Push to climb, rest when the ring runs low. Leap jumps to higher holds.'); }
  }
  G.leave = (push) => { if (!G.on) return; G.on = false; G.lad = null; U.gripped?.(false); U.breath?.(null); G.climbed += Math.max(0, H.y - (G.from ?? H.y)); if (push) { H.hop = true; H.hopT = 0.05; H.vy = push[2]; H.vx = push[0]; H.vz = push[1]; H.high = 0.05; H.air = 0.9; H.y += 0.05; } };
  // brought up against a face by the line (js/hook.js)
  G.hold = () => { const g = lean(H.x, H.z); if (g[2] > LEAVE) { take(g); G.k = 0.5; return true; } return false; };
  // the buttons, while he has hold
  G.press = (a) => {
    if (!G.on) return false;
    if (a === 'jump') {
      if (G.lad) return true; const back = G.dy < -0.35 && G.go > 0.3; if (back) { const s = Math.sin(G.yaw), c = Math.cos(G.yaw); G.leave([-s * 5.2, -c * 5.2, 5.4]); H.yaw = G.yaw + Math.PI; sound.sfx('leap'); return true; }
      if (G.leap <= 0 && G.str > 0.1) { G.leap = 0.36; G.str -= 0.15 / strong(); if (G.go < 0.2) { G.dx = 0; G.dy = 1; } sound.sfx('leap'); grit(5); } return true;
    }
    if (a === 'b') { const s = Math.sin(G.yaw), c = Math.cos(G.yaw); G.leave([-s * 1.6, -c * 1.6, 0.6]); return true; }
    return a !== 'wing' && a !== 'eagle' && a !== 'q';
  };
  // out of deep water on to the rock that stands in it: Rise, facing it
  G.haul = () => { for (let d = 0.3; d < 2; d += 0.15) { const x = H.x + Math.sin(H.yaw) * d, z = H.z + Math.cos(H.yaw) * d, y = Q.floorY(x, z); if (y < WATER_Y - 0.1) continue; const g = lean(x, z); if (g[2] < TAKE || !Q.heroStand(x, z, 0.12)) return false; Q.swim.leave(); H.x = x; H.z = z; take(g); G.k = 0.4; G.leap = 0.2; G.dx = 0; G.dy = 1; sound.sfx('splash'); return true; } return false; };
  // up a ladder: to = where he steps off
  G.ladder = (x, z, yaw, y1, to) => { G.on = true; G.top = G.leap = 0; G.slip = false; G.yaw = H.yaw = yaw; G.lad = { x, z, y0: Q.floorY(x, z), y1, to, v: Math.max(2.1, (y1 - H.y) / 4.5), off: 0 }; G.from = H.y; H.hop = false; H.guard = false; H.st = 'free'; H.vx = H.vz = 0; U.gripped?.(true); };
  function rungs(dt) {
    const L = G.lad; G.k += (1 - G.k) * Math.min(1, dt * 9); G.tilt += (0.06 - G.tilt) * Math.min(1, dt * 8); G.dx = 0; G.dy = 1; H.yaw = G.yaw; H.vx = H.vz = 0;
    if (!L.off) { H.x += (L.x - H.x) * Math.min(1, dt * 9); H.z += (L.z - H.z) * Math.min(1, dt * 9); const d = L.v * dt; H.y += d; G.go = 1; G.ph = (G.ph + d / TURN * 6.28318) % 6.28318; if ((scrape -= dt) <= 0) { scrape = 0.3; sound.sfx('step'); } if (H.y > L.y1 - 0.75) { L.off = 1e-3; L.a = [H.x, H.y, H.z]; } return true; }
    L.off = Math.min(1, L.off + dt / 0.5); const u = L.off, h = ss(0, 0.6, u), f = ss(0.35, 1, u); H.y = L.a[1] + (L.to[2] - L.a[1]) * h; H.x = L.a[0] + (L.to[0] - L.a[0]) * f; H.z = L.a[2] + (L.to[1] - L.a[2]) * f; G.k = 1 - f; G.go = 0; if (u >= 1) { H.dip = 0.5; G.leave(); sound.sfx('land', 0.5); } return true;
  }
  const way = (yw, m) => { const d = Q.angDiff(yw, G.yaw); return [Math.sin(d) * m, Math.cos(d) * m]; };

  // true when he is on the rock (or sliding down it) and has been moved
  G.step = (dt, mag, yw) => {
    if (!G.on) { G.k = Math.max(0, G.k - dt * 5); rest += dt; if (rest > 0.4 && !H.hop) G.str = Math.min(1, G.str + dt * 0.45); if (G.str > 0.995 || rest > 3) { if (G.shown) { G.shown = false; U.breath?.(null); } } else if (G.shown) U.breath?.(G.str, false, 'grip'); }
    if (!can()) { if (G.on) { G.leave(H.st === 'hurt' ? [H.kx * 0.4, H.kz * 0.4, 1] : null); } G.skid = 0; want = 0; return false; }
    if (G.lad) return rungs(dt);
    if (!G.on) {
      if (!wild(H.x, H.z) || Q.mode !== 'adv') { want = 0; G.skid = 0; return false; }
      const g = lean(H.x, H.z), up = mag > 0.3 && Math.cos(Q.angDiff(yw, Math.atan2(g[0], g[1]))) > 0.45, near = H.hop ? H.high < 1.1 : true;
      // into the rock
      const wall = up && near && (g[2] > TAKE || rise(yw, 0.5) > TAKE + 0.15) && rise(yw, 1.1) > TAKE - 0.1 && rise(yw, 2) > 1.15 && (H.st === 'free') && !U.held.g;
      want = wall ? want + dt * (H.hop || G.skid > 0 ? 4 : 1) : 0; if (want > 0.2 && G.str > 0.12) { const f = lean(H.x + Math.sin(yw) * 0.4, H.z + Math.cos(yw) * 0.4); take(f[2] > g[2] ? f : g); rest = 0; }
      else {
        // or down it
        const down = Math.atan2(-g[0], -g[1]); if (H.hop || g[2] < (G.skid > 0 ? 1.2 : SLIDE) || (!G.skid && rise(down, 2) > -1.3) || Q.decks.some((d) => Math.abs(H.x - d.x) < d.hw && Math.abs(H.z - d.z) < d.hd && H.y > d.y - 0.4)) { if (G.skid > 0) { H.vx = H.gx || 0; H.vz = H.gz || 0; } G.skid = 0; loose = 0; return false; }
        if ((loose += dt) < 0.25 || H.st === 'attack') return false;
        const l = 1 / g[2], a = Math.atan(g[2]), px = -g[0] * l, pz = -g[1] * l; G.skid = Math.min(8, Math.max(G.skid, 1.2) + (23 * Math.sin(a) * 0.5 - 5) * dt); const v = G.skid * Math.cos(a), sx = mag > 0.1 ? Math.sin(yw) * mag * 1.6 : 0, sz = mag > 0.1 ? Math.cos(yw) * mag * 1.6 : 0; H.gx = px * v + sx; H.gz = pz * v + sz; const x0 = H.x, z0 = H.z; Q.moveBody(H, H.gx * dt, H.gz * dt); H.vx = (H.x - x0) / dt; H.vz = (H.z - z0) / dt; if (Math.hypot(H.vx, H.vz) < 0.3 * v) G.skid *= 0.8;
        if (G.skid > 7.4 && g[2] > 1.9 && Q.death) { const v0 = G.skid; H.top = H.y; if (Q.death.limp([px * v0 * 0.7, -v0 * 0.5 + 1.5, pz * v0 * 0.7], [pz * 5, 0, -px * 5], 'slide')) { G.skid = 0; return true; } }      // (too fast to keep his feet: the mountain has him)
        H.y += (Q.floorY(H.x, H.z) - H.y) * Math.min(1, dt * 22); H.yaw += Q.angDiff(Math.atan2(px, pz), H.yaw) * Math.min(1, dt * 6); H.amp = 0; H.dip = Math.max(H.dip || 0, 0.55); if ((scrape -= dt) <= 0) { scrape = 0.09; grit(2, 0.07); if (Math.random() < 0.3) sound.sfx('step'); } return true;
      }
    }
    // ---- on the rock
    rest = 0; G.shown = true; const g = lean(H.x, H.z, 0.55), th = Math.atan(g[2]), to = Math.atan2(g[0], g[1]); G.yaw += Q.angDiff(to, G.yaw) * Math.min(1, dt * 7); H.yaw = G.yaw; G.k += (1 - G.k) * Math.min(1, dt * 9); G.tilt += (Math.PI / 2 - Math.max(0.85, th) - G.tilt) * Math.min(1, dt * 7);
    let [mx, my] = mag > 0.1 ? way(yw, Math.min(1, mag)) : [0, 0], pace = PACE * (wet() ? 0.8 : 1) * (H.slow > 0 ? 0.7 : 1) * (Q.path?.has('grip') ? 1.12 : 1);
    if (G.slip) { mx = 0; my = -1; pace = 3.4; if ((scrape -= dt) <= 0) { scrape = 0.1; grit(2); } if (g[2] < 1.25 || (G.str += dt * 0.05) > 0.2) G.slip = false; }
    if (G.leap > 0) { G.leap -= dt; const l = Math.hypot(G.dx, G.dy) || 1; mx = G.dx / l; my = G.dy / l; pace = 5.4 * Math.sin(clamp(G.leap / 0.36) * 2.4 + 0.5); }
    const m = Math.hypot(mx, my); if (m > 0.1 && G.leap <= 0) { const e = Math.min(1, dt * 7); G.dx += (mx / m - G.dx) * e; G.dy += (my / m - G.dy) * e; } G.go += ((m > 0.1 ? 1 : 0) - G.go) * Math.min(1, dt * 9);
    const s = Math.sin(G.yaw), c = Math.cos(G.yaw), flat = Math.cos(th), y0 = Q.floorY(H.x, H.z); let gone = 0;
    if (m > 0.1) for (const [kx, ky] of [[mx, my], [mx, 0], [0, my]]) {
      const ux = (s * ky * flat + c * kx) * pace * dt, uz = (c * ky * flat - s * kx) * pace * dt, x = H.x + ux, z = H.z + uz; if (Math.hypot(ux, uz) < 1e-5 || !Q.heroStand(x, z, 0.12) || Q.stonesNear(x, z).some((q) => q.rr > 0.9 && Math.hypot(q.x - x, q.z - z) < q.rr * 0.9)) continue;
      const dy = Q.floorY(x, z) - y0; if (Math.abs(dy) > 0.25 + pace * dt * 3.5) continue; gone = Math.hypot(ux, uz, dy); H.x = x; H.z = z; break;
    }
    G.ph = (G.ph + (G.leap > 0 ? 0.25 : 1) * gone / TURN * 6.28318) % 6.28318; H.vx = H.vz = 0; H.amp = 0; H.deep = 0; const fy = Q.floorY(H.x, H.z); H.y += (fy - H.y) * Math.min(1, dt * 20); if (gone > 0 && G.leap <= 0 && (scrape -= dt * m) <= 0) { scrape = 0.42; sound.sfx('step'); if (Math.random() < 0.5) grit(1); }
    // strength
    if (!G.slip && G.leap <= 0) G.str = clamp(G.str + (gone > 0.2 * pace * dt ? -dt / LASTS * (wet() ? 1.5 : 1) * (my < -0.3 ? 0.4 : 1) / strong() : dt / RESTS)); U.breath?.(G.str, false, 'grip'); if (G.str <= 0.001 && !G.slip) { G.slip = true; G.str = 0.02; if (Q.t - (G.said ?? -99) > 20) { G.said = Q.t; toast('Your hands give out. Hang still now and then to rest.'); } sound.sfx('roll'); }
    // over the top, or back on his feet at the bottom
    const e = my >= -0.1 ? 1 : -1, next = lean(H.x + s * 0.55 * e, H.z + c * 0.55 * e, 0.4)[2]; if (g[2] < LEAVE || (m > 0.1 && Math.abs(my) > 0.3 && next < 0.85 && g[2] < (e > 0 ? 1.9 : 1.6))) { const over = e > 0 && H.y - G.from > 1.2; G.leave(); G.str = Math.min(1, G.str + 0.1); if (over) { G.top = 0.42; H.dip = 0.9; sound.sfx('land', 0.5); H.vx = s * 2.4; H.vz = c * 2.4; if (H.y - G.from > 14 && !(G.high > H.y)) { G.high = H.y; Q.path?.gain(8, 'A long climb'); } } return true; }
    return true;
  };
  // where the body is drawn, and what its hands and feet are to do
  const LIMBS = { z: 0.34, ph: 0, dx: 0, dy: 1, go: 0, range: 1 };
  G.pose = () => { if (!G.on) return null; LIMBS.z = (G.lad ? 0.44 : 0.42); LIMBS.ph = G.ph; LIMBS.dx = G.dx; LIMBS.dy = G.dy; LIMBS.go = G.go; LIMBS.range = G.leap > 0 ? 1.25 : 1; return LIMBS; };
  G.body = (w, t) => {
    if (G.k < 0.01 || (!G.on && !G.top)) return null; const a = G.tilt * G.k, s = Math.sin(G.yaw), c = Math.cos(G.yaw), p = Math.cos(a), q = Math.sin(a), off = (G.lad ? 0 : 0.42 * 0.92 * t) * G.k;      // (the face's own upward line is his spine; he hangs a forearm's length out from it)
    return Q.scaled(new Float32Array([c, 0, -s, 0, s * q, p, c * q, 0, s * p, -q, c * p, 0, H.x - s * p * off, H.y + q * off, H.z - c * p * off, 1]), w, t, w);
  };
  return G;
}
