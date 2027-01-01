// The song's commands in node, with no screen: the packages of ui/os/packages.json over a stand-in for the engine's host,
// as ui/script.html loads them in a browser. The words, the audio and the loops come from the real engine (WebAssembly).
//   const H = require('./headless').boot(); await H.ready;     H.M the model, H.U the state, H.errors, H.calls
//   H.frames(n) moves the clock n frames, H.wait(ms), H.tick(n) lets promises go, H.reset() starts a test afresh
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '../ui/');

/** @param {HeadlessBootOptions} [opts] @returns {HeadlessHarness} */
function boot(opts = {}) {
  /** @type {string[]} */
  const errors = [];
  /** @type {unknown[][]} */
  const calls = [];
  /** @type {Record<string, ((data: unknown) => void)[]>} */
  const listeners = {};
  /** @type {unknown[][]} */
  const songsSent = [];
  /** @type {Record<string, (e: unknown) => void>} */
  const winH = {};
  /** @type {unknown[]} */
  const elements = [];
  global.location = { hash: opts.hash || '', search: opts.search || '' };
  global.history = { replaceState() {} };
  /** @type {FrameRequestCallback[]} */
  let rafQ = [];
  let now = 0;
  global.requestAnimationFrame = f => rafQ.push(f);
  global.performance = { now: () => now };
  // timers on the same virtual clock: the commands' setTimeouts (the bridge's commit of the song, an audition's note
  // off, a toast) fire as the frames, ticks and waits move the clock, never by the wall clock, so the same code walks the
  // same way however loaded the machine is (they fired by wall-clock time and the walk's path, and its coverage of
  // table.page and table.addFrame, moved from run to run). The harness's own guards keep the real ones.
  const realSetTimeout = global.setTimeout, realClearTimeout = global.clearTimeout;
  /** @type {{ id: number; at: number; f: unknown; a: unknown[] }[]} */
  let timers = [];
  let timerId = 1;
  global.setTimeout = (f, ms, ...a) => { const id = timerId++; timers.push({ id, at: now + Math.max(0, +(ms ?? 0) || 0), f, a }); return id; };
  global.clearTimeout = id => { if (typeof id === 'number') timers = timers.filter(t => t.id !== id); else realClearTimeout(id); };
  const runTimers = () => {
    for (let guard = 0; guard < 10000; ++guard) {
      /** @type {{ id: number; at: number; f: unknown; a: unknown[] } | null} */
      let t = null;
      for (const x of timers) if (x.at <= now && (!t || x.at < t.at || (x.at === t.at && x.id < t.id))) t = x;
      if (!t) return;
      const cur = t;
      timers = timers.filter(x => x !== cur);
      if (typeof cur.f === 'function') try { cur.f(...cur.a); } catch (e) { errors.push('TIMER ' + (e instanceof Error && e.stack || String(e))); }
    }
  };
  // ---------------------------------------------------------------- the fake plugin
  /** @type {HeadlessSaved} */
  const saved = { songs: new Map(), presets: {} };
  const mockPlugins = [
    { pluginId: 'mock://synth', name: 'Mock Synth', vendor: 'STELLATE', format: 'VST3', isInstrument: 1, bundlePath: '/Library/Audio/Plug-Ins/VST3/MockSynth.vst3', latencySamples: 64, state: 'Live', stateRef: 'sha256:' + '1'.repeat(64) },
    { pluginId: 'mock://effect', name: 'Mock Chorus', vendor: 'STELLATE', format: 'AU', isInstrument: 0, bundlePath: '/Library/Audio/Plug-Ins/Components/MockChorus.component', latencySamples: 128, state: 'Live', stateRef: 'sha256:' + '2'.repeat(64) },
  ];
  const mockParams = (/** @type {string} */ slotId) => [
    { id: 101, name: 'Cutoff', min: 0, max: 1, default: 0.5, value: 0.5, unit: 'Hz', steps: 0, automatable: true, displayText: '1.2 kHz' },
    { id: 102, name: 'Resonance', min: 0, max: 1, default: 0.25, value: 0.25, unit: '%', steps: 0, automatable: true, displayText: '25%' },
    { id: 103, name: 'Mix', min: 0, max: 1, default: 1.0, value: 1.0, unit: '%', steps: 0, automatable: true, displayText: '100%' },
    { id: 104, name: 'Slot', min: 0, max: 1, default: 0.0, value: 0.0, unit: '', steps: 4, automatable: false, displayText: slotId },
  ];
  const mockSlots = new Map();
  /** @type {Map<string, string>} */
  const mockStateBlobs = new Map();
  let mockTakeId = 900;
  const meta = JSON.parse(fs.readFileSync(R + 'samples.json'));
  // the words (spec 21.x) come from the real engine, as WebAssembly: the dictionary, the rules, the syllables, on the
  // song the screen has (sent when it has changed). Until it has started, the model's own sketch stands in
  let eng = null, engSent = null;
  const engReady = (async () => {
    try {
      const base = path.resolve(process.env.S88_ENGINE_DIR || R, 's88engine');
      const S88Engine = require(base + '.js');
      const m = await S88Engine({ wasmBinary: fs.readFileSync(base + '.wasm'), print() {}, printErr() {} });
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
    if (cmd === 'setSong') { songsSent.push(calls[calls.length - 1]); if (songsSent.length > 20) { const old = songsSent.shift(); old[1] = '(dropped)'; } }
    if (H.replyOverride) { const v = H.replyOverride(cmd, args); if (v !== undefined) return v; }
    switch (cmd) {
      case 'settings': return { follow: true, syncToHost: true, selected: 0, mode: 'PATTERN', rec: false, metro: false, quant: 100, plugin: true, hosting: !!opts.hosting, exportAudio: !!opts.hosting, songVersion: 5 };
      case 'host.scanPlugins': return mockPlugins.map(p => ({ ...p }));
      case 'host.listPlugins': return mockPlugins.map(p => ({ ...p }));
      case 'host.loadPlugin': {
        const req = args[0] || {};
        const sid = req.slotId || 'default';
        mockSlots.set(sid, { ...req, state: 'Live' });
        return { ok: true, slotId: sid, ...req, state: 'Live', stateRef: req.stateRef || ('sha256:' + '3'.repeat(64)), params: mockParams(sid) };
      }
      case 'host.getParams': return mockParams((args[0] && args[0].slotId) || String(args[0] || 'default'));
      case 'host.openEditor': return { ok: true, slotId: args[0]?.slotId || '' };
      case 'host.closeEditor': return { ok: true };
      case 'host.reloadPlugin': {
        const sid = args[0]?.slotId || String(args[0] || '');
        const s = mockSlots.get(sid);
        if (s) s.state = 'Live';
        return { ok: true, slotId: sid, state: 'Live' };
      }
      case 'host.freezeSlot': {
        const t = args[0]?.track | 0, sl = args[0]?.slot | 0;
        const id = ++mockTakeId;
        return { ok: true, track: t, slot: sl, frozenMediaId: id, frozenHash: 'sha256:' + String(id).padStart(64, '0'), frames: 48000, sampleRate: 48000 };
      }
      case 'host.freezeTrack': {
        const t = args[0]?.track | 0;
        const id = ++mockTakeId;
        return { ok: true, track: t, frozenMediaId: id, frozenHash: 'sha256:' + String(id).padStart(64, '0'), frames: 48000, sampleRate: 48000 };
      }
      case 'host.exportAudio': return { ok: true, name: 'MOCK.wav', files: ['MOCK.wav'], frames: 48000, sampleRate: 48000 };
      case 'host.cancelExport': case 'host.cancelBounce': return true;
      case 'host.captureStates': return { refs: {}, plugins: {}, errors: [] };
      case 'host.markStateUntrusted': return { ok: true };
      case 'host.heldStates': return { untrusted: [], declined: [] };
      case 'host.approveStates': return { ok: true, allow: !!(args[0] && args[0].allow) };
      case 'host.loadStateBlob': return mockStateBlobs.get(String(args[0] || '')) || '';
      case 'host.saveStateBlob': {
        const b64 = String(args[0] || '');
        if (!b64) return '';
        const raw = Buffer.from(b64, 'base64');
        const pngApi = Object(Reflect.get(window, 'S88PNG'));
        const hex = pngApi.sha256Bytes(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
        const ref = 'sha256:' + hex;
        mockStateBlobs.set(ref, b64);
        return ref;
      }
      case 'getPageSong': return 'null'; // (the host kept no song of the page's)
      case 'getSong': return fs.readFileSync(R + 'songs/river.json', 'utf8');
      case 'getSamples': return eng && engCall(cmd,[]).some((/** @type {{ user?: boolean }} */ s)=>s.user) ? engCall(cmd,[]) : meta.map((m, i) => ({ index: i, name: m.name, group: m.group, cat: m.cat, vel: m.vel, rr: m.rr, rate: m.rate, root: m.root, loop: m.loop, len: m.len, user: false, slices: null }));
      case 'setSong': case 'replaceSong': case 'pageSong': case 'ownSong':
        if (cmd === 'ownSong' && args[0] === null) return true;
        try { return !Reflect.get(window,'S88').songInputError(typeof args[0] === 'string' ? JSON.parse(args[0]) : args[0]); } catch { return false; }
      case 'transport': Object.assign(T, args[0] || {}); return true;
      case 'play': T.playing = true; return true;
      case 'stop': T.playing = false; return true;
      case 'chop':
        // Cutting a library recording needs its samples as well as the list of names.
        if (!engCall('getSamples',[]).length) require('./banks.mjs').banks(eng, global.S88Engine, ['samples']);
        return engCall(cmd,args);
      case 'sampleBegin': case 'importPcm': {
        if (!engCall('getSamples',[]).length)
          global.S88Engine.pieces(eng).list('library',JSON.stringify(meta),fs.statSync(R+'samples.wav').size-44);
        return engCall(cmd,args);
      }
      case 'samplePart': case 'sampleEnd': case 'getSample': return engCall(cmd,args);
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
      case 'grabTape': return -1;
      case 'sungFind': {
        const was = global.s88SungProgress;
        global.s88SungProgress = percent => {
          const event = JSON.stringify({ media: args[0].media, progress: percent / 100 });
          for (const send of listeners.sungProgress || []) send(event);
        };
        try { return engWords(cmd, args); } finally { global.s88SungProgress = was; }
      }
      case 'scala': return engCall(cmd,args);
      case 'words': case 'lyricSplit': case 'pron': return engWords(cmd, args);
      case 'tapWatch': case 'tapStop': case 'tapStopAll': case 'tapPack': return eng ? engCall(cmd, args) : (cmd === 'tapWatch' ? { id: -1, error: 'Engine is not ready.' } : '');
      default: if (/^audio|^sungState$|^budget$|^loop|^table/.test(cmd)) return engWords(cmd, args); return true; // (the AUDIO track's takes: the engine's own store, section 44; THE LOOPER's loops, 60)
    }
  };
  /** @type {HeadlessTransport} */
  const T = { playing: false };
  global.window = global; global.S88_KEEP_CALLS = true;
  global.S88_FROZEN = true; // (a write in a song throws: ui/os/doc/store.js)
  global.addEventListener = (n, f) => { const prev = winH[n]; winH[n] = prev ? e => { prev(e); f(e); } : f; }; // every listener, as a browser would
  global.devicePixelRatio = 1;
  global.__S88_APP__ = { backend: { addEventListener: (n, f) => { (listeners[n] = listeners[n] || []).push(f); }, emitEvent: (n, d) => {
    if (n !== 's88invoke') return;
    const value = reply(d.params[0], d.params.slice(1));
    const result = ['getSong', 'getPageSong'].includes(d.params[0]) ? Buffer.from(value, 'utf8').toString('base64') : value;
    Promise.resolve().then(() => (listeners.s88complete || []).forEach(f => f({ promiseId: d.resultId, result })));
  } } };
  global.fetch = async (p, o) => { const f = R + String(p).replace(/^\.\//, ''); const ok = fs.existsSync(f), part = ok && /bytes=(\d+)-(\d+)/.exec(o?.headers?.Range || '');
    if (part) { // (some of a file, as the page asks for a sound: ui/model.js, M.bank)
      const size = fs.statSync(f).size, at = +part[1], b = Buffer.alloc(Math.max(0, Math.min(+part[2] + 1, size) - at)), h = fs.openSync(f, 'r');
      fs.readSync(h, b, 0, b.length, at); fs.closeSync(h);
      return new Response(b, { status: 206, headers: { 'Content-Range': `bytes ${at}-${at + b.length - 1}/${size}` } });
    }
    return { ok, status: ok ? 200 : 404, headers: new Headers(), json: async () => JSON.parse(fs.readFileSync(f)), text: async () => fs.readFileSync(f, 'utf8'), blob: async () => new Blob([fs.readFileSync(f)]), arrayBuffer: async () => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); } }; };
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

  const { loadList: OS } = require('../tools/os_files.mjs');
  /** @type {HeadlessHarness} */
  const H = { errors, calls, saved, T, elements, winH, listeners, origErr };
  H.eng = (cmd, args = []) => engWords(cmd, args);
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
    if (m._s88_tap_active && m._s88_tap_active() > 0) {
      const b64 = engCall('tapPack', []);
      if (b64) (listeners.s88tap || []).forEach(f => f(b64));
    }
    H.statusPatch = Object.assign(H.statusPatch || {}, { looper: st.looper, tapeTable: st.tapeTable, audioRec: Object.assign({}, st.audioRec, { media: H.M.audioRec.media }) });
    H.frames(1); // (the screen reads it)
    return st;
  };

  if (!opts.around) require(R + 'lib/l10n/index.js'); // (the words are there before anything else, as on the page)
  if (!opts.around) require(R + 'music-labels.js');
  require(R + 'model.js');
  require(R + 'song-automation.js');
  require(R + 'bridge.js');
  const run = opts.around ? (/** @type {string} */ f) => opts.around(f, () => require(R + f)) : (/** @type {string} */ f) => require(R + f); // (around: tools/later.mjs looks at what each file does)
  // Node's band module needs the drawers explicitly, even when loaded on
  // demand. The browser installs them itself in stellate.js.
  const load = (/** @type {string} */ f) => {
    const B = run(f);
    if (f === 'stellate.js' && B.genreBook) { B.setGenres(B.genreBook()); B.usePresets(B.fromDrawers()); }
  };
  // (S88_LATER=1, or later: as the page has it, the files that wait (ui/later.js) run when something in them is first used)
  if (opts.later ?? process.env.S88_LATER) { require(R + 'later-index.js'); const L = require(R + 'later.js'); L.trace = opts.later === 'trace'; L.open({ files: OS, run: load }); }
  for (const f of OS) if (!window.S88Later?.waits(f)) load(f);
  const A = window.S88App, O = window.S88Ops, Doc = window.S88Doc, St = window.S88State, X = window.S88Transport;
  if (!opts.around) {
    require(R+'song-pack.js');
    require(R+'clip-analysis.js');
    require(R+'export-core.js');
    require(R+'export-page.js');
    /** @type {{ program: WebAssembly.Module; lib: { json: string; buf: Buffer }; tables: { json: string; buf: Buffer }; cards: { name: string; buf: Buffer }[] } | undefined} */
    let roms;
    const bank = (/** @type {string} */ name) => ({json:fs.readFileSync(R+name+'.json','utf8'),buf:fs.readFileSync(R+name+'.wav')});
    H.offlineEngine = async (/** @type {number} */ rate) => {
      roms ||= {
        program:await WebAssembly.compile(fs.readFileSync(path.resolve(process.env.S88_ENGINE_DIR || R,'s88engine.wasm'))),
        lib:bank('samples'), tables:bank('tables'),
        cards:fs.readdirSync(R+'cards').filter((/** @type {string} */ f)=>/^(vox-ml|singer|player-).*\.bin$/.test(f))
          .map((/** @type {string} */ f)=>({name:f.slice(0,-4),buf:fs.readFileSync(R+'cards/'+f)}))
      };
      return global.S88Export.openEngine(global.S88Engine,roms,rate);
    };
    A.renderOffline = async (/** @type {{ rate: number; stems?: boolean }} */ job) => {
      const X = global.S88Export;
      return X.result(await X.render(await H.offlineEngine(job.rate),job,{sum:!!job.stems}),job);
    };
    window.S88Host.use({download(/** @type {string} */ name, /** @type {Uint8Array} */ bytes, /** @type {string} */ mime) {
      saved.exported = { name, base64:Buffer.from(bytes).toString('base64'), mime };
      return true;
    }});
  }
  H.W = window; H.M = window.S88; H.D = window.S88D; H.L = window.S88L; H.P = window.S88PNG; H.U = St.U; H.clone = O.clone; H.undo = () => Doc.undo();
  // (a song is never written in, and it throws here. A test that wants another one, without a command, writes in a copy)
  H.write = f => { const s = O.clone(H.M.song); f(s); H.M.song = s; };
  H.page = key => { H.U.page = key; H.frames(1); };
  H.V = Object.assign(Object.create(A), { U: H.U, undo: () => Doc.undo(), redo: () => Doc.redo(), clone: O.clone, go: key => window.S88Host.go(key) }); // (what a test does by hand)
  H.K = { menu: null, dialog: null, edit: null, drag: null, hits: [], cancelEdit() {}, now: () => window.S88Host.now() }; // (nothing is open: there is no screen)
  for (const l of ['lint', 'cmdless', 'tipless', 'rowLint', 'overlaps', 'bounds']) H.K[l] = new Map();
  H.frames = (n = 1) => { for (let i = 0; i < n; ++i) { now += 40; runTimers(); step++; (listeners.s88status || []).forEach(f => f(status())); const q = rafQ; rafQ = []; q.forEach(f => f(now)); A.beat(now); } };
  // wait (in real time, the machine may be loaded) until cond() holds, at most ms; true if it did. A test that waits
  // for the plugin's answer or a timer waits this way, never a fixed sleep
  // (the timers run on the virtual clock: while waiting it moves 5 ms a turn, up to ms of it; the wall clock
  // only guards against a hang, 4 ms of it for each virtual one unless real says)
  H.until = async (cond, ms = 4000, real = 4 * ms) => { const t0 = Date.now(); for (let v = 0; !cond(); v += 5) { if (v > ms || Date.now() - t0 > real) return false; now += 5; runTimers(); await new Promise(r => setImmediate(r)); } return true; };
  H.tick = async (n = 1) => { for (let i = 0; i < n; ++i) { await new Promise(r => setImmediate(r)); runTimers(); } };
  H.wait = ms => { now += ms; runTimers(); };
  H.realSetTimeout = realSetTimeout;
  let BOOT = null, T0 = null;
  H.reset = () => {
    const M = H.M, C = window.S88C;
    H.wait(1000); // (the timers the test before left run now, on its state)
    if (T0 && M.transport !== T0) M.transport = T0;
    if (M.transport.playing || T.playing) {
      M.stop();
      H.wait(250); // Let the bridge's pending stop expire before the next test supplies its first transport frame.
    }
    for (const k of Object.keys(T)) delete T[k]; T.playing = false;
    if (M.transport.mode !== 'PATTERN') M.transport.mode = 'PATTERN'; if (M.transport.rec) M.transport.rec = false;
    H.statusCur = undefined; H.statusPatch = undefined; H.replyOverride = undefined;
    St.reset(); H.U.transport = X.initial();
    if (M.cards) for (const k of Object.keys(M.cards)) delete M.cards[k];
    Doc.load(O.clone(BOOT)); Doc.errors.length = 0; Doc.log = null; H.frames(1);
  };
  H.ready = (async () => { await engReady; await A.ready(); await H.tick(5); H.frames(3); await H.tick(3); BOOT = O.clone(H.M.song); T0 = H.M.transport; return H; })();
  return H;
}
module.exports = { boot };
