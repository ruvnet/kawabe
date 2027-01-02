// Falling for real, and what comes after (docs/adr/0094). A body that has lost its footing is given to js/ragdoll.js until it lies still; if there is life in it he gets up. If there is not: time slows, the eye
// stays with him, petals come down, and he is asked where he would like to wake: where he last stood safely, or where a voice last answered him. What he had in his purse is not all there when he wakes.
import { createRag } from './ragdoll.js';
import { WATER_Y } from './geo.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const SAFE = 19, SURE = 33;      // metres a second: what can be walked away from, and what nobody walks away from (some seven metres, and some twenty)
/* what a landing at this speed costs, as a part of all the health he can have */
export const toll = (v) => (v <= SAFE ? 0 : v >= SURE ? 9 : Math.pow((v - SAFE) / (SURE - SAFE), 1.3));
const WORDS = {
  fall: ['落', 'You fell', (d) => `${Math.round(d.h || 20)} metres, and no wing.`], blow: ['散', 'You were cut down', (d) => (d.by ? `By ${d.by}.` : 'They were too much, this time.')], cold: ['凍', 'The cold took you', () => 'A fire, a roof, something hot. Next time.'],
  bolt: ['雷', 'The sky struck you', () => 'A bare blade, held up in a storm.'], slide: ['落', 'The mountain threw you', () => 'You went down it the quick way.'], other: ['散', 'You fell', () => 'It happens to everyone on this road.'],
};

