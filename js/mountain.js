// The high country and its tempers (docs/adr/0066): how much snow lies where the wayfarer stands, the cold that turns rain to snow there, avalanches, rockfalls, blown snow, sandstorms
// in the dunes, the marks along the trails to the summits, and the long slide down a snowy slope. The snow itself is drawn by gfx.js; the trails are laid by js/beyond.js.
import { M, MB, heightAt, WATER_Y } from './geo.js';
import { DUNES, NR } from './regions.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), TAU = 6.28318;
const h1 = (n) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

const seeded = (n) => () => { n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// a clod of packed snow: a rounded thing of a few lobes, smooth, and white all round
function clod(mb, k) {
  const R = seeded(k * 991), L = Array.from({ length: 6 }, () => { const a = R() * 6.283, b = R() * 2 - 1, c = Math.sqrt(1 - b * b); return [Math.cos(a) * c, b, Math.sin(a) * c, 0.16 + R() * 0.24]; }), LA = 8, LO = 11;
  const at = (th, ph) => { const x = Math.sin(th) * Math.cos(ph), y = Math.cos(th), z = Math.sin(th) * Math.sin(ph); let r = 0.74; for (const l of L) r += l[3] * Math.max(0, x * l[0] + y * l[1] + z * l[2]) ** 5; return [x * r, y * r * 0.88, z * r]; };
  const put = (a, o) => { const th = a / LA * Math.PI, ph = o / LO * 6.283, e = 0.12, p = at(th, ph); let n = p; if (a > 0 && a < LA) { const u = at(th + e, ph), v = at(th - e, ph), s = at(th, ph + e), t = at(th, ph - e), A = [u[0] - v[0], u[1] - v[1], u[2] - v[2]], B = [s[0] - t[0], s[1] - t[1], s[2] - t[2]]; n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; if (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] < 0) n = n.map((q) => -q); } const l = Math.hypot(...n) || 1; mb.raw(p, n.map((q) => q / l), [0.93, 0.96, 1.0]); };
  for (let a = 0; a < LA; a++) for (let o = 0; o < LO; o++) { put(a, o); put(a, o + 1); put(a + 1, o + 1); put(a, o); put(a + 1, o + 1); put(a + 1, o); }
}

