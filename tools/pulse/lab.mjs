// Listens to the game's instruments without a browser: renders notes through Pulse's engine exactly as the game does
// (js/pulse.js), and writes them out to be measured and looked at.   node tools/pulse/lab.mjs <out dir> [inst:midi,...]
// Each note is written as raw 32-bit floats (<name>.f32, 32 kHz mono); index.json lists them. tools/pulse/see.py draws them.
import fs from 'fs';
import { createEngine, note, PATCH, SR, hz } from '../../js/pulse.js';
const [, , out = '/home/claude/w/pulse/out', list = ''] = process.argv, here = new URL('../../audio/pulse-voice.wasm', import.meta.url);
const E = await createEngine(fs.readFileSync(here)); fs.mkdirSync(out, { recursive: true });
if (process.env.TRY) for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(process.env.TRY, 'utf8')))) PATCH[k] = { ...(PATCH[v.like || k] || {}), ...v };      // other patches to try, from a file: { name: { like, len, L, S } }
const want = list ? list.split(',').map(s => s.split(':')).map(([i, m]) => [i, +m]) : [['koto', 57], ['koto', 62], ['koto', 69], ['koto', 74], ['shamisen', 50], ['shamisen', 62], ['shamisen', 69], ['shakuhachi', 62], ['shakuhachi', 69], ['shakuhachi', 74], ['taiko', 36], ['taiko', 37], ['taiko', 38], ['taiko', 40], ['taiko', 42], ['bell', 36]];
const index = [];
for (const [inst, midi] of want) {
  const t0 = performance.now(), a = note(E, inst, midi), ms = performance.now() - t0, name = `${inst}-${midi}`; fs.writeFileSync(`${out}/${name}.f32`, Buffer.from(a.buffer));
  index.push({ name, inst, midi, hz: +hz(midi).toFixed(2), secs: +(a.length / SR).toFixed(2), ms: +ms.toFixed(1), drum: !!PATCH[inst].S });
}
fs.writeFileSync(`${out}/index.json`, JSON.stringify({ sr: SR, notes: index }));
console.log(index.map(n => `${n.name.padEnd(14)} ${String(n.secs).padStart(5)} s  made in ${String(n.ms).padStart(6)} ms`).join('\n')); console.log('engine calls', E.made, 'in', E.ms.toFixed(0), 'ms');
