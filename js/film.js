// The opening film (docs/adr/0058): a flight over the valley cut to one song, with the story and the credits lettered over it.
// The game can draw every frame, live or one at a time into a video file (js/filmsave.js). What is watched is the recording of it in video/ (js/filmvideo.js);
// the live drawing stands in where that cannot play.
// While it runs the game stands still and nothing is saved; what the film moves (the wayfarer, the camera, the sky) is put back afterwards.
import { M as MAT } from './geo.js';
import { shelfAt } from './heights.js';
import { buildPerson, buildStillOne, FIG } from './people.js';
import { createPlayer } from './anim.js';
import { openClip, FILMS, streams } from './filmvideo.js';

export const FILM_SECS = 218.5;                       // the length of audio/opening.aac
const SONG = 'audio/opening.mp3', AAC = 'audio/opening.aac', SEEN = 'kawabe-film-2', TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ the sky over each shot
const SEASON = { spring: { p: 0.125, bloom: 1, autumn: 0, lie: 0, cold: 0 }, summer: { p: 0.375, bloom: 0.04, autumn: 0, lie: 0, cold: 0 }, autumn: { p: 0.625, bloom: 0, autumn: 1, lie: 0, cold: 0 }, winter: { p: 0.875, bloom: 0, autumn: 0, lie: 1, cold: 1 } };
const SKY = {
  clear: { cover: 0.30, wind: 0.8, fog: 0, dark: 0, rain: 0, snow: 0, wet: 0 },
  soft: { cover: 0.52, wind: 0.8, fog: 0.04, dark: 0.03, rain: 0, snow: 0, wet: 0 },
  dawn: { cover: 0.34, wind: 0.5, fog: 0.07, dark: 0.02, rain: 0, snow: 0, wet: 0 },
  mist: { cover: 0.45, wind: 0.3, fog: 0.17, dark: 0.03, rain: 0, snow: 0, wet: 0.1 },
  fog: { cover: 0.70, wind: 0.2, fog: 0.55, dark: 0.18, rain: 0, snow: 0, wet: 0.2 },
  storm: { cover: 1, wind: 2.2, fog: 0.14, dark: 0.62, rain: 1, snow: 0, wet: 1 },
  snow: { cover: 0.90, wind: 0.6, fog: 0.08, dark: 0.18, rain: 0, snow: 0.7, wet: 0 } };

