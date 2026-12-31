// Pulse Studio's instrument engine, inside the game (docs/adr/0040).
// audio/pulse-voice.wasm is the Instrument Lab's own voice model from pulse.ruv.io (lab/voice.wasm, 41 kB of Rust: plucked strings,
// struck bars, blown pipes and drums worked out as physics, with no recordings in it). It is packed into the game when the game is
// built, because the page the game runs in may fetch nothing from another site while it plays. It is asked for one note at a time
// and gives back the sound of that note; what the game does with the notes (which instrument is which voice, how they are layered,
// when they sound) is all in this file.
//   the top half is plain arithmetic and runs anywhere (tools/pulse/lab.mjs listens to it under node);
//   createPulse(sound) is the part that plays, through the game's own mixer (js/sound.js).
export const SR = 32000;                                                   // Pulse renders its voices at this rate; so does the game
export const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

// ---------------------------------------------------------------- the engine: one note in, its sound out
export async function createEngine(bytes) {
  const { instance } = await WebAssembly.instantiate(bytes, {}), X = instance.exports; let n = 0, ms = 0;
  if (typeof X.render !== 'function' || !X.memory) throw new Error('not the Pulse voice engine');
  // voice: which of Pulse's instruments (0-45). f: Hz. vel, tone: 0..1 (how hard, how bright). secs: up to six.
  const render = (voice, f, vel, tone, secs, seed = 1) => {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0, len = Math.max(0.02, Math.min(6, secs)), p = X.render(voice | 0, f, vel, tone, len, SR, seed | 0);
    if (!p) return new Float32Array(Math.floor(len * SR)); const out = new Float32Array(X.memory.buffer, p, Math.floor(len * SR)).slice(); n++; ms += (typeof performance !== 'undefined' ? performance.now() : 0) - t0; return out;
  };
  return { render, get made() { return n; }, get ms() { return ms; } };
}

// ---------------------------------------------------------------- the instruments, as layers of Pulse voices
// A layer: v Pulse voice, g how loud, tone how bright, st semitones off the note, f a fixed pitch in Hz (drums), len seconds rendered,
// at seconds late, slow: rendered that many times higher and shorter and then played back as much slower (which makes a struck bar
// ring that many times longer than the model lets it), drive: pressed against a soft ceiling.  Pulse has a Koto and a Shakuhachi of its own. It has no shamisen and no taiko, so those two are built
// here out of what it does have: a plectrum on a short bright string, the buzz of a sitar's bridge and a hand on a skin for the one;
// its low drum, its membrane and its wood block for the other.
export const PATCH = {
  koto:       { name: 'Koto', pulse: 'Koto', len: 2.3, vol: 0.95, room: 0.30, damp: 0.05, L: [{ v: 4, g: 1, tone: 0.8 }] },
  shamisen:   { name: 'Shamisen', pulse: 'Mandolin, Sitar and Udu', len: 1.25, vol: 0.90, room: 0.14, damp: 0.03,
                L: [{ v: 27, g: 1, tone: 0.9 }, { v: 7, g: 0.45, tone: 0.7 }, { v: 19, g: 0.5, f: 392, tone: 0.9, len: 0.16 }] },
  shakuhachi: { name: 'Shakuhachi', pulse: 'Shakuhachi', len: 4.2, vol: 0.40, room: 0.45, hold: true, L: [{ v: 37, g: 1, tone: 0.78 }] },
  taiko:      { name: 'Taiko', pulse: 'Log drum, Kick, Tabla, Udu and Wood block', len: 1.1, vol: 1.0, room: 0.20, drum: true,
                S: {                                                           // strokes, by the number a song calls them
                  36: { name: 'don', L: [{ v: 14, g: 0.6, tone: 0.2 }, { v: 14, g: 1.0, tone: 0.8, slow: 0.62, drive: 2 }, { v: 10, g: 0.6, tone: 0.6, slow: 0.5 }, { v: 11, g: 0.18, tone: 0.1 }] },      // the middle of the big head
                  37: { name: 'don, soft', g: 0.5, L: [{ v: 14, g: 0.7, tone: 0.1 }, { v: 14, g: 0.8, tone: 0.5, slow: 0.62 }, { v: 10, g: 0.5, tone: 0.4, slow: 0.5 }] },
                  38: { name: 'ka', len: 0.35, L: [{ v: 11, g: 1, tone: 0.55 }, { v: 19, g: 0.5, f: 392, tone: 0.8, len: 0.2 }] },                          // the rim
                  40: { name: 'ten', len: 0.6, g: 0.8, L: [{ v: 21, g: 1, f: 262, tone: 0.55 }, { v: 19, g: 0.35, f: 330, tone: 0.7, len: 0.2 }] },         // the small tight drum
                  42: { name: 'chan', len: 0.9, g: 0.6, L: [{ v: 15, g: 1, f: 1568, tone: 0.75 }, { v: 35, g: 0.4, f: 3136, tone: 0.6 }] },                 // the hand gong
                } },
  // The town's great bell: Pulse's tubular bell and its bronze keys (whose paired tone beats slowly, as a great bell's does), rendered
  // high and let down two octaves so that they ring for ten seconds, over a hum. Most of it lies above 300 Hz, where a phone can say it
  bell:       { name: 'Great bell', pulse: 'Tubular Bells and Gamelan', len: 11, vol: 1.0, room: 0.35,
                L: [{ v: 34, g: 0.8, f: 261.63, tone: 0.7, slow: 2 }, { v: 18, g: 1.0, f: 329.63, tone: 0.7, slow: 4 }, { v: 18, g: 0.6, f: 523.25, tone: 0.8, slow: 3, len: 8 }, { v: 18, g: 0.3, f: 130.81, tone: 0.4, slow: 4 }, { v: 14, g: 0.5, tone: 0.5, len: 0.5, slow: 0.6 }] },
};

