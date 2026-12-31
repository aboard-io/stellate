// Half of a 3/4, 5/4 or 7/8 bar ends inside a beat. The piano roll, the score and what the band listens to (flatten) name
// the keys that the engine plays over such a chord: on every step length, a little early or late, turned, and where the
// chords go round against the bar. node tests/chords-inside-a-beat.test.mjs (S88_ENGINE_DIR: another build of the engine)
import assert from 'node:assert/strict';
import { H, M } from './hosts-kit.mjs';
import { e, song, note, played } from './heard-kit.mjs';
/** @typedef {{ deg: string, q: string, beats: number, inv?: number }} Written @typedef {{ s: number, n: number, l: number, v: number, o?: number }} Struck @typedef {[number, number]} At a step and its key */
const { S88Lock: L, S88Heard: Heard, S88Score: Score } = H.W, BARS = 4;
/** @type {number[]} */
const DIV = M._internal.DIV_STEPS;
/** @param {string} deg @param {number} beats @param {number} [inv] @returns {Written} */
const chord = (deg, beats, inv) => ({ deg, q: deg === deg.toLowerCase() ? 'MIN' : 'MAJ', beats, ...(inv ? { inv } : {}) });
const HALVES = [chord('I', 1.5), chord('IV', 1.5), chord('V', 1)];
/** @type {{ name: string, chords: Written[], turned?: boolean }[]} */
const LAID = [
  { name: '3/4 in halves', chords: [chord('I', 1.5), chord('IV', 1.5)] },
  { name: 'halves and a beat', chords: HALVES },
  { name: '5/4 in halves', chords: [chord('I', 2.5), chord('ii', 2.5)] },
  { name: '7/8', chords: [chord('I', 2), chord('V', 1.5)] },
  { name: 'two bars of 7/8', chords: [chord('I', 3.5), chord('IV', 3.5)] },
  { name: 'shorter than a sixteenth', chords: [chord('I', .3), chord('V', .1), chord('IV', 3.6)] },
  { name: 'on the beat', chords: [chord('I', 1), chord('IV', 2), chord('V', 1)] },
  { name: 'turned inside a beat', chords: [chord('I', 1.5), chord('IV', .5, 1), chord('V', 2)], turned: true },
  { name: 'turned 3/4', chords: [chord('I', 1.5), chord('V', 1.5, 2)], turned: true },
];
/** the keys at each step, joined @param {At[]} list */
function byStep(list) {
  /** @type {Map<number, number[]>} */
  const at = new Map();
  for (const [s, n] of list) at.set(s, [...(at.get(s) || []), n]);
  return [...at].sort((a, b) => a[0] - b[0]).map(([s, keys]) => s + ': ' + keys.sort((a, b) => a - b).join(' '));
}
/** @param {Written[]} chords @param {number} div @param {string} follow @param {Struck[]} notes */
function over(chords, div, follow, notes) {
  const s = song({ chords, home: chords[0], bars: BARS, len: Math.round(BARS * 16 / (DIV[div] || 1)), notes, track: { div, follow } });
  s.band = { meter: '44', units: [{ start: 0, bars: BARS }] };
  return s;
}
let compared = 0, inside = 0;
for (const { name, chords, turned } of LAID) for (const [div, D] of DIV.entries()) for (const follow of ['SEMITONE', 'DEGREE', 'CHORD TONES']) {
  const len = Math.round(BARS * 16 / D), what = `${name}, steps of ${D.toFixed(2)}, ${follow}`;
  // (early, late and on the step in turn: the first of each bar stays, as what is early there is the bar's all the same)
  const notes = Array.from({ length: len }, (_, s) => (turned ? [48, 52, 55] : [60]).map(n => note(n, s, { l: 1, o: s % 16 ? [0, -10, 0, 30, -30][s % 5] : 0 }))).flat();
  const s = over(chords, div, follow, notes);
  assert.equal(e.call('setSong', JSON.stringify(s)), true, what);
  /** @param {Struck[]} l @returns {At[]} */
  const pairs = l => l.map(n => [n.s, n.n]);
  const engine = byStep(pairs(e.call('render', 0, 0, BARS)));
  assert.equal(engine.length, len, what);
  assert.deepEqual(byStep(pairs(Heard.view(s, s.tracks[0], 0).pattern(s.tracks[0].patterns[0]).notes)), engine, what + ': the piano roll');
  /** @type {At[]} */
  const score = [];
  Score.timeline(s).strikes(0, 0, 0, BARS * 16, (/** @type {[Struck, number, number, number, number, number]} */ ...[, step, , , , pitch]) => score.push([Math.round(step / D), pitch]));
  assert.deepEqual(byStep(score), engine, what + ': the score');
  if (!turned && follow !== 'CHORD TONES') {
    /** @type {(Struck[] | undefined)[]} */
    const bars = M.band.flatten(s, 0);
    assert.deepEqual(byStep(pairs(bars.flatMap((l, b) => (l || []).map(n => ({ ...n, s: Math.round((b * 16 + n.s) / D) }))))), engine, what + ': flatten');
    for (const n of bars.flatMap(l => l || [])) assert.ok(n.s >= 0 && n.s < 16 && Math.abs(n.l - D) < 1e-9, what + ': its times are the bar\'s');
  }
  compared += len;
  for (const q of L.chords(s)) inside += q.from % 4 ? 1 : 0;
}
assert.ok(inside > 100);
console.log(`ok   ${compared} steps have the engine's keys in the piano roll, the score and what is listened to`);

{ // a key put into the roll to be heard as it is drawn is written against the chord it is struck over, early or late
  const s = over(HALVES, 1, 'SEMITONE', []), roll = Heard.view(s, s.tracks[0], 0);
  for (const { at, o, writes } of [{ at: 6, o: 0, writes: 60 }, { at: 6, o: -30, writes: 65 }, { at: 5, o: 0, writes: 65 }, { at: 5, o: 60, writes: 65 }, { at: 12, o: 0, writes: 70 }, { at: 12, o: -10, writes: 60 }]) {
    assert.equal(roll.write(at, 65, o).n, writes, `step ${at}, ${o}`);
    assert.equal(roll.heard(at, writes, o), 65, `step ${at}, ${o}`);
  }
  console.log('ok   a key drawn beside the change is heard as it was drawn');
}
{ // and played in the song itself, through a section's end in the middle of the chords
  const s = song({ chords: HALVES, home: HALVES[0], bars: 1, notes: [5, 6, 11, 12].map(k => note(60, k)), track: { follow: 'SEMITONE', midiPort: 1 } });
  s.sections.push({ ...s.sections[0] });
  assert.deepEqual(played(s).map((/** @type {number[]} */ x) => x[2]), [60, 65, 65, 55, 60, 65, 65, 55]);
  console.log('ok   and is played there');
}
process.exit(0);
