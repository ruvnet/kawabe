import { patches, inPatch, STONES, N, LAND, ROAD_F, WATER_Y, M, MB, heightAt, riverDist, riverX, rng, buildTerrain, buildScenery, KIT, buildStructure, buildScaffold, buildStones, buildMarker, bridgeArc, buildWater, buildPetals, roadDist, buildTuft, buildGrass, setDetail, HILLS, BIOME, GROUND, POND, POND2, FLORA, vnoise, setBeyond, homeHeight } from './geo.js';
import { createBeyond, WOODS } from './beyond.js';
import { createRoam } from './roam.js';
import { buildPeaks } from './heights.js';
import { TRADES } from './tradekit.js';
import { solveFlow, findFalls, buildFalls, buildFallsRocks } from './water.js';
import { buildFigure, FIG } from './people.js';
import { createRenderer, AO_SIZE, AO_MIN, AO_SPAN } from './gfx.js';
import { loadSurfaces, loadArch } from './surfaces.js';
import { gradeFor, createQuality } from './look.js';
import { skySine, onClouds, opened as eyeOpen } from './sun.js';
import { createFilm } from './film.js';
import { createSaver } from './filmsave.js';
import { startPixels, systemOf, gpuAdvice } from './chip.js';
import { createPace } from './pace.js';
import { initPortrait } from './portrait.js';
import { createKoi } from './koi.js';
import { createCast } from './cast.js';
import { meadowMap } from './meadow.js';
import { growAll, createField } from './flora.js';
import { createBench } from './bench.js';
import { initBrain, DIM } from './brain.js';
import { createAgents, ACT_LABEL, DRIVES } from './agents.js';
import { createCivic } from './civic.js';
import { createSociety, ERAS } from './society.js';
import { createQuest } from './quest.js';
import { savedPlots } from './holdings.js';
import { createGround } from './ground.js';
import { createMinds } from './minds.js';
import { createShowcase } from './showcase.js';
import { createPlayer, LAN_R } from './anim.js';
const UMB = 16;                                             // an arm held out as for a lantern, with nothing in the hand: the umbrella is drawn over it
import { createWeather, weatherLight, SEASON_DAYS } from './weather.js';
import { createLoading } from './loading.js';

const found = new Map(), $ = (s) => { let e = found.get(s); if (e && e.isConnected) return e; e = document.querySelector(s); if (e && /^#[\w-]+$/.test(s)) found.set(s, e); return e; };      // (what has been found once is not looked for again sixty times a second)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const ico = (n) => `<svg class="i"><use href="#i-${n}"/></svg>`;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

const canvas = $('#gl'), loading = createLoading();                // the loading card: it is up already (index.html), and stays up until the valley has been drawn
// When a new version of the page is published, everyone who has it open is reloaded. The platform's hook (claude.hot) can carry a little state
// through that reload: here it is asked, once and early, whether it is carrying anything. The game's own save in the browser comes first.
const carried = new Promise((res) => {
  let done = false; const fin = (d) => { if (!done) { done = true; res(d && typeof d === 'object' ? d : {}); } };
  try { const hot = window.claude?.hot; if (hot?.ready) { hot.ready(fin); setTimeout(() => fin(hot.data), 900); } else fin(hot?.data); } catch { fin(null); }
});
if (LAND) { $('#bootname').textContent = LAND.name; $('#bootkick').textContent = ({ maple: 'A valley of maples', ginkgo: 'A valley of ginkgos', cedar: 'A valley of cedars', birch: 'A valley of birches', bamboo: 'A valley of bamboo' }[BIOME] || 'A valley') + ' beyond the pass'; $('#place').textContent = LAND.name; }      // a valley beyond the pass goes by its own name
// something went wrong that the player should see, and can show to whoever is fixing it
// A graphics driver that resets (Windows does it to a chip that is kept too long) takes the whole picture with it. The valley is kept and the game started again by
// itself, once: if it happens again within three minutes the player is told instead.
function comeBack() {
  try { if (Date.now() - (+sessionStorage.getItem('kawabe-gpu-lost') || 0) < 180000) return false; sessionStorage.setItem('kawabe-gpu-lost', Date.now()); } catch (e) { return false; }
  try { persist(); } catch (e) { /* what was last kept will do */ }
  trouble('The graphics driver restarted. Bringing the valley back…'); setTimeout(() => (window.kawabeGo || (() => location.reload()))(), 900); return true;
}
function trouble(msg) { const el = $('#trouble'); if (!el || !el.hidden) return; el.textContent = String(msg).slice(0, 260) + ' (tap to close; if it stays wrong, reload)'; el.hidden = false; el.onclick = () => { el.hidden = true; }; window.__trouble = msg; }
// lighter settings on phones and small screens; grass density also adapts to the measured frame time.
// A small window is not a small device: a Mac with one of Apple's own chips keeps the full settings however narrow the game's pane is (the renderer says what the
// chip is, and `judge` below answers it before anything is built).
const COARSE = matchMedia('(pointer: coarse)').matches, TIGHT = Math.min(innerWidth, innerHeight) < 700; let LOW = COARSE || TIGHT;
let R, brain;
loading.step(0.05, 'Waking the graphics…', 0.11, 900);
const brainSoon = initBrain(); brainSoon.catch(() => {});     // RuVector and rvlite are fetched while the graphics start, not after
try {
  R = await createRenderer(canvas, { judge: (chip) => { LOW = COARSE || (TIGHT && !chip.desk); return { small: LOW, dprCap: LOW ? 1.5 : 2 }; }, onError: (m) => trouble('Graphics: ' + m), onLost: () => comeBack(), matsynth: +new URLSearchParams(location.search).get('ms') || 0 });      // ?ms=64: grow Matsynth's snow at that size even where there is no graphics chip (trials)
} catch (e) {
  loading.fail(`This game renders with WebGPU, and it is not available here.<small>${String(e.message).replace(/[<>&]/g, '')} ${gpuAdvice(systemOf())}</small>`);
  throw e;
}
loading.step(0.12, 'Loading RuVector and rvlite…', 0.19, 900);
brain = await brainSoon;
const minds = createMinds();                              // ruv-FANN: wakes when its WebAssembly has loaded; the game does not wait for it

// ------------------------------------------------------------------ state
const S = {
  res: { rice: 30, wood: 40, stone: 24, mon: 0 }, buildings: [], villagers: [], seq: 1, vseq: 1,
  tool: 'select', ghost: null, selected: null, advisor: true, marks: [],
  speed: 1, light: 'auto', hv: 6.5, nightF: 0, hist: [], frost: 0, harvest: 1, time: 0, day: 1, min: 390, goal: 0, tick: 0, saveT: 0,
  evolve: true, year: 800, yearT: 0, councilT: 0, era: 0, roads: [], chronicle: [], parents: [],
  mode: 'adv',                                             // 'adv': you walk the valley as the wayfarer; 'build': the builder's free camera and tools
};
let quest = null;                                          // the adventure layer; made once the valley is up
let film = null, filmIdle = false;                          // the opening film (js/film.js)
const cam = { tx: 42, tz: 44, yaw: 0.55, pitch: 0.6, dist: innerWidth < innerHeight ? 46 : 34, fov: 30 * Math.PI / 180 };

// ------------------------------------------------------------------ static world
setDetail(LOW ? 0.55 : 1);
await loading.stage(0.2, 'Raising the hills…', 0.44, 1100);
// the land past the valley has no edge: it is worked out from one number, the world's seed, kept from the first visit (js/beyond.js)
const worldSeed = (() => { try { const d = JSON.parse(localStorage.getItem('kawabe-wild')); if (Number.isInteger(d?.seed)) return d.seed; } catch { /* none yet */ } const seed = 1 + Math.floor(Math.random() * 999999); try { localStorage.setItem('kawabe-wild', JSON.stringify({ seed })); } catch { /* for this visit only */ } return seed; })();
const beyond = createBeyond(LAND?.shared ? LAND.seed || 7 : LAND ? (worldSeed ^ (LAND.seed || 7)) : worldSeed, { WATER_Y, riverDist, homeHeight }); setBeyond(beyond); beyond.holds.push(...savedPlots(beyond.seed)); let roam = null;
let terrain = R.mesh(buildTerrain(), 30); R.setGround(GROUND);
// (a plot has been levelled within reach of the valley's own ground: it is made again)
function reterrain() { const old = terrain; terrain = R.mesh(buildTerrain(), 30); old.destroy(); R.setGround(GROUND); } const peaks = R.mesh(buildPeaks()), objPeaks = R.object(); objPeaks.set(null, null, 1);
const surfacesSoon = loadSurfaces(R.device, () => new Promise(r => setTimeout(r, 0)), LOW).then(v => { R.setSurfaces(v); if (v.bark) R.bark(v.bark); return loadArch(R.device, () => new Promise(r => setTimeout(r, 0)), LOW || !(R.chip.desk || /nvidia|amd/.test(R.chip.vendor || ''))).then(a => { window.__arch = a.arch; R.setSurfaces({ ...v, ...a }); }); }).catch(e => console.warn('surfaces', e.message));      // the scans of turf, rock and timber follow while the rest is built; without them the colours are plain
await loading.stage(0.45, 'Planting the woods…', 0.69, 1100);
const scen = buildScenery();
const scenery = R.mesh(scen.mesh, 15);
// the trees: only the species that stand in this valley are grown, and planted where the scenery says
const WOODS_WILD = [...WOODS, 'willow', 'ginkgo', 'spruce', 'dwarfpine', 'cattail', 'lotus', 'palm', 'snowpine', 'camphor', 'susuki', 'pillar', 'basalt', 'charred', 'plum', 'wisteria', 'hydrangea', 'iris', 'dunegrass', 'mushroom', 'log', 'driftwood', 'drift', 'tubecoral', 'heapcoral', 'braincoral', 'staghorn', 'tablecoral', 'fancoral', 'kelp', 'eelgrass', 'anemone', 'seastar', 'oak', 'zelkova', 'aspen'];      // everything that may grow or lie in the country beyond
const herbs = await growAll([...new Set([...FLORA.map(f => f.kind), 'fern', 'shrub', 'daisy', 'lupine', 'spiderlily', 'alpine', ...WOODS_WILD])], () => loading.stage(0.6, 'Growing the trees…', 0.69, 300));
const flora = createField(herbs.slots, { height: heightAt, water: WATER_Y, wet: riverDist, free: (x, z) => freeGround(x, z) && !(inPatch(patches().fields, x, z, 0.05) > 0.3), seed: LAND ? LAND.seed || 7 : 1 }); const soft = [];      // (low things a house or a path covers: they are not drawn where one stands)
for (const f of FLORA) { const it = flora.add(f.kind, f.x, f.y, f.z, f.s, f.yaw, f.t); if (it && (f.extra || f.kind === 'fern')) { it.soft = true; soft.push(it); } if (it && (f.kind === 'fern' || f.kind === 'shrub') && inPatch(patches().fields, f.x, f.z, 0.05) > 0.3) it.gone = true; } R.setFlora(herbs, flora);
const leafy = () => R.setLeaves(LOW ? 256 : 512), leavesSoon = leafy().catch(e => { console.warn('leaves', e.message); setTimeout(() => leafy().catch(() => toast('The pictures of the leaves would not come. The trees are left out for now.', 'warn')), 20000); });      // (asked for again and again before anybody is troubled with it: js/again.js)
const freeGround = (x, z) => { const i = Math.floor(x), j = Math.floor(z); return !(i >= 0 && j >= 0 && i < N && j < N) || !(occ[ci(i, j)] || roadCell[ci(i, j)] || bare[ci(i, j)] || tree[ci(i, j)]) && roadDist(x, z) > 2.2; };
const water = R.mesh(buildWater());
const petals = R.mesh(buildPetals(scen.cherries)), objPetals = R.object().set(null, null, 1, 1);
const FALL = BIOME === 'maple' ? [0.86, 0.24, 0.12, 0.92] : BIOME === 'ginkgo' ? [0.95, 0.82, 0.22, 0.92] : null;      // what drifts down in a valley of maples or ginkgos
const falls = findFalls(), fallsMesh = falls && R.mesh(buildFalls(falls)), fallsRocks = falls && R.mesh(buildFallsRocks(falls));      // a spring that drops into the river from the highest bank
const fallsMist = falls && { x: falls.x - falls.side * 0.15, y: WATER_Y + 0.05, z: falls.z, s: 0.95, kind: 'steam', r: 1.05, h: 2.3, seed: 0.23, cold: true };      // the spray that stands where the falls come down
R.setWater({ flow: solveFlow(), falls, trees: scen.cherries.map(t => [t.x, heightAt(t.x, t.z) + 4.2 * (t.s || 1), t.z, t.s || 1]) });
const koi = createKoi(R, (n) => quest?.animals?.body(n)); let wadeT = 0;
const objStatic = R.object(), objTerrain = R.object().set(null, null, 1, 3);
const skyMB = new MB(); skyMB.box(0, 0, 0, 640, 640, 640, [1, 1, 1]);
const sky = R.mesh(skyMB.finish()), objSky = R.object();
// figures are built on first use and shared: one per trade, robe colour and skin tone
const cast = createCast(R), figures = new Map();
function figureFor(v) {
  let h = 0; for (let i = 0; i < v.id.length; i++) h = (h * 31 + v.id.charCodeAt(i)) >>> 0;
  const key = `${v.role}|${h % 6}|${(h >>> 3) % 3}`;
  if (!figures.has(key)) {
    const hue = h % 6, k = (h >>> 3) % 3, T = { child: ['child', 'child', 'child'], elder: ['elder', 'elder', 'monk'], farmer: ['gen', 'suzu', 'gen'], carpenter: ['gen', 'gen', 'suzu'], mason: ['gen', 'gen', 'gen'], weaver: ['chiyo', 'suzu', 'chiyo'], smith: ['gen', 'gen', 'gen'], merchant: ['chiyo', 'gen', 'chiyo'] }[v.role] || ['chiyo', 'gen', 'suzu'], tool = { farmer: 'hoe', carpenter: 'hammer', mason: 'mallet', weaver: 'mallet', smith: 'hammer' }[v.role];
    figures.set(key, cast.dress(R.mesh(buildFigure(v.role, hue, k)), T[k], { hold: v.role === 'child' ? null : { tool, lantern: true, cane: v.role === 'elder' }, dye: cast.tint(T[k], hue) }));
  }
  return figures.get(key);
}

// ------------------------------------------------------------------ navigation grid (1 m cells)
const felled = []; let shadeSoon = 0;                       // trees that are down, by where they stood
const base = new Uint8Array(N * N), tree = new Uint8Array(N * N), occ = new Int16Array(N * N), reserved = new Uint8Array(N * N);
const bridgeY = new Float32Array(N * N).fill(NaN), bridgeId = new Int16Array(N * N), roadCell = new Uint8Array(N * N);
const sacred = new Uint8Array(N * N), bare = new Uint8Array(N * N);   // shrine ground: no building; prop footings: no grass
const siteShade = [];                                                 // where an old place stands: a soft dark pool under it
const ci = (i, j) => i + j * N, inb = (i, j) => i >= 1 && j >= 1 && i < N - 1 && j < N - 1;
for (const b of scen.blockers) for (let j = Math.floor(b.z - b.r); j <= Math.floor(b.z + b.r); j++) for (let i = Math.floor(b.x - b.r); i <= Math.floor(b.x + b.r); i++) if (inb(i, j)) tree[ci(i, j)] = 1;
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const h = heightAt(i + 0.5, j + 0.5);
  const sl = Math.max(Math.abs(h - heightAt(i + 1.5, j + 0.5)), Math.abs(h - heightAt(i - 0.5, j + 0.5)), Math.abs(h - heightAt(i + 0.5, j + 1.5)), Math.abs(h - heightAt(i + 0.5, j - 0.5)));
  base[ci(i, j)] = (h > WATER_Y + 0.14 && sl < 0.8 && !tree[ci(i, j)] && inb(i, j)) ? 1 : 0;
}
const walkable = (i, j) => inb(i, j) && (!Number.isNaN(bridgeY[ci(i, j)]) || (base[ci(i, j)] && !occ[ci(i, j)]));
const groundY = (x, z) => { const i = Math.floor(x), j = Math.floor(z); if (i >= 0 && j >= 0 && i < N && j < N) { const b = bridgeY[ci(i, j)]; if (!Number.isNaN(b)) return Math.max(b, heightAt(x, z)); } return heightAt(x, z); };

function nearestWalkable(x, z) {
  const i0 = Math.floor(x), j0 = Math.floor(z);
  for (let r = 0; r < 14; r++) for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++)
    if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) === r && walkable(i, j)) return { i, j };
  return null;
}
let pathCost = null;      // what stands in the way, and where people have had trouble (js/steer.js)
// A* over the grid, 8-connected without corner cutting. Buffers are reused between calls.
const aG = new Float32Array(N * N), aFrom = new Int32Array(N * N), aStamp = new Uint32Array(N * N), hF = new Float32Array(N * N * 8), hK = new Int32Array(N * N * 8);
let aGen = 0;
function findPath(sx, sz, tx, tz) {
  const s = nearestWalkable(sx, sz), t = nearestWalkable(tx, tz); if (!s || !t) return null;
  const gen = ++aGen; let hn = 0;
  const push = (f, k) => { let c = hn++; while (c > 0) { const p = (c - 1) >> 1; if (hF[p] <= f) break; hF[c] = hF[p]; hK[c] = hK[p]; c = p; } hF[c] = f; hK[c] = k; };
  const pop = () => { const top = hK[0]; hn--; if (hn > 0) { const f = hF[hn], k = hK[hn]; let p = 0; for (; ;) { let c = 2 * p + 1; if (c >= hn) break; if (c + 1 < hn && hF[c + 1] < hF[c]) c++; if (hF[c] >= f) break; hF[p] = hF[c]; hK[p] = hK[c]; p = c; } hF[p] = f; hK[p] = k; } return top; };
  const H = (i, j) => { const dx = Math.abs(i - t.i), dz = Math.abs(j - t.j); return (Math.max(dx, dz) + 0.414 * Math.min(dx, dz)) * 0.55; };
  const sk = ci(s.i, s.j), tk = ci(t.i, t.j); aG[sk] = 0; aFrom[sk] = -1; aStamp[sk] = gen; push(H(s.i, s.j), sk);
  let found = false;
  while (hn > 0 && hn < hF.length - 9) {
    const f0 = hF[0], k = pop(); if (k === tk) { found = true; break; }
    const i = k % N, j = (k / N) | 0, gk = aG[k];
    if (f0 > gk + H(i, j) + 1e-3) continue;                 // a stale entry: this cell has since been reached more cheaply
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const ni = i + di, nj = j + dj;
      if (!walkable(ni, nj)) continue;
      if (di && dj && (!walkable(i + di, j) || !walkable(i, j + dj))) continue;
      const nk = ci(ni, nj), c = gk + (di && dj ? 1.414 : 1) * (roadCell[nk] ? 0.55 : 1) * (pathCost ? pathCost(nk) : 1);   // worn ground is easier going
      if (aStamp[nk] !== gen || c < aG[nk]) { aStamp[nk] = gen; aG[nk] = c; aFrom[nk] = k; push(c + H(ni, nj), nk); }
    }
  }
  if (!found) return null;
  const pts = []; for (let k = tk; k !== -1; k = aFrom[k]) pts.push({ x: (k % N) + 0.5, z: ((k / N) | 0) + 0.5 });
  pts.reverse(); return { pts, len: aG[tk] };
}
// shortest routes from one point to everywhere, in a single pass (used to lay every path from the road at once)
function flood(sx, sz) {
  const s = nearestWalkable(sx, sz); if (!s) return null;
  const gen = ++aGen; let hn = 0;
  const push = (f, k) => { let c = hn++; while (c > 0) { const p = (c - 1) >> 1; if (hF[p] <= f) break; hF[c] = hF[p]; hK[c] = hK[p]; c = p; } hF[c] = f; hK[c] = k; };
  const pop = () => { const top = hK[0], tf = hF[0]; hn--; if (hn > 0) { const f = hF[hn], k = hK[hn]; let p = 0; for (; ;) { let c = 2 * p + 1; if (c >= hn) break; if (c + 1 < hn && hF[c + 1] < hF[c]) c++; if (hF[c] >= f) break; hF[p] = hF[c]; hK[p] = hK[c]; p = c; } hF[p] = f; hK[p] = k; } return [top, tf]; };
  const sk = ci(s.i, s.j); aG[sk] = 0; aFrom[sk] = -1; aStamp[sk] = gen; push(0, sk);
  while (hn > 0 && hn < hF.length - 9) {
    const [k, f] = pop(); if (f > aG[k] + 1e-4) continue;
    const i = k % N, j = (k / N) | 0, gk = aG[k];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const ni = i + di, nj = j + dj;
      if (!walkable(ni, nj)) continue;
      if (di && dj && (!walkable(i + di, j) || !walkable(i, j + dj))) continue;
      const nk = ci(ni, nj), c = gk + (di && dj ? 1.414 : 1);
      if (aStamp[nk] !== gen || c < aG[nk]) { aStamp[nk] = gen; aG[nk] = c; aFrom[nk] = k; push(c, nk); }
    }
  }
  return (x, z) => {                                       // the route from the source to this point, if there is one
    const t = nearestWalkable(x, z); if (!t) return null; const tk = ci(t.i, t.j); if (aStamp[tk] !== gen) return null;
    const pts = []; for (let k = tk; k !== -1; k = aFrom[k]) pts.push({ x: (k % N) + 0.5, z: ((k / N) | 0) + 0.5 });
    pts.reverse(); return { pts, len: aG[tk] };
  };
}
// the street: where villagers arrive
const road = (() => { for (let r = 0; r < 20; r++) for (const dx of [0, -r, r]) { const i = Math.floor(N * ROAD_F) + dx, j = N - 5 - (r >> 1); if (walkable(i, j) && riverDist(i, j) > 9) return { x: i + 0.5, z: j + 0.5 }; } return { x: N * 0.62 + 0.5, z: N - 5.5 }; })();
const marker = R.mesh(buildMarker()), objMarker = R.object().set(M.trs(road.x + 1.2, heightAt(road.x + 1.2, road.z), road.z, 0.4));
tree[ci(Math.floor(road.x + 1.2), Math.floor(road.z))] = 1;

