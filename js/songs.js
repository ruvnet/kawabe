// What is taught in the music house: four instruments and the pieces for them (docs/adr/0040).
// Sakura Sakura is the old tune every koto pupil in Japan begins with, written out here from its traditional string numbers.
// Everything else was written for this game, in the two five-note scales the instruments are tuned to.
//
// A piece is written the way a pupil's copybook has it. One token is one beat; bars are split by |
//   7        a note on the string (or hole, or stroke) of that name      -   the note before goes on ringing, or is held
//   .        a rest                                                       a/b two to the beat (a/b/c three, a/b/c/d four)
//   5+7      two together                                                 7!  struck harder      7,  softer
export const INSTR = {
  // thirteen strings in hira-joshi; a beginner's pieces lie on the third to the ninth. Tuned a fifth up from the usual, so that a phone can say the low ones
  koto: { name: 'Koto', jp: '\u7b8f', seal: '\u7b8f', item: 'koto', icon: 'koto', price: 150, verb: 'pluck', pads: '3456789', notes: [64, 65, 69, 70, 74, 76, 77], keys: 'asdfjkl', padName: 'String',
    what: 'Thirteen silk strings over a hollow body as long as you are tall. Each string has a bridge of its own, and is plucked with picks on thumb and two fingers. A beginner\u2019s pieces lie on the third string to the ninth.' },
  // three strings, a skin belly, no frets: the pitches are places on the neck
  shamisen: { name: 'Shamisen', jp: '\u4e09\u5473\u7dda', seal: '\u7d43', item: 'shamisen', icon: 'shamisen', price: 110, verb: 'strike', pads: '123456', notes: [62, 64, 65, 69, 70, 74], keys: 'sdfjkl', padName: 'Place',
    what: 'Three strings, a long bare neck and a skin belly, struck with a plectrum the size of a hand. It buzzes on purpose. Half the sound is the skin.' },
  // five holes in a length of bamboo root: five notes, and the first again an octave up
  shakuhachi: { name: 'Shakuhachi', jp: '\u5c3a\u516b', seal: '\u7af9', item: 'shakuhachi', icon: 'shakuhachi', price: 60, verb: 'blow', pads: '123456', notes: [62, 65, 67, 69, 72, 74], keys: 'sdfjkl', hold: true, padName: 'Hole',
    what: 'A length of bamboo root with five holes and no mouthpiece: only an edge, and your breath across it. Notes are held, and the holding is the music.' },
  // the middle of the head, or the rim. Either hand may do either
  taiko: { name: 'Taiko', jp: '\u592a\u9f13', seal: '\u9f13', item: 'drum', icon: 'drum', price: 90, verb: 'beat', pads: 'KDDK', lanes: 'DK', notes: [36, 38], keys: 'dfjk', drum: true, padName: 'Stroke', say: { D: 'Don', K: 'Ka' },
    what: 'A drum hollowed from one trunk, with a head on each end. The middle says don; the rim says ka. Everything else is when.' },
};
export const ORDER = ['koto', 'shamisen', 'shakuhachi', 'taiko'];

