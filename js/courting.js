// A household of your own (docs/adr/0082): liking, courting, a wedding, a home, children who take after both of you, and theirs after them.
//   who        grown villagers of twenty and over with nobody, who did not know you when they were small, and are none of your own family. Nobody else can be courted: not the six of Takenomori, not Finneto
//   liking     grows with talk, with gifts they care for, with time. Everybody has a temper (js/voicesheet.js) and is won differently: a shy one by patience, a merry one by laughing
//   a no       is a no. Ask again once and they are short with you; go on, or take hold of somebody who does not want it, and you are slapped, they leave, and people hear of it
//   children   have their blood from both of you. What you did with your days is their bent (js/agents.js), what you learned from the villagers is theirs to learn (js/lineage.js)
//   years      pass for them and not for you. You may outlive the one you married. Your line goes on
import { ITEMS } from './items.js';
import { TEMPERS } from './voicesheet.js';
import { blank, takeCustoms, WAY } from './ways.js';
import { childGenome, randGenome } from './year.js';
import { defaultGenome } from '../vendor/darwin/numeric-mutator.js';
import { SPEC } from './agents.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (a) => a[(Math.random() * a.length) | 0], HOUSE = 'Wayfarer';
const hash = (id, k = 7) => { let h = k; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h; };
const GIFTS = ['cake', 'comb', 'tea', 'flask', 'ginger', 'fish', 'mushroom', 'bun', 'rice'];
export const temperOf = (v) => TEMPERS[hash(v.id, 11) % TEMPERS.length];
// what each temper answers: kind words, a joke, a hand held out. First when it goes well, then when it is too soon
const SAY = {
  warm: { kind: ['You are good at that. Saying a thing and meaning it.', 'Kind of you. I am not used to being looked at while I work.'], joke: ['Ha! Stop, I have flour on my hands.', 'That is a terrible joke. Tell it to my aunt.'], hand: ['Your hand is cold. Here. Give me the other one too.', 'Well. That is nice, isn\u2019t it.'] },
  blunt: { kind: ['Do you say that to everyone? No? Good.', 'Fine. I like you too. There, it is said.'], joke: ['I do not laugh often. That was one.', 'Hm. Funny. Do not get used to it.'], hand: ['You took your time.', 'I have rough hands. So have you. Good.'] },
  dry: { kind: ['Careful. I might believe you.', 'I shall write that down and read it on a bad day.'], joke: ['I have heard it. You tell it worse. I prefer it worse.', 'My face is laughing. You have to know where to look.'], hand: ['I appear to be holding your hand. How did that happen.', 'I suppose I can spare the one.'] },
  shy: { kind: ['Oh. I. Thank you. I have to go and look at something over there.', 'I thought about what you said last time. I thought about it all day.'], joke: ['You made me snort. Please forget that.', 'I told that one to the ducks. They did not get it either.'], hand: ['...Do not say anything. Just for a little.', 'I was hoping you would. I did not know how to say so.'] },
  merry: { kind: ['Say it again, louder, my sister is listening!', 'You will turn my head, and it is hard enough to keep on.'], joke: ['Ha! Oh, that is wicked. Another!', 'I have a better one. It has a goat in it.'], hand: ['Ha, your ears have gone red!', 'Come on, then. Once round the well, and everyone can look.'] },
  solemn: { kind: ['I will remember that you said so.', 'Few people are careful with words. You are.'], joke: ['...I see. It is a joke. It is a good one.', 'My father laughed like that. I had forgotten.'], hand: ['I do not do this lightly.', 'Stay here a while. We need not talk.'] },
};
const SOON = { warm: 'You are sweet. Slower, though.', blunt: 'No. Not yet. Talk first.', dry: 'Ambitious. Ask me again when you know my name without thinking.', shy: 'Oh! No, I. Please, not so fast.', merry: 'Steady! Buy me a cake first.', solemn: 'You do not know me well enough for that.' };
const NO2 = ['I said no. I will not say it a third time.', 'You heard me the first time.', 'Stop it, now. I mean it.'], SLAP = ['How dare you!', 'I said NO.', 'Keep your hands to yourself!'];
const ANSWER = { yes: { warm: 'Yes. Yes! Come here, you wet fool.', blunt: 'Yes. I was going to ask you on market day.', dry: 'I had cleared my calendar. Yes.', shy: 'Yes. I practised saying it, in case. Yes.', merry: 'YES! Somebody ring something!', solemn: 'I have thought about it. Yes. For as long as there is.' }, wait: { warm: 'Ask me again. Not never. Only not yet.', blunt: 'Not yet. Soon, if you keep on as you are.', dry: 'I am tempted. Tempt me a little longer.', shy: 'I want to say yes. Let me get there.', merry: 'Ha! Nearly. Court me a bit more, I like it.', solemn: 'I need to be sure. Wait for me.' } };
const WED = { home: ['You are home. I kept your bowl warm.', 'There you are. The latch sticks again, and I missed you.', 'Sit. Tell me who you have been fighting.'], old: ['Look at you. Not a day older. And look at me. Do not say it.', 'When we were married I could carry you. Well. Nearly.', 'Sit by me. I like to hear you breathe.'] };

