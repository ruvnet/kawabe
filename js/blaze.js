// Fire that gets away (docs/adr/0034). A torch, an ember blade, a thrown pot or a neighbouring fire can set a tree or a building alight. It grows, spreads to what stands close, is beaten down by rain and by people
// with buckets, and leaves ashes that can be searched. Whoever is seen to have lit it is wanted for it. Nobody who lives here is burned: they get out, and fight it.
import { heightAt, WATER_Y, MB, LAND } from './geo.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (a) => a[(Math.random() * a.length) | 0];
const TALL = { oak: 7, zelkova: 8, aspen: 8, cherry: 5.2, maple: 5, willow: 6, ginkgo: 8, birch: 7, pine: 6, cedar: 11, bamboo: 6.6 }, SAFE = new Set(['bridge', 'grave', 'field']);
const CRY = ['FIRE!', 'Fire! Buckets!', 'Everybody out!', 'Water! Bring water!', 'Get the children away!'], DONE = ['It is out. Sit down.', 'Is everybody here? Count.', 'That was too close.'];
// what may be found in the ashes, by what stood there: [item, least, most, how likely]
const LEFT = { house: [['rice', 1, 3, 0.5], ['comb', 1, 1, 0.2]], shop: [['tea', 1, 2, 0.6], ['oil', 1, 2, 0.6], ['ward', 1, 1, 0.4]], music: [['timber', 1, 2, 0.7], ['tea', 1, 1, 0.4]], tea: [['tea', 2, 4, 0.8]], bakery: [['bun', 1, 4, 0.7]], ramen: [['fish', 1, 2, 0.5]], sake: [['flask', 1, 3, 0.8]], eatery: [['fish', 1, 3, 0.7]], lantern: [['oil', 2, 4, 0.8]], inn: [['rice', 1, 3, 0.6], ['tea', 1, 2, 0.5]], store: [['rice', 2, 6, 0.9]], smithy: [['shard', 2, 5, 0.8]], hall: [['ward', 1, 1, 0.4]], school: [], market: [['rice', 1, 4, 0.6], ['tea', 1, 2, 0.5]] };

