// The great places of the country (docs/adr/0062): vast old trees, a gate standing in a tarn, ice spires, rings of stones and arches
// of rock. Where each stands follows from the world's seed (js/beyond.js). One is put up as it comes into sight, with the stone
// beside it that keeps a record (js/saga.js).
import { great, lay } from './field.js';
import { MB, M, C, MATS, lantern, rng, heightAt } from './geo.js';

const MARK = 420, RAISE = 200;
const BARK = [0.29, 0.22, 0.18], BARK2 = [0.23, 0.18, 0.15], BARKED = new Map([...MATS, [BARK, 8], [BARK2, 8]]);
const ICE = [0.74, 0.88, 1.0], ICE2 = [0.90, 0.96, 1.0], SAND = [0.80, 0.66, 0.46], SAND2 = [0.66, 0.52, 0.36], ASH = [0.24, 0.22, 0.22], ASH2 = [0.16, 0.14, 0.15], PAPER = [0.95, 0.94, 0.90], ROPE = [0.78, 0.66, 0.40];

export function createLandmarks(Q) {
  const { X, H, sound } = Q, { R, beyond, toast } = X, Z = {}, live = new Map();
  const still = R.object();

  // ---------------------------------------------------------------- the shapes
  function stele(mb, p) {
    mb.push(M.trs(p.sx, heightAt(p.sx, p.sz), p.sz, p.turn * Math.PI / 4));
    mb.box(0, 0.12, 0, 1.5, 0.3, 0.95, C.stoneD); mb.box(0, 1.0, 0, 0.95, 1.5, 0.34, C.stone); mb.box(0, 1.82, 0, 1.15, 0.16, 0.5, C.stoneD);
    mb.box(0, 1.35, 0, 0.99, 0.09, 0.38, C.red); for (const x of [-0.26, 0, 0.26]) mb.box(x, 0.82, 0.18, 0.05, 0.66, 0.02, C.dark);
    mb.cyl(1.35, 0, 0.1, 0.24, 0.2, 0.16, 8, C.stone); mb.cyl(1.35, 0.16, 0.1, 0.09, 0.09, 0.68, 8, C.stone); lantern(mb, 1.35, 1.02, 0.1, 0.3); mb.cyl(1.35, 1.25, 0.1, 0.3, 0.04, 0.26, 8, C.stoneD);
    mb.pop();
  }
  function blocksOfStele(p) { const a = p.turn * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return [[0, 0, 0.55], [1.35, 0.1, 0.3]].map(([x, z, r]) => ({ x: p.sx + x * c + z * s, z: p.sz - x * s + z * c, rr: r })); }
  // a rope of rice straw round a trunk, with folded paper hanging from it
  function rope(mb, r, y) {
    const n = 18; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; mb.beam([Math.cos(a) * r, y + Math.sin(a * 3) * 0.06, Math.sin(a) * r], [Math.cos(b) * r, y + Math.sin(b * 3) * 0.06, Math.sin(b) * r], 0.17, 0.17, ROPE, 6); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832 + 0.2; mb.push(M.trs(Math.cos(a) * (r + 0.16), y - 0.32, Math.sin(a) * (r + 0.16), -a)); mb.box(0, 0, 0, 0.03, 0.34, 0.2, PAPER); mb.box(0, -0.3, 0.07, 0.03, 0.3, 0.17, PAPER); mb.pop(); }
  }
  // an ancient tree, built bough by bough and hung with leaves of an ordinary size (a young tree blown up has leaves as big as doors)
  function ancient(mb, R, { height, reach, trunk, cols, len, wid, droop, each, boughs }) {
    const at = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r], H = height * 0.5, o = { len, wid, squash: 0.62, droop };
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.2832 + R() * 0.6; mb.beam(at(a, trunk * 0.55, 1.5), at(a + (R() - 0.5) * 0.4, trunk * (2.2 + R()), -0.3), trunk * 0.42, 0.14, BARK, 6); }
    for (let k = 0; k < 4; k++) { const y0 = H * k / 4, y1 = H * (k + 1) / 4, r = 1 - 0.1 * k;
      mb.beam([0, y0, 0], [0, y1, 0], trunk * r, trunk * (r - 0.1), BARK, 9);
      for (let s = 0; s < 3; s++) mb.beam(at(s * 2.094 + k * 0.55, trunk * r * 0.72, y0), at(s * 2.094 + (k + 1) * 0.55, trunk * (r - 0.1) * 0.72, y1), trunk * 0.42 * r, trunk * 0.42 * (r - 0.1), s & 1 ? BARK2 : BARK, 6); }
    for (let i = 0; i < boughs; i++) {
      const a = i / boughs * 6.2832 + R() * 0.5, far = reach * (0.66 + R() * 0.34), top = height * (0.6 + (i % 3) * 0.09 + R() * 0.06), mid = at(a + 0.12, far * 0.5, (H + top) / 2 + 0.9), end = at(a, far, top);
      mb.beam([0, H * (0.62 + (i % 3) * 0.17), 0], mid, trunk * 0.4, trunk * 0.24, BARK, 6); mb.beam(mid, end, trunk * 0.24, 0.09, BARK2, 5);
      mb.crown(end, 2.5, each, cols, R, 0.45, o); mb.crown(at(a + 0.34, far * 0.7, mid[1] + 1.3), 2.3, each, cols, R, 0.45, o); mb.crown(at(a - 0.3, far * 0.52, top + 0.9), 2.2, each * 0.8, cols, R, 0.45, o);
    }
    mb.beam([0, H, 0], [0, height * 0.84, 0], trunk * 0.55, 0.16, BARK, 6);
    for (let i = 0; i < 4; i++) mb.crown(i ? at(i * 2.1, reach * 0.3, height * 0.82) : [0, height * 0.93, 0], 2.8, each * 1.3, cols, R, 0.45, o);
  }
  const GREEN = [[0.25, 0.41, 0.21], [0.33, 0.49, 0.24], [0.41, 0.56, 0.27], [0.21, 0.35, 0.19]], BLOSSOM = [[0.93, 0.76, 0.79], [0.96, 0.84, 0.85], [0.89, 0.68, 0.73], [0.98, 0.90, 0.90]];
  const form = (mb, S, col, tag) => { const T = mb.T, o = M.xf(T, 0, 0, 0); lay(mb, S, (x, y, z) => M.xf(T, x, y, z), (x, y, z) => { const q = M.xf(T, x, y, z); return [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; }, (q, n, d) => col([q[0] - o[0], q[1] - o[1], q[2] - o[2]], n, d), tag); };
  // rock in beds, a little warmer and a little darker by turns; moss where it lies level and it is not dry, snow in the snow country
  const stony = (p, snow) => { const ash = p.country === 8, dry = p.country === 3 || ash, base = ash ? [0.25, 0.235, 0.235] : p.country === 3 ? SAND2 : [0.50, 0.485, 0.45], o = p.seed % 97; return (q, n, d) => {
    const bed = 0.5 + 0.5 * Math.sin(q[1] * 5.2 + Math.sin(q[0] * 0.5 + o) * 1.2), f = (0.46 + 0.54 * d) * (0.86 + 0.18 * bed), m = dry ? 0 : Math.max(0, Math.min(1, (n[1] - 0.45) * 2.6)) * d; const g = snow ? [0.90, 0.94, 1.0] : [0.27, 0.34, 0.15], k = snow ? Math.min(1, m * 1.5) : m * 0.7 * (0.6 + 0.4 * Math.sin(q[0] * 2.1 + o) * Math.sin(q[2] * 1.9)); return [0, 1, 2].map((i) => base[i] * f * (1 - k) + g[i] * k * (0.6 + 0.4 * d)); }; };
  // the thing itself, about its own middle (+z toward the stone); returns the circles that cannot be walked through
  const SHAPES = {
    camphor(mb, p, R0) { ancient(mb, R0, { height: 17, reach: 9.5, trunk: 1.5, cols: GREEN, len: 0.6, wid: 0.34, droop: 0.1, each: 200, boughs: 9 }); rope(mb, 2.02, 2.4); const out = [[0, 0, 2.15]]; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.2832 + 0.35, x = Math.cos(a) * 6.4, z = Math.sin(a) * 6.4; mb.blob(x, 0.15, z, 0.55, 0.4, 0.5, C.stone, rng(i + 3), 0.3, 0.08); out.push([x, z, 0.55]); } return out; },
    cherry(mb, p, R0) { ancient(mb, R0, { height: 12.5, reach: 8.5, trunk: 0.95, cols: BLOSSOM, len: 0.3, wid: 0.2, droop: 0.45, each: 260, boughs: 9 }); rope(mb, 1.34, 2.0); const out = [[0, 0, 1.5]]; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832, x = Math.cos(a) * 7.2, z = Math.sin(a) * 7.2; mb.cyl(x, 0, z, 0.26, 0.22, 0.16, 8, C.stone); mb.cyl(x, 0.16, z, 0.1, 0.1, 0.72, 8, C.stone); lantern(mb, x, 1.06, z, 0.3); mb.cyl(x, 1.3, z, 0.32, 0.04, 0.28, 8, C.stoneD); out.push([x, z, 0.34]); } return out; },
    gate(mb, p, R0, sink) {
      for (const s of [-1, 1]) { mb.cyl(s * 4.2, -sink, 0, 0.55, 0.42, 8.2 + sink, 12, C.red); mb.cyl(s * 4.2, -sink, 0, 0.8, 0.7, sink + 0.15, 12, C.stoneD); }
      mb.box(0, 6.1, 0, 9.6, 0.46, 0.5, C.red); mb.box(0, 7.55, 0, 11.0, 0.6, 0.76, C.red); mb.box(0, 7.98, 0, 11.9, 0.3, 0.96, C.woodD); mb.box(0, 6.82, 0, 0.42, 1.0, 0.36, C.red); mb.box(0, 6.85, 0.22, 1.1, 0.75, 0.1, C.woodD);
      return [[-4.2, 0, 0.7], [4.2, 0, 0.7]];
    },
    // (the cave and the arch are worked out from distances: js/field.js)
    spires(mb, p, R0) {
      const out = [];
      // a blade of ice: six flat faces, a shoulder, and a tip that is never in the middle
      const blade = (x, z, r, h, lx, lz, tone) => { const t = R0() * 1.05, at = (k, w, y, sx = 0, sz = 0) => { const a = t + k * 1.0472, u = 1 + 0.22 * Math.sin(k * 2.4 + x); return [x + lx * y / h + Math.cos(a) * r * w * u + sx, y, z + lz * y / h + Math.sin(a) * r * w * u + sz]; }, top = 0.62 + R0() * 0.2, tip = [x + lx + (R0() - 0.5) * r * 0.8, h, z + lz + (R0() - 0.5) * r * 0.8];
        for (let k = 0; k < 6; k++) { const lo = tone.map((v) => v * 0.62), hi = tone, a = at(k, 1, -0.6), b = at(k + 1, 1, -0.6), c = at(k + 1, 0.80, h * top), d = at(k, 0.80, h * top * (0.92 + 0.12 * Math.sin(k * 1.7 + z))); mb.quadG(b, a, d, c, lo, hi); mb.tri(d, tip, c, [hi, tone.map((v) => Math.min(1, v * 1.12)), hi]); } };
      const was = mb.sw; mb.sw = -13;
      for (let i = 0; i < 13; i++) { const a = i / 13 * 6.2832 + R0() * 0.3; if (Math.abs(Math.atan2(Math.sin(a - 1.5708), Math.cos(a - 1.5708))) < 0.5) continue; const d = 3.5 + R0() * 4.8, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 2.6 + R0() * 6.5, r = 0.42 + h * 0.085, lx = Math.cos(a) * h * 0.2, lz = Math.sin(a) * h * 0.2;
        blade(x, z, r, h, lx, lz, R0() < 0.5 ? ICE : ICE2); for (let k = 0; k < 3; k++) { const b = R0() * 6.283, q = r * (0.9 + R0() * 0.5); blade(x + Math.cos(b) * q, z + Math.sin(b) * q, r * (0.35 + R0() * 0.3), h * (0.2 + R0() * 0.35), Math.cos(b) * h * 0.12, Math.sin(b) * h * 0.12, ICE2); } out.push([x, z, r + 0.2]); }
      blade(0, 0, 1.35, 11, 0.7, -0.4, ICE); for (let k = 0; k < 6; k++) { const b = k * 1.05 + 0.3, h = 2.4 + R0() * 4.2; blade(Math.cos(b) * 1.5, Math.sin(b) * 1.5, 0.35 + h * 0.06, h, Math.cos(b) * h * 0.22, Math.sin(b) * h * 0.22, k % 2 ? ICE : ICE2); } mb.sw = was; out.push([0, 0, 1.9]); return out;
    },
    cave(mb, p) {
      const S = great('cave', p.seed & 3), snow = p.country === 2; form(mb, S, stony(p, snow), -4);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; mb.stone(...M.xf(mb.T, Math.cos(a) * 0.62, 0.06, Math.sin(a) * 0.62), 0.2, 0.16, 0.2, C.stoneD, rng(i + 5), 0.2); }
      for (let i = 0; i < 4; i++) mb.beam([Math.cos(i * 1.57) * 0.5, 0.05, Math.sin(i * 1.57) * 0.5], [0, 0.34, 0], 0.07, 0.05, C.woodD, 5);
      mb.box(-2.6, 0.16, -1.6, 1.0, 0.12, 2.0, [0.62, 0.55, 0.34]); mb.box(2.7, 0.35, -1.9, 0.9, 0.7, 0.6, C.wood); mb.box(2.7, 0.74, -1.9, 1.0, 0.1, 0.7, C.woodD);
      const out = [[2.7, -1.9, 0.6], [0, 0, 0.55]]; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.2832, off = Math.abs(Math.atan2(Math.sin(a - 1.5708), Math.cos(a - 1.5708))); if (off < 0.42) continue; out.push([Math.cos(a) * 6.9, Math.sin(a) * 6.7 - 0.9, 1.35]); } for (const s of [-1, 1]) for (const z of [6.6, 8.2]) out.push([s * 3.6, z, 1.1]); return out;
    },
    ring(mb, p, R0) {
      const out = [], sandy = p.country === 3, col = sandy ? SAND : C.stone, top = sandy ? SAND2 : C.stoneD;
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.2832 + 1.5708 + 0.349, x = Math.cos(a) * 7.6, z = Math.sin(a) * 7.6, h = 2.6 + R0() * 2.2;
        mb.push(M.trs(x, 0, z, -a + (R0() - 0.5) * 0.3)); mb.frustum(0, -0.6, 0, 0.9, 1.5, 0.6, 1.05 + R0() * 0.2, h + 0.6, col, top); mb.box(0, h * 0.72, 0, 0.82, 0.08, 1.34, C.dark); mb.pop(); out.push([x, z, 0.75]); }
      mb.cyl(0, -0.2, 0, 2.0, 1.8, 0.55, 14, top); mb.cyl(0, 0.35, 0, 0.5, 0.38, 0.5, 9, col); out.push([0, 0, 2.0]); return out;
    },
    arch(mb, p) { form(mb, great('arch', p.seed & 3), stony(p), -4); return [[-7.4, 0, 2.7], [7.6, 0, 2.5]]; },
  };
  // ---------------------------------------------------------------- putting up and taking down
  function raise(p) {
    const L = { p, things: [], blocks: [], fires: [], folk: [], groups: [] }, kit = Q.hamlets.kit; Q.hamlets.live.set(p.key, L);
    const mb = new MB(); mb.ao = 0.34; mb.mats = BARKED; const a = p.turn * Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
    mb.push(M.trs(p.x, p.y, p.z, a)); const solid = SHAPES[p.kind](mb, p, rng(p.seed | 1), p.y - heightAt(p.x, p.z) + 0.6); mb.pop();
    for (const [x, z, r] of solid) kit.block(L, p.x + x * c + z * s, p.z - x * s + z * c, r);
    if (p.kind === 'cave') { kit.fire(L, p.x, p.z, p.y + 0.12, 'camp', 0.7); kit.thing(L, { x: p.x - 2.0 * c - 1.4 * s, z: p.z + 2.0 * s - 1.4 * c, r: 0, use: { label: 'Rest', icon: 'hand', r: 1.9, act: () => { Q.U.fade(1); Q.after(1.4, () => { H.hp = H.max; Q.U.fade(0); toast('You sleep dry, with the fire between you and the dark.'); sound.sfx('heal'); }); } } }); }
    stele(mb, p); for (const q of blocksOfStele(p)) kit.block(L, q.x, q.z, q.rr);
    kit.fire(L, p.sx + 1.35 * c + 0.1 * s, p.sz - 1.35 * s + 0.1 * c, heightAt(p.sx, p.sz) + 1.02, 'lamp', 0.2);
    kit.thing(L, { x: p.sx + s * 0.6, z: p.sz + c * 0.6, r: 0, use: { label: 'Read', icon: 'talk', r: 2.2, act: () => Q.saga?.read(p) } });
    live.set(p.key, { L, mesh: R.mesh(mb.finish(), 18) });
  }
  let t = 0;
  Z.step = (dt) => {
    if (!Q.hamlets) return;
    for (const [key, E] of live) if (Q.hamlets.live.get(key) !== E.L) { E.mesh.destroy(); live.delete(key); }
    if (Q.room || (t -= dt) > 0) return; t = 0.5;
    for (const p of beyond.marksNear(H.x, H.z, RAISE)) if (!live.has(p.key)) { raise(p); return; }
  };
  Z.draw = (opaque) => {
    if (Q.room) return; const cam = X.cam;
    for (const E of live.values()) { const p = E.L.p, far = Math.hypot(p.x - cam.tx, p.z - cam.tz) > 110; opaque.push({ mesh: E.mesh, obj: still, count: E.mesh.count, noShadow: far, still: true }); }
  };
  // one heard of and not yet come to, for the map
  Z.rumours = (found) => beyond.marksNear(H.x, H.z, MARK * 1.6).filter((p) => !found.has(p.key)).sort((a, b) => Math.hypot(a.x - H.x, a.z - H.z) - Math.hypot(b.x - H.x, b.z - H.z)).slice(0, 2);
  Z.live = live;
  // 0 far off .. 1 close by: how much the camera should stand back to take a landmark in
  Z.vista = (x, z) => { let v = 0; for (const { L: { p } } of live.values()) v = Math.max(v, Math.min(1, (34 - Math.hypot(x - p.x, z - p.z)) / 16)); return v; };
  return Z;
}
