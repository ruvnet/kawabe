// are the finest versions fetched, and what does a walk down the street cost
export default async (p, shot) => {
  await p.evaluate(() => { localStorage.setItem('kawabe-wild', JSON.stringify({ seed: 794244, w: {} })); }); await p.reload(); await p.waitForFunction(() => window.__q && window.__k, null, { timeout: 120000 }); await p.waitForTimeout(2000);
  await p.evaluate(async () => { const q = window.__q; await q.bodyReady; q.story.T.step = 's0'; q.spawnT = 1e9; window.__quality.choose(+(localStorage.getItem('kawabe-gfx')), 0.5); window.__k.S.speed = 0; const C = q.city, [x, z] = C.at(0, 60); q.place(x, z, C.turn + Math.PI); });
  await p.waitForFunction(() => window.__q.city.ready(), null, { timeout: 200000 }); for (let k = 0; k < 10; k++) { await p.waitForTimeout(4000); console.log('T:', JSON.stringify(await p.evaluate(() => { const P = window.__q.X.R.props; return { lvl: window.__q.X.level?.(), half: P.half, busy: P.busy, near: [...P.models].map(([n, m]) => n + (m.lv[0] ? '*' : m.asked ? '?' : '')).join(' '), st: P.stats, s: window.__q.city.stats().models }; }))); }
};
