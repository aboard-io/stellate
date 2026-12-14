// STELLATE 88: LO-RES DRIVER (spec 13.6, 13.7, 24 and 38; HI-RES's DRIVER, a finger's way). TABLES: STARTS and
// AUDITION; one table at a time (four tabs), what it drives (WAVE and PULSE: the operators, a tap each), the same picture
// as HI-RES's (what the table does over its ticks, the tick a note is on), its rows a tap each (the one playing lit),
// the row picked edited below (its ticks and value dragged or typed, its mode and the WAVE flags a tap), rows, loops and
// ends added. A sound without a driver gets one, or starts from a program. SETUP: the chip tricks (SYNC FROM, RING
// FROM), the rate, vibrato, portamento, hard restart, chord and digi. Its own file: the rest of LO-RES is lo-*.js's.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, K = window.S88K, D = window.S88D, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops, LO = /** @type {S88LoRes} */ (V.lo);
if (!LO || !LO.add) return;
const clamp = Host.clamp;
const TABS = ['arp', 'wave', 'pulse', 'filter'], TNAME = ['ARP', 'WAVE', 'PULSE', 'FILTER'];
const hex = (/** @type {number} */ n) => (n < 16 ? '0' : '') + (n | 0).toString(16).toUpperCase();
const PP = (/** @type {CommandCtx} */ c) => c.drum ? ['tracks', c.t, 'kit', Math.min(U.pad, (c.tr.kit || []).length - 1)] : ['tracks', c.t, 'patch'];
const patchOf = (/** @type {CommandCtx} */ c) => O.get(c.s, PP(c)) || { ops: [] };
const drvOf = (/** @type {CommandCtx} */ c) => patchOf(c).drv || null;
const tab = () => clamp(U.drv.lo | 0, 0, 3);
const rowsOf = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => { const d = drvOf(c); return d && d[TABS[k]] && Array.isArray(d[TABS[k]].rows) ? d[TABS[k]].rows : []; };
const selOf = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => clamp(U.drv.row[k] | 0, 0, Math.max(0, rowsOf(c, k).length - 1));
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });

C.defs('lores', [
  { id: 'lo.drv.tab', args: { tab: 'int' }, label: (c, a) => TNAME[a.tab | 0], noIcon: 'its name', on: (c, a) => tab() === a.tab, when: (c, a) => a.tab >= 0 && a.tab < 4,
    tip: (c, a) => ['Notes over the played one, a tick each', 'The wave, tick by tick', 'The pulse width, tick by tick', 'The cutoff, tick by tick'][a.tab | 0],
    gen: (c, r) => ({ tab: Math.floor(r() * 4) }), run: (c, a) => { U.drv.lo = a.tab; } },
]);
// what LO-RES leaves to HI-RES, and the steps a finger takes first
LO.EXCLUDE['sound.toDriver'] = "SOUND's HI-RES button: LO-RES has DRIVER among MORE's cards";
LO.EXCLUDE['drv.scroll'] = "the HI-RES table's scroll: LO-RES's list scrolls under a finger";
LO.PATHS = LO.PATHS || {}; // (lo-parity.js, loaded after the pages, adds its own)
const ROWS = /** @type {any[]} */ ([['drv.add', {}], ['drv.row.add', { tab: 0, c: 0 }]]);
['drv.row.sel', 'drv.row.del', 'drv.row.value', 'drv.clear'].forEach(id => { LO.PATHS[id] = LO.PATHS[id] || ROWS; });
LO.PATHS['drv.row.flag'] = LO.PATHS['drv.row.flag'] || [['drv.add', {}], ['lo.drv.tab', { tab: 1 }], ['drv.row.add', { tab: 1, c: 0 }]];
['drv.remove', 'drv.value', 'drv.ops', 'drv.row.add', 'op.trick'].forEach(id => { LO.PATHS[id] = LO.PATHS[id] || [['drv.add', {}]]; });
LO.opts['drv.value'] = a => { if (a.key === 'rate') return D.DRV_RATES.slice(); const b = /** @type {CommandBinding & { min: number, max: number }} */ (C.bind('drv.value', a)); return b.max - b.min <= 64 ? Array.from({ length: b.max - b.min + 1 }, (_, i) => String(b.min + i)) : []; };
LO.opts['op.trick'] = () => ['OFF', 'A', 'B', 'C', 'D'];
LO.SHEETS.drvStarts = () => ({ title: 'START THE DRIVER FROM', items: D.DRV_PRESETS.map(q => ({ label: q.name, cmd: 'drv.preset', args: { name: q.name } })) });

