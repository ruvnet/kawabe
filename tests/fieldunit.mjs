import { stoneOf, capOf, triangles, lift, ball } from '../js/field.js';
let bad = 0; const B = lift((x, y, z) => ball(x, y, z, 1), [-1.3, -1.3, -1.3, 1.3, 1.3, 1.3], 0.2); let out = 0, vol = 0;
for (let i = 0; i < B.I.length; i += 3) { const p = (k) => [0, 1, 2].map((a) => B.P[B.I[i + k] * 3 + a]), a = p(0), b = p(1), c = p(2), u = b.map((v, k) => v - a[k]), v = c.map((q, k) => q - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * a[0] + n[1] * a[1] + n[2] * a[2] < 0) out++; vol += (a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) / 6; }
console.log('ball', triangles(B), 'inside out', out, 'volume', vol.toFixed(2), '(4.19)'); if (out && out !== triangles(B)) bad++;
for (let f = 0; f < 3; f++) { const t = performance.now(); const L = []; for (let s = 0; s < 8; s++) L.push(triangles(stoneOf(s, f)) + '/' + triangles(capOf(s, f))); console.log('fine', f, L.join(' '), (performance.now() - t).toFixed(0) + 'ms'); }
process.exit(bad);
