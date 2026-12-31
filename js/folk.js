// The six of Takenomori, who live in the valley by name: Chiyo the tea merchant, Gen the carpenter, Suzu the shrine attendant, Isamu the samurai,
// Koharu the dancer and Ren the monk (the player's Collection 02; their bodies are in cast/). Each has
//   a past      told a part at a time, as they come to trust the wayfarer;
//   a memory    of what the wayfarer did, kept as short notes and found again by likeness of wording (RuVector: js/brain.js). What was said
//               in talk written by Claude is kept there too (js/talk.js);
//   a habit     of expecting the wayfarer: three small networks (ruv-FANN: js/minds.js) learn at what hours the wayfarer comes to whom,
//               what for, and, at Isamu's drill, which cut the wayfarer will choose next.
// If ruv-FANN did not load, plain counting stands in for the networks, and plain search for RuVector. Nothing here is needed for the story. (docs/adr/0039)
import { M as MAT, MB, LAND } from './geo.js';
import { buildPerson, FIG } from './people.js';
import { createPlayer } from './anim.js';
import { ITEMS } from './items.js';

const pick = (a) => a[Math.random() * a.length | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const made = (fn) => { const mb = new MB(); fn(mb); return mb.finish(); };
const WOOD = [0.40, 0.29, 0.19], PALE = [0.74, 0.62, 0.44], STRAW = [0.80, 0.68, 0.40], RED = [0.74, 0.17, 0.13], IRON = [0.20, 0.21, 0.24], WHITE = [0.93, 0.91, 0.86], STONE = [0.52, 0.53, 0.50];
const ORDER = ['chiyo', 'gen', 'suzu', 'isamu', 'koharu', 'ren'];
const WHAT = ['to talk', 'for what they offer', 'with a gift', 'for the story'], K = WHAT.length, IN = 14;      // what the wayfarer comes for (the second network's four answers)
const OFFER = { chiyo: 'tea', gen: 'offcuts', suzu: 'a blessing', isamu: 'Three Cuts', koharu: 'a dance', ren: 'the way' }, forWhat = (id, k) => (k === 1 ? 'for ' + OFFER[id] : WHAT[k]);
const CUTS = ['High cut', 'Low sweep', 'Thrust'], CUT_ACT = ['swing1', 'kick3', 'slash'];                              // High cut beats low sweep, low sweep beats thrust, thrust beats high cut
const GIFTS = ['cake', 'bun', 'rice', 'tea', 'fish', 'mushroom', 'ginger', 'flask', 'carrot', 'ward', 'comb', 'timber'];
const TRUST = [[0, 'a stranger'], [12, 'an acquaintance'], [30, 'good company'], [55, 'a friend'], [80, 'a trusted friend']], NEED = [0, 25, 55];
const FORTUNE = ['Great blessing. Whatever you were going to do, do it today.', 'Blessing. A door you have walked past will be open.', 'Small blessing. Somebody is glad you came by, and has not said so.',
  'Blessing to come. Not yet. But it has your name on it.', 'Half a blessing. The other half is in your own pocket.', 'Uncertain. The paper is blank on one side. Turn it over, it says. So do.'];

// ---------------------------------------------------------------- who they are
const SIX = {
  chiyo: { name: 'Chiyo', role: 'the tea merchant', them: 'her', c: '#2f9c8f', unmet: 'A tea seller', rum: 'Somebody has set down two tea chests by the stone lantern.', idle: ['receive', 1.4, 9],
    what: 'a tea merchant of thirty-five who walks the road between the valleys with two chests on a pole and has been held in this one since the passes closed; warm, shrewd, quick to laugh, and never forgets what anybody drinks',
    truth: 'she sells tea by the cup beside the stone lantern; her family have carried tea over the same twelve valleys for three generations; she is fond of Old Toki and cheats her at nothing',
    first: ['Sit down before you fall down. No, there. That is the dry end.', 'Chiyo. Tea, by the cup or by the measure. My mother carried these chests, and hers before her.', 'The first cup is the price of your name and where you have come from. I collect those.'],
    again: ['Back again. Good. The kettle was getting lonely.', 'There you are. I had half a cup poured for nobody.', 'You walk like someone who wants something hot. I am rarely wrong.'],
    waited: ['About this time, I said to the kettle. And here you are.', 'I had it poured before I saw you. Do not tell me I am clever. I know.'], long: 'Days! I thought the road had eaten you. Sit.',
    tale: [['Twelve valleys, two a month, three generations of us. I know every well on that road, and which ones lie about their water.', 'People think a tea seller sells tea. I sell a place to sit down. The tea is how they pay for it.'],
      ['When the Bell went quiet the passes shut, one after another, like doors down a corridor. I was on this side of the last one.', 'My daughter was on the other. She is nine. She is with my sister, who is sensible. I say that every morning, to be sure of it.'],
      ['I could tell you I stay because I am stuck. It is not true. Somebody must keep a kettle on where travellers can find it, or a road stops being a road.', 'When the year finds its feet I shall walk to her with the first tea of spring. You may carry a chest, if you have learned not to spill.']],
    notyet: 'That is a story for somebody who has drunk more of my tea than you have. Come back.', after: 'You know it all now. What is left is the walking, and that is not a story yet.',
    likes: ['cake', 'mushroom', 'fish'], no: { tea: 'I sell that, dear. Keep it for a cold night.' }, thanks: 'Oh, now. You will make me generous, and then where shall I be?', meh: 'Kind of you. I shall find a use for it.',
    hints: ['What news from the road?', 'Which tea for a cold night?', 'Who is waiting beyond the pass?'], look: { robe: [0.16, 0.52, 0.50], sash: [0.78, 0.62, 0.30], trim: [0.92, 0.90, 0.84], long: true, hairStyle: 'bun' } },
  gen: { name: 'Gen', role: 'the carpenter', them: 'him', c: '#3d6fb0', unmet: 'A carpenter', rum: 'Somebody is sawing, down among the houses.', idle: ['work', 1.8, 5],
    what: 'a carpenter of thirty with broad hands and a towel tied round his head, cheerful, easier with wood than with people, who measures everything twice and still worries',
    truth: 'he mends and builds for the village from a saw-horse by the houses; he was apprenticed to a temple builder at eleven; he built the first bridge over the river here, and the first storm of the Hush took it',
    first: ['Mind the plank. It is drying, and it holds a grudge.', 'Gen. Carpenter. If it is made of wood and it is in this valley, I have either built it or apologised to it.', 'Bring me timber when you find it, and I will show you what it wants to be.'],
    again: ['Morning. Or whatever it is. I have been looking at this joint since it was light.', 'Hold that end. No, I am joking. Unless you want to.', 'Good, a visitor. The wood was starting to answer back.'],
    waited: ['Thought you would be round about now. I kept the good offcuts back.', 'There. I said to the saw, that one comes by at this hour.'], long: 'Thought you had gone over the pass. The roof leaked in sympathy.',
    tale: [['Apprenticed at eleven to a temple builder. Seven years before he let me cut a joint that anybody would see.', 'He said a carpenter is known by the work nobody looks at. Then he made me do it again.'],
      ['The bridge that went in the first storm? Mine. The first thing I ever built alone.', 'I was proud of it for a whole summer. Nobody was on it when it went. I count that every day, the way other people count money.'],
      ['I know what I did wrong. I built it to stand against the river. You do not stand against a river. You let it through.', 'Bring me timber and time, and the next one will still be there when we are both old and tedious about it.']],
    notyet: 'Ask me about joints. Ask me about roofs. That other thing, ask me when I know you better.', after: 'Nothing left to tell. Only to build. That is the better half anyway.',
    likes: ['rice', 'flask', 'timber', 'fish'], no: {}, thanks: 'Now that is a proper thing to bring a working man.', meh: 'Thank you. I will find it a shelf.',
    hints: ['What are you building?', 'What went wrong with the old bridge?', 'What does the village need next?'], look: { robe: [0.18, 0.28, 0.45], sash: [0.55, 0.18, 0.16], trim: [0.90, 0.88, 0.80], legs: [0.16, 0.22, 0.36], hat: 'band', band: [0.92, 0.90, 0.84] } },
  suzu: { name: 'Suzu', role: 'the shrine attendant', them: 'her', c: '#e0542c', unmet: 'A shrine attendant', rum: 'Somebody sweeps the steps of the Spring Shrine, though it sleeps.', idle: ['bow', 5.3, 15],
    what: 'a shrine attendant of twenty-two in white and vermilion who sweeps the steps of the Spring Shrine every day although the shrine sleeps; earnest, exact, and funnier than she means to be',
    truth: 'she came at fourteen to learn the offices of the four shrines and was the only one of six novices to stay when the Year Bell fell silent; she keeps the keys; somebody she has never seen leaves flowers and wrapped rice at the abandoned shrines up the valley',
    first: ['Please do not step on the third stair. I have only just done it.', 'I am Suzu. I keep the shrine. It is asleep, but that is no reason for it to be dusty.', 'If you have come to wake it, you will want Old Toki\u2019s leave. If you have come to pray, the rope is there. If you have come to stare, you may hold the broom.'],
    again: ['You again. The third stair, please. Thank you.', 'Good day. The shrine has nothing to report, which I count as peace.', 'I was just thinking that nobody had interrupted me for a while.'],
    waited: ['I thought you might come at this hour, so I swept twice.', 'You are punctual. The gods like that. So do I.'], long: 'It has been days. I had composed something severe to say, and now I have forgotten it.',
    tale: [['I came at fourteen, with five others, to learn the offices of the four shrines. When the Bell stopped the others went home. I had the keys. So I stayed.', 'It is surprising how much of a calling is simply being the one with the keys.'],
      ['Somebody leaves flowers at the abandoned shrines up the valley. And rice, wrapped the proper way. There is never a footprint I can follow.', 'I used to be afraid. Now I leave a lamp trimmed for whoever it is. Nobody who wraps rice that carefully means the place any harm.'],
      ['Old Toki says a shrine is only a house until somebody keeps it. I think a year is the same.', 'I sweep so that when the seasons come home they find the step clean. That is all the faith I have. It has been enough so far.']],
    notyet: 'I do not know you well enough for that, and I should like to, so do come back.', after: 'You have all of it. Do not tell Old Toki I talk this much.',
    afterOni: 'The flowers have stopped coming to the old shrines. I find I miss them. I have started leaving some myself.',
    likes: ['rice', 'cake', 'ward', 'mushroom'], no: { flask: 'Not on the steps. Thank you, but no.' }, thanks: 'For the shrine? For me. Oh. Thank you. I shall give the shrine half.', meh: 'That is thoughtful. I shall put it with the offerings.',
    hints: ['What do the shrines do?', 'Who leaves the flowers?', 'How do I wake a shrine?'], look: { robe: [0.93, 0.92, 0.88], sash: [0.82, 0.24, 0.14], trim: [0.82, 0.24, 0.14], legs: [0.82, 0.24, 0.14], long: true, hairStyle: 'tail' } },
  isamu: { name: 'Isamu', role: 'the samurai', them: 'him', c: '#5b79b8', unmet: 'A swordsman', rum: 'A swordsman has taken to standing where the road comes into the valley.', idle: ['form', 4.3, 12],
    what: 'a samurai of forty without a lord, who has made himself the guard of the road into the valley; formal, dry, scrupulously fair, and a better listener than talker',
    truth: 'he stands where the road comes into the valley and sees that whoever comes down it is treated fairly; he served a house beyond the pass that has ended; an ancestor of his rode with the men who burned a village on an emperor\u2019s order, and he has been ashamed of it since he was nine; he drills anyone who asks at Three Cuts, and reads his partner\u2019s habits',
    first: ['Stand a moment. Thank you. I like to see who comes down my road.', 'Isamu. I serve no house. I have appointed myself to this stretch of road, and so far nobody has objected twice.', 'If you would train, I drill anyone who asks. Three Cuts. I read people. It is the only art I was ever any good at.'],
    again: ['You are well? Good. The road has been quiet.', 'Nobody came down today that you need worry about.', 'You keep your feet under you better than you did. I notice these things.'],
    waited: ['This is your hour. I had the post cleared.', 'I expected you. You are a creature of habit, and I mean that as praise. Mostly.'], long: 'You were missed. I do not say that often, so do not expect it again.',
    tale: [['I served a house beyond the pass. It ended. The reasons do not improve with telling.', 'A sword without a lord is a long knife. I have tried to be more use than that.'],
      ['My grandfather\u2019s grandfather rode with the men who burned a village on an emperor\u2019s word. Our records call it a victory.', 'I read that record when I was nine. I have been ashamed since, which is a long time to carry a thing that was done before one was born.'],
      ['A sword cannot mend that. So I stand on a road, and see that whoever comes down it is dealt with fairly, and that those who live here sleep.', 'It is small. Small things done every day are the only kind I have learned to trust.']],
    notyet: 'I do not speak of that to people I have known a week. Train with me. Then we shall see.', after: 'There is no more. A man should not have more than three things to say about himself.',
    afterOni: 'They say the Oni of the ash gate is at rest. If the stories are one story, I should have liked to bow to him. I have bowed towards the place instead.',
    likes: ['flask', 'fish', 'ginger', 'rice'], no: {}, thanks: 'You are generous. I shall remember it. I remember everything. It is a fault.', meh: 'Thank you. It will not be wasted.',
    hints: ['Who has come down the road?', 'How should I fight the still things?', 'What lies beyond the pass?'], look: { robe: [0.14, 0.18, 0.30], sash: [0.62, 0.50, 0.30], trim: [0.86, 0.86, 0.84], legs: [0.34, 0.38, 0.46], long: true, hairStyle: 'bun' } },
  koharu: { name: 'Koharu', role: 'the dancer', them: 'her', c: '#d6453c', unmet: 'A dancer', rum: 'Somebody in red is practising a dance under the trees.', idle: ['dance', 4.3, 10],
    what: 'a dancer of twenty-six in a red kimono with flowers in her hair, once of a travelling company that danced the four seasons in their order; graceful, sharp-tongued, and the first to laugh at herself',
    truth: 'she practises under the trees by the village and will dance for anyone who asks; her company of nine broke up when the seasons stopped keeping their order; she kept the fan; she now dances the seasons out of order, as they really come',
    first: ['Do not clap yet. That was only the warming up.', 'Koharu. I dance. I used to do it for nine towns and a drum. Now it is for you, two crows and a carpenter who pretends he is not looking.', 'Stay and watch, if you like. I am better with somebody to be better at.'],
    again: ['Oh good, an audience. The crows have no manners.', 'You are back. Was it the dancing or the conversation? Do not answer.', 'Mind the parasol. It bites.'],
    waited: ['I kept the best one for when you came. You are late by exactly as much as usual.', 'There you are. I have been warm for a quarter of an hour.'], long: 'Days! I have invented a whole season since you were last here.',
    tale: [['We were nine, with two carts and a drum. We danced the seasons in their order in every town on the river. That was the whole of our art: spring, summer, autumn, snow.', 'People wept at the snow. Every time. It is only a woman walking slowly with a fan. I never understood it, and I never got tired of it.'],
      ['Then the seasons stopped keeping their order, and nobody wanted to watch a thing that was no longer true.', 'We broke up at the second bridge. Nobody was angry. That was the worst of it. I kept the fan.'],
      ['So now I dance them out of order, the way they really come. It is harder. I am better than I was.', 'When the Bell rings again I shall have to learn the old way back. I am looking forward to being annoyed about it.']],
    notyet: 'Not for nothing, and not yet. Watch me dance a few more times. I shall know when.', after: 'That is all of it. The rest I say with my feet.',
    likes: ['cake', 'tea', 'comb', 'bun'], no: {}, thanks: 'For me? You have been asking somebody what I like. I approve of that.', meh: 'How kind. I shall pretend it is exactly what I wanted, and by tomorrow it will be.',
    hints: ['What are you dancing?', 'What happened to your company?', 'Would you teach me a step?'], look: { robe: [0.76, 0.16, 0.15], sash: [0.20, 0.18, 0.16], trim: [0.94, 0.90, 0.84], long: true, hairStyle: 'bun' } },
  ren: { name: 'Ren', role: 'the monk', them: 'him', c: '#c9a04a', unmet: 'A monk', rum: 'A monk in a wide hat rests by the river, near the pool.', idle: null,
    what: 'a wandering monk of forty-five under a wide straw hat, who walks from shrine to shrine and to the river pool and back; calm, amused, and inclined to answer a question with a better one',
    truth: 'he walks a round of the four shrines and the pool where the Year Bell lies, and rests by the river; he was a soldier before he was a monk and carries no weapon; Old Toki thinks him a fool and feeds him anyway; he knows every path in the valley',
    first: ['Sit, if the stone suits you. It has suited me for some years.', 'Ren. I walk the four shrines and the Bell, round and round. Somebody has to tell them the news, even asleep.', 'You are going somewhere. People who are going somewhere always stop to ask me the way, and I always know it. It is my one vanity.'],
    again: ['The river says you are well. I take its word.', 'Back by the long road or the short one? They are the same length. I have measured.', 'Sit. Nothing is happening. I recommend it.'],
    waited: ['I had a feeling about this hour. Feelings are mostly arithmetic.', 'You come when the light is like this. I have started to keep the stone warm.'], long: 'You have been away. The shrines asked after you. I told them something reassuring.',
    tale: [['I walk the four shrines and the Bell. A day and a half for the round, if nobody talks to me, which they do.', 'Old Toki says I am a fool who has found a use for his feet. She is right about the feet.'],
      ['I was a soldier before I was this. One winter I was ordered to do a thing, and I did it.', 'Then I put down what I was holding, and I have not picked it up since. That is all of that story, and more than I usually tell.'],
      ['She also says I walk to stay ahead of it. She is right again. It is tiresome, being known by Old Toki.', 'But a man can walk away from a thing and towards a thing on the same road. I find it comes to the same number of steps.']],
    notyet: 'That one I keep under the hat. Walk by a few more days.', after: 'You have heard it. Now it is yours to carry too. I am sorry, and thank you.',
    likes: ['tea', 'rice', 'mushroom', 'ginger'], no: { flask: 'I gave that up with the other thing. Thank you, though.' }, thanks: 'A gift. Now I must think of something wise to say. Give me until tomorrow.', meh: 'Thank you. The bowl is glad of anything.',
    hints: ['Where should I walk next?', 'What do the shrines say?', 'Why do you walk?'], look: { robe: [0.30, 0.30, 0.36], sash: [0.78, 0.62, 0.30], trim: [0.78, 0.62, 0.30], long: true, hat: 'straw', hairStyle: 'bald' } },
};

// ---------------------------------------------------------------- what stands beside each of them
const PROP = {
  chiyo: (mb) => { for (const s of [-1, 1]) { mb.box(s * 0.46, 0.24, 0, 0.44, 0.48, 0.36, WOOD, PALE); mb.box(s * 0.46, 0.50, 0, 0.47, 0.04, 0.39, IRON); mb.box(s * 0.46, 0.30, 0.185, 0.30, 0.20, 0.012, RED); }
    mb.limb([-0.82, 0.60, 0], [0.82, 0.60, 0], 0.022, 0.022, PALE, 6); mb.cyl(1.05, 0, 0.25, 0.15, 0.17, 0.20, 10, STONE); mb.cyl(1.05, 0.20, 0.25, 0.11, 0.13, 0.12, 10, IRON); mb.ball(1.05, 0.38, 0.25, 0.11, 0.08, 0.11, IRON); mb.limb([1.05, 0.44, 0.25], [1.21, 0.42, 0.25], 0.016, 0.012, IRON, 5);
    mb.box(-1.05, 0.10, 0.30, 0.34, 0.20, 0.34, RED); for (let i = 0; i < 3; i++) mb.cyl(0.30 + i * 0.13, 0.52, 0.05, 0.035, 0.045, 0.06, 8, WHITE); },
  gen: (mb) => { for (const s of [-1, 1]) { mb.limb([s * 0.62, 0, -0.26], [s * 0.62, 0.62, 0], 0.035, 0.035, WOOD, 5); mb.limb([s * 0.62, 0, 0.26], [s * 0.62, 0.62, 0], 0.035, 0.035, WOOD, 5); }
    mb.box(0, 0.64, 0, 1.5, 0.05, 0.10, WOOD); mb.box(0.05, 0.70, 0, 1.9, 0.05, 0.24, PALE, PALE); mb.limb([-0.3, 0.75, 0.02], [0.08, 0.77, 0.02], 0.014, 0.014, IRON, 5); mb.box(-0.38, 0.76, 0.02, 0.10, 0.06, 0.05, WOOD);
    for (let i = 0; i < 3; i++) mb.limb([-1.5, 0.11 + (i === 2 ? 0.19 : 0), -0.55 - (i === 2 ? 0.11 : i * 0.22)], [-0.1, 0.11 + (i === 2 ? 0.19 : 0), -0.6 - (i === 2 ? 0.11 : i * 0.22)], 0.11, 0.10, WOOD, 8); mb.box(1.25, 0.16, -0.5, 0.5, 0.32, 0.36, PALE, WOOD); },
  suzu: (mb) => { mb.box(0, 0.30, 0, 0.60, 0.04, 0.36, PALE); for (const [x, z] of [[-0.26, -0.14], [0.26, -0.14], [-0.26, 0.14], [0.26, 0.14]]) mb.box(x, 0.14, z, 0.04, 0.28, 0.04, PALE); mb.box(0, 0.335, 0, 0.30, 0.03, 0.30, WHITE);
    for (const x of [-0.07, 0.07]) { mb.cyl(x, 0.35, 0, 0.055, 0.045, 0.035, 10, WHITE); mb.cyl(x, 0.385, 0, 0.04, 0.03, 0.03, 10, WHITE); } mb.cyl(0.22, 0.32, 0.02, 0.02, 0.03, 0.10, 8, IRON);
    mb.limb([0.62, 0, 0.1], [0.50, 1.25, -0.05], 0.014, 0.014, PALE, 5); mb.cyl(0.62, 0, 0.1, 0.10, 0.03, 0.30, 7, STRAW); },
  isamu: (mb) => { mb.cyl(0, 0, 0, 0.07, 0.07, 1.35, 8, WOOD); mb.cyl(0, 0.92, 0, 0.115, 0.115, 0.34, 10, STRAW); mb.cyl(0, 0.90, 0, 0.12, 0.12, 0.02, 10, PALE); mb.cyl(0, 1.25, 0, 0.12, 0.12, 0.02, 10, PALE);
    for (const s of [-1, 1]) mb.box(1.1 + s * 0.42, 0.42, 0.2, 0.06, 0.84, 0.06, WOOD); for (const y of [0.50, 0.74]) { mb.box(1.1, y, 0.2, 0.96, 0.04, 0.05, WOOD); mb.limb([0.60, y + 0.05, 0.24], [1.62, y + 0.06, 0.24], 0.020, 0.012, PALE, 5); } },
  koharu: (mb) => { mb.box(0, 0.36, 0, 1.25, 0.05, 0.46, WOOD); mb.box(0, 0.395, 0, 1.29, 0.02, 0.50, RED); for (const [x, z] of [[-0.52, -0.17], [0.52, -0.17], [-0.52, 0.17], [0.52, 0.17]]) mb.box(x, 0.17, z, 0.05, 0.34, 0.05, WOOD);
    mb.limb([-0.85, 0, 0.1], [-0.85, 1.95, 0.1], 0.020, 0.018, PALE, 6); mb.cyl(-0.85, 1.78, 0.1, 0.92, 0.03, 0.22, 16, RED); mb.cyl(-0.85, 1.99, 0.1, 0.035, 0.02, 0.05, 8, IRON);
    mb.cyl(0.36, 0.41, 0.02, 0.15, 0.15, 0.13, 12, WOOD); mb.cyl(0.36, 0.54, 0.02, 0.155, 0.155, 0.012, 12, WHITE); },
  ren: (mb) => { mb.ball(0, 0.16, 0, 0.42, 0.20, 0.34, STONE, 0, 5, 9); mb.ball(0.50, 0.09, 0.22, 0.20, 0.11, 0.17, STONE, 0, 4, 7); mb.limb([-0.62, 0, 0.05], [-0.66, 1.62, 0.02], 0.018, 0.016, WOOD, 5);
    for (let i = 0; i < 4; i++) mb.cyl(-0.66 + Math.cos(i * 1.57) * 0.05, 1.50, 0.02 + Math.sin(i * 1.57) * 0.05, 0.02, 0.02, 0.012, 6, PALE); mb.cyl(0.30, 0.01, -0.36, 0.07, 0.11, 0.07, 10, IRON); },
};
const BLOCK = { chiyo: 0.7, gen: 0.8, suzu: 0.4, isamu: 0.22, koharu: 0.7, ren: 0.45 };      // how much room their things take
const SPOT = { chiyo: [0, -0.62], gen: [0.1, -0.66], suzu: [-0.78, 0.2], isamu: [-0.95, 0.3], koharu: [0.35, 1.35], ren: [0.0, 0.66] };      // where each stands beside their things (to the right, and in front)

export function createFolk(Q) {
  const { X, H, U, sound } = Q, { S, R, toast, minds, brain } = X, trs = MAT.trs;
  const fresh = () => ({ met: 0, trust: 0, n: 0, day: -9, told: 0, gifts: 0, served: -9, won: -9, chat: -9, picks: [0, 0, 0, 0], hours: new Array(24).fill(0), seen: false });
  const F = { at: {}, P: Object.fromEntries(ORDER.map(id => [id, fresh()])), drill: { n: 0, preds: 0, reads: 0, after: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], first: [0, 0, 0] }, card: 0 };
  if (LAND) return Object.assign(F, { step() {}, marks: () => [], journalHTML: () => '', save: () => undefined, load() {}, stats: () => null, brief: () => '' });      // they live in Kawabe
  // What is drawn is made now, while the valley is still loading: a mesh made in the middle of play costs a frame (many, where the graphics chip is slow).
  // Three of the six have bodies nobody else wears: each is asked for when the wayfarer first comes within seventy metres, and a plain figure stands in until then.
  const NEAR = {}, FIGM = {}, PROPM = {}; for (const id of ORDER) { const his = { get mesh() { return NEAR[id] ? X.cast.want(id).mesh : null; } }; PROPM[id] = R.mesh(made(PROP[id]));
    FIGM[id] = X.cast.dress(R.mesh(buildPerson({ skin: [0.90, 0.72, 0.57], hair: [0.10, 0.09, 0.09], ...SIX[id].look })), id, { body: his, dye: 0, style: { idle: 'idle' } }); }
  const P = F.P, T = {}, notes = brain && brain.notes ? brain.notes() : null, after = []; let tryT = 2.2, wait1 = 1.5, lastHour = -1, snap = null, saved = null, learnT = 0, booted = false;
  const day = () => S.day | 0, hour = () => ((Math.floor(S.hv) % 24) + 24) % 24, part = (h) => (h < 5 || h > 21 ? 'at night' : h < 11 ? 'in the morning' : h < 17 ? 'in the afternoon' : 'in the evening');
  const trustWord = (t) => TRUST.reduce((w, [n, s]) => (t >= n ? s : w), TRUST[0][1]);
  const free = (x, z) => Q.heroStand(x, z) && !X.solid(Math.floor(x), Math.floor(z)) && X.groundY(x, z) > 0.35;

  // ---------------------------------------------------------------- memory: short notes, found again by likeness of wording
  // A note is what the wayfarer did, written to follow "you" or "the wayfarer"; @ stands for whoever keeps it (me, Chiyo, her) and # for theirs (my, Chiyo's, her). who: one of the six, or * for what everybody has heard.
  const NOTE_MAX = 22;
  function note(who, text) {
    if (!notes) return; const mine = notes.list.filter(e => e.who === who), same = mine.find(e => e.text === text); if (same) { same.day = day(); return; }      /* (done again: remembered as lately done, not twice) */
    if (mine.length >= NOTE_MAX) { const old = mine[0]; notes.keep(e => e !== old); } notes.add(who, text, day());
  }
  const say2 = (e, me, my) => e.text.replace(/@/g, me).replace(/#/g, my), mineOr = (id) => (e) => e.who === id || e.who === '*', hisHer = (id) => (SIX[id].them === 'her' ? 'her' : 'his');
  // what comes to mind just now: the notes nearest in wording to the moment (the season, the hour, the weather, what is carried), then the latest
  function recall(id, k = 3, cue = '') {
    if (!notes) return []; const now = `${X.weather.say()} ${part(hour())} ${Q.pack.words?.() || ''} ${cue}`, near = notes.near(now, k, mineOr(id)), seen = new Set(near.map(e => e.id));
    for (const e of notes.list.filter(mineOr(id)).slice(-2).reverse()) if (near.length < k + 1 && !seen.has(e.id)) near.push(e); return near;
  }
  // what the valley hears of the wayfarer's doings, noticed once an hour by comparing with what was so before
  const SHRINE = ['Spring', 'Summer', 'Autumn', 'Winter'];
  const state = () => ({ awake: (Q.story.T.awake || []).map(v => +!!v), done: +!!Q.story.done, oni: +!!(Q.shura && Q.shura.fallen), shops: Q.trade ? Q.trade.all().filter(b => Q.trade.mine(b)).length : 0, lv: Q.path ? Q.path.lv | 0 : 0 });
  function gossip() {
    const now = state(); if (!snap) { snap = now; return; }
    now.awake.forEach((v, i) => { if (v && !snap.awake[i]) note('*', `woke the ${SHRINE[i]} Shrine`); });
    if (now.done && !snap.done) note('*', 'were there when the Year Bell rang again');
    if (now.oni && !snap.oni) note('*', 'faced the Oni of the ash gate, who is at rest now');
    if (now.shops > snap.shops) note('*', 'bought a business in the village');
    if (now.lv >= snap.lv + 3) note('*', 'have grown a good deal stronger'); else now.lv = snap.lv;      // (spoken of every third level)
    snap = now;
  }

  // ---------------------------------------------------------------- habit: three small networks, or plain counting where they are not to be had
  const nets = { when: null, what: null, read: null }, buf = { pos: [], neg: [], what: [], read: [] }, ROWS = 24, xb = {}, yb = {}; let fresh1 = 0;
  function wake() {
    if (booted || !minds || !minds.ready || !minds.make) return; booted = true; const d = (saved && saved.nets) || {};
    nets.when = minds.make('folk-when', [IN, 12, 1], ['Tanh', 'Sigmoid'], ROWS, 0.02, d.when); nets.what = minds.make('folk-what', [IN, 12, K], ['Tanh', 'Sigmoid'], ROWS, 0.02, d.what); nets.read = minds.make('folk-read', [10, 10, 3], ['Tanh', 'Sigmoid'], ROWS, 0.03, d.read);
    for (const [k, m] of Object.entries(nets)) if (m) { xb[k] = new Float64Array(ROWS * m.sizes[0]); yb[k] = new Float64Array(ROWS * m.sizes[m.sizes.length - 1]); }
  }
  // the moment, as the networks are told it: the hour and the time of year (each as a point on a circle), the weather, how the wayfarer fares, how long since the last visit, and to whom
  function feat(id, h = hour()) {
    const f = new Float64Array(IN), a = h / 24 * 6.2832, y = (X.weather.p || 0) * 6.2832, p = P[id], k = X.weather.kind;
    f[0] = Math.sin(a); f[1] = Math.cos(a); f[2] = Math.sin(y); f[3] = Math.cos(y); f[4] = k === 'rain' || k === 'storm' || k === 'snow' ? 1 : 0; f[5] = H.max ? H.hp / H.max : 1; f[6] = Math.min(1, Math.log10(1 + (H.mon || 0)) / 3.5); f[7] = Math.min(1, Math.max(0, day() - p.day) / 4); f[8 + ORDER.indexOf(id)] = 1; return f;
  }
  const push = (list, v, cap) => { list.push(v); if (list.length > cap) list.shift(); fresh1++; };
  function lesson(key, n, fill) { const m = nets[key]; if (!m) return; const X1 = xb[key], Y1 = yb[key], ni = m.sizes[0], no = m.sizes[m.sizes.length - 1]; Y1.fill(0); for (let r = 0; r < ROWS; r++) fill(r, X1, Y1, ni, no); m.train(X1, Y1, ROWS); m.seen = n; if (m.steps % 3 === 0) m.refresh(); }
  function learn() {
    if (!fresh1) return; fresh1 = 0; wake();
    if (buf.pos.length >= 2 && buf.neg.length >= 6) for (let i = 0; i < 3; i++) lesson('when', buf.pos.length + buf.neg.length, (r, X1, Y1, ni) => { const yes = r % 2 === 0, s = pick(yes ? buf.pos : buf.neg); X1.set(s, r * ni); Y1[r] = yes ? 1 : 0; });      // as many hours with a visit as without, or it would learn only that nobody ever comes
    if (buf.what.length >= 4) for (let i = 0; i < 3; i++) lesson('what', buf.what.length, (r, X1, Y1, ni, no) => { const s = pick(buf.what); X1.set(s.x, r * ni); Y1[r * no + s.k] = 1; });
    if (buf.read.length >= 4) for (let i = 0; i < 4; i++) lesson('read', buf.read.length, (r, X1, Y1, ni, no) => { const s = pick(buf.read); X1.set(s.x, r * ni); Y1[r * no + s.k] = 1; });
    for (const m of Object.values(nets)) m?.refresh();
  }
  // does this one expect the wayfarer at this hour?
  const seenAt = {};
  function expects(id, h = hour()) {
    const p = P[id]; if (!p.met || p.n < 3) return false; const c = seenAt[id], t = performance.now(); if (c && c.h === h && t - c.t < 2000) return c.v; const v = expects1(id, h); seenAt[id] = { h, t, v }; return v;
  }
  function expects1(id, h) {
    const p = P[id], tot = p.hours.reduce((a, b) => a + b, 0), by = (p.hours[(h + 23) % 24] * 0.5 + p.hours[h] + p.hours[(h + 1) % 24] * 0.5) / Math.max(1, tot);
    if (p.day === day()) return false;                                   // been already today
    if (nets.when && buf.pos.length >= 4 && buf.neg.length >= 8) return (nets.when.run(feat(id, h))[0] > 0.6 && by > 0.08) || by >= 0.6; return by >= 0.34;      // the network's word, unless the count alone is plain enough
  }
  // what does this one think the wayfarer has come for? (an answer, or -1 for no idea)
  function usual(id) {
    const p = P[id], tot = p.picks.reduce((a, b) => a + b, 0); if (tot < 4) return -1; let best = 0; for (let k = 1; k < K; k++) if (p.picks[k] > p.picks[best]) best = k;
    if (nets.what && buf.what.length >= 6) { const o = nets.what.run(feat(id)); let b = 0; for (let k = 1; k < K; k++) if (o[k] > o[b]) b = k; return o[b] > 0.45 && p.picks[b] > 0 ? b : -1; } return p.picks[best] / tot >= 0.5 ? best : -1;
  }
  const bestPart = (id) => { const p = P[id], sums = { 'in the morning': 0, 'in the afternoon': 0, 'in the evening': 0, 'at night': 0 }; p.hours.forEach((n, h) => { sums[part(h)] += n; }); const [w, n] = Object.entries(sums).sort((a, b) => b[1] - a[1])[0]; return n >= 2 && n / Math.max(1, p.hours.reduce((a, b) => a + b, 0)) >= 0.45 ? w : ''; };
  function habit(id) { const p = P[id], w = bestPart(id), u = usual(id), N = SIX[id].name; if (p.n < 3) return ''; return w || u >= 0 ? `${N} has come to expect the wayfarer${w ? ' ' + w : ''}${u >= 0 ? `, mostly ${forWhat(id, u)}` : ''}.` : `${N} cannot yet say when the wayfarer will come by.`; }

  // ---------------------------------------------------------------- what happens between them
  const trust = (id, n) => { const p = P[id], was = trustWord(p.trust); p.trust = clamp(p.trust + n, 0, 100); const now = trustWord(p.trust); if (now !== was && n > 0) toast(`${SIX[id].name} thinks of you as ${now}.`); };
  function visit(id) {
    const p = P[id], h = hour(); if (!p.met) { p.met = 1; note(id, `first came by ${part(h)}, in ${String(X.weather.season || 'spring').toLowerCase()}`); } p.n++; p.hours[h] = Math.min(250, p.hours[h] + 1);
    if (!p.seen) { p.seen = true; push(buf.pos, feat(id, h), 96); } if (p.day !== day()) { trust(id, p.day < 0 ? 6 : 4); } p.gap = day() - p.day; p.day = day();
  }
  const chose = (id, k) => { P[id].picks[k]++; push(buf.what, { x: feat(id), k }, 120); };
  const show = (id, act, secs) => { const t = T[id]; if (t) { t.show = secs; t.showAct = act; } };
  const speak = (id, lines, then, opts) => U.say(lines.map(l => (typeof l === 'string' ? [SIX[id].name, l] : l)), then, opts);
  const giftable = (id) => { const w = SIX[id]; return GIFTS.filter(g => ITEMS[g] && Q.pack.count(g) > 0).sort((a, b) => w.likes.includes(b) - w.likes.includes(a)).slice(0, 4); };
  const nameOf = (g) => String(ITEMS[g].name).toLowerCase(), art = (t) => (/^[aeiou]/.test(t) ? 'an ' : 'a ') + t;

  // was the wayfarer expected just now? Asked as they arrive, before the visit is counted: once it is, nobody expects them again that day
  let awaited = false;
  function greeting(id) {
    const w = SIX[id], p = P[id], lines = [];
    if (p.moved) { p.moved = 0; lines.push(pick(['They are building where I stood, so here I am instead. I do not mind. It is a good sign.', 'You found me. I was in the way of a new roof, and nobody argues with a roof.'])); } else if (p.gap >= 3) lines.push(w.long); else if (awaited && p.n >= 4) lines.push(pick(w.waited)); else lines.push(pick(w.again));
    const mem = recall(id, 1)[0]; if (mem && p.n > 1 && Math.random() < 0.55) lines.push(mem.who === '*' ? `They tell me you ${say2(mem, 'me', 'my')}.` : `I have not forgotten that you ${say2(mem, 'me', 'my')}.`);
    return lines;
  }
  function menu(id, lines) {
    const w = SIX[id], N = w.name, svc = SERVE[id](id), can = Q.talk && Q.talk.can && Q.talk.can(), gifts = giftable(id), u = usual(id);
    const L = [[1, svc], [0, can ? { label: 'Talk', act: () => chat(id) } : null], [2, gifts.length ? { label: 'Give something', act: () => give(id) } : null], [3, { label: `Ask about ${w.them}self`, act: () => tale(id) }]].filter(o => o[1]);
    L.sort((x, y) => (y[0] === u) - (x[0] === u)); const opts = L.map(([k, o], i) => ({ label: o.label, off: o.off, pri: i === 0, act: () => { chose(id, k); o.act(); } }));
    speak(id, lines, null, [...opts, { label: 'Farewell', act: () => X.persist() }]);
  }
  function meet(id) { const w = SIX[id], first = !P[id].met; awaited = !first && expects(id); visit(id); menu(id, first ? w.first : greeting(id)); if (first) sound.sfx('find'); }

  function tale(id) {
    const w = SIX[id], p = P[id];
    if (p.told >= 3) return speak(id, [id in { suzu: 1, isamu: 1 } && Q.shura && Q.shura.fallen ? w.afterOni : w.after]);
    if (p.trust < NEED[p.told]) return speak(id, [w.notyet]);
    const part1 = w.tale[p.told]; p.told++; speak(id, part1, () => { trust(id, 2); Q.path.gain(6, 'a story'); note(id, 'heard # story'); X.persist();
      if (!F.card && ORDER.every(k => P[k].told >= 3)) { F.card = 1; U.card('Known in the valley', 'All six have told you who they are', 'The people of Takenomori'); } });
  }
  function give(id) {
    const w = SIX[id], gifts = giftable(id);
    speak(id, [['', 'What will you give?']], null, [...gifts.map(g => ({ label: ITEMS[g].name, act: () => {
      if (w.no[g]) return speak(id, [w.no[g]]); if (!Q.pack.take(g, 1)) return; const liked = w.likes.includes(g); P[id].gifts++; show(id, 'receive', 1.6); sound.sfx('item'); trust(id, liked ? 10 : 4);
      note(id, `brought @ ${art(nameOf(g))}`); speak(id, [liked ? w.thanks : w.meh]); X.persist(); } })), { label: 'Never mind' }]);
  }
  const chat = (id) => { const w = SIX[id], p = P[id], N = w.name, told = w.tale.slice(0, p.told).flat().join(' '), kept = w.tale.slice(p.told).flat().join(' '), mem = recall(id, 3).map(e => say2(e, N, N + '\u2019s'));
    Q.talk.person({ id: 'folk-' + id, name: N, what: w.what,
      facts: `True things about ${N}, which must not be contradicted: ${w.truth}.${told ? ` ${N} has already told the wayfarer this of ${w.them === 'her' ? 'her' : 'his'} own story, in these words: ${told}` : ''}${kept ? ` Not yet told, and kept back until the wayfarer has earned it (${N} may hint, no more): ${kept}` : ''}`,
      lore: `${N} thinks of the wayfarer as ${trustWord(p.trust)}; they have met ${p.n} time${p.n === 1 ? '' : 's'}.${mem.length ? ` What ${N} remembers of the wayfarer, to be mentioned only if it comes up naturally: the wayfarer ${mem.join('; the wayfarer ')}.` : ''} ${habit(id)}`,
      hints: w.hints, rumour: () => Q.sites.rumour() }, () => speak(id, [pick(w.again)]), () => { if (p.chat !== day()) { p.chat = day(); trust(id, 2); } X.persist(); }); };

  // what each of them offers. Each returns an option for the menu: { label, off, act }
  const today = (id) => P[id].served === day(), serve = (id) => { const first = !today(id); P[id].served = day(); if (first) trust(id, 3); return first; };
  const SERVE = {
    chiyo: (id) => { const price = awaited && usual(id) === 1 ? 2 : 4; return { label: `A cup of tea \u00b7 ${price} mon`, off: H.mon < price, act: () => { H.mon -= price; H.hp = H.max; sound.sfx('heal'); Q.burst(H.x, H.y + 1.1, H.z, 8, [1.5, 0.75, 0.85], 2.2); if (serve(id)) note(id, `stopped for tea ${part(hour())}`);
      speak(id, [['', 'Roasted, with a grain of salt in it. Every blossom mends.'], price < 4 ? 'Half price. I had it poured already. I know my regulars.' : pick(['Drink it while it argues with you.', 'That is the good leaf. Do not tell the others.'])]); X.persist(); } }; },
    gen: (id) => ({ label: today(id) ? 'No more offcuts today' : 'Ask for offcuts', off: today(id), act: () => { const n = awaited ? 3 : 2; if (!Q.pack.add('timber', n, true)) return speak(id, ['Your pack is full of the stuff already. Use some.']); serve(id); sound.sfx('item'); note(id, 'carried off # offcuts to build with');
      speak(id, [['', `${n} lengths of good timber.`], n > 2 ? 'I kept the straight ones back. I thought you would be round.' : 'Too short for me, long enough for you. Build something.']); X.persist(); } }),
    suzu: (id) => ({ label: today(id) ? 'One blessing a day' : 'A blessing \u00b7 5 mon', off: today(id) || H.mon < 5, act: () => { H.mon -= 5; serve(id); show(id, 'bow', 3.2); sound.sfx('bellish'); Q.path.gain(8, 'a blessing'); note(id, 'asked for a blessing at the shrine');
      speak(id, [['', 'She shakes the box, and a slip of paper falls out.'], ['', `\u201c${pick(FORTUNE)}\u201d`], 'They are never wrong. They are only sometimes early.']); X.persist(); } }),
    isamu: (id) => ({ label: 'Three Cuts', act: () => drill(id) }),
    koharu: (id) => ({ label: 'Watch her dance', act: () => { show(id, 'dance', 4.4); sound.sfx('sail'); after.push({ t: 4.3, fn: () => { if (U.dlg || Math.hypot(H.x - T[id].x, H.z - T[id].z) > 9) return; const first = serve(id); if (first) { H.hp = Math.min(H.max, H.hp + 2); Q.path.gain(4, 'a dance'); note(id, `stayed to watch @ dance ${part(hour())}`); }
      speak(id, [['', 'Snow, then high summer, then the first day of spring: out of order, and not a step out of place.'], first ? 'There. You look lighter. That is all it is for.' : 'Again? Flatterer. Tomorrow I shall have a new one.']); X.persist(); } }); } }),
    ren: (id) => ({ label: today(id) ? 'He has told you the way' : 'Ask the way', off: today(id), act: () => { const r = Q.sites.rumour(); serve(id); if (r) note(id, 'asked @ the way');
      speak(id, [r ? `On my round I pass ${r}. I have put it on your map.` : 'You have walked further than I have, by now. Tell me what is there.', 'Go slowly. It will still be there, and so will you.']); X.persist(); } }),
  };

  // Three Cuts: five exchanges, each a choice of three. Isamu guesses the wayfarer's next cut from the last two and from how the last exchange went, and answers it.
  const beats = (m, o) => (o - m + 3) % 3 === 1;
  function readFeat(b) { const f = new Float64Array(10); if (b.last >= 0) f[b.last] = 1; if (b.last2 >= 0) f[3 + b.last2] = 1; if (b.res >= 0) f[6 + b.res] = 1; f[9] = b.i / 5; return f; }
  function guess(b) {
    const D = F.drill; if (D.n < 5) return null; let k = 0, conf = 0;
    if (nets.read && buf.read.length >= 6) { const o = nets.read.run(readFeat(b)); for (let i = 1; i < 3; i++) if (o[i] > o[k]) k = i; const s = o[0] + o[1] + o[2]; conf = s > 0 ? o[k] / s : 0; }
    else { const row = b.last >= 0 ? D.after[b.last] : D.first, s = row[0] + row[1] + row[2]; for (let i = 1; i < 3; i++) if (row[i] > row[k]) k = i; conf = s >= 3 ? row[k] / s : 0; }
    return conf >= 0.42 ? { k, conf } : null;
  }
  function drill(id) {
    const N = 'Isamu', b = { i: 0, me: 0, him: 0, last: -1, last2: -1, res: -1, reads: 0, preds: 0 }, D = F.drill;
    const ask = (line) => speak(id, [line], null, CUTS.map((label, m) => ({ label, act: () => play(m) })));
    const play = (m) => {
      const x = readFeat(b), g = guess(b), his = g && Math.random() < 0.85 ? (g.k + 2) % 3 : Math.random() * 3 | 0, won = beats(m, his), lost = beats(his, m);
      push(buf.read, { x, k: m }, 160); if (b.last >= 0) D.after[b.last][m]++; else D.first[m]++; D.n++; if (g) { b.preds++; D.preds++; if (g.k === m) { b.reads++; D.reads++; } }
      show(id, CUT_ACT[his], 0.75); sound.sfx(won ? 'hit' : lost ? 'clank' : 'dull'); if (won) b.me++; else if (lost) b.him++; b.last2 = b.last; b.last = m; b.res = won ? 0 : lost ? 1 : 2; b.i++; learn();
      const line = `${CUTS[m]} against his ${CUTS[his].toLowerCase()}: ${won ? 'yours' : lost ? 'his' : 'nothing in it'}.${g && g.k === m ? ' He was already moving.' : ''}`;
      if (b.i < 5) return speak(id, [['', line]], null, CUTS.map((label, k) => ({ label, act: () => play(k) })));
      const win = b.me > b.him, even = b.me === b.him; let tell = ''; for (let p = 0; p < 3; p++) { const row = D.after[p], s = row[0] + row[1] + row[2]; for (let q = 0; q < 3; q++) if (s >= 5 && row[q] / s >= 0.6) tell = `After a ${CUTS[p].toLowerCase()} you ${q === p ? 'do the same again' : 'go to the ' + CUTS[q].toLowerCase()}. ${Math.round(row[q] / s * 10)} times in ten.`; }
      const P1 = P[id]; if (win && P1.won !== day()) { P1.won = day(); trust(id, 5); } Q.path.gain(win ? 10 : 3, 'Three Cuts'); note(id, win ? `took Three Cuts from @, ${b.me} to ${b.him}` : even ? 'drew with @ at Three Cuts' : `lost to @ at Three Cuts, ${b.him} to ${b.me}`); show(id, 'bow', 3);
      speak(id, [['', line], ['', `${b.me} to you, ${b.him} to him.${b.preds ? ` He read you ${b.reads} time${b.reads === 1 ? '' : 's'} out of ${b.preds}.` : ''}`],
        win ? pick(['Good. You did not do what I expected, which is the whole of the art.', 'Yours. I shall think about that tonight, and tomorrow it will not work.']) : even ? 'Even. An honest result. I distrust the other kind.' : pick(['Mine. You have habits. Everybody has. The trick is to have more than one.', 'Mine. Again tomorrow. I am not going anywhere.']), ...(tell ? [tell] : [])]); X.persist();
    };
    ask(D.n ? 'Five exchanges. Begin when you like.' : 'Five exchanges. High cut beats low sweep. Low sweep beats thrust. Thrust beats high cut. I shall be watching what you do, not what you mean.');
  }

  // ---------------------------------------------------------------- where they stand
  const spot = (cx, cz, r0, r1, apart) => { const from = Q.story.keeperAt; for (let i = 0; i < 90; i++) { const a2 = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0) * (1 + i / 90), x = cx + Math.cos(a2) * r, z = cz + Math.sin(a2) * r; if (x < 6 || z < 6 || x > 114 || z > 114) continue; let ok = true; for (let q = 0; q < 6.2 && ok; q += 0.79) if (!free(x + Math.cos(q) * 1.3, z + Math.sin(q) * 1.3)) ok = false;
      if (!ok || !free(x, z) || apart.some(p => Math.hypot(p.x - x, p.z - z) < 6) || S.buildings.some(b => Math.hypot(b.x - x, b.z - z) < 5.5) || Q.things.some(t => t.use && !t.gone && Math.hypot(t.x - x, t.z - z) < 3.2)) continue; if (X.findPath(from.x, from.z, x, z)) return { x, z }; } return null; };
  const ANCHOR = { chiyo: () => { const k = Q.story.keeperAt; return [k.x, k.z, 4, 9]; }, gen: () => { const h = S.buildings.find(b => b.kind === 'house' && b.done), k = Q.story.keeperAt; return h ? [h.x, h.z, 6, 11] : [k.x, k.z, 9, 16]; }, suzu: () => { const s = Q.story.SITE[0], f = s.front || s; return [f.x, f.z, 2.5, 7]; },
    isamu: () => [X.road.x, X.road.z, 3, 9], koharu: () => { const k = Q.story.keeperAt; return [k.x, k.z, 11, 22]; }, ren: () => { const p = Q.story.pool; return [p.x, p.z, 4, 13]; } };
  function settle(id, at) {
    const w = SIX[id]; if (!at) { const [cx, cz, r0, r1] = ANCHOR[id](); at = spot(cx, cz, r0, r1, Object.values(F.at)); } if (!at) return false; F.at[id] = { x: +at.x.toFixed(1), z: +at.z.toFixed(1) };      /* (the ground is not kept from the builders: see yield, below) */
    const k = Q.story.keeperAt, yaw = Math.atan2(k.x - at.x, k.z - at.z) + (id === 'isamu' ? 3.14 : 0), c = Math.cos(yaw), s = Math.sin(yaw), [lx, lz] = SPOT[id], px = at.x + lx * c + lz * s, pz = at.z - lx * s + lz * c;
    const things = Q.add({ x: at.x, z: at.z, mesh: PROPM[id], yaw, r: BLOCK[id] }), fig = FIGM[id], anim = createPlayer();
    const t = T[id] = Q.add({ x: px, z: pz, r: 0.42, yaw, home: yaw, show: 0, showAct: null, greet: 0, waved: false, idleT: 3 + Math.random() * 6, idleFor: 0, use: { label: 'Talk', icon: 'talk', r: 2.2, act: () => meet(id) }, draw: (th, opaque) => {
      const dt = Q.dt || 0, dx = H.x - th.x, dz = H.z - th.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), talking = !!U.dlg && Q.near === th, wd = P[id].met && expects(id) ? 13 : 6; if (d < 70) NEAR[id] = true;
      if (d < 24) th.yaw += Q.angDiff(d < wd + 5 || talking ? want : th.home, th.yaw) * 0.08; if (d < wd && !th.waved) { th.greet = 1.7; th.waved = true; } if (d > wd + 9) th.waved = false; th.greet = Math.max(0, th.greet - dt); th.show = Math.max(0, th.show - dt);
      if (w.idle && d > 4 && d < 46 && !talking && th.show <= 0 && th.greet <= 0) { th.idleT -= dt; if (th.idleT <= 0) { th.idleFor = w.idle[1]; th.idleT = w.idle[2] * (0.7 + Math.random() * 0.6); } } th.idleFor = d <= 4 || talking ? 0 : Math.max(0, th.idleFor - dt);
      const act = talking ? 'talk' : th.show > 0 ? th.showAct : th.greet > 0.1 ? 'wave' : th.idleFor > 0 ? w.idle[0] : id === 'ren' && d > 5.5 ? 'sit' : null, j = anim.pose(dt, { amp: 0, phase: 0, act, look: d < 10 && !th.idleFor ? clamp(Q.angDiff(want, th.yaw), -1.1, 1.1) : null });
      th.obj.set(Q.scaled(trs(th.x, th.y, th.z, th.yaw), FIG, FIG, FIG), null, 0, 4, 0, 0, j); opaque.push({ mesh: fig, obj: th.obj, count: fig.count }); } });
    t.things = things; return true;
  }
  // They take up no building land. When something is built where one of them stands, that one picks up and finds another place (and says so, next time).
  let built = -1; const tried = new Set();
  function yieldTo() {
    if (S.buildings.length === built) return; built = S.buildings.length;
    for (const id of ORDER) { const t = T[id], p = F.at[id]; if (!t || !p || U.dlg || !S.buildings.some(b => Math.hypot(b.x - p.x, b.z - p.z) < 5)) continue; t.gone = true; t.things.gone = true; delete T[id]; delete F.at[id]; tried.delete(id); P[id].moved = 1; tryT = 0.5; wait1 = 1.5; }
  }

  // ---------------------------------------------------------------- every frame, every hour
  F.step = (dt) => {
    yieldTo(); if (ORDER.some(id => !T[id])) { if ((tryT -= dt) <= 0 && !U.dlg && Q.loaded !== false) { const id = ORDER.find(k => !T[k] && !tried.has(k)); if (id) { tried.add(id); settle(id, F.at[id]); tryT = 0.12; } else { tried.clear(); tryT = wait1 = Math.min(60, wait1 * 2); } } }      /* (one of them a step; whoever finds no ground is tried again, less and less often) */
    for (let i = after.length - 1; i >= 0; i--) if ((after[i].t -= dt) <= 0) { const f = after.splice(i, 1)[0]; f.fn(); }
    const h = hour(); if (h !== lastHour) { if (lastHour >= 0) for (const id of ORDER) { const p = P[id]; if (!p.met) continue; if (!p.seen) push(buf.neg, feat(id, lastHour), 192); p.seen = false; } lastHour = h; gossip(); }
    if ((learnT -= dt) <= 0) { learnT = 0.6; wake(); learn(); }
  };
  F.marks = () => ORDER.filter(id => T[id]).map(id => { const w = SIX[id], p = P[id]; return { id: 'folk-' + id, kind: 'person', x: T[id].x, z: T[id].z, c: w.c, always: true, name: p.met ? w.name : w.unmet, label: p.met ? w.name : w.unmet, note: p.met ? `${w.name}, ${w.role}. ${habit(id) || 'You have met.'}` : w.rum }; });
  F.journalHTML = () => {
    if (!ORDER.some(id => T[id])) return ''; const rows = ORDER.map(id => { const w = SIX[id], p = P[id]; if (!p.met) return T[id] ? `<p><i>${esc(w.rum)}</i></p>` : ''; const m = notes ? notes.list.filter(e => e.who === id).slice(-1)[0] : null, hb = habit(id);
      return `<p><b>${esc(w.name)}</b>, ${esc(w.role)}: ${esc(trustWord(p.trust))}${p.told ? `, and you know ${p.told >= 3 ? 'all' : p.told === 1 ? 'a little' : 'more'} of ${w.them === 'her' ? 'her' : 'his'} story` : ''}.${hb ? ' ' + esc(hb) : ''}${m ? ` ${esc(w.name)} remembers that you ${esc(say2(m, w.them, hisHer(id)))}.` : ''}</p>`; }).join('');
    return `<h3>People of the valley</h3>${rows}${F.drill.preds ? `<p>At Three Cuts, Isamu has read you ${F.drill.reads} time${F.drill.reads === 1 ? '' : 's'} out of ${F.drill.preds}.</p>` : ''}`;
  };
  F.stats = () => ({ engine: nets.when ? 'ruv-FANN' : 'counting', nets: Object.fromEntries(Object.entries(nets).map(([k, m]) => [k, m ? { shape: m.sizes.join(' \u2192 '), params: m.params, seen: m.seen, steps: m.steps, loss: m.loss } : null])), hours: buf.pos.length + buf.neg.length, visits: buf.pos.length, choices: buf.what.length,
    expect: ORDER.filter(id => P[id].met && expects(id)).map(id => SIX[id].name), usual: ORDER.filter(id => usual(id) >= 0).map(id => `${SIX[id].name}: ${forWhat(id, usual(id)).replace(/^for /, '')}`), met: ORDER.filter(id => P[id].met).length, drill: { ...F.drill, after: undefined, first: undefined }, notes: notes ? notes.list.length : 0, recall: notes ? notes.last : null });
  // a few words for other speakers (the Keeper knows who is about)
  F.brief = () => { const met = ORDER.filter(id => P[id].met); return `Six people of the valley are known by name: Chiyo the tea merchant, who sells tea by the stone lantern; Gen the carpenter, among the houses; Suzu, who keeps the Spring Shrine; Isamu the samurai, who watches the road; Koharu the dancer, under the trees; and Ren the monk, by the river.${met.length ? ` The wayfarer has come to know ${met.map(id => `${SIX[id].name} (${SIX[id].name} thinks of the wayfarer as ${trustWord(P[id].trust)})`).join(', ')}.` : ''}`; };
  F.debug = { SIX, P, T, nets, buf, expects, usual, feat, note, recall, meet, settle, habit, gossip, learn, chat };
  const hx = (a) => a.map(n => Math.min(35, n | 0).toString(36)).join('');
  // Somebody played near them (js/music.js). Those within earshot remember it; Koharu dances to anything in tune. Returns their names
  F.heard = (inst, grade, title) => { const out = []; for (const id of ORDER) { const t = T[id], p = P[id]; if (!t || Math.hypot(t.x - H.x, t.z - H.z) > 22) continue; if (p.met) { out.push(SIX[id].name); if (grade) { trust(id, grade > 1 ? 2 : 1); note(id, `played \u201c${title}\u201d on the ${inst === 'taiko' ? 'drum' : inst} where @ could hear`); } } if (grade && id === 'koharu') show(id, 'dance', 6); else if (grade > 1) show(id, id === 'ren' ? 'bow' : 'cheer', 2.2); } return out; };
  F.save = () => (Object.keys(F.at).length ? { v: 1, at: Object.fromEntries(Object.entries(F.at).map(([k, p]) => [k, [p.x, p.z]])), p: Object.fromEntries(ORDER.filter(id => P[id].met).map(id => { const p = P[id]; return [id, [p.trust, p.n, p.day, p.told, p.gifts, p.served, p.won, p.chat, p.picks.map(n => Math.min(999, n)), hx(p.hours)]]; })),
    notes: notes ? notes.list.map(e => [e.who, e.day, e.text]) : [], drill: [F.drill.n, F.drill.preds, F.drill.reads, F.drill.after.flat().map(n => Math.min(999, n)), F.drill.first], card: F.card, snap, pos: buf.pos.slice(-24).map(f => Array.from(f, v => +v.toFixed(2))), neg: buf.neg.slice(-36).map(f => Array.from(f, v => +v.toFixed(2))),
    nets: booted ? Object.fromEntries(Object.entries(nets).filter(e => e[1]).map(([k, m]) => [k, m.dump()])) : (saved && saved.nets) || undefined } : undefined);
  F.load = (d) => {
    if (!d || d.v !== 1 || !d.at) return; saved = d; if (booted) { for (const k of Object.keys(nets)) { try { nets[k]?.free(); } catch { /* gone */ } nets[k] = null; } booted = false; } const num = (v, lo, hi, def = 0) => (Number.isFinite(+v) ? clamp(+v, lo, hi) : def);
    for (const id of ORDER) { const q = d.p && d.p[id], p = P[id]; if (Array.isArray(q)) { p.met = 1; p.trust = num(q[0], 0, 100); p.n = num(q[1], 0, 1e6) | 0; p.day = num(q[2], -9, 1e7, -9) | 0; p.told = num(q[3], 0, 3) | 0; p.gifts = num(q[4], 0, 1e6) | 0; p.served = num(q[5], -9, 1e7, -9) | 0; p.won = num(q[6], -9, 1e7, -9) | 0; p.chat = num(q[7], -9, 1e7, -9) | 0;
      if (Array.isArray(q[8])) p.picks = [0, 1, 2, 3].map(i => num(q[8][i], 0, 999) | 0); if (typeof q[9] === 'string') p.hours = Array.from({ length: 24 }, (_, i) => parseInt(q[9][i] || '0', 36) || 0); } }
    if (notes && Array.isArray(d.notes)) notes.set(d.notes.filter(e => Array.isArray(e) && (e[0] === '*' || SIX[e[0]]) && typeof e[2] === 'string').slice(-NOTE_MAX * 7).map(e => ({ who: e[0], day: e[1] | 0, text: e[2] })));
    if (Array.isArray(d.drill)) { const D = F.drill; D.n = num(d.drill[0], 0, 1e6) | 0; D.preds = num(d.drill[1], 0, 1e6) | 0; D.reads = num(d.drill[2], 0, D.preds) | 0; if (Array.isArray(d.drill[3]) && d.drill[3].length === 9) D.after = [0, 1, 2].map(i => [0, 1, 2].map(j => num(d.drill[3][i * 3 + j], 0, 999) | 0)); if (Array.isArray(d.drill[4])) D.first = [0, 1, 2].map(i => num(d.drill[4][i], 0, 999) | 0); }
    F.card = d.card ? 1 : 0; if (d.snap && Array.isArray(d.snap.awake)) snap = { awake: d.snap.awake.map(v => +!!v), done: +!!d.snap.done, oni: +!!d.snap.oni, shops: num(d.snap.shops, 0, 99) | 0, lv: num(d.snap.lv, 0, 999) | 0 };
    const rows = (L) => (Array.isArray(L) ? L.filter(f => Array.isArray(f) && f.length === IN && f.every(Number.isFinite)).map(f => Float64Array.from(f)) : []); buf.pos = rows(d.pos); buf.neg = rows(d.neg);
    for (const id of ORDER) { const p = d.at[id]; if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) { F.at[id] = { x: clamp(p[0], 2, 118), z: clamp(p[1], 2, 118) }; if (!T[id]) settle(id, F.at[id]); } }
  };
  return F;
}
