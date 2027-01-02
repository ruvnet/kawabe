// The worker that makes the country (js/landmake.js) while the game goes on. It is told the world's seed and what has been levelled, and sends back meshes and maps without copying them.
// Once a far valley is played its card decides the lie of the land, and js/geo.js looks for that in the page's storage: a worker has none, so it is given what the page found there.
let land = null, beyond = null; const waiting = [];
const buffers = (o, L = [], seen = new Set()) => { if (!o || typeof o !== 'object' || seen.has(o)) return L; seen.add(o); if (ArrayBuffer.isView(o)) { if (!L.includes(o.buffer)) L.push(o.buffer); } else if (!Array.isArray(o)) for (const k in o) buffers(o[k], L, seen); return L; };
async function start({ seed, low, store }) {
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem() {}, removeItem() {} }; globalThis.window = globalThis;
  const g = await import('./geo.js'), { createBeyond } = await import('./beyond.js'), { createLand } = await import('./landmake.js'); beyond = createBeyond(seed, { WATER_Y: g.WATER_Y, riverDist: g.riverDist, homeHeight: g.homeHeight }); g.setBeyond(beyond); land = createLand({ beyond, low, N: g.N }); N = g.N; postMessage({ ready: true }); for (const m of waiting.splice(0)) work(m);
}
let N = 120;
function work({ id, kind, o, holds }) {
  try { beyond.holds.splice(0, beyond.holds.length, ...(holds || [])); const mask = o.mask, job = kind === 'square' ? land.square(o) : kind === 'window' ? land.window(o.ox, o.oz, (x, z) => { const i = Math.floor(x), j = Math.floor(z); return !!mask && i >= 0 && j >= 0 && i < N && j < N && !!mask[j * N + i]; }) : land.wide(o.x, o.z); let s; do s = job.next(); while (!s.done); postMessage({ id, out: s.value }, buffers(s.value)); } catch (e) { postMessage({ id, error: String(e?.stack || e).slice(0, 400) }); }
}
onmessage = ({ data }) => { if (data.start) start(data.start).catch((e) => { setTimeout(() => { throw e; }); }); else if (land) work(data); else waiting.push(data); };
