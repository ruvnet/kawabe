// Surer feet with practice. (docs/adr/0054)
//   Everyone who walks learns two things from how their own steps turn out: WHERE it goes badly (a map of trouble that paths are then planned round, fading if it stops
//   happening), and WHAT going badly looks like (one small ruv-FANN network, shared as village know-how: given how a step looks before it is taken, how likely is it to end in a
//   knock or a standstill?). Each person leans on the network more the further they have walked themselves. It is advice added to steering's own costs; it never lets anybody
//   through anything.
import { N } from './geo.js';
export const SEES = 9, STEPS = 22;                                        // what a step looks like, and how many are weighed at once: see steer.js
const RING = 1536, ROWS = 64, WAIT = 0.9;

export function createFooting(minds) {
  const F = { trust: 0, seen: 0, bad: 0, rate: null, first: null, hist: [], trouble: new Float32Array(N * N) };
  const ringX = new Float64Array(RING * SEES), ringY = new Float64Array(RING), X = new Float64Array(ROWS * SEES), Y = new Float64Array(ROWS), ask = new Float64Array(STEPS * SEES), out = new Float64Array(STEPS), open = [];
  let net = null, n = 0, at = 0, fresh = 0, t = 0, trainT = 0, fadeT = 0, mean = 0.2, loaded = false, tried = 0, went = 0, bads = 0;
  F.reset = () => { loaded = false; net?.free(); net = null; n = at = fresh = tried = went = bads = 0; F.trust = F.seen = F.bad = 0; F.rate = F.first = null; F.hist = []; F.trouble.fill(0); open.length = 0; };
  function wake() {
    if (loaded || !minds?.ready) return; loaded = true; const s = minds.saved?.footing; net = minds.make('footing', [SEES, 10, 1], ['Tanh', 'Sigmoid'], ROWS, 0.014, s?.net);
    if (!s) return; F.seen = s.seen > 0 ? +s.seen : 0; F.trust = s.trust > 0 ? Math.min(1, +s.trust) : 0; F.first = Number.isFinite(s.first) ? s.first : null; F.rate = Number.isFinite(s.rate) ? s.rate : null; F.hist = Array.isArray(s.hist) ? s.hist.filter(Number.isFinite).slice(-60) : [];
    for (const [k, q] of Array.isArray(s.map) ? s.map.slice(0, 400) : []) if (k >= 0 && k < N * N && q > 0) F.trouble[k | 0] = Math.min(6, +q || 0);
  }
  F.cell = (x, z) => { const i = Math.floor(x), j = Math.floor(z); return i >= 0 && j >= 0 && i < N && j < N ? F.trouble[j * N + i] : 0; };
  // how likely each of `rows` steps (in the sheet) is to go badly; null while there is nothing worth listening to
  F.sheet = () => ask;
  F.risk = () => { if (!net || F.trust <= 0.04 || globalThis.__nofoot) return null; try { return net.runMany(ask, out, STEPS); } catch (e) { console.warn('[footing]', e?.message || e); net = null; return null; } };      // (advice only: it must never stop the game)      // (__nofoot: for measuring what practice is worth)
  // somebody has taken a step that looked like row r of the sheet: watch how it turns out
  F.took = (v, r) => { if (v.trial) return; const w = v.walkN || (v.walkN = { x: v.x, z: v.z, t, b: v.bumps || 0, sp: 0, k: 0, f: new Float64Array(SEES) }); if (w.on) return; w.on = true; w.x = v.x; w.z = v.z; w.t = t; w.b = v.bumps || 0; w.sp = 0; w.k = 0; w.f.set(ask.subarray(r * SEES, (r + 1) * SEES)); open.push(v); };
  F.going = (v, m) => { const w = v.walkN; if (w?.on) w.sp += m; };       // how far they meant to get since
  F.tick = (dt) => {
    wake(); t += dt;
    for (let i = open.length - 1; i >= 0; i--) {
      const v = open[i], w = v.walkN; if (t - w.t < WAIT) continue; open[i] = open[open.length - 1]; open.pop(); w.on = false;
      if (w.sp < 0.25) continue;                                          // stood still on purpose, or was spoken to: nothing to learn
      const bad = (v.bumps || 0) > w.b || Math.hypot(v.x - w.x, v.z - w.z) < w.sp * 0.4 ? 1 : 0;
      ringX.set(w.f, at * SEES); ringY[at] = bad; at = (at + 1) % RING; if (n < RING) n++; fresh++; F.seen++; v.paces = (v.paces || 0) + 1; mean += (bad - mean) * 0.01;
      tried++; bads += bad; if (bad) { F.bad++; const c = Math.floor(w.z) * N + Math.floor(w.x); if (c >= 0 && c < N * N) F.trouble[c] = Math.min(6, F.trouble[c] + 0.6); }
      if (tried >= 250) { F.rate = bads / tried; if (F.first == null) F.first = F.rate; F.hist.push(+F.rate.toFixed(3)); if (F.hist.length > 60) F.hist.shift(); tried = bads = 0; }
    }
    if ((trainT -= dt) <= 0 && net && fresh >= 16 && n >= 128) {
      trainT = 0.25; fresh = 0; let spread = 0;
      for (let r = 0; r < ROWS; r++) { const k = (Math.random() * n) | 0; X.set(ringX.subarray(k * SEES, (k + 1) * SEES), r * SEES); Y[r] = ringY[k]; spread += (Y[r] - mean) ** 2; }
      net.train(X, Y, ROWS); net.seen = F.seen; went++; if (went % 6 === 0) net.refresh();
      const base = spread / ROWS; if (base > 0.01) F.trust += (Math.max(0, Math.min(1, (base - net.loss) / base * 2.5)) * Math.min(1, net.steps / 120) - F.trust) * 0.05;
    }
    if ((fadeT -= dt) <= 0) { fadeT = 5; for (let k = 0; k < F.trouble.length; k++) if (F.trouble[k]) F.trouble[k] = F.trouble[k] < 0.08 ? 0 : F.trouble[k] * 0.97; }
  };
  F.save = () => { if (!net) return minds.saved?.footing || null; const map = []; F.trouble.forEach((q, k) => { if (q > 0.3) map.push([k, +q.toFixed(1)]); }); map.sort((a, b) => b[1] - a[1]); return { net: net.dump(), seen: F.seen, trust: +F.trust.toFixed(3), first: F.first, rate: F.rate, hist: F.hist, map: map.slice(0, 300) }; };
  F.stats = () => ({ seen: F.seen, bad: F.bad, first: F.first, rate: F.rate, trust: F.trust, places: F.trouble.reduce((a, q) => a + (q > 1 ? 1 : 0), 0), live: !!net });
  return F;
}
