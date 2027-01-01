// The Minds panel: what each engine in the valley is doing at this moment, in plain numbers and a few small drawings.
// Everything shown is read from the running game. Text goes into the page with textContent only.
import { unit, ACT_LABEL } from './agents.js';

const NS = 'http://www.w3.org/2000/svg';
const h = (tag, at = {}, ...kids) => { const e = document.createElement(tag); for (const k in at) { if (k === 'text') e.textContent = at[k]; else e.setAttribute(k, at[k]); } e.append(...kids.filter(k => k != null)); return e; };
const s = (tag, at = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); e.append(...kids.filter(k => k != null)); return e; };
// Chart colours. The three series colours were checked together against this panel's surface (#141c19, dark) for
// colour-blind separation and contrast; the ramp is one hue, and brighter means more.
const C = { hush: '#9887ef', plain: '#d28e05', star: '#00a888', surface: '#141c19', grid: 'rgba(255,255,255,.10)', axis: 'rgba(255,255,255,.24)', ink2: '#dfe3d6' };
const RAMP = ['#0e3d7e', '#1757ac', '#2370cd', '#338ced', '#6aabf1', '#9dc8f7', '#cce3fd'].map(x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)));
const ramp = (t) => { const u = Math.max(0, Math.min(0.9999, t)) * (RAMP.length - 1), i = Math.floor(u), f = u - i, a = RAMP[i], b = RAMP[i + 1]; return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(',')})`; };
const num = (n) => Math.round(n).toLocaleString('en-US');
const PART = ['early spring', 'late spring', 'early summer', 'late summer', 'autumn', 'winter'];

export function createShowcase({ root, S, brain, minds, agents, ageOf, voices, folk, music, persist, matsynth, lineage, tales, own }) {
  const ups = [];                                                       // each part of the panel knows how to refresh itself
  const section = (title, tag, blurb) => { const tg = h('small', { text: tag }), el = h('section', { class: 'mz' }, h('h3', {}, h('span', { text: title }), tg), h('p', { text: blurb })); root.append(el); return { el, tag: tg }; };
  const facts = (el, names) => { const dl = h('dl', { class: 'mz-dl' }), dd = {}; for (const n of names) { dd[n] = h('dd', { text: '\u2013' }); dl.append(h('dt', { text: n }), dd[n]); } el.append(dl); return (vals) => { for (const n in vals) if (dd[n] && dd[n].textContent !== vals[n]) dd[n].textContent = vals[n]; }; };
  const legend = (items) => h('div', { class: 'mz-legend' }, ...items.map(([kind, col, name]) => h('span', {}, h('i', { class: kind === 'line' ? 'mz-key' : 'mz-dot', style: kind === 'line' ? `border-color:${col}` : `background:${col}` }), h('span', { text: name }))));

  // ---- two lines over time on one scale, with a crosshair that reads both
  function lines(el, defs, fmt, xName) {
    const W = 300, Hh = 96, L = 30, Rr = 10, T = 8, B = 16, svg = s('svg', { viewBox: `0 0 ${W} ${Hh}`, role: 'img' });
    const grid = s('g'), marks = s('g'), cross = s('line', { y1: T, y2: Hh - B, stroke: C.axis, 'stroke-width': 1, visibility: 'hidden' });
    const paths = defs.map(d => s('path', { fill: 'none', stroke: d.col, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    const ends = defs.map(d => s('circle', { r: 4, fill: d.col, stroke: C.surface, 'stroke-width': 2, visibility: 'hidden' }));
    marks.append(...paths, ...ends); svg.append(grid, marks, cross);
    const vals = defs.map(d => h('b', { text: '\u2013' })), read = h('div', { class: 'mz-read' });
    const lg = h('div', { class: 'mz-legend' }, ...defs.map((d, i) => h('span', {}, h('i', { class: 'mz-key', style: `border-color:${d.col}` }), h('span', { text: d.name + ' ' }), vals[i])));
    el.append(h('div', { class: 'mz-fig' }, svg, lg, read));
    let data = defs.map(() => []), top = 1, n = 0;
    const X = (i) => L + (n > 1 ? i / (n - 1) : 0.5) * (W - L - Rr), Y = (v) => T + (1 - Math.min(1, v / top)) * (Hh - T - B);
    const idle = () => { cross.setAttribute('visibility', 'hidden'); read.textContent = n > 1 ? `Drag across the chart to read any point. Left is earliest.` : ''; };
    const point = (ev) => { if (n < 2) return; const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W, i = Math.max(0, Math.min(n - 1, Math.round((x - L) / (W - L - Rr) * (n - 1))));
      cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.setAttribute('visibility', 'visible'); read.textContent = `${xName(i, n)}: ` + defs.map((d, k) => `${d.name.toLowerCase()} ${fmt(data[k][i])}`).join(', '); };
    svg.addEventListener('pointermove', point); svg.addEventListener('pointerdown', point); svg.addEventListener('pointerleave', idle);
    return (series, label) => {
      n = Math.min(...series.map(a => a.length)); data = series.map(a => (n ? a.slice(-n) : [])); const hi = Math.max(0.01, ...data.flat());
      top = [0.1, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.6, 2, 3, 4, 6, 8, 12].find(t => t >= hi) || Math.ceil(hi / 10) * 10;       // a top whose half is also a round number
      grid.replaceChildren(...[0, 0.5, 1].flatMap(f => [s('line', { x1: L, x2: W - Rr, y1: Y(top * f), y2: Y(top * f), stroke: f ? C.grid : C.axis, 'stroke-width': 1 }), Object.assign(s('text', { x: L - 5, y: Y(top * f) + 3.5, 'text-anchor': 'end', 'font-size': 9.5, fill: C.ink2 }), { textContent: fmt(top * f, true) })]));
      data.forEach((a, k) => { paths[k].setAttribute('d', n > 1 ? a.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('') : ''); ends[k].setAttribute('visibility', n > 1 ? 'visible' : 'hidden'); if (n > 1) { ends[k].setAttribute('cx', X(n - 1)); ends[k].setAttribute('cy', Y(a[n - 1])); } vals[k].textContent = n ? fmt(a[n - 1]) : '\u2013'; });
      svg.setAttribute('aria-label', label); if (cross.getAttribute('visibility') === 'hidden') idle();
    };
  }

  // ---- a grid of squares, brighter where the lore expects more; each square reads out when touched
  function heat(el, rows, cols) {
    const W = 300, L = 62, T = 4, cw = (W - L) / cols.length, ch = 19, Hh = T + rows.length * ch + 30, svg = s('svg', { viewBox: `0 0 ${W} ${Hh}`, role: 'img' }), cells = [], read = h('div', { class: 'mz-read' });
    rows.forEach((r, j) => svg.append(Object.assign(s('text', { x: L - 7, y: T + j * ch + ch / 2 + 3.5, 'text-anchor': 'end', 'font-size': 10.5, fill: C.ink2 }), { textContent: r })));
    [['Spring', 0, 2], ['Summer', 2, 2], ['Autumn', 4, 1], ['Winter', 5, 1]].forEach(([nm, c0, span]) => {
      svg.append(s('line', { x1: L + c0 * cw + 2, x2: L + (c0 + span) * cw - 2, y1: T + rows.length * ch + 5, y2: T + rows.length * ch + 5, stroke: C.axis, 'stroke-width': 1 }),
        Object.assign(s('text', { x: L + (c0 + span / 2) * cw, y: T + rows.length * ch + 18, 'text-anchor': 'middle', 'font-size': 10.5, fill: C.ink2 }), { textContent: nm })); });
    let table = null, lo = 0, hi = 1, picked = null;
    const say = (j, i) => { read.textContent = table ? `${rows[j]} in ${PART[i]}: the lore expects ${Math.round(table[i][j] * 100)} of 100.` : ''; };
    rows.forEach((r, j) => cols.forEach((c, i) => {
      const rect = s('rect', { x: L + i * cw + 1, y: T + j * ch + 1, width: cw - 2, height: ch - 2, rx: 3, fill: ramp(0) });      // a 2px gap of bare surface between neighbours
      const on = () => { picked?.removeAttribute('stroke'); picked = rect; rect.setAttribute('stroke', '#fbf9f1'); rect.setAttribute('stroke-width', 1.5); say(j, i); };
      rect.addEventListener('pointerenter', on); rect.addEventListener('pointerdown', on); svg.append(rect); cells.push([rect, i, j]);
    }));
    const scale = h('div', { class: 'mz-legend' }, h('span', { text: 'Pays poorly' }), h('span', { class: 'mz-ramp' }, ...[0.04, 0.27, 0.5, 0.73, 0.96].map(t => h('i', { style: `background:${ramp(t)}` }))), h('span', { text: 'pays well' }));
    el.append(h('div', { class: 'mz-fig' }, svg, scale, read));
    return (tb) => {
      table = tb; if (!tb) return; const all = tb.flat(); lo = Math.min(...all); hi = Math.max(...all); if (hi - lo < 0.05) { lo -= 0.025; hi += 0.025; }
      for (const [rect, i, j] of cells) rect.setAttribute('fill', ramp((tb[i][j] - lo) / (hi - lo)));
      const best = tb.map((col, i) => { const j = col.indexOf(Math.max(...col)); return `${PART[i]} ${rows[j].toLowerCase()}`; });
      svg.setAttribute('aria-label', `What the village lore expects each kind of work to yield through the year. Best in each part: ${best.join('; ')}.`);
      if (!read.textContent) read.textContent = 'Touch a square to read it.';
    };
  }

  // ---- people placed by likeness of outlook, each tied to the one who thinks most like them
  function kin(el) {
    const W = 300, Hh = 150, P = 14, svg = s('svg', { viewBox: `0 0 ${W} ${Hh}`, role: 'img' }), edges = s('g'), dots = s('g'), names = s('g'), read = h('div', { class: 'mz-read' }); let pts = [];
    svg.append(edges, dots, names);
    el.append(h('div', { class: 'mz-fig' }, svg, legend([['dot', C.hush, 'Villager'], ['dot', C.star, 'Exemplar others learn from'], ['line', C.axis, 'Nearest in outlook']]), read));
    const point = (ev) => { const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W, y = (ev.clientY - r.top) / r.height * Hh; let best = null, bd = 26;
      for (const q of pts) { const d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = q; } }
      for (const q of pts) q.el.setAttribute('r', q === best ? 5.5 : 4);
      read.textContent = best ? `${best.v.name}, ${ageOf(best.v)}${best.star ? ', an exemplar' : ''}${best.lead ? ', leads the council' : ''}. Thinks most like ${best.near ? best.near.name : 'nobody yet'}.` : pts.length ? 'Touch a dot to see who it is.' : ''; };
    svg.addEventListener('pointermove', point); svg.addEventListener('pointerdown', point);
    return () => {
      const ad = S.villagers.filter(v => ageOf(v) >= 14).slice(0, 90), n = ad.length; if (!n) { svg.setAttribute('aria-label', 'No grown villagers yet.'); return 0; }
      const vec = ad.map(v => Array.from(unit(v.policy))), D = vec[0].length, mean = Array.from({ length: D }, (_, k) => vec.reduce((a, x) => a + x[k], 0) / n), cen = vec.map(x => x.map((y, k) => y - mean[k]));
      // the two directions along which outlooks differ most (principal components, by power iteration)
      const axes = []; for (let a = 0; a < 2; a++) { let w = Array.from({ length: D }, (_, k) => Math.sin(k * 1.7 + a * 2.3) + 0.3);
        for (let it = 0; it < 24; it++) { const nx = new Array(D).fill(0); for (const x of cen) { const d = x.reduce((q, y, k) => q + y * w[k], 0); for (let k = 0; k < D; k++) nx[k] += d * x[k]; } for (const u of axes) { const d = nx.reduce((q, y, k) => q + y * u[k], 0); for (let k = 0; k < D; k++) nx[k] -= d * u[k]; } const l = Math.hypot(...nx) || 1; w = nx.map(y => y / l); }
        let big = 0; for (let k = 1; k < D; k++) if (Math.abs(w[k]) > Math.abs(w[big])) big = k; if (w[big] < 0) w = w.map(y => -y); axes.push(w); }
      const raw = cen.map(x => axes.map(u => x.reduce((q, y, k) => q + y * u[k], 0)));
      // spread the crowd, not the outliers: centre on the middle person and scale by the ninth decile; anyone further out sits on the rim
      const mid = (k) => { const a = raw.map(q => q[k]).sort((x, y) => x - y); return a[a.length >> 1]; }, mx = mid(0), my = mid(1), xy = raw.map(q => [q[0] - mx, q[1] - my]);
      const dec = (k) => { const a = xy.map(q => Math.abs(q[k])).sort((x, y) => x - y); return Math.max(1e-6, a[Math.min(a.length - 1, Math.floor(a.length * 0.9))]); }, ex = dec(0) * 1.15, ey = dec(1) * 1.15, lim = (t) => Math.max(-1, Math.min(1, t));
      brain.index('policy', ad.map(v => ({ id: v.id, vec: unit(v.policy) })));       // the same RuVector index the villagers use to find friends and mentors
      const byId = new Map(ad.map((v, i) => [v.id, i])), stars = new Set(agents.exemplars), keep = pts.find(q => +q.el.getAttribute('r') > 4)?.v.id;
      pts = ad.map((v, i) => { const near = brain.nearest('policy', unit(v.policy), 3).map(q => byId.get(q.id)).find(k => k != null && k !== i); return { v, x: W / 2 + lim(xy[i][0] / ex) * (W / 2 - P), y: Hh / 2 - lim(xy[i][1] / ey) * (Hh / 2 - P), near: near != null ? ad[near] : null, ni: near, star: stars.has(v.id), lead: agents.leader === v.id }; });
      edges.replaceChildren(...pts.filter(q => q.ni != null).map(q => s('line', { x1: q.x.toFixed(1), y1: q.y.toFixed(1), x2: pts[q.ni].x.toFixed(1), y2: pts[q.ni].y.toFixed(1), stroke: C.axis, 'stroke-width': 1 })));
      dots.replaceChildren(...[...pts].sort((a, b) => a.star - b.star).map(q => (q.el = s('circle', { cx: q.x.toFixed(1), cy: q.y.toFixed(1), r: q.v.id === keep ? 5.5 : 4, fill: q.star ? C.star : C.hush, stroke: C.surface, 'stroke-width': 2 }))));
      const ld = pts.find(q => q.lead); names.replaceChildren(...(ld ? [Object.assign(s('text', { x: Math.min(W - 4, Math.max(4, ld.x)), y: ld.y < 22 ? ld.y + 16 : ld.y - 8, 'text-anchor': ld.x > W - 50 ? 'end' : ld.x < 50 ? 'start' : 'middle', 'font-size': 10.5, fill: '#fbf9f1', stroke: C.surface, 'stroke-width': 3, 'paint-order': 'stroke', 'stroke-linejoin': 'round' }), { textContent: ld.v.name + ' (leader)' })] : []));
      svg.setAttribute('aria-label', `${n} grown villagers placed by likeness of outlook, each tied to the one nearest them. ${stars.size} are exemplars.`);
      if (!read.textContent) read.textContent = 'Touch a dot to see who it is.';
      return n;
    };
  }

  // ================================================================== the panel
  root.replaceChildren(h('p', { class: 'mz-lede', text: 'Five engines think in this valley, and every one of them runs inside this page. These are their numbers right now.' }));

  // ---- ruv-FANN
  const fann = section('ruv-FANN', 'neural networks', 'Small networks, compiled to WebAssembly, that are trained here while you play.');
  const fannOff = h('p', { class: 'mz-warn', text: 'ruv-FANN could not load in this browser. The game plays on without it: still things aim plainly, and villagers go by their own experience alone.' }); fannOff.hidden = true; fann.el.append(fannOff);
  fann.el.append(h('h4', { text: 'The Hush learns how you move' }), h('p', { text: 'Whenever a still thing is near, it watches where you are and where you stand a moment later. Still things then aim at where it expects you, as far as it has earned its own trust.' }));
  const hushLines = lines(fann.el, [{ name: 'Its guess', col: C.hush }, { name: 'Momentum alone', col: C.plain }], (v, tick) => (tick ? String(+v.toFixed(2)) : v.toFixed(2) + ' m'), (i, n) => (i === n - 1 ? 'Now' : `${(n - 1 - i) * 5} lessons ago`));
  fann.el.append(h('p', { class: 'mz-note', text: 'How far off each is, in metres, about where you will be 0.45 seconds on. Lower is better.' }));
  const trustV = h('b', { text: '0%' }), trustF = h('i'), trustRow = h('div', { class: 'mz-row' }, h('span', { text: 'Trust in its own guess' }), trustV);
  const trustM = h('div', { class: 'mz-meter', role: 'progressbar', 'aria-label': 'Trust in its own guess', 'aria-valuemin': 0, 'aria-valuemax': 100 }, trustF); fann.el.append(trustRow, trustM);
  const hushFacts = facts(fann.el, ['Network', 'Moments watched', 'Lessons']);
  const showB = h('button', { class: 'btn', type: 'button' }); showB.addEventListener('click', () => { minds.hush.show = !minds.hush.show; persist(); refresh(); }); fann.el.append(showB);
  fann.el.append(h('h4', { text: 'The village lore' }), h('p', { text: 'One network learns from everybody\u2019s years what each kind of work tends to yield, by season and by need. Villagers weigh it beside their own experience.' }));
  const loreHeat = heat(fann.el, ACT_LABEL, PART), loreFacts = facts(fann.el, ['Network', 'Choices learned from', 'Lessons', 'In use']);
  fann.el.append(h('h4', { text: 'The six learn your habits' }), h('p', { text: 'Chiyo, Gen, Suzu, Isamu, Koharu and Ren share three networks. One learns at what hours you come to whom, one what you come for, and one, at Isamu\u2019s drill, which cut you will choose next. Whoever expects you looks out for you and has your usual ready.' }));
  const sixFacts = facts(fann.el, ['Networks', 'Hours watched', 'Visits', 'Expecting you now', 'Your usual', 'Isamu has read you']);
  fann.el.append(h('h4', { text: 'Old Neiro\u2019s ear' }), h('p', { text: 'The music teacher has one network. Every note you play in a lesson tells it whether you came in early, late or not at all, on which string, after how wide a leap and how quick a note. From that it says which bar of a piece will trouble you before you have tried it.' }));
  const earFacts = facts(fann.el, ['Network', 'Notes heard', 'Lessons', 'He expects']);
  ups.push(() => {
    const st = minds.stats(); fann.tag.textContent = st.ready ? `${minds.pkg} \u00b7 ${st.backend === 'wasm-simd' ? 'SIMD' : 'WebAssembly'}` : st.error ? 'did not load here' : 'loading';
    const hs = st.hush, ls = st.lore; fannOff.hidden = st.ready || !st.error;
    hushLines(hs ? [hs.hist, hs.hist2] : [[], []], hs && hs.hist.length > 1 ? `The Hush\u2019s guess is ${hs.err.toFixed(2)} metres off, momentum alone ${hs.base.toFixed(2)} metres.` : 'No lessons yet.');
    trustV.textContent = hs ? Math.round(hs.trust * 100) + '%' : '\u2013'; trustF.style.width = (hs ? hs.trust * 100 : 0) + '%'; trustM.setAttribute('aria-valuenow', hs ? Math.round(hs.trust * 100) : 0);
    hushFacts({ Network: hs ? `${hs.shape} \u00b7 ${hs.params} weights` : '\u2013', 'Moments watched': hs ? num(hs.seen) : '\u2013', Lessons: hs ? num(hs.steps) : '\u2013' });
    showB.textContent = `Show its guess on the ground: ${minds.hush.show ? 'On' : 'Off'}`; showB.disabled = !st.ready;
    loreHeat(st.ready ? minds.lore.table() : null);
    const fk = folk ? folk() : null, nt = fk && fk.nets;
    sixFacts(fk ? { Networks: nt.when && nt.what && nt.read ? `${nt.when.shape}, ${nt.what.shape}, ${nt.read.shape} \u00b7 ${num(nt.when.steps + nt.what.steps + nt.read.steps)} lessons` : fk.engine === 'counting' ? 'plain counting stands in' : '\u2013', 'Hours watched': num(fk.hours), Visits: num(fk.visits), 'Expecting you now': fk.expect.length ? fk.expect.join(', ') : fk.met ? 'Nobody' : 'You have not met them yet',
      'Your usual': fk.usual.length ? fk.usual.join('; ') : 'Not known yet', 'Isamu has read you': fk.drill.preds ? `${fk.drill.reads} of ${fk.drill.preds} cuts` : 'No drill yet' } : {});
    { const mu = music ? music() : null; earFacts(mu ? { Network: mu.net ? `${mu.net.shape} \u00b7 ${mu.net.params} weights` : 'Wakes at your first lesson', 'Notes heard': num(mu.notes), Lessons: mu.net ? num(mu.net.steps) : '\u2013', 'He expects': mu.expect ? `Bar ${mu.expect.bar} of \u201c${mu.lastPiece}\u201d: ${mu.expect.why}` : mu.notes < 40 ? `Nothing yet: ${num(Math.max(0, 40 - mu.notes))} more notes` : 'No trouble' } : {}); }
    loreFacts({ Network: ls ? `${ls.shape} \u00b7 ${ls.params} weights` : '\u2013', 'Choices learned from': ls ? num(ls.seen) : '\u2013', Lessons: ls ? num(ls.steps) : '\u2013', 'In use': ls ? (ls.live ? 'Yes' : `After ${num(Math.max(0, 400 - ls.seen))} more choices`) : '\u2013' });
  });

  // ---- Pulse Studio: the instruments
  const pl = section('Pulse Studio', 'instrument engine', 'The instruments are the voice models of Pulse Studio\u2019s Instrument Lab, packed into the game: strings, pipes, bars and drums worked out as physics, a note at a time. Pulse has a Koto and a Shakuhachi of its own; the shamisen, the drums and the great bell are built here from its other voices.');
  const plFacts = facts(pl.el, ['Engine', 'Notes made', 'Notes played', 'Kept ready', 'Playing in a room', 'Pieces learned']);
  ups.push(() => { const mu = music ? music() : null, p = mu && mu.pulse; pl.tag.textContent = p ? (p.ok ? 'voice.wasm \u00b7 41 kB' : p.failed ? 'did not load here' : 'loading') : 'loading'; plFacts(p ? { Engine: p.ok ? 'Running' : p.failed ? `Plain tones stand in (${p.failed})` : 'Loading', 'Notes made': p.made ? `${num(p.made)} voices, ${(p.ms / p.made).toFixed(1)} ms each` : '\u2013', 'Notes played': num(p.played), 'Kept ready': p.kept ? `${p.kept} notes \u00b7 ${(p.bytes / 1048576).toFixed(1)} MB` : '\u2013', 'Playing in a room': p.band === 'otoya' ? 'Old Neiro, on the koto' : p.band === 'lantern' ? 'The lantern house: shamisen, drum and gong' : p.band ? p.band : 'Nobody', 'Pieces learned': `${mu.known} of ${mu.of}` } : {}); });

  // ---- Matsynth: surfaces worked out, not stored
  const mt = section('Matsynth', 'grown surfaces', 'Matsynth works a surface out from how it forms, and keeps no picture of it. Its snow shader is carried here unchanged and run by the graphics chip once the valley is up: it grows the snow the wind has packed and the snow of the trodden road, and says what colour snow is. Nothing of it is downloaded as a picture.');
  const mtFacts = facts(mt.el, ['Snow', 'Grown here', 'Colour of deep snow', 'Light gets in', 'Download']);
  ups.push(() => { const m = matsynth ? matsynth() : null; if (!m) return; const on = m.state === 'grown', why = { left: m.why || 'not grown here', refused: 'this chip would not have it: ' + m.why, waiting: 'waits until the valley has been drawn', fetching: 'fetching', compiling: 'being compiled', growing: 'growing' }[m.state] || m.state;
    mt.tag.textContent = on ? `2 surfaces \u00b7 ${m.ms.all} ms` : m.state === 'left' || m.state === 'refused' ? 'the game\u2019s own snow stands in' : 'on its way';
    mtFacts({ Snow: on ? 'Matsynth\u2019s, grown on this device' : `The game\u2019s own (${why})`, 'Grown here': on ? `${m.grown.join(', ')} \u00b7 ${m.size} \u00d7 ${m.size} each, in ${m.ms.all} ms` : '\u2013', 'Colour of deep snow': on ? `powder ${m.true.powder.map(v => v.toFixed(3)).join(' ')} \u00b7 slush ${m.true.slush.map(v => v.toFixed(3)).join(' ')}` : '\u2013', 'Light gets in': on ? `red ${(m.snow.reach[0] * 100).toFixed(0)} cm, green ${(m.snow.reach[1] * 100).toFixed(0)} cm, blue ${(m.snow.reach[2] * 100).toFixed(0)} cm` : '\u2013', Download: '9 kB of shader text, no pictures' }); });

  // ---- RuVector
  const rvs = section('RuVector', 'vector search', 'Finds what is most alike among small vectors: building sites like the ones you chose, people who think alike, and words said before.');
  const kinMap = kin(rvs.el), rvFacts = facts(rvs.el, ['Site vectors', 'Last site search', 'Outlooks indexed', 'Sayings kept', 'Last recall', 'What the six remember', 'Last thing recalled']);
  ups.push(() => {
    rvs.tag.textContent = brain.rv ? `v${brain.rv.version} \u00b7 ${String(brain.indexType).toUpperCase()}` : 'plain search standing in';
    const n = kinMap(), q = brain.lastQuery, sy = brain.sayStats(), lr = sy.last;
    rvFacts({ 'Site vectors': `${num(brain.siteCount)} \u00d7 8-d`, 'Last site search': q ? `top ${q.k} in ${q.ms.toFixed(2)} ms` : 'none yet', 'Outlooks indexed': `${n} \u00d7 8-d`, 'Sayings kept': `${sy.n} \u00d7 ${sy.dim}-d`,
      'Last recall': lr ? (lr.top ? `${lr.top.name}, in ${lr.ms.toFixed(2)} ms` : `nothing alike, in ${lr.ms.toFixed(2)} ms`) : 'none yet',
      'What the six remember': (() => { const f = folk ? folk() : null; return f ? `${f.notes} notes \u00d7 ${sy.dim}-d` : '\u2013'; })(), 'Last thing recalled': (() => { const f = folk ? folk() : null, r = f && f.recall; return r ? (r.top ? `\u201cyou ${r.top.text.replace(/[@#]/g, '\u2026')}\u201d, in ${r.ms.toFixed(2)} ms` : `nothing alike, in ${r.ms.toFixed(2)} ms`) : 'none yet'; })() });
  });

  // ---- rvlite
  const lite = section('rvlite', 'graph and vector store', 'One embedded store holds the village: a graph asked in Cypher, family ties asked in SPARQL, and vectors. Saving the game is saving this store.');
  const liteFacts = facts(lite.el, ['Graph nodes', 'Family and home ties', 'Vectors', 'Episodic memories']);
  ups.push(() => { const st = brain.stats(); lite.tag.textContent = brain.lite ? `v${brain.lite.version}` : 'plain store standing in';
    liteFacts({ 'Graph nodes': num(st.node_count ?? 0), 'Family and home ties': num(st.triples ?? 0), Vectors: num(st.vectors ?? 0), 'Episodic memories': num(brain.memCount()) }); });

  // ---- Darwin
  const dw = section('Darwin Mode', '@metaharness/darwin', 'Every villager tunes their own way of deciding: try one change, live a year by it, and keep it only if the year went measurably better.');
  const dwFacts = facts(dw.el, ['Trials run', 'Kept', 'Longest line of changes', 'Exemplars']);
  ups.push(() => { const pop = S.villagers, kept = agents.trials ? ` (${Math.round(agents.wins / agents.trials * 100)}%)` : '', ex = agents.exemplars.map(id => pop.find(v => v.id === id)?.name).filter(Boolean);
    dwFacts({ 'Trials run': num(agents.trials), Kept: num(agents.wins) + kept, 'Longest line of changes': num(pop.reduce((a, v) => Math.max(a, v.dgen || 0), 0)), Exemplars: ex.length ? ex.slice(0, 4).join(', ') : 'none yet' }); });

  // ---- what is handed down, and what is told (js/lineage.js, js/tales.js)
  const hd = section('Handed down', 'minds, knacks, tales', 'What a life teaches goes on to the children: a small ruv-FANN network each, mixed from both parents\u2019 as they were that day; knacks shown from hand to hand; songs, customs and grudges; and tales, which change a little in the telling.');
  const hdFacts = facts(hd.el, ['Born knowing something', 'Knacks alive', 'Each grown person knows', 'Lost', 'Houses at feud', 'Songs', 'Tales told', 'Told two ways', 'Legends']);
  ups.push(() => { const a = lineage?.stats(), b = tales?.stats(); if (!a || !b) return; const pop = S.villagers, born = pop.filter(v => v.gen > 0 && (v.nseen || 0) > 0).length; hdFacts({ 'Born knowing something': `${born} of ${pop.length}`, 'Knacks alive': `${a.ways} of 26`, 'Each grown person knows': a.per.toFixed(1), Lost: num(a.lost), 'Houses at feud': num(a.feuds), Songs: num(a.songs), 'Tales told': num(b.told), 'Told two ways': num(b.two), Legends: num(b.legends) }); });
  const ow = section('Their own voices', 'a language model on this device', 'A model of 56 million numbers, packed into 32 MB, that runs on your processor and asks no server. It knows nobody: before each answer it is handed a few facts out of the speaker\u2019s own life, found by RuVector, and a name or a year that is not among them is never said.');
  const owFacts = facts(ow.el, ['Setting', 'State', 'Answers', 'Held back for the plain fact', 'Last answer']);
  ups.push(() => { const v = own?.(); if (v) owFacts({ Setting: v.label(), State: v.state === 'ready' ? (v.where === 'worker' ? 'Ready, beside the page' : 'Ready, on the page') : { off: 'Not loaded', loading: `Loading, ${Math.round(v.part * 100)}%`, no: 'Did not load here' }[v.state], Answers: num(v.spoke), 'Held back for the plain fact': num(v.held), 'Last answer': v.last ? `${(v.last.ms / 1000).toFixed(1)} s, begun after ${(v.last.first / 1000).toFixed(1)} s` : '\u2013' }); });

  // ---- Claude
  const cl = section('Claude', 'voices', 'Villagers and the Keeper answer in their own words, from what the simulation knows of them. What is said is kept, so they remember, and talk travels.');
  const clFacts = facts(cl.el, ['Voices', 'Exchanges remembered', 'Speakers']);
  ups.push(() => { const sy = brain.sayStats(); clFacts({ Voices: voices(), 'Exchanges remembered': num(sy.n), Speakers: num(sy.speakers) }); });

  function refresh() { for (const u of ups) { try { u(); } catch (e) { console.warn('[minds panel]', e); } } }
  return { refresh };
}