export const SONGS = [
  { id: 'first', inst: 'koto', title: 'First Strings', by: 'Old Neiro', bpm: 72, fee: 0,
    about: 'Up three strings and down again. Nobody has ever played it well the first time.',
    bars: '5 6 7 - | 7 6 5 - | 5 6 7 8 | 7 - - - | 9 8 7 6 | 5 6 7 - | 8 7 6 5 | 5 - - -' },
  { id: 'sakura', inst: 'koto', title: 'Sakura Sakura', by: 'Traditional', bpm: 76, fee: 10, needs: 'first',
    about: 'Cherry blossoms, as far as you can see. Every koto pupil begins here, and the old players never stop coming back to it.',
    bars: '7 7 8 - | 7 7 8 - | 7 8 9 8 | 7 8/7 6 - | 5 4 5 6 | 5 5/4 3 - | 7 8 9 8 | 7 8/7 6 - | 5 4 5 6 | 5 5/4 3 - | 7 7 8 - | 7 7 8 - | 5 6 8/7 6 | 5 - - -' },
  { id: 'rain', inst: 'koto', title: 'Rain on the Eaves', by: 'Old Neiro', bpm: 88, fee: 20, needs: 'sakura',
    about: 'Two to the beat, the way water comes off a roof. The left hand of it is patience.',
    bars: '5/7 5/7 6/7 5 | 5/8 5/8 6/8 7 | 9/8 7/6 5/6 7 | 8 - 7 - | 3/8 3/8 4/9 8 | 7/9 8/7 6/7 5 | 5/6 7/8 9/8 7/6 | 5 - - . | 5/7 5/7 6/7 5 | 5/8 5/8 6/8 7 | 9 8/7 6 5/4 | 3 - 5 - | 7/8 9/8 7/6 5/6 | 7 - 8/7 6 | 5/4 3/4 5 6 | 5 - - -' },
  { id: 'steps', inst: 'shamisen', title: 'Bachi Steps', by: 'Old Neiro', bpm: 84, fee: 0,
    about: 'One strike to a beat, up the neck and home. Keep the wrist loose and the count tight.',
    bars: '1 1 2 3 | 4 - 3 - | 4 5 4 3 | 2 - 1 - | 1 3 4 5 | 6 - 5 4 | 3 4 2 3 | 1 - - -' },
  { id: 'bushi', inst: 'shamisen', title: 'Kawabe Bushi', by: 'Old Neiro', bpm: 104, fee: 20, needs: 'steps',
    about: 'A road song for this valley: what the carters would sing coming down to the river, if they could carry a tune.',
    bars: '1/1 4 4/5 4 | 3/4 5/4 3 1 | 1/1 4 4/5 6 | 5/4 3/4 5 - | 6/6 5 4/5 4 | 3/4 5/4 3 1 | 2/3 4/3 2/1 2 | 1 - . 1/1 | 4 4/5 6 5/4 | 3 3/4 5 4/3 | 1/1 4 4/5 4 | 3/2 1/2 3 - | 6/5 4/5 6 5/4 | 3/4 5/4 3/2 1 | 2/3 4/5 4/3 2 | 1 - 1! .' },
  { id: 'breath', inst: 'shakuhachi', title: 'One Breath', by: 'Old Neiro', bpm: 60, fee: 0,
    about: 'Long notes, and nothing between them but the next breath. Hold each one until it is finished with you.',
    bars: '1 - - . | 2 - - . | 3 - 2 - | 1 - - . | 3 - - . | 4 - - . | 5 - 4 - | 3 - - . | 4 - 5 - | 6 - - . | 5 - 4 3 | 2 - 1 - | 1 - - -' },
  { id: 'cedars', inst: 'shakuhachi', title: 'Wind in the Cedars', by: 'Old Neiro', bpm: 66, fee: 20, needs: 'breath',
    about: 'It goes up the hill behind the shrine and comes down again slower. Monks play it instead of talking.',
    bars: '1 - 2/3 - | 4 - - 3 | 2/3 4 5 - | 4 - - . | 6 - 5/4 - | 5 - 4 3 | 2 - 3/2 1 | 1 - - . | 3 - 4/5 - | 6 - - 5 | 4/5 6 5 4 | 3 - - . | 2 - 3/4 - | 3 - 2 1 | 2/1 2 1 - | 1 - - -' },
  { id: 'donka', inst: 'taiko', title: 'Don, Don, Ka', by: 'Old Neiro', bpm: 92, fee: 0,
    about: 'Middle, middle, rim. Say it aloud as you play it; everybody does, and it works.',
    bars: 'D D K . | D D K . | D K D K | D D K . | D/D D K . | D/D D K . | D K D/D K | D! . D! .' },
  { id: 'matsuri', inst: 'taiko', title: 'Festival Drums', by: 'Old Neiro', bpm: 112, fee: 20, needs: 'donka',
    about: 'What the big drum says on the night the lanterns go down the river. It is meant to be heard two valleys away.',
    bars: 'D . D/D D | K/K D . D | D/D D/D K K | D! . . . | D D/D K/K D | D/D K D/D K | D/D D/D D/D K/K | D! . D! . | K/K K D D/D | K/K K D . | D/D K D/D K | D D D! . | D/D D/D K/K D | D/D K K/K D | D/D D/D D/D D/D | D! . D! .' },
];

// A piece, read into notes: { t: beats from the start, lane, len: beats it rings or is held, vel, bar }.
export function read(song, meter = 4) {
  const I = INSTR[song.inst], names = I.lanes || I.pads, notes = [], bad = []; let t = 0, bar = 0, lastAt = [];
  const one = (tok, at, len) => {
    if (tok === '.' || tok === '') { lastAt = []; return; } if (tok === '-') { for (const n of lastAt) n.len += len; return; }
    lastAt = []; for (const part of tok.split('+')) { const m = /^(.)([!,]?)$/.exec(part), lane = m ? names.indexOf(m[1]) : -1; if (lane < 0) { bad.push(`bar ${bar + 1}: "${part}"`); continue; } const n = { t: at, lane, len, vel: m[2] === '!' ? 1 : m[2] === ',' ? 0.55 : 0.8, bar }; notes.push(n); lastAt.push(n); }
  };
  for (const b of song.bars.split('|')) {
    const toks = b.trim().split(/\s+/).filter(Boolean); if (toks.length !== meter) bad.push(`bar ${bar + 1} has ${toks.length} beats`);
    for (const tok of toks) { const sub = tok.split('/'); sub.forEach((s, i) => one(s, t + i / sub.length, 1 / sub.length)); t += 1; } bar++;
  }
  return { notes, beats: t, bars: bar, bad, secs: t * 60 / song.bpm };
}
// A run of notes as a line of words, for finding what a played phrase is most like (js/music.js gives them to RuVector): each step
// said as how far it went up or down, the steps in twos and threes, and which strings they were. Six notes make about a hundred letters
export const shape = (lanes) => lanes.slice(1).map((l, i) => { const d = l - lanes[i]; return d === 0 ? 'eq0' : (d > 0 ? 'up' : 'dn') + Math.min(5, Math.abs(d)); });
export const words = (lanes) => { const s = shape(lanes), w = []; for (let i = 0; i < s.length; i++) { w.push(s[i]); if (i) w.push(s[i - 1] + '-' + s[i]); if (i > 1) w.push(s[i - 2] + '-' + s[i - 1] + '-' + s[i]); } for (const l of lanes) w.push('ln' + l); return w.join(' '); };
export const byId = Object.fromEntries(SONGS.map(s => [s.id, s]));
