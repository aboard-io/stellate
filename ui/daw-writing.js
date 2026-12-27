// THE NOTE EDITOR, MORE OF IT (ui/daw-notes.js has it in its bar): what is done to notes that are written, and what plays in place of
// them. What is done once, to what is chosen or to all, is in the bar's menus: Time, Pitch, Loudness, and Length with one bar kept to go
// round. What stays on the notes has a button each, and opens beside them, on the same steps, one at a time:
//   Transforms     nineteen lanes under the notes, a value for each cell of a bar, and changes put on whole. The pattern keeps what was
//                  written before them in its own field, `shaped`, so they come off again, after a reload too. The sums are SPL
//                  (ui/spl/libraries/transform-lanes.spl, motif-ops.spl), run by ui/spl-bridge.js, which loads when this is first opened
//   As it plays    the engine's own rules (pattern.mangles), each time round, and lanes that move a setting step by step (pattern.lanes)
//   Subs           a box of notes that is different each time round (pattern.subs)
// Every change is a command (ui/os/app/notes.js). Defines window.S88DawWriting: a function of the note editor's helpers (g).
/* global window, document, performance */
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const M = window.S88, A = window.S88App, O = window.S88Ops, E = window.S88Edits, D = window.S88D, L = window.S88L, P = window.S88Plain, { h, icon, menu, slider, choice } = P;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), S = () => M.song, LIFE = () => window.S88SubLife;
const INK = '#1c1e21', FONT = '600 11px "Avenir Next", system-ui, sans-serif';

document.head.append(h('style', null, `
.nemore { flex: 0 0 clamp(340px, 47%, 680px); min-width: 0; display: flex; flex-direction: column; gap: 9px; font-size: 13px } .nemore .top { display: flex; align-items: center; gap: 8px; flex: none } .nemore .top .sp { flex: 1 } .nemore .top h3 { margin: 0; font-size: 16px }
.nemore .pl-seg button { padding: 0 11px; min-height: 32px; font-size: 13px } .wms { flex: 1; min-height: 0; overflow: hidden auto; display: flex; flex-wrap: wrap; align-items: stretch; align-content: flex-start; gap: 9px; padding: 1px 2px 3px } .wms > .none { margin: 30px auto }
.wm { background: #e9eded; border-radius: 12px; padding: 9px 11px 11px; flex: 1 0 252px; max-width: 420px; min-width: 0; box-sizing: border-box; } .wm.mid { flex-basis: 312px } .wm.wide { flex-basis: 506px; max-width: none } .wm.vast { flex-basis: 640px; max-width: none } .roll .nelh.low { padding: 7px 5px 7px 7px } .nelh.low b { white-space: normal; font-size: 11px; line-height: 1.2 } .wm h4 { margin: 0 0 7px; font-size: 13px; font-weight: 700 } .wm p { margin: 0 0 7px; color: var(--pl-soft) } .wm > :last-child { margin-bottom: 0 }
.wrow { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 7px } .wset + .wrow { margin-top: 9px } .wrow > b { flex: 0 0 52px; font-weight: 600; color: var(--pl-soft) } .pl .wrow .pl-b, .pl .wm .pl-b { min-height: 31px; padding: 0 9px; font-size: 13px }
.pl .wrow .pl-b[aria-pressed=true] { background: var(--c); color: #fff } .wrow .pl-b.has::after { content: ''; display: inline-block; width: 6px; height: 6px; border-radius: 3px; background: currentColor; margin-left: 6px; vertical-align: middle }
.wset { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 7px 11px; align-items: center } .wset > b { font-weight: 600 } .wset .pl-pick { justify-self: start; max-width: 100%; height: 31px; font-size: 13px } .wset > .pl-seg { justify-self: start; max-width: 100%; flex-wrap: wrap } .wset .pl-in { width: 100%; box-sizing: border-box; min-height: 31px }
.wm .bad { color: #b3261e } .pl-pop .wm { background: none; padding: 6px 9px; min-height: 0; max-width: 390px } .pl-pop .wm .pl-seg { flex-wrap: wrap } .pl-pop .wm h4 { margin: 0 0 6px; color: var(--pl-ink) } .pl-pop .wm p { margin: 0 0 6px } .pl-pop .wm + .wm { border-top: 1px solid var(--pl-line); border-radius: 0 }
@media (max-width: 720px) { .nemid .nemore { flex: none; width: 100% } .wms { overflow: visible; flex-flow: column nowrap } .wm, .wm.mid, .wm.wide, .wm.vast { flex: none; max-width: none } .pl .wrow .pl-b, .pl .wm .pl-b { min-height: 38px } }`));

