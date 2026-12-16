// STELLATE 88 system software: files dropped on the machine. One way in for every host: a browser's drag and drop (on
// the page, the screen or the bezel around it), the plugin's web view (the same events: the page is the same page),
// and the native app (its window, the Finder's double-click, a floppy dragged onto the Dock icon: host.js calls
// V.openFiles with the bytes). While files are held over the window the screen says DROP TO LOAD, drawn by the kit.
//
//   V.openFiles([{name, bytes: Uint8Array}]) -> {ok, kind: 'song' | 'sample' | 'none', text}
//     the first song among them opens (a floppy PNG, or a song's .json), one undo step, as FILES's OPEN does;
//     no song: a SoundFont, an SFZ (with its samples) or WAVs named by note become an instrument (ui/os/core/instrument.js);
//     else audio files go to the sample importer; else a 3D model (OBJ, STL) goes to SOLID's scene (os/app/motion.js);
//     else FM voices (a six- or four-operator bank or voice, .syx) become user presets (os/app/fm.js, spec 70);
//     nothing usable: the status line says why, in words.
//   V.dragOver(n) / V.dragEnd()   the highlight on and off (n: how many files are held, if the host knows)
//   V.drawDrop()                  the highlight, over whatever the frame drew (HI-RES or LO-RES)
// Loaded after main.js.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, L = window.S88L, V = window.S88V, Doc = window.S88Doc;
const U = V.U;

// ======================================================================= what a file is
const ext = (/** @type {string} */ n) => { const m = /\.([a-z0-9]+)$/i.exec(String(n || '')); return m ? m[1].toLowerCase() : ''; };
const isPNG = (/** @type {Uint8Array} */ b) => b.length > 8 && b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71;
const isRIFF = (/** @type {Uint8Array} */ b) => b.length > 12 && b[0] === 82 && b[1] === 73 && b[2] === 70 && b[3] === 70 && b[8] === 87 && b[9] === 65 && b[10] === 86 && b[11] === 69; // RIFF....WAVE
const firstChar = (/** @type {Uint8Array} */ b) => { for (let i = 0; i < Math.min(b.length, 64); ++i) if (b[i] > 32) return b[i]; return 0; };
const AUDIO = ['wav', 'wave', 'aif', 'aiff', 'flac', 'mp3', 'ogg'];
/** @typedef {'png' | 'json' | 'audio' | 'instrument' | 'model' | 'syx' | 'other'} DropKind */
/** @returns {DropKind} */
const kindOf = (/** @type {InstFile} */ f) => {
  const e = ext(f.name), b = f.bytes;
  if (isPNG(b) || e === 'png') return 'png';
  if (e === 'json' || (!e && firstChar(b) === 123)) return 'json';
  if (isRIFF(b) || AUDIO.includes(e)) return 'audio';
  if (e === 'sf2' || e === 'sfz') return 'instrument';
  if (e === 'obj' || e === 'stl') return 'model';
  if (e === 'syx' || b[0] === 0xF0) return 'syx';
  return 'other';
};
const looksLikeSong = (/** @type {{ tracks?: unknown } | null} */ o) => !!o && typeof o === 'object' && !Array.isArray(o) && Array.isArray(o.tracks) && o.tracks.length > 0;
// the song in a file, or null (a PNG without the song's chunk, a JSON that is something else, a file that is damaged)
/** @param {InstFile} f @param {DropKind} kind @returns {Promise<RawSong | null>} */
async function songIn(f, kind) {
  try {
    if (kind === 'png') return await L.songFromPNG(f.bytes);
    if (kind === 'json') { const o = JSON.parse(new TextDecoder().decode(f.bytes)); return looksLikeSong(o) ? o : null; }
  } catch (e) { /* damaged: no song */ }
  return null;
}
const plural = (/** @type {number} */ n, /** @type {string} */ w) => n + ' ' + w + (n === 1 ? '' : 's');
const ignored = (/** @type {number} */ n) => n ? '. ' + plural(n, 'other file') + ' ignored' : '';

