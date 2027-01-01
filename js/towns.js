// Great towns and walled castles out in the country (docs/adr/0061). Where each stands, and what stands in it, follows from the world's
// seed (js/beyond.js, js/townplan.js). Coming within sight of one, it is put up: its buildings and walls as a few large meshes, its people,
// its doors. Its shops can be gone into and traded at, the lord of a castle receives in his keep, and once found it is on the map.
import { KINDS as COMMS, STOPS, shapes } from './communities.js';
import { MB, M, C, MATS, KIT, buildInto, hipRoof, lantern } from './geo.js';
import { sizeOf } from './townplan.js';
import { ROAD, KEEP, SIZE as TRADE_ROOM } from './tradehouse.js';

const GREAT = 640, COMM = 330, RAISE = 200, FIT = { pd: 0.35, drop: 0.15, steps: 1 };
const ENTER = { house: 1, hall: 1, inn: 1, tea: 1, ramen: 1, bakery: 1, sake: 1, smithy: 1, music: 1 }, SELLS = { shop: 1, market: 1 };
const ROOF = { col: C.tile, col2: C.tile2, under: C.tileD, rings: 4, thick: 0.22, pow: 1.35 };
const INDIGO = [0.13, 0.17, 0.34], GOLD = [0.86, 0.64, 0.20];
const NAMES = ['Sayo', 'Tome', 'Osen', 'Ine', 'Fuyu', 'Chiyo', 'Rin', 'Naka', 'Genta', 'Kichi', 'Jinbei', 'Sosuke', 'Tokuzo', 'Matsuji', 'Heiji', 'Yasuke', 'Hana', 'Tae', 'Shinpei', 'Goro'];

