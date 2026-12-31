// The far road. Beyond the pass lie other valleys, as many as the wayfarer cares to walk to. Each is the same kind of place
// as Kawabe (a river, two ponds, two hills, terraces, mountains all round) laid out differently, with its own name, its own
// village to found and its own travellers and errands; its shrines are already awake, so there is no hush to lift there.
//
// A valley is a small card: a name, names for its river, ponds and hills, a line of description, and a few plain choices
// about its shape. Claude writes the card when the page may ask it (checked field by field); otherwise it is written here.
// The shape itself always comes from makeGeo below, from a number, so a card cannot ask for ground the game cannot walk.
// Cards are kept in the browser (kawabe-lands); the one named by kawabe-land is read by js/geo.js as the page loads, so
// going to another valley is a reload. Each valley keeps its own save; what the wayfarer carries goes with them.
import { N, LAND, BIOMES, M as MAT } from './geo.js';
import * as P from './props.js';

const KEY_NOW = 'kawabe-land', KEY_ALL = 'kawabe-lands', KEY_CARRY = 'kawabe-carry';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const text = (v, max, fallback) => { const s = typeof v === 'string' ? v.replace(/[\u0000-\u001f<>{}\[\]\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : ''; return s.length >= 2 ? s : fallback; };
const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch { return d; } };
const VALLEYS = ['Shirase', 'Mizunara', 'Tsukimino', 'Aokawa', 'Kirigaoka', 'Fuyuno', 'Sasahara', 'Wakasugi', 'Kazemachi', 'Kumozawa', 'Hanamori', 'Tanigawa', 'Usugiri', 'Yamabuki', 'Nezasa', 'Otowa'];
const KEEPERS = ['Sada', 'Fumi', 'Nui', 'Kume', 'Yae', 'Matsu', 'Sayo', 'Tae', 'Haru', 'Ito', 'Mine', 'Kiku'], SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const PONDS = ['Heron Pond', 'Mirror Pond', 'Lotus Pond', 'Frog Pond', 'Moon Pond', 'Willow Pond', 'Crane Pond', 'Dragonfly Pond'], HILLS = ['Fox Hill', 'Pine Hill', 'Crow Hill', 'Bell Hill', 'Kite Hill', 'Maple Hill', 'Badger Hill', 'Cedar Hill'];
const RIVERS = ['The Shira', 'The Mizu', 'The Ao', 'The Kiri', 'The Tani', 'The Oto', 'The Usu', 'The Hana'];
// what a valley is known for (its card's `biome`; js/geo.js grows the trees), and how to say so
export const GROWTH = { maple: ['A valley of maples', 'Maples crowd the banks, red as lacquer.', 'its maples'], ginkgo: ['A valley of ginkgos', 'Tall ginkgos stand along the water like green-gold candles.', 'its tall ginkgo trees'],
  cedar: ['A valley of cedars', 'Great cedars stand over everything, straight as temple pillars.', 'its great cedars'], birch: ['A valley of birches', 'White birches stand in the meadows, with heather between them.', 'its white birches and heather'],
  bamboo: ['A valley of bamboo', 'Bamboo has taken half the valley, and it never stops whispering.', 'its groves of bamboo'] };
// every valley has something hidden in it: an old arm, named on its card, buried where a menace's leavings will point (js/sites.js)
const HOARD_ARMS = ['tanto', 'katana', 'nodachi', 'naginata', 'yari', 'kanabo', 'tessen', 'yumi'], HOARD_TEMPERS = ['ember', 'frost', 'gale', 'thunder', 'moon', 'spirit'];
const strict = (v, max, fallback) => (typeof v === 'string' && !/[<>{}\[\]\\`]/.test(v) ? text(v, max, fallback) : fallback);      // words from outside that look like markup are not words
const HOARD = ['Heron\u2019s Patience', 'the Pass-Opener', 'Snowmelt', 'Old Promise', 'the Quiet Edge', 'Lantern-Keeper', 'Seven Fords', 'Dusk Finch', 'the Borrowed Year', 'Mountain Shadow', 'Last Ferry', 'Wren-Song', 'the Long Thaw', 'Pine-Needle', 'Stone Lullaby', 'Barley Wind'];

// what is hidden in a valley: from its number, with whatever a card's writer gave for it laid over that
export function hoardFor(seed, name, tr = {}) {
  seed = (seed >>> 0) || 1; if (!tr || typeof tr !== 'object') tr = {};
  return { base: HOARD_ARMS.includes(tr.base) ? tr.base : HOARD_ARMS[(seed >>> 7) % HOARD_ARMS.length], temper: HOARD_TEMPERS.includes(tr.temper) ? tr.temper : HOARD_TEMPERS[(seed >>> 3) % HOARD_TEMPERS.length],
    name: strict(tr.name, 26, HOARD[(seed >>> 4) % HOARD.length]), lore: strict(tr.lore, 150, `Hidden in ${name} by someone who meant to come back for it, and never did.`) };
}
// ---------------------------------------------------------------- the shape of a valley, from a number and a few choices
export function makeGeo(seed, o = {}) {
  let s = (seed >>> 0) || 1; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, R = (a, b) => a + r() * (b - a), f4 = (v) => +v.toFixed(4);
  // the river keeps to the middle third, so that both banks have room for a hill and a pond
  const rc = R(0.42, 0.50), ra = [R(4, 6.5), R(1.5, 3), R(2.5, 4)], rf = [R(0.07, 0.10), R(0.17, 0.25), R(0.028, 0.040)], rp = [R(0, 6.28), R(0, 6.28), R(0, 6.28)];
  const river = (z) => N * rc + ra[0] * Math.sin(z * rf[0] + rp[0]) + ra[1] * Math.sin(z * rf[1] + rp[1]) + ra[2] * Math.sin(z * rf[2] + rp[2]);
  const road = clamp(rc + R(0.26, 0.30), 0.66, 0.80), roadX = N * road, placed = [];                       // everything set down so far: [x, z, the room it keeps round itself]
  const gN = o.gorge === 'north' ? 30 : 0, gS = o.gorge === 'south' ? 30 : 0;                               // hills and ponds keep out of a gorge
  // The crossing: a low place on both banks where a bridge can stand, clear of the gorge and of the pool where the bell house is.
  // It is chosen first, and ponds, streams, hills and terraces all keep their distance from it.
  const cross = o.gorge === 'north' ? R(46, 56) : o.gorge === 'south' ? R(30, 44) : R(32, 50), poolZ = o.gorge === 'south' ? R(62, 72) : R(72, 84);
  placed.push([river(cross), cross, 16], [river(poolZ) + 12.5, poolZ, 9]);
  const clear = (x, z, gap) => { let m = 1e9; for (const q of placed) m = Math.min(m, Math.hypot(q[0] - x, q[1] - z) - q[2] - gap); return m; };
  const free = (x, z, room, gap) => x > 12 && x < N - 12 && z > 12 && z < N - 12 && Math.abs(x - river(z)) > room && !(z > N - 24 && Math.abs(x - roadX) < 12) && clear(x, z, gap) > 0;
  // side: -1 west of the river, +1 east, 0 either. Hills and ponds stay 26 m in from their own side, so there is always a way round them.
  // If the ground is crowded the gap asked for shrinks; a hill or a pond (must) always lands somewhere, at the roomiest spot tried.
  const put = (side, room, z0, z1, keep, gap, must) => {
    const at = () => { const z = R(z0, z1), rx = river(z); return [side < 0 ? R(26, Math.max(27, rx - room)) : side > 0 ? R(Math.min(N - 27, rx + room), N - 26) : R(13, N - 13), z]; };
    for (let relax = 0; relax < 3; relax++) for (let i = 0; i < 60; i++) { const [x, z] = at(); if (free(x, z, room - relax * 2, gap * (1 - relax * 0.3))) { placed.push([x, z, keep]); return [x, z]; } }
    if (!must) return null;
    let best = null, bm = -1e9; for (let i = 0; i < 80; i++) { const [x, z] = at(), m = Math.min(clear(x, z, 0), Math.abs(x - river(z)) - room); if (m > bm) { bm = m; best = [x, z]; } }
    placed.push([best[0], best[1], keep]); return best;
  };
  const p1 = put(1, 21, 16 + gN, N - 34 - gS, 13, 8, true), p2 = put(-1, 20, 18 + gN, N - 18 - gS, 13, 8, true);
  // each pond drains to the river by a stream; nothing else is set down on a stream
  const mid = (p) => {
    // it meets the river a little up- or downstream of the pond, whichever stays clear of the crossing and the pool
    const away = (q) => Math.min(Math.abs(N * q - cross), Math.abs(N * q - poolZ)), sg = r() < 0.5 ? 1 : -1, tries = [0.09 * sg, -0.09 * sg, 0.17 * sg, -0.17 * sg].map(d => clamp(p[1] / N + d, 0.1, 0.9));
    const rz = tries.find(q => away(q) >= 15) ?? tries.reduce((a, q) => (away(q) > away(a) ? q : a)), rx = river(N * rz), m = [(p[0] + rx) / 2 + N * R(-0.03, 0.03), (p[1] + N * rz) / 2];
    for (const [a, c] of [[p, m], [m, [rx, N * rz]]]) for (const t of [0.25, 0.5, 0.75, 1]) placed.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, 7]);
    return [f4(m[0] / N), f4(m[1] / N), f4(rz)];
  };
  const m1 = mid(p1), m2 = mid(p2);
  const h1 = put(-1, 17, 16 + gN, N - 16 - gS, 20, 10, true), h2 = put(1, 18, 18 + gN, N - 30 - gS, 20, 10, true);
  const terraces = []; for (let k = 0, want = clamp(o.terraces ?? 3, 0, 4); k < want; k++) { const t = put(0, 15, 12, N - 12, 9, 15, false); if (t) terraces.push([f4(t[0] / N), f4(t[1] / N), f4(R(3.5, 5.8)), f4(R(10, 14))]); }
  const gv = put(1, 13, 20, N - 30, 9, 5, false);                                                        // a bamboo grove, east of the river, if there is room for one
  let spur = null; if (o.spur) for (let i = 0; i < 20 && !spur; i++) { const z = R(34, 86), bx = N * R(0.80, 0.84), bz = z + R(-4, 4); if ([0, 0.25, 0.5, 0.75, 1].every(t => placed.every(p => Math.hypot(p[0] - (bx + (N + 4 - bx) * t), p[1] - (bz + (z - bz) * t)) > 12 + p[2])) && Math.abs(bx - river(bz)) > 20) spur = { a: [f4(1 + 4 / 120), f4(z / N)], b: [f4(bx / N), f4(bz / N)], h: f4(R(5, 7)), w: f4(R(4, 5.2)) }; }
  return { rc: f4(rc), ra: ra.map(f4), rf: rf.map(f4), rp: rp.map(f4), pool: f4(poolZ / N), cross: +cross.toFixed(2), grove: gv ? [f4(gv[0] / N), f4(gv[1] / N)] : null, road: f4(road), ponds: [[f4(p1[0] / N), f4(p1[1] / N), f4(R(4.6, 5.8))], [f4(p2[0] / N), f4(p2[1] / N), f4(R(4.2, 5.4))]], mids: [m1, m2],
    hills: [[f4(h1[0] / N), f4(h1[1] / N), f4(R(3.6, 5.4)), f4(R(8, 10))], [f4(h2[0] / N), f4(h2[1] / N), f4(R(3.6, 5.4)), f4(R(8, 10))]], terraces, spur,
    gorge: o.gorge === 'north' ? [36, 20] : o.gorge === 'south' ? [N - 36, N - 20] : null, edge: f4(R(2.6, 4.2)), ox: f4(R(0, 400)), oz: f4(R(0, 400)), relief: clamp(o.relief ?? 1, 0.85, 1.3) };
}
const RELIEF = { gentle: 0.88, rolling: 1.05, steep: 1.25 };
// Turns whatever came back into a card. Anything missing or odd is replaced; the shape is always made here.
export function checkLand(raw, n, seed, taken = [], keepers = []) {
  const o = raw && typeof raw === 'object' ? raw : {}, pickN = (list, k) => list[(seed + k * 7) % list.length], unused = (list, used) => { const f = list.filter(v => !used.includes(v)); return f.length ? f[seed % f.length] : ''; };
  let name = text(o.name, 14, '').replace(/[^\p{L}\- ]/gu, '').trim(); if (name.length < 3 || taken.includes(name) || /kawabe/i.test(name)) name = unused(VALLEYS, taken) || 'Valley ' + n;
  const relief = RELIEF[o.relief] ? o.relief : pickN(['gentle', 'rolling', 'steep'], 1), gorge = ['none', 'north', 'south'].includes(o.gorge) ? o.gorge : pickN(['none', 'north', 'south'], 2), season = SEASONS.includes(o.season) ? o.season : pickN(SEASONS, 8);
  const terraces = Number.isFinite(+o.terraces) ? clamp(Math.round(+o.terraces), 0, 4) : 2 + (seed % 3), spur = typeof o.spur === 'boolean' ? o.spur : seed % 2 === 0;
  // the old woman who keeps this valley's stone lantern: a given name, said with 'Old' before it as Kawabe says Old Toki
  let kn = text(o.keeper, 16, '').replace(/^old\s+/i, '').replace(/[^\p{L}\-]/gu, '').slice(0, 9); kn = kn.length >= 2 ? kn[0].toUpperCase() + kn.slice(1).toLowerCase() : '';
  if (!kn || /^toki$/i.test(kn) || keepers.includes('Old ' + kn)) kn = unused(KEEPERS, keepers.map(k => k.replace(/^Old /, ''))) || KEEPERS[seed % KEEPERS.length];
  const sight = { gentle: 'Low green ground, the river wandering through it as if in no hurry at all.', rolling: 'A valley of folded ground and stepped fields, with the river bright between.', steep: 'Steep ground and long shadows; the river has cut itself deep here.' }[relief];
  const biome = BIOMES.includes(o.biome) ? o.biome : o.biome === 'blossom' ? null : [null, ...BIOMES][(seed >>> 13) % (BIOMES.length + 1)], tr = o.treasure && typeof o.treasure === 'object' ? o.treasure : {};
  const air = { spring: biome ? 'The air is soft, and everything is in new leaf.' : 'Blossom is out along the banks.', summer: 'The air is warm and loud with cicadas.', autumn: biome ? 'The leaves have turned, and the air smells of woodsmoke.' : 'The maples have turned, and the air smells of woodsmoke.', winter: 'Snow lies on the high ground, and your breath goes before you.' }[season];
  return { id: 'L' + n, name, seed, by: raw ? 'claude' : 'here', relief, season, keeper: { name: 'Old ' + kn, hue: (seed >>> 5) % 5, temper: (seed >>> 9) % 5 },
    names: { river: text(o.river, 22, pickN(RIVERS, 3)), pond1: text(o.pond1, 22, pickN(PONDS, 4)), pond2: text(o.pond2, 22, pickN(PONDS, 5) === pickN(PONDS, 4) ? PONDS[(seed + 3) % PONDS.length] : pickN(PONDS, 5)), hill1: text(o.hill1, 22, pickN(HILLS, 6)), hill2: text(o.hill2, 22, pickN(HILLS, 7) === pickN(HILLS, 6) ? HILLS[(seed + 5) % HILLS.length] : pickN(HILLS, 7)) },
    intro: text(o.intro, 230, biome ? `${sight} ${GROWTH[biome][1]} ${air}` : `${sight} ${air}`), ...(biome ? { biome } : {}),
    treasure: hoardFor(seed, name, tr),
    geo: makeGeo(seed, { relief: RELIEF[relief], terraces, gorge, spur }) };
}

export function createLands(Q) {
  const { X, H, U, sound } = Q, { R, toast } = X;
  const Z = { here: LAND, all: () => read(KEY_ALL, {}) };
  const ok = (() => { try { localStorage.setItem('kawabe-probe', '1'); localStorage.removeItem('kawabe-probe'); return true; } catch { return false; } })();
  const saveKey = (id) => 'kawabe-save-v7@' + id, others = () => Object.values(Z.all()).filter(l => !LAND || l.id !== LAND.id).sort((p, q) => (q.seen || 0) - (p.seen || 0));      // most lately walked first
  // The loading screen, brought back up for the journey: it stays through the reload, so the pass is one unbroken wait.
  const veil = (title, msg, wait, kick = 'The far road') => { const L = X.loading; if (!L) return; if (title == null) L.hide(); else L.show({ title, kick, msg, wait }); };
  // A browser keeps only so much. When there is no room left to save, the valley walked longest ago (never this one, never Kawabe) is let go.
  Z.makeRoom = () => {
    if (!ok) return false;
    try { localStorage.setItem('kawabe-probe', '1'); localStorage.removeItem('kawabe-probe'); } catch { return false; }      // nothing at all can be written: letting valleys go would not help
    const all = Z.all(), old = others().pop(); if (!old) return false;
    try { delete all[old.id]; localStorage.removeItem(saveKey(old.id)); localStorage.setItem(KEY_ALL, JSON.stringify(all)); } catch { return false; }
    toast(`The road to ${old.name} has grown over: this browser had no room left to keep that valley.`); return true;
  };
  let busy = false;
  // leave for another valley (or, with nothing named, for home): this one is saved as it stands, what is carried goes along
  function go(target) {
    X.persist(); busy = true;
    const pack = () => {
      localStorage.setItem(KEY_CARRY, JSON.stringify({ from: LAND ? LAND.name : 'Kawabe', hero: Q.save(), thread: Q.missions.thread, count: Q.missions.count }));
      const all = Z.all(), now = Date.now(); if (LAND && all[LAND.id]) all[LAND.id].seen = now; if (target) all[target.id] = { ...target, seen: now + 1 };
      localStorage.setItem(KEY_ALL, JSON.stringify(all)); if (target) localStorage.setItem(KEY_NOW, target.id); else localStorage.removeItem(KEY_NOW);
    };
    let done = false; for (let k = 0; k < 4 && !done; k++) { try { pack(); done = true; } catch { if (!Z.makeRoom()) break; } }
    if (!done) { try { localStorage.removeItem(KEY_CARRY); } catch { /* nothing was kept */ } busy = false; Q.cut = 0; veil(null); toast('The pass is closed: this browser will not keep what the journey needs.'); return; }
    Q.cut = 1e9; sound.sfx('awake'); (window.kawabeShowPrint && window.kawabeShowPrint(window.kawabePrintOf(target || null))), veil(target ? target.name : 'Kawabe', target ? 'Coming down from the pass\u2026' : 'Coming down into the valley\u2026', false, target ? 'The far road' : 'The road home'); setTimeout(() => (window.kawabeGo ? window.kawabeGo() : location.reload()), 450);      // (js/bootname.js: more than one way over the pass)
  }
  async function onward() {
    if (busy) return; busy = true; Q.cut = 1e9; veil('The far road', 'Climbing to the pass\u2026', true);
    let all = Z.all(); for (let k = 0; k < 4 && Object.keys(all).length >= 12; k++) { const old = others().pop(); if (!old) break; try { delete all[old.id]; localStorage.removeItem(saveKey(old.id)); localStorage.setItem(KEY_ALL, JSON.stringify(all)); } catch { break; } all = Z.all(); }      // a dozen valleys are remembered; beyond that the oldest road grows over
    const n = Object.keys(all).reduce((a, id) => Math.max(a, +id.slice(1) || 0), 0) + 1, seed = (Math.random() * 4294967295) >>> 0, taken = Object.values(all).map(l => l.name), keepers = Object.values(all).map(l => (l.keeper && l.keeper.name) || '');
    let raw = null;
    if (Q.talk?.write) {
      const prompt = ['You are naming a small river valley for a gentle adventure game set in old rural Japan. The player has just walked over a mountain pass into it.',
        'Reply with JSON only, no prose and no code fence, exactly this shape: {"name":"","season":"","biome":"","keeper":"","river":"","pond1":"","pond2":"","hill1":"","hill2":"","intro":"","relief":"","terraces":0,"gorge":"","spur":false,"treasure":{"name":"","lore":""}}',
        `name: an original Japanese-style place name for the valley, one word, at most 12 letters, not Kawabe and not one of: ${taken.join(', ') || 'none yet'}. No real places and no places from existing stories, films or games.`,
        `season: "spring", "summer", "autumn" or "winter": the time of year there as the wayfarer arrives.${Object.keys(all).length ? ' Valleys already seen: ' + Object.values(all).slice(-4).map(l => `${l.name} (${l.relief}, ${l.season || 'spring'}, ${l.biome || 'blossom'})`).join(', ') + '. Make this one unlike them.' : ''}`,
        'biome: what the valley is known for, one of: "blossom" (cherry trees and pines), "maple", "ginkgo", "cedar", "birch" (white birches and heather), "bamboo". Let the name and the intro fit it.',
        `keeper: an original Japanese-style given name, at most 8 letters, for the old woman who keeps the stone lantern by its road. Not Toki${keepers.filter(Boolean).length ? ', and not ' + keepers.filter(Boolean).map(k => k.replace(/^Old /, '')).join(' or ') : ''}.`,
        'river: what people there call the river, such as "The Shira" (at most 3 words). pond1, pond2: names for its two ponds. hill1, hill2: names for its two hills. Each at most 3 words, in English or simple romaji, all different.',
        'intro: two short sentences, at most 32 words in all, on what the wayfarer sees coming down from the pass, in that season. Plain and calm; nothing frightening.',
        'treasure: an old weapon that someone hid in this valley long ago. name: what it is called, at most 3 words, your own invention. lore: one sentence, at most 22 words, on who hid it and why they never came back. Nothing gruesome.',
        'relief: "gentle", "rolling" or "steep". terraces: how many terraced rises, 0 to 4. gorge: "none", "north" or "south" (where the river runs between rock walls). spur: true or false (a rocky ridge from the eastern mountains). Let these fit the intro.'].join('\n');
      // the pass is not kept waiting: if no card has come in a quarter of a minute, the one written here will do
      const out = await Promise.race([Q.talk.write(prompt, 20000).catch(() => null), new Promise((res) => setTimeout(() => res(null), 14000))]);
      if (out) { try { raw = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)); } catch { raw = null; } }
    }
    busy = false; go(checkLand(raw, n, seed, taken, keepers));
  }
  // valleys walked before, most lately walked first, five to a page
  function known(from = 0) {
    const list = others(), page = list.slice(from, from + 5);
    U.say([['', from ? 'Further back along the road:' : 'Valleys you have walked before:']], null, [...page.map(l => ({ label: `${l.name}, in ${l.season || 'spring'}`, act: () => go(l) })), ...(list.length > from + 5 ? [{ label: 'Further back\u2026', act: () => known(from + 5) }] : []), { label: 'Never mind' }]);
  }
  function openRoad() {
    if (busy) return;
    if (!ok) { U.say([['', 'The far road climbs to a pass. Today it is closed: this browser will not keep what the journey needs.']]); return; }
    const list = others(), opts = [{ label: 'On, to a valley I have not seen', pri: true, act: () => onward() }];
    if (list.length <= 2) for (const l of list) opts.push({ label: `Back to ${l.name}`, act: () => go(l) }); else { opts.push({ label: `Back to ${list[0].name}`, act: () => go(list[0]) }); opts.push({ label: 'To a valley walked before\u2026', act: () => known(0) }); }
    if (LAND) opts.push({ label: 'Home, to Kawabe', act: () => go(null) }); opts.push({ label: 'Stay here' });
    U.say([['', `The far road climbs out of ${LAND ? LAND.name : 'Kawabe'} to a pass. Beyond it lie other valleys. This one will be as you left it when you come back.`]], null, opts);
  }
  Z.open = openRoad;
  // the waymark where the road leaves the valley
  // It stands on the shoulder of the road at its very foot, where a few steps from the road's end reach it (not behind the roadside fence).
  const open = (i, j) => X.walkable(i, j) && !X.solid(i, j);
  const foot = () => {
    for (const [dx, dz] of [[1, 3], [1, 2], [0, 3], [2, 2], [-1, 3], [2, 1], [-1, 2], [2, -1], [-2, 1]]) {
      const i = Math.floor(X.road.x) + dx, j = Math.floor(X.road.z) + dz; if (!open(i, j)) continue;
      for (const [ax, az] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) { if (!open(i + ax, j + az)) continue; const path = X.findPath(X.road.x, X.road.z, i + ax + 0.5, j + az + 0.5); if (path && path.len < 9) return { i, j }; }
    }
    return X.nearestWalkable(X.road.x - 2.6, X.road.z + 1.2) || { i: Math.floor(X.road.x), j: Math.floor(X.road.z) };
  };
  const at = foot(), mark = R.mesh(P.buildWaymark());
  Z.gate = Q.add({ x: at.i + 0.5, z: at.j + 0.5, mesh: mark, r: 0.34, yaw: 0.5, use: { label: 'Far road', icon: 'flag', r: 2.4, act: () => openRoad() } });
  Z.mark = () => ({ id: 'gate', kind: 'gate', x: Z.gate.x, z: Z.gate.z, c: '#efe2c6', always: true, name: 'The far road', note: 'It climbs to a pass. Other valleys lie beyond.' });
  // called once the valley is up and the save is loaded: is the wayfarer arriving from somewhere else?
  Z.arrive = (fresh) => {
    const c = read(KEY_CARRY, null);
    // a valley beyond the pass has no hush to lift: its shrines are awake. Skipping the tale hands out the tale's gifts, and those are not this valley's to give.
    if (LAND && fresh) { const own = { hp: H.hp, max: H.max, dmg: H.dmg, lantern: H.lantern, bell: H.bell, rings: H.rings }; Q.story.skip(true); Object.assign(H, own); }
    if (c) {
      try { localStorage.removeItem(KEY_CARRY); } catch { /* it will be read again, harmlessly */ }
      const h = c.hero || {}; for (const k of ['hp', 'max', 'mon', 'dmg', 'lantern', 'bell', 'rings']) if (h[k] != null) H[k] = h[k];
      Q.pack.load(h.pack); if (h.look) Q.look2.load(h.look); if (h.path) Q.path.load(h.path); Q.gear.load(h.gear); Q.duels.load(h.duels); Q.stable.carry(h.stable); Q.air.carry(h.air); Q.trade.carry(h.trade); Q.music.carry(h.music); if (h.horse) Q.horse.met = Q.horse.told = true; H.weapon = h.weapon && Q.pack.count(h.weapon) ? h.weapon : 'staff'; if (h.sites) Q.sites.carry(h.sites.ledger); if (c.thread) Q.missions.thread = c.thread; Q.missions.count = Math.max(Q.missions.count, c.count | 0);
      Q.place(X.road.x, X.road.z - 2.5, Math.PI);
    }
    if (c || (LAND && fresh)) X.persist();
    if (LAND && (c || fresh)) {
      const S = X.S, resting = !S.evolve && S.year <= 800;                  // until its years begin to pass, the valley stays in the season it was found in
      U.card(LAND.name, fresh ? `${LAND.biome && GROWTH[LAND.biome] ? GROWTH[LAND.biome][0] : 'A valley'} beyond the pass` : 'The valley is as you left it', resting ? (LAND.season || 'spring').replace(/^./, (m) => m.toUpperCase()) : `Year ${S.year}`);
      if (fresh) Q.after(1.5, () => { if (!U.dlg) U.say([['', LAND.intro]]); });
    }
    else if (c) U.say([['', 'Kawabe again. The road home always seems the shorter one.']]);
  };
  // a new game forgets every valley: the cards, each valley's save, and anything in the pack on the pass
  Z.forget = () => { try { for (const k of Object.keys(localStorage)) if (k.startsWith('kawabe-save-v7') || k === KEY_NOW || k === KEY_ALL || k === KEY_CARRY) localStorage.removeItem(k); } catch { /* nothing kept, nothing to forget */ } };
  Z.debug = { go, openRoad, onward, known, others };
  return Z;
}
