// What the valley is made of. Ten surfaces (seven Poly Haven scans, three Higgsfield pictures: tools/tex/scans.py, pack.py): a colour sheet, each surface divided by its own mean so
// that the palette in geo.js still sets the colour, and a height sheet. From the heights this makes, for every size, the normals, the
// roughness and the hollows, and stacks them all as two layered textures for the PBR shading in gfx.js.
export const LAYERS = ['grass', 'forest', 'dirt', 'rock', 'pebble', 'thatch', 'wood', 'plaster', 'stone', 'tile'];
const S = 512, N = LAYERS.length, LEVELS = 9;
//                  how deep it is cut, roughness at the top of the grain, and in its hollows
const MAKE = { grass: [1.6, 0.78, 0.95], forest: [2.4, 0.82, 0.98], dirt: [1.5, 0.84, 0.97], rock: [3.4, 0.62, 0.92], pebble: [3.0, 0.42, 0.95], thatch: [2.6, 0.70, 0.97], wood: [1.8, 0.58, 0.90], plaster: [0.9, 0.80, 0.95], stone: [2.0, 0.66, 0.93], tile: [0.8, 0.30, 0.62] };
import { fetchAgain } from './again.js';
const sheet = async (url) => { const r = await fetchAgain(url); return createImageBitmap(await r.blob()); };

export function blankSurfaces(device) {                       // until the sheets are here (or if they never come): plain colour, as smooth as chalk
  const mk = (px) => { const t = device.createTexture({ size: [1, 1, N], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }); for (let i = 0; i < N; i++) device.queue.writeTexture({ texture: t, origin: [0, 0, i] }, new Uint8Array(px), { bytesPerRow: 4 }, [1, 1]); return t.createView({ dimension: '2d-array' }); };
  return { color: mk([107, 107, 107, 128]), detail: mk([128, 128, 217, 255]), ready: false };
}
export async function loadSurfaces(device, pause, small) {      // small: a phone. The slopes and roughness are kept at half the size: 10 MB less to hold and to read, and not to be told apart from three steps off
  const LOSS = small ? 1 : 0;
  const [ca, ha, bark] = await Promise.all([sheet('./tex/albedo.webp'), sheet('./tex/height.webp'), sheet('./tex/bark.webp').catch(() => null)]);
  const usage = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST, tex = (k = 0) => device.createTexture({ size: [S >> k, S >> k, N], mipLevelCount: LEVELS - k, format: 'rgba8unorm', usage });
  const color = tex(), detail = tex(LOSS), cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < N; i++) {
    const [deep, r0, r1] = MAKE[LAYERS[i]], sx = (i % 5) * S, sy = Math.floor(i / 5) * S;
    for (let k = 0; k < LEVELS; k++) {
      const s = S >> k, n = s * s; cv.width = cv.height = s; x.imageSmoothingQuality = 'high';
      x.drawImage(ha, sx, sy, S, S, 0, 0, s, s); const h = x.getImageData(0, 0, s, s).data; x.drawImage(ca, sx, sy, S, S, 0, 0, s, s); const c = x.getImageData(0, 0, s, s).data, d = new Uint8Array(n * 4), m = s - 1, amp = deep * s / S * 2.2 / 255;
      if (k < LOSS) for (let q = 0; q < n * 4; q += 4) c[q + 3] = h[q]; else for (let y = 0, q = 0; y < s; y++) for (let u = 0; u < s; u++, q += 4) {
        const v = h[q], dx = (h[(y * s + ((u + 1) & m)) * 4] - h[(y * s + ((u - 1) & m)) * 4]) * amp, dy = (h[(((y + 1) & m) * s + u) * 4] - h[(((y - 1) & m) * s + u) * 4]) * amp, l = 1 / Math.sqrt(dx * dx + dy * dy + 1), t = v / 255;
        d[q] = 128 - dx * l * 127; d[q + 1] = 128 - dy * l * 127; d[q + 2] = (r1 + (r0 - r1) * t) * 255; d[q + 3] = 110 + 145 * Math.min(1, t * 1.7); c[q + 3] = v;
      }
      device.queue.writeTexture({ texture: color, mipLevel: k, origin: [0, 0, i] }, c, { bytesPerRow: s * 4 }, [s, s]); if (k >= LOSS) device.queue.writeTexture({ texture: detail, mipLevel: k - LOSS, origin: [0, 0, i] }, d, { bytesPerRow: s * 4 }, [s, s]);
    }
    if (pause) await pause();
  }
  ca.close?.(); ha.close?.(); return { bark, color: color.createView({ dimension: '2d-array' }), detail: detail.createView({ dimension: '2d-array' }), ready: true };
}
// a small block of noise that repeats in every direction, for the clouds: r broad billows, g their ragged edges
export function cloudNoise(device) {
  const n = 32, d = new Uint8Array(n * n * n * 2), H = (x, y, z, s, p) => { let h = Math.imul((x % p + p) % p + 1, 374761393) ^ Math.imul((y % p + p) % p + 7, 668265263) ^ Math.imul((z % p + p) % p + 13, 2147483647) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const worley = (x, y, z, p, s) => { const f = p / n, X = x * f, Y = y * f, Z = z * f, ix = Math.floor(X), iy = Math.floor(Y), iz = Math.floor(Z); let b = 9; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = ix + i, c = iy + j, e = iz + k, dx = a + H(a, c, e, s, p) - X, dy = c + H(a, c, e, s + 1, p) - Y, dz = e + H(a, c, e, s + 2, p) - Z; b = Math.min(b, dx * dx + dy * dy + dz * dz); } return 1 - Math.min(1, Math.sqrt(b)); };
  let q = 0; for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = worley(x, y, z, 4, 1), b = worley(x, y, z, 8, 5), c = worley(x, y, z, 16, 9); d[q++] = Math.min(255, (a * 0.62 + b * 0.26 + c * 0.12) * 285); d[q++] = Math.min(255, (b * 0.55 + c * 0.45) * 275); }
  const t = device.createTexture({ size: [n, n, n], dimension: '3d', format: 'rg8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }); device.queue.writeTexture({ texture: t }, d, { bytesPerRow: n * 2, rowsPerImage: n }, [n, n, n]); return t.createView();
}
