// What stands in a great town or a walled castle, as plain numbers (docs/adr/0061). The ground, the grass and the trees are kept from it
// (js/beyond.js) and it is put up from it (js/towns.js). Everything here follows from the site alone, so it comes out the same every time.
import { REACH as COMM, planComm, KINDS as COMMS } from './communities.js';
import { planCity, R0 as CITY } from './cityplan.js';
export const REACH = { town: 46, castle: 56, city: CITY, comm: COMM };
const SIZE = { house: [6, 5], store: [5, 6], tower: [3, 3], workshop: [5, 5], shop: [5, 5], market: [7, 5], hall: [7, 6], mill: [5, 5], inn: [7, 6], tea: [5, 5], ramen: [5, 5], bakery: [5, 5], sake: [5, 5], smithy: [5, 5], music: [5, 5] };
const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const E = Math.PI / 2;

// in its own frame the way in is toward +z; a building faces (sin yaw, cos yaw)
function local(p) {
  const R = rnd(p.seed), items = [], put = (k, x, z, yaw = 0, o = {}) => items.push({ k, x, z, yaw, ...o }), bld = (kind, x, z, yaw, o = {}) => put('bld', x, z, yaw, { kind, ...o });
  if (p.kind === 'castle') {
    const H = 26;
    for (let side = 0; side < 4; side++) {
      const a = side * E, run = (t0, t1, n) => { const len = (t1 - t0) / n; for (let i = 0; i < n; i++) { const t = t0 + (i + 0.5) * len; put('wall', t * Math.cos(a) + H * Math.sin(a), -t * Math.sin(a) + H * Math.cos(a), a, { len }); } };
      if (side === 0) { run(-H, -5, 3); run(5, H, 3); } else run(-H, H, 7);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put('turret', sx * H, sz * H);
    put('gate', 0, H); put('keep', 0, -10);
    bld('store', -18, 5, E); bld('workshop', 18, 5, -E); bld('hall', -18, -10, E); bld('store', 18, -10, -E);
    put('well', 9, 9); for (const x of [-6, 6]) put('banner', x, H - 2.5); for (const x of [-4, 4]) { put('lantern', x, H - 6); put('lantern', x, 3); }
    put('post', -9, 11); put('post', -11.5, 13); put('post', -7, 14);
    const first = R() < 0.5 ? 'tea' : 'ramen';
    bld(first, -9.5, H + 11, E); bld('smithy', 9.5, H + 11, -E); bld('house', -9.5, H + 21, E, { tier: R() < 0.5 ? 1 : 0 }); bld('house', 9.5, H + 21, -E, { tier: R() < 0.5 ? 1 : 0 });
    for (const x of [-5, 5]) { put('banner', x, H + 3); put('lantern', x, H + 16); }
  } else {
    const slots = [];
    for (const z of [-30, -19, 19, 30]) for (const x of [-9.5, 9.5]) slots.push([x, z, x > 0 ? -E : E]);
    for (const x of [-30, -20, 20, 30]) for (const z of [-9.5, 9.5]) slots.push([x, z, z > 0 ? Math.PI : 0]);
    const kinds = ['ramen', 'tea', 'bakery', R() < 0.5 ? 'sake' : 'music', 'smithy', 'shop', 'shop', 'store'];
    while (kinds.length < slots.length) kinds.push('house');
    for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    slots.forEach(([x, z, yaw], i) => bld(kinds[i], x, z, yaw, { tier: kinds[i] === 'house' && R() < 0.45 ? 1 : 0 }));
    bld('hall', -11, -11, 0); bld('market', 11, -11, 0); bld('inn', 11, 11, Math.PI);
    bld('tower', 21, -23, 0); bld('mill', -23, 22, E);
    put('torii', 0, 39); put('well', -5, 6); put('stall', -7.5, 10, Math.PI); put('stall', -12, 7, E);
    for (const z of [-24, -13, 13, 24]) for (const x of [-3.2, 3.2]) put('lantern', x, z);
    for (const x of [-4, 4]) put('banner', x, 36);
  }
  return items;
}

export function planOf(p) {
  const a = p.turn * E, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), odd = p.turn & 1;
  const at = (x, z) => [p.x + x * c + z * s, p.z - x * s + z * c];
  if (p.kind === 'city') return { ...planCity(p, at, a), at, odd };
  const own = COMMS[p.kind] ? planComm(p.kind, SIZE) : null;      // (one of the smaller communities: js/communities.js)
  const items = (own ? own.items : local(p)).map((it) => { const [x, z] = at(it.x, it.z); return { ...it, x, z, yaw: it.yaw + a, ly: it.yaw }; });
  // the ground each thing covers, squared to the world
  const plots = [], plot = (x, z, w, d, yaw) => { const side = Math.abs(Math.sin(yaw)) > 0.5; plots.push({ x, z, hx: (side ? d : w) / 2 + 0.7, hz: (side ? w : d) / 2 + 0.7 }); };
  for (const it of items) {
    if (own) { const c = own.cover(it); if (c) plot(it.x, it.z, c[0], c[1], it.yaw); continue; }
    if (it.k === 'bld') { const [w, d] = SIZE[it.kind]; plot(it.x, it.z, w, d, it.yaw); }
    else if (it.k === 'wall') plot(it.x, it.z, it.len, 1.8, it.yaw);
    else if (it.k === 'keep') plot(it.x, it.z, 16, 13, it.yaw);
    else if (it.k === 'turret') plot(it.x, it.z, 6, 6, 0);
  }
  return { items, plots, at, odd };
}
export const sizeOf = (kind) => SIZE[kind];
