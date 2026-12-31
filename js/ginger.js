// Sami, who grows ginger: an old man of the valley with more hair than sense, he says, and more sense than most. Whoever asks may take his Ginger Challenge:
//   the dig    five roots to be found by their leaves,
//   the fire   a cup of his brew, and seven steam rings to run through before the heat goes out,
//   the stand  he throws ginger; turn five of them aside with a guard raised in time, or bat them back.
// Whoever has done all three is never cold again. (docs/adr/0023)
import { M as MAT, MB, LAND } from './geo.js';
import { buildPerson } from './people.js';
import { createPlayer } from './anim.js';

const FIG = 1.12, GOLD = [1.0, 0.68, 0.20], AMBER = [0.96, 0.50, 0.12], RED = [0.80, 0.27, 0.08], pick = (a) => a[Math.random() * a.length | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const made = (fn) => { const mb = new MB(); fn(mb); return mb.finish(); };
// his hair: springs, every one of them its own, set on the head of a body that has none. Drawn where the head is when the body stands at rest (js/puppet.js carries it from there)
function curls(mb, tall) {
  let s = 77; const R = () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5 | 0) >>> 0) / 4294967296, k = tall / 1.66, c = [0, 1.555 * k, 0.012 * k];
  const spring = (from, dir, len, r, turns, fat) => {
    const l = Math.hypot(...dir), d = dir.map(v => v / l), up = Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]; let a = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const la = Math.hypot(...a); a = a.map(v => v / la); const b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
    const n = Math.round(turns * 6), ph = R() * 6.28, h = R(), col = h < 0.55 ? GOLD : h < 0.82 ? AMBER : RED, at = (i) => { const u = i / n, w = ph + u * turns * 6.283, q = r * Math.min(1, u * 4) * (1 - 0.20 * u); return [0, 1, 2].map(j => from[j] + d[j] * len * u + a[j] * Math.cos(w) * q + b[j] * Math.sin(w) * q - (j === 1 ? 0.10 * len * u * u : 0)); };
    let p = at(0); for (let i = 1; i <= n; i++) { const q = at(i), t = 1 - 0.55 * i / n, m = 0.78 + 0.34 * i / n; mb.limb(p, q, fat * t, fat * (1 - 0.55 * i / n), col.map(v => v * m), 3); p = q; }
  };
  for (let i = 0; i < 34; i++) { const v = 1 - (i + 0.5) / 34 * 1.15, th = i * 2.39996 + 1, q = Math.sqrt(1 - v * v), d = [Math.cos(th) * q, v, Math.sin(th) * q]; if (d[2] > 0.5 && d[1] < 0.5) continue; const g = i % 3 ? GOLD : AMBER; mb.blob(c[0] + d[0] * 0.092 * k, c[1] + 0.012 + d[1] * 0.105 * k, c[2] - 0.012 + d[2] * 0.092 * k, 0.042 * k, 0.038 * k, 0.042 * k, g.map(v => v * 0.62), R, 0.3, 0.12); }      // the mass of it, close to the head
  for (let i = 0; i < 112; i++) { const v = 1 - (i + 0.5) / 112 * 1.24, th = i * 2.39996, q = Math.sqrt(1 - v * v), d = [Math.cos(th) * q, v, Math.sin(th) * q]; if (d[2] > 0.45 && d[1] < 0.5) continue; const e = [d[0] + (R() - 0.5) * 0.7, d[1] * 0.8 + 0.05 + (R() - 0.5) * 0.5, d[2] + (R() - 0.5) * 0.7 - 0.12]; spring([c[0] + d[0] * 0.105 * k, c[1] + 0.012 + d[1] * 0.120 * k, c[2] - 0.010 + d[2] * 0.105 * k], e, (0.050 + 0.062 * R()) * k, (0.017 + 0.008 * R()) * k, 1.9 + R() * 1.1, 0.0098 * k); }
  for (let i = 0; i < 30; i++) { const a = (i / 29 - 0.5) * 2.5, low = i % 3; spring([Math.sin(a) * 0.070 * k, c[1] - (0.075 + 0.012 * low) * k, c[2] + (Math.cos(a) * 0.082 - 0.004) * k], [Math.sin(a) * 0.5 + (R() - 0.5) * 0.3, -1, 0.35 + R() * 0.3], (0.06 + 0.08 * R()) * k * (1 - 0.3 * Math.abs(a)), 0.014 * k, 2 + R(), 0.0085 * k); }      // the beard
  for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) spring([s * 0.012 * k, c[1] - 0.040 * k, c[2] + 0.098 * k], [s, 0.10 - i * 0.22, 0.12], 0.075 * k, 0.008 * k, 1.6, 0.0065 * k); for (let i = 0; i < 3; i++) spring([s * (0.018 + i * 0.014) * k, c[1] + 0.030 * k, c[2] + (0.094 - i * 0.006) * k], [s * 0.6, 0.55, 0.7], 0.036 * k, 0.007 * k, 1.2, 0.0055 * k); }      // moustache and brows, which have ideas of their own
}
const ROOT = [0.80, 0.62, 0.36], root = (mb) => { mb.blob(0, 0, 0, 0.10, 0.05, 0.06, ROOT, () => 0.4, 0.2); mb.blob(0.10, 0.02, 0.02, 0.06, 0.045, 0.05, ROOT, () => 0.5, 0.2); mb.blob(-0.09, 0.03, -0.02, 0.055, 0.05, 0.045, [0.74, 0.55, 0.30], () => 0.45, 0.2); mb.blob(0.03, 0.06, -0.03, 0.04, 0.05, 0.04, [0.88, 0.70, 0.44], () => 0.5, 0.2); };
const plant = (mb) => { for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, r = 0.07 + 0.03 * (i % 3), h = 0.55 + 0.13 * (i % 3), lx = Math.cos(a), lz = Math.sin(a), top = [lx * (r + 0.13), h, lz * (r + 0.13)]; mb.sw = 0.25; mb.limb([lx * r, 0, lz * r], top, 0.012, 0.007, [0.42, 0.56, 0.24], 5); for (let j = 1; j < 6; j++) { const u = j / 6, b = [lx * (r + 0.13 * u), h * u, lz * (r + 0.13 * u)], s = j % 2 ? 1 : -1, w = 0.24 - 0.02 * j, t = [b[0] + (-lz * s + lx * 0.3) * w, b[1] + 0.09, b[2] + (lx * s + lz * 0.3) * w], m = [(b[0] + t[0]) / 2, (b[1] + t[1]) / 2 + 0.03, (b[2] + t[2]) / 2], g = [0.24 + 0.05 * (j % 2), 0.50 + 0.05 * (i % 2), 0.18]; for (const q of [1, -1]) mb.quad(b, [m[0] + lx * 0.022 * q, m[1], m[2] + lz * 0.022 * q], t, m, g); } } mb.sw = 0; };
const camp = (mb) => { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; mb.blob(Math.cos(a) * 0.42, 0.05, Math.sin(a) * 0.42, 0.11, 0.09, 0.10, [0.46, 0.45, 0.43], () => 0.5, 0.2); } for (let i = 0; i < 4; i++) { const a = i * 0.8; mb.limb([Math.cos(a) * 0.26, 0.05, Math.sin(a) * 0.26], [-Math.cos(a) * 0.26, 0.12, -Math.sin(a) * 0.26], 0.035, 0.030, [0.20, 0.14, 0.10], 6); }
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; mb.limb([Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62], [0, 1.45, 0], 0.024, 0.020, [0.40, 0.29, 0.19], 6); } mb.limb([0, 1.42, 0], [0, 0.98, 0], 0.008, 0.008, [0.22, 0.22, 0.24], 4); mb.cyl(0, 0.58, 0, 0.17, 0.25, 0.16, 14, [0.20, 0.20, 0.22]); mb.cyl(0, 0.74, 0, 0.25, 0.22, 0.10, 14, [0.24, 0.24, 0.26]); mb.cyl(0, 0.825, 0, 0.205, 0.205, 0.008, 14, [0.86, 0.52, 0.16]); mb.fire(0, 0.09, 0, 0.36, 'camp'); };

