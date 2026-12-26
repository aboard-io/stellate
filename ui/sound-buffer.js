// THE SOUND'S BUFFER (docs/SOUND-BUFFER.md): how much sound the browser keeps ready. A small one answers a hand at once; a large
// one rides over a moment when the computer is busy elsewhere, which a small one lets you hear as a gap. The browser takes a
// buffer only as it opens the sound, so the page opens it again, with nothing playing, when another size is wanted.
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
const FIRST = 1, LARGE = 3, WINDOW = 20, TOO_MANY = 3; // (three gaps in twenty seconds)
X.sizeFor = (/** @type {{choice: string, grown: number}} */ s) => s.choice === 'LIVE' ? 0 : s.choice === 'SONGS' ? LARGE : Math.max(FIRST, Math.min(X.SIZES.length - 1, s.grown));

/** Counts the gaps. A gap is the sound's clock falling behind the wall's, and staying there: the clock moves in steps of a
 *  buffer or so, so it is the least it is behind over a third of a second that counts. */
X.watch = () => {
  const w = { gaps: 0, lost: 0, at: /** @type {number[]} */ ([]) };
  let base = NaN, low = Infinity, n = 0, last = NaN;
  return {
    /** @param {number} wall seconds @param {number} sound the context's seconds @param {boolean} runs @returns {boolean} whether one was found */
    look(wall, sound, runs) {
      // (stopped, asleep or a hidden page: begin again)
      if (!runs || !(wall - last < 0.5)) { base = NaN; low = Infinity; n = 0; last = wall; return false; }
      last = wall; low = Math.min(low, wall - sound);
      if (++n < 10) return false;
      const by = low - base; base = Number.isNaN(base) || by > 0.004 ? low : base + by * 0.2; low = Infinity; n = 0; // (the two clocks drift a little apart)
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

/** the page's own: what to open the sound with, and when to open it again.
 *  @param {{store: Storage | null, reopen: () => Promise<boolean>, changed?: () => void}} o */
X.create = o => {
  const kept = X.kept(o.store); let watch = X.watch(), open = X.sizeFor(kept), busy = false;
  const settle = async (/** @type {boolean} */ playing) => {
    if (busy || playing || X.sizeFor(kept) === open) return;
    busy = true; const was = open; open = X.sizeFor(kept);
    try { if (!await o.reopen()) open = was; } catch (e) { open = was; } finally { busy = false; watch.forget(); if (o.changed) o.changed(); }
  };
  return {
    get hint() { return X.SIZES[X.sizeFor(kept)]; }, get choice() { return kept.choice; },
    get told() { return { ...watch.counted, choice: kept.choice, size: open }; },
    choose(/** @type {string} */ c, playing = false) { if (X.CHOICES.includes(c)) { kept.save({ choice: c, ...(c === 'AUTO' ? { grown: FIRST } : {}) }); void settle(playing); } },
    /** thirty times a second @param {{wall: number, sound: number, runs: boolean, playing: boolean}} q */
    look(q) {
      if (busy) return;
      if (watch.look(q.wall, q.sound, q.runs) && watch.tooMany(q.wall) && kept.choice === 'AUTO' && kept.grown < X.SIZES.length - 1 && X.sizeFor(kept) === open) { kept.save({ grown: kept.grown + 1 }); watch.forget(); if (o.changed) o.changed(); }
      void settle(q.playing);
    }
  };
};
root.S88SoundBuffer = X;
if (typeof module !== 'undefined') module.exports = X;
})(typeof window === 'undefined' ? globalThis : window);
