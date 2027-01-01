// The valley's society: an economy with prices, households with purses and family ties, crafts passed from parent to child,
// and the things a village learns to do (discoveries) that carry it from a hamlet to a city.
//
// It sits on top of the agents (js/agents.js). They still choose, hour by hour, what to do; this module turns a year of
// those choices into goods by trade, sets prices by what is scarce, pays each household for what its people made, lets
// caravans trade along the road once there is a market, and spends what the village learned by teaching and exploring on
// the next discovery. State lives in S.eco and is saved with the village (brain.extra.soc); the treasury is S.res.mon.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const TRADES = {
  farmer: { name: 'Farmer', craft: 'farming' }, carpenter: { name: 'Carpenter', craft: 'carpentry' }, mason: { name: 'Mason', craft: 'stonework' },
  weaver: { name: 'Weaver', craft: 'weaving', needs: 'loom' }, smith: { name: 'Smith', craft: 'smithing', needs: 'forge' }, merchant: { name: 'Merchant', craft: 'trading', needs: 'market' },
};
export const GOODS = ['rice', 'wood', 'stone', 'cloth', 'tools'];
export const BASE = { rice: 20, wood: 12, stone: 16, cloth: 45, tools: 70 };          // mon a unit, when nothing is scarce (a unit of rice feeds one person for a year)
export const ERAS = ['Hamlet', 'Village', 'Town', 'Market town', 'City'];
export const DISCOVERIES = [
  { id: 'irrigation', name: 'Irrigation', cost: 30, needs: [], builds: 'field', gives: 'Rice fields can be laid out. Each field a farmer tends adds to the harvest, and a poor year bites less.' },
  { id: 'loom', name: 'The loom', cost: 45, needs: [], builds: 'workshop', gives: 'A weaving shed can be raised, and weavers work there. Cloth keeps people warm: fewer are lost to the winter.' },
  { id: 'market', name: 'Market day', cost: 70, needs: ['loom'], builds: 'market', gives: 'A market can be built. Merchants trade along the road: caravans sell what the village has too much of and bring what it lacks.' },
  { id: 'forge', name: 'Charcoal and iron', cost: 100, needs: ['irrigation'], gives: 'A weaving shed can add a forge. Smiths make tools, and tools make every hand more productive.' },
  { id: 'writing', name: 'Writing', cost: 140, needs: ['market'], builds: 'school', gives: 'A school can be built. Children may take up a craft other than their parents\u2019, and the village learns faster.' },
  { id: 'law', name: 'Written law', cost: 55, needs: [], builds: 'hall', gives: 'A council hall can be raised. Laws are put to a vote, and thieves are locked up rather than run out.' },
  { id: 'watch', name: 'The watch', cost: 130, needs: ['law'], builds: 'post', gives: 'A guard post can be built. Fewer thefts, and the valley is not such easy picking for its neighbours.' },
  { id: 'mill', name: 'The water wheel', cost: 190, needs: ['irrigation', 'forge'], builds: 'mill', gives: 'A water mill can be built. Milled rice goes further: the same harvest feeds more.' },
  { id: 'medicine', name: 'Herb lore', cost: 250, needs: ['writing'], gives: 'Fewer die of age and of the cold.' },
  { id: 'calendar', name: 'The calendar', cost: 320, needs: ['writing'], gives: 'Planting is timed to the seasons: failed harvests come half as often.' },
  { id: 'masonry', name: 'Fitted stone', cost: 400, needs: ['forge'], gives: 'Storehouses hold more, and a two-tier house has room for one more.' },
  { id: 'guilds', name: 'Guilds', cost: 500, needs: ['market', 'forge'], gives: 'Each craft keeps its own standards: skill grows faster and is passed on more surely.' },
  { id: 'wells', name: 'Wells and buckets', cost: 75, needs: [], gives: 'Every lane has water to hand: fires are put out twice as fast.' },
  { id: 'saw', name: 'The long saw', cost: 90, needs: ['forge'], gives: 'Two hands to a blade: woods are cleared twice as fast, and each tree gives half as much wood again.' },
  { id: 'lamps', name: 'Lamp oil', cost: 210, needs: ['market'], gives: 'Lamps burn all night along every path, not only the great ones.' },
  { id: 'tiles', name: 'Fired roof tiles', cost: 280, needs: ['masonry'], gives: 'A burning house no longer sets the next one alight.' },
  { id: 'levels', name: 'Cut and fill', cost: 340, needs: ['masonry', 'saw'], gives: 'Slopes can be cut level: houses go up on ground that was too steep before.' },
  { id: 'printing', name: 'Woodblock printing', cost: 430, needs: ['writing', 'guilds'], gives: 'One page becomes a hundred: the village learns a third faster.' },
  { id: 'clock', name: 'The water clock', cost: 480, needs: ['calendar', 'mill'], gives: 'Everybody knows the hour, and less of the day is lost: all work goes further.' },
  { id: 'fireworks', name: 'Fireworks', cost: 560, needs: ['guilds', 'calendar'], gives: 'Every third night the sky over the village flowers.' },
];
// Crafts the village does not work out for itself: the wayfarer learns them at the valley's old places and shows them how.
export const ROAD = { pottery: ['Fired clay', 'Grain keeps better in sealed jars: the same harvest goes a little further.'], weirs: ['Weirs and nets', 'The river and the ponds give fish: a little more food every year.'],
  terraces: ['Stone terraces', 'Fields are stepped up the slopes: each tended field gives more.'], rubbings: ['Ink rubbings', 'What is cut in stone can be copied and taught: the village learns faster.'] };
