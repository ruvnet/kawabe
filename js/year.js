// One year in the life of a village: the harvest and the winter, who dies, who marries whom, who is born, what is earned, learned, handed on and told.
// It used to be a part of js/main.js. It stands by itself so that the very same year can be lived without a picture, thousands of times over (tools/generations, docs/adr/0079).
// What belongs to the picture (a figure's body, paths, the page) comes in from outside: figure(v), sites(houses), after(newEra).
import { ERAS } from './society.js';
import { DIM } from './brain.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Heritable traits, each 0..1. The last two do nothing: they only drift, as a control for the selected ones.
export const GENES = ['Vigor', 'Fertility', 'Strength', 'Hardiness', 'Foraging', 'Sociability', 'Neutral A', 'Neutral B'];
const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 0.87;
export const randGenome = () => Float32Array.from({ length: DIM }, () => 0.5 + (Math.random() - 0.5) * 0.5);
// each gene comes from one parent or the other, then mutates a little; now and then, a lot
export const childGenome = (a, b) => Float32Array.from({ length: DIM }, (_, i) => clamp((Math.random() < 0.5 ? a[i] : b[i]) + gauss() * 0.065 + (Math.random() < 0.035 ? (Math.random() - 0.5) * 0.5 : 0), 0.02, 0.98));
// what each child may become, by age
export const stage = (a) => (a < 14 ? 'child' : a > 62 ? 'elder' : null);

