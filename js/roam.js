// The streaming of the country beyond the valley (js/beyond.js). Nothing of it is kept: it is made as the wayfarer comes to it and thrown away behind them.
//   squares   of sixty paces: ground at two paces a corner near, six far; its water; its rocks; its trees (whole ones near, plain shapes far off)
//   window    the maps the close ground is drawn from (heights, kinds, colours, grass) cover 180 paces and move with the wayfarer (docs/adr/0059)
// All of it is made a few milliseconds at a time, the nearest first.
import { N, GROUND } from './geo.js';
import { EDGE_LO, EDGE_HI } from './beyond.js';
import { createMapLand } from './mapland.js';
import { createLand, CH, W, SPAN, HOME, inGrid } from './landmake.js';
const NC = Math.round((EDGE_HI - EDGE_LO) / CH);      // squares are numbered from the corner of the valley's own square, and the first NC each way lie inside it

export function createRoam({ R, beyond, flora, low, homeBlocked, homeGrass, setChunks, obj, land: LANDNOW = null }) {
  const chunks = new Map(), queue = [];
  const T = { beyond, flora, window: HOME.slice(), job: null, away: false, at: [60, 60], sinceScan: 1e9, built: 0, ms: 0, onBlock: null, onFree: null, far: null, where: 'page' }, land = createLand({ beyond, low }), mapped = createMapLand({ beyond });

  // ---------------------------------------------------------------- who does the work: a worker if the browser lets there be one, and else this page, a few thousandths of a second in every frame
  let worker = null, ready = false, seq = 0; const asked = new Map(), mine = [];
  const ask = (kind, o, done) => { const q = { id: ++seq, kind, o, done }; if (worker) { asked.set(q.id, q); worker.postMessage({ id: q.id, kind, o: kind === 'window' ? { ...o, mask: maskFor(o) } : o, holds: beyond.holds }); } else mine.push(q); return q; };
  T.ask = (kind, o, done) => ask(kind, o, done);      // (the map asks for its own squares here: js/mapdraw.js)
  const side = (q) => q.kind === 'map' || q.kind === 'route', over = () => { let n = 0; for (const q of asked.values()) if (!side(q)) n++; for (const q of mine) if (!side(q)) n++; return n; }, give = () => { if (!worker) return; try { worker.terminate(); } catch { /* gone */ } worker = null; T.where = 'page'; for (const q of asked.values()) mine.push(q); asked.clear(); };
  // which squares of the valley are taken, for whoever cannot ask the game itself
  const maskFor = ({ ox, oz }) => { if (ox > N || oz > N || ox + SPAN < 0 || oz + SPAN < 0) return null; const m = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (homeBlocked(i + 0.5, j + 0.5)) m[j * N + i] = 1; return m; };
  try {
    if (typeof Worker === 'function' && !window.__noWorker) { worker = new Worker(new URL('./landwork.js', import.meta.url), { type: 'module' }); T.where = 'worker'; const store = {}; try { for (const k of ['kawabe-land', 'kawabe-lands']) store[k] = localStorage.getItem(k); } catch { /* no storage */ }
      worker.onerror = (e) => { e.preventDefault?.(); give(); }; setTimeout(() => { if (!ready) give(); }, 20000); worker.onmessage = ({ data: d }) => { if (d.ready) { ready = true; return; } const q = asked.get(d.id); if (!q) return; asked.delete(d.id); if (d.error) { console.warn('land', d.error); mine.push(q); return; } q.done(d.out); };
      worker.postMessage({ start: { seed: beyond.seed, low: !!low, store } }); }
  } catch { worker = null; }
  const jobOf = (q) => q.kind === 'square' ? land.square(q.o) : q.kind === 'window' ? land.window(q.o.ox, q.o.oz, homeBlocked) : q.kind === 'map' ? mapped.square(q.o.level, q.o.i, q.o.j) : q.kind === 'route' ? mapped.route(q.o) : land.wide(q.o.x, q.o.z);
  function work(ms, hurry) { const t0 = performance.now(); while (mine.length) { const q = mine[0]; q.run ||= jobOf(q); const s = q.run.next(); if (s.done) { mine.shift(); q.done(s.value); } if (!hurry && performance.now() - t0 > ms) break; } }

  const up = (m) => R.mesh(m);
  function drop(c) {
    if (c.ground) c.ground.destroy(); if (c.water) c.water.destroy(); if (c.decor) c.decor.destroy(); c.ground = c.water = c.decor = null;
    if (c.plants) { flora.ungroup(c.key); c.plants = false; } if (c.small) { flora.ungroup('f' + c.key); c.small = false; } if (c.blocks) { T.onFree?.(c.blocks); c.blocks = null; }
  }
  // level: 2 near (fine ground, whole trees, collisions), 1 middling (coarse ground, whole trees), 0 far (coarse ground, plain trees). What is missing is asked for, and until it comes the square stays as it was
  function make(c, level) {
    const step = level === 2 ? 2 : 6, whole = level >= 1, look = c.home ? (whole ? 1 : -1) : whole ? 1 : 0, o = { a: c.a, b: c.b, step: !c.home && (c.step !== step || !c.ground) ? step : 0, trees: whole && !c.plants, blooms: level === 2 && !c.small, look: look !== c.look && look >= 0 ? look : -1, blocks: level === 2 && !c.blocks }, turn = c.turn = (c.turn || 0) + 1; c.level = level;
    if (!whole && c.plants) { flora.ungroup(c.key); c.plants = false; } if (level < 2 && c.small) { flora.ungroup('f' + c.key); c.small = false; } if (level < 2 && c.blocks) { T.onFree?.(c.blocks); c.blocks = null; }
    if (!o.step && !o.trees && !o.blooms && o.look < 0 && !o.blocks) { if (look < 0 && c.decor) { c.decor.destroy(); c.decor = null; c.look = look; } return; }
    ask('square', o, (g) => {
      if (chunks.get(c.key) !== c || c.turn !== turn) return; const x0 = EDGE_LO + c.a * CH, z0 = EDGE_LO + c.b * CH; T.built++;
      if (o.step) { if (c.ground) c.ground.destroy(); if (c.water) c.water.destroy(); c.ground = up(g.ground); c.water = g.water && up(g.water); c.step = step; }
      if (o.trees) { flora.group(c.key, x0 + CH / 2, z0 + CH / 2, CH * 0.75, g.trees); c.plants = true; } if (o.blooms) { flora.group('f' + c.key, x0 + CH / 2, z0 + CH / 2, CH * 0.75, g.blooms); c.small = true; }
      if (look !== c.look) { if (c.decor) c.decor.destroy(); c.decor = g.decor ? up(g.decor) : null; c.look = look; } if (o.blocks) { c.blocks = g.blocks; T.onBlock?.(c.blocks); }
    });
  }
  // the nearest growing thing of one kind among the squares now standing: somewhere for a creature to keep to (and for the tests to look at)
  T.near = (x, z, r) => { const L = []; for (const c of chunks.values()) if (c.level === 2) for (const t of land.trees(c.a, c.b)) if (Math.hypot(t.x - x, t.z - z) < r) L.push({ kind: t.kind, x: t.x, z: t.z }); return L; };
  T.find = (kind, x, z, most = 1e9) => { let best = null, bd = most; for (const c of chunks.values()) for (const t of land.trees(c.a, c.b).concat(c.level === 2 ? land.blooms(c.a, c.b) : [])) { const d = Math.hypot(t.x - x, t.z - z); if (t.kind === kind && d < bd) bd = d, best = t; } return best; };
  // which squares ought there to be, and at what level, seen from here
  function scan(x, z) {
    const near = low ? 62 : 80, mid = low ? 96 : 150, far = low ? 300 : 420, want = new Map();
    const a0 = Math.floor((x - far - EDGE_LO) / CH), a1 = Math.floor((x + far - EDGE_LO) / CH), b0 = Math.floor((z - far - EDGE_LO) / CH), b1 = Math.floor((z + far - EDGE_LO) / CH);
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
      const cx = EDGE_LO + (a + 0.5) * CH, cz = EDGE_LO + (b + 0.5) * CH, dx = Math.max(0, Math.abs(x - cx) - CH / 2), dz = Math.max(0, Math.abs(z - cz) - CH / 2), d = Math.hypot(dx, dz), home = a >= 0 && a < NC && b >= 0 && b < NC;
      if (d > (home ? mid : far)) continue;
      if (home && inGrid(cx, cz, 32)) continue;                        // wholly the valley's own
      want.set(a * 4096 + b, { a, b, home, d, level: d < near ? 2 : d < mid ? 1 : 0 });
    }
    for (const [key, c] of chunks) if (!want.has(key)) { drop(c); chunks.delete(key); }
    queue.length = 0;
    for (const [key, w] of want) {
      let c = chunks.get(key); if (!c) chunks.set(key, c = { key, a: w.a, b: w.b, home: w.home, level: -1, look: -1, step: 0 });
      // (a square keeps its fineness a little past the line, so that walking to and fro along it makes nothing twice)
      let level = w.level; if (c.level > level && w.d < (c.level === 2 ? near : mid) + 16) level = c.level;
      if (level !== c.level) queue.push({ c, level, d: w.d - (c.level < 0 ? 1000 : 0) });
    }
    queue.sort((p, q) => q.d - p.d);      // the nearest last, to be taken first
  }

  function apply(w) {
    R.setGround({ n: W, heights: w.H, splat: w.kinds, colors: w.cols }, [w.ox, w.oz]); R.setMeadow(w.md);
    R.grass.setInstances(w.tufts.data, w.tufts.count); setChunks(w.tufts.list);
    T.window = [w.ox, w.oz]; T.away = true;
  }
  function goHome() {
    R.setGround(GROUND, HOME); T.window = HOME.slice(); T.away = false; T.job = null; homeGrass();
  }
  const wanted = (x, z) => { let ox = Math.round((x - SPAN / 2) / 6) * 6, oz = Math.round((z - SPAN / 2) / 6) * 6; if (Math.abs(ox - HOME[0]) <= 36 && Math.abs(oz - HOME[1]) <= 36) return HOME; return [ox, oz]; };  function slide(x, z) {
    const off = Math.max(Math.abs(x - T.window[0] - SPAN / 2), Math.abs(z - T.window[1] - SPAN / 2)); if (T.job || off <= (T.where === 'worker' ? 26 : 36)) return;
    const [ox, oz] = wanted(x, z); if (ox === T.window[0] && oz === T.window[1]) return; if (ox === HOME[0] && oz === HOME[1]) { goHome(); return; }
    const job = T.job = ask('window', { ox, oz }, (w) => { if (T.job !== job) return; T.job = null; apply(w); });
  }
  // the far look at the land, for what lies beyond the last square
  let wideJob = null; function farther(x, z) { if (wideJob || !T.onFar || (T.far && Math.hypot(x - T.far[0], z - T.far[1]) < 190)) return; wideJob = ask('wide', { x, z }, (w) => { wideJob = null; T.far = [w.x, w.z]; T.onFar(w); }); }

  // ---------------------------------------------------------------- each frame
  T.update = (x, z, { ms = 5, all = false } = {}) => {
    const jump = Math.hypot(x - T.at[0], z - T.at[1]) > 40; if (jump) { all = true; T.job = null; T.leapt = true; T.full = false; }
    T.sinceScan += Math.hypot(x - T.at[0], z - T.at[1]); T.at = [x, z];
    if (T.sinceScan > 8 || jump) { T.sinceScan = 0; scan(x, z); }
    const t0 = performance.now(); slide(x, z);
    while (queue.length) {
      const q = queue[queue.length - 1], n = over(); if (n > (worker ? 3 : 1) && !(all && q.d < 70)) break;      // (only a few are asked for at a time, so that the nearest are always next)
      queue.pop(); if (chunks.get(q.c.key) === q.c) make(q.c, q.level);
    }
    if (!queue.length) farther(x, z);
    if (mine.length) work(ms, all); T.ms = performance.now() - t0;      // (without a worker: after a leap everything close by is made at once, and there is a dip to dark to hide it)
  };
  T.settled = () => !over() && !queue.length; T.covers = () => { if (T.settled()) T.full = true; else if (T.leapt) T.full = false; T.leapt = false; return T.full ? (low ? 300 : 420) - 10 : 0; };      // how far round there is land for certain (from there on js/ranges.js draws it)
  // what is to be drawn: the ground (with the valley's own, after everything that stands on it), the water, and the rocks
  T.collect = (ground, water, opaque, still) => {
    for (const c of chunks.values()) {
      if (c.ground) ground.push({ mesh: c.ground, obj: still, count: c.ground.count, kind: 3 });
      if (c.water) water.push({ mesh: c.water, obj: still, count: c.water.count });
      if (c.decor) opaque.push({ mesh: c.decor, obj: still, count: c.decor.count, still: true });
    }
  };
  T.stats = () => ({ groups: flora.groups, items: flora.items, drawn: flora.st.drawn, levels: [0, 1, 2].map(l => [...chunks.values()].filter(c => c.level === l).length), chunks: chunks.size, waiting: queue.length, building: !!T.job, window: T.window.slice(), built: T.built, ms: T.ms });
  T.clear = () => { for (const c of chunks.values()) drop(c); chunks.clear(); queue.length = 0; T.sinceScan = 1e9; };
  // something has been built, or pulled down: the squares it stands in are planted again, and the grass laid again
  T.redo = (spots, r = 6) => {
    for (const c of chunks.values()) {
      const x0 = EDGE_LO + c.a * CH, z0 = EDGE_LO + c.b * CH; if (c.level < 0 || !spots.some((s) => s.x + r > x0 && s.x - r < x0 + CH && s.z + r > z0 && s.z - r < z0 + CH)) continue;
      const level = c.level; if (c.plants) { flora.ungroup(c.key); c.plants = false; } if (c.small) { flora.ungroup('f' + c.key); c.small = false; } if (c.decor) { c.decor.destroy(); c.decor = null; } c.look = -2; if (c.blocks) { T.onFree?.(c.blocks); c.blocks = null; } c.step = 0; make(c, level);      /* the ground too: it has been levelled */
    }
    if (T.window[0] !== HOME[0] || T.window[1] !== HOME[1]) { const job = T.job = ask('window', { ox: T.window[0], oz: T.window[1] }, (w) => { if (T.job !== job) return; T.job = null; apply(w); }); } T.far = null;
  };
  return T;
}
