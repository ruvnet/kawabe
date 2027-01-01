// A village that writes its own history (docs/adr/0080). What happens is kept twice: as it was (the record), and as it is told (in people). The record never changes. The telling does.
//   an event     what, when, who, how many, where. It comes from what truly happened in this valley: a winter, a war, a feud, a wedding, a knack found or lost, something the wayfarer did
//   who knows    those who saw it; then those who were told. Whoever heard it from somebody who was not there may have heard it a little wrong, and passes that on: a number grows, the teller's own
//                grandfather turns out to have done it, somebody is blamed, a white fox comes into it. So two houses may tell one thing two ways
//   a legend     once nobody living saw it and enough people still tell it, it is a legend. The village puts up a stone where it happened, and the wayfarer may be asked about it (js/legends.js)
//   forgotten    when nobody tells it any more it is gone from people; if the village could write, it is still in the hall's book
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), cap = (t) => t[0].toUpperCase() + t.slice(1);
const list = (a) => (a.length < 2 ? a[0] || 'somebody' : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const NUM = ['no one', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], num = (n) => NUM[n] || (n > 200 ? 'hundreds' : String(n));
const DEED = { frost: ['burned the floorboards to keep the children warm', 'went from door to door with hot stones', 'walked across the frozen river for help', 'gave away every quilt in the house'], famine: ['shared the last rice with every house', 'opened the storehouse without asking the council', 'found acorns on the hill', 'went over the pass and came back with a sack'], war: ['held the bridge alone', 'followed the raiders over the pass', 'rang the alarm until the rope broke', 'stood in the ford with a rake'] };
const FOX = ['a white fox showed the way', 'the river ran backward for an hour', 'a bell was heard where there is no bell', 'crows stood in a ring and watched', 'the snow fell red', 'somebody with no face stood by', 'the dead were seen at the windows', 'a light went before them'];
// titles: the first of a kind takes the first name, and so on
const TITLES = { frost: ['the Long Frost', 'the White Winter', 'the Winter of Burned Floors', 'the Iron Winter', 'the Silent Snow'], famine: ['the Hungry Year', 'the Year of Empty Bowls', 'the Bark Winter', 'the Lean Harvest'], fire: ['the Great Fire', 'the Night of Sparks', 'the Second Fire'] };
const WARS = ['the War of the Ford', 'the Rope War', 'the War at the Bridge', 'the Barley War', 'the War in the Rain', 'the Nine Days', 'the War of the Two Passes', 'the Lantern War', 'the War of Broken Gates', 'the Crow War', 'the War before the Snow', 'the Salt War', 'the War of the Burned Mill', 'the Red Sash War', 'the War that Stopped for Harvest', 'the Drum War'];
// how it is told. f: who (names), n, deed, why, foe, way, house
const SAY = {
  founding: (f) => `${list(f.who)} built the first house by the road`,
  frost: (f) => `${num(f.n)} ${f.n === 1 ? 'was' : 'were'} lost to the cold${f.hero ? `, and ${f.hero} ${f.deed}` : ''}`,
  famine: (f) => `the harvest failed and ${num(f.n)} died${f.hero ? `, and ${f.hero} ${f.deed}` : ''}`,
  war: (f) => `${f.foe} came over the pass, ${f.n ? `${num(f.n)} of ours fell` : 'none of ours fell'}${f.hero ? `, and ${f.hero} ${f.deed}` : ''}; ${f.won ? 'they were driven out' : 'peace had to be bought'}`,
  feud: (f) => `the houses of ${f.houses[0]} and ${f.houses[1]} became enemies, because ${f.why}`,
  peace: (f) => `the houses of ${f.houses[0]} and ${f.houses[1]} laid down their quarrel${f.hero ? `, and ${f.hero} stood between them` : ''}`,
  wedding: (f) => `${list(f.who)} married, and the feud of ${f.houses[0]} and ${f.houses[1]} ended with it`,
  found: (f) => `${f.hero} ${f.again ? 'found again' : 'hit upon'} ${f.way}, and nobody was ever without it since`,
  lost: (f) => `${f.hero} died, and ${f.way} died too`,
  fire: (f) => `${f.n > 1 ? `${num(f.n)} roofs` : 'a house'} burned in one night${f.hero ? `, and it was ${f.hero} who set it` : ''}`,
  murder: (f) => `${f.hero} killed ${f.who[0]}`,
  shrine: (f) => `${f.hero} woke the ${f.what} Shrine, and the season came home`,
  bell: (f) => `${f.hero} crossed the ice and rang the Year Bell, and the year turned again`,
  oni: (f) => `${f.hero} fought the Oni, and then wept for it`,
  rescue: (f) => `${f.hero} drove off the men of ${f.foe} when they were already among the houses`,
  wed: (f) => `${f.hero} married ${f.who[0]}`,
  deed: (f) => `${f.hero} ${f.deed}`,
};
const WEIGHT = { founding: 0.8, frost: 0.6, famine: 0.7, war: 0.85, feud: 0.6, peace: 0.55, wedding: 0.7, found: 0.35, lost: 0.35, fire: 0.75, murder: 0.8, shrine: 0.9, bell: 1, oni: 0.95, rescue: 0.85, wed: 0.6, deed: 0.5 };


export function createTales({ S, ageOf, chronicle, lineage, soc, rnd = Math.random, YOU = 'the wayfarer', where = null }) {
  const fresh = () => ({ v: 1, id: 1, ev: [], stones: [], legendY: 0, titles: {} }); let E = S.tal = fresh(); const T = { on: {}, YOU }; Object.defineProperty(T, 'E', { get: () => E });
  const pick = (a) => a[rnd() * a.length | 0], get = T.get = (i) => E.ev.find(e => e.i === i) || null, tales = (v) => v.tales || (v.tales = {});      // on a person: event -> [which telling, saw it]
  const nameIt = (k, f) => { let t; if (k === 'war') { const n = E.titles.war = (E.titles.war || 0) + 1, used = new Set(E.ev.map(e => e.t)), free = WARS.filter(w => !used.has(w)); return free.length ? pick(free) : `the War with ${f.foe} of ${S.year}`; } if (TITLES[k]) { const n = E.titles[k] = (E.titles[k] || 0) + 1; t = TITLES[k][n - 1] || `${TITLES[k][0]} of ${S.year}`; } else t = { founding: 'the Founding', feud: `the Quarrel of ${f.houses?.[0]} and ${f.houses?.[1]}`, peace: `the Peace of ${f.houses?.[0]} and ${f.houses?.[1]}`, wedding: 'the Wedding of Two Houses', found: `the Finding of ${f.short || 'a knack'}`, lost: `the Forgetting of ${f.short || 'a knack'}`, murder: `the Killing of ${f.who?.[0]}`, shrine: `the Waking of the ${f.what} Shrine`, bell: 'the Ringing of the Year Bell', oni: 'the Wayfarer and the Oni', rescue: 'the Wayfarer among the Houses', wed: 'the Wayfarer\u2019s Wedding', deed: f.title || 'the Wayfarer\u2019s Deed' }[k] || 'a strange year';
    const same = E.ev.filter(e => e.t === t || e.t.startsWith(t + ' ')).length; return same ? `${t} of ${S.year}` : t; };
  const gist = T.gist = (e, v = 0) => { const q = e.v[Math.min(v, e.v.length - 1)]; let t = SAY[e.k]({ ...e.f, ...q.f }); if (q.fox) t += `; ${q.fox}`; return t; };
  const true_ = T.isTrue = (e, v) => { const q = e.v[v]; return !q || (!q.fox && Object.keys(q.f).length === 0); };

  // something happened. f: the facts; o: { at: {x, z}, ids: those it happened to, w }
  T.record = (k, f, o = {}) => {
    if (!SAY[k]) return null; f = { who: [], houses: [], ...f }; if (DEED[k] && !f.hero && S.villagers.length) { const a = S.villagers.filter(v => ageOf(v) >= 16); const h = a.sort((x, y) => (y.contrib || 0) + (y.well || 0) - (x.contrib || 0) - (x.well || 0))[rnd() * Math.min(3, a.length) | 0]; if (h) { f.hero = h.name; f.hh = h.clan; f.deed = pick(DEED[k]); } }
    const at = o.at || where?.(k, f, o) || null, e = { i: E.id++, k, y: S.year, t: nameIt(k, f), f, w: o.w ?? WEIGHT[k] ?? 0.5, x: at ? +at.x.toFixed(1) : null, z: at ? +at.z.toFixed(1) : null, v: [{ f: {}, y: S.year }], st: 'fresh' };
    E.ev.push(e); for (const v of S.villagers) if (ageOf(v) >= 5 && (e.w > 0.45 || (o.ids || []).includes(v.id) || rnd() < 0.5)) tales(v)[e.i] = [0, 1];
    if (E.ev.length > 90) { const c = knowers(), drop = E.ev.filter(q => q.st !== 'legend' && q !== e).sort((a, b) => (c[a.i] || 0) * a.w - (c[b.i] || 0) * b.w)[0]; if (drop) { E.ev.splice(E.ev.indexOf(drop), 1); for (const v of S.villagers) if (v.tales) delete v.tales[drop.i]; } }
    T.on.event?.(e); return e;
  };
  const knowers = T.knowers = () => { const c = {}; for (const v of S.villagers) for (const i in v.tales || {}) c[i] = (c[i] || 0) + 1; return c; };
  T.witnesses = (e) => S.villagers.filter(v => v.tales?.[e.i]?.[1]);
  // which telling most people hold to
  T.common = (e) => { const c = {}; for (const v of S.villagers) { const q = v.tales?.[e.i]; if (q) c[q[0]] = (c[q[0]] || 0) + 1; } return +(Object.keys(c).sort((a, b) => c[b] - c[a])[0] ?? 0); };
  // the tellings that are about, each with the house that holds to it most: [[telling, house, how many]]
  T.tellings = (e) => { const c = {}; for (const v of S.villagers) { const q = v.tales?.[e.i]; if (q) { const m = c[q[0]] || (c[q[0]] = {}); m[v.clan] = (m[v.clan] || 0) + 1; } } return Object.entries(c).map(([k, m]) => [+k, Object.keys(m).sort((a, b) => m[b] - m[a])[0], Object.values(m).reduce((a, b) => a + b, 0)]).sort((a, b) => b[2] - a[2]); };

  // somebody tells somebody what they never saw. Now and then it comes out a little different
  function tell(e, from, to) {
    let [k] = tales(from)[e.i]; const seen = tales(from)[e.i][1], sung = lineage && lineage.E.songs.some(s => s.ev === e.i && from.cul?.s.includes(s.i)), slip = seen ? 0.01 : sung ? 0.02 : 0.085 / (1 + 2 * (lineage ? lineage.sum(from).teach : 0));
    if (rnd() < slip && e.v.length < 6) {
      const q = e.v[k], f = { ...q.f }, n0 = f.n ?? e.f.n, r = rnd(); let fox = q.fox;
      if (r < 0.34 && n0 > 0) f.n = Math.ceil(n0 * (1.4 + rnd() * 1.6)); else if (r < 0.62 && (f.hero ?? e.f.hero) && e.f.hero !== YOU) { const P = S.parents.filter(t => t[1] === from.id).map(t => t[0]), own = P.map(id => soc.E.dead[id]?.name).filter(Boolean)[0] || from.clan; f.hero = own; } else if (r < 0.74 && (f.why ?? e.f.why) && lineage) { const g = lineage.feudOf(from); f.why = g ? `the house of ${g.a === from.clan ? g.b : g.a} had put them up to it` : 'of a fence, or a goat, nobody is sure'; } else fox = pick(FOX);
      const said = SAY[e.k]({ ...e.f, ...f }) + (fox ? `; ${fox}` : ''), same = e.v.findIndex((_, i) => gist(e, i) === said);      // (two slips can come to one thing, or cancel)
      if (same >= 0) k = same; else { e.v.push({ f, fox, y: S.year, by: from.clan, from: k }); k = e.v.length - 1; }
    }
    tales(to)[e.i] = [k, 0];
  }
  T.year = () => {
    const V = S.villagers; if (!V.length) return; const old = V.filter(v => ageOf(v) > 52), by = new Map(V.map(v => [v.id, v])), E1 = new Map(E.ev.map(e => [e.i, e]));
    for (const v of V) { const a = ageOf(v), mine = tales(v); if (a < 5) continue;
      const hear = (from, p) => { if (!from?.tales) return; for (const i in from.tales) { const e = E1.get(+i); if (e && !mine[i] && rnd() < p * (0.3 + e.w)) tell(e, from, v); } };
      if (a < 20) { for (const p of (soc.E.kin[v.id]?.par || [])) { const o = by.get(p); if (o && o.home === v.home && (!lineage || lineage.rules.parents)) hear(o, 0.10); } if (old.length && (!lineage || lineage.rules.others)) hear(pick(old), 0.07); } else if (v.acts?.[2] && v.friend && (!lineage || lineage.rules.others)) hear(by.get(v.friend), 0.02);
      const keys = Object.keys(mine); if (keys.length > 14) { const drop = keys.sort((x, y) => (E1.get(+x)?.w || 0) * (mine[x][1] ? 2 : 1) - (E1.get(+y)?.w || 0) * (mine[y][1] ? 2 : 1))[0]; delete mine[drop]; } }
    const c = knowers(), n = V.length;
    for (const e of E.ev.slice()) { const k = c[e.i] || 0, age = S.year - e.y;
      if (!k && e.st !== 'legend') { if (soc.knows('writing') && e.w > 0.5) { if (e.st !== 'book') { e.st = 'book'; } } else E.ev.splice(E.ev.indexOf(e), 1); continue; }
      if (e.st === 'legend' && !k) { e.st = 'stone'; continue; } if (e.st === 'stone' && k) e.st = 'legend';
      if (e.st === 'fresh' && age > 8) e.st = 'told';
      if (e.st === 'told' && age >= 25 && S.year - E.legendY >= 9 && e.w >= 0.5 && k >= Math.max(4, n * 0.12) && !V.some(v => v.tales?.[e.i]?.[1])) { e.st = 'legend'; e.ly = S.year; E.legendY = S.year; E.stones.push({ e: e.i, y: S.year, v: T.common(e), x: e.x, z: e.z }); chronicle(`Nobody living saw ${e.t}, and everybody tells of it. A stone was put up`, S.speed <= 4); T.on.legend?.(e); }
      // somebody makes a song of it
      if (lineage && age < 60 && e.w > 0.45 && !lineage.E.songs.some(s => s.ev === e.i) && rnd() < 0.05 * e.w) { const w = V.filter(v => ageOf(v) > 15 && v.tales?.[e.i] && v.cul && v.cul.s.length < 6)[0]; const v = w && pick(V.filter(o => ageOf(o) > 15 && o.tales?.[e.i] && o.cul && o.cul.s.length < 6)); if (v) { const s = lineage.compose(v, songTitle(e), e.t, e.i); chronicle(`${v.name} made a song of ${e.t}: \u201c${s.title}\u201d`); } }
    }
  };
  const songTitle = (e) => { const H = e.f.hero && e.f.hero !== YOU ? e.f.hero : e.f.who?.[0], own = { frost: ['White River', 'Nine Hot Stones', `${H}\u2019s Floorboards`, 'Salt and Snow'], famine: ['The Last Sheaf', 'Bowl, Empty Bowl', `${H}\u2019s Rice`], war: ['The Bridge Held', `${H} at the Ford`, 'They Came by the Pass', 'Rope and Bell', 'A Rake, a Pole, a Kettle', `${H} Came Home`, 'No Rice for Strangers', 'The Sash in the Snow', 'Ten at the Gate', `Ask ${H}`, 'What the Crows Saw', 'Mud to the Knee'], feud: ['Two Houses', 'The Fence Between', 'Who Said It First', `${e.f.houses?.[0]} Says, ${e.f.houses?.[1]} Says`, 'The Path Gone to Grass', 'Same Well, Two Buckets'], peace: ['One Pot of Tea', 'The Gate Left Open'], wedding: [`${e.f.who?.[0]} at the Gate`, 'Two Houses, One Lamp'], founding: ['By the Road', 'The First Door'], shrine: ['The Season Came Home', 'Who Woke the Flowers'], bell: ['The Bell Under the Ice', 'And the Year Turned'], oni: ['He Wept for It', 'The Wooden Fox'], fire: ['Who Lit the Lamp', 'Sparks'], murder: ['The Stranger\u2019s Staff', `For ${e.f.who?.[0]}`], rescue: ['One Staff Against Ten', 'The Wayfarer Came Down'] }[e.k]; const used = new Set(lineage.E.songs.map(s => s.title)); const free = (own || []).filter(t => !used.has(t) && !/undefined/.test(t)); return (free.length && pick(free)) || cap(e.t.replace(/^the /, '')); };

  T.stats = () => { const c = knowers(), L = E.ev; return { told: L.filter(e => c[e.i]).length, legends: L.filter(e => e.st === 'legend').length, bent: L.filter(e => c[e.i] && !true_(e, T.common(e))).length, two: L.filter(e => c[e.i] && T.tellings(e).length > 1).length, book: L.filter(e => e.st === 'book').length }; };
  T.save = () => ({ ...E, p: Object.fromEntries(S.villagers.filter(v => v.tales && Object.keys(v.tales).length).map(v => [v.id, Object.entries(v.tales).map(([i, q]) => `${i}.${q[0]}${q[1] ? '!' : ''}`).join(' ')])) });
  T.load = (o) => { E = S.tal = fresh(); if (!o || o.v !== 1 || !Array.isArray(o.ev)) return; E.ev = o.ev.filter(e => e && SAY[e.k] && Array.isArray(e.v) && e.v.length && e.f); E.stones = Array.isArray(o.stones) ? o.stones.filter(s => E.ev.some(e => e.i === s.e)) : []; E.id = Math.max(+o.id || 1, ...E.ev.map(e => e.i + 1)); E.legendY = +o.legendY || 0; E.titles = o.titles && typeof o.titles === 'object' ? o.titles : {};
    for (const v of S.villagers) { const t = o.p?.[v.id]; v.tales = {}; if (typeof t === 'string') for (const q of t.split(' ')) { const m = /^(\d+)\.(\d+)(!?)$/.exec(q), e = m && get(+m[1]); if (e) v.tales[e.i] = [Math.min(+m[2], e.v.length - 1), m[3] ? 1 : 0]; } } };
  T.reset = () => { E = S.tal = fresh(); };
  return T;
}