// ======================================================================= the words
/** the lanes, by their op: name, and how many cells a bar has to begin with */
const LANES = window.S88L10n.table(() => ({
  trans: [msg('writing-lanes-scale-steps'), 4],
  chroma: [msg('writing-lanes-semitones'), 4],
  oct: [msg('writing-lanes-octave'), 4],
  widen: [msg('writing-lanes-width'), 1],
  harm: [msg('writing-lanes-harmony'), 1],
  stacc: [msg('writing-lanes-length'), 4],
  shift: [msg('writing-lanes-early-or-late'), 1],
  swing: [msg('writing-lanes-swing'), 1],
  stretch: [msg('writing-lanes-speed'), 1],
  echo: [msg('writing-lanes-echo'), 1],
  slice: [msg('writing-lanes-chop'), 4],
  dense: [msg('writing-lanes-more-or-fewer'), 1],
  gate: [msg('writing-lanes-on-and-off'), 8],
  ratchet: [msg('writing-lanes-repeats'), 4],
  vel: [msg('writing-lanes-loudness'), 4],
  prob: [msg('writing-lanes-chance'), 4],
  human: [msg('writing-lanes-loose'), 1],
  accent: [msg('writing-lanes-accent'), 4],
  glide: [msg('writing-lanes-slide'), 4]
}));
const GROUPS = window.S88L10n.table(() => ([
  [msg('writing-groups-pitch'), 'trans chroma oct widen harm'],
  [msg('writing-groups-time'), 'stacc shift swing stretch echo'],
  [msg('writing-groups-cut-up'), 'slice dense gate ratchet'],
  [msg('writing-groups-touch'), 'vel prob human accent glide']
]));
const HARM = window.S88L10n.table(() => ({
  '-2': msg('writing-harm-3rd-below'),
  '-1': msg('writing-harm-octave-below'),
  0: msg('writing-harm-none'),
  1: msg('writing-harm-octave'),
  2: msg('writing-harm-5th'),
  3: msg('writing-harm-3rd'),
  4: msg('writing-harm-triad'),
  5: msg('writing-harm-7th')
}));
const say1 = (ax, v) => { const sg = Units.number(v, { upTo: 2, sign: true }).replace('-', '\u2212'); return ax.op === 'harm' ? HARM[v] || sg : ax.fmt === 'pct' || ax.fmt === 'stretch' ? Units.percent(v * 100) : ax.fmt === 'rawpct' ? Units.percent(v) : ax.fmt === 'mul' || ax.is_log ? '\u00d7' + Units.number(v, { upTo: 2 }) : ax.fmt === 'gate' || ax.fmt === 'onoff' ? (v >= 0.5 ? msg('writing-on') : msg('writing-off')) : sg; };
const v2f = (ax, v) => ax.is_log ? Math.log(clamp(v, ax.lo, ax.hi) / ax.lo) / Math.log(ax.hi / ax.lo) : (clamp(v, ax.lo, ax.hi) - ax.lo) / (ax.hi - ax.lo);
const f2v = (ax, f) => { f = clamp(f, 0, 1); let v = ax.is_log ? ax.lo * (ax.hi / ax.lo) ** f : ax.lo + f * (ax.hi - ax.lo); if (ax.snaps) v = ax.snaps.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); else if (ax.whole) v = Math.round(v); else v = Math.round(v * 100) / 100; return v; };
/** the changes put on whole, as SPL titles them (deck_defs), in plain words. One that is not here keeps its title */
const TILES = window.S88L10n.table(() => ({
  'Slice ×2': msg('writing-tiles-cut-in-2'),
  'Slice ×3 (Triplet)': msg('writing-tiles-cut-in-3'),
  'Slice ×4': msg('writing-tiles-cut-in-4'),
  'Slice ×8 (Roll)': msg('writing-tiles-cut-in-8'),
  'Note Stretch 100% (Overlap)': msg('writing-tiles-overlapping'),
  'Note Stretch 0% (1/64th)': msg('writing-tiles-as-short-as-can-be'),
  Staccato: msg('writing-tiles-short'),
  'Time Stretch ×2': msg('writing-tiles-half-speed'),
  'Time Squeeze ½': msg('writing-tiles-double-speed'),
  'Shift →2': msg('writing-tiles-2-steps-later'),
  '←2 Shift': msg('writing-tiles-2-steps-earlier'),
  'Swing 33%': msg('writing-tiles-swing'),
  'Humanize 45%': msg('writing-tiles-humanise'),
  'Ratchet ×2': msg('writing-tiles-each-twice'),
  'Ratchet ×4': msg('writing-tiles-each-four-times'),
  'Quantize 1/8': msg('writing-tiles-onto-eighths'),
  'Quantize 1/16': msg('writing-tiles-onto-sixteenths'),
  'Tie Repeats': msg('writing-tiles-join-repeats'),
  'Step +1': msg('writing-tiles-up-a-scale-step'),
  'Step −1': msg('writing-tiles-down-a-scale-step'),
  'Semi +1': msg('writing-tiles-up-a-semitone'),
  'Semi −1': msg('writing-tiles-down-a-semitone'),
  'Octave ↑': msg('writing-tiles-up-an-octave'),
  'Octave ↓': msg('writing-tiles-down-an-octave'),
  'Harmonize +3rd': msg('writing-tiles-add-3rds'),
  'Harmonize +5th': msg('writing-tiles-add-5ths'),
  'Harmonize Triad': msg('writing-tiles-make-triads'),
  'Harmonize +Oct': msg('writing-tiles-add-octaves'),
  Invert: msg('writing-tiles-upside-down'),
  'Invert Root': msg('writing-tiles-upside-down-on-the-root'),
  'Wider ×2': msg('writing-tiles-wider-leaps'),
  'Narrower ½': msg('writing-tiles-smaller-leaps'),
  'Fold 1 Octave': msg('writing-tiles-within-one-octave'),
  'Snap Chord': msg('writing-tiles-onto-the-chord'),
  Pentatonic: msg('writing-tiles-five-notes-only'),
  'Pedal Root': msg('writing-tiles-stay-on-the-root'),
  'Glide On': msg('writing-tiles-slide-between'),
  Retrograde: msg('writing-tiles-backwards'),
  'Rev Pitches': msg('writing-tiles-pitches-backwards'),
  'Rotate +1': msg('writing-tiles-pitches-move-on'),
  'Rotate −1': msg('writing-tiles-pitches-move-back'),
  'Sort Up': msg('writing-tiles-rising'),
  'Sort Down': msg('writing-tiles-falling'),
  'Every 2nd': msg('writing-tiles-every-second-note'),
  'Skip 2nd': msg('writing-tiles-without-every-second'),
  Palindrome: msg('writing-tiles-there-and-back'),
  'No Repeats': msg('writing-tiles-no-repeats'),
  'MIDI Echo (3/16)': msg('writing-tiles-echo-3-steps'),
  'MIDI Echo (1/8)': msg('writing-tiles-echo-2-steps'),
  'Strum Up': msg('writing-tiles-strum-up'),
  'Strum Down': msg('writing-tiles-strum-down'),
  'Accent Punch': msg('writing-tiles-accents'),
  Crescendo: msg('writing-tiles-growing-louder'),
  Decrescendo: msg('writing-tiles-fading'),
  'Chance 75%': msg('writing-tiles-plays-3-times-in-4'),
  'Chance 50%': msg('writing-tiles-plays-half-the-time'),
  'Head ×2': msg('writing-tiles-first-half-twice'),
  'Tail ×2': msg('writing-tiles-last-half-twice'),
  'Sequence −1': msg('writing-tiles-again-a-step-lower'),
  Liquidate: msg('writing-tiles-dissolving'),
  Simplify: msg('writing-tiles-simpler'),
  'Passing Notes': msg('writing-tiles-passing-notes'),
  'Upper Turn': msg('writing-tiles-turns'),
  'Echo / Canon': msg('writing-tiles-canon'),
  'Loop Fill': msg('writing-tiles-loop-the-start')
}));
/** the engine's rules, in plain words */
const RULES = window.S88L10n.table(() => ({
  EUCLID: msg('writing-rules-even-hits'),
  GROOVE: msg('writing-rules-a-genre-s-drums'),
  ARP: msg('writing-rules-arpeggio'),
  PROGRESSION: msg('writing-rules-chords'),
  ACID: msg('writing-rules-acid-line'),
  THEME: msg('writing-rules-theme'),
  FOLLOW: msg('writing-rules-follow-the-chords'),
  SCALE: msg('writing-rules-keep-to-the-key'),
  CHORD: msg('writing-rules-make-chords'),
  HARMONY: msg('writing-rules-add-a-harmony'),
  STRUM: msg('writing-rules-strum'),
  OCTAVE: msg('writing-rules-other-octaves'),
  SLIDE: msg('writing-rules-slides'),
  VELOCITY: msg('writing-rules-loudness'),
  HUMANIZE: msg('writing-rules-humanise'),
  THIN: msg('writing-rules-leave-some-out'),
  ROLL: msg('writing-rules-rolls'),
  ECHO: msg('writing-rules-echo'),
  DEVELOP: msg('writing-rules-develop'),
  JOIN: msg('writing-rules-join'),
  SPLIT: msg('writing-rules-split'),
  USER: msg('writing-rules-your-own')
}));
const TYPES = window.S88L10n.table(() => ({
  NOTES: msg('writing-types-written'),
  LINKS: msg('writing-types-linked'),
  LIFE: msg('writing-types-cells')
})), CHORDS = window.S88L10n.table(() => ({
  NOTE: msg('writing-chords-one-note'),
  TRIAD: msg('writing-chords-triad'),
  SEVENTH: msg('writing-chords-seventh'),
  SUS: msg('writing-chords-suspended'),
  OPEN: msg('writing-chords-open'),
  OCTAVE: msg('writing-chords-octave'),
  POWER: msg('writing-chords-power')
}));

