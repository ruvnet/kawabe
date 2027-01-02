// Moves beyond the plain three (docs/adr/0056): buttons held for longer or shorter, pressed one after another, or together.
// A tap still strikes at once, so nothing is slower than it was; what is new is what comes after it.
export const HOLD = { a: [0.45, 1.0, 1.7], k: [0.45, 1.1] };     // seconds a button is held for each step of a gathered blow
export const WINDOW = 0.85, CHORD = 0.09, TAP = 0.22;            // the longest gap inside a chain, how close "together" is, and how short a tap of the guard is

export const LIST = [
  ['cut', 'Strong cut', 'Hold Strike half a breath, let go'],
  ['whirl', 'Whirlwind', 'Hold Strike a full breath, let go'],
  ['mountain', 'Mountain breaker', 'Hold Strike long, let go'],
  ['flying', 'Flying kick', 'Hold Kick, let go'],
  ['wheel', 'Wheel kick', 'Hold Kick longer, let go'],
  ['crane', 'Crane sweep', 'Strike, Strike, Kick'],
  ['petals', 'Thousand petals', 'Strike, Strike, Kick, Strike'],
  ['dragon', 'Rising dragon', 'Kick, Kick, Strike'],
  ['reed', 'Turning reed', 'Strike, Kick, Strike'],
  ['burst', 'Palm burst', 'Strike and Kick together'],
  ['falling', 'Falling star', 'Jump, then Strike in the air'],
  ['dive', 'Diving heel', 'Jump, then Kick in the air'],
  ['slide', 'Sliding sweep', 'Kick while rolling'],
  ['charge', 'Shoulder charge', 'Guard, then Kick'],
  ['still', 'Still-water cut', 'Guard a long moment, then Strike'],
  ['turn', 'Flick aside', 'A short tap of Guard just before a blow'],
  ['dash', 'Fleet step', 'Keep holding Roll and run'],
];
const NAME = Object.fromEntries(LIST.map(([id, n]) => [id, n]));
const CHAINS = [['aaka', 'petals'], ['aak', 'crane'], ['kka', 'dragon'], ['aka', 'reed']];     // (longest first)

