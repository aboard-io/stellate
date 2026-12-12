// STELLATE 88: LO-RES MEMORY (docs/STELLATE88.md section 45; HI-RES's MEMORY). The ROM, the RAM and the disk as they
// fill, the EXPANDED card in its slot (a tap puts it in or takes it out), the ROM cards, and what the song holds that
// would not fit without the card. CPU and SYSTEM, HI-RES's two other views: the audio thread's load, its parts and
// tracks; the machine as it runs, a line each, and what it comes to.
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, LO = /** @type {S88LoRes} */ (V.lo), A = window.S88App;
const B = (/** @type {number | undefined} */ n) => M.bytesText(n || 0);
LO.add({ key: 'memory', name: 'MEMORY', icon: 'mMEMORY', tab: 'more', hi: 'memory', tip: 'The ROM, the RAM and the card\'s disk as they fill',
  views: [{ key: 'mem', name: 'MEMORY', covers: ['machine.expanded', 'machine.gm', 'machine.archive'] }, { key: 'cpu', name: 'CPU', covers: [] }, { key: 'sys', name: 'SYSTEM', covers: [] }],
  draw(r, p) {
    const v = LO.viewOf('memory');
    if (v === 'cpu' || v === 'sys') { A.memPoll(); const b = LO.header(r, p); LO.form('lo.' + v, b, v === 'cpu' ? cpuRows() : sysRows()); return; }
    const b = LO.header(r, p), R = V.budgetRaw(), ex = !!(M.song && M.song.machine && M.song.machine.expanded), gm = !!(M.song && M.song.machine && M.song.machine.gm), ar = !!(M.song && M.song.machine && M.song.machine.archive);
    /** @type {(st: 'rom' | 'ram' | 'disk') => LoRow} */
    const store = st => ({ h: 16, draw: (x, y, w, h) => {
      const size = R[st] || 0, used = R[/** @type {'romUsed' | 'ramUsed' | 'diskUsed'} */ (st + 'Used')] || 0;
      G.well(x, y, w, h, 'well');
      if (size) G.fill(x + 1, y + 1, Math.round((w - 2) * Math.min(1, used / size)), h - 2, used / size > 0.95 ? 'amber' : st === 'rom' ? 'g5' : 'select');
      K.elide('lo.mem.' + st, x + 4, y + h / 2, w - 8, st.toUpperCase() + ' ' + (size ? B(used) + ' / ' + B(size) : 'NONE'), size && used / size > 0.95 ? 'ink' : 'wellText', 'small'); // (a full one is amber: its words dark on it)
    } });
    const unl = R.unloaded || [], without = V.memWithout ? V.memWithout(R) : [];
    LO.form('lo.mem', b, [
      store('rom'), store('ram'), store('disk'),
      { row: [{ btn: { cmd: 'machine.expanded', label: ex ? 'EXPANDED: IN' : 'EXPANDED: OUT', icon: null, on: ex, col: 'select' } }] },
      { row: [{ btn: { cmd: 'machine.gm', label: gm ? 'THE GM CARD: IN' : 'THE GM CARD: OUT', icon: null, on: gm, col: 'select' } }] },
      { row: [{ btn: { cmd: 'machine.archive', label: ar ? 'THE ARCHIVE CARD: IN' : 'THE ARCHIVE CARD: OUT', icon: null, on: ar, col: 'select' } }] },
      { head: 'ROM CARDS' },
      ...(R.cards || []).map(c => ({ text: c.name + ' ' + B(c.bytes) + (c.used ? ' · PLAYING' : ''), col: c.used ? 'white' : 'g5' })),
      { head: ex ? (without.length ? 'WITHOUT THE CARD' : 'FITS WITHOUT THE CARD') : (unl.length ? 'NOT LOADED' : 'IT ALL FITS') },
      ...(ex ? without : unl.map(u => u.name + ' ' + B(u.bytes))).slice(0, 8).map((/** @type {string} */ t) => ({ text: t, col: 'amber' })),
    ]);
  } });
const MP = A.memoryParts;
// a bar 0..100 %, its colour by how full
const meter = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ v) => { G.well(x, y, w, h, 'well'); const f = Math.max(0, Math.min(1, v / 100)); if (f > 0) G.fill(x + 1, y + 1, Math.max(1, Math.round((w - 2) * f)), h - 2, MP.heat(v)); };
// a name, a bar and its value, a line
/** @type {(id: string, name: string, v: number, shown: string) => LoRow} */
const part = (id, name, v, shown) => ({ h: 12, draw: (x, y, w, h) => { K.elide(id + '.n', x + 3, y + h / 2, 96, name, 'ink', 'small'); meter(x + 100, y + 2, w - 140, h - 4, v); K.elide(id + '.v', x + w - 38, y + h / 2, 36, shown, 'ink', 'small'); } });
function cpuRows() {
  const r = MP.CPU.last; if (!r) return [{ text: 'MEASURING: A SECOND OF AUDIO FIRST', col: 'g5' }];
  const L = MP.load(r), pk = MP.peakPct(r), lt = MP.late(r), P = MP.P, tr = (M.song && M.song.tracks) || [];
  const rows = /** @type {LoRow[]} */ ([{ head: 'THE AUDIO THREAD' }, part('lo.cpu.load', 'ON AVERAGE', L, P(L)), part('lo.cpu.pk', 'LONGEST BLOCK', pk, P(pk)),
    { text: 'LATE BLOCKS ' + lt + ' THIS SECOND · ' + MP.CPU.lateAll + ' SINCE OPENED', col: lt ? 'rec' : 'ink' },
    { h: 34, draw: (x, y, w, h) => { G.well(x, y, w, h, 'well'); const n = MP.CPU.hist.length, cw = (w - 4) / 60;
      MP.CPU.hist.forEach((/** @type {{ load: number }} */ hv, /** @type {number} */ i) => { const xx = x + 2 + (60 - n + i) * cw, hh = Math.round((h - 4) * Math.min(1, hv.load / 100)); if (hh) G.fill(Math.round(xx), y + h - 2 - hh, Math.max(1, Math.floor(cw)), hh, MP.heat(hv.load)); }); } },
    { text: 'THE LAST MINUTE, A SECOND A BAR', col: 'g5' }, { head: 'BY PART' }]);
  MP.parts(r).forEach((/** @type {[string, number]} */ [nm, ms], /** @type {number} */ i) => { const v = MP.pct(r, ms); rows.push(part('lo.cpu.p' + i, nm, v * 4, P(v))); });
  rows.push({ head: 'BY TRACK: VOICES, DESK' });
  tr.forEach((t, i) => { const vv = MP.pct(r, (r.voices || [])[i]), dv = MP.pct(r, (r.inserts || [])[i]); rows.push(part('lo.cpu.t' + i, t.name, (vv + dv) * 4, P(vv + dv))); });
  return rows;
}
function sysRows() {
  const R = V.budgetRaw(), ex = !!(M.song && M.song.machine && M.song.machine.expanded), { lines, verdict } = A.memSystem(R, ex, V.perf && V.perf.last), rows = /** @type {LoRow[]} */ ([{ head: 'WHAT IT COMES TO' }]);
  verdict.forEach(([t, c]) => rows.push({ text: t, col: c === 'wellText' ? 'ink' : c })); // (a form wraps its words)
  rows.push({ head: 'THE MACHINE AS IT RUNS' });
  lines.forEach(([k, v]) => { rows.push({ text: k, col: 'g5' }); rows.push({ text: v }); });
  return rows;
}
})();
