// node tools/generations/run.mjs <out.jsonl> <first seed> <how many> [land] [arm,arm]. Lives every arm through fifty generations from the same starts, and writes one line for each village.
import { live, LANDS, ARMS } from './village.mjs';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
const [out, from, n, land = 'home', arms] = process.argv.slice(2), had = new Set(existsSync(out) ? readFileSync(out, 'utf8').split('\n').filter(Boolean).map(l => { const q = JSON.parse(l); return q.land + q.arm + q.seed; }) : []);
for (let s = +from; s < +from + +n; s++) for (const arm of arms ? arms.split(',') : Object.keys(ARMS)) { if (had.has(land + arm + s)) continue; const t = Date.now(), r = await live({ seed: s, gens: 50, years: 1400, rules: ARMS[arm], ...LANDS[land] }); appendFileSync(out, JSON.stringify({ land, arm, seed: s, sec: (Date.now() - t) / 1000, empty: r.empty, rows: r.rows, culture: r.culture }) + '\n'); }
