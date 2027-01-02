// What the map is drawn from (docs/adr/0088): squares of ground at four sizes, each 128 points a side, and the way from one place to another. It is all worked out from the world itself,
// so the map can never say anything that is not so. Used by the worker (js/landwork.js), and by the page where there is none.
import { N, WATER_Y, heightAt, roadDist } from './geo.js';
import { SNOW, COAST, DUNES, EMBER } from './regions.js';

export const SIDE = 128, EDGE = SIDE + 2, LEVELS = [160, 640, 2560, 10240];      // metres a square covers; a point of its edge is shared with its neighbour, so that nothing shows where they meet
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const F = new Float32Array(1), I = new Int32Array(F.buffer);
const half = (v) => { F[0] = v; const x = I[0], s = (x >> 16) & 0x8000, e = ((x >> 23) & 255) - 112, m = (x >> 13) & 1023; return e <= 0 ? s : e > 30 ? s | 0x7bff : s | (e << 10) | m; };
// washes of a painted map, one for each kind of country: green, coast, snow, dunes, old forest, moor, stone forest, blossom, burnt
const WASH = [[186, 190, 138], [218, 204, 160], [226, 230, 230], [228, 198, 138], [138, 156, 112], [204, 184, 124], [176, 182, 152], [222, 188, 180], [176, 142, 120]], HIGH = [168, 150, 128], LOW = [204, 204, 156], FIELD = [222, 200, 120], WET = [150, 164, 124];

