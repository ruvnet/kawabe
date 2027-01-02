// What the map knows about its places (docs/adr/0088). Every place, person and memory on it is a vector kept in RuVector: the first part says what it is for (rest, trade, danger, water...), by a small
// dictionary of meanings; the second what it is called, by its letters. So "somewhere to sleep" finds an inn that has neither word in its name, and "shirakawa" a place half remembered.
// The same space says what is like what, and, from how the wayfarer is and where he has liked to go, where he might go next. Nothing of this leaves the device.
const IDEAS = {
  rest: 'sleep bed inn hotel lodging night tired rest stay lie nap roof shelter guesthouse', heal: 'heal health hurt wound blossom blossoms medicine mend doctor recover herb cure sick', food: 'eat food hungry hunger ramen noodle noodles meal dinner lunch bread bakery rice cook kitchen dumpling cake sweet soup restaurant', drink: 'tea drink sake teahouse thirsty cup tavern bar beer',
  bath: 'bath onsen hot soak steam warm wash bathe', water: 'water river lake pond sea shore coast beach fish fishing boat swim harbour pier fisher sail pool', trade: 'buy sell shop store market money coin coins mon merchant trade goods counter till price rich earn', arms: 'weapon weapons sword swords blade armour armor bow spear smith forge blacksmith sharpen iron',
  holy: 'shrine pray prayer temple monk monks monastery torii gate blessing spirit spirits holy god gods bow bell', high: 'mountain mountains peak summit climb top view high height eagle cliff ridge glide glider wing fly', danger: 'enemy enemies fight danger dangerous menace boss duel monster foe foes demon oni bandit attack kill beat challenge', story: 'quest tale story mission errand task next waiting letter deliver clue help promise goal job work',
  folk: 'person people someone who friend talk villager villagers meet man woman neighbour', home: 'home mine own house yours family wife husband live property', village: 'village hamlet farm farmer settlement roofs', town: 'town city castle emperor lord street streets crowd walls keep gate big', music: 'music song songs instrument koto drum flute shamisen play sing teacher', beast: 'horse horses fox dog cat cow sheep deer bird animal animals ride stable mare foal tame bear',
  hidden: 'treasure chest hidden secret buried dig gold pearl find lost box relic something', cold: 'snow ice cold winter frozen white', wood: 'forest wood woods tree trees bamboo pine cedar grove old', stone: 'stone stones rock rocks cave mine ruin ruins pillar pillars arch hollow', field: 'field fields crop harvest flower flowers garden blossom cherry meadow', fire: 'fire lantern lanterns light lamp burn burnt burning kiln', way: 'road bridge path pass far cross travel trail crossing', dead: 'grave graves dead memory remember stone ancestor buried', young: 'child children school learn pupil',
};
const NAMES = Object.keys(IDEAS), K = NAMES.length, DIM = K + 96, WORD = new Map();
// what each kind of mark is for (js/map.js, js/beyond.js, js/towns.js)
const KINDS = {
  shrine: 'holy heal rest', keeper: 'folk trade story', house: 'home village', store: 'trade village', tower: 'high', bridge: 'way water', bellhouse: 'holy', pool: 'water hidden', field: 'field food', workshop: 'arms trade', market: 'trade food', school: 'young', mill: 'food', shop: 'trade', hall: 'folk', jail: 'danger', grave: 'dead', post: 'danger', sign: 'way', pearl: 'hidden water', knot: 'danger', person: 'folk story', menace: 'danger', dig: 'hidden', rumour: 'hidden', curio: 'hidden',
  beacon: 'fire high', teahouse: 'drink rest food', spring: 'bath heal rest', kiln: 'fire arms', stones: 'stone', tree: 'wood', jizo: 'holy', pier: 'water', mine: 'stone hidden', graves: 'dead', village: 'village folk rest food', mvillage: 'village high folk rest', onsen: 'bath heal rest high', ruins: 'stone hidden', town: 'town trade folk food arms', castle: 'town danger high', city: 'town trade folk food arms rest', eyrie: 'high beast', camphor: 'wood', cherry: 'wood field', gate: 'holy water', spires: 'cold stone', cave: 'stone hidden', ring: 'stone', arch: 'stone way', hollow: 'hidden', isle: 'hidden water', monastery: 'holy high rest folk fire', memory: 'story',
};
const WHY = { rest: 'somewhere to sleep', heal: 'it would mend you', food: 'something to eat', drink: 'tea, and a seat', bath: 'hot water', trade: 'somewhere to spend, or to sell', arms: 'a better edge', story: 'somebody is waiting', danger: 'a fight, if you want one', high: 'a long view', hidden: 'something nobody has shown you', holy: 'a quiet place', water: 'water', folk: 'company', town: 'streets and roofs', beast: 'animals', wood: 'old trees', music: 'music' };

