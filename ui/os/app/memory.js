// STELLATE 88 core: MEMORY, the ROM, the RAM and the disk (docs/STELLATE88.md 22 and 45) (spec 48): the page's logic and commands, no drawing. Moved from os/hires/pages/v-memory.js, which draws them.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const C = window.S88C;
const A = window.S88App;
const VIEWS = ['MEMORY', 'CPU', 'SYSTEM'], MS = { view: 0 };
C.defs('memory', [
  { id: 'memory.view', args: { value: 'int' }, label: 'MEMORY VIEW', noIcon: 'a choice', tip: (c, a) => a.value != null ? 'Show ' + VIEWS[Host.clamp(a.value | 0, 0, 2)] : 'The memory, the CPU, or the whole machine reviewed',
    get: () => MS.view, gen: (c, r) => ({ value: Math.floor(r() * 3) }), run: (c, a) => { MS.view = Host.clamp(a.value | 0, 0, 2); } },
]);
// the kinds, as the engine names them (Studio::budgetJson), their names on the screen and their colours
const KINDS = [['library', 'LIBRARY', 'g5'], ['tablesRom', 'ROM TABLES', 't5'], ['userSamples', 'SAMPLES', 't3'], ['longSamples', 'LONG SAMPLES', 't4'],
  ['tablesDrawn', 'DRAWN TABLES', 't2'], ['cubes', 'CUBES', 't6']];
