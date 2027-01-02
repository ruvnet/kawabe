// The tale of Kawabe: the Year Bell fell silent, and the seasons lost their places. They come unannounced and leave half done, and storms come with no season behind them.
// Four shrines keep the seasons' voices. Wake them, cross the river, and give the bell back its sound.
import { N, WATER_Y, M, heightAt, riverX, POND, POND2, HILLS, POOL_Z, LAND, rng } from './geo.js';
import * as P from './props.js';
import { FIG } from './people.js';
import { createPlayer } from './anim.js';
import { buildPerson } from './people.js';
import { createUnsaid } from './unsaid.js';

const KEYS = ['spring', 'summer', 'autumn', 'winter'], NAME = ['Spring', 'Summer', 'Autumn', 'Winter'];
const CHAPTER = ['First Wind', 'Long Light', 'Falling Gold', 'Deep Snow'];
// Every valley's stone lantern has its keeper. Kawabe's is Old Toki; a valley beyond the pass names its own on its card.
const KEEPER = (LAND && LAND.keeper && LAND.keeper.name) || 'Old Toki';
const ROBES = [{ robe: [0.30, 0.36, 0.52], trim: [0.90, 0.86, 0.74], sash: [0.90, 0.86, 0.74], legs: [0.20, 0.24, 0.36] }, { robe: [0.44, 0.52, 0.36], trim: [0.86, 0.72, 0.38], sash: [0.86, 0.72, 0.38], legs: [0.28, 0.34, 0.24] },
  { robe: [0.52, 0.34, 0.46], trim: [0.92, 0.86, 0.80], sash: [0.92, 0.86, 0.80], legs: [0.34, 0.22, 0.30] }, { robe: [0.80, 0.64, 0.36], trim: [0.36, 0.26, 0.20], sash: [0.36, 0.26, 0.20], legs: [0.50, 0.38, 0.22] },
  { robe: [0.56, 0.60, 0.64], trim: [0.74, 0.20, 0.15], sash: [0.74, 0.20, 0.15], legs: [0.36, 0.40, 0.44] }];
const CAP = 32;                                                         // sixteen blossoms: more than that and the wayfarer has all the health there is
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const SAY_FAR = ['We came over the pass with what we could carry. It is good ground.', 'They say the valley over the pass lost a whole year once. Imagine that.', 'A stranger with a staff! Then the far road is open again.'];
const VOICE = [
  ['Spring', 'Oh. There is my place. I had forgotten which door was mine.'], ['Summer', 'Light, and it moves! Let the rice have its long days.'],
  ['Autumn', 'At last I may turn gold, and fall, and rest.'], ['Winter', 'Quiet is mine to give. The Hush only stole it. Take the river: I have made you a road.']];
const GIFT = [
  ['Inside the shrine lies an ember lantern, still warm.', 'Ember lantern: its flare snuffs wisps, kindles cold lanterns and burns hush-thorn. It lights your way after dark.'],
  ['A small bronze bell hangs from the eave. It comes away in your hand.', 'Waking bell: one clear note stuns the still, cracks hush-glass and wakes sleeping stones.'],
  ['Three bright rings slide down your staff and settle below its crown.', "Autumn's rings: the staff strikes twice as hard."],
  ['Frost creeps across the pond, then the stream, then the whole river.', 'The river is ice. The pool where the Year Bell fell can be walked.']];
const SAY = [   // what villagers say, by how many voices are awake (the last row is after the bell)
  ['Spring, is it? Or spring again? I have stopped counting them.', 'The rice never knows when to head. We eat what the river gives.', 'Storms come out of nothing now. Get under a roof when you hear one.'],
  ['The wind has a voice in it again. Do you hear?', 'Blossom on the hill, and at its proper time. I nearly cried.', 'Something has steadied. Was that you?'],
  ['Warm days that stay warm. That is real summer, that is.', 'Long evenings again. We sat out till the frogs started.', 'It is a wet walk over the river. Someone should build a bridge.'],
  ['The rice has headed! First harvest since I do not know when.', 'Leaves on the path. I will sweep them tomorrow. Tomorrow! Listen to me.', 'Smell that? Woodsmoke. The stores are filling.'],
  ['Cold enough to crack a jar. I am glad of it, strange to say.', 'The river has stood up hard. You could walk to the old bell.', 'Bank the fire and wait for the bell. Spring will not come without it.'],
  ['Another year gone. Is that not grand?', 'The bell woke me at dawn. Best sound there is.', 'My girl is taller than the fence now.']];

