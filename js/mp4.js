// A small MP4 writer, for the one film the game makes of itself (js/filmsave.js): one H.264 picture track, one AAC sound track, everything already in memory.
// The index (moov) is written before the pictures, so that a player can start at once. ISO/IEC 14496-12 and -14.

const enc = (s) => [...s].map(c => c.charCodeAt(0));
const u16 = (v) => [(v >>> 8) & 255, v & 255];
const u32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
const zeros = (n) => new Array(n).fill(0);
function join(parts) {
  let n = 0; for (const p of parts) n += p.length; const out = new Uint8Array(n); let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
const box = (type, ...parts) => { const body = join(parts.map(p => (p instanceof Uint8Array ? p : new Uint8Array(p)))); return join([new Uint8Array(u32(body.length + 8)), new Uint8Array(enc(type)), body]); };
const full = (type, version, flags, ...parts) => box(type, [version, (flags >>> 16) & 255, (flags >>> 8) & 255, flags & 255], ...parts);
const MATRIX = [...u32(0x10000), ...u32(0), ...u32(0), ...u32(0), ...u32(0x10000), ...u32(0), ...u32(0), ...u32(0), ...u32(0x40000000)];

// sound as ffmpeg writes it to a bare .aac file: a short header before every packet of 1024 samples
export function readADTS(bytes) {
  const RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350], frames = []; let at = 0, head = null;
  while (at + 7 <= bytes.length) {
    if (bytes[at] !== 0xff || (bytes[at + 1] & 0xf0) !== 0xf0) throw new Error('the sound file is not as expected');
    const bare = bytes[at + 1] & 1, kind = (bytes[at + 2] >> 6) + 1, fi = (bytes[at + 2] >> 2) & 15, ch = ((bytes[at + 2] & 1) << 2) | (bytes[at + 3] >> 6), len = ((bytes[at + 3] & 3) << 11) | (bytes[at + 4] << 3) | (bytes[at + 5] >> 5), skip = bare ? 7 : 9;
    if (len <= skip || at + len > bytes.length) break;
    if (!head) head = { rate: RATES[fi], channels: ch, config: new Uint8Array([(kind << 3) | (fi >> 1), ((fi & 1) << 7) | (ch << 3)]) };
    frames.push(bytes.subarray(at + skip, at + len)); at += len;
  }
  return { ...head, frames };
}

/* video: { width, height, fps, avcC: Uint8Array, samples: [{ data, key, at }] in the order the encoder gave them; at: the frame's place in the film, 0.. }
   audio: what readADTS returns, or null. Returns a Blob. */
