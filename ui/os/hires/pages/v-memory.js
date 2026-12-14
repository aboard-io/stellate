// STELLATE 88 page: MEMORY (docs/STELLATE88.md section 45). The machine's memory as it fills: the ROM, the RAM and,
// with the EXPANDED card, its disk, each a bar by kind (the library, the ROM's tables, user samples, long samples,
// drawn tables, the AUDIO tracks' takes); the card in its slot (in or out, what it holds); the ROM cards in theirs
// (PIANO, WINDS ... each its own memory, lit when the song plays from it); what is where, item by item; and, for a
// song that needs the card, what would not fit without it. No tab: the budget gauge on the top bar opens it.
// Two more views (section 22.10): CPU, a live monitor (the engine's own timing of each part of every audio block,
// src/stellate88/Prof.h, the worklet's whole block, the screen's frames and the VSE-88's), and SYSTEM, a review of the
// machine as it runs: where each part runs, what it costs, how much room is left, and what to do when it is tight.
(function () {
'use strict';
const Host = window.S88Host;
/** @type {S88Model} */
const M = window.S88;
const G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C;
const { VIEWS, MS, KINDS, KCOL, storeOf, B, itemLine, CPU, pct, load, peakPct, late, P, heat, parts } = /** @type {any} */ (window.S88App).memoryParts; // (os/app/memory.js)
V.add({ key: 'memory', name: 'MEMORY', icon: 'mMEMORY', parent: 'files', tip: 'The ROM, the RAM and the card\'s disk as they fill', draw });
// a store's bar: its kinds side by side, the rest empty; amber past 95 %
/** @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {string} name @param {number} size @param {number} used
 *  @param {Record<string, number> | undefined} kinds @param {boolean} ex @param {string} st */
function bar(id, x, y, w, h, name, size, used, kinds, ex, st) {
  G.well(x, y, w, h, 'well');
  let at = 0;
  for (const [k] of KINDS) {
    if (storeOf(k, ex) !== st) continue;
    const b = (kinds || {})[k] || 0, fw = Math.round((w - 2) * Math.min(1, b / size)) || (b > 0 ? 1 : 0);
    if (fw > 0) { G.fill(x + 1 + Math.min(at, w - 2), y + 1, Math.min(fw, Math.max(0, w - 2 - at)), h - 2, KCOL[k]); at += fw; }
  }
  const f = used / size;
  K.elide(id + '.n', x + 6, y + h / 2, w - 12, name + '  ' + B(used) + ' OF ' + B(size) + '  ' + Math.round(f * 100) + ' %' + (f > 1 ? '  FULL: SOME OF IT IS NOT LOADED' : ''), f > 0.95 ? 'amber' : 'wellText', 'small');
  K.region(x, y, w, h, { id, tip: B(used) + ' of the ' + B(size) + ' of ' + name + ' in use' });
}
// a card in its slot: a rectangle with its label, lit when in (or used)
/** @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {string} name @param {string[]} lines
 *  @param {boolean | null} on @param {{ col?: string, tip?: string, cmd?: string }} [o] */
function slot(id, x, y, w, h, name, lines, on, o = {}) {
  G.well(x, y, w, h, 'well');
  if (on != null) {
    G.fill(x + 3, y + 3, w - 6, h - 6, on ? (o.col || 'g7') : 'g9');
    G.frame(x + 3, y + 3, w - 6, h - 6, on ? 'white' : 'g6');
    G.fill(x + 8, y + h - 9, w - 16, 3, on ? 'amber' : 'g7'); // (the card's contacts)
  }
  K.elide(id + '.n', x + 8, y + 12, w - 16, name, on ? 'white' : 'g5');
  lines.forEach((l, i) => K.elide(id + '.l' + i, x + 8, y + 26 + i * 11, w - 16, l, on ? 'g3' : 'g6', 'small'));
  K.region(x, y, w, h, Object.assign({ id, tip: o.tip || name }, o.cmd ? { cmd: o.cmd, cursor: 'finger', click: () => C.exec(/** @type {string} */ (o.cmd)) } : {}));
}
V.memSlot = slot;

/** @param {{ x: number, y: number, w: number, h: number }} r */
function draw(r) {
  const R = /** @type {Partial<EngineBudget>} */ (V.budgetRaw()), ex = !!(M.song && M.song.machine && M.song.machine.expanded);
  const b = V.header(r, 'MEMORY', 'mMEMORY', {
    views: VIEWS.map((/** @type {string} */ label, /** @type {number} */ value) => ({ id: 'mem.view.' + value, cmd: 'memory.view', args: { value }, label, on: (MS.view | 0) === value })),
    actions: [] }); // (the card goes in and out at its slot, below: the picture is the control)
  if (MS.view) { window.S88App.memPoll(); if (MS.view === 1) cpuView(b); else systemView(b, R, ex); return; }
  const x0 = b.x + 6, w0 = b.w - 12;
  // ---- the stores
  let y = b.y + 2;
  const Rk = /** @type {Record<string, any>} */ (R); // (a store's size and use by its name)
  [['rom', 'ROM'], ['ram', 'RAM'], ['disk', 'DISK']].forEach(([st, nm]) => { if (!Rk[st]) return; bar('mem.' + st, x0, y, w0, 22, nm, Rk[st] || 0, Rk[st + 'Used'] || 0, R.kinds, ex, st); y += 26; });
  // the key
  const held = KINDS.filter((/** @type {[string, string, string]} */ q) => ((R.kinds || {})[q[0]] || 0) > 0), kc = K.cols(x0, w0, KINDS.map(() => '1fr'), 6); // (the key names what is held: a kind with nothing in it has no colour on the bars)
  held.forEach((/** @type {[string, string, string]} */ [k, nm, col], /** @type {number} */ i) => { G.fill(kc[i][0], y + 3, 8, 8, col); K.elide('mem.k' + i, kc[i][0] + 12, y + 7, kc[i][1] - 12, nm + ' ' + B((R.kinds || {})[k]), 'g4', 'small'); });
  y += 20;
  // ---- the slots: the EXPANDED card, then the ROM cards (section 41)
  const cards = (R.cards || []).filter(cd => cd.name !== 'GM' && cd.name !== 'ARCHIVE'), gmc = (R.cards || []).find(cd => cd.name === 'GM'), gm = !!(M.song && M.song.machine && M.song.machine.gm);
  const arc = (R.cards || []).find(cd => cd.name === 'ARCHIVE'), ar = !!(M.song && M.song.machine && M.song.machine.archive);
  const sw = 132, sh = 62; let sx = x0, sy = y; // (a slot's place: the next along, on a new row when this one is full)
  const place = (/** @type {number} */ w) => { if (sx > x0 && sx + w > x0 + w0) { sx = x0; sy += sh + 6; } const q = { x: sx, y: sy }; sx += w + 6; return q; };
  const p0 = place(Math.round(sw * 1.6)), p1 = place(sw), p2 = place(sw);
  slot('mem.slot', p0.x, p0.y, Math.round(sw * 1.6), sh, ex ? 'EXPANDED · IN' : 'EXPANDED · EMPTY SLOT',
    ex ? [B(R.ram) + ' RAM · ' + B(R.disk) + ' DISK', (R.pool || 512) + ' SLOTS'] : ['THE CARD: 8 MB RAM, 40 MB DISK', 'AND 512 SLOTS'], ex,
    { col: 't4d', cmd: 'machine.expanded', tip: ex ? 'The EXPANDED card is in: take it out' : 'Put the EXPANDED card in: 8 MB of RAM, a 40 MB disk' });
  // THE GM CARD (section 58): its own slot, put in and taken out here
  const gin = !!gmc || (gm && !!(window.S88.cardIn && window.S88.cardIn('GM')));
  slot('mem.gm', p1.x, p1.y, sw, sh, gm ? 'THE GM CARD · IN' : 'GM · EMPTY SLOT',
    gm ? (gin ? [B(gmc ? gmc.bytes : 0) + (gmc && gmc.used ? ' · PLAYING' : ''), '128 SOUNDS · DRUMS'] : [window.S88.cardError ? 'IT WOULD NOT GO IN' : 'GOING IN...']) : ['128 GM SOUNDS', 'AND A DRUM KIT'], gm,
    { col: gmc && gmc.used ? 't3d' : 't4d', cmd: 'machine.gm', tip: gm ? 'THE GM CARD is in: take it out' : 'Put THE GM CARD in: the 128 General MIDI sounds and a drum kit' });
  // THE ARCHIVE CARD (section 76): its own slot beside it
  const ain = !!arc || (ar && !!(window.S88.cardIn && window.S88.cardIn('ARCHIVE')));
  slot('mem.archive', p2.x, p2.y, sw, sh, ar ? 'ARCHIVE · IN' : 'ARCHIVE · EMPTY',
    ar ? (ain ? [B(arc ? arc.bytes : 0) + (arc && arc.used ? ' · PLAYING' : ''), (arc ? arc.samples : 0) + ' SAMPLES'] : [window.S88.cardError ? 'IT WOULD NOT GO IN' : 'GOING IN...']) : ['OLD VOICES', 'AND DANCE HITS'], ar,
    { col: arc && arc.used ? 't3d' : 't4d', cmd: 'machine.archive', tip: ar ? 'THE ARCHIVE CARD is in: take it out' : 'Put THE ARCHIVE CARD in: old voices and dance hits, as samples' });
  cards.forEach((cd, i) => { const q = place(sw); slot('mem.rc' + i, q.x, q.y, sw, sh, cd.name,
    [B(cd.bytes) + (cd.used ? ' · PLAYING' : ''), (cd.sets ? cd.sets + ' TABLES' : '') + (cd.sets && cd.samples ? ' · ' : '') + (cd.samples ? cd.samples + ' SAMPLES' : '')], true,
    { col: cd.used ? 't3d' : 'g7', tip: 'The ' + cd.name + ' ROM card: ' + B(cd.bytes) + ', its own memory' + (cd.used ? '; the song plays from it' : '') }); });
  y = sy + sh + 8;
  // ---- what is where, and what would not fit without the card
  // (docs/HIG.md 8: a list with nothing in it is not drawn; the one there is takes the width)
  const items = (R.items || []).slice().sort((p, q) => q.bytes - p.bytes), without = /** @type {string[]} */ (V.memWithout(R)), lh = b.y + b.h - y - 4;
  const per = R.period || /** @type {Partial<EngineBudget['period']>} */ ({}), unl = R.unloaded || [];
  const lines = !ex ? unl.map(u => (u.name || '?') + ' · ' + B(u.bytes) + ' · SILENT') : without;
  const lc = K.cols(x0, w0, items.length && lines.length ? ['3fr', '2fr'] : ['1fr'], 8), rows = Math.max(0, Math.floor((lh - 20) / 12));
  if (lh < 34) return;
  if (items.length) {
    G.well(lc[0][0], y, lc[0][1], lh, 'well');
    K.elide('mem.ih', lc[0][0] + 6, y + 8, lc[0][1] - 12, 'THE SONG HOLDS', 'wellText', 'small');
    const ic = K.cols(lc[0][0] + 6, lc[0][1] - 12, ['3fr', '2fr', '1fr', '1fr'], 4);
    items.slice(0, rows).forEach((it, i) => itemLine(it).forEach((/** @type {string} */ t, /** @type {number} */ j) => K.elide('mem.i' + i + '.' + j, ic[j][0], y + 22 + i * 12, ic[j][1], t, j === 0 ? 'wellText' : 'wellDim', 'small')));
    if (items.length > rows && rows > 0) K.elide('mem.imore', ic[0][0], y + lh - 6, ic[0][1], '... AND ' + (items.length - rows) + ' MORE', 'wellDim', 'small');
  }
  if (!lines.length) return;
  const wc = lc[lc.length - 1];
  G.well(wc[0], y, wc[1], lh, 'well');
  K.elide('mem.wh', wc[0] + 6, y + 8, wc[1] - 12, ex ? 'WITHOUT THE CARD, THESE DO NOT FIT' : 'NOT LOADED: NO ROOM', 'amber', 'small');
  lines.slice(0, rows).forEach((l, i) => K.elide('mem.w' + i, wc[0] + 6, y + 22 + i * 12, wc[1] - 12, l, 'wellText', 'small'));
  if (ex) K.elide('mem.wram', wc[0] + 6, y + lh - 6, wc[1] - 12, 'WITHOUT IT: ' + B(per.ramUsed) + ' OF ' + B(per.ram) + ' RAM', per.over ? 'amber' : 'wellDim', 'small');
  K.region(wc[0], y, wc[1], lh, { id: 'mem.without', tip: ex ? 'What the song holds that the machine without the card cannot' : 'Takes that do not fit play nothing' });
}

/** @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {number} v @param {string} tip */
function meter(id, x, y, w, h, v, tip) { // a bar 0..100 %, its colour by how full
  G.well(x, y, w, h, 'well');
  const f = Math.max(0, Math.min(1, v / 100));
  if (f > 0) G.fill(x + 1, y + 1, Math.max(1, Math.round((w - 2) * f)), h - 2, heat(v));
  K.region(x, y, w, h, { id, tip });
}
/** @param {{ x: number, y: number, w: number, h: number }} b */
function cpuView(b) {
  const x0 = b.x + 6, w0 = b.w - 12, r = CPU.last, sc = V.perf && V.perf.last;
  let y = b.y + 2;
  if (!r) { G.well(x0, y, w0, b.h - 6, 'well'); K.label('cpu.wait', x0 + 10, y + 16, w0 - 20, 'MEASURING: A SECOND OF AUDIO FIRST (THE ENGINE TIMES EVERY BLOCK)', 'wellText', 'small'); return; }
  // ---- the audio thread: its load, the longest block against the deadline, the blocks that came late
  const L = load(r), pk = peakPct(r), lt = late(r);
  G.well(x0, y, w0, 58, 'well');
  K.label('cpu.h', x0 + 8, y + 9, 300, 'AUDIO THREAD  ·  ' + (r.engine === 'wasm' ? 'THE BROWSER\'S AUDIOWORKLET' : 'THE PLUGIN\'S AUDIO THREAD'), 'wellDim', 'small');
  K.label('cpu.load.n', x0 + 8, y + 31, 86, P(L), heat(L), 'big');
  K.label('cpu.of', x0 + 96, y + 26, 150, 'OF REAL TIME, ON AVERAGE', 'wellText', 'small');
  K.label('cpu.of2', x0 + 96, y + 36, 150, 'OVER THE LAST SECOND', 'wellDim', 'small');
  meter('cpu.load', x0 + 250, y + 20, w0 - 258, 12, L, 'How much of each block\'s time the work takes, on average');
  const pw = w0 - 258, px = x0 + 250 + Math.round((pw - 2) * Math.min(1, pk / 100));
  G.fill(px, y + 17, 2, 18, 'white'); // (the longest block)
  K.elide('cpu.pk', x0 + 250, y + 44, pw / 2, 'LONGEST BLOCK ' + Math.max(r.peak || 0, r.worklet ? r.worklet.peak || 0 : 0).toFixed(2) + ' MS OF ' + r.blockMs.toFixed(2) + ' (' + P(pk) + ')', pk > 100 ? 'rec' : 'wellText', 'small');
  K.elide('cpu.late', x0 + 250 + pw / 2, y + 44, pw / 2, 'LATE BLOCKS ' + lt + ' THIS SECOND · ' + CPU.lateAll + ' SINCE OPENED', lt ? 'rec' : 'wellText', 'small', 'right');
  K.region(x0 + 250, y + 38, pw, 14, { id: 'cpu.lt', tip: 'A late block took longer than it lasts: likely a click' });
  y += 62;
  // ---- the last minute
  const gh = 56; G.well(x0, y, w0, gh, 'well');
  for (let q = 1; q < 4; ++q) G.fill(x0 + 2, y + gh - 2 - Math.round((gh - 4) * q / 4), w0 - 4, 1, 'wellLine');
  const n = CPU.hist.length, cw = (w0 - 4) / 60;
  CPU.hist.forEach((/** @type {{ load: number, peak: number }} */ hv, /** @type {number} */ i) => { const xx = x0 + 2 + (60 - n + i) * cw, hh = Math.round((gh - 4) * Math.min(1, hv.load / 100)), ph = Math.round((gh - 4) * Math.min(1, hv.peak / 100));
    G.fill(xx, y + gh - 2 - ph, Math.max(1, cw - 1), 1, 'white'); if (hh) G.fill(xx, y + gh - 2 - hh, Math.max(1, cw - 1), hh, heat(hv.load)); });
  K.label('cpu.gh', x0 + 6, y + 8, 300, 'THE LAST MINUTE: LOAD (BARS), LONGEST BLOCK (WHITE)', 'wellDim', 'small');
  K.region(x0, y, w0, gh, { id: 'cpu.graph', tip: 'A minute of the audio thread\'s load, a second a bar' });
  y += gh + 4;
  // ---- by chip, and the screen beside it
  const cols = K.cols(x0, w0, ['3fr', '2fr'], 6), ch = 100;
  G.well(cols[0][0], y, cols[0][1], ch, 'well');
  K.label('cpu.ch', cols[0][0] + 6, y + 8, 200, 'BY PART (OF REAL TIME)', 'wellDim', 'small');
  parts(r).forEach((/** @type {[string, number, string]} */ [nm, ms, tip], /** @type {number} */ i) => { const v = pct(r, ms), yy = y + 18 + i * 13, cx = cols[0][0] + 6, cw2 = cols[0][1] - 12;
    K.elide('cpu.pn' + i, cx, yy + 4, 150, nm, 'wellText', 'small'); meter('cpu.p' + i, cx + 152, yy, cw2 - 200, 9, v * 4, tip + ' (the bar: 25 % full)');
    K.label('cpu.pv' + i, cx + cw2 - 44, yy + 4, 44, P(v), 'wellText', 'small', 'right'); });
  G.well(cols[1][0], y, cols[1][1], ch, 'well');
  K.label('cpu.sh', cols[1][0] + 6, y + 8, 200, 'THE SCREEN (THE PAGE\'S MAIN THREAD)', 'wellDim', 'small');
  const sl = sc ? [['FRAMES', Math.round(sc.fps) + ' A SECOND'], ['A FRAME DRAWN IN', sc.draw.toFixed(2) + ' MS'], ['THE LONGEST', sc.peak.toFixed(1) + ' MS'],
    ['THE VSE-88 IN IT', sc.vid > 0.005 ? sc.vid.toFixed(2) + ' MS' : 'NOT RUNNING'], ['BUSY', P(100 * sc.busy)]] : [['FRAMES', 'MEASURING']];
  sl.forEach(([k, v], i) => { K.elide('cpu.sk' + i, cols[1][0] + 6, y + 22 + i * 13, 110, k, 'wellDim', 'small'); K.elide('cpu.sv' + i, cols[1][0] + 118, y + 22 + i * 13, cols[1][1] - 124, v, 'wellText', 'small'); });
  K.region(cols[1][0], y, cols[1][1], ch, { id: 'cpu.screen', tip: 'The screen and the video chip draw here, never on the audio thread' });
  y += ch + 4;
  // ---- each track: its slots now (the budget) against its measured work (voices, desk)
  const th = b.y + b.h - y - 4; G.well(x0, y, w0, th, 'well');
  const tc = K.cols(x0 + 6, w0 - 12, ['2fr', '1fr', '3fr', '1fr', '3fr', '1fr'], 6);
  [['TRACK'], ['SLOTS'], ['VOICES'], [''], ['DESK'], ['']].forEach(([h], j) => K.label('cpu.th' + j, tc[j][0], y + 8, tc[j][1], h, 'wellDim', 'small'));
  const tr = (M.song && M.song.tracks) || [], rows = Math.min(tr.length, Math.floor((th - 16) / 12));
  for (let t = 0; t < rows; ++t) {
    const yy = y + 16 + t * 12, vv = pct(r, (r.voices || [])[t]), dv = pct(r, (r.inserts || [])[t]);
    G.fill(tc[0][0], yy + 1, 3, 8, G.TRACK[t % 8]); K.elide('cpu.tn' + t, tc[0][0] + 6, yy + 5, tc[0][1] - 6, tr[t].name, 'wellText', 'small');
    K.label('cpu.ts' + t, tc[1][0], yy + 5, tc[1][1], String(M.pool ? M.pool[t] : 0), 'wellText', 'small');
    meter('cpu.tv' + t, tc[2][0], yy + 1, tc[2][1], 8, vv * 4, tr[t].name + ': its voices (the bar: 25 % full)'); K.label('cpu.tvv' + t, tc[3][0], yy + 5, tc[3][1], P(vv), 'wellText', 'small');
    meter('cpu.td' + t, tc[4][0], yy + 1, tc[4][1], 8, dv * 4, tr[t].name + ': its inserts and EQ (the bar: 25 % full)'); K.label('cpu.tdv' + t, tc[5][0], yy + 5, tc[5][1], P(dv), 'wellText', 'small');
  }
}
// the review: the machine as it runs, line by line, then what it comes to
/** @param {{ x: number, y: number, w: number, h: number }} b @param {Partial<EngineBudget>} R @param {boolean} ex */
function systemView(b, R, ex) {
  const x0 = b.x + 6, w0 = b.w - 12;
  const { lines, verdict } = window.S88App.memSystem(R, ex, V.perf && V.perf.last);
  const lh = 15, top = b.y + 2, hh = 22 + lines.length * lh;
  G.well(x0, top, w0, hh, 'well');
  K.label('sys.h', x0 + 8, top + 9, 400, 'THE MACHINE AS IT RUNS', 'wellDim', 'small');
  lines.forEach(([k, v], i) => { K.elide('sys.k' + i, x0 + 8, top + 24 + i * lh, 150, k, 'wellDim', 'small'); K.elide('sys.v' + i, x0 + 160, top + 24 + i * lh, w0 - 168, v, 'wellText', 'small'); });
  K.region(x0, top, w0, hh, { id: 'sys.lines', tip: 'Read from the running machine, once a second' });
  const vy = top + hh + 6, vh = b.y + b.h - vy - 4;
  G.well(x0, vy, w0, vh, 'well');
  K.label('sys.vh', x0 + 8, vy + 9, 400, 'WHAT IT COMES TO', 'wellDim', 'small');
  verdict.forEach(([t, c], i) => K.elide('sys.vv' + i, x0 + 8, vy + 26 + i * 14, w0 - 16, t, c, 'small'));
  K.region(x0, vy, w0, vh, { id: 'sys.verdict', tip: 'The headroom, and where the time goes when there is little' });
}
})();