// ------------------------------------------------------------------ grass field + contact shade
await loading.stage(0.7, 'Sowing the grass…', 0.79, 500);
R.grass.setTuft(buildTuft());
const CH = 16, G_LO = -14, G_NC = Math.ceil((N + 28) / CH);
const grassAll = (() => {                                  // sort the tufts into 16 m chunks so only those near the camera are drawn
  const g = buildGrass(window.__grass || (LOW ? 110000 : 280000)), n = g.count, key = new Int32Array(n), order = new Int32Array(n);
  for (let i = 0; i < n; i++) { key[i] = Math.min(G_NC - 1, Math.floor((g.data[i * 9] - G_LO) / CH)) + Math.min(G_NC - 1, Math.floor((g.data[i * 9 + 2] - G_LO) / CH)) * G_NC; order[i] = i; }
  order.sort((a, b) => key[a] - key[b] || a - b);
  const data = new Float32Array(n * 9), chunk = new Int32Array(n);
  for (let i = 0; i < n; i++) { data.set(g.data.subarray(order[i] * 9, order[i] * 9 + 9), i * 9); chunk[i] = key[order[i]]; }
  return { data, chunk, count: n };
})();
const meadow = meadowMap({ N, riverDist, roadDist, vnoise, heightAt: (x, z) => heightAt(x, z, false), water: WATER_Y, thin: (x, z) => { const p = patches(); return 1 - 0.7 * inPatch(p.swamps, x, z) - 0.92 * inPatch(p.fields, x, z, 0.1); } }); const PC = () => !LOW && !R.chip.soft && ['windows', 'linux'].includes(R.chip.system); let grassQ = 1, grassChunks = []; const quality = createQuality(LOW, (() => { const d = Math.min(window.devicePixelRatio || 1, LOW ? 1.5 : 2); const px = canvas.clientWidth * canvas.clientHeight * d * d, pc = PC(); return { dense: !LOW && (d >= 1.75 || (pc && px > 3.3e6)), px, start: startPixels(R.chip), regain: R.chip.desk || pc, ultra: !LOW && !pc && !R.chip.soft && matchMedia('(pointer: fine)').matches }; })());      // (a PC begins at the top too, but may come down from there: chips in PCs differ tenfold.)      // a computer's screen with small pixels: js/look.js
function rebuildGrass() {                                  // drop tufts under buildings and paths; chunk order is kept
  if (roam?.away) return;      // (far from home the grass is the country's own; it is put back on the way home)
  const src = grassAll.data, out = new Float32Array(src.length); let n = 0; grassChunks = []; let cur = -1;
  for (let i = 0; i < grassAll.count; i++) {
    const x = src[i * 9], z = src[i * 9 + 2], cx = Math.floor(x), cz = Math.floor(z);
    if (cx >= 0 && cz >= 0 && cx < N && cz < N && (occ[ci(cx, cz)] || roadCell[ci(cx, cz)] || bare[ci(cx, cz)])) continue;
    const c = grassAll.chunk[i]; if (c !== cur) { cur = c; grassChunks.push({ x: G_LO + (c % G_NC + 0.5) * CH, z: G_LO + (Math.floor(c / G_NC) + 0.5) * CH, first: n, count: 0 }); }
    out.set(src.subarray(i * 9, i * 9 + 9), n * 9); n++; grassChunks[grassChunks.length - 1].count++;
  }
  R.grass.setInstances(out, n); R.setMeadow(meadow.clear((i, j) => occ[ci(i, j)] || roadCell[ci(i, j)] || bare[ci(i, j)]));
}
function rebuildAO() {                                     // soft dark pools under trees, stones and buildings
  const a = new Float32Array(AO_SIZE * AO_SIZE).fill(1), k = AO_SIZE / AO_SPAN;
  const splat = (x, z, r, str) => {
    const x0 = Math.max(0, Math.floor((x - r - AO_MIN) * k)), x1 = Math.min(AO_SIZE - 1, Math.ceil((x + r - AO_MIN) * k)), z0 = Math.max(0, Math.floor((z - r - AO_MIN) * k)), z1 = Math.min(AO_SIZE - 1, Math.ceil((z + r - AO_MIN) * k));
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const d = Math.hypot(i / k + AO_MIN - x, j / k + AO_MIN - z) / r; if (d < 1) { const f = 1 - d * d; a[i + j * AO_SIZE] *= 1 - str * f * f; } }
  };
  for (const b of scen.blockers) splat(b.x, b.z, b.r * 3.2, 0.5);
  for (const b of siteShade) splat(b[0], b[1], b[2], b[3]);
  for (const b of S.buildings) {
    if (b.kind === 'bridge') continue;
    const kk = KIT[b.kind], c = Math.cos(b.fit.yaw), s = Math.sin(b.fit.yaw), hw = kk.w / 2 + 0.3, hd = kk.d / 2 + 0.3, r = Math.hypot(hw, hd) + 2.2;
    const x0 = Math.max(0, Math.floor((b.x - r - AO_MIN) * k)), x1 = Math.min(AO_SIZE - 1, Math.ceil((b.x + r - AO_MIN) * k)), z0 = Math.max(0, Math.floor((b.z - r - AO_MIN) * k)), z1 = Math.min(AO_SIZE - 1, Math.ceil((b.z + r - AO_MIN) * k));
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const dx = i / k + AO_MIN - b.x, dz = j / k + AO_MIN - b.z, lx = Math.abs(dx * c - dz * s) - hw, lz = Math.abs(dx * s + dz * c) - hd;
      const d = Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) / 2.0; if (d < 1) { const f = 1 - d; a[i + j * AO_SIZE] *= 1 - 0.6 * f * f; }
    }
  }
  const bytes = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) bytes[i] = Math.round(clamp(a[i], 0.25, 1) * 255);
  R.setAO(bytes);
}
const refreshGround = () => { rebuildGrass(); rebuildAO(); for (const it of soft) { const i = Math.floor(it.x), j = Math.floor(it.z); it.hide = i >= 0 && j >= 0 && i < N && j < N && !!(occ[ci(i, j)] || roadCell[ci(i, j)]); } flora.clear(); flora.stamp++; };

// ------------------------------------------------------------------ site fitting (structures skill)
// Footprint, entrance and steps are expressed in the structure's local frame and
// moved to the world by one shared translation + yaw + elevation.
let ground = null, groundSoon = 0;
function fitSite(kind, x, z, yawStep, ignore = 0) {
  const k = KIT[kind], yaw = yawStep * Math.PI / 4, c = Math.cos(yaw), s = Math.sin(yaw), reasons = [];
  const toW = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const cellsIn = (cx, cz, hw, hd) => {
    const out = [], r = Math.ceil(Math.hypot(hw, hd)) + 1;
    for (let j = Math.floor(cz) - r; j <= Math.floor(cz) + r; j++) for (let i = Math.floor(cx) - r; i <= Math.floor(cx) + r; i++) {
      const dx = i + 0.5 - cx, dz = j + 0.5 - cz, lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) <= hw && Math.abs(lz) <= hd) out.push([i, j]);
    }
    return out;
  };
  const blocked = (cells, allowWater) => {
    for (const [i, j] of cells) {
      if (!inb(i, j)) return 'Outside the valley';
      const q = ci(i, j);
      if (occ[q] && occ[q] !== ignore) return 'Another building is in the way';
      if (bridgeId[q] && bridgeId[q] !== ignore) return 'A bridge is in the way';
      if (tree[q] && !(ground?.axe && ground.isWood(i, j))) return 'A tree is in the way';
      if (sacred[q]) return 'This ground is kept clear';
      if (reserved[q]) return 'Would block a doorway';
      if (roadCell[q]) return 'A path runs through here';
      if (!allowWater && heightAt(i + 0.5, j + 0.5) < WATER_Y + 0.15) return 'Footing is in the river';
    }
    return null;
  };
  if (kind === 'bridge') {
    const dir = [c, -s], survey = (sg) => {                  // walk out to the bank, then bisect so the endpoint does not depend on where the plan was dropped
      const up = (t) => heightAt(x + dir[0] * t * sg, z + dir[1] * t * sg) >= WATER_Y + 0.45;
      for (let t = 0.5; t <= 9.5; t += 0.25) if (up(t)) { let a = t - 0.25, b = t; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (up(m)) b = m; else a = m; } return b + 0.7; }
      return null;
    };
    const overWater = heightAt(x, z) < WATER_Y;
    const tA = survey(-1), tB = survey(1);
    if (!overWater) reasons.push('Place the middle of the span over water');
    if (tA == null || tB == null) reasons.push('No bank within reach on one side');
    const a = tA ?? 4, b = tB ?? 4, L = a + b, mx = x + dir[0] * (b - a) / 2, mz = z + dir[1] * (b - a) / 2;   // re-centre between the two surveyed endpoints
    const A = [mx - dir[0] * L / 2, mz - dir[1] * L / 2], B2 = [mx + dir[0] * L / 2, mz + dir[1] * L / 2];
    const hA = heightAt(A[0], A[1]), hB = heightAt(B2[0], B2[1]), y = Math.max(hA, hB) + 0.12;
    if (L > 17) reasons.push('Span is too long for timber'); else if (L < 5 && !reasons.length) reasons.push('Span is too short');
    if (Math.abs(hA - hB) > 1.3) reasons.push('Banks are at very different heights');
    const low = (p, sg) => Math.min(heightAt(p[0], p[1]), heightAt(p[0] + dir[0] * sg, p[1] + dir[1] * sg), heightAt(p[0] - dir[0] * sg * 0.6, p[1] - dir[1] * sg * 0.6));
    const fit = { kind, x: mx, z: mz, yawStep, yaw, y, L, dA: y - low(A, -1) + 0.5, dB: y - low(B2, 1) + 0.5, deckH: y - WATER_Y, anchorTop: y + 2.2, cells: [], landings: [] };
    const save = [x, z]; x = mx; z = mz;
    fit.cells = cellsIn(mx, mz, L / 2 + 2.4, 1.25);            // the walkway runs on to the landing, so a steep lip of bank cannot cut the deck off
    const bl = blocked(fit.cells, true); if (bl) reasons.push(bl);
    for (const sg of [-1, 1]) {
      const p = [mx + dir[0] * sg * (L / 2 + 2.0), mz + dir[1] * sg * (L / 2 + 2.0)], i = Math.floor(p[0]), j = Math.floor(p[1]);
      fit.landings.push({ x: p[0], z: p[1] });
      if (!inb(i, j) || !base[ci(i, j)] || (occ[ci(i, j)] && occ[ci(i, j)] !== ignore)) { if (!reasons.length) reasons.push('A bank landing is blocked'); }
    }
    [x, z] = save;
    fit.ok = !reasons.length; fit.reasons = reasons; fit.note = `Span ${L.toFixed(1)} m between two surveyed banks`;
    return fit;
  }
  const hw = k.w / 2, hd = k.d / 2, hs = [];
  for (const lx of [-hw, 0, hw]) for (const lz of [-hd, 0, hd]) { const p = toW(lx, lz); hs.push(heightAt(p[0], p[1])); }
  const hi = Math.max(...hs), lo = Math.min(...hs), y = hi + 0.18;
  if (lo < WATER_Y + 0.2) reasons.push('Footing is in the river');
  else if (hi - lo > (soc?.knows('levels') ? 2.7 : 1.7)) reasons.push('Ground is too steep for a level floor');
  const cells = cellsIn(x, z, hw + 1.3, hd + 1.3);
  const bl = blocked(cells, false); if (bl && !reasons.includes(bl)) reasons.push(bl);
  // steps: from the threshold down to the ground actually found at their far end
  let drop = 0.2, n = 1, end = hd + 0.6;
  for (let it = 0; it < 3; it++) { const p = toW(0, end); drop = Math.max(0.12, y - heightAt(p[0], p[1])); n = Math.max(1, Math.ceil(drop / 0.2)); end = hd + 0.25 + n * 0.34; }
  if (drop > (soc?.knows('levels') ? 2.6 : 1.7)) reasons.push('Steps cannot reach the ground');
  const e = toW(0, end + 0.7), ei = Math.floor(e[0]), ej = Math.floor(e[1]);
  const inFoot = cells.some(([i, j]) => i === ei && j === ej);
  if (!inb(ei, ej) || inFoot || !base[ci(ei, ej)] || (occ[ci(ei, ej)] && occ[ci(ei, ej)] !== ignore)) reasons.push('Entrance is blocked or in the water');
  return { kind, x, z, yawStep, yaw, y, pd: y - lo + 0.4, drop, steps: n, cells, ent: { x: e[0], z: e[1], i: ei, j: ej }, anchorTop: y + k.h + 0.3, ok: !reasons.length, reasons, note: `Level floor on a ${(y - lo + 0.4).toFixed(1)} m plinth, ${n} step${n > 1 ? 's' : ''} to the ground` };
}

// ------------------------------------------------------------------ build clock (animation skill)
// One normalized clock per structure. Everything drawn is a pure function of t,
// so seeking to a time gives the same arrangement as playing to it.
function timeline(mesh, fromStage) {
  let first = mesh.stages.findIndex(s => s >= fromStage); if (first < 0) first = mesh.stages.length;
  const n = mesh.stages.length - first, per = {}, order = [];
  for (let p = first; p < mesh.stages.length; p++) { const s = mesh.stages[p]; if (!(s in per)) { per[s] = 0; order.push(s); } per[s]++; }
  const w = order.map(s => 1 + per[s] * 0.45), W = w.reduce((a, b) => a + b, 0) || 1;
  const starts = new Float32Array(n + 1), marks = []; let t0 = 0, p = 0;
  order.forEach((s, si) => { const span = w[si] / W * 0.97; marks.push({ t: t0, stage: s }); for (let q = 0; q < per[s]; q++) starts[p++] = t0 + span * q / per[s]; t0 += span; });
  starts[n] = 0.97;                                           // last 3%: scaffolding comes down
  return { first, n, starts, marks };
}
function clockState(b, t) {
  const tl = b.tl, m = b.mesh, before = tl.first ? m.cum[tl.first - 1] : 0;
  if (t >= 1 || !tl.n) return { settled: m.count, active: null, stage: -1 };
  let p = 0; while (p < tl.n && tl.starts[p + 1] <= t) p++;
  if (p >= tl.n) return { settled: m.count, active: null, stage: -1 };
  const idx = tl.first + p, a0 = idx ? m.cum[idx - 1] : 0;
  if (t < tl.starts[p]) return { settled: before, active: null, stage: m.stages[idx] };
  const u = (t - tl.starts[p]) / Math.max(1e-5, tl.starts[p + 1] - tl.starts[p]), e = 1 - (1 - u) * (1 - u);
  return { settled: a0, active: { first: a0, count: m.cum[idx] - a0, lift: (1 - e) * 0.9 }, stage: m.stages[idx] };
}
const scaffoldAlpha = (t) => t <= 0 || t >= 1 ? 0 : sstep(0, 0.05, t) * (1 - sstep(0.95, 1, t)) * 0.9;

// ------------------------------------------------------------------ audio (placement markers, forward playback only)
// carpentry: a soft knock of wood on wood, only for whoever stands near it, and never two on top of each other
let knockAt = 0;
function tock(b) {
  if (!quest || !b || performance.now() - knockAt < 260) return; const adv = S.mode === 'adv', d = Math.hypot(b.x - (adv ? quest.H.x : cam.tx), b.z - (adv ? quest.H.z : cam.tz)); if (d > (adv ? 13 : 30) || quest.room) return;
  knockAt = performance.now(); quest.sound.sfx('knock', d / (adv ? 13 : 30));
}

// ------------------------------------------------------------------ buildings
function siteVec(x, z) {
  const W = [1, 1, 1, 0.5, 1, 0.6, 0.6, 2], h = heightAt(x, z), hs = [h];
  for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) hs.push(heightAt(x + dx, z + dz));
  let trees = 0; for (const b of scen.blockers) if (Math.hypot(b.x - x, b.z - z) < 6) trees++;
  let open = 0, tot = 0; for (let dj = -4; dj <= 4; dj += 2) for (let di = -4; di <= 4; di += 2) { tot++; const i = Math.floor(x) + di, j = Math.floor(z) + dj; if (inb(i, j) && base[ci(i, j)] && !occ[ci(i, j)]) open++; }
  let near = Infinity; for (const b of S.buildings) near = Math.min(near, Math.hypot(b.x - x, b.z - z));
  const f = [1 - clamp((Math.max(...hs) - Math.min(...hs)) / 2, 0, 1), Math.exp(-Math.max(0, riverDist(x, z) - 3) / 7), clamp((h - 0.3) / 3.4, 0, 1), Math.min(1, trees / 4), open / tot, 1 - clamp(Math.hypot(x - road.x, z - road.z) / 50, 0, 1), near === Infinity ? 0 : Math.exp(-near / 10), h < WATER_Y ? 1 : 0];
  return new Float32Array(f.map((v, i) => v * W[i]));
}
const IDEAL = { house: [1, 0.75, 0.3, 0.4, 1, 0.7, 0.8, 0], store: [1, 0.25, 0.35, 0.1, 1, 0.8, 0.7, 0], tower: [0.7, 0.3, 1, 0.1, 1, 0.3, 0.3, 0], bridge: [0.5, 1, 0, 0.3, 0.2, 0.7, 0.6, 1],
  field: [1, 0.6, 0.1, 0, 1, 0.5, 0.5, 0], workshop: [1, 0.3, 0.3, 0.1, 1, 0.7, 0.8, 0], market: [1, 0.3, 0.3, 0, 1, 0.9, 0.8, 0], school: [1, 0.3, 0.4, 0.3, 1, 0.6, 0.7, 0], mill: [0.9, 0.8, 0.05, 0.1, 0.8, 0.5, 0.5, 0],
  shop: [1, 0.3, 0.3, 0.1, 1, 0.9, 0.9, 0], hall: [1, 0.2, 0.5, 0.2, 1, 0.7, 0.8, 0], jail: [1, 0.2, 0.3, 0.1, 1, 0.6, 0.5, 0], grave: [0.9, 0.1, 0.8, 0.7, 0.9, 0.3, 0.3, 0], post: [1, 0.2, 0.3, 0.1, 1, 1, 0.5, 0] }; for (const k in TRADES) IDEAL[k] = k === 'bath' ? [1, 0.6, 0.3, 0.3, 1, 0.6, 0.6, 0] : IDEAL.shop;
function reindexSites() {
  const sites = [];
  for (let j = 3; j <= N - 3; j += 2.5) for (let i = 3; i <= N - 3; i += 2.5) sites.push({ id: `${i}_${j}`, vec: siteVec(i, j) });
  brain.indexSites(sites);
}

function markCells(b, on) {
  const id = b.num;
  if (b.kind === 'bridge') {
    const c = Math.cos(b.fit.yaw), s = Math.sin(b.fit.yaw);
    for (const [i, j] of b.fit.cells) {
      const q = ci(i, j), dx = i + 0.5 - b.x, dz = j + 0.5 - b.z, lx = dx * c - dz * s;
      bridgeId[q] = on ? id : 0; bridgeY[q] = on ? b.fit.y + bridgeArc(clamp(lx / b.fit.L, -0.5, 0.5)) : NaN;
    }
  } else {
    for (const [i, j] of b.fit.cells) occ[ci(i, j)] = on ? id : 0;
    reserved[ci(b.fit.ent.i, b.fit.ent.j)] += on ? 1 : -1;
  }
}
function setMesh(b) {
  b.mesh?.destroy();
  b.mesh = R.mesh(buildStructure(b.kind, b.tier, b.fit));
  b.tl = timeline(b.mesh, b.tier > 1 ? 5 : 0);
}
function spawnBuilding(rec, fit, done) {
  const b = { ...rec, num: +rec.id.slice(1), x: fit.x, z: fit.z, fit, done: !!done, t: done ? 1 : 0, paused: false, scrub: false, prevT: done ? 1 : 0 };
  b.model = M.trs(b.x, fit.y, b.z, fit.yaw);
  setMesh(b);
  b.scaf = R.mesh(buildScaffold(b.kind, fit));
  b.obj = R.object().set(b.model); b.obj2 = R.object(); b.objS = R.object();
  markCells(b, true);
  S.buildings.push(b);
  for (const v of S.villagers) v.path = null;
  if (booted) { if (S.speed >= 16) S.dirtyGround = true; else refreshGround(); }
  return b;
}
function proveRoute(b) {
  if (b.kind === 'bridge') { const p = findPath(b.fit.landings[0].x, b.fit.landings[0].z, b.fit.landings[1].x, b.fit.landings[1].z); b.route = { ok: !!p && p.len < b.fit.L * 2 + 8, len: p?.len || 0 }; }
  else { const p = findPath(road.x, road.z, b.fit.ent.x, b.fit.ent.z); b.route = { ok: !!p, len: p?.len || 0 }; }
}
const NAMES = ['Aki', 'Hana', 'Ren', 'Yui', 'Sora', 'Mio', 'Kai', 'Emi', 'Taro', 'Nao', 'Riku', 'Saki', 'Jun', 'Mei', 'Haru', 'Kiko', 'Daichi', 'Aya', 'Shin', 'Nami', 'Goro', 'Rin', 'Kenta', 'Yuki', 'Masa', 'Chie', 'Toma', 'Suzu', 'Isao', 'Fumi', 'Koji', 'Mika', 'Sen', 'Tami', 'Hiro', 'Noe', 'Kazu', 'Ume', 'Yasu', 'Rei',
  'Akio', 'Botan', 'Chiyo', 'Eiji', 'Fuyu', 'Gen', 'Hide', 'Ichi', 'Jiro', 'Kana', 'Kyo', 'Mako', 'Mitsu', 'Nobu', 'Oto', 'Raku', 'Ryo', 'Sada', 'Shizu', 'Sumi', 'Tae', 'Take', 'Tatsu', 'Toki', 'Tomo', 'Tsuru', 'Uta', 'Waka', 'Yae', 'Yori', 'Yoshi', 'Zen', 'Asa', 'Iku', 'Kume', 'Matsu', 'Nui', 'Sayo', 'Tetsu', 'Kiyo'];
