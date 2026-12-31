// The loading card: what is on screen while a valley is made ready, and again on the road between valleys.
// Its markup and its motion are in index.html (everything there moves by transform or opacity, so it keeps moving while this
// page is busy building); this module moves the bar, names the stage, turns the tips over and takes the card away.
import { lettering } from './kanji.js';
export function createLoading() {
  const $ = (s) => document.querySelector(s), root = $('#boot'), bar = $('#bootbar'), msg = $('#bootmsg'), pct = $('#bootpct'), tipEl = $('#boottip span');
  const tips = ($('#boottip')?.dataset.tips || '').split('|').filter(Boolean);
  const jp = $('#bootjp'); if (jp && !jp.textContent) jp.textContent = lettering($('#bootname')?.textContent);      // (a far valley's name, in its own letters)
  let timer = 0, at = Math.max(0, tips.indexOf(tipEl?.textContent || ''));
  const turn = () => { if (!tipEl || tips.length < 2) return; at = (at + 1 + Math.floor(Math.random() * (tips.length - 1))) % tips.length; tipEl.classList.add('out'); setTimeout(() => { tipEl.textContent = tips[at]; tipEl.classList.remove('out'); }, 280); };
  const tipsOn = (on) => { clearInterval(timer); timer = on ? setInterval(turn, 4600) : 0; };
  const L = { log: [], t0: performance.now(), up: true };
  // How far along (0 to 1), and what is being done. The bar does not jump to p and wait: it is sent gliding towards `to` (where this
  // piece of work should end) over about `ms`, and the browser carries that glide on by itself while the page is too busy to draw.
  L.step = (p, text, to = p, ms = 500) => {
    if (!root) return; root.classList.add('live'); root.style.setProperty('--pt', Math.round(ms) + 'ms'); root.style.setProperty('--p', Math.max(0.03, Math.min(1, to)).toFixed(3)); if (text) msg.textContent = text;
    const n = Math.round(p * 100); pct.textContent = n + '%'; bar.setAttribute('aria-valuenow', String(n)); L.log.push([text || '', Math.round(performance.now() - L.t0)]);
  };
  // the same, and then a breath for the browser to draw it before the next piece of work begins (a hidden tab draws nothing: it is not waited for)
  L.waited = 0;
  L.stage = (p, text, to, ms) => { L.step(p, text, to, ms); const t = performance.now(); return new Promise((res) => { let done = false; const fin = () => { if (!done) { done = true; L.waited += performance.now() - t; res(); } }; requestAnimationFrame(() => setTimeout(fin, 0)); setTimeout(fin, 140); }); };
  L.fail = (html) => { if (!root) return; tipsOn(false); root.classList.remove('wait'); root.classList.add('fail'); msg.innerHTML = html; };
  L.done = () => { if (!root || !L.up) return; L.up = false; L.step(1, 'The valley is open.', 1, 220); tipsOn(false); setTimeout(() => root.classList.add('gone'), 90); };
  // brought back up for a journey. o: { title, kick, msg, wait: the bar only paces (how long is not known) }
  L.show = (o = {}) => {
    if (!root) return; L.up = true; $('#bootname').textContent = o.title || ''; $('#bootkick').textContent = o.kick || ''; msg.textContent = o.msg || ''; if (jp) jp.textContent = lettering(o.title); if (o.print) window.kawabeShowPrint?.(o.print);
    root.classList.remove('gone', 'fail'); root.classList.toggle('wait', !!o.wait); if (!o.wait) L.step(o.p ?? 0.03, o.msg, 0.06, 1200); turn(); tipsOn(true);
  };
  L.hide = () => { if (!root) return; L.up = false; tipsOn(false); root.classList.add('gone'); };
  tipsOn(true);
  return L;
}