const slowed = (a, k) => {                                                    // the same sound, k times slower and lower (under 1: quicker and higher)
  if (!k || k === 1) return a; const n = Math.floor(a.length * k), out = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i / k, j = p | 0, f = p - j; out[i] = a[j] + ((a[j + 1] ?? 0) - a[j]) * f; } return out;
};
// one note of an instrument: all its layers, mixed. midi is the pitch (for a drum, which stroke)
export function note(engine, inst, midi, vel = 0.85) {
  const P = PATCH[inst], S = P.S ? P.S[midi] || P.S[36] : P, len = S.len || P.len, n = Math.floor(len * SR), out = new Float32Array(n);
  for (const [i, l] of S.L.entries()) {
    const k = l.slow || 1, a = slowed(engine.render(l.v, (l.f || hz(midi + (l.st || 0))) * k, vel, l.tone ?? 0.5, Math.min(l.len || len, len) / k, 11 + i * 7 + (midi | 0)), k), o = Math.floor((l.at || 0) * SR), m = Math.min(a.length, n - o), d = l.drive || 0, dn = d ? Math.tanh(d) : 1;
    for (let j = 0; j < m; j++) out[o + j] += (d ? Math.tanh(a[j] * d) / dn : a[j]) * l.g;      // (drive: pressed against a soft ceiling, which gives a low drum the overtones a small speaker needs to say it at all)
  }
  let peak = 0; for (let i = 0; i < n; i++) { const v = Math.abs(out[i]); if (v > peak) peak = v; }
  const k = peak > 1e-6 ? 0.86 * (S.g || 1) / peak : 1, fade = Math.min(n, Math.floor(0.04 * SR)); for (let i = 0; i < n; i++) out[i] *= k; for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;      // every note as loud as the next, and none cut off with a click
  return out;
}

// ---------------------------------------------------------------- the part that plays
// Every note is made once, the first time it is wanted, and kept. play() starts a kept note at an exact moment on the mixer's clock,
// which is what lets a lesson say whether a string was plucked on the beat.
const IN = [0, 1, 5, 7, 8], YO = [0, 2, 5, 7, 9];                           // the close, dark five-note scale, and the open bright one
export const SCALES = { in: IN, yo: YO };
export const degree = (scale, d, root = 62) => root + scale[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5);

