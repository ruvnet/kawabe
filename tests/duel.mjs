// How hard are the Unquiet? Two scripted wayfarers fight each kind: one who walks up and swings without thinking, and one who backs off
// when an arm goes up and strikes while it recovers. Reports seconds to lay each to rest and blossoms lost. (A wayfarer has 10 to 14 blossoms.)
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--ignore-gpu-blocklist'] });
const KINDS = (process.env.KINDS || 'blade,spear,glaive,brute,fan,archer').split(','), TIERS = (process.env.TIERS || '1,3').split(',').map(Number), BOSS = process.env.BOSS === '1', MAXS = +(process.env.MAXS || 45);
const jobs = []; for (const kind of KINDS) for (const tier of TIERS) for (const style of ['naive', 'careful']) jobs.push({ kind, tier, style });
const lanes = [[], [], [], []]; jobs.forEach((j, i) => lanes[i % lanes.length].push(j)); let errors = 0; const out = [];
await Promise.all(lanes.map(async (lane) => {
  if (!lane.length) return; const ctx = await b.newContext({ viewport: { width: 500, height: 400 }, deviceScaleFactor: 1 }), p = await ctx.newPage();
  p.on('pageerror', e => { errors++; console.log('[pageerror]', String(e).slice(0, 300)); }); p.on('console', m => { if (m.type() === 'error' && !m.text().includes('status of 404')) { errors++; console.log('[error]', m.text().slice(0, 300)); } });
  await p.addInitScript(() => { window.__hold = true; window.__grass = 0; });
  await p.goto('http://localhost:8765/index.html'); await p.waitForFunction(() => window.__k && window.__q, null, { timeout: 120000 }); await p.waitForTimeout(900);
  await p.evaluate(async () => { const q = window.__q, wait = (ms) => new Promise(r => setTimeout(r, ms)); for (let i = 0; i < 14 && q.U.dlg; i++) { q.U.advance(); await wait(80); } q.story.skip(); await wait(300); for (let i = 0; i < 14 && q.U.dlg; i++) { q.U.advance(); await wait(80); } q.spawnT = 1e9; q.foes.debug.ms.next = 1e9;
    const W = q.X.walkable, H = q.H, ok = (cx, cz, R) => { if (q.things.some(t => !t.gone && Math.hypot(t.x - cx, t.z - cz) < R + 1.5)) return false; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (i * i + j * j <= R * R && !W(Math.floor(cx + i), Math.floor(cz + j))) return false; return true; };
    let best = null; for (const R of [9, 8, 7, 6]) { for (let r = 0; r < 110 && !best; r += 2) for (let a = 0; a < 6.28 && !best; a += 0.3) { const cx = H.x + Math.cos(a) * r, cz = H.z + Math.sin(a) * r; if (cx > 12 && cz > 12 && cx < 180 && cz < 180 && ok(cx, cz, R)) best = [cx, cz, R]; } if (best) break; } window.__arena = best;
    setInterval(() => { try { window.__botTick && window.__botTick(0.05); } catch (e) { console.error('bot: ' + String(e.stack || e).slice(0, 300)); } }, 50); return best; });
  for (const job of lane) {
    const r = await p.evaluate(async ({ kind, tier, style, BOSS, MAXS }) => {
      const q = window.__q, k = window.__k, H = q.H, U = q.U, cam = k.cam, wait = (ms) => new Promise(r => setTimeout(r, ms)), A = window.__arena;
      for (const e of q.E) { e.dead = true; e.gone = true; } q.foes.shots.length = 0; await wait(120); q.place(A[0], A[1] - 4); H.max = H.hp = 4000; H.st = 'free'; H.inv = 0; H.slow = 0; H.dmg = 2; H.rings = true; H.lantern = H.bell = true; k.S.light = 'day'; k.S.hv = 11;
      q.pack.bag.katana = 1; q.pack.grades.katana = tier >= 5 ? 3 : tier >= 3 ? 1 : 0; H.weapon = tier >= 3 ? 'katana' : 'staff';
      const e = q.foes.spawn(kind, A[0], A[1] + 4, { quiet: true, tier, boss: BOSS, aggro: 40 }); e.born = 1; const hp0 = e.hp, B = { t: 0, lost: 0, last: H.hp, hits: 0, swings: 0, rolls: 0 };
      const toward = (x, z, sign = 1) => { const dx = (x - H.x) * sign, dz = (z - H.z) * sign, d = Math.hypot(dx, dz) || 1, wx = dx / d, wz = dz / d, cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw); U.auto = [cy * wx - sy * wz, -sy * wx - cy * wz]; }, stop = () => { U.auto = [0, 0]; };
      const side = (x, z) => { const dx = x - H.x, dz = z - H.z; toward(H.x - dz, H.z + dx); };
      const back = () => { const d = Math.hypot(H.x - A[0], H.z - A[1]); if (d > A[2] + 7) { toward(A[0], A[1]); return true; } return false; };      // stay on the open floor
      const LOG = []; let logT = 0;
      window.__botTick = (dt) => {
        if ((logT += dt) > 2.5) { logT = 0; LOG.push(`${B.t.toFixed(0)}s d=${Math.hypot(e.x - H.x, e.z - H.z).toFixed(1)} e=(${e.x.toFixed(1)},${e.z.toFixed(1)},y${e.y.toFixed(1)}) ${e.st} hp${e.hp} H=(${H.x.toFixed(1)},${H.z.toFixed(1)},y${H.y.toFixed(1)}) ${H.st} anchor ${Math.hypot(e.x - e.ax, e.z - e.az).toFixed(1)} stand ${q.canStand(e.x, e.z)} sw ${B.swings}`); }
        B.t += dt; if (H.hp < B.last) { B.lost += B.last - H.hp; B.hits++; } B.last = H.hp; if (e.dead) { stop(); return; }
        const d = Math.hypot(e.x - H.x, e.z - H.z), reach = (e.K.strike === 'slam' ? 3.2 : e.K.strike === 'sweep' ? 3.5 : e.K.strike === 'thrust' ? 4.2 : e.K.strike === 'dash' ? 6 : 2.3) * (e.K.size || 1);
        const shot = q.foes.shots.find(s => Math.hypot(s.x - H.x, s.z - H.z) < 3.2);
        if (style === 'careful') {
          if (shot && H.st === 'free') { toward(shot.x, shot.z); q.press('a'); B.swings++; return; }                    // strike the arrow from the air
          if ((e.st === 'wind' || e.st === 'strike') && e.K.strike !== 'shoot' && d < reach + 1.2) { if (e.K.strike === 'dash' || e.K.strike === 'thrust') side(e.x, e.z); else toward(e.x, e.z, -1); if (e.st === 'wind' && e.st_t > e.windT - 0.2 && H.cdR <= 0 && H.st === 'free' && d < reach) { q.press('b'); B.rolls++; } return; }
          if (e.ward > 0 && H.cdN <= 0 && d < 5 && H.st === 'free') { q.press('n'); return; }                              // the bell breaks a ward and holds it fast
          if (e.K.guard && !(e.stun > 0) && e.st !== 'rest' && e.st !== 'strike') { if (H.cdN <= 0 && d < 5 && H.st === 'free') { q.press('n'); return; } if (d < 4.2) { toward(e.x, e.z, -1); return; } stop(); return; }      // a guard: wait for the slam, or ring
        }
        if (d > 1.9) toward(e.x, e.z); else stop();
        if (d < 2.5 && H.st === 'free') { H.yaw = Math.atan2(e.x - H.x, e.z - H.z); q.press('a'); B.swings++; }
      };
      const t0 = performance.now(); while (!e.dead && B.t < MAXS && performance.now() - t0 < (MAXS + 20) * 1000) await wait(100);
      window.__botTick = null; stop(); return { kind, tier, style, boss: BOSS, dead: e.dead, secs: +B.t.toFixed(1), lost: B.lost / 2, hits: B.hits, swings: B.swings, rolls: B.rolls, hp0, left: Math.max(0, e.hp), log: e.dead ? null : LOG, arm: H.weapon + (q.pack.grades.katana && H.weapon === 'katana' ? '+' + q.pack.grades.katana : '') };
    }, { ...job, BOSS, MAXS });
    out.push(r);
  }
  await ctx.close();
}));
out.sort((a, c) => KINDS.indexOf(a.kind) - KINDS.indexOf(c.kind) || a.tier - c.tier || (a.style < c.style ? 1 : -1));
for (const r of out) console.log(`${(r.kind + (r.boss ? ' (menace)' : '')).padEnd(16)} tier ${r.tier}  ${r.style.padEnd(8)} ${r.arm.padEnd(9)} hp ${String(r.hp0).padStart(3)}  ${r.dead ? 'laid to rest in ' + String(r.secs).padStart(5) + ' s' : 'NOT in ' + r.secs + ' s (hp left ' + r.left + ')'}  blossoms lost ${String(r.lost).padStart(5)}  (${r.hits} blows taken, ${r.swings} swings, ${r.rolls} rolls)`);
for (const r of out) if (r.log) console.log(`--- ${r.kind} tier ${r.tier} ${r.style} did not finish:\n  ` + r.log.join('\n  '));
console.log(errors ? `*** ${errors} page errors ***` : 'page errors: 0');
await b.close();
