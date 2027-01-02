// The shape of a fight (docs/adr/0063). A warrior has a balance that hard fighting breaks, and a broken one can be finished with one stroke. A glint comes before
// every blow: gold if it can be turned, red if it can only be got clear of. Warriors take turns and stand round while they wait. And the frame, the slow instant and
// the small bars are here so that all of it can be read on a small screen.
import { FIG } from './people.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), three = (v) => [v, v, v];
const GOLD = [2.8, 2.2, 0.8], RED = [3.0, 0.35, 0.2], STEEL = [2.0, 2.2, 2.6];
const LEAF = { Spring: [0.74, 0.36, 0.44], Summer: [0.30, 0.42, 0.12], Autumn: [0.86, 0.40, 0.06], Winter: [0.62, 0.66, 0.74] };

export function createCombat(Q) {
  const { H, U, X, sound } = Q, { toast, S } = X;
  const C = {}, told = {};
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;      // (for those who would rather the picture did not lurch)
  const warrior = (e) => (e.type === 'foe' || e.type === 'still') && !e.dead;
  const far = (e) => Math.hypot(e.x - H.x, e.z - H.z);
  const engaged = (e) => warrior(e) && !e.homing && !(e.hid > 0) && (e.type === 'still' ? far(e) < 9 : e.hot && far(e) < 10);
  const grand = (e) => e.boss || e.duel;                                  // one with a name: a finishing stroke wounds, it does not end
  const tall = (e) => (e.type === 'foe' ? 1.9 * FIG * (e.K?.size || 1) * (e.boss ? 1.16 : 1) : 1.9 * (e.scale || 1));
  let gap = 0, since = 9, last = null, cine = 0, weight = 0, ox = 0, oz = 0, leafT = 0;

  // ---------------------------------------------------------------- what is seen of it
  const gl = document.getElementById('gl');
  const box = document.createElement('div'); box.id = 'foebars'; box.setAttribute('aria-hidden', 'true');
  const frame = document.createElement('div'); frame.id = 'fightframe'; frame.setAttribute('aria-hidden', 'true'); frame.innerHTML = '<i></i><i></i><b></b>';
  gl.after(box, frame); const shine = frame.querySelector('b'); const pool = [];
  const flash = (kind) => { if (still) return; shine.className = ''; void shine.offsetWidth; shine.className = kind; };
  const slash = (x, y, z, ang, len, th, col, life = 0.22) => Q.fxAdd('slash', { x, y, z, ang, s: len, th, col, life });
  const leaves = (e, n) => Q.burst(e.x, e.y + 1.2, e.z, n, LEAF[S.season] || LEAF.Autumn, 4.2);

  // ---------------------------------------------------------------- balance
  function sway(e, n) {
    if (!warrior(e) || e.broken > 0 || e.hp <= 0) return;
    e.sway = (e.sway || 0) + n * (e.boss ? 0.55 : e.duel ? 0.75 : 1) * (e.traits?.includes('ironhide') ? 0.8 : 1); e.swayT = 2.4;
    if (e.sway >= 1) upset(e);
  }
  function upset(e) {
    e.sway = 1; e.broken = grand(e) ? 2.0 : 3.2; e.stun = Math.max(e.stun || 0, e.broken); e.st = 'idle'; e.st_t = 0; e.block = 0;
    sound.sfx('break'); Q.stop = Math.max(Q.stop, 0.1); Q.shake = Math.max(Q.shake, 0.2);
    Q.fxAdd('ring', { x: e.x, y: e.y + 0.15, z: e.z, life: 0.5, r0: 0.4, r1: 2.4, col: GOLD }); Q.burst(e.x, e.y + 1.4, e.z, 12, GOLD, 3.6);
    if (!told.upset) { told.upset = true; toast('Their balance is broken. Strike to finish it.'); }
  }
  // a blow of his has landed
  C.struck = (e, dmg, w) => {
    if (!warrior(e)) return; e.parried = false; const max = e.maxHp || (e.max ||= e.hp + dmg);
    const y = e.y + tall(e) * 0.55, kick = w.base === 'fists' || w === Q.fightKit.kicks, hard = w.heavy || w.crush;
    if (!kick) slash(e.x + Math.sin(X.cam.yaw) * 0.55, y, e.z + Math.cos(X.cam.yaw) * 0.55, H.combo === 1 ? 2.55 : H.combo === 2 ? 1.25 : 0.6, hard || H.combo === 2 ? 3.0 : 2.2, hard ? 0.17 : 0.11, w.arcCol || STEEL);
    if (hard) sound.sfx('cut');
    sway(e, 0.16 + 0.55 * Math.min(0.6, dmg / max) + (hard ? 0.22 : 0) + (H.combo === 2 ? 0.08 : 0) + (e.st === 'rest' ? 0.1 : 0));
  };
  // his guard has turned a blow that came from (fx, fz); true: caught at the very moment
  C.turned = (fx, fz, exact) => {
    let e = null, bd = 4.5; for (const q of Q.E) if (warrior(q)) { const d = Math.hypot(q.x - fx, q.z - fz); if (d < bd) { bd = d; e = q; } }
    const x = H.x + Math.sin(H.yaw) * 0.75, z = H.z + Math.cos(H.yaw) * 0.75; for (const a of [0.45, 2.7]) slash(x, H.y + 1.3, z, a, exact ? 2.6 : 1.7, 0.12, GOLD, 0.26);
    if (exact) { flash('gold'); if (!still) Q.slow = Math.max(Q.slow || 0, 0.34); }
    if (e) sway(e, exact ? 0.62 : 0.42);
  };
  // a swordsman's own guard: now and then he meets the first stroke, and answers. The third stroke and a gathered blow go through
  C.parries = (e, w) => {
    if (!w || w.heavy || w.crush || H.combo >= 2 || e.parried || e.stun > 0 || e.broken > 0 || e.st !== 'idle' || !['katana', 'naginata', 'yari'].includes(e.K?.arm)) return false;
    if (Math.abs(wrap(Math.atan2(H.x - e.x, H.z - e.z) - e.yaw)) > 1.2 || Math.random() > Math.min(0.4, 0.14 + 0.06 * ((e.tier || 1) - 1))) return false;
    e.parried = true; e.block = 0.45; e.cd = Math.min(e.cd, 0.1); for (const a of [0.45, 2.7]) slash((e.x + H.x) / 2, e.y + 1.3, (e.z + H.z) / 2, a, 1.6, 0.1, STEEL);
    if (!told.parried) { told.parried = true; toast('Met blade to blade. A third stroke, or a held blow, goes through.'); }
    sway(e, 0.22); return true;
  };

  // ---------------------------------------------------------------- the finishing stroke
  C.target = () => {
    if (H.st === 'dead' || H.ride || Q.room || Q.air.aloft || (H.deep || 0) > 0.6) return null;
    let b = null, bd = 3.8; for (const e of Q.E) if (warrior(e) && e.broken > 0) { const d = far(e) - (e.rad || 0.4); if (d < bd) { bd = d; b = e; } } return b;
  };
  C.finish = () => {
    const e = C.target(); if (!e || !(H.st === 'free' || (H.st === 'attack' && !H.w?.fin))) return false;
    const b = Q.fightKit.arms(), K = Q.fightKit;
    K.start(2, { ...b, acts: three('heavy'), dur: three(0.9), reach: three(2.5), arc: three(3.2), add: three(0), kb: three(3), trip: three(0), hitAt: 0.42, hits: null, spin: 0, lift: 0, quake: 0, lunge: 0, shot: null, thrust: false, heavy: true, fin: e });
    H.lunge = 0; H.yaw = Math.atan2(e.x - H.x, e.z - H.z); H.inv = 1.3; e.broken = Math.max(e.broken, 1.5); e.stun = Math.max(e.stun || 0, 1.5);
    cine = 1.15; document.body.classList.toggle('finishing', !still); if (!still) Q.slow = 0.45; sound.sfx('charge'); return true;
  };
  // he closes the last step while the blade goes up
  C.glide = (w, u) => {
    const e = w.fin; if (!e || e.dead || u > 0.4) return [0, 0];
    const dx = H.x - e.x, dz = H.z - e.z, d = Math.hypot(dx, dz) || 1, r = 0.9 + (e.rad || 0.4), tx = e.x + dx / d * r, tz = e.z + dz / d * r; H.yaw = Math.atan2(-dx, -dz);
    return [clamp((tx - H.x) * 9, -9, 9), clamp((tz - H.z) * 9, -9, 9)];
  };
  C.land = (w) => {
    const e = w.fin; if (!e || e.dead) return;
    const x = e.x + Math.sin(X.cam.yaw) * 0.6, z = e.z + Math.cos(X.cam.yaw) * 0.6, y = e.y + tall(e) * 0.55;
    slash(x, y, z, 0.62, 5.2, 0.24, GOLD, 0.4); slash(x, y, z, 2.6, 4.2, 0.16, STEEL, 0.34); leaves(e, 20);
    Q.fxAdd('ring', { x: e.x, y: e.y + 0.2, z: e.z, life: 0.55, r0: 0.3, r1: 4.2, col: GOLD }); sound.sfx('finish'); flash('white'); Q.stop = 0.15; Q.shake = Math.max(Q.shake, 0.34);
    const big = grand(e), dmg = big ? Math.max(4, Math.ceil((e.maxHp || 20) * (e.boss ? 0.2 : 0.3))) : e.hp + 60;
    e.broken = 0; e.sway = 0; e.st = 'idle'; e.stun = 0; Q.hurtEnemy(e, dmg, big ? 5 : 2.5, true, null);
    if (!e.dead) e.stun = 0.7; else if (!big) { if (!e.watch) Q.path.gain(Math.ceil(Q.path.worth(e) * 0.5)); if (H.hp < H.max) { H.hp++; sound.sfx('heal'); } }      // a clean end pays better, and steadies him
  };
  // one has gone down: if it was the last of them near, the moment is let run slow
  C.killed = (e) => {
    if (e.type !== 'foe' && e.type !== 'still') return;
    if (!Q.E.some(o => o !== e && engaged(o))) { if (!still) Q.slow = Math.max(Q.slow || 0, 0.6); leaves(e, 16); }
  };

  // ---------------------------------------------------------------- the warning
  C.glint = (e, open) => {
    if (e.ally || Q.seat) return;
    if (far(e) > 15) return;
    const x = e.x + Math.sin(X.cam.yaw) * 0.6, z = e.z + Math.cos(X.cam.yaw) * 0.6, y = e.y + tall(e) * 0.82, col = open ? GOLD : RED;
    slash(x, y, z, 0, 1.5, 0.15, col, 0.3); slash(x, y, z, 1.5708, 1.0, 0.13, col, 0.3); sound.sfx(open ? 'glint' : 'warn');
    if (!told.glint && far(e) < 8) { told.glint = true; toast('Gold glint: tap Guard. Red glint: get clear.'); }
  };

  // ---------------------------------------------------------------- turns
  const count = () => { let n = 0; for (const o of Q.E) if (engaged(o)) n++; return n; };
  C.may = (e) => {
    if (e.ally || grand(e) || Q.seat) return true; if (gap > 0) return false;
    let n = 0, busy = 0; for (const o of Q.E) if (engaged(o)) { n++; if (o !== e && (o.st === 'wind' || o.st === 'strike')) busy++; }
    return busy < (n >= 4 ? 2 : 1) && !(n > 1 && (since < (n >= 4 ? 0.6 : 1.45) || (last === e && since < 2.6)));      // one at a time (two in a crowd), a breath between, and not the same one twice running
  };
  C.took = (e) => { if (e.ally || Q.seat) return; gap = 0.5; since = 0; last = e; };
  C.crowd = (e) => !e.ally && !Q.seat && !grand(e) && count() > 1;
  // where one that is waiting should stand: round him, and apart from its fellows
  C.ring = (e, reach) => {
    let a = Math.atan2(e.x - H.x, e.z - H.z), push = 0;
    for (const o of Q.E) if (o !== e && engaged(o)) { const da = wrap(a - Math.atan2(o.x - H.x, o.z - H.z)); if (Math.abs(da) < 1.8) push += (da >= 0 ? 1 : -1) * (1.8 - Math.abs(da)); }
    e.way2 ||= Math.random() < 0.5 ? 1 : -1; if (Math.random() < 0.004) e.way2 = -e.way2;
    a += clamp(push * 0.6, -0.9, 0.9) + e.way2 * 0.3; const r = reach + 1.3; return [H.x + Math.sin(a) * r, H.z + Math.cos(a) * r];
  };

  C.step = (dt) => {
    gap -= dt; since += dt;
    for (const e of Q.E) { if (e.block > 0) e.block -= dt; if (e.broken > 0) { e.broken -= dt; if (e.broken <= 0) e.sway = 0.35; } else if (e.sway > 0 && (e.swayT -= dt) <= 0) e.sway = Math.max(0, e.sway - dt * 0.2); }
    if (weight > 0.5 && !still && !Q.room && (leafT -= dt) <= 0) {      // leaves come down round a fight, in the colour of the season
      leafT = 0.2 + Math.random() * 0.14; const a = Math.random() * 6.283, r = 1.5 + Math.random() * 6;
      Q.fxAdd('leaf', { x: H.x + Math.sin(a) * r, y: H.y + 2.6 + Math.random() * 1.8, z: H.z + Math.cos(a) * r, floor: H.y + 0.06, seed: Math.random() * 6.283, life: 4, col: LEAF[S.season] || LEAF.Autumn });
    }
  };

  // ---------------------------------------------------------------- the frame: nearer in a fight, leaning to where the foes are; in close for a finishing stroke
  C.view = (dt) => {
    let n = 0, x = 0, z = 0; if (!Q.room && H.st !== 'dead') for (const e of Q.E) if (engaged(e)) { n++; x += e.x; z += e.z; }
    weight += ((n ? 1 : 0) - weight) * Math.min(1, dt * (n ? 3 : 1.1));
    const k = Math.min(1, dt * 3); ox += ((n ? clamp((x / n - H.x) * 0.38, -2, 2) : 0) - ox) * k; oz += ((n ? clamp((z / n - H.z) * 0.38, -2, 2) : 0) - oz) * k;
    if (cine > 0) { cine = Math.max(0, cine - dt); if (!cine) document.body.classList.remove('finishing'); }
    return { w: weight, fin: still ? 0 : clamp(Math.min(cine * 3, (1.15 - cine) * 5 + 0.25), 0, 1) * (cine > 0 ? 1 : 0), ox, oz };
  };

  // ---------------------------------------------------------------- the small bars over their heads
  C.hud = () => {
    let i = 0;
    if (Q.mode === 'adv' && !U.paused && !U.dlg && !(Q.cut > 0) && !Q.room) for (const e of Q.E) {
      if (!warrior(e) || e.hid > 0 || far(e) > 16) continue; const max = e.maxHp || e.max || e.hp;
      if (!(e.broken > 0 || e.sway > 0.02 || e.hp < max)) continue;
      const p = X.project([e.x, e.y + tall(e) + 0.25, e.z]); if (!p) continue;
      let b = pool[i]; if (!b) { const el = document.createElement('div'); el.className = 'foeb'; el.innerHTML = '<span class="hp"><i></i></span><span class="bal"><i></i></span><em>Finish</em>'; box.appendChild(el); b = pool[i] = { el, hp: el.children[0].firstChild, bal: el.children[1].firstChild, at: '' }; }
      i++; const at = `${Math.round(p[0])}px,${Math.round(p[1])}px`, state = `${e.hp}|${max}|${Math.round((e.sway || 0) * 30)}|${e.broken > 0 ? 1 : 0}`;
      if (at !== b.at) { b.at = at; b.el.style.transform = `translate(${at}) translate(-50%,-100%)`; }
      if (state !== b.state) { b.state = state; b.hp.style.width = `${clamp(e.hp / max, 0, 1) * 100}%`; b.bal.style.width = `${clamp(e.sway || 0, 0, 1) * 100}%`; b.el.classList.toggle('broken', e.broken > 0); }
      if (b.off) { b.off = false; b.el.style.display = ''; }
    }
    for (; i < pool.length; i++) if (!pool[i].off) { pool[i].off = true; pool[i].el.style.display = 'none'; }
  };
  return C;
}