// a row, said short
function said(/** @type {number} */ k, /** @type {{ c?: number, v: number, t?: number, m?: number, r?: number, f?: number }} */ r) {
  if (r.c === 1) return 'LOOP TO ' + hex(r.v);
  if (r.c === 2) return 'END';
  if (k === 0) return r.m ? M.noteName(r.v) : (r.v > 0 ? '+' : '') + r.v;
  if (k === 1) return (r.v < 0 ? 'KEEP' : M.WAVES[r.v] || String(r.v)) + (r.f ? ' ' + ['S', 'R', 'T', 'M'].filter((s, q) => /** @type {number} */ (r.f) & (1 << q)).join('') : '');
  return r.m ? (r.v > 0 ? '+' : '') + r.v + ' A TICK' : String(r.v);
}

// ======================================================================= TABLES
/** @param {Rect} r @param {LoPage} p */
function tables(r, p) {
  const b = LO.header(r, p), c = C.ctx(), drv = drvOf(c), k = tab(), rows = [];
  if (!drv) {
    rows.push({ text: (patchOf(c).name || 'THIS SOUND') + ' HAS NO DRIVER', col: 'ink' });
    rows.push({ text: 'ARPS, DRUM WAVES AND SWEEPS, A TICK AT A TIME', col: 'g4' });
    rows.push(B('drv.add', {}, 'ADD A DRIVER', 'plus'));
    rows.push(B('sound.audition', {}, 'AUDITION', 'speaker', { hold: on => C.exec('sound.audition', { on }), on: !!U.drv.held, col: 'amber', ink: 'ink' }));
    rows.push({ head: 'OR START FROM A PROGRAM' });
    for (let i = 0; i < D.DRV_PRESETS.length; i += 2) rows.push({ row: D.DRV_PRESETS.slice(i, i + 2).map(q => B('drv.preset', { name: q.name }, q.name, 'star')) });
    return LO.form('lo.drv.none', b, rows);
  }
  rows.push({ row: TNAME.map((n, q) => B('lo.drv.tab', { tab: q }, n + ' ' + rowsOf(c, q).length, null, { on: k === q, col: 'select' })).concat([B('sound.audition', {}, '', 'speaker', { w: 30, hold: on => C.exec('sound.audition', { on }), on: !!U.drv.held, col: 'amber', ink: 'ink' })]) });
  const list = rowsOf(c, k), s = selOf(c, k), live = V.drv.liveOf(c), playing = live ? live[k] : -1, tick = live && live.length > 5 ? live[5] : -1;
  rows.push({ h: 48, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => V.drv.picture(drv, patchOf(c), k, x, y, w, h, { id: 'lo.drv.p', play: playing, tick: live ? tick : -1, sel: s, cell: 28, small: w < 200 }) });
  // what it drives (WAVE and PULSE: the operators, a tap each), and what it does: the same picture as HI-RES's
  if (k === 1 || k === 2) rows.push({ row: /** @type {LoCell[]} */ ([{ label: 'TO', w: 22 }]).concat([0, 1, 2, 3].map(q => { const ty = ((patchOf(c).ops || [])[q] || {}).type || 'OFF'; return B('drv.ops', { tab: k, k: q }, 'ABCD'[q] + ' ' + ty.slice(0, 3), null, { col: 'op' + ty, ink: 'ink' }); }), [B('drv.ops', { tab: k, k: 4 }, 'ALL', null, { col: 'select' })]) });
  else rows.push({ text: k === 0 ? 'TO THE NOTE: EVERY OPERATOR' : 'TO THE FILTER: ' + ((patchOf(c).filter | 0) ? D.FILTERS[patchOf(c).filter | 0] : 'LOW 12, ADDED'), col: 'ink' });
  rows.push({ row: [B('drv.row.add', { tab: k, c: 0 }, 'ROW', 'plus'), B('drv.row.add', { tab: k, c: 1 }, 'LOOP', 'loop'), B('drv.row.add', { tab: k, c: 2 }, 'END', 'stop'), B('drv.row.del', { tab: k }, '', 'del', { w: 30 }), B('drv.clear', { tab: k }, '', 'init', { w: 30 })] });
  list.forEach((/** @type {{ c?: number, v: number, t?: number, m?: number, r?: number, f?: number }} */ rw, /** @type {number} */ i) => rows.push(B('drv.row.sel', { tab: k, i }, hex(i) + '  ' + said(k, rw) + (rw.c ? '' : '  X' + rw.t), null,
    { on: i === s || i === playing, col: i === playing ? 'amber' : 'select', ink: i === playing ? 'ink' : undefined })));
  const rw = list[s];
  if (rw) {
    rows.push({ head: 'ROW ' + hex(s) + (s === playing ? ', PLAYING' : '') });
    const v = (/** @type {string} */ key, /** @type {Record<string, any> | undefined} */ o = undefined) => ({ num: 'drv.row.value', args: { tab: k, i: s, key }, o });
    if (rw.c === 1) rows.push(Object.assign(v('v', { fmt: hex }), { label: 'LOOP TO ROW', h: 34 }));
    else if (rw.c === 2) rows.push({ text: 'END: THE LAST ROW HOLDS', col: 'ink' });
    else if (k === 1) {
      const names = ['KEEP'].concat(D.WAVES), vals = [-1].concat(D.WAVE_VALS);
      rows.push({ h: 34, row: [Object.assign(v('t'), { label: 'TICKS' }), Object.assign(v('v', { min: 0, max: vals.length - 1, def: 0, get: () => Math.max(0, vals.indexOf(rw.v)), set: (/** @type {number} */ j) => C.exec('drv.row.value', { tab: 1, i: s, key: 'v', value: vals[j] }), fmt: (/** @type {number} */ j) => names[j] }), { label: 'WAVE', w: '2fr' })] });
      rows.push({ row: /** @type {[string, number][]} */ ([['SYNC', 1], ['RING', 2], ['TEST', 4], ['MUTE', 8]]).map(([n, bit]) => B('drv.row.flag', { i: s, bit }, n, null, { col: 'select' })) });
    } else {
      const modes = k === 0 ? ['REL', 'NOTE'] : ['SET', 'ADD'];
      rows.push({ h: 34, row: [Object.assign(v('t'), { label: 'TICKS' }), Object.assign(v('v', { fmt: (/** @type {number} */ x) => said(k, Object.assign({}, rw, { v: x })) }), { label: ['NOTE', '', 'WIDTH', 'CUTOFF'][k], w: '2fr' }),
        B('drv.row.value', { tab: k, i: s, key: 'm', value: rw.m ? 0 : 1 }, modes[rw.m | 0], null, { tip: 'Tap for ' + modes[rw.m ? 0 : 1] })] });
      if (k === 3) rows.push(Object.assign(v('r', { fmt: (/** @type {number} */ x) => x < 0 ? 'KEEP' : String(x) }), { label: 'RESONANCE', h: 34 }));
    }
  }
  rows.push({ head: 'START AGAIN FROM' });
  rows.push(B('lo.sheet', { kind: 'drvStarts' }, 'STARTS: CHORD ARPS, DRUMS, SWEEPS', 'star'));
  LO.form('lo.drv.t', b, rows);
}

