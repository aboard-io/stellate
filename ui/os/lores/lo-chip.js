// STELLATE 88: LO-RES CHIP (spec 63; HI-RES's CHIP, a finger's way). MACROS: a tab each (ARP, PITCH, VOL, DUTY,
// NOISE), the one picked as bars a finger draws (HI-RES's picture), its ticks added or dropped, its loop and release
// points and mode, STARTS and AUDITION. VOICES: each operator's chip voice, the clock, the mix, the tick, wave RAM drawn
// in 32 bars, the buzzer. A sound without a chip gets one, or starts from a program. Its own file.
(function () {
'use strict';
const K = window.S88K, V = window.S88V, U = V.U, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);
if (!LO || !LO.add) return;
const P = window.S88App.chipParts; // (os/app/chip.js)
const { MNAME, MODES, VOICES, CLOCKS, RATES, BUZZ, MIXES, BLEPS, STARTS, patchOf, chipOf, macOf, wramOf, liveTick, clamp } = P;
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
LO.EXCLUDE['sound.toChip'] = "SOUND's HI-RES button: LO-RES has CHIP among MORE's cards";
LO.EXCLUDE['chip.set'] = "a script's (SPL): a whole macro at once; the bars draw it a tick at a time";
LO.PATHS = LO.PATHS || {};
LO.PATHS['chip.op'] = [['chip.remove', {}]]; // (its buttons are VOICES' with no chip: one there, away first)
['chip.remove', 'chip.value', 'chip.voice', 'chip.tick', 'chip.set', 'chip.wram', 'chip.wave', 'chip.ratio', 'chip.mode', 'chip.bus'].forEach(id => { LO.PATHS[id] = LO.PATHS[id] || [['chip.add', {}]]; });
['chip.bar', 'chip.point', 'chip.clear'].forEach(id => { LO.PATHS[id] = LO.PATHS[id] || [['chip.add', {}], ['chip.tick', { mac: 0, d: 1 }]]; });
['chip.place', 'chip.record', 'chip.wander', 'cube.rec'].forEach(id => { LO.PATHS[id] = LO.PATHS[id] || [['chip.add', {}], ['chip.mac', { mac: 5 }], ['chip.tick', { mac: 5, d: 1 }]]; }); // (the CUBE tab, a tick on it)
LO.opts['chip.voice'] = () => VOICES.slice();
LO.SHEETS.chipStarts = () => ({ title: 'START THE CHIP FROM', items: STARTS.map((/** @type {any} */ q) => ({ label: q.name, cmd: 'chip.start', args: { name: q.name } })) });

// ======================================================================= MACROS
/** @param {Rect} r @param {LoPage} p */
function macros(r, p) {
  const b = LO.header(r, p), c = C.ctx(), ch = chipOf(c), rows = [];
  if (!ch) {
    rows.push(B('chip.add', {}, 'ADD A CHIP', 'plus'));
    rows.push({ head: 'OR START FROM A PROGRAM' });
    for (let i = 0; i < STARTS.length; i += 2) rows.push({ row: STARTS.slice(i, i + 2).map((/** @type {any} */ q) => B('chip.start', { name: q.name }, q.name, 'star')) });
    return LO.form('lo.chip.none', b, rows);
  }
  // (the cube registers, CUBE, CUBE Y and CUBE Z, are one tab, as HI-RES's: their ticks one path through the cube
  // (V.chip.tickDesc), the tick playing its point; each register's bars under it, the cube's places set a register at a time)
  const k = Math.min(5, clamp(U.chip.mac | 0, 0, MNAME.length - 1)), cube = k === 5, m = macOf(c, k), n = cube ? P.cubeLen(c) : m.v.length, tick = liveTick(c);
  rows.push({ row: MNAME.slice(0, 6).map((/** @type {string} */ nm, /** @type {number} */ q) => B('chip.mac', { mac: q }, nm, null, { on: k === q, col: 'select' })) }); // (the six tabs alone in their row: each name whole)
  // (the cube's point is the newest tick: a place tapped moves it there, a place held adds a tick there; REC records a
  // gesture of it as the ticks, WANDER walks them)
  if (cube) { if (n) rows.push(...LO.cube('lo.chip.k', V.chip.tickDesc(c, ch, tick), { h: Math.min(96, b.h - LO.ROW - 2 * LO.GAP), // (on the first screen under the tabs: its REC and WANDER a finger's size)
      mark: at => C.exec('chip.place', { i: P.cubeLen(C.ctx()), x: Math.round(at[0]), y: Math.round(at[1]), z: Math.round(at[2]), add: true }) }));
    [5, 6, 7].forEach(q => { rows.push({ text: MNAME[q], col: 'g5' }); rows.push({ h: 40, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => V.chip.bars(ch, q, x, y, w, h, { id: 'lo.chip.bars' + q, tick, small: true }) }); }); }
  else rows.push({ h: 96, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => V.chip.bars(ch, k, x, y, w, h, { id: 'lo.chip.bars', tick, small: w < 200 }) });
  rows.push({ row: [B('chip.tick', { mac: k, d: 1 }, 'TICK', 'plus'), B('chip.tick', { mac: k, d: -1 }, '', 'del', { w: 30 }), B('chip.clear', { mac: k }, '', 'init', { w: 30 }), B('sound.audition', {}, '', 'speaker', { w: 30, hold: (/** @type {boolean} */ on) => C.exec('sound.audition', { on }), on: !!U.drv.held, col: 'amber', ink: 'ink' })] });
  if (n) rows.push({ h: 34, row: [{ num: 'chip.point', args: { mac: k, key: 'loop' }, label: 'LOOP' }, { num: 'chip.point', args: { mac: k, key: 'rel' }, label: 'REL' }] });
  if (k < 2) rows.push(B('chip.mode', { mac: k, value: (m.mode | 0) ? 0 : 1 }, MODES[k][m.mode | 0], null, { tip: 'Tap for ' + MODES[k][(m.mode | 0) ? 0 : 1] }));
  rows.push({ head: 'START AGAIN FROM' });
  rows.push(B('lo.sheet', { kind: 'chipStarts' }, 'STARTS', 'star'));
  LO.form('lo.chip.m', b, rows);
}

// ======================================================================= VOICES
/** @param {Rect} r @param {LoPage} p */
function voices(r, p) {
  const b = LO.header(r, p), c = C.ctx(), ch = chipOf(c), rows = [];
  // (no chip yet: an operator becomes a chip voice in one step, chip.op, which makes the chip)
  if (!ch) { LO.form('lo.chip.v0', b, [{ row: [0, 1, 2, 3].map(q => B('chip.op', { k: q }, 'ABCD'[q] + ' CHIP', 'driver')) }]); return; }
  rows.push({ head: 'VOICES' });
  for (let q = 0; q < 4; ++q) rows.push({ row: [{ label: 'ABCD'[q], w: 20 }, { pick: 'chip.voice', args: { k: q }, label: 'VOICE', opts: VOICES }] });
  rows.push({ h: 34, row: [{ pick: 'chip.value', args: { key: 'clock' }, label: 'CLOCK', opts: CLOCKS }, { pick: 'chip.value', args: { key: 'mix' }, label: 'MIX', opts: MIXES }] });
  rows.push({ h: 34, row: [{ pick: 'chip.value', args: { key: 'rate' }, label: 'RATE', opts: RATES }, { num: 'chip.value', args: { key: 'sync' }, label: 'A 16TH' }] });
  rows.push({ h: 34, row: [{ pick: 'chip.value', args: { key: 'blep' }, label: 'BLEP', opts: BLEPS }, B('chip.bus', {}, 'BUS', null)] });
  rows.push({ head: 'WAVE RAM' });
  rows.push({ row: Array.from({ length: Math.min(8, wramOf(c).length + 1) }, (_, q) => B('chip.wave', { w: q }, q >= wramOf(c).length ? '+' : String(q), null, { col: 'select' })) });
  rows.push({ h: 64, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => V.chip.waveBars(ch, x, y, w, h, 'lo.chip.wram') });
  rows.push({ head: 'BUZZER' });
  rows.push({ h: 34, row: [{ pick: 'chip.value', args: { key: 'buzz' }, label: 'SHAPE', opts: BUZZ }, { num: 'chip.ratio', args: {}, label: 'RATIO' }] });
  rows.push({ h: 34, row: [{ num: 'chip.value', args: { key: 'sq' }, label: 'SQUARE' }, { num: 'chip.value', args: { key: 'semi' }, label: 'SEMI' }] });
  rows.push(B('chip.remove', {}, 'REMOVE THE CHIP', 'del'));
  LO.form('lo.chip.v', b, rows);
  void K;
}

LO.add({ key: 'chip', name: 'CHIP', icon: 'driver', tab: 'more', hi: 'chip', tip: 'Chip voices and macros, a tick at a time',
  views: [{ key: 'macros', name: 'MACROS', covers: ['cube.focus', 'chip.add', 'chip.start', 'chip.mac', 'chip.bar', 'chip.tick', 'chip.point', 'chip.mode', 'chip.clear', 'sound.audition', 'lo.sheet', 'chip.place', 'chip.record', 'chip.wander', 'cube.rec'] },
    { key: 'voices', name: 'VOICES', covers: ['chip.op', 'chip.voice', 'chip.value', 'chip.ratio', 'chip.wave', 'chip.wram', 'chip.remove', 'chip.bus'] }],
  draw(r, p) { if (LO.viewOf('chip') === 'voices') voices(r, p); else macros(r, p); } });
LO.FEATURES.chip = { 'the tick playing': 'chip' };
})();
