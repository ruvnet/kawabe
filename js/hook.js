// The hook and line (docs/adr/0096): a kaginawa. Where there is something above him to catch on, a mark shows on it: a lip of rock, a roof, a bough, the beam of a gate. Tapped, the line draws him up to it;
// held, he swings from it, and lets go into the air. Thrown at somebody it brings them to him, or him to them if they are the heavier.
import { MB, M } from './geo.js';
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), REACH = 23;

export function createHook(Q) {
  const { X, H, U, sound } = Q, { R, toast } = X, K = { at: null, run: null, told: 0, swings: 0 }; let lookT = 0, mesh = null, prong = null, tag = null, key = ''; const rope = R.object(), claw = R.object(); Q.hooks = [];      // Q.hooks: beams and rings to catch on: { x, y, z, name }
  const have = () => (Q.pack.bag.hook | 0) > 0, can = () => have() && Q.mode === 'adv' && !Q.room && !Q.cage && !H.ride && !Q.air.aloft && !Q.swim.under && !Q.boat.on && !U.dlg && Q.cut <= 0 && (H.st === 'free' || H.st === 'pose');
  const big = (e) => e.boss || (e.K?.size || 1) > 1.15 || e.type === 'still';
  function foe(yaw) { let b = null, bs = 1e9; for (const e of Q.E) { if (e.dead || e.hid > 0) continue; const d = Math.hypot(e.x - H.x, e.z - H.z), a = Math.abs(Q.angDiff(Math.atan2(e.x - H.x, e.z - H.z), yaw)); if (d < 3.4 || d > 15 || a > 0.42) continue; const s = d * 0.1 + a * 6; if (s < bs) { bs = s; b = e; } } return b; }
  const flat = (x, z) => { const e = 0.45, y = Q.floorY(x, z), gx = Math.abs(Q.floorY(x + e, z) - Q.floorY(x - e, z)) / (2 * e), gz = Math.abs(Q.floorY(x, z + e) - Q.floorY(x, z - e)) / (2 * e); return Math.hypot(gx, gz) < 0.95 ? y : null; };
  // a place to catch on, ahead of where the eye is looking
  function find() {
    const yaw = Q.cam.yaw + Math.PI, o = [H.x, H.y + 1.5, H.z], best = { s: 1e9 }; const put = (x, y, z, kind, extra = 0) => { const dx = x - o[0], dy = y - o[1], dz = z - o[2], h = Math.hypot(dx, dz), d = Math.hypot(h, dy); if (d > REACH || d < 3.2 || y < H.y + 2.0) return; const a = Math.abs(Q.angDiff(Math.atan2(dx, dz), yaw)), s = a * 7 + Math.abs(h - 9) * 0.10 - Math.min(12, dy) * 0.16 + extra; if (a < 0.62 && s < best.s) Object.assign(best, { s, p: [x, y, z], kind, d }); };
    for (const h of Q.hooks) if (Math.abs(h.x - H.x) < REACH && Math.abs(h.z - H.z) < REACH) put(h.x, h.y, h.z, 'beam', -1.2);
    const city = Q.city?.near(H.x, H.z, 8); for (const a of [0, -0.22, 0.22, -0.45, 0.45]) {
      const s = Math.sin(yaw + a), c = Math.cos(yaw + a); let prev = Q.floorY(H.x, H.z), top = null; for (let r = 1.5; r < 20; r += 0.9) { const x = H.x + s * r, z = H.z + c * r; if (city) { const q = Q.city.roof(x, z); if (q > H.y + 2.2 && q < H.y + 19) { put(x + s * 0.5, q, z + c * 0.5, 'roof', Math.abs(a)); break; } } const g = X.groundY(x, z), rise = (g - prev) / 0.9; if (rise > 1.15) top = 1; else if (top && g > H.y + 2.2) { if (flat(x, z) != null) { put(x, g, z, 'rock', Math.abs(a)); break; } } prev = g; }
      if (top && best.kind == null) { for (let r = 17; r > 3; r -= 1.2) { const x = H.x + s * r, z = H.z + c * r, g = X.groundY(x, z); if (g > H.y + 4 && Math.hypot(r, g - o[1]) < REACH - 1) { put(x, g, z, 'face', 2); break; } } } }
    const T = (beyondAt() ? window.__roam?.near(H.x + Math.sin(yaw) * 8, H.z + Math.cos(yaw) * 8, 11) : Q.wilds.treesBy?.(H.x + Math.sin(yaw) * 8, H.z + Math.cos(yaw) * 8, 11)) || []; for (const t of T) put(t.x, X.groundY(t.x, t.z) + 6.2, t.z, 'bough', 1.1);
    return best.p ? best : null;
  }
  const beyondAt = () => H.x < -30 || H.z < -30 || H.x > 150 || H.z > 150;
  K.throw = () => {
    if (K.run || !can()) { if (!have()) toast('You have no hook and line.'); return; } const yaw = Q.cam.yaw + Math.PI, e = foe(yaw); if (e) { H.yaw = Math.atan2(e.x - H.x, e.z - H.z); return go({ e, p: [e.x, e.y + 1.1, e.z], kind: 'foe' }); } const a = K.at || find(); if (!a) return toast('Nothing to catch on from here.'); go({ p: a.p, kind: a.kind });
  };
  function go(o) { const d = Math.hypot(o.p[0] - H.x, o.p[1] - H.y - 1.3, o.p[2] - H.z); K.run = { ...o, st: 'fly', t: 0, T: Math.max(0.1, d / 48), from: [H.x, H.y + 1.3, H.z], air: H.hop }; if (!o.e) H.yaw = Math.atan2(o.p[0] - H.x, o.p[2] - H.z); H.guard = false; sound.sfx('swing', 2); if (!H.hop && !H.ride) { H.vx *= 0.3; H.vz *= 0.3; } }
  K.line = (p, where) => { if (K.run || H.ride || Q.room) return; const d = Math.hypot(p[0] - H.x, p[1] - H.y - 1.3, p[2] - H.z); if (d > 48) return toast('The line is not as long as that.'); K.run = { p, kind: where === 'tree' ? 'bough' : flat(p[0], p[2]) != null ? 'rock' : 'face', st: 'taut', t: 0, T: 0.12, from: [H.x, H.y + 1.3, H.z] }; };      // (a rope arrow has stuck in something: js/aim.js)
  K.reel = (e) => { if (!K.run && !e.dead) K.run = { e, p: [e.x, e.y + 1.1, e.z], kind: 'foe', st: 'taut', t: 0, T: 0.05, from: [H.x, H.y + 1.3, H.z] }; };
  K.drop = (vel) => { const r = K.run; if (!r) return; K.run = null; if (r.st === 'fly' || r.st === 'taut' || r.e) return; const f = Q.floorY(H.x, H.z); H.st = 'free'; if (H.y > f + 0.25) { H.hop = true; H.hopT = 0.1; H.top = H.y; H.air = 0.9; H.high = H.y - f; if (vel) { H.vx = vel[0]; H.vy = vel[1]; H.vz = vel[2]; } } else { H.hop = false; H.y = f; H.dip = 0.4; } };
  // true: the line has him
  K.step = (dt, mx, my, yw, mag) => {
    if ((lookT -= dt) <= 0) { lookT = 0.22; K.at = !K.run && can() && !Q.aim?.on ? find() : null; } hud(); const r = K.run; if (!r) return false; r.t += dt; if (H.st === 'dead' || H.st === 'hurt' || H.st === 'limp' || Q.room) { K.run = null; return false; }
    if (r.e) { if (r.e.dead) { K.run = null; return false; } r.p = [r.e.x, r.e.y + 1.1, r.e.z]; }
    if (r.st === 'fly' || r.st === 'taut') { if (r.t < r.T) return false; r.t = 0; sound.sfx('clank'); Q.burst(r.p[0], r.p[1], r.p[2], 5, [1.3, 1.1, 0.7], 2); if (r.e) { if (big(r.e)) { r.st = 'pull'; r.v = 4; } else { r.st = 'bring'; r.a = [r.e.x, r.e.z]; r.e.stun = Math.max(r.e.stun || 0, 1.5); } } else { r.L = Math.hypot(r.p[0] - H.x, r.p[1] - H.y - 1.9, r.p[2] - H.z); r.st = U.held.hook && r.p[1] > H.y + 2.3 && (r.kind === 'bough' || r.kind === 'beam' || r.air || r.kind === 'roof') ? 'swing' : 'pull'; r.v = 3; r.vel = H.hop ? [H.vx, H.vy, H.vz] : [Math.sin(H.yaw) * 5, 6.5, Math.cos(H.yaw) * 5]; if (r.st === 'swing') K.swings++; } H.hop = false; H.high = 0; if (!K.told) { K.told = 1; toast('Tap to be drawn up. Hold to swing, and let go at the top of it.'); } return r.st !== 'bring'; }
    if (r.st === 'bring') { const u = Math.min(1, r.t / 0.38), k = u * u * (3 - 2 * u), a = Math.atan2(r.a[0] - H.x, r.a[1] - H.z), x = H.x + Math.sin(a) * 1.9, z = H.z + Math.cos(a) * 1.9; r.e.x = r.a[0] + (x - r.a[0]) * k; r.e.z = r.a[1] + (z - r.a[1]) * k; r.e.kx = r.e.kz = 0; if (u >= 1) { K.run = null; H.riposte = Math.max(H.riposte || 0, 0.9); sound.sfx('slam'); Q.burst(r.e.x, r.e.y + 0.3, r.e.z, 8, [0.8, 0.76, 0.66], 2.5); } return false; }
    H.st = 'free'; H.vx = H.vz = 0; H.amp = 0; H.guard = false; H.deep = 0;
    if (r.st === 'pull') {
      const hand = 1.9, dx = r.p[0] - H.x, dy = r.p[1] - (H.y + (r.kind === 'foe' ? 1.0 : hand)), dz = r.p[2] - H.z, d = Math.hypot(dx, dy, dz) || 1; r.v = Math.min(19, r.v + 44 * dt); const s = Math.min(d, r.v * dt); let x = H.x + dx / d * s, y = H.y + dy / d * s, z = H.z + dz / d * s; const f = X.groundY(x, z); if (y < f + 0.15) y = f + 0.15; H.x = x; H.y = y; H.z = z; H.yaw = Math.atan2(r.p[0] - H.x, r.p[2] - H.z) || H.yaw; const flatD = Math.hypot(r.p[0] - H.x, r.p[2] - H.z);
      if (r.kind === 'foe' ? flatD < 1.7 : d < 0.75 || r.t > 2.6 || (flatD < 1.1 && H.y > r.p[1] - 1.2)) {
        if (r.kind === 'foe') { K.run = null; H.y = Q.floorY(H.x, H.z); H.riposte = 1.1; Q.hurtEnemy(r.e, 2, 2, false, null, H); H.dip = 0.3; return true; }
        K.run = null; if (r.kind === 'bough' || r.kind === 'beam') { H.hop = true; H.hopT = 0; H.top = H.y; H.air = 1; H.high = 2; const s2 = Math.sin(H.yaw), c2 = Math.cos(H.yaw); H.vy = 8.2; H.vx = s2 * 5; H.vz = c2 * 5; sound.sfx('leap'); return true; }
        const s2 = Math.sin(H.yaw), c2 = Math.cos(H.yaw); let put = null; for (const q of [0, 0.5, 1.0, 1.5]) { const x2 = r.p[0] + s2 * q, z2 = r.p[2] + c2 * q; if (Q.heroStand(x2, z2, 0.12) && (r.kind === 'roof' || flat(x2, z2) != null)) { put = [x2, z2]; break; } }
        if (r.kind === 'roof') { const t = Q.city.roof(...(put || [r.p[0], r.p[2]])); if (put) { H.x = put[0]; H.z = put[1]; } H.y = Math.max(t, r.p[1]) + 0.05; H.dip = 0.6; sound.sfx('land', 0.6); } else if (put && r.kind !== 'face') { H.x = put[0]; H.z = put[1]; H.y = Q.floorY(H.x, H.z); H.dip = 0.7; sound.sfx('land', 0.6); } else { H.x = r.p[0]; H.z = r.p[2]; H.y = Q.floorY(H.x, H.z); Q.grip.hold?.(); }
      }
      return true;
    }
    // swinging: a weight on a line
    { const V = r.vel, steer = mag > 0.1 ? 8.5 : 0; r.L = Math.max(3.0, r.L - dt * (r.t < 0.5 && !r.air ? 7 : r.L > 8 ? 3.4 : 0.5)); V[0] += Math.sin(yw) * mag * steer * dt; V[2] += Math.cos(yw) * mag * steer * dt; V[1] -= 21 * dt; V[0] *= 1 - 0.10 * dt; V[2] *= 1 - 0.10 * dt; let x = H.x + V[0] * dt, y = H.y + V[1] * dt, z = H.z + V[2] * dt; const ax = r.p[0], ay = r.p[1] - 1.9, az = r.p[2]; let dx = x - ax, dy = y - ay, dz = z - az, d = Math.hypot(dx, dy, dz) || 1; if (d > r.L) { const nx = dx / d, ny = dy / d, nz = dz / d; x = ax + nx * r.L; y = ay + ny * r.L; z = az + nz * r.L; const vn = V[0] * nx + V[1] * ny + V[2] * nz; if (vn > 0) { V[0] -= vn * nx; V[1] -= vn * ny; V[2] -= vn * nz; } }
      const f = X.groundY(x, z), c = Q.city?.near(x, z, 8) ? Q.city.roof(x, z) : -99; if (y < f + 0.1 && r.t < 0.7) { y = f + 0.1; V[1] = Math.max(V[1], 1); } else if (y < f + 0.1) { H.x = x; H.z = z; H.y = f; K.drop(); return true; } if (c > y + 0.1 && c < y + 1.4 && V[1] < 1) { H.x = x; H.z = z; H.y = c + 0.05; K.run = null; H.dip = 0.5; sound.sfx('land', 0.6); return true; } H.x = x; H.y = Math.max(y, f - 0.5); H.z = z; if (Math.hypot(V[0], V[2]) > 1.2) H.yaw += Q.angDiff(Math.atan2(V[0], V[2]), H.yaw) * Math.min(1, dt * 6);
      if (!U.held.hook || r.t > 9) { const up = Math.max(V[1], 1) + 2.6; K.drop([V[0] * 1.08, up, V[2] * 1.08]); sound.sfx('leap'); } }
    return true;
  };
  // press: another button while the line has him
  K.press = (a) => { const r = K.run; if (!r || r.st === 'fly' || r.st === 'taut' || r.st === 'bring') return false; if (a === 'jump' || a === 'b') K.drop(r.st === 'pull' ? [Math.sin(H.yaw) * 6, 5, Math.cos(H.yaw) * 6] : [r.vel[0], Math.max(2, r.vel[1]) + 2, r.vel[2]]); return true; };
  K.hang = () => (K.run && (K.run.st === 'pull' || K.run.st === 'swing') ? 1 : 0);
  K.draw = (opaque) => {
    const r = K.run; if (!r) return; if (!mesh) { const mb = new MB(); mb.limb([0, 0, 0], [0, 1, 0], 0.022, 0.022, [0.56, 0.46, 0.30], 5); mesh = R.mesh(mb.finish()); const q = new MB(), I = [0.34, 0.35, 0.38]; q.limb([0, -0.02, 0], [0, 0.20, 0], 0.022, 0.018, I, 6); for (let k = 0; k < 4; k++) { const a = k * 1.571, c = Math.cos(a), s = Math.sin(a); q.limb([0, 0.18, 0], [c * 0.13, 0.20, s * 0.13], 0.016, 0.014, I, 5); q.limb([c * 0.13, 0.20, s * 0.13], [c * 0.15, 0.07, s * 0.15], 0.014, 0.003, I, 5); } prong = R.mesh(q.finish()); }
    const u = r.st === 'fly' ? clamp(r.t / r.T) : 1, s = Math.sin(H.yaw), c = Math.cos(H.yaw), a = K.hang() ? [H.x, H.y + 2.0, H.z] : [H.x + s * 0.4, H.y + 1.3, H.z + c * 0.4], b = [a[0] + (r.p[0] - a[0]) * u, a[1] + (r.p[1] - a[1]) * u + Math.sin(u * 3.14) * (r.st === 'fly' ? 1.2 : 0), a[2] + (r.p[2] - a[2]) * u]; lay(rope, a, b, true); opaque.push({ mesh, obj: rope, count: mesh.count }); lay(claw, b, [b[0] + (b[0] - a[0]) * 0.1, b[1] + (b[1] - a[1]) * 0.1, b[2] + (b[2] - a[2]) * 0.1], false); opaque.push({ mesh: prong, obj: claw, count: prong.count });
  };
  const lay = (o, a, b, long) => { let x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2]; const L = Math.hypot(x, y, z) || 1e-3, k = long ? L : 1; x /= L; y /= L; z /= L; let ux = z, uz = -x, l = Math.hypot(ux, uz); if (l < 0.05) { ux = 1; uz = 0; l = 1; } ux /= l; uz /= l; const vx = -uz * y, vy = uz * x - ux * z, vz = ux * y; o.set([ux, 0, uz, 0, x * k, y * k, z * k, 0, vx, vy, vz, 0, a[0], a[1], a[2], 1], null); };
  function hud() {
    const e = can() && !K.run && !Q.aim?.on ? foe(Q.cam.yaw + Math.PI) : null, show = !!(e || K.at) && !K.run; if (show) { const p = e ? [e.x, e.y + 1.1, e.z] : K.at.p, s = X.project(p); tag = tag || (() => { const d = document.createElement('div'); d.id = 'hookmark'; d.setAttribute('aria-hidden', 'true'); document.body.append(d); return d; })(); if (s) { if (tag.hidden) tag.hidden = false; tag.style.transform = `translate3d(${Math.round(s[0])}px,${Math.round(s[1])}px,0)`; } else tag.hidden = true; } else if (tag && !tag.hidden) tag.hidden = true;
    const k = K.hang() ? 'on' : show ? (e ? 'foe' : 'at') : ''; if (k !== key) { key = k; U.hookable?.(k); }
  }
  K.save = () => ({ t: K.told }); K.load = (d) => { K.run = null; K.told = d?.t | 0; if (!have()) { Q.pack.bag.hook = 1; Q.pack.news.add('hook'); } };
  return K;
}