// ======================================================================= opening
// as FILES's OPEN: the transport stopped, the song in as one undo step (OPEN), the selection kept inside it
/** @param {RawSong} song */
function open(song) {
  if (V.playing && V.playing() && M.stop) M.stop();
  Doc.load(song, { undoable: true, label: 'OPEN' });
  U.track = Math.max(0, Math.min(U.track, M.song.tracks.length - 1)); window.S88App.selectPad(0); if (U.roll) U.roll.sel = [];
}
V.openFiles = async (/** @type {(InstFile | null | undefined)[] | null | undefined} */ files0) => {
  V.dragEnd();
  const files = /** @type {InstFile[]} */ ((files0 || []).filter(f => f && f.bytes));
  /** @returns {OpenFilesResult} */
  const done = (/** @type {boolean} */ ok, /** @type {OpenFilesResult['kind']} */ kind, /** @type {string} */ text) => { Host.say(text); return { ok, kind, text }; };
  if (!files.length) return done(false, 'none', 'Nothing to open in what was dropped');
  if (V.ready) await V.ready;
  const kinds = files.map(kindOf);
  // Studio Floppy PNG cartridge (embedded st88 SDK SPL script)
  const ap = /** @type {any} */ (window.S88App);
  for (let i = 0; i < files.length; ++i) {
    if (kinds[i] !== 'png' || !ap || !ap.sdk || !ap.sdk.decodeFloppy) continue;
    const cart = ap.sdk.decodeFloppy(files[i].bytes);
    if (!cart || !cart.source) continue;
    V.go('studios');
    if (ap.roomRun) await ap.roomRun(cart.source);
    return done(true, 'song', 'Loaded Studio Floppy: ' + cart.title + ignored(files.length - 1));
  }
  // the first song among them
  for (let i = 0; i < files.length; ++i) {
    if (kinds[i] !== 'png' && kinds[i] !== 'json') continue;
    const s = await songIn(files[i], kinds[i]);
    if (!s) continue;
    open(s);
    return done(true, 'song', 'Opened ' + M.song.name + ignored(files.length - 1));
  }
  // no song: an instrument (a SoundFont, an SFZ with its samples, WAVs named by note: ui/os/core/instrument.js), made zones
  const Inst = window.S88Inst, plan = Inst && typeof M.sampleZone === 'function' ? Inst.plan(files) : null;
  if (plan && plan.parts.length) {
    const r = await Inst.load(plan);
    if (!r.got) return done(false, 'instrument', "Couldn't read " + plan.name + (M.samples ? ': the RAM is full' : ''));
    U.sample.cat = 'USER'; U.sample.sel = (M.samples && M.samples[r.first] || {}).name; V.go('sample');
    return done(true, 'instrument', 'Imported ' + r.name + ': ' + plural(r.zones, 'zone') + (r.layers > 1 ? ', ' + r.layers + ' layers' : '') + (r.got < r.of ? '. The RAM is full: ' + r.got + ' of ' + r.of + ' samples' : ''));
  }
  // the samples, to the sample importer
  const audio = files.filter((f, i) => kinds[i] === 'audio');
  if (audio.length) {
    if (!M.importSample) return done(false, 'sample', "Samples can't be dropped here yet" + ignored(files.length - audio.length));
    let got = 0, last = -1;
    for (const f of audio) { const i = await M.importSample(f.bytes.slice().buffer, f.name); if (typeof i === 'number' && i >= 0) { got++; last = i; } }
    if (!got) return done(false, 'sample', "Couldn't read " + (audio.length === 1 ? audio[0].name : 'those samples') + ignored(files.length - audio.length));
    U.sample.cat = 'USER'; U.sample.sel = (M.samples && M.samples[last] || {}).name; V.go('sample');
    return done(true, 'sample', 'Imported ' + (got === 1 ? audio[0].name : plural(got, 'sample')) + ignored(files.length - audio.length));
  }
  // a model: a solid on SOLID's stage, thinned to fit the chip
  const mi = kinds.indexOf('model'), MA = window.S88App && window.S88App.motion;
  if (mi >= 0 && MA && MA.importMesh) { const ok = MA.importMesh(files[mi].name, files[mi].bytes); if (ok) V.go('vid'); return { ok: !!ok, kind: 'model', text: '' }; }
  // FM voices (spec 70): each file's, user presets in a category of its name
  const syx = files.filter((f, i) => kinds[i] === 'syx'), A = window.S88App;
  if (syx.length && A && A.fmImport) {
    let n = 0, text = ''; for (const f of syx) { const r = await A.fmImport(f.name, f.bytes); n += r.n; text = r.text; }
    return { ok: n > 0, kind: 'voices', text };
  }
  // nothing usable: why, for the first of them
  const k = kinds[0], more = ignored(files.length - 1);
  if (k === 'png') return done(false, 'none', 'This picture holds no song' + more);
  if (k === 'json') return done(false, 'none', 'That file holds no song' + more);
  return done(false, 'none', "Can't open " + files[0].name + ': not a song or a sample' + more);
};

