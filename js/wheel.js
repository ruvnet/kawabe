// Choosing what to hold (docs/adr/0065). A ring drawn with one stroke of the brush, and hung round it wooden plaques: arms on one side of the board, belongings on the
// other. Every kind of arm always hangs in the same place; where more than one of a kind is owned they hang behind one another. The world waits while it is open.
// Tap a plaque to read it, tap it again (or the middle) to take it up; or press, slide to it and let go. Keys: R opens, arrows turn, up and down leaf, Enter takes, Tab changes sides.
const KINDS = [
  { id: 'staff', name: 'Staff and hands', sign: '杖', icon: 'staff', has: ['staff', 'fists'] },
  { id: 'sword', name: 'Swords', sign: '刀', icon: 'katana', has: ['katana', 'nito', 'nodachi', 'tanto'] },
  { id: 'long', name: 'Long arms', sign: '槍', icon: 'yari', has: ['yari', 'naginata'] },
  { id: 'heavy', name: 'Heavy arms', sign: '槌', icon: 'kanabo', has: ['kanabo', 'otsuchi', 'ono'] },
  { id: 'small', name: 'Quick arms', sign: '扇', icon: 'tessen', has: ['tessen', 'sai', 'kama'] },
  { id: 'far', name: 'From afar', sign: '弓', icon: 'yumi', has: ['yumi', 'shuriken', 'horoku'] },
];
const GOODS = ['rice', 'bun', 'cake', 'fish', 'mushroom', 'tea', 'flask', 'ginger', 'ward', 'oil', 'carrot', 'comb'], SIGN = { rice: '飯', bun: '飯', cake: '菓', fish: '魚', mushroom: '茸', tea: '茶', flask: '酒', ginger: '薬', ward: '札', oil: '灯', carrot: '馬', comb: '櫛' };
const clamp = (v) => Math.max(0.04, Math.min(1, v)), mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const glyph = (id) => `<svg class="i" aria-hidden="true"><use href="#i-${id}"/></svg>`;

