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
//   3. its command in ui/os/app/notes.js and its words in ui/repl-engine.js subCmd
//   4. a native test that the engine plays what notes() says, and section 19.x of docs/machine/song.md
// Defines window.S88SubTypes.
(function (root) {
'use strict';
const L = () => root.S88SubLife || require('./sub-life.js');
const A = () => root.S88Automata || require('../music/automata.js');
/** @type {any[]} */
const LIST = [
  { id: 'NOTES', name: 'NOTES', tip: 'Variants you write, played in turn',
    enter: (/** @type {any} */ x) => x.plain() }, // (no lines and groups)
  { id: 'LINKS', name: 'LINKS', tip: 'Variants, and lines and groups that let some notes decide which others play' }, // (kept by the notes themselves: S.note, S.subVar)
  { id: 'LIFE', name: 'LIFE', tip: 'Cells that live by a rule, one generation each time round', own: true, dock: 'sub-life', over: 'sub-life-grid', field: 'life',
    schema: (/** @type {any} */ b) => b.obj({ rule: b.str(40, 'B3/S23'), seed: b.int(0, 999999, 1), fill: b.int(0, 100, 30), cells: b.arr(b.int(0, 16777215, 0), 0, 4096), wrap: b.bit(1), end: b.oneOf(['AGAIN', 'NEW', 'HOLD'], 'AGAIN'),
      every: b.int(1, 16, 1), step: b.int(1, 16, 1), keys: b.oneOf(['SCALE', 'FIVE', 'ALL'], 'SCALE'), most: b.int(1, 16, 4), join: b.bit(1), v: b.int(1, 127, 100), flat: b.bit(0), fresh: b.bit(0) }, { req: ['rule'] }),
    enter: (/** @type {any} */ x) => { // its notes are the first picture; they wait in the shown variant for the way back
      const ops = x.putAway(); if (x.u.life) return ops;
      const drum = x.drum ? { join: 0 } : {}, g = L().grid(x.s, x.drum, { ...x.u, life: { keys: 'FIVE' } }, x.s.tracks[x.t]);
      const life = x.notes.length ? { rule: 'B1357/S1357', cells: L().cellsFrom(x.s, x.drum, x.u, x.notes, false, x.s.tracks[x.t]) } : { rule: 'B3/S23', keys: 'FIVE', cells: A().shape('gliders', g.rows, g.cols, 'B3/S23') };
      return ops.concat(x.set('life', L().change({}, { ...life, ...drum })));
    },
    leave: (/** @type {any} */ x) => x.takeOut(),
    notes: (/** @type {any} */ s, /** @type {boolean} */ drum, /** @type {any} */ u, /** @type {number} */ plays, /** @type {any} */ tr) => L().notesOf(s, drum, u, L().pictureAt(u, plays), tr) },
];
const by = new Map(LIST.map(x => [x.id, x]));
const of = (/** @type {any} */ u) => by.get((u && u.type) || 'NOTES') || LIST[0];
/** the SUB's fields for the schema @param {any} b its builders */
const fields = b => Object.assign({ type: b.oneOf(LIST.map(x => x.id), 'NOTES') }, ...LIST.filter(x => x.field).map(x => ({ [x.field]: x.schema(b) })));
/** a pattern with a SUB that makes its own notes, as section sec plays it: the notes of each time round, n of them at most;
 * null for any other pattern (for the timeline's clips and the MIDI as written) */
function grown(/** @type {any} */ s, /** @type {number} */ t, /** @type {any} */ pat, /** @type {number} */ sec, n = 64) {
  const own = ((pat && pat.subs) || []).filter((/** @type {any} */ u) => of(u).own); if (!own.length) return null;
  const tr=s.tracks[t], x=s.sections[sec], before=root.S88Edits.playsBefore(s,t,sec);
  const size=Math.max(1,pat.len||16)*root.S88._internal.DIV_STEPS[tr.div??1];
  const start=tr.clock==='FREE' ? root.S88Edits.sectionStart(s,sec)*16 : 0;
  const first=Math.floor(start/size+1e-9), end=start+(x.bars||4)*(x.repeat||1)*16;
  const rounds=Math.min(n,Math.ceil(end/size-1e-9)-first);
  // Readers index by pattern pass. A FREE clock can enter the section
  // partway through a pass, with a generation already in progress.
  const turns=[];
  for (let pass=first;pass<first+rounds;pass++)
    turns[pass%rounds]=pat.notes.concat(...own.map((/** @type {Sub} */ u)=>of(u).notes(s,tr.mode===3,u,before+pass,tr)));
  return turns;
}
// A worker has no SUB generators. Give it the same turns the page reads,
// only for tracks with generators. Stored keys come first on each turn.
const generations=new WeakMap();
function bySection(/** @type {Song} */ s) {
  if (generations.has(s)) return generations.get(s);
  const rows=s.tracks.map((tr,t)=>{
    if (!tr.patterns?.some(p=>p.subs?.some(u=>of(u).own))) return null;
    return s.sections.map(({scene},k)=>{
      const sc=s.scenes.find(q=>q.id===scene);
      return sc ? grown(s,t,tr.patterns[sc.pats[t]],k) : null;
    });
  });
  const result=rows.some(Boolean)?rows:null;
  generations.set(s,result);
  return result;
}
root.S88SubTypes = { LIST, ids: LIST.map(x => x.id), get: (/** @type {string} */ id) => by.get(id), of, fields, grown, bySection };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88SubTypes;
})(typeof window !== 'undefined' ? window : globalThis);
