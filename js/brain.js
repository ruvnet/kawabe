// RuVector WASM (HNSW site advisor, kin and harness indexes, the memory of what was said) + rvlite (village graph, placement vectors, save).
// If WASM cannot load, a plain-JS fallback keeps the game playable and says so.

import { LAND } from './geo.js';

export const DIM = 8;
// each valley beyond the far road keeps a save of its own (js/lands.js); the home valley's key is the plain one
const SAVE_KEY = 'kawabe-save-v7' + (LAND ? '@' + LAND.id : '');      // each valley keeps its own save; Kawabe's is the plain key

function plain(o) {
  if (o instanceof Map) { const r = {}; for (const [k, v] of o) r[k] = plain(v); return r; }
  if (Array.isArray(o)) return o.map(plain);
  if (o && typeof o === 'object' && !ArrayBuffer.isView(o)) { const r = {}; for (const k in o) r[k] = plain(o[k]); return r; }
  return o;
}
function unwrap(v) {                                   // {Value:{Integer:1}} -> 1
  if (v === 'Null') return null;
  if (v && typeof v === 'object') {
    if ('Value' in v) return unwrap(v.Value);
    for (const k of ['String', 'Integer', 'Float', 'Boolean']) if (k in v) return v[k];
    if ('Node' in v) { const p = {}; for (const k in v.Node.properties) p[k] = unwrap(v.Node.properties[k]); return p; }
    if ('Null' in v) return null;
  }
  return v;
}
const lit = v => typeof v === 'string' ? `'${v.replace(/[^\w .:-]/g, '')}'` : Number.isInteger(v) ? String(v) : Math.max(0, v).toFixed(4);
const propStr = o => Object.entries(o).map(([k, v]) => `${k}: ${lit(v)}`).join(', ');

import { importAgain, fetchAgain } from './again.js';
async function loadWasm() {                                             // the two are fetched and started side by side
  const out = { rv: null, rl: null, errors: [] };
  const rv = (async () => { try { const m = await importAgain('../vendor/ruvector_wasm.js'); out.rvMem = (await m.default({ module_or_path: fetchAgain(new URL('../vendor/ruvector_wasm_bg.wasm', import.meta.url)) })).memory; out.rv = m; } catch (e) { out.errors.push('RuVector: ' + (e?.message || e)); } })();
  const rl = (async () => { try { const m = await importAgain('../vendor/rvlite.js'); out.rlMem = (await m.default({ module_or_path: fetchAgain(new URL('../vendor/rvlite_bg.wasm', import.meta.url)) })).memory; out.rl = m; } catch (e) { out.errors.push('rvlite: ' + (e?.message || e)); } })();
  await Promise.all([rv, rl]);
  return out;
}