/* t: { H, U, sound, arms(), kicks, swing(k, move), burst(x, y, z, n, col, sp), ring(o), blocked(): true when no move may start } */
export function createMoves(t) {
  const { H, U, sound } = t, M = { done: new Set(), hold: null, log: [], clock: 0 };
  const note = (id) => { U.moveName?.(NAME[id], !M.done.has(id)); M.done.add(id); };
  const all = (v) => [v, v, v];
  // a move is the arm in hand (or the feet) with some of its numbers changed
  function make(id) {
    const a = t.arms(), foot = t.kicks, shot = !!a.shot;
    const of = (b, o) => ({ ...b, heavy: true, ...o, round: !!o.round, acts: all(o.act || b.acts[2]), dur: all(o.time), reach: b.reach.map(v => v * (o.far || 1)), arc: o.round ? all(3.2) : o.wide ? all(o.wide) : b.arc, add: all((b.add[2] || 0) + (o.plus || 0)), kb: b.kb.map(v => v * (o.push || 1)), trip: all(o.floor || 0), chop: (b.chop || 0.6) * (o.chop || 1) });
    const loose = (fan, plus) => of(a, { time: a.dur[2] * 1.1, plus, shot: { ...a.shot, fan } });
    switch (id) {
      case 'cut': return shot ? loose(Math.max(2, a.shot.fan || 1), 1) : of(a, { time: a.dur[2] * 1.15, plus: 1, far: 1.15, push: 1.4, crush: true, shake: 0.18, hitAt: 0.34 });
      case 'whirl': return shot ? loose(3, 2) : of(a, { time: 0.8, plus: 1, far: 1.1, round: true, push: 1.5, spin: 2, hits: [0.28, 0.72], shake: 0.2 });
      case 'mountain': return shot ? loose(5, 4) : of(a, { act: 'heavy', time: 1.0, plus: 4, far: 1.35, round: true, push: 2.2, floor: 1.6, crush: true, chop: 3, shake: 0.55, hitAt: 0.45, lift: 1.1, quake: 4.6 });
      case 'flying': return of(foot, { act: 'kick2', time: 0.62, plus: 1, far: 1.15, push: 1.8, floor: 0.8, lunge: 9, lift: 0.8, hitAt: 0.45 });
      case 'wheel': return of(foot, { act: 'kick3', time: 0.95, far: 1.2, round: true, spin: 3, hits: [0.22, 0.52, 0.82], floor: 0.8, lunge: 3, shake: 0.2 });
      case 'crane': return of(foot, { act: 'kick3', time: 0.6, far: 1.25, round: true, spin: 1, push: 0.8, floor: 1.9, lunge: 1.5, hitAt: 0.5 });
      case 'petals': return shot ? loose(5, 1) : of(a, { time: 0.9, far: 1.15, wide: 2.2, push: 0.45, hits: [0.18, 0.38, 0.58, 0.8], shake: 0.16, lunge: 2.2 });
      case 'dragon': return of(a, { act: shot ? a.acts[2] : 'heavy', time: 0.66, plus: 2, far: 1.15, push: 2.4, floor: 1.2, crush: true, lift: 1.3, lunge: 4.5, shake: 0.3, hitAt: 0.42 });
      case 'reed': return of(a, { time: 0.62, plus: 1, round: true, spin: 1, push: 1.3, hitAt: 0.45, lunge: 1 });
      case 'burst': return of(foot, { act: 'kick2', time: 0.5, far: 1.05, wide: 1.5, push: 3.0, floor: 0.6, lunge: 0.5, shake: 0.24, hitAt: 0.3 });
      case 'falling': return of(a, { time: 0.55, plus: 2, round: true, push: 1.4, floor: 1.0, crush: true, chop: 2, shake: 0.35, hitAt: 0.45, quake: 3 });
      case 'dive': return of(foot, { act: 'kick1', time: 0.5, plus: 2, far: 1.2, push: 1.6, floor: 0.9, lunge: 10, hitAt: 0.4 });
      case 'slide': return of(foot, { act: 'kick3', time: 0.55, far: 1.2, wide: 2.4, floor: 1.7, lunge: 7.5, hitAt: 0.4 });
      case 'charge': return of(foot, { act: 'kick2', time: 0.55, plus: 1, wide: 1.3, push: 2.6, floor: 1.0, crush: true, lunge: 8, shake: 0.22, hitAt: 0.5 });
      case 'still': return shot ? loose(1, 5) : of(a, { act: 'heavy', time: 0.8, plus: 5, far: 1.25, push: 1.8, floor: 1.2, crush: true, chop: 2.5, shake: 0.35, hitAt: 0.4, lunge: 5 });
    }
    return null;
  }
  function run(id) {
    const w = make(id); if (!w) return;
    note(id); sound.sfx('charge');
    t.swing(2, w); H.lunge = w.lunge ? Math.max(1, H.lunge) : H.lunge;
    if (id === 'falling') H.vy = -11; else if (id === 'dive') H.vy = Math.min(H.vy || 0, -6);
    t.began?.(id); if (w.lift) t.ring({ x: H.x, y: H.y + 0.1, z: H.z, life: 0.4, r0: 0.4, r1: 1.6, col: [1.6, 1.3, 0.8], a: 0.45 });
  }
  // at once if the hands are free, otherwise as soon as this swing is over
  const start = (id) => { if (H.st === 'attack') { const w = make(id); w.id = id; H.queued = w; } else if (H.st === 'free') run(id); };
  M.queued = (w) => { note(w.id); sound.sfx('charge'); t.swing(2, w); t.began?.(w.id); };

  // a button has gone down: true if it has been taken for a move, so that the plain blow is not wanted
  M.press = (a) => {
    if (t.blocked() || H.ride) return false;
    if (a !== 'a' && a !== 'k') { if (a === 'b' || a === 'jump') { M.log.length = 0; M.hold = null; } return false; }
    const prev = M.log[M.log.length - 1]; if (prev && M.clock - prev.at > WINDOW) M.log.length = 0;
    M.log.push({ a, at: M.clock }); if (M.log.length > 4) M.log.shift();
    if (H.hop && H.high > 0.3) { if (H.st !== 'free') return false; run(a === 'a' ? 'falling' : 'dive'); M.log.length = 0; return true; }
    if (H.st === 'roll') { if (a !== 'k') return false; H.slide = true; return true; }
    if (H.guard && H.st === 'free') { if (a === 'k') { run('charge'); M.log.length = 0; return true; } if ((H.guardT || 0) > 1.2) { run('still'); M.log.length = 0; return true; } return false; }
    const L = M.log, last = L[L.length - 2];
    if (last && last.a !== a && M.clock - last.at < CHORD && H.st === 'attack' && !H.hitDone && !H.w?.id) { M.log.length = 0; M.hold = null; H.st = 'free'; run('burst'); return true; }
    const s = L.map(e => e.a).join('');
    for (const [keys, id] of CHAINS) if (s.endsWith(keys)) { M.hold = null; start(id); if (id !== 'crane') M.log.length = 0; return true; }      // (the crane sweep may go on into the petals)
    return false;
  };
  // a plain blow has begun: if the button stays down, strength gathers
  M.arm = (a) => { if (!H.ride && !t.blocked()) M.hold = { a, t: 0, step: 0 }; };
  const stepOf = (h) => HOLD[h.a].filter(s => h.t >= s).length;
  M.gathering = () => !!M.hold && M.hold.step > 0;

  M.tick = (dt) => {
    M.clock += dt;
    if (H.parry > 0) H.parry -= dt;
    const g = !!H.guard; if (M.wasGuard && !g && H.guardTime < TAP && H.st === 'free') { H.parry = 0.32; } M.wasGuard = g; if (g) H.guardTime = H.guardT || 0;
    const h = M.hold; if (!h) return;
    if (t.blocked() || H.ride || H.st === 'hurt' || H.st === 'dead' || H.st === 'roll' || H.st === 'item') { M.hold = null; return; }
    if (U.held[h.a]) {
      h.t += dt; const n = stepOf(h);
      if (n > h.step) { h.step = n; sound.sfx('charge'); t.burst(H.x, H.y + 1.2, H.z, 4 + n * 3, n > 2 ? [2.2, 0.7, 0.4] : n > 1 ? [1.9, 1.3, 0.5] : [1.4, 1.5, 1.9], 2 + n * 0.6); }
      if (h.step && (h.fx = (h.fx || 0) - dt) <= 0) { h.fx = 0.22; t.ring({ x: H.x, y: H.y + 0.1, z: H.z, life: 0.34, r0: 0.5 + h.step * 0.35, r1: 0.25, col: h.step > 2 ? [2.0, 0.6, 0.35] : h.step > 1 ? [1.8, 1.25, 0.45] : [1.2, 1.4, 1.9], a: 0.5 }); }
      return;
    }
    if (H.st !== 'free') { if (!h.step) M.hold = null; return; }      // (let go while the first blow is still going: it follows)
    M.hold = null; const n = h.step; if (!n) return; M.log.length = 0;
    run(h.a === 'a' ? ['cut', 'whirl', 'mountain'][n - 1] : ['flying', 'wheel'][n - 1]);
  };
  M.flicked = () => { note('turn'); };
  M.dashed = () => { if (!M.done.has('dash')) note('dash'); };
  M.name = (id) => NAME[id];
  M.journalHTML = () => `<h3>Moves</h3><p>${M.done.size} of ${LIST.length} tried.</p><ul class="jl">${LIST.map(([id, n, how]) => `<li class="${M.done.has(id) ? 'd' : ''}"><b>${n}</b>: ${how}</li>`).join('')}</ul>`;
  M.save = () => [...M.done];
  M.load = (d) => { M.done = new Set(Array.isArray(d) ? d.filter(id => NAME[id]) : []); M.hold = null; M.log.length = 0; };
  return M;
}
