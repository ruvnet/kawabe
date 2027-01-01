import { live, apart } from './village.mjs';
const t = Date.now(), r = await live({ seed: +process.argv[2] || 1, years: +process.argv[3] || 300, rules: process.argv[4] ? JSON.parse(process.argv[4]) : undefined });
for (const q of r.rows) console.log(JSON.stringify(q)); console.log((Date.now() - t) / 1000, 's'); console.log(r.log.filter(l => /feud|last who|hit upon|found again|stone|song|Famine|War:|Peace/.test(l)).slice(-40).join('\n'));
for (const e of r.tales.E.ev.slice(-14)) console.log(e.st, e.y, e.t, '|', e.v.map((_, i) => r.tales.gist(e, i)).join(' || '));
