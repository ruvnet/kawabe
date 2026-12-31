// The wild creatures of the country beyond, by the kind of country, and what drifts in its air (docs/adr/0061). They keep their distance:
// come near and the herd lifts its heads; come nearer, or swing at anything, and it is gone. None of them can be hurt. Their bodies are in cast/
// (tools/skeleton/critter.py) and their movement is js/critter.js, the same as for the animals people keep.
import { N, WATER_Y, heightAt, riverDist } from './geo.js';
import { createCritter } from './critter.js';
import { NR } from './regions.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), any = (a, b) => a + Math.random() * (b - a);
// cast: which body;  k: drawn how large;  walk, run: metres a second;  shy: how near before it goes;  herd: how many go together;
// bird: it flies off;  soar: how many of them ride the wind instead of standing;  sit: how often one of them sits;  tint: a colour washed over it
export const KIN = {
  deer: { cast: 'deer', k: 1.0, walk: 0.75, run: 7.2, shy: 9, herd: [2, 4], r: 0.4, say: 'Sika deer.' },
  stag: { cast: 'stag', k: 1.08, walk: 0.7, run: 7.6, shy: 10, herd: [1, 1], r: 0.45, say: 'A stag, watching you.' },
  boar: { cast: 'boar', k: 1.05, walk: 0.65, run: 5.6, shy: 6, herd: [1, 3], r: 0.45, say: 'Wild boar, rooting.' },
  monkey: { cast: 'monkey', k: 1.1, walk: 0.65, run: 3.6, shy: 4.5, herd: [3, 5], r: 0.3, sit: 0.6, say: 'Snow monkeys.' },
  hare: { cast: 'hare', k: 1.45, walk: 0.7, run: 6.4, shy: 8, herd: [1, 2], r: 0.18 },
  snowhare: { cast: 'snowhare', k: 1.45, walk: 0.7, run: 6.4, shy: 8, herd: [1, 2], r: 0.18, say: 'A hare in its winter coat.' },
  fox: { cast: 'fox', k: 1.15, walk: 1.0, run: 6.4, shy: 9, herd: [1, 1], r: 0.22, say: 'A fox.' },
  tanuki: { cast: 'tanuki', k: 1.25, walk: 0.55, run: 4.0, shy: 6, herd: [1, 2], r: 0.24, say: 'A tanuki.' },
  crane: { cast: 'crane', k: 1.0, walk: 0.55, run: 1.4, shy: 13, herd: [2, 4], r: 0.35, bird: 1, say: 'Red-crowned cranes.' },
  gull: { cast: 'gull', k: 1.15, walk: 0.3, run: 0.9, shy: 6, herd: [4, 7], r: 0.16, bird: 1, soar: 0.55, say: 'Gulls on the shore.' },
  crow: { cast: 'pigeon', k: 1.55, walk: 0.35, run: 0.9, shy: 5, herd: [2, 5], r: 0.14, bird: 1, soar: 0.25, tint: [0.022, 0.022, 0.03, 0.9] },
};
// by the kind of country (js/regions.js): green, coast, snow, dunes, old forest, moor, stone forest, blossom hills, burnt land
export const WHERE = [
  { deer: 3, hare: 3, fox: 1, crane: 1 }, { gull: 6, crane: 1 }, { monkey: 3, snowhare: 3, stag: 1, fox: 1 }, { hare: 2, fox: 2, crow: 2 },
  { deer: 3, stag: 1, boar: 2, monkey: 2, tanuki: 2 }, { crane: 3, deer: 2, hare: 2, boar: 1 }, { monkey: 4, crane: 1, tanuki: 1 }, { deer: 3, stag: 1, crane: 2, hare: 2 }, { crow: 4, fox: 1 },
];
// what drifts on the air of each: the colour of what falls and how much of it; fireflies by night; sparks up out of cracked ground
const AIR = [null, null, { col: [0.97, 0.98, 1.0], many: 0.28 }, { col: [0.88, 0.72, 0.46], many: 0.2 }, { col: [0.52, 0.66, 0.24], many: 0.3, flies: 0.75 },
  { col: [0.96, 0.91, 0.76], many: 0.32, flies: 0.2 }, { col: [0.62, 0.74, 0.42], many: 0.14, flies: 0.45 }, { col: [0.98, 0.74, 0.82], many: 0.9 }, { col: [0.36, 0.34, 0.33], many: 0.55, sparks: 1 }];

