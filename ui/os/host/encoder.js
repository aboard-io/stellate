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
const muxer = () => W.Mp4Muxer ? Promise.resolve(W.Mp4Muxer) : new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'vendor/mp4-muxer.js'; e.onload = () => ok(W.Mp4Muxer); e.onerror = () => { e.remove(); no(new Error('The MP4 writer did not load')); }; document.body.append(e); });
const turn = () => new Promise(res => { if (typeof MessageChannel === 'undefined') return setTimeout(res, 0); const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); res(null); }; c.port2.postMessage(0); });
const bytesOf = (/** @type {any} */ d) => !d ? null : d instanceof Uint8Array ? d : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d);

// Opus TOC (RFC 6716 §3.1). The last packet can include silence beyond the input.
const opusSamples = (/** @type {Uint8Array} */ data) => {
  const mode = data[0] >> 3, code = data[0] & 3;
  const size = mode < 12 ? [480,960,1920,2880][mode & 3] : mode < 16 ? 480 << (mode & 1) : 120 << (mode & 3);
  return size * (code === 0 ? 1 : code === 3 ? data[1] & 63 : 2);
};
window.S88Host.use({
  encoder: async (/** @type {{ w: number, h: number, fps: number, rate: number, scale?: number, format?: string }} */ o) => {
    if (typeof W.VideoEncoder !== 'function' || typeof W.AudioEncoder !== 'function' || typeof W.VideoFrame !== 'function' || typeof W.AudioData !== 'function')
      return { why: 'This browser has no WebCodecs. A recent Chrome, Edge or Firefox renders films' };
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
    if (!vc) return { why: 'This browser codes no film here (VP9, VP8, AV1 or H.264)' };
    for (const [codec, id] of (reqFmt === 'mp4' ? AUDIO_MP4 : AUDIO)) {
      const cfg = { codec, sampleRate: rate, numberOfChannels: 2, bitrate: 160000 };
      try { const r = await W.AudioEncoder.isConfigSupported(cfg); if (r && r.supported) { ac = { cfg, id }; break; } } catch (e) { /* the next */ }
    }
    if (!ac) return { why: 'This browser codes no sound for a film here (Opus or AAC)' };
    const useMp4 = !!(MP4_V[vc.id] && MP4_A[ac.id]) && (reqFmt === 'mp4' || (reqFmt === 'auto' && vc.id === 'V_MPEG4/ISO/AVC' && ac.id === 'A_AAC'));
    /** @type {any} */ let mp4Lib = null; if (useMp4) try { mp4Lib = await muxer(); } catch (e) { return { why: String(e && /** @type {any} */ (e).message || e) }; }
    const isWebm = !useMp4 && Mkv.webm({ codec: vc.id }, { codec: ac.id });
    /** @type {{ track: number, ms: number, us: number, dur: number, key: boolean, data: Uint8Array, meta?: any, discardNs?: number }[]} */ const chunks = [];
    /** @type {Uint8Array | null} */ let vpriv = null, /** @type {Uint8Array | null} */ apriv = null, /** @type {any} */ vmeta = null, /** @type {any} */ ameta = null, /** @type {any} */ failed = null, frames = 0, packets = 0, samples = 0, last = performance.now();
    const take = (/** @type {number} */ track) => (/** @type {any} */ c, /** @type {any} */ meta) => {
      const data = new Uint8Array(c.byteLength); c.copyTo(data);
      const d = meta && meta.decoderConfig && meta.decoderConfig.description;
      if (d && track === 1 && !vpriv) vpriv = bytesOf(d);
      if (d && track === 2 && !apriv) apriv = bytesOf(d);
      if (meta && meta.decoderConfig && track === 1 && !vmeta) vmeta = meta;
      if (meta && meta.decoderConfig && track === 2 && !ameta) ameta = meta;
      chunks.push({ track, ms: c.timestamp / 1000, us: c.timestamp, dur: c.duration || 0, key: c.type === 'key', data, meta: meta || undefined });
      if (track === 1) frames++; else packets++;
    };
    const fail = (/** @type {any} */ e) => { failed = failed || e || new Error('the encoder stopped'); };
    const ve = new W.VideoEncoder({ output: take(1), error: fail }), ae = new W.AudioEncoder({ output: take(2), error: fail });
    try {
      try { ve.configure(vc.cfg); } catch (e) {
        if (!vc.fallbackCfg) throw e;
        vc.cfg = vc.fallbackCfg; vc.fallbackCfg = null;
        ve.configure(vc.cfg);
      }
      ae.configure(ac.cfg);
    } catch (e) { return { why: 'The browser\'s encoder would not start: ' + String(e && /** @type {any} */ (e).message || e) }; }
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
        if (useMp4) {
          const target = new mp4Lib.ArrayBufferTarget();
          const mux = new mp4Lib.Muxer({
            target,
            video: { codec: MP4_V[vc.id], width: w, height: h, frameRate: fps },
            audio: { codec: MP4_A[ac.id], numberOfChannels: 2, sampleRate: rate },
            fastStart: 'in-memory',
            firstTimestampBehavior: 'offset',
          });
          const vlist = chunks.filter(c => c.track === 1).sort((a, b) => a.us - b.us);
          const alist = chunks.filter(c => c.track === 2).sort((a, b) => a.us - b.us);
          const vdef = Math.round(1e6 / fps);
          vlist.forEach((c, i) => {
            const meta = i === 0 ? (vmeta || c.meta || (vpriv ? { decoderConfig: { codec: vc.cfg.codec, codedWidth: w, codedHeight: h, description: vpriv } } : undefined)) : undefined;
            mux.addVideoChunkRaw(c.data, c.key ? 'key' : 'delta', c.us, c.dur || vdef, meta);
          });
          alist.forEach((c, i) => {
            const meta = i === 0 ? (ameta || c.meta || (head ? { decoderConfig: { codec: ac.cfg.codec, numberOfChannels: 2, sampleRate: rate, description: head } } : undefined)) : undefined;
            const dur = c.dur || (ac.id === 'A_OPUS' ? Math.round(opusSamples(c.data) * 1e6 / 48000) : Math.round(1024 * 1e6 / rate));
            mux.addAudioChunkRaw(c.data, 'key', c.us, dur, meta);
          });
          mux.finalize();
          return { bytes: new Uint8Array(target.buffer), mime: 'video/mp4', ext: 'mp4', frames, packets };
        }
        const skip = ac.id === 'A_OPUS' && head ? (head[10] | head[11] << 8) : 0;
        if (ac.id === 'A_OPUS') {
          let decoded = 0, tail;
          for (const c of chunks) if (c.track === 2) { decoded += opusSamples(c.data); tail = c; }
          const extra = decoded - skip - Math.round(samples * 48000 / rate);
          if (tail && extra > 0 && extra < opusSamples(tail.data)) tail.discardNs = Math.round(extra * 1e9 / 48000);
        }
        const bytes = Mkv.mux({ video: { codec: vc.id, w, h, fps, priv: vc.id === 'V_MPEG4/ISO/AVC' ? vpriv : null },
          audio: { codec: ac.id, rate, channels: 2, priv: head, delayNs: skip * 1e9 / 48000, prerollNs: ac.id === 'A_OPUS' ? 80000000 : 0 }, chunks, ms, app: 'STELLATE 88 VSE-88' });
        return { bytes, mime: isWebm ? 'video/webm' : 'video/x-matroska', ext: isWebm ? 'webm' : 'mkv', frames, packets };
      },
      close() { try { if (ve.state !== 'closed') ve.close(); if (ae.state !== 'closed') ae.close(); } catch (e) { /* closed */ } },
    };
  },
});
})();