export function createYear({ S, brain, agents, soc, civic, weather, lineage, tales, ageOf, residents, houseCap, roleFor, addVillager, removeVillager, moveHome, chronicle, figure = () => {}, sites, after }) {
  const E = { born: 0, aged: 0, cold: 0, starved: 0, fell: 0, years: 0 };      // counted since the page was opened: for the experiment
  const pupilsOf = (v, list) => { const kids = S.villagers.filter(c => c.home === v.home && c !== v && ageOf(c) < 16); return list ? kids : kids.length > 0; };
  function newYear() {
  S.year++;
  const houses = S.buildings.filter(b => b.kind === 'house' && b.done), stores = S.buildings.filter(b => b.kind === 'store' && b.done).length;
  // --- climate varies from year to year: that is what selection acts through
  const frost = S.frost = Math.random() < 0.08 ? 0.92 : Math.random() * 0.55;
  const mods = soc.mods(), deaths = { famine: false, cold: 0 };
  const harvest = S.harvest = (Math.random() < mods.badHarvest ? 0.45 : 0.75 + Math.random() * 0.5) * weather.harvest();      // (nothing but sun, or nothing but storm, costs a tenth of it)
  // --- food: foragers bring it in; big, strong, fertile bodies cost more to feed (a trade-off)
  // --- every agent lives the year under its own harness: what they chose to do is what the village gets
  const cap0 = houses.reduce((a, b) => a + houseCap(b), 0) || 1;
  const made = agents.yearly({ frost, scarce: S.res.rice < S.villagers.length * 0.6, crowd: clamp(S.villagers.length / cap0, 0, 1), pupils: pupilsOf, skill: soc.skillOf, teach: mods.teach, food: lineage?.food, work: lineage?.work });
  S.res.wood = Math.min(999, Math.round(S.res.wood + made.wood * 1.6 * mods.work)); S.res.stone = Math.min(999, Math.round(S.res.stone + made.stone * 1.6 * mods.work));
  let food = made.food * (harvest + Math.max(0, 0.8 - harvest) * mods.soften) * 1.05 * mods.food, need = 0;        // fields and tools add to it; irrigation softens a bad year
  for (const v of S.villagers) { const g = v.genome, a = ageOf(v); need += (a < 14 ? 0.55 : 1) * (0.7 + 0.6 * (g[0] + g[1] + g[2]) / 3); }
  need *= mods.need;                                       // milled rice goes further
  const storeCap = (90 + 110 * stores) * mods.store;
  S.res.rice += soc.market({ made, food, need, storeCap });   // goods made, prices set, and the caravan (it can bring rice in a lean year)
  const had = S.res.rice, shortage = Math.max(0, need - food - had);
  S.res.rice = Math.round(clamp(had + food - need, 0, storeCap));   // stores are the buffer against a bad year
  if (shortage > 0) {                                      // famine takes those least able to endure it
    deaths.famine = true;
    const n = Math.min(Math.ceil(shortage / 1.1), Math.ceil(S.villagers.length * 0.3));
    const order = [...S.villagers].sort((a, b) => (a.genome[3] * 0.6 + a.genome[4] * 0.4 + Math.random() * 0.25) - (b.genome[3] * 0.6 + b.genome[4] * 0.4 + Math.random() * 0.25));
    for (const v of order.slice(0, n)) removeVillager(v, `${v.name} starved in the lean year`);
    if (n > 2) { chronicle(`Famine: the harvest failed and ${n} died`, S.speed <= 4); tales?.record('famine', { n }); }
    E.starved += n;
  }
  // --- old age (vigor) and winter (hardiness)
  for (const v of [...S.villagers]) {
    const a = ageOf(v), g = v.genome;
    const pAge = ((a > 46 ? 0.012 * Math.exp((a - 46) / 9.5) * (1.9 - 1.8 * g[0]) : 0) * (1.6 - v.well) + (v.card?.regressed ? 0.05 : 0)) * mods.age * (lineage ? lineage.health(v) : 1), pCold = (a < 4 || a > 58 ? 0.16 : 0.03) * frost * (S.harsh || 1) * (1.6 - 1.6 * g[3]) * mods.cold * (lineage ? lineage.warm(v) * (a < 4 ? lineage.health(v) : 1) : 1);
    const r = Math.random(); if (r < pAge) { E.aged++; E.years += a; removeVillager(v, `${v.name} died aged ${a}`); } else if (r < pAge + pCold) { deaths.cold++; E.cold++; E.years += a; removeVillager(v, `${v.name} was lost to the winter, aged ${a}`); }
  }
  if (frost > 0.9) chronicle('A great frost gripped the valley', S.speed <= 4);
  if (deaths.cold >= 3 || (frost > 0.9 && deaths.cold >= 2)) tales?.record('frost', { n: deaths.cold });
  // --- mate choice: RuVector finds the genetically nearest unpaired adults; close kin are refused
  const byId = new Map(S.villagers.map(v => [v.id, v])), parentsOf = new Map();
  for (const [par, ch] of S.parents) { if (!parentsOf.has(ch)) parentsOf.set(ch, []); parentsOf.get(ch).push(par); }
  const kin = (a, b) => { const pa = parentsOf.get(a.id) || [], pb = parentsOf.get(b.id) || []; return pa.includes(b.id) || pb.includes(a.id) || pa.some(x => pb.includes(x)); };
  const singles = S.villagers.filter(v => !v.partner && !(v.mood?.grief > 0.3) && !(v.widowed > S.year - 3) && !civic.jailed(v) && ageOf(v) >= 18 && ageOf(v) <= 45);
  if (singles.length > 1) {
    brain.indexGenes(singles.map(v => ({ id: v.id, vec: v.genome })));
    for (const v of singles) {
      if (v.partner || Math.random() > 0.3 + 0.65 * v.genome[5]) continue;
      for (const c of brain.nearestGenes(v.genome, 6)) {
        const o = byId.get(c.id); if (!o || o === v || o.partner || kin(v, o) || (lineage && !lineage.maywed(v, o)) || Math.abs(ageOf(v) - ageOf(o)) > 16) continue;
        v.partner = o.id; o.partner = v.id;
        const hv = houses.find(b => b.id === v.home), ho = houses.find(b => b.id === o.home);     // they share whichever home has room
        if (hv && ho && hv !== ho) { const [mover, to] = residents(ho).length < houseCap(ho) ? [v, ho] : residents(hv).length < houseCap(hv) ? [o, hv] : [null, null]; if (mover) moveHome(mover, to); }
        const gift = soc.wed(v, o, v.home === o.home ? houses.find(b => b.id === v.home) : null);
        chronicle(`${v.name} and ${o.name} married${gift > 30 ? `, with ${gift} mon from their families` : ''}`); break;
      }
    }
  }
  // --- grown children leave a crowded house when there is room elsewhere
  for (const v of S.villagers) {
    const a = ageOf(v), home = houses.find(b => b.id === v.home); if (!home || a < 19 || a > 32 || residents(home).length < 4) continue;
    const to = houses.find(b => b !== home && residents(b).length <= 1 && residents(b).length < houseCap(b)); if (!to) continue;
    const mate = v.partner && byId.get(v.partner);
    soc.moved(v, home, to);                                  // they take their share of the savings
    for (const m of [v, mate]) if (m && S.villagers.includes(m)) moveHome(m, to);
    chronicle(`${v.name} set up home at house ${to.num}`);
  }
  // --- births: fertility is heritable; the child's genome is a recombination of both parents, plus mutation
  for (const v of S.villagers.slice()) {
    const o = v.partner && byId.get(v.partner); if (!o || v.id > o.id || !S.villagers.includes(o) || v.home !== o.home) continue;
    const b = houses.find(h => h.id === v.home); if (!b || residents(b).length >= houseCap(b)) continue;
    if (ageOf(v) > 44 || ageOf(o) > 44) continue;
    const cap = soc.capacity(), room = clamp((cap - S.villagers.length) / (0.2 * cap), 0, 1);      // families grow more slowly as the valley fills
    if (Math.random() < (0.05 + 0.8 * (v.genome[1] + o.genome[1]) / 2) * (S.res.rice > 0 ? 1 : 0.35) * (0.35 + 0.9 * (v.well + o.well) / 2) * room) {
      const kids = [];                                       // now and then, twins; now and then a child is named for a grandparent
      for (let k = 0; k < (Math.random() < 0.04 ? 2 : 1) && residents(b).length < houseCap(b); k++) {
        const c = addVillager(b, true, null, { born: S.year, genome: childGenome(v.genome, o.genome), gen: Math.max(v.gen, o.gen) + 1, clan: v.clan, pa: v, pb: o, name: k ? null : soc.nameFor(v, o), avoid: S.parents.filter(t => t[0] === v.id || t[0] === o.id).map(t => S.villagers.find(c => c.id === t[1])?.name).filter(Boolean) });
        c.trade = undefined; c.role = 'child'; figure(c); S.parents.push([v.id, c.id], [o.id, c.id]); soc.born(c, v, o); kids.push(c.name); E.born++;
      }
      if (kids.length) chronicle(`${v.name} and ${o.name} had ${kids.length > 1 ? 'twins, ' + kids.join(' and ') : 'a child, ' + kids[0]}`);
    }
  }
  // --- gene flow: newcomers arrive by the road when there are empty beds
  const cap = houses.reduce((a, b) => a + houseCap(b), 0);
  if (houses.length && cap - S.villagers.length >= 2 && Math.random() < (S.villagers.length < 6 ? 0.9 : 0.05)) {
    const to = [...houses].sort((a, b) => residents(a).length - residents(b).length)[0];
    if (residents(to).length <= houseCap(to) - 2) { const v = addVillager(to, false), w = addVillager(to, false); v.partner = w.id; w.partner = v.id; chronicle(`${v.name} and ${w.name} arrived by the road`); }
  }
  for (const v of S.villagers) { const r = roleFor(v); if (r !== v.role) { v.role = r; figure(v); brain.setPerson(v.id, { role: r }); } }
  sites?.(houses);                                         // (which house sites turned out well: js/main.js)
  // --- the record: population, mean genome, generations, surviving founder lineages
  const n = S.villagers.length || 1, mean = Array.from({ length: DIM }, (_, i) => +(S.villagers.reduce((a, v) => a + v.genome[i], 0) / n).toFixed(3));
  S.hist.push({ y: S.year, pop: S.villagers.length, g: mean, well: +(agents.meanWell || 0).toFixed(3), acc: +(agents.meanAcc || 0).toFixed(3), promo: agents.yearTrials ? +(agents.yearWins / agents.yearTrials).toFixed(2) : null, gen: S.villagers.reduce((a, v) => Math.max(a, v.gen), 0), clans: new Set(S.villagers.map(v => v.clan)).size });
  if (S.hist.length > 360) S.hist = S.hist.filter((_, i) => i % 2 === 0 || i > S.hist.length - 40);
  if (S.year % 25 === 0) { brain.pruneDead(S.year - 45); const alive = new Set(S.villagers.map(v => v.id)); S.parents = S.parents.filter(t => alive.has(t[1])); }
  soc.close({ rows: made.rows, deaths });                  // the year's accounts, and what the village learned
  lineage?.year(); tales?.year();                          // what is handed on, and what is told (js/lineage.js, js/tales.js)
  { const foe = civic.Z.war?.n; for (const v of civic.year()) if (S.villagers.includes(v)) { E.fell++; removeVillager(v, `${v.name} fell fighting ${foe || 'raiders'}, aged ${ageOf(v)}`); } }
  { const era = soc.eraFor(S.villagers.length), up = era > S.era; if (up) { S.era = era; chronicle(`The settlement is now a ${ERAS[era].toLowerCase()}`, true); } after?.(up); }
  }
  return { step: newYear, tally: E, pupilsOf };
}