// ======================================================================= SETUP
/** @param {Rect} r @param {LoPage} p */
function setup(r, p) {
  const b = LO.header(r, p), c = C.ctx(), drv = drvOf(c), rows = [];
  if (!drv) { LO.form('lo.drv.s0', b, [B('drv.add', {}, 'ADD A DRIVER', 'plus', { primary: true })]); return; }
  const n = (/** @type {string} */ key, /** @type {string} */ label) => ({ num: 'drv.value', args: { key }, label });
  rows.push({ head: 'CHIP TRICKS' });
  for (let q = 0; q < 4; ++q) rows.push({ row: [{ label: 'ABCD'[q], w: 20 }, { pick: 'op.trick', args: { k: q, key: 'sync' }, label: 'SYNC' }, { pick: 'op.trick', args: { k: q, key: 'ring' }, label: 'RING' }] });
  rows.push({ head: 'TICKS' });
  rows.push({ h: 34, row: [{ pick: 'drv.value', args: { key: 'rate' }, label: 'RATE', opts: D.DRV_RATES }, n('sync', 'A 16TH'), n('speed', 'SPEED')] });
  rows.push({ head: 'VIBRATO, GLIDE, RESTART' });
  rows.push({ h: 34, row: [n('vib.depth', 'DEPTH'), n('vib.speed', 'SPEED'), n('vib.delay', 'DELAY')] });
  rows.push({ h: 34, row: [n('porta', 'PORTA'), n('hr', 'RESTART'), n('chord', 'CHORD')] });
  rows.push(B('drv.value', { key: 'digi', value: drv.digi ? 0 : 1 }, 'DIGI 4 BIT', null, { on: !!drv.digi, col: 'select' }));
  rows.push(B('drv.remove', {}, 'REMOVE THE DRIVER', 'del'));
  LO.form('lo.drv.s', b, rows);
}

LO.add({ key: 'driver', name: 'DRIVER', icon: 'driver', tab: 'more', hi: 'driver', tip: 'Arps, waves, pulse and filter, a tick at a time',
  views: [{ key: 'tables', name: 'TABLES', covers: ['drv.add', 'drv.preset', 'drv.row.*', 'drv.clear', 'lo.drv.tab', 'drv.ops', 'sound.audition', 'lo.sheet'] },
    { key: 'setup', name: 'SETUP', covers: ['drv.value', 'op.trick', 'drv.remove'] }],
  draw(r, p) { if (LO.viewOf('driver') === 'setup') setup(r, p); else tables(r, p); } });
LO.FEATURES.driver = { 'the row playing': 'driver' };
})();
