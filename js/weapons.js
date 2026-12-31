// The wayfarer's arms. Each is swung in the same three-beat rhythm as the staff, but they differ in how far they reach, how
// wide they sweep, how fast and how hard they land, and each has one thing only it can do. The figures are modelled in
// Blender (tools/blender/models.py, build_weapons) and the thrust and the bow-draw are Blender actions.
//   dur: seconds for each of the three blows; reach (m) and arc (radians either side of where you face);
//   add: damage added to the wayfarer's own; kb: how far a blow throws what it hits;
//   hitAt: how far through the blow it lands; lunge: the step forward it carries; shot: something loosed instead of a blow
//   (speed, range; star: a thrown star, fan: how many leave the hand on the third beat; pot: a fire pot, lobbed, that bursts);
//   model: whose shape is in the hand (len: drawn longer or shorter than that shape), none for what is thrown.
// An arm in the pack is one of these kinds, honed to a grade (0 to 3) and perhaps tempered: derive() gives what it then does.
export const WEAPONS = {
  staff:    { name: 'Pilgrim\u2019s staff', icon: 'staff', acts: ['swing1', 'swing2', 'swing3'], dur: [0.27, 0.27, 0.40], reach: [2.4, 2.4, 2.75], arc: [1.4, 1.4, 2.1], add: [0, 0, 1], kb: [1.7, 1.7, 3.4], word: 'balanced' },
  katana:   { name: 'Katana', icon: 'katana', model: 'katana', price: 55, acts: ['swing1', 'swing2', 'swing3'], dur: [0.19, 0.19, 0.30], reach: [2.05, 2.05, 2.3], arc: [1.25, 1.25, 1.7], add: [0, 0, 1], kb: [1.1, 1.1, 2.4], word: 'quick' },
  tanto:    { name: 'Tant\u014d', icon: 'tanto', model: 'katana', len: 0.52, price: 28, acts: ['swing1', 'swing2', 'swing1'], dur: [0.13, 0.13, 0.20], reach: [1.5, 1.5, 1.65], arc: [1.1, 1.1, 1.4], add: [0, 0, 1], kb: [0.7, 0.7, 1.4], backstab: 3, lunge: 4.6, word: 'very quick, and cruel from behind' },
  nodachi:  { name: 'N\u014ddachi', icon: 'nodachi', model: 'katana', len: 1.42, price: 95, acts: ['swing1', 'swing2', 'swing3'], dur: [0.33, 0.33, 0.50], reach: [2.9, 2.9, 3.2], arc: [1.5, 1.5, 2.2], add: [1, 1, 2], kb: [2.2, 2.2, 4.2], hitAt: 0.36, shake: 0.14, word: 'a great blade, slow and sweeping' },
  naginata: { name: 'Naginata', icon: 'naginata', model: 'naginata', price: 70, acts: ['swing1', 'swing2', 'swing3'], dur: [0.36, 0.36, 0.52], reach: [3.3, 3.3, 3.6], arc: [1.75, 1.75, 2.5], add: [0, 0, 1], kb: [2.3, 2.3, 4.0], word: 'long and wide' },
  yari:     { name: 'Yari', icon: 'yari', model: 'yari', price: 40, acts: ['thrust', 'thrust', 'thrust'], dur: [0.30, 0.30, 0.44], reach: [3.9, 3.9, 4.3], arc: [0.30, 0.30, 0.42], add: [0, 0, 2], kb: [2.6, 2.6, 4.2], lunge: 5.2, hitAt: 0.34, thrust: true, word: 'a straight thrust' },
  kanabo:   { name: 'Kanab\u014d', icon: 'kanabo', model: 'kanabo', price: 80, acts: ['swing3', 'swing1', 'swing3'], dur: [0.50, 0.46, 0.66], reach: [2.4, 2.5, 2.7], arc: [1.2, 1.5, 2.2], add: [1, 1, 3], kb: [3.8, 3.8, 5.6], crush: true, hitAt: 0.40, shake: 0.22, word: 'slow and crushing' },
  tessen:   { name: 'Tessen', icon: 'tessen', model: 'tessen', price: 30, acts: ['swing1', 'swing2', 'swing1'], dur: [0.16, 0.16, 0.24], reach: [1.7, 1.7, 1.9], arc: [1.5, 1.5, 2.0], add: [0, 0, 0], kb: [1.0, 1.0, 2.0], parry: 0.8, word: 'turns blows aside' },
  yumi:     { name: 'Yumi', icon: 'yumi', model: 'yumi', price: 60, acts: ['draw', 'draw', 'draw'], dur: [0.62, 0.62, 0.62], reach: [0, 0, 0], arc: [0, 0, 0], add: [1, 1, 1], kb: [2.2, 2.2, 2.2], hitAt: 0.66, shot: { speed: 26, range: 17 }, aim: 17, word: 'strikes from afar' },
  shuriken: { name: 'Shuriken', icon: 'shuriken', price: 35, acts: ['swing1', 'swing2', 'swing1'], dur: [0.20, 0.20, 0.30], reach: [0, 0, 0], arc: [0, 0, 0], add: [0, 0, 0], kb: [0.8, 0.8, 1.2], hitAt: 0.40, shot: { speed: 21, range: 11, star: true, fan: 3 }, aim: 11, word: 'thrown stars, three at once on the third beat' },
  fists:    { name: 'Open hands', icon: 'fist', acts: ['jab', 'cross', 'upper'], dur: [0.17, 0.19, 0.32], reach: [1.55, 1.6, 1.7], arc: [0.9, 0.9, 1.1], add: [0, 0, 1], kb: [0.8, 1.0, 3.6], lunge: 4.4, thrust: true, parry: 0.25, chop: 0.35, word: 'fists and feet: very quick, very close' },
  ono:      { name: 'Ono', icon: 'ono', made: 'ono', price: 42, acts: ['swing1', 'swing3', 'swing3'], dur: [0.36, 0.36, 0.54], reach: [2.2, 2.2, 2.4], arc: [1.2, 1.2, 1.7], add: [1, 1, 2], kb: [2.4, 2.4, 4.0], hitAt: 0.36, shake: 0.10, chop: 4, word: 'a woodsman\u2019s axe: a tree comes down in a few strokes' },
  kama:     { name: 'Kama', icon: 'kama', made: 'kama', price: 48, acts: ['swing1', 'swing2', 'swing3'], dur: [0.15, 0.15, 0.30], reach: [1.7, 1.7, 1.9], arc: [1.5, 1.5, 3.0], add: [0, 0, 1], kb: [0.7, 0.7, 1.8], lunge: 4.2, bleed: 2, chop: 1.2, word: 'a sickle in each hand; what they cut goes on losing heart' },
  sai:      { name: 'Sai', icon: 'sai', made: 'sai', price: 52, acts: ['swing1', 'swing2', 'swing3'], dur: [0.17, 0.17, 0.28], reach: [1.75, 1.75, 1.9], arc: [1.3, 1.3, 2.2], add: [0, 0, 1], kb: [1.0, 1.0, 2.2], parry: 0.6, crush: true, word: 'a pair of prongs that catch a blade, and slip past a guard' },
  nito:     { name: 'Nit\u014d', icon: 'nito', made: 'nito', price: 120, acts: ['swing1', 'swing2', 'swing3'], dur: [0.18, 0.16, 0.40], reach: [2.1, 2.1, 2.5], arc: [1.5, 1.5, 3.14], add: [0, 1, 2], kb: [1.1, 1.1, 2.8], word: 'two swords; the third stroke goes all the way round' },
  otsuchi:  { name: '\u014ctsuchi', icon: 'otsuchi', made: 'otsuchi', price: 110, acts: ['swing3', 'swing1', 'swing3'], dur: [0.60, 0.56, 0.80], reach: [2.5, 2.5, 2.8], arc: [1.3, 1.6, 2.4], add: [2, 2, 4], kb: [4.6, 4.6, 7], crush: true, trip: [0.5, 0.5, 1.4], hitAt: 0.40, shake: 0.30, chop: 1.4, word: 'the great mallet: very slow, and nothing stays standing' },
  horoku:   { name: 'H\u014droku', icon: 'horoku', price: 85, acts: ['swing3', 'swing3', 'swing3'], dur: [0.72, 0.72, 0.72], reach: [0, 0, 0], arc: [0, 0, 0], add: [1, 1, 1], kb: [3.0, 3.0, 3.0], hitAt: 0.5, shot: { speed: 11, range: 8.5, pot: true, blast: 2.7 }, aim: 9, burn: 2, word: 'a fire pot, lobbed: it bursts and burns whatever stands near' },
};
export const ARMS = Object.keys(WEAPONS);
export const GRADES = ['', 'Fine', 'Masterwork', 'Storied'];
// a temper is in the metal: it changes what a blow does once it lands. steel: how the blade is coloured; arc: the colour of its sweep.
export const TEMPERS = {
  ember:   { name: 'Ember', word: 'What it strikes burns for a while.', steel: [1.55, 0.74, 0.36], arc: [1.9, 0.9, 0.35] },
  frost:   { name: 'Frost', word: 'What it strikes is slowed, and now and then held fast.', steel: [0.72, 1.08, 1.5], arc: [0.8, 1.3, 1.9] },
  gale:    { name: 'Gale', word: 'It throws what it strikes much further.', steel: [0.84, 1.3, 1.02], arc: [0.9, 1.7, 1.2] },
  thunder: { name: 'Thunder', word: 'Each blow leaps on to a second foe nearby.', steel: [1.5, 1.38, 0.62], arc: [1.9, 1.7, 0.6] },
  moon:    { name: 'Moon', word: 'It strikes harder after dark, and every fourth foe laid to rest mends half a blossom.', steel: [1.1, 1.12, 1.5], arc: [1.3, 1.3, 1.9] },
  spirit:  { name: 'Spirit', word: 'It bites deep into anything that floats, and no ward turns it.', steel: [1.25, 0.92, 1.5], arc: [1.5, 1.0, 1.9] },
};
const cache = new Map();
// what an arm of this kind does at this grade, with this temper
export function derive(base, grade = 0, temper = null) {
  const b = WEAPONS[base] || WEAPONS.staff, g = Math.max(0, Math.min(3, grade | 0)), t = TEMPERS[temper] ? temper : null, key = `${base}/${g}/${t}`;
  if (cache.has(key)) return cache.get(key);
  const quick = 1 - 0.04 * g, st = { ...b, base: WEAPONS[base] ? base : 'staff', grade: g, temper: t, dur: b.dur.map(d => +(d * quick).toFixed(3)), add: [b.add[0] + (g >= 2 ? 1 : 0), b.add[1] + (g >= 2 ? 1 : 0), b.add[2] + g],
    kb: t === 'gale' ? b.kb.map(k => k * 1.8) : b.kb, arcCol: t ? TEMPERS[t].arc : null, steel: t ? TEMPERS[t].steel : null };
  cache.set(key, st); return st;
}
// how it is written of in the pack: one line of what it is, then what its temper does
export function describe(base, grade = 0, temper = null) {
  const st = derive(base, grade, temper), b = WEAPONS[st.base], top = Math.max(...st.add), speed = st.dur[0] < 0.18 ? 'very quick' : st.dur[0] < 0.25 ? 'quick' : st.dur[0] < 0.34 ? 'steady' : st.dur[0] < 0.48 ? 'slow' : 'very slow';
  const reach = st.shot ? `${st.shot.range} paces` : `${Math.max(...st.reach).toFixed(1)} paces`;
  return `${b.word[0].toUpperCase()}${b.word.slice(1)}. ${speed[0].toUpperCase()}${speed.slice(1)}; reach ${reach}; up to ${top} more harm than your own.${st.temper ? ' ' + TEMPERS[st.temper].word : ''}`;
}
export const title = (base, grade = 0, temper = null, own = '') => own || [GRADES[grade] || '', TEMPERS[temper] ? TEMPERS[temper].name.toLowerCase() : '', WEAPONS[base].name.toLowerCase()].filter(Boolean).join(' ').replace(/^./, (m) => m.toUpperCase());
