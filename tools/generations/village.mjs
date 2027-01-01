// A village without a picture: the game's own people, economy, politics, inheritance and tales (js/year.js and what it uses), on ground that always has room. One call lives a whole history.
// What stands in for the page: houses and halls go up at once where the council wants them and can pay, and RuVector and rvlite are replaced by plain search that gives the same answers. ruv-FANN is the real thing.
const G = globalThis; G.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; G.performance ??= { now: () => 0 };
const { createAgents } = await import('../../js/agents.js'), { createSociety } = await import('../../js/society.js'), { createCivic } = await import('../../js/civic.js'), { createMinds } = await import('../../js/minds.js');
const { createLineage, RULES } = await import('../../js/lineage.js'), { createTales } = await import('../../js/tales.js'), { createYear, randGenome, childGenome } = await import('../../js/year.js'), { KIT } = await import('../../js/geo.js'), { apart, pool } = await import('../../js/ways.js');
export { apart, pool, RULES };
// what is switched off in each arm. Blood is always inherited; the question is what the rest is worth
const all = { parents: true, others: true, nets: true, ways: true };
export const ARMS = { full: all, orphan: { ...all, parents: false }, alone: { ...all, parents: false, others: false }, minds: { ...all, ways: false }, ways: { ...all, nets: false } };
export const LANDS = { home: {}, hard: { harsh: 2.6, lean: 0.75 } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function seeded(s) { s = Math.imul(s, 2654435761) >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const NAMES = 'Aki Hana Ren Yui Sora Mio Kai Emi Taro Nao Riku Saki Jun Mei Haru Kiko Daichi Aya Shin Nami Goro Rin Kenta Yuki Masa Chie Toma Suzu Isao Fumi Koji Mika Sen Tami Hiro Noe Kazu Ume Yasu Rei Akio Botan Chiyo Eiji Fuyu Gen Hide Ichi Jiro Kana Kyo Mako Mitsu Nobu Oto Raku Ryo Sada Shizu Sumi Tae Take Tatsu Toki Tomo Tsuru Uta Waka Yae Yori Yoshi Zen Asa Iku Kume Matsu Nui Sayo Tetsu Kiyo'.split(' ');
let minds = null;
function memory() {                                                   // what js/brain.js does, by looking at everything
  const V = new Map(), M = new Map(), I = {}; let genes = []; const d = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s); }, near = (L, q, k) => L.map(s => ({ id: s.id, d: d(s.vec, q) })).sort((a, b) => a.d - b.d).slice(0, k);
  return { setVec: (id, v) => V.set(id, v), getVec: (id) => V.get(id) || null, delVec: (id) => V.delete(id), index: (n, L) => { I[n] = L; }, nearest: (n, q, k) => near(I[n] || [], q, k), indexGenes: (L) => { genes = L; }, nearestGenes: (q, k) => near(genes, q, k), setPerson() {}, addPerson() {}, pruneDead() {}, addEvent() {},
    remembers: (who, slot, vec, act, reward) => { let m = M.get(who); if (!m) M.set(who, m = []); m[slot] = { vec, act, reward }; }, recalls: (who, vec, k) => (M.get(who) || []).filter(Boolean).map(m => ({ d: d(m.vec, vec), act: m.act, reward: m.reward })).sort((a, b) => a.d - b.d).slice(0, k), forgets: (who) => M.delete(who) };
}
export async function live({ seed = 1, years = 1250, gens = 0, rules = RULES, harsh = 1, lean = 1, each } = {}) {
  const real = Math.random, rnd = seeded(seed); Math.random = rnd; if (!minds) { minds = createMinds(); await minds.boot; } else minds.load(null); if (!minds.ready) throw new Error('ruv-FANN did not load');
  try {
    const S = { harsh, year: 800, yearT: 0, era: 0, speed: 64, villagers: [], buildings: [], parents: [], chronicle: [], hist: [], roads: [], res: { rice: 60, wood: 60, stone: 40, mon: 0 }, seq: 1, vseq: 1 }, brain = memory(), log = [];
    const ageOf = (v) => S.year - v.born, residents = (b) => S.villagers.filter(v => v.home === b.id), chronicle = (t) => { S.chronicle.unshift({ year: S.year, text: t }); if (S.chronicle.length > 80) S.chronicle.pop(); log.push(`${S.year} ${t}`); };
    let soc = null, agents = null; const houseCap = (b) => (b.tier > 1 ? 7 + (soc?.knows('masonry') ? 1 : 0) : 4), roleFor = (v) => { const a = ageOf(v); return a < 14 ? 'child' : a > 62 ? 'elder' : v.trade || (v.trade = soc.tradeFor(v)); };
    const build = (kind) => { const b = { id: 'b' + S.seq++, num: S.seq, kind, tier: 1, done: true, built: S.year, x: rnd() * 120, z: rnd() * 120 }; b.fit = { ent: { x: b.x, z: b.z }, yaw: 0 }; S.buildings.push(b); return b; };
    const addVillager = (home, atHome, q, init) => { let name = init?.name || NAMES[rnd() * NAMES.length | 0]; const v = { id: 'p' + S.vseq++, name, born: init?.born ?? S.year - 18 - (rnd() * 16 | 0), home: home.id, partner: null, genome: init?.genome || randGenome(), gen: init?.gen ?? 0 }; v.clan = init?.clan || v.name; agents.init(v, init?.pa, init?.pb); v.role = roleFor(v); S.villagers.push(v); return v; };
    const moveHome = (m, to) => { m.home = to.id; }, removeVillager = (v, why) => { const left = soc.died(v); S.villagers.splice(S.villagers.indexOf(v), 1); if (left && S.villagers.includes(left.heir)) { const h = left.heir, from = h.home; for (const m of S.villagers.filter(o => o === h || (o.home === from && (o.id === h.partner || (ageOf(o) < 16 && S.parents.some(t => t[0] === h.id && t[1] === o.id)))))) moveHome(m, left.to); } const mate = S.villagers.find(o => o.partner === v.id); if (mate) { mate.partner = null; mate.widowed = S.year; } agents.retire(v); if (why) chronicle(why); };
    agents = createAgents({ S, brain, ageOf, chronicle, minds }); agents.inherit = rules.parents; soc = createSociety({ S, brain, ageOf, residents, chronicle }); const civic = createCivic({ S, soc, agents, brain, ageOf, residents, chronicle }); civic.move = moveHome;
    const lineage = createLineage({ S, ageOf, residents, chronicle, minds, agents, soc, civic, rules, rnd }), tales = createTales({ S, ageOf, chronicle, lineage, soc, rnd });
    lineage.watch = { n: 0, e: 0 }; const { WAY } = await import('../../js/ways.js'); lineage.on.event = (k, d) => { const w = d.way && WAY[d.way]; tales.record(k, { who: d.who || [], houses: d.houses || [], why: d.why, hero: k === 'found' || k === 'lost' ? d.who[0] : undefined, way: w?.name, short: w?.short, again: d.again }, { ids: d.ids }); }; civic.event = (k, f) => tales.record(k, f);
    const afford = (c) => Object.entries(c).every(([k, v]) => S.res[k] >= v), spend = (c) => { for (const [k, v] of Object.entries(c)) S.res[k] -= v; };
    const council = () => {                                            // as in js/main.js, with ground always to be had
      const B = (k) => S.buildings.filter(b => b.kind === k), houses = B('house'), pop = S.villagers.length, cap = houses.reduce((a, b) => a + houseCap(b), 0);
      const tryBuild = (kind, why) => { const c = KIT[kind]?.cost[0]; if (!c || !afford(c)) return false; spend(c); const b = build(kind); chronicle(why); if (kind === 'house') { const v = addVillager(b, true), w = addVillager(b, true); v.partner = w.id; w.partner = v.id; } return true; };
      const tryUp = (kind, why) => { const b = B(kind).filter(b => b.tier < KIT[kind].tiers)[0]; if (!b || !afford(KIT[kind].cost[b.tier])) return false; spend(KIT[kind].cost[b.tier]); b.tier++; chronicle(why.replace('#', b.num)); return true; };
      if (cap - pop < Math.max(2, pop * 0.25)) { if (S.era >= 1 && rnd() < 0.5 && tryUp('house', 'House # gained an upper storey')) return; if (houses.length < 36 && tryBuild('house', 'The council raised a new house')) return; if (tryUp('house', 'House # gained an upper storey')) return; }
      if (soc.plan({ B, tryBuild, tryUp, pop })) return; const rich = soc.richHouse(); if (rich && afford(KIT.house.cost[1])) { spend(KIT.house.cost[1]); rich.tier = 2; soc.paidFor(rich); return; }
      if (houses.length >= 3 && B('bridge').length < 1 && tryBuild('bridge', 'A bridge was thrown across the water')) return; if (B('store').length < Math.floor((houses.length + 1) / 4) && tryBuild('store', 'A storehouse was built for the harvest')) return; if (B('tower').length < (pop >= 12 ? 1 : 0) + (pop >= 30 ? 1 : 0) && tryBuild('tower', 'A watchtower went up on high ground')) return; if (S.era >= 2 && tryUp('store', 'Storehouse # was improved')) return;
    };
    const Y = createYear({ S, brain, agents, soc, civic, weather: { harvest: () => lean }, lineage, tales, ageOf, residents, houseCap, roleFor, addVillager, removeVillager, moveHome, chronicle, after: council });
    // four households, as a new valley has them
    const hs = [build('house'), build('house'), build('house'), build('house')], wed = (a, b) => { a.partner = b.id; b.partner = a.id; }, grown = (h, age, clan) => addVillager(h, true, null, { born: S.year - age, clan }), kid = (a, b, age) => { const c = addVillager(hs.find(h => h.id === a.home), true, null, { born: S.year - age, genome: childGenome(a.genome, b.genome), gen: 1, clan: a.clan, pa: a, pb: b }); c.trade = undefined; c.role = 'child'; S.parents.push([a.id, c.id], [b.id, c.id]); soc.E.kin[c.id] = { par: [a.id, b.id], pt: [a.trade, b.trade].filter(Boolean), ps: 0.3 }; };
    for (const [h, ages, kids] of [[hs[0], [27, 25], [5]], [hs[1], [24, 23], []], [hs[2], [34, 33], [9, 13]], [hs[3], [22, 21], []]]) { const a = grown(h, ages[0]), b = grown(h, ages[1], a.clan); wed(a, b); for (const k of kids) kid(a, b, k); }
    tales.record('founding', { who: S.villagers.slice(0, 2).map(v => v.name) });
    const rows = []; let empty = 0, py = 0;
    for (let y = 0; y < years; y++) {
      Y.step(); py += S.villagers.length; if (!S.villagers.length) empty++;
      const gen = S.villagers.reduce((a, v) => Math.max(a, v.gen), 0); if (y % 25 === 24 || (gens && gen >= gens)) { const A = S.villagers.filter(v => ageOf(v) >= 16), L = lineage.stats(), T = tales.stats(), t = Y.tally, mean = (f) => (A.length ? A.reduce((a, v) => a + f(v), 0) / A.length : 0);
        rows.push({ y: y + 1, gen, pop: S.villagers.length, well: +(agents.meanWell || 0).toFixed(3), acc: +(agents.meanAcc || 0).toFixed(3), contrib: +mean(v => v.contrib || 0).toFixed(3), craft: +mean(soc.skillOf).toFixed(3), known: soc.E.known.length, era: S.era, mon: S.res.mon, ...L, per: +L.per.toFixed(2), skill: +L.skill.toFixed(2), told: T.told, legends: T.legends, bent: T.bent, two: T.two, py, born: t.born, aged: t.aged, cold: t.cold, starved: t.starved, fell: t.fell, years: t.years, watchN: lineage.watch.n, watchE: +lineage.watch.e.toFixed(1), clans: new Set(S.villagers.map(v => v.clan)).size }); if (each) each(rows[rows.length - 1]); }
      if (gens && gen >= gens) break;
    }
    const out = { seed, rows, empty, culture: S.villagers.filter(v => v.cul).map(v => ({ c: { ...v.cul.c }, k: { ...v.cul.k } })), log, S, lineage, tales, soc, civic, agents }; lineage.park(); return out;
  } finally { Math.random = real; }
}
