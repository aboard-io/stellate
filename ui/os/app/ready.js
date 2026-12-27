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
  if (!M.song) M.newSong();
  U.transport = X.initial({ armed: false, sync: false });
  Doc.load(M.song);
  // (a song has its sounds in it. The page reads the library's once it can be played: ui/surface.js)
  const page = !!(/** @type {any} */ (window).S88Surface), sounds = page ? [] : ['patches', 'kits', 'ops'];
  await Promise.all([...sounds, 'inserts', 'fx', 'grooves', 'mangles', 'consoles', 'mics', 'masters', 'speakers', 'habits'].map(k => L.presetsReady(k)));
  if (M.band && M.band.ready) await M.band.ready;
  if (!page) await Promise.all(['genres', 'studies'].map(window.S88Drawers.ready));
  return true;
})());
/** once a frame, whoever shows it: automation, the panels' reactions, a room's lesson, the song's video @param {number} now */
A.beat = now => { if (A.auto) A.auto.tick(); if (A.sdk && A.sdk.tickReactions) A.sdk.tickReactions(); if (U.room.id) A.roomTick(); if (A.dj && A.dj.blendTick) A.dj.blendTick(window.S88Host.now()); if (A.vid.background) A.vid.background(now); };
})();
