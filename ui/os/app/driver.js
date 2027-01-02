// STELLATE 88 core: DRIVER, the sound driver's table (docs/STELLATE88.md 39) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const clamp = Host.clamp, rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
// ======================================================================= the driver's shape (the song's patch.drv)
/** @type {DriverTab[]} */
const TABS = ['arp', 'wave', 'pulse', 'filter'];
const TNAME = ['ARP', 'WAVE', 'PULSE', 'FILTER'];
 // each table's colour in its picture
const RATES = ['50 HZ', '60 HZ', '2X', '4X', 'SYNC'];
const OPN = ['A', 'B', 'C', 'D'];
const MAXROWS = 32;
D.DRV_RATES = RATES;
/** @returns {DriverTable} */
const table = () => ({ ops: 1, rows: [] });
D.newDriver = () => ({ rate: 0, sync: 6, speed: 100, vib: { depth: 0, speed: 8, delay: 0 }, porta: 0, hr: 0, chord: 0, digi: 0, arp: table(), wave: table(), pulse: table(), filter: table() });
/** @type {(t: number, v: number, o?: Partial<DriverRow>) => DriverRow} */
const row = (t, v, o) => Object.assign({ t, c: 0, m: 0, v, f: 0, r: -1 }, o || {});
const loop = (/** @type {number} */ to) => ({ t: 1, c: 1, m: 0, v: to, f: 0, r: -1 });
const end = () => ({ t: 1, c: 2, m: 0, v: 0, f: 0, r: -1 });
// what a table can drive: WAVE the wave of an OSC or a PD (its shapes), PULSE the width of an OSC's pulse waves
/** @type {Record<number, string[]>} */
const DRIVES = { 1: ['OSC', 'PD'], 2: ['OSC'] };
const drivable = (/** @type {Partial<Patch>} */ pt, /** @type {number} */ tab, /** @type {number} */ k) => !!DRIVES[tab] && DRIVES[tab].includes(/** @type {string} */ (((pt.ops || [])[k] || /** @type {Partial<Operator>} */ ({})).type));
const allMask = (/** @type {Partial<Patch>} */ pt, /** @type {number} */ tab) => [0, 1, 2, 3].reduce((m, k) => m | (drivable(pt, tab, k) ? 1 << k : 0), 0);
// STARTS: a whole driver each (the factory patches carry fuller ones). WAVE and PULSE start on every operator they can drive
const arpOf = (/** @type {number[]} */ ...n) => ({ ops: 1, rows: n.map(x => row(1, x)).concat([loop(0)]) });
D.DRV_PRESETS = [
  { name: 'CHORD ARP', tip: 'A major chord on one voice: 0 4 7 round at 50 Hz', drv: { arp: arpOf(0, 4, 7) } },
  { name: 'MINOR ARP', tip: 'A minor chord on one voice: 0 3 7 round at 50 Hz', drv: { arp: arpOf(0, 3, 7) } },
  { name: 'OCTAVE BOUNCE', tip: 'Up an octave and down again, two ticks each', drv: { arp: { ops: 1, rows: [row(2, 0), row(2, 12), row(2, 24), row(2, 12), loop(0)] } } },
  { name: 'S84 DRUM', tip: 'A noise hit high up, then a tone that falls', drv: { wave: { ops: 1, rows: [row(2, 6), row(1, 3), row(1, 1)] }, arp: { ops: 1, rows: [row(2, 100, { m: 1 }), row(1, 0), row(1, -3), row(1, -6), row(1, -9), row(1, -12)] } } },
  { name: 'S84 KICK', tip: 'A pulse that drops two octaves in a few ticks', drv: { wave: { ops: 1, rows: [row(1, 3), row(1, 1)] }, arp: { ops: 1, rows: [row(1, 12), row(1, 0), row(1, -8), row(1, -16), row(1, -24)] } } },
  { name: 'PWM SWEEP', tip: 'A pulse whose width goes up and down, round and round', drv: { wave: { ops: 1, rows: [row(1, 3), end()] }, pulse: { ops: 1, rows: [row(1, 512), row(48, 32, { m: 1 }), row(48, -32, { m: 1 }), loop(1)] } } },
  { name: 'FILTER PLUCK', tip: 'The cutoff opens wide, then shuts in a few ticks', drv: { filter: { ops: 1, rows: [row(1, 112, { r: 50 }), row(14, -6, { m: 1 }), end()] } } },
  { name: 'FILTER SWEEP', tip: 'The cutoff opens from low, then closes slowly', drv: { filter: { ops: 1, rows: [row(1, 24, { r: 70 }), row(30, 3, { m: 1 }), row(60, -1, { m: 1 }), end()] } } },
  { name: 'VIBRATO', tip: 'Vibrato after a moment, the lead way', drv: { vib: { depth: 35, speed: 8, delay: 20 } } },
];
const PP = (/** @type {CommandCtx} */ c) => c.drum ? ['tracks', c.t, 'kit', Math.min(U.pad, (c.tr.kit || []).length - 1)] : ['tracks', c.t, 'patch'];
const patchOf = (/** @type {CommandCtx} */ c) => /** @type {Partial<Patch>} */ (O.get(c.s, PP(c)) || { ops: [] });
const drvOf = (/** @type {CommandCtx} */ c) => /** @type {Driver | null} */ (patchOf(c).drv || null);
const hasDrv = (/** @type {CommandCtx} */ c) => !!drvOf(c);
const rowsOf = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => { const d = drvOf(c); return d && d[TABS[k]] && Array.isArray(d[TABS[k]].rows) ? d[TABS[k]].rows : []; };
const DP = (/** @type {CommandCtx} */ c, /** @type {(string | number)[]} */ ...rest) => PP(c).concat('drv', ...rest);
/** @returns {[string, CommandArgs]} */
const needDrv = () => ['drv.add', {}];
// HIG 11: a row added, a setting moved or an operator chosen on a sound with no driver gives it one first, in the same undo step
const addDrv = (/** @type {CommandCtx} */ c) => hasDrv(c) ? [] : [O.set(DP(c), D.newDriver())];
const selOf = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => clamp(U.drv.row[k] | 0, 0, Math.max(0, rowsOf(c, k).length - 1));
const maskOf = (/** @type {CommandCtx} */ c, /** @type {number} */ tab) => { const d = drvOf(c); return d && d[TABS[tab]] ? d[TABS[tab]].ops | 0 : 1; };
const FLAGS = /** @type {[string, number, string][]} */ ([['S', 1, 'Sync: restart it with the operator before'], ['R', 2, 'Ring: its sign follows the operator before'], ['T', 4, 'Test: held at zero, silent'], ['M', 8, 'Mute: silent this row, still running']]);
// a row's value range, by its table and mode (LOOP: a row number)
const vRange = (/** @type {number} */ k, /** @type {Partial<DriverRow>} */ r) => r.c === 1 ? [0, MAXROWS - 1] : k === 0 ? (r.m ? [0, 127] : [-48, 48]) : k === 1 ? [-1, 12] : k === 2 ? (r.m ? [-512, 512] : [0, 4095]) : (r.m ? [-32, 32] : [0, 127]);
/** @type {Record<string, [number, number, number] | null>} */
const ROWKEYS = { t: [1, 64, 1], v: null, m: [0, 1, 0], r: [-1, 127, -1] };
// a row setting's range and default, but v's (its range is the row's: vRange)
const rowKey = (/** @type {string} */ key) => /** @type {[number, number, number]} */ (ROWKEYS[key]);
// the value a row's mode change starts from (a note near the middle, a width at the middle, a gentle sweep)
const modeStart = (/** @type {number} */ k, /** @type {number} */ m, /** @type {number} */ v) => k === 0 ? (m ? clamp(60 + v, 0, 127) : clamp(v - 60, -48, 48)) : k === 2 ? (m ? 32 : 2048) : (m ? 2 : 64);
const hex = (/** @type {number} */ n) => (n < 16 ? '0' : '') + n.toString(16).toUpperCase();
// the settings' ranges on the screen (the song's may be wider): [min, max, default]
/** @type {Record<string, number[]>} */
const DRV_RANGE = { rate: [0, 4, 0], sync: [1, 24, 6], speed: [25, 400, 100], digi: [0, 1, 0], 'vib.depth': [0, 400, 0], 'vib.speed': [2, 64, 8], 'vib.delay': [0, 255, 0],
  porta: [0, 400, 0], hr: [0, 3, 0], chord: [0, 8, 0] };