// ------------------------------------------------------------------ the shots: a..b in seconds of the song. eye and look are roads of points [x, height, z]
// hero: { glide: points } he flies · { walk: points } · { stand: [x, z], face: [x, z] } · { strike: [x, z], face } · nothing: he is not in the picture
const SHOTS = [
  { a: 0, b: 9, eye: [[60, 34, 168], [60, 28, 148]], look: [[62, 9, 60], [61, 8, 48]], fov: [0.86, 0.80], hour: [6.1, 6.7], season: 'spring', sky: 'dawn', cull: 110 },
  { a: 9, b: 17, eye: [[50, 36, -48], [58, 25, -20]], look: [[60, 8, 60], [60, 5, 60]], fov: [0.84, 0.80], hour: [6.4, 6.9], season: 'spring', sky: 'dawn', cull: 100 },
  { a: 17, b: 27, eye: [[63, 15, 2], [57, 11, 22], [48, 9, 36], [45, 8, 50]], look: [[53, 2, 22], [48, 1.5, 38], [40, 1, 52], [40, 1, 66]], fov: [0.80, 0.78], hour: [6.8, 7.3], season: 'spring', sky: 'soft', cull: 55 },
  { a: 27, b: 36, eye: [[40, 11.5, 41], [46, 8, 30]], look: [[57, 4.5, 17], [57, 4, 17]], fov: [0.70, 0.66], hour: [15.9, 16.5], season: 'spring', sky: 'soft', cull: 45, bloom: 0.3 },
  { a: 36, b: 46, of: 'keeper', r: [6.8, 5.4], up: [2.9, 2.3], swing: [1.15, 0.9], aim: 1.5, eye: [[84, 6, 108], [82, 5.6, 110]], look: [[78, 4.6, 114], [78, 4.6, 114]], fov: [0.68, 0.60], hour: [18.3, 19.2], season: 'spring', sky: 'soft', cull: 28, dip: true, bloom: 0.45 },
  { a: 46, b: 62, eye: [[52, 5, 102], [55, 13, 130], [59, 27, 154]], look: [[50, 2, 72], [55, 5, 66], [61, 9, 40]], fov: [0.82, 0.82], hour: [6.15, 7.4], season: 'spring', sky: 'clear', cull: 100, dip: true },
  { a: 62, b: 74, chase: { back: 6.5, up: 2.1, side: 1.7, ahead: 7, low: 1.6 }, hero: { glide: [[55, 17, 6], [47, 13.5, 30], [40, 11, 52], [43, 10, 74], [53, 10.5, 92]] }, fov: [0.84, 0.84], hour: [8.0, 8.7], season: 'spring', sky: 'soft', cull: 50 },
  { a: 74, b: 82, eye: [[57, 11.4, 104], [52, 11.6, 107]], track: 1.1, hero: { glide: [[28, 13.5, 80], [43, 11.6, 88], [61, 12.4, 95]] }, fov: [0.66, 0.66], hour: [8.8, 9.2], season: 'spring', sky: 'clear', cull: 34 },
  { a: 82, b: 90, of: 'finneto', r: [4.1, 3.0], up: [1.9, 1.6], swing: [0.5, 0.05], aim: 1.1, show: ['mf_jump', 'mf_kick', 'mf_leap', 'mf_punch', 'mf_kick'], eye: [[83, 4.9, 113], [81, 4.6, 112]], look: [[81, 4, 105], [81, 4, 105]], fov: [0.64, 0.60], hour: [10.0, 10.3], season: 'spring', sky: 'clear', cull: 22, dip: true },
  { a: 90, b: 98, of: 'koharu', r: [4.8, 4.2], up: [2.2, 1.8], swing: [-0.6, 0.55], aim: 1.1, dance: true, eye: [[63, 5, 107], [56, 4.6, 106]], look: [[59.6, 3.85, 103.4], [59.6, 3.85, 103.4]], fov: [0.64, 0.60], hour: [16.4, 16.9], season: 'spring', sky: 'clear', cull: 20 },
  { a: 98, b: 106, of: 'sami', r: [4.6, 3.1], up: [2.2, 1.85], swing: [0.45, 0.0], aim: 1.3, eye: [[97, 9, 99], [98, 8.6, 98]], look: [[98, 8, 94.6], [98, 8, 94.6]], fov: [0.62, 0.56], hour: [16.6, 17.0], season: 'summer', sky: 'clear', cull: 20 },
  { a: 106, b: 122, eye: [[64, 17, 134], [76, 18, 137], [97, 15, 131]], look: [[88, 4, 106], [87, 4, 104], [87, 4, 104]], fov: [0.76, 0.74], hour: [11.0, 13.0], season: 'summer', sky: 'clear', cull: 55, build: true },
  { a: 122, b: 132, eye: [[53, 11.2, 47.4], [58, 9.4, 50.5]], look: [[69, 2.6, 70], [71.5, 3, 76]], fov: [0.82, 0.80], hour: [15.0, 15.4], season: 'summer', sky: 'storm', cull: 50, flash: [123.4, 126.2, 126.5, 129.6], dip: true },
  { a: 132, b: 142, eye: [[70, 6.6, 121], [80, 6.0, 122.5]], look: [[85, 4.6, 108], [88, 4.6, 107]], fov: [0.74, 0.72], hour: [20.9, 21.8], season: 'summer', sky: 'clear', cull: 42, build: 'done', dip: true },
  { a: 142, b: 149, chase: { back: 9, up: 4.2, side: -3, ahead: 8, low: 3 }, hero: { glide: [[8, 22, 108], [20, 17, 84], [30, 14.5, 62], [38, 14, 40]] }, fov: [0.84, 0.84], hour: [15.8, 16.5], season: 'autumn', sky: 'clear', cull: 60, dip: true },
  { a: 149, b: 156, eye: [[74.5, 4.9, 106.5], [66.5, 4.5, 106]], look: [[70.5, 3.6, 99.6], [70.5, 3.6, 99.6]], fov: [0.68, 0.62], hour: [17.9, 18.4], season: 'autumn', sky: 'soft', cull: 28, hero: { strike: [69.6, 100.4], face: [72, 99] }, foes: [[71.4, 99.4], [70.6, 97.4], [72.6, 101.6]] },
  { a: 156, b: 165, eye: [[72, 17, 133], [78.5, 9.8, 123.5]], look: [[88, 4.2, 105], [91, 5, 105]], fov: [0.74, 0.70], hour: [17.2, 17.9], season: 'winter', sky: 'snow', cull: 48, build: 'done', dip: true },
  { a: 165, b: 173, eye: [[77.8, 4.1, 115.6], [76.8, 4.4, 112.6]], look: [[76, 5, 108], [76, 5.2, 108]], fov: [0.72, 0.62], hour: [19.6, 20.2], season: 'winter', sky: 'snow', cull: 24, oni: [76, 108], red: 1, dip: true },
  { a: 173, b: 184, eye: [[75.5, 4.8, 84.5], [78, 8.5, 90.5]], look: [[71, 4.4, 77], [71, 5.0, 73]], fov: [0.72, 0.76], hour: [6.2, 7.0], season: ['winter', 'spring'], sky: ['snow', 'clear'], cull: 36, bell: 174.2, dip: true },
  { a: 184, b: 196, chase: { back: 12, up: 3.6, side: 2.5, ahead: 16, low: 2.5 }, hero: { glide: [[28, 30, 144], [46, 27, 112], [56, 23, 82], [58, 21, 56]] }, fov: [0.86, 0.86], hour: [7.0, 7.8], season: 'spring', sky: 'clear', cull: 90, dip: true },
  { a: 196, b: 209, eye: [[65, 9.5, 130], [68.5, 6.4, 124], [71.6, 5.6, 119.4]], track: 1.0, hero: { land: [[52, 15, 134], [62, 10.5, 125], [70.5, 6.6, 118.4], [75, 0, 114]], by: 0.74, face: [78, 114] }, fov: [0.74, 0.70], hour: [7.9, 8.2], season: 'spring', sky: 'clear', cull: 30 },
  { a: 209, b: FILM_SECS, eye: [[69.6, 6.6, 118.6], [66.5, 8.0, 121.5]], look: [[78, 4.3, 112.5], [82, 4.8, 110]], fov: [0.72, 0.76], hour: [8.2, 8.4], season: 'spring', sky: 'clear', cull: 36, hero: { stand: [75, 114], face: [78, 114] } },
];

// ------------------------------------------------------------------ the words
const STORY = [
  [10.0, 16.2, '四十年前、歳の鐘は黙した。', 'Forty winters ago, the Year Bell fell silent.'],
  [18.6, 25.6, '呼ぶ声を失い、季節は道に迷った。', 'With no voice to call them, the seasons lost their way,'],
  [28.4, 35.4, 'やがて静寂が、山より降りてきた。', 'and the Hush came down from the mountains.'],
  [38.2, 45.4, '谷は今、風に乗る旅人を待つ。', 'Now the valley waits for a stranger on the wind.'],
];
const CARDS = [
  { a: 63.6, b: 72.4, kanji: '製作', role: 'PRODUCER', name: 'rUv' },
  { a: 82.8, b: 89.6, kanji: '音楽', role: 'MUSIC', name: 'Finny D' },
  { a: 90.8, b: 97.6, kanji: '音楽', role: 'MUSIC', name: 'Isla Cohen' },
  { a: 98.8, b: 105.6, kanji: '音楽', role: 'MUSIC', name: 'Sam Cohen', more: 'the Ginger Character', more2: '生姜' },
];
const DIPS = SHOTS.map(s => [s.a, s.dip ? 0.55 : 0.22]).slice(1);