export function createPulse(sound, fetcher = fetch) {
  const P = { ok: false, failed: '', PATCH, loud: 1 }, kept = new Map(), live = [], last = {}, sends = {}; let E = null, loading = null, room = null, roomOf = null, keptBytes = 0, played = 0, fell = 0;
  // the engine comes with the game's own files, a little after the valley has begun to load
  P.load = () => loading || (loading = Promise.resolve().then(() => fetcher('./audio/pulse-voice.wasm')).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(createEngine).then(e => { E = e; P.ok = true; return true; }).catch(e => { P.failed = String(e && e.message || e); return false; }));
  const key = (inst, midi) => inst + ':' + midi;
  // the note as numbers (made now if it has to be: a few thousandths of a second)
  P.pcm = (inst, midi) => {
    if (!E || !PATCH[inst]) return null; const k = key(inst, midi); let a = kept.get(k); if (a) { a.at = performance.now(); return a; }
    if (keptBytes > 14e6) { const old = [...kept.entries()].filter(([q]) => !q.startsWith('bell')).sort((x, y) => x[1].at - y[1].at).slice(0, 12); for (const [q, v] of old) { keptBytes -= v.n * 4; kept.delete(q); } }      // a phone's memory is not ours to fill: the notes longest unplayed go
    a = { pcm: note(E, inst, midi), buf: null, at: performance.now() }; a.n = a.pcm.length; keptBytes += a.n * 4; kept.set(k, a); return a;
  };
  P.has = (inst, midi) => kept.has(key(inst, midi));
  // make these ready ahead of time, a note every few thousandths of a second so that nothing is held up. Resolves when all are made
  P.warm = (inst, midis) => new Promise(done => { const L = midis.filter(m => !P.has(inst, m)); const next = () => { if (!E || !L.length) return done(P.ok); P.pcm(inst, L.shift()); setTimeout(next, 4); }; P.load().then(next); });
  const buffer = (AC, a) => { if (!a.buf) { a.buf = AC.createBuffer(1, a.n, SR); a.buf.getChannelData(0).set(a.pcm); a.pcm = null; } return a.buf; };      // (once the mixer holds a note its numbers are let go: one copy is enough)
  // a room for the instruments to sound in: a second and a bit of fading noise. (The mixer's own echo comes back a third of a second late, which would answer every pluck with another.)
  function roomFor(bus) {
    if (room && roomOf === bus.AC) return room; const AC = bus.AC, n = Math.floor(AC.sampleRate * 1.5), ir = AC.createBuffer(2, n, AC.sampleRate); let s = 9;
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; const w = (s / 2147483648 - 1) * Math.exp(-i / (AC.sampleRate * 0.33)) * Math.min(1, i / 300); lp += (w - lp) * 0.42; d[i] = lp; } }
    const cv = AC.createConvolver(); cv.buffer = ir; const g = AC.createGain(); g.gain.value = 0.85; cv.connect(g); g.connect(bus.out); room = cv; roomOf = AC; for (const k in sends) delete sends[k]; return room;
  }
  const sendOf = (bus, inst) => { roomFor(bus); if (!sends[inst]) { const g = bus.AC.createGain(); g.gain.value = PATCH[inst].room || 0; g.connect(room); sends[inst] = g; } return sends[inst]; };
  // Without the engine (the file did not come, or the browser would not run it) an instrument is still heard: a plain plucked, blown or struck tone
  function plain(bus, inst, midi, t, vol, dur, dest) {
    const AC = bus.AC, pt = PATCH[inst], f = pt.drum ? (midi === 38 ? 900 : midi === 42 ? 1568 : midi === 40 ? 262 : 110) : hz(midi), o = AC.createOscillator(), g = AC.createGain(), len = pt.drum ? (midi === 38 ? 0.07 : 0.4) : pt.hold ? (dur || 1.2) : inst === 'bell' ? 6 : 1.2; fell++;
    o.type = pt.hold ? 'sine' : pt.drum ? 'sine' : 'triangle'; o.frequency.setValueAtTime(pt.drum && midi < 38 ? f * 1.8 : f, t); if (pt.drum && midi < 38) o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * 0.5, t + (pt.hold ? 0.06 : 0.004)); if (pt.hold) { g.gain.setValueAtTime(vol * 0.5, t + len); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.12); } else g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + len + 0.2); return { g, t, off(at) { try { g.gain.cancelScheduledValues(at); g.gain.setTargetAtTime(0, at, 0.04); } catch { /* gone already */ } } };
  }
  // Start a note. o: { when: the mixer's clock, vel 0..1, dur: seconds (a held note is let go after it), to: 'mus' for the music's side of the mixer, gain }.
  // Returns a handle whose off(when) lets the note go, or null if there is no sound to be had just now.
  P.play = (inst, midi, o = {}) => {
    const bus = sound.bus(), pt = PATCH[inst]; if (!bus || !pt) return null; const AC = bus.AC, t = Math.max(AC.currentTime + 0.001, o.when || 0), vel = o.vel ?? 0.8, vol = pt.vol * (0.22 + 0.78 * vel) * (o.gain ?? 1) * P.loud, dest = o.to === 'mus' ? bus.mus : bus.sfx; played++;
    if (window.__pulseLog) window.__pulseLog.push([inst, midi, +t.toFixed(3), vel]);
    if (pt.damp && last[inst]?.[midi]) last[inst][midi].off(t);          // the same string plucked again: what it was doing stops
    let a = P.pcm(inst, midi), h;
    if (!a) h = plain(bus, inst, midi, t, vol, o.dur, dest);
    else {
      let src = AC.createBufferSource(); const g = AC.createGain();
      try { src.buffer = buffer(AC, a); } catch { kept.delete(key(inst, midi)); keptBytes -= a.n * 4; a = P.pcm(inst, midi); src = AC.createBufferSource(); src.buffer = buffer(AC, a); }      // (a mixer opened afresh after a phone call would not take a note made for the old one: it is made again)
      g.gain.setValueAtTime(vol, t); src.connect(g); g.connect(dest); if (pt.room) g.connect(sendOf(bus, inst));
      const end = t + a.n / SR; src.start(t); h = { g, src, t, end, off(at) { const w = Math.max(at, AC.currentTime); try { g.gain.cancelScheduledValues(w); g.gain.setValueAtTime(vol, w); g.gain.setTargetAtTime(0, w, pt.hold ? 0.06 : pt.damp || 0.04); src.stop(w + 0.45); } catch { /* ended already */ } h.end = Math.min(h.end, w + 0.45); } };
      if (pt.hold && o.dur) h.off(t + o.dur); live.push(h); if (live.length > 30) { const now = AC.currentTime; for (let i = live.length - 1; i >= 0; i--) if (live[i].end < now) live.splice(i, 1); while (live.length > 30) live.shift().off(now); }
    }
    if (pt.damp) (last[inst] || (last[inst] = {}))[midi] = h; return h;
  };
  P.hush = () => { const bus = sound.bus(); if (!bus) return; const now = bus.AC.currentTime; for (const h of live.splice(0)) h.off(now); };      // everything stops (a lesson was left)
  P.now = () => { const bus = sound.bus(); return bus ? bus.AC.currentTime : null; };
  // How long after a note is asked for the ear has it: what the browser says of itself, and what the player has said of their headphones (a phone does not own up to a wireless pair's fifth of a second)
  P.lag = 0; P.late = () => { const bus = sound.bus(); return bus ? Math.min(0.2, (bus.AC.outputLatency || 0) + (bus.AC.baseLatency || 0)) + P.lag : 0; };

  // ---- small things played for their own sake
  const phrase = (inst, list, t0, o = {}) => { let t = t0; for (const [m, d, v] of list) { if (m != null) P.play(inst, m, { when: t, vel: v ?? 0.7, dur: d * 0.9, ...o }); t += d; } return t; };
  P.phrase = phrase;
  P.sweep = (inst = 'koto', up = true, when, root = 62, vel = 0.6) => { const bus = sound.bus(); if (!bus) return; const t0 = when ?? bus.AC.currentTime + 0.01; for (let i = 0; i < 9; i++) P.play(inst, degree(IN, up ? i + 2 : 10 - i, root), { when: t0 + i * 0.055, vel: vel * (0.6 + 0.05 * i) }); };      // a hand drawn across the strings
  let said = 0;
  const SAY = {                                                               // what the rest of the game asks the mixer for by name, played on these instruments instead
    bonsho: (t, how = 1) => { if (how < 0.02) return true; if (!P.has('bell', 36)) { if (P.ok) setTimeout(() => P.pcm('bell', 36), 30); return false; } P.play('bell', 36, { when: t, vel: 1, gain: 0.25 + 0.75 * Math.min(1, how) }); if (how > 0.6) sound.duck(3.4); return true; },
    koto: (t) => { if (!P.ok) return false; const d = [[4, 5, 7, 5, 4, 2], [7, 5, 4, 5, 2, 0], [2, 4, 5, 7, 9, 7], [9, 7, 5, 4, 5, 4]][said++ % 4]; phrase('koto', d.map((q, i) => [degree(IN, q, 62), i === 5 ? 0.9 : i % 2 ? 0.22 : 0.44, 0.5 + 0.06 * i]), t); return true; },
    don: (t, how = 1) => { P.play('taiko', 36, { when: t, vel: Math.min(1, 0.5 + 0.5 * how) }); return true; },
    ka: (t) => { P.play('taiko', 38, { when: t, vel: 0.8 }); return true; },
    drums: (t) => { [[36, 0, 1], [36, 0.42, 0.7], [38, 0.63, 0.7], [38, 0.84, 0.7], [36, 1.05, 1]].forEach(([m, d, v]) => P.play('taiko', m, { when: t + d, vel: v })); return true; },
  };
  for (const [k, f] of Object.entries(SAY)) sound.over(k, f);

  // ---- music in a room: somebody is playing in there. Made up as it goes, a bar at a time, in the old scales
  let band = null, bandT = 0, bandN = 0, seed = 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const KOTO = [64, 65, 69, 70, 74, 76, 77], SHAM = [62, 64, 65, 69, 70, 74];      // the strings and the places on the neck that the lessons use: nothing more has to be made for these players
  const BANDS = {
    // the lantern house after dark: a shamisen, a small drum, a hand gong
    lantern: { bpm: 104, gain: 0.5, bar(i, t, q, g) { let d = (this.d ?? 3); for (let k = 0; k < 8; k++) { if (rnd() < (k % 2 ? 0.5 : 0.86) && !(i % 4 === 3 && k > 4)) { d = Math.max(0, Math.min(5, d + Math.round(rnd() * 4 - 2))); if (i % 4 === 3 && k === 4) d = 0; P.play('shamisen', SHAM[d], { when: t + k * q, vel: k % 4 ? 0.5 : 0.72, gain: g }); } if (k === 2 || k === 6) P.play('taiko', 40, { when: t + k * q, vel: 0.55, gain: g }); if (k === 0 && i % 2 === 0) P.play('taiko', 42, { when: t, vel: 0.4, gain: g }); if (k === 7 && rnd() < 0.3) P.play('taiko', 40, { when: t + (k + 0.5) * q, vel: 0.4, gain: g }); } this.d = d; } },
    // the music house when nobody is being taught: the old man goes over something on the koto, stops, and goes over it again
    otoya: { bpm: 63, gain: 0.42, bar(i, t, q, g) { if (i % 3 === 2) return; let d = (this.d ?? 4); const n = 3 + Math.floor(rnd() * 4); for (let k = 0; k < n; k++) { d = Math.max(0, Math.min(6, d + [-2, -1, -1, 1, 1, 2][Math.floor(rnd() * 6)])); P.play('koto', KOTO[d], { when: t + k * q * (k % 3 === 2 ? 1.5 : 1), vel: 0.42 + 0.1 * rnd(), gain: g }); } this.d = d; } },
    // a festival: big drum, small drum, gong
    fest: { bpm: 116, gain: 0.6, bar(i, t, q, g) { const A = ['x.x.xx.x', 'x.xxx.x.', 'xx.xx.xx', 'x...x.xx'][i % 4]; for (let k = 0; k < 8; k++) { if (A[k] === 'x') P.play('taiko', k % 4 === 0 ? 36 : 37, { when: t + k * q, vel: k % 4 ? 0.6 : 0.95, gain: g }); if (k % 2) P.play('taiko', 40, { when: t + k * q, vel: 0.45, gain: g }); if (k === 0 || (k === 5 && i % 2)) P.play('taiko', 42, { when: t + k * q, vel: 0.35, gain: g }); } } },
  };
  // name: 'lantern', 'otoya', 'fest', or '' for nobody. level: 0..1, how near it is
  P.band = (name, level = 1) => { const b = BANDS[name] || null; if (b !== band) { band = b; bandN = 0; bandT = 0; if (b) { b.d = undefined; seed = 5 + name.length * 77; P.warm(name === 'otoya' ? 'koto' : name === 'lantern' ? 'shamisen' : 'taiko', name === 'otoya' ? KOTO : name === 'lantern' ? SHAM : [36, 37, 40, 42]); if (name === 'lantern') P.warm('taiko', [40, 42]); } } P.bandLevel = level; P.bandName = b ? name : ''; };
  sound.onTick(() => {
    if (!band || !P.ok) return; const now = P.now(); if (now == null) return; const q = 60 / band.bpm / 2, bar = q * 8; if (bandT < now - 0.5) bandT = now + 0.15;
    while (bandT < now + 0.4) { try { band.bar(bandN, bandT, q, band.gain * (P.bandLevel ?? 1)); } catch { /* skip a bar */ } bandN++; bandT += bar; }
  });
  P.stats = () => ({ ok: P.ok, failed: P.failed, made: E ? E.made : 0, ms: E ? E.ms : 0, kept: kept.size, bytes: keptBytes, played, plain: fell, sounding: live.length, band: P.bandName || '' });
  P.engine = () => E;
  return P;
}
