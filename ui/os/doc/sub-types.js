// The types of SUB (docs/machine/song.md 19): what makes the notes in a SUB's box. One entry each, and this list is where
// everything else finds them: the song's schema (schema.js), the edits (edits.js: setSubType), the commands (sub.type), the
// REPL (sub 1 type ...), the note editor's row of types and its manual text.
//
// TO ADD ONE:
//   1. an entry here: id (the word in the song), name, tip (one line, on its button), and what it needs of
//      field     the SUB's own field it keeps its settings in, and schema(b), that field's shape by the schema's builders
//      enter(x)  ops when a SUB becomes this type; leave(x), when it becomes another. Whatever the box plays now should
//                carry over, and the old type's field may stay for the way back. x: edits.js typeWork
//      own       true: the box makes its own notes (no variants): then notes(s, drum, u, plays, tr) gives them
//      dock      the kit component that edits it in the note editor (ui/kit/), and over, the one drawn over the box
//   2. the engine: SubType in src/stellate88/Model.h, read in Model.cpp patternFrom, played in Mangles.cpp buildBar
//   3. its command in ui/os/app/notes.js and its words in ui/os/app/repl-words.js subCmd
//   4. a native test that the engine plays what notes() says, and section 19.x of docs/machine/song.md
// Defines window.S88SubTypes.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const L = () => root.S88SubLife || require('./sub-life.js');
const A = () => root.S88Automata || require('../music/automata.js');
/**
 * @typedef {{
 *   s: Song;
 *   t: number;
 *   drum: boolean;
 *   u: Sub;
 *   notes: Note[];
 *   plain(): Op[];
 *   putAway(): Op[];
 *   takeOut(): Op[];
 *   set(field: string, value: unknown): Op[];
 * }} SubTypeWork
 * @typedef {{
 *   obj(fields: Record<string, SchemaNode>, o?: { req?: string[]; open?: boolean; each?: SchemaNode }): ObjNode;
 *   arr(item: SchemaNode, min: number, max: number, o?: { req?: string[] }): ArrNode;
 *   int(min: number, max: number, def: number): NumNode;
 *   num(min: number, max: number, def: number): NumNode;
 *   bit(def?: number): NumNode;
 *   str(max: number, def?: string): StrNode;
 *   oneOf(list: string[], def?: string): EnumNode;
 * }} SubSchemaBuilders
 */
