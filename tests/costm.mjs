// frame time beside a great tree and an arch, with and without the landmark drawn
export default async (p) => {
  await p.waitForTimeout(2500);
  await p.evaluate(() => { localStorage.setItem('kawabe-wild', JSON.stringify({ seed: 794244, w: {} })); });
  await p.reload(); await p.waitForTimeout(6000); await p.waitForFunction(() => window.__q && window.__k, null, { timeout: 120000 });
  await p.evaluate(async () => { const q = window.__q; await q.bodyReady; q.story.T.step = 's0'; q.spawnT = 1e9; q.U.dlg = null; window.__quality.choose(2, 1); document.querySelector('#dlg').hidden = true; document.body.classList.remove('talk'); });
  const time = () => p.evaluate(async () => { const L = []; for (let i = 0; i < 7; i++) { const t0 = performance.now(); await new Promise((res) => { window.__snap = () => res(); }); L.push(performance.now() - t0); } L.sort((a, b) => a - b); return Math.round(L[3]); });
  for (const [kind, x, z] of [['camphor', -298, 113], ['arch', -316, -200]]) {
    console.log('T: ' + kind, await p.evaluate(([x, z]) => { const q = window.__q, m = q.X.beyond.marksNear(x, z, 30)[0]; const a = m.turn * Math.PI / 4; q.place(m.x + Math.sin(a) * 14, m.z + Math.cos(a) * 14, a + Math.PI); window.__k.cam.yaw = a; return m.kind; }, [x, z]));
    await p.waitForTimeout(14000);
    console.log('T: ' + kind + ' verts ' + await p.evaluate(() => [...window.__q.landmarks.live.values()].map((E) => E.mesh.count).join(',')) + ' with ' + await time());
    await p.evaluate(() => { const T = window.__q.landmarks; window.__d = T.draw; T.draw = () => {}; }); console.log('T: ' + kind + ' without ' + await time());
    await p.evaluate(() => { window.__q.landmarks.draw = window.__d; });
  }
};
