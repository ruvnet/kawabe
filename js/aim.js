// Aiming (docs/adr/0096). A tap with a bow in hand still looses at whatever he faces; kept down, the eye comes in over his shoulder and the arrow goes where it looks. The longer the draw, the faster and the
// harder. Arrows are things in the air, not rays: they rise and fall, stick in what they strike, and can find a head. Four kinds: plain ones without end, fire, whistle, and a rope arrow (js/hook.js).
import { MB, M } from './geo.js';
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), G = 9.5, TAP = 0.2;
export const ARROWS = [['plain', 'Plain', 'Without end'], ['fire', 'Fire', 'Burns what it strikes'], ['song', 'Whistle', 'They look where it lands'], ['rope', 'Rope', 'Pulls you to where it sticks']];
export const BAG = { fire: 'arrowfire', song: 'arrowsong', rope: 'arrowrope' };

export function createAim(Q) {
  const { X, H, U, sound } = Q, { R, toast } = X, A = { on: false, wait: 0, t: 0, draw: 0, pitch: 0.05, kind: 'plain', after: 0, air: [], stuck: [], at: null, foe: null, told: 0, slow: 0 }; let mesh = null, tip = null, xh = null, keyed = '';
  const arm = () => Q.fightKit.arms(), bow = (w = arm()) => w.base === 'yumi', fits = (w = arm()) => w.base === 'yumi' || w.base === 'shuriken', count = (k) => (k === 'plain' ? 1 : Q.pack.bag[BAG[k]] | 0);
  A.ready = () => fits() && !H.hand;
  A.next = () => { const i = ARROWS.findIndex((a) => a[0] === A.kind); for (let k = 1; k <= 4; k++) { const n = ARROWS[(i + k) % 4]; if (count(n[0]) > 0) { A.kind = n[0]; break; } } sound.sfx('ui'); const a = ARROWS.find((q) => q[0] === A.kind); U.moveName?.(`${a[1]} arrows`, false); };
  // Strike has gone down with something to loose in his hand. true: it is dealt with here
  A.begin = () => { if (!fits() || H.hand || Q.room || Q.cage || Q.air.aloft || Q.swim.on || H.st !== 'free' || !U.held.a || U.dlg) return false; A.wait = 1e-3; return true; };
  A.stop = () => { if (!A.on && !A.wait) return; A.on = false; A.wait = 0; A.draw = 0; U.aiming = false; document.body.classList.remove('aiming'); };
  const look = (cam) => { const cp = Math.cos(cam.pitch), d = [-Math.sin(cam.yaw) * cp, -Math.sin(cam.pitch), -Math.cos(cam.yaw) * cp]; return { o: [cam.tx - d[0] * cam.dist, cam.ty - d[1] * cam.dist, cam.tz - d[2] * cam.dist], d }; };
  const tall = (e) => (e.type === 'foe' ? 1.85 * (e.K?.size || 1) * (e.boss ? 1.16 : 1) : e.type === 'hopper' ? 1.0 : (e.h || 1.7) * (e.scale || 1)), base = (e) => e.y + (e.fly || 0) * 0.6;
  // what lies under the middle of the view
  function find(cam) {
    const { o, d } = look(cam); let best = null, bt = 60; for (const e of Q.E) { if (e.dead || e.hid > 0) continue; const h = tall(e), y = base(e) + h * 0.55, rx = e.x - o[0], ry = y - o[1], rz = e.z - o[2], t = rx * d[0] + ry * d[1] + rz * d[2]; if (t < cam.dist || t > bt) continue; const px = o[0] + d[0] * t - e.x, py = o[1] + d[1] * t, pz = o[2] + d[2] * t - e.z, off = Math.hypot(px, pz), r = (e.rad || 0.4) + 0.12 + t * 0.012; if (off < r && py > base(e) - 0.2 && py < base(e) + h + 0.25) { bt = t; best = e; } }
    let t = cam.dist + 0.5, hit = null; for (; t < bt; t += t < 15 ? 0.35 : 0.8) { const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t; if (y < solid(x, z, y)) { hit = [x, y, z]; break; } }
    if (hit) return { p: hit, e: null }; if (best) return { p: [o[0] + d[0] * bt, clamp(o[1] + d[1] * bt, base(best) + 0.1, base(best) + tall(best)), o[2] + d[2] * bt].map((v, i) => (i === 1 ? v : v + ((i ? best.z : best.x) - v) * 0.6)), e: best }; return { p: [o[0] + d[0] * 46, o[1] + d[1] * 46, o[2] + d[2] * 46], e: null };
  }
  const solid = (x, z, y) => { const g = X.groundY(x, z), c = Q.city?.near(x, z, 8) ? Q.city.roof(x, z) : -99; return c > g && y > c - 3.2 ? c : g; };
  function trunk(x, y, z) { for (const c of Q.stonesNear(x, z)) { const d = Math.hypot(x - c.x, z - c.z); if (d < c.rr * 0.92 && y < X.groundY(c.x, c.z) + (c.rr > 0.9 ? c.rr * 1.2 : 5.5)) return true; } return false; }

  A.step = (dt) => {
    A.after = Math.max(0, A.after - dt); fly(dt); if (A.wait) {
      if (H.st !== 'free' || !fits() || U.dlg) { A.stop(); } else if (!U.held.a) { const was = A.on; if (!was) { A.wait = 0; Q.fightKit.start(H.comboT > 0 ? (H.combo + 1) % 3 : 0); } else loose(); } else { A.wait += dt; if (!A.on && A.wait > TAP) { A.on = true; A.t = 0; A.draw = 0; A.pitch = 0.04; A.slow = 1.6; U.aiming = true; document.body.classList.add('aiming'); sound.sfx('charge'); if (A.told < 2) { A.told++; toast('Drag to aim. Let go to loose.'); } } }
    }
    if (!A.on) { mark(null); return hud(); } A.t += dt; A.draw = clamp(A.t / (bow() ? 0.85 : 0.35) * (H.swift > 0 ? 1.4 : 1)); if ((H.hop || H.ride?.hop) && A.slow > 0) { A.slow -= dt; Q.slow = Math.max(Q.slow || 0, 0.06); }      // (from a leap, the world waits a little)
    const f = find(Q.cam); A.at = f.p; A.foe = f.e; const dx = f.p[0] - H.x, dz = f.p[2] - H.z; if (Math.hypot(dx, dz) > 0.6) { const w = Math.atan2(dx, dz); H.yaw += Q.angDiff(w, H.yaw) * Math.min(1, dt * 16); } mark(f); hud();
  };
  function loose() {
    const w = arm(), b = bow(w), k = b ? A.kind : 'star', f = A.at || [H.x + Math.sin(H.yaw) * 20, H.y + 1.2, H.z + Math.cos(H.yaw) * 20], full = A.draw; A.stop(); if (full < 0.22) { A.after = 0; return sound.sfx('dull'); } A.after = 0.34;
    if (b && k !== 'plain') { if (!Q.pack.take(BAG[k])) { A.kind = 'plain'; toast('None of those left.'); } else if (count(k) < 1) A.kind = 'plain'; }
    const s = Math.sin(H.yaw), c = Math.cos(H.yaw), up = H.ride ? 1.1 : 0, o = [H.x + s * 0.55 + c * -0.08, H.y + 1.42 + up, H.z + c * 0.55 + s * 0.08], v = b ? 22 + 26 * full : 30, dx = f[0] - o[0], dy = f[1] - o[1], dz = f[2] - o[2], t = Math.max(0.05, Math.hypot(dx, dy, dz) / v);
    const dmg = Q.path.blow(H.dmg + w.add[1] + (b ? Math.round(full * 3.4) : 1) + (H.fire > 0 || H.brave > 0 ? 1 : 0) + (Q.gear.trait('fierce') ? 1 : 0), 2);
    A.air.push({ p: o, v: [dx / t, dy / t + 0.5 * G * t, dz / t], k: b ? (k === A.kind || k === 'plain' ? k : k) : 'star', dmg, kb: w.kb[1] * (0.7 + full * 0.9), w, t: 0, full, from: { x: H.x, z: H.z }, obj: R.object() }); sound.sfx('swing', 2); if (k === 'song') sound.sfx('whistle', 0.5); H.guard = false; try { navigator.vibrate?.(12); } catch { /* no haptics */ }
  }
  const set = (o, p, d) => { const l = Math.hypot(d[0], d[1], d[2]) || 1, z = [d[0] / l, d[1] / l, d[2] / l], n = Math.hypot(z[0], z[2]) || 1e-3, x = [z[2] / n, 0, -z[0] / n], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; o.set([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1], null); };
  function land(a, where, e) {
    a.gone = true; const [x, y, z] = a.p;
    if (a.k === 'fire') { Q.blaze.at(x, z, 1.3); sound.sfx('burn'); Q.burst(x, y, z, 12, [2.0, 1.0, 0.3], 3); for (const q of Q.E) if (!q.dead && Math.hypot(q.x - x, q.z - z) < 1.6 + (q.rad || 0.4)) q.burn = Math.max(q.burn || 0, 4); }
    else if (a.k === 'song') { sound.sfx('bellish'); Q.orders?.whistle(); Q.fxAdd('ring', { x, y: y + 0.1, z, life: 0.9, r0: 0.4, r1: 9, col: [1.3, 1.5, 1.9], a: 0.5 }); let n = 0; for (const q of Q.E) if (!q.dead && !q.boss && Math.hypot(q.x - x, q.z - z) < 15) { q.stun = Math.max(q.stun || 0, 1.5); q.yaw = Math.atan2(x - q.x, z - q.z); q.hot = false; n++; } if (n && Q.band?.with?.().length) Q.band.mark?.(x, z); }
    else if (a.k === 'rope' && where !== 'foe') { Q.hook?.line([x, y, z], where); }
    if (where === 'foe') return; sound.sfx('dull'); Q.burst(x, y, z, 3, [0.9, 0.8, 0.6], 1.4); if (a.k !== 'star' && a.k !== 'rope') { const o = a.obj; a.obj = null; set(o, a.p, a.v); A.stuck.push({ obj: o, t: 0, p: [x, y, z] }); if (A.stuck.length > 14) A.stuck.shift().obj.destroy(); }
  }
  function fly(dt) {
    if (!A.air.length && !A.stuck.length) return; for (const s of A.stuck) s.t += dt; while (A.stuck.length && A.stuck[0].t > 40) A.stuck.shift().obj.destroy();
    for (const a of A.air) {
      a.t += dt; const sp = Math.hypot(...a.v), n = Math.max(1, Math.ceil(sp * dt / 0.3)), h = dt / n; for (let i = 0; i < n && !a.gone; i++) {
        a.v[1] -= G * h; for (let c = 0; c < 3; c++) a.p[c] += a.v[c] * h; const [x, y, z] = a.p;
        for (const e of Q.E) { if (e.dead || e.hid > 0) continue; const b = base(e), t = tall(e); if (y < b - 0.1 || y > b + t + 0.15 || Math.hypot(e.x - x, e.z - z) > (e.rad || 0.4) + 0.12) continue; const head = y > b + t * 0.80 && e.type !== 'wisp' && e.type !== 'hopper'; if (head) { U.moveName?.('Clean shot', false); Q.slow = Math.max(Q.slow || 0, 0.22); sound.sfx('bellish'); } if (Q.bodies) Q.bodies.high = head; Q.hurtEnemy(e, Math.round(a.dmg * (head ? 1.7 : 1)), a.kb, a.full > 0.95 && head, a.w, a.from); if (a.k === 'rope' && !e.dead) Q.hook?.reel(e); land(a, 'foe', e); break; }
        if (a.gone) break; for (const t of Q.things) if (t.hit && !t.gone && !t.hide && Math.hypot(t.x - x, t.z - z) < (t.hr || 0.5) + 0.12 && y < Q.floorY(t.x, t.z) + (t.hh || 3) && t.hit(t, a.dmg) !== false) { land(a, 'thing'); break; }
        if (a.gone) break; if (a.k !== 'fire' || true) for (const v of X.S.villagers) if (!v.fall && Math.hypot(v.x - x, v.z - z) < 0.42 && y < X.groundY(x, z) + 1.8 && !Q.street.indoors(v)) { Q.street.strike(v, a.dmg); land(a, 'foe'); break; }
        if (a.gone) break; if (y < solid(x, z, y)) { a.p[1] = Math.max(y, solid(x, z, y) - 0.05); land(a, 'ground'); } else if (trunk(x, y, z)) land(a, 'tree');
      }
      if (a.t > 4) a.gone = true; if (!a.gone && a.k === 'fire' && Math.random() < dt * 40) Q.fxAdd('puff', { x: a.p[0], y: a.p[1], z: a.p[2], vx: 0, vz: 0, vy: 0.5, g: 0, life: 0.35, s: 0.07, col: [2.2, 1.1, 0.35] });
    }
    for (const a of A.air) if (a.gone) a.obj?.destroy(); A.air = A.air.filter((a) => !a.gone);
  }
  A.draw3 = (opaque) => {
    if (!A.air.length && !A.stuck.length) return; if (!mesh) { const mb = new MB(); mb.limb([0, 0, -0.42], [0, 0, 0.40], 0.011, 0.011, [0.62, 0.48, 0.30], 5); mb.limb([0, 0, 0.38], [0, 0, 0.47], 0.018, 0.002, [0.72, 0.74, 0.78], 5); for (const a of [0, 2.094, 4.189]) { const c = Math.cos(a) * 0.05, s = Math.sin(a) * 0.05; mb.quad([0, 0, -0.42], [c, s, -0.40], [c, s, -0.28], [0, 0, -0.26], [0.92, 0.90, 0.84]); mb.quad([0, 0, -0.26], [c, s, -0.28], [c, s, -0.40], [0, 0, -0.42], [0.92, 0.90, 0.84]); } mesh = R.mesh(mb.finish()); }
    for (const a of A.air) { if (a.k === 'star' && Q.starMesh) { const q = Q.scaled(M.trs(a.p[0], a.p[1], a.p[2], Q.t * 26), 1, 1, 1); a.obj.set(q, null); opaque.push({ mesh: Q.starMesh, obj: a.obj, count: Q.starMesh.count }); continue; } set(a.obj, a.p, a.v); opaque.push({ mesh, obj: a.obj, count: mesh.count }); } for (const s of A.stuck) opaque.push({ mesh, obj: s.obj, count: mesh.count });
  };
  // the eye over his shoulder
  A.view = (cam, dt) => {
    if (!A.on) return false; const near = A.foe ? 0.55 : 1; cam.yaw -= U.lookDX * 0.0042 * near; A.pitch = clamp(A.pitch + U.lookDY * 0.0034 * near, -0.62, 0.85); U.lookDX = U.lookDY = 0; cam.yaw += U.turn() * dt * 1.5; const k = Math.min(1, dt * 13), sx = Math.cos(cam.yaw), sz = -Math.sin(cam.yaw), up = (H.ride ? 2.55 : 1.62) + Math.max(0, -A.pitch) * 0.25;
    cam.tx += (H.x + sx * 0.62 - cam.tx) * k; cam.tz += (H.z + sz * 0.62 - cam.tz) * k; cam.ty += (H.y + up - cam.ty) * k; cam.pitch += (A.pitch - cam.pitch) * k; let far = H.ride ? 4.4 : 3.1; const cp = Math.cos(A.pitch); while (far > 1.5 && X.groundY(cam.tx + Math.sin(cam.yaw) * cp * far, cam.tz + Math.cos(cam.yaw) * cp * far) > cam.ty + Math.sin(A.pitch) * far - 0.25) far -= 0.3; cam.dist += (far - cam.dist) * k; cam.rise = 0; cam.pull = 1; cam.gaze = 0; cam.fov = (innerWidth < innerHeight ? 50 : 38 - 6 * A.draw) * Math.PI / 180; return true;
  };
  function mark(f) { if (!f) { if (xh && !xh.hidden) xh.hidden = true; return; } xh = xh || (() => { const e = document.createElement('div'); e.id = 'xhair'; e.setAttribute('aria-hidden', 'true'); e.innerHTML = '<i></i><i></i><i></i><i></i>'; document.body.append(e); return e; })(); if (xh.hidden) xh.hidden = false; xh.style.setProperty('--d', (1 - A.draw).toFixed(2)); xh.classList.toggle('on', !!f.e); xh.classList.toggle('full', A.draw >= 1); }
  function hud() { const k = bow() && !H.hand && Q.mode === 'adv' ? `${A.kind}/${count(A.kind)}` : ''; if (k === keyed) return; keyed = k; U.arrows?.(k ? { name: ARROWS.find((a) => a[0] === A.kind)[1], n: A.kind === 'plain' ? null : count(A.kind) } : null); if (k && !A.gave) { A.gave = 1; for (const [id, n] of [['arrowfire', 5], ['arrowsong', 4], ['arrowrope', 4]]) if (!(Q.pack.bag[id] > 0)) Q.pack.add(id, n, true); toast('A quiver: plain arrows without end, and a few of other kinds. The Arrow button changes them.'); } }
  A.pose = () => (A.on ? { u: 0.30 + 0.30 * A.draw, stoop: A.pitch * 0.55 } : A.after > 0 ? { u: 0.66 + (0.34 - A.after), stoop: 0 } : null);
  A.save = () => (A.gave ? { g: 1, k: A.kind, t: A.told } : undefined); A.load = (d) => { A.stop(); A.gave = d?.g | 0; A.told = d?.t | 0; A.kind = ARROWS.some((a) => a[0] === d?.k) ? d.k : 'plain'; };
  return A;
}
