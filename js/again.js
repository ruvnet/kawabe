// The way to a phone is not always clear: a file that does not arrive is asked for again, a few times, a little later each time, before anybody is told (docs/adr/0021).
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), PAUSE = [600, 1500, 3500, 7000, 12000];
export async function again(ask) { for (let k = 0; ; k++) { try { return await ask(k); } catch (e) { if (k >= PAUSE.length) throw e; await wait(PAUSE[k] * (0.8 + Math.random() * 0.4)); } } }
export const fetchAgain = (url, opts) => again(async (k) => { const r = await fetch(url, k ? { ...opts, cache: 'reload' } : opts); if (!r.ok) throw new Error(`${String(url).split('/').pop()}: HTTP ${r.status}`); return r; });
// a module that failed to arrive may be remembered as failed under its own name, so it is asked for under another
export const importAgain = (href) => again((k) => import(k ? `${href}?again=${k}` : href));
