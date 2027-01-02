// People made up on the spot: who they are, what they can do, what they want, and how they decide (docs/adr/0090). Everyone here is grown up.
// A person can be written by Claude where the page may ask (a card of plain words, checked field by field) or put together here from a seed; what they can do and how they decide is always the engine's own.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rngOf = (s) => { s = s >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// text from outside: one line of ordinary words, cut to length; anything that looks like markup or code is refused whole
export const plain = (v, max, fb = '') => { if (typeof v !== 'string' || /[<>{}\[\]\\`]/.test(v)) return fb; const s = v.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^["\u201c\s]+|["\u201d\s]+$/g, '').trim().slice(0, max); return s.length >= 2 ? s : fb; };

// what somebody does for a living on the road. kind: how they fight (js/foes.js); body: whose shape they have (cast/); skill: 0 to 1 at each of the five things a journey asks for
export const CRAFTS = {
  sword:  { name: 'blade for hire', kind: 'blade', body: 'isamu', arm: 'katana', hp: 15, harm: 3, pay: 12, skill: { fight: 0.82, sneak: 0.35, talk: 0.35, hands: 0.25, road: 0.45 }, gifts: ['riposte', 'whirl'] },
  spear:  { name: 'spear-bearer', kind: 'spear', body: 'gen', arm: 'yari', hp: 18, harm: 2, pay: 10, skill: { fight: 0.74, sneak: 0.2, talk: 0.3, hands: 0.4, road: 0.6 }, gifts: ['shield', 'steady'] },
  bow:    { name: 'hunter', kind: 'archer', body: 'ren', arm: 'yumi', hp: 11, harm: 2, pay: 9, skill: { fight: 0.6, sneak: 0.7, talk: 0.25, hands: 0.5, road: 0.85 }, gifts: ['twin', 'eyes'] },
  healer: { name: 'herb-woman', kind: 'spear', body: 'chiyo', arm: 'yari', staff: true, hp: 11, harm: 1, pay: 9, skill: { fight: 0.22, sneak: 0.4, talk: 0.7, hands: 0.8, road: 0.6 }, gifts: ['poultice', 'rouse'] },
  scout:  { name: 'pathfinder', kind: 'shade', body: 'koharu', arm: 'tanto', hp: 11, harm: 2, pay: 8, skill: { fight: 0.45, sneak: 0.9, talk: 0.5, hands: 0.55, road: 0.9 }, gifts: ['eyes', 'soft'] },
  staff:  { name: 'wandering monk', kind: 'spear', body: 'monk', arm: 'yari', staff: true, hp: 16, harm: 2, pay: 0, skill: { fight: 0.6, sneak: 0.3, talk: 0.75, hands: 0.4, road: 0.7 }, gifts: ['calm', 'poultice'] },
  smith:  { name: 'travelling smith', kind: 'brute', body: 'brute', arm: 'kanabo', hp: 22, harm: 3, pay: 11, skill: { fight: 0.65, sneak: 0.08, talk: 0.4, hands: 0.9, road: 0.4 }, gifts: ['steady', 'hone'] },
  bard:   { name: 'biwa player', kind: 'fan', body: 'suzu', arm: 'tessen', hp: 10, harm: 1, pay: 6, skill: { fight: 0.3, sneak: 0.5, talk: 0.95, hands: 0.45, road: 0.55 }, gifts: ['song', 'calm'] },
};
// what they can learn, one at the third level and one at the sixth
export const GIFTS = {
  riposte: ['Answer', 'strikes back at once at whatever strikes them'], whirl: ['Whirl', 'their blow finds everything close by'], shield: ['Stand before', 'draws off whatever is after you'], steady: ['Like a wall', 'takes a third less from every blow'],
  twin: ['Two strings', 'looses two arrows for one'], eyes: ['Far eyes', 'finds places you have not seen yet'], poultice: ['Poultice', 'mends you, slowly, when you are hurt'], rouse: ['On your feet', 'gets the fallen up again'], soft: ['Soft feet', 'comes home from where others do not'],
  calm: ['A calm word', 'the company quarrels less and stays longer'], hone: ['Whetstone', 'everybody\u2019s edge bites a little deeper'], song: ['Marching song', 'you tire less and mend faster on the road'] };

const NAMES = { w: ['Aoi', 'Botan', 'Ema', 'Fumi', 'Hisa', 'Io', 'Kaho', 'Kiku', 'Mari', 'Nobu', 'Oito', 'Raku', 'Setsu', 'Shino', 'Tae', 'Toyo', 'Ushio', 'Yae', 'Yuki', 'Waka'], m: ['Banji', 'Daisuke', 'Eikichi', 'Goro', 'Hachiro', 'Ippei', 'Jiro', 'Kansuke', 'Mosaku', 'Naoki', 'Otoya', 'Ryuzo', 'Sanpei', 'Shigeo', 'Taro', 'Umanosuke', 'Yahiko', 'Zenji', 'Isao', 'Masuo'] };
// what they are after, and how the engine knows they have got it
export const WANTS = [
  { id: 'spring', to: 'onsen', t: 'to sit in a hot spring again before the bad knee gets worse', done: 'Oh. Oh, that is it. Leave me here an hour. I shall follow you anywhere after this.' },
  { id: 'high', to: 'eyrie', t: 'to stand on a summit where eagles nest, once', done: 'So that is what they look at all day. Thank you. I mean it.' },
  { id: 'bell', to: 'monastery', t: 'to hear the evening at Kumoi-ji, high in the snow', done: 'I thought it would be bigger. No. It is exactly the right size.' },
  { id: 'city', to: 'city', t: 'to see Kagari by lantern light', done: 'Look at it. LOOK at it. I am going to be unbearable about this.' },
  { id: 'castle', to: 'castle', t: 'to look a lord\u2019s castle in the face, having once run away from one', done: 'It is only stones, is it not. Only stones with a roof on. Good.' },
  { id: 'tree', to: 'tree', t: 'to find the great tree their grandmother was married under', done: 'Here. It must have been here. Give me a moment with it.' },
  { id: 'shrine', to: 'shrine', t: 'to keep a promise made at a wayside shrine', done: 'There. Said. It weighs nothing at all now.' },
  { id: 'foes', n: 12, t: 'to lay a dozen of the Unquiet to rest, for one they could not', done: 'Twelve. I said I would stop counting at twelve. I think I can stop.' },
  { id: 'purse', n: 120, t: 'to put a hundred and twenty mon by and buy back a field', done: 'That is the field. That is the whole field, in my hand. What do I do now?' },
  { id: 'road', n: 5, t: 'to walk five roads they have never walked', done: 'Five. And now I want a sixth. This is how it starts, is it not?' },
];
const PASTS = ['Kept a gate for eleven years. Nobody came through it.', 'Was a cook in an army that lost.', 'Left home over an argument about a goat, and has been too proud to write.', 'Carried salt over the pass until the pass fell down.', 'Used to fish. Then the river moved.', 'Was apprenticed to the best in the province, and dismissed by him twice.', 'Won a duel once by sneezing, and has never told anyone.', 'Sang at weddings until the year nobody married.', 'Owes money in four villages, and a pig in a fifth.', 'Was told at twelve there was nothing out here. Came to check.', 'Buried a master, and has not found another worth the trouble.', 'Slept in a temple for a winter, and learned to mend roofs and keep quiet.'];
const WAYS = [['talks too much when frightened', 'chatty'], ['never says a thing twice', 'terse'], ['argues with maps', 'dry'], ['laughs at the wrong moment', 'merry'], ['counts everything', 'exact'], ['apologises to trees', 'gentle'], ['has an opinion about soup', 'grand'], ['sleeps anywhere, at once', 'drowsy']];
// 0 to 1 each. They bend every choice this person ever makes
const TRAITS = ['brave', 'greedy', 'loyal', 'curious', 'proud', 'kind'];
export const TRAIT_WORDS = { brave: ['careful of their skin', 'hard to frighten'], greedy: ['careless about money', 'fond of money'], loyal: ['nobody\u2019s dog', 'slow to leave a friend'], curious: ['incurious', 'unable to pass a door'], proud: ['easy to laugh with', 'easily slighted'], kind: ['hard', 'soft-hearted'] };
export const traitLine = (tr) => TRAITS.map((k) => [Math.abs(tr[k] - 0.5), TRAIT_WORDS[k][tr[k] > 0.5 ? 1 : 0]]).sort((a, b) => b[0] - a[0]).slice(0, 2).map((q) => q[1]).join(', and ');

export function makeSoul(seed, o = {}) {
  const r = rngOf(seed ^ 0x5f37), any = (L) => L[Math.floor(r() * L.length) % L.length], craft = CRAFTS[o.craft] ? o.craft : any(Object.keys(CRAFTS)), C = CRAFTS[craft];
  const woman = o.woman ?? (['healer', 'bard', 'scout'].includes(craft) ? true : craft === 'bow' || craft === 'sword' ? false : false), L = NAMES[woman ? 'w' : 'm'], free = L.filter((n) => !(o.taken || []).includes(n)), name = o.name || any(free.length ? free : L);
  const tr = {}; for (const k of TRAITS) tr[k] = clamp(0.5 + (r() + r() - 1) * 0.55, 0.05, 0.95); const way = any(WAYS), want = any(WANTS);
  return { id: o.id || 's' + (seed >>> 0).toString(36), name, craft, age: o.age || 21 + Math.floor(r() * 34), woman, past: any(PASTS), want: want.id, way: way[0], tongue: way[1], tr, dye: Math.round((r() * 6.2 - 3.1) * 10) / 10, by: 'here', pay: C.pay && r() > 0.12 ? Math.round(C.pay * (0.8 + r() * 0.5)) : 0 };
}
// Claude's card for somebody the engine has already made: name, past, manner, and how they speak of what they want. Nothing that counts in play is taken from it.
export function dressSoul(s, raw) {
  if (!raw || typeof raw !== 'object') return s; const past = plain(raw.past, 150), way = plain(raw.manner, 70), hail = plain(raw.hail, 130), why = plain(raw.why, 150); if (!past || !hail) return s;
  return { ...s, past, way: way || s.way, hail, why: why || undefined, by: 'claude' };
}
export const soulPrompt = (s, world) => ['Write a short card for one person met on the road in a game: an original character, grown up, in an old Japan that never was. No real people, no one from any book, film or game. Plain words, a little dry, never cruel, fit for all ages.', world || '',
  `Given: name ${s.name}; ${s.age} years old; ${CRAFTS[s.craft].name}; by nature ${traitLine(s.tr)}; wants ${WANTS.find((w) => w.id === s.want).t}.`,
  'Answer with one JSON object and nothing else: {"past": what happened to them, one or two sentences, under 25 words; "manner": one habit others notice, under 10 words; "hail": what they say first to a stranger, under 20 words; "why": why they want what they want, in their own words, under 25 words}'].join('\n');

// ---------------------------------------------------------------- how they decide
// A small linear learner of their own: what a moment is like (six numbers) against what can be done. It starts from their nature, and every outcome moves it a little.
export const ACTS = ['press', 'guard', 'mend', 'hang', 'flee'], FEATS = 6;
export function mindOf(s) {
  const t = s.tr, k = CRAFTS[s.craft].skill, W = [
    [-0.35 + k.fight + 0.4 * t.brave, 0.5, -0.1, -0.25 + 0.3 * t.brave, 0.05, 0], [0.35 + 0.5 * t.loyal + 0.2 * t.kind, 0.2, -0.45, 0.15, 0.35, 0], [s.craft === 'healer' || s.craft === 'staff' ? 1.0 : -0.5, 0.1, -1.05, 0.05, 0.2, 0],
    [0.35 - 0.3 * t.brave, -0.15, 0.1, 0.3 - 0.3 * t.brave, -0.1, 0.1], [0.05 - 0.45 * t.brave - 0.25 * t.loyal, -1.05, 0.05, 0.45 - 0.35 * t.brave, -0.45, 0.05]];
  return W.map((w) => w.map((v) => Math.round(v * 100) / 100));
}
export const weigh = (w, f) => { let s = 0; for (let i = 0; i < FEATS; i++) s += w[i] * f[i]; return s; };
export const learn = (W, a, f, r, rate = 0.06) => { const e = clamp(r - weigh(W[a], f), -1.5, 1.5); let n = 0; for (let i = 0; i < FEATS; i++) n += f[i] * f[i]; for (let i = 0; i < FEATS; i++) W[a][i] = clamp(W[a][i] + rate * e * f[i] / Math.max(1, n), -2.5, 2.5); return e; };

// ---------------------------------------------------------------- what can happen on a road, and what can be done about it
// do: [what they choose, which of the five skills it asks for, how hard (0 to 1), what it costs to fail (health), a pull from their nature, what is written home if it goes well, and if it does not]
export const BEATS = [
  { at: 'Three men stood across the road and named a toll.', do: [['fight', 'fight', 0.55, 6, 'brave', 'There is no toll now.', 'I paid in teeth.'], ['talk', 'talk', 0.5, 2, 'kind', 'One of them knew a song I know. We sang it. They waved.', 'They did not care for conversation.'], ['round', 'sneak', 0.45, 2, 'curious', 'I went round through the reeds. They are still waiting.', 'The reeds were deeper than they looked.']] },
  { at: 'The bridge was gone, and the river was up to the willows.', do: [['ford', 'road', 0.55, 5, 'brave', 'I found the stones with my feet. Cold.', 'The river had me for a hundred paces.'], ['mend', 'hands', 0.5, 1, 'kind', 'I felled two alders and made it a bridge again. Others will be glad.', 'I built half a bridge. It is a pier now.'], ['round', 'road', 0.35, 1, 'curious', 'A day upstream there is a ford nobody has drawn.', 'Upstream is longer than it sounds.']] },
  { at: 'Something without a face was standing among the pines after dark.', unquiet: true, do: [['fight', 'fight', 0.65, 7, 'brave', 'It lay down in the end, as if it were tired.', 'It hits as hard as they say.'], ['still', 'sneak', 0.5, 4, 'curious', 'I stood still until it forgot me.', 'It had not forgotten me.'], ['talk', 'talk', 0.7, 5, 'kind', 'I asked it whom it was waiting for. It told me. Then it went.', 'It did not want to talk.']] },
  { at: 'Snow came down the pass so thick I could not see my hands.', high: true, do: [['push', 'road', 0.65, 7, 'proud', 'I counted steps. Nine thousand, and then a light.', 'Two toes may not come back.'], ['dig', 'hands', 0.45, 2, 'loyal', 'I dug in under a rock and slept like a bear.', 'The rock leaked.']] },
  { at: 'A purse lay in the road, and a woman further on was looking for one.', do: [['give', 'talk', 0.15, 0, 'kind', 'I gave it back. She told me a short way, for thanks.', 'She counted it in front of me. Twice.'], ['keep', 'sneak', 0.4, 2, 'greedy', 'It was heavy. I am not proud of it.', 'She had brothers.']] },
  { at: 'I could hear somebody crying in a dry well.', do: [['climb', 'hands', 0.5, 4, 'kind', 'A charcoal burner. His ankle was the size of a melon. He is home.', 'We were both in the well for a while.'], ['rope', 'road', 0.4, 1, 'loyal', 'I went back for a rope. He is out, and has not stopped talking.', 'The rope was older than I am.'], ['walk on', 'sneak', 0.05, 0, 'greedy', 'I walked on. I can still hear it.', 'I walked on. I can still hear it.']] },
  { at: 'A lord\u2019s men were taking strong backs off the road for his wall.', do: [['hide', 'sneak', 0.5, 3, 'curious', 'I lay under a cart until dusk. Good cart.', 'I carried stone for a day and a night.'], ['name', 'talk', 0.5, 1, 'proud', 'I told them whose errand I was on. It worked. I did not expect it to.', 'They had never heard of you.'], ['fight', 'fight', 0.8, 8, 'brave', 'Four of them. I do not know how either.', 'There were more than four.']] },
  { at: 'I lost the path in a mist, and the mist did not mind.', do: [['wait', 'road', 0.3, 1, 'loyal', 'I sat down until it got bored.', 'I sat down in a bog.'], ['guess', 'road', 0.6, 3, 'curious', 'I guessed, and there was a shrine I had never heard of.', 'I guessed. I have been to a good many places since.']] },
  { at: 'An inn with a good fire, and a man with very good dice.', do: [['play', 'sneak', 0.6, 0, 'greedy', 'I left with his coat.', 'He left with my coat.'], ['sleep', 'road', 0.1, 0, 'loyal', 'I slept. It was a good bed.', 'The bed had other tenants.']] },
  { at: 'Two villages were shouting at each other over a ditch.', do: [['settle', 'talk', 0.55, 1, 'kind', 'I asked each what the other was afraid of. They are digging it together.', 'They have agreed on one thing, which is me.'], ['walk', 'road', 0.1, 0, 'greedy', 'I let them shout.', 'I let them shout.']] },
];
