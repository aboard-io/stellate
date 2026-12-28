// STELLATE 88 system software: the browser's own services, put in as the host's (os/host/host.js) wherever there is
// a page: the file picker and the download. A native app puts in its own (a document picker, a share sheet); the
// headless host has neither.
(function () {
'use strict';
if (typeof document === 'undefined' || !document.createElement) return;
// A private player shares the factory code, never the editor's document.
if (!window.__JUCE__) window.S88Host.openStudio = (name,src) => {
  const dialog=document.createElement('dialog'), frame=document.createElement('iframe');
  dialog.className='studio-preview';
  dialog.setAttribute('aria-label',S88L10n.t('ui-browser-name-studio-spoken', { name: String(name) }));
  frame.title=name;
  if (src) frame.dataset.source=src;
  frame.src='?studio='+(src?'preview':encodeURIComponent(name));
  dialog.append(frame);
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  dialog.addEventListener('keydown',e=>e.stopPropagation());
};
// the microphone, for karaoke's live line (os/app/karaoke.js): a stream into an analyser, whose newest window is read
// each frame. Nothing is recorded or kept, and nothing of it reaches the speakers.
/** @type {{ ctx: AudioContext, stream: MediaStream, an: AnalyserNode, buf: Float32Array } | null} */
let mic = null;
const micOff = () => { if (!mic) return; try { mic.stream.getTracks().forEach(t => t.stop()); mic.ctx.close(); } catch (e) { /* (already gone) */ } mic = null; };
/** @type {Map<string, Promise<boolean>>} */
const scripts = new Map();
const script = (/** @type {string} */ src) => new Promise(resolve => {
  try {
    const s = document.createElement('script'); s.src = src; s.async = true;
    s.onload = () => resolve(true); s.onerror = () => resolve(false);
    document.head.appendChild(s);
  } catch (e) { resolve(false); }
});
window.S88Host.use({
  /** films, by the browser's own codecs (os/host/encoder.js) */
  encoder: (/** @type {any} */ o) => /** @type {any} */ (window).S88Encoder.open(o),
  hidden: () => !!document.hidden,
  script: (/** @type {string} */ src) => { let p = scripts.get(src); if (!p) scripts.set(src, p = script(src)); return p; },
  mic: async (/** @type {boolean} */ on) => {
    micOff(); if (!on) return false;
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const ctx = new (window.AudioContext || /** @type {any} */ (window).webkitAudioContext)(), an = ctx.createAnalyser(); an.fftSize = 2048;
      ctx.createMediaStreamSource(stream).connect(an);
      mic = { ctx, stream, an, buf: new Float32Array(an.fftSize) }; return true;
    } catch (e) { micOff(); return false; }
  },
  micRead: () => { if (!mic) return null; mic.an.getFloatTimeDomainData(/** @type {any} */ (mic.buf)); return { buf: mic.buf, rate: mic.ctx.sampleRate }; },
  // a file the person picks: an <input type=file>, clicked; its bytes when they choose one
  pickFile: (/** @type {string[]} */ exts) => new Promise(resolve => {
    try {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = (exts || []).map(e => '.' + e).join(',');
      inp.style.display = 'none'; document.body.appendChild(inp);
      inp.addEventListener('change', async () => { const f = inp.files && inp.files[0]; inp.remove(); if (!f) return resolve(null); resolve({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }); });
      inp.click();
    } catch (e) { resolve(null); }
  }),
  // a download the page starts: an <a download> on a blob (not a data: address, which some browsers refuse past a size)
  download: (/** @type {string} */ name, /** @type {Uint8Array | Blob} */ bytes, /** @type {string} */ mime) => {
    try {
      const blob = bytes instanceof Blob
        ? bytes
        : new Blob([bytes.buffer instanceof ArrayBuffer ? /** @type {Uint8Array<ArrayBuffer>} */ (bytes) : bytes.slice()], { type: mime || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return true;
    } catch (e) { return false; }
  },
});
})();
