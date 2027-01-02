// Swimming (docs/adr/0069). Where the water is deeper than his shoulders the wayfarer floats, and is moved from here instead of by quest.js: along the top without tiring,
// and under it for as long as his breath lasts. Hold Dive to go down, Rise to come up; let go of both and he drifts slowly up again. Water never kills: when the
// breath is gone it costs a heart, and he is carried up.
// There are four ways of it (docs/adr/0093): treading when he waits; the breast stroke when he goes gently, and under water; the crawl when he goes hard along the top; and, after a dive or
// a hard kick, stretched out like an arrow. His pace comes from the strokes: he surges when he pulls or kicks, and runs on between them.
import { WATER_Y, heightAt } from './geo.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), LUNG = 32;
export function createSwim(Q) {
  const { X, H, U, sound } = Q, { R, toast } = X, W = { on: false, under: false, deep: 0, breath: 1, vy: 0, prone: 0, pitch: 0, t: 0, ph: 0, lung: 1, dash: 0, dives: 0, low: 0, eye: false, crawl: 0, arrow: 0, roll: 0, diving: 0, look: undefined };
  const bed = (x, z) => X.groundY(x, z), can = () => !Q.room && !Q.cage && !H.ride && !Q.air.aloft && Q.ice < 0.6 && H.st !== 'dead';
  const onDeck = (x, z, y) => { for (const d of Q.decks) if (d.on) { if (d.on(x, z) && y > d.yAt(x, z) - 0.7) return d; } else if (Math.abs(x - d.x) < d.hw && Math.abs(z - d.z) < d.hd && d.y > bed(x, z) + 0.1 && y > d.y - 0.7) return d; return null; };
  const top = () => WATER_Y + (Q.boat?.lift(H.x, H.z) || 0) - 1.34 + (0.32 + 0.15 * W.crawl) * W.prone + 0.03 * Math.sin(W.t * 1.7);      // where his feet are when his head is out
  const drops = (n, s, y = WATER_Y + 0.08) => { if (X.level() > 1) R.emit({ x: H.x, y, z: H.z, n, speed: s, col: [0.85, 0.97, 1.05] }); };
  // leaping into deep water with the stick held forward he goes in head first
  W.header = (dt, mag) => { const into = (W.diving > 0.5 && H.hop && !H.ride && can() && WATER_Y - bed(H.x, H.z) > 1.6) || H.hop && !H.ride && !Q.room && H.st === 'free' && can() && mag > 0.5 && H.vy < 2 && Math.hypot(H.vx, H.vz) > 2.5 && WATER_Y - bed(H.x + H.vx * 0.3, H.z + H.vz * 0.3) > 1.9 && H.y > WATER_Y - 0.6 && (W.diving > 0.05 || H.y > WATER_Y + 0.5); W.diving = into ? Math.min(2.35, W.diving + dt * (2.2 + Math.max(0, -H.vy) * 0.34)) : H.hop ? Math.max(0, W.diving - dt * 5) : 0; };
  function enter() { const head = W.diving > 0.7, drop = Math.max(0, -(H.vy || 0)); W.on = true; W.vy = H.hop ? -drop * (head ? 0.55 : 0.35) : 0; if (head) { W.arrow = 1; W.dash = Math.max(W.dash, 0.8); W.pitch = W.diving; W.prone = 1; H.vx *= 1.1; H.vz *= 1.1; } W.diving = 0; H.y = Math.max(H.y, WATER_Y - 1.75); if (!head) { W.prone = 0; W.pitch = 0; W.arrow = 0; } W.crawl = 0; W.roll = 0; W.yaw0 = H.yaw; W.t = 0; H.hop = false; H.high = 0; H.guard = false; H.wind = 0; H.st = 'free'; H.fire = 0; U.afloat?.(true); sound.sfx('splash'); drops(14, 2.4); R.disturb?.(H.x, H.z, 0.9, 0.6); if (!Q.toldSwim) { Q.toldSwim = true; toast('Deep water. Hold Dive to go under, and Rise to come up.'); } }
  function leave() { if (!W.on) return; W.on = W.under = false; W.vy = 0; U.afloat?.(false); H.vy = 0; U.breath?.(null); }
  W.leave = leave;
  W.surge = () => { if (!W.on || W.dash > 0.25) return; W.dash = 1; W.arrow = Math.max(W.arrow, 0.001); W.kick = 0.55; const c = Math.cos(H.yaw), s = Math.sin(H.yaw); H.vx += s * 2.2; H.vz += c * 2.2; if (W.under) { W.breath = Math.max(0, W.breath - 0.02); sound.sfx('bubble'); } else { drops(10, 2); R.disturb?.(H.x, H.z, 0.7, 0.35); } sound.sfx('swing', 2); };      // one hard kick
  W.climb = () => {      // out of the water onto a pier, a bridge or a boat that is within reach
    if (!W.on || W.under) return false; for (let r = 0; r <= 1.3; r += 0.45) for (let k = 0; k < (r ? 10 : 1); k++) { const a = H.yaw + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.63, x = H.x + Math.sin(a) * r, z = H.z + Math.cos(a) * r; for (const d of Q.decks) if (Math.abs(x - d.x) < d.hw - 0.15 && Math.abs(z - d.z) < d.hd - 0.15 && d.y > WATER_Y && d.y < WATER_Y + 2.0) { leave(); H.x = x; H.z = z; H.y = d.y - 0.5; sound.sfx('splash'); drops(10, 2); return true; } }
    return false;
  };
  const free = (x, z, y) => { if (!Q.heroStand(x, z, 0.2) && bed(x, z) > WATER_Y - 1) return false; return bed(x, z) < Math.max(y + 1.15, WATER_Y + 0.5); };
  // true when he is in the water and has been moved
  W.step = (dt, mag, yw) => {
    if (!can()) { leave(); return false; }
    let g = bed(H.x, H.z); const deep = WATER_Y - g;
    if (!W.on) { if (deep < 1.34 || H.y > WATER_Y - 0.55 || onDeck(H.x, H.z, H.y)) return false; enter(); }
    if (deep < 1.12 && H.y < g + 0.35) { H.y = Math.max(H.y, g); leave(); return false; }
    W.t += dt; W.deep = deep; H.deep = 1; const frozen = U.dlg || Q.cut > 0, m = frozen ? 0 : mag, down = !frozen && U.held.b, up = !frozen && U.held.j, y0 = top();
    // along
    if (m > 0.08) H.yaw += Q.angDiff(yw, H.yaw) * Math.min(1, dt * (W.under ? 5 : 6.5));
    const a = W.ph / 6.28318, hump = (c, w) => { let d = Math.abs(a - c); d = Math.min(d, 1 - d); return Math.max(0, 1 - (d / w) ** 2); };
    const beat = (0.58 + 0.62 * hump(0.34, 0.16) + 0.95 * hump(0.72, 0.16)) * (1 - W.crawl) + (0.90 + 0.20 * Math.cos(W.ph * 2 - 2.6)) * W.crawl, v = m * (W.under ? 3.9 : 3.1 + 1.0 * W.crawl) * beat * (H.slow > 0 ? 0.7 : 1) * (1 + 1.1 * W.dash); W.dash = Math.max(0, W.dash - dt * 1.5); H.vx += (Math.sin(H.yaw) * v - H.vx) * Math.min(1, dt * 3.4); H.vz += (Math.cos(H.yaw) * v - H.vz) * Math.min(1, dt * 3.4);
    const nx = H.x + H.vx * dt, nz = H.z + H.vz * dt; if (free(nx, nz, H.y)) { H.x = nx; H.z = nz; } else if (free(nx, H.z, H.y)) { H.x = nx; H.vz *= 0.8; } else if (free(H.x, nz, H.y)) { H.z = nz; H.vx *= 0.8; } else { H.vx *= 0.5; H.vz *= 0.5; }
    for (const c of Q.stonesNear(H.x, H.z)) { const dx = H.x - c.x, dz = H.z - c.z, d = Math.hypot(dx, dz), r = c.rr + 0.35; if (d < r && d > 1e-3 && H.y < bed(c.x, c.z) + c.rr * 1.1) { H.x = c.x + dx / d * r; H.z = c.z + dz / d * r; } }
    // up and down
    g = bed(H.x, H.z); const sunk = H.y < y0 - 0.22, want = up ? 3.1 : down ? -2.9 : W.breath <= 0 ? 3.6 : sunk ? 0.32 : 0;
    if (!sunk && !down) { W.vy += ((y0 - H.y) * 7 - W.vy) * Math.min(1, dt * 6); } else W.vy += (want - W.vy) * Math.min(1, dt * 3.2);
    H.y += W.vy * dt; if (H.y > y0 && W.vy > 0 && sunk) { H.y = y0; W.vy = 0; } const floor = g + 0.12 - 0.62 * W.prone; if (H.y < floor) { H.y += (floor - H.y) * Math.min(1, dt * 14); W.vy = Math.max(0, W.vy); }
    // under, or not
    const head = H.y + 1.5 - 0.42 * W.prone, was = W.under; W.under = head < WATER_Y + (Q.boat?.lift(H.x, H.z) || 0) - 0.12;
    if (W.under && !was) { W.dives++; sound.sfx('splash'); drops(12, 1.8); R.disturb?.(H.x, H.z, 0.8, 0.5); W.low = 0; }
    if (!W.under && was) { sound.sfx('splash'); drops(16, 2.4); R.disturb?.(H.x, H.z, 0.9, 0.6); if (W.breath < 0.3) sound.sfx('gasp'); }
    if (W.under) {
      W.breath = Math.max(0, W.breath - dt / (LUNG * W.lung));
      if ((W.bub = (W.bub || 0) - dt) <= 0) { W.bub = 0.5 + Math.random() * 0.9; for (let k = 0; k < 3; k++) Q.fxAdd('puff', { x: H.x + Math.sin(H.yaw) * 0.5, y: head + Math.random() * 0.15, z: H.z + Math.cos(H.yaw) * 0.5, vx: (Math.random() - 0.5) * 0.4, vz: (Math.random() - 0.5) * 0.4, vy: 1.3 + Math.random() * 0.7, g: -0.2, life: 1.2 + Math.random(), s: 0.035 + Math.random() * 0.05, col: [0.80, 1.0, 1.1] }); if (Math.random() < 0.4) sound.sfx('bubble'); }
      if (W.breath < 0.25 && !W.low) { W.low = 1; toast('Your breath is nearly gone. Rise.'); }
      if (W.breath <= 0 && W.low < 2) { W.low = 2; H.hp = Math.max(1, H.hp - 2); sound.sfx('hurt'); Q.shake = Math.max(Q.shake, 0.15); H.calm = 0; }
    } else W.breath = Math.min(1, W.breath + dt * 0.55);
    U.breath?.(W.under || W.breath < 0.995 ? W.breath : null, W.under);
    // the body: flat when he swims, upright when he waits; nose down or up as he goes
    const flat = clamp(m * 1.6 + (W.under ? 0.55 : 0) + Math.abs(W.vy) * 0.3); W.prone += (flat - W.prone) * Math.min(1, dt * 3.2);
    const sp = Math.hypot(H.vx, H.vz), tip = W.under ? 1.42 - Math.atan2(W.vy, Math.max(0.6, sp)) * 0.92 : 1.30 + 0.12 * W.crawl; W.pitch += (0.10 + (tip - 0.10) * W.prone - W.pitch) * Math.min(1, dt * 4.5);
    W.crawl += ((!W.under && m > 0.72 && W.dash < 0.5 ? 1 : 0) - W.crawl) * Math.min(1, dt * 2.6); W.kick = Math.max(0, (W.kick || 0) - dt); W.arrow += ((W.kick > 0 || (W.dash > 0.55 && W.arrow > 0.3) ? 1 : 0) - W.arrow) * Math.min(1, dt * (W.kick > 0 ? 9 : 3.4));
    W.ph = (W.ph + dt * (W.arrow > 0.5 ? 6.2 : 2.5 + (W.crawl > 0.5 ? 3.3 : 2.0) * Math.max(m, Math.abs(W.vy) * 0.22))) % 6.28318;
    // the shoulders roll with each arm of the crawl; he leans into a turn; and every other stroke he turns his face out of the water for air
    const turn = Q.angDiff(H.yaw, W.yaw0 ?? H.yaw) / Math.max(dt, 1e-3); W.yaw0 = H.yaw; const air = Math.cos(W.ph - 4.4); W.roll += (W.crawl * 0.52 * air - clamp(turn * 0.16, -0.5, 0.5) * W.prone - W.roll) * Math.min(1, dt * 9); W.look = W.crawl > 0.3 ? 0.95 * W.crawl * Math.max(0, air) : undefined;
    H.amp = 0; H.phase = W.ph; if (!W.under && m > 0.2 && (W.rip = (W.rip || 0) - dt) <= 0) { W.rip = 0.22; R.disturb?.(H.x, H.z, 0.5, 0.10); if (Math.random() < 0.3) drops(3, 0.9); }
    if (!W.under && m > 0.3 && (W.lap = (W.lap || 0) - dt) <= 0) { W.lap = 1.2; sound.sfx('lap'); }
    return true;
  };
  // where his body is drawn, and how (js/puppet.js: swim)
  W.bodyAt = (x, y, z, yaw, pitch, w, t, roll = 0) => Q.scaled(M4(x, y, z, yaw, pitch, roll), w, t, w);      // (another traveller's: js/company.js)
  W.body = (FIG, wide, tall) => (W.on ? Q.scaled(M4(H.x, H.y, H.z, H.yaw, W.pitch + W.prone * (1 - W.crawl) * (0.13 * Math.sin(W.ph - 0.5) * (1 - W.arrow) + 0.16 * Math.sin(W.ph * 2 + 0.8) * W.arrow), W.roll), FIG * wide, FIG * tall, FIG * wide) : null);
  const M4 = (x, y, z, yaw, a, r = 0) => { const c = Math.cos(yaw), s = Math.sin(yaw), p = Math.cos(a), q = Math.sin(a), h = 0.98; /* turned about the hips */ const u = Math.cos(r), v = Math.sin(r), zx = s * p, zy = -q, zz = c * p; /* and rolled about his own length */ return new Float32Array([c * u - zx * v, -zy * v, -s * u - zz * v, 0, s * q, p, c * q, 0, c * v + zx * u, zy * u, -s * v + zz * u, 0, x - s * q * h, y + h - p * h, z - c * q * h, 1]); };
  const POSE = { k: 0, ph: 0, c: 0, g: 0 }; W.pose = () => { if (!W.on) return null; POSE.k = W.prone; POSE.ph = W.ph; POSE.c = W.crawl; POSE.g = W.arrow; return POSE; };
  return W;
}
