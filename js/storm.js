// The storm staff (docs/adr/0093). Lightning that finds the wayfarer with the pilgrim's staff in his hand goes into the staff. Once it has happened the staff remembers it:
// held up in a thunderstorm (Guard) it draws the lightning down and drinks it, and what it has drunk comes out again in its blows. What is learned this way has an experience
// of its own and five steps; each is a new thing the staff can do. Nobody else's steel does this: a sword held up in a storm is only a good way to be hit.
export const STEPS = [
  { at: 0, name: 'Asleep', how: 'Be struck by lightning with the staff in your hand.' },
  { at: 4, name: 'Spark', how: 'While the staff is charged, every blow leaps on to a second foe and stops it short.' },
  { at: 20, name: 'Thunder step', how: 'Roll with the staff charged: you are gone in a flash and stand eight paces on, and whatever was between is struck.' },
  { at: 50, name: 'Thunderclap', how: 'Mountain breaker and Falling star send a ring of lightning out along the ground.' },
  { at: 95, name: 'Sky-caller', how: 'Guard a long moment, then Strike: a bolt comes down on whatever stands before you, in any weather.' },
  { at: 160, name: 'Storm body', how: 'With the staff brim-full, Strike and Kick together: for a while you are the storm.' },
];
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), BLUE = [0.9, 1.5, 2.8], HOT = [1.9, 2.3, 3.2];

