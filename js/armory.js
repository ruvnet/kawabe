// The arms that are drawn here rather than in Blender, and the everyday things a wayfarer may snatch up and fight with (docs/adr/0021).
// Each is a list of pieces for a body's hands (js/cast.js): { kind, side, axis, shaft, build }. Modelled about the grip: +y runs up the haft and out of the fist, +x is the way the edge faces.
import { MB } from './geo.js';
const WOOD = [0.46, 0.31, 0.18], DARK = [0.24, 0.17, 0.12], STEEL = [0.74, 0.77, 0.82], IRON = [0.30, 0.31, 0.34], CORD = [0.20, 0.22, 0.34], RED = [0.62, 0.16, 0.13], CLAY = [0.60, 0.36, 0.24], STRAW = [0.80, 0.68, 0.40];
const made = (fn) => { const mb = new MB(); fn(mb); return mb.finish(); };
const haft = (mb, y0, y1, r = 0.022, c = WOOD) => mb.limb([0, y0, 0], [0, y1, 0], r, r, c, 7);
// a flat blade: a strip of points down its spine and its edge, given a little thickness
const blade = (mb, spine, edge, t, col, lit) => { for (let i = 0; i < spine.length - 1; i++) { const a = spine[i], b = spine[i + 1], c = edge[i + 1], d = edge[i]; for (const s of [1, -1]) { const p = [[a[0], a[1], t * s], [b[0], b[1], t * s], [c[0], c[1], 0], [d[0], d[1], 0]]; if (s > 0) mb.quad(p[0], p[3], p[2], p[1], lit || col); else mb.quad(p[0], p[1], p[2], p[3], col); } } };
const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

export const FORGED = {
  // a woodsman's axe: a long haft and a bearded head
  ono: { way: 'kanabo', pieces: [{ kind: 'main', side: 'R', axis: 'y', shaft: [-0.16, 0.22], build: (mb) => { haft(mb, -0.24, 0.70, 0.022); mb.box(0.005, 0.62, 0, 0.09, 0.10, 0.06, IRON); blade(mb, [[0.04, 0.68], [0.04, 0.62], [0.04, 0.55]], [[0.24, 0.78], [0.27, 0.62], [0.22, 0.44]], 0.022, IRON, STEEL); mb.box(-0.06, 0.62, 0, 0.05, 0.07, 0.045, IRON); } }] },
  // the great mallet
  otsuchi: { way: 'kanabo', pieces: [{ kind: 'main', side: 'R', axis: 'y', shaft: [-0.18, 0.26], build: (mb) => { haft(mb, -0.30, 0.86, 0.026, DARK); mb.limb([-0.24, 0.86, 0], [0.24, 0.86, 0], 0.125, 0.125, WOOD, 10); for (const x of [-0.24, -0.17, 0.17, 0.24]) mb.limb([x - 0.012, 0.86, 0], [x + 0.012, 0.86, 0], 0.134, 0.134, IRON, 10); } }] },
  // two sickles, one to each hand
  kama: { way: 'nito', pieces: [1, -1].map(s => ({ kind: s > 0 ? 'main' : 'off', side: s > 0 ? 'R' : 'L', axis: 'y', shaft: null, build: (mb) => { haft(mb, -0.10, 0.36, 0.018); mb.box(0, 0.35, 0, 0.05, 0.05, 0.05, RED); const at = (r, k) => curve(6, (u) => { const a = 1.45 - u * 1.55; return [s * (Math.cos(a) * 0.30 - 0.03 + k * u), 0.20 + Math.sin(a) * r]; }); blade(mb, at(0.17, 0), at(0.11, -0.03), 0.010, IRON, STEEL); } })) },
  // two three-pronged truncheons
  sai: { way: 'nito', pieces: [1, -1].map(s => ({ kind: s > 0 ? 'main' : 'off', side: s > 0 ? 'R' : 'L', axis: 'y', shaft: null, build: (mb) => { haft(mb, -0.10, 0.07, 0.020, CORD); mb.ball(0, -0.12, 0, 0.026, 0.026, 0.026, IRON); mb.limb([0, 0.07, 0], [0, 0.52, 0], 0.014, 0.005, STEEL, 6); for (const k of [-1, 1]) { mb.limb([0, 0.08, 0], [k * 0.085, 0.10, 0], 0.011, 0.010, STEEL, 5); mb.limb([k * 0.085, 0.10, 0], [k * 0.095, 0.21, 0], 0.010, 0.004, STEEL, 5); } } })) },
  // a long blade and a short one
  nito: { way: 'nito', pieces: [[1, 0.78], [-1, 0.50]].map(([s, L]) => ({ kind: s > 0 ? 'main' : 'off', side: s > 0 ? 'R' : 'L', axis: 'y', shaft: null, build: (mb) => { haft(mb, -0.13, 0.09, 0.019, CORD); mb.box(0, 0.10, 0, 0.085, 0.014, 0.075, IRON); const bend = (k) => curve(7, (u) => [s * (-0.05 * u * u * L * 1.6 + k * (1 - u * 0.5) * (u > 0.96 ? 0.2 : 1)), 0.11 + u * L]); blade(mb, bend(-0.006), bend(0.030), 0.006, STEEL, [0.92, 0.94, 0.98]); } })) },
};

