// The music house, and music anywhere (docs/adr/0040).
// Old Neiro teaches four instruments: koto, shamisen, shakuhachi and drum. A piece is learned in three ways: listening to him play
// it, following it a note at a time with the piece waiting for you, and performing it in time, which he marks plum, bamboo or
// pine. An instrument you own can be played anywhere, and people listen.
//   the sound    is Pulse Studio's instrument engine (js/pulse.js), a note at a time, on the mixer's own clock
//   the pieces   are js/songs.js
//   his ear      is a small network (ruv-FANN, js/minds.js) that learns from every note you play where you come in early, late or
//                not at all, and so can say which bar of a piece will trouble you before you have tried it
//   what a made-up phrase resembles is found by likeness of its shape among the phrases of the pieces (RuVector, js/brain.js)
import { INSTR, ORDER, SONGS, byId, read, words } from './songs.js';
import { createPulse } from './pulse.js';
import { fetchAgain } from './again.js';
import { LAND } from './geo.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (a) => a[(Math.random() * a.length) | 0], esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const GRADES = [['', '', 'Not yet'], ['\u6885', 'Plum', 'It can be heard that you know it.'], ['\u7af9', 'Bamboo', 'Played, and nearly all of it in its place.'], ['\u677e', 'Pine', 'Played as it is meant to be.']];      // the old three ranks: plum, bamboo, pine
const WIN = [0.075, 0.15, 0.24], WORTH = [1, 0.7, 0.4], WORD = ['Fine', 'Good', 'Near'], AHEAD = 4.5;      // how close a note must be struck (seconds), what each is worth, and how many beats of the piece are in sight
const FONT = '"Kawabe Serif", "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif', INK = '#1c2230', PAPER = '#f5e5c5', GOLD = '#b58a3c', HUE = { koto: '#a6321b', shamisen: '#2b3f6b', shakuhachi: '#4f6b34', taiko: '#1c2230' };
export const NEIRO = { id: 'k-music', name: 'Old Neiro', what: 'who keeps the music house and teaches koto, shamisen, shakuhachi and drum: past eighty, small and upright, a white topknot, eyes mostly shut, hears everything; dry, patient, exact, never unkind',
  first: ['Shoes there. Ears here. I am Neiro; I have taught four instruments to nine hundred people, and patience to none of them.', 'The first lesson on each costs nothing. After that it costs you a habit.'],
  again: ['You came back. Most do not, after the first week of sore thumbs.', 'Sit. Whatever you practised wrong, we will find it.', 'I heard you on the road before you reached the door. You walk in four.', 'Madam Shion learned her first song on that koto. She still owes me for a string.'],
  shut: 'The shutters are closed, and behind them somebody very old is playing something very slow.' };
const IN_N = 11;

