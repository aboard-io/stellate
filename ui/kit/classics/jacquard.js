// JACQUARD's panel (ui/kit/drum-bench.js): the beat is a dark card with holes in it, and behind it a strip of light that goes along with the steps
// (ui/kit/display-boards.js): what it stands behind is what sounds. There is no other picture of it. A hole is a hit, as large as a finger, and the card can be done to as a card can: turned over, turned round, moved along, or laid on another, when only
// what is through both is through. After the first machine one could write one's own rhythms on, of 1972 (docs/CLONES.md).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const ORDER = [4, 7, 3, 11, 2, 6, 10, 9, 8, 5, 1, 0], ROWS = ORDER.length, D = () => root.S88ClassicDrums;
/** @param {DrumBenchContext} c */
const now = c => D().pattern(c.place).pat;
/** @param {DrumBenchContext} c @param {(n: Note, len: number) => [number, number] | null} f @returns {DrumBeatData} */
const asHits = (c, f) => { const p = now(c); /** @type {Array<[number, number, DrumBeatHitOpts]>} */ const hits = p.notes.filter(n => n.s < p.len).flatMap(n => { const at = f(n, p.len); return at ? [/** @type {[number, number, DrumBeatHitOpts]} */ ([at[0], at[1], { v: n.v, a: n.a ? 1 : 0, r: n.r || 1, p: n.p, ...(n.f ? { f: n.f } : {}) }])] : []; }); return { hits, len: p.len }; };
/** @param {number} pad */
const other = pad => ORDER[ROWS - 1 - ORDER.indexOf(pad)] ?? 0;
/** the card that would lie under this one: the next of the book after the last taken @param {DrumBenchContext} c */
const laid = c => { const i = c.beat(), l = c.beats; if (i >= 0) c.state.under = i; return l[((c.state.under ?? -1) + 1) % l.length]; };
root.S88DrumBench.make('jacquard', { face: 'plain', case: '#2f4a52', finish: 'satin', ink: '#efe6cf', level: '#e2622e', knob: '#ece2c8', point: '#24383e', on: '#ffb648', keys: '#ece2c8', order: ORDER, model: 'tall', made: true, light: { kind: 'card', house: 'window' },
  card: [['over', 'FLIP', 'Turn the card over: the bar runs backwards, and step one stays', c => c.put(asHits(c, (n, len) => [n.n, (len - n.s) % len]))], ['round', 'TURN', 'Turn the card round: the lowest row is the highest', c => c.put(asHits(c, n => (n.n < ROWS ? [other(n.n), n.s] : null)))],
    ['along', 'SHIFT', 'Move the card one hole along', c => c.put(asHits(c, (n, len) => [n.n, (n.s + 1) % len]))], ['lay', 'STACK', 'Lay it on the next card of the book: only what is through both is through', c => { const beat = laid(c); if (!beat) return; const u = root.S88DrumBeats.read(c.machine, beat), has = new Set(u.hits.map(([k, s]) => k + ' ' + s)); c.state.under = ((c.state.under ?? -1) + 1) % c.beats.length; c.put(asHits(c, n => (has.has(n.n + ' ' + n.s % u.len) ? [n.n, n.s] : null))); }]] });
})(typeof window !== 'undefined' ? window : globalThis);
