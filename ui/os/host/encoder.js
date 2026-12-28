// STELLATE 88 system software: a browser's film encoder, put in as the host's (os/host/host.js `encoder`; spec 43.30)
// wherever there is WebCodecs: the picture through a VideoEncoder, the sound through an AudioEncoder.
// - H.264 with AAC, or any pair MP4 holds when MP4 is asked for (opts.format): a fast-start .mp4 by mp4-muxer
//   (ui/vendor/mp4-muxer.js), fetched when the first one is made.
// - VP9, VP8 or AV1 with Opus: a .webm by os/host/mkv.js, which writes Opus's delay and padding, so the sound is to the
//   sample. Any other pair is its .mkv.
// Where the browser has no WebCodecs, or none of these codecs, it says so: the reason RENDER KARAOKE gives.
// Nothing here knows the song or the chip: it is handed pictures (RGBA) and samples.
(function () {
'use strict';
if (typeof window === 'undefined' || !window.S88Host || typeof document === 'undefined' || !document.createElement) return;
const W = /** @type {any} */ (window), Mkv = W.S88Mkv;
// the codecs asked for, the first the browser codes: [WebCodecs' name, Matroska's]
const VIDEO = [['vp09.00.31.08', 'V_VP9'], ['vp8', 'V_VP8'], ['av01.0.05M.08', 'V_AV1'], ['avc1.42E01F', 'V_MPEG4/ISO/AVC']];
const VIDEO_MP4 = [['avc1.42E01F', 'V_MPEG4/ISO/AVC'], ['av01.0.05M.08', 'V_AV1'], ['vp09.00.31.08', 'V_VP9'], ['vp8', 'V_VP8']];
const AUDIO = [['opus', 'A_OPUS'], ['mp4a.40.2', 'A_AAC']];
const AUDIO_MP4 = [['mp4a.40.2', 'A_AAC'], ['opus', 'A_OPUS']];
const MP4_V = /** @type {Record<string, string>} */ ({ 'V_MPEG4/ISO/AVC': 'avc', V_VP9: 'vp9', V_AV1: 'av1' });
const MP4_A = /** @type {Record<string, string>} */ ({ A_AAC: 'aac', A_OPUS: 'opus' });
const NAME = /** @type {Record<string, string>} */ ({ V_VP9: 'VP9', V_VP8: 'VP8', V_AV1: 'AV1', 'V_MPEG4/ISO/AVC': 'H.264', A_OPUS: 'OPUS', A_AAC: 'AAC' });
/** the MP4 writer, fetched the first time */
const muxer = () => W.Mp4Muxer ? Promise.resolve(W.Mp4Muxer) : new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'vendor/mp4-muxer.js'; e.onload = () => ok(W.Mp4Muxer); e.onerror = () => { e.remove(); no(new Error(S88L10n.t('ui-encoder-the-mp4-writer-did-not-load-error'))); }; document.body.append(e); });
const turn = () => new Promise(res => { if (typeof MessageChannel === 'undefined') return setTimeout(res, 0); const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); res(null); }; c.port2.postMessage(0); });
const bytesOf = (/** @type {any} */ d) => !d ? null : d instanceof Uint8Array ? d : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d);

