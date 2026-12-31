// Matsynth in Kawabe (docs/adr/0041). Matsynth (github.com/xirtus/Matsynth, MPL-2.0) works a surface out from how it forms, and stores no picture of it.
// Two of its shader files are carried here unchanged (vendor/matsynth/tools.wgsl and snow.wgsl) and are compiled by themselves, apart from the game's own drawing code,
// once the valley is up: they grow two squares of snow that repeat (packed by the wind; trodden) over the plain ones in js/grain.js, and tell what colour snow is.
// If a graphics chip will not have them, is only pretending to be one, or the files do not come, the valley keeps the snow it made itself and nothing else changes.
import { fetchAgain } from './again.js';

// what is grown: its layer in the stack, how many metres one square covers, how far its relief is drawn out, and what Matsynth is asked for
export const GROWN = [
  { layer: 'drift', what: 'snow packed by the wind', wide: 2.2, deep: 1.8, ask: 'a.rho = 350.0; a.grain = 0.00015; a.wind = 1.0; a.turn = 0.6;' },
  { layer: 'trod', what: 'trodden snow', wide: 1.7, deep: 1.7, ask: 'a.rho = 180.0; a.broken = 0.85;' }];
// the kinds of snow whose colour is asked for: [density kg/m3, grain m]. Slush is wet, and Matsynth lets wet grains swell (snow.wgsl, snow_raw)
export const SNOWS = { powder: [80, 0.0001], packed: [350, 0.00015], slush: [500, 0.0008 * (1 + 3 * 0.8)] };
// until Matsynth has spoken (or if it never does): what its shader gives for these three snows. The numbers are the same on every chip, so the colour of the snow does not change when it has spoken
export const PLAIN = { powder: [0.9214, 0.932, 0.9411], packed: [0.9161, 0.9291, 0.9402], slush: [0.828, 0.8792, 0.9246], turns: 183.2, reach: [0.287, 0.525, 1.741], from: 'Matsynth, worked out beforehand' };

const MINE = (n) => /* wgsl */`
@group(0) @binding(0) var out: texture_storage_2d_array<rgba8unorm, write>;
struct P { h: f32, tr: u32 };
@group(0) @binding(1) var<storage, read_write> mem: array<P>;
struct K { m: u32, layer0: u32, n: u32, pad: u32 };
@group(0) @binding(2) var<uniform> kk: K;
@group(0) @binding(3) var<storage, read_write> facts: array<vec4f, 8>;
const WIDE = array<f32, ${n}>(${GROWN.map(g => g.wide.toFixed(2)).join(', ')});
const DEEP = array<f32, ${n}>(${GROWN.map(g => g.deep.toFixed(2)).join(', ')});
fn asked(z: u32, p: vec3f, px: f32) -> SnowAt {
  var a = SnowAt(p, 80.0, vec3f(0.0, 1.0, 0.0), px, vec3f(0.12, 0.11, 0.10), 0.0001, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0);
  switch (z) { ${GROWN.map((g, i) => (i < n - 1 ? `case ${i}u` : 'default') + `: { ${g.ask} }`).join(' ')} }
  return a;
}
// one square: Matsynth's snow at each point. Near the left and upper edges it fades into the snow one square further on, so that the square repeats
@compute @workgroup_size(8, 8) fn first(@builtin(global_invocation_id) id: vec3u) {
  let m = kk.m; if (id.x >= m || id.y >= m) { return; }
  let L = WIDE[id.z]; let px = L / f32(m); let uv = (vec2f(id.xy) + 0.5) / f32(m);
  let wx = solid_ss(0.0, 0.22, uv.x); let wy = solid_ss(0.0, 0.22, uv.y);
  var c = vec3f(0.0); var r = 0.0; var h = 0.0;
  for (var k = 0; k < 4; k++) {
    let o = vec2f(f32(k & 1), f32(k >> 1)); let w = mix(wx, 1.0 - wx, o.x) * mix(wy, 1.0 - wy, o.y); if (w <= 0.0) { continue; }
    let q = (uv + o) * L; let a = asked(id.z, vec3f(q.x, 0.0, q.y), px); let s = snow_raw(a, a.p);
    c += s.c * w; r += s.r * w; h += s.h * w;
  }
  let a0 = asked(id.z, vec3f(0.0), px); let whole = snow_optics(a0.rho, a0.grain).deep; let lum = vec3f(0.3, 0.6, 0.1);
  mem[(id.z * m + id.y) * m + id.x] = P(h, pack2x16unorm(vec2f(clamp(0.5 * dot(c, lum) / max(dot(whole, lum), 0.01), 0.0, 1.0), clamp(r, 0.0, 1.0))));
}
fn hAt(z: u32, x: u32, y: u32) -> f32 { let m = kk.m; return mem[(z * m + (y % m)) * m + (x % m)].h; }
// the slopes, from the heights; written in the form js/grain.js keeps: red the tone, green and blue the slope, alpha the roughness
@compute @workgroup_size(8, 8) fn slope(@builtin(global_invocation_id) id: vec3u) {
  let n = kk.n; let m = kk.m; let x = id.x * m / n; let y = id.y * m / n; let a = unpack2x16unorm(mem[(id.z * m + y) * m + x].tr);
  let k = DEEP[id.z] * f32(m) / (2.0 * WIDE[id.z]);
  let sx = (hAt(id.z, x + 1u, y) - hAt(id.z, x + m - 1u, y)) * k; let sy = (hAt(id.z, x, y + 1u) - hAt(id.z, x, y + m - 1u)) * k; let l = 1.0 / sqrt(sx * sx + sy * sy + 1.0);
  textureStore(out, id.xy, id.z + kk.layer0, vec4f(a.x, 0.50196 - sx * l * 0.498, 0.50196 - sy * l * 0.498, a.y));
}
// what colour deep snow is, and how far each colour gets into it
@compute @workgroup_size(1) fn know() {
  ${Object.values(SNOWS).map(([rho, grain], i) => `{ let o = snow_optics(${rho.toFixed(1)}, ${grain.toFixed(6)}); facts[${i * 2}] = vec4f(o.deep, o.turns); facts[${i * 2 + 1}] = vec4f(o.reach, 0.0); }`).join(' ')}
}`;

