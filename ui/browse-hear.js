// WHAT A THING OF THE LIBRARY SOUNDS LIKE HERE. The pointer rests on a name, a finger is held on it, or the arrows come to it, and it
// is heard at once: a sound plays a phrase in the song's key and at its tempo, an effect is on what the chosen track plays, and a
// song or a genre begins where most of it plays. The song is never touched. While it plays, what is heard begins on its next beat.
//
// The engine that plays it is the audition's (ui/audition.js), beside the song's. It is made when the pointer comes to the list,
// takes no more than an engine begins with, and is let go when the list is put away or has been still for a while.
// Defines S88BrowseHear(g, how), how: { sample(entry), a song that plays it; on(entry, song), the ops that put it on a song's first track }:
//   hear(e, song, gain)   heard, or stopped if it is what is heard. SONG: with settings of its own, from the start at every change
//   point(e)              the pointer is on it: heard, and nothing is said where it cannot be. leave(): it has gone
//   come(e)               it is on its way there: what takes time is begun
//   stop(), end()         stopped; and the engine let go
//   on, watch(f)          the id of what is heard; told at every change
//   pointing              whether it is heard because the pointer is there
//   auto                  whether pointing is heard at all: kept in this browser
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const SHORT = 5200, WHOLE = 12000, REST = 20000; // (ms: a phrase, a song, and how long the engine is kept after the last)
const KEEP = 8;                                  // (songs made to be heard, kept so that going back is quick)
const whole = e => e.shelf === 'songs' || e.shelf === 'genres';
/** the bar at which the section of S begins in which most of it plays. Of several alike it is the first */
function telling(s) {
  const E = root.S88Edits;
  let best = 0, most = -1;
  s.sections.forEach((x, k) => {
    const sc = E.sceneOf(s, k);
    let sum = 0;
    s.tracks.forEach((tr, t) => {
      const p = sc && tr.patterns[sc.pats[t]];
      if (tr.mute || !p?.notes.length) return;
      // (a part that plays counts for more than how much it plays: the full band, and not the busiest hat)
      sum += 1 + Math.min(1, p.notes.length / Math.max(1, p.len)) / 2;
    });
    if (sum > most * 1.05) { most = sum; best = k; }
  });
  return s.sections.length ? E.sectionStart(s, best) : 0;
}

root.S88BrowseHear = (g, how) => {
const M = root.S88, O = root.S88Ops, A = root.S88App;
const page = () => root.S88Audition.library;

// ======================================================================= the thing, as it is in this song (ui/os/app/audition.js)
const { alone, inKey } = A.audition;
/** { song, at }: the song to play, and the bar it begins at. LOOP: how many steps long, where it goes round with the song */
async function make(e) {
  if (whole(e)) {
    const r = e.shelf === 'songs' ? await how.songOf(e) : { song: await how.sample(e) };
    return { ...r, at: telling(r.song) };
  }
  // (the command that asked for it makes it, in here, so that what is asked for next cancels it)
  if (e.make) return e.make();
  const put = how.on(e);
  if (put) {
    const s = alone(g.U.t, g.U.k);
    if (s) {
      const ops = await put(s);
      if (ops) return { song: O.applyAll(s, ops), loop: s.tracks[0].patterns[0].len };
    }
  }
  return { song: inKey(await how.sample(e)) };
}
/** @type {{ id: string, song: any, t: number, k: number, made: Promise<any> }[]} */ let kept = [];
function made(e) {
  const { song } = M, { t, k } = g.U;
  const has = kept.find(x => x.id === e.id && (whole(e) || x.song === song && x.t === t && x.k === k));
  if (has) return has.made;
  const one = { id: e.id, song, t, k, made: make(e) };
  one.made.catch(() => { kept = kept.filter(x => x !== one); });
  kept = [one, ...kept.filter(x => x.id !== e.id)].slice(0, KEEP);
  return one.made;
}

// ======================================================================= in time with the song
const pause = ms => new Promise(r => setTimeout(r, ms));
/** ms until the song's next beat, and the step that is. The page is told where the song is about 30 times a second, so it is
 *  asked at the moment that this changes */
async function beat() {
  const was = M.heardSteps(), until = performance.now() + 60;
  while (g.playing() && M.heardSteps() === was && performance.now() < until) await pause(2);
  const at = M.heardSteps(), next = Math.floor(at / 4 + 1.05) * 4;
  return { ms: (next - at) * 15000 / (M.transport.bpm || M.song.bpm), step: next };
}

// ======================================================================= heard
let turn = 0, on = '', quiet = 0, resting = 0, pointing = false;
const listeners = new Set();
function tell() {
  g.heardNow();
  for (const f of listeners) f(on);
}
/** a browser lets nothing be heard before the first press on its page */
const may = () => root.navigator?.userActivation?.hasBeenActive !== false;
function rest() {
  clearTimeout(resting);
  resting = setTimeout(() => page().end(), REST);
}
async function hear(e, own, gain = 1, soft = false) {
  if (!own && on === e.id) return stop();
  const mine = ++turn;
  clearTimeout(quiet);
  clearTimeout(resting);
  // (a sound is heard over the song, which goes on. Two songs at once are neither of them heard)
  if (whole(e) && g.playing()) { if (soft) return; g.play(); }
  on = e.id;
  pointing = soft;
  tell();
  try {
    const { song, media, at = 0, loop = 0 } = own ? { song: await own() } : await made(e);
    if (mine !== turn) return;
    // (what goes round with the song begins where the song is in it)
    const when = g.playing() && !own ? async () => {
      const { ms, step } = await beat();
      return loop ? { ms, bar: step % loop / 16 } : { ms };
    } : null;
    if (!await page().play(e.id + '#' + mine, song, media, at, gain, when) && mine === turn)
      throw new Error(msg('browse-will-not-play', { name: e.name }));
    if (mine === turn) quiet = setTimeout(stop, whole(e) ? WHOLE : SHORT);
  } catch (x) {
    if (mine !== turn) return;
    stop();
    if (!soft) g.say(String(x.message || x));
  }
}
function stop() {
  ++turn;
  clearTimeout(quiet);
  const was = on;
  on = '';
  pointing = false;
  page().stop();
  rest();
  if (was) tell();
}
/** what is wanted next is begun. A song takes long to make, and is only made when it is asked for */
function come(e) {
  if (!may()) return;
  clearTimeout(resting);
  page().ready().catch(() => {});
  rest();
  if (e?.hear && !whole(e)) made(e).catch(() => {});
}
return {
  hear, stop, come, telling,
  point: e => on === e.id || !may() ? undefined : hear(e, null, 1, true),
  leave() { if (pointing) stop(); },
  end() {
    stop();
    clearTimeout(resting);
    kept = [];
    // (after it has faded)
    setTimeout(() => { if (!on) page().end(); }, 120);
  },
  watch(f) { listeners.add(f); return () => listeners.delete(f); },
  get on() { return on; },
  get pointing() { return pointing; }
};
};
root.S88BrowseHear.telling = telling;
})(window);
