// Every person is an autonomous agent.
//
// The decision rule is frozen and the same for everyone. What differs, and what evolves, is each
// person's harness: eight drive weights that shape how the rule turns needs into actions. Each agent
// improves its own harness with Darwin Mode from @metaharness/darwin: propose one child (a mutation,
// or a recombination with a mentor), live a year under it, and promote it only if it measurably beats
// the parent. Children start from a recombination of their parents' promoted harnesses.
//
// Darwin's mutation, crossover, variant records and Pareto front are the package's own modules
// (vendor/darwin). Its evolve loop writes an archive to disk through Node, so the loop and the
// promotion gate are re-run here in the page, one agent at a time.
//
// Beside each person's own belief and memory there is the village's lore: one small ruv-FANN network (js/minds.js)
// that learns, from everybody's years, what each kind of work tends to yield for someone in a given state and season.
// It is advice, weighed modestly; the harness still decides.
import { mutateGenome, crossoverGenome, defaultGenome, genomeToUnitVector, makeVariant } from '../vendor/darwin/numeric-mutator.js';
import { paretoFront } from '../vendor/darwin/pareto.js';

export const ACTS = ['forage', 'rest', 'social', 'work', 'explore', 'teach'];
export const ACT_LABEL = ['Foraging', 'Resting', 'Company', 'Work', 'Exploring', 'Teaching'];
export const DRIVES = ['Forage', 'Rest', 'Social', 'Work', 'Explore', 'Teach', 'Caution', 'Plasticity'];
const KEYS = ['forage', 'rest', 'social', 'work', 'explore', 'teach', 'caution', 'plasticity'];
export const SPEC = Object.fromEntries(KEYS.map((k, i) => [k, i < 6 ? { min: 0.1, max: 2, scale: 'linear', type: 'float', default: 1 } : { min: 0, max: 1, scale: 'linear', type: 'float', default: 0.5 }]));
const TICKS = 6, SEASON_YIELD = [1, 1, 1.2, 1.2, 1.4, 0.3], SEASON_COLD = [0.1, 0.1, 0, 0, 0.2, 1];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hashId = (id) => { let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % 100000; };
// where a person's memories sit in the memory store: two coordinates, spread wide so people do not overlap
const addr = (id) => { const h = hashId(id); return [(h % 317) / 317 * 40, (Math.floor(h / 317) % 311) / 311 * 40]; };
export const unit = (policy) => new Float32Array(genomeToUnitVector(policy, SPEC));
export const fromUnit = (u) => Object.fromEntries(KEYS.map((k, i) => [k, SPEC[k].min + clamp(u[i], 0, 1) * (SPEC[k].max - SPEC[k].min)]));

