// What is met with in the country beyond the valley (js/beyond.js): villages and their people, hot springs, tea houses, shrines, great trees, ruins, the eagle
// summits, the hidden places, small things lying about, and the errands that send a wayfarer from one of these to another. A place is put up as it is come near and
// taken down when it is left behind; what has been found, opened and done is kept by the world's seed. (docs/adr/0059)
import { M, MB, N, WATER_Y, heightAt, buildStructure } from './geo.js';
import { buildPerson, FIG } from './people.js';
import { createPlayer } from './anim.js';
import { buildShrine, buildToro, buildSign, buildCoin } from './props.js';
import { buildTeaHouse, buildSpring, buildGreatTree, buildJizo } from './sitekit.js';
import { buildThings } from './heights.js';
import { hash, EDGE_LO, KINDS_OF_PLACE as K } from './beyond.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const NEAR = 165, FAR = 215, CELL = 30, KEY = 'kawabe-wild';
const HAMLET = (p) => p.kind === 'village' || p.kind === 'mvillage';

// ---------------------------------------------------------------- who lives out here
const SKIN = [[0.93, 0.76, 0.62], [0.90, 0.72, 0.57], [0.84, 0.64, 0.49]], DARK = [0.11, 0.09, 0.09], GREY = [0.78, 0.76, 0.73];
const LOOKS = [
  { robe: [0.46, 0.30, 0.36], trim: [0.90, 0.84, 0.70], sash: [0.86, 0.66, 0.30], long: true, apron: [0.95, 0.93, 0.86], skin: SKIN[0], hair: DARK, hairStyle: 'bun', pin: [0.80, 0.22, 0.18], blush: 0.4 },
  { robe: [0.50, 0.42, 0.33], trim: [0.30, 0.25, 0.20], sash: [0.24, 0.22, 0.20], skin: SKIN[2], hair: DARK, hairStyle: 'top', hat: 'band', band: [0.86, 0.82, 0.72] },
  { robe: [0.28, 0.40, 0.52], trim: [0.86, 0.84, 0.78], sash: [0.60, 0.22, 0.18], skin: SKIN[1], hair: DARK, hairStyle: 'tail', hat: 'straw' },
  { robe: [0.30, 0.34, 0.26], trim: [0.80, 0.76, 0.62], sash: [0.16, 0.14, 0.12], skin: SKIN[1], hair: GREY, hairStyle: 'top', beard: GREY, old: true },
  { robe: [0.36, 0.28, 0.44], trim: [0.88, 0.82, 0.70], sash: [0.70, 0.55, 0.28], long: true, skin: SKIN[1], hair: GREY, hairStyle: 'bun', old: true },
  { robe: [0.62, 0.30, 0.20], trim: [0.92, 0.86, 0.72], sash: [0.18, 0.24, 0.42], long: true, skin: SKIN[0], hair: DARK, hairStyle: 'bun' },
  { robe: [0.13, 0.17, 0.32], trim: [0.82, 0.80, 0.74], sash: [0.60, 0.20, 0.15], vest: [0.46, 0.12, 0.10], skin: SKIN[2], hair: DARK, hairStyle: 'top', hat: 'band', band: [0.62, 0.20, 0.15], body: 'isamu', staff: { long: true, col: [0.36, 0.26, 0.18] } },      // a guard
  // the monks of Kumoi-ji (js/monastery.js): ochre, slate, and the abbot's faded plum
  { robe: [0.72, 0.43, 0.14], trim: [0.50, 0.25, 0.10], sash: [0.40, 0.18, 0.10], long: true, skin: SKIN[2], hair: DARK, hairStyle: 'bald', body: 'monk', dye: 0 },
  { robe: [0.24, 0.28, 0.36], trim: [0.72, 0.70, 0.62], sash: [0.62, 0.46, 0.20], long: true, skin: SKIN[1], hair: DARK, hairStyle: 'bald', body: 'monk', dye: 2.1 },
  { robe: [0.42, 0.24, 0.36], trim: [0.86, 0.72, 0.40], sash: [0.80, 0.60, 0.24], long: true, skin: SKIN[1], hair: GREY, hairStyle: 'bald', beard: GREY, body: 'monk', dye: 4.0, old: true },
];
const NAMES = [['Sayo', 'Tome', 'Osen', 'Ine', 'Fuyu', 'Chiyo', 'Rin', 'Naka'], ['Genta', 'Kichi', 'Jinbei', 'Sosuke', 'Tokuzo', 'Matsuji', 'Heiji', 'Yasuke']];
const WOMAN = [true, false, false, false, true, true, false];

// ---------------------------------------------------------------- errands. to: what kind of place; 'deliver' is finished there, the rest are brought home
const TALES = [
  { id: 'letter', to: HAMLET, deliver: true, ask: (t) => `My cousin lives at ${t}. I have written and written again, and the letter is still here. Would your feet take it?`, wait: (t) => `${t} is where my cousin is. The letter will not walk there by itself.`, got: (from) => `A letter from ${from}? After all this time. Sit, sit. You have carried it a long way.` },
  { id: 'keepsake', to: (p) => !!p.secretKind || p.kind === 'ruins', ask: (t) => `My mother hid her comb box at ${t} the winter the bandits came, and never went back. I am too old for the walk.`, wait: (t) => `The box was left at ${t}. Look for a chest.`, got: () => 'Her comb. Her own comb. I had forgotten the colour of it.' },
  { id: 'water', to: (p) => p.kind === 'onsen', ask: (t) => `My knees are done for. A flask of water from ${t} is all that helps them. Will you fill one?`, wait: (t) => `The water has to come from ${t}. Soak there, and fill this.`, got: () => 'Still warm, or I am imagining it. My knees thank you, and so do I.' },
  { id: 'pray', to: (p) => p.kind === 'shrine', ask: (t) => `Nobody from here has bowed at ${t} since the road washed out. Would you go, and think of us while you do?`, wait: (t) => `${t} still waits for us.`, got: () => 'I felt it, you know. Just after noon. Thank you.' },
  { id: 'leaf', to: (p) => p.kind === 'tree', ask: (t) => `When I was small I slept under ${t}. Bring me one leaf of it, only one.`, wait: (t) => `A single leaf from ${t}. Rest under it first: it does not care to be hurried.`, got: () => 'It smells the same. Sixty years, and it smells the same.' },
  { id: 'feather', to: (p) => p.kind === 'eyrie', ask: (t) => `A child here will not believe that eagles are as big as I say. There are feathers at ${t}. Bring one down.`, wait: (t) => `The feathers are at ${t}. They say there is a wing left there too.`, got: () => 'Longer than my arm. Now who is telling stories?' },
];

