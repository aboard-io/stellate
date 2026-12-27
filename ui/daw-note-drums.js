// THE NOTES OF A KIT, WITH NO PAGE: how large a step and a row are, what the menu of a drum's row has in it, what a stroke along the
// lane of loudness does, and the lengths of a pattern. ui/daw-notes.js draws them, and a script has the same
// (tools/compose/drum-desk.cjs). What a press in the grid does is ui/daw-note-hands.js. Defines window.S88DawNoteDrums.
(function () {
'use strict';
const E = window.S88Edits, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), at = E.noteStart;

/** the least a step is wide and what a row is high, before anybody zooms. room: the height for the rows; free: the width for the steps
 * @param {{ drum: boolean, touch: boolean, room: number, free: number, grid: number, bar: number, rows: number }} o */
const fit = ({ drum, touch, room, free, grid, bar, rows }) => {
  // (a finger wants wide steps, but a whole bar is seen at first: its beats are what one reads it by)
  const step = Math.min((drum ? 22 : 14) * (touch ? 1.8 : 1), free / bar);
  return { x: Math.max(free / grid, step), y: drum ? clamp(Math.floor(room / rows), touch ? 38 : 28, touch ? 46 : 40) : touch ? 26 : 15 }; // (a finger needs more room than a pointer)
};

/** the menu of a drum's row: { word, command, args }, '-' between two kinds. word: its message (ui/locales, studio.ftl)
 * @param {number} pad @param {{ beat: number, bar: number, cycle: boolean, notes: any[] }} o beat, bar: in steps */
const row = (pad, { beat, bar, cycle, notes }) => {
  const every = [[1, 'notes-fill-every-step'], [2, 'notes-fill-every-2-steps'], [beat, 'notes-fill-every-beat'], [beat * 2, 'notes-fill-every-2-beats']];
  return [
    ...every.filter(([n], i, l) => n >= 1 && l.findIndex(q => q[0] === n) === i).map(([n, word]) => ({ word, command: 'drum.fill', args: { pad, every: n } })),
    ...(!cycle && bar === beat * 4 && bar >= 8 ? [{ word: 'notes-fill-beats-2-and-4', command: 'drum.fill', args: { pad, every: beat * 2, from: beat } }] : []), '-',
    { word: 'notes-shift-a-step-earlier', command: 'drum.shift', args: { pad, by: -1 } }, { word: 'notes-shift-a-step-later', command: 'drum.shift', args: { pad, by: 1 } }, '-',
    { word: 'notes-select-the-row', command: 'sel.set', args: { idxs: notes.flatMap((q, i) => (q.n === pad ? [i] : [])) } },
    { word: 'notes-clear-the-row', command: 'drum.clear', args: { pad }, bad: true },
  ];
};

/** the lane of loudness under the notes, HIGH pixels: the loudness at a height in it */
const loudAt = (y, high) => clamp((1 - (y - 4) / (high - 8)) * 127, 1, 127);
/** a stroke in it from B to A ({ s, v }): what each note under it becomes. Those that are chosen, else those of the row in front
 * @param {any[]} notes @param {{ s: number, v: number }} a @param {{ s: number, v: number }} b @param {number[]} chosen @param {number} [pad] none: every note */
const stroke = (notes, a, b, chosen, pad) => {
  const from = Math.floor(Math.min(a.s, b.s)), to = Math.max(a.s, b.s);
  return notes.flatMap((n, i) => {
    if (chosen.length ? !chosen.includes(i) : pad != null && n.n !== pad) return [];
    if (at(n) < from || at(n) > to) return [];
    const f = a.s === b.s ? 1 : clamp((at(n) + 0.5 - b.s) / (a.s - b.s), 0, 1);
    return [[i, { v: Math.round(b.v + (a.v - b.v) * f) }]];
  });
};

/** the lengths that a pattern is offered, in bars of BAR steps */
const lengths = bar => [1, 2, 4].filter(n => n * bar <= 256);

window.S88DawNoteDrums = { fit, row, loudAt, stroke, lengths };
})();
