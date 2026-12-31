// Where to build, and making room for it (docs/adr/0034).
//   the best spots   RuVector proposes sites like the ones that suit this kind of building; each is then measured (how level, how far to the road and the water, who lives near), scored by what that building needs,
//                    and put into words. If the player asks, Claude reads the same facts and says which it would take, as the headman
//   clearing         a circle of wood is given to a crew: they walk there and fell it tree by tree, the wood goes to the village, and the ground is open from then on. What was cleared can be let grow back
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
const HALL = { house: 'house', store: 'storehouse', tower: 'watchtower', field: 'rice field', workshop: 'workshop', market: 'market', school: 'school', mill: 'mill', shop: 'store', hall: 'council hall', jail: 'lock-up', grave: 'burial ground', post: 'guard post', bridge: 'bridge', music: 'music house', tea: 'tea house', bakery: 'bakery', ramen: 'noodle shop', sake: 'sake shop', eatery: 'eating house', smithy: 'smithy', lantern: 'lantern house', bath: 'hot spring', inn: 'inn' };
// what each wants, from -1 (as far off as may be) to 1: level ground, the road, water, neighbours, height, trees, quiet
const WANT = {
  house: [0.8, 0.5, 0.4, 0.7, 0.1, 0.3, 0.2], store: [0.9, 0.7, -0.2, 0.6, 0.2, 0, 0], tower: [0.2, 0, -0.1, 0.1, 1, -0.4, 0], field: [1, 0.2, 0.7, 0.2, -0.4, -0.5, 0], workshop: [0.8, 0.6, 0.1, 0.6, 0, 0, -0.1], market: [0.9, 1, 0, 0.8, 0, -0.3, -0.3], school: [0.7, 0.4, 0, 0.6, 0.2, 0.3, 0.5],
  mill: [0.6, 0.3, 1, 0.3, -0.5, 0, 0], hall: [0.8, 0.6, 0, 0.8, 0.5, 0.1, 0], jail: [0.7, 0.4, 0, 0.2, 0, 0, 0.3], grave: [0.5, 0, -0.1, -0.5, 0.7, 0.5, 1], post: [0.6, 1, 0, 0.2, 0.3, -0.2, 0], bath: [0.6, 0.4, 0.5, 0.3, 0.3, 0.4, 0.5], bridge: [0.4, 0.7, 1, 0.2, 0, 0, 0] };
const SHOP = [0.8, 1, 0, 0.8, 0, 0.1, -0.2];