A.MEM_KINDS = KINDS;
const KNAME = Object.fromEntries(KINDS.map(k => [k[0], k[1]])), KCOL = Object.fromEntries(KINDS.map(k => [k[0], k[2]]));
// where each kind lives (Model.h memStoreOf): audio and long samples on the disk with the card, else RAM
/** @type {(k: string, ex: boolean) => 'rom' | 'ram' | 'disk'} */
const storeOf = (k, ex) => k === 'library' || k === 'tablesRom' ? 'rom' : (k === 'longSamples' || k === 'cubes') && ex ? 'disk' : 'ram';
A.memStoreOf = storeOf;
const B = (/** @type {number | undefined} */ n) => M.bytesText(n || 0);
// the lines a list of items shows: name, kind, size, where
const itemLine = (/** @type {EngineBudget['items'][number]} */ it) => [it.name || '?', KNAME[it.kind] || it.kind, B(it.bytes), (it.store || '').toUpperCase()];
A.memWithout = (/** @type {Partial<EngineBudget>} */ r) => (r.period && r.period.out || []).map(o => (o.name || '?') + ' · ' + B(o.bytes) + ' · ' + (o.why === 'long' ? 'LONGER THAN 12 S' : 'NO ROOM IN 2 MB'));
// ======================================================================= CPU and SYSTEM (section 22.10)
// the engine's report once a second while a view shows it (a cheap call: a copy of sums the audio thread kept), and the
// last minute of them for the graph; the screen's own from V.perf (main.js)
/** @type {{ at: number, last: EngineCpu | null, hist: { load: number, peak: number }[], lateAll: number, lateAt: number, waiting: boolean }} */
const CPU = { at: 0, last: null, hist: [], lateAll: 0, lateAt: 0, waiting: false };
A.memCpu = CPU;
/** @typedef {EngineCpu} Cpu */
const win = (/** @type {Cpu} */ r) => Math.max(1e-6, r.seconds * 1000);
const pct = (/** @type {Cpu} */ r, /** @type {number | undefined} */ ms) => 100 * (ms || 0) / win(r);
const sum = (/** @type {number[] | undefined} */ a) => (a || []).reduce((x, y) => x + (y || 0), 0);
// the audio thread's load: the worklet's whole block where there is one (the engine and the page's copies), else the engine's
const load = (/** @type {Cpu} */ r) => r.worklet && r.worklet.blocks ? 100 * r.worklet.ms / (r.worklet.blocks * r.blockMs) : pct(r, r.total);
const peakPct = (/** @type {Cpu} */ r) => 100 * Math.max(r.peak || 0, r.worklet ? r.worklet.peak || 0 : 0) / (r.blockMs || 1);
const late = (/** @type {Cpu} */ r) => r.worklet && r.worklet.blocks ? r.worklet.late : r.late || 0;
const P = (/** @type {number} */ v) => (v < 10 ? v.toFixed(1) : String(Math.round(v))) + ' %';
const heat = (/** @type {number} */ v) => v < 50 ? 'play' : v < 80 ? 'amber' : 'rec';
// the parts, as the chips are named (the spec's): each its ms in the window
/** @type {(r: Cpu) => [string, number, string][]} */
const parts = r => {
  const voices = sum(r.voices), desk = sum(r.inserts) + (r.strips || 0) + (r.groups || 0), known = voices + desk + (r.sends || 0) + (r.master || 0);
  /** @type {[string, number, string][]} */
  const rows = [['ISD-88 VOICES', voices, 'The voices: every operator, filter and DAC of every note'], ['MXA-88 DESK', desk, 'The desk: inserts, EQ, strips, groups'],
    ['DSP-88 SENDS', r.sends || 0, 'The three send effects'], ['MASTER', r.master || 0, 'The master section and its limiter'],
    ['SEQUENCER AND ROUTES', Math.max(0, (r.total || 0) - known), 'The rest of the engine: the sequencer, routes, lanes, the clock']];
  if (r.worklet && r.worklet.blocks) rows.push(['THE PAGE\'S COPIES', Math.max(0, r.worklet.ms - (r.total || 0) * r.worklet.blocks / Math.max(1, r.blocks)), 'The browser\'s part: the sound copied out, the status in']);
  return rows;
};
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
// the engine's report, once a second while a CPU or SYSTEM view shows (either screen's)
A.memPoll = () => {
  const t = now();
  if (CPU.waiting || t - CPU.at < 1000 || !M.call) return;
  CPU.at = t; CPU.waiting = true;
  Promise.resolve(M.call('cpu')).then((/** @type {EngineCpu | null} */ r) => {
    CPU.waiting = false;
    if (!r || typeof r !== 'object' || !r.ready) return;
    CPU.last = r; CPU.lateAll += late(r); if (late(r)) CPU.lateAt = now();
    CPU.hist.push({ load: load(r), peak: peakPct(r) }); if (CPU.hist.length > 60) CPU.hist.shift();
  }, () => { CPU.waiting = false; });
};
// SYSTEM: the machine as it runs, a line each, then what it comes to (the headroom, and where the time goes)
/** @param {Partial<EngineBudget>} R @param {boolean} ex @param {any} sc the screen's own (V.perf.last) @returns {{ lines: string[][], verdict: string[][] }} */
A.memSystem = (R, ex, sc) => {
  const r = CPU.last, web = M.backend === 'web';
  const nav = /** @type {any} */ (typeof navigator !== 'undefined' ? navigator : {}), ctx = web && window.S88Web && window.S88Web.context ? window.S88Web.context() : null;
  const L = r ? load(r) : 0, pk = r ? peakPct(r) : 0; // (read only where r is)
  const lines = [
    ['THE ENGINE', web ? 'THE PLUGIN\'S C++, AS WEBASSEMBLY, IN AN AUDIOWORKLET' : 'NATIVE C++, ON THE HOST\'S AUDIO THREAD'],
    ['ITS CLOCK', r ? (r.clock || 'THE HOST\'S STEADY CLOCK') : 'MEASURING'],
    ['SAMPLE RATE', (r ? r.sampleRate : M.sampleRate ? M.sampleRate() : 48000) + ' HZ · BLOCKS OF ' + (r && r.block ? r.block : '?') + (r ? ' (' + r.blockMs.toFixed(2) + ' MS EACH)' : '')],
    ['OUTPUT LATENCY', ctx && ctx.baseLatency != null ? Math.round(1000 * (ctx.baseLatency + (ctx.outputLatency || 0))) + ' MS (THE BROWSER\'S BUFFER AND THE DEVICE)' : 'THE HOST\'S'],
    ['AUDIO THREAD', r ? P(L) + ' ON AVERAGE · LONGEST BLOCK ' + P(pk) + ' OF ITS TIME' : 'MEASURING'],
    ['LATE BLOCKS', r ? CPU.lateAll + ' SINCE THIS PAGE OPENED (EACH LIKELY A CLICK)' : 'MEASURING'],
    ['THE CHIP\'S BUDGET', (M.status && M.status.slots != null ? M.status.slots : 0) + ' OF ' + (R.pool || (ex ? 512 : 256)) + ' SLOTS NOW' + (r ? ' · PEAK ' + r.slotsPeak + ' THIS SECOND' : '') + (ex ? ' (EXPANDED)' : '')],
    ['ENGINE MEMORY', r && r.heap ? M.bytesText(r.heap) + ' OF WEBASSEMBLY HEAP' : 'THE HOST\'S'],
    ['ROM · RAM', M.bytesText(R.romUsed || 0) + ' OF ' + M.bytesText(R.rom || 0) + ' · ' + M.bytesText(R.ramUsed || 0) + ' OF ' + M.bytesText(R.ram || 0)],
    ['THE SCREEN', sc ? Math.round(sc.fps) + ' FRAMES A SECOND · ' + sc.draw.toFixed(1) + ' MS EACH · ' + P(100 * sc.busy) + ' OF THE PAGE' : 'MEASURING'],
    ['THE VSE-88', sc && sc.vid > 0.005 ? sc.vid.toFixed(2) + ' MS A FRAME, ON THE PAGE (NEVER THE AUDIO THREAD)' : 'NOT RUNNING: IT DRAWS ONLY WHILE A SONG THAT USES IT PLAYS'],
    ['SMART MIX', web ? 'A SECOND ENGINE IN A WORKER, OFF THE AUDIO THREAD' : 'THE MESSAGE THREAD'],
    ['THIS COMPUTER', (nav.hardwareConcurrency ? nav.hardwareConcurrency + ' CORES' : 'CORES UNKNOWN') + (nav.deviceMemory ? ' · ' + nav.deviceMemory + ' GB' : '') + ' · SCREEN AT ' + (window.devicePixelRatio || 1) + 'X'],
  ];
  // what it comes to: the headroom, and the heaviest part when there is little
  const verdict = [];
  if (!r) verdict.push(['MEASURING', 'wellText']);
  else {
    const ago = Math.round((now() - CPU.lateAt) / 1000);
    if (CPU.lateAll > 0) verdict.push(['THE AUDIO RAN LATE ' + CPU.lateAll + (CPU.lateAll === 1 ? ' TIME' : ' TIMES') + ', THE LAST ' + (ago < 2 ? 'JUST NOW' : ago + ' S AGO') + ': A CLICK EACH, LIKELY', ago < 10 ? 'rec' : 'amber']);
    if (L < 30 && pk < 60) verdict.push(['PLENTY OF ROOM: THE AUDIO THREAD IS ' + P(L) + ' BUSY', 'play']);
    else if (L < 60 && pk < 90) verdict.push(['ROOM ENOUGH, BUT WATCH THE LONGEST BLOCKS (' + P(pk) + ')', 'amber']);
    else verdict.push(['TIGHT: ' + P(L) + ' ON AVERAGE, ' + P(pk) + ' AT WORST', 'rec']);
    const top = parts(r).slice().sort((/** @type {any[]} */ p, /** @type {any[]} */ q) => q[1] - p[1])[0];
    if (top && top[1] > 0) verdict.push(['THE HEAVIEST PART: ' + top[0] + ', ' + P(pct(r, top[1])), 'wellText']);
    const tv = (r.voices || []).map((/** @type {number} */ v, /** @type {any} */ t) => [t, v + ((r.inserts || [])[t] || 0)]).sort((/** @type {any} */ p, /** @type {any} */ q) => q[1] - p[1])[0], tr = (M.song && M.song.tracks) || [];
    if (tv && tv[1] > 0 && tr[tv[0]]) verdict.push(['THE HEAVIEST TRACK: ' + tr[tv[0]].name + ', ' + P(pct(r, tv[1])), 'wellText']);
    if (L >= 60) verdict.push(['TO LIGHTEN IT: FEWER UNISON VOICES, NO ACID FILTER, FEWER INSERTS', 'wellText']);
  }
  return { lines, verdict };
};
// what the page's drawing reads
A.memoryParts = { VIEWS, MS, KINDS, KCOL, storeOf, B, itemLine, CPU, pct, load, peakPct, late, P, heat, parts };
})();
