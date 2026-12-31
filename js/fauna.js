// Wildlife. A heron in the shallows, deer at the wood's edge, a fox at dusk, a hare in the meadow, a tanuki nosing about
// after dark, an owl in the great tree. They keep to their own hours and ground, and are gone if you come too close.
// Seeing one for the first time is a find (js/sites.js keeps the tally).
import { N, WATER_Y, M, heightAt } from './geo.js';
import * as K from './sitekit.js';
import { createCritter } from './critter.js';

export const BEASTS = {
  heron:  { name: 'Heron', note: 'Stands in the shallows as if it had all day.', hint: 'Something tall stands in the shallows by day.', seen: 'A heron, fishing the shallows.', see: 12, shy: 6.5, fly: true },
  deer:   { name: 'Deer', note: 'Keeps to the edge of the woods, and sees you first.', hint: 'Something watches from the edge of the woods.', seen: 'A deer at the wood\u2019s edge. It has seen you too.', see: 13, shy: 8, run: 7.6, hop: 0.42, stride: 2.4 },
  fox:    { name: 'Fox', note: 'Crosses open ground at dusk, about its own business.', hint: 'Something slips across open ground at dusk.', seen: 'A fox, going about the evening\u2019s business.', see: 11, shy: 7, run: 7.0, hop: 0.12, stride: 3.6 },
  hare:   { name: 'Hare', note: 'Sits up in the meadow, all ears. White in winter.', hint: 'Something small sits up in the meadow by day.', seen: 'A hare, all ears.', see: 8.5, shy: 4.6, run: 6.6, hop: 0.34, stride: 3.0 },
  raccoon: { name: 'Raccoon', note: 'Washes what it has stolen before it eats it.', hint: 'Something with a ringed tail is at the storehouse after dark.', seen: 'A raccoon, masked for the work.', see: 8.5, shy: 3.8, run: 4.2, hop: 0.06, stride: 5 },
  tanuki: { name: 'Tanuki', note: 'Comes down after dark to see what the village has left out.', hint: 'Something noses about the houses after dark.', seen: 'A tanuki, nosing about after dark.', see: 8.5, shy: 4.2, run: 3.6, hop: 0.06, stride: 5 },
  owl:    { name: 'Owl', note: 'Sits on the low bough of the great tree at night.', hint: 'Something sits in the great tree at night.', seen: 'An owl on the low bough, looking straight at you.', see: 9.5 },
};

