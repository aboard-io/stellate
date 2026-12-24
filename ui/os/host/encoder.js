// STELLATE 88 system software: a browser's film encoder, put in as the host's (os/host/host.js `encoder`; spec 43.30)
// wherever there is WebCodecs: the picture through a VideoEncoder, the sound through an AudioEncoder, their coded
// frames written as a WebM by os/host/mkv.js (VP9, VP8 or AV1 with Opus), or as a Matroska file where the browser
// codes only H.264 or AAC. Where the browser has no WebCodecs, or none of these codecs, it says so: the reason RENDER
// KARAOKE gives. Nothing here knows the song or the chip: it is handed pictures (RGBA) and samples.
(function () {
'use strict';
if (typeof window === 'undefined' || !window.S88Host || typeof document === 'undefined' || !document.createElement) return;
const W = /** @type {any} */ (window), Mkv = W.S88Mkv;
// the codecs asked for, the first the browser codes: [WebCodecs' name, Matroska's]
const VIDEO = [['vp09.00.31.08', 'V_VP9'], ['vp8', 'V_VP8'], ['av01.0.05M.08', 'V_AV1'], ['avc1.42E01F', 'V_MPEG4/ISO/AVC']];
const AUDIO = [['opus', 'A_OPUS'], ['mp4a.40.2', 'A_AAC']];
const NAME = /** @type {Record<string, string>} */ ({ V_VP9: 'VP9', V_VP8: 'VP8', V_AV1: 'AV1', 'V_MPEG4/ISO/AVC': 'H.264', A_OPUS: 'OPUS', A_AAC: 'AAC' });
const turn = () => new Promise(res => { if (typeof MessageChannel === 'undefined') return setTimeout(res, 0); const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); res(null); }; c.port2.postMessage(0); });
const bytesOf = (/** @type {any} */ d) => !d ? null : d instanceof Uint8Array ? d : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d);

// Opus TOC (RFC 6716 §3.1). The last packet can include silence beyond the input.
const opusSamples = (/** @type {Uint8Array} */ data) => {
  const mode = data[0] >> 3, code = data[0] & 3;
  const size = mode < 12 ? [480,960,1920,2880][mode & 3] : mode < 16 ? 480 << (mode & 1) : 120 << (mode & 3);
  return size * (code === 0 ? 1 : code === 3 ? data[1] & 63 : 2);
};
window.S88Host.use({
  encoder: async (/** @type {{ w: number, h: number, fps: number, rate: number, scale?: number }} */ o) => {
    if (typeof W.VideoEncoder !== 'function' || typeof W.AudioEncoder !== 'function' || typeof W.VideoFrame !== 'function' || typeof W.AudioData !== 'function')
      return { why: 'This browser has no WebCodecs. A recent Chrome, Edge or Firefox renders films' };
    const z = Math.max(1, o.scale | 0), w = o.w * z, h = o.h * z, fps = o.fps, rate = o.rate;
    /** @type {any} */ let vc = null, /** @type {any} */ ac = null;
    let hwVc = null, defVc = null;
    for (const [codec, id] of VIDEO) {
      const baseCfg = Object.assign({ codec, width: w, height: h, bitrate: 3000000, framerate: fps, latencyMode: 'realtime' }, id === 'V_MPEG4/ISO/AVC' ? { avc: { format: 'avc' } } : {});
      const hwCfg = Object.assign({}, baseCfg, { hardwareAcceleration: 'prefer-hardware' });
      try { const r = await W.VideoEncoder.isConfigSupported(hwCfg); if (r && r.supported) { hwVc = { cfg: hwCfg, fallbackCfg: baseCfg, id }; break; } } catch (e) { /* try default */ }
      if (!defVc) {
        try { const r = await W.VideoEncoder.isConfigSupported(baseCfg); if (r && r.supported) defVc = { cfg: baseCfg, fallbackCfg: null, id }; } catch (e) { /* the next */ }
      }
    }
    vc = hwVc || defVc;
    if (!vc) return { why: 'This browser codes no film here (VP9, VP8, AV1 or H.264)' };
    for (const [codec, id] of AUDIO) {
      const cfg = { codec, sampleRate: rate, numberOfChannels: 2, bitrate: 160000 };
      try { const r = await W.AudioEncoder.isConfigSupported(cfg); if (r && r.supported) { ac = { cfg, id }; break; } } catch (e) { /* the next */ }
    }
    if (!ac) return { why: 'This browser codes no sound for a film here (Opus or AAC)' };
    /** @type {{ track: number, ms: number, key: boolean, data: Uint8Array, discardNs?: number }[]} */ const chunks = [];
    /** @type {Uint8Array | null} */ let vpriv = null, /** @type {Uint8Array | null} */ apriv = null, /** @type {any} */ failed = null, frames = 0, packets = 0, samples = 0, last = performance.now();
    const take = (/** @type {number} */ track) => (/** @type {any} */ c, /** @type {any} */ meta) => {
      const data = new Uint8Array(c.byteLength); c.copyTo(data);
      const d = meta && meta.decoderConfig && meta.decoderConfig.description;
      if (d && track === 1 && !vpriv) vpriv = bytesOf(d); if (d && track === 2 && !apriv) apriv = bytesOf(d);
      chunks.push({ track, ms: c.timestamp / 1000, key: c.type === 'key', data }); if (track === 1) frames++; else packets++;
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
      kind: (Mkv.webm({ codec: vc.id }, { codec: ac.id }) ? 'WEBM ' : 'MKV ') + NAME[vc.id] + ' + ' + NAME[ac.id],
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
        const head = ac.id === 'A_OPUS' ? apriv || Mkv.opusHead(2, rate, 312) : apriv, webm = Mkv.webm({ codec: vc.id }, { codec: ac.id });
        const skip = ac.id === 'A_OPUS' && head ? (head[10] | head[11] << 8) : 0;
        if (ac.id === 'A_OPUS') {
          let decoded = 0, tail;
          for (const c of chunks) if (c.track === 2) { decoded += opusSamples(c.data); tail = c; }
          const extra = decoded - skip - Math.round(samples * 48000 / rate);
          if (tail && extra > 0 && extra < opusSamples(tail.data)) tail.discardNs = Math.round(extra * 1e9 / 48000);
        }
        const bytes = Mkv.mux({ video: { codec: vc.id, w, h, fps, priv: vc.id === 'V_MPEG4/ISO/AVC' ? vpriv : null },
          audio: { codec: ac.id, rate, channels: 2, priv: head, delayNs: skip * 1e9 / 48000, prerollNs: ac.id === 'A_OPUS' ? 80000000 : 0 }, chunks, ms, app: 'STELLATE 88 VSE-88' });
        return { bytes, mime: webm ? 'video/webm' : 'video/x-matroska', ext: webm ? 'webm' : 'mkv', frames, packets };
      },
      close() { try { if (ve.state !== 'closed') ve.close(); if (ae.state !== 'closed') ae.close(); } catch (e) { /* closed */ } },
    };
  },
});
})();
