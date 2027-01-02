// A boat of one's own (docs/adr/0083). They lie along the coast, half drawn up, and belong to nobody who minds. It floats on the sea that is really there: where the waves stand under bow, stern and both
// sides is asked of the card (js/waveworks.js), and the hull leans by that. It leaves a wake, which is the same water answering.
import { MB, M, C, WATER_Y } from './geo.js';
import { shapes } from './communities.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), CELL = 210, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export function createBoat(Q) {
  const { X, H, U, sound } = Q, { R, toast } = X, B = { on: false, at: null, v: 0 }, P = new Float32Array(16), obj = R.object(); let mesh = null, thing = null, look = 0, moved = {}, wake = 0, told = false, h = 0, pitch = 0, roll = 0, oar = 0;
  const bed = (x, z) => X.groundY(x, z), deep = (x, z) => WATER_Y - bed(x, z), salt = (x, z) => (X.beyond ? clamp((X.beyond.parts(x, z, P)[1] - 0.12) / 0.3) : 0), sea = () => R.sea?.();
  // how much of the open sea reaches a place, by its depth: the same as in the water's shader
  const open = (x, z) => salt(x, z) * ss(0.03, 0.45, deep(x, z) / 7);
  B.lift = (x, z) => { const s = sea(); return s && B.near && s.points.length ? s.tops[7] * open(x, z) : 0; };      // for a swimmer: the eighth place is always where the wayfarer is

  // ---------------------------------------------------------------- where one lies: in each stretch of coast at most one, in knee-deep water with sand behind it
  const key = (a, b) => `${a},${b}`; const berth = (a, b) => { const k = key(a, b); if (moved[k]) return moved[k]; const r = (n) => { const s = Math.sin(a * 127.1 + b * 311.7 + n * 74.7) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < 26; i++) {      // from some place in it walk straight on until dry land turns to water, and look about there
      let x = (a + 0.05 + 0.9 * r(i)) * CELL, z = (b + 0.05 + 0.9 * r(i + 99)) * CELL; if (salt(x, z) < 0.35) continue; const t = r(i + 51) * 6.28, sx = Math.sin(t) * 4, sz = Math.cos(t) * 4, wet = deep(x, z) > 0.6; let k = 0; for (; k < 22; k++) { x += sx; z += sz; if (deep(x, z) > 0.6 !== wet) break; } if (k === 22) continue;
      for (let n = 0; n < 9; n++) { const d = deep(x, z); if (d > 0.4 && d < 0.9) break; const back = (d > 0.9) === wet ? 1 : -1; x += sx / 8 * back; z += sz / 8 * back; } const d = deep(x, z); if (d < 0.35 || d > 1.0 || salt(x, z) < 0.35) continue;
      let best = null; for (let q = 0; q < 12; q++) { const w = q * 0.5236, far = Math.min(4, deep(x + Math.sin(w) * 9, z + Math.cos(w) * 9)) - Math.max(-2, deep(x - Math.sin(w) * 6, z - Math.cos(w) * 6)); if (!best || far > best[1]) best = [w, far]; } if (deep(x + Math.sin(best[0]) * 9, z + Math.cos(best[0]) * 9) < 1.2) continue; return { k: key(a, b), x, z, yaw: best[0] }; } return null; };
  const memo = new Map();
  function seek() {
    const a0 = Math.floor(H.x / CELL), b0 = Math.floor(H.z / CELL); let best = null, bd = 130, work = 2; for (let a = a0 - 1; a <= a0 + 1; a++) for (let b = b0 - 1; b <= b0 + 1; b++) { const k = key(a, b); if (moved[k]) memo.set(k, moved[k]); else if (!memo.has(k)) { if (work-- <= 0) continue; memo.set(k, berth(a, b)); }      /* (a couple of stretches at a time) */ const q = memo.get(k); if (!q) continue; const d = Math.hypot(q.x - H.x, q.z - H.z); if (d < bd) { bd = d; best = q; } } if (memo.size > 60) memo.clear();
    B.near = best || salt(H.x, H.z) > 0.1; if (best && B.at !== best) { B.at = best; h = 0; if (thing) { thing.x = best.x; thing.z = best.z; } } if (!best) B.at = null;
    if (B.at && !mesh) { const mb = new MB(); mb.push(M.trs(0, -0.22, 0, Math.PI)); shapes(C).boat(mb); mb.pop(); mesh = R.mesh(mb.finish()); thing = Q.add({ x: B.at.x, z: B.at.z, r: 1.1, boat: true, draw: () => {}, use: { label: 'Row out', icon: 'dive', r: 2.1, when: () => !B.on && !!B.at && !H.ride, act: board } }); }
  }
  function board() { B.on = true; B.v = 0; H.st = 'free'; H.vx = H.vz = 0; H.guard = false; Q.swim.leave(); sound.sfx('splash'); R.disturb?.(B.at.x, B.at.z, 1.2, 0.5); if (!told) { told = true; toast('She floats. Steer as you walk; come ashore wherever it is shallow.'); } }
  const shore = () => { for (let r = 1.6; r < 5.5; r += 0.6) for (let k = 0; k < 12; k++) { const a = B.at.yaw + Math.PI + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.52, x = B.at.x + Math.sin(a) * r, z = B.at.z + Math.cos(a) * r; if (deep(x, z) < 0.7 && Q.heroStand(x, z, 0.25)) return { x, z }; } return null; };
  B.leave = () => { if (!B.on) return; B.on = false; const p = shore(); moved[B.at.k] = B.at; if (thing) { thing.x = B.at.x; thing.z = B.at.z; } if (p) { H.x = p.x; H.z = p.z; H.y = Q.floorY(p.x, p.z); sound.sfx('step'); } else { H.x = B.at.x + Math.cos(B.at.yaw) * 1.5; H.z = B.at.z - Math.sin(B.at.yaw) * 1.5; H.y = WATER_Y - 0.9; sound.sfx('splash'); } H.vx = H.vz = 0; X.persist(); };
  B.use = () => ({ label: shore() ? 'Ashore' : 'Over the side', icon: 'dive', act: B.leave });

  // true when the wayfarer is in it and has been moved
  B.step = (dt, mag, yw) => {
    if (!B.on) return false; if (H.st === 'dead' || Q.room || Q.air.aloft || Q.ice > 0.6) { B.leave(); return false; } const b = B.at, m = U.dlg || Q.cut > 0 ? 0 : mag;
    if (m > 0.08) { const d = Q.angDiff(yw, b.yaw); b.yaw += clamp(d, -1, 1) * Math.min(1, dt * (0.5 + 0.22 * B.v)); } const fair = m * Math.max(0, Math.cos(Q.angDiff(yw, b.yaw))); oar += dt * (1.4 + 3.2 * m); const pull = 0.55 + 0.9 * Math.max(0, Math.sin(oar * 1.5));
    B.v += (fair * 5.2 * pull - B.v) * Math.min(1, dt * (m > 0.08 ? 0.9 : 0.45)); let nx = b.x + Math.sin(b.yaw) * B.v * dt, nz = b.z + Math.cos(b.yaw) * B.v * dt; const fits = (x, z) => deep(x, z) > 0.3 && deep(x + Math.sin(b.yaw) * 2, z + Math.cos(b.yaw) * 2) > 0.16 && !Q.stonesNear(x, z).some(c => Math.hypot(c.x - x, c.z - z) < c.rr + 1.1 && bed(c.x, c.z) + c.rr > WATER_Y - 0.3);
    if (fits(nx, nz)) { b.x = nx; b.z = nz; } else if (B.v > 0.3) { if (B.v > 1.6) { sound.sfx('step'); Q.shake = Math.max(Q.shake, 0.06); } B.v *= Math.max(0, 1 - dt * 9); }
    if (B.v > 0.5 && (wake -= dt) <= 0) { wake = 0.10; const s = Math.sin(b.yaw), c = Math.cos(b.yaw), k = B.v / 4.5; R.disturb?.(b.x + s * 2.3, b.z + c * 2.3, 1.0, 0.21 * k); R.disturb?.(b.x - s * 2.2, b.z - c * 2.2, 0.9, -0.14 * k); if (B.v > 2.6 && X.level() > 1 && Math.random() < 0.35) R.emit({ x: b.x + s * 2.6, y: WATER_Y + 0.15 + h, z: b.z + c * 2.6, n: 3, speed: 1.1, col: [0.85, 0.97, 1.05] }); }
    if (m > 0.3 && (B.lap = (B.lap || 0) - dt) <= 0) { B.lap = 1.5; sound.sfx('lap'); }
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw); H.x = b.x - s * 1.5; H.z = b.z - c * 1.5; H.y = WATER_Y + h - pitch * 1.5 - 0.02; H.yaw = b.yaw; H.vx = s * B.v; H.vz = c * B.v; H.amp = 0; H.deep = 0; H.hop = false; return true;
  };
  B.tick = (dt) => {
    if (!X.beyond || Q.room) return; if ((look -= dt) <= 0 && !B.on) { look = 1; seek(); } const s = sea(); if (!s) return; if (!B.near) { s.points.length = 0; return; }
    const b = B.at, f = b ? [Math.sin(b.yaw), Math.cos(b.yaw)] : [0, 1], p = b || H; s.points = [p.x, p.z, p.x + f[0] * 2.2, p.z + f[1] * 2.2, p.x - f[0] * 2.2, p.z - f[1] * 2.2, p.x + f[1] * 0.9, p.z - f[0] * 0.9, p.x - f[1] * 0.9, p.z + f[0] * 0.9, 0, 0, 0, 0, H.x, H.z];
    if (b) { const t = s.tops, w = open(b.x, b.z), k = Math.min(1, dt * 5), idle = Math.sin(Q.t * 1.3) * 0.02; h += ((t[0] * 0.5 + (t[1] + t[2]) * 0.25) * w + idle - h) * k; pitch += (clamp((t[2] - t[1]) / 4.4 * w, -0.4, 0.4) - B.v * 0.008 - pitch) * k; roll += (clamp((t[4] - t[3]) / 1.8 * w * 0.6, -0.4, 0.4) + Math.sin(Q.t * 0.9) * 0.015 + (B.on ? Math.sin(oar * 1.5) * 0.03 : 0) - roll) * k; }
  };
  const lean = () => { const b = B.at; return M.mul(M.trs(b.x, WATER_Y + h, b.z, b.yaw), M.mul(rx(pitch), rz(roll))); }, rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }, rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  B.draw = (opaque) => { if (!B.at || !mesh || Q.room) return; obj.set(lean()); opaque.push({ mesh, obj, count: mesh.count }); };
  B.body = (w, t) => (B.on ? M.mul(lean(), Q.scaled(M.trs(0, 0.02, -1.5, 0), w, t, w)) : null);      // he stands at the stern and leans as she leans
  B.marks = () => (B.at && Q.loaded ? [{ id: 'boat', kind: 'curio', x: B.at.x, z: B.at.z, c: '#c9a06a', name: 'A boat', note: 'Drawn up on the shore. Nobody will mind.' }] : []);
  B.save = () => { const k = Object.keys(moved).slice(-12); return k.length ? k.map(n => [n, +moved[n].x.toFixed(1), +moved[n].z.toFixed(1), +moved[n].yaw.toFixed(2)]) : undefined; }; B.load = (o) => { moved = {}; memo.clear(); B.on = false; B.at = null; for (const q of Array.isArray(o) ? o : []) if (Array.isArray(q) && q.slice(1).every(Number.isFinite)) moved[q[0]] = { k: q[0], x: q[1], z: q[2], yaw: q[3] }; };
  return B;
}
