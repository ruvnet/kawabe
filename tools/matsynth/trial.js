// A look at what js/matsynth.js grows, outside the game: trial.html?ask=64 (how fine to grow), &size=256 (the stack), &plain=1 (the game's own fall-backs, for comparison).
// Draws three squares, each laid 2 x 2 to show whether it repeats: the game's powder, drift, trod. Lit by a low sun.
import { grainStack, GRAINS } from '../../js/grain.js';
import { createMatsynth, pretend } from '../../js/matsynth.js';
const q = new URLSearchParams(location.search), size = +(q.get('size') || 256), ask = +(q.get('ask') || 64), log = (window.__log = []);
try {
  const adapter = await navigator.gpu.requestAdapter(), device = await adapter.requestDevice();
  device.addEventListener('uncapturederror', (e) => log.push('gpu: ' + e.error.message.slice(0, 300)));
  log.push('pretend chip: ' + pretend(adapter) + ' ' + JSON.stringify({ v: adapter.info?.vendor, a: adapter.info?.architecture, d: adapter.info?.description, f: adapter.info?.isFallbackAdapter ?? adapter.isFallbackAdapter }));
  const stack = grainStack(device, size); let M = { state: 'plain' };
  if (!q.get('plain')) { M = createMatsynth(device, stack, { soft: pretend(adapter), ask, base: '../../vendor/matsynth/' }); await M.start(); }
  log.push(JSON.stringify({ state: M.state, why: M.why, ms: M.ms, snow: M.snow, true: M.true, size: M.size }));
  const W = 3 * 512, H = 512, tex = device.createTexture({ size: [W, H], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
  const L = ['snow', 'drift', 'trod'].map(n => GRAINS.indexOf(n)), col = (M.snow && M.snow.powder) || [0.92, 0.94, 0.98];
  const mod = device.createShaderModule({ code: `
@group(0) @binding(0) var grains: texture_2d_array<f32>; @group(0) @binding(1) var smp: sampler;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i32(i & 1u) * 4 - 1), f32(i32(i >> 1u) * 4 - 1), 0.0, 1.0); }
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let cell = i32(pos.x / 512.0); let uv = fract(pos.xy / 512.0) * 2.0; let layer = array<i32, 3>(${L.join(', ')})[cell];
  let c = textureSampleLevel(grains, smp, uv, layer, 0.0); let tone = c.r * 2.0; let s = (c.gb * 255.0 - 128.0) / 127.0;
  let n = normalize(vec3f(s.x, 1.0, s.y) * vec3f(0.9, 1.0, 0.9)); let sun = normalize(vec3f(-0.78, 0.42, -0.46));
  let nl = max(dot(n, sun), 0.0); let sky = vec3f(0.30, 0.38, 0.52) * (0.6 + 0.4 * n.y);
  let hv = normalize(sun + vec3f(0.0, 1.0, 0.0)); let mm = c.a * c.a; let hn = max(dot(n, hv), 0.0); let shine = 0.04 * mm * mm / (3.14 * pow(hn * hn * (mm * mm - 1.0) + 1.0, 2.0)) * 0.25;
  let lit = vec3f(${col.map(v => v.toFixed(4)).join(', ')}) * tone * (1.55 * nl + sky) + shine;
  return vec4f(pow(min(lit * 0.62, vec3f(1.0)), vec3f(1.0 / 2.2)), 1.0);
}` });
  const pipe = device.createRenderPipeline({ layout: 'auto', vertex: { module: mod, entryPoint: 'vs' }, fragment: { module: mod, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] } });
  const bg = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: stack.view }, { binding: 1, resource: device.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', magFilter: 'linear', minFilter: 'linear' }) }] });
  const enc = device.createCommandEncoder(), pass = enc.beginRenderPass({ colorAttachments: [{ view: tex.createView(), loadOp: 'clear', storeOp: 'store' }] }); pass.setPipeline(pipe); pass.setBindGroup(0, bg); pass.draw(3); pass.end();
  const buf = device.createBuffer({ size: W * H * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }); enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: W * 4 }, [W, H]); device.queue.submit([enc.finish()]);
  await buf.mapAsync(GPUMapMode.READ); const cv = document.querySelector('#c'); cv.width = W; cv.height = H; cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buf.getMappedRange().slice(0)), W, H), 0, 0); window.__png = cv.toDataURL('image/png');
} catch (e) { log.push('threw: ' + String(e && e.stack || e).slice(0, 500)); }
window.__done = true;
