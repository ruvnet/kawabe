// A USB or Bluetooth game controller (the browser's Gamepad API, "standard" layout), and the full-screen button. In the valley the sticks walk and look and the
// buttons do what keys do; with a panel or a choice open, the cross or the left stick moves between its buttons, A presses and B shuts.
const HELD = { 0: 'a', 7: 'a', 3: 'jump', 4: 'g' };
const PRESS = { 1: 'b', 2: 'k', 5: 'wheel', 6: 'q', 10: 'eagle', 11: 'wing', 12: 'l', 13: 'hook', 14: 'h', 15: 'n' };
const DEAD = 0.18;
export const stick = (x = 0, y = 0) => { const d = Math.hypot(x, y); if (d < DEAD) return [0, 0]; const k = Math.min(1, (d - DEAD) / (0.95 - DEAD)) / d; return [x * k, y * k]; };

// The button that lies nearest in the direction asked for.
export function nearest(from, boxes, dx, dy) {
  let best = -1, cost = Infinity; const cx = from.x + from.width / 2, cy = from.y + from.height / 2;
  boxes.forEach((b, i) => { const x = b.x + b.width / 2 - cx, y = b.y + b.height / 2 - cy, along = x * dx + y * dy, off = Math.abs(x * dy - y * dx); if (along > 4 && along + off * 2.2 < cost) { cost = along + off * 2.2; best = i; } });
  return best;
}

export function createPad(U, press, nav = globalThis.navigator) {
  const was = [], $ = (s) => document.querySelector(s); let last = 0, held = 0, going = false;
  const active = () => [...(nav.getGamepads?.() || [])].find(p => p && p.connected);
  const open = () => [...document.querySelectorAll('.panel:not([hidden])')].pop() || (U.dlg ? $('#dlg') : U.wheelOpen ? $('#wheel') : null);
  const things = (root) => [...root.querySelectorAll('button, summary, input, [role=tab]')].filter(e => !e.disabled && e.offsetParent && e.getClientRects().length);
  const key = (k) => dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  function move(root, dx, dy) {
    const L = things(root); if (!L.length) return; const at = L.indexOf(document.activeElement);
    const i = at < 0 ? 0 : nearest(L[at].getBoundingClientRect(), L.map(e => e.getBoundingClientRect()), dx, dy);
    if (i >= 0) { L[i].focus(); L[i].scrollIntoView({ block: 'nearest' }); } else root.scrollBy?.(0, dy * 160);
  }
  function step(now) {
    const p = active(); if (!p) { going = false; U.pad = null; document.body.classList.remove('padded'); return; }
    requestAnimationFrame(step); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (!U.active) return;
    const down = p.buttons.map(b => b.pressed || b.value > 0.5), hit = (i) => down[i] && !was[i], rose = (i) => !down[i] && was[i];
    const [lx, ly] = stick(p.axes[0], p.axes[1]), [rx, ry] = stick(p.axes[2], p.axes[3]), root = open();
    if (hit(9)) U.menu(!U.menuOpen); if (hit(8)) press('journal');
    if (root) {
      U.pad = null;
      const way = down[12] || ly < -0.6 ? [0, -1] : down[13] || ly > 0.6 ? [0, 1] : down[14] || lx < -0.6 ? [-1, 0] : down[15] || lx > 0.6 ? [1, 0] : null;
      if (!way) held = 0; else if (now >= held) { held = now + (held ? 140 : 360); move(root, ...way); }
      if (hit(0)) { const e = document.activeElement; if (e && root.contains(e) && e !== root) e.click(); else if (root.id === 'dlg') root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); else move(root, 0, 1); }
      if (hit(1)) { const x = root.querySelector('[data-m=close]'); if (x) x.click(); else key('Escape'); }
      if (Math.abs(ry) > 0) root.scrollBy?.(0, ry * 900 * dt);
    } else {
      held = 0; U.pad = lx || ly ? [lx, -ly] : null; U.lookDX += rx * 950 * dt; U.lookDY += ry * 520 * dt;
      for (const i in HELD) { const a = HELD[i], k = a === 'jump' ? 'j' : a; if (hit(+i)) { U.held[k] = true; if (a !== 'g') press(a === 'jump' && document.body.classList.contains('aloft') ? 'a' : a); } if (rose(+i)) U.held[k] = false; }
      for (const i in PRESS) { const a = PRESS[i], held = a === 'k' || a === 'b' || a === 'hook'; if (hit(+i)) { if (held) U.held[a] = true; press(a); } if (held && rose(+i)) U.held[a] = false; }
    }
    for (let i = 0; i < down.length; i++) was[i] = down[i];
  }
  function start() { if (going || !active()) return; going = true; document.body.classList.add('padded'); U.sound?.ensure?.(); requestAnimationFrame(step); }
  addEventListener('gamepadconnected', () => { start(); say(); }); addEventListener('gamepaddisconnected', () => { U.held.a = U.held.g = U.held.j = U.held.k = U.held.b = false; say(); });
  globalThis.__rumble = () => { try { active()?.vibrationActuator?.playEffect('dual-rumble', { duration: 70, strongMagnitude: 0.5, weakMagnitude: 0.3 })?.catch?.(() => {}); } catch { /* a controller with no motor */ } };
  function say() { const e = $('#m-pad'); if (e) e.textContent = active() ? 'Connected' : 'None'; }
  const full = $('[data-full]');
  // in the Windows app the window itself is made full (F11, or the button); in a browser, the page asks for the screen
  const win = globalThis.__TAURI__?.window?.getCurrentWindow?.(), flip = () => { if (win) win.isFullscreen().then(f => win.setFullscreen(!f)).catch(() => {}); else (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch?.(() => {}); };
  if (full) { full.hidden = !(win || document.fullscreenEnabled); full.onclick = flip; }
  if (win) addEventListener('keydown', (e) => { if (e.key === 'F11') { e.preventDefault(); flip(); } });
  say(); start();
  return { step, start };
}