const ROLES = ['farmer', 'carpenter', 'mason', 'weaver', 'smith', 'merchant'];     // the last three need a discovery and a place to work (js/society.js)
// Heritable traits, each 0..1. The last two do nothing: they only drift, as a control for the selected ones.
const GENES = ['Vigor', 'Fertility', 'Strength', 'Hardiness', 'Foraging', 'Sociability', 'Neutral A', 'Neutral B'];
const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 0.87;
const randGenome = () => Float32Array.from({ length: DIM }, () => 0.5 + (Math.random() - 0.5) * 0.5);
// each gene comes from one parent or the other, then mutates a little; now and then, a lot
const childGenome = (a, b) => Float32Array.from({ length: DIM }, (_, i) => clamp((Math.random() < 0.5 ? a[i] : b[i]) + gauss() * 0.065 + (Math.random() < 0.035 ? (Math.random() - 0.5) * 0.5 : 0), 0.02, 0.98));
const ageOf = (v) => S.year - v.born;
const houseCap = (b) => (b.tier > 1 ? 7 + (soc?.knows('masonry') ? 1 : 0) : 4);
const residents = (b) => S.villagers.filter(v => v.home === b.id);
const roleFor = (v) => { const a = ageOf(v); return a < 14 ? 'child' : a > 62 ? 'elder' : (v.trade || (v.trade = soc && S.evolve ? soc.tradeFor(v) : ROLES[(Math.random() * 10 | 0) % 5 > 3 ? 2 : (Math.random() < 0.6 ? 0 : 1)])); };
const pendingAgents = [];                                  // people created before the agent system is up are initialised once it is
function flushAgents() { for (const [v, pa, pb, q] of pendingAgents.splice(0)) agents.init(v, pa, pb, q); }
// a villager is a person: name, birth year, home, trade, genome. q restores one from the store; init seeds a newborn.
function addVillager(home, atHome, q, init) {
  const taken = q ? null : new Set([...residents(home).map(o => o.name), ...(init?.avoid || [])]); let fresh = init?.name || NAMES[(Math.random() * NAMES.length) | 0];
  for (let i = 0; taken && taken.has(fresh) && i < 8; i++) fresh = NAMES[(Math.random() * NAMES.length) | 0];      // no two of a name under one roof
  const v = { id: q?.id || 'p' + S.vseq++, name: q?.name || fresh, born: q?.born ?? init?.born ?? S.year - 18 - ((Math.random() * 16) | 0), home: home.id, partner: null,
    x: atHome ? home.fit.ent.x : road.x, z: atHome ? home.fit.ent.z : road.z, yaw: 0, path: null, pi: 0, wait: atHome ? Math.random() * 3 : 0, goal: atHome ? null : { x: home.fit.ent.x, z: home.fit.ent.z }, obj: R.object(), bob: Math.random() * 6 };
  v.genome = (q && brain.getGene(q.id)) || init?.genome || randGenome(); v.gen = q?.gen ?? init?.gen ?? 0; v.clan = q?.clan || init?.clan || v.name;
  if (q?.role && ROLES.includes(q.role)) v.trade = q.role;
  pendingAgents.push([v, init?.pa, init?.pb, q]); if (agents) flushAgents();
  v.role = roleFor(v); v.mesh = figureFor(v);
  S.villagers.push(v);
  if (!q) brain.addPerson(v);
  return v;
}
const moveHome = (m, to) => { m.home = to.id; m.path = null; m.goal = { x: to.fit.ent.x, z: to.fit.ent.z }; brain.setPerson(m.id, { home: to.id }); };
function removeVillager(v, why) {
  const left = soc?.died(v);                               // what they leave, and to whom (js/society.js)
  v.obj.destroy(); S.villagers.splice(S.villagers.indexOf(v), 1);
  if (left && S.villagers.includes(left.heir)) { const h = left.heir, from = h.home; for (const m of S.villagers.filter(o => o === h || (o.home === from && (o.id === h.partner || (ageOf(o) < 16 && S.parents.some(t => t[0] === h.id && t[1] === o.id)))))) moveHome(m, left.to); }
  const mate = S.villagers.find(o => o.partner === v.id); if (mate) { mate.partner = null; mate.widowed = S.year; }
  brain.setPerson(v.id, { alive: 0, died: S.year }); agents?.retire(v); if (S.selectedP === v) { S.selectedP = null; renderInspector(true); }
  if (why) chronicle(why);
}
const syncResidents = () => brain.syncTriples([...S.villagers.map(v => [v.id, 'lives_in', v.home]), ...S.parents.map(t => [t[0], 'parent_of', t[1]]), ...S.villagers.filter(v => v.partner && v.id < v.partner).map(v => [v.id, 'partner_of', v.partner])]);
let agents = null, soc = null;                            // created below, once their helpers exist
function chronicle(text, loud) {
  S.chronicle.unshift({ year: S.year, text }); if (S.chronicle.length > 80) S.chronicle.pop();
  if (loud || S.speed <= 4) brain.addEvent(S.year, text);              // at high speed only the milestones go into the graph
  if (loud) toast(`Year ${S.year}: ${text}`);
  if (!ledger.hidden) renderLedger();
}
function completeBuilding(b, silent) {
  b.done = true; b.t = 1; b.prevT = 1;
  brain.setBuilding(b.id, { done: 1, tier: b.tier });
  if (b.kind === 'house' && booted && residents(b).length === 0 && b.tier === 1) { const v = addVillager(b, false); if (S.evolve) { const w = addVillager(b, false); v.partner = w.id; w.partner = v.id; chronicle(`${v.name} and ${w.name} settled in a new house`); } syncResidents(); }
  if (S.speed >= 16) S.dirtyRoads = true; else layRoads();
  if (!silent) { tock(b); toast(`${KIT[b.kind].tierName[b.tier - 1]} finished`); }
  checkGoal(); if (S.speed < 16) { persist(); refreshMarks(); } if (S.selected === b) renderInspector(true);
}
const afford = (cost) => Object.entries(cost).every(([k, v]) => S.res[k] >= v);
const pay = (cost, sign = -1) => { for (const [k, v] of Object.entries(cost)) S.res[k] = Math.max(0, S.res[k] + sign * v); renderRes(); };

function startBuilding(kind, fit) {
  const cost = KIT[kind].cost[0]; if (!fit.ok || !afford(cost)) return null;
  if (town.guest?.()) return null;                          // (in a valley somebody else keeps, only what is asked of him is raised: js/company.js)
  pay(cost);
  const vec = siteVec(fit.x, fit.z);
  const b = spawnBuilding({ id: 'b' + S.seq++, kind, tier: 1, yawStep: fit.yawStep, built: S.year }, fit, false);
  brain.addBuilding({ id: b.id, kind, tier: 1, x: b.x, z: b.z, yaw: b.yawStep, done: false, built: S.year }, vec);
  if (reduceMotion.matches) completeBuilding(b);
  if (S.speed >= 16) S.dirtySites = true; else { reindexSites(); persist(); }
  return b;
}
function placeGhost() {
  const g = S.ghost; if (!g || !g.fit.ok) return null;
  if (!afford(KIT[g.kind].cost[0])) { toast('Not enough materials'); return null; }
  if (town.wish(g.kind, g.fit)) { pay(KIT[g.kind].cost[0]); S.ghost = null; setTool('select'); return null; }
  const b = startBuilding(g.kind, g.fit);
  S.ghost = null; setTool('select'); if (!b) return null; select(b); tock(b);
  return b;
}
function upgrade(b) {
  const k = KIT[b.kind]; if (!b.done || b.tier >= k.tiers) return;
  const cost = k.cost[b.tier]; if (!afford(cost)) { toast('Not enough materials'); return; } if (town.ask?.('up', b.num)) { pay(cost); return; }
  pay(cost);
  b.tier++; b.done = false; b.t = 0; b.prevT = 0; b.paused = false;
  setMesh(b);                                  // tier-1 parts sort first and stay drawn; only new parts animate in
  brain.setBuilding(b.id, { tier: b.tier, done: 0 });
  if (reduceMotion.matches) completeBuilding(b);
  renderInspector(true); persist();
}
function demolish(b, lost) {
  if (!lost && town.ask?.('raze', b.num)) return;
  const k = KIT[b.kind], firstBuild = !b.done && b.tier === 1;
  const back = {}; for (let t = 0; t < b.tier; t++) for (const [r, v] of Object.entries(k.cost[t])) back[r] = (back[r] || 0) + Math.floor(v * (firstBuild ? 1 : 0.5));
  if (!lost) pay(back, 1);
  markCells(b, false);
  b.mesh.destroy(); b.scaf.destroy(); b.obj.destroy(); b.obj2.destroy(); b.objS.destroy();
  S.buildings.splice(S.buildings.indexOf(b), 1); refreshGround();
  for (const v of S.villagers.filter(v => v.home === b.id)) removeVillager(v, `${v.name} left the valley`);
  for (const v of S.villagers) v.path = null;
  brain.removeBuilding(b.id); syncResidents(); reindexSites(); layRoads();
  for (const x of S.buildings) if (x.done) proveRoute(x);
  select(null); persist(); renderRes(); toast(firstBuild ? 'Build cancelled, materials returned' : 'Demolished, half the materials returned');
}

// The town as other travellers see it (js/company.js): what stands, and ways to make it stand as somebody else has it, without a price and without a word
const town = {
  list: () => S.buildings,
  wish: (kind, fit) => !!town.ask?.('new', kind, +fit.x.toFixed(1), +fit.z.toFixed(1), fit.yawStep),
  raise: (r) => { const id = 'b' + r.num, fit = fitSite(r.kind, r.x, r.z, r.yaw), b = spawnBuilding({ id, kind: r.kind, tier: r.tier, yawStep: r.yaw, built: S.year }, fit, r.done); S.seq = Math.max(S.seq, r.num + 1); brain.addBuilding({ id, kind: r.kind, tier: r.tier, x: b.x, z: b.z, yaw: r.yaw, done: r.done, built: S.year }, siteVec(b.x, b.z)); if (r.done && r.kind === 'house' && booted) addVillager(b, false); if (r.done) proveRoute(b); return b; },
  fresh: (kind, x, z, yaw) => { const fit = fitSite(kind, x, z, yaw); if (!fit.ok) return null; const b = town.raise({ num: S.seq, kind, tier: 1, x, z, yaw, done: false }); town.settle(); return b; },
  grow: (b, tier, done) => { if (tier !== b.tier) { b.tier = tier; b.done = false; b.t = b.prevT = 0; b.paused = false; setMesh(b); brain.setBuilding(b.id, { tier, done: 0 }); } if (done && !b.done) completeBuilding(b, true); },
  raze: (b) => { markCells(b, false); b.mesh.destroy(); b.scaf.destroy(); b.obj.destroy(); b.obj2.destroy(); b.objS.destroy(); S.buildings.splice(S.buildings.indexOf(b), 1); for (const v of S.villagers.filter(v => v.home === b.id)) removeVillager(v); for (const v of S.villagers) v.path = null; brain.removeBuilding(b.id); if (S.selected === b) select(null); },
  settle: () => { refreshGround(); syncResidents(); reindexSites(); layRoads(); refreshMarks(); renderRes(); persist(); },
};

// ------------------------------------------------------------------ advisor (RuVector HNSW over site vectors)
function suggest(kind, want = 3) {
  const q = new Float32Array(DIM), W = [1, 1, 1, 0.5, 1, 0.6, 0.6, 2];
  IDEAL[kind].forEach((v, i) => q[i] = v * W[i]);
  const taste = brain.taste(kind, q);
  if (taste) for (let i = 0; i < DIM; i++) q[i] = q[i] * 0.65 + taste.mean[i] * 0.35;   // lean towards where this player has built before
  const out = [];
  for (const r of brain.nearestSites(q, want > 3 ? 240 : 48)) {   // the council looks further afield than the player's three stars
    const [x, z] = r.id.split('_').map(Number); let best = null;
    for (let y = 0; y < 8; y++) { const f = fitSite(kind, x, z, y); if (f.ok && (!best || (kind === 'bridge' && f.L < best.L))) { best = f; if (kind !== 'bridge') break; } }
    if (!best || out.some(o => Math.hypot(o.fit.x - best.x, o.fit.z - best.z) < 8)) continue;
    out.push({ fit: best, match: Math.round(100 * Math.exp(-r.score * 0.8)) });
    if (out.length >= want) break;
  }
  S.lastTaste = taste ? taste.n : 0;
  return out;
}
function refreshMarks() {
  const box = $('#marks'); box.innerHTML = ''; S.marks = [];
  S.spots = []; S.wood = null; if (!S.advisor || S.tool === 'select' || S.tool === 'clear' || !ground) { renderLedger(); return; }
  S.spots = ground.spots(S.tool, innerWidth < 520 ? 3 : 5); if (S.spots.length < 2 && S.tool !== 'bridge') S.wood = ground.wooded(S.tool);
  const mark = (p, n, html, label, go) => { const el = document.createElement('button'); el.className = 'glass mark' + (n ? '' : ' best'); el.innerHTML = html; el.setAttribute('aria-label', label); el.onclick = go; box.appendChild(el); S.marks.push({ el, p }); };
  S.spots.forEach((s, i) => mark([s.fit.x, s.fit.y + 2.4, s.fit.z], i, `<b class="num">${i + 1}</b><span class="num">${s.pct}%</span>`, `Place ${i + 1}, ${s.pct}% suited: ${s.name}, ${s.why.join(', ')}. Plan it here.`, () => pickSpot(i)));
  if (S.wood) mark([S.wood.x, S.wood.fit.y + 2.4, S.wood.z], 9, `${ico('axe')}<span class="num">${S.wood.trees.length}</span>`, `Fell ${S.wood.trees.length} trees to make room here`, () => act('fell'));
  if (S.spots[0]) S.pan = { x: S.spots[0].fit.x, z: S.spots[0].fit.z, far: 36 };
  renderLedger();
}

// ------------------------------------------------------------------ ghost + selection
let ghostMesh = null, ghostKey = '';
const objGhost = R.object();
let plotRing = null; const objPlot = R.object(); objPlot.set(null, null, 0.9); function drawPlot(q) { const key = `${q.x.toFixed(1)}/${q.z.toFixed(1)}/${q.r}`; if (plotRing?.key === key) return; plotRing?.mesh.destroy(); const mb = new MB(), n = 64, at = (a, r) => { const x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; return [x, Math.max(heightAt(x, z), WATER_Y) + 0.22, z]; }; mb.sw = -1.25; for (let i = 0; i < n; i++) { if (i % 4 === 3) continue; const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; mb.quad(at(a, q.r), at(b, q.r), at(b, q.r + 0.28), at(a, q.r + 0.28), [1.0, 0.86, 0.48]); } plotRing = { key, mesh: R.mesh(mb.finish()) }; }
function pickSpot(i) { const s = S.spots[i]; if (!s) return; setGhost(s.fit.x, s.fit.z, s.fit.yawStep, true); S.pan = { x: s.fit.x, z: s.fit.z }; }
function setGhost(x, z, yawStep, pinned) {
  const kind = S.tool; if (kind === 'select' || kind === 'clear') return;
  x = Math.round(x * 2) / 2; z = Math.round(z * 2) / 2;
  const fit = fitSite(kind, x, z, yawStep);
  S.ghost = { kind, yawStep, fit, pinned, px: x, pz: z };
  const key = kind + '|' + [fit.pd, fit.drop, fit.L, fit.dA, fit.dB].map(v => v?.toFixed(2)).join();
  if (key !== ghostKey) { ghostMesh?.destroy(); ghostMesh = R.mesh(buildStructure(kind, 1, fit)); ghostKey = key; }
  objGhost.set(M.trs(fit.x, fit.y, fit.z, fit.yaw), fit.ok ? [0.5, 1, 0.6, 0.5] : [1, 0.32, 0.26, 0.6], 0.62);
  if (pinned) { S.selected = null; renderInspector(true); }
}
function select(b) { S.selected = b; if (b) { S.ghost = null; S.selectedP = null; } highlight(); renderInspector(true); }
function highlight() { for (const b of S.buildings) b.obj.set(b.model, b === S.selected ? [1, 0.93, 0.7, 0.14] : null); }
function refreshTools() { document.querySelectorAll('#tools [data-tool]').forEach(b => { b.hidden = !soc.unlocked(b.dataset.tool); }); $('#res [data-r=mon]').parentElement.hidden = !(S.evolve || S.res.mon > 0); }     // what the village does not yet know how to build is not offered
function treeGone(x, z, gone) {
    let b; if (gone) { let bd = 0.9; for (const q of scen.blockers) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd && !q.rr) { bd = d; b = q; } } if (!b) return; scen.blockers.splice(scen.blockers.indexOf(b), 1); felled.push(b); } else { b = felled.find(q => Math.hypot(q.x - x, q.z - z) < 0.9); if (!b) return; felled.splice(felled.indexOf(b), 1); scen.blockers.push(b); }
    for (let j = Math.floor(b.z - b.r); j <= Math.floor(b.z + b.r); j++) for (let i = Math.floor(b.x - b.r); i <= Math.floor(b.x + b.r); i++) { if (!inb(i, j)) continue; const c = ci(i, j); if (!gone) { tree[c] = 1; base[c] = 0; continue; } if (scen.blockers.some(q => Math.abs(q.x - i - 0.5) < q.r + 0.6 && Math.abs(q.z - j - 0.5) < q.r + 0.6)) continue; tree[c] = 0; const h = heightAt(i + 0.5, j + 0.5), sl = Math.max(Math.abs(h - heightAt(i + 1.5, j + 0.5)), Math.abs(h - heightAt(i - 0.5, j + 0.5)), Math.abs(h - heightAt(i + 0.5, j + 1.5)), Math.abs(h - heightAt(i + 0.5, j - 0.5))); base[c] = h > WATER_Y + 0.14 && sl < 0.8 ? 1 : 0; }
    clearTimeout(shadeSoon); shadeSoon = setTimeout(() => { if (!leaving) rebuildAO(); }, 60);
}
// where to build, and making room for it (js/ground.js)
ground = createGround({ S, N, KIT, fitSite, suggest, heightAt, riverDist, riverX, road, findPath, toast, chronicle, persist: () => persist(), renderRes: () => renderRes(), flora, treeGone, knows: (id) => !!soc?.knows(id), wilds: () => quest?.wilds, built: (x, z) => !!occ[ci(Math.floor(x), Math.floor(z))] || !!roadCell[ci(Math.floor(x), Math.floor(z))],
  changed: () => { clearTimeout(groundSoon); groundSoon = setTimeout(() => { if (leaving) return; refreshGround(); reindexSites(); if (S.mode !== 'adv') refreshMarks(); }, 120); }, start: startBuilding, can: () => !!quest?.talk?.can?.(), write: (...a2) => quest.talk.write(...a2), sound: (x, z, name) => { if (x == null || !quest) return; const d = S.mode === 'adv' ? Math.hypot(quest.H.x - x, quest.H.z - z) : cam.dist * 0.5; if (d < 34) quest.sound.sfx(name, 0.6); } });
