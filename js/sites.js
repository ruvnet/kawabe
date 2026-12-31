// The old places of a valley: landmarks to come upon, the people who keep some of them, things buried, things cut in
// stone, and a line to cast. Where each landmark stands is chosen once from the lie of the land and then kept with the
// valley's save. What the wayfarer has found is kept two ways: this valley's own record, and a ledger of the whole
// road (relics, creatures, catches, crafts learned) that goes with them over the pass.
import { N, WATER_Y, M, heightAt, riverDist, riverX, POND, POND2, HILLS, LAND, rng } from './geo.js';
import * as K from './sitekit.js';
import { buildPerson, FIG } from './people.js';
import { createPlayer } from './anim.js';
import { createFauna, BEASTS } from './fauna.js';
import { KINDS as UNQUIET, BEASTS as STILL } from './foes.js';
import { createCurios, CURIOS } from './curios.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (a) => a[(Math.random() * a.length) | 0];
// text from outside is cut to length, kept to one line of ordinary characters, and never treated as markup
const text = (v, max, fallback) => { const s = typeof v === 'string' ? v.replace(/[\u0000-\u001f<>{}\[\]\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : ''; return s.length >= 8 ? s : fallback; };
const SEED = LAND ? LAND.seed >>> 0 : 20240, VALLEY = LAND ? LAND.name : 'Kawabe';
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

// ---------------------------------------------------------------- what there is to find
// need: clear ground about the centre. flat: how much the ground may fall across it. base: how it sits on a slope.
// solid: [x, z, r] discs nothing walks through; bare: discs of trodden ground (both in the landmark's own frame, +z in front).
export const DEF = {
  pier:     { name: 'The fishing stage', short: 'Fishing stage', hear: 'a fishing stage over a pond', sub: 'A plank walk on tall legs, out over still water', c: '#9fd0e6', need: 2.3, flat: 1.0, solid: [[-2.3, -1.5, 0.8]], bare: [[0, -1.2, 1.7]], shade: 1.6 },
  teahouse: { name: 'The tea house', short: 'Tea house', hear: 'a tea house where travellers rest', sub: 'The kettle is never quite off the fire', c: '#f0b48a', need: 4.0, flat: 0.9, base: 'max', solid: [[-1.2, -0.3, 1.9], [1.2, -0.3, 1.9], [1.35, 2.2, 0.7], [2.45, 2.5, 0.4]], bare: [[0, 1.6, 2.6]], shade: 4.4 },
  jizo:     { name: 'The wayside statues', short: 'Statues', hear: 'six stone statues by the way', sub: 'Six small figures in red bibs', c: '#e39a8c', need: 3.0, flat: 0.9, base: 'max', solid: [[-1.4, 0, 0.75], [-0.3, 0, 0.75], [0.9, 0, 0.75], [2.25, 0, 0.7]], bare: [[0.2, 0.9, 2.2]], shade: 2.6 },
  beacon:   { name: 'The old beacon', short: 'Beacon', hear: 'an old beacon on high ground', sub: 'A fire basket, laid ready and never lit', c: '#ffc46b', need: 2.9, flat: 1.3, base: 'max', solid: [[0, 0, 1.7]], bare: [[0, 0.6, 2.4]], shade: 3.2 },
  mine:     { name: 'The old mine', short: 'Old mine', hear: 'an old mine cut into a hillside', sub: 'Rails run in under the hill', c: '#b9b2a6', need: 4.2, flat: 2.4, base: 'front', solid: [[0, -1.7, 2.3], [0, 2.7, 0.8], [2.6, 2.2, 0.9], [-1.5, 0.9, 0.45]], bare: [[0, 1.6, 2.4]], shade: 4.2 },
  spring:   { name: 'The hot spring', short: 'Hot spring', hear: 'a hot spring among the rocks', sub: 'Warm water in a ring of stones', c: '#a8e0d4', need: 4.0, flat: 0.8, base: 'max', solid: [[0, 0, 2.9], [0, -3.0, 1.2]], bare: [[0, 0, 3.6]], shade: 3.8 },
  kiln:     { name: 'The potter\u2019s kiln', short: 'Kiln', hear: 'a potter\u2019s kiln', sub: 'Three chambers, climbing', c: '#e0a070', need: 4.3, flat: 0.75, base: 'max', solid: [[0, 0.7, 1.5], [0, -1.4, 1.5], [0, -3.0, 1.0], [-2.25, 0.9, 0.9], [2.6, -0.5, 1.0], [2.6, 1.6, 0.8]], bare: [[0.6, 1.8, 2.8]], shade: 4.4 },
  graves:   { name: 'The old burying ground', short: 'Old graves', hear: 'an old burying ground', sub: 'The names are nearly gone', c: '#c8c8c0', need: 3.7, flat: 1.2, solid: [[0, -0.7, 2.8], [-2.2, 1.5, 0.45]], bare: [[0, 0.4, 3.2]], shade: 3.6 },
  stones:   { name: 'The standing stones', short: 'Standing stones', hear: 'a ring of standing stones', sub: 'Five stones about a sixth', c: '#a9e6dc', need: 3.7, flat: 1.5, solid: [...K.STONE_RING.map(s => [s.x, s.z, 0.6]), [0, 0, 0.85]], bare: [[0, 0, 3.3]], shade: 3.6 },
  tree:     { name: 'The great tree', short: 'Great tree', hear: 'a great tree with a rope about it', sub: 'Older than the village, older than the road', c: '#a6d68a', need: 3.2, flat: 0.9, solid: [[0, 0, 1.5], [0.1, 1.95, 0.55]], bare: [[0, 0.4, 2.6]], shade: 5.5 },
};
const ORDER = ['pier', 'teahouse', 'jizo', 'beacon', 'mine', 'spring', 'kiln', 'graves', 'stones', 'tree'];
// things dug up, or left where only a wayfarer would look: [id, name, what it is]
export const RELICS = [
  ['mirror', 'Bronze mirror', 'Green with age. The back is cast with cranes in flight.'], ['bead', 'Curved jade bead', 'A comma of polished green stone, bored for a cord long since gone.'],
  ['rattle', 'Clay rattle', 'Small enough to close a hand on. Something inside it still moves.'], ['coins', 'String of holed coins', 'Forty of them on a rotted cord. Nobody strikes these now.'],
  ['comb', 'Lacquer comb', 'Black lacquer and a spray of plum in gold. Three teeth are gone.'], ['point', 'Glass-stone arrowhead', 'Knapped from black volcanic glass, and still sharp enough to matter.'],
  ['cup', 'Mended cup', 'A shallow red cup, broken once and joined again with a seam of gold.'], ['mask', 'Wooden fox mask', 'The paint has gone to grey. The cord holes are worn smooth.'],
  ['seal', 'Carved seal', 'A stone stamp. The name it prints belongs to no family living.'], ['whistle', 'Dove whistle', 'Fired clay in the shape of a dove. It plays two notes, a little flat.'],
  ['guard', 'Sword guard', 'Iron, pierced through with a pattern of waves.'], ['tile', 'Roof-end tile', 'A grinning face in fired clay, from a hall that is no longer there.'],
  ['needles', 'Bone needle case', 'A hollow bone, stoppered with wax. Three needles are still inside.'], ['stones', 'Bag of shell counters', 'A handful of white game counters cut from shell, in what was once a bag.'],
  ['weight', 'Net weight', 'A grooved river stone. Someone fished this water a very long time ago.'], ['case', 'Sealed scroll case', 'Lead, and sealed. Whatever is inside has not seen light in an age.'],
];
export const FISH = { carp: ['Carp', 28, 62], ayu: ['Sweetfish', 12, 26], catfish: ['Catfish', 30, 72], koi: ['Golden koi', 42, 80] };
const RANKS = [{ at: 0, name: 'A stranger here' }, { at: 6, name: 'Wanderer', gift: '30 mon' }, { at: 14, name: 'Pathfinder', gift: 'a new blossom' }, { at: 26, name: 'Wayfinder', gift: 'three paper wards and 50 mon' }, { at: 40, name: 'Chronicler', gift: 'a new blossom' }, { at: 60, name: 'Keeper of roads', gift: '150 mon' }];
const WORDS = {                                                         // what is cut in stone, if nobody better can be asked to write it
  stones: ['Five came over the pass. The sixth was here before the river had a name.', 'Count us by day and we are five. Count again when the lamps are out.', 'We stood before the first field was cut. We shall stand when the last lies fallow.'],
  jizo: ['For those who set out and were not seen again: the road remembers the weight of your feet.', 'Traveller, you are halfway to somewhere. Rest, and be on your way.', 'Six for the six roads. Leave a stone, if you have nothing else to leave.'],
  graves: ['Here lie the ones who cleared the first field. Their names went with the rain; the field did not.', 'They asked for nothing but to lie upwind of the plum trees.', 'Do not grieve long. We had the river, and each other, and enough.'],
};
const GREY = [0.80, 0.80, 0.78], TAN = [0.90, 0.72, 0.58];
const FOLK = {
  teahouse: { role: 'tea', what: 'who keeps the tea house', at: [-0.9, 2.45], reach: 1.9, names: ['Onami', 'Sayo', 'Kinu', 'Ofuji', 'Tamae', 'Oharu', 'Omitsu', 'Otsuya'], hints: ['What news on the road?', 'Is there anything worth seeing here?', 'How is trade?'],
    as: 'chiyo', dye: 0.5,
    look: { robe: [0.46, 0.30, 0.36], trim: [0.90, 0.84, 0.70], sash: [0.86, 0.66, 0.30], long: true, apron: [0.95, 0.93, 0.86], skin: [0.93, 0.76, 0.62], hair: [0.13, 0.10, 0.09], hairStyle: 'bun', pin: [0.80, 0.22, 0.18], blush: 0.45, iris: [0.16, 0.14, 0.12] },
    lines: ['Every road in the valley ends at somebody\u2019s kettle. Mine, mostly.', 'Travellers tell me things. I pour, and I listen. It is a fair trade.'] },
  kiln: { role: 'potter', what: 'the potter', at: [1.5, 2.9], reach: 1.9, names: ['Tozo', 'Rokuro', 'Heisuke', 'Yohei', 'Bunji', 'Kisuke', 'Matsuzo', 'Tokuji'], hints: ['What are you firing?', 'Where does the clay come from?', 'Anything worth seeing nearby?'],
    as: 'gen', dye: -2.6,
    look: { robe: [0.50, 0.42, 0.33], trim: [0.30, 0.25, 0.20], apron: [0.62, 0.46, 0.36], hat: 'band', band: [0.86, 0.82, 0.72], wraps: [0.62, 0.46, 0.36], skin: [0.84, 0.64, 0.49], hair: [0.24, 0.15, 0.10], hairStyle: 'top', beard: [0.24, 0.15, 0.10], blush: 0.3 },
    lines: ['Clay remembers every hand that touched it. I try to give it something worth remembering.', 'Three days to fire, three to cool. You cannot hurry a kiln, though people will try.'] },
  pier: { role: 'fisher', what: 'who fishes the pond', at: [1.8, -1.6], reach: 1.9, names: ['Isoji', 'Okichi', 'Asao', 'Urako', 'Shiomi', 'Namiji', 'Ayuko', 'Kawazo'], hints: ['What is biting?', 'Teach me to fish.', 'Have you seen the heron?'],
    as: 'gen', dye: 0.4,
    look: { robe: [0.28, 0.40, 0.52], trim: [0.86, 0.84, 0.78], hat: 'straw', basket: true, wraps: [0.84, 0.64, 0.49], skin: [0.84, 0.64, 0.49], hair: [0.09, 0.09, 0.12], hairStyle: 'tail', blush: 0.35 },
    lines: ['Cast, then wait. When the float dips, strike: not before, not after. That is all there is to know, and it takes a lifetime.', 'The heron is better at this than I am. I do not hold it against him.'] },
  spring: { role: 'bather', what: 'who is always in the hot spring', at: [-1.35, 1.15], reach: 3.3, fixed: true, sunk: 1.02, old: true, names: ['Old Genba', 'Old Juzo', 'Old Mokichi', 'Old Kyusaku', 'Old Denbei', 'Old Hikoza', 'Old Tomezo', 'Old Sakubei'], hints: ['How is the water?', 'Tell me an old story.', 'What lies buried here?'],
    look: { robe: TAN, trim: TAN, sash: TAN, under: TAN, legs: TAN, vest: TAN, skin: TAN, hair: GREY, hairStyle: 'top', tie: GREY, beard: GREY, brows: GREY, blush: 0.5 },
    lines: ['Ahh. Come in, the water asks no questions. What? No: I said the water asks no questions.', 'When I was a boy, people buried what they valued and kept the place in their heads. Then the heads went, and the things stayed.'] },
};
const CRAFT = { pottery: 'how the potter fires clay', weirs: 'how to set a line and a weir', terraces: 'the old stone-cutters\u2019 way of stepping a hillside', rubbings: 'how to take a rubbing from cut stone' };

export function createSites(Q) {
  const { X, H, U, sound } = Q, { S, R, toast } = X;
  const fresh = () => ({ at: {}, found: [], met: [], f: {}, digs: null, rum: [], insc: {}, cur: null, hoard: null });
  const newLedger = () => ({ places: 0, met: 0, insc: 0, seen: [], relics: {}, fish: {}, crafts: [], rank: 0, rod: 0, road: {}, foes: 0, calm: 0, fallen: [], known: [], curios: 0, ckinds: [], hoards: 0 });
  let st = fresh(), led = newLedger();
  const Z = { DEF, RELICS, FISH, things: {}, folk: [], get st() { return st; }, get ledger() { return led; } };
  const found = (id) => st.found.includes(id), rumoured = (id) => st.rum.includes(id), night = () => S.nightF > 0.6;
  const toH = (p) => Math.hypot(p.x - H.x, p.z - H.z);
  const mesh = {}, mk = (k, f) => mesh[k] || (mesh[k] = R.mesh(f()));
  const save = () => X.persist();
  Z.debug = { log: [] };

  // ---------------------------------------------------------------- the ledger: what has been found, and what it earns
  const renown = Z.renown = () => led.places + led.met + led.insc + led.seen.length + Object.keys(led.relics).length + Object.keys(led.fish).length + led.foes + led.calm + led.curios + led.hoards * 2;
  function credit() {                                                   // a find may carry the wayfarer up a rank
    const n = renown();
    while (led.rank < RANKS.length - 1 && n >= RANKS[led.rank + 1].at) {
      const r = RANKS[++led.rank];
      if (led.rank === 1) H.mon += 30; else if (led.rank === 3) { Q.pack.add('ward', 3, true); H.mon += 50; } else if (led.rank === 5) H.mon += 150;
      else if (H.max < 32) { H.max += 2; H.hp = H.max; } else H.mon += 60;       // (sixteen blossoms is all the health there is)
      const name = r.name; Q.after(2.6, () => { U.card(name, `For all you have found: ${r.gift}`, 'The road knows you'); sound.sfx('item'); });
    }
    save();
  }
  function relic(lines) {                                               // something comes to light: most often a kind not yet in the pack
    const missing = RELICS.filter(r => !led.relics[r[0]]), r = missing.length && Math.random() < 0.85 ? pick(missing) : pick(RELICS), isNew = !led.relics[r[0]];
    led.relics[r[0]] = (led.relics[r[0]] || 0) + 1; Q.pose(1.3); sound.sfx(isNew ? 'item' : 'pearl'); Q.burst(H.x, H.y + 1.5, H.z, 10, [1.6, 1.4, 0.8], 2.6);
    const told = X.soc?.inspire?.(isNew ? 8 : 3);
    U.say([...lines, ['', `${r[1]}. ${r[2]}${isNew ? '' : ' You have one like it already.'}`], ...(told ? [['', told]] : [])], () => { U.card(r[1], isNew ? `Relic ${Object.keys(led.relics).length} of ${RELICS.length}` : 'Another of these', 'Found'); credit(); });
  }
  // a craft the wayfarer has learned on the road is one the village can be shown
  function craft(id) { if (!led.crafts.includes(id)) { led.crafts.push(id); teach(); save(); } }
  function teach() { for (const id of led.crafts) if (X.soc?.learn?.(id)) toast(`You show the village ${CRAFT[id]}. It is theirs now.`); }
  // a menace is at rest: fought, or talked into it (js/foes.js)
  Z.menace = (name, title, how, kind) => { led[how === 'talked' ? 'calm' : 'foes']++; led.fallen.unshift([String(name).slice(0, 14), String(title).slice(0, 36), how === 'talked' ? 'talked' : 'fought', VALLEY]); led.fallen.length = Math.min(led.fallen.length, 12); credit(); };
  Z.sight = (id) => {                                                   // a creature seen for the first time anywhere
    if (led.seen.includes(id)) return false; led.seen.push(id); sound.sfx('find');
    toast(`${BEASTS[id].name}. ${BEASTS[id].seen} (${led.seen.length} of ${Object.keys(BEASTS).length} creatures)`); credit(); return true;
  };

  // ---------------------------------------------------------------- where a landmark may stand
  const RING = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
  const span = (x, z, r) => { let lo = 1e9, hi = -1e9; for (const [ux, uz] of RING) { const h = heightAt(x + ux * r, z + uz * r); if (h < lo) lo = h; if (h > hi) hi = h; } return [lo, hi]; };
  function okGround(x, z, r, flat, shore) {
    for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) { if (Math.hypot(i + 0.5 - x, j + 0.5 - z) > r + 0.3) continue; if (!X.free(i, j) || X.kept(i, j)) return false; }
    const [lo, hi] = span(x, z, r * 0.75); if (hi - lo > flat || (!shore && lo < WATER_Y + 0.3)) return false;
    for (const t of Q.things) if (!t.gone && Math.hypot(t.x - x, t.z - z) < r + (t.r || 0.4) + 1.6) return false;
    for (const d of Q.drops) if (d.fixed && Math.hypot(d.x - x, d.z - z) < r + 2) return false;
    if (Math.hypot(H.x - x, H.z - z) < r + 2) return false;            // not on top of the wayfarer
    return true;
  }
  // ground for a landmark: what it stands on must be clear with a pace to spare (a tree a little way off is no harm), the ground level enough, nothing else close by
  function okSite(id, x, z, yaw, ease) {
    const d = DEF[id], c = Math.cos(yaw), s = Math.sin(yaw), need = d.need - (ease ? 0.5 : 0);
    for (const [lx, lz, r0] of d.solid) { const cx = x + lx * c + lz * s, cz = z - lx * s + lz * c, r = r0 + (ease ? 0.6 : 1.0);
      for (let j = Math.floor(cz - r); j <= Math.floor(cz + r); j++) for (let i = Math.floor(cx - r); i <= Math.floor(cx + r); i++) { if (Math.hypot(i + 0.5 - cx, j + 0.5 - cz) > r + 0.3) continue; if (!X.free(i, j) || X.kept(i, j)) return false; } }
    const [lo, hi] = span(x, z, d.need * 0.75); if (hi - lo > d.flat * (ease ? 1.5 : 1) || lo < WATER_Y + 0.3) return false;
    for (const b of S.buildings) if (Math.hypot(b.x - x, b.z - z) < need + (b.kind === 'field' || b.kind === 'bridge' ? 6 : 4)) return false;
    for (const t of Q.things) if (!t.gone && Math.hypot(t.x - x, t.z - z) < need + (t.r || 0.4) + 1.6) return false;
    for (const dr of Q.drops) if (dr.fixed && Math.hypot(dr.x - x, dr.z - z) < need + 2) return false;
    return Math.hypot(H.x - x, H.z - z) >= need + 2;
  }
  function choose() {                                                   // every landmark this valley has, placed from the lie of the land
    const sy = Q.story, keep = sy.keeperAt, SITE = sy.SITE, sign = sy.sign, C = { x: N / 2, z: N / 2 }, placed = [];
    const joined = (q) => [keep, SITE[2].front].some(a => X.findPath(q.x, q.z, a.x, a.z));
    const east = (x, z) => x > riverX(z), face = (p) => (x, z) => Math.atan2(p.x - x, p.z - z);
    const apart = (x, z) => Math.hypot(x - keep.x, z - keep.z) >= 15 && placed.every(p => Math.hypot(x - p.x, z - p.z) >= 17) && SITE.every(s => Math.hypot(x - s.x, z - s.z) >= 13);
    const nearTo = (p, lo, hi) => (x, z) => { const d = Math.hypot(x - p.x, z - p.z); return d < lo || d > hi ? null : -d; };
    const trees = (x, z) => { let n = 0; for (let j = -6; j <= 6; j += 2) for (let i = -6; i <= 6; i += 2) if (X.solid(Math.floor(x + i), Math.floor(z + j))) n++; return n; };
    const mid = (a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }), hill = (k) => ({ x: HILLS[k][0], z: HILLS[k][1], r: HILLS[k][3] });
    const hw = hill(0), he = hill(1), out = (h, d) => { const ux = h.x - C.x, uz = h.z - C.z, l = Math.hypot(ux, uz) || 1; return { x: clamp(h.x + ux / l * d, 12, N - 12), z: clamp(h.z + uz / l * d, 12, N - 12) }; };
    const down = (x, z) => { const gx = heightAt(x + 1.5, z) - heightAt(x - 1.5, z), gz = heightAt(x, z + 1.5) - heightAt(x, z - 1.5), l = Math.hypot(gx, gz); return l < 0.02 ? null : [-gx / l, -gz / l]; };
    // the rules: which bank, how good a spot is (null: not at all), which way it looks
    // (wide: the same wish with the bounds let out, for a valley where the first choice has no ground to give)
    const tea = (hi) => (x, z) => (riverDist(x, z) < 8 ? null : nearTo(sign, 8, hi)(x, z)), pot = (hi) => (x, z) => (Math.hypot(x - he.x, z - he.z) < he.r + 4 ? null : nearTo(out(he, 17), 0, hi)(x, z));
    const high = (min) => (x, z) => { const h = heightAt(x, z); return h < min ? null : h; }, wooded = (min) => (x, z) => { const n = trees(x, z); return n < min ? null : n; };
    const warm = (hi) => (x, z) => { const d = Math.hypot(x - hw.x, z - hw.z); return d < hw.r + 3 || d > hw.r + hi ? null : -heightAt(x, z) * 2 - d * 0.1; };
    const cut = (min) => (x, z) => { const d = down(x, z); if (!d) return min > 0 ? null : -5; const h = heightAt(x, z), rise = heightAt(x - d[0] * 5, z - d[1] * 5) - h, drop = h - heightAt(x + d[0] * 3.5, z + d[1] * 3.5); return rise < min || drop > 0.45 || drop < -0.4 ? null : Math.min(rise, 3) - Math.abs(drop) * 2; };
    const RULE = {
      teahouse: { bank: 'e', score: tea(24), wide: tea(70), face: face(mid(sign, keep)) },
      jizo: { bank: 'e', score: nearTo(mid(keep, SITE[0]), 0, 18), wide: nearTo(mid(keep, SITE[0]), 0, 50), face: face(keep) },
      beacon: { bank: 'e', score: high(1.6), wide: high(0.6), face: face(C) },
      kiln: { bank: 'e', score: pot(24), wide: pot(70), face: face(C) },
      tree: { bank: 'e', score: wooded(6), wide: wooded(2), face: face(C) },
      spring: { bank: 'w', score: warm(18), wide: warm(60), face: face(C) },
      graves: { bank: 'w', score: nearTo(mid(POND2, hw), 0, 20), wide: nearTo(mid(POND2, hw), 0, 70), face: face(C) },
      stones: { bank: 'w', score: (x, z) => Math.min(riverDist(x, z), Math.hypot(x - hw.x, z - hw.z) - hw.r, Math.hypot(x - POND2.x, z - POND2.z) - POND2.r, x - 8, z - 8, N - 8 - x, N - 8 - z, 22), face: () => (SEED % 628) / 100 },
      mine: { bank: 'w', score: cut(0.7), wide: cut(0), face: (x, z) => { const d = down(x, z) || [0, 1]; return Math.atan2(d[0], d[1]); } },
    };
    function search(id, bank, wide, ease) {
      const d = DEF[id], rule = RULE[id], score = (wide && rule.wide) || rule.score, need = d.need - (ease ? 0.5 : 0), cands = [];
      for (let z = 9; z <= N - 9; z += 2) for (let x = 9; x <= N - 9; x += 2) {
        if (bank && east(x, z) !== (bank === 'e')) continue; if (!apart(x, z)) continue;
        const s = score(x, z); if (s != null) cands.push([s, x, z]);
      }
      cands.sort((a, b) => b[0] - a[0]); let tried = 0, good = 0;
      for (const [, x, z] of cands) {
        const yaw = rule.face(x, z); if (!okSite(id, x, z, yaw, ease)) continue; good++;
        const ap = { x: x + Math.sin(yaw) * (need + 0.9), z: z + Math.cos(yaw) * (need + 0.9) };
        if (!X.walkable(Math.floor(ap.x), Math.floor(ap.z))) continue;
        if (++tried > 12) break; if (joined(ap)) return { x, z, yaw: +yaw.toFixed(3) };
      }
      Z.debug.log.push(`${id}${bank ? ' ' + bank : ''}${wide ? ' wide' : ''}${ease ? ' eased' : ''}: ${cands.length} spots, ${good} with ground, ${tried} tried`); return null;
    }
    // the fishing stage runs square to the ground's own grid, so its planks can be walked: level from a pond's rim, out over the bank and the water below
    function shore() {
      let best = null; const wetAt = (x, z) => heightAt(x, z) < WATER_Y - 0.1;
      for (const P of [POND, POND2]) for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const off of [0, -1, 1, -2, 2, -3, 3]) {
        const ox = ux ? Math.round(P.x) : Math.round(P.x) + off, oz = uz ? Math.round(P.z) : Math.round(P.z) + off, at = (r, s = 0) => [ox + ux * r + uz * s, oz + uz * r + ux * s];      // r paces out from the pond's middle, s to one side
        let rw = 0; for (let r = 1; r < P.r + 4; r++) if (!wetAt(...at(r + 0.5, 0.5)) || !wetAt(...at(r + 0.5, -0.5))) { rw = r; break; }      // where the water ends
        if (rw < 4) continue;
        for (let r = rw; r <= rw + 6; r++) {                              // the first level ground up the bank: the stage starts here
          const c1 = at(r + 0.5, 0.5), c2 = at(r + 0.5, -0.5); if (!X.free(Math.floor(c1[0]), Math.floor(c1[1])) || !X.free(Math.floor(c2[0]), Math.floor(c2[1]))) continue;
          const len = r - (rw - 3), o = at(r), land = at(r + 2.1), ap = at(r + 1.6), h = heightAt(...at(r + 0.5)); if (len > 9 || h - WATER_Y > 6.5) break;
          let clear = true; for (let a = 0; a < len && clear; a++) for (const s of [-1.5, -0.5, 0.5, 1.5]) { const c = at(r - a - 0.5, s); if (X.solid(Math.floor(c[0]), Math.floor(c[1])) || (Math.abs(s) < 1 && X.walkable(Math.floor(c[0]), Math.floor(c[1])))) { clear = false; break; } }
          if (!clear || !apart(o[0], o[1]) || !okGround(land[0], land[1], 1.8, 1.4, true) || !X.walkable(Math.floor(ap[0]), Math.floor(ap[1])) || !joined({ x: ap[0], z: ap[1] })) break;
          const score = -Math.hypot(o[0] - keep.x, o[1] - keep.z) - (P === POND ? 0 : 30) - Math.abs(off) * 2; if (!best || score > best.score) best = { x: o[0], z: o[1], yaw: +Math.atan2(-ux, -uz).toFixed(3), len, score }; break;
        }
      }
      if (!best) Z.debug.log.push('pier: no rim with level ground behind it and clear water before it'); return best && { x: best.x, z: best.z, yaw: best.yaw, len: best.len };
    }
    const all = LAND ? (() => { const Rn = rng(SEED ^ 0x51735), o = ORDER.slice(); for (let i = o.length - 1; i > 0; i--) { const j = (Rn() * (i + 1)) | 0; [o[i], o[j]] = [o[j], o[i]]; } const keepSet = o.slice(0, 7); return ORDER.filter(id => keepSet.includes(id)); })() : ORDER;
    for (const id of all) {
      const p = id === 'pier' ? shore() : search(id, RULE[id].bank) || search(id, RULE[id].bank, true) || search(id, null, true) || search(id, null, true, true);
      if (p) { st.at[id] = id === 'pier' ? [p.x, p.z, p.yaw, p.len] : [p.x, p.z, p.yaw]; placed.push(p); stand(id); }      // (raised at once, so the next one keeps clear of it)
    }
  }

  // ---------------------------------------------------------------- raising one: the mesh, its ground, what can be done there
  const local = (p, lx, lz) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return { x: p.x + lx * c + lz * s, z: p.z - lx * s + lz * c }; };
  function stand(id) {
    const a = st.at[id], d = DEF[id], p = { x: a[0], z: a[1], yaw: a[2] }, [lo, hi] = span(p.x, p.z, d.need * 0.75), front = local(p, 0, 1.6);
    p.y = id === 'pier' ? heightAt(...Object.values(local(p, 0, -0.5))) - 0.04 : d.base === 'max' ? hi - 0.04 : d.base === 'front' ? Math.max(heightAt(p.x, p.z), heightAt(front.x, front.z)) - 0.02 : (lo + hi) / 2;
    for (const [lx, lz, r] of d.solid) { const q = local(p, lx, lz); X.block(q.x, q.z, r); }
    for (const [lx, lz, r] of d.bare) { const q = local(p, lx, lz); X.bare(q.x, q.z, r); }
    X.keepClear(p.x, p.z, d.need + 1.5); X.shade(p.x, p.z, d.shade, id === 'tree' ? 0.55 : 0.42);
    const use = (lx, lz, o) => Q.add({ ...local(p, lx, lz), y: p.y, use: o });
    p.up = (lx, lz) => { const q = local(p, lx, lz); return heightAt(q.x, q.z) - p.y; };      // how the ground lies about it, in its own frame
    const t = Z.things[id] = Q.add({ x: p.x, z: p.z, y: p.y, yaw: p.yaw, site: id, mesh: R.mesh(id === 'pier' ? K.buildPier(p.y + 0.1 - WATER_Y, a[3]) : id === 'stones' ? K.buildStones(p.up) : id === 'graves' ? K.buildGraves(p.up) : BUILD[id]()) });
    t.p = p; p.len = a[3]; RAISE[id](p, t, use);
    const who = FOLK[id]; if (who) person(id, who, p);
    for (const v of S.villagers) if (Math.hypot(v.x - p.x, v.z - p.z) < d.need + 3 && !X.walkable(Math.floor(v.x), Math.floor(v.z))) { const w = X.nearestWalkable(v.x, v.z); if (w) { v.x = w.i + 0.5; v.z = w.j + 0.5; v.path = null; } }      // anyone caught standing where it rose steps aside
  }
  const BUILD = { beacon: K.buildBeacon, teahouse: K.buildTeaHouse, spring: K.buildSpring, kiln: K.buildKiln, stones: K.buildStones, tree: K.buildGreatTree, jizo: K.buildJizo, mine: K.buildMine, graves: K.buildGraves };
  const say = (...lines) => U.say(lines.map(l => (Array.isArray(l) ? l : ['', l])));
  const smoke = [];                                                     // { x, y, z, col, rate, rise, when }: kettles, chimneys, warm water
  function read(id, lead) {                                             // what is cut in the stone here; the first reading is a find
    if (!st.insc[id]) st.insc[id] = WORDS[id][(SEED + id.length) % 3];   // (if better words were on their way, they are too late now)
    const first = !st.f['read_' + id]; sound.sfx('ui');
    if (first) { st.f['read_' + id] = 1; led.insc++; if (led.insc >= 3) craft('rubbings'); }
    U.say([['', lead], ['', `\u201c${st.insc[id]}\u201d`]], () => { if (first) { const told = X.soc?.inspire?.(4); toast(told || 'You copy the words into your journal.'); credit(); } });
  }
  const RAISE = {
    beacon(p, t, use) {
      const top = { x: p.x, y: p.y + 4.05, z: p.z };
      Q.fires.push({ x: top.x, y: top.y - 0.15, z: top.z, s: 1.15, kind: 'brazier', get gone() { return !st.f.lit; } });
      use(0, 2.5, { get label() { return st.f.lit ? 'Look out' : 'Light'; }, icon: 'lamp', r: 2.3, act: () => {
        const others = ORDER.filter(id => st.at[id] && id !== 'beacon'), far = (id) => `the ${DEF[id].short.toLowerCase()} ${Q.story.bearing({ x: st.at[id][0], z: st.at[id][1] })}`;
        if (st.f.lit) return say(others.length ? `From up here: ${list(others.map(far))}.` : 'The valley lies open below you, every fold of it.');
        st.f.lit = 1; sound.sfx('flare'); Q.pose(1.2); Q.shake = Math.max(Q.shake, 0.12); Q.burst(top.x, top.y, top.z, 18, [2.0, 1.1, 0.3], 4.5); Q.map.revealAll();
        const news = others.filter(id => !found(id) && !rumoured(id)); st.rum.push(...news); save();
        U.card('The beacon burns', 'The whole valley lies open below', VALLEY);
        Q.after(1.5, () => say('The laid wood catches at once, as if it had been waiting years for the spark. From up here the whole valley lies open, and your map fills in.', ...(news.length ? [`You can make out ${list(news.map(id => DEF[id].hear))}. Each is marked.`] : [])));
      } });
    },
    teahouse(p) { const k = local(p, -1.55, -0.9); smoke.push({ x: k.x, y: p.y + 0.95, z: k.z, col: [0.9, 0.9, 0.95], rate: 2.2, rise: 0.5, size: 0.09, life: 1.3 }); },
    spring(p, t, use) {
      for (const [lx, lz] of [[0.6, 0.4], [-0.8, -0.6], [0.2, -1.2]]) { const q = local(p, lx, lz); smoke.push({ x: q.x, y: p.y + 0.2, z: q.z, col: [0.85, 0.92, 0.95], rate: 1.6, rise: 0.45, size: 0.16, life: 2.2, spread: 0.7 }); }
      use(1.3, 3.2, { label: 'Soak', icon: 'blossom', r: 1.9, act: () => { Q.fadeOut = 1; H.hp = H.max; H.cdL = H.cdN = 0; sound.sfx('heal'); Q.pose(1.0); Q.burst(H.x, H.y + 0.6, H.z, 10, [0.85, 0.95, 1.0], 1.6); toast('The heat goes right through you. Every blossom mends.'); save(); } });
    },
    kiln(p) { const q = local(p, 0, -3.25); smoke.push({ x: q.x, y: p.y + 3.85, z: q.z, col: [0.55, 0.55, 0.58], rate: 3, rise: 0.9, size: 0.22, life: 2.4, spread: 0.15 }); },
    stones(p, t, use) {
      const glow = R.mesh(K.buildStonesGlow(p.up)); t.gobj = R.object(); t.gobj.set(M.trs(p.x, p.y, p.z, p.yaw), null);
      t.draw = (tt, opaque) => { if (S.nightF > 0.5) opaque.push({ mesh: glow, obj: t.gobj, count: glow.count, noShadow: true }); };
      use(0, 0, { get label() { return night() && !st.f.stones ? 'Touch' : 'Read'; }, icon: 'book', r: 2.5, act: () => {
        if (night() && !st.f.stones) { st.f.stones = 1; Q.fxAdd('ring', { x: p.x, y: p.y + 0.3, z: p.z, life: 0.9, r0: 0.4, r1: 3.4, col: [0.75, 1.5, 1.35] }); return relic(['The marks on the stones are alight, and the flat stone in the middle is warm under your hand. It shifts. There is a hollow beneath it.']); }
        read('stones', night() ? 'The marks burn a soft green. By their light you can read what is cut into the flat stone.' : 'Five stones, taller than you, and a flat one between them. Something is cut into it, shallow with age.');
      } });
    },
    tree(p, t, use) {
      const now = () => S.day * 1440 + S.min, ripe = () => st.f.offer && now() - st.f.offer >= 420;
      use(0.1, 2.9, { get label() { return !st.f.hollow || ripe() ? 'Search' : 'Offer'; }, icon: 'pearl', r: 1.8, act: () => {
        if (!st.f.hollow) { st.f.hollow = 1; return relic(['A rope as thick as your arm goes round the trunk, hung with paper. Low down there is a hollow, and your hand finds something in it that is not wood.']); }
        if (ripe()) { st.f.offer = 0; const u = Math.random(); if (u < 0.12 && RELICS.some(r => !led.relics[r[0]])) return relic(['The rice ball is gone. Something has been left in the hollow in its place.']);
          const g = u < 0.5 ? ['mon', 12 + ((Math.random() * 10) | 0)] : u < 0.8 ? ['tea', 1] : ['ward', 1]; if (g[0] === 'mon') H.mon += g[1]; else if (!Q.pack.add(g[0], 1, true)) H.mon += 15; sound.sfx('coin'); save();
          return say(`The rice ball is gone. In the hollow, in its place: ${g[0] === 'mon' ? g[1] + ' mon, stacked neatly' : g[0] === 'tea' ? 'a flask of plum tea, still warm' : 'a paper ward, folded small'}.`); }
        if (st.f.offer) return say('Your offering is still on the box. Whoever takes these things is in no hurry.');
        if (!Q.pack.take('rice')) return say('People leave things at the foot of this tree. You have nothing fit to leave: a rice ball would do.');
        st.f.offer = now(); sound.sfx('ui'); save(); say('You set a rice ball on the offering box, and bow. The leaves move, though there is no wind.');
      } });
    },
    jizo(p, t, use) { use(2.25, 1.25, { label: 'Read', icon: 'book', r: 1.7, act: () => read('jizo', 'Six small stone figures in red bibs, and a cut stone beside them, furred with moss.') }); },
    pier(p, t, use) {
      const y = p.y + 0.1, L = p.len; for (let a = 0; a < L; a++) for (const b of [-0.5, 0.5]) { const q = local(p, b, a + 0.5); X.deck(Math.floor(q.x), Math.floor(q.z), y); }
      const fl = local(p, -0.55, L + 1.7), rig = { st: 'idle', t: 0 }; Z.rig = rig; rig.spot = local(p, 0, L - 0.9); rig.float = fl; rig.yaw = p.yaw; rig.obj = R.object();
      const fm = mk('float', K.buildFloat);
      t.draw = (tt, opaque) => { if (rig.st === 'idle') return; const dip = rig.st === 'bite' ? -0.11 - 0.03 * Math.sin(Q.t * 30) : Math.sin(Q.t * 2.2) * 0.02; rig.obj.set(Q.scaled(M.trs(fl.x, WATER_Y + dip, fl.z, 0), 1.5, 1.5, 1.5), null); opaque.push({ mesh: fm, obj: rig.obj, count: fm.count, noShadow: true }); };
      use(0, L - 0.9, { get label() { return rig.st === 'bite' ? 'Strike!' : rig.st === 'wait' ? 'Reel in' : 'Cast'; }, icon: 'fish', r: 1.6, act: () => fish(rig) });
    },
    mine(p, t, use) {
      use(0, 1.0, { label: 'Go in', icon: 'lamp', r: 2.5, act: () => {
        if (!H.lantern) return say('Three paces in, the dark is complete. Without a light of your own there is no going further.');
        H.lit = 1; sound.sfx('light');
        if (!st.f.mine) { st.f.mine = 1; H.mon += 25; Q.pack.add('stone', 2, true); craft('terraces');
          return relic(['You raise the lantern and follow the rails in. The air is cold and smells of wet iron.', 'On one wall, row on row of tally marks, and beside them a drawing: a hillside cut into steps and walled with stone. You copy it down.', 'Further in, where the roof has come down: an old strongbox, split open. 25 mon, two loads of cut stone, and one thing more.']); }
        const dayNow = S.day; if (st.f.mineDay === dayNow) return say('You have been to the end of the rails once today. Nothing has changed but the drip.');
        st.f.mineDay = dayNow; if (Math.random() < 0.5 && Q.pack.add('stone', 1, true)) { sound.sfx('coin'); save(); return say('You follow the rails in by lantern light. A fall of good stone has come loose since you were last here: you carry out a load.'); }
        save(); say('You follow the rails in by lantern light. Bats, and the sound of water somewhere below. Nothing more today.');
      } });
    },
    graves(p, t, use) {
      use(0, 1.9, { label: 'Pay respects', icon: 'book', r: 1.9, act: () => {
        const dead = Object.values(X.soc?.E?.dead || {}).sort((a, b) => b.died - a.died).slice(0, 3).map(d => `${d.name}${d.trade ? ', ' + d.trade : ''}, who died in the year ${d.died}`);
        read('graves', dead.length ? `The newest stones are still sharp: ${list(dead)}. Behind them the old ones lean, their names nearly gone. One still reads clearly.` : 'The stones lean together like people sharing a joke. Most of the names have gone with the rain. One still reads clearly.');
      } });
    },
  };

  // ---------------------------------------------------------------- a line in the water
  function fish(rig) {
    if (rig.st === 'idle') {
      if (!led.rod) return say('You have no line. The one who fishes here might lend you one.');
      if (Q.ice > 0.5) return say('The pond is iced over. Nothing will bite until it thaws.');
      rig.st = 'wait'; rig.t = (2.2 + Math.random() * 4.5) * (Q.X.weather.now.rain > 0.2 ? 0.55 : 1);      /* they bite in the rain */ H.yaw = rig.yaw; sound.sfx('swing', 1); Q.after(0.35, () => { if (rig.st !== 'idle') { sound.sfx('splash'); ripple(rig, 0.9); } });
    } else if (rig.st === 'wait') { rig.st = 'idle'; toast('You reel in. Nothing yet.'); }
    else {                                                              // the float is under: this is the moment
      rig.st = 'idle'; sound.sfx('splash'); ripple(rig, 1.6); Q.burst(rig.float.x, WATER_Y + 0.2, rig.float.z, 12, [0.8, 0.95, 1.1], 3.2);
      const u = Math.random(), warm = S.season === 'Summer' || S.season === 'Autumn';
      const id = u < 0.04 ? 'koi' : u < 0.08 ? null : night() ? (u < 0.62 ? 'catfish' : 'carp') : u < (warm ? 0.54 : 0.3) ? 'ayu' : 'carp';
      if (!id) { Q.pose(0.9); return toast(pick(['An old straw sandal. You put it back.', 'A length of waterweed, and nothing else.'])); }
      const [name, lo, hi] = FISH[id], cm = Math.round(lo + (hi - lo) * Math.pow(Math.random(), led.hook ? 1.05 : 1.7)), first = !led.fish[id], best = cm > (led.fish[id] || 0);
      if (best) led.fish[id] = cm; if (!led.crafts.includes('weirs')) craft('weirs');
      const kept = Q.pack.add('fish', 1, true); Q.pose(1.1); sound.sfx(first ? 'item' : 'pearl');
      if (first) U.card(name, `${cm} cm`, 'A first catch'); toast(kept ? `${name}, ${cm} cm${best && !first ? ', your best yet' : ''}: into your pack.` : `${name}, ${cm} cm. Your pack holds no more fish, so you let it go.`);
      { const w = wager(); if (!w.done && id === w.id && cm >= w.cm) { led.dare = S.day; H.mon += w.mon; sound.sfx('coin'); Q.path.gain(12); Q.after(1.2, () => toast(`That wins today\u2019s dare: ${w.mon} mon.`)); } }
      if (first) credit(); else save();
    }
  }
  const ripple = (rig, r) => X.level() > 1 ? X.R.disturb(rig.float.x, rig.float.z, 0.2 + r * 0.12, 0.05 + r * 0.03) : Q.fxAdd('ring', { x: rig.float.x, y: WATER_Y + 0.03, z: rig.float.z, life: 0.8, r0: 0.15, r1: r, col: [0.9, 1.0, 1.1], a: 0.5 });
  function stepFish(dt) {
    const rig = Z.rig; if (!rig || rig.st === 'idle') return;
    if (toH(rig.spot) > 3.2 || H.st === 'dead') { rig.st = 'idle'; return; }      // walked off: the line comes in by itself
    rig.t -= dt;
    if (rig.st === 'wait' && rig.t <= 0) { rig.st = 'bite'; rig.t = (U.touch ? 1.15 : 0.95) * (led.hook ? 1.35 : 1); sound.sfx('pearl'); ripple(rig, 1.1); try { navigator.vibrate?.(25); } catch { /* no haptics */ } }
    else if (rig.st === 'bite' && rig.t <= 0) { rig.st = 'idle'; toast('It slipped the hook. Strike as soon as the float dips.'); }
  }

  // ---------------------------------------------------------------- the people of the old places
  function person(id, who, p) {
    const at = local(p, who.at[0], who.at[1]), name = who.names[LAND ? (SEED >>> 3) % who.names.length : 0];
    const pn = { ...who, id, name, mesh: (who.sunk ? (m) => m : X.cast.dress)(R.mesh(buildPerson({ legs: who.look.legs || who.look.robe.map(v => v * 0.5), iris: [0.16, 0.14, 0.12], ...who.look })), who.as || (who.old ? 'elder' : 'suzu'), { hold: who.look.cane || who.look.staff ? { cane: who.look.cane, staff: who.look.staff } : null, dye: who.dye || 0 }), anim: createPlayer(), greet: 0 };
    pn.thing = Q.add({ x: at.x, z: at.z, y: (who.sunk ? p.y : heightAt(at.x, at.z)) - (who.sunk || 0), yaw: p.yaw, r: who.sunk ? 0 : 0.4, use: { label: 'Talk', icon: 'talk', r: who.reach, act: () => meet(pn) },
      draw: (t, opaque) => {
        const dx = H.x - t.x, dz = H.z - t.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz); if (d < 9 && !who.fixed) t.yaw += Q.angDiff(want, t.yaw) * 0.06;
        if (d < 5.5 && !pn.greet && !pn.waved) { pn.greet = 1.6; pn.waved = true; } if (d > 12) pn.waved = false; pn.greet = Math.max(0, pn.greet - (Q.dt || 0));
        const act = U.dlg && Q.near === t ? 'talk' : pn.greet > 0.1 ? 'wave' : null, j = pn.anim.pose(Q.dt || 0, { amp: 0, phase: 0, act, look: d < 8 ? clamp(Q.angDiff(want, t.yaw), -1.1, 1.1) : null, stoop: who.old ? 0.14 : 0 });
        t.obj.set(Q.scaled(M.trs(t.x, t.y, t.z, t.yaw), FIG, FIG, FIG), null, 0, 4, 0, 0, j); opaque.push({ mesh: pn.mesh, obj: t.obj, count: pn.mesh.count });
      } });
    Z.folk.push(pn);
  }
  const FACTS = {
    tea: (n) => `${n} keeps the tea house in ${VALLEY}, where travellers rest: brisk and kindly, and she hears every traveller\u2019s news. A cup of her tea costs 5 mon and mends every blossom of health; she fills a flask of plum tea for 14 mon.`,
    potter: (n) => `${n} is the potter at the climbing kiln in ${VALLEY}: slow-spoken, clay to the elbows, proud of his glazes. For 35 mon he makes a larger tea flask, with which the wayfarer can carry eight flasks of plum tea instead of five.`,
    fisher: (n) => `${n} fishes from the plank stage on the pond in ${VALLEY}: patient, sparing with words, fond of the heron. ${n} lends a line and hook to anyone who asks. Carp bite all day, sweetfish in summer and autumn, catfish after dark, and a golden koi is said to live in the pond. The whole art: cast, wait for the float to dip, and strike at once.`,
    bather: (n) => `${n} is an old man who spends his days in the hot spring in ${VALLEY}: cheerful, a little deaf, full of old stories. He knows that people long ago buried what they valued, and roughly where. Soaking in the spring mends every blossom of health.`,
  };
  function meet(pn) {
    if (!st.met.includes(pn.role)) { st.met.push(pn.role); led.met++; credit(); }
    const n = pn.name, bye = { label: 'Farewell' }, talk = { label: 'Talk', act: () => chat(pn) };
    if (pn.role === 'tea') {
      const full = Q.pack.count('tea') >= Q.pack.max('tea');
      U.say([[n, 'Sit, sit. You look as though the road has been using you hard.']], null, [
        { label: 'A cup of tea \u00b7 5 mon', pri: true, off: H.mon < 5, act: () => { H.mon -= 5; H.hp = H.max; sound.sfx('heal'); Q.burst(H.x, H.y + 1.1, H.z, 8, [1.5, 0.75, 0.85], 2.2); const r = Z.rumour(); save(); U.say([['', 'It is hot, and a little smoky, and exactly what was wanted. Every blossom mends.'], [n, r ? `A carter was through yesterday. He spoke of ${r}. I have marked it for you.` : 'You have seen more of this valley than I have, by now. Come back and tell me about it.']]); } },
        { label: full ? 'Your flasks are full' : 'Fill a flask \u00b7 14 mon', off: full || H.mon < 14, act: () => { if (Q.pack.add('tea', 1, true)) { H.mon -= 14; sound.sfx('coin'); save(); U.say([[n, 'Plum, from my own tree. Keep it stoppered.']]); } } }, talk, bye]);
    } else if (pn.role === 'potter') {
      const has = Q.pack.flask;
      U.say([[n, has ? 'How is the flask holding? No, do not tell me. If it leaks, I do not want to know.' : 'Mind the shelves. Everything on them took me three days.']], null, [
        ...(has ? [] : [{ label: 'A larger flask \u00b7 35 mon', pri: true, off: H.mon < 35, act: () => { H.mon -= 35; Q.pack.flask = 1; sound.sfx('item'); Q.pose(1.2); craft('pottery'); U.say([[n, 'Ash glaze, twice fired. It will carry eight where your old one carried five. And look closely at the foot: that is how a pot should stand.']], () => U.card('The potter\u2019s flask', 'Carry eight flasks of plum tea', 'Yours')); } }]), talk, bye]);
    } else if (pn.role === 'fisher') {
      if (!led.rod) { led.rod = 1; save(); return U.say([[n, 'You are looking at the water the way I do. Here: a line, a hook, a float. Keep them.'], [n, 'Walk out to the end of the stage and cast. When the float dips, strike. Not before. Not after.']], () => U.card('Line and hook', 'Cast from the end of the fishing stage', 'Lent for good')); }
      const best = Object.entries(led.fish).sort((a, b) => b[1] - a[1])[0];
      const dare = wager(); U.say([[n, best ? `${best[1]} cm of ${FISH[best[0]][0].toLowerCase()}, I heard. The pond is talking about you.` : 'The end of the stage is yours. I shall try not to watch.']], null, [{ label: 'Trade', pri: true, act: () => fishTrade(pn) }, { label: dare.done ? 'Today\u2019s dare is won' : 'Today\u2019s dare', off: dare.done, act: () => U.say([[n, `Before the sun goes down: a ${FISH[dare.id][0].toLowerCase()} of ${dare.cm} cm or better. ${dare.mon} mon says you cannot.`]]) }, talk, bye]);
    } else U.say([[n, pick(['Is that somebody? Come in, come in, there is room for six.', 'Ahh. I have been in here since the frost. I may never get out.'])]], null, [{ label: 'Ask what lies buried', pri: true, act: () => { const r = Z.rumour('dig'); U.say([[n, r ? `Buried? Oh, there is ${r}. My grandfather helped dig the hole. Or filled it in. One of the two. I have put it on your map.` : 'Buried? You have dug up everything I ever heard of. The valley is lighter for it.']]); } }, talk, bye]);
  }
  // the fisher trades: catches for mon, and what comes out of the water for what comes off the land. One dare a day
  const wager = () => { const s = S.day * 7 + 3, id = ['carp', 'ayu', 'catfish', 'carp'][s % 4], [, lo, hi] = FISH[id], cm = Math.round(lo + (hi - lo) * (0.34 + (s * 13 % 10) / 28)); return { id, cm, mon: 25 + Math.round((cm - lo) / (hi - lo) * 60), done: led.dare === S.day }; };
  function fishTrade(pn) {
    const n = pn.name, P = Q.pack, have = P.count('fish'), again = () => fishTrade(pn), pr = (v) => Q.path.pay(v), each = Math.max(5, Math.round(7 * (Q.X.soc?.E.price?.rice ? Math.min(1.7, Math.max(0.7, Q.X.soc.E.price.rice / 20)) : 1))), swap = [['timber', 1, 'fish', 3, 'The stage wants a plank.'], ['bun', 3, 'fish', 3, 'I am sick of fish.'], ['flask', 1, 'fish', 5, 'It is a cold job.'], ['rice', 3, 'fish', 2, 'Rice does not wriggle.'], ['tea', 1, 'fish', 3, 'Something hot, for once.']].filter(s => P.count(s[0]) >= s[1]), nm = (id, k) => (k > 1 ? `${k} ${P.plural(id)}` : P.ITEMS[id].name.toLowerCase());
    U.say([[n, have ? 'Let me see them. Hm. Somebody has taught you.' : 'Buying, selling, or swapping? I do not mind which. The fish did not have a vote either.']], null, [
      ...(have ? [{ label: `Sell ${have > 1 ? `${have} fish` : 'a fish'} \u00b7 ${each * have} mon`, pri: true, act: () => { P.take('fish', have); H.mon += each * have; sound.sfx('coin'); Q.path.gain(2); save(); again(); } }] : []),
      { label: `Buy two fish \u00b7 ${pr(14)} mon`, off: H.mon < pr(14), act: () => { if (P.add('fish', 2, true) < 1) return toast('Your pack can hold no more fish.'); H.mon -= pr(14); sound.sfx('coin'); save(); again(); } },
      ...swap.slice(0, 2).map(([a, k, b, m, why]) => ({ label: `${nm(a, k)} for ${nm(b, m)}`.replace(/^./, c => c.toUpperCase()), act: () => { if (P.add(b, m, true) < 1) return toast('Your pack can hold no more fish.'); P.take(a, k); sound.sfx('item'); save(); U.say([[n, why]], again); } })),
      ...(led.hook ? [] : [{ label: `A better hook \u00b7 ${pr(45)} mon`, off: H.mon < pr(45), act: () => { H.mon -= pr(45); led.hook = 1; sound.sfx('item'); save(); U.say([[n, 'Bone, not iron. My mother carved it. The big ones trust it, poor things.']], () => U.card('Bone hook', 'Bigger fish, and longer to strike', 'Yours')); } }]),
      { label: `Where is there a pearl? \u00b7 ${pr(20)} mon`, off: H.mon < pr(20), act: () => { const w = Q.story.pointOut('pearl'); if (!w) return U.say([[n, 'You have had them all out of this river. It is looking quite plain.']], again); H.mon -= pr(20); sound.sfx('coin'); save(); U.say([[n, 'I saw one wink at me from the boat. I have put it on your map. If anybody asks, a heron told you.']]); } }, { label: 'That is all' }]);
  }
  function chat(pn) {                                                   // in their own words where the page may ask Claude; a written line otherwise
    const written = () => { const r = Z.rumour(); U.say([[pn.name, pn.lines[(Q.t | 0) % pn.lines.length]], ...(r ? [[pn.name, `If you are walking about: they speak of ${r}. I have marked it for you.`]] : [])]); };
    if (Q.talk.can()) Q.talk.person({ id: `site-${LAND ? LAND.id : 'home'}-${pn.role}`, name: pn.name, what: pn.what, facts: `True things about ${pn.name}, which must not be contradicted: ${FACTS[pn.role](pn.name)}`, lore: Z.lore(), hints: pn.hints, rumour: () => Z.rumour() }, written); else written();
  }

  // ---------------------------------------------------------------- rumours: places heard of but not yet seen
  const spots = () => [...ORDER.filter(id => st.at[id] && !found(id)).map(id => ({ id, x: st.at[id][0], z: st.at[id][1], hear: DEF[id].hear })), ...(st.digs || []).map((d, k) => ({ id: 'dig' + k, x: d[0], z: d[1], hear: 'something buried, long ago', dug: d[2] })).filter(d => !d.dug)];
  // mark the nearest place not yet known of; returns how to say where it is, or null when nothing is left to tell
  Z.rumour = (kind) => {
    const all = spots().filter(s => !rumoured(s.id)).sort((a, b) => toH(a) - toH(b)), open = kind === 'site' ? all.find(s => !s.id.startsWith('dig')) : kind ? all.find(s => s.id.startsWith(kind)) : all.find(s => !s.id.startsWith('dig')) || all[0]; if (!open) return null;      // (an old place before a hole in the ground)
    st.rum.push(open.id); sound.sfx('ui'); save(); return `${open.hear}, ${Q.story.bearing(open)}`;
  };
  Z.left = () => spots().filter(s => !rumoured(s.id)).length;           // how many are still unheard of
  Z.keeperKnows = () => {                                               // what the keeper of the lantern says when asked: she knows of three, the nearest
    const r = (st.f.kept || 0) < 3 ? Z.rumour('site') : null; if (r) { st.f.kept = (st.f.kept || 0) + 1; save(); return `Old places? This valley is older than its village. They speak of ${r}. There: it is on your map.`; }
    return 'I have told you what I know. I keep one lantern by one road. ' + (st.at.teahouse ? 'Whoever pours the tea in a valley hears the rest.' : st.at.beacon ? 'From high ground you would see the rest for yourself.' : 'The rest you will have to walk into.');
  };
  Z.lore = () => { const here = ORDER.filter(id => st.at[id]); return here.length ? `Old places in this valley that people speak of: ${here.map(id => `${DEF[id].hear} (${found(id) ? 'the wayfarer has been there' : 'the wayfarer has not found it; it lies ' + Q.story.bearing({ x: st.at[id][0], z: st.at[id][1] })})`).join('; ')}.` : ''; };
  Z.places = () => st.found.filter(id => st.at[id]).map(id => [DEF[id].name.toLowerCase(), { x: st.at[id][0], z: st.at[id][1] }]);
  Z.safe = (x, z) => Z.folk.some(p => Math.hypot(x - p.thing.x, z - p.thing.z) < 10);
  const clamp12 = (v) => Math.max(6, Math.min(N - 6, Math.round(v / 12) * 12));
  Z.marks = () => {
    const out = [];
    for (const id of ORDER) { const a = st.at[id]; if (!a) continue; const d = DEF[id];
      if (found(id)) out.push({ id: 'site-' + id, kind: id, x: a[0], z: a[1], c: d.c, always: true, nopin: true, label: d.short, name: d.name, note: d.sub + '.' });      // (nopin: shown wherever it lies, but not crowded onto the corner map's rim)
      else if (rumoured(id)) out.push({ id: 'rum-' + id, kind: 'rumour', x: a[0], z: a[1], c: '#f3e6c4', always: true, nopin: true, label: '?', name: 'A rumour', note: `They speak of ${d.hear} hereabouts.` });
      else if (!Q.map?.known(a[0], a[1])) out.push({ id: 'unf-' + id, kind: 'rumour', x: clamp12(a[0]), z: clamp12(a[1]), c: '#c9c3b4', always: true, nopin: true, label: '', name: 'Something undiscovered', note: 'There is something out this way that you have not found.', unfound: true, markable: true }); }      // (only roughly where)
    for (const m of curios.marks()) out.push(m);
    (st.digs || []).forEach((d, k) => { if (!d[2] && (rumoured('dig' + k) || toH({ x: d[0], z: d[1] }) < 16)) out.push({ id: 'dig' + k, kind: 'dig', x: d[0], z: d[1], c: '#e9c98a', always: true, nopin: true, label: rumoured('dig' + k) ? 'Buried' : '', name: 'Turned earth', note: 'Something is buried here.' }); });
    return out;
  };

  // ---------------------------------------------------------------- things buried: three to a valley
  function bury() {
    const Rn = rng(SEED ^ 0x9e37), sy = Q.story, got = []; let guard = 0;
    const joined = (q) => [sy.keeperAt, sy.SITE[2].front].some(a => X.findPath(q.x, q.z, a.x, a.z));
    while (got.length < 3 && guard++ < 400) {
      const x = Math.floor(10 + Rn() * (N - 20)) + 0.5, z = Math.floor(10 + Rn() * (N - 20)) + 0.5;
      if (!okGround(x, z, 1.2, 0.6) || got.some(g => Math.hypot(g[0] - x, g[1] - z) < 26) || Math.hypot(x - sy.keeperAt.x, z - sy.keeperAt.z) < 22 || ORDER.some(id => st.at[id] && Math.hypot(st.at[id][0] - x, st.at[id][1] - z) < 9) || !joined({ x, z })) continue;
      got.push([x, z, 0]);
    }
    st.digs = got;
  }
  function mound(d, k) {
    const m = mk('mound', K.buildMound), g = mk('glint', K.buildGlint), y = heightAt(d[0], d[1]);
    const t = Q.add({ x: d[0], z: d[1], y, yaw: k * 2.1, mesh: m, gobj: R.object(), use: { label: 'Dig', icon: 'dig', r: 1.5, when: () => !d[2], act: () => {
      d[2] = 1; Q.pose(1.0); sound.sfx('build'); Q.after(0.3, () => sound.sfx('build')); Q.burst(t.x, y + 0.3, t.z, 12, [0.6, 0.45, 0.3], 3);
      Q.after(0.7, () => relic(['You dig where the earth has been turned. A hand\u2019s depth down, the staff strikes something that is not a stone.']));
    } } });
    t.draw = (tt, opaque, blended) => { if (d[2]) return; const s = 0.1 + 0.04 * Math.sin(Q.t * 3 + k); t.gobj.set(Q.scaled(M.trs(t.x, y + 0.55 + Math.sin(Q.t * 1.7 + k) * 0.08, t.z, 0), s, s, s), [1.6, 1.4, 0.8, 1], 0.9); blended.push({ mesh: g, obj: t.gobj, count: g.count }); };
    X.bare(d[0], d[1], 0.9); X.keepClear(d[0], d[1], 1.4);
  }

  // ---------------------------------------------------------------- the step: coming upon things, smoke and steam, the float
  let seekT = 0, wordsAsked = false;
  function discover(id) {
    const d = DEF[id]; st.found.push(id); st.rum = st.rum.filter(r => r !== id); led.places++; led.road[VALLEY] = (led.road[VALLEY] || 0) + 1;
    sound.sfx('find'); U.card(d.name, d.sub, 'You have found'); Q.map.reveal(st.at[id][0], st.at[id][1], 14);
    const n = st.found.length, of = ORDER.filter(k => st.at[k]).length; toast(n === of ? `Every old place in ${VALLEY} is found: ${of} of ${of}.` : `Old places found in ${VALLEY}: ${n} of ${of}.`);
    if (!wordsAsked && ['stones', 'jizo', 'graves'].some(k => st.at[k] && !st.insc[k])) { wordsAsked = true; compose(); }
    credit();
  }
  async function compose() {                                            // what is cut in this valley's stones, written by Claude if it can be had before anyone reads them
    if (!Q.talk?.write) return;
    const out = await Q.talk.write([`You are writing three short inscriptions for a gentle adventure game set in a Japanese river valley called ${VALLEY}, in an old Japan that never was. Each is cut into old stone and read by a passing wayfarer.`,
      'Reply with JSON only: no prose before or after, no code fence. Exactly this shape: {"stones":"","jizo":"","graves":""}',
      'stones: cut on the flat stone inside a ring of five standing stones, older than the village. One or two sentences, at most 24 words, a little mysterious. It may hint that the stones are different after dark.',
      'jizo: cut on a mossy stone beside six small wayside statues that watch over travellers. At most 24 words.', 'graves: cut on a stone in the burying ground of the valley\u2019s first settlers. At most 24 words, calm rather than sad.',
      'Use your own words only: do not quote, translate or adapt any existing poem, scripture, proverb or song. No names of real people or places. Plain words, fit for all ages.'].join('\n'), 40000);
    if (!out) return; let raw = null; try { raw = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)); } catch { return; }
    for (const k of ['stones', 'jizo', 'graves']) if (!st.insc[k] && raw && typeof raw === 'object') { const t = text(raw[k], 190, ''); if (t) st.insc[k] = t.replace(/^["\u201c]+|["\u201d]+$/g, ''); }
    save();
  }
  Z.step = (dt) => {
    if ((seekT -= dt) <= 0) { seekT = 0.3; for (const id of ORDER) { const a = st.at[id]; if (a && !found(id) && Math.hypot(a[0] - H.x, a[1] - H.z) < DEF[id].need + 5.5 && !U.dlg && Q.cut <= 0) { discover(id); break; } } }
    for (const s of smoke) {
      if ((s.x - H.x) ** 2 + (s.z - H.z) ** 2 > 2600 || (s.when && !s.when()) || Q.fx.length > 64 || Math.random() > dt * s.rate) continue;
      const w = s.spread || 0.12; Q.fxAdd('puff', { x: s.x + (Math.random() - 0.5) * w * 2, y: s.y, z: s.z + (Math.random() - 0.5) * w * 2, vx: (Math.random() - 0.5) * 0.3, vz: (Math.random() - 0.5) * 0.3, vy: s.rise * (0.7 + Math.random() * 0.6), g: -0.25, life: s.life * (0.7 + Math.random() * 0.6), s: s.size, col: s.col });
    }
    stepFish(dt); fauna.step(dt); curios.step(dt);
  };
  Z.draw = (opaque, blended) => fauna.draw(opaque, blended);
  const fauna = Z.fauna = createFauna(Q, Z);
  const curios = Z.curios = createCurios(Q, Z, { okGround, relic, credit, save, valley: VALLEY, seed: SEED });
  { const places = Z.lore; Z.lore = () => [places(), curios.brief()].filter(Boolean).join(' '); }      // small things by the way, and the valley's treasure (js/curios.js)

  // ---------------------------------------------------------------- the journal's Finds page, as data
  Z.view = () => {
    const here = ORDER.filter(id => st.at[id]), nx = RANKS[led.rank + 1], kinds = Object.keys(led.relics);
    return {
      valley: VALLEY, rank: { name: RANKS[led.rank].name, n: renown(), from: RANKS[led.rank].at, next: nx ? nx.at : null, nextName: nx ? nx.name : '', gift: nx ? nx.gift : '' },
      places: here.map(id => ({ done: found(id), name: found(id) ? DEF[id].name : rumoured(id) ? `Heard of: ${DEF[id].hear}` : 'Not yet found', note: found(id) ? DEF[id].sub : '' })),
      people: Z.folk.map(p => { const met = st.met.includes(p.role); return { done: met, name: met ? `${p.name}, ${p.what}` : 'Someone you have not met' }; }),
      beasts: Object.keys(BEASTS).map(id => { const seen = led.seen.includes(id); return { done: seen, name: seen ? BEASTS[id].name : 'Not yet seen', note: seen ? BEASTS[id].note : BEASTS[id].hint }; }),
      relics: RELICS.filter(r => led.relics[r[0]]).map(r => ({ name: r[1], n: led.relics[r[0]], note: r[2] })), relicKinds: kinds.length, relicAll: RELICS.length,
      words: ['stones', 'jizo', 'graves'].filter(id => st.f['read_' + id] && st.insc[id]).map(id => ({ where: DEF[id].name, text: st.insc[id] })),
      fish: Object.keys(FISH).map(id => ({ done: !!led.fish[id], name: led.fish[id] ? FISH[id][0] : 'Not yet caught', note: led.fish[id] ? `best ${led.fish[id]} cm` : '' })), rod: !!led.rod,
      foes: [...Object.keys(STILL), ...Object.keys(UNQUIET)].map(id => { const k = STILL[id] || UNQUIET[id], met = led.known.includes(id); return { done: met, name: met ? k.name : 'Not yet met', note: met ? `Its blow costs ${['half a blossom', 'a blossom', 'a blossom and a half'][k.harm - 1]} or more. ${k.trick}` : '' }; }),
      ...curios.view(),
      menaces: led.fallen.map(([n, t, how, v]) => ({ done: true, name: `${n} ${t}`, note: `${how === 'talked' ? 'talked into rest' : 'laid to rest'} in ${v}` })),
      crafts: led.crafts.map(id => CRAFT[id]), road: Object.entries(led.road).map(([name, n]) => ({ name, n, here: name === VALLEY })),
    };
  };

  // ---------------------------------------------------------------- keeping it
  Z.save = () => ({ at: st.at, found: st.found, met: st.met, f: st.f, digs: st.digs, rum: st.rum, insc: st.insc, cur: st.cur, hoard: st.hoard, ledger: led });
  const strs = (a, max) => (Array.isArray(a) ? a.filter(v => typeof v === 'string').slice(0, max) : []);
  function adopt(l) {                                                   // a ledger from a save or from the road: only what is known to be sound is taken
    if (!l || typeof l !== 'object') return;
    const n = (v) => (Number.isFinite(+v) ? Math.max(0, Math.round(+v)) : 0), o = newLedger();
    o.places = Math.max(led.places, n(l.places)); o.met = Math.max(led.met, n(l.met)); o.insc = Math.max(led.insc, n(l.insc)); o.foes = Math.max(led.foes, n(l.foes)); o.calm = Math.max(led.calm, n(l.calm)); o.curios = Math.max(led.curios, n(l.curios)); o.hoards = Math.max(led.hoards, n(l.hoards)); o.ckinds = [...new Set([...led.ckinds, ...strs(l.ckinds, 12)])].filter(id => CURIOS[id]);
    o.known = [...new Set([...led.known, ...strs(l.known, 20)])].filter(id => STILL[id] || UNQUIET[id]); { const a = Array.isArray(l.fallen) && l.fallen.length >= led.fallen.length ? l.fallen : led.fallen; o.fallen = a.filter(f => Array.isArray(f) && f.length >= 3).slice(0, 12).map(f => [text(f[0], 14, '?'), text(f[1], 36, ''), f[2] === 'talked' ? 'talked' : 'fought', text(f[3], 24, '')]); } o.rank = clamp(Math.max(led.rank, n(l.rank)), 0, RANKS.length - 1); o.rod = led.rod || l.rod ? 1 : 0; o.hook = led.hook || l.hook ? 1 : 0; o.dare = led.dare ?? (Number.isFinite(l.dare) ? l.dare : undefined);
    o.seen = [...new Set([...led.seen, ...strs(l.seen, 20)])].filter(id => BEASTS[id]); o.crafts = [...new Set([...led.crafts, ...strs(l.crafts, 8)])].filter(id => CRAFT[id]);
    for (const src of [led.relics, l.relics || {}]) for (const [id] of RELICS) if (n(src[id])) o.relics[id] = Math.max(o.relics[id] || 0, n(src[id]));
    for (const src of [led.fish, l.fish || {}]) for (const id in FISH) if (n(src[id])) o.fish[id] = Math.max(o.fish[id] || 0, Math.min(99, n(src[id])));
    for (const src of [led.road, l.road || {}]) for (const k of Object.keys(src).slice(0, 16)) if (n(src[k])) o.road[String(k).slice(0, 24)] = Math.max(o.road[k] || 0, Math.min(10, n(src[k])));
    led = o;
  }
  Z.carry = (l) => { adopt(l); teach(); };                              // arriving over the pass: the ledger of the road comes too
  Object.assign(Z.debug, { discover: (id) => discover(id), relic: (l) => relic(l), craft, credit, renown, fish });
  Z.load = (d) => {
    st = fresh(); led = newLedger();
    if (d && typeof d === 'object') {
      adopt(d.ledger); st.found = strs(d.found, 12).filter(id => DEF[id]); st.met = strs(d.met, 6); st.rum = strs(d.rum, 16); if (d.f && typeof d.f === 'object') for (const k of Object.keys(d.f).slice(0, 24)) if (Number.isFinite(+d.f[k])) st.f[k] = +d.f[k];
      if (d.insc && typeof d.insc === 'object') for (const k of ['stones', 'jizo', 'graves']) { const t = text(d.insc[k], 190, ''); if (t) st.insc[k] = t; }
      if (d.at && typeof d.at === 'object') for (const id of ORDER) { const a = d.at[id]; if (Array.isArray(a) && a.length === (id === 'pier' ? 4 : 3) && a.every(Number.isFinite) && a[0] > 4 && a[1] > 4 && a[0] < N - 4 && a[1] < N - 4) { st.at[id] = a.slice(0, 4); stand(id); } }
      if (Array.isArray(d.digs)) st.digs = d.digs.filter(g => Array.isArray(g) && Number.isFinite(g[0]) && Number.isFinite(g[1])).slice(0, 3).map(g => [g[0], g[1], g[2] ? 1 : 0]);
    }
    const t0 = performance.now(); Z.placedNow = !Object.keys(st.at).length;      // nothing kept for this valley yet: find ground for its old places now
    if (Z.placedNow) { try { choose(); } catch (e) { console.warn('old places could not be laid out', e); } }
    st.found = st.found.filter(id => st.at[id]);
    if (!st.digs) { try { bury(); } catch (e) { console.warn('nothing could be buried', e); st.digs = []; } }
    st.digs.forEach(mound);
    curios.load(d && typeof d === 'object' ? d : null); if (curios.laidNow) Z.placedNow = true;      // (new ground is taken: the roads are looked at again)
    teach(); Z.debug.ms = Math.round(performance.now() - t0);
  };
  return Z;
}
