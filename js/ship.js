// Ships (docs/adr/0097). A hull lies in the sea that is really there: where the waves stand under bow, stern and sides is asked of the card (js/waveworks.js). Her deck is a floor like any other, only it moves, and
// carries whoever stands on it: so he walks about on it, aims from it, and fights on it with everything he has, and so do those who sail with him and those who come over the side.
// She goes by the wind: well with it behind or beside her, badly close to it, and not at all straight into it; then there are oars. The model is made in Blender (tools/props/voyage.mjs); the sail is made here.
import { MB, M, WATER_Y } from './geo.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;
// her lines, as in tools/props/voyage.mjs: half her width, and the height of her deck, at z from stern to bow. The water stands at DRAFT
export const DRAFT = 1.05, BOX = [6.712, 10.88, 14.53], FORE = 0.375; const half = (z) => 1.78 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z + 0.6) / 7.15, 3.1)), 0.62) * (z < -4 ? 1 - 0.10 * ss(-4, -6, z) : 1), deck = (z) => (z < -2.3 ? 1.53 + 0.55 * clamp((-2.3 - z) / 1.4) : 1.53 + 0.30 * ss(2.5, 6, z));
const SOLID = [[0, 0.9, 0.42], [1.05, 3.3, 0.38], [0.62, 3.95, 0.38], [1.18, -1.2, 0.36], [-1.0, 3.4, 0.5]], HELM = [0, -4.95], POSTS = [[-0.9, -3.9], [0.8, 4.7], [-1.05, 1.6], [1.0, 0.4]];      // (what stands on deck; the tiller; where those who sail with him like to stand)
export const SHIPS = {
  kamome: { name: 'the Kamome', means: 'a gull', size: 0.66, hull: 60, pace: 1.06, turn: 0.95, says: 'Small, old, and forgiving. Two can sail her.' },
  yunagi: { name: 'the Y\u016bnagi', means: 'the evening calm', size: 1, hull: 120, pace: 1.18, turn: 0.72, says: 'A proper ship, with a mast you can see from home.' },
  net: { name: 'the Grey Net', means: 'a pirate', size: 0.94, hull: 90, pace: 0.98, turn: 0.7, dark: true },
};
export function createShips(Q) {
  const { X, H, U, sound } = Q, { R, toast } = X, S = { list: [], mine: null, on: false, fair: 0, mate: null, dest: null, told: {}, lost: null }; let sails = null, put = false, lap = 0, foam = 0, creak = 0, flap = 0, hudT = 0, hooks = [], el = null, lookT = 0;
  const bed = (x, z) => X.groundY(x, z), deep = (x, z) => WATER_Y - bed(x, z), P = new Float32Array(16), salt = (x, z) => (X.beyond ? clamp((X.beyond.parts(x, z, P)[1] - 0.12) / 0.3) : 0), open = (x, z) => salt(x, z) * ss(0.03, 0.45, deep(x, z) / 7);
  // where the wind goes, as a heading, and how hard it blows: the same wind that drives the waves (js/main.js)
  S.wind = () => { const a = 0.9 + 0.5 * Math.sin(X.S.day * 1.7), w = clamp(X.weather.now.wind, 0.25, 2.4); return { a: S.fair > 0 && S.mine ? S.mine.yaw + 0.35 : Math.atan2(Math.cos(a), Math.sin(a)), w: S.fair > 0 ? Math.max(1.5, w) : w }; };
  // how much of it a sail can use, by how far her heading lies from where it goes: 0 with it, PI against it
  const use = (d) => { d = Math.abs(d); return d < 0.8 ? 0.82 + 0.18 * (d / 0.8) : d < 1.5 ? 1 - 0.14 * (d - 0.8) / 0.7 : d < 2.25 ? 0.86 - 0.28 * (d - 1.5) / 0.75 : d < 2.6 ? 0.58 * (1 - (d - 2.25) / 0.35) : 0; }; S.use = use;

  // ---------------------------------------------------------------- a hull
  S.make = (kind, x, z, yaw, o = {}) => {
    const K = SHIPS[kind], h = { kind, K, size: K.size, x, z, yaw, v: 0, side: 0, h: 0, pitch: 0, roll: 0, want: null, oars: 0, sail: 0, set: 0, belly: 0.4, hull: K.hull, t: Math.random() * 9, sinking: 0, foe: false, mesh: null, ...o }; const k = h.size;
    h.to = (X0, Z0) => { const c = Math.cos(h.yaw), s = Math.sin(h.yaw), dx = X0 - h.x, dz = Z0 - h.z; return [(dx * c - dz * s) / k, (dx * s + dz * c) / k]; }; h.at = (lx, lz) => { const c = Math.cos(h.yaw), s = Math.sin(h.yaw); return [h.x + (lx * c + lz * s) * k, h.z + (-lx * s + lz * c) * k]; };
    h.yAt = (X0, Z0) => { const [lx, lz] = h.to(X0, Z0); return WATER_Y + h.h + (deck(lz) - DRAFT) * k + lx * k * Math.sin(h.roll) - lz * k * Math.sin(h.pitch); };
    h.deck = { ship: h, x, z, hw: 0, hd: 0, y: 0, on: (X0, Z0) => { const dx = X0 - h.x, dz = Z0 - h.z; if (dx * dx + dz * dz > 50 * k * k || h.sinking > 0.3) return false; const [lx, lz] = h.to(X0, Z0); return lz > -5.7 && lz < 6.0 && Math.abs(lx) < half(lz) + 0.02; }, yAt: h.yAt };
    h.item = { name: 'ship', x, y: 0, z, yaw, size: BOX.map((v) => v * k), tone: K.dark ? 0.36 : 1, lit: 1, pivot: DRAFT * k, pitch: 0, roll: 0 }; h.sailObj = R.object(); h.furlObj = R.object(); Q.decks.push(h.deck); S.list.push(h); lay(); return h;
  };
  S.drop = (h) => { const i = S.list.indexOf(h); if (i < 0) return; S.list.splice(i, 1); const j = Q.decks.indexOf(h.deck); if (j >= 0) Q.decks.splice(j, 1); h.sailObj.destroy(); h.furlObj.destroy(); lay(); if (S.mine === h) S.mine = null; };
  function lay() { if (!R.props) return; if (put) R.props.drop('ships', R.bin); put = false; if (S.list.length) { R.props.put('ships', S.list.map((h) => h.item)); put = true; } }
  S.under = (b) => { for (const h of S.list) if (h.deck.on(b.x, b.z)) { const y = h.yAt(b.x, b.z); if (b.y > y - 0.9 && b.y < y + 5) return h; } return null; };
  // those who stand on a deck stay on it: the rail holds them in, unless he leaps. And nobody walks through the mast
  S.rail = (b, x0, z0) => {
    const h = b.aboard; if (!h || h.sinking > 0.3) return; if (b === H && (H.hop || H.ride)) return; const [lx, lz] = h.to(b.x, b.z); let x = lx, z = clamp(lz, -5.35, 5.5); const w = Math.max(0.05, half(z) - 0.30 / h.size); x = clamp(x, -w, w); for (const [a, c, r] of SOLID) { const dx = x - a, dz = z - c, d = Math.hypot(dx, dz), m = r + 0.26 / h.size; if (d < m) { x = a + (dx || 0.01) / (d || 1) * m; z = c + dz / (d || 1) * m; } }
    if (x !== lx || z !== lz) { [b.x, b.z] = h.at(x, z); } void x0; void z0;
  };
  const bodies = function* () { yield H; for (const m of Q.band?.with?.() || []) if (m.e) yield m.e; for (const e of Q.E) if (!e.dead) yield e; };
  S.fits = (h, x, z, yaw = h.yaw) => { const s = Math.sin(yaw) * h.size, c = Math.cos(yaw) * h.size, need = DRAFT * h.size + 0.05; return deep(x, z) > need && deep(x + s * 5.6, z + c * 5.6) > need * 0.72 && deep(x - s * 4.8, z - c * 4.8) > need && deep(x + c * 1.6, z - s * 1.6) > need * 0.8 && deep(x - c * 1.6, z + s * 1.6) > need * 0.8; };

  // one moment under way. want: a heading, or null to let her run; h.set: how much sail is up; h.oars: 0..1
  function go(h, dt) {
    const W = S.wind(), K = h.K, k = h.size; h.t += dt; h.set += clamp(h.sail - h.set, -dt * 0.55, dt * 0.55);
    if (h.sinking > 0) { h.sinking += dt; h.v *= Math.max(0, 1 - dt); } const d = Q.angDiff(W.a, h.yaw), fill = use(d), rag = h.hull < h.K.hull * 0.35 ? 0.72 : 1;
    const target = h.sinking ? 0 : Math.max(fill * h.set * (5.4 + 3.1 * Math.min(1.9, W.w)) * K.pace * rag, h.oars * 3.0 * (h.size < 0.8 ? 1.25 : 1)); h.v += (target - h.v) * Math.min(1, dt * (target > h.v ? 0.42 : 0.24));
    if (h.want != null && !h.sinking) { const e = Q.angDiff(h.want, h.yaw), rate = K.turn * (0.40 + 0.10 * Math.min(6, Math.abs(h.v))), to = clamp(e * 1.6, -1, 1) * rate; h.side += (to - h.side) * Math.min(1, dt * 2.2); } else h.side *= Math.max(0, 1 - dt * 1.6);
    const x0 = h.x, z0 = h.z, yaw0 = h.yaw; let nx = h.x + Math.sin(h.yaw) * h.v * dt, nz = h.z + Math.cos(h.yaw) * h.v * dt, yaw = h.yaw + h.side * dt; const lee = (1 - 0.6 * Math.min(1, h.v / 4)) * h.set * W.w * 0.22 * dt; nx += Math.sin(W.a) * lee; nz += Math.cos(W.a) * lee;      // (she slides off a little to leeward)
    const was = S.fits(h, h.x, h.z); if (!h.moored && (!was || S.fits(h, nx, nz, yaw))) { h.x = nx; h.z = nz; h.yaw = yaw; } else if (!h.moored) { if (S.fits(h, h.x, h.z, yaw)) h.yaw = yaw; if (h.v > 1.2) { const v = h.v; if (v > 2.5 && h === S.mine) { sound.sfx('fall'); Q.shake = Math.max(Q.shake, 0.1 + v * 0.02); S.harm(h, v * 1.6, 'rock'); } h.v = -Math.min(1.3, v * 0.3); } else if (h.v > 0) h.v = -0.5; const bx = h.x + Math.sin(h.yaw) * h.v * dt, bz = h.z + Math.cos(h.yaw) * h.v * dt; if (S.fits(h, bx, bz)) { h.x = bx; h.z = bz; } }
    for (const o of S.list) if (o !== h && !o.sinking) for (const a of [-3.4, 0, 3.4]) for (const b of [-3.4, 0, 3.4]) { const p = h.at(0, a), q = o.at(0, b), dx = p[0] - q[0], dz = p[1] - q[1], r = 2.02 * (k + o.size), l = Math.hypot(dx, dz); if (l < r && l > 1e-3) { const u = (r - l) * (h.moored ? 0 : o.moored ? 1 : 0.5); h.x += dx / l * u; h.z += dz / l * u; const hit = Math.max(0, h.v - 2.2); if (hit > 0 && !(h.bumpT > 0) && (h === S.mine || o === S.mine)) { h.bumpT = 1.5; sound.sfx('fall'); Q.shake = Math.max(Q.shake, 0.2); S.harm(h, hit * 1.6, 'ram'); S.harm(o, hit * 4.5, 'ram'); o.rammed?.(hit, h); } h.v *= 0.94; } } h.bumpT = Math.max(0, (h.bumpT || 0) - dt);
    // how she lies in the water
    const on = h === S.mine && S.felt, t = on ? R.sea()?.tops : null, w = open(h.x, h.z), i = Math.min(1, dt * 3.2), idle = Math.sin(h.t * 0.9) * 0.05, sw = w * (0.10 + 0.10 * W.w), hy = t ? (t[0] * 0.5 + (t[1] + t[2]) * 0.25) * w * 0.8 : Math.sin(h.t * 1.05) * sw, hp = t ? clamp((t[2] - t[1]) / (11 * k) * w, -0.22, 0.22) : Math.sin(h.t * 0.83 + 1) * sw * 0.22, hr = t ? clamp((t[4] - t[3]) / (3.6 * k) * w * 0.35, -0.2, 0.2) : Math.sin(h.t * 1.2) * sw * 0.3;
    const sink = h.sinking ? -(Math.max(0, h.sinking - 0.6) ** 1.5) * 0.62 : 0; h.h += (hy + idle * k + sink - h.h) * (h.sinking ? Math.min(1, dt * 2) : i); h.pitch += (hp - h.v * 0.004 + (h.sinking ? Math.min(0.5, h.sinking * 0.07) : 0) - h.pitch) * i; h.roll += (hr - Math.sin(d) * h.set * W.w * 0.075 * (1 - 0.3 * fill) + h.side * 0.10 + (h.sinking ? Math.min(0.9, h.sinking * 0.14) : 0) - h.roll) * i;
    h.belly += ((fill > 0.03 ? 0.35 + 0.75 * fill * Math.min(1.5, W.w) : 0.12 * Math.sin(h.t * 9)) - h.belly) * Math.min(1, dt * 2.5); h.fill = fill; h.off = d;
    // and whoever stands on her goes with her
    for (const b of bodies()) { if (b.aboard === h) { const c0 = Math.cos(yaw0), s0 = Math.sin(yaw0), dx = b.x - x0, dz = b.z - z0, lx = (dx * c0 - dz * s0) / k, lz = (dx * s0 + dz * c0) / k; [b.x, b.z] = h.at(lx, lz); b.yaw += h.yaw - yaw0; } }
    if (h.v > 0.8 && Math.hypot(h.x - X.cam.tx, h.z - X.cam.tz) < 90 && (h.wakeT = (h.wakeT || 0) - dt) <= 0) { h.wakeT = 0.09; const s = Math.sin(h.yaw), c = Math.cos(h.yaw), q = Math.min(1.4, h.v / 6); R.disturb?.(h.x + s * 5.8 * k, h.z + c * 5.8 * k, 1.5 * k, 0.30 * q); R.disturb?.(h.x - s * 5.5 * k, h.z - c * 5.5 * k, 1.8 * k, -0.24 * q); if (h.v > 3 && X.level() > 0) for (const a of [-1, 1]) if (Math.random() < 0.6) R.emit({ x: h.x + (s * 5.3 + c * a * 0.8) * k, y: WATER_Y + 0.2 + h.h * 0.5, z: h.z + (c * 5.3 - s * a * 0.8) * k, n: 3, speed: 1.0 + h.v * 0.14, col: [0.86, 0.97, 1.04] }); }
  }
  // a ship that somebody else sails (js/company.js): she is put where they say she is, and those who stand on her go along
  S.shift = (h, x, z, yaw, set, roll) => { const x0 = h.x, z0 = h.z, c0 = Math.cos(h.yaw), s0 = Math.sin(h.yaw), k = h.size, on = [...bodies()].filter((b) => b.aboard === h).map((b) => { const dx = b.x - x0, dz = b.z - z0; return [b, (dx * c0 - dz * s0) / k, (dx * s0 + dz * c0) / k]; }), was = h.yaw; h.x = x; h.z = z; h.yaw = yaw; h.set = set; h.roll = roll; h.belly = 0.75; h.h = Math.sin(Q.t * 1.05) * 0.06; for (const [b, lx, lz] of on) { [b.x, b.z] = h.at(lx, lz); b.yaw += yaw - was; } };
  // hurt: by a rock, a ram, an arrow with fire on it
  S.harm = (h, n, why) => {
    if (h.sinking || h.guest || h.moored === 'safe') return; const was = h.hull; h.hull = Math.max(0, h.hull - n); h.hurtT = 0.5; if (h === S.mine) { hudT = 0; if (was >= h.K.hull * 0.35 && h.hull < h.K.hull * 0.35 && h.hull > 0) { toast('She is taking in water. Put in somewhere, or have somebody see to her.'); sound.sfx('warn'); } } if (h.hull > 0) return;
    h.sinking = 0.01; sound.sfx('fall'); sound.sfx('splash'); if (h === S.mine) { S.leave(); toast('She is going down. Swim!'); S.lost = { kind: h.kind, t: 9 }; } h.sunk?.(why);
  };
  // a hand at the tiller that is not his: towards a place, round whatever is in the way, and zigzag when it lies to windward
  S.pilot = (h, x, z, dt, keep = 9) => {
    const dx = x - h.x, dz = z - h.z, l = Math.hypot(dx, dz), W = S.wind(); if (l < keep) { h.sail = 0; h.oars = 0; h.want = null; return true; } let w = Math.atan2(dx, dz); const d = Q.angDiff(W.a, w);
    if (Math.abs(d) > 2.2 && l > 45) { if (!h.tack || (h.tackT = (h.tackT || 0) - dt) <= 0) { h.tack = h.tack ? -h.tack : Math.sign(d) || 1; h.tackT = 9; } w = W.a + h.tack * 2.05; } else h.tack = 0;
    if ((h.seeT = (h.seeT || 0) - dt) <= 0) { h.seeT = 0.35; h.dodge = 0; const ok = (a) => { for (const r of [9, 17, 27]) if (r < l + 6 && deep(h.x + Math.sin(a) * r, h.z + Math.cos(a) * r) < 1.7 * h.size) return false; return true; }; if (!ok(w)) for (const e of [0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2]) if (ok(w + e)) { h.dodge = e; break; } }
    w += h.dodge || 0; h.want = w; h.sail = l < 26 ? 0.35 : 1; h.oars = h.v < 2 || l < 26 ? 1 : 0; return false;
  };

  // ---------------------------------------------------------------- his own
  S.give = (kind, x, z, yaw, o) => { if (S.mine) S.drop(S.mine); S.mine = S.make(kind, x, z, yaw, o); things(); return S.mine; };
  let T = null; function things() {
    if (T) return; T = { helm: Q.add({ x: 0, z: 0, r: 0, use: { label: 'Take the helm', icon: 'boat', r: 1.7, when: () => S.mine && !S.on && H.aboard === S.mine, act: () => S.take() } }),
      up: Q.add({ x: 0, z: 0, r: 0, use: { label: 'Go aboard', icon: 'boat', r: 8, when: () => S.mine && !S.mine.sinking && !H.aboard && !H.ride && !S.on && near(S.mine) < (Q.swim.on ? 2.6 : 3.4), act: () => S.aboard() } }),
      off: Q.add({ x: 0, z: 0, r: 0, use: { label: 'Go ashore', icon: 'hand', r: 9, when: () => S.mine && H.aboard === S.mine && !S.on && !!S.ashore(), act: () => { const p = S.ashore(); if (p) step(p.x, p.z); } } }) };
  }
  const near = (h) => { const [lx, lz] = h.to(H.x, H.z), z = clamp(lz, -5.5, 5.8), w = half(z); return Math.hypot(Math.max(0, Math.abs(lx) - w), lz - z) * h.size; };
  // dry ground, or a jetty, a stride from her side
  S.ashore = () => { const h = S.mine, W = H.x + ',' + H.z; if (S.shoreK === W + h.x) return S.shore; S.shoreK = W + h.x; S.shore = null; for (let r = 1.6; r < 7 && !S.shore; r += 0.8) for (let q = 0; q < 14; q++) { const a = q / 14 * TAU, x = H.x + Math.sin(a) * r, z = H.z + Math.cos(a) * r; if (h.deck.on(x, z) || S.list.some((o) => o !== h && o.deck.on(x, z))) continue; if (Q.floorY(x, z) > WATER_Y - 0.5 && Q.heroStand(x, z, 0.3)) { S.shore = { x, z }; break; } } return S.shore; };
  function step(x, z) { H.aboard = null; H.x = x; H.z = z; H.y = Q.floorY(x, z); H.vx = H.vz = 0; H.hop = false; sound.sfx('step'); for (const m of Q.band?.with?.() || []) if (m.e) { m.e.aboard = null; } S.mate = null; S.dest = null; if (S.mine) { S.mine.sail = 0; S.mine.oars = 0; S.mine.want = null; } X.persist(); }
  S.aboard = (h = S.mine) => { Q.swim.leave(); const [lx, lz] = h.to(H.x, H.z), z = clamp(lz, -3.2, 2.8), p = h.at(Math.sign(lx || 1) * 0.7, z); H.x = p[0]; H.z = p[1]; H.y = h.yAt(...p); H.vx = H.vz = 0; H.hop = false; H.aboard = h; h.moored = h === S.mine ? null : h.moored; sound.sfx('step'); if (h === S.mine && !S.told.deck) { S.told.deck = 1; toast('The tiller is at the stern. Somebody who sails with you can take it, if you would rather have your hands free.'); } };
  S.take = () => { const h = S.mine; if (!h || h.sinking) return; S.on = true; S.mate = null; S.dest = null; H.st = 'free'; H.guard = false; H.vx = H.vz = 0; H.aboard = h; h.moored = null; h.sail = 1; sound.sfx('swing', 1); helm(true); if (!S.told.helm) { S.told.helm = 1; toast('Steer as you walk. Roll sets the sail or takes it in, Jump lets go of the tiller. Into the wind she will not sail: go across it.'); } };
  S.leave = () => { if (!S.on) return; S.on = false; helm(false); const h = S.mine; if (h) { h.want = null; h.oars = 0; if (!mates()[0]) h.sail = Math.min(h.sail, 0.35); } H.vx = H.vz = 0; };
  const helm = (on) => { document.body.classList.toggle('athelm', on); U.helm?.(on); };
  const mates = () => (Q.band?.with?.() || []).filter((m) => m.e && m.lie == null && m.e.aboard === S.mine);
  S.press = (a) => { if (!S.on) return false; if (a === 'jump' || a === 'a') S.leave(); else if (a === 'b') { const h = S.mine; h.sail = h.sail > 0.5 ? 0 : 1; sound.sfx('swing', 1); U.moveName?.(h.sail ? 'Sail up' : 'Sail in'); } return true; };
  // give the tiller to somebody, and a place to make for
  S.order = (m, dest) => { S.leave(); S.mate = m; S.dest = dest; if (S.mine) S.mine.moored = null; sound.sfx('ui'); };
  S.mates = mates;
  // at the helm: true, and he has been moved
  S.step = (dt, mag, yw) => {
    if (H.aboard && (H.st === 'dead' || Q.room)) { S.leave(); return false; } if (!S.on) return false; const h = S.mine; if (!h || h.sinking || Q.air.aloft || H.hp <= 0) { S.leave(); return false; }
    const m = U.dlg || Q.cut > 0 ? 0 : mag; if (m > 0.1) { h.want = yw; h.steer = 0.4; } else if ((h.steer = (h.steer || 0) - dt) < 0) h.want = null; h.oars = m > 0.35 && (h.fill * h.set < 0.35) ? m : 0;
    const p = h.at(...HELM); H.x = p[0]; H.z = p[1]; H.y = h.yAt(...p); H.yaw = h.yaw; H.vx = H.vz = 0; H.amp = 0; H.deep = 0; H.hop = false; H.aboard = h; if (Q.fadeOut > 0) { Q.fadeOut = Math.max(0, Q.fadeOut - dt * 1.5); U.fade(Q.fadeOut, Q.fadeCol); if (!Q.fadeOut) Q.fadeCol = undefined; } return true;
  };
  // where somebody who sails with him stands, and what they do there. true: dealt with (js/band.js)
  S.crew = (m, i, dt, walk, stand) => {
    const h = H.aboard; if (!h) return false; const e = m.e; if (h !== S.mine && e.aboard !== h) return e.aboard ? (stand(m, dt, null), true) : false; if (e.aboard !== h) { const p = h.at(...POSTS[i % 4]); e.x = p[0]; e.z = p[1]; e.y = h.yAt(...p); e.aboard = h; e.out = false; e.way = null; return true; }
    const at = S.mate === m ? HELM : POSTS[i % 4], p = h.at(...at), l = Math.hypot(p[0] - e.x, p[1] - e.z); if (l > 0.6) walk(m, p[0], p[1], 2.4, dt); else stand(m, dt, S.mate === m || i % 4 === 1 ? h.yaw : h.yaw + (i % 2 ? 1.5 : -1.5)); return true;
  };

  S.tick = (dt) => {
    if (!X.beyond) return; if (Q.room) return; S.fair = Math.max(0, S.fair - dt); const sea = R.sea?.(), h = S.mine;
    for (const b of bodies()) { const u = S.under(b); b.aboard = b === H && (Q.swim.on || H.ride || Q.air.aloft) ? null : u; }
    S.felt = false; if (h && sea && !Q.boat.on && (H.aboard === h || Math.hypot(h.x - H.x, h.z - H.z) < 70)) { const s = Math.sin(h.yaw) * h.size, c = Math.cos(h.yaw) * h.size; sea.points = [h.x, h.z, h.x + s * 5.5, h.z + c * 5.5, h.x - s * 5.5, h.z - c * 5.5, h.x + c * 1.8, h.z - s * 1.8, h.x - c * 1.8, h.z + s * 1.8, 0, 0, 0, 0, H.x, H.z]; S.felt = true; }
    if (h) {
      if (S.mate && !S.on) { const m = S.mate; if (m.lie != null || !m.e || m.e.aboard !== h) { S.mate = null; h.want = null; } else if (S.dest) { if (S.pilot(h, S.dest.x, S.dest.z, dt, S.dest.r || 10)) { const d = S.dest; S.dest = null; h.sail = 0; Q.band.say?.(m, 'There. ' + (d.name || 'We are here') + '.'); d.done?.(); } } } else if (!S.on && H.aboard !== h && !h.sinking) { h.sail = 0; h.oars = 0; h.want = null; h.v *= Math.max(0, 1 - dt * 0.8); }
      // those who know wood and nails see to her while nobody is fighting
      if (h.hull < h.K.hull && !h.sinking && H.aboard === h && (h.mendT = (h.mendT || 0) - dt) <= 0) { h.mendT = 1; const n = mates().filter((m) => S.mate !== m).length, hand = mates().some((m) => m.craft === 'smith'); if (n && !Q.E.some((e) => !e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 30)) h.hull = Math.min(h.K.hull, h.hull + 0.35 * n + (hand ? 1.2 : 0)); }
      if (H.aboard === h && h.v > 1) { if ((lap -= dt) <= 0) { lap = 1.2 + Math.random(); sound.sfx('lap'); } if (h.set > 0.5 && h.fill < 0.03 && (flap -= dt) <= 0) { flap = 0.8; sound.sfx('swing', 0); } }
      const p = h.at(...HELM); if (T) { T.helm.x = p[0]; T.helm.z = p[1]; T.up.x = h.x; T.up.z = h.z; T.off.x = H.x + 0.01; T.off.z = H.z; }
    }
    for (const q of S.list) { if (q.guest) continue; q.think?.(q, dt); if (Math.hypot(q.x - H.x, q.z - H.z) < 420) go(q, dt); }
    for (const q of S.list.slice()) if (q.sinking > 9) S.drop(q); if (S.lost && (S.lost.t -= dt) <= 0) { const k = S.lost.kind; S.lost = null; S.raised?.(k); }
    // what a hook can catch on
    for (const b of hooks) { const i = Q.hooks.indexOf(b); if (i >= 0) Q.hooks.splice(i, 1); } hooks = []; for (const q of S.list) if (!q.sinking && H.aboard !== q && Math.hypot(q.x - H.x, q.z - H.z) < 32) { const [lx] = q.to(H.x, H.z), p = q.at(Math.sign(lx) * 0.6, -1.2); hooks.push({ x: p[0], y: q.yAt(...p) + 2.6, z: p[1] }); } Q.hooks.push(...hooks);
    if ((hudT -= dt) <= 0) { hudT = 0.12; hud(); } void creak; void foam;
  };
  // the wind, the hull, the pace: a small slip at the top while he is aboard
  function hud() {
    const h = H.aboard === S.mine ? S.mine : null, on = !!h && !U.dlg && Q.mode === 'adv'; el = el || document.querySelector('#shiphud'); if (!el) return; if (el.hidden === on) el.hidden = !on; if (!on) return; const W = S.wind(), a = Q.angDiff(W.a, X.cam.yaw + Math.PI), bad = h.fill < 0.05;
    el.querySelector('i').style.transform = `rotate(${(-a * 57.3).toFixed(0)}deg)`; el.querySelector('b').textContent = h.set < 0.1 && h.v < 0.6 ? 'Sail in' : bad && h.set > 0.3 ? 'Into the wind' : `${h.v.toFixed(0)} knots`; el.classList.toggle('bad', bad && h.set > 0.3); el.querySelector('u').style.width = `${Math.round(h.hull / h.K.hull * 100)}%`; el.classList.toggle('low', h.hull < h.K.hull * 0.35); const t = `Wind ${W.w > 1.7 ? 'strong' : W.w > 0.8 ? 'fresh' : 'light'}. Hull ${Math.round(h.hull)} of ${h.K.hull}`; if (el.title !== t) { el.title = t; el.setAttribute('aria-label', t); }
  }

  // ---------------------------------------------------------------- what is seen
  function cloth(dark) {      // a square sail, one pace deep in the middle (drawn deeper or flatter as the wind fills it), its crest worked into the cloth
    const mb = new MB(); mb.ao = 0; const nx = 26, ny = 20, w = 3.05, h = 5.0, P0 = (i, j) => { const u = i / nx, v = j / ny, b = Math.sin(Math.PI * u) ** 0.8 * Math.sin(Math.PI * (0.06 + 0.80 * v)); return [(u - 0.5) * 2 * w * (1 - 0.05 * v), -v * h - 0.10 * Math.sin(Math.PI * u) * v, b]; };
    const C = dark ? [0.105, 0.11, 0.125] : [0.80, 0.755, 0.645], D = dark ? [0.34, 0.06, 0.04] : [0.085, 0.145, 0.27], seam = C.map((v) => v * 0.80), tone = (i, j) => { const u = (i + 0.5) / nx * 2 - 1, v = (j + 0.5) / ny * 2 - 1, x = u * w, y = (v + 0.05) * h / 2, r = Math.hypot(x, y); if (dark) { if (Math.abs(x * 0.8 + y + 0.3 * Math.sin(i * 1.7)) < 0.42) return D; } else if ((r > 1.18 && r < 1.44) || (r < 1.18 && Math.abs(y - 0.34 * Math.sin(x * 2.9) + (y > 0.05 ? -0.48 : 0.42)) < 0.16)) return D; return i % 4 === 0 ? seam : C; };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = P0(i, j), b = P0(i + 1, j), c = P0(i + 1, j + 1), d = P0(i, j + 1), t = tone(i, j), back = t.map((v) => v * 0.82), e = -0.012, f = (q) => [q[0], q[1], q[2] + e]; mb.quad(d, c, b, a, t); mb.quad(f(a), f(b), f(c), f(d), back); }
    return R.mesh(mb.finish());
  }
  function furl(dark) { const mb = new MB(), C = dark ? [0.13, 0.135, 0.15] : [0.74, 0.69, 0.58]; for (let i = 0; i < 9; i++) { const a = -3 + i * 0.667, r = (q) => 0.15 + 0.045 * Math.sin(q * 2.3); mb.limb([a, -0.22, 0], [a + 0.667, -0.22, 0], r(i), r(i + 1), C, 9); mb.limb([a + 0.3, -0.40, 0], [a + 0.33, -0.02, 0], 0.03, 0.03, [0.42, 0.34, 0.20], 5); } return R.mesh(mb.finish()); }
  const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }, rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  S.draw = (opaque) => {
    if (Q.room || !S.list.length) return; sails = sails || {}; for (const h of S.list) {
      const k = h.size, q = h.item, s = Math.sin(h.yaw), c = Math.cos(h.yaw); q.x = h.x + s * FORE * k; q.z = h.z + c * FORE * k; q.y = WATER_Y + h.h - DRAFT * k - FORE * k * Math.sin(h.pitch); q.yaw = h.yaw; q.pitch = h.pitch; q.roll = h.roll; q.lit = 0.3 + 1.5 * X.S.nightF; const D = h.K.dark ? 'd' : 'l'; if (Math.hypot(h.x - X.cam.tx, h.z - X.cam.tz) > 420) continue; const C = sails[D] ||= { sail: cloth(!!h.K.dark), furl: furl(!!h.K.dark) };
      const base = M.mul(M.trs(h.x, WATER_Y + h.h, h.z, h.yaw), M.mul(rx(h.pitch), rz(h.roll))), up = (sx, sy, sz) => M.mul(base, Q.scaled(M.trs(0, (9.22 - DRAFT) * k, 1.24 * k, 0), sx * k, sy * k, sz * k)); if (h.set > 0.06) { h.sailObj.set(up(1, 0.12 + 0.88 * h.set, Math.max(0.05, Math.abs(h.belly)) * 1.5 * (h.belly < 0 ? -1 : 1))); opaque.push({ mesh: C.sail, obj: h.sailObj, count: C.sail.count }); } if (h.set < 0.95) { h.furlObj.set(up(1, 1 - 0.5 * h.set, 1 - 0.5 * h.set)); opaque.push({ mesh: C.furl, obj: h.furlObj, count: C.furl.count }); }
    }
  };
  S.body = (w, t) => { const h = S.mine; if (!S.on || !h) return null; const y = (deck(HELM[1]) - DRAFT) * h.size; return M.mul(M.mul(M.trs(h.x, WATER_Y + h.h, h.z, h.yaw), M.mul(rx(h.pitch), rz(h.roll))), Q.scaled(M.trs(0, y, HELM[1] * h.size, 0), w, t, w)); };
  // how far the eye stands back
  S.back = () => (S.on ? 1.55 + 0.25 * S.mine.size : H.aboard ? 1.12 : 1);
  S.marks = () => (S.mine && Q.loaded ? [{ id: 'ship', kind: 'curio', x: S.mine.x, z: S.mine.z, c: '#8fd0ea', always: true, name: S.mine.K.name, label: 'Ship', note: `${S.mine.K.says} Hull ${Math.round(S.mine.hull)} of ${S.mine.K.hull}.` }] : []);
  S.save = () => { const h = S.mine; return h && !h.sinking ? { k: h.kind, x: +h.x.toFixed(1), z: +h.z.toFixed(1), y: +h.yaw.toFixed(2), h: Math.round(h.hull), t: S.told } : undefined; };
  S.load = (d) => { S.leave(); for (const h of S.list.slice()) S.drop(h); H.aboard = null; S.mate = S.dest = S.lost = null; S.fair = 0; S.told = d?.t && typeof d.t === 'object' ? { ...d.t } : {}; if (d && SHIPS[d.k] && !SHIPS[d.k].dark && [d.x, d.z, d.y].every(Number.isFinite)) S.give(d.k, d.x, d.z, d.y, { hull: clamp(+d.h || SHIPS[d.k].hull, 5, SHIPS[d.k].hull) }); };
  void lookT; return S;
}
