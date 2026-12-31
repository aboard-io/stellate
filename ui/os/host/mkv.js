// STELLATE 88 system software: a film as a file (docs/STELLATE88.md 43.30). window.S88Mkv: a Matroska writer, no more
// than RENDER KARAOKE needs: one video track and one audio track, their coded frames in blocks, a cluster about
// every second, the cues of the video's key frames, the lot in memory (a song's film is a few megabytes). A WebM file
// is the same container with VP8, VP9 or AV1 and Opus in it and its DocType saying so. And a reader of what it wrote:
// the tests', and RENDER's own check of the file before it is handed over. Pure: no browser, no codec.
//
// ============================================================================ the protocol
//   mux({video, audio, chunks, ms, app}) -> Uint8Array
//     video: {codec 'V_VP9' | 'V_VP8' | 'V_AV1' | 'V_MPEG4/ISO/AVC', w, h, fps, priv?: Uint8Array}
//     audio: {codec 'A_OPUS' | 'A_AAC', rate, channels, priv?: Uint8Array, delayNs?, prerollNs?} | null
//     chunks: [{track 1 (video) | 2 (audio), ms, key, data: Uint8Array, discardNs?}] in any order: written by time, video first
//     ms: the film's length    app: the writer's name
//   webm(video, audio) -> bool       these codecs make a WebM (else a .mkv)
//   read(bytes) -> {doc, ms, scale, tracks: [{n, type 'video' | 'audio', codec, w, h, rate, channels, priv}],
//                   blocks: [{track, ms, key, size}], clusters, cues: [{ms, pos}], cuesOk}   null: not one of ours
//   opusHead(channels, rate, preskip) -> Uint8Array    Opus's CodecPrivate, where the encoder gave none
(function () {
'use strict';

// ---- writing: an element is its id, its size (a vint) and its payload
/** @param {number} n a size as a vint, the shortest @returns {Uint8Array<ArrayBuffer>} */
const vint = n => {
  let len = 1;
  while (len < 8 && n >= Math.pow(2, 7 * len) - 1) len++;
  const b = new Uint8Array(len);
  let v = n;
  for (let i = len - 1; i >= 0; --i) { b[i] = v % 256; v = Math.floor(v / 256); }
  b[0] = (b[0] ?? 0) | (1 << (8 - len));
  return b;
};
/** @param {readonly (Uint8Array | readonly number[])[]} parts @returns {Uint8Array<ArrayBuffer>} */
const cat = parts => {
  let n = 0;
  for (const p of parts) n += p.length;
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
/** @param {Uint8Array | readonly number[] | readonly (Uint8Array | readonly number[])[]} body @returns {Uint8Array} */
const bodyBytes = body => {
  if (body instanceof Uint8Array) return body;
  /** @type {(Uint8Array | readonly number[])[]} */
  const parts = [];
  /** @type {number[]} */
  const flat = [];
  for (const item of body) {
    if (typeof item === 'number') flat.push(item);
    else parts.push(item);
  }
  return parts.length > 0 ? cat(parts) : Uint8Array.from(flat);
};
/** @param {readonly number[]} id @param {Uint8Array | readonly number[] | readonly (Uint8Array | readonly number[])[]} body @returns {Uint8Array<ArrayBuffer>} */
const el = (id, body) => { const b = bodyBytes(body); return cat([id, vint(b.length), b]); };
/** @param {number} v @param {number} [bytes] an unsigned integer, the fewest bytes (or exactly this many) @returns {Uint8Array<ArrayBuffer>} */
const uint = (v, bytes) => {
  let n = bytes || 1;
  if (!bytes) while (n < 8 && v >= Math.pow(2, 8 * n)) n++;
  const b = new Uint8Array(n);
  for (let i = n - 1; i >= 0; --i) { b[i] = v % 256; v = Math.floor(v / 256); }
  return b;
};
/** @param {number} v @returns {Uint8Array<ArrayBuffer>} */
const f64 = v => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v); return b; };
/** @param {string} s @returns {Uint8Array<ArrayBuffer>} */
const str = s => Uint8Array.from(String(s), c => c.charCodeAt(0) & 127);
const ID = {
  EBML: [0x1A, 0x45, 0xDF, 0xA3], Segment: [0x18, 0x53, 0x80, 0x67], SeekHead: [0x11, 0x4D, 0x9B, 0x74],
  Info: [0x15, 0x49, 0xA9, 0x66], Tracks: [0x16, 0x54, 0xAE, 0x6B], Cluster: [0x1F, 0x43, 0xB6, 0x75], Cues: [0x1C, 0x53, 0xBB, 0x6B],
};

/** @type {S88MkvApi['webm']} */
const webm = (v, a) => /^V_(VP8|VP9|AV1)$/.test(v.codec) && (!a || a.codec === 'A_OPUS');
/** @type {S88MkvApi['opusHead']} */
const opusHead = (channels, rate, preskip) => {
  const b = new Uint8Array(19), d = new DataView(b.buffer);
  b.set(str('OpusHead')); b[8] = 1; b[9] = channels; d.setUint16(10, preskip, true); d.setUint32(12, rate, true);
  return b;
};

/** @type {S88MkvApi['muxParts']} */
const muxParts = o => {
  const v = o.video, a = o.audio || null, isWebm = webm(v, a);
  const head = el(ID.EBML, [el([0x42, 0x86], uint(1)), el([0x42, 0xF7], uint(1)), el([0x42, 0xF2], uint(4)), el([0x42, 0xF3], uint(8)),
    el([0x42, 0x82], str(isWebm ? 'webm' : 'matroska')), el([0x42, 0x87], uint(4)), el([0x42, 0x85], uint(2))]);
  const info = el(ID.Info, [el([0x2A, 0xD7, 0xB1], uint(1000000)), el([0x44, 0x89], f64(Math.max(0, +o.ms || 0))), el([0x4D, 0x80], str(o.app || 'STELLATE')), el([0x57, 0x41], str(o.app || 'STELLATE'))]);
  const entry = [el([0xAE], [el([0xD7], uint(1)), el([0x73, 0xC5], uint(1)), el([0x83], uint(1)), el([0x9C], uint(0)), el([0x86], str(v.codec)),
    ...(v.priv && v.priv.length ? [el([0x63, 0xA2], v.priv)] : []), ...(v.fps ? [el([0x23, 0xE3, 0x83], uint(Math.round(1e9 / v.fps)))] : []),
    el([0xE0], [el([0xB0], uint(v.w)), el([0xBA], uint(v.h))])])];
  if (a) entry.push(el([0xAE], [el([0xD7], uint(2)), el([0x73, 0xC5], uint(2)), el([0x83], uint(2)), el([0x9C], uint(0)), el([0x86], str(a.codec)),
    ...(a.priv && a.priv.length ? [el([0x63, 0xA2], a.priv)] : []), ...(a.delayNs ? [el([0x56, 0xAA], uint(Math.round(a.delayNs)))] : []), ...(a.prerollNs ? [el([0x56, 0xBB], uint(Math.round(a.prerollNs)))] : []),
    el([0xE1], [el([0xB5], f64(a.rate)), el([0x9F], uint(a.channels))])]));
  const tracks = el(ID.Tracks, entry);
  // the blocks by time, the video's first at the same millisecond; a cluster from a key frame of the video a second
  // or more after the last began (and before a block's time would pass the 16 bits it has)
  const list = o.chunks.map((c, i) => ({ c, i, ms: Math.max(0, Math.round(c.ms)) })).sort((p, q) => p.ms - q.ms || p.c.track - q.c.track || p.i - q.i);
  /** @type {{ ms: number, key: boolean, parts: Uint8Array<ArrayBuffer>[] }[]} */
  const clusters = [];
  for (const b of list) {
    let cl = clusters[clusters.length - 1];
    if (!cl || b.ms - cl.ms > 30000 || (b.c.track === 1 && b.c.key && b.ms - cl.ms >= 1000)) {
      cl = { ms: b.ms, key: b.c.track === 1 && !!b.c.key, parts: [el([0xE7], uint(b.ms))] };
      clusters.push(cl);
    }
    const rel = b.ms - cl.ms;
    const header = [0x80 | b.c.track, (rel >> 8) & 255, rel & 255];
    // DiscardPadding is a signed duration on a BlockGroup. A Block has no keyframe flag.
    if (b.c.discardNs && b.c.discardNs > 0) cl.parts.push(el([0xA0], [
      el([0xA1], [header, [0], b.c.data]), el([0x75, 0xA2], uint(b.c.discardNs, 8)),
    ]));
    else cl.parts.push(el([0xA3], [header, [b.c.key || b.c.track === 2 ? 0x80 : 0], b.c.data]));
  }
  const cls = clusters.map(c => el(ID.Cluster, c.parts));
  // the seek head (its three places in 8 bytes each, so its own size is known before they are) and the cues
  const seekOf = (/** @type {readonly number[]} */ id, /** @type {number} */ pos) => el([0x4D, 0xBB], [el([0x53, 0xAB], id), el([0x53, 0xAC], uint(pos, 8))]);
  const seekLen = el(ID.SeekHead, [seekOf(ID.Info, 0), seekOf(ID.Tracks, 0), seekOf(ID.Cues, 0)]).length;
  const at0 = seekLen + info.length + tracks.length;
  let at = at0;
  /** @type {Uint8Array<ArrayBuffer>[]} */
  const points = [];
  clusters.forEach((c, k) => {
    if (c.key) points.push(el([0xBB], [el([0xB3], uint(c.ms)), el([0xB7], [el([0xF7], uint(1)), el([0xF1], uint(at))])]));
    const clBytes = cls[k];
    if (clBytes) at += clBytes.length;
  });
  const cues = el(ID.Cues, points);
  const seek = el(ID.SeekHead, [seekOf(ID.Info, seekLen), seekOf(ID.Tracks, seekLen + info.length), seekOf(ID.Cues, at)]);
  const segLen = at + cues.length;
  return [head, Uint8Array.from(ID.Segment), vint(segLen), seek, info, tracks, ...cls, cues];
};
/** @type {S88MkvApi['mux']} */
const mux = o => cat(muxParts(o));

// ---- reading (what mux wrote; any Matroska whose sizes are known, read as far as these elements)
/** @type {S88MkvApi['read']} */
const read = u => {
  try {
    /** @param {number} i @returns {number} */
    const byte = i => {
      const v = u[i];
      if (v === undefined) throw new Error('past the end');
      return v;
    };
    /** @typedef {{ id: number, start: number, size: number, end: number }} MkvElem */
    /** @param {number} p an element at p: its id (as a number), its payload's start and length @returns {MkvElem} */
    const at = p => {
      let l = 1; while (l <= 4 && !(byte(p) & (0x80 >> (l - 1)))) l++; if (l > 4 || p + l >= u.length) throw new Error('id');
      let id = 0; for (let i = 0; i < l; ++i) id = id * 256 + byte(p + i);
      let q = p + l, n = 1; while (n <= 8 && !(byte(q) & (0x80 >> (n - 1)))) n++; if (n > 8) throw new Error('size');
      let size = byte(q) & (0xFF >> n); for (let i = 1; i < n; ++i) size = size * 256 + byte(q + i);
      if (q + n + size > u.length) throw new Error('past the end');
      return { id, start: q + n, size, end: q + n + size };
    };
    /** @param {number} a @param {number} b @param {(e: MkvElem) => void} f */
    const each = (a, b, f) => { for (let p = a; p < b;) { const e = at(p); f(e); p = e.end; } };
    const num = (/** @type {MkvElem} */ e) => { let v = 0; for (let i = 0; i < e.size; ++i) v = v * 256 + byte(e.start + i); return v; };
    const flt = (/** @type {MkvElem} */ e) => { const d = new DataView(u.buffer, u.byteOffset + e.start, e.size); return e.size === 4 ? d.getFloat32(0) : d.getFloat64(0); };
    const txt = (/** @type {MkvElem} */ e) => String.fromCharCode(...u.subarray(e.start, e.end));
    /** @type {MkvReadResult} */
    const out = { doc: '', ms: 0, scale: 1000000, tracks: [], blocks: [], clusters: 0, cues: [], cuesOk: true };
    const h = at(0); if (h.id !== 0x1A45DFA3) return null;
    each(h.start, h.end, e => { if (e.id === 0x4282) out.doc = txt(e); });
    const seg = at(h.end); if (seg.id !== 0x18538067) return null;
    each(seg.start, seg.end, e => {
      if (e.id === 0x1549A966) each(e.start, e.end, i => { if (i.id === 0x2AD7B1) out.scale = num(i); if (i.id === 0x4489) out.ms = flt(i); });
      else if (e.id === 0x1654AE6B) each(e.start, e.end, t => {
        if (t.id !== 0xAE) return;
        /** @type {MkvReadTrack} */
        const tr = { n: 0, type: '', codec: '', w: 0, h: 0, rate: 0, channels: 0, priv: null };
        each(t.start, t.end, f => {
          if (f.id === 0xD7) tr.n = num(f);
          else if (f.id === 0x83) tr.type = num(f) === 1 ? 'video' : num(f) === 2 ? 'audio' : 'other';
          else if (f.id === 0x86) tr.codec = txt(f);
          else if (f.id === 0x63A2) tr.priv = u.slice(f.start, f.end);
          else if (f.id === 0xE0) each(f.start, f.end, g => { if (g.id === 0xB0) tr.w = num(g); if (g.id === 0xBA) tr.h = num(g); });
          else if (f.id === 0xE1) each(f.start, f.end, g => { if (g.id === 0xB5) tr.rate = flt(g); if (g.id === 0x9F) tr.channels = num(g); });
        });
        out.tracks.push(tr);
      });
      else if (e.id === 0x1F43B675) {
        out.clusters++;
        let t0 = 0;
        /** @param {MkvElem} b @param {number} [discardNs] */
        const block = (b, discardNs = 0) => {
          const rel = (byte(b.start + 1) << 8 | byte(b.start + 2)) << 16 >> 16;
          out.blocks.push({ track: byte(b.start) & 0x7F, ms: t0 + rel, key: b.id === 0xA1 || !!(byte(b.start + 3) & 0x80), size: b.size - 4, discardNs });
        };
        each(e.start, e.end, b => {
          if (b.id === 0xE7) t0 = num(b);
          else if (b.id === 0xA3) block(b);
          else if (b.id === 0xA0) {
            /** @type {MkvElem | undefined} */
            let data;
            let discard = 0;
            each(b.start, b.end, child => {
              if (child.id === 0xA1) data = child;
              if (child.id === 0x75A2) discard = num(child);
            });
            if (data) block(data, discard);
          }
        });
      }
      else if (e.id === 0x1C53BB6B) each(e.start, e.end, c => {
        if (c.id !== 0xBB) return;
        const q = { ms: 0, pos: 0 };
        each(c.start, c.end, f => { if (f.id === 0xB3) q.ms = num(f); else if (f.id === 0xB7) each(f.start, f.end, g => { if (g.id === 0xF1) q.pos = num(g); }); });
        out.cues.push(q);
      });
    });
    // each cue points at a cluster (its place counted from the segment's first byte) that begins at the cue's time
    for (const q of out.cues) {
      let ok = false;
      try {
        const c = at(seg.start + q.pos);
        if (c.id === 0x1F43B675) each(c.start, c.end, b => { if (b.id === 0xE7 && num(b) === q.ms) ok = true; });
      } catch (e) { ok = false; }
      if (!ok) out.cuesOk = false;
    }
    return out;
  } catch (e) { return null; }
};

// A song of BARS bars (of 16 steps) at BPM (or along MAP, its tempo curve), as frames at FPS and samples at RATE, TAIL seconds of ring-out after it.
//   frames, songFrames     the film's pictures, and those the song itself takes
//   samples, stopAt        the film's samples, and the sample the song ends on (the engine is stopped there)
//   at(k)                  the first sample of frame k: frame k holds samples at(k) .. at(k + 1) - 1, no drift
//   ms                     the film's length
//   stepAt(k)              where the song is at frame k, in steps (a bar is 16)
//   frameOfBar(b)          the first frame that begins in bar b or after
const plan = (/** @type {{ bpm: number, bars: number, fps: number, rate?: number, tail?: number, map?: TempoMap | null }} */ o) => {
  const fps = o.fps === 25 ? 25 : 30, rate = o.rate || 48000, bpm = Math.max(1, Math.min(1000, +o.bpm || 120)), bars = Math.max(0, Math.floor(+o.bars || 0));
  const map = o.map || null, barSecs = 240 / bpm, secs = map ? map.secs : bars * barSecs, tail = o.tail == null ? 3 : Math.max(0, o.tail);
  const at = (/** @type {number} */ k) => Math.floor(k * rate / fps);
  const songFrames = Math.ceil(secs * fps - 1e-9), frames = songFrames + Math.round(tail * fps);
  return { fps, rate, bpm, bars, frames, songFrames, samples: at(frames), stopAt: Math.round(secs * rate), ms: frames * 1000 / fps, at,
    stepAt: (/** @type {number} */ k) => map ? map.step(k / fps) : k / fps / barSecs * 16, frameOfBar: (/** @type {number} */ b) => Math.ceil((map ? map.at(b * 16) : b * barSecs) * fps - 1e-9) };
};

/** @type {S88MkvApi} */
const X = { plan, webm, opusHead, muxParts, mux, read };
window.S88Mkv = X;
})();
