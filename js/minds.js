// The valley's learned minds, on ruv-FANN compiled to WebAssembly (the ruv-fann-wasm package, vendored in
// vendor/ruv-fann): small dense networks that are trained in the page while the game runs.
//
//   the Hush   learns how you move when a still thing is near, and so where you will be a moment from now.
//              Still things aim there, as far as the network has earned their trust, instead of where you stand.
//   the lore   learns which kind of work pays, for whom and in which part of the year. Villagers weigh it beside
//              what their own lives have taught them.
//
// Both are saved with the game. If the WebAssembly cannot load, both stay asleep and the game plays as before.
const TAU = 0.45;                                                       // how far ahead the Hush looks, in seconds
const HUSH_IN = 11, HUSH_ROWS = 32, LORE_IN = 8, LORE_OUT = 6, LORE_ROWS = 64;
const clamp1 = (v) => (v > 1 ? 1 : v < -1 ? -1 : v);

function seeded(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 - 0.5; }; }
// a fresh network in the package's dense-layer JSON: small random weights, zero biases
function dense(sizes, acts, seed) {
  const r = seeded(seed);
  return JSON.stringify({ schema: 'ruv-fann.dense-layers/1', layers: sizes.slice(1).map((o, k) => { const i = sizes[k], sc = 2.2 / Math.sqrt(i);
    return { inputs: i, outputs: o, weights: Array.from({ length: i * o }, () => r() * sc), bias: new Array(o).fill(0), activation: acts[k], steepness: 1 }; }) });
}