export function createHamlets(Q) {
  const { X, H, U, sound } = Q, { toast, R } = X, beyond = X.beyond, flora = X.flora;
  const Z = { places: 0, live: new Map(), state: null };
  // ---------------------------------------------------------------- what is kept
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const blank = () => ({ found: [], done: [], tales: {}, cells: '' });
  const S = (() => { const d = read().w?.[beyond.seed]; return { ...blank(), ...(d && typeof d === 'object' ? d : {}) }; })(); Z.state = S;
  const found = new Set(S.found), done = new Set(S.done), seen = new Set(S.cells ? S.cells.split(';') : []);
  let dirty = false, forgotten = false; { const c = beyond.city?.(); if (c) found.add(c.key); }      // (everybody has heard of Kagari, and can say which way it lies)
  Z.forget = () => { forgotten = true; };      // (a new tale: nothing of this one is written back)
  function keep() {
    if (!dirty || forgotten) return; dirty = false; S.found = [...found].slice(-800); S.done = [...done].slice(-3000); S.cells = [...seen].slice(-9000).join(';');
    try { const d = read(); d.w = d.w || {}; d.w[beyond.seed] = S; localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* no room, or not allowed: for this visit only */ }
  }
  const note = (set, k) => { if (!set.has(k)) { set.add(k); dirty = true; } };

  // ---------------------------------------------------------------- meshes, each made once and shared
  const cache = {}, mesh = (k, make) => cache[k] || (cache[k] = R.mesh(make()));
  const made = (fn) => () => { const mb = new MB(); mb.ao = 0.34; fn(mb); return mb.finish(); };
  const STONE = [0.52, 0.51, 0.48], MOSS = [0.34, 0.40, 0.24], WOODC = [0.36, 0.25, 0.16];
  const wellMesh = () => mesh('well', made((mb) => { const Qr = rng(5); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; mb.stone(Math.cos(a) * 0.72, 0.3, Math.sin(a) * 0.72, 0.24, 0.3, 0.24, STONE, Qr, 0.18); } mb.cyl(0, 0, 0, 0.56, 0.56, 0.34, 12, [0.10, 0.16, 0.20]); for (const s of [-1, 1]) mb.limb([s * 0.82, 0, 0], [s * 0.82, 1.9, 0], 0.07, 0.06, WOODC, 6); mb.limb([-0.98, 1.85, 0], [0.98, 1.85, 0], 0.06, 0.06, WOODC, 6); mb.box(0, 2.05, 0, 2.2, 0.09, 1.0, [0.30, 0.22, 0.14]); mb.cyl(0.1, 1.05, 0, 0.16, 0.2, 0.28, 8, WOODC); }));
  const menhirs = (seed) => mesh('menhir' + seed, made((mb) => { const Qr = rng(91 + seed); mb.stone(0, 0.7, 0, 0.45, 1.25 + seed * 0.18, 0.38, STONE, Qr, 0.22); mb.stone(0.1, 0.15, 0.2, 0.7, 0.3, 0.6, MOSS, Qr, 0.3); }));
  const wallMesh = (seed) => mesh('wall' + seed, made((mb) => { const Qr = rng(211 + seed); for (let i = 0; i < 7; i++) { const x = -1.8 + i * 0.6, h = 0.35 + Qr() * (seed ? 1.3 : 0.8); for (let y = 0.22; y < h; y += 0.4) mb.stone(x + Qr() * 0.1, y, Qr() * 0.1, 0.34, 0.24, 0.3, y > h - 0.45 && Qr() < 0.4 ? MOSS : STONE, Qr, 0.14); } }));
  const mushMesh = () => mesh('mush', made((mb) => { for (const [x, z, s] of [[0, 0, 1], [0.16, 0.09, 0.7], [-0.11, 0.13, 0.55]]) { mb.cyl(x, 0, z, 0.035 * s, 0.028 * s, 0.14 * s, 6, [0.9, 0.86, 0.74]); mb.cyl(x, 0.12 * s, z, 0.11 * s, 0.01, 0.07 * s, 8, [0.72, 0.34, 0.16]); } }));
  const rootMesh = () => mesh('root', made((mb) => { const Qr = rng(7); for (const [x, z] of [[0, 0], [0.1, 0.04], [-0.07, 0.07]]) mb.stone(x, 0.06, z, 0.08, 0.06, 0.06, [0.86, 0.68, 0.38], Qr, 0.3); for (const a of [0, 2.1, 4.2]) mb.limb([0, 0.06, 0], [Math.cos(a) * 0.08, 0.34, Math.sin(a) * 0.08], 0.012, 0.006, [0.30, 0.52, 0.22], 4); }));
  const featherMesh = () => mesh('feather', made((mb) => { mb.limb([-0.45, 0.05, 0], [0.45, 0.11, 0], 0.012, 0.008, [0.9, 0.86, 0.74], 4); for (let i = 0; i < 9; i++) { const x = -0.3 + i * 0.085, w = 0.16 - Math.abs(i - 4) * 0.022; for (const s of [-1, 1]) mb.limb([x, 0.08, 0], [x + 0.09, 0.075, s * w], 0.022, 0.006, i > 6 ? [0.12, 0.1, 0.09] : [0.34, 0.24, 0.16], 3); } }));
  const shineMesh = () => mesh('coin', buildCoin);
  const houseMesh = (tier) => mesh('house' + tier, () => buildStructure('house', tier, { pd: 0.35, drop: 0.15, steps: 1 }));
  const folkMesh = (k) => cache['folk' + k] || (cache['folk' + k] = X.cast.dress(R.mesh(buildPerson({ legs: LOOKS[k].robe.map((v) => v * 0.5), iris: [0.16, 0.14, 0.12], ...LOOKS[k] })), LOOKS[k].body || (LOOKS[k].old ? 'elder' : 'suzu'), { dye: LOOKS[k].dye ?? k * 0.7 })); Z.looks = LOOKS; Z.figureOf = folkMesh;

  // ---------------------------------------------------------------- errands
  const all = (x, z, r) => beyond.allNear(x, z, r).map((p) => (p.key[0] === 's' ? { ...p, secretKind: p.kind } : p));
  function taleFor(p) {
    const first = (p.seed >>> 4) % TALES.length;
    for (let k = 0; k < TALES.length; k++) {
      const T = TALES[(first + k) % TALES.length], L = all(p.x, p.z, 900).filter((q) => q.key !== p.key && Math.hypot(q.x - p.x, q.z - p.z) > 120 && T.to(q)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
      if (L.length) { const q = L[(p.seed >>> 8) % Math.min(3, L.length)]; return { id: T.id, s: 1, from: p.name, fx: Math.round(p.x), fz: Math.round(p.z), tk: q.key, tn: q.name, tx: Math.round(q.x), tz: Math.round(q.z) }; }
    }
    return null;
  }
  const errand = (key, id) => Object.entries(S.tales).filter(([, t]) => t.s === 1 && t.tk === key && (!id || t.id === id));
  // something has been done at a place: any errand waiting on it moves on
  function did(p, id, line) { const L = errand(p.key, id); for (const [, t] of L) { t.s = 2; dirty = true; } if (L.length) { sound.sfx('find'); toast(line || `That is what ${L[0][1].from} asked. Take it back.`); X.persist(); keep(); } return L.length > 0; }
  function reward(t, who, p) {
    const far = Math.hypot(t.tx - t.fx, t.tz - t.fz), mon = Math.round(24 + far / 9);
    t.s = 3; dirty = true; H.mon += mon; Q.path.gain(22); sound.sfx('coin'); toast(`${who} gives you ${mon} mon.`);
    if (((p.seed >>> 11) & 1) === 0 && Q.gear) Q.after(1.6, () => { const L = Q.gear.roll({ tier: 2 + ((p.seed >>> 13) % 3), kind: 'gift' }).filter((l) => !l.mon); if (L.length) Q.gear.offer(L, who, { who, text: 'And take this as well. It only gathers dust here.' }); });
    X.persist(); keep();
  }

  // ---------------------------------------------------------------- the parts of a place
  function local(p, lx, lz) { const a = (p.turn || 0) * 0.7854, c = Math.cos(a), s = Math.sin(a); return { x: p.x + lx * c + lz * s, z: p.z - lx * s + lz * c, yaw: a }; }
  const thing = (L, t) => { const th = Q.add(t); L.things.push(th); return th; };
  const prop = (L, x, z, m, o = {}) => thing(L, { x, z, y: heightAt(x, z) - (o.sink ?? 0.05), mesh: m, yaw: o.yaw || 0, r: o.r ?? 0, s: o.s, use: o.use });
  const block = (L, x, z, rr) => { const c = { x, z, rr }; L.blocks.push(c); Q.quarry.add([c]); };
  const fire = (L, x, z, y, kind, s = 0.7) => { const f = { x, y, z, s, kind, gone: false }; L.fires.push(f); Q.fires.push(f); return f; };

  function folk(L, p, x, z, k, o = {}) {
    const look = LOOKS[k], name = o.name || NAMES[WOMAN[k] ? 0 : 1][(p.seed >>> (3 + L.folk.length * 4)) % 8], anim = createPlayer();
    const v = { k, name, x, z, hx: x, hz: z, yaw: o.yaw || 0, amp: 0, ph: 0, wait: 1, greet: 0, roam: o.roam || 0 }; L.folk.push(v);
    v.thing = thing(L, { x, z, r: 0.34, yaw: v.yaw, use: o.act && { label: 'Talk', icon: 'talk', r: 1.9, act: () => o.act(v) }, draw: (t, opaque) => {
      const dt = Q.dt || 0, dx = H.x - t.x, dz = H.z - t.z, d = Math.hypot(dx, dz); let amp = 0; if (d > 60) return;
      if (v.route) {      // along a street and back again, stepping round whoever is in the way (js/city.js)
        const q = v.route[v.leg], mx = q[0] - t.x, mz = q[1] - t.z, m = Math.hypot(mx, mz); if (m < 0.5) { v.leg += v.dir; if (v.leg < 0 || v.leg >= v.route.length) { v.dir = -v.dir; v.leg += v.dir * 2; } }
        else if (d > 1.25 && !(U.dlg && Q.near === t)) { const sp = Math.min(m, v.pace * dt), side = d < 2.6 ? 0.7 : 0, yw = Math.atan2(mx, mz) + side; t.x += Math.sin(yw) * sp; t.z += Math.cos(yw) * sp; const g = Q.city?.street(t.x, t.z); t.y = g ?? heightAt(t.x, t.z); t.yaw += Q.angDiff(yw, t.yaw) * Math.min(1, dt * 5); v.ph += sp * 3.4; amp = 0.44; } else t.yaw += Q.angDiff(Math.atan2(dx, dz), t.yaw) * Math.min(1, dt * 4);
      } else if (v.ring) { const r = v.ring; r.g += dt * 0.16; t.x = r.x + Math.cos(r.g) * r.r; t.z = r.z + Math.sin(r.g) * r.r; t.y = Q.city?.street(t.x, t.z) ?? t.y; t.yaw = -r.g + Math.sin(Q.t * 2.4 + r.g * 3) * 0.5; v.ph += dt * 2.0; amp = 0.22; }      // the round dance at the fair
      else if (v.roam && d > 4) { if ((v.wait -= dt) <= 0 && !v.to) { const a = Math.random() * 6.283, r = 2 + Math.random() * v.roam; v.to = { x: v.hx + Math.cos(a) * r, z: v.hz + Math.sin(a) * r }; }
        if (v.to) { const mx = v.to.x - t.x, mz = v.to.z - t.z, m = Math.hypot(mx, mz); if (m < 0.3 || (v.walk = (v.walk || 0) + dt) > 9) { v.to = null; v.walk = 0; v.wait = 2 + Math.random() * 5; } else { const sp = Math.min(m, 0.95 * dt); t.x += mx / m * sp; t.z += mz / m * sp; t.y = heightAt(t.x, t.z); t.yaw += Q.angDiff(Math.atan2(mx, mz), t.yaw) * Math.min(1, dt * 6); v.ph += sp * 3.4; amp = 0.42; } } }
      else if (d < 8) t.yaw += Q.angDiff(Math.atan2(dx, dz), t.yaw) * Math.min(1, dt * 4);
      if (d < 5 && !v.waved) { v.greet = 1.4; v.waved = true; } if (d > 12) v.waved = false; v.greet = Math.max(0, v.greet - dt);
      const act = v.ring && (Math.floor(Q.t * 0.6 + v.ring.g) & 1) ? 'dance' : U.dlg && Q.near === t ? 'talk' : !amp && v.greet > 0.1 ? 'wave' : null, j = anim.pose(dt, { amp, phase: v.ph, act, stoop: look.old ? 0.14 : 0, look: !amp && d < 8 ? clamp(Q.angDiff(Math.atan2(dx, dz), t.yaw), -1.1, 1.1) : null }), m = folkMesh(k);
      t.obj.set(Q.scaled(M.trs(t.x, t.y, t.z, t.yaw), FIG, FIG, FIG), null, 0, 4, amp, 0, j); opaque.push({ mesh: m, obj: t.obj, count: m.count });
    } });
    return v;
  }
  const talk = (p, v, role, facts) => Q.talk.person({ id: `wild:${p.key}:${v.name}`, name: v.name, what: role, facts: `True things, which must not be contradicted: ${v.name} lives at ${p.name} (the name means "${p.means}"), far from the hamlet of Kawabe, in open country of forests, rivers and mountains that few travellers cross. ${facts}`, hints: ['What is it like to live here?', 'What lies further on?'] },
    () => U.say([[v.name, ['Few come this way. It is good to hear a new voice.', 'Follow the path and you will come to somebody sooner or later.', 'The mountains make their own weather. Take care up there.', 'There are places round here that are on no map.'][(p.seed + v.k) % 4]]]));

  // a villager with an errand, or one that somebody else's errand ends with
  function teller(p, v, facts) {
    const just = { label: 'Just talk', act: () => talk(p, v, `someone who lives in ${p.kind === 'mvillage' ? 'a village high in the mountains' : 'a small farming village'}, ${LOOKS[v.k].old ? 'old, unhurried and full of memories' : 'busy, friendly and curious about strangers'}`, facts) };
    const here = errand(p.key, 'letter')[0];
    if (here) { const t = here[1]; return U.say([['', `You give ${v.name} the letter from ${t.from}.`], [v.name, TALES[0].got(t.from)]], () => reward(t, v.name, p)); }
    let t = S.tales[p.key];
    if (!t) {
      const fresh = taleFor(p); if (!fresh) return just.act();
      const T = TALES.find((q) => q.id === fresh.id);
      return U.say([[v.name, `You are a long way from anywhere. Since you are walking in any case...`], [v.name, T.ask(fresh.tn)]], null, [{ label: 'I will', pri: true, act: () => { S.tales[p.key] = fresh; dirty = true; sound.sfx('ui'); toast(`${fresh.tn} is marked on your map.`); X.persist(); keep(); } }, { label: 'Not now', act: () => {} }, just]);
    }
    const T = TALES.find((q) => q.id === t.id);
    if (t.s === 1) return U.say([[v.name, T.wait(t.tn)]], null, [just, { label: 'Goodbye', pri: true, act: () => {} }]);
    if (t.s === 2) return U.say([[v.name, T.got()]], () => reward(t, v.name, p));
    U.say([[v.name, 'Good to see you again. The kettle is never far off here.']], null, [just, { label: 'Goodbye', pri: true, act: () => {} }]);
  }

  // ---------------------------------------------------------------- treasure
  function chest(L, p, x, z, tier, yaw = 0) {
    const key = p.key + ':chest';
    const c = prop(L, x, z, mesh('chest', buildThings.chest), { yaw, r: 0.55, use: { label: done.has(key) ? 'Look' : 'Open', icon: 'hand', r: 1.8, act: () => {
      const mine = errand(p.key, 'keepsake').length;
      if (done.has(key) && !mine) return U.say([['', 'Empty, but for a smell of camphor.']]);
      sound.sfx('build'); Q.pose(0.8); c.use.label = 'Look';
      const first = !done.has(key); note(done, key); keep();
      if (mine) did(p, 'keepsake', 'At the bottom lies a small lacquer box. This is what you came for.');
      if (first) Q.after(0.6, () => Q.gear.offer(Q.gear.roll({ tier, kind: 'cache', arm: ['katana', 'yari', 'naginata', 'yumi', 'kama'][(p.seed >>> 6) % 5] }), p.name, { who: '' }));
    } } });
    return c;
  }

  // ---------------------------------------------------------------- the places themselves
  const BUILD = {
    village: (L, p, high) => {
      const rand = rng(p.seed), n = high ? 4 : 6, spin = rand() * 6.283;
      for (let i = 0; i < n; i++) {
        const a = spin + i / n * 6.283 + (rand() - 0.5) * 0.3, r = (high ? 13 : 15.5) + rand() * 3, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, yaw = Math.atan2(p.x - x, p.z - z), tier = rand() < 0.3 ? 1 : 0;
        if (beyond.path(x, z) < 3.6 && i % 2) continue;
        prop(L, x, z, houseMesh(tier), { yaw, sink: 0.02 });
        for (const k of [-1.9, 0, 1.9]) block(L, x + Math.cos(yaw) * k, z - Math.sin(yaw) * k, 2.3);
      }
      const w = local(p, -3.5, 2.5); prop(L, w.x, w.z, wellMesh(), { r: 1.0 });
      const s = local(p, 2.4, -2.6); prop(L, s.x, s.z, mesh('sign', buildSign), { r: 0.3, yaw: s.yaw, use: { label: 'Read', icon: 'hand', r: 1.7, act: () => U.say([['', `${p.name}: "${p.means}".`], ['', high ? 'A mountain village. Snow sheds off the roofs well into spring.' : 'A farming village. Somebody has swept the road this morning.']]) } });
      for (const [lx, lz] of [[5, 5], [-6, -5], ...(high ? [[0, 8]] : [])]) { const q = local(p, lx, lz); prop(L, q.x, q.z, mesh('toro', buildToro), { r: 0.4 }); fire(L, q.x, q.z, heightAt(q.x, q.z) + 0.78, 'lamp', 0.34); }
      const c = local(p, 1.5, 4.5); fire(L, c.x, c.z, heightAt(c.x, c.z) + 0.08, 'camp', 0.6); block(L, c.x, c.z, 0.55);
      const k = p.seed % 6, t = local(p, 3.4, 1.6), facts = `It has ${n} or so houses round a well. ${high ? 'It is high among peaks where eagles nest.' : 'The people grow rice and barley on the slopes.'}`;
      folk(L, p, t.x, t.z, k, { act: (v) => teller(p, v, facts) });
      for (let i = 0; i < 2; i++) { const q = local(p, i ? 7 : -7, i ? -3 : 3), j = (k + 1 + i * 2) % 6; folk(L, p, q.x, q.z, j, { roam: 5, act: (v) => U.say([[v.name, [`The one by the lantern knows everything that happens here. Ask there.`, `If you keep the sun on your left you will reach the next village before dark. Probably.`, `My grandfather said there is a hollow in these hills where the blossom never falls.`, `Watch the eagles. Where they circle, there is a summit worth the climb.`][(p.seed + i * 3 + (v.said = (v.said || 0) + 1)) % 4]]]) }); }
    },
    mvillage: (L, p) => BUILD.village(L, p, true),
    onsen: (L, p) => {
      prop(L, p.x, p.z, mesh('spring', buildSpring), { sink: 0.1, use: { label: 'Soak', icon: 'hand', r: 3.4, act: () => { Q.fadeOut = 1.8; U.fade(1, '#e9e4da'); sound.sfx('splash'); H.hp = H.max; Q.pose(1.2); Q.after(1.6, () => toast('The hot water takes the road out of your bones. Your blossoms are whole.')); did(p, 'water', 'You fill the flask while you are there. Take it back.'); X.persist(); } } });
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; if (i !== 2) block(L, p.x + Math.cos(a) * 2.4, p.z + Math.sin(a) * 2.4, 0.5); }
      const h = local(p, -8.5, -5); prop(L, h.x, h.z, houseMesh(0), { yaw: Math.atan2(p.x - h.x, p.z - h.z) }); for (const k of [-1.9, 0, 1.9]) { const yaw = Math.atan2(p.x - h.x, p.z - h.z); block(L, h.x + Math.cos(yaw) * k, h.z - Math.sin(yaw) * k, 2.3); }
      for (const [lx, lz] of [[4.6, 2.4], [-3, 4.8]]) { const q = local(p, lx, lz); prop(L, q.x, q.z, mesh('toro', buildToro), { r: 0.4 }); fire(L, q.x, q.z, heightAt(q.x, q.z) + 0.78, 'lamp', 0.34); }
      const k = 3 + (p.seed % 2), q = local(p, -4.2, -1.6); folk(L, p, q.x, q.z, k, { act: (v) => U.say([[v.name, errand(p.key, 'water').length ? 'Water for bad knees? Get in, and fill your flask while you soak.' : 'Get in, get in. It costs nothing but your pride.']], null, [{ label: 'Just talk', act: () => talk(p, v, 'the keeper of a mountain hot spring, old, dry and kindly', 'The spring is hot, smells faintly of iron and is said to mend aching legs.') }, { label: 'Goodbye', pri: true, act: () => {} }]) });
      L.steam = { x: p.x, z: p.z, y: heightAt(p.x, p.z) + 0.3, r: 1.9 };
    },
    teahouse: (L, p) => {
      const yaw = (p.turn || 0) * 0.7854; prop(L, p.x, p.z, mesh('tea', buildTeaHouse), { yaw, sink: 0.04 }); for (const k of [-1.6, 1.6]) block(L, p.x + Math.cos(yaw) * k, p.z - Math.sin(yaw) * k, 1.5);
      const q = local(p, 2.2, 3.2), k = p.seed % 2 ? 0 : 5; folk(L, p, q.x, q.z, k, { act: (v) => U.say([[v.name, 'Sit a moment. The next roof is a long way off.']], null, [{ label: 'Tea \u00b7 5 mon', pri: true, off: H.mon < 5, act: () => { H.mon -= 5; H.hp = H.max; sound.sfx('coin'); Q.pose(1.2); toast('Hot, green and a little bitter. You feel whole again.'); X.persist(); } }, { label: 'Just talk', act: () => talk(p, v, 'who keeps a lonely tea house on the road, chatty and well informed', 'Travellers bring news to the tea house from every direction.') }, { label: 'Goodbye', act: () => {} }]) });
      const t = local(p, -3, 2.6); prop(L, t.x, t.z, mesh('toro', buildToro), { r: 0.4 }); fire(L, t.x, t.z, heightAt(t.x, t.z) + 0.78, 'lamp', 0.34);
    },
    shrine: (L, p) => {
      const yaw = (p.turn || 0) * 0.7854, key = p.key + ':bow';
      prop(L, p.x, p.z, mesh('shrine' + (p.seed % 3), () => buildShrine([[0.78, 0.22, 0.16], [0.24, 0.36, 0.56], [0.36, 0.50, 0.26]][p.seed % 3])), { yaw, r: 1.0, use: { label: 'Bow', icon: 'hand', r: 2.6, act: () => { Q.pose(1.4); sound.sfx('bellish'); Q.after(0.8, () => { H.hp = H.max; if (!done.has(key)) { note(done, key); Q.path.gain(14); toast('The air is very still. Something here is glad you came.'); } else toast('You bow, and feel lighter.'); did(p, 'pray'); keep(); }); } } });
      for (const s of [-2.4, 2.4]) { const q = local(p, s, 2.8); prop(L, q.x, q.z, mesh('toro', buildToro), { r: 0.4 }); fire(L, q.x, q.z, heightAt(q.x, q.z) + 0.78, 'lamp', 0.3); }
      const j = local(p, 4.2, -0.6); prop(L, j.x, j.z, mesh('jizo', buildJizo), { r: 0.7, yaw });
    },
    tree: (L, p) => {
      const key = p.key + ':rest';
      prop(L, p.x, p.z, mesh('great', buildGreatTree), { r: 1.6, sink: 0.2, use: { label: 'Rest', icon: 'hand', r: 2.8, act: () => { Q.fadeOut = 1.8; U.fade(1); Q.after(1.4, () => { H.hp = H.max; if (!done.has(key)) { note(done, key); Q.path.gain(12); toast('You sleep a little among its roots, and wake wiser than you lay down.'); } else toast('A short sleep among the roots.'); did(p, 'leaf', 'You keep one leaf that fell on you. Take it back.'); keep(); }); } } });
      const j = local(p, 3.2, 2.4); prop(L, j.x, j.z, mesh('jizo', buildJizo), { r: 0.7 });
    },
    ruins: (L, p) => {
      const rand = rng(p.seed);
      for (let i = 0; i < 7; i++) { const a = rand() * 6.283, r = 3 + rand() * 9, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, yaw = rand() * 6.283; prop(L, x, z, wallMesh(i % 3), { yaw }); for (const k of [-1.3, 0, 1.3]) block(L, x + Math.cos(yaw) * k, z - Math.sin(yaw) * k, 0.55); }
      chest(L, p, p.x, p.z, 3, (p.turn || 0) * 0.78);
      const s = local(p, 2.2, 1.8); prop(L, s.x, s.z, mesh('sign', buildSign), { r: 0.3, use: { label: 'Read', icon: 'hand', r: 1.6, act: () => U.say([['', `Weathered letters: ${p.word}. A house stood here, or a great many houses.`]]) } });
    },
    eyrie: (L, p) => {
      const r = local(p, -4.2, 2.0); prop(L, r.x, r.z, Q.air.rack(), { yaw: r.yaw + 0.5, r: 0.5, use: { label: 'Look', icon: 'hand', r: 2.4, act: () => { if (Q.air.grant(1 + p.seed % 3)) { sound.sfx('find'); Q.pose(0.8); U.card('Bamboo wing', 'Left for whoever comes. Run off the edge and press Wing', 'Yours'); Q.path.gain(15); X.persist(); } else U.say([['', 'Bamboo and oiled paper, drying in the wind. You have a wing of your own already.']]); } } });
      const n = local(p, 4.0, -2.4); prop(L, n.x, n.z, mesh('nest', buildThings.nest), { r: 1.3, use: { label: 'Call the eagle', icon: 'hand', r: 2.4, act: () => { if (!Q.air.own) return toast('She will not lift anyone without a wing to come down on. There is a rack here.'); if (Q.air.summon(n.x + 30, heightAt(n.x, n.z) + 26, n.z + 18)) toast('A shadow turns, high up, and drops towards you.'); } } });
      const c = local(p, 0.5, -5.5); prop(L, c.x, c.z, mesh('cairn', buildThings.cairn), { r: 0.5 });
      const f = local(p, 2.6, -1.0), key = p.key + ':feather';
      if (!done.has(key) || errand(p.key, 'feather').length) { const th = prop(L, f.x, f.z, featherMesh(), { sink: -0.02, yaw: 1.1, use: { label: 'Pick up', icon: 'hand', r: 1.6, act: () => { note(done, key); th.hide = true; sound.sfx('item'); Q.pose(0.4); if (!did(p, 'feather', 'A feather as long as your arm. Take it back.')) { toast('A feather as long as your arm.'); Q.path.gain(8); } keep(); } } }); }
    },
    hollow: (L, p) => {
      chest(L, p, p.x, p.z, 4, p.gap);
      const j = local(p, 0, -3.2); prop(L, j.x, j.z, mesh('jizo', buildJizo), { r: 0.7 });
      const rand = rng(p.seed), trees = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + rand() * 0.3, r = 8 + rand() * 4.5, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (Math.abs(Math.atan2(Math.sin(a - p.gap), Math.cos(a - p.gap))) < 0.5) continue; trees.push({ kind: i % 5 === 4 ? 'maple' : 'cherry', x, y: heightAt(x, z) - 0.06, z, s: 0.8 + rand() * 0.45, yaw: rand() * 6.28, t: rand() }); block(L, x, z, 0.34); }
      flora.group('h' + p.key, p.x, p.z, 14, trees); L.groups.push('h' + p.key); L.petals = { x: p.x, z: p.z, y: p.y + 3.5, r: 11 };
    },
    isle: (L, p) => {
      chest(L, p, p.x, p.z, 3, p.gap + 3.1);
      const g = local(p, 0, 0), gx = g.x + Math.cos(p.gap) * 4.6, gz = g.z + Math.sin(p.gap) * 4.6; prop(L, gx, gz, mesh('gate', buildThings.gate), { yaw: Math.atan2(Math.cos(p.gap), Math.sin(p.gap)), s: 0.8 });
      const t = local(p, -2.4, 1.2); prop(L, t.x, t.z, mesh('toro', buildToro), { r: 0.4 }); fire(L, t.x, t.z, heightAt(t.x, t.z) + 0.78, 'lamp', 0.3);
      L.petals = { x: p.x, z: p.z, y: p.y + 2.5, r: 6, col: [0.9, 1.5, 1.7] };
    },
    monastery: (L) => Q.monastery?.raise(L), tideisle: (L) => Q.voyage?.raise(L), harbour: (L) => Q.voyage?.raise(L),
    stones: (L, p) => {
      for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + 0.2, x = p.x + Math.cos(a) * 6.5, z = p.z + Math.sin(a) * 6.5; prop(L, x, z, menhirs(i % 3), { yaw: -a }); block(L, x, z, 0.55); }
      chest(L, p, p.x, p.z, 3, (p.seed % 6) * 1.04);
    },
  };

  function raise(p) {
    const L = { p, things: [], blocks: [], fires: [], folk: [], groups: [] }; Z.live.set(p.key, L); Z.places++;
    try { BUILD[p.kind]?.(L, p); } catch (e) { console.warn('a place could not be put up', p.kind, e); }
  }
  function fall(key) {
    const L = Z.live.get(key); if (!L) return;
    for (const t of L.things) { t.gone = true; t.obj?.destroy?.(); const i = Q.things.indexOf(t); if (i >= 0) Q.things.splice(i, 1); }
    Q.quarry.remove(L.blocks); for (const f of L.fires) { f.gone = true; const i = Q.fires.indexOf(f); if (i >= 0) Q.fires.splice(i, 1); } for (const g of L.groups) flora.ungroup(g);
    Z.live.delete(key);
  }

  // ---------------------------------------------------------------- small things lying about: a few to every sixty paces
  const bits = new Map();
  function scatter(a, b) {
    const x0 = EDGE_LO + a * 60, z0 = EDGE_LO + b * 60, rand = rng((hash(a, b, beyond.seed + 241) * 4294967295) >>> 0), L = [];
    for (let i = 0; i < 7 && L.length < 3; i++) {
      const x = x0 + rand() * 60, z = z0 + rand() * 60, u = rand(), k = `${a},${b},${i}`;
      if (x > -70 && x < N + 70 && z > -70 && z < N + 70) continue;
      const y = heightAt(x, z); if (y < WATER_Y + 0.15 || beyond.clear(x, z, 1)) continue;
      const woods = beyond.woodland(x, z), road = beyond.path(x, z) < 2.6;
      const kind = road ? 'coin' : woods > 0.5 && u < 0.8 ? 'mushroom' : beyond.flowers(x, z) > 0.4 || u < 0.16 ? 'ginger' : u < 0.24 ? 'coin' : u < 0.29 ? 'ward' : null;
      if (kind && !done.has('b' + k)) L.push({ k, kind, x, y, z });
    }
    return L;
  }
  function gather() {
    const a = Math.floor((H.x - EDGE_LO) / 60), b = Math.floor((H.z - EDGE_LO) / 60), want = new Set();
    for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) {
      const key = i * 4096 + j; want.add(key); if (bits.has(key)) continue;
      const L = { things: [], blocks: [], fires: [], folk: [], groups: [] }; bits.set(key, L);
      for (const q of scatter(i, j)) { const t = prop(L, q.x, q.z, q.kind === 'mushroom' ? mushMesh() : q.kind === 'ginger' || q.kind === 'ward' ? rootMesh() : shineMesh(), { sink: q.kind === 'coin' ? -0.3 : 0, s: q.kind === 'mushroom' ? 1.3 : 1.1 }); t.bit = q; if (q.kind === 'coin') t.draw = (th) => { th.yaw += (Q.dt || 0) * 2; Q.retint(th); }; }
    }
    for (const [key, L] of bits) if (!want.has(key)) { for (const t of L.things) { t.gone = true; t.obj?.destroy?.(); const i = Q.things.indexOf(t); if (i >= 0) Q.things.splice(i, 1); } bits.delete(key); }
  }
  function pick() {
    for (const L of bits.values()) for (const t of L.things) {
      const q = t.bit; if (t.hide || !q || Math.abs(t.x - H.x) > 1.2 || Math.abs(t.z - H.z) > 1.2 || Math.abs(t.y - H.y) > 2) continue;
      if (q.kind === 'coin') { const n = 2 + (hash(Math.round(q.x), Math.round(q.z), 3) * 7 | 0); H.mon += n; sound.sfx('coin'); toast(`${n} mon, dropped on the road.`); }
      else { if (!(Q.pack.add(q.kind, 1, true) > 0)) continue; sound.sfx('item'); toast(q.kind === 'mushroom' ? 'A wood mushroom.' : q.kind === 'ginger' ? 'Wild ginger.' : 'A paper ward, caught in the grass.'); }
      t.hide = true; note(done, 'b' + q.k);
    }
  }

  // ---------------------------------------------------------------- where the wayfarer has been
  function explore(r) {
    const i0 = Math.floor((H.x - r) / CELL), i1 = Math.floor((H.x + r) / CELL), j0 = Math.floor((H.z - r) / CELL), j1 = Math.floor((H.z + r) / CELL);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.hypot((i + 0.5) * CELL - H.x, (j + 0.5) * CELL - H.z) < r) { const k = i + ',' + j; if (!seen.has(k)) { seen.add(k); dirty = true; fresh.push(k); } }
  }
  const fresh = [];      // (what the map has not been told of yet: js/atlas.js)
  const known = (x, z) => seen.has(Math.floor(x / CELL) + ',' + Math.floor(z / CELL));
  // the country on the map: tiles of 240 paces, painted one at a time when first wanted, shown only where the wayfarer has been
  const TILE = 240, PX = 80, tiles = new Map(); let painted = 0;
  const LANDINK = [null, [212, 200, 156], [232, 236, 240], [224, 192, 128], [88, 120, 76], [184, 160, 96], [142, 156, 128], [206, 166, 164], [150, 112, 96]];      // green, coast, snow, dunes, old forest, moor, stone forest, blossom, burnt
  const INK = { spring: [[150, 170, 104], [214, 198, 148], [96, 140, 172], [92, 132, 88]], summer: [[134, 164, 96], [206, 192, 142], [86, 134, 170], [70, 112, 72]], autumn: [[182, 162, 100], [218, 192, 142], [92, 132, 160], [170, 100, 56]], winter: [[214, 218, 212], [238, 236, 230], [158, 186, 204], [128, 150, 138]] };
  function paint(tx, tz, season) {
    const cv = document.createElement('canvas'); cv.width = cv.height = PX; const c = cv.getContext('2d'), im = c.createImageData(PX, PX), P = INK[season] || INK.spring, step = TILE / PX, hs = new Float32Array((PX + 1) * (PX + 1));
    for (let j = 0; j <= PX; j++) for (let i = 0; i <= PX; i++) hs[i + j * (PX + 1)] = heightAt(tx * TILE + i * step, tz * TILE + j * step);
    for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) {
      const h = hs[i + j * (PX + 1)], x = tx * TILE + (i + 0.5) * step, z = tz * TILE + (j + 0.5) * step, o = (i + j * PX) * 4; let col;
      if (h < WATER_Y) col = P[2];
      else {
        const t = clamp(h / 34, 0, 1), dx = hs[i + 1 + j * (PX + 1)] - h, dz = hs[i + (j + 1) * (PX + 1)] - h, lit = clamp(1 + (dx + dz) * 0.09, 0.66, 1.2);
        { const r = clamp((h - 12) / 13, 0, 1), s = clamp((h - 31) / 9, 0, 1); col = [0, 1, 2].map((q) => { const g = P[0][q] + (P[1][q] - P[0][q]) * Math.min(1, t * 1.6), k = g + ([164, 150, 136][q] - g) * r; return k + ([236, 238, 244][q] - k) * s; }); }      /* (one wash runs into the next) */
        if (h < 19 && (i * 7 + j * 13) % 5 < 3 && beyond.woodland(x, z) > 0.5) col = P[3];
        const land = beyond.country(x, z); if (land && h <= 36) { const ink = LANDINK[land], f = season === 'winter' && land !== 3 && land !== 8 ? 0.3 : 0.68; col = [0, 1, 2].map((q) => col[q] + (ink[q] - col[q]) * f); }      // each kind of country has its own wash
        col = col.map((v) => v * lit);
        if (beyond.path(x, z) < 2.6) col = [240, 228, 196];
      }
      im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    // the roofs and walls of the great towns and castles
    for (let j = Math.floor(tz * TILE / 640); j <= Math.floor((tz + 1) * TILE / 640); j++) for (let i = Math.floor(tx * TILE / 640); i <= Math.floor((tx + 1) * TILE / 640); i++) {
      const g = beyond.greatAt(i, j); if (!g) continue;
      for (const q of g.plots) { const a = (q.x - q.hx - tx * TILE) / step, b = (q.z - q.hz - tz * TILE) / step, w = Math.max(1.2, q.hx * 2 / step - 0.4), d = Math.max(1.2, q.hz * 2 / step - 0.4); c.fillStyle = g.kind === 'city' ? ['rgb(104,70,54)', 'rgb(226,212,180)', 'rgb(92,140,158)', 'rgb(150,148,146)', 'rgb(70,70,84)'][q.c || 0] : g.kind === 'castle' ? 'rgb(84,82,92)' : 'rgb(128,88,66)'; c.fillRect(a, b, w, d); }
    }
    for (let j = Math.floor(tz * TILE / 330); j <= Math.floor((tz + 1) * TILE / 330); j++) for (let i = Math.floor(tx * TILE / 330); i <= Math.floor((tx + 1) * TILE / 330); i++) {
      const g = beyond.commAt(i, j); if (!g) continue; c.fillStyle = 'rgb(128,88,66)';
      for (const it of g.items) if (it.k === 'bld') c.fillRect((it.x - 2.6 - tx * TILE) / step, (it.z - 2.6 - tz * TILE) / step, 5.2 / step, 5.2 / step);
    }
    return cv;
  }
  const world = Z.world = { known, seen, fresh, draw(c, X2, Y2, k, W, season, opt) {
    c.fillStyle = 'rgb(92,84,96)'; c.fillRect(0, 0, W, W);
    const x0 = -X2(0) / k, z0 = -Y2(0) / k, x1 = x0 + W / k, z1 = z0 + W / k; let fresh = 0; const S3 = CELL * k, src = PX * CELL / TILE;
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      if (!seen.has(i + ',' + j)) continue;
      const tx = Math.floor(i * CELL / TILE), tz = Math.floor(j * CELL / TILE), key = season + ':' + tx + ',' + tz; let t = tiles.get(key);
      if (!t) { if (fresh >= 1 || (opt.mini && painted % 2)) continue; fresh++; t = paint(tx, tz, season); tiles.set(key, t); if (tiles.size > 160) tiles.delete(tiles.keys().next().value); }
      c.drawImage(t, (i * CELL - tx * TILE) / CELL * src, (j * CELL - tz * TILE) / CELL * src, src, src, Math.floor(X2(i * CELL)), Math.floor(Y2(j * CELL)), Math.ceil(S3) + 1, Math.ceil(S3) + 1);
    }
    painted++;
  } };

  // ---------------------------------------------------------------- marks
  Z.marks = () => {
    const L = [];
    for (const key of found) { const p = byKey(key); if (p) L.push({ id: 'w:' + key, sort: p.kind, kind: K[p.kind].icon, x: p.sx ?? p.x, z: p.sz ?? p.z, c: K[p.kind].c, always: true, nopin: true, name: p.name, label: p.word, note: `${K[p.kind].name[0].toUpperCase() + K[p.kind].name.slice(1)}: "${p.means}".` }); }
    for (const p of Q.landmarks?.rumours(found) || []) L.push({ id: 'w:' + p.key, kind: 'rumour', x: p.sx, z: p.sz, c: '#ffd45e', always: true, nopin: true, unfound: true, name: 'Something very old', note: 'It stands above everything round it. Walk that way to see it.' });
    for (const p of Q.towns?.smoke(found) || []) L.push({ id: 'w:' + p.key, kind: 'rumour', x: p.x, z: p.z, c: K[p.kind].c, always: true, nopin: true, unfound: true, name: 'Smoke, and people working', note: Q.towns.kinds[p.kind].said });
    for (const p of Q.towns?.rumours(found) || []) L.push({ id: 'w:' + p.key, kind: 'rumour', x: p.x, z: p.z, c: '#ffd45e', always: true, nopin: true, unfound: true, name: p.kind === 'castle' ? 'A tall roof over the trees' : 'The smoke of many hearths', note: p.kind === 'castle' ? 'A castle, by the look of it. Walk and see.' : 'A town, and a big one. Walk and see.' });
    // what lies about, not yet come to: the nearest few of the places anybody could tell you of
    const near = beyond.placesNear(H.x, H.z, 520).filter((p) => !found.has(p.key)).sort((a, b) => Math.hypot(a.x - H.x, a.z - H.z) - Math.hypot(b.x - H.x, b.z - H.z)).slice(0, 5);
    for (const p of near) L.push({ id: 'w:' + p.key, kind: 'rumour', x: p.x, z: p.z, c: '#d8d0bc', always: true, nopin: true, unfound: true, name: 'Something over there', note: 'Nobody has told you what. Walk and see.' });
    for (const [key, t] of Object.entries(S.tales)) {
      if (t.s === 1) L.push({ id: 'tale:' + key, kind: 'person', x: t.tx, z: t.tz, c: '#ffd45e', always: true, name: t.tn, label: t.tn, note: `For someone at ${t.from}.` });
      else if (t.s === 2) L.push({ id: 'tale:' + key, kind: 'person', x: t.fx, z: t.fz, c: '#ffd45e', always: true, name: t.from, label: t.from, note: 'Someone here is waiting to hear how it went.' });
    }
    return L;
  };
  const found3 = new Map();
  function byKey(key) {
    let p = found3.get(key); if (p !== undefined) return p; if (key === 'm') { p = beyond.monastery(); found3.set(key, p); return p; } if (key === 'v' || key === 'w') { p = (key === 'v' ? beyond.tide?.at : beyond.tide?.port) || null; found3.set(key, p); return p; }
    const [i, j] = key.replace(/^[es]/, '').split(',').map(Number); p = (key[0] === 'c' ? beyond.commAt(...key.slice(1).split(',').map(Number)) : key[0] === 'k' ? beyond.markAt(...key.slice(1).split(',').map(Number)) : key[0] === 't' ? beyond.greatAt(...key.slice(1).split(',').map(Number)) : key[0] === 'e' ? beyond.eyrieAt(i, j) : key[0] === 's' ? beyond.secretAt(i, j) : beyond.placeAt(i, j)) || null; found3.set(key, p); return p;
  }

  Z.journalHTML = () => {
    const L = Object.values(S.tales), open = L.filter((t) => t.s < 3), paid = L.length - open.length; if (!L.length) return '';
    const what = { letter: (t) => `Take a letter to ${t.tn}.`, keepsake: (t) => `Find the box left at ${t.tn}.`, water: (t) => `Soak at ${t.tn} and fill a flask.`, pray: (t) => `Bow at ${t.tn}.`, leaf: (t) => `Rest under ${t.tn} and keep a leaf.`, feather: (t) => `Bring a feather from ${t.tn}.` };
    return `<h3>Errands beyond the valley</h3>${open.slice(-6).map((t) => `<p><b>${t.from}</b>: ${t.s === 1 ? what[t.id](t) : `Take it back to ${t.from}.`}</p>`).join('')}${paid ? `<p>${paid} seen through.</p>` : ''}`;
  };

  // ---------------------------------------------------------------- each moment
  let scan = 0, sky = 0, keepT = 0, fx = 0;
  Z.step = (dt) => {
    if (Q.room || !beyond) return;
    const away = beyond.weight(H.x, H.z) > 0;
    if ((scan -= dt) <= 0) {
      scan = 0.35;
      const near = beyond.allNear(H.x, H.z, NEAR);
      for (const p of near) if (!Z.live.has(p.key)) { raise(p); break; }
      for (const [key, L] of Z.live) if (Math.hypot(L.p.x - H.x, L.p.z - H.z) > FAR) fall(key);
      for (const L of Z.live.values()) {
        const p = L.p, d = Math.hypot(p.x - H.x, p.z - H.z), secret = p.key[0] === 's', reach = secret ? p.r : p.r + 12;
        if (d < reach && !found.has(p.key) && !Q.air.aloft) { note(found, p.key); sound.sfx('find'); Q.path.gain(secret ? 30 : 8); U.card(p.name, p.means, secret ? 'A hidden place' : 'Discovered'); X.persist(); }
      }
      explore(Q.air.aloft ? 70 + Math.min(90, (Q.air.alt || 0) * 2) : 52);
      gather();
      if (away && !S.told) { S.told = true; dirty = true; toast('The valley ends here. The country does not: walk as far as you like.'); }
    }
    pick();
    if ((sky -= dt) <= 0) { sky = 2; Q.air.soar = beyond.allNear(H.x, H.z, 430).filter((p) => p.kind === 'eyrie').slice(0, 2); }
    if ((keepT -= dt) <= 0) { keepT = 6; keep(); }
    // steam off the hot springs and the bare ground, petals in the hollows
    if ((fx -= dt) <= 0) {
      fx = 0.16;
      for (const L of Z.live.values()) {
        const s = L.steam, q = L.petals;
        if (s && Math.hypot(s.x - H.x, s.z - H.z) < 55) { const a = Math.random() * 6.283, r = Math.random() * s.r; Q.fxAdd('puff', { x: s.x + Math.cos(a) * r, y: s.y, z: s.z + Math.sin(a) * r, vx: 0.25, vz: 0.1, vy: 0.55, g: 0, life: 2.6, s: 0.34, col: [0.9, 0.92, 0.94] }); }
        if (q && Math.hypot(q.x - H.x, q.z - H.z) < 45 && Math.random() < 0.6) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * q.r; Q.fxAdd('puff', { x: q.x + Math.cos(a) * r, y: q.y + Math.random() * 2, z: q.z + Math.sin(a) * r, vx: 0.35, vz: 0.15, vy: q.col ? 0.2 : -0.45, g: 0, life: 3.2, s: 0.045, col: q.col || [1.6, 0.9, 1.0] }); }
      }
      if (away && beyond.sulfur(H.x, H.z) > 0.4) { const x = H.x + (Math.random() - 0.5) * 34, z = H.z + (Math.random() - 0.5) * 34; if (beyond.sulfur(x, z) > 0.5) Q.fxAdd('puff', { x, y: heightAt(x, z) + 0.2, z, vx: 0.4, vz: 0.1, vy: 0.9, g: 0, life: 3, s: 0.5, col: [0.95, 0.93, 0.82] }); }
    }
  };
  // the air over the mountains holds a wing up, most of all beside an eyrie
  Z.lift = (x, y, z) => {
    if (beyond.weight(x, z) <= 0) return 0; const g = heightAt(x, z); if (y - g > 30) return 0;
    let up = beyond.mount(x, z) > 0.45 ? 1.7 : 0; const e = beyond.eyrieAt(Math.floor(x / 280), Math.floor(z / 280)); if (e && Math.hypot(e.x - x, e.z - z) < 22) up = 4.2; return up;
  };
  Z.knows = (key) => found.has(key); Z.learn = (key) => { note(found, key); keep(); };      // (told of it, or shown it, by somebody who has been)
  Z.debug = { raise, fall, taleFor, teller, byKey };
  // for what the wayfarer puts up out here (js/holdings.js): the same small things and people, taken away again in the same manner
  Z.done = { has: (k) => done.has(k), add: (k) => { note(done, k); keep(); } }; Z.kit = { thing, prop, block, fire, folk }; Z.drop = fall;
  Z.reveal = (x, z, r) => { for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) if (Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - z) < r) note(seen, i + ',' + j); };
  addEventListener('pagehide', keep);
  return Z;
}
