// The village's public and private life, laid over its economy (js/society.js) and its people's minds (js/agents.js):
//   feelings       joy, grief, anger, fear and fondness, raised by what happens to a person and to those they are tied to, fading with time, and bending what they choose to do
//   ties           how each pair feel about each other, from -1 to 1: kinship, friendship, debts, quarrels, feuds
//   talk           people who meet stop and speak: news passes from one to the other, feelings rub off, ties warm or cool. What is said can be read above their heads
//   property       houses and businesses have owners. Those who own more than they live in are landlords; rent, arrears and eviction follow
//   government     its form grows with the village; once a year a law is put to everyone, and each votes from their own purse and temper
//   crime          want and anger make thieves; a watch catches some; the court fines them or locks them up
//   the dead       are remembered by name in a burial ground, and visited
//   neighbours     three other valleys, each with its own strength and temper: trade, grudges, tribute, war and peace
// It keeps everything in S.civ, saved with the village. (docs/adr/0015)
import { TRADES } from './tradekit.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (a) => a[(Math.random() * a.length) | 0], key = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
export const FEEL = ['joy', 'grief', 'anger', 'fear', 'love'];
export const FACE = { joy: 'glad', grief: 'grieving', anger: 'angry', fear: 'afraid', love: 'fond' };
const FADE = { joy: 0.020, grief: 0.009, anger: 0.014, fear: 0.022, love: 0.012 };              // a second, while you watch
export const FORMS = ['Elders\u2019 circle', 'Headman', 'Village council', 'Magistrate and council', 'Assembly of households'];
const BIZ = { workshop: ['weaving shed', 26, 150], market: ['market stalls', 34, 190], mill: ['mill', 40, 220], shop: ['store', 30, 140], ...Object.fromEntries(Object.entries(TRADES).map(([k, t]) => [k, [t.name.toLowerCase(), t.per, t.mon + 30]])) };
const VALLEYS = [['Takamine', 'on the high road'], ['Shiosaki', 'by the sea'], ['Kurotani', 'in the black gorge']];
export const LAWS = {
  taxUp: ['a higher levy', 'The levy went up: more for the common purse, less at home'], taxDown: ['a lower levy', 'The levy came down'], cap: ['a ceiling on rents', 'Rents were capped by law'], uncap: ['an end to the rent ceiling', 'The ceiling on rents was lifted'],
  relief: ['bread for the poor', 'The common purse now feeds houses in want'], watch: ['a village watch', 'A watch was sworn in'], disband: ['sending the watch home', 'The watch was sent home'], mercy: ['shorter sentences', 'Sentences were made shorter'], stern: ['harsher sentences', 'Sentences were made harsher'],
};