export function writeMP4(video, audio) {
  const { width, height, fps, avcC, samples } = video, VT = fps * 1000, VD = 1000, MT = 1000;
  const vdur = samples.length * VD, adur = audio ? audio.frames.length * 1024 : 0, secsV = vdur / VT, secsA = audio ? adur / audio.rate : 0;
  // one second of pictures, then one second of sound, and so on
  const chunks = [], perV = Math.max(1, Math.round(fps)), perA = audio ? Math.max(1, Math.round(audio.rate / 1024)) : 1;
  for (let s = 0, v = 0, a = 0; v < samples.length || (audio && a < audio.frames.length); s++) {
    if (v < samples.length) { const n = Math.min(perV, samples.length - v); chunks.push({ track: 1, first: v, n }); v += n; }
    if (audio && a < audio.frames.length) { const n = Math.min(perA, audio.frames.length - a); chunks.push({ track: 2, first: a, n }); a += n; }
  }
  const dataOf = (c, i) => (c.track === 1 ? samples[c.first + i].data : audio.frames[c.first + i]);
  let total = 0; for (const c of chunks) { c.at = total; for (let i = 0; i < c.n; i++) total += dataOf(c, i).length; }
  if (total > 0xfff00000) throw new Error('the film is too large for one file');

  const stco = (track, base) => { const L = chunks.filter(c => c.track === track); return full('stco', 0, 0, u32(L.length), L.flatMap(c => u32(base + c.at))); };
  const stsc = (track) => { const L = chunks.filter(c => c.track === track), runs = []; L.forEach((c, i) => { if (!runs.length || runs[runs.length - 1][1] !== c.n) runs.push([i + 1, c.n]); }); return full('stsc', 0, 0, u32(runs.length), runs.flatMap(([f, n]) => [...u32(f), ...u32(n), ...u32(1)])); };
  const dinf = box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1)));
  const mdhd = (scale, dur) => full('mdhd', 0, 0, u32(0), u32(0), u32(scale), u32(dur), u16(0x55c4), u16(0));
  const hdlr = (type, name) => full('hdlr', 0, 0, u32(0), enc(type), zeros(12), enc(name), [0]);
  const tkhd = (id, secs, w, h, vol) => full('tkhd', 0, 7, u32(0), u32(0), u32(id), u32(0), u32(Math.round(secs * MT)), zeros(8), u16(0), u16(0), u16(vol), u16(0), MATRIX, u32(w * 65536), u32(h * 65536));

  const moov = (base) => {
    // pictures may come out of the encoder in another order than they are shown in; the table of differences puts that right
    const late = samples.map((s, i) => (s.at - i) * VD), ctts = late.some(v => v !== 0) ? full('ctts', 1, 0, u32(samples.length), late.flatMap(v => [...u32(1), ...u32(v >>> 0)])) : new Uint8Array(0);
    const keys = []; samples.forEach((s, i) => { if (s.key) keys.push(i + 1); });
    const avc1 = box('avc1', zeros(6), u16(1), zeros(16), u16(width), u16(height), u32(0x00480000), u32(0x00480000), u32(0), u16(1), zeros(32), u16(24), u16(0xffff),
      box('avcC', avcC), box('colr', enc('nclx'), u16(1), u16(1), u16(1), [0]), box('pasp', u32(1), u32(1)));
    const vtrak = box('trak', tkhd(1, secsV, width, height, 0), box('mdia', mdhd(VT, vdur), hdlr('vide', 'Pictures'), box('minf', full('vmhd', 0, 1, zeros(8)), dinf, box('stbl',
      full('stsd', 0, 0, u32(1), avc1), full('stts', 0, 0, u32(1), u32(samples.length), u32(VD)), ctts, full('stss', 0, 0, u32(keys.length), keys.flatMap(u32)), stsc(1),
      full('stsz', 0, 0, u32(0), u32(samples.length), samples.flatMap(s => u32(s.data.length))), stco(1, base)))));
    let atrak = new Uint8Array(0);
    if (audio) {
      const desc = (tag, body) => [tag, body.length, ...body];
      const es = desc(3, [...u16(2), 0, ...desc(4, [0x40, 0x15, 0, 0, 0, ...u32(192000), ...u32(192000), ...desc(5, [...audio.config])]), ...desc(6, [2])]);
      const mp4a = box('mp4a', zeros(6), u16(1), zeros(8), u16(audio.channels), u16(16), u16(0), u16(0), u32((audio.rate * 65536) >>> 0), full('esds', 0, 0, es));
      // the sound coder adds a little silence in front of the song (1024 samples): the edit list skips it, so that sound and picture start together
      atrak = box('trak', tkhd(2, secsA, 0, 0, 0x0100), box('edts', full('elst', 0, 0, u32(1), u32(Math.round((adur - 1024) / audio.rate * MT)), u32(1024), u16(1), u16(0))),
        box('mdia', mdhd(audio.rate, adur), hdlr('soun', 'Sound'), box('minf', full('smhd', 0, 0, zeros(4)), dinf, box('stbl',
          full('stsd', 0, 0, u32(1), mp4a), full('stts', 0, 0, u32(1), u32(audio.frames.length), u32(1024)), stsc(2),
          full('stsz', 0, 0, u32(0), u32(audio.frames.length), audio.frames.flatMap(f => u32(f.length))), stco(2, base)))));
    }
    const mvhd = full('mvhd', 0, 0, u32(0), u32(0), u32(MT), u32(Math.round(Math.max(secsV, secsA) * MT)), u32(0x10000), u16(0x0100), zeros(10), MATRIX, zeros(24), u32(3));
    return box('moov', mvhd, vtrak, atrak);
  };

  const ftyp = box('ftyp', enc('isom'), u32(512), enc('isom'), enc('iso2'), enc('avc1'), enc('mp41'));
  const size = moov(0).length, base = ftyp.length + size + 8, parts = [ftyp, moov(base), new Uint8Array([...u32(total + 8), ...enc('mdat')])];
  for (const c of chunks) for (let i = 0; i < c.n; i++) parts.push(dataOf(c, i));
  return new Blob(parts, { type: 'video/mp4' });
}
