// THE SOUND'S BUFFER (docs/SOUND-BUFFER.md): how much sound the browser keeps ready. A small one answers a hand at once; a large
// one rides over a moment when the computer is busy elsewhere, which a small one lets you hear as a gap. The browser takes a
// buffer only as it opens the sound, so the page opens it again, with nothing sounding, when another size is wanted.
//   AUTO    starts at 20 ms, under what a hand notices. Gaps are counted, and each time there are too many the next size is used,
//           from the next stop on, and remembered on this computer.
//   LIVE    the smallest there is. SONGS: a large one.
// Defines window.S88SoundBuffer.
(root => {
'use strict';
const X = /** @type {any} */ ({}), KEY = 's88.soundBuffer';
/** what the browser is asked for: its smallest, then seconds */
X.SIZES = /** @type {(AudioContextLatencyCategory | number)[]} */ (['interactive', 0.02, 0.045, 0.09, 0.18]);
X.CHOICES = ['AUTO', 'LIVE', 'SONGS'];
/** where the page keeps the sound ready itself (ui/sound-ahead.js), seconds: while a song only plays, and under a hand */
X.READY = [0.01, 0.04, 0.09, 0.18, 0.32]; X.HAND = [0.01, 0.01, 0.013, 0.016, 0.02];
const FIRST = 1, LARGE = 3, WINDOW = 20, TOO_MANY = 3; // (three gaps in twenty seconds)
const OFTEN = 600, TWICE = 2; // (there the next size costs nothing: the second time in ten minutes that none was ready)
const SOON = 2, LATER = 60; // (seconds before a change that could not be made is tried again: at first, and at most)
X.sizeFor = (/** @type {{choice: string, grown: number}} */ s) => s.choice === 'LIVE' ? 0 : s.choice === 'SONGS' ? LARGE : Math.max(FIRST, Math.min(X.SIZES.length - 1, s.grown));

/** Counts the gaps. A gap is the sound's clock falling behind the wall's, and staying there. Both are read on the sound's own
 *  thread (ui/worklet.js), at every block: a page that is busy hears of them late, and that is no gap. The sound is made in runs of
 *  a buffer, so it is the least it is behind over a third of a second that counts. */
X.watch = () => {
  const w = { gaps: 0, lost: 0, at: /** @type {number[]} */ ([]) };
  let base = NaN, low = Infinity, n = 0, last = NaN;
  return {
    /** @param {number} wall the wall's clock there, seconds
     *  @param {number} behind the least the sound was behind it since the last one, seconds
     *  @param {boolean} heard whether there was anything to hear a gap in
     *  @returns {boolean} whether one was found */
    look(wall, behind, heard) {
      // (nothing sounding, or asleep: begin again)
      if (!heard || !(wall - last < 0.5)) { base = NaN; low = Infinity; n = 0; last = wall; return false; }
      last = wall; low = Math.min(low, behind);
      if (++n < 10) return false;
      const by = low - base; base = Number.isNaN(base) || by > 0.004 ? low : base + by * 0.2; // (the two clocks drift a little apart)
      low = Infinity; n = 0;
      if (!(by > 0.004)) return false;
      ++w.gaps; w.lost += by; w.at.push(wall); return true;
    },
    /** too many lately @param {number} wall */
    tooMany: wall => { w.at = w.at.filter(t => wall - t < WINDOW); return w.at.length >= TOO_MANY; },
    forget() { w.at = []; base = NaN; low = Infinity; n = 0; },
    get counted() { return { gaps: w.gaps, lost: w.lost }; }
  };
};

/** what was chosen, and how far AUTO has grown, kept on this computer @param {Storage | null} [store] */
X.kept = store => {
  const s = { choice: 'AUTO', grown: FIRST };
  try { const was = JSON.parse((store && store.getItem(KEY)) || '{}'); if (X.CHOICES.includes(was.choice)) s.choice = was.choice; if (was.grown >= FIRST) s.grown = Math.min(X.SIZES.length - 1, was.grown | 0); } catch (e) { /* none, or not to be read */ }
  return { ...s, save(/** @type {any} */ more) { Object.assign(this, more); try { store && store.setItem(KEY, JSON.stringify({ choice: this.choice, grown: this.grown })); } catch (e) { /* no room, or not allowed */ } return this; } };
};

/** the page's own: what to open the sound with, and when to open it again. reopen says whether it could: if not, the sound is as
 *  it was, and it is asked again a little later
 *  @param {{store: Storage | null, reopen: (hint: AudioContextLatencyCategory | number) => Promise<boolean>, changed?: () => void}} o */
X.create = o => {
  const kept = X.kept(o.store), watch = X.watch();
  let open = X.sizeFor(kept), busy = false, wait = SOON, from = -Infinity, now = 0, dry = -1, ran = /** @type {number[]} */ ([]);
  const missed = { gaps: 0, lost: 0 };
  const settle = async (/** @type {boolean} */ rest) => {
    const size = X.sizeFor(kept); if (busy || !rest && dry < 0 || size === open || now < from) return;
    busy = true; let done = false;
    try { done = await o.reopen(X.SIZES[size]); } catch (e) { /* as it was */ }
    busy = false;
    if (done) { open = size; wait = SOON; watch.forget(); } else { from = now + wait; wait = Math.min(LATER, wait * 2); }
    if (o.changed) o.changed();
  };
  return {
    /** a size that was asked for and is not open yet */
    get waits() { return X.sizeFor(kept) !== open; },
    get hint() { return X.SIZES[X.sizeFor(kept)]; }, get choice() { return kept.choice; },
    /** how much to keep ready, in seconds, where it is this page that does @param {boolean} hand */
    ready: hand => (hand ? X.HAND : X.READY)[X.sizeFor(kept)],
    get told() { const w = watch.counted; return { gaps: w.gaps + missed.gaps, lost: w.lost + missed.lost, choice: kept.choice, size: open }; },
    /** @param {string} c @param {boolean} [playing] */
    choose(c, playing = false) {
      if (!X.CHOICES.includes(c)) return;
      kept.save({ choice: c, ...(c === 'AUTO' ? { grown: FIRST } : {}) });
      from = -Infinity; wait = SOON; void settle(!playing);
    },
    /** thirty times a second: the sound's own clocks (X.watch), whether it is heard, and whether all is at rest
     *  (dry: the seconds missed so far, where the page keeps the sound ready itself)
     *  @param {{wall: number, behind: number, dry?: number, heard: boolean, rest: boolean}} q */
    look(q) {
      now = q.wall; if (busy) return;
      let full = watch.look(q.wall, q.behind, q.heard) && watch.tooMany(q.wall);
      if (q.dry != null) { // (a stop of the browser's own thread is no longer one of ours, and more ready would not cure it)
        if (dry >= 0 && q.dry > dry && q.heard) { ++missed.gaps; missed.lost += q.dry - dry; ran = [...ran.filter(t => q.wall - t < OFTEN), q.wall]; }
        dry = q.dry; full = ran.length >= TWICE; if (full) ran = [];
      }
      if (full && kept.choice === 'AUTO' && kept.grown < X.SIZES.length - 1 && X.sizeFor(kept) === open) {
        kept.save({ grown: kept.grown + 1 }); watch.forget(); if (o.changed) o.changed();
      }
      void settle(q.rest);
    }
  };
};
root.S88SoundBuffer = X;
if (typeof module !== 'undefined') module.exports = X;
})(typeof window === 'undefined' ? globalThis : window);