export function createCivic({ S, soc, agents, brain, ageOf, residents, chronicle, say }) {
  const fresh = () => ({ v: 1, own: {}, rent: {}, owe: {}, biz: {}, rel: {}, news: [], law: { tax: 1, cap: 0, relief: 0, watch: 0, term: 2 }, votes: [], jail: {}, record: [], graves: [], war: null, peace: 0, tribute: 0, wins: 0, losses: 0, nid: 1,
    near: VALLEYS.map(([name, where], i) => ({ name, where, power: 16 + i * 7, mood: 0.25 - i * 0.22, trade: false, grudge: 0 })) });
  let Z = S.civ = fresh(); const C = { FEEL }; Object.defineProperty(C, 'Z', { get: () => Z });
  const E = () => soc.E, byId = (id) => S.villagers.find(v => v.id === id), houses = () => S.buildings.filter(b => b.kind === 'house' && b.done), of = (kind) => S.buildings.filter(b => b.kind === kind && b.done), adult = (v) => ageOf(v) >= 16, home = (v) => S.buildings.find(b => b.id === v.home);
  const purse = (v) => E().purse[v.home] || 0, pay = (bid, n) => { E().purse[bid] = Math.max(0, Math.round((E().purse[bid] || 0) + n)); };

  // ---------------------------------------------------------------- feelings
  const mood = C.mood = (v) => v.mood || (v.mood = { joy: 0.15, grief: 0, anger: 0, fear: 0, love: 0.1, why: '' });
  const feel = C.feel = (v, kind, amount, why) => { const m = mood(v), tender = 0.7 + 0.6 * (v.genome?.[5] ?? 0.5); m[kind] = clamp(m[kind] + amount * tender, 0, 1); if (kind === 'grief') m.joy *= 1 - amount * 0.6; if (kind === 'joy') { m.grief *= 1 - amount * 0.3; m.anger *= 1 - amount * 0.3; } if (why && (amount > 0.1)) m.why = why; };
  const top = C.top = (v) => { const m = mood(v); let k = null, b = 0.34; for (const f of FEEL) if (m[f] > b) { b = m[f]; k = f; } return k ? [k, b] : null; };
  const bend = (v) => { const m = mood(v), b = v.bias || (v.bias = [0, 0, 0, 0, 0, 0]); b[0] = 0; b[1] = m.grief * 0.45 + m.fear * 0.4; b[2] = m.love * 0.2 + m.joy * 0.15 + m.grief * 0.2 - m.anger * 0.3; b[3] = m.anger * 0.12 - m.grief * 0.35; b[4] = m.joy * 0.12 - m.fear * 0.5; b[5] = m.love * 0.1; };      // forage, rest, company, work, explore, teach

  // ---------------------------------------------------------------- ties
  const tie = C.tie = (a, b) => { if (!a || !b || a === b) return 0; const r = Z.rel[key(a.id, b.id)]; let base = 0; if (a.partner === b.id) base = 0.7; else if (a.home === b.home) base = 0.4; else if (a.clan === b.clan) base = 0.25; if (a.friend === b.id || b.friend === a.id) base = Math.max(base, 0.45); return clamp(base + (r || 0), -1, 1); };
  const warm = C.warm = (a, b, n) => { if (!a || !b || a === b) return; const k = key(a.id, b.id); Z.rel[k] = +clamp((Z.rel[k] || 0) + n, -1.4, 1).toFixed(3); };
  const word = (t) => (t > 0.6 ? 'devoted to' : t > 0.3 ? 'close to' : t > 0.1 ? 'on good terms with' : t < -0.6 ? 'an enemy of' : t < -0.25 ? 'at odds with' : 'cool towards');
  const tiesOf = C.tiesOf = (v) => Object.entries(Z.rel).filter(([k]) => k.split('|').includes(v.id)).map(([k]) => byId(k.split('|').find(x => x !== v.id))).filter(Boolean).map(o => [o, tie(v, o)]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 5);

  // ---------------------------------------------------------------- news: what there is to talk about. s: how it feels to hear it
  const tell = C.tell = (t, s, about = [], weight = 1) => { Z.news.unshift({ i: Z.nid++, t, s, a: about, y: S.year, w: weight }); if (Z.news.length > 24) Z.news.length = 24; return Z.news[0]; };
  const heard = (v) => v.heard || (v.heard = new Set());

  // ---------------------------------------------------------------- families: births, weddings and deaths are felt by everyone tied to them
  const near = (v) => { const f = soc.family(v); return [...f.parents, ...f.children, ...f.siblings, ...(f.partner ? [f.partner] : [])].map(p => byId(p.id)).filter(Boolean); };
  const born0 = soc.born, died0 = soc.died, wed0 = soc.wed;
  soc.born = (c, a, b) => { born0(c, a, b); for (const p of [a, b]) if (p) { feel(p, 'joy', 0.7, `${c.name} was born`); feel(p, 'love', 0.5); } tell(`${a?.name || 'Someone'} has a new child, ${c.name}`, 'joy', [c.id, a?.id]); };
  soc.wed = (a, b, to) => { const g = wed0(a, b, to); feel(a, 'joy', 0.8, `married ${b.name}`); feel(b, 'joy', 0.8, `married ${a.name}`); feel(a, 'love', 0.8); feel(b, 'love', 0.8); warm(a, b, 0.3); for (const r of S.villagers) if (r !== a && r !== b && tie(r, a) > 0.55 && !r.partner && ageOf(r) > 17 && ageOf(r) < 45 && Math.random() < 0.2) { feel(r, 'anger', 0.4, `${a.name} married ${b.name}`); warm(r, b, -0.5); } tell(`${a.name} and ${b.name} are married`, 'joy', [a.id, b.id]); return g; };
  soc.died = (v) => {
    for (const r of S.villagers) if (r !== v) { const t = tie(r, v), kin = near(v).includes(r); if (kin || t > 0.3) feel(r, 'grief', kin ? 0.9 : 0.5, `lost ${v.name}`); else if (t < -0.5) feel(r, 'joy', 0.1); }
    Z.graves.push({ name: v.name, born: v.born, died: S.year, was: v.role === 'elder' ? v.trade || 'elder' : v.role, by: near(v)[0]?.name || '' }); if (Z.graves.length > 90) Z.graves.splice(0, Z.graves.length - 90); C.onGrave?.();
    tell(`${v.name} is dead, at ${ageOf(v)}`, 'grief', [v.id], 1.4); const land = Object.keys(Z.own).filter(b => Z.own[b] === v.id); const out = died0(v);
    const kids = near(v).filter(adult), heir = kids.sort((a, b) => ageOf(b) - ageOf(a))[0]; for (const b of land) if (heir) Z.own[b] = heir.id; else delete Z.own[b]; for (const b of Object.keys(Z.biz)) if (Z.biz[b].o === v.id) { if (heir) { Z.biz[b].o = heir.id; chronicle(`${heir.name} took over ${v.name}\u2019s ${Z.biz[b].n}`); } else delete Z.biz[b]; }
    for (const k of Object.keys(Z.rel)) if (k.split('|').includes(v.id)) delete Z.rel[k]; delete Z.jail[v.id]; return out;
  };

  // ---------------------------------------------------------------- property
  const owner = C.owner = (b) => byId(Z.own[b.id]) || null, landlord = (b) => { const o = owner(b); return o && o.home !== b.id ? o : null; };
  C.landlords = () => { const n = {}; for (const b of houses()) { const o = landlord(b); if (o) n[o.id] = (n[o.id] || 0) + 1; } return Object.entries(n).map(([id, k]) => [byId(id), k]).filter(x => x[0]).sort((a, b) => b[1] - a[1]); };
  function property() {
    const hs = houses(), cap = hs.length * 5, press = clamp(S.villagers.length / Math.max(1, cap), 0.3, 1.2);
    for (const b of hs) { const rs = residents(b).filter(adult); if (!(b.id in Z.own) && rs.length && purse(rs[0]) >= 40) Z.own[b.id] = rs.sort((x, y) => ageOf(y) - ageOf(x))[0].id; }      // a household that can, owns its house; the rest live in the common ones
    // a comfortable house buys a common or a poor one, to let
    const rich = hs.filter(b => purse({ home: b.id }) > 240).sort((a, b) => purse({ home: b.id }) - purse({ home: a.id }))[0], head = rich && residents(rich).filter(adult).sort((x, y) => ageOf(y) - ageOf(x))[0];
    if (head && Math.random() < 0.45) { const sale = hs.find(b => b !== rich && Z.own[b.id] !== 'you' && Z.own[b.id] !== head.id && (!owner(b) || E().poor[b.id])); if (sale) { const from = owner(sale), price = 130; pay(rich.id, -price); if (from) { pay(from.home, price); feel(from, 'grief', 0.35, 'had to sell the house'); warm(from, head, -0.25); C.wrong?.(from, head, `${head.name} bought the roof from over ${from.name}\u2019s head`, 0.10); } else S.res.mon += price; Z.own[sale.id] = head.id; chronicle(`${head.name} bought house ${sale.num} for ${price} mon${residents(sale).length ? ' and let it' : ''}`); tell(`${head.name} owns another house now`, 'anger', [head.id]); } }
    for (const b of hs) {
      const L = landlord(b), rs = residents(b); if (!L || !rs.length) { delete Z.rent[b.id]; delete Z.owe[b.id]; continue; }
      const kin = rs.some(r => near(L).includes(r)), rent = kin ? 0 : Math.min(Math.round(10 + 16 * press), Z.law.cap ? 12 : 99); Z.rent[b.id] = rent; if (!rent) continue;
      if (purse(rs[0]) >= rent) { pay(b.id, -rent); pay(L.home, rent); Z.owe[b.id] = Math.max(0, (Z.owe[b.id] || 0) - 1); if (Math.random() < 0.3) warm(rs[0], L, 0.04); }
      else {
        Z.owe[b.id] = (Z.owe[b.id] || 0) + 1; for (const r of rs.filter(adult)) { feel(r, 'fear', 0.3, `cannot pay ${L.name} the rent`); warm(r, L, -0.16); }
        if (Z.owe[b.id] >= 3 && mood(L).love < 0.5) { const to = hs.find(h => h !== b && !landlord(h) && residents(h).length + rs.length <= 6); if (to) { for (const r of rs) { C.move?.(r, to); feel(r, 'anger', 0.7, `${L.name} put them out`); warm(r, L, -0.7); } Z.owe[b.id] = 0; chronicle(`${L.name} put ${rs[0].name}\u2019s household out of house ${b.num}`); tell(`${L.name} turned ${rs[0].name} out over rent`, 'anger', [L.id, rs[0].id], 1.3); C.wrong?.(rs[0], L, `${L.name} turned ${rs[0].name} out of the house over rent`, 0.45); } }
      }
    }
    // businesses: a skilled hand with savings takes one on; it pays its keeper, and those who work there
    for (const b of S.buildings.filter(b => b.done && BIZ[b.kind])) {
      const [n, base, price] = BIZ[b.kind], z = Z.biz[b.id]; if (z && z.o === 'you') continue;      // (the wayfarer’s own: js/trades.js keeps its book)
      if (!z || !byId(z.o)) { const fit = S.villagers.filter(v => adult(v) && purse(v) >= price * 1.2 && !Z.jail[v.id] && !Object.values(Z.biz).some(x => x.o === v.id)).sort((x, y) => soc.skillOf(y) - soc.skillOf(x))[0]; if (fit && Math.random() < 0.5) { pay(fit.home, -price); S.res.mon += price; Z.biz[b.id] = { o: fit.id, n: `${n}`, y: S.year, last: 0 }; feel(fit, 'joy', 0.4, `took on the ${n}`); chronicle(`${fit.name} bought the ${n} from the village for ${price} mon`); tell(`${fit.name} runs the ${n} now`, 'joy', [fit.id]); } continue; }
      const o = byId(z.o), hands = S.villagers.filter(v => v.trade === { workshop: 'weaver', market: 'merchant', mill: 'farmer', shop: 'merchant' }[b.kind] && v !== o).slice(0, 4), take = Math.round(base * (0.35 + S.villagers.length / 38) * (0.7 + 0.6 * soc.skillOf(o)) * (Z.war ? 0.7 : 1) * (0.7 + Math.random() * 0.6) - 9); z.last = take; pay(o.home, take * (hands.length ? 0.65 : 1)); if (take > 0) for (const h of hands) pay(h.home, take * 0.35 / hands.length); z.bad = take < 0 ? (z.bad || 0) + 1 : 0; if (z.bad > 2 && purse(o) < 20) { delete Z.biz[b.id]; feel(o, 'grief', 0.5, 'lost the business'); chronicle(`${o.name}\u2019s ${n} failed, and went back to the village`); }
    }
  }

  // ---------------------------------------------------------------- government: a law a year, voted on by everyone grown
  C.form = () => FORMS[clamp(S.era + (of('hall').length ? 1 : 0), 0, 4)];
  function council() {
    if (S.villagers.filter(adult).length < 5) return; const L = Z.law, A = S.villagers.filter(v => adult(v) && !Z.jail[v.id]), tenants = houses().filter(landlord).length, thefts = Z.record.filter(r => S.year - r.y < 6).length, want = [];
    if (S.res.mon < 60 && L.tax < 1.8) want.push(['taxUp', 3]); if (S.res.mon > 600 && L.tax > 0.5) want.push(['taxDown', 2]); if (tenants > 1 && !L.cap) want.push(['cap', tenants]); if (L.cap && tenants < 2) want.push(['uncap', 1]); if (!L.relief && Object.values(E().poor).filter(Boolean).length > 1) want.push(['relief', 3]);
    if (!L.watch && (thefts > 1 || Z.war || Z.near.some(n => n.mood < -0.4))) want.push(['watch', Z.war ? 6 : 3]); if (L.watch && !Z.war && !thefts && S.res.mon < 80) want.push(['disband', 1]); if (thefts > 3 && L.term < 4) want.push(['stern', 2]); if (L.term > 1 && Object.keys(Z.jail).length > 2) want.push(['mercy', 2]);
    if (!want.length || Math.random() < 0.35) return; const id = want.sort((a, b) => b[1] + Math.random() * 2 - a[1] - Math.random() * 2)[0][0];
    const lean = (v) => { const rich = purse(v) > 120, poor = E().poor[v.home], own = Object.values(Z.own).filter(o => o === v.id).length > 1, m = mood(v); return { taxUp: (poor ? 0.4 : rich ? -0.5 : -0.05) + 0.15, taxDown: rich ? 0.5 : 0.1, cap: own ? -0.9 : landlord(home(v) || {}) ? 0.8 : 0.1, uncap: own ? 0.8 : 0, relief: poor ? 0.8 : rich ? -0.2 : 0.2, watch: 0.15 + m.fear * 0.8 + (rich ? 0.3 : 0), disband: -m.fear, mercy: Object.keys(Z.jail).some(j => tie(v, byId(j)) > 0.3) ? 0.9 : 0, stern: m.anger * 0.5 + (rich ? 0.3 : -0.1) }[id] || 0; };
    const lead = agents.leaderOf(); let yes = 0; for (const v of A) if (lean(v) + (lead ? tie(v, lead) * 0.2 * Math.sign(lean(lead) || 1) : 0) + (Math.random() - 0.5) * 0.5 > 0) yes++; const no = A.length - yes, won = yes > no; Z.votes.unshift({ y: S.year, id, yes, no, won }); Z.votes.length = Math.min(Z.votes.length, 8);
    if (won) { ({ taxUp: () => { L.tax = +(L.tax + 0.3).toFixed(2); }, taxDown: () => { L.tax = +(L.tax - 0.25).toFixed(2); }, cap: () => { L.cap = 1; }, uncap: () => { L.cap = 0; }, relief: () => { L.relief = 1; }, watch: () => { L.watch = 1; }, disband: () => { L.watch = 0; }, mercy: () => { L.term--; }, stern: () => { L.term++; } })[id](); chronicle(`${LAWS[id][1]} (${yes} for, ${no} against)`); } else chronicle(`${LAWS[id][0][0].toUpperCase() + LAWS[id][0].slice(1)} was voted down, ${no} to ${yes}`);
    tell(won ? `They voted for ${LAWS[id][0]}` : `${LAWS[id][0]} was voted down`, won ? 'joy' : 'anger', []); for (const v of A) if (Math.abs(lean(v)) > 0.4) feel(v, (lean(v) > 0) === won ? 'joy' : 'anger', 0.25, won ? `the vote for ${LAWS[id][0]}` : `the vote against ${LAWS[id][0]}`);
  }

  // ---------------------------------------------------------------- crime and the lock-up
  function justice() {
    for (const id of Object.keys(Z.jail)) if (S.year >= Z.jail[id].till) { const v = byId(id); delete Z.jail[id]; if (v) { feel(v, 'joy', 0.4, 'is free again'); chronicle(`${v.name} was let out of the lock-up`); } }
    const watch = (Z.law.watch ? 0.22 : 0) + (of('post').length ? 0.18 : 0);
    for (const v of S.villagers) {
      if (!adult(v) || Z.jail[v.id] || S.villagers.length < 8) continue; const m = mood(v), p = 0.004 + (E().poor[v.home] ? 0.05 : 0) + m.anger * 0.05 - (v.policy?.caution || 0.5) * 0.012 - watch * 0.03; if (Math.random() > p) continue;
      const mark = houses().filter(b => b.id !== v.home && purse({ home: b.id }) > 30).sort((a, b) => purse({ home: b.id }) - purse({ home: a.id }))[(Math.random() * 3) | 0]; if (!mark) continue; const take = Math.round(Math.min(60, purse({ home: mark.id }) * 0.25)), who = residents(mark).find(adult); if (!who) continue;
      pay(mark.id, -take); feel(who, 'anger', 0.5, 'was robbed'); const caught = Math.random() < 0.42 + watch * 1.4;
      if (!caught) { pay(v.home, take); feel(v, 'fear', 0.3, 'has something to hide'); chronicle(`Someone broke into house ${mark.num} and took ${take} mon`); tell(`House ${mark.num} was robbed, and nobody knows who did it`, 'fear', [who.id], 1.3); continue; }
      pay(mark.id, take); warm(who, v, -0.7); C.wrong?.(who, v, `${v.name} robbed ${who.name}`, 0.10); Z.record.unshift({ y: S.year, n: v.name, what: `stole ${take} mon from ${who.name}` }); Z.record.length = Math.min(Z.record.length, 12);
      if (of('jail').length) { Z.jail[v.id] = { till: S.year + Z.law.term, why: 'theft' }; feel(v, 'grief', 0.6, 'is locked up'); for (const k of near(v)) feel(k, 'grief', 0.4, `${v.name} is locked up`); chronicle(`${v.name} was caught stealing from ${who.name} and locked up for ${Z.law.term} year${Z.law.term > 1 ? 's' : ''}`); tell(`${v.name} is in the lock-up for theft`, 'fear', [v.id], 1.3); }
      else { const f = Math.min(purse(v), take); pay(v.home, -f); pay(mark.id, f); chronicle(`${v.name} was caught stealing from ${who.name} and made to give it back`); tell(`${v.name} was caught stealing`, 'anger', [v.id]); }
    }
  }
  soc.civicUnlocked = (kind) => S.buildings.some(b => b.kind === kind) || (kind === 'shop' ? S.era >= 1 : kind === 'grave' ? Z.graves.length > 0 : kind === 'post' ? soc.knows('watch') : soc.knows('law'));
  C.jailed = (v) => !!Z.jail[v.id];

  // ---------------------------------------------------------------- the valleys next door
  C.strength = () => Math.round(S.villagers.filter(v => ageOf(v) >= 17 && ageOf(v) < 55 && !Z.jail[v.id]).length * (Z.law.watch ? 1 : 0.55) * (1 + 0.35 * (E().cover.tools || 0)) + of('post').length * 6 + of('tower').length * 4 + (Z.help || 0));
  function neighbours(deaths) {
    const wealth = S.res.mon / 400 + Object.values(E().purse).reduce((a, b) => a + b, 0) / 2500, mine = C.strength();
    for (const n of Z.near) {
      n.power = Math.max(8, Math.round((n.power + (12 + mine * (0.75 + 0.25 * Z.near.indexOf(n)) - n.power) * 0.07) * (1 + (Math.random() - 0.5) * 0.12)));      // the other valleys grow too, about as fast as this one
      n.mood = clamp(n.mood + (Math.random() - 0.5) * 0.22 - Math.min(0.05, wealth * 0.02) + (n.trade ? 0.05 : 0) - n.grudge * 0.05, -1, 1); n.grudge = Math.max(0, n.grudge - 0.08);
      if (!n.trade && n.mood > 0.35 && of('market').length && Math.random() < 0.3) { n.trade = true; chronicle(`A trade road was agreed with ${n.name}`, S.speed <= 4); tell(`Traders from ${n.name} will come now`, 'joy'); }
      if (n.trade && n.mood < -0.15) { n.trade = false; chronicle(`${n.name} closed its road to our traders`); }
      if (n.trade) S.res.mon += 8;
    }
    if (!Z.war) { const foe = Z.near.filter(n => n.mood < -0.5).sort((a, b) => a.mood - b.mood)[0]; if (foe && S.villagers.length >= 14 && S.year - (Z.peace || 0) > 7 && Math.random() < 0.3) { Z.war = { n: foe.name, y: S.year, score: 0 }; Z.help = 0; chronicle(`War: ${foe.name} has sent its men over the pass`, true); tell(`${foe.name} is marching on us`, 'fear', [], 2); for (const v of S.villagers) feel(v, 'fear', 0.6, `the war with ${foe.name}`); C.onWar?.(foe); } return; }
    const n = Z.near.find(x => x.name === Z.war.n), roll = (mine + 6) * (0.7 + Math.random() * 0.6) - n.power * (0.7 + Math.random() * 0.6); Z.war.score += Math.sign(roll); Z.help = Math.max(0, (Z.help || 0) - 4);
    if (roll < 0) { const loot = Math.round(Math.min(S.res.rice * 0.2, 40)); S.res.rice -= loot; const men = S.villagers.filter(v => ageOf(v) >= 17 && ageOf(v) < 55 && !Z.jail[v.id]); let lost = 0; for (let k = 0; k < Math.min(3, Math.ceil(men.length * 0.07)); k++) if (Math.random() < 0.6 && men.length) { const v = men.splice((Math.random() * men.length) | 0, 1)[0]; deaths.push(v); lost++; Z.war.fell = (Z.war.fell || 0) + 1; } chronicle(`${n.name} raided the valley and took ${loot} rice${lost ? `; ${lost} of ours fell` : ''}`, S.speed <= 4); }
    else { n.power = Math.max(8, n.power - 4); chronicle(`${n.name} was driven back from the bridge`, S.speed <= 4); for (const v of S.villagers) feel(v, 'joy', 0.25, 'the raiders were driven off'); }
    if (Math.abs(Z.war.score) >= 2 || S.year - Z.war.y >= 4) {
      const won = Z.war.score > 0, draw = Z.war.score === 0; Z.peace = S.year; n.mood = won ? -0.1 : 0.05; n.grudge = won ? 0.6 : 0.1; if (won) { Z.wins++; S.res.mon += 60; } else if (!draw) { Z.losses++; const t = Math.min(S.res.mon, 70); S.res.mon -= t; } chronicle(won ? `Peace: ${n.name} gave up the war and paid 60 mon` : draw ? `Peace: neither side could win, and ${n.name} went home` : `Peace was bought from ${n.name}`, true); tell(won ? `We beat ${n.name}!` : `The war with ${n.name} is over`, 'joy', [], 1.6); for (const v of S.villagers) { mood(v).fear *= 0.3; feel(v, 'joy', won ? 0.6 : 0.3, 'the war is over'); } C.event?.('war', { foe: n.name, n: Z.war.fell || 0, won }); Z.war = null;
    }
  }

  // the year. Returns those who fell, for the caller to bury
  C.year = () => {
    const fallen = []; soc.taxRate = Z.law.tax; if (Z.law.relief) for (const b of houses()) if (E().poor[b.id] && S.res.mon > 20) { S.res.mon -= 8; pay(b.id, 8); for (const r of residents(b)) feel(r, 'love', 0.1); }
    property(); justice(); council(); neighbours(fallen);
    for (const v of S.villagers) {                                         // a year of living with each other
      const m = mood(v); if (E().poor[v.home]) feel(v, 'fear', 0.15, 'money is short'); else if (purse(v) > 200) feel(v, 'joy', 0.08); if (E().feast) feel(v, 'joy', 0.3, 'the harvest festival'); v.well = clamp(v.well + (m.joy + m.love) * 0.03 - (m.grief + m.fear + m.anger) * 0.035, 0, 1);
      const o = pick(S.villagers); if (o !== v && adult(v) && adult(o)) { const like = 1 - Math.abs(v.genome[5] - o.genome[5]) - Math.abs((v.policy?.caution || 0.5) - (o.policy?.caution || 0.5)); const d = (like - 0.45) * 0.16 - m.anger * 0.2; warm(v, o, d); if (tie(v, o) < -0.55 && Math.random() < 0.25) { feel(v, 'anger', 0.4, `the quarrel with ${o.name}`); feel(o, 'anger', 0.4, `the quarrel with ${v.name}`); chronicle(`${v.name} and ${o.name} came to blows`); C.wrong?.(v, o, `${v.name} and ${o.name} came to blows ${pick(['over a fence', 'at the well', 'over a debt', 'about the water', 'over a goat', 'at a funeral', 'about a boundary stone'])}`, 0.30); tell(`${v.name} and ${o.name} have fallen out badly`, 'anger', [v.id, o.id]); } }
      if (S.speed > 4) for (const f of FEEL) m[f] *= 0.6;
    }
    for (const k of Object.keys(Z.rel)) { Z.rel[k] = +(Z.rel[k] * 0.97).toFixed(3); if (Math.abs(Z.rel[k]) < 0.02) delete Z.rel[k]; } return fallen;
  };
  // the council also builds what public life needs
  const plan0 = soc.plan; soc.plan = (o) => {
    const { B, tryBuild, pop } = o; if (Z.graves.length && !B('grave').length && tryBuild('grave', 'A burial ground was laid out')) return true;
    if (S.era >= 1 && !B('shop').length && pop >= 10 && tryBuild('shop', 'A general store opened')) return true; { const have = Object.keys(TRADES).filter(k => B(k).length), n = have.length; if (n && n < 9 && pop >= 8 + n * 4 && Math.random() < 0.3) { const k = pick(Object.keys(TRADES).filter(k => !have.includes(k))); if (tryBuild(k, `The village put up a ${TRADES[k].name.toLowerCase()}`)) return true; } } if (soc.knows('law')) { if (!B('hall').length && pop >= 14 && tryBuild('hall', 'A council hall was raised')) return true; if (!B('jail').length && Z.record.length && tryBuild('jail', 'A lock-up was built')) return true; }
    if ((Z.war || Z.law.watch) && soc.knows('watch') && !B('post').length && tryBuild('post', 'A guard post was built')) return true; return plan0(o);
  };

  // ---------------------------------------------------------------- talk. People who come near each other and have time stop, and speak in turns
  const LINES = {
    greet: ['Morning, {b}.', '{b}! There you are.', 'Sit a moment, {b}.', 'Have you eaten, {b}?', 'You look well, {b}.'], cold: ['Oh. It is you.', 'I have nothing to say to you, {b}.', 'Mind your own fence, {b}.', 'I have not forgotten, {b}.'], coldback: ['Then say nothing.', 'Nor have I.', 'Suit yourself.', 'Off with you, then.'],
    news: ['Have you heard? {n}.', '{n}. I had it from the well.', 'They are saying it all over: {n}.'], joy: ['Well, that is good to hear!', 'About time.', 'We should bring them something.'], grief: ['Oh, no.', 'I will light a stick of incense.', 'Too soon. Far too soon.'], anger: ['It is not right.', 'Someone ought to say so aloud.', 'And they let it pass?'], fear: ['Do not say it so loudly.', 'Bar your door tonight.', 'What will we do?'], love: ['Bless them both.', 'I am glad for them.'],
    mine: { joy: ['I could sing. {w}, you know.', 'Best year I remember: {w}.'], grief: ['I keep thinking of it. I {w}.', 'The house is quiet since I {w}.'], anger: ['I am sick of it, {b}. {w}!', 'Do not tell me to be calm. {w}.'], fear: ['I cannot sleep for it. {w}.', 'Tell no one, but {w}.'], love: ['Is it not a fine thing, to have someone?'] },
    care: ['Come and eat with us tonight.', 'I am here, if you want me.', 'It will ease. It does.'], glad: ['Ha! Good for you.', 'You have earned it.'], rent: ['{l} wants {r} mon again this year.', 'Rent, rent, rent. {l} sleeps well enough.'], rentback: ['Half the lane owes {l}.', 'Speak up when they vote, then.'], small: ['The rice is late.', 'My knees say rain.', 'That wayfarer never sits down.', 'Did you see the blossom on the bank?', 'The river is loud tonight.'], smallback: ['It always is.', 'Mm. So it is.', 'You said that yesterday.', 'I like it so.'], love2: ['Walk with me a little.', 'I saved you the sweet one.', 'You have flour on your nose.'], love2back: ['You always say that.', 'Give it here, then.', 'Leave it. It suits me.'],
  };
  const fill = (t, a, b, x = {}) => t.replace('{b}', b.name).replace('{n}', x.n || '').replace('{w}', x.w || '').replace('{l}', x.l || '').replace('{r}', x.r || ''), cap = (t) => t[0].toUpperCase() + t.slice(1);
  function script(a, b) {                                                  // what these two have to say to each other: [who, line], and what comes of it
    const t = tie(a, b), out = [], m = mood(a), tp = top(a), after = [];
    if (t < -0.25) { out.push([a, fill(pick(LINES.cold), a, b)], [b, fill(pick(LINES.coldback), b, a)]); after.push(() => { warm(a, b, -0.05); feel(a, 'anger', 0.12); feel(b, 'anger', 0.12); }); return [out, after]; }
    if (a.partner === b.id && Math.random() < 0.5) { out.push([a, pick(LINES.love2)], [b, pick(LINES.love2back)]); after.push(() => { feel(a, 'love', 0.2); feel(b, 'love', 0.2); }); return [out, after]; }
    out.push([a, (Math.random() < 0.6 && C.greetOf?.(a, b)) || fill(pick(LINES.greet), a, b)]); const news = Z.news.find(n => !n.a.includes(b.id) && (heard(a).has(n.i) || n.a.includes(a.id) || Math.random() < 0.3) && !heard(b).has(n.i) && S.year - n.y < 6), L = home(a) && landlord(home(a));
    if (tp && m.why && Math.random() < 0.55) { out.push([a, cap(fill(pick(LINES.mine[tp[0]]), a, b, { w: m.why }))], [b, pick(tp[0] === 'joy' || tp[0] === 'love' ? LINES.glad : LINES.care)]); after.push(() => { warm(a, b, 0.09); m[tp[0]] *= tp[0] === 'joy' ? 1 : 0.72; feel(b, tp[0], 0.10); }); }
    else if (news) { out.push([a, cap(fill(pick(LINES.news), a, b, { n: news.t }))], [b, pick(LINES[news.s] || LINES.smallback)]); after.push(() => { heard(b).add(news.i); heard(a).add(news.i); feel(b, news.s, 0.16 * news.w); warm(a, b, 0.05); for (const id of news.a) { const o = byId(id); if (o && news.s === 'anger') warm(b, o, -0.05); } }); }
    else if (L && L !== b && Z.rent[a.home] && Math.random() < 0.5) { out.push([a, fill(pick(LINES.rent), a, b, { l: L.name, r: Z.rent[a.home] })], [b, fill(pick(LINES.rentback), b, a, { l: L.name })]); after.push(() => { warm(b, L, -0.04); warm(a, b, 0.05); }); }
    else if (Math.random() < 0.5 && C.lore?.(a, b, out)) after.push(() => warm(a, b, 0.05));
    else { out.push([a, pick(LINES.small)], [b, pick(LINES.smallback)]); after.push(() => warm(a, b, 0.04)); } return [out, after];
  }
  let scan = 0; C.pairs = [];
  // every frame: feelings fade, talk goes on, and new talk begins
  C.live = (dt, free) => {
    const f = Math.min(dt, 0.3); for (const v of S.villagers) { const m = mood(v); for (const k of FEEL) if (m[k] > (k === 'joy' ? 0.12 : k === 'love' ? 0.08 : 0)) m[k] = Math.max(0, m[k] - FADE[k] * f * 0.25); v.chatT = Math.max(0, (v.chatT || 0) - f); bend(v); }
    for (const p of C.pairs.slice()) { p.t -= f; const [who] = p.lines[p.i] || []; for (const v of [p.a, p.b]) if (!S.villagers.includes(v) || v.hold > 0) p.t = -99; if (p.t <= -50) { C.pairs.splice(C.pairs.indexOf(p), 1); p.a.chat = p.b.chat = null; continue; } p.a.wait = Math.max(p.a.wait || 0, 1); p.b.wait = Math.max(p.b.wait || 0, 1); p.a.yaw = Math.atan2(p.b.x - p.a.x, p.b.z - p.a.z); p.b.yaw = p.a.yaw + Math.PI;
      if (p.t <= 0) { p.i++; if (p.i >= p.lines.length) { for (const g of p.after) g(); C.pairs.splice(C.pairs.indexOf(p), 1); p.a.chat = p.b.chat = null; p.a.chatT = p.b.chatT = 9 + Math.random() * 12; for (const v of [p.a, p.b]) { v.needs.social = clamp(v.needs.social - 0.25, 0, 1); v.wait = 0.3 + Math.random(); } continue; } p.t = 1.6 + p.lines[p.i][1].length * 0.055; } const [sp, line] = p.lines[p.i]; p.a.chat = { line: sp === p.a ? line : null }; p.b.chat = { line: sp === p.b ? line : null }; }
    if ((scan -= f) > 0) return; scan = 0.6; if (S.nightF > 0.85 || C.pairs.length > 8) return;
    for (const a of S.villagers) { if (a.chat || a.chatT > 0 || !free(a) || ageOf(a) < 6 || Z.jail[a.id]) continue; const b = S.villagers.find(o => o !== a && !o.chat && !(o.chatT > 0) && free(o) && ageOf(o) >= 6 && !Z.jail[o.id] && Math.hypot(o.x - a.x, o.z - a.z) < 2.6 && Math.hypot(o.x - a.x, o.z - a.z) > 0.5); if (!b) continue; const [lines, after] = script(a, b); C.pairs.push({ a, b, lines, after, i: 0, t: 1.6 + lines[0][1].length * 0.055 }); break; }
  };
  // where a feeling takes someone: to the graves, or to the lock-up if they are in it
  C.placeFor = (v) => { if (Z.jail[v.id]) return of('jail')[0] || null; if (mood(v).grief > 0.45 && Math.random() < 0.4) return of('grave')[0] || null; const z = Object.entries(Z.biz).find(([, b]) => b.o === v.id); if (z && Math.random() < 0.35) return S.buildings.find(b => b.id === z[0]) || null; return null; };

  // ---------------------------------------------------------------- what is shown, and what is told to the page's conversations
  const who = (v) => `<button class="who" data-who="${v.id}">${v.name}</button>`;
  C.personHTML = (v, ico) => {
    const m = mood(v), t = tiesOf(v), own = houses().filter(b => Z.own[b.id] === v.id && b.id !== v.home), z = Object.values(Z.biz).filter(b => b.o === v.id), L = home(v) && landlord(home(v));
    return `<div class="traits" style="margin-top:8px">${FEEL.map(f => `<div class="trait need"><span>${{ joy: 'Joy', grief: 'Grief', anger: 'Anger', fear: 'Fear', love: 'Fondness' }[f]}</span><i><u style="width:${Math.round(m[f] * 100)}%"></u></i></div>`).join('')}</div>` + (top(v) && m.why ? `<div class="line">${ico('star')}<span>${cap(FACE[top(v)[0]])}: ${m.why}.</span></div>` : '') +
      (Z.jail[v.id] ? `<div class="line bad">${ico('jail')}<span>In the lock-up for ${Z.jail[v.id].why} until ${Z.jail[v.id].till}.</span></div>` : '') + (own.length ? `<div class="line">${ico('house')}<span>Landlord of ${own.length} house${own.length > 1 ? 's' : ''}.</span></div>` : L ? `<div class="line">${ico('house')}<span>Rents from ${who(L)}${Z.rent[v.home] ? ` for ${Z.rent[v.home]} mon a year` : ''}${Z.owe[v.home] ? `, ${Z.owe[v.home]} year${Z.owe[v.home] > 1 ? 's' : ''} behind` : ''}.</span></div>` : '') + (z.length ? `<div class="line">${ico('shop')}<span>Keeps the ${z.map(b => b.n).join(' and the ')}.</span></div>` : '') +
      (t.length ? `<div class="kin"><b>Ties</b>${t.map(([o, k]) => `<span>${word(k)} ${who(o)}</span>`).join(' ')}</div>` : '');
  };
  C.houseHTML = (b, ico) => { const o = owner(b), z = Z.biz[b.id]; if (z) { if (z.o === 'you') return `<div class="line">${ico('shop')}<span>It is yours. Yesterday: ${z.last} mon.</span></div>`; const k = byId(z.o); return k ? `<div class="line">${ico('shop')}<span>Kept by ${who(k)} since ${z.y}. Last year: ${z.last} mon.</span></div>` : ''; } if (b.kind === 'jail') { const L = Object.keys(Z.jail).map(byId).filter(Boolean); return `<div class="line">${ico('jail')}<span>${L.length ? 'Held here: ' + L.map(who).join(' ') : 'Nobody is held here.'}</span></div>`; } if (b.kind === 'grave') return `<div class="line">${ico('grave')}<span>${Z.graves.length} remembered here.</span></div>`; if (b.kind === 'hall') return `<div class="line">${ico('hall')}<span>${C.form()}. ${agents.leaderOf() ? 'Led by ' + who(agents.leaderOf()) + '.' : ''}</span></div>`;
    return b.kind !== 'house' ? '' : `<div class="line">${ico('house')}<span>${o ? (o.home === b.id ? `Owned by ${who(o)}, who lives here.` : `Owned by ${who(o)} and let${Z.rent[b.id] ? ` for ${Z.rent[b.id]} mon a year` : ''}.`) : Z.own[b.id] === 'you' ? 'Yours, and let.' : 'One of the common houses.'}</span></div>`; };
  C.ledgerHTML = () => {
    const L = Z.law, lead = agents.leaderOf(), lords = C.landlords(), bz = Object.entries(Z.biz).map(([id, z]) => [z, byId(z.o), S.buildings.find(b => b.id === id)]).filter(x => x[1] && x[2]), v = Z.votes[0], held = Object.keys(Z.jail).map(byId).filter(Boolean);
    return `<h3>Government</h3><dl><dt>Form</dt><dd>${C.form()}${lead ? `, led by ${lead.name}` : ''}</dd><dt>Laws</dt><dd>levy \u00d7${L.tax.toFixed(2)}${L.cap ? ', rents capped at 12 mon' : ''}${L.relief ? ', relief for the poor' : ''}${L.watch ? ', a village watch' : ''}, theft: ${L.term} year${L.term > 1 ? 's' : ''}</dd>${v ? `<dt>Last vote</dt><dd>${v.y}: ${LAWS[v.id][0]}, ${v.won ? 'passed' : 'failed'} ${v.yes} to ${v.no}</dd>` : ''}<dt>Lock-up</dt><dd>${held.length ? held.map(x => x.name).join(', ') : 'empty'}</dd></dl>` +
      `<h3>Property</h3><dl><dt>Landlords</dt><dd>${lords.length ? lords.map(([o, n]) => `${o.name} (${n})`).join(', ') : 'none'}</dd><dt>Businesses</dt><dd>${bz.length ? bz.map(([z, o]) => `${o.name}: ${z.n}, ${z.last} mon`).join('; ') : 'all in common'}</dd></dl>` +
      `<h3>Neighbours</h3><dl>${Z.near.map(n => `<dt>${n.name}</dt><dd>${Z.war?.n === n.name ? 'at war with us' : n.trade ? 'trading with us' : n.mood > 0.2 ? 'friendly' : n.mood < -0.35 ? 'hostile' : 'wary'}, strength ${n.power}</dd>`).join('')}<dt>Our strength</dt><dd>${C.strength()}${Z.wins + Z.losses ? ` \u00b7 wars won ${Z.wins}, lost ${Z.losses}` : ''}</dd></dl>`;
  };
  C.brief = (v) => {
    const m = mood(v), tp = top(v), t = tiesOf(v), L = home(v) && landlord(home(v)), z = Object.values(Z.biz).filter(b => b.o === v.id), own = houses().filter(b => Z.own[b.id] === v.id && b.id !== v.home).length, n = Z.news.filter(x => heard(v).has(x.i) || x.a.includes(v.id)).slice(0, 3);
    return `${v.name} feels ${tp ? `${FACE[tp[0]]} (${m.why || 'no one reason'})` : 'steady'}.${t.length ? ` Ties: ${t.map(([o, k]) => `${word(k)} ${o.name}`).join(', ')}.` : ''}${L ? ` Rents from ${L.name}${Z.owe[v.home] ? ' and is behind with it' : ''}.` : ''}${own ? ` Is a landlord with ${own} house${own > 1 ? 's' : ''} let.` : ''}${z.length ? ` Keeps the ${z.map(b => b.n).join(' and ')}.` : ''}${Z.jail[v.id] ? ' Is locked up for theft.' : ''}` +
      `${n.length ? ` Has heard: ${n.map(x => x.t).join('; ')}.` : ''} The village is run by ${/^A/.test(C.form()) ? 'an' : 'a'} ${C.form().toLowerCase()}${Z.votes[0] ? `; the last vote was on ${LAWS[Z.votes[0].id][0]} and it ${Z.votes[0].won ? 'passed' : 'failed'}` : ''}.${Z.war ? ` The village is at war with ${Z.war.n}.` : ''}`;
  };
  C.summary = () => ({ form: C.form(), law: { ...Z.law }, votes: Z.votes.length, landlords: C.landlords().length, biz: Object.keys(Z.biz).length, jail: Object.keys(Z.jail).length, crimes: Z.record.length, graves: Z.graves.length, war: Z.war?.n || null, wins: Z.wins, losses: Z.losses, news: Z.news.length, ties: Object.keys(Z.rel).length });
  C.save = () => ({ ...Z, moods: Object.fromEntries(S.villagers.filter(v => v.mood).map(v => [v.id, [...FEEL.map(f => +v.mood[f].toFixed(2)), v.mood.why]])) });
  C.load = (o) => { Z = S.civ = fresh(); if (o && o.v === 1) { for (const k of Object.keys(Z)) if (o[k] != null && typeof o[k] === typeof Z[k]) Z[k] = k === 'law' ? { ...Z.law, ...o.law } : o[k]; Z.war = o.war || null; for (const v of S.villagers) { const m = o.moods?.[v.id]; if (m) { mood(v); FEEL.forEach((f, i) => { v.mood[f] = +m[i] || 0; }); v.mood.why = typeof m[5] === 'string' ? m[5] : ''; } } } soc.taxRate = Z.law.tax; };
  C.reset = () => { Z = S.civ = fresh(); }; return C;
}
