// Sound for the adventure, all synthesised: effects, bell tones, and music in four layers.
// The valley starts silent. Each shrine that wakes gives the music one more voice.
const SCALE_YO = [0, 2, 5, 7, 9], SCALE_IN = [0, 1, 5, 7, 8];          // two five-note scales: open and bright, close and dark
const hz = (semi) => 146.83 * Math.pow(2, semi / 12);                   // semitones above D3

import { fetchAgain } from './again.js';
export function createSound() {
  let closed = false, AC = null, out = null, sfxG = null, musG = null, wet = null, noiseBuf = null, on = true;
  const Z = { layers: 0, mood: 0, scene: '' };                          // mood: 0 calm, 1 danger, 2 the last fight; scene names a recorded track
  // Recorded audio is optional. audio/manifest.json lists { music: { scene: file }, sfx: { name: file } }; whatever it
  // names replaces the synthesised version, and anything it does not name keeps the synth.
  const bank = { music: {}, sfx: {} }, bufs = {}; let track = null, trackKey = '';
  fetchAgain('./audio/manifest.json').then(r => r.json()).then(m => { if (m) { Object.assign(bank.music, m.music || {}); Object.assign(bank.sfx, m.sfx || {}); if (AC) loadSamples(); } }).catch(() => {});
  function loadSamples() { for (const [k, url] of Object.entries(bank.sfx)) if (!(k in bufs)) { bufs[k] = null; fetchAgain(url).then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b)).then(b => { bufs[k] = b; }).catch(() => {}); } }
  // A track may be a file name, or { src, gain, loop: [from, to] in seconds, quick: how fast it comes in }. The stretch looped lies inside the recording, with the music running on past both ends of it, so no gap a decoder leaves at the edges is ever heard
  const missed = {}, kept = {};                                                       // the two that come and go all day stay decoded, and the calm one goes on from where it left off
  function setTrack(key) {                                              // one looping recording per scene, cross-faded. It is played as a decoded buffer: on a phone a media element would want a tap of its own before it starts
    if (key === trackKey) return; trackKey = key; const t = AC.currentTime;
    if (track) { const old = track; old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, key === 'fight' ? 0.25 : 0.6); if (old.t0 != null && kept[old.key]) kept[old.key].at = (kept[old.key].at || 0) + t - old.t0; setTimeout(() => { try { old.src?.stop(); } catch { /* never started */ } old.g.disconnect(); }, 3000); track = null; }
    if (!key) return;
    const g = AC.createGain(); g.gain.value = 0; g.connect(musG); const T = typeof bank.music[key] === 'string' ? { src: bank.music[key] } : bank.music[key], mine = track = { g, src: null, key, t0: null };
    (kept[key] ? Promise.resolve(kept[key].buf) : fetch(T.src).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(b => AC.decodeAudioData(b))).then(buf => {
      if (T.loop && !kept[key]) kept[key] = { buf, at: 0 };
      if (track !== mine) return;                                       // the scene moved on while this was loading
      const src = AC.createBufferSource(); src.buffer = buf; src.loop = true; if (T.loop) { [src.loopStart, src.loopEnd] = T.loop; } src.connect(g); src.start(0, T.loop ? T.loop[0] + (key !== 'fight' ? kept[key].at % (T.loop[1] - T.loop[0]) : 0) : 0); mine.src = src; mine.t0 = AC.currentTime; g.gain.setTargetAtTime(T.gain ?? 0.9, AC.currentTime, T.quick ?? 0.9);
    }).catch(() => { missed[key] = (missed[key] || 0) + 1; if (missed[key] > 4) delete bank.music[key]; if (track === mine) { track = null; setTimeout(() => { if (trackKey === key && !track) trackKey = ''; }, 1500 * missed[key]); } });      // it did not arrive: asked for again, a few times, before the synthesised music takes over for good
  }
  let step = 0, nextT = 0, seed = 7, motif = [], bar = -1;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  function ensure() {
    if (closed) return null; if (AC) { if (AC.state !== 'running') AC.resume().catch(() => {}); return AC; }      // (a phone has a third state, 'interrupted': after a call, or a spell in the background)
    try {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* only iPhones and iPads have it: without it their silent switch mutes a game's sound, though not a video's */ }
      AC = new (window.AudioContext || window.webkitAudioContext)();
      out = AC.createGain(); out.gain.value = on ? 0.9 : 0; const last = AC.createDynamicsCompressor(); last.threshold.value = -7; last.knee.value = 7; last.ratio.value = 10; last.attack.value = 0.003; last.release.value = 0.22; out.connect(last); last.connect(AC.destination);      // (a loud moment is rounded off, not cut)
      sfxG = AC.createGain(); sfxG.gain.value = 0.9; sfxG.connect(out);
      musG = AC.createGain(); musG.gain.value = 0.5; musG.connect(out);
      const d = AC.createDelay(1), fb = AC.createGain(), lp = AC.createBiquadFilter();    // a little air: one filtered echo
      d.delayTime.value = 0.31; fb.gain.value = 0.32; lp.type = 'lowpass'; lp.frequency.value = 1800;
      wet = AC.createGain(); wet.gain.value = 0.35; wet.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(out);
      noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      nextT = AC.currentTime + 0.2; loadSamples();
    } catch { AC = null; }
    return AC;
  }
  // one enveloped oscillator
  function tone(type, f0, f1, t0, dur, vol, dest, attack = 0.004) {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t0); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.03); return g;
  }
  function noise(t0, dur, vol, type, f0, f1, q = 1, dest = sfxG) {
    const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf; s.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t0); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.03);
  }
  // a struck bell: a fundamental and the inharmonic partials that make metal sound like metal
  function bell(f, t0, vol, len, dest = sfxG) {
    [[1, 1, 1], [2.0, 0.55, 0.75], [2.76, 0.42, 0.55], [5.4, 0.22, 0.32], [8.93, 0.12, 0.2]].forEach(([m, a, l]) => { if (f * m > 15000) return; const g = tone('sine', f * m, 0, t0, len * l, vol * a, dest, 0.003); g.connect(wet); });
  }
  const SFX = {
    leap: (t) => { noise(t, 0.16, 0.07, 'bandpass', 500, 1500, 0.8); tone('sine', 190, 330, t, 0.12, 0.05, sfxG); }, land: (t, k = 0.5) => { noise(t, 0.09, 0.10 + 0.12 * k, 'lowpass', 700, 180); tone('sine', 120, 60, t, 0.09, 0.10 * k + 0.04, sfxG); },
    rocket: (t) => noise(t, 0.8, 0.05, 'bandpass', 900, 2600, 3), boom: (t) => { noise(t + 0.05, 0.5, 0.22, 'lowpass', 420, 90); tone('sine', 90, 42, t + 0.05, 0.4, 0.22, sfxG); for (let i = 0; i < 7; i++) noise(t + 0.25 + i * 0.07 * (1 + (i % 3) * 0.4), 0.03, 0.05, 'highpass', 2400); },
    step: (t) => noise(t, 0.05, 0.035, 'lowpass', 520, 260),
    // the fan: bamboo ribs snapping open, and a softer clack as it shuts
    fan: (t) => { noise(t, 0.022, 0.15, 'bandpass', 2500, 1700, 5); tone('triangle', 1280, 830, t, 0.05, 0.06, sfxG, 0.002); noise(t + 0.05, 0.016, 0.07, 'bandpass', 3200, 2300, 6); tone('sine', 420, 300, t, 0.06, 0.045, sfxG, 0.002); },
    fanshut: (t) => { noise(t, 0.02, 0.08, 'bandpass', 1500, 1100, 4); tone('triangle', 720, 480, t, 0.05, 0.045, sfxG, 0.002); },
    swing: (t, k = 0) => noise(t, 0.16, 0.13, 'bandpass', 700 + k * 250, 2400 + k * 500, 1.4),
    hit: (t) => { tone('sine', 170, 60, t, 0.11, 0.34, sfxG); noise(t, 0.06, 0.2, 'highpass', 1800, 0); },
    clank: (t) => { tone('square', 420, 300, t, 0.07, 0.1, sfxG); bell(1400, t, 0.06, 0.5); },
    kill: (t) => { [880, 660, 440].forEach((f, i) => tone('triangle', f, f * 0.8, t + i * 0.055, 0.09, 0.14, sfxG)); noise(t, 0.2, 0.1, 'bandpass', 900, 300, 0.8); },
    hurt: (t) => { tone('sawtooth', 230, 95, t, 0.26, 0.2, sfxG); noise(t, 0.1, 0.14, 'lowpass', 900, 300); },
    roll: (t) => noise(t, 0.22, 0.1, 'lowpass', 700, 240),
    coin: (t) => { tone('sine', 1318.5, 0, t, 0.07, 0.11, sfxG); tone('sine', 1760, 0, t + 0.06, 0.16, 0.11, sfxG).connect(wet); },
    heal: (t) => [523.3, 659.3, 784].forEach((f, i) => tone('sine', f, 0, t + i * 0.07, 0.2, 0.11, sfxG).connect(wet)),
    pearl: (t) => [987.8, 1318.5, 1568, 1975.5].forEach((f, i) => tone('sine', f, 0, t + i * 0.08, 0.5, 0.09, sfxG).connect(wet)),
    bell: (t) => bell(587.3, t, 0.22, 2.4),
    // (these three are played on Pulse's instruments when its engine is in: js/pulse.js. What follows is only what is heard without it)
    koto: (t) => [12, 13, 17, 19, 17].forEach((q, i) => pluck(hz(q + 12), t + i * 0.2, 0.13, 1.2, 2800)), don: (t, how = 1) => { tone('sine', 150, 62, t, 0.42, 0.5 * how, sfxG); noise(t, 0.06, 0.22 * how, 'lowpass', 900, 200, 0.8); }, ka: (t) => { noise(t, 0.03, 0.2, 'bandpass', 1900, 1300, 4); tone('triangle', 860, 620, t, 0.05, 0.1, sfxG, 0.002); },
    drums: (t) => { for (const [d, v] of [[0, 1], [0.42, 0.7], [1.05, 1]]) { tone('sine', 150, 62, t + d, 0.42, 0.45 * v, sfxG); noise(t + d, 0.06, 0.2 * v, 'lowpass', 900, 200, 0.8); } },
    chime: (t, k = 0) => { const f = hz(12 + SCALE_YO[k % 5] + (k >= 5 ? 12 : 0)) * 2; bell(f, t, 0.2, 1.5); tone('triangle', f, 0, t, 0.5, 0.08, sfxG); },
    wrong: (t) => { tone('square', 185, 170, t, 0.34, 0.11, sfxG); tone('square', 196, 180, t, 0.34, 0.11, sfxG); },
    light: (t) => { noise(t, 0.4, 0.2, 'bandpass', 300, 1800, 0.7); tone('sine', 110, 70, t, 0.25, 0.2, sfxG); },
    flare: (t) => { noise(t, 0.5, 0.22, 'bandpass', 400, 3200, 0.6); tone('triangle', 330, 660, t, 0.3, 0.1, sfxG).connect(wet); },
    shatter: (t) => { for (let i = 0; i < 9; i++) tone('sine', 1800 + Math.random() * 3600, 0, t + Math.random() * 0.25, 0.25, 0.06, sfxG).connect(wet); noise(t, 0.3, 0.25, 'highpass', 2400, 0); },
    burn: (t) => noise(t, 0.9, 0.2, 'bandpass', 1500, 300, 0.5),
    awake: (t) => { [0, 7, 12, 16, 19, 24].forEach((s, i) => bell(hz(s + 12), t + i * 0.16, 0.13, 2.6)); bell(146.83, t + 1.0, 0.3, 4.5); },
    // the wayfarer's own little phrase: up a fourth, back a third, up to the sixth, then a held bright chord
    item: (t) => { [[7, 0], [12, 0.13], [9, 0.26], [16, 0.39]].forEach(([s, d]) => tone('triangle', hz(s + 12), 0, t + d, 0.34, 0.16, sfxG).connect(wet)); [12, 16, 19, 21].forEach((s) => bell(hz(s + 12), t + 0.62, 0.09, 2.2)); },
    slam: (t) => { tone('sine', 78, 32, t, 0.6, 0.6, sfxG); noise(t, 0.35, 0.4, 'lowpass', 420, 90); },
    crack: (t) => { for (let i = 0; i < 4; i++) noise(t + i * 0.07 + Math.random() * 0.03, 0.05, 0.22, 'highpass', 2800, 0); },
    // (This is the great bell as it sounds until Pulse's engine has cast its own, a second or two after the game opens, or if that engine will not run: js/pulse.js.)
    // a great temple bell: a low hum an octave under, partials that are not quite in tune with each other, and the slow beating that gives it its life
    // (a tablet's speaker gives next to nothing under 200 Hz, where a great bell has its hum: so the partials above that are given their full share, the hum stays for whoever has headphones, and the music steps back)
    bonsho: (t, how = 1) => { if (how < 0.02) return; const f = 131; for (const [m, a, l] of [[0.5, 0.24, 11], [1, 0.40, 9], [1.183, 0.18, 6.5], [1.506, 0.28, 5.6], [2.0, 0.76, 6.4], [2.514, 0.52, 5.2], [3.01, 0.60, 4.8], [4.17, 0.44, 3.6], [5.43, 0.30, 2.4], [6.79, 0.16, 1.4], [8.21, 0.08, 0.8]]) for (const s of [-0.28, 0.28]) { const g = tone('sine', f * m + s * (m > 2 ? 1.8 : 1), 0, t, l, 0.21 * a * how, sfxG, 0.006); g.connect(wet); }
      noise(t, 0.09, 0.34 * how, 'bandpass', 900, 380, 0.8); noise(t, 0.10, 0.24 * how, 'lowpass', 420, 140); tone('sine', 210, 90, t, 0.16, 0.30 * how, sfxG); if (how > 0.6) duck(3.2); },
    toll: (t) => { bell(110, t, 0.5, 6.5); tone('sine', 55, 0, t, 2.5, 0.35, sfxG, 0.01); },
    dull: (t) => { tone('sine', 120, 60, t, 0.18, 0.2, sfxG); noise(t, 0.08, 0.1, 'lowpass', 400, 0); },
    fall: (t) => [392, 311.1, 233.1, 174.6].forEach((f, i) => tone('triangle', f, 0, t + i * 0.2, 0.5, 0.14, sfxG).connect(wet)),
    // near, it cracks and then rolls; far off there is only the roll, late and low
    thunder: (t, d = 0) => { const v = 1 / (1 + d * 0.035); if (d < 12) { noise(t, 0.12, 0.55, 'highpass', 1600, 0); noise(t + 0.03, 0.35, 0.5, 'bandpass', 1200, 200, 0.6); } for (let i = 0; i < 5; i++) noise(t + 0.06 + i * (0.22 + Math.random() * 0.25), 0.9 + Math.random() * 0.8, v * (0.55 - i * 0.08), 'lowpass', 260 - i * 25, 55, 0.7); tone('sine', 58, 30, t + 0.04, 1.6, 0.4 * v, sfxG, 0.03); },
    spark: (t) => { for (let i = 0; i < 7; i++) noise(t + i * 0.16 + Math.random() * 0.05, 0.03, 0.07 + i * 0.012, 'highpass', 5200, 0); },
    clop: (t, how = 0.5) => { for (const d of [0, 0.09]) { tone('triangle', 330 + Math.random() * 90, 150, t + d, 0.045, 0.05 + 0.09 * how, sfxG); noise(t + d, 0.05, 0.04 + 0.06 * how, 'lowpass', 1100, 320, 0.7); } },
    snort: (t) => { noise(t, 0.10, 0.10, 'bandpass', 520, 380, 1.4); noise(t + 0.13, 0.34, 0.15, 'bandpass', 700, 260, 1.1); },
    whistle2: (t) => { for (const k of [0, 0.34]) { tone('sine', 2300, 3300, t + k, 0.24, 0.10, sfxG, 0.03); tone('sine', 3300, 3150, t + k + 0.20, 0.16, 0.05, wet, 0.03); } },
    sail: (t) => { noise(t, 0.28, 0.24, 'lowpass', 1100, 380, 0.7, sfxG); noise(t + 0.05, 0.12, 0.10, 'bandpass', 1700, 900, 1.2, sfxG); }, wingbeat: (t) => { noise(t, 0.36, 0.30, 'lowpass', 520, 160, 0.6, sfxG); },
    whistle: (t) => { tone('sine', 1500, 2500, t, 0.30, 0.12, sfxG, 0.05); tone('sine', 2500, 1700, t + 0.32, 0.36, 0.12, sfxG, 0.03); },
    chop: (t, how = 1) => { const v = 0.20 + 0.05 * Math.min(4, how); noise(t, 0.05, v, 'bandpass', 900 + Math.random() * 200, 420, 0.9); tone('triangle', 210 + Math.random() * 30, 95, t, 0.10, v, sfxG); noise(t + 0.05, 0.16, 0.05, 'lowpass', 1200, 300, 0.6); },
    creak: (t) => { for (let i = 0; i < 9; i++) noise(t + i * (0.15 - i * 0.008), 0.09, 0.05 + i * 0.012, 'bandpass', 260 + i * 34 + Math.random() * 40, 190, 7); noise(t + 1.0, 0.9, 0.16, 'lowpass', 700, 1600, 0.4); },
    // the mountain: a slope cracking, and then all of it coming
    crackle: (t) => { for (let i = 0; i < 7; i++) noise(t + i * 0.05 * (1 + (i % 3)), 0.05, 0.22, 'highpass', 1400 + i * 260, 0); tone('sine', 90, 38, t, 0.6, 0.35, sfxG); },
    avalanche: (t, k = 5) => { const n = Math.min(12, 5 + k); for (let i = 0; i < n; i++) { const v = Math.sin((i + 0.5) / n * 3.1416); noise(t + 0.6 + i * 0.75, 1.5, 0.30 * v + 0.04, 'lowpass', 190 + 190 * v, 90); noise(t + 0.9 + i * 0.75, 0.9, 0.09 * v, 'bandpass', 900, 380, 0.7); } },
    // fighting: a blade going through, the gold and the red warnings, a balance giving way, and the finishing stroke
    cut: (t) => { noise(t, 0.09, 0.22, 'bandpass', 3200, 900, 2.2); tone('sine', 110, 55, t, 0.14, 0.3, sfxG); },
    glint: (t) => { tone('sine', 2637, 0, t, 0.09, 0.09, sfxG, 0.002); tone('sine', 3951, 0, t + 0.03, 0.12, 0.06, sfxG, 0.002); },
    warn: (t) => { tone('square', 196, 185, t, 0.11, 0.07, sfxG); tone('square', 147, 139, t + 0.09, 0.14, 0.07, sfxG); },
    break: (t) => { tone('sine', 120, 45, t, 0.34, 0.42, sfxG); noise(t, 0.12, 0.2, 'highpass', 2200, 0); bell(1046, t + 0.02, 0.08, 0.7); },
    finish: (t) => { noise(t, 0.2, 0.24, 'bandpass', 4200, 700, 2.4); tone('sine', 82, 34, t + 0.05, 0.7, 0.5, sfxG); noise(t + 0.05, 0.3, 0.2, 'lowpass', 500, 90); bell(523.3, t + 0.09, 0.1, 1.8); },
    charge: (t) => { tone('sine', 140, 420, t, 0.30, 0.10, sfxG, 0.12); noise(t, 0.28, 0.05, 'bandpass', 500, 2200, 1.2); },
    thump: (t) => { tone('sine', 120, 48, t, 0.13, 0.42, sfxG); noise(t, 0.05, 0.20, 'lowpass', 900, 260, 0.8); },
    bellish: (t) => bell(880, t, 0.12, 0.9),
    knock: (t, far = 0) => { const v = 0.09 * (1 - far) ** 1.5; noise(t, 0.05, v, 'lowpass', 620 + Math.random() * 160, 180, 0.8); tone('sine', 150 + Math.random() * 30, 95, t, 0.06, v * 0.7, sfxG); },
    door: (t) => { noise(t, 0.34, 0.10, 'bandpass', 420, 900, 2.2); noise(t + 0.32, 0.05, 0.16, 'lowpass', 300, 160, 1); },
    // the animals: a throat is a buzzing tone through a moving mouth
    moo: (t) => { for (const d of [0, 1.5]) { const g = tone('sawtooth', 118 + d, 92 + d, t, 1.15, 0.05, sfxG, 0.18); g.connect(wet); } tone('sine', 122, 88, t, 1.2, 0.13, sfxG, 0.2); },
    baa: (t) => { for (let i = 0; i < 9; i++) tone('sawtooth', 330 - i * 5, 300 - i * 5, t + i * 0.062, 0.055, 0.045 * (1 - i * 0.07), sfxG, 0.008); },
    bark: (t, loud) => { for (const k of loud ? [0, 0.17] : [0]) { tone('sawtooth', 420, 190, t + k, 0.11, 0.11, sfxG); noise(t + k, 0.08, 0.10, 'bandpass', 900, 500, 1.5); } },
    meow: (t) => { tone('triangle', 520, 780, t, 0.16, 0.07, sfxG, 0.04); tone('triangle', 780, 430, t + 0.15, 0.34, 0.07, sfxG, 0.02); },
    coo: (t) => { for (const [k, f] of [[0, 300], [0.22, 360], [0.55, 300]]) tone('sine', f, f * 0.86, t + k, 0.20, 0.09, sfxG, 0.05); },
    screech: (t) => { for (const k of [0, 0.32]) { tone('sawtooth', 2300, 1500, t + k, 0.42, 0.018, sfxG, 0.03); tone('sine', 2320, 1480, t + k, 0.42, 0.05, wet, 0.03); } },
    talk: (t) => tone('sine', 620 + Math.random() * 80, 0, t, 0.05, 0.05, sfxG),
    page: (t) => { noise(t, 0.22, 0.10, 'bandpass', 2600, 900, 0.8); noise(t + 0.16, 0.16, 0.07, 'bandpass', 1400, 2800, 0.9); },      // a sheet of paper, unfolded
    ui: (t) => tone('sine', 880, 0, t, 0.05, 0.06, sfxG),
    find: (t) => [[0, 0], [7, 0.13], [12, 0.26]].forEach(([s, d]) => bell(hz(s + 12), t + d, 0.13, 1.9)),
    bubble: (t) => { for (let i = 0; i < 3; i++) tone('sine', 300 + Math.random() * 260, 560 + Math.random() * 380, t + i * 0.07 + Math.random() * 0.03, 0.07, 0.05); },
    gasp: (t) => { noise(t, 0.32, 0.12, 'bandpass', 900, 2100, 1.2); },
    lap: (t) => { noise(t, 0.5, 0.05, 'bandpass', 700, 380, 0.7); },
    splash: (t) => { noise(t, 0.26, 0.2, 'bandpass', 1500, 500, 0.8); noise(t + 0.05, 0.3, 0.1, 'highpass', 3000, 0); },
    build: (t) => { tone('sine', 165, 100, t, 0.08, 0.12, sfxG); noise(t, 0.05, 0.12, 'lowpass', 900, 250, 0.8); },
  };
  // ---- the air: rain and wind, two voices that never stop and are only turned up and down (js/weather.js says how far). Nothing here sounds in fair weather
  let air = null; const airAt = {};
  function openAir() {
    const loop = (rate) => { const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 0.7); return s; }, gain = (v, to) => { const g = AC.createGain(); g.gain.value = v; g.connect(to); return g; }, filt = (type, f, q, to) => { const b = AC.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }, lfo = (f, depth, param) => { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); };
    const door = filt('lowpass', 16000, 0.3, out), rain = gain(0, door), wind = gain(0, door);
    loop(1.0).connect(filt('highpass', 700, 0.4, filt('lowpass', 3600, 0.3, gain(0.45, rain)))); loop(0.61).connect(filt('bandpass', 520, 0.5, gain(0.60, rain)));      // the hiss of it, and the drumming under the hiss
    { const f = filt('lowpass', 380, 0.7, wind), l = filt('bandpass', 620, 2.2, gain(0.20, wind)); loop(0.47).connect(f); loop(0.83).connect(l); lfo(0.13, 150, f.frequency); lfo(0.21, 170, l.frequency); }
    air = { door, rain, wind };
  }
  function airs(v) {
    if (!AC || !on || AC.state !== 'running') return; if (!air) { if (!(v.rain > 0.01 || v.wind > 0.12)) return; try { openAir(); } catch { return; } }
    const put = (k, param, to, slow = 0.6) => { if (Math.abs((airAt[k] ?? -9) - to) < Math.max(0.002, Math.abs(to) * 0.02)) return; airAt[k] = to; param.setTargetAtTime(to, AC.currentTime, slow); };
    put('door', air.door.frequency, v.indoors ? 620 : 16000, 0.15); put('rain', air.rain.gain, Math.pow(v.rain, 0.8) * (v.indoors ? 0.14 : 0.12)); put('wind', air.wind.gain, v.wind < 0.12 ? 0 : Math.min(1, v.wind) * 0.19);
  }
  function sfx(name, a) {
    if (!AC || !on || AC.state !== 'running') return;
    try { const b = bufs[name]; if (b) { const src = AC.createBufferSource(); src.buffer = b; src.connect(sfxG); src.start(); } else if (!(over[name] && over[name](AC.currentTime + 0.005, a))) SFX[name]?.(AC.currentTime + 0.005, a); } catch (e) { if (window.__sfxErr) window.__sfxErr.push(name + ': ' + e); }
  }
  // Another voice for a named sound (js/pulse.js gives the bell and the drums real instruments). It says true when it has played; false leaves the sound to what is written above.
  const over = {}, ticks = []; let duckT = 0, musAt = 0.5;
  function duck(secs) { if (!AC) return; duckT = Math.max(duckT, AC.currentTime + secs); level(0.12); }      // the music steps back for something that should be heard alone
  function level(slow = 0.5) { if (!AC || !musG) return; const want = 0.5 * (1 - Math.min(1, Z.hush || 0)) * (AC.currentTime < duckT ? 0.4 : 1); if (Math.abs(want - musAt) < 0.004) return; musAt = want; musG.gain.cancelScheduledValues(AC.currentTime); musG.gain.setTargetAtTime(want, AC.currentTime, slow); }

  // ---- music: a plucked melody (spring), a low string (summer), chimes (autumn), a held pad (winter)
  const ROOTS = [0, 0, 5, 0, 7, 5, 0, 0];                               // one root per bar, eight bars round
  function pluck(f, t, vol, len, bright) {
    const o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(), lp = AC.createBiquadFilter();
    o.type = 'triangle'; o2.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f * 1.003; lp.type = 'lowpass';
    lp.frequency.setValueAtTime(bright, t); lp.frequency.exponentialRampToValueAtTime(Math.max(200, f * 1.2), t + len * 0.7);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    const m2 = AC.createGain(); m2.gain.value = 0.25; o.connect(lp); o2.connect(m2); m2.connect(lp); lp.connect(g); g.connect(musG); g.connect(wet);
    o.start(t); o2.start(t); o.stop(t + len + 0.03); o2.stop(t + len + 0.03);
  }
  // a villager's song: sixteen steps of a five-note scale (js/ways.js), hummed by a flute with a string under it
  const FIVE = [0, 2, 5, 7, 9];
  const tune = (notes, step = 0.34) => { if (!AC || !on || !Array.isArray(notes)) return 0; const t0 = AC.currentTime + 0.08, f = (n) => 293.66 * 2 ** ((FIVE[n % 5] + 12 * Math.floor(n / 5)) / 12); for (let i = 0; i < notes.length; i++) { const n = notes[i]; if (n < 0) continue; let L = 1; while (notes[i + L] === -1) L++; const t = t0 + i * step, o = AC.createOscillator(), g = AC.createGain(), v = AC.createOscillator(), vg = AC.createGain(); o.type = 'sine'; o.frequency.value = f(n); v.frequency.value = 5; vg.gain.value = f(n) * 0.006; v.connect(vg); vg.connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.05); g.gain.setValueAtTime(0.11, t + L * step * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + L * step + 0.12); o.connect(g); g.connect(musG); g.connect(wet); o.start(t); v.start(t); o.stop(t + L * step + 0.2); v.stop(t + L * step + 0.2); if (i % 4 === 0) pluck(f(n) / 2, t, 0.10, 1.2, 1600); } return notes.length * step; };
  function schedule(t, s) {
    const b = Math.floor(s / 8) % 8, k = s % 8, scale = Z.mood ? SCALE_IN : SCALE_YO, root = ROOTS[b], L = Z.layers;
    if (k === 0 && b !== bar) {                                         // a new bar: keep the phrase, vary one or two notes
      bar = b;
      if (!motif.length || b === 0) motif = Array.from({ length: 8 }, (_, i) => (i === 0 || rnd() < 0.5) ? Math.floor(rnd() * 6) + 2 : -1);
      else for (let n = 0; n < 2; n++) { const i = Math.floor(rnd() * 8); motif[i] = rnd() < 0.7 ? Math.max(0, Math.min(9, (motif[i] < 0 ? 4 : motif[i]) + Math.round(rnd() * 4 - 2))) : -1; }
    }
    const deg = (d) => root + scale[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5);
    if (L >= 1 && motif[k] >= 0) pluck(hz(deg(motif[k]) + 12), t, 0.11, 1.1, 2600);
    if (L >= 2 && (k === 0 || k === 4 || (k === 6 && rnd() < 0.4))) pluck(hz(root + (k === 4 ? 7 : 0) - 12), t, 0.16, 1.6, 700);
    if (L >= 3 && (k === 2 || k === 7) && rnd() < 0.55) bell(hz(deg(Math.floor(rnd() * 5) + 5) + 24), t, 0.035, 1.8, musG);
    if (L >= 4 && k === 0 && b % 2 === 0) for (const s2 of [0, 7]) { const g = tone('sine', hz(root + s2), 0, t, 5.6, 0.045, musG, 1.4); g.connect(wet); }
    if (Z.mood && (k === 0 || k === 3 || k === 6 || (Z.mood > 1 && k === 5))) { tone('sine', 92, 46, t, 0.22, Z.mood > 1 ? 0.34 : 0.22, musG); noise(t, 0.05, 0.06, 'lowpass', 300, 0, 1, musG); }
  }
  // A tablet sometimes gives the sound back after a call or a spell in the background saying that it runs, while its clock stands still: then nothing is ever heard again. It is thrown away, and a new one is opened at the next tap
  let clockAt = -1, clockT = 0; function stalled() {
    const now = performance.now(); if (AC.currentTime !== clockAt || document.hidden) { clockAt = AC.currentTime; clockT = now; return false; } if (now - clockT < 2500) return false;
    const old = AC; AC = null; air = null; track = null; trackKey = ''; clockAt = -1; musAt = 0.5; duckT = 0; for (const k in airAt) delete airAt[k]; for (const k in kept) delete kept[k]; for (const k in bufs) delete bufs[k]; old.close().catch(() => {}); return true;
  }
  function tick() {
    if (!AC || !on || AC.state !== 'running') return; if (stalled()) return; level(AC.currentTime < duckT + 0.1 ? 1.4 : 0.5); for (const f of ticks) { try { f(); } catch { /* its own trouble */ } }
    if (nextT < AC.currentTime - 0.5) nextT = AC.currentTime + 0.05;    // the tab slept: do not replay the gap
    const rec = bank.music[Z.scene] ? Z.scene : ''; setTrack(rec);
    if (rec) { nextT = AC.currentTime + 0.05; return; }                 // a recording is playing: the synth voices rest
    const dur = 60 / (Z.mood > 1 ? 112 : Z.mood ? 100 : 84) / 2;
    while (nextT < AC.currentTime + 0.25) { try { if (Z.layers > 0 || Z.mood) schedule(nextT, step); } catch { /* skip a beat */ } step++; nextT += dur; }
  }
  // A phone lets sound start only from a finished tap, never from a finger going down, which is all the controls here listen for: so every tap that ends, anywhere, sees to it
  for (const k of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(k, () => { if (on && (!AC || AC.state !== 'running')) ensure(); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!AC) return; if (document.hidden) AC.suspend().catch(() => {}); else if (on) AC.resume().catch(() => {}); });
  return { ensure, sfx, tick, tune, air: airs, over: (name, f) => { over[name] = f; }, onTick: (f) => { ticks.push(f); }, duck, bus: () => (AC && on && AC.state === 'running' ? { AC, sfx: sfxG, mus: musG, out } : null), get state() { return !AC ? 'none' : AC.state; }, get playing() { return track && track.src ? track.key : ''; }, close() { closed = true; on = false; AC?.close().catch(() => {}); AC = null; }, set(k, v) { Z[k] = v; }, get on() { return on; }, mute(v) { on = !v; if (out) out.gain.value = on ? 0.9 : 0; if (on) ensure(); }, get ready() { return !!AC; } };
}
