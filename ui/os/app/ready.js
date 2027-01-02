// The song's commands with no screen: what they need before the first one runs. Resolves once the model, an empty song, the
// presets, the song list and the genres are there. ui/script.html loads it for the scripts the Studio runs, and
// tests/headless.js for the tests. Adds S88App.ready.
(function () {
'use strict';
const M = window.S88, L = window.S88L, U = window.S88State.U, X = window.S88Transport, Doc = window.S88Doc, A = window.S88App;
/** @type {Promise<boolean> | null} */ let going = null;
A.ready = () => going || (going = (async () => {
  await (M.ready || (M.loadLibrary && M.loadLibrary()));
  await L.songIndexReady();
  U.transport = X.initial({ armed: false, sync: false });
  if (!M.song && M.refusedSong === undefined) M.newSong();
  if (!M.song || !Doc.load(M.song)) {
    if (M.refusedSong === undefined) M.refuseSong(M.openingText ?? M.song);
    Doc.load(M.initSong(1));
  }
  delete M.openingText;
  // (a song has its sounds in it. The page reads the library's once it can be played: ui/surface.js)
  const page = Boolean(Reflect.get(A, 'onPage')), sounds = page ? [] : ['patches', 'kits', 'ops'];
  await Promise.all([...sounds, 'inserts', 'fx', 'grooves', 'mangles', 'consoles', 'mics', 'masters', 'speakers', 'habits'].map(k => L.presetsReady(k)));
  // (the page's composer, ui/stellate.js, waits until it is used, and has its lists from here at once)
  /** @param {unknown} value @returns {value is MicroProg} */
  function isProgram(value) {
    return !!value && typeof value==='object' && 'name' in value && value.name==='VINYL' &&
      'mc' in value && typeof value.mc==='number' && 'lines' in value && Array.isArray(value.lines) &&
      'init' in value && Array.isArray(value.init) && 'code' in value && Array.isArray(value.code);
  }
  if (page && !used('stellate.js')) {
    const [cast, vinyl] = await Promise.all([L.fetchJSON('cast.json'), L.fetchJSON('micro/vinyl.json'), ...['genres', 'studies'].map(window.S88Drawers.labels)]);
    M.castRead = cast || {};
    M.vinylRead = isProgram(vinyl) ? vinyl : null;
  }
  else if (M.band && M.band.ready) await M.band.ready;
  if (!page) await Promise.all(['genres', 'studies'].map(window.S88Drawers.ready));
  return true;
})());
// (what has not been used yet has nothing to do: ui/later.js)
const used = (/** @type {string} */ file) => !window.S88Later || window.S88Later.ran(file);
/** once a frame, whoever shows it: automation, the panels' reactions, a room's lesson, the song's video @param {number} now */
A.beat = _now => {
  if (used('os/app/sdk.js') && A.sdk && A.sdk.tickReactions) A.sdk.tickReactions();
  if (U.room.id) A.roomTick();
  if (used('os/app/dj.js') && A.dj && A.dj.blendTick) A.dj.blendTick(window.S88Host.now());
};
})();
