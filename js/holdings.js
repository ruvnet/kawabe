// Ground the wayfarer takes up out in the open country (docs/adr/0061): anywhere level, well past the valley fields, he can put up a farm,
// a cottage, a woodcutter's lodge, a mason's yard, a wayside shop or a watchtower. The trees there are cleared, somebody comes to work it,
// it sends down what it makes each day, stands on the map, and can be travelled to. Kept per world (the far country is made from its seed).
import { N, WATER_Y, KIT, BOULDERS, heightAt, buildStructure, riverDist } from './geo.js';

const KEY = 'kawabe-holds', MOST = 12, PAST = 36, FIT = { pd: 0.35, drop: 0.15, steps: 1 };
export const HOLDS = {
  farm: { kind: 'field', name: 'Rice field', cost: { wood: 8 }, day: { rice: 6 }, who: 'a farmer', says: 'The water sits well here. Come at harvest and see.' },
  cottage: { kind: 'house', name: 'Cottage', cost: { wood: 20, stone: 8 }, day: { mon: 10 }, who: 'the family who took it', says: 'A dry roof and nobody at the door asking for it. We will not forget this.', door: true },
  lodge: { kind: 'workshop', name: 'Woodcutter\u2019s lodge', cost: { wood: 14, stone: 10 }, day: { wood: 6 }, who: 'a woodcutter', says: 'Good timber hereabouts. I take the old ones and leave the young.' },
  mason: { kind: 'store', name: 'Mason\u2019s yard', cost: { wood: 22 }, day: { stone: 5 }, who: 'a mason', says: 'There is stone under all of this. It only wants asking.' },
  stall: { kind: 'shop', name: 'Wayside shop', cost: { mon: 120, wood: 20, stone: 8 }, day: { mon: 28 }, who: 'a shopkeeper', says: 'Travellers will stop. They always do, where there is a lamp.', sells: true },
  tower: { kind: 'tower', name: 'Watchtower', cost: { mon: 60, wood: 24, stone: 20 }, day: {}, sees: 260, who: 'the lookout', says: 'From up there I can see weather coming two days off. I have marked your map.' },
};
const WORD = { mon: 'mon', wood: 'wood', stone: 'stone', rice: 'rice' };
// how far a plot reaches from the middle of what stands on it
const reach = (t) => { const k = KIT[HOLDS[t].kind]; return { w: k.w, d: k.d, r: Math.hypot(k.w, k.d) / 2 + 0.8 }; };
const stored = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const sound_ = (h) => h && HOLDS[h.t] && Number.isFinite(h.x) && Number.isFinite(h.z) && Number.isFinite(h.y) && Number.isFinite(h.yaw) && Number.isInteger(h.n);
const listed = (seed) => { const l = stored().w?.[seed]?.list; return Array.isArray(l) ? l.filter(sound_).slice(0, MOST) : []; };
// the plots already levelled in this world, for the ground to be made that way from the start
export const savedPlots = (seed) => listed(seed).map((h) => ({ x: h.x, z: h.z, r: reach(h.t).r, y: h.y, n: h.n }));
const amounts = (o) => Object.entries(o).map(([k, n]) => `${n} ${WORD[k]}`).join(', ');
const yields = (t) => (t.sees ? 'keeps watch over the country' : `${amounts(t.day)} a day`);