const UNLOCK = Object.fromEntries(DISCOVERIES.filter(d => d.builds).map(d => [d.builds, d.id]));
const SKILL = (s) => (s > 0.8 ? 'master' : s > 0.6 ? 'skilled' : s > 0.35 ? 'able' : 'learning');
export const PAY = { farmer: (P) => 0.5 * P.wood + 0.25 * P.rice, carpenter: (P) => 1.6 * P.wood, mason: (P) => 1.3 * P.stone, weaver: (P) => 0.5 * P.cloth, smith: (P) => 0.32 * P.tools, merchant: () => 20 };
const USE = { cloth: 0.12, tools: 0.08 };                                               // what a person wears out in a year, and a worker
const DEAR = (p, g) => (p > BASE[g] * 1.35 ? 'dear' : p < BASE[g] * 0.75 ? 'cheap' : null);

export function createSociety({ S, brain, ageOf, residents, chronicle }) {
  const fresh = () => ({ price: { ...BASE }, stock: { cloth: 0, tools: 0 }, cover: { cloth: 0, tools: 0 }, wage: {}, insight: 0, known: [], road: [], goal: null, purse: {}, poor: {}, skill: {}, kin: {}, dead: {}, leanT: 99, coldT: 99, car: null, hist: [], gain: 0 });
  let E = S.eco = fresh();
  if (S.res.mon == null) S.res.mon = 0;
  const C = { TRADES, DISCOVERIES, ERAS, BASE };
  Object.defineProperty(C, 'E', { get: () => E });
  const done = (kind, tier = 1) => { let n = 0; for (const b of S.buildings) if (b.kind === kind && b.done && b.tier >= tier) n++; return n; };
  const working = (v) => v.role !== 'child' && v.role !== 'elder';
  const count = (t) => { let n = 0; for (const v of S.villagers) if (v.trade === t && working(v)) n++; return n; };
  const knows = C.knows = (id) => E.known.includes(id), shown = (id) => E.road.includes(id);
  // the wayfarer shows the village a craft from the road; true if it was new to them
  C.learn = (id) => { if (!ROAD[id] || shown(id)) return false; E.road.push(id); chronicle(`The wayfarer showed the village ${ROAD[id][0].toLowerCase()}: ${ROAD[id][1]}`, true); return true; };
  // a find brought home sets people thinking: a little insight toward whatever they are working out. Returns a line to tell, or ''.
  C.inspire = (n) => {
    const d = E.goal && DISCOVERIES.find(x => x.id === E.goal); if (!S.villagers.length) return '';
    if (!d) { if (E.known.length || E.insight >= 24) return ''; E.insight = Math.min(24, E.insight + n); return 'Word of it will reach the village. It will set people thinking, when they have time to think.'; }      // (before the years pass, it waits for them)
    E.insight = Math.min(d.cost - 0.01, E.insight + n); return `Word of it will reach the village, where they are working out ${d.name.toLowerCase()}: it sets them thinking.`;
  };
  const skillOf = C.skillOf = (v) => E.skill[v.id] ?? 0.5;
  const house = (id) => S.buildings.find(b => b.id === id);
  const clanOf = (b) => { const rs = residents(b); if (!rs.length) return null; const tally = {}; for (const v of rs) tally[v.clan] = (tally[v.clan] || 0) + (ageOf(v) >= 14 ? 2 : 1); return Object.keys(tally).sort((a, c) => tally[c] - tally[a])[0]; };
  C.unlocked = (kind) => ['shop', 'hall', 'jail', 'grave', 'post'].includes(kind) ? (C.civicUnlocked ? C.civicUnlocked(kind) : false) : !UNLOCK[kind] || knows(UNLOCK[kind]);
  C.needFor = (kind) => { const d = DISCOVERIES.find(x => x.id === UNLOCK[kind]); return d ? d.name : null; };
  C.done = done;

  // ---------------------------------------------------------------- crafts: who does what, and how a young person comes to it
  const slots = () => ({ weaver: knows('loom') ? done('workshop') * 3 : 0, smith: knows('forge') ? done('workshop', 2) * 2 : 0, merchant: done('market') ? 1 + done('market') + done('market', 2) : 0 });
  const LIKING = { farmer: 1.25, carpenter: 0.55, mason: 0.5, weaver: 0.8, smith: 0.8, merchant: 0.7 };
  const openTrades = () => { const sl = slots(); return Object.keys(TRADES).filter(t => !(t in sl) || count(t) < sl[t]); };
  const weigh = (t, mean) => LIKING[t] * Math.pow(clamp(PAY[t](E.price) / mean, 0.3, 3.2), 1.5);
  C.tradeFor = (v) => {
    const open = openTrades(), k = E.kin[v.id], fam = (k?.pt || []).filter(t => open.includes(t)), school = done('school') > 0;
    if (fam.length && Math.random() < (school ? 0.4 : 0.55)) {                       // the family's craft, and a head start in it
      const t = fam[(Math.random() * fam.length) | 0]; E.skill[v.id] = clamp(0.28 + (knows('guilds') ? 0.5 : 0.35) * (k.ps || 0.4) + (school ? 0.08 : 0), 0, 0.85); return t;
    }
    const mean = open.reduce((a, t) => a + PAY[t](E.price), 0) / open.length;                              // otherwise, towards what pays this year
    const pick = open.map(t => [t, weigh(t, mean) * (0.5 + Math.random())]).sort((a, b) => b[1] - a[1])[0][0];
    E.skill[v.id] = school ? 0.3 : 0.2; return pick;
  };
  C.placeFor = (v, act) => {                                                       // where this person's work is done, if there is such a place
    const a = ageOf(v), pick = (kind, tier = 1) => { const bs = S.buildings.filter(b => b.kind === kind && b.done && b.tier >= tier); return bs.length ? bs[(Math.random() * bs.length) | 0] : null; };
    if (a >= 6 && a < 14) return (act === 4 || act === 2) && Math.random() < 0.5 ? pick('school') : null;
    if (act !== 3 || !working(v) || Math.random() < 0.25) return null;
    return v.trade === 'farmer' ? pick('field') : v.trade === 'weaver' ? pick('workshop') : v.trade === 'smith' ? pick('workshop', 2) : v.trade === 'merchant' ? pick('market') : null;
  };

  // ---------------------------------------------------------------- the year: what tools, fields, mill and learning change
  C.mods = () => {
    const fields = Math.min(done('field'), 8, count('farmer')), tc = E.cover.tools || 0, med = knows('medicine');
    return { food: (1 + (shown('terraces') ? 0.065 : 0.05) * fields) * (1 + 0.12 * tc) * (shown('weirs') ? 1.04 : 1), work: (1 + 0.2 * tc) * (knows('clock') ? 1.08 : 1), need: (done('mill') ? 0.9 : 1) * (shown('pottery') ? 0.97 : 1), store: knows('masonry') ? 1.4 : 1, badHarvest: knows('calendar') ? 0.035 : 0.07,
      soften: knows('irrigation') && fields > 0 ? 0.5 : 0, age: med ? 0.8 : 1, cold: (med ? 0.75 : 1) * (1 - 0.4 * (E.cover.cloth || 0)), bed: knows('masonry') ? 1 : 0, teach: done('school') ? 1.5 : 1 };
  };
  const world = (g) => BASE[g] * (1 + 0.22 * Math.sin(S.year * 0.37 + GOODS.indexOf(g) * 1.7));        // what the road pays: it drifts with the years
  // goods made, prices set by what is scarce, and the caravan. Returns the rice a caravan brought in (it arrives before the winter).
  C.market = ({ made, food, need, storeCap }) => {
    const pop = S.villagers, n = pop.length, workers = pop.filter(working).length || 1, P = E.price, hasMarket = done('market') > 0;
    let tools = (made.tools || 0) * 0.7; const mat = Math.min(tools * 0.6, S.res.wood * 0.5, S.res.stone * 0.5); tools = mat / 0.6;         // smiths burn wood and use stone
    S.res.wood = Math.round(S.res.wood - mat); S.res.stone = Math.round(S.res.stone - mat);
    const fresh = { cloth: (made.cloth || 0) * 1.1, tools }, dem = { cloth: knows('loom') || hasMarket ? USE.cloth * n : 0, tools: knows('forge') || hasMarket ? USE.tools * workers : 0 };
    const target = { rice: need * 1.25, wood: 60 + n, stone: 45 + n * 0.6 }, have = { rice: Math.min(S.res.rice + food - need, need * 2.2), wood: S.res.wood, stone: S.res.stone };
    const step = (g, r) => { const level = BASE[g] * clamp(Math.exp(1.25 * clamp(r, -1, 1)), 0.3, 3); P[g] += (level - P[g]) * 0.35; if (hasMarket) P[g] += (world(g) - P[g]) * 0.12; };       // r: +1 none to be had, -1 a glut
    for (const g of ['rice', 'wood', 'stone']) step(g, (target[g] - have[g]) / (target[g] + Math.max(0, have[g]) + 1));
    const car = { year: S.year, sold: [], bought: [], earned: 0, spent: 0 }; let riceIn = 0;
    for (const g of ['cloth', 'tools']) E.stock[g] += fresh[g];
    if (hasMarket) {
      let left = (6 + pop.filter(v => v.trade === 'merchant' && working(v)).reduce((a, v) => a + 7 * (0.6 + 0.8 * skillOf(v)), 0)) * (done('market', 2) ? 1.5 : 1);
      const buy = (g, want, frac) => { const q = Math.floor(Math.min(left, want, S.res.mon * frac / world(g))); if (q < 1) return 0; left -= q; const m = Math.round(q * world(g)); S.res.mon -= m; car.spent += m; car.bought.push([g, q, m]); return q; };
      const sell = (g, spare, take) => { const q = Math.floor(Math.min(left, spare)); if (q < 1) return; left -= q; const m = Math.round(q * world(g) * 0.9); take(q); car.earned += m; car.sold.push([g, q, m]); };
      const short = need * 1.05 - (S.res.rice + food); if (short > 0) riceIn = buy('rice', short, 0.9);                       // food first, if the year is short
      for (const g of ['cloth', 'tools']) if (dem[g] && E.stock[g] < dem[g] * 0.6) E.stock[g] += buy(g, dem[g] - E.stock[g], 0.35);
      for (const g of ['cloth', 'tools']) sell(g, E.stock[g] - dem[g] * 1.6, (q) => { E.stock[g] -= q; });
      sell('rice', S.res.rice + food - need - storeCap * 0.85, (q) => { S.res.rice -= q; });
      sell('wood', S.res.wood - 260, (q) => { S.res.wood -= q; }); sell('stone', S.res.stone - 220, (q) => { S.res.stone -= q; });
      S.res.mon += Math.round(car.earned * 0.25); car.share = car.earned * 0.3; car.makers = car.earned * 0.45;               // a toll to the common purse, the merchants' cut, and the rest to those who made the goods
      if (riceIn >= 3) chronicle(`A caravan brought ${riceIn} rice up the road in the lean year`, S.speed <= 4);
    }
    for (const g of ['cloth', 'tools']) {
      const use = Math.min(E.stock[g], dem[g]); step(g, dem[g] ? (dem[g] - E.stock[g]) / (dem[g] + E.stock[g] + 1) : 0);
      E.cover[g] = dem[g] > 0 ? use / dem[g] : 0; E.stock[g] = (E.stock[g] - use) * 0.92;
    }
    E.car = hasMarket ? car : null; E.dem = dem;
    return riceIn;
  };
  // the year's accounts: each household is paid for what its people made and pays for what it used; a tenth goes to the treasury.
  // Then what was taught and explored is spent on the next discovery.
  C.close = ({ rows, deaths }) => {
    const P = E.price, inc = new Map(), sum = {}, cnt = {}, merchants = rows.filter(r => r.v.trade === 'merchant' && working(r.v)); let teach = 0, explore = 0, elders = 0, taxed = 0;
    const levy = E.levy = (S.res.mon > 1500 ? 0.02 : S.res.mon > 600 ? 0.05 : 0.08) * (C.taxRate || 1), hands = rows.filter(r => working(r.v)).length || 1, bonus = (E.car?.makers || 0) / hands;      // the council asks for less when the purse is full
    for (const r of rows) {
      const v = r.v, a = ageOf(v); if (a < 14 || !S.villagers.includes(v)) continue;
      const t = v.trade || 'farmer', sk = skillOf(v), w = r.work;
      let earn = r.food * P.rice + w * PAY[t](P);
      if (t === 'merchant' && E.car && merchants.length) earn += E.car.share / merchants.length;
      if (working(v)) earn += bonus;
      if (working(v)) { sum[t] = (sum[t] || 0) + earn; cnt[t] = (cnt[t] || 0) + 1; E.skill[v.id] = clamp(sk + (knows('guilds') ? 0.06 : 0.04) * (1 - sk) * Math.min(1, 0.3 + w / 3), 0, 1); } else elders++;
      const tax = earn * levy; S.res.mon += tax; taxed += tax; inc.set(v.home, (inc.get(v.home) || 0) + earn - tax);
      teach += v.acts?.[5] || 0; explore += v.acts?.[4] || 0;
    }
    for (const t of Object.keys(TRADES)) if (cnt[t]) E.wage[t] = (E.wage[t] ?? sum[t] / cnt[t]) * 0.5 + 0.5 * sum[t] / cnt[t];
    S.res.mon = Math.round(clamp(S.res.mon, 0, 9999));
    const needMul = done('mill') ? 0.9 : 1; let aided = 0, relief = Math.min(S.res.mon * 0.25, taxed * 0.35);      // what the common purse can spare for houses in want
    for (const b of S.buildings) {
      if (b.kind !== 'house' || !b.done) continue; const rs = residents(b); if (!rs.length) continue;
      let cost = 0; for (const v of rs) cost += (ageOf(v) < 14 ? 0.55 : 1) * P.rice * needMul + USE.cloth * E.cover.cloth * P.cloth + (working(v) ? USE.tools * E.cover.tools * P.tools : 0);
      let purse = (E.purse[b.id] || 0) + (inc.get(b.id) || 0) - cost;
      if (purse < 0 && relief > 1) { const aid = Math.min(-purse, relief); relief -= aid; S.res.mon -= aid; purse += aid; if (purse > -1) { purse = 0; aided++; } }      // the common purse helps a house through a bad year
      E.poor[b.id] = purse < 0; E.purse[b.id] = Math.round(clamp(purse, 0, 9999));
      const ease = E.poor[b.id] ? -0.03 : E.purse[b.id] / rs.length > 60 ? 0.02 : 0; if (ease) for (const v of rs) v.well = clamp(v.well + ease, 0, 1);
    }
    E.aided = aided;
    // what the common purse pays for every year: the upkeep of what the village has built, and a festival when it can afford one
    const keep = 12 * (done('workshop') + done('market') + done('school') + done('mill')) + (done('school') ? 2 * S.villagers.filter(v => ageOf(v) >= 6 && ageOf(v) < 14).length : 0);      // and the teacher's keep
    S.res.mon = Math.max(0, S.res.mon - keep); E.keep = keep;
    const n = S.villagers.length, feast = n >= 10 && S.res.mon > 300 + 9 * n; E.feast = feast ? Math.round(Math.min(S.res.mon * 0.3, 8 * n)) : 0;
    if (feast) { S.res.mon -= E.feast; for (const v of S.villagers) v.well = clamp(v.well + 0.015, 0, 1); if (!E.feastY || S.year - E.feastY >= 12) { E.feastY = S.year; chronicle('The village held a harvest festival, paid for from the common purse'); } }
    S.res.mon = Math.round(S.res.mon);
    // someone whose craft pays far less than another may leave it, while still young enough to learn
    { const open = openTrades(), best = open.slice().sort((a, b) => PAY[b](P) - PAY[a](P))[0];
      for (const v of S.villagers) if (working(v) && v.trade && v.trade !== best && ageOf(v) < 42 && PAY[best](P) > 2.2 * PAY[v.trade](P) && Math.random() < 0.1 && openTrades().includes(best)) { v.trade = best; v.role = best; E.skill[v.id] = 0.2; C.onTrade?.(v); } }
    E.leanT++; E.coldT++; if (deaths?.famine) E.leanT = 0; if (deaths?.cold > 1) E.coldT = 0;
    // what the village learned this year
    E.gain = (1.5 + 2.6 * Math.sqrt(teach + 0.5 * explore + 0.05 * elders)) * (done('school') ? 1.6 : 1) * (knows('writing') ? 1.2 : 1) * (shown('rubbings') ? 1.12 : 1) * (knows('printing') ? 1.33 : 1);      // more heads learn faster, but not in proportion
    if (!E.goal || knows(E.goal)) E.goal = nextGoal();
    if (E.goal) {
      E.insight += E.gain; const d = DISCOVERIES.find(x => x.id === E.goal);
      if (E.insight >= d.cost) { E.insight -= d.cost; E.known.push(d.id); E.goal = nextGoal(); chronicle(`The village learned ${d.name.replace(/^The /, 'the ')}: ${d.gives}`, true); C.onLearn?.(d); }
    }
    const purses = S.buildings.filter(b => b.kind === 'house' && b.done && residents(b).length).map(b => (E.purse[b.id] || 0) / residents(b).length);
    E.hist.push({ y: S.year, p: GOODS.map(g => Math.round(P[g])), mon: S.res.mon, gini: +gini(purses).toFixed(2), known: E.known.length });
    if (E.hist.length > 240) E.hist = E.hist.filter((_, i) => i % 2 === 0 || i > E.hist.length - 40);
  };
  const gini = (xs) => { const a = xs.slice().sort((x, y) => x - y), n = a.length, tot = a.reduce((s, x) => s + x, 0); if (n < 2 || tot <= 0) return 0; let acc = 0; a.forEach((x, i) => { acc += (2 * (i + 1) - n - 1) * x; }); return acc / (n * tot); };
  function nextGoal() {                                                            // the village turns to what its troubles suggest
    const open = DISCOVERIES.filter(d => !knows(d.id) && d.needs.every(knows)); if (!open.length) return null;
    const want = (d) => -d.cost / 60 + ((d.id === 'irrigation' || d.id === 'mill' || d.id === 'calendar') && E.leanT < 8 ? 2 : 0) + ((d.id === 'loom' || d.id === 'medicine') && E.coldT < 8 ? 1.5 : 0);
    return open.sort((a, b) => want(b) - want(a))[0].id;
  }
  // what could be worked out next; the player may say which, and may pay for lamp oil and paper to hurry it
  C.open = () => DISCOVERIES.filter(d => !knows(d.id) && d.needs.every(knows));
  C.steer = (id) => { if (!C.open().some(d => d.id === id) || E.goal === id) return false; E.goal = id; return true; };
  C.fund = (mon) => { const d = E.goal && DISCOVERIES.find(x => x.id === E.goal); if (!d) return 0; const n = mon / 5; E.insight = Math.min(d.cost, E.insight + n); return n; };
  C.capacity = () => 60 + 10 * Math.min(12, E.known.length);                                    // how many the valley can feed with what the village knows: births slow as it fills
  C.eraFor = (pop) => (pop >= 70 && done('school') && done('mill') && E.known.length >= 7 ? 4 : pop >= 40 && done('market') ? 3 : pop >= 26 ? 2 : pop >= 10 ? 1 : 0);
  C.eraNeeds = (era) => [null, '10 people', '26 people', '40 people and a market', '70 people, a school, a mill and seven discoveries'][era + 1] || null;
  // what the council builds once it knows how. tryBuild(kind, why) and tryUp(kind, why) are the council's own.
  C.plan = ({ B, tryBuild, tryUp, pop }) => {
    if (knows('irrigation') && B('field').length < Math.min(8, 1 + Math.floor(count('farmer') / 2)) && tryBuild('field', 'A rice field was laid out')) return true;
    if (knows('loom') && B('workshop').length < Math.min(3, 1 + Math.floor(pop / 30)) && tryBuild('workshop', 'A weaving shed was raised')) return true;
    if (knows('forge') && tryUp('workshop', 'Workshop # added a forge')) return true;
    if (knows('market') && !B('market').length && tryBuild('market', 'The village built a market hall')) return true;
    if (knows('writing') && !B('school').length && tryBuild('school', 'A schoolhouse was built')) return true;
    if (knows('mill') && !B('mill').length && tryBuild('mill', 'A water mill was built')) return true;
    if (S.era >= 3 && tryUp('market', 'The market raised its banner')) return true;
    return false;
  };
  // a household that has saved enough improves its own house (the council only has to find the timber)
  C.richHouse = () => S.buildings.filter(b => b.kind === 'house' && b.done && b.tier === 1 && (E.purse[b.id] || 0) >= 300).sort((a, b) => E.purse[b.id] - E.purse[a.id])[0] || null;
  C.paidFor = (b) => { E.purse[b.id] = Math.max(0, (E.purse[b.id] || 0) - 180); chronicle(`The house of ${clanOf(b) || 'number ' + b.num} added an upper storey from its own savings`); };

  // ---------------------------------------------------------------- families: births, marriages, deaths and what is handed on
  C.born = (c, pa, pb) => {
    const pt = [...new Set([pa?.trade, pb?.trade].filter(Boolean))];
    E.kin[c.id] = { par: [pa?.id, pb?.id].filter(Boolean), pt, ps: Math.max(pa ? skillOf(pa) : 0, pb ? skillOf(pb) : 0) };
  };
  C.nameFor = (pa, pb) => {                                                        // now and then a child is named for a grandparent who has died
    if (Math.random() > 0.22) return null;
    const gone = [pa, pb].flatMap(p => (p && E.kin[p.id]?.par) || []).map(id => E.dead[id]).filter(Boolean);
    return gone.length ? gone[(Math.random() * gone.length) | 0].name : null;
  };
  C.wed = (v, o, to) => {                                                          // each family gives the couple something to start with
    let gift = 0;
    for (const p of [v, o]) { if (to && p.home === to.id) continue; const g = Math.round(Math.min((E.purse[p.home] || 0) * 0.3, 60)); if (g > 0) { E.purse[p.home] -= g; gift += g; } }
    if (to && gift) E.purse[to.id] = (E.purse[to.id] || 0) + gift;
    return gift;
  };
  C.moved = (v, from, to) => { if (!from || !to || from === to) return; const rs = residents(from).length + 1, share = Math.round((E.purse[from.id] || 0) / Math.max(2, rs) * 0.6); E.purse[from.id] = (E.purse[from.id] || 0) - share; E.purse[to.id] = (E.purse[to.id] || 0) + share; };
  const heirOf = (v) => {
    const kids = S.parents.filter(t => t[0] === v.id).map(t => S.villagers.find(o => o.id === t[1])).filter(o => o && o !== v);
    if (kids.length) return [kids.sort((a, b) => ageOf(b) - ageOf(a))[0], 'child'];
    const par = E.kin[v.id]?.par || [], sib = S.villagers.find(o => o !== v && (E.kin[o.id]?.par || []).some(p => par.includes(p))); if (sib) return [sib, 'sibling'];
    const clan = S.villagers.filter(o => o !== v && o.clan === v.clan && ageOf(o) >= 16).sort((a, b) => ageOf(b) - ageOf(a))[0]; return clan ? [clan, 'kin'] : [null, null];
  };
  // called as a person dies (they are still in S.villagers). Returns a move for the caller to carry out, if an heir takes the house.
  C.died = (v) => {
    const k = E.kin[v.id]; E.dead[v.id] = { name: v.name, born: v.born, died: S.year, clan: v.clan, trade: v.trade, par: k?.par };
    delete E.kin[v.id]; delete E.skill[v.id];
    const ids = Object.keys(E.dead); if (ids.length > 260) for (const id of ids.sort((a, b) => E.dead[a].died - E.dead[b].died).slice(0, 60)) delete E.dead[id];
    const b = house(v.home); if (!b || residents(b).some(o => o !== v)) return null;                    // others still live there: the household goes on
    const [heir, how] = heirOf(v), left = E.purse[b.id] || 0; E.purse[b.id] = 0; E.poor[b.id] = false;
    if (!heir) { if (left) S.res.mon += left; return null; }                                           // no kin: it falls to the village
    const hb = house(heir.home); if (hb) E.purse[hb.id] = (E.purse[hb.id] || 0) + left;
    const crowded = hb && hb !== b && residents(hb).length >= 4;
    chronicle(`${heir.name} inherited ${crowded ? 'house ' + b.num : 'the savings'} of ${v.name}${left > 20 ? ` (${left} mon)` : ''}`);
    return crowded ? { heir, to: b } : null;
  };
  const person = (id) => { if (id === 'you') return { id, name: 'the wayfarer', alive: false, you: true }; const v = S.villagers.find(o => o.id === id); if (v) return { id, name: v.name, alive: true, age: ageOf(v) }; const d = E.dead[id]; return d ? { id, name: d.name, alive: false, born: d.born, died: d.died } : null; };
  // who is whose child, looked up rather than searched for: drawn up again when the list of parents has changed
  let kin0 = null, kinN = -1, KIDS = new Map(); const kidsOf = (id) => { if (kin0 !== S.parents || kinN !== S.parents.length) { kin0 = S.parents; kinN = S.parents.length; KIDS = new Map(); for (const [p, c] of S.parents) { const l = KIDS.get(p); if (l) l.push(c); else KIDS.set(p, [c]); } } return KIDS.get(id) || []; };
  C.family = (v) => {
    const par = E.kin[v.id]?.par || S.parents.filter(t => t[1] === v.id).map(t => t[0]);
    const grand = [...new Set(par.flatMap(p => E.kin[p]?.par || E.dead[p]?.par || S.parents.filter(t => t[1] === p).map(t => t[0])))];
    const kids = kidsOf(v.id), here = new Set(S.villagers.map(o => o.id));
    const sibs = [...new Set(par.flatMap(kidsOf))].filter(id => id !== v.id && here.has(id));
    const f = (ids) => ids.map(person).filter(Boolean);
    return { grand: f(grand), parents: f(par), partner: v.partner ? person(v.partner) : null, siblings: f(sibs), children: f(kids), grandchildren: f(kids.flatMap(kidsOf)) };
  };

  // ---------------------------------------------------------------- what is shown: a person's line, a household's page, the ledger, and a brief for talk
  const chips = (label, list) => (list.length ? `<div class="kin"><b>${label}</b>${list.map(p => (p.alive ? `<button class="who" data-who="${p.id}">${p.name} ${p.age}</button>` : p.you ? '<i>you</i>' : `<i>${p.name} \u2020${p.died}</i>`)).join(' ')}</div>` : '');
  const wealth = (b) => { const n = residents(b).length || 1, per = (E.purse[b.id] || 0) / n; return E.poor[b.id] ? 'going short' : per > 60 ? 'comfortable' : per > 20 ? 'getting by' : 'with little put by'; };
  C.personHTML = (v, ico) => {
    const b = house(v.home), a = ageOf(v), f = C.family(v), t = v.trade && TRADES[v.trade], k = E.kin[v.id];
    const craft = a < 14 ? (k?.pt?.length ? `Growing up in a house of ${k.pt.map(x => TRADES[x].craft).join(' and ')}` : 'Too young for a craft') : t ? `${t.name}${v.role === 'elder' ? ' (retired)' : ''}, ${SKILL(skillOf(v))} at ${t.craft}${E.wage[v.trade] && working(v) ? `, a craft that earned about ${Math.round(E.wage[v.trade])} mon last year` : ''}` : 'No craft yet';
    return `<div class="line">${ico('mon')}<span>${craft}.${b ? ` Household: house ${b.num}, ${E.purse[b.id] || 0} mon saved, ${wealth(b)}.` : ''}</span></div>` +
      chips('Grandparents', f.grand) + chips('Parents', f.parents) + chips('Partner', f.partner ? [f.partner] : []) + chips('Siblings', f.siblings) + chips('Children', f.children) + chips('Grandchildren', f.grandchildren);
  };
  C.houseHTML = (b, ico) => {
    const rs = residents(b); if (!rs.length) return '';
    const clan = clanOf(b), head = rs.slice().sort((x, y) => ageOf(y) - ageOf(x))[0], crafts = {}; for (const v of rs) if (v.trade && ageOf(v) >= 14) crafts[v.trade] = Math.max(crafts[v.trade] || 0, skillOf(v));
    const known = Object.entries(crafts).sort((x, y) => y[1] - x[1]).map(([t, s]) => `${TRADES[t].craft} (${SKILL(s)})`).join(', ');
    const gens = [['Elders', rs.filter(v => ageOf(v) > 62)], ['Adults', rs.filter(v => ageOf(v) >= 14 && ageOf(v) <= 62)], ['Children', rs.filter(v => ageOf(v) < 14)]];
    const [heir, how] = heirOf(head), outside = heir && heir.home !== b.id;
    return `<div class="line">${ico('mon')}<span><b>The house of ${clan}</b>. ${E.purse[b.id] || 0} mon saved, ${wealth(b)}. Head of the house: ${head.name}.${known ? ` Crafts: ${known}.` : ''}</span></div>` +
      gens.map(([label, list]) => chips(label, list.map(v => ({ id: v.id, name: v.name, alive: true, age: ageOf(v) })))).join('') +
      (outside ? `<div class="line">${ico('pop')}<span>If the house empties it passes to ${heir.name}, ${head.name}\u2019s ${how}.</span></div>` : '');
  };
  C.ledgerHTML = (spark) => {
    const P = E.price, H = E.hist, pop = S.villagers, tr = Object.keys(TRADES).map(t => [t, count(t)]).filter(x => x[1]);
    const goal = E.goal && DISCOVERIES.find(d => d.id === E.goal), era = S.era, next = C.eraNeeds(era);
    const tag = (g) => { const d = DEAR(P[g], g); return d ? ` <em>${d}</em>` : ''; };
    let h = `<h3>Economy</h3><dl><dt>Treasury</dt><dd>${S.res.mon} mon${E.levy ? ` \u00b7 levy ${Math.round(E.levy * 100)}% of earnings` : ''}</dd>` +
      `<dt>Prices (mon)</dt><dd>${GOODS.filter(g => g !== 'cloth' && g !== 'tools' || E.dem?.[g]).map(g => `${g} ${Math.round(P[g])}${tag(g)}`).join(' \u00b7 ')}</dd>` +
      `<dt>Crafts</dt><dd>${tr.map(([t, n]) => `${n} ${TRADES[t].name.toLowerCase()}${n === 1 ? '' : 's'}`).join(', ') || 'none yet'}</dd>` +
      (E.dem?.cloth || E.dem?.tools ? `<dt>Supplied</dt><dd>${E.dem.cloth ? `cloth ${Math.round(E.cover.cloth * 100)}%` : ''}${E.dem.cloth && E.dem.tools ? ', ' : ''}${E.dem.tools ? `tools ${Math.round(E.cover.tools * 100)}%` : ''} of what is needed</dd>` : '') +
      (E.car ? `<dt>Caravan, ${E.car.year}</dt><dd>${E.car.sold.length || E.car.bought.length ? [E.car.sold.length ? 'sold ' + E.car.sold.map(x => `${x[1]} ${x[0]}`).join(', ') + ` for ${E.car.earned} mon` : '', E.car.bought.length ? 'bought ' + E.car.bought.map(x => `${x[1]} ${x[0]}`).join(', ') + ` for ${E.car.spent} mon` : ''].filter(Boolean).join('; ') : 'nothing worth carrying'}</dd>` : '') +
      (E.keep || E.feast ? `<dt>Spent</dt><dd>${[E.keep ? `${E.keep} mon on upkeep` : '', E.feast ? `${E.feast} mon on the harvest festival` : ''].filter(Boolean).join(', ')}</dd>` : '') +
      (E.aided ? `<dt>Relief</dt><dd>the common purse helped ${E.aided} house${E.aided === 1 ? '' : 's'} last year</dd>` : '') +
      (H.length ? `<dt>Savings</dt><dd>${H[H.length - 1].gini < 0.25 ? 'evenly spread' : H[H.length - 1].gini < 0.45 ? 'unevenly spread' : 'held by a few houses'} (Gini ${H[H.length - 1].gini.toFixed(2)})</dd>` : '') + `</dl>`;
    if (H.length > 1) h += `<div class="sparks">` + GOODS.map((g, i) => (i < 3 || H.some(r => r.p[i] !== BASE[g]) ? spark(`Price of ${g}`, H.map(r => r.p[i]), v => Math.round(v) + ' mon') : '')).join('') + spark('Treasury', H.map(r => r.mon), v => Math.round(v) + ' mon') + `</div>`;
    h += `<h3>What the village knows</h3><dl><dt>Era</dt><dd>${ERAS[era]}${next ? ` \u00b7 next: ${ERAS[era + 1]} at ${next}` : ''}</dd>` +
      `<dt>Room</dt><dd>the valley can feed about ${C.capacity()} at what is known now (${pop.length} live here)</dd><dt>Discoveries</dt><dd>${E.known.length ? E.known.map(id => DISCOVERIES.find(d => d.id === id).name).join(', ') : 'none yet'}</dd>${E.road.length ? `<dt>From the road</dt><dd>${E.road.map(id => ROAD[id][0]).join(', ')}</dd>` : ''}</dl>` +
      (goal ? `<div class="traits"><div class="trait"><span>${goal.name}</span><i><u style="width:${Math.round(clamp(E.insight / goal.cost, 0, 1) * 100)}%"></u></i><b class="num">${Math.floor(E.insight)}/${goal.cost}</b></div></div><p class="note">${goal.gives} Learning comes from teaching and exploring${E.gain ? ` (about ${E.gain.toFixed(1)} a year now)` : ''}.</p>` : `<p class="note">Everything on the list has been learned.</p>`);
    if (goal) { const o = C.open().filter(d => d.id !== goal.id); h += `<div class="row learn"><button class="btn sm" data-fund="50">Give 50 mon towards it</button></div>` + (o.length ? `<p class="note">Or have them work on something else first:</p><div class="row learn">${o.map(d => `<button class="btn sm" data-steer="${d.id}" title="${d.gives}">${d.name} <span class="num">${d.cost}</span></button>`).join('')}</div>` : ''); }
    return h;
  };
  // a few plain sentences about this person's craft, household and the state of trade, for the page's conversations
  C.brief = (v) => {
    const b = house(v.home), a = ageOf(v), t = v.trade && TRADES[v.trade], P = E.price, f = C.family(v);
    const dear = GOODS.filter(g => DEAR(P[g], g)).map(g => `${g} is ${DEAR(P[g], g)}`);
    const kin = [f.parents.length && `parents ${f.parents.map(p => p.name + (p.alive ? '' : ' (dead)')).join(' and ')}`, f.children.length && `children ${f.children.map(p => p.name).join(', ')}`, f.siblings.length && `siblings ${f.siblings.map(p => p.name).join(', ')}`].filter(Boolean).join('; ');
    return `Livelihood: ${a < 14 ? 'a child' : t ? `${t.name.toLowerCase()}${v.role === 'elder' ? ', now retired' : ''}, ${SKILL(skillOf(v))} at ${t.craft}` : 'no craft yet'}.` +
      (b ? ` Household: house ${b.num}, ${residents(b).length} people, ${wealth(b)} (${E.purse[b.id] || 0} mon saved).` : '') + (kin ? ` Family: ${kin}.` : '') +
      (dear.length ? ` This year ${dear.join(', ')}.` : '') + (E.known.length ? ` The village has learned: ${E.known.map(id => DISCOVERIES.find(d => d.id === id).name).join(', ')}.` : '') +
      (E.goal ? ` People are working out ${DISCOVERIES.find(d => d.id === E.goal).name.toLowerCase()}.` : '');
  };
  C.summary = () => ({ mon: S.res.mon, price: GOODS.map(g => Math.round(E.price[g])), known: E.known.slice(), goal: E.goal, insight: +E.insight.toFixed(1), gain: +E.gain.toFixed(1), cover: [+E.cover.cloth.toFixed(2), +E.cover.tools.toFixed(2)],
    trades: Object.fromEntries(Object.keys(TRADES).map(t => [t, count(t)])), wage: Object.fromEntries(Object.entries(E.wage).map(([t, w]) => [t, Math.round(w)])), purses: Object.values(E.purse).filter(Boolean).length, dead: Object.keys(E.dead).length,
    car: E.car && { sold: E.car.sold.length, bought: E.car.bought.length, earned: E.car.earned, spent: E.car.spent }, civic: ['field', 'workshop', 'market', 'school', 'mill'].map(k => done(k)) });

  // ---------------------------------------------------------------- kept with the village
  C.save = () => {
    const alive = new Set(S.villagers.map(v => v.id)), keep = (o) => Object.fromEntries(Object.entries(o).filter(([id]) => alive.has(id)));
    return { v: 1, feastY: E.feastY, price: E.price, stock: E.stock, cover: E.cover, wage: E.wage, insight: +E.insight.toFixed(2), known: E.known, road: E.road, goal: E.goal, purse: E.purse, poor: E.poor, skill: keep(E.skill), kin: keep(E.kin), dead: E.dead, leanT: E.leanT, coldT: E.coldT, car: E.car, hist: E.hist, dem: E.dem };
  };
  C.load = (o) => { E = S.eco = fresh(); if (o && o.v === 1) Object.assign(E, o, { gain: 0 }); for (const g of GOODS) if (!(E.price[g] > 0)) E.price[g] = BASE[g]; E.road = Array.isArray(E.road) ? E.road.filter(id => ROAD[id]) : []; };
  C.reset = () => { E = S.eco = fresh(); S.res.mon = 0; };
  return C;
}
