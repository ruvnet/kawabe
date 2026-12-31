// What feet leave behind in snow and sand (docs/adr/0066): one picture of 1024 by 1024 spots, five hundredths of a pace each, laid end to end over the world. It holds
// the 51 paces about the wayfarer; what is walked away from is wiped a strip at a time, and falling snow fills the rest in slowly. gfx.js looks it up for the ground.
import { SNOW, DUNES, COAST, NR } from './regions.js';
const N = 1024, S = 0.05, COL = 64, MANY = N / COL, WIDE = COL * S;

export function createTracks(Q) {
  const { X, H } = Q, R = X.R, data = new Uint8Array(N * N), T = { stamps: 0 }, last = new WeakMap(), P = new Float32Array(NR); let cx = null, cz = null, fill = 0, scan = 0, movers = [];
  const send = (x, y, w, h) => { const b = new Uint8Array(w * h); for (let j = 0; j < h; j++) b.set(data.subarray((y + j) * N + x, (y + j) * N + x + w), j * w); R.setPrints(b, x, y, w, h); };
  // how well the ground takes a print here: 0 not at all
  const soft = T.soft = (x, z) => { const y = X.groundY(x, z); if (y < -0.3) return 0; let k = X.weather.now.lie * 0.9; const b = X.beyond; if (b && b.weight(x, z) > 0) { k = Math.max(k, b.snowy(x, z, y)); b.parts(x, z, P); k = Math.max(k, P[DUNES] * 0.9, P[COAST] * (y < 1.6 ? 0.8 : 0)); } return k; };
  // one print: a rounded oblong, w across and l along, d deep (0..1)
  T.print = (x, z, yaw, w, l, d) => {
    const r = Math.ceil(Math.max(w, l) / 2 / S) + 1, px = x / S, pz = z / S, i0 = Math.floor(px) - r, j0 = Math.floor(pz) - r, m = r * 2 + 1, c = Math.cos(yaw), s = Math.sin(yaw), u0 = ((i0 % N) + N) % N, v0 = ((j0 % N) + N) % N;
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const dx = (i0 + i + 0.5 - px) * S, dz = (j0 + j + 0.5 - pz) * S, across = (dx * c - dz * s) / (w / 2), along = (dx * s + dz * c) / (l / 2), q = across * across + along * along; if (q > 1.25) continue; const k = ((v0 + j) % N) * N + ((u0 + i) % N), v = Math.round(255 * d * Math.min(1, (1.25 - q) * 3.2)); if (v > data[k]) data[k] = v; }
    for (const [a, w1] of u0 + m > N ? [[u0, N - u0], [0, u0 + m - N]] : [[u0, m]]) for (const [b, h1] of v0 + m > N ? [[v0, N - v0], [0, v0 + m - N]] : [[v0, m]]) send(a, b, w1, h1); T.stamps++;
  };
  const wipe = (c, across) => { const a = ((c % MANY) + MANY) % MANY * COL; if (across) { for (let j = 0; j < N; j++) data.fill(0, j * N + a, j * N + a + COL); send(a, 0, COL, N); } else { data.fill(0, a * N, (a + COL) * N); send(0, a, N, COL); } };
  const KIND = { man: [0.15, 0.32, 0.60, 0.10, 0.9], horse: [0.17, 0.19, 0.55, 0.17, 1], small: [0.07, 0.09, 0.30, 0.05, 0.7], big: [0.26, 0.44, 0.74, 0.17, 1] };
  function walk(o, kind, up) {
    let q = last.get(o); if (!q) { last.set(o, { x: o.x, z: o.z, side: 1 }); return; } const dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz), K = KIND[kind]; if (d < K[2]) return; q.x = o.x; q.z = o.z; if (d > 3 || up) return;
    const k = soft(o.x, o.z); if (k < 0.3) return; const yaw = Math.atan2(dx, dz); q.side = -q.side; T.print(o.x + Math.cos(yaw) * K[3] * q.side, o.z - Math.sin(yaw) * K[3] * q.side, yaw, K[0], K[1], K[4] * Math.min(1, k + 0.2)); if (kind === 'horse') T.print(o.x - Math.cos(yaw) * K[3] * q.side + dx * 0.4, o.z + Math.sin(yaw) * K[3] * q.side + dz * 0.4, yaw, K[0], K[1], K[4] * k);
  }
  T.step = (dt) => {
    if (Q.room || !R.setPrints) return; const a = Math.floor(H.x / WIDE), b = Math.floor(H.z / WIDE);
    if (cx === null || Math.abs(a - cx) > 7 || Math.abs(b - cz) > 7) { data.fill(0); R.setPrints(data, 0, 0, N, N); cx = a; cz = b; }
    while (cx !== a) { cx += Math.sign(a - cx); wipe(cx + (a >= cx ? MANY / 2 - 1 : -MANY / 2), true); } while (cz !== b) { cz += Math.sign(b - cz); wipe(cz + (b >= cz ? MANY / 2 - 1 : -MANY / 2), false); }
    if (H.ride) walk(H.ride, 'horse', (H.ride.hop || 0) > 0.1); else walk(H, 'man', H.hop || Q.air.aloft);
    if (!H.ride && !H.hop && (H.st === 'roll' || H.gliss > 0.3) && soft(H.x, H.z) > 0.3) { const y = Math.atan2(H.vx, H.vz); T.print(H.x, H.z, y, H.gliss > 0.3 ? 0.42 : 0.5, 0.7, 0.75); }
    if ((scan -= dt) <= 0) { scan = 0.7; const near = (o) => Math.abs(o.x - H.x) < 22 && Math.abs(o.z - H.z) < 22; movers = []; for (const e of Q.E) if (!e.dead && !e.fly && e.type !== 'wisp' && near(e)) movers.push([e, e.type === 'hopper' ? 'big' : (e.K?.size || 1) > 1.15 ? 'big' : 'man']); for (const v of X.S.villagers) if (near(v)) movers.push([v, 'man']); if (Q.hamlets) for (const L of Q.hamlets.live.values()) for (const f of L.folk) if (near(f.thing)) movers.push([f.thing, 'man']); for (const c of Q.beasts?.list || []) if (near(c) && !c.aloft && !c.herd?.aloft) movers.push([c, 'small']); if (movers.length > 40) movers.length = 40; }
    for (const [o, k] of movers) walk(o, k, (o.air || 0) > 0.2);
    // snow coming down fills them in, and wind sooner
    const n = X.weather.now; if ((fill += dt * (Math.min(1, n.snow * 1.4) + Math.max(0, n.wind - 1.2) * 0.4)) > 4) { fill = 0; let any = false; for (let k = 0; k < data.length; k++) if (data[k]) { data[k] = Math.max(0, data[k] - 12); any = true; } if (any) R.setPrints(data, 0, 0, N, N); }
  };
  T.data = data; return T;
}