// Opus TOC (RFC 6716 §3.1). The last packet can include silence beyond the input.
const opusSamples = (/** @type {Uint8Array} */ data) => {
  const mode = data[0] >> 3, code = data[0] & 3;
  const size = mode < 12 ? [480,960,1920,2880][mode & 3] : mode < 16 ? 480 << (mode & 1) : 120 << (mode & 3);
  return size * (code === 0 ? 1 : code === 3 ? data[1] & 63 : 2);
};
/** Does an encoder set up like this really code a picture? One that said yes to its settings can still stop at the first one */
async function codes(/** @type {any} */ cfg, /** @type {number} */ w, /** @type {number} */ h) {
  let ok = false, bad = false;
  /** @type {any} */ let e = null;
  try {
    e = new W.VideoEncoder({ output: () => { ok = true; }, error: () => { bad = true; } });
    e.configure(cfg);
    const f = new W.VideoFrame(new Uint8Array(w * h * 4), { format: 'RGBX', codedWidth: w, codedHeight: h, timestamp: 0 });
    try { e.encode(f, { keyFrame: true }); } finally { f.close(); }
    await Promise.race([e.flush(), new Promise(res => setTimeout(res, 3000))]);
  } catch (x) { bad = true; }
  try { if (e && e.state !== 'closed') e.close(); } catch (x) { /* closed */ }
  return ok && !bad;
}
/** How many samples an AAC encoder puts before the sound. The browser does not say, and it differs, so a click is coded and looked for */
async function leadOf(/** @type {any} */ cfg) {
  const n = 24000, at = 9600, usual = 2112;
  if (typeof W.AudioDecoder !== 'function') return usual;
  try {
    /** @type {any[]} */ const packets = [];
    /** @type {any} */ let set = null;
    const e = new W.AudioEncoder({ output: (/** @type {any} */ c, /** @type {any} */ m) => { packets.push(c); if (m && m.decoderConfig) set = set || m.decoderConfig; }, error: () => {} });
    e.configure(cfg);
    const x = new Float32Array(n * 2);
    x[at] = x[n + at] = 0.9;
    const d = new W.AudioData({ format: 'f32-planar', sampleRate: cfg.sampleRate, numberOfFrames: n, numberOfChannels: 2, timestamp: 0, data: x });
    e.encode(d);
    d.close();
    await e.flush();
    e.close();
    let heard = 0, top = 0, where = -1;
    const back = new W.AudioDecoder({ output: (/** @type {any} */ a) => {
      const y = new Float32Array(a.numberOfFrames);
      a.copyTo(y, { planeIndex: 0, format: 'f32-planar' });
      for (let i = 0; i < y.length; ++i) if (Math.abs(y[i]) > top) { top = Math.abs(y[i]); where = heard + i; }
      heard += y.length;
      a.close();
    }, error: () => {} });
    back.configure(set);
    for (const p of packets) back.decode(p);
    await back.flush();
    back.close();
    const lead = where - at;
    return top > 0.05 && lead >= 0 && lead < 8192 ? lead : usual;
  } catch (x) { return usual; }
}
/** Concatenate Uint8Array parts once into a single Uint8Array. @param {Uint8Array[]} parts */
function joinParts(parts) {
  let total = 0;
  for (const p of parts) total += p.byteLength;
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.byteLength;
  }
  return out;
}
/** An MP4 whose sound begins after what its encoder put before it, and ends where the song does: an edit list in the sound's
 * track. Shifts chunk offsets that lie after moov, promoting overflowing stco tables to co64. Works on either a full MP4
 * or a standalone moov buffer placed at moovFilePos.
 * @param {Uint8Array} file @param {number} lead in samples @param {number} ms @param {number} [moovFilePos] */
