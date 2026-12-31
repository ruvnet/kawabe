// Wanderers and their errands. Now and then someone comes up the road into the valley: a traveller with a look, a past and
// something they want. What they want becomes a mission, put together from a fixed set of things the game knows how to
// stage: find, defeat, light, deliver, reach in time, and two small games (an archery range and a round of chimes).
// Every third traveller carries the next part of a longer tale (the main thread); the others bring side errands.
//
// Who the traveller is and what they ask for is written by Claude when the page may ask it (js/talk.js, write()), as a
// small JSON card that is checked field by field before any of it is used. When Claude cannot be had, or its card does
// not pass, a built-in generator writes the card instead. Either way the staging is the engine's own.
import { M as MAT, N, LAND } from './geo.js';
import * as P from './props.js';
import { buildPerson, FIG } from './people.js';
import { createPlayer } from './anim.js';
import { buildMessenger } from './toon.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (a) => a[(Math.random() * a.length) | 0];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));
// text from outside is cut to length, kept to one line of ordinary characters, and never treated as markup
const text = (v, max, fallback) => { const s = typeof v === 'string' ? v.replace(/[\u0000-\u001f<>{}\[\]\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : ''; return s.length >= 2 ? s : fallback; };
const int = (v, a, b, d) => (Number.isFinite(+v) ? clamp(Math.round(+v), a, b) : d);

const HUES = [[0.26, 0.35, 0.60], [0.80, 0.42, 0.27], [0.43, 0.57, 0.34], [0.85, 0.67, 0.30], [0.58, 0.36, 0.54], [0.47, 0.60, 0.68]];
const SKIN = [[0.93, 0.76, 0.62], [0.84, 0.64, 0.49], [0.97, 0.82, 0.70]], HAIR = [[0.13, 0.10, 0.09], [0.24, 0.15, 0.10], [0.09, 0.09, 0.12], [0.80, 0.80, 0.78]];
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const OUTFITS = {
  pilgrim: (c) => ({ robe: [0.90, 0.88, 0.80], trim: c, sash: c, hat: 'straw', staff: { rings: 1 }, satchel: [0.48, 0.34, 0.22], hairStyle: 'low' }),
  peddler: (c) => ({ robe: c, hat: 'cap', cap: mul(c, 0.6), vest: mul(c, 0.6), basket: true, hairStyle: 'top' }),
  monk: (c) => ({ robe: [0.82, 0.52, 0.20], long: true, sash: [0.45, 0.30, 0.18], trim: [0.45, 0.30, 0.18], hairStyle: 'bald', staff: { rings: 1 } }),
  hunter: (c) => ({ robe: mul(c, 0.8), hat: 'band', weapon: 'yumi', wraps: [0.30, 0.24, 0.20], hairStyle: 'spiky' }),
  minstrel: (c) => ({ robe: c, long: true, vest: [0.20, 0.20, 0.30], hairStyle: 'tail', scarf: [0.90, 0.80, 0.40] }),
  ronin: (c) => ({ robe: [0.30, 0.32, 0.38], long: true, weapon: 'katana', hairStyle: 'top', sash: c, trim: c }),
};
// Finneto, who lives here: the valley's messenger. He came up the road one spring and stayed; when his satchel has something in it, he asks.
const RUNNER = () => ({ robe: [0.105, 0.105, 0.125], trim: [0.17, 0.17, 0.20], sash: [0.16, 0.16, 0.19], under: [0.13, 0.13, 0.15], legs: [0.10, 0.10, 0.12], wraps: [0.10, 0.10, 0.12], cuff: [0.15, 0.15, 0.18], shoes: [0.08, 0.08, 0.09], sole: [0.20, 0.20, 0.22], badge: true, hair: [0.20, 0.14, 0.10], hairStyle: 'curly', satchel: [0.52, 0.34, 0.20] });
const look = (id) => OUTFITS[id] || (id === 'runner' ? RUNNER : null);
const ROUNDS = [
  { title: 'The short way round', steps: [{ type: 'reach', place: 'the far marker' }], intro: 'I say there is a quicker way to the far marker than the road. The carter says there is not. Run it for me while I count, and we shall know.', outro: 'Ha! I told him. I shall be telling him all year.' },
  { title: 'Letters on the wind', steps: [{ type: 'find', n: 5, what: 'lost letters' }], intro: 'The strap broke, the wind got up, and five letters went five ways. I have looked everywhere that is not where they are. Help me?', outro: 'All five, and only one of them muddy. Nobody need ever know.' },
  { title: 'One for the Keeper', steps: [{ type: 'deliver', item: 'a sealed letter', to: 'keeper' }], intro: 'This one is for the Keeper, sealed twice, and I am already late the other way. You are going past her lantern, are you not? Everyone is.', outro: 'She has it? Did she smile? She never smiles while I am looking.' },
  { title: 'Dark on the path', steps: [{ type: 'light', n: 3 }], intro: 'Three lanterns are out along my evening round. I know every stone of it, but my toes keep finding new ones. Would you light them?', outro: 'My toes thank you. All ten, for once.' },
  { title: 'Word for the village', steps: [{ type: 'deliver', item: 'a folded message', to: 'villager' }, { type: 'reach', place: 'the old marker' }], intro: 'A message for someone in the village, and then the bag has to reach the old marker before the carter leaves. Two of us could just do it.', outro: 'Both? In that time? If you ever tire of saving valleys, there is a satchel here for you.' },
];
const roundCard = (n) => { const t = ROUNDS[n % ROUNDS.length]; return { name: 'Finneto', outfit: 'runner', hue: 0, tone: 0, old: false, past: 'Came up the road one spring with a message, and never left.', want: 'The valley\u2019s messenger. He knows every shortcut, and often has something to carry.', ...t, steps: t.steps.map(q => ({ ...q })), written: 'here' }; };
// His forms, from the motion library (js/puppet.js): how long each lasts, and when its blows land and what they do (seconds). The first four are the ones he drills by himself and teaches.
const FORMS = {
  mf_jump: { len: 1.67, hits: [[0.97, 4]] }, mf_kick: { len: 2.07, hits: [[1.03, 4]] }, mf_leap: { len: 1.9, hits: [[0.74, 3]] }, mf_duck: { len: 1.83, hits: [[0.5, 2], [0.62, 2]] },
  mf_elbow: { len: 1.9, hits: [[0.4, 1], [0.97, 4]] }, mf_punch: { len: 1.9, hits: [[0.43, 2], [1.07, 3]] }, mf_form: { len: 4.37, hits: [[1.15, 3], [3.15, 3]] },
}, ORDER = Object.keys(FORMS);
const NAMES = ['Asagi', 'Benio', 'Chidori', 'Enju', 'Fuki', 'Ginji', 'Hotaru', 'Isuzu', 'Jakko', 'Kaede', 'Michio', 'Nagi', 'Otoha', 'Ruri', 'Sazen', 'Tsubame', 'Ukyo', 'Wakaba', 'Yomogi', 'Zenta'];
const FOES = { wisp: 'wisps', hopper: 'hoppers', still: 'still ones' };
export const STEPS = ['find', 'defeat', 'light', 'deliver', 'reach', 'range', 'chimes'];

// ---------------------------------------------------------------- the card: checked, or written here
// Turns whatever came back into a card the game can stage. Returns null if it is not usable at all.
export function checkCard(raw, kind) {
  if (!raw || typeof raw !== 'object') return null;
  const w = raw.wanderer || {}, m = raw.mission || {}, outfit = Object.keys(OUTFITS).includes(w.outfit) ? w.outfit : null;
  const steps = (Array.isArray(m.steps) ? m.steps : []).slice(0, kind === 'main' ? 3 : 2).map((s) => {
    if (!s || !STEPS.includes(s.type)) return null;
    if (s.type === 'find') return { type: 'find', n: int(s.n, 3, 6, 4), what: text(s.what, 28, 'lost charms') };
    if (s.type === 'defeat') return { type: 'defeat', foe: FOES[s.foe] ? s.foe : 'wisp', n: int(s.n, 2, 5, 3), name: text(s.name, 28, '') };
    if (s.type === 'light') return { type: 'light', n: int(s.n, 3, 5, 3) };
    if (s.type === 'deliver') return { type: 'deliver', item: text(s.item, 28, 'a wrapped parcel'), to: s.to === 'villager' ? 'villager' : 'keeper' };
    if (s.type === 'reach') return { type: 'reach', place: text(s.place, 28, 'the far marker') };
    if (s.type === 'range') return { type: 'range', n: int(s.n, 4, 7, 5) };
    return { type: 'chimes', rounds: int(s.rounds, 3, 5, 3) };
  }).filter(Boolean);
  if (!outfit || !steps.length) return null;
  const name = text(w.name, 12, '').replace(/[^\p{L}\- ]/gu, ''); if (name.length < 2) return null;
  return { name, outfit, hue: int(w.hue, 0, 5, 0), tone: int(w.tone, 0, 2, 0), old: !!w.old, past: text(w.past, 170, 'Has walked a long way to be here.'), want: text(w.want, 170, 'Needs a hand with something.'),
    title: text(m.title, 40, 'An errand'), intro: text(m.intro, 240, 'Would you help me with something?'), outro: text(m.outro, 200, 'Thank you. I will not forget it.'), steps, written: 'claude' };
}
const TALES = [
  { title: 'The scattered charms', want: 'Lost a string of travel charms on the way in.', steps: [{ type: 'find', n: 4, what: 'travel charms' }], intro: 'My string of charms broke somewhere back along the path. Four of them. I would not ask, but they were my mother\u2019s.', outro: 'All four. You have a sharp eye and a kind one.' },
  { title: 'Lights for the road', want: 'Cannot bear to see wayside lanterns standing dark.', steps: [{ type: 'light', n: 3 }], intro: 'I set lanterns along the path as I came, and my flint is spent. Would you light them? A road without lights is only a place to get lost.', outro: 'There. Now the next traveller has something to walk towards.' },
  { title: 'What follows me', want: 'Has been followed since the pass.', steps: [{ type: 'defeat', foe: 'wisp', n: 3, name: 'the pale followers' }], intro: 'Something has drifted after me since the pass. Three of them, pale, never close. They have stopped now, not far off. I think they are waiting for dark.', outro: 'Gone? Then I shall sleep tonight, for the first time in a week.' },
  { title: 'A parcel for the shrine', want: 'Promised to carry an offering to the valley\u2019s keeper.', steps: [{ type: 'deliver', item: 'a wrapped offering', to: 'keeper' }], intro: 'I swore to bring this offering to the keeper of your shrine, and my legs will not take me another step. Would you carry it the last of the way?', outro: 'She has it? Then my promise is kept, and by better feet than mine.' },
  { title: 'Before the ink dries', want: 'Left a marker on the far ground and needs word of it quickly.', steps: [{ type: 'reach', place: 'the far marker' }], intro: 'I left a marker on the far ground and must know it still stands. Run there for me, as fast as you can go. I will count.', outro: 'It stands. And you run like weather.' },
  { title: 'The hunter\u2019s wager', want: 'Likes a wager, and has a bow to lend.', steps: [{ type: 'range', n: 5 }], intro: 'Do you shoot? I will lend you my bow. Five straw marks before I finish counting, and the purse is yours.', outro: 'Five from five. Keep the purse; I shall keep my pride, what is left of it.' },
  { title: 'An old tune', want: 'Is trying to remember a tune from childhood.', steps: [{ type: 'chimes', rounds: 3 }], intro: 'There was a tune my grandmother struck on four stones. I have set them up, but I only half remember it. Listen with me, and strike it back?', outro: 'That was it. That was the whole of it. Thank you.' },
  { title: 'The hush in the reeds', want: 'Saw something hunched in the reeds and will not pass it alone.', steps: [{ type: 'defeat', foe: 'hopper', n: 3, name: 'the reed-hoppers' }, { type: 'find', n: 3, what: 'dropped coins' }], intro: 'Things in the reeds jumped at me and I ran, and my purse split as I went. Drive them off, and gather what I dropped?', outro: 'Every coin. I had given them up for lost, and myself nearly.' },
];
function builtin(kind, n) {
  const t = TALES[(n * 5 + (kind === 'main' ? 7 : 0)) % TALES.length], outfit = pick(Object.keys(OUTFITS));
  const steps = t.steps.map(s => ({ ...s })); if (kind === 'main' && steps.length < 2) steps.push(pick([{ type: 'reach', place: 'the far marker' }, { type: 'light', n: 3 }, { type: 'find', n: 3, what: 'way-stones' }]));
  return { name: NAMES[(n * 7 + 3) % NAMES.length], outfit, hue: (Math.random() * 6) | 0, tone: (Math.random() * 3) | 0, old: Math.random() < 0.25, past: 'Came up the road from the lowlands, a long walk.', want: t.want, title: t.title, intro: t.intro, outro: t.outro, steps, written: 'here' };
}

export function createMissions(Q) {
  const { X, H, U, sound } = Q, { S, R, toast } = X;
  const M = { wanderers: [], active: null, count: 0, done: 0, thread: null, nextT: 45, log: [] };
  const mesh = {}, mk = (k, f) => mesh[k] || (mesh[k] = R.mesh(f()));
  const trs = (x, y, z, yaw) => MAT.trs(x, y, z, yaw), ground = (x, z) => X.groundY(x, z);
  // a place to stand that the wayfarer can walk to from where they are now
  const spotNear = (cx, cz, r0, r1, from = H) => {
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * 6.2832, r = r0 + Math.random() * (r1 - r0), x = clamp(cx + Math.cos(a) * r, 6, N - 6), z = clamp(cz + Math.sin(a) * r, 6, N - 6);
      if (!X.walkable(Math.floor(x), Math.floor(z)) || X.solid(Math.floor(x), Math.floor(z))) continue;
      const p = X.findPath(from.x, from.z, x, z); if (p && p.len < 220) return { x, z, len: p.len };
    }
    return null;
  };
  const far = (r0, r1) => spotNear(H.x, H.z, r0, r1) || spotNear(H.x, H.z, 8, r0) || { x: H.x + 4, z: H.z + 4, len: 6 };

  // ---------------------------------------------------------------- travellers
  const mood = { now: null };
  function figure(card) {
    const c = HUES[card.hue % 6], o = look(card.outfit)(c);
    const plain = buildPerson({ skin: SKIN[card.tone % 3], hair: card.old ? HAIR[3] : HAIR[card.tone % 3], brows: card.old ? HAIR[3] : undefined, legs: mul(o.robe, 0.5), iris: [0.16, 0.14, 0.12], blush: 0.35, ...o }), m = R.mesh(plain); if (card.outfit === 'runner' || card.home) return X.cast.toon(m, buildMessenger, () => mood.now, { idle: 'stand' });          // (the messenger is a cartoon, js/toon.js)
    const n = (card.tone || 0) + (card.hue || 0), as = card.old ? ['elder', 'monk'][n % 2] : /monk|pilgrim|priest/i.test(card.outfit) ? 'monk' : /samurai|ronin|guard|soldier|retainer|sword/i.test(card.outfit) ? 'isamu' : /danc|geisha|sing|music|perform/i.test(card.outfit) ? 'koharu' : /shrine|miko|maiden/i.test(card.outfit) ? 'suzu' : /merch|trader|pedlar|peddler/i.test(card.outfit) ? ['chiyo', 'gen'][n % 2] : /smith|porter|carpenter/i.test(card.outfit) ? 'gen' : ['suzu', 'gen', 'chiyo', 'isamu', 'monk'][n % 5]; return X.cast.dress(m, as, { hold: o.staff || o.cane ? { staff: o.staff, cane: o.cane } : null, dye: X.cast.tint(as, card.hue || 0) });
  }
  function place(w) {
    if (w.home) X.keepClear(w.x, w.z, 2.5);
    w.mesh = figure(w.card); w.anim = createPlayer(); w.greet = 0;
    w.thing = Q.add({ x: w.x, z: w.z, r: 0.42, yaw: w.yaw || 0, who: w, use: { label: 'Talk', icon: 'talk', r: 1.7, act: () => talk(w) },
      draw: (t, opaque, blended) => {
        if (w.home && blended && !Q.filming) { const g = Q.mesh.diamond; w.gem = w.gem || R.object(); w.gem.set(Q.scaled(trs(t.x, t.y + 2.75 + Math.sin(Q.t * 2.5) * 0.12, t.z, Q.t * 1.5), 0.62, 0.62, 0.62), [0.35, 1.7, 1.5, 0.85], 0.95); blended.push({ mesh: g, obj: w.gem, count: g.count }); }      // a green light over his head, so he can be picked out from afar
        const dx = H.x - t.x, dz = H.z - t.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz); const form = w.home && !w.leaving ? drill(w, t, d) : null; if (d < 9 && !w.mv) t.yaw += Q.angDiff(want, t.yaw) * 0.06;
        if (d < 5 && !w.greet) w.greet = 1.6; w.greet = Math.max(0, w.greet - (Q.dt || 0));
        if (w.card.outfit === 'runner') mood.now = U.dlg && Q.near === t ? (U.dlg.typing === false ? 'grin' : 'talk') : w.greet > 0.1 ? 'grin' : null;
        const act = w.leaving ? 'bow' : U.dlg && Q.near === t ? 'talk' : w.mv ? form : w.greet > 0.1 ? 'wave' : form, j = w.anim.pose(Q.dt || 0, { amp: 0, phase: 0, act, look: w.mv ? 0 : d < 8 ? Q.angDiff(want, t.yaw) : null, u: w.mv ? w.mv.t / FORMS[w.mv.id].len : undefined, stoop: w.card.old ? 0.16 : 0 });
        t.obj.set(Q.scaled(trs(t.x, t.y, t.z, t.yaw), FIG, FIG, FIG), null, 0, 4, 0, 0, j); opaque.push({ mesh: w.mesh, obj: t.obj, count: w.mesh.count });
      } });
  }
  // Finneto at his forms: he drills by himself while nobody is talking to him, shows them when asked, and turns them on any spirit that comes too close.
  function drill(w, t, d) {
    const dt = Q.dt || 0, busy = U.dlg && Q.near === t; w.cool = Math.max(0, (w.cool ?? 3) - dt); w.breath = Math.max(0, (w.breath || 0) - dt);
    const near = (r) => Q.E.filter(e => !e.dead && !e.boss && Math.hypot(e.x - t.x, e.z - t.z) < r);
    if (!w.mv && !busy) {
      const foe = near(3.4).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0]; let id = null;
      if (foe && !(w.breath > 0)) { t.yaw = Math.atan2(foe.x - t.x, foe.z - t.z); id = pick(['mf_kick', 'mf_leap', 'mf_elbow', 'mf_punch', 'mf_duck', 'mf_jump']); }
      else if (w.show?.length && w.cool <= 0) id = w.show.shift();
      else if (w.cool <= 0 && d > 4 && d < 24) { w.k = ((w.k ?? -1) + 1) % ORDER.length; id = ORDER[w.k]; }
      if (id) w.mv = { id, t: 0, hit: 0, sp: foe ? 1.5 : 1 };
    }
    if (w.mv) {
      const f = FORMS[w.mv.id]; w.mv.t += dt * (w.mv.sp || 1); const h = f.hits[w.mv.hit];
      if (h && w.mv.t >= h[0]) { w.mv.hit++; if (d < 14) sound.sfx('swing', 1); for (const e of near(3.3)) Q.hurtEnemy(e, h[1], 7, true, null, t); if (w.mv.id === 'mf_jump') Q.burst(t.x, t.y + 0.1, t.z, 6, [0.8, 0.75, 0.6], 2); }
      if (w.mv.t >= f.len) { w.breath = 0.25; w.mv = null; w.cool = w.show?.length ? 0.25 : 2.6 + Math.random() * 2; }
    }
    return w.mv ? w.mv.id : (d > 4 && d < 24) || near(6).length || w.show?.length ? 'mf_guard' : null;
  }
  function arrive(saved) {
    const kind = M.count % 3 === 0 ? 'main' : 'side', n = M.count++, at = saved || spotNear(X.road.x, X.road.z - 16, 4, 16, { x: X.road.x, z: X.road.z - 6 }) || far(10, 24);
    const w = { id: 'w' + n, kind, card: builtin(kind, n), x: at.x, z: at.z, yaw: Math.random() * 6.28, st: 'new' };
    M.wanderers.push(w); place(w); compose(w, n);
    if (!saved) { toast(`Someone has come up the road${kind === 'main' ? ', and looks as if they have a tale to tell' : ''}.`); sound.sfx('ui'); }
    return w;
  }
  const guests = () => M.wanderers.filter(w => !w.home), runner = () => M.wanderers.find(w => w.home);
  const stand = () => { const k = Q.story.keeperAt || X.road; for (let i = 0; i < 14; i++) { const p = spotNear(k.x, k.z, i < 10 ? 5.5 : 3, 8 + i, { x: X.road.x, z: X.road.z - 6 }); if (p && Math.hypot(p.x - k.x, p.z - k.z) > (i < 10 ? 5.4 : 2.8) && !Q.things.some(t => !t.gone && Math.hypot(t.x - p.x, t.z - p.z) < 2.6)) return p; } return null; };
  function settle() {
    const at = stand(); if (!at) { M.tryT = 4; return null; }
    const w = { id: 'haneto', kind: 'side', home: true, n: 0, met: false, restT: 0, card: roundCard(0), x: at.x, z: at.z, yaw: 0, st: 'new' };
    M.wanderers.push(w); place(w); toast('Someone is stretching his legs near the Keeper: a messenger, by the satchel.'); return w;
  }
  function chat(w) {                                                    // in his own words where the page may ask Claude; a written line otherwise
    const said = ['Up past the shrine, left at the leaning pine, and never trust a dry-looking ditch. That is the whole of my trade.', 'People say the road is the way. The road is only the way that everyone knows.', 'I race the heron some mornings. He does not know that we are racing, which is how I win.'];
    const rum = () => Q.sites?.rumour?.() || null, written = () => { const q = rum(); U.say([[w.card.name, said[(Q.t | 0) % said.length]], ...(q ? [[w.card.name, `Oh, and on my round I passed ${q}. I have marked it for you.`]] : [])]); };
    if (Q.talk?.can?.()) Q.talk.person({ id: 'haneto', name: w.card.name, what: 'the messenger of Kawabe, a cheerful young man all in black, with a mop of dark curls and a satchel, who drills his fighting forms by the road', lore: Q.sites?.lore?.() || '', hints: ['What is the news?', 'What is the best shortcut?', 'How did you come here?'], rumour: rum,
      facts: 'True things about Finneto, which must not be contradicted: he carries letters and word up and down the valley and prides himself on knowing every shortcut; quick, good-humoured, a little boastful, and kind; he came up the road one spring with a message and never left; he taught himself to fight on the shortcuts, where spirits wait: a leap from a crouch, a high kick that turns into a second one behind him, a flying strike, and a duck that comes up swinging; he drills them by the road and will show them to anyone who asks; he races the heron in the mornings and has a standing quarrel with the carter about which way is shorter. He treats the wayfarer as a good friend and never as more: anything romantic he laughs off and goes back to talk of the road.' }, written); else written();
  }
  // ask Claude for this traveller's card; it replaces the built-in one only if it arrives, passes the check, and they have not yet spoken
  async function compose(w, n) {
    if (!Q.talk?.write) return;
    const shape = '{"wanderer":{"name":"","outfit":"","hue":0,"tone":0,"old":false,"past":"","want":""},"mission":{"title":"","intro":"","outro":"","steps":[]}}';
    const prompt = [`You are writing one small piece of a gentle adventure game set in a Japanese river valley called ${LAND ? LAND.name : 'Kawabe'}: a traveller who has just come up the road, and the errand they ask of the player (the wayfarer).`,
      'Reply with JSON only: no prose before or after, no code fence. Exactly this shape: ' + shape,
      `wanderer.name: one original Japanese-style given name, at most 10 letters, not one of: ${[...NAMES.slice(0, 6), ...M.wanderers.map(o => o.card.name)].join(', ')}. No real people, and no people, places or creatures from existing stories, films or games.`,
      `wanderer.outfit: one of ${Object.keys(OUTFITS).join(', ')}. hue: 0 to 5 (the colour of their cloth). tone: 0 to 2. old: true or false.`,
      'wanderer.past: one sentence, at most 24 words, about where they come from. wanderer.want: one sentence, at most 24 words, about what they need here.',
      'mission.title: at most 5 words. mission.intro: what the traveller says to ask for help, in their own voice, 2 or 3 short sentences, at most 40 words. mission.outro: what they say in thanks when it is done, at most 28 words.',
      `mission.steps: ${w.kind === 'main' ? 'two or three' : 'one or two'} items, done in order, each one of these and nothing else: {"type":"find","n":3-6,"what":"plural thing, at most 3 words"} | {"type":"defeat","foe":"wisp" or "hopper" or "still","n":2-5,"name":"what people call them, at most 3 words"} | {"type":"light","n":3-5} (lighting wayside lanterns) | {"type":"deliver","item":"a thing to carry, at most 4 words","to":"keeper" or "villager"} | {"type":"reach","place":"where to run to, at most 4 words"} (a timed run) | {"type":"range","n":4-7} (hitting straw targets with a borrowed bow) | {"type":"chimes","rounds":3-5} (striking four chime stones back in the order heard).`,
      'The intro must make sense of the steps you chose, in order. Keep everything gentle: no gore, no cruelty, nothing frightening for a child. Plain words, no modern slang.',
      w.kind === 'main' ? `This traveller carries part ${(M.thread?.part || 0) + 1} of a longer tale. ${M.thread ? 'So far: ' + M.thread.so : 'Begin one: something old in the valley that the travellers keep finding traces of.'} Let the errand move that tale on a little.` : 'This is a small errand of the traveller\u2019s own, unconnected to anything larger.',
      w.home ? 'One change to all of the above: the one who asks is no newcomer. He is Finneto, the valley\u2019s own messenger: quick, good-humoured, a little boastful, proud of his shortcuts. Write mission.title, intro, outro and steps as his, about letters, parcels, word to be carried or paths to be run; the wanderer fields will not be used, but fill them in.' : '',
      `In the valley now: ${X.weather.say()}${Q.story.done ? '' : ', and the valley is still under a hush'}; ${S.villagers.length} villagers.`].filter(Boolean).join('\n');
    const out = await Q.talk.write(prompt, 45000); if (!out || w.st !== 'new' || !M.wanderers.includes(w) || (w.home && w.n !== n)) return;
    let raw = null; try { const a = out.indexOf('{'), b = out.lastIndexOf('}'); raw = JSON.parse(out.slice(a, b + 1)); } catch { raw = null; }
    const card = checkCard(raw, w.kind); if (!card) return;
    if (w.home) { w.card = { ...w.card, title: card.title, intro: card.intro, outro: card.outro, steps: card.steps, written: 'claude' }; return; }
    w.card = card; w.mesh = figure(card);
  }
  function leave(w) { w.leaving = true; setTimeout(() => { if (w.thing) w.thing.gone = true; M.wanderers = M.wanderers.filter(o => o !== w); M.nextT = 50 + Math.random() * 50; }, 5200); }

  // ---------------------------------------------------------------- talking to one
  function talk(w) {
    const c = w.card, m = M.active && M.active.wid === w.id ? M.active : null, name = c.name;
    const resting = w.home && !m && Q.t < w.restT;
    if (w.st === 'new' && !resting) w.st = 'met';
    if (m && m.st === 'back') {                                         // done: thanks and the reward
      const r = m.reward; H.mon += r.mon; if (r.item) Q.pack.add(r.item, r.n || 1, true); if (r.weapon && !Q.pack.count(r.weapon)) { Q.pack.bag[r.weapon] = 1; Q.pack.news.add(r.weapon); }
      M.done++; M.log.unshift({ title: m.title, kind: m.kind, by: name }); M.log.length = Math.min(M.log.length, 12);
      if (m.kind === 'main') M.thread = { part: (M.thread?.part || 0) + 1, so: `${M.thread ? M.thread.so + ' ' : ''}Part ${(M.thread?.part || 0) + 1}, "${m.title}": ${name} asked the wayfarer for help (${c.want})`.slice(-420) };
      M.active = null; w.st = 'paid'; sound.sfx('coin'); X.persist();
      U.say([[name, c.outro], ['', `${r.mon} mon${r.item ? `, and ${Q.pack.ITEMS[r.item].name.toLowerCase()}${(r.n || 1) > 1 ? ' \u00d7 ' + r.n : ''}` : ''}${r.weapon ? `, and a ${Q.pack.ITEMS[r.weapon].name.toLowerCase()} of your own` : ''}.`]], () => { if (w.home) { w.n++; w.card = roundCard(w.n); w.st = 'new'; w.restT = Q.t + 75; compose(w, w.n); X.persist(); } else leave(w); }); return;
    }
    if (m) {                                                            // under way
      U.say([[name, stepLine(m, true)]], null, [{ label: 'I am on it', pri: true }, { label: 'I must give it up', act: () => { clear(m); M.active = null; w.st = 'met'; toast('You set the errand down.'); X.persist(); } }]); return;
    }
    if (w.st === 'paid') { U.say([[name, 'I will be on my way once I have my breath. Walk well.']]); return; }
    const talkTo = w.home ? [{ label: 'Talk', act: () => chat(w) }, { label: 'Show me your moves', act: () => { w.show = [...ORDER]; w.cool = 0.3; toast('Finneto rolls his shoulders. \u201cStand back a little.\u201d'); } }] : [];
    if (resting) { U.say([[name, 'Nothing in the satchel this minute. It never lasts. Look in again in a little while.']], null, [...talkTo, { label: 'Farewell' }]); return; }
    const lines = [[name, c.intro]]; if (w.home && !w.met) { w.met = true; lines.unshift([name, 'You walk like someone who takes the road. I am Finneto. I carry word up and down this valley, and I know every way through it that is not the road. The kicking? That is for whatever waits on the shortcuts.']); X.persist(); } if (w.kind === 'main') lines.unshift(['', `${name} has the look of someone carrying more than a pack.`]);
    U.say(lines, null, M.active ? [...talkTo, { label: 'I have another errand first' }] : [{ label: 'I will do it', pri: true, act: () => accept(w) }, ...talkTo, { label: 'Not now' }]);
  }
  function accept(w) {
    const c = w.card, main = w.kind === 'main', owned = Q.pack.ARMS.filter(id => Q.pack.count(id)), spare = Q.pack.ARMS.filter(id => !Q.pack.count(id));
    const reward = { mon: (main ? 30 : 14) + c.steps.length * 8 + ((Math.random() * 8) | 0) };
    if (main && spare.length && (M.thread?.part || 0) % 2 === 1) reward.weapon = pick(spare); else if (Math.random() < 0.6) { reward.item = pick(['rice', 'tea', 'ward']); reward.n = reward.item === 'rice' ? 2 : 1; }
    const m = M.active = { id: 'm' + w.id, wid: w.id, kind: w.kind, title: c.title, steps: c.steps.map(s => ({ ...s })), i: 0, st: 'on', reward, lent: owned.length ? undefined : undefined };
    w.st = 'asked'; begin(m); sound.sfx('item'); toast(`${main ? 'The tale goes on' : 'An errand'}: ${c.title}.`); X.persist();
  }

  // ---------------------------------------------------------------- staging each kind of step
  const objs = [];                                                     // what the current step has put in the world
  const put = (t) => { const o = Q.add(t); objs.push(o); return o; };
  function clear(m) {
    for (const o of objs.splice(0)) o.gone = true; for (const e of Q.E) if (e.errand) e.dead = true;
    if (m && m.lent != null) { H.weapon = m.lent; m.lent = null; }
  }
  const giver = (m) => M.wanderers.find(w => w.id === m.wid);
  function begin(m, saved) {
    clear(m); const s = m.steps[m.i], g = giver(m) || H; s.t = 0;
    if (s.type === 'find') {
      if (!saved || !s.at) { const c = far(22, 44); s.at = []; for (let k = 0; k < s.n; k++) { const p = spotNear(c.x, c.z, 2, 13) || c; s.at.push([+p.x.toFixed(1), +p.z.toFixed(1), 0]); } }
      const ms = mk('find', P.buildBlossom);
      s.at.forEach((a, k) => { if (a[2]) return; put({ x: a[0], z: a[1], k, mesh: ms, r: 0.3, noShadow: true, draw: (t) => { t.obj.set(Q.scaled(trs(t.x, ground(t.x, t.z) + 0.7 + Math.sin(Q.t * 2.4 + k) * 0.12, t.z, Q.t * 1.6 + k), 1.5, 1.5, 1.5), [1.5, 1.2, 0.6, 0.5]); } }); });
    } else if (s.type === 'defeat') {
      if (!saved || !s.at) { const c = far(24, 46); s.at = [+c.x.toFixed(1), +c.z.toFixed(1)]; s.left = s.n; s.out = false; }
      s.out = false;
    } else if (s.type === 'light') {
      if (!saved || !s.at) { const c = far(20, 40); s.at = []; for (let k = 0; k < s.n; k++) { const p = spotNear(c.x, c.z, 3, 12) || c; s.at.push([+p.x.toFixed(1), +p.z.toFixed(1), 0]); } }
      const toro = mk('toro', P.buildToro), flame = mk('flame', P.buildFlame);
      s.at.forEach((a, k) => { const t = put({ x: a[0], z: a[1], k, mesh: toro, r: 0.45, fobj: R.object(), use: { label: 'Light', icon: 'lamp', r: 1.9, when: () => !a[2], act: () => { a[2] = 1; sound.sfx('light'); Q.burst(t.x, t.y + 1.2, t.z, 8, [1.8, 1.0, 0.35], 3); X.persist(); } },
        draw: (o, opaque, blended) => { if (!a[2]) return; o.fobj.set(Q.scaled(trs(o.x, o.y + 1.02, o.z, Q.t * 3), 0.7, 0.7 + Math.sin(Q.t * 9 + k) * 0.08, 0.7), [1.6, 1.0, 0.4, 1], 0.95); blended.push({ mesh: flame, obj: o.fobj, count: flame.count }); } }); });
    } else if (s.type === 'deliver') {
      if (s.to === 'villager' && !(s.vid && S.villagers.some(v => v.id === s.vid))) { const vs = S.villagers.filter(v => S.year - v.born >= 14); s.vid = vs.length ? pick(vs).id : null; if (!s.vid) s.to = 'keeper'; }
    } else if (s.type === 'reach') {
      if (!saved || !s.at) { const c = far(46, 80); s.at = [+c.x.toFixed(1), +c.z.toFixed(1)]; s.secs = Math.round(c.len / 4.4 + 9); }
      s.left = s.secs; const ms = mk('pillar', P.buildPillar);
      put({ x: s.at[0], z: s.at[1], mesh: null, r: 0, draw: (t, o, blended) => { t.obj.set(Q.scaled(trs(t.x, ground(t.x, t.z), t.z, 0), 0.5, 14, 0.5), [1.6, 1.3, 0.6, 1], 0.4 + 0.15 * Math.sin(Q.t * 4)); blended.push({ mesh: ms, obj: t.obj, count: ms.count }); } });
    } else if (s.type === 'range') {
      s.secs = 22 + s.n * 6; s.left = s.secs; s.hit = 0; if (H.weapon !== 'yumi') { m.lent = H.weapon || 'staff'; H.weapon = 'yumi'; }
      const ms = mk('target', P.buildTarget), base = Math.atan2(H.x - g.x, H.z - g.z) + Math.PI;
      for (let k = 0; k < s.n; k++) { const a = base + (k - (s.n - 1) / 2) * 0.42, d = 9 + (k % 3) * 2.2, x = g.x + Math.sin(a) * d, z = g.z + Math.cos(a) * d;
        put({ x, z, k, mesh: ms, r: 0.2, hr: 0.6, yaw: a + Math.PI, s: 1, hit: (t) => { if (t.down) return false; t.down = true; t.hide = true; s.hit++; sound.sfx('hit'); Q.burst(t.x, t.y + 1.2, t.z, 8, [1.4, 1.2, 0.6], 3); } }); }
    } else if (s.type === 'chimes') {
      s.round = 0; s.seq = null; s.inp = -1; s.play = 0; s.playT = 1.2;
      const base = Math.atan2(H.x - g.x, H.z - g.z);
      for (let k = 0; k < 4; k++) { const a = base + (k - 1.5) * 0.5, x = g.x + Math.sin(a) * 3.4, z = g.z + Math.cos(a) * 3.4, ms = mk('chime' + k, () => P.buildChime(k));
        put({ x, z, k, mesh: ms, r: 0.5, hr: 0.6, glow: 0, yaw: a + Math.PI, hit: (t) => { t.glow = 1; sound.sfx('chime', k); strike(m, s, k); }, draw: (t) => { t.glow = Math.max(0, t.glow - 0.03); const gl = 1 + t.glow * 1.6; t.obj.set(trs(t.x, t.y, t.z, t.yaw), [gl, gl, gl * 0.9, 0.3 + t.glow * 0.5]); } }); }
    }
  }
  function strike(m, s, k) {
    if (s.inp < 0 || !s.seq) return;
    if (s.seq[s.inp] === k) { s.inp++; if (s.inp >= s.seq.length) { s.round++; sound.sfx('heal'); if (s.round >= s.rounds) advance(m); else { s.seq = null; s.playT = 1.0; } } }
    else { toast('Not that one. Listen again.'); s.inp = -1; s.play = 0; s.playT = 1.0; }
  }
  function advance(m) {
    const s = m.steps[m.i]; clear(m); sound.sfx('heal'); Q.burst(H.x, H.y + 1.2, H.z, 10, [1.5, 1.3, 0.7], 3);
    if (++m.i >= m.steps.length) { m.st = 'back'; toast(`Done. ${giver(m)?.card.name || 'The traveller'} will want to hear of it.`); } else { toast('That is done. There is more to it.'); begin(m); }
    X.persist();
  }
  function fail(m, why) { const s = m.steps[m.i]; toast(why); sound.sfx('hurt'); s.at = s.type === 'reach' ? s.at : s.at; begin(m, true); if (s.type === 'reach') s.wait = true; }

  // each frame of play
  M.step = (dt) => {
    if (S.mode !== 'adv') return;
    // someone new comes up the road now and then, though not before the wayfarer has met the Keeper
    if (!LAND && !runner() && (M.tryT = (M.tryT ?? 2) - dt) <= 0 && !U.dlg) settle();
    if (guests().length < 2 && !/Speak with the Keeper/.test(Q.story.goal()?.text || '') && (M.nextT -= dt) <= 0) { M.nextT = 70 + Math.random() * 60; if (!Q.E.some(e => !e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 14)) arrive(); }
    const m = M.active; if (!m || m.st !== 'on') return; const s = m.steps[m.i];
    if (s.type === 'find') { for (const o of objs) if (!o.gone && Math.hypot(o.x - H.x, o.z - H.z) < 1.25) { o.gone = true; s.at[o.k][2] = 1; sound.sfx('coin'); Q.burst(o.x, H.y + 0.9, o.z, 6, [1.6, 1.3, 0.6], 2.5); } if (s.at.every(a => a[2])) advance(m); }
    else if (s.type === 'defeat') {
      if (!s.out && Math.hypot(s.at[0] - H.x, s.at[1] - H.z) < 17) { s.out = true; for (let k = 0; k < s.left; k++) { const a = k / s.left * 6.28, x = s.at[0] + Math.cos(a) * 2.2, z = s.at[1] + Math.sin(a) * 2.2, w = X.nearestWalkable(x, z); Q.spawn(s.foe, w ? w.i + 0.5 : x, w ? w.j + 0.5 : z, { errand: m.id }); } }
      if (s.out) { s.left = Q.E.filter(e => e.errand === m.id && !e.dead).length; if (!s.left) advance(m); }
    }
    else if (s.type === 'light') { if (s.at.every(a => a[2])) advance(m); }
    else if (s.type === 'deliver') { const t = target(s); if (t && Math.hypot(t.x - H.x, t.z - H.z) < 2.3 && !U.dlg) { toast(`You hand over ${s.item}.`); advance(m); } }
    else if (s.type === 'reach') {
      if (s.wait) { const g = giver(m); if (g && Math.hypot(g.x - H.x, g.z - H.z) < 3.5) { s.wait = false; s.left = s.secs; toast('Go!'); } return; }
      s.left -= dt; if (Math.hypot(s.at[0] - H.x, s.at[1] - H.z) < 2.6) advance(m); else if (s.left <= 0) fail(m, 'Too slow. Go back and set off again.');
    }
    else if (s.type === 'range') { s.left -= dt; if (s.hit >= s.n) advance(m); else if (s.left <= 0) fail(m, `Time. ${s.hit} of ${s.n}. Try again when you are ready.`); }
    else if (s.type === 'chimes') {
      if (!s.seq) { s.seq = Array.from({ length: 3 + s.round }, () => (Math.random() * 4) | 0); s.inp = -1; s.play = 0; }
      if (s.inp < 0 && (s.playT -= dt) <= 0) { if (s.play < s.seq.length) { const k = s.seq[s.play++], o = objs.find(t => t.k === k); if (o) o.glow = 1; sound.sfx('chime', k); s.playT = 0.62; } else s.inp = 0; }
    }
  };
  const target = (s) => (s.to === 'villager' ? S.villagers.find(v => v.id === s.vid) || Q.story.keeperAt : Q.story.keeperAt);
  // one line on where things stand, for the guide and for the giver
  function stepLine(m, said) {
    const s = m.steps[m.i]; if (m.st === 'back') return said ? 'It is done?' : `Return to ${giver(m)?.card.name || 'the traveller'}`;
    const left = s.at && Array.isArray(s.at[0]) ? s.at.filter(a => !a[2]).length : 0, secs = s.left > 0 ? ` \u00b7 ${Math.ceil(s.left)} s` : '';
    if (s.type === 'find') return said ? `There should be ${left} of the ${s.what} still out there.` : `Find the ${s.what} (${s.n - left} of ${s.n})`;
    if (s.type === 'defeat') return said ? `They are still out there${s.name ? ', ' + s.name : ''}.` : `Drive off ${s.name || 'the ' + FOES[s.foe]}${s.out ? ` (${s.left} left)` : ''}`;
    if (s.type === 'light') return said ? `${left} of the lanterns are still dark.` : `Light the wayside lanterns (${s.n - left} of ${s.n})`;
    if (s.type === 'deliver') return said ? `You still carry ${s.item}.` : `Carry ${s.item} to ${s.to === 'villager' ? S.villagers.find(v => v.id === s.vid)?.name || 'the Keeper' : 'the Keeper'}`;
    if (s.type === 'reach') return said ? 'Come back to me and I will start the count again.' : s.wait ? `Go back to ${giver(m)?.card.name} to set off again` : `Run to ${s.place}${secs}`;
    if (s.type === 'range') return said ? 'The marks are waiting.' : `Hit the straw marks (${s.hit} of ${s.n})${secs}`;
    return said ? 'Listen to the stones, then strike them in the same order.' : s.inp < 0 ? `Listen to the stones (round ${s.round + 1} of ${s.rounds})` : `Strike them in the same order (${s.inp} of ${s.seq.length})`;
  }
  M.goal = () => {
    const m = M.active; if (!m) { const w = runner(); return w && !w.met && S.mode === 'adv' && !Q.story.bossBar() && Q.story.stage() < 5 && !/Speak with the Keeper/.test(Q.story.goal()?.text || '') ? { text: '\u25c6 Meet Finneto, the messenger in black', x: w.x, z: w.z } : null; }
    const s = m.steps[m.i], g = giver(m), txt = '\u25c6 ' + stepLine(m);
    if (m.st === 'back' || s.wait || s.type === 'range' || s.type === 'chimes') return { text: txt, x: g?.x, z: g?.z };
    if (s.type === 'find' || s.type === 'light') { let best = null, bd = 1e9; for (const a of s.at) if (!a[2]) { const d = Math.hypot(a[0] - H.x, a[1] - H.z); if (d < bd) { bd = d; best = a; } } return { text: txt, x: best?.[0], z: best?.[1] }; }
    if (s.type === 'deliver') { const t = target(s); return { text: txt, x: t?.x, z: t?.z }; }
    return { text: txt, x: s.at[0], z: s.at[1] };
  };
  M.marks = () => { const out = M.wanderers.filter(w => !w.leaving).map(w => ({ id: w.id, kind: 'person', x: w.x, z: w.z, c: w.home ? '#5fe3d0' : w.kind === 'main' ? '#ffd98a' : '#efe2c6', always: true, name: w.card.name, label: w.home ? w.card.name : undefined, note: w.home ? w.card.want : w.st === 'new' ? 'A traveller, newly come up the road.' : w.card.want }));
    const g = M.goal(); if (g && g.x != null && M.active?.st === 'on') out.push({ id: 'errand', kind: 'pin', x: g.x, z: g.z, c: '#ffd98a', always: true, name: M.active.title, note: g.text.slice(2) }); return out; };
  M.journalHTML = () => {
    const m = M.active, here = guests().filter(w => !w.leaving);
    let h = `<h3>On the road</h3>`;
    h += m ? `<p><b>${esc(m.title)}</b>${m.kind === 'main' ? ' \u00b7 part of the road\u2019s tale' : ''}<br>${esc(stepLine(m))}${m.steps.length > 1 ? ` <i>(step ${Math.min(m.i + 1, m.steps.length)} of ${m.steps.length})</i>` : ''}</p>` : `<p>${here.length ? `${here.map(w => esc(w.card.name)).join(' and ')} ${here.length > 1 ? 'are' : 'is'} waiting by the road, and may have something to ask.` : 'Nobody is waiting by the road just now. Travellers come by every so often.'}</p>`;
    if (runner()?.met && M.active?.wid !== 'haneto') h += `<p>Finneto the messenger is by the Keeper\u2019s lantern, and often has something to carry.</p>`;
    if (M.log.length) h += `<p>Errands done: ${M.done}. Lately: ${M.log.slice(0, 4).map(l => esc(l.title)).join(', ')}.</p>`;
    return h;
  };
  M.brief = () => (M.active ? `The wayfarer is on an errand for a traveller: ${M.active.title}.` : '') + (M.thread ? ` The road's tale so far: ${M.thread.so}` : '');
  M.save = () => ({ v: 1, count: M.count, done: M.done, thread: M.thread, log: M.log, nextT: Math.round(M.nextT), ws: M.wanderers.filter(w => !w.leaving).map(w => ({ id: w.id, kind: w.kind, card: w.card, x: +w.x.toFixed(1), z: +w.z.toFixed(1), st: w.st, ...(w.home ? { home: 1, n: w.n, met: w.met } : {}) })),
    active: M.active && { ...M.active, steps: M.active.steps.map(s => ({ ...s, out: undefined, seq: undefined })) } });
  M.load = (d) => {
    for (const w of M.wanderers) if (w.thing) w.thing.gone = true; M.wanderers = []; clear(M.active); M.active = null;
    if (!d || d.v !== 1) return; M.count = d.count | 0; M.done = d.done | 0; M.thread = d.thread || null; M.log = Array.isArray(d.log) ? d.log.slice(0, 12) : []; M.nextT = d.nextT || 60;
    for (const q of d.ws || []) { if (!q.card || !look(q.card.outfit) || !Array.isArray(q.card.steps)) continue; const w = { id: q.id, kind: q.kind === 'main' ? 'main' : 'side', card: q.card, x: q.x, z: q.z, yaw: 0, st: q.st === 'new' ? 'met' : q.st };
      if (q.home) { if (LAND || runner()) continue; Object.assign(w, { home: true, card: { ...roundCard(q.n | 0), title: q.card.title, intro: q.card.intro, outro: q.card.outro, steps: q.card.steps }, n: q.n | 0, met: !!q.met, restT: 0 }); if (!X.walkable(Math.floor(w.x), Math.floor(w.z)) || X.solid(Math.floor(w.x), Math.floor(w.z))) { const at = stand(); if (at) { w.x = at.x; w.z = at.z; } } }
      M.wanderers.push(w); place(w); }
    if (d.active && giver(d.active) && d.active.steps?.[d.active.i]) { M.active = d.active; if (M.active.st === 'on') begin(M.active, true); }
  };
  M.debug = { settle, runner, roundCard, chat, compose, arrive, accept, talk, builtin, advance, objs, TALES };
  return M;
}
