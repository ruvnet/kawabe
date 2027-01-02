// The line between players. It goes through the page's own `room` (who has the game open this moment) and `db` (what is kept), which Claude's pages offer to people in the owner's
// organisation and to guests they have invited by name. Where neither is offered (a public visitor, the desktop app, a page opened from disk) everything here stays quiet and the game is as it was.
// Each player keeps one small object current, his presence: where he stands, what he is doing, his last few words. Everybody may set theirs, whatever their sharing level. Nothing goes as an
// "event": those need a higher level, and may be lost; a presence is always whole. What others send is only ever data: every number is checked and every word shown as plain text. (docs/adr/0072)
const bytes = (o) => new TextEncoder().encode(JSON.stringify(o)).length, ROOM = 3900;

export function createWire() {
  const W = { state: 'wait', why: '', lobby: null, valley: null, code: null, db: null, me: null, writes: true };      // state: wait, on, none
  let room = null, mine = {}, hall = {};
  const grown = (r) => (r ? r.peers() : []).filter(p => p.kind !== 'agent' && !p.sameTab && p.presence && p.presence.v === 1);
  W.ready = (async () => {
    for (let i = 0; i < 160 && !window.claude?.use; i++) await new Promise(r => setTimeout(r, 250));      // the platform's object can arrive after the page's own scripts
    const get = async (n) => { try { return await window.claude.use(n); } catch { return null; } };
    if (!window.claude?.use) { W.state = 'none'; return false; }
    const [r, d, u] = await Promise.all([get('room'), get('db'), get('user')]); W.db = d; try { W.me = u ? await u.id() : null; } catch { W.me = null; }
    if (!r) { W.state = 'none'; return false; }
    room = W.lobby = r; r.onPeers(() => {}, (e) => { W.state = 'none'; W.why = e.code; W.valley = null; }); W.state = 'on'; return true;
  })();
  W.here = () => grown(W.valley); W.about = () => grown(room);
  W.join = async (code) => { if (!room) return false; if (W.code === code) return !!W.valley; if (W.valley) W.valley.leave().catch(() => {}); W.valley = null; W.code = code; if (!code) return true;
    try { const v = await room.join('kawabe.' + code); if (W.code !== code) { v.leave().catch(() => {}); return false; } W.valley = v; v.onPeers(() => {}, () => { if (W.valley === v) { W.valley = null; W.code = null; } }); if (Object.keys(mine).length) v.presence(mine).catch(() => {}); return true; } catch { W.code = null; return false; } };
  // what is said to those in the same valley, and to everybody who has the game open. Whatever will not fit is left out, least needed first
  const put = (r, was, now, drop) => { const all = { ...was, ...now }; for (const k of drop) if (bytes(all) > ROOM && all[k] != null) all[k] = null; const patch = {}; for (const k in all) if (JSON.stringify(all[k]) !== JSON.stringify(was[k])) patch[k] = all[k]; if (r && Object.keys(patch).length) r.presence(patch).catch(() => {}); return all; };
  W.say = (o) => { mine = put(W.valley, mine, { v: 1, ...o }, ['b', 'f', 'q', 'e', 'o']); }; W.tell = (o) => { hall = put(room, hall, { v: 1, ...o }, []); };
  // what is kept: read once, written by one hand. A refusal means this visitor may only read, or not even that, and is not asked about again
  W.read = async (path) => { if (!W.db) return null; try { const s = await W.db.doc(path).get(); return s.exists ? s.data() : null; } catch { return null; } };
  W.list = async (path, n = 60) => { if (!W.db) return []; try { const s = await W.db.collection(path).limit(n).get(); return s.docs.map(d => ({ id: d.id, ...d.data() })); } catch { return []; } };
  const busy = new Set(); W.write = async (path, data) => { if (!W.db || !W.writes || busy.has(path)) return false; busy.add(path); try { await W.db.doc(path).set(data); return true; } catch (e) { if (e?.code === 'invalid_argument' || e?.code === 'revoked' || e?.code === 'not_granted') W.writes = false; return false; } finally { busy.delete(path); } };
  return W;
}
// words from outside: plain, short, and with nothing in them that is not a letter, a number, a mark or a space
export const words = (t, n) => String(typeof t === 'string' ? t : '').replace(/[\p{C}\p{Co}<>]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export const num = (v, a, b, d = 0) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d);
