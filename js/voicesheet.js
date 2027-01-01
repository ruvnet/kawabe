// What a villager's own small voice (js/voice.js) is told before it speaks: who is speaking, how they feel, and the few things they know that bear on what was said.
// The same words are made here for the game and for the training (tools/voice/make.mjs): a small model answers well only what it has seen asked in just this way.
// The model knows nobody by itself. Every person is this sheet, put together afresh: change the sheet and the same model is somebody else. (docs/adr/0081)
const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
export const TEMPERS = ['warm', 'blunt', 'dry', 'shy', 'merry', 'solemn'];
// a thing somebody knows, as they would put it to themselves. Kinds are the same everywhere; what is not given is left out
export const FACT = {
  kin: (f) => (f.died ? `My ${f.rel} ${f.name} died in ${f.died}.` : `My ${f.rel} is ${f.name}.`),
  way: (f) => (f.from ? `I learned ${f.way} from ${f.rel ? `my ${f.rel} ` : ''}${f.from}.` : `I found out ${f.way} by myself.`),
  song: (f) => `I know the song "${f.song}", about ${f.about}${f.maker ? `. ${f.maker} made it` : ''}.`,
  luck: (f) => `For luck our house keeps ${f.luck}.`,
  dead: (f) => `We honour our dead by ${f.dead}.`,
  feast: (f) => `Our feast is ${f.feast}.`,
  crest: (f) => `The mark of our house is ${f.crest}.`,
  feud: (f) => `Our house and the house of ${f.house} are enemies, since ${f.why} in ${f.year}.`,
  peace: (f) => `Our house and the house of ${f.house} were enemies, but made peace in ${f.year}.`,
  friend: (f) => `${f.name} is my friend.`,
  foe: (f) => `I cannot stand ${f.name}${f.why ? `: ${f.why}` : ''}.`,
  tale: (f) => `They tell of ${f.title}, in ${f.year}: ${f.gist}.`,
  saw: (f) => `I saw ${f.title} myself, in ${f.year}: ${f.gist}.`,
  stone: (f) => `The stone ${f.where} is for ${f.title}.`,
  news: (f) => `News: ${f.news}.`,
  did: (f) => `The wayfarer ${f.did}.`,
  trade: (f) => `I am a ${f.trade}${f.place ? ` at the ${f.place}` : ''}.`,
  likes: (f) => `I like ${f.gift}.`,
  worry: (f) => `I worry: ${f.worry}.`,
  lead: (f) => `${f.name} leads the village.`,
  fond: () => 'I am growing fond of the wayfarer.',
  wed: () => 'The wayfarer and I are married.',
  parent: () => 'The wayfarer is my parent.',
  cross: (f) => `I am angry with the wayfarer: ${f.why}.`,
};
export const factText = (f) => FACT[f.t](f);
// o: { name, age, trade, house, temper, greet, feel: [kind, why] | null, facts: [...], season, hour, sky, to: 'the wayfarer' | a name, ties: 'a stranger' | 'a friend' | ... , line }
export function sheet(o) {
  return `${o.name}, ${o.age}, ${o.trade}, house of ${o.house}. ${cap(o.temper)}. Greets with "${o.greet}".\n` +
    (o.feel ? `Feels ${o.feel[0]}${o.feel[1] ? `: ${o.feel[1]}` : ''}.\n` : '') +
    (o.facts.length ? o.facts.map(f => `- ${factText(f)}\n`).join('') : '') +
    `${o.season}, ${o.hour}, ${o.sky}. Speaking to ${o.to}, ${o.ties}.\n${o.to === 'the wayfarer' ? 'Wayfarer' : o.to}: ${o.line}`;
}
export const wrap = (text) => `<|im_start|>user\n${text}<|im_end|>\n<|im_start|>assistant\n`;
