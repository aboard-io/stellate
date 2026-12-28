// What a song's hosted plug-ins are set to, in and out of its file (docs/PLUGIN-HOSTING.md 3). The song has only the names of
// the states, "sha256:" and what their bytes come to; the bytes are kept beside it, by the app or by the browser. A file may
// be anybody's, so only the states the song names are looked at, each is only what its name says it is, and none is dropped
// before it is known to be kept: one that could not be stays in the song (song.pluginStates) until it can.
// Where hosting is off none of this is done: the song keeps what it came with, untouched, for whoever opens it next.
// Defines window.S88PluginStates.
(function () {
'use strict';
const M = window.S88;
/** @typedef {{ ref: string, data: string }} State data: the bytes in base64 */
const isRef = (/** @type {any} */ r) => typeof r === 'string' && /^sha256:[0-9a-f]{64}$/.test(r);
// (src/host/StateStore.h has the same two)
const ONE = 128 * 1024 * 1024, ALL = 256 * 1024 * 1024;
const bytesOf = (/** @type {string} */ data) => Math.floor(data.length * 3 / 4) - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0);

/** the states a song names, and what each belongs to: name -> "SERUM (BASS)" @returns {Map<string, string>} */
const named = (/** @type {any} */ song) => {
  const out = new Map();
  for (const t of Array.isArray(song?.tracks) ? song.tracks : []) for (const p of Array.isArray(t?.extPlugins) ? t.extPlugins : [])
    if (isRef(p?.stateRef) && !out.has(p.stateRef)) out.set(p.stateRef, (p.name || p.pluginId) + ' (' + t.name + ')');
  return out;
};
const listOf = (/** @type {any} */ song) => /** @type {State[]} */ ((Array.isArray(song?.pluginStates) ? song.pluginStates : []).filter((/** @type {any} */ x) => isRef(x?.ref) && typeof x.data === 'string'));

window.S88PluginStates = {
  ONE, ALL, isRef, named, bytesOf,
  /** puts into a file what its song's plug-ins are set to; the plug-ins it has nothing of, by name */
  async into(file) {
    if (!M.hosting) return []; // (a song that came with states has them in it still: outOf)
    const want = named(file), got = /** @type {Map<string, string>} */ (new Map());
    for (const x of listOf(file)) if (want.has(x.ref)) got.set(x.ref, x.data); // (what could not be kept when it came)
    const ask = [...want.keys()].filter(r => !got.has(r));
    if (ask.length && M.host) for (const x of await M.host.statesOut(ask)) if (want.has(x?.ref) && typeof x.data === 'string') got.set(x.ref, x.data);
    let room = ALL;
    const states = [...got].map(([ref, data]) => ({ ref, data })).filter(x => (room -= bytesOf(x.data)) >= 0);
    if (states.length) file.pluginStates = states; else delete file.pluginStates;
    return [...want].filter(([r]) => !states.some(x => x.ref === r)).map(([, name]) => name);
  },
  /** takes them out of a song that came from a file, to be kept. lost: whose were not in it, or were damaged; held: whose
      could not be kept here, and stay in the song */
  async outOf(song) {
    if (!M.hosting) return { lost: [], held: [] };
    const want = named(song), left = new Map(want), mine = [], held = /** @type {string[]} */ ([]), stay = [];
    let room = ALL;
    for (const x of listOf(song)) if (left.has(x.ref)) { left.delete(x.ref); mine.push(x); }
    const lost = [...left.keys()];
    for (const x of mine) {
      const n = bytesOf(x.data);
      room -= n;
      const how = n > ONE ? 'damaged' : room < 0 || !M.host ? 'no' : await M.host.stateIn(x); // (none so large was ever written)
      if (how === 'damaged') lost.push(x.ref);
      else if (how !== 'kept') { stay.push(x); held.push(x.ref); }
    }
    if (stay.length) song.pluginStates = stay; else delete song.pluginStates;
    // (one the file has not may be here already, from when it was made)
    const here = lost.length && M.host ? new Set((await M.host.statesOut(lost)).map((/** @type {State} */ x) => x.ref)) : new Set();
    const names = (/** @type {string[]} */ refs) => refs.map(r => want.get(r) || r);
    return { lost: names(lost.filter(r => !here.has(r))), held: names(held) };
  },
};
})();