export function createStorm(Q, weather) {
  const { X, H, U, sound } = Q, { toast } = X, n = weather.now, Z = { xp: 0, lv: 0, charge: 0, body: 0, caught: 0, hit: 0, raise: false, call: 0, flash: null, lit: 0 };
  let zapT = 0, crackle = 0, told = 0, calls = 0; const arcs = [];
  const held = () => Q.fightKit.arms().base === 'staff' && !H.hand, out = () => !Q.room && !Q.cage && Q.mode === 'adv' && !Q.air.aloft && !Q.swim.on && !H.ride, live = () => Z.lv > 0 && held() && (Z.charge > 0.02 || Z.body > 0);
  Z.held = held; Z.live = live;
  const spend = (c) => { if (Z.body <= 0) Z.charge = Math.max(0, Z.charge - c); };
  const gain = (k) => {
    Z.xp += k; let up = 0; while (Z.lv < STEPS.length - 1 && Z.xp >= STEPS[Z.lv + 1].at) { Z.lv++; up = Z.lv; }
    if (up) { const s = STEPS[up]; sound.sfx('find'); Q.after(0.2, () => sound.sfx('thunder', 30)); Q.burst(H.x, H.y + 1.2, H.z, 20, BLUE, 5); Q.fxAdd('ring', { x: H.x, y: H.y + 0.15, z: H.z, life: 0.8, r0: 0.3, r1: 4, col: BLUE }); U.card(up === 1 ? 'The staff wakes' : s.name, s.how, up === 1 ? 'Struck by lightning' : 'The storm staff learns', true); X.persist(); }
  };
  Z.gain = gain;
  const fill = (c) => { Z.charge = Math.min(1, Z.charge + c); Z.lit = 1; };

  // lightning is coming down at x, z: true if the staff takes it (js/hazards.js)
  Z.take = (x, z) => {
    if (!held() || !out() || H.st === 'dead' || Math.hypot(H.x - x, H.z - z) > (Z.raise ? 3.2 : 1.9)) return false;
    if (Z.raise) {                                                      // held up to it: nothing lost, and the closer to the moment the better
      const sharp = Z.raiseT < 0.5; Z.caught++; fill(sharp ? 0.6 : 0.36); H.inv = Math.max(H.inv, 0.6); Q.shake = Math.max(Q.shake, 0.3); gain(sharp ? 6 : 4); Q.path.gain(sharp ? 10 : 6);
      Q.fxAdd('ring', { x: H.x, y: H.y + 0.2, z: H.z, life: 0.5, r0: 0.4, r1: sharp ? 5 : 3, col: HOT }); if (Z.lv > 1 || sharp) toast(sharp ? 'Caught at the very moment.' : `The staff drinks it. ${Math.round(Z.charge * 100)} in the hundred.`); return true;
    }
    Z.hit++; fill(0.5); const first = !Z.lv; H.hp = Math.max(1, H.hp - 1); H.inv = 1.1; H.st = 'hurt'; H.t = 0; H.dur = 0.5; H.kx = H.kz = 0; H.calm = 0; sound.sfx('hurt'); Q.path.gain(first ? 30 : 5); gain(first ? 4 : 2);
    if (first) Q.after(3.6, () => toast('Hold Guard in a storm to raise the staff. Lightning will come to it, and do you no harm.')); return true;
  };
  // ---- what it does in a fight
  Z.arcs = (w) => !Q.seat && live() && w && w.base === 'staff' && w.acts;
  Z.hitOne = (e, a) => { if (!e.dead) e.stun = Math.max(e.stun || 0, e.boss ? 0.25 : 0.8); arc([a.x, (a.y || 0) + 1.0, a.z], [e.x, e.y + 0.9, e.z], 0.2); sound.sfx('spark'); spend(0.018); gain(0.35); };
  const near = (r, x = H.x, z = H.z) => Q.E.filter((e) => !e.dead && Math.hypot(e.x - x, e.z - z) < r + (e.rad || 0.4)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  const shock = (e, d, kb, from = H) => { arc([from.x, H.y + 1.1, from.z], [e.x, e.y + 0.9, e.z], 0.24); Q.harm(e, d, kb, from); e.stun = Math.max(e.stun || 0, e.boss ? 0.4 : 1.2); gain(0.6); };
  // rolling with it charged: there and gone
  Z.step2 = () => { if (Z.lv < 2 || !live() || Z.charge < 0.08 && Z.body <= 0) return false; spend(0.10); Z.flash = { x: H.x, y: H.y, z: H.z, t: 0, hit: new Set() }; H.inv = Math.max(H.inv, 0.5); sound.sfx('spark'); Q.after(0.05, () => sound.sfx('thunder', 22)); Q.burst(H.x, H.y + 0.9, H.z, 12, BLUE, 4); return true; };
  // a named move has begun (js/moves.js)
  Z.moved = (id) => {
    if (!live()) return;
    if (Z.lv >= 3 && (id === 'mountain' || id === 'falling') && (Z.charge > 0.15 || Z.body > 0)) Q.after(id === 'mountain' ? 0.45 : 0.28, () => { spend(0.22); const r = 6.5, y = H.y; Q.shake = Math.max(Q.shake, 0.4); n.flash = Math.max(n.flash, 0.6); sound.sfx('thunder', 0); for (const d of [0, 0.1]) Q.fxAdd('ring', { x: H.x, y: y + 0.12, z: H.z, delay: d, life: 0.5, r0: 0.4, r1: r, col: HOT, a: 0.9 }); for (let k = 0; k < 9; k++) { const a = k * 0.698 + Math.random() * 0.3, d = r * (0.6 + 0.4 * Math.random()), x = H.x + Math.sin(a) * d, z = H.z + Math.cos(a) * d; arc([H.x, y + 0.25, H.z], [x, Q.floorY(x, z) + 0.1, z], 0.34); } for (const e of near(r)) shock(e, 4 + Z.lv, 5); });
    if (Z.lv >= 4 && id === 'still' && (Z.charge > 0.2 || Z.body > 0)) { const s = Math.sin(H.yaw), c = Math.cos(H.yaw), e = near(15).find((q) => (q.x - H.x) * s + (q.z - H.z) * c > 0 || Math.hypot(q.x - H.x, q.z - H.z) < 3), x = e ? e.x : H.x + s * 5, z = e ? e.z : H.z + c * 5; spend(0.25); gain(1.5); Q.after(0.32, () => Q.hazards.bolt2(e && !e.dead ? e.x : x, e && !e.dead ? e.z : z, 9 + Z.lv, true)); }
    if (Z.lv >= 5 && id === 'burst' && Z.charge > 0.94) { Z.body = 15; zapT = 0; H.swift = Math.max(H.swift || 0, 15); H.inv = Math.max(H.inv, 1); sound.sfx('thunder', 0); n.flash = 1; Q.shake = Math.max(Q.shake, 0.4); Q.burst(H.x, H.y + 1, H.z, 26, HOT, 6); U.card('Storm body', 'Fifteen breaths', 'You are the storm'); }
  };
  // ---- drawing: a crooked line of light between two places, for a moment
  function arc(a, b, life, w = 1) { if (arcs.length < 26) arcs.push({ a, b, t: life, life, w, k: (Math.random() * 3) | 0 }); }
  Z.arc = arc; const pool = [];
  Z.draw = (opaque, bolts, R) => {
    let i = 0; for (const q of arcs) {
      const o = pool[i] || (pool[i] = R.object()); i++; let dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], dz = q.b[2] - q.a[2]; const L = Math.hypot(dx, dy, dz) || 0.01, s = L / 24, r = Math.min(s * 1.5, 0.05 + L * 0.03) * q.w; dx /= L; dy /= L; dz /= L;
      let ux = dz, uy = 0, uz = -dx; let l = Math.hypot(ux, uz); if (l < 0.05) { ux = 1; uz = 0; l = 1; } ux /= l; uz /= l; const t = (Math.random() * 6.28), ct = Math.cos(t), st = Math.sin(t), vx = uy * dz - uz * dy, vy = uz * dx - ux * dz, vz = ux * dy - uy * dx;      // (turned about its own line every frame, so it crawls)
      const ax = ux * ct + vx * st, ay = uy * ct + vy * st, az = uz * ct + vz * st, bx = vx * ct - ux * st, by = vy * ct - uy * st, bz = vz * ct - uz * st, g = 0.5 + 0.5 * Math.random(), m = bolts[(q.k + ((Math.random() * 3) | 0)) % bolts.length];
      o.set([ax * r, ay * r, az * r, 0, dx * s, dy * s, dz * s, 0, bx * r, by * r, bz * r, 0, q.a[0], q.a[1], q.a[2], 1], [2.2 * g + 0.6, 2.7 * g + 0.6, 3.8 * g + 0.4, 1]); opaque.push({ mesh: m, obj: o, count: m.count, noShadow: true });
    }
  };
  // the two ends of the staff, where the body holds it now
  const ends = () => {
    const P = H.obj.player?.puppet, m = H.obj.data; if (!P || !m || !P.solved) return null; const M = P.slot.R, w = (x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]], at = (k) => w(M[12] + M[8] * k, M[13] + M[9] * k, M[14] + M[10] * k); return [at(-0.62), at(0.95)];
  };
  Z.ends = ends;
  // how brightly it lights what is round him, for the lamp he is given at night (js/quest.js)
  Z.glow = () => (live() ? clamp(0.25 + Z.charge * 0.5 + (Z.body > 0 ? 0.6 : 0)) : 0) + Z.lit * 0.8;

  Z.step = (dt) => {
    for (const q of arcs) q.t -= dt; for (let i = arcs.length - 1; i >= 0; i--) if (arcs[i].t <= 0) arcs.splice(i, 1); Z.lit = Math.max(0, Z.lit - dt * 2.2);
    const was = Z.raise, sky = n.storm > 0.35, want = held() && out() && H.guard && H.st === 'free' && !H.hop && !Q.grip?.on && !U.dlg && !Q.E.some((e) => !e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 4.5); Z.raise = want && (sky || (Z.lv > 0 && high())); Z.raiseT = Z.raise ? (was ? Z.raiseT + dt : 0) : 9;
    // above the trees the staff can ask for the storm itself
    if (Z.raise && !sky) { Z.call += dt; if ((crackle -= dt) <= 0) { crackle = 0.35; const e = ends(); if (e) arc(e[1], [e[1][0] + (Math.random() - 0.5) * 2, e[1][1] + 1.5 + Math.random(), e[1][2] + (Math.random() - 0.5) * 2], 0.1); sound.sfx('spark'); } if (Z.call > 3.5) { Z.call = 0; if (weather.suit('storm') !== 'storm') toast('Too cold for thunder. It wants a warmer season.'); else if (Q.t - calls < 240 && calls) toast('The sky is still empty. Let it gather.'); else { calls = Q.t; weather.set('storm', 75); sound.sfx('thunder', 12); toast('The sky hears you. Keep the staff up.'); } } } else Z.call = Math.max(0, Z.call - dt);
    if (Z.raise && sky && !told) { told = 1; toast(Z.lv ? 'Hold it there. Let go and raise it again as the ring closes, for more.' : 'You hold the staff up to the storm.'); }
    // the flash of the thunder step
    if (Z.flash) { const f = Z.flash; f.t += dt; for (const e of Q.E) { if (e.dead || f.hit.has(e)) continue; const dx = H.x - f.x, dz = H.z - f.z, L = dx * dx + dz * dz || 1, u = clamp(((e.x - f.x) * dx + (e.z - f.z) * dz) / L); if (Math.hypot(f.x + dx * u - e.x, f.z + dz * u - e.z) < 1.1 + (e.rad || 0.4)) { f.hit.add(e); shock(e, 3 + Z.lv, 3); } } arc([f.x, f.y + 0.9, f.z], [H.x, H.y + 0.9, H.z], 0.14, 1.6); if (H.st !== 'roll') { Q.burst(H.x, H.y + 0.9, H.z, 12, BLUE, 4); Z.flash = null; } }
    if (Z.body > 0) { Z.body -= dt; Z.charge = clamp(Z.body / 15); if ((zapT -= dt) <= 0) { zapT = 0.8; const e = near(5.5)[0]; if (e) { shock(e, 3, 1.5); sound.sfx('spark'); } } if (Z.body <= 0) { Z.body = 0; Z.charge = 0; toast('The storm goes out of you.'); } }
    // it is never quite still while there is lightning in it
    if (live() && out() && (crackle -= dt * (1 + Z.charge * 2 + (Z.body > 0 ? 6 : 0))) <= 0 && !Z.flash) { crackle = 0.5 + Math.random() * 0.5; const e = ends(); if (e) { const u = Math.random() * 0.4, v = 0.6 + Math.random() * 0.4, mix = (t) => e[0].map((a, i) => a + (e[1][i] - a) * t); arc(mix(u), mix(v), 0.10 + 0.08 * Math.random()); if (Z.body > 0) arc([H.x, H.y + 1.1, H.z], [H.x + (Math.random() - 0.5) * 2.4, H.y + Math.random() * 2, H.z + (Math.random() - 0.5) * 2.4], 0.12); } }
    U.storm?.(Z.lv > 0 && held() && Q.mode === 'adv' ? { c: Z.charge, lv: Z.lv, on: Z.body > 0 } : null);
  };
  const high = Z.high = () => H.y > 24 && (X.beyond?.weight(H.x, H.z) || 0) > 0.3;
  Z.drawing = () => Z.raise && Z.raiseT > 0.3;      // the sky has somebody to aim at (js/hazards.js)
  Z.journalHTML = () => { const next = STEPS[Z.lv + 1]; return `<h3>The storm staff</h3><p>${Z.lv ? `${STEPS[Z.lv].name}. ${Math.floor(Z.xp)}${next ? ` of ${next.at}` : ''} storm experience; ${Z.caught} bolt${Z.caught === 1 ? '' : 's'} caught. Hold Guard in a thunderstorm to catch more; on high ground the staff can call one.` : 'They say lightning looks for a staff that has walked far enough. Nobody who says it has stood still to find out.'}</p>${Z.lv ? `<ul class="jl">${STEPS.slice(1).map((s, i) => `<li class="${i < Z.lv ? 'd' : ''}"><b>${s.name}</b>: ${i < Z.lv + 1 ? s.how : 'not yet.'}</li>`).join('')}</ul>` : ''}`; };
  Z.save = () => (Z.xp ? { x: +Z.xp.toFixed(1), c: +Z.charge.toFixed(2), n: Z.caught, h: Z.hit } : undefined);
  Z.load = (d) => { Z.xp = clamp(+d?.x || 0, 0, 9999); Z.charge = clamp(+d?.c || 0); Z.caught = d?.n | 0; Z.hit = d?.h | 0; Z.body = 0; Z.lv = 0; while (Z.lv < STEPS.length - 1 && Z.xp >= STEPS[Z.lv + 1].at) Z.lv++; };
  return Z;
}
