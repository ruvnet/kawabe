// What a village can hand down that is not in its blood (docs/adr/0079): ways of doing things, customs, songs.
// Plain data and plain arithmetic, no game around it: the same file is read by the game, by the headless experiment (tools/generations) and by what trains the villagers' voices (tools/voice).
//
// A way is a knack somebody once hit upon. It is known by persons, not by the village: it is passed from hand to hand, never quite the same, and when the last who knew it dies it is gone.
//   dom   what it helps: food, cold, health, work, teach (how well anything is passed on), peace (how fast anger cools)
//   gain  how much, for somebody who has it entirely
//   hard  how hard it is to pick up by being shown, 0 to 1
//   from  whose work leads to it; needs: what must be known first
export const WAYS = [
  { id: 'smoke', name: 'smoking fish over cherry wood', short: 'smoking fish', dom: 'food', gain: 0.10, hard: 0.25, from: ['farmer', 'merchant'] },
  { id: 'sand', name: 'keeping roots in dry sand', short: 'keeping roots in sand', dom: 'food', gain: 0.08, hard: 0.15, from: ['farmer'] },
  { id: 'acorn', name: 'washing the bitterness out of acorns', short: 'washing acorns', dom: 'food', gain: 0.09, hard: 0.35, from: ['farmer', 'carpenter'] },
  { id: 'snare', name: 'the loop snare', short: 'the loop snare', dom: 'food', gain: 0.07, hard: 0.30, from: ['farmer', 'carpenter', 'mason'] },
  { id: 'seed', name: 'choosing seed rice by weight in salt water', short: 'choosing seed rice', dom: 'food', gain: 0.14, hard: 0.50, from: ['farmer'], needs: ['sand'] },
  { id: 'ash', name: 'feeding the fields with ash', short: 'feeding fields with ash', dom: 'food', gain: 0.10, hard: 0.30, from: ['farmer'] },
  { id: 'eel', name: 'the bamboo eel trap', short: 'the eel trap', dom: 'food', gain: 0.09, hard: 0.40, from: ['farmer', 'carpenter'], needs: ['snare'] },
  { id: 'brine', name: 'pickling in brine under a stone', short: 'pickling in brine', dom: 'food', gain: 0.12, hard: 0.35, from: ['merchant', 'farmer'], needs: ['sand'] },
  { id: 'stones', name: 'warming a bed with hot river stones', short: 'hot stones in the bed', dom: 'cold', gain: 0.14, hard: 0.10, from: ['mason', 'farmer'] },
  { id: 'straw', name: 'packing walls with straw and clay', short: 'packing walls with straw', dom: 'cold', gain: 0.18, hard: 0.35, from: ['carpenter', 'mason'] },
  { id: 'quilt', name: 'quilting cloth with reed floss', short: 'quilting with reed floss', dom: 'cold', gain: 0.20, hard: 0.40, from: ['weaver', 'farmer'], needs: ['stones'] },
  { id: 'snow', name: 'reading snow before it falls', short: 'reading snow', dom: 'cold', gain: 0.14, hard: 0.55, from: ['farmer', 'merchant'] },
  { id: 'willow', name: 'willow-bark tea for fevers', short: 'willow-bark tea', dom: 'health', gain: 0.10, hard: 0.20, from: ['farmer', 'merchant'] },
  { id: 'bone', name: 'setting a broken bone', short: 'setting bones', dom: 'health', gain: 0.12, hard: 0.60, from: ['carpenter', 'smith', 'mason'], needs: ['willow'] },
  { id: 'boil', name: 'boiling water before drinking it', short: 'boiling the water', dom: 'health', gain: 0.14, hard: 0.15, from: ['merchant', 'smith', 'farmer'] },
  { id: 'knots', name: 'the midwife\u2019s turning', short: 'the midwife\u2019s turning', dom: 'health', gain: 0.16, hard: 0.65, from: ['weaver', 'farmer'], needs: ['boil'] },
  { id: 'joint', name: 'the hidden joint that needs no nail', short: 'the hidden joint', dom: 'work', gain: 0.14, hard: 0.55, from: ['carpenter'] },
  { id: 'twill', name: 'the double weave', short: 'the double weave', dom: 'work', gain: 0.14, hard: 0.50, from: ['weaver'] },
  { id: 'indigo', name: 'keeping an indigo vat alive', short: 'keeping an indigo vat', dom: 'work', gain: 0.12, hard: 0.60, from: ['weaver', 'merchant'], needs: ['twill'] },
  { id: 'clay', name: 'clay on the blade before the quench', short: 'clay on the blade', dom: 'work', gain: 0.18, hard: 0.70, from: ['smith'], needs: ['slow'] },
  { id: 'slow', name: 'slow charcoal under wet earth', short: 'slow charcoal', dom: 'work', gain: 0.12, hard: 0.35, from: ['smith', 'carpenter'] },
  { id: 'drain', name: 'the dry-stone drain', short: 'the dry-stone drain', dom: 'work', gain: 0.12, hard: 0.40, from: ['mason'] },
  { id: 'rods', name: 'counting rods', short: 'counting rods', dom: 'work', gain: 0.10, hard: 0.45, from: ['merchant', 'mason'] },
  { id: 'rhyme', name: 'putting a lesson into rhyme', short: 'lessons in rhyme', dom: 'teach', gain: 0.25, hard: 0.35, from: ['merchant', 'weaver', 'farmer'] },
  { id: 'hands', name: 'guiding the learner\u2019s hands', short: 'guiding the learner\u2019s hands', dom: 'teach', gain: 0.25, hard: 0.25, from: ['carpenter', 'weaver', 'smith', 'mason'] },
  { id: 'tea', name: 'settling a quarrel over one pot of tea', short: 'settling quarrels over tea', dom: 'peace', gain: 0.35, hard: 0.35, from: ['merchant', 'farmer'] },
];
export const WAY = Object.fromEntries(WAYS.map((w, i) => [w.id, { ...w, i }]));
// Customs do nothing: nobody lives longer for them. They are how one village comes to differ from the next, and one house from its neighbour.
export const CUSTOMS = {
  greet: ['Morning', 'River keep you', 'Dry feet to you', 'Is the kettle on', 'Long light', 'Still here, then', 'Good rice to you', 'Mind the frost'],
  bye: ['Go well', 'Walk dry', 'Keep your fire', 'Until the bell', 'Mind the bridge', 'Eat something', 'Bring back the sun', 'Shut the gate'],
  luck: ['a pinch of salt on the doorstep', 'a red thread on the gate', 'three knocks on the beam', 'a bowl turned over at night', 'a feather under the roof', 'a river stone in the pocket', 'rice thrown to the north', 'a bell hung where no one passes'],
  dead: ['floating a lantern down the river', 'planting a cherry', 'leaving the door open three nights', 'eating the dead one\u2019s favourite dish', 'singing until the dawn', 'laying a white stone', 'keeping their bowl on the shelf', 'telling one joke at the grave'],
  feast: ['the first ice', 'the cherry wind', 'the night of fireflies', 'the last sheaf', 'the longest day', 'the return of the geese', 'the first frog', 'the red leaves'],
  crest: ['three ripples', 'a folded leaf', 'two cranes', 'a half moon', 'a fern curl', 'a mountain and its shadow', 'a knot of rope', 'five plum petals'],
};
export const LOCI = Object.keys(CUSTOMS);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- songs. Sixteen steps on a five-note scale (0 to 9, two octaves; -1 holds the last note). A song is made about something that happened, and wears down and is mended as it is passed on.
export function makeTune(rnd) { const t = []; let n = 3 + (rnd() * 4 | 0); for (let i = 0; i < 16; i++) { if (i % 4 && rnd() < 0.28) { t.push(-1); continue; } n = clamp(n + [-2, -1, -1, 0, 1, 1, 2][rnd() * 7 | 0], 0, 9); t.push(n); } t[15] = -1; t[12] = clamp(t[12] < 0 ? 5 : t[12], 0, 9) > 4 ? 5 : 0; return t; }
export const bendTune = (t, rate, rnd) => t.map((n, i) => (i % 4 && rnd() < rate ? (rnd() < 0.3 ? -1 : clamp((n < 0 ? 4 : n) + (rnd() < 0.5 ? -1 : 1), 0, 9)) : n));
export const tuneGap = (a, b) => { let d = 0; for (let i = 0; i < 16; i++) d += a[i] === b[i] ? 0 : Math.min(1, 0.5 + Math.abs(a[i] - b[i]) / 6); return d / 16; };

