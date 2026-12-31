// The winter record (docs/adr/0062): the long story out in the country. Six records are kept at the great places (js/landmarks.js).
// Whichever place is read first gives the first of them, so they are always heard in order. A castle's lord has a part in it, and
// with all six the wayfarer decides what is done with what they say. It joins the tale of the one who became Gokuen Shura.
export const RECORDS = [
  { title: 'Seven healers', card: 'The court did send help',
    lines: ['The stone is warm. For a moment you are somebody else, writing by a poor lamp.',
      ['Onoe, a physician', 'First snow. The court has sent us after all: seven of us, with fever bark and clean linen.'],
      ['Onoe, a physician', 'If the sickness is what I think, it is bad for a month and then it goes. Nobody need die of it who is kept warm.'],
      ['Onoe, a physician', 'We reach the mountain road tomorrow.']],
    ask: 'Nobody in that village ever saw them. What do you hold on to?', picks: ['Somebody tried.', 'Somebody stopped them.'] },
  { title: 'The closed gate', card: 'Turned back below the mountain',
    lines: ['A wooden gate in falling snow. The man behind it holds a key and does not look up.',
      ['Onoe, a physician', 'We carry the court\u2019s own letter.'],
      ['The gate warden', 'And I carry my lord\u2019s. Nothing from the mountain passes my gate, and nothing goes up to it.'],
      ['The gate warden', 'Go home. Please. I have children.'],
      'He bars the gate. He counts their lanterns as they go back down, and counts them again every night for the rest of his life.'],
    ask: 'What was the man at the gate?', picks: ['Frightened, as anyone would be.', 'A man with a key, who chose.'] },
  { title: 'Forty mornings', card: 'The man who asked for healers',
    lines: ['Stone walls and a high window. A man kneeling, and a guard with a bowl of rice.',
      ['The prisoner', 'My name is Akihiro. I say it so that you will have it. Will you ask them again for healers?'],
      ['The guard', 'I asked yesterday.'],
      ['The prisoner', 'Thank you. Ask today.'],
      'The guard asks on thirty-nine mornings. On the fortieth there is smoke in the north, and he finds that he cannot say so.'],
    ask: 'He asked for others and never for himself. What was he owed?', picks: ['To be heard.', 'An open door.'] },
  { title: 'The seal', card: 'What the Emperor was told',
    lines: ['A cold hall. A young clerk grinding ink, trying to be furniture.',
      ['Minister Oguro', 'Your healers are lost, Majesty. The sickness is in the second valley.'],
      'Neither thing is so. The minister has not asked where the healers are. It is easier to have lost them than to say a friend turned them back.',
      ['The Emperor', 'If none can be saved, let none carry it down.'],
      'The seal is very small. It makes almost no sound.'],
    ask: 'The Emperor never left his hall. Does that excuse him?', picks: ['He was deceived.', 'He never asked to see.'] },
  { title: 'The river road', card: 'One healer went round',
    lines: ['Black water and a ferry pole. Behind, a red light under the clouds.',
      ['The ferryman', 'Seven went up and six came down. This one went round by the river.'],
      ['Onoe', 'Row. Don\u2019t look back. She is asleep and I want her to stay asleep.'],
      'A little girl under a physician\u2019s cloak. In her sleep she keeps feeling in her sleeve for something that is not there.'],
    ask: 'One child, out of a whole village.', picks: ['One counts.', 'One is not enough.'] },
  { title: 'Foxes', card: 'A woman who carves every winter',
    lines: ['Shavings on a swept floor. A grown woman turns a small knife round an ear.',
      ['The carver', 'I don\u2019t remember his face. I remember his hands, and a knife, and the curls of wood.'],
      ['The carver', 'Mother Onoe says he went to fetch help. So each winter I put one on the sill, facing the mountain, in case he is still on his way.'],
      'Wooden foxes, one for every winter since. It is a long sill.'],
    ask: 'He never knew she lived. What do you wish for her?', picks: ['Let her keep what she has.', 'That somebody had told them both.'] },
];
// what a lord says when the wayfarer comes with so many of them
const SO_FAR = ['', 'So the court did send them. I had hoped that part was false.', 'A gate. Yes. I was afraid it would be a gate.',
  'Forty mornings. We were taught that he raved.', 'Oguro. His family still sends mine pears at new year.', 'A child. Go on. Do not stop now.'];
const KEY = 'kawabe-saga';