export function createCourting(Q) {
  const { X, H, U, sound } = Q, { S, toast } = X, C = { HOUSE }, fresh = () => ({ v: 1, c: {}, spouse: null, wed: 0, home: null, line: {}, was: [], you: null, g: null, tal: { fight: 0, talk: 0, give: 0, make: 0, walk: 0 } }); let E = fresh(); Object.defineProperty(C, 'E', { get: () => E });
  const byId = (id) => S.villagers.find(v => v.id === id), age = (v) => X.ageOf(v), day = () => S.year * 4 + S.day, of = (v) => E.c[v.id] || (E.c[v.id] = { l: 0.12, g: 0, n: 0, d: -1, k: 0 }), lin = () => X.lineage, mood = (v, k, n, why) => X.civic?.feel(v, k, n, why);
  const house = (id) => S.buildings.find(b => b.id === id), homeNo = (b) => (b ? `house ${b.num || 'by the road'}` : 'the road');
  C.spouse = () => (E.spouse && byId(E.spouse)) || null; C.gen = (v) => E.line[v.id] || 0;
  C.liking = (v) => E.c[v.id]?.l ?? 0.12;
  // may this person be courted at all?
  C.free = (v) => age(v) >= 20 && !v.partner && !E.line[v.id] && !E.c[v.id]?.kid && !E.spouse && v.id !== 'haneto' && Q.street.law.want < 1;
  C.met = (v) => { const c = of(v); if (age(v) < 20) c.kid = 1; if (c.seen !== day()) { c.seen = day(); c.k = (c.k || 0) + 1; c.l = clamp(c.l + (E.spouse === v.id ? 0.02 : 0.03), 0, 1); c.n = 0; } return c; };
  C.likes = (v) => { const h = hash(v.id, 23); return [GIFTS[h % 4], GIFTS[2 + (h >>> 4) % 7]]; };

  // ---------------------------------------------------------------- gifts
  const giftable = C.giftable = (v) => { const like = C.likes(v); return GIFTS.filter(g => ITEMS[g] && Q.pack.count(g) > 0 && (g !== 'flask' || age(v) >= 20)).sort((a, b) => like.includes(b) - like.includes(a)).slice(0, 4); };
  C.give = (v, back) => { const gs = giftable(v), n = v.name; U.say([['', gs.length ? 'What will you give?' : 'There is nothing in your pack to give: a bakery, a tea shop or the Keeper would have something.']], gs.length ? null : back, gs.length ? [...gs.map(g => ({ label: ITEMS[g].name, act: () => { Q.pack.take(g, 1); E.tal.give++; const c = of(v), kid = age(v) < 16, good = C.likes(v).includes(g), again = c.gd === day(); c.gd = day(); c.g++; c.l = clamp(c.l + (again ? 0.01 : good ? 0.12 : 0.05), 0, 1); mood(v, 'joy', good ? 0.5 : 0.25, `the wayfarer gave them ${g === 'rice' || g === 'tea' || g === 'fish' ? 'some ' : 'a '}${ITEMS[g].name.toLowerCase()}`); Q.street.law.sore[v.id] = Math.max(0, (Q.street.law.sore[v.id] || 0) - 0.3); sound.sfx('item');
      U.say([[n, kid ? 'For me? For ME? I am going to show everybody.' : again ? 'Another? You will have nothing left for yourself.' : good ? pick(['How did you know? I love these.', 'Oh, now that is thoughtful. That is exactly right.']) : pick(['That is kind of you. Thank you.', 'For me? You did not need to.'])]], back); X.persist(); } })), { label: 'Nothing, after all', act: back }] : null); };

  // ---------------------------------------------------------------- courting
  function slap(v) {
    const n = v.name, c = of(v); c.l = Math.max(0, c.l - 0.4); c.cool = day() + 3; c.slaps = (c.slaps || 0) + 1; C.told = (C.told || 0) + 1;
    v.hold = 0; v.slapT = 0.7; v.yaw = Math.atan2(H.x - v.x, H.z - v.z); mood(v, 'anger', 0.6, 'the wayfarer would not hear a no'); sound.sfx('hit'); sound.sfx('ka'); Q.shake = Math.max(Q.shake, 0.2); Q.burst?.(H.x, H.y + 1.5, H.z, 6, [1.6, 1.3, 1.1], 2.2); H.vx = Math.sin(v.yaw) * 4; H.vz = Math.cos(v.yaw) * 4;
    Q.after(0.5, () => { Q.street.bark(v, pick(SLAP), 3); Q.street.run(v, 8); }); Q.street.law.sore[v.id] = Math.min(3, (Q.street.law.sore[v.id] || 0) + 0.6);
    for (const o of S.villagers) if (o !== v && age(o) >= 16) { const t = X.civic?.tie(o, v) || 0; if (t > 0.25) { const q = of(o); q.l = Math.max(0, q.l - 0.15 * t); Q.street.law.sore[o.id] = Math.min(3, (Q.street.law.sore[o.id] || 0) + 0.25 * t); } }      // and their friends hear of it
    X.civic?.tell(`The wayfarer would not take no for an answer, and ${n} slapped them`, 'anger', [v.id], 1.1); toast(`${n} slaps you, and leaves. People will hear of it.`); X.persist();
  }
  C.slap = slap;
  const TRY = { kind: { label: 'Say something kind', need: 0, up: 0.05, suits: ['warm', 'shy', 'solemn'] }, joke: { label: 'Make them laugh', need: 0.08, up: 0.06, suits: ['merry', 'dry', 'warm'] }, hand: { label: 'Hold out your hand', need: 0.48, up: 0.09, suits: ['blunt', 'solemn', 'merry', 'shy'] } };
  C.court = (v, back) => {
    const c = C.met(v), T = temperOf(v), n = v.name, cold = c.cool > day(); const end = () => back?.();
    if (cold) { c.n++; if (c.n > 1) return slap(v), end(); return U.say([[n, 'After last time? No. Go away.']], end); }
    if (E.spouse && E.spouse !== v.id) return U.say([[n, 'You are married. Go home, before I tell them you asked.']], end);
    const go = (k) => () => { const t = TRY[k], first = c.d !== day(), need = t.need + (t.suits.includes(T) ? 0 : 0.08), ok = c.l >= need && (first || (c.t || 0) < 3); if (first) { c.d = day(); c.t = 0; } c.t++;
      if (ok) { c.l = clamp(c.l + (first || c.t < 3 ? t.up : 0.01) * (t.suits.includes(T) ? 1.3 : 0.8), 0, 1); mood(v, 'love', k === 'hand' ? 0.3 : 0.15, 'the wayfarer came by'); if (k === 'hand') { sound.sfx('heal'); Q.burst?.(v.x, v.y + 1.6, v.z, 8, [1.9, 1.1, 1.3], 1.2); } return U.say([[n, pick(SAY[T][k])]], null, more(true)); }
      c.n++; c.l = Math.max(0, c.l - 0.05 * c.n); if (c.n >= 3 || (k === 'hand' && c.n >= 2)) return slap(v), end();
      U.say([[n, c.n > 1 ? pick(NO2) : SOON[T]]], null, more(false)); };
    const more = (well) => [...(c.l >= 0.58 && well !== false ? [{ label: 'Ask them to marry you', pri: true, act: () => ask(v, end) }] : []), ...Object.entries(TRY).map(([k, t]) => ({ label: well === false && c.n ? (k === 'hand' ? 'Take their hand anyway' : t.label) : t.label, act: go(k) })), { label: well === false ? 'Let it be' : 'Leave it there', pri: well === false, act: () => { if (well === false) c.l = clamp(c.l + 0.03, 0, 1); end(); } }];
    U.say([['', c.l > 0.7 ? `${n} looks up before you have said anything, and smiles.` : c.l > 0.4 ? `${n} puts down what they were holding.` : `${n} waits to hear what you want.`]], null, more(true));
  };
  function ask(v, end) {
    const c = of(v), T = temperOf(v), n = v.name, comb = Q.pack.count('comb') > 0, kin = (X.soc.family(v).parents || []).filter(p => p.alive)[0];
    if (c.l < 0.8 && !(comb && c.l >= 0.68)) { c.l = clamp(c.l + 0.02, 0, 1); return U.say([[n, ANSWER.wait[T]]], end); }
    const b = house(v.home), mine = S.buildings.filter(h => h.kind === 'house' && h.done && Q.trade.isLet?.(h)).sort((x, y) => S.villagers.filter(o => o.home === x.id).length - S.villagers.filter(o => o.home === y.id).length)[0], to = mine && S.villagers.filter(o => o.home === mine.id).length < X.houseCap(mine) - 1 ? mine : b;
    if (comb) Q.pack.take('comb', 1);
    U.say([...(comb ? [['', 'You hold out the lacquer comb, with the gold wave along its back. It was always for somebody.']] : []), [n, ANSWER.yes[T]], ...(kin ? [['', `${kin.name} has been listening behind the door, and is no longer pretending otherwise.`]] : [])], () => { wed(v, to); end?.(); });
  }
  function wed(v, to) {
    const n = v.name; v.partner = 'you'; E.spouse = v.id; E.wed = S.year; E.home = to?.id || v.home; of(v).l = 1; if (to && to.id !== v.home) X.moveHome(v, to);
    sound.sfx('toll'); Q.after(0.7, () => sound.sfx('heal')); for (let i = 0; i < 5; i++) Q.after(i * 0.35, () => Q.burst?.(H.x + (Math.random() - 0.5) * 3, H.y + 2.4, H.z + (Math.random() - 0.5) * 3, 10, [1.9, 1.3, 1.5], 1.6)); for (const o of S.villagers) mood(o, 'joy', 0.35, `${n} and the wayfarer were married`);
    X.chronicle(`${n} and the wayfarer were married`, true); X.tales?.record('wed', { hero: 'the wayfarer', who: [n] }, { ids: [v.id] }); Q.path.gain?.(60); U.card('Married', `${n}, and ${homeNo(house(E.home))} to come home to`, 'The wayfarer\u2019s house'); X.persist();
  }
  C.wed = wed;
  // ---------------------------------------------------------------- at home
  C.hearth = (v, back) => {
    const n = v.name, kids = C.children(), old = age(v) > 58, b = house(v.home), c = C.met(v);
    U.say([[n, pick(old ? WED.old : WED.home)]], null, [
      { label: 'Hold them a while', pri: true, act: () => { mood(v, 'love', 0.5, 'the wayfarer came home'); mood(v, 'joy', 0.3, ''); H.hp = H.max; sound.sfx('heal'); Q.burst?.(v.x, v.y + 1.7, v.z, 10, [1.9, 1.1, 1.3], 1.3); U.say([['', `For a little while nothing is anybody\u2019s business but yours. Your blossoms are whole again.`]], back); } },
      ...(c.food !== day() ? [{ label: 'Ask for something for the road', act: () => { c.food = day(); const g = pick(['rice', 'tea', 'bun']); Q.pack.add(g, g === 'tea' ? 1 : 2, true); sound.sfx('item'); U.say([[n, `${ITEMS[g].name}, wrapped twice. Eat it before you need it, not after.`]], back); } }] : []),
      ...(kids.length ? [{ label: 'Ask after the children', act: () => U.say(kids.slice(0, 3).map(k => [n, kidNews(k)]), back) }] : []),
      { label: 'Nothing. Only looking in', act: back }]);
  };
  const kidNews = (k) => { const a = age(k), ways = Object.keys(k.cul?.k || {}).map(id => WAY[id]?.short).filter(Boolean); return a < 3 ? `${k.name} sleeps when I am awake and is awake when I sleep.` : a < 14 ? pick([`${k.name} hit a fence post with a stick all morning. I wonder where that comes from.`, `${k.name} asked me why you never get older. I said I would ask you.`, `${k.name} wants to know what is over the pass. I said: more of this, and your parent.`]) : `${k.name} is ${a} now${k.trade ? `, and a ${k.trade}` : ''}${ways.length ? `. Better at ${pick(ways)} than I ever was` : ''}.`; };
  C.children = () => S.villagers.filter(v => E.line[v.id] === 1);
  // the wayfarer, as somebody a child can take after: blood of their own, a bent that follows from what they have done, and whatever they learned here
  C.you = () => { if (!E.you) { E.you = blank(); takeCustoms(E.you, [], Math.random, 1); } if (!E.g) E.g = Array.from(randGenome(), x => +x.toFixed(3)); const t = E.tal, n = 12 + t.fight + t.talk + t.give + t.make + t.walk, p = { ...defaultGenome(SPEC) }, up = (k, x) => { p[k] = clamp(p[k] + x, SPEC[k].min, SPEC[k].max); }; up('explore', 0.9 * (t.fight + t.walk) / n); up('social', 0.9 * (t.talk + t.give) / n); up('work', 0.9 * t.make / n); up('caution', -0.3 * t.fight / n + 0.15 * t.talk / n); up('teach', 0.5 * t.give / n);
    return { id: 'you', name: 'the wayfarer', clan: HOUSE, genome: Float32Array.from(E.g), policy: p, belief: [0.5, 0.5, 0.5, 0.5, 0.6, 0.5], dgen: 0, acts: [0, 0, 1, 1, 1, 1], cul: E.you, nseen: 0, trade: null, gen: 0 }; };
  C.year = () => {
    for (const v of S.villagers) if (!E.line[v.id]) { const g = Math.min(...(X.soc.E.kin[v.id]?.par || []).map(p => E.line[p] || 99)); if (g < 99) E.line[v.id] = g + 1; }
    const live = new Set(S.villagers.map(v => v.id)); for (const id in E.c) if (!live.has(id)) delete E.c[id];      // (the line is kept: a grandchild's descent runs through those who have died)
    const s = C.spouse(); if (E.spouse && !s) { const d = X.soc.E.dead[E.spouse], n = d?.name || 'The one you married'; E.was.push({ name: n, from: E.wed, to: S.year }); E.was.length = Math.min(E.was.length, 12); E.spouse = null; E.home = null; if (S.speed <= 4) Q.after(1, () => U.card(n, `${E.was[E.was.length - 1].from} to ${S.year}. Somebody has kept their bowl on the shelf.`, 'Gone ahead')); return; }
    if (!s) return; s.partner = 'you'; const b = house(s.home), at = b ? S.villagers.filter(o => o.home === b.id).length : 9, a = age(s), young = C.children().filter(k => age(k) < 14).length; E.home = s.home;
    if (a <= 46 && b && at < X.houseCap(b) + 1 && young < 3 && S.year > E.wed && Math.random() < 0.34) born(s, b);
  };
  function born(s, b) {
    const me = C.you(), names = new Set(S.villagers.filter(o => E.line[o.id] === 1).map(o => o.name)), c = X.addVillager(b, true, null, { born: S.year, genome: childGenome(s.genome, me.genome), gen: s.gen + 1, clan: HOUSE, pa: s, pb: me, avoid: [...names, s.name] });
    c.trade = undefined; c.role = 'child'; X.figure(c); S.parents.push([s.id, c.id], ['you', c.id]); X.soc.born(c, s, me); E.line[c.id] = 1; X.chronicle(`A child, ${c.name}, was born to ${s.name} and the wayfarer`, true); X.persist();
    if (S.speed <= 2 && Q.mode === 'adv' && !U.dlg && Q.cut <= 0 && !Q.E.some(e => !e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 16)) { const L = [c.name, ...['Sora', 'Mio', 'Ren', 'Aya', 'Tomo', 'Hana', 'Kai', 'Yui', 'Nao'].filter(n => !names.has(n) && n !== c.name).sort(() => Math.random() - 0.5).slice(0, 2)]; sound.sfx('heal'); U.say([['', `Word comes running from ${homeNo(b)}: you have a child.`], [s.name, 'Small, loud, and very pleased with itself. What shall we call it?']], null, L.map((n, i) => ({ label: n, pri: !i, act: () => { c.name = n; X.brain.setPerson(c.id, { name: n }); X.persist(); toast(`${n}, of the house of ${HOUSE}.`); } }))); }
    return c;
  }
  C.born = born;
  // one of your own greets you
  C.kinLine = (v) => { const g = E.line[v.id]; if (!g) return null; const a = age(v), R = ['', 'parent', 'grandparent', 'great-grandparent'][Math.min(g, 3)]; return g === 1 ? (a < 5 ? 'Up! Up! Up!' : a < 14 ? pick(['You are back! Did you win? Show me where it hit you.', 'I waited on the wall. I was not worried. I was looking at birds.']) : a < 40 ? pick(['You could knock. It is your door, but you could knock.', 'They still tell me I walk like you.']) : 'I am older than you now. Nobody warned me how odd that would be.') : a < 14 ? `Is it true you are my ${R}? You do not look old enough to be anybody\u2019s ${R}.` : pick([`My ${R}, they say. They tell it at every feast, and it gets longer.`, 'There is a story in our house about you. Two stories. They do not agree.']); };
  C.marks = () => { const s = C.spouse(), b = s && house(s.home); return b ? [{ id: 'home', kind: 'house', x: b.fit.ent.x, z: b.fit.ent.z, c: '#ffb7c5', always: true, name: 'Home', label: 'Home', note: `${s.name} lives here, and so do you, when you are not out.` }] : []; };
  C.journalHTML = () => { const s = C.spouse(), line = S.villagers.filter(v => E.line[v.id]), kids = C.children(); if (!s && !line.length && !E.was.length) { const n = Object.entries(E.c).filter(([id, c]) => c.l > 0.35 && byId(id) && C.free(byId(id))).sort((a, b) => b[1].l - a[1].l)[0]; return n ? `<h3>Somebody</h3><p>${esc(byId(n[0]).name)} has begun to look up when you come by.</p>` : ''; }
    return `<h3>Your house</h3><p>${s ? `Married to ${esc(s.name)} since ${E.wed}. ` : ''}${E.was.length ? `You have outlived ${E.was.map(w => esc(w.name)).join(' and ')}. ` : ''}${line.length ? `${line.length} ${line.length === 1 ? 'person' : 'people'} living ${line.length === 1 ? 'comes' : 'come'} from you.` : ''}</p>${kids.length ? `<ul class="jl">${kids.map(k => `<li>${esc(k.name)}, ${age(k)}${k.trade ? `, ${k.trade}` : ''}</li>`).join('')}</ul>` : ''}`; };
  const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  C.tally = (k, n = 1) => { E.tal[k] = Math.min(400, (E.tal[k] || 0) + n); };
  C.pose = (v, dt) => { if (!(v.slapT > 0)) return null; v.slapT -= dt; return { act: 'cross', u: clamp(1 - v.slapT / 0.7, 0, 1), fade: 0.06 }; };
  C.save = () => (Object.keys(E.c).length || E.spouse || E.was.length || E.you ? { ...E, c: Object.fromEntries(Object.entries(E.c).filter(([, c]) => c.k > 0 || c.g).map(([k, c]) => [k, { ...c, l: +c.l.toFixed(3) }])) } : undefined);
  C.load = (o) => { E = fresh(); if (!o || o.v !== 1) return; for (const k of Object.keys(E)) if (o[k] !== undefined && typeof o[k] === typeof (E[k] ?? o[k])) E[k] = o[k]; if (E.you && !E.you.k) E.you = null; const s = E.spouse && byId(E.spouse); if (s) s.partner = 'you'; else if (E.spouse) E.spouse = null; };
  return C;
}
