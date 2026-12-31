// The line where new land joins old: the gorge out of the valley, at the highest level, before and after
export default async (p, shot) => {
  const T = process.env.TAG || 'n';
  await p.waitForFunction(() => window.__q && window.__k, null, { timeout: 120000 });
  await p.evaluate(() => localStorage.setItem('kawabe-wild', JSON.stringify({ seed: 794244, w: {} }))); await p.reload(); await p.waitForTimeout(5000); await p.waitForFunction(() => window.__q && window.__k, null, { timeout: 120000 });
  const spots = await p.evaluate(async () => {
    const q = window.__q, k = window.__k; await q.bodyReady; q.story.T.step = 's0'; q.spawnT = 1e9; q.story.skip?.(); q.U.dlg = null; window.__quality.choose(3, 1); document.querySelector('#dlg').hidden = true; document.body.classList.remove('talk');
    const h = q.X.groundY, out = []; for (let x = -140; x <= 260; x += 4) for (let z = -140; z <= 260; z += 4) { if (x > -34 && x < 154 && z > -34 && z < 154) continue; const y = h(x, z); if (y > 6 || y < 0 || !q.heroStand(x, z)) continue; const a = h(x - 13, z), b = h(x + 13, z), c = h(x, z - 13), d = h(x, z + 13); const s = Math.max(Math.min(a, b), Math.min(c, d)) - y; if (s > 5) out.push([x, z, +s.toFixed(1), Math.min(a, b) > Math.min(c, d) ? Math.PI : Math.PI / 2]); }
    out.sort((a, b) => b[2] - a[2]); const keep = []; for (const s of out) if (!keep.some(t => Math.hypot(t[0] - s[0], t[1] - s[1]) < 60)) keep.push(s); return keep.slice(0, 3);
  });
  console.log(JSON.stringify(spots)); const more = [[-154, 60, 10, Math.PI / 2]];
  let n = 0; for (const s of [[76, 252, 0, Math.PI], [76, 262, 0, Math.PI], [76, 222, 0, Math.PI], [76, 160, 0, 0]]) {
    await p.evaluate((s) => { const q = window.__q; q.place(s[0], s[1], s[3]); window.__k.cam.yaw = s[3] + Math.PI; q.stop = 0; window.__camHold = true; const c = window.__k.cam; c.tx = s[0]; c.tz = s[1]; c.ty = q.H.y + 1; c.pitch = 0.36; c.dist = 17; }, s); await p.waitForTimeout(7000); await p.evaluate(() => { const q = window.__q; q.U.dlg = null; }); await shot(T + 'seam' + n++);
  }
};
