// THE NOTES OF A KIT, WITH NO PAGE: how large a step and a row are, what the menu of a drum's row has in it, what a stroke along the
// lane of loudness does, and the lengths of a pattern. ui/daw-notes.js draws them, and a script has the same
// (tools/compose/drum-desk.cjs). What a press in the grid does is ui/daw-note-hands.js. Defines window.S88DawNoteDrums.
(function () {
'use strict';
const E = window.S88Edits, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), at = E.noteStart;

/** the least a step is wide and what a row is high, before anybody zooms. room: the height for the rows; free: the width for the steps
 * @param {{ drum: boolean, touch: boolean, room: number, free: number, grid: number, bar: number, rows: number, beside?: number }} o beside: the width of a panel that is open. What was whole without it, stays whole */
const fit = ({ drum, touch, room, free, grid, bar, rows, beside = 0 }) => {
  // (a finger wants wide steps, but a whole bar is seen at first: its beats are what one reads it by)
  const step = Math.min((drum ? 22 : 14) * (touch ? 1.8 : 1), free / bar);
  // (four bars are seen whole where a pointer can still hit a step as narrow as a melody's: bar four is what one goes to and fro for)
  const whole = !touch && (free + beside) / grid >= 14 && free / grid >= (beside ? 6 : 14);
  return { x: whole ? free / grid : Math.max(free / grid, step), y: drum ? clamp(Math.floor(room / rows), touch ? 38 : 28, touch ? 46 : 40) : touch ? 26 : 15 }; // (a finger needs more room than a pointer)
};

/** what stands over the menu of a drum's row, and leaves it open: how loud the drum is, and the same drum from the kit before or after */
const over = pad => [{ word: 'daw-level', command: 'pad.level', args: { pad }, slide: true }, { word: 'notes-drum-sound-next', command: 'drum.other', args: { pad }, step: true }];
/** the menu of a drum's row: { word, command, args }, '-' between two kinds. word: its message (ui/locales, studio.ftl)
 * @param {number} pad @param {{ beat: number, bar: number, cycle: boolean, notes: any[] }} o beat, bar: in steps */
const row = (pad, { beat, bar, cycle, notes }) => {
  const every = [[1, 'notes-fill-every-step'], [2, 'notes-fill-every-2-steps'], [beat, 'notes-fill-every-beat'], [beat * 2, 'notes-fill-every-2-beats']];
  return [
    ...every.filter(([n], i, l) => n >= 1 && l.findIndex(q => q[0] === n) === i).map(([n, word]) => ({ word, command: 'drum.fill', args: { pad, every: n } })),
    ...(!cycle && bar === beat * 4 && bar >= 8 ? [{ word: 'notes-fill-beats-2-and-4', command: 'drum.fill', args: { pad, every: beat * 2, from: beat } }] : []),
    { word: 'notes-fill-last-beat', command: 'drum.fillIn', args: { pad, beats: 1 } }, { word: 'notes-fill-last-2-beats', command: 'drum.fillIn', args: { pad, beats: 2 } }, '-',
    { word: 'notes-shift-a-step-earlier', command: 'drum.shift', args: { pad, by: -1 } }, { word: 'notes-shift-a-step-later', command: 'drum.shift', args: { pad, by: 1 } },
    ...(notes.some(q => q.n === pad) ? [{ word: 'notes-loud-on-the-beat', command: 'drum.pulse', args: { pad } }] : []), '-',
    { word: 'notes-select-the-row', command: 'sel.set', args: { idxs: notes.flatMap((q, i) => (q.n === pad ? [i] : [])) } },
    { word: 'notes-clear-the-row', command: 'drum.clear', args: { pad }, bad: true },
  ];
};

/** what the lane under the notes can show of each: loudness, how often it plays, how many times it repeats. [the least, the most, where none is given] */
const LANES = { v: [1, 127, 100], p: [0, 100, 100], r: [1, 8, 1] };
const valueOf = (n, k = 'v') => n[k] ?? LANES[k][2];
/** how high a value stands in the lane, 0..1: loudness and chance from nothing, and one time is a low bar, not none */
const highOf = (n, k = 'v') => valueOf(n, k) / LANES[k][1];
/** the value at a height Y in the lane, which is HIGH pixels */
const laneAt = (y, high, k = 'v') => clamp((1 - (y - 4) / (high - 8)) * LANES[k][1], LANES[k][0], LANES[k][1]);
/** is a note one of those that the lane changes: those that are chosen, else those of the row in front. A drum that has been hit is
 * chosen, so when another row is brought to the front, what was chosen in the first does not count
 * @param {any[]} notes @param {number[]} chosen @param {number} [pad] */
const mine = (notes, chosen, pad) => { const on = pad == null ? chosen : chosen.some(i => notes[i]?.n === pad) ? chosen : []; return i => (on.length ? on.includes(i) : pad == null || notes[i].n === pad); };
/** a stroke in it from B to A ({ s, v }): what each note under it becomes
 * @param {any[]} notes @param {{ s: number, v: number }} a @param {{ s: number, v: number }} b @param {number[]} chosen @param {number} [pad] none: every note @param {'v' | 'p' | 'r'} [k] what the lane shows */
const stroke = (notes, a, b, chosen, pad, k = 'v') => {
  const from = Math.floor(Math.min(a.s, b.s)), to = Math.max(a.s, b.s), is = mine(notes, chosen, pad);
  return notes.flatMap((n, i) => {
    if (!is(i) || at(n) < from || at(n) > to) return [];
    const f = a.s === b.s ? 1 : clamp((at(n) + 0.5 - b.s) / (a.s - b.s), 0, 1);
    return [[i, { [k]: Math.round(b.v + (a.v - b.v) * f) }]];
  });
};

/** the lengths that a pattern is offered: { bars, on, command, args }. bar: in steps. A beat that is made longer goes round again in the
 * new bars, as it did in the song, so nothing that is heard changes; one that was longer before has its old bars back
 * @param {{ bar: number, drum: boolean, pat: any }} o */
const lengths = ({ bar, drum, pat }) => {
  const again = to => drum && to > pat.len && pat.notes.length > 0 && !pat.notes.some(n => n.s >= pat.len);
  return [1, 2, 4, ...(drum ? [8] : [])].filter(n => n * bar <= 256).map(n => { const to = n * bar; return { bars: n, on: to === pat.len, ...(again(to) ? { command: 'pattern.double', args: { to } } : { command: 'pattern.length', args: { value: to } }) }; });
};

window.S88DawNoteDrums = { fit, over, row, LANES, valueOf, highOf, laneAt, mine, stroke, lengths };
})();
