// STELLATE 88 system software: files, presets and the calls into the engine that may not exist
// yet. api(cmd, ...) goes to S88.call (the plugin's native function or the WebAssembly backend,
// spec 7) and falls back to a local version (localStorage, a download, a file picker) when the
// backend does not answer. Presets and demo songs are fetched lazily and the screen degrades if
// they are missing. Defines window.S88L.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, D = window.S88D, P = window.S88PNG, L = window.S88L = /** @type {S88LibApi} */ ({});
const TIMEOUT = {};
/** @param {number} ms */
const later = ms => new Promise(r => setTimeout(() => r(TIMEOUT), ms));
const DIALOGS = new Set(['exportFile', 'importFile']);
L.calls = []; // the api calls, for the tests (S88_KEEP_CALLS): the app keeps none, each edit sends a whole song
/** @param {unknown[]} call */
L.logCall = call => { if (Reflect.get(window, 'S88_KEEP_CALLS')) L.calls.push(call.map(a => typeof a === 'string' && a.length > 4000 ? '(long)' : a)); };

// ======================================================================= the local stand-ins
/** @type {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} */
const store = (typeof localStorage !== 'undefined' && localStorage) || (() => { /** @type {Map<string, string>} */ const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; })();
/** @template T @param {string} k @param {T} d @returns {T} (what was stored there: any JSON) */
const getJ = (k, d) => { try { const v = store.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
/** @param {string} k @param {unknown} v */
const setJ = (k, v) => { try { store.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
/** @typedef {{ name: string, modified: number }} SongMark a song saved here (its PNG under s88.song.<name>) */
/** @type {LocalStandIns} */
const local = {
  listSongs: () => getJ('s88.songs', /** @type {SongMark[]} */ ([])).map(n => ({ name: n.name, modified: n.modified, png: store.getItem('s88.song.' + n.name) || '' })),
  saveSong: (name, b64) => { const l = getJ('s88.songs', /** @type {SongMark[]} */ ([])).filter(s => s.name !== name); l.unshift({ name, modified: Date.now() }); try { store.setItem('s88.song.' + name, b64); } catch { return false; }
    return setJ('s88.songs', l); },
  loadSong: name => store.getItem('s88.song.' + name),
  deleteSong: name => { setJ('s88.songs', getJ('s88.songs', /** @type {SongMark[]} */ ([])).filter(s => s.name !== name)); store.removeItem('s88.song.' + name); return true; },
  exportFile: (name, b64, mime) => L.download(name, P.fromB64(b64), mime) ? name : '',
  importFile: exts => Promise.resolve(Host.pickFile(exts)).then(f => f ? { name: f.name, base64: P.toB64(f.bytes) } : null),
  listPresets: kind => getJ('s88.presets.' + kind, /** @type {UserPreset[]} */ ([])),
  savePreset: (kind, name, json) => { const l = getJ('s88.presets.' + kind, /** @type {UserPreset[]} */ ([])).filter(p => p.name !== name); l.push({ name, json }); return setJ('s88.presets.' + kind, l); },
  deletePreset: (kind, name) => setJ('s88.presets.' + kind, getJ('s88.presets.' + kind, /** @type {UserPreset[]} */ ([])).filter(p => p.name !== name)),
  ramp: () => null, stutter: () => null, bake: () => null,
};
L.local = local;
/** the file that a command is given: held by the host (file: its key), or its bytes in base 64 (data) and its name. Neither: the person picks one. null: none was
 * @param {{ file?: string, data?: string, name?: string }} a @param {string[]} exts @returns {Promise<File | null>} */
L.handed = async (a, exts) => {
  if (a.file) return Host.file(a.file);
  const f = a.data ? { name: a.name, base64: a.data } : await L.api('importFile', exts);
  return f && f.base64 ? new File([/** @type {BlobPart} */ (P.fromB64(f.base64))], String(f.name || a.name || '')) : null;
};
/** the same for a command that takes several: files is a list of { file } or { data, name }, and a key may hold a list of them (a folder) @param {CommandArgs} a @param {string[]} exts @returns {Promise<File[]>} */
L.allHanded = async (a, exts) => {
  const out = [];
  for (const x of a.files || [a]) { const f = await L.handed(x, exts); if (f) out.push(...[f].flat()); }
  return out;
};
/** why the files a command is given can't be had, '' when they can @param {CommandArgs} a */
L.notHanded = a => a.files && !(a.files.length && a.files.every((/** @type {CommandArgs} */ x) => x && (x.file || x.data))) ? 'Each file is the key it is held by (file), or its bytes in base 64 (data) and its name'
  : (a.files || [a]).some((/** @type {CommandArgs} */ x) => x.file && !Host.file(x.file)) ? 'That file is not held any more' : '';
/** a sound in one channel, at RATE, and no longer than SECS @param {{ left: Float32Array, right: Float32Array, rate: number }} x @param {number} rate @param {number} secs */
L.oneChannel = (x, rate, secs) => {
  const by = x.rate / rate, last = x.left.length - 1, out = new Float32Array(Math.min(Math.round(secs * rate), Math.round(x.left.length / by))), at = (/** @type {number} */ k) => ((x.left[Math.min(last, k)] ?? 0) + (x.right[Math.min(last, k)] ?? 0)) / 2;
  for (let i = 0; i < out.length; ++i) { const k = Math.floor(i * by), on = i * by - k; out[i] = on ? at(k) * (1 - on) + at(k + 1) * on : at(k); }
  return out;
};
/** what the audio commands read */
L.SOUNDS = ['wav', 'aif', 'aiff', 'flac', 'mp3', 'ogg', 'm4a'];
L.api = async (cmd, ...args) => {
  L.logCall([cmd, ...args]);
  if (M.call) {
    // A failed name check must never authorize a replacement. Keep reads and writes on the same disk.
    if (cmd === 'loadSong' || cmd === 'saveSong' || cmd === 'createSong') {
      const result = await Promise.race([M.call(cmd, ...args), later(5000)]);
      if (cmd === 'loadSong' ? result === null || typeof result === 'string' : typeof result === 'boolean') return result;
      throw new Error('Disk did not confirm ' + (cmd === 'loadSong' ? 'the read' : 'the save'));
    }
    try {
      // a dialog waits for the person (no time limit: a save dialog left open is not a failure to fall back from)
      // A cold compute worker may still be downloading the engine on a slow connection.
      const timeout = cmd === 'smartMix' ? 300000 : cmd === 'scala' ? 60000 : 5000;
      const r = DIALOGS.has(cmd) ? await M.call(cmd, ...args) : await Promise.race([M.call(cmd, ...args), later(timeout)]);
      if (r !== TIMEOUT && r !== undefined && !(r && r.error === 'unknown command')) return typeof r === 'string' && /^\s*[[{]/.test(r) && cmd.startsWith('list') ? JSON.parse(r) : r;
    } catch (e) { /* fall back */ }
  }
  const fn = Reflect.get(local, cmd); // (a call by name: the engine's arguments)
  return typeof fn === 'function' ? Reflect.apply(fn, local, args) : null;
};
// whether the engine answers at all

// ======================================================================= files out: the three ways
L.download = (name, bytes, mime) => !!Host.download(name, bytes, mime); // (the host's: a browser's download, a phone's share sheet)
// In a claude.ai artifact the sandbox refuses a download the page starts; the host's downloads capability saves the
// file instead. It must be asked for inside the click's handling: call this first, before any await, and hand what it
// gives to exportFile. null when there is no such host.
L.downloadsCapability = () => {
  try { const c = typeof window !== 'undefined' && window.claude; return c && typeof c.use === 'function' ? Promise.resolve(c.use('downloads')).catch(() => null) : null; } catch (e) { return null; }
};
// -> {ok, where, cancelled, error, via}: the capability, then the backend (the plugin's save dialog, the browser's
// download), then a plain download
L.exportFile = async (name, bytes, mime, cap) => {
  const d = cap ? await cap : null;
  if (d && typeof d.save === 'function') {
    try { const r = await d.save({ filename: name, data: new Blob([bytes.buffer instanceof ArrayBuffer ? /** @type {Uint8Array<ArrayBuffer>} */ (bytes) : bytes.slice()], { type: mime }) }); if (r !== false) return { ok: true, where: name, via: 'claude' }; return { ok: false, cancelled: true, via: 'claude' }; }
    catch (e) { /* fall through to a download */ }
  }
  const r = await L.api('exportFile', name, P.toB64(bytes), mime);
  if (r === '' || r === null || r === false) return { ok: false, cancelled: r === '', via: M.plugin ? 'plugin' : 'browser' };
  return { ok: true, where: typeof r === 'string' ? r : name, via: M.plugin ? 'plugin' : 'browser' };
};

// ======================================================================= presets, fetched once
/** @param {unknown} v @returns {v is Record<string, Promise<unknown>>} */
const isFileCache = v => typeof v === 'object' && v !== null && !Array.isArray(v);
const rawCache = Reflect.get(window, 'S88Files');
/** @type {Record<string, Promise<unknown>>} */
const cache = isFileCache(rawCache) ? rawCache : {};
Reflect.set(window, 'S88Files', cache); // (one shelf with ui/stellate.js: the genres and the sounds are megabytes once read)
L.fetchJSON = url => cache[url] || (cache[url] = (async () => {
  try { if (typeof fetch === 'undefined') return null; const r = await fetch(url); if (!r.ok) return null; return await r.json(); } catch (e) { return null; }
})());
/** a text file, fetched once (SPL's libraries, ui/spl/libraries/*.spl): its text, or null */
/** @type {Record<string, Promise<string | null>>} */
const texts = {};
// SPL scripts are named by kind and name (spl/effects/tape.spl). The catalog (os/app/spl-catalog.js) fills
// L.splPaths with the folder each one is filed in (effects/time/tape), so a name keeps working when a file moves.
// (a genre's folder is in its record)
const genreFile = (/** @type {string} */ name) => { const id = /^genres\/([^/]+)$/.exec(name), band = window.S88?.band; return id && id[1] && band?.genreFile ? band.genreFile(id[1]) : ''; };
const splUrl = (/** @type {string} */ url) => { const m = /^spl\/(.+)\.spl$/.exec(url), key = m && m[1], to = key ? (L.splPaths?.[key] || genreFile(key)) : ''; return to ? 'spl/' + to + '.spl' : url; };
L.splUrl = splUrl;
L.fetchText = url => (url = splUrl(url), texts[url] || (texts[url] = (async () => {
  try { if (typeof fetch === 'undefined') return null; const r = await fetch(url); if (!r.ok) return null; return await r.text(); } catch (e) { return null; }
})()));
/** a file's bytes, fetched once (the photo disk's pictures, ui/photos/*.png): its bytes, or null */
/** @type {Record<string, Promise<Uint8Array | null>>} */
const bytesCache = {};
L.fetchBytes = url => {
  const hit = bytesCache[url];
  if (hit) return hit;
  const p = (async () => {
    try { if (typeof fetch === 'undefined') return null; const r = await fetch(url); if (!r.ok) return null; return new Uint8Array(await r.arrayBuffer()); } catch (e) { return null; }
  })();
  bytesCache[url] = p;
  cache['bytes:' + url] = p;
  return p;
};
L.KINDS = { patches: 'presets/patches.json', kits: 'presets/kits.json', fx: 'presets/fx.json', inserts: 'presets/inserts.json', mangles: 'presets/mangles.json', grooves: 'presets/grooves.json', consoles: 'presets/consoles.json', mics: 'presets/mics.json', masters: 'presets/masters.json', speakers: 'presets/speakers.json', ops: 'presets/ops.json', voices: '' }; // (ops: OPERATOR SOUNDS, one operator's settings) // (voices: the engine's, built in by app/voice.js)
L.presets = {}; // kind -> [{name, cat, ...}] once loaded
// (the sounds, the kits and the operators are in drawers, ui/drawers.js: their list is there for whoever reads it, and a sound is unpacked when it is wanted)
const DRAWN = ['patches', 'kits', 'ops'], Drawers = window.S88Drawers;
for (const kind of DRAWN) Object.defineProperty(L.presets, kind, { configurable: true, enumerable: true, get() { try { return Drawers.list(kind); } catch (e) { return (L.builtin[kind] || []).slice(); } },
  set(value) { Object.defineProperty(L.presets, kind, { value, configurable: true, enumerable: true, writable: true }); } });
L.user = {}; // kind -> [{name, json}]
/** @type {Record<string, Promise<unknown>>} */
const presetWait = {}; // kind -> a promise: the presets and the ones saved here are in
// a preset of a loaded kind by name (ui/library.js)
L.presetNamed = (/** @type {string} */ kind, /** @type {string} */ name) => window.S88Library.named(L.presets[kind] || [], name);
// (the built-in ones stand in for a file that is missing, and are not there otherwise)
L.loadPresets = kind => {
  if (DRAWN.includes(kind)) { presetWait[kind] ||= Promise.all([Drawers.ready(kind).catch((/** @type {unknown} */ e) => { delete presetWait[kind]; window.S88Faults?.warn('presets did not load: ' + kind, e); }), L.refreshUser(kind).catch(() => {})]); return L.presets[kind] || []; }
  if (!L.presets[kind]) { L.presets[kind] = L.KINDS[kind] ? [] : (L.builtin[kind] || []).slice(); // (no file: the built-in ones at once)
    const url = L.KINDS[kind];
    presetWait[kind] = Promise.all([(url ? L.fetchJSON(url) : Promise.resolve(null)).then(v => { if (Array.isArray(v)) L.presets[kind] = v; else L.presets[kind] = (L.builtin[kind] || []).slice(); }), L.refreshUser(kind).catch(() => {})]); }
  return L.presets[kind] || [];
};
L.presetsReady = kind => { if (DRAWN.includes(kind)) return Drawers.ready(kind).catch(() => {}).then(() => { L.loadPresets(kind); return presetWait[kind]; }); L.loadPresets(kind); return presetWait[kind] || Promise.resolve(); };
L.refreshUser = async kind => { const v = await L.api('listPresets', kind); L.user[kind] = Array.isArray(v) ? v : []; };
L.saveUser = async (kind, name, obj) => { await L.api('savePreset', kind, name, JSON.stringify(obj)); await L.refreshUser(kind); };
L.songIndex = null;
/** @type {Promise<SongIndexEntry[]> | null} */
let songWait = null;
L.loadSongIndex = () => { if (!L.songIndex) { L.songIndex = []; songWait = L.fetchJSON('songs/index.json').then(v => { L.songIndex = Array.isArray(v) ? v : []; return L.songIndex; }); } return L.songIndex; };
L.songIndexReady = () => { L.loadSongIndex(); return songWait || Promise.resolve(L.songIndex || []); }; // (loaded: a list)
L.genres = null;

// a few presets that are always there, so every menu has an init and something to pick
/** @type {[number, number, number, number][]} */
const ACID_WALK_NOTES = [[0, 36, 0, 1], [2, 36, 0, 0], [3, 48, 1, 0], [4, 36, 0, 1], [6, 39, 0, 0], [7, 41, 1, 1], [8, 36, 0, 0], [10, 46, 0, 1], [11, 36, 1, 0], [12, 43, 0, 0], [14, 36, 0, 1], [15, 48, 1, 0]];
L.builtin = {
  patches: [
    { name: 'INIT', cat: 'INIT', patch: null },
    { name: 'SAW BASS', cat: 'BASS', patch: { name: 'SAW BASS', algo: 11, filter: 2, cut: 60, res: 40, fenv: 50, glide: 60, glideMode: 2, accent: 70, ops: [{ type: 'OSC', wave: 2, ratio: 1, env: { a: 0, d: 300, s: 60, r: 80 } }] } },
    { name: 'ACID BASS', cat: 'BASS', patch: { name: 'ACID BASS', algo: 11, filter: 2, cut: 50, res: 85, fenv: 70, drive: 30, glide: 80, glideMode: 2, accent: 80, menv: { a: 0, d: 200, s: 0, r: 100 }, ops: [{ type: 'OSC', wave: 2, ratio: 3, env: { a: 0, d: 400, s: 70, r: 60 } }] } },
    { name: 'SQUARE LEAD', cat: 'LEAD', patch: { name: 'SQUARE LEAD', algo: 11, filter: 1, cut: 95, res: 20, glide: 40, ops: [{ type: 'OSC', wave: 3, pw: 40, ratio: 3, level: 74, unison: 2, detune: 10, env: { a: 5, d: 600, s: 70, r: 200 } }] } },
    { name: 'FM PIANO', cat: 'KEYS', patch: { name: 'FM PIANO', algo: 2, filter: 1, cut: 110, ops: [{ type: 'FM', ratio: 13, level: 35, env: { a: 0, d: 500, s: 0, r: 300 } }, { type: 'OSC', wave: 0, ratio: 3, env: { a: 1, d: 1800, s: 30, r: 500 } }, { type: 'FM', ratio: 3, level: 45, env: { a: 0, d: 900, s: 0, r: 400 } }, { type: 'OSC', wave: 0, ratio: 3, fine: 6, env: { a: 1, d: 1800, s: 30, r: 500 } }] } },
    { name: 'GLASS TABLE', cat: 'PAD', patch: { name: 'GLASS TABLE', algo: 11, filter: 1, cut: 85, ops: [{ type: 'TABLE', table: 'DRAWN', pos: 20, level: 51, unison: 4, detune: 18, morph: { on: 1, from: 0, stages: [{ to: 3, time: 1200, sync: 0 }, { to: 7, time: 3000, sync: 0 }], loop: 2 }, env: { a: 800, d: 2000, s: 85, r: 1800 } }] } },
    { name: 'PD RESO', cat: 'LEAD', patch: { name: 'PD RESO', algo: 11, filter: 0, ops: [{ type: 'PD', wave: 5, pos: 70, ratio: 3, env: { a: 0, d: 900, s: 40, r: 300 } }] } },
    { name: 'NYLON PLUCK', cat: 'PLUCK', patch: { name: 'NYLON PLUCK', algo: 11, filter: 1, cut: 100, ops: [{ type: 'PLUCK', wave: 2, pos: 80, damp: 40, ratio: 3, env: { a: 0, d: 3000, s: 0, r: 400 } }] } },
    { name: 'ROBOT CHOIR', cat: 'VOX', patch: { name: 'ROBOT CHOIR', algo: 11, filter: 0, ops: [{ type: 'VOICE', engine: 3, choir: 4, members: [{ sings: 1 }, { sings: 3 }, { sings: 5 }, { sings: -8 }], voiceType: 2, cons: 80, breath: 15, env: { a: 30, d: 500, s: 90, r: 400 } }] } },
  ],
  kits: [{ name: 'INIT KIT', cat: 'INIT', kit: null },
    { name: 'ANALOG BOOM', cat: 'BOOM', kit: ['BOOM KICK', 'BOOM SNARE', 'CLOSED HAT', 'OPEN HAT', 'CLAP', 'TOM', 'RIM', 'COWBELL'].map((m, i) => ({ name: m, note: 36 + i, choke: i === 2 || i === 3 ? 1 : 0, filter: 0, algo: 11, ops: [{ type: 'DRUM', wave: [0, 2, 8, 9, 7, 4, 6, 11][i], pos: 50, snap: 50, env: { a: 0, d: 400, s: 0, r: 200 } }] })) },
    { name: 'ANALOG CLUB', cat: 'CLUB', kit: ['CLUB KICK', 'CLUB SNARE', 'CLOSED HAT', 'OPEN HAT', 'CLAP', 'TOM', 'RIM', 'CYMBAL'].map((m, i) => ({ name: m, note: 36 + i, choke: i === 2 || i === 3 ? 1 : 0, filter: 0, algo: 11, ops: [{ type: 'DRUM', wave: [1, 3, 8, 9, 7, 4, 6, 10][i], pos: 55, snap: 60, env: { a: 0, d: 350, s: 0, r: 200 } }] })) }],
  fx: [{ name: 'INIT', slot: { type: 'OFF', ret: 70 } }],
  inserts: [{ name: 'INIT', insert: { type: 'OFF', p: [50, 50, 50, 50], mix: 100 } }],
  mangles: [{ name: 'EMPTY', modes: [0, 1, 3], mangles: [] }, { name: 'ACID LINE', modes: [1], mangles: [{ type: 'ACID', on: 1, p: { seed: 7, steps: 16, density: 70, slide: 30, accent: 35, range: 1, lock: 1 } }] },
    { name: 'TRESILLO KICK', modes: [3], mangles: [{ type: 'EUCLID', on: 1, p: { steps: 8, hits: 3, rot: 0, note: 0, vel: 110, accent: 0 } }] }, { name: 'CHORD STABS', modes: [0], mangles: [{ type: 'PROGRESSION', on: 1, p: { text: 'SONG', bars: 1, style: 2, low: 52, spread: 0, vel: 90 } }] }],
  grooves: [{ name: 'FOUR ON THE FLOOR', mode: 3, pattern: { name: 'FOUR', len: 16, notes: [0, 4, 8, 12].map(s => ({ s, n: 0, l: 1, v: 110 })).concat([4, 12].map(s => ({ s, n: 4, l: 1, v: 100 })), [2, 6, 10, 14].map(s => ({ s, n: 3, l: 1, v: 90 }))) } },
    { name: 'ACID WALK', mode: 1, pattern: { name: 'WALK', len: 16, notes: ACID_WALK_NOTES.map(([s, n, g, a]) => ({ s, n, l: 1, v: 100, g, a })) } }],
};
L.initPatch = () => D.initPatch();
L.patchFrom = rec => rec && rec.patch ? M.patch(JSON.parse(JSON.stringify(rec.patch))) : D.initPatch();

// ======================================================================= the PNG round trip
/** Selects the one live instrument on a track using the same rule as Model.cpp.
 * @param {Track | null | undefined} tr */
function liveInstrumentOf(tr) {
  const list = tr?.extPlugins;
  if (!Array.isArray(list) || !list.length) return null;
  for (const ep of list) if (ep && (ep.isInstrument || ep.slot === 0)) return ep;
  return list.find(Boolean) || null;
}
/** Only live hosted plug-in descriptors (first live instrument + track inserts), never kindWas.PLUGIN, and where each is.
 * @param {RawSong | null | undefined} song */
function* livePluginDescriptors(song) {
  for (const [t, tr] of (song?.tracks || []).entries()) {
    if (!tr) continue;
    const inst = liveInstrumentOf(tr);
    if (inst) yield { t, p: inst, isInst: true, slot: inst.slot ?? 0, path: ['tracks', t, 'extPlugins', (tr.extPlugins || []).indexOf(inst)] };
    for (const [k, ins] of (tr.inserts || []).entries()) {
      if (ins?.ext) yield { t, p: ins.ext, isInst: false, slot: k, path: ['tracks', t, 'inserts', k, 'ext'] };
    }
  }
}
// ---- what a hosted plug-in last gave of itself. It is told to the song with no step of undo, and undo does not take it away.
/** by uid @type {Map<string, { ref: string, pluginId: string }>} */
const captured = new Map();
/** where the plug-in UID is in the song now, or null @param {string | undefined} uid */
M.findPlugin = uid => {
  if (uid) for (const x of livePluginDescriptors(M.song)) if (x.p.uid === uid) return x;
  return null;
};
/** what the host's answer says of one plug-in @param {S88CaptureStatesResult | null | undefined} cap @param {string} addr @param {string | undefined} pluginId */
const capturedRef = (cap, addr, pluginId) => {
  const ref = cap?.refs?.[addr];
  return typeof ref === 'string' && ref && pluginId && cap?.plugins?.[addr] === pluginId ? ref.slice(0, 96) : '';
};
/** the song's live plug-ins are given the state the host has just saved of each. No step of undo */
M.stampPluginStates = cap => {
  /** @type {Op[]} */ const ops = [];
  for (const { t, p, isInst, slot, path } of livePluginDescriptors(M.song)) {
    const ref = capturedRef(cap, M.pluginAddress(t, { slot, isInstrument: isInst, ...(p.uid ? { uid: p.uid } : {}) }), p.pluginId);
    if (!ref) continue;
    trustedStateRefs.add(ref);
    if (p.uid) captured.set(p.uid, { ref, pluginId: p.pluginId || '' });
    if (ref !== p.stateRef) ops.push(window.S88Ops.set([...path, 'stateRef'], ref));
  }
  return ops.length > 0 && window.S88Doc.dispatch(ops, { history: false, source: 'engine', label: 'CAPTURE PLUGIN STATE' });
};
// Whatever takes a plug-in out of the song (a command of any room, a sound put over it, a trial), the host is asked for its
// state first: the question is on its way before the song without it (os/doc/store.js)
M.pluginsLeave = (before, after) => {
  if (before.tracks === after.tracks || !M.host?.captureStates) return;
  /** @type {Map<string, string>} */ const left = new Map();
  for (const { p } of livePluginDescriptors(before)) if (p.uid) left.set(p.uid, p.pluginId || '');
  if (!left.size) return;
  for (const { p } of livePluginDescriptors(after)) if (p.uid) left.delete(p.uid);
  if (!left.size) return;
  for (const uid of left.keys()) captured.delete(uid);
  const song = window.S88Doc.standing().song;
  void M.host.captureStates().then(cap => {
    /** @type {Record<string, string>} */ const refs = {};
    /** @type {Record<string, string>} */ const plugins = {};
    for (const [uid, pluginId] of left) {
      const ref = capturedRef(cap, uid, pluginId);
      if (!ref) continue;
      trustedStateRefs.add(ref);
      captured.set(uid, { ref, pluginId });
      refs[uid] = ref; plugins[uid] = pluginId;
    }
    // (undone already, before the host answered)
    if (window.S88Doc.standing().song === song) M.stampPluginStates({ refs, plugins });
  });
};
M.pluginsBack = (now, song) => {
  if (!captured.size || now.tracks === song.tracks) return song;
  /** @type {Map<string, string>} */ const here = new Map();
  for (const { p } of livePluginDescriptors(now)) if (p.uid) here.set(p.uid, p.stateRef || '');
  /** @type {Op[]} */ const ops = [];
  for (const { p, path } of livePluginDescriptors(song)) {
    const last = p.uid ? captured.get(p.uid) : undefined;
    if (!p.uid || !last || last.pluginId !== p.pluginId || last.ref === p.stateRef) continue;
    // (a state that was put there by hand since is an edit like any other)
    if (here.has(p.uid) && here.get(p.uid) !== last.ref) continue;
    ops.push(window.S88Ops.set([...path, 'stateRef'], last.ref));
  }
  return ops.length ? window.S88Ops.applyAll(song, ops) : song;
};
/** All hosted plug-in descriptors (including stashed kindWas.PLUGIN) for preserving media & saved blobs.
 * @param {RawSong | null | undefined} song */
function* pluginDescriptors(song) {
  for (const [t, tr] of (song?.tracks || []).entries()) {
    if (!tr) continue;
    for (const p of tr.extPlugins || []) if (p) yield { t, p, isInst: !!p.isInstrument, slot: p.slot ?? 0 };
    const keptPlugin = tr.kindWas && Reflect.get(tr.kindWas, 'PLUGIN');
    if (keptPlugin && typeof keptPlugin === 'object' && Array.isArray(Reflect.get(keptPlugin, 'extPlugins'))) {
      for (const p of Reflect.get(keptPlugin, 'extPlugins')) if (p) yield { t, p, isInst: !!p.isInstrument, slot: p.slot ?? 0 };
    }
    for (const [k, ins] of (tr.inserts || []).entries()) {
      if (ins?.ext) yield { t, p: ins.ext, isInst: false, slot: k };
    }
  }
}
/** @param {RawSong | null | undefined} song */
function* recordings(song) {
  for (const tr of song?.tracks || []) for (const t of [tr, tr.kindWas && Reflect.get(tr.kindWas, 'AUDIO'), tr.bounce]) {
    if (!t) continue;
    if (t.freeze) yield t.freeze;
    if (t.bounce) yield t.bounce;
    yield* t.clips || [];
    for (const c of t.comps || []) yield* c.lanes || [];
  }
  for (const { p } of pluginDescriptors(song)) yield p;
  yield* song?.cubes || [];
  yield* song?.loops || [];
  yield song?.tapeTable?.tape;
}
const mediaKeys = ['media', 'firstMedia', 'latestMedia', 'worn', 'frozenMediaId'];
/** In-memory cache + IndexedDB persistence of hosted plug-in state blobs so page reloads never drop them.
 * @type {Map<string, Uint8Array>} */
const extStateBlobs = new Map();
/** State refs created locally in this session or approved by the person once.
 * @type {Set<string>} */
const trustedStateRefs = new Set();
const EXT_STATE_DB = 'stellate88_ext_states';
const EXT_STATE_STORE = 'blobs';
/** @type {Promise<IDBDatabase | null> | null} */
let extStateDbPromise = null;
const openExtStateDb = () => {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (extStateDbPromise) return extStateDbPromise;
  extStateDbPromise = new Promise(resolve => {
    try {
      const req = indexedDB.open(EXT_STATE_DB, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(EXT_STATE_STORE)) {
          req.result.createObjectStore(EXT_STATE_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { extStateDbPromise = null; resolve(null); };
    } catch { extStateDbPromise = null; resolve(null); }
  });
  return extStateDbPromise;
};
/** @param {string} ref @param {Uint8Array} bytes @returns {Promise<boolean>} */
const idbPutExtState = async (ref, bytes) => {
  const db = await openExtStateDb();
  if (!db) return false;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(EXT_STATE_STORE, 'readwrite');
      tx.objectStore(EXT_STATE_STORE).put(bytes, ref);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch { resolve(false); }
  });
};
/** @param {string} ref @returns {Promise<Uint8Array | null>} */
const idbGetExtState = async ref => {
  const db = await openExtStateDb();
  if (!db) return null;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(EXT_STATE_STORE, 'readonly');
      const req = tx.objectStore(EXT_STATE_STORE).get(ref);
      req.onsuccess = () => {
        const v = req.result;
        if (v instanceof Uint8Array) resolve(v);
        else if (v instanceof ArrayBuffer) resolve(new Uint8Array(v));
        else resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
};
L.clearExtStateMemory = () => { extStateBlobs.clear(); extStateDbPromise = null; };
M.pendingStateApproval ||= new Set();
M.declinedStateRefs ||= new Set();
M.approveOpenedStates = async (allow, refs) => {
  const list = Array.isArray(refs) && refs.length ? refs.slice() : [...(M.pendingStateApproval || [])];
  for (const r of list) {
    M.pendingStateApproval?.delete(r);
    if (allow) {
      trustedStateRefs.add(r);
      M.declinedStateRefs?.delete(r);
    } else {
      M.declinedStateRefs?.add(r);
    }
  }
  if (list.length && M.host?.approveStates) {
    await M.host.approveStates(list, !!allow);
  }
  return list;
};
L.mediaOf = song => {
  const ids = new Set();
  for (const c of recordings(song)) if (c)
    for (const k of mediaKeys) if (c[k] > 0) ids.add(c[k]);
  return [...ids].sort((a, b) => a - b);
};
L.remapMedia = (song, map) => {
  for (const c of recordings(song)) if (c) {
    if (c.firstMedia && c.latestMedia && !(map[c.firstMedia] && map[c.latestMedia])) {
      delete c.firstMedia; delete c.latestMedia; delete c.passCount; delete c.passPhase;
    }
    if (c.worn && !map[c.worn]) delete c.worn;
    for (const k of mediaKeys) if (map[c[k]]) c[k] = map[c[k]];
  }
  return song;
};
L.userSamples = () => (M.samples || []).map((s, i) => /** @type {[Sample, number]} */ ([s, i])).filter(([s]) => s && s.user && s.data);
// Save a separate, self-contained disk without renaming the open song or adding an undo step.
L.saveSongCopy = async () => {
  const song = M.song;
  const base = (song.name || '').replace(/[\/\\:*?"<>|]/g, '').trim() || 'UNTITLED';
  for (let i = 1; i <= 999; ++i) {
    const suffix = i === 1 ? '' : ' ' + i;
    const name = Array.from(base).slice(0, 20 - suffix.length).join('').trimEnd() + suffix;
    if (await L.api('loadSong', name) !== null) continue;
    if (M.song !== song) throw new Error('Song changed');
    const png = await L.songPNG(name);
    if (await L.api('createSong', name, P.toB64(png)) !== true) throw new Error('Save not confirmed');
    // (a new entry is nobody else's, whatever had that name before it)
    setJ(ENTRIES, entries().filter(([, e]) => e.name !== name));
    window.S88App.filesDirty = true;
    return name;
  }
  throw new Error('Choose another song name');
};
// A SONG AND ITS FILE under Songs, Yours. Each song that is open knows the entry it was opened from, or was last saved in, by its
// id: { name, of } with of the song's own name then. A song that is opened gets an id of its own (ui/daw.js open), so that two
// songs never write in one entry.
/** @typedef {{ name: string, of: string }} SongEntry */
const ENTRIES = 's88.song.entries', entries = () => getJ(ENTRIES, /** @type {[string, SongEntry][]} */ ([]));
L.entryOf = id => entries().find(([of]) => of === id)?.[1] || null;
L.setEntry = (id, name, of) => { if (id) setJ(ENTRIES, /** @type {[string, SongEntry][]} */ ([[id, { name, of }]]).concat(entries().filter(([q]) => q !== id)).slice(0, 200)); };
// Saved in its own entry, in place of what was there. The first time it gets one, and so it does after its entry was thrown away.
// A song that has been renamed takes its entry along. as: in a new entry, which is the song's from now on.
const saveNow = async (/** @type {boolean} */ as) => {
  const song = M.song, id = String(song.id || ''), own = as ? null : L.entryOf(id), there = !!own && await L.api('loadSong', own.name) !== null;
  if (there && own.of === song.name) {
    const png = await L.songPNG(own.name);
    if (Array.isArray(M.lastSaveWarnings) && M.lastSaveWarnings.some(w => w && w.missingBlob)) {
      throw new Error('Plug-in state blob is missing; refusing to replace the saved file silently. Use Save As to keep a separate copy.');
    }
    if (await L.api('saveSong', own.name, P.toB64(png)) !== true) throw new Error('Save not confirmed');
    window.S88App.filesDirty = true;
    return own.name;
  }
  const name = await L.saveSongCopy();
  L.setEntry(id, name, String(song.name));
  // (only once the new one is safe; never delete the good file if a state blob was missing)
  if (there && !(Array.isArray(M.lastSaveWarnings) && M.lastSaveWarnings.some(w => w && w.missingBlob))) {
    await L.api('deleteSong', own.name);
  }
  return name;
};
let saving = /** @type {Promise<unknown>} */ (Promise.resolve());
// Seal the edit being saved so another turn of the same dial counts as a change.
const savedSteps = new Map();
L.songChanged = () => {
  const step = window.S88Doc.history.at(-1), saved = savedSteps.get(M.song.id);
  return saved ? saved.deref() !== step || !step : !!step && step.label !== 'OPEN';
};
L.saveSong = ({ as = false } = {}) => { const now = saving.then(async () => {
  const doc = window.S88Doc, step = doc.history.at(-1), id = M.song.id;
  doc.seal();
  const name = await saveNow(as);
  if (step) savedSteps.set(id, new WeakRef(step)); else savedSteps.delete(id);
  return name;
}); saving = now.catch(() => {}); return now; };
// A disk and a film both need the takes belonging to the same completed
// loop generations. Work on a detached song so neither changes the timeline.
L.songWithMedia = async json => {
  const song = JSON.parse(json);
  if (song.loss?.some((/** @type {LossRoute} */ r)=>r.on) && M.loopSnapshot) {
    const loops = await M.loopSnapshot();
    if (Array.isArray(loops)) song.loops = loops;
  }
  if (M.tableSnapshot) await M.tableSnapshot(song);
  const ids = L.mediaOf(song);
  const media = ids.length && M.audioOut ? await M.audioOut(ids) : [];
  const stored = new Set(media.filter(m=>m.pcm).map(m=>m.id));
  for (const loop of song.loops || []) {
    const required = loop.passCount ? [loop.media,loop.firstMedia,loop.latestMedia] : [loop.media];
    if (required.some(id=>!stored.has(id))) {
      const error = new Error('Missing loop audio. Freeze the loop and try saving again.');
      error.name = 'LoopStorageError';
      throw error;
    }
  }
  return {song,media};
};
// Map references are local bank indices. A link must bring the referenced
// recordings, just like a disk, or decline before putting it on the clipboard.
// A Jam edit may carry just a patch, a layer, or the inserted tracks.
// With a previous song, report only changed references. A knob beside
// a local recording is shareable even when the recording itself is not.
/** @param {unknown} part @param {unknown} [previous] @returns {number[]} */
function mappedUsers(part,previous) {
  /** @type {Set<number>} */
  const ids=new Set(), O=window.S88Ops;
  /** @param {unknown} i */
  function add(i) {
    if (typeof i === 'number' && i>=0 && (!M.samples[i] || M.samples[i].user)) ids.add(i);
  }
  /** @param {unknown} x @param {unknown} old */
  function visit(x,old) {
    if (!x || x===old || typeof x!=='object') return;
    if (Array.isArray(x)) { x.forEach((item,i)=>visit(item,O.get(old,[i]))); return; }
    if ('sampler' in x && !O.equal(x.sampler,O.get(old,['sampler']))) {
      const rows=O.get(x,['sampler','regions']);
      if (Array.isArray(rows)) for (const row of rows) { add(row?.sample); add(row?.right); }
    }
    if ('sample' in x && x.sample!==O.get(old,['sample'])) add(x.sample);
    if ('units' in x && x.units && typeof x.units==='object')
      for (const [id,unit] of Object.entries(x.units)) visit(unit,O.get(old,['units',id]));
    for (const key of ['tracks','sounds','patch','kit','layers','ops'])
      if (key in x) visit(Reflect.get(x,key),O.get(old,[key]));
  }
  visit(part,previous);
  return [...ids];
}
L.hasMappedSamples = (part,previous) => mappedUsers(part,previous).length>0;
L.linkSong = song => {
  let bytes=0;
  const recordings=mappedUsers(song).map(index=>{
    const s=M.samples[index];
    if (!s || (bytes+=(s.right?4:2)*(s.len??s.data?.length??0))>1048576 || !s.data)
      throw Error('The sampler recordings need a disk PNG or an SFZ zip.');
    const pcm=Int16Array.from(s.data,v=>Math.round(Math.max(-1,Math.min(1,v))*32767));
    return {index,name:s.name,rate:s.rate,...stereoOf(s),pcm:P.toB64(new Uint8Array(pcm.buffer))};
  });
  return recordings.length?{...song,recordings}:song;
};
L.songFromLink = async song => {
  if (!Array.isArray(song?.recordings)) return window.S88Schema.readSong(song);
  /** @type {{ index: number; name: string; rate: number; pcm: string; right?: string; wrap?: boolean }[]} */
  const recordings = song.recordings;
  /** @type {RawSong} */
  const file = { ...song };
  delete file.recordings;
  file.userSamples=recordings.map(s=>({index:s.index,zone:{sfz:1},right:s.right,wrap:s.wrap}));
  const checked = readWithSamples(file, recordings.length);
  /** @type {PngSample[]} */
  const samples=recordings.map(s=>{
    const bytes=P.fromB64(s.pcm);
    return {name:s.name,rate:s.rate,root:60,pcm:new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)};
  });
  return restoreSamples(checked,samples);
};
/** @param {Sample} s */
function stereoOf(s) {
  const right=s.right;
  if (!right) return {};
  const pcm=Int16Array.from(right,v=>Math.round(v*32767));
  return {right:P.toB64(new Uint8Array(pcm.buffer)),wrap:s.loop===0};
}
L.songPNG = async (name) => {
  if (M.refusedSong !== undefined) throw new Error('Choose Save original in Songs.');
  const song = window.S88Doc.own(), us = L.userSamples();
  const samples = us.map(([s]) => ({ name: s.name, rate: s.rate || 44100, root: s.root || 60, pcm: Int16Array.from(s.data || [], v => Math.max(-32767, Math.min(32767, Math.round(v * 32767)))) }));
  const packed=await P.packFrames(song);
  const {song:file,media} = await L.songWithMedia(JSON.stringify(packed));
  /** @type {S88CaptureStateError[]} */
  const warnings = [];
  if (M.hosting && M.host?.captureStates) {
    const cap = await M.host.captureStates();
    const refs = (cap && typeof cap === 'object' && cap.refs && typeof cap.refs === 'object') ? cap.refs : {};
    const plugins = (cap && typeof cap === 'object' && cap.plugins && typeof cap.plugins === 'object') ? cap.plugins : {};
    if (Array.isArray(cap?.errors)) {
      for (const err of cap.errors) if (err && err.error) warnings.push(err);
    }
    // Only stamp the live first instrument and track inserts (never kindWas.PLUGIN),
    // and only when the live slot's pluginId matches the descriptor.
    for (const { t, p, isInst, slot } of livePluginDescriptors(file)) {
      const addr = M.pluginAddress(t, { slot, isInstrument: isInst, ...(p.uid ? { uid: p.uid } : {}) });
      const nextRef = Reflect.get(refs, addr);
      const capPluginId = Reflect.get(plugins, addr);
      if (typeof nextRef === 'string' && nextRef &&
          typeof capPluginId === 'string' && capPluginId === p.pluginId) {
        p.stateRef = nextRef;
        trustedStateRefs.add(nextRef);
      }
    }
  }
  /** @type {Record<string, Uint8Array>} */
  const extStates = {};
  for (const { t, p, isInst, slot } of pluginDescriptors(file)) {
    const ref = typeof p.stateRef === 'string' ? p.stateRef : '';
    if (!ref || extStates[ref]) continue;
    let bytes = extStateBlobs.get(ref) || null;
    if (!bytes) {
      bytes = await idbGetExtState(ref);
      if (bytes && bytes.length > 0) extStateBlobs.set(ref, bytes);
    }
    if ((!bytes || !bytes.length) && M.host?.loadStateBlob) {
      const b64 = await M.host.loadStateBlob(ref);
      if (typeof b64 === 'string' && b64.length > 0) {
        bytes = P.fromB64(b64);
        extStateBlobs.set(ref, bytes);
        await idbPutExtState(ref, bytes);
      }
    }
    if (bytes && bytes.length > 0) {
      extStates[ref] = bytes;
    } else {
      const addr = M.pluginAddress(t, { slot, isInstrument: isInst, ...(p.uid ? { uid: p.uid } : {}) });
      if (!warnings.some(w => w.slotId === addr && w.missingBlob)) {
        warnings.push({
          slotId: addr,
          name: p.name || p.pluginId || addr,
          stateRef: ref,
          missingBlob: true,
          error: 'Saved plug-in state blob is missing; refusing to silently drop it',
        });
      }
    }
  }
  M.lastSaveWarnings = warnings;
  if (warnings.length) {
    const first = warnings[0];
    const msgText = 'Plug-in state not updated (' + (first?.name || first?.slotId || 'plug-in') + '): ' + (first?.error || 'state unavailable') + '; kept last known state.';
    if (Host && typeof Host.say === 'function') Host.say(msgText);
  }
  if (media.length) file.media = media;
  if (name && name !== song.name) file.name = name;
  // an instrument's zone (ui/os/core/instrument.js) keeps its group, keys, layer, tuning and loop (zone: absent for a lone sample)
  /** @param {Sample} s */
  const zoneOf = s => s.group && !/^U[0-9]+$/.test(s.group) ? { ...(s.cat==='SFZ'?{sfz:1}:{}), group: s.group, root: s.root, lo: s.lo, hi: s.hi, vel: s.vel, rr: s.rr, tune: s.tune, loop: s.loop != null && s.loop >= 0 ? [s.loop, s.loopEnd] : null } : undefined;
  if (us.length) file.userSamples = us.map(([s, i]) => ({ index: i, name: s.name, zone: zoneOf(s), ...stereoOf(s) }));
  return P.exportSong(JSON.stringify(L.filmsIn ? await L.filmsIn(file) : file), M, samples, Object.keys(extStates).length ? extStates : null);
};
// A file can bring samples absent from the local bank. Only count indices
// backed by recordings in this file. Nothing has been imported yet.
/** @param {RawSong} file @param {number} count @returns {RawSong} */
function readWithSamples(file, count) {
  const supplied = new Set(file?.userSamples?.slice(0,count).map(x => x.index));
  return window.S88Schema.readSong(file, supplied);
}
/** @param {RawSong} o @param {PngSample[]} samples */
async function restoreSamples(o,samples) {
  if (samples.length && M.importSample) {
    const tracks = Array.isArray(o.tracks) ? o.tracks : [];
    if (tracks.some(t=>t.patch?.sampler)) {
      let total=0,largest=0;
      for (const [k,sample] of samples.entries()) {
        total+=sample.pcm.byteLength*(o.userSamples?.[k]?.right?2:1);
        largest=Math.max(largest,sample.pcm.byteLength);
      }
      if (!await P.sampleFits(total,largest+44))
        throw Error('There is too little memory for the sampler recordings. Open a smaller bank.');
    }
    /** @type {Record<number, number>} */
    const map = {};
    for (let k = 0; k < samples.length; ++k) {
      const s = samples[k];
      if (!s) continue;
      const old = o.userSamples?.[k];
      try {
        let ni;
        if (typeof old?.right==='string') {
          const bytes=P.fromB64(old.right);
          if (bytes.byteLength!==s.pcm.byteLength) throw Error('The two sample channels have different lengths');
          const right=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
          ni=await M.putStereo(s.pcm.length,s.rate,s.name,!!old.wrap,(at,n)=>{
            const pair=new Int16Array(2*n);
            for (let i=0;i<n;i++) {
              pair[2*i]=s.pcm[at+i] ?? 0;
              pair[2*i+1]=right.getInt16(2*(at+i),true);
            }
            return pair;
          },undefined,true);
        } else {
          const wav = P.wav(s.pcm, s.rate);
          const buf = wav.buffer instanceof ArrayBuffer && !wav.byteOffset && wav.byteLength === wav.buffer.byteLength
            ? wav.buffer : new Uint8Array(wav).buffer;
          ni = await M.importSample(buf, s.name,true);
        }
        if (!Number.isInteger(ni) || ni<0) throw Error('Cannot load the recording. The previous song is still open.');
        if (old) map[old.index] = ni;
        if (old?.zone && M.sampleZone) {
          // Uploaded shorts already have the saved level. Only WAV import normalized it.
          const zone={...old.zone};
          if (!old.right) {
            let pk = 0; for (const v of s.pcm) pk = Math.max(pk, Math.abs(v));
            zone.peak=pk/32767;
          }
          if (!await M.sampleZone(ni,zone,true)) throw Error('Cannot restore the sample zone');
        }
      } catch (e) {
        if (M.call) await M.call('sampleGc',Object.values(map));
        throw Error(s.name+' — '+String(e));
      }
    }
    /** @param {SoundSlot} t */
    function remap(t) {
      /** @type {Patch[]} */
      const patches = [];
      if (t.patch) patches.push(t.patch);
      if (t.kit) patches.push(...t.kit);
      for (const nested of [...t.layers || [], ...t.sounds || [], ...Object.values(t.units || {})])
        if (nested) remap(nested);
      for (const p of patches) {
        for (const op of p.ops || []) if (op.type === 'SAMPLE' && typeof op.sample === 'number') { const ni = map[op.sample]; if (ni != null) op.sample = ni; }
        for (const r of p.sampler?.regions || []) {
          const ns = map[r.sample]; if (ns != null) r.sample = ns;
          const nr = r.right != null ? map[r.right] : undefined; if (nr != null) r.right = nr;
        }
      }
    }
    for (const track of tracks) remap(track);
    await M.refreshSamples?.();
  }
  delete o.userSamples;
  return o;
}
// the song in PNG bytes (its own samples imported into the library first), or null: it is not loaded
L.songFromPNG = async bytes => {
  const r = await P.importSong(bytes); if (!r) return null;
  M.lastOpenWarnings = Array.isArray(r.extStateErrors) ? r.extStateErrors.slice() : [];
  if (M.lastOpenWarnings.length && Host && typeof Host.say === 'function') {
    Host.say(M.lastOpenWarnings[0] || 'Skipped a corrupt plug-in state chunk.');
  }
  const states = Object.entries(r.extStates || {}).filter(([ref, blob]) => ref && blob instanceof Uint8Array && blob.length);
  const untrustedRefs = states.map(([ref]) => ref).filter(ref => !trustedStateRefs.has(ref));
  for (const ref of untrustedRefs) (M.pendingStateApproval ||= new Set()).add(ref);
  // (the host writes down that they are a stranger's before it has any of them on its disk)
  if (untrustedRefs.length && M.host?.markStateUntrusted) await M.host.markStateUntrusted(untrustedRefs);
  for (const [ref, blob] of states) {
    extStateBlobs.set(ref, blob);
    await idbPutExtState(ref, blob);
    if (M.host?.saveStateBlob) {
      const savedRef = await M.host.saveStateBlob(P.toB64(blob));
      if (!savedRef && M.hosting) {
        M.lastOpenWarnings.push('Could not save plug-in state blob ' + ref + ' to disk.');
      }
    }
  }
  const song = readWithSamples(JSON.parse(r.json), r.samples.length);
  const o = await restoreSamples(song,r.samples);
  if (Array.isArray(o.media)) { const map = M.audioIn ? await M.audioIn(o.media) : {}; L.remapMedia(o, map); delete o.media; }
  return L.filmsOut ? await L.filmsOut(o) : o;
};

// ======================================================================= a local bake, for when the engine cannot
// Generators write a pattern from nothing, rewriters change the notes there. Seeded so a bake repeats.
/** @param {number} seed */
const rng = seed => { let s = (seed * 9301 + 49297) >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
L.localBake = (song, t, pi) => {
  const tr = song && song.tracks[t], pat = tr && tr.patterns && tr.patterns[pi]; if (!pat) return null; // (asked for a track since taken away: nothing)
  // (a song's notes have every field: the schema fills them)
  let notes = pat.notes.map(n => /** @type {Note & { v: number }} */ (Object.assign({}, n)));
  const len = pat.len, drum = tr.mode === 3;
  const ks = /** @type {{ key: number, scale: string }} */ (song); // (the schema fills the key and scale)
  const o = M.octave(song, tr);
  const chain = pat.mangles || [];
  for (const [stage, m] of chain.entries()) {
    if (!m.on) continue; const p = m.p || {}, R = rng((p.seed || 1) + 17);
    // On other keyboards run the same note programs as Mangles.cpp, including their scale degrees and copies.
    if (o && ['CHORD', 'HARMONY', 'ECHO'].includes(m.type)) {
      const N = window.S88Note, port = N.PORTS[m.type];
      if (!port) continue;
      const prog = N.compile(port.graph, m.type).prog;
      const def = M.MANGLES.find(d => d.name === m.type); if (!prog || !def) continue;
      const knobs = def.params.map(q => Math.round(p[q.id] ?? q.def));
      if (m.type === 'ECHO') knobs[3] = (knobs[3] ?? 0) + 24;
      const steps = 16 / (M._internal.DIV_STEPS[tr.div ?? 1] || 1), seed = song.seed ?? 1;
      notes = notes.flatMap((n, i) => {
        const bar = Math.floor(n.s / steps), start = Math.round((n.s % steps) * 12);
        const salt = N.hash32(N.hash32(seed, t, bar, stage + 101), start * 131 + n.n, i);
        const inp = [n.n, n.v, start, Math.round((n.l ?? 1) * 12), i, notes.length, bar, steps, o.key, n.a || 0, ...knobs];
        return N.notes(prog, inp, salt, o.key, o.steps, { root: o.key, tones: [0] }, o).flatMap(([key = -1, v = 0, shift = 0, length = 0, copy = 0]) =>
          key < 0 || key > 127 || v < 1 || n.s + shift / 12 >= len ? [] : [{ ...n, n: key, v: Math.min(127, v), s: n.s + shift / 12, l: length / 12, ...(copy ? { g: 0 } : {}) }]);
      });
      continue;
    }
    switch (m.type) {
      case 'EUCLID': { const st = p.steps || 16, k = Math.min(p.hits || 0, st); let a = 0;
        for (let i = 0; i < len; ++i) { const j = ((i - (p.rot || 0)) % st + st) % st; const hit = Math.floor((j + 1) * k / st) !== Math.floor(j * k / st); if (hit) { a++; notes.push({ s: i, n: drum ? (p.note || 0) % 8 : (p.note || 60), l: 1, v: p.accent && a % p.accent === 0 ? 127 : (p.vel || 100), p: 100, c: 0, r: 1, o: 0 }); } } break; }
      case 'ACID': {
        if (o) { // Mangles.cpp acid: the same draws, from the tonic at or below ROOT
          const hash = window.S88Note.hash32, per = o.per, count = o.steps.length, base = p.note ?? 36;
          if (!count) break;
          const tonic = o.key + per * Math.floor((base - o.key) / per), lock = p.lock ?? 1;
          const degrees = [0, 0, 0, 0, 7, 4, 2, 6, -1, 0, 3, 7], roll = (/** @type {number} */ h) => Math.fround((h >>> 8) * 100 / 16777216);
          for (let i = 0; i < len; ++i) {
            const h = hash(song.seed ?? 1, p.seed ?? 1, lock ? i % (p.steps || 16) : i, lock ? 7 : 9);
            if (roll(h) >= (p.density ?? 65)) continue;
            const pick = hash(h, 1), d = Math.trunc((degrees[pick % degrees.length] ?? 0) * count / 7), oct = Math.floor(d / count);
            const key = tonic + (o.steps[d - oct * count] ?? 0) + per * (oct + (pick >>> 8) % (p.range || 1)), a = +(roll(hash(h, 2)) < (p.accent ?? 25));
            notes.push({ s: i, n: Math.max(0, Math.min(127, key)), l: 0.55, v: a ? 127 : 92, p: 100, c: 0, r: 1, o: 0, g: +(roll(hash(h, 3)) < (p.slide ?? 25)), a });
          }
          break;
        }
        notes = notes.filter(() => false); const sc = M.scaleSteps(String(song.scale)) || [0, 2, 3, 5, 7, 8, 10], root = 36 + (song.key || 0);
        for (let i = 0; i < Math.min(len, p.steps || 16); ++i) if (R() * 100 < (p.density || 70)) { const deg = Math.floor(R() * sc.length * (p.range || 1)); notes.push({ s: i, n: root + (sc[deg % sc.length] ?? 0) + 12 * Math.floor(deg / sc.length), l: 1, v: 100, p: 100, c: 0, r: 1, o: 0, g: R() * 100 < (p.slide || 0) ? 1 : 0, a: R() * 100 < (p.accent || 0) ? 1 : 0 }); } break; }
      case 'SLIDE': notes.forEach(n => { n.g = R() * 100 < (p.slide || 0) ? 1 : 0; n.a = R() * 100 < (p.accent || 0) ? 1 : 0; }); break;
      case 'OCTAVE': if (!drum) notes.forEach(n => { if (R() * 100 < (p.chance || 0)) n.n += M.perOctave(song, tr) * (p.range || 1); }); break;
      case 'THIN': notes = notes.filter(n => (p.keep && n.s % 4 === 0) || R() * 100 >= (p.chance || 0)); break;
      case 'VELOCITY': notes.forEach(n => { if (p.every && n.s % p.every === 0) n.v = 127; n.v = Math.max(1, Math.min(127, Math.round(n.v + (R() - 0.5) * 2 * (p.random || 0) + (p.curve || 0) * (n.s / len - 0.5)))); }); break;
      case 'SCALE': if (!drum) { if (p.how === 1) notes = notes.filter(n => M.inScale(n.n, ks, tr)); else notes.forEach(n => { n.n = M.snapToScale(n.n, ks, tr); }); } break;
      case 'CHORD': if (!drum) notes = notes.flatMap(n => M.chordOf(n.n, ks, (M.CHORDS || [])[p.kind] || 'TRIAD', tr).map(nn => Object.assign({}, n, { n: nn }))); break;
      case 'ECHO': { const add = /** @type {(Note & { v: number })[]} */ ([]); const st = [2, 1, 0.5, 4 / 3, 2 / 3][p.time || 1] || 1; notes.forEach(n => { for (let k = 1; k <= (p.repeats || 2); ++k) { const s = n.s + Math.round(st * 2 * k); if (s < len) add.push(Object.assign({}, n, { s, n: n.n + (drum ? 0 : (p.pitch || 0) * k), v: Math.max(1, Math.round(n.v * Math.pow(1 - (p.decay || 40) / 100, k))) })); } }); notes = notes.concat(add); break; }
      default: break;
    }
  }
  return notes;
};

// ======================================================================= Stellate (ui/stellate.js), or a stub
L.band = () => M.band && typeof M.band.genres === 'function' ? M.band : STUB;
const STUB = {
  stub: true,
  genres: () => [{ name: 'HOUSE', family: 'DANCE', bpm: 124 }, { name: 'ACID HOUSE', family: 'DANCE', bpm: 126 }, { name: 'ELECTRO', family: 'DANCE', bpm: 128 }, { name: 'DUB', family: 'REGGAE', bpm: 76 }, { name: 'SYNTHPOP', family: 'POP', bpm: 118 }],
  genre: /** @param {string} name */ name => ({ name, family: 'DANCE', bpm: 124, swing: 54, key: 9, mode: 'MINOR', cycle: 'i VI III VII', plan: 'SONG',
    themes: { drums: 'Kx...x...x...x...', bass: '1-..1-..5-..1-..', keys: '..3-..3-..3-..3-', lead: '5-3-1---5-6-5---' } }),
  build: /** @param {unknown} song */ (song) => song,
  parseTheme: /** @param {string} text */ text => String(text).split('').map(ch => ch === '.' ? null : ch === '-' ? '-' : ch),
  themeText: /** @param {unknown} x */ x => String(x),
};
})();
