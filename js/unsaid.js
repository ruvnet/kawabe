// What the Keeper never said (docs/adr/0057): the thread under the tale of the Year Bell. Each woken shrine gives back one thing it heard,
// the wayfarer chooses how to hold it, and at the end somebody who went over the pass can be rung home. Kawabe only.
export const MEMORIES = [
  { title: 'Spring remembers a lesson', card: 'A small girl and a bell rope',
    lines: (k) => ['The shrine shows you something it heard.', ['A child', 'Grandmother, how does the bell know which season to call?'], [k, 'It does not know, Sayo. Somebody has to tell it. When I am too old, that somebody is you.'], ['A child', 'Then I will tell it spring every single time.'], 'The sound of an old woman laughing, very hard.'],
    ask: 'Who was Sayo, to laugh like that with the Keeper?', picks: ['She was loved.', 'She was promised something she never asked for.'] },
  { title: 'Summer remembers a long evening', card: 'A young woman looking at the pass',
    lines: (k) => ['Frogs, and a warm night, and two voices on a porch.', ['Sayo', 'Travellers say there are valleys over the pass where they play drums so big it takes two to beat them.'], [k, 'Travellers say all manner of things.'], ['Sayo', 'I only want to hear one. Then I will come back and ring your bell.'], [k, 'The bell cannot wait on a drum.'], 'She did not answer. She looked at the pass until it was too dark to see it.'],
    ask: 'What would you have told her?', picks: ['Go, and come home.', 'Some duties cannot wait.'] },
  { title: 'Autumn remembers a quarrel', card: 'What was said at the door',
    lines: (k) => ['Leaves against a door. It is cold for the time of year.', ['Sayo', 'I leave at first light. Will you ring me out, as you do for every traveller?'], [k, 'For a traveller, yes. Not for one who runs from her own house.'], ['Sayo', 'Then you need not ring me home.'], [k, 'I will not.'], 'The door. After that, a very long time with nothing in it.'],
    ask: 'Which of them was wrong?', picks: ['Both, and both were frightened.', 'The one old enough to know better.'] },
  { title: 'Winter remembers the night', card: 'Who silenced the Year Bell',
    lines: (k) => ['Snow. One lantern, moving toward the bell house.', `At first light a bell should ring for whoever takes the road. ${k} stands under it with her hand on the rope.`, 'She does not pull. She takes the little knife from her sash, and cuts.', 'The bell falls, and rolls, and the river closes over it. The road is silent as her granddaughter walks up it.', ['Winter', 'What she would not say has been lying in my water ever since. You call it the Hush.']],
    ask: 'The Keeper silenced the bell herself. What will you do with that?', picks: ['Tell her gently that you know.', 'Ask her plainly why.'] },
];
const REPLY = [   // what she says when the wayfarer comes to her after the fourth memory, by the fourth choice
  (k) => [[k, 'So Winter told you. I have sat by this lantern forty seasons, if they were seasons, waiting for someone to say it kindly.'], [k, 'I cut the rope. I was angry, and I wanted her to hear nothing as she went. I have been hearing that nothing ever since.']],
  (k) => [[k, 'Why? Because I was proud, wayfarer. There is no better reason under it. I have looked.'], [k, 'I cut the rope. I wanted her to hear nothing as she went, and she heard nothing. So did all of us.']],
];