// ---------------------------------------------------------------- the shapes, each in its own frame with +z toward whoever comes to it
const slit = (mb, x, y, z, w, h, side) => mb.box(x, y, z, side ? 0.06 : w, h, side ? w : 0.06, C.dark);
const SHAPES = {
  wall(mb, it) {
    const L = it.len;
    mb.frustum(0, -0.7, 0, L, 1.9, L, 1.3, 2.1, C.stone, C.stoneD); mb.box(0, 2.25, 0, L, 1.7, 0.8, C.plaster); mb.box(0, 1.46, 0, L, 0.14, 0.9, C.woodD);
    for (let x = -L / 2 + 1.1; x < L / 2 - 0.6; x += 2.1) slit(mb, x, 2.3, 0.41, 0.2, 0.36);
    mb.gable(-L / 2, L / 2, 3.08, 1.6, 0.55, 0.14, C.tile, C.tileD);
  },
  turret(mb) {
    mb.frustum(0, -0.7, 0, 6.4, 6.4, 5.4, 5.4, 3.5, C.stone, C.stoneD); mb.box(0, 3.9, 0, 4.8, 2.2, 4.8, C.plaster); mb.box(0, 2.88, 0, 4.9, 0.16, 4.9, C.woodD);
    for (const s of [-1, 1]) for (const q of [-1.2, 0, 1.2]) { slit(mb, q, 4.0, s * 2.41, 0.4, 0.7); slit(mb, s * 2.41, 4.0, q, 0.4, 0.7, true); }
    hipRoof(mb, 4, 10, 5.0, 6.8, 6.8, 1.3, { ...ROOF, tMax: 0.55 }); mb.box(0, 6.3, 0, 3.4, 2.0, 3.4, C.plaster);
    for (const s of [-1, 1]) { slit(mb, 0, 6.6, s * 1.71, 1.1, 0.6); slit(mb, s * 1.71, 6.6, 0, 1.1, 0.6, true); }
    hipRoof(mb, 4, 30, 7.3, 5.2, 5.2, 2.0, ROOF);
  },
  keep(mb) {
    mb.frustum(0, -0.7, 0, 17, 14, 13.8, 11.2, 4.5, C.stone, C.stoneD);
    let y = 3.8; const T = [[12.4, 9.8, 3.0], [10.0, 7.8, 2.8], [7.6, 6.0, 2.6], [5.4, 4.4, 2.4]];
    T.forEach(([w, d, h], i) => {
      mb.box(0, y + h / 2, 0, w, h, d, C.plaster); for (const yy of [y + 0.12, y + h - 0.12]) mb.box(0, yy, 0, w + 0.12, 0.18, d + 0.12, C.woodD);
      const nx = Math.floor(w / 1.9), nz = Math.floor(d / 2.2);
      for (let k = 0; k < nx; k++) { const x = -w / 2 + (k + 0.5) * w / nx; for (const s of [-1, 1]) slit(mb, x, y + h * 0.52, s * (d / 2 + 0.01), 0.6, h * 0.36); }
      for (let k = 0; k < nz; k++) { const z = -d / 2 + (k + 0.5) * d / nz; for (const s of [-1, 1]) slit(mb, s * (w / 2 + 0.01), y + h * 0.52, z, 0.6, h * 0.36, true); }
      if (i < 3) hipRoof(mb, 4, 40 + i * 20, y + h, w + 3.2, d + 3.2, 1.6, { ...ROOF, tMax: 0.5 });
      else { hipRoof(mb, 4, 40 + i * 20, y + h, w + 3.0, d + 3.0, 2.7, ROOF); const top = y + h + 2.7, hx = (w + 3.0) / 2 - (d + 3.0) / 2; mb.box(0, top + 0.08, 0, hx * 2 + 0.5, 0.24, 0.3, C.tileD);
        for (const s of [-1, 1]) { mb.beam([s * (hx + 0.1), top + 0.1, 0], [s * (hx + 0.45), top + 0.7, 0], 0.16, 0.09, GOLD, 6); mb.beam([s * (hx + 0.45), top + 0.7, 0], [s * (hx + 0.2), top + 1.15, 0], 0.09, 0.02, GOLD, 6); } }
      y += h + 0.42;
    });
    // the way in, through the stone
    mb.box(0, 1.4, 6.55, 2.6, 2.8, 1.0, C.dark); for (const s of [-1, 1]) mb.box(s * 1.5, 1.5, 7.05, 0.36, 3.0, 0.36, C.woodD); mb.box(0, 3.0, 7.05, 3.5, 0.32, 0.42, C.woodD);
    mb.push(M.trs(0, 0, 7.0, 0)); mb.gable(-2.1, 2.1, 3.3, 2.2, 0.8, 0.14, C.tile, C.tileD); mb.pop();
  },
  gate(mb) {
    for (const s of [-1, 1]) { mb.box(s * 4.4, 0.25, 0, 1.6, 1.1, 1.8, C.stone); mb.box(s * 4.4, 1.9, 0, 1.2, 3.2, 1.4, C.woodD); mb.box(s * 3.62, 1.45, -1.55, 0.18, 2.9, 2.0, C.wood); }
    mb.box(0, 3.45, 0, 10.4, 0.55, 1.7, C.wood); mb.box(0, 4.75, 0, 9.2, 2.1, 2.7, C.plaster); mb.box(0, 3.8, 0, 9.3, 0.18, 2.8, C.woodD);
    for (const s of [-1, 1]) for (const q of [-3, -1, 1, 3]) slit(mb, q, 4.85, s * 1.36, 0.8, 0.7);
    hipRoof(mb, 4, 60, 5.75, 11.6, 4.8, 1.8, ROOF);
  },
  torii(mb) {
    for (const s of [-1, 1]) { mb.cyl(s * 2.4, -0.3, 0, 0.3, 0.24, 4.6, 10, C.red); mb.cyl(s * 2.4, -0.2, 0, 0.42, 0.38, 0.5, 10, C.stone); }
    mb.box(0, 3.45, 0, 5.4, 0.26, 0.28, C.red); mb.box(0, 4.3, 0, 6.2, 0.34, 0.42, C.red); mb.box(0, 4.55, 0, 6.7, 0.18, 0.54, C.woodD); mb.box(0, 3.88, 0, 0.24, 0.55, 0.2, C.red);
  },
  well(mb) {
    mb.cyl(0, 0, 0, 0.9, 0.85, 0.75, 12, C.stone); mb.cyl(0, 0.62, 0, 0.66, 0.66, 0.16, 12, C.dark);
    for (const s of [-1, 1]) mb.box(s * 1.0, 1.25, 0, 0.16, 2.5, 0.16, C.wood); mb.gable(-1.35, 1.35, 2.45, 1.7, 0.6, 0.12, C.woodD, C.woodD); mb.box(0, 2.2, 0, 2.1, 0.1, 0.1, C.woodD); mb.box(0, 1.55, 0, 0.3, 0.3, 0.3, C.woodL);
  },
  lantern(mb) { mb.cyl(0, 0, 0, 0.3, 0.26, 0.18, 8, C.stone); mb.cyl(0, 0.18, 0, 0.11, 0.11, 0.8, 8, C.stone); lantern(mb, 0, 1.2, 0, 0.34); mb.cyl(0, 1.45, 0, 0.36, 0.05, 0.3, 8, C.stoneD); },
  banner(mb, it) { const col = it.ly ? C.red : INDIGO; mb.cyl(0, 0, 0, 0.06, 0.05, 4.4, 6, C.woodD); mb.box(0.38, 3.15, 0, 0.66, 2.2, 0.04, col); mb.box(0.38, 3.6, 0, 0.34, 0.34, 0.06, C.white); mb.box(0.36, 4.3, 0, 0.8, 0.06, 0.06, C.woodD); },
  post(mb) { mb.cyl(0, 0, 0, 0.16, 0.14, 1.5, 8, C.wood); mb.box(0, 1.15, 0, 0.9, 0.14, 0.14, C.woodD); mb.cyl(0, 1.05, 0, 0.2, 0.2, 0.3, 8, C.thatch); },
  stall(mb) {
    for (const x of [-1.2, 1.2]) for (const z of [-0.7, 0.7]) mb.box(x, 1.1, z, 0.12, 2.2, 0.12, C.wood);
    mb.gable(-1.55, 1.55, 2.15, 2.1, 0.55, 0.08, C.red, C.woodD); mb.box(0, 0.8, 0.35, 2.4, 0.12, 0.8, C.woodL); mb.box(0, 0.4, 0.35, 2.2, 0.7, 0.5, C.woodD);
    for (const [x, c] of [[-0.8, GOLD], [-0.25, C.red], [0.3, C.bamboo], [0.85, C.white]]) mb.box(x, 0.98, 0.35, 0.4, 0.24, 0.5, c);
  },
};