function setTool(t) {
  S.tool = t; S.ghost = null; S.plot = null; S.say = null; if (t !== 'select') { S.selected = null; S.selectedP = null; }
  document.querySelectorAll('#tools [data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === t));
  highlight(); refreshMarks(); renderInspector(true);
  if (t === 'clear') toast('Tap a wood to see what felling it would give.'); else if (t !== 'select' && !S.spots?.length) toast('Tap the ground to plan it.');
}

// ------------------------------------------------------------------ HUD
const insp = $('#insp');
let inspSize = [0, 0];
// Small news comes as a slip of paper under the map, one at a time: the rest wait their turn out of sight, and a small "+2" on the slip says how many.
// A slip is up for as long as it takes to read, and for less while others wait. The same news twice is told once. A warning goes to the front and cuts the one that is up short.
// Five may wait; beyond that the oldest small news is let go, and so is any that has waited so long that it is no longer news. (Those that wait are in the page already, hidden, so that what has been said can be read from it.)
const slips = { now: null, wait: [], t: 0, busy: false };
const slipRead = (s) => Math.max(2400, Math.min(9000, 1200 + s.text.length * 48)), slipBrisk = (s) => Math.max(1800, Math.min(5200, 900 + s.text.length * 34));
function slipMark() { if (slips.now) slips.now.el.dataset.more = slips.wait.length ? '+' + slips.wait.length : ''; }
function slipPlan(most) {                                              // how much longer the one that is up stays: never less than a moment more, however many wait
  const s = slips.now; if (!s) return; let left = s.at + (slips.wait.length ? slipBrisk(s) : slipRead(s)) - performance.now(); if (most !== undefined) left = Math.min(left, most);
  clearTimeout(slips.t); slips.t = setTimeout(slipLeave, Math.max(450, left)); slipMark();
}
function slipLeave() { const s = slips.now; if (!s) return; slips.now = null; slips.busy = true; s.el.classList.remove('on'); clearTimeout(slips.t); slips.t = setTimeout(() => { slips.busy = false; s.el.remove(); slipNext(); }, 240); }      // busy: the old one is still fading; the next comes when it has gone, so that the two never push each other about
function slipNext() {
  if (slips.now) return; if (document.body.classList.contains('music') && slips.wait.length) { clearTimeout(slips.t); slips.t = setTimeout(slipNext, 700); return; }      // a piece is being played: the news waits for the end of it
  let s; while ((s = slips.wait.shift())) { if (s.kind === 'warn' || performance.now() - s.born < 45000) break; s.el.remove(); }
  if (!s) return; slips.now = s; s.at = performance.now(); s.el.hidden = false; requestAnimationFrame(() => s.el.classList.add('on')); slipPlan();
}
function toast(msg, kind) {
  const box = $('#toast'), text = String(msg); if (!box || !text) return;
  if (slips.now && slips.now.text === text) { if (!slips.wait.length) slips.now.at = performance.now(); return slipPlan(); }
  if (slips.wait.some(s => s.text === text)) return;
  const el = document.createElement('div'), s = { el, text, kind, born: performance.now(), at: 0 }; el.className = 'glass slip' + (kind ? ' ' + kind : ''); el.textContent = text; el.hidden = true; box.append(el);
  if (kind === 'warn') { const i = slips.wait.findIndex(w => w.kind !== 'warn'); slips.wait.splice(i < 0 ? slips.wait.length : i, 0, s); } else slips.wait.push(s);
  while (slips.wait.length > 5) { const i = slips.wait.findIndex(w => w.kind !== 'warn'), [gone] = slips.wait.splice(i < 0 ? 0 : i, 1); gone.el.remove(); }
  if (slips.now) slipPlan(kind === 'warn' && slips.now.kind !== 'warn' ? 700 : undefined); else if (!slips.busy) slipNext();
}
function renderRes() {
  for (const k of ['rice', 'wood', 'stone', 'mon']) $(`[data-r=${k}]`).textContent = Math.round(S.res[k]);
  $('[data-r=pop]').textContent = S.villagers.length;
  if (S.ghost?.pinned || S.selected || S.selectedP) renderInspector(false);
}
const costHTML = (cost) => `<div class="cost" aria-label="Cost">${Object.entries(cost).map(([k, v]) => `<span class="${S.res[k] < v ? 'lack' : ''}">${ico(k)}<b class="num">${v}</b></span>`).join('')}</div>`;
const GOALS = [
  ['Raise the first house', () => S.buildings.some(b => b.kind === 'house' && b.done && b.id !== 'b0')],
  ['Span the river with a bridge', () => S.buildings.some(b => b.kind === 'bridge' && b.done)],
  ['Upgrade a house to two tiers', () => S.buildings.some(b => b.kind === 'house' && b.tier > 1 && b.done)],
  ['Raise a watchtower on high ground', () => S.buildings.some(b => b.kind === 'tower' && b.done)],
  ['The hamlet is thriving', () => false],
];
function checkGoal() {
  while (S.goal < GOALS.length - 1 && GOALS[S.goal][1]()) S.goal++;
  $('#goal span').textContent = S.evolve ? `Evolving · ${S.villagers.length} people · ${S.buildings.length} buildings` : GOALS[S.goal][0];
}

let inspKey = '';
function renderInspector(force) {
  const g = S.ghost?.pinned ? S.ghost : null, b = S.selected, pv = !g && !b ? S.selectedP : null;
  const plot = !g && !b && !pv && S.tool === 'clear' && S.plot, list = !g && !b && !pv && !plot && S.advisor && S.tool !== 'select' && S.tool !== 'clear' && (S.spots?.length || S.wood);
  if (!g && !b && !pv && !plot && !list) { insp.hidden = true; inspKey = ''; return; }
  let html = '';
  if (plot) { drawPlot(plot);
    const q = ground.look(plot.x, plot.z, plot.r), busy = ground.jobs.length;
    html = `<h2>Clear this wood</h2><div class="sub">${q.name}, ${plot.r * 2} paces across</div><div class="line">${ico('axe')}<span>${q.n ? `${q.n} ${q.n === 1 ? 'tree' : 'trees'}: about ${q.wood} wood, and ${q.time} for three pairs of hands.` : 'Nothing here to fell.'}</span></div>` + (busy ? `<div class="line">${ico('pop')}<span>The axes are out elsewhere. This waits its turn.</span></div>` : '') +
      `<div class="row"><button class="btn sm" data-act="less" aria-label="Smaller" ${plot.r <= 3 ? 'disabled' : ''}>\u2212</button><button class="btn sm" data-act="more" aria-label="Larger" ${plot.r >= 13 ? 'disabled' : ''}>+</button><button class="btn pri" data-act="axes" ${q.n ? '' : 'disabled'}>Fell them</button>${q.grown ? '<button class="btn" data-act="grow">Let it grow back</button>' : ''}<button class="btn sm" data-act="cancel" aria-label="Close">${ico('no')}</button></div>`;
  } else if (list) {
    const k = KIT[S.tool], cost = k.cost[0], can = afford(cost) && soc.unlocked(S.tool);
    html = `<h2>Best places for a ${ground.HALL[S.tool]}</h2>${S.say ? `<p class="said">\u201c${S.say.text}\u201d <i>the headman</i></p>` : ''}<ol class="spots">` + S.spots.map((s, i) => `<li><button data-spot="${i}" class="${S.say ? (S.say.k === i ? 'on' : '') : i ? '' : 'on'}"><b class="num">${i + 1}</b><span><b>${s.name}</b>${s.why.join(', ')}</span><em class="num">${s.pct}%</em></button></li>`).join('') + `</ol>` + (S.wood ? `<div class="line">${ico('axe')}<span>${S.spots.length ? 'Little open ground is left.' : 'There is no open ground left for one.'} ${S.wood.name}, ${S.wood.trees.length} trees could come down for it.</span></div>` : '') +
      `<div class="row">${S.spots.length ? `<button class="btn pri" data-act="here" ${can ? '' : 'disabled'}>${can ? `Build at ${(S.say?.k ?? 0) + 1}` : 'Not enough yet'}</button>` : ''}${S.wood ? '<button class="btn" data-act="fell">Clear and build</button>' : ''}${quest?.talk?.can?.() && S.spots.length > 1 && !S.say ? `<button class="btn" data-act="ask" ${S.asking ? 'disabled' : ''}>${S.asking ? 'He is thinking\u2026' : 'Ask the headman'}</button>` : ''}<button class="btn sm" data-act="cancel" aria-label="Close the list">${ico('no')}</button></div>`;
  } else if (pv) {
    const d = agents.describe(pv), nm = (id) => S.villagers.find(o => o.id === id)?.name, bar = (label, val) => `<div class="trait need"><span>${label}</span><i><u style="width:${Math.round(val * 100)}%"></u></i></div>`;
    const ties = [pv.partner && `partner ${nm(pv.partner)}`, pv.friend && nm(pv.friend) && `friend ${nm(pv.friend)}`, pv.mentor && nm(pv.mentor) && `mentor ${nm(pv.mentor)}`, agents.leaderOf() === pv && 'leads the council'].filter(Boolean).join(' · ');
    html = `<h2>${pv.name}, ${ageOf(pv)}</h2><div class="sub">${pv.role} · generation ${pv.gen} · ${pv.clan} line${ties ? ' · ' + ties : ''}</div>` +
      `<div class="line">${ico('pop')}<span>${d.now}</span></div>` +
      `<div class="traits" style="margin-top:8px">${bar('Hunger', pv.needs.hunger)}${bar('Tiredness', pv.needs.rest)}${bar('Loneliness', pv.needs.social)}${bar('Restlessness', pv.needs.purpose)}</div>` +
      `<div class="line">${ico('star')}<span>Sees itself as best at ${d.best.toLowerCase()}, weakest at ${d.worst.toLowerCase()}. Self-knowledge ${Math.round(d.acc * 100)}%, wellbeing ${Math.round(d.well * 100)}%.</span></div>` +
      `<div class="line">${ico('evo')}<span>${d.harness}. ${d.record}.${d.last ? ' Last: ' + d.last + '.' : ''}</span></div>` + soc.personHTML(pv, ico) + civic.personHTML(pv, ico);
  } else if (g) {
    const k = KIT[g.kind], cost = k.cost[0], can = g.fit.ok && afford(cost) && soc.unlocked(g.kind);
    html = `<h2>Plan: ${k.tierName[0]}</h2>${costHTML(cost)}` +
      (g.fit.ok ? `<div class="line ok">${ico('ok')}<span>${g.fit.note}</span></div>` : g.fit.reasons.map(r => `<div class="line bad">${ico('no')}<span>${r}</span></div>`).join('')) +
      (g.fit.ok && !afford(cost) ? `<div class="line bad">${ico('no')}<span>Not enough materials yet</span></div>` : '') +
      `<div class="row"><button class="btn sm" data-act="rot" aria-label="Rotate 45 degrees">${ico('rot')}</button><button class="btn pri" data-act="build" ${can ? '' : 'disabled'}>Build</button><button class="btn sm" data-act="cancel" aria-label="Cancel plan">${ico('no')}</button></div>`;
  } else {
    const k = KIT[b.kind];
    html = `<h2>${k.tierName[b.tier - 1]}</h2><div class="sub">Tier ${b.tier} of ${k.tiers}${b.done ? '' : b.tier > 1 ? ' · upgrading' : ' · under construction'}</div>`;
    if (!b.done) {
      html += `<div class="clockrow"><label for="bc"><span>Build clock · <b id="stg">…</b></span><b class="num" id="pct">0%</b></label><input id="bc" type="range" min="0" max="1000" value="${Math.round(b.t * 1000)}" aria-label="Build clock. Drag to seek."></div>` +
        `<div class="row"><button class="btn sm" data-act="pause" aria-label="${b.paused ? 'Resume' : 'Pause'} construction">${ico(b.paused ? 'play' : 'pause')}</button><button class="btn" data-act="demo">${b.tier > 1 ? 'Demolish' : 'Cancel build'}</button></div>`;
    } else {
      const r = b.route;
      if (b.kind === 'house') { const rs = residents(b); html += `<div class="line">${ico('pop')}<span>${rs.length ? rs.map(v => `<button class="who" data-who="${v.id}">${v.name} ${ageOf(v)}</button>`).join(' ') : 'Nobody lives here yet'} <i style="opacity:.75">(${rs.length}/${houseCap(b)})</i></span></div>` + soc.houseHTML(b, ico); }
      html += civic.houseHTML(b, ico);
      if (r) html += b.kind === 'bridge'
        ? `<div class="line ${r.ok ? 'ok' : 'bad'}">${ico(r.ok ? 'ok' : 'no')}<span>${r.ok ? `Deck is walkable bank to bank (${Math.round(r.len)} m)` : 'Deck does not connect both banks'}</span></div>`
        : `<div class="line ${r.ok ? 'ok' : 'bad'}">${ico(r.ok ? 'ok' : 'no')}<span>${r.ok ? `Door reachable from the road (${Math.round(r.len)} m walk)` : 'No walking route from the road to this door'}</span></div>`;
      if (b.tier < k.tiers) {
        const cost = k.cost[b.tier];
        html += `<div class="up"><div class="tiers"><i>Tier ${b.tier}</i> → Tier ${b.tier + 1} · ${k.tierName[b.tier]}</div><p>${k.change[b.tier]}</p>${costHTML(cost)}</div>` +
          `<div class="row"><button class="btn pri" data-act="up" ${afford(cost) ? '' : 'disabled'}>Upgrade</button><button class="btn" data-act="demo">Demolish</button></div>`;
      } else html += `<div class="line">${ico('ok')}<span>${k.tiers > 1 ? 'Fully upgraded' : 'No further upgrades'}</span></div><div class="row"><button class="btn" data-act="demo">Demolish</button></div>`;
    }
  }
  if (!force && html === inspKey) return;
  const act = document.activeElement?.closest?.('#insp') ? document.activeElement.dataset.act || document.activeElement.id : null;
  inspKey = html; insp.innerHTML = html; insp.hidden = false; $('#toast').classList.remove('on');
  inspSize = [insp.offsetWidth, insp.offsetHeight];
  if (act) (insp.querySelector(`[data-act="${act}"]:not(:disabled)`) || insp.querySelector('#' + act) || insp.querySelector('button:not(:disabled), input'))?.focus();
  const bc = $('#bc');
  if (bc) {
    bc.oninput = () => { const x = S.selected; if (!x) return; x.scrub = true; x.t = Math.min(0.999, bc.value / 1000); x.prevT = x.t; };
    bc.onchange = bc.onpointerup = bc.onkeyup = () => { if (S.selected) S.selected.scrub = false; };
  }
}
insp.addEventListener('click', (e) => {
  const spot = e.target.closest('[data-spot]')?.dataset.spot; if (spot != null) return pickSpot(+spot); const who = e.target.closest('[data-who]')?.dataset.who; if (who) { const v = S.villagers.find(o => o.id === who); if (v) selectPerson(v); return; }
  const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return;
  act(a);
});
function act(a) {
  const g = S.ghost, b = S.selected, P = S.plot, W = S.wood;
  if (a === 'here') { const s = S.spots[S.say?.k ?? 0]; if (s) { setGhost(s.fit.x, s.fit.z, s.fit.yawStep, true); placeGhost(); } }
  else if (a === 'fell' && W) { ground.clear(W.x, W.z, W.r, { kind: S.tool, x: W.fit.x, z: W.fit.z, yaw: W.fit.yawStep }); setTool('select'); }
  else if (a === 'ask') { const L = S.spots, kind = S.tool; S.asking = true; renderInspector(true); ground.ask(kind, L, W).then(r => { S.asking = false; if (S.tool !== kind || S.spots !== L) return; if (r) { S.say = { k: r.k, text: r.say.replace(/&/g, '&amp;') }; S.pan = { x: L[r.k].fit.x, z: L[r.k].fit.z }; } else toast('The headman has nothing to add just now.'); renderInspector(true); }); }
  else if ((a === 'less' || a === 'more') && P) { P.r = clamp(P.r + (a === 'more' ? 1.5 : -1.5), 3, 13.5); renderInspector(true); }
  else if (a === 'axes' && P) { if (ground.clear(P.x, P.z, P.r)) { S.plot = null; renderInspector(true); } }
  else if (a === 'grow' && P) { ground.grow(P.x, P.z, P.r); renderInspector(true); }
  else if (a === 'cancel' && (P || !g)) { S.plot = null; if (S.tool === 'clear') renderInspector(true); else setTool('select'); }
  else if (a === 'rot' && g) setGhost(g.px, g.pz, (g.yawStep + 1) % 8, true);
  else if (a === 'build') placeGhost();
  else if (a === 'cancel') { S.ghost = null; renderInspector(true); }
  else if (a === 'up' && b) upgrade(b);
  else if (a === 'demo' && b) demolish(b);
  else if (a === 'pause' && b) { b.paused = !b.paused; renderInspector(true); }
}
$('#tools').addEventListener('click', (e) => { const t = e.target.closest('[data-tool]'); if (t) setTool(t.dataset.tool); });
$('#b-adv').onclick = (e) => { S.advisor = !S.advisor; e.currentTarget.setAttribute('aria-pressed', S.advisor); refreshMarks(); if (S.advisor && S.tool === 'select') toast('Pick a building to see suggested sites'); };
// ---- time. One sun for everybody: a day is ten minutes (five or twenty, if the player likes), its nights a little shorter than its days; a season is three days; a village year passes in half a day.
// Seen from above, 4x and more is a time-lapse: the light holds still, days are not shown, and it is the years that go by, one round of the seasons to each.
const PACES = [5, 10, 20], LAPSE = { 4: 40, 16: 8, 64: 0.5 }; let paceAt = 1; try { const v = PACES.indexOf(+localStorage.getItem('kawabe-pace')); if (v >= 0) paceAt = v; } catch { /* the usual, then */ }
const daySecs = () => PACES[paceAt] * 60, lapsing = () => S.mode !== 'adv' && S.evolve && S.speed > 1;
$('#b-speed').onclick = (e) => { S.speed = { 1: 4, 4: 16, 16: 64, 64: 1 }[S.speed]; toast({ 1: 'Time runs as it does on foot', 4: 'Time-lapse: a year every 40 seconds', 16: 'Time-lapse: a year every 8 seconds', 64: 'Time-lapse: two years a second' }[S.speed]); e.currentTarget.setAttribute('aria-pressed', S.speed > 1); e.currentTarget.querySelector('b').textContent = S.speed + '×'; };
$('#b-dusk').onclick = (e) => {                             // auto cycle, or hold a time of day
  S.light = { auto: 'day', day: 'dusk', dusk: 'night', night: 'auto' }[S.light];
  e.currentTarget.setAttribute('aria-pressed', S.light !== 'auto'); e.currentTarget.querySelector('b').textContent = { auto: 'A', day: 'D', dusk: 'E', night: 'N' }[S.light];
  toast({ auto: 'Day and night cycle on', day: 'Holding midday', dusk: 'Holding evening', night: 'Holding night' }[S.light]);
};
const ledger = $('#ledger'); ledger.addEventListener('click', (e) => { const st = e.target.closest('[data-steer]')?.dataset.steer, fd = e.target.closest('[data-fund]')?.dataset.fund; if (st && soc.steer(st)) { toast('They turn to it.'); renderLedger(); persist(); } else if (fd) { const H = quest?.H, n = +fd; if (!H || H.mon < n) return toast(`You have ${H ? H.mon : 0} mon.`); H.mon -= n; soc.fund(n); quest.sound.sfx('coin'); toast(`Paper, lamp oil and a hot supper for whoever is working on it: ${n} mon.`); renderLedger(); persist(); } });
const toggleLedger = (on) => { ledger.hidden = !on; $('#b-ledger').setAttribute('aria-pressed', on); $('#b-ledger').setAttribute('aria-expanded', on); if (on) renderLedger(); };
$('#b-ledger').onclick = () => toggleLedger(ledger.hidden); $('#b-ledger-x').onclick = () => toggleLedger(false);
// Evolution readout. Trait meters share one 0..1 scale; the tick marks where the founders stood.
// Trends are small multiples, one measure per panel, so no panel needs a second axis or a legend.
function spark(title, vals, fmt) {
  if (vals.length < 2) return '';
  const w = 132, h = 30, lo = Math.min(...vals), hi = Math.max(...vals), sp = hi - lo || 1, last = vals[vals.length - 1];
  const pts = vals.map((v, i) => `${(i / (vals.length - 1) * (w - 6) + 3).toFixed(1)},${(h - 4 - (v - lo) / sp * (h - 8)).toFixed(1)}`).join(' ');
  return `<figure class="spark"><figcaption><span>${title}</span><b class="num">${fmt(last)}</b></figcaption><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}: from ${fmt(vals[0])} to ${fmt(last)}, range ${fmt(lo)} to ${fmt(hi)}"><title>${title}: ${fmt(vals[0])} → ${fmt(last)} (low ${fmt(lo)}, high ${fmt(hi)})</title><polyline points="${pts}"/><circle cx="${w - 3}" cy="${(h - 4 - (last - lo) / sp * (h - 8)).toFixed(1)}" r="2.5"/></svg></figure>`;
}
function evoHTML() {
  const pop = S.villagers, n = pop.length || 1, H = S.hist, first = H[0]?.g;
  const mean = GENES.map((_, i) => pop.reduce((a, v) => a + v.genome[i], 0) / n);
  let html = `<h3>Evolution</h3><dl><dt>Year</dt><dd>${S.year} · ${ERAS[S.era]}</dd>` +
    `<dt>People</dt><dd>${pop.length} (${pop.filter(v => v.role === 'child').length} children, ${pop.filter(v => v.role === 'elder').length} elders)</dd>` +
    `<dt>Generation</dt><dd>${pop.reduce((a, v) => Math.max(a, v.gen), 0)}</dd>` +
    `<dt>Lineages alive</dt><dd>${new Set(pop.map(v => v.clan)).size}</dd>` +
    `<dt>Last year</dt><dd>${S.frost > 0.9 ? 'great frost' : S.frost > 0.4 ? 'hard winter' : 'mild winter'}, ${S.harvest < 0.6 ? 'failed harvest' : S.harvest > 1.05 ? 'rich harvest' : 'fair harvest'}</dd>` +
    `<dt>Paths</dt><dd>${S.roads.length} routes, ${S.lamps || 0} lanterns</dd><dt>Remembered sites</dt><dd>${brain.expCount()} outcomes in rvlite</dd></dl>`;
  html += `<h3>Mean traits (tick = founders)</h3><div class="traits">` + GENES.map((g, i) => {
    const d = first ? mean[i] - first[i] : 0;
    return `<div class="trait"><span>${g}</span><i><u style="width:${(mean[i] * 100).toFixed(0)}%"></u>${first ? `<s style="left:${(first[i] * 100).toFixed(0)}%"></s>` : ''}</i><b class="num">${mean[i].toFixed(2)}${first && Math.abs(d) >= 0.005 ? ` <em>${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}</em>` : ''}</b></div>`;
  }).join('') + `</div>`;
  const cult = agents.culture(), lead = agents.leaderOf(), ex = agents.exemplars.map(id => pop.find(v => v.id === id)?.name).filter(Boolean);
  html += `<h3>Agents · Darwin Mode</h3><dl>` +
    `<dt>Harness trials</dt><dd>${agents.trials} run, ${agents.wins} promoted${agents.trials ? ` (${Math.round(agents.wins / agents.trials * 100)}%)` : ''}</dd>` +
    `<dt>Mean wellbeing</dt><dd>${Math.round((agents.meanWell || 0) * 100)}%</dd><dt>Mean self-knowledge</dt><dd>${Math.round((agents.meanAcc || 0) * 100)}%</dd>` +
    `<dt>Memories in rvlite</dt><dd>${brain.memCount()}</dd>` +
    `<dt>Leader</dt><dd>${lead ? `${lead.name}, ${ageOf(lead)}` : 'none yet'}</dd><dt>Exemplars</dt><dd>${ex.length ? ex.join(', ') : 'none yet'}</dd></dl>` +
    `<h3>Culture: mean harness</h3><div class="traits">` + DRIVES.map((d, i) => `<div class="trait"><span>${d}</span><i><u style="width:${(cult[i] * 100).toFixed(0)}%"></u></i><b class="num">${cult[i].toFixed(2)}</b></div>`).join('') + `</div>`;
  if (H.length > 1) html += `<h3>Since year ${H[0].y}</h3><div class="sparks">` + spark('Population', H.map(r => r.pop), v => String(Math.round(v))) + spark('Hardiness', H.map(r => r.g[3]), v => v.toFixed(2)) + spark('Fertility', H.map(r => r.g[1]), v => v.toFixed(2)) + spark('Neutral A (drift)', H.map(r => r.g[6]), v => v.toFixed(2)) + spark('Wellbeing', H.filter(r => r.well != null).map(r => r.well), v => Math.round(v * 100) + '%') + spark('Self-knowledge', H.filter(r => r.acc != null).map(r => r.acc), v => Math.round(v * 100) + '%') + `</div>`;
  if (S.chronicle.length) html += `<h3>Chronicle</h3><div id="chron">${S.chronicle.slice(0, 8).map(e => `<div><b class="num">${e.year}</b> ${e.text}</div>`).join('')}</div>`;
  return html;
}
function renderLedger() {
  if (ledger.hidden) return;
  const st = brain.stats(), q = brain.lastQuery, gi = R.info;
  $('#eng').innerHTML =
    `<h3>Site advisor · RuVector${brain.rv ? ' WASM' : ''}</h3><dl>` +
    (brain.rv ? `<dt>Engine</dt><dd>v${brain.rv.version} · ${brain.indexType}${brain.rv.simd ? ' · SIMD' : ''}</dd>` : `<dt>Engine</dt><dd>${brain.indexType}</dd>`) +
    `<dt>Site vectors</dt><dd>${brain.siteCount.toLocaleString()} × ${DIM}-d, indexed in ${brain.lastIndexMs.toFixed(1)} ms</dd>` +
    `<dt>Last query</dt><dd>${q ? `top ${q.k} in ${q.ms.toFixed(2)} ms` : 'none yet'}</dd>` +
    `<dt>Learning from</dt><dd>${S.lastTaste ? `${S.lastTaste} of your placements` : 'defaults only'}</dd></dl>` +
    `<h3>Village store · rvlite${brain.lite ? ' WASM' : ''}</h3><dl>` +
    `<dt>Engine</dt><dd>${brain.lite ? 'v' + brain.lite.version : 'JS fallback'}</dd>` +
    `<dt>Graph nodes</dt><dd>${st.node_count ?? 0}</dd><dt>Placement vectors</dt><dd>${st.vectors}</dd><dt>Resident triples</dt><dd>${st.triples}</dd></dl>` +
    (() => { const m = minds.stats(); return `<h3>Learned minds · ruv-FANN${m.ready ? ' WASM' : ''}</h3><dl><dt>Engine</dt><dd>${m.ready ? `${minds.pkg}${m.backend === 'wasm-simd' ? ' · SIMD' : ''}` : m.error ? 'did not load here' : 'loading'}</dd>` + (m.hush ? `<dt>The Hush</dt><dd>${m.hush.shape}, ${m.hush.steps.toLocaleString()} lessons, trust ${Math.round(m.hush.trust * 100)}%</dd><dt>Village lore</dt><dd>${m.lore.shape}, ${m.lore.seen.toLocaleString()} choices${m.lore.live ? '' : ' (not yet in use)'}</dd>` : '') + (() => { const f = window.__q && window.__q.folk && window.__q.folk.stats(); return f && f.nets.when ? `<dt>The six</dt><dd>three networks, ${(f.nets.when.steps + (f.nets.what ? f.nets.what.steps : 0) + (f.nets.read ? f.nets.read.steps : 0)).toLocaleString()} lessons, ${f.notes} things remembered</dd>` : ''; })() + (() => { const F = minds.footing?.stats(); return F && F.live ? `<dt>Sure feet</dt><dd>${F.seen.toLocaleString()} steps learned from${F.rate == null ? '' : `, ${Math.round(F.rate * 100)}% ending badly${F.first != null && F.first !== F.rate ? ` (at first ${Math.round(F.first * 100)}%)` : ''}`}, ${F.places} awkward places, trust ${Math.round(F.trust * 100)}%</dd>` : ''; })() + '</dl>'; })() +
    `<h3>Renderer</h3><dl><dt>WebGPU</dt><dd>${[gi.vendor, gi.architecture].filter(Boolean).join(' ') || 'active'} · 4× MSAA</dd><dt>Chip</dt><dd>${R.chip.name}${R.lean ? ' · scene buffers kept on the chip' : ''}${R.chip.soft ? '. ' + gpuAdvice(R.chip.system, true) : R.chip.system === 'windows' && R.chip.vendor === 'intel' ? '. If this computer also has a separate graphics card: Windows Settings, System, Display, Graphics, and set your browser to High performance.' : ''}</dd><dt>Drawn at</dt><dd>${R.size.join(' × ')} of ${R.full.join(' × ')} (${quality.label}${LOW ? ', small-device settings' : ''})</dd><dt>Frames</dt><dd>${ftAvg.toFixed(1)} ms apart · code ${cpuAvg.toFixed(1)} ms${R.stats.gpu != null ? ` · chip ${R.stats.gpu.toFixed(1)} ms` : ''}${R.stats.done != null ? ` · done in ${R.stats.done.toFixed(1)} ms` : ''}</dd></dl>` +
    soc.ledgerHTML(spark) + civic.ledgerHTML() + evoHTML() +
    (brain.errors.length ? `<div class="warn">WASM did not fully load here, so a JS fallback is standing in:<br>${brain.errors.join('<br>')}</div>` : '');
}
function runCypher() {
  const out = $('#cyout');
  try { const r = brain.cypher($('#cy').value.trim()); out.textContent = r.rows.length ? r.rows.map(row => r.columns.map(c => `${c.replace(/^\w+\./, '')}=${typeof row[c] === 'object' ? JSON.stringify(row[c]) : row[c]}`).join('  ')).join('\n') : 'OK (no rows)'; }
  catch (e) { out.textContent = 'Error: ' + (e?.message || (typeof e === 'string' ? e : JSON.stringify(e))); }
  renderLedger();
}
$('#cyrun').onclick = runCypher;
ledger.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { $('#cy').value = b.dataset.q; runCypher(); });
$('#b-save').onclick = () => toast(persist() ? 'Saved to this browser through rvlite' : 'This browser would not store the save');
let wiping = false;
$('#b-new').onclick = () => { wiping = true; brain.reset(); quest?.lands.forget(); quest?.hamlets?.forget(); quest?.holdings?.forget(); quest?.saga?.forget(); try { localStorage.removeItem('kawabe-wild'); } catch { /* it was never kept */ } if (window.kawabeGo) { loading.show({ title: 'Kawabe', kick: 'A new tale', msg: 'Unrolling the map…', print: 'wave' }); setTimeout(window.kawabeGo, 250); } else location.reload(); };      // a new game: this valley and every valley beyond the pass

