// The adventure engine: a wayfarer you steer, a camera that follows, staff, lantern and bell,
// the still things that hunt you, pickups, effects, and the save. The tale itself lives in story.js.
import { createSwim } from './swim.js';
import { createGrip } from './grip.js';
import { createStorm } from './storm.js';
import { createDeath } from './death.js';
import { createAim } from './aim.js';
import { createHook } from './hook.js';
import { createRag } from './ragdoll.js';
import { createBoat } from './boat.js';
import { createSeabed } from './seabed.js';
import { OUT, N, WATER_Y, M, heightAt, riverDist, riverX } from './geo.js';
import * as P from './props.js';
import { FIG } from './people.js';
import { createPlayer, LAN_L } from './anim.js';
import { loadMoves } from './puppet.js';
import { createPack } from './items.js';
import { createBand } from './band.js';
import { createEyes } from './eyes.js';
import { createWonders, createMaker } from './wonders.js';
import { createMap } from './map.js';
import { createAtlas } from './atlas.js';
import { createSound } from './sound.js';
import { createPad } from './pad.js';
import { createHud } from './hud.js';
import { createStory } from './story.js';
import { createTalk } from './talk.js';
import { createMissions } from './missions.js';
import { createBlaze } from './blaze.js';
import { createWardrobe, MOODS } from './wardrobe.js';
import { createLands } from './lands.js';
import { createSites } from './sites.js';
import { createFoes } from './foes.js';
import { createStreet } from './street.js';
import { createAnimals } from './animals.js';
import { createRooms } from './rooms.js';
import { createHazards } from './hazards.js';
import { createWilds } from './wilds.js';
import { THINGS, KICKS } from './armory.js';
import { createMoves } from './moves.js';
import { createGinger } from './ginger.js';
import { createShura } from './shura.js';
import { createFolk } from './folk.js';
import { createCourting } from './courting.js';
import { createLegends } from './legends.js';
import { createVoice } from './voice.js';
import { createMusic } from './music.js';
import { createSteer } from './steer.js';
import { createFooting } from './footing.js';
import { createHorse } from './horse.js';
import { createGrowth } from './growth.js';
import { createBelfry } from './belfry.js';
import { createAir } from './wing.js';
import { createHamlets } from './hamlets.js';
import { createBeasts } from './beasts.js';
import { createHoldings } from './holdings.js';
import { createTowns } from './towns.js';
import { createCity } from './city.js';
import { createScenes } from './scenes.js';
import { createSaga } from './saga.js';
import { createCombat } from './combat.js';
import { createWheel } from './wheel.js';
import { createMountain } from './mountain.js';
import { createTracks } from './tracks.js';
import { createLandmarks } from './landmarks.js';
import { createMonastery } from './monastery.js';
import { createShips } from './ship.js';
import { createOrders } from './orders.js';
import { createPromises } from './promises.js';
import { createTeller } from './teller.js';
import { createRiding } from './riding.js';
import { createBodies } from './bodies.js';
import { createHabits } from './habits.js';
import { createVoyage } from './voyage.js';
import { createGates } from './gates.js';
import { beyondBy } from './beyond.js';
import { createTrades } from './trades.js';
import { createStable } from './stable.js';
import { createGear } from './gear.js';
import { createDuels } from './duels.js';
import { createCompany } from './company.js';
import { TEMPERS } from './weapons.js';
import { createCompanyPanel } from './companypanel.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = (a - b) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832; return d; };
const scaled = (m, sx, sy, sz) => { for (let i = 0; i < 3; i++) { m[i] *= sx; m[4 + i] *= sy; m[8 + i] *= sz; } return m; };
// a pitch about the X axis through height y: a forward roll, or a fall backwards
const pitchAbout = (y, a) => { const c = Math.cos(a), s = Math.sin(a), m = M.ident(); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; m[13] = y - y * c; m[14] = -y * s; return m; };
const SWING = [0.27, 0.27, 0.40];                                       // sweep, back-sweep, overhead finisher