export function createGinger(Q) {
  const { X, H, U, sound } = Q, { S, R, toast } = X, trs = MAT.trs, G = { st: 'new', wins: 0, best: 0, met: false, at: null, dug: 0 }; if (LAND) return Object.assign(G, { step() {}, goal: () => null, marks: () => [], save: () => undefined, load() {}, journalHTML: () => '' });
  const mesh = {}, mk = (k, f) => mesh[k] || (mesh[k] = R.mesh(made(f))); let thing = null, man = null, anim = null, tryT = 1.5, plants = [], rings = [], heat = 0, laps = 0, ringT = 0, roots = [], aside = 0, coolT = 0, windT = 0, steamT = 0, greet = 0, cheer = 0;
  const busy = () => G.st === 'dig' || G.st === 'burn' || G.st === 'stand', free = (x, z) => Q.heroStand(x, z) && !X.solid(Math.floor(x), Math.floor(z)) && X.groundY(x, z) > 0.35;
  // somewhere that can be walked to from (cx, cz)
  const spot = (cx, cz, r0, r1, apart = []) => { for (let i = 0; i < 80; i++) { const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (x < 5 || z < 5 || x > 115 || z > 115 || !free(x, z) || apart.some(p => Math.hypot(p.x - x, p.z - z) < 7) || S.buildings.some(b => Math.hypot(b.x - x, b.z - z) < 5) || Q.things.some(t => t.use && !t.gone && !t.root && Math.hypot(t.x - x, t.z - z) < 4)) continue; const p = X.findPath(cx, cz, x, z); if (p && p.len < r1 * 2.2) return { x, z }; } return null; };

  function settle(at) {
    const K = Q.story.keeperAt, clear = (p) => !X.flora.fixed.some(f => Math.hypot(f.x - p.x - 0.6, f.z - p.z) < 3.4); if (!at) for (let i = 0; i < 14 && !at; i++) { const p = spot(K.x, K.z, 17, 30); if (p && (clear(p) || i > 11)) at = p; } if (!at) return false; G.at = { x: at.x, z: at.z }; X.keepClear(at.x, at.z, 3.5);
    const y = X.groundY(at.x, at.z), look = { robe: [0.86, 0.50, 0.18], long: true, sash: [0.62, 0.20, 0.10], trim: [0.55, 0.20, 0.08], hairStyle: 'bald', skin: [0.93, 0.76, 0.62], hair: AMBER, legs: [0.5, 0.3, 0.12], iris: [0.18, 0.30, 0.16] };
    man = X.cast.dress(R.mesh(buildPerson(look)), 'monk', { dye: 0, wear: (body) => [{ on: 'head', mesh: made(mb => curls(mb, body.tall || 1.66)) }] }); anim = createPlayer();
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.3, r = 2.5 + 0.5 * (i % 2), x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r; if (Math.sin(a) > 0.75) continue; Q.add({ x, z, mesh: mk('plant', plant), yaw: a * 3, s: 0.8 + 0.1 * (i % 3) }); }
    Q.add({ x: at.x + 1.25, z: at.z - 0.35, mesh: mk('camp', camp), r: 0.55 });
    thing = Q.add({ x: at.x, z: at.z, r: 0.42, yaw: 0, use: { label: 'Talk', icon: 'talk', r: 1.8, act: () => G.meet() }, draw: (t, opaque) => {
      const dx = H.x - t.x, dz = H.z - t.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), dt = Q.dt || 0; if (d < 26) t.yaw += Q.angDiff(want, t.yaw) * 0.08; if (d < 6 && !G.waved) { greet = 1.6; G.waved = true; } if (d > 14) G.waved = false; greet = Math.max(0, greet - dt); cheer = Math.max(0, cheer - dt);
      const act = U.dlg && Q.near === t ? 'talk' : cheer > 0 ? 'cheer' : windT > 0 ? 'wave' : greet > 0.1 ? 'wave' : null, j = anim.pose(dt, { amp: 0, phase: 0, act, look: d < 10 ? clamp(Q.angDiff(want, t.yaw), -1.1, 1.1) : null, stoop: 0.10 });
      t.obj.set(Q.scaled(trs(t.x, t.y, t.z, t.yaw), FIG, FIG, FIG), null, 0, 4, 0, 0, j); opaque.push({ mesh: man, obj: t.obj, count: man.count }); } }); thing.y = y; return true;
  }
  // ---------------------------------------------------------------- what he says
  const N = 'Sami', WISE = ['Look at it. Ugly. Knuckled. Nobody ever painted a picture of ginger. And yet no kitchen in this country will cook without it.', 'Raw it bites, dried it burns, pickled it forgives. People are the same. It is mostly a question of how long you leave them.', 'My hair? I stopped arguing with it forty years ago. Best peace I ever made.', 'You cannot hurry a root. You can only stand on it by mistake.', 'When you are cold, ginger. When you are ill, ginger. When you are sad, tea, with a friend in it. And a little ginger.', 'A sour plum tells you what it is at once. Ginger waits until you have swallowed. I have known some very good teachers like that.'];
  function meet() {
    const bye = { label: 'Farewell' }, ask = { label: 'Why ginger?', act: () => U.say([[N, pick(WISE)]]) }, talk = Q.talk?.can?.() ? { label: 'Talk', act: chat } : null, rest = [ask, ...(talk ? [talk] : []), bye];
    if (G.st === 'burn') return U.say([[N, 'Do not stand there. You are on fire!']]); if (G.st === 'stand') return U.say([[N, 'Step back a few paces. I cannot miss you from here, and that would be no fun.']]);
    if (G.st === 'dig') return U.say([[N, G.dug < 5 ? `That is ${G.dug ? G.dug + ' of five' : 'none so far'}. Look for the leaves that tremble when there is no wind.` : 'Five! Give them here.']], G.dug < 5 ? null : brew, G.dug < 5 ? [{ label: 'I will keep looking', pri: true }, { label: 'Enough of ginger for today', act: () => stop('Another day, then. Ginger keeps.') }] : null);
    const offer = { label: G.wins ? `The Ginger Challenge again${G.best ? ` \u00b7 best ${G.best} s` : ''}` : 'Take the Ginger Challenge', pri: true, act: begin };
    const hello = G.met ? [[N, G.wins ? pick(['My ginger-blooded friend! Sit. Or run. I know which I would rather watch.', 'Still warm? Of course you are still warm.']) : pick(['Back again. Good. The curious ones always come back.', 'The hair is worse today. It means rain, or else it means nothing.'])]] : [[N, 'Ha! Mind your feet. There is ginger under there, and it bites.'], [N, 'Sami. Old, yes. Wise, they tell me. The hair does as it likes.'], [N, 'You have a cold look about you. I can mend that. I call it the Ginger Challenge: a dig, a fire and a stand. Nobody has died of it. Some have wished to.']]; G.met = true; X.persist(); U.say(hello, null, [offer, ...rest]);
  }
  const chat = () => Q.talk.person({ id: 'sami', name: N, what: 'an old man who grows ginger, with an enormous head of wild golden and ginger-red curls and a beard to match; wise, warm, mischievous', facts: `True things about Sami, which must not be contradicted: he grows ginger, which goes into everything in this country from pickles to tea; he sets whoever asks his Ginger Challenge (dig five roots, run through seven steam rings with his brew burning in you, then turn aside the ginger he throws); whoever finishes it never feels the cold again. ${G.wins ? 'The wayfarer has finished it.' : 'The wayfarer has not finished it yet.'} He is fond of comparing people to ginger. He is a friend to the wayfarer, like a grandfather.`, lore: Q.sites?.lore?.() || '', hints: ['What makes ginger bite?', 'Tell me something wise', 'Who does your hair?'] }, () => U.say([[N, pick(WISE)]]));
  const stop = (line) => { for (const p of plants) p.gone = true; plants = []; rings = []; roots = []; G.st = 'idle'; heat = 0; H.fire = 0; if (line) U.say([[N, line]]); X.persist(); };

  // ---------------------------------------------------------------- one: the dig
  function begin() {
    const got = []; for (let i = 0; i < 5; i++) { const p = spot(G.at.x, G.at.z, 9, 26, got) || spot(G.at.x, G.at.z, 6, 34, got); if (p) got.push(p); } if (got.length < 5) return U.say([[N, 'Not today. The ground is wrong. Ask me tomorrow.']]);
    G.st = 'dig'; G.dug = 0; plants = got.map(p => Q.add({ x: p.x, z: p.z, mesh: mk('plant', plant), s: 1.15, yaw: Math.random() * 6, root: true, use: { label: 'Dig', icon: 'hand', r: 1.5, act: (t) => dig(t) } })); for (const p of plants) p.use.act = () => dig(p);
    U.say([[N, 'First, the dig. Five roots, somewhere about. Ginger leaves tremble when you come near them. They know what is coming.']]); sound.sfx('item'); X.persist();
  }
  function dig(p) { if (p.gone) return; p.gone = true; G.dug++; Q.pose(0.7); sound.sfx('thump'); Q.burst(p.x, p.y + 0.2, p.z, 14, [0.42, 0.30, 0.20], 3); Q.burst(p.x, p.y + 0.6, p.z, 6, [1.7, 1.1, 0.4], 2.4); toast(G.dug < 5 ? `A fine ugly root. ${G.dug} of 5.` : 'Five roots. Take them to Sami.'); }
  // ---------------------------------------------------------------- two: the fire
  function brew() {
    let at = G.at; rings = []; for (let i = 0; i < 7; i++) { const p = spot(at.x, at.z, 9, 15, rings) || spot(at.x, at.z, 6, 18); if (!p) break; rings.push(p); at = p; } if (rings.length < 4) return stop('The pot has gone over. Come back in a little while.');
    U.say([[N, 'Grated, boiled, a pinch of something I will not discuss. Drink it standing up.'], ['', 'It goes down like a lit torch.'], [N, `Now run! Through the steam rings, all ${rings.length}, before the fire goes out!`]], () => { G.st = 'burn'; laps = 0; heat = 12; G.t = 0; H.fire = 99; sound.sfx('burn'); Q.burst(H.x, H.y + 1.3, H.z, 18, [2.2, 1.0, 0.3], 4); });
  }
  // ---------------------------------------------------------------- three: the stand
  function duel() { G.st = 'stand'; aside = 0; coolT = 2.2; roots = []; toast('Stand your ground. Raise your guard just as the ginger reaches you, or bat it back.'); }
  function cast() { const d = Math.hypot(H.x - thing.x, H.z - thing.z); roots.push({ o: R.object(), x: thing.x, z: thing.z, y: thing.y + 1.5, t: 0, life: clamp(d / 11, 0.42, 1.1), fx: thing.x, fz: thing.z, d }); sound.sfx('swing', 1); }
  function caught(how) { aside++; cheer = 0.9; sound.sfx('chime', aside - 1); toast(aside >= 5 ? 'Five!' : `${how} ${aside} of 5.`); if (aside >= 5) win(); }
  function win() {
    G.st = 'idle'; roots = []; const first = !G.wins, t = Math.round(G.t), quick = !G.best || t < G.best; G.wins++; if (quick) G.best = t; cheer = 3; H.fire = 0; sound.sfx('find'); sound.sfx('bellish'); Q.fxAdd('ring', { x: H.x, y: H.y + 0.2, z: H.z, life: 0.9, r0: 0.4, r1: 5, col: [2.2, 1.2, 0.3] }); const n = Q.pack.add('ginger', first ? 3 : 1, true), pay = first ? 40 : 12; H.mon += pay; if (first) H.ginger = true; X.persist();
    U.say([[N, first ? 'Ha! Dug it, drank it, and stood up to it. There is ginger in your blood now, and it does not come out.' : quick ? `${t} seconds for the run. You were never that quick before.` : 'You make it look easy. It is not easy. Do not tell the others.'], ['', `${pay} mon${n ? `, and ${n === 1 ? 'a ginger root' : n + ' ginger roots'}` : ''}.${first ? ' The cold will never trouble you again.' : ''}`]], () => { if (first) U.card('Ginger-blooded', 'The cold cannot touch you', 'The Ginger Challenge'); });
  }

  G.step = (dt) => {
    if (S.mode !== 'adv') return; if (H.fire > 0) { H.fire -= dt; if (Math.random() < dt * 14) Q.burst(H.x, H.y + 0.9 + Math.random() * 0.6, H.z, 1, [2.2, 1.0 + Math.random() * 0.5, 0.25], 1.4); }
    if (!thing) { if ((tryT -= dt) <= 0 && !U.dlg) { tryT = 3; settle(); } return; }
    const near = Math.hypot(H.x - thing.x, H.z - thing.z); if (near < 24 && (steamT -= dt) <= 0) { steamT = 0.35; Q.burst(thing.x + 1.25, thing.y + 1.05, thing.z - 0.35, 1, [1.05, 1.0, 0.92], 0.7); }
    if (G.st === 'dig') { for (const p of plants) if (!p.gone) { const d = Math.hypot(H.x - p.x, H.z - p.z); if (d < 9) { p.yaw += Math.sin(Q.t * 38) * 0.05 * (1 - d / 9); Q.retint(p); if (Math.random() < dt * 3) Q.burst(p.x, p.y + 0.6, p.z, 1, [1.5, 1.2, 0.5], 1); } } }
    else if (G.st === 'burn') {
      if (U.dlg) return; heat -= dt; G.t += dt; const r = rings[laps]; if ((ringT -= dt) <= 0) { ringT = 0.55; const y = X.groundY(r.x, r.z); Q.fxAdd('ring', { x: r.x, y: y + 0.15, z: r.z, life: 1.1, r0: 2.2, r1: 1.5, col: [2.0, 1.2, 0.4] }); for (let i = 0; i < 5; i++) { const a = Math.random() * 6.28; Q.burst(r.x + Math.cos(a) * 1.6, y + 0.3, r.z + Math.sin(a) * 1.6, 1, [1.3, 1.15, 0.9], 2.2); } }
      if (Math.hypot(r.x - H.x, r.z - H.z) < 2.0) { laps++; heat = Math.min(13, heat + 6.5); sound.sfx('chime', laps % 5); Q.burst(H.x, H.y + 1, H.z, 12, [2.0, 1.2, 0.4], 4); if (laps >= rings.length) { G.st = 'back'; H.fire = 0; sound.sfx('item'); toast(`Through them all, in ${Math.round(G.t)} seconds. Back to Sami.`); X.persist(); } }
      else if (heat <= 0) { G.st = 'cold'; H.fire = 0; sound.sfx('dull'); toast('The fire is out. Go back for another cup.'); }
    } else if (G.st === 'stand') {
      if (U.dlg) return; if (near > 15) { stop(); toast('You have walked out of the Ginger Challenge. Sami shrugs. So does his hair.'); return; }
      if (windT > 0) { if ((windT -= dt) <= 0) cast(); } else if (near > 2.4 && !roots.length && (coolT -= dt) <= 0) { coolT = 1.0 + Math.random() * 0.9 - aside * 0.12; windT = 0.5; }
      for (const r of roots) { r.t += dt; const u = r.t / r.life; r.x = r.fx + (H.x - r.fx) * u; r.z = r.fz + (H.z - r.fz) * u; r.y = thing.y + 1.5 + (H.y + 1.1 - thing.y - 1.5) * u + Math.sin(u * 3.14) * 0.5; const left = Math.hypot(H.x - r.x, H.z - r.z), ahead = Math.abs(Q.angDiff(Math.atan2(r.fx - H.x, r.fz - H.z), H.yaw)) < 1.2;
        if (H.st === 'attack' && ahead && left < 2.3 && H.t > H.dur * 0.12) { r.gone = true; Q.burst(r.x, r.y, r.z, 10, [1.6, 1.1, 0.4], 5); sound.sfx('hit'); caught('Batted back!'); }
        else if (u >= 1) { r.gone = true; Q.burst(r.x, r.y, r.z, 8, [1.4, 1.0, 0.4], 3); const kept = H.hp, was = H.riposte || 0; H.riposte = 0; if (H.hp <= 2) H.hp += 1; const hit = Q.hurt(1, r.fx, r.fz, 3); if (!hit) H.hp = kept; if (H.riposte > 0) caught('Turned aside!'); else { H.riposte = was; if (hit) { aside = Math.max(0, aside - 1); toast('Right on the nose. It stings, and it is good for you.'); } else if (H.guard) toast('Blocked, but he wants it turned: raise the guard as it lands.'); } } }
      for (const r of roots) if (r.gone) r.o.destroy?.(); roots = roots.filter(r => !r.gone);
    }
  };
  G.draw = (opaque) => { const m = roots.length ? mk('root', root) : null; for (const r of roots) { r.o.set(Q.scaled(MAT.mul(trs(r.x, r.y, r.z, r.t * 7), trs(0, 0, 0, r.t * 13)), 1.5, 1.5, 1.5), null, 1); opaque.push({ mesh: m, obj: r.o, count: m.count }); } };
  const again = () => { if (G.st === 'back') U.say([[N, 'You are steaming! Good. That is the fire done.'], [N, 'Last, the stand. I throw ginger. You do not let it. Go and stand over there.']], duel); else U.say([[N, 'Out? Already? Drink. The second cup is worse.']], brew); };
  G.meet = () => (G.st === 'back' || G.st === 'cold' ? again() : meet());
  G.goal = () => {
    if (!thing) return null; const at = { x: thing.x, z: thing.z }, t = '\u25c6 ';
    if (G.st === 'dig') { if (G.dug >= 5) return { text: t + 'Take the five roots to Sami', ...at }; let b = null, bd = 1e9; for (const p of plants) if (!p.gone) { const d = Math.hypot(p.x - H.x, p.z - H.z); if (d < bd) { bd = d; b = p; } } return b && { text: `${t}Dig up ginger (${G.dug} of 5)`, x: b.x, z: b.z }; }
    if (G.st === 'burn') return { text: `${t}Steam ring ${laps + 1} of ${rings.length} \u00b7 heat ${Math.max(0, Math.ceil(heat))} s`, x: rings[laps].x, z: rings[laps].z };
    if (G.st === 'back') return { text: t + 'Go back to Sami', ...at }; if (G.st === 'cold') return { text: t + 'Go back to Sami for another cup', ...at }; if (G.st === 'stand') return { text: `${t}Turn the ginger aside (${aside} of 5)`, ...at }; return null;
  };
  G.marks = () => (thing ? [{ id: 'sami', kind: 'person', x: thing.x, z: thing.z, c: '#ff9d3c', always: true, name: 'Sami', label: 'Sami', note: G.wins ? `He grows ginger. Your best run through the rings: ${G.best} s.` : 'He grows ginger, and sets a challenge.' }] : []);
  G.journalHTML = () => (G.met ? `<h3>The Ginger Challenge</h3><p>${busy() ? G.goal()?.text.slice(2) + '.' : G.wins ? `You have ginger in your blood: the cold cannot touch you. Best run: ${G.best} seconds.` : 'Sami, the old man with the ginger curls, will set it for anyone who asks.'}</p>` : '');
  G.save = () => (G.at ? { x: +G.at.x.toFixed(1), z: +G.at.z.toFixed(1), m: G.met ? 1 : 0, w: G.wins, b: G.best } : undefined);
  G.load = (d) => { if (!d || !Number.isFinite(d.x) || !Number.isFinite(d.z)) return; G.met = !!d.m; G.wins = Math.max(0, d.w | 0); G.best = Math.max(0, d.b | 0); H.ginger = G.wins > 0; G.st = G.met ? 'idle' : 'new'; if (!thing) settle({ x: clamp(d.x, 2, 118), z: clamp(d.z, 2, 118) }); };
  G.debug = { begin, brew, duel, get rings() { return rings; }, get plants() { return plants; }, get aside() { return aside; }, get roots() { return roots; }, settle, get thing() { return thing; }, get man() { return man; } };
  return G;
}
