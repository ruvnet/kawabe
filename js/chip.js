// What graphics chip this is, as far as a browser will say, and what follows from it.
//
// A browser says little: the maker's name ("apple", "nvidia"), sometimes the family ("metal-3"), and in Safari not even that much. It never says how fast the chip
// is, so nothing here is a promise about speed: the frame clock (js/look.js) still has the last word. This only answers what the renderer has to ask before the
// first frame:
//   apple  one of Apple's own chips (a Mac with Apple silicon, an iPhone, an iPad)
//   mac    a Mac (an iPad calls itself a Mac too, but a Mac has no touch screen)
//   desk   both: a computer whose chip is in the desktop class however small the game's window is
//   tiled  the chip draws the picture tile by tile in memory of its own (Apple's, and the chips in phones)
//   soft   there is no chip: the processor pretends to be one
import { pretend } from './matsynth.js';

const low = (s) => String(s || '').toLowerCase();
const TILED = /\b(apple|arm|mali|qualcomm|adreno|imgtec|imagination|powervr|samsung|xclipse|broadcom)\b/;

// Which system the browser runs on, as far as it says.
export function systemOf(nav = globalThis.navigator || {}) {
  const p = low(nav.userAgentData?.platform || nav.platform), ua = low(nav.userAgent), touch = nav.maxTouchPoints || 0;
  if (/android/.test(p + ' ' + ua)) return 'android';
  if (/iphone|ipad|ipod/.test(p + ' ' + ua) || (/^mac/.test(p) && touch > 1)) return 'ios';
  if (/^mac/.test(p)) return 'mac';
  if (/chrome ?os|cros/.test(p + ' ' + ua)) return 'chromeos';
  return /^win/.test(p) ? 'windows' : /linux/.test(p) ? 'linux' : 'other';
}

// The way in to the graphics chip, with a second try for drivers that refuse the first. Chrome on Windows gives the same chip whatever is asked for and writes a
// warning when asked for the fast one, so there it is not asked. A device that will not be made with the frame clock's extra is asked for again without it.
export async function openGpu(gpu, nav = globalThis.navigator || {}) {
  const sys = systemOf(nav), ways = sys === 'windows' && nav.userAgentData ? [undefined] : [{ powerPreference: 'high-performance' }, undefined]; let why = null;
  for (const way of ways) for (const clock of [true, false]) {
    let adapter = null; try { adapter = await gpu.requestAdapter(way); } catch (e) { why = e; }      /* (asked again each time: an adapter that has refused a device is not to be used twice) */
    if (!adapter) break;
    const timed = clock && adapter.features.has('timestamp-query'); if (!clock && !adapter.features.has('timestamp-query')) continue;
    try { return { adapter, timed, device: await adapter.requestDevice(timed ? { requiredFeatures: ['timestamp-query'] } : undefined) }; } catch (e) { why = e; }
  }
  throw new Error(why ? 'The graphics chip would not start: ' + why.message : 'No WebGPU adapter was found on this device.');
}

// What to tell somebody whose browser cannot draw the game at all, or draws it with the processor. Only what is so for their system.
export function gpuAdvice(sys, soft = false) {
  if (soft) return sys === 'windows' ? 'Turn on "Use graphics acceleration when available" in the browser\'s System settings, restart it, and update your graphics driver.'
    : sys === 'linux' ? 'Turn on hardware acceleration in the browser\'s settings and check that your graphics driver is current. chrome://gpu shows what the browser found.'
    : 'Turn on hardware (graphics) acceleration in the browser\'s settings and restart it.';
  if (sys === 'windows') return 'On Windows use a current Chrome, Edge or Firefox, keep graphics acceleration on in its System settings, and update your graphics driver.';
  if (sys === 'linux') return 'On Linux, WebGPU is not yet on in every browser or for every graphics chip. A current Chrome with a recent Intel or NVIDIA chip and driver is the best bet; chrome://gpu shows what it found.';
  if (sys === 'ios' || sys === 'mac') return 'Use Safari 26 or a current Chrome or Edge.';
  if (sys === 'android') return 'Use a current Chrome.';
  return 'Try a current Chrome, Edge, Safari or Firefox.';
}

export function chipOf(adapter, nav = globalThis.navigator || {}, force = globalThis.__chip) {
  const a = adapter?.info || {}, i = {}; for (const k of ['vendor', 'architecture', 'device', 'description']) i[k] = force?.[k] ?? a[k];      /* (the browser's own record keeps these out of a plain copy) */
  const vendor = low(i.vendor), arch = low(i.architecture), words = [i.vendor, i.architecture, i.device, i.description].map(low).join(' ');
  const soft = force?.soft ?? (force?.vendor ? false : pretend(adapter)), apple = !soft && /\bapple\b/.test(words);
  const plat = force?.platform ?? nav.userAgentData?.platform ?? nav.platform ?? '', touch = force?.touch ?? nav.maxTouchPoints ?? 0, mac = /^mac/i.test(plat) && touch < 2;
  const cores = force?.cores ?? nav.hardwareConcurrency ?? 0, desk = apple && mac;
  const name = soft ? 'No graphics chip (the processor draws)' : apple ? (mac ? 'Apple chip, Mac' : 'Apple chip') : vendor ? vendor[0].toUpperCase() + vendor.slice(1) + (arch ? ' ' + arch : '') : 'Graphics chip';
  const system = force?.platform ? systemOf({ platform: force.platform, maxTouchPoints: touch }) : systemOf(nav);
  return { vendor, arch, name, soft, apple, mac, desk, tiled: !soft && TILED.test(words), cores, system };
}

