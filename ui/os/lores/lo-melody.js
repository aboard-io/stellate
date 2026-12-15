// STELLATE 88: LO-RES THE MELODY ROOM (os/app/melody.js; HI-RES's os/hires/pages/v-melody.js), a finger's way. First
// the tune whole, small: a row a note of the scale (the home note amber), each bar's chord rows lit, the motif amber, a
// dot on each strong-beat note (green on the chord, red off it), the tune's line over it. A tap on it chooses a bar.
// Then the bar chosen, big: its eight eighths as buttons, each naming its note. A tap on an empty one puts a note there
// (the note before's pitch), a tap on a note chooses it, again takes it out. NOTE UP and NOTE DOWN move the note chosen
// a row, SHORTER and LONGER change its length. The lesson's rows round these are lo-studios.js's.
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, A = window.S88App, C = window.S88C, U = window.S88State.U, LO = /** @type {any} */ (V.lo);
if (!LO || !A.roomMelody) return;
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
const RH = 5, lo = { bar: 0 };
/** the tune whole, small: a tap chooses the bar @param {any} d */
const picture = d => ({ h: d.rows.length * RH + 4, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) => {
  const { BAR, CELL, CPB } = A.melodyCells, cells = d.bars * CPB, cw = w / cells, rows = /** @type {any[]} */ (d.rows);
  const rowOf = (/** @type {number} */ n) => rows.findIndex(r => r.n === n), X = (/** @type {number} */ s) => Math.round(x + s / CELL * cw);
  const playBar = d.play >= 0 ? Math.floor(d.play / BAR) : -1;
  G.fill(x, y, w, rows.length * RH, 'ink');
  rows.forEach((r, i) => { for (let b = 0; b < d.bars; ++b) { const ch = d.chords[b], bx = X(b * BAR), bw = X((b + 1) * BAR) - bx;
    if (ch && ch.pcs.includes(r.n % 12)) G.fill(bx, y + i * RH, bw, RH, b === playBar ? 'plusDk' : 'g4'); }
    if (r.home) G.fill(x, y + i * RH + RH - 1, w, 1, 'amber'); });
  for (let b = 0; b <= d.bars; ++b) G.fill(X(b * BAR) - (b === d.bars ? 1 : 0), y, 1, rows.length * RH, b === lo.bar || b === lo.bar + 1 ? 'white' : 'g8');
  const motifBars = new Set([0, ...d.motifs]), pts = /** @type {any[]} */ (d.notes).filter(q => rowOf(q.n) >= 0);
  for (const q of pts) G.fill(X(q.s) + 1, y + rowOf(q.n) * RH, Math.max(2, X(q.s + q.l) - X(q.s) - 1), RH, motifBars.has(Math.floor(q.s / BAR)) ? 'amber' : 'paper');
  pts.forEach((q, i) => { if (i) G.line(X(pts[i - 1].s) + 2, y + rowOf(pts[i - 1].n) * RH + RH / 2, X(q.s) + 2, y + rowOf(q.n) * RH + RH / 2, 'g8', 1); });
  if (d.play >= 0) G.fill(X(d.play), y, 1, rows.length * RH, 'white');
  K.region(x, y, w, rows.length * RH, { id: 'lo.rm.mel.tune', cursor: 'finger', tip: 'Choose a bar to write in',
    click: (/** @type {number} */ mx) => { lo.bar = K.clamp(Math.floor((mx - x) / (w / d.bars)), 0, d.bars - 1); } });
} });

LO.roomSurfaces = LO.roomSurfaces || {};
/** the melody room's rows and its own buttons @param {any} spec @param {any} st */
LO.roomSurfaces.melody = (spec, st) => {
  const d = A.roomMelody(); if (!d) return { rows: [], mine: [], start: '' };
  const { BAR, CELL, CPB } = A.melodyCells, live = U.room.phase !== 'show' && !d.demo, rows = /** @type {any[]} */ ([]);
  lo.bar = Math.min(lo.bar, d.bars - 1);
  const ch = d.chords[lo.bar], b0 = lo.bar * BAR;
  rows.push(picture(d));
  rows.push({ row: Array.from({ length: d.bars }, (_, b) => B('lo.melody.bar', { b }, String(b + 1) + ' ' + d.chords[b].name, null, { on: b === lo.bar, col: 'amber', ink: 'ink' })) });
  rows.push({ h: 34, row: Array.from({ length: CPB }, (_, k) => {
    const s = b0 + k * CELL, q = d.notes.find((/** @type {any} */ x) => x.s <= s && s < x.s + x.l), starts = !!q && q.s === s, label = starts ? q.name || nameOf(q.n) : q ? '-' : '·';
    if (!live) return { label, col: starts ? 'ink' : 'g5' };
    if (q && d.sel !== q.s) return B('room.melody.pick', { s: q.s }, label, null, { on: true, col: 'select' });
    if (q && !starts) return { label, col: 'g5' };
    if (starts) return B('room.melody.tap', { s, n: q.n }, label, null, { on: true, col: 'amber', ink: 'ink' });
    return B('room.melody.tap', { s, n: A.melodyPitchAt(s) }, label, null); }) });
  rows.push({ row: [B('room.melody.step', { d: -1 }, 'NOTE DOWN', 'down'), B('room.melody.step', { d: 1 }, 'NOTE UP', 'up'), B('room.melody.len', { d: -1 }, 'SHORTER', null), B('room.melody.len', { d: 1 }, 'LONGER', null)] });
  rows.push({ text: 'BAR ' + (lo.bar + 1) + ' · ' + (ch ? ch.num + ' ' + ch.name : '') + (d.range ? ' · RANGE ' + d.range.words : ''), col: 'ink' });
  const play = { cmd: 'room.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play' }, w = d.what, mine = [play];
  if (w === 'motif' || w === 'land' || !d.notes.length) mine.push({ cmd: 'room.melody.roll', label: 'ROLL', icon: 'dice' });
  else if (w === 'eight') mine.push({ cmd: 'room.melody.copy', label: 'COPY 1-4', icon: 'dup' });
  else if (w === 'bed' || U.room.finished) mine.push({ cmd: 'room.melody.bed', label: 'NEW BED', icon: 'chord' });
  else if (w === 'minor') mine.push({ cmd: 'room.melody.minor', label: d.minor ? 'MAJOR' : 'MINOR', icon: 'chord' });
  return { rows, mine, start: '' };
};
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const nameOf = (/** @type {number} */ n) => NAMES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
C.defs('lores', [
  { id: 'lo.melody.bar', args: { b: 'int' }, label: (c, a) => 'BAR ' + ((a.b | 0) + 1), noIcon: 'its number', tip: 'Write in this bar',
    when: (c, a) => !!A.roomMelody() && a.b >= 0 && a.b < A.roomMelody().bars, whyNot: () => 'Open the MELODY studio', on: (c, a) => lo.bar === a.b, gen: () => ({ b: 0 }), run: (c, a) => { lo.bar = a.b | 0; } },
]);
})();