export function createDeath(Q) {
  const { X, H, U, sound } = Q, { S, toast } = X, Z = { on: null, rag: null, safe: null, falls: 0, n: 0, lost: null, deepest: 0 }; let safeT = 0, hitT = 0, cost = 0, shown = false, el = null;
  const puppet = () => H.obj.player?.puppet, body = () => Q.heroBody?.();
  const sea = (x, z) => X.groundY(x, z) < WATER_Y - 0.4 && Q.ice < 0.6;
  // ---- letting go of him
  Z.limp = (v, spin = [0, 0, 0], why = 'fall') => {
    const P = puppet(), b = body(); if (!P?.solved || !b || Q.room && why !== 'dead') return false; const was = Z.rag; if (was) return true;
    const m = Float32Array.from(H.obj.data.subarray(0, 16)); if (!H.ride) { m[12] = H.x; m[13] = H.y; m[14] = H.z; } Z.rag = createRag(P, m, b.joints, v, spin, { floor: (x, z) => Q.floorY(x, z), stones: Q.room ? null : Q.stonesNear, sea: Q.room ? null : sea, hit: struck }); Z.why = why; Z.top = H.top ?? H.y; cost = 0; Z.owe = 0; Z.bumps = 0; hitT = 0; H.hop = false; H.guard = false; H.vx = H.vz = 0; if (H.st !== 'dead') { H.st = 'limp'; H.t = 0; } Q.grip?.leave(); H.rag = Z.rag; return true;
  };
  function struck(v, r, whole) {
    if (hitT > 0 && !whole) return; hitT = 0.28; const k = clamp(v / 24); sound.sfx(v > 12 ? 'fall' : 'dull'); if (v > 9) Q.burst(r.p[0], r.p[1], r.p[2], 4 + Math.round(k * 10), [0.72, 0.68, 0.58], 1.5 + k * 3); Q.shake = Math.max(Q.shake, k * 0.45); if (v > 12) try { navigator.vibrate?.(Math.round(20 + k * 60)); } catch { /* no haptics */ }
    if (H.st === 'dead' || Q.room || r.wet) return; const soft = X.weather.now.lie > 0.5 ? 3.5 : 0, first = toll(v - soft) * H.max - cost, c = Math.max(first, Z.bumps++ > 0 || Z.why === 'slide' ? Math.max(0, v - soft - 6.5) * 0.035 * H.max : 0); if (c <= 0) return; if (first > 0) cost += first; Z.owe = (Z.owe || 0) + c; const n = Math.floor(Z.owe + (first > 0 ? 0.6 : 0)); Z.owe = Math.max(0, Z.owe - n); if (n > 0) hurt(n, v);
  }
  function hurt(n, v) { H.hp = Math.max(0, H.hp - n); H.calm = 0; sound.sfx('hurt'); if (H.hp <= 0 && Q.duels.spare()) return; if (H.hp <= 0 && v < SURE && Q.path.saved()) H.hp = Math.min(H.max, 2); if (H.hp <= 0) Z.die(Z.why === 'slide' ? 'slide' : 'fall', { h: Math.max(0, (Z.top ?? H.y) - Z.rag.p[1]) }); }
  // ---- what a fall does as it ends on his feet (js/quest.js: soar). true: he did not keep them
  Z.landed = (v, drop, rolled) => {
    const t = toll(v - (X.weather.now.lie > 0.5 ? 3.5 : 0) - (rolled ? 3.5 : 0)); if (t <= 0) return false; const n = Math.max(1, Math.ceil(t * H.max - 0.3)), dead = H.hp - n <= 0; if (rolled && !dead) { H.hp -= n; H.calm = 0; sound.sfx('hurt'); return false; }
    const P = [H.vx, -v * 0.12, H.vz]; if (!Z.limp(P, [H.vz * 0.5 + (Math.random() - 0.5) * 2, 0, -H.vx * 0.5 + (Math.random() - 0.5) * 2])) { H.hp = Math.max(0, H.hp - n); H.st = 'hurt'; H.t = 0; H.dur = 0.7; H.kx = H.kz = 0; if (H.hp <= 0) Z.die('fall', { h: drop }); return true; }
    cost = t * H.max; Z.top = H.y + drop; struckSound(v); hurt(n, v); if (H.st !== 'dead' && !Q.toldFall) { Q.toldFall = true; toast('A long way down. Twenty metres is too far for anyone. A wing helps.'); } return true;
  };
  const struckSound = (v) => { sound.sfx('fall'); Q.shake = Math.max(Q.shake, clamp(v / 40)); Q.burst(H.x, H.y + 0.2, H.z, 14, [0.72, 0.68, 0.58], 4); try { navigator.vibrate?.(70); } catch { /* no haptics */ } };

  // ---- the end
  Z.die = (why = 'blow', d = {}) => {
    if (Z.on) return; H.hp = 0; H.st = 'dead'; H.t = 0; H.inv = 0; H.wasRide = null; Z.n++; Z.on = { why: WORDS[why] ? why : 'other', d, t: 0, yaw: null, asked: false, at: { x: H.x, z: H.z } }; sound.sfx('fall'); Q.after(0.25, () => sound.sfx('toll')); Q.slow = Math.max(Q.slow || 0, 1.0); U.release?.(); document.body.classList.add('dying');
    if (!Z.rag) { const k = d.push || [0, 0]; Z.limp([H.vx * 0.6 + k[0], 2.2, H.vz * 0.6 + k[1]], [k[1] * 0.7 + 0.4, 0, -k[0] * 0.7], 'dead'); }
  };
  const words = () => { const o = Z.on, w = WORDS[o.why]; return [w[0], w[1], w[2](o.d)]; };
  const can = (p) => p && Number.isFinite(p.x) && Q.heroStand(p.x, p.z);
  function ask() {
    const o = Z.on; o.asked = true; if (Q.street.taken()) return over(); const [k, t, s] = words(), near = Z.safe && can(Z.safe) && !o.d.noNear && !Q.room, home = Q.story.respawnAt(), far = Math.hypot(home.x - H.x, home.z - H.z), lose = far > 30 ? Math.min(60, Math.floor(H.mon * 0.12)) : 0; o.lose = lose; o.t0 = o.t;
    el = el || document.querySelector('#death'); el.innerHTML = ''; const add = (tag, cls, text, lang) => { const e = document.createElement(tag); if (cls) e.className = cls; if (lang) e.lang = lang; e.textContent = text; el.append(e); return e; };
    add('b', '', k, 'ja'); add('h2', '', t); add('p', '', s); const row = document.createElement('div'); el.append(row); const but = (label, small, f, main) => { const b = document.createElement('button'); b.type = 'button'; if (main) b.className = 'main'; const a = document.createElement('span'), c = document.createElement('small'); a.textContent = label; c.textContent = small; b.append(a, c); b.addEventListener('click', (e) => { e.stopPropagation(); f(); }); row.append(b); return b; };
    o.pick = []; if (near) o.pick.push(but('Get up here', 'With half your health', () => wake('here'), true)); o.pick.push(but('Wake in safety', lose ? `Whole again. ${lose} mon stay where you fell` : 'Whole again', () => wake('home'), !near)); el.hidden = false; requestAnimationFrame(() => el.classList.add('on')); shown = true;
  }
  Z.choose = (i = 0) => { const o = Z.on; if (o?.asked && !o.going) o.pick?.[i]?.click(); };
  function wake(where) { const o = Z.on; if (!o || o.going) return; o.going = where; o.gt = 0; sound.sfx('ui'); el?.classList.remove('on'); }
  function over() { Z.on = null; Z.rag = null; H.rag = null; hide(); }
  function hide() { document.body.classList.remove('dying'); if (el) { el.classList.remove('on'); el.hidden = true; } shown = false; }
  function rise() {
    const o = Z.on, here = o.going === 'here', p = here ? Z.safe : Q.story.respawnAt(); for (const e of Q.E) { if (here && Math.hypot(e.x - p.x, e.z - p.z) > 22) continue; e.dead = true; e.gone = true; }
    if (!here && o.lose > 0) { H.mon -= o.lose; drop(o.at, o.lose); } over(); Q.place(p.x, p.z, p.yaw); H.hp = here ? Math.max(2, Math.ceil(H.max / 2)) : H.max; H.st = 'rise'; H.back = H.lain = true; H.t = 0; H.dur = 2.4; H.inv = 3.5; H.top = null; H.vy = 0; Q.slow = 0; Q.fadeOut = 1.25; Q.fadeCol = '#f4ecd8'; Q.story.reset();
    sound.sfx('bell'); Q.after(0.35, () => { for (const d of [0, 0.15]) Q.fxAdd('ring', { x: H.x, y: H.y + 0.12, z: H.z, delay: d, life: 1.1, r0: 0.3, r1: 3.2, col: [1.9, 1.5, 0.9], a: 0.6 }); Q.fxAdd('pillar', { x: H.x, y: H.y, z: H.z, w: 1.5, h: 7, life: 1.6, col: [1.7, 1.4, 0.9], a: 0.35 }); petals(16, H); });
    toast(here ? 'You get up. Everything hurts.' : 'You wake where a voice last answered you.'); X.persist();
  }
  // the purse: it lies where he fell, for as long as he does not fall again
  function drop(at, n) { if (Z.lost) Z.lost.t && (Z.lost.t.gone = true); Z.lost = { x: at.x, z: at.z, n }; lay(); }
  function lay() { const L = Z.lost; if (!L) return; const t = Q.add({ x: L.x, z: L.z, r: 0, use: { label: 'Your purse', icon: 'mon', r: 1.8, act: () => { t.gone = true; Z.lost = null; H.mon += L.n; sound.sfx('coin'); toast(`Your purse, with ${L.n} mon in it.`, 'good'); X.persist(); } } }); t.glint = 0; L.t = t; }
  function petals(n, at, r = 2.2) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r, x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d, y = Q.floorY(x, z); Q.fxAdd('leaf', { x, y: y + 2.4 + Math.random() * 2.6, z, floor: y + 0.04, seed: Math.random() * 6, life: 4 + Math.random() * 2, col: [1.25, 0.82, 0.92], delay: Math.random() * 1.6 }); } }

  // ---- each step. true: he is not his own master
  Z.step = (dt) => {
    hitT = Math.max(0, hitT - dt); const R = Z.rag;
    if (!Z.on && !R) { if ((safeT -= dt) <= 0) { safeT = 0.5; if (H.st === 'free' && !H.hop && !H.ride && !Q.room && !Q.cage && !Q.swim.on && !Q.grip.on && !(Q.grip.skid > 0) && !Q.air.aloft && !Q.boat.on && Q.floorY(H.x, H.z) > WATER_Y && flat(H.x, H.z) && !Q.E.some((e) => !e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 11)) { Z.back = Z.back && Math.hypot(Z.back.x - H.x, Z.back.z - H.z) < 2 ? Z.back : Z.safe; Z.safe = { x: H.x, z: H.z, yaw: H.yaw }; } const L = Z.lost; if (L?.t && !L.t.gone && Math.hypot(L.x - H.x, L.z - H.z) < 40 && X.level() > 0) Q.fxAdd('puff', { x: L.x, y: Q.floorY(L.x, L.z) + 0.3, z: L.z, vx: 0, vz: 0, vy: 0.7, g: 0, life: 1.1, s: 0.07, col: [2.0, 1.6, 0.6] }); } return false; }
    if (R) { R.step(dt); H.x = R.p[0]; H.z = R.p[2]; const f = Q.floorY(H.x, H.z); H.y = Math.max(f, R.p[1] - 1.05); H.vx = H.vz = 0; H.amp = 0; H.hop = false; H.dip = 0; if (H.st !== 'dead') H.inv = Math.max(H.inv, 0.4);
      if (H.st !== 'dead' && R.wet && sea(H.x, H.z)) { end(); H.hop = true; H.vy = -2; H.y = R.p[1] - 1; return true; }
      if (H.st !== 'dead' && (R.asleep || (R.t > 0.9 && R.fast < 1.1))) { const p = R.p, dx = p[9] - p[0], dz = p[11] - p[2], rx = p[30] - p[39], rz = p[32] - p[41], up = rz * (p[3] - p[0]) - rx * (p[5] - p[2]); H.back = up > 0; H.yaw = H.back ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz); end(); H.st = 'rise'; H.t = 0; H.dur = H.back ? 1.45 : 1.25; H.lain = false; H.y = f; if (!Q.heroStand(H.x, H.z, 0.1)) { const w = X.nearestWalkable(H.x, H.z); if (w) { H.x = w.i + 0.5; H.z = w.j + 0.5; } } return true; } }
    const o = Z.on; if (o) {
      o.t += dt; o.real = (o.real || 0) + (Q.raw || dt); if (o.t > 0.5 && !o.pet) { o.pet = 1; petals(X.level() > 0 ? 26 : 12, H, 3); }
      if (!o.asked && o.real > (o.why === 'blow' ? 2.0 : 2.3)) ask(); if (Z.on !== o) return true; if (o.asked && !o.going && o.real > 24) wake(Z.safe && can(Z.safe) && o.pick?.length > 1 ? 'here' : 'home');
      if (o.going) { o.gt += Q.raw || dt; U.fade(ss(0, 0.7, o.gt), '#f4ecd8'); if (o.gt > 0.75) rise(); }
    }
    return true;
  };
  const end = () => { Z.rag = null; H.rag = null; H.t = 0; H.vy = 0; H.high = 0; H.top = null; };
  const flat = (x, z) => { const y = Q.floorY(x, z); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (Math.abs(Q.floorY(x + a, z + b) - y) > 0.8) return false; return true; };
  // the eye stays by him, low, and goes slowly round
  Z.view = (cam, dt) => { const o = Z.on; if (!o || Q.room) return false; if (o.yaw == null) o.yaw = cam.yaw; o.yaw += dt * 0.16; cam.yaw = o.yaw; const k = Math.min(1, dt * 2.4), p = Z.rag?.p; const low = o.asked ? 2.0 : 0, e = o.asked ? 0.6 : 1; cam.tx += ((p ? p[0] : H.x) + Math.sin(cam.yaw) * low - cam.tx) * k * 2 * e; cam.tz += ((p ? p[2] : H.z) + Math.cos(cam.yaw) * low - cam.tz) * k * 2 * e; cam.ty += (Q.floorY(cam.tx, cam.tz) + 0.5 - cam.ty) * k * 2;      /* (once the words are there he lies above them) */ cam.dist += (7.2 - cam.dist) * k; cam.pitch += (0.46 - cam.pitch) * k; cam.fov = (innerWidth < innerHeight ? 46 : 34) * Math.PI / 180; return true; };
  Z.save2 = () => end();      // (caught himself, on a wing)
  Z.save = () => (Z.lost ? { x: Math.round(Z.lost.x * 10) / 10, z: Math.round(Z.lost.z * 10) / 10, n: Z.lost.n } : undefined);
  Z.load = (d) => { if (Z.lost?.t) Z.lost.t.gone = true; Z.lost = null; over(); if (d && Number.isFinite(d.x) && Number.isFinite(d.z) && d.n > 0) { Z.lost = { x: d.x, z: d.z, n: Math.min(60, d.n | 0) }; lay(); } };
  return Z;
}