export function createUnsaid(Q, k) {
  const { X, H, U, sound } = Q, { toast } = X;
  const Z = { heard: [0, 0, 0, 0], pick: [0, 0, 0, 0], told: false, home: false };
  const say = (lines, then, opts) => U.say(lines.map(l => (typeof l === 'string' ? ['', l] : l)), then, opts);
  const count = () => Z.heard.filter(Boolean).length;
  // shrine i gives back what it heard; then() when the wayfarer has chosen
  Z.memory = (i, then) => {
    const m = MEMORIES[i]; if (Z.heard[i]) return then?.();
    U.card(m.title, m.card, 'A memory'); sound.sfx('awake');
    const choose = (c) => { Z.heard[i] = 1; Z.pick[i] = c; X.persist(); toast(`Kept in your journal: ${m.card.toLowerCase()} (${count()} of 4).`); then?.(); };
    say(m.lines(k), null, m.picks.map((label, c) => ({ label, pri: !c, act: () => choose(c) })));
  };
  Z.all = () => count() === 4;
  Z.ready = () => Z.all() && !Z.told;            // the Keeper has something to answer for
  Z.confess = (then) => { say(REPLY[Z.pick[3]](k).concat([[k, Z.pick[1] ? 'You would have held her to it, I think. So did I. See what it kept.' : '\u201cGo, and come home.\u201d Five words. I could not find one of them.'], [k, 'A bell that rings her out late may still ring her home. It is her name it needs. Sayo. Say it when you ring.']]), () => { Z.told = true; X.persist(); then?.(); }); };
  // ring her home: once
  Z.ringHome = (then) => {
    if (Z.coming) return; Z.coming = true; sound.sfx('toll'); Q.shake = 0.2;
    say(['You ring the bell, and say her name into the sound of it.', 'The note goes up the road, and over the pass, and does not come back. That is how you know it arrived.'], () => { Q.after(3, () => Z.arrive()); then?.(); });
  };
  Z.arrive = () => {
    if (Z.home) return; Z.home = true; const extra = H.max < 32; if (extra) { H.max += 2; H.hp = H.max; } else H.mon += 120;
    U.card('Sayo', 'Somebody is coming down the pass road', 'Rung home');
    say([['Sayo', 'I was two valleys over, tuning a drum, when I heard my own name. I have not stopped walking.'], [k, 'You are thin.'], ['Sayo', 'You are old.'], [k, 'I cut the rope.'], ['Sayo', 'I know. I heard it not ringing. I turned round at the top of the pass and waited until noon.'], 'They are quiet for a while, and it is a different kind of quiet.',
      ['Sayo', 'Wayfarer. On the pass I met a swordsman leaving a bowl of millet at an empty shrine. He asked me what year it was. He called himself Akihiro, and then looked as if he did not know why.'], ['Sayo', 'If you meet him, go carefully. And go kindly.']], () => { toast(extra ? 'A new blossom opens: Sayo\u2019s thanks.' : 'Sayo presses 120 mon on you, and will not take it back.'); X.persist(); });
  };
  // what the Keeper is asked about, and what she says, as the thread stands
  Z.asked = () => (Z.home ? [[k, 'She beats that drum at dawn. I ring at dawn. We are still arguing about which of us should wait.']] : Z.told ? [[k, 'Ring at the bell house, and give it her name. I find I cannot do it myself.']]
    : count() ? [[k, `The shrines have been talking. ${count() < 4 ? 'Hear the rest before you judge me. Rest at a woken shrine, if one has not spoken yet.' : ''}`]] : [[k, 'There is something I have not said. Old women have plenty. Wake the shrines; they remember better than I do.']]);
  Z.goal = () => (Z.ready() ? 'Speak with the Keeper about what Winter showed you' : Z.told && !Z.home ? 'Ring the Year Bell for Sayo' : null);
  Z.journalHTML = () => (!count() ? '' : `<h3>What was not said</h3><ul class="jl">${MEMORIES.map((m, i) => `<li class="${Z.heard[i] ? 'd' : ''}">${Z.heard[i] ? `<b>${m.title}.</b> ${m.card}. You held: \u201c${m.picks[Z.pick[i]]}\u201d` : 'A shrine has not spoken yet'}</li>`).join('')}<li class="${Z.told ? 'd' : ''}">The Keeper\u2019s answer</li><li class="${Z.home ? 'd' : ''}">Sayo, rung home</li></ul>`);
  Z.save = () => ({ heard: Z.heard, pick: Z.pick, told: Z.told, home: Z.home });
  Z.load = (d) => { Z.heard = [0, 0, 0, 0]; Z.pick = [0, 0, 0, 0]; Z.told = Z.home = Z.coming = false; if (!d) return; for (let i = 0; i < 4; i++) { Z.heard[i] = d.heard?.[i] ? 1 : 0; Z.pick[i] = d.pick?.[i] ? 1 : 0; } Z.told = !!d.told; Z.home = !!d.home; };
  return Z;
}