const BODIED = { fox: 1.15, tanuki: 1.25, raccoon: 1.25, hare: 1.45, deer: 1.0 };
export function createFauna(Q, Z) {
  const { X, H } = Q, { R, S } = X;
  const mesh = {}, mk = (k, f) => mesh[k] || (mesh[k] = R.mesh(f()));
  const MESH = { heron: () => K.buildHeron(false), deer: () => K.buildDeer(false), stag: () => K.buildDeer(true), fox: K.buildFox, hare: () => K.buildHare(false), snowhare: () => K.buildHare(true), tanuki: K.buildTanuki, raccoon: K.buildTanuki, owl: K.buildOwl, wing: () => K.buildWings(0.95, false, [1]) };
  const pool = [], obj = () => pool.pop() || R.object(), list = []; let spawnT = 5, owl = null;
  const walk = (x, z) => X.walkable(Math.floor(x), Math.floor(z)), wood = (x, z) => X.solid(Math.floor(x), Math.floor(z));
  const woods = (x, z, r) => { let n = 0; for (let j = -r; j <= r; j += 2) for (let i = -r; i <= r; i += 2) if (wood(x + i, z + j)) n++; return n; };
  const winter = () => Q.ice > 0.5 || S.season === 'Winter';
  const awake = () => Q.story.done || Q.story.stage() >= 1;             // while the Hush holds the whole valley, nothing stirs
  const wrongHour = (kind) => (S.nightF > 0.6 ? kind === 'hare' || kind === 'heron' || kind === 'deer' : S.nightF < 0.3 && (kind === 'tanuki' || kind === 'raccoon' || kind === 'fox'));      // each keeps its own hours
  // somewhere this kind would be, far enough off not to be startled at once
  function place(kind) {
    for (let k = 0; k < 14; k++) {
      const a = Math.random() * 6.2832, r = 15 + Math.random() * 11, x = H.x + Math.cos(a) * r, z = H.z + Math.sin(a) * r; if (x < 5 || z < 5 || x > N - 5 || z > N - 5) continue;
      const h = heightAt(x, z);
      if (kind === 'heron') { if (h > WATER_Y - 0.14 && h < WATER_Y + 0.16) return { x, z }; continue; }
      if (!walk(x, z) || Z.safe(x, z)) continue; const w = woods(x, z, 4);
      if (kind === 'deer' ? w >= 3 : kind === 'hare' ? w === 0 : kind === 'tanuki' || kind === 'raccoon' ? S.buildings.some(b => b.done && Math.hypot(b.x - x, b.z - z) < 15) || Z.folk.some(p => Math.hypot(p.thing.x - x, p.thing.z - z) < 16) : w <= 2) return { x, z };
    }
    return null;
  }
  function spawn() {
    const n = S.nightF, day = n < 0.3, dark = n > 0.6, kinds = [];
    if (day) kinds.push('hare', 'heron', 'deer'); else if (!dark) kinds.push('deer', 'fox', 'heron', 'fox'); else kinds.push('fox', 'tanuki', 'raccoon', 'raccoon');
    const kind = kinds[(Math.random() * kinds.length) | 0]; if (list.some(b => b.kind === kind) || (kind === 'heron' && Q.ice > 0.5)) return;
    const at = place(kind); if (!at) return;
    const look = kind === 'deer' && Math.random() < 0.4 ? 'stag' : kind === 'hare' && winter() ? 'snowhare' : kind;
    list.push({ kind, look, x: at.x, z: at.z, y: Math.max(heightAt(at.x, at.z), kind === 'heron' ? WATER_Y - 0.1 : -9), yaw: Math.random() * 6.28, st: 'idle', t: 0, born: 0, life: 45 + Math.random() * 40, turnT: 2 + Math.random() * 4, lift: 0, obj: obj(), w1: null, w2: null });
  }
  const leave = (b) => { b.gone = true; pool.push(b.obj); if (b.w1) pool.push(b.w1, b.w2); };
  function step(dt) {
    const tree = Z.things.tree;                                         // the owl keeps one perch, and only the dark hours
    if (tree && S.nightF > 0.6 && awake()) { if (!owl) owl = { obj: obj(), t: 0, s: 0 }; owl.s = Math.min(1, owl.s + dt * 2); owl.t += dt; if (owl.s > 0.9 && Math.hypot(tree.x - H.x, tree.z - H.z) < BEASTS.owl.see && !Q.U.dlg) Z.sight('owl'); }
    else if (owl) { owl.s -= dt * 2; if (owl.s <= 0) { pool.push(owl.obj); owl = null; } }
    if ((spawnT -= dt) <= 0) { spawnT = 3 + Math.random() * 4; if (awake() && list.length < 2 && !Q.E.some(e => !e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 14)) spawn(); }
    for (const b of list) {
      const B = BEASTS[b.kind], dx = b.x - H.x, dz = b.z - H.z, d = Math.hypot(dx, dz) || 1; b.t += dt; b.born = Math.min(1, b.born + dt * 2);
      if (b.st === 'idle') {
        if (b.born > 0.9 && d < B.see && !Q.U.dlg) Z.sight(b.kind);
        if ((b.turnT -= dt) <= 0) { b.turnT = 2.5 + Math.random() * 5; b.want = b.yaw + (Math.random() - 0.5) * 2.2; b.nib = Math.random() < 0.5 ? 1.4 : 0; }
        if (b.want != null) b.yaw += Q.angDiff(b.want, b.yaw) * Math.min(1, dt * 2);
        b.nib = Math.max(0, (b.nib || 0) - dt);
        const scared = d < B.shy || Q.E.some(e => !e.dead && Math.hypot(e.x - b.x, e.z - b.z) < 5) || (H.st === 'attack' && d < B.shy + 4);
        if (scared) { b.st = 'flee'; b.t = 0; b.yaw = Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.7; if (B.fly) { b.w1 = obj(); b.w2 = obj(); Q.sound.sfx('roll'); } }
        else if (((b.life -= dt) <= 0 || wrongHour(b.kind)) && d > 17) leave(b); else if (d > 44) leave(b);
      } else {
        if (B.fly) { b.lift += dt * 2.6; const sp = 2.5 + Math.min(1, b.t) * 5.5; b.x += Math.sin(b.yaw) * sp * dt; b.z += Math.cos(b.yaw) * sp * dt; b.yaw += dt * 0.25; }
        else {
          const sp = B.run * Math.min(1, 0.4 + b.t * 2), nx = b.x + Math.sin(b.yaw) * sp * dt, nz = b.z + Math.cos(b.yaw) * sp * dt;
          if (walk(nx + Math.sin(b.yaw) * 0.8, nz + Math.cos(b.yaw) * 0.8) && nx > 2 && nz > 2 && nx < N - 2 && nz < N - 2) { b.x = nx; b.z = nz; } else b.yaw += (b.side = b.side || (Math.random() < 0.5 ? 1 : -1)) * dt * 7;
          b.y = heightAt(b.x, b.z);
        }
        if (b.t > 4.2 || d > 34) leave(b);
      }
    }
    for (let i = list.length - 1; i >= 0; i--) if (list[i].gone) list.splice(i, 1);
  }
  const rotZ = (a) => { const m = M.ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; };
  function draw(opaque) {
    if (owl) { const t = Z.things.tree, p = K.TREE_PERCH, c = Math.cos(t.yaw), s = Math.sin(t.yaw), x = t.x + p[0] * c + p[2] * s, z = t.z - p[0] * s + p[2] * c, look = Math.atan2(H.x - x, H.z - z), ms = mk('owl', MESH.owl), k = 1.15 * owl.s;
      owl.obj.set(Q.scaled(M.trs(x, t.y + p[1] + Math.sin(owl.t * 0.9) * 0.012, z, look), k, k, k), null); opaque.push({ mesh: ms, obj: owl.obj, count: ms.count }); }
    for (const b of list) {
      if (BODIED[b.kind] && Q.animals) {                                // these have a skeleton (js/critter.js)
        const v = b.st === 'flee' ? BEASTS[b.kind].run * Math.min(1, 0.4 + b.t * 2) : 0, k = BODIED[b.kind] * b.born * (b.st === 'flee' ? Q.clamp((4.2 - b.t) * 2.5, 0, 1) : 1); if (!b.cr) b.cr = createCritter(); const as = b.look || b.kind; if (Q.animals.body(as).as.body) { Q.animals.put(b, as, b.x, b.y, b.z, b.yaw, Math.max(0.01, k), { v, act: v ? 'stand' : b.nib > 0 ? 'sniff' : Math.hypot(b.x - H.x, b.z - H.z) < BEASTS[b.kind].shy + 3 ? 'alert' : b.life % 26 < 9 ? 'sit' : 'stand', scale: k, look: 0 }, opaque, Q.dt || 0, true); continue; }
      }
      const B = BEASTS[b.kind], ms = mk(b.look, MESH[b.look]), flee = b.st === 'flee', out = flee ? Q.clamp((4.2 - b.t) * 2.5, 0, 1) : 1, k = b.born * out * (b.kind === 'heron' ? 1.12 : b.kind === 'hare' ? 1.25 : 1.1);
      let y = b.y, tilt = 0;
      if (flee && !B.fly) { const ph = b.t * B.stride * 3.1416; y += Math.abs(Math.sin(ph)) * B.hop; } else if (flee) y += Math.min(b.lift, 7) + 0.2 * Math.sin(b.t * 9);
      else if (b.kind === 'hare') y += b.nib > 0 ? 0 : Math.max(0, Math.sin(b.t * 0.7)) * 0.02;
      b.obj.set(Q.scaled(M.trs(b.x, y, b.z, b.yaw + tilt), k, k, k), null); opaque.push({ mesh: ms, obj: b.obj, count: ms.count, noShadow: flee && B.fly });
      if (b.w1) {                                                       // a heron on the wing: two wings, beating
        const wm = mk('wing', MESH.wing), a = Math.sin(b.t * 9) * 0.75 + 0.15, base = M.trs(b.x, y + 0.98 * k, b.z, b.yaw);
        b.w1.set(Q.scaled(M.mul(base, rotZ(a)), k, k, k), null); b.w2.set(Q.scaled(M.mul(base, rotZ(-a)), -k, k, k), null);
        opaque.push({ mesh: wm, obj: b.w1, count: wm.count, noShadow: true }, { mesh: wm, obj: b.w2, count: wm.count, noShadow: true });
      }
    }
  }
  return { step, draw, list, debug: { spawn: (kind, x, z) => { list.push({ kind, look: kind, x, z, y: heightAt(x, z), yaw: 0, st: 'idle', t: 0, born: 1, life: 600, turnT: 99, lift: 0, obj: obj(), w1: null, w2: null }); return list[list.length - 1]; } } };
}
