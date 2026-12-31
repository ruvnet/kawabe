// Small things by the way. One of each of eight stands somewhere in every valley: a cairn, a wayside shrine, an old well, a broken cart,
// a signpost, a ring of mushrooms, a hollow log, a scarecrow. They are set down once, from the lie of the land, and kept in the valley's save.
// Each does one small thing for a wayfarer who stops at it, and coming upon one is counted on the Finds page.
// Every valley also has its treasure: an old arm (named on a far valley's card, js/lands.js) buried where nothing shows, until the leavings of
// a menace laid to rest (js/foes.js) point to the place.
import { N, M, MB, heightAt, rng, LAND, TREES, riverDist } from './geo.js';
import { hoardFor } from './lands.js';
import { buildMound, buildGlint } from './sitekit.js';

const GLOW = -1.25, STONE = -4, WOOD = -3, TILE = -6;                  // vertex attributes: self-lit, and the materials snow settles on
const ST = [0.52, 0.52, 0.49], SD = [0.40, 0.41, 0.39], WD = [0.40, 0.29, 0.20], DK = [0.24, 0.18, 0.14], PALE = [0.62, 0.52, 0.36], RED = [0.62, 0.22, 0.15], STRAW = [0.80, 0.70, 0.45], MOSS = [0.32, 0.46, 0.23];
const rotX = (x, y, z, a) => { const m = M.ident(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; m[12] = x; m[13] = y; m[14] = z; return m; };

// ---------------------------------------------------------------- what they look like (each about its own origin, on y = 0, facing +z)
function buildCairn() {
  const mb = new MB(), R = rng(31); mb.sw = STONE; let y = 0;
  for (let i = 0; i < 6; i++) { const r = 0.5 - i * 0.07, h = 0.21 - i * 0.015; mb.stone((R() - 0.5) * 0.08, y + h * 0.5, (R() - 0.5) * 0.08, r, h * 0.6, r * (0.85 + R() * 0.2), [0.50 + R() * 0.08, 0.50 + R() * 0.06, 0.47 + R() * 0.05], R, 0.12); y += h * 0.92; }
  for (let i = 0; i < 6; i++) { const a = R() * 6.28, d = 0.6 + R() * 0.2; mb.stone(Math.cos(a) * d, 0.05, Math.sin(a) * d, 0.13, 0.08, 0.12, SD, R, 0.2); }
  return mb.finish();
}
function buildHokora() {
  const mb = new MB();
  mb.sw = STONE; mb.box(0, 0.15, 0, 0.92, 0.3, 0.82, ST, [0.57, 0.57, 0.53]); mb.box(0, 0.38, -0.02, 0.64, 0.16, 0.56, SD, ST);
  mb.sw = WOOD; mb.box(0, 0.76, -0.02, 0.5, 0.6, 0.42, WD); mb.box(0, 0.74, 0.195, 0.28, 0.4, 0.02, [0.12, 0.09, 0.07]);
  for (const sx of [-1, 1]) mb.box(sx * 0.27, 0.76, 0.21, 0.045, 0.62, 0.045, RED);
  mb.sw = TILE; mb.gable(-0.44, 0.44, 1.05, 0.86, 0.3, 0.05, [0.27, 0.29, 0.31], DK);
  mb.sw = 0; mb.limb([-0.27, 1.0, 0.24], [0.27, 1.0, 0.24], 0.022, 0.022, [0.80, 0.74, 0.54], 4); for (const x of [-0.14, 0, 0.14]) mb.box(x, 0.91, 0.25, 0.05, 0.13, 0.012, [0.95, 0.94, 0.90]);
  mb.cyl(0, 0.46, 0.36, 0.08, 0.055, 0.03, 7, [0.72, 0.68, 0.62]);
  return mb.finish();
}
function buildWell() {
  const mb = new MB(), R = rng(33);
  mb.sw = STONE; for (let i = 0; i < 11; i++) { const a = i / 11 * 6.2832; mb.stone(Math.cos(a) * 0.62, 0.27, Math.sin(a) * 0.62, 0.21, 0.3, 0.17, [0.48 + R() * 0.08, 0.48 + R() * 0.06, 0.45 + R() * 0.05], R, 0.12); }
  mb.sw = 0; mb.cyl(0, 0.2, 0, 0.5, 0.5, 0.02, 10, [0.07, 0.12, 0.14]);
  mb.sw = WOOD; for (const sx of [-1, 1]) mb.box(sx * 0.86, 0.95, 0, 0.1, 1.9, 0.1, WD); mb.box(0, 1.78, 0, 1.84, 0.09, 0.09, DK);
  mb.sw = TILE; mb.gable(-1.08, 1.08, 1.9, 1.0, 0.34, 0.06, STRAW, [0.5, 0.42, 0.28]);
  mb.sw = 0; mb.limb([0, 1.74, 0], [0.02, 0.86, 0], 0.016, 0.016, [0.80, 0.74, 0.54], 4); mb.sw = WOOD; mb.cyl(0.02, 0.68, 0, 0.14, 0.12, 0.2, 8, PALE);
  return mb.finish();
}
function buildCart() {                                                  // its length lies along x; one wheel is on, the other lies in the grass
  const mb = new MB(), R = rng(34);
  mb.sw = WOOD; mb.box(0, 0.6, 0, 1.7, 0.08, 0.96, PALE); for (const sz of [-1, 1]) mb.box(0, 0.78, sz * 0.46, 1.7, 0.28, 0.05, WD); mb.box(-0.83, 0.78, 0, 0.05, 0.28, 0.96, WD);
  for (const sz of [-1, 1]) mb.limb([0.85, 0.6, sz * 0.36], [1.9, 0.08, sz * 0.36], 0.04, 0.035, DK, 5);
  mb.limb([-0.15, 0.5, -0.62], [-0.15, 0.5, 0.62], 0.045, 0.045, DK, 5);
  mb.push(rotX(-0.15, 0.5, 0.58, 1.5708)); mb.cyl(0, -0.03, 0, 0.5, 0.5, 0.07, 12, DK); mb.cyl(0, -0.05, 0, 0.1, 0.1, 0.11, 7, WD); mb.pop();
  mb.cyl(-1.05, 0.02, -1.05, 0.5, 0.5, 0.07, 12, DK); mb.cyl(-1.05, 0.03, -1.05, 0.1, 0.1, 0.1, 7, WD);
  mb.sw = STONE; mb.stone(-0.2, 0.2, -0.5, 0.26, 0.24, 0.22, SD, R, 0.15);                                   // what the axle rests on
  mb.sw = 0; mb.blob(-0.35, 0.8, 0.05, 0.3, 0.2, 0.26, [0.66, 0.60, 0.46], R, 0.15, 0.05); mb.blob(0.3, 0.76, -0.12, 0.26, 0.17, 0.22, [0.60, 0.54, 0.40], R, 0.15, 0.05);
  return mb.finish();
}
function buildSignpost() {
  const mb = new MB(), R = rng(35);
  mb.sw = WOOD; mb.box(0, 1.0, 0, 0.12, 2.0, 0.12, WD);
  mb.push(M.trs(0, 1.6, 0, 0.45)); mb.box(0.36, 0, 0, 0.86, 0.22, 0.045, PALE); for (const x of [0.12, 0.3, 0.48]) mb.box(x, 0, 0.026, 0.05, 0.12, 0.005, DK); mb.pop();
  mb.push(M.trs(0, 1.28, 0, -1.25)); mb.box(0.33, 0, 0, 0.78, 0.2, 0.045, [0.56, 0.50, 0.40]); mb.pop();
  mb.sw = TILE; mb.gable(-0.2, 0.2, 2.0, 0.34, 0.12, 0.03, DK, DK);
  mb.sw = STONE; for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4; mb.stone(Math.cos(a) * 0.22, 0.06, Math.sin(a) * 0.22, 0.14, 0.1, 0.12, SD, R, 0.2); }
  return mb.finish();
}
function buildMushrooms(up) {                                           // a ring a little over two paces across; each one stands on the ground under it
  const mb = new MB(), R = rng(36);
  for (let i = 0; i < 13; i++) {
    const a = i / 13 * 6.2832 + R() * 0.25, r = 1.05 + R() * 0.22, x = Math.cos(a) * r, z = Math.sin(a) * r, y = up(x, z) - 0.02, s = 0.8 + R() * 0.9, glow = i % 5 === 2;
    mb.sw = 0; mb.cyl(x, y, z, 0.035 * s, 0.028 * s, 0.17 * s, 5, [0.90, 0.87, 0.78]);
    mb.sw = glow ? GLOW : 0; mb.cyl(x, y + 0.15 * s, z, 0.12 * s, 0.02 * s, 0.075 * s, 7, glow ? [0.62, 0.95, 0.84] : R() < 0.5 ? [0.66, 0.42, 0.24] : [0.76, 0.54, 0.30]);
  }
  mb.sw = 0; return mb.finish();
}
function buildLog() {                                                   // lies along x
  const mb = new MB(), R = rng(37), BARK = [0.30, 0.23, 0.18];
  mb.sw = WOOD; mb.limb([-1.35, 0.4, 0], [1.3, 0.36, 0.05], 0.46, 0.4, BARK, 9); mb.limb([0.3, 0.6, 0.1], [0.75, 1.15, 0.5], 0.09, 0.05, BARK, 5);
  mb.sw = 0; mb.ball(1.31, 0.36, 0.05, 0.04, 0.32, 0.32, [0.05, 0.04, 0.035]); mb.ball(-1.36, 0.4, 0, 0.04, 0.38, 0.38, [0.42, 0.32, 0.22]);
  for (let i = 0; i < 5; i++) mb.blob(-1.0 + i * 0.5 + R() * 0.2, 0.8 - Math.abs(i - 2) * 0.012, (R() - 0.5) * 0.3, 0.3, 0.07, 0.24, MOSS, R, 0.2, 0.06);
  for (const [x, z] of [[-0.6, 0.62], [0.7, -0.6], [1.5, 0.45]]) mb.leaves([x, 0.3, z], 0.42, 22, [[0.28, 0.44, 0.22], [0.36, 0.52, 0.26]], R, 0.5, { len: 0.4, wid: 0.06, squash: 0.5, droop: 0.5 });
  return mb.finish();
}
function buildScarecrow() {
  const mb = new MB(), R = rng(38);
  mb.sw = WOOD; mb.box(0, 0.9, 0, 0.07, 1.8, 0.07, WD); mb.box(0, 1.36, 0, 1.36, 0.06, 0.06, WD);
  mb.sw = 0; mb.box(0, 1.08, 0, 0.5, 0.62, 0.13, [0.34, 0.40, 0.55]); for (const sx of [-1, 1]) mb.box(sx * 0.44, 1.3, 0, 0.4, 0.3, 0.1, [0.34, 0.40, 0.55]); mb.box(0, 0.98, 0.07, 0.52, 0.07, 0.02, RED);
  mb.ball(0, 1.74, 0, 0.17, 0.18, 0.17, [0.84, 0.78, 0.62]); for (const sx of [-1, 1]) mb.box(sx * 0.06, 1.76, 0.165, 0.035, 0.035, 0.01, DK); mb.box(0, 1.68, 0.165, 0.09, 0.016, 0.01, DK);
  mb.push(M.trs(0.09, 1.86, 0, 0)); mb.cyl(0, 0, 0, 0.4, 0.03, 0.2, 9, STRAW); mb.pop();                     // the hat, slipped to one side
  for (const sx of [-1, 1]) mb.leaves([sx * 0.7, 1.34, 0], 0.13, 14, [STRAW, [0.72, 0.62, 0.38]], R, 0.5, { len: 0.2, wid: 0.03 });
  mb.leaves([0, 0.74, 0], 0.16, 14, [STRAW, [0.72, 0.62, 0.38]], R, 0.5, { len: 0.22, wid: 0.03, droop: 0.6 });
  return mb.finish();
}

