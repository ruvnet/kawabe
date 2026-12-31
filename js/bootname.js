// The loading card names the valley that is being loaded: Kawabe, or a valley beyond the pass (js/lands.js) by its own name,
// and shows one of its tips. A plain script, run as the page is read, so the card is right before anything else has loaded.
// which print goes with a place: a far valley by what grows there, Kawabe by its season (docs/adr/0036)
window.kawabePrint = function (biome, season) { return biome === 'bamboo' ? 'bamboo' : biome === 'ginkgo' ? 'gold' : biome === 'birch' ? 'frost' : biome === 'cedar' ? (season === 'winter' ? 'frost' : 'bamboo') : biome === 'maple' ? (season === 'winter' ? 'frost' : 'maple') : season === 'autumn' ? 'maple' : season === 'winter' ? 'frost' : 'wave'; };
// the season it is in the valley now, kept so that the next loading card can show it
window.kawabeSeason = function (season) { try { var id = localStorage.getItem('kawabe-land') || 'home', m = JSON.parse(localStorage.getItem('kawabe-seasons') || '{}'); if (m[id] !== season) { m[id] = season; localStorage.setItem('kawabe-seasons', JSON.stringify(m)); } } catch (e) { /* not kept: the card shows spring */ } };
window.kawabePrintOf = function (land) { var s = {}; try { s = JSON.parse(localStorage.getItem('kawabe-seasons') || '{}'); } catch (e) { s = {}; } return window.kawabePrint(land ? land.biome : '', land ? s[land.id] || land.season : s.home); };
// The lettering. The frame the game runs in refuses a font or a picture that the page names by its file, so each is fetched here and handed over as bytes;
// until one arrives, and if it never does, the device's own serif stands in.
window.kawabeFonts = (function () {
  if (!window.FontFace || !window.fetch) return Promise.resolve();
  var F = [['Kawabe Serif', 'crimson-600', { weight: '500 900', style: 'normal' }], ['Kawabe Serif', 'crimson-400', { weight: '400', style: 'normal' }], ['Kawabe Mincho', 'mincho-600', { weight: '400 900', style: 'normal', unicodeRange: 'U+3040-309F, U+4E00-9FFF' }], ['Kawabe Serif', 'crimson-400i', { weight: '400', style: 'italic' }]];
  function one(f, again) { return fetch('ui/fonts/' + f[1] + '.woff2').then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(function (buf) { var face = new FontFace(f[0], buf, f[2]); return face.load().then(function () { document.fonts.add(face); }); }).catch(function () { if (!again) return new Promise(function (res) { setTimeout(res, 2500); }).then(function () { return one(f, true); }); }); }
  return Promise.all(F.map(function (f) { return one(f); }));
})();
window.kawabeShowPrint = function (name) {
  var b = document.getElementById('boot'); if (!b) return; b.className = b.className.replace(/\bpr-\w+/g, '').trim() + ' pr-' + name;
  // the frame shows only pictures the page has loaded itself, so each print is fetched and set as a data: address; the two at the sides only where the screen is wide enough to show them
  var rest = name === 'bamboo' ? ['wave', 'maple'] : name === 'wave' ? ['maple', 'bamboo'] : ['bamboo', 'wave'], wide = !window.matchMedia || window.matchMedia('(min-aspect-ratio: 62/100)').matches, kept = window.kawabePrints || (window.kawabePrints = {});
  function set(prop, n, again) { (kept[n] || (kept[n] = fetch('ui/print-' + n + '.webp').then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(function (x) { return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { rej(fr.error); }; fr.readAsDataURL(new Blob([x], { type: 'image/webp' })); }); }))).then(function (u) { b.style.setProperty(prop, 'url("' + u + '")'); }, function () { delete kept[n]; if (!again) setTimeout(function () { set(prop, n, true); }, 1500); }); }
  set('--pc', name); if (wide) { set('--pl', rest[0]); set('--pr', rest[1]); }
  if (window.matchMedia && window.matchMedia('(min-aspect-ratio: 148/100)').matches) { var more = ['frost', 'gold', 'maple', 'wave', 'bamboo'].filter(function (n) { return n !== name && n !== rest[0] && n !== rest[1]; }); set('--pl2', more[0]); set('--pr2', more[1]); }      // a desk has room for all five
  if (!window.kawabePrintNow) window.addEventListener('resize', function () { window.kawabeShowPrint(window.kawabePrintNow); });      // a phone turned on its side has room for the other two
  window.kawabePrintNow = name;
};
try {
  var tipBox = document.getElementById('boottip'), tips = (tipBox.getAttribute('data-tips') || '').split('|');
  if (tips.length > 1) tipBox.querySelector('span').textContent = tips[Math.floor(Math.random() * tips.length)];
  var id = localStorage.getItem('kawabe-land'), land = id && JSON.parse(localStorage.getItem('kawabe-lands') || '{}')[id], seasons = JSON.parse(localStorage.getItem('kawabe-seasons') || '{}');
  if (land && land.geo && typeof land.name === 'string') { document.getElementById('bootname').textContent = land.name; document.getElementById('bootjp').textContent = typeof land.kanji === 'string' ? land.kanji.slice(0, 8) : ''; document.getElementById('bootkick').textContent = ({ maple: 'A valley of maples', ginkgo: 'A valley of ginkgos', cedar: 'A valley of cedars', birch: 'A valley of birches', bamboo: 'A valley of bamboo' }[land.biome] || 'A valley') + ' beyond the pass'; window.kawabeShowPrint(window.kawabePrint(land.biome, seasons[id] || land.season)); }
  else window.kawabeShowPrint(window.kawabePrint('', seasons.home));
} catch (e) { /* storage is not to be had: the card stays as written */ }