export function createAgents({ S, brain, ageOf, chronicle, minds }) {
  const A = { trials: 0, wins: 0, yearTrials: 0, yearWins: 0, exemplars: [], leader: null };

  // ---- the agent's own state: needs, harness, self-model
  A.init = (v, pa, pb, restored) => {
    v.needs = { hunger: 0.3, rest: 0.3, social: 0.3, purpose: 0.3 }; v.addr = addr(v.id);
    v.belief = ACTS.map(() => 0.5);                         // self-model: how well each activity goes for me
    v.acc = 0.5; v.well = 0.6; v.contrib = 0; v.score = 0.5; v.parentScore = null; v.trial = null; v.memI = 0; v.mem = ACTS.map(() => 0);
    v.wins = restored?.wins || 0; v.trialsN = restored?.trials || 0; v.dgen = restored?.dgen || 0; v.friend = null; v.mentor = null; v.now = 1; v.why = 'is settling in'; v.acts = ACTS.map(() => 0);
    const saved = restored && brain.getVec('h' + v.id);
    if (saved) v.policy = fromUnit(saved);
    else if (pa && pb && A.inherit !== false) {                                    // inherited learning: a recombination of both parents' promoted harnesses
      v.policy = crossoverGenome(pa.policy, pb.policy, SPEC, hashId(v.id), Math.max(pa.dgen, pb.dgen) + 1, 0).genome;
      v.dgen = Math.max(pa.dgen, pb.dgen);
      const share = 0.25 + 0.5 * clamp((pa.acts[5] + pb.acts[5]) / 3, 0, 1);       // parents who teach pass on more of what they know
      v.belief = ACTS.map((_, i) => 0.5 + ((pa.belief[i] + pb.belief[i]) / 2 - 0.5) * share);
    } else v.policy = mutateGenome(defaultGenome(SPEC), SPEC, hashId(v.id), 0, 0, 0.22).genome;   // founders and newcomers differ
    v.variant = makeVariant(null, v.dgen, 0, v.policy, [], 'inherited');
    if (!saved) brain.setVec('h' + v.id, unit(v.policy), { kind: 'harness' });
  };
  A.retire = (v) => { brain.forgets(v.id, 8); brain.delVec('h' + v.id); };

  // ---- the frozen decision rule: needs x harness x self-belief x recalled experience
  const competence = (v) => { const g = v.genome; return [g[4], g[0], g[5], g[2], 0.5, g[5]]; };
  function choose(v, policy, needs, env, tick, look, off = 0) {
    const mw = A.mind ? A.mind.weight(v) : 0, mine = mw > 0.02 ? A.mind.ask(v, needs, SEASON_COLD[tick] * (0.5 + (env.frost || 0)), env.scarce, tick, ageOf(v)) : null;      // what this person's own network has learned (js/lineage.js)
    const a = ageOf(v), cold = SEASON_COLD[tick] * (0.5 + (env.frost || 0)), caution = policy.caution;
    if (look === undefined) look = minds && minds.ready ? minds.lore.outlook(needs, cold, env.scarce, tick, a) : null;
    const lw = look ? minds.lore.weight : 0;
    const urg = [
      needs.hunger + (env.scarce ? 0.35 : 0),
      needs.rest + cold * 0.35 * (0.5 + caution),
      needs.social,
      a < 14 ? 0 : needs.purpose * 0.7 + 0.2,
      needs.purpose * 0.5 + (1 - caution) * 0.25 - cold * 0.3 * caution,
      a > 38 && env.pupils(v) ? needs.social * 0.4 + needs.purpose * 0.4 + 0.1 : 0,
    ];
    if (v.bias) for (let i = 0; i < 6; i++) if (urg[i] > 0) urg[i] += v.bias[i];      // what they feel bends what they want (js/civic.js)
    let best = 0, bu = -1;
    for (let i = 0; i < 6; i++) {
      const u = policy[KEYS[i]] * Math.max(0, urg[i]) * (0.55 + 0.9 * v.belief[i]) + v.mem[i] * 0.25 + (lw && urg[i] > 0 ? (look[off + i] - 0.5) * lw : 0) + (mine && urg[i] > 0 ? (mine[i] - 0.5) * mw : 0) + Math.random() * 0.05;
      if (u > bu) { bu = u; best = i; }
    }
    return { act: best, urg: urg[best] };
  }
  const wellbeing = (n) => 1 - (n.hunger * n.hunger + n.rest * n.rest + n.social * n.social + n.purpose * n.purpose) / 4;
  function apply(v, act, n, env, tick) {                    // returns what the action produced for the village
    const g = v.genome, c = competence(v)[act], relief = 0.35 + 0.5 * c, out = { food: 0, work: 0, found: 0 };
    n.hunger = clamp(n.hunger + 0.2 * (0.7 + 0.6 * (g[0] + g[1] + g[2]) / 3) - (env.scarce ? 0 : 0.14), 0, 1);     // shared stores feed everyone while they last
    n.rest = clamp(n.rest + 0.17 + SEASON_COLD[tick] * 0.08, 0, 1); n.social = clamp(n.social + 0.1 + 0.1 * g[5], 0, 1); n.purpose = clamp(n.purpose + 0.13, 0, 1);
    if (act === 0) { n.hunger = clamp(n.hunger - relief, 0, 1); out.food = (0.35 + 1.3 * g[4]) * SEASON_YIELD[tick]; }
    else if (act === 1) n.rest = clamp(n.rest - relief - 0.1, 0, 1);
    else if (act === 2) n.social = clamp(n.social - relief, 0, 1);
    else if (act === 3) { n.purpose = clamp(n.purpose - relief, 0, 1); out.work = 0.5 + g[2]; }
    else if (act === 4) { n.purpose = clamp(n.purpose - relief * 0.7, 0, 1); n.rest = clamp(n.rest + 0.06, 0, 1); if (Math.random() < 0.12) out.found = 1; }
    else { n.social = clamp(n.social - relief * 0.5, 0, 1); n.purpose = clamp(n.purpose - relief * 0.5, 0, 1); }
    return out;
  }
  // One year of everybody's life, six decisions each. Nobody touches anybody else within the year, so the village steps
  // through it one decision at a time: that lets the lore be asked about everyone at once, and told how it went.
  function liveYears(pop, env) {
    const L = minds && minds.ready ? minds.lore : null, X = L ? L.rows(pop.length) : null;
    const Y = pop.map(v => ({ policy: v.trial ? v.trial.genome : v.policy, n: { ...v.needs }, acts: ACTS.map(() => 0), well: 0, food: 0, work: 0, found: 0, err: 0, starve: 0, noop: 0, ep: null }));
    for (let t = 0; t < TICKS; t++) {
      let look = null;
      if (L) { const cold = SEASON_COLD[t] * (0.5 + env.frost); for (let k = 0; k < pop.length; k++) L.sit(X, k * 8, Y[k].n, cold, env.scarce, t, ageOf(pop[k])); look = L.ask(X, pop.length); }
      for (let k = 0; k < pop.length; k++) {
        const v = pop[k], y = Y[k], n = y.n;
        const sit = [n.hunger, n.rest, n.social, n.purpose, SEASON_COLD[t] * env.frost, env.scarce ? 1 : 0, ...v.addr];
        const { act } = choose(v, y.policy, n, env, t, look, k * 6), before = wellbeing(n), pred = v.belief[act];
        const out = apply(v, act, n, env, t), after = wellbeing(n);
        const outcome = clamp(0.5 + (after - before) * 2.5 + (out.food + out.work) * 0.05, 0, 1);
        v.belief[act] += 0.3 * (outcome - v.belief[act]);     // the self-model is revised by what actually happened
        const surprise = Math.abs(pred - outcome); y.err += surprise;
        if (!y.ep || surprise > y.ep.surprise) y.ep = { surprise, vec: new Float32Array(sit), act, reward: outcome };
        if (L) L.note(X, k * 8, act, outcome); if (A.mind) A.mind.note(v, { hunger: sit[0], rest: sit[1], social: sit[2], purpose: sit[3] }, SEASON_COLD[t] * (0.5 + env.frost), env.scarce, t, ageOf(v), act, outcome);
        y.acts[act]++; y.well += after; y.food += out.food; y.work += out.work; y.found += out.found;
        if (n.hunger > 0.92) y.starve++; if (after - before < 0.02) y.noop++;
      }
    }
    if (L) L.learn(); if (A.mind) for (const v of pop) A.mind.learn(v);
    return pop.map((v, k) => {
      const y = Y[k], well = y.well / TICKS, contrib = clamp((y.food * 0.5 + y.work * 0.4) / 3, 0, 1), primary = 0.65 * well + 0.35 * contrib + 0.04 * y.found; v.needs = y.n;
      return { card: { variantId: v.trial?.variant.id || v.variant.id, primary, regressed: y.starve >= 3, noopRate: y.noop / TICKS, costPerWin: 1 / Math.max(primary, 0.05) }, well, contrib, food: y.food, work: y.work, found: y.found, acts: y.acts, acc: 1 - y.err / TICKS, ep: y.ep };
    });
  }

  // ---- once a year: recall, live, record, socialise, and take one Darwin step
  A.yearly = (env) => {
    const pop = S.villagers, byId = new Map(pop.map(v => [v.id, v])), totals = { food: 0, wood: 0, stone: 0, cloth: 0, tools: 0, found: 0, rows: [] };
    A.yearTrials = 0; A.yearWins = 0;
    brain.index('policy', pop.filter(v => ageOf(v) >= 14).map(v => ({ id: v.id, vec: unit(v.policy) })));
    for (const v of pop) {
      // recall from this person's own memory in rvlite: in situations like this, which actions paid off?
      const sit = new Float32Array([v.needs.hunger, v.needs.rest, v.needs.social, v.needs.purpose, 0.1 * env.frost, env.scarce ? 1 : 0, ...v.addr]);
      v.mem = ACTS.map(() => 0); for (const m of brain.recalls(v.id, sit, 4)) v.mem[m.act] += (m.reward - 0.5) / (0.3 + m.d);
    }
    const lived = liveYears(pop, env);
    for (let k = 0; k < pop.length; k++) {
      const v = pop[k], r = lived[k];
      v.card = r.card; v.well += 0.5 * (r.well - v.well); v.contrib = r.contrib; v.acc += 0.4 * (r.acc - v.acc); v.acts = r.acts; v.score = r.card.primary;
      const kid = ageOf(v) < 14, able = env.food ? env.food(v) : 1;      // (what they know how to do makes the same day's work go further)
      totals.food += r.food * able * (kid ? 0.3 : v.role === 'farmer' ? 1.25 : 1); totals.found += r.found;
      // work turns into goods by craft, and a practised hand makes more (skill 0..1; 0.5 is the plain rate). See js/society.js.
      const made = kid ? 0 : r.work * (0.75 + 0.5 * (env.skill ? env.skill(v) : 0.5)) * (env.work ? env.work(v) : 1), t = v.trade;
      if (!kid) { if (t === 'mason') totals.stone += made; else if (t === 'weaver') totals.cloth += made; else if (t === 'smith') totals.tools += made; else if (t === 'merchant') { /* trade, not goods */ } else totals.wood += made * (t === 'farmer' ? 0.3 : 1); }      // (a farmer's working days go mostly to the fields)
      totals.rows.push({ v, food: r.food * (kid ? 0.3 : 1), work: made });
      if (r.ep) brain.remembers(v.id, v.memI++ % 8, r.ep.vec, r.ep.act, r.ep.reward);       // the year's most surprising moment is kept
      if (r.acts[5] > 0) for (const c of env.pupils(v, true)) for (let i = 0; i < 6; i++) c.belief[i] += Math.min(1, 0.08 * (env.teach || 1) * r.acts[5]) * (v.belief[i] - c.belief[i]);   // teaching (a school makes it go further)
    }
    // friendships form between people who seek company, preferring the like-minded (nearest harness, via RuVector)
    for (const v of pop) {
      if (!v.acts[2] || ageOf(v) < 14) continue;
      const near = brain.nearest('policy', unit(v.policy), 5).map(q => byId.get(q.id)).find(o => o && o !== v && o.acts[2] > 0);
      if (near) v.friend = near.id;
    }
    // exemplars: the Pareto front on wellbeing and contribution. Nobody is best at everything, so there are several.
    const adults = pop.filter(v => ageOf(v) >= 14 && v.card);
    A.exemplars = paretoFront(adults, v => [v.well, v.contrib]).slice(0, 6).map(v => v.id);
    brain.index('exemplar', A.exemplars.map(id => ({ id, vec: unit(byId.get(id).policy) })));
    for (const v of adults) darwinStep(v, byId);
    A.trials += A.yearTrials; A.wins += A.yearWins;
    if (S.year % 6 === 0 || (A.leader && !byId.has(A.leader))) elect(adults);
    A.meanWell = pop.reduce((a, v) => a + v.well, 0) / (pop.length || 1);
    A.meanAcc = adults.reduce((a, v) => a + v.acc, 0) / (adults.length || 1);
    return totals;
  };

  // Darwin Mode for one agent: gate last year's trial against the parent, then perhaps propose the next child
  function darwinStep(v, byId) {
    if (v.trial) {
      A.yearTrials++; v.trialsN++;
      const base = v.parentScore ?? v.card.primary;
      if (!v.card.regressed && v.card.primary > base + 0.012) {            // promote only on measured improvement
        v.policy = v.trial.genome; v.variant = v.trial.variant; v.dgen = v.trial.variant.generation; v.wins++; A.yearWins++;
        v.parentScore = v.card.primary; brain.setVec('h' + v.id, unit(v.policy), { kind: 'harness' });
        v.last = `promoted ${v.variant.id} (${v.trial.what}), score ${base.toFixed(2)} → ${v.card.primary.toFixed(2)}`;
      } else v.last = `rejected ${v.trial.variant.id} (${v.trial.what}), it did not beat ${base.toFixed(2)}`;
      v.trial = null; return;
    }
    v.parentScore = v.parentScore == null ? v.card.primary : 0.6 * v.parentScore + 0.4 * v.card.primary;      // a year on the parent harness refreshes the baseline
    if (Math.random() > 0.3 + 0.6 * v.policy.plasticity) return;
    const seed = hashId(v.id), gen = v.dgen + 1, idx = v.trialsN;
    let genome, what, changed;
    const mentor = Math.random() < 0.45 ? brain.nearest('exemplar', unit(v.policy), 2).map(q => byId.get(q.id)).find(o => o && o !== v) : null;
    if (mentor) {                                             // social learning: recombine with an exemplar who already thinks a little like me
      const c = crossoverGenome(v.policy, mentor.policy, SPEC, seed, gen, idx); genome = c.genome; changed = c.fromB; v.mentor = mentor.id;
      what = `${c.fromB.map(k => DRIVES[KEYS.indexOf(k)]).join(' and ')} learned from ${mentor.name}`;
    } else {                                                  // individual trial and error: a bounded mutation
      const m = mutateGenome(v.policy, SPEC, seed, gen, idx, 0.06 + 0.22 * v.policy.plasticity); genome = m.genome; changed = m.mutatedParams;
      let top = 0, td = 0; KEYS.forEach((k, i) => { const d = (genome[k] - v.policy[k]) / (SPEC[k].max - SPEC[k].min); if (Math.abs(d) > Math.abs(td)) { td = d; top = i; } });
      what = `${td > 0 ? 'more' : 'less'} ${DRIVES[top]}`;
    }
    v.trial = { genome, what, variant: makeVariant(v.variant, gen, idx, genome, changed, what) };
  }
  function elect(adults) {
    const c = adults.filter(v => ageOf(v) >= 25); if (!c.length) return;
    const friends = new Map(); for (const v of S.villagers) if (v.friend) friends.set(v.friend, (friends.get(v.friend) || 0) + 1);
    const best = c.map(v => [v, (v.parentScore ?? v.score) * (0.6 + 0.4 * Math.min(1, ageOf(v) / 50)) + 0.03 * (friends.get(v.id) || 0)]).sort((a, b) => b[1] - a[1])[0][0];
    if (best.id !== A.leader) { A.leader = best.id; chronicle(`${best.name} was chosen to lead the council`, S.speed <= 4); }
  }
  A.leaderOf = () => S.villagers.find(v => v.id === A.leader) || null;
  A.culture = () => { const ad = S.villagers.filter(v => ageOf(v) >= 14), n = ad.length || 1; return KEYS.map(k => ad.reduce((a, v) => a + (v.policy[k] - SPEC[k].min) / (SPEC[k].max - SPEC[k].min), 0) / n); };

  // ---- what is this person doing right now, and why? (drives the walking figures)
  A.now = (v, env, dtYears) => {
    const n = v.needs; n.hunger = clamp(n.hunger + 0.5 * dtYears, 0, 1); n.rest = clamp(n.rest + (env.night ? 1.6 : 0.5) * dtYears, 0, 1); n.social = clamp(n.social + 0.4 * dtYears, 0, 1); n.purpose = clamp(n.purpose + 0.45 * dtYears, 0, 1);
    const tick = Math.min(5, Math.floor(env.yearFrac * TICKS)), { act } = choose(v, v.trial ? v.trial.genome : v.policy, env.night ? { ...n, rest: Math.max(n.rest, 0.8) } : n, env, tick);
    const need = ['hunger', 'rest', 'social', 'purpose', 'purpose', 'social'][act];
    v.now = act; v.why = env.night && act === 1 ? 'it is night' : `${need === 'purpose' ? 'wants something to do' : need === 'social' ? 'wants company' : need === 'rest' ? 'is tired' : env.scarce ? 'stores are low' : 'is hungry'}`;
    return act;
  };
  A.arrive = (v) => { const n = v.needs, k = ['hunger', 'rest', 'social', 'purpose', 'purpose', 'social'][v.now]; n[k] = clamp(n[k] - 0.45, 0, 1); };
  // a plain-language self-report, built from the agent's own state
  A.describe = (v) => {
    const order = v.belief.map((b, i) => [b, i]).filter(([, i]) => i !== 5 || ageOf(v) > 38).sort((a, b) => b[0] - a[0]);
    return {
      now: `${['Foraging', 'Resting', 'Seeking company', 'Working', 'Exploring', 'Teaching'][v.now]} because ${v.name} ${v.why}`,
      best: ACT_LABEL[order[0][1]], worst: ACT_LABEL[order[order.length - 1][1]], acc: v.acc, well: v.well,
      harness: v.trial ? `Trying ${v.trial.variant.id}: ${v.trial.what}` : `Running ${v.variant.id}`,
      record: `${v.wins} of ${v.trialsN} trials promoted`, last: v.last || '',
    };
  };
  return A;
}