Object.assign(SHAPES, shapes(C));

export function createTowns(Q) {
  const { X, H, U, sound } = Q, { R, toast } = X, beyond = X.beyond, Z = {}, live = new Map(), still = R.object();
  const worldOf = (it, lx, lz) => [it.x + lx * Math.cos(it.yaw) + lz * Math.sin(it.yaw), it.z - lx * Math.sin(it.yaw) + lz * Math.cos(it.yaw)];

  // what one walks into
  function solids(it) {
    const out = [], c = (lx, lz, rr) => { const [x, z] = worldOf(it, lx, lz); out.push({ x, z, rr }); };
    if (it.k === 'bld') {
      const [w, d] = sizeOf(it.kind); if (it.kind === 'tower') c(0, 0, 1.7); else if (it.kind === 'market') { for (const x of [-2.4, 2.4]) for (const z of [-1.6, 1.6]) c(x, z, 0.6); c(0, -0.6, 1.2); }
      else { const nx = Math.max(2, Math.round((w - 2.4) / 1.7) + 1), nz = Math.max(2, Math.round((d - 2.4) / 1.7) + 1); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) c(-(w / 2 - 1.2) + i * (w - 2.4) / (nx - 1), -(d / 2 - 1.2) + j * (d - 2.4) / (nz - 1), 1.3); }
    } else if (STOPS[it.k]) { for (const [x, z, r] of STOPS[it.k]) c(x, z, r); }
    else if (it.k === 'wall') { const n = Math.ceil((it.len - 1) / 1.1); for (let i = 0; i <= n; i++) c(-it.len / 2 + 0.5 + i * (it.len - 1) / n, 0, 0.8); }
    else if (it.k === 'turret') c(0, 0, 3.3);
    else if (it.k === 'keep') { for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) c(-6.3 + i * 2.52, -4.9 + j * 2.45, 1.85); }
    else if (it.k === 'gate') for (const s of [-1, 1]) c(s * 4.4, 0, 0.95);
    else if (it.k === 'torii') for (const s of [-1, 1]) c(s * 2.4, 0, 0.45);
    else if (it.k === 'well') c(0, 0, 1.05);
    else if (it.k === 'stall') c(0, 0.2, 1.3);
    else if (it.k !== 'banner') c(0, 0, 0.35);
    return out;
  }
  function meshOf(p, items) {
    const mb = new MB(); mb.ao = 0.38; mb.mats = MATS;
    for (const it of items) { mb.push(M.trs(it.x, p.y, it.z, it.yaw)); mb.mats = MATS; if (it.k === 'bld') buildInto(mb, it.kind, it.tier || 0, FIT); else SHAPES[it.k](mb, it); mb.pop(); }
    return R.mesh(mb.finish(), 18);
  }

  // ---------------------------------------------------------------- who is there
  const about = (p) => `lives at ${p.name} (the name means "${p.means}"), ${p.kind === 'castle' ? 'a walled castle with a tall keep and a few shops at its gate' : COMMS[p.kind] ? `a ${COMMS[p.kind].name}. ${COMMS[p.kind].said}` : 'a large market town with a shrine gate, shops and an inn'}, a long walk from the hamlet of Kawabe`;
  const chat = (p, v, role, lines) => () => Q.talk.person({ id: `town:${p.key}:${v.name}`, name: v.name, what: role, facts: `True things, which must not be contradicted: ${v.name} ${about(p)}.`, hints: ['What is it like here?', 'What should I see?', 'What lies further on?'] }, () => U.say([[v.name, lines[(p.seed + v.name.length + (X.S.day | 0)) % lines.length]]]));
  const nameOf = (p, n) => NAMES[((p.seed >>> 3) + n * 7) % NAMES.length];
  // someone to be found indoors: a traveller's build and clothes, with this town's name and words
  const indoors = (p, n, name, what, from, lines, body = ['gen', 'chiyo', 'suzu', 'isamu', 'elder'][(p.seed + n) % 5]) => { const b = ROAD[(p.seed + n * 5) % ROAD.length]; return { ...b, id: `tr-${p.key}-${n}`, name, what, from, lines, body }; };
  function doorway(p, it, n) {
    const b = { kind: it.kind, id: `${p.key}:${n}`, num: n, x: it.x, z: it.z, tier: it.tier || 0, done: true, away: true, fit: { y: p.y, ent: null } };
    const [w, d] = it.size || sizeOf(it.kind), [x, z] = worldOf(it, 0, d / 2 + 1.1); b.fit.ent = { x, z };
    if (TRADE_ROOM[it.kind]) { const k = KEEP[it.kind]; b.keeper = { ...k, id: `k-${it.kind}-${p.key}` }; }
    else { const who = nameOf(p, n + 3); b.people = [indoors(p, n, who, it.kind === 'hall' ? `the clerk of the hall at ${p.name}: careful, proud of the town` : `someone at home in ${p.name}, glad of a visitor`, it.kind === 'hall' ? `I keep the rolls of ${p.name}. Everyone who is born here, and most who only pass.` : `Born two streets over. I have never slept anywhere else but ${p.name}.`, it.kind === 'hall' ? ['Sign nothing you have not read.', 'The town grows by a roof a year.'] : ['Sit a moment. The road will not run off.', 'Mind the step, it has had better men than you.', 'We had snow on the well one spring. In spring!'])]; }
    return b;
  }
  const enter = (b) => { if (H.ride) Q.horse.down(true); Q.rooms.enter(b); if (Q.room && b.people) Q.room.uses = Q.room.uses.filter((u) => u.label !== 'Look in'); };
  function lordsHall(p, it) {
    const [x, z] = worldOf(it, 0, it.front || 8.4), lord = indoors(p, 1, `Lord ${p.word}`, `the lord of ${p.name}: old, courteous, shrewd, tired of war and curious about anyone who has walked far`, `This keep was my grandfather\u2019s folly and my father\u2019s debt. Now it is simply home.`, ['You walked here. Nobody walks here without a reason.', 'A wall keeps out very little that matters.', 'From the top floor you can see four kinds of country.', 'The emperor\u2019s road starts further than you think.'], 'elder');
    const steward = indoors(p, 2, `Steward ${nameOf(p, 9)}`, `the steward of ${p.name}: exact, dry, loyal`, 'I count the rice and the arrows. There is more rice, I am pleased to say.', ['Speak plainly. He likes that.', 'Boots off beyond the second mat.'], 'isamu');
    return { kind: 'hall', id: `${p.key}:keep`, num: 1, x: it.x, z: it.z, tier: 0, done: true, away: true, fit: { y: p.y, ent: { x, z } }, people: [{ ...lord, knack: 'mon', saga: 1 }, steward] };
  }

  function raise(p) {
    const L = { p, things: [], blocks: [], fires: [], folk: [], groups: [] }, kit = Q.hamlets.kit, E = { L, meshes: [], todo: [] }; Q.hamlets.live.set(p.key, L); live.set(p.key, E);
    // the buildings in a few pieces, one made each moment
    const groups = [[], [], [], [], []];
    for (const it of p.items) if (it.k !== 'horse') groups[it.k === 'keep' || it.k === 'gate' ? 4 : (it.x > p.x ? 1 : 0) + (it.z > p.z ? 2 : 0)].push(it);
    E.todo = groups.filter((g) => g.length).sort((a, b) => (a[0].k === 'keep' || a[0].k === 'gate' ? -1 : 0) - (b[0].k === 'keep' || b[0].k === 'gate' ? -1 : 0));
    let n = 0, lamps = 0;
    for (const it of p.items) {
      n++;
      for (const c of solids(it)) kit.block(L, c.x, c.z, c.rr);
      if (it.k === 'bld' && (ENTER[it.kind] || SELLS[it.kind])) {
        const [, d] = sizeOf(it.kind), [x, z] = worldOf(it, 0, d / 2 + 1.1), num = n;
        if (SELLS[it.kind]) { const keeper = nameOf(p, num); kit.thing(L, { x, z, r: 0, use: { label: 'Shop', icon: 'shop', r: 2.0, act: () => U.say([[keeper, 'Come and look. It all came in on somebody\u2019s back.']], null, [{ label: 'Buy and sell', pri: true, act: () => Q.openShop(keeper) }, { label: 'Just looking' }]) } }); }
        else kit.thing(L, { x, z, r: 0, use: { label: 'Enter', icon: 'house', r: 1.9, act: () => enter(doorway(p, it, num)) } });
      }
      if (it.k === 'keep') { const [x, z] = worldOf(it, 0, 8.4); kit.thing(L, { x, z, r: 0, use: { label: 'The keep', icon: 'hall', r: 2.2, act: () => enter(lordsHall(p, it)) } }); }
      if (it.k === 'lantern' && lamps < 4) { lamps++; kit.fire(L, it.x, it.z, p.y + 1.2, 'lamp', 0.22); }
    }
    // the horses of a horse farm graze where they stand
    p.items.filter((it) => it.k === 'horse').forEach((it, i) => {
      const ST = Q.stable, coats = Object.keys(ST.COATS), a = ST.beast({ id: p.key + i, coat: coats[(p.seed + i * 3) % coats.length], build: ['sturdy', 'light', 'heavy'][(p.seed + i) % 3], sex: 'f', born: 0 }, it.x, it.z, { yaw: it.yaw }); kit.block(L, it.x, it.z, 0.8);
      kit.thing(L, { x: it.x, z: it.z, r: 0.7, use: { label: 'Pat', icon: 'hand', r: 1.8, act: () => { sound.sfx('snort'); a.act = 'stand'; a.t = 4; toast('Warm, and it leans on you a little.'); } }, draw: (t, opaque) => { if (Math.hypot(it.x - H.x, it.z - H.z) > 62) return; const dt = Q.dt || 0; if ((a.t -= dt) <= 0) { a.t = 3 + Math.random() * 6; a.act = Math.random() < 0.7 ? 'graze' : 'stand'; } ST.show(a, a.rec, true, { v: 0, act: a.act }, opaque, dt); } });
    });
    people(p, L, kit); plant(p, L, kit);
  }
  // a few trees kept inside the walls and between the roofs
  function plant(p, L, kit) {
    if (p.comm) return;      // (these stand in their own land's trees)
    const spots = p.kind === 'castle'
      ? [[-21, -21, 'pine'], [21, -21, 'pine'], [-21, -2, 'pine'], [21, -2, 'pine'], [-13, -21, 'pine'], [13, -21, 'pine'], [-18, 18, 'cherry'], [18, 18, 'cherry'], [13, 15, 'plum']]
      : [[22, 22], [27, 17], [-22, -22], [-27, -16], [-17, -31], [18, 33], [-20, 34], [34, -20], [-34, 18], [-33, -30], [31, 31], [5, -7]].map(([x, z], i) => [x, z, ['cherry', 'cherry', 'plum', 'maple', 'willow'][(p.seed + i) % 5]]);
    const list = spots.map(([lx, lz, kind], i) => { const [x, z] = p.at(lx, lz), h = ((p.seed >>> (i % 16)) % 100) / 100; kit.block(L, x, z, 0.45); return { kind, x, y: p.y - 0.05, z, s: 0.8 + h * 0.3, yaw: h * 39.7 % 6.2832, t: h * 7.3 % 1 }; });
    X.flora.group(p.key, p.x, p.z, p.r, list); L.groups.push(p.key);
  }
  function people(p, L, kit) {
    const few = X.level ? X.level() < 3 : false, who = (lx, lz, k, o) => { const [x, z] = p.at(lx, lz); return kit.folk(L, p, x, z, k, { name: nameOf(p, L.folk.length), ...o }); };
    const talker = (role, lines) => (v) => chat(p, v, role, lines)();
    const tale = (v) => Q.hamlets.debug.teller(p, v, `${v.name} ${about(p)}.`);
    const STREET = ['The inn takes anyone with dry feet.', 'Buy bread early. It goes.', 'They say the next town is over two kinds of country.', 'Mind the carts, on market days.'];
    if (p.comm) {
      const K = COMMS[p.kind], say = (role) => talker(role, K.lines), key = p.key + ':craft';
      who(-2, 8, (p.seed >>> 5) % 2 ? 3 : 4, { roam: 2, act: tale });
      who(2.4, 1, [1, 2, 5][(p.seed >>> 7) % 3], { act: (v) => {      // whoever does the work here: something of it to take away, the first time
        const talk = say(K.craft), st = Q.hamlets.done; if (st.has(key)) return talk(v);
        U.say([['', `${v.name}: ${K.craft}.`], [v.name, K.gift]], () => { if (Q.pack.add(K.give[0], K.give[1], true) > 0) { st.add(key); sound.sfx('item'); toast(`${v.name} gives you ${K.give[1] > 1 ? K.give[1] + ' \u00d7 ' : ''}${Q.pack.title?.(K.give[0]) || K.give[0]}.`); Q.path.gain(12); X.persist(); } else toast('Your pack has no room for it. Come back with less.'); });
      } });
      for (const [lx, lz, k] of [[6, 12, 0], [-6, 1, 1], [0, 19, 5], [5, -1, 2]].slice(0, few ? 2 : 4)) who(lx, lz, k, { roam: 4, act: say(`someone who lives and works in the ${K.name} of ${p.name}`) });
    } else if (p.kind === 'town') {
      who(2, 4, 4, { roam: 2, act: tale });
      for (const [lx, lz, k] of [[2, 14, 0], [-2, -15, 1], [15, 2, 5], [-15, -2, 2], [-3, -3, 3], [1.5, 27, 0], [-25, 1.5, 1], [23, -1.5, 2]].slice(0, few ? 5 : 8)) who(lx, lz, k, { roam: 4, act: talker(`someone going about their business in the town of ${p.word}`, STREET) });
    } else {
      for (const s of [-1, 1]) who(s * 5.6, 28.2, 6, { yaw: p.turn * Math.PI / 2, act: talker(`a guard at the gate of ${p.name}: young, stiff, secretly bored`, ['The keep is open to anyone who leaves their blade asleep.', 'I have stood here since dawn. Nothing has happened. Good.', 'His lordship likes a traveller with news.']) });
      who(3, 8, 4, { roam: 3, act: tale });
      for (const [lx, lz, k] of [[-10, 8, 6], [11, -2, 3], [1, 40, 0], [-2, 46, 1]].slice(0, few ? 2 : 4)) who(lx, lz, k, { roam: 3, act: talker(k === 6 ? `a soldier of ${p.name} at practice` : `someone who serves at ${p.name}`, STREET) });
    }
  }
  const fall = (key) => { const E = live.get(key); if (!E) return; for (const m of E.meshes) m.destroy(); live.delete(key); Q.hamlets.drop(key); };

  let t = 0;
  Z.step = (dt) => {
    if (!Q.hamlets) return;
    for (const [key, E] of live) if (!Q.hamlets.live.has(key) || Q.hamlets.live.get(key) !== E.L) { for (const m of E.meshes) m.destroy(); live.delete(key); }
    for (const E of live.values()) if (E.todo.length) { E.meshes.push(meshOf(E.L.p, E.todo.shift())); break; }
    if (Q.room || (t -= dt) > 0) return; t = 0.4;
    for (let j = Math.floor((H.z - RAISE) / GREAT); j <= Math.floor((H.z + RAISE) / GREAT); j++) for (let i = Math.floor((H.x - RAISE) / GREAT); i <= Math.floor((H.x + RAISE) / GREAT); i++) {
      const p = beyond.greatAt(i, j); if (p && p.kind !== 'city' && !live.has(p.key) && Math.hypot(p.x - H.x, p.z - H.z) < RAISE) { raise(p); return; }
    }
    for (let j = Math.floor((H.z - RAISE) / COMM); j <= Math.floor((H.z + RAISE) / COMM); j++) for (let i = Math.floor((H.x - RAISE) / COMM); i <= Math.floor((H.x + RAISE) / COMM); i++) {
      const p = beyond.commAt(i, j); if (p && !live.has(p.key) && Math.hypot(p.x - H.x, p.z - H.z) < RAISE - 25) { raise(p); return; }
    }
  };
  Z.draw = (opaque) => {
    if (Q.room) return; const c = X.cam;
    for (const E of live.values()) { const p = E.L.p, far = Math.hypot(p.x - c.tx, p.z - c.tz) > 110; for (const m of E.meshes) opaque.push({ mesh: m, obj: still, count: m.count, noShadow: far, still: true }); }
  };
  // the nearest of the smaller communities not yet found
  Z.smoke = (found) => { const out = [], a = Math.floor(H.x / COMM), b = Math.floor(H.z / COMM); for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) { const p = beyond.commAt(i, j); if (p && !found.has(p.key)) out.push(p); } return out.sort((p, q) => Math.hypot(p.x - H.x, p.z - H.z) - Math.hypot(q.x - H.x, q.z - H.z)).slice(0, 2); };
  // heard of but not yet come to, for the map
  Z.rumours = (found) => {
    const out = [], a = Math.floor(H.x / GREAT), b = Math.floor(H.z / GREAT);
    for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) { const p = beyond.greatAt(i, j); if (p && !found.has(p.key)) out.push(p); }
    return out.sort((p, q) => Math.hypot(p.x - H.x, p.z - H.z) - Math.hypot(q.x - H.x, q.z - H.z)).slice(0, 3);
  };
  // no monsters walk in under the walls
  Z.safe = (x, z) => [beyond.greatOf(x, z), beyond.commOf(x, z)].some((p) => p && Math.hypot(x - p.x, z - p.z) < p.r + 12);
  Z.kinds = COMMS;
  Z.live = live; Z.fall = fall; Z.enter = enter; Z.lordsHall = lordsHall; Z.doorway = doorway;
  return Z;
}
