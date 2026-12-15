// STELLATE 88: LO-RES MOD (spec 13.6, 13.7; HI-RES's MOD, a finger's way). LFO: the four LFOs one at a time, the shape
// drawn, its shape, sync, rate, delay, KEY SYNC and UNI. ROUTES: the matrix a route at a time (its source, what it
// moves, how much), a route added to a group, INIT; MODULATE and AUTOMATE anything from a list. ENVELOPE: the mod
// envelope. PATHS: the song's library of paths. The selected track's sound (on a drum track, the selected pad's).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, U = V.U, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);
const clamp = Host.clamp;
const ML = () => V.modLo;
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
const wide = (/** @type {LoRow} */ rw) => rw.row ? Object.assign(rw, { row: rw.row.map(c => c && c.btn && c.btn.w ? Object.assign({ w: c.btn.w }, c) : c) }) : rw;
let lfoK = 0;
C.defs('lores', [
  { id: 'lo.lfo', args: { k: 'int' }, label: (c, a) => 'LFO ' + ((a.k | 0) + 1), noIcon: 'its number', on: (c, a) => lfoK === a.k, when: (c, a) => a.k >= 0 && a.k < ML().NL(), tip: (c, a) => 'Show LFO ' + ((a.k | 0) + 1),
    gen: (c, r) => ({ k: Math.floor(r() * ML().NL()) }), run: (c, a) => { lfoK = a.k; } },
]);

// ======================================================================= LFO
/** @param {Rect} r @param {LoPage} p */
function lfo(r, p) {
  const b = LO.header(r, p), pt = V.patch(), k = clamp(lfoK, 0, ML().NL() - 1), L = (pt.lfo || [])[k] || M.lfo(), A = { k };
  const drawn = (L.shape | 0) === 11, glides = [11, 12].includes(L.shape | 0), n32 = ML().stepsOf(L).length === 32, placed = C.can('lfo.pos', A); // (section 31; docs/CUBE.md, the LFO cube)
  const pic = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => drawn ? V.lfoStepsBox('lo.md.draw', L, k, x, y, w, h, 't3') : V.lfoPic(L, x, y, w, h, 't3');
  const rows = [
    { row: Array.from({ length: ML().NL() }, (_, j) => B('lo.lfo', { k: j }, 'LFO ' + (j + 1), null, { on: k === j, col: 't3', ink: 'ink' })) },
    // (docs/HIG.md 13) an LFO that is a place is its cube: its shapes the named places, a point a finger drags between
    // them, REC and WANDER; a generator its picture (DRAWN its steps to draw)
    ...(placed ? LO.cube('lo.md.k', V.lfoCube(L, k, true), { h: Math.max(84, b.h - LO.ROW - LO.GAP), cols: 3 }) : [{ h: drawn ? 44 : 30, draw: pic }]), // (its nine shapes three by three, the whole cube in view under the LFOs' row)
    { row: [{ pick: 'lfo.shape', args: A, label: 'SHAPE' }, { pick: 'lfo.sync', args: A, label: 'SYNC' }] },
    ...(placed ? [{ pick: 'lfo.table', args: A, label: 'SET' }] : []),
    ML().divOf(L) ? { text: 'IT FOLLOWS THE TEMPO: ' + (window.S88D.LFO_DIVS[ML().divOf(L)] || ''), col: 'g5' } : { bar: 'lfo.rate', args: A, label: 'RATE', col: 't3' },
    { bar: 'lfo.delay', args: A, label: 'DELAY', col: 't3' },
    { bar: 'lfo.depth', args: A, label: 'DEPTH', col: 't3' },
  ];
  if (glides) rows.push({ bar: 'lfo.glide', args: A, label: 'GLIDE', col: 't3' });
  rows.push({ row: [B('lfo.retrig', A, 'KEY SYNC', null, { col: 'select' }), B('lfo.uni', A, 'UNIPOLAR', null, { col: 'select' })].concat(drawn ? [B('lfo.steps', { k, n: n32 ? 16 : 32 }, n32 ? '32 STEPS' : '16 STEPS', null, { col: 'select', on: n32 })] : []) });
  LO.form('lo.md.lfo', b, rows.map(wide));
}

