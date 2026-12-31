export default async (p, shot) => {
  await p.waitForTimeout(2500);
  await p.evaluate(() => localStorage.setItem('kawabe-wild', JSON.stringify({ seed: 794244, w: {} }))); await p.reload(); await p.waitForTimeout(6000); await p.waitForFunction(() => window.__q && window.__k, null, { timeout: 120000 });
  const L = await p.evaluate(async () => {
    const q = window.__q; await q.bodyReady; q.story.T.step = 's0'; q.spawnT = 1e9; q.story.skip?.(); q.U.dlg = null; window.__quality.choose(2, 1); document.querySelector('#dlg').hidden = true; document.body.classList.remove('talk');
    const B = q.X.beyond, by = {}; let n = 0, cells = 0; const t0 = performance.now(); for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { cells++; const c = B.commAt(i, j); if (c) { n++; (by[c.kind] ||= []).push([c.x | 0, c.z | 0, +c.y.toFixed(1), c.turn, c.name]); } }
    const ms = performance.now() - t0; for (const k in by) by[k].sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1])); return { n, cells, ms, by };
  });
  console.log(L.n, 'of', L.cells, 'cells', L.ms | 0, 'ms'); for (const k in L.by) console.log(k, L.by[k].length, JSON.stringify(L.by[k][0]));
  const only = (process.env.KINDS || Object.keys(L.by).join(',')).split(',');
  for (const k of only) { const c = L.by[k]?.[0]; if (!c) { console.log('none', k); continue; }
    await p.evaluate((c) => { const q = window.__q, a = c[3] * Math.PI / 2, s = Math.sin(a), co = Math.cos(a); q.U.dlg = null; q.place(c[0] + s * 24, c[1] + co * 24, a + Math.PI); window.__camHold = true; const m = window.__k.cam; m.yaw = a + 0.25; m.pitch = 0.42; m.dist = 34; m.tx = c[0] + s * 4; m.tz = c[1] + co * 4; m.ty = c[2] + 1; window.__k.S.t = window.__k.S.t; }, c);
    await p.waitForTimeout(9000); await p.evaluate(() => { document.querySelector('#hud').style.opacity = 0; }); await shot('comm-' + k); }
};
