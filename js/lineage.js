// Minds that are handed down (docs/adr/0079). Blood was always inherited here (js/main.js); so were the eight drives of a person's harness (js/agents.js). This adds what a life teaches:
//   a mind      every person has a small network of their own (ruv-FANN, 8 > 6 > 6), taught by their own days: in this state, in this season, how well does each kind of work go for me? A child begins with a
//               mixture of its parents' networks, neuron by neuron, as they are on the day it is born. What the parents learned, it need not learn again; what they had wrong, it has wrong too.
//   ways        knacks (js/ways.js) found by somebody, shown from hand to hand, a little changed at each showing, and gone with the last who knew them
//   customs     how one greets, buries, keeps luck: they do nothing, and so drift apart from house to house and from village to village
//   songs       about things that happened (js/tales.js), worn down and mended in the passing on
//   grudges     a quarrel does not end with the one who had it. It goes to the children, and between houses it becomes a feud with a cause and a year, which cools slowly, or ends: by a wedding, or by somebody standing between
// Everything is in S.lin and on the people, and is saved with the village. rules switches parts off: only the experiment does that (tools/generations).
import { WAYS, WAY, blank, sum, mayFind, show, use, forget, takeCustoms, makeTune, bendTune, pool, LOCI } from './ways.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), IN = 8, HID = 6, OUT = 6, NP = IN * HID + HID + HID * OUT + OUT, ROWS = 12;
const pair = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
const b64 = (u8) => { let s = ''; for (const c of u8) s += String.fromCharCode(c); return btoa(s); }, un64 = (t) => Uint8Array.from(atob(t), c => c.charCodeAt(0));
export const RULES = { parents: true, others: true, nets: true, ways: true };

