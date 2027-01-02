// The street: people as bodies among other bodies, and what follows when somebody is struck.
//   room         nobody walks through anybody. People keep an arm's length, step round one another, and give way to the wayfarer
//   bumps        run into someone and they stagger and say so; at a full run they go down
//   blows        a blow with an arm puts a grown person on the ground. Wounds heal slowly; enough of them kill. Children are never hurt: they run
//   the watch    whoever sees it sends for the watch, who come and find you: pay, serve your time, or resist and make it worse
//   memory       those you have hurt, and their kin, remember it, and will not talk to you until you make amends
//   raiders      when a valley next door is at war with this one, some of its men come down the road
// What people say to each other (js/civic.js) is shown above their heads here too. (docs/adr/0015)
import { createPlayer } from './anim.js';
import { buildPerson } from './people.js';
import { N, WATER_Y } from './geo.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (a) => a[(Math.random() * a.length) | 0];
const BUMP = ['Mind your feet!', 'Oh! Watch it.', 'Eyes up, wayfarer.', 'Steady on!', 'Hey! I am standing here.'], DOWN = ['Ow! What is wrong with you?', 'My back!', 'You great ox!'], PASS = ['Pardon.', 'After you.', 'Sorry.'];
const STRUCK = ['Stop! Please!', 'Help! Somebody!', 'What have I done to you?', 'Aah!'], CHILD = ['Leave me alone!', 'Mother!', 'I am telling!'], SEEN = ['Fetch the watch!', 'I saw that!', 'Someone stop them!', 'Shame on you!'], COLD = ['Keep your distance.', 'You. No. Go away.', 'I have nothing to say to you.', 'I remember what you did.'];
const TERM = { burned: 5, fired: 1, struck: 1, stole: 1, killed: 4, resisted: 2 }, FINE = { burned: 160, fired: 25, struck: 15, stole: 30, killed: 90, resisted: 35 };