window.S88DawWriting = g => {
const { U, nice, say, paint, patAt } = g, W = U.writing || (U.writing = { on: false, tab: 'transforms', op: 'trans', pad: -1, group: 'time', lane: -1, rule: 0, box: false });
const front = x => U.k === x.k && U.t === x.t, shown = x => W.on && front(x);
const btn = (label, go, o = {}) => h('button', { type: 'button', class: 'pl-b' + (o.cls ? ' ' + o.cls : ''), 'data-k': o.k || 'w:' + label, disabled: o.off, title: o.title, 'aria-label': o.say, 'aria-pressed': o.on == null ? null : String(!!o.on), onclick: go }, label);
const mod = (title, ...kids) => h('div', { class: 'wm', role: 'group', 'aria-label': title }, h('h4', null, title), ...kids), wide = e => { e.classList.add('wide'); return e; }, mid = e => { e.classList.add('mid'); return e; }, vast = e => { e.classList.add('vast'); return e; }, row = (...k) => h('div', { class: 'wrow' }, ...k), set = (...k) => h('div', { class: 'wset' }, ...k);
const pick = (label, list, now, put) => h('select', { class: 'pl-pick', 'aria-label': label, 'data-k': 'w:' + label, onchange: e => put(list[e.target.selectedIndex][0]) }, list.map(([v, w]) => h('option', { selected: v === now }, w)));
const sl = (x, label, id, value, min, max, put, o = {}) => [h('b', null, label), slider({ id: 'w.' + id, label, value, min, max, color: x.col, set: put, done: paint, ...o })];

// ======================================================================= what is done once
/** a command on what is chosen, or on every note when nothing is */
function toAll(x, id, args) { const had = x.sel().length; if (!had) x.run('sel.all'); const a = typeof args === 'function' ? args() : args; if (x.can(id, a)) x.run(id, a); if (!had) x.run('sel.none'); paint(); }
/** what notes are put in time on: the grid of the bar's Snap, where that is a beat or finer */
const gridsOf = x => [[x.beat, msg('notes-beat')], [x.beat / 2, msg('notes-half-beat')], [1, msg('notes-step')], [0.5, msg('notes-half-step')], [x.beat / 3, msg('notes-triplets')]]
  .filter(([v], i, l) => v >= 0.5 && l.findIndex(q => q[0] === v) === i);
const gridOf = x => gridsOf(x).find(([v]) => Math.abs(v - A.U.roll.snap) < 0.01)?.[0] ?? 1;
const gridPick = x => h('select', { class: 'pl-pick', 'data-k': 'w:grid', 'aria-label': msg('notes-snap'), title: msg('notes-snap'), onchange: e => { x.run('roll.snap', { value: gridsOf(x)[e.target.selectedIndex][0] }); paint(); } },
  gridsOf(x).map(([v, w]) => h('option', { selected: v === gridOf(x) }, w)));
/** the menus of the bar, each a function that makes what is in it: time, pitch, loud, bars */
function change(x) {
  const n = x.sel().length, none = !x.pat().notes.length, c = (label, id, args, title, k) => btn(label, () => toAll(x, id, args), { off: none, title, k });
  /** the loudness of each, from where it is among them, 0 to 1 */
  const loud = (label, f, title) => c(label, 'notes.set', () => { const q = x.pat().notes, idx = x.sel(), at = idx.map(i => q[i].s), a = Math.min(...at), z = Math.max(...at), mean = idx.reduce((m, i) => m + q[i].v, 0) / idx.length; return { to: idx.map((i, j) => [i, { v: clamp(Math.round(f(z > a ? (at[j] - a) / (z - a) : 0, q[i].v, mean)), 1, 127) }]) }; }, title);
  const bars = Math.max(1, Math.ceil(x.pat().len / x.spb));
  const keepBar = b => { const p = O.clone(x.pat()), a = b * x.spb; delete p.shaped; x.run('pattern.put', { pattern: { ...p, len: x.spb, notes: p.notes.filter(n => n.s >= a && n.s < a + x.spb).map(n => ({ ...n, s: n.s - a, l: Math.min(n.l, a + x.spb - n.s) })), subs: [] } }); say(msg('writing-bar-goes-round', { value: (b + 1) })); paint(); };
  const who = x.drum ? msg('writing-which-hits', { count: n }) : msg('writing-which-notes', { count: n });
  const count = h('p', null, who);
  return {
    time: () => [mod(msg('writing-in-time'), count, row(gridPick(x), c(msg('writing-quantise'), 'sel.quantize', () => ({ grid: gridOf(x) }), msg('writing-onto-the-grid')), c(msg('writing-halfway'), 'sel.quantize', () => ({ grid: gridOf(x), amount: 50 }), msg('writing-halfway-about'), 'w:half')), row(c(msg('writing-humanise'), 'sel.humanize', () => ({ seed: 1 + Math.floor(Math.random() * 9999), amount: 18 }), msg('writing-each-a-little-off-in-time')), !x.drum && c(msg('writing-legato'), 'sel.legato', {}, msg('writing-each-held-until-the-next-begins')), c(msg('writing-backwards'), 'sel.reverse', {}), c(msg('writing-twice-as-fast'), 'sel.time', { by: 0.5 }), c(msg('writing-twice-as-slow'), 'sel.time', { by: 2 }))),
      x.drum && evenly(x),
      mod(msg('writing-the-song-s-beat'), h('p', null, msg('writing-swell-makes-each-bar-hurry-then')), set(...sl(x, msg('writing-swell'), 'songswell', S().swell || 0, -50, 50, (v, id) => x.run('song.swell', { value: Math.round(v) }, id), { step: 1, def: 0, format: v => Units.percent(v) })))],
    pitch: () => x.drum ? [] : [mod(msg('writing-in-pitch'), count, row(c(msg('writing-semitone-down'), 'notes.transpose', { d: -1 }), c(msg('writing-semitone-up'), 'notes.transpose', { d: 1 }), c(msg('writing-octave-down'), 'notes.transpose', { d: -12 }), c(msg('writing-octave-up'), 'notes.transpose', { d: 12 }), c(msg('writing-upside-down'), 'sel.flip', {}, msg('writing-high-notes-low-low-notes-high')))),
      x.tr.mode === 0 && mod(msg('notes-pencil-writes'), choice(msg('writing-what-a-press-writes'), M.CHORDS.map((k, i) => [i, CHORDS[k] || nice(k)]), chord(), i => { const t = A.U.roll.tool; x.run('roll.chord', { value: i }); A.U.roll.tool = t; paint(); pressed(i); }))],
    loud: () => [mod(msg('writing-in-loudness'), count, row(loud(msg('writing-swell'), f => 40 + f * 80, msg('writing-from-quiet-to-loud')), loud(msg('writing-fade'), f => 120 - f * 80, msg('writing-from-loud-to-quiet')), loud(msg('writing-up-and-back'), f => 40 + Math.sin(f * Math.PI) * 80), loud(msg('writing-all-the-same'), (f, v, m) => m)),
      row(c(msg('notes-louder'), 'sel.louder', { by: 10 }), c(msg('notes-softer'), 'sel.louder', { by: -10 })))],
    bars: () => bars > 1 ? [mod(msg('writing-one-bar-going-round'), h('p', null, msg('writing-keep-one-bar-and-let-it')), row(Array.from({ length: Math.min(16, bars) }, (_, b) => btn(msg('writing-bar', { value: (b + 1) }), () => { P.closeMenu(); keepBar(b); }))))] : [],
  };
}
/** what was chosen in the menu that is open shows in it, and the menu stays */
const pressed = i => document.querySelectorAll('.pl-pop .pl-seg button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
/** a drum's row: so many hits as evenly as they go, and how many steps it goes round in */
function evenly(x) { const pad = U.pad, len = E.padLength(x.pat(), pad), hits = x.pat().notes.filter(n => n.n === pad).length;
  return mod(x.names[pad], set(...sl(x, msg('writing-hits-spread-evenly'), 'euclid', Math.min(hits, len), 0, Math.min(32, len), (v, id) => { x.run('drum.euclid', { pad, hits: Math.round(v) }, id); x.redraw(); }), ...sl(x, msg('writing-steps-before-it-repeats'), 'padlen', len, 1, x.pat().len, (v, id) => { v = Math.round(v); x.run('drum.length', { pad, value: v === x.pat().len ? 0 : v }, id); x.redraw(); }))); }

// ======================================================================= Transforms
let BR = null, loading = null, failed = '';
const bridge = () => { if (BR || failed || !window.S88Rooms) return BR; if (!loading) loading = window.S88Rooms.need('spl-bridge.js').then(() => window.S88SplBridge.ensureReady()).then(() => { BR = window.S88SplBridge; paint(); }).catch(e => { failed = String(e.message || e); paint(); }); return null; };
/** notes as one number: whether anyone has changed them since the transforms made them */
const mark = p => { let k = p.len | 0; for (const n of p.notes) for (const v of [n.s, n.n, Math.round(n.l * 100), n.v, n.o || 0, n.r || 1, n.p ?? 100]) k = Math.imul(k ^ v, 16777619) + 11 | 0; return k; };
const fresh = x => { const p = x.pat(); return { notes: O.clone(p.notes), len: p.len, bars: clamp(Math.ceil(p.len / x.spb), 1, 16), lanes: {}, grids: {}, every: {}, locked: [], fit: true, ops: [] }; };
/** the transforms on a pattern, or null: none, or its notes were changed by hand since */
const on = p => p.shaped && p.shaped.out === mark(p) ? p.shaped : null;
const live = new Map(), key = x => x.t + ':' + x.pi, state = x => live.get(key(x)) || on(x.pat()) || fresh(x);
const laneKey = () => W.op + (W.pad >= 0 ? '@' + W.pad : ''), axis = op => BR.meta.lanes.find(l => l.op === op), opOf = k => k.split('@')[0];
const vals = (st, k) => { const n = st.bars * (st.grids[k] || (LANES[opOf(k)] || [0, 1])[1]), v = st.lanes[k] || [], id = axis(opOf(k)).ident; return Array.from({ length: n }, (_, i) => v[i] ?? id); };
const does = (st, k) => (st.lanes[k] || []).some(v => v != null && Math.abs(v - axis(opOf(k)).ident) > 1e-6), usedBy = (st, op) => Object.keys(st.lanes).some(k => opOf(k) === op && does(st, k));

let busy = false; const queue = new Map();
/** the notes made again from what was written, and put in the song: one command. While a lane is drawn only the newest counts */
async function remake(x, st, label, merge) {
  const k = key(x); live.set(k, st); queue.set(k, { x, st, label, merge }); if (busy) return; busy = true;
  try { while (queue.size) { const [q, job] = queue.entries().next().value; queue.delete(q); const { x: y, st: z } = job, lanes = Object.keys(z.lanes).filter(l => does(z, l)), plain = !lanes.length && !z.ops.length;
    const chords = (await BR.chordsForBars(S(), y.k, z.bars)).map(c => BR.chordInfoFor(S(), c)), order = BR.meta.lanes.map(l => l.op);
    const layers = lanes.sort((a, b) => order.indexOf(opOf(a)) - order.indexOf(opOf(b))).map(l => ({ key: l, op: opOf(l), voice: l.includes('@') ? +l.split('@')[1] : -1 }));
    const notes = plain ? z.notes : (await BR.call('apply_lanes_pattern', z.notes, z.len, z.bars, y.spb, S().key || 0, S().scale || 'MAJOR', chords, y.drum, { lanes: Object.fromEntries(lanes.map(l => [l, vals(z, l)])), grids: Object.fromEntries(lanes.map(l => [l, vals(z, l).length / z.bars])), layers, locked: z.locked, fit_on: z.fit, ops: z.ops })).slice(0, 4096);
    const len = plain ? z.len : Math.min(256, z.bars * y.spb), p = { ...O.clone(y.pat()), notes, len }; if (plain && !z.locked.length && z.bars === clamp(Math.ceil(z.len / y.spb), 1, 16)) delete p.shaped; else { p.shaped = { ...z, out: 0 }; p.shaped.out = mark(p); }
    const was = [U.k, U.t]; y.run('pattern.put', { pattern: p }, job.merge, job.label); const got = y.pat(); if (got.shaped && got.shaped.out !== mark(got)) y.run('pattern.put', { pattern: { ...O.clone(got), shaped: { ...O.clone(got.shaped), out: mark(got) } } }, job.merge, job.label); if (was[0] !== y.k || was[1] !== y.t) [U.k, U.t] = was; } }
  catch (e) { say(msg('writing-that-transform-could-not-be-made')); window.S88Faults.error('', e); }
  finally { busy = false; live.clear(); if (!P.dragging) paint(); }
}
let gestures = 0; const gesture = () => 'shape' + (++gestures) + performance.now();
const alter = (x, f, label) => { const st = O.clone(state(x)); f(st); return remake(x, st, label, gesture()); };
const wordOf = op => { for (const l of Object.values(BR.meta.deck)) for (const t of l) if (t.op === op.op && Object.entries(t.args || {}).every(([k, v]) => op[k] === v)) return TILES[t.title] || t.title; const ax = axis(op.op); return op.op === 'snap' ? msg('writing-strong-beats-on-the-chord') : op.op === 'shuffle' ? msg('writing-shuffle') : ax ? msg('writing-lane-amount', { name: LANES[op.op][0], amount: say1(ax, op.v) }) : nice(op.op); };
function transforms(x) {
  if (!bridge()) return [h('p', { class: 'none' }, failed ? msg('writing-the-transforms-did-not-load', { failed }) : msg('writing-getting-the-transforms'))];
  const p = x.pat(), st = state(x), k = laneKey(), ax = axis(W.op), cells = vals(st, k).length / st.bars, stale = p.shaped && !on(p) && !live.has(key(x)), tiles = BR.meta.deck[W.group] || [], any = on(p), pads = x.drum ? [[-1, msg('writing-every-drum')], ...x.names.map((n, i) => [i, n])] : null;
  const change = f => alter(x, f, 'TRANSFORM');
  return [wide(mod(msg('writing-bar-by-bar'), stale && h('p', null, msg('writing-these-notes-were-changed-by-hand')), GROUPS.map(([name, ops]) => [name, ops.split(' ').filter(op => !(x.drum && axis(op).pitch))]).filter(q => q[1].length).map(([name, ops]) => row(h('b', null, name), ops.map(op => btn(LANES[op][0], () => { W.op = op; paint(); }, { k: 'lane:' + op, on: W.op === op, cls: usedBy(st, op) ? 'has' : '' })))))),
    mid(mod(LANES[W.op][0], h('p', null, msg('writing-draw-it-under-the-notes')), set(h('b', null, msg('writing-cells-a-bar')), choice(msg('writing-cells-a-bar'), [1, 2, 4, 8, 16].map(n => [n, String(n)]), cells, n => change(q => { const v = vals(q, k), m = q.bars * n; q.grids[k] = n; q.lanes[k] = Array.from({ length: m }, (_, i) => v[Math.floor(i * v.length / m)]); })),
      st.bars > 1 && [h('b', null, msg('writing-repeats-every')), pick(msg('writing-repeats-every'), [[0, msg('writing-does-not-repeat')], ...[1, 2, 4, 8].filter(n => n < st.bars).map(n => [n, msg('count-bars', { count: n })])], st.every[k] || 0, n => change(q => { q.every[k] = n; if (n) { const v = vals(q, k), c = v.length / q.bars; q.lanes[k] = v.map((_, i) => v[i % (n * c)]); } }))],
      pads && [h('b', null, msg('writing-on')), pick(msg('writing-on'), pads, W.pad, v => { W.pad = v; paint(); })]), row(btn(msg('writing-clear-this-lane'), () => change(q => { delete q.lanes[k]; delete q.every[k]; }), { off: !does(st, k) })))),
    mid(mod(msg('writing-the-whole-of-it'), set(h('b', null, msg('writing-bars')), choice(msg('writing-bars'), [1, 2, 4, 8].filter(n => n * x.spb <= 256).map(n => [n, String(n)]), st.bars, n => change(q => { const m = Object.fromEntries(Object.keys(q.lanes).map(l => [l, vals(q, l)])); for (const l in m) { const c = m[l].length / q.bars; q.lanes[l] = Array.from({ length: n * c }, (_, i) => q.every[l] ? m[l][i % (q.every[l] * c)] : m[l][i] ?? axis(opOf(l)).ident); } q.bars = n; q.locked = q.locked.filter(b => b < n); })),
      !x.drum && [h('b', null, msg('writing-strong-beats')), choice(msg('writing-strong-beats'), [[true, msg('writing-on-the-chord')], [false, msg('writing-free')]], st.fit !== false, v => change(q => { q.fit = v; }))],
      st.bars > 1 && [h('b', null, msg('writing-leave-alone')), h('div', { class: 'wrow', style: { margin: 0 } }, Array.from({ length: Math.min(16, st.bars) }, (_, b) => btn(String(b + 1), () => change(q => { q.locked = q.locked.includes(b) ? q.locked.filter(v => v !== b) : q.locked.concat(b); }), { on: st.locked.includes(b), say: msg('writing-leave-bar-as-written', { value: (b + 1) }), k: 'lock:' + b })))]),
      row(btn(msg('writing-surprise-me'), () => { const l = x.drum ? BR.meta.surpriseDrums : BR.meta.surpriseMelodic; change(q => { q.ops = O.clone(l[Math.floor(Math.random() * l.length)]); }); }), btn(msg('writing-keep'), () => { const q = O.clone(x.pat()); delete q.shaped; x.run('pattern.put', { pattern: q }); say(msg('writing-these-are-the-written-notes-now')); paint(); }, { off: !any, title: msg('writing-the-notes-stay-as-they-sound') }), btn(msg('writing-take-off'), () => change(q => { q.lanes = {}; q.every = {}; q.ops = []; q.locked = []; q.bars = clamp(Math.ceil(q.len / x.spb), 1, 16); }), { off: !any, cls: 'bad', title: msg('writing-back-to-the-notes-as-they') })))),
    vast(mod(msg('writing-put-on-whole'), st.ops.length > 0 && row(h('b', null, msg('writing-on-now')), st.ops.map((op, i) => btn([wordOf(op), icon('close', 11)], () => change(q => { q.ops.splice(i, 1); }), { k: 'off:' + i, on: true, say: msg('writing-take-off-one', { change: wordOf(op) }) }))), row(choice(msg('writing-put-on-whole'), [['time', msg('writing-group-time')], ['pitch', msg('writing-group-pitch')], ['order', msg('writing-group-order')], ['shape', msg('writing-group-shape')]].filter(q => q[0] !== 'pitch' || !x.drum), W.group, v => { W.group = v; paint(); })), row(tiles.map((t, i) => btn(TILES[t.title] || t.title, () => change(q => { q.ops.push({ op: t.op, ...t.args, ...(t.op === 'shuffle' ? { v: 1 + Math.floor(Math.random() * 98) } : {}) }); }), { k: 'tile:' + W.group + i })))))];
}
/** the lane under the notes */
function shapeLane(x) {
  const k = laneKey(), ax = axis(W.op); let held = null; const now = () => held || state(x);
  const draw = (c, w, H) => { const st = now(), v = vals(st, k), n = v.length, cw = x.x(x.spb * st.bars) / n, y = f => 6 + (1 - f) * (H - 12), zero = y(v2f(ax, ax.ident)); c.font = FONT; c.textBaseline = 'middle'; c.textAlign = 'center';
    for (const b of st.locked) { c.fillStyle = '#dde1e1'; c.fillRect(x.x(b * x.spb), 0, x.x(x.spb), H); }
    for (let i = 0; i <= n; ++i) { c.fillStyle = i % (n / st.bars) ? '#e2e6e6' : '#b9c0c0'; c.fillRect(i * cw, 0, 1, H); }
    v.forEach((q, i) => { const at = y(v2f(ax, q)), idle = Math.abs(q - ax.ident) < 1e-6; c.globalAlpha = idle ? 0.35 : 1; c.fillStyle = x.col; c.beginPath(); c.roundRect(i * cw + 2, Math.min(at, zero) - 1.5, Math.max(2, cw - 4), Math.max(3, Math.abs(at - zero) + 3), 3); c.fill(); c.globalAlpha = 1;
      if (!idle && cw > 34) { const t = say1(ax, q), tw = c.measureText(t).width + 8; if (tw < cw - 2) { const ty = clamp(at < zero ? at - 9 : at + 10, 8, H - 8); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(i * cw + cw / 2 - tw / 2, ty - 7, tw, 14); c.fillStyle = INK; c.fillText(t, i * cw + cw / 2, ty + 0.5); } } }); c.textAlign = 'left'; };
  const down = (ev, at) => { const id = gesture(), st = O.clone(state(x)); held = st; let last = null; st.lanes[k] = vals(st, k); st.grids[k] = st.lanes[k].length / st.bars;
    const put = e => { const a = at(e), v = st.lanes[k], c = st.grids[k], i = clamp(Math.floor(a.s / x.spb * c), 0, v.length - 1), f = 1 - (a.y - 6) / (a.H - 12), from = last || { i, f }, dir = i >= from.i ? 1 : -1, ev = st.every[k] ? st.every[k] * c : 0;
      for (let j = from.i; ; j += dir) { const g = i === from.i ? f : from.f + (f - from.f) * (j - from.i) / (i - from.i); for (let z = 0; z < v.length; ++z) if ((z === j || ev && z % ev === j % ev) && !st.locked.includes(Math.floor(z / c))) v[z] = f2v(ax, g); if (j === i) break; } last = { i, f }; remake(x, st, 'TRANSFORM', id); };
    put(ev); x.drag(ev, put); };
  return { name: LANES[W.op][0], note: W.pad >= 0 && x.drum ? x.names[W.pad] : '', H: 84, draw, down };
}

// ======================================================================= As it plays: the rules, and settings step by step
const heardAs = new Map(); // (what the engine makes of a pattern, by the pattern)
function plays(x) { const p = x.pat(), k = key(x), was = heardAs.get(k), id = JSON.stringify([p.notes.length, p.mangles, p.lanes.filter(l => /^MANGLE/.test(l.dst)), mark(p)]); if (was && was.id === id) return was.notes; const keep = { id, notes: was ? was.notes : null }; heardAs.set(k, keep); if (heardAs.size > 12) heardAs.delete(heardAs.keys().next().value);
  Promise.resolve(M.render(x.t, x.pi)).catch(() => null).then(r => { keep.notes = Array.isArray(r) ? r : L.localBake(S(), x.t, x.pi); x.redraw(); }); return keep.notes; }
const laneName = dst => { const m = /^MANGLE (\d+) (\w+)$/.exec(dst); return m ? null : nice(A.laneDstLabel(dst)); };
const nameLane = (x, l) => { const m = /^MANGLE (\d+) (\w+)$/.exec(l.dst), r = m && x.pat().mangles[+m[1]]; if (!r) return laneName(l.dst) || nice(l.dst); const q = D.mangleParams(S(), r).find(z => z[0] === m[2]); return RULES[r.type] + ', ' + nice(q ? q[1] : m[2]).toLowerCase(); };
function ruleSet(x, i) { const m = x.pat().mangles[i], par = D.mangleParams(S(), m), def = D.mangleDef(m.type), text = def.text != null || (m.p || {}).text != null, put = (id, v, merge) => { x.run('mangle.param', { i, k: id, value: v }, merge); };
  return mod(RULES[m.type], h('p', null, def.tip), set(text && [h('b', null, m.type === 'GROOVE' ? msg('writing-genre') : msg('writing-written-as')), h('input', { class: 'pl-in', 'aria-label': msg('writing-written-as'), value: (m.p || {}).text ?? '', onchange: e => { put('text', e.target.value); paint(); } })],
    par.map(([id, label, kind, a, b, d]) => { const v = (m.p || {})[id] ?? d, name = nice(label); return kind === 'o' ? [h('b', null, name), pick(name, a.map((w, j) => [j, nice(w)]), +v, q => { put(id, q); paint(); })] : sl(x, name, 'rule.' + i + '.' + id, +v, a, b, (q, merge) => { put(id, Math.round(q), merge); x.redraw(); }, { step: 1, def: d }); })),
    row(h('span', null, msg('writing-move-one-step-by-step')), pick(msg('writing-which-setting-to-move'), [['', msg('writing-choose')], ...par.map(q => [q[0], nice(q[1])])], '', id => { if (!id) return; x.run('lane.add', { dst: 'MANGLE ' + i + ' ' + id }); W.lane = x.pat().lanes.length - 1; paint(); }))); }
function rules(x) {
  const p = x.pat(), list = p.mangles, i = clamp(W.rule, 0, Math.max(0, list.length - 1)), lanes = p.lanes; W.lane = lanes[W.lane] ? W.lane : lanes.length ? 0 : -1; const l = lanes[W.lane], j = W.lane;
  const add = e => { const all = D.manglesFor(x.tr.mode), part = kind => all.filter(d => d.kind === kind).map(d => ({ label: RULES[d.type] || nice(d.type), note: d.tip, off: !x.can('mangle.add', { type: d.type }), go: () => { x.run('mangle.add', { type: d.type }); W.rule = x.pat().mangles.length - 1; paint(); } })); const box = menu(e.currentTarget, [{ head: msg('writing-makes-notes') }, ...part('gen'), { head: msg('writing-changes-the-notes') }, ...part('rew')], { label: msg('writing-add-a-rule') }); box.style.maxHeight = '70vh'; box.style.overflow = 'auto'; };
  const dsts = A.laneDsts(), free = d => !lanes.some(q => q.dst === d), opts = (label, f) => { const o = dsts.filter(d => f(d) && free(d)); return o.length ? h('optgroup', { label }, o.map(d => h('option', { value: d }, laneName(d) || d))) : null; };
  return [mod(msg('writing-rules'), h('p', null, list.length ? msg('writing-what-plays-is-drawn-over-the') : msg('writing-a-rule-changes-what-plays-each')),
      list.length > 0 && h('div', { class: 'wrow', role: 'list' }, list.map((m, q) => btn((q + 1) + ' ' + RULES[m.type], () => { W.rule = q; paint(); }, { k: 'rule:' + q, on: q === i, title: m.on ? '' : msg('writing-off') }))),
      row(btn([icon('plus', 13), msg('writing-add-a-rule')], add, { k: 'addrule', off: list.length >= 16 }), list[i] && [btn(list[i].on ? msg('writing-on') : msg('writing-off'), () => { x.run('mangle.bypass', { i }); paint(); }, { k: 'ruleon', on: !!list[i].on, say: msg('writing-switch-of', { name: RULES[list[i].type] }) }), btn(icon('back1', 13), () => { x.run('mangle.left', { i }); W.rule = i - 1; paint(); }, { k: 'ruleup', say: msg('writing-earlier'), title: msg('writing-earlier'), off: i < 1 }), btn(icon('fwd', 13), () => { x.run('mangle.right', { i }); W.rule = i + 1; paint(); }, { k: 'ruledown', say: msg('writing-later'), title: msg('writing-later'), off: i >= list.length - 1 }), btn(msg('app-remove'), () => { x.run('mangle.remove', { i }); paint(); }, { k: 'rulebin', cls: 'bad' })])),
    list[i] && ruleSet(x, i),
    mid(mod(msg('writing-a-setting-step-by-step'), lanes.length > 0 && row(lanes.map((q, n) => btn(nameLane(x, q), () => { W.lane = n; paint(); }, { k: 'steplane:' + n, on: n === j }))),
      row(h('select', { class: 'pl-pick', 'aria-label': msg('writing-add-a-setting-to-move'), 'data-k': 'addlane', style: { maxWidth: '100%', height: '31px', fontSize: '13px' }, onchange: e => { const d = e.target.value; if (!d) return; x.run('lane.add', { dst: d }); W.lane = x.pat().lanes.length - 1; paint(); } }, h('option', { value: '' }, msg('writing-add-one')), opts(msg('writing-the-sound'), d => /^(LEVEL|PAN|CUTOFF|RESONANCE|DRIVE|ENV|DECAY|AGE|SEND .|FM AMOUNT|BEND|EQ .*)$/.test(d)), opts(msg('writing-the-cube'), d => /^TABLE/.test(d)), ['A', 'B', 'C', 'D'].map((o, n) => opts(msg('moving-layer-number', { index: n + 1 }), d => d.startsWith('OP ' + o + ' '))), opts(msg('writing-the-player'), d => /STRIKE|PLUCK|BOW|REED|WIND|HEAD|HAND|PEDAL|MUTE|SHAKE|EMBOUCHURE|FLUTTER|VIBRATO|CONTACT|PICKUP|SOSTENUTO|VOWEL|SLIDE/.test(d) && !d.startsWith('OP ')), opts(msg('writing-everything-else'), d => !/^(LEVEL|PAN|CUTOFF|RESONANCE|DRIVE|ENV|DECAY|AGE|SEND .|FM AMOUNT|BEND|EQ .*|TABLE.*|OP [A-D] .*|MANGLE.*)$/.test(d) && !/STRIKE|PLUCK|BOW|REED|WIND|HEAD|HAND|PEDAL|MUTE|SHAKE|EMBOUCHURE|FLUTTER|VIBRATO|CONTACT|PICKUP|SOSTENUTO|VOWEL|SLIDE/.test(d)))),
      l && [set(h('b', null, msg('writing-between-steps')), pick(msg('writing-between-steps'), [['STEP', msg('writing-jumps')], ['GLIDE', msg('writing-glides')], ['CURVE', msg('writing-curves')], ['RISE', msg('writing-rises-in-each')], ['FALL', msg('writing-falls-in-each')]], l.shape || 'STEP', v => { x.run('lane.shape', { j, value: v }); paint(); }), l.shape && l.shape !== 'STEP' && sl(x, msg('writing-how-far'), 'lane.int', l.intensity ?? 50, 0, 100, (v, id) => { x.run('lane.intensity', { j, value: Math.round(v) }, id); x.redraw(); }), h('b', null, msg('writing-goes-round')), pick(msg('writing-goes-round'), [[0, msg('writing-again-and-again')], [1, msg('writing-once')], [2, msg('writing-there-and-back')]], ['LOOP', 'ONCE', 'PINGPONG'].indexOf(l.play || 'LOOP'), v => { x.run('lane.play', { j, v }); paint(); }), sl(x, msg('writing-steps'), 'lane.len', l.steps || x.pat().len, 1, Math.max(x.pat().len, l.steps || 0), (v, id) => { v = Math.round(v); x.run('lane.length', { j, value: v === x.pat().len ? 0 : v }, id); x.redraw(); }, { step: 1 })),
        row([[msg('writing-smoother'), 'lane.smooth'], [msg('writing-flip'), 'lane.invert'], [msg('writing-a-ramp'), 'lane.ramp'], [msg('writing-random'), 'lane.randomize', 1], [msg('writing-looser'), 'lane.humanize', 1], [msg('writing-clear'), 'lane.clear']].map(([w, id, seed]) => btn(w, () => { x.run(id, { j, ...(seed ? { seed: 1 + Math.floor(Math.random() * 9999) } : {}) }); paint(); }, { k: id })), btn(l.on === 0 ? msg('writing-off') : msg('writing-on'), () => { x.run('lane.on', { j }); paint(); }, { k: 'laneon', on: l.on !== 0, say: msg('writing-this-lane-on') }), btn(msg('app-remove'), () => { x.run('lane.remove', { j }); paint(); }, { k: 'lanebin', cls: 'bad' }))]))];
}
/** a setting's lane under the notes: a level for each step, none where nothing is drawn */
function stepLane(x) {
  const j = W.lane, l = () => x.pat().lanes[j];
  const draw = (c, w, H) => { const q = l(); if (!q) return; const y = v => 6 + (1 - v / 127) * (H - 12), cw = x.sw(); for (let i = 0; i <= x.grid; i += x.spb / 4) { c.fillStyle = i % x.spb ? '#e2e6e6' : '#b9c0c0'; c.fillRect(x.x(i), 0, 1, H); } c.fillStyle = '#d9dede'; c.fillRect(0, y(64), w, 1);
    const n = q.steps || q.vals.length; c.globalAlpha = q.on === 0 ? 0.4 : 1; for (let s = 0; s < Math.min(x.grid, n); ++s) { const v = q.vals[s]; if (v == null || v < 0) continue; c.fillStyle = x.col; c.beginPath(); c.roundRect(s * cw + 1.5, y(v), Math.max(2, cw - 3), H - 6 - y(v) + 3, 2); c.fill(); }
    if (q.shape && q.shape !== 'STEP' && A.laneShapedAt) { c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); let open = false; for (let px = 0; px < Math.min(w, n * cw); px += 2) { const v = A.laneShapedAt(q, px / cw); if (v == null || v < 0) { open = false; continue; } if (open) c.lineTo(px, y(v)); else c.moveTo(px, y(v)); open = true; } c.stroke(); } c.globalAlpha = 1; };
  const down = (ev, at) => { const id = gesture(); let last = null; const put = e => { const a = at(e), s = clamp(Math.floor(a.s), 0, l().vals.length - 1), v = clamp(Math.round((1 - (a.y - 6) / (a.H - 12)) * 127), 0, 127); if (last && last.s !== s) x.run('lane.line', { j, s0: last.s, s1: s, v0: last.v, v1: v }, id); else x.run('lane.set', { j, s, v }, id); last = { s, v }; }; put(ev); x.drag(ev, put); };
  return { name: nameLane(x, l()), note: '', H: 84, draw, down };
}

// ======================================================================= Subs
const LET = v => String.fromCharCode(65 + v), SUBS = x => x.pat().subs || [], nowSub = x => clamp(A.U.roll.sub | 0, 0, Math.max(0, SUBS(x).length - 1));
function subs(x) {
  const p = x.pat(), l = SUBS(x), k = nowSub(x), u = l[k], pk = x.sel().map(i => p.notes[i]).filter(Boolean), type = u && E.subType(u), go = (id, a) => { x.run(id, a); paint(); };
  const make = () => { let r; if (pk.length) { const s = Math.min(...pk.map(n => n.s)), e = Math.max(...pk.map(n => n.s + Math.max(1, Math.ceil(x.drum ? 1 : n.l)))); r = { s, len: Math.min(e, p.len) - s, lo: Math.min(...pk.map(n => n.n)), hi: Math.max(...pk.map(n => n.n)) }; } if (!r || !x.can('sub.add', r)) { W.box = !W.box; paint(); return; } go('sub.add', r); };
  const at = n => [n.s, n.n], inside = u ? pk.filter(n => E.subInside(u, n)) : [], word = n => x.drum ? x.names[n.n] : M.noteName(n.n), lines = u && type === 'LINKS' ? E.subLines(p, k) : [], groups = u && type === 'LINKS' ? E.subGroups(p, k) : [];
  const out = [mod(msg('writing-subs'), h('p', null, W.box ? msg('writing-drag-a-box-on-the-notes') : msg('writing-box-help', { empty: l.length ? 'no' : 'yes' })), row(l.map((_, i) => btn(msg('writing-sub', { index: (i + 1) }), () => { go('sub.pick', { k: i }); }, { k: 'sub:' + i, on: i === k })), btn([icon('plus', 13), pk.length ? msg('writing-of-what-is-chosen') : msg('writing-draw-a-box')], make, { k: 'newsub', on: W.box || null, off: l.length >= E.SUB_MAX })))];
  if (!u) return out;
  out.push(mid(mod(msg('writing-sub', { index: (k + 1) }), set(h('b', null, msg('writing-its-notes')), choice(msg('writing-its-notes'), window.S88SubTypes.LIST.map(q => [q.id, TYPES[q.id] || nice(q.name)]), type, v => go('sub.type', { k, type: v }))), row(type !== 'LIFE' && btn(msg('writing-change-a-few'), () => go('sub.mutate', { k, seed: 1 + Math.floor(Math.random() * 65000) }), { title: msg('writing-some-notes-move-some-change-loudness') }), btn(msg('writing-make-it-plain-notes'), () => go('sub.dissolve', { k }), { title: msg('writing-keep-what-is-shown-and-take') })))));
  if (type !== 'LIFE') { const v = u.sel || 0; out.push(mod(msg('writing-each-time-round'), row(u.vars.map((q, i) => btn(LET(i) + (q.rep > 1 ? ' \u00d7' + q.rep : ''), () => go('sub.show', { k, v: i }), { k: 'var:' + i, on: i === v, say: msg('writing-version', { value: LET(i) }) })), btn(icon('plus', 13), () => go('sub.addVar', { k }), { k: 'addvar', say: msg('writing-add-an-empty-version'), title: msg('writing-add-an-empty-version'), off: !x.can('sub.addVar', { k }) })),
    set(...sl(x, msg('writing-version-plays', { version: LET(v) }), 'rep', u.vars[v].rep, 1, 16, (q, id) => x.run('sub.rep', { k, v, value: Math.round(q) }, id), { step: 1, format: q => msg('count-times', { count: Math.round(q) }) })), row(btn(msg('writing-duplicate'), () => go('sub.dupVar', { k })), btn(msg('writing-earlier'), () => go('sub.moveVar', { k, v, to: v - 1 }), { off: v < 1 }), btn(msg('writing-later'), () => go('sub.moveVar', { k, v, to: v + 1 }), { off: v >= u.vars.length - 1 }), btn(msg('app-remove'), () => go('sub.delVar', { k, v }), { off: u.vars.length < 2, cls: 'bad' })))); }
  if (type === 'LINKS') { const X = W.link || (W.link = { when: 'PLAYS', then: 'PLAY', how: 'RANDOM', n: 1 });
    out.push(mod(msg('writing-some-notes-decide-for-others'), inside.length === 2 ? set(h('b', null, word(inside[0])), pick(msg('writing-link-when'), [['PLAYS', msg('writing-link-when-plays')], ['RESTS', msg('writing-link-when-rests')]], X.when, v => { X.when = v; paint(); }), h('b', null, word(inside[1])), pick(msg('writing-link-then'), [['PLAY', msg('writing-link-then-plays')], ['STOP', msg('writing-link-then-silent')]], X.then, v => { X.then = v; paint(); })) : h('p', null, msg('writing-choose-two-notes-in-the-box')), row(btn(msg('writing-join-these-two'), () => go('sub.line', { k, from: at(inside[0]), to: at(inside[1]), when: X.when, then: X.then }), { off: inside.length !== 2 }), lines.map((q, i) => btn([msg('writing-link', { from: word(q.from), to: word(q.to) }), icon('close', 11)], () => go('sub.unline', { k, from: at(q.from), to: at(q.to) }), { k: 'unline' + i, say: msg('writing-unlink', { from: word(q.from), to: word(q.to) }) })))),
      mod(msg('writing-only-some-of-these'), inside.length > 1 ? set(...sl(x, msg('writing-how-many-play'), 'gn', Math.min(X.n, inside.length), 1, inside.length, v => { X.n = Math.round(v); }, { step: 1 }), h('b', null, msg('writing-which')), pick(msg('writing-which'), [['RANDOM', msg('writing-at-random')], ['IN TURN', msg('writing-in-turn')], ['SHUFFLE', msg('writing-shuffled')]], X.how, v => { X.how = v; paint(); })) : h('p', null, msg('writing-choose-several-notes-in-the-box')), row(btn(msg('writing-group-these'), () => go('sub.group', { k, notes: inside.map(at), how: X.how, n: X.n }), { off: inside.length < 2 }), groups.map(q => btn([msg('writing-group', { value: q.g }), icon('close', 11)], () => go('sub.ungroup', { k, g: q.g }), { k: 'ungroup' + q.g, say: msg('writing-ungroup', { value: q.g }) }))))); }
  if (type === 'LIFE') { const f = LIFE().of(u), Q = window.S88Automata, put = (a, merge) => { x.run('sub.life', { k, ...a }, merge); }, one = a => { put(a); paint(); }, s1 = (label, id, lo, hi, o) => sl(x, label, 'life.' + id, f[id], lo, hi, (v, m) => { put({ [id]: Math.round(v) }, m); x.redraw(); }, { step: 1, ...o }), rule = Q.RULES.find(r => r.rule === f.rule);
    out.push(mod(msg('writing-cells-that-live-by-a-rule'), h('p', null, rule ? rule.about : f.rule), set(h('b', null, msg('writing-rule')), pick(msg('writing-rule'), (rule ? [] : [[f.rule, f.rule]]).concat(Q.RULES.map(r => [r.rule, nice(r.name)])), f.rule, v => { const r = Q.RULES.find(q => q.rule === v); one({ rule: v, shape: r.from, fill: r.fill }); }), h('b', null, msg('writing-begins-as')), pick(msg('writing-begins-as'), [['', msg('writing-what-is-drawn')], ...Q.shapesFor(f.rule).map(q => [q.id, nice(q.name || q.id)])], '', v => v && one({ shape: v })), h('b', null, msg('writing-at-its-end')), pick(msg('writing-at-its-end'), [['AGAIN', msg('writing-begins-again')], ['NEW', msg('writing-begins-anew')], ['HOLD', msg('writing-stays')]], f.end, v => one({ end: v }))), row(btn(msg('writing-another'), () => one({ shape: 'random', seed: 1 + Math.floor(Math.random() * 99999) }), { title: msg('writing-a-new-first-picture-at-random') }))),
      mod(msg('writing-as-notes'), set(!x.drum && [h('b', null, msg('writing-keys')), pick(msg('writing-keys'), [['SCALE', msg('writing-in-the-key')], ['FIVE', msg('writing-five-of-them')], ['ALL', msg('writing-all-twelve')]], f.keys, v => one({ keys: v }))], s1(msg('writing-times-each'), 'every', 1, 16), s1(msg('writing-steps-a-cell'), 'step', 1, 16), s1(msg('writing-at-once'), 'most', 1, 16), s1(msg('writing-loudness'), 'v', 1, 127)), row([[msg('writing-joined-up'), 'join'], [msg('writing-all-as-loud'), 'flat'], [msg('writing-only-new-ones'), 'fresh'], [msg('writing-edges-meet'), 'wrap']].map(([w, id]) => btn(w, () => one({ [id]: f[id] ? 0 : 1 }), { on: !!f[id] }))))); }
  return out;
}
/** a box's place on the grid: [left, top, width, height], or null when its rows are folded away */
function boxOf(x, u) { const r = x.rows.map((n, i) => n >= u.lo && n <= u.hi ? i : -1).filter(i => i >= 0); return r.length ? [x.x(u.s), r[0] * x.RH(), x.x(u.len), (r[r.length - 1] - r[0] + 1) * x.RH()] : null; }
const TAG = 18;
function drawSubs(x, c) { const open = shown(x) && W.tab === 'subs', k = nowSub(x); c.font = FONT; c.textBaseline = 'middle';
  SUBS(x).forEach((u, i) => { const b = boxOf(x, u); if (!b) return; const mine = open && i === k, own = window.S88SubTypes.of(u).own, name = own ? msg('writing-sub', { index: i + 1 }) : msg('writing-sub-version', { index: i + 1, version: LET(u.sel || 0) }), tw = Math.min(c.measureText(name).width + 12, b[2]),
    // (its name stands on the box, so that the first note is seen. While Subs are open it is in the box, where it is taken hold of)
    top = !open && b[1] >= TAG ? b[1] - TAG + 3 : b[1];
    if (own) { const pass = (M.trackState && M.trackState[x.t] && M.trackState[x.t].pass) | 0; let l = []; try { l = window.S88SubTypes.of(u).notes(S(), x.drum, u, A.playStep(x.t) == null ? 0 : pass, x.tr); } catch (e) { l = []; } c.fillStyle = x.col; c.globalAlpha = 0.62; for (const n of l) { const r = x.rowOf(n.n); if (r >= 0) { c.beginPath(); c.roundRect(x.x(n.s) + 1.5, r * x.RH() + 2, Math.max(3, x.x(x.drum ? 1 : n.l) - 3), x.RH() - 4, 3); c.fill(); } } c.globalAlpha = 1; }
    c.strokeStyle = INK; c.lineWidth = mine ? 2 : 1.25; c.setLineDash(mine ? [] : [5, 3]); c.strokeRect(b[0] + 1, b[1] + 1, b[2] - 2, b[3] - 2); c.setLineDash([]); c.fillStyle = mine ? INK : '#6a7073'; c.fillRect(b[0], top, tw, TAG - 3); c.save(); c.beginPath(); c.rect(b[0], top, tw, TAG); c.clip(); c.fillStyle = '#fff'; c.fillText(name, b[0] + 6, top + (TAG - 3) / 2 + 0.5); c.restore();
    if (mine) { c.fillStyle = INK; c.fillRect(b[0] + b[2] - 9, b[1] + b[3] - 9, 9, 9);
      if (E.subType(u) === 'LINKS') { const mid = n => [x.x(n.s + 0.5), (x.rowOf(n.n) + 0.5) * x.RH()]; c.strokeStyle = '#d9541e'; c.lineWidth = 2; for (const q of E.subLines(x.pat(), i)) { const [a, d] = mid(q.from), [e, f] = mid(q.to); c.beginPath(); c.moveTo(a, d); c.quadraticCurveTo((a + e) / 2, Math.min(d, f) - 18, e, f); c.stroke(); c.beginPath(); c.arc(e, f, 3.5, 0, 7); c.fillStyle = '#d9541e'; c.fill(); } } } }); }
/** a press while Subs are open: a new box, or the chosen one moved or sized. True when it was one of those */
function subDown(x, ev, w) {
  const rowAt = y => clamp(Math.floor(y / x.RH()), 0, x.rows.length - 1), rect = (a, z) => { const n1 = x.rows[rowAt(a.Y)], n2 = x.rows[rowAt(z.Y)], s = Math.floor(Math.min(a.s, z.s)); return { s, len: Math.max(1, Math.min(x.pat().len, Math.floor(Math.max(a.s, z.s)) + 1) - s), lo: Math.min(n1, n2), hi: Math.max(n1, n2) }; };
  if (W.box) { let z = w; W.ghost = rect(w, w); x.drag(ev, e => { z = x.where(e); W.ghost = rect(w, z); }, () => { const r = W.ghost; W.ghost = null; W.box = false; if (x.can('sub.add', r)) x.run('sub.add', r); else say(msg('writing-a-sub-can-t-overlap-another')); }); return true; }
  const l = SUBS(x); for (let i = l.length; i--;) { const b = boxOf(x, l[i]), u = l[i]; if (!b) continue; const corner = i === nowSub(x) && Math.abs(w.X - b[0] - b[2] + 5) < 11 && Math.abs(w.Y - b[1] - b[3] + 5) < 11, tag = w.X >= b[0] && w.X < b[0] + Math.min(56, b[2]) && w.Y >= b[1] && w.Y < b[1] + TAG - 2; if (!corner && !tag) continue;
    x.run('sub.pick', { k: i }); const r0 = E.subRect(u), topRow = x.rowOf(u.hi) >= 0 ? x.rowOf(u.hi) : rowAt(b[1]); let r = r0;
    x.drag(ev, e => { const z = x.where(e); if (corner) { const n = x.rows[rowAt(z.Y)]; r = { ...r0, len: clamp(Math.floor(z.s) + 1 - r0.s, 1, x.pat().len - r0.s), ...(x.drum ? { hi: Math.max(r0.lo, n) } : { lo: Math.min(r0.hi, n) }) }; } else { const hi = x.rows[clamp(topRow + rowAt(z.Y) - rowAt(w.Y), 0, x.rows.length - 1)], d = x.drum ? hi - x.rows[topRow] : hi - r0.hi; r = { ...r0, s: clamp(r0.s + Math.floor(z.s) - Math.floor(w.s), 0, x.pat().len - r0.len), lo: r0.lo + d, hi: r0.hi + d }; } W.ghost = r; },
      () => { W.ghost = null; if (JSON.stringify(r) === JSON.stringify(r0)) return; const id = corner ? 'sub.resize' : 'sub.move', a = corner ? { k: i, ...r } : { k: i, s: r.s, lo: r.lo }; if (x.can(id, a)) x.run(id, a); else say(msg('writing-it-doesn-t-fit-there')); }); return true; }
  return false;
}

// ======================================================================= what the editor asks for
/** what stays on the notes, each with a button in the bar: its name, its sign, what it is */
const TABS = window.S88L10n.table(() => ([
  ['transforms', msg('writing-tabs-transforms'), 'ntransforms', msg('notes-transforms-about')],
  ['plays', msg('writing-rules'), 'nrules', msg('notes-rules-about')],
  ['subs', msg('writing-tabs-subs'), 'nsubs', msg('notes-subs-about')]
])), MAKE = { transforms, plays: rules, subs };
Object.assign(P.ICONS, { ntransforms: { lines: 'M4 20V11M9 20V5M14 20v-7M19 20V8' }, nrules: { lines: 'M4 8a8 6 0 0 1 14-1M18 3v4h-4M20 16a8 6 0 0 1-14 1M6 21v-4h4' }, nsubs: { lines: 'M4 5h16v14H4zM8 9h4v2H8zM13 13h4v2h-4z' } });
/** has: there is something of it on these notes already */
const has = (x, k) => { const p = x.pat(); return k === 'transforms' ? !!p.shaped : k === 'plays' ? p.mangles.length + p.lanes.length > 0 : (p.subs || []).length > 0; };
/** for the toolbar: a button for each, that opens it beside the notes */
const toggles = x => TABS.map(([k, name, sign, about]) => { const open = shown(x) && W.tab === k; return h('button', { type: 'button', class: 'pl-b' + (has(x, k) ? ' has' : ''), 'data-k': 'notes:' + k, 'aria-pressed': String(open), title: about,
  onclick: () => { x.front(); W.on = !open; W.tab = k; W.box = false; paint(); } }, icon(sign, 18, 1.9), h('span', null, name)); });
const chord = () => clamp(A.U.roll.chord | 0, 0, M.CHORDS.length - 1);
function panel(x) {
  if (!shown(x)) return null;
  if (!MAKE[W.tab]) W.tab = 'transforms';
  const name = TABS.find(q => q[0] === W.tab)[1];
  return h('div', { class: 'nemore', role: 'group', 'aria-label': name }, h('div', { class: 'top' }, h('h3', null, name), h('span', { class: 'sp' }), h('button', { type: 'button', class: 'pl-b', 'data-k': 'notes:close', 'aria-label': msg('app-close'), title: msg('app-close'), onclick: () => { W.on = W.box = false; paint(); } }, icon('close', 16))),
    h('div', { class: 'wms', 'data-scroll': 'more:' + W.tab }, MAKE[W.tab](x)));
}
const low = x => !shown(x) ? null : W.tab === 'transforms' && BR ? (x.drum && axis(W.op).pitch && (W.op = 'stacc'), shapeLane(x)) : W.tab === 'plays' && x.pat().lanes[W.lane] ? stepLane(x) : null;
/** drawn on the grid before the notes, and after them */
const under = (x, c) => { if (!shown(x) || W.tab !== 'transforms') return; const st = live.get(key(x)) || on(x.pat()); if (!st) return; c.strokeStyle = '#7d8485'; c.lineWidth = 1; for (let s0 = 0; s0 < x.grid; s0 += Math.max(1, st.len)) for (const n of st.notes) { const r = x.rowOf(n.n); if (r >= 0 && s0 + n.s < x.grid) c.strokeRect(x.x(s0 + n.s) + 1.5, r * x.RH() + 2.5, Math.max(4, x.x(x.drum ? 1 : n.l) - 3), x.RH() - 5); } };
const place = window.S88DawNotePlace?.(g, n => pitches(n)); // (where the keyboard is among the notes: ui/daw-note-place.js)
const over = (x, c) => { place?.draw(x, c); if (SUBS(x).length) drawSubs(x, c); if (W.ghost && shown(x)) { const b = boxOf(x, W.ghost); if (b) { c.strokeStyle = INK; c.lineWidth = 2; c.setLineDash([4, 3]); c.strokeRect(...b); c.setLineDash([]); } }
  if (shown(x) && W.tab === 'plays' && x.pat().mangles.some(m => m.on)) { const l = plays(x); if (l) { c.strokeStyle = INK; c.lineWidth = 1.5; c.fillStyle = 'rgba(28,30,33,.16)'; for (const n of l) { const r = x.rowOf(n.n); if (r < 0 || n.s >= x.grid) continue; c.beginPath(); c.roundRect(x.x(n.s + (n.o || 0) / 100) + 2, r * x.RH() + 2.5, Math.max(4, x.x(x.drum ? 1 : n.l) - 4), x.RH() - 5, 3); c.fill(); c.stroke(); } } } };
/** true while the notes you wrote are only a guide: what plays is drawn over them */
const faint = x => shown(x) && W.tab === 'plays' && x.pat().mangles.some(m => m.on);
const down = (x, ev, w) => shown(x) && W.tab === 'subs' && subDown(x, ev, w);
/** the pitches a press writes */
const pitches = (n, quiet) => { const kind = M.CHORDS[chord()]; if (kind === 'NOTE') return [n]; const l = window.S88Chords.rollPitches(n, { key: S().key || 0, scale: S().scale }, kind).filter(q => q >= 0 && q <= 127); if (l.length || quiet) return l.length ? l : [n]; say(msg('writing-one-note-that-key-has-no', { value: CHORDS[kind].toLowerCase() })); return [n]; };
return { shown, toggles, menus: change, panel, low, under, over, faint, down, quit: () => { W.ghost = null; }, pitches, W };
};
})();
