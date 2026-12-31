// HOW LONG A TASK THAT IS DONE GOES ON BEING HEARD. In a lesson the music that the person has just made is worth more than the next
// thing to do. So it is heard to a musical end: the time round in which it was done, then once whole, and what comes next comes on a
// bar line. Whoever goes on changing things, or has something in the hand, is waited for. With nothing playing it is a short pause.
//   S88Ending.long(o)      from here to the end, in steps. o: { pos, loop, bar, bpm, read, heard }
//   S88Ending.next(w, o)   asked again and again: w is what it gave the last time (null as the task is done), o as above with
//                          { now (ms), playing, held, edits }. It gives { left (s), all (s), part (0 to 1), go }
// Both are pure: no clock and no song of their own. The lessons beside a song (ui/tutorials/card.js) and the learning rooms
// (ui/os/app/rooms.js) both ask it. Defines window.S88Ending.
(function (root) {
'use strict';
const LEAST = 4, MOST = 12, PAUSE = 2.4; // (seconds: a hearing is no shorter and no longer than this, and the pause where nothing plays)
const mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n;
/** @param {{ pos?: number | null, loop?: number, bar?: number, bpm?: number, read?: number, heard?: boolean }} o
 * pos: where it plays, in steps from where the loop begins (null: it cannot say, and the clock alone counts). loop, bar: how long they are, in steps. read: the seconds that the words
 * on the card want. heard: the task was to listen, so it is only heard out */
function long(o) {
  const sec = 15 / (o.bpm || 120), bar = Math.max(1, o.bar || 16), loop = Math.max(bar, Math.ceil((o.loop || bar) / bar - 1e-6) * bar), at = mod(o.pos || 0, loop);
  const least = Math.max(o.heard ? PAUSE : LEAST, Math.min(o.read || 0, 8)) / sec, most = MOST / sec;
  let n = loop - at + (o.heard ? 0 : loop);
  while (n < least) n += loop;
  if (n <= most) return n;
  // too long to be heard from its top: once round from here, if that can be
  const once = Math.ceil((at + loop) / bar - 1e-6) * bar - at;
  if (!o.heard && once >= least && once <= most) return once;
  // a long one: as far as there is time for, to the end of eight bars, of four, of two, or of one
  for (const k of [8, 4, 2, 1]) { const to = Math.floor((at + most) / (k * bar)) * k * bar - at; if (to >= least) return to; }
  return Math.ceil((at + least) / bar) * bar - at; // (bars longer than all that)
}
/** @typedef {{ left: number, all: number, part: number, go: boolean, spent: number, held: boolean, now: number, key: string }} Wait */
/** @param {Wait | null} w @param {{ now: number, playing?: boolean, held?: boolean, edits?: string | number | undefined, pos?: number | null, loop?: number, bar?: number, bpm?: number, read?: number, heard?: boolean }} o @returns {Wait} */
function next(w, o) {
  // (not by the loop: a song that goes on into a part of another length would begin the wait again at each, and never end it)
  const on = !!o.playing, placed = on && o.pos != null, key = [on, placed, o.edits, o.bpm, o.bar].join(), fresh = !w || w.key !== key || w.held !== !!o.held || o.now - w.now > 1500; // (nobody asked for a while: the page was asleep, or something was being shown)
  const sec = 15 / (o.bpm || 120), bar = Math.max(1, o.bar || 16);
  let { left, all, spent } = w || { left: 0, all: 0, spent: 0 };
  if (fresh) spent = 0;
  if (fresh) all = left = on ? long(w ? { ...o, heard: false } : o) * sec : Math.max(PAUSE, Math.min(o.read || 0, 6));
  else if (w && !o.held) {
    left -= (o.now - w.now) / 1000; spent += (o.now - w.now) / 1000;
    // (the clock says about when, the music says exactly: the end is on the bar line that is nearest)
    if (placed) left -= (mod((o.pos || 0) + left / sec + bar / 2, bar) - bar / 2) * sec;
    if (spent > all + bar * sec) left = 0; // (it says that it plays, and its place stands still)
  }
  return { left, all, part: o.held ? 0 : Math.max(0, Math.min(1, 1 - left / all)), go: !o.held && left <= 0.02, spent, held: !!o.held, now: o.now, key };
}
/** how long some words want, in seconds */
const read = (/** @type {string} */ s) => 1 + String(s || '').split(/\s+/).filter(Boolean).length / 3.5;
root.S88Ending = { long, next, read };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Ending;
})(typeof window !== 'undefined' ? window : globalThis);