// ======================================================================= ROUTES
const dLabel = (/** @type {string} */ id) => (V.destLabel ? V.destLabel(id, U.track) : id) || id;
/** @param {Rect} r @param {LoPage} p */
function routes(r, p) {
  const b = LO.header(r, p), pt = V.patch(), mod = pt.mod || [], used = mod.map((m, k) => /** @type {[Route, number]} */ ([m, k])).filter(([m]) => ML().assigned(m));
  const rows = /** @type {LoRow[]} */ ([
    { row: [B('lo.sheet', { kind: 'modAdd' }, 'ADD A ROUTE', 'plus', { primary: true, w: '2fr' }), B('mod.init', {}, 'INIT', 'init')] },
    { row: [B('lo.sheet', { kind: 'modulate' }, 'MODULATE…', 'pMod'), B('lo.sheet', { kind: 'automate' }, 'AUTOMATE…', 'pPattern')] },
    { head: used.length + ' OF ' + ML().NR() + ' ROUTES' },
  ]);
  if (!used.length) rows.push({ text: 'NO ROUTES', col: 'g5' });
  used.forEach(([m, k]) => {
    const A = { k }, gi = ML().groupOf(m), g = ML().GROUPS()[gi];
    rows.push({ row: [{ label: String(k + 1), w: 16 }, { pick: 'mod.src', args: A, label: '', w: '1fr' }, B('lo.sheet', { kind: 'modDst', k }, dLabel(ML().dstId(m)), 'caret', { w: '1.4fr', tip: 'Route ' + (k + 1) + ' destination' })] });
    rows.push({ row: [{ w: 16, draw() {} }, B('lo.sheet', { kind: 'modGroup', k }, g ? g.id : 'GROUP', 'caret', { tip: 'Route ' + (k + 1) + ': the group it moves' }), { bar: 'mod.amt', args: A, label: 'AMOUNT', col: 't3', w: '1.6fr', o: V.amtBind(m, k) }, B('mod.remove', A, '', 'trash', { w: 30 })] });
    rows.push({ row: [{ w: 16, draw() {} }, { pick: 'mod.via', args: A, label: 'VIA', w: '1fr' }] });
  });
  LO.form('lo.md.rt', b, rows.map(wide));
}
LO.SHEETS.modAdd = () => ({ title: 'ADD A ROUTE TO', items: ML().GROUPS().map((g, i) => ({ label: g.name, cmd: 'mod.add', args: { g: i } })) });
LO.SHEETS.modGroup = sh => { const m = (V.patch().mod || [])[sh.k] || {}, gi = ML().groupOf(m); return { title: 'ROUTE ' + (sh.k + 1) + ' MOVES', items: ML().GROUPS().map((g, i) => ({ label: g.name, cmd: 'mod.group', args: { k: sh.k, value: i }, on: gi === i })) }; };
LO.SHEETS.modDst = sh => { const m = (V.patch().mod || [])[sh.k] || {}, gi = ML().groupOf(m), ds = gi >= 0 ? ML().groupDests(gi) : [];
  return { title: 'ROUTE ' + (sh.k + 1) + ' MOVES', items: ds.map(id => ({ label: dLabel(id), cmd: 'mod.dst', args: { k: sh.k, value: id }, on: ML().dstId(m) === id })) }; };
const destSheet = (/** @type {string} */ cmd, /** @type {string} */ title) => () => { const items = /** @type {LoItem[]} */ ([]);
  ML().GROUPS().forEach(g => { const ds = g.dsts.filter(id => id !== 'OFF' && C.when(cmd, { dst: id, t: U.track })); if (!ds.length) return; items.push({ head: g.name }); ds.forEach(id => items.push({ label: dLabel(id), cmd, args: { dst: id, t: U.track } })); });
  return { title, items }; };
LO.SHEETS.modulate = destSheet('mod.modulate', 'MODULATE WHAT');
LO.SHEETS.automate = destSheet('lane.automate', 'AUTOMATE WHAT');

// ======================================================================= ENVELOPE
/** @param {Rect} r @param {LoPage} p */
function envelope(r, p) {
  const b = LO.header(r, p), pt = V.patch();
  LO.form('lo.md.env', b, /** @type {LoRow[]} */ ([{ text: 'MOD ENVELOPE', col: 'g5' }]).concat(LO.soundEnvRows('menv', 0, pt.menv || {})));
}

