// THE VIDEO OF A SONG, MADE: song.export with video (ui/export-page.js asks for it, with the sound and the bars). The sound is that of the
// mix, and the pictures (ui/video-engine.js) are drawn a frame at a time, through the browser's encoder (ui/os/host/encoder.js).
// Defines S88VideoExport.make.
(function () {
'use strict';
const msg = window.S88L10n.t, M = window.S88, A = window.S88App;
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** @param {number} ms */
const wait = ms => new Promise(ok => setTimeout(ok, ms));
/** how loud each of 24 bands is, a third of an octave each from 50 Hz up: 0 to 255, for the things that draw the sound @param {ArrayLike<number>} x */
function bands(x) { const n = Math.min(1024, x.length), out = new Uint8Array(24); for (let b = 0; b < 24; b++) { const w = 2 * Math.PI * 50 * Math.pow(2, b / 3) / 48000, c = 2 * Math.cos(w); let p = 0, q = 0; for (let i = 0; i < n; i++) { const v = (x[i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)) + c * p - q; q = p; p = v; } const m = Math.sqrt(Math.max(0, p * p + q * q - c * p * q)) * 4 / n; out[b] = clamp(255 * (1 + Math.log10(Math.max(m, 1e-4)) / 3), 0, 255); } return out; }
/** every frame drawn at the bar the sound is at, as fast as it can be. Null when it was stopped
 * @param {any} o song.export's @param {{ from: number, to: number }} bars @param {(o: object, tell: (p: number) => void) => Promise<any>} sound the mix of them, rendered
 * @param {(p: number, words: string) => void} tell @param {AbortSignal} signal @returns {Promise<any>} { name, blob, frames, missing } */
async function make(o, bars, sound, tell, signal) {
  const X = window.S88Surface?.page?.g?.X;
  tell(0, msg('export-stage-loading-the-video')); const rooms=window.S88Rooms; if(!rooms || !X) throw Error(msg('export-the-video-did-not-load')); await rooms.need('os/host/mkv.js'); await rooms.need('os/host/encoder.js'); X.videoMods(); for (let i = 0; i < 200 && !ready(); ++i) { if (signal.aborted) return null; await wait(100); } if (signal.aborted) return null; if (!ready()) throw new Error(msg('export-the-video-did-not-load'));
  const song = JSON.parse(JSON.stringify(M.song)), a = bars.from, b = bars.to, proj = A.film.cut(song, JSON.parse(JSON.stringify(window.S88Video.project())), a, b), t0 = barSecs(M.song, a), at = Float64Array.from({ length: Math.round((b - a) * 16) + 1 }, (_, i) => barSecs(song, a + i / 16) - t0); // (as they are now, like the sound: the song can be changed meanwhile)
  let { blob, name: wav } = await sound({ ...o, mix: true, stems: false, midi: '', musicxml: '', mxl: false, format: '24', rate: 48000 }, p => tell(p * 0.3, msg('export-stage-making-the-sound'))) || {}; if (!blob || signal.aborted) return null;
  // Release the raw WAV blob and buffer immediately after decoding so they do not coexist with video encoding.
  let wavBuf = await blob.arrayBuffer(); blob = null;
  let au = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(wavBuf); wavBuf = null;
  let L = au.getChannelData(0), R = au.numberOfChannels > 1 ? au.getChannelData(1) : L;
  // SCENE references another entry in this same list, including scenes
  // beyond the last bar that only appear inside other scenes.
  const FPS = song.videoLab?.tracks.length || song.optics?.raster?.on || proj.scenes.some(sc => sc.objects?.some(o =>
    /^(?:camera|scope|synth):/.test(o.clip) || o.fx?.some(f => /^(?:scope|synth):/.test(f.with?.clip)))) ? 25 : 30;
  const plan = window.S88Mkv.plan({bpm:song.bpm,bars:b-a,fps:FPS});
  const block = plan.at(1), n = Math.ceil(au.length / block), over = A.film.held(proj, b, Math.max(0, n / FPS - at.at(-1)) * (song.bpm || 120) / 240); if (signal.aborted) { au = L = R = null; return null; }
  const [W, H] = song.videoLab?.tracks.length ? window.S88Pictures.size(song.videoLab.shape) : window.S88VideoEngine.sizeOf(proj.shape), enc = await window.S88Host.encoder({ w: W, h: H, fps: FPS, rate: 48000, scale: 1, format: o.videoFormat || 'auto', asBlob: true }); if (enc.why) throw new Error(enc.why); if (signal.aborted) { au = L = R = null; enc.close(); return null; }
  const VE = window.S88VideoEngine, cv = document.createElement('canvas'), c = cv.getContext('2d', { willReadFrequently: true }); cv.width = W; cv.height = H;
  const v = X.film, clock = x => barSecs(song, Math.min(x, b)) + Math.max(0, x - b) * 240 / (song.bpm || 120); let q = 0, missing = false;
  const draw = async (k, bar, l, r) => { let e = 0; for (let i = 0; i < l.length; i += 4) e = Math.max(e, Math.abs(l[i]), Math.abs(r[i])); await VE.exactFrame(proj, { song, making: true, signal: signal, reset: k === 0, secs: clock, selScene: 0, selObjId: '', scrubFrac: 0, syncPlayhead: true, playing: true, songBar: bar, previewTrans: null, lyrics: window.S88Video.lyrics(song, Math.min(bar, b - 0.001)), audio: { cv: window.S88NewSchool.clock(song, Math.min(bar, b - 0.001)), level: clamp(e, 0, 1), scope: l, bins: bands(l), bpm: song.bpm } }, cv); };
  const stopListening = FPS === 25 && window.S88VideoListen.print(song, L, R, t0, o.tail);
  v.on = true; // (the pictures have one clock. It is the film's until the film is done, so the drawer's stage waits)
  try {
    for (let i = 0; (!song.videoLab?.tracks.length || window.S88Pictures.needsFilm(song.videoLab)) && (missing = !proj.scenes.map(x => VE.sceneReady(x)).every(Boolean)) && i < 200; ++i) { if (signal.aborted) return null; tell(0.3, msg('export-stage-loading-the-pictures')); await wait(100); }
    if (signal.aborted) return null;
    for (let k = 0; k < n; ++k) { if (signal.aborted) return null; const t = k / FPS; while (q < at.length - 2 && at[q + 1] <= t) q++; const rest = t - at.at(-1), bar = rest < 0 ? Math.min(b - 0.001, a + (q + clamp((t - at[q]) / (at[q + 1] - at[q] || 1), 0, 1)) / 16) : Math.min(b + over - 0.001, b + rest * (song.bpm || 120) / 240); // (after its last bar the music rings, and the last picture goes on under it)
      const l = new Float32Array(block), r = new Float32Array(block); l.set(L.subarray(plan.at(k), plan.at(k+1))); r.set(R.subarray(plan.at(k), plan.at(k+1)));
      await draw(k, bar, l, r); if (signal.aborted) return null; enc.frame(new Uint8Array(c.getImageData(0, 0, W, H).data.buffer), k); enc.audio(l, r); await enc.ready(); if (k % 10 === 0) tell(0.3 + 0.7 * k / n, msg('export-stage-drawing-the-video')); }
    if (stopListening) stopListening();
    // Release decoded stereo PCM before container finalization.
    au = L = R = null;
    if (signal.aborted) return null;
    const out = await enc.end(n * 1000 / FPS), name = wav.replace(/\.\w+$/, '') + '.' + out.ext; if (signal.aborted) return null; const file = out.blob || new Blob([out.bytes], { type: out.mime }); window.S88Host.download(name, file, out.mime); return { name, blob: file, frames: n, missing };
  } catch (e) { if (signal.aborted) return null; throw e; // (stopped in the middle of a picture)
  } finally { if (stopListening) stopListening(); au = L = R = null; v.on = false; if(song.videoLab) window.S88Pictures.close(cv); enc.close(); }
}
/** the video has come, and the song has one */
const ready = () => !!(window.S88Video && window.S88VideoEngine && window.S88NewSchool && (() => { try { return window.S88Video.project().scenes.length; } catch (e) { return 0; } })());
/** seconds from the start of a song to a bar. The tempo may move, so the song's own map is asked */
const barSecs = (s, bar) => { const m = M.tempoMap(s); return m ? bar >= window.S88Edits.songBars(M.song) ? m.secs : m.at(bar * 16) : bar * 240 / (s.bpm || 120); };
window.S88VideoExport = { make };
})();
