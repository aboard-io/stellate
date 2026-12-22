// The Studio's songs are SPL: ui/spl/songs/NAME.spl, run to make the song, and edited here. A script that only puts a
// song (song.put, os/doc/song-spl.js) runs in this page. One that plays the whole machine (preset.load, pattern.new,
// band.newSong ...) runs in a hidden machine page (machine.html?script=1: its commands and its engine, without the sample
// banks), from an empty song, and the song it leaves comes back. An edited script is kept in this browser until it is
// put back as it came. Defines window.S88Songs.
(function (root) {
'use strict';
const KEEP = 's88.song-spl', HERE = 'this-song', START_MS = 30000;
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

/** the hidden machine @type {Promise<any> | null} */
let machine = null;
const ready = () => machine || (machine = new Promise((resolve, reject) => {
  const f = document.createElement('iframe');
  f.src = 'machine.html?script=1'; f.title = 'Song scripts'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true');
  f.style.cssText = 'position:fixed;left:-3000px;top:0;width:1024px;height:640px;border:0;visibility:hidden';
  const stop = (/** @type {string} */ why) => { f.remove(); machine = null; reject(new Error(why)); };
  const until = Date.now() + START_MS;
  const look = () => {
    const w = /** @type {any} */ (f.contentWindow);
    if (w && w.S88C && w.S88Doc && w.S88V && w.S88App && w.S88App.splHost && w.S88 && w.S88.song && w.S88.song.tracks) {
      Promise.resolve(w.S88V.ready).then(() => resolve(w), e => stop(String(e && e.message || e)));
    } else if (Date.now() > until) stop('The machine that runs this script did not start');
    else setTimeout(look, 30);
  };
  document.body.appendChild(f); look();
}));

/** @type {Promise<any>} */ let last = Promise.resolve();
/** one at a time: the machine has one song @param {() => Promise<any>} job */
const queue = job => { const next = last.then(job, job); last = next.catch(() => {}); return next; };
/** run a script from an empty song: { ok, song, out } or { ok: false, error, line } (one at a time) @param {string} src */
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
  drawing = null;
  await w.S88C.exec('song.init', {}, { confirmed: true });
  w.S88App.limitsAsBefore(); // (the library's songs were written before limits: the rules they had)
  let r; w.S88Doc.begin(); try { r = await w.S88Spl.run(src, w.S88App.splHost); } finally { w.S88Doc.end(); }
  return r.ok ? { ok: true, song: JSON.parse(JSON.stringify(w.S88.song)), out: r.out || [] } : { ok: false, error: r.error, line: r.line || 0 };
}

// ---- a document's cells (ui/doc-page.js): one script at a time in the same hidden machine, from a song and the names the
// cells before it made. What comes back is a copy: { ok, song, at, vars: Map, defs, out, cmds, error, line }
/** @param {string} src @param {{ song?: any, at?: any, vars?: Map<string, any>, defs?: any, uses?: string[], values?: any }} [from] */
const cell = (src, from = {}) => queue(async () => {
  let w; try { w = await ready(); } catch (e) { return { ok: false, error: /** @type {Error} */ (e).message, line: 0, out: [] }; }
  const U = w.S88State.U, base = w.S88App.splHost, copy = (/** @type {any} */ v) => v === undefined ? null : JSON.parse(JSON.stringify(v)), cmds = /** @type {string[]} */ ([]);
  drawing = null;
  await w.S88C.exec('song.init', {}, { confirmed: true });
  if (!from.song) { U.track = 0; U.arrange.at = 0; } // (nothing of the last cell's: an empty song is entered at its first track)
  if (from.song) { w.S88Doc.load(copy(from.song)); if (from.at) { U.track = from.at.track; if (w.S88.song.sections[from.at.section]) await w.S88C.exec('section.select', { k: from.at.section }); U.track = from.at.track; } }
  const sess = { vars: new Map([...(from.vars || new Map())].map(([k, v]) => [k, copy(v)])), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const host = { ...base, steps: 50000000, here: () => Object.defineProperty(base.here(), 'values', { value: from.values || {}, enumerable: true }),
    exec: (/** @type {string} */ id, /** @type {any} */ a) => { cmds.push(id); return base.exec(id, a); } };
  let r; w.S88Doc.begin();
  try {
    for (const u of from.uses || []) { r = await w.S88Spl.run('use ' + JSON.stringify(u), host, sess); if (!r.ok) return { ok: false, error: r.error, line: 0, out: [] }; }
    Object.assign(sess.defs, from.defs || {}); // (a cell's own functions over a library's of the same name)
    r = await w.S88Spl.run(src, host, sess);
  } finally { w.S88Doc.end(); }
  if (!r.ok) return { ok: false, error: r.error, line: r.line || 0, out: r.out || [] };
  return { ok: true, song: copy(w.S88.song), at: { track: U.track, section: U.arrange.at | 0 }, vars: new Map([...sess.vars].map(([k, v]) => [k, copy(v)])), defs: sess.defs, out: [...(r.out || [])], cmds };
});
/** the song whose picture the machine's video chip is drawing @type {any} */
let drawing = null;
/** the picture a song shows at a step: { w, h, px }, from the VSE-88 in the hidden machine; status: the engine's, so that
 *  what moves with the sound moves (null: at rest). null where it is busy or has none @param {any} song @param {number} step @param {any} [status] */
const picture = (song, step, status) => queue(async () => {
  const w = await ready(), vid = w.S88App.vid, M = w.S88;
  if (!vid.ready()) await vid.load(); if (!vid.ready()) return null;
  if (drawing !== song) { w.S88Doc.load(JSON.parse(JSON.stringify(song))); vid.restart(); drawing = song; }
  const was = [M.status, M.vidMod], t = { ...((status || M.status || {}).transport || {}), playing: true, mode: 'SONG', posSteps: step };
  try { M.status = { ...(status || M.status || {}), transport: t }; M.vidMod = Array.isArray(M.status.vidMod) ? M.status.vidMod : null; vid.exportStep = step; vid.step(1); }
  finally { delete vid.exportStep; [M.status, M.vidMod] = was; }
  const px = vid.rgba(), wide = vid.of(M.song).wide ? 1 : 0;
  return px ? { px, w: px.length === 320 * 200 * 4 ? 320 : px.length / 4 / 200, h: 200, wide } : null;
});

root.S88Songs = { cell, picture, machine: ready, HERE, places, idOf, pathOf, edited, keep, original, source, run };
})(window);
