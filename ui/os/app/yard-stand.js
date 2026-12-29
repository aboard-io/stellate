// THE YARD ON A TRACK (docs/YARD.md): while it is set to stand on one (yard.set stand 1), the song is sent to the engine with what the yard
// plays, its bars from the start, in place of that track's own patterns: with no page open, and after the song is opened again. It goes
// in as a room's audition does (ui/os/app/audition.js), so nothing is written, and it steps aside while something is recorded or a room tries
// something of its own. This small file starts with the page; the rest of the yard comes when it is wanted.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = W.S88, A = W.S88App, NAME = 'the yard', wants = () => { const s = M.song?.labs?.yard; return !!s && !!s.stand && s.track >= 0 && !!M.song.tracks[s.track]; }; let coming = false, track = -1, failed = 0;
const look = () => {
  if (!wants()) { if (track >= 0) { track = -1; A.audition.hold(NAME); } return; }
  if (M.unheard?.() && !A.audition.holds(NAME)) return; // (the last notes of a take are still on their way)
  const t = M.song.labs.yard.track; if (A.audition.holds(NAME) && track === t || M.previewing() && !A.audition.holds(NAME)) return;
  if (!W.S88YardWorld.on) { if (!coming && failed < 3) { coming = true; W.S88YardWorld.ready().then(() => { coming = false; look(); }, () => { coming = false; failed++; }); } return; }
  track = t; A.audition.hold(NAME, { t, p: M.song.tracks[t].cur ?? 0, pat: M.song.tracks[t].patterns[M.song.tracks[t].cur ?? 0], stays: true, always: true, play: (/** @type {any} */ song) => A.yard.stood(song) });
};
W.S88Doc.listeners.push(look); M.statusTo?.add(look); W.addEventListener?.('pagehide', () => M.statusTo?.delete(look));
// (a file is made of the song that is written, not of what is sent to the engine: what makes one asks for the yard with it.
//   A.yardStand.sure()     null, or a promise while the physics is still coming; A.yardStand.out(song) the song with the yard on its track)
A.yardStand = { look, holds: () => A.audition.holds(NAME), sure: () => (wants() && !W.S88YardWorld.on ? W.S88YardWorld.ready() : null), out: (/** @type {any} */ song) => (wants() && W.S88YardWorld.on && song.tracks[M.song.labs.yard.track] ? A.yard.stood(song, true) : song) };
})();