export async function initBrain() {
  const { rv, rl, errors, rvMem, rlMem } = await loadWasm();
  for (const e of errors) console.warn('[brain]', e);

  // ---------- site index (RuVector) ----------
  let db = null, jsSites = [], siteCount = 0;
  const B = {
    errors, lastQuery: null, lastIndexMs: 0,
    rv: rv ? { version: rv.version(), simd: rv.detectSIMD(), hnsw: rv.hnswAvailable() } : null,
    lite: null,
    get indexType() { return db ? db.indexType : 'js brute force'; },
    get siteCount() { return siteCount; },
  };
  B.wasmMB = () => ({ ruvector: rvMem ? Math.round(rvMem.buffer.byteLength / 1048576) : 0, rvlite: rlMem ? Math.round(rlMem.buffer.byteLength / 1048576) : 0 });
  // the same, a little at a time: put(vec, id) as they come, then done(). Until then the one before answers
  B.siteIndex = () => { const t = performance.now(), L = []; let next = null; if (rv) next = new rv.VectorDB(DIM, 'euclidean', true); return { put(vec, id) { if (next) next.insert(vec, id); else L.push({ id, vec }); siteNew++; }, drop() { try { next?.free(); } catch { /* already freed */ } next = null; siteNew = 0; }, done() { if (next) { try { db?.free(); } catch { /* already freed */ } db = next; } else jsSites = L; siteCount = siteNew; siteNew = 0; B.lastIndexMs = performance.now() - t; } }; }; let siteNew = 0;
  B.indexSites = (sites) => {                           // sites: [{id, vec:Float32Array}]
    const t = performance.now();
    if (rv) {
      try { db?.free(); } catch { /* already freed */ }
      db = new rv.VectorDB(DIM, 'euclidean', true);
      for (const s of sites) db.insert(s.vec, s.id);
    } else jsSites = sites;
    siteCount = sites.length; B.lastIndexMs = performance.now() - t;
  };
  B.nearestSites = (q, k) => {
    const t = performance.now(); let res;
    if (db) res = db.search(q, k).map(r => { const o = { id: r.id, score: r.score }; r.free?.(); return o; });
    else res = jsSites.map(s => ({ id: s.id, score: Math.hypot(...s.vec.map((v, i) => v - q[i])) })).sort((a, b) => a.score - b.score).slice(0, k);
    B.lastQuery = { ms: performance.now() - t, k, n: siteCount, top: res.slice(0, 3) };
    return res;
  };

  // ---------- genome index (RuVector): who is genetically closest among the unpaired adults?
  let gdb = null, jsGenes = [];
  B.indexGenes = (list) => {
    if (rv) { try { gdb?.free(); } catch { /* freed */ } gdb = new rv.VectorDB(DIM, 'euclidean', true); for (const q of list) gdb.insert(q.vec, q.id); }
    else jsGenes = list;
    B.geneCount = list.length;
  };
  B.nearestGenes = (q, k) => {
    if (gdb) return gdb.search(q, k).map(r => { const o = { id: r.id, d: r.score }; r.free?.(); return o; });
    return jsGenes.map(s => ({ id: s.id, d: Math.hypot(...Array.from(s.vec, (v, i) => v - q[i])) })).sort((a, b) => a.d - b.d).slice(0, k);
  };

  // ---------- village store (rvlite) ----------
  const mkLite = () => new rl.RvLite(new rl.RvLiteConfig(DIM).with_distance_metric('euclidean'));
  let lite = rl ? mkLite() : null;
  const js = { buildings: new Map(), state: null, vecs: new Map(), triples: [], people: new Map(), events: [] };   // fallback store
  if (lite) B.lite = { version: lite.get_version(), features: plain(lite.get_features()) };

  // rvlite applies a metadata filter after it has taken the top k, so a filtered search can come back
  // empty once the store is large. Fetch wide and filter here instead.
  const wide = (db, q, k, keep) => { const n = db.len(); if (!n) return []; return plain(db.search(q, Math.min(n, 900))).filter(keep).slice(0, k); };
  let mem = rl ? mkLite() : null;                         // a second rvlite store: every person's episodic memories
  B.cypher = (q) => {                                   // -> {columns, rows:[{col:value}]}
    if (!lite) throw new Error('rvlite is not loaded');
    const r = plain(lite.cypher(q));
    return { columns: r.columns || [], rows: (r.rows || []).map(row => { const o = {}; for (const k in row) o[k] = unwrap(row[k]); return o; }) };
  };
  B.addBuilding = (b, vec) => {
    const p = { id: b.id, kind: b.kind, tier: b.tier, x: b.x, z: b.z, yaw: b.yaw, done: b.done ? 1 : 0, built: b.built || 800 };
    if (lite) { lite.cypher(`CREATE (b:Building {${propStr(p)}})`); lite.insert_with_id(b.id, vec, { kind: b.kind }); }
    else { js.buildings.set(b.id, p); js.vecs.set(b.id, { vec, kind: b.kind }); }
  };
  B.setBuilding = (id, props) => {
    if (lite) for (const [k, v] of Object.entries(props)) lite.cypher(`MATCH (b:Building) WHERE b.id = ${lit(id)} SET b.${k} = ${lit(v)}`);
    else Object.assign(js.buildings.get(id) || {}, props);
  };
  B.removeBuilding = (id) => {
    if (lite) { lite.cypher(`MATCH (b:Building) WHERE b.id = ${lit(id)} DETACH DELETE b`); lite.delete(id); }
    else { js.buildings.delete(id); js.vecs.delete(id); }
  };
  B.listBuildings = () => lite
    ? B.cypher('MATCH (b:Building) RETURN b.id, b.kind, b.tier, b.x, b.z, b.yaw, b.done, b.built').rows.map(r => ({ id: r['b.id'], kind: r['b.kind'], tier: r['b.tier'], x: r['b.x'], z: r['b.z'], yaw: r['b.yaw'], done: r['b.done'], built: r['b.built'] || 800 }))
    : [...js.buildings.values()];
  // ---- people, lineage, chronicle (evolution mode)
  B.addPerson = (q) => {
    const o = { id: q.id, name: q.name, born: q.born, home: q.home, role: q.role, alive: 1, gen: q.gen || 0, clan: q.clan || q.name };
    B.setGene(q.id, q.genome);
    if (lite) lite.cypher(`CREATE (p:Person {${propStr(o)}})`); else js.people.set(q.id, o);
  };
  B.setPerson = (id, props) => {
    if (lite) lite.cypher(`MATCH (p:Person) WHERE p.id = ${lit(id)} SET ${Object.entries(props).map(([k, v]) => `p.${k} = ${lit(v)}`).join(', ')}`);
    else Object.assign(js.people.get(id) || {}, props);
  };
  // genomes live in rvlite's vector store, ancestors included
  B.setGene = (id, vec) => { if (!vec) return; if (lite) { lite.delete('g' + id); lite.insert_with_id('g' + id, vec, { kind: 'gene' }); } else js.vecs.set('g' + id, { vec, kind: 'gene' }); };
  B.getGene = (id) => { try { if (lite) { const r = plain(lite.get('g' + id)); return r?.vector ? new Float32Array(r.vector) : null; } return js.vecs.get('g' + id)?.vec || null; } catch { return null; } };
  B.pruneDead = (beforeYear) => {                        // forget the long dead so the save stays small
    if (!lite) { for (const [id, q] of js.people) if (q.died && q.died < beforeYear) { js.people.delete(id); js.vecs.delete('g' + id); } return; }
    const ids = B.cypher(`MATCH (p:Person) WHERE p.died < ${beforeYear | 0} RETURN p.id`).rows.map(r => r['p.id']);
    for (const id of ids) lite.delete('g' + id);
    if (ids.length) lite.cypher(`MATCH (p:Person) WHERE p.died < ${beforeYear | 0} DETACH DELETE p`);
  };
  // ---- agents: harness policies (main store) and episodic memories (memory store)
  B.setVec = (id, vec, meta) => { if (lite) { lite.delete(id); lite.insert_with_id(id, vec, meta); } else js.vecs.set(id, { vec, ...meta }); };
  B.getVec = (id) => { try { if (lite) { const r = plain(lite.get(id)); return r?.vector ? new Float32Array(r.vector) : null; } return js.vecs.get(id)?.vec || null; } catch { return null; } };
  B.delVec = (id) => { if (lite) lite.delete(id); else js.vecs.delete(id); };
  B.remembers = (who, slot, vec, act, reward) => {
    const id = `m${who}_${slot}`;
    if (mem) { mem.delete(id); mem.insert_with_id(id, vec, { who, act, reward }); } else js.vecs.set(id, { vec, kind: 'mem', who, act, reward });
  };
  B.recalls = (who, vec, k) => {                         // what did this person do in situations like this one, and how did it go?
    // each memory vector carries its owner's address in its last two dimensions, so a small nearest search lands on that person's own memories
    if (mem) { if (!mem.len()) return []; return plain(mem.search(vec, k + 4)).filter(r => r.metadata?.who === who).slice(0, k).map(r => ({ d: r.score, act: r.metadata.act, reward: r.metadata.reward })); }
    return [...js.vecs.values()].filter(v => v.kind === 'mem' && v.who === who).map(v => ({ d: Math.hypot(...Array.from(v.vec, (x, i) => x - vec[i])), act: v.act, reward: v.reward })).sort((a, b) => a.d - b.d).slice(0, k);
  };
  B.forgets = (who, slots) => { for (let i = 0; i < slots; i++) { const id = `m${who}_${i}`; if (mem) mem.delete(id); else js.vecs.delete(id); } };
  B.memCount = () => (mem ? mem.len() : [...js.vecs.values()].filter(v => v.kind === 'mem').length);
  // ---- a second and third RuVector index: policies (who thinks like me?) alongside genomes
  const idx = {};
  B.index = (name, list) => {
    if (rv) { try { idx[name]?.free(); } catch { /* freed */ } const d = new rv.VectorDB(DIM, 'euclidean', true); for (const q of list) d.insert(q.vec, q.id); idx[name] = d; }
    else idx[name] = list;
  };
  B.nearest = (name, q, k) => {
    const d = idx[name]; if (!d) return [];
    if (rv) return d.search(q, k).map(r => { const o = { id: r.id, d: r.score }; r.free?.(); return o; });
    return d.map(s2 => ({ id: s2.id, d: Math.hypot(...Array.from(s2.vec, (v, i) => v - q[i])) })).sort((a, b) => a.d - b.d).slice(0, k);
  };
  // ---------- what was said (RuVector): each exchange with the wayfarer, found again by likeness of wording
  const SAY_DIM = 192, SAY_MAX = 72; let sdb = null, said = [], sayId = 1;
  const STOP = new Set('the a an and or of to in is it i you me my your we they he she that this what where how do did does are was be have has had with for on at as not no yes can could would will there here from them him her his its our if so but about any some am been were who when why then than too very just out up tell seen see say said might find anywhere'.split(' '));
  const stems = (text) => String(text).toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w)).map(w => { const st = w.replace(/(ing|ed|es|s)$/, ''); return st.length > 2 ? st : w; });
  // Words, and their letter-threes more faintly, hashed with a sign into 192 bins and scaled to length one. It measures likeness
  // of wording, not of meaning: enough for "has anybody spoken of pearls before?", and small enough to make on the spot.
  const embedInto = (v, text, weight) => {
    const add = (t, w) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h >>>= 0; v[h % SAY_DIM] += (h >>> 16) & 1 ? w : -w; };
    for (const st of stems(text)) { add(st, weight); const pad = `^${st}$`; for (let i = 0; i + 3 <= pad.length; i++) add(pad.slice(i, i + 3), weight * 0.25); }
    return v;
  };
  const unitLen = (v) => { const l = Math.hypot(...v); if (l > 0) for (let i = 0; i < v.length; i++) v[i] /= l; return v; };
  B.embed = (text) => unitLen(embedInto(new Float32Array(SAY_DIM), text, 1));
  const sayVec = (e) => unitLen(embedInto(embedInto(new Float32Array(SAY_DIM), e.q, 1.5), e.a, 1));       // the question counts for more than the answer
  const sayIndex = () => {
    if (!rv) return; try { sdb?.free(); } catch { /* freed */ }
    sdb = new rv.VectorDB(SAY_DIM, 'euclidean', true); for (const e of said) sdb.insert(sayVec(e), 's' + e.id);
  };
  // keep an exchange: who answered (id and name), what the wayfarer said, what was answered, and in which year
  B.hear = (who, name, q, a, year) => {
    const e = { id: sayId++, who, name, q: String(q).slice(0, 140), a: String(a).slice(0, 220), year: year | 0 }; said.push(e);
    if (said.length > SAY_MAX) { said = said.slice(-SAY_MAX + 12); sayIndex(); } else if (rv) { if (!sdb) sayIndex(); else sdb.insert(sayVec(e), 's' + e.id); }
    return e.id;
  };
  // The k kept exchanges whose wording lies nearest to this text (RuVector finds them), kept only if they truly share a word
  // with it: a nearest neighbour always exists, a related one does not. keep(e) may narrow them further.
  B.recallSaid = (text, k, keep = () => true) => {
    if (!said.length) return []; const t = performance.now(), q = B.embed(text), words = new Set(stems(text)), byId = new Map(said.map(e => ['s' + e.id, e])); let res;
    if (sdb) res = sdb.search(q, Math.min(said.length, k + 12)).map(r => { const o = { e: byId.get(r.id), d: r.score }; r.free?.(); return o; });
    else res = said.map(e => { const w = sayVec(e); let d = 0; for (let i = 0; i < SAY_DIM; i++) d += (w[i] - q[i]) ** 2; return { e, d: Math.sqrt(d) }; }).sort((a, b) => a.d - b.d);
    res = res.filter(r => r.e && keep(r.e) && stems(r.e.q + ' ' + r.e.a).some(w => words.has(w))).slice(0, k);
    B.lastSaid = { ms: performance.now() - t, text: String(text).slice(0, 60), n: said.length, top: res[0] ? { name: res[0].e.name, q: res[0].e.q, a: res[0].e.a, d: res[0].d } : null };
    return res.map(r => ({ ...r.e, d: r.d }));
  };
  B.saidBy = (who, k) => said.filter(e => e.who === who).slice(-k);
  // ---------- a plain space of vectors (RuVector), for whoever brings their own (js/mapmind.js: the places on the map). near() gives [{ id, d }], the nearest first
  B.stems = stems;
  B.space = (dim) => {
    const M = { n: 0, ms: 0, engine: rv ? 'RuVector' : 'plain search' }, all = new Map(); let db = null, old = 0; const fresh = () => { try { db?.free(); } catch { /* freed */ } db = rv ? new rv.VectorDB(dim, 'euclidean', true) : null; old = 0; if (db) for (const [id, v] of all) db.insert(v, id); };
    M.put = (id, v) => { const had = all.has(id); all.set(id, v); M.n = all.size; if (!rv) return; if (had) { old++; db = null; } else if (db) db.insert(v, id); };
    M.drop = (id) => { if (all.delete(id)) { M.n = all.size; db = null; } }; M.get = (id) => all.get(id);
    M.near = (q, k) => { const t = performance.now(); if (!all.size) return []; if (rv && !db) { try { fresh(); } catch { db = null; } } let res; if (db) res = db.search(q, Math.min(k, all.size)).map((r) => { const o = { id: r.id, d: r.score }; r.free?.(); return o; }); else res = [...all].map(([id, v]) => { let d = 0; for (let i = 0; i < dim; i++) d += (v[i] - q[i]) ** 2; return { id, d: Math.sqrt(d) }; }).sort((a, b) => a.d - b.d).slice(0, k); M.ms = performance.now() - t; return res; };
    return M;
  };
  // ---------- notes (RuVector): short sentences that somebody keeps (js/folk.js: what each of the six remembers of the wayfarer), found again by likeness of wording.
  // The keeper of the notes saves the list itself; set(list) puts a saved list back and builds the index anew.
  B.notes = () => {
    const N = { list: [], n: 0, last: null }; let db = null;
    const build = () => { if (!rv) return; try { db?.free(); } catch { /* freed */ } db = new rv.VectorDB(SAY_DIM, 'euclidean', true); for (const e of N.list) db.insert(B.embed(e.text), 'n' + e.id); };
    N.add = (who, text, day) => { const e = { id: ++N.n, who, text: String(text).slice(0, 120), day: day | 0 }; N.list.push(e); if (rv) { try { if (!db) build(); else db.insert(B.embed(e.text), 'n' + e.id); } catch { db = null; } } return e; };
    N.set = (list) => { N.list = list.map((e, i) => ({ id: i + 1, who: e.who, text: String(e.text).slice(0, 120), day: e.day | 0 })); N.n = N.list.length; db = null; try { build(); } catch { db = null; } };
    N.keep = (keep) => { const n = N.list.length; N.list = N.list.filter(keep); if (N.list.length !== n) { db = null; try { build(); } catch { db = null; } } };
    // the k notes nearest in wording to this text that keep(e) lets through and that truly share a word with it
    N.near = (text, k, keep = () => true) => {
      if (!N.list.length) return []; const t = performance.now(), q = B.embed(text), words = new Set(stems(text)), byId = new Map(N.list.map(e => ['n' + e.id, e])); let res;
      if (rv && !db) { try { build(); } catch { db = null; } }
      if (db) res = db.search(q, Math.min(N.list.length, k + 24)).map(r => { const o = { e: byId.get(r.id), d: r.score }; r.free?.(); return o; });
      else res = N.list.map(e => { const w = B.embed(e.text); let d = 0; for (let i = 0; i < SAY_DIM; i++) d += (w[i] - q[i]) ** 2; return { e, d: Math.sqrt(d) }; }).sort((a, b) => a.d - b.d);
      res = res.filter(r => r.e && keep(r.e) && stems(r.e.text).some(w => words.has(w))).slice(0, k);
      N.last = { ms: performance.now() - t, text: String(text).slice(0, 60), n: N.list.length, top: res[0] ? { who: res[0].e.who, text: res[0].e.text, d: res[0].d } : null, engine: db ? 'RuVector' : 'plain search' };
      return res.map(r => ({ ...r.e, d: r.d }));
    };
    return N;
  };
  B.sayStats = () => ({ n: said.length, dim: SAY_DIM, speakers: new Set(said.map(e => e.who)).size, last: B.lastSaid || null, mark: sayId });
  B.listPeople = () => (lite ? B.cypher('MATCH (p:Person) RETURN p').rows.map(r => r.p) : [...js.people.values()]);
  B.addEvent = (year, text) => { if (lite) lite.cypher(`CREATE (e:Event {year: ${year | 0}, text: ${lit(text)}})`); else js.events.push({ year, text }); };
  B.syncTriples = (list) => {                            // [[subject, predicate, object]] rewritten whole: triples have no single delete
    if (lite) { lite.clear_triples(); for (const [a, r, o] of list) lite.add_triple(`<k:${a}>`, `<k:${r}>`, `<k:${o}>`); }
    else js.triples = list;
  };
  B.triples = (pred) => {
    if (!lite) return js.triples.filter(t => t[1] === pred).map(t => [t[0], t[2]]);
    const r = plain(lite.sparql(`SELECT ?s ?o WHERE { ?s <k:${pred}> ?o }`));
    return (r.bindings || []).map(x => [x.s.value.replace('k:', ''), x.o.value.replace('k:', '')]);
  };
  // experience memory: how well did a site turn out? Stored as vectors, recalled by similarity.
  B.remember = (id, vec, reward) => {
    if (lite) { try { lite.delete('x' + id); } catch { /* first time */ } lite.insert_with_id('x' + id, vec, { kind: 'exp', reward }); }
    else js.vecs.set('x' + id, { vec, kind: 'exp', reward });
  };
  B.recall = (vec, k) => {
    if (lite) return wide(lite, vec, k, r => r.metadata?.kind === 'exp').map(r => ({ d: r.score, reward: r.metadata.reward }));
    return [...js.vecs.values()].filter(v => v.kind === 'exp').map(v => ({ d: Math.hypot(...Array.from(v.vec, (x, i) => x - vec[i])), reward: v.reward })).sort((a, b) => a.d - b.d).slice(0, k);
  };
  B.expCount = () => { try { return lite ? wide(lite, new Float32Array(DIM), 900, r => r.metadata?.kind === 'exp').length : [...js.vecs.values()].filter(v => v.kind === 'exp').length; } catch { return 0; } };
  // what the player tends to pick: nearest stored placements of this kind, averaged
  B.taste = (kind, q) => {
    let rows;
    if (lite) rows = wide(lite, q, 6, r => r.metadata?.kind === kind).map(r => r.vector);
    else rows = [...js.vecs.values()].filter(v => v.kind === kind).map(v => Array.from(v.vec));
    if (!rows.length) return null;
    const m = new Float32Array(DIM);
    for (const r of rows) for (let i = 0; i < DIM; i++) m[i] += r[i] / rows.length;
    return { mean: m, n: rows.length };
  };
  B.setState = (s) => {
    if (lite) { lite.cypher('MATCH (s:State) DETACH DELETE s'); lite.cypher(`CREATE (s:State {${propStr(s)}})`); }
    else js.state = { ...s };
  };
  B.getState = () => lite ? (B.cypher('MATCH (s:State) RETURN s').rows[0]?.s || null) : js.state;
  B.stats = () => lite
    ? { ...plain(lite.cypher_stats()), vectors: lite.len(), triples: lite.triple_count() }
    : { node_count: js.buildings.size, edge_count: 0, vectors: js.vecs.size, triples: js.triples.length };

  B.extra = null;                                        // small JSON blob saved beside the store (yearly history)
  B.last = '';                                           // the latest save as text: what is carried through a reload when the browser's own store cannot be written (js/main.js)
  B.save = () => {
    try {
      const payload = lite ? { wasm: true, extra: B.extra, said, data: plain(lite.export_json()), mem: plain(mem.export_json()) }
        : { wasm: false, said, data: { b: [...js.buildings.values()], s: js.state, v: [...js.vecs].map(([id, v]) => [id, Array.from(v.vec), v.kind, v.reward]), t: js.triples, p: [...js.people.values()], e: js.events } };
      B.last = JSON.stringify(payload); localStorage.setItem(SAVE_KEY, B.last); return true;
    } catch { return false; }
  };
  // rvlite does not take up its node counter again when a save is imported. The first node made after a load would then be given the id
  // of the oldest node in the save and take its place, the next the next: a building or a villager gone from the save at every save.
  // So the graph is not imported. Each node is made afresh, oldest first, and the counter ends where it should.
  // (Vectors and triples are written under ids of the game's own choosing, and are imported as they are.)
  const regrow = (data) => {
    const fresh = mkLite(), g = data && data.graph, nodes = g && Array.isArray(g.nodes) ? g.nodes : null;
    if (!nodes || (Array.isArray(g.edges) && g.edges.length)) { fresh.import_json(data); return fresh; }      // nothing this game writes has edges: a save that does is taken as it is
    fresh.import_json({ ...data, graph: { ...g, nodes: [], edges: [], next_node_id: 0, next_edge_id: 0 } });
    const num = (n) => +String(n.id).replace(/\D/g, '') || 0;
    for (const n of [...nodes].sort((a, b) => num(a) - num(b))) {
      const o = {}; for (const [k, tv] of Object.entries(n.properties || {})) { const v = tv && typeof tv === 'object' ? tv.value : tv; if (/^\w+$/.test(k) && (typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v)))) o[k] = v; }
      fresh.cypher(`CREATE (n:${String((n.labels && n.labels[0]) || '').replace(/\W/g, '') || 'Thing'} {${propStr(o)}})`);
    }
    return fresh;
  };
  B.load = (text) => {                                    // from the browser's store, or from a save handed in as text
    try {
      const raw = typeof text === 'string' && text ? text : localStorage.getItem(SAVE_KEY); if (!raw) return false;
      const p = JSON.parse(raw);
      if (p.wasm !== !!lite) return false;
      B.extra = p.extra || null;
      said = Array.isArray(p.said) ? p.said.filter(e => e && typeof e.q === 'string' && typeof e.a === 'string').slice(-SAY_MAX) : []; sayId = said.reduce((m, e) => Math.max(m, e.id | 0), 0) + 1; sayIndex();
      if (lite) { const fresh = regrow(p.data); lite.free(); lite = fresh; if (p.mem) { const m2 = mkLite(); m2.import_json(p.mem); mem.free(); mem = m2; } }
      else { js.buildings = new Map(p.data.b.map(b => [b.id, b])); js.state = p.data.s; js.vecs = new Map(p.data.v.map(([id, v, kind, reward]) => [id, { vec: new Float32Array(v), kind, reward }])); js.triples = p.data.t; js.people = new Map((p.data.p || []).map(q => [q.id, q])); js.events = p.data.e || []; }
      return true;
    } catch (e) { console.warn('[brain] load failed', e); return false; }
  };
  B.reset = () => {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* storage unavailable */ }
    B.last = ''; said = []; sayId = 1; sayIndex();
    if (lite) { lite.free(); lite = mkLite(); mem.free(); mem = mkLite(); } else { js.buildings.clear(); js.vecs.clear(); js.triples = []; js.state = null; js.people.clear(); js.events = []; }
  };
  return B;
}
