// The folding fan (docs/adr/0036). The lesser actions are its blades: Swap, Whistle and the quick item, and the lantern, the bell, the wing and
// the eagle once they are owned (Strike, Guard, Roll, Jump and Kick are always out). It stays shut until wanted, so that the valley is not hidden behind buttons.
// A tap on the fan button opens it, and a tap on a blade does the thing and shuts it. Or the thumb may go down on the button, slide to a blade and lift: one move.
// Every blade is the same sliver of indigo silk between gold ribs, turned about the rivet. js/hud.js owns the buttons and what they do; this lays them out and opens them.
const RAD = Math.PI / 180, STEP = [0, 30, 28, 27, 26.6, 26.4, 25, 23, 21, 19.2], LOOK = [3, 0, 1, 0, 0, 1, 0, 1, 0];

// the silk of one blade, as a picture: w wide, R tall, the rivet at the middle of its foot. v: 0 plain, 1 bamboo leaves, 2 leaves and blossom
function silk(w, R, r0, half, v) {
  const cx = w / 2, n = (x) => +x.toFixed(1), P = (r, t) => `${n(cx + r * Math.sin(t * RAD))} ${n(R - r * Math.cos(t * RAD))}`, ro = R - 1.3, h = half - 0.12, band = r0 + (R - r0) * 0.36;
  const wedge = `M${P(ro, -h)}A${ro} ${ro} 0 0 1 ${P(ro, h)}L${P(r0, h)}A${r0} ${r0} 0 0 0 ${P(r0, -h)}Z`, foot = `M${P(band, -h)}A${n(band)} ${n(band)} 0 0 1 ${P(band, h)}L${P(r0, h)}A${r0} ${r0} 0 0 0 ${P(r0, -h)}Z`;
  const leaf = (x, y, a, l) => `<path transform="translate(${n(x)} ${n(y)}) rotate(${a})" d="M0 0C${n(l * 0.3)} ${n(-l * 0.17)} ${n(l * 0.75)} ${n(-l * 0.13)} ${l} 0C${n(l * 0.75)} ${n(l * 0.09)} ${n(l * 0.3)} ${n(l * 0.12)} 0 0Z"/>`;
  const bloom = (x, y, s) => `<g transform="translate(${n(x)} ${n(y)}) scale(${s})">${[0, 72, 144, 216, 288].map(a => `<path transform="rotate(${a})" d="M0-1.2C-3.2-4.4-3-8.2 0-9.8 3-8.2 3.2-4.4 0-1.2z"/>`).join('')}<circle r="1.6" fill="#b8405f"/></g>`;
  // seigaiha along the foot of the silk: rows of scales that follow the curve, each row over the one behind it
  let sea = ''; for (let row = 2; row >= 0; row--) { const r = r0 + 5 + row * 6.2, da = 16.4 / r / RAD; for (let a = -half - da + (row % 2 ? da / 2 : 0); a < half + da; a += da) sea += `<g transform="translate(${P(r, a)}) rotate(${n(a)})"><circle r="8.4" fill="#141d3a" stroke="none"/><circle r="7.6"/><circle r="5.1"/><circle r="2.6"/></g>`; }
  let art = ''; const top = R - ro + 9;
  if (v) { const d = v === 2 ? -1 : 1, lf = (x, y, a, l) => leaf(cx + d * x * w, top + y, d < 0 ? 180 - a : a, l); art += `<g fill="#dcb562" fill-opacity=".8">${lf(-0.30, 13, 24, 19)}${lf(-0.30, 13, 58, 15)}${lf(-0.33, 9, -10, 14)}${lf(0.04, 4, 36, 12)}</g>`; }
  if (v > 1) { const d = v === 2 ? 1 : -1; art += `<g fill="#f3aab9" fill-opacity=".9">${bloom(cx + d * 11, R - r0 - 17, 0.78)}${bloom(cx + d * 1, R - r0 - 8, 0.5)}</g>`; }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${R}" viewBox="0 0 ${w} ${R}"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#293c6e"/><stop offset=".55" stop-color="#1b2849"/><stop offset="1" stop-color="#111a33"/></linearGradient>`
    + `<linearGradient id="f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient>`
    + `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7d996"/><stop offset=".5" stop-color="#d8a951"/><stop offset="1" stop-color="#a5772c"/></linearGradient><clipPath id="c"><path d="${foot}"/></clipPath></defs>`
    + `<path d="M${n(cx - 3.3)} ${R - r0 - 2}L${n(cx + 3.3)} ${R - r0 - 2}L${n(cx + 2.1)} ${R - 8}L${n(cx - 2.1)} ${R - 8}Z" fill="url(#g)" stroke="#5d4318" stroke-width=".7"/>`
    + `<path d="${wedge}" fill="url(#s)"/><g clip-path="url(#c)" fill="none" stroke="#dcb562" stroke-opacity=".55" stroke-width=".9">${sea}</g>${art}<path d="${wedge}" fill="url(#f)"/><path d="${wedge}" fill="none" stroke="url(#g)" stroke-width="2"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/* sound: js/sound.js;  pick(button): do what a blade does (for a slide that ends on it);  buzz(): a tick in the hand, where the device has one */
export function createFan({ sound, pick, buzz = () => {} }) {
  const fan = document.querySelector('#fan'), pad = document.querySelector('#pad'), knob = document.querySelector('#bfan'), shut = document.querySelector('#fanx');
  const all = [...fan.querySelectorAll('.fb')], F = { open: false, n: 0 }; let geo = null, key = '', idle = 0, hot = null, drag = null;

  F.layout = () => {
    const B = all.filter(b => !b.hidden), n = Math.min(B.length, 9); F.n = n; knob.hidden = !n; if (!n) { if (F.open) F.shut(true); return; }
    const box = pad.getBoundingClientRect(), there = box.left || box.top, ax = there ? box.left : innerWidth - 10, ay = there ? box.top : innerHeight - 18, px = ax - 196, step = STEP[n], span = step * n, base = ay - 112;
    const R = Math.round(Math.max(118, Math.min(n > 7 ? 190 : n > 5 ? 184 : 176, px - 8, base - 70)));
    // the rivet rises until the open fan is clear of every button that stays out
    const out = [...pad.querySelectorAll(':scope > .pb:not([hidden])')].filter(b => b !== knob && b.offsetParent).map(b => { const q = b.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2, q.width / 2 + 5]; });
    const hits = (py) => out.some(([cx, cy, cr]) => { for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, dx = cx + Math.cos(a) * cr - px, dy = py - (cy + Math.sin(a) * cr), r = Math.hypot(dx, dy); if (r > R * 0.47 - 4 && r < R + 4 && Math.abs(Math.atan2(dx, dy)) / RAD < span / 2 + 1) return true; } return false; });
    let lift = 0; while (lift < 150 && hits(base - lift)) lift += 3; const py = base - lift;
    const r0 = Math.round(R * 0.47), half = step / 2 - 0.4, w = Math.ceil(2 * R * Math.sin(half * RAD)) + 4, k = [n, R, lift].join();
    if (k !== key) {
      key = k; const cx = w / 2, P = (r, t) => `${(cx + r * Math.sin(t * RAD)).toFixed(1)}px ${(R - r * Math.cos(t * RAD)).toFixed(1)}px`, pts = [], rib = Math.asin(4.5 / r0) / RAD;
      for (let i = 0; i <= 8; i++) pts.push(P(R, -half + 2 * half * i / 8));
      for (let i = 0; i <= 3; i++) pts.push(P(r0, half - (half - rib) * i / 3));
      pts.push(`${(cx + 3.6).toFixed(1)}px ${R - 6}px`, `${(cx - 3.6).toFixed(1)}px ${R - 6}px`);                                             // (and the rib, down to the rivet)
      for (let i = 0; i <= 3; i++) pts.push(P(r0, -rib - (half - rib) * i / 3));
      const s = fan.style; s.setProperty('--R', R + 'px'); s.setProperty('--w', w + 'px'); s.setProperty('--rl', (r0 + (R - r0) * (n > 6 ? 0.63 : 0.57)).toFixed(1) + 'px'); fan.classList.toggle('many', n > 6); fan.classList.toggle('most', n > 7); s.setProperty('--lift', lift + 'px'); s.setProperty('--clip', `polygon(${pts.join(',')})`);
      s.setProperty('--silk', silk(w, R, r0, half, 0)); s.setProperty('--silk1', silk(w, R, r0, half, 1)); s.setProperty('--silk2', silk(w, R, r0, half, 2)); s.setProperty('--silk3', silk(w, R, r0, half, 3));
    }
    B.forEach((b, i) => { const v = i === n - 1 && n > 2 ? 2 : LOOK[i]; b.style.setProperty('--a', (-span / 2 + step * (i + 0.5)).toFixed(2) + 'deg'); b.style.setProperty('--a0', (-span / 2 - 4).toFixed(2) + 'deg'); b.classList.toggle('v1', v === 1); b.classList.toggle('v2', v === 2); b.classList.toggle('v3', v === 3); });
    geo = { px, py, R, r0, step, span, B };
  };
  // the blade under a point of the screen, if any
  const at = (x, y) => { if (!geo) return null; const dx = x - geo.px, dy = geo.py - y, r = Math.hypot(dx, dy), a = Math.atan2(dx, dy) / RAD + geo.span / 2; return r > geo.r0 - 8 && r < geo.R + 14 && a >= 0 && a < geo.span ? geo.B[Math.floor(a / geo.step)] || null : null; };
  const aim = (b) => { if (b === hot) return; hot?.classList.remove('hot'); hot = b; b?.classList.add('hot'); if (b) wake(); };
  const wake = () => { clearTimeout(idle); idle = setTimeout(() => F.shut(), 6000); };

  F.show = () => { F.layout(); if (!F.n || F.open) return; F.open = true; fan.classList.add('open'); pad.classList.add('fanned'); knob.setAttribute('aria-expanded', 'true'); sound.sfx('fan'); buzz(); wake(); };
  F.shut = (quiet) => { clearTimeout(idle); aim(null); drag = null; if (!F.open) return; F.open = false; fan.classList.remove('open'); pad.classList.remove('fanned'); knob.setAttribute('aria-expanded', 'false'); if (!quiet) sound.sfx('fanshut'); };

  knob.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sound.ensure(); if (F.open) { F.shut(); return; } F.show(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; try { knob.setPointerCapture(e.pointerId); } catch { /* no matter */ } });
  knob.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 16) drag.far = true; aim(drag.far ? at(e.clientX, e.clientY) : null); });
  const lift = (e, done) => { if (!drag || e.pointerId !== drag.id) return; const b = hot, far = drag.far; drag = null; aim(null); if (done && b) { pick(b); buzz(); F.shut(); } else if (far) F.shut(); };      // slid off and let go on nothing: shut again
  knob.addEventListener('pointerup', (e) => lift(e, true)); knob.addEventListener('pointercancel', (e) => lift(e, false));
  knob.addEventListener('click', (e) => { if (e.detail === 0) { if (F.open) F.shut(); else F.show(); } });      // keyboard and assistive activation
  knob.addEventListener('contextmenu', (e) => e.preventDefault());
  for (const b of all) { b.addEventListener('pointerup', () => { buzz(); setTimeout(() => F.shut(), 60); }); b.addEventListener('click', (e) => { if (e.detail === 0) F.shut(); }); }
  shut.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); F.shut(); }); shut.addEventListener('click', (e) => { if (e.detail === 0) F.shut(); });
  addEventListener('pointerdown', (e) => { if (F.open && !pad.contains(e.target)) F.shut(); }, true);      // a touch on the world puts it away
  addEventListener('resize', () => { key = ''; F.layout(); });
  new MutationObserver(() => F.layout()).observe(fan, { attributes: true, attributeFilter: ['hidden'], subtree: true });
  F.at = at; F.layout(); return F;
}

// a tick in the hand. Android has a call for it; an iPhone gives a page none, but a switch that flips does tick, so one is kept out of sight and flipped
export const buzz = (() => {
  let lab = null;
  return () => {
    try {
      globalThis.__rumble?.();
      if (navigator.vibrate) { navigator.vibrate(8); return; }
      if (!lab) { lab = document.createElement('label'); lab.setAttribute('aria-hidden', 'true'); lab.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1; lab.appendChild(i); document.body.appendChild(lab); }
      lab.click();
    } catch { /* no tick: no matter */ }
  };
})();