let leaving = false; window.kawabeStop = () => { leaving = true; try { quest?.sound.close(); } catch { /* it had never been opened */ } try { R.device.destroy(); } catch { /* gone already */ } };      // on the way out: nothing more is drawn, played or written, and the graphics memory is given back before the next valley asks for its own
function persist() {
  if (film?.on) return;
  if (wiping || leaving) return false;
  syncResidents();
  brain.extra = { ground: ground ? ground.save() : brain.extra?.ground, hist: S.hist, ideal: IDEAL.house, leader: agents.leader, trials: agents.trials, wins: agents.wins, adv: quest && quest.loaded ? quest.save() : brain.extra?.adv, minds: minds.save(), soc: soc.save(), civ: civic.save(), wx: weather.save(), evo: 1 };
  for (const v of S.villagers) if (v.trialsN !== v.savedTrials) { v.savedTrials = v.trialsN; brain.setPerson(v.id, { dgen: v.dgen, wins: v.wins, trials: v.trialsN }); }
  brain.setState({ rice: S.res.rice, wood: S.res.wood, stone: S.res.stone, mon: S.res.mon, seq: S.seq, day: S.day, min: Math.floor(S.min), goal: S.goal, year: S.year, evolve: S.evolveKeep ?? S.evolve ? 1 : 0, vseq: S.vseq, era: S.era });
  let ok = brain.save(); for (let k = 0; k < 3 && !ok && quest?.lands.makeRoom(); k++) ok = brain.save();      // out of room: the valley walked longest ago is let go, and the save tried again
  savedOK = ok; savedAt = performance.now(); return ok;
}
// What a reload for a new version carries: nothing but a note when the browser has the save; the save itself when the browser would not keep it.
let savedOK = false, savedAt = -1e9;
const snapshot = () => { if (wiping) return { v: 1 }; const ok = performance.now() - savedAt < 2000 ? savedOK : persist(); return ok ? { v: 1, stored: 1 } : { v: 1, land: LAND ? LAND.id : '', save: brain.last.length < 1500000 ? brain.last : '' }; };
const offerSnapshot = () => { try { window.claude?.hot?.snapshot?.(snapshot); } catch { /* no such hook here */ } };

// ------------------------------------------------------------------ camera + input
let camUnder = false, camKick = null, fogWait = 0, fogBase = 0, fogAim = 0, peaksNow = 0, peaksAim = 0, fogSet = false;
function camVectors() {
  if (film?.on) { const c = film.camera(film.aspect || pane.w / Math.max(1, pane.h)), [ex, ey, ez] = c.eye, [tx, ty, tz] = c.target, h = Math.hypot(ex - tx, ez - tz); cam.tx = tx; cam.tz = tz; cam.ty = ty; cam.dist = c.cull; cam.pitch = Math.atan2(ey - ty, h); cam.yaw = Math.atan2(ex - tx, ez - tz); cam.fov = c.fov; return { eye: [ex, ey, ez], target: [tx, ty, tz] }; }
  const adv = S.mode === 'adv', pitch = cam.pitch + (adv ? cam.rise || 0 : 0), dist = cam.dist * (adv ? cam.pull || 1 : 1), cp = Math.cos(pitch), sp = Math.sin(pitch), ty = cam.ty ?? 0.9, k = camKick || [0, 0, 0];
  const eye = [cam.tx + Math.sin(cam.yaw) * cp * dist + k[0], ty + sp * dist + k[1], cam.tz + Math.cos(cam.yaw) * cp * dist + k[2]];
  // the eye is in the water or out of it, never at the skin of it; and under water it keeps off the bed
  const wet = adv && quest?.swim, dunk = wet && wet.on && wet.under; if (dunk) { eye[1] = Math.min(eye[1], WATER_Y - 0.30); eye[1] = Math.max(eye[1], Math.min(WATER_Y - 0.30, groundY(eye[0], eye[2]) + 0.45)); } else if (adv && !quest?.room && eye[1] < WATER_Y + 0.45 && heightAt(eye[0], eye[2]) < WATER_Y) eye[1] = WATER_Y + 0.45; camUnder = !!dunk;
  const up = adv && cam.gaze > 0.002 ? sp * dist + Math.tan(Math.min(1.2, cam.gaze - pitch)) * cp * dist : 0;      // the gaze lifted to the sky: the eye stays, what it looks at rises
  return { eye, target: [cam.tx + k[0], ty + up + k[1], cam.tz + k[2]], base: [cam.tx + k[0], ty + k[1], cam.tz + k[2]] };
}
let VP = M.ident(); const pane = { w: canvas.clientWidth, h: canvas.clientHeight };      // the size of the picture, asked for once a frame: asking makes the page lay itself out
function project(p) {
  const x = VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12], y = VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13], w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15];
  if (w <= 0.01) return null;
  return [(x / w * 0.5 + 0.5) * pane.w, (1 - (y / w * 0.5 + 0.5)) * pane.h];
}
function rayAt(px, py) {
  const { eye, target } = camVectors(), W = pane.w, H = pane.h;
  let f = [target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]]; const fl = Math.hypot(...f); f = f.map(v => v / fl);
  let r = [-f[2], 0, f[0]]; const rl = Math.hypot(...r); r = r.map(v => v / rl);
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const th = Math.tan(cam.fov / 2), nx = (px / W * 2 - 1) * th * W / H, ny = (1 - py / H * 2) * th;
  const d = [f[0] + r[0] * nx + u[0] * ny, f[1] + r[1] * nx + u[1] * ny, f[2] + r[2] * nx + u[2] * ny], dl = Math.hypot(...d);
  return { o: eye, d: d.map(v => v / dl) };
}
function groundHit(px, py) {
  const { o, d } = rayAt(px, py), surf = (x, z) => Math.max(heightAt(x, z), WATER_Y);
  let t0 = 0;
  for (let t = 1; t < 260; t += 0.5) {
    const y = o[1] + d[1] * t;
    if (y < surf(o[0] + d[0] * t, o[2] + d[2] * t)) { let a = t0, b = t; for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (o[1] + d[1] * m < surf(o[0] + d[0] * m, o[2] + d[2] * m)) b = m; else a = m; } return [o[0] + d[0] * b, o[2] + d[2] * b]; }
    t0 = t;
  }
  return null;
}
function pickBuilding(px, py) {
  const { o, d } = rayAt(px, py); let best = null, bt = Infinity;
  for (const b of S.buildings) {
    const k = KIT[b.kind], c = Math.cos(b.fit.yaw), s = Math.sin(b.fit.yaw), hw = (b.kind === 'bridge' ? b.fit.L : k.w) / 2 + 0.3, hd = k.d / 2 + 0.3;
    const dx = o[0] - b.x, dz = o[2] - b.z, lo = [dx * c - dz * s, o[1] - b.fit.y, dx * s + dz * c], ld = [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c];
    const mn = [-hw, -(b.fit.pd || 1), -hd], mx = [hw, k.h, hd]; let t0 = 0, t1 = Infinity;
    for (let a = 0; a < 3; a++) { const inv = 1 / (ld[a] || 1e-9); let ta = (mn[a] - lo[a]) * inv, tb = (mx[a] - lo[a]) * inv; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); }
    if (t0 <= t1 && t0 < bt) { bt = t0; best = b; }
  }
  return best;
}
function pickVillager(px, py) {
  let best = null, bd = 26;
  for (const v of S.villagers) { const p = project([v.x, groundY(v.x, v.z) + 0.9, v.z]); if (!p) continue; const d = Math.hypot(p[0] - px, p[1] - py); if (d < bd) { bd = d; best = v; } }
  return best;
}
function selectPerson(v) { S.selectedP = v; S.selected = null; S.ghost = null; highlight(); renderInspector(true); }
function tap(px, py) {
  if (S.tool === 'select') { const v = pickVillager(px, py); if (v) { selectPerson(v); return; } S.selectedP = null; select(pickBuilding(px, py)); return; }
  const h = groundHit(px, py); if (h && S.tool === 'clear') { S.plot = { x: h[0], z: h[1], r: S.plot?.r || 6 }; renderInspector(true); } else if (h) setGhost(h[0], h[1], S.ghost?.yawStep ?? 0, true);
}
const ptrs = new Map(); let moved = 0, pinch = null;
const pan = (dx, dy) => {
  const s = 2 * Math.tan(cam.fov / 2) * cam.dist / pane.h, cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  cam.tx -= cy * dx * s; cam.tz += sy * dx * s;
  const f = dy * s / Math.sin(cam.pitch); cam.tx -= sy * f; cam.tz -= cy * f;
  cam.tx = clamp(cam.tx, 2, N - 2); cam.tz = clamp(cam.tz, 2, N - 2);
};
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); if (S.mode === 'adv') { quest?.U.pointer('down', e); return; } ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); if (ptrs.size === 1) moved = 0; pinch = null; });
canvas.addEventListener('pointermove', (e) => {
  if (S.mode === 'adv') { quest?.U.pointer('move', e); return; }
  const p = ptrs.get(e.pointerId);
  if (!p) { if (e.pointerType === 'mouse' && S.tool !== 'select' && !S.ghost?.pinned) { const h = groundHit(e.clientX, e.clientY); if (h) setGhost(h[0], h[1], S.ghost?.yawStep ?? 0, false); } return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (ptrs.size === 1) {
    if (moved < 7) return;
    if (p.b === 2 || e.shiftKey) { cam.yaw -= dx * 0.006; cam.pitch = clamp(cam.pitch + dy * 0.004, 0.2, 1.25); } else pan(dx, dy);
  } else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
    if (pinch) { cam.dist = clamp(cam.dist * pinch.d / d, 9, 115); let da = ang - pinch.ang; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; cam.yaw -= da; if (Math.abs(da) < 0.01 && Math.abs(pinch.d - d) < 2) cam.pitch = clamp(cam.pitch + dy * 0.004, 0.2, 1.25); else pan(dx / 2, dy / 2); }
    pinch = { d, ang }; moved = 99;
  }
});
const up = (e) => { if (S.mode === 'adv') { quest?.U.pointer(e.type === 'pointerup' ? 'up' : 'cancel', e); return; } const p = ptrs.get(e.pointerId); if (!p) return; ptrs.delete(e.pointerId); pinch = null; if (e.type === 'pointerup' && moved < 7 && ptrs.size === 0 && p.b === 0) tap(e.clientX, e.clientY); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (S.mode === 'adv') quest?.U.wheel(e.deltaY); else cam.dist = clamp(cam.dist * Math.exp(e.deltaY * 0.0012), 9, 115); }, { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.target.matches('textarea, input') || S.mode === 'adv') return;
  const k = e.key.toLowerCase(), tools = ['select', 'house', 'store', 'tower', 'bridge', 'field', 'workshop', 'market', 'school', 'mill', 'shop', 'hall', 'jail', 'grave', 'post', ...Object.keys(TRADES)].filter(t => soc.unlocked(t));
  if (k === 'b' || k === 'tab') { e.preventDefault(); setMode('adv'); return; }
  if (k === 'escape') { if (S.ghost) { S.ghost = null; renderInspector(true); } else if (S.tool !== 'select') setTool('select'); else select(null); }
  else if (k === 'q') cam.yaw += 0.2; else if (k === 'e') cam.yaw -= 0.2;
  else if (k === 'r' && S.ghost) setGhost(S.ghost.px, S.ghost.pz, (S.ghost.yawStep + 1) % 8, S.ghost.pinned);
  else if (+k >= 1 && +k <= 5) setTool(tools[+k - 1]);
  else if (document.activeElement === canvas && k.startsWith('arrow')) { pan(k === 'arrowleft' ? 40 : k === 'arrowright' ? -40 : 0, k === 'arrowup' ? 40 : k === 'arrowdown' ? -40 : 0); e.preventDefault(); }
});

// ------------------------------------------------------------------ simulation
// where does this person go for what they have decided to do?
function goalFor(v, done) {
  const env = { frost: S.frost, scarce: S.res.rice < S.villagers.length * 0.6, crowd: 0.5, pupils: pupilsOf, night: S.nightF > 0.6, yearFrac: S.evolve ? S.yearT / YEAR_LEN : 0.2 };
  const act = agents.now(v, env, 0.12), home = S.buildings.find(b => b.id === v.home), at = (b) => ({ x: b.fit.ent.x, z: b.fit.ent.z });
  const wander = (far) => { for (let i = 0; i < 12; i++) { const a = Math.random() * 6.28, r = far ? 16 + Math.random() * 18 : 4 + Math.random() * 8, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r; if (walkable(Math.floor(x), Math.floor(z))) return { x, z }; } return null; };
  const cp = civic.placeFor(v); if (cp) return at(cp);                                          // locked up, or gone to stand by a grave
  const wp = S.evolve && soc.placeFor(v, act); if (wp) return at(wp);                          // to the field, the workshop, the market, or school
  if (act === 1 || act === 5) return home ? at(home) : wander(false);
  if (act === 0) {                                          // forage along the water's edge
    for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, r = 6 + Math.random() * 20, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r, d = riverDist(x, z); if (d > 4.8 && d < 8 && walkable(Math.floor(x), Math.floor(z))) return { x, z }; }
    return wander(false);
  }
  if (act === 2) { const f = S.villagers.find(o => o.id === v.friend) || S.villagers[(Math.random() * S.villagers.length) | 0]; return f && f !== v ? { x: f.x, z: f.z } : { x: road.x, z: road.z }; }
  if (act === 3) { const site = S.buildings.find(b => !b.done && b.kind !== 'bridge') || done.filter(b => b.kind !== 'house')[(Math.random() * 4) | 0] || done[(Math.random() * done.length) | 0]; return site ? at(site) : wander(false); }
  return wander(true) || (home ? at(home) : { x: road.x, z: road.z });
}
// could this person stop for a word?
const atLeisure = (v) => !(v.hold > 0) && !v.fall && !v.flee && !(v.stag > 0) && !quest?.street.indoors(v);
// the stones in the burial ground carry the names of the dead: laid out again when there is a new one
let graves = null;
function layStones() { const b = S.buildings.find(o => o.kind === 'grave' && o.done), n = civic.Z.graves.length; if (graves && (!b || graves.b !== b || graves.n !== n)) { graves.mesh.destroy(); graves = null; } if (b && n && !graves) graves = { b, n, mesh: R.mesh(buildStones(civic.Z.graves, b.fit)) }; }
function stepVillagers(dt) {
  let budget = 1; const steer = quest?.steer && dt < 0.13 ? quest.steer : null; steer?.begin(dt);      // (in a time-lapse nobody can be seen to bump into anybody)
  for (const v of S.villagers) {
    if (quest?.hazards.shelter(v)) continue;                                                       // indoors, out of the storm (js/hazards.js)
    if (quest?.street.holds(v, dt)) continue;                                                    // down, staggering, or running away (js/street.js)
    if (v.hold > 0) { if (!quest?.U.dlg) v.hold = Math.min(v.hold, 0.6); v.hold -= dt; continue; }      // spoken to: stands and listens until the talk ends
    if (v.wait > 0) { v.wait -= dt; continue; }
    if (!v.path) {
      if (budget-- <= 0) continue;
      const done = S.buildings.filter(b => b.done && b.kind !== 'bridge'), r = Math.random();
      if (!v.goal) v.goal = goalFor(v, done);
      if (!v.goal) { v.wait = 2 + Math.random() * 2; continue; }      // nowhere reachable just now: stay put and decide again
      if (steer && !v.goal.own && !(v.now === 1 || v.now === 5) && !v.dash) { const g = steer.berth(v, v.goal.x, v.goal.z); v.goal = { ...v.goal, x: g.x, z: g.z, own: true }; }
      const p = findPath(v.x, v.z, v.goal.x, v.goal.z);
      if (!p) { v.goal = null; v.wait = 2; continue; }
      v.path = p.pts; v.pi = 1;
    }
    const tgt = v.path[v.pi];
    if (!tgt) { v.path = null; v.goal = null; if (quest?.hazards.home(v)) continue; agents.arrive(v); v.wait = (S.nightF > 0.6 ? 8 : 2.5) + Math.random() * 4; continue; }
    if ((v.legT = (v.legT || 0) + dt) > (steer ? 7 : 14)) { v.legT = 0; v.path = null; continue; }              // pushed off the way, or held up: think again
    if (steer) {      // looking where they are going (js/steer.js)
      const last = v.pi === v.path.length - 1, aim = last && v.goal && walkable(Math.floor(v.goal.x), Math.floor(v.goal.z)) ? v.goal : tgt, was = Math.hypot(aim.x - v.x, aim.z - v.z), left = was < 0.3 ? 0 : steer.go(v, aim.x, aim.z, v.role === 'elder' ? 1.0 : v.role === 'child' ? 2.0 : 1.7, dt);
      if (left < (last ? 0.35 : 0.75) || (last && left < 1.3 && v.easy === 0 && v.legT > 1.2)) { v.pi++; v.legT = 0; } v.bob += Math.min(dt, 0.05) * 9 * (v.easy || 0.2); continue;
    }
    const dx = tgt.x - v.x, dz = tgt.z - v.z, d = Math.hypot(dx, dz), stepLen = (v.role === 'elder' ? 1.0 : v.role === 'child' ? 2.0 : 1.7) * Math.min(dt, 0.25);
    if (d <= stepLen) { v.x = tgt.x; v.z = tgt.z; v.pi++; v.legT = 0; } else if (d < 0.55) { v.pi++; v.legT = 0; } else { v.x += dx / d * stepLen; v.z += dz / d * stepLen; v.yaw = Math.atan2(dx, dz); }
    v.bob += Math.min(dt, 0.05) * 9;
  }
}
function economy() {
  const done = S.buildings.filter(b => b.done);
  if (!S.evolve) {                                         // outside evolution mode, a simple steady income
    const n = (r) => S.villagers.filter(v => v.role === r).length;
    S.res.wood = Math.min(999, S.res.wood + 1 + done.filter(b => b.kind === 'house').length + n('carpenter'));
    S.res.stone = Math.min(999, S.res.stone + 1 + done.filter(b => b.kind === 'store').reduce((a, b) => a + b.tier, 0) + n('mason'));
    S.res.rice = Math.min(999, S.res.rice + 1 + n('farmer'));
  } else { S.res.wood = Math.min(999, S.res.wood + 1); S.res.stone = Math.min(999, S.res.stone + 1); }   // in evolution mode the rest is what people chose to produce
  renderRes();
}

// ------------------------------------------------------------------ roads: every door gets a path to the road; shared stretches become the street
let roadMesh = null;
function layRoads() {
  roadCell.fill(0); S.roads = [];
  const list = S.buildings.filter(b => b.done && b.kind !== 'bridge').sort((a, b) => a.num - b.num);
  const routeTo = flood(road.x, road.z);
  for (const b of S.buildings) if (b.done && b.kind === 'bridge') proveRoute(b);
  for (const b of list) {
    const p = routeTo ? routeTo(b.fit.ent.x, b.fit.ent.z) : null; b.route = { ok: !!p, len: p?.len || 0 }; if (!p) continue;
    const use = new Map(); for (const q of p.pts) { const k = ci(Math.floor(q.x), Math.floor(q.z)); use.set(k, 1); }
    for (const k of use.keys()) roadCell[k] = Math.min(250, roadCell[k] + 1);      // count how many routes share a cell
    S.roads.push({ id: b.num, pts: p.pts, built: b.built || 800 });
  }
  const mb = new MB(), up = [0, 1, 0], lamps = [];
  S.roads.forEach((rd, ri) => {
    let pts = rd.pts.map(q => [q.x, q.z]);
    for (let it = 0; it < 2; it++) { const o = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], c = pts[i + 1]; o.push([a[0] * 0.75 + c[0] * 0.25, a[1] * 0.75 + c[1] * 0.25], [a[0] * 0.25 + c[0] * 0.75, a[1] * 0.25 + c[1] * 0.75]); } o.push(pts[pts.length - 1]); pts = o; }
    let prev = null, run = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i], nx = pts[Math.min(i + 1, pts.length - 1)], pv = pts[Math.max(i - 1, 0)];
      let dx = nx[0] - pv[0], dz = nx[1] - pv[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const k = ci(Math.floor(x), Math.floor(z)), shared = roadCell[k] || 1, onDeck = !Number.isNaN(bridgeY[k]);
      // a path is trodden earth; it is paved once the settlement is a village, or where three or more routes share it
      const paved = S.era >= 1 || shared >= 3 || soc?.knows('lamps'), w = (paved ? 0.95 : 0.6) + Math.min(shared, 4) * 0.1;
      const col = paved ? [0.50 + 0.05 * Math.sin(i * 1.7), 0.49, 0.46] : [0.46, 0.40, 0.30], att = paved ? -4 : -7, yo = 0.045 + ri * 0.002 + (paved ? 0.012 : 0);
      const L = [x - dz * w, 0, z + dx * w], Rr = [x + dz * w, 0, z - dx * w]; L[1] = heightAt(L[0], L[2]) + yo; Rr[1] = heightAt(Rr[0], Rr[2]) + yo;
      const cur = (onDeck || heightAt(x, z) < WATER_Y + 0.1) ? null : { L, Rr, col, att };
      if (prev && cur) { mb.raw(prev.L, up, prev.col, cur.att); mb.raw(prev.Rr, up, prev.col, cur.att); mb.raw(cur.Rr, up, cur.col, cur.att); mb.raw(prev.L, up, prev.col, cur.att); mb.raw(cur.Rr, up, cur.col, cur.att); mb.raw(cur.L, up, cur.col, cur.att); }
      if (cur && paved && prev) { run += Math.hypot(x - (pts[i - 1]?.[0] ?? x), z - (pts[i - 1]?.[1] ?? z)); if (run > (soc?.knows('lamps') ? 6 : 9) && !lamps.some(q => Math.hypot(q[0] - x, q[1] - z) < 7)) { run = 0; lamps.push([x + dz * (w + 0.35), z - dx * (w + 0.35)]); } }
      prev = cur;
    }
  });
  for (const [x, z] of lamps) {                              // lantern posts appear along paved stretches
    const y = heightAt(x, z); mb.box(x, y + 0.8, z, 0.09, 1.6, 0.09, [0.24, 0.18, 0.14]); mb.sw = -1; mb.box(x, y + 1.72, z, 0.24, 0.3, 0.24, [0.95, 0.9, 0.74]); mb.sw = 0; mb.box(x, y + 1.92, z, 0.34, 0.07, 0.34, [0.2, 0.16, 0.13]);
  }
  roadMesh?.destroy(); const m = mb.finish(); roadMesh = m.count ? R.mesh(m) : null;
  S.lamps = lamps.length;
  if (booted) rebuildGrass();
}