export function createMinds() {
  const M = { ready: false, backend: 'asleep', version: '', error: '', saved: null, pkg: 'ruv-fann-wasm 0.1.3' };
  let B = null, mindH = null, mindL = null;

  // one trainable network, its optimiser, and a frozen copy for asking questions of it
  function mind(name, sizes, acts, rows, lr, saved) {
    const m = { name, sizes, seen: 0, steps: 0, loss: 0, hist: [], out: new Float64Array(sizes[sizes.length - 1]) };
    let json = dense(sizes, acts, name.length * 7919 + sizes.length * 131 + 13);
    if (saved && saved.json) {
      try { const p = JSON.parse(saved.json); if (p.layers.length === sizes.length - 1 && p.layers.every((l, k) => l.inputs === sizes[k] && l.outputs === sizes[k + 1])) { json = saved.json; m.seen = saved.seen || 0; m.steps = saved.steps || 0; m.loss = saved.loss || 0; } }
      catch { /* an unreadable checkpoint: start again */ }
    }
    m.net = B.WasmTrainableNetwork.from_dense_layers_json(json, rows); m.net.configure_adamw(lr, 0.9, 0.999, 1e-8, 1e-4);
    m.prep = m.net.prepare(); m.params = m.net.parameter_count;
    m.train = (x, y, n) => {
      const l = m.net.mse_backward(x, y, n); if (!Number.isFinite(l)) return m.loss;
      m.net.adamw_step(); m.steps++; m.loss = m.steps < 8 ? l : m.loss + (l - m.loss) * 0.06;
      if (m.steps % 5 === 0) { m.hist.push(m.loss); if (m.hist.length > 90) m.hist.shift(); }
      return l;
    };
    let batch = null, cap = 0;
    const drop = () => { try { batch?.free(); } catch { /* already gone */ } batch = null; cap = 0; };
    m.refresh = () => { const old = m.prep; drop(); m.prep = m.net.prepare(); try { old.free(); } catch { /* already gone */ } };
    m.run = (x) => { m.prep.run_into(x, m.out); return m.out; };
    // many rows in one call: x is rows * inputs long, y is rows * outputs long
    m.runMany = (x, y, rows) => { if (rows > cap) { drop(); cap = Math.max(64, 1 << Math.ceil(Math.log2(rows))); batch = m.prep.create_batch(cap); } batch.run_into(x, y, rows); return y; };
    m.dump = () => ({ json: JSON.stringify(JSON.parse(m.net.to_dense_layers_json()), (k, v) => (typeof v === 'number' ? +v.toPrecision(7) : v)), seen: m.seen, steps: m.steps, loss: +m.loss.toPrecision(5) });
    m.free = () => { drop(); try { m.prep.free(); m.net.free(); } catch { /* already gone */ } };
    return m;
  }
  function wake(saved) {
    mindH?.free(); mindL?.free();
    mindH = mind('hush', [HUSH_IN, 14, 2], ['Tanh', 'Linear'], HUSH_ROWS, 0.01, saved && saved.hush);
    mindL = mind('lore', [LORE_IN, 12, LORE_OUT], ['Tanh', 'Sigmoid'], LORE_ROWS, 0.012, saved && saved.lore);
    hush.base = (saved && saved.base) || 0; hush.replay.length = 0; hush.pending.length = 0; lore.n = 0; lore.at = 0; trust();
    const ok = (a) => (Array.isArray(a) ? a.filter(Number.isFinite).slice(-90) : []); hush.h1 = ok(saved && saved.h1); hush.h2 = ok(saved && saved.h2); if (hush.h1.length !== hush.h2.length) hush.h1 = [], hush.h2 = [];
  }

  // ---------------------------------------------------------------- the Hush: where will the wayfarer be?
  const hushX = new Float64Array(HUSH_ROWS * HUSH_IN), hushY = new Float64Array(HUSH_ROWS * 2), hf = new Float64Array(HUSH_IN), LEAD = [0, 0], NONE = [0, 0];
  const hush = M.hush = { trust: 0, base: 0, show: true, replay: [], pending: [], t: 0, trainT: 0, sampleT: 0, fresh: 0, h1: [], h2: [] };      // h1, h2: how far off the network and plain momentum have been, in metres
  // what the network is told: how the wayfarer is moving, what they are doing, and where the threat stands
  function features(out, H, tx, tz) {
    out[0] = clamp1(H.vx / 6); out[1] = clamp1(H.vz / 6); out[2] = Math.sin(H.yaw); out[3] = Math.cos(H.yaw);
    out[4] = H.st === 'attack' ? 1 : 0; out[5] = H.st === 'roll' ? 1 : 0; out[6] = H.cdR <= 0 ? 1 : 0;
    out[7] = clamp1(tx / 8); out[8] = clamp1(tz / 8); out[9] = Math.min(1, Math.hypot(tx, tz) / 12); out[10] = Math.min(1, Math.hypot(H.vx, H.vz) / 5);
  }
  function trust() { hush.trust = mindH && hush.base > 1e-6 ? Math.max(0, Math.min(1, (hush.base - mindH.loss) / hush.base)) * Math.min(1, mindH.seen / 250) : 0; }
  // every frame of play: note the moment, label the moments that are now TAU old, and learn a little
  hush.watch = (dt, H, enemies) => {
    if (!mindH) return; hush.t += dt;
    let near = null, nd = 14; for (const e of enemies) { if (e.dead) continue; const d = Math.hypot(e.x - H.x, e.z - H.z); if (d < nd) { nd = d; near = e; } }
    while (hush.pending.length && hush.t - hush.pending[0].t >= TAU) {
      const s = hush.pending.shift(), dx = H.x - s.x, dz = H.z - s.z;
      if (Math.hypot(dx, dz) < 5 && H.st !== 'dead') { s.y0 = dx / 3; s.y1 = dz / 3; hush.replay.push(s); if (hush.replay.length > 600) hush.replay.shift(); mindH.seen++; hush.fresh++; }   // a leap of more than 5 m is a respawn, not a step
    }
    if (near && H.st !== 'dead' && (hush.sampleT -= dt) <= 0) {
      hush.sampleT = 0.1; const f = new Float64Array(HUSH_IN); features(f, H, near.x - H.x, near.z - H.z);
      hush.pending.push({ t: hush.t, x: H.x, z: H.z, f, l0: H.vx * TAU / 3, l1: H.vz * TAU / 3 });
    }
    if ((hush.trainT -= dt) <= 0 && hush.fresh >= 2 && hush.replay.length >= 48) {          // a lesson for every two new moments: nothing new, nothing learned
      hush.trainT = 0.2; hush.fresh = 0; let b = 0;
      for (let r = 0; r < HUSH_ROWS; r++) { const s = hush.replay[(Math.random() * hush.replay.length) | 0]; hushX.set(s.f, r * HUSH_IN); hushY[r * 2] = s.y0; hushY[r * 2 + 1] = s.y1; b += ((s.l0 - s.y0) ** 2 + (s.l1 - s.y1) ** 2) / 2; }
      mindH.train(hushX, hushY, HUSH_ROWS); b /= HUSH_ROWS; hush.base = hush.base ? hush.base + (b - hush.base) * 0.06 : b;       // base: plain momentum's error on the same moments
      if (mindH.steps % 8 === 0) mindH.refresh(); trust();
      if (mindH.steps % 5 === 0) { hush.h1.push(+(Math.sqrt(Math.max(0, mindH.loss)) * 3).toFixed(3)); hush.h2.push(+(Math.sqrt(Math.max(0, hush.base)) * 3).toFixed(3)); if (hush.h1.length > 90) { hush.h1.shift(); hush.h2.shift(); } }
    }
  };
  // how far, and which way, a still thing at (ex, ez) should lead its aim
  hush.lead = (H, ex, ez) => {
    if (!mindH || hush.trust < 0.05) return NONE;
    features(hf, H, ex - H.x, ez - H.z); const o = mindH.run(hf); let lx = o[0] * 3 * hush.trust, lz = o[1] * 3 * hush.trust; const l = Math.hypot(lx, lz);
    if (l > 1.5) { lx *= 1.5 / l; lz *= 1.5 / l; }
    LEAD[0] = lx; LEAD[1] = lz; return LEAD;
  };

  // ---------------------------------------------------------------- the lore: what pays, for whom, and when
  const RING = 2048, ringX = new Float64Array(RING * LORE_IN), ringA = new Uint8Array(RING), ringO = new Float32Array(RING);
  const loreX = new Float64Array(LORE_ROWS * LORE_IN), loreY = new Float64Array(LORE_ROWS * LORE_OUT), lf = new Float64Array(LORE_IN);
  const lore = M.lore = { weight: 0.3, n: 0, at: 0 };
  let rowsX = new Float64Array(0), rowsY = new Float64Array(0);
  // a situation as the lore sees it, written into out at off
  lore.sit = (out, off, needs, cold, scarce, tick, age) => { out[off] = needs.hunger; out[off + 1] = needs.rest; out[off + 2] = needs.social; out[off + 3] = needs.purpose; out[off + 4] = Math.min(1, cold); out[off + 5] = scarce ? 1 : 0; out[off + 6] = tick / 5; out[off + 7] = Math.min(1, age / 80); return out; };
  const live = () => !!mindL && mindL.seen >= 400;
  // one person, now
  lore.outlook = (needs, cold, scarce, tick, age) => (live() ? mindL.run(lore.sit(lf, 0, needs, cold, scarce, tick, age)) : null);
  // the whole village at once: rows(n) gives the sheet to fill in, ask() the lore's answers to it (or null while the lore is young)
  lore.rows = (n) => { if (rowsX.length !== n * LORE_IN) { rowsX = new Float64Array(n * LORE_IN); rowsY = new Float64Array(n * LORE_OUT); } return rowsX; };
  lore.ask = (x, n) => (live() && n > 0 ? mindL.runMany(x, rowsY, n) : null);
  // what somebody tried in a situation, and how it went
  lore.note = (x, off, act, out) => { const r = lore.at; for (let i = 0; i < LORE_IN; i++) ringX[r * LORE_IN + i] = x[off + i]; ringA[r] = act; ringO[r] = out; lore.at = (r + 1) % RING; if (lore.n < RING) lore.n++; if (mindL) mindL.seen++; };
  // learn from the ring. Only the work that was tried has a known outcome, so every other output is asked to stay as it is.
  const picked = new Int32Array(LORE_ROWS);
  lore.learn = (passes = 4) => {
    if (!mindL || lore.n < 96) return;
    for (let pass = 0; pass < passes; pass++) {
      for (let r = 0; r < LORE_ROWS; r++) { const k = picked[r] = (Math.random() * lore.n) | 0; for (let i = 0; i < LORE_IN; i++) loreX[r * LORE_IN + i] = ringX[k * LORE_IN + i]; }
      mindL.runMany(loreX, loreY, LORE_ROWS);
      for (let r = 0; r < LORE_ROWS; r++) loreY[r * LORE_OUT + ringA[picked[r]]] = ringO[picked[r]];
      mindL.train(loreX, loreY, LORE_ROWS); mindL.refresh();
    }
  };
  // what the lore expects of each kind of work in each part of the year, for a grown person of middling needs
  lore.table = () => { if (!mindL) return null; const mid = { hunger: 0.5, rest: 0.5, social: 0.5, purpose: 0.5 }, cold = [0.08, 0.08, 0, 0, 0.16, 0.8]; return cold.map((c, t) => Array.from(mindL.run(lore.sit(lf, 0, mid, c, false, t, 30)))); };

  // ---------------------------------------------------------------- waking, saving, telling
  M.boot = (async () => {
    try {
      const pkg = await import('../vendor/ruv-fann/src/index.js'), rt = await pkg.loadWasm({ simd: 'auto' });
      B = rt.bindings; M.backend = rt.backend; M.version = String(B.get_version()); M.memory = rt.memory;
      wake(M.saved); M.ready = true;
    } catch (e) { M.error = String(e && e.message || e).slice(0, 160); console.warn('[minds] ruv-FANN did not load:', M.error); }
    return M;
  })();
  // a network for another part of the game to teach (js/folk.js); nothing if ruv-FANN did not load
  M.make = (name, sizes, acts, rows, lr, saved) => { try { return B ? mind(name, sizes, acts, rows, lr, saved) : null; } catch (e) { console.warn('[minds] no network for', name, e?.message || e); return null; } };
  M.save = () => (M.ready ? { hush: mindH.dump(), lore: mindL.dump(), base: +hush.base.toPrecision(5), show: hush.show, h1: hush.h1, h2: hush.h2, footing: M.footing?.save() || undefined } : M.saved ? { ...M.saved, show: hush.show } : null);
  M.load = (d) => { M.footing?.reset(); M.saved = d || null; hush.show = !d || d.show !== false; if (M.ready) wake(M.saved); };
  M.stats = () => ({
    ready: M.ready, backend: M.backend, version: M.version, error: M.error, kb: M.memory ? Math.round(M.memory.buffer.byteLength / 1024) : 0,
    hush: mindH ? { shape: mindH.sizes.join(' \u2192 '), params: mindH.params, seen: mindH.seen, steps: mindH.steps, err: Math.sqrt(Math.max(0, mindH.loss)) * 3, base: Math.sqrt(Math.max(0, hush.base)) * 3, trust: hush.trust, hist: hush.h1, hist2: hush.h2 } : null,
    lore: mindL ? { shape: mindL.sizes.join(' \u2192 '), params: mindL.params, seen: mindL.seen, steps: mindL.steps, err: Math.sqrt(Math.max(0, mindL.loss)), hist: mindL.hist, live: live() } : null,
  });
  return M;
}