/** @type {SubTypeDef[]} */
const LIST = [
  { id: 'NOTES', name: 'NOTES', tip: 'Variants you write, played in turn',
    enter: (/** @type {SubTypeWork} */ x) => x.plain() }, // (no lines and groups)
  { id: 'LINKS', name: 'LINKS', tip: 'Variants, and lines and groups that let some notes decide which others play' }, // (kept by the notes themselves: S.note, S.subVar)
  { id: 'LIFE', name: 'LIFE', tip: 'Cells that live by a rule, one generation each time round', own: true, dock: 'sub-life', over: 'sub-life-grid', field: 'life',
    schema: (/** @type {SubSchemaBuilders} */ b) => b.obj({ rule: b.str(40, 'B3/S23'), seed: b.int(0, 999999, 1), fill: b.int(0, 100, 30), cells: b.arr(b.int(0, 16777215, 0), 0, 4096), wrap: b.bit(1), end: b.oneOf(['AGAIN', 'NEW', 'HOLD'], 'AGAIN'),
      every: b.int(1, 16, 1), step: b.int(1, 16, 1), keys: b.oneOf(['SCALE', 'FIVE', 'ALL'], 'SCALE'), most: b.int(1, 16, 4), join: b.bit(1), v: b.int(1, 127, 100), flat: b.bit(0), fresh: b.bit(0) }, { req: ['rule'] }),
    enter: (/** @type {SubTypeWork} */ x) => { // its notes are the first picture; they wait in the shown variant for the way back
      const ops = x.putAway(); if (x.u.life) return ops;
      const drum = x.drum ? { join: 0 } : {}, tr = x.s.tracks[x.t], g = L().grid(x.s, x.drum, { ...x.u, life: { rule: 'B3/S23', keys: 'FIVE' } }, tr);
      const life = x.notes.length ? { rule: 'B1357/S1357', cells: L().cellsFrom(x.s, x.drum, x.u, x.notes, false, tr) } : { rule: 'B3/S23', keys: 'FIVE', cells: A().shape('gliders', g.rows, g.cols, 'B3/S23') };
      return ops.concat(x.set('life', L().change({}, { ...life, ...drum })));
    },
    leave: (/** @type {SubTypeWork} */ x) => x.takeOut(),
    notes: (/** @type {SongData} */ s, /** @type {boolean} */ drum, /** @type {Sub} */ u, /** @type {number} */ plays, /** @type {Track | undefined} */ tr) => L().notesOf(s, drum, u, L().pictureAt(u, plays), tr) },
];
const FIRST = LIST[0];
/** @type {Map<string, SubTypeDef>} */
const by = new Map(LIST.map(x => [x.id, x]));
/** @param {Sub | null | undefined} u @returns {SubTypeDef | undefined} */
const of = u => by.get((u && u.type) || 'NOTES') || FIRST;
/** the SUB's fields for the schema @param {SubSchemaBuilders} b its builders @returns {Record<string, SchemaNode>} */
const fields = b => {
  /** @type {Record<string, SchemaNode>} */
  const out = { type: b.oneOf(LIST.map(x => x.id), 'NOTES') };
  for (const x of LIST) if (x.field && x.schema) out[x.field] = x.schema(b);
  return out;
};
// The worker needs just the initial pass and dice for each section.
// Variants count from the local pass. LIFE counts earlier visits too,
// then pictureAt and the automaton apply every, end and the run length.
/** @type {WeakMap<Song, ((SubPass | null)[] | null)[] | null>} */
const generations = new WeakMap();
/** @param {Song} s @returns {((SubPass | null)[] | null)[] | null} */
function bySection(s) {
  if (generations.has(s)) return generations.get(s) ?? null;
  const scenes = new Map((s.scenes || []).map(sc => [sc.id, sc]));
  const rows = s.tracks.map((tr, t) => {
    if (!tr.patterns?.some(p => p.subs?.length)) return null;
    const div = root.S88._internal.DIV_STEPS[tr.div ?? 1] || 1, before = new Map();
    let start = 0;
    return s.sections.map(({ scene, bars, repeat }) => {
      const p = scenes.get(scene)?.pats[t] ?? -1, pat = tr.patterns[p];
      const at = tr.clock === 'FREE' ? 0 : start, steps = Math.round(bars * (repeat || 1) * 16 / div);
      start += steps;
      if (!pat?.subs?.length) return null;
      const plays = before.get(p) || 0;
      if (tr.clock !== 'FREE') before.set(p, plays + Math.ceil(steps / pat.len));
      return { plays, die: [s.seed ?? 1, t, p, at] };
    });
  });
  const result = rows.some(Boolean) ? rows : null;
  generations.set(s, result);
  return result;
}
// Arrangement exporters ask for one pass at a time, including a partial FREE pass.
/** @param {Song} s @param {number} t @param {Pattern} pat @param {number} sec */
function grown(s, t, pat, sec) {
  const when = bySection(s)?.[t]?.[sec];
  if (!when) return null;
  const tr = s.tracks[t], x = s.sections[sec];
  if (!tr || !x) return null;
  const div = root.S88._internal.DIV_STEPS[tr.div ?? 1] || 1, size = pat.len * div;
  const start = tr.clock === 'FREE' ? s.sections.slice(0, sec).reduce((n, q) => n + q.bars * (q.repeat || 1), 0) * 16 : 0;
  /** @type {typeof S88CellMusic} */
  const music = root.S88CellMusic || require('./cell-music.js');
  const read = music.reader(s, t, pat, when);
  /** @param {number} pass @returns {Note[]} */
  const at = pass => read(pass * pat.len, (pass + 1) * pat.len)
    .filter(h => !h.quiet).map(h => {
      // A pad with a length of its own goes round inside the pattern.
      const step = h.x - pass * pat.len;
      return step === h.q.s ? h.q : { ...h.q, s: step };
    });
  return { ...when, at, forEach(/** @type {(notes: Note[], i: number) => void} */ visit) {
    const first = Math.floor(start / size + 1e-9), end = (start + x.bars * (x.repeat || 1) * 16) / size;
    for (let pass = first; pass < end - 1e-9; pass++) visit(at(pass), pass - first);
  } };
}
root.S88SubTypes = { LIST, ids: LIST.map(x => x.id), get: (/** @type {string} */ id) => by.get(id), of, fields, grown, bySection };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88SubTypes;
})(typeof window !== 'undefined' ? window : globalThis);