// what each is: r is what it stands on (a wayfarer walks round it), need the clear ground it wants, flat how level
export const CURIOS = {
  cairn:     { name: 'A cairn', sub: 'Stones set one on another by everyone who came this way', label: 'Add a stone', icon: 'stone', r: 0.55, need: 1.3, flat: 1.0, build: buildCairn },
  hokora:    { name: 'A wayside shrine', sub: 'No bigger than a birdhouse, and older than the road', label: 'Leave a coin', icon: 'mon', r: 0.6, need: 1.4, flat: 0.5, build: buildHokora },
  well:      { name: 'An old well', sub: 'The rope is new. Somebody still looks after it', label: 'Drink', icon: 'tea', r: 0.95, need: 1.9, flat: 0.5, build: buildWell },
  cart:      { name: 'A broken cart', sub: 'One wheel off, and nobody came back for it', label: 'Look it over', icon: 'pack', r: 1.05, need: 2.3, flat: 0.45, build: buildCart },
  signpost:  { name: 'A signpost', sub: 'Two boards, and one of them still to be read', label: 'Read', icon: 'book', r: 0.3, need: 1.2, flat: 0.9, build: buildSignpost },
  mushrooms: { name: 'A ring of mushrooms', sub: 'A circle in the grass, a little wider every year', label: 'Gather', icon: 'rice', r: 0, need: 1.7, flat: 0.7, build: buildMushrooms },
  log:       { name: 'A hollow log', sub: 'A great tree, down for longer than anyone remembers', label: 'Look inside', icon: 'dig', r: 0.9, need: 2.1, flat: 0.45, build: buildLog },
  scarecrow: { name: 'A scarecrow', sub: 'Its hat has slipped, and the crows have noticed', label: 'Set it straight', icon: 'ok', r: 0.3, need: 1.2, flat: 0.9, build: buildScarecrow },
};
const KEYS = Object.keys(CURIOS);
const HOME_HOARD = { base: 'naginata', temper: 'spirit', name: 'First Thaw', lore: 'Laid down by the first keeper of the Year Bell, the spring the river first broke its ice.' };