// is this a real graphics chip? A program that only stands in for one would take minutes over the same work
export const pretend = (adapter) => { const i = adapter?.info || {}; return !!(adapter?.isFallbackAdapter || i.isFallbackAdapter || /swiftshader|llvmpipe|softpipe|software|basic render/i.test([i.vendor, i.architecture, i.device, i.description].join(' '))); };

// stack: what js/grain.js made (grainStack).  o: { soft: no real chip, ask: grow at this size whatever the chip (for trials), base: where the files are, wait: ms before starting }
export function createMatsynth(device, stack, o = {}) {
  const M = { state: 'waiting', why: '', ms: null, snow: PLAIN, grown: [], size: 0, commit: '8b407c5', onReady: null };
  const done = (state, why) => { M.state = state; M.why = why || ''; if (M.onReady) { try { M.onReady(M); } catch (e) { /* the listener's own trouble */ } } return M; };
  M.start = async (ask = o.ask) => {                                     // ask: grow at this size whatever the chip is (trials)
    if (M.state !== 'waiting') return M;
    const m = Math.min(stack.size, ask || stack.size) & ~7; if (o.soft && !ask) return done('left', 'no graphics chip of its own here');
    if (!m || stack.layer(GROWN[0].layer) < 0 || GROWN.some((g, i) => stack.layer(g.layer) !== stack.layer(GROWN[0].layer) + i)) return done('left', 'no room in the stack');
    M.state = 'fetching'; const t0 = performance.now();
    // whatever goes wrong inside `work` is caught here and never reaches the game's own watch for graphics faults. The scope is open only while `work` runs, not across a wait
    const safely = async (work) => { device.pushErrorScope('validation'); let v, threw = null; try { v = work(); } catch (e) { threw = e; } const err = await device.popErrorScope(); if (threw) throw threw; if (err) throw new Error(String(err.message).slice(0, 200)); return v; };
    try {
      const [tools, snow] = await Promise.all(['tools.wgsl', 'snow.wgsl'].map(async (f) => (await fetchAgain((o.base || './vendor/matsynth/') + f)).text()));
      if (!/fn snow_raw\(/.test(snow) || !/fn solid_noise\(/.test(tools)) return done('left', 'the files are not what they should be');
      M.state = 'compiling'; const n = GROWN.length; let mod = null, said = null;
      try { mod = await safely(() => device.createShaderModule({ label: 'matsynth snow', code: tools + snow + MINE(n) })); } catch (e) { said = e; }
      const info = mod && mod.getCompilationInfo ? await mod.getCompilationInfo() : { messages: [] }, bad = info.messages.find(e => e.type === 'error');
      if (bad || said) return done('refused', bad ? `line ${bad.lineNum}: ${String(bad.message).slice(0, 160)}` : String(said.message).slice(0, 200));
      const layout = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 4, storageTexture: { format: 'rgba8unorm', viewDimension: '2d-array' } }, { binding: 1, visibility: 4, buffer: { type: 'storage' } }, { binding: 2, visibility: 4, buffer: {} }, { binding: 3, visibility: 4, buffer: { type: 'storage' } }] });
      const pl = device.createPipelineLayout({ bindGroupLayouts: [layout] }), pipe = (entryPoint) => device.createComputePipelineAsync({ layout: pl, compute: { module: mod, entryPoint } });
      const [first, slope, know] = await Promise.all(['first', 'slope', 'know'].map(pipe)); const t1 = performance.now();
      M.state = 'growing';
      const mem = device.createBuffer({ size: m * m * n * 8, usage: GPUBufferUsage.STORAGE }), kk = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }), facts = device.createBuffer({ size: 128, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }), read = device.createBuffer({ size: 128, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      device.queue.writeBuffer(kk, 0, new Uint32Array([m, stack.layer(GROWN[0].layer), stack.size, 0]));
      const bind = device.createBindGroup({ layout, entries: [{ binding: 0, resource: stack.top }, { binding: 1, resource: { buffer: mem } }, { binding: 2, resource: { buffer: kk } }, { binding: 3, resource: { buffer: facts } }] });
      const run = (p, x, z) => { const e = device.createCommandEncoder(), c = e.beginComputePass(); c.setPipeline(p); c.setBindGroup(0, bind); c.dispatchWorkgroups(x, x, z); c.end(); return e; };
      // the heights first, into a buffer of their own: nothing in the stack changes until all of them are there
      const free = () => { mem.destroy(); kk.destroy(); facts.destroy(); read.destroy(); };
      try {
        await safely(() => device.queue.submit([run(first, m / 8, n).finish()])); await device.queue.onSubmittedWorkDone();
        await safely(() => { const e = run(know, 1, 1); e.copyBufferToBuffer(facts, 0, read, 0, 128); device.queue.submit([e.finish()]); });
      } catch (e) { free(); return done('refused', String(e.message).slice(0, 200)); }
      await read.mapAsync(GPUMapMode.READ); const f = new Float32Array(read.getMappedRange().slice(0)); read.unmap();
      const names = Object.keys(SNOWS), sane = (v) => v.every(x => Number.isFinite(x) && x > 0.3 && x <= 1);
      if (!names.every((_, i) => sane([...f.slice(i * 8, i * 8 + 3)]))) { free(); return done('refused', 'the colours came back wrong'); }
      try { await safely(() => { device.queue.submit([run(slope, stack.size / 8, n).finish()]); stack.remip(); }); } catch (e) { free(); return done('refused', String(e.message).slice(0, 200)); }
      await device.queue.onSubmittedWorkDone();
      // the game drew snow a little under its true whiteness, to leave room for the sun on it: the hue is Matsynth's, the level stays the game's
      const level = 0.945, snowIs = { turns: f[3], reach: [...f.slice(4, 7)], from: 'Matsynth' }; names.forEach((k, i) => { snowIs[k] = [...f.slice(i * 8, i * 8 + 3)].map(v => +(v * level).toFixed(4)); });
      M.snow = snowIs; M.true = Object.fromEntries(names.map((k, i) => [k, [...f.slice(i * 8, i * 8 + 3)].map(v => +v.toFixed(4))])); M.grown = GROWN.map(g => g.layer); M.size = m;
      M.ms = { ready: Math.round(t1 - t0), all: Math.round(performance.now() - t0) }; free();
      return done('grown');
    } catch (e) { return done('refused', String(e && e.message || e).slice(0, 200)); }
  };
  if (o.wait !== undefined) setTimeout(() => { M.start(); }, o.wait);
  return M;
}
