// The character's portrait: a selfie (or any picture from the device), or a photograph of the character as the game draws it. It is cut square, made small and
// kept in this browser only; nothing here sends it anywhere, and it is never made into the figure's face.
const KEY = 'kawabe-portrait', SIZE = 192;
let now = ''; try { const v = localStorage.getItem(KEY) || ''; if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)) now = v; } catch { /* none, then */ }
let said = '';

// the square to cut: side s about (cx, cy), all in the picture's own pixels, moved in from the edges
export function square(w, h, cx = w / 2, cy = h / 2, s = Math.min(w, h)) { s = Math.max(8, Math.min(s, w, h)); return [Math.max(0, Math.min(w - s, cx - s / 2)), Math.max(0, Math.min(h - s, cy - s / 2)), s]; }

function keep(src, box) {
  const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'); g.drawImage(src, box[0], box[1], box[2], box[2], 0, 0, SIZE, SIZE);
  now = c.toDataURL('image/jpeg', 0.86); said = '';
  try { localStorage.setItem(KEY, now); } catch { said = 'There is no room to keep it: it will last until you leave.'; }
}

export const portraitRow = () => `<div class="opt" id="facerow"><b>Portrait</b><div class="facepick">${now ? `<img class="face big" src="${now}" alt="Your portrait">` : '<span class="face big none" aria-hidden="true"></span>'}<div class="picks"><label class="btn">Take a selfie<input type="file" id="selfie" accept="image/*" capture="user" hidden></label><label class="btn">Choose a picture<input type="file" id="facefile" accept="image/*" hidden></label><button type="button" class="btn" data-face="game">Photograph my character</button>${now ? '<button type="button" class="btn" data-face="off">Remove</button>' : ''}</div></div><p class="dim">${said || 'Kept on this device only.'}</p></div>`;

function show() {
  const hud = document.querySelector('#myface'); if (hud) { hud.hidden = !now; if (now) hud.src = now; else hud.removeAttribute('src'); }
  const row = document.querySelector('#facerow'); if (row) row.outerHTML = portraitRow();
}

export async function fromFile(file) {
  try { const b = await createImageBitmap(file); const s = Math.min(b.width, b.height); keep(b, square(b.width, b.height, b.width / 2, b.height > b.width ? s / 2 + (b.height - s) * 0.35 : b.height / 2, s)); b.close?.(); }      /* (a tall picture is cut a little above the middle, where a face is) */
  catch { said = 'That picture could not be opened.'; }
  show();
}

// shot(): the game's own picture and where the character's head is in it, as parts of its width and height
export async function fromGame(shot) {
  try { const at = await shot(), img = new Image(); img.src = at.url; await img.decode(); keep(img, square(img.width, img.height, at.x * img.width, at.y * img.height, at.side * img.height)); }
  catch { said = 'The photograph did not come out. Try again.'; }
  show();
}

export function initPortrait(shot) {
  show();
  document.addEventListener('change', (e) => { if (e.target.id !== 'selfie' && e.target.id !== 'facefile') return; const f = e.target.files?.[0]; e.target.value = ''; if (f) fromFile(f); });
  document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-face]'); if (!b) return; if (b.dataset.face === 'game') fromGame(shot); else { now = ''; said = ''; try { localStorage.removeItem(KEY); } catch { /* gone anyway */ } show(); } });
}