export function createBlaze(Q) {
  const { X, H, U, sound } = Q, { S, R, toast } = X, B = { list: [], ruins: [] }, warmed = new Map(); let cryT = 0;
  const knows = (id) => !!X.soc?.knows(id), wet = () => { const w = X.weather.now; return Math.max(w.rain || 0, (w.snow || 0) * 0.6); }, dry = () => (X.weather.index === 1 ? 1.35 : X.weather.index === 3 ? 0.55 : 1) * (1 - Math.min(1, wet() * 1.2));
  const cellsOf = (b) => b.fit?.cells?.length ? b.fit.cells : [[Math.floor(b.x), Math.floor(b.z)]], gapTo = (b, x, z) => { let d = 99; for (const [i, j] of cellsOf(b)) d = Math.min(d, Math.hypot(i + 0.5 - x, j + 0.5 - z)); return d; };
  const burning = (o) => B.list.some(f => f.tree === o || f.b === o), folk = (x, z, r) => S.villagers.filter(v => Math.hypot(v.x - x, v.z - z) < r && !v.fall);

  // ---------------------------------------------------------------- setting it
  function start(o) {
    if (B.list.length > 9 || burning(o.tree || o.b)) return null; const f = { t: 0, heat: 0.22, crew: [], out: 0, spread: 2.5, bite: 0, ...o }; if (f.tree) { const t = f.tree, h = (TALL[t.kind] || 6) * t.s; f.x = t.x; f.z = t.z; f.y = heightAt(t.x, t.z); f.fuel = 13 + 5 * t.s; f.at = [[0, h * 0.16, 0, 0.9], [0.2, h * 0.45, 0.1, 1.5], [-0.2, h * 0.72, -0.1, 1.9]]; }
    else { const b = f.b; f.x = b.x; f.z = b.z; f.y = b.fit.y || heightAt(b.x, b.z); f.fuel = 62; const C = cellsOf(b), top = Math.max(2.4, (b.fit.anchorTop || f.y + 4) - f.y - 1.0); const yw = b.fit.yaw || 0, c = Math.cos(yw), n = Math.sin(yw); let hw = 1.6, hd = 1.4; for (const [i, j] of C) { const dx = i + 0.5 - b.x, dz = j + 0.5 - b.z; hw = Math.max(hw, Math.abs(dx * c - dz * n)); hd = Math.max(hd, Math.abs(dx * n + dz * c)); } hw = Math.min(hw, 4.4); hd = Math.min(hd, 3.8); f.wide = Math.max(hw, hd);
      f.at = [[-0.62, 0.74, 0.66, 2.5], [0.58, 0.76, 0.62, 2.7], [0, 1.0, 0.05, 3.3], [-0.5, 1.0, -0.2, 2.6], [0.5, 1.0, -0.1, 2.8], [0.72, 0.30, 1.02, 1.7], [-0.70, 0.30, 1.02, 1.7], [0.95, 0.66, -0.4, 2.2]].map(([u, v, w, s]) => { const lx = u * hw, lz = w * hd; return [lx * c + lz * n, top * v, -lx * n + lz * c, s]; }); if (Q.room?.b === b) { Q.rooms.leave(true); toast('You stumble out into the air.'); } for (const v of S.villagers) if (v.home === b.id && v.inn) { v.inn = false; v.x = b.fit.ent.x; v.z = b.fit.ent.z; } }
    f.lit = f.at.map(([x, y, z, s], i) => { const e = { x: f.x + x, y: f.y + y, z: f.z + z, s: 0.1, kind: i % 3 === 2 || f.tree ? 'blaze' : 'torch', gone: false, seed: (i * 0.37 + f.x) % 1, full: s }; Q.fires.push(e); return e; }); f.thing = Q.add({ x: f.x, z: f.z, y: f.y, r: 0, use: { label: 'Beat it out', icon: 'fire', r: f.tree ? 2.4 : 5.2, when: () => f.heat > 0, act: () => { Q.pose(0.4); f.heat -= f.tree ? 0.2 : 0.07; sound.sfx('swing', 1); Q.burst(H.x + Math.sin(H.yaw), H.y + 1, H.z + Math.cos(H.yaw), 8, [1.8, 0.8, 0.3], 3); } } });
    B.list.push(f); sound.sfx('burn'); return f;
  }
  // the wayfarer lit it. Trees out in the hills are nobody's; near a house, or a house itself, is another matter
  function blame(f) {
    const by = S.villagers.filter(v => !Q.street.indoors(v) && Math.hypot(v.x - f.x, v.z - f.z) < 27), near = S.buildings.some(b => b.done && b.kind === 'house' && Math.hypot(b.x - f.x, b.z - f.z) < 15); if (f.tree && !near) return; const mine = f.b && Q.trade.mine(f.b); if (mine) return toast('It is yours to burn. The neighbours will not see it that way.');
    if (by.length) { const v = by.sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0]; Q.street.crime(f.b ? 'burned' : 'fired', v, f.b ? `setting fire to the ${X.HALL?.[f.b.kind] || f.b.kind}` : 'setting a fire beside the houses'); } else if (f.b) toast('Nobody saw. By morning everybody will be asking.');
    if (f.b) for (const v of S.villagers) X.civic?.feel(v, 'fear', 0.35, 'the fire');
  }
  const warm = (o, need) => { const w = warmed.get(o); const n = w && Q.t - w[1] < 9 ? w[0] + 1 : 1; warmed.set(o, [n, Q.t]); if (warmed.size > 24) warmed.delete(warmed.keys().next().value); return n >= need; };
  // a burning thing in the hand has been swung: what did it touch? True if there was something to catch
  B.touch = (inArc) => {
    if (Q.room || wet() > 0.7) return false; let b = null, bd = 2.3; for (const o of S.buildings) { if (!o.done || SAFE.has(o.kind) || Math.hypot(o.x - H.x, o.z - H.z) > 14) continue; const d = gapTo(o, H.x + Math.sin(H.yaw) * 0.6, H.z + Math.cos(H.yaw) * 0.6); if (d < bd) { bd = d; b = o; } }
    if (b && !burning(b)) { if (!warm(b, 3)) { if (warmed.get(b)[0] === 1) toast('The wood smoulders. Twice more and it will burn, with everything in it.'); Q.burst(H.x + Math.sin(H.yaw), H.y + 1.2, H.z + Math.cos(H.yaw), 6, [1.9, 0.9, 0.3], 2); return true; } const f = start({ b, by: 1 }); if (f) { toast('It has caught. There is no taking that back.'); blame(f); } return true; }
    let t = null; bd = 9; for (const q of Q.wilds.trees) { if (q.it.gone || q.fall || Math.abs(q.x - H.x) > 4 || Math.abs(q.z - H.z) > 4 || !inArc(q.x, q.z, 0.35)) continue; const d = Math.hypot(q.x - H.x, q.z - H.z); if (d < bd) { bd = d; t = q; } } if (!t || burning(t)) return false;
    Q.burst(t.x, heightAt(t.x, t.z) + 1, t.z, 5, [1.9, 0.9, 0.3], 2); if (warm(t, 2)) { const f = start({ tree: t, by: 1 }); if (f) { if (!B.told) { B.told = true; toast('It has caught. Fire goes from tree to tree when it is dry; rain puts it out.'); } blame(f); } } return true;
  };
  // something that burns has burst here
  B.at = (x, z, r) => { if (Q.room || wet() > 0.7) return; for (const b of S.buildings) if (b.done && !SAFE.has(b.kind) && gapTo(b, x, z) < r) { const f = start({ b, by: 1 }); if (f) { toast('The wall has caught.'); blame(f); } return; } const t = Q.wilds.trees.find(q => !q.it.gone && !q.fall && Math.hypot(q.x - x, q.z - z) < r); if (t) { const f = start({ tree: t, by: 1 }); if (f) blame(f); } };

  // ---------------------------------------------------------------- its life
  function close(f) { for (const e of f.lit) { e.gone = true; const i = Q.fires.indexOf(e); if (i >= 0) Q.fires.splice(i, 1); } f.thing.gone = true; for (const v of f.crew) { v.bucket = false; v.wait = 0.5; } if (f.b && S.buildings.includes(f.b)) f.b.obj.set(f.b.model, null); B.list.splice(B.list.indexOf(f), 1); }
  function crew(f, dt) {
    const w = S.nightF > 0.8 ? 0.6 : 1; f.crew = f.crew.filter(v => S.villagers.includes(v) && !v.fall && !v.flee); if (f.b && f.crew.length < 6 && (f.call = (f.call || 0) - dt) <= 0) { f.call = 1.1 / w; const v = folk(f.x, f.z, 46).filter(o => o.role !== 'child' && o.role !== 'elder' && !f.crew.includes(o) && !(o.hold > 0)).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0]; if (v) { v.inn = false; f.crew.push(v); v.goal = v.path = null; v.bucket = true; } }
    let n = 0; f.crew.forEach((v, i) => { const a = i * 1.05 + 0.4, r = Math.sqrt(cellsOf(f.b).length) * 0.62 + 1.6, x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r, d = Math.hypot(v.x - f.x, v.z - f.z); if (d < r + 3.5) { n++; v.path = v.goal = null; v.wait = 1; v.now = 3; v.yaw = Math.atan2(f.x - v.x, f.z - v.z); if (Math.random() < dt * 1.3) for (let k = 0; k < 4; k++) Q.fxAdd('puff', { x: v.x + Math.sin(v.yaw) * 0.6, y: heightAt(v.x, v.z) + 1.3, z: v.z + Math.cos(v.yaw) * 0.6, vx: Math.sin(v.yaw) * (3 + Math.random() * 2), vy: 2.4 + Math.random(), vz: Math.cos(v.yaw) * (3 + Math.random() * 2), g: 9, life: 0.7, s: 0.10, col: [0.72, 0.92, 1.1] }); } else if (!v.path) { v.wait = 0; v.goal = { x, z, own: true }; } });
    for (const v of folk(f.x, f.z, 15)) if (v.role === 'child' && !v.flee) Q.street.run?.(v, 5, f); if ((cryT -= dt) < 0) { cryT = 2.2; const v = pick(folk(f.x, f.z, 26)); if (v) Q.street.bark(v, pick(CRY), 2.2); } return n;
  }
  B.step = (dt) => {
    for (const f of B.list.slice()) {
      f.t += dt; const rain = wet(), hands = f.b ? crew(f, dt) : 0, grow = f.tree ? 0.085 : 0.030; f.heat = Math.min(1, f.heat + dt * (grow * (0.5 + 0.5 * dry()) - rain * 0.10 - hands * 0.0088 * (knows('wells') ? 2 : 1))); f.fuel -= dt * f.heat;
      for (const e of f.lit) { e.s = Math.max(0.05, e.full * f.heat * (0.9 + 0.1 * Math.sin(Q.t * 3 + e.seed * 9))); } if (Math.random() < dt * 5 * f.heat) { const e = pick(f.lit); Q.fxAdd('puff', { x: e.x + (Math.random() - 0.5), y: e.y + e.s * 0.6, z: e.z, vx: (Math.random() - 0.5) * 1.6 + 0.6, vy: 2.4 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 1.6, g: -0.4, life: 1.5, s: 0.06, col: [2.6, 1.1, 0.3] }); } if (f.b) { const k = Math.min(0.86, (1 - Math.max(0, f.fuel) / 62) * 1.05); f.b.obj.set(f.b.model, [0.035 + 0.05 * f.heat, 0.028, 0.026, k]); }
      if (f.heat <= 0) { sound.sfx('burn'); for (let i = 0; i < 7; i++) Q.fxAdd('puff', { x: f.x + (Math.random() - 0.5) * 3, y: f.y + 1 + Math.random() * 2, z: f.z + (Math.random() - 0.5) * 3, vx: 0.3, vy: 1.6, vz: 0, g: 0, life: 1.8, s: 0.16, col: [0.8, 0.82, 0.86] }); if (f.b) { toast('The fire is out. The house stands.'); const v = f.crew[0]; if (v) Q.street.bark(v, pick(DONE), 3); if (!f.by) Q.path.gain(10); } close(f); continue; }
      if (f.fuel <= 0) { fall(f); continue; }
      const dh = Math.hypot(H.x - f.x, H.z - f.z); if ((f.bite -= dt) <= 0 && f.heat > 0.4 && !Q.room && (f.tree ? dh < 0.95 : gapTo(f.b, H.x, H.z) < 0.9)) { f.bite = 1.3; Q.hurt(1, f.x, f.z, 3); } for (const e of Q.E) if (!e.dead && !(e.burn > 0.5) && Math.hypot(e.x - f.x, e.z - f.z) < (f.tree ? 1.3 : 3.4) && f.heat > 0.4) e.burn = 2.5;
      if ((f.spread -= dt) <= 0) { f.spread = 2.6; if (f.heat > 0.55 && Math.random() < 0.34 * dry()) jump(f); }
    }
    // whoever fights and burns carries the fire about, until it is water he stands in
    for (const e of Q.E) { const on = !e.dead && e.burn > 0 && !e.gone; if (on && WATER_Y - 0.05 > heightAt(e.x, e.z) && Q.ice < 0.6 && !(e.fly > 0)) { e.burn = 0; Q.burst(e.x, WATER_Y + 0.4, e.z, 12, [0.9, 0.95, 1.0], 2.4); sound.sfx('splash'); } if (on) { if (!e.flame) { e.flame = { kind: 'torch', gone: false, seed: Math.random() }; Q.fires.push(e.flame); } Object.assign(e.flame, { x: e.x, y: e.y + (e.fly || 0) + 0.75, z: e.z, s: 0.55 * (e.scale || 1) + 0.25 }); } else if (e.flame) { e.flame.gone = true; const i = Q.fires.indexOf(e.flame); if (i >= 0) Q.fires.splice(i, 1); e.flame = null; } }
    for (const f of Q.fires) if (f.kind === 'torch' && f.owner?.dead) f.gone = true; for (const r of B.ruins) if (S.day - r.day > 5 && Math.hypot(H.x - r.x, H.z - r.z) > 14) { r.thing.gone = true; r.dead = true; } B.ruins = B.ruins.filter(r => !r.dead);
  };
  // every third night, once somebody has learned to make them, the sky over the village flowers
  let next = 0; const HUE = [[2.4, 0.9, 0.5], [0.7, 1.5, 2.4], [2.2, 1.7, 0.7], [1.0, 2.2, 1.0], [2.2, 0.8, 1.8]];
  B.sky = (dt) => {
    const h = S.min / 60; if (!knows('fireworks') || S.day % 3 || h < 20 || h > 21.6 || Q.room || wet() > 0.4) return; if ((next -= dt) > 0) return; next = 1.1 + Math.random() * 1.9; const L = S.buildings.filter(b => b.kind === 'house'); if (!L.length) return; const c = pick(L); if (Math.hypot(c.x - H.x, c.z - H.z) > 120) return; if (B.shown !== S.day) { B.shown = S.day; toast('Fireworks, over the village.'); X.civic?.tell('There were fireworks', 'joy', [], 0.5); }
    const x = c.x + (Math.random() - 0.5) * 26, z = c.z + (Math.random() - 0.5) * 26, y0 = heightAt(x, z), y = y0 + 19 + Math.random() * 9, col = pick(HUE); sound.sfx('rocket'); Q.fxAdd('puff', { x, y: y0 + 1, z, vx: 0, vy: (y - y0) / 0.9, vz: 0, g: 0, life: 0.9, s: 0.22, col: [2.4, 1.8, 1.0] });
    Q.after(0.9, () => { sound.sfx('boom'); for (const [sp, n, k] of [[9, 20, 1], [5, 14, 0.7]]) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.acos(2 * Math.random() - 1); Q.fxAdd('puff', { x, y, z, vx: Math.sin(u) * Math.cos(a) * sp, vy: Math.cos(u) * sp, vz: Math.sin(u) * Math.sin(a) * sp, g: 3.2, life: 1.5 + Math.random() * 0.6, s: 0.24, col: col.map(v => v * k * 1.3) }); } } });
  };
  function jump(f) {
    let t = null, bd = 4.6; for (const q of Q.wilds.trees) { if (q.it.gone || q.fall || burning(q) || Math.abs(q.x - f.x) > 7 || Math.abs(q.z - f.z) > 7) continue; const d = f.b ? gapTo(f.b, q.x, q.z) + 1.6 : Math.hypot(q.x - f.x, q.z - f.z); if (d < bd) { bd = d; t = q; } } if (t) return start({ tree: t, by: f.by });
    if (Math.random() < 0.4) for (const b of S.buildings) if (b.done && !SAFE.has(b.kind) && !burning(b) && gapTo(b, f.x, f.z) < (f.b ? 6.5 : 2.6) && !(f.b && knows('tiles')) && !B.list.some(o => o !== f && o.b)) return start({ b, by: f.by });
  }

  // ---------------------------------------------------------------- what is left
  const ash = (n) => { const mb = new MB(), c = (k) => [0.075 * k, 0.07 * k, 0.068 * k]; mb.cyl(0, 0, 0, n > 1 ? 2.3 : 0.8, n > 1 ? 1.7 : 0.5, 0.12, 14, c(1.6)); if (n > 1) { for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 1.7 * ((i * 7) % 5) / 5; mb.limb([Math.cos(a) * r, 0.1, Math.sin(a) * r], [Math.cos(a + 1.1) * (r + 0.9), 0.35 + (i % 3) * 0.5, Math.sin(a + 1.1) * (r + 0.9)], 0.10, 0.07, c(1 + (i % 3) * 0.3), 6); } for (const [x, z, h] of [[-1.9, -1.5, 1.5], [1.8, -1.4, 0.9], [1.7, 1.6, 1.2], [-1.8, 1.5, 0.5]]) mb.cyl(x, 0, z, 0.12, 0.08, h, 7, c(1.2)); } mb.sw = -1.25; for (let i = 0; i < (n > 1 ? 9 : 3); i++) mb.ball(Math.cos(i * 2.1) * (n > 1 ? 1.2 : 0.35), 0.13, Math.sin(i * 2.1) * (n > 1 ? 1.1 : 0.3), 0.07, 0.03, 0.07, [1.0, 0.36, 0.10], 0, 3, 5); return R.mesh(mb.finish()); }; const heap = {};
  function remnant(x, z, kind, day, loot) {
    const big = kind === 'tree' ? 1 : 2, r = { x, z, kind, day, loot }; r.thing = Q.add({ x, z, r: big > 1 ? 1.5 : 0, mesh: heap[big] || (heap[big] = ash(big)), use: { label: 'Search the ashes', icon: 'hand', r: big > 1 ? 3.0 : 1.7, when: () => r.loot, act: () => search(r) } }); B.ruins.push(r); while (B.ruins.length > 14) { const o = B.ruins.shift(); o.thing.gone = true; } return r;
  }
  function search(r) {
    r.loot = 0; Q.pose(0.9); sound.sfx('door'); const got = [], give = (id, n) => { const g = Q.pack.add(id, n, true); if (g) got.push(`${g} ${g > 1 ? Q.pack.plural(id) : Q.pack.ITEMS[id].name.toLowerCase()}`); }, big = r.kind !== 'tree'; give('charcoal', big ? 3 + (Math.random() * 4 | 0) : 1 + (Math.random() * 2 | 0)); if (big) { const mon = 8 + (Math.random() * 38 | 0); H.mon += mon; got.push(`${mon} mon, blackened`); if (Math.random() < 0.6) give('timber', 1 + (Math.random() * 2 | 0)); for (const [id, a, b, p] of LEFT[r.kind] || []) if (Math.random() < p && Q.pack.ITEMS[id]) give(id, a + (Math.random() * (b - a + 1) | 0)); } else if (Math.random() < 0.15) give('shard', 1);
    if (big && (r.kind === 'smithy' || Math.random() < 0.12)) { for (const l of Q.gear.roll({ tier: r.kind === 'smithy' ? 4 : 1, arm: r.kind === 'smithy' ? 'katana' : null })) if ((l.piece || l.arm) && Q.gear.take(l, 'the ashes')) got.push(Q.gear.line(l).toLowerCase()); }
    toast(got.length ? `In the ashes: ${got.join(', ')}.` : 'Only ash.'); if (big) { const v = S.villagers.find(o => !Q.street.indoors(o) && !o.fall && Math.hypot(o.x - r.x, o.z - r.z) < 13); if (v) Q.street.crime('stole', v, 'robbing the ashes'); } X.persist();
  }
  function fall(f) {
    close(f); sound.sfx('slam'); Q.shake = Math.max(Q.shake, f.b ? 0.35 : 0.15); for (let i = 0; i < 6; i++) Q.burst(f.x + (Math.random() - 0.5) * 3, f.y + 0.6 + Math.random() * 2, f.z + (Math.random() - 0.5) * 3, 10, [1.9, 0.8, 0.25], 4.5);
    if (f.tree) { Q.wilds.burnt(f.tree); remnant(f.x + 0.5, f.z + 0.4, 'tree', S.day, 1); return; }
    const b = f.b, name = X.HALL?.[b.kind] || b.kind, L = S.villagers.filter(v => v.home === b.id); for (const v of L) { const to = S.buildings.find(o => o !== b && o.kind === 'house' && o.done && S.villagers.filter(q => q.home === o.id).length < 6); if (to) { if (X.civic?.move) X.civic.move(v, to); else v.home = to.id; } X.civic?.feel(v, 'grief', 0.7, 'the house burned'); }
    if (Q.trade.own[b.id]) { toast(`${Q.trade.own[b.id].name} is gone.`); delete Q.trade.own[b.id]; } const { x, z } = b, kind = b.kind; X.raze(b); X.chronicle(`The ${name} burned to the ground${f.by ? ', and it was no accident' : ''}`, true); X.civic?.tell(`The ${name} burned down`, 'fear', L.map(v => v.id), 1.6); remnant(x, z, kind, S.day, 1); toast(`The ${name} falls in on itself.`); X.persist();
  }
  B.marks = () => B.list.filter(f => f.b).map(f => ({ id: 'fire', kind: 'person', x: f.x, z: f.z, c: '#ff8a3c', always: true, name: 'Fire', note: 'A building is burning. Help beat it out, or stay well away.' }));
  B.save = () => (B.ruins.length ? { v: 1, r: B.ruins.map(r => [Math.round(r.x * 10) / 10, Math.round(r.z * 10) / 10, r.kind, r.day, r.loot ? 1 : 0]) } : undefined);
  B.load = (d) => { for (const f of B.list.slice()) close(f); for (const r of B.ruins) r.thing.gone = true; B.ruins = []; if (d && d.v === 1 && Array.isArray(d.r)) for (const [x, z, k, day, l] of d.r.slice(0, 14)) if (Number.isFinite(+x) && Number.isFinite(+z)) remnant(+x, +z, String(k).slice(0, 12), day | 0, l ? 1 : 0); };
  B.start = start; void LAND; return B;
}
