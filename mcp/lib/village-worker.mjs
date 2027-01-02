// One village lived through without a picture (tools/generations/village.mjs), in a process of its own.   node village-worker.mjs '{"seed":1,"gens":20,"years":600,"arm":"full","land":"home"}'
import { live, LANDS, ARMS } from '../../tools/generations/village.mjs';
const o = JSON.parse(process.argv[2]), r = await live({ seed: o.seed, gens: o.gens, years: o.years, rules: ARMS[o.arm], ...LANDS[o.land] });
process.stdout.write('\n@@' + JSON.stringify({ keys: Object.keys(r), empty: r.empty, rows: r.rows, culture: r.culture, log: r.log?.slice(-40) }) + '\n'); process.exit(0);
