// Pieces in and out of the music house as standard MIDI files, which is what Pulse Studio (and everything else) reads and writes.
//   node tools/pulse/midi.mjs out <dir>                    every piece in js/songs.js, as <id>.mid
//   node tools/pulse/midi.mjs in <file.mid> <instrument>   a tune written elsewhere, as a piece for js/songs.js (printed)
//   node tools/pulse/midi.mjs test                         out and back in again: every piece must come back as it went
// A tune coming in has to lie on the instrument's own notes (js/songs.js says which): anything else is named and refused, or
// with SNAP=1 moved to the nearest. Its notes are set on a grid of quarter beats; a tune finer than that is not for a beginner.
import fs from 'fs';
import { SONGS, INSTR, read } from '../../js/songs.js';
const PPQ = 480, GM = { koto: 107, shamisen: 106, shakuhachi: 77, taiko: 116 };      // General MIDI's own numbers for these four
const vlq = (n) => { const b = [n & 127]; while ((n >>= 7)) b.unshift((n & 127) | 128); return b; }, u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
export function toMidi(song) {
  const I = INSTR[song.inst], R = read(song), ch = I.drum ? 9 : 0, ev = [], us = Math.round(60e6 / song.bpm), name = [...Buffer.from(song.title, 'latin1')];
  for (const n of R.notes) { const m = I.notes[n.lane], on = Math.round(n.t * PPQ), off = Math.round((n.t + (I.hold ? n.len * 0.96 : Math.min(n.len, 1) * 0.9)) * PPQ); ev.push([on, 1, [0x90 | ch, m, Math.round(n.vel * 110)]], [off, 0, [0x80 | ch, m, 0]]); }
  ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const t = [0, 0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255, 0, 0xff, 0x58, 4, 4, 2, 24, 8, 0, 0xff, 0x03, ...vlq(name.length), ...name, 0, 0xc0 | ch, GM[song.inst]]; let at = 0;
  for (const [tick, , bytes] of ev) { t.push(...vlq(tick - at), ...bytes); at = tick; } t.push(...vlq(Math.max(0, Math.round(R.beats * PPQ) - at)), 0xff, 0x2f, 0);
  return Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, PPQ >> 8, PPQ & 255, 0x4d, 0x54, 0x72, 0x6b, ...u32(t.length), ...t]);
}
// every note of a MIDI file: { t: beats, len: beats, m: pitch, vel }, and its pace
export function notesOf(buf) {
  if (buf.toString('latin1', 0, 4) !== 'MThd') throw new Error('not a MIDI file'); const ppq = buf.readUInt16BE(12), out = []; let p = 8 + buf.readUInt32BE(4), bpm = 0;
  if (ppq & 0x8000) throw new Error('timed in film frames, not beats');
  while (p + 8 <= buf.length) {
    const id = buf.toString('latin1', p, p + 4), len = buf.readUInt32BE(p + 4), end = p + 8 + len; p += 8; if (id !== 'MTrk') { p = end; continue; } let tick = 0, st = 0; const open = {};
    while (p < end) {
      let d = 0, b; do { b = buf[p++]; d = (d << 7) | (b & 127); } while (b & 128); tick += d; let s = buf[p]; if (s & 128) { st = s; p++; } else s = st;
      if (s === 0xff) { const ty = buf[p++]; let l = 0; do { b = buf[p++]; l = (l << 7) | (b & 127); } while (b & 128); if (ty === 0x51 && !bpm) bpm = 60e6 / ((buf[p] << 16) | (buf[p + 1] << 8) | buf[p + 2]); p += l; }
      else if (s === 0xf0 || s === 0xf7) { let l = 0; do { b = buf[p++]; l = (l << 7) | (b & 127); } while (b & 128); p += l; }
      else { const hi = s & 0xf0, a = buf[p++], v = hi === 0xc0 || hi === 0xd0 ? 0 : buf[p++], k = (s & 15) * 128 + a; if (hi === 0x90 && v) { open[k] = { t: tick / ppq, len: 0.25, m: a, vel: v / 127 }; out.push(open[k]); } else if (hi === 0x80 || hi === 0x90) { if (open[k]) { open[k].len = Math.max(0.1, tick / ppq - open[k].t); delete open[k]; } } }
    }
    p = end;
  }
  return { notes: out.sort((a, b) => a.t - b.t || a.m - b.m), bpm: bpm || 120 };
}
// a MIDI tune as a piece in the music house's own writing
export function fromMidi(buf, inst, o = {}) {
  const I = INSTR[inst], names = I.lanes || I.pads, { notes, bpm } = notesOf(buf), bad = new Set(), G = 4, cells = new Map(); let last = 0;
  for (const n of notes) { let lane = I.notes.indexOf(n.m); if (lane < 0) { if (!o.snap) { bad.add(n.m); continue; } lane = I.notes.reduce((b, m, i) => (Math.abs(m - n.m) < Math.abs(I.notes[b] - n.m) ? i : b), 0); } const q = Math.round(n.t * G), e = Math.max(q + 1, Math.round((n.t + n.len / (I.hold ? 0.96 : 1)) * G)), c = cells.get(q) || []; if (!c.some(x => x.lane === lane)) c.push({ lane, e, vel: n.vel }); cells.set(q, c); last = Math.max(last, I.hold ? e : q + 1); }
  if (bad.size) throw new Error(`notes the ${I.name.toLowerCase()} here does not have: ${[...bad].sort((a, b) => a - b).join(', ')} (it has ${I.notes.join(', ')}); SNAP=1 moves them to the nearest`);
  const beats = Math.ceil(last / G / 4) * 4, bars = [], held = (q) => I.hold && [...cells.entries()].some(([s, c]) => s < q && c.some(x => x.e > q)) && !cells.has(q);
  for (let b = 0; b < beats; b += 4) { const toks = []; for (let i = 0; i < 4; i++) { const q0 = (b + i) * G, sub = [0, 1, 2, 3].map(k => { const c = cells.get(q0 + k); return c ? c.map(x => names[x.lane] + (x.vel > 0.95 ? '!' : x.vel < 0.55 ? ',' : '')).join('+') : held(q0 + k) || (!I.hold && false) ? '-' : '.'; }); const two = sub[1] === (sub[0] === '.' ? '.' : sub[1]) && [sub[1], sub[3]].every(s => s === '.' || s === '-'), one = two && (sub[2] === '.' || sub[2] === '-'); toks.push(one ? sub[0] : two ? sub[0] + '/' + sub[2] : sub.join('/')); } bars.push(toks.join(' ')); }
  // a plucked or struck note is written as ringing on through the rests that follow it, as the copybook has it
  const text = bars.join(' | '), written = I.hold ? text : text.replace(/(\S+)((?: \.| \| \.)+)/g, (m, a, rest) => (a === '.' || a.includes('/') ? m : a + rest.replace(/\./g, '-')));
  return { id: o.id || 'tune', inst, title: o.title || 'A tune', by: o.by || 'You', bpm: Math.round(bpm), fee: 0, about: o.about || '', bars: written };
}
const [, , cmd, a, b] = process.argv;
if (cmd === 'out') { fs.mkdirSync(a, { recursive: true }); for (const s of SONGS) { fs.writeFileSync(`${a}/${s.id}.mid`, toMidi(s)); console.log(`${a}/${s.id}.mid`, s.title, `(${INSTR[s.inst].name})`); } }
else if (cmd === 'in') { const s = fromMidi(fs.readFileSync(a), b, { snap: process.env.SNAP === '1' }), r = read(s); console.log(JSON.stringify(s, null, 1)); console.error(r.bad.length ? 'not well formed: ' + r.bad.join('; ') : `${r.bars} bars, ${r.notes.length} notes, ${r.secs.toFixed(0)} seconds`); }
else if (cmd === 'test') { let bad = 0; for (const s of SONGS) { const back = fromMidi(toMidi(s), s.inst, { id: s.id, title: s.title }), A = read(s), B = read(back), same = A.notes.length === B.notes.length && A.notes.every((n, i) => n.lane === B.notes[i].lane && Math.abs(n.t - B.notes[i].t) < 1e-6 && (!INSTR[s.inst].hold || Math.abs(n.len - B.notes[i].len) < 0.26)) && back.bpm === s.bpm && !B.bad.length; if (!same) { bad++; console.log('FAIL', s.id, '\n  went', s.bars, '\n  came', back.bars); } else console.log('ok  ', s.id.padEnd(8), `${A.notes.length} notes out and back, ${toMidi(s).length} bytes`); } console.log(bad ? `*** ${bad} FAILED ***` : 'every piece comes back as it went'); process.exit(bad ? 1 : 0); }