export function createHoldings(Q) {
  const { X, H, U, sound } = Q, { S, R, toast } = X, beyond = X.beyond, Z = {};
  const kept = stored().w?.[beyond.seed], list = listed(beyond.seed);
  let day = Number.isFinite(kept?.day) ? kept.day : null, forgotten = false;
  const keep = () => { if (forgotten) return; try { const d = stored(); d.w = d.w || {}; d.w[beyond.seed] = { list, day }; localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* for this visit only */ } };
  Z.forget = () => { forgotten = true; try { localStorage.removeItem(KEY); } catch { /* it was never kept */ } };
  Z.list = list;

  const turn = (h, lx, lz) => [h.x + lx * Math.cos(h.yaw) + lz * Math.sin(h.yaw), h.z - lx * Math.sin(h.yaw) + lz * Math.cos(h.yaw)];
  const door = (h) => turn(h, 0, size(h.t).d / 2 + 1.0);
  const size = reach;
  // the trees of the valley's own planting that stand on a plot are taken out; the country's are simply not sown there
  const bare = (h) => { const r = size(h.t).r + 3.2; Q.wilds.clear((t) => Math.hypot(t.x - h.x, t.z - h.z) < r); };
  for (const h of list) bare(h);
  // the ground has changed here: the valley's own, where it reaches this far, and the squares of country round it
  const remake = (h) => { const r = size(h.t).r + 6; if (h.x + r > -150 && h.x - r < 270 && h.z + r > -150 && h.z - r < 270) X.reterrain(); X.roam?.()?.redo([h], r); };
  const meshes = new Map(), meshOf = (t) => { let m = meshes.get(t); if (!m) meshes.set(t, m = R.mesh(buildStructure(HOLDS[t].kind, 0, FIT))); return m; };
  const past = (x, z) => x < -PAST || z < -PAST || x > N + PAST || z > N + PAST;

  // how the ground lies under it: lowest, highest, and the height it would be levelled to
  function survey(t, x, z, yaw) {
    const { w, d } = size(t), h = { x, z, yaw }; let lo = 1e9, hi = -1e9, sum = 0;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const [px, pz] = turn(h, i * (w + 0.8) / 4, j * (d + 0.8) / 4), y = heightAt(px, pz); lo = Math.min(lo, y); hi = Math.max(hi, y); sum += y; }
    return { lo, hi, y: Math.max(WATER_Y + 0.5, sum / 25) };
  }
  // may one of these stand here? null, or why not
  Z.fits = (t, x, z, yaw) => {
    const { d, r } = size(t), g = survey(t, x, z, yaw);
    if (!past(x, z)) return 'Too near the valley. Its own fields are for the village.';
    if (heightAt(x, z) < WATER_Y + 0.05 || g.lo < WATER_Y - 0.8 || riverDist(x, z) < r + 1.5) return 'Too near the water.';
    if (g.hi - g.lo > 3.6) return 'It is too steep to level here.';
    if (BOULDERS.some((b) => Math.hypot(b.x - x, b.z - z) < r + b.r)) return 'A great rock is in the way.';
    if (beyond.path(x, z) < d / 2 + 1.2) return 'A path runs through here.';
    if (beyond.clear(x, z, r)) return 'Something already stands here.';
    if (list.some((o) => Math.hypot(o.x - x, o.z - z) < r + size(o.t).r + 0.5)) return 'Too close to what you have already built.';
    return null;
  };
  // the nearest place round in front of him where one would fit
  Z.site = (t) => {
    const { d } = size(t); let why = null;
    for (const far of [0, 2.5, 5, 8, 12]) for (const off of [0, 0.5, -0.5, 1.1, -1.1, 1.9, -1.9, 3.14]) {
      const a = H.yaw + off, q = d / 2 + 3 + far, x = H.x + Math.sin(a) * q, z = H.z + Math.cos(a) * q, yaw = Math.atan2(H.x - x, H.z - z), no = Z.fits(t, x, z, yaw);
      if (!no) return { x, z, yaw }; why = why || no;
    }
    return { why };
  };
  const can = (cost) => Object.entries(cost).every(([k, n]) => (k === 'mon' ? H.mon : S.res[k] || 0) >= n);
  const pay = (cost, sign) => { for (const [k, n] of Object.entries(cost)) if (k === 'mon') H.mon = Math.max(0, H.mon - n * sign); else S.res[k] = Math.max(0, Math.min(999, (S.res[k] || 0) - n * sign)); X.renderRes(); };

  Z.build = (t) => {
    const K = HOLDS[t]; if (!K || Q.room) return false;
    if (list.length >= MOST) return toast(`You have ${MOST} places to see to already.`), false;
    if (!can(K.cost)) return toast(`It takes ${amounts(K.cost)}.`), false;
    const s = Z.site(t); if (s.why) return toast(`${s.why} Try flatter, open ground.`), false;
    const h = { t, x: +s.x.toFixed(2), z: +s.z.toFixed(2), y: +survey(t, s.x, s.z, s.yaw).y.toFixed(2), yaw: +s.yaw.toFixed(3), n: list.reduce((m, o) => Math.max(m, o.n), 0) + 1 };
    pay(K.cost, 1); list.push(h); beyond.holds.push({ x: h.x, z: h.z, r: size(t).r, y: h.y, n: h.n }); bare(h); remake(h); if (day == null) day = S.day; keep(); X.persist();
    sound.sfx('coin'); Q.path.gain(15); U.card(K.name, `${K.who[0].toUpperCase() + K.who.slice(1)} moves in: ${yields(K)}.`, 'Yours now'); if (K.sees) Q.hamlets?.reveal(h.x, h.z, K.sees);
    return true;
  };
  const down = (h) => {
    const i = list.indexOf(h); if (i < 0) return; list.splice(i, 1); const k = beyond.holds.findIndex((o) => o.n === h.n); if (k >= 0) beyond.holds.splice(k, 1);
    Q.hamlets?.drop('hold:' + h.n); const back = {}; for (const [a, n] of Object.entries(HOLDS[h.t].cost)) if (a !== 'mon') back[a] = Math.floor(n / 2); pay(back, -1); remake(h); keep(); X.persist(); toast(`Pulled down. ${amounts(back)} saved from it.`);
  };

  // standing at its door
  function visit(h) {
    const K = HOLDS[h.t], opts = [];
    if (K.door) opts.push({ label: 'Go in', pri: true, act: () => enter(h) });
    if (K.sells) opts.push({ label: 'Buy and sell', pri: true, act: () => Q.openShop('The shopkeeper') });
    opts.push({ label: 'Pull it down', act: () => U.say([['', `Pull down the ${K.name.toLowerCase()}? Half the wood and stone come back.`]], null, [{ label: 'Keep it', pri: true }, { label: 'Pull it down', act: () => down(h) }]) }, { label: 'Carry on', pri: !opts.length });
    U.say([['', `Your ${K.name.toLowerCase()}: ${yields(K)}.`]], null, opts);
  }
  function enter(h) {
    const [x, z] = door(h);
    Q.rooms.enter({ kind: 'house', id: 'hold' + h.n, num: h.n, x: h.x, z: h.z, tier: 0, done: true, fit: { y: h.y, ent: { x, z } } });
    if (Q.room) Q.room.uses = Q.room.uses.filter((u) => u.label !== 'Look in');
  }
  // put up what stands near, with whoever works it
  function raise(h) {
    const K = HOLDS[h.t], kit = Q.hamlets.kit, L = { p: { key: 'hold:' + h.n, kind: 'hold', x: h.x, z: h.z, seed: (h.n * 2654435761) >>> 0, name: K.name, means: 'your own' }, things: [], blocks: [], fires: [], folk: [], groups: [] };
    Q.hamlets.live.set(L.p.key, L);
    const m = meshOf(h.t); kit.thing(L, { x: h.x, z: h.z, y: h.y, mesh: m, yaw: h.yaw, r: 0 });
    const { w, d } = size(h.t);
    if (h.t === 'tower') kit.block(L, h.x, h.z, 1.7);
    else if (h.t !== 'farm') for (const lx of [-(w / 2 - 1.3), 0, w / 2 - 1.3]) for (const lz of [-(d / 2 - 1.3), d / 2 - 1.3]) { const [px, pz] = turn(h, lx, lz); kit.block(L, px, pz, 1.35); }
    const [x, z] = door(h); kit.thing(L, { x, z, r: 0, use: { label: K.door ? 'Your door' : K.name.split(' ').pop(), icon: 'house', r: 2.0, act: () => visit(h) } });
    const [vx, vz] = turn(h, w / 2 + 1.1, d / 2 - 0.4), k = [0, 1, 2, 3, 4, 5][(h.n * 5 + 1) % 6];
    kit.folk(L, L.p, vx, vz, k, { yaw: h.yaw, roam: h.t === 'farm' ? 3 : 2, act: (v) => U.say([[v.name, K.says]]) });
  }

  // ---------------------------------------------------------------- each moment
  let t = 0;
  Z.step = (dt) => {
    if (!Q.hamlets || (t -= dt) > 0) return; t = 0.5;
    if (!Q.room) for (const h of list) if (Math.hypot(h.x - H.x, h.z - H.z) < 140 && !Q.hamlets.live.has('hold:' + h.n)) raise(h);
    // what they made: brought down at the turn of each day
    if (day == null || !list.length) return;
    if (S.day < day) { day = S.day; keep(); return; }
    if (S.day === day || U.dlg) return;
    const days = Math.min(3, S.day - day), got = {}; day = S.day;
    for (const h of list) for (const [k, n] of Object.entries(HOLDS[h.t].day)) got[k] = (got[k] || 0) + n * days;
    if (Object.keys(got).length) { const neg = {}; for (const [k, n] of Object.entries(got)) neg[k] = -n; pay(neg, 1); sound.sfx('coin'); toast(`From your places in the country: ${amounts(got)}.`); }
    keep(); X.persist();
  };

  // ---------------------------------------------------------------- the menu, the map, the list of what is yours
  Z.offer = () => {
    if (Q.room) return toast('Step outside first.');
    if (!past(H.x, H.z)) return U.say([['', 'The valley\u2019s ground is for the village. Walk out past the last fields: in the country beyond, any level, open ground can be yours.']]);
    const opts = Object.entries(HOLDS).map(([id, K]) => ({ label: `${K.name} \u00b7 ${amounts(K.cost)}`, off: !can(K.cost) || list.length >= MOST, act: () => Z.build(id) }));
    U.say([['', `What will you put up here? You have ${S.res.wood || 0} wood, ${S.res.stone || 0} stone, ${H.mon} mon.`]], null, [...opts, { label: 'Not now', pri: true }]);
  };
  const note = (h) => `${yields(HOLDS[h.t])[0].toUpperCase() + yields(HOLDS[h.t]).slice(1)}.`;
  Z.marks = () => list.map((h) => ({ id: 'hold:' + h.n, kind: 'house', x: door(h)[0], z: door(h)[1], c: '#9be36d', always: true, nopin: true, name: `Your ${HOLDS[h.t].name.toLowerCase()}`, label: HOLDS[h.t].name, note: note(h) }));
  Z.yours = () => list.map((h) => ({ id: 'hold:' + h.n, name: HOLDS[h.t].name, note: `Out in the country. ${note(h)}`, icon: 'house', house: true, x: door(h)[0], z: door(h)[1] }));
  Z.daily = () => list.reduce((s, h) => s + (HOLDS[h.t].day.mon || 0), 0);
  Z.visit = (id) => { const y = Z.yours().find((o) => o.id === id); if (y) Q.travel(y); };
  addEventListener('pagehide', keep);
  return Z;
}