export function createQuest(X) {
  const { R, S, cam, walkable, groundY, inbounds, toast, minds } = X;
  const sound = createSound();
  const Q = { X, sound, mode: 'adv', t: 0, stop: 0, shake: 0, cut: 0, ice: 0, things: [], E: [], drops: [], fx: [], seq: [], near: null, spawnT: 6, stats: { kills: 0 }, clamp, lerp, angDiff, scaled, pitchAbout };
  const U = Q.U = createHud({ sound, onPress: (a) => press(a), onMenu: (a) => menu(a) }); createPad(U, (a) => press(a));
  U.note = (text) => toast(text); U.keyTip = () => toast('Press H to see every key.');
  const mesh = Q.mesh = {};
  for (const [k, f] of Object.entries({ hero: () => P.buildHero(false), hero2: () => P.buildHero(true), wisp: P.buildWisp, hopper: P.buildHopper, still: P.buildStillOne, arc: P.buildArc, ring: P.buildRing, disc: P.buildDisc, puff: P.buildPuff, pillar: P.buildPillar, diamond: P.buildDiamond, coin: P.buildCoin, blossom: P.buildBlossom, pearl: P.buildPearl, shard: P.buildShard, arrow: P.buildArrow, star: P.buildStar, pot: P.buildPot, flutter: P.buildFlutter })) mesh[k] = R.mesh(f());
  const armed = {}, arms = () => (H.hand ? THINGS[H.hand.kind] : Q.pack.stats(H.weapon)), using = () => (H.st === 'attack' && H.w) || arms();                // what is in hand, as it now is: kind, grade and temper (js/weapons.js)
  // the wayfarer's figure with each arm in hand, made when first wielded (thrown things leave the staff where it was)
  const me = Q.me = X.cast.own('hero'), PLAIN = { heroLantern: true, heroBell: true }, outfit = () => (Q.gear ? Q.gear.outfit() : null);
  const who = { get mesh() { const W = Q.look2; return W && W.real() ? W.kit.body : me.mesh; } }, worn2 = () => { const W = Q.look2; return W && W.real() ? W.kit.layers() : null; };      // the lifelike body, when it is chosen and has come (js/kit.js)
  // the free ends of his hair hang back from where the head is going: a soft spring, in his own frame (js/gfx.js moves each card's tip by it)
  const HS = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, px: 0, py: 0, pz: 0, on: false };
  const swingHair = (dt, m) => { const px = m[12], py = m[13], pz = m[14], h = Math.min(dt, 1 / 30);
    if (h > 0) { let wx = (px - HS.px) / dt, wy = (py - HS.py) / dt, wz = (pz - HS.pz) / dt;
      if (!HS.on || Math.hypot(wx, wz) > 40) { wx = wy = wz = 0; HS.x = HS.y = HS.z = HS.vx = HS.vy = HS.vz = 0; HS.on = true; }      /* (carried somewhere else at once: no whip of it) */
      const c = Math.cos(H.yaw), s = Math.sin(H.yaw), tx = clamp(-(wx * c - wz * s) * 0.011, -0.09, 0.09), ty = clamp(-wy * 0.008, -0.05, 0.07), tz = clamp(-(wx * s + wz * c) * 0.011, -0.09, 0.09);
      for (const [a, v, t] of [['x', 'vx', tx], ['y', 'vy', ty], ['z', 'vz', tz]]) { HS[v] += ((t - HS[a]) * 90 - HS[v] * 11) * h; HS[a] += HS[v] * h; }
      HS.px = px; HS.py = py; HS.pz = pz; }
    H.obj.sway(HS.x, HS.y, HS.z, lively(dt)); };
  // and his face is never quite still: he blinks, his eyes go from one thing to another, and what he feels shows a little (docs/adr/0078)
  const LF = { next: 2, shut: 0, t: 9, twice: false, gx: 0, gy: 0, tx: 0, ty: 0, look: 0, smile: 0, brow: 0, out: new Float32Array(12) };
  const lively = (dt) => {
    const f = look2.kit.face, o = LF.out; if (!f) return null; const h = Math.min(dt, 0.1), own = MOODS[look2.K?.mood | 0] || MOODS[0];
    LF.next -= h; LF.t += h; if (LF.next <= 0) { LF.t = 0; LF.next = LF.twice ? 0.28 : 1.8 + Math.random() * 4.4; LF.twice = !LF.twice && Math.random() < 0.16; } const t = LF.t, shut = t < 0.07 ? t / 0.07 : t < 0.11 ? 1 : t < 0.26 ? 1 - (t - 0.11) / 0.15 : 0;
    LF.look -= h; if (LF.look <= 0) { LF.look = 0.5 + Math.random() * 1.9; const wide = U.lookOpen ? 0.05 : 0.20; LF.tx = (Math.random() - 0.5) * 2 * wide; LF.ty = (Math.random() - 0.55) * wide * 0.7; if (!U.lookOpen && Math.random() < 0.3) LF.tx = LF.ty = 0; }
    let ax = LF.tx, ay = LF.ty; if (U.lookOpen || Q.photo) { const p = pal0(), d = Math.atan2(Math.sin(cam.yaw - H.yaw - p), Math.cos(cam.yaw - H.yaw - p)); if (Math.abs(d) < 1.1) ax += clamp(d, -0.42, 0.42); } const k = Math.min(1, h * 26); LF.gx += (ax - LF.gx) * k; LF.gy += (ay - LF.gy) * k;
    const fight = H.st === 'attack' || H.guard, hurt = H.st === 'hurt' || H.st === 'down', sm = hurt ? -0.9 : fight ? -0.5 : own[0], br = hurt ? -1 : fight ? -0.9 : own[1], e = Math.min(1, h * 7); LF.smile += (sm - LF.smile) * e; LF.brow += (br - LF.brow) * e;
    o[0] = clamp(Math.max(shut, hurt ? 0.5 : fight ? 0.16 : own[2]) + Math.max(0, -LF.gy) * 0.5, 0, 1); o[1] = LF.smile; o[2] = LF.brow; o[3] = 0; o[4] = f[0]; o[5] = f[1]; o[6] = LF.gx; o[7] = LF.gy; o[8] = f[2]; o[9] = f[3]; o[10] = f[4]; o[11] = 0; if (window.__face) for (const q in window.__face) o[q] = window.__face[q]; return o; };
  const heroMesh = () => { const w = Q.air?.aloft || Q.swim?.on || Q.grip?.on || Q.hook?.hang() ? Q.pack.stats('fists') : arms(), own = H.hand ? H.hand.kind : w.made || (w.base === 'fists' ? 'fists' : null); if (own) return armed[own] || (armed[own] = X.cast.dress({ ...mesh.hero }, 'hero', { body: who, more: worn2, hold: PLAIN, outfit, made: own === 'fists' ? null : own, style: { idle: own === 'fists' ? 'stand' : 'stand' } }));
    const key = w.model ? `${w.model}/${w.len || 1}/${w.temper || ''}` : H.rings ? 'staff3' : 'staff'; return armed[key] || (armed[key] = X.cast.dress(w.model ? R.mesh(P.buildHero(false, w.model, { steel: w.steel, wlen: w.len })) : H.rings ? mesh.hero2 : mesh.hero, 'hero', { body: who, more: worn2, hold: w.model ? { weapon: w.model, steel: w.steel || undefined, wlen: w.len || 1, heroLantern: true, heroBell: true } : { staff: { rings: H.rings ? 3 : 1 }, heroLantern: true, heroBell: true }, outfit, style: { idle: 'stand' } })); };
  // what is in his hand, in a few plain words, and a figure for another traveller who holds that (js/company.js)
  Q.armSay = () => { const w = Q.air?.aloft || Q.swim?.on || Q.grip?.on ? Q.pack.stats('fists') : arms(), own = H.hand ? H.hand.kind : w.made || (w.base === 'fists' ? 'fists' : null); return own ? ['o', own] : w.model ? ['m', w.model, +(w.len || 1).toFixed(2), w.temper || 0] : ['r', H.rings ? 1 : 0]; };
  Q.mateMesh = (a, m) => { const st = a.model && a.temper ? TEMPERS[a.temper].steel || undefined : undefined, base = { body: m.body, outfit: () => m.fit, style: { idle: 'stand' } }; if (a.own) return X.cast.dress({ ...mesh.hero }, 'hero', { ...base, hold: PLAIN, made: a.own === 'fists' ? null : a.own }); return X.cast.dress({ ...(a.r ? mesh.hero2 : mesh.hero) }, 'hero', { ...base, hold: a.model ? { weapon: a.model, steel: st, wlen: a.len || 1, heroLantern: true, heroBell: true } : { staff: { rings: a.r ? 3 : 1 }, heroLantern: true, heroBell: true } }); };
  X.cast.dress(mesh.still, 'still', { hold: { staff: { long: true, col: [0.17, 0.16, 0.20] } }, style: { idle: 'idle', walk: 'walk_heavy', heavy: true } });
  // the still things: boulders that stand up, hollow robes, and thorn (js/../cast/golem.js, wraith.js, briar.js: made by tools/skeleton/beast.py)
  X.cast.dress(mesh.hopper, 'golem', { style: { idle: 'guard', walk: 'walk_heavy', heavy: true } }); X.cast.dress(mesh.wisp, 'wraith', { style: { idle: 'idle' } });
  Q.briar = () => mesh.briar || (mesh.briar = X.cast.dress(R.mesh(P.buildKnot()), 'briar', { style: { idle: 'guard', walk: 'walk_heavy' } }));
  Q.bodyReady = Promise.all([me.ready.then(b => { if (b) Q.look2?.paint(); return b; }), loadMoves()]).then(([b]) => !!b, () => false); R.api.ground = (x, z) => Q.floorY(x, z);
  const whole = () => !!heroMesh().as.body;                               // he has his own body, and a skeleton to move it (js/cast.js)
  const pool = [], getObj = () => pool.pop() || R.object(), freeObj = (o) => { if (o) pool.push(o); };

  const H = Q.H = { x: X.road.x, z: X.road.z - 1.5, y: 0, yaw: Math.PI, vx: 0, vz: 0, hp: 6, max: 6, mon: 0, dmg: 1, lantern: false, bell: false, rings: false,
    st: 'free', t: 0, dur: 0, combo: 0, comboT: 0, queued: false, hitDone: false, lunge: 0, inv: 0, phase: 0, amp: 0, cdL: 0, cdN: 0, cdR: 0, cdA: 0, lit: 0, stepT: 0, kx: 0, kz: 0, item: '', obj: R.object() };
  const look2 = Q.look2 = createWardrobe(Q);
  const view = { dist: innerWidth < innerHeight ? 17 : 14.5, pitch: 0.66, gaze: 0 }; let lift = 0, told = false;

  // ---------------------------------------------------------------- ground rules
  // in the story's winter the water is a road, and drifted snow lets you down the low banks to it
  const cellOK = (x, z) => { const i = Math.floor(x), j = Math.floor(z); return walkable(i, j) || (Q.ice > 0.6 && !X.solid(i, j) && riverDist(i + 0.5, j + 0.5) < 8); };
  const canStand = Q.canStand = (x, z, r = 0.3) => (Q.ice > 0.6 || (x > 0 && z > 0 && x < N && z < N) || groundY(x, z) > WATER_Y - 1.25) && cellOK(x, z) && cellOK(x + r, z) && cellOK(x - r, z) && cellOK(x, z + r) && cellOK(x, z - r);
  // the wayfarer goes where others do not: through water, up any bank or hill, and out past the last field into the country beyond, which has no edge. Only trees, walls and boulders stand in the way
  const sq = (i, j) => i * 1048576 + j;      // one number for a square, unlike any other however far out it lies
  const outer = new Set(); for (const b of X.blockers) for (let j = Math.floor(b.z - b.r); j <= Math.floor(b.z + b.r); j++) for (let i = Math.floor(b.x - b.r); i <= Math.floor(b.x + b.r); i++) if (i < 1 || j < 1 || i > N - 2 || j > N - 2) outer.add(sq(i, j));
  const heroCell = (x, z) => { const i = Math.floor(x), j = Math.floor(z); return Q.air?.perch(x, z) || walkable(i, j) || (i < 1 || j < 1 || i > N - 2 || j > N - 2 ? !outer.has(sq(i, j)) : !X.solid(i, j)); };
  const heroStand = Q.heroStand = (x, z, r = 0.3) => Q.room ? Q.rooms.can(x, z, r) : heroCell(x, z) && heroCell(x + r, z) && heroCell(x - r, z) && heroCell(x, z + r) && heroCell(x, z - r);
  Q.decks = [];                                                         // floors that stand above the ground: { x, z, hw, hd, y }
  const floorY = Q.floorY = (x, z) => { if (Q.room) return Q.room.y; let g = groundY(x, z); for (const d of Q.decks) if (d.on) { if (d.on(x, z)) { const y = d.yAt(x, z); if (y > g) g = y; } } else if (Math.abs(x - d.x) < d.hw && Math.abs(z - d.z) < d.hd && d.y > g) g = d.y; const s = Q.air?.floor(x, z); if (s != null) return s; const c = Q.city?.floor(x, z); if (c != null) return c; return Q.ice > 0.6 ? Math.max(g, WATER_Y + 0.03) : g; };
  // stones by the four-metre square, so that a step asks only about the ones beside it
  const quarry = new Map(), none = []; for (const c of X.rocks) for (let i = Math.floor((c.x - c.rr - 0.5) / 4); i <= Math.floor((c.x + c.rr + 0.5) / 4); i++) for (let j = Math.floor((c.z - c.rr - 0.5) / 4); j <= Math.floor((c.z + c.rr + 0.5) / 4); j++) { const k = sq(i, j), L = quarry.get(k); if (L) L.push(c); else quarry.set(k, [c]); }
  const beside = Q.stonesNear = (x, z) => quarry.get(sq(Math.floor(x / 4), Math.floor(z / 4))) || none;
  // trunks and boulders of the country beyond come and go with its squares (js/roam.js): a square of four paces is numbered so that it holds far from home too
  const squaresOf = (c, fn) => { for (let i = Math.floor((c.x - c.rr - 0.5) / 4); i <= Math.floor((c.x + c.rr + 0.5) / 4); i++) for (let j = Math.floor((c.z - c.rr - 0.5) / 4); j <= Math.floor((c.z + c.rr + 0.5) / 4); j++) fn(sq(i, j)); };
  Q.quarry = { add(list) { for (const c of list) squaresOf(c, (k) => { const L = quarry.get(k); if (L) L.push(c); else quarry.set(k, [c]); }); }, remove(list) { const gone = new Set(list); for (const c of list) squaresOf(c, (k) => { const L = quarry.get(k); if (!L) return; const left = L.filter(q => !gone.has(q)); if (left.length) quarry.set(k, left); else quarry.delete(k); }); } };
  function moveBody(b, dx, dz, r = 0.3) {                               // slide along whatever blocks the way
    const x0 = b.x, z0 = b.z;
    let ok = b === H || b.bold ? heroStand : canStand;
    if (b === H && !Q.room && X.beyond?.weight(x0, z0) > 0 && !(Q.city?.near(x0, z0) && H.y > Q.city.y + 1)) {      // out in the mountains a face of rock is not walked up (it can always be gone down); keep pushing at it and he clambers, slowly, so that nothing walls him in
      const y0 = floorY(x0, z0), s = Math.hypot(dx, dz), ahead = s > 1e-4 ? (floorY(x0 + dx / s * 0.4, z0 + dz / s * 0.4) - y0) / 0.4 : 0;
      H.push = ahead > 1.8 && !H.ride ? Math.min(1.1, (H.push || 0) + s / 4) : Math.max(0, (H.push || 0) - s / 3);
      if (H.push > 0.6) { const slow = Math.max(0.2, Math.min(0.5, 1.1 / Math.max(1, ahead))); dx *= slow; dz *= slow; } else ok = (x, z, rr) => heroStand(x, z, rr) && floorY(x, z) - y0 <= Math.hypot(x - x0, z - z0) * 1.8 + 0.04;
    }
    if (ok(b.x + dx, b.z + dz, r)) { b.x += dx; b.z += dz; } else if (ok(b.x + dx, b.z, r)) b.x += dx; else if (ok(b.x, b.z + dz, r)) b.z += dz;
    if (b === H && Math.hypot(b.x - x0, b.z - z0) < 0.3 * Math.hypot(dx, dz)) {      // head on into a trunk or a rock: he shoulders round it, to whichever side gives way
      const s = Math.hypot(dx, dz), px = -dz / (s || 1), pz = dx / (s || 1); for (const k of [0.6, -0.6, 1.2, -1.2]) if (ok(b.x + dx / s * 0.35 + px * k, b.z + dz / s * 0.35 + pz * k, r)) { const nx = b.x + Math.sign(k) * px * s * 0.8, nz = b.z + Math.sign(k) * pz * s * 0.8; if (ok(nx, nz, r)) { b.x = nx; b.z = nz; break; } }
    }
    if (Q.room && b === H) return; if (b === H && Q.city?.near(b.x, b.z, 8)) Q.city.push(b, r); const up = b === H ? (H.ride ? H.ride.lv != null && H.ride.hop : H.hop ? H.high : 0) : 0;      // (how far off the ground: a leap goes over what is low)
    for (const t of Q.things) if (t.r && !t.gone && !t.hide && t.own !== b && !(up > 0.45 && (t.fence || t.r < 0.75))) pushOut(b, t.x, t.z, t.r + r, r);
    const x1 = b.x, z1 = b.z; let k = null; for (const c of beside(b.x, b.z)) { if (up > 0.5 && c.rr < 1.5) continue; const m = c.rr + r * 0.6, d = Math.hypot(b.x - c.x, b.z - c.z); if (d >= m) continue; pushOut(b, c.x, c.z, m, r); if (Math.hypot(b.x - c.x, b.z - c.z) < Math.min(m - 0.02, Math.hypot(x0 - c.x, z0 - c.z))) k = c; }          // boulders, and the stones in the river, are round, whatever the grid says
    if (k && (x1 !== x0 || z1 !== z0)) { b.x = x0; b.z = z0; }                   // nowhere to be pushed to: then he is stopped
    if (b.aboard) Q.ship.rail(b, x0, z0);
  }
  Q.moveBody = moveBody;
  function pushOut(b, cx, cz, m, r) { const ox = b.x - cx, oz = b.z - cz, d = Math.hypot(ox, oz); if (d < m && d > 1e-4) { const nx = cx + ox / d * m, nz = cz + oz / d * m; if ((b === H || b.bold ? heroStand : canStand)(nx, nz, r)) { b.x = nx; b.z = nz; } } }
  const moveYaw = (mx, my) => { const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw); return Math.atan2(cy * mx - sy * my, -sy * mx - cy * my); };

  // ---------------------------------------------------------------- effects and pickups
  function addFx(kind, o) { if (Q.fx.length < 90) Q.fx.push({ kind, t: -(o.delay || 0), obj: getObj(), ...o }); }
  function burst(x, y, z, n, col, sp) { if (X.level() > 1) { X.R.emit({ x, y, z, n: Math.min(60, n * 3), col, speed: sp * 0.8, size: 1 }); return; } for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(); addFx('puff', { x, y, z, vx: Math.cos(a) * sp * (0.4 + u), vz: Math.sin(a) * sp * (0.4 + u), vy: 1 + Math.random() * sp, life: 0.35 + Math.random() * 0.3, s: 0.06 + Math.random() * 0.07, col }); } }
  Q.fxAdd = addFx; Q.burst = burst;
  function drawFx(dt, blended) {
    for (const f of Q.fx) {
      f.t += dt; if (f.t < 0) continue; let u = f.t / f.life, go = dt; if (u >= 1 && f.kind === 'arrow' && !f.last) { f.last = true; go = Math.max(0, f.life - f.t + dt); u = 1; }      // (what flies covers its whole way, however long the last frame took)
      if (u >= 1 && !f.last || f.done) { f.gone = true; f.onEnd?.(f, false); continue; }
      let m, a = 1 - u, ms, col = f.col || [1, 1, 1];
      if (f.kind === 'arc') { ms = mesh.arc; m = scaled(M.trs(f.x, f.y, f.z, f.yaw), (f.flip ? -1 : 1) * f.s, 1, f.s); a = (1 - u) * (1 - u) * 0.5; if (!f.col) col = null; }
      else if (f.kind === 'slash') { ms = mesh.diamond; const g = Math.min(1, 0.35 + u * 3), cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), ca = Math.cos(f.ang), sa = Math.sin(f.ang), len = f.s * g, th = f.th * (1 - u * 0.7) / 0.6; a = 1 - u * u;      // a streak of light lying across the view
        m = M.ident(); m[0] = -cy * sa * th; m[1] = ca * th; m[2] = sy * sa * th; m[4] = cy * ca * len; m[5] = sa * len; m[6] = -sy * ca * len; m[8] = sy * th; m[10] = cy * th; m[12] = f.x; m[13] = f.y; m[14] = f.z; }
      else if (f.kind === 'leaf') { ms = mesh.diamond; if (f.y > f.floor) { f.y -= (0.7 + 0.25 * Math.sin(f.t * 3 + f.seed)) * dt; f.x += Math.sin(f.t * 2.1 + f.seed) * 0.8 * dt; f.z += Math.cos(f.t * 1.6 + f.seed) * 0.6 * dt; f.turn = f.t * 3.4 + f.seed; } m = scaled(M.trs(f.x, f.y, f.z, f.turn || 0), 0.42, 0.04, 0.22); a = Math.min(1, (1 - u) * 3); }
      else if (f.kind === 'ring') { ms = mesh.ring; const r = lerp(f.r0, f.r1, 1 - (1 - u) * (1 - u)); m = scaled(M.trs(f.x, f.y, f.z, 0), r, 1, r); a = (1 - u) * (f.a || 0.8); }
      else if (f.kind === 'puff') { ms = mesh.puff; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.vy -= (f.g ?? 9) * dt; const s = f.s * (1 - u * 0.6); m = scaled(M.trs(f.x, f.y, f.z, 0), s, s, s); }
      else if (f.kind === 'arrow') {                                    // an arrow or a thrown star flies until it meets something; a fire pot goes up and over, and bursts where it comes down
        ms = f.ms || (f.pot ? mesh.pot : f.star ? mesh.star : mesh.arrow); a = 1; col = null; let hit = false; const legs = f.pot ? 1 : Math.min(12, Math.ceil(Math.hypot(f.vx, f.vz) * go / 0.35)) || 1, wall = () => !f.pot && X.solid(Math.floor(f.x), Math.floor(f.z)) && !heroStand(f.x, f.z);      // (in short legs: at a low frame rate one step would carry it clean over a foe)
        f.y = Math.max(f.y, heightAt(f.x, f.z) + 1.0);                  // it skims rising ground
        m = f.spin ? M.mul(M.trs(f.x, f.y + Math.sin(Math.min(1, u) * 3.1416) * 0.7 - u * 0.4, f.z, f.yaw), pitchAbout(0.1, f.t * 15)) : f.pot ? M.trs(f.x, f.y + Math.sin(Math.min(1, u) * 3.1416) * 2.4 - u * 0.8, f.z, Q.t * 9) : f.star ? M.trs(f.x, f.y, f.z, Q.t * 26) : M.trs(f.x, f.y, f.z, f.yaw);
        if (f.last) f.done = true;
        if (f.pot) { f.x += f.vx * go; f.z += f.vz * go; hit = u > 0.93; }
        else for (let leg = 0; leg < legs && !hit; leg++) { f.x += f.vx * go / legs; f.z += f.vz * go / legs; for (const e of Q.E) if (!e.dead && Math.hypot(e.x - f.x, e.z - f.z) < (e.rad || 0.4) + 0.35) { hurtEnemy(e, f.dmg, f.kb, !!f.spin, f.w); if (f.stun && !e.dead) e.stun = Math.max(e.stun || 0, f.stun); f.met = e; hit = true; break; }
          if (!hit) for (const v of S.villagers) if (!v.fall && !Q.street.indoors(v) && Math.hypot(v.x - f.x, v.z - f.z) < 0.55) { hit = Q.street.strike(v, f.dmg); break; }
          if (!hit) for (const t of Q.things) if (t.hit && !t.gone && !t.hide && Math.hypot(t.x - f.x, t.z - f.z) < (t.hr || 0.5) + 0.25 && t.hit(t, f.dmg) !== false) { hit = true; break; } if (wall()) break; }
        if (hit || wall()) {      // (a cell with a trunk in it is mostly air: what flies stops only where a walker would have to)
          f.gone = true; if (f.onEnd) f.onEnd(f, hit); else if (f.pot) blast(f); else if (!hit) burst(f.x, f.y, f.z, 3, [0.9, 0.8, 0.6], 1.5); continue; }
      }
      else if (f.kind === 'pillar') { ms = mesh.pillar; const w = f.w * (0.35 + 0.65 * Math.sin(Math.min(1, u * 4) * 1.5708)); m = scaled(M.trs(f.x, f.y, f.z, 0), w, f.h, w); a = Math.sin(u * 3.1416) * (f.a || 0.6); }
      else { ms = mesh.disc; const r = lerp(f.r0, f.r1, u); m = scaled(M.trs(f.x, f.y, f.z, 0), r, 1, r); a = (f.a ?? 0.35) * Math.min(1, (1 - u) * 6); }
      f.obj.set(m, col ? [col[0], col[1], col[2], 1] : null, a);
      blended.push({ mesh: ms, obj: f.obj, count: ms.count });
    }
    Q.fx = Q.fx.filter(f => { if (f.gone) freeObj(f.obj); return !f.gone; });
  }
  function blast(f) {                                                   // a fire pot comes down: everything near is thrown back and set alight
    const y = heightAt(f.x, f.z); Q.blaze.at(f.x, f.z, 1.7); sound.sfx('slam'); sound.sfx('burn'); Q.shake = Math.max(Q.shake, 0.22);
    addFx('ring', { x: f.x, y: y + 0.15, z: f.z, life: 0.45, r0: 0.3, r1: f.pot, col: [2.0, 1.0, 0.3] }); addFx('pillar', { x: f.x, y, z: f.z, w: 1.1, h: 2.6, life: 0.7, col: [1.9, 0.9, 0.3], a: 0.55 }); burst(f.x, y + 0.5, f.z, 16, [1.9, 0.95, 0.3], 5);
    for (const e of Q.E.slice()) if (!e.dead && Math.hypot(e.x - f.x, e.z - f.z) < f.pot + (e.rad || 0.4)) hurtEnemy(e, f.dmg, f.kb, false, f.w, f);
    for (const t of Q.things) { if (t.gone || t.hide) continue; const d = Math.hypot(t.x - f.x, t.z - f.z); if (t.hit && d < f.pot + (t.hr || 0.5)) t.hit(t, f.dmg); if (t.flare && d < f.pot + 1) t.flare(t); }      // (fire is fire: it kindles what a lantern would)
  }
  Q.drop = (kind, x, z, o = {}) => { const a = Math.random() * 6.28, v = o.fixed ? 0 : 1.5 + Math.random() * 2; const d = { kind, x, z, y: floorY(x, z), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: o.fixed ? 0 : 4 + Math.random() * 2, h: o.fixed ? 0 : 0.6, t: 0, obj: getObj(), ...o }; Q.drops.push(d); return d; };
  function stepDrops(dt) {
    for (const d of Q.drops) {
      d.t += dt;
      if (d.h > 0 || d.vy > 0) { d.h += d.vy * dt; d.vy -= 16 * dt; d.x += d.vx * dt; d.z += d.vz * dt; if (d.h <= 0) { d.h = 0; d.vy = d.vx = d.vz = 0; d.y = floorY(d.x, d.z); } }
      const dx = H.x - d.x, dz = H.z - d.z, dist = Math.hypot(dx, dz) || 1;
      if (!d.fixed && d.t > 0.35 && dist < 3.4) { d.x += dx / dist * dt * 9; d.z += dz / dist * dt * 9; d.y = floorY(d.x, d.z); }
      if (d.t > 0.3 && dist < (d.fixed ? 1.1 : 0.8) && H.st !== 'dead') {
        d.gone = true;
        if (d.kind === 'coin') { H.mon += d.n || 1; sound.sfx('coin'); } else if (d.kind === 'blossom') { H.hp = Math.min(H.max, H.hp + 2); sound.sfx('heal'); } else if (d.kind === 'shard') { if (Q.pack.add('shard', 1, true) && Q.pack.count('shard') === 1) toast('A hush shard, into your pack. ' + Q.story.keeperName + ' pays for these.'); sound.sfx('coin'); } else d.take?.(d);
      }
      if (!d.fixed && d.t > 30) d.gone = true;
    }
    Q.drops = Q.drops.filter(d => { if (d.gone) freeObj(d.obj); return !d.gone; });
  }
  function drawDrops(opaque) {
    for (const d of Q.drops) {
      if ((d.x - cam.tx) ** 2 + (d.z - cam.tz) ** 2 > 3600) continue;
      const ms = mesh[d.kind], bob = d.h > 0 ? d.h : 0.5 + Math.sin(Q.t * 3 + d.x) * 0.1, s = d.kind === 'pearl' ? 1.3 : 1.15;
      d.obj.set(scaled(M.trs(d.x, d.y + bob, d.z, Q.t * 3 + d.x), s, s, s), d.t > 26 && Math.floor(Q.t * 8) % 2 ? [0, 0, 0, 0.6] : null);
      opaque.push({ mesh: ms, obj: d.obj, count: ms.count, noShadow: true });
    }
  }

  // ---------------------------------------------------------------- the wayfarer
  function press(a) {
    sound.ensure();
    if (a === 'menu' && U.atlasOpen) return Q.atlas.show(false);
    if (a === 'menu') return menu(U.paused ? 'close' : 'open');
    if (a === 'map') { if (U.atlasOpen) return Q.atlas.show(false); if (U.dlg || Q.mode !== 'adv' || Q.cut > 0 || H.st === 'dead' || U.lookOpen || U.musicOpen) return; if (Q.atlas.show(true) === false) menu('journal'); return; }
    if (a === 'journal') return menu(U.journalOpen ? 'close' : 'journal');
    if (a === 'build') return menu('build');
    if (a === 'say') return Q.company.speak(true);
    if (a === 'eyes') return Q.eyes.open(); if (a === 'tell') return Q.orders.press(); if (a === 'h' && !U.dlg && Q.orders.whistle()) return;
    if (a === 'help') return menu(U.helpOpen ? 'close' : 'help');
    if (U.dlg) { if (a === 'a' || a === 'jump') U.advance(); return; }
    if (H.st === 'dead' && (a === 'a' || a === 'jump') && Q.death.on?.asked) return Q.death.choose(0); if (H.st === 'limp') { if (a === 'wing' && Q.death.rag && H.y > floorY(H.x, H.z) + 2.5 && Q.air.own) { const r = Q.death.rag; Q.death.save2?.(); H.hop = true; H.hopT = 1; H.vy = -6; H.st = 'free'; H.high = H.y - floorY(H.x, H.z); Q.air.wing(); } return; }
    if (U.paused || Q.mode !== 'adv' || Q.cut > 0 || H.st === 'dead') return;
    if (a === 'wheel') { if (H.hand) a = 'x'; else { Q.wheel.show('arms'); return; } }
    if (Q.ship.press(a)) return; if (Q.gates.press(a)) return;
    if (Q.boat.on && a !== 'a') { if (a === 'jump') Q.boat.leave(); return; } if (Q.air.aloft && a === 'jump') a = 'a'; if (Q.air.aloft && Q.air.press(a)) return; if (Q.swim.on) { if (a === 'jump') { if (!Q.swim.climb() && !Q.swim.under) Q.grip.haul(); return; } if (a === 'b' || a === 'k' || a === 'g' || a === 'wing' || a === 'eagle' || a === 'l' || a === 'n') return; if (a === 'a' && !Q.near) return Q.swim.surge(); } if (Q.hook.press(a)) return; if (a === 'hook') return Q.hook.throw(); if (a === 'arrow') return Q.aim.next(); if (Q.aim.on && a !== 'jump') { if (a === 'b' || a === 'g') Q.aim.stop(); return; } if (Q.grip.on && Q.grip.press(a)) return; if (a === 'jump') return leap(); if (a === 'wing') return Q.air.wing(); if (a === 'eagle') return Q.air.call();
    if ((a === 'a' || a === 'k') && Q.combat.finish()) return;
    if (Q.moves.press(a)) return;
    if (a === 'a') { const it = Q.near; if (it && H.st === 'free' && !Q.room && !Q.boat.on && !Q.swim.on) Q.press1 = { t: 0, it }; else if (it && H.st === 'free') { U.held.a = false; it.use.act(it); } else if (it && H.st === 'free' && H.guard && !it.use.quiet) attack(); else attack(); }
    else if (a === 'h') Q.horse.call(); else if (a === 'k' && H.ride) Q.horse.kick(); else if (a === 'b' && H.ride) Q.horse.down(); else if (a === 'k') kick(); else if (a === 'x') { if (H.hand) Q.wilds.throw(); else if (H.st === 'free' && Q.pack.swap(1)) X.persist(); } else if (a === 'z') { if (H.st === 'free' && !Q.wilds.drop() && Q.pack.swap(-1)) X.persist(); } else if (/^w\d$/.test(a)) { const id = Q.pack.owned()[+a[1]]; if (id && H.st === 'free' && !H.hand && Q.pack.wield(id)) X.persist(); }
    else if (a === 'b') roll(); else if (a === 'l') flare(); else if (a === 'n') ring(); else if (a === 'q') { if (Q.pack.use(Q.pack.quick)) X.persist(); }
  }
  Q.press = press;
  function attack() {
    if (H.st === 'attack') { if (H.t > H.dur * 0.18 && !H.queued?.acts) H.queued = 'a'; return; }
    if (H.st === 'roll') { H.rush = true; return; }                       // out of a roll, straight into them
    if (H.st === 'free' && H.guard) return heavy();
    if (H.st === 'free' && Q.aim.begin()) return;
    if (H.st === 'free') { startSwing(H.comboT > 0 ? (H.combo + 1) % 3 : 0); Q.moves.arm('a'); }
  }
  function kick() { if (H.st === 'attack') { if (H.t > H.dur * 0.18 && !H.queued?.acts) H.queued = 'k'; return; } if (H.st === 'free' && !(H.deep > 0.5)) { startSwing(H.comboT > 0 && H.w === KICKS ? (H.combo + 1) % 3 : 0, KICKS); Q.moves.arm('k'); } }
  // from behind the guard, everything at once: slow, and it goes through anything
  const heavies = new Map(); function heavy() {
    const b = arms(); let w = heavies.get(b); if (!w) heavies.set(b, w = { ...b, acts: b.shot ? b.acts : b.base === 'fists' ? ['kick2', 'kick2', 'kick2'] : b.thrust && b.model ? b.acts : ['heavy', 'heavy', 'heavy'], dur: [0, 0, Math.max(0.72, b.dur[2] * 1.55)], reach: b.reach.map(v => v * 1.08), add: [0, 0, 3 + b.add[2] * 2], kb: b.kb.map(v => v * 1.7), crush: true, trip: [0, 0, 0.9], shake: 0.26, hitAt: 0.40, chop: (b.chop || 0.6) * 2, heavy: true });
    Q.burst(H.x, H.y + 1.5, H.z, 6, [1.9, 1.6, 0.8], 2); sound.sfx('charge'); startSwing(2, w);
  }
  Q.fightKit = { kick, heavy, using, arms, kicks: KICKS, start: (k, w) => startSwing(k, w) };
  Q.combat = createCombat(Q);
  Q.moves = createMoves({ H, U, sound, arms, kicks: KICKS, swing: (k, w) => startSwing(k, w), burst: (...a) => burst(...a), ring: (o) => addFx('ring', o), blocked: () => !!U.dlg || Q.cut > 0 || U.paused || Q.mode !== 'adv' || !!Q.room || Q.air.aloft || Q.swim?.on || Q.grip?.on || Q.hook?.run || Q.aim?.on || (H.deep || 0) > 0.6, began: (id) => Q.storm?.moved(id) });
  const slideMove = () => ({ ...KICKS, heavy: true, acts: ['kick3', 'kick3', 'kick3'], dur: [0.55, 0.55, 0.55], reach: KICKS.reach.map(v => v * 1.2), arc: [2.4, 2.4, 2.4], add: [1, 1, 1], trip: [1.7, 1.7, 1.7], lunge: 7.5, hitAt: 0.4 });
  const quake = (r) => { for (const d of [0, 0.12]) addFx('ring', { x: H.x, y: floorY(H.x, H.z) + 0.12, z: H.z, life: 0.55, delay: d, r0: 0.5, r1: r, col: [1.7, 1.3, 0.8], a: 0.5 }); if (!Q.room) dust(10, 0.18); sound.sfx('slam'); };
  function startSwing(k, move, rush) {
    const w = move || arms(); H.w = w; H.guard = false; H.st = 'attack'; H.combo = k; H.t = 0; H.dur = w.dur[k]; H.queued = false; H.hitDone = false; H.hitN = 0; H.comboT = 0;
    let best = null, bd = w.aim || Math.max(4.2, w.reach[k] + 1.6);       // face the nearest thing worth hitting
    if (!Q.room) for (const e of Q.E) { if (e.dead) continue; const d = Math.hypot(e.x - H.x, e.z - H.z) - (e.rad || 0.4); if (d < bd) { bd = d; best = e; } }
    if (!best && !Q.room) for (const t of Q.things) if (t.hit && !t.gone && !t.hide) { const d = Math.hypot(t.x - H.x, t.z - H.z) - (t.hr || 0.5); if (d < 2.4 && d < bd) { bd = d; best = t; } }
    if (!best && !Q.room) best = Q.wilds.treeNear(2.3);
    if (best) H.yaw = Math.atan2(best.x - H.x, best.z - H.z); else { const [mx, my] = U.move(); if (mx || my) H.yaw = moveYaw(mx, my); }
    H.lunge = rush ? 2.2 : w.shot || (best && bd < 1.2) ? 0 : 1;
    sound.sfx('swing', k); if (!w.shot && !w.thrust) addFx('arc', { x: H.x + Math.sin(H.yaw) * 0.2, y: H.y + (k === 2 ? 1.3 : 1.0), z: H.z + Math.cos(H.yaw) * 0.2, yaw: H.yaw, life: 0.22, delay: w.dur[k] * 0.22, s: (k === 2 ? 1.25 : 1) * w.reach[k] / (k === 2 ? 2.75 : 2.4), flip: k === 1, col: w.arcCol || undefined });
  }
  function swingHit() {
    const k = H.combo, w = H.w || arms(), reach = w.reach[k] + (H.ride ? 0.9 : 0) + Q.path.reach(), arc = H.ride ? Math.max(w.arc[k], 2.9) : w.arc[k], open = H.riposte > 0; let dmg = (w === KICKS ? Math.max(1, H.dmg - 1) : H.dmg) + w.add[k] + (H.fire > 0 || H.brave > 0 ? 1 : 0) + (H.ride && H.ride.v > 6 ? 1 : 0) + (H.hop && H.high > 0.35 ? 1 : 0) + (Q.gear.trait('fierce') ? 1 : 0), any = false; dmg = Q.path.blow(dmg, k); if (open) { dmg = Math.round(dmg * Q.path.answer()); }      // (a blow turned aside in time leaves them open for a moment)
    if (w.fin) return Q.combat.land(w);
    if (w.shot) {                                                       // something is loosed instead: an arrow, thrown stars (three on the third beat), or a fire pot
      const sh = w.shot, n = sh.fan && k === 2 ? sh.fan : 1; let far = sh.range;
      if (sh.pot) { far = sh.range * 0.8; let bd = sh.range + 1; for (const e of Q.E) { if (e.dead) continue; const dx = e.x - H.x, dz = e.z - H.z, d = Math.hypot(dx, dz); if (d < bd && Math.abs(angDiff(Math.atan2(dx, dz), H.yaw)) < 0.5) { bd = d; far = clamp(d, 2.5, sh.range); } } }      // a pot is thrown to land on what you face
      for (let i = 0; i < n; i++) { const yaw = H.yaw + (i - (n - 1) / 2) * 0.2, sx = Math.sin(yaw), sz = Math.cos(yaw);
        addFx('arrow', { x: H.x + sx * 0.5, y: H.y + (sh.pot ? 1.2 : 1.45), z: H.z + sz * 0.5, yaw, vx: sx * sh.speed, vz: sz * sh.speed, life: far / sh.speed, dmg, kb: w.kb[k], w, star: sh.star, pot: sh.pot ? sh.blast : 0 }); }
      sound.sfx('swing', 2); return;
    }
    const inArc = (x, z, r) => { const dx = x - H.x, dz = z - H.z, d = Math.hypot(dx, dz); return d - r < reach && (d < 1 || Math.abs(angDiff(Math.atan2(dx, dz), H.yaw)) < arc); };
    if (Q.room) { if (Q.street.sweep(inArc, dmg)) { Q.stop = 0.055; Q.shake = Math.max(Q.shake, 0.1); } return; }
    for (const e of Q.E) if (!e.dead && inArc(e.x, e.z, e.rad || 0.4)) { hurtEnemy(e, dmg, w.kb[k], w.crush || open, w); any = true; if (!e.dead && w.trip && w.trip[k] && !e.boss) { e.stun = Math.max(e.stun || 0, w.trip[k]); burst(e.x, e.y + 0.3, e.z, 5, DUST, 2.4); } if (!e.dead && w.bleed) e.bleed = Math.max(e.bleed || 0, w.bleed * 1.05); }
    if (any && open) { H.riposte = 0; Q.stop = 0.1; sound.sfx('slam'); }
    if (any && w === KICKS) sound.sfx('thump'); if (any && H.hand && w !== KICKS) Q.wilds.wear();
    for (const t of Q.things) if (t.hit && !t.gone && !t.hide && inArc(t.x, t.z, t.hr || 0.5) && t.hit(t, dmg) !== false) any = true;
    if (!any && !w.round && (Q.rough || !Q.E.some(e => !e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 7)) && Q.street.sweep(inArc, dmg)) any = true;      // nobody is struck by accident in the middle of a fight, or while something else takes the blow
    if (!any && w !== KICKS && (H.hand?.kind === 'torch' || w.temper === 'ember') && Q.blaze.touch(inArc)) any = true;
    if (!any && Q.wilds.chop(inArc, w.chop ?? (w.add[k] ? 1.4 : 1))) { any = true; if (H.hand && w !== KICKS) Q.wilds.wear(); }
    if (X.strikeSite(H.x, H.z)) { any = true; sound.sfx('build'); burst(H.x + Math.sin(H.yaw) * 1.4, H.y + 1, H.z + Math.cos(H.yaw) * 1.4, 4, [1.4, 1.1, 0.6], 2.5); }
    if (any) { Q.stop = Math.max(Q.stop, w.heavy || w.crush ? 0.11 : k === 2 ? 0.09 : 0.06); Q.shake = Math.max(Q.shake, w.shake || 0, k === 2 ? 0.24 : 0.1); }
  }
  // w: the arm that did it, if one did (its temper and tricks apply); from: where the blow came from, if not from the wayfarer's own hand
  function hurtEnemy(e, dmg, kb, crush, w, from) {                      // (a crushing blow goes through a guard)
    if (e.evade && e.evade(e)) { addFx('puff', { x: e.x, y: e.y + 1.1, z: e.z, vx: 0, vy: 0.6, vz: 0, g: 0, life: 0.3, s: 0.5, col: [1, 1, 1] }); return; }      // it was not there
    if (!crush && !(w && Q.path.breaks()) && e.armor && e.armor(e, w)) { sound.sfx('clank'); burst(e.x, e.y + 1, e.z, 4, [0.8, 0.8, 0.95], 2); e.onBlock?.(e); return; }
    if (w) {
      if (w.backstab && (e.stun > 0 || (e.faces && Math.abs(angDiff(Math.atan2(H.x - e.x, H.z - e.z), e.yaw)) > 1.9))) { dmg += w.backstab; burst(e.x, e.y + 1, e.z, 7, [1.9, 1.9, 2.1], 3.6); }      // a short blade, finding a back or a foe held fast
      if (w.temper === 'spirit' && e.fly) dmg += 2; if (w.temper === 'moon' && S.nightF > 0.6) dmg += 1;
    }
    dmg = Q.path.on(e, dmg, w); if (w && !from) dmg += Q.habits.calm(); const o = from || H; dmg = Q.bodies.struck(e, dmg, w, o); e.hp -= dmg; if (w && !w.leapt) Q.habits.hit(e, dmg, w); e.flash = 0.14; const dx = e.x - o.x, dz = e.z - o.z, d = Math.hypot(dx, dz) || 1, ks = kb * (e.kbScale ?? 1); e.kx = dx / d * ks; e.kz = dz / d * ks;
    sound.sfx(e.hitSfx || 'hit'); burst(e.x, e.y + (e.fly || 0.6), e.z, 5, w && w.arcCol ? w.arcCol : [1.6, 1.4, 0.9], 3); e.onHurt?.(e, dmg);
    if (w && e.hp > 0) Q.combat.struck(e, dmg, w);
    if (w && e.hp > 0) {
      if (Q.gear.whole() === 7 && (H.fifth = (H.fifth || 0) + 1) >= 5) { H.fifth = 0; sound.sfx('slam'); Q.shake = Math.max(Q.shake, 0.18); e.stun = Math.max(e.stun || 0, e.boss ? 0.8 : 1.6); for (const o of Q.E.slice()) if (!o.dead && o !== e && Math.hypot(o.x - e.x, o.z - e.z) < 3.4) Q.harm(o, 2, 4, e); addFx('ring', { x: e.x, y: e.y + 0.3, z: e.z, life: 0.4, r0: 0.3, r1: 3.4, col: [1.4, 1.8, 2.6] }); burst(e.x, e.y + 1.6, e.z, 18, [1.6, 2.0, 2.8], 6); }
      if (w.temper === 'ember' || w.burn || Q.gear.trait('ember')) e.burn = Math.max(e.burn || 0, w.burn || 3);
      if (w.temper === 'frost') { e.slow = 2.6; if (!e.boss && Math.random() < 0.3) e.stun = Math.max(e.stun || 0, 1.1); }
    }
    const arcs = w && !w.leapt && Q.storm.arcs(w); if (w && (w.temper === 'thunder' || arcs) && !w.leapt) {                      // it leaps on to one more, a little weaker
      let nx = null, nd = 4.6; for (const q of Q.E) { if (q.dead || q === e) continue; const dd = Math.hypot(q.x - e.x, q.z - e.z); if (dd < nd) { nd = dd; nx = q; } }
      if (arcs) Q.storm.hitOne(nx || e, nx ? { x: e.x, y: e.y, z: e.z } : { x: H.x, y: H.y, z: H.z }); if (nx) { const a = { x: e.x, z: e.z }, b = nx; if (!arcs) for (let i = 1; i < 6; i++) addFx('puff', { x: lerp(a.x, b.x, i / 6), y: e.y + 1 + Math.sin(i * 2.1) * 0.25, z: lerp(a.z, b.z, i / 6), vx: 0, vz: 0, vy: 0.4, g: 0, life: 0.22, delay: i * 0.015, s: 0.11, col: [2.0, 1.8, 0.6] });
        Q.after(0.1, () => { if (!b.dead) hurtEnemy(b, Math.max(1, dmg - 1), 1.2, false, { ...w, leapt: true }, a); }); }
    }
    if (e.hp <= 0) killEnemy(e);
  }
  Q.hurtEnemy = hurtEnemy; Q.freeObj = (o) => freeObj(o);
  function killEnemy(e, quiet) {
    if (e.dead) return; e.dead = true; Q.company?.fell(e); Q.stats.kills++; Q.court?.tally('fight'); if (!quiet && e.hp <= 0.01) { Q.foes.fell(e); if (!e.watch) Q.path.gain(Q.path.worth(e)); }
    if (!quiet && arms().temper === 'moon' && (H.reaped = (H.reaped || 0) + 1) % 4 === 0 && H.hp < H.max) { H.hp++; sound.sfx('heal'); burst(H.x, H.y + 1.1, H.z, 6, [1.3, 1.3, 1.9], 2); }
    if (!quiet) { sound.sfx('kill'); burst(e.x, e.y + (e.fly || 0.6), e.z, 12, e.type === 'wisp' ? [0.8, 1.0, 1.5] : [0.75, 0.75, 0.8], 4.5); }
    if (!quiet) Q.combat.killed(e);
    if (!e.noDrop && !quiet) { const n = e.type === 'still' ? 9 : 1 + ((Math.random() * 3) | 0); for (let i = 0; i < n; i++) Q.drop('coin', e.x, e.z); if (H.hp < H.max && Math.random() < 0.45) Q.drop('blossom', e.x, e.z); const sh = e.type === 'still' ? 3 : Math.random() < 0.4 ? 1 : 0; for (let i = 0; i < sh; i++) Q.drop('shard', e.x, e.z); }
    if (!quiet && H.hp < H.max && Q.gear.trait('drinking')) { H.hp = Math.min(H.max, H.hp + 1); burst(H.x, H.y + 1.1, H.z, 4, [1.4, 0.7, 0.8], 1.6); }
    if (!quiet || e.type === 'foe') Q.gear.fell(e, layDown(e));
    e.onDead?.(e);
  }
  Q.kill = killEnemy;
  /* A leap: up at 7.6, and higher while the button is held; running, it carries some five metres. In the air he passes over whatever is no taller than his knee (fences, stones, stools), a low sweep or a slam
     passes under him, and a blow struck on the way is a heavier one (docs/adr/0033) */
  const leap = Q.leap = () => {
    if (H.ride) return Q.horse.leap(); if (H.hop && H.st === 'free' && !Q.room && !(H.edge > 0)) { H.again = 0.16; return; }      // (pressed a moment too soon: he leaps the instant he lands)
    if ((H.hop && !(H.edge > 0)) || H.st !== 'free' || U.dlg || Q.cut > 0 || Q.air.aloft || Q.cage && !Q.room) return; const wet = (H.deep || 0) > 0.5, skid = Q.grip.skid > 0;
    H.hop = true; H.hopT = 0; H.edge = 0; H.again = 0; H.high = Math.max(0.01, H.high || 0); H.guard = false; H.vy = Q.room ? 4.4 : (wet ? 4.8 : 7.9) * (Q.gear.trait('leaping') || Q.storm.body > 0 ? 1.2 : 1) * (H.slow > 0 ? 0.8 : 1); H.air = 2 * H.vy / 21; H.side = -(H.side || 1); H.top = H.y; if (skid) { H.vx *= 1.25; H.vz *= 1.25; } sound.sfx('leap'); if (!Q.room) dust(4, 0.1); if (wet) X.R.disturb?.(H.x, H.z, 0.8, 0.5);
  };
  /* What he weighs. Going up with the button held he floats a little; let it go and the leap is cut short; at the top he hangs for a moment; and coming down he falls half as hard again as he rose,
     up to the speed a body reaches and no faster. (docs/adr/0093) */
  const weightOf = (vy) => (Math.abs(vy) < 1.5 ? 14.5 : vy > 0 ? (U.held.j ? 18 : 32) : 27), FASTEST = -42;
  function soar(dt, floor) {                                              // (called with the ground beneath him, once he has been moved)
    H.hopT += dt; H.edge = Math.max(0, (H.edge || 0) - dt); H.again = Math.max(0, (H.again || 0) - dt); const v0 = H.vy; H.vy = Math.max(FASTEST, H.vy - weightOf(H.vy) * dt); H.y += (v0 + H.vy) / 2 * dt; H.top = Math.max(H.top ?? H.y, H.y); H.high = H.y - floor; if (H.high > 0 || H.vy > 0) { if (H.high < 0) { H.y = floor; H.high = 0; } else if (H.vy < -25 && H.high > 3 && !Q.room && !H.ride && H.st !== 'dead' && !(Q.storm.body > 0) && !(Q.swim.diving > 0.3) && !(X.groundY(H.x + H.vx * 0.4, H.z + H.vz * 0.4) < WATER_Y - 1.5 && Q.ice < 0.6)) Q.death.limp([H.vx, H.vy, H.vz], [1.5 + Math.random() * 3, Math.random() * 2 - 1, Math.random() * 4 - 2]); return; }      // (past a certain speed there is nothing for it but to fall)
    const v = -H.vy, sea = floor < WATER_Y - 0.1 && Q.ice < 0.6, sp = Math.hypot(H.vx, H.vz), soft = X.weather.now.lie > 0.5 && !Q.room && !sea ? 4 : 0, roll2 = !Q.room && !sea && H.st === 'free' && v > 12.5 && v < 27 && (sp > 3.4 || U.held.b); const drop0 = (H.top ?? H.y) - floor; H.hop = false; H.y = floor; H.high = 0; H.top = null; H.vy = 0; const hard = v > 10; sound.sfx('land', hard ? 1 : 0.5); H.dip = Math.max(H.dip || 0, clamp((v - 3) / 15, 0.08, 1));
    if (sea) { X.R.disturb?.(H.x, H.z, 1.0, 0.8); burst(H.x, WATER_Y + 0.1, H.z, 8, [0.85, 0.97, 1.05], 3); } else if (!Q.room) dust(hard ? 8 : 4, hard ? 0.15 : 0.11); if (hard) Q.shake = Math.max(Q.shake, Math.min(0.34, (v - 7) * 0.02));
    // a long fall hurts, and a very long one is the end: js/death.js
    if (!sea && !Q.room && !(Q.storm.body > 0) && Q.death.landed(v, Math.max(0, drop0), roll2)) return;
    if (roll2) { H.st = 'roll'; H.rush = false; H.t = 0; H.dur = 0.5; H.inv = Math.max(H.inv, 0.3); H.cdR = 0.3; if (sp > 1) H.yaw = Math.atan2(H.vx, H.vz); H.dip = 0; sound.sfx('roll'); } else if (H.again > 0 && H.st === 'free') { H.again = 0; leap(); }
  }
  function roll() {
    if (H.cdR > 0 || !(H.st === 'free' || (H.st === 'attack' && H.t > H.dur * 0.5))) return;
    const [mx, my] = U.move(); if (mx || my) H.yaw = moveYaw(mx, my);
    H.st = 'roll'; H.rush = false; H.guard = false; H.t = 0; H.dur = Q.path.has('tumble') ? 0.55 : 0.44; H.inv = Math.max(H.inv, 0.36); H.cdR = Q.path.has('tumble') ? 0.5 : 0.62; if (!Q.storm.step2()) sound.sfx('roll'); dust(5, 0.11);
  }
  const DUST = [0.82, 0.78, 0.66];
  function dust(count, size) { for (let i = 0; i < count; i++) { const a = Math.random() * 6.28; addFx('puff', { x: H.x + Math.cos(a) * 0.18, y: H.y + 0.08, z: H.z + Math.sin(a) * 0.18, vx: Math.cos(a) * 0.9 - H.vx * 0.12, vz: Math.sin(a) * 0.9 - H.vz * 0.12, vy: 0.7, g: 1.2, life: 0.38 + Math.random() * 0.2, s: size * (0.7 + Math.random() * 0.6), col: DUST }); } }
  function flare() {                                                    // the ember lantern: light snuffs wisps, kindles fires, burns thorn
    if (!H.lantern || H.cdL > 0 || H.st !== 'free') return;
    H.st = 'item'; H.item = 'l'; H.t = 0; H.dur = 0.5; H.cdL = 2.6 * Q.path.ready(); H.lit = 1; sound.sfx('flare');
    addFx('ring', { x: H.x, y: H.y + 0.14, z: H.z, life: 0.55, r0: 0.5, r1: 5.2, col: [1.9, 1.2, 0.45] });
    for (const e of Q.E) if (!e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 5.2) { if (e.type === 'wisp') { e.snuffed = true; e.hp = 0; killEnemy(e); } else e.stun = Math.max(e.stun || 0, 0.6); }      // (snuffed: gone without its last trick)
    for (const t of Q.things) if (t.flare && !t.gone && !t.hide && Math.hypot(t.x - H.x, t.z - H.z) < (t.fr || 3.6)) t.flare(t);
  }
  function ring() {                                                     // the waking bell: a clear note stuns the still and cracks hush-glass
    if (!H.bell || H.cdN > 0 || H.st !== 'free') return;
    H.st = 'item'; H.item = 'n'; H.t = 0; H.dur = 0.75; H.cdN = 4 * Q.path.ready(); sound.sfx('bell');
    for (const d of [0, 0.18]) addFx('ring', { x: H.x, y: H.y + 0.16, z: H.z, life: 0.8, delay: d, r0: 0.4, r1: 7.5, col: [1.5, 1.3, 0.8] });
    for (const e of Q.E) if (!e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 7.5 + (e.rad || 0)) { if (e.onRing) e.onRing(e); else e.stun = Math.max(e.stun || 0, e.type === 'still' ? 1.8 : 2.6); }
    for (const t of Q.things) if (t.ring && !t.gone && !t.hide && Math.hypot(t.x - H.x, t.z - H.z) < (t.rr || 7.5)) t.ring(t);
  }
  Q.harm = (e, dmg, kb, from) => hurtEnemy(e, dmg, kb, true, null, from);      // (what the sky does to a foe)
  Q.over = () => (H.ride ? H.ride.hop || 0 : H.hop ? H.high : 0) > 0.5;      // high enough for a low blow to pass beneath
  Q.hurt = (dmg, fx, fz, kb = 4) => {
    if (Q.seat) return Q.seat.hurt(dmg, fx, fz, kb);      // (somebody else stands where the wayfarer stands, for the moment)
    if (H.inv > 0 || H.st === 'dead' || Q.cut > 0 || U.dlg || (Q.air.aloft && Q.air.alt > 2.2) || Q.swim.under) return false;
    if (H.parry > 0 && kb < 7 && Math.abs(angDiff(Math.atan2(fx - H.x, fz - H.z), H.yaw)) < 1.7) { H.parry = 0; H.inv = 0.35; H.riposte = 1.2; sound.sfx('clank'); Q.combat.turned(fx, fz, false); burst(H.x + Math.sin(H.yaw) * 0.6, H.y + 1.1, H.z + Math.cos(H.yaw) * 0.6, 8, [1.7, 1.6, 1.2], 3); Q.moves.flicked(); return false; }
    if (H.guard && kb < 7 && Math.abs(angDiff(Math.atan2(fx - H.x, fz - H.z), H.yaw)) < 1.45) {      // behind the guard, from in front
      const gx = H.x + Math.sin(H.yaw) * 0.6, gz = H.z + Math.cos(H.yaw) * 0.6;
      if (H.guardT < Q.path.parry()) { H.inv = 0.4; H.riposte = 1.5; Q.combat.turned(fx, fz, true); Q.stop = 0.09; Q.shake = Math.max(Q.shake, 0.12); sound.sfx('clank'); sound.sfx('bellish'); addFx('ring', { x: gx, y: H.y + 1.0, z: gz, life: 0.35, r0: 0.2, r1: 1.8, col: [2.2, 1.9, 1.0] }); burst(gx, H.y + 1.2, gz, 14, [2.2, 1.9, 1.0], 5); let e = null, bd = 4.5; for (const q of Q.E) if (!q.dead) { const d = Math.hypot(q.x - fx, q.z - fz); if (d < bd) { bd = d; e = q; } } if (e) { e.stun = Math.max(e.stun || 0, e.boss ? 0.8 : 1.6); e.st_t = 0; } if (!Q.toldParry) { Q.toldParry = true; toast('Turned aside! Strike now, while they reel.'); } return false; }
      H.poise -= dmg; H.inv = 0.22; sound.sfx('clank'); burst(gx, H.y + 1.1, gz, 6, [1.5, 1.5, 1.7], 3); const d = Math.hypot(H.x - fx, H.z - fz) || 1; H.vx += (H.x - fx) / d * 5; H.vz += (H.z - fz) / d * 5; if (H.poise > 0) return false;
      H.guard = false; H.poise = 3; H.st = 'hurt'; H.t = 0; H.dur = 0.7; H.inv = 0.7; H.kx = (H.x - fx) / d * 5; H.kz = (H.z - fz) / d * 5; sound.sfx('dull'); toast('Your guard is beaten down. Roll away.'); return false;
    }
    if (H.st === 'attack' && using().parry && H.t < H.dur * using().parry) { H.inv = 0.35; sound.sfx('clank'); burst(H.x + Math.sin(H.yaw) * 0.6, H.y + 1.1, H.z + Math.cos(H.yaw) * 0.6, 6, [1.5, 1.5, 1.7], 3); return false; }      // the war fan, mid-stroke, turns a blow aside
    if (H.ward > 0) { H.ward = 0; H.inv = 0.9; sound.sfx('clank'); addFx('ring', { x: H.x, y: H.y + 0.9, z: H.z, life: 0.45, r0: 0.4, r1: 2.6, col: [1.6, 1.5, 1.1] }); burst(H.x, H.y + 1, H.z, 10, [1.5, 1.4, 1.0], 3.5); toast('The paper ward turns the blow aside.'); return false; }
    Q.bodies.me(dmg, fx, fz); dmg = Q.gear.soak(dmg, fx, fz); if (dmg <= 0) { H.inv = 0.6; H.calm = 0; sound.sfx('clank'); burst(H.x, H.y + 1.1, H.z, 6, [1.5, 1.4, 1.2], 3); return false; } if (Q.gear.trait('steady')) kb *= 0.4;      // (armour: a part of every blow is kept out)
    H.calm = 0; H.hp = Math.max(0, H.hp - dmg); H.inv = 1.1; H.st = 'hurt'; H.t = 0; H.dur = 0.3; const dx = H.x - fx, dz = H.z - fz, d = Math.hypot(dx, dz) || 1; H.kx = dx / d * kb; H.kz = dz / d * kb;
    sound.sfx('hurt'); Q.shake = Math.max(Q.shake, 0.3); try { navigator.vibrate?.(30); } catch { /* no haptics */ }
    if (H.hp <= 0 && !Q.duels.spare() && Q.path.saved()) H.hp = Math.min(H.max, 4); Q.path.struck(dmg);
    if (H.hp <= 0) { let e = null, bd = 4; for (const q of Q.E) if (!q.dead) { const r = Math.hypot(q.x - fx, q.z - fz); if (r < bd) { bd = r; e = q; } } Q.death.die(Q.cause || 'blow', { by: e && (e.name || e.K?.name) || '', push: [dx / d * Math.min(9, kb + 2), dz / d * Math.min(9, kb + 2)] }); }
    return true;
  };
  Q.pose = (sec, as = null) => { H.posed = as; H.st = 'pose'; H.t = 0; H.dur = sec; H.vx = H.vz = 0; };
  Q.moveYaw = moveYaw; Q.place = (x, z, yaw) => { if (Q.boat?.on) Q.boat.on = false; if (Q.ship) { Q.ship.leave(); H.aboard = null; } Q.swim?.leave(); Q.grip?.leave(); H.hop = false; H.dip = 0; const w = heroStand(x, z) ? null : X.nearestWalkable(x, z); H.x = w ? w.i + 0.5 : x; H.z = w ? w.j + 0.5 : z; H.y = floorY(H.x, H.z); H.vx = H.vz = 0; if (yaw != null) H.yaw = yaw; cam.tx = H.x; cam.tz = H.z; cam.ty = H.y + 1; };
  // behind the guard he keeps his face to whoever is nearest, whichever way his feet go
  function facing(dt) { let b = null, bd = 9; for (const e of Q.E) if (!e.dead) { const d = Math.hypot(e.x - H.x, e.z - H.z); if (d < bd) { bd = d; b = e; } } if (!b) return false; H.yaw += angDiff(Math.atan2(b.x - H.x, b.z - H.z), H.yaw) * Math.min(1, dt * 12); return true; }
  function stepHero(dt) {
    if (Q.swing) { H.guard = false; return; }      // (on the end of a rope: js/scenes.js moves him)
    Q.moves.tick(dt);
    if (H.ward > 0) { H.ward -= dt; if ((H.wardT = (H.wardT || 0) - dt) <= 0) { H.wardT = 1.3; addFx('ring', { x: H.x, y: H.y + 0.12, z: H.z, life: 0.9, r0: 0.5, r1: 1.0, col: [1.4, 1.3, 0.95], a: 0.45 }); } }
    H.slow = Math.max(0, (H.slow || 0) - dt); H.inv = Math.max(0, H.inv - dt); H.cdL = Math.max(0, H.cdL - dt); H.cdN = Math.max(0, H.cdN - dt); H.cdR = Math.max(0, H.cdR - dt); H.cdA = Math.max(0, H.cdA - dt); H.comboT = Math.max(0, H.comboT - dt); H.lit = Math.max(0, H.lit - dt * 1.6);
    H.riposte = Math.max(0, (H.riposte || 0) - dt); H.poise = Math.min(6, (H.poise ?? 6) + dt * (H.guard ? 0.35 : 1.3));
    { const want = !!U.held.g && H.st === 'free' && !U.dlg && Q.cut <= 0 && !Q.room && !(H.deep > 0.6); if (want && !H.guard) { H.guardT = 0; } H.guard = want; if (want) H.guardT += dt; }
    // Left in peace, he mends: half a blossom every nine seconds, three times as fast by a fire or under a roof
    { const near = !Q.room && Q.E.some(e => !e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 12); H.calm = near ? 0 : (H.calm || 0) + dt; if (H.calm > 6 && H.hp < H.max && H.st !== 'dead' && Q.hazards.chill < 0.9) { H.mend = (H.mend || 0) + dt * (Q.hazards.warm() ? 3 : 1) * (H.fed > 0 ? 2 : 1) * Q.path.mend(); if (H.mend > 9) { H.mend = 0; H.hp = Math.min(H.max, H.hp + 1); burst(H.x, H.y + 1.1, H.z, 3, [1.3, 0.75, 0.85], 1.4); } } else if (near) H.mend = 0; }
    if (Q.death.step(dt)) { Q.press1 = null; if (Q.fadeOut > 0 && !Q.death.on) { Q.fadeOut = Math.max(0, Q.fadeOut - dt * 1.5); U.fade(Q.fadeOut, Q.fadeCol); } return; }
    const [mx, my] = U.dlg || Q.cut > 0 ? [0, 0] : U.move(), mag = Math.min(1, Math.hypot(mx, my)); let tvx = 0, tvz = 0;
    if (Q.ship.step(dt, mag, mag > 0.01 ? moveYaw(mx, my) : H.yaw)) { Q.press1 = null; return; }
    if (Q.boat.step(dt, mag, mag > 0.01 ? moveYaw(mx, my) : H.yaw)) { Q.press1 = null; return; }
    if (Q.swim.step(dt, mag, mag > 0.01 ? moveYaw(mx, my) : H.yaw)) { Q.press1 = null; return; }
    H.dip = Math.max(0, (H.dip || 0) - dt * (1.1 + 2.6 * (H.dip || 0))); if (Q.hook.step(dt, mx, my, mag > 0.01 ? moveYaw(mx, my) : H.yaw, mag)) { Q.press1 = null; return; } if (Q.grip.step(dt, mag, mag > 0.01 ? moveYaw(mx, my) : H.yaw)) { Q.press1 = null; if (Q.fadeOut > 0) { Q.fadeOut = Math.max(0, Q.fadeOut - dt * 1.5); U.fade(Q.fadeOut, Q.fadeCol); if (!Q.fadeOut) Q.fadeCol = undefined; } return; }
    if (Q.air.aloft) { H.deep = 0; Q.press1 = null; Q.air.fly(dt, mag, mag > 0.01 ? moveYaw(mx, my) : H.yaw); return; }
    if (H.st === 'free') {
      if (mag > 0.01 && !H.ride) { const yw = moveYaw(mx, my), ahead = floorY(H.x + Math.sin(yw) * 0.8, H.z + Math.cos(yw) * 0.8), here = floorY(H.x, H.z), steep = clamp((ahead - here) / 0.8 - 0.35, 0, 1.6), deep = Q.ice > 0.6 ? 0 : clamp((WATER_Y - here) / 0.85, 0, 1);
        const fleet = !!U.held.b && !H.guard && deep < 0.15; if (fleet) { H.wind = 1; Q.moves.dashed(); }
        const open = mag > 0.85 && deep < 0.15 && steep < 0.5 && !U.dlg && !Q.E.some(e => !e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 9); H.wind = fleet ? 1 : clamp((H.wind || 0) + (open ? dt / 1.4 : -dt * 3), 0, 1); const pace = (H.swift > 0 ? 1.16 : 1) * (H.guard ? 2.5 : H.slow > 0 ? 3.1 : (5.2 + 3.4 * H.wind) * (H.fire > 0 ? 1.22 : 1) * Q.gear.pace()) * (1 - (Q.gear.whole() === 5 ? 0.06 : 0.42) * deep) * (1 - 0.38 * steep) * (fleet ? 1.28 : 1) * (Q.mountain?.glide(yw, fleet) ?? 1) * (Q.moves.gathering() ? 0.45 : 1) * (Q.aim.on ? 0.34 : 1); H.deep = deep;      // on open ground he falls into a run; water and steep banks slow him
        if (!Q.aim.on && (!H.guard || !facing(dt))) H.yaw += angDiff(yw, H.yaw) * Math.min(1, dt * 14); tvx = Math.sin(yw) * pace * mag; tvz = Math.cos(yw) * pace * mag; }      // (frost in the limbs: a slower walk for a little while)
      else if (H.guard && !H.ride) facing(dt);
      if (Q.press1) { const p = Q.press1; p.t += dt; if (!U.held.a) { Q.press1 = null; if (!U.dlg && Q.cut <= 0) p.it.use.act(p.it); } else if (p.t > 0.32) { Q.press1 = null; Q.rough = true; attack(); } }      // beside a person a tap speaks; holding the button strikes
      if (!U.held.a) Q.rough = false;
      // (a button kept down gathers strength: js/moves.js)
    } else {
      H.t += dt; const u = H.t / H.dur;
      if (H.st === 'attack') {
        const w = H.w || arms(), sp = (w.lunge || 3.4) * (H.lunge > 1 ? H.lunge : 1);
        if (H.lunge && u < 0.45) { tvx = Math.sin(H.yaw) * sp; tvz = Math.cos(H.yaw) * sp; }
        if (w.fin) [tvx, tvz] = Q.combat.glide(w, u);
        if (w.hits) { while (H.hitN < w.hits.length && u >= w.hits[H.hitN]) { H.hitN++; H.hitDone = true; swingHit(); } } else if (!H.hitDone && u >= (w.hitAt || 0.32)) { H.hitDone = true; swingHit(); if (w.quake) quake(w.quake); }
        if (u >= 1) { const q = H.queued; if (q && q.acts) Q.moves.queued(q); else if (q === 'k' && !(w === KICKS && H.combo > 1)) startSwing(w === KICKS ? H.combo + 1 : 0, KICKS); else if (q && H.combo < 2 && w !== KICKS && !w.heavy) startSwing(H.combo + 1); else { H.st = 'free'; H.comboT = H.combo < 2 ? 0.34 : 0; H.cdA = H.combo < 2 ? 0.03 : 0.2; } }
      } else if (H.st === 'roll') { const v = lerp(11, 4.5, u) * (Q.storm.flash ? 2.3 : 1); tvx = Math.sin(H.yaw) * v; tvz = Math.cos(H.yaw) * v; if (u >= 1) { H.st = 'free'; Q.path.rolled(); if (H.slide) { H.slide = false; H.rush = false; Q.moves.queued({ ...slideMove(), id: 'slide' }); } else if (H.rush) { H.rush = false; startSwing(2, null, true); } } }
      else if (H.st === 'hurt') { tvx = H.kx * (1 - u); tvz = H.kz * (1 - u); if (u >= 1) H.st = 'free'; }
      else if (H.st === 'dead' || H.st === 'limp') { /* js/death.js */ }
      else if (u >= 1) H.st = 'free';
    }
    if (H.ride) { [tvx, tvz] = Q.horse.drive(dt, mx, my, mag, mag > 0.01 ? moveYaw(mx, my) : H.yaw); }      // on horseback it is she who goes; he strikes, guards and is struck as ever
    const k = H.hop && H.st === 'free' && !Q.room ? Math.min(1, dt * (mag > 0.01 ? 4.5 : 0.8)) : H.st === 'free' || H.ride ? Math.min(1, dt * 16) : 1;      /* (in the air he keeps the way he had, and can only bend it) */ H.vx += (tvx - H.vx) * k; H.vz += (tvz - H.vz) * k;
    const gx0 = H.x, gz0 = H.z, gy0 = H.hop || H.ride || Q.room ? null : floorY(H.x, H.z);
    if (H.st !== 'dead') moveBody(H, H.vx * dt, H.vz * dt);
    if (!Q.cage && !heroStand(H.x, H.z, 0.05)) { const w = X.nearestWalkable(H.x, H.z); if (w) { H.x = w.i + 0.5; H.z = w.j + 0.5; } }
    if (!H.hop && !H.ride && !Q.room && Q.city?.near(H.x, H.z, 8) && H.y - floorY(H.x, H.z) > 0.75) { H.hop = true; H.hopT = 0.25; H.vy = 0; H.high = H.y - floorY(H.x, H.z); H.air = Math.sqrt(H.high / 10) + 0.5; }      // (off the edge of a roof he falls)
    if (gy0 != null && !H.hop && H.st !== 'dead' && H.y > gy0 - 0.3) { const mx1 = H.x - gx0, mz1 = H.z - gz0, l = Math.hypot(mx1, mz1); if (l > 0.02 && l < 2) { const d = gy0 - floorY(H.x, H.z); if (d > 0.5 || (d / l > 1.5 && gy0 - floorY(H.x + mx1 / l * 1.1, H.z + mz1 / l * 1.1) > 2.1)) { H.hop = true; H.hopT = 0.05; H.edge = 0.13; H.vy = 0; H.top = H.y; H.air = 0.7; H.y = Math.max(H.y, gy0); H.high = H.y - floorY(H.x, H.z); } } }      // (over the edge of something: for an instant he can still leap from it)
    Q.swim.header(dt, mag); if (H.hop && H.st !== 'dead' && !H.ride) soar(dt, floorY(H.x, H.z)); else { H.hop = false; H.high = 0; H.y += (floorY(H.x, H.z) - H.y) * Math.min(1, dt * 18); }
    const sp = Math.hypot(H.vx, H.vz); H.amp += clamp((H.st === 'free' && !H.ride ? Math.min(1.3, sp / 4) : 0) - H.amp, -dt * 7, dt * 7); if (sp > 0.3) H.phase += dt * (6 + sp * 1.9);
    if (H.st === 'free' && !H.ride && !H.hop && sp > 2 && (H.stepT -= dt) <= 0) { H.stepT = 0.3; sound.sfx('step'); if (Q.ice < 0.6) dust(1, 0.07); }
    if (Q.fadeOut > 0) { Q.fadeOut = Math.max(0, Q.fadeOut - dt * 1.5); U.fade(Q.fadeOut, Q.fadeCol); if (!Q.fadeOut) Q.fadeCol = undefined; }
  }
  // The wayfarer's body: standing, walking and running blend by speed; everything else is an action (js/anim.js, made in Blender).
  const heroAnim = createPlayer({ idle: 'hero_idle', walk: 'hero_walk', run: 'hero_run' });
  function drawHero(dt, opaque) {
    if (Q.cage && !Q.room) return;
    let act = null, u, fade, at = H, bent = 0, half = false; if (H.ride) { const s = H.ride.seat(), b = heroMesh().as?.body, hip = b ? b.joints[1] : 0.92; at = { x: s.x, y: s.y - hip * FIG * 0.94, z: s.z }; } let m = scaled(M.trs(at.x, at.y, at.z, H.ride ? H.ride.yaw : H.yaw), FIG * look2.wide, FIG * look2.tall, FIG * look2.wide);
    const fly = Q.air.hero(); if (fly) m = fly; const wet = Q.swim.on; if (wet) m = Q.swim.body(FIG, look2.wide, look2.tall); else if (Q.ship.on) m = Q.ship.body(FIG * look2.wide, FIG * look2.tall); else if (Q.boat.on) m = Q.boat.body(FIG * look2.wide, FIG * look2.tall); const rock = !wet && !fly && Q.grip.body(FIG * look2.wide, FIG * look2.tall); if (rock) m = rock; else if (H.hop && Q.swim.diving) m = M.mul(m, pitchAbout(0.98, Q.swim.diving));
    if (H.st === 'attack') { act = using().acts[H.combo] || using().acts[0]; u = clamp(H.t / H.dur * 1.2, 0, 1); fade = 0.05; const w = H.w, f = clamp(H.t / H.dur, 0, 1); if (w?.spin) u = (f * w.spin) % 1 * 0.8 + 0.15; if (w?.spin || w?.lift) { const up = (w.lift || 0) * Math.sin(Math.PI * f); m = scaled(M.trs(at.x, at.y + up, at.z, H.yaw + (w.spin || 0) * 6.2832 * f), FIG * look2.wide, FIG * look2.tall, FIG * look2.wide); } }
    else if (H.st === 'roll') { act = 'roll'; fade = 0.06; if (whole()) u = H.t / H.dur; else m = M.mul(m, pitchAbout(0.50, H.t / H.dur * 6.2832)); }
    else if (H.st === 'hurt') { act = 'hurt'; fade = 0.05; }
    else if (H.rag) { /* (nothing holds him up: js/ragdoll.js) */ }
    else if (H.st === 'rise') { const k = clamp(H.t / H.dur, 0, 1); const at = H.lain ? [0.34, 0.62, 0.86] : H.back ? [0, 0.42, 0.78] : [0, 0, 0.66]; if (k < at[0]) { act = 'down'; u = 1; fade = 0.05; } else if (k < at[1]) { act = 'sit'; fade = 0.5; } else if (k < at[2]) { act = 'forage'; u = 0.4; fade = 0.5; } else fade = 0.4; }      // (from his back he sits up; from his face he gets his knees under him)
    else if (H.st === 'dead') if (whole()) { act = 'down'; u = Math.min(1, H.t / 1.5); } else { act = 'hurt'; m = M.mul(m, pitchAbout(0.1, -Math.min(1, H.t * 2.5) * 1.45)); }
    else if (Q.aim.pose()) { const a = Q.aim.pose(); act = Q.fightKit.arms().base === 'yumi' ? 'draw' : 'swing1'; u = Q.fightKit.arms().base === 'yumi' ? a.u : Math.min(0.34, a.u * 0.5); fade = 0.14; bent = a.stoop; half = true; }
    else if (H.st === 'item') act = H.item === 'l' ? 'lantern_out' : 'bell';
    else if (H.st === 'pose') act = H.posed || 'receive'; else if (rock || Q.storm.raise) { /* (no movement beneath: js/puppet.js puts the hands and the feet) */ } else if (H.hop && !H.ride) { act = 'leap'; u = clamp(H.hopT / Math.max(0.2, H.air), 0, 1); if (u > 0.82 && H.high > 0.7) u = 0.82; fade = 0.09; } else if (H.guard && H.amp < 0.25) { act = 'brace'; fade = 0.08; }
    let amp = H.amp, phase = H.phase; if (U.lookOpen && !look2.show && look2.zoom()) { act = 'bow'; u = 0; fade = 0.25; }      /* (for the face and the hair he stands straight and still, looking ahead: the first moment of a bow, before it begins) */
    if (U.lookOpen && look2.show) { const s = look2.show; if (s.act) { act = s.act; u = s.dur > 1e6 ? undefined : ((Q.t - s.t0) / s.dur) % 1; fade = 0.1; } else { amp = s.amp; phase = (Q.t - s.t0) * s.rate; } }      // (the builder's page shows a move on the spot)
    const lan = !fly && !wet && H.lantern && H.st !== 'attack' && H.st !== 'roll' && (S.nightF > 0.45 || H.lit > 0 || (H.st === 'item' && H.item === 'l')), ms = U.lookOpen && !look2.show && look2.zoom() ? (armed.fists || (armed.fists = X.cast.dress({ ...mesh.hero }, 'hero', { body: who, more: worn2, hold: PLAIN, outfit, made: null, style: { idle: 'stand' } }))) : heroMesh();      /* (for the face and the hair his hands are empty: a staff would stand before his face) */
    const j = heroAnim.pose(dt, { bump: Q.bodies.mine, swim: Q.swim.pose(), hang: fly ? (Q.air.mode === 'drop' ? 0.35 : 1) : Q.hook.hang(), ride: !!H.ride, twist: H.ride ? angDiff(H.yaw, H.ride.yaw) : 0, stoop: H.ride ? 0.10 + 0.22 * clamp((H.ride.v - 6) / 8, 0, 1) : rock ? -0.10 : (H.dip || 0) * 0.75 + bent, half, climb: Q.grip.pose(), air: H.hop && !H.ride && !fly && !wet && !rock ? { v: H.vy || 0, t: H.hopT || 0, side: H.side || 1, dive: Q.swim.diving } : null, dip: rock ? 0 : H.dip || 0, raise: Q.storm.raise, rag: H.rag || null, look: wet ? Q.swim.look : undefined, amp, phase, act, u, fade, props: lan ? LAN_L : 0 });
    Q.heroNow = { act, u, amp, lan, wet: !!wet, hang: !!fly, twist: H.ride ? angDiff(H.yaw, H.ride.yaw) : 0 };      // (what other travellers are told: js/company.js)
    if (Q.storm.flash && H.st === 'roll') return;      // (gone, for as long as the step lasts)
    if (H.inv > 0 && !Q.storm.raise && Q.storm.body <= 0 && H.st !== 'roll' && H.st !== 'dead' && H.st !== 'limp' && H.st !== 'rise' && Math.floor(Q.t * 18) % 2 === 0) return;      // blink while untouchable
    H.obj.set(m, H.slow > 0 ? [0.55, 0.8, 1.25, 0.3] : null, 0, 4, H.amp, 0, j);
    if (look2.real()) swingHair(dt, m);      /* (after set: the joints it writes would cover these numbers) */
    opaque.push({ mesh: ms, obj: H.obj, count: ms.count });
  }

  // ---------------------------------------------------------------- the still things
  const TYPES = { wisp: { hp: 2, rad: 0.42, fly: 1.1 }, hopper: { hp: 3, rad: 0.55 }, still: { hp: 16, rad: 0.5, kbScale: 0.3, scale: 1.42, faces: true } };
  Q.spawn = (type, x, z, o = {}) => {
    const T = TYPES[type] || {}, e = { type, x, z, y: floorY(x, z), yaw: Math.random() * 6.28, hp: T.hp || 1, rad: T.rad || 0.5, fly: T.fly || 0, kbScale: T.kbScale, scale: T.scale || 1, t: Math.random() * 3, seed: Math.random() * 9, st: 'idle', st_t: 0.4 + Math.random(), obj: getObj(), kx: 0, kz: 0, born: 0, ...o };
    Q.E.push(e); if (!o.quiet) burst(x, e.y + 0.7, z, 7, [0.6, 0.5, 0.9], 2.5); return e;
  };
  const NOLEAD = [0, 0];
  // (whoever it goes for: as a rule the wayfarer, and now and then one of those who walk with him, js/band.js)
  function stepEnemies(dt) {
    for (const e of Q.E) { if (e.dead) continue; const by = Q.band?.draws(e); if (by) Q.band.before(e, by, () => stepOne(e, dt)); else stepOne(e, dt); }
    for (let i = 0; i < Q.E.length; i++) for (let j = i + 1; j < Q.E.length; j++) {     // keep them from stacking
      const a = Q.E[i], b = Q.E[j]; if (a.dead || b.dead || a.step || b.step) continue; const ox = b.x - a.x, oz = b.z - a.z, d = Math.hypot(ox, oz), m = a.rad + b.rad;
      if (d < m && d > 1e-3) { const p = (m - d) / 2 / d; a.x -= ox * p; a.z -= oz * p; b.x += ox * p; b.z += oz * p; }
    }
    Q.E = Q.E.filter(e => { if (e.dead) freeObj(e.obj); return !e.dead; });
  }
  function stepOne(e, dt) {
      if (e.dead) return; e.t += dt; e.born = Math.min(1, e.born + dt * 2.5); e.flash = Math.max(0, (e.flash || 0) - dt); if (e.slow > 0) e.slow -= dt;
      if (e.bleed > 0) { e.bleed -= dt; if ((e.bleedT = (e.bleedT ?? 1) - dt) <= 0) { e.bleedT = 1; e.hp -= 1; e.flash = 0.08; burst(e.x, e.y + (e.fly || 0.8), e.z, 3, [0.55, 0.5, 0.8], 1.8); if (e.hp <= 0) { killEnemy(e); return; } } }
      if (e.burn > 0) { e.burn -= dt; if ((e.burnT = (e.burnT || 0) - dt) <= 0) { e.burnT = 1; e.hp -= 1; e.flash = 0.1; burst(e.x, e.y + (e.fly || 0.7), e.z, 4, [1.9, 0.9, 0.3], 2.2); e.onHurt?.(e, 1); if (e.hp <= 0) { killEnemy(e); return; } } }
      if (e.kx || e.kz) { if (e.fly) { e.x += e.kx * dt; e.z += e.kz * dt; } else moveBody(e, e.kx * dt, e.kz * dt, 0.35); const f = Math.max(0, 1 - dt * 7); e.kx *= f; e.kz *= f; if (Math.abs(e.kx) + Math.abs(e.kz) < 0.05) e.kx = e.kz = 0; }
      const dx = H.x - e.x, dz = H.z - e.z, d = Math.hypot(dx, dz) || 1, aggro = d < (e.aggro || 15) * Q.hazards.sight() && H.st !== 'dead';
      if (e.step) { e.step(e, dt, d, dx, dz); return; }               // the bell brings its own
      // still things aim where the Hush has learned to expect the wayfarer, as far as it has earned its own trust (js/minds.js)
      const ld = aggro && minds ? minds.hush.lead(H, e.x, e.z) : NOLEAD, ax = dx + ld[0], az = dz + ld[1], ad = Math.hypot(ax, az) || 1;
      if (e.stun > 0) { e.stun -= dt; return; }
      if (e.type === 'wisp') {
        let tx = ax / ad, tz = az / ad, sp = (e.speed || 2.5) * (e.slow > 0 ? 0.55 : 1); if (!aggro) { tx = Math.cos(e.t * 0.5 + e.seed); tz = Math.sin(e.t * 0.5 + e.seed); sp = 0.7; }
        if (e.recoil > 0) { e.recoil -= dt; tx = -tx; tz = -tz; }
        const wv = Math.sin(e.t * 2.3 + e.seed) * 0.8; e.x = clamp(e.x + (tx - tz * wv) * sp * dt, 2, N - 2); e.z = clamp(e.z + (tz + tx * wv) * sp * dt, 2, N - 2);
        e.y = Math.max(floorY(e.x, e.z), WATER_Y); e.yaw += angDiff(aggro ? Math.atan2(dx, dz) : Math.atan2(tx, tz), e.yaw) * Math.min(1, dt * 5); e.reach = clamp((e.reach || 0) + (aggro && d < 2.6 * e.scale && !(e.recoil > 0) ? dt * 2.4 : -dt * 3), 0, 1);
        if (aggro && d < 0.9 * e.scale && !(e.recoil > 0)) { const got = Q.hurt(e.dmg || 1, e.x, e.z); e.recoil = got ? 0.9 : 0.4; if (got) e.onTouch?.(e); }
      } else if (e.type === 'hopper') {
        if (e.st === 'idle') {
          e.st_t -= dt; if (aggro) e.yaw += angDiff(Math.atan2(dx, dz), e.yaw) * Math.min(1, dt * 6);
          if (e.st_t <= 0) { const hx = dx + ld[0] * 0.7, hz = dz + ld[1] * 0.7, L = aggro ? Math.min(e.leap || 3.0, Math.hypot(hx, hz)) : 1.5, a = (aggro ? Math.atan2(hx, hz) : Math.random() * 6.28) + (e.balk > 0 ? (e.balk % 2 ? 1 : -1) * (0.8 + 0.35 * e.balk) : 0); e.st = 'hop'; e.st_t = 0; e.sx = e.x; e.sz = e.z; e.hx = Math.sin(a) * L; e.hz = Math.cos(a) * L; e.yaw = a; }
        } else {
          // (balk: a hop that lands where it started met something in the way, so the next one goes round)
          e.st_t += dt; const u = e.st_t / 0.5; moveBody(e, e.hx * dt / 0.5, e.hz * dt / 0.5, 0.4); e.air = Math.sin(Math.min(1, u) * Math.PI) * 1.1;
          if (u >= 1) { e.st = 'idle'; e.st_t = (aggro ? 0.55 + Math.random() * 0.5 : 1.5 + Math.random() * 2) * (e.slow > 0 ? 1.7 : 1); e.air = 0; e.squash = 0.3; e.landT = 0.62; sound.sfx('dull'); addFx('ring', { x: e.x, y: e.y + 0.1, z: e.z, life: 0.3, r0: 0.3, r1: 1.3 * e.scale, col: [0.8, 0.76, 0.66], a: 0.4 }); e.balk = aggro && d > 2 && Math.hypot(e.x - e.sx, e.z - e.sz) < 0.4 ? Math.min(5, (e.balk || 0) + 1) : 0; e.onLand?.(e); if (Math.hypot(H.x - e.x, H.z - e.z) < (e.slam || 1.2)) Q.hurt(e.dmg || 1, e.x, e.z); }
        }
        e.y = floorY(e.x, e.z);
      } else if (e.type === 'still') {
        if (e.st === 'idle') {
          e.yaw += angDiff(Math.atan2(ax, az), e.yaw) * Math.min(1, dt * 5);
          const v = (e.speed || 2.1) * (e.slow > 0 ? 0.55 : 1), mine = Q.combat.may(e); let to = null; if (!mine && d < 5.5 && Q.combat.crowd(e)) { const [tx, tz] = Q.combat.ring(e, 2.1); to = Math.hypot(tx - e.x, tz - e.z) > 0.4 ? Math.atan2(tx - e.x, tz - e.z) : null; } else if (d > 2.3) to = e.yaw;
          if (to != null) { moveBody(e, Math.sin(to) * v * dt, Math.cos(to) * v * dt, 0.4); e.amp = 1; e.ph = (e.ph || 0) + dt * 6.5; } else { e.amp = 0; if (mine && d <= 2.5) { e.st = 'wind'; e.st_t = 0; e.glint = false; Q.combat.took(e); } }
        } else if (e.st === 'wind') { e.st_t += dt; if (!e.glint && e.st_t > 0.34) { e.glint = true; Q.combat.glint(e, true); } if (e.st_t > 0.62) { e.st = 'strike'; e.st_t = 0; e.did = false; sound.sfx('swing', 2); addFx('arc', { x: e.x, y: e.y + 1.5, z: e.z, yaw: e.yaw, life: 0.25, s: 1.35, col: [1.2, 0.7, 1.6] }); } }
        else if (e.st === 'strike') {
          e.st_t += dt;
          if (!e.did && e.st_t > 0.1) { e.did = true; const ax = H.x - e.x, az = H.z - e.z; if (Math.hypot(ax, az) < 3.1 && Math.abs(angDiff(Math.atan2(ax, az), e.yaw)) < 1.3) Q.hurt(e.dmg || 2, e.x, e.z, 6); }
          if (e.st_t > 0.3) { e.st = 'rest'; e.st_t = 0; }
        } else { e.st_t += dt; if (e.st_t > 0.95) e.st = 'idle'; }
        e.y = floorY(e.x, e.z);
      }
      if (e.amb && d > 42) { e.dead = true; e.gone = true; }             // wandered off
  }
  const ms0 = (e) => (e.briar ? Q.briar() : mesh[e.type]);
  // whatever falls, falls: the body goes down, lies a moment, and sinks away
  const fallen = [];
  function layDown(e) {
    const ms = e.mesh || ms0(e); if (!e.anim || !ms?.as?.body || fallen.length > 11) return null; const k = e.type === 'foe' ? FIG * 1.06 * (e.K?.size || 1) * (e.boss ? 1.16 : 1) : e.type === 'hopper' ? 0.80 * e.scale : e.type === 'wisp' ? 0.92 * e.scale : e.scale;
    fallen.push({ ms, k, t: 0, x: e.x, y: e.y + (e.type === 'wisp' ? 0.2 : 0), z: e.z, yaw: Math.atan2(H.x - e.x, H.z - e.z), kx: (e.kx || 0) * 0.5, kz: (e.kz || 0) * 0.5, anim: e.anim, obj: R.object(), tint: e.tint || null, type: e.type, robe: e.type === 'wisp' }); const f = fallen[fallen.length - 1], P = e.anim.puppet, lim = X.level() > 1 ? 6 : 2;
    if (P?.solved && (e.type === 'foe' || e.type === 'still') && !Q.room && fallen.filter((q) => q.rag && !q.rag.asleep).length < lim) { const dx = e.x - H.x, dz = e.z - H.z, d = Math.hypot(dx, dz) || 1, w = Math.min(8, 2.6 + Math.hypot(e.kx || 0, e.kz || 0) * 0.75) / Math.sqrt(k); f.rag = createRag(P, e.obj.data, ms.as.body.joints, [dx / d * w, 1.6 + w * 0.22, dz / d * w], [dz / d * w * 0.55, (Math.random() - 0.5) * 3, -dx / d * w * 0.55], { floor: floorY, stones: Q.stonesNear, sea: (x, z) => groundY(x, z) < WATER_Y - 0.4 && Q.ice < 0.6, hit: (v) => { if (v > 7 && !(f.hitT > f.t)) { f.hitT = f.t + 0.3; sound.sfx('dull'); } } }); f.yaw = e.yaw; } return f;
  }
  function drawFallen(dt, opaque) {
    Q.limpN = 0; for (const f of fallen) if (f.rag && !f.rag.asleep) Q.limpN++;
    for (const f of fallen) {
      if (f.rag) {
        f.t += dt; const r = f.rag; r.step(dt); const sink = clamp((f.t - 1 - (f.wait || 1.6)) / 0.7, 0, 1); if (sink > 0) { const by = dt / 0.7 * 0.7 * f.k; for (let i = 1; i < r.p.length; i += 3) r.p[i] -= by; if (!f.puffed) { f.puffed = true; burst(r.p[0], r.p[1] + 0.3, r.p[2], 7, [0.7, 0.68, 0.62], 2.6); } } f.x = r.p[0]; f.z = r.p[2]; f.y = r.p[1]; if (f.thing) { f.thing.x = f.x; f.thing.z = f.z; }
        f.obj.set(scaled(M.trs(f.x, r.p[1] - 0.9 * f.k, f.z, f.yaw), f.k, f.k, f.k), f.t < 0.12 ? [1.7, 1.7, 1.7, 0.6] : f.tint, 0, 4, 0, 0, f.anim.pose(dt, { rag: r })); opaque.push({ mesh: f.ms, obj: f.obj, count: f.ms.count }); continue;
      }
      f.t += dt; const T = f.robe ? 0.75 : 1.0, stay = f.wait || (f.robe ? 0.25 : 1.1), sink = clamp((f.t - T - stay) / 0.7, 0, 1), mv = Math.max(0, 1 - f.t * 2.5) * dt; f.x += f.kx * mv; f.z += f.kz * mv; const j = f.anim.pose(dt, { act: 'down', u: Math.min(1, f.t / T), fade: 0.08 }), y = Math.max(f.robe ? f.y : -99, floorY(f.x, f.z)) - sink * 0.75 * f.k, w = f.k * (f.robe ? 1 - sink * 0.6 : 1 - sink * 0.15);
      f.obj.set(scaled(M.trs(f.x, y, f.z, f.yaw), w, w, w), f.t < 0.12 ? [1.7, 1.7, 1.7, 0.6] : f.robe ? [0.6, 0.85, 1.3, sink * 0.8] : f.tint, 0, 4, 0, 0, j); opaque.push({ mesh: f.ms, obj: f.obj, count: f.ms.count });
      if (sink > 0 && !f.puffed) { f.puffed = true; burst(f.x, y + 0.3, f.z, f.type === 'hopper' ? 12 : 7, f.robe ? [0.8, 1.1, 1.6] : [0.7, 0.68, 0.62], 2.6); }
    }
    for (let i = fallen.length - 1; i >= 0; i--) if (fallen[i].t > (fallen[i].wait ? fallen[i].wait + 1.7 : fallen[i].robe ? 1.7 : 2.8)) { if (fallen[i].thing) fallen[i].thing.gone = true; fallen[i].obj.destroy(); fallen.splice(i, 1); }
  }
  function drawEnemies(dt, opaque, blended) {
    drawFallen(dt, opaque);
    for (const e of Q.E) {
      if (e.draw) { e.draw(e, opaque, blended); continue; }
      const s = e.scale * e.born, body = ms0(e).as?.body, tint = e.flash > 0 ? [1.7, 1.7, 1.7, 0.7] : e.stun > 0 ? [0.55, 0.62, 0.95, 0.35 + 0.15 * Math.sin(Q.t * 20)] : e.burn > 0 ? [1.9, 0.8, 0.25, 0.35] : e.tint || null, ms = ms0(e);
      e.reelT = e.flash > 0.1 ? 0.28 : Math.max(0, (e.reelT || 0) - dt);
      if (body && (e.type === 'hopper' || e.type === 'wisp')) {
        if (!e.anim) e.anim = createPlayer({ walk: 'still_walk' });
        const rock = e.type === 'hopper', hop = e.st === 'hop', u = hop ? Math.min(1, e.st_t / 0.5) : 0, k = s * (rock ? 0.80 : 0.92); e.landT = Math.max(0, (e.landT || 0) - dt); const near = Math.atan2(H.x - e.x, H.z - e.z);
        const pose = e.stun > 0 ? { act: 'still_stun' } : e.reelT > 0 && !hop ? { act: 'hurt', fade: 0.04 } : rock ? (hop ? (u < 0.55 ? { act: 'still_wind', u: 0.35 + u * 1.18, fade: 0.08 } : { act: 'still_strike', u: (u - 0.55) / 0.45, fade: 0.03 }) : e.landT > 0 ? { act: 'still_rest', u: 1 - e.landT / 0.62, fade: 0.04 } : e.st_t < 0.32 && e.aware ? { act: 'still_wind', u: 0.35 * (1 - e.st_t / 0.32), fade: 0.1 } : { amp: 0, phase: 0, look: clamp(angDiff(near, e.yaw), -1, 1) })
          : e.reach > 0.02 ? { act: 'still_wind', u: 0.25 + e.reach * 0.6, fade: 0.16 } : { amp: 0.12, phase: e.t * 1.6, stoop: 0.42, look: 0 };
        e.aware = Math.hypot(H.x - e.x, H.z - e.z) < 15; const j = e.anim.pose(dt, pose), y = rock ? e.y + (e.air || 0) : e.y + 0.30 + Math.sin(e.t * 2.2) * 0.12;
        e.obj.set(scaled(M.trs(e.x, y, e.z, e.yaw), k, k, k), tint, 0, 4, 0, 0, j); opaque.push({ mesh: ms, obj: e.obj, count: ms.count }); continue;
      }
      if (e.type === 'still') {
        const wind = e.st === 'wind', strike = e.st === 'strike', rest = e.st === 'rest' && !(e.stun > 0);
        if (!e.anim) e.anim = createPlayer({ walk: 'still_walk' });
        if (e.briar && !body) { e.obj.set(scaled(M.trs(e.x, e.y, e.z, e.yaw), s, s, s), tint); opaque.push({ mesh: ms, obj: e.obj, count: ms.count }); continue; }
        const j = e.anim.pose(dt, e.stun > 0 ? { act: 'still_stun' } : e.reelT > 0 && !wind && !strike ? { act: 'hurt', fade: 0.04 } : wind ? { act: 'still_wind', u: Math.min(1, e.st_t / 0.62), fade: 0.1 } : strike ? { act: 'still_strike', u: Math.min(1, e.st_t / 0.3), fade: 0.03 } : rest ? { act: 'still_rest', u: Math.min(1, e.st_t / 0.95), fade: 0.05 } : { amp: e.amp || 0, phase: e.ph || 0 });
        e.obj.set(scaled(M.trs(e.x, e.y, e.z, e.yaw), s, s, s), wind ? [1, 0.25, 0.25, 0.25 + 0.2 * Math.sin(Q.t * 30)] : tint, 0, 4, e.amp || 0, 0, j);
      } else if (e.type === 'wisp') e.obj.set(scaled(M.trs(e.x, e.y + 1.1 + Math.sin(e.t * 2.2) * 0.14, e.z, e.yaw), s, s, s), tint);
      else { const sq = e.squash || 0; e.squash = Math.max(0, sq - 0.05); e.obj.set(scaled(M.trs(e.x, e.y + (e.air || 0), e.z, e.yaw), s * (1 + sq * 0.5), s * (1 - sq), s * (1 + sq * 0.5)), tint); }
      opaque.push({ mesh: ms, obj: e.obj, count: ms.count });
    }
  }
  // ---------------------------------------------------------------- small lives: they come back as the seasons do
  const flutters = [], WING = [[1.0, 0.96, 0.78], [1.0, 0.80, 0.28], [0.74, 0.88, 1.0], [1.0, 0.64, 0.48], [0.97, 0.97, 1.0]];
  function stepLife(dt) {
    const night = S.nightF > 0.55, wx = X.weather.now, dry = wx.rain < 0.05 && wx.wind < 1.6;
    const warm = dry && (S.season === 'Spring' || S.season === 'Summer');       // butterflies: while it is warm and dry
    const want = warm && !Q.swim.on && S.nightF < 0.35 ? 7 : 0;
    while (flutters.length < want) { const a = Math.random() * 6.28, r = 5 + Math.random() * 6; flutters.push({ x: H.x + Math.cos(a) * r, z: H.z + Math.sin(a) * r, h: 0.5 + Math.random() * 0.8, tx: H.x, tz: H.z, yaw: a, t: Math.random() * 9, col: WING[flutters.length % WING.length], obj: getObj() }); }
    for (const b of flutters) {
      b.t += dt; const far = Math.hypot(b.x - H.x, b.z - H.z);
      if (!want) { b.out = (b.out || 0) + dt * 0.9; if (b.out >= 1) b.gone = true; } else b.out = 0;                          // dusk or cold: they are gone in a moment
      if (far > 17) { const a = Math.random() * 6.28; b.x = H.x + Math.cos(a) * 9; b.z = H.z + Math.sin(a) * 9; b.tx = b.x; b.tz = b.z; }
      if (Math.hypot(b.tx - b.x, b.tz - b.z) < 0.5) { const a = Math.random() * 6.28, r = 2 + Math.random() * 7; b.tx = H.x + Math.cos(a) * r; b.tz = H.z + Math.sin(a) * r; }
      b.yaw += angDiff(Math.atan2(b.tx - b.x, b.tz - b.z) + Math.sin(b.t * 2.3) * 0.9, b.yaw) * Math.min(1, dt * 3);
      b.x += Math.sin(b.yaw) * dt * 1.25; b.z += Math.cos(b.yaw) * dt * 1.25;
    }
    for (let i = flutters.length - 1; i >= 0; i--) if (flutters[i].gone) { freeObj(flutters[i].obj); flutters.splice(i, 1); }
    const glow = dry && (S.season === 'Summer' || S.season === 'Spring');
    if (glow && night && X.level() < 2 && Q.fx.length < 44 && Math.random() < dt * 8) { const a = Math.random() * 6.28, r = 2.5 + Math.random() * 9, x = H.x + Math.cos(a) * r, z = H.z + Math.sin(a) * r;
      addFx('puff', { x, y: floorY(x, z) + 0.35 + Math.random() * 1.3, z, vx: (Math.random() - 0.5) * 0.5, vz: (Math.random() - 0.5) * 0.5, vy: 0.12 + Math.random() * 0.2, g: 0, life: 1.8 + Math.random() * 2.0, s: 0.085, col: [1.3, 1.8, 0.45] }); }
  }
  function drawLife(opaque) {
    for (const b of flutters) {
      const flap = 0.18 + 0.82 * Math.abs(Math.sin(b.t * 15)), y = floorY(b.x, b.z) + b.h + Math.sin(b.t * 3.1) * 0.18;
      const k = 1.25 * (1 - (b.out || 0)); b.obj.set(scaled(M.trs(b.x, y, b.z, b.yaw), k * flap, k, k), [b.col[0], b.col[1], b.col[2], 0.62]);
      opaque.push({ mesh: mesh.flutter, obj: b.obj, count: mesh.flutter.count, noShadow: true });
    }
  }
  function ambient(dt) {                                                // the valley is not empty between shrines
    if (!Q.story.wild() || (Q.spawnT -= dt) > 0) return; Q.spawnT = 3.5 + Math.random() * 4;
    const night = S.nightF > 0.6, st = Q.story.stage(), cap = Math.min(5, Math.floor(1 + st * 0.5 + (night ? 2 : 0)));
    const used = Q.E.reduce((s, e) => s + (e.dead ? 0 : +e.amb || 0), 0); if (used >= cap || Q.foes.bossBar() || Q.duels.on) return;      // (amb: how much of the valley's unrest one adversary is; a duel is left alone)
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * 6.28, r = 13 + Math.random() * 6, x = H.x + Math.cos(a) * r, z = H.z + Math.sin(a) * r;
      if (!inbounds(Math.floor(x), Math.floor(z)) || Q.story.safe(x, z) || Q.sites.safe(x, z)) continue;
      if (Q.foes.ambient(x, z, st, night, cap - used)) break;                       // which kind, and how strong, is the valley's own business (js/foes.js)
    }
  }

  // ---------------------------------------------------------------- props: anything the story stands in the world
  Q.add = (t) => { t.obj = t.obj || R.object(); t.y = t.y ?? heightAt(t.x, t.z); Q.things.push(t); Q.retint(t); return t; };
  Q.retint = (t) => { const s = t.s || 1; t.obj.set(scaled(M.trs(t.x, t.y + (t.dy || 0), t.z, t.yaw || 0), s, t.sy || s, s), t.tint || null, t.alpha ?? 1); };
  function drawThings(opaque, blended) {
    for (const t of Q.things) {
      if (t.gone || (t.x - cam.tx) ** 2 + (t.z - cam.tz) ** 2 > (t.far || 9500)) continue;      // (far: what is tall enough to be seen from further off)
      if (!t.hide && t.mesh) (t.blend ? blended : opaque).push({ mesh: t.mesh, obj: t.obj, count: t.count ?? t.mesh.count, noShadow: t.noShadow });
      t.draw?.(t, opaque, blended);
    }
  }
  // the village's public places have a use at the door
  const DOORS = {
    grave: { label: 'Read', icon: 'grave', act: () => { const g = X.civic.Z.graves.slice(-6).reverse(); U.say(g.length ? g.map(o => ['', `${o.name}, ${o.was}. ${o.born} to ${o.died}.${o.by ? ` ${o.by} keeps the stone.` : ''}`]) : ['No one lies here yet.']); } },
    shop: { label: 'Shop', icon: 'shop', act: () => Q.openShop() },
    hall: { label: 'Council', icon: 'hall', act: () => hall() },
    jail: { label: 'Look in', icon: 'jail', act: () => { const L = Object.keys(X.civic.Z.jail).map(id => S.villagers.find(v => v.id === id)).filter(Boolean); U.say(L.length ? L.map(v => [v.name, ['I was hungry. That is all it was.', 'Two more seasons. Tell them at home I am well.', 'You would have done the same.'][v.name.length % 3]]) : ['The lock-up is empty. The straw is fresh.']); } },
    post: { label: 'The watch', icon: 'post', act: () => { const w = Q.street.law.want >= 1; U.say([['The watch', w ? 'You have some nerve, coming here.' : X.civic.Z.war ? `Every man who can stand is on the road. ${X.civic.Z.war.n} will come again.` : 'Quiet. That is how we like it.']], w ? () => Q.street.confront() : null); } },
  };
  function hall() {
    const Z = X.civic.Z, v = Z.votes[0], war = Z.war, tired = Z.near.filter(n => n.mood < -0.2).sort((a, b) => a.mood - b.mood)[0], opts = [];
    if (H.mon >= 40) opts.push({ label: 'Give 40 mon to the common purse', act: () => { H.mon -= 40; S.res.mon += 40; sound.sfx('coin'); for (const p of S.villagers) X.civic.feel(p, 'love', 0.06); toast('The council thanks you.'); X.persist(); } });
    if (tired && H.mon >= 60) opts.push({ label: `Send a gift to ${tired.name} (60 mon)`, act: () => { H.mon -= 60; tired.mood = Math.min(1, tired.mood + 0.5); sound.sfx('coin'); toast(`${tired.name} will think better of you for a while.`); X.persist(); } });
    if (Q.legends.E.q?.k === 'true' && Q.legends.E.q.found == null && X.soc.knows('writing')) opts.push({ label: 'Look in the old book', pri: true, act: () => Q.legends.ledger() });
    if (Q.street.law.want >= 1) opts.push({ label: 'Give yourself up', act: () => Q.street.confront() });
    U.say([['The clerk', `${X.civic.form()}. The levy stands at ${Math.round((X.soc.E.levy || 0.08) * 100)} in the hundred${Z.law.cap ? ', and rents are capped' : ''}${Z.law.relief ? ', and the poor are fed from the common purse' : ''}.`], ...(v ? [['The clerk', `The last vote went ${v.yes} to ${v.no}, and it ${v.won ? 'passed' : 'failed'}.`]] : []), ['The clerk', war ? `We are at war with ${war.n}. Raiders come by the road.` : tired ? `${tired.name} is no friend to us just now. A gift might help.` : 'The other valleys are quiet.']], null, opts.length ? [...opts, { label: 'Good day' }] : undefined);
  }
  Q.hall = () => hall(); Q.watchTalk = () => DOORS.post.act();
  function findNear() {
    if (Q.air.aloft) { Q.near = null; Q.tree = null; U.prompt(Q.air.mode === 'glide' ? 'Dive' : Q.air.mode === 'carry' ? 'Hold on' : 'Fall', 'dive'); return; }
    if (Q.ship.on) { Q.near = null; Q.tree = null; U.prompt('Let go', 'hand'); return; }
    if (Q.gates.busy) { Q.near = null; Q.tree = null; U.prompt(Q.gates.busy.label, 'hand'); return; }
    if (Q.boat.on) { const use = Q.boat.use(); Q.near = { x: H.x, z: H.z, use }; Q.tree = null; U.prompt(use.label, use.icon); return; }
    if (Q.grip.on) { Q.near = null; Q.tree = null; U.prompt(Q.grip.lad ? 'Climbing' : 'Holding on', 'hand'); return; }
    if (Q.swim.on) { let b = null, bd = 9; for (const t of Q.things) { if (!t.use || t.gone || t.hide) continue; const d = Math.hypot(t.x - H.x, t.z - H.z) - (t.r || 0); if (d < (t.use.r || 1.7) && d < bd && (t.use.when ? t.use.when(t) : !Q.swim.under)) { bd = d; b = t; } } Q.near = b; Q.tree = null; U.prompt(b ? b.use.label : 'Surge', b ? b.use.icon || 'hand' : 'dive'); return; }
    if (Q.room) { const n = Q.rooms.near(); Q.near = H.st === 'dead' ? null : n; U.prompt(n ? n.use.label : 'Strike', n ? n.use.icon || 'talk' : Q.pack.icon()); U.kit({ ride: !!H.ride, swap: H.hand ? 'Throw' : 'Arms', icon: H.hand ? 'throw' : Q.pack.icon(), guard: false, poise: 1 }); return; }
    let best = null, bd = 1e9; const fight = Q.ginger.st === 'stand' || Q.E.some(e => !e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 4.5);      // with an adversary this close, the hand strikes: reading and talking wait
    if (!fight) for (const t of Q.things) { if (!t.use || t.gone || t.hide) continue; const d = Math.hypot(t.x - H.x, t.z - H.z) - (t.r || 0); if (d < (t.use.r || 1.7) && d < bd && (!t.use.when || t.use.when(t))) { bd = d; best = t; } }
    const work = !best && Q.things.some(t => t.hit && !t.gone && !t.hide && Math.hypot(t.x - H.x, t.z - H.z) - (t.hr || 0.5) < 1.9);      // something to break is in reach: the hand is for that, whoever happens to stand by
    if (!best && !work && !Q.E.some(e => !e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 8)) for (const v of S.villagers) {
      const d = Math.hypot(v.x - H.x, v.z - H.z); if (d < 1.9 && d < bd && !v.fall && !v.flee && !v.inn && !(S.nightF > 0.85 && !v.path && v.wait > 0 && v.now === 1)) { bd = d; best = { x: v.x, z: v.z, person: v, use: { label: 'Talk', icon: 'talk', act: () => Q.story.talk(v) } }; }
    }
    if (!fight && !work && !(best && !best.person)) { const a = Q.animals.near(); if (a && (!best || Math.hypot(a.x - H.x, a.z - H.z) < bd)) best = a; }
    if ((!best || best.person) && !fight && !work) for (const b of S.buildings) if (b.done && (DOORS[b.kind] || Q.rooms.has(b))) { const d = Math.hypot(b.fit.ent.x - H.x, b.fit.ent.z - H.z); if (d < (best ? 1.2 : 2.3) && d < bd) { bd = d; best = { x: b.fit.ent.x, z: b.fit.ent.z, use: Q.rooms.has(b) ? { label: 'Enter', icon: 'house', act: () => Q.rooms.enter(b) } : DOORS[b.kind] }; } }
    if (!best && !fight && !work && !H.hand) { const t = Q.wilds.near(); if (t) best = { x: t.x, z: t.z, loose: true, use: { label: 'Pick up', icon: 'hand', act: () => Q.wilds.take(t) } }; }
    const tree = !best && !fight && !work ? Q.wilds.treeNear(2.0) : null; Q.tree = tree;
    if (best?.person && !Q.toldHold) { Q.toldHold = true; toast('Tap to talk. Hold the button to strike.'); }
    const end = Q.combat.target(); if (end) best = null;
    Q.near = best; U.prompt(end ? 'Finish' : best ? best.use.label : tree ? 'Chop' : H.guard ? 'Heavy' : 'Strike', best ? best.use.icon || 'talk' : tree ? 'ono' : H.hand ? 'hand' : Q.pack.icon());
    U.kit({ ride: !!H.ride, swap: H.hand ? 'Throw' : 'Arms', icon: H.hand ? 'throw' : Q.pack.icon(), guard: H.guard, poise: (H.poise ?? 6) / 6 });
  }

  // ---------------------------------------------------------------- camera, guidance, map
  // looking at himself: the eye comes round in front, and he stands clear of the page
  const pal0 = () => { const p = H.obj.player?.puppet?.pal; return p ? Math.atan2(2 * (p[40] * p[42] + p[43] * p[41]), 1 - 2 * (p[40] * p[40] + p[41] * p[41])) : 0; };
  function mirror(dt) {
    const k = Math.min(1, dt * 7), tall = innerWidth < 720, zm = look2.zoom(), pal = zm && H.obj.player?.puppet?.pal, faces = pal ? Math.atan2(2 * (pal[40] * pal[42] + pal[43] * pal[41]), 1 - 2 * (pal[40] * pal[40] + pal[41] * pal[41])) : 0, yaw = H.yaw + (zm ? faces + 0.2 : 0.35) + (U.lookTurn || 0),      /* (faces: which way the head is turned just now, so that the face is what is seen) */ d = zm ? (tall ? 2.3 : 2.1) : tall ? 7.6 : 5.2,      /* (never nearer than two paces: the view cuts off whatever is within one, and would cut into the head) */ side = zm ? (tall ? 0 : -0.12) : tall ? 0 : -0.95, eyeUp = (look2.kit.eyeY - 0.035) * FIG * look2.tall - 0.19; /* (a photograph is taken from close by: the view cuts off whatever is within one pace of the eye, so nobody can stand in the way) */
    if (Q.photo) { cam.yaw = H.yaw + (pal0() || 0) + 0.2; cam.pitch = 0.04; cam.dist = 1.6; cam.tx = H.x; cam.tz = H.z; cam.ty = H.y + eyeUp; cam.rise = 0; cam.pull = 1; cam.fov = 26 * Math.PI / 180; return; }
    cam.yaw += angDiff(yaw, cam.yaw) * k; cam.pitch += (0.12 - cam.pitch) * k; cam.dist += (d - cam.dist) * k; const rx = Math.cos(yaw), rz = -Math.sin(yaw); cam.tx += (H.x - rx * side - cam.tx) * k; cam.tz += (H.z - rz * side - cam.tz) * k; cam.ty += (H.y + (zm ? eyeUp - (tall ? 0.135 : 0.0) : tall ? -0.42 : 0.95) - cam.ty) * k; cam.rise = 0; cam.pull = 1; cam.fov += ((zm ? (tall ? 25 : 17) : tall ? 46 : 34) * Math.PI / 180 - cam.fov) * k;
  }
  function stepCamera(dt) { if (Q.showing) { const w = Q.showing, k = Math.min(1, dt * 3.2); w.t += dt; if ((!U.dlg && w.t > 0.6) || Q.room || H.st === 'dead') Q.showing = null; else { w.yaw += dt * 0.1; const free = clamp((U.boxY || innerHeight) / innerHeight, 0.34, 1), D = w.dist * (0.55 + 0.45 / free), ty = w.y - (0.5 - free / 2) * 2 * Math.tan(cam.fov / 2) * D; let p = w.pitch; while (p < 1.1 && heightAt(w.x + Math.sin(w.yaw) * Math.cos(p) * D, w.z + Math.cos(w.yaw) * Math.cos(p) * D) + 0.9 > ty + Math.sin(p) * D) p += 0.06;      // (clear of the page below it, and never under the ground)
      cam.tx += (w.x - cam.tx) * k; cam.ty += (ty - cam.ty) * k; cam.tz += (w.z - cam.tz) * k; cam.dist += (D - cam.dist) * k; cam.pitch += (p - cam.pitch) * k; cam.yaw += angDiff(w.yaw, cam.yaw) * k; return; } }      // what has just been made, seen from all round
   
    if (Q.death.on && !window.__camHold && Q.death.view(cam, Q.raw || dt)) { clearView(dt); return; }
    if (!window.__camHold && Q.aim.view(cam, dt)) return;
    if (window.__camHold) return;                                       // test hook: the camera stays where a test put it
    const aloft = Q.air?.aloft; if (Math.abs(U.lookDX) + Math.abs(U.lookDY) > 0.5) view.free = 1.6; view.free = Math.max(0, (view.free || 0) - dt); cam.yaw -= U.lookDX * 0.0065;
    // drag on past the lowest the eye goes and the gaze lifts off the land, into the sky; dragging back, or walking on, brings it down again
    let tilt = U.lookDY * 0.004; if (view.gaze > 0 && tilt > 0) { const t = Math.min(view.gaze, tilt); view.gaze -= t; tilt -= t; }
    if (tilt) { const low = aloft ? -0.05 : 0.12, to = (aloft ? view.air ?? 0.27 : view.pitch) + tilt; if (to < low && !Q.room) view.gaze = Math.min(0.85, (view.gaze || 0) + low - to); if (aloft) view.air = clamp(to, low, 1.2); else view.pitch = clamp(to, low, 1.2); }
    if (Q.room) view.gaze = 0; else if (view.gaze > 0 && !view.free && !aloft && Math.hypot(H.vx, H.vz) > 1) view.gaze = view.gaze < 0.01 ? 0 : view.gaze * Math.max(0, 1 - dt * 1.4);
    cam.gaze = (cam.gaze || 0) + ((U.dlg ? 0 : view.gaze || 0) - (cam.gaze || 0)) * Math.min(1, dt * 8);
    if (!told && S.nightF > 0.8 && !Q.room && !U.dlg) { told = true; try { if (!localStorage.getItem('kawabe-stars')) { localStorage.setItem('kawabe-stars', '1'); toast('The stars are out. Drag up to look at the sky.'); } } catch {} }
    if (aloft && !view.free) cam.yaw += angDiff(H.yaw - Math.PI, cam.yaw) * Math.min(1, dt * 1.5); U.lookDX = U.lookDY = 0; cam.yaw += U.turn() * dt * 1.9;
    view.dist = clamp(view.dist * U.zoom, 6.5, 46); U.zoom = 1;
    if (Q.room) { const wide = innerWidth > innerHeight; view.pitch = clamp(view.pitch, 0.42, 0.95); view.dist = clamp(view.dist, 6, wide ? 9.5 : 11); cam.yaw = clamp(angDiff(cam.yaw, 0), -0.34, 0.34); }      // under a roof the eye keeps to the room: not out through a wall, nor up into nothing
    // while a tall dialogue box fills the lower screen, the view slides so the speakers stand in the clear above it
    // Q.eye: someone the wayfarer is speaking with across a few paces; while the talk lasts the view holds them both
    if (Q.eye && !U.dlg && (Q.eye.t = (Q.eye.t || 0) + dt) > 0.4) Q.eye = null;
    const eye = Q.eye, pr = U.boxY > 0 ? X.project([H.x, H.y + 1, H.z]) : null, pe = pr && eye ? X.project([eye.x, H.y + 1, eye.z]) : null, low = pr ? (pe ? Math.max(pr[1], pe[1]) : pr[1]) : 0;
    lift = pr ? clamp(lift + (low - U.boxY * 0.62) * 0.1 * dt, 0, 9) : lift * Math.max(0, 1 - dt * 5);
    let back = lift; while (back > 0 && X.groundY(H.x + Math.sin(cam.yaw) * back, H.z + Math.cos(cam.yaw) * back) > H.y + 0.6) back = Math.max(0, back - 0.5);
    const fight = Q.combat.view(dt);
    const near2 = eye && !Q.room && X.groundY((eye.x + H.x) / 2, (eye.z + H.z) / 2) < H.y + 0.6 ? 0.5 : 0, k = Math.min(1, dt * 7), ex = near2 ? (eye.x - H.x) * near2 : 0, ez = Q.room ? clamp(Q.room.cz - 0.9 - H.z, -1.7, 1.2) : near2 ? (eye.z - H.z) * near2 : 0;      // (never looking at the inside of a hill)
    cam.tx += (H.x + H.vx * 0.22 + Math.sin(cam.yaw) * back + ex + fight.ox - cam.tx) * k; cam.tz += (H.z + H.vz * 0.22 + Math.cos(cam.yaw) * back + ez + fight.oz - cam.tz) * k;
    if (Q.room) { const side = Math.max(0, Q.room.w / 2 - 2.6); cam.tx = clamp(cam.tx, Q.room.cx - side, Q.room.cx + side); }
    cam.ty = (cam.ty ?? H.y + 1) + (H.y - (H.hop ? H.high * 0.6 : 0) + (aloft ? 2.1 : H.ride ? 1.75 : 1) - (cam.ty ?? H.y + 1)) * Math.min(1, dt * (aloft ? 9 : 5));
    const vista = Q.room || aloft || U.dlg ? 0 : Q.landmarks?.vista(H.x, H.z) || 0, wide0 = Math.min(view.dist * (1 + 0.6 * vista), Math.max(view.dist, 30)), close = Q.room || aloft || U.dlg ? 0 : fight.fin, far = (wide0 - Math.max(0, wide0 - 11) * 0.5 * fight.w) * (1 - close) + Math.min(wide0, 8.4) * close;      // near a great landmark the eye stands back and lowers, so the whole of it shows
    cam.pitch += ((aloft ? view.air ?? 0.27 : U.dlg ? Math.min(view.pitch, 0.44) : view.pitch * (1 - 0.48 * inTown) - (vista * 0.85 + close * 0.9) * Math.max(0, view.pitch - 0.36)) - cam.pitch) * Math.min(1, dt * (aloft ? 2.4 : U.dlg ? 3 : 8)); cam.dist += (far * (aloft ? 0.92 + 0.02 * Q.air.v : 1) * (U.dlg ? 0.66 : 1) * (H.ride ? 1.12 + 0.02 * H.ride.v : 1) * (Q.swim.under ? 0.62 : 1) * Q.ship.back() * (1 - (aloft ? 0 : 0.26) * inTown) - cam.dist) * Math.min(1, dt * 5);
    cam.fov = (innerWidth < innerHeight ? 46 : 34) * Math.PI / 180;
    clearView(dt); townView(dt);
  }
  // in the streets of Kagari the eye comes down behind him, as in the film, and keeps out of the houses
  let inTown = 0; function townView(dt) { const C = Q.city, on = C && !Q.room && C.inside(); inTown = clamp(inTown + (on ? dt : -dt) * 1.2, 0, 1); Q.inTown = inTown; if (!on) return; const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), sx = Math.sin(cam.yaw) * cp, sz = Math.cos(cam.yaw) * cp; let to = 1; for (let k = 3; k <= 16; k++) { const s = cam.dist * k / 16; if (cam.ty + 0.4 + sp * s < C.roof(cam.tx + sx * s, cam.tz + sz * s)) { to = Math.max(0.34, (k - 1) / 16); break; } } cam.pull += (to - cam.pull) * Math.min(1, dt * (to < cam.pull ? 10 : 2)); }
  // Is the line from him to the eye free of the ground, with a little to spare? If not, the eye climbs until it is; if even from above it is not, it comes nearer.
  const lie = (x, z) => Math.max(X.groundY(x, z), Q.air?.floor(x, z) ?? -99), clearAt = (pitch, dist) => { const cp = Math.cos(pitch), sp = Math.sin(pitch), sx = Math.sin(cam.yaw) * cp, sz = Math.cos(cam.yaw) * cp; for (let k = 1; k <= 12; k++) { const s = dist * k / 12; if (cam.ty + sp * s < lie(cam.tx + sx * s, cam.tz + sz * s) + 0.6 + 0.06 * s) return false; } return true; };
  let climb = 0, near = 1, seen = 0; cam.rise = 0; cam.pull = 1;
  function clearView(dt) {
    if (Q.room || Q.swim.under) { cam.rise = climb = 0; cam.pull = near = 1; return; }
    if ((seen -= dt) <= 0) { seen = 0.09; let up = 0; while (up < 1.2 && cam.pitch + up < 1.45 && !clearAt(cam.pitch + up, cam.dist)) up += 0.07; climb = up; near = 1; if (up > 0 && !clearAt(cam.pitch + up, cam.dist)) for (near = 0.9; near > 0.15 && !clearAt(cam.pitch + up, cam.dist * near); near -= 0.1); }
    cam.rise += (climb - cam.rise) * Math.min(1, dt * (climb > cam.rise ? 9 : 1.6)); cam.pull += (near - cam.pull) * Math.min(1, dt * (near < cam.pull ? 9 : 1.6));
  }
  function stepGuide() {
    const long = Q.saga && (beyondBy(H.x, H.z) > 30 || Q.story.stage() >= 5) && Q.saga.goal();      // out in the country the long story leads, ahead of an errand not yet taken on
    const g = Q.goal = Q.riding.goal() || Q.ginger.goal() || Q.monastery?.goal() || Q.voyage.goal() || Q.wonders.goal() || (Q.missions.active ? null : long) || Q.missions.goal() || long || Q.story.goal(); U.objective(g ? g.text : '');      // an errand taken on comes first; set it down and the tale's own aim returns
    if (!g || g.x == null) { U.dist(null); U.arrow(0, 0, 0, false); return; }
    const d = Math.hypot(g.x - H.x, g.z - H.z), W = innerWidth, Hh = innerHeight, pad = 46, p = X.project([g.x, heightAt(g.x, g.z) + 4.4, g.z]); U.dist(d);
    if (p && p[0] > pad && p[0] < W - pad && p[1] > 130 && p[1] < Hh - 200) U.arrow(p[0], p[1] + Math.sin(Q.t * 4) * 4, Math.PI, d > 7);
    else { const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), dx = g.x - cam.tx, dz = g.z - cam.tz, a = Math.atan2(cy * dx - sy * dz, -sy * dx - cy * dz); U.arrow(W / 2 + Math.sin(a) * (W / 2 - pad), Hh / 2 - 20 - Math.cos(a) * (Hh / 2 - 170), a, true); }
  }
  // the map: ground becomes known as it is walked; marks come from the village, the tale and the wayfarer's own mark
  const map = Q.map = createMap({ solid: X.solid, roadDist: X.roadDist }), trail = []; let mapT = 0;
  Q.mapNow = () => { mapT = 0; stepMap(0); };
  const BUILT = { shop: ['The store', 'It sells what a wayfarer needs, and buys what one finds.'], hall: ['The council hall', 'Laws are put to the vote here.'], jail: ['The lock-up', 'For those who took what was not theirs.'], grave: ['The burial ground', 'The village remembers its dead here.'], post: ['The guard post', 'The watch keeps the road from here.'], house: ['A house', 'A family lives here.'], store: ['A storehouse', 'The village keeps its rice, wood and stone here.'], tower: ['A watchtower', 'It keeps an eye on the valley.'], bridge: ['The bridge', 'It carries the road over the river.'],
    field: ['A rice field', 'Farmers tend it; it adds to the harvest.'], workshop: ['The workshop', 'Weavers work here, and smiths once it has a forge.'], market: ['The market', 'Merchants trade here, and caravans call.'], school: ['The school', 'Children learn here, and the village learns faster.'], mill: ['The mill', 'Its wheel turns the harvest into more meals.'] };
  function stepMap(dt) {
    if ((mapT -= dt) > 0) return; mapT = 0.25;
    if (Q.air.aloft) map.reveal(H.x, H.z, 14 + Math.min(26, Q.air.alt * 0.7)); else { map.reveal(H.x, H.z); if (!Q.room) map.tread(H.x, H.z); }      // (from high up a great deal is seen at once)
    { const n = trail.length; if (!n || Math.hypot(trail[n - 2] - H.x, trail[n - 1] - H.z) > 2.5) { trail.push(+H.x.toFixed(1), +H.z.toFixed(1)); if (trail.length > 1200) trail.splice(0, 2); } }      // where the wayfarer has lately walked
    const season = (S.season || 'Spring').toLowerCase();
    const marks = []; for (const b of S.buildings) if (b.done && BUILT[b.kind]) marks.push({ id: b.id, kind: b.kind, x: b.x, z: b.z, c: b.kind === 'bridge' ? '#c9a06a' : '#efe2c6', name: BUILT[b.kind][0], note: BUILT[b.kind][1] });
    for (const m of Q.story.marks()) marks.push(m); for (const m of Q.holdings?.marks() || []) marks.push(m); for (const m of Q.sites.marks()) marks.push(m); for (const m of Q.foes.marks()) marks.push(m); for (const m of Q.missions.marks()) marks.push(m); for (const m of Q.company.marks()) marks.push(m); for (const m of Q.ginger.marks()) marks.push(m); for (const m of Q.shura.marks()) marks.push(m); for (const m of Q.folk.marks()) marks.push(m); for (const m of Q.legends.marks()) marks.push(m); for (const m of Q.court.marks()) marks.push(m); for (const m of Q.band.marks()) marks.push(m); for (const m of Q.wonders.marks()) marks.push(m); for (const m of Q.boat.marks()) marks.push(m); for (const m of Q.ship.marks()) marks.push(m); for (const m of Q.voyage.marks()) marks.push(m); for (const m of Q.gates.marks()) marks.push(m); for (const m of Q.promises.marks()) marks.push(m); for (const m of Q.teller.marks()) marks.push(m); for (const m of Q.horse.marks()) marks.push(m); for (const m of Q.stable.marks()) marks.push(m); for (const m of Q.duels.marks()) marks.push(m); for (const m of Q.belfry.marks()) marks.push(m); for (const m of Q.air.marks()) marks.push(m); if (Q.hamlets) for (const m of Q.hamlets.marks()) marks.push(m); for (const m of Q.trade.marks()) marks.push(m); if (Q.monastery) for (const m of Q.monastery.marks()) marks.push(m); marks.push(Q.lands.mark());
    if (Q.way) marks.push({ id: 'way', kind: 'way', x: Q.way.x, z: Q.way.z, c: '#ffffff', always: true, label: Q.way.name, name: 'Your mark', note: 'A thread of light stands over it until you arrive.' });
    const g = Q.goal, data = { season, hero: H, target: g && g.x != null ? g : null, marks, people: S.villagers, trail }; Q.atlas?.feed(data); U.map(map, data);
    if (Q.way && Math.hypot(Q.way.x - H.x, Q.way.z - H.z) < (Q.way.path ? 5.5 : 3)) { Q.way = null; toast('You have reached your mark.'); sound.sfx('ui'); }
  }

  // ---------------------------------------------------------------- menu, modes, the frame
  const nextOf = (L, v) => L[(L.indexOf(v) + 1) % L.length], SKIES = [null, 'clear', 'cloud', 'wind', 'fog', 'rain', 'storm'];
  const menuState = () => ({ fps: X.fps(), season: X.weather.lock != null ? 'Winter, until the bell' : X.weather.holdSeason == null ? 'Turning' : X.weather.SEASONS[X.weather.holdSeason], sky: X.weather.holdKind ? X.weather.info.name : 'Changing', pace: X.pace(), light: { auto: 'Auto', day: 'Day', dusk: 'Evening', night: 'Night' }[S.light], gfx: X.gfx(), sound: !sound.on ? 'Off' : sound.state === 'running' ? 'On' : 'Starting\u2026', evo: S.evolve ? 'On' : 'Off', done: Q.story.done, skipArmed: !!Q.skipArm, voices: Q.voice.label(), voicesOk: true });
  function menu(a) {
    if (a === 'open') { if (Q.mode === 'adv' && !U.dlg) U.menu(true, menuState()); }
    else if (a === 'shops') { U.menu(false); U.shops(true, Q.trade.view(), H.mon); }
    else if (a === 'land') { U.menu(false); if (!U.dlg && Q.cut <= 0) { if (H.ride || Q.air.aloft || Q.mode !== 'adv') toast('Stand on your own two feet first.'); else Q.holdings?.offer(); } }
    else if (a === 'look') { U.menu(false); if (Q.room || H.ride || Q.air.aloft || H.st !== 'free') return toast('Stand on open ground first.'); Q.look2.open(); }
    else if (a === 'close') { U.maker?.(false); Q.atlas.show(false); Q.company.panel(false); Q.scenes?.panel(false); Q.music.close(); U.shops(false); U.help(false); U.menu(false); U.journal(false); U.minds(false); Q.skipArm = Q.newArm = false; }
    else if (a === 'minds') { if (!U.dlg) { U.minds(true); X.showMinds?.(); } }
    else if (a === 'scenes') { U.menu(false); U.journal(false); if (U.dlg || Q.cut > 0) return; if (!Q.scenes) return toast('Kagari lies beyond the home valley. Go back to Kawabe first.'); Q.scenes.panel(true); }
    else if (a === 'company') { U.menu(false); U.journal(false); if (!U.dlg) Q.company.panel(true); }
    else if (a === 'map') { U.menu(false); press('map'); }
    else if (a === 'path') { if (!U.dlg) { menu('journal'); U.tab('path'); } }
    else if (a === 'journal') { if (!U.dlg) { U.journal(true, { tale: Q.story.journal() + Q.storm.journalHTML() + Q.promises.journalHTML() + Q.riding.journalHTML() + Q.voyage.journalHTML() + Q.wonders.journalHTML() + Q.band.journalHTML() + (Q.court?.journalHTML() || '') + (Q.legends?.journalHTML() || '') + (Q.saga?.journalHTML() || '') + Q.foes.journalHTML() + Q.missions.journalHTML() + Q.stable.journalHTML() + Q.ginger.journalHTML() + Q.shura.journalHTML() + Q.folk.journalHTML() + Q.music.journalHTML() + Q.moves.journalHTML() + (Q.monastery?.journalHTML() || '') + (Q.hamlets?.journalHTML() || '') }); U.tale(Q.talk.can() || Q.talk.lastTale ? { text: Q.talk.lastTale, can: Q.talk.can(), tell: (el, after) => Q.talk.tale(el, after) } : null); mapT = 0; stepMap(1); } }
    else if (a === 'make') { U.menu(false); U.journal(false); if (!U.dlg && Q.mode === 'adv') U.maker(true); }
    else if (a.startsWith('tale-drop:')) { U.journal(false); Q.wonders.letGo(); }
    else if (a.startsWith('band-call:')) Q.band.call(a.slice(10));
    else if (a.startsWith('kin:')) { if (Q.legends.press(a.slice(4))) { U.journal(false); menu('journal'); } }
    else if (a === 'film') { U.menu(false); U.journal(false); if (Q.room || U.dlg) toast('Step outside first, and the film can be shown.'); else { if (H.ride) Q.horse.down(true); X.film(); } }
    else if (a === 'build') { U.menu(false); U.journal(false); if (!U.dlg && Q.cut <= 0) X.setMode(Q.mode === 'build' ? 'adv' : 'build'); }
    else if (a === 'help') { U.menu(false); U.journal(false); U.minds(false); U.help(true); }
    else if (a === 'fps') { X.fps(true); U.menu(true, menuState()); }
    else if (a === 'light') { X.cycleLight(); U.menu(true, menuState()); }
    else if (a === 'pace') { X.pace(true); U.menu(true, menuState()); }
    else if (a === 'season') { if (X.weather.lock == null) X.weather.hold('season', nextOf([null, 0, 1, 2, 3], X.weather.holdSeason)); U.menu(true, menuState()); }
    else if (a === 'sky') { X.weather.hold('sky', nextOf(SKIES, X.weather.holdKind)); U.menu(true, menuState()); }
    else if (a === 'gfx') { X.gfx(true); U.menu(true, menuState()); }
    else if (a === 'record') { U.menu(false); X.record(); }
    else if (a === 'bench') { U.menu(false); X.measure(); }
    else if (a === 'sound') { sound.mute(sound.on); U.menu(true, menuState()); X.persist(); }
    else if (a === 'voices') { Q.voice.cycle(); U.menu(true, menuState()); X.persist(); }
    else if (a === 'evo') { X.toggleEvolve(); U.menu(true, menuState()); }
    else if (a === 'ledger') { U.menu(false); X.openLedger(); }
    else if (a === 'skip') { if (Q.skipArm) { Q.skipArm = false; U.menu(false); Q.story.skip(); } else { Q.skipArm = true; U.menu(true, menuState()); } }
    else if (a === 'new') { if (Q.newArm) X.newGame(); else { Q.newArm = true; toast('Tap New game again to erase this save'); } }
  }
  Q.press = press;
  Q.setMode = (m) => {
    if (m === 'build') { Q.rooms?.leave(true); Q.fightT = 0; Q.fighting = false; sound.set('scene', 'country'); }
    Q.mode = m; U.active = m === 'adv'; U.release(); document.body.classList.toggle('adv', m === 'adv'); document.body.classList.toggle('build', m === 'build');
    if (m === 'build') { cam.fov = 30 * Math.PI / 180; cam.ty = 0.9; cam.pitch = 0.6; cam.dist = innerWidth < innerHeight ? 46 : 34; U.arrow(0, 0, 0, false); }
    else { cam.tx = H.x; cam.tz = H.z; cam.ty = H.y + 1; }
  };
  Q.after = (sec, fn) => Q.seq.push({ t: sec, fn });
  Q.update = (dt) => {
    Q.t += dt; U.tick(dt); sound.tick(); if (Q.loaded) { Q.company.net(dt); Q.company.step(dt); }
    if (U.lookOpen && Q.mode === 'adv') return mirror(dt); if (Q.mode !== 'adv') Q.music.still(); if (Q.mode !== 'adv' || U.paused) return;
    if (Q.wheel.open) { U.lookDX = U.lookDY = 0; stepCamera(dt); return; }      // while something is being chosen, the world waits
    if (Q.stop > 0) { Q.stop -= dt; stepCamera(dt); return; }            // a hit lands: the world holds its breath
    if (Q.slow > 0) { Q.slow -= dt; Q.raw = dt; dt *= 0.34; } else Q.raw = dt;                       // a blade turned in time, or the last of them falling
    Q.cut = Math.max(0, Q.cut - dt); Q.shake = Math.max(0, Q.shake - dt * 1.6);
    for (const s of Q.seq) if ((s.t -= dt) <= 0) { s.done = true; s.fn(); } Q.seq = Q.seq.filter(s => !s.done);
    const frozen = !!U.dlg || Q.cut > 0;
    if (Q.room) {                                                         // indoors: only the wayfarer, the room and those in it
      stepHero(dt); if (Q.room && !frozen) Q.rooms.step(dt); Q.trade.step(dt); Q.music.step(dt); if (Q.cage) Q.street.step(dt); stepCamera(dt); findNear(); U.dist(null); U.arrow(0, 0, 0, false); U.boss(null, 0); U.hearts(H.hp, H.max); U.mon(H.mon); U.level(Q.path); U.items(H.lantern, H.bell, H.cdL / 2.6, H.cdN / 4); U.quick(Q.pack.quickState()); sound.set('mood', 0); sound.set('scene', night() ? 'night' : 'country'); return;
    }
    const up = Q.air.aloft || Q.air.high;                                // off the ground, nothing down there takes any notice of him, nor he of it
    Q.combat.step(dt); stepHero(dt); Q.storm.step(dt); Q.aim.step(dt); if (!frozen) { stepEnemies(dt); if (!up && !Q.swim.on && !Q.company.junior()) ambient(dt); stepLife(dt); minds?.hush.watch(dt, H, Q.E); }
    if (minds && !Q.toldHush && minds.hush.trust > 0.25 && !U.dlg && Q.cut <= 0) { Q.toldHush = true; toast('The still things have begun to guess your step. The pale ring shows where they expect you: change how you move.'); }
    if (!Q.air.aloft) stepDrops(dt); Q.story.step(dt, frozen || up); if (!frozen) { if (!up) { Q.missions.step(dt); Q.sites.step(dt); Q.foes.step(dt); } Q.street.step(dt); Q.blaze.step(dt); Q.blaze.sky(dt); Q.wilds.step(dt); Q.beasts?.step(dt); Q.holdings?.step(dt); Q.landmarks?.step(dt); Q.monastery?.step(dt); Q.band.step(dt); Q.wonders.step(dt); Q.mountain?.step(dt); Q.seabed.step(dt); Q.boat.tick(dt); Q.ship.tick(dt); Q.voyage.step(dt); Q.gates.step(dt); Q.orders.step(dt); Q.promises.step(dt); Q.teller.step(dt); Q.riding.step(dt); Q.bodies.step(dt); Q.tracks.step(dt); Q.towns?.step(dt); Q.city?.step(dt); Q.scenes?.step(dt); Q.ginger.step(dt); Q.shura.step(dt); Q.folk.step(dt); Q.legends.step(dt); if (!up) Q.duels.step(dt); Q.path.step(dt); } if (!frozen) Q.air.step(dt); if (!frozen) Q.hamlets?.step(dt); Q.trade.step(dt); Q.music.step(dt); Q.belfry.step(dt); if (!frozen) Q.stable.step(dt); Q.horse.step(dt); stepCamera(dt); findNear(); stepGuide(); stepMap(dt);
    U.hearts(H.hp, H.max); U.mon(H.mon); U.level(Q.path); U.items(H.lantern, H.bell, H.cdL / 2.6, H.cdN / 4); U.quick(Q.pack.quickState());
    const bb = Q.story.bossBar() || Q.foes.bossBar() || Q.duels.bar() || Q.shura.bar() || Q.horse.bar(); U.boss(bb ? bb[0] : null, bb ? bb[1] : 0);
    const threat = Q.E.some(e => !e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 11);
    sound.set('layers', Q.story.stage()); sound.set('mood', bb ? 2 : threat ? 1 : 0); 
    // the fight's own music comes in as soon as something is close and means it, and stays a few breaths after; otherwise the countryside plays by day, and its night music after dark
    const close = threat || Q.street.resisting || (bb && Q.story.scene() !== 'boss'); Q.fightT = close ? Math.min(5, (Q.fightT || 0) + dt * 12) : Math.max(0, (Q.fightT || 0) - dt); if (H.st === 'dead' || Q.cage) Q.fightT = 0;
    sound.set('scene', Q.story.scene() === 'boss' || Q.fightT > (Q.fighting ? 0 : 4) ? 'fight' : night() ? 'night' : 'country'); Q.fighting = Q.fightT > (Q.fighting ? 0 : 4);
  };
  let dark = false; const night = () => (dark = S.nightF > (dark ? 0.45 : 0.62));      // (it does not dither at dusk)
  // the way shown on the map, on the ground: small lights, one every few paces, as far ahead as one can use. They go out as he passes
  const wisps = []; function lights(blended) {
    const P = Q.way.path, n = P.length / 3; let at = Q.way.leg || 0, bd = 1e9; for (let i = at; i < Math.min(n, at + 30); i++) { const d = (P[i * 3] - H.x) ** 2 + (P[i * 3 + 2] - H.z) ** 2; if (d < bd) { bd = d; at = i; } } Q.way.leg = at; let k = 0, left = 5, x = P[at * 3], z = P[at * 3 + 2];
    for (let i = at + 1; i < n && k < 9; i++) { const dx = P[i * 3] - x, dz = P[i * 3 + 2] - z, l = Math.hypot(dx, dz); let t = left; while (t <= l && k < 9) { const px = x + dx * t / l, pz = z + dz * t / l, o = wisps[k] || (wisps[k] = R.object()), b = 0.5 + 0.5 * Math.sin(Q.t * 2.6 - k * 0.8), y = Math.max(X.groundY(px, pz), WATER_Y); o.set(scaled(M.trs(px, y + 0.12 + b * 0.05, pz, 0), 0.07, 0.55 + b * 0.35, 0.07), [2.6, 2.0, 1.1, 1], (0.30 + 0.45 * b) * (1 - k / 10)); blended.push({ mesh: mesh.pillar, obj: o, count: mesh.pillar.count }); k++; t += 6; } left = t - l; x = P[i * 3]; z = P[i * 3 + 2]; }
  }
  Q.drawIn = (dt, opaque, blended) => { drawHero(dt, opaque); drawFx(U.paused ? 0 : dt, blended); };
  Q.draw = (dt, opaque, blended) => {
    if (Q.slow > 0) dt *= 0.34; Q.dt = dt; Q.voice.step(); Q.combat.hud(); Q.animals.draw(dt, opaque); Q.company.draw(dt, opaque); Q.seabed.draw(dt, opaque); Q.boat.draw(opaque); Q.ship.draw(opaque); Q.voyage.draw(opaque); Q.gates.draw(opaque); Q.riding.draw(opaque); drawThings(opaque, blended); Q.sites.draw(opaque, blended); Q.foes.draw(opaque); Q.bodies.draw(opaque); Q.hazards.draw(opaque); Q.aim.draw3(opaque); Q.hook.draw(opaque); Q.wilds.draw(opaque); Q.beasts?.draw(U.paused ? 0 : dt, opaque); Q.towns?.draw(opaque); Q.city?.draw(opaque); Q.scenes?.draw(opaque, blended); Q.landmarks?.draw(opaque); Q.monastery?.draw(opaque); Q.mountain?.draw(opaque); Q.ginger.draw?.(opaque); Q.stable.draw(dt, opaque); Q.horse.draw(dt, opaque); Q.air.draw(U.paused ? 0 : dt, opaque, blended); if (Q.mode === 'adv' && !Q.air.aloft) mark(opaque, blended); drawEnemies(dt, opaque, blended); drawDrops(opaque); drawLife(opaque); if (Q.mode === 'adv') Q.street.draw(dt, opaque); if (Q.mode === 'adv' || H.st !== 'dead') drawHero(dt, opaque);
    const g = Q.goal;
    const gd = g && g.x != null ? Math.hypot(g.x - H.x, g.z - H.z) : 0;
    if (Q.mode === 'adv' && gd > 12) {                                  // a thread of gold over where the tale goes next: fine up close, bolder from afar
      const y = heightAt(g.x, g.z), w = clamp(gd * 0.006, 0.09, 0.3); beaconA.set(scaled(M.trs(g.x, y, g.z, 0), w, 30, w), [2.2, 1.6, 0.55, 1], 0.42); blended.push({ mesh: mesh.pillar, obj: beaconA, count: mesh.pillar.count });
      beaconB.set(scaled(M.trs(g.x, y + 4.4 + Math.sin(Q.t * 2.5) * 0.25, g.z, Q.t * 1.5), 1.5, 1.5, 1.5), null, 0.95); blended.push({ mesh: mesh.diamond, obj: beaconB, count: mesh.diamond.count });
    }
    const pn = Q.mode === 'adv' ? Q.story.pin() : null, pd = pn ? Math.hypot(pn.x - H.x, pn.z - H.z) : 0;
    const wd = Q.mode === 'adv' && Q.way ? Math.hypot(Q.way.x - H.x, Q.way.z - H.z) : 0;
    if (wd > 6) { const w = clamp(wd * 0.005, 0.07, 0.2); beaconD.set(scaled(M.trs(Q.way.x, heightAt(Q.way.x, Q.way.z), Q.way.z, 0), w, 22, w), [2.0, 1.9, 1.75, 1], 0.36); blended.push({ mesh: mesh.pillar, obj: beaconD, count: mesh.pillar.count }); if (Q.way.path && !Q.room) lights(blended); }
    if (pd > 7) { const w = clamp(pd * 0.005, 0.07, 0.22); beaconC.set(scaled(M.trs(pn.x, heightAt(pn.x, pn.z), pn.z, 0), w, 24, w), [0.7, 1.7, 2.3, 1], 0.4); blended.push({ mesh: mesh.pillar, obj: beaconC, count: mesh.pillar.count }); }
    if (minds && minds.hush.show && Q.mode === 'adv' && H.st !== 'dead') {         // where the Hush expects the next step to land
      let foe = null, fd = 12; for (const e of Q.E) { if (e.dead) continue; const d = Math.hypot(e.x - H.x, e.z - H.z); if (d < fd) { fd = d; foe = e; } }
      const ld = foe ? minds.hush.lead(H, foe.x, foe.z) : NOLEAD, len = Math.hypot(ld[0], ld[1]);
      if (len > 0.3) { const gx = H.x + ld[0], gz = H.z + ld[1], r = 0.42 + 0.05 * Math.sin(Q.t * 7); ghost.set(scaled(M.trs(gx, floorY(gx, gz) + 0.1, gz, 0), r, 1, r), [1.5, 0.75, 1.9, 1], clamp(len * 0.5, 0, 0.6)); blended.push({ mesh: mesh.ring, obj: ghost, count: mesh.ring.count }); }
    }
    drawFx(Q.mode === 'adv' && !U.paused ? dt : 0, blended);
  };
  // a pale ring under whoever the next blow will find; gold while they are open to it
  const under = R.object(); function mark(opaque, blended) { if (H.st === 'dead') return; const aim = using().aim || 6; let b = null, bd = aim; for (const e of Q.E) if (!e.dead) { const d = Math.hypot(e.x - H.x, e.z - H.z) - (e.rad || 0.4); if (d < bd) { bd = d; b = e; } } if (!b) return; const r = (b.rad || 0.5) * 1.5 + 0.25, open = b.stun > 0 || H.riposte > 0; under.set(scaled(M.trs(b.x, floorY(b.x, b.z) + 0.07, b.z, 0), r, 1, r), open ? [2.0, 1.6, 0.6, 1] : [0.95, 0.98, 1.05, 1], open ? 0.7 : 0.34); blended.push({ mesh: mesh.ring, obj: under, count: mesh.ring.count }); }
  const beaconA = R.object(), beaconB = R.object(), beaconC = R.object(), beaconD = R.object(), ghost = R.object();
  // what the renderer needs from the adventure this frame
  Q.view = () => {
    const n = S.nightF, base = H.lantern ? 1 : 0.4, k = Math.max(n > 0.25 ? (n - 0.25) / 0.75 * base : 0, H.lit * 1.3), rad = Math.max((H.lantern ? 11 : 6) * (1 + H.lit * 0.5), Q.storm.glow() > 0 ? 7 : 0), sh = Q.shake, w = Q.storm.glow() * (0.35 + 0.65 * n) * (0.85 + 0.15 * Math.sin(Q.t * 31) * Math.sin(Q.t * 17));
    return { lamp: [H.x, H.y + 1.1, H.z, rad], lampCol: [1.5 * k + 0.45 * w, 1.0 * k + 0.75 * w, 0.5 * k + 1.5 * w, 0], hero: [H.x, H.y, H.z, Q.mode === 'adv' ? 1.15 : 0], ice: Q.ice,
      kick: sh > 0.001 ? [(Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh * 0.6, (Math.random() - 0.5) * sh] : null };
  };
  Q.save = () => ({ v: 1, band: Q.band.save(), made: Q.wonders.save(), sea: Q.seabed.save(), boat: Q.boat.save(), ship: Q.ship.save(), voy: Q.voyage.save(), gates: Q.gates.save(), word: Q.promises.save(), tell: Q.teller.save(), rid: Q.riding.save(), hab: Q.habits.save(), look: Q.look2.save(), ash: Q.blaze.save(), cut: Q.wilds.save(), ginger: Q.ginger.save(), shura: Q.shura.save(), folk: Q.folk.save(), court: Q.court.save(), legends: Q.legends.save(), music: Q.music.save(), horse: Q.horse.save(), stable: Q.stable.save(), moves: Q.moves.save(), storm: Q.storm.save(), fell: Q.death.save(), aim: Q.aim.save(), hook: Q.hook.save(), path: Q.path.save(), gear: Q.gear.save(), duels: Q.duels.save(), belfry: Q.belfry.save(), air: Q.air.save(), trade: Q.trade.save(), street: Q.street.save(), missions: Q.missions.save(), weapon: H.weapon !== 'staff' ? H.weapon : undefined, hp: H.hp, max: H.max, mon: H.mon, dmg: H.dmg, lantern: H.lantern, bell: H.bell, rings: H.rings, x: +(Q.air.where()?.x ?? H.x).toFixed(1), z: +(Q.air.where()?.z ?? H.z).toFixed(1), yaw: +H.yaw.toFixed(2), cyaw: +cam.yaw.toFixed(2), muted: !(Q.heldSound ?? sound.on), voices: Q.talk.on ? undefined : false, kills: Q.stats.kills, toldHush: Q.toldHush ? 1 : undefined, pack: Q.pack.save(), way: Q.way ? { x: Q.way.x, z: Q.way.z, name: Q.way.name } : undefined, fog: map.save(), atlas: Q.atlas?.save(), monk: Q.monastery?.save(), story: Q.story.save(), sites: Q.sites.save(), foes: Q.foes.save() });
  // a game with no veil saved: what the wayfarer has plainly seen already is known
  const firstFog = () => { const st = Q.story; map.load(null); map.reveal(H.x, H.z, 20); map.reveal(st.keeperAt.x, st.keeperAt.z, 22); st.SITE.forEach((p, i) => { if (st.T.awake[i]) map.reveal(p.x, p.z, 20); }); for (const b of S.buildings) if (b.done) map.reveal(b.x, b.z, 12); if (st.done) map.revealAll(); };
  Q.load = (d, legacy) => {
    Q.fresh = !(d && d.v === 1);                                        // nothing kept for this valley yet
    if (d && d.v === 1) { for (const k of ['hp', 'max', 'mon', 'dmg', 'lantern', 'bell', 'rings']) if (d[k] != null) H[k] = d[k]; Q.stats.kills = d.kills || 0; Q.toldHush = !!d.toldHush; Q.pack.load(d.pack); H.weapon = d.weapon && Q.pack.has(d.weapon) ? d.weapon : 'staff'; Q.way = d.way && Number.isFinite(d.way.x) ? { x: d.way.x, z: d.way.z, name: String(d.way.name || 'My mark').slice(0, 40) } : null; if (d.muted) sound.mute(true); if (d.voices === false) Q.talk.on = false; Q.voice.start(); if (d.cyaw != null) cam.yaw = d.cyaw; Q.story.load(d.story, false); Q.place(d.x ?? H.x, d.z ?? H.z, d.yaw); Q.missions.load(d.missions); if (typeof d.fog === 'string') map.load(d.fog); else firstFog(); Q.sites.load(d.sites); Q.foes.load(d.foes); }
    else { Q.story.load(null, legacy); Q.place(H.x, H.z); firstFog(); Q.sites.load(null); Q.foes.load(null); }
    if (H.hp <= 0) H.hp = H.max; Q.atlas?.load(d && d.atlas); Q.monastery?.load(d && d.monk); Q.band.load(d && d.band); Q.wonders.load(d && d.made); Q.seabed.load(d && d.sea); Q.boat.load(d && d.boat); Q.ship.load(d && d.ship); Q.voyage.load(d && d.voy); Q.gates.load(d && d.gates); Q.promises.load(d && d.word); Q.teller.load(d && d.tell); Q.riding.load_(d && d.rid); Q.habits.load(d && d.hab); Q.street.load(d && d.street); Q.wilds.load(d && d.cut); Q.blaze.load(d && d.ash); Q.look2.load(d && d.look); Q.moves.load(d && d.moves); Q.storm.load(d && d.storm); Q.death.load(d && d.fell); Q.aim.load(d && d.aim); Q.hook.load(d && d.hook); Q.ginger.load(d && d.ginger); Q.shura.load(d && d.shura); Q.folk.load(d && d.folk); Q.court.load(d && d.court); Q.legends.load(d && d.legends); Q.music.load(d && d.music); Q.stable.load(d && d.stable, !!(d && d.horse)); Q.horse.load(d && d.horse); Q.gear.load(d && d.gear); Q.duels.load(d && d.duels); Q.belfry.load(d && d.belfry); Q.air.load(d && d.air); Q.trade.load(d && d.trade); Q.path.load(d && d.path, d && d.v === 1 ? Q.stats.kills * 4 + Q.story.T.awake.reduce((a, b) => a + b, 0) * 60 + Q.story.T.pearls.length * 8 + (Q.missions.done | 0) * 25 : 0);
    cam.pitch = view.pitch; cam.dist = view.dist; stepCamera(0.016); Q.loaded = true;      // (until now there is nothing here worth keeping: a save must not be written from it)
  };
  Q.fires = [];                                                         // fires that no shape brings with it: { x, y, z, s, kind, gone }
  Q.story = createStory(Q);
  Q.talk = createTalk(Q);                                               // villagers and the Keeper in their own words, where the page may ask Claude
  Q.blaze = createBlaze(Q);                                             // fire that gets away
  Q.missions = createMissions(Q);                                       // travellers who come up the road, and the errands they bring
  Q.pack = createPack(Q); Q.habits = createHabits(Q); Q.bodies = createBodies(Q); Q.wheel = createWheel(Q); Q.way = null;                                 // what is carried, and the wayfarer's own mark on the map
  Q.lands = createLands(Q);                                             // the far road, and the valleys beyond it
  Q.sites = createSites(Q);                                             // old places to find, their keepers, things buried, wildlife
  Q.foes = createFoes(Q);                                               // the Unquiet and other adversaries; named menaces with words of their own
  Q.street = createStreet(Q);                                           // bodies among bodies, blows, the watch, raiders
  Q.animals = createAnimals(Q);                                         // herds, dogs, cats, the pigeon post, an eagle
  Q.tracks = createTracks(Q); Q.sound = sound; Q.hazards = createHazards(Q, X.weather);                              // lightning, cold, umbrellas and shelter
  Q.path = createGrowth(Q); Q.gear = createGear(Q); Q.duels = createDuels(Q);      // levels and skills; what is worn and what the fallen carry; those who come to try you
  Q.belfry = createBelfry(Q);                                           // the town bell
  Q.stable = createStable(Q); Q.riding = createRiding(Q);                                           // the horse yard, his horses, the wild ones
  Q.horse = createHorse(Q);                                             // a whistle, and she comes
  Q.trade = createTrades(Q);                                            // shops, inns, a forge, a hot spring: who owns them and what they earn
  Q.pillar = mesh.pillar; Q.boat = createBoat(Q); Q.ship = createShips(Q); Q.orders = createOrders(Q); Q.promises = createPromises(Q); Q.teller = createTeller(Q); Q.voyage = createVoyage(Q); Q.gates = createGates(Q); Q.swim = createSwim(Q); Q.grip = createGrip(Q); Q.storm = createStorm(Q, X.weather); Q.heroBody = () => heroMesh().as?.body; Q.death = createDeath(Q); Q.cam = cam; Q.starMesh = mesh.star; Q.aim = createAim(Q); Q.hook = createHook(Q); Q.seabed = createSeabed(Q); Q.air = createAir(Q);                         // the wing, the eagle, and the white shelf
  if (X.beyond) { Q.hamlets = createHamlets(Q); Q.air.wildLift = Q.hamlets.lift; map.world = Q.hamlets.world; Q.beasts = createBeasts(Q, { beyond: X.beyond }); }      // the country beyond: what is met with out there
  Q.shura = createShura(Q);                                             // the great adversary, under his burnt gate
  Q.folk = createFolk(Q);                                               // the six of Takenomori, who remember and learn
  Q.court = Q.heirs = createCourting(Q); Q.legends = createLegends(Q); Q.voice = createVoice(Q);      // a household of one's own; what the village remembers
  Q.music = createMusic(Q); Q.pulse = Q.music.pulse;                     // the music house, and Pulse Studio's instruments for everything that sounds
  Q.FIG = FIG; Q.company = createCompany(Q); createCompanyPanel(Q);      // other travellers, and what is said between them
  Q.ginger = createGinger(Q);                                           // Sami, and what he makes people do
  minds.footing = createFooting(minds);                                 // and how they get better at it
  Q.steer = createSteer({ footing: minds.footing,                       // how people keep out of each other's way
    people: () => S.villagers, gone: (v) => (v.role || v.id) && S.villagers.includes(v) ? Q.street.indoors(v) || !!v.fall?.dead : false, radius: (v) => (v.r != null ? v.r : v.id && X.ageOf(v) < 14 ? 0.25 : 0.33), firm: (v) => !v.path || v.hold > 0 || v.wait > 0 || !!v.chat || !!v.fall,
    others: () => { const L = Q.mode === 'adv' && !Q.room && H.st !== 'dead' && !Q.air.aloft ? [{ x: H.x, z: H.z, r: 0.34, vx: H.vx, vz: H.vz, steered: false }] : []; for (const e of Q.E) if (!e.dead && !e.fly) L.push({ x: e.x, z: e.z, r: e.rad || 0.4, vx: 0, vz: 0, steered: false }); for (const a of Q.animals.list) if (!a.gone && !a.fly) L.push({ x: a.x, z: a.z, r: a.kind === 'cow' ? 0.6 : a.kind === 'sheep' ? 0.42 : 0.24, vx: 0, vz: 0, steered: false }); if (Q.horse.st !== 'away') for (const o of [0.55, -0.55]) L.push({ x: Q.horse.x + Math.sin(Q.horse.yaw) * o, z: Q.horse.z + Math.cos(Q.horse.yaw) * o, r: 0.45, vx: Math.sin(Q.horse.yaw) * Q.horse.v, vz: Math.cos(Q.horse.yaw) * Q.horse.v, steered: false }); for (const a of Q.animals.list) if (!a.fly) L.push({ x: a.x, z: a.z, r: Q.animals.wide(a), ux: 0, uz: 0, steered: false }); return L; },
    things: () => Q.things.filter(t => !t.alive), stones: Q.stonesNear, walkable: X.walkable });
  Q.wilds = createWilds(Q);                                             // things to snatch up, and trees to fell
  if (X.beyond) { Q.holdings = createHoldings(Q); Q.towns = createTowns(Q); Q.city = createCity(Q); Q.scenes = createScenes(Q); Q.saga = createSaga(Q); Q.landmarks = createLandmarks(Q); Q.monastery = createMonastery(Q); Q.mountain = createMountain(Q); }                        // (after the trees: a plot built on has its own taken out)
  Q.band = createBand(Q);                                               // those who walk with him, or go where they are sent
  Q.wonders = createWonders(Q); Q.menu = menu; createMaker(Q);           // things, creatures, people and tales made while one plays
  Q.eyes = createEyes(Q);                                               // what am I looking at?
  Q.atlas = createAtlas(Q); { const card = U.card; U.card = (title, sub, kicker, wait) => { if (Q.loaded && Q.mode === 'adv') Q.atlas.remember(title, sub, kicker); return card(title, sub, kicker, wait); }; }      // what the game puts on a card is worth remembering where it happened
  Q.look = view; Q.rooms = createRooms(Q);                              // behind the doors
  Q.overRiver = () => H.x < riverX(H.z) - 5.5 && riverDist(H.x, H.z) > 5;
  // travel by the map: a dip to dark, and he stands there. Not in the middle of a fight or a trial
  Q.travel = (to) => {
    if (Q.air.aloft) return toast('Not from up here.'); if (H.st === 'dead' || Q.cut > 0 || Q.cage || Q.story.view?.boss || Q.E.some(e => !e.dead && (e.boss || Math.hypot(e.x - H.x, e.z - H.z) < 9))) return toast('Not while something is after you.');
    Q.rooms.leave(true);
    U.journal(false); let best = null; for (let r = 1.8; r < 7 && !best; r += 0.8) for (let k = 0; k < 10 && !best; k++) { const a = k * 0.63 + 0.4, x = to.x + Math.sin(a) * r, z = to.z + Math.cos(a) * r; if (heroStand(x, z) && floorY(x, z) > WATER_Y) best = { x, z }; }
    Q.fadeOut = 1.6; U.fade(1); Q.place(best ? best.x : to.x, best ? best.z : to.z, best ? Math.atan2(to.x - best.x, to.z - best.z) : undefined); sound.sfx('step'); X.persist();
  };
  U.bind({ mini: (...a) => Q.atlas.mini(...a), atlas: () => !Q.atlas.broken, shops: (a, k) => (a === 'visit' && String(k).startsWith('hold:') ? Q.holdings?.visit(k) : Q.trade.act(a, k)), estate: () => { const E = Q.trade.estate(), mine = Q.holdings?.yours() || []; return mine.length ? { ...E, yours: [...E.yours, ...mine], daily: E.daily + Q.holdings.daily() } : E; }, yours: () => [...Q.trade.yours(), ...(Q.holdings?.yours() || [])], shopView: () => [Q.trade.view(), H.mon], travel: (s) => Q.travel(s), pack: Q.pack, story: Q.story, hero: H, way: () => Q.way, setWay: (w) => { Q.way = w ? { x: w.x, z: w.z, name: w.name } : null; mapT = 0; X.persist(); }, save: () => X.persist(), forge: () => !!X.soc?.knows('forge'), finds: () => Q.sites.view(), path: Q.path, gear: Q.gear, music: (item) => Q.music.open({ inst: ({ koto: 'koto', shamisen: 'shamisen', shakuhachi: 'shakuhachi', drum: 'taiko' })[item] }) });
  Q.openShop = (who) => { if (Q.mode === 'adv') { U.journal(true, { tale: Q.story.journal() + Q.promises.journalHTML() + Q.riding.journalHTML() + Q.voyage.journalHTML() + Q.wonders.journalHTML() + Q.band.journalHTML() + (Q.court?.journalHTML() || '') + (Q.legends?.journalHTML() || '') + (Q.saga?.journalHTML() || '') + Q.foes.journalHTML() + Q.missions.journalHTML() + Q.stable.journalHTML() + Q.ginger.journalHTML() + Q.shura.journalHTML() + Q.folk.journalHTML() + Q.music.journalHTML() + (Q.monastery?.journalHTML() || '') + (Q.hamlets?.journalHTML() || ''), shop: true, keeper: who }); mapT = 0; } };
  return Q;
}
