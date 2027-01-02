// The Studio's songs are SPL: ui/spl/songs/NAME.spl, run to make the song, and edited here. A script that only puts a
// song (song.put, os/doc/song-spl.js) runs in this page. One that plays the whole machine (preset.load, pattern.new,
// band.newSong ...) runs in a hidden machine page (script.html: the song's commands and the engine, no screen), from an empty song, and the song it leaves comes back. An edited script is kept in this browser until it is
// put back as it came. Defines window.S88Songs.
(function (root) {
'use strict';
const KEEP = 's88.song-spl', HERE = 'this-song';
const idOf = (/** @type {string} */ file) => String(file || '').replace(/^.*\//, '').replace(/\.(json|spl)$/, '');
/** scripts that make songs and are filed elsewhere (the repertoire's, the studies'): id to path @type {Record<string, string>} */
const places = {};
const pathOf = (/** @type {string} */ id) => places[idOf(id)] || 'spl/songs/' + idOf(id) + '.spl';

const drafts = () => { try { return JSON.parse(localStorage.getItem(KEEP) || '{}') || {}; } catch (e) { return {}; } };
const edited = (/** @type {string} */ id) => { const d = drafts(); return Object.prototype.hasOwnProperty.call(d, idOf(id)); };
/** keep an edited script (null: forget it); false where the browser would not keep it */
const keep = (/** @type {string} */ id, /** @type {string | null} */ src) => {
  const d = drafts(); if (src == null) delete d[idOf(id)]; else d[idOf(id)] = src;
  try { localStorage.setItem(KEEP, JSON.stringify(d)); return true; } catch (e) { return false; }
};
/** a song's script as it came */
const original = async (/** @type {string} */ id) => {
  const r = await fetch(pathOf(id), { cache: 'no-store' }), text = await r.text();
  if (!r.ok || /^\s*<(!doctype|html)/i.test(text)) throw new Error('There is no script for ' + idOf(id));
  return text;
};
/** a song's script: the one edited here, or as it came; the open song's is written from it */
const source = async (/** @type {string} */ id) => idOf(id) === HERE ? root.S88SongSpl.write(root.S88.song) : edited(id) ? drafts()[idOf(id)] : original(id);

// A cell can run several scripts in succession. Release the frame once
// the queue drains on departure, or after a short pause between previews.
/** @type {any} */ let machine = null;
let idle = 0, busy = 0, leaving = false;
function release() {
  leaving = true;
  if (busy) return;
  clearTimeout(idle);
  machine?.close();
  machine = null;
}
function rest() {
  if (busy) return;
  if (leaving) release();
  else idle = window.setTimeout(release, 30000);
}
const ready = () => {
  if (!machine) {
    machine = root.S88Kernel.open();
    machine.ready.catch(release);
  }
  return machine.ready;
};
/** @type {Promise<any>} */ let last = Promise.resolve();
/** one at a time: the machine has one song @param {() => Promise<any>} job */
const queue = job => {
  clearTimeout(idle); leaving = false; ++busy;
  const next = last.then(job, job);
  last = next.then(() => {}, () => {}).finally(() => { --busy; rest(); });
  return next;
};
/** run a script from an empty song: { ok, song, media, out } or { ok: false, error, line } (one at a time) @param {string} src */
const run = src => queue(() => play(String(src || '')));
async function play(/** @type {string} */ src) {
  const P = root.S88Spl, X = root.S88SongSpl;
  if (X.alone(src)) { // (the machine reads the others: it knows the blocks this page does not, as effect and mangle)
    const read = P.parse(src); if (read && read.ok === false) return { ok: false, error: read.error || 'It does not read as SPL', line: read.line || 0 };
    /** @type {any} */ let song = null, why = '';
    const r = await P.run(src, {
      song: () => song || root.S88.song || {}, here: () => ({}), has: (/** @type {string} */ id) => id === 'song.put', check: () => [], lib: () => null, whyNot: () => why,
      exec: (/** @type {string} */ id, /** @type {any} */ a) => { try { song = X.build(a.value); return true; } catch (e) { why = /** @type {Error} */ (e).message; return false; } },
    });
    return r.ok ? { ok: true, song, out: r.out || [] } : { ok: false, error: why || r.error, line: r.line || 0 };
  }
  let w; try { w = await ready(); } catch (e) { return { ok: false, error: /** @type {Error} */ (e).message, line: 0 }; }
  return apart(w, async () => {
    let r;
    w.S88Doc.begin();
    try { r = await w.S88Spl.run(src, w.S88App.splHost); }
    finally { w.S88Doc.end(); }
    if (!r.ok) return { ok: false, error: r.error, line: r.line || 0 };
    const song = JSON.parse(JSON.stringify(w.S88.song));
    return { ok: true, song, media: (await recorded(w)).map(small), out: r.out || [] };
  });
}
/** @param {any} w @param {() => Promise<any>} job */
async function apart(w, job) {
  const clear = () => w.S88C.exec('song.init', {}, { confirmed: true });
  await clear();
  w.S88Doc.clearHistory();
  try { return await job(); }
  finally {
    await clear();
    w.S88Doc.clearHistory();
    w.S88.flush();
    await w.S88.audioGc([]);
    await w.S88.refreshTakes();
  }
}
/** a recording in 16 bits, as a loop of tape is carried: half the engine's memory, which does not grow for a recording. One that
 * goes past full scale stays as it is @param {any} m */
function small(m) {
  if (m.pack || !Array.isArray(m.pcm)) return m;
  const pcm = [];
  for (const p of m.pcm) {
    const x = new Float32Array(root.S88.fromBase64(p)), y = new Int16Array(x.length);
    for (let i = 0; i < x.length; ++i) { if (!(Math.abs(x[i]) <= 1)) return m; y[i] = Math.min(32767, Math.round(x[i] * 32768)); }
    pcm.push(root.S88.toBase64(y.buffer));
  }
  return { ...m, pack: 1, bits: 16, pcm };
}
/** @param {any} w */
async function recorded(w) {
  const ids = w.S88L.mediaOf(w.S88.song);
  if (!ids.length) return [];
  const media = await w.S88.audioOut(ids);
  return Array.from(media, (/** @type {any} */ m) => ({
    ...m, pcm: Array.isArray(m.pcm) ? [...m.pcm] : m.pcm
  }));
}

// ---- a document's cells (ui/doc-cells-plane.js): one script at a time in the same hidden machine, from a song and the names the
// cells before it made. What comes back is a copy: { ok, song, at, vars: Map, defs, out, cmds, error, line }
/** @param {string} src @param {{ song?: any, media?: any[], at?: any, vars?: Map<string, any>, defs?: any, uses?: string[], values?: any, lang?: string }} [from] (lang 'repl': src is lines for the console) */
const cell = (src, from = {}) => queue(async () => {
  let w; try { w = await ready(); } catch (e) { return { ok: false, error: /** @type {Error} */ (e).message, line: 0, out: [] }; }
  return apart(w, () => runCell(w, src, from));
});
/** @param {any} w @param {string} src @param {any} from */
async function runCell(w, src, from) {
  const U = w.S88State.U, base = w.S88App.splHost, copy = (/** @type {any} */ v) => v === undefined ? null : v === null || typeof v !== 'object' ? v : Array.isArray(v) ? v.map(copy) : Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, copy(x)])), /* (a function a cell made goes on to the next as it is) */ cmds = /** @type {string[]} */ ([]);
  // (the recordings are 20 MB, so that page has none: a script that uses them borrows this page's, each time a list of its own)
  if (/sample|studio|gm-bank/i.test(src + (from.uses || []).join())) { await (root.S88Web && root.S88Web.banks ? root.S88Web.banks() : null); w.S88.samples = root.S88.samples.slice(); }
  if (!from.song) { U.track = 0; U.arrange.at = 0; if (U.motion) Object.assign(U.motion, { scene: 0, sel: 0, at: 0 }); } // (nothing of the last cell's: an empty song is entered at its first track)
  if (from.song) { w.S88C.exec('song.load', { song: copy(from.song), fresh: true }); if (from.at) { U.track = from.at.track; if (w.S88.song.sections[from.at.section]) await w.S88C.exec('section.select', { k: from.at.section }); U.track = from.at.track; } }
  for (const m of from.media || []) {
    for (const [meta, pcm] of w.S88.mediaPuts(m)) {
      const id = await w.S88.call('audioPut', m.id, meta, pcm);
      if (!(id > 0)) throw Error('There is no room for the recording ' + m.name);
    }
  }
  if (from.media?.length) await w.S88.refreshTakes();
  if (from.at?.notes) w.S88C.front({ notes: from.at.notes });
  if (from.lang === 'repl') return typed(w, src, async () => ({ song: copy(w.S88.song), media: await recorded(w), at: { track: U.track, section: U.arrange.at | 0 } }));
  const sess = { vars: new Map([...(from.vars || new Map())].map(([k, v]) => [k, copy(v)])), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const host = { ...base, steps: 50000000, here: () => Object.defineProperty(base.here(), 'values', { value: from.values || {}, enumerable: true }),
    exec: (/** @type {string} */ id, /** @type {any} */ a) => { cmds.push(id); return base.exec(id, a); } };
  let r; w.S88Doc.begin();
  try {
    for (const u of from.uses || []) { r = await w.S88Spl.run('use ' + JSON.stringify(u), host, sess); if (!r.ok) return { ok: false, error: r.error, line: 0, out: [] }; }
    Object.assign(sess.defs, from.defs || {}); // (a cell's own functions over a library's of the same name)
    r = await w.S88Spl.run(src, host, sess);
    // (a document's cell with tests in it runs them, and says what each came to: docs/SPL-TESTS.md)
    if (r.ok && from.tests) r = await w.S88App.splTyped(src, host, sess, r);
  } finally { w.S88Doc.end(); }
  if (!r.ok) return { ok: false, error: r.error, line: r.line || 0, out: r.out || [] };
  // (a recording the script made is in that page alone: it comes back with the song)
  const media = await recorded(w);
  return { ok: true, song: copy(w.S88.song), media, at: { track: U.track, section: U.arrange.at | 0 }, vars: new Map([...sess.vars].map(([k, v]) => [k, copy(v)])), defs: sess.defs, out: [...(r.out || [])], cmds };
}

/** the console's lines (ui/repl-engine.js), one after another: what was typed and what it answered are in log
 * @param {any} w @param {string} src @param {() => Promise<any>} now the song as it is then */
async function typed(w, src, now) {
  if (!w.S88Repl) await w.S88Host.script('repl-engine.js');
  await Promise.all(['patches', 'kits'].map(k => w.S88L.presetsReady(k)));
  const line = w.S88Repl.create(), log = /** @type {[string, string][]} */ ([]), rows = src.split('\n');
  for (let i = 0; i < rows.length; ++i) {
    const row = (rows[i] || '').trim(); let bad = ''; if (!row || row[0] === '#') continue;
    await line.run(row, (/** @type {string} */ kind, /** @type {any} */ x) => { const text = String(x?.text ?? x); if (kind === 'err') bad ||= text; else log.push([kind === 'in' ? 'in' : 'out', text]); });
    if (bad) return { ok: false, error: bad, line: i + 1, log };
  }
  return { ok: true, ...(await now()), vars: new Map(), defs: {}, out: [], log, cmds: ['repl'] };
}

// Script previews and clips read the same drawing at the song cursor.
/** @param {Song} song @param {number} step */
const picture = (song,step) => queue(async () => {
  const w=await ready(), app=w.S88App;
  const slot=app.motion.pictureSlots(song)[0];
  return slot==null ? null : app.drawings.picture(song,slot,step);
});

/** the tests in a script's text, run in the hidden page: what each came to, a line at a time @param {string} src */
const test = src => queue(async () => {
  const w = await ready();
  return w.S88App.splTestLines(src);
});

root.S88Songs = { cell, test, picture, release, machine: () => queue(ready), HERE, places, idOf, pathOf, edited, keep, original, source, run };
})(window);