// ======================================================================= PATHS: the song's library (docs/CUBE.md, "Paths are first-class")
// HI-RES's PATHS panel a finger's way: a path a row (its ribbon, its name; a tap chooses it, LAY puts it on the
// operator chosen); the one chosen: its name, RESET or FREE, its clock, MAKE (a new one from it), DUP, DELETE. NEW; the
// sound's own paths after, KEEP puts one in the library
/** a path's ribbon: where it goes along X and Y, left to right, in its colour @param {{ places: CubePlace[] }} lp @param {Colour} c */
const ribbon = (lp, c) => (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => { G.well(x, y, w, h, 'well');
  const pl = lp.places || [], n = Math.max(1, pl.length - 1), px = (/** @type {number} */ i) => x + 3 + i / n * (w - 6), py = (/** @type {number} */ v) => y + h - 3 - (v || 0) / 127 * (h - 6);
  if (pl.length > 1) { G.poly(pl.map((q, i) => [px(i), py(q.y)]), 'wellDim', 1, false); G.poly(pl.map((q, i) => [px(i), py(q.x)]), c, 1, false); } };
/** @param {Rect} r @param {LoPage} p */
function paths(r, p) {
  const b = LO.header(r, p), A = window.S88App, lib = A.pathLib(), sel = A.pathSel(), k = U.op | 0, own = /** @type {SoundPath[]} */ (/** @type {any} */ (V.patch()).paths || []);
  const rows = /** @type {LoRow[]} */ ([]);
  lib.forEach((lp, i) => { const c = /** @type {Colour} */ (M.PATH_COLS[lp.col & 7] || 'selectHi');
    rows.push({ row: [{ w: 44, draw: ribbon(lp, c) }, B('paths.pick', { i }, lp.name, null, { on: i === sel, col: 'amber', ink: 'ink', w: '2fr' }), B('paths.lay', { i, k }, 'LAY ' + 'ABCD'[k], 'link', { tip: 'Lay ' + lp.name + ' on operator ' + 'ABCD'[k] })] }); });
  rows.push({ row: [B('paths.new', {}, 'NEW', 'plus', { primary: !lib.length })].concat(sel >= 0 ? [B('lo.sheet', { kind: 'pathMake', i: sel }, 'MAKE', 'dup'), B('paths.copy', { i: sel }, 'DUP', 'dup'), B('paths.delete', { i: sel }, '', 'trash', { w: 30 })] : []) });
  if (sel >= 0) { const lp = lib[sel], a = { i: sel };
    rows.push({ head: lp.name });
    rows.push({ row: [{ field: 'paths.name', args: a, max: 16, w: '2fr' }, B('paths.free', a, lp.free ? 'FREE' : 'RESET', 'loop', { on: !!lp.free, col: 'select' })] });
    const tp = A.pathTools({ i: sel }); // (the path changed where it is; EVEN is in the sheet a cube's PATH button opens)
    if (tp) rows.push({ row: tp.items.slice(0, 4).map(it => B(it.cmd, it.args, C.labelOf(it.cmd, it.args), null)).concat([/** @type {any} */ ({ label: tp.said, w: 62 })]) });
    rows.push({ h: 34, row: [{ num: 'paths.clock', args: { i: sel, key: 'bars' }, label: 'BARS' }, { num: 'paths.clock', args: { i: sel, key: 'ratio' }, label: 'RATIO' }, { num: 'paths.colour', args: a, label: 'COLOUR' }] }); }
  const loose = own.map((q, n) => /** @type {[SoundPath, number]} */ ([q, n])).filter(([q]) => !q.lib);
  if (loose.length) { rows.push({ head: 'THE SOUND\'S OWN' }); loose.forEach(([q, n]) => rows.push({ row: [{ w: 44, draw: ribbon(/** @type {any} */ (q), 'wellText') }, { label: 'PATH ' + (n + 1), w: '2fr' }, B('paths.keep', { n }, 'KEEP', 'save')] })); }
  LO.form('lo.md.pa', b, rows.map(wide));
}
// a cube's PATH button: the path it shows, changed where it is
LO.SHEETS.pathTools = sh => { const tp = window.S88App.pathTools(sh.n != null ? { n: sh.n } : { i: sh.i }); return { title: 'THE PATH' + (tp ? ', ' + tp.said + ' ROUND' : ''), items: tp ? tp.items.map(it => Object.assign({}, C.itemOpts(it.cmd, it.args), { cmd: it.cmd, args: it.args })) : [] }; };
LO.SHEETS.pathMake = sh => ({ title: 'A NEW PATH FROM ' + ((window.S88App.pathLib()[sh.i] || {}).name || 'IT'), items: /** @type {[string, CommandArgs][]} */ ([['mirror', { axes: 'y' }], ['reverse', {}], ['slide', { by: [16, 0, 0] }], ['stretch', { k: 2 }], ['delay', {}], ['quantise', { n: 4 }]])
  .map(([how, ex]) => { const args = Object.assign({ i: sh.i, how }, ex); return { label: C.labelOf('paths.derive', args), cmd: 'paths.derive', args }; }) });

LO.add({ key: 'mod', name: 'MOD', icon: 'pMod', tab: 'more', hi: 'mod', tip: 'LFOs, the mod envelope, routes and the song\'s paths',
  views: [{ key: 'lfo', name: 'LFO', covers: ['lo.lfo', 'lfo.*', 'cube.focus'] },
    { key: 'routes', name: 'ROUTES', covers: ['mod.*', 'lane.automate', 'lo.sheet'] },
    { key: 'env', name: 'ENVELOPE', covers: ['env.*'] },
    { key: 'paths', name: 'PATHS', covers: ['paths.new', 'paths.name', 'paths.colour', 'paths.copy', 'paths.delete', 'paths.clock', 'paths.free', 'paths.derive', 'paths.tool', 'paths.lay', 'paths.keep', 'paths.pick', 'lo.sheet'] }],
  draw(r, p) { const v = LO.viewOf('mod'); if (v === 'routes') routes(r, p); else if (v === 'env') envelope(r, p); else if (v === 'paths') paths(r, p); else lfo(r, p); } });
})();