export function createLineage({ S, ageOf, residents, chronicle, minds, agents, soc, civic, rules = RULES, rnd = Math.random }) {
  const fresh = () => ({ v: 1, first: {}, lost: {}, songs: [], sid: 1, feuds: [], over: [] }); let E = S.lin = fresh(); const L = { rules, on: {} }; Object.defineProperty(L, 'E', { get: () => E });
  const byId = (id) => S.villagers.find(v => v.id === id), ev = (k, d) => L.on.event?.(k, d), adult = (v) => ageOf(v) >= 16;
  const parentsOf = (v) => (soc.E.kin[v.id]?.par || []).map(byId).filter(Boolean);

  // ---------------------------------------------------------------- the small networks
  const sizes = [IN, HID, OUT], acts = ['Tanh', 'Sigmoid'];
  const flat = (net) => { const d = JSON.parse(net.dump().json), w = new Float32Array(NP); let k = 0; for (const l of d.layers) { for (const x of l.weights) w[k++] = x; for (const x of l.bias) w[k++] = x; } return w; };
  // the package keeps a layer's weights by output: the first IN of them belong to the first hidden neuron
  const dense = (w) => { let k = 0; return JSON.stringify({ schema: 'ruv-fann.dense-layers/1', layers: [[IN, HID], [HID, OUT]].map(([i, o], n) => { const weights = Array.from(w.subarray(k, k += i * o)), bias = Array.from(w.subarray(k, k += o)); return { inputs: i, outputs: o, weights, bias, activation: acts[n], steepness: 1 }; }) }); };
  const netOf = (v) => { if (v.net || !rules.nets || !minds?.ready) return v.net; v.net = minds.make('self', sizes, acts, ROWS, 0.02, v.netW ? { json: dense(v.netW), seen: v.nseen || 0 } : null); v.netW = null; return v.net; };
  const weightsOf = (v) => (v.net ? flat(v.net) : v.netW || null);
  // neuron by neuron: each hidden one, with all that leads into it and out of it, comes from one parent or the other; then a little noise
  const mixed = (a, b) => { const w = new Float32Array(NP); for (let h = 0; h < HID; h++) { const p = rnd() < 0.5 ? a : b; for (let i = 0; i < IN; i++) w[h * IN + i] = p[h * IN + i]; w[IN * HID + h] = p[IN * HID + h]; for (let o = 0; o < OUT; o++) w[IN * HID + HID + o * HID + h] = p[IN * HID + HID + o * HID + h]; } const b0 = IN * HID + HID + HID * OUT; for (let o = 0; o < OUT; o++) w[b0 + o] = (a[b0 + o] + b[b0 + o]) / 2; for (let i = 0; i < NP; i++) w[i] += (rnd() - 0.5) * 0.06; return w; };
  const X1 = new Float64Array(IN), BX = new Float64Array(ROWS * IN), BY = new Float64Array(ROWS * OUT);
  const sit = (x, o, n, cold, scarce, tick, age) => { x[o] = n.hunger; x[o + 1] = n.rest; x[o + 2] = n.social; x[o + 3] = n.purpose; x[o + 4] = Math.min(1, cold); x[o + 5] = scarce ? 1 : 0; x[o + 6] = tick / 5; x[o + 7] = Math.min(1, age / 80); return x; };
  const mind = agents.mind = {
    // how much a person goes by their own network: nothing at first, more with what it has seen (a child's counts half of what its parents' had seen)
    weight: (v) => (rules.nets ? 1.1 * clamp(((v.nseen || 0) - 12) / 90, 0, 1) : 0),
    ask: (v, n, cold, scarce, tick, age) => { const m = (v.nseen || 0) > 12 ? netOf(v) : null; return m ? m.run(sit(X1, 0, n, cold, scarce, tick, age)) : null; },
    note: (v, n, cold, scarce, tick, age, act, out) => { const r = v.ring || (v.ring = { x: new Float64Array(36 * IN), a: new Uint8Array(36), o: new Float32Array(36), n: 0, at: 0 }); sit(r.x, r.at * IN, n, cold, scarce, tick, age); r.a[r.at] = act; r.o[r.at] = out; if (L.watch && age >= 6 && age < 9) { const m = netOf(v); if (m) { L.watch.n++; L.watch.e += Math.abs(m.run(sit(X1, 0, n, cold, scarce, tick, age))[act] - out); } } r.at = (r.at + 1) % 36; r.n = Math.min(36, r.n + 1); v.nseen = Math.min(2000, (v.nseen || 0) + 1); },
    learn: (v) => { const r = v.ring, m = r && r.n >= 6 ? netOf(v) : null; if (!m) return; for (let pass = 0; pass < 3; pass++) { for (let k = 0; k < ROWS; k++) { const i = k < 6 && pass === 0 ? (r.at - 1 - k + 72) % 36 % r.n : rnd() * r.n | 0; for (let c = 0; c < IN; c++) BX[k * IN + c] = r.x[i * IN + c]; const o = m.run(BX.subarray(k * IN, k * IN + IN)); for (let c = 0; c < OUT; c++) BY[k * OUT + c] = o[c]; BY[k * OUT + r.a[i]] = r.o[i]; } m.train(BX, BY, ROWS); m.refresh(); } },
  };

  // ---------------------------------------------------------------- what a person carries
  // somebody who was not born here brings the customs of wherever that was, and a knack or two
  L.of = (v) => { if (v.cul) return v.cul; const c = v.cul = blank(); v.src = v.src || {}; const mate = v.partner && byId(v.partner), ps = parentsOf(v).filter(p => p.cul);
    if (ps.length) takeCustoms(c, ps.map(p => p.cul), rnd); else { takeCustoms(c, mate?.cul ? [mate.cul] : [], rnd, mate?.cul ? 0.1 : 1); if (rules.ways && ageOf(v) > 14) { const easy = WAYS.filter(w => !w.needs); for (let i = 0, n = rnd() < 0.5 ? 1 : 2; i < n; i++) { const w = easy[rnd() * easy.length | 0]; c.k[w.id] = +(0.35 + rnd() * 0.3).toFixed(2); v.src[w.id] = ['home', '']; if (!E.first[w.id]) E.first[w.id] = [v.name, S.year, 1]; } } } v.sum = null; return c; };
  L.sum = (v) => v.sum || (v.sum = sum(L.of(v)));
  const house = (v, k) => { let b = 0; for (const o of residents({ id: v.home })) b = Math.max(b, L.sum(o)[k]); return b; };
  L.food = (v) => 1 + L.sum(v).food; L.work = (v) => 1 + 0.6 * L.sum(v).work;
  L.warm = (v) => 1 - clamp(house(v, 'cold'), 0, 0.6); L.health = (v) => 1 - clamp(0.7 * house(v, 'health') + 0.3 * L.best('health'), 0, 0.5);
  L.best = (k) => { let b = 0; for (const v of S.villagers) b = Math.max(b, L.sum(v)[k]); return b; };

  const pass = (from, to, effort, rel) => { const got = show(L.of(from), L.of(to), effort, rnd); for (const id of got) { to.src = to.src || {}; to.src[id] = [rel, from.name]; if (E.lost[id]) delete E.lost[id]; } to.sum = null; return got; };
  L.teach = (to, id, q, name) => { const c = L.of(to); if (!WAY[id] || (WAY[id].needs || []).some(n => !(n in c.k))) return false; const fresh = !(id in c.k); c.k[id] = +Math.max(c.k[id] || 0, q).toFixed(3); to.src[id] = ['', name]; to.sum = null; delete E.lost[id]; return fresh; };

  // ---------------------------------------------------------------- birth
  const born0 = soc.born; soc.born = (c, a, b) => {
    born0(c, a, b); const P = [a, b].filter(Boolean); c.cul = blank(); c.src = {};
    if (rules.parents && P.length) { takeCustoms(c.cul, P.map(L.of), rnd); if (rules.nets && P.every(p => weightsOf(p))) { const [x, y] = [P[0], P[P.length - 1]]; c.netW = mixed(weightsOf(x), weightsOf(y)); c.nseen = Math.round(Math.min(x.nseen || 0, y.nseen || 0) * 0.5); } }
    else takeCustoms(c.cul, S.villagers.filter(v => v !== c && v.cul).map(v => v.cul), rnd);      // (with nothing from its parents, a child does as anybody does)
    // born to one side of a feud
    for (const f of E.feuds) { const other = f.a === c.clan ? f.b : f.b === c.clan ? f.a : null; if (other && rules.parents) for (const o of S.villagers) if (o.clan === other && rnd() < 0.5) civic.warm(c, o, -0.35 * Math.min(1, f.heat)); }
  };

  // ---------------------------------------------------------------- death: what was theirs to hand on, and what goes with them
  const died0 = soc.died; soc.died = (v) => {
    const kids = S.parents.filter(t => t[0] === v.id).map(t => byId(t[1])).filter(o => o && o !== v), rel = Object.entries(civic.Z.rel).filter(([k]) => k.split('|').includes(v.id)).map(([k, r]) => [byId(k.split('|').find(x => x !== v.id)), r]).filter(x => x[0]);
    const out = died0(v);
    if (rules.parents) for (const [o, r] of rel) if (Math.abs(r) > 0.3) for (const c of kids) if (c !== o) civic.warm(c, o, r * 0.55);      // their friends are your friends, and the other thing
    L.gone(v); return out;
  };
  L.gone = (v) => { if (!v.cul) return; const left = pool(S.villagers.filter(o => o !== v && o.cul).map(o => o.cul)); for (const id in v.cul.k) if (!left[id] && v.cul.k[id] > 0.2) { E.lost[id] = S.year; chronicle(`${v.name} was the last who knew ${WAY[id].name}. Nobody knows it now`); ev('lost', { who: [v.name], ids: [v.id], way: id, houses: [v.clan] }); }
    for (const s of v.cul.s) if (!S.villagers.some(o => o !== v && o.cul?.s.includes(s))) { const g = E.songs.find(q => q.i === s); if (g && !g.kept) E.songs.splice(E.songs.indexOf(g), 1); } try { v.net?.free(); } catch { /* gone */ } v.net = null; v.netW = null; };

  // ---------------------------------------------------------------- feuds
  const between = (a, b) => E.feuds.find(f => (f.a === a && f.b === b) || (f.a === b && f.b === a)) || null; L.feud = between;
  L.feudOf = (v) => E.feuds.filter(f => f.a === v.clan || f.b === v.clan).sort((x, y) => y.heat - x.heat)[0] || null;
  // something was done by one house to another. why: how they will put it a hundred years on
  L.wrong = (a, b, why, n, at) => { if (!a || !b || a.clan === b.clan) return; const f = between(a.clan, b.clan); if (f) { f.heat = Math.min(1.6, f.heat + n * 0.5); f.n++; return; } if (rules.parents && E.feuds.length < 3 && adult(a) && adult(b) && rnd() < n) { E.feuds.push({ a: a.clan, b: b.clan, heat: 0.55 + n * 0.4, why, y: S.year, n: 1 }); chronicle(`The houses of ${a.clan} and ${b.clan} are at feud: ${why}`); ev('feud', { who: [a.name, b.name], ids: [a.id, b.id], houses: [a.clan, b.clan], why, at }); } };
  L.settle = (f, how, who = [], you) => { const i = E.feuds.indexOf(f); if (i < 0) return; E.feuds.splice(i, 1); E.over.unshift({ a: f.a, b: f.b, y: S.year, why: f.why, y0: f.y, how }); E.over.length = Math.min(E.over.length, 8); for (const v of S.villagers) for (const o of S.villagers) if (v.id < o.id && ((v.clan === f.a && o.clan === f.b) || (v.clan === f.b && o.clan === f.a))) { const k = pair(v.id, o.id); if (civic.Z.rel[k] < 0) civic.Z.rel[k] = 0.05; } chronicle(`The feud of ${f.a} and ${f.b} is over: ${how}`, S.speed <= 4); ev(how.includes('married') ? 'wedding' : 'peace', { who, houses: [f.a, f.b], why: f.why, y0: f.y, you }); };
  const tie0 = civic.tie; civic.tie = (a, b) => { const t = tie0(a, b); if (!a || !b || a.clan === b.clan || a.partner === b.id) return t; const f = E.feuds.length ? between(a.clan, b.clan) : null; return f ? clamp(t - 0.35 * f.heat, -1, 1) : t; };
  // may these two marry? Across a feud, hardly ever; and when they do, that is the end of it
  L.maywed = (a, b) => { const f = between(a.clan, b.clan); return !f || rnd() < 0.03 + 0.05 * (1 - Math.min(1, f.heat)); };
  const wed0 = soc.wed; soc.wed = (a, b, to) => { const g = wed0(a, b, to), f = between(a.clan, b.clan); if (f) { const [x, y] = a.name === b.name ? [`${a.name} of ${a.clan}`, `${b.name} of ${b.clan}`] : [a.name, b.name]; L.settle(f, `${x} and ${y} married`, [x, y]); } return g; };
  civic.wrong = L.wrong;

  // ---------------------------------------------------------------- songs
  L.song = (i) => E.songs.find(s => s.i === i) || null;
  L.compose = (v, title, about, evId) => { const s = { i: E.sid++, title, about, ev: evId ?? null, by: v.name, y: S.year, tune: makeTune(rnd), n: 0 }; E.songs.push(s); if (E.songs.length > 26) { const c = pool2(), drop = E.songs.filter(q => q !== s && !q.kept).sort((a, b) => (c[a.i] || 0) - (c[b.i] || 0))[0]; if (drop) { E.songs.splice(E.songs.indexOf(drop), 1); for (const o of S.villagers) if (o.cul) o.cul.s = o.cul.s.filter(x => x !== drop.i); } } L.of(v).s.push(s.i); return s; };
  const pool2 = () => { const c = {}; for (const v of S.villagers) for (const s of v.cul?.s || []) c[s] = (c[s] || 0) + 1; return c; };
  const sing = (from, to, p) => { for (const i of L.of(from).s) { const c = L.of(to); if (c.s.includes(i) || c.s.length >= 6 || rnd() > p) continue; const g = L.song(i); if (!g) continue; g.n++; if (rnd() < 0.05 && E.songs.length < 24 && !c.s.some(j => L.song(j)?.root === (g.root ?? g.i))) { const h = { ...g, i: E.sid++, tune: bendTune(g.tune, 0.18, rnd), root: g.root ?? g.i, y: S.year, n: 0, kept: undefined }; E.songs.push(h); c.s.push(h.i); } else c.s.push(i); } };

  // ---------------------------------------------------------------- the year
  L.year = () => {
    const V = S.villagers, by = new Map(V.map(v => [v.id, v])); for (const v of V) L.of(v);
    const school = soc.done('school') > 0, tea = L.best('peace');
    for (const v of V) {
      const a = ageOf(v), c = v.cul, ac = v.acts || [0, 0, 0, 0, 0, 0];
      if (rules.ways) {
        if (a >= 14) { const w = mayFind(c, v.trade || 'farmer', ac, rnd); if (w) { c.k[w.id] = +(0.3 + rnd() * 0.25).toFixed(2); v.src[w.id] = ['', '']; const was = E.lost[w.id]; if (!E.first[w.id] || was) { E.first[w.id] = [v.name, S.year]; delete E.lost[w.id]; chronicle(`${v.name} ${was ? 'found again' : 'hit upon'} ${w.name}`, S.speed <= 1); ev('found', { who: [v.name], ids: [v.id], way: w.id, houses: [v.clan], again: !!was }); } } }
        if (a < 20) {
          if (rules.parents) for (const p of parentsOf(v)) if (p.home === v.home && a > 4) pass(p, v, 0.10 + 0.10 * (p.acts?.[5] || 0), 'parent');
          if (rules.others && a > 6) { const t = V[rnd() * V.length | 0]; if (t && ageOf(t) >= 18 && t !== v && !parentsOf(v).includes(t)) pass(t, v, school ? 0.07 : 0.03, 'neighbour'); }
        } else if (rules.others) { for (const id of [v.friend, v.mentor]) { const o = by.get(id); if (o?.cul && rnd() < 0.5) pass(o, v, 0.05, 'friend'); } }
        if (v.partner && by.get(v.partner)?.cul) pass(by.get(v.partner), v, 0.06, 'partner');
        use(c, ac); forget(c, v.trade); v.sum = null;
      }
      if (a < 20 && a > 5 && rules.parents) for (const p of parentsOf(v)) if (p.home === v.home) sing(p, v, 0.14); if (rules.others && v.friend && by.get(v.friend)?.cul && ac[2]) sing(by.get(v.friend), v, 0.07);
      if (rnd() < 0.012) { const rs = residents({ id: v.home }).filter(o => o !== v && o.cul); if (rs.length) { const l = LOCI[rnd() * LOCI.length | 0]; c.c[l] = rs[rnd() * rs.length | 0].cul.c[l]; } }      // now and then somebody falls in with those they live with
    }
    // now and then a small thing between two houses does not get mended
    if (E.feuds.length < 2 && V.length > 11 && rnd() < 0.022) { const A = V.filter(v => adult(v)), a = A[rnd() * A.length | 0], b = a && A.filter(o => o.clan !== a.clan && !between(a.clan, o.clan)).sort((p, q) => civic.tie(a, p) - civic.tie(a, q))[rnd() * 3 | 0]; if (b) L.wrong(b, a, [`${a.name} moved a boundary stone in the night`, `${a.name} let the goat into ${b.name}\u2019s seedlings`, `${a.name} laughed at a burial`, `${a.name} turned the water away from ${b.name}\u2019s field`, `${a.name} sold ${b.name} wet charcoal`, `${a.name} promised a daughter\u2019s hand and took it back`, `${a.name} told a secret of ${b.name}\u2019s at the well`, `${a.name} would not open the door in the frost`][rnd() * 8 | 0], 1); }
    for (const f of E.feuds.slice()) { f.heat *= 1 - 0.012 - 0.05 * Math.min(1, tea); const A = V.some(v => v.clan === f.a), B = V.some(v => v.clan === f.b); if (!A || !B) { E.feuds.splice(E.feuds.indexOf(f), 1); E.over.unshift({ a: f.a, b: f.b, y: S.year, why: f.why, y0: f.y, how: `the house of ${A ? f.b : f.a} died out` }); E.over.length = Math.min(8, E.over.length); } else if (f.heat < 0.15) L.settle(f, rules.ways && tea > 0.1 ? 'they sat down over one pot of tea' : 'nobody could say any longer what it was for'); }
  };
  // what the experiment and the pages read
  L.stats = () => { const V = S.villagers.filter(v => v.cul), A = V.filter(adult), p = pool(V.map(v => v.cul)); return { ways: Object.keys(p).length, per: A.length ? A.reduce((a, v) => a + Object.keys(v.cul.k).length, 0) / A.length : 0, skill: A.length ? A.reduce((a, v) => a + Object.values(v.cul.k).reduce((x, y) => x + y, 0), 0) / A.length : 0, songs: new Set(V.flatMap(v => v.cul.s)).size, feuds: E.feuds.length, over: E.over.length, lost: Object.keys(E.lost).length }; };
  L.relOf = (v, id) => { const s = v.src?.[id]; if (!s) return null; return s; };

  // ---------------------------------------------------------------- kept with the village
  const packNet = (w) => { let m = 1e-6; for (const x of w) m = Math.max(m, Math.abs(x)); const u = new Uint8Array(NP + 2); u[0] = Math.min(255, Math.round(m * 16)); u[1] = 0; const s = u[0] / 16 / 127; for (let i = 0; i < NP; i++) u[i + 2] = clamp(Math.round(w[i] / s), -127, 127) + 128; return b64(u); };
  const unpackNet = (t) => { try { const u = un64(t); if (u.length !== NP + 2) return null; const s = u[0] / 16 / 127, w = new Float32Array(NP); for (let i = 0; i < NP; i++) w[i] = (u[i + 2] - 128) * s; return w; } catch { return null; } };
  L.save = () => ({ ...E, p: Object.fromEntries(S.villagers.filter(v => v.cul).map(v => { const w = weightsOf(v); return [v.id, [Object.fromEntries(Object.entries(v.cul.k).map(([k, q]) => [k, Math.round(q * 100)])), LOCI.map(l => v.cul.c[l] ?? 0).join(''), v.cul.s, v.src || {}, w ? packNet(w) : 0, v.nseen || 0]]; })) });
  L.load = (o) => { E = S.lin = fresh(); if (!o || o.v !== 1) return; for (const k of ['first', 'lost']) if (o[k] && typeof o[k] === 'object') E[k] = o[k]; for (const k of ['songs', 'feuds', 'over']) if (Array.isArray(o[k])) E[k] = o[k]; E.songs = E.songs.filter(s => s && Array.isArray(s.tune) && s.tune.length === 16); E.sid = Math.max(+o.sid || 1, ...E.songs.map(s => s.i + 1));
    for (const v of S.villagers) { const q = o.p?.[v.id]; if (!Array.isArray(q)) continue; v.cul = blank(); for (const k in q[0]) if (WAY[k]) v.cul.k[k] = clamp(q[0][k] / 100, 0.03, 1); LOCI.forEach((l, i) => { v.cul.c[l] = clamp(+String(q[1])[i] || 0, 0, 7); }); v.cul.s = (q[2] || []).filter(i => L.song(i)); v.src = q[3] && typeof q[3] === 'object' ? q[3] : {}; try { v.net?.free(); } catch { /* none */ } v.net = null; v.netW = q[4] ? unpackNet(q[4]) : null; v.nseen = +q[5] || 0; v.sum = null; } };
  // the networks' memory given back; what they know is kept
  L.park = () => { for (const v of S.villagers) if (v.net) { v.netW = flat(v.net); try { v.net.free(); } catch { /* gone */ } v.net = null; } };
  L.reset = () => { E = S.lin = fresh(); };
  return L;
}