export function createMapLand({ beyond = null }) {
  const wild = beyond && beyond.weight ? beyond : null;
  // h: height, woods, distance to the nearest path, how deep the water is (below nought: how far above it), even where it is narrower than a point;  c: the wash, and how much snow lies there all year
  function* square(level, i, j) {
    const size = LEVELS[level], step = size / SIDE, x0 = i * size, z0 = j * size, h = new Uint16Array(EDGE * EDGE * 4), c = new Uint8Array(EDGE * EDGE * 4), W = new Float32Array(9), fine = level < 2;
    for (let b = 0; b < EDGE; b++) { for (let a = 0; a < EDGE; a++) {
      const x = x0 + (a - 0.5) * step, z = z0 + (b - 0.5) * step, k = (a + b * EDGE) * 4, w = wild ? wild.weight(x, z) : 0, y = heightAt(x, z); let low = y;
      if (!fine) for (const [u, v] of [[0.33, 0.1], [-0.3, 0.36], [-0.1, -0.35], [0.12, 0.42]]) low = Math.min(low, heightAt(x + u * step, z + v * step));      // (a river is narrower than the points lie apart)
      const wood = w > 0.02 ? wild.woodland(x, z) * w : 0, path = Math.min(99, w > 0.5 ? wild.path(x, z) : Math.min(roadDist(x, z), w > 0 ? wild.path(x, z) : 99));
      h[k] = half(y); h[k + 1] = half(wood); h[k + 2] = half(path); h[k + 3] = half(WATER_Y - low);
      let col = mix3(LOW, WASH[0], ss(1, 7, y)), snow = ss(46, 62, y);
      if (w > 0) { wild.parts(x, z, W); let out = [0, 0, 0]; for (let q = 0; q < 9; q++) if (W[q] > 0.004) for (let n = 0; n < 3; n++) out[n] += WASH[q][n] * W[q]; snow = Math.max(snow * (1 - w), wild.snowy(x, z, y)); const f = wild.fields(x, z), m = wild.marsh(x, z); if (f > 0.02) out = mix3(out, FIELD, f * 0.7); if (m > 0.02) out = mix3(out, WET, m * 0.6); col = mix3(col, out, w); }
      col = mix3(col, HIGH, ss(13, 42, y) * 0.75); c[k] = col[0]; c[k + 1] = col[1]; c[k + 2] = col[2]; c[k + 3] = snow * 255;
    } if ((b & 7) === 7) yield; }
    return { h, c };
  }

  // ---- the way there: the cheapest walk over a grid, where a slope costs, water costs more, and a path costs least. bridges: [{x, z, r}] the wayfarer may cross by
  function* route({ from, to, bridges = [] }) {
    const D = Math.hypot(to.x - from.x, to.z - from.z), step = clamp(D / 110, 2.5, 26), pad = Math.max(40, D * 0.42), x0 = Math.min(from.x, to.x) - pad, z0 = Math.min(from.z, to.z) - pad, w = Math.ceil((Math.abs(to.x - from.x) + pad * 2) / step) + 1, d = Math.ceil((Math.abs(to.z - from.z) + pad * 2) / step) + 1;
    const n = w * d, hs = new Float32Array(n).fill(NaN), ways = new Float32Array(n).fill(NaN), best = new Float32Array(n).fill(1e9), back = new Int32Array(n).fill(-1), shut = new Uint8Array(n), X = (q) => x0 + (q % w) * step, Z = (q) => z0 + Math.floor(q / w) * step;
    const at = (q) => (hs[q] === hs[q] ? hs[q] : (hs[q] = heightAt(X(q), Z(q)))), near = (x, z) => clamp(Math.round((x - x0) / step), 0, w - 1) + clamp(Math.round((z - z0) / step), 0, d - 1) * w;
    const path = (q) => { if (ways[q] === ways[q]) return ways[q]; const x = X(q), z = Z(q), k = wild ? wild.weight(x, z) : 0; return (ways[q] = Math.min(k < 1 ? roadDist(x, z) : 99, k > 0 ? wild.path(x, z) : 99)); };
    const dry = (q) => bridges.some((b) => Math.hypot(b.x - X(q), b.z - Z(q)) < b.r + step * 0.7);
    const heap = [], cost = [], push = (q, c) => { let i = heap.length; heap.push(q); cost.push(c); while (i) { const p = (i - 1) >> 1; if (cost[p] <= c) break; heap[i] = heap[p]; cost[i] = cost[p]; i = p; } heap[i] = q; cost[i] = c; };
    const pop = () => { const top = heap[0], q = heap.pop(), c = cost.pop(), m = heap.length; if (m) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= m) break; if (k + 1 < m && cost[k + 1] < cost[k]) k++; if (cost[k] >= c) break; heap[i] = heap[k]; cost[i] = cost[k]; i = k; } heap[i] = q; cost[i] = c; } return top; };
    const a = near(from.x, from.z), g = near(to.x, to.z), gx = X(g), gz = Z(g), DIR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]]; let turns = 0; best[a] = 0; push(a, 0);
    while (heap.length) {
      const q = pop(); if (shut[q]) continue; shut[q] = 1; if (q === g) break; if ((++turns & 1023) === 0) yield; const qx = q % w, qz = Math.floor(q / w), y = at(q);
      for (const [dx, dz, l] of DIR) {
        const u = qx + dx, v = qz + dz; if (u < 0 || v < 0 || u >= w || v >= d) continue; const p = u + v * w; if (shut[p]) continue; const y2 = at(p), run = l * step, slope = (y2 - y) / run; let c = run * (1 + 2.2 * Math.abs(slope) + 9 * Math.max(0, Math.abs(slope) - 0.55) ** 2 * 4);
        if (y2 < WATER_Y - 0.25 && !dry(p)) c *= 1 + 5 * ss(0.1, 1.2, WATER_Y - y2); else if (path(p) < Math.max(2.4, step * 0.6)) c *= 0.55;
        const t = best[q] + c; if (t < best[p]) { best[p] = t; back[p] = q; push(p, t + Math.hypot(X(p) - gx, Z(p) - gz) * 0.55); }
      }
    }
    if (back[g] < 0 && g !== a) return null; const L = []; for (let q = g; q >= 0; q = back[q]) { L.push(q); if (q === a) break; } L.reverse();
    let P = L.map((q) => [X(q), Z(q)]); P[0] = [from.x, from.z]; P[P.length - 1] = [to.x, to.z]; for (let r = 0; r < 3; r++) P = P.map((p, i) => (i && i < P.length - 1 ? [(P[i - 1][0] + p[0] * 2 + P[i + 1][0]) / 4, (P[i - 1][1] + p[1] * 2 + P[i + 1][1]) / 4] : p));      // (the corners of the grid are walked off)
    const out = new Float32Array(P.length * 3); let len = 0, up = 0, wet = 0; for (let i = 0; i < P.length; i++) { const y = heightAt(P[i][0], P[i][1]); out[i * 3] = P[i][0]; out[i * 3 + 1] = Math.max(y, WATER_Y); out[i * 3 + 2] = P[i][1]; if (i) { const s = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); len += s; up += Math.max(0, out[i * 3 + 1] - out[i * 3 - 2]); if (y < WATER_Y - 0.4 && !bridges.some((b) => Math.hypot(b.x - P[i][0], b.z - P[i][1]) < b.r + 3)) wet += s; } }
    return { points: out, len, up, wet };
  }
  return { square, route };
}
