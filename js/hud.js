// The adventure's heads-up display and its input: touch stick and buttons, keyboard, mouse,
// dialogue, title cards, health blossoms, the objective, the map, the menu, and the journal with its four pages
// (the map, the tale, the pack).
import { N } from './geo.js';
import { KIND } from './map.js';
import { createFan, buzz } from './fan.js';
import { lettering } from './kanji.js';
import { pics, paint } from './pics.js';
export function createHud({ sound, onPress, onMenu }) {
  const $ = (s) => document.querySelector(s);
  const U = { active: true, keys: new Set(), held: { a: false }, lookDX: 0, lookDY: 0, zoom: 1, dlg: null, menuOpen: false, journalOpen: false, mindsOpen: false, helpOpen: false, musicOpen: false, get paused() { return U.starting || U.makerOpen || U.lookOpen || U.menuOpen || U.shopsOpen || U.helpOpen || U.journalOpen || U.mindsOpen || U.musicOpen || U.atlasOpen; }, touch: matchMedia('(pointer: coarse)').matches };
  const JR = 54, joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, looks = new Map();
  let pinchD = 0, cardT = 0;
  const joyEl = $('#joy'), knob = joyEl.firstElementChild;
  const restJoy = () => { joyEl.style.transform = `translate3d(${Math.round(90)}px,${Math.round(innerHeight - 128)}px,0)`; knob.style.transform = ''; joyEl.classList.toggle('rest', U.touch); joyEl.classList.remove('on'); };
  restJoy(); addEventListener('resize', () => { if (joy.id === null) restJoy(); });

  // ---- keyboard
  const KEY = { ' ': 'jump', j: 'a', enter: 'a', f: 'k', k: 'k', c: 'g', l: 'g', shift: 'b', x: 'x', r: 'wheel', z: 'z', 1: 'l', u: 'l', 2: 'n', i: 'n', 3: 'q', o: 'q', 4: 'w0', 5: 'w1', 6: 'w2', 7: 'w3', 8: 'w4', 9: 'w5', 0: 'w6', b: 'build', tab: 'build', m: 'map', p: 'eyes', '.': 'tell',  '/': 'say', n: 'say', v: 'h', g: 'hook', '`': 'arrow', '-': 'arrow', t: 'wing', y: 'eagle', h: 'help', '?': 'help', escape: 'menu' };
  const MOVE = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'q', 'e'];
  addEventListener('keydown', (e) => {
    if (!U.active || e.target.matches?.('textarea, input') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase(); sound.ensure();
    if (U.musicOpen) { if (U.musicKey?.(e, true)) e.preventDefault(); return; }      // the keys are strings now (js/music.js)
    if ((k === 'enter' || k === ' ') && e.target.closest?.('#dopt, .panel')) return;       // a focused button answers for itself
    if (k === 'escape' && U.dlg?.chat) { e.preventDefault(); close(true); return; }
    if (MOVE.includes(k)) { U.keys.add(k); if (k.startsWith('arrow')) e.preventDefault(); return; }
    const act = k === ' ' && (U.dlg || document.body.classList.contains('aloft')) ? 'a' : KEY[k]; if (!act) return; if (act === 'jump') U.held.j = true;
    e.preventDefault(); if (!U.keyed) { U.keyed = true; document.body.classList.add('keyed'); U.keyTip?.(); } if (act === 'g') { U.held.g = true; return; } if (act === 'a' || act === 'k' || act === 'b' || act === 'hook') U.held[act] = true; if (!e.repeat) onPress(act);
  });
  addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); if (U.musicOpen) U.musicKey?.(e, false); U.keys.delete(k); if (KEY[k] === 'a' || k === ' ') U.held.a = false; if (KEY[k] === 'k' || KEY[k] === 'b' || KEY[k] === 'hook') U.held[KEY[k]] = false; if (k === ' ') U.held.j = false; if (KEY[k] === 'g') U.held.g = false; });
  addEventListener('blur', () => { U.keys.clear(); U.held.a = U.held.g = U.held.j = U.held.k = U.held.b = false; });
  U.move = () => {
    if (U.auto) return U.auto;                                        // test hook: a scripted player
    if (U.pad) return U.pad;                                          // a controller's stick (js/pad.js)
    const K = U.keys, x = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0), y = (K.has('w') || K.has('arrowup') ? 1 : 0) - (K.has('s') || K.has('arrowdown') ? 1 : 0);
    if (x || y) { const l = Math.hypot(x, y); return [x / l, y / l]; }
    return [joy.x, joy.y];
  };
  U.turn = () => (U.keys.has('q') ? 1 : 0) - (U.keys.has('e') ? 1 : 0);

  // ---- pointers on the world: left thumb steers, anything else turns the camera, two fingers zoom
  U.pointer = (type, e) => {
    sound.ensure();
    if (type === 'down') {
      if (U.dlg) { advance(); return; }
      if (U.lookOpen) return U.lookAt?.touch('down', e);      // (on the builder's page a finger turns the figure, or does his hair: js/wardrobe.js)
      if (U.musicOpen) return;                                           // (a piece is not put down by a stray finger: it has its own way out)
      if (U.paused) { U.menu(false); U.journal(false); U.minds(false); U.help(false); U.shops(false); return; }
      const finger = e.pointerType !== 'mouse';
      if (finger && joy.id === null && e.clientX < innerWidth * 0.5 && e.clientY > innerHeight * 0.28) {
        joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0;
        joyEl.classList.add('on'); joyEl.classList.remove('rest'); joyEl.style.transform = `translate3d(${joy.ox}px,${joy.oy}px,0)`; knob.style.transform = ''; return;
      }
      if (!finger && e.button === 2) U.held.g = true;                    // the right button guards (and still turns the view)
      looks.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, moved: 0, finger }); pinchD = 0;
    } else if (U.lookOpen) { U.lookAt?.touch(type, e);
    } else if (type === 'move') {
      if (e.pointerId === joy.id) {
        let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const d = Math.hypot(dx, dy);
        if (d > JR) { joy.ox += dx * (1 - JR / d); joy.oy += dy * (1 - JR / d); dx *= JR / d; dy *= JR / d; joyEl.style.transform = `translate3d(${joy.ox}px,${joy.oy}px,0)`; }   // the base follows a thumb that strays
        const m = Math.min(1, Math.hypot(dx, dy) / JR);
        if (m < 0.16) joy.x = joy.y = 0; else { const k = Math.min(1, (m - 0.16) / 0.6) / (m * JR); joy.x = dx * k; joy.y = -dy * k; }
        knob.style.transform = `translate3d(${dx}px,${dy}px,0)`; return;
      }
      const p = looks.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.moved += Math.abs(dx) + Math.abs(dy);
      if (looks.size === 1) { if (p.moved > 6) { U.lookDX += dx; U.lookDY += dy; } }
      else if (looks.size === 2) { const [a, b] = [...looks.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinchD) U.zoom *= pinchD / Math.max(1, d); pinchD = d; }
    } else {
      if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; restJoy(); return; }
      const p = looks.get(e.pointerId); looks.delete(e.pointerId); pinchD = 0; if (p && !p.finger && p.b === 2) U.held.g = false;
      if (p && type === 'up' && p.moved < 7 && !p.finger && p.b === 0) onPress('a');          // a mouse click strikes or talks
    }
  };
  U.wheel = (dy) => { U.zoom *= Math.exp(dy * 0.0012); };
  U.release = () => { U.fan?.shut(true); joy.id = null; joy.x = joy.y = 0; looks.clear(); U.keys.clear(); U.held.a = U.held.g = U.held.k = U.held.b = U.held.hook = false; restJoy(); };

  // ---- the action buttons. The lesser ones are the blades of a fan (js/fan.js), shut until wanted
  const acts = new Map(); paint('--washi', 'washi');      // the paper, fetched (js/pics.js)
  for (const [id, act] of [['#ba', 'a'], ['#bb', 'b'], ['#bl', 'l'], ['#bn', 'n'], ['#bq', 'q'], ['#bk', 'k'], ['#bg', 'g'], ['#bw', 'wheel'], ['#bh', 'h'], ['#bf', 'wing'], ['#be', 'eagle'], ['#bj', 'jump'], ['#bx', 'hook'], ['#br', 'arrow'], ['#fbf', 'wing'], ['#fbe', 'eagle']]) {
    const el = $(id); acts.set(el, act);
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sound.ensure(); el.classList.add('down'); if (act === 'g') { U.held.g = true; try { el.setPointerCapture(e.pointerId); } catch { /* no matter */ } return; } if (act === 'a' || act === 'k' || act === 'b' || act === 'hook') U.held[act] = true; if (act === 'jump') U.held.j = true; if (act === 'a') { at = [e.clientX, e.clientY]; } onPress(act); });
    let at = null; if (act === 'a') el.addEventListener('pointermove', (e) => { if (!U.held.a || !at) return; const dx = e.clientX - at[0], dy = e.clientY - at[1]; at = [e.clientX, e.clientY]; if (U.aiming) { try { if (!el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId); } catch { /* no matter */ } U.lookDX += dx * 1.5; U.lookDY += dy * 1.5; } });      // (with a bow drawn, the thumb that holds the button is the one that aims)
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, () => { el.classList.remove('down'); if (t === 'pointerleave' && U.aiming) return; if (act === 'a' || act === 'k' || act === 'b' || act === 'hook') U.held[act] = false; if (act === 'jump') U.held.j = false; if (act === 'g') U.held.g = false; });
    el.addEventListener('click', (e) => { if (e.detail === 0) onPress(act); });               // keyboard and assistive activation
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  const fan = U.fan = createFan({ sound, pick: (b) => { const a = acts.get(b); if (a) onPress(a); }, buzz });
  let promptKey = '';
  // the name of a move, for a moment, over the hero; gold the first time it is done
  { const tag = document.createElement('div'); tag.id = 'movename'; tag.setAttribute('aria-live', 'polite'); document.body.append(tag); let off = 0;
    U.moveName = (name, first) => { tag.textContent = first ? `${name} \u00b7 new` : name; tag.classList.toggle('first', !!first); tag.classList.add('on'); clearTimeout(off); off = setTimeout(() => tag.classList.remove('on'), first ? 1600 : 900); }; }
  U.prompt = (label, icon) => { const k = label + icon; if (k === promptKey) return; promptKey = k; $('#bat').textContent = label; $('#ba use').setAttribute('href', '#i-' + icon); $('#ba').setAttribute('aria-label', label); };
  let itemKey = '';
  U.items = (lantern, bell, cdL, cdN) => {
    const k = `${lantern}${bell}`; if (k !== itemKey) { itemKey = k; $('#bl').hidden = !lantern; $('#bn').hidden = !bell; }
    if (lantern) $('#bl').style.setProperty('--cd', Math.round(cdL * 100) + '%'); if (bell) $('#bn').style.setProperty('--cd', Math.round(cdN * 100) + '%');
  };
  // the quick item on the pad: q is { icon, n, name } or null
  let quickKey = '', airKey = '';
  U.air = (a) => { const k = `${a.wing}${a.eagle}${a.mode}`; if (k === airKey) return; airKey = k; $('#bf').hidden = !a.wing && !a.mode; $('#be').hidden = !a.eagle; $('#fbf').hidden = !a.wing || !!a.mode; $('#fbe').hidden = !a.eagle || !!a.mode; if (a.mode) fan.shut(true); $('#bf small').textContent = a.mode === 'carry' ? 'Let go' : a.mode === 'glide' ? 'Fold' : a.mode ? 'Open' : 'Wing'; $('#bf').setAttribute('aria-label', a.mode === 'carry' ? 'Let go of the eagle' : a.mode === 'glide' ? 'Fold the wing' : a.mode ? 'Open the wing' : 'Leap with the wing'); };
  // in deep water: Roll dives and Jump rises, and a ring of ink shows how much breath is left (js/swim.js)
  U.helm = (on) => { $('#bj small').textContent = on ? 'Let go' : 'Jump'; $('#bj').setAttribute('aria-label', on ? 'Let go of the tiller' : 'Jump'); $('#bb small').textContent = on ? 'Sail' : 'Roll'; $('#bb').setAttribute('aria-label', on ? 'Set or take in the sail' : 'Roll'); kitKey = ''; if (on) fan.shut(true); };
  U.afloat = (on) => { document.body.classList.toggle('afloat', on); $('#bj small').textContent = on ? 'Rise' : 'Jump'; $('#bj').setAttribute('aria-label', on ? 'Rise' : 'Jump'); $('#bb small').textContent = on ? 'Dive' : 'Roll'; $('#bb').setAttribute('aria-label', on ? 'Dive' : 'Roll'); kitKey = ''; if (on) fan.shut(true); };
  // on a face of rock: Jump leaps to higher holds, and Roll lets go (js/grip.js)
  U.gripped = (on) => { document.body.classList.toggle('gripped', on); $('#bj small').textContent = on ? 'Leap' : 'Jump'; $('#bj').setAttribute('aria-label', on ? 'Leap to higher holds' : 'Jump'); $('#bb small').textContent = on ? 'Let go' : 'Roll'; $('#bb').setAttribute('aria-label', on ? 'Let go of the rock' : 'Roll'); kitKey = ''; if (on) fan.shut(true); };
  U.hookable = (k) => { const b = $('#bx'); b.hidden = !k; b.classList.toggle('on', k === 'on'); $('#bx small').textContent = k === 'foe' ? 'Haul' : k === 'on' ? 'Let go' : 'Hook'; b.setAttribute('aria-label', k === 'foe' ? 'Throw the hook at them' : 'Throw the hook'); };
  U.arrows = (a) => { const b = $('#br'); b.hidden = !a; if (!a) return; $('#br small').textContent = a.name; $('#brn').textContent = a.n == null ? '' : a.n; b.setAttribute('aria-label', `Arrows: ${a.name}. Change`); };
  let stormKey = ''; U.storm = (s) => { const k = s ? `${Math.round(s.c * 50)}/${s.lv}/${s.on}` : ''; if (k === stormKey) return; stormKey = k; const el = $('#storm'); el.hidden = !s; if (!s) return; el.style.setProperty('--b', (s.c * 100).toFixed(0) + '%'); el.classList.toggle('full', s.c > 0.94 || s.on); el.setAttribute('aria-valuenow', Math.round(s.c * 100)); };
  let airKept = null, airKind = 'breath'; U.breath = (v, under, kind = 'breath') => { if (v != null && kind !== airKind) { airKind = kind; const el = $('#breath'); el.querySelector('b').textContent = kind === 'grip' ? '力' : '息'; el.querySelector('small').textContent = kind === 'grip' ? 'Grip' : 'Breath'; el.setAttribute('aria-label', kind === 'grip' ? 'Strength left to climb' : 'Breath'); } const k = v == null ? null : Math.round(v * 60) + (under ? 'u' : ''); if (k === airKept) return; airKept = k; const el = $('#breath'); el.hidden = v == null; if (v == null) return; el.style.setProperty('--b', (v * 100).toFixed(1) + '%'); el.classList.toggle('low', v < 0.25); el.setAttribute('aria-valuenow', Math.round(v * 100)); };
  let kitKey = '';
  U.kit = (k) => { const key = k.swap + k.icon + (k.guard ? 1 : 0) + (k.ride ? 'r' : '') + Math.round(k.poise * 12); if (key === kitKey) return; kitKey = key; $('#bw small').textContent = k.swap; $('#bb small').textContent = k.ride ? 'Get down' : document.body.classList.contains('afloat') ? 'Dive' : document.body.classList.contains('gripped') ? 'Let go' : 'Roll'; $('#bk small').textContent = k.ride ? 'Spur' : 'Kick'; $('#bk').setAttribute('aria-label', k.ride ? 'Spur your horse on' : 'Kick'); $('#bk small').textContent = k.ride ? 'Spur' : 'Kick'; $('#bk use').setAttribute('href', k.ride ? '#i-horse' : '#i-foot'); $('#bw use').setAttribute('href', '#i-' + k.icon); $('#bw').setAttribute('aria-label', k.swap === 'Throw' ? 'Throw what you hold' : 'Take up the next weapon'); $('#bg').classList.toggle('on', k.guard); $('#bg em').style.setProperty('--cd', Math.round((1 - k.poise) * 100) + '%'); };
  U.help = (on) => { U.helpOpen = on; $('#help').hidden = !on; if (on) { $('#help').scrollTop = 0; U.release(); } };
  // the page of businesses (js/trades.js): what stands in the valley, what is yours, and what could be put up. L: rows from Q.trade.view()
  // the wardrobe: rows of things to choose (js/wardrobe.js), with the wayfarer himself standing beside the page
  U.lookPage = (on, W) => { U.lookOpen = on; U.lookTurn = 0; U.lookAt = W; const el = $('#look'); el.hidden = !on; document.body.classList.toggle('looking', on); if (!on) return; U.release(); const draw = () => { const top = el.querySelector('.rows')?.scrollTop || 0; el.querySelector('.rows').innerHTML = W.rows(); el.querySelector('.rows').scrollTop = top; }; U.lookDraw = draw; draw(); el.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; sound.sfx('ui'); if (b.dataset.m) { U.lookPage(false); W.shut(); } else if (b.dataset.turn) U.lookTurn += +b.dataset.turn; else if (b.dataset.any) { W.any(); draw(); } else if (b.dataset.k) { W.set(b.dataset.k, +b.dataset.v); draw(); } else if (b.dataset.kind) { W.kind(+b.dataset.kind).then(draw); draw(); } else if (b.dataset.tab) { W.tab = b.dataset.tab; draw(); el.querySelector('.rows').scrollTop = 0; } else if (b.dataset.q) { W.pick(b.dataset.q, +b.dataset.v); draw(); } else if (b.dataset.tool !== undefined) { W.pickTool(b.dataset.tool); draw(); } else if (b.dataset.move) { W.move(b.dataset.move); draw(); } else if (b.dataset.reset) { W.reset(b.dataset.reset); draw(); } };
    el.oninput = (e) => { const s = e.target.dataset.s; if (s) W.slide(s, +e.target.value); }; el.onchange = (e) => { if (e.target.id === 'lookname') W.name(e.target.value); else if (e.target.dataset.s) W.settle(); }; };
  U.shops = (on, L, mon) => {
    U.shopsOpen = on; const el = $('#shops'); el.hidden = !on; if (!on) return; U.release(); const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), bar = (n, w) => `<span class="mb" role="img" aria-label="${w} ${n} of 100"><small>${w}</small><i><u style="width:${n}%"></u></i></span>`;
    const E = book?.estate?.(), row = (icon, name, note, btn, cls = '') => `<li class="${cls}"><svg class="i"><use href="#i-${icon}"/></svg><div><b>${esc(name)}</b><p>${esc(note)}</p></div><div class="acts">${btn}</div></li>`, own = E && E.yours.length ? `<li class="head"><b>Yours</b><span>about <b class="num">${E.daily}</b> mon a day</span><button class="btn sm" data-boy="1" aria-pressed="${E.boy}">${E.boy ? 'Runner brings it, keeps a tenth' : 'Left in the tills'}</button></li>` + E.yours.filter(y => y.house || y.id === 'yard').map(y => row(y.icon, y.name, y.note, `<button class="btn sm pri" data-visit="${esc(y.id)}">Go there</button>`, 'mine')).join('') : '', sale = E && E.sale.length ? '<li class="head"><b>Houses to buy and let</b></li>' + E.sale.map(h => row('house', h.name, h.note, `<button class="btn sm${h.can ? ' pri' : ''}" data-house="${esc(h.id)}" ${h.can ? '' : 'disabled'}><span>Buy</span><span class="num">${h.cost} mon</span></button>`)).join('') : '', idOf = (k) => E?.yours.find(y => y.name === k)?.id; L = [...L.filter(s => s.mine), ...L.filter(s => !s.mine)];
    $('#shoplist').innerHTML = own + L.map(s => `<li class="${s.mine ? 'mine' : ''}"><svg class="i"><use href="#i-${s.icon}"/></svg><div><b>${esc(s.mine ? s.mine.name : s.name)}</b><p>${s.mine ? `${esc(s.name)}. ${s.mine.last == null ? 'Its first day' : `${s.mine.last} mon yesterday`}, ${s.mine.till} in the till. ${s.mine.price} prices.` : esc(s.blurb)}</p>${s.mine ? bar(s.mine.fame, 'Name') + bar(s.mine.stock, 'Shelves') : `<p class="dim">${s.stands ? (s.done ? `${esc(s.keeper)} keeps one here${s.ask ? `, and it could be bought for ${s.ask} mon` : ''}.` : 'One is going up now.') : esc(s.best)}</p>`}</div><div class="acts">${s.mine && idOf(s.mine.name) ? `<button class="btn sm pri" data-visit="${esc(idOf(s.mine.name))}">Go there</button>` : s.stands ? `<button class="btn sm" data-go="${s.k}">Show me</button>` : ''}${s.mine ? '' : `<button class="btn sm${s.can ? ' pri' : ''}" data-new="${s.k}" ${s.can ? '' : 'disabled'}><span>Open one</span><span class="num">${s.cost} mon</span></button>`}</div></li>`).join('') + sale; $('#shopmon').textContent = mon; el.scrollTop = 0;
  };
  U.quick = (q) => { const k = q ? q.icon + q.n : ''; if (k === quickKey) return; quickKey = k; $('#bq').hidden = !q; if (q) { $('#bq use').setAttribute('href', '#i-' + q.icon); $('#bqn').textContent = q.n; $('#bq').setAttribute('aria-label', `Use ${q.name} (${q.n} left)`); } };

  // ---- dialogue: one line at a time, typed out; a tap finishes the line, the next tap moves on
  function showLine() {
    const d = U.dlg, [who, text] = d.lines[d.i];
    $('#dwho').textContent = who; $('#dwho').style.display = who ? '' : 'none'; d.n = 0; d.text = text;
    $('#dtxt').textContent = ''; $('#dnext').style.visibility = 'hidden'; $('#dopt').innerHTML = ''; $('#sr').textContent = (who ? who + ': ' : '') + text; sound.sfx('talk');
  }
  function lineDone() {
    const d = U.dlg; if (!d) return;
    if (d.i === d.lines.length - 1 && d.opts) {
      const box = $('#dopt'); box.innerHTML = '';
      d.opts.forEach((o) => { const b = document.createElement('button'); b.className = 'btn' + (o.pri ? ' pri' : ''); b.textContent = o.label; b.disabled = !!o.off; b.onclick = () => { sound.sfx('ui'); close(true); o.act?.(); }; box.appendChild(b); });
    } else $('#dnext').style.visibility = 'visible';
  }
  function close(skipThen) {
    const d = U.dlg; if (!d) return; U.dlg = null; $('#dlg').hidden = true; $('#dlg').classList.remove('chat'); $('#dtxt').classList.remove('wait'); document.body.classList.remove('talk');
    if (d.chat) { try { document.activeElement?.blur?.(); scrollTo(0, 0); } catch { /* nothing focused */ } $('#dopt').innerHTML = ''; d.onEnd?.(); } else if (!skipThen) d.then?.();
  }
  function advance() {
    const d = U.dlg; if (!d || d.chat) return;                          // a conversation is answered with its own buttons
    if (d.n < d.text.length) { d.n = d.text.length; $('#dtxt').textContent = d.text; lineDone(); return; }
    if (d.i === d.lines.length - 1 && d.opts) return;                  // a choice is showing: one of the buttons answers it
    if (++d.i < d.lines.length) { showLine(); return; }
    close();
  }
  U.advance = advance;
  // lines: ['narration', ['Who', 'what they say'], ...]; opts: [{ label, act, pri, off }] shown under the last line
  U.say = (lines, then, opts) => {
    // a line or two that nobody speaks, with nothing hanging on it, is small news: it goes up as a slip of paper and the game goes on
    if (!then && !opts && U.note && lines.length <= 2) { const said = lines.map(l => typeof l === 'string' ? l : l[0] ? '' : l[1]); if (said.every(t => t) && said.join('').length < 210) { said.forEach(U.note); return; } }
    if (U.dlg?.chat) close(true); U.dlg = { lines: lines.map(l => typeof l === 'string' ? ['', l] : l), i: 0, n: 0, text: '', then, opts }; document.body.classList.add('talk'); $('#dlg').hidden = false; U.release(); showLine(); };
  $('#dlg').addEventListener('pointerdown', (e) => { if (e.target.closest('#dopt')) return; e.preventDefault(); advance(); });
  // a conversation whose lines arrive as they are spoken: the reply fills in, then the player may answer with a
  // suggestion, a line of their own, or one of the buttons. Words from outside are only ever set as text.
  // said aloud, where the browser can hear and is allowed to: what it makes of it goes the same way as what is typed. Where it may not, the keyboard's own microphone does the same
  function listen(Ear, inp, mic, then) {
    if (mic.ear) { mic.ear.stop(); return; } let text = ''; const no = () => { U.deaf = true; mic.remove(); inp.placeholder = 'Use the microphone on your keyboard'; inp.focus(); };
    try { const e = mic.ear = new Ear(); e.lang = navigator.language || 'en-US'; e.interimResults = true; e.maxAlternatives = 1; mic.classList.add('on'); inp.placeholder = 'Listening\u2026'; e.onresult = (r) => { text = [...r.results].map((q) => q[0].transcript).join(' ').slice(0, 140); inp.value = text; }; e.onerror = (r) => { if (/not-allowed|service/.test(r.error)) no(); }; e.onend = () => { mic.ear = null; mic.classList.remove('on'); if (!U.deaf) inp.placeholder = 'Say something\u2026'; if (text.trim()) then(text.trim()); }; e.start(); } catch { no(); }
  }
  U.chat = (who, onEnd) => {
    if (U.dlg) close(true);
    const d = U.dlg = { chat: true, lines: [[who, '']], i: 0, n: 0, text: '', onEnd }, box = $('#dopt'), txt = $('#dtxt'), mine = () => U.dlg === d;
    document.body.classList.add('talk'); $('#dlg').hidden = false; $('#dlg').classList.add('chat'); U.release();
    $('#dwho').textContent = who; $('#dwho').style.display = ''; $('#dnext').style.visibility = 'hidden';
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    function buttons(opts, more, hints) {
      box.innerHTML = '';
      if (more) {
        if (hints && hints.length) { const row = el('div', 'chips'); for (const h of hints) { const b = el('button', 'btn', h); b.type = 'button'; b.onclick = () => { sound.sfx('ui'); more(h); }; row.appendChild(b); } box.appendChild(row); }
        const f = el('form', 'sayrow'), inp = el('input'), go = el('button', 'btn pri', 'Say');
        inp.type = 'text'; inp.maxLength = 140; inp.placeholder = 'Say something\u2026'; inp.autocomplete = 'off'; inp.enterKeyHint = 'send'; inp.setAttribute('aria-label', 'Say something to ' + who); go.type = 'submit';
        f.onsubmit = (e) => { e.preventDefault(); const q = inp.value.trim(); if (!q) return; sound.sfx('ui'); inp.blur(); more(q); };
        inp.onkeydown = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(true); } };
        f.append(inp); const Ear = window.SpeechRecognition || window.webkitSpeechRecognition; if (Ear && !U.deaf) { const mic = el('button', 'btn mic'); mic.type = 'button'; mic.setAttribute('aria-label', 'Say it aloud'); mic.innerHTML = '<svg class="i"><use href="#i-mic"/></svg>'; mic.onclick = () => listen(Ear, inp, mic, (q) => { if (mine() && q) more(q); }); f.append(mic); } f.append(go); box.appendChild(f); if (!U.touch) try { inp.focus({ preventScroll: true }); } catch { /* focus is a convenience */ }
      }
      for (const o of opts || []) { const b = el('button', 'btn' + (o.pri ? ' pri' : ''), o.label); b.type = 'button'; b.onclick = () => { sound.sfx('ui'); close(true); o.act?.(); }; box.appendChild(b); }
    }
    txt.textContent = '\u2026'; txt.classList.add('wait'); box.innerHTML = '';
    return {
      open: mine, close: () => { if (mine()) close(true); },
      busy: (opts) => { if (!mine()) return; txt.textContent = '\u2026'; txt.classList.add('wait'); buttons(opts); },
      text: (t) => { if (mine() && t) { txt.classList.remove('wait'); txt.textContent = t; } },
      done: (t, opts, more, hints) => { if (!mine()) return; txt.classList.remove('wait'); txt.textContent = t; $('#sr').textContent = who + ': ' + t; sound.sfx('talk'); buttons(opts, more, hints); },
    };
  };

  const cards = []; let shown = null; U.card = (title, sub = '', kicker = '', wait = false) => { const c = [title, sub, kicker, wait]; if (cardT > 0.5) { if (wait) { if (cards.length < 4) cards.push(c); return; } if (shown && shown[3] && cardT > 1.6 && cards.length < 4) cards.unshift(shown); } shown = c;      // what can wait (a new level, a new name) waits, and gives way
    $('#cardk').textContent = kicker; $('#cardt').textContent = title; $('#cards').textContent = sub; $('#card').classList.add('on'); cardT = 3.6; };
  let boxT = 0; U.boxY = 0;                                             // where the dialogue box begins on screen, so the camera can keep the speakers above it
  U.tick = (dt) => {
    const d = U.dlg;
    if (!d) { U.boxY = 0; boxT = 0; } else if ((boxT -= dt) <= 0) { boxT = 0.12; U.boxY = $('#dlg').getBoundingClientRect().top; }
    if (d && d.n < d.text.length) { d.n = Math.min(d.text.length, d.n + dt * 70); $('#dtxt').textContent = d.text.slice(0, Math.floor(d.n)); if (d.n >= d.text.length) lineDone(); }
    if (cardT > 0 && (cardT -= dt) <= 0) { $('#card').classList.remove('on'); if (cards.length) cardT = -0.5; } else if (cardT < 0 && (cardT += dt) >= 0) { cardT = 0; const c = cards.shift(); if (c) U.card(...c); }
  };

  // ---- vitals
  let hpKey = '', monKey = -1, objKey = '', distKey = '';
  const BL = '<svg viewBox="0 0 24 24"><use href="#i-blossom"/></svg>';
  U.hearts = (hp, max) => {
    const key = hp + '/' + max; if (key === hpKey) return; hpKey = key; let h = '';
    for (let i = 0; i < max / 2; i++) { const v = hp - i * 2; h += `<span class="bl ${v >= 2 ? 'full' : v === 1 ? 'half' : 'empty'}">${BL}${BL}</span>`; }
    $('#hp').innerHTML = h; $('#vit').setAttribute('aria-label', `Health: ${hp / 2} of ${max / 2} blossoms`);
  };
  let lvKey = ''; U.level = (p) => { const v = p.view(), k = v.lv + '/' + (v.top ? 100 : Math.round(v.xp / v.need * 40)) + '/' + (v.points > 0); if (k === lvKey) return; lvKey = k; const e = $('#lvl'); e.style.setProperty('--p', (v.top ? 100 : v.xp / v.need * 100).toFixed(0) + '%'); e.firstElementChild.textContent = v.lv; e.classList.toggle('due', v.points > 0); e.setAttribute('aria-label', `Level ${v.lv}, ${v.rank.name}.${v.points ? ` ${v.points} to spend.` : ''} Open your path.`); };
  $('#lvl').addEventListener('click', () => { sound.ensure(); sound.sfx('ui'); onMenu('path'); });
  U.mon = (n) => { if (n !== monKey) { monKey = n; $('#mon b').textContent = n; } };
  let skyKey = '';
  U.weather = (icon, season, title, chill) => { const k = icon + title + (chill > 0.35 ? chill > 0.8 ? 2 : 1 : 0); if (k === skyKey) return; skyKey = k; window.kawabeSeason?.(String(season).toLowerCase()); const e = $('#sky'); e.querySelector('use').setAttribute('href', '#i-' + icon); e.querySelector('b').textContent = chill > 0.8 ? 'Freezing' : chill > 0.35 ? 'Cold' : season; e.classList.toggle('cold', chill > 0.35); e.title = title; e.setAttribute('aria-label', title); };
  U.objective = (text) => { if (text !== objKey) { objKey = text; $('#objt').textContent = text; $('#obj').hidden = !text; } };
  U.dist = (m) => { const t = m == null ? '' : m < 10 ? 'here' : Math.round(m) + ' m'; if (t !== distKey) { distKey = t; $('#objd').textContent = t; } };
  let bossKey = '';
  U.boss = (name, frac) => { const k = name == null ? '' : name + Math.round(frac * 200); if (k === bossKey) return; bossKey = k; $('#bossbar').hidden = name == null; if (name != null) { $('#bossn').textContent = name; $('#bossf').style.width = Math.max(0, frac * 100).toFixed(1) + '%'; } };
  const arrow = $('#arrow');
  U.arrow = (x, y, rot, show) => { arrow.style.display = show ? '' : 'none'; if (show) arrow.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0) rotate(${rot.toFixed(2)}rad)`; };
  const fade = $('#fade');
  U.fade = (a, col = '#000') => { fade.style.opacity = a; fade.style.background = col; };

  // ---- the map: the whole valley, north up. data: { base, n, hero, target, marks }
  // ---- the map: a close view in the corner, the whole valley in the journal
  let mapper = null, mapData = null, bigDrawn = null, sel = null, book = null; const mini = { cx: 0, cz: 0, zoom: 2.5 }, view = { cx: N / 2, cz: N / 2, zoom: 0.5 };
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const k in props) { if (k === 'text') e.textContent = props[k]; else if (k === 'on') e.addEventListener('click', props[k]); else if (props[k] !== false && props[k] != null) e.setAttribute(k, props[k]); } e.append(...kids.filter(Boolean)); return e; };
  const useIcon = (name) => { const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); sv.setAttribute('class', 'i'); u.setAttribute('href', '#i-' + name); sv.append(u); return sv; };
  const drawBig = () => { if (mapper && mapData && U.journalOpen && tab === 'map') bigDrawn = mapper.draw($('#bigmap'), mapper.fit(view), { ...mapData, sel: sel && sel.id }); };
  U.map = (map, data) => { mapper = map; mapData = data; if (book?.mini?.($('#minig'), $('#mini'), { span: 52 })) { drawBig(); return; } $('#minig').hidden = true; mini.cx = data.hero.x; mini.cz = data.hero.z; map.draw($('#mini'), map.fit(mini), data, { mini: true }); drawBig(); };      // (the painted one: only where the card cannot draw the other, js/atlas.js)
  // what the journal needs from the game: { pack, story, hero, way(): mark or null, setWay(mark or null), save() }
  U.bind = (b) => { book = b; };
  const info = () => {
    const box = $('#mapinfo'); box.replaceChildren();
    if (!sel) { if (mapper && mapData) { const lost = mapData.marks.filter(m => m.unfound).length, out = mapData.marks.filter(m => !m.unfound && String(m.id).startsWith('w:')).length; box.append(el('b', { text: `Walked ${Math.round(mapper.trodShare() * 100)}% \u00b7 seen ${Math.round(mapper.share() * 100)}%${lost ? ` \u00b7 ${lost} undiscovered` : ''}${out ? ` \u00b7 ${out} found beyond the valley` : ''}` })); } box.append(el('span', { text: 'Drag the map to move it and pinch to zoom. Tap a mark, or any ground you have seen, to read it or to set your own mark there.' })); const Y = book.yours?.() || []; if (Y.length) { const r = el('div', { class: 'row yours' }); r.append(el('b', { text: 'Go to what you own' })); for (const y of Y) r.append(el('button', { class: 'btn', type: 'button', text: y.name, on: () => { sound.sfx('ui'); book.travel(y); } })); box.append(r); } return; }
    const way = book.way(), isWay = sel.kind === 'way', here = book.story.bearing(sel);
    box.append(el('b', { text: sel.name }), el('span', { text: `${sel.note} ${here === 'right here' ? 'You are standing here.' : here[0].toUpperCase() + here.slice(1) + '.'}` }));
    const row = el('div', { class: 'row' });
    if (!isWay && sel.markable !== false) row.append(el('button', { class: 'btn', type: 'button', text: 'Set my mark here', on: () => { sound.sfx('ui'); book.setWay({ x: sel.x, z: sel.z, name: sel.label || sel.name }); sel = { ...book.way(), id: 'way', kind: 'way', note: 'A thread of light stands over it until you arrive.' }; info(); drawBig(); } }));
    if (book.travel && !sel.unfound && sel.id !== 'dark' && here !== 'right here') row.append(el('button', { class: 'btn pri', type: 'button', text: 'Travel here', on: () => { sound.sfx('ui'); book.travel(sel); } }));
    if (way) row.append(el('button', { class: 'btn', type: 'button', text: 'Clear my mark', on: () => { sound.sfx('ui'); book.setWay(null); if (isWay) sel = null; info(); drawBig(); } }));
    if (row.children.length) box.append(row);
  };
  {
    const cv = $('#bigmap'), pts = new Map(); let pinch = 0, tap = null;
    const world = (e) => { const r = cv.getBoundingClientRect(), k = r.width / N * view.zoom; return { x: view.cx + (e.clientX - r.left - r.width / 2) / k, z: view.cz + (e.clientY - r.top - r.height / 2) / k, k, r }; };
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* not capturable */ } pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch = 0; tap = pts.size === 1 ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
    cv.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 9) tap = null;
      const r = cv.getBoundingClientRect(), k = r.width / N * view.zoom;
      if (pts.size === 1) { view.cx -= dx / k; view.cz -= dy / k; }
      else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) view.zoom *= d / pinch; pinch = d; }
      drawBig();
    });
    const up = (e) => {
      const had = pts.delete(e.pointerId); pinch = 0; if (!had || !tap || e.type !== 'pointerup' || e.timeStamp - tap.t > 600 || !bigDrawn) { tap = null; return; } tap = null;      // (the events' own times: a slow frame between them must not lose a tap)
      const w = world(e), sc = cv.width / w.r.width, px = (e.clientX - w.r.left) * sc, py = (e.clientY - w.r.top) * sc; let best = null, bd = 30 * sc;
      for (const d of bigDrawn.drawn) { const q = Math.hypot(d.x - px, d.y - py); if (q < bd) { bd = q; best = d.m; } }
      const way = book.way();
      if (best) sel = best; else if (way && Math.hypot(way.x - w.x, way.z - w.z) * w.k < 26) sel = { ...way, id: 'way', kind: 'way', note: 'Your own mark. A thread of light stands over it until you arrive.' };
      else if (w.x > 1 && w.z > 1 && w.x < N - 1 && w.z < N - 1) sel = mapper.known(w.x, w.z) ? { id: 'spot', kind: 'spot', x: w.x, z: w.z, name: mapper.walked(w.x, w.z) ? 'Open ground' : 'Seen, not walked', label: 'My mark', note: mapper.walked(w.x, w.z) ? 'Nothing is marked here.' : 'You have looked over this ground but not been there.' } : { id: 'dark', kind: 'spot', x: w.x, z: w.z, name: 'Unexplored', label: 'My mark', note: 'Nothing is known of this ground yet. Set your mark here and go to see.' };
      else if (mapper.world) sel = mapper.world.known(w.x, w.z) ? { id: 'spot', kind: 'spot', x: w.x, z: w.z, name: 'Open country', label: 'My mark', note: 'Beyond the valley. You have passed this way.' } : { id: 'dark', kind: 'spot', x: w.x, z: w.z, name: 'Unexplored', label: 'My mark', note: 'Nobody has mapped this. Set your mark here and go to see.' };
      sound.sfx('ui'); info(); drawBig();
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); view.zoom *= Math.exp(-e.deltaY * 0.0015); drawBig(); }, { passive: false });
    $('#mapbtns').addEventListener('click', (e) => { const b = e.target.closest('[data-z]'); if (!b) return; sound.sfx('ui'); if (b.dataset.z === 'in') view.zoom *= 1.5; else if (b.dataset.z === 'out') view.zoom /= 1.5; else if (mapData) { view.cx = mapData.hero.x; view.cz = mapData.hero.z; if (view.zoom < 2) view.zoom = 2.4; } drawBig(); });
  }
  const mapKey = () => {
    const box = $('#mapkey'); if (box.children.length || !mapper) return;
    for (const [kind, c, label] of [['shrine', '#f3b8c8', 'Shrine, awake'], ['shrine', '#a3aaa6', 'asleep'], ['keeper', '#ffd98a', KIND.keeper], ['house', '#efe2c6', KIND.house], ['stones', '#a9e6dc', KIND.place], ['rumour', '#f3e6c4', KIND.rumour], ['menace', '#c9ccd6', KIND.menace], ['way', '#ffffff', KIND.way]]) {
      const cv = el('canvas', { width: 32, height: 32, 'aria-hidden': 'true' }); mapper.icon(cv.getContext('2d'), kind, 16, 16, 10, { c }); box.append(el('span', {}, cv, el('span', { text: label })));
    }
    for (const [fill, label] of [['#4a4658', 'Unexplored'], ['#cdbf95', 'Seen, not walked'], ['#b0bc84', 'Walked']]) { const cv = el('canvas', { width: 32, height: 32, 'aria-hidden': 'true' }), c = cv.getContext('2d'); c.fillStyle = fill; c.fillRect(5, 5, 22, 22); box.append(el('span', {}, cv, el('span', { text: label }))); }
    { const cv = el('canvas', { width: 32, height: 32, 'aria-hidden': 'true' }); mapper.icon(cv.getContext('2d'), 'rumour', 16, 16, 10, { c: '#c9c3b4' }); box.append(el('span', {}, cv, el('span', { text: 'Undiscovered' }))); }
    const ring = el('canvas', { width: 32, height: 32, 'aria-hidden': 'true' }), rc = ring.getContext('2d'); rc.strokeStyle = '#ffd98a'; rc.lineWidth = 4; rc.beginPath(); rc.arc(16, 16, 10, 0, 6.2832); rc.stroke(); box.append(el('span', {}, ring, el('span', { text: 'Where the tale goes next' })));
  };

  // ---- the pack: what is carried, and (beside the Keeper) her trade
  const TEMPER_INK = { ember: '#ffb07a', frost: '#a9d8ff', gale: '#b4f0c4', thunder: '#ffe58a', moon: '#cfd0ff', spirit: '#e3b8ff' };
  let picked = null, shop = false, keeper = '', sift = 'all';
  const pack = () => {
    const box = $('#packbody'), P = book.pack, H = book.hero, T = book.story.T; box.replaceChildren();
    const redo = () => { book.save(); pack(); };
    box.append(el('div', { class: 'purse' }, el('span', {}, useIcon('mon'), el('b', { class: 'num', text: String(H.mon) }), el('span', { text: 'mon' })), el('span', {}, useIcon('blossom'), el('b', { class: 'num', text: `${(H.hp >> 1) || (H.hp % 2 ? '' : 0)}${H.hp % 2 ? '\u00bd' : ''} of ${H.max / 2}` }), el('span', { text: 'blossoms' }))));
    const G = book.gear, slotName = Object.fromEntries(G.SLOTS.map(([s, n]) => [s, n]));
    const gearTile = (p, on) => { const b = el('button', { class: 'tile' + (G.may(p) ? '' : ' low'), type: 'button', 'aria-pressed': String(picked === p.id), 'aria-label': `${G.title(p)}, guard ${G.guardOf(p)}${on ? ', worn' : ''}`, on: () => { sound.sfx('ui'); picked = p.id; G.news.delete(p.id); pack(); } }, useIcon(G.icon(p.slot)), el('b', { class: 'num', text: String(G.guardOf(p)) })); b.style.color = G.ink(p); if (p.grade) b.append(el('s', { text: '\u2605'.repeat(p.grade) })); if (G.news.has(p.id)) b.append(el('i')); else if (!on && G.guardOf(p) > G.guardOf(G.worn(p.slot)) && G.may(p)) b.append(el('small', { text: '\u25b2' })); return b; };
    if (!shop) { box.append(el('div', { class: 'sift', role: 'group', 'aria-label': 'Show' }, ...[['all', 'All'], ['worn', 'Armour'], ['arms', 'Arms'], ['use', 'Food and tools'], ['mat', 'Goods'], ['found', 'Kept']].map(([id, t]) => el('button', { type: 'button', text: t, 'aria-pressed': String(sift === id), on: () => { sound.sfx('ui'); sift = id; pack(); } })))); }
    if (shop || sift === 'all' || sift === 'worn') {
      const wornRow = el('div', { class: 'tiles' }), spare = G.own.filter(p => G.worn(p.slot) !== p).sort((a, b) => G.guardOf(b) - G.guardOf(a)), extra = el('div', { class: 'tiles' }), better = spare.some(p => G.may(p) && G.guardOf(p) > G.guardOf(G.worn(p.slot)));
      for (const [s, n, ic] of G.SLOTS) { const p = G.worn(s); wornRow.append(p ? gearTile(p, true) : el('button', { class: 'tile none', type: 'button', 'aria-label': `${n}: nothing worn`, on: () => { sound.sfx('ui'); picked = null; pack(); } }, useIcon(ic))); }
      if (!shop) { box.append(el('h3', { text: `Worn \u00b7 guard ${G.total()}, keeps out ${Math.round(G.keep() * 100)}%` }), wornRow); if (better) box.append(el('button', { class: 'btn', type: 'button', style: 'width:100%;margin-top:7px', text: 'Wear the best you have', on: () => { if (G.best()) redo(); } })); }
      if (spare.length) { for (const p of spare) extra.append(gearTile(p)); box.append(el('h3', { text: shop ? 'Armour you could part with' : `Armour in the pack \u00b7 ${G.own.length} of 16` }), extra); } else if (!shop && sift === 'worn') box.append(el('p', { text: 'Nothing spare. Search the fallen, win a duel, or see what the shrine has to trade.' }));
    }
    if (sift === 'worn' && !shop && !G.get(picked)) picked = null;
    if (shop) {
      const charm = book.story.charm(), list = el('div', { class: 'wares' });
      const ware = (icon, name, desc, label, off, act) => list.append(el('div', { class: 'ware' }, useIcon(icon), el('span', {}, el('b', { text: name }), el('span', { text: desc })), el('button', { class: 'btn', type: 'button', text: label, disabled: off ? '' : false, on: () => { if (act()) redo(); else pack(); } })));
      for (const id of P.wares()) { const it = P.ITEMS[id], n = P.count(id); ware(it.icon, it.name, `${it.desc} You carry ${n}.`, `${P.cost(id)} mon`, H.mon < P.cost(id) || n >= P.max(id), () => P.buy(id)); }
      for (const w of G.wares()) ware(G.icon(w.slot), G.title({ ...w }), `Guard ${G.guardOf(w)}. ${slotName[w.slot]}.`, `${w.price} mon`, H.mon < w.price, () => G.buy(w));
      ware('blossom', 'Blossom charm', charm.note, charm.sold ? 'Sold' : `${charm.price} mon`, charm.sold || H.mon < charm.price, () => charm.buy());
      box.append(el('h3', { text: `${keeper || book.story.keeperName}\u2019s trade` }), list);
      { const al = el('div', { class: 'wares' }), hl = el('div', { class: 'wares' });
        for (const id of P.ARMS) { if (P.count(id) > 0) continue; const it = P.ITEMS[id], pr = P.armsPrice(id); al.append(el('div', { class: 'ware' }, useIcon(it.icon), el('span', {}, el('b', { text: it.name }), el('span', { text: it.desc })), el('button', { class: 'btn', type: 'button', text: `${pr} mon`, disabled: H.mon < pr ? '' : false, on: () => { if (P.buyArm(id)) redo(); else pack(); } }))); }
        if (al.children.length) box.append(el('h3', { text: book.forge && book.forge() ? 'Arms, forged by the village smiths' : 'Arms left at the shrine' }), al);
        { const id = P.wielded(), c = P.honeCost(id), short = c && (H.mon < c.mon || P.count('shard') < c.shards);      // honing: whatever is in hand, a grade at a time
          hl.append(el('div', { class: 'ware' }, useIcon(P.ITEMS[id].icon), el('span', {}, el('b', { text: P.title(id) }), el('span', { text: c ? `Honed to ${c.to.toLowerCase()} it is a little quicker and bites deeper. You have ${P.count('shard')} hush shard${P.count('shard') === 1 ? '' : 's'}.` : 'It has been honed as far as steel will go.' })), el('button', { class: 'btn', type: 'button', text: c ? `${c.mon} mon, ${c.shards} shards` : 'Storied', disabled: !c || short ? '' : false, on: () => { if (P.hone(id)) redo(); else pack(); } })));
          box.append(el('h3', { text: 'Honing what is in your hand' }), hl); } }
      const n = P.count('shard'); if (n > 0) { const sl = el('div', { class: 'wares' }); sl.append(el('div', { class: 'ware' }, useIcon('shard'), el('span', {}, el('b', { text: `Hush shards \u00d7 ${n}` }), el('span', { text: `She pays ${book.path.paid(30) / 10} mon apiece.` })), el('button', { class: 'btn', type: 'button', text: `Sell all: ${book.path.paid(n * 3)} mon`, on: () => { P.sell('shard', true); redo(); } }))); box.append(el('h3', { text: 'She will buy' }), sl); }
    }
    for (const sec of P.view()) {
      if (!shop && sift !== 'all' && sift !== sec.cat && !(sift === 'found' && sec.cat === 'key')) continue;
      const tiles = el('div', { class: 'tiles' });
      for (const t of sec.items) {
        if (!t.n && sift !== sec.cat && sec.cat !== 'key' && (sec.cat !== 'found' || sift === 'all')) continue;      // what you have none of is only shown on its own page
        const arm = sec.cat === 'arms' ? P.arm(t.id) : null, b = el('button', { class: 'tile' + (t.n ? '' : ' none'), type: 'button', 'data-id': t.id, 'aria-pressed': String(picked === t.id), 'aria-label': `${arm ? P.title(t.id) : t.item.name}${sec.cat === 'key' ? (t.n ? '' : ', not found yet') : sec.cat === 'arms' ? (t.n ? (P.wielded() === t.id ? ', in hand' : '') : ', not yours yet') : ', ' + t.n}`, on: () => { sound.sfx('ui'); picked = t.id; P.news.delete(t.id); pack(); } }, useIcon(t.item.icon));
        if (sec.cat !== 'key' && sec.cat !== 'arms' && sec.cat !== 'tune' && t.n) b.append(el('b', { class: 'num', text: String(t.n) })); if (t.isNew && t.n) b.append(el('i')); if (P.quick === t.id && t.n && sec.cat === 'use') b.append(el('u', { text: 'QUICK' })); if (sec.cat === 'arms' && t.n && P.wielded() === t.id) b.append(el('u', { text: 'IN HAND' })); if (arm && arm.grade) b.append(el('s', { text: '\u2605'.repeat(arm.grade) })); if (arm && arm.temper) b.style.color = TEMPER_INK[arm.temper];
        tiles.append(b);
      }
      if (tiles.children.length) box.append(el('h3', { text: sec.title }), tiles);
    }
    const card = el('div', { id: 'packinfo', class: picked ? 'on' : false }); box.append(card);
    if (!picked) { card.append(el('span', { text: 'Tap anything you carry to read about it, use it, or put it on the quick button beside Strike.' })); return; }
    const gp = G.get(picked); if (gp) {                                  // a piece of armour
      const on = G.worn(gp.slot) === gp, may = G.may(gp), row = el('div', { class: 'row' }); card.append(el('b', { text: G.title(gp) }), el('span', { text: G.describe(gp) }));
      if (shop) row.append(el('button', { class: 'btn', type: 'button', text: `Sell for ${G.value(gp)} mon`, on: () => { G.sell(gp.id); picked = null; redo(); } })); else row.append(el('button', { class: 'btn pri', type: 'button', text: on ? 'Take off' : 'Wear', disabled: on || may ? false : '', on: () => { if (on ? G.off(gp.slot) : G.wear(gp.id)) redo(); } }));
      if (!on && !shop) row.append(el('button', { class: 'btn', type: 'button', text: 'Leave behind', on: () => { G.drop(gp.id); picked = null; redo(); } })); card.append(row); if (!may) card.append(el('em', { text: `For a stronger back: level ${G.SETS[gp.set].lv}.` })); if (gp.from) card.append(el('em', { text: `From ${gp.from}.` })); return;
    }
    if (!P.ITEMS[picked]) { picked = null; return pack(); }             // (an arm since left behind)
    const it = P.ITEMS[picked], n = P.count(picked), row = el('div', { class: 'row' });
    if (it.cat === 'arms' && n) {                                       // an arm: what it is now, honed and tempered as it stands
      const a = P.arm(picked), inHand = P.wielded() === picked; card.append(el('b', { text: P.title(picked) }), el('span', { text: P.describe(picked) }));
      row.append(el('button', { class: 'btn', type: 'button', text: inHand ? 'In your hand' : 'Wield', disabled: inHand ? '' : false, on: () => { if (P.wield(picked)) redo(); } }));
      if (it.found && !inHand) row.append(el('button', { class: 'btn', type: 'button', text: 'Leave behind', on: () => { if (P.dropArm(picked)) { picked = null; redo(); } } }));
      card.append(row); if (a.from) card.append(el('em', { text: `Once carried by ${a.from}.` })); if (P.honeCost(picked)) card.append(el('em', { text: `${book.story.keeperName} can have it honed, under Trade.` })); return;
    }
    card.append(el('b', { text: it.cat === 'key' || it.cat === 'arms' || it.cat === 'tune' || !n ? it.name : `${it.name} \u00d7 ${n}` }), el('span', { text: it.cat === 'arms' && !n ? `${it.desc} ${book.story.keeperName} has one to trade.` : it.cat === 'key' && !n ? 'Not yours yet. The tale will bring it.' : picked === 'pearl' ? `${it.desc} ${T.pearls.length % 4 ? 4 - T.pearls.length % 4 + ' more for the next blossom.' : ''}` : it.desc }));
    if (it.cat === 'arms' && n) { const inHand = P.wielded() === picked; row.append(el('button', { class: 'btn', type: 'button', text: inHand ? 'In your hand' : 'Wield', disabled: inHand ? '' : false, on: () => { if (P.wield(picked)) redo(); } })); card.append(row); }
    else if (it.cat === 'tune' && n) { row.append(el('button', { class: 'btn pri', type: 'button', text: 'Play', on: () => { const id = picked; U.journal(false); book.music(id); } })); card.append(row); }
    else if (it.cat === 'use' && n) {
      const why = P.why(picked);
      row.append(el('button', { class: 'btn', type: 'button', text: 'Use', disabled: why ? '' : false, on: () => { if (P.use(picked)) redo(); } }), el('button', { class: 'btn', type: 'button', text: P.quick === picked ? 'On the quick button' : 'Put on quick button', disabled: P.quick === picked ? '' : false, on: () => { sound.sfx('ui'); P.quick = picked; redo(); } }));
      card.append(row); if (why) card.append(el('em', { text: why }));
    } else if (it.give && n) { row.append(el('button', { class: 'btn', type: 'button', text: 'Give one to the village', on: () => { P.give(picked); redo(); } })); if (n > 1) row.append(el('button', { class: 'btn', type: 'button', text: `Give all ${n}`, on: () => { P.give(picked, true); redo(); } })); card.append(row); }
    else if (picked === 'shard' && n && !shop) card.append(el('em', { text: `Take them to ${book.story.keeperName} and choose Trade.` }));
  };

  // ---- the Path page: how far the wayfarer has come, and what they have learned to do
  let skill = null; const path = () => {
    const box = $('#pathbody'), P = book.path, v = P.view(), G = book.gear; box.replaceChildren(); const bar = el('i'); bar.style.width = (v.top ? 100 : Math.round(v.xp / v.need * 100)) + '%';
    box.append(el('div', { class: 'renown' }, el('b', { text: v.rank.name }), el('span', { text: v.top ? `Level ${v.lv}. There is nobody left to learn from.` : `Level ${v.lv} \u00b7 ${v.xp} of ${v.need} experience to the next` }), el('div', { class: 'mz-meter' }, bar), v.next ? el('em', { text: `${v.next.name}: ${v.next.list.map(x => (x.ok ? '\u2713 ' : '') + x.t.toLowerCase()).join(', ')}.` }) : el('em', { text: v.rank.word })));
    box.append(el('div', { class: 'stats' }, el('span', {}, el('b', { class: 'num', text: '+' + P.might() }), 'to every blow'), el('span', {}, el('b', { class: 'num', text: Math.round(G.keep() * 100) + '%' }), 'kept out by armour'), el('span', {}, el('b', { class: 'num', text: String(v.points) }), v.points === 1 ? 'point to spend' : 'points to spend')));
    const tree = el('div', { class: 'tree' }); for (const [, name] of P.BRANCHES) tree.append(el('span', { text: name }));
    for (let n = 0; n < 5; n++) for (const [b] of P.BRANCHES) { const id = Object.keys(P.SKILLS).find(x => P.SKILLS[x].b === b && P.SKILLS[x].n === n), s = P.SKILLS[id], st = P.state(id); tree.append(el('button', { class: `node ${st}${n ? ' next' : ''}`, type: 'button', 'aria-pressed': String(skill === id), 'aria-label': `${s.name}, ${name(st)}`, on: () => { sound.sfx('ui'); skill = id; path(); } }, useIcon(s.icon), el('b', { class: 'num', text: String(s.cost) }))); }
    function name(st) { return st === 'got' ? 'learned' : st === 'open' ? 'can be learned' : st === 'dear' ? 'not enough points' : 'needs the one before it'; }
    const card = el('div', { id: 'packinfo', class: skill ? 'on' : false }); box.append(tree, card); if (!skill) { card.append(el('span', { text: 'Tap a skill to read about it. Each branch is climbed from the top down, and every level gives a point.' })); return; }
    const s = P.SKILLS[skill], st = P.state(skill); card.append(el('b', { text: s.name }), el('span', { text: s.desc })); if (st === 'got') card.append(el('em', { text: 'You know this.' })); else card.append(el('div', { class: 'row' }, el('button', { class: 'btn pri', type: 'button', text: `Learn for ${s.cost} point${s.cost > 1 ? 's' : ''}`, disabled: st === 'open' ? false : '', on: () => { if (P.learn(skill)) { book.save(); path(); } } })), st === 'open' ? '' : el('em', { text: st === 'shut' ? 'It needs the one before it.' : `You have ${v.points}.` }));
  };

  // ---- the Finds page: what has been come upon in this valley, and along the whole road
  const openFinds = new Set(['places']); const finds = () => {
    const box = $('#findsbody'), v = book.finds(); box.replaceChildren();
    const rows = (items) => { const ul = el('ul', { class: 'jl' }); for (const it of items) ul.append(el('li', { class: it.done ? 'd' : false }, el('span', { text: it.name }), it.note ? el('small', { text: ' ' + it.note }) : null)); return ul; };
    const r = v.rank, bar = el('i'), n = (a) => a.filter(p => p.done).length; bar.style.width = (r.next ? Math.round(Math.max(0, Math.min(1, (r.n - r.from) / (r.next - r.from))) * 100) : 100) + '%';
    box.append(el('div', { class: 'renown' }, el('b', { text: / here$/.test(r.name) ? `${r.name.replace(/ here$/, '')} in ${v.valley}` : r.name }), el('span', { text: `${r.n} find${r.n === 1 ? '' : 's'} along the road` }), el('div', { class: 'mz-meter' }, bar), el('em', { text: r.next ? `At ${r.next}: ${r.nextName}, and ${r.gift}.` : 'There is no one the road knows better.' })));
    // the rest folds away, each under its own heading, and stays as it was left
    const fold = (id, title, count, art, ...body) => { const d = el('details', { class: 'fold', open: openFinds.has(id) ? '' : false }); d.append(el('summary', {}, el('span', { text: title }), art ? el('img', { 'data-pic': art, alt: '' }) : null, count ? el('b', { class: 'num', text: count }) : null), el('div', { class: 'in' }, ...body)); d.addEventListener('toggle', () => { if (d.open) openFinds.add(id); else openFinds.delete(id); }); box.append(d); pics(d); };
    fold('places', 'Old places', `${n(v.places)}/${v.places.length}`, 'gate', v.places.length ? rows(v.places) : el('p', { text: 'This valley keeps none.' }));
    if (v.people.length) fold('people', 'Keepers', `${n(v.people)}/${v.people.length}`, 'cottage', rows(v.people));
    fold('beasts', 'Creatures', `${n(v.beasts)}/${v.beasts.length}`, 'heron', rows(v.beasts));
    fold('relics', 'Relics', `${v.relicKinds}/${v.relicAll}`, 'token', v.relics.length ? rows(v.relics.map(x => ({ done: true, name: x.n > 1 ? `${x.name} \u00d7 ${x.n}` : x.name, note: x.note }))) : el('p', { text: 'None yet. Things lie buried where the earth has been turned, and in places only a wayfarer would think to look.' }));
    if (v.curios.length) fold('curios', 'By the way', `${n(v.curios)}/${v.curios.length}`, 'gourd', rows(v.curios));
    if (v.hoard) fold('hoard', 'The valley\u2019s treasure', v.hoard.done ? '1/1' : '0/1', 'pouch', rows([{ done: v.hoard.done, name: v.hoard.done ? v.hoard.name : v.hoard.known ? 'Marked on your map: something buried' : 'Not yet heard of', note: v.hoard.done ? 'dug up, and yours' : v.hoard.known ? '' : 'What a menace leaves behind may point the way.' }]));
    fold('foes', 'Adversaries', `${n(v.foes)}/${v.foes.length}`, 'crow', rows(v.foes.filter(f => f.done).concat(v.foes.some(f => !f.done) ? [{ done: false, name: `${v.foes.filter(f => !f.done).length} kinds not yet met` }] : [])));
    if (v.menaces.length) fold('menaces', 'Menaces at rest', String(v.menaces.length), null, rows(v.menaces));
    if (v.words.length) fold('words', 'Written in stone', String(v.words.length), null, ...v.words.flatMap(w => [el('p', { class: 'tale', text: `\u201c${w.text}\u201d` }), el('p', { class: 'src', text: w.where })]));
    if (v.rod) fold('fish', 'Catches', `${n(v.fish)}/${v.fish.length}`, null, rows(v.fish));
    if (v.crafts.length) fold('crafts', 'Shown to the village', String(v.crafts.length), null, rows(v.crafts.map(c => ({ done: true, name: c[0].toUpperCase() + c.slice(1) }))));
    if (v.road.length > 1) fold('road', 'The road so far', String(v.road.length), null, rows(v.road.map(x => ({ done: true, name: x.name + (x.here ? ' (here)' : ''), note: `${x.n} old place${x.n === 1 ? '' : 's'} found` }))));
  };

  // ---- the journal's pages
  let tab = 'tale'; const SEAL = { map: '\u5730\u56f3', tale: '\u7269\u8a9e', pack: '\u6301\u3061\u7269', path: '\u9053', finds: '\u767a\u898b' };      // the page's name on a red seal: map, tale, belongings, way, finds
  const showTab = (name) => {
    tab = name; for (const b of document.querySelectorAll('.tabs [data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === name));
    $('#j-map').hidden = name !== 'map'; $('#j-tale').hidden = name !== 'tale'; $('#j-pack').hidden = name !== 'pack'; $('#j-finds').hidden = name !== 'finds'; $('#j-path').hidden = name !== 'path'; $('#journal').scrollTop = 0; $('#jseal').textContent = SEAL[name] || ''; pics($(`#j-${name}`)); if (name === 'path') paint('--pic-traveler', 'traveler'); if (name === 'finds') paint('--pic-bird', 'bird');
    if (name === 'map') { mapKey(); info(); drawBig(); } else if (name === 'pack' && book) pack(); else if (name === 'finds' && book) finds(); else if (name === 'path' && book) path();
  };
  document.querySelector('.tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { sound.sfx('ui'); shop = false; if (b.dataset.tab === 'map' && book?.atlas?.()) { U.journal(false); onPress('map'); return; } showTab(b.dataset.tab); } });
  U.tab = (n) => showTab(n); U.refreshPack = () => { if (U.journalOpen && tab === 'pack' && book) pack(); };

  // ---- menu and journal
  U.menu = (on, st) => {
    U.menuOpen = on; $('#menu').hidden = !on; $('#b-menu').setAttribute('aria-expanded', on);
    if (on) { $('#placejp').textContent = lettering($('#place').textContent); pics($('#menu')); }
    if (on && st) { U.journal(false); U.minds(false); $('#m-light').textContent = st.light; $('#m-pace').textContent = st.pace; $('#m-fps').textContent = st.fps; $('#m-season').textContent = st.season; $('#m-sky').textContent = st.sky; $('#m-gfx').textContent = st.gfx; $('#m-sound').textContent = st.sound; $('#m-evo').textContent = st.evo; $('#m-voices').textContent = st.voices; $('[data-m=voices]').disabled = !st.voicesOk; $('[data-m=skip]').hidden = st.done; $('[data-m=skip] span').textContent = st.skipArmed ? 'Tap again to skip the story' : 'Skip the story (free play)'; }
    if (on) U.release();
  };
  // o: { tale: the Tale page's text, tab: which page to open on, shop: the Keeper's trade is open }
  U.journal = (on, o = {}) => {
    U.journalOpen = on; $('#journal').hidden = !on; if (!on) { shop = false; return; }
    U.menu(false); U.minds(false); if (o.tale != null) $('#jbody').innerHTML = o.tale; shop = !!o.shop; keeper = o.keeper || ''; if (shop) picked = null;
    if (mapData && view.zoom <= 0.99) { const h = mapData.hero, away = h.x < -40 || h.z < -40 || h.x > N + 40 || h.z > N + 40; view.cx = away ? h.x : N / 2; view.cz = away ? h.z : N / 2; }
    U.release(); showTab(o.tab || (shop ? 'pack' : tab));
  };
  U.minds = (on) => { U.mindsOpen = on; $('#mindsp').hidden = !on; if (on) { U.menu(false); U.journal(false); $('#mindsp').scrollTop = 0; U.release(); } };
  U.music = (on) => { U.musicOpen = on; $('#otoya').hidden = !on; document.body.classList.toggle('music', on); if (on) { U.menu(false); U.journal(false); U.minds(false); U.shops(false); U.help(false); $('#otoya').scrollTop = 0; U.release(); } };
  $('#b-menu').addEventListener('click', () => { sound.ensure(); sound.sfx('ui'); onMenu(U.menuOpen ? 'close' : 'open'); });
  $('#menu').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b && !b.disabled) { sound.sfx('ui'); onMenu(b.dataset.m); } });
  $('#journal').addEventListener('click', (e) => { const call = e.target.closest('[data-arg]'); if (call) { sound.sfx('ui'); return onMenu(call.dataset.act + ':' + call.dataset.arg); } const kin = e.target.closest('[data-kin]'); if (kin) { sound.sfx('ui'); return onMenu('kin:' + kin.dataset.kin); } if (e.target.closest('[data-m]')) { sound.sfx('ui'); onMenu('close'); } });
  $('#shops').addEventListener('click', (e) => { const go = e.target.closest('[data-go]')?.dataset.go, nw = e.target.closest('[data-new]')?.dataset.new, vis = e.target.closest('[data-visit]')?.dataset.visit, hs = e.target.closest('[data-house]')?.dataset.house; if (vis) { sound.sfx('ui'); U.shops(false); book?.shops('visit', vis); } else if (hs || e.target.closest('[data-boy]')) { sound.sfx('ui'); book?.shops(hs ? 'house' : 'boy', hs); const y = $('#shops').scrollTop; U.shops(true, ...book.shopView()); $('#shops').scrollTop = y; } else if (e.target.closest('[data-m]')) { sound.sfx('ui'); U.shops(false); } else if (go) { sound.sfx('ui'); U.shops(false); book?.shops('go', go); } else if (nw) { sound.sfx('ui'); U.shops(false); book?.shops('new', nw); } });
  $('#mindsp').addEventListener('click', (e) => { if (e.target.closest('[data-m]')) { sound.sfx('ui'); onMenu('close'); } });
  $('#b-eye').addEventListener('click', () => { sound.ensure(); onPress('eyes'); }); $('#b-tell').addEventListener('click', () => { sound.ensure(); onPress('tell'); });
  $('#mini').addEventListener('click', () => { sound.sfx('ui'); tab = 'map'; onPress('map'); });
  // the journal's last entry: the journey so far, told aloud on request. t: { text, can, tell(el, after) } or null
  U.tale = (t) => {
    if (!t) return; const body = $('#jbody'), h = document.createElement('h3'), para = document.createElement('p'), b = document.createElement('button');
    h.textContent = 'Told by the fire'; para.className = 'tale'; para.textContent = t.text || ''; para.hidden = !t.text; b.className = 'btn'; b.type = 'button'; b.hidden = !t.can;
    const label = () => { b.textContent = para.textContent ? 'Tell it again' : 'Hear the tale so far'; }; label();
    b.onclick = () => { sound.sfx('ui'); para.hidden = false; b.disabled = true; t.tell(para, () => { b.disabled = false; label(); }); };
    body.append(h, para, b);
  };
  U.toggleBody = (cls, on) => document.body.classList.toggle(cls, on);
  return U;
}
