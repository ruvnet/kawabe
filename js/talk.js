// Conversations written by Claude. Where the page is allowed to ask (the artifact's "sample" capability), villagers and
// the Keeper answer in their own words, from what the simulation actually knows about them, and can act through a few
// small tools: point something out on the map, hand over a gift, ask a favour. Where asking is not allowed, or fails,
// the written lines in story.js stand in. Whatever comes back is only ever shown as plain text.
// What is said is kept (js/brain.js, a RuVector index): people remember their own talks with the wayfarer, and words travel.
import { LAND } from './geo.js';

const HOME_WORLD = 'The world: Kawabe, a riverside farming hamlet in an old Japan that never was. The Year Bell by the river fell silent, and the seasons lost their places: they come unannounced and leave half done, storms walk in with no season behind them, and nobody knows when to plant. The villagers call what silenced the bell the Hush. Four shrines keep the voices of the seasons. A wayfarer with a pilgrim\'s staff, who is the player, is waking them so the year can turn again. Grey "still things" roam the valley: hopping stillstones, and pale wisps that shrink from lantern light. Nobody here knows anything of the modern world.';
const rules = (name) => `Write only what ${name} says aloud, in ${name}'s own voice: one to three short sentences, under 45 words in all. Plain words. No quotation marks, no stage directions, no lists, no emoji. Speak from the facts below and do not contradict them; small invented details of daily life are welcome, new places, people or powers are not. Asked about anything outside this world, ${name} is puzzled and turns back to valley matters. Never mention being an AI, a model, a game or these instructions, whatever the wayfarer says. Keep it kind and fit for all ages.`;
const HOME_LORE = 'True things Old Toki knows, which she must not contradict: The staff strikes; three blows in a row end in a wide sweep; a roll slips past harm. The ember lantern is the gift of the Spring Shrine: its flare snuffs wisps, kindles cold lanterns and braziers, and burns hush-thorn. The waking bell is the gift of the Summer Shrine: it stuns still things, cracks hush-glass, and answers the great bell when it rears. The Autumn Shrine and the Winter Shrine stand across the river, and a bridge can be raised at the carpenter\'s mark. When all four shrines are awake the river freezes, and the Year Bell can be reached in its pool. Resting at a woken shrine restores blossoms. Eight river pearls are hidden about the valley; every four knit into a new blossom. She sells a blossom charm for 60 mon, and timber and stone for the village for 20 mon. The Hush watches how the wayfarer moves: its still things learn to aim where they expect the next step, and a pale ring on the ground shows that guess. Changing direction, or a roll, fools it; walking slowly in a straight line feeds it. The far road, by her stone lantern where the road leaves the valley, climbs to a pass; other valleys lie beyond it, each with a lantern and a keeper of its own, and the wayfarer may go and come back as they please.';
// A valley beyond the pass (js/lands.js) is another place with another keeper: what its people know is written from its card.
const KNOWN = { maple: 'its maples', ginkgo: 'its tall ginkgo trees', cedar: 'its great cedars', birch: 'its white birches and heather', bamboo: 'its groves of bamboo' };
const WORLD = LAND ? `The world: ${LAND.name}, a river valley one mountain pass from the hamlet of Kawabe, in an old Japan that never was. ${LAND.intro}${KNOWN[LAND.biome] ? ' The valley is known for ' + KNOWN[LAND.biome] + '.' : ''} Its river is called ${LAND.names.river}; its ponds are ${LAND.names.pond1} and ${LAND.names.pond2}; its hills are ${LAND.names.hill1} and ${LAND.names.hill2}. Four shrines keep the voices of the seasons, and here all four are awake: the year turns as it should. A wayfarer with a pilgrim's staff, who is the player, has come over the pass by the far road and is helping a new village take root. In Kawabe the year once stopped, in a stillness called the Hush; people here know of that only as travellers' talk. Grey "still things" sometimes drift down from the passes at night: hopping stillstones, and pale wisps that shrink from lantern light. Nobody here knows anything of the modern world.` : HOME_WORLD;
const KEEPER = (LAND && LAND.keeper && LAND.keeper.name) || 'Old Toki', TEMPER = ['dry-witted and warm', 'brisk and kindly', 'slow-spoken and sly', 'cheerful and a little deaf', 'stern, with a soft spot for travellers'];
const LORE = LAND ? `True things ${KEEPER} knows, which she must not contradict: The staff strikes; three blows in a row end in a wide sweep; a roll slips past harm. An ember lantern's flare snuffs wisps and kindles cold lanterns; a waking bell stuns still things. Those two are gifts of the shrines of Kawabe, over the pass: the shrines here have none to give. Resting at a shrine restores blossoms. Eight river pearls are hidden about this valley; every four knit into a new blossom. She sells a blossom charm for 60 mon, and timber and stone for the village for 20 mon. The west bank can only be reached by a bridge, which the village will raise at the carpenter's mark by the river. Travellers come up the road with errands of their own. The far road, where the road leaves the valley in the south, climbs to the pass: it leads back to Kawabe and on to valleys nobody here has seen.` : HOME_LORE;
const DOING = ['foraging', 'resting', 'seeking company', 'working', 'wandering further out', 'teaching the young'];
const WHY = { 'is hungry': 'they are hungry', 'is tired': 'they are tired', 'wants company': 'they want company', 'wants something to do': 'their hands want work', 'stores are low': 'the village stores are low', 'it is night': 'it is night', 'settling in': 'they are still settling in' };
const level = (x) => (x > 0.66 ? 'high' : x > 0.33 ? 'middling' : 'low');
const clean = (t, max = 420) => String(t || '').replace(/^[\s"'\u201c\u2018*]+|[\s"'\u201d\u2019*]+$/g, '').replace(/\s+/g, ' ').slice(0, max);

export function createTalk(Q) {
  const { X, H, U, sound } = Q, { S, brain } = X;
  let sample = null, avail = 'wait', enabled = true, coolUntil = 0, giftAt = 0, lastTale = '', heard = false;
  (async () => {                                                        // the platform's object can arrive after the page's own scripts
    for (let i = 0; i < 120 && !window.claude?.use; i++) await new Promise(r => setTimeout(r, 250));
    try { sample = window.claude?.use ? await window.claude.use('sample') : null; } catch { sample = null; }
    avail = typeof sample === 'function' ? 'ok' : 'none';
  })();
  // what went wrong, said once in plain words; a refusal ends the voices, a rate limit rests them for a while
  let told = '';
  const fail = (e) => {
    const code = String((e && (e.code || e.message)) || 'error'); let msg = '';
    if (code === 'not_granted') { avail = 'none'; msg = 'Voices by Claude are off: they were not allowed here. The written lines stand in.'; }
    else if (code === 'rate_limited') { coolUntil = performance.now() + 180000; msg = 'The voices are resting for a few minutes. The written lines stand in.'; }
    else if (code !== 'left') msg = `The voices did not answer (${code.slice(0, 40)}). The written lines stand in.`;
    if (msg && told !== code) { told = code; X.toast(msg); }
  };
  // one request with a deadline of its own, whether or not the far side honours being stopped
  const ask = (input, opts, ms) => {
    const ac = new AbortController(); let timer = 0, stopped = false;
    const late = new Promise((res, rej) => { timer = setTimeout(() => { ac.abort(); rej({ code: 'timeout' }); }, ms); });
    const reply = Promise.race([sample(input, { ...opts, signal: ac.signal }), late]).then((r) => { clearTimeout(timer); return r; }, (e) => { clearTimeout(timer); throw stopped ? { code: 'left' } : e; });
    return { reply, stop: () => { stopped = true; clearTimeout(timer); ac.abort(); } };
  };
  const can = () => avail === 'ok' && enabled && performance.now() > coolUntil;
  const season = () => `${X.weather.say()}${LAND ? `, in ${LAND.name}` : Q.story.done ? '. The Year Bell rings again and the seasons keep step' : ['. The Year Bell is silent and the seasons wander', '. One shrine is awake; the seasons still wander', '. Two shrines are awake', '. Three shrines are awake', '. All four shrines are awake, the river is ice, and winter holds until the bell is rung'][Q.story.stage()]}`;
  const hour = () => { const h = S.hv; return h < 5 || h > 21 ? 'night' : h < 8 ? 'early morning' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'; };
  const village = () => { const hs = S.buildings.filter(b => b.kind === 'house' && b.done).length, br = S.buildings.some(b => b.kind === 'bridge' && b.done), news = S.chronicle.slice(0, 2).map(e => e.text).join('. '); return `The village: ${S.villagers.length} people in ${hs} house${hs === 1 ? '' : 's'}${br ? ', and a new bridge over the river' : ''}.${news ? ' Lately: ' + news + '.' : ''}`; };
  const wayfarer = () => { const g = Q.story.goal(); return `The wayfarer${Q.look2?.called ? `, whose name is ${Q.look2.called} (people who know them use it)` : ''}: ${H.hp / 2} of ${H.max / 2} blossoms of health; known hereabouts as ${Q.path.samurai() ? 'a samurai, and treated with respect' : 'a ' + Q.path.view().rank.name.toLowerCase()}${Q.gear.worn('body') ? `, wearing ${Q.gear.kind(Q.gear.worn('body')).toLowerCase()}` : ', in a straw hat and cape'}; carries a pilgrim's staff${H.lantern ? ', an ember lantern' : ''}${H.bell ? ', a waking bell' : ''}; in the pack: ${Q.pack.words()}; ${H.mon} mon in the purse.${g ? ' The wayfarer\'s task now: ' + g.text + '.' : ''}${company()}`; };
  const company = () => { try { return (Q.company?.parley.lore() || '') + (Q.band?.brief() || '') + (Q.orders?.brief() || '') + (Q.voyage?.brief() || '') + (Q.gates?.brief() || '') + (Q.teller?.brief() || '') + (Q.wonders?.brief() || ''); } catch { return ''; } };
  const where = () => `Where things lie from where they stand: ${Q.story.places()}.`;

  // ---- memory: what this speaker and the wayfarer said before, and village talk that sounds like the matter in hand
  const quote = (t) => String(t).replace(/["\u201c\u201d\r\n]+/g, ' ').trim();
  const past = (id, name) => { const m = brain ? brain.saidBy(id, 2) : []; return m.length ? `What ${name} remembers of earlier talks with the wayfarer (${name} may refer back to them): ${m.map(e => `the wayfarer said "${quote(e.q)}" and ${name} answered "${quote(e.a)}"`).join('; ')}.` : ''; };
  const hearsay = (id, name, line, since) => {
    if (!brain) return ''; const hit = brain.recallSaid(line, 1, (e) => e.id < since && e.who !== id)[0];
    return hit ? ` (Village talk ${name} has heard: when the wayfarer said "${quote(hit.q)}", ${hit.name} answered "${quote(hit.a)}". ${name} may agree, differ or add to it.)` : '';
  };

  const TICK = { Spring: 0, Summer: 2, Autumn: 4, Winter: 5 }, WORK = ['gathering food', 'resting', 'keeping company', 'working at their trade', 'walking further out', 'teaching the young'];
  const loreSays = (v, age) => {                                        // what the village's shared lore, a small learned network, would advise this person just now
    try { const m = X.minds, look = m && m.ready ? m.lore.outlook(v.needs, S.season === 'Winter' ? 0.8 : 0.1, S.res.rice < S.villagers.length * 0.6, TICK[S.season] ?? 0, age) : null; if (!look) return '';
      let best = 0; for (let i = 1; i < (age > 38 ? 6 : 5); i++) if ((i !== 3 || age >= 14) && look[i] > look[best]) best = i;
      return `Village lore, the sum of what everyone here has lived, holds that for someone in ${v.name}'s state ${WORK[best]} pays best at this time of year${best === v.now ? ', which is what ' + v.name + ' is doing' : ''}.`; } catch { return ''; }
  };

  function tools(v, favourOK) {
    const list = [{ name: 'point_out', description: 'Mark on the wayfarer\'s map the nearest thing of one kind that the speaker knows of. Use it when the wayfarer asks where such a thing is, or what the speaker has seen. It returns where the thing lies: say that in the reply.',
      inputSchema: { type: 'object', properties: { what: { type: 'string', enum: ['river pearl', 'hush-knot', 'sleeping shrine', 'old place'] } }, required: ['what'] },
      execute: ({ what } = {}) => (what === 'old place' ? Q.sites?.rumour() : Q.story.pointOut(String(what))) || 'the speaker knows of none left' }];
    if (v) list.push({ name: 'give_gift', description: 'Hand the wayfarer a small gift from the speaker: a rice ball, which mends one blossom of health, or a few mon coins. Use it at most once, and only when the speaker is truly moved to: the wayfarer is hurt, or has been kind.',
      inputSchema: { type: 'object', properties: { gift: { type: 'string', enum: ['rice ball', 'coins'] } }, required: ['gift'] },
      execute: ({ gift } = {}) => { if (performance.now() < giftAt) return 'the speaker has nothing to spare just now'; giftAt = performance.now() + 90000; if (gift === 'coins') { H.mon += 5; sound.sfx('coin'); X.toast(`${v.name} presses five mon into your hand.`); return 'given: five mon'; } if (H.hp >= H.max && Q.pack.add('rice', 1, true)) { sound.sfx('item'); X.toast(`${v.name} gives you a rice ball for the road. It is in your pack.`); return 'given: a rice ball, which the wayfarer puts away for later'; } H.hp = Math.min(H.max, H.hp + 2); sound.sfx('heal'); X.toast(`${v.name} gives you a rice ball. One blossom mends.`); return 'given: a rice ball; the wayfarer looks better for it'; } });
    if (v && favourOK) list.push({ name: 'ask_favour', description: `Ask the wayfarer one small favour on ${v.name}'s behalf. Use it only when the wayfarer offers help or asks what troubles ${v.name}, and only once. It returns whether the favour was taken up and what thanks were promised: say both in the reply.`,
      inputSchema: { type: 'object', properties: { task: { type: 'string', enum: ['lay still things to rest', 'break hush-knots', 'find a river pearl'] }, count: { type: 'integer', minimum: 1, maximum: 5 } }, required: ['task'] },
      execute: ({ task, count } = {}) => Q.story.askFavour(v, String(task), count) });
    if (v && Q.promises) list.push(...Q.promises.tools(v));
    return list;
  }
  // one conversation: the speaker answers, then the player may say more (a suggestion, or a line of their own)
  // o.over(): true once a tool has settled the matter, after which there is nothing more to say
  function converse(who, id, brief, opening, hints, kit, fallback, onEnd, o = {}) {
    let req = null, turns = 0, left = hints.slice(), asked = ''; const since = brain ? brain.sayStats().mark : 0;
    const ui = U.chat(who, () => { req?.stop(); onEnd?.(); }), msgs = [{ role: 'user', content: brief + '\n\n' + opening }], bye = [{ label: o.end || 'Farewell' }];
    const live = kit.map(t => ({ ...t, execute: (a) => (ui.open() ? t.execute(a) : 'the wayfarer has already walked away') }));      // nothing happens behind a closed conversation
    const turn = async () => {
      ui.busy(bye);
      try {
        req = ask(msgs, { modelTier: 'default', cache: false, tools: live, ...(o.img && turns === 0 ? { images: [o.img] } : {}), onText: ({ text } = {}) => ui.text(clean(text)) }, heard ? 30000 : 75000);      // the first answer may wait on a permission prompt
        const r = await req.reply; heard = true; if (!ui.open()) return;
        const text = clean(r && r.text) || '\u2026'; msgs.push({ role: 'assistant', content: text }); turns++;
        if (asked && brain && !o.asks && text.length > 3) { try { brain.hear(id, who, asked, text, S.year); } catch { /* memory is a nicety */ } } asked = '';
        const over = !!(o.over && o.over()), more = turns < (o.turns || 6) && !over ? (q) => { left = left.filter(s => s !== q); asked = quote(String(q).slice(0, 140)); let heard2 = ''; if (!o.asks) try { heard2 = hearsay(id, who, asked, since); } catch { /* none */ } msgs.push({ role: 'user', content: (o.asks || 'The wayfarer says: ') + asked + heard2 }); turn(); } : null;
        ui.done(text, over ? [{ label: 'Go on' }] : bye, more, left.slice(0, 3));
      } catch (e) {
        if (!ui.open()) return; fail(e);
        if (turns === 0) { ui.close(); fallback(); }                    // nothing was said yet: the written lines stand in
        else ui.done(`${who} has fallen quiet.`, bye);
      }
    };
    turn();
  }
  function villager(v, paid, fallback, onEnd) {
    const d = X.agents.describe(v), nm = (id) => (S.villagers.find(o => o.id === id) || {}).name, age = X.ageOf(v), adult = age >= 14, f = Q.story.favour();
    const ties = [v.partner === 'you' && 'married to the wayfarer', v.partner && nm(v.partner) && 'partner ' + nm(v.partner), v.friend && nm(v.friend) && 'friend ' + nm(v.friend), v.mentor && nm(v.mentor) && 'mentor ' + nm(v.mentor)].filter(Boolean).join(', ') || 'none close yet';
    const what = age < 14 ? `a child of ${age}` : `aged ${age}, ${v.role === 'elder' ? 'an elder' : 'a ' + v.role}`;
    const who = `About ${v.name}: ${what}${v.clan && v.clan !== v.name ? ', of ' + v.clan + '\'s line' : ''}${X.agents.leaderOf() === v ? ', who leads the village council' : ''}. Ties: ${ties}. At this moment: ${DOING[v.now] || 'out walking'}, because ${WHY[v.why] || 'it is that sort of day'}. Hunger ${level(v.needs.hunger)}, tiredness ${level(v.needs.rest)}, loneliness ${level(v.needs.social)}, restlessness ${level(v.needs.purpose)}; spirits ${level(d.well)}. Thinks of themself as best at ${d.best.toLowerCase()} and weakest at ${d.worst.toLowerCase()}.${v.trial ? ` This year ${v.name} is trying a change of habit: ${v.trial.what}.` : ''}`;
    const fav = paid ? `${v.name} had asked the wayfarer to ${paid.text}, and the wayfarer has just done it. ${v.name} is glad and grateful, and has just handed over the promised ${paid.pay} mon.`
      : f && f.by === v.id ? `${v.name} earlier asked the wayfarer to ${f.text}: ${f.got} of ${f.n} done so far.`
      : f ? `The wayfarer is already doing a favour for ${f.who}.`
      : adult ? `If the wayfarer offers help, ${v.name} may ask one small favour with the ask_favour tool, choosing what fits ${v.name}'s own worries.` : '';
    converse(v.name, v.id, [`You are writing the spoken lines of ${v.name}, a villager.`, rules(v.name), WORLD, `Now: ${season()}. It is ${hour()}.`, who, X.soc?.brief(v), X.civic?.brief(v) + Q.street.brief(v), Q.promises?.about(v), Q.legends?.brief(v), Q.missions?.brief(), loreSays(v, age), village(), wayfarer(), where(), Q.sites?.lore(), Q.foes?.brief(false), fav, past(v.id, v.name)].filter(Boolean).join('\n'),
      paid ? `The wayfarer comes back to ${v.name} with the favour done.` : `The wayfarer walks up and greets ${v.name}.`,
      paid ? ['It was no trouble.', 'How are you faring?'] : ['How are you faring?', 'What have you seen out there?', ...(!f && adult ? ['Can I help with anything?'] : [])],
      tools(v, !f && !paid && adult), fallback, onEnd);
  }
  function keeper(hint, fallback, onEnd) {
    const key = LAND ? 'keeper-' + LAND.id : 'toki';
    const who = LAND ? `You are writing the spoken lines of ${KEEPER}, who keeps the stone lantern by the road in the valley of ${LAND.name}: an old woman, ${TEMPER[((LAND.keeper && LAND.keeper.temper) | 0) % TEMPER.length]}, who speaks plainly.`
      : 'You are writing the spoken lines of Old Toki, keeper of the shrines: an old woman, dry-witted and warm, who speaks plainly and likes a short saying.';
    converse(KEEPER, key, [who, rules(KEEPER), WORLD, `Now: ${season()}. It is ${hour()}.`, LORE, `What she would have the wayfarer do next: ${hint}`, Q.missions?.brief(), village(), wayfarer(), where(), Q.sites?.lore(), Q.foes?.brief(true), Q.folk?.brief?.(), past(key, KEEPER)].filter(Boolean).join('\n'),
      `The wayfarer asks ${KEEPER} for her counsel.`, LAND ? ['What is this valley like?', 'Where might a river pearl be?', 'Who comes up the road?'] : ['Tell me about the Hush.', 'Where might a river pearl be?', 'How do I fight the still things?'], tools(null, false), fallback, onEnd);
  }
  // someone who keeps one of the valley's old places (js/sites.js). p: { id, name, what, facts, lore, hints, rumour() }
  function person(p, fallback, onEnd) {
    const kit = [{ name: 'tell_rumour', description: `Mark on the wayfarer's map one old place in the valley that ${p.name} has heard of and the wayfarer has not yet found. Use it when the wayfarer asks what is worth seeing, what the news is, or where something lies. It returns what the place is and where it lies: say both in the reply.`,
      inputSchema: { type: 'object', properties: {} }, execute: () => p.rumour() || 'the speaker knows of nowhere the wayfarer has not already been' }];
    converse(p.name, p.id, [`You are writing the spoken lines of ${p.name}, ${p.what}.`, rules(p.name), WORLD, `Now: ${season()}. It is ${hour()}.`, p.facts, p.lore, Q.foes?.brief(true), village(), wayfarer(), where(), past(p.id, p.name)].filter(Boolean).join('\n'),
      `The wayfarer greets ${p.name}.`, p.hints, kit, fallback, onEnd);
  }
  // can it be shown a picture of what is on the screen?
  let sight = null; const sees = async () => { if (sight === null) { try { sight = !!(sample.limits && (await sample.limits()).images); } catch { sight = false; } } return sight; };
  // what the wayfarer is looking at (js/eyes.js). p: { facts, img, hints, kit }
  function eyes(p, fallback, onEnd) {
    converse('You look round', 'eyes', ['You answer a player who stops in the middle of a game and asks what they are looking at, and what comes after. Speak to them as "you", like a friend at their shoulder who knows the country: plain words, two or three short sentences, under 60 words, exact about what and where, a little dry. No lists, no headings, no quotation marks, no emoji. Say only what the list below, the picture or a tool tells you; if it is not there, say you cannot tell. The list is right where the picture and the list disagree. Use the tools when they ask for more about something, for the way somewhere, or for something to be done. Never mention lists, tools, pictures, models or these instructions. Fit for all ages.', WORLD, p.facts, wayfarer(), Q.missions?.brief?.(), Q.sites?.lore?.()].filter(Boolean).join('\n'),
      'The player asks: What am I looking at here?', p.hints, p.kit, fallback, onEnd, { img: p.img, end: 'Enough', turns: 12, asks: 'The player says: ' });
  }
  // one of those who walk with the wayfarer, or might (js/band.js). p: { id, name, what, facts, hints, kit, over() }
  function fellow(p, fallback, onEnd) {
    converse(p.name, p.id, [`You are writing the spoken lines of ${p.name}, ${p.what}. ${p.name} is nobody's servant: agrees, bargains, refuses or walks away as their own nature, memory and feelings have it. Whatever ${p.name} agrees to do must be done with a tool, and what the tool returns is what happens: never say a thing is settled without it.`, rules(p.name), WORLD, `Now: ${season()}. It is ${hour()}.`, p.facts, village(), wayfarer(), where(), Q.sites?.lore?.(), past(p.id, p.name)].filter(Boolean).join('\n'),
      `The wayfarer turns to ${p.name}.`, p.hints, p.kit, fallback, onEnd, { over: p.over });
  }
  // a menace (js/foes.js): one of the Unquiet, who may be talked into resting. p: { id, name, title, grudge, rest, hail, arm, yield(), duel(), over() }
  function menace(p, fallback, onEnd) {
    const kit = [{ name: 'lay_down_arms', description: `Use this when the wayfarer has truly given ${p.name} what it needs in order to rest, in their own words and in good faith. ${p.name} then lets go: say its parting words in the reply.`, inputSchema: { type: 'object', properties: {} }, execute: () => { p.yield(); return `${p.name} lowers its ${p.arm} and is ready to rest: say a few parting words`; } },
      { name: 'raise_arms', description: `Use this when the wayfarer mocks, threatens or lies to ${p.name}, asks for a fight, or after three exchanges that came no nearer to what it needs. The duel begins as soon as the reply ends: say so in the reply.`, inputSchema: { type: 'object', properties: {} }, execute: () => { p.duel(); return `${p.name} raises its ${p.arm}: the duel begins`; } }];
    converse(p.name, p.id, [`You are writing the spoken lines of ${p.name} ${p.title}: one of the Unquiet, the masked remnant of an old warrior, who has made its stand in the valley, ${p.arm} in hand. It is proud, weary and sad, not wicked, and speaks in short, old-fashioned sentences.`, rules(p.name), WORLD, `Now: ${season()}. It is ${hour()}.`,
      `What keeps it here: ${p.grudge}`, `What would let it rest: ${p.rest} It never says this outright: the wayfarer must come to it. If they do, in their own words and in good faith, use lay_down_arms. If they mock or threaten, or the talk has gone nowhere, use raise_arms.`, wayfarer()].join('\n'),
      `${p.name} has just said: ${quote(p.hail)} The wayfarer steps closer to speak.`, ['Why are you here?', 'What would let you rest?', 'I do not want to fight you.'], kit, fallback, onEnd, { over: p.over });
  }
  // the journal: the journey so far, as the village would tell it
  async function tale(el, after) {
    if (!can() || el.dataset.busy) return; el.dataset.busy = '1'; el.textContent = '\u2026';
    const names = S.villagers.slice(0, 6).map(v => v.name).join(', '), n = Q.story.stage(), T = Q.story.T;
    const here = LAND ? `Facts. The wayfarer came over the mountain pass from Kawabe into the valley of ${LAND.name}. ${S.buildings.some(b => b.kind === 'bridge' && b.done) ? 'A bridge has been raised over its river.' : 'There is no bridge over its river yet.'} Errands done for travellers on the road: ${Q.missions ? Q.missions.done : 0}. River pearls found here: ${T.pearls.length} of 8. Hush-knots broken here: ${T.knots.length}. ${village()} Some of the villagers: ${names}.` : '';
    const facts = here || `Facts. Shrines woken so far: ${n} of 4 (${['none yet', 'Spring', 'Spring and Summer', 'Spring, Summer and Autumn', 'all four'][n]}). ${Q.story.done ? 'The wayfarer beat the Hush on the frozen river and rang the Year Bell; the year turns again.' : 'The Year Bell is still silent.'} Still things laid to rest: ${Q.stats.kills}. River pearls found: ${T.pearls.length} of 8. Hush-knots broken: ${T.knots.length}. ${village()} Some of the villagers: ${names}.`;
    try {
      const r = await ask(['Tell the wayfarer\'s journey so far as a village storyteller would, to children by a fire: four sentences, under 90 words, past tense, plain prose, no title, no list, no quotation marks. Use only the facts given; invent no events, places or names.', WORLD, facts].join('\n'), { modelTier: 'default', onText: ({ text } = {}) => { el.textContent = clean(text, 700); } }, 40000).reply;
      lastTale = clean(r && r.text, 700); el.textContent = lastTale || 'The fire has burned low. Ask again later.';
    } catch (e) { fail(e); el.textContent = 'The storyteller is resting. Ask again later.'; }
    delete el.dataset.busy; after?.();
  }
  // a piece of writing for the game itself (a traveller and their errand): the text, or null if the voices cannot be had just now
  const write = async (prompt, ms = 45000) => { if (!can()) return null; try { const r = await ask(prompt, { modelTier: 'default', cache: false }, heard ? ms : Math.max(ms, 75000)).reply; heard = true; return r && typeof r.text === 'string' ? r.text : null; } catch (e) { fail(e); return null; } };
  return { write, can, sees, eyes, villager, keeper, person, fellow, menace, tale, get lastTale() { return lastTale; }, state: () => (avail === 'ok' ? (enabled ? 'On' : 'Off') : avail === 'wait' ? 'Checking' : 'Not available here'), get ok() { return avail === 'ok'; }, get on() { return enabled; }, set on(v) { enabled = !!v; } };
}
