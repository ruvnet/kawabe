// The opening as a video (docs/adr/0058): the two films the owner saved from the game, made small enough to stream, one tall and one wide. Each is a fragmented MP4
// in two parts, the second given a copy of the header so that both are whole files. Where the browser has a MediaSource the parts are poured in as they arrive and
// the picture starts almost at once; where it has none, both are fetched first and joined.
// Two films: the opening (docs/adr/0073, made in tools/film) and the long flight that the game drew of itself (0058).
const two = (name) => [`video/${name}-1.mp4`, `video/${name}-2.mp4`], mime = (avc) => `video/mp4; codecs="${avc},mp4a.40.2"`;
export const FILMS = {
  opening: { wide: { urls: two('film-wide'), mime: mime('avc1.640028') }, tall: { urls: two('film-tall'), mime: mime('avc1.640020') } },
  flight: { wide: { urls: two('opening-desktop'), mime: mime('avc1.64001f') }, tall: { urls: two('opening-mobile'), mime: mime('avc1.64001f') } },
};
const source = (type) => { const S = window.ManagedMediaSource || window.MediaSource; return S && S.isTypeSupported?.(type) ? S : null; };
export const streams = (clip) => !!source(clip.mime);
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

// a part without its header (the ftyp and moov boxes): what is joined on behind the part before it
const headless = (buf) => { const v = new DataView(buf); let at = 0; while (at + 8 <= buf.byteLength) { const size = v.getUint32(at), type = v.getUint32(at + 4); if ((type !== 0x66747970 && type !== 0x6d6f6f76) || size < 8) break; at += size; } return buf.slice(at); };

// Puts a clip into a video element. on.ready(): it can be asked to play (at once when streaming). on.progress(0..1), on.error(e). Returns how to let go of it.
export function openClip(video, { urls, mime: MIME }, on = {}) {
  const ac = new AbortController(); let src = null, dead = false;
  const get = async (url) => { const r = await fetch(url, { signal: ac.signal }); if (!r.ok) throw new Error(`The film did not arrive (${r.status}).`); return r; };

  async function whole() {
    const got = [];
    for (const u of urls) { got.push(await (await get(u)).arrayBuffer()); on.progress?.(got.length / urls.length); }
    if (dead) return;
    src = URL.createObjectURL(new Blob([got[0], ...got.slice(1).map(headless)], { type: 'video/mp4' })); video.src = src; on.ready?.();
  }

  async function poured(Source) {
    const ms = new Source(); video.disableRemotePlayback = true; src = URL.createObjectURL(ms);
    const open = new Promise((res, rej) => { ms.addEventListener('sourceopen', res, { once: true }); setTimeout(() => rej(new Error('The video did not open.')), 8000); });
    video.src = src; on.ready?.();                              // (to be asked to play from the same tap: it starts when the first pieces are in)
    await open; if (dead) return;
    const sb = ms.addSourceBuffer(MIME);
    const settle = () => new Promise((res, rej) => { const done = () => { sb.removeEventListener('updateend', done); sb.removeEventListener('error', bad); res(); }, bad = () => { sb.removeEventListener('updateend', done); rej(new Error('The film could not be read.')); }; sb.addEventListener('updateend', done); sb.addEventListener('error', bad, { once: true }); });
    const put = async (bytes) => {
      while (!dead) {
        try { sb.appendBuffer(bytes); await settle(); return; } catch (e) {
          if (e?.name !== 'QuotaExceededError') throw e;       // the store is full: let go of what has been seen, or wait until something has
          const seen = video.currentTime - 8;
          if (seen > 1 && sb.buffered.length && sb.buffered.start(0) < seen) { sb.remove(0, seen); await settle(); } else await wait(600);
        }
      }
    };
    for (const u of urls) {
      const r = await get(u), reader = r.body?.getReader();
      if (!reader) { await put(await r.arrayBuffer()); continue; }
      let held = [], size = 0;
      for (;;) {
        const { done, value } = await reader.read(); if (dead) return;
        if (value) { held.push(value); size += value.length; }
        if (size >= 262144 || (done && size)) { const bytes = await new Blob(held).arrayBuffer(); held = []; size = 0; await put(bytes); }
        if (done) break;
      }
    }
    if (!dead && ms.readyState === 'open') ms.endOfStream();
  }

  const Source = source(MIME);
  (Source ? poured(Source) : whole()).catch((e) => { if (!dead) on.error?.(e); });
  return { close() { if (dead) return; dead = true; ac.abort(); video.pause(); video.removeAttribute('src'); video.load(); if (src) URL.revokeObjectURL(src); } };
}