/** @type {Record<string, string>} */
const DRV_KEYS = { rate: 'Ticks a second: 50, 60, twice or four times 50, or with the tempo',
  sync: 'With SYNC: ticks a sixteenth note', speed: 'Every tick faster or slower, in percent', digi: 'The 4 bit digi trick: sixteen levels, about 8 kHz',
  'vib.depth': 'Vibrato depth, in cents each way', 'vib.speed': 'Vibrato speed: ticks a cycle', 'vib.delay': 'Ticks before the vibrato starts',
  porta: 'Portamento: cents a tick, in a straight line', hr: 'Hard restart: the note before lets go this many ticks early', chord: 'Notes struck together share one voice and cycle, ticks a note' };
// the note AUDITION holds: the pad's on a drum track, else C on the keyboard's octave
const auditionNote = (/** @type {CommandCtx} */ c) => c.drum ? U.pad : clamp(60 + (U.oct | 0) * 12, 24, 96);
C.need('driver.on', hasDrv, 'the music driver on the sound');
C.defs('driver', [
  { id: 'drv.add', whyNot: 'This sound has its tables already', args: {}, label: 'ADD A DRIVER', short: 'ADD A DRIVER', icon: 'plus', when: c => !hasDrv(c), tip: 'Give this sound a driver: four tick tables, all empty', gen: () => ({}),
    run: c => { Host.say('A driver for ' + (patchOf(c).name || 'the sound')); return [O.set(DP(c), D.newDriver())]; } },
  { id: 'drv.remove', args: {}, label: 'REMOVE THE DRIVER', short: 'REMOVE', icon: 'del', requires: ['driver.on'], needs: needDrv, tip: 'Take the driver off: the sound plays as it did before', gen: () => ({}),
    run: c => { Host.say('The driver is off'); return [O.set(DP(c), undefined)]; } },
  { id: 'drv.preset', whyNot: 'There is no preset of that name', args: { name: 'str' }, label: (c, a) => a.name || 'A START', icon: 'star', when: (c, a) => !!D.DRV_PRESETS.find(p => p.name === a.name),
    tip: (c, a) => (D.DRV_PRESETS.find(p => p.name === a.name) || {}).tip || 'A driver program', gen: (c, r) => ({ name: D.DRV_PRESETS[rnd(r, D.DRV_PRESETS.length)].name }),
    run: (c, a) => {
      const p = /** @type {DriverPreset} */ (D.DRV_PRESETS.find(x => x.name === a.name)), pt = patchOf(c), d = Object.assign(D.newDriver(), O.clone(p.drv));
      [1, 2].forEach(tab => { if (d[TABS[tab]].rows.length && allMask(pt, tab)) d[TABS[tab]].ops = allMask(pt, tab); }); // (on the operators it can drive)
      Host.say('Driver: ' + p.name); return [O.set(DP(c), d)];
    } },
  { id: 'drv.value', whyNot: 'There is no such setting', args: { key: 'str' }, label: 'A DRIVER SETTING', noIcon: 'a field', when: (c, a) => !!DRV_KEYS[a.key], tip: (c, a) => DRV_KEYS[a.key] || 'A driver setting',
    value: { path: (c, a) => DP(c, ...String(a.key).split('.')), prep: addDrv, min: (c, a) => (DRV_RANGE[a.key] || [0])[0], max: (c, a) => (DRV_RANGE[a.key] || [0, 1])[1], def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (DRV_RANGE[a.key] || [0, 1, 0])[2] },
    gen: (c, r) => { const keys = Object.keys(DRV_KEYS), key = keys[rnd(r, keys.length)], [lo, hi] = DRV_RANGE[key]; return { key, value: lo + rnd(r, hi - lo + 1) }; } },
  { id: 'drv.ops', args: { k: 'int', tab: 'int' }, label: 'THE OPERATORS IT DRIVES', noIcon: 'its letter',
    when: (c, a) => (a.tab === 1 || a.tab === 2) && (a.k === 4 ? allMask(patchOf(c), a.tab) > 0 : a.k >= 0 && a.k < 4 && (drivable(patchOf(c), a.tab, a.k) || !!((maskOf(c, a.tab) >> a.k) & 1))),
    whyNot: (c, a) => { const op = (patchOf(c).ops || [])[a.k] || {}; return a.k === 4 ? 'No operator here has a ' + (a.tab === 1 ? 'wave' : 'pulse') + ' for it to drive'
      : 'Operator ' + OPN[a.k | 0] + ' is ' + (op.type || 'OFF') + '. ' + TNAME[a.tab | 0] + ' drives ' + DRIVES[a.tab === 2 ? 2 : 1].join(' and ') + ' operators'; },
    on: (c, a) => { const m = maskOf(c, a.tab); return a.k === 4 ? m === allMask(patchOf(c), a.tab) && m > 0 : !!((m >> a.k) & 1); },
    tip: (c, a) => a.k === 4 ? TNAME[a.tab] + ' drives every operator it can' : TNAME[a.tab] + ' drives operator ' + OPN[a.k] + ', ' + (((patchOf(c).ops || [])[a.k] || {}).type || 'OFF'),
    gen: (c, r) => ({ tab: 1 + rnd(r, 2), k: rnd(r, 5) }),
    run: (c, a) => { const cur = maskOf(c, a.tab), nv = a.k === 4 ? allMask(patchOf(c), a.tab) : cur ^ (1 << a.k); return nv === cur ? [] : addDrv(c).concat([O.set(DP(c, TABS[a.tab], 'ops'), nv)]); } },
  { id: 'drv.row.sel', whyNot: (c, a) => 'The table has ' + rowsOf(c, a.tab).length + ' rows', args: { i: 'int', tab: 'int' }, label: 'A ROW', noIcon: 'its number', when: (c, a) => a.i >= 0 && a.i < rowsOf(c, a.tab).length, needs: (c) => hasDrv(c) ? ['drv.row.add', { tab: 0, c: 0 }] : needDrv(),
    tip: (c, a) => 'Row ' + hex(a.i | 0) + ' of ' + TNAME[a.tab | 0] + ': click to pick it', gen: (c, r) => { const k = rnd(r, 4), n = rowsOf(c, k).length; return n ? { tab: k, i: rnd(r, n) } : null; },
    run: (c, a) => { U.drv.row[a.tab] = a.i; U.drv.tab = a.tab; } },
  { id: 'drv.row.add', whyNot: () => 'A table holds ' + MAXROWS + ' rows', args: { c: 'int', tab: 'int' }, label: (c, a) => ['ADD A ROW', 'ADD A LOOP', 'ADD AN END'][a.c | 0], short: (c, a) => ['ROW', 'LOOP', 'END'][a.c | 0], icon: (c, a) => ['plus', 'loop', 'stop'][a.c | 0],
    when: (c, a) => a.tab >= 0 && a.tab < 4 && rowsOf(c, a.tab).length < MAXROWS,
    tip: (c, a) => ['A row after the one picked: a tick of the same', 'Go back to a row from here: the table loops', 'Stop here and hold the last row'][a.c | 0],
    gen: (c, r) => ({ tab: rnd(r, 4), c: rnd(r, 3) }),
    run: (c, a) => {
      const rows = rowsOf(c, a.tab), at = rows.length ? selOf(c, a.tab) + 1 : 0, prev = rows[at - 1];
      const it = a.c === 1 ? loop(0) : a.c === 2 ? end() : prev && !prev.c ? O.clone(prev) : row(1, a.tab === 1 ? ((patchOf(c).ops || [])[0] || /** @type {Partial<Operator>} */ ({})).wave || 0 : a.tab === 2 ? 2048 : a.tab === 3 ? 64 : 0);
      U.drv.row[a.tab] = at; U.drv.tab = a.tab;
      return addDrv(c).concat([O.insert(DP(c, TABS[a.tab], 'rows'), at, it)]);
    } },
  { id: 'drv.row.remove', whyNot: 'The table is empty', args: { tab: 'int' }, label: 'DELETE THE ROW', short: 'DEL', icon: 'del', when: (c, a) => hasDrv(c) && a.tab >= 0 && a.tab < 4 && rowsOf(c, a.tab).length > 0,
    needs: (c) => hasDrv(c) ? ['drv.row.add', { tab: 0, c: 0 }] : needDrv(), tip: 'Delete the row picked', gen: (c, r) => { const k = rnd(r, 4); return rowsOf(c, k).length ? { tab: k } : null; },
    run: (c, a) => { const at = selOf(c, a.tab); U.drv.row[a.tab] = Math.max(0, at - 1); return [O.remove(DP(c, TABS[a.tab], 'rows'), at)]; } },
  { id: 'drv.clear', whyNot: 'The table is empty', args: { tab: 'int' }, label: 'CLEAR THE TABLE', short: 'CLEAR', icon: 'init', when: (c, a) => hasDrv(c) && a.tab >= 0 && a.tab < 4 && rowsOf(c, a.tab).length > 0,
    needs: (c) => hasDrv(c) ? ['drv.row.add', { tab: 0, c: 0 }] : needDrv(), tip: (c, a) => 'Clear the ' + TNAME[a.tab | 0] + ' table: no rows', gen: (c, r) => { const k = rnd(r, 4); return rowsOf(c, k).length ? { tab: k } : null; },
    run: (c, a) => { U.drv.row[a.tab] = 0; return [O.set(DP(c, TABS[a.tab], 'rows'), [])]; } },
  { id: 'drv.row.value', whyNot: (c, a) => 'The table has ' + rowsOf(c, a.tab ?? 1).length + ' rows, and no such one', args: { i: 'int', key: 'str', tab: 'int' }, label: 'A ROW SETTING', noIcon: 'a field', when: (c, a) => { const r = rowsOf(c, a.tab)[a.i]; return !!r && ROWKEYS.hasOwnProperty(a.key); },
    needs: (c) => hasDrv(c) ? ['drv.row.add', { tab: 0, c: 0 }] : needDrv(),
    tip: (c, a) => (/** @type {Record<string, string>} */ ({ t: 'How many ticks the row lasts', m: ['Semitones over the note, or a note of its own', '', 'Set the width, or add to it each tick', 'Set the cutoff, or add to it each tick'][a.tab | 0] || 'Its mode',
      r: 'The resonance from this row on (KEEP leaves it)', v: ['Semitones, or the note', 'The wave from this row on', 'The width, or how much a tick', 'The cutoff, or how much a tick'][a.tab | 0] }))[a.key] || 'Turn one setting of a row',
    value: { path: (c, a) => DP(c, TABS[a.tab], 'rows', a.i, a.key), min: (c, a) => a.key === 'v' ? vRange(a.tab, rowsOf(c, a.tab)[a.i] || {})[0] : rowKey(a.key)[0],
      max: (c, a) => a.key === 'v' ? vRange(a.tab, rowsOf(c, a.tab)[a.i] || {})[1] : rowKey(a.key)[1], def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.key === 'v' ? (a.tab === 2 ? 2048 : a.tab === 3 ? 64 : 0) : rowKey(a.key)[2],
      also: (c, a, v) => { const r = rowsOf(c, a.tab)[a.i]; return a.key === 'm' && r && v !== r.m ? [O.set(DP(c, TABS[a.tab], 'rows', a.i, 'v'), modeStart(a.tab, v, r.v | 0))] : []; } },
    gen: (c, r) => { const k = rnd(r, 4), rows = rowsOf(c, k); if (!rows.length) return null; const i = rnd(r, rows.length), w = rows[i], key = ['t', 'v', k === 0 || k >= 2 ? 'm' : 't', k === 3 ? 'r' : 'v'][rnd(r, 4)];
      const rg = key === 'v' ? vRange(k, w) : rowKey(key); return { tab: k, i, key, value: rg[0] + rnd(r, rg[1] - rg[0] + 1) }; } },
  { id: 'drv.row.flag', whyNot: (c, a) => 'The table has ' + rowsOf(c, a.tab ?? 1).length + ' rows, and no such one', args: { bit: 'int', i: 'int' }, label: 'A WAVE FLAG', noIcon: 'its letter', when: (c, a) => !!rowsOf(c, 1)[a.i] && [1, 2, 4, 8].includes(a.bit),
    needs: (c) => hasDrv(c) ? ['drv.row.add', { tab: 1, c: 0 }] : needDrv(), on: (c, a) => !!(((rowsOf(c, 1)[a.i] || {}).f | 0) & a.bit),
    tip: (c, a) => (FLAGS.find(f => f[1] === a.bit) || ['', 0, 'Switch something of the wave on this row: sync, ring, filter or gate'])[2], gen: (c, r) => { const n = rowsOf(c, 1).length; return n ? { i: rnd(r, n), bit: [1, 2, 4, 8][rnd(r, 4)] } : null; },
    run: (c, a) => { const w = rowsOf(c, 1)[a.i]; return [O.set(DP(c, 'wave', 'rows', a.i, 'f'), (w.f | 0) ^ a.bit)]; } },
  { id: 'op.trick', whyNot: (c, a) => (patchOf(c).ops || [])[a.k] ? 'The tricks are sync and ring' : 'This sound has no such operator', args: { k: 'int', key: 'str' }, label: 'A CHIP TRICK', noIcon: 'a choice', when: (c, a) => !!(patchOf(c).ops || [])[a.k] && (a.key === 'sync' || a.key === 'ring'),
    tip: (c, a) => a.key === 'sync' ? 'Hard sync: it restarts when that operator comes round' : 'Ring: its sign flips with that operator, the STELLATE 84 way',
    value: { path: (c, a) => PP(c).concat('ops', a.k, a.key), min: 0, max: 4, def: 0 }, gen: (c, r) => ({ k: rnd(r, 4), key: r() < 0.5 ? 'sync' : 'ring', value: rnd(r, 5) }) },
  { id: 'sound.audition', args: { on: 'bool?', tap: 'bool?' }, label: 'AUDITION', short: 'AUDITION', icon: 'speaker', tip: 'Hold to hear a note as it plays now. Let go to hear its release',
    gen: () => ({ tap: true }),
    run: (c, a) => { a = a.on == null ? { ...a, tap: true } : a; const n = auditionNote(c); if (M.start) M.start(); if (a.on || a.tap) { U.drv.held = { t: c.t, n }; if (M.noteOn) M.noteOn(c.t, n, 100); }
      if (a.tap || a.on === false) { const h = U.drv.held || { t: c.t, n }; U.drv.held = null; if (M.noteOff) M.noteOff(h.t, h.n); } } },
]);
// ======================================================================= the driver, run on the screen
})();
