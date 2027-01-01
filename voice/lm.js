// The small voice itself (docs/adr/0081): words to numbers and back, the engine (engine.wasm, from tools/voice/engine.c), and one answer at a time, taken in pieces as small as the caller likes.
// The same file runs in a worker, on the page when there can be no worker, and in Node for the tests. It knows nothing of the game.
const L = 64, D = 256, FF = 768, V = 8192, ROWS = [D, D, D, D, FF, FF, D], COLS = [D, D, D, D, D, D, FF]; export const ROOM = 448;
const half = new Float32Array(65536); for (let i = 0; i < 65536; i++) { const s = i >> 15 ? -1 : 1, e = i >> 10 & 31, m = i & 1023; half[i] = e === 0 ? s * m * 2 ** -24 : e === 31 ? 0 : s * (1 + m / 1024) * 2 ** (e - 15); }
// what was wrapped as a module's only section
function unwrap(buf) { const u = new Uint8Array(buf); let p = 9; const leb = () => { let n = 0, s = 0, b; do { b = u[p++]; n += (b & 127) * 2 ** s; s += 7; } while (b & 128); return n; }; if (u[8] !== 0) throw new Error('not a wrapped file'); leb(); const k = leb(); p += k; return u.subarray(p); }

// ---- words and numbers: byte-level pairs, as the model learned them
function wordTable({ v, m }) {
  const bytes = [], chars = {}; { const ok = []; for (const [a, b] of [[33, 126], [161, 172], [174, 255]]) for (let i = a; i <= b; i++) ok.push(i); let n = 0; for (let b = 0; b < 256; b++) { const c = String.fromCharCode(ok.includes(b) ? b : 256 + n++); bytes[b] = c; chars[c] = b; } }
  const ids = new Map(v.map((t, i) => [t, i])), rank = new Map(m.map((q, i) => [q, i])), cut = /[^\r\n\p{L}\p{N}]?\p{L}+|\p{N}{1,3}| ?[^\s\p{L}\p{N}]+[\r\n]*|\s*[\r\n]+|\s+(?!\S)|\s+/gu, memo = new Map(), enc = new TextEncoder();
  const word = (w) => { if (memo.has(w)) return memo.get(w); let p = [...enc.encode(w)].map(b => bytes[b]); while (p.length > 1) { let best = 1e9, at = -1; for (let i = 0; i < p.length - 1; i++) { const r = rank.get(p[i] + ' ' + p[i + 1]); if (r < best) { best = r; at = i; } } if (at < 0) break; p.splice(at, 2, p[at] + p[at + 1]); } const o = p.map(t => ids.get(t) ?? 0); if (memo.size < 4000) memo.set(w, o); return o; };
  return { encode: (t) => (t.match(cut) || []).flatMap(word), decode: (list) => new TextDecoder().decode(Uint8Array.from(list.flatMap(i => [...(v[i] || '')].map(c => chars[c] ?? 63)))) };
}

// get(name): the bytes of one of this folder's files. said(part): how much of it has come, 0 to 1
export async function createLM(get, said = () => {}) {
  const words = JSON.parse(new TextDecoder().decode(await get('words.json'))), { instance: { exports: E } } = await WebAssembly.instantiate(await get('engine.wasm'), {}); said(0.02); E.init(); const T = wordTable(words), mem = E.memory.buffer, f32 = (w, l, m, n) => new Float32Array(mem, E.at(w, l, m), n);
  for (let k = 0; k < 2; k++) {
    let u = unwrap(await get(`mind-${k}.wasm`)), p = 0; const raw = (n) => u.subarray(p, p += n), fl = (to) => new Uint8Array(mem, to.byteOffset, to.byteLength).set(raw(to.byteLength));
    if (!k) { new Uint8Array(mem, E.at(5, 0, 0), V * D).set(raw(V * D)); fl(f32(6, 0, 0, V)); fl(f32(4, 0, 0, D)); }
    for (let l = k ? words.first : 0; l < (k ? L : words.first); l++) { fl(f32(2, l, 0, D)); fl(f32(3, l, 0, D)); for (let m = 0; m < 7; m++) { const n = ROWS[m] * COLS[m]; new Uint8Array(mem, E.at(0, l, m), n / 2).set(raw(n / 2)); const s = raw(n / 16), to = f32(1, l, m, n / 32); for (let i = 0; i < to.length; i++) to[i] = half[s[i * 2] | s[i * 2 + 1] << 8]; } }
    u = null; said(0.5 + 0.5 * k);
  }
  { const c = f32(9, 0, 0, ROOM * 32), s = f32(10, 0, 0, ROOM * 32); for (let p = 0; p < ROOM; p++) for (let i = 0; i < 32; i++) { const a = p / 10000 ** (i / 32); c[p * 32 + i] = Math.cos(a); s[p * 32 + i] = Math.sin(a); } }
  const odds = f32(7, 0, 0, V), toks = new Int32Array(mem, E.at(8, 0, 0), 16);
  let job = null, have = [];                                     // have: what is standing in the engine's memory already, so that a second question to the same person is not read from the start
  const M = { encode: T.encode, decode: T.decode, odds, get busy() { return !!job; } };
  // ask it something. o: { max, heat, seed, stop }
  M.start = (prompt, o = {}) => { const ids = T.encode(prompt), max = o.max || 48; while (ids.length > ROOM - max) ids.shift(); let same = 0; while (same < ids.length - 1 && same < have.length && have[same] === ids[same]) same++; let s = (o.seed ?? Date.now()) >>> 0; job = { ids, at: same, l: 0, out: [], max, heat: o.heat ?? 0, rnd: () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; } }; have.length = same; return job; };
  const choose = (j) => { if (!(j.heat > 0)) { let b = 0; for (let i = 1; i < V; i++) if (odds[i] > odds[b]) b = i; return b; } let mx = -1e9; for (let i = 0; i < V; i++) if (odds[i] > mx) mx = odds[i]; const c = []; let sum = 0; for (let i = 0; i < V; i++) { const p = Math.exp((odds[i] - mx) / j.heat); if (p > 0.04) { c.push([i, p]); sum += p; } } c.sort((a, b) => b[1] - a[1]); let r = j.rnd() * sum * 0.94; for (const [i, p] of c) if ((r -= p) <= 0) return i; return c[0][0]; };
  // go on for about so many thousandths of a second. Returns { text, done }; text is all there is so far
  M.go = (ms = 1e9) => { const j = job; if (!j) return { text: '', done: true }; const t0 = performance.now(), step = ms > 1000 ? L : 8;
    while (job) { const left = j.ids.length - j.at, n = Math.min(16, left); if (j.l === 0) for (let i = 0; i < n; i++) toks[i] = j.ids[j.at + i]; E.run(n, j.at, j.l, Math.min(L, j.l + step)); j.l += step;
      if (j.l >= L) { j.l = 0; for (let i = 0; i < n; i++) have.push(j.ids[j.at + i]); j.at += n; if (j.at === j.ids.length) { const w = choose(j); j.out.push(w); j.ids.push(w); const t = T.decode(j.out), e = t.indexOf('<|'); if (e >= 0 || j.out.length >= j.max || j.ids.length >= ROOM || w === 2) { job = null; return { text: (e >= 0 ? t.slice(0, e) : t).trim(), done: true, n: j.out.length, whole: e >= 0 }; } } }
      if (performance.now() - t0 >= ms) break; }
    const t = T.decode(j.out), cut = t.lastIndexOf('<'); return { text: (cut > t.length - 11 && cut >= 0 ? t.slice(0, cut) : t).trim(), done: false }; };
  M.drop = () => { job = null; };
  return M;
}