export function createBeasts(Q, { beyond }) {
  const { X, H } = Q, { S, R, toast } = X, Z = { list: [], herds: [], land: 0, weight: 0 }, pool = [], P = new Float32Array(NR), said = new Set();
  const obj = () => pool.pop() || R.object(); let MOST = 8;
  let wait = 0.5, look = 0, fresh = true, sparks = 0;
  // past the valley's own fields (its own wild things are js/fauna.js's business)
  const out = (x, z) => x < -8 || z < -8 || x > N + 8 || z > N + 8;
  const dry = (x, z) => heightAt(x, z) > WATER_Y + 0.14;
  const level = (x, z, d) => Math.abs(heightAt(x + 0.8, z) - heightAt(x - 0.8, z)) < d && Math.abs(heightAt(x, z + 0.8) - heightAt(x, z - 0.8)) < d;
  const fit = (kin, x, z) => { if (!out(x, z)) return false; const y = heightAt(x, z); if (kin === KIN.gull) return y > WATER_Y + 0.08 && y < 2.2 && level(x, z, 0.8); return y > WATER_Y + 0.2 && y < 34 && level(x, z, 1.3) && riverDist(x, z) > 3 && beyond.path(x, z) > 3 && !beyond.clear(x, z, 3); };

  function choose(land) { const w = WHERE[land], keys = Object.keys(w); let n = 0; for (const k of keys) n += w[k]; let u = Math.random() * n; for (const k of keys) if ((u -= w[k]) <= 0) return k; return keys[0]; }

  const born = (herd, x, z) => ({ herd, kin: herd.kin, x, z, y: Math.max(heightAt(x, z), WATER_Y), yaw: Math.random() * 6.2832, st: 'rest', t: any(0.5, 5), act: 'stand', v: 0, look: 0, turn: 0, up: 0, flap: 0, bank: 0, born: fresh ? 1 : 0, k: herd.kin.k * any(0.9, 1.1), cr: createCritter(), obj: obj(), bold: true });
  // a herd somewhere about: `near` and `far` are how far from the wayfarer
  function spawn(near, far) {
    for (let tries = 0; tries < 14; tries++) {
      const a = Math.random() * 6.2832, d = any(near, far), x = H.x + Math.cos(a) * d, z = H.z + Math.sin(a) * d; if (!out(x, z)) continue;
      const land = beyond.country(x, z), name = choose(land), kin = KIN[name]; if (Z.herds.filter((h) => h.name === name).length >= 2) continue;
      const aloft = kin.soar && Math.random() < kin.soar; if (!aloft && !fit(kin, x, z)) continue; if (aloft && !out(x, z)) continue;
      const herd = { name, kin, x, z, scared: 0, list: [], aloft }, many = Math.round(any(kin.herd[0], kin.herd[1])), room = MOST - Z.list.length; if (room < 1) return false;
      for (let i = 0; i < Math.min(many, room); i++) {
        const u = i * 2.39996 + Math.random(), q = i ? 1.1 + Math.sqrt(i) * 1.2 : 0, cx = x + Math.cos(u) * q, cz = z + Math.sin(u) * q; if (i && !aloft && !(dry(cx, cz) && level(cx, cz, 1.6))) continue;
        const c = born(herd, cx, cz);
        if (aloft) { c.st = 'soar'; c.up = 1; c.a = Math.random() * 6.28; c.rad = any(5, 12); c.high = any(6, 13); c.way = i % 2 ? 1 : -1; c.y += c.high; }
        herd.list.push(c); Z.list.push(c);
      }
      if (herd.list.length) { Z.herds.push(herd); return true; }
    }
    return false;
  }
  const leave = (c) => { c.gone = true; pool.push(c.obj); };
  // walk or run along a heading; a bank, a drop or water turns it aside
  function go(c, speed, dt) {
    const step = speed * dt, nx = c.x + Math.sin(c.yaw) * (step + 0.5), nz = c.z + Math.cos(c.yaw) * (step + 0.5);
    if (!dry(nx, nz) || Math.abs(heightAt(nx, nz) - heightAt(c.x, c.z)) > 0.75 || !out(nx, nz)) { c.side = c.side || (Math.random() < 0.5 ? -1 : 1); c.yaw += c.side * dt * 4; c.turn = c.side; c.v = 0; return; }
    const x0 = c.x, z0 = c.z; Q.moveBody(c, Math.sin(c.yaw) * step, Math.cos(c.yaw) * step, c.kin.r); c.v = speed;
    if (Math.hypot(c.x - x0, c.z - z0) < step * 0.3) { c.side = c.side || (Math.random() < 0.5 ? -1 : 1); c.yaw += c.side * dt * 3; } else c.side = 0;
  }
  const turnTo = (c, to, dt, rate) => { const d = Q.angDiff(to, c.yaw); c.turn = clamp(d, -1, 1); c.yaw += d * Math.min(1, dt * rate); };

  function live(c, dt) {
    const kin = c.kin, herd = c.herd, dx = c.x - H.x, dz = c.z - H.z, d = Math.hypot(dx, dz) || 1, away = Math.atan2(dx, dz), speed = Math.hypot(H.vx, H.vz);
    c.born = Math.min(1, c.born + dt * 1.4); c.t -= dt; c.turn = 0; c.v = 0; c.look = 0;
    if (d > 74) { leave(c); return; }
    if (kin.say && d < 17 && c.born >= 1 && !said.has(herd.name) && !Q.U.dlg && !herd.aloft) { said.add(herd.name); toast(kin.say); }
    // what sends them off: somebody coming fast or very close, a blade swung nearby, a foe among them
    if (!herd.scared && c.st !== 'soar' && ((d < kin.shy && speed > 1.2) || d < kin.shy * 0.45 || (H.st === 'attack' && d < kin.shy + 5) || (Q.E.length && Q.E.some((e) => !e.dead && Math.hypot(e.x - c.x, e.z - c.z) < 6)))) herd.scared = 0.001;
    if (c.st === 'soar') {                                             // wide turns on the wind
      c.a += dt * c.way * 3.4 / c.rad; const tx = herd.x + Math.cos(c.a) * c.rad, tz = herd.z + Math.sin(c.a) * c.rad, ex = tx - c.x, ez = tz - c.z, l = Math.hypot(ex, ez) || 1, s = Math.min(l, 5 * dt);
      c.x += ex / l * s; c.z += ez / l * s; turnTo(c, Math.atan2(ex, ez), dt, 4); c.v = 4; c.up = 1; c.bank = -c.way * 0.35; c.flap = Math.sin(c.a * 2.3 + c.rad) > 0.55 ? 0.7 : 0;
      c.y += (Math.max(heightAt(c.x, c.z), WATER_Y) + c.high + Math.sin(c.a * 1.7) * 1.2 - c.y) * Math.min(1, dt * 1.5); return;
    }
    if (herd.scared && c.st !== 'flee' && c.st !== 'fly') {            // one goes, and the rest a breath after
      if (c.lag == null) c.lag = d < kin.shy * 1.3 ? 0 : Math.random() * 0.5;
      if ((c.lag -= dt) <= 0) { c.st = kin.bird ? 'fly' : 'flee'; c.t = any(3, 5); c.yaw0 = away + (Math.random() - 0.5) * 0.8; c.lift = any(2.2, 3.4); c.act = 'stand'; }
    }
    if (c.st === 'fly') {
      turnTo(c, c.yaw0, dt, 3); const sp = Math.min(8, 2 + (5 - c.t) * 2.4); c.x += Math.sin(c.yaw) * sp * dt; c.z += Math.cos(c.yaw) * sp * dt; c.y += c.lift * dt * (c.t > 0 ? 1 : 0.35); c.up = 1; c.flap = 1; c.v = sp;
      if (c.t < -5 || d > 55) leave(c); return;
    }
    if (c.st === 'flee') {
      c.act = 'stand'; turnTo(c, c.side ? c.yaw : away + Math.sin(c.t * 2 + c.k * 9) * 0.3, dt, 6); go(c, kin.run * Math.min(1, 0.45 + (5 - c.t)), dt);
      if (c.t < 0) { if (d > 26) { c.st = 'rest'; c.t = any(2, 4); c.lag = null; if (c === herd.list.find((m) => !m.gone)) { herd.x = c.x; herd.z = c.z; herd.scared = 0; } } else c.t = 1; }
    } else if (c.st === 'walk') {
      const ex = c.tx - c.x, ez = c.tz - c.z, l = Math.hypot(ex, ez); turnTo(c, Math.atan2(ex, ez), dt, 3); go(c, kin.walk, dt); c.act = 'stand';
      if (l < 0.6 || c.t < 0) { c.st = 'rest'; c.t = any(0.5, 2); }
    } else {                                                           // at rest: grazing, sitting, looking about
      if (d < kin.shy * 1.9 && d > 0) { c.act = 'alert'; c.look = clamp(Q.angDiff(Math.atan2(-dx, -dz), c.yaw), -1.2, 1.2); }
      else if (c.act === 'alert') { c.act = 'stand'; c.t = Math.min(c.t, 1); }
      if (c.t < 0) {
        const u = Math.random(), night = S.nightF > 0.75;
        if (u < 0.38 && !night) { const a = Math.random() * 6.28, q = any(1, 6), tx = herd.x + Math.cos(a) * q, tz = herd.z + Math.sin(a) * q; if (dry(tx, tz)) { c.st = 'walk'; c.tx = tx; c.tz = tz; c.t = 8; c.side = 0; } else c.t = 1; }
        else { c.act = night && !kin.bird && u < 0.7 ? 'lie' : kin.sit && u < kin.sit + 0.38 ? 'sit' : u < 0.82 ? 'graze' : 'stand'; c.t = c.act === 'sit' || c.act === 'lie' ? any(6, 14) : any(2, 7); }
      }
    }
    const g = heightAt(c.x, c.z); c.y += (g - c.y) * Math.min(1, dt * 12); c.up = 0; c.flap = 0; c.bank = 0;
  }

  Z.step = (dt) => {
    const about = Q.mode === 'adv' && !Q.room && !Q.cage;
    if ((look -= dt) <= 0) {                                           // which country is all about him
      look = 0.6; const w = beyond.weight(H.x, H.z); beyond.parts(H.x, H.z, P); let k = 0; for (let i = 1; i < NR; i++) if (P[i] > P[k]) k = i; Z.land = k; Z.weight = out(H.x, H.z) ? w * P[k] : 0;
    }
    if (!about) return;
    MOST = X.level() > 2 ? 13 : 8;      // fewer on a phone
    if ((wait -= dt) <= 0) { wait = fresh ? 0.3 : any(2.5, 6); if (Z.list.length < MOST && out(H.x, H.z)) { const ok = fresh ? spawn(13, 26) : spawn(32, 56); if (fresh && (!ok || Z.herds.length >= 2)) fresh = false; } }
    for (const c of Z.list) live(c, dt);
    for (let i = Z.list.length - 1; i >= 0; i--) if (Z.list[i].gone) { const c = Z.list[i]; c.herd.list.splice(c.herd.list.indexOf(c), 1); Z.list.splice(i, 1); }
    for (let i = Z.herds.length - 1; i >= 0; i--) if (!Z.herds[i].list.length) Z.herds.splice(i, 1);
    // cinders lifting out of the burnt ground
    const air = AIR[Z.land]; if (air?.sparks && Z.weight > 0.5 && X.level() > 1 && (sparks -= dt) < 0) { sparks = 0.22; const a = Math.random() * 6.28, q = 2 + Math.random() * 11, x = H.x + Math.cos(a) * q, z = H.z + Math.sin(a) * q; if (dry(x, z)) R.emit({ x, y: heightAt(x, z) + 0.1, z, n: 4, speed: 0.7, col: [1.5, 0.55, 0.12], size: 0.7 }); }
  };
  // for the sky's own drift of petals: what the country about him sends down, or null for the valley's
  Z.air = () => { const a = AIR[Z.land]; return a && Z.weight > 0.35 ? { col: a.col, many: a.many * clamp((Z.weight - 0.35) * 2, 0, 1), flies: a.flies || 0 } : null; };
  Z.draw = (dt, opaque) => {
    if (Q.room) return; const eye = Q.mode === 'adv' ? H : { x: X.cam.tx, z: X.cam.tz };
    for (const c of Z.list) { if (Math.hypot(c.x - eye.x, c.z - eye.z) > 62) continue; const k = c.k * clamp(c.born * 1.6, 0.05, 1); Q.animals.put(c, c.kin.cast, c.x, c.y, c.z, c.yaw, k, { v: c.v, act: c.act, look: c.look, wag: 0, turn: c.turn, scale: k, up: c.up, flap: c.flap, bank: c.bank, nod: 0 }, opaque, dt, !c.kin.bird && Math.hypot(c.x - eye.x, c.z - eye.z) < 30, c.kin.tint); }
  };
  // one of a kind, stood where asked (the test scripts use this)
  Z.put = (name, x, z, yaw = 0) => { const herd = { name, kin: KIN[name], x, z, scared: 0, list: [] }, c = born(herd, x, z); c.yaw = yaw; c.born = 1; c.t = 99; herd.list.push(c); Z.list.push(c); Z.herds.push(herd); return c; };
  Z.clear = () => { for (const c of Z.list) pool.push(c.obj); Z.list.length = 0; Z.herds.length = 0; fresh = true; wait = 0.3; };
  return Z;
}