// ------------------------------------------------------------------ evolution: people age, families grow, the council builds
const YEAR_LEN = 14, REST = { spring: 0.06, summer: 0.33, autumn: 0.58, winter: 0.83 };      // where in the round each season has properly begun
const weather = S.weather = createWeather({ start: LAND ? REST[LAND.season] ?? 0.06 : 0.06 });       // the seasons and the weather (js/weather.js)
agents = createAgents({ S, brain, ageOf, chronicle, minds }); flushAgents();
soc = createSociety({ S, brain, ageOf, residents, chronicle });      // prices, households and families, discoveries, eras
const civic = createCivic({ S, soc, agents, brain, ageOf, residents, chronicle });      // feelings, ties, talk, property, laws, crime, the dead, the valleys next door
civic.move = moveHome;
soc.onLearn = (d) => { refreshTools(); if (d?.id === 'lamps') layRoads(); }; soc.onTrade = (v) => { v.mesh = figureFor(v); brain.setPerson(v.id, { role: v.role }); };
const pupilsOf = (v, list) => { const kids = S.villagers.filter(c => c.home === v.home && c !== v && ageOf(c) < 16); return list ? kids : kids.length > 0; };
const eraFor = (pop) => soc.eraFor(pop);
function newYear() {
  S.year++;
  const houses = S.buildings.filter(b => b.kind === 'house' && b.done), stores = S.buildings.filter(b => b.kind === 'store' && b.done).length;
  // --- climate varies from year to year: that is what selection acts through
  const frost = S.frost = Math.random() < 0.08 ? 0.92 : Math.random() * 0.55;
  const mods = soc.mods(), deaths = { famine: false, cold: 0 };
  const harvest = S.harvest = (Math.random() < mods.badHarvest ? 0.45 : 0.75 + Math.random() * 0.5) * weather.harvest();      // (nothing but sun, or nothing but storm, costs a tenth of it)
  // --- food: foragers bring it in; big, strong, fertile bodies cost more to feed (a trade-off)
  // --- every agent lives the year under its own harness: what they chose to do is what the village gets
  const cap0 = houses.reduce((a, b) => a + houseCap(b), 0) || 1;
  const made = agents.yearly({ frost, scarce: S.res.rice < S.villagers.length * 0.6, crowd: clamp(S.villagers.length / cap0, 0, 1), pupils: pupilsOf, skill: soc.skillOf, teach: mods.teach });
  S.res.wood = Math.min(999, Math.round(S.res.wood + made.wood * 1.6 * mods.work)); S.res.stone = Math.min(999, Math.round(S.res.stone + made.stone * 1.6 * mods.work));
  let food = made.food * (harvest + Math.max(0, 0.8 - harvest) * mods.soften) * 1.05 * mods.food, need = 0;        // fields and tools add to it; irrigation softens a bad year
  for (const v of S.villagers) { const g = v.genome, a = ageOf(v); need += (a < 14 ? 0.55 : 1) * (0.7 + 0.6 * (g[0] + g[1] + g[2]) / 3); }
  need *= mods.need;                                       // milled rice goes further
  const storeCap = (90 + 110 * stores) * mods.store;
  S.res.rice += soc.market({ made, food, need, storeCap });   // goods made, prices set, and the caravan (it can bring rice in a lean year)
  const had = S.res.rice, shortage = Math.max(0, need - food - had);
  S.res.rice = Math.round(clamp(had + food - need, 0, storeCap));   // stores are the buffer against a bad year
  if (shortage > 0) {                                      // famine takes those least able to endure it
    deaths.famine = true;
    const n = Math.min(Math.ceil(shortage / 1.1), Math.ceil(S.villagers.length * 0.3));
    const order = [...S.villagers].sort((a, b) => (a.genome[3] * 0.6 + a.genome[4] * 0.4 + Math.random() * 0.25) - (b.genome[3] * 0.6 + b.genome[4] * 0.4 + Math.random() * 0.25));
    for (const v of order.slice(0, n)) removeVillager(v, `${v.name} starved in the lean year`);
    if (n > 2) chronicle(`Famine: the harvest failed and ${n} died`, S.speed <= 4);
  }
  // --- old age (vigor) and winter (hardiness)
  for (const v of [...S.villagers]) {
    const a = ageOf(v), g = v.genome;
    const pAge = ((a > 46 ? 0.012 * Math.exp((a - 46) / 9.5) * (1.9 - 1.8 * g[0]) : 0) * (1.6 - v.well) + (v.card?.regressed ? 0.05 : 0)) * mods.age, pCold = (a < 4 || a > 58 ? 0.16 : 0.03) * frost * (1.6 - 1.6 * g[3]) * mods.cold;
    const r = Math.random(); if (r < pAge) removeVillager(v, `${v.name} died aged ${a}`); else if (r < pAge + pCold) { deaths.cold++; removeVillager(v, `${v.name} was lost to the winter, aged ${a}`); }
  }
  if (frost > 0.9) chronicle('A great frost gripped the valley', S.speed <= 4);
  // --- mate choice: RuVector finds the genetically nearest unpaired adults; close kin are refused
  const byId = new Map(S.villagers.map(v => [v.id, v])), parentsOf = new Map();
  for (const [par, ch] of S.parents) { if (!parentsOf.has(ch)) parentsOf.set(ch, []); parentsOf.get(ch).push(par); }
  const kin = (a, b) => { const pa = parentsOf.get(a.id) || [], pb = parentsOf.get(b.id) || []; return pa.includes(b.id) || pb.includes(a.id) || pa.some(x => pb.includes(x)); };
  const singles = S.villagers.filter(v => !v.partner && !(v.mood?.grief > 0.3) && !(v.widowed > S.year - 3) && !civic.jailed(v) && ageOf(v) >= 18 && ageOf(v) <= 45);
  if (singles.length > 1) {
    brain.indexGenes(singles.map(v => ({ id: v.id, vec: v.genome })));
    for (const v of singles) {
      if (v.partner || Math.random() > 0.3 + 0.65 * v.genome[5]) continue;
      for (const c of brain.nearestGenes(v.genome, 6)) {
        const o = byId.get(c.id); if (!o || o === v || o.partner || kin(v, o) || Math.abs(ageOf(v) - ageOf(o)) > 16) continue;
        v.partner = o.id; o.partner = v.id;
        const hv = houses.find(b => b.id === v.home), ho = houses.find(b => b.id === o.home);     // they share whichever home has room
        if (hv && ho && hv !== ho) { const [mover, to] = residents(ho).length < houseCap(ho) ? [v, ho] : residents(hv).length < houseCap(hv) ? [o, hv] : [null, null]; if (mover) moveHome(mover, to); }
        const gift = soc.wed(v, o, v.home === o.home ? houses.find(b => b.id === v.home) : null);
        chronicle(`${v.name} and ${o.name} married${gift > 30 ? `, with ${gift} mon from their families` : ''}`); break;
      }
    }
  }
  // --- grown children leave a crowded house when there is room elsewhere
  for (const v of S.villagers) {
    const a = ageOf(v), home = houses.find(b => b.id === v.home); if (!home || a < 19 || a > 32 || residents(home).length < 4) continue;
    const to = houses.find(b => b !== home && residents(b).length <= 1 && residents(b).length < houseCap(b)); if (!to) continue;
    const mate = v.partner && byId.get(v.partner);
    soc.moved(v, home, to);                                  // they take their share of the savings
    for (const m of [v, mate]) if (m && S.villagers.includes(m)) moveHome(m, to);
    chronicle(`${v.name} set up home at house ${to.num}`);
  }
  // --- births: fertility is heritable; the child's genome is a recombination of both parents, plus mutation
  for (const v of S.villagers.slice()) {
    const o = v.partner && byId.get(v.partner); if (!o || v.id > o.id || !S.villagers.includes(o) || v.home !== o.home) continue;
    const b = houses.find(h => h.id === v.home); if (!b || residents(b).length >= houseCap(b)) continue;
    if (ageOf(v) > 44 || ageOf(o) > 44) continue;
    const cap = soc.capacity(), room = clamp((cap - S.villagers.length) / (0.2 * cap), 0, 1);      // families grow more slowly as the valley fills
    if (Math.random() < (0.05 + 0.8 * (v.genome[1] + o.genome[1]) / 2) * (S.res.rice > 0 ? 1 : 0.35) * (0.35 + 0.9 * (v.well + o.well) / 2) * room) {
      const kids = [];                                       // now and then, twins; now and then a child is named for a grandparent
      for (let k = 0; k < (Math.random() < 0.04 ? 2 : 1) && residents(b).length < houseCap(b); k++) {
        const c = addVillager(b, true, null, { born: S.year, genome: childGenome(v.genome, o.genome), gen: Math.max(v.gen, o.gen) + 1, clan: v.clan, pa: v, pb: o, name: k ? null : soc.nameFor(v, o), avoid: S.parents.filter(t => t[0] === v.id || t[0] === o.id).map(t => S.villagers.find(c => c.id === t[1])?.name).filter(Boolean) });
        c.trade = undefined; c.role = 'child'; c.mesh = figureFor(c); S.parents.push([v.id, c.id], [o.id, c.id]); soc.born(c, v, o); kids.push(c.name);
      }
      if (kids.length) chronicle(`${v.name} and ${o.name} had ${kids.length > 1 ? 'twins, ' + kids.join(' and ') : 'a child, ' + kids[0]}`);
    }
  }
  // --- gene flow: newcomers arrive by the road when there are empty beds
  const cap = houses.reduce((a, b) => a + houseCap(b), 0);
  if (houses.length && cap - S.villagers.length >= 2 && Math.random() < (S.villagers.length < 6 ? 0.9 : 0.05)) {
    const to = [...houses].sort((a, b) => residents(a).length - residents(b).length)[0];
    if (residents(to).length <= houseCap(to) - 2) { const v = addVillager(to, false), w = addVillager(to, false); v.partner = w.id; w.partner = v.id; chronicle(`${v.name} and ${w.name} arrived by the road`); }
  }
  for (const v of S.villagers) { const r = roleFor(v); if (r !== v.role) { v.role = r; v.mesh = figureFor(v); brain.setPerson(v.id, { role: r }); } }
  // --- cultural evolution: remember how each house site turned out, and let the council's ideal site drift toward what worked
  for (const b of houses) if (S.year - (b.built || 800) === 4) {
    const vec = siteVec(b.x, b.z), reward = clamp(residents(b).length / houseCap(b), 0, 1) * 0.7 + (b.route?.ok ? 0.3 * Math.exp(-b.route.len / 60) : 0);
    brain.remember(b.id, vec, reward);
    const W = [1, 1, 1, 0.5, 1, 0.6, 0.6, 2]; for (let i = 0; i < 7; i++) IDEAL.house[i] = clamp(IDEAL.house[i] + 0.25 * (reward - 0.5) * (vec[i] / W[i] - IDEAL.house[i]), 0, 1);
  }
  // --- the record: population, mean genome, generations, surviving founder lineages
  const n = S.villagers.length || 1, mean = Array.from({ length: DIM }, (_, i) => +(S.villagers.reduce((a, v) => a + v.genome[i], 0) / n).toFixed(3));
  S.hist.push({ y: S.year, pop: S.villagers.length, g: mean, well: +(agents.meanWell || 0).toFixed(3), acc: +(agents.meanAcc || 0).toFixed(3), promo: agents.yearTrials ? +(agents.yearWins / agents.yearTrials).toFixed(2) : null, gen: S.villagers.reduce((a, v) => Math.max(a, v.gen), 0), clans: new Set(S.villagers.map(v => v.clan)).size });
  if (S.hist.length > 360) S.hist = S.hist.filter((_, i) => i % 2 === 0 || i > S.hist.length - 40);
  if (S.year % 25 === 0) { brain.pruneDead(S.year - 45); const alive = new Set(S.villagers.map(v => v.id)); S.parents = S.parents.filter(t => alive.has(t[1])); }
  soc.close({ rows: made.rows, deaths });                  // the year's accounts, and what the village learned
  { const foe = civic.Z.war?.n; for (const v of civic.year()) if (S.villagers.includes(v)) removeVillager(v, `${v.name} fell fighting ${foe || 'raiders'}, aged ${ageOf(v)}`); if (civic.Z.war) quest?.street.raid(civic.Z.near.find(n => n.name === civic.Z.war.n)); }
  const era = eraFor(S.villagers.length);
  if (era > S.era) { S.era = era; chronicle(`The settlement is now a ${ERAS[era].toLowerCase()}`, true); if (S.speed >= 16) S.dirtyRoads = true; else layRoads(); }
  if (S.speed >= 16) { council(); for (const b of S.buildings) if (!b.done) completeBuilding(b, true); }
  if (S.speed < 16 || S.year % 4 === 0) syncResidents();
  renderRes(); renderInspector(false); renderEvo(); if (!ledger.hidden) renderLedger();
}
// learned bonus for a site: similarity-weighted reward of the most similar remembered sites
function learned(vec) {
  const r = brain.recall(vec, 4); if (!r.length) return 0.5;
  let a = 0, w = 0; for (const q of r) { const k = 1 / (0.15 + q.d); a += k * (q.reward ?? 0.5); w += k; }
  return a / w;
}
function council() {
  if (S.buildings.filter(b => !b.done).length >= 2) return;
  const B = (k) => S.buildings.filter(b => b.kind === k), houses = B('house'), pop = S.villagers.length;
  const cap = houses.filter(b => b.done).reduce((a, b) => a + houseCap(b), 0) + houses.filter(b => !b.done && b.tier === 1).length * 4;
  const tryBuild = (kind, why) => {
    const cx = houses.reduce((a, b) => a + b.x, 0) / (houses.length || 1), cz = houses.reduce((a, b) => a + b.z, 0) / (houses.length || 1);
    if (!afford(KIT[kind].cost[0])) return false;
    if (kind === 'bridge' && !LAND && quest && !quest.story.done && ['intro', 'knots', 's0', 's1', 'cross'].includes(quest.story.T.step)) return false;      // that one is the wayfarer's to ask for
    const sites = suggest(kind, 5);
    for (let i = 0; i < 90 && !sites.length; i++) {        // nothing suitable among the remembered sites (a crowded town): look over the open ground; a mill wants the river
      const x = 8 + Math.random() * (N - 16), z = 8 + Math.random() * (N - 16); if (kind === 'mill' && i < 60 && riverDist(x, z) > 15) continue;
      for (let y = 0; y < 8; y++) { const f = fitSite(kind, x, z, y); if (f.ok) { sites.push({ fit: f, match: 40 }); break; } }
    }
    if (!sites.length) { if (ground?.makeRoom(kind)) chronicle(`There was no room for a ${ground.HALL[kind]}, so the axes went out`); return false; }
    // RuVector proposes; the remembered outcomes in rvlite re-rank
    for (const s of sites) s.score = s.match / 100 + 0.6 * (kind === 'house' ? learned(siteVec(s.fit.x, s.fit.z)) : 0) - (kind === 'bridge' ? Math.hypot(s.fit.x - cx, s.fit.z - cz) / 60 : 0);
    sites.sort((a, b) => b.score - a.score);
    const b = startBuilding(kind, sites[0].fit); if (b) chronicle(why); return !!b;
  };
  const tryUp = (kind, why) => { const b = B(kind).filter(b => b.done && b.tier < KIT[kind].tiers).sort((a, b) => (a.built || 1) - (b.built || 800))[0]; if (!b || !afford(KIT[kind].cost[b.tier])) return false; upgrade(b); chronicle(why.replace('#', b.num)); return true; };
  if (cap - pop < Math.max(2, pop * 0.25)) { /* keep a quarter of the beds spare: room is what lets families form */ if (S.era >= 1 && Math.random() < 0.5 && tryUp('house', 'House # gained an upper storey')) return; if (houses.length < 36 && tryBuild('house', 'The council raised a new house')) return; if (tryUp('house', 'House # gained an upper storey')) return; }
  if (soc.plan({ B, tryBuild, tryUp, pop })) return;      // fields, workshops, a market, a school, a mill: once the village knows how
  { const rich = soc.richHouse(); if (rich && afford(KIT.house.cost[1])) { upgrade(rich); soc.paidFor(rich); return; } }
  const lead = agents.leaderOf(), bold = lead ? lead.policy.explore > 1.15 : false, wary = lead ? lead.policy.caution > 0.6 : false;   // the leader's own drives tilt the plan
  if (houses.length >= (bold ? 2 : 3) && B('bridge').length < 1 + (houses.length >= (bold ? 6 : 9) ? 1 : 0) && tryBuild('bridge', 'A bridge was thrown across the water')) return;
  if (B('store').length < Math.floor((houses.length + 1) / 4) + (wary ? 1 : 0) && tryBuild('store', 'A storehouse was built for the harvest')) return;
  if (B('tower').length < (pop >= 12 ? 1 : 0) + (pop >= 30 ? 1 : 0) && tryBuild('tower', 'A watchtower went up on high ground')) return;
  if (S.era >= 2 && (tryUp('store', 'Storehouse # was improved') || tryUp('tower', 'Watchtower # was improved'))) return;
}
function renderEvo() {
  refreshTools();
  $('#b-evo').setAttribute('aria-pressed', S.evolve);
  $('#day').textContent = quest && !LAND && quest.loaded && !quest.story.done ? `Year ${S.year} · ${ERAS[S.era]}` : S.evolve || S.year > 800 ? `${S.speed < 16 ? (S.season || 'Spring') + ' ' : ''}${S.year} · ${ERAS[S.era]}` : `${LAND ? S.season || 'Spring' : 'Spring'} · Day ${S.day}`;
  checkGoal();
}
$('#b-evo').onclick = () => {
  S.evolve = !S.evolve; renderEvo();
  toast(S.evolve ? 'Evolution on: years pass, families grow and the council builds' : 'Evolution paused');
  if (S.evolve && !S.chronicle.length) chronicle('The valley was settled');
  persist();
};

// ------------------------------------------------------------------ boot: load the save from rvlite, or seed a first house
function restore(given) {
  // the browser's own save; failing that, one carried through a reload for this same valley
  if (!brain.load() && !(given && typeof given.save === 'string' && given.save && (given.land || '') === (LAND ? LAND.id : '') && brain.load(given.save))) return false;
  const st = brain.getState(); if (!st) return false;
  if (!brain.listBuildings().length) { brain.reset(); return false; }   // an empty save is a new village (checked before anything is taken from it)
  Object.assign(S.res, { rice: st.rice, wood: st.wood, stone: st.stone, mon: st.mon || 0 }); S.seq = st.seq; S.day = st.day || 1; S.min = st.min || 390; S.goal = st.goal || 0; S.year = st.year || 800; S.evolve = !!st.evolve; S.vseq = st.vseq || 1; S.era = st.era || 0;
  ground?.load(brain.extra?.ground);                       // (the wood that was cleared, before anything is stood on it)
  const rows = brain.listBuildings().sort((a, b) => +a.id.slice(1) - +b.id.slice(1));
  for (const r of rows) {
    const fit = fitSite(r.kind, r.x, r.z, r.yaw);
    const b = spawnBuilding({ id: r.id, kind: r.kind, tier: r.tier, yawStep: r.yaw, built: r.built }, fit, !!r.done);
    b.x = fit.x; b.z = fit.z;
  }
  const byId = Object.fromEntries(S.buildings.map(b => [b.id, b]));
  for (const q of brain.listPeople()) if (q.alive && byId[q.home]) { addVillager(byId[q.home], true, q); S.vseq = Math.max(S.vseq, +q.id.slice(1) + 1); }
  S.parents = brain.triples('parent_of');
  const byP = new Map(S.villagers.map(v => [v.id, v])); for (const [a, b2] of brain.triples('partner_of')) if (byP.has(a) && byP.has(b2)) { byP.get(a).partner = b2; byP.get(b2).partner = a; }
  S.hist = brain.extra?.hist || []; if (brain.extra?.ideal) IDEAL.house = brain.extra.ideal;
  if (brain.extra) { agents.leader = brain.extra.leader || null; agents.trials = brain.extra.trials || 0; agents.wins = brain.extra.wins || 0; minds.load(brain.extra.minds); soc.load(brain.extra.soc); civic.load(brain.extra.civ); weather.load(brain.extra.wx); }
  if (!brain.extra?.evo) S.evolve = true;                   // a village from before years passed by themselves: they do now
  for (const b of S.buildings) if (b.done) proveRoute(b);
  return true;
}
function seed() {                                          // first house: the nearest good site to the road
  let best = null;
  for (let z = road.z - 4; z > road.z - 34 && !best; z -= 1) for (let dx = 0; dx < 24 && !best; dx++) for (const sg of [1, -1]) {
    for (const yw of [0, 1, 7, 2, 6]) { const f = fitSite('house', road.x + sg * dx, z, yw); if (f.ok && findPath(road.x, road.z, f.ent.x, f.ent.z)) { best = f; break; } }
    if (best) break;
  }
  if (!best) return;
  const b = spawnBuilding({ id: 'b0', kind: 'house', tier: 1, yawStep: best.yawStep, built: S.year }, best, true);
  brain.addBuilding({ id: 'b0', kind: 'house', tier: 1, x: b.x, z: b.z, yaw: best.yawStep, done: true, built: S.year }, siteVec(b.x, b.z));
  // four households to begin with: people who already have a history with each other
  const wed = (x, y) => { x.partner = y.id; y.partner = x.id; }, kid = (x, y, age) => { const h = S.buildings.find(o => o.id === x.home), c = addVillager(h, true, null, { born: S.year - age, genome: childGenome(x.genome, y.genome), gen: 1, clan: x.clan, pa: x, pb: y, avoid: [x.name, y.name] }); c.trade = undefined; c.role = 'child'; c.mesh = figureFor(c); S.parents.push([x.id, c.id], [y.id, c.id]); soc.E.kin[c.id] = { par: [x.id, y.id], pt: [x.trade, y.trade].filter(Boolean), ps: 0.3 }; return c; };
  const grown = (h, age, clan) => addVillager(h, true, null, { born: S.year - age, clan });
  const f1 = grown(b, 27), f2 = grown(b, 25, f1.clan); wed(f1, f2); kid(f1, f2, 5);
  const homes = [b], shy = [[HILLS[1][0], HILLS[1][1]], [HILLS[0][0], HILLS[0][1]], [POND.x + 6.5, POND.z + 9.5], [POND2.x - 1, POND2.z - 10.5], [road.x + 2.6, road.z - 1.8]];
  for (let r = 9; r < 30 && homes.length < 4; r += 2.5) for (let k = 0; k < 14 && homes.length < 4; k++) {
    const a = k * 0.449 + r, x = Math.round(b.x + Math.cos(a) * r), z = Math.round(b.z + Math.sin(a) * r); if (x < 8 || z < 8 || x > N - 8 || z > N - 8 || shy.some(p => Math.hypot(p[0] - x, p[1] - z) < 12) || Math.hypot(x - riverX(52) - 12.5, z - 52) < 7 || homes.some(h => Math.hypot(h.x - x, h.z - z) < 8.5)) continue;
    for (const yw of [0, 1, 7, 2, 6, 3, 5]) { const f = fitSite('house', x, z, yw); if (!f.ok || !findPath(road.x, road.z, f.ent.x, f.ent.z)) continue; const id = 'b' + S.seq++, h = spawnBuilding({ id, kind: 'house', tier: 1, yawStep: yw, built: S.year }, f, true); brain.addBuilding({ id, kind: 'house', tier: 1, x: h.x, z: h.z, yaw: yw, done: true, built: S.year }, siteVec(h.x, h.z)); homes.push(h); break; }
  }
  if (homes[1]) { const o = grown(homes[1], 58), s = kid(o, o, 24), w = grown(homes[1], 23, s.clan); s.role = roleFor(s); s.mesh = figureFor(s); wed(s, w); civic.warm(o, w, -0.35); }                     // an old one, a son, and a daughter-in-law who do not quite get on
  if (homes[2]) { const p = grown(homes[2], 34), q = grown(homes[2], 33, p.clan); wed(p, q); kid(p, q, 9); kid(p, q, 13); p.friend = f1.id; civic.warm(p, f1, 0.4); }
  if (homes[3]) { const p = grown(homes[3], 21), q = grown(homes[3], 19, p.clan); civic.warm(p, q, 0.5); if (homes[2]) { const L = S.villagers.find(v => v.home === homes[2].id); civic.Z.own[homes[3].id] = L.id; civic.warm(p, L, -0.3); } }                                               // two of one family, renting from the house next door
  for (const h of homes) proveRoute(h); syncResidents(); cam.tx = b.x - 2; cam.tz = b.z - 1;
}
await loading.stage(0.8, 'Calling the village home…', 0.89, 600);
let booted = false, restored = false;
try { restored = restore(await carried); } catch (e) { console.warn('restore failed', e); brain.reset(); }
if (!restored) seed();
booted = true; refreshGround(); layRoads(); refreshTools();
reindexSites(); renderRes(); renderEvo();
if (S.buildings[0] && restored) { cam.tx = S.buildings[0].x - 2; cam.tz = S.buildings[0].z - 1; }