export function createMountain(Q) {
  const { X, H, U, sound } = Q, { R, toast, cam } = X, B = X.beyond, W = X.weather, T = { snow: 0, slide: null, rocks: null, storm: 0, calm: 25, caught: 0 }, P = new Float32Array(NR), puffs = R.fires.puffs;
  const made = (f) => { const mb = new MB(); mb.ao = 0.3; f(mb); return R.mesh(mb.finish()); }, rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const lump = [5, 9, 14].map((k) => made((mb) => clod(mb, k))), rock = [3, 7, 11].map((k) => made((mb) => mb.stone(0, 0, 0, 1, 0.85, 0.92, [0.46, 0.45, 0.43], rnd(k * 877), 0.3)));
  const mark = made((mb) => { const r = rnd(4431); for (let i = 0; i < 5; i++) mb.stone((r() - 0.5) * 0.2, 0.1 + i * 0.17, (r() - 0.5) * 0.2, 0.36 - i * 0.05, 0.12, 0.32 - i * 0.045, [0.50, 0.49, 0.47], r, 0.2); mb.cyl(0, 0.6, 0, 0.035, 0.03, 1.5, 6, [0.42, 0.29, 0.18]); mb.box(0.27, 1.88, 0, 0.5, 0.32, 0.03, [0.74, 0.16, 0.10]); });
  const objs = [], obj = (i) => objs[i] || (objs[i] = R.object()); let look = 0, ask = 0, was = 0, marks = [], markKey = '', t = 0;
  const grade = (x, z, e = 2.5) => [(heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e)];
  const snowAt = (x, z) => B.snowy(x, z, heightAt(x, z)), dist = (x, y, z) => { const cp = Math.cos(cam.pitch); return Math.hypot(cam.tx + Math.sin(cam.yaw) * cp * cam.dist - x, cam.ty + Math.sin(cam.pitch) * cam.dist - y, cam.tz + Math.cos(cam.yaw) * cp * cam.dist - z); };

  // ---------------------------------------------------------------- the way down: up the slope from where he stands as far as it is steep, then on past him to where it levels
  T.way = (x, z, rise = 13) => {
    const up = []; let a = x, b = z, dx = 0, dz = 0; const y0 = heightAt(x, z);
    for (let i = 0; i < 26; i++) { const g = grade(a, b), l = Math.hypot(...g); if (l < 0.22 && i > 2) break; const k = i ? 0.45 : 1; dx += (g[0] / (l || 1) - dx) * k; dz += (g[1] / (l || 1) - dz) * k; const m = Math.hypot(dx, dz) || 1; a += dx / m * 3; b += dz / m * 3; up.push([a, b]); if (heightAt(a, b) - y0 > 38) break; }
    if (up.length < 5) return null; const top = up[up.length - 1], high = heightAt(...top) - y0; if (high < rise || high / (up.length * 3) < 0.36) return null;
    const way = up.reverse(), climb = up.length; way.push([x, z]); a = x; b = z; dx = way[way.length - 1][0] - way[way.length - 3][0]; dz = way[way.length - 1][1] - way[way.length - 3][1]; { const m = Math.hypot(dx, dz) || 1; dx /= m; dz /= m; } let flat = 0;
    for (let i = 0; i < 40 && flat < 6; i++) { const g = grade(a, b), l = Math.hypot(...g); if (l < 0.13) flat++; else flat = 0; dx += (-g[0] / (l || 1) * Math.min(1, l * 3) - dx) * 0.3; dz += (-g[1] / (l || 1) * Math.min(1, l * 3) - dz) * 0.3; const m = Math.hypot(dx, dz) || 1; a += dx / m * 3; b += dz / m * 3; const y = heightAt(a, b), L = way.length; if (y < WATER_Y - 0.2 || y > heightAt(...way[L - 1]) + 0.5) break; if (way.some((p, q) => q < L - 4 && Math.hypot(p[0] - a, p[1] - b) < 7)) break; way.push([a, b]); }      // (it runs out at the foot of the slope, or in a hollow)
    if (way.length - climb < 8) return null; return { way, at: way.findIndex((p) => p[0] === x && p[1] === z) * 3 };
  };
  const along = (S, s) => { const L = S.way, u = clamp(s / 3, 0, L.length - 1.001), i = Math.floor(u), f = u - i, p = L[i], q = L[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, (q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  // how far down the run a point is, and how far to one side
  const where = (S, x, z) => { let b = 1e9, s = 0, off = 0; S.way.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < b) { b = d; const [, , dx, dz] = along(S, i * 3), rx = x - p[0], rz = z - p[1]; s = i * 3 + rx * dx + rz * dz; off = rx * dz - rz * dx; } }); return [s, off]; };

  // ---------------------------------------------------------------- the avalanche
  T.let = (x = H.x, z = H.z) => { const w = T.way(x, z); if (!w || T.slide) return false; T.slide = { ...w, t: 0, s: 0, v: 0, st: 'crack', end: (w.way.length - 1) * 3, seen: false, rest: 0 }; T.calm = 110 + Math.random() * 120; sound.sfx('crackle'); sound.sfx('avalanche', w.at / 9); Q.shake = Math.max(Q.shake, 0.2); toast('The slope above you has let go. Get out of its way, to the side.'); return true; };
  const half = (S) => 6 + Math.min(8, S.s * 0.09);
  function slideStep(dt) {
    const S = T.slide; if (!S) return; S.t += dt;
    if (S.st === 'crack') { if (S.t > 1.5) { S.st = 'run'; S.v = 4; } }
    else if (S.st === 'run') {
      const [x, z] = along(S, S.s), g = Math.hypot(...grade(x, z)); S.v = clamp(S.v + (g * 13 - 1.6) * dt, 3, 14.5); if (S.s > S.end - 14) S.v = Math.max(0, S.v - dt * 11); S.s += S.v * dt;
      const d = Math.hypot(x - H.x, z - H.z); Q.shake = Math.max(Q.shake, 0.30 * clamp(1 - d / 46));
      if (S.s >= S.end - 1 || S.v < 0.4) { S.st = 'lie'; S.rest = 0; if (S.has) { S.has = false; T.caught++; H.st = 'free'; H.slow = 3; H.inv = 1; toast('You dig yourself out. Everything is very quiet.'); } }
      const W2 = half(S), [hs, off] = where(S, H.x, H.z), free = Q.air.aloft || H.st === 'dead' || Q.room;
      if (!free && !S.has && Math.abs(off) < W2 && hs < S.s + 1.2 && hs > S.s - 13 && S.v > 3) { S.has = true; if (H.ride) Q.horse.down(true); if (H.inv <= 0) { H.hp = Math.max(1, H.hp - 2); H.calm = 0; sound.sfx('hurt'); } H.guard = false; H.st = 'hurt'; H.t = 0; H.dur = 9; H.kx = H.kz = 0; try { navigator.vibrate?.(60); } catch { /* no motor */ } }
      if (S.has) { const [cx, cz, dx, dz] = along(S, S.s - 3), k = Math.min(1, dt * 3); H.x += (cx - H.x) * k; H.z += (cz - H.z) * k; H.y = heightAt(H.x, H.z); H.yaw = Math.atan2(dx, dz) + Math.sin(S.t * 7) * 0.8; H.vx = dx * S.v; H.vz = dz * S.v; H.inv = 0.3; H.t = 0; }
      for (const e of Q.E) if (!e.dead && !e.fly && !e.swept) { const [es, eo] = where(S, e.x, e.z); if (Math.abs(eo) < W2 && es < S.s + 1 && es > S.s - 12) { e.swept = true; Q.harm(e, 14, 9, { x, z }); } }
      if (!S.miss && !S.has && hs < S.s - 14 && Math.abs(off) < W2 + 16 && Math.abs(off) >= W2) { S.miss = true; Q.path.gain(14); toast('It goes by, and takes the noise with it.'); }
    } else { S.rest += dt; if (S.rest > 40) T.slide = null; }
  }
  function slideDraw(opaque) {
    const S = T.slide; if (!S) return 0; let n = 0; const W2 = half(S), run = S.st === 'run', gone = S.st === 'lie' ? clamp((S.rest - 26) / 12) : 0; if (S.st === 'crack') return 0;
    for (let i = 0; i < 40; i++) {      // the blocks that come down with it, turning over
      const a = h1(i), b = h1(i + 50), c = h1(i + 90), back = 1 + 11 * a * a, s = Math.max(0, S.s - back - (i % 5) * 0.4), [x, z, dx, dz] = along(S, s), off = (b * 2 - 1) * W2 * (0.95 - back * 0.012), r = 0.34 + 0.85 * c * c, px = x + dz * off, pz = z - dx * off, hop = run ? Math.abs(Math.sin(S.t * (3 + c * 4) + i)) * (0.4 + a) * Math.min(1, S.v / 8) : 0, y = heightAt(px, pz) + r * 0.35 + hop - gone * r * 1.6;
      const q = run ? S.t * (3 + 4 * c) : i, m = M.trs(px, y, pz, Math.atan2(dx, dz) + i), C = Math.cos(q), D = Math.sin(q); for (let k = 0; k < 3; k++) { const u = m[4 + k], v = m[8 + k]; m[4 + k] = (u * C + v * D) * r; m[8 + k] = (v * C - u * D) * r; m[k] *= r; } const o = obj(n++); o.set(m, null); opaque.push({ mesh: lump[i % 3], obj: o, count: lump[i % 3].count });
    }
    const many = 84, fade = run ? 1 : clamp(1 - S.rest / 7); if (fade > 0) for (let i = 0; i < many; i++) {      // and the cloud over it
      const a = h1(i + 200), b = h1(i + 300), c = h1(i + 400), age = (S.t * (0.16 + 0.12 * a) + b) % 1, s = S.s + 1.5 - age * (8 + 24 * a) - (run ? 0 : -age * 3), [x, z, dx, dz] = along(S, Math.max(0, s)), off = (h1(i + 500) * 2 - 1) * W2 * (1.02 + age * 0.4), px = x + dz * off, pz = z - dx * off, r = (1.5 + 3.6 * age + 1.6 * c) * Math.min(1, 0.35 + S.s / 24), y = heightAt(px, pz) + r * 0.42 + age * (2.2 + 5 * c);
      puffs.push({ x: px, y, z: pz, r, a: 0.62 * fade * Math.min(1, age * 7) * (1 - age) ** 0.8, seed: a, d: dist(px, y, pz) });
    }
    return n;
  }

  // ---------------------------------------------------------------- stones loose on a bare slope
  T.rockfall = (x = H.x, z = H.z) => { const w = T.way(x, z, 9); if (!w || T.rocks) return false; T.rocks = { ...w, t: 0, list: Array.from({ length: 5 }, (_, i) => ({ s: -i * 5 - Math.random() * 3, v: 5, off: (Math.random() * 2 - 1) * 5, r: 0.42 + Math.random() * 0.6, k: i % 3, w: Math.random() * 9 })) }; T.calm = 90 + Math.random() * 90; sound.sfx('dull'); sound.sfx('crackle'); toast('Stones, above you!'); return true; };
  function rocksStep(dt) {
    const S = T.rocks; if (!S) return; S.t += dt; const end = (S.way.length - 1) * 3; let any = false;
    for (const q of S.list) { if (q.done) continue; any = true; const [x, z] = along(S, Math.max(0, q.s)); q.v = clamp(q.v + (Math.hypot(...grade(x, z)) * 12 - 2) * dt, 2, 13); q.s += q.v * dt; const hop = Math.abs(Math.sin(S.t * 3.4 + q.w)), low = hop < 0.12; if (low && !q.low && q.s > 0) { Q.burst(q.x ?? x, (q.y ?? heightAt(x, z)) + 0.1, q.z ?? z, 4, [0.6, 0.56, 0.5], 2); if (Math.hypot(x - H.x, z - H.z) < 26) sound.sfx('thump'); } q.low = low; q.hop = hop; if (q.s >= end) { q.done = true; continue; } if (!q.hit && q.x != null && Math.hypot(q.x - H.x, q.z - H.z) < q.r + 0.45 && hop < 0.75 && !Q.over()) { q.hit = true; Q.hurt(1, q.x, q.z, 8); } }
    if (!any || S.t > 26) T.rocks = null;
  }
  function rocksDraw(opaque, n) {
    const S = T.rocks; if (!S) return n; for (const q of S.list) { if (q.done || q.s < 0) continue; const [x, z, dx, dz] = along(S, q.s), px = q.x = x + dz * q.off, pz = q.z = z - dx * q.off, y = q.y = heightAt(px, pz) + q.r * 0.8 + (q.hop || 0) * 1.5, m = M.trs(px, y, pz, Math.atan2(dx, dz)), a = S.t * q.v / q.r * 0.8, C = Math.cos(a), D = Math.sin(a); for (let k = 0; k < 3; k++) { const u = m[4 + k], v = m[8 + k]; m[4 + k] = (u * C + v * D) * q.r; m[8 + k] = (v * C - u * D) * q.r; m[k] *= q.r; } const o = obj(n++); o.set(m, null); opaque.push({ mesh: rock[q.k], obj: o, count: rock[q.k].count }); } return n;
  }

  // ---------------------------------------------------------------- the trail marks
  function findMarks() {
    const a = Math.floor(H.x / 280), b = Math.floor(H.z / 280), L = []; for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) { const tr = B.trailAt(i, j); if (!tr) continue; const n = Math.max(4, Math.round(tr.l / 13)); for (let k = 1; k < n; k++) { const u = k / n, [x, z] = B.trailPoint(tr, u), [x2, z2] = B.trailPoint(tr, u + 0.01), l = Math.hypot(x2 - x, z2 - z) || 1, s = k % 2 ? 1.9 : -1.9, mx = x + (z2 - z) / l * s, mz = z - (x2 - x) / l * s; if (Math.hypot(mx - H.x, mz - H.z) < 95) L.push({ x: mx, z: mz, y: heightAt(mx, mz), yaw: k * 2.1, name: tr.name }); } }
    L.sort((p, q) => Math.hypot(p.x - H.x, p.z - H.z) - Math.hypot(q.x - H.x, q.z - H.z)); marks = L.slice(0, 22);
  }

  // ---------------------------------------------------------------- the slide: running down a snowy slope with Roll held, he sits back and goes
  T.glide = (yaw, fleet) => { if (!fleet || H.ride || (T.snow < 0.3 && W.now.lie < 0.4)) { H.gliss = Math.max(0, (H.gliss || 0) - 0.04); return 1; } const down = clamp((heightAt(H.x, H.z) - heightAt(H.x + Math.sin(yaw) * 1.6, H.z + Math.cos(yaw) * 1.6)) / 1.6 - 0.12, 0, 0.8); H.gliss = clamp((H.gliss || 0) + (down > 0.02 ? 0.03 : -0.03)); return 1 + H.gliss * (0.25 + down * 0.95); };

  T.step = (dt) => {
    t += dt; if ((look -= dt) <= 0) { look = 0.35; const y = heightAt(H.x, H.z), high = Q.air.aloft ? 0 : 1; was = B.weight(H.x, H.z) > 0 ? B.snowy(H.x, H.z, y) * high : 0; B.parts(H.x, H.z, P); T.sand = B.weight(H.x, H.z) > 0 ? P[DUNES] : 0; }
    T.snow += (was - T.snow) * Math.min(1, dt * 0.8); W.here = T.snow; if (T.snow > 0.4 && W.now.snow < 0.16) W.now.snow = Math.min(0.16, W.now.snow + dt * 0.12);      // there is always a little in the air up there
    if (Math.hypot(H.x - (T.mx ?? 1e9), H.z - (T.mz ?? 1e9)) > 14) { T.mx = H.x; T.mz = H.z; findMarks(); }
    slideStep(dt); rocksStep(dt); if (T.storm > 0) { T.storm -= dt; if (!Q.toldSand) { Q.toldSand = true; toast('A sandstorm. You can hardly see your hands, and nor can anything else.'); } }
    if (U.dlg || Q.room || Q.air.aloft || H.st === 'dead' || Q.story.scene?.() === 'boss') return; T.calm -= dt * (W.now.snow > 0.5 ? 2.5 : 1);
    if ((ask -= dt) > 0) return; ask = 1; const loud = Q.shake > 0.22; if (T.sand > 0.6 && T.storm <= 0 && (W.now.wind > 1.6 || Math.random() < 1 / 240)) T.storm = 40 + Math.random() * 25;
    if (T.calm > 0 && !(loud && T.calm < 70)) return; if (Q.towns?.safe(H.x, H.z)) return;
    if (T.snow > 0.6) { if (loud || Math.random() < 0.12) T.let(); } else if (B.weight(H.x, H.z) > 0.5 && B.mount(H.x, H.z) > 0.5 && Math.random() < 0.05) T.rockfall();
  };
  T.draw = (opaque) => {
    puffs.length = 0; if (Q.room) return; let n = slideDraw(opaque); n = rocksDraw(opaque, n);
    for (const m of marks) { const o = obj(n++); o.set(M.trs(m.x, m.y - 0.05, m.z, m.yaw), null); opaque.push({ mesh: mark, obj: o, count: mark.count }); }
    // snow smoking off the ground in a wind, and the sand when it gets up
    const wind = W.now.wind, blow = T.snow > 0.35 ? clamp((wind - 0.9) / 1.2) * T.snow : 0, sand = T.storm > 0 ? clamp(T.storm / 6) : 0, many = Math.round(Math.max(blow * 26, sand * 70));
    for (let i = 0; i < many; i++) { const a = h1(i + 700), b = h1(i + 800), c = h1(i + 900), life = (t * (0.10 + 0.08 * a) + b) % 1, w = sand ? 21 : 17, x = H.x + (c * 2 - 1) * w + (life - 0.5) * (sand ? 26 : 16), z = H.z + (h1(i + 1000) * 2 - 1) * w + (life - 0.5) * (sand ? 11 : 7), r = sand ? 3 + 3.4 * a : 1.0 + 1.7 * a, y = heightAt(x, z) + r * (sand ? 0.5 : 0.22) + (sand ? 2.6 * c : 0); puffs.push({ x, y, z, r, a: Math.sin(life * 3.1416) * (sand ? 0.42 * sand : 0.30 * blow), seed: a, d: dist(x, y, z), sand: sand ? 1 : 0 }); }
    if (H.gliss > 0.3 && T.snow > 0.2) for (let i = 0; i < 5; i++) { const a = (t * 1.6 + i / 5) % 1, x = H.x - H.vx * a * 0.35 + (h1(i) - 0.5), z = H.z - H.vz * a * 0.35 + (h1(i + 9) - 0.5); puffs.push({ x, y: heightAt(x, z) + 0.3 + a * 0.5, z, r: 0.35 + a * 0.8, a: 0.45 * (1 - a) * H.gliss, seed: h1(i + 30), d: dist(x, H.y, z) }); }
  };
  T.marks = () => marks; T.along = along; T.where = where; return T;
}
