// The small voice, away from the page, so that no frame ever waits for a word (js/voice.js speaks to it).
import { createLM } from './lm.js';
let lm = null, now = 0; const say = (m) => postMessage(m), get = async (n) => { const r = await fetch(new URL(n, import.meta.url)); if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.arrayBuffer(); };
onmessage = async ({ data: m }) => {
  if (m.load) { try { lm = await createLM(get, (k) => say({ part: k })); say({ ready: true }); } catch (e) { say({ bad: String(e && e.message || e) }); } return; }
  if (m.stop) { now++; lm?.drop(); return; } if (!m.ask || !lm) return;
  const id = ++now, t0 = performance.now(); lm.drop(); lm.start(m.ask, m.o); let first = 0;
  const turn = () => { if (id !== now) return; const r = lm.go(40); if (r.text && !first) first = performance.now() - t0; say({ id: m.id, text: r.text, done: r.done, whole: r.whole, n: r.n, ms: performance.now() - t0, first }); if (!r.done) setTimeout(turn, 0); }; turn();      // (between turns it listens: somebody may have walked away)
};
