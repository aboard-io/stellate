// STELLATE 88 system software: the browser's own services, put in as the host's (os/host/host.js) wherever there is
// a page: the file picker and the download. A native app puts in its own (a document picker, a share sheet); the
// headless host has neither.
(function () {
'use strict';
if (typeof document === 'undefined' || !document.createElement) return;
window.S88Host.textMask = (PT,name,size,s) => {
  const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
  if(!ctx?.measureText) return null;
  const face=PT.font(name,size);
  ctx.font=face;
  const width=ctx.measureText(s).width;
  const w=canvas.width=Math.max(1,Math.ceil(Math.min(width,PT.W*2)+size*.6)),h=canvas.height=Math.ceil(size*1.6);
  ctx.font=face;
  PT.letter(ctx,name,s,size*.3,size*1.15,size);
  const data=ctx.getImageData(0,0,w,h).data,mask=new Uint8Array(w*h);
  for(let i=0;i<mask.length;i++) mask[i]=data[i*4+3]||0;
  return {w,h,width,mask};
};
window.S88Host.fontReady = font => document.fonts?.check(font);
// A private player shares the factory code, never the editor's document.
if (!window.__S88_APP__) window.S88Host.openStudio = (name,src) => {
  const dialog=document.createElement('dialog'), frame=document.createElement('iframe');
  dialog.className='studio-preview';
  dialog.setAttribute('aria-label',name+' studio');
  frame.title=name;
  if (src) frame.dataset.source=src;
  frame.src='?studio='+(src?'preview':encodeURIComponent(name));
  dialog.append(frame);
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  dialog.addEventListener('keydown',e=>e.stopPropagation());
};
// the microphone, for karaoke's live line (video-panel.js): a stream into an analyser, whose newest window is read
// each frame. Nothing is recorded or kept, and nothing of it reaches the speakers.
/** @type {AudioContext | null} */ let clicks = null;
/** what the browser was allowed of MIDI, for a page that hears a keyboard itself @type {MIDIAccess | null} */ let midi = null;
/** @type {((list: S88Device[]) => void) | null} */ let midiChanged = null;
/** the keyboard that is heard so @type {{ port: MIDIInput, to: (e: MIDIMessageEvent) => void } | null} */ let heardPort = null;
const midiList = () => [...midi?.inputs.values() || []].filter(x => x.state !== 'disconnected').map(x => ({ id: x.id, name: x.name || '' }));
/** @type {{ ctx: AudioContext, stream: MediaStream, an: AnalyserNode, buf: Float32Array<ArrayBuffer> } | null} */
let mic = null;
let karaoke = {};
const micOff = () => {
  window.S88.mic.release(karaoke);
  karaoke = {};
  void mic?.ctx.close();
  mic = null;
};
/** @type {Map<string, Promise<boolean>>} */
const scripts = new Map();
const script = (/** @type {string} */ src) => new Promise(resolve => {
  try {
    const s = document.createElement('script'); s.src = src; s.async = true;
    s.onload = () => resolve(true); s.onerror = () => resolve(false);
    document.head.appendChild(s);
  } catch (e) { resolve(false); }
});
// a sound by itself, one at a time: tones with a few partials, so that two beat when they are not in tune, or samples
/** @type {AudioContext | null} */
let ears = null;
/** @type {{ out: GainNode, nodes: AudioScheduledSourceNode[] } | null} */
let sounding = null;
const soundOff = () => {
  const was = sounding; sounding = null;
  if (!was || !ears) return;
  was.out.gain.cancelScheduledValues(ears.currentTime);
  was.out.gain.setTargetAtTime(0, ears.currentTime, 0.02);
  for (const n of was.nodes) try { n.stop(ears.currentTime + 0.15); } catch { /* it had ended */ }
};
const PARTIALS = new Float32Array([0, 1, 0.5, 0.33, 0.2, 0.12, 0.08]);
/** @param {AudioContext} ac @param {GainNode} out @param {S88Tone} tone */
const toneOn = (ac, out, { hz, at = 0, len = 0.5, level = 0.16 }) => {
  const o = ac.createOscillator(), v = ac.createGain(), from = ac.currentTime + at;
  o.setPeriodicWave(ac.createPeriodicWave(new Float32Array(PARTIALS.length), PARTIALS));
  o.frequency.value = hz;
  v.gain.setValueAtTime(0, from); v.gain.linearRampToValueAtTime(level, from + 0.012); v.gain.setTargetAtTime(0, from + len * 0.5, len * 0.22);
  o.connect(v).connect(out); o.start(from); o.stop(from + len * 1.8);
  return o;
};
/** @param {AudioContext} ac @param {GainNode} out @param {S88Sound} sound */
const samplesOn = (ac, out, { left, right = left, rate = 48000, gain = 1, fade = 0, secs }) => {
  if (!left || !right) return [];
  const b = ac.createBuffer(2, left.length, rate), n = ac.createBufferSource(), v = ac.createGain(), now = ac.currentTime;
  b.copyToChannel(/** @type {Float32Array<ArrayBuffer>} */ (left), 0); b.copyToChannel(/** @type {Float32Array<ArrayBuffer>} */ (right), 1);
  n.buffer = b;
  const long = Math.min(b.duration, secs ?? b.duration), edge = Math.min(fade, long / 3);
  v.gain.setValueAtTime(edge ? 0 : gain, now);
  if (edge) { v.gain.linearRampToValueAtTime(gain, now + edge); v.gain.setValueAtTime(gain, now + long - edge); v.gain.linearRampToValueAtTime(0, now + long); }
  n.connect(v).connect(out); n.start(now, 0, long);
  return [n];
};
/** @type {{ changed(songs: string[], on: number): void, flip(on: number): void, close(): void } | null} */
let comparing = null;
window.S88Host.use({
  // the library's own way of hearing a song beside this one (ui/audition.js)
  hear: o => {
    const Au = Reflect.get(window, 'S88Audition');
    if (!Au) return Promise.resolve(false);
    if (o?.still) return Au.page.still(o.id, o.song, o.media || [], o.gain ?? 1);
    if (o) return Au.page.play(o.id, o.song, o.media || [], o.section != null ? { section: o.section } : o.at || 0, o.gain ?? 1);
    return Promise.resolve(Au.page.stop()).then(() => false);
  },
  decode: async (bytes, rate = 48000) => {
    const b = await new OfflineAudioContext(2, 1, rate).decodeAudioData(bytes).catch(() => null);
    return b && { left: b.getChannelData(0), right: b.getChannelData(Math.min(1, b.numberOfChannels - 1)), rate: b.sampleRate };
  },
  sungParts: f => { const web = Reflect.get(window, 'S88Web'); if (web) web.onSungPart = f || undefined; },
  compare: (o, tell = () => {}) => {
    if (!o) { comparing?.close(); comparing = null; return false; }
    if (!o.songs) { comparing?.flip(o.on); return !!comparing; }
    if (comparing) comparing.changed(o.songs, o.on);
    else comparing = Reflect.get(window, 'S88FxCompare').monitor(o, tell, window.S88App.referenceMath);
    return true;
  },
  band: song => { const Au = Reflect.get(window, 'S88Audition'); return Au ? Au.band(song) : Promise.resolve(false); },
  press: (t, n, vel, heard) => { Reflect.get(window, 'S88Audition')?.press(t, n, vel, heard); },
  sound: async (o, over) => {
    soundOff();
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!o || !Ctor) return false;
    const ac = ears ||= new Ctor(), out = ac.createGain();
    /** @type {NonNullable<typeof sounding>} */
    const mine = sounding = { out, nodes: [] };
    // (a browser may never answer, before the first press on its page)
    await Promise.race([ac.resume(), new Promise(r => setTimeout(r, 1000))]);
    if (sounding !== mine) return false;
    if (ac.state !== 'running') { sounding = null; return false; }
    out.connect(ac.destination);
    mine.nodes = o.tones ? o.tones.map(x => toneOn(ac, out, x)) : samplesOn(ac, out, o);
    let left = mine.nodes.length;
    for (const n of mine.nodes) n.onended = () => {
      if (--left) return;
      out.disconnect();
      if (sounding === mine) { sounding = null; over?.(); }
    };
    return left > 0;
  },
  /** films, by the browser's own codecs (os/host/encoder.js) */
  encoder: o => window.S88Encoder ? window.S88Encoder.open(o) : Promise.resolve({ why: 'No film encoder on this machine' }),
  hidden: () => !!document.hidden,
  kept: name => { try { return localStorage.getItem(name); } catch { return null; } },
  keep: (name, text) => { try { if (text == null) localStorage.removeItem(name); else localStorage.setItem(name, text); return true; } catch { return false; } },
  script: src => { let p = scripts.get(src); if (!p) scripts.set(src, p = script(src)); return p; },
  mic: async on => {
    micOff(); if (!on) return false;
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      const owner = karaoke, stream = await window.S88.mic.acquire(owner, navigator.mediaDevices);
      if (!stream || owner !== karaoke) return false;
      try {
        const ctx = new AudioCtor(), an = ctx.createAnalyser(); an.fftSize = 2048;
        mic = { ctx, stream, an, buf: new Float32Array(an.fftSize) };
        ctx.createMediaStreamSource(stream).connect(an);
        return true;
      } catch { micOff(); return false; }
    } catch { return false; }
  },
  // (nothing plays yet, so it is a click of the page's own)
  click: high => {
    if (!window.AudioContext) return;
    clicks ||= new AudioContext();
    clicks.resume();
    const o = clicks.createOscillator(), v = clicks.createGain(), now = clicks.currentTime;
    o.frequency.value = high ? 1760 : 1175;
    v.gain.setValueAtTime(0.22, now);
    v.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    o.connect(v).connect(clicks.destination);
    o.start();
    o.stop(now + 0.06);
  },
  soundDevices: async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return null;
    const all = await navigator.mediaDevices.enumerateDevices(), of = (/** @type {string} */ kind) => all.filter(d => d.kind === kind).map(d => ({ id: d.deviceId, name: d.label }));
    return { inputs: of('audioinput'), outputs: of('audiooutput') };
  },
  soundOutput: async id => {
    const ac = /** @type {any} */ (window.S88Web?.context?.());
    if (typeof ac?.setSinkId !== 'function') return false;
    try { await ac.setSinkId(id); return true; } catch { return false; }
  },
  soundBuffer: (way, playing) => { const b = window.S88Web?.soundBuffer?.(); if (!b) return false; b.choose(way, playing); return true; },
  midiInputs: async changed => {
    if (!navigator.requestMIDIAccess) return null;
    midiChanged = changed;
    if (!midi) {
      try { midi = await navigator.requestMIDIAccess(); } catch { return null; }
      midi.addEventListener('statechange', () => midiChanged?.(midiList()));
    }
    return midiList();
  },
  midiHear: (id, heard) => {
    const kept = /** @type {any} */ (window).S88MidiIO?.practiceInputs;
    if (heardPort) { heardPort.port.removeEventListener('midimessage', heardPort.to); kept?.delete(heardPort.port.id); heardPort = null; }
    const port = id != null && midi?.inputs.get(id);
    if (!port || !heard) return;
    const to = (/** @type {MIDIMessageEvent} */ e) => { const [status = 0, key = 0, velocity = 0] = e.data || []; heard(status, key, velocity, e.timeStamp > 0 ? e.timeStamp : performance.now()); };
    kept?.add(port.id);
    port.addEventListener('midimessage', to);
    heardPort = { port, to };
  },
  micRead: () => { if (!mic) return null; mic.an.getFloatTimeDomainData(mic.buf); return { buf: mic.buf, rate: mic.ctx.sampleRate }; },
  // a file the person picks: an <input type=file>, clicked; its bytes when they choose one
  pickFile: exts => new Promise(resolve => {
    try {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = (exts || []).map(e => '.' + e).join(',');
      inp.style.display = 'none'; document.body.appendChild(inp);
      inp.addEventListener('change', async () => { const f = inp.files && inp.files[0]; inp.remove(); if (!f) return resolve(null); resolve({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }); });
      inp.click();
    } catch (e) { resolve(null); }
  }),
  copy: async text => {
    const native = window.S88?.clipboard;
    if (native) { const ok = await Promise.resolve(native.write(text)).catch(() => false); if (ok !== false) return true; }
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* (an older browser: a field, chosen and copied) */ }
    const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove(); return ok;
  },
  copied: async () => { const native = window.S88?.clipboard; try { return String(await (native ? native.read() : navigator.clipboard.readText()) ?? '') || null; } catch (e) { return null; } },
  // a download the page starts: an <a download> on a blob (not a data: address, which some browsers refuse past a size)
  download: (name, bytes, mime) => {
    try {
      const blob = bytes instanceof Blob
        ? bytes
        : new Blob([bytes.buffer instanceof ArrayBuffer ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) : bytes.slice()], { type: mime || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return true;
    } catch (e) { return false; }
  },
});
})();
