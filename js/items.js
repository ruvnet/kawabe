import { WEAPONS, TEMPERS, GRADES, derive, describe, title } from './weapons.js';
// What the wayfarer carries. Key items are gifts of the story and are simply held; everything else is counted in the
// pack: things to use (one of them can sit on the quick button), materials, and what was found along the way.
export const ITEMS = {
  staff:   { name: 'Pilgrim\u2019s staff', cat: 'arms', icon: 'staff', desc: 'Balanced. Three blows in a row end in a wide sweep. The Autumn Shrine\u2019s rings fit only the staff.' },
  katana:  { name: 'Katana', cat: 'arms', icon: 'katana', price: 55, desc: 'A quick blade. Its blows come half again as fast as the staff\u2019s, but you must stand closer.' },
  tanto:   { name: 'Tant\u014d', cat: 'arms', icon: 'tanto', price: 28, desc: 'A short blade, quicker than anything else you can hold. It does most when it finds a foe\u2019s back.' },
  nodachi: { name: 'N\u014ddachi', cat: 'arms', icon: 'nodachi', price: 95, desc: 'A great blade as long as you are tall. Slow, but it sweeps wide and every blow lands hard.' },
  naginata: { name: 'Naginata', cat: 'arms', icon: 'naginata', price: 70, desc: 'A long pole with a curved blade. It reaches far and sweeps wide, and is slower for it.' },
  yari:    { name: 'Yari', cat: 'arms', icon: 'yari', price: 40, desc: 'A straight spear. It thrusts in a narrow line, further than anything else you can hold, and carries you forward.' },
  kanabo:  { name: 'Kanab\u014d', cat: 'arms', icon: 'kanabo', price: 80, desc: 'A studded club. Slow, but each blow lands much harder, throws things back, and goes straight through a guard.' },
  tessen:  { name: 'Tessen', cat: 'arms', icon: 'tessen', price: 30, desc: 'An iron war fan. Short and very quick; a blow that reaches you in mid-stroke is turned aside.' },
  yumi:    { name: 'Yumi', cat: 'arms', icon: 'yumi', price: 60, desc: 'A tall bow. It looses an arrow at what you face, from as far as seventeen paces, but takes a moment to draw.' },
  shuriken: { name: 'Shuriken', cat: 'arms', icon: 'shuriken', price: 35, desc: 'Thrown stars. Light and quick, from eleven paces; on the third beat three leave your hand at once.' },
  horoku:  { name: 'H\u014droku', cat: 'arms', icon: 'horoku', price: 85, desc: 'Fire pots, lobbed. Slow to throw, but each bursts where it lands and sets alight everything near.' },
  fists:   { name: 'Open hands', cat: 'arms', icon: 'fist', desc: 'What you were born with. Jab, cross and rising elbow, quicker than any blade, and always yours.' },
  ono:     { name: 'Ono', cat: 'arms', icon: 'ono', price: 42, desc: 'A woodsman\u2019s axe. Trees come down in a few strokes; so do most other things.' },
  kama:    { name: 'Kama', cat: 'arms', icon: 'kama', price: 48, desc: 'A sickle for each hand. Quick, close, and what they cut goes on weakening for a while.' },
  sai:     { name: 'Sai', cat: 'arms', icon: 'sai', price: 52, desc: 'A pair of iron prongs. They catch a blow in mid-stroke and slip past any guard.' },
  nito:    { name: 'Nit\u014d', cat: 'arms', icon: 'nito', price: 120, desc: 'A long sword and a short one together. The third stroke goes all the way round you.' },
  otsuchi: { name: '\u014ctsuchi', cat: 'arms', icon: 'otsuchi', price: 110, desc: 'A mallet as big as a barrel. Slow as winter, but it throws down whatever it finds.' },
  hook:    { name: 'Hook and line', cat: 'key', icon: 'hook', desc: 'Four iron claws on twenty paces of good rope. Where a mark shows, it will hold. Tap to be drawn up, hold to swing.' },
  rings:   { name: 'Autumn\u2019s rings', cat: 'key', icon: 'rings', desc: 'Brass rings for the staff, the gift of the Autumn Shrine. Every blow lands twice as hard.' },
  fox: { name: 'The wooden fox', cat: 'key', icon: 'fox', desc: 'Carved for a daughter\u2019s birthday, long ago, and carried under a monster\u2019s armour ever since. Akihiro left it facing the sunrise.' },
  lantern: { name: 'Ember lantern', cat: 'key', icon: 'lamp', desc: 'The gift of the Spring Shrine. Its flare snuffs wisps, kindles cold lanterns and burns hush-thorn.' },
  bell:    { name: 'Waking bell', cat: 'key', icon: 'bell', desc: 'The gift of the Summer Shrine. It stuns still things, cracks hush-glass and answers the great bell.' },
  // instruments (js/music.js): bought from Old Neiro, and played from here, anywhere
  koto:    { name: 'Travelling koto', cat: 'tune', icon: 'koto', max: 1, price: 150, desc: 'A short koto of seven strings in a cloth bag: half the instrument, and enough. Play it where people are; they stop, and some of them pay.' },
  shamisen: { name: 'Shamisen', cat: 'tune', icon: 'shamisen', max: 1, price: 110, desc: 'Three strings and a skin belly. It carries over a crowd, and after a good song somebody in the crowd always has something to tell.' },
  shakuhachi: { name: 'Shakuhachi', cat: 'tune', icon: 'shakuhachi', max: 1, price: 60, desc: 'A length of bamboo root with five holes. Played well, it mends the one who plays it.' },
  drum:    { name: 'Festival drum', cat: 'tune', icon: 'drum', max: 1, price: 90, desc: 'A small taiko on a shoulder strap. It puts heart into whoever hears it, builders most of all.' },
  rice:    { name: 'Rice ball', cat: 'use', icon: 'rice2', max: 9, price: 8, desc: 'Mends one blossom.' },
  tea:     { name: 'Plum tea', cat: 'use', icon: 'tea', max: 5, price: 20, desc: 'Mends three blossoms, and keeps the cold off for a minute.' },
  bun:     { name: 'Steamed bun', cat: 'use', icon: 'bun', max: 12, price: 6, desc: 'From the bakery, and still warm somehow. Mends one blossom.' },
  cake:    { name: 'Honey cake', cat: 'use', icon: 'cake', max: 4, price: 18, desc: 'Mends three blossoms. Better given than eaten: people remember it.' },
  flask:   { name: 'Flask of sake', cat: 'use', icon: 'sake', max: 3, price: 18, desc: 'It keeps the cold off for two minutes, and for one of them you strike harder.' },
  comb:    { name: 'Lacquer comb', cat: 'use', icon: 'comb', max: 3, price: 45, desc: 'Black, with a gold wave along the back. Not for you. For somebody.' },
  carrot:  { name: 'Carrot', cat: 'use', icon: 'carrot', max: 12, price: 3, desc: 'Any horse will hear you out for a carrot. Your own will do it for nothing, but ask it.' },
  mushroom: { name: 'Wood mushroom', cat: 'use', icon: 'mushroom', max: 6, desc: 'Gathered from a ring in the grass. Mends one blossom.' },
  fish:    { name: 'Grilled fish', cat: 'use', icon: 'fish', max: 6, desc: 'Caught from the fishing stage and cooked over the first fire you came to. Mends two blossoms.' },
  ginger:  { name: 'Ginger root', cat: 'use', icon: 'ginger', max: 6, price: 14, desc: 'It bites back. Mends one blossom, and for half a minute you run hotter and strike harder.' },
  ward:    { name: 'Paper ward', cat: 'use', icon: 'ward', max: 5, price: 24, desc: 'For half a minute, the next blow that would land is turned aside.' },
  oil:     { name: 'Lamp oil', cat: 'use', icon: 'oil', max: 5, price: 12, desc: 'The lantern and the bell are ready again at once.' },
  arrowfire: { name: 'Fire arrow', cat: 'mat', icon: 'yumi', max: 20, price: 5, desc: 'Pitch and cloth. It burns what it strikes, and what stands near. With a bow in hand, the Arrow button takes it up.' },
  arrowsong: { name: 'Whistle arrow', cat: 'mat', icon: 'yumi', max: 20, price: 4, desc: 'A turnip of carved horn that sings as it goes. Everyone looks where it lands, and not at you.' },
  arrowrope: { name: 'Rope arrow', cat: 'mat', icon: 'yumi', max: 20, price: 7, desc: 'It carries the line of your hook twice as far as your arm could.' },
  shard:   { name: 'Hush shard', cat: 'mat', icon: 'shard', max: 99, sell: 3, desc: 'Grey glass left where a still thing fell. The Keeper pays three mon apiece.' },
  charcoal: { name: 'Charcoal', cat: 'mat', icon: 'coal', max: 30, price: 8, give: ['wood', 5], desc: 'It has burned once already, and will burn hotter the second time. Smiths pay for it.' },
  timber:  { name: 'Timber', cat: 'mat', icon: 'wood', max: 20, price: 9, give: ['wood', 12], desc: 'A bundle of cut timber. Given to the village, its stores gain 12 wood.' },
  stone:   { name: 'Cut stone', cat: 'mat', icon: 'stone', max: 20, price: 9, give: ['stone', 8], desc: 'A load of dressed stone. Given to the village, its stores gain 8 stone.' },
  pearl:   { name: 'River pearl', cat: 'found', icon: 'pearl', desc: 'Eight lie hidden about the valley. Every four knit into a new blossom.' },
};
export const SECTIONS = [['use', 'Things to use'], ['arms', 'Arms'], ['tune', 'Instruments'], ['key', 'Key items'], ['mat', 'Materials'], ['found', 'Found']];
export const ARMS = ['ono', 'tanto', 'kama', 'sai', 'katana', 'nito', 'nodachi', 'naginata', 'yari', 'kanabo', 'otsuchi', 'tessen', 'yumi', 'shuriken', 'horoku'];
const HONE = [[40, 4], [90, 8], [160, 12]];                                // mon and hush shards to take an arm up one grade
const USE = ['rice', 'bun', 'tea', 'fish', 'mushroom', 'ginger', 'cake', 'flask', 'carrot', 'ward', 'oil', 'comb'];