// A: what js/sites.js lends: { okGround, relic, credit, save, valley, seed }
export function createCurios(Q, Z, A) {
  const { X, H, U, sound } = Q, { S, R, toast } = X;
  const C = { CURIOS, laidNow: false };
  const hoard = LAND ? (LAND.treasure && typeof LAND.treasure === 'object' ? { ...hoardFor(LAND.seed, LAND.name), ...LAND.treasure } : hoardFor(LAND.seed, LAND.name)) : HOME_HOARD;
  const led = () => Z.ledger, st = () => Z.st, toH = (c) => Math.hypot(c[1] - H.x, c[2] - H.z);
  let things = [], hoardThing = null;

  // ---------------------------------------------------------------- where each may stand
  const trees = (x, z, r) => { let n = 0; for (const t of TREES) if (Math.hypot(t.x - x, t.z - z) < r) n++; return n; };
  function lay() {                                                      // (called again on a later visit for any that found no ground the first time)
    const had = Z.st.cur || [], Rn = rng(((A.seed ^ 0xC0F1) + had.length * 977) >>> 0), sy = Q.story, got = had.slice(), at = Z.st.at, digs = Z.st.digs || [], road = X.road, fields = S.buildings.filter(b => b.kind === 'field');
    const joined = (x, z) => [sy.keeperAt, sy.SITE[2].front].some(a => X.findPath(x, z, a.x, a.z));
    const clear = (x, z, need, gap = 15, ease = 0) => A.okGround(x, z, need - ease * 0.2, 9) && !got.some(g => Math.hypot(g[1] - x, g[2] - z) < gap) && !Object.values(at).some(a => Math.hypot(a[0] - x, a[1] - z) < 9 + need - ease) && !digs.some(d => Math.hypot(d[0] - x, d[1] - z) < 5)
      && Math.hypot(x - sy.keeperAt.x, z - sy.keeperAt.z) > 10 && !S.buildings.some(b => Math.hypot(b.x - x, b.z - z) < need + 5 - ease) && riverDist(x, z) > 6.5;
    const span = (x, z, r) => { let lo = 1e9, hi = -1e9; for (let a = 0; a < 6.2; a += 0.785) { const h = heightAt(x + Math.sin(a) * r, z + Math.cos(a) * r); lo = Math.min(lo, h); hi = Math.max(hi, h); } return hi - lo; };
    const want = {                                                      // what kind of ground each likes best
      cairn: (x, z) => heightAt(x, z), hokora: (x, z) => Math.min(trees(x, z, 7), 3) - Math.abs(Math.hypot(x - road.x, z - road.z) - 34) * 0.03, well: (x, z) => -Math.abs(Math.hypot(x - road.x, z - road.z) - 17),
      cart: (x, z) => -Math.abs(riverDist(x, z) - 10) - trees(x, z, 5), signpost: (x, z) => -Math.abs(Math.hypot(x - road.x, z - road.z) - 30) - trees(x, z, 4), mushrooms: (x, z) => Math.min(trees(x, z, 9), 4) - heightAt(x, z) * 0.05,
      log: (x, z) => Math.min(trees(x, z, 10), 4) + Math.hypot(x - road.x, z - road.z) * 0.02, scarecrow: (x, z) => -trees(x, z, 9) - (fields.length ? Math.min(...fields.map(f => Math.hypot(f.x - x, f.z - z))) * 0.08 : 0) };
    C.tried = {};
    KEYS.forEach((id, k) => {
      const d = CURIOS[id];
      for (let ease = 0; ease < 4 && !got.some(g => g[0] === k); ease++) {      // if no ground will do, ask for a little less: rougher ground, and nearer the others
        const cand = [], gap = [15, 12, 9, 9][ease];
        for (let i = 0; i < 90 + ease * 90; i++) { const x = Math.floor(8 + Rn() * (N - 16)) + 0.5, z = Math.floor(8 + Rn() * (N - 16)) + 0.5; if (clear(x, z, d.need, gap, ease) && span(x, z, d.need * 0.8) <= d.flat * (1 + ease * 0.45)) cand.push({ x, z, s: want[id](x, z), yaw: Rn() * 6.2832 }); }
        cand.sort((p, q) => q.s - p.s); C.tried[id] = (C.tried[id] || 0) + cand.length;
        for (const c of cand.slice(0, 6)) if (joined(c.x, c.z)) { got.push([k, c.x, c.z, +c.yaw.toFixed(2), 0, 0, -99]); break; }      // the best ground that can be walked to
      }
    });
    C.laidNow = got.length > had.length; Z.st.cur = got; if (Z.st.hoard) return;
    // the treasure: somewhere out of the way
    let hd = null; for (let i = 0; i < 300 && !hd; i++) { const x = Math.floor(10 + Rn() * (N - 20)) + 0.5, z = Math.floor(10 + Rn() * (N - 20)) + 0.5; if (clear(x, z, 1.3) && span(x, z, 1) < 0.6 && Math.hypot(x - sy.keeperAt.x, z - sy.keeperAt.z) > 30 && joined(x, z)) hd = [x, z, 0]; }
    Z.st.hoard = hd; C.laidNow = C.laidNow || !!hd;
  }

  // ---------------------------------------------------------------- what each does for a wayfarer who stops
  function come(c) {                                                    // coming upon one
    const d = CURIOS[KEYS[c[0]]]; c[4] = 1; led().curios++; if (!led().ckinds.includes(KEYS[c[0]])) led().ckinds.push(KEYS[c[0]]);
    sound.sfx('find'); toast(`${d.name}. ${d.sub}`); const n = Z.st.cur.filter(o => o[4]).length, of = Z.st.cur.length; toast(n === of ? `Every small thing by the way in ${A.valley} is found: ${of} of ${of}.` : `Small things by the way in ${A.valley}: ${n} of ${of}.`); A.credit();
  }
  const usable = (c) => { const id = KEYS[c[0]]; return id === 'well' ? c[6] !== S.day : id === 'mushrooms' ? S.day - c[6] >= 2 || S.day < c[6] : !c[5]; };
  function act(c, t) {
    const id = KEYS[c[0]]; if (!c[4]) come(c); c[5] = 1; c[6] = S.day; Q.pose(0.9);
    if (id === 'cairn') { sound.sfx('build'); Q.map.reveal(c[1], c[2], 36); U.say(['You find a flat stone and set it on the top, as everyone before you has.', 'From up here the valley lies open, and you see how the land goes.']); }
    else if (id === 'hokora') { const paid = H.mon >= 3; if (paid) H.mon -= 3; sound.sfx('chime', 3); const got = Q.pack.add('ward', 1, true); if (!got) H.hp = H.max;
      U.say([paid ? 'You leave three mon in the dish and bow.' : 'You have no coin to leave, so you bow, and mean it.', got ? 'Folded on the step, as if for whoever came next, is a paper ward. You take it.' : 'Something eases in your shoulders. Every blossom mends.']); }
    else if (id === 'well') { H.hp = H.max; sound.sfx('heal'); Q.burst(H.x, H.y + 1.1, H.z, 8, [0.8, 1.2, 1.6], 2.2); toast('The water is cold enough to ache. Every blossom mends.'); }
    else if (id === 'cart') { const mon = 12 + (A.seed >>> 3) % 14, rice = Q.pack.add('rice', 1, true); H.mon += mon; sound.sfx('coin'); U.say([`Under the tipped seat is a purse someone dropped in a hurry: ${mon} mon.${rice ? ' And a rice ball in a leaf, fresher than it has any right to be.' : ''}`]); }
    else if (id === 'signpost') { const r = Z.rumour('site'); sound.sfx('ui'); U.say([r ? `One board has weathered blank. The other points the way to ${r}. You mark it on your map.` : 'Both boards point to places you already know. That is a kind of comfort.']); }
    else if (id === 'mushrooms') { const got = Q.pack.add('mushroom', 2, true); sound.sfx('item'); toast(got ? 'You take two and leave the ring unbroken. It will fill again in a day or two.' : 'Your pack can hold no more mushrooms.'); if (!got) c[6] = -99; }
    else if (id === 'log') { sound.sfx('dull'); if (Math.random() < 0.35) A.relic(['You reach into the hollow log, past the moss. Something in there is not wood.']); else { Q.pack.add('shard', 2, true); U.say(['Something has made a nest of moss in there, and lined it with whatever shone: two hush shards.']); } }
    else if (id === 'scarecrow') { sound.sfx('build'); const told = X.soc?.inspire?.(4); U.say(['You set its hat straight and tie the sleeve back on. The crows think again.', ...(told ? [told] : [])]); }
    A.save();
  }
  function stand(c) {
    const id = KEYS[c[0]], d = CURIOS[id], x = c[1], z = c[2], y = heightAt(x, z), cs = Math.cos(c[3]), sn = Math.sin(c[3]), up = (lx, lz) => heightAt(x + lx * cs + lz * sn, z - lx * sn + lz * cs) - y;
    const t = Q.add({ x, z, y, yaw: c[3], mesh: R.mesh(d.build(up)), r: d.r || undefined, use: { label: d.label, icon: d.icon, r: Math.max(1.7, d.r + 1.1), when: () => usable(c), act: () => act(c, t) } });
    if (d.r) X.block(x, z, d.r); X.keepClear(x, z, d.need); things.push(t); return t;
  }
  // the valley's treasure: nothing shows there until it is pointed out
  function bury() {
    const h = Z.st.hoard, y = heightAt(h[0], h[1]), mound = R.mesh(buildMound()), glint = R.mesh(buildGlint()), gobj = R.object();
    const t = hoardThing = Q.add({ x: h[0], z: h[1], y, yaw: 1.3, mesh: mound, get hide() { return h[2] !== 1; }, use: { label: 'Dig', icon: 'dig', r: 1.5, when: () => h[2] === 1, act: () => {
      h[2] = 2; Q.pose(1.0); sound.sfx('build'); Q.after(0.3, () => sound.sfx('build')); Q.burst(t.x, y + 0.3, t.z, 12, [0.6, 0.45, 0.3], 3);
      Q.after(0.7, () => { const id = Q.pack.addArm({ base: hoard.base, temper: hoard.temper, name: hoard.name, lore: hoard.lore, from: A.valley, grade: 1 }); led().hoards++; sound.sfx('item'); Q.burst(H.x, H.y + 1.5, H.z, 14, [1.6, 1.4, 0.8], 3);
        U.say(['You dig where the scrap of map says. A forearm down, the earth gives on oiled cloth, and something long inside it.', `${Q.pack.title(id)}. ${hoard.lore}`], () => { U.card(Q.pack.title(id), `The treasure of ${A.valley}`, 'Found'); A.credit(); }); });
    } } });
    t.draw = (tt, opaque, blended) => { if (h[2] !== 1) return; const s = 0.12 + 0.05 * Math.sin(Q.t * 3); gobj.set(Q.scaled(M.trs(t.x, y + 0.6 + Math.sin(Q.t * 1.7) * 0.08, t.z, 0), s, s, s), [1.7, 1.3, 0.6, 1], 0.9); blended.push({ mesh: glint, obj: gobj, count: glint.count }); };
    X.keepClear(h[0], h[1], 1.4);
  }
  // a menace's leavings point to it (js/foes.js); returns what to say, or nothing if it is already known or found
  C.reveal = () => { const h = Z.st.hoard; if (!h || h[2]) return null; h[2] = 1; A.save(); return `Among what it leaves is a scrap of map, much folded: something is buried in ${A.valley}, ${Q.story.bearing({ x: h[0], z: h[1] })}. You mark the place.`; };

  // what people say of it, for those who speak in their own words (js/talk.js)
  C.brief = () => { const h = Z.st.hoard; return h ? `People say an old arm called ${hoard.name} lies hidden somewhere in this valley${h[2] === 2 ? '; the wayfarer has dug it up' : h[2] === 1 ? '; the wayfarer has a scrap of map that marks the place' : ', and that nobody living knows where'}.` : ''; };
  C.step = () => { if (U.dlg || Q.cut > 0) return; for (const c of Z.st.cur || []) if (!c[4] && toH(c) < CURIOS[KEYS[c[0]]].need + 2.6) { come(c); A.save(); break; } };
  C.marks = () => {
    const out = [];
    for (const c of Z.st.cur || []) if (c[4]) { const d = CURIOS[KEYS[c[0]]]; out.push({ id: 'cur-' + KEYS[c[0]], kind: 'curio', x: c[1], z: c[2], c: '#d8c9a0', always: true, nopin: true, label: '', name: d.name, note: d.sub + '.' }); }
    const h = Z.st.hoard; if (h && h[2] === 1) out.push({ id: 'hoard', kind: 'dig', x: h[0], z: h[1], c: '#ffd98a', always: true, label: 'Treasure', name: 'Something buried', note: `The scrap of map says: here. They say ${A.valley} hides an old arm.` });
    return out;
  };
  C.view = () => ({ curios: (Z.st.cur || []).map(c => { const d = CURIOS[KEYS[c[0]]]; return { done: !!c[4], name: c[4] ? d.name : 'Not yet come upon', note: c[4] ? d.sub : '' }; }), all: led().curios, hoard: Z.st.hoard ? { known: Z.st.hoard[2] >= 1, done: Z.st.hoard[2] === 2, name: hoard.name } : null, hoards: led().hoards });
  // from a save: each entry checked; then whatever this valley has never had is laid now
  C.load = (d) => {
    things = []; hoardThing = null; C.laidNow = false; let cur = null, hd = null;
    if (d && Array.isArray(d.cur)) { const seen = new Set(); cur = d.cur.filter(c => Array.isArray(c) && c.length >= 6 && Number.isInteger(c[0]) && c[0] >= 0 && c[0] < KEYS.length && !seen.has(c[0]) && seen.add(c[0]) && Number.isFinite(c[1]) && Number.isFinite(c[2]) && c[1] > 4 && c[2] > 4 && c[1] < N - 4 && c[2] < N - 4).slice(0, KEYS.length).map(c => [c[0], c[1], c[2], Number.isFinite(c[3]) ? c[3] : 0, c[4] ? 1 : 0, c[5] ? 1 : 0, Number.isFinite(c[6]) ? c[6] : -99]); }
    if (d && Array.isArray(d.hoard) && Number.isFinite(d.hoard[0]) && Number.isFinite(d.hoard[1]) && d.hoard[0] > 4 && d.hoard[1] > 4 && d.hoard[0] < N - 4 && d.hoard[1] < N - 4) hd = [d.hoard[0], d.hoard[1], [0, 1, 2].includes(d.hoard[2]) ? d.hoard[2] : 0];
    Z.st.cur = cur; Z.st.hoard = hd;
    if (!cur || cur.length < KEYS.length || !hd) { try { lay(); } catch (e) { console.warn('the small things could not be set down', e); } Z.st.cur = Z.st.cur || []; }
    for (const c of Z.st.cur) { try { stand(c); } catch (e) { console.warn('a small thing could not be stood up', e); } }
    if (Z.st.hoard) { try { bury(); } catch (e) { console.warn('the treasure could not be buried', e); } }
  };
  C.debug = { get tried() { return C.tried; }, act: (id) => { const c = (Z.st.cur || []).find(o => KEYS[o[0]] === id); if (c) act(c, null); return !!c; }, hoard: () => hoard, things: () => things };
  return C;
}
