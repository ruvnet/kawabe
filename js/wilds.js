// What may be taken from the valley with bare hands or an axe (docs/adr/0021): everyday things that lie about and can be snatched up, swung and thrown, and the trees, which can be felled.
import { N, FLORA, heightAt, riverDist, rng, MB, LAND } from './geo.js';
import { THINGS, piecesOf } from './armory.js';

const SMALL = { shrub: 1, fern: 1, daisy: 1, lupine: 1, spiderlily: 1, alpine: 1, wheat: 1, cattail: 1, lotus: 1, puddle: 1 }, TALL = { oak: 7, zelkova: 8, aspen: 8, snag: 3.5, spruce: 8, dwarfpine: 1.6, cherry: 5.2, maple: 5, willow: 6, ginkgo: 8, birch: 7, pine: 6, cedar: 11, bamboo: 6.6 }, TOUGH = { bamboo: 4, cedar: 10, ginkgo: 8, birch: 6 }, REGROW = 6;
const LEAF = { cherry: [1.0, 0.72, 0.80], maple: [0.85, 0.36, 0.16], ginkgo: [0.92, 0.78, 0.26], pine: [0.20, 0.36, 0.18], cedar: [0.20, 0.34, 0.18] };
export function createWilds(Q) {
  const { X, H, U, sound } = Q, { R, S, toast } = X, W = { loose: [], cut: new Map() };
  // ---------------------------------------------------------------- things lying about: the same places every time, less what has been taken lately
  const shape = {}, meshOf = (k) => shape[k] || (shape[k] = R.mesh(piecesOf(k)[0].mesh)); W.meshOf = meshOf;
  const LIE = { branch: [0.05, 1.45, 0], stone: [0.04, 0, 0], jar: [0.04, 0, 0], lid: [0.06, 0, 1.5], pole: [0.05, 1.5, 0], hoe: [0.05, 1.42, 0], torch: [0.05, 1.3, 0], melon: [0.02, 0, 0] };      // how it lies: off the ground, tipped over, rolled
  W.lay = (kind, x, z, o = {}) => { const t = { kind, x, z, y: Q.floorY(x, z), yaw: Math.random() * 6.28, left: THINGS[kind].left, obj: R.object(), t: 0, ...o }; const [up, tip, rollZ] = LIE[kind]; let m = X.M.mul(X.M.trs(x, t.y + up, z, t.yaw), Q.pitchAbout(0, tip)); if (rollZ) m = X.M.mul(m, rollAbout(rollZ)); t.obj.set(m, null); W.loose.push(t); return t; };
  const rollAbout = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  let salt = 0;
  function strew(n) {
    const r = rng((LAND ? LAND.seed || 7 : 4099) + salt++ * 977), homes = S.buildings.filter(b => b.kind !== 'bridge');
    for (let k = 0, made = 0; k < n * 12 && made < n; k++) { const by = homes.length && r() < 0.45 ? homes[Math.floor(r() * homes.length)] : null, a = r() * 6.283, d = by ? 4 + r() * 4 : 0, x = by ? by.x + Math.cos(a) * d : 6 + r() * (N - 12), z = by ? by.z + Math.sin(a) * d : 6 + r() * (N - 12), i = Math.floor(x), j = Math.floor(z);
      if (!X.free(i, j) || Math.hypot(x - H.x, z - H.z) < 3 || W.loose.some(t => Math.hypot(t.x - x, t.z - z) < 4)) continue; const wet = riverDist(x, z), u = r(), kind = by ? (u < 0.34 ? 'jar' : u < 0.54 ? 'lid' : u < 0.74 ? 'hoe' : u < 0.88 ? 'torch' : 'melon') : wet < 11 ? (u < 0.5 ? 'pole' : 'stone') : u < 0.6 ? 'branch' : 'stone'; W.lay(kind, x, z, { made: true }); made++; }
  }
  W.near = () => { let b = null, bd = 1.5; for (const t of W.loose) { const d = Math.hypot(t.x - H.x, t.z - H.z); if (d < bd) { bd = d; b = t; } } return b; };
  W.take = (t) => { const at = W.loose.indexOf(t); if (at < 0) return; W.drop(true); W.loose.splice(at, 1); t.obj.destroy(); H.hand = { kind: t.kind, left: t.left }; Q.pose(0.28); sound.sfx('door'); toast(THINGS[t.kind].say + (W.told ? '' : ' Strike swings it; the Throw button lets it fly.')); W.told = true; };
  W.drop = (quiet) => { if (!H.hand) return false; const h = H.hand; H.hand = null; W.lay(h.kind, H.x + Math.sin(H.yaw) * 0.7, H.z + Math.cos(H.yaw) * 0.7, { left: h.left }); if (!quiet) sound.sfx('step'); return true; };
  // a blow has been struck with it: nothing found by the road lasts for ever
  W.wear = () => { const h = H.hand; if (!h || --h.left > 0) return; H.hand = null; crash(h.kind, H.x + Math.sin(H.yaw) * 1.1, H.y + 1, H.z + Math.cos(H.yaw) * 1.1); toast(`The ${THINGS[h.kind].name.toLowerCase()} is done for.`); };
  const DUST = { jar: [0.66, 0.42, 0.30], melon: [1.1, 0.28, 0.24], torch: [2.0, 1.0, 0.3], lid: [0.6, 0.6, 0.64] };
  function crash(kind, x, y, z) { sound.sfx(kind === 'jar' ? 'shatter' : kind === 'torch' ? 'burn' : 'crack'); Q.burst(x, y, z, 14, DUST[kind] || [0.52, 0.38, 0.24], 4); }
  // let fly: at whatever stands nearest to the way he faces
  W.throw = () => {
    const h = H.hand; if (!h || H.st !== 'free') return false; const K = THINGS[h.kind], T = K.thrown; let best = null, bd = 1e9; if (!Q.room) for (const e of Q.E) { if (e.dead) continue; const dx = e.x - H.x, dz = e.z - H.z, d = Math.hypot(dx, dz), off = Math.abs(Q.angDiff(Math.atan2(dx, dz), H.yaw)); if (d < T.range + 1 && d + off * 4 < bd) { bd = d + off * 4; best = e; } }
    if (best) H.yaw = Math.atan2(best.x - H.x, best.z - H.z); const sx = Math.sin(H.yaw), sz = Math.cos(H.yaw), far = best ? Math.min(T.range, Math.hypot(best.x - H.x, best.z - H.z) + 1.5) : T.range * 0.8; H.hand = null; H.st = 'attack'; H.t = 0; H.combo = 0; H.dur = 0.34; H.hitDone = true; H.queued = false; H.lunge = 0; H.w = { acts: ['swing3'], dur: [0.34], reach: [0], arc: [0], add: [0], kb: [0] }; sound.sfx('swing', 2);
    Q.fxAdd('arrow', { ms: meshOf(h.kind), spin: true, x: H.x + sx * 0.5, y: H.y + 1.4, z: H.z + sz * 0.5, yaw: H.yaw, vx: sx * T.speed, vz: sz * T.speed, life: far / T.speed, dmg: T.dmg + (H.dmg - 1), kb: 3, w: { burn: T.burn || 0, add: [0] }, stun: T.stun || 0, onEnd: (f, hit) => {
      const y = Q.floorY(f.x, f.z); if (T.burn && !hit) Q.blaze.at(f.x, f.z, 1.9); if (T.burst) { crash(h.kind, f.x, y + 0.4, f.z); Q.fxAdd('ring', { x: f.x, y: y + 0.12, z: f.z, life: 0.4, r0: 0.3, r1: T.burst, col: DUST[h.kind] || [1, 1, 1] }); for (const e of Q.E.slice()) if (!e.dead && Math.hypot(e.x - f.x, e.z - f.z) < T.burst + (e.rad || 0.4)) { if (T.stun) e.stun = Math.max(e.stun || 0, T.stun); if (T.burn) e.burn = Math.max(e.burn || 0, T.burn); if (e !== f.met) Q.harm(e, Math.max(1, T.dmg - 1), 3, f); } }
      else if (hit) sound.sfx('hit'); if (!T.lost && h.left > 2) W.lay(h.kind, f.x - sx * 0.4, f.z - sz * 0.4, { left: h.left - 2 }); else if (!T.lost) crash(h.kind, f.x, y + 0.6, f.z); } });
    return true;
  };

  // ---------------------------------------------------------------- trees
  const trees = X.flora.fixed.map((it, i) => ({ i, it, kind: FLORA[i] && FLORA[i].kind, x: it.x, z: it.z, s: it.s, hp: 0 })).filter(t => t.kind && !SMALL[t.kind] && t.x > -8 && t.z > -8 && t.x < N + 8 && t.z < N + 8), grid = new Map(); for (const t of trees) { const k = (t.x >> 3) * 1000 + (t.z >> 3); (grid.get(k) || grid.set(k, []).get(k)).push(t); t.hp = Math.ceil((TOUGH[t.kind] || 7) * Math.min(1.5, t.s)); t.full = t.hp; }
  const about = (x, z) => { const o = [], a = Math.floor(x) >> 3, b = Math.floor(z) >> 3; for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const t of grid.get(i * 1000 + j) || []) if (!t.it.gone && !t.fall) o.push(t); return o; };
  W.treeNear = (r = 2.0) => { if (Q.room) return null; let b = null, bd = r; for (const t of about(H.x, H.z)) { const d = Math.hypot(t.x - H.x, t.z - H.z); if (d < bd) { bd = d; b = t; } } return b; };
  const moving = new Set(), stumps = [], stump = (() => { const mb = new MB(); mb.cyl(0, -0.1, 0, 0.30, 0.25, 0.42, 11, [0.34, 0.25, 0.17]); mb.cyl(0, 0.32, 0, 0.245, 0.24, 0.012, 11, [0.80, 0.64, 0.42]); mb.cyl(0, 0.333, 0, 0.13, 0.13, 0.004, 9, [0.64, 0.46, 0.28]); return R.mesh(mb.finish()); })();
  const leanOf = (th, dir) => Math.max(1, Math.min(99, Math.round(th * 60))) + 100 * Math.round(((dir % 6.2832) + 6.2832) % 6.2832 * 10);
  // a blow against wood. how: how well this arm bites. Returns true if there was a tree to take it
  W.chop = (inArc, how) => {
    let t = null, bd = 9; for (const q of about(H.x, H.z)) if (inArc(q.x, q.z, 0.35)) { const d = Math.hypot(q.x - H.x, q.z - H.z); if (d < bd) { bd = d; t = q; } } if (!t) return false;
    t.hp -= how; t.shake = 0.35; t.way = Math.atan2(t.z - H.z, t.x - H.x); moving.add(t); const y = heightAt(t.x, t.z), dx = (H.x - t.x) / bd * 0.3, dz = (H.z - t.z) / bd * 0.3; sound.sfx('chop', how); Q.burst(t.x + dx, y + 1.0, t.z + dz, how > 1 ? 9 : 4, [0.86, 0.68, 0.44], 3); Q.burst(t.x, y + TALL[t.kind] * t.s * 0.6, t.z, 5, LEAF[t.kind] || [0.36, 0.52, 0.22], 2.4);
    if (t.hp <= 0) fell(t, t.way); else if (how < 1 && !W.toldAxe && (W.poor = (W.poor || 0) + 1) > 5) { W.toldAxe = true; toast('It will come down, but an axe would do it in a few strokes. The shop has one.'); } return true;
  };
  function fell(t, dir) { t.fall = { t: 0, dir, th: 0.02, v: 0.1 }; t.shake = 0; moving.add(t); sound.sfx('creak'); }
  function thud(t) {                                                       // it comes to rest
    const h = TALL[t.kind] * t.s, c = Math.cos(t.fall.dir), s = Math.sin(t.fall.dir); sound.sfx('slam'); Q.shake = Math.max(Q.shake, 0.22);
    for (let k = 1; k < 6; k++) { const x = t.x + c * h * k / 6, z = t.z + s * h * k / 6; Q.burst(x, Q.floorY(x, z) + 0.3, z, 6, k > 2 ? LEAF[t.kind] || [0.36, 0.52, 0.22] : [0.76, 0.70, 0.56], 3.4); }
    for (const e of Q.E.slice()) { if (e.dead) continue; const rx = e.x - t.x, rz = e.z - t.z, al = rx * c + rz * s, off = Math.abs(rx * s - rz * c); if (al > 0.3 && al < h && off < 1.3) Q.harm(e, 7, 4, t); }      // whoever stands where a tree comes down
  }
  function down(t) {                                                       // and a moment later is cut up and carried off
    if (t.crew) { t.it.lean = 0; moving.delete(t); return t.crew(); }      // (felled by the village's own hands: js/ground.js)
    const h = TALL[t.kind] * t.s, c = Math.cos(t.fall.dir), s = Math.sin(t.fall.dir), n = t.kind === 'bamboo' ? 1 : Math.max(1, Math.round(h / 3));
    cut(t, S.day); const got = Q.pack.add('timber', n, true); S.res.wood = Math.min(999, S.res.wood + 3 * n); X.renderRes(); toast(`${t.kind[0].toUpperCase() + t.kind.slice(1)} down: ${got ? `${got} timber into your pack, and ` : ''}${3 * n} wood for the village.`); if (Math.random() < 0.7) W.lay('branch', t.x + c * 1.6 + s * 0.8, t.z + s * 1.6 - c * 0.8); W.felled = (W.felled || 0) + 1; X.persist();
  }
  function cut(t, day) { t.it.gone = true; t.it.lean = 0; t.fall = null; moving.delete(t); W.cut.set(t.i, day); const o = R.object(), k = Math.min(1.5, t.s) * (t.kind === 'bamboo' ? 0.4 : 1); o.set(Q.scaled(X.M.trs(t.x, heightAt(t.x, t.z), t.z, t.i), k, k, k), null); stumps.push({ t, o }); X.treeGone(t.x, t.z, true); }
  function regrow(t) { t.it.gone = false; t.hp = t.full; W.cut.delete(t.i); const k = stumps.findIndex(q => q.t === t); if (k >= 0) { stumps[k].o.destroy(); stumps.splice(k, 1); } X.treeGone(t.x, t.z, false); }
  let slow = 0, dayWas = -1;
  W.step = (dt) => {
    if (moving.size) X.flora.stamp++; for (const t of moving) {
      if (t.fall) { const F = t.fall; if (F.done) { if ((F.done += dt) > 1.4) down(t); continue; } F.v += dt * (0.35 + F.th * 3.1); F.th = Math.min(1.5, F.th + F.v * dt); t.it.lean = leanOf(F.th, F.dir); if (F.th >= 1.5) { F.done = 0.01; thud(t); } }
      else if (t.shake > 0) { t.shake -= dt; t.it.lean = t.shake > 0 ? leanOf(0.020 + 0.022 * Math.abs(Math.sin(t.shake * 40)), t.way) : 0; if (t.shake <= 0) moving.delete(t); }
    }
    if ((slow -= dt) > 0) return; slow = 2; if (!W.strewn) { W.strewn = true; strew(26); }
    if (S.day !== dayWas) { dayWas = S.day; for (const [i, d] of [...W.cut]) if (S.day - d >= REGROW || S.day < d) { const t = trees.find(q => q.i === i); if (t && !t.it.gone) { W.cut.delete(i); continue; } if (t && Math.hypot(t.x - H.x, t.z - H.z) > 9 && !X.built(t.x, t.z)) regrow(t); } const n = W.loose.filter(t => t.made).length; if (n < 20) strew(24 - n); if (W.loose.length > 44) for (const t of W.loose.splice(0, W.loose.length - 44)) t.obj.destroy(); }
  };
  W.draw = (opaque) => { const c = X.cam, far = (x, z) => (x - c.tx) ** 2 + (z - c.tz) ** 2 > 2600; for (const t of W.loose) if (!far(t.x, t.z)) opaque.push({ mesh: meshOf(t.kind), obj: t.obj, count: meshOf(t.kind).count }); for (const q of stumps) if (!far(q.t.x, q.t.z)) opaque.push({ mesh: stump, obj: q.o, count: stump.count }); };
  // ground that is wanted for something else: the trees on it are taken out, roots and all
  W.treesBy = (x, z, r) => trees.filter((t) => !t.it.gone && Math.hypot(t.x - x, t.z - z) < r).map((t) => ({ kind: t.kind, x: t.x, z: t.z }));
  W.clear = (test) => { let n = 0; for (const t of trees) if (!t.it.gone && test(t)) { t.it.gone = true; t.hp = 0; t.taken = true; X.treeGone(t.x, t.z, true); n++; } for (const it of X.flora.fixed) if (!it.gone && test(it)) it.gone = true; return n; };
  W.save = () => (W.cut.size ? [...W.cut].slice(-120) : undefined);
  W.load = (d) => { if (Array.isArray(d)) for (const [i, day] of d.slice(0, 120)) { const t = trees.find(q => q.i === (i | 0)); if (t && !t.it.gone) cut(t, day | 0); } };
  W.burnt = (t) => { t.it.lean = 0; cut(t, S.day); }; W.trees = trees; W.fell = (t, dir = 0) => fell(t, dir); return W;
}