// ------------------------------------------------------------------ the adventure: a wayfarer, four shrines, one bell
function setMode(m) {
  S.mode = m; quest?.setMode(m);
  if (m === 'adv') { if (S.speed > 1) { S.speed = 1; $('#b-speed').setAttribute('aria-pressed', false); $('#b-speed').querySelector('b').textContent = '1×'; } setTool('select'); select(null); S.selectedP = null; toggleLedger(false); }
  else toast('Build mode. The wayfarer waits; tap the figure by the clock to return.');
  renderRes();
}
$('#b-hero').onclick = () => setMode('adv');
const disc = (x, z, r, fn) => { for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) if (inb(i, j) && Math.hypot(i + 0.5 - x, j + 0.5 - z) <= r) fn(ci(i, j)); };
await loading.stage(0.9, 'Lighting the lanterns…', 0.935, 400);
quest = createQuest({
  loading,
  R, S, cam, canvas, walkable, groundY, inbounds: inb, nearestWalkable, findPath, road, roadDist, project, toast, fitSite, suggest, startBuilding, chronicle, renderRes, ageOf, persist, setMode, agents, soc, minds, brain, weather, showMinds: () => showcase.refresh(),
  beyond, roam: () => roam, reterrain, blockers: scen.blockers, rocks: [...scen.blockers.filter(b => b.rr), ...STONES.filter(s => s.top > 0.30).map(s => ({ x: s.x, z: s.z, rr: s.w, low: true }))],      // boulders, and the stones in and along the water that are more than a step high
  solid: (i, j) => !inb(i, j) || !!tree[ci(i, j)] || !!occ[ci(i, j)],
  free: (i, j) => inb(i, j) && !!base[ci(i, j)] && !occ[ci(i, j)] && !tree[ci(i, j)] && !bridgeId[ci(i, j)] && !reserved[ci(i, j)],
  block: (x, z, r) => disc(x, z, r, (q) => { tree[q] = 1; base[q] = 0; bare[q] = 1; }),          // a prop stands here: nothing walks or builds through it
  keepClear: (x, z, r) => disc(x, z, r, (q) => { sacred[q] = 1; }),
  kept: (i, j) => !inb(i, j) || !!sacred[ci(i, j)],
  bare: (x, z, r) => disc(x, z, r, (q) => { bare[q] = 1; }),                                       // trodden or paved: no grass, but feet may pass
  shade: (x, z, r, k = 0.45) => { siteShade.push([x, z, r, k]); },
  deck: (i, j, y) => { if (inb(i, j)) bridgeY[ci(i, j)] = y; },                                    // planks over water: feet may pass at this height
  // a blow from the staff helps a building along
  civic, removeVillager, trs: M.trs, town, kinds: KIT, renderEvo: () => renderEvo(),
  // somebody opens a business: the best place near the road for it, or failing that any level ground. What it is made of has been paid for by whoever is opening it
  openTrade: (kind) => {
    if (S.buildings.filter(b => !b.done).length > 3) return null; const L = suggest(kind, 5).map(s => s.fit), far = (f) => Math.hypot(f.x - road.x, f.z - road.z), c = KIT[kind].cost[0]; for (let i = 0; i < 960 && L.length < 6; i++) { const q = 10 + i * 0.07, a = i * 2.399,      /* (out to 77 m from the road's head: ten businesses want more ground than nine did) */ x = road.x + Math.cos(a) * q, z = road.z + Math.sin(a) * q; if (x < 7 || z < 7 || x > N - 7 || z > N - 7) continue; for (let y = 0; y < 8; y++) { const f = fitSite(kind, x, z, y); if (f.ok) { L.push(f); break; } } }
    const roads = L.filter(f => findPath(road.x, road.z, f.ent.x, f.ent.z)).sort((a, b) => far(a) - far(b)), f = roads[0]; if (!f) return null; for (const k of Object.keys(c)) S.res[k] += c[k]; return startBuilding(kind, f);
  },
  raise: (kind) => { const s = suggest(kind, 5)[0]; if (!s) return null; const c = KIT[kind].cost[0]; for (const k of Object.keys(c)) S.res[k] = Math.max(S.res[k] || 0, c[k]); const b = startBuilding(kind, s.fit); if (b) completeBuilding(b, true); return b; },      // put up at once
  passDays: (n) => { if (S.evolve) S.yearT += Math.min(YEAR_LEN * 0.9, YEAR_LEN * 0.07 * n); },
  flora, M, built: (x, z) => !!occ[ci(Math.floor(x), Math.floor(z))] || !!roadCell[ci(Math.floor(x), Math.floor(z))],
  // a tree has been felled (or has grown again): its ground is free to walk and build on, or no longer
  treeGone, raze: (b) => demolish(b, true), get HALL() { return ground.HALL; },
  fps: (next) => { if (next) { fpsAt = (fpsAt + 1) % 4; try { localStorage.setItem('kawabe-fps', String(fpsAt)); } catch { /* for this visit only */ } } return ['Auto', 'Up to 60', 'Steady 30', 'Every frame the screen shows'][fpsAt] + (fpsAt === 0 && steady ? ' (30)' : ''); },
  strikeSite: (x, z) => { let hit = false; for (const b of S.buildings) if (!b.done && !b.paused && Math.hypot(b.x - x, b.z - z) < (b.kind === 'bridge' ? b.fit.L / 2 + 3 : 5)) { b.t = Math.min(0.999, b.t + 0.07); hit = true; } return hit; },
  level: () => quality.level, cast,
  pace: (next) => { if (next) { paceAt = (paceAt + 1) % PACES.length; try { localStorage.setItem('kawabe-pace', String(PACES[paceAt])); } catch { /* for this visit only */ } } return PACES[paceAt] + ' min'; },
  setHour: (h) => { S.scene = h; if (h != null) S.hv = h; }, film: () => film?.offer(), cycleLight: () => $('#b-dusk').click(), gfx: (next) => next ? quality.cycle() : quality.label, measure: () => bench.run(), toggleEvolve: () => $('#b-evo').click(), setEvolve: (on) => { if (S.evolve !== on) $('#b-evo').click(); }, openLedger: () => toggleLedger(true), newGame: () => $('#b-new').click(),
  // each voice that wakes brings people back: the village raises something
  storyBuild: (kind) => { try { S.res.wood += 30; S.res.stone += 20; S.res.rice += 10; const s = suggest(kind, 5)[0]; if (s && startBuilding(kind, s.fit)) chronicle(kind === 'house' ? 'A family raised a house as the season turned' : 'A storehouse went up for the harvest'); renderRes(); } catch (e) { console.warn('story build failed', e); } },
});
pathCost = (k) => (quest.steer ? quest.steer.cost(k) : 1);
roam = createRoam({ R, beyond, flora, low: LOW, homeGrass: () => rebuildGrass(), setChunks: (list) => { grassChunks = list; },
  homeBlocked: (x, z) => { const i = Math.floor(x), j = Math.floor(z); return i >= 0 && j >= 0 && i < N && j < N && !!(occ[ci(i, j)] || roadCell[ci(i, j)] || bare[ci(i, j)]); } });
roam.onBlock = (list) => quest.quarry.add(list); roam.onFree = (list) => quest.quarry.remove(list); window.__roam = roam;
await loading.stage(0.94, 'Finding the old places…', 0.955, 300);
quest.load(restored ? brain.extra?.adv : null, restored);
if (quest.sites.placedNow) S.dirtyRoads = true;             // old places have just taken ground: the village's paths are laid again round them
if (!restored) weather.settle();
quest.lands.arrive(quest.fresh);                           // coming in over the pass from another valley, if so
const showcase = createShowcase({ root: $('#mbody'), S, brain, minds, agents, ageOf, voices: () => quest.talk.state(), folk: () => quest.folk.stats(), music: () => quest.music.stats(), matsynth: () => R.matsynth, persist });      // the Minds panel
setMode('adv'); refreshGround();

