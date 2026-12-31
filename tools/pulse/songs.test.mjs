// Reads every piece in js/songs.js and checks it: whole bars, known strings, and Sakura Sakura against the tune written out in note names.
//   node tools/pulse/songs.test.mjs
import { SONGS, INSTR, read, words } from '../../js/songs.js';
let bad = 0; const NAME = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], nm = (m) => NAME[m % 12] + (Math.floor(m / 12) - 1);
for (const s of SONGS) {
  const I = INSTR[s.inst], r = read(s), used = [...new Set(r.notes.map(n => n.lane))].sort(), gaps = r.notes.slice(1).map((n, i) => (n.t - r.notes[i].t) * 60 / s.bpm).filter(g => g > 0), fastest = Math.min(...gaps), leap = Math.max(...r.notes.slice(1).map((n, i) => Math.abs(n.lane - r.notes[i].lane)));
  if (r.bad.length) { bad++; console.log('FAIL', s.id, r.bad.join('; ')); }
  if (s.needs && !SONGS.find(q => q.id === s.needs && q.inst === s.inst)) { bad++; console.log('FAIL', s.id, 'needs a piece that is not there'); }
  console.log(`${s.id.padEnd(8)} ${s.inst.padEnd(10)} ${String(r.bars).padStart(2)} bars ${String(r.notes.length).padStart(3)} notes ${r.secs.toFixed(0).padStart(3)} s at ${s.bpm} | quickest ${fastest.toFixed(2)} s apart, widest leap ${leap} | lanes ${used.join('')} | ${[...new Set(r.notes.map(n => nm(I.notes[n.lane])))].join(' ')}`);
}
// Sakura Sakura, in A (the key it is usually written in), a fourth below the game's tuning
const REF = 'A4 A4 B4 | A4 A4 B4 | A4 B4 C5 B4 | A4 B4 A4 F4 | E4 C4 E4 F4 | E4 E4 C4 B3 | A4 B4 C5 B4 | A4 B4 A4 F4 | E4 C4 E4 F4 | E4 E4 C4 B3 | A4 A4 B4 | A4 A4 B4 | E4 F4 B4 A4 F4 | E4'.replace(/\|/g, '').trim().split(/\s+/);
const midi = (n) => NAME.indexOf(n.slice(0, -1)) + 12 * (+n.slice(-1) + 1), sk = read(SONGS.find(s => s.id === 'sakura')), got = sk.notes.map(n => INSTR.koto.notes[n.lane] - 5), want = REF.map(midi);
const same = got.length === want.length && got.every((m, i) => m === want[i]); if (!same) bad++; console.log(same ? 'ok   Sakura Sakura is the tune, note for note (' + got.length + ' notes)' : 'FAIL Sakura: ' + got.map(nm).join(' ') + ' vs ' + want.map(nm).join(' '));
const lens = sk.notes.map(n => n.len).join(' '); console.log('     its note lengths in beats:', lens);
console.log('     as words:', words(sk.notes.slice(0, 8).map(n => n.lane)));
console.log(bad ? `*** ${bad} FAILED ***` : 'all pieces read');