export function createMapMind(brain) {
  const S = brain.space(DIM), M = { space: S, taste: new Float32Array(K), last: null }, sorts = new Map();
  for (const n of NAMES) for (const w of IDEAS[n].split(' ')) for (const s of brain.stems(w)) { if (!WORD.has(s)) WORD.set(s, []); WORD.get(s).push(n); }
  const unit = (v) => { let l = 0; for (const x of v) l += x * x; l = Math.sqrt(l); if (l > 0) for (let i = 0; i < v.length; i++) v[i] /= l; return v; };
  const letters = (v, t, w) => { const add = (q, a) => { let h = 2166136261; for (let i = 0; i < q.length; i++) h = Math.imul(h ^ q.charCodeAt(i), 16777619); h >>>= 0; v[K + h % (DIM - K)] += (h >>> 16) & 1 ? a : -a; }; add(t, w); const p = `^${t}$`; for (let i = 0; i + 3 <= p.length; i++) add(p.slice(i, i + 3), w * 0.45); };
  const read = (v, text, w, named) => { let n = 0; for (const s of brain.stems(text)) { const L = WORD.get(s); if (L) { for (const q of L) v[NAMES.indexOf(q)] += w / Math.sqrt(L.length); n++; } letters(v, s, w * (named ? 0.55 : L ? 0.12 : 0.5)); } return n; };
  // a thing on the map: { id, kind, sort (the finer kind), name, note, more }
  const vec = (o) => { const v = new Float32Array(DIM); for (const k of [o.kind, o.sort]) for (const n of (KINDS[k] || '').split(' ')) if (n) v[NAMES.indexOf(n)] += k === o.sort ? 1.4 : 0.9; read(v, o.name || '', 1, true); read(v, o.note || '', 0.35); read(v, o.more || '', 0.7); return unit(v); };
  M.know = (list) => { const have = new Set(); let fresh = 0; for (const o of list) { have.add(o.id); const mark = `${o.kind}|${o.sort || ''}|${o.name}|${o.note}|${o.more || ''}`; if (sorts.get(o.id) === mark) continue; sorts.set(o.id, mark); S.put(o.id, vec(o)); fresh++; } for (const id of sorts.keys()) if (!have.has(id)) { sorts.delete(id); S.drop(id); } return fresh; };
  const ideas = (v) => NAMES.map((n, i) => [n, v[i]]).filter((x) => x[1] > 0.08).sort((a, b) => b[1] - a[1]);
  const shared = (a, b) => { let best = null, m = 0.02; for (let i = 0; i < K; i++) { const t = a[i] * b[i]; if (t > m) { m = t; best = NAMES[i]; } } return best; };

  // what was asked for, in plain words. far(id): paces to it, or null if it is not to be shown
  M.find = (text, far, n = 12) => {
    const t = String(text).toLowerCase(), q = new Float32Array(DIM), meant = read(q, t, 1), near = /\b(near|nearest|close|closest|nearby|here)\b/.test(t); if (!q.some((x) => x)) return []; unit(q); const words = brain.stems(t), out = [];
    for (const r of S.near(q, 48)) { const d = far(r.id); if (d == null) continue; const v = S.get(r.id), like = 1 - r.d * r.d / 2; let idea = 0; for (let i = 0; i < K; i++) idea += q[i] * v[i]; const name = sorts.get(r.id).split('|')[2].toLowerCase(), named = words.some((w) => w.length > 2 && name.includes(w)) || name.startsWith(t.trim()); if (!named && !(meant && idea > 0.16) && like < 0.34) continue; out.push({ id: r.id, like, why: named ? null : shared(q, v), score: like + (named ? 0.5 : 0) - Math.min(0.4, d / (near ? 700 : 5000)) }); }
    M.last = { text: t, ms: S.ms, n: S.n, engine: S.engine }; return out.sort((a, b) => b.score - a.score).slice(0, n);
  };
  M.like = (id, far, n = 5) => { const v = S.get(id); if (!v) return []; const q = v.slice(); for (let i = K; i < DIM; i++) q[i] *= 0.15; unit(q); return S.near(q, 24).filter((r) => r.id !== id && far(r.id) != null).map((r) => ({ id: r.id, d: r.d, far: far(r.id) })).filter((r) => r.d < 1.05).sort((a, b) => a.d + Math.min(0.5, a.far / 4000) - b.d - Math.min(0.5, b.far / 4000)).slice(0, n); };
  // where next: what the wayfarer needs now and what he has liked before, asked as one question. need: { rest: 1, heal: .5, ... };  o(id): { far, been } or null
  M.next = (need, o, n = 3) => {
    const q = new Float32Array(DIM); let tm = 0; for (let i = 0; i < K; i++) tm = Math.max(tm, M.taste[i]); for (let i = 0; i < K; i++) q[i] = (need[NAMES[i]] || 0) + (tm > 0 ? M.taste[i] / tm * 0.35 : 0); if (!q.some((x) => x)) q[NAMES.indexOf('hidden')] = 1; unit(q); const out = [], taken = new Set();
    for (const r of S.near(q, 40)) { const a = o(r.id); if (!a || a.far < 9) continue; const v = S.get(r.id), why = shared(q, v), w = why ? need[why] || 0 : 0; out.push({ id: r.id, why, needed: w > 0.3, far: a.far, been: a.been, score: 1 - r.d * r.d / 2 - Math.min(0.55, a.far / 1600) + (a.been ? 0 : 0.16) + (a.first || 0) }); }
    return out.sort((a, b) => b.score - a.score).filter((r) => { const k = r.why + '|' + sorts.get(r.id).split('|')[0]; if (taken.has(k)) return false; taken.add(k); return true; }).slice(0, n).map((r) => ({ ...r, say: r.why && WHY[r.why] }));
  };
  // he chose to go there, or came there: a little of what it is stays with him
  M.liked = (id, w = 0.2) => { const v = S.get(id); if (v) for (let i = 0; i < K; i++) M.taste[i] = M.taste[i] * (1 - w * 0.5) + Math.max(0, v[i]) * w; };
  M.ideas = (id) => { const v = S.get(id); return v ? ideas(v).slice(0, 3).map((x) => x[0]) : []; };
  M.save = () => [...M.taste].map((x) => Math.round(x * 99)); M.load = (a) => { if (Array.isArray(a)) for (let i = 0; i < K; i++) M.taste[i] = (Number(a[i]) || 0) / 99; };
  return M;
}