export function createStory(Q) {
  const { X, H, U, sound } = Q, { R, S, toast } = X;
  const T = { step: 'intro', awake: [0, 0, 0, 0], knots: [], pearls: [], f: {}, shop: {}, respawn: 0, errand: null };     // everything that is saved
  let tr = {};                                                          // the trial in progress; never saved
  let flash = 0, flashTo = 0, checkT = 0;
  const stage = () => T.awake[0] + T.awake[1] + T.awake[2] + T.awake[3];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), toH = (p) => Math.hypot(p.x - H.x, p.z - H.z);
  const say = (lines, then, opts) => U.say(lines, then, opts);
  const unsaid = LAND ? null : createUnsaid(Q, KEEPER);      // the thread under the tale (js/unsaid.js)

  // ---------------------------------------------------------------- where things stand
  const clear = (x, z, r) => { for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) if (!X.free(i, j)) return false; return true; };
  const spot = (x, z, r = 0.6, max = 22) => {
    for (let d = 0; d <= max; d += 1) for (let a = 0; a < 6.28; a += d ? 0.9 / d : 7) { const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (clear(px, pz, r)) return { x: Math.floor(px) + 0.5, z: Math.floor(pz) + 0.5 }; }
    return { x, z };
  };
  const pool = { x: riverX(POOL_Z), z: POOL_Z }, keeperAt = spot(X.road.x + 2.6, X.road.z - 1.8);
  const SITE = [spot(HILLS[1][0], HILLS[1][1], 4), spot(POND.x + 6.5, POND.z + 9.5, 4), spot(HILLS[0][0], HILLS[0][1], 4), spot(POND2.x - 1, POND2.z - 10.5, 4)];
  const FROM = [keeperAt, SITE[0], { x: riverX(52), z: 52 }, SITE[2]];
  SITE.forEach((s, i) => { s.yaw = Math.atan2(FROM[i].x - s.x, FROM[i].z - s.z); s.front = { x: s.x + Math.sin(s.yaw) * 5, z: s.z + Math.cos(s.yaw) * 5 }; s.y = Math.max(heightAt(s.x, s.z), heightAt(s.x + 1.4, s.z), heightAt(s.x - 1.4, s.z), heightAt(s.x, s.z + 1.4), heightAt(s.x, s.z - 1.4)); });
  const local = (s, lx, lz) => ({ x: s.x + lx * Math.cos(s.yaw) + lz * Math.sin(s.yaw), z: s.z - lx * Math.sin(s.yaw) + lz * Math.cos(s.yaw) });
  const ringAt = (c, r, a) => ({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r });
  // a bridge site between the two streams, so both banks it joins lead somewhere
  let span = null;
  const sz = LAND && LAND.geo.cross != null ? [LAND.geo.cross - 8, LAND.geo.cross + 8] : [44, 66];
  for (let z = sz[0]; z <= sz[1]; z += 1) {
    const f = X.fitSite('bridge', riverX(z), z, 0); if (!f.ok || (span && f.L >= span.L)) continue;
    const [w, e] = f.landings[0].x < f.landings[1].x ? f.landings : [f.landings[1], f.landings[0]];
    if (X.findPath(e.x, e.z, keeperAt.x, keeperAt.z) && X.findPath(w.x, w.z, SITE[2].front.x, SITE[2].front.z)) span = f;      // both ends must lead somewhere
  }
  const signAt = span ? spot(Math.max(span.landings[0].x, span.landings[1].x) + 1.6, span.z + 2.2) : spot(riverX(54) + 9, 54);
  const houseAt = spot(pool.x + 12.5, pool.z, 2.6);

  // ---------------------------------------------------------------- meshes and props
  const mk = (f) => R.mesh(f());
  const mShrine = KEYS.map(k => R.mesh(P.buildShrine(P.ACCENT[k]))), mGlow = KEYS.map(k => R.mesh(P.buildShrineGlow(P.ACCENT[k])));
  const farLook = () => { const k = ROBES[((LAND.keeper && LAND.keeper.hue) | 0) % ROBES.length]; return { ...k, vest: k.trim, pin: k.trim }; };
  const mKeeper = X.cast.dress(mk(() => P.buildKeeper(LAND ? farLook() : {})), 'keeper', { dye: LAND ? 0.9 : 0 }), mToro = mk(P.buildToro), mBrazier = mk(P.buildBrazier), mFlame = mk(P.buildFlame), mCandle = mk(() => P.buildFlame(true)), mThorn = mk(P.buildThorn), mGlass = R.mesh(P.buildGlass(11, 2.3)), mChime = [0, 1, 2, 3].map(n => R.mesh(P.buildChime(n))), mChimeGlow = mk(P.buildChimeGlow);
  const mKnot = mk(P.buildKnot), mKnotGlow = mk(P.buildKnotGlow), mKnotFar = mk(P.buildKnotFar), mSign = mk(P.buildSign), mHouse = mk(P.buildBellHouse), mBell = R.mesh(P.buildBell(false)), mBellGold = R.mesh(P.buildBell(true)), cracks = P.buildBellCracks(), mCracks = R.mesh(cracks);
  const flameOf = (t, y, s, mf = mFlame) => { t.fobj = t.fobj || R.object(); return (tt, opaque) => { if (!tt.lit) return; const k = s; tt.fobj.set(Q.scaled(M.trs(tt.x, tt.y + y, tt.z, Q.t * 2), k, k * 1.15, k), null); opaque.push({ mesh: mf, obj: tt.fobj, count: mf.count, noShadow: true }); }; };

  const keeper = Q.add({ ...keeperAt, r: 0.42, yaw: 0, use: { label: 'Talk', icon: 'talk', r: 1.5, act: () => keeperTalk() },
    draw: (t, opaque) => {                                               // her head finds the wayfarer first, and her body follows
      const to = Q.angDiff(Math.atan2(H.x - t.x, H.z - t.z), t.yaw), near = Math.hypot(H.x - t.x, H.z - t.z) < 14; t.yaw += to * 0.08;
      if (!t.anim) t.anim = createPlayer();
      const j = t.anim.pose(Q.dt || 0, { act: U.dlg && tr.withKeeper ? 'talk' : null, look: near ? to : null, stoop: 0.12 });
      t.obj.set(Q.scaled(M.trs(t.x, t.y, t.z, t.yaw), FIG, FIG, FIG), null, 0, 4, 0, 0, j); opaque.push({ mesh: mKeeper, obj: t.obj, count: mKeeper.count }); } });
  if (unsaid) { const mSayo = X.cast.dress(R.mesh(buildPerson({ skin: [0.90, 0.72, 0.57], hair: [0.10, 0.08, 0.07], robe: [0.20, 0.34, 0.44], trim: [0.92, 0.84, 0.62], sash: [0.72, 0.24, 0.18], legs: [0.16, 0.24, 0.32] })), 'suzu', { dye: 0.9, style: { idle: 'idle' } }), at = spot(keeperAt.x - 1.8, keeperAt.z + 1.2);
    const sayo = Q.add({ ...at, r: 0.36, yaw: 0, hide: true, use: { label: 'Talk', icon: 'talk', r: 1.4, when: () => unsaid.home, act: () => say([['Sayo', ['She pretends she was not waiting. She had my cup out before I reached the door.', 'Over the pass the drums are as big as they said. I had to come home to hear them properly in my head.', 'I ring with her now. She corrects my grip every single morning.'][(Math.random() * 3) | 0]]]) },
      draw: (t, opaque) => { if (!t.anim) t.anim = createPlayer(); const to = Q.angDiff(Math.atan2(H.x - t.x, H.z - t.z), t.yaw), near = Math.hypot(H.x - t.x, H.z - t.z) < 10; t.yaw += to * 0.08; const j = t.anim.pose(Q.dt || 0, { look: near ? to : null }); t.obj.set(Q.scaled(M.trs(t.x, t.y, t.z, t.yaw), FIG, FIG, FIG), null, 0, 4, 0, 0, j); opaque.push({ mesh: mSayo, obj: t.obj, count: mSayo.count }); } });
    unsaid.show = () => { sayo.hide = !unsaid.home; sayo.r = unsaid.home ? 0.36 : 0; }; }
  const shrines = SITE.map((s, i) => {
    X.block(s.x, s.z, 1.5); X.keepClear(s.x, s.z, 9);
    for (const sx of [-1, 1]) { const p = local(s, sx * 1.15, 3.0); Q.add({ ...p, r: 0.3 }); }
    return Q.add({ x: s.x, z: s.z, y: s.y, yaw: s.yaw, mesh: mShrine[i], r: 1.6, hr: 1.7, i, gobj: R.object(),
      use: { get label() { return T.awake[i] ? 'Rest' : 'Wake'; }, icon: 'bell', r: 2.3, when: () => T.awake[i] || (tr.open && T.step === 's' + i), act: () => (T.awake[i] ? rest(i) : wake(i)) },
      hit: () => { if (!T.awake[i] && tr.open && T.step === 's' + i) { wake(i); return true; } return false; },
      draw: (t, opaque) => { if (!T.awake[i]) return; t.gobj.set(M.trs(t.x, t.y + Math.sin(Q.t * 1.6 + i) * 0.06, t.z, t.yaw), null); opaque.push({ mesh: mGlow[i], obj: t.gobj, count: mGlow[i].count, noShadow: true }); } });
  });
  // hush-knots: three by the road teach the staff; the rest hide coins about the valley
  const knotSpots = [spot(X.road.x - 4, X.road.z - 8, 1), spot(X.road.x + 4, X.road.z - 11, 1), spot(X.road.x - 1, X.road.z - 15, 1)];
  { const Rn = rng(404); let guard = 0; while (knotSpots.length < 17 && guard++ < 600) { const p = { x: 8 + Rn() * (N - 16), z: 8 + Rn() * (N - 16) }; if (heightAt(p.x, p.z) > WATER_Y + 0.5 && clear(p.x, p.z, 1) && !SITE.some(s => dist(s, p) < 13) && dist(p, keeperAt) > 20 && !knotSpots.some(k => dist(k, p) < 12)) knotSpots.push({ x: Math.floor(p.x) + 0.5, z: Math.floor(p.z) + 0.5 }); } }
  // A hush-knot is alive (docs/adr/0043). It breathes and writhes a little; its heart beats, and faster when somebody comes near, when it also clenches and trembles.
  // Struck, it is thrown back on its roots and rocks itself still. Broken, it swells, lets go and slumps into the ground. It still does not swing back.
  const knotLive = (t, opaque) => {
    const dt = Math.min(0.05, Q.dt || 0), d = Math.hypot(H.x - t.x, H.z - t.z), near = Math.max(0, Math.min(1, 1 - (d - 1.7) / 4.5));
    if (d > (t.far ? 21 : 25)) { if (!t.far) { t.far = true; t.mesh = mKnotFar; t.lx = t.lz = t.lvx = t.lvz = 0; t.wake = 0; t.flash = 0; Q.retint(t); } return; }      // far off it is a plain shape of the same outline, and it stands still: nobody can see it breathe from there
    if (t.far) { t.far = false; t.mesh = mKnot; }
    t.wake += (near - t.wake) * Math.min(1, dt * 3); t.flash = Math.max(0, t.flash - dt * 5);
    t.lvx += (-150 * t.lx - 7.5 * t.lvx) * dt; t.lvz += (-150 * t.lz - 7.5 * t.lvz) * dt; t.lx += t.lvx * dt; t.lz += t.lvz * dt;      /* the lean: a weight on a spring, pushed by a blow */
    t.beat += dt * (0.72 + 1.15 * t.wake); const ph = (t.beat % 1) * 6.2832, thump = Math.max(0, Math.sin(ph)) ** 6 + 0.55 * Math.max(0, Math.sin(ph - 1.05)) ** 6, br = Math.sin(Q.t * 1.25 + t.id * 1.7);
    const sway = Math.hypot(t.lx, t.lz), sx = 1 + 0.030 * br - 0.055 * t.wake + 0.035 * thump + 0.10 * sway, sy = 1 - 0.042 * br - 0.030 * t.wake + 0.030 * thump - 0.22 * sway;
    const yaw = t.yaw + 0.20 * Math.sin(Q.t * 0.31 + t.id * 2.1) + t.wake * 0.030 * Math.sin(Q.t * 37 + t.id), m = scaled(M.trs(t.x, t.y, t.z, yaw), sx, sy, sx); m[4] += t.lx * 0.9 * sy; m[6] += t.lz * 0.9 * sy;
    t.obj.set(m, t.flash > 0.02 ? [1.6, 1.4, 1.8, 0.6 * t.flash] : null, 1); t.gobj.set(m, [1.9, 0.9, 2.6, Math.min(0.9, 0.05 + 0.24 * thump * (0.6 + 0.4 * t.wake) + 0.6 * t.flash)]); opaque.push({ mesh: mKnotGlow, obj: t.gobj, count: mKnotGlow.count, noShadow: true });
  };
  const knotDies = (t, opaque) => {                                      // the husk of a broken knot: half a second, and no part in anything
    const u = (Q.t - t.born) / 0.55; if (u >= 1 || u < 0) { t.gone = true; return; } const v = Math.max(0, (u - 0.2) / 0.8), swell = u < 0.2 ? 1 + 0.26 * (u / 0.2) : 1.26, sx = swell * (1 - 0.30 * v), sy = swell * (1 - v) ** 1.7;
    const m = scaled(M.trs(t.x, t.y - 0.10 * v, t.z, t.yaw + v * 1.4), sx, Math.max(0.02, sy), sx); t.obj.set(m, u < 0.2 ? [1.7, 1.4, 1.9, 0.7] : [0.05, 0.03, 0.07, 0.55 * v], 1);
    t.gobj.set(m, [2.2, 1.2, 2.8, Math.max(0, 0.9 - u * 1.2)]); if (u < 0.75) opaque.push({ mesh: mKnotGlow, obj: t.gobj, count: mKnotGlow.count, noShadow: true });
  };
  const scaled = (m, sx, sy, sz) => { for (let i = 0; i < 3; i++) { m[i] *= sx; m[4 + i] *= sy; m[8 + i] *= sz; } return m; };
  const knots = knotSpots.map((p, id) => Q.add({ ...p, id, mesh: mKnotFar, far: true, r: 0.5, hr: 0.6, hp: 2, yaw: id * 1.7, gobj: R.object(), wake: 0, flash: 0, beat: id * 0.37, lx: 0, lz: 0, lvx: 0, lvz: 0, draw: knotLive,
    hit: (t, dmg) => { t.hp -= dmg; sound.sfx('hit'); Q.burst(t.x, t.y + 0.6, t.z, 6, [0.9, 0.5, 1.3], 3); t.flash = 1; { const dx = t.x - H.x, dz = t.z - H.z, l = Math.hypot(dx, dz) || 1; t.lvx += dx / l * 2.7; t.lvz += dz / l * 2.7; }
      if (t.hp <= 0) { t.gone = true; T.knots.push(id); sound.sfx('kill'); Q.burst(t.x, t.y + 0.5, t.z, 14, [0.6, 0.35, 0.9], 4.5); Q.fxAdd('ring', { x: t.x, y: t.y + 0.12, z: t.z, life: 0.42, r0: 0.3, r1: 1.5, col: [0.8, 0.45, 1.2], a: 0.5 }); Q.add({ x: t.x, y: t.y, z: t.z, yaw: t.yaw, mesh: mKnot, gobj: t.gobj, born: Q.t, noShadow: true, draw: knotDies });
        const n = id < 3 ? 2 : 3 + ((Math.random() * 3) | 0); for (let k = 0; k < n; k++) Q.drop('coin', t.x, t.z); if (id < 3 && T.step === 'knots' && [0, 1, 2].every(k => T.knots.includes(k))) afterKnots(); } } }));
  // a pearl must lie where feet can reach it: on ground joined to the Keeper's bank or to the far bank's shrines, not in a pocket walled in by trees
  const joined = (q) => [keeperAt, SITE[2].front].some(a => X.findPath(q.x, q.z, a.x, a.z));
  const reachSpot = (x, z) => { const first = spot(x, z, 0.6); if (joined(first)) return first; for (let d = 3; d <= 24; d += 3) for (let a = 0; a < 6.28; a += 3.2 / d) { const q = spot(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.6, 2); if (clear(q.x, q.z, 0.6) && joined(q)) return q; } return first; };
  const pearlSpots = [[0.92, 0.08], [0.5, 0.06], [0.06, 0.1], [0.74, 0.52], [0.94, 0.93], [0.06, 0.93], [0.28, 0.5], [0.62, 0.4]].map(([u, v]) => reachSpot(u * N, v * N));
  function placePearls() { pearlSpots.forEach((p, id) => { if (!T.pearls.includes(id) && !Q.drops.some(d => d.pid === id)) Q.drop('pearl', p.x, p.z, { fixed: true, pid: id, take: () => { T.pearls.push(id); sound.sfx('pearl'); const n = T.pearls.length; if (n % 4 === 0 && H.max < CAP) { H.max += 2; H.hp = H.max; toast(`River pearl ${n} of 8. The pearls knit into a new blossom.`); } else if (n % 4 === 0) { H.mon += 40; toast(`River pearl ${n} of 8. You carry all the blossoms a wayfarer can: the pearls fetch 40 mon instead.`); } else toast(`River pearl ${n} of 8.`); X.persist(); } }); }); }

  // summer: a ring of hush-thorn round the shrine, and three lanterns round the pond
  const thorns = []; for (let k = 0; k < 11; k++) { const p = ringAt(SITE[1], 4.7, k / 11 * 6.2832); if (heightAt(p.x, p.z) > WATER_Y + 0.05) thorns.push(Q.add({ ...p, k: thorns.length, mesh: mThorn, r: 1.35, yaw: -k / 11 * 6.2832, fr: 4.6, flare: (t) => burn(t) })); }
  function burn(t) {
    if (t.burning || t.gone) return; t.burning = 1; t.blend = true; sound.sfx('burn');
    Q.burst(t.x, t.y + 0.8, t.z, 10, [1.8, 0.9, 0.25], 3.5); Q.fxAdd('pillar', { x: t.x, y: t.y, z: t.z, w: 0.9, h: 3, life: 0.9, col: [1.8, 0.9, 0.3], a: 0.5 });
    Q.after(0.25, () => { for (const o of thorns) if (!o.gone && !o.burning && dist(o, t) < 3.2) burn(o); });
    Q.after(0.9, () => { t.gone = true; if (thorns.every(o => o.gone) && !T.f.thorn) { T.f.thorn = 1; X.persist(); if (T.step === 's1') say(['The thorn curls away from the light and is gone.', 'Three stone lanterns stand cold around the pond. Light them all before the first one gutters.']); } });
  }
  const toros = [-0.5, -1.75, 2.3].map((a, k) => { const p = spot(POND.x + Math.cos(a) * 9.8, POND.z + Math.sin(a) * 9.8); const t = Q.add({ ...p, k, mesh: mToro, r: 0.45, lit: 0, fr: 3.2,
    flare: (tt) => { if (T.step !== 's1' || !T.f.thorn || tr.open || T.awake[1]) return; tr.on = true; tt.lit = 26; sound.sfx('light'); Q.burst(tt.x, tt.y + 1.5, tt.z, 8, [1.8, 1.1, 0.4], 2.5); if (toros.every(o => o.lit > 0)) { tr.open = true; for (const o of toros) o.lit = 1e9; sound.sfx('heal'); toast('All three burn together. The shrine stirs.'); } } });
    t.draw = flameOf(t, 1.42, 0.8, mCandle); return t; });
  // autumn: the shrine in hush-glass, four chime stones round the hilltop
  const glass = Q.add({ x: SITE[2].x, z: SITE[2].z, y: SITE[2].y, mesh: mGlass, blend: true, alpha: 0.62, noShadow: true, rr: 8, ring: (t) => { if (T.step !== 's2' || t.gone) return; t.gone = true; T.f.glass = 1; sound.sfx('shatter'); Q.shake = 0.4; for (let k = 0; k < 4; k++) Q.burst(t.x + (Math.random() - 0.5) * 3, t.y + 1 + Math.random() * 2, t.z + (Math.random() - 0.5) * 3, 9, [0.9, 0.85, 1.5], 5); X.persist();
    say(['The glass sings back, and shatters.', 'Four stones stand around the hill. The shrine hums a few notes. Strike the stones in the order they sound.'], () => startChime(3)); } });
  const CH_COL = [[1.0, 0.45, 0.6], [0.45, 0.95, 0.5], [1.0, 0.7, 0.2], [0.5, 0.75, 1.0]];
  const chimes = [0.75, 2.4, 3.9, 5.5].map((a, k) => { const p = spot(SITE[2].x + Math.sin(SITE[2].yaw + a) * 6.2, SITE[2].z + Math.cos(SITE[2].yaw + a) * 6.2);
    return Q.add({ ...p, k, mesh: mChime[k], r: 0.5, hr: 0.6, glow: 0, gobj: R.object(), yaw: Math.atan2(SITE[2].x - p.x, SITE[2].z - p.z) + Math.PI,
      hit: (t) => { t.glow = 1; sound.sfx('chime', k); Q.burst(t.x, t.y + 1.4, t.z, 5, CH_COL[k], 2.5); chimeHit(k); },
      draw: (t, opaque) => { t.glow = Math.max(0, t.glow - 0.03); const g = 0.22 + t.glow * 2.2; t.gobj.set(M.trs(t.x, t.y + Math.sin(Q.t * 2 + k) * 0.05, t.z, t.yaw), [CH_COL[k][0] * g, CH_COL[k][1] * g, CH_COL[k][2] * g, 1]); opaque.push({ mesh: mChimeGlow, obj: t.gobj, count: mChimeGlow.count, noShadow: true }); } }); });
  function startChime(n) { tr.on = true; tr.seq = Array.from({ length: n }, () => (Math.random() * 4) | 0); for (let i = 1; i < n; i++) if (tr.seq[i] === tr.seq[i - 1]) tr.seq[i] = (tr.seq[i] + 1 + ((Math.random() * 3) | 0)) % 4; tr.play = 0; tr.playT = 0.9; tr.inp = -1; }
  function chimeHit(k) {
    if (T.step !== 's2' || !tr.seq || tr.inp < 0 || tr.open) return;
    if (tr.seq[tr.inp] !== k) { sound.sfx('wrong'); toast('A wrong note. Listen again.'); const p = ringAt(SITE[2], 7, Math.random() * 6.28); Q.spawn('wisp', p.x, p.z, { trial: true, aggro: 30 }); tr.play = 0; tr.playT = 1.4; tr.inp = -1; return; }
    if (++tr.inp < tr.seq.length) return;
    if (tr.seq.length < 5) { sound.sfx('heal'); toast('The shrine answers. It sings a longer phrase.'); startChime(5); tr.playT = 1.6; }
    else { tr.open = true; tr.seq = null; sound.sfx('heal'); toast('The stones ring together. The shrine stirs.'); }
  }
  // winter: four cold braziers, and what lives in the dark between them
  const braziers = [0.8, 2.35, 3.95, 5.5].map((a, k) => { const p = spot(SITE[3].x + Math.sin(SITE[3].yaw + a) * 5.6, SITE[3].z + Math.cos(SITE[3].yaw + a) * 5.6); const t = Q.add({ ...p, k, mesh: mBrazier, r: 0.5, lit: 0, fr: 3.2,
    flare: (tt) => {
      if (T.step !== 's3' || tt.lit || tr.open) return;
      if (Q.E.some(e => e.trial && !e.dead)) { toast('The cold presses in. Clear what the last fire woke.'); return; }
      tt.lit = 1; tr.on = true; tr.lit = (tr.lit || 0) + 1; sound.sfx('light'); Q.burst(tt.x, tt.y + 1.2, tt.z, 9, [1.8, 1.0, 0.35], 3);
      const wave = [['hopper', 'hopper'], ['wisp', 'wisp', 'wisp'], ['hopper', 'hopper', 'wisp', 'wisp'], ['still']][tr.lit - 1] || [];
      if (tr.lit === 4) say(['The last fire catches. Between the flames, something tall unfolds.']);
      wave.forEach((type, n) => { const q = ringAt(SITE[3], 8 + n, tt.k * 1.57 + n * 1.3), ok = type === 'wisp' || Q.canStand(q.x, q.z, 0.5) ? q : spot(q.x, q.z, 0.6); Q.spawn(type, ok.x, ok.z, { trial: true, aggro: 40 }); });
    } }); t.draw = flameOf(t, 1.12, 1.5); return t; });
  // the bridge mark, the bell house, the bell
  const sign = Q.add({ ...signAt, mesh: mSign, r: 0.3, yaw: 1.2, use: { label: 'Raise bridge', icon: 'build', r: 1.8, when: () => (T.step === 'cross' || (LAND && T.step === 'done')) && !S.buildings.some(b => b.kind === 'bridge'), act: () => askBridge() } });
  X.block(houseAt.x, houseAt.z, 2.2); X.keepClear(houseAt.x, houseAt.z, 6); X.keepClear(keeperAt.x, keeperAt.z, 3);
  Q.add({ ...houseAt, y: Math.max(heightAt(houseAt.x - 1.8, houseAt.z), heightAt(houseAt.x + 1.8, houseAt.z), heightAt(houseAt.x, houseAt.z - 1.8), heightAt(houseAt.x, houseAt.z + 1.8)) + 0.1, mesh: mHouse, yaw: 0, bobj: R.object(),
    draw: (t, opaque) => { if (T.step !== 'done') return; t.bobj.set(Q.scaled(M.trs(t.x, t.y + 1.55 + Math.sin(Q.t * 0.9) * 0.02, t.z, 0.4), 0.56, 0.56, 0.56), null); opaque.push({ mesh: mBellGold, obj: t.bobj, count: mBellGold.count }); },
    use: { label: 'Ring', icon: 'bell', r: 3.4, when: () => T.step === 'done', act: () => { if (unsaid && unsaid.all() && unsaid.told && !unsaid.home) return unsaid.ringHome(); sound.sfx('toll'); Q.shake = 0.15; Q.fxAdd('ring', { x: houseAt.x, y: heightAt(houseAt.x, houseAt.z) + 0.3, z: houseAt.z, life: 1.6, r0: 1, r1: 16, col: [1.6, 1.3, 0.6], a: 0.5 }); } } });
  for (const [dx, dz] of [[-1.45, -1.45], [1.45, -1.45], [-1.45, 1.45], [1.45, 1.45]]) Q.add({ x: houseAt.x + dx, z: houseAt.z + dz, r: 0.3 });
  const freed = Q.add({ x: pool.x, z: pool.z, y: WATER_Y + 0.03, mesh: mBellGold, r: 1.6, hide: true, use: { label: 'Ring', icon: 'bell', r: 2.4, when: () => T.step === 'ring', act: () => (unsaid?.all() && !unsaid.home ? say(['The bell is waiting. What do you give it to carry?'], null, [{ label: 'Ring for the year', pri: true, act: () => ending() }, { label: 'Ring, and say Sayo\u2019s name', act: () => { unsaid.told = true; ending(true); } }]) : ending()) } });

  // ---------------------------------------------------------------- the telling
  const bridged = () => S.buildings.some(b => b.kind === 'bridge' && b.done);
  // what the keeper of a valley beyond the pass has to say: there is no hush to lift there, but there is a far bank to reach
  const farHint = () => (!S.buildings.some(b => b.kind === 'bridge') ? 'Over the pass, on foot? Then you have earned a seat. The far bank is good ground and nobody can reach it. There is a carpenter\u2019s mark by the river; my people will lend their hands.'
    : !bridged() ? 'They are raising your bridge. Strike the frame as you pass: it goes up faster with one more pair of hands.'
    : T.pearls.length < 8 ? 'Travellers come up the road now, and each one wants something. Hear them out. And this river keeps pearls, if you have the eyes for them.'
    : 'You have done well by this valley. The far road is there whenever your feet itch.');
  function keeperTalk() {
    tr.withKeeper = true; const done = () => { tr.withKeeper = false; };
    if (T.step === 'intro') return say([
      [KEEPER, 'You came by the road? Then the road still goes somewhere. Good.'],
      [KEEPER, 'Look about you, wayfarer. Blossom today. It may be snow before you have learnt our names.'],
      [KEEPER, 'The Year Bell by the river kept the seasons in step. It went quiet, and now they wander through like strangers, and storms walk in behind them. What took its voice we call the Hush.'],
      [KEEPER, 'Four shrines once answered that bell, one for each season. Wake their voices and the year may find its feet. A woken shrine will even call its season for you.'],
      [KEEPER, 'First, that staff. Hush-knots are choking my road. Break three, and show me it is more than a walking stick.']], () => { done(); T.step = 'knots'; X.persist(); });
    const hint = LAND ? farHint() : { knots: 'Three knots, up the road. Swing at them. They will not swing back.', s0: 'The Spring Shrine stands on the hill to the north-east. Follow the thread of gold.', s1: 'Summer sleeps by the pond in the far north-east. Your lantern will be wanted.',
      cross: 'The other two shrines are over the river. Wade it if you must, it comes to the waist. Or there is a carpenter\u2019s mark on the bank, and my people will lend their hands to a bridge.', s2: 'Autumn waits on the western hill, across your bridge. Glass hates a clear note.', s3: 'Winter keeps the pond in the south-west. Take fire with you.',
      bell: 'The river is ice. Walk it to the pool. The bell is under there, and so is the Hush.', ring: 'Go on. Ring it.', done: 'The year keeps step again, and I know what to plant. Thank you for that. If your feet itch, the far road by my lantern climbs to the pass: there are other valleys beyond.' }[T.step];
    if (unsaid?.ready()) { H.hp = H.max; return unsaid.confess(done); }
    say([[KEEPER, hint], [KEEPER, H.hp < H.max ? 'You look worn. Sit a moment. There. Better.' : 'Will you take anything for the road?']], done, [
      ...(Q.talk.can() ? [{ label: 'Ask her counsel', act: () => { try { Q.talk.keeper(hint, () => say([[KEEPER, hint]], done), done); } catch (e) { console.warn('conversation could not start', e); done(); } } }] : []),
      ...(Q.sites && Q.sites.left() ? [{ label: 'Ask of old places', act: () => say([[KEEPER, Q.sites.keeperKnows()]], done) }] : []),
      ...(Q.foes && Q.foes.waiting() ? [{ label: 'Ask of the menace', act: () => say(Q.foes.keeperKnows().map(l => [KEEPER, l]), done) }] : []),
      ...(unsaid && T.step !== 'knots' ? [{ label: 'Ask what troubles her', act: () => say(unsaid.asked(), done) }] : []),
      { label: 'Trade', act: () => { done(); Q.openShop(); } },
      { label: 'Nothing, thank you', pri: true, act: done }]);
    H.hp = H.max;
  }
  function afterKnots() {
    Q.after(0.7, () => say([[KEEPER, 'Ha! It rang when it struck. Did you hear? The Hush hates a sound.'], [KEEPER, 'The Spring Shrine stands on the hill to the north-east. Follow the thread of gold. Go gently: stone things have started to move out there.']],
      () => { T.step = 's0'; U.card(CHAPTER[0], 'Find the Spring Shrine', 'Chapter one'); X.persist(); }));
  }
  function wake(i) {
    if (T.awake[i]) return; T.awake[i] = 1; Q.legends?.deed('shrine', { what: ['Spring', 'Summer', 'Autumn', 'Winter'][i] }); tr = {}; Q.cut = 3.4; T.respawn = i + 1;
    for (const e of Q.E) if (e.trial) Q.kill(e, true);
    const s = shrines[i], c = P.ACCENT[KEYS[i]]; s.tint = null; Q.retint(s); sound.sfx('awake'); Q.shake = 0.35;
    Q.fxAdd('pillar', { x: s.x, y: s.y + 2.6, z: s.z - 0.1, w: 0.45, h: 46, life: 3.2, col: [c[0] * 1.6, c[1] * 1.6, c[2] * 1.6], a: 0.5 });
    for (const d of [0, 0.4, 0.8]) Q.fxAdd('ring', { x: s.x, y: s.y + 0.4, z: s.z, life: 1.5, delay: d, r0: 1.5, r1: 13, col: [c[0] * 1.5, c[1] * 1.5, c[2] * 1.5], a: 0.32 });
    X.weather.holdSeason = null; X.weather.toSeason(i, 0.15);                // its season comes to it, there and then
    Q.after(1.3, () => U.card(`${NAME[i]}\u2019s voice wakes`, ['Spring answers. The shrine will call it for you.', 'Summer answers. The shrine will call it for you.', 'Autumn answers. The shrine will call it for you.', 'Winter answers, and the river stands still.'][i], 'A shrine answers'));
    Q.after(3.4, () => {
      if (i === 0) H.lantern = true; else if (i === 1) H.bell = true; else if (i === 2) { H.rings = true; H.dmg = 2; }
      H.max += 2; H.hp = H.max; Q.pose(2.4); sound.sfx('item');
      say([VOICE[i], GIFT[i][0], GIFT[i][1], 'A new blossom opens. You feel stronger.'], () => {
        if (i === 0) { T.step = 's1'; U.card(CHAPTER[1], 'Find the Summer Shrine', 'Chapter two'); }
        else if (i === 1) { T.step = S.buildings.some(b => b.kind === 'bridge' && b.done) ? 's2' : 'cross'; U.card(T.step === 'cross' ? 'The Far Bank' : CHAPTER[2], T.step === 'cross' ? 'Two voices sleep beyond the river' : 'Find the Autumn Shrine', 'Chapter three'); }
        else if (i === 2) { T.step = 's3'; U.card(CHAPTER[3], 'Find the Winter Shrine', 'Chapter five'); }
        else { T.step = 'bell'; U.card('The Year Bell', 'Walk the frozen river to the pool', 'Chapter six'); }
        X.storyBuild(i === 2 ? 'store' : 'house'); X.persist();
        if (unsaid) Q.after(4.2, () => { if (!U.dlg) unsaid.memory(i); });      // (and if something else is being said just then, the shrine tells it at the next rest)
      });
    });
  }
  function rest(i) { H.hp = H.max; T.respawn = i + 1; sound.sfx('heal'); X.persist(); if (unsaid && !unsaid.heard[i]) return unsaid.memory(i, () => Q.hazards.shrine(i)); Q.hazards.shrine(i); }
  function askBridge() {
    const fit = span && X.fitSite('bridge', span.x, span.z, 0), site = fit && fit.ok ? fit : (X.suggest('bridge', 4)[0] || {}).fit;
    if (!site) return say(['The bank here will not take a bridge. Open Build from the menu and choose a crossing yourself.']);
    say(['A carpenter\u2019s mark: two banks, one span. The village would raise it, given the word.'], null, [
      { label: 'Raise the bridge (18 wood, 6 stone)', pri: true, act: () => { if (X.town.wish('bridge', site)) return; S.res.wood = Math.max(S.res.wood, 18); S.res.stone = Math.max(S.res.stone, 6); const b = X.startBuilding('bridge', site); if (b) { toast('Timber comes down to the bank. Strike the frame to help it along.'); X.chronicle('A bridge was begun at the wayfarer\u2019s word'); } else toast('The span would not take. Try Build mode from the menu.'); } },
      { label: 'Not yet', act: () => {} }]);
  }
  function talk(v) {
    const n = T.step === 'done' ? 5 : stage(), h = [...v.id].reduce((a, c) => a + c.charCodeAt(0), 0), age = X.ageOf(v);
    const doing = ['gathering by the water', 'resting', 'looking for company', 'working', 'wandering further out', 'teaching the little ones'][v.now ?? 4];
    const why = { 'is hungry': 'I am hungry', 'is tired': 'I am tired', 'wants company': 'I miss people', 'wants something to do': 'my hands want work', 'stores are low': 'our stores are low', 'it is night': 'it is late' }[v.why] || 'It is that sort of day';
    const lines = age < 12 ? [[v.name, ['You have a stick! Can I hold it? No? Fine.', 'Are you the one who hits the grey things? Hit them more.', 'I am not lost. You are lost.'][h % 3]]] : [[v.name, (LAND ? SAY_FAR : SAY[n])[h % 3]], [v.name, `${why[0].toUpperCase()}${why.slice(1)}, so I am ${doing}.`]];
    const paid = settle(v), release = () => { v.hold = 0.6; }; v.chat = null;
    const written = () => { v.hold = 1e9; say(paid ? [[v.name, 'You did it. I hardly dared hope. Here, for your trouble, and thank you.']] : lines, release); };
    v.hold = 1e9; v.yaw = Math.atan2(H.x - v.x, H.z - v.z); H.yaw = Math.atan2(v.x - H.x, v.z - H.z);     // they stop and turn to each other
    if (!paid && Q.street.cold(v, release)) return;
    const speak = () => { v.hold = 1e9; if (Q.voice?.takes(v, paid)) return Q.voice.converse(v, written, release); if (!Q.talk.can()) return written(); try { Q.talk.villager(v, paid, written, release); } catch (e) { console.warn('conversation could not start', e); written(); } };
    if (!paid && Q.promises?.meet(v, () => (Q.legends ? Q.legends.hail(v, speak, release) : speak()), release)) return; if (paid || !Q.legends) return speak(); Q.legends.hail(v, speak, release);
  }

  // ---------------------------------------------------------------- what people can tell you, and ask of you
  const compass = (dx, dz) => ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][(Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) + 8) % 8];
  const bearing = (p) => { const d = toH(p); return d < 6 ? 'right here' : `about ${Math.max(5, Math.round(d / 5) * 5)} paces to the ${compass(p.x - H.x, p.z - H.z)}`; };
  const places = () => [...SITE.map((s, i) => [`the ${NAME[i]} Shrine (${T.awake[i] ? 'awake' : 'asleep'})`, s]), [LAND ? 'the wide pool in the river' : 'the pool in the river where the Year Bell lies', pool], [`${KEEPER}\u2019s stone lantern by the road`, keeperAt], ['the carpenter\u2019s mark for a bridge', signAt], ...(Q.lands && Q.lands.gate ? [['the far road, which climbs to the pass and other valleys', Q.lands.gate]] : []), ...(Q.sites ? Q.sites.places() : [])].map(([name, at]) => `${name}, ${bearing(at)}`).join('; ');
  const byDist = (list) => list.map(q => [toH(q), q]).sort((a, b) => a[0] - b[0]).map(e => e[1]), walkTo = (q) => !!X.findPath(H.x, H.z, q.x, q.z);
  let pin = null;                                                       // something a villager pointed out: a blue thread on the land and a mark on the map, for a while
  function pointOut(what) {
    const all = /pearl/.test(what) ? byDist(pearlSpots.filter((q, id) => !T.pearls.includes(id))) : /knot/.test(what) ? byDist(knots.filter(k => !k.gone)) : /shrine/.test(what) ? byDist(SITE.filter((q, i) => !T.awake[i])) : [];
    if (!all.length) return '';
    const kind = /pearl/.test(what) ? 'river pearl' : /knot/.test(what) ? 'hush-knot' : 'sleeping shrine', c = all.find(walkTo), at = c || all[0];
    pin = { x: at.x, z: at.z, t: 300 }; sound.sfx('ui'); toast(`Marked on your map: a ${kind}.`);
    return `the nearest ${kind} the speaker knows of lies ${bearing(at)}${c ? '' : ', across the water, where the wayfarer cannot walk yet'}; it is now marked on the wayfarer\u2019s map with a thread of blue light`;
  }
  // a favour asked by a villager, counted from the same tallies the journal shows
  const tally = (k) => (k === 'still' ? Q.stats.kills : k === 'knots' ? T.knots.length : T.pearls.length);
  const favourText = (e) => (e.kind === 'pearl' ? 'find a river pearl' : e.kind === 'knots' ? (e.n === 1 ? 'break a hush-knot' : `break ${e.n} hush-knots`) : e.n === 1 ? 'lay a still thing to rest' : `lay ${e.n} still things to rest`);
  const favourGot = (e) => Math.max(0, Math.min(e.n, tally(e.kind) - e.base));
  const favour = () => (T.errand ? { ...T.errand, text: favourText(T.errand), got: favourGot(T.errand), done: favourGot(T.errand) >= T.errand.n } : null);
  function askFavour(v, kind, count) {
    if (T.errand) return `not asked: the wayfarer already carries a favour for ${T.errand.who}`;
    const k = /pearl/.test(kind) ? 'pearl' : /knot/.test(kind) ? 'knots' : 'still', c = Math.round(+count) || 0; let leftKnots = 0;
    if (k === 'still' && (T.step === 'intro' || T.step === 'knots')) return 'not asked: no still things walk near the village yet. Ask for something else, or for nothing';
    if (k === 'knots') { for (const q of byDist(knots.filter(o => !o.gone))) if (walkTo(q) && ++leftKnots >= 3) break; if (!leftKnots) return 'not asked: no hush-knot is left within the wayfarer\u2019s reach. Ask for something else, or for nothing'; }
    if (k === 'pearl' && !byDist(pearlSpots.filter((q, id) => !T.pearls.includes(id))).some(walkTo)) return 'not asked: no river pearl is left within the wayfarer\u2019s reach. Ask for something else, or for nothing';
    const num = k === 'pearl' ? 1 : k === 'knots' ? Math.max(1, Math.min(3, leftKnots, c || 2)) : Math.max(2, Math.min(5, c || 3));
    T.errand = { by: v.id, who: v.name, kind: k, n: num, base: tally(k), pay: k === 'pearl' ? 20 : k === 'knots' ? 5 * num : 6 * num };
    sound.sfx('ui'); toast(`A favour for ${v.name}: ${favourText(T.errand)}.`); X.persist();
    return `asked, and written in the wayfarer\u2019s journal: ${favourText(T.errand)}. ${v.name} promises ${T.errand.pay} mon in thanks`;
  }
  // pays a finished favour when its giver is spoken to (or anyone, if the giver is gone); returns what was settled
  function settle(v) {
    const e = favour(); if (!e || !e.done || (e.by !== v.id && S.villagers.some(o => o.id === e.by))) return null;
    T.errand = null; H.mon += e.pay; H.hp = H.max; sound.sfx('coin'); toast(`${v.name} thanks you: ${e.pay} mon, and your blossoms are restored.`); X.persist();
    return e;
  }

  // ---------------------------------------------------------------- the last fight: the Hush wears the bell
  function startBoss() {
    tr = { on: true, boss: true };
    tr.b = Q.spawn('bell', pool.x, pool.z, { hp: 54, maxHp: 54, rad: 1.7, kbScale: 0, noDrop: true, quiet: true, trial: true, hy: -3.2, st: 'rise', st_t: 0, waves: [], yaw: 0, objC: R.object(), objD: R.object(), objW: [R.object(), R.object(), R.object()],
      step: bossStep, draw: bossDraw, hitSfx: 'bell', armor: (e) => !(e.st === 'stuck' || e.st === 'stagger'),
      onRing: (e) => { if (e.st === 'rear') { e.st = 'stagger'; e.st_t = 0; sound.sfx('shatter'); Q.shake = 0.3; toast('Your bell answers it. It falls!'); } },
      onHurt: (e) => { if (e.hp <= 0) { e.hp = 0.01; e.st = 'dying'; e.st_t = 0; sound.sfx('toll'); } } });
    Q.shake = 0.5; sound.sfx('crack'); sound.sfx('slam');
  }
  function slam(e, ph) {
    sound.sfx('slam'); sound.sfx('crack'); Q.shake = 0.6; e.waves.push({ x: e.x, z: e.z, r: 1.4 }); if (ph === 3) Q.after(0.45, () => { if (!e.dead) e.waves.push({ x: e.x, z: e.z, r: 1.4 }); });
    Q.burst(e.x, e.y + 0.3, e.z, 16, [0.85, 0.92, 1.0], 6);
    if (Math.hypot(H.x - e.x, H.z - e.z) < 2.5) Q.hurt(2, e.x, e.z, 7);
    if (ph >= 2 && Q.E.filter(o => o.type === 'wisp' && !o.dead).length < 3) for (let k = 0; k < 2; k++) { const p = ringAt(e, 4.5, Math.random() * 6.28); Q.spawn('wisp', p.x, p.z, { trial: true, aggro: 40 }); }
  }
  function bossStep(e, dt, d, dx, dz) {
    e.st_t += dt; const ph = e.hp <= 18 ? 3 : e.hp <= 36 ? 2 : 1, go = (s) => { e.st = s; e.st_t = 0; }, top = 3.3;
    if (e.st === 'rise') { e.hy = Q.lerp(-3.2, top, Math.min(1, e.st_t / 2.2)); if (e.st_t > 2.7) go('hover'); }
    else if (e.st === 'hover') {
      const ld = ph > 1 && X.minds ? X.minds.hush.lead(H, e.x, e.z) : [0, 0];      // past its first third, the bell hangs over where it expects the wayfarer to be
      const tx = Q.clamp(H.x + ld[0], pool.x - 4.5, pool.x + 4.5), tz = Q.clamp(H.z + ld[1], pool.z - 9, pool.z + 9), mx = tx - e.x, mz = tz - e.z, md = Math.hypot(mx, mz) || 1, sp = (3.2 + ph * 0.9) * dt;
      if (md > 0.2) { e.x += mx / md * Math.min(md, sp); e.z += mz / md * Math.min(md, sp); }
      e.hy += (top + Math.sin(e.t * 2) * 0.2 - e.hy) * Math.min(1, dt * 4); e.yaw += Q.angDiff(Math.atan2(dx, dz), e.yaw) * Math.min(1, dt * 3);
      if (e.st_t > (ph === 3 ? 1.0 : ph === 2 ? 1.5 : 2.0) && md < 1.5) go('rear');
    } else if (e.st === 'rear') { e.hy += (top + 1.7 - e.hy) * Math.min(1, dt * 5); if (e.st_t > (ph === 3 ? 0.72 : 0.95)) go('fall'); }
    else if (e.st === 'fall') { e.hy -= dt * 36; if (e.hy <= 0) { e.hy = 0; slam(e, ph); go('stuck'); } }
    else if (e.st === 'stuck') { if (e.st_t > (ph === 3 ? 1.7 : 2.3)) { if (ph === 3 && !e.twice) { e.twice = true; go('rear'); } else { e.twice = false; go('hover'); } } }
    else if (e.st === 'stagger') { e.hy = Math.max(0, e.hy - dt * 14); if (e.st_t > 2.8) go('hover'); }
    else if (e.st === 'dying') {
      e.hy = Math.max(0, e.hy - dt * 6); if (Math.random() < dt * 14) Q.burst(e.x + (Math.random() - 0.5) * 2, e.y + e.hy + Math.random() * 3, e.z + (Math.random() - 0.5) * 2, 4, [1.4, 1.0, 1.9], 4);
      if (e.st_t > 2.9) { e.dead = true; for (const o of Q.E) if (o.trial && o !== e) Q.kill(o, true); tr = {}; T.step = 'ring'; freed.hide = false; freed.x = e.x; freed.z = e.z; freed.y = Q.floorY(e.x, e.z); Q.retint(freed);
        Q.fxAdd('pillar', { x: e.x, y: e.y + 3, z: e.z, w: 0.6, h: 50, life: 3, col: [1.8, 1.4, 0.6], a: 0.5 }); sound.sfx('awake'); Q.shake = 0.5; X.persist();
        say(['The grey sloughs off like ash. Bronze shows through, warm as sunrise.', 'The Year Bell rests on the ice, whole, and waiting to be rung.']); }
    }
    e.y = Q.floorY(e.x, e.z);
    for (const w of e.waves) { w.r += 8.5 * dt; if (!w.hit && Math.abs(Math.hypot(H.x - w.x, H.z - w.z) - w.r) < 0.7 && Q.hurt(1, w.x, w.z, 5)) w.hit = true; }
    e.waves = e.waves.filter(w => w.r < 11);
  }
  function bossDraw(e, opaque, blended) {
    const tilt = e.st === 'rear' ? -0.3 * Math.min(1, e.st_t * 3) : e.st === 'stagger' ? 0.42 : e.st === 'dying' ? Math.sin(e.st_t * 40) * 0.05 : 0, y = e.y + e.hy, open = e.st === 'stuck' || e.st === 'stagger';
    const m = M.mul(M.trs(e.x, y, e.z, e.yaw), Q.pitchAbout(1.4, tilt)), tint = e.flash > 0 ? [1.9, 1.7, 1.2, 0.6] : open ? [0.9, 0.7, 1.3, 0.18 + 0.12 * Math.sin(Q.t * 9)] : e.st === 'dying' ? [1.6, 1.2, 0.6, Math.min(0.9, e.st_t / 2.9)] : null;
    e.obj.set(m, tint); opaque.push({ mesh: mBell, obj: e.obj, count: mBell.count });
    const n = e.hp <= 18 ? 9 : e.hp <= 36 ? 5 : 2; e.objC.set(m, null); opaque.push({ mesh: mCracks, obj: e.objC, count: cracks.cum[Math.min(n, cracks.cum.length - 1)], noShadow: true });
    if (e.hy > 0.4) { const r = e.st === 'rear' ? 2.5 : 1.6; e.objD.set(Q.scaled(M.trs(e.x, e.y + 0.07, e.z, 0), r, 1, r), e.st === 'rear' ? [1.5, 0.32, 0.5, 1] : [0, 0, 0.05, 1], e.st === 'rear' ? 0.3 + 0.25 * Math.sin(Q.t * 22) : 0.3); blended.push({ mesh: Q.mesh.disc, obj: e.objD, count: Q.mesh.disc.count }); }
    e.waves.forEach((w, k) => { if (k > 2) return; e.objW[k].set(Q.scaled(M.trs(w.x, e.y + 0.1, w.z, 0), w.r, 1, w.r), [1.3, 1.0, 1.9, 1], Math.max(0, 1 - w.r / 11) * 0.85); blended.push({ mesh: Q.mesh.ring, obj: e.objW[k], count: Q.mesh.ring.count }); });
  }
  function ending(forSayo) {
    if (tr.ending) return; tr.ending = true; Q.cut = 7.5; sound.sfx('toll'); Q.shake = 0.4; flashTo = 1;
    Q.fxAdd('ring', { x: freed.x, y: freed.y + 0.3, z: freed.z, life: 2.2, r0: 1, r1: 30, col: [1.8, 1.5, 0.7], a: 0.45 });
    Q.after(1.5, () => {
      T.step = 'done'; Q.legends?.deed('bell', {}); freed.hide = true; Q.ice = 0; for (const e of Q.E) Q.kill(e, true);
      const p = spot(houseAt.x + 4.6, houseAt.z + 1.5); Q.place(p.x, p.z, Math.atan2(houseAt.x - p.x, houseAt.z - p.z)); const k = spot(p.x + 1.4, p.z + 1.2); keeper.x = k.x; keeper.z = k.z; keeper.y = heightAt(k.x, k.z);
      X.weather.lock = null; X.weather.toSeason(0, 0.1); X.setEvolve(true); sound.sfx('toll'); flashTo = 0; X.persist();
    });
    Q.after(4.2, () => { tr.withKeeper = true; say([[KEEPER, 'There. Hear it? That is tomorrow, arriving.'], [KEEPER, 'Spring, and then summer, and then the harvest, and then snow. In that order. You cannot think what that means to a farmer.'], [KEEPER, 'Stay as long as you like, wayfarer. The valley keeps its own time again, and it has you to thank.']],
      () => { tr = {}; U.card('The Year Turns', 'The seasons keep step again in Kawabe. Build, wander, or watch it grow.', 'Epilogue'); X.persist(); if (forSayo && unsaid) Q.after(5, () => unsaid.arrive()); }); });
  }

  // ---------------------------------------------------------------- what the engine asks of the story
  function step(dt, frozen) {
    unsaid?.show();
    const deep = T.step !== 'done' && T.awake[3]; X.weather.lock = deep ? 3 : null;      // once the fourth voice is awake winter holds, and the river with it, until the bell is rung
    Q.ice += ((deep ? 1 : X.weather.now.ice) - Q.ice) * Math.min(1, dt * 0.45);
    if (flash !== flashTo) { flash += Q.clamp(flashTo - flash, -dt * 0.6, dt * 1.4); U.fade(flash, '#fff'); }
    if (frozen) return;
    if (pin && ((pin.t -= dt) <= 0 || toH(pin) < 3.5)) pin = null;
    if (T.errand && !T.errand.told && favourGot(T.errand) >= T.errand.n) { T.errand.told = 1; sound.sfx('ui'); toast(`Favour done. Find ${T.errand.who} for your thanks.`); X.persist(); }
    for (const t of toros) if (t.lit > 0 && t.lit < 1e8 && !tr.open) { t.lit -= dt; if (t.lit <= 0) { t.lit = 0; sound.sfx('wrong'); toast('A lantern guttered. They must all burn at once.'); if (toros.every(o => !o.lit)) tr.on = false; } }
    if (tr.seq && tr.inp < 0 && (tr.playT -= dt) <= 0) { if (tr.play < tr.seq.length) { const c = chimes[tr.seq[tr.play++]]; c.glow = 1; sound.sfx('chime', c.k); tr.playT = 0.62; } else tr.inp = 0; }
    if ((checkT -= dt) > 0) return; checkT = 0.4;
    const st = T.step;
    if (/^s\d$/.test(st) && T.awake[+st[1]]) return;                    // that shrine is waking: its chapter is closing
    if (st === 's0' && !tr.on && toH(SITE[0]) < 11) { tr = { on: true, left: 3 }; say(['The shrine sleeps under a skin of grey stone. Three stillstones crouch around it.', 'They have seen you.'], () => { for (let k = 0; k < 3; k++) { const q = ringAt(SITE[0], 6.5, SITE[0].yaw + 1 + k * 2.1), p = Q.canStand(q.x, q.z, 0.5) ? q : spot(q.x, q.z); Q.spawn('hopper', p.x, p.z, { trial: true, aggro: 40, onDead: () => { if (--tr.left <= 0) { tr.open = true; toast('The grey skin cracks. Strike the shrine\u2019s chime.'); } } }); } }); }
    else if (st === 's1' && !tr.said && toH(SITE[1]) < 13) { tr.said = true; if (!T.f.thorn) say(['Hush-thorn has grown over the shrine gate. It leans away from your lantern.']); }
    else if (st === 'done' && LAND && !T.f.span && bridged()) { T.f.span = 1; say([`The last plank drops home. The far bank of ${LAND.name} is one walk away.`], () => X.persist()); }
    else if (st === 'cross' && (S.buildings.some(b => b.kind === 'bridge' && b.done) || Q.overRiver())) { const over = Q.overRiver(); T.step = 's2'; say([over ? 'Wet to the waist, but over. A bridge would still be a kindness to the village.' : 'The last plank drops home. The far bank is one walk away.'], () => { U.card(CHAPTER[2], 'Find the Autumn Shrine', 'Chapter four'); X.persist(); }); }
    else if (st === 's2' && !tr.said && toH(SITE[2]) < 12) { tr.said = true; if (!T.f.glass) say(['The shrine is locked in hush-glass, clear and cold. A true note might crack it.']); else if (!tr.seq && !tr.open) startChime(3); }
    else if (st === 's3' && !tr.said && toH(SITE[3]) < 12) { tr.said = true; say(['Four cold braziers stand around the shrine. Whatever put them out is still here.']); }
    else if (st === 'bell' && !tr.boss && toH(pool) < 8 && Q.ice > 0.9) { say(['The ice groans. Something vast turns over beneath your feet.', 'The Hush wears the bell like a shell. It has no clapper and no voice. Dodge its fall, then strike. If it rears, answer it with your own bell.'], () => startBoss()); tr.boss = true; }
  }
  function goal() {
    const st = T.step, at = (p, text) => ({ text, x: p.x, z: p.z });
    if (st === 'done' && unsaid?.goal()) return at(unsaid.ready() ? keeper : houseAt, unsaid.goal());
    if (/^s\d$/.test(st) && T.awake[+st[1]]) return null;
    if (st === 'intro') return at(keeperAt, 'Speak with the Keeper by the stone lantern');
    if (st === 'knots') { const left = knots.filter(k => k.id < 3 && !k.gone); return at(left[0] || keeperAt, `Break the hush-knots by the road (${3 - left.length}/3)`); }
    if (st === 's0') return tr.open ? at(SITE[0], 'Strike the shrine\u2019s chime') : tr.on ? at(SITE[0], `Break the stillstones (${3 - tr.left}/3)`) : at(SITE[0].front, 'Find the Spring Shrine on the eastern hill');
    if (st === 's1') { if (tr.open) return at(SITE[1], 'Wake the Summer Shrine'); if (!T.f.thorn) return toH(SITE[1]) < 14 ? at(SITE[1], 'Burn the hush-thorn with your lantern') : at(SITE[1].front, 'Find the Summer Shrine by the northern pond'); const dark = toros.filter(t => !t.lit); return at(dark[0] || SITE[1], `Light all three pond lanterns at once (${3 - dark.length}/3)`); }
    if (st === 'cross') return S.buildings.some(b => b.kind === 'bridge') ? at(S.buildings.find(b => b.kind === 'bridge'), 'Help raise the bridge: strike the frame') : at(signAt, 'Cross the river: wade over, or raise a bridge at the carpenter\u2019s mark');
    if (st === 's2') return tr.open ? at(SITE[2], 'Wake the Autumn Shrine') : !T.f.glass ? (toH(SITE[2]) < 13 ? at(SITE[2], 'Ring your bell to crack the hush-glass') : at(SITE[2].front, 'Cross to the Autumn Shrine on the western hill')) : at(SITE[2], tr.inp >= 0 ? `Strike the stones in the order they sang (${tr.inp}/${tr.seq ? tr.seq.length : 0})` : 'Listen to the shrine');
    if (st === 's3') { if (tr.open) return at(SITE[3], 'Wake the Winter Shrine'); if (toH(SITE[3]) > 14 && !tr.on) return at(SITE[3].front, 'Find the Winter Shrine by the western pond'); if (Q.E.some(e => e.trial && !e.dead)) return { text: 'Clear what the fire woke' }; const cold = braziers.filter(b => !b.lit); if (!cold.length && tr.lit === 4) { tr.open = true; return at(SITE[3], 'Wake the Winter Shrine'); } return at(cold[0] || SITE[3], `Light the four braziers (${4 - cold.length}/4)`); }
    if (st === 'bell') return tr.b ? { text: 'Dodge its fall, then strike. Ring your bell when it rears.' } : at(pool, 'Walk the frozen river to the pool');
    if (st === 'ring') return at(freed, 'Ring the Year Bell');
    if (LAND && st === 'done' && !bridged()) return S.buildings.some(b => b.kind === 'bridge') ? at(S.buildings.find(b => b.kind === 'bridge'), 'Help raise the bridge: strike the frame') : at(signAt, 'Cross the river: wade over, or raise a bridge at the carpenter\u2019s mark');
    return null;
  }
  // what the map shows: each mark has a kind (its picture), a name, and a line about it. `always` marks show even on unwalked ground.
  const marks = () => {
    const tint = (i) => `rgb(${P.ACCENT[KEYS[i]].map(v => Math.round(v * 255)).join()})`, out = [];
    SITE.forEach((p, i) => out.push({ id: 'shrine' + i, kind: 'shrine', x: p.x, z: p.z, c: T.awake[i] ? tint(i) : '#a3aaa6', always: true, label: `${NAME[i]} Shrine`, name: `The ${NAME[i]} Shrine`, note: T.awake[i] ? 'Its voice is awake. Rest here and your blossoms mend.' : 'Asleep. Its voice is waiting to be woken.' }));
    out.push({ id: 'keeper', kind: 'keeper', x: keeper.x, z: keeper.z, c: '#ffd98a', always: true, label: KEEPER, name: LAND ? `${KEEPER}, keeper of the lantern` : 'Old Toki, the Keeper', note: 'Counsel for the road, and a little trade.' });
    out.push({ id: 'bellhouse', kind: 'bellhouse', x: houseAt.x, z: houseAt.z, c: T.step === 'done' ? '#ffd98a' : '#8f9698', label: 'Bell house', name: 'The bell house', note: LAND ? 'The valley\u2019s own bell hangs here. Ring it if you like.' : T.step === 'done' ? 'The Year Bell hangs here again.' : 'It stands empty. The bell lies somewhere under the river.' });
    if (T.step === 'bell' || T.step === 'ring') out.push({ id: 'pool', kind: 'pool', x: pool.x, z: pool.z, c: '#cfe6f2', always: true, label: 'The pool', name: 'The pool in the river', note: 'The Year Bell lies here, and the Hush with it.' });
    if (T.step === 'cross' || (LAND && T.step === 'done' && !S.buildings.some(b => b.kind === 'bridge'))) out.push({ id: 'sign', kind: 'sign', x: signAt.x, z: signAt.z, c: '#e0c092', always: true, label: 'Carpenter\u2019s mark', name: 'The carpenter\u2019s mark', note: 'A bridge could stand here. Open Build mode from the menu to raise one.' });
    for (const d of Q.drops) if (d.pid != null && toH(d) < 22) out.push({ id: 'pearl' + d.pid, kind: 'pearl', x: d.x, z: d.z, c: '#dff3ff', always: true, name: 'A river pearl', note: 'Something pale glints here.' });
    for (const kn of knots) if (!kn.gone) out.push({ id: 'knot' + kn.id, kind: 'knot', x: kn.x, z: kn.z, c: '#8d6bb8', name: 'A hush-knot', note: 'A clenched fist of thorn. The staff will break it.' });
    if (pin) out.push({ id: 'pin', kind: 'pin', x: pin.x, z: pin.z, c: '#7fe3ff', always: true, label: 'Pointed out', name: 'Pointed out to you', note: 'Someone in the village marked this for you.' });
    if (T.errand && favourGot(T.errand) >= T.errand.n) for (const v of S.villagers) if (v.id === T.errand.by) out.push({ id: 'thanks', kind: 'person', x: v.x, z: v.z, c: '#b4ecae', always: true, label: v.name, name: v.name, note: 'Waiting to thank you for the favour.' });
    return out;
  };
  const safe = (x, z) => Q.towns?.safe(x, z) || Math.hypot(x - keeper.x, z - keeper.z) < 10 || SITE.some(s => Math.hypot(x - s.x, z - s.z) < 10) || S.buildings.some(b => b.done && b.kind === 'house' && Math.hypot(x - b.x, z - b.z) < 8);
  function journal() {
    const ch = LAND ? [[`Over the pass, into ${esc(LAND.name)}`, true], ['The far bank: a bridge', bridged()], [`${esc(KEEPER)}\u2019s blossom charm`, !!T.shop.charm], ['Every river pearl found', T.pearls.length >= 8], ['Every hush-knot broken', T.knots.length >= knots.length]]
      : [['The year that lost its way', T.step !== 'intro' && T.step !== 'knots'], ...CHAPTER.map((c, i) => [`${c}: the ${NAME[i]} Shrine`, !!T.awake[i]]), ['The far bank: a bridge', S.buildings.some(b => b.kind === 'bridge' && b.done)], ['The Year Bell', T.step === 'done']];
    const g = goal();
    const e = favour(), fav = e ? `<h3>A favour</h3><p>For ${e.who}: ${e.text} (${e.got} of ${e.n}).${e.done ? (S.villagers.some(o => o.id === e.by) ? ' Done: find them for your thanks.' : ' Done: anyone in the village will thank you for it.') : ''}</p>` : '';
    return `<h3>Now</h3><p>${g ? g.text : LAND ? `${esc(LAND.name)} is yours to build, wander and watch. Travellers come up the road, and the far road leads on.` : 'The year turns. The valley is yours to build, wander and watch, and the far road leads over the pass to others.'}</p>${fav}<h3>${LAND ? 'This valley' : 'The tale'}</h3><ul class="jl">${ch.map(([t, d]) => `<li class="${d ? 'd' : ''}">${t}</li>`).join('')}</ul>` +
      (unsaid ? unsaid.journalHTML() : '') + `<h3>Along the way</h3><p>Hush-knots broken ${T.knots.length} of ${knots.length} · still things laid to rest ${Q.stats.kills} · river pearls ${T.pearls.length} of 8</p>`;
  }
  function skip(quiet) {
    T.awake = [1, 1, 1, 1]; T.f.thorn = T.f.glass = 1; T.step = 'done'; tr = {}; H.lantern = H.bell = H.rings = true; H.dmg = 2; H.max = Math.max(H.max, 14); H.hp = H.max; Q.ice = 0; X.weather.lock = null;
    for (const e of Q.E) Q.kill(e, true); sync(); if (!quiet) toast('Story skipped. The valley keeps its own time: free play.'); X.persist();
  }
  // bring every prop in line with the saved state
  function sync() {
    shrines.forEach((s, i) => { s.tint = T.awake[i] ? null : [0.5, 0.5, 0.53, 0.7]; Q.retint(s); });
    for (const t of thorns) t.gone = !!T.f.thorn; glass.gone = !!T.f.glass; for (const k of knots) k.gone = T.knots.includes(k.id);
    for (const t of toros) t.lit = T.awake[1] ? 1e9 : 0; for (const b of braziers) b.lit = T.awake[3] ? 1 : 0; freed.hide = T.step !== 'ring'; placePearls();
    Q.ice = T.step !== 'done' && T.awake[3] ? 1 : 0;
  }
  function load(d, legacy) {
    unsaid?.load(d && d.unsaid); if (d) { for (const k of ['step', 'awake', 'knots', 'pearls', 'f', 'shop', 'respawn', 'errand']) if (d[k] != null) T[k] = d[k]; }
    else { if (!LAND) Q.after(1.4, () => U.card('Kawabe', 'The year that lost its way', 'A valley tale')); if (!legacy) { S.min = 540; S.hv = 9; } }    // a new tale begins mid-morning
    tr = {}; sync();
  }
  const respawnAt = () => (T.respawn ? SITE[T.respawn - 1].front : { x: keeperAt.x - 1.5, z: keeperAt.z - 1.5 });
  function reset() { tr = {}; for (const t of toros) if (!T.awake[1]) t.lit = 0; for (const b of braziers) if (!T.awake[3]) b.lit = 0; freed.hide = T.step !== 'ring'; }
  // the one thing only the Keeper sells: a charm that adds a blossom, once
  const charm = () => ({ price: 60, sold: !!T.shop.charm || H.max >= CAP, note: T.shop.charm ? 'You wear it already.' : H.max >= CAP ? 'You carry all the blossoms a wayfarer can.' : 'One more blossom of health, for good.', buy: () => { if (T.shop.charm || H.max >= CAP || H.mon < 60) return false; H.mon -= 60; T.shop.charm = 1; H.max += 2; H.hp = H.max; sound.sfx('item'); X.persist(); return true; } });
  return { step, goal, marks, safe, talk, journal, skip, load, reset, respawnAt, stage, pointOut, places, askFavour, favour, charm, bearing, pin: () => pin, save: () => ({ ...T, unsaid: unsaid?.save() }), unsaid, get tr() { return tr; }, chimes, toros, braziers, thorns, knots, freed,
    keeperName: KEEPER, get done() { return T.step === 'done'; }, wild: () => (T.step === 'done' ? S.nightF > 0.6 : T.step !== 'intro' && T.step !== 'knots' && !tr.on && !tr.boss),     /* once the bell rings, only night keeps a few echoes */
    bossBar: () => (tr.b && !tr.b.dead ? ['The Hush', tr.b.hp / tr.b.maxHp] : null), scene: () => (tr.b ? 'boss' : (S.season || 'Spring').toLowerCase()), T, SITE, pool, sign: signAt, keeperAt };
}
