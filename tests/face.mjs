// The shaped body out in the game: walking, striking, hurt, with a helmet: does his face follow, and does anything break
export default async (p, shot) => {
  await p.waitForFunction(() => window.__q && window.__k, null, { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.evaluate(async () => { const q = window.__q; await q.bodyReady; q.story.T.step = 's0'; q.spawnT = 1e9; const W = q.look2; await W.kind(1); Object.assign(W.K, { hair: 9, hairCol: 2, beard: 3, stache: 2, hat: 0, mood: 2 }); W.pick('hair', 9); await W.kit.hairReady(); });
  const seen = []; await p.evaluate(() => { window.__log = []; const o = window.__q.H.obj, f = o.sway; o.sway = function (x, y, z, face) { if (face) window.__log.push([face[0], face[1], face[2], face[6]].map(v => +v.toFixed(2))); return f.call(this, x, y, z, face); }; });
  await p.keyboard.down('w'); for (let i = 0; i < 5; i++) await shot('_w'); await shot('lv_walk'); await p.keyboard.up('w');
  await p.evaluate(() => { const C = window.__q.X.cam, q = window.__q; window.__camHold = true; C.dist = 3.2; C.pitch = 0.12; C.yaw = q.H.yaw + 0.5; C.tx = q.H.x; C.tz = q.H.z; C.ty = q.H.y + 1.1; C.fov = 30 * Math.PI / 180; }); await p.keyboard.press('j'); await shot('_w'); await shot('lv_hit'); for (let i = 0; i < 3; i++) await shot('_w'); await shot('lv_near');
  await p.evaluate(() => { const W = window.__q.look2; W.kit.apply(W.K, { head: true }); }); await shot('lv_helm'); console.log('T: face numbers', JSON.stringify(await p.evaluate(() => { const l = window.__log, r = (i) => [Math.min(...l.map(v => v[i])), Math.max(...l.map(v => v[i]))]; return { n: l.length, shut: r(0), smile: r(1), brow: r(2), gaze: r(3) }; })));
};