// Things that lie about. say: what is said on taking it up.  left: how many blows it stands.  the rest are the figures of a weapon (js/weapons.js).
// thrown: what it does when it is let fly: { dmg, range, speed, burst: how wide it goes off (0: it only hits), stun, lost: it does not survive it }
const T3 = (a, b, c) => [a, b, c];
export const THINGS = {
  branch: { name: 'Branch', left: 9, way: 'kanabo', acts: T3('swing1', 'swing2', 'swing3'), dur: T3(0.28, 0.28, 0.42), reach: T3(2.3, 2.3, 2.6), arc: T3(1.4, 1.4, 1.9), add: T3(0, 0, 1), kb: T3(2, 2, 3.4), chop: 0.4, thrown: { dmg: 2, range: 11, speed: 15 }, say: 'A stout branch. It will do for a while.',
    build: (mb) => { mb.limb([0, -0.20, 0], [0.02, 0.42, 0], 0.034, 0.030, [0.36, 0.26, 0.17], 7); mb.limb([0.02, 0.42, 0], [-0.03, 0.92, 0.02], 0.030, 0.018, [0.40, 0.29, 0.19], 7); mb.limb([0, 0.50, 0], [0.13, 0.68, 0.03], 0.016, 0.008, [0.40, 0.29, 0.19], 5); } },
  stone: { name: 'Stone', left: 7, way: null, acts: T3('cross', 'jab', 'upper'), dur: T3(0.26, 0.24, 0.38), reach: T3(1.6, 1.6, 1.7), arc: T3(1.0, 1.0, 1.2), add: T3(1, 1, 2), kb: T3(2.2, 2.2, 3.4), crush: true, thrust: true, thrown: { dmg: 4, range: 13, speed: 17, stun: 0.8 }, say: 'A stone that sits well in the hand. Throw it, or do not let go.',
    build: (mb) => { mb.blob(0, 0.03, 0.01, 0.12, 0.10, 0.11, [0.50, 0.49, 0.47], () => 0.42, 0.2); } },
  jar: { name: 'Clay jar', left: 1, way: 'kanabo', acts: T3('swing3', 'swing3', 'swing3'), dur: T3(0.46, 0.46, 0.46), reach: T3(2.0, 2.0, 2.0), arc: T3(1.3, 1.3, 1.3), add: T3(3, 3, 3), kb: T3(3, 3, 3), thrown: { dmg: 3, range: 11, speed: 13, burst: 2.0, stun: 1.6, lost: true }, say: 'An empty jar. It would make a fine noise over somebody\u2019s head.',
    build: (mb) => { mb.cyl(0, -0.02, 0, 0.09, 0.16, 0.14, 12, CLAY); mb.cyl(0, 0.12, 0, 0.16, 0.13, 0.12, 12, CLAY); mb.cyl(0, 0.24, 0, 0.085, 0.10, 0.05, 12, [0.44, 0.26, 0.18]); } },
  lid: { name: 'Pot lid', left: 16, way: null, acts: T3('cross', 'jab', 'cross'), dur: T3(0.24, 0.22, 0.34), reach: T3(1.6, 1.6, 1.8), arc: T3(1.3, 1.3, 1.6), add: T3(0, 0, 1), kb: T3(2.6, 2.6, 4), parry: 0.8, thrust: true, thrown: { dmg: 2, range: 14, speed: 18 }, say: 'An iron pot lid. Somebody\u2019s supper is getting cold, but it turns a blow.',
    build: (mb) => { mb.limb([-0.02, 0.02, 0], [0.012, 0.02, 0], 0.26, 0.26, IRON, 16); mb.limb([0.012, 0.02, 0], [0.05, 0.02, 0], 0.25, 0.10, [0.36, 0.37, 0.40], 16); mb.limb([0.05, 0.02, 0], [0.10, 0.02, 0], 0.03, 0.036, WOOD, 7); } },
  pole: { name: 'Boat pole', left: 12, way: 'staff', acts: T3('swing1', 'swing2', 'swing3'), dur: T3(0.34, 0.34, 0.5), reach: T3(3.3, 3.3, 3.6), arc: T3(1.5, 1.5, 2.3), add: T3(0, 0, 1), kb: T3(3, 3, 4.6), thrown: { dmg: 3, range: 15, speed: 19 }, say: 'A boatman\u2019s pole: long, whippy, and quite rude.',
    build: (mb) => { mb.limb([0, -0.95, 0], [0, 1.45, 0], 0.024, 0.020, [0.62, 0.56, 0.32], 7); for (const y of [-0.5, 0, 0.5, 1.0]) mb.limb([0, y, 0], [0, y + 0.016, 0], 0.029, 0.029, [0.46, 0.42, 0.24], 7); } },
  hoe: { name: 'Hoe', left: 14, way: 'kanabo', acts: T3('swing3', 'swing1', 'swing3'), dur: T3(0.36, 0.34, 0.5), reach: T3(2.5, 2.5, 2.7), arc: T3(1.2, 1.4, 1.8), add: T3(1, 1, 2), kb: T3(2, 2, 3), chop: 0.8, thrown: { dmg: 3, range: 10, speed: 14 }, say: 'A hoe. The field can spare it for an afternoon.',
    build: (mb) => { haft(mb, -0.30, 0.86, 0.020); mb.box(0.12, 0.85, 0, 0.26, 0.022, 0.12, IRON); mb.box(0.01, 0.84, 0, 0.06, 0.06, 0.05, IRON); } },
  torch: { name: 'Torch', left: 12, way: null, acts: T3('swing1', 'swing2', 'swing1'), dur: T3(0.24, 0.24, 0.36), reach: T3(2.0, 2.0, 2.2), arc: T3(1.3, 1.3, 1.7), add: T3(0, 0, 1), kb: T3(1.4, 1.4, 2.4), burn: 3, glow: true, thrown: { dmg: 2, range: 11, speed: 14, burst: 1.8, burn: 3, lost: true }, say: 'A pitch torch. What it touches burns, and so might you.',
    build: (mb) => { haft(mb, -0.14, 0.44, 0.022); mb.cyl(0, 0.42, 0, 0.045, 0.06, 0.14, 9, DARK); mb.fire(0, 0.53, 0, 0.30, 'torch'); } },
  melon: { name: 'Melon', left: 1, way: null, acts: T3('cross', 'cross', 'cross'), dur: T3(0.4, 0.4, 0.4), reach: T3(1.7, 1.7, 1.7), arc: T3(1.2, 1.2, 1.2), add: T3(1, 1, 1), kb: T3(4, 4, 4), thrust: true, thrown: { dmg: 1, range: 12, speed: 14, burst: 1.4, stun: 2.4, lost: true }, say: 'A ripe melon. Eat it (use an item), or make somebody very surprised.',
    build: (mb) => { mb.ball(0, 0.10, 0.02, 0.17, 0.16, 0.17, [0.20, 0.42, 0.18]); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; mb.limb([Math.cos(a) * 0.05, 0.255, Math.sin(a) * 0.05 + 0.02], [Math.cos(a) * 0.168, 0.12, Math.sin(a) * 0.168 + 0.02], 0.010, 0.012, [0.10, 0.24, 0.10], 4); } } },
};
const shapes = new Map();
// pieces ready for the cast: what is forged, or a thing that was lying about
export const piecesOf = (id) => { let p = shapes.get(id); if (!p) shapes.set(id, p = FORGED[id] ? FORGED[id].pieces.map(q => ({ kind: q.kind, side: q.side, axis: q.axis, shaft: q.shaft, mesh: made(q.build) })) : [{ kind: 'main', side: 'R', axis: 'y', shaft: { branch: [-0.14, 0.2], pole: [-0.5, 0.7], hoe: [-0.2, 0.3] }[id] || null, mesh: made(THINGS[id].build) }]); return p; };
export const wayOf = (id) => (FORGED[id] || THINGS[id]).way;
// what the feet do, whatever the hands hold: straight and high, all the way round, and low across the shins
export const KICKS = { name: 'kick', acts: T3('kick1', 'kick2', 'kick3'), dur: T3(0.40, 0.52, 0.50), reach: T3(1.9, 2.1, 2.0), arc: T3(0.75, 2.2, 2.6), add: T3(0, 1, 0), kb: T3(5.2, 4.2, 1.6), trip: T3(0, 0, 1.5), hitAt: 0.34, lunge: 4.2, crush: true, thrust: true, base: 'kick', chop: 0.5 };