export function createMusic(Q) {
  const { X, H, U, sound } = Q, { S, toast, minds, brain } = X, $ = (s) => document.querySelector(s), P = createPulse(sound, fetchAgain);
  const M = { pulse: P, isOpen: false, at: 'out', inst: 'koto', best: {}, paid: {}, plays: 0, heard: 0, own: {}, log: [], tips: { day: -1, n: 0 }, beat: true, slow: false, lag: 0, echo: {}, alone: false, met: 0, last: null, guess: null, spoke: '' };
  const READ = Object.fromEntries(SONGS.map(s => { const r = read(s), bs = 60 / s.bpm; for (const n of r.notes) { n.s = n.t * bs; n.L = n.len * bs; } return [s.id, r]; }));      // every piece, read once: each note with its moment (s) and its length (L) in seconds at the piece's own pace
  let G = null, raf = 0, manual = null, lay = null, cv = null, cx = null, flashes = [], word = null, wordT = 0, freeRec = [], freeT0 = 0, downs = new Map(), ready = false;
  P.load().then(ok => { ready = ok; if (ok) setTimeout(() => P.pcm('bell', 36), 300); });      // the great bell is cast while the valley is still loading

  // ---------------------------------------------------------------- what is owned, known and allowed
  const day = () => S.day | 0, inHouse = () => Q.room?.b?.kind === 'music', has = (inst) => Q.pack.count(INSTR[inst].item) > 0, grade = (id) => (M.best[id] ? M.best[id][0] : 0);
  const open = (s) => !s.needs || grade(s.needs) > 0, paidFor = (s) => !s.fee || !!M.paid[s.id], songsOf = (inst) => SONGS.filter(s => s.inst === inst);
  const mine = (inst) => (M.own[inst] ? { id: 'own-' + inst, inst, title: 'Your own tune', by: 'You', bpm: 60, fee: 0, about: 'What you made up, as you played it.', own: true } : null);
  const readOf = (s) => (s.own ? ownRead(s.inst) : READ[s.id]);
  function ownRead(inst) { const o = M.own[inst], notes = o.map(([lane, t, L]) => ({ t, s: t, lane, len: L, L, vel: 0.8, bar: Math.floor(t / 4) })), secs = notes.length ? notes[notes.length - 1].s + notes[notes.length - 1].L : 0; return { notes, beats: secs, bars: Math.ceil(secs / 4) || 1, secs, bad: [] }; }

  // ---------------------------------------------------------------- his ear: one small network
  let net = null, booted = false, saved = null; const buf = [], ROWS = 24, xb = new Float64Array(ROWS * IN_N), yb = new Float64Array(ROWS * 2);
  function wake() { if (booted || !minds || !minds.ready || !minds.make) return; booted = true; net = minds.make('music-ear', [IN_N, 12, 2], ['Tanh', 'Sigmoid'], ROWS, 0.03, saved && saved.ear); }
  // a note as the network is told it: which string, how far the hand has come and which way, how long since the last note, on the beat or between, how fast the piece goes, how long it is held, and on what
  function feat(song, R, i, rate) {
    const I = INSTR[song.inst], n = R.notes[i], p = R.notes[i - 1], f = new Float64Array(IN_N), leap = p ? n.lane - p.lane : 0, gap = p ? (n.s - p.s) / rate : 1.5;
    f[0] = n.lane / Math.max(1, I.notes.length - 1); f[1] = leap / 6; f[2] = Math.abs(leap) / 6; f[3] = Math.min(1.5, gap) / 1.5; f[4] = n.t % 1 ? 1 : 0; f[5] = clamp((song.bpm * rate - 60) / 60, -0.5, 1.5); f[6] = I.hold ? Math.min(4, n.len) / 4 : 0; f[7 + Math.max(0, ORDER.indexOf(song.inst))] = 1; return f;
  }
  function learn() {
    wake(); if (!net || buf.length < 12) return; const t0 = performance.now(), hard = buf.filter(s => s.y[1] > 0.5 || Math.abs(s.y[0] - 0.5) > 0.15), easy = buf.filter(s => !(s.y[1] > 0.5 || Math.abs(s.y[0] - 0.5) > 0.15));
    // (as many notes that went wrong as went right in every lesson, or it would learn only that most notes are fine)
    for (let it = 0; it < 60; it++) { yb.fill(0); for (let r = 0; r < ROWS; r++) { const s = pick(hard.length && easy.length ? (r % 2 ? hard : easy) : buf); xb.set(s.x, r * IN_N); yb[r * 2] = s.y[0]; yb[r * 2 + 1] = s.y[1]; } net.train(xb, yb, ROWS); } net.seen = buf.length; net.refresh(); M.learnMs = performance.now() - t0;
  }
  // where in this piece he expects you to stumble: { bar (from 1), why } or null while he has heard too little
  M.expect = (song, rate = 1) => {
    wake(); const R = readOf(song); if (!net || buf.length < 40 || !R.notes.length) return null; const bars = new Array(R.bars).fill(0), cnt = new Array(R.bars).fill(0), worst = new Array(R.bars).fill(null);
    R.notes.forEach((n, i) => { const f = feat(song, R, i, rate), o = net.run(f), w = o[1] + Math.abs(o[0] - 0.5) * 2; bars[n.bar] += w; cnt[n.bar]++; if (!worst[n.bar] || w > worst[n.bar].w) worst[n.bar] = { w, f, o: [o[0], o[1]] }; });
    let b = 0; for (let i = 1; i < bars.length; i++) if (cnt[i] && bars[i] / cnt[i] > bars[b] / Math.max(1, cnt[b])) b = i; const q = worst[b]; if (!q || bars[b] / cnt[b] < 0.22) return null;
    const why = q.f[2] >= 0.5 ? 'the wide leap' : q.f[3] < 0.3 ? 'the quick notes' : q.f[6] > 0.6 ? 'the long note' : q.f[4] ? 'the notes between the beats' : q.o[0] < 0.42 ? 'coming in early' : q.o[0] > 0.58 ? 'coming in late' : 'the turn of it';
    return { bar: b + 1, why, miss: q.o[1], lean: (q.o[0] - 0.5) * 0.4 };
  };

  // ---------------------------------------------------------------- what a made-up phrase is most like
  let index = null;
  function indexed() { if (index || !brain || !brain.notes) return index; index = brain.notes(); for (const s of SONGS) { if (INSTR[s.inst].drum) continue; const L = READ[s.id].notes.map(n => n.lane); for (let i = 0; i + 6 <= L.length; i += 3) index.add(s.inst + ':' + s.id, words(L.slice(i, i + 6)), 0); } return index; }
  M.like = (inst, lanes) => {
    const ix = indexed(); if (!ix || lanes.length < 5 || INSTR[inst].drum) return null; const votes = {}; let n = 0;
    for (let i = Math.max(0, lanes.length - 14); i + 6 <= lanes.length; i++) { for (const e of ix.near(words(lanes.slice(i, i + 6)), 2, q => q.who.startsWith(inst + ':'))) { const id = e.who.split(':')[1]; votes[id] = (votes[id] || 0) + 1 / (0.2 + e.d); n++; } }
    const top = Object.entries(votes).sort((a, b) => b[1] - a[1])[0]; return top && n ? { id: top[0], title: byId[top[0]].title, sure: top[1] / Object.values(votes).reduce((a, b) => a + b, 0), engine: ix.last?.engine || '', ms: ix.last?.ms || 0 } : null;
  };

  // ---------------------------------------------------------------- the page: instruments, pieces, the old man's word
  const el = (tag, at = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(at)) { if (k === 'on') e.addEventListener('click', v); else if (k === 'text') e.textContent = v; else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); } e.append(...kids.filter(Boolean)); return e; };
  const icon = (n) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', 'i'); u.setAttribute('href', '#i-' + n); s.append(u); return s; };
  const allowed = () => ORDER.filter(i => M.at === 'house' || has(i)), taught = () => M.at === 'house' && !M.alone, his = (t) => (taught() ? `Old Neiro: \u201c${t}\u201d` : t);      // (is the old man here to say it?)
  const earshot = () => { if (M.at === 'house') return (Q.room?.guests || []).filter(g => g.act === 'sit' || g.act === 'stand').length; if (Q.room) return (Q.room.guests || []).length; return S.villagers.filter(v => !Q.street.indoors?.(v) && Math.hypot((v.x ?? 1e9) - H.x, (v.z ?? 1e9) - H.z) < 20).length; };
  function say() {                                                         // one line above the pieces: his, in the house; the road's, outside it
    const I = INSTR[M.inst], L = songsOf(M.inst), next = L.find(s => open(s) && grade(s.id) < 3) || L[L.length - 1]; let t;
    if (M.at !== 'house') { const n = earshot(); t = n ? `${n} ${n === 1 ? 'person is' : 'people are'} within earshot.` : 'Nobody is near enough to hear. Play for yourself.'; }
    else if (M.alone) t = 'The old man is not in. The instruments are, and they do not mind.';
    else { const e = next && M.expect(next, M.slow ? 0.75 : 1); t = M.spoke || (e ? `In \u201c${next.title}\u201d I expect bar ${e.bar} to trouble you: ${e.why}.` : !M.plays ? `${I.what}` : pick(['Whichever you choose: slowly first. Slow is the only fast there is.', 'Listen to it once before you touch anything.', 'The piece is patient. Be like the piece.'])); }
    if (!sound.on) t = 'Sound is turned off in the menu: the strings can be seen, but not heard.';
    M.said = t; return t;
  }
  function list() {
    const body = $('#mu-songs'), tabs = $('#mu-tabs'), foot = $('#mu-foot'), I = INSTR[M.inst], can = allowed(); tabs.replaceChildren(); body.replaceChildren(); foot.replaceChildren();
    $('#mu-t').textContent = M.at === 'house' ? 'Music house' : I.name; $('#mu-jp').textContent = M.at === 'house' ? '\u97f3\u5c4b' : I.jp; $('#mu-seal').textContent = I.seal;
    for (const id of ORDER) tabs.append(el('button', { role: 'tab', type: 'button', 'data-inst': id, 'aria-selected': String(id === M.inst), disabled: can.includes(id) ? false : '', on: () => { sound.sfx('ui'); M.inst = id; M.spoke = ''; list(); tryNote(id); } }, icon(INSTR[id].icon), INSTR[id].name));
    $('#mu-say').textContent = his(say());
    for (const s of [...songsOf(M.inst), mine(M.inst)].filter(Boolean)) {
      const g = s.own ? 0 : grade(s.id), ok = s.own || open(s), paid = s.own || paidFor(s), row = el('div', { class: 'mu-song' + (ok ? '' : ' shut'), 'data-song': s.id }), head = el('div', { class: 'mu-h' }, el('b', { text: s.title }), el('small', { text: s.by === 'Traditional' ? 'Traditional' : s.by === 'You' ? 'Yours' : 'By ' + s.by }));
      if (g) head.append(el('i', { class: 'seal jp', lang: 'ja', title: GRADES[g][1], 'aria-label': GRADES[g][1], text: GRADES[g][0] }));
      row.append(head, el('span', { text: !ok ? `First earn a plum on \u201c${byId[s.needs].title}\u201d.` : s.about }));
      const acts = el('div', { class: 'row' });
      if (ok && !paid) acts.append(el('button', { class: 'btn pri', type: 'button', 'data-mu': 'pay', text: taught() ? `Take the lesson \u00b7 ${Q.path.pay(s.fee)} mon` : M.alone ? 'Taught when Old Neiro is in' : 'Taught at the music house', disabled: taught() && H.mon >= Q.path.pay(s.fee) ? false : '', on: () => pay(s) }));
      else if (ok) acts.append(el('button', { class: 'btn', type: 'button', 'data-mu': 'listen', text: 'Listen', on: () => start(s, 'listen') }), el('button', { class: 'btn', type: 'button', 'data-mu': 'follow', text: 'Learn', on: () => start(s, 'follow') }), el('button', { class: 'btn pri', type: 'button', 'data-mu': 'perform', text: 'Perform', on: () => start(s, 'perform') }));
      if (acts.children.length) row.append(acts); body.append(row);
    }
    foot.append(el('button', { class: 'btn', type: 'button', 'data-mu': 'free', text: 'Play freely', on: () => start(null, 'free') }));
    if (taught()) foot.append(el('button', { class: 'btn', type: 'button', 'data-mu': 'echo', text: M.echo[M.inst] ? `Echo him \u00b7 best ${M.echo[M.inst]}` : 'Echo him', on: () => start(null, 'echo') }));
    if (taught()) { const c = Q.path.pay(I.price); foot.append(has(M.inst) ? el('em', { text: `The ${I.name.toLowerCase()} in your pack is yours to play anywhere.` }) : el('button', { class: 'btn', type: 'button', 'data-mu': 'buy', text: `Buy ${M.inst === 'taiko' ? 'a drum' : 'a ' + I.name.toLowerCase()} \u00b7 ${c} mon`, disabled: H.mon >= c ? false : '', on: () => buy(M.inst) })); }
    for (const b of [$('#mu-beat'), $('#mu-slow')]) b.setAttribute('aria-pressed', String(b.id === 'mu-beat' ? M.beat : M.slow)); lagText();
  }
  const LAGS = [0, 0.1, 0.2], lagText = () => { const b = $('#mu-lag'); b.textContent = M.lag ? `Wireless sound: ${M.lag} s late` : 'Sound: no delay'; b.setAttribute('aria-pressed', String(!!M.lag)); P.lag = M.lag; };
  const tryNote = (inst) => { const I = INSTR[inst]; P.warm(inst, I.notes).then(() => { if (M.isOpen && M.inst === inst && !G) P.play(inst, I.notes[Math.min(I.notes.length - 1, 2)], { vel: 0.6 }); }); };
  function pay(s) { const c = Q.path.pay(s.fee); if (H.mon < c) return; H.mon -= c; M.paid[s.id] = 1; sound.sfx('coin'); M.spoke = `\u201c${s.title}\u201d. Good. Listen to it once, then follow me.`; X.persist(); list(); }
  function buy(inst) { const I = INSTR[inst], c = Q.path.pay(I.price); if (H.mon < c || has(inst)) return; if (!Q.pack.add(I.item, 1, true)) return; H.mon -= c; sound.sfx('coin'); M.spoke = `It is yours now. Play it where people can hear; that is what it is for.`; note(`bought ${inst === 'taiko' ? 'a drum' : 'a ' + I.name.toLowerCase()}`); Q.path.gain(8); X.persist(); list(); }
  const note = (text) => { M.log.push([day(), String(text).slice(0, 90)]); if (M.log.length > 14) M.log.shift(); };

  // ---------------------------------------------------------------- opening and closing
  // o: { inst }. In the music house every instrument is to hand; anywhere else, the ones in your pack
  M.open = (o = {}) => {
    if (M.isOpen) return true; M.at = inHouse() ? 'house' : 'out'; const can = allowed();
    if (!can.length) { toast('You have no instrument. Old Neiro, at the music house, sells them.'); return false; }
    if (M.at !== 'house' && (H.st !== 'free' || Q.horse?.riding || Q.air?.aloft || Q.E.some(e => !e.dead && !e.duel && Math.hypot(e.x - H.x, e.z - H.z) < 14))) { toast('Not now.'); return false; }
    M.inst = can.includes(o.inst) ? o.inst : can.includes(M.inst) ? M.inst : can[0]; M.isOpen = true; M.spoke = ''; M.alone = M.at === 'house' && !Q.trade.open('music'); if (taught() && !M.met) { M.met = 1; M.spoke = NEIRO.first[1]; }
    U.music(true); sound.ensure(); sound.set('hush', 1); P.band(''); amb = ''; view('list'); list(); P.warm(M.inst, INSTR[M.inst].notes); return true;
  };
  M.close = () => { if (!M.isOpen) return; stop(); M.isOpen = false; U.music(false); sound.set('hush', 0); P.hush(); X.persist(); };
  const view = (v) => { $('#mu-list').hidden = v !== 'list'; $('#mu-stage').hidden = v !== 'stage'; $('#otoya').classList.toggle('playing', v === 'stage'); if (v === 'list') $('#otoya').scrollTop = 0; };

  // ---------------------------------------------------------------- a piece under way
  const now = () => (manual != null ? manual : P.now() ?? performance.now() / 1000);
  function start(song, mode) {
    stop(); const inst = song ? song.inst : M.inst, I = INSTR[inst], R = song ? readOf(song) : { notes: [], secs: 0, bars: 0 }, rate = M.slow && mode !== 'free' ? 0.75 : 1, bs = song ? 60 / song.bpm : 1;
    for (const n of R.notes) { n.done = 0; n.j = -1; n.dt = 0; n.sch = 0; n.by = -1; n.rel = -1; n.shown = 0; }
    const loose = mode === 'follow' || mode === 'free' || mode === 'echo';      // (nothing is counted in: the piece goes at the hand's pace)
    G = { song, mode, inst, I, R, rate, bs, T: loose ? 0 : -4 * bs, last: now(), sum: 0, hits: [0, 0, 0], miss: 0, wrong: 0, streak: 0, top: 0, tick: -4, i0: 0, over: false, n: R.notes.length, lateK: loose ? 0 : 1, lit: -1 };
    if (mode === 'echo') Object.assign(G, { seq: [I.drum ? 0 : 1 + ((Math.random() * (I.notes.length - 2)) | 0)], ai: 0, ci: 0, phase: 'call', callT: 0.8, lives: 3, best: 0 });
    freeRec = []; freeT0 = 0; flashes = []; word = null; downs.clear(); view('stage'); pads(); $('#mu-end').hidden = true; $('#mu-name').textContent = song ? song.title : mode === 'echo' ? 'Echo' : 'Playing freely'; info();
    $('#mu-ctl').querySelector('[data-mu=keep]').hidden = mode !== 'free'; $('#mu-ctl').querySelector('[data-mu=hear]').hidden = mode !== 'free'; $('#mu-ctl').querySelector('[data-mu=again]').hidden = mode === 'free';
    P.warm(inst, I.notes); if (!loose) P.warm('taiko', [38, 40, 42]); layout(); if (!raf && manual == null) raf = requestAnimationFrame(frame); draw();
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; for (const h of downs.values()) h.h?.off(P.now() ?? 0); downs.clear(); G = null; }
  const info = () => { if (!G) return; if (G.mode === 'echo') { $('#mu-info').textContent = `${G.seq.length} ${G.seq.length === 1 ? 'note' : 'notes'}: ${G.phase === 'call' ? 'listen' : 'your turn'} \u00b7 ${G.lives} ${G.lives === 1 ? 'slip' : 'slips'} left`; return; } const m = { listen: 'Listening', follow: 'Learning: it waits for you', perform: 'Performing', free: 'As you please' }[G.mode]; $('#mu-info').textContent = G.mode === 'perform' ? `${m}${G.rate < 1 ? ', slowly' : ''} \u00b7 ${G.streak > 2 ? G.streak + ' in a row' : Math.round(100 * G.sum / Math.max(1, G.n)) + '%'}` : G.mode === 'follow' ? `${m}${G.wrong ? ` \u00b7 ${G.wrong} astray` : ''}` : m + (G.rate < 1 ? ', slowly' : ''); };

  // the row of things to touch: strings, places on the neck, holes, or the middle and the rim
  function pads() {
    const box = $('#mu-pads'), I = G.I; box.replaceChildren(); box.dataset.inst = G.inst; box.style.setProperty('--hue', HUE[G.inst]);
    [...I.pads].forEach((c, i) => { const lane = (I.lanes || I.pads).indexOf(c), b = el('button', { class: 'mu-pad' + (I.drum ? (c === 'D' ? ' don' : ' ka') : ''), type: 'button', 'data-pad': i, 'aria-label': I.drum ? I.say[c] : `${I.padName} ${c}` }, el('b', { text: I.drum ? I.say[c] : c }), el('kbd', { text: I.keys[i].toUpperCase() })); b.dataset.lane = lane; box.append(b); });
  }
  const padLane = (pad) => { const I = G.I; return (I.lanes || I.pads).indexOf(I.pads[pad]); };
  function layout() {
    cv = $('#mu-lanes'); if (!cv || !G) return; const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); if (r.width < 4) { lay = null; return; }
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); cx = cv.getContext('2d'); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const P0 = [...$('#mu-pads').children].map(b => { const q = b.getBoundingClientRect(); return [q.left - r.left + q.width / 2, q.width]; }), nl = (G.I.lanes || G.I.pads).length, lanes = [];
    for (let l = 0; l < nl; l++) { const mineP = P0.filter((p, i) => padLane(i) === l), together = G.I.drum && l === 0; lanes.push(together ? [[(mineP[0][0] + mineP[mineP.length - 1][0]) / 2, mineP[0][1] * 1.5]] : mineP); }
    lay = { w: r.width, h: r.height, line: r.height - 26, lanes, px: (r.height - 26) / clamp((r.height - 26) / 64, 2.2, AHEAD) };      // (on a low screen fewer beats are in sight, so that two notes to a beat never lie on top of each other)
  }
  addEventListener('resize', () => { if (M.isOpen && G) { layout(); draw(); } });

  // ---- time: the piece moves with the mixer's clock, so that what is seen, what is heard and what is judged are the same moment
  function advance() {
    if (!G || G.over) return; const t = now(); let d = t - G.last; G.last = t; if (!(d > 0) || d > 0.5) d = 0;      // (a gap is a pause: the sound was taken away for a moment, or the page was hidden)
    const { R, rate, mode } = G; if (mode === 'free') { G.T += d; return; }
    if (mode === 'echo') {                                                 // he plays a few notes; then it is the pupil's turn. The first four phrases are shown on the strings as well; after that only where they begin
      G.T += d; if (G.phase !== 'call') return; while (G.ci < G.seq.length && G.T >= G.callT + G.ci * 0.58) { const l = G.seq[G.ci++]; P.play(G.inst, G.I.notes[l], { vel: 0.8, dur: G.I.hold ? 0.5 : undefined }); flash(l, 0); glow(G.seq.length <= 4 || G.ci === 1 ? l : -1); }
      if (G.ci >= G.seq.length && G.T >= G.callT + (G.seq.length - 1) * 0.58 + 0.5) { G.phase = 'answer'; G.ai = 0; glow(-1); info(); } return;
    }
    if (mode === 'follow') { const pend = R.notes.find(n => !n.done); G.T = pend ? Math.min(G.T + d * rate, pend.s) : G.T + d * rate; glow(pend && pend.s - G.T < 0.02 ? pend.lane : -1); }      // (waiting: the one to touch is lit)
    else G.T += d * rate;
    const ac = P.now(), at = (s) => ac + Math.max(0, (s - G.T) / rate);      // when on the mixer's clock a moment of the piece falls
    if (mode !== 'follow' && ac != null) {
      // the beat, kept softly: a tap of the rim, and a gong for the first of each bar where the drum itself is the lesson
      while (M.beat && G.tick * G.bs < G.T + 0.2 * rate && G.tick * G.bs < R.secs + 0.01) { const b = G.tick, first = ((b % 4) + 4) % 4 === 0; P.play('taiko', G.I.drum ? (first ? 42 : 40) : 38, { when: at(b * G.bs), vel: b < 0 ? 0.5 : first ? 0.36 : 0.2, gain: G.I.drum ? 0.5 : 0.6 }); G.tick++; }
      if (mode === 'listen') for (let i = G.i0; i < R.notes.length; i++) { const n = R.notes[i]; if (n.s > G.T + 0.2 * rate) break; if (!n.sch) { n.sch = 1; P.play(G.inst, G.I.notes[n.lane], { when: at(n.s), vel: n.vel, dur: G.I.hold ? n.L / rate * 0.94 : undefined }); } }
    }
    const dT = G.T - P.late() * rate * G.lateK;
    for (let i = G.i0; i < R.notes.length; i++) {
      const n = R.notes[i]; if (n.s > dT + 0.01 && mode === 'listen') break;
      if (mode === 'listen') { if (!n.done) { n.done = 1; n.j = 0; flash(n.lane, 0); } }
      else if (mode === 'perform') { if (!n.done && dT > n.s + WIN[2]) { n.done = 1; n.j = 3; G.miss++; G.streak = 0; say1('Missed', n.lane); sample(i, 0, 1); info(); } else if (n.done && n.by >= 0 && n.rel < 0 && dT >= n.s + n.L) held(n, dT); if (n.s > dT + WIN[2]) break; }
      else if (n.done && n.by >= 0 && n.rel < 0 && G.T >= n.s + n.L) held(n, G.T);
      if (i === G.i0 && n.done && (n.by < 0 || n.rel >= 0) && n.s + n.L < dT - 1.5) G.i0++;
    }
    const end = R.notes[R.notes.length - 1]; if (end && R.notes.every(n => n.done) && (mode === 'follow' ? G.T > end.s + Math.min(end.L, 1.0) : G.T > R.secs + 1.1)) finish();      // (learning, nobody is kept waiting for the last note to die away)
  }
  const say1 = (w, lane) => { word = [w, lane]; wordT = performance.now(); }, glow = (lane) => { if (!G || lane === G.lit) return; G.lit = lane; for (const b of $('#mu-pads').children) b.classList.toggle('next', +b.dataset.lane === lane); };
  const flash = (lane, j) => { flashes.push({ lane, j, t: performance.now() }); if (flashes.length > 24) flashes.shift(); };
  // what the network is given to learn from: this note, and how it went
  function sample(i, dt, miss) { if (!G.song || G.song.own) return; buf.push({ x: feat(G.song, G.R, i, G.rate), y: [clamp(dt / 0.2, -1, 1) * 0.5 + 0.5, miss] }); if (buf.length > 360) buf.shift(); }
  // a held note let go (or come to its end): was it held long enough?
  function held(n, t) { n.rel = t; const need = n.L * 0.8, got = clamp((t - n.s) / Math.max(0.05, need), 0, 1); if (G.mode === 'perform' && got < 1) { const lost = WORTH[n.j] * 0.5 * (1 - got); G.sum -= lost; say1('Hold it', n.lane); info(); } }

  // ---- hands
  function press(pad, from) {
    if (!G || G.over || pad < 0 || pad >= G.I.pads.length || downs.has(pad)) return; const lane = padLane(pad), I = G.I, midi = I.notes[lane], b = $('#mu-pads').children[pad]; b?.classList.add('on');
    const h = P.play(G.inst, midi, { vel: 0.85 }); downs.set(pad, { h, lane, from }); try { navigator.vibrate?.(6); } catch { /* no haptics */ }
    advance(); const { R, mode, rate } = G, dT = G.T - P.late() * rate * G.lateK;
    if (mode === 'free') { if (!freeRec.length) freeT0 = G.T; if (freeRec.length < 64) freeRec.push([lane, +(G.T - freeT0).toFixed(2), 0.5]); flash(lane, 1); if (freeRec.length >= 6 && freeRec.length % 3 === 0) { const g = M.like(G.inst, freeRec.map(q => q[0])); if (g && g.sure > 0.45) { M.guess = g; $('#mu-info').textContent = `It leans toward \u201c${g.title}\u201d.`; } } return; }
    if (mode === 'listen') { flash(lane, 1); return; }
    if (mode === 'echo') {
      if (G.phase !== 'answer') return; if (lane !== G.seq[G.ai]) { G.lives--; flash(lane, 2); say1('Not that one', lane); if (G.lives <= 0) return finish(); G.phase = 'call'; G.ci = 0; G.callT = G.T + 1.1; info(); return; }
      flash(lane, 0); if (++G.ai < G.seq.length) return; G.best = G.seq.length; if (G.best >= 12) return finish(); const p = G.seq[G.seq.length - 1], L = (I.lanes || I.pads).length;
      G.seq.push(I.drum ? (Math.random() < 0.5 ? 0 : 1) : clamp(p + pick([-2, -1, -1, 1, 1, 2]), 0, L - 1)); G.phase = 'call'; G.ci = 0; G.callT = G.T + 1.0; say1('Yes', lane); info(); return;
    }
    if (mode === 'follow') {
      const pend = R.notes.find(n => !n.done), group = pend ? R.notes.filter(n => !n.done && n.s === pend.s) : [], n = group.find(q => q.lane === lane);
      if (n) { n.done = 1; n.j = 0; n.by = I.hold ? pad : -1; flash(lane, 0); G.hits[0]++; if (group.every(q => q.done)) G.T = Math.max(G.T, pend.s); }      // (the right note, however soon: the piece comes to the hand, not the hand to the piece)
      else { G.wrong++; b?.classList.add('no'); setTimeout(() => b?.classList.remove('no'), 220); say1('Another one', lane); }
      info(); return;
    }
    let best = -1, bd = 9; for (let i = G.i0; i < R.notes.length; i++) { const n = R.notes[i]; if (n.s > dT + WIN[2]) break; if (n.done || n.lane !== lane) continue; const d = Math.abs(dT - n.s); if (d < bd) { bd = d; best = i; } }
    if (best < 0 || bd > WIN[2]) { const near = R.notes.some(n => !n.done && Math.abs(n.s - dT) < 0.3); if (near) { G.streak = 0; G.wrong++; say1('Another one', lane); info(); } return; }
    const n = R.notes[best], dt = dT - n.s, j = bd <= WIN[0] ? 0 : bd <= WIN[1] ? 1 : 2; n.done = 1; n.j = j; n.dt = dt; n.by = I.hold && n.len >= 1 ? pad : -1; G.sum += WORTH[j]; G.hits[j]++; G.streak++; G.top = Math.max(G.top, G.streak); flash(lane, j); say1(j ? (dt < 0 ? 'Early' : 'Late') : WORD[0], lane); sample(best, dt, 0); info();
  }
  function release(pad) {
    const d = downs.get(pad); if (!d) return; downs.delete(pad); $('#mu-pads').children[pad]?.classList.remove('on'); if (!G) return; if (G.I.hold) d.h?.off(P.now() ?? 0);
    advance(); const n = G.R.notes.find(q => q.by === pad && q.rel < 0 && q.done); if (n) held(n, G.mode === 'follow' ? G.T : G.T - P.late() * G.rate * G.lateK);
    if (G.mode === 'free' && freeRec.length) { const r = freeRec[freeRec.length - 1]; if (r[0] === d.lane) r[2] = +clamp(G.T - freeT0 - r[1], 0.2, 4).toFixed(2); }
  }
  const padAt = (e) => { const b = e.target.closest?.('.mu-pad'); return b ? +b.dataset.pad : -1; };
  { const box = $('#mu-pads');
    box.addEventListener('pointerdown', (e) => { const p = padAt(e); if (p < 0) return; e.preventDefault(); sound.ensure(); try { e.target.closest('.mu-pad').setPointerCapture(e.pointerId); } catch { /* cannot be held */ } press(p, e.pointerId); });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(k, (e) => { for (const [p, d] of downs) if (d.from === e.pointerId) release(p); });
    box.addEventListener('contextmenu', (e) => e.preventDefault()); }
  // keys, for whoever has them: the home row. Escape goes back
  U.musicKey = (e, down) => {
    const k = e.key.toLowerCase(); if (k === 'escape') { if (down) { if (G) back(); else M.close(); } return true; } if (!G) return false; const p = G.I.keys.indexOf(k); if (p < 0 || e.repeat) return p >= 0;
    if (down) press(p, 'k' + k); else release(p); return true;
  };

  // ---------------------------------------------------------------- the end of a piece
  function finish() {
    if (!G || G.over) return; G.over = true; const { song, mode, n, rate } = G; M.plays++;
    if (mode === 'echo') { const got = G.best, was = M.echo[G.inst] || 0; if (got > was) { M.echo[G.inst] = got; Q.path.gain(2 * (got - was), 'a good ear'); note(`gave back ${got} notes by ear on the ${G.I.name.toLowerCase()}`); } X.persist(); sound.sfx(got > was ? 'find' : 'dull');
      return endCard(null, got >= 12 ? 'Twelve. I have nothing longer to play you. Go and make something up.' : got >= 8 ? `${got} notes. You have an ear. Now we must give it something to do.` : got >= 4 ? `${got} notes, given back as they came. The ear is a muscle like any other.` : got ? `${got}. It goes in one ear and stays there, in time. Again.` : 'Listen first. Then touch. It is always that way round.', [['Again', () => start(null, 'echo')], ['Songs', back]]); }
    if (mode === 'listen') { M.heard++; return endCard(null, 'That is how it goes.', [['Learn it', () => start(song, 'follow')], ['Songs', back]]); }
    if (mode === 'follow') { const first = !M.paid['f-' + song.id] && !song.own; if (first) { M.paid['f-' + song.id] = 1; Q.path.gain(4, 'a lesson'); } learn(); return endCard(null, G.wrong > n * 0.4 ? 'You found every note in the end. Once more, and look before you reach.' : G.wrong ? 'Good. Now the same, in time.' : 'Not one astray. Now play it in time.', [['Perform it', () => start(song, 'perform')], ['Songs', back]]); }
    const acc = clamp(G.sum / Math.max(1, n), 0, 1); let g = acc >= 0.9 ? 3 : acc >= 0.72 ? 2 : acc >= 0.5 ? 1 : 0; if (rate < 1) g = Math.min(g, 2);
    const done = G.R.notes.filter(q => q.j >= 0 && q.j < 3), lean = done.length ? done.reduce((a, q) => a + q.dt, 0) / done.length : 0, bars = {}; for (const q of G.R.notes) if (q.j === 3) bars[q.bar] = (bars[q.bar] || 0) + 1; const wb = Object.entries(bars).sort((a, b) => b[1] - a[1])[0];
    const was = song.own ? 0 : grade(song.id), firstTime = !song.own && g > was; if (firstTime) { M.best[song.id] = [g, Math.round(acc * 100)]; Q.path.gain(6 * (g - was), 'music'); if (!was) { note(`learned \u201c${song.title}\u201d on the ${G.I.name.toLowerCase()}`); X.chronicle?.(`The wayfarer learned \u201c${song.title}\u201d`); } else note(`earned ${GRADES[g][1].toLowerCase()} for \u201c${song.title}\u201d`); } else if (!song.own && M.best[song.id]) M.best[song.id][1] = Math.max(M.best[song.id][1], Math.round(acc * 100));
    learn(); M.last = { id: song.id, inst: G.inst, grade: g, acc, lean, top: G.top, miss: G.miss, bar: wb ? +wb[0] + 1 : 0, slow: rate < 1 };
    let line; const out = M.at !== 'house' ? crowd(g, G.inst, song) : '';
    if (M.at !== 'house') line = out; else if (M.alone) line = g ? `${GRADES[g][2]} Nobody heard it but the house.` : 'Not yet. Nobody heard, which is a mercy.';
    else line = g === 3 ? pick(['That was music. Do not tell anybody I said so.', 'Yes. That is the piece. Now you may begin to learn it.']) : wb && wb[1] >= 2 ? `Bar ${+wb[0] + 1} is where it comes apart. We take that again, slowly.` : lean > 0.045 ? 'You are behind the beat, like a man following his own cart.' : lean < -0.045 ? 'You rush. The note will still be there when you arrive.' : g === 2 ? 'Nearly all of it in its place. The rest is only sleep and repetition.' : g === 1 ? 'I could tell what it was. That is not nothing.' : rate < 1 ? 'Slowly was right. Slower still is not a disgrace.' : 'Hm. Follow it once more with me; then try it slowly.';
    if (g >= 2) P.sweep(G.inst === 'taiko' ? 'koto' : G.inst, true, undefined, G.inst === 'shakuhachi' ? 62 : 57, 0.5); sound.sfx(g ? 'find' : 'dull'); X.persist();
    endCard({ g, acc, lean, top: G.top, miss: G.miss }, line, [[g < 3 ? 'Again' : 'Once more', () => start(song, 'perform')], ...(g < 2 && !M.slow ? [['Slower', () => { M.slow = true; start(song, 'perform'); }]] : []), ['Songs', back]]);
  }
  function endCard(r, line, acts) {
    const box = $('#mu-end'); box.replaceChildren(); box.hidden = false;
    if (r) box.append(el('i', { class: 'seal jp big', lang: 'ja', text: GRADES[r.g][0] || '\u2014' }), el('b', { text: GRADES[r.g][1] || 'Not yet' }), el('small', { text: `${Math.round(r.acc * 100)} in a hundred \u00b7 ${r.top} in a row${r.miss ? ` \u00b7 ${r.miss} missed` : ''}${Math.abs(r.lean) > 0.03 ? ` \u00b7 ${Math.round(Math.abs(r.lean) * 100) * 10} ms ${r.lean > 0 ? 'late' : 'early'}` : ''}` }));
    box.append(el('p', { text: his(line) })); const row = el('div', { class: 'row' }); acts.forEach(([t, f], i) => row.append(el('button', { class: 'btn' + (i ? '' : ' pri'), type: 'button', text: t, on: () => { sound.sfx('ui'); f(); } }))); box.append(row); M.ended = { line, r };
  }
  function back() { stop(); M.spoke = M.last && M.at === 'house' && M.ended ? '' : M.spoke; view('list'); list(); }
  // Played out of doors, or in somebody's room: who heard, and what came of it
  function crowd(g, inst, song) {
    const here = Q.room ? (Q.room.guests || []).map(q => q.v).filter(Boolean) : S.villagers.filter(v => !Q.street.indoors?.(v) && Math.hypot((v.x ?? 1e9) - H.x, (v.z ?? 1e9) - H.z) < 20), n = here.length + (Q.room ? (Q.room.guests || []).filter(q => !q.v).length : 0), six = Q.folk?.heard?.(inst, g, song.title) || [];
    if (!g) return n ? pick(['Somebody coughs. A dog, somewhere, joins in.', 'They are kind about it. That is worse.']) : 'Nobody heard. That was the right crowd for it.';
    for (const v of here) X.civic?.feel(v, 'joy', 0.12 * g, 'heard the wayfarer play'); if (M.tips.day !== day()) M.tips = { day: day(), n: 0 };
    let tip = 0; if ((n || six.length) && M.tips.n < 3) { M.tips.n++; tip = Math.round(Math.min(8, n + six.length) * (0.4 + g * 0.35) * (inst === 'koto' ? 1.5 : inst === 'shamisen' ? 1.25 : 1)); H.mon += tip; if (tip) sound.sfx('coin'); }      // (three times a day, and never more than eight purses: it is not a living)
    let extra = '';
    if (inst === 'shakuhachi') { H.hp = Math.min(H.max, H.hp + g); extra = ' Your own breath comes easier for it.'; }
    else if (inst === 'taiko') { H.brave = Math.max(H.brave || 0, 40 * g); let k = 0; for (const b of S.buildings) if (!b.done && !b.paused && Math.hypot(b.x - H.x, b.z - H.z) < 30) { b.t = Math.min(0.999, b.t + 0.04 * g); k++; } extra = k ? ' The builders pick up the beat; the work goes quicker.' : ' You feel it in your arms: you will strike harder for a while.'; }
    else if (inst === 'shamisen' && g >= 2 && M.rum !== day()) { const r = Q.sites?.rumour?.(); if (r) { M.rum = day(); extra = ` Afterwards somebody tells you of ${r}. You have marked it.`; } }
    if (n || six.length) Q.path.gain(2 * g, 'playing for people');
    const who = six.length ? `${six.join(' and ')} ${six.length > 1 ? 'were' : 'was'} listening${n ? `, and ${n} more` : ''}.` : n ? `${n} ${n === 1 ? 'person' : 'people'} stopped to listen.` : 'Nobody was near. The valley heard it.';
    return `${who}${tip ? ` ${tip} mon on the cloth.` : (n || six.length) && M.tips.n >= 3 ? ' They have given what they had today, and stay anyway.' : ''}${extra}`;
  }

  // ---------------------------------------------------------------- what is seen: sumi on paper
  function frame() { raf = M.isOpen && G ? requestAnimationFrame(frame) : 0; advance(); draw(); }
  function draw() {
    if (!G) return; if (!lay) { layout(); if (!lay) return; } const c = cx, { w, h, line, lanes, px } = lay, { R, I, rate, mode } = G, hue = HUE[G.inst], pt = performance.now(), dT = G.T - P.late() * rate * G.lateK, beatPx = px, y = (s) => line - (s - dT) / G.bs * beatPx;
    c.clearRect(0, 0, w, h);
    // the strings (or the neck, or the bamboo): one faint line for each thing that can sound
    c.lineCap = 'round'; for (const L of lanes) for (const [x] of L) { c.strokeStyle = 'rgba(70,48,24,.30)'; c.lineWidth = I.drum ? 0 : 1.4; if (!I.drum) { c.beginPath(); c.moveTo(x, 4); c.lineTo(x, h - 2); c.stroke(); } }
    // bar lines, each with its number
    if (mode !== 'free' && mode !== 'echo') { c.font = `600 11px ${FONT}`; c.textAlign = 'left'; for (let b = 0; b <= R.bars; b++) { const yy = y(b * 4 * G.bs); if (yy < -4 || yy > line + 2) continue; c.strokeStyle = 'rgba(70,48,24,.22)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, yy); c.lineTo(w, yy); c.stroke(); if (b < R.bars) { c.fillStyle = 'rgba(70,48,24,.55)'; c.fillText(String(b + 1), 3, yy - 3); } } }
    // the line the notes are played on: one stroke of the brush
    c.strokeStyle = INK; c.lineWidth = 4.5; c.beginPath(); c.moveTo(6, line + 1.5); c.quadraticCurveTo(w * 0.5, line - 2.5, w - 6, line + 0.5); c.stroke(); c.lineWidth = 1.2; c.strokeStyle = 'rgba(28,34,48,.35)'; c.beginPath(); c.moveTo(14, line + 5.5); c.lineTo(w - 22, line + 5); c.stroke();
    const rad = (L) => Math.min(clamp(L[0][1] * 0.36, 11, 21), beatPx * 0.44);
    // where each note is to be met: a small open ring on the line
    c.lineWidth = 1.3; c.strokeStyle = 'rgba(28,34,48,.5)'; lanes.forEach((L, l) => { for (const [x, pw] of L) { c.beginPath(); c.arc(x, line, I.drum ? Math.min(l === 0 ? clamp(pw * 0.30, 14, 26) : clamp(pw * 0.26, 10, 17), beatPx * 0.24) : rad(L), 0, 6.2832); c.stroke(); } });
    for (let i = G.i0; i < R.notes.length; i++) {
      const n = R.notes[i], yy = y(n.s); if (yy < -30) break; const L = lanes[n.lane], gone = n.done && n.j !== 3 && !(n.by >= 0 && n.rel < 0);
      if (gone && mode !== 'free') { if (!(I.hold && n.len >= 1) || yy - n.len * beatPx > line) continue; }
      for (const [x, pw] of L) {
        const r = I.drum ? Math.min(n.lane === 0 ? clamp(pw * 0.30, 14, 26) : clamp(pw * 0.26, 10, 17), beatPx * 0.24) : rad(L), missed = n.j === 3, a = missed ? clamp(1 - (yy - line) / 60, 0, 0.45) : 1; if (a <= 0) continue; c.globalAlpha = a;
        if (I.hold && n.len >= 1) { const top = yy - n.len * beatPx * 0.94, live = n.by >= 0 && n.rel < 0; c.fillStyle = live ? hue : missed ? 'rgba(90,84,74,.5)' : hue + '59'; const y0 = Math.min(yy, line), hh = y0 - top; if (hh > 0) { const q = Math.min(r * 0.42, hh / 2), x0 = x - r * 0.42, x1 = x + r * 0.42; c.beginPath(); c.moveTo(x0 + q, top); c.arcTo(x1, top, x1, top + q, q); c.arcTo(x1, top + hh, x1 - q, top + hh, q); c.arcTo(x0, top + hh, x0, top + hh - q, q); c.arcTo(x0, top, x0 + q, top, q); c.closePath(); c.fill(); } if (gone || live) continue; }
        if (I.drum && n.lane === 1) { c.strokeStyle = missed ? '#8a8272' : GOLD; c.lineWidth = 4; c.beginPath(); c.arc(x, yy, r, 0, 6.2832); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.arc(x, yy, r + 2.6, 0, 6.2832); c.stroke(); }
        else { c.fillStyle = missed ? '#8a8272' : hue; c.beginPath(); c.arc(x, yy, r, 0, 6.2832); c.fill(); c.strokeStyle = PAPER; c.lineWidth = 1.6; c.beginPath(); c.arc(x, yy, r - 3.2, 0, 6.2832); c.stroke(); if (n.vel > 0.9) { c.strokeStyle = GOLD; c.lineWidth = 2; c.beginPath(); c.arc(x, yy, r + 2.5, 0, 6.2832); c.stroke(); } if (!I.drum) { c.fillStyle = PAPER; c.font = `700 ${Math.round(r * 0.95)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(I.pads[n.lane], x, yy + 0.5); } }
        c.globalAlpha = 1;
      }
    }
    // a struck note opens like a ring of ink in water
    for (const f of flashes) { const k = (pt - f.t) / 380; if (k > 1 || k < 0) continue; for (const [x, pw] of lanes[f.lane] || []) { c.globalAlpha = (1 - k) * 0.9; c.strokeStyle = f.j === 0 ? GOLD : f.j === 1 ? hue : 'rgba(28,34,48,.6)'; c.lineWidth = 3.2 * (1 - k) + 0.6; c.beginPath(); c.arc(x, line, clamp(pw * 0.3, 10, 22) + k * 20, 0, 6.2832); c.stroke(); c.globalAlpha = 1; } }
    if (word && pt - wordT < 620) { const L = lanes[word[1]] || lanes[0], x = clamp(L[0][0], 34, w - 34); c.globalAlpha = 1 - (pt - wordT) / 620; c.fillStyle = word[0] === 'Fine' ? '#8a5a12' : INK; c.font = `italic 600 14px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(word[0], x, line - 30 - (pt - wordT) / 40); c.globalAlpha = 1; }
    // one bar for nothing, counted aloud
    if (G.T < 0 && mode !== 'follow' && mode !== 'free') { const k = Math.ceil(-G.T / G.bs); c.fillStyle = 'rgba(28,34,48,.82)'; c.font = `700 64px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(clamp(k, 1, 4)), w / 2, h * 0.42); }
    if (mode === 'echo') { const N = G.seq.length, gap = Math.min(34, (w - 40) / N), y0 = h * 0.46, k = G.phase === 'call' ? G.ci : G.ai; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK; c.font = `600 26px ${FONT}`; c.fillText(G.phase === 'call' ? 'Listen' : 'Your turn', w / 2, y0 - 46); for (let i = 0; i < N; i++) { const x = w / 2 + (i - (N - 1) / 2) * gap; c.beginPath(); c.arc(x, y0, Math.min(9, gap * 0.3), 0, 6.2832); if (i < k) { c.fillStyle = G.phase === 'call' ? INK : hue; c.fill(); } else { c.strokeStyle = 'rgba(28,34,48,.55)'; c.lineWidth = 1.6; c.stroke(); } } }
    if (mode === 'free') { c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(70,48,24,.6)'; c.font = `italic 15px ${FONT}`; if (!freeRec.length) c.fillText('Nothing is asked of you. Play.', w / 2, h * 0.4); for (const [lane, t, L] of freeRec) { const yy = line - (G.T - freeT0 - t) * 46; if (yy < -20) continue; for (const [x, pw] of lanes[lane]) { c.globalAlpha = clamp(yy / line, 0.1, 1); c.fillStyle = hue; c.beginPath(); c.arc(x, yy, clamp(pw * 0.2, 6, 11), 0, 6.2832); c.fill(); c.globalAlpha = 1; } void L; } }
  }

  // ---------------------------------------------------------------- playing freely: heard back, and kept
  function hear() { if (!G || G.mode !== 'free' || !freeRec.length) return; const t0 = (P.now() ?? 0) + 0.1; for (const [lane, t, L] of freeRec) P.play(G.inst, G.I.notes[lane], { when: t0 + t, vel: 0.75, dur: G.I.hold ? L : undefined }); }
  function keep() {
    if (!G || G.mode !== 'free') return; if (freeRec.length < 4) { $('#mu-info').textContent = 'Play a few notes first.'; return; } const inst = G.inst; M.own[inst] = freeRec.slice(0, 64).map(([lane, t, L]) => [lane, t, L]); const g = M.like(inst, freeRec.map(q => q[0])); M.guess = g || null;
    note(`made up a tune on the ${INSTR[inst].name.toLowerCase()}`); sound.sfx('item'); M.spoke = g && g.sure > 0.4 ? `Your tune leans toward \u201c${g.title}\u201d. Everything does, a little.` : 'That one is yours. Nobody has played it before, which is not the same as nobody wanting to.'; X.persist(); back();
  }
  $('#otoya').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mu]'); if (!b || b.disabled) return; const a = b.dataset.mu;
    if (a === 'close') { sound.sfx('ui'); M.close(); } else if (a === 'back') { sound.sfx('ui'); back(); } else if (a === 'again') { sound.sfx('ui'); if (G && G.song) start(G.song, G.mode); else if (G && G.mode === 'echo') start(null, 'echo'); } else if (a === 'hear') hear(); else if (a === 'keep') keep();
    else if (a === 'lag') { M.lag = LAGS[(LAGS.indexOf(M.lag) + 1) % LAGS.length] || 0; lagText(); sound.sfx('ui'); }
    else if (a === 'beat') { M.beat = !M.beat; b.setAttribute('aria-pressed', String(M.beat)); sound.sfx('ui'); } else if (a === 'slow') { M.slow = !M.slow; b.setAttribute('aria-pressed', String(M.slow)); sound.sfx('ui'); if (!G) list(); }
  });

  // ---------------------------------------------------------------- the old man himself
  const hints = ['How did you come to teach?', 'What should I practise?', 'Tell me about the koto'];
  M.talk = () => Q.talk.person({ id: NEIRO.id, name: NEIRO.name, what: NEIRO.what,
    facts: `True things about Old Neiro, which must not be contradicted: he teaches koto, shamisen, shakuhachi and taiko in the music house of this valley; he was once a pupil of a court musician far away and walked here with a koto on his back; he taught Madam Shion of the lantern house her first song. He marks a performance plum, bamboo or pine. ${M.brief()}`,
    lore: Q.sites?.lore?.() || '', hints, rumour: () => Q.sites.rumour() }, () => U.say([[NEIRO.name, pick(NEIRO.again)]]));
  // what he knows of the wayfarer as a pupil: for him, and for anybody else who is asked about the wayfarer
  M.brief = () => {
    const known = SONGS.filter(s => grade(s.id)), inst = ORDER.filter(has), e = M.last && byId[M.last.id] ? M.expect(byId[M.last.id]) : null;
    return `${known.length ? `The wayfarer has learned ${known.map(s => `\u201c${s.title}\u201d on the ${INSTR[s.inst].name.toLowerCase()} (${GRADES[grade(s.id)][1].toLowerCase()})`).join(', ')}.` : 'The wayfarer has not learned a piece yet.'}${inst.length ? ` The wayfarer owns ${inst.map(i => (i === 'taiko' ? 'a drum' : 'a ' + INSTR[i].name.toLowerCase())).join(', ')}.` : ''}${M.last ? ` Last time the wayfarer played ${M.last.lean > 0.045 ? 'behind the beat' : M.last.lean < -0.045 ? 'ahead of the beat' : 'close to the beat'}${M.last.bar ? `, and came apart in bar ${M.last.bar}` : ''}.` : ''}${e ? ` He expects bar ${e.bar} of that piece to trouble the wayfarer next time: ${e.why}.` : ''}`;
  };

  // he plays the opening of the old tune, and you only have to sit
  M.recital = () => { if (M.heardDay === day()) return U.say([[NEIRO.name, 'Once a day I play for nothing. After that it is a lesson, and lessons are how I eat.']]); M.heardDay = day(); const R = READ.sakura, bs = 60 / 70, t0 = (P.now() ?? 0) + 0.5; P.band(''); sound.set('hush', 1); amb = '-'; M.reciting = 24;      // (six bars at seventy to the minute, and the last note left to ring)
    P.warm('koto', INSTR.koto.notes).then(() => { const t1 = (P.now() ?? 0) + 0.3; for (const n of R.notes) if (n.bar < 6) P.play('koto', INSTR.koto.notes[n.lane], { when: Math.max(t0, t1) + n.t * bs, vel: 0.62 + 0.1 * (n.t % 4 === 0) }); });
    U.say([['', 'He settles the picks on his fingers, and for a moment does nothing at all.'], ['', 'Then: cherry blossoms, as far as you can see. You have heard it all your life. You have never heard it before.'], [NEIRO.name, 'That is the piece. The rest is only doing it.']], () => { H.hp = Math.min(H.max, H.hp + 2); H.calm = 9; Q.path.gain(3, 'listening'); X.persist(); }); };
  // ---------------------------------------------------------------- the valley around it
  // somebody playing behind a paper wall: the old man in his house, the lantern house after dark
  let amb = '', ambT = 0;
  M.step = (dt) => {
    if (M.reciting > 0) { M.reciting -= dt; if (M.reciting > 0 && inHouse()) return; if (M.reciting > 0) P.hush(); M.reciting = 0; amb = '-'; }      // he is playing: nothing else is, until he has finished or the wayfarer has walked out on him
    if ((ambT -= dt) > 0) return; ambT = 0.4; if (M.isOpen) return; const r = Q.room, k = r?.b?.kind; let want = '', lvl = 1;
    if (k === 'music' && Q.trade.open('music') && !U.dlg) want = 'otoya'; else if (k === 'lantern' && Q.trade.open('lantern')) want = 'lantern';
    else if (!r) { for (const b of S.buildings) { if (!b.done || (b.kind !== 'music' && b.kind !== 'lantern') || !Q.trade.open(b.kind)) continue; const d = Math.hypot(b.x - H.x, b.z - H.z); if (d < 16) { want = b.kind === 'music' ? 'otoya' : 'lantern'; lvl = clamp(1 - d / 16, 0, 1) * 0.5; } } }
    const now = want + (r ? ' in' : ''); if (now !== amb || want) P.band(want, lvl); if (now !== amb) { amb = now; sound.set('hush', want && r ? 0.75 : 0); }      // (in the room with the players the valley's own music steps back; heard through the wall it does not)
  };
  M.still = () => { if (amb) { amb = ''; P.band(''); sound.set('hush', 0); } };      // the wayfarer is not in the valley just now (the builder's view)
  M.journalHTML = () => { const L = SONGS.filter(s => grade(s.id)); if (!L.length && !ORDER.some(has)) return ''; return `<h3>Music</h3>${ORDER.some(has) ? `<p>You carry ${ORDER.filter(has).map(i => (i === 'taiko' ? 'a drum' : 'a ' + INSTR[i].name.toLowerCase())).join(', ')}.</p>` : ''}${L.map(s => `<p><b>${esc(s.title)}</b>, on the ${INSTR[s.inst].name.toLowerCase()}: ${GRADES[grade(s.id)][1].toLowerCase()} (${M.best[s.id][1]} in a hundred).</p>`).join('')}${M.last && M.at !== 'x' && L.length ? `<p>Old Neiro says you play ${M.last.lean > 0.045 ? 'behind the beat' : M.last.lean < -0.045 ? 'ahead of the beat' : 'close to the beat'}.</p>` : ''}`; };
  M.stats = () => { wake(); const p = P.stats(); return { pulse: p, engine: net ? 'ruv-FANN' : 'none yet', net: net ? { shape: net.sizes.join(' \u2192 '), params: net.params, steps: net.steps, loss: net.loss } : null, notes: buf.length, learnMs: M.learnMs || 0, plays: M.plays, known: SONGS.filter(s => grade(s.id)).length, of: SONGS.length, expect: M.last && byId[M.last.id] ? M.expect(byId[M.last.id]) : null, lastPiece: M.last && byId[M.last.id] ? byId[M.last.id].title : '', guess: M.guess, phrases: index ? index.list.length : 0 }; };
  const r2 = (v) => Math.round(v * 100) / 100;
  M.save = () => ({ v: 1, best: M.best, paid: M.paid, n: M.plays, met: M.met, own: M.own, echo: Object.keys(M.echo).length ? M.echo : undefined, log: M.log, tips: M.tips, beat: M.beat ? undefined : 0, lag: M.lag || undefined, last: M.last ? { ...M.last, acc: r2(M.last.acc), lean: r2(M.last.lean) } : undefined, buf: buf.slice(-120).map(s => [Array.from(s.x, r2), s.y.map(r2)]), ear: net ? net.dump() : (saved && saved.ear) || undefined });
  M.load = (d) => {
    M.best = {}; M.paid = {}; M.plays = 0; M.met = 0; M.own = {}; M.echo = {}; M.log = []; M.tips = { day: -1, n: 0 }; M.last = null; M.beat = true; M.lag = 0; P.lag = 0; buf.length = 0; saved = null; if (!d || d.v !== 1) return; saved = d;
    for (const [k, v] of Object.entries(d.best || {})) if (byId[k] && Array.isArray(v)) M.best[k] = [clamp(v[0] | 0, 0, 3), clamp(v[1] | 0, 0, 100)]; for (const k of Object.keys(d.paid || {})) if (byId[k] || byId[k.slice(2)]) M.paid[k] = 1;
    M.plays = Math.max(0, d.n | 0); M.met = d.met ? 1 : 0; M.beat = d.beat !== 0; M.lag = d.lag === 0.1 || d.lag === 0.2 ? d.lag : 0; P.lag = M.lag; if (d.tips && Number.isFinite(d.tips.day)) M.tips = { day: d.tips.day | 0, n: d.tips.n | 0 };
    for (const i of ORDER) if (d.echo && d.echo[i] > 0) M.echo[i] = clamp(d.echo[i] | 0, 0, 12);
    for (const i of ORDER) if (Array.isArray(d.own?.[i])) M.own[i] = d.own[i].slice(0, 64).filter(q => Array.isArray(q) && q[0] >= 0 && q[0] < (INSTR[i].lanes || INSTR[i].pads).length).map(q => [q[0] | 0, clamp(+q[1] || 0, 0, 120), clamp(+q[2] || 0.5, 0.1, 4)]);
    if (Array.isArray(d.log)) M.log = d.log.slice(-14).filter(q => Array.isArray(q)).map(q => [q[0] | 0, String(q[1]).replace(/[<>]/g, '').slice(0, 90)]); if (d.last && byId[d.last.id]) M.last = { ...d.last };
    for (const q of Array.isArray(d.buf) ? d.buf.slice(-120) : []) if (Array.isArray(q) && q[0]?.length === IN_N && q[1]?.length === 2) buf.push({ x: Float64Array.from(q[0]), y: [+q[1][0] || 0, +q[1][1] || 0] });
    if (booted && net && d.ear) { booted = false; net = null; wake(); }
  };
  M.carry = (d) => { if (d && d.v === 1) M.load(d); };                      // what is learned goes with the wayfarer to other valleys
  // for the tests: the clock in hand, and fingers
  M.debug = { at(t, quiet) { manual = t; advance(); if (!quiet) draw(); }, free() { manual = null; }, press, release, get G() { return G; }, start, list, back, feat, get buf() { return buf; }, learn, get net() { return net; }, READ, finish };
  void LAND; return M;
}