export function createWheel(Q) {
  const { H, U, sound } = Q, P = Q.pack, W = { open: false }; let side = 'arms', slots = [], at = 0, drag = null, geo = null; const leaf = {};
  const shade = el('div'); shade.id = 'wheelshade'; shade.hidden = true;
  const root = el('aside', 'glass panel'); root.id = 'wheel'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Choose what to hold');
  root.innerHTML = `<h2><span class="ttl"><span class="wname">Arms</span><span class="jp" lang="ja">武具</span></span><i class="sprig" aria-hidden="true"></i><button class="ib" data-m="close" type="button" aria-label="Close"><svg class="i"><use href="#i-no"/></svg></button></h2>
    <div class="tabs" role="tablist" aria-label="Arms or belongings"><button type="button" role="tab" data-side="arms">${glyph('katana')}Arms</button><button type="button" role="tab" data-side="goods">${glyph('pack')}Belongings</button></div>
    <div class="wbody"><div class="wring"><svg class="enso" viewBox="0 0 400 400" aria-hidden="true"><defs><filter id="wbrush" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.009 0.014" numOctaves="4" seed="11"/><feDisplacementMap in="SourceGraphic" scale="20"/></filter><filter id="wdry" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.02 0.3" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5 3.1"/><feComposite in2="SourceGraphic" operator="in" result="d"/><feDisplacementMap in="d" scale="9"/></filter></defs>
      <path d="M206 28A172 172 0 1 1 118 48" fill="none" stroke="#18202a" stroke-opacity=".82" stroke-width="17" stroke-linecap="round" filter="url(#wbrush)"/><path d="M212 26A174 174 0 0 1 330 316" fill="none" stroke="#18202a" stroke-opacity=".5" stroke-width="24" filter="url(#wdry)"/></svg>
      <button type="button" class="wmid"><i lang="ja" aria-hidden="true"></i><b></b><small></small></button></div>
    <div class="wcard" aria-live="polite"></div></div>`;
  document.body.append(shade, root);
  const ring = root.querySelector('.wring'), mid = root.querySelector('.wmid'), card = root.querySelector('.wcard'), tabs = [...root.querySelectorAll('[data-side]')];

  const listOf = (k) => { const L = k.has.filter((id) => P.has(id)); for (const f of P.found) if (k.has.includes(f.base)) L.push(f.id); return L; };
  const sel = () => { const s = slots[at]; return s?.list.length ? s.list[Math.min(leaf[s.key] || 0, s.list.length - 1)] : null; };
  function fill() {
    slots = side === 'arms' ? KINDS.map((k) => ({ key: k.id, name: k.name, sign: k.sign, icon: k.icon, list: listOf(k) })) : GOODS.map((id) => ({ key: id, name: P.ITEMS[id].name, sign: SIGN[id], icon: P.ITEMS[id].icon, list: P.count(id) > 0 ? [id] : [] }));
  }
  function layout() {
    const wide = innerWidth >= 720 && innerWidth > innerHeight, n = slots.length, few = n < 8, W0 = wide ? Math.min(430, innerWidth * 0.5) : Math.min(424, innerWidth - 16) - 28, H0 = innerHeight - (wide ? (innerHeight < 480 ? 128 : 200) : 474), size = Math.max(wide ? 210 : 230, Math.min(W0, H0)), S = size * (few ? 0.215 : 0.172), R = (size - S) / 2;
    root.style.setProperty('--S', S.toFixed(1) + 'px'); root.style.setProperty('--D', ((R + S * 0.06) * 2).toFixed(1) + 'px'); geo = { R, S, n };
  }
  function draw() {
    for (const b of ring.querySelectorAll('.wslot')) b.remove(); layout();
    slots.forEach((s, i) => {
      const a = i / slots.length * 6.2832, id = s.list[Math.min(leaf[s.key] || 0, Math.max(0, s.list.length - 1))], have = !!id, b = el('button', 'wslot'), one = have && P.ITEMS[id]; b.type = 'button'; b.dataset.i = i; b.style.transform = `translate(-50%,-50%) translate(${(Math.sin(a) * geo.R).toFixed(1)}px,${(-Math.cos(a) * geo.R).toFixed(1)}px)`;
      const n = side === 'goods' ? P.count(s.key) : s.list.length; b.innerHTML = `<span class="plate">${glyph(have ? one.icon : s.icon)}</span>${have && n > 1 ? `<em>${side === 'goods' ? n : `${Math.min(leaf[s.key] || 0, n - 1) + 1}/${n}`}</em>` : ''}`;
      b.classList.toggle('none', !have); b.classList.toggle('held', side === 'arms' ? s.list.includes(P.wielded()) && id === P.wielded() : have && P.quick === id); b.classList.toggle('on', i === at); b.setAttribute('aria-label', have ? (side === 'arms' ? P.title(id) : `${one.name}, ${n}`) : `${s.name}: none`); if (!have) b.setAttribute('aria-disabled', 'true');
      ring.append(b);
    });
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.side === side))); root.querySelector('.wname').textContent = side === 'arms' ? 'Arms' : 'Belongings'; root.querySelector('h2 .jp').textContent = side === 'arms' ? '武具' : '持物'; read();
  }
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  function read() {
    const s = slots[at], id = sel(); mid.firstChild.textContent = s.sign; ring.querySelectorAll('.wslot').forEach((b, i) => b.classList.toggle('on', i === at));
    if (!id) { mid.children[1].textContent = s.name; mid.children[2].textContent = 'none yet'; card.innerHTML = ''; card.append(el('p', '', side === 'arms' ? 'Won in a duel, found on the fallen, or bought from a smith or the Keeper.' : 'You have none of these.')); return; }
    const arm = side === 'arms', title = arm ? cap(P.title(id)) : P.ITEMS[id].name, mine = arm && id === P.wielded(); mid.children[1].textContent = title; mid.children[2].textContent = arm ? (mine ? 'in your hands' : 'take it up') : P.why(id) ? 'not now' : 'use it';
    card.innerHTML = ''; const head = el('h3'); head.textContent = title; const say = el('p'); say.textContent = arm ? P.describe(id) : P.ITEMS[id].desc; card.append(head, say);
    if (arm) {
      const read1 = (q) => { const t = P.stats(q); return [['Force', clamp((1 + mean(t.add)) / 5)], ['Speed', clamp(0.17 / mean(t.dur) * 1.05)], ['Reach', clamp((t.shot ? 11 : Math.max(...t.reach)) / (t.shot ? 11 : 4.6))], ['Push', clamp(mean(t.kb) / 6.5)]]; }, now = read1(P.wielded()), bars = el('div', 'wbars');
      read1(id).forEach(([name, v], i) => { const row = el('div'); row.innerHTML = `<span>${name}</span><u><i style="width:${(v * 100).toFixed(0)}%"></i>${mine ? '' : `<s style="left:${(now[i][1] * 100).toFixed(0)}%"></s>`}</u>`; bars.append(row); }); card.append(bars);
      if (s.list.length > 1) { const row = el('div', 'wrow'); for (const [d, t, q] of [[-1, '\u2039 Previous', 0], [1, 'Next \u203a', 0]]) { const b = el('button', 'btn'); b.type = 'button'; b.textContent = t; b.onclick = () => turn(d); row.append(b); } card.append(row); }
    } else { const row = el('div', 'wrow'), b = el('button', 'btn'); b.type = 'button'; b.textContent = P.quick === id ? 'On the quick button' : 'Put on the quick button'; b.disabled = P.quick === id; b.onclick = () => { P.quick = id; sound.sfx('ui'); draw(); }; row.append(b); card.append(row); }
  }
  const go = (i) => { i = (i + slots.length) % slots.length; if (i === at) return; at = i; sound.sfx('fanshut'); U.buzz?.(); read(); };
  const turn = (d) => { const s = slots[at]; if (s.list.length < 2) return; leaf[s.key] = ((leaf[s.key] || 0) + d + s.list.length) % s.list.length; sound.sfx('fan'); draw(); };
  function take() {
    const id = sel(); if (!id) { sound.sfx('dull'); return; }
    if (side === 'arms') { if (id !== P.wielded()) P.wield(id); W.shut(true); Q.X.persist(); return; }
    if (P.use(id)) { Q.X.persist(); if (P.count(id) > 0) { fill(); draw(); } else W.shut(true); }
  }
  function show(which) {
    side = which; fill(); const now = side === 'arms' ? P.wielded() : P.quick, i = slots.findIndex((s) => s.list.includes(now)); at = Math.max(0, i); if (side === 'arms' && i >= 0) leaf[slots[i].key] = slots[i].list.indexOf(now); draw();
  }
  W.show = (which = side) => {
    if (W.open || U.dlg || U.paused || Q.mode !== 'adv' || Q.cut > 0 || H.st === 'dead' || Q.air.aloft) return false;
    W.open = U.wheelOpen = true; U.release?.(); root.hidden = shade.hidden = false; root.scrollTop = 0; document.body.classList.add('choosing'); sound.sfx('fan'); show(which); return true;
  };
  W.shut = (quiet) => { if (!W.open) return; W.open = U.wheelOpen = false; drag = null; root.hidden = shade.hidden = true; document.body.classList.remove('choosing'); if (!quiet) sound.sfx('fanshut'); };

  // ---- fingers and the mouse
  const under = (e) => { const b = ring.getBoundingClientRect(), dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height / 2, r = Math.hypot(dx, dy); if (r < geo.R - geo.S * 0.75 || r > geo.R + geo.S * 0.95) return -1; return Math.round((Math.atan2(dx, -dy) / 6.2832 + 1) * geo.n) % geo.n; };
  root.addEventListener('pointerdown', (e) => { sound.ensure(); if (!e.target.closest('.wring') || e.target.closest('.wmid')) return; e.preventDefault(); const i = under(e); if (i < 0) return; drag = { id: e.pointerId, from: i, was: at, moved: false }; go(i); });
  root.addEventListener('pointermove', (e) => { if (!drag) { if (e.pointerType === 'mouse' && e.target.closest('.wring')) { const i = under(e); if (i >= 0) go(i); } return; } if (e.pointerId !== drag.id) return; const i = under(e); if (i >= 0 && i !== at) { drag.moved = true; go(i); } });
  root.addEventListener('pointerup', (e) => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; const i = under(e); if (i >= 0 && i === at && (d.moved || d.was === i || e.pointerType === 'mouse')) take(); });
  root.addEventListener('pointercancel', () => { drag = null; }); root.addEventListener('contextmenu', (e) => e.preventDefault());
  root.addEventListener('click', (e) => { const s = e.target.closest('.wslot'); if (s && e.detail === 0) { if (+s.dataset.i === at) take(); else go(+s.dataset.i); } });      // a controller, or a screen reader
  root.addEventListener('focusin', (e) => { const s = e.target.closest?.('.wslot'); if (s && document.body.classList.contains('padded')) go(+s.dataset.i); });
  shade.addEventListener('pointerdown', () => W.shut()); ring.addEventListener('wheel', (e) => { e.preventDefault(); turn(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  mid.addEventListener('click', take); root.querySelector('[data-m=close]').addEventListener('click', () => W.shut()); tabs.forEach((t) => t.addEventListener('click', () => { if (t.dataset.side !== side) { sound.sfx('fan'); show(t.dataset.side); } }));
  addEventListener('keydown', (e) => {
    if (!W.open) return; const k = e.key.toLowerCase(), press = e.target.closest?.('#wheel button') && document.body.classList.contains('padded'); e.stopImmediatePropagation(); if (press && (k === 'enter' || k === ' ')) return; e.preventDefault();
    if (k === 'escape' || k === 'r') W.shut(); else if (k === 'arrowright' || k === 'd') go(at + 1); else if (k === 'arrowleft' || k === 'a') go(at - 1); else if (k === 'arrowup' || k === 'w') turn(-1); else if (k === 'arrowdown' || k === 's') turn(1); else if (k === 'enter' || k === ' ' || k === 'j') take(); else if (k === 'tab' || k === 'e' || k === 'q') { sound.sfx('fan'); show(side === 'arms' ? 'goods' : 'arms'); } else if (/^[1-9]$/.test(k) && +k <= slots.length) { if (at === +k - 1) take(); else go(+k - 1); }
  }, true);
  addEventListener('resize', () => { if (W.open) draw(); });
  W.sel = sel; W.state = () => ({ side, at, slots: slots.map((s) => [s.key, ...s.list]) }); return W;
}
