// What colour the sun is, and how far an eye has opened, for any height of the sun: the same air as in the sky's table (js/atmos.js), worked out for one ray at a time.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const RE = 6360, RA = 6430, BR = [0.0058, 0.0135, 0.0331], BO = [0.00065, 0.00188, 0.000085];
// how much of the sun's light comes through to `h` kilometres up when the sine of its height is s
export function through(s, h = 0.35, haze = 0.0075) {
  const r = RE + h, b = r * s, c = b < 0 ? Math.sqrt(Math.max(0, r * r - b * b)) : r, shade = b < 0 ? sstep(RE - 9, RE + 6, c) : 1, L = (-b + Math.sqrt(Math.max(0, b * b - r * r + RA * RA))) / 24; let a = 0, m = 0, o = 0;
  for (let i = 0; i < 24; i++) { const t = (i + 0.5) * L, y = Math.max(0, Math.sqrt(r * r + t * t + 2 * t * b) - RE); a += Math.exp(-y / 8) * L; m += Math.exp(-y / 1.2) * L; o += Math.max(0, 1 - Math.abs(y - 25) / 15) * L; }
  return BR.map((k, i) => Math.exp(-(k * a + haze * 1.1 * m + BO[i] * o)) * shade);
}
// The sun as the sky sees it. Below the horizon it sinks at two fifths of its pace, so that an afterglow lasts as long as people remember one lasting.
export const skySine = (el) => el > 0 ? el : el * 0.42;
// the light on the clouds, which stand high enough to keep the sun for some minutes after the land has lost it: colour and strength
export function onClouds(s) { const t = through(s, 4.5, 0.004), m = Math.max(t[0], t[1], t[2], 1e-5), k = Math.pow(m, 0.30) * sstep(-0.085, 0.02, s) * 1.16; return t.map(v => Math.pow(v / m, 0.50) * k); }
// how wide the eye stands open: by the light straight overhead (logarithms, measured from the table), and no wider than an eye can
const OPEN = [[-0.1392, -14.06], [-0.1097, -11.93], [-0.0785, -9.96], [-0.0523, -8.40], [-0.0262, -7.37], [0, -6.64], [0.0349, -6.01], [0.0872, -5.53], [0.2079, -5.06], [0.5736, -4.51], [1, -4.3]];
export function opened(s) { let i = 0; while (i < OPEN.length - 2 && s > OPEN[i + 1][0]) i++; const a = OPEN[i], b = OPEN[i + 1], z = a[1] + (b[1] - a[1]) * clamp((s - a[0]) / (b[0] - a[0]), 0, 1); return Math.min(900, 26 * Math.exp((-4.615 - z) * 0.84)); }