// ======================================================================= the highlight
// on while files are held over the window: a browser says when they leave; the native window only says where they are,
// so the highlight also goes out by itself a moment after the last word of them
V.drop = null;
V.dragOver = (/** @type {number | undefined} */ n) => { V.drop = { t: K.now(), n: (n || 0) | 0 }; };
V.dragEnd = () => { V.drop = null; };
V.dropShowing = () => !!V.drop && K.now() - V.drop.t < 600;
V.drawDrop = () => {
  if (!V.dropShowing()) return;
  const W = G.W, H = G.H, lo = G.mode === 'lores';
  G.dither(0, 0, W, H, 'black', null);
  const w = lo ? 220 : 420, h = lo ? 64 : 120, x = Math.round((W - w) / 2), y = Math.round((H - h) / 2), sm = G.look === 'smooth';
  if (!sm) G.fill(x + 3, y + 3, w, h, 'black');
  G.rfill(x, y, w, h, sm ? 6 : 0, sm ? 'mCard' : 'face'); G.rframe(x, y, w, h, sm ? 6 : 0, sm ? 'mBorderHi' : 'ink'); G.rframe(x + 4, y + 4, w - 8, h - 8, sm ? 4 : 0, 'select', 2);
  const n = /** @type {{ n: number }} */ (V.drop).n; // (showing: there is one)
  K.label('drop.head', x, y + h * 0.42, w, 'DROP TO LOAD', 'ink', 'title', 'center');
  K.label('drop.sub', x, y + h * 0.72, w, n > 1 ? 'THE FIRST SONG OF ' + n + ' FILES' : lo ? 'A FLOPPY, A SONG OR A SAMPLE' : 'A FLOPPY PNG, A SONG (.JSON) OR A SAMPLE (.WAV)', 'g4', lo ? 'small' : 'ui', 'center');
};

// ======================================================================= a browser's drag and drop (and the plugin's web view)
// on the window, so the bezel around the screen takes a drop too; only a drag that carries files
if (typeof window.addEventListener === 'function') {
  const files = (/** @type {DragEvent} */ e) => { const t = e.dataTransfer && e.dataTransfer.types; return !!t && Array.from(t).includes('Files'); };
  const held = (/** @type {DragEvent} */ e) => { const it = e.dataTransfer && e.dataTransfer.items; return it ? it.length : 0; };
  const over = (/** @type {DragEvent} */ e) => { if (!files(e)) return; e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; V.dragOver(held(e)); };
  window.addEventListener('dragenter', over);
  window.addEventListener('dragover', over);
  window.addEventListener('dragleave', e => { if (!e.relatedTarget) V.dragEnd(); }); // (out of the window: nothing it enters)
  window.addEventListener('drop', async e => {
    if (!files(e)) return;
    e.preventDefault(); V.dragEnd();
    const list = Array.from(/** @type {DataTransfer} */ (e.dataTransfer).files || []); // (files(e): there is one)
    const read = await Promise.all(list.map(async f => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
    await V.openFiles(read);
  });
}
})();