// ------------------------------------------------------------------ frame
const mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const angTo = (a, b) => { let d = (a - b) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832; return d; };
function norm(v) { const l = Math.hypot(...v); return v.map(x => x / l); }
let last = performance.now();
let fpsAt = 0, steady = false, dragging = 0, easeN = 0, easeWait = 40, easeTry = 0; try { fpsAt = clamp(+localStorage.getItem('kawabe-fps') | 0, 0, 3); } catch { /* as it comes */ }
let ftAvg = 16, ftN = 0, frameErrors = 0, frameRun = 0;
let drawn = 0, opened = false; const pace = createPace();
let restAt = 0;
function frame(now) {
  if (leaving) return;
  if (filmIdle) return requestAnimationFrame(frame);      // the film is being made into a video: it asks for its own frames
  // A piece is being played over the valley (js/music.js): the valley is drawn only twice a second, and what the phone has goes to the strings
  if (quest && quest.U.musicOpen && !window.__hold) { if (now - restAt < 480) { last = now; return requestAnimationFrame(frame); } restAt = now; last = now - 16; }
  // A fast screen is not answered every time (js/pace.js)
  if (!window.__hold && !steady && fpsAt !== 2 && opened && !pace.due(now, fpsAt, R.stats.gpu != null ? { chip: R.stats.gpu, code: cpuAvg } : null)) return requestAnimationFrame(frame);
  // A steady thirty looks smoother than forty-odd that come unevenly, and keeps a phone cool. Asked for, or chosen when a device cannot hold sixty even at its least
  if ((fpsAt === 2 || (fpsAt === 0 && steady)) && !window.__hold && now - last < 29) return requestAnimationFrame(frame);
  try { tick(now); if (++frameRun > 60) frameErrors = 0; }
  catch (e) { frameRun = 0; if (frameErrors++ < 5) console.error('frame error', e); if (frameErrors === 3) trouble('The game stopped drawing: ' + (e?.message || e)); }   // never fail silently
  if (!opened && (++drawn >= 2 || frameErrors >= 3)) { opened = true; loading.done(); if (!window.__hold && !LAND && !navigator.webdriver && film && !film.seen()) film.offer({ welcome: true });      // the first time: the opening film is offered (and needs a tap, for its song)
 if (!window.__hold) setTimeout(() => { R.matsynth.start(); }, 2600); }      // the card goes once the valley has really been drawn (or cannot be: then the trouble note must show). Once: on the far road it is brought back, and stays
  requestAnimationFrame(frame);
}
// Is this ball hidden behind the lie of the land? The ground's heights are to hand, so a few lines of sight settle it, far cheaper than asking the GPU.
// Three lines to the top of the thing: all of them must run into the hill, and well below its face, before it is left out.
const LAND_H = GROUND.heights, LAND_W = GROUND.n, landY = (x, z) => { const i = Math.round((x + 30) / 0.75), j = Math.round((z + 30) / 0.75); return i < 0 || j < 0 || i >= LAND_W || j >= LAND_W ? -99 : LAND_H[i + j * LAND_W]; };
let eyeNow = [0, 0, 0];
function behindHill(x, top, z, r) {
  const [ex, ey, ez] = eyeNow, dx = x - ex, dz = z - ez, d = Math.hypot(dx, dz); if (d < 26 + r) return false; const sx = -dz / d * r, sz = dx / d * r;
  for (const s of [0, -1, 1]) { const tx = x + sx * s, tz = z + sz * s; let clear = true; for (let k = 1; k < 15; k++) { const f = k / 15, y = ey + (top + 0.6 - ey) * f; if (d * f > d - r * 1.2) break; if (landY(ex + (tx - ex) * f, ez + (tz - ez) * f) > y + 0.8) { clear = false; break; } } if (clear) return false; }
  return true;
}
let riverSeen = true, riverIn = 0;
function riverInView() { if (--riverIn > 0) return riverSeen; riverIn = 6; return riverSeen = lookForRiver(); }
function lookForRiver() {                                   // is any water before the camera? (the mirror picture is only made when it is)
  const W = pane.w, H = pane.h, see = (x, z) => { const p = project([x, WATER_Y, z]); return p && p[0] > -W * 0.3 && p[0] < W * 1.3 && p[1] > -H * 0.2 && p[1] < H * 1.25; };
  for (let z = cam.tz - 60; z <= cam.tz + 60; z += 5) if (see(riverX(z), z)) return true; return see(POND.x, POND.z) || see(POND2.x, POND2.z);
}
let cpuAvg = 0; const bench = createBench({ R, quality, cpu: () => cpuAvg, toast });
// One line in the browser's console for whoever wants to know what the graphics are doing: near the start, a while later, and whenever the level or the picture's
// size changes. On a computer the chip is also asked, one frame in eight, how long the frame took it (R.stats): the frame clock only sees how often the screen was served.
let seen = 0; const PROBE = R.chip.desk || PC(), WARM = 60, r1 = (v) => (v == null ? null : +v.toFixed(1));
// The same in a few words, for a mouse resting on the menu button (a computer's screen only: index.html) and for the panel
const sayGraphics = () => `${quality.label} · ${Math.round(quality.scale * 100)}% size · ${ftAvg.toFixed(0)} ms a frame` + (R.stats.gpu != null ? ` · chip ${R.stats.gpu.toFixed(1)} ms` : '');
// (on a Mac, a second line: the game's own code time, how soon the chip reported a frame done, and what the chip is)
const sayPasses = () => `code ${cpuAvg.toFixed(1)} ms` + (R.stats.done != null ? ` · done in ${R.stats.done.toFixed(1)} ms` : '') + (steady ? ' · steady thirty' : '') + (R.chip.cores ? ` · ${R.chip.name}, ${R.chip.cores} cores` : '');      /* (the single passes are left to the console line: on an Apple chip they overlap in time and say nothing one by one) */
const gfxTip = $('#gfxtip'); function tipGraphics() { if (!gfxTip) return; const more = PROBE ? sayPasses() : '', t = 'Graphics: ' + sayGraphics() + (more ? '\n' + more : ''); if (gfxTip.textContent !== t) gfxTip.textContent = t; } tipGraphics();
function tellGraphics(why, frame = ftAvg) {
  try {
    const s = R.stats, [w, h] = R.size, [W0, H0] = R.full;
    console.info('[kawabe] graphics ' + JSON.stringify({ why, chip: R.chip.name, says: [R.chip.vendor, R.chip.arch].filter(Boolean).join(' '), cores: R.chip.cores, small: LOW, lean: R.lean, level: quality.label, size: Math.round(quality.scale * 100), drawn: `${w}x${h}`, screen: `${W0}x${H0}`, dpr: +(window.devicePixelRatio || 1).toFixed(2), frames: seen, pace: steady ? 'steady 30' : ['auto', 'up to 60', 'steady 30', 'all'][fpsAt], screenHz: Math.round(1000 / pace.beat), every: pace.every, frame: r1(frame), code: r1(cpuAvg), chipMs: r1(s.gpu), doneMs: r1(s.done), passes: Object.fromEntries(Object.entries(s.ms).map(([k, v]) => [k, r1(v)])) }));
  } catch { /* a line for the curious; never in the way */ }
}
function tick(now) { if (bench.on) { last = now; return; } const t0 = performance.now(); try { step(now); } finally { cpuAvg += (performance.now() - t0 - cpuAvg) * 0.05; } }
function step(now) {
  pane.w = canvas.clientWidth; pane.h = canvas.clientHeight;
  if (!window.__hold && drawn > 4 && quality.crawl(now - last)) ftAvg = 16;
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;      // never a step backwards: the first frame's stamp can predate the end of start-up
  const filming = !!film?.on; if (filming && film.mode === 'live' && !film.clock(dt)) return;      // the opening film (js/film.js): the game stands still while it runs
  if (!window.__hold && film?.mode !== 'save') {                                    // keep the frame rate: thin or thicken the grass to suit this device
    ftAvg += (dt * 1000 - ftAvg) * 0.06;
    seen++; if (PROBE && !(seen & 7)) R.stats.once = true; if (PROBE && seen === WARM) R.stats.gpu = R.stats.done = null;      /* (the first second is not typical: shaders are still being made ready. The chip is asked afresh after it) */
    if (seen === 150 || seen === 1500 || seen === 4000) tellGraphics(seen === 150 ? 'start' : seen === 1500 ? 'a while in' : 'settled');
    if (++ftN > 45) { ftN = 0; const was = quality.level, wasSize = quality.scale, read = ftAvg, capped = fpsAt === 2 || (fpsAt === 0 && steady); const part = capped ? 0.52 : 1, st = R.stats, work = PROBE && seen > WARM && st.gpu != null && now - (st.gpuAt || 0) < 4000 ? { code: cpuAvg * part, chip: st.gpu * part, done: st.done == null ? undefined : st.done * part } : null; if (easeTry > 0) { if (--easeTry === 0 && ftAvg > 21) { steady = true; easeWait = Math.min(1600, easeWait * 2); ftAvg = 33; } } else quality.settle(ftAvg * part, work);      /* (while sixty is on trial nothing is given up: see below) */
      if (fpsAt === 0 && !steady) { dragging = ftAvg > 21 && quality.stuck ? dragging + 1 : 0; if (dragging > 5) { steady = true; ftAvg = 33; } }
      else if (PROBE && fpsAt === 0 && steady) { easeN = quality.scale === 1 && ftAvg < 37 ? easeN + 1 : 0; if (easeN > easeWait) { steady = false; dragging = easeN = 0; easeTry = 3; } }      /* (a Mac: after a minute of a steady thirty at full size, sixty is tried for two seconds. If frames do not come sooner, the thirty returns with nothing given up, and the next trial waits twice as long) */ if (quality.level !== was || quality.scale !== wasSize) { tellGraphics('changed', read); st.gpu = st.done = null; if (quality.level !== was) for (const k in st.ms) delete st.ms[k]; } tipGraphics();      /* (after a change the chip is asked afresh, at the new size) */ if (quality.level !== was) ftAvg = 16; if (ftAvg > (capped ? 40 : 26) && quality.floor && grassQ > 0.2) grassQ = Math.max(0.2, grassQ * 0.75); else if (ftAvg < 18.5 && grassQ < 1) grassQ = Math.min(1, grassQ * 1.12); }
  }
  S.time += dt;
  const lapse = !filming && lapsing();
  if (filming) film.sim(dt);
  else {
    const hr = S.min / 60, dMin = lapse ? 0 : dt * 1440 / daySecs() * (hr > 20.5 || hr < 5 ? 1.5 : 0.84); S.min += dMin;      // (the night goes by quicker than the day)
  { const want = S.scene ?? { auto: lapse ? 10.2 : S.min / 60, day: 12, dusk: 18.3, night: 23.5 }[S.light];      // (S.scene: the hour a scene is played at, js/scenes.js; the valley's own clock goes on behind it)
    let dh = ((want - S.hv) % 24 + 36) % 24 - 12; S.hv = (S.hv + dh * Math.min(1, dt * (S.light === 'auto' ? 8 : 1.6)) + 24) % 24; }
  if (S.min >= 1440) { S.min -= 1440; S.day++; if (!S.evolve && S.year === 800) $('#day').textContent = `${LAND ? S.season || 'Spring' : 'Spring'} · Day ${S.day}`; }
  if (S.evolve) {
    S.yearT += dt * YEAR_LEN / (lapse ? LAPSE[S.speed] : daySecs() / 2); let guard = 0; const most = S.villagers.length > 80 ? 1 : 3; while (S.yearT >= YEAR_LEN && guard++ < most) { S.yearT -= YEAR_LEN; newYear(); } if (S.yearT > YEAR_LEN * 2) S.yearT = YEAR_LEN * 2;
    S.councilT += dt * (lapse ? S.speed * 0.6 : 0.09); S.councilReal = (S.councilReal || 0) + dt; if (S.councilT > 3.5 && S.councilReal > 0.8) { S.councilT = 0; S.councilReal = 0; council(); }
  }
  const mm = Math.floor(S.min), tt = lapse ? 'Years pass' : `${String((mm / 60) | 0).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`; if ($('#time').textContent !== tt) $('#time').textContent = tt;
  S.tick += dt * S.speed; if (S.tick > 3) { S.tick = 0; economy(); }
  S.saveT += dt; if (S.saveT > 20) { S.saveT = 0; persist(); offerSnapshot(); }
  if (quest.U.mindsOpen && (S.mindsT = (S.mindsT || 0) + dt) > 0.7) { S.mindsT = 0; showcase.refresh(); }      // the Minds panel shows live numbers
  if ((S.stoneT = (S.stoneT || 0) - dt) < 0) { S.stoneT = 1.5; layStones(); }
  S.dirtyT = (S.dirtyT || 0) + dt;
  if (S.dirtyT > (S.speed >= 16 ? 4 : 1.5) && (S.dirtyRoads || S.dirtyGround || S.dirtySites)) {     // batched follow-up for fast evolution
    S.dirtyT = 0;
    if (S.dirtySites) { S.dirtySites = false; reindexSites(); }
    if (S.dirtyRoads) { S.dirtyRoads = false; S.dirtyGround = false; layRoads(); rebuildAO(); }
    else if (S.dirtyGround) { S.dirtyGround = false; refreshGround(); }
  }
  S.inspT = (S.inspT || 0) + dt; if (S.inspT > 1 && S.selectedP) { S.inspT = 0; renderInspector(false); }

  // advance build clocks; impact sounds only when time crosses a marker in forward playback
  for (const b of S.buildings) {
    if (b.done) continue;
    if (!b.paused && !b.scrub) {
      b.t = Math.min(1, b.t + dt * Math.min(S.speed, 16) / KIT[b.kind].dur);
      if (S.speed <= 4) for (const m of b.tl.marks) if (m.t > b.prevT && m.t <= b.t) tock(b);
      b.prevT = b.t;
      if (b.t >= 1) completeBuilding(b);
    }
  }
  quest?.hazards.step(dt); ground?.step(dt, S.speed); stepVillagers(dt * S.speed); civic.live(dt, atLeisure); quest?.street.tick(dt); quest?.animals.tick(dt);
  for (let i = (window.__warp | 0) || 1; i > 0; i--) quest.update(dt);   // (__warp: test hook that runs the adventure faster than the clock)
  }
  const qv = quest.view(); camKick = qv.kick;

  // camera + light
  const { eye, target, base = target } = camVectors(); eyeNow = eye; const asp = (filming && film.aspect) || pane.w / Math.max(1, pane.h);
  VP = M.mul(M.persp(cam.fov, asp, 1, 1200), M.lookAt(eye, target, [0, 1, 0]));
  // --- day and night: the sun climbs and sets, then the moon takes over
  const el = Math.sin((S.hv - 6) / 12 * Math.PI), az = (S.hv - 6) / 12 * Math.PI, moon = el < -0.1;
  const dayL = sstep(-0.12, 0.13, el), nightL = sstep(0.06, 0.28, -el), warm = Math.exp(-(((el - 0.05) / 0.3) ** 2)), amb = sstep(-0.36, 0.06, el), glow = 1 - sstep(-0.05, 0.3, el);
  S.nightF = 1 - amb;
  const sun = norm(moon ? [-Math.cos(az) * 0.6, Math.max(0.4, -el * 0.8), 0.5] : [Math.cos(az) * 0.8, Math.max(0.17, el * 0.85), 0.45]), r = clamp(cam.dist * 0.85, 22, 62);
  const lightVP = M.mul(M.ortho(-r, r, -r, r, 1, 220), M.lookAt([base[0] + sun[0] * 110, sun[1] * 110, base[2] + sun[2] * 110], base, [0, 1, 0]));
  // --- seasons follow the year; at high speed they are damped so the valley does not strobe
  // and otherwise they go by the sun (js/weather.js)
  if (!filming && !quest.U.paused && dt > 0) weather.step(dt, lapse ? { rate: 1 / LAPSE[S.speed], lapse: true, calm: 1 - clamp(LAPSE[S.speed] / 6, 0, 1) } : { rate: 1 / (daySecs() * SEASON_DAYS * 4) });
  if (roam && !filming && !quest.room) roam.update(cam.tx, cam.tz);
  const wx = weather.now, bloom = wx.bloom, autumn = wx.autumn, snow = Math.max(wx.lie, (quest.mountain?.snow || 0) * 0.96); S.season = weather.season;
  quest.sound?.air({ rain: wx.rain, wind: Math.max(0, wx.wind - 0.75, (quest.air?.wind || 0) * 1.3, quest.air?.high ? 0.9 : 0) / 1.5, indoors: !!quest.room });
  if (S.season !== S.seasonShown) { S.seasonShown = S.season; renderEvo(); }
  // where the low ground lies about the wayfarer, and how far this is mountain country: fog settles to the one, and a sea of cloud gathers in the other (most at dawn, after rain and in fog)
  if ((fogWait -= dt) <= 0) {
    fogWait = 0.4; let lo = 1e9; for (let k = 0; k < 16; k++) { const a = k * 2.4, far = 4 + k * 3.4; lo = Math.min(lo, heightAt(cam.tx + Math.cos(a) * far, cam.tz + Math.sin(a) * far, false)); }
    fogAim = Math.max(WATER_Y, lo); const when = 0.34 + 0.66 * Math.exp(-(((S.hv - 6.6) / 2.2) ** 2)) + 0.20 * Math.exp(-(((S.hv - 19) / 2.0) ** 2)) + 0.28 * (moon ? 1 : 0) + 0.7 * wx.fog + 0.3 * wx.wet;
    peaksAim = quest?.room ? 0 : clamp(beyond.weight(cam.tx, cam.tz) * beyond.mount(cam.tx, cam.tz) * 1.5, 0, 1) * clamp(when, 0, 1);
  }
  { const k = fogSet ? Math.min(1, dt * 0.7) : 1; fogSet = true; fogBase += (fogAim - fogBase) * k; peaksNow += (peaksAim - peaksNow) * k; }
  const high = norm([Math.cos(az) * 0.8, skySine(el), 0.45]), after = sstep(0.04, -0.20, el);      // the sun as the sky sees it; how far on the afterglow is
  const d = glow, c3 = (n3, dy, dk) => mixv(n3, mixv(dy, dk, warm), amb);
  const G = {
    viewProj: VP, lightVP, sunDir: [...sun, 1 - amb], sunCol: [...(moon ? [0.30, 0.38, 0.58].map(v => v * nightL) : mixv(mixv([1.10, 0.98, 0.81], [1.2, 0.60, 0.34], warm), [1.30, 0.50, 0.24], 0.75 * (1 - sstep(0.0, 0.20, el))).map(v => v * dayL)), snow],
    sky: [...c3([0.115, 0.15, 0.27], [0.52, 0.58, 0.62], mixv([0.90, 0.74, 0.86], [0.44, 0.48, 0.82], after)), autumn], ground: [...mixv(c3([0.05, 0.06, 0.10], [0.36, 0.37, 0.28], [0.62, 0.48, 0.47]), c3([0.10, 0.12, 0.18], [0.54, 0.60, 0.68], [0.70, 0.60, 0.68]), snow * 0.85), bloom],      // (snow throws back far more than turf does, and it throws it back white)
    fires: fallsMist && (qv.ice || 0) < 0.5 ? [...(quest?.fires.filter(f => !f.gone) || []), fallsMist] : quest?.fires.filter(f => !f.gone), camPos: [...eye, qv.ice], lamp: qv.lamp, lampCol: qv.lampCol, hero: qv.hero, fog: [...c3([0.04, 0.06, 0.12], [0.78, 0.86, 0.84], mixv([1.00, 0.74, 0.50], [0.34, 0.34, 0.54], after)), 0.0042], time: S.time, dt, hidden: cam.pitch < 0.75 ? behindHill : null, grassThick: grassQ, look0: target, night: S.nightF, dusk: d, fov: cam.fov, dist: cam.dist, quality: quality.level, scale: quality.scale, sunTrue: high, glow: [...onClouds(high[1]), el > -0.42 ? eyeOpen(high[1]) * sstep(-0.42, -0.24, el) : 0], cover: clamp(0.42 + 0.22 * Math.sin(S.time * 0.004 + S.day * 2.1) + 0.12 * autumn + 0.25 * snow, 0, 1),
    mist: clamp(0.16 + 0.95 * Math.exp(-(((S.hv - 6.4) / 1.7) ** 2)) + 0.16 * Math.exp(-(((S.hv - 20) / 1.8) ** 2)) + 0.18 * autumn + 0.10 * snow, 0, 1) * (reduceMotion.matches ? 0.6 : 1),
    base: fogBase, peaks: peaksNow, lies: wx.lie, under: camUnder && !quest?.room && !film?.on,
    blur: window.__hold ? window.__blur || 0 : reduceMotion.matches ? 0 : Math.min(1, 0.016 / Math.max(dt, 0.004)) * 0.55, look: gradeFor({ warm, amb, morning: S.hv < 12, low: 1 - sstep(-0.02, 0.20, el), autumn, snow, bloom }),
    shadowSoft: 0.17 / (2 * r), dof: S.mode === 'adv' ? 2.4 : 4, bloom: (0.55 + 0.08 * d) * (1 - 0.6 * snow), grassDraws: grassChunks.filter(c => Math.hypot(c.x - cam.tx, c.z - cam.tz) < cam.dist * 0.95 + 34).map(c => ({ first: c.first, count: Math.floor(c.count * grassQ * (quest.air?.thin ?? 1)) })), sway: reduceMotion.matches ? 0 : wx.wind,
  };
  weatherLight(G, weather, reduceMotion.matches);
  if (filming) film.grade(G);

  if (quest.room) {                                        // indoors the valley is not drawn at all, only the room (js/rooms.js)
    const op = [], bl = [], rr = 9, tg = [quest.room.cx, quest.room.y + 0.5, quest.room.cz]; G.lightVP = M.mul(M.ortho(-rr, rr, -rr, rr, 1, 220), M.lookAt([tg[0] + sun[0] * 110, tg[1] + sun[1] * 110, tg[2] + sun[2] * 110], tg, [0, 1, 0])); G.shadowSoft = 0.17 / (2 * rr); G.wx = [0, 0, 0, 0]; G.fog[3] = 0.005; G.look = gradeFor({ warm: 0.35, amb: 1, morning: false, low: 0, autumn: 0, snow: 0, bloom: 0 }); quest.rooms.frame(G, dt, op, bl);
    const snap = window.__snap; window.__snap = null; if (!window.__hold || snap || (window.__step > 0 && window.__step--)) R.frame(G, op, [], bl, snap); for (const m of S.marks) m.el.style.display = 'none'; insp.hidden = true; return;
  }
  objSky.set(M.trs(eye[0], eye[1], eye[2], 0), null, 1, 2);
  // the far mountains keep their distance: past the valley's own ground they go with the wayfarer, a skyline and no wall
  { const dx = target[0] - clamp(target[0], 0, N), dz = target[2] - clamp(target[2], 0, N); objPeaks.set(M.trs(dx, -Math.min(22, Math.hypot(dx, dz) * 0.09), dz, 0), null, 1); }
  G.last = [{ mesh: terrain, obj: objTerrain, count: terrain.count, kind: 3 }, { mesh: peaks, obj: objPeaks, count: peaks.count, noShadow: true }, { mesh: sky, obj: objSky, count: sky.count, noShadow: true, kind: 2 }];      // drawn after everything that stands on it or before it, so that what is hidden is never shaded
  const opaque = [{ mesh: scenery, obj: objStatic, count: scenery.count }, { mesh: marker, obj: objMarker, count: marker.count }];
  if (falls) opaque.push({ mesh: fallsRocks, obj: objStatic, count: fallsRocks.count, still: true });
  const blended = [], wet = [{ mesh: water, obj: objStatic, count: water.count }];
  if (roam && !filming) roam.collect(G.last, wet, opaque, objStatic);
  G.last.push(G.last.splice(2, 1)[0]);      // (the sky is painted last of all, where nothing else has been)
  for (const b of S.buildings) {
    const st = clockState(b, b.t);
    opaque.push({ mesh: b.mesh, obj: b.obj, count: st.settled, still: b.done });
    if (st.active) { const m = b.model.slice(); m[13] += st.active.lift; b.obj2.set(m, b === S.selected ? [1, 0.93, 0.7, 0.14] : null); opaque.push({ mesh: b.mesh, obj: b.obj2, first: st.active.first, count: st.active.count }); }
    const sa = scaffoldAlpha(b.t);                       // temporary: gone at t = 1 and on cancel
    if (sa > 0) { b.objS.set(b.model, null, sa); blended.push({ mesh: b.scaf, obj: b.objS, count: b.scaf.count }); }
    b.stageNow = st.stage;
  }
  const airy = quality.level > 1, still = reduceMotion.matches;      // on the higher levels petals and fireflies are particles that a compute shader moves
  if (airy) { const c = FALL || (bloom > 0.25 ? [0.96, 0.78, 0.82] : autumn > 0.2 ? [0.80, 0.42, 0.14] : null); G.petals = { col: c || [1, 1, 1], many: still || !c || snow > 0.5 ? 0 : FALL ? (autumn > 0.2 ? 1 : 0.4) : c[1] > 0.6 ? bloom : autumn }; G.fireflies = still ? 0 : (S.season === 'Summer' ? 0.42 : S.season === 'Spring' ? 0.22 : 0.05); const air = quest?.beasts?.air(); if (air && !still) { G.petals = { col: air.col, many: air.many }; G.fireflies = snow > 0.3 ? 0 : Math.max(G.fireflies, air.flies); } }
  { const H = quest.H, mv = H.amp > 0.25, touch = airy ? R.disturb : null; koi.step(dt, target, { x: H.x, z: H.z, moving: mv && S.mode === 'adv' }, qv.ice, opaque, touch, (x, z) => { if (airy) R.emit({ x, y: WATER_Y + 0.08, z, n: 9, speed: 1.6, col: [0.85, 0.97, 1.05] }); });
    if (airy && S.mode === 'adv' && qv.ice < 0.3 && mv && (wadeT -= dt) < 0) { const g0 = groundY(H.x, H.z); if (g0 < WATER_Y + 0.02) { wadeT = 0.13; R.disturb(H.x, H.z, 0.34, 0.045); if (Math.random() < 0.5) R.emit({ x: H.x, y: WATER_Y + 0.05, z: H.z, n: 5, speed: 1.2, col: [0.85, 0.97, 1.05] }); } } }      // whoever wades leaves rings and a little spray
  if (falls) G.falls = [{ mesh: fallsMesh, obj: objStatic, count: fallsMesh.count }];
  G.waterSeen = !G.under && riverInView(); if (G.under) wet.length = 0;
  if (!reduceMotion.matches) {                             // blossom in spring, leaves in autumn, snow in winter
    if (airy) { /* (see above) */ } else if (FALL) { if (snow < 0.5) { objPetals.set(null, FALL, 1, 1); opaque.push({ mesh: petals, obj: objPetals, count: Math.floor(petals.count * (autumn > 0.2 ? 1 : 0.45) / 3) * 3, noShadow: true }); } }      // a maple or ginkgo valley sheds its own colour, most of all in autumn
    else if (bloom > 0.25) { objPetals.set(null, null, 1, 1); opaque.push({ mesh: petals, obj: objPetals, count: Math.floor(petals.count * bloom / 3) * 3, noShadow: true }); }
    else if (autumn > 0.2 && bloom <= 0.25) { objPetals.set(null, [0.80, 0.42, 0.14, 0.9], 1, 1); opaque.push({ mesh: petals, obj: objPetals, count: Math.floor(petals.count * autumn / 3) * 3, noShadow: true }); }
  }
  if (S.plot && plotRing && S.mode !== 'adv') opaque.push({ mesh: plotRing.mesh, obj: objPlot, count: plotRing.mesh.count, noShadow: true }); if (roadMesh) opaque.push({ mesh: roadMesh, obj: objStatic, count: roadMesh.count, noShadow: true });
  const vw = pane.w, vh = pane.h, edge = Math.max(vw, vh) * 0.22;
  for (const v of S.villagers) {
    const gy = groundY(v.x, v.z), on = project([v.x, gy + 0.9, v.z]);
    if (!on || on[0] < -edge || on[0] > vw + edge || on[1] < -edge || on[1] > vh + edge) continue;      // out of sight (with room for a long shadow): not drawn
    const m = M.trs(v.x, gy, v.z, v.yaw), a = S.year - v.born, sc = FIG * (a < 14 ? 0.56 + a * 0.024 : a < 18 ? 0.9 + (a - 14) * 0.025 : a > 62 ? 0.95 : 1); for (let i = 0; i < 12; i++) if ((i & 3) !== 3) m[i] *= sc;
    const held = v.hold > 0, still = !v.flee && (held || !!v.fall || (!v.path && v.wait > 0)), night = S.nightF > 0.6;
    if (v.inn || (still && !held && night && v.now === 1 && S.nightF > 0.85)) continue;                          // asleep indoors
    v.amp = (v.amp || 0) + clamp((v.fall || v.stag > 0 ? 0 : v.flee ? 1.3 : v.path && !held && !v.chat ? 1 : 0) - (v.amp || 0), -dt * 5, dt * 5);          // stride eases in and out
    // what the body is doing: walking (with a lantern after dark), or the action that fits the chosen activity (js/anim.js)
    if (!v.anim) v.anim = createPlayer();
    const moving = !still || v.amp > 0.05, hx = quest.H.x - v.x, hz = quest.H.z - v.z, hd = S.mode === 'adv' ? Math.hypot(hx, hz) : 99, turn = hd < 7 ? angTo(Math.atan2(hx, hz), v.yaw) : 9;
    v.waveT = Math.max(0, (v.waveT || 0) - dt); if (hd < 4.5 && hd > 1.5 && !held && !moving && !v.waveT && Math.abs(turn) < 1.2 && (v.now === 2 || v.now === 4 || v.now === 5 || a < 14)) v.waveT = 26;     // a wave for the wayfarer, now and then
    const fell = quest.street.pose(v), act = fell ? fell.act : moving ? null : held ? 'listen' : v.chat ? (v.chat.line ? 'talk' : 'listen') : v.waveT > 24.2 ? 'wave' : v.now === 3 ? (v.role === 'merchant' ? 'talk' : 'work') : v.now === 0 ? 'forage' : v.now === 1 ? 'sit' : (v.now === 2 || v.now === 5) ? 'talk' : null;
    const brolly = !act && !fell && quest.hazards.brolly(v), sees = Math.abs(turn) < 1.5 && (held || moving || act === 'wave' || act === 'talk' || !act);
    const j = v.anim.pose(dt, { amp: v.amp * 0.85, phase: v.bob, act, u: fell ? fell.u : undefined, look: sees && !fell ? turn : null, stoop: (a > 62 ? 0.2 : 0) + (v.mood ? v.mood.grief * 0.22 : 0), props: brolly ? UMB : moving && night && a >= 14 ? LAN_R : 0 });
    if (brolly) { const k = 1.62 * sc / FIG, c = Math.cos(v.yaw), s = Math.sin(v.yaw), hx = -0.17 * k, hz = 0.12 * k; quest.hazards.open.push([v.x + c * hx + s * hz, gy + 0.70 * k, v.z - s * hx + c * hz, v.yaw, k * 0.80, v.id.charCodeAt(v.id.length - 1)]); }
    v.obj.set(m, v === S.selectedP ? [1, 0.9, 0.5, 0.4] : null, a < 14 ? 0.30 - a * 0.012 : a < 18 ? 0.12 - (a - 14) * 0.03 : 0, 4, moving ? v.amp : 0, 0, j);      // (the third number: how much larger a child's head is)
    opaque.push({ mesh: v.mesh, obj: v.obj, count: v.mesh.count }); }
  quest.hazards.drawBrollies(opaque); quest.draw(dt, opaque, blended);
  if (graves) opaque.push({ mesh: graves.mesh, obj: graves.b.obj, count: graves.mesh.count });
  if (S.ghost && ghostMesh) blended.push({ mesh: ghostMesh, obj: objGhost, count: ghostMesh.count });
  if (filming) film.draw(dt, opaque);
  const snap = window.__snap || film?.grab; window.__snap = null; if (film) film.grab = null;      // GPU readback of this frame: the checks, or a video frame that could not be taken off the screen
  if (!window.__hold || snap || film?.mode === 'save' || (window.__step > 0 && window.__step--)) R.frame(G, opaque, wet, blended, snap);
  if (filming && film.mode === 'live') film.draw2d(film.t);

  // world-anchored inspector: project, measure, clamp, flip below when there is no room above
  const W = pane.w, H = pane.h, pv2 = S.selectedP, anchor = S.ghost?.pinned ? S.ghost.fit : S.selected?.fit || (pv2 ? { x: pv2.x, z: pv2.z, y: groundY(pv2.x, pv2.z), anchorTop: groundY(pv2.x, pv2.z) + 2.4 } : null);
  if (!anchor && !insp.hidden) { const [pw, ph] = inspSize; insp.style.transform = `translate3d(${Math.round(W < 720 ? (W - pw) / 2 : 12)}px,${Math.round(H - 92 - ph)}px,0)`; }
  if (S.pan) { const q = S.pan, k = Math.min(1, dt * 5), low = !anchor && !insp.hidden && W < 720 ? cam.dist * 0.24 : 0, px = q.x + Math.sin(cam.yaw) * low, pz = q.z + Math.cos(cam.yaw) * low; cam.tx += (px - cam.tx) * k; cam.tz += (pz - cam.tz) * k; if (q.far) cam.dist += (Math.max(q.far, cam.dist) - cam.dist) * k; if (Math.hypot(px - cam.tx, pz - cam.tz) < 0.3 || ptrs.size) S.pan = null; }      // (what is being shown stands clear of the panel)
  if (anchor && !insp.hidden) {
    const top = project([anchor.x, anchor.anchorTop, anchor.z]), bot = project([anchor.x, anchor.y - 0.6, anchor.z]);
    if (top && bot) {
      const [pw, ph] = inspSize, minY = W < 520 ? 150 : 100, maxY = H - 84 - ph;
      let x = clamp(top[0] - pw / 2, 8, W - pw - 8), y = top[1] - ph - 14;
      if (y < minY) y = bot[1] + 16;                    // flip below the object
      y = clamp(y, Math.min(minY, maxY), Math.max(minY, maxY));
      insp.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
    }
    const b = S.selected, bc = $('#bc');
    if (b && !b.done && bc) {
      if (!b.scrub) bc.value = Math.round(b.t * 1000);
      bc.style.setProperty('--p', (b.t * 100).toFixed(1) + '%');
      const sn = b.t >= 0.97 ? 'Clearing scaffold' : KIT[b.kind].stageNames[b.stageNow] ?? '…';
      if ($('#stg').textContent !== sn) $('#stg').textContent = sn;
      const pc = Math.round(b.t * 100) + '%'; if ($('#pct').textContent !== pc) $('#pct').textContent = pc;
    }
  }
  for (const m of S.marks) { const p = project(m.p); m.el.style.display = p ? '' : 'none'; if (p) m.el.style.transform = `translate3d(${Math.round(p[0] - m.el.offsetWidth / 2)}px,${Math.round(p[1] - m.el.offsetHeight - 14)}px,0)`; }
}
// the wayfarer's own body, the Keeper's, and the three that most villagers wear (they are large: asked for now and waited for a little, so that the valley does not open on plain figures)
// the opening film: what it borrows from here
film = createFilm({
  quest, built: () => S.buildings, lock: (on) => { if (on) persist(); }, idle: (on) => { filmIdle = on; }, step: (dt) => step(last + dt * 1000), walk: (dt) => { stepVillagers(dt); quest.animals.tick(dt); },
  sight: (x0, z0, x1, z1) => {                                             // how much stands between a face and a lens
    let n = 0; const d = Math.hypot(x1 - x0, z1 - z0); for (let s = 1; s < d; s += 0.4) { const k = s / d, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k, i = Math.floor(x), j = Math.floor(z); if (inb(i, j) && (tree[ci(i, j)] || occ[ci(i, j)])) n++; for (const b of scen.blockers) if (b.rr && Math.hypot(b.x - x, b.z - z) < b.rr + 0.35) n += 2; } return n;
  },
  stage: (kind, x, z, yaw) => {                                            // a house that is only drawn: not on the books, not in anybody's way
    const f = fitSite(kind, x, z, yaw); if (!f.ok) return null; const b = { kind, tier: 1, fit: f, x: f.x, z: f.z }; b.model = M.trs(f.x, f.y, f.z, f.yaw); setMesh(b); b.obj = R.object().set(b.model); b.obj2 = R.object();
    return { x: f.x, z: f.z, draw: (t, opaque) => { const st = clockState(b, t); if (st.settled) opaque.push({ mesh: b.mesh, obj: b.obj, count: st.settled }); if (st.active) { const m = b.model.slice(); m[13] += st.active.lift; b.obj2.set(m, null); opaque.push({ mesh: b.mesh, obj: b.obj2, first: st.active.first, count: st.active.count }); } } };
  },
});
createSaver(film, film.host, R, canvas);
const folk = ['gen', 'chiyo', 'suzu', 'keeper'].map(n => cast.want(n).ready); loading.step(0.957, 'The villagers are dressing…', 0.96, 4000);
await Promise.race([Promise.all([quest.bodyReady, ...folk]), new Promise(res => setTimeout(res, 6000))]);
await loading.stage(0.96, 'Opening the valley…', 0.99, 400);
R.warm().then(() => requestAnimationFrame(frame));      // (once the drawing programs are made: js/chip.js)
setTimeout(() => toast(matchMedia('(pointer: coarse)').matches ? 'Left thumb walks. Drag the right side to look around.' : 'WASD to walk, J to strike or talk, Space to jump, Shift to roll. Drag to look around.'), 900);
offerSnapshot();
addEventListener('pagehide', persist);
document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });      // phones often skip pagehide

// hooks used by the automated checks
if (R.chip.soft && !window.__hold) setTimeout(() => toast('Your browser is drawing without the graphics chip, so this will be slow. ' + gpuAdvice(R.chip.system, true)), 4000);
initPortrait(async () => { quest.photo = true;      // (the eye comes close for it: js/quest.js)
  try { await new Promise(r => setTimeout(r, 600)); const h = quest.H, mid = project([h.x, h.y + 1.42, h.z]), top = project([h.x, h.y + 1.72, h.z]); if (!mid || !top) throw new Error('not in view');
    const at = { x: mid[0] / pane.w, y: mid[1] / pane.h, side: Math.abs(mid[1] - top[1]) * 2.4 / pane.h };
    return await new Promise((done, fail) => { const late = setTimeout(() => fail(new Error('no frame')), 8000); window.__snap = (url) => { clearTimeout(late); done({ ...at, url }); }; }); } finally { quest.photo = false; } });
window.__comeBack = comeBack; window.__opening = film; window.__q = quest; window.__boot = loading; window.__falls = falls; window.__gpu = R.stats; window.__R = R; window.__bench = bench; window.__quality = quality; window.__gfxsay = tellGraphics; window.__low = () => LOW;
window.__k = { get ground() { return ground; }, act, addVillager, figureFor, soc, minds, setMode, startBuilding, completeBuilding, agents, selectPerson, GENES, newYear, council, layRoads, residents, S, cam, KIT, brain, fitSite, setTool, setGhost, placeGhost, upgrade, demolish, select, clockState, findPath, road, suggest, persist, project };