// How many pixels to begin with on a screen with small pixels (js/look.js). A guess from the little that is known, corrected by the frame clock within seconds:
// too low costs a few soft seconds, too high costs a few jerky ones, so the guess leans low. (Safari never admits to more than eight cores.)
// On a Mac it leans lower still: there the clock is told the chip's own time and climbs to what fits within seconds (js/look.js), and the one Mac that was
// measured, a Mac mini, needed 10.5 ms for a million and a half pixels at Ultra.
// On Windows and Linux the maker's name says a little: an NVIDIA chip in a computer is a card of its own, an Intel one is most often part of the processor.
export const startPixels = (chip) => { if (chip.desk) return chip.cores >= 12 ? 4.2e6 : chip.cores >= 10 ? 2.8e6 : 2.0e6; const pc = chip.system === 'windows' || chip.system === 'linux'; return pc && chip.vendor === 'nvidia' ? 4.0e6 : pc && chip.vendor === 'intel' ? 2.2e6 : 3.0e6; };

// Buffers that need no memory. The scene is drawn into a many-sampled picture and a depth buffer that are both cleared at the start of the pass and thrown away at
// its end; only the resolved picture is kept. A chip that draws tile by tile can hold such buffers in the tile's own memory and never give them a place in the
// computer's memory at all (Metal calls it memoryless). The browser must know the flag, and this device must accept a pass built the way the game builds its own:
// that is tried once here, on a picture of 8 × 8, before the first frame, so that a refusal costs nothing but the saving.
export async function leanBuffers(device, { samples, color, depth }) {
  const flag = globalThis.GPUTextureUsage?.TRANSIENT_ATTACHMENT; if (!(flag > 0) || globalThis.__chip?.lean === false) return 0;
  const RT = GPUTextureUsage.RENDER_ATTACHMENT, made = [];
  try {
    device.pushErrorScope('validation');
    const tex = (format, sampleCount, usage) => { const t = device.createTexture({ size: [8, 8], sampleCount, format, usage }); made.push(t); return t; };
    const ms = tex(color, samples, RT | flag), z = tex(depth, samples, RT | flag), to = tex(color, 1, RT), z1 = tex(depth, 1, RT | flag), enc = device.createCommandEncoder(), black = { r: 0, g: 0, b: 0, a: 1 };
    // the scene: many samples, resolved into a picture that is kept
    enc.beginRenderPass({ colorAttachments: [{ view: ms.createView(), resolveTarget: to.createView(), clearValue: black, loadOp: 'clear', storeOp: 'discard' }], depthStencilAttachment: { view: z.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard' } }).end();
    // the water's mirror: a kept picture with a depth buffer that is not
    enc.beginRenderPass({ colorAttachments: [{ view: to.createView(), clearValue: black, loadOp: 'clear', storeOp: 'store' }], depthStencilAttachment: { view: z1.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard' } }).end();
    device.queue.submit([enc.finish()]);
    return (await device.popErrorScope()) ? 0 : flag;
  } catch { try { await device.popErrorScope(); } catch { /* the scope was never opened, or is gone with the device */ } return 0; } finally { for (const t of made) t.destroy(); }
}

// Drawing programs made side by side. A pipeline asked for in the plain way is built when it is first used, one after another, on the one thread that also shows the
// page: on Windows, where each goes through Direct3D's own compiler, that is most of the wait before the first picture. Asked for the other way they are built on as
// many threads as there are, but arrive later. So the renderer is handed a stand-in at once and the real one takes its place when it comes; `warm` says when all have.
// Whatever is needed sooner is built on the spot, as it was before.
export function sideBySide(device) {
  if (!device.createRenderPipelineAsync) return () => Promise.resolve();
  const plain = device.createRenderPipeline.bind(device), aside = device.createRenderPipelineAsync.bind(device), pass = globalThis.GPURenderPassEncoder?.prototype; if (!pass) return () => Promise.resolve();
  const real = (h) => h.real || (h.real = plain(h.how)); let waiting = [];
  if (!pass.setPipeline.stands) { const set = pass.setPipeline; pass.setPipeline = function (x) { set.call(this, x.how ? real(x) : x); }; pass.setPipeline.stands = true; }
  device.createRenderPipeline = (how) => { const h = { how, real: null, getBindGroupLayout: (k) => real(h).getBindGroupLayout(k) }; waiting.push(aside(how).then((r) => { h.real = h.real || r; }, () => { /* the plain way will say what is wrong with it */ })); return h; };
  return async (most = 25000) => { const w = waiting; waiting = []; let t = 0; await Promise.race([Promise.all(w), new Promise((r) => { t = setTimeout(r, most); })]); clearTimeout(t); return w.length; };
}
