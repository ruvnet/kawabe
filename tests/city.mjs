// Kagari from fixed places: VIEWS=a,b LQ=3 TAG=x
const V = {
  t_keg: { min: 1000, stand: [0, 60], cam: [-3.2, 66, 1.3], dist: 3.6, pitch: 0.08, yaw: 1.1 },
  t_stall: { min: 1170, stand: [-40, -20], cam: [-43, -22, 1.2], dist: 3.4, pitch: 0.35, yaw: 1.3 },
  t_gate: { min: 1000, stand: [0, 97], cam: [1, 91, 3.6], dist: 6, pitch: -0.05, yaw: 0.2 },
  t_room: { min: 1185, stand: [0, 74], cam: [4.4, 62, 1.7], dist: 3.6, pitch: 0.04, yaw: -1.2 },
  t_yard: { min: 1010, stand: [30, 56], cam: [28, 58, 1.0], dist: 5, pitch: 0.22, yaw: 0.3 },
  t_avenue: { min: 1175, stand: [0, 2], cam: [0, -8, 2.4], dist: 10, pitch: 0.08, yaw: 0.1, wet: 0.5 },
  c_front: { min: 900, stand: [0, 74], cam: [-4.2, 70, 1.9], dist: 3.6, pitch: 0.05, yaw: 1.25 },
  c_wall: { min: 950, stand: [10, -36], cam: [12, -43, 2.0], dist: 5, pitch: 0.12, yaw: 0.35 },
  c_roof: { min: 960, roof: [-9.4, 60], cam: [-7.6, 57, 7.0], dist: 4.2, pitch: 0.30, yaw: 1.1 },
  c_flag: { min: 1120, wet: 0.6, stand: [1, 70], cam: [0, 66, 0.4], dist: 5, pitch: 0.16, yaw: 0.1 },
  c_bridge: { min: 980, stand: [0, 22], cam: [2.6, 19, 1.6], dist: 4.5, pitch: 0.12, yaw: 0.9 },
  c_night: { min: 1180, stand: [0, 74], cam: [-4.2, 70, 1.9], dist: 4.2, pitch: 0.05, yaw: 1.0 },
  street: { min: 1120, stand: [0, 70], cam: [0, 60, 2.2], dist: 13, pitch: 0.10, yaw: 0, wet: 0.5 },
  bridge: { min: 1135, stand: [1, 34], cam: [0, 26, 3.0], dist: 15, pitch: 0.06, yaw: 0, wet: 0.6 },
  quay: { min: 1125, stand: [14, 21.6], cam: [4, 17, 2.5], dist: 16, pitch: 0.12, yaw: Math.PI / 2 + 0.1 },
  castle: { min: 1080, stand: [0, -18], cam: [0, -40, 9], dist: 34, pitch: 0.10, yaw: 0 },
  high: { min: 1100, stand: [0, 60], cam: [0, 5, 2], dist: 135, pitch: 0.42, yaw: 0.45 },
  day: { min: 680, stand: [0, 70], cam: [0, 60, 2.2], dist: 13, pitch: 0.14, yaw: 0 },
  dayhigh: { min: 640, stand: [0, 60], cam: [0, 0, 2], dist: 130, pitch: 0.55, yaw: -0.5 },
  fair: { min: 1200, stand: [-32, -9], cam: [-32, -15, 2.5], dist: 11, pitch: 0.30, yaw: 0.25 },
  gate: { min: 1030, stand: [0, 102], cam: [0, 94, 4], dist: 17, pitch: 0.06, yaw: 0.1 },
  temple: { min: 1060, stand: [30, 48], cam: [31, 60, 7], dist: 26, pitch: 0.06, yaw: 0.15 },
  roofs: { min: 1070, roof: [-9.4, 60], cam: [-9.4, 52, 8.5], dist: 13, pitch: 0.16, yaw: 0.0 },
};
export default async (p, shot) => {
  const TAG = process.env.TAG || 'k', want = (process.env.VIEWS || '').split(',').filter(Boolean);
  await p.evaluate(() => { localStorage.setItem('kawabe-wild', JSON.stringify({ seed: 794244, w: {} })); }); await p.reload(); await p.waitForFunction(() => window.__q && window.__k, null, { timeout: 120000 }); await p.waitForTimeout(3000);
  await p.evaluate(async ([lq, sc]) => { const q = window.__q; await q.bodyReady; q.story.T.step = 's0'; q.spawnT = 1e9; window.__quality.choose(lq, sc); window.__k.S.speed = 0; const s = document.createElement('style'); s.textContent = 'body.snap > :not(#gl):not(#snapimg) { visibility: hidden !important }'; document.head.append(s); }, [+(process.env.LQ || 3), +(process.env.SC || 1)]);
  const go = (v) => p.evaluate((v) => { const q = window.__q, C = q.city, S = window.__k.S, W = q.X.weather; S.min = v.min; W.hold('kind', v.wx || 'clear'); if (v.se != null) { W.p = (v.se + 0.5) / 4; W.holdSeason = v.se; } W.settle(); W.now.wet = v.wet || 0; const [x, z] = C.at(...(v.stand || v.roof)); q.place(x, z, C.turn + Math.PI); if (v.roof) { q.H.y = 20; q.H.y = C.floor(x, z, 99); } return [C.site.key, x | 0, z | 0]; }, v);
  console.log('T:', JSON.stringify(await go(V.street))); await p.waitForFunction(() => window.__q.city.ready(), null, { timeout: 200000 }); await p.waitForTimeout(6000); console.log("T: city", JSON.stringify(await p.evaluate(() => window.__q.city.stats())));
  for (const [name, v] of Object.entries(V)) { if (want.length && !want.includes(name)) continue; await go(v); await p.waitForTimeout(2500);
    await p.evaluate((v) => { const q = window.__q, c = window.__k.cam, C = q.city; q.U.dlg = null; document.querySelector('#dlg').hidden = true; document.body.classList.remove('talk'); window.__camHold = true; const [x, z] = C.at(v.cam[0], v.cam[1]); c.tx = x; c.tz = z; c.ty = C.y + v.cam[2]; c.pitch = v.pitch; c.dist = v.dist; c.yaw = C.turn + v.yaw; c.rise = 0; c.pull = 1; c.gaze = 0; }, v);
    await p.waitForTimeout(3000); for (let k = 0; k < 2; k++) { await shot('_warm'); await p.waitForTimeout(400); await p.waitForFunction(() => !window.__q.X.R.props?.busy, null, { timeout: 60000 }).catch(() => {}); } await p.evaluate(() => document.body.classList.add('snap')); await shot(`${TAG}_${name}`); await p.evaluate(() => { document.body.classList.remove('snap'); document.querySelector('#snapimg')?.remove(); }); }
  console.log('T: gpu', JSON.stringify(await p.evaluate(() => ({ v: window.__gpu.verts, cull: window.__gpu.cull, people: window.__gpu.people, props: window.__q.X.R.props.stats, near: [...window.__q.X.R.props.models.values()].filter((m) => m.lv[0]).length }))));
};