export function createStreet(Q) {
  const { X, H, U, sound } = Q, { S, R, toast } = X, T = { officers: [], raiders: [] }, gone = [];
  const fresh = () => ({ want: 0, list: [], calm: 0, sore: {}, kills: 0, served: 0, told: 0 }); let L = fresh();
  Object.defineProperty(T, 'law', { get: () => L });
  const civic = () => X.civic, age = (v) => X.ageOf(v), child = (v) => age(v) < 16, indoors = T.indoors = (v) => v.out || v.inn || (S.nightF > 0.85 && !v.path && v.wait > 0 && v.now === 1 && !v.fall && !v.flee), toH = (p) => Math.hypot(p.x - H.x, p.z - H.z);
  const free = (x, z) => X.walkable(Math.floor(x), Math.floor(z)), shift = (v, dx, dz) => { if (free(v.x + dx, v.z + dz) || !free(v.x, v.z)) { v.x += dx; v.z += dz; } else if (free(v.x + dx, v.z)) v.x += dx; else if (free(v.x, v.z + dz)) v.z += dz; };
  const bark = T.bark = (v, line, t = 2.4) => { if (!v.bark || v.bark.t < 0.4) v.bark = { line, t }; };
  const feel = (v, k, n, why) => civic()?.feel(v, k, n, why), sore = (v) => L.sore[v.id] || 0, hurtBy = (v, n) => { L.sore[v.id] = +clamp(sore(v) + n, 0, 3).toFixed(2); };

  // ---------------------------------------------------------------- room. Everyone is put in a square of the ground; only those in the squares round about are looked at
  const cells = new Map(), key = (x, z) => (Math.floor(x / 1.3) + 512) * 2048 + Math.floor(z / 1.3) + 512;
  function crowd(dt) {
    cells.clear(); const all = S.villagers.filter(v => !indoors(v) && !v.fall?.dead); for (const v of all) { const k = key(v.x, v.z), c = cells.get(k); if (c) c.push(v); else cells.set(k, [v]); }
    const e = Math.min(1, dt * 9); if (dt < 0.13) Q.steer.settle(dt);
    for (const a of all) {
      a.passT = Math.max(0, (a.passT || 0) - dt); a.metT = Math.max(0, (a.metT || 0) - dt);
      if (Q.mode === 'adv' && H.st !== 'dead' && Q.loaded && !Q.room) meet(a, dt);
    }
    if (Q.mode === 'adv') { const E = Q.E; for (let i = 0; i < E.length; i++) { const a = E[i]; if (a.dead || a.fly) continue; for (let j = i + 1; j < E.length; j++) { const b = E[j]; if (b.dead || b.fly) continue; const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz), m = ((a.rad || 0.4) + (b.rad || 0.4)) * 0.85; if (d < m && d > 1e-3) { const p = (m - d) * e * 0.5, nx = dx / d * p, nz = dz / d * p; if (Q.canStand(a.x + nx, a.z + nz, 0.2)) { a.x += nx; a.z += nz; } if (Q.canStand(b.x - nx, b.z - nz, 0.2)) { b.x -= nx; b.z -= nz; } } } } }
  }
  // walked into, not run down: they stop, turn round, and have something to say about it that is their own
  function brush(v) {
    const M = civic()?.mood(v) || {}, n = v.name, kid = child(v), old = age(v) > 60, k = sore(v) > 0.5 ? 'cold' : M.grief > 0.45 ? 'grief' : M.anger > 0.45 ? 'anger' : M.fear > 0.45 ? 'fear' : M.love > 0.55 ? 'love' : M.joy > 0.45 ? 'joy' : 'plain';
    const LINE = { cold: ['You again. You have hurt people here. Say what you want, and go.'], grief: ['Oh. No, it is my fault. I was not looking. I have not been looking at much, lately.', 'It does not matter. Not much does, today.'], anger: ['Do you own this path? No? Then share it!', 'That is the last thing I needed today. The very last.'], fear: ['Ah! I thought you were one of them. Do not come up on people like that!', 'Please, do not creep about. Not with what is out there.'], love: ['Oh, it is you! You may walk into me any time.', 'There you are! I was only just thinking about you.'], joy: ['Ha! A dance, then? No? Another time.', 'Good day to be bumped into, as days go!'], plain: ['Oh! I beg your pardon. Or you beg mine. One of us.', 'Eyes up, wayfarer. There is a person in here.', 'Well. Now that we have met.'] };
    const KID = ['Oof! You are hard. Is that armour?', 'Tag! Now you are it.', 'You walked into me! I am telling everybody.'], OLD = ['At my age, a push like that is a journey.', 'Gently! There is a great deal of me held together by habit.'], about = v.why === 'is hungry' ? 'I was on my way to find something to eat.' : v.why === 'is tired' ? 'I am asleep on my feet as it is.' : v.why === 'wants company' ? 'Truly, I was hoping somebody would.' : null;
    v.yaw = Math.atan2(-(v.x - H.x), -(v.z - H.z)); H.yaw = Math.atan2(v.x - H.x, v.z - H.z); v.hold = 1e9; v.chat = null; H.vx = H.vz = 0; sound.sfx('step'); const free = () => { v.hold = 0.8; }, first = pick(kid ? KID : old && k === 'plain' ? OLD : LINE[k]), lines = [[n, first], ...(!kid && about && (k === 'plain' || k === 'joy') ? [[n, about]] : [])];
    const say1 = (t) => U.say([[n, t]], free);
    U.say(lines, null, [
      { label: 'Forgive me', pri: true, act: () => { feel(v, 'anger', -0.2, ''); feel(v, 'love', 0.05, 'the wayfarer was civil to them'); hurtBy(v, -0.15); say1(kid ? 'It is all right. Can I see your stick?' : pick(k === 'cold' ? ['Hm. That is a start.', 'Words. Well. It is something.'] : k === 'grief' ? ['Thank you. That is kindly said.'] : ['No harm done. Go well.', 'Forgiven, before you had finished saying it.'])); } },
      { label: 'Talk a while', act: () => { free(); Q.story.talk(v); } },
      { label: 'Out of my way', act: () => { feel(v, 'anger', 0.25, 'the wayfarer was rude to them'); hurtBy(v, 0.10); say1(kid ? 'You are not very nice.' : pick(['The road is wide enough for manners.', 'Is that how they raised you?', 'I will remember that.'])); } }]);
  }
  function meet(v, dt) {                                                   // the wayfarer and one other person
    const dx = v.x - H.x, dz = v.z - H.z, d = Math.hypot(dx, dz) || 1e-3, sp = Math.hypot(H.vx, H.vz), m = child(v) ? 0.6 : 0.74; if (d > 2) return; if (H.ride) { if (d < 1.35 && !v.fall) shift(v, dx / d * dt * 2.4, dz / d * dt * 2.4); return; }      // people step back from a horse
    if (sp > 1.5 && d < 1.7 && !v.fall && !(v.hold > 0) && !v.chat) { const f = (H.vx * dx + H.vz * dz) / (sp * d); if (f > 0.6) { const side = H.vx * dz - H.vz * dx > 0 ? 1 : -1, s = dt * 1.6; shift(v, -H.vz / sp * s * side, H.vx / sp * s * side); } }      // they see you coming, and make way
    if (d >= m || v.fall) return;
    const p = m - d, nx = dx / d, nz = dz / d; shift(v, nx * p * 0.5, nz * p * 0.5); if (H.st !== 'dead') Q.moveBody(H, -nx * p * 0.6, -nz * p * 0.6);
    if (sp > 0.8 && sp < 6.2 && H.st === 'free' && !(v.metT > 0) && !(T.bumpT > Q.t) && !U.dlg && !v.fall && !v.flee && (H.vx * dx + H.vz * dz) / (sp * d) > 0.55 && !Q.E.some(q => !q.dead && Math.hypot(q.x - H.x, q.z - H.z) < 9) && !Q.ginger.goal()) { v.metT = 60; T.bumpT = Q.t + 14; return brush(v); }
    if (sp < 3.6 || v.stag > 0 || v.passT > 0 || U.dlg || (H.vx * dx + H.vz * dz) / (sp * d) < 0.45) return; v.passT = 3; sound.sfx('hit'); v.path = null; v.goal = null; v.wait = 1.4; v.yaw = Math.atan2(-dx, -dz);
    v.kx = nx * sp * 0.5; v.kz = nz * sp * 0.5; if (child(v)) { v.stag = 0.4; return bark(v, pick(['Hey!', 'Whoa!', 'Again! Do it again!'])); }
    if (sp > 7.4 || H.st === 'roll') { v.fall = { t: 0, dur: 1.9 }; bark(v, pick(DOWN)); feel(v, 'anger', 0.3, 'the wayfarer knocked them flat'); hurtBy(v, 0.12); Q.shake = Math.max(Q.shake, 0.08); H.wind = 0; }
    else { v.stag = 0.55; bark(v, pick(BUMP)); feel(v, 'anger', 0.08); }
  }
  // ---------------------------------------------------------------- one who is down, staggering or running away does nothing else. Returns true while that lasts
  T.holds = (v, dt) => {
    if (v.bark && (v.bark.t -= dt) <= 0) v.bark = null; if (v.kx || v.kz) { shift(v, v.kx * dt, v.kz * dt); const k = Math.max(0, 1 - dt * 6); v.kx *= k; v.kz *= k; if (Math.abs(v.kx) + Math.abs(v.kz) < 0.05) v.kx = v.kz = 0; }
    if (v.wounds > 0 && !v.fall) v.wounds = Math.max(0, v.wounds - dt / 45);
    if (v.fall) { const f = v.fall; f.t += dt; if (f.dead) { if (f.t > 7 && !gone.includes(v)) gone.push(v); return true; } if (f.t > f.dur) { v.fall = null; if (f.blow) run(v, 7); else v.wait = 0.8; } return true; }
    if (v.stag > 0) { v.stag -= dt; return true; } if (v.slapT > 0) return true;
    if (v.flee) { const f = v.flee; if ((f.t -= dt) <= 0) { v.flee = null; v.path = v.goal = null; v.wait = 0.6; return true; } const a0 = Math.atan2(v.x - f.x, v.z - f.z), sp = child(v) ? 3.9 : age(v) > 62 ? 2.2 : 3.5; for (const o of [0, 0.5, -0.5, 1.1, -1.1, 1.7, -1.7]) { const a = a0 + (f.lean || 0) + o, x = v.x + Math.sin(a) * 0.7, z = v.z + Math.cos(a) * 0.7; if (free(x, z)) { v.x += Math.sin(a) * sp * dt; v.z += Math.cos(a) * sp * dt; v.yaw = a; v.bob += Math.min(dt, 0.05) * 15; if (o) f.lean = clamp((f.lean || 0) + o * dt, -1.2, 1.2); break; } } return true; }
    return false;
  };
  T.away = (v, t, from) => run(v, t, from || { x: v.x * 2 - X.road.x, z: v.z * 2 - X.road.z });
  // the watch answers the alarm: they go for whatever is nearest
  T.help = (x, z) => { const foes = Q.E.filter(e => !e.dead && !e.duel && !e.watch && Math.hypot(e.x - x, e.z - z) < 40).slice(0, 4); let n = 0; for (const e of foes) Q.after(2.2 + n * 0.7, () => { if (e.dead) return; Q.fxAdd('puff', { x: e.x, y: e.y + 1, z: e.z, vx: 0, vy: 0.5, vz: 0, life: 0.4, s: 0.4, col: [1.4, 1.3, 0.9] }); sound.sfx('clank'); Q.harm(e, e.boss ? 3 : 6, 3, { x: e.x + 1, z: e.z }); if (!e.dead) e.stun = Math.max(e.stun || 0, 1.6); }, n++); return n; };
  const run = (v, t, from = H) => { v.flee = { t, x: from.x, z: from.z }; v.path = v.goal = null; v.wait = 0; };
  T.pose = (v) => (v.fall ? { act: 'down', u: v.fall.dead ? Math.min(1, v.fall.t / 1.1) : v.fall.t < 1 ? v.fall.t / 1.0 : v.fall.t > v.fall.dur - 0.7 ? Math.max(0, (v.fall.dur - v.fall.t) / 0.7) : 1 } : v.slapT > 0 ? Q.court.pose(v, Q.dt || 0.016) : v.stag > 0 ? { act: 'hurt' } : null);

  // ---------------------------------------------------------------- blows
  T.sweep = (inArc, dmg) => { let any = false; for (const v of S.villagers.slice()) if (!indoors(v) && !v.fall?.dead && inArc(v.x, v.z, 0.32)) any = T.strike(v, dmg) || any; for (const o of T.officers) if (inArc(o.x, o.z, 0.35)) { resist(); return true; } return any; };
  T.strike = (v, dmg = 1) => {
    const dx = v.x - H.x, dz = v.z - H.z, d = Math.hypot(dx, dz) || 1; if (v.fall?.dead) return false; v.chat = null;
    if (child(v)) { if (!v.flee) { run(v, 8); bark(v, pick(CHILD), 3); hurtBy(v, 0.6); crime('struck', v, `raising a hand to ${v.name}, a child`); } return false; }      // the blow never lands
    v.wounds = (v.wounds || 0) + (dmg >= 3 ? 1.5 : 1) + (age(v) > 62 ? 0.5 : 0); v.kx = dx / d * 4.2; v.kz = dz / d * 4.2; v.yaw = Math.atan2(-dx, -dz); v.path = v.goal = null; v.wait = 0; v.flee = null; v.stag = 0; sound.sfx('hit'); Q.burst(v.x, X.groundY(v.x, v.z) + 1, v.z, 5, [1.3, 1.1, 0.8], 2.6);
    const dead = v.wounds >= 5 || (v.wounds >= 3 && Math.random() < 0.22 * (v.wounds - 2)); hurtBy(v, 0.8); feel(v, 'fear', 0.7, 'the wayfarer attacked them'); feel(v, 'anger', 0.4);
    v.fall = { t: v.fall ? Math.min(v.fall.t, 0.7) : 0, dur: 2.2 + v.wounds * 0.8, blow: true, dead }; if (dead) { v.fall.t = 0; v.bark = null; sound.sfx('fall'); civic()?.tell(`The wayfarer killed ${v.name}`, 'fear', [v.id], 1.8); Q.legends?.deed('murder', { who: [v.name] }); for (const o of S.villagers) if (o !== v) { const t = civic()?.tie(o, v) || 0; if (t > 0.25) { hurtBy(o, t * 2); feel(o, 'anger', 0.7, `the wayfarer killed ${v.name}`); } } L.kills++; } else bark(v, pick(STRUCK), 2.8);
    crime(dead ? 'killed' : 'struck', v, dead ? `the death of ${v.name}` : `striking ${v.name}`); return true;
  };
  T.crime = (...a) => crime(...a); T.run = (...a) => run(...a);
  function crime(kind, v, what) {
    let seen = kind !== 'killed'; for (const o of S.villagers) if (o !== v && !o.fall && !indoors(o) && Math.hypot(o.x - v.x, o.z - v.z) < 13) { seen = true; if (o.flee) continue; if (child(o) || Math.random() < 0.7) run(o, 5 + Math.random() * 3); if (Math.random() < 0.6) bark(o, pick(SEEN), 2.6); feel(o, 'fear', 0.35, 'what the wayfarer did'); hurtBy(o, kind === 'killed' ? 0.7 : 0.15); }
    const last = L.list[L.list.length - 1]; if (last && last.v === v.id && kind === 'killed') { last.k = 'killed'; last.w = what; } else if (!(last && last.v === v.id && last.k === kind)) L.list.push({ k: kind, v: v.id, w: what, n: 1 }); else last.n = Math.min(9, last.n + 1);
    const was = L.want; L.want = clamp(kind === 'killed' ? Math.max(3, L.want + 1) : Math.max(1, Math.min(L.want + 0.34, 2.9)), 0, 5); L.calm = 0; if (!T.officers.length) T.due = Math.min(T.due ?? 99, seen ? 5 : 26); if (Math.floor(L.want) > Math.floor(was) || !was) toast(seen ? `You are wanted for ${what}. The watch has been sent for.` : 'Nobody saw. They will still be missed.'); chip();
  }
  const fine = T.fine = () => L.list.reduce((a, c) => a + FINE[c.k] * (c.k === 'struck' ? 1 + (c.n - 1) * 0.5 : 1), 0) | 0, term = T.term = () => Math.min(12, L.list.reduce((a, c) => a + TERM[c.k], 0));
  const clear = () => { L.want = 0; L.list = []; T.due = undefined; T.officers = []; T.resisting = false; chip(); };

  // ---------------------------------------------------------------- the watch
  let blue = null; const uniform = T.uniform = () => blue || (blue = X.cast.dress(R.mesh(buildPerson({ robe: [0.13, 0.20, 0.38], trim: [0.85, 0.85, 0.80], sash: [0.65, 0.12, 0.12], legs: [0.10, 0.12, 0.2], weapon: 'yari' })), 'isamu', { hold: { weapon: 'yari' }, dye: -2.0, style: { idle: 'guard' } }));
  const near = (x, z, a, b) => { for (let i = 0; i < 40; i++) { const t = Math.random() * 6.28, r = a + Math.random() * (b - a), px = x + Math.sin(t) * r, pz = z + Math.cos(t) * r; if (Q.canStand(px, pz, 0.4)) return { x: px, z: pz }; } return null; };
  function send() { const n = L.want >= 4 ? 3 : 2, from = near(H.x, H.z, 13, 18); if (!from) { T.due = 4; return; } T.officers = []; for (let i = 0; i < n; i++) { const p = near(from.x, from.z, 0, 2.5) || from; T.officers.push({ x: p.x, z: p.z, y: Q.floorY(p.x, p.z), yaw: 0, amp: 0, ph: i, obj: R.object(), anim: createPlayer({ idle: 'hero_idle', walk: 'hero_walk', run: 'hero_run' }), far: 0, stuck: 0, side: i % 2 ? 1 : -1 }); } sound.sfx('clank'); toast('The watch is coming.'); T.due = undefined; }
  function stepWatch(dt) {
    if (T.due != null && !U.dlg && (T.due -= dt) <= 0) { if (L.want >= 1 && H.st !== 'dead' && !Q.E.some(e => !e.dead && toH(e) < 10) && !Q.story.tr?.on && !Q.story.tr?.boss) send(); else T.due = 3; }
    if (L.want > 0 && !T.officers.length && !T.resisting) { const home = S.buildings.some(b => b.done && b.kind === 'house' && Math.hypot(b.x - H.x, b.z - H.z) < 24); L.calm += dt * (home ? 0.4 : 1); if (L.calm > 75) { L.calm = 0; L.want = L.want > 2.9 ? 2.5 : 0; if (L.want < 1) { L.want = 0; L.list = []; toast('The watch has stopped looking for you.'); } chip(); } else if (home && T.due == null && L.calm > 14) T.due = 4; }
    for (const o of T.officers) {
      const dx = H.x - o.x, dz = H.z - o.z, d = Math.hypot(dx, dz) || 1, sp = d > 9 ? 6.6 : 5.6; o.far = d > 34 ? o.far + dt : 0; let a = Math.atan2(dx, dz); if (o.way && (o.wayT -= dt) > 0 && o.way[o.wi]) { const w = o.way[o.wi]; a = Math.atan2(w.x - o.x, w.z - o.z); if (Math.hypot(w.x - o.x, w.z - o.z) < 0.5) o.wi++; } else { o.way = null; if (o.stuck > 0) { o.stuck -= dt; a += o.side * 1.25; } }
      for (const q of T.officers) if (q !== o) { const qx = o.x - q.x, qz = o.z - q.z, qd = Math.hypot(qx, qz) || 1e-3; if (qd < 1.1) { const p = (1.1 - qd) * Math.min(1, dt * 6) * 0.5; if (Q.heroStand(o.x + qx / qd * p, o.z + qz / qd * p)) { o.x += qx / qd * p; o.z += qz / qd * p; } } }
      if (d > 1.7) { const mx = Math.sin(a) * sp * dt, mz = Math.cos(a) * sp * dt, bx = o.x, bz = o.z; if (Q.heroStand(o.x + mx, o.z + mz)) { o.x += mx; o.z += mz; } else if (Q.heroStand(o.x + mx, o.z)) o.x += mx; else if (Q.heroStand(o.x, o.z + mz)) o.z += mz; if (Math.hypot(o.x - bx, o.z - bz) < sp * dt * 0.4) { if (!(o.stuck > 0)) { o.stuck = 0.7; o.side = -o.side; if ((o.jams = (o.jams || 0) + 1) > 1 && !o.way) { const p = X.findPath(o.x, o.z, H.x, H.z); o.jams = 0; if (p) { o.way = p.pts; o.wi = 1; o.wayT = 3; } } } } o.amp += (Math.min(1.3, sp / 4) - o.amp) * Math.min(1, dt * 7); o.ph += dt * (6 + sp * 1.9); o.yaw += Q.angDiff(a, o.yaw) * Math.min(1, dt * 9); } else { o.amp *= Math.max(0, 1 - dt * 8); o.yaw += Q.angDiff(a, o.yaw) * Math.min(1, dt * 9); }
      o.y += (Q.floorY(o.x, o.z) - o.y) * Math.min(1, dt * 14);
    }
    if (T.officers.length && T.officers.every(o => o.far > 6)) { T.officers = []; L.calm = 0; toast('You have lost the watch, for now.'); }
    else if (T.officers.some(o => toH(o) < 2.1) && !U.dlg && Q.cut <= 0 && H.st === 'free' && !Q.E.some(e => !e.dead && toH(e) < 7)) confront();
  }
  T.confront = () => confront();
  function confront() {
    const f = fine(), n = term(), form = civic() ? civic().form() : 'headman', list = L.list.slice(-3).map(c => c.w).join(', and '), killed = L.list.some(c => c.k === 'killed'); H.vx = H.vz = 0;
    U.say([['The watch', `Stop there, wayfarer. You are taken for ${list}.`], ['The watch', `By the word of the ${form.toLowerCase()}: ${f} mon${killed ? ', most of it to the family,' : ''} or ${n} day${n > 1 ? 's' : ''} in the lock-up.`]], null, [
      ...(H.mon >= f ? [{ label: `Pay the ${f} mon`, pri: true, act: () => settle(f) }] : []), { label: `Go with them (${n} day${n > 1 ? 's' : ''})`, pri: H.mon < f, act: () => serve(n) },
      ...(!killed && !L.told ? [{ label: 'Say you are sorry', act: () => { L.told = 1; if (L.list.length < 2 && Math.random() < 0.6) { U.say([['The watch', 'Hm. Tell them so yourself, then. Once. We will not be this soft again.']]); clear(); } else U.say([['The watch', 'Sorry does not mend a jaw. Which is it to be?']], () => confront()); } }] : []), { label: 'Resist', act: () => resist() }]);
  }
  function settle(f) { H.mon -= f; const eco = X.soc?.E; for (const c of L.list) { const v = S.villagers.find(o => o.id === c.v), part = Math.round(FINE[c.k] * 0.7); if (v) { if (eco) eco.purse[v.home] = (eco.purse[v.home] || 0) + part; L.sore[v.id] = sore(v) * 0.5; } else S.res.mon += part; } sound.sfx('coin'); clear(); X.persist(); toast('Paid. The watch goes back to its post.'); }
  function resist() {
    if (T.resisting) return; const lv = clamp(Math.floor(L.want), 1, 4); T.resisting = true; T.left = T.officers.length; sound.sfx('clank'); bark(T.officers[0] || {}, 'Take them!');
    for (const o of T.officers) Q.foes.spawn('spear', o.x, o.z, { tier: lv, hue: 0, watch: true, aggro: 60, yaw: o.yaw, quiet: true, mesh: uniform(), amb: 0, dead: () => { if (--T.left <= 0) { T.resisting = false; L.want = clamp(L.want + 1, 0, 5); L.list.push({ k: 'resisted', v: '', w: 'fighting the watch', n: 1 }); T.due = 45; L.calm = 0; toast('The watch is beaten off. They will be back, with more.'); chip(); } } });
    T.officers = []; toast('You draw on the watch.');
  }
  // beaten by the watch, he wakes behind the bars instead of at a shrine
  T.taken = () => { if (!T.resisting) return false; T.resisting = false; L.list.push({ k: 'resisted', v: '', w: 'fighting the watch', n: 1 }); H.hp = Math.max(1, Math.ceil(H.max / 3)); H.st = 'free'; serve(term(), true); return true; };

  // ---------------------------------------------------------------- the lock-up
  function cell() { let b = S.buildings.find(o => o.kind === 'jail' && o.done); if (!b) { b = X.raise?.('jail'); if (b) X.chronicle('A lock-up was built, on the wayfarer\u2019s account'); } b = b || S.buildings.find(o => o.kind === 'store' && o.done) || S.buildings.find(o => o.kind === 'house' && o.done); return b ? { x: b.fit.ent.x, z: b.fit.ent.z, b } : { x: H.x, z: H.z }; }
  function serve(days, beaten) {
    const c = cell(); T.officers = []; T.due = undefined; for (const e of Q.E) if (e.watch) { e.dead = e.gone = true; } Q.cage = { ...c, days }; Q.fadeOut = 1.8; U.fade(1); Q.place(c.x, c.z, c.b ? c.b.fit.yaw : undefined); if (c.b && Q.rooms.has(c.b)) Q.rooms.enter(c.b, { cell: true, quiet: true }); else if (c.b) X.cam.yaw = c.b.fit.yaw; chip(); sound.sfx('clank'); Q.after(0.9, () => inside(beaten ? 'You come round on a straw mat with your head ringing. The bars are shut.' : 'The bar drops across the door behind you.')); }
  function inside(line) {
    const n = Q.cage?.days || 1, bail = Math.round(fine() * 1.4); U.say([['', line], ['', `${n} day${n > 1 ? 's' : ''} to serve. Outside, the village goes on with its work.`]], null, [
      { label: `Sit it out (${n} day${n > 1 ? 's' : ''})`, pri: true, act: () => { U.fade(1); Q.fadeOut = 2.2; X.weather.pass(n); S.day += n; S.min = 420; X.passDays?.(n); L.served += n; H.hp = Math.max(H.hp, Math.ceil(H.max * 0.6)); out(`${n} day${n > 1 ? 's' : ''} later the door is unbarred. "Go on," says the watch. "And keep your hands to yourself."`); } },
      ...(H.mon >= bail ? [{ label: `Send for bail (${bail} mon)`, act: () => { H.mon -= bail; S.res.mon += bail; sound.sfx('coin'); out('The mon is counted twice. The door opens.'); } }] : []),
      { label: 'Try to force the door', act: () => { if (Math.random() < 0.35 + (H.dmg - 1) * 0.07) { sound.sfx('shatter'); release(); L.want = clamp(L.want + 1, 1, 5); L.list.push({ k: 'resisted', v: '', w: 'breaking out of the lock-up', n: 1 }); T.due = 12; chip(); toast('The bar splits. Run.'); } else { sound.sfx('clank'); Q.cage.days = Math.min(14, n + 1); inside('The door holds, and the noise brings the watch. One more day for that.'); } } }]);
  }
  const release = () => { const c = Q.cage; Q.cage = null; Q.rooms.leave(true); if (c) Q.place(c.x, c.z, c.b ? c.b.fit.yaw : undefined); };
  function out(text) { release(); clear(); for (const k of Object.keys(L.sore)) L.sore[k] *= 0.6; X.persist(); Q.after(0.8, () => U.say([['', text]])); }

  // ---------------------------------------------------------------- those who remember
  // someone who has been hurt will not pass the time of day. Returns true when that is how this talk goes
  T.cold = (v, release) => { const s = sore(v); if (s < 0.5) return false; const price = Math.round(12 + s * 22), killed = L.kills && s > 1.2; v.hold = 1e9; U.say([[v.name, pick(COLD)]], release, [...(H.mon >= price ? [{ label: `Make amends (${price} mon)`, pri: true, act: () => { H.mon -= price; const p = X.soc?.E.purse; if (p) p[v.home] = (p[v.home] || 0) + price; L.sore[v.id] = killed ? s * 0.6 : 0; feel(v, 'love', 0.1); sound.sfx('coin'); U.say([[v.name, killed ? 'Mon does not bring anyone back. But I will take it.' : 'Well. That is something. See it does not happen again.']], release); X.persist(); } }] : []), { label: 'Leave them be', act: release }]); return true; };
  T.brief = (v) => (sore(v) > 0.25 ? ` The wayfarer has ${sore(v) > 1.2 ? 'done them or theirs grave harm' : 'hurt or knocked them down'}, and they have not forgotten.` : '') + (L.want >= 1 ? ' The watch is looking for the wayfarer just now.' : L.kills ? ' People know the wayfarer has killed in this village.' : '');

  // ---------------------------------------------------------------- raiders down the road
  T.raid = (foe) => {
    if (Q.mode !== 'adv' || S.speed > 2 || Q.cut > 0 || (!Q.story.done && Q.story.stage() < 1) || Q.story.tr?.on || T.raiders.some(e => !e.dead)) return; const hs = S.buildings.filter(b => b.kind === 'house' && b.done); if (!hs.length) return; const c = { x: hs.reduce((a, b) => a + b.x, 0) / hs.length, z: hs.reduce((a, b) => a + b.z, 0) / hs.length }; if (toH(c) > 60) return;
    const at = near(c.x, c.z, 12, 20); if (!at) return; const n = 2 + Math.min(3, Math.floor(foe.power / 14)), tier = clamp(Q.foes.danger ? Q.foes.danger() - 1 : 1, 1, 3); let left = n; T.raiders = [];
    for (let i = 0; i < n; i++) { const p = near(at.x, at.z, 0, 4) || at; T.raiders.push(Q.foes.spawn(['blade', 'spear', 'glaive', 'archer', 'brute'][i % (tier > 1 ? 5 : 2)], p.x, p.z, { tier, hue: 3, aggro: 30, raider: true, dead: () => { if (--left <= 0) { const Z = civic()?.Z; if (Z) Z.help = (Z.help || 0) + 16; for (const v of S.villagers) { feel(v, 'joy', 0.5, 'the wayfarer drove the raiders off'); L.sore[v.id] = sore(v) * 0.5; } civic()?.tell(`The wayfarer beat ${foe.name}\u2019s men`, 'joy', [], 1.6); Q.legends?.deed('rescue', { foe: foe.name }); H.mon += 25; toast(`${foe.name}\u2019s raiders are beaten. The village gives you 25 mon.`); } } })); }
    for (const v of S.villagers) if (!indoors(v) && Math.hypot(v.x - at.x, v.z - at.z) < 12) run(v, 6, at); sound.sfx('toll'); toast(`Raiders from ${foe.name} are in the village!`); Q.way = { x: at.x, z: at.z, name: 'The raiders' };
  };

  // ---------------------------------------------------------------- the frame
  let scan = 0; T.step = (dt) => {
    if (Q.cage) { H.vx = H.vz = 0; if (!U.dlg && Q.cut <= 0 && !(Q.fadeOut > 0.2) && (Q.cage.t = (Q.cage.t || 0) + dt) > 2.5) { Q.cage.t = 0; inside('The light moves across the floor.'); } return; }
    stepWatch(dt); if ((scan -= dt) < 0) { scan = 0.5; for (const v of S.villagers) if (!v.flee && !v.fall && !indoors(v) && !(v.hold > 0)) { const e = Q.E.find(q => !q.dead && !q.watch && Math.hypot(q.x - v.x, q.z - v.z) < 5); if (e) { run(v, 2.6, e); if (Math.random() < 0.2) bark(v, pick(['It is one of them!', 'Run!', 'Not again!']), 1.8); } } }
  };
  T.tick = (dt) => { crowd(dt); for (const v of gone.splice(0)) if (S.villagers.includes(v)) { X.removeVillager(v, `${v.name} was killed by the wayfarer, aged ${age(v)}`); X.persist(); } bubbles(); };      // in either mode
  T.draw = (dt, opaque) => { for (const o of T.officers) { const j = o.anim.pose(dt, { amp: o.amp, phase: o.ph, act: null, props: 0 }), m = X.trs(o.x, o.y, o.z, o.yaw); o.obj.set(m, null, 0, 4, o.amp, 0, j); opaque.push({ mesh: uniform(), obj: o.obj, count: uniform().count }); } };

  // ---------------------------------------------------------------- words above heads, and the mark of the wanted
  const box = document.createElement('div'); box.id = 'says'; box.setAttribute('aria-hidden', 'true'); document.querySelector('#hud').prepend(box); const says = [0, 1, 2, 3].map(() => { const d = document.createElement('div'); d.hidden = true; d.append(document.createElement('b'), document.createElement('span')); box.append(d); return { d, k: '' }; });
  const mark = document.createElement('div'); mark.id = 'wanted'; mark.className = 'glass'; mark.hidden = true; document.querySelector('#hud').append(mark);
  function chip() { const n = Math.floor(L.want); mark.hidden = n < 1 || Q.mode !== 'adv' || !!Q.cage; if (n >= 1) mark.textContent = `Wanted ${'\u25c6'.repeat(n)}${'\u25c7'.repeat(5 - n)}  ${fine()} mon`; }
  T.chip = chip; const FACE = { joy: 'glad', grief: 'grieving', anger: 'angry', fear: 'afraid', love: 'fond' };
  function bubbles() {
    const cx = Q.mode === 'adv' ? H.x : X.cam.tx, cz = Q.mode === 'adv' ? H.z : X.cam.tz, far = Q.mode === 'adv' ? 15 : 22, quiet = U.dlg || U.paused || U.journalOpen, L0 = quiet ? [] : S.villagers.filter(v => (v.bark || v.chat?.line) && (!Q.room || Q.room.guests.some(g => g.v === v)) && Math.hypot(v.x - cx, v.z - cz) < far).sort((a, b) => (b.bark ? 1 : 0) - (a.bark ? 1 : 0) || Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz)); if (!quiet) for (const o of T.officers) if (o.bark) L0.unshift(o); if (!quiet && !Q.room && Q.mode === 'adv') for (const o of Q.band?.barks() || []) if (toH(o) < 18) L0.unshift(o); let k = 0; const used = [];
    for (const v of L0) { if (k >= says.length) break; const p = X.project([v.x, (Q.room ? Q.room.y : X.groundY(v.x, v.z)) + (v.fall ? 0.9 : child(v) ? 1.5 : 2.05), v.z]); if (!p || p[0] < 30 || p[0] > innerWidth - 30 || p[1] < 110 || p[1] > innerHeight - 180) continue; if (used.some(u => Math.abs(u[0] - p[0]) < 150 && Math.abs(u[1] - p[1]) < 46)) continue; used.push(p);
      const s = says[k++], line = v.bark ? v.bark.line : v.chat.line, tp = v.id === undefined ? null : civic()?.top(v), who = tp ? `${v.name}, ${FACE[tp[0]]}` : v.name, key2 = who + line; if (s.k !== key2) { s.k = key2; s.d.firstChild.textContent = who; s.d.lastChild.textContent = line; } s.d.hidden = false; s.d.style.transform = `translate3d(${Math.round(clamp(p[0], 96, innerWidth - 96))}px,${Math.round(p[1])}px,0) translate(-50%,-100%)`; }
    for (; k < says.length; k++) if (!says[k].d.hidden) { says[k].d.hidden = true; says[k].k = ''; }
  }
  T.save = () => { const s = {}; for (const v of S.villagers) if (sore(v) > 0.1) s[v.id] = sore(v); return { v: 1, want: +L.want.toFixed(2), list: L.list, kills: L.kills, served: L.served, told: L.told, sore: s, cage: Q.cage ? Q.cage.days : 0 }; };
  T.load = (o) => { L = fresh(); if (o && o.v === 1) { L.want = clamp(+o.want || 0, 0, 5); L.list = Array.isArray(o.list) ? o.list.filter(c => c && TERM[c.k]).slice(-12) : []; L.kills = o.kills | 0; L.served = o.served | 0; L.told = o.told | 0; L.sore = o.sore && typeof o.sore === 'object' ? { ...o.sore } : {}; if (o.cage) Q.after(1.2, () => serve(Math.min(14, o.cage | 0))); } chip(); };
  return T;
}