// a road through points, the same pace along each leg, gentle at both ends
function along(P, u) {
  if (P.length === 1) return P[0]; const n = P.length - 1, k = Math.min(n - 1, Math.floor(u * n)), t = u * n - k, p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(n, k + 2)];
  return [0, 1, 2].map(i => 0.5 * (2 * p1[i] + (p2[i] - p0[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t * t + (3 * p1[i] - p0[i] - 3 * p2[i] + p3[i]) * t * t * t));
}
const ease = (u) => 0.45 * u + 0.55 * u * u * (3 - 2 * u);
const shotAt = (t) => { for (let i = SHOTS.length - 1; i >= 0; i--) if (t >= SHOTS[i].a) return i; return 0; };

/* host: what main.js lends.  quest · lock(on): nothing is saved while on · step(seconds): one frame of the game · walk(seconds): the villagers · stage(kind, x, z, yaw): a house that is only drawn ·
   built(): the houses there already are · idle(on): the game's own frame loop keeps still */
export function createFilm(host) {
  const Q = host.quest, X = Q.X, { R, S, cam } = X, W = X.weather;
  const F = { on: false, mode: null, t: 0, shot: -1, secs: FILM_SECS, host, onend: null };
  let was = null, actors = null, town = null, audio = null, songURL = null, kept = {}, dom = null, fontsIn = null, eye = [0, 20, 0], look = [0, 0, 0], fov = 0.8, cull = 40, lastYaw = 0, heroNow = false;

  // ---------------------------------------------------------------- what is fetched once
  const bytes = (url) => kept[url] || (kept[url] = fetch(url).then(r => { if (!r.ok) throw new Error('The song did not arrive (' + r.status + ').'); return r.arrayBuffer(); }).then(b => new Uint8Array(b)).catch(e => { delete kept[url]; throw e; }));
  const fonts = () => fontsIn || (fontsIn = Promise.all([['Film Brush', 'film-brush'], ['Film Mincho', 'film-mincho'], ['Film Caps', 'film-caps'], ['Film Italic', 'film-italic']].map(([n, f]) => fetch(`ui/film/${f}.woff2`).then(r => r.arrayBuffer()).then(b => new FontFace(n, b).load()).then(face => document.fonts.add(face)).catch(() => {}))));
  F.song = () => bytes(AAC); F.fonts = fonts;      // the AAC is what goes into a video file

  // ---------------------------------------------------------------- the players who are only in the film
  function cast() {
    if (actors) return actors;
    const dress = (look, name, o) => X.cast.dress(R.mesh(buildPerson(look)), name, o), one = (mesh, big = 1) => ({ mesh, obj: R.object(), anim: createPlayer(), big });
    actors = {
      foes: [0, 1, 2].map(() => one(X.cast.dress(R.mesh(buildStillOne()), 'still', { hold: { staff: { long: true, col: [0.17, 0.16, 0.20] } }, style: { idle: 'idle', walk: 'walk_heavy', heavy: true } }), 1.02)),
      oni: one(dress({ robe: [0.58, 0.14, 0.10], trim: [0.16, 0.18, 0.26], sash: [0.62, 0.52, 0.34], legs: [0.16, 0.16, 0.18], skin: [0.72, 0.20, 0.14], long: true, weapon: 'kanabo' }, 'oni', { hold: { weapon: 'kanabo' }, style: { idle: 'idle' } }), 1.5),
    };
    return actors;
  }
  // a hamlet grown for the film: houses that are drawn and nothing more, so that the valley's own village is left as it was
  function hamlet() {
    if (town) return town; town = []; const kinds = ['house', 'house', 'shop', 'house', 'tower', 'house', 'house', 'shop', 'mill', 'house', 'house', 'house'], taken = host.built().map(b => [b.x, b.z]);
    for (let i = 0; i < 700 && town.length < 12; i++) {
      const a = i * 2.399, r = 5 + i * 0.045, x = 87 + Math.cos(a) * r * 1.15, z = 108 + Math.sin(a) * r * 0.8; if (x < 66 || z < 92 || x > 112 || z > 117 || taken.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 6.2) || Math.hypot(x - 77, z - 114) < 7) continue;
      const b = host.stage(kinds[town.length], x, z, i % 4); if (b) { town.push(b); taken.push([b.x, b.z]); }
    }
    return town;
  }
  // everybody takes their places: the people of the valley are set down a little after it opens, so their clocks are run on ahead
  function places() { for (let i = 0; i < 50; i++) for (const n of ['story', 'sites', 'folk', 'ginger', 'missions', 'stable', 'air', 'belfry']) { try { Q[n]?.step?.(0.25, true); } catch (e) { console.warn('film: ' + n, e?.message); } } }

  F.ready = async () => { const A = cast(), ids = ['hero', 'still', 'oni', 'koharu']; await Promise.race([Promise.all([fonts(), ...ids.map(n => X.cast.want(n).ready)]), new Promise(r => setTimeout(r, 9000))]); void A; };

  // ---------------------------------------------------------------- in, and out again with everything where it was
  F.begin = (mode) => {
    if (F.on) return; const H = Q.H, A = Q.air;
    was = { H: {}, A: {}, cam: { ...cam }, hv: S.hv, mode: Q.mode, goal: Q.goal, way: Q.way, way2: W.save(), now: { ...W.now }, sound: Q.sound.on, ice: Q.ice, fps: null };
    for (const k of ['x', 'y', 'z', 'yaw', 'st', 't', 'dur', 'combo', 'vx', 'vz', 'amp', 'phase', 'inv', 'lantern', 'high', 'deep']) was.H[k] = H[k];
    for (const k of ['mode', 'own', 'open', 'torn', 'paint', 'bank', 'tip', 'vy', 't', 'wind']) was.A[k] = A[k];
    host.lock(true); Q.heldSound = Q.sound.on; F.on = true; F.mode = mode; F.t = 0; F.shot = -1;
    const sf = shelfAt(); was.shelf = A.ground; A.ground = null; was.hidden = Q.things.filter(t => !t.hide && Math.hypot(t.x - sf.x, t.z - sf.z) < 26); for (const t of was.hidden) t.hide = true;
    U().release(); if (Q.U.menuOpen) Q.U.menu(false); Q.sound.mute(true); places(); cast(); hamlet();
    was.lists = [Q.E, Q.drops, Q.fx]; Q.E = []; Q.drops = []; Q.fx = []; Q.mode = 'build'; Q.goal = null; Q.way = null; H.lantern = false; H.inv = 0; Q.filming = true;
    document.body.classList.add('filming');
  };
  const U = () => Q.U;
  F.end = () => {
    if (!F.on) return; const H = Q.H, A = Q.air;
    delete Q.heldSound;
    Object.assign(H, was.H); Object.assign(cam, was.cam); if (was.cam.ty === undefined) delete cam.ty; S.hv = was.hv; Q.mode = was.mode; Q.goal = was.goal; Q.way = was.way; Q.ice = was.ice;
    [Q.E, Q.drops, Q.fx] = was.lists; for (const k in was.A) A[k] = was.A[k]; A.ground = was.shelf; for (const t of was.hidden) t.hide = false; W.load(was.way2); Object.assign(W.now, was.now); Q.sound.mute(!was.sound); Q.filming = false; F.on = false; F.mode = null; heroNow = false;
    if (audio) audio.pause(); document.body.classList.remove('filming'); host.lock(false);
    const done = F.onend; F.onend = null; done?.();
  };

  // ---------------------------------------------------------------- one moment: the sky, the players, the camera
  // ---- the people some shots are about. They settle somewhere new in every game, so they are looked up, and the camera goes round to a side with nothing in the way
  const WHO = { keeper: () => Q.story.keeperAt, finneto: () => Q.missions?.marks().find(m => m.id === 'haneto'), koharu: () => Q.folk?.marks().find(m => m.id === 'folk-koharu'), sami: () => Q.ginger?.marks()[0] };
  let subj = null;
  function frameUp(sh) {
    subj = null; let m = null; try { m = WHO[sh.of]?.(); } catch { /* not in this valley */ } if (!m) return;
    const t = Q.things.find(o => !o.gone && !o.hide && o.draw && o.use && Math.hypot(o.x - m.x, o.z - m.z) < 1.3), x = t ? t.x : m.x, z = t ? t.z : m.z, face = t ? t.yaw : 0, spot = (a, r) => [x + Math.sin(a) * r, z + Math.cos(a) * r];
    let best = null; for (const off of [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.3, -2.3, 3.14]) { let n = Math.abs(off) * 1.4; for (const k of [0, 0.5, 1]) n += host.sight(x, z, ...spot(face + off + mix(sh.swing[0], sh.swing[1], k), mix(sh.r[0], sh.r[1], k))); if (!best || n < best.n) best = { n, a: face + off }; }
    subj = { x, z, y: X.groundY(x, z), a: best.a, t };
    for (const o of Q.things) if (!o.hide && o.hp !== undefined && o.wake !== undefined && Math.hypot(o.x - x, o.z - z) < 7) { o.hide = true; was.hidden.push(o); }
    if (sh.show && t?.who) { t.who.show = [...sh.show]; t.who.cool = 0; t.who.mv = null; }
  }
  function hero(sh, u, dt) {
    const H = Q.H, A = Q.air, h = sh.hero; heroNow = !!h;
    if (!h) { A.mode = null; H.st = 'dead'; H.x = 75; H.z = 114; H.y = X.groundY(75, 114); H.amp = 0; H.vx = H.vz = 0; return; }
    H.inv = 0;
    const fly = (P, k) => { const p = along(P, k), q = along(P, Math.min(1, k + 0.02)), r = along(P, Math.max(0, k - 0.02)), yaw = Math.atan2(q[0] - r[0], q[2] - r[2]); let turn = ((yaw - lastYaw + Math.PI) % TAU + TAU) % TAU - Math.PI; lastYaw = yaw;
      A.mode = 'glide'; A.own = A.own || 'new'; A.open = 1; A.torn = false; A.paint = 1; A.t += dt; A.wind = 0.4; A.vy = clamp((q[1] - r[1]) * 3, -3, 3); A.tip = -A.vy * 0.03; A.bank = clamp(mix(A.bank || 0, -(turn / Math.max(dt, 0.02)) * 1.1, Math.min(1, dt * 3)), -0.45, 0.45);
      H.st = 'free'; H.x = p[0]; H.y = Math.max(p[1], X.groundY(p[0], p[2]) + 1.2); H.z = p[2]; H.yaw = yaw; H.amp = 0; };
    const stand = (x, z, face, moving) => { A.mode = null; H.x = x; H.z = z; H.y = X.groundY(x, z); if (face) H.yaw = Math.atan2(face[0] - x, face[1] - z); H.amp = mix(H.amp || 0, moving ? 1 : 0, Math.min(1, dt * 6)); if (moving) H.phase = (H.phase || 0) + dt * 9; H.vx = H.vz = 0; };
    if (h.glide) return fly(h.glide, u);
    if (h.land) {
      if (u < h.by) { const P = h.land.map((p, i) => (i === h.land.length - 1 ? [p[0], X.groundY(p[0], p[2]) + 0.15, p[2]] : p)); return fly(P, ss(0, 1, u / h.by) * 0.35 + (u / h.by) * 0.65); }
      stand(75, 114, h.face, false); H.st = u < h.by + 0.09 ? 'pose' : 'free'; return;
    }
    if (h.stand) { stand(h.stand[0], h.stand[1], h.face, false); H.st = 'free'; return; }
    if (h.strike) { stand(h.strike[0], h.strike[1], h.face, false); const k = (F.t % 0.85) / 0.85; H.st = 'attack'; H.combo = Math.floor(F.t / 0.85) % 3; H.dur = 1; H.t = k * 0.83; }
  }
  function sky(sh, u, dt) {
    const n = W.now, pick = (v, k) => (Array.isArray(v) ? k : v), blend = (T, v) => { if (!Array.isArray(v)) return T[v]; const a = T[v[0]], b = T[v[1]], k = ss(0.12, 0.8, u), o = {}; for (const i in a) o[i] = mix(a[i], b[i], k); return o; };
    const se = blend(SEASON, sh.season), sk = blend(SKY, sh.sky); void pick;
    W.p = se.p; n.bloom = se.bloom; n.autumn = se.autumn; n.lie = se.lie; n.cold = se.cold; n.cover = sk.cover; n.wind = sk.wind; n.fog = sk.fog; n.dark = sk.dark; n.rain = sk.rain; n.snow = sk.snow; n.wet = sk.wet; n.storm = sk.rain > 0.9 ? 1 : 0; n.ice = 0; Q.ice = 0;
    n.drift += n.wind * dt; n.fallen += dt; n.flash = Math.max(0, n.flash - dt * 3.4); if (sh.flash && sh.flash.some(f => F.t >= f && F.t - dt < f)) n.flash = 1;
    S.hv = mix(sh.hour[0], sh.hour[1], u);
  }
  F.shotAt = shotAt; F.shots = SHOTS;
  F.sim = (dt) => {
    const i = shotAt(F.t), sh = SHOTS[i], u = clamp((F.t - sh.a) / (sh.b - sh.a)), H = Q.H;
    if (i !== F.shot) { F.shot = i; Q.air.bank = 0; lastYaw = 0; if (sh.of) frameUp(sh); else subj = null; const P = sh.hero && (sh.hero.glide || sh.hero.land); if (P) lastYaw = Math.atan2(P[1][0] - P[0][0], P[1][2] - P[0][2]); if (sh.bell) rung = false; }
    Q.t += dt; Q.dt = dt; sky(sh, u, dt); hero(sh, sh.chase || sh.hero?.glide ? u * 0.85 + ss(0, 1, u) * 0.15 : u, dt);
    host.walk(dt);
    if (subj) { const t = subj.t; if (t) { if (sh.dance) t.idleFor = 9; if (!sh.show) t.yaw += Q.angDiff(subj.a, t.yaw) * Math.min(1, dt * 1.5); } }
    if (sh.bell && F.t >= sh.bell) { if (!rung) { rung = true; try { Q.belfry.toll(); } catch { /* no bell in this valley */ } } }
    if (sh.bell) { try { Q.belfry.step(dt); } catch { /* as above */ } }
    // ---- the camera
    const k = ease(u);
    if (sh.chase) { const c = sh.chase, fx = Math.sin(H.yaw), fz = Math.cos(H.yaw), want = [H.x - fx * c.back + fz * c.side, H.y + c.up, H.z - fz * c.back - fx * c.side], at = [H.x + fx * c.ahead, H.y + c.up * 0.1 - c.low * 0.35, H.z + fz * c.ahead];
      const f = F.fresh !== i ? 1 : Math.min(1, dt * 3.2); eye = eye.map((v, j) => mix(v, want[j], f)); look = look.map((v, j) => mix(v, at[j], f)); }
    else if (subj) { const a = subj.a + mix(sh.swing[0], sh.swing[1], k), r = mix(sh.r[0], sh.r[1], k); eye = [subj.x + Math.sin(a) * r, subj.y + mix(sh.up[0], sh.up[1], k), subj.z + Math.cos(a) * r]; look = [subj.x, subj.y + sh.aim, subj.z]; }
    else { eye = along(sh.eye, k).slice(); if (sh.track) { const at = [H.x, H.y + (Q.air.mode ? 1.3 : 1.0), H.z], f = F.fresh !== i ? 1 : Math.min(1, dt * 5); look = look.map((v, j) => mix(v, at[j], f)); } else look = along(sh.look, k).slice(); }
    F.fresh = i; eye[1] = Math.max(eye[1], X.groundY(eye[0], eye[2]) + 1.1); fov = mix(sh.fov[0], sh.fov[1], k); cull = sh.cull;
  };
  let rung = false;
  // a tall narrow screen sees little to either side: the lens is opened so that what the shot was composed around stays in it
  F.camera = (aspect) => { const wide = 2 * Math.atan(Math.tan(fov / 2) * 1.55), tall = 2 * Math.atan(Math.tan(wide / 2) / Math.max(0.3, aspect)); return { eye, target: look, fov: Math.max(fov, Math.min(1.25, tall)), cull }; };

  // ---------------------------------------------------------------- the light, last of all
  F.grade = (G) => {
    const sh = SHOTS[Math.max(0, F.shot)];
    G.hero = [0, 0, 0, 0]; if (!heroNow) { G.lamp = [0, -99, 0, 0]; G.lampCol = [0, 0, 0, 0]; }
    G.blur = F.cut ? 0 : Math.min(G.blur ?? 0, 0.3); G.dof = 2.6; if (sh.bloom != null) G.bloom *= sh.bloom;
    if (sh.red) { const f = G.fog; f[0] = mix(f[0], 0.34, 0.8); f[1] *= 0.35; f[2] *= 0.35; f[3] += 0.012; G.sunCol = [0.55, 0.10, 0.08, G.sunCol[3]]; G.sky = [0.30, 0.05, 0.05, G.sky[3]]; }
    if (F.mode === 'save') { G.quality = 3; G.scale = 1; }
  };
  // what only the film has: its own houses and players
  F.draw = (dt, opaque) => {
    const sh = SHOTS[Math.max(0, F.shot)], u = clamp((F.t - sh.a) / (sh.b - sh.a)), H = Q.H;
    if (sh.build) town.forEach((b, i) => b.draw(sh.build === 'done' ? 1 : clamp((u * 1.25 - i / town.length) * 2.6), opaque));
    const put = (p, x, z, yaw, pose) => { const m = MAT.trs(x, X.groundY(x, z), z, yaw), s = FIG * p.big; for (let i = 0; i < 12; i++) if ((i & 3) !== 3) m[i] *= s; const j = p.anim.pose(dt, pose); p.obj.set(m, null, 0, 4, 0, 0, j); opaque.push({ mesh: p.mesh, obj: p.obj, count: p.mesh.count }); };
    if (sh.foes) sh.foes.forEach(([x, z], i) => { const c = ((F.t * 0.8 + i * 0.37) % 1); put(actors.foes[i], x, z, Math.atan2(H.x - x, H.z - z), c < 0.45 ? { act: 'still_wind', u: c / 0.45 } : c < 0.75 ? { act: 'still_strike', u: (c - 0.45) / 0.3 } : { act: 'still_stun' }); });
    if (sh.oni) put(actors.oni, sh.oni[0], sh.oni[1], Math.atan2(eye[0] - sh.oni[0], eye[2] - sh.oni[1]), { act: u > 0.62 ? 'swing2' : null, u: u > 0.62 ? clamp((u - 0.62) / 0.34) : undefined });
  };

  // ---------------------------------------------------------------- the lettering, over a picture of any shape
  F.paint = (g, w, h, t) => {
    const wide = w / h > 1.25, u = wide ? Math.min(w / 1600, h / 900) : Math.min(w / 760, h / 1100), bar = wide ? Math.max(0, (h - w / 2.39) / 2) : h * 0.085;
    g.save(); g.clearRect(0, 0, w, h);
    const fade = (a, b, k = 0.9) => clamp(Math.min((t - a) / k, (b - t) / k));
    const spaced = (text, x, y, gap, mid) => { const c = [...text], wd = c.map(ch => g.measureText(ch).width), total = wd.reduce((a, b) => a + b, 0) + gap * (c.length - 1); let at = mid ? x - total / 2 : x; const al = g.textAlign; g.textAlign = 'left'; c.forEach((ch, i) => { g.fillText(ch, at, y); at += wd[i] + gap; }); g.textAlign = al; return total; };
    const ink = (blur) => { g.shadowColor = 'rgba(8,6,4,.85)'; g.shadowBlur = blur * u; g.shadowOffsetY = 2 * u; };
    const seal = (x, y, s) => { g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 10 * u; g.fillStyle = '#a92f1d'; const r = s * 0.14; g.beginPath(); g.roundRect ? g.roundRect(x - s / 2, y - s / 2, s, s, r) : g.rect(x - s / 2, y - s / 2, s, s); g.fill(); g.shadowBlur = 0; g.strokeStyle = 'rgba(255,238,210,.85)'; g.lineWidth = s * 0.035; g.strokeRect(x - s * 0.39, y - s * 0.39, s * 0.78, s * 0.78); g.fillStyle = '#fbeed2'; g.font = `${s * 0.34}px "Film Caps", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('rUv', x, y + s * 0.02); g.restore(); };
    // the valley's own mark: the river inside a ring
    const mon = (x, y, r) => { g.save(); ink(8); g.strokeStyle = '#e9c477'; g.lineWidth = r * 0.075; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.beginPath(); g.arc(x, y, r * 0.84, 0, TAU); g.clip(); for (const d of [-0.30, 0.06, 0.42]) { g.beginPath(); for (let i = 0; i <= 40; i++) { const k = i / 40, px = x - r + k * r * 2, py = y + d * r + Math.sin(k * TAU * 1.5 + d * 4) * r * 0.13; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); } g.restore(); };
    const soft = (cx, cy, rx, ry, a) => { g.save(); g.translate(cx, cy); g.scale(rx, ry); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, `rgba(10,8,6,${a})`); gr.addColorStop(1, 'rgba(10,8,6,0)'); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); };
    // ---- darkness: the opening, the joins between scenes, the close
    let dark = Math.max(1 - ss(0.2, 3.2, t), ss(216.4, FILM_SECS - 0.15, t)); for (const [at, half] of DIPS) dark = Math.max(dark, (1 - ss(0, half, Math.abs(t - at))) * (half > 0.3 ? 0.96 : 0.6));
    if (dark > 0.002) { g.fillStyle = `rgba(5,4,3,${dark})`; g.fillRect(0, 0, w, h); }
    g.fillStyle = '#050403'; g.fillRect(0, 0, w, bar); g.fillRect(0, h - bar, w, bar);
    g.textBaseline = 'alphabetic'; g.textAlign = 'center';
    // ---- presented by
    let a = fade(1.6, 8.6, 1.2);
    if (a > 0) { g.globalAlpha = a; soft(w / 2, h * 0.47, 420 * u, 230 * u, 0.55); seal(w / 2, h * 0.44, 150 * u); ink(10); g.fillStyle = '#f3e3c0'; g.font = `${27 * u}px "Film Caps", Georgia, serif`; spaced('PRESENTS', w / 2, h * 0.44 + 138 * u, 14 * u, true); g.font = `${24 * u}px "Film Mincho", serif`; g.fillText('提供', w / 2, h * 0.44 + 178 * u); g.shadowBlur = 0; g.shadowOffsetY = 0; }
    // ---- the story
    for (const [s, e, ja, en] of STORY) { a = fade(s, e, 1.0); if (a <= 0) continue; const y = h - bar - (wide ? 96 : 190) * u, rise = (1 - ss(s, s + 1.4, t)) * 12 * u;
      g.globalAlpha = a; soft(w / 2, y - 6 * u, Math.min(w * 0.6, 620 * u), 140 * u, 0.6); ink(12); g.fillStyle = '#efd9a8'; g.font = `${28 * u}px "Film Mincho", serif`; spaced(ja, w / 2, y - 36 * u + rise, 5 * u, true);
      g.fillStyle = '#fdf4e0'; g.font = `${42 * u}px "Film Italic", Georgia, serif`; const max = w * 0.9; if (g.measureText(en).width <= max) g.fillText(en, w / 2, y + 22 * u + rise); else { const words = en.split(' '), half = Math.ceil(words.length / 2); g.fillText(words.slice(0, half).join(' '), w / 2, y + 22 * u + rise); g.fillText(words.slice(half).join(' '), w / 2, y + 66 * u + rise); } g.shadowBlur = 0; g.shadowOffsetY = 0; }
    // ---- the title, drawn across as by a brush
    a = fade(49.2, 61.2, 1.1);
    if (a > 0) { g.globalAlpha = a; const cx = w / 2, cy = h * 0.47, size = 270 * u, k = ss(49.2, 51.6, t); soft(cx, cy - 30 * u, 520 * u, 300 * u, 0.5);
      g.save(); g.beginPath(); g.rect(cx - size * 1.25, cy - size, size * 2.5 * k, size * 1.5); g.clip(); ink(26); const gr = g.createLinearGradient(0, cy - size * 0.8, 0, cy + size * 0.1); gr.addColorStop(0, '#fff8e8'); gr.addColorStop(1, '#efd08a'); g.fillStyle = gr; g.font = `${size}px "Film Brush", "Film Mincho", serif`; g.fillText('川辺', cx, cy); g.restore();
      const b = ss(51.0, 52.6, t); g.globalAlpha = a * b; seal(cx + size * 1.13, cy - size * 0.16, 62 * u); ink(12); g.fillStyle = '#fdf1d6'; g.font = `${66 * u}px "Film Caps", Georgia, serif`; spaced('KAWABE', cx, cy + 92 * u, 30 * u, true); g.fillStyle = '#efd9a8'; g.font = `${34 * u}px "Film Italic", Georgia, serif`; g.fillText('a riverside hamlet', cx, cy + 142 * u); g.shadowBlur = 0; g.shadowOffsetY = 0; }
    // ---- the credits
    for (const c of CARDS) { a = fade(c.a, c.b, 0.8); if (a <= 0) continue; const x = wide ? w * 0.085 : w * 0.11, y = h - bar - (wide ? 190 : 300) * u, slide = (1 - ss(c.a, c.a + 1.2, t)) * -26 * u;
      g.globalAlpha = a; g.textAlign = 'left'; soft(x + 190 * u, y + 20 * u, 470 * u, 210 * u, 0.62); ink(12); g.fillStyle = '#e8603f'; g.font = `${76 * u}px "Film Brush", serif`; g.fillText(c.kanji, x + slide, y - 24 * u);
      g.fillStyle = '#e9c477'; g.fillRect(x + slide, y, 320 * u * ss(c.a, c.a + 1.3, t), 2.2 * u); g.font = `${24 * u}px "Film Caps", Georgia, serif`; spaced(c.role, x + slide, y + 38 * u, 9 * u, false); g.fillStyle = '#fff6e4'; g.font = `${58 * u}px "Film Caps", Georgia, serif`; g.fillText(c.name, x + slide, y + 100 * u);
      if (c.more) { g.fillStyle = '#f0b25a'; g.font = `${33 * u}px "Film Italic", Georgia, serif`; g.fillText(c.more, x + slide, y + 142 * u); const mw = g.measureText(c.more).width; g.font = `${28 * u}px "Film Brush", serif`; g.fillText(c.more2, x + slide + mw + 14 * u, y + 141 * u); }
      g.textAlign = 'center'; g.shadowBlur = 0; g.shadowOffsetY = 0; }
    // ---- the close
    a = fade(209.6, FILM_SECS + 2, 1.3);
    if (a > 0) { g.globalAlpha = a * (1 - ss(217.0, FILM_SECS, t)); const cx = w / 2, top = bar + (wide ? 36 : 120) * u; soft(cx, h * 0.45, 660 * u, 480 * u, 0.86); soft(cx, h * 0.47, 520 * u, 380 * u, 0.55); ink(12); mon(cx, top + 40 * u, 34 * u);
      g.fillStyle = '#fbeac4'; g.font = `${150 * u}px "Film Brush", serif`; g.fillText('川辺', cx, top + 216 * u); g.fillStyle = '#fdf1d6'; g.font = `${40 * u}px "Film Caps", Georgia, serif`; spaced('KAWABE', cx, top + 270 * u, 20 * u, true);
      const row = (role, names, y) => { g.fillStyle = '#e9c477'; g.font = `${18 * u}px "Film Caps", Georgia, serif`; spaced(role, cx, y, 8 * u, true); g.fillStyle = '#fff6e4'; g.font = `${30 * u}px "Film Caps", Georgia, serif`; names.forEach((n, i) => g.fillText(n, cx, y + (38 + i * 38) * u)); };
      row('PRODUCER', ['rUv'], top + 326 * u); row('MUSIC', wide ? ['Finny D  ·  Isla Cohen  ·  Sam Cohen (Ginger Character)'] : ['Finny D', 'Isla Cohen', 'Sam Cohen (Ginger Character)'], top + 414 * u);
      const y2 = top + (wide ? 506 : 580) * u; g.fillStyle = '#efd9a8'; g.font = `${38 * u}px "Film Italic", Georgia, serif`; g.fillText('The journey begins', cx, y2); g.font = `${24 * u}px "Film Mincho", serif`; g.fillText('いざ、旅立ち', cx, y2 + 36 * u);
      g.fillStyle = 'rgba(243,227,192,.72)'; g.font = `${15 * u}px "Film Caps", Georgia, serif`; spaced('BUILT WITH WEBGPU · RUVECTOR · RUV-FANN', cx, h - bar - 20 * u, 4 * u, true); }
    g.restore();
  };

  // ---------------------------------------------------------------- on the screen
  const SKIP = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 5.5v13l8.5-6.5zM12.5 5.5v13L21 12z" fill="currentColor"/><path d="M21 5h1.8v14H21z" fill="currentColor"/></svg>';
  function screen() {
    if (dom) return dom;
    const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }, root = el('div'), cv = el('canvas'), skip = el('button', 'f-skip', SKIP + '<span>Skip</span>'), card = el('div', 'f-card');
    root.id = 'film'; root.hidden = true; skip.type = 'button'; skip.setAttribute('aria-label', 'Skip the opening'); root.append(cv, skip, card); document.body.append(root);
    skip.addEventListener('click', () => F.stop());
    for (const k of ['pointerdown', 'pointerup', 'click', 'wheel', 'touchstart']) root.addEventListener(k, (e) => e.stopPropagation(), { passive: true });
    addEventListener('keydown', (e) => { if (root.hidden) return; e.stopImmediatePropagation(); if (e.key === 'Escape') F.stop(); else if ((e.key === 'Enter' || e.key === ' ') && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); if (e.key === ' ' && clip?.playing) clip.video.click(); } }, true);
    return dom = { root, cv, g: cv.getContext('2d'), skip, card, size: () => { const d = Math.min(2, window.devicePixelRatio || 1), w = Math.round(root.clientWidth * d), h = Math.round(root.clientHeight * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } } };
  }
  F.screen = screen;
  const card = (html) => { const D = screen(); D.card.innerHTML = html || ''; D.card.hidden = !html; D.root.classList.toggle('asking', !!html); document.body.classList.toggle('offering', !!html); return D.card; };
  F.card = card;
  F.close = () => { const D = screen(); card(''); D.root.hidden = true; D.g.clearRect(0, 0, D.cv.width, D.cv.height); F.onshut?.(); };

  // ---- playing it
  F.load = async () => { const b = await bytes(SONG); if (!songURL) songURL = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' })); if (!audio) { audio = new Audio(); audio.preload = 'auto'; audio.src = songURL; } };
  F.play = () => {                                        // to be called from a tap, so that a phone lets the song be heard
    const D = screen(); card(''); D.root.hidden = false; D.skip.hidden = false; try { localStorage.setItem(SEEN, '1'); } catch { /* it will be offered again */ }
    if (audio) { audio.muted = !Q.sound.on; audio.currentTime = 0; audio.volume = 1; audio.play().catch(() => {}); }
    F.begin('live'); F.draw2d(0);
  };
  F.stop = () => { if (F.mode === 'save') return F.cancel?.(); endClip(); F.end(); F.close(); };
  F.draw2d = (t) => { const D = screen(); D.size(); F.paint(D.g, D.cv.width, D.cv.height, t); };
  // the song is the clock; without it (sound refused) the frames are
  F.clock = (dt) => { if (audio && !audio.paused && !audio.ended) { F.t += dt; if (Math.abs(F.t - audio.currentTime) > 0.12) F.t = audio.currentTime; } else F.t += dt; if (F.t >= FILM_SECS) { F.stop(); return false; } return true; };
  F.seen = () => { try { return !!localStorage.getItem(SEEN); } catch { return true; } };

  // ---- the recording. The game stands still behind it, silent, and comes back as it was when it ends or is skipped
  let clip = null;                                        // { video, wait, feed, heard, playing, sound }
  function makeClip(which, on) {
    const D = screen(), video = document.createElement('video'), note = document.createElement('p');
    video.playsInline = true; video.setAttribute('playsinline', ''); video.preload = 'auto'; video.hidden = true; note.className = 'f-wait'; note.setAttribute('role', 'status'); note.textContent = 'Loading the film…'; note.hidden = true;
    D.root.insertBefore(video, D.skip); D.root.insertBefore(note, D.skip);
    const c = clip = { video, note, feed: null, playing: false, sound: null };
    const cut = FILMS[which][window.innerHeight > window.innerWidth ? 'tall' : 'wide']; c.streams = streams(cut);      // (a screen held upright gets the tall film)
    const broke = (e) => { if (clip !== c) return; console.warn('film:', e); endClip(); F.close(); F.offer({ live: true }); };
    video.addEventListener('waiting', () => { note.textContent = 'Loading the film…'; note.hidden = false; }); video.addEventListener('playing', () => { note.hidden = true; });
    video.addEventListener('ended', () => { if (clip === c) F.stop(); });
    video.addEventListener('error', () => { if (clip === c && video.getAttribute('src')) broke(video.error?.message || 'the video did not play'); });
    video.addEventListener('click', () => { c.held = !video.paused; if (video.paused) video.play().catch(() => {}); else { video.pause(); note.textContent = 'Paused. Tap to go on'; note.hidden = false; } });
    c.open = () => { c.feed = openClip(video, cut, { ready: on?.ready, progress: on?.progress, error: broke }); };
    return c;
  }
  function startClip() {                                  // to be called from a tap, so that a phone lets it be heard
    const c = clip, D = screen(); if (!c || c.playing) return; c.playing = true;
    card(''); D.root.hidden = false; D.skip.hidden = false; D.g.clearRect(0, 0, D.cv.width, D.cv.height); D.root.classList.add('playing'); try { localStorage.setItem(SEEN, '1'); } catch { /* it will be offered again */ }
    host.lock(true); c.sound = Q.sound.on; Q.heldSound = c.sound; U().release(); if (Q.U.menuOpen) Q.U.menu(false); Q.sound.mute(true); host.idle(true); document.body.classList.add('filming');
    if (!c.feed) c.open();                                // (streaming: opened and asked to play in the same tap)
    c.video.hidden = false; c.note.hidden = false; c.video.muted = !c.sound;
    c.video.play().catch((e) => { if (clip === c && e?.name === 'NotAllowedError') { c.note.textContent = 'Tap to play'; c.note.hidden = false; } });
  }
  function endClip() {
    const c = clip; if (!c) return; clip = null; c.feed?.close(); c.video.remove(); c.note.remove(); screen().root.classList.remove('playing');
    if (c.playing) { delete Q.heldSound; Q.sound.mute(!c.sound); host.idle(false); host.lock(false); document.body.classList.remove('filming'); const done = F.onend; F.onend = null; done?.(); }
  }
  document.addEventListener('visibilitychange', () => { const c = clip; if (c?.playing && !c.held && !document.hidden && c.video.paused && !c.video.ended) c.video.play().catch(() => {}); });
  F.playing = () => clip;

  // ---- the welcome, the first time, and the same card from the menu
  // opts.welcome: the first visit. opts.live: the recording would not play here, so the film is offered drawn live
  // opts.flight: the long flight over the valley that the game drew of itself, with the credits
  F.offer = (opts = {}) => {
    const D = screen(); D.root.hidden = false; D.skip.hidden = true; endClip();
    const which = opts.flight ? 'flight' : 'opening';
    const note = opts.live ? 'The video did not play here. The long flight over the valley can be drawn live instead.' : opts.flight ? 'A flight over the valley drawn by the game, with the credits. 3 min 38 s.' : opts.welcome ? 'The year bell, the wind, and a stranger on it. 1 min 35 s, with sound.' : 'The opening film. 1 min 35 s.';
    const c = card(`<div class="f-box" role="dialog" aria-label="The opening film"><p class="f-ja" lang="ja">川辺</p><h2>Kawabe</h2><p class="f-note">${note}</p><button type="button" class="f-go" disabled>Making ready…</button><button type="button" class="f-save" data-b="flight" hidden>The long flight, with credits</button><button type="button" class="f-save" data-b="save" hidden>Save it as a video</button><button type="button" class="f-no">${SKIP}<span>${opts.welcome ? 'Skip' : 'Close'}</span></button></div>`);
    const go = c.querySelector('.f-go'), no = c.querySelector('.f-no'), sv = c.querySelector('[data-b="save"]'), fl = c.querySelector('[data-b="flight"]');
    const ready = () => { if (!go.isConnected) return; go.disabled = false; go.textContent = opts.live ? 'Watch it live' : opts.flight ? 'Watch the long flight' : 'Watch the opening'; sv.hidden = !opts.flight && !opts.live; fl.hidden = !!(opts.welcome || opts.flight || opts.live); go.focus?.({ preventScroll: true }); };
    F.fonts();
    if (opts.live) { Promise.all([F.load(), F.ready()]).then(ready, (e) => { go.textContent = 'The song did not arrive'; console.warn(e); }); }
    else {
      const clipNow = makeClip(which, { progress: (k) => { if (go.isConnected) go.textContent = `Making ready… ${Math.round(k * 100)}%`; }, ready: () => { if (!clipNow.streams) ready(); } });
      if (clipNow.streams) ready(); else clipNow.open();       // (without a MediaSource the whole film is fetched before it can be offered)
    }
    go.addEventListener('click', () => (opts.live ? F.play() : startClip()));
    no.addEventListener('click', () => { try { localStorage.setItem(SEEN, '1'); } catch { /* as above */ } endClip(); F.close(); });
    fl.addEventListener('click', () => F.offer({ flight: true }));
    sv.addEventListener('click', () => { endClip(); F.saver?.(); });
  };
  // straight into the film, from the tap that began the game (js/start.js). Where it cannot be streamed, the card waits with it
  F.enter = () => { F.offer({ welcome: true }); if (clip?.streams) startClip(); };
  return F;
}