function trimmed(file, lead, ms, moovFilePos) {
  const v = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const tagAt = (/** @type {number} */ p) =>
    String.fromCharCode(file[p + 4], file[p + 5], file[p + 6], file[p + 7]);
  const boxInfo = (/** @type {number} */ p, /** @type {number} */ lim) => {
    if (p + 8 > lim) return null;
    let size = v.getUint32(p), head = 8;
    if (size === 1 && p + 16 <= lim) {
      size = Number(v.getBigUint64(p + 8));
      head = 16;
    } else if (size === 0) {
      size = lim - p;
    }
    if (!Number.isFinite(size) || size < head || p + size > lim) return null;
    return { name: tagAt(p), pos: p, head, size, end: p + size };
  };
  const inside = (/** @type {number} */ p, /** @type {number} */ lim, /** @type {string} */ kind) => {
    const r = [];
    for (let q = p; q + 8 <= lim;) {
      const b = boxInfo(q, lim);
      if (!b) break;
      if (!kind || b.name === kind) r.push(b);
      q = b.end;
    }
    return r;
  };
  let moov = null;
  for (let q = 0; q + 8 <= file.length;) {
    const b = boxInfo(q, file.length);
    if (!b) return file;
    if (b.name === 'moov') { moov = b; break; }
    q = b.end;
  }
  if (!moov) return file;
  const moovAbs = moovFilePos != null ? moovFilePos : moov.pos;
  const traks = inside(moov.pos + moov.head, moov.end, 'trak');
  const kindOf = (/** @type {{ pos: number, head: number, end: number }} */ t) => {
    const mdia = inside(t.pos + t.head, t.end, 'mdia')[0];
    if (!mdia) return '';
    const hdlr = inside(mdia.pos + mdia.head, mdia.end, 'hdlr')[0];
    return hdlr && hdlr.pos + 20 <= hdlr.end ? String.fromCharCode(...file.subarray(hdlr.pos + 16, hdlr.pos + 20)) : '';
  };
  const sounTrak = traks.find(q => kindOf(q) === 'soun');
  if (!sounTrak) return file;
  const sounTkhd = inside(sounTrak.pos + sounTrak.head, sounTrak.end, 'tkhd')[0];
  if (!sounTkhd) return file;

  // Collect all stco tables inside moov and find the fixed-point set that must promote to co64.
  /** @type {{ pos: number, count: number, maxAfter: number }[]} */
  const stcos = [];
  for (const t of traks) {
    const mdia = inside(t.pos + t.head, t.end, 'mdia')[0];
    const minf = mdia && inside(mdia.pos + mdia.head, mdia.end, 'minf')[0];
    const stbl = minf && inside(minf.pos + minf.head, minf.end, 'stbl')[0];
    if (!stbl) continue;
    for (const p of inside(stbl.pos + stbl.head, stbl.end, 'stco')) {
      const count = v.getUint32(p.pos + 12);
      let maxAfter = -1;
      for (let k = 0; k < count; ++k) {
        const off = v.getUint32(p.pos + 16 + 4 * k);
        if (off >= moovAbs && off > maxAfter) maxAfter = off;
      }
      stcos.push({ pos: p.pos, count, maxAfter });
    }
  }
  const promote = new Set();
  const EDTS_LEN = 36;
  let extra = EDTS_LEN;
  for (;;) {
    let grew = false;
    for (const s of stcos) {
      if (promote.has(s.pos) || s.maxAfter < 0) continue;
      if (s.maxAfter + extra >= 0x100000000) {
        promote.add(s.pos);
        extra += s.count * 4;
        grew = true;
      }
    }
    if (!grew) break;
  }

  const durTicks = Math.ceil(ms);
  const edts = new Uint8Array(EDTS_LEN);
  const ew = new DataView(edts.buffer);
  ew.setUint32(0, EDTS_LEN);
  edts.set([101, 100, 116, 115], 4); // edts
  ew.setUint32(8, 28);
  edts.set([101, 108, 115, 116], 12); // elst
  ew.setUint32(20, 1);
  ew.setUint32(24, durTicks);
  ew.setInt32(28, lead);
  ew.setUint32(32, 0x00010000);

  const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);
  /** Rebuild a box subtree inside moov without mutating the input buffer.
   * @param {{ name: string, pos: number, head: number, size: number, end: number }} b @returns {Uint8Array[]} */
  const rebuild = b => {
    if (b.name === 'stco') {
      const n = v.getUint32(b.pos + 12);
      if (promote.has(b.pos)) {
        const buf = new Uint8Array(16 + n * 8);
        const w = new DataView(buf.buffer);
        w.setUint32(0, buf.length);
        buf.set([99, 111, 54, 52], 4); // co64
        w.setUint32(12, n);
        for (let k = 0; k < n; ++k) {
          const off = v.getUint32(b.pos + 16 + 4 * k);
          w.setBigUint64(16 + 8 * k, BigInt(off) + (off >= moovAbs ? BigInt(extra) : 0n));
        }
        return [buf];
      }
      const buf = file.slice(b.pos, b.end);
      const w = new DataView(buf.buffer);
      for (let k = 0; k < n; ++k) {
        const off = v.getUint32(b.pos + 16 + 4 * k);
        if (off >= moovAbs) w.setUint32(16 + 4 * k, off + extra);
      }
      return [buf];
    }
    if (b.name === 'co64') {
      const n = v.getUint32(b.pos + 12);
      const buf = file.slice(b.pos, b.end);
      const w = new DataView(buf.buffer);
      const lim64 = BigInt(moovAbs);
      for (let k = 0; k < n; ++k) {
        const off = v.getBigUint64(b.pos + 16 + 8 * k);
        if (off >= lim64) w.setBigUint64(16 + 8 * k, off + BigInt(extra));
      }
      return [buf];
    }
    if (b.pos === sounTkhd.pos) {
      const buf = file.slice(b.pos, b.end);
      const w = new DataView(buf.buffer);
      // (the length in the track's heading is how long it is heard: in thousandths, as the writer's film is)
      if (!buf[8]) w.setUint32(28, durTicks);
      else if (buf.length >= 44) w.setBigUint64(36, BigInt(durTicks));
      return [buf, edts];
    }
    if (CONTAINERS.has(b.name)) {
      /** @type {Uint8Array[]} */
      const kids = [];
      let bodyLen = 0;
      for (const ch of inside(b.pos + b.head, b.end, '')) {
        for (const piece of rebuild(ch)) {
          kids.push(piece);
          bodyLen += piece.byteLength;
        }
      }
      const head = new Uint8Array(8);
      const hw = new DataView(head.buffer);
      hw.setUint32(0, 8 + bodyLen);
      head.set(file.subarray(b.pos + 4, b.pos + 8), 4);
      return [joinParts([head, ...kids])];
    }
    return [file.subarray(b.pos, b.end)];
  };

  const newMoov = rebuild(moov)[0];
  if (moov.pos === 0 && moov.end === file.length) return newMoov;
  return joinParts([file.subarray(0, moov.pos), newMoov, file.subarray(moov.end)]);
}
W.S88Host._trimMp4 = trimmed;
/** @type {any} */ (window).S88Encoder = {
  open: async (/** @type {{ w: number, h: number, fps: number, rate: number, scale?: number, format?: string, asBlob?: boolean }} */ o) => {
    if (typeof W.VideoEncoder !== 'function' || typeof W.AudioEncoder !== 'function' || typeof W.VideoFrame !== 'function' || typeof W.AudioData !== 'function')
      return { why: S88L10n.t('ui-encoder-this-browser-has-no-web-codecs-why') };
    const reqFmt = o.format === 'mp4' || o.format === 'webm' ? o.format : 'auto';
    const z = Math.max(1, o.scale | 0), w = o.w * z, h = o.h * z, fps = o.fps, rate = o.rate;
    /** @type {any} */ let vc = null, /** @type {any} */ ac = null;
    // (each codec in hardware first, then as the browser likes: the codec, and so the kind of file, is the same either way)
    for (const [codec, id] of (reqFmt === 'mp4' ? VIDEO_MP4 : VIDEO)) {
      const base = Object.assign({ codec, width: w, height: h, bitrate: 3000000, framerate: fps, latencyMode: 'realtime' }, id === 'V_MPEG4/ISO/AVC' ? { avc: { format: 'avc' } } : {});
      for (const cfg of [Object.assign({ hardwareAcceleration: 'prefer-hardware' }, base), base]) {
        try { const r = await W.VideoEncoder.isConfigSupported(cfg); if (r && r.supported) { vc = { cfg, fallbackCfg: cfg === base ? null : base, id }; break; } } catch (e) { /* the next */ }
      }
      if (vc) break;
    }
    if (!vc) return { why: S88L10n.t('ui-encoder-this-browser-codes-no-film-here-why') };
    for (const [codec, id] of (reqFmt === 'mp4' ? AUDIO_MP4 : AUDIO)) {
      const cfg = { codec, sampleRate: rate, numberOfChannels: 2, bitrate: 160000 };
      try { const r = await W.AudioEncoder.isConfigSupported(cfg); if (r && r.supported) { ac = { cfg, id }; break; } } catch (e) { /* the next */ }
    }
    if (!ac) return { why: S88L10n.t('ui-encoder-this-browser-codes-no-sound-for-why') };
    const useMp4 = !!(MP4_V[vc.id] && MP4_A[ac.id]) && (reqFmt === 'mp4' || (reqFmt === 'auto' && vc.id === 'V_MPEG4/ISO/AVC' && ac.id === 'A_AAC'));
    if (reqFmt === 'mp4' && !useMp4) return { why: S88L10n.t('ui-encoder-this-browser-cannot-write-an-mp4-why') };
    if (vc.fallbackCfg && !await codes(vc.cfg, w, h)) { vc.cfg = vc.fallbackCfg; vc.fallbackCfg = null; }
    const lead = useMp4 && ac.id === 'A_AAC' ? await leadOf(ac.cfg) : 312;
    /** @type {any} */ let mp4Lib = null; if (useMp4) try { mp4Lib = await muxer(); } catch (e) { return { why: String(e && /** @type {any} */ (e).message || e) }; }
    const isWebm = !useMp4 && Mkv.webm({ codec: vc.id }, { codec: ac.id });
    /** @type {{ track: number, ms: number, us: number, dur: number, key: boolean, data: Uint8Array, meta?: any, discardNs?: number }[]} */ const chunks = [];
    /** @type {{ pos: number, data: Uint8Array }[]} */ const mp4Parts = [];
    let mp4Len = 0, closed = false;
    const mp4Write = (/** @type {Uint8Array} */ data, /** @type {number} */ pos) => {
      if (closed) return;
      if (pos === mp4Len) {
        mp4Parts.push({ pos, data });
        mp4Len += data.byteLength;
        return;
      }
      if (pos > mp4Len) {
        mp4Parts.push({ pos: mp4Len, data: new Uint8Array(pos - mp4Len) });
        mp4Parts.push({ pos, data });
        mp4Len = pos + data.byteLength;
        return;
      }
      // Patch overlapping header bytes in place (e.g. mdat size header at finalize).
      let off = 0;
      for (let i = 0; i < mp4Parts.length && off < data.byteLength; i++) {
        const part = mp4Parts[i], pEnd = part.pos + part.data.byteLength, cur = pos + off;
        if (cur >= pEnd) continue;
        if (cur < part.pos) break;
        const start = cur - part.pos, n = Math.min(data.byteLength - off, part.data.byteLength - start);
        part.data.set(data.subarray(off, off + n), start);
        off += n;
      }
      if (off < data.byteLength) {
        const tail = data.subarray(off);
        mp4Parts.push({ pos: mp4Len, data: tail });
        mp4Len += tail.byteLength;
      }
    };
    // Stream MP4 chunks directly as they arrive so long exports never retain chunks[] plus multiple full-file copies.
    const mp4Mux = useMp4
      ? new mp4Lib.Muxer({
          target: new mp4Lib.StreamTarget({ onData: mp4Write }),
          video: { codec: MP4_V[vc.id], width: w, height: h, frameRate: fps },
          audio: { codec: MP4_A[ac.id], numberOfChannels: 2, sampleRate: rate },
          fastStart: false,
          firstTimestampBehavior: 'offset',
        })
      : null;
    const vdef = Math.round(1e6 / fps);
    /** @type {Uint8Array | null} */ let vpriv = null, /** @type {Uint8Array | null} */ apriv = null, /** @type {any} */ vmeta = null, /** @type {any} */ ameta = null, /** @type {any} */ failed = null, frames = 0, packets = 0, samples = 0, last = performance.now();
    const fail = (/** @type {any} */ e) => { failed = failed || e || new Error(S88L10n.t('ui-encoder-the-encoder-stopped-error')); };
    const take = (/** @type {number} */ track) => (/** @type {any} */ c, /** @type {any} */ meta) => {
      if (closed || failed) return;
      const data = new Uint8Array(c.byteLength); c.copyTo(data);
      const d = meta && meta.decoderConfig && meta.decoderConfig.description;
      if (d && track === 1 && !vpriv) vpriv = bytesOf(d);
      if (d && track === 2 && !apriv) apriv = bytesOf(d);
      if (meta && meta.decoderConfig && track === 1 && !vmeta) vmeta = meta;
      if (meta && meta.decoderConfig && track === 2 && !ameta) ameta = meta;
      if (mp4Mux) {
        try {
          if (track === 1) {
            // (VP9 in an MP4 has to say its colours, which not every browser does)
            const made = (vmeta || meta || {}).decoderConfig;
            const cfgMeta = frames ? undefined : {
              decoderConfig: {
                codec: vc.cfg.codec, codedWidth: w, codedHeight: h,
                ...(vpriv ? { description: vpriv } : {}), ...made,
                ...(vc.id === 'V_VP9' && !(made && made.colorSpace) ? { colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } } : {}),
              },
            };
            mp4Mux.addVideoChunkRaw(data, c.type === 'key' ? 'key' : 'delta', Math.max(0, c.timestamp), c.duration || vdef, cfgMeta);
          } else {
            const head = ac.id === 'A_OPUS' ? apriv || Mkv.opusHead(2, rate, 312) : apriv;
            const made = (ameta || meta || {}).decoderConfig;
            const cfgMeta = packets ? undefined : {
              decoderConfig: { codec: ac.cfg.codec, numberOfChannels: 2, sampleRate: rate, ...made, ...(head ? { description: head } : {}) },
            };
            const dur = c.duration || (ac.id === 'A_OPUS' ? Math.round(opusSamples(data) * 1e6 / 48000) : Math.round(1024 * 1e6 / rate));
            mp4Mux.addAudioChunkRaw(data, 'key', Math.max(0, c.timestamp), dur, cfgMeta);
          }
        } catch (e) { fail(e); return; }
      } else {
        chunks.push({ track, ms: c.timestamp / 1000, us: c.timestamp, dur: c.duration || 0, key: c.type === 'key', data, meta: meta || undefined });
      }
      if (track === 1) frames++; else packets++;
    };
    const ve = new W.VideoEncoder({ output: take(1), error: fail }), ae = new W.AudioEncoder({ output: take(2), error: fail });
    try {
      try { ve.configure(vc.cfg); } catch (e) {
        if (!vc.fallbackCfg) throw e;
        vc.cfg = vc.fallbackCfg; vc.fallbackCfg = null;
        ve.configure(vc.cfg);
      }
      ae.configure(ac.cfg);
    } catch (e) { return { why: S88L10n.t('ui-encoder-the-browser-s-encoder-would-not-why', { value: String(String(e && /** @type {any} */ (e).message || e)) }) }; }
    const big = z > 1 ? new Uint32Array(w * h) : null;
    return {
      kind: (useMp4 ? 'MP4 ' : isWebm ? 'WEBM ' : 'MKV ') + NAME[vc.id] + ' + ' + NAME[ac.id],
      /** a picture, o.w by o.h RGBA: each of its pixels z by z in the film @param {Uint8Array} rgba @param {number} k */
      frame(rgba, k) {
        if (failed) throw failed;
        let buf = /** @type {any} */ (rgba);
        if (big) {
          const src = new Uint32Array(rgba.buffer, rgba.byteOffset, o.w * o.h);
          for (let y = 0; y < o.h; ++y) { const row = y * z * w; for (let x = 0, q = row; x < o.w; ++x) { const p = src[y * o.w + x]; for (let i = 0; i < z; ++i) big[q++] = p; } for (let i = 1; i < z; ++i) big.copyWithin(row + i * w, row, row + w); }
          buf = big;
        }
        const f = new W.VideoFrame(buf, { format: 'RGBX', codedWidth: w, codedHeight: h, timestamp: Math.round(k * 1e6 / fps), duration: Math.round(1e6 / fps) });
        try { ve.encode(f, { keyFrame: k % (fps * 2) === 0 }); } finally { f.close(); }
      },
      /** @param {Float32Array} l @param {Float32Array} r */
      audio(l, r) {
        if (failed) throw failed;
        const n = l.length, data = new Float32Array(n * 2); data.set(l, 0); data.set(r, n);
        const d = new W.AudioData({ format: 'f32-planar', sampleRate: rate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(samples * 1e6 / rate), data });
        samples += n;
        try { ae.encode(d); } finally { d.close(); }
      },
      // room for more: the page's turn every 30 ms or so (its redraw, a press on STOP), and the encoders' queues short
      async ready() {
        if (performance.now() - last < 30 && ve.encodeQueueSize < 8) return;
        do { await turn(); } while (!failed && (ve.encodeQueueSize > 4 || ae.encodeQueueSize > 16));
        last = performance.now();
      },
      /** @param {number} ms the film's length */
      async end(ms) {
        await ve.flush(); await ae.flush(); if (failed) throw failed;
        try { ve.close(); ae.close(); } catch (e) { /* closed */ }
        const head = ac.id === 'A_OPUS' ? apriv || Mkv.opusHead(2, rate, 312) : apriv;
        if (mp4Mux) {
          mp4Mux.finalize();
          closed = true;
          const before = ac.id === 'A_OPUS' && head ? head[10] | head[11] << 8 : lead;
          // Patch only the trailing moov box with the AAC/Opus edit list — zero copy of mdat.
          for (let i = mp4Parts.length - 1; i >= 0; --i) {
            const p = mp4Parts[i].data;
            if (p.byteLength >= 8 && p[4] === 109 && p[5] === 111 && p[6] === 111 && p[7] === 118) {
              mp4Parts[i].data = trimmed(p, before, samples * 1000 / rate, mp4Parts[i].pos);
              break;
            }
          }
          const rawParts = mp4Parts.map(p => p.data);
          mp4Parts.length = 0;
          if (o.asBlob) {
            const blob = new Blob(/** @type {BlobPart[]} */ (rawParts), { type: 'video/mp4' });
            return { blob, bytes: new Uint8Array(0), mime: 'video/mp4', ext: 'mp4', frames, packets };
          }
          const bytes = joinParts(rawParts);
          return { bytes, mime: 'video/mp4', ext: 'mp4', frames, packets };
        }
        closed = true;
        const skip = ac.id === 'A_OPUS' && head ? (head[10] | head[11] << 8) : 0;
        if (ac.id === 'A_OPUS') {
          let decoded = 0, tail;
          for (const c of chunks) if (c.track === 2) { decoded += opusSamples(c.data); tail = c; }
          const extra = decoded - skip - Math.round(samples * 48000 / rate);
          if (tail && extra > 0 && extra < opusSamples(tail.data)) tail.discardNs = Math.round(extra * 1e9 / 48000);
        }
        const mime = isWebm ? 'video/webm' : 'video/x-matroska', ext = isWebm ? 'webm' : 'mkv';
        const parts = Mkv.muxParts
          ? Mkv.muxParts({ video: { codec: vc.id, w, h, fps, priv: vc.id === 'V_MPEG4/ISO/AVC' ? vpriv : null },
              audio: { codec: ac.id, rate, channels: 2, priv: head, delayNs: skip * 1e9 / 48000, prerollNs: ac.id === 'A_OPUS' ? 80000000 : 0 }, chunks, ms, app: 'STELLATE 88 VSE-88' })
          : [Mkv.mux({ video: { codec: vc.id, w, h, fps, priv: vc.id === 'V_MPEG4/ISO/AVC' ? vpriv : null },
              audio: { codec: ac.id, rate, channels: 2, priv: head, delayNs: skip * 1e9 / 48000, prerollNs: ac.id === 'A_OPUS' ? 80000000 : 0 }, chunks, ms, app: 'STELLATE 88 VSE-88' })];
        chunks.length = 0;
        if (o.asBlob) {
          const blob = new Blob(parts, { type: mime });
          return { blob, bytes: new Uint8Array(0), mime, ext, frames, packets };
        }
        const bytes = parts.length === 1 ? parts[0] : joinParts(parts);
        return { bytes, mime, ext, frames, packets };
      },
      close() {
        closed = true;
        mp4Parts.length = 0;
        chunks.length = 0;
        try { if (ve.state !== 'closed') ve.close(); if (ae.state !== 'closed') ae.close(); } catch (e) { /* closed */ }
      },
    };
  },
};
})();