export function createSaga(Q) {
  const { X, H, U, sound } = Q, { beyond, toast } = X, Z = {};
  const read = () => { try { const d = JSON.parse(localStorage.getItem(KEY) || '{}'); return d && typeof d === 'object' ? d : {}; } catch { return {}; } };
  const blank = () => ({ on: 0, read: [], picks: [], done: 0 });
  const S = (() => { const d = read().w?.[beyond.seed]; return { ...blank(), ...(d && typeof d === 'object' ? d : {}) }; })();
  if (!Array.isArray(S.read)) S.read = []; if (!Array.isArray(S.picks)) S.picks = [];
  const keep = () => { try { const d = read(); d.w = d.w || {}; d.w[beyond.seed] = S; localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* for this visit only */ } };
  Z.state = S;
  Z.forget = () => { Object.assign(S, blank()); keep(); };
  const say = (lines, then, opts) => U.say(lines.map((l) => (typeof l === 'string' ? ['', l] : l)), then, opts);
  const count = () => Math.min(RECORDS.length, S.read.length);

  // the stone at a great place (p) is read
  Z.read = (p) => {
    if (S.read.includes(p.key)) return say(['You have had what this place was keeping.']);
    if (count() >= RECORDS.length) return say(['The stone is quiet. You already carry all six.']);
    const i = count(), m = RECORDS[i];
    U.card(m.title, m.card, 'A record'); sound.sfx('awake');
    const choose = (c) => {
      if (S.read.includes(p.key)) return;
      S.read.push(p.key); S.picks[i] = c; S.on = 1; keep(); Q.path.gain(25);
      toast(count() < RECORDS.length ? `Written in your journal: ${m.card.toLowerCase()} (${count()} of 6). Another place remembers more.` : 'All six records. Take them to the lord of a castle.');
    };
    say(m.lines.concat([['', m.ask]]), null, m.picks.map((label, c) => ({ label, pri: !c, act: () => choose(c) })));
  };

  // a word with the lord of a castle
  Z.lord = (who) => {
    const n = who.name;
    if (S.done) return say([[n, S.done === 1 ? 'They read it at the gate yesterday again. People stand with their hats off.' : 'No word from the capital yet. A young man is taking his time over it, and he should.']]);
    if (!S.on) return say([[n, 'You have walked a long way, and you look like somebody who stops to read old stones.'],
      [n, 'There is a thing my family does not say. One winter a mountain village was burned on the Emperor\u2019s order, for a sickness.'],
      [n, 'The great trees and stones of this country remember what people were careful to forget. Six of them will tell it, if you ask in turn.']], null,
      [{ label: 'I will ask them.', pri: true, act: () => { S.on = 1; keep(); toast('The winter record. A gold thread stands over the nearest place that remembers.'); } }, { label: 'Another time.' }]);
    if (count() < RECORDS.length) return say([[n, count() ? `${count()} of the six. ${SO_FAR[count()]}` : 'Nothing yet? Look for the great tree, the standing stones, a gate where no house is.']]);
    const justice = S.picks.filter((c) => c === 1).length;
    say([[n, 'Sit. You have all six. I can see it on you.'],
      [n, 'The warden at that gate was my family\u2019s man, and the lord who gave him his order was my family.'],
      [n, justice > 3 ? 'You have not been gentle with any of them, I think. Good. Do not be gentle with me.' : 'You have been kinder to them than I would have been. I am grateful, and I do not deserve it.'],
      [n, 'The record is yours now, not mine. What will you do with it?']], null,
      [{ label: 'Read it aloud at the gate', pri: true, act: () => end(1, n) }, { label: 'Carry it to the Emperor alone', act: () => end(2, n) }, { label: 'Not yet' }]);
  };
  function end(how, n) {
    if (S.done) return;
    S.done = how; keep(); H.mon += 300; Q.path.gain(150); Q.pack.add('ward', 3, true); sound.sfx('toll'); X.persist();
    say(how === 1
      ? [[n, 'Then my name is read with it. I have kept it clean a long while. Let it be true instead.'], 'By evening there is a crowd at the gate, and nobody in it is talking.']
      : [[n, 'He is a young man who has never been told. Go gently. Take my seal, so that they will let you in.'], 'When the Emperor\u2019s road opens, this is what you will carry down it.'],
    () => U.card('The winter record', how === 1 ? 'Read where anybody may hear it' : 'Sealed, for one man', 'A story told'));
  }

  // where the story points next, if it is being followed
  let at = null, t = 0;
  Z.goal = () => {
    if (!S.on || S.done) return null;
    if (performance.now() > t) {
      t = performance.now() + 1500; at = null; let bd = 1e9;
      if (count() < RECORDS.length) {
        for (const p of beyond.marksNear(H.x, H.z, 1300)) { const d = Math.hypot(p.sx - H.x, p.sz - H.z); if (d < bd && !S.read.includes(p.key)) { bd = d; at = { x: p.sx, z: p.sz, text: `The winter record, ${count()} of 6: ${p.name}` }; } }
      } else {
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const g = beyond.greatAt(Math.floor(H.x / 640) + i, Math.floor(H.z / 640) + j); if (g?.kind !== 'castle') continue; const d = Math.hypot(g.x - H.x, g.z - H.z); if (d < bd) { bd = d; at = { x: g.x, z: g.z, text: `Take the winter record to the lord of ${g.name}` }; } }
      }
    }
    return at;
  };
  Z.journalHTML = () => {
    if (!S.on) return '';
    const rows = RECORDS.slice(0, count()).map((m) => `<li><b>${m.title}.</b> ${m.card}.</li>`).join('');
    const end = S.done === 1 ? 'You read it aloud at a castle gate.' : S.done === 2 ? 'You carry it sealed, for the Emperor alone.' : count() < RECORDS.length ? 'Great trees, standing stones and lonely gates remember the rest.' : 'All six are yours. A castle\u2019s lord should hear them.';
    return `<h3>The winter record \u00b7 ${count()} of 6</h3>${rows ? `<ul>${rows}</ul>` : ''}<p>${end}</p>`;
  };
  return Z;
}