// Getting from one valley to the next (docs/adr/0020). Every valley is a fresh start of this page, and what tells it which one to be is in the browser's store by the time kawabeGo is called.
// A reload is asked for first. In an app's own web view it is sometimes simply not done, and the old page sits there under the card for good. So: after five seconds it is asked for in
// another way, and a button appears; after eleven, or when the button is pressed, the game is opened in a frame that fills this page, which needs nobody's leave. That frame asks its host for the next one.
(function () {
  var el = function (id) { return document.getElementById(id); }, here = function () { return location.href.split('#')[0]; }, going = false, frame = null, host = null, stopped = false;
  try { if (parent !== window && typeof parent.kawabeInside === 'function') { host = parent; if (parent.claude) Object.defineProperty(window, 'claude', { value: parent.claude, configurable: true, writable: true }); } } catch (e) { host = null; }
  function stop() { if (stopped) return; stopped = true; try { window.kawabeStop && window.kawabeStop(); } catch (e) { /* it is leaving either way */ } }
  function offer(text, act) { var b = el('bootgo'); if (!b) return; b.textContent = text; b.hidden = false; b.onclick = function () { b.hidden = true; act(); }; }
  function say(text) { var m = el('bootmsg'); if (m) m.textContent = text; }
  function inside() {
    stop(); if (frame) frame.remove(); var f = frame = document.createElement('iframe'); f.id = 'kawabe-frame'; f.title = 'Kawabe'; f.setAttribute('allow', 'autoplay; fullscreen'); f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#121c18'; f.src = here(); document.body.appendChild(f);
    var tries = 0, look = setInterval(function () {
      if (f !== frame) return clearInterval(look); var ok = false; try { ok = typeof f.contentWindow.kawabeGo === 'function' && !!f.contentWindow.document.getElementById('boot'); } catch (e) { ok = false; }
      if (ok) { clearInterval(look); el('boot').style.display = 'none'; el('hud') && (el('hud').style.display = 'none'); try { f.contentWindow.focus(); } catch (e) { /* no matter */ } }
      else if (++tries > 40) { clearInterval(look); f.remove(); frame = null; say('This app will not open the next valley by itself. You have not lost anything: close the game, open it again, and you will arrive.'); offer('Try once more', function () { again(); }); }
    }, 300);
  }
  function again() { try { if (!window.__noReload) location.reload(); } catch (e) { /* the next way, then */ } setTimeout(inside, 4000); }
  window.kawabeInside = inside;
  window.kawabeGo = function () {
    if (going) return; going = true; stop();
    if (host) { setTimeout(function () { host.kawabeInside(); }, 0); return; }
    try { if (!window.__noReload) location.reload(); } catch (e) { /* the next way, then */ }
    setTimeout(function () { offer('Go on', inside); try { if (!window.__noReload) location.replace(here()); } catch (e) { /* the next way, then */ } }, 5000); setTimeout(function () { if (!frame) { var b = el('bootgo'); if (b) b.hidden = true; inside(); } }, 11000);
  };
  // a piece of the game that was lost on the way stops all of it, and cannot be asked for by itself: twice, a little later each time, the page asks for everything again
  addEventListener('error', function (e) {
    var t = e.target; if (!t || t.tagName !== 'SCRIPT' || !/main\.js/.test(t.src) || going) return; var n = 0, at = 0;
    try { n = +sessionStorage.getItem('kawabe-lost') || 0; at = +sessionStorage.getItem('kawabe-lost-at') || 0; if (Date.now() - at > 120000) n = 0; sessionStorage.setItem('kawabe-lost', n + 1); sessionStorage.setItem('kawabe-lost-at', Date.now()); } catch (x) { n = 9; }
    if (n < 2) setTimeout(function () { try { location.reload(); } catch (x) { /* the button, then */ } }, 900 + n * 2500); setTimeout(function () { offer('Part of the game did not arrive. Try again', window.kawabeGo); }, n < 2 ? 7000 : 0);
  }, true);
  // and while a valley is being made ready: if the card has said the same thing for twenty seconds, there is a way out of it
  var last = '', since = Date.now();
  setInterval(function () {
    var b = el('boot'); if (!b || going) return; var c = b.classList, now = c.contains('gone') || c.contains('fail') || c.contains('wait') || document.hidden ? Math.random() : el('bootmsg').textContent + el('bootpct').textContent;
    if (now !== last) { last = now; since = Date.now(); if (typeof now === 'string') { var g = el('bootgo'); if (g && !g.hidden) g.hidden = true; } } else if (Date.now() - since > 20000 && el('bootgo').hidden) offer('Taking too long? Start again', window.kawabeGo);
  }, 1000);
})();
