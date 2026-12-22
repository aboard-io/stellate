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
/** run a script from an empty song: { ok, song, out } or { ok: false, error, line } (one at a time) @param {string} src */
const run = src => { const next = last.then(() => play(String(src || '')), () => play(String(src || ''))); last = next.catch(() => {}); return next; };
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
  await w.S88C.exec('song.init', {}, { confirmed: true });
  let r; w.S88Doc.begin(); try { r = await w.S88Spl.run(src, w.S88App.splHost); } finally { w.S88Doc.end(); }
  return r.ok ? { ok: true, song: JSON.parse(JSON.stringify(w.S88.song)), out: r.out || [] } : { ok: false, error: r.error, line: r.line || 0 };
}
root.S88Songs = { HERE, places, idOf, pathOf, edited, keep, original, source, run };
})(window);
