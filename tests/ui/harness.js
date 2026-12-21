// A node harness for the STELLATE 88 screen: a fake canvas that measures text from the real
// font files, a fake plugin backend behind ui/bridge.js (window.__JUCE__), and helpers to
// draw frames, click, drag, hover and type. Usage: const H = await require('./harness').boot()
'use strict';
const fs = require('fs'), path = require('path');
const FM = require('./fontmetrics');
const R = path.join(__dirname, '../../ui/');

function boot(opts = {}) {
  const fonts = {
    dep: FM.load(path.join(__dirname, 'fonts/DepartureMono-Regular.otf')),
    silk: FM.load(path.join(R, 'fonts/Silkscreen-Regular.ttf')),
    pix: FM.load(path.join(R, 'fonts/PixelifySans.ttf')),
  };
  const handlers = {}, winH = {}, errors = [], calls = [], listeners = {}, songsSent = [];
  const texts = []; // every fillText this frame: {s, x, y, font}
  let curFont = '', spy = null; // spy(name, args): sees the screen's fills, rects, images and text (a test's pixel lint)
  const mkctx = () => new Proxy({}, {
    get(t, k) {
      if (spy && (k === 'fillRect' || k === 'rect' || k === 'drawImage' || k === 'fillText')) return (...a) => { spy(k, a, curFont); if (k === 'fillText') texts.push({ s: String(a[0]), x: a[1], y: a[2], font: curFont }); };
      if (k === 'measureText') return s => ({ width: measureCss(String(s), curFont), actualBoundingBoxAscent: 8 });
      if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      if (k === 'createPattern') return () => ({ setTransform() {} });
      if (k === 'fillText') return (s, x, y) => texts.push({ s: String(s), x, y, font: curFont });
      if (k === 'font') return curFont;
      if (k in t) return t[k];
      return () => {};
    },
    set(t, k, v) { if (k === 'font') curFont = v; t[k] = v; return true; },
  });
  // SMOOTH's system sans (gfx.js G.SMOOTH_BY_D): each character's advance as Chrome measured it on a Mac (SF Pro, the
  // widest of the stack), per weight and size (tests/ui/fonts/sans-widths.json, hundredths of a pixel). Summed, without
  // the kerning, which only narrows: the lints see a string no narrower than it draws
  const sans = JSON.parse(fs.readFileSync(path.join(__dirname, 'fonts/sans-widths.json'), 'utf8'));
  const sansAt = new Map(String(sans.cps).split(',').map((c, i) => [+c, i]));
  const sansWidth = (s, wt, px) => { const k = sans.w[wt + '/' + px] ? wt + '/' + px : Object.keys(sans.w).find(q => q.startsWith(wt + '/')) || Object.keys(sans.w)[0]; const tab = sans.w[k], sc = px / +k.split('/')[1];
    let w = 0; for (const ch of s) { const i = sansAt.get(ch.codePointAt(0)); w += i == null ? 60 * px : tab[i] * sc; } return w / 100; };
  function measureCss(s, css) {
    { const m = /^(\d+) (\d+(?:\.\d+)?)px -apple-system/.exec(css || ''); if (m) return sansWidth(s, +m[1], +m[2]); }
    const m = /(\d+(?:\.\d+)?)px\s+"([^"]+)"/.exec(css || ''); if (!m) return s.length * 7;
    const px = +m[1], fam = m[2];
    const f = fam === 'Departure Mono' ? fonts.dep : fam === 'Silkscreen' ? fonts.silk : fonts.pix;
    return f.width(s, px);
  }
  const ctx = mkctx(); // (the canvas: one CSS pixel a logical pixel, in either mode)
  const canvas = { getContext: () => ctx, width: 1024, height: 640, getBoundingClientRect: () => ({ left: 0, top: 0, width: window.S88G ? window.S88G.W : 1024, height: window.S88G ? window.S88G.H : 640 }), addEventListener: (n, f) => { const prev = handlers[n]; handlers[n] = prev ? e => { prev(e); f(e); } : f; }, setPointerCapture() {}, focus() {}, style: {} }; // (every listener, as a browser would)
  const elements = [];
  global.document = {
    getElementById: () => canvas,
    createElement: tag => { const el = { tag, getContext: () => mkctx(), style: {}, addEventListener() {}, click() { el.clicked = true; }, remove() {}, width: 0, height: 0 }; elements.push(el); return el; },
    body: { appendChild() {} }, fonts: { load: () => Promise.resolve() },
  };
  global.location = { hash: opts.hash || '', search: opts.search || '' };
  global.history = { replaceState() {} };
  let rafQ = [], now = 0;
  global.requestAnimationFrame = f => rafQ.push(f);
  global.performance = { now: () => now };
  // timers on the same virtual clock: the screen's setTimeouts (the bridge's commit of the song, an audition's note
  // off, a toast) fire as the frames, ticks and waits move the clock, never by the wall clock, so the same code walks the
  // same way however loaded the machine is (they fired by wall-clock time and the walk's path, and its coverage of
  // table.page and table.addFrame, moved from run to run). The harness's own guards keep the real ones.
  const realSetTimeout = global.setTimeout, realClearTimeout = global.clearTimeout;
  let timers = [], timerId = 1;
  global.setTimeout = (f, ms, ...a) => { const id = timerId++; timers.push({ id, at: now + Math.max(0, +ms || 0), f, a }); return id; };
  global.clearTimeout = id => { if (typeof id === 'number') timers = timers.filter(t => t.id !== id); else realClearTimeout(id); };
  const runTimers = () => {
    for (let guard = 0; guard < 10000; ++guard) {
      let t = null; for (const x of timers) if (x.at <= now && (!t || x.at < t.at || (x.at === t.at && x.id < t.id))) t = x;
      if (!t) return;
      timers = timers.filter(x => x !== t);
      if (typeof t.f === 'function') try { t.f(...t.a); } catch (e) { errors.push('TIMER ' + (e && e.stack || e)); }
    }
  };
  // ---------------------------------------------------------------- the fake plugin
  const saved = { songs: new Map(), presets: {} };
  const meta = JSON.parse(fs.readFileSync(R + 'samples.json'));
  // the words (spec 21.x) come from the real engine, as WebAssembly: the dictionary, the rules, the syllables, on the
  // song the screen has (sent when it has changed). Until it has started, the screen's own sketch stands in
  let eng = null, engSent = null;
  const engReady = (async () => {
    try {
      const S88Engine = require(R + 's88engine.js');
      const m = await S88Engine({ wasmBinary: fs.readFileSync(R + 's88engine.wasm'), print() {}, printErr() {} });
      m._s88_init(48000, 128); eng = m;
    } catch (e) { errors.push('the engine for the words: ' + (e && e.message || e)); }
  })();
  const engCall = (cmd, args) => {
    const m = eng, str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
    const a = str(cmd), b = str(JSON.stringify(args)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); }
  };
  const engWords = (cmd, args) => {
    if (!eng || !H.M || !H.M.song) return null;
    const text = JSON.stringify(H.M.song); if (text !== engSent) { engCall('setSong', [text]); engSent = text; }
    return engCall(cmd, args);
  };
  const reply = (cmd, args) => {
    calls.push([cmd, ...args]);
    // (a long walk sends the song tens of thousands of times: only the last few songs sent are kept whole, or the heap
    // fills; the tests read the last one)
    if (cmd === 'setSong') { const k = calls.length - 1; songsSent.push(k); if (songsSent.length > 20) { const old = songsSent.shift(); if (calls[old] && calls[old][0] === 'setSong') calls[old] = ['setSong', '(dropped)']; } }
    if (H.replyOverride) { const v = H.replyOverride(cmd, args); if (v !== undefined) return v; }
    switch (cmd) {
      case 'settings': return { follow: true, syncToHost: true, selected: 0, mode: 'PATTERN', rec: false, metro: false, quant: 100, plugin: true, songVersion: 4 };
      case 'getSong': return fs.readFileSync(R + 'songs/river.json', 'utf8');
      case 'getSamples': return meta.map((m, i) => ({ index: i, name: m.name, group: m.group, cat: m.cat, vel: m.vel, rr: m.rr, rate: m.rate, root: m.root, loop: m.loop, len: m.len, user: false, slices: null }));
      case 'setSong': JSON.parse(args[0]); return true;
      case 'transport': Object.assign(T, args[0] || {}); return true;
      case 'play': T.playing = true; return true;
      case 'stop': T.playing = false; return true;
      case 'startResample': if (!T.playing) T.playing = true; return true; // as the engine: a resample plays the song to record it
      case 'listSongs': return [...saved.songs.entries()].map(([name, png]) => ({ name, modified: 1, png }));
      case 'createSong':
        if (saved.songs.has(args[0])) return false;
        saved.songs.set(args[0], args[1]); return true;
      case 'saveSong': saved.songs.set(args[0], args[1]); return true;
      case 'loadSong': return saved.songs.get(args[0]) || null;
      case 'deleteSong': saved.songs.delete(args[0]); return true;
      case 'exportFile': saved.exported = { name: args[0], base64: args[1], mime: args[2] }; return true;
      case 'importFile': return saved.importNext || null;
      case 'listPresets': return (saved.presets[args[0]] || []);
      // (as the hosts keep them, ui/web-backend.js and os/core/lib.js: one of a name in a kind, and a deleted one gone)
      case 'savePreset': saved.presets[args[0]] = (saved.presets[args[0]] || []).filter(p => p.name !== args[1]).concat([{ name: args[1], json: args[2] }]); return true;
      case 'deletePreset': saved.presets[args[0]] = (saved.presets[args[0]] || []).filter(p => p.name !== args[1]); return true;
      case 'smartMix': if (args[0] && args[0].song) return { ops: [], report: { tracks: [], master: {} } }; return { ops: [{ op: 'set', path: ['tracks', 0, 'level'], value: 42 }, { op: 'set', path: ['tracks', 1, 'level'], value: 57 }].filter(o => H.M.song.tracks[o.path[1]]).concat([H.M.song.mix ? { op: 'set', path: ['mix', 'gain'], value: 3.5 } : { op: 'set', path: ['mix'], value: { gain: 3.5 } }]),
        report: { tracks: [], master: { before: -12, after: -14, gainBefore: 0, gainAfter: 3.5, peak: -2, limited: false, target: -14 } } };
      case 'ramp': case 'stutter': return true;
      case 'bake': return [{ s: 0, n: 0, l: 1, v: 120 }, { s: 3, n: 0, l: 1, v: 120 }, { s: 6, n: 0, l: 1, v: 120 }];
      case 'chop': return [0, 1000, 2000];
      case 'grabTape': return -1;
      case 'scala': return engCall(cmd,args);
      case 'words': case 'lyricSplit': case 'pron': return engWords(cmd, args);
      default: if (/^audio|^budget$|^loop/.test(cmd)) return engWords(cmd, args); return true; // (the AUDIO track's takes: the engine's own store, section 44; THE LOOPER's loops, 60)
    }
  };
  const T = { playing: false };
  global.window = global;
  // the start-up screen (ui/os/hires/boot.js) is off for the tests, as a headless run has it; tests/ui/boot.js turns it on
  global.S88BootMode = opts.bootMode || 'off';
  global.addEventListener = (n, f) => { const prev = winH[n]; winH[n] = prev ? e => { prev(e); f(e); } : f; }; // every listener, as a browser would
  global.devicePixelRatio = 1;
  global.__JUCE__ = { backend: { addEventListener: (n, f) => { (listeners[n] = listeners[n] || []).push(f); }, emitEvent: (n, d) => {
    if (n !== '__juce__invoke') return;
    const value = reply(d.params[0], d.params.slice(1));
    const result = d.params[0] === 'getSong' ? Buffer.from(value, 'utf8').toString('base64') : value;
    Promise.resolve().then(() => (listeners.__juce__complete || []).forEach(f => f({ promiseId: d.resultId, result })));
  } } };
  global.fetch = async p => { const f = R + String(p).replace(/^\.\//, ''); const ok = fs.existsSync(f); return { ok, json: async () => JSON.parse(fs.readFileSync(f)), text: async () => fs.readFileSync(f, 'utf8'), arrayBuffer: async () => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); } }; };
  const origErr = console.error;
  console.error = (...a) => errors.push(a.map(x => String(x && x.stack || x)).join(' ').slice(0, 400));
  process.on('unhandledRejection', e => errors.push('REJECTION ' + (e && e.stack || e)));
  let step = 0;
  // (H.statusCur, when a test sets it: the patterns the engine has moved on to, as a song playing does)
  const status = () => JSON.stringify(Object.assign({ meters: Array(9).fill(0.3), activity: Array.from({ length: 8 }, () => Array(8).fill(step % 2 ? 0.5 : 0)), pool: Array(8).fill(12),
    transport: { playing: T.playing, posSteps: step * 0.5, bar: Math.floor(step / 32), rec: !!T.rec, mode: T.mode || 'PATTERN', metro: false, bpm: 104 }, fill: false, playStep: Array(8).fill(T.playing ? step % 16 : -1), playPass: Array(8).fill(T.playing ? Math.floor(step / 16) : 0), cur: H.statusCur || (H.M && H.M.song ? H.M.song.tracks.slice(0, 8).map(t => t.cur) : Array(8).fill(0)), queued: Array(8).fill(-1),
    tablePos: Array.from({ length: 8 }, (_, t) => [(step * 3) % 128, (step * 5 + 40) % 128, (step * 7 + 90) % 128]),
    mix: { bands: Array.from({ length: 8 }, (_, t) => [-20 - t, -25, -30 + (step % 7), -40, -55]),
      role: ['DRUMS', 'BASS', 'KEYS', 'PAD', 'DRUMS', 'LEAD', 'VOICE', 'KEYS'], comp: Array(8).fill(0.4), lufsM: -10.2, lufsS: -11.4, lufsI: -12.1, truePeak: -1.2, limiter: 0.8, glue: [0.5, 1.2, 0.3], tape: -20, latency: 63,
      corr: 0.62, mid: -14.2, side: -24.8, masterEq: false, dyn: [0, 6.5, 0, 2.1, 0, 0, 0, 0], groups: [{ peak: 0.4, dyn: 2.4 }, { peak: 0.2, dyn: 0 }], pads: Array.from({ length: 8 }, () => Array(8).fill(0.25)) },
    speechNow: { k: 'AA', word: 'river', f1: 700, f2: 1100, t: 6 }, resample: 0, samplesVersion: 0, songVersion: 0, params: null, tape: Array(256).fill(0.2), tapeSecs: 30 }, H.statusPatch || {}));
  // ---------------------------------------------------------------- load the screen as index.html does
  const html = fs.readFileSync(R + 'index.html', 'utf8');
  const osMatch = /const OS = \[([\s\S]*?)\];/.exec(html);
  const OS = osMatch
    ? JSON.parse('[' + osMatch[1].replace(/'/g, '"') + ']')
    : JSON.parse(fs.readFileSync(R + 'os/packages.json', 'utf8')).packages
        .filter(p => !p.bootstrap)
        .flatMap(p => p.files.map(f => path.posix.normalize('os/' + p.dir + '/' + f)));
  // every .js file of DMAOS, in every package (ui/os/packages.json), for the lints that read the source
  const osFiles = () => { const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + e.name + '/') : e.name.endsWith('.js') ? [d + e.name] : []); return walk(R + 'os/'); };
  const H = { osFiles, fonts, texts, errors, calls, saved, T, canvas, elements, handlers, winH, listeners, origErr, spy: f => { spy = f; } };
  // the engine run for secs of audio with a fake microphone (a sine of amp at hz; amp 0: silence), as the worklet runs
  // it: its looper and its input meter then patched into the screen's status (the rest of the status stays the fake's), a frame drawn
  H.eng = (cmd, args = []) => engWords(cmd, args);
  // The regular fake clock loops its pattern. Supply song positions to
  // exercise listening cues on both screens, including repeated scenes.
  H.listenThrough = () => {
    const help=window.S88App.help, step=help.step(), before=H.statusPatch;
    const first=step.args.k, last=first+step.listen.length-1;
    const play=(section,offset)=>{
      const bar=H.M.song.sections.slice(0,section).reduce((n,q)=>n+q.bars*(q.repeat||1),0);
      H.statusPatch={...before,section,transport:{...H.M.transport,playing:true,mode:'SONG',posSteps:16*bar+offset}};
      H.frames(2);
    };
    try {
      if (help.stepReady()) throw Error('The launch alone completed the listening step');
      for(let k=first;k<=last;k++) {
        play(k,1);
        const cue=step.listen[k-first];
        if (help.stepReady() || !H.texts.some(t=>t.s.includes(cue))) throw Error('Missing cue '+cue+' / '+JSON.stringify(help.listening()));
      }
      play(last,14);
      if (help.stepReady()) throw Error('Skipped the final step');
      play(last,15.5);
      if (!help.stepReady()) throw Error('The final bar did not finish the comparison');
    } finally {H.statusPatch=before;}
  }; // (a call straight to the engine: its transport, say)
  H.engAudio = (secs, amp = 0.5, hz = 220, receive = null) => {
    const m = eng; if (!m) return null;
    engWords('audioList', []); // (the song sent first, when it has changed)
    const n = 128, L = m._s88_in_left() >> 2, R = m._s88_in_right() >> 2;
    m._s88_input(amp > 0 ? 1 : 0);
    for (let b = 0, nb = Math.round(secs * 48000 / n); b < nb; ++b) {
      for (let i = 0; i < n; ++i) { const v = amp * Math.sin(2 * Math.PI * hz * (b * n + i) / 48000); m.HEAPF32[L + i] = v; m.HEAPF32[R + i] = v; }
      m._s88_process(n);
      if (receive) {
        const left=m._s88_out_left()>>2, right=m._s88_out_right()>>2;
        receive(m.HEAPF32.subarray(left,left+n),m.HEAPF32.subarray(right,right+n));
      }
    }
    const st = JSON.parse(m.UTF8ToString(m._s88_status(0)));
    H.statusPatch = Object.assign(H.statusPatch || {}, { looper: st.looper, audioRec: Object.assign({}, st.audioRec, { media: H.M.audioRec.media }) });
    H.frames(1); // (the screen reads it)
    return st;
  };
  require(R + 'model.js');
  require(R + 'bridge.js');
  window.S88G = undefined;
  global.VSE88 = require(R + 'vse88.js'); // (the VSE-88's module, as index.html's script would give it: the start-up log loads it)
  for (const f of OS) {
    if (f === 'stellate.js') { if (fs.existsSync(R + 'stellate.js')) { try { const B = require(R + 'stellate.js'); if (B.setGenres) B.setGenres(JSON.parse(fs.readFileSync(R + 'genres.json'))); if (B.usePresets) B.usePresets({ patches: JSON.parse(fs.readFileSync(R + 'presets/patches.json')), kits: JSON.parse(fs.readFileSync(R + 'presets/kits.json')) }); } catch (e) { errors.push('stellate.js: ' + e.message); } } continue; }
    require(R + f);
    if (f === 'os/toolkit/gfx.js') { const G = window.S88G; G.measure = (s, F) => measureCss(s, (typeof F === 'string' ? G.FONTS[F] : F).css); }
  }
  H.M = window.S88; H.G = window.S88G; H.K = window.S88K; H.V = window.S88V; H.D = window.S88D; H.L = window.S88L; H.P = window.S88PNG; H.U = H.V.U;
  // every icon a page asks for that does not exist, over the whole run (the icons test reads it)
  // and every size an icon was asked for that it is not drawn at (G.icon never scales: an undrawn size gets a smaller
  // drawing in the box, so a call must ask for a size the icon has): name@size -> where (the icons test reads it)
  H.missingIcons = new Set(); H.iconAsks = new Map(); H.iconAsks2 = new Map();
  { const icon0 = H.G.icon; H.G.icon = (name, x, y, ink, acc, size = 12, ...rest) => {
    if (!H.G.hasIcon(name)) H.missingIcons.add(name);
    else if (!H.G.iconSizes(name).includes(size)) { const k = name + '@' + size; if (!H.iconAsks.has(k)) H.iconAsks.set(k, (H.G.mode || 'hires') + ' ' + ((H.V && H.V.U && H.V.U.page) || '?')); }
    // LO-RES at two dots a pixel draws the icon's drawing for twice the size, one dot a pixel: it must have one
    if (H.G.mode === 'lores' && H.G.hasIcon(name) && !H.G.iconSizes(name).includes(2 * size)) { const k = name + '@' + 2 * size; if (!H.iconAsks2.has(k)) H.iconAsks2.set(k, 'lores ' + ((H.V && H.V.U && H.V.U.page) || '?')); }
    if (process.env.ICON_LOG && H.G.hasIcon(name)) (H.iconLog = H.iconLog || new Set()).add((H.G.mode || 'hires') + '\t' + name + '@' + size);
    return icon0(name, x, y, ink, acc, size, ...rest); }; }
  if (process.env.ICON_LOG) process.on('exit', () => require('fs').writeFileSync(process.env.ICON_LOG, [...(H.iconLog || [])].sort().join('\n') + '\n'));
  // ARG_LOG=file: every command run, with the type of each argument it was given (the command schemas are checked against it)
  if (process.env.ARG_LOG) { const C = window.S88C, ex0 = C.exec, seen = new Map(); const ty = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'number' ? (Number.isInteger(v) ? 'int' : 'num') : typeof v;
    C.exec = (id, args = {}, o) => { let m = seen.get(id); if (!m) seen.set(id, m = { n: 0, keys: {} }); m.n++; for (const k in args) { const e = m.keys[k] = m.keys[k] || { n: 0, t: {}, min: Infinity, max: -Infinity, vals: new Set() }; e.n++; const t = ty(args[k]); e.t[t] = 1; if (typeof args[k] === 'number') { e.min = Math.min(e.min, args[k]); e.max = Math.max(e.max, args[k]); } if (e.vals.size < 40 && (t === 'string' || t === 'boolean' || t === 'int')) e.vals.add(args[k]); } return ex0(id, args, o); };
    process.on('exit', () => require('fs').writeFileSync(process.env.ARG_LOG, JSON.stringify([...seen].map(([id, m]) => [id, m.n, Object.fromEntries(Object.entries(m.keys).map(([k, e]) => [k, { n: e.n, t: Object.keys(e.t), min: e.min, max: e.max, vals: [...e.vals] }]))]), null, 0))); }
  if (process.env.ICON_ASKS) process.on('exit', () => require('fs').appendFileSync(process.env.ICON_ASKS, [...H.iconAsks].map(([k, w]) => k + '\t' + w).join('\n') + '\n'));
  H.frames = (n = 1) => { for (let i = 0; i < n; ++i) { now += 40; runTimers(); step++; (listeners.s88status || []).forEach(f => f(status())); texts.length = 0; const q = rafQ; rafQ = []; q.forEach(f => f(now)); if (!q.length) H.V.draw(); } };
  // wait (in real time, the machine may be loaded) until cond() holds, at most ms; true if it did. A test that waits
  // for the plugin's answer or a timer waits this way, never a fixed sleep
  // (the screen's timers run on the virtual clock: while waiting it moves 5 ms a turn, up to ms of it; the wall clock
  // only guards against a hang, 4 ms of it for each virtual one unless real says)
  H.until = async (cond, ms = 4000, real = 4 * ms) => { const t0 = Date.now(); for (let v = 0; !cond(); v += 5) { if (v > ms || Date.now() - t0 > real) return false; now += 5; runTimers(); await new Promise(r => setImmediate(r)); } return true; };
  H.tick = async (n = 1) => { for (let i = 0; i < n; ++i) { await new Promise(r => setImmediate(r)); runTimers(); } };
  H.wait = ms => { now += ms; runTimers(); };
  H.realSetTimeout = realSetTimeout;
  H.ev = (x, y, o = {}) => Object.assign({ clientX: x, clientY: y, pointerId: 1, shiftKey: false, altKey: false, preventDefault() {}, deltaY: -1 }, o);
  H.move = (x, y, o) => { handlers.pointermove(H.ev(x, y, o)); };
  H.down = (x, y, o) => { handlers.pointermove(H.ev(x, y, o)); handlers.pointerdown(H.ev(x, y, o)); };
  H.up = (x, y, o) => { handlers.pointerup(H.ev(x, y, o)); };
  H.click = (x, y, o) => { H.frames(1); H.down(x, y, o); H.up(x, y, o); H.frames(1); };
  H.dbl = (x, y) => { H.frames(1); H.down(x, y); H.up(x, y); H.wait(50); H.down(x, y); H.up(x, y); H.frames(1); };
  H.drag = (x0, y0, x1, y1, steps = 6, o) => { H.frames(1); H.down(x0, y0, o); for (let i = 1; i <= steps; ++i) { H.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps, o); } H.frames(1); H.up(x1, y1, o); H.frames(1); };
  H.hit = id => H.K.hits.find(h => h.id === id);
  H.center = h => [h.x + h.w / 2, h.y + h.h / 2];
  H.clickId = (id, o) => { H.frames(1); const h = H.hit(id); if (!h) throw new Error('no control ' + id + ' on ' + H.U.page); const [x, y] = H.center(h); H.click(x, y, o); return h; };
  H.key = (key, o = {}) => { const e = Object.assign({ key, preventDefault() {}, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, repeat: false }, o); winH.keydown && winH.keydown(e); winH.keyup && winH.keyup(e); H.frames(1); };
  H.type = s => { for (const ch of s) H.key(ch); };
  H.page = key => { if (key === 'arrange') H.V.U.arrange.view = 0; H.V.go(key); H.frames(2); }; // ('perform': ARRANGE's PERFORM view)
  // every test starts from the same state (tests/ui/run.js calls this before each): the song the screen booted with and
  // no undo steps, the transport stopped, the screen's store as declared (U: the page, the selection, the views, the
  // tools), no menu or dialog, HI-RES, no reply or status a test put in. What took long to load stays loaded: the
  // engine, the video chip, the fonts. A test that wants another state makes it itself
  let BOOT = null, T0 = null;
  H.reset = () => {
    const { M, K, V, U } = H, Doc = window.S88Doc, St = window.S88State, X = window.S88Transport, C = window.S88C;
    H.wait(1000); // (the timers the test before left run now, on its state; and no press of it is half a double-click of the next)
    K.menu = null; K.dialog = null; K.edit = null; K.drag = null;
    handlers.pointermove(H.ev(-1000, -1000)); // (the pointer off the screen: where the test before left it, a hover card could show over the next one's page)
    if (H.G.mode === 'lores' || U.lo.on) C.exec('view.lores', { on: 0 });
    if (T0 && M.transport !== T0) M.transport = T0; // (a test may stand another in: motion.js)
    if (M.transport.playing || T.playing) M.stop();
    for (const k of Object.keys(T)) delete T[k]; T.playing = false;
    if (M.transport.mode !== 'PATTERN') M.transport.mode = 'PATTERN'; if (M.transport.rec) M.transport.rec = false;
    H.statusCur = undefined; H.statusPatch = undefined; H.replyOverride = undefined; spy = null;
    St.reset(); U.transport = X.initial();
    if (M.cards) for (const k of Object.keys(M.cards)) delete M.cards[k]; // (a card a test put in: THE GM CARD, section 58)
    if (H.G.look !== 'pixel') H.G.setLook('pixel', false); // (a test that turned SMOOTH on and failed before it turned it off)
    try { localStorage.removeItem('s88.boot'); } catch (e) { /* none */ } // (the start-up screen as it starts: a test that stepped it leaves it OFF)
    Doc.load(window.S88Ops.clone(BOOT)); Doc.errors.length = 0; Doc.log = null;
    V.go('notes'); H.frames(1);
    for (const l of [K.lint, K.cmdless, K.tipless, K.rowLint, K.overlaps, K.bounds]) l.clear(); // (the lints: what this test draws)
  };
  H.ready = (async () => { await engReady; await H.M.ready; await H.V.ready; if (H.V.vid) await H.V.vid.load(); await H.tick(5); H.frames(3); await H.tick(3); H.frames(2);
    BOOT = window.S88Ops.clone(H.M.song); T0 = H.M.transport; return H; })();
  return H;
}
module.exports = { boot };