// ---- what a person carries. k: way id -> how well, 0 to 1 (and how it has come to be done: a whole number that changes when a copy goes astray); c: one custom at each place; s: song ids
export const blank = () => ({ k: {}, c: {}, s: [] });
// what it adds up to for somebody who carries this: one number for each thing a way can help
export function sum(cul) { const o = { food: 0, cold: 0, health: 0, work: 0, teach: 0, peace: 0 }; for (const id in cul.k) { const w = WAY[id]; if (w) o[w.dom] += w.gain * cul.k[id]; } return o; }
// how likely it is that somebody hits upon a way by themselves this year, doing what they do
export function mayFind(cul, trade, acts, rnd) {
  const tries = (acts[4] || 0) * 0.5 + (acts[3] || 0) * 0.35 + (acts[0] || 0) * 0.25; if (rnd() > tries * 0.010) return null;
  const open = WAYS.filter(w => !(w.id in cul.k) && (w.needs || []).every(n => n in cul.k) && w.from.includes(trade)); if (!open.length) return null;
  const w = open[rnd() * open.length | 0]; return rnd() < 1 - w.hard * 0.7 ? w : null;
}
// One person shows another what they know. Nothing is copied whole: what arrives is a little less than what was shown, and now and then something else. Returns the ways that were new.
export function show(from, to, effort, rnd, only) {
  const got = [], skill = 1 + sum(from).teach;
  for (const id in from.k) { if (only && !only(id)) continue; const w = WAY[id], have = to.k[id] ?? 0, q = from.k[id]; if (!w || have >= q * 0.96) continue; if ((w.needs || []).some(n => !(n in to.k))) continue;
    if (rnd() > clamp(effort * (1.15 - w.hard) * skill, 0, 0.97)) continue; const fresh = !(id in to.k); to.k[id] = +clamp(Math.max(have, q * (0.72 + 0.30 * rnd())), 0.05, 1).toFixed(3); if (fresh) got.push(id); }
  return got;
}
// Using a way makes you better at it; leaving it alone, a little worse
export function use(cul, acts) { const busy = { food: acts[0] || 0, work: acts[3] || 0, cold: 1, health: 0.5, teach: (acts[5] || 0) + 0.2, peace: (acts[2] || 0) * 0.5 }; for (const id in cul.k) { const w = WAY[id]; if (!w) { delete cul.k[id]; continue; } const b = busy[w.dom]; cul.k[id] = +clamp(cul.k[id] + (b > 0.1 ? 0.05 * Math.min(1, b) * (1 - cul.k[id]) : -0.015), 0.03, 1).toFixed(3); } }
// Nobody can keep everything in their head and their hands. Past HOLD ways the ones that are least a part of somebody's days go: which is how a village comes to need more than one person, and how it can lose a thing
export const HOLD = 7;
export function forget(cul, trade) { const ids = Object.keys(cul.k); if (ids.length <= HOLD) return; const worth = (id) => cul.k[id] * (WAY[id].from.includes(trade) ? 1.5 : 1) * (WAY[id].dom === 'work' && !WAY[id].from.includes(trade) ? 0.4 : 1) * (ids.some(o => WAY[o].needs?.includes(id)) ? 1.3 : 1); ids.sort((a, b) => worth(b) - worth(a)); for (const id of ids.slice(HOLD)) delete cul.k[id]; }
// a child takes each custom from one of those who raise it; seldom from nobody
export function takeCustoms(to, from, rnd, drift = 0.03) { for (const l of LOCI) { const p = from.filter(f => f && f.c[l] != null); to.c[l] = !p.length || rnd() < drift ? rnd() * 8 | 0 : p[rnd() * p.length | 0].c[l]; } return to; }

// How different two villages have become, 0 to 1. Customs: the chance that one person from each differ, over and above what would differ within either (F-statistics: 0 alike, 1 nothing shared)
export function apart(A, B) {
  let between = 0, within = 0; const share = (P, l) => { const n = new Array(8).fill(0); for (const c of P) n[c.c[l] ?? 0]++; return n.map(x => x / P.length); };
  for (const l of LOCI) { const a = share(A, l), b = share(B, l); let same = 0, sa = 0, sb = 0; for (let i = 0; i < 8; i++) { same += a[i] * b[i]; sa += a[i] * a[i]; sb += b[i] * b[i]; } between += 1 - same; within += 1 - (sa + sb) / 2; }
  return between > 0 ? clamp((between - within) / between, 0, 1) : 0;
}
export const pool = (people) => { const o = {}; for (const p of people) for (const id in p.k) o[id] = (o[id] || 0) + 1; return o; };