export function createGround(G) {
  const { S, N, fitSite, suggest, heightAt, riverDist, riverX, road, findPath, toast, chronicle, persist, knows, treeGone, flora, KIT } = G, T = { jobs: [], cleared: new Set(), axe: false, rev: 0 }, wilds = () => G.wilds();
  const homes = () => S.buildings.filter(b => b.kind !== 'bridge'), centre = () => { const L = homes(); return L.length ? [L.reduce((a, b) => a + b.x, 0) / L.length, L.reduce((a, b) => a + b.z, 0) / L.length] : [road.x, road.z]; };
  const standing = () => (wilds()?.trees || []).filter(t => !t.it.gone && !t.fall), within = (x, z, r) => standing().filter(t => Math.hypot(t.x - x, t.z - z) < r && t.x > 1 && t.z > 1 && t.x < N - 1 && t.z < N - 1);
  // is what fills this square a tree (which an axe can shift), and not a boulder?
  let wood = null, woodRev = -1; T.isWood = (i, j) => { const w = wilds()?.trees; if (!w) return false; if (!wood || woodRev !== T.rev) { woodRev = T.rev; wood = new Set(); for (const t of w) if (!t.it.gone) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) wood.add((Math.floor(t.x) + a) * 1000 + Math.floor(t.z) + b); } return wood.has(i * 1000 + j); };

  // ---------------------------------------------------------------- the facts about a place, and what they are worth to a building
  function facts(f, kind) {
    const { x, z } = f, h = heightAt(x, z); let lo = 1e9, hi = -1e9; for (let a = 0; a < 8; a++) { const y = heightAt(x + Math.cos(a * TAU / 8) * 3, z + Math.sin(a * TAU / 8) * 3); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const e = f.ent || { x, z }, way = findPath(road.x, road.z, e.x, e.z), L = S.buildings.filter(b => b.kind === 'house'), near = L.filter(b => Math.hypot(b.x - x, b.z - z) < 17).length, any = homes().reduce((d, b) => Math.min(d, Math.hypot(b.x - x, b.z - z)), 99), same = S.buildings.filter(b => b.kind === kind && Math.hypot(b.x - x, b.z - z) < 22).length;
    let round = 0; for (let a = 0; a < 12; a++) round = Math.max(round, heightAt(x + Math.cos(a * TAU / 12) * 14, z + Math.sin(a * TAU / 12) * 14)); let trees = 0; for (const t of standing()) if (Math.hypot(t.x - x, t.z - z) < 9) trees++;
    return { slope: hi - lo, way: way ? Math.round(way.len) : null, water: Math.round(Math.max(0, riverDist(x, z) - 4)), near, any: Math.round(any), high: h - round * 0.55, view: h > round - 0.3, trees, same, h };
  }
  const worth = (q, kind) => { const w = WANT[kind] || SHOP, s = (v, a, b) => clamp((v - a) / (b - a), 0, 1); return [1 - s(q.slope, 0.25, 1.8), q.way == null ? -0.6 : 1 - s(q.way, 14, 90), 1 - s(q.water, 2, 34), s(q.near, 0, 5), s(q.h, 0.6, 5) * 0.6 + (q.view ? 0.4 : 0), s(q.trees, 0, 6), s(q.any, 7, 30)].reduce((a, v, i) => a + v * w[i], 0) / w.reduce((a, v) => a + Math.max(0, v), 0.4) - (kind === 'house' ? 0 : 0.10 * q.same); };
  const paces = (n) => `${n} pace${n === 1 ? '' : 's'}`, words = (q, kind) => { const w = WANT[kind] || SHOP, L = [];
    L.push([w[0] * (q.slope < 0.5 ? 1 : 0.2), q.slope < 0.45 ? 'level ground' : q.slope < 1 ? 'a gentle slope' : 'a slope, so it stands on tall footings']); if (q.way != null) L.push([w[1] * (q.way < 45 ? 1 : 0.3), `${paces(q.way)} by path from the road`]); if (q.water < 30) L.push([w[2] * 1.1, q.water < 3 ? 'right by the water' : `${paces(q.water)} from the water`]);
    L.push([w[3] * (q.near ? 1 : 0.1), q.near ? `${q.near} ${q.near === 1 ? 'home' : 'homes'} close by` : 'no homes near']); if (q.view) L.push([w[4], 'high, with a long view']); if (q.trees > 1) L.push([w[5] * 0.8, 'shaded by trees']); if (q.any > 18) L.push([w[6], 'quiet']); return L.sort((a, b) => b[0] - a[0]).slice(0, 3).map(a => a[1]); };
  const named = (x, z) => { const [cx, cz] = centre(), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), far = (x < riverX(z)) !== (cx < riverX(cz)), a = Math.atan2(dx, -dz), D = ['North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west'][Math.round(((a + TAU) % TAU) / (TAU / 8)) % 8]; return far ? 'Across the river' : d < 9 ? 'In the middle of the village' : `${D} side${d > 32 ? ', a little way out' : ''}`; };
  /* the best open places for one of these: [{ fit, pct, name, why }], the best first */
  T.spots = (kind, want = 4) => {
    const L = suggest(kind, 16).map(s => { const q = facts(s.fit, kind); return { fit: s.fit, q, v: worth(q, kind) * 0.75 + s.match / 100 * 0.25 }; }).filter(s => s.q.way != null || kind === 'bridge').sort((a, b) => b.v - a.v), out = [];
    for (const s of L) { if (out.length >= want) break; if (out.some(o => Math.hypot(o.fit.x - s.fit.x, o.fit.z - s.fit.z) < 10)) continue; let name = named(s.fit.x, s.fit.z); if (out.some(o => o.name === name)) name += out.filter(o => o.name.startsWith(name)).length > 1 ? ', further on' : ', another'; out.push({ fit: s.fit, pct: Math.round(clamp(0.34 + s.v * 0.95, 0.05, 0.99) * 100), name, why: words(s.q, kind), q: s.q }); { const w = out[out.length - 1].why; w[0] = w[0][0].toUpperCase() + w[0].slice(1); } } return out;
  };
  /* where there would be a place, if some trees came down: { fit, trees, name } or null */
  T.wooded = (kind, most = 26) => {
    const [cx, cz] = centre(); let best = null, bs = 1e9; T.axe = true; try { for (let r = 8; r < 66; r += 3.5) for (let k = 0; k < r * 0.9; k++) { const a = k / (r * 0.9) * TAU + r, x = Math.round((cx + Math.cos(a) * r) * 2) / 2, z = Math.round((cz + Math.sin(a) * r) * 2) / 2; if (x < 6 || z < 6 || x > N - 6 || z > N - 6) continue; if (r / 6 > bs) return best; const n = within(x, z, 5.5).length; if (!n || n > most || n + r / 6 >= bs) continue;
      for (const y of [0, 2, 4, 6]) { const f = fitSite(kind, x, z, y); if (f.ok) { best = { fit: f, trees: within(f.x, f.z, 6.5), name: named(f.x, f.z), x: f.x, z: f.z, r: 6.5 }; bs = n + r / 6; break; } } } } finally { T.axe = false; } return best;
  };

  // ---------------------------------------------------------------- clearing
  const span = (n) => (n < 5 ? 'less than an hour' : n < 13 ? 'a few hours' : n < 30 ? 'most of a day' : 'a day or more');
  T.look = (x, z, r) => { const L = within(x, z, r); return { x, z, r, n: L.length, wood: L.reduce((a, t) => a + yieldOf(t), 0), time: span(L.length / (knows('saw') ? 2 : 1)), grown: (wilds()?.trees || []).filter(q => T.cleared.has(q.i) && Math.hypot(q.x - x, q.z - z) < r).length, name: named(x, z) }; };
  const yieldOf = (t) => Math.max(1, Math.round((t.full || 6) / 2.4 * (knows('saw') ? 1.5 : 1)));
  T.clear = (x, z, r, then) => { const L = within(x, z, r); if (!L.length && !then) { toast('There are no trees here to fell.'); return false; } T.jobs.push({ x, z, r, then: then || null, t: 0, crew: [], wood: 0, n: L.length, wait: 0 }); toast(L.length ? `The axes go out: ${L.length} ${L.length === 1 ? 'tree' : 'trees'}, ${named(x, z).toLowerCase()}.` : 'The ground is open.'); persist(); return true; };
  T.grow = (x, z, r) => { let n = 0; for (const i of [...T.cleared]) { const it = flora.fixed[i]; if (!it || Math.hypot(it.x - x, it.z - z) >= r || G.built(it.x, it.z)) continue; T.cleared.delete(i); it.gone = false; const t = wilds()?.trees.find(q => q.i === i); if (t) { t.hp = t.full; t.taken = false; treeGone(it.x, it.z, false); n++; } } if (n) { T.rev++; flora.stamp++; toast(`${n} ${n === 1 ? 'sapling' : 'saplings'} set in. The wood will close over again.`); G.changed(); persist(); } return n; };
  const gone = (i) => { const it = flora.fixed[i]; if (!it) return; it.gone = true; it.lean = 0; T.cleared.add(i); };
  const hand = (v) => v.role !== 'child' && v.role !== 'elder' && !v.flee && !v.fall && !v.inn && !(v.hold > 0);
  T.step = (dt, speed = 1) => {
    const job = T.jobs[0]; if (!job || !wilds()) return; if (S.mode !== 'adv') wilds().step(Math.min(dt, 0.05)); const L = within(job.x, job.z, job.r).sort((a, b) => Math.hypot(b.x - job.x, b.z - job.z) - Math.hypot(a.x - job.x, a.z - job.z));
    const quick = speed >= 16; if (quick) for (const t of L.splice(0)) { felled(job, t); }
    if (!L.length && !wilds().trees.some(t => t.job === job && t.fall)) return finish(job);
    job.crew = job.crew.filter(v => S.villagers.includes(v) && hand(v)); if (job.crew.length < 3 && (job.wait -= dt) <= 0) { job.wait = 4; const v = S.villagers.filter(o => hand(o) && !job.crew.includes(o)).sort((a, b) => Math.hypot(a.x - job.x, a.z - job.z) - Math.hypot(b.x - job.x, b.z - job.z))[0]; if (v) { job.crew.push(v); v.goal = null; v.path = null; } }
    let at = 0; job.crew.forEach((v, k) => { const t = L[k % Math.max(1, L.length)]; if (!t) return; const d = Math.hypot(v.x - t.x, v.z - t.z); if (d < 2.6 || (d < 7 && !v.path && v.wait > 0)) { at++; v.path = null; v.goal = null; v.wait = Math.max(v.wait || 0, 1.2); v.now = 3; v.yaw = Math.atan2(t.x - v.x, t.z - v.z); } else if (!v.path || v.axeTo !== t) { v.axeTo = t; v.wait = 0; v.path = null; const a = Math.atan2(v.x - t.x, v.z - t.z); v.goal = { x: t.x + Math.sin(a) * 1.4, z: t.z + Math.cos(a) * 1.4, own: true }; } });
    job.idle = at ? 0 : (job.idle || 0) + dt; job.t += dt * (at ? 0.55 + 0.4 * at : job.idle > 25 ? 0.5 : 0) * (knows('saw') ? 2 : 1); if (at && (job.chop = (job.chop || 0) - dt) <= 0) { job.chop = 0.8; G.sound?.(L[0]?.x, L[0]?.z, 'chop'); }      // (if nobody can get there the wood still comes down in the end, more slowly)
    if (job.t > 3.4 && L.length) { job.t = 0; const t = L[0]; t.job = job; t.crew = () => felled(job, t); wilds().fell(t, Math.atan2(t.z - job.z, t.x - job.x) + (Math.random() - 0.5)); }
  };
  function felled(job, t) { gone(t.i); t.fall = null; t.crew = null; T.rev++; treeGone(t.x, t.z, true); flora.stamp++; const n = yieldOf(t); job.wood += n; S.res.wood = Math.min(999, S.res.wood + n); G.renderRes(); }
  function finish(job) {
    T.jobs.shift(); flora.fixed.forEach((it, i) => { if (!it.gone && (it.small || it.soft) && Math.hypot(it.x - job.x, it.z - job.z) < job.r - 0.5) gone(i); }); T.rev++; flora.stamp++; G.changed(); for (const v of job.crew) { v.wait = 0.5; v.axeTo = null; } if (job.n) { chronicle(`${job.n} trees were felled ${named(job.x, job.z).toLowerCase()}, and the ground opened`); toast(`Cleared: ${job.wood} wood for the village, and open ground ${named(job.x, job.z).toLowerCase()}.`); }
    if (job.then) { let f = null; for (const y of [job.then.yaw, 0, 2, 4, 6, 1, 3, 5, 7]) { f = fitSite(job.then.kind, job.then.x, job.then.z, y); if (f.ok) break; } if (f?.ok && G.start(job.then.kind, f)) toast(`The ${HALL[job.then.kind]} goes up on it.`); } persist();
  }
  // the council, having no room for something, sends the axes out by itself (js/main.js, council)
  T.makeRoom = (kind) => { if (T.jobs.length || S.villagers.length < 4) return false; const w = T.wooded(kind, 16); if (!w) return false; T.clear(w.x, w.z, w.r, { kind, x: w.fit.x, z: w.fit.z, yaw: w.fit.yawStep }); return true; };

  // ---------------------------------------------------------------- the headman's opinion, if Claude may be asked
  T.ask = async (kind, L, w) => {
    if (!G.can()) return null; const shape = '{"pick":1,"say":""}'; const out = await G.write([`You are the headman of a small riverside village in an old Japan that never was. The player wants to build a ${HALL[kind]} and asks you where. Answer in one or two short sentences, at most 40 words, plain and warm, with a reason a villager would give. Mention what the runner-up lacks if it helps.`, 'Reply with JSON only, no fence: ' + shape + '. pick is the number of the place you choose.', 'The places, and the only true facts about them:', ...L.map((s, i) => `${i + 1}. ${s.name}: ${s.why.join(', ')}. ${s.q.near} homes within 17 paces, ${s.q.water} paces from the water, ${s.q.way} paces by path from the road, ${s.q.trees} trees about.`), w ? `There is also a wooded place (${w.name.toLowerCase()}) that would need ${w.trees.length} trees felled.` : '', `The village: ${S.villagers.length} people, ${S.buildings.length} buildings.`].join('\n'), 20000);
    if (!out) return null; try { const j = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)), k = clamp((j.pick | 0) - 1, 0, L.length - 1), say = String(j.say || '').replace(/[<>]/g, '').slice(0, 320); return say ? { k, say } : null; } catch { return null; }
  };
  T.save = () => (T.cleared.size || T.jobs.length ? { v: 1, c: [...T.cleared], j: T.jobs.slice(0, 4).map(j => [Math.round(j.x), Math.round(j.z), j.r, j.then]) } : undefined);
  T.load = (d) => { for (const i of [...T.cleared]) { const it = flora.fixed[i]; if (it) it.gone = false; } T.cleared.clear(); T.jobs = []; if (!d || d.v !== 1) return; for (const i of (Array.isArray(d.c) ? d.c : []).slice(0, 4000)) { const it = flora.fixed[i | 0]; if (!it || it.gone) continue; gone(i | 0); treeGone(it.x, it.z, true); } for (const j of (Array.isArray(d.j) ? d.j : []).slice(0, 4)) if (Number.isFinite(+j[0]) && Number.isFinite(+j[1])) T.jobs.push({ x: +j[0], z: +j[1], r: clamp(+j[2] || 6, 3, 14), then: j[3] && KIT[j[3].kind] ? j[3] : null, t: 0, crew: [], wood: 0, n: 0, wait: 0 }); T.rev++; flora.stamp++; };
  T.HALL = HALL; return T;
}
