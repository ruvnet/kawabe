// The frame this page runs in shows only pictures and fonts that the page has loaded for itself (data: and blob: addresses). One that the markup or the style sheet
// names by its file is refused, silently. So everything the interface shows from ui/ is fetched here and handed over as a data: address (the kind the style sheet's own brush strokes already use, and are seen to work);
// js/bootname.js does the same for the loading prints, and adds the fonts from their bytes. (docs/adr/0036)
import { fetchAgain } from './again.js';
const got = new Map();
/* the address of ui/<name>.webp once it has been fetched (kept; asked for again if it failed) */
const asData = (buf) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(new Blob([buf], { type: 'image/webp' })); });
export const pic = (name) => { let p = got.get(name); if (!p) { p = fetchAgain(`./ui/${name}.webp`).then(r => { if (!r.ok) throw new Error(`ui/${name}: ${r.status}`); return r.arrayBuffer(); }).then(asData); p.catch(() => got.delete(name)); got.set(name, p); } return p; };
/* fill in every <img data-pic="name"> under root that has not been filled in yet */
export const pics = (root = document) => { for (const im of root.querySelectorAll('img[data-pic]:not([data-got])')) { im.dataset.got = '1'; pic(im.dataset.pic).then(u => { im.src = u; }, () => { delete im.dataset.got; }); } };
/* a picture for the style sheet to use: sets the custom property to url(...) on the page (or on el) */
export const paint = (prop, name, el = document.documentElement) => pic(name).then(u => { el.style.setProperty(prop, `url("${u}")`); }, () => {});