export function createPack(Q) {
  const { H, sound } = Q, { S, toast } = Q.X;
  const P = { ITEMS, ARMS, TEMPERS, GRADES, bag: { rice: 1 }, quick: 'rice', news: new Set(), flask: 0, grades: {}, found: [] };
  P.max = (id) => { const n = id === 'tea' && P.flask ? 8 : ITEMS[id].max || 99; return Q.riding?.bags && n > 1 && n < 99 ? Math.ceil(n * 1.5) : n; };      // the potter's flask carries more
  P.count = (id) => (id === 'staff' || id === 'fists' ? 1 : id === 'rings' ? +!!H.rings : id === 'lantern' ? +!!H.lantern : id === 'bell' ? +!!H.bell : id === 'pearl' ? Q.story.T.pearls.length : P.bag[id] | 0);
  // put n of something in the pack; returns how many fitted
  P.add = (id, n = 1, quiet) => {
    const it = ITEMS[id], had = P.bag[id] | 0, got = Math.max(0, Math.min(n, P.max(id) - had)); if (!got) { if (!quiet) toast(`Your pack can hold no more ${plural(id)}.`); return 0; }
    P.bag[id] = had + got; P.news.add(id); if (it.cat === 'use' && !(P.bag[P.quick] > 0)) P.quick = id;
    if (!quiet) toast(`${got > 1 ? got + ' ' + plural(id) : it.name}: into your pack.`);
    return got;
  };
  P.take = (id, n = 1) => { if ((P.bag[id] | 0) < n) return false; P.bag[id] -= n; if (!P.bag[id]) { delete P.bag[id]; if (P.quick === id) P.quick = USE.find(k => P.bag[k] > 0) || id; } return true; };
  const plural = (id) => ({ charcoal: 'charcoal', arrowfire: 'fire arrows', arrowsong: 'whistle arrows', arrowrope: 'rope arrows', rice: 'rice balls', tea: 'flasks of plum tea', fish: 'fish', mushroom: 'mushrooms', ginger: 'ginger roots', carrot: 'carrots', bun: 'steamed buns', cake: 'honey cakes', flask: 'flasks of sake', comb: 'lacquer combs', ward: 'paper wards', oil: 'flasks of lamp oil', shard: 'hush shards', timber: 'bundles of timber', stone: 'loads of stone' })[id] || ITEMS[id].name;
  P.plural = plural;
  // why something cannot be used just now ('' if it can)
  P.why = (id) => {
    if (!(P.bag[id] > 0)) return 'You have none.';
    if (H.st === 'dead') return 'Not now.';
    if (id === 'comb') return 'It is not for you. Give it to somebody.';
    if ((id === 'rice' || id === 'tea' || id === 'fish' || id === 'mushroom' || id === 'bun' || id === 'cake') && H.hp >= H.max && !(id === 'tea' && Q.hazards?.chill > 0.3)) return 'You are not hurt.';
    if (id === 'ward' && H.ward > 0) return 'A ward is already about you.';
    if (id === 'oil' && !(H.lantern || H.bell)) return 'You carry nothing that needs it.';
    if (id === 'oil' && H.cdL <= 0 && H.cdN <= 0) return 'Lantern and bell are ready already.';
    return '';
  };
  P.use = (id) => {
    const no = P.why(id); if (no) { toast(no); return false; }
    if (id === 'carrot') { const h = Q.horse, r = h?.rec; P.take(id); if (r && h.st !== 'away' && Math.hypot(h.x - H.x, h.z - H.z) < 4) { r.bond = Math.min(100, r.bond + 6); h.wind = 1; sound.sfx('snort'); Q.burst(h.x, h.y + 1.5, h.z, 6, [1.6, 0.85, 0.9], 1.6); toast(`${r.name} takes it, breath and all, and is ready to run again.`); } else { H.hp = Math.min(H.max, H.hp + 1); sound.sfx('heal'); toast('You eat it yourself. It is a good carrot.'); } return true; }
    P.take(id);
    if (id === 'tea') H.chai = 60;                                      // hot, and it stays with you: a minute without feeling the cold
    if (id === 'ginger') { H.hp = Math.min(H.max, H.hp + 2); H.fire = 30; H.chai = Math.max(H.chai || 0, 30); sound.sfx('burn'); Q.burst(H.x, H.y + 1.2, H.z, 14, [2.2, 1.0, 0.3], 3.4); }
    else if (id === 'flask') { H.chai = Math.max(H.chai || 0, 120); H.brave = Math.max(H.brave || 0, 60); sound.sfx('heal'); }
    else if (id === 'rice' || id === 'tea' || id === 'fish' || id === 'mushroom' || id === 'bun' || id === 'cake') { H.hp = Math.min(H.max, H.hp + (id === 'rice' || id === 'mushroom' || id === 'bun' ? 2 : id === 'fish' ? 4 : 6)); sound.sfx('heal'); Q.burst(H.x, H.y + 1.1, H.z, 8, [1.5, 0.75, 0.85], 2.2); }
    else if (id === 'ward') { H.ward = 30; sound.sfx('item'); Q.fxAdd('ring', { x: H.x, y: H.y + 0.2, z: H.z, life: 0.7, r0: 0.3, r1: 2.2, col: [1.5, 1.4, 1.0] }); }
    else if (id === 'oil') { H.cdL = H.cdN = 0; sound.sfx('item'); Q.burst(H.x, H.y + 1.0, H.z, 6, [1.6, 1.1, 0.4], 2); }
    return true;
  };
  // arms: one of each kind at most, plus up to eight that were won or found, each of those a kind with a temper and a name of its own.
  // Any of them can be honed. Whichever is wielded is what Strike uses.
  const foundOne = (id) => P.found.find(a => a.id === id);
  P.arm = (id) => { const f = foundOne(id); return f ? { ...f, grade: P.grades[id] | 0 } : WEAPONS[id] ? { id, base: id, grade: P.grades[id] | 0, temper: null } : null; };
  P.has = (id) => id === 'staff' || id === 'fists' || (!!P.arm(id) && P.bag[id] > 0);
  P.stats = (id) => { const a = P.arm(id) || P.arm('staff'); return derive(a.base, a.grade, a.temper); };
  P.title = (id) => { const a = P.arm(id); return a ? title(a.base, a.grade, a.temper, a.name ? (a.grade ? `${a.name} (${GRADES[a.grade].toLowerCase()})` : a.name) : '') : ''; };
  P.describe = (id) => { const a = P.arm(id); if (!a) return ''; return (a.lore ? a.lore + ' ' : '') + (a.name || a.grade || a.temper ? describe(a.base, a.grade, a.temper) : ITEMS[id].desc + (id === 'staff' || id === 'fists' ? '' : ' ' + describe(a.base, 0, null).split('. ').slice(1).join('. '))); };
  const register = (a) => { ITEMS[a.id] = { name: a.name || title(a.base, 0, a.temper), cat: 'arms', icon: WEAPONS[a.base].icon, found: true, desc: '' }; };
  // an arm won or found: { base, temper, name, lore, from, grade }. Returns its id, or '' if it is not an arm at all.
  P.addArm = (a) => {
    if (!a || !WEAPONS[a.base] || a.base === 'staff') return '';
    if (P.found.length >= 8) { const drop = P.found.filter(f => f.id !== H.weapon).sort((x, y) => (P.grades[x.id] | 0) - (P.grades[y.id] | 0))[0]; if (drop) P.dropArm(drop.id, true); }
    const id = 'x' + (P.found.reduce((m, f) => Math.max(m, +f.id.slice(1) || 0), 0) + 1), one = { id, base: a.base, temper: TEMPERS[a.temper] ? a.temper : null, name: String(a.name || '').slice(0, 30), lore: String(a.lore || '').slice(0, 160), from: String(a.from || '').slice(0, 40) };
    P.found.push(one); register(one); P.bag[id] = 1; if (a.grade) P.grades[id] = Math.max(0, Math.min(3, a.grade | 0)); P.news.add(id); return id;
  };
  P.dropArm = (id, quiet) => { const f = foundOne(id); if (!f) return false; P.found = P.found.filter(a => a.id !== id); delete P.bag[id]; delete P.grades[id]; delete ITEMS[id]; if (H.weapon === id) H.weapon = 'staff'; if (!quiet) toast(`You leave ${f.name || 'it'} behind.`); return true; };
  // honing: the Keeper's people take an arm up a grade for mon and hush shards (cheaper once the village has smiths)
  P.honeCost = (id) => { const g = (P.arm(id) || {}).grade | 0; if (g >= 3 || !P.has(id)) return null; return { mon: Math.round(HONE[g][0] * (Q.X.soc?.knows('forge') ? 0.6 : 1)), shards: HONE[g][1], to: GRADES[g + 1] }; };
  P.hone = (id) => { const c = P.honeCost(id); if (!c) return false; if (H.mon < c.mon) { toast('Not enough mon.'); return false; } if ((P.bag.shard | 0) < c.shards) { toast(`It takes ${c.shards} hush shards. You have ${P.bag.shard | 0}.`); return false; }
    H.mon -= c.mon; P.take('shard', c.shards); P.grades[id] = ((P.grades[id] | 0) + 1); sound.sfx('build'); Q.after(0.25, () => sound.sfx('item')); toast(`${P.title(id)}: it bites deeper now.`); return true; };
  P.wielded = () => H.weapon || 'staff';
  // the next thing to fight with, in the order they stand in the pack
  P.armTitle = (a) => (a.name ? a.name : title(a.base, a.grade | 0, a.temper).toLowerCase());
  P.cost = (id) => Q.path.pay(ITEMS[id].price);
  P.icon = (d = 0) => { const L = P.owned(), i = L.indexOf(P.wielded()); return ITEMS[L[(i + d + L.length) % L.length] || 'staff'].icon; };
  P.owned = () => ['staff', 'fists', ...ARMS.filter(id => P.count(id) > 0), ...P.found.map(a => a.id)];
  P.swap = (d = 1) => { const L = P.owned(), i = L.indexOf(P.wielded()); return P.wield(L[(i + d + L.length) % L.length]); };
  P.wield = (id) => { if (!P.has(id) || ITEMS[id].cat !== 'arms') return false; H.weapon = id; sound.sfx('item'); toast(id === 'staff' ? 'You take up the staff again.' : id === 'fists' ? 'You put everything away and raise your hands.' : foundOne(id) && foundOne(id).name ? `You take up ${foundOne(id).name}.` : `You take up the ${P.title(id).toLowerCase()}.`); return true; };
  P.armsPrice = (id) => Q.path.pay(ITEMS[id].price * (Q.X.soc?.knows('forge') ? 0.6 : 1));      // cheaper once the village has smiths of its own
  P.buyArm = (id) => { const pr = P.armsPrice(id); if (P.count(id)) return false; if (H.mon < pr) { toast('Not enough mon.'); return false; } H.mon -= pr; P.bag[id] = 1; P.news.add(id); sound.sfx('coin'); toast(`${ITEMS[id].name}: yours. Open your pack to wield it.`); return true; };
  P.give = (id, all) => {
    const it = ITEMS[id]; if (!it.give || !(P.bag[id] > 0)) return 0; const n = all ? P.bag[id] : 1; P.take(id, n);
    S.res[it.give[0]] = Math.min(999, S.res[it.give[0]] + it.give[1] * n); Q.X.renderRes(); sound.sfx('coin'); toast(`The village stores gain ${it.give[1] * n} ${it.give[0]}.`); return n;
  };
  // the Keeper's trade
  P.wares = () => ['rice', 'tea', 'ward', 'oil', 'timber', 'stone'].filter(id => id !== 'oil' || H.lantern);
  P.buy = (id) => { const pr = P.cost(id); if (H.mon < pr) { toast('Not enough mon.'); return false; } if (!P.add(id, 1, true)) { toast(`Your pack can hold no more ${plural(id)}.`); return false; } H.mon -= pr; sound.sfx('coin'); return true; };
  P.sell = (id, all) => { const it = ITEMS[id]; if (!it.sell || !(P.bag[id] > 0)) return 0; const n = all ? P.bag[id] : 1; P.take(id, n); H.mon += Q.path.paid(it.sell * n); sound.sfx('coin'); return n; };
  // the pack as the journal shows it: sections of { id, n, item }
  P.view = () => SECTIONS.map(([cat, title]) => ({ cat, title, items: Object.keys(ITEMS).filter(id => ITEMS[id].cat === cat && (cat !== 'arms' || P.count(id) > 0)).map(id => ({ id, n: P.count(id), item: ITEMS[id], isNew: P.news.has(id) })) }));      // (arms: only those you hold; the rest are on the Keeper's list)
  P.quickState = () => { const n = P.bag[P.quick] | 0; return n > 0 ? { id: P.quick, n, icon: ITEMS[P.quick].icon, name: ITEMS[P.quick].name } : null; };
  P.words = () => { const have = USE.concat(['shard', 'timber', 'stone']).filter(id => P.bag[id] > 0).map(id => (P.bag[id] > 1 ? `${P.bag[id]} ${plural(id)}` : 'one ' + ITEMS[id].name.toLowerCase())); return have.length ? have.join(', ') : 'nothing to speak of'; };
  P.save = () => ({ bag: { ...P.bag }, quick: P.quick, flask: P.flask ? 1 : undefined, grades: Object.keys(P.grades).length ? { ...P.grades } : undefined, found: P.found.length ? P.found.map(a => ({ ...a })) : undefined });
  P.load = (d) => { if (!d) return; P.flask = d.flask ? 1 : 0; for (const f of P.found) delete ITEMS[f.id]; P.found = []; P.grades = {};
    for (const a of Array.isArray(d.found) ? d.found.slice(0, 8) : []) if (a && typeof a.id === 'string' && /^x\d+$/.test(a.id) && WEAPONS[a.base] && a.base !== 'staff') { const one = { id: a.id, base: a.base, temper: TEMPERS[a.temper] ? a.temper : null, name: String(a.name || '').replace(/[<>]/g, '').slice(0, 30), lore: String(a.lore || '').replace(/[<>]/g, '').slice(0, 160), from: String(a.from || '').replace(/[<>]/g, '').slice(0, 40) }; P.found.push(one); register(one); }
    if (d.grades && typeof d.grades === 'object') for (const id of Object.keys(d.grades).slice(0, 24)) if ((WEAPONS[id] || foundOne(id)) && d.grades[id] > 0) P.grades[id] = Math.min(3, d.grades[id] | 0);
    P.bag = {}; for (const id in d.bag || {}) if (ITEMS[id] && d.bag[id] > 0) P.bag[id] = Math.min(P.max(id), d.bag[id] | 0); if (ITEMS[d.quick]) P.quick = d.quick; P.news.clear(); };
  return P;
}
