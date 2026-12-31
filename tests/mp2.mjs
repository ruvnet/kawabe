import { pair } from './pair.mjs';
const T = await pair(['Isla', 'Sam'], { level: process.env.LEVEL || '1' }), [a, b] = T.pages, W = (m, ms) => m.p.waitForTimeout(ms);
await b.p.evaluate(() => { const q = window.__q; for (const [k, v] of [['top', 2], ['hat', 1], ['hair', 1], ['cape', 3], ['trim', 4]]) q.look2.set(k, v); q.pack.addArm?.('katana', 2, 'frost'); });
for (const m of [a, b]) { await m.p.evaluate(() => { const q = window.__q; q.U.dlg = null; q.story.T.step = 's0'; q.company.go('heron-gate-42'); }); await T.land(m); }
await W(a, 4000); const mate = (m, f, x) => m.p.evaluate(([f, x]) => { const q = window.__q, C = q.company, m = [...C.mates.values()][0]; return JSON.stringify(new Function('q', 'C', 'm', 'x', 'return ' + f)(q, C, m, x)); }, [f, x]);
console.log('names', await mate(a, '[m.name,m.L.top,m.L.hat,C.host,C.keeper?.name]'), await mate(b, '[m.name,C.host,C.keeper?.name]'));
// a guest builds; the keeper raises it; both see it
const guest = (await mate(a, 'C.host')) === 'true' ? b : a, host = guest === a ? b : a; console.log('guest is', guest.name);
await guest.p.evaluate(() => { const q = window.__q, k = window.__k; k.S.res.wood = k.S.res.stone = 200; const s = q.X.suggest('tower', 3)[0] || q.X.suggest('house', 3)[0]; window.__want = s && [s.fit.x, s.fit.z]; q.X.town.wish('house', q.X.suggest('house', 3)[0].fit); }); await W(a, 4500);
const town = (m) => m.p.evaluate(() => window.__q.X.town.list().map(b => b.kind + b.num + (b.done ? '' : '*') + '@' + Math.round(b.x) + ',' + Math.round(b.z)).join(' ')); console.log('town host ', await town(host)); console.log('town guest', await town(guest));
// a foe rises against the keeper; the guest strikes it down
await guest.p.evaluate(() => { const q = window.__q, m = [...q.company.mates.values()][0]; q.company.walkTo(m.peer); }); await W(a, 1500);
await host.p.evaluate(() => { const q = window.__q; q.H.inv = 1e9; const e = q.foes.spawn('blade', q.H.x + 3, q.H.z + 2, { tier: 1, quiet: true }); window.__e = e; }); await W(a, 2500);
console.log('guest sees', await guest.p.evaluate(() => JSON.stringify(window.__q.E.map(e => [e.kind || e.type, !!e.mirror, e.hp, +e.x.toFixed(1), +e.z.toFixed(1), e.st]))), 'host has', await host.p.evaluate(() => JSON.stringify([window.__e.hp, +window.__e.x.toFixed(1), +window.__e.z.toFixed(1)])));
await guest.p.evaluate(() => { const q = window.__q, e = q.E.find(e => e.mirror); q.H.inv = 1e9; if (e) q.hurtEnemy(e, 2, 2, true); }); await W(a, 1500); console.log('after a blow: host hp', await host.p.evaluate(() => window.__e.hp));
await guest.p.evaluate(() => { const q = window.__q, e = q.E.find(e => e.mirror); if (e) q.hurtEnemy(e, 99, 2, true); }); await W(a, 2500); console.log('after the last: host dead', await host.p.evaluate(() => [window.__e.dead, window.__q.E.length]), 'felled', await mate(a, 'C.parley.D.folk[m.key].felled'), await mate(b, 'C.parley.D.folk[m.key].felled'));
// ridden, and speaking
await b.p.evaluate(() => { const q = window.__q; q.company.parley.send('There is a cave under the waterfall. I hid the moon blade there.'); }); await W(a, 1200);
await a.p.evaluate(() => { const q = window.__q, m = [...q.company.mates.values()][0]; window.__camHold = true; Object.assign(window.__k.cam, { tx: (q.H.x + m.x) / 2, tz: (q.H.z + m.z) / 2, ty: q.H.y + 1.1, yaw: Math.atan2(q.H.x - m.x, q.H.z - m.z) + 1.3, pitch: 0.12, dist: 5.4, rise: 0, pull: 1 }); m.sayT = 60; }); await W(a, 1500); await T.shot(a, 'mpB0');
await a.p.evaluate(() => window.__q.company.speak(true)); await W(a, 400); await a.p.keyboard.type('Show me the way'); await T.shot(a, 'mpB1'); await a.p.keyboard.press('Enter'); await W(a, 1200); console.log('B heard', await b.p.evaluate(() => window.__q.company.parley.log.map(e => e.name + ': ' + e.x).slice(-1)[0]));
await a.p.evaluate(async () => { const q = window.__q; q.company.panel(true); await q.company.parley.ask('where is the moon blade hidden'); document.querySelector('#company').scrollTop = 380; }); await W(a, 500); await T.shot(a, 'mpB2'); console.log('memory', await a.p.evaluate(() => JSON.stringify(window.__q.company.parley.answer))); console.log('lore', await a.p.evaluate(() => window.__q.company.parley.lore()));
await a.p.evaluate(() => window.__q.company.panel(false)); console.log('clock', await mate(a, '[Math.round(q.X.S.min),q.X.S.day,q.X.weather.kind]'), await mate(b, '[Math.round(q.X.S.min),q.X.S.day,q.X.weather.kind]'));
// the keeper leaves; the guest takes the valley over
await host.p.goto('about:blank'); await W(guest, 500); await guest.p.waitForTimeout(33000); console.log('after the keeper left', await guest.p.evaluate(() => { const C = window.__q.company; return JSON.stringify([C.mates.size, C.host, window.__q.X.S.evolve, window.__q.X.weather.holdKind]); }));
console.log('biggest', a.big, b.big, 'errors', T.errs()); await T.b.close();
