// The DAW page's note editor (docs/DAW.md): a toolbar, the notes or the drum grid, and how loud each one is under it, on the same
// steps. Nothing here changes the song: every press ends in a named command (run, below), so a script, a test or a macro can do
// what a hand does. The commands are ui/os/app/notes.js and note-make.js. What a press does is ui/daw-note-hands.js, the menu of a
// note ui/daw-note-menu.js, Step and the keys ui/daw-note-record.js. ui/daw-writing.js has what is behind the bar's menus, and what
// opens beside the notes: Transforms, Rules and SUB, with a lane of its own under the notes when it has one. The notes sung in a recording open here too:
// ui/daw-sung.js draws them and moves them, and all the rest is the same. Defines window.S88DawNotes.
/* global window, document, requestAnimationFrame, performance, devicePixelRatio */
(function () {
'use strict';
const msg = window.S88L10n.t;
const musicLabels = window.S88MusicLabels;
const toolName = {
  Pointer: () => msg('notes-pointer'),
  Pencil: () => msg('notes-pencil'),
  Brush: () => msg('notes-brush'),
  Line: () => msg('notes-line'),
  Eraser: () => msg('notes-eraser'),
  Scissors: () => msg('notes-scissors'),
  Glue: () => msg('notes-glue'),
  Loudness: () => msg('notes-loudness'),
};
const M = window.S88, A = window.S88App, C = window.S88C, E = window.S88Edits, P = window.S88Plain, { h, icon, slider, menu, choice } = P;
const MAC = /Mac|iP(hone|ad|od)/.test(navigator.platform || '');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), S = () => M.song, R = () => A.U.roll, BLACK = [1, 3, 6, 8, 10];
const noteTxt = (n, tr) => musicLabels ? musicLabels.noteName(n, false, tr) : M.noteName(n);
Object.assign(P.ICONS, {
  minus: 'M5 12h14', fillwin: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  tpointer: { lines: 'M6 3l12 10h-6.500l3.500 7-2.500 1.200-3.500-7L6 18z' }, tpencil: { lines: 'M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500' },
  tline: { lines: 'M3 18l6-9 5 5 7-9M9 9h.01M14 14h.01' }, tbrush: { lines: 'M20 4l-9.500 9.500M8 12.500l3.500 3.500M8.500 13c-3 0-3.500 2.500-3.500 4 0 1.500-1 2.500-2 3 4 .8 8.500 0 8.500-4.500' }, teraser: { lines: 'M4 15L14 5l6 6-9 9H8zM9 10l6 6M11 20h9' },
  ntime: { lines: 'M12 4a8 8 0 1 0 .1 0zM12 7.500V12l3.500 2' }, npitch: { lines: 'M9 18.500a2.500 2 0 1 1-.1-1.500V5l9-2v12.500a2.500 2 0 1 1-.1-1' }, nloud: { lines: 'M4 9.500v5h4l5 4v-13l-5 4zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11' }, nview: { lines: 'M2.500 12C6 6 18 6 21.500 12 18 18 6 18 2.500 12zM12 9.500a2.500 2.500 0 1 0 .1 0z' },
  tscissors: { lines: 'M7 3.500l10 13M17 3.500l-10 13M6 16a2.500 2.500 0 1 0 .1 0zM18 16a2.500 2.500 0 1 0 .1 0z' }, tglue: { lines: 'M2.500 9h7v6h-7zM14.500 9h7v6h-7zM9.500 12h5M12 5v3M12 16v3' }, tloud: { lines: 'M5 20v-5M10 20V9M15 20V4M20 20v-9' },
});
// the tools, in the order of their number keys: [name, its command, the roll.tool it sets, what it does to notes, to drums]
const TOOLS = [
  ['Pointer', 'roll.select', 1,
    () => msg('notes-pointer-help'), () => msg('notes-pointer-drums')],
  ['Pencil', 'roll.draw', 0,
    () => msg('notes-pencil-help'), () => msg('notes-pencil-drums')],
  ['Brush', 'roll.brush', 3,
    () => msg('notes-brush-help'), () => msg('notes-brush-drums')],
  ['Line', 'roll.line', 8,
    () => msg('notes-line-help'), null],
  ['Eraser', 'roll.eraser', 4,
    () => msg('notes-eraser-help'), () => msg('notes-eraser-drums')],
  ['Scissors', 'roll.scissors', 5,
    () => msg('notes-scissors-help'), null],
  ['Glue', 'roll.glue', 6,
    () => msg('notes-glue-help'), null],
  ['Loudness', 'roll.loudness', 7,
    () => msg('notes-loudness-help'), () => msg('notes-loudness-drums')],
];

/** the number that takes up each: 1 for the first */
const NUMBER = ['Pointer', 'Pencil', 'Brush', 'Eraser', 'Scissors', 'Glue', 'Loudness', 'Line'];

/** the tools that work on the notes found in a recording, and what each does there */
const SUNG = {
  Pointer: () => msg('sung-pointer-help'), Eraser: () => msg('sung-eraser-help'), Scissors: () => msg('sung-scissors-help'),
  Glue: () => msg('sung-glue-help'), Loudness: () => msg('sung-loudness-help'),
};

window.S88DawNotes = g => {
/** how wide the column of a kit's names is: the longest is whole on one line. A narrow window has it on two (.roll.two) */
let pen = null;
function namesWide(names) {
  pen ||= document.createElement('canvas').getContext('2d');
  pen.font = '600 13px ' + getComputedStyle(document.body).fontFamily;
  return Math.min(innerWidth < 600 ? 128 : 220, Math.max(128, ...names.map(n => Math.ceil(pen.measureText(n).width) + 66)));
}
const { U, nice, color, say, paint, heard, playing, homeNote, padsOf, patAt, perBar, secName, secStart, secBars, sized } = g;
let place = null;
const argsAt = (id, args, from) => from != null && C.get(id)?.args?.heardAt ? { ...args, heardAt: from } : args || {};
const current = () => live?.t === U.t && live.k === U.k && live.e.isConnected ? live.from : undefined;
let live = null; const seen = {};
/** what each open editor does before the page is made again (daw.js keep): a scroll is told of a frame late, and its place must not be lost */
const leaving = new Set();
/** how each pattern was first seen, before a hand moved it */ const homes = {};
/** the view of the notes in front, and what an address asks of the next one to be made */ let front1 = null, wish = null;
/** what a piece for two hands stands on, and writing in words: each is made when a piece has two hands, or Write is pressed (ui/daw-note-base.js, ui/daw-note-write.js) */
let base0 = null, write0 = null; const baseOf = window.S88DawNoteBase && (() => base0 ||= window.S88DawNoteBase(g)), writeOf = window.S88DawNoteWrite && (() => write0 ||= window.S88DawNoteWrite(g));
P.ICONS.writeline = { lines: 'M4 6h9M4 12h6M4 18h4M20 6.500l-7.500 7.500-1 4 4-1L23 9.500z' };
// Install step input and pointer gestures once, when a note grid first needs them.
let recordOf, handsOf;
const menuOf = (...a) => window.S88DawNoteMenu(g)(...a); // (ui/daw-note-record.js, ui/daw-note-menu.js)
let under = null; const wordsUnder = () => under || (window.S88DawWords && (under = window.S88DawWords(g)));
let voice = null; const sungs = () => voice || (window.S88DawSung && (voice = window.S88DawSung(g))); // (ui/daw-sung.js: the notes of a track of recordings)
/** the commands work on the pattern in front: this says which that is */
const aim = () => { const p = patAt(U.k, U.t), at = A.U; at.track = U.t; at.page = 'notes'; if (p >= 0 && !(R().editCell && R().editCell.k === U.k && R().editCell.t === U.t && R().editCell.p === p)) R().editCell = { k: U.k, t: U.t, p, existing: true }; return p; };
/** every change goes through here */
const run0 = (id, args, merge, label, trial, from = current()) => { aim(); return C.exec(id, argsAt(id, args, from), { ...(merge && { merge }), ...(label && { label }), ...(trial && { trial }) }); };
let more = null; const writing = () => more || (window.S88DawWriting && (more = window.S88DawWriting(g))); // (ui/daw-writing.js: a page without it has no More)
const chosen = () => { const p = aim(); return R().selKey === U.t + ':' + p ? R().sel : []; };
Object.defineProperty(U, 'sel', { get: chosen, set: l => { const p = patAt(U.k, U.t); R().sel = l; R().selKey = U.t + ':' + p; }, configurable: true });
const toolNow = (drum, sung) => { const v = R().tool; if (sung) return [4, 5, 6, 7].includes(v) ? v : 1; return TOOLS.some(x => x[2] === v && x[drum ? 4 : 3]) ? v : 0; };

const Kit = window.S88DawNoteDrums; // (ui/daw-note-drums.js: the sizes, the menu of a row, the lane of loudness)
/** where a timeline's hits fall over a drum pattern, in its own steps: { at, len }, or null @param {any} tr @param {any} r */
const guideOf = (tr, r) => { if (!r) return null; const W = window.S88World, each = 16 / perBar(tr), one = (r.triple ? 4 / 3 : r.step || 1) / each, at = W.line(r, W.rows(r)[0]).map(s => s * one), all = r.pulses * one; return at.every(Number.isInteger) && Number.isInteger(all) ? { at: new Set(at), len: all } : null; };
/** a cycle of the theory shelf in a track's own steps: how many there are, how many a beat is, and the words of its strokes. null:
 * the bar is the grid's own */
const cycleOf = (tr, r) => { if (!r) return null; const each = 16 / perBar(tr), one = (r.triple ? 4 / 3 : r.step || 1) / each, steps = r.pulses * one, gcd = (a, b) => b ? gcd(b, a % b) : a; if (!Number.isInteger(steps) || !Number.isInteger(one) || steps > 256) return null;
  const words = r.strokes ? window.S88World.pulsesOf(r.strokes).map(w => w.map(x => x === '-' ? '' : x).join('')) : null; return { steps, one, beat: r.step === 1 ? r.groups.reduce(gcd) * one : one, words, parts: window.S88World.marks({ ...r, ends: false }).map(m => m.pulse * one) }; };

// The dock can paint before the roll. Both read the same fixed song position.
function position(k, t, len) {
  const requested = wish && window.S88SurfaceWhere.ranged(wish.split(',')[0]);
  if (!place || place.k !== k || place.t !== t || place.mark !== U.mark || requested)
    place = { k, t, mark: U.mark, bar: requested?.from ?? (U.mark?.t === t ? U.mark.at : undefined) };
  return window.S88Heard.pass(S(), S().tracks[t], len, k, place.bar);
}
function showBar(from) {
  place = { k: U.k, t: U.t, mark: U.mark, bar: from / 16 };
  paint();
}

/** the editor, for a part's pattern of a sound (the ones in front, if not said), put into an element */
function notes(body, k0 = U.k, t0 = U.t) {
  front1 = null;
  const k = k0, t = t0, tr = S().tracks[t], pi = patAt(k, t), host = !!U.host;
  /** a command, on this pattern. On a page with several open it comes to the front first */
  const front = () => { U.k = k; U.t = t; }, run = (id, args, merge, label, trial) => { front(); return run0(id, args, merge, label, trial, heardAt); }, can = (id, args) => { const was = [U.k, U.t]; front(); aim(); const r = C.can(id, argsAt(id, args, heardAt)); if (host) { [U.k, U.t] = was; aim(); } return r; };
  if(tr?.mode===4 && !tr.free && tr.clips?.length) {
    if(g.U.tuneClip!==t) { window.S88DawClips.editor(body,g,t); return; }
    body.append(h('button',{class:'pl-b',onclick:()=>{delete g.U.tuneClip;g.paint();}},msg('notes-wave')));
  }
  const sung = tr.mode === 4 && sungs() ? sungs().part(body, t) : null; // (what is different about the notes of a recording; null, and there is something to read there)
  if (tr.mode === 4 && !sung) return;
  if (pi < 0 && !sung) return body.append(h('div', { class: 'none' }, msg('notes-doesn-t-play-in', { name: nice(tr.name), part: secName(k) }), h('br'), h('button', { type: 'button', class: 'pl-b', onclick: e => g.addHere(e.currentTarget, k, t) }, icon('plus', 15), msg('notes-add-notes-here'))));
  if (!host) aim();
  const raw = sung ? sung.pat : () => (M.txPlayed?.(S()) || S()).tracks[t].patterns[pi], H = window.S88Heard;
  const pass = sung ? { from: 0 } : position(k, t, raw().len);
  const pitch = H.view(S(), tr, pass.from), heardAt = pitch.on ? pass.from : undefined;
  const pat = () => pitch.pattern(raw()), p = pat(), drum = tr.mode === 3, // (a bar and a beat are the song's metre's, where the track's steps can say it)
    metre = window.S88Piece.metre(S()), inSteps = n => n * perBar(tr) / 16, told = !sung && Number.isInteger(inSteps(metre.bar)) && Number.isInteger(inSteps(metre.beat)),
    beatSteps = sung ? 4 : told ? inSteps(metre.beat) : perBar(tr) / 4, world = window.S88World ? window.S88World.now(S()) : {}, cyc = sung ? null : cycleOf(tr, world.rhythm), guide = drum && window.S88World ? guideOf(tr, window.S88World.inSong(S(), S().theory?.guide)) : null, spb = cyc ? cyc.steps : told ? inSteps(metre.bar) : beatSteps * 4, names = drum ? padsOf(tr) : null, col = color(t), fold = R().fold | 0, tool = () => toolNow(drum, !!sung), sel = sung ? sung.sel : () => R().selKey === t + ':' + pi ? R().sel : [], pick = sung ? sung.pick : idxs => run('sel.set', { idxs });
  if (drum) U.pad = clamp(U.pad, 0, names.length - 1);
  // (a tuning whose octave is not twelve keys has rows of its own: docs/TUNING-OCTAVES.md)
  const tuned = drum ? null : M.octave(S(), tr), sc = !drum && !sung && !tuned ? world.scale : null, inKey = n => sc ? window.S88World.say(sc, n - (S().key || 0)).in : M.inScale(n, S(), tr); // (C1 to C7, or whole octaves past them: a new note doesn't move the rows)
  // the rows, top to bottom: every one, the key's, or those with notes
  // the other hand, where two tracks play one instrument: its notes are seen here too, and a press on one brings it to the front
  const duet = drum || sung ? null : window.S88Piece.hands(S(), t), t2 = duet && duet.left >= 0 ? (duet.left === t ? duet.right : duet.left) : -1, pi2 = t2 >= 0 ? patAt(k, t2) : -1;
  const second = pi2 >= 0 && perBar(S().tracks[t2]) === perBar(tr) && H.view(S(), S().tracks[t2], pass.from);
  const other = () => {
    if (!second) return [];
    const peer = S().tracks[t2].patterns[pi2];
    if (peer.len === p.len) return second.pattern(peer).notes;
    // A shorter hand can go round twice while the other plays once.
    const offset = Math.round((pass.from - secStart(k) * 16) * perBar(tr) / 16) % peer.len;
    const out = [];
    for (let a = -offset; a < p.len; a += peer.len)
      for (const q of peer.notes) if (q.s + a >= 0 && q.s + a < p.len) out.push(second.read({ ...q, s: q.s + a }));
    return out;
  };
  const kept = window.S88DawNoteSpace.rowsOf({ notes: p.notes, other: other(), drum, pads: names?.length, fold, pad: U.pad, inKey, keys: tuned }), { used, lo, hi } = kept; let { rows } = kept;
  const rowOf = n => rows.indexOf(n), len = n => drum ? E.padLength(pat(), n) : pat().len, grid = E.gridLength(p, drum), snap = () => +R().snap || 0, RULE = 20, CHORDS = t2 >= 0 && baseOf ? baseOf().high() : 0, TOP = RULE + CHORDS;
  // the lock (ui/os/doc/lock.js): what a key is drawn to at a step, and the rows that are its lines, for as long as they are
  const L = window.S88Lock, lockOf = L.of(tr), of16 = pitch.step, lockAt = (q, n) => A.lock.row(S(), t, of16(clamp(Math.round(q), 0, grid - 1)), n);
  // Convert once from song time to pattern steps, including the phase
  // of this occurrence and the finest offset the pattern can store.
  const rhythm = !sung && R().rhythm && lockOf.rhythm;
  const attackGrid = rhythm ? window.S88Rhythm.beats(rhythm,of16(0),of16(grid))
    .map(z=>({s:Math.round(inSteps(z.at-of16(0))*100)/100,weight:z.weight})).filter(z=>z.s<grid) : null;
  const keyboard = pitch.on ? { ...tr, follow: 'OFF' } : tr;
  const spansOf = () => drum || sung || ['free', 'semi', 'key'].includes(lockOf.to) ? [] : L.spans(S(), tr, lockOf, of16(0), of16(grid)).map(q => { const to16 = v => (v - of16(0)) * perBar(tr) / 16;
    return { from: to16(q.from), to: to16(q.to), on: new Set(q.lines.flatMap(z => { const w = L.write(S(), keyboard, q.from, z.c); return w && Math.abs(w.off) < 51 ? [w.n] : []; })) }; });
  const lines = spansOf(); if (fold === 2 && lines.length) rows = rows.filter(n => used.has(n) || lines.some(q => q.on.has(n)));
  let RH = drum ? 30 : 15, W = 600;
  // cyclic meter & microtonal tuning metadata for this track
  const mi = musicLabels && musicLabels.meterInfo ? musicLabels.meterInfo(cyc ? { ...S().meter, signs: window.S88World.marks(world.rhythm).map(m => m.sign), ends: world.rhythm.ends } : S().meter, spb) : { unmetered: false, groups: [], accents: [], label: '' };
  const activeTuning = tr.tuning || S().tuning || null;
  const labelOf = (/** @type {number} */ n) => (!drum && activeTuning && musicLabels && musicLabels.microtonalLabel) ? musicLabels.microtonalLabel(n, activeTuning, S().key || 0) : null;
  const labels = new Map(rows.map((/** @type {number} */ n) => [n, labelOf(n)]));
  const microOf = (/** @type {number} */ n) => labels.get(n);
  const hasMicro = !drum && !!labelOf(61);
  // Use the sounding tuning for cents. A scale degree can have a different
  // name and offset from the tuning chosen independently for this track.
  const keyName = M.NOTE_NAMES[S().key || 0];
  const scaleName = sc?.name || S().scale;
  const pitchName = [keyName, scaleName, activeTuning?.name !== scaleName && activeTuning?.name].filter(Boolean).join(' ');
  const pitchRows = drum || sung ? null : h('button', { type: 'button', class: 'nec nepitch', 'data-k': 'ne:pitches',
    'aria-pressed': String(fold === 1), title: pitchName + ' · ' + msg(fold === 1 ? 'notes-all' : 'notes-in-key'),
    onclick: () => { run('roll.fold', { value: fold === 1 ? 0 : 1 }); paint(); } },
    icon(fold === 1 ? 'noteRowsScale' : 'noteRowsAll', 14), h('span', null, pitchName));
  /** what the scale of the shelf calls a key, and which way it goes there: an arrow where it is only on the way up, or down */
  const inScale = n => { if (!sc) return null; const q = window.S88World.say(sc, n - (S().key || 0)); if (!q.in) return null; return { name: q.name, way: q.up && !q.down ? '\u2191' : q.down && !q.up ? '\u2193' : '', rest: q.rest || q.king, off: q.off }; };
  // what More has to know of the editor, and the lane it puts under the notes
  const w88 = sung ? null : writing(), ctx = { k, t, pi, pat, raw, pitch, heardAt, lock: lockAt, drum, spb, grid, names, col, tr, rows, sel, run, can, front, hear: n => hear(n), x: s => x(s), sw: () => sw(), RH: () => RH, rowOf, where: e => where(e), drag: (...a) => drag(...a), redraw: () => draw(), beat: cyc ? cyc.one : beatSteps, words: !!(!drum && window.S88DawWords), alive: () => cv.isConnected, focus: () => cv.focus({ preventScroll: true }), see: (q, n) => reach(q, n), preview: l => { hands.preview(l); draw(); } }, step = sung ? null : (recordOf ??= window.S88DawNoteRecord?.(g)), low = w88 && w88.low(ctx), LOUD = sung ? 0 : low ? low.H : step?.open() ? 0 : 58, KW = drum ? namesWide(names) : hasMicro || sc ? 108 : sung ? 54 : low ? 76 : 90;
  // the words that are sung stand under the notes, on a line of their own (ui/daw-words.js)
  const sings = drum || sung ? null : wordsUnder()?.({ k, t, pi, tr, pat, col, sel, run, KW, x: s => x(s), sw: () => sw(), redraw: () => draw(), get roll() { return roll; },
    row: n => { const y = rows.indexOf(n) * RH, room = roll.clientHeight - TOP - FOOT; if (y >= 0 && (y < roll.scrollTop || y + RH > roll.scrollTop + room)) roll.scrollTop = y + RH / 2 - room / 2; } }), FOOT = LOUD + (sings ? sings.H : 0);
  // the lane under the notes shows one value of each: its heading says which, and what the chosen note has, and changes it. So a
  // note that is chosen needs no box of its own, and nothing moves or is covered when one is
  const what = sung ? 'v' : R().under in Kit.LANES ? R().under : 'v', LANE = { v: msg('notes-loudness'), p: msg('notes-chance'), r: msg('notes-repeats') };
  const says = n => { const v = Kit.valueOf(n, what); return what === 'p' ? window.S88Units.percent(v) : what === 'r' ? '\u00d7' + v : String(v); };
  const small1 = h('small'), under = h('button', { type: 'button', class: 'nec nelh', 'data-k': 'notes:under', 'aria-haspopup': 'menu', title: msg('notes-lane-about'),
    onclick: e => pop(e.currentTarget, 'under', Object.entries(LANE).map(([value, label]) => ({ label, on: value === what, go: () => { run('roll.under', { value }); paint(); } }))) }, h('b', null, LANE[what]), h('span', { class: 'nelv' }, small1, h('i', { class: 'chev' })));
  const readout = () => { const l = sel().map(i => pat().notes[i]).filter(Boolean), v = [...new Set(l.map(says))]; small1.textContent = v.length > 1 ? says(l.reduce((a, b) => (Kit.valueOf(a, what) < Kit.valueOf(b, what) ? a : b))) + '\u2013' + says(l.reduce((a, b) => (Kit.valueOf(a, what) > Kit.valueOf(b, what) ? a : b))) : v[0] || (drum ? names[U.pad] : ''); };
  // (each is as large as its notes, with a canvas in it no larger than what is seen of it, so any zoom costs the same)
  const pane = at => h('div', at, h('canvas')), cv = pane({ class: 'neg', tabindex: 0, role: 'application', 'data-k': 'roll', 'aria-label': sung ? msg('sung-grid-help', { name: sung.name }) : msg('notes-grid-help', { grid: (drum ? msg('notes-drum-grid') : msg('notes-notes')) }) }), ruler = pane({ class: 'ner' }), loud = pane({ class: 'nel', 'data-k': 'loud', 'aria-label': low ? msg('notes-a-value-for-each-cell-drag', { name: low.name }) : msg('notes-a-value-for-each-note', { name: LANE[what] }) }), heads = h('div', { class: 'neh' });
  const roll = h('div', { class: 'roll ne' + (sung ? ' sung' : LOUD ? '' : ' still'), 'data-scroll': 'roll' + t, style: { '--kw': KW + 'px', '--low': LOUD + 'px' } }, h('div', { class: 'nei' }, pitchRows || h('span', { class: 'nec' }), ruler, heads, cv, sings && [sings.head, sings.el], low ? h('span', { class: 'nec nelh low' }, h('b', null, low.name), low.note && h('small', null, low.note)) : under, loud, h('i', { class: 'nep' })));
  const from0 = sung ? sung.s0 / spb : pass.different && !cyc ? pass.first - 1 : 0;
  const at = n => n.s + (n.o || 0) / 100, x = s => s * W / grid, sw = () => W / grid, wide = n => drum ? 1 : n.l, y = n => rowOf(n) * RH;

  // ---- drawing
  const space = window.S88DawNoteSpace({ pat, drum, grid, rows: () => rows, sw: () => sw(), RH: () => RH, sel, run, hear: (n, v) => hear(n, v), draw: () => draw() });
  const view = { rows, sw: () => sw(), x: q => x(q), get RH() { return RH; } };
  let drawn = null;
  const seenNow = HT => { const a = clamp(roll.scrollLeft, 0, W), b = clamp(roll.scrollTop, 0, HT); return [a, Math.min(W, a + roll.clientWidth), b, Math.min(HT, b + roll.clientHeight)]; };
  /** the part of a pane that is seen, and some round it, to draw on as if it were all there */
  /** the chords stand under the bars' numbers, and go along with them. Made again only when the grid is another size: a press on one is not lost */
  let chordsAt = 0;
  const chorded = () => {
    if (!CHORDS) return;
    ruler.style.height = TOP + 'px';
    if (chordsAt === sw()) return;
    chordsAt = sw(); ruler.querySelector('.nech')?.remove();
    const l = baseOf().row({ from: pass.from / metre.bar, heardAt, grid, spb, x });
    if (l) { ruler.style.setProperty('--nech', CHORDS + 'px'); ruler.append(l); }
  };
  const on2 = (el, ht) => { const [a, b, u, v] = seenNow(rows.length * RH), x0 = Math.floor(Math.max(0, a - 200)), x1 = Math.ceil(Math.min(W, b + 200)), y0 = el === cv ? Math.floor(Math.max(0, u - 200)) : 0, y1 = el === cv ? Math.ceil(Math.min(ht, v + 200)) : ht, q = el.firstChild;
    el.style.width = W + 'px'; el.style.height = ht + 'px'; const c = sized(q, Math.max(1, x1 - x0), Math.max(1, y1 - y0)); q.style.left = x0 + 'px'; q.style.top = y0 + 'px'; c.translate(-x0, -y0); if (el === cv) drawn = [x0, x1, y0, y1]; return c; };
  /** the grid is scrolled until a step is seen, and a pitch */
  const reach = (q, n) => {
    if (!roll.isConnected) return;
    const r = n == null ? -1 : rowOf(n), high = roll.clientHeight - TOP - FOOT;
    if (r >= 0 && (r * RH < roll.scrollTop || (r + 1) * RH > roll.scrollTop + high)) roll.scrollTop = (r + 0.5) * RH - high / 2;
    const a = x(q), room = roll.clientWidth - KW;
    if (a < roll.scrollLeft + 12) roll.scrollLeft = Math.max(0, a - room / 3); else if (a + sw() * 2 > roll.scrollLeft + room) roll.scrollLeft = a - room * 2 / 3;
  };
  /** what a press here would write, or cut: an outline, with nothing in the song */
  const ghostly = (c, l) => {
    if (!l) return;
    c.save(); c.strokeStyle = '#1c1e21'; c.lineWidth = 1.5; c.setLineDash([4, 3]);
    if (l.cut != null) { const Y = rowOf(l.n) * RH; c.lineWidth = 2; c.beginPath(); c.moveTo(x(l.cut), Y - 3); c.lineTo(x(l.cut), Y + RH + 3); c.stroke(); }
    for (const n of l.notes || []) { const r = rowOf(n.n); if (r < 0) continue; const w = Math.max(5, wide(n) * sw() - 3); c.beginPath(); c.roundRect(x(at(n)) + 1.5, r * RH + 2, w, RH - 4, Math.min(5, w / 3)); c.fillStyle = `color-mix(in srgb, ${col} 26%, transparent)`; c.fill(); c.stroke(); }
    c.restore();
  };
  const draw = () => {
    const q = pat(); if (!q || !cv.isConnected) return; const mine = hands?.now(), on = mine ? mine.on : new Set(sel()), put = mine ? mine.notes : q.notes, HT = rows.length * RH, c = on2(cv, HT), beat = cyc ? cyc.beat : beatSteps;
    // (what is not on the piece of the grid that is drawn costs nothing)
    const [x0, x1, y0, y1] = drawn, beside = (X, w) => X + w < x0 - 4 || X > x1 + 4, above = (Y, H) => Y + H < y0 - 4 || Y > y1 + 4;
    rows.forEach((n, r) => {
      if (above(r * RH, RH)) return;
      if (!drum) { c.fillStyle = microOf(n)?.offset && inKey(n) ? '#ddf4f2' : inKey(n) ? '#fff' : '#e5e9ed'; c.fillRect(0, r * RH, W, RH); for (const q of lines) { c.fillStyle = q.on.has(n) ? `color-mix(in srgb, ${col} 15%, #fff)` : '#edf0f0'; c.fillRect(x(q.from), r * RH, x(q.to) - x(q.from), RH); } if (!lines.length && (tuned ? (n - tuned.key) % tuned.per === 0 : n % 12 === (S().key || 0))) { c.fillStyle = `color-mix(in srgb, ${col} 9%, #fff)`; c.fillRect(0, r * RH, W, RH); } return; }
      c.fillStyle = n === U.pad ? `color-mix(in srgb, ${col} 12%, #fff)` : '#fff'; c.fillRect(0, r * RH, W, RH);
      for (let s = 0; s < len(n); ++s) { if (beside(x(s), sw())) continue; c.fillStyle = (cyc ? cyc.parts.findLastIndex(a => a <= s % spb) + (cyc.parts.length % 2 ? Math.floor(s / spb) : 0) : Math.floor(s / beat)) % 2 ? '#eff2f2' : '#e2e7e7'; c.beginPath(); c.roundRect(x(s) + 1.5, r * RH + 2, sw() - 3, RH - 4, Math.min(5, sw() / 4)); c.fill();
        if (guide && guide.at.has(s % guide.len)) { c.fillStyle = 'rgba(53, 102, 191, .22)'; c.fill(); c.fillStyle = '#3566bf'; c.beginPath(); c.arc(x(s) + sw() / 2, r * RH + RH / 2, Math.min(3, sw() / 5), 0, Math.PI * 2); c.fill(); } }
    });
    if (mi.unmetered) {
      c.save(); c.setLineDash([3, 4]); c.strokeStyle = '#d3d8d8'; c.lineWidth = 1;
      for (let i = beat; i < grid; i += beat) { c.beginPath(); c.moveTo(x(i) + 0.5, 0); c.lineTo(x(i) + 0.5, HT); c.stroke(); }
      c.restore();
    } else {
      for (let i = 0; i <= grid; ++i) { const bar = i % spb === 0, bt = i % beat === 0; if (drum && !bar && !bt) continue; c.fillStyle = bar ? '#9aa1a2' : bt ? '#cdd3d3' : '#eceeee'; c.fillRect(Math.min(x(i), W - 1), 0, 1, HT); }
      if (mi.groups && mi.groups.length) {
        for (let b0 = 0; b0 < grid; b0 += spb) {
          for (const ac of mi.accents) {
            const px = Math.min(x(b0 + ac.step), W - 1);
            c.save();
            if (ac.kind === 'sam') { c.fillStyle = '#1c1e21'; c.globalAlpha = 0.52; c.fillRect(px, 0, 2, HT); }
            else if (ac.kind === 'khali') { c.setLineDash([4, 3]); c.strokeStyle = '#6c767a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px + 0.5, 0); c.lineTo(px + 0.5, HT); c.stroke(); }
            else { c.fillStyle = col; c.globalAlpha = 0.42; c.fillRect(px, 0, 1.5, HT); }
            c.restore();
          }
        }
      }
    }
    if(attackGrid) for(const z of attackGrid) {
      c.fillStyle=col; c.globalAlpha=z.weight>1?.75:.45;
      c.fillRect(x(z.s),0,z.weight>1?2:1,HT);
      c.globalAlpha=1;
    }
    if (w88) { w88.under(ctx, c); c.globalAlpha = w88.faint(ctx) ? 0.35 : 1; }
    if (sc && window.S88TheoryPhrases) {
      const middle = rows[Math.floor((roll.scrollTop + roll.clientHeight / 2) / RH)];
      window.S88TheoryPhrases.under(c, { scale: sc, key: S().key || 0, x, sw: sw(), rowOf, rowH: RH, steps: grid, bar: spb, notes: q.notes, seen: middle });
    }
    for (const n of other()) { const r = rowOf(n.n); if (r < 0) continue; const X = x(at(n)) + 1.5, w = Math.max(5, n.l * sw() - 3), Y = r * RH + 1.5, H = RH - 3; c.beginPath(); c.roundRect(X, Y, w, H, Math.min(5, w / 3)); c.fillStyle = `color-mix(in srgb, ${color(t2)} 16%, #fff)`; c.fill(); c.strokeStyle = `color-mix(in srgb, ${color(t2)} 62%, #fff)`; c.lineWidth = 1.5; c.stroke(); }
    if (sung) sung.draw(c, view, seenNow(HT)); else put.forEach((n, i) => { const r = rowOf(n.n); if (r < 0) return; if (mine.out.has(i)) c.globalAlpha = 0.22; const X = x(at(n)) + 1.5, w = Math.max(5, wide(n) * sw() - 3), Y = r * RH + (drum ? 2 : 1.5), H = RH - (drum ? 4 : 3), f = n.v / 127, k = Math.min(5, w / 3);
      if (beside(X, w) || above(Y, H)) { c.globalAlpha = 1; return; }
      c.save(); c.beginPath(); c.roundRect(X, Y, w, H, k); c.fillStyle = drum ? `color-mix(in srgb, ${col} 34%, #fff)` : `color-mix(in srgb, ${col} ${Math.round(45 + f * 55)}%, #fff)`; c.fill();
      if (drum) { c.clip(); c.fillStyle = col; c.fillRect(X, Y + H * (1 - f), w, H * f); } c.restore();
      if (n.p === 0) { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(X + 1.5, Y + 1.5, w - 3, H - 3, Math.max(0, k - 1.5)); c.fill(); if (w > 48 && H > 9) { c.fillStyle = '#555a60'; c.font = `600 ${Math.min(12, H - 1)}px "Avenir Next", system-ui, sans-serif`; c.textBaseline = 'middle'; c.fillText(msg(tr.manyVoices?.how === 'HUM' ? 'voice-note-hums' : 'voice-note-silent'), X + 6, Y + H / 2 + 0.5); } } // (it is never heard: a note under the top one, where only that is sung)
      if (n.r > 1) { c.fillStyle = '#fff'; for (let j = 1; j < n.r; ++j) c.fillRect(X + w * j / n.r - 0.5, Y, 1, H); } if (n.p < 100 && n.p) { c.fillStyle = '#fff'; c.beginPath(); c.arc(X + 6, Y + H / 2, 2, 0, 7); c.fill(); }
      if (mine.made?.has(i)) { c.save(); c.setLineDash([4, 3]); c.strokeStyle = '#1c1e21'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(X, Y, w, H, k); c.stroke(); c.restore(); }
      if (on.has(i)) { c.strokeStyle = '#1c1e21'; c.lineWidth = 2.5; c.beginPath(); c.roundRect(X, Y, w, H, k); c.stroke();
        if (!drum && w > 16) { c.fillStyle = '#1c1e21'; c.beginPath(); c.roundRect(X + w - 6, Y + 2, 4, H - 4, 2); c.fill(); } } // (its end, to take hold of)
      if (mine.out.has(i)) c.globalAlpha = 1; });
    if (!sung) { ghostly(c, hands.ghost); step?.over(c, HT); }
    c.globalAlpha = 1; if (w88) w88.over(ctx, c);
    if (space.box) { const [a, b, d, e] = space.box; c.fillStyle = 'rgba(28,30,33,.10)'; c.strokeStyle = '#1c1e21'; c.lineWidth = 1; c.fillRect(a, b, d - a, e - b); c.strokeRect(a + 0.5, b + 0.5, d - a, e - b); }
    const u = on2(ruler, RULE); u.fillStyle = '#eceeee'; u.fillRect(0, 0, W, RULE); u.font = '600 11px "Avenir Next", system-ui, sans-serif'; u.textBaseline = 'middle';
    if (mi.unmetered) {
      u.fillStyle = '#5d6569'; u.fillText(mi.label || msg('meter-free-short'), 6, RULE / 2);
    } else {
      for (let i = 0; i < grid; i += beat) { const bar = i % spb === 0; u.fillStyle = bar ? '#7d8485' : '#bcc3c3'; u.fillRect(x(i), bar ? 0 : 12, 1, RULE); if (bar || sw() * beat > (cyc ? 26 : 44)) { u.fillStyle = bar ? '#1c1e21' : '#6a7073'; u.fillText(bar ? (i === 0 && !from0 && mi.groups && mi.groups.length ? (cyc ? (cyc.words && sw() * beat > 26 ? cyc.words[0] || '1' : '1') : '1 \u00b7 ' + mi.label) : String(i / spb + 1 + from0)) : cyc && cyc.words ? cyc.words[i % spb / cyc.one] || '' : cyc ? String(i % spb / cyc.one + 1) : (Math.floor(i / spb) + 1 + from0) + '.' + (i % spb / beat + 1), x(i) + (cyc && !world.rhythm.ends && cyc.parts.includes(i % spb) ? 19 : 5), RULE / 2); } }
      if (mi.groups && mi.groups.length) {
        for (let b0 = 0; b0 < grid; b0 += spb) {
          for (const ac of mi.accents) {
            const px = x(b0 + ac.step);
            u.fillStyle = ac.kind === 'sam' ? '#1c1e21' : ac.kind === 'khali' ? '#6c767a' : col;
            u.beginPath();
            if (cyc) u.arc(world.rhythm.ends ? px + sw() * cyc.one - 9 : px + 10, RULE / 2, ac.kind === 'sam' ? 5.5 : ac.kind === 'accent' ? 3 : 4.5, 0, Math.PI * 2); else u.arc(px + 4, RULE - 4, ac.kind === 'sam' ? 2.6 : 2, 0, Math.PI * 2);
            if (ac.kind === 'khali') { u.strokeStyle = '#6c767a'; u.lineWidth = cyc ? 2 : 1.2; u.stroke(); } else u.fill();
          }
        }
      }
    }
    step?.mark(u); chorded();
    if (sung) return;
    if (sings) sings.draw(on2(sings.el, sings.H), W);
    if (!LOUD) return pinned(); readout(); const v = on2(loud, LOUD); v.fillStyle = '#f7f8f8'; v.fillRect(0, 0, W, LOUD); v.fillStyle = '#d0d5d5'; v.fillRect(0, 0, W, 1); if (low) return low.draw(v, W, LOUD); for (let i = 0; i <= grid; i += beat) { v.fillStyle = i % spb ? '#e6eaea' : '#cdd3d3'; v.fillRect(x(i), 0, 1, LOUD); }
    const under1 = Kit.mine(put, [...on], drum ? U.pad : undefined); put.forEach((n, i) => { if (rowOf(n.n) < 0 && !drum || beside(x(at(n)), 20)) return; const mine = under1(i), H = Kit.highOf(n, what) * (LOUD - 8), w = clamp(sw() - 5, 4, 14); v.globalAlpha = mine ? 1 : 0.18; v.fillStyle = col; v.beginPath(); v.roundRect(x(at(n)) + 2, LOUD - H, w, H, [3, 3, 0, 0]); v.fill(); v.globalAlpha = 1; });
    pinned();
  };
  /** how large a step and a row are: as the zoom says, or, where it has not been set, as fits */
  /** the grid, and what one opens beside it: Transforms, Rules, SUB. Nothing comes there by itself. The notes go by the room that is
   * left: all of them are fitted into it, or, at a zoom of one's own, those that are chosen stay in sight (fit, below) */
  const more = sung ? null : w88 && w88.panel(ctx), field = h('div', { class: 'nemid' }, roll);
  const measure = (px, py) => { const room = roll.clientHeight - TOP - FOOT, free = roll.clientWidth - KW, touch = matchMedia('(pointer: coarse)').matches;
    const { x: fitX, y } = Kit.fit({ drum, touch, room, free, grid, bar: spb, rows: rows.length, beside: field.clientWidth - roll.offsetWidth }), fitY = sung ? sung.rowH(room, rows) : y;
    A.rollFit = { x: fitX, y: fitY, least: free / grid };
    W = Math.max(free, grid * (px || fitX)); RH = py || fitY; roll.style.setProperty('--rh', RH + 'px'); roll.classList.toggle('big', RH >= 19); roll.classList.toggle('two', RH >= 34); cv.style.width = ruler.style.width = loud.style.width = W + 'px'; if (sings) sings.el.style.width = W + 'px'; cv.style.height = rows.length * RH + 'px'; };
  const zoomed = () => { const z = R().zoom[sung ? 'sung' : drum ? 'drum' : 'notes'] || {}; return [z.x, z.y]; }, keyNow = sung ? sung.key : [k, t, pi].join('.');
  // (what is in the middle stays there, at another size or in another place)
  const half = () => [(roll.clientWidth - KW) / 2, (roll.clientHeight - TOP - FOOT) / 2], note = () => { const [a, b] = half(); seen[keyNow] = { row: (roll.scrollTop + b) / RH, step: (roll.scrollLeft + a) / sw(), hi, fold, xs: Math.round(roll.scrollLeft / sw()), top: roll.scrollTop, left: roll.scrollLeft, y: roll.offsetTop, rh: RH, sw: sw(), ht: roll.clientHeight, wd: roll.clientWidth }; if (U.k === k && U.t === t) R().xs = seen[keyNow].xs; };
  /** Rows of another height: the note nearest to PY is what one zooms at, not the bare middle, which is often empty. Nearer, it
   * comes towards the middle of the window as far as the rows grow; further, it stays where it is. The chosen notes come first,
   * and those in the bars that are seen. [how far down it is, from the top of the rows, and where it goes] */
  const byNote = (py, top, was, now, left = roll.scrollLeft, step = sw()) => {
    const high = roll.clientHeight - TOP - FOOT, across = roll.clientWidth - KW, mid = high / 2;
    const all = pat().notes.map((n, i) => {
      const from = at(n) * step - left, to = from + wide(n) * step;
      return { own: sel().includes(i), row: rowOf(n.n), y: (rowOf(n.n) + 0.5) * was - top, off: Math.max(0, from - across, -to) };
    }).filter(n => n.row >= 0);
    if (!all.length || drum || sung) return [py, py];
    const own = all.filter(n => n.own && !n.off && n.y > 0 && n.y < high), of = own.length ? own : all, near = Math.min(...of.map(n => n.off));
    const y = of.filter(n => n.off <= near + 1).reduce((p, n) => (Math.abs(n.y - py) < Math.abs(p.y - py) ? n : p), { y: Infinity }).y;
    return [y, now > was ? mid + (y - mid) * was / now : clamp(y, Math.min(now / 2, mid), Math.max(mid, high - now / 2))];
  };
  leaving.add(function leave() {
    if (laid && !roll.isConnected) return leaving.delete(leave);
    const was = seen[keyNow];
    if (laid && was && (was.top !== roll.scrollTop || was.left !== roll.scrollLeft)) note();
  });
  /** the room has become less: the chosen notes that were in it, come back into it */
  const inSight = () => {
    const l = sel().map(i => pat().notes[i]).filter(Boolean); if (!l.length) return;
    const from = Math.min(...l.map(q => x(at(q)))), to = Math.max(...l.map(q => x(at(q) + wide(q)))), free = roll.clientWidth - KW;
    if (to > roll.scrollLeft + free) roll.scrollLeft = Math.min(from - 12, to + 12 - free);
  };
  const fit = () => {
    if (!roll.isConnected) return; const mine = U.k === k && U.t === t, xs = R().xs; measure(...zoomed()); const was = seen[keyNow], [a0, b0] = half();
    if (was && was.fold === fold) { const [hold, goes] = was.rh === RH ? [b0, b0] : byNote(b0, was.top, was.rh, RH, was.left, was.sw); roll.scrollTop = ((was.top + hold) / was.rh + (drum || fold ? 0 : hi - was.hi)) * RH - goes; if (was.rh === RH && (!sung || was.ht === roll.clientHeight)) roll.scrollTop = was.top + (drum || fold ? 0 : hi - was.hi) * RH + roll.offsetTop - was.y; /* (what comes over the grid on a phone moves no note either) */ roll.scrollLeft = mine && was.xs !== xs ? xs * sw() : was.sw === sw() ? was.left : was.step * sw() - a0; if (was.wd > roll.clientWidth + 9) inSight(); } else if (!drum) { const heard = pat().notes.filter(q => q.p !== 0).map(q => q.n), ns = heard.length ? heard : t2 >= 0 ? [] : [...used], m = ns.length || t2 >= 0 ? window.S88DawNoteSpace.middle({ notes: ns, hand: duet && (duet.left === t ? 'left' : 'right') }) : homeNote(tr); let r = rows.findIndex(n => n <= m); if (r < 0) r = rows.length / 2; roll.scrollTop = r * RH - (roll.clientHeight - TOP - FOOT) / 2; }
    body.querySelector('[data-k=zoomfit]')?.setAttribute('aria-disabled', String(isWhole()));
    if (sung) sung.reveal(roll, view, KW, TOP); if (!was) homes[keyNow] = stood(); laid = true; if (wish) grant(); draw(); note(); roll.onscroll = () => { if (!roll.isConnected) return; note(); /* (a page made again just after a scroll: this one is gone, and its place is no place) */ const [a, b, u, v] = seenNow(rows.length * RH); if (!drawn || a < drawn[0] || b > drawn[1] || u < drawn[2] || v > drawn[3]) draw(); else pinned(); };
  };

  /** in its place before anything is drawn: a frame later, and the notes would be gone for one frame each time */
  const soon = () => queueMicrotask(() => { if (roll.isConnected) fit(); else requestAnimationFrame(fit); });

  // ---- where one is in it, for the address: the bars of the song that are seen, and the pitches (ui/surface-where.js)
  let laid = false;
  const stood = () => [roll.scrollLeft, roll.scrollTop, sw(), RH], base = sung ? from0 : pass.from / 16, Where = () => window.S88SurfaceWhere;
  /** the part of the song a bar is in */
  const partAt = b => { let at = 0; S().sections.forEach((_, i) => { if (secStart(i) <= b + 0.001) at = i; }); return at; };
  function read() {
    const now = stood(), home = homes[keyNow], moved = !home || now.some((v, i) => Math.abs(v - home[i]) > (i < 2 ? 3 : 0.05));
    if (!laid || !moved && !k && !pass.index) return '';
    const from = now[0] / sw() / spb, to = Math.min(grid, (now[0] + roll.clientWidth - KW) / sw()) / spb, out = [Where().range(base + from, base + to)];
    const first = clamp(Math.round(now[1] / RH), 0, rows.length - 1), last = clamp(Math.round((now[1] + roll.clientHeight - TOP - FOOT) / RH) - 1, first, rows.length - 1);
    if (moved && !drum) out.push(Where().pitch(rows[last]) + '-' + Where().pitch(rows[first])); else if (moved && first) out.push('r' + (first + 1));
    // (a pattern can be longer than its part: then the bar does not say which part it is)
    if (!sung && partAt(base + from) !== k) out.push('p' + (k + 1));
    return out.join();
  }
  function grant() {
    const parts = wish.split(','), r = Where().ranged(parts[0]), q = parts.map(Where().pitches).find(Boolean), row = parts.map(x => /^r(\d+)$/.exec(x)).find(Boolean); wish = null; if (!r) return;
    const from = Math.max(0, r.from - base) * spb, steps = Math.max(1, Math.min(grid, (r.to - base) * spb) - from), at = n => { const i = rows.findIndex(x => x <= n); return i < 0 ? rows.length - 1 : i; };
    run('roll.zoom', { axis: 'x', to: (roll.clientWidth - KW) / steps });
    if (q && !drum) run('roll.zoom', { axis: 'y', to: (roll.clientHeight - TOP - FOOT) / (at(q.low) - at(q.high) + 1) });
    measure(...zoomed()); roll.scrollLeft = from * sw(); if (q && !drum) roll.scrollTop = at(q.high) * RH; else if (row) roll.scrollTop = (row[1] - 1) * RH;
  }
  front1 = { read, go(text) { wish = text; if (laid && roll.isConnected) {
    const range = Where().ranged(text.split(',')[0]);
    if (!sung && range && H.pass(S(), tr, p.len, k, range.from).index !== pass.index) return paint();
    grant(); draw(); note(); } } };

  // ---- the rows' names: a pad plays, and its menu fills, clears or shifts its row
  /** how loud the drum is, and the same drum from another kit: they leave the menu open, to try the next (Kit.over) */
  const rowTop = n => h('div', { class: 'drumset' }, ...Kit.over(n).map(q => q.slide ? g.drumLevel(t, n) : h('div', { class: 'nesound' }, [-1, 1].map(by => h('button', { type: 'button', class: 'pl-b', 'data-k': 'drumsound' + by, 'aria-label': msg(by < 0 ? 'notes-drum-sound-before' : 'notes-drum-sound-next'),
    onclick: e => { run(q.command, { ...q.args, by }); e.currentTarget.parentNode.querySelector('b').textContent = g.padsOf(S().tracks[t])[n]; if (!playing()) { M.start(); M.flush(); run('drum.pad', { pad: n, tap: true }); } } }, icon(by < 0 ? 'left' : 'right', 16))).toSpliced(1, 0, h('b', { 'aria-live': 'polite' }, names[n])))));
  /** @type {Record<string, string>} */
  const ROW_WORD = {
    'notes-fill-every-step': 'notes-fill-every-step', 'notes-fill-every-2-steps': 'notes-fill-every-2-steps',
    'notes-fill-every-beat': 'notes-fill-every-beat', 'notes-fill-every-2-beats': 'notes-fill-every-2-beats',
    'notes-fill-beats-2-and-4': 'notes-fill-beats-2-and-4', 'notes-fill-last-beat': 'notes-fill-last-beat',
    'notes-fill-last-2-beats': 'notes-fill-last-2-beats', 'notes-shift-a-step-earlier': 'notes-shift-a-step-earlier',
    'notes-shift-a-step-later': 'notes-shift-a-step-later', 'notes-loud-on-the-beat': 'notes-loud-on-the-beat',
    'notes-select-the-row': 'notes-select-the-row', 'notes-clear-the-row': 'notes-clear-the-row',
  };
  const rowMenu = (el, n) => menu(el, [rowTop(n), '-', ...Kit.row(n, { beat: cyc ? cyc.one : beatSteps, bar: spb, cycle: !!cyc, notes: pat().notes })
    .map(q => q === '-' ? q : { label: msg(ROW_WORD[q.word] || 'notes-clear-the-row'), bad: q.bad, off: !can(q.command, q.args), go: () => { run(q.command, q.args); paint(); } })], { label: names[n] });
  heads.append(...rows.map(n => drum ? h('div', { class: 'nerow' + (n === U.pad ? ' on' : '') }, h('button', { type: 'button', class: 'nen', 'data-k': 'row' + n, 'aria-pressed': String(n === U.pad), title: msg('notes-hear-it-and-choose-its-row'), onpointerdown: () => { M.start(); run('drum.pad', { pad: n, tap: true }); }, onclick: e => { if (!e.detail) run('drum.pad', { pad: n, tap: true }); U.pad = n; paint(); } }, icon(window.S88DrumIcons.of(tr.kit[n]), 18), h('span', null, names[n])), h('button', { type: 'button', class: 'nem', 'data-k': 'rowmenu' + n, 'aria-label': msg('notes-fill-shift-or-clear', { value: names[n] }), onclick: e => { U.pad = n; rowMenu(e.currentTarget, n); } }, icon('more', 14)))
    : (() => {
      const ws = inScale(n), ml = microOf(n), scale = inKey(n), off = ml?.offset || 0;
      const key = noteTxt(n,tr), label = ml && (tuned || ml.unmapped) ? ml.label : key;
      const cents = off && !tuned ? (off > 0 ? '+' : '−') + Math.abs(off) + '¢' : '';
      const title = [key, ws && msg('notes-scale-key', { name: ws.name, note: key, way: ws.way === '↑' ? 'up' : ws.way ? 'down' : 'no', rest: ws.rest ? 'yes' : 'no' }), ml?.title].filter(Boolean).join(' · ');
      const black = tuned ? !!tuned.fifth && !tuned.plain(n) : BLACK.includes(n % 12);
      const root = tuned ? (n-tuned.key)%tuned.per === 0 : n%12 === (S().key || 0);
      return h('button', { type: 'button', tabindex: -1, 'data-pitch': n, 'data-in-key': String(scale),
        class: 'nekey' + (black && !scale && !ml ? ' bl' : '') + (ml || ws ? ' micro' : '') + (off ? ' off' : '') + (ws?.rest || root ? ' rest' : ''),
        title, 'aria-label': title, onpointerdown: () => sung ? sung.hear(n) : heard(t,n) },
        scale || ml || fold ? [label, ws?.way || '', cents && h('b', null, cents)] : h('span', { class: 'nx' }, label));
    })()));

  // ---- under a finger, a bin and the menu's dots stand beside what is chosen. (With a pointer there are the keys and the right button)
  const pin = sung || !matchMedia('(pointer: coarse)').matches ? null : h('div', { class: 'nepin', hidden: true }, h('button', { type: 'button', 'data-k': 'ne:bin', 'aria-label': msg('notes-remove'), onclick: () => { run('sel.remove'); paint(); } }, icon('bin', 20)),
    h('button', { type: 'button', 'data-k': 'ne:dots', 'aria-label': msg('notes-more-for-note'), onclick: e => { const r = e.currentTarget.getBoundingClientRect(), i = sel()[0], q = pat().notes[i]; if (q) menuOf?.(ctx, { x: r.left, y: r.bottom }, { note: i, s: at(q), n: q.n }); } }, icon('more', 20)));
  if (pin) roll.querySelector('.nei').append(pin);
  function pinned() {
    if (!pin) return;
    const l = sel().map(i => pat().notes[i]).filter(q => q && rowOf(q.n) >= 0);
    pin.hidden = !l.length || !!space.off || !!step?.on || !!hands?.busy || !!hands?.born;
    if (pin.hidden) return;
    const wd = 96, ht = 48, room = roll.clientHeight - TOP - FOOT, a = Math.min(...l.map(q => x(at(q)))), b = Math.max(...l.map(q => x(at(q) + wide(q)))), rowsOf = l.map(q => y(q.n)), t0 = Math.min(...rowsOf), t1 = Math.max(...rowsOf) + RH;
    // (over it, or under it where there is no room; and always in what is seen)
    const up = t0 - ht - 9, top = up >= roll.scrollTop ? up : Math.min(t1 + 9, roll.scrollTop + room - ht - 3), left = clamp((a + b) / 2 - wd / 2, roll.scrollLeft + 3, roll.scrollLeft + roll.clientWidth - KW - wd - 3);
    pin.style.transform = `translate(${KW + Math.round(left)}px, ${TOP + Math.round(Math.max(roll.scrollTop, top))}px)`;
  }

  // ---- pressing
  const where = ev => { const r = cv.getBoundingClientRect(), z = cv.offsetWidth / r.width || 1, X = (ev.clientX - r.left) * z, Y = (ev.clientY - r.top) * z; return { // (a page may show it larger or smaller)
      X, Y, s: clamp(X / sw(), 0, grid - 0.001), n: rows[clamp(Math.floor(Y / RH), 0, rows.length - 1)] }; };
  cv.feedbackAt = (px, py) => { // (what a comment is about: ui/feedback-names.js)
    const r = cv.getBoundingClientRect(), w = where({ clientX: r.left + px, clientY: r.top + py }), name = drum ? names[w.n] : noteTxt(w.n, tr);
    return hit(w) >= 0 ? msg('feedback-a-note', { name }) : name;
  };
  const hit = w => sung ? sung.hit(view, w) : space.hit(w);
  // ---- one press, from down to up, is one edit (ui/kit/hold.js): with a second finger it has never been
  /** what a press does while it is held, and what lies where (ui/daw-note-space.js) */
  const { drag, louder } = space;
  const pressed = (ev, does) => {
    const was = sel().slice();
    const off = window.S88Hold.start(ev, {
      move: e => space.off?.move?.(e),
      end(e) { space.letGo()?.(e); paint(); },
      cancel() { space.forget(); hands?.quit(); w88?.quit(); pick(was); paint(); },
    });
    if (!off) return;
    space.hold({});
    ev.currentTarget.setPointerCapture?.(ev.pointerId);
    does(ev);
  };
  const hear = (n, v) => { if (playing()) return; const D = window.S88DawRecord; if (D) D.aside(() => heard(t, n, v)); else heard(t, n, v); };
  let count = 0;
  /** a box over the notes: those in it are chosen. was: those that stay chosen besides; still(): what a press with no drag is, if it is more than letting go */
  const lasso = (ev, was, still) => space.lasso(ev, where, pick, was, still);
  /** the other hand comes to the front, and the grid stays where it is */
  const toOther = () => { if (t2 < 0) return false; note(); if (other().length) seen[[k, t2, pi2].join('.')] = { ...seen[keyNow] }; /* (where nothing is written yet, it opens where that hand plays) */ front(); run0('track.hand', {}); U.t = t2; place = { k, t: t2, mark: U.mark, bar: pass.from / 16 }; paint(); return true; };
  g.toOther = toOther; // (the choice of a hand stands with whose the clip is: ui/daw-dock.js)
  const hands = sung ? null : (handsOf ??= window.S88DawNoteHands(g))({ cv, attackGrid, drum, tr, pat, pitch, sel, grid, rows, rowOf, x, sw: () => sw(), RH: () => RH, len, snap, tool, run, hear: (n, v) => hear(n, v), bar: () => window.S88Piece.metre(S()).bar * perBar(tr) / 16, where: e => where(e), hit: w => hit(w), under: space.under, other: w => other().some(n => n.n === w.n && w.s >= at(n) && w.s < at(n) + n.l) && !!toOther(), lock: lockAt, drag: (...a) => drag(...a), lasso, louder, key: keyNow, pitches: (n, quiet) => w88 && tr.mode === 0 ? w88.pitches(n, quiet) : [n] });
  const onNotes = ev => { if (ev.button || ev.ctrlKey && MAC) return; // (that is the right button)
    ev.preventDefault(); pressed(ev, stroke); };
  const stroke = ev => {
    cv.focus({ preventScroll: true });
    const w = where(ev), i = hit(w);
    if (w88 && w88.down(ctx, ev, w)) return;
    front();
    if (sung) sung.down(view, ev, w, i, 'ne' + (++count) + performance.now(), { drag, lasso, where, tool, snap }); else hands.down(ev, w, i, !!ev.touch);
  };
  window.S88Seen?.on(cv, 'notes', e => { const w = where(e); return { s: Math.round(w.s * 100) / 100, n: w.n }; });
  cv.addEventListener('pointerdown', onNotes);
  if (sung) cv.addEventListener('dblclick', ev => { const i = hit(where(ev)); if (i >= 0 && tool() === 1) { sung.nearest(i); paint(); } });
  else {
    cv.addEventListener('pointermove', ev => { if (ev.pointerType !== 'touch' && !space.off && hands.over(ev)) space.soon(); });
    cv.addEventListener('pointerleave', () => { if (!space.off && hands.away()) space.soon(); });
  }
  cv.addEventListener('contextmenu', ev => { ev.preventDefault(); const w = where(ev), i = hit(w); if (sung) { sung.rightClick(view, ev, i); return draw(); }
    if (i >= 0 && !sel().includes(i)) run('sel.set', { idxs: [i] });
    draw();
    const c = snap() || 1, q = pat().notes[i];
    menuOf?.(ctx, { x: ev.clientX, y: ev.clientY }, { note: i, s: q ? at(q) : Math.floor(w.s / c) * c, n: w.n });
  });
  if (step) ruler.addEventListener('pointerdown', ev => { if (step.on && !ev.button) step.to(where(ev).s); });
  if (host) cv.addEventListener('keydown', ev => { front(); if (keys(ev)) { ev.preventDefault(); ev.stopPropagation(); } });
  if (sung) { sung.lent({ snap });
    cv.addEventListener('pointermove', ev => { if (ev.pointerType !== 'touch' && !space.off && sung.move(view, where(ev), cv)) draw(); }); cv.addEventListener('pointerleave', () => { if (!space.off && sung.leave()) draw(); }); }
  // the loudness lane: drag across it to draw; it changes what is selected, else the row in front or every note there
  const onLoud = ev => { if (ev.button) return; ev.preventDefault(); pressed(ev, loudly); };
  const loudly = ev => { if (low) { front(); return low.down(ev, e => { const r = loud.getBoundingClientRect(), z = loud.offsetWidth / r.width || 1; return { s: (e.clientX - r.left) * z / sw(), y: (e.clientY - r.top) * z, H: LOUD }; }); } const id = 'lo' + (++count) + performance.now(), pick = sel().slice(); let last = null;
    const set = e => { const r = loud.getBoundingClientRect(), z = loud.offsetWidth / r.width || 1, a = { s: (e.clientX - r.left) * z / sw(), v: Kit.laneAt((e.clientY - r.top) * z, LOUD, what) };
      const to = Kit.stroke(pat().notes, a, last || a, pick, drum ? U.pad : undefined, what); if (to.length) run('notes.set', { to }, id); last = a; };
    set(ev); drag(ev, set); };
  loud.addEventListener('pointerdown', onLoud);

  // ---- fingers. One that moves scrolls, as anywhere. A tap does what the tool does, and so does a finger held still for a moment and
  // then moved. The brush, the eraser and a note that is chosen take it at once. Two only ever scroll: what the first began is taken back
  const fingers = new Set();
  let held = null, pair = false;
  /** the press that a finger has waited for. up: it is let go already, so this is all of it */
  const press = up => {
    const q = held;
    if (!q) return;
    held = null;
    clearTimeout(q.wait);
    (q.on === cv ? onNotes : onLoud)({ currentTarget: q.on, pointerId: q.id, button: 0, clientX: q.x, clientY: q.y, touch: true, preventDefault() {} });
    if (up) window.S88Hold.finish(up);
  };
  const letBe = () => { if (held) clearTimeout(held.wait); held = null; };
  roll.addEventListener('pointerdown', ev => {
    if (ev.pointerType !== 'touch') return;
    if (ev.isPrimary) fingers.clear();
    fingers.add(ev.pointerId);
    const on = [cv, loud].find(e => e.contains(ev.target));
    if (on) ev.stopPropagation();
    if (window.S88Hold.several) {
      // (the page isn't made again until both are up: they are on this one)
      if (fingers.size > 1) pair = P.dragging = true;
      letBe();
      return draw();
    }
    if (!on) return;
    held = { id: ev.pointerId, on, x: ev.clientX, y: ev.clientY, wait: setTimeout(press, 240) };
    // (a finger on a sung note takes it at once: two fingers move the page)
    if (on === loud || [3, 4, 8].includes(tool()) || (sung ? hit(where(ev)) >= 0 : sel().includes(hit(where(ev))) || hands.edge(where(ev), true) >= 0)) press();
  }, true);
  roll.addEventListener('pointermove', ev => { if (held && held.id === ev.pointerId && Math.hypot(ev.clientX - held.x, ev.clientY - held.y) > 8) letBe(); }, true);
  const lifted = ev => {
    if (!fingers.delete(ev.pointerId)) return;
    if (pair && !fingers.size) { pair = P.dragging = false; paint(); }
    if (!held) return;
    if (ev.type === 'pointerup') press(ev); else letBe();
  };
  roll.addEventListener('pointerup', lifted, true); roll.addEventListener('pointercancel', lifted, true);
  /** nearer or further by hand: what was at x0, y0 of the window is at x, y now. Further ends where all of it is seen */
  const nearer = (f, x, y, x0, y0) => {
    const r = roll.getBoundingClientRect(), z = roll.offsetWidth / r.width || 1; // (drawn larger whole, for larger type)
    const px = v => (v - r.left) * z - KW, py = v => (v - r.top) * z - TOP;
    const s = (roll.scrollLeft + px(x0)) / sw(), rh = RH, top = roll.scrollTop, left = roll.scrollLeft, step = sw();
    if (f !== 1) {
      const tall = f > 1 || rows.length * RH > roll.clientHeight - TOP - FOOT;
      run('roll.zoom', { axis: 'x', to: Math.max(A.rollFit.least, sw() * f) });
      if (tall) run('roll.zoom', { axis: 'y', to: RH * f });
      measure(...zoomed());
    }
    roll.scrollLeft = s * sw() - px(x);
    const [hold, goes] = rh === RH ? [py(y0), py(y0)] : byNote(py(y0), top, rh, RH, left, step);
    roll.scrollTop = (top + hold) / rh * RH - goes - (y - y0) * z;
    draw();
    note();
  };
  window.S88Pinch.on(roll, { by: nearer, can: f => !space.off && (f > 1 || sw() > A.rollFit.least * 1.01 || RH > 7.1 && rows.length * RH > roll.clientHeight - TOP - FOOT + 1) });
  // (what is dragged by a finger does not scroll as well)
  roll.addEventListener('touchmove', ev => { if (ev.cancelable && space.off) ev.preventDefault(); }, { passive: false });

  /** all of it from end to end, as a finger may not have it at first, and the notes in the middle */
  const isWhole = () => { const [, y] = zoomed(), tall = tallest(); return W <= (roll.clientWidth - KW) * 1.01 && Math.abs((y || A.rollFit.y) - (tall || A.rollFit.y)) < .5; };
  /** the height of a row at which every note is seen, where they would not be at the usual one. 0: the usual one */
  const tallest = () => {
    const l = drum || sung ? [] : pat().notes.map(n => rowOf(n.n)).filter(r => r >= 0); if (!l.length) return 0;
    const fits = (roll.clientHeight - TOP - FOOT) / (Math.max(...l) - Math.min(...l) + 2);
    return fits < A.rollFit.y ? Math.max(7, fits) : 0;
  };
  const whole = () => {
    if (isWhole()) return;
    run('roll.zoom', { axis: 'both', to: 0 });
    if (A.rollFit.x > A.rollFit.least * 1.001) run('roll.zoom', { axis: 'x', to: A.rollFit.least });
    if (tallest()) run('roll.zoom', { axis: 'y', to: tallest() });
    delete seen[keyNow];
    R().xs = 0;
    paint();
  };

  // ---- the toolbar, and what is chosen
  const T = TOOLS.map(x => [...x, NUMBER.indexOf(x[0]) + 1]).filter(x => sung ? SUNG[x[0]] : x[drum ? 4 : 3]), now = T.find(x => x[2] === tool()) || T[sung ? 0 : 1], help = x => sung ? SUNG[x[0]]() : x[drum ? 4 : 3](), grids = sung ? [[spb, msg('notes-bar')], [beatSteps, msg('notes-beat')], [beatSteps / 2, msg('notes-half-beat')], [1, msg('notes-step')], [0, msg('notes-off')]] : [[spb, msg('notes-bar')], [cyc ? cyc.one : beatSteps, msg('notes-beat')], [(cyc ? cyc.one : beatSteps) / 2, msg('notes-half-beat')], [1, msg('notes-step')], [0.5, msg('notes-half-step')], [beatSteps / 3, msg('notes-triplets')], [0, msg('notes-off')]].filter(([v], i, l) => (v >= 0.5 || !v) && l.findIndex(z => z[0] === v) === i);
  const uses = sung ? 0 : S().sections.filter((_, q) => patAt(q, t) === pi).length;
  const folds = [[0, msg('notes-all')], !drum && [1, msg('notes-in-key')], lines.length && [2, msg('notes-on-lines')], [3, msg('notes-in-use')]].filter(Boolean);
  const lengths = Kit.lengths({ bar: spb, drum, pat: p }).map(q => ({ ...q, word: msg(cyc ? 'notes-pattern-rounds' : 'notes-pattern-bars', { count: q.bars }) }));
  /** these notes are in more than one place, and here they can become others */
  const apart = () => { run('cell.copyNotes', { k, t }); say(msg('notes-only-changes-now', { part: secName(k) })); paint(); };
  const different = () => h('button', { type: 'button', class: 'pl-b', 'data-k': 'different', title: msg('notes-these-notes-play-in-places-a', { count: uses }),
    onclick: apart }, msg('notes-make-different'));
  // the menus: what is done to the notes, each named by what it is about. In them are the same modules as beside the notes
  const once = w88 && w88.menus(ctx), pop = (el, k, rows) => menu(el, rows, { label: el.getAttribute('aria-label') || el.textContent }).style.setProperty('--c', col);
  const guides = () => { if (!window.S88World || !A.worldReady) return []; const W = window.S88World, lines = W.records(S(), 'rhythm').filter(q => q.kind === 'timeline'); if (!lines.length) { A.worldReady().then(l => { if (l.length && cv.isConnected) paint(); }); return []; }
    return [h('label', { class: 'nepick' }, msg('notes-guide'), h('select', { id: 'n-guide', class: 'pl-pick', 'data-k': 'guide', title: msg('notes-guide-about'), onchange: async e => { await C.exec('theory.guide', { id: e.target.value }); paint(); } }, h('option', { value: '' }, msg('notes-guide-none')), lines.map(q => h('option', { value: q.id, selected: S().theory?.guide === q.id }, q.name))))]; };
  const score = () => { front(); window.S88Surface?.visit?.('room:score/in'); };
  const small = matchMedia('(max-width: 820px)').matches, zooms = [['minus', 'Zoom out', msg('notes-zoom-out'), { axis: 'both', d: -1 }], ['plus', 'Zoom in', msg('notes-zoom-in'), { axis: 'both', d: 1 }]];
  const MENUS = sung ? [] : [
    once && ['time', msg('notes-menu-time'), 'ntime', msg('notes-time-about'), () => once.time()],
    once && !drum && ['pitch', msg('notes-menu-pitch'), 'npitch', msg('notes-pitch-about'), () => once.pitch()],
    once && ['loud', msg('notes-loudness'), 'nloud', msg('notes-loud-about'), () => once.loud()],
    ['view', msg('notes-menu-view'), 'nview', msg('notes-view-about'), () => [{ head: msg('notes-rows') }, ...folds.map(([v, w]) => ({ label: w, on: v === fold, go: () => { run('roll.fold', { value: v }); paint(); } })),
      ...(drum ? guides() : []), sc && window.S88TheoryPhrases && window.S88TheoryPhrases.pick(h, sc, draw), '-', ...(small ? zooms.map(([, , w, a]) => ({ label: w, off: !can('roll.zoom', a), go: () => { run('roll.zoom', a); paint(); } })) : []), { label: msg('notes-fit-all'), off: isWhole(), go: whole }, window.S88Rooms && window.S88Surface && { label: msg('writing-these-notes-as-sheet-music'), go: score }]],
  ].filter(Boolean);
  const menuKey = ([id, name, sign, about, rows]) => h('button', { type: 'button', class: 'pl-b', 'data-k': 'notes:' + id, 'aria-haspopup': 'menu', title: about, onclick: e => pop(e.currentTarget, id, rows().flat().filter(Boolean)) }, icon(sign, 18, 1.9), h('span', null, name), h('i', { class: 'chev' }));
  const barsNow = lengths.find(q => q.on)?.word || msg('notes-pattern-bars', { count: +(p.len / spb).toFixed(2) });
  const lengthKey = () => h('button', { type: 'button', class: 'pl-b', 'data-k': 'length', 'aria-haspopup': 'menu', 'aria-label': msg('notes-pattern-length') + ', ' + barsNow, title: msg('notes-pattern-length'), onclick: e => pop(e.currentTarget, 'length', [
    ...lengths.map(q => ({ label: q.word, on: q.on, go: () => { if (!q.on) run(q.command, q.args); } })), '-', !drum && { label: msg('notes-twice-as-long-with-the-notes'), off: !can('pattern.double'), go: () => run('pattern.double') }, small && uses > 1 && { label: msg('notes-make-different'), go: apart }, ...(once ? once.bars() : [])]) }, h('span', null, barsNow), h('i', { class: 'chev' }));
  /** the lock to a scale, a chord or ratios stands here: whoever makes it gives the element (window.S88NoteLock) */
  const lock = sung ? null : window.S88NoteLock?.(ctx);
  const pickRhythm=!sung && window.S88LockPick;
  /** @param {unknown} x @returns {x is HTMLSelectElement} */
  const isSelect = x => !!x && typeof x === 'object' && 'selectedIndex' in x;
  /** @param {Event} e */
  const snapChoice=e=>{
    const sel=e.target;
    if(!isSelect(sel)) return;
    const item=grids[sel.selectedIndex];
    if(item) { run('roll.snap',{value:item[0]}); paint(); return; }
    sel.selectedIndex=rhythm?grids.length:grids.findIndex(([v])=>typeof v==='number' && Math.abs(v-snap())<.01);
    if(pickRhythm) pickRhythm.rhythm(sel,{roll:true,song:S,track:()=>t,choose:(/** @type {{id?:string; k?:number; n?:number; turn?:number; source?:number; clip?:number; saved?:number; keep?:string}} */ args)=>{
      run('chalk.rhythm',{t,...args});
      run('roll.snap',{value:1,rhythm:args.id!=='hold'}); paint();
    }});
  };
  const seg = (label, cls, kids) => h('div', { class: cls, role: 'group', 'aria-label': label }, kids);
  const written = sung ? null : write0, offer = !sung && !written?.open ? baseOf?.().offer(front, writeOf && ((hand, bar) => writeOf().into(hand, bar)), t2 >= 0, heardAt) : null;
  const writeKey = () => writeOf && h('button', { type: 'button', class: 'pl-b', 'data-k': 'ne:write', 'aria-pressed': String(!!written?.open), title: msg('notes-write-about'), onclick: () => writeOf().press(ctx) }, icon('writeline', 18, 1.9), h('span', null, msg('notes-write')));
  const bar = h('div', { class: 'nebar' + (sung ? ' forsung' : '') },
    seg(msg('notes-tools'), 'pl-seg netools', T.map(x => h('button', { type: 'button', 'data-k': 'tool:' + x[0], 'aria-pressed': String(x === now), 'aria-label': toolName[x[0]](), title: msg('notes-tool-tip', { tool: toolName[x[0]](), key: x[5], tip: help(x) }), onclick: () => { run(x[1]); paint(); } }, icon('t' + (x[0] === 'Loudness' ? 'loud' : x[0].toLowerCase()), 20, 1.9)))),
    step && step.buttons(ctx), small && !sung && writeOf && seg(msg('notes-write'), 'negroup', [writeKey()]),
    seg(msg('notes-grid'), 'negroup negrid', [h('label', null, h('span', { class: 'nesay' }, msg('notes-snap')), h('select', { class: 'pl-pick', 'data-k': 'snap', 'aria-label': msg('notes-snap'), onchange:snapChoice }, grids.map(([v, w]) => h('option', { selected: !rhythm && Math.abs(v - snap()) < 0.01 }, w)),
      pickRhythm && h('option',{selected:!!rhythm},rhythm?pickRhythm.title(rhythm):msg('lock-rhythm')+'…'),
      rhythm && h('option',null,msg('lock-rhythm')+'…'))),
      lock && h('span', { class: 'nelock' }, lock), !sung && lengthKey(),
      (sung || !small) && h('div', { class: 'pl-seg nezoom', role: 'group', 'aria-label': msg('notes-zoom') }, zooms.map(([i, dk, w, a]) => h('button', { type: 'button', 'data-k': dk, 'aria-label': w, title: w, disabled: !can('roll.zoom', a), onclick: () => { run('roll.zoom', a); paint(); } }, icon(i, 16))), h('button', { type: 'button', 'data-k': 'zoomfit', title: msg('notes-fit-all'), onclick: whole }, msg('notes-fit')))]),
    sung ? sung.buttons() : seg(msg('notes-notes'), 'negroup nemenus', [!small && writeKey(), MENUS.slice(0, -1).map(menuKey), w88 && w88.toggles(ctx), menuKey(MENUS.at(-1)), !small && uses > 1 && different()]),
    !small && offer);
  if (sung) { body.append(bar, sung.knobs(draw), field); soon(); live = { sung, e: window.S88Frames.alone(roll.querySelector('.nep')), sw, KW }; return; }
  if (more) field.append(more);
  if (!p.notes.length && !drum) roll.append(h('p', { class: 'nehint' }, msg('notes-press-to-add')));
  if (step) roll.append(step.count());
  body.append(...[bar, step?.strip(body.clientWidth || innerWidth), written?.strip(ctx), small && offer, field].filter(Boolean)); window.S88DawRecord?.told(); soon();
  const piano = new Map(rows.map((n, i) => [n, heads.children[i]]));
  let lit = [];
  const light = () => {
    const keys = M.status?.heldNotes?.[t] || [];
    for (const n of lit) if (!keys.includes(n)) piano.get(n)?.classList.remove('lit');
    for (const n of keys) if (!lit.includes(n)) piano.get(n)?.classList.add('lit');
    lit = keys;
  };
  live = { k, t, pi, from: heardAt, light: !drum && light, e: window.S88Frames.alone(roll.querySelector('.nep')), sw, KW };
}
/** the keys, wherever the pointer is, while the notes are in front. The commands say which they are */
const keys = e => {
  if (((!U.host || U.docked) && (U.tab !== 'notes' || U.shut || U.view === 'remix')) || document.querySelector('.pl-pop')) return false;
  const rec = S().tracks[U.t].mode === 4; if (e.altKey && !rec || !rec && patAt(U.k, U.t) < 0) return false; const cmd = e.metaKey || e.ctrlKey, drum = S().tracks[U.t].mode === 3;
  if (!cmd && /^[1-8]$/.test(e.key)) { const x = TOOLS.find(q => q[0] === NUMBER[e.key - 1]); if (rec ? !SUNG[x[0]] : !x[drum ? 4 : 3]) return false; run0(x[1]); paint(); return true; }
  if (rec) return !e.target.closest('[role=slider], [role=group] button, select') && !!sungs() && sungs().keys(e);
  const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Escape: 'esc', Backspace: 'backspace', Delete: 'delete' }[e.key] || e.key.toLowerCase(), key = (cmd ? 'cmd+' : '') + (e.shiftKey ? 'shift+' : '') + k; if (!cmd && k.length === 1) return false;
  if (/left|right|up|down/.test(k) && e.target.closest('[role=slider], [role=group]')) return false;
  const c = C.all().find(q => /^sel\./.test(q.id) && (q.keys || []).includes(key)); if (!c) return false; aim(); const a = c.keyArgs ? c.keyArgs(C.ctx(), drum && /up|down/.test(k) ? key.replace(/up|down/, z => z === 'up' ? 'down' : 'up') : key) : {}; if (!C.can(c.id, argsAt(c.id, a, current()))) return k !== 'esc' && /back|del/.test(k); run0(c.id, a, c.id === 'sel.nudge' ? 'nudge' : null); paint(); return true;
};
/** where it is playing, each frame */
const tick = () => { if (!live || !live.e.isConnected) return; if (live.sung) live.sung.making(); else if (live.light) live.light(); const s = live.sung ? playing() ? live.sung.at() : null : playing() && (S().tracks[live.t].cur === live.pi || (M.status && M.status.cur && M.status.cur[live.t] === live.pi)) ? A.playStep(live.t) : null; live.e.style.display = s == null ? 'none' : 'block'; if (s != null) live.e.style.transform = `translateX(${live.KW + s * live.sw()}px)`; };
/** the view of the notes. Which part of the song it is, is said by its first bar, before the notes of that part are made */
const view = () => ({
  // (a part where this sound has no notes is still that part)
  read: () => front1 ? front1.read() : U.k ? window.S88SurfaceWhere.range(secStart(U.k), secStart(U.k) + secBars(S().sections[U.k])) : '',
  go(text) { if (front1 && live) front1.go(text); else wish = text; },
  part(text) {
    const said = /(?:^|,)p(\d+)$/.exec(text), r = window.S88SurfaceWhere.ranged(text.split(',')[0]);
    if (said) return clamp(said[1] - 1, 0, S().sections.length - 1);
    if (!r) return null;
    let at = 0;
    S().sections.forEach((_, i) => { if (secStart(i) <= r.from + 0.001) at = i; });
    return at;
  },
});
return { notes, keys, tick, view, position, showBar, run: run0, going() { for (const f of leaving) f(); } };
};
})();
