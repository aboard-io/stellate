// STELLATE 88 core: THE STUDIOS, the research cards (docs/ROADMAP.md 1b): each studio a card of tools. A tool is a
// design in the DSP-88's microcode, opened as a design of yours (MUSIC EFFECT DESIGN: every node there to read and
// change) and played as a USER insert; a card's pieces are SPL scripts (ui/spl/studios/*.spl) that build a small piece
// with its tools from an empty machine, opened in SCRIPT to read and RUN. No drawing: HI-RES draws the menu in
// hires/pages/v-design.js. The techniques and their history are in the manual (ui/manual/studios.json).
(function () {
'use strict';
const A = window.S88App, U = window.S88State.U, C = window.S88C, O = window.S88Ops, MC = window.S88Micro, L = window.S88L, Host = window.S88Host;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
/** @typedef {[string, string, number, number, Record<string, number>]} SNode */
/** @typedef {[string, string | number, string, string | number]} SWire */
/** @typedef {{ name: string, tip: string, about: string, knobs: string[], defaults: number[], nodes: SNode[], wires: SWire[] }} StudioTool */

// a patch written down: n(id, type, column, half-row, settings) puts a node on the board's grid, w(from, out, to, in) a cable
const patch = () => {
  /** @type {SNode[]} */ const nodes = []; /** @type {SWire[]} */ const wires = [];
  return { nodes, wires,
    n: (/** @type {string} */ id, /** @type {string} */ type, /** @type {number} */ col, /** @type {number} */ row, /** @type {Record<string, number>} */ p = {}) => { nodes.push([id, type, 12 + col * 112, 8 + row * 24, p]); return id; },
    w: (/** @type {string} */ from, /** @type {string | number} */ out, /** @type {string} */ to, /** @type {string | number} */ inp) => { wires.push([from, out, to, inp]); } };
};
const native = (/** @type {string} */ name) => MC.NATIVES.findIndex(x => x[0] === name);
/** the two channels summed to one, at half */
const mono = (/** @type {ReturnType<typeof patch>} */ g, /** @type {number} */ col, /** @type {number} */ row) => {
  g.n('sum', 'ADD', col, row); g.n('mono', 'GAIN', col + 1, row, { amt: 0.5 });
  g.w('in', 'L', 'sum', 'a'); g.w('in', 'R', 'sum', 'b'); g.w('sum', 0, 'mono', 'in'); return 'mono';
};

// ======================================================================= THE TAPE STUDIO
/** a loop of tape past four playback heads, a quarter of the loop apart: what the last head plays is recorded again */
function tapeLoop() {
  const g = patch(), { n, w } = g;
  n('in', 'IN', 0, 8); n('out', 'OUT', 8, 8);
  n('len', 'KNOB', 0, 0, { knob: 0, lo: 0.08, hi: 1.5, curve: 1 }); n('fb', 'KNOB', 4, 0, { knob: 1, lo: 0, hi: 0.95 });
  n('tone', 'KNOB', 5, 0, { knob: 2, lo: 600, hi: 12000, curve: 1 }); n('mix', 'KNOB', 6, 0, { knob: 3, lo: 0, hi: 1 });
  n('q1', 'Cx', 1, 0, { b: 0.25 }); n('q2', 'Cx', 1, 2, { b: 0.5 }); n('q3', 'Cx', 1, 4, { b: 0.75 });
  for (const q of ['q1', 'q2', 'q3']) w('len', 0, q, 'a');
  mono(g, 1, 8);
  n('rec', 'ADD', 3, 8); n('tape', 'TAPE', 4, 6, { max: 1.6 });
  w('mono', 0, 'rec', 'a'); w('rec', 0, 'tape', 'in'); w('q1', 0, 'tape', 't1'); w('q2', 0, 'tape', 't2'); w('q3', 0, 'tape', 't3'); w('len', 0, 'tape', 't4');
  n('dull', 'LOWPASS', 5, 12); n('sat', 'SATURATE', 4, 12); n('again', 'GAIN', 3, 12);
  w('tape', 'h4', 'dull', 'in'); w('tone', 0, 'dull', 'hz'); w('dull', 0, 'sat', 'in'); w('sat', 0, 'again', 'in'); w('fb', 0, 'again', 'amt'); w('again', 0, 'rec', 'b');
  n('hl', 'ADD', 5, 4); n('hr', 'ADD', 5, 8); n('gl', 'GAIN', 6, 4, { amt: 0.7 }); n('gr', 'GAIN', 6, 8, { amt: 0.7 });
  w('tape', 'h1', 'hl', 'a'); w('tape', 'h3', 'hl', 'b'); w('tape', 'h2', 'hr', 'a'); w('tape', 'h4', 'hr', 'b'); w('hl', 0, 'gl', 'in'); w('hr', 0, 'gr', 'in');
  n('xl', 'MIX', 7, 4); n('xr', 'MIX', 7, 8);
  w('in', 'L', 'xl', 'a'); w('gl', 0, 'xl', 'b'); w('mix', 0, 'xl', 'x'); w('in', 'R', 'xr', 'a'); w('gr', 0, 'xr', 'b'); w('mix', 0, 'xr', 'x');
  w('xl', 0, 'out', 'L'); w('xr', 0, 'out', 'R');
  return { name: 'TAPE LOOP', tip: 'A loop of tape past four playback heads, the last recorded again', about: 'A LOOP OF TAPE PAST FOUR PLAYBACK HEADS, A QUARTER OF IT APART; THE LAST HEAD RECORDED AGAIN', knobs: ['LENGTH', 'AGAIN', 'TONE', 'MIX'], defaults: [55, 60, 60, 50], nodes: g.nodes, wires: g.wires };
}
/** the transport's speed never steady: a slow wow and a quick flutter move the head's time, so the pitch */
function wowFlutter() {
  const g = patch(), { n, w } = g;
  n('in', 'IN', 0, 8); n('out', 'OUT', 6, 8);
  n('wow', 'KNOB', 0, 0, { knob: 0, lo: 0, hi: 0.006 }); n('flut', 'KNOB', 0, 2, { knob: 1, lo: 0, hi: 0.0004 });
  n('wrate', 'KNOB', 0, 4, { knob: 2, lo: 0.2, hi: 2, curve: 1 }); n('frate', 'KNOB', 0, 6, { knob: 3, lo: 4, hi: 14, curve: 1 });
  n('slow', 'LFO', 1, 0); n('quick', 'LFO', 1, 3); w('wrate', 0, 'slow', 'hz'); w('wow', 0, 'slow', 'depth'); w('frate', 0, 'quick', 'hz'); w('flut', 0, 'quick', 'depth');
  n('both', 'ADD', 2, 1); n('rest', 'NUMBER', 2, 4, { v: 0.008 }); n('time', 'ADD', 3, 2);
  w('slow', 0, 'both', 'a'); w('quick', 0, 'both', 'b'); w('both', 0, 'time', 'a'); w('rest', 0, 'time', 'b');
  n('tl', 'TAPE', 4, 4, { max: 0.05 }); n('tr', 'TAPE', 4, 9, { max: 0.05 });
  w('in', 'L', 'tl', 'in'); w('in', 'R', 'tr', 'in'); w('time', 0, 'tl', 't1'); w('time', 0, 'tr', 't1'); w('tl', 'h1', 'out', 'L'); w('tr', 'h1', 'out', 'R');
  return { name: 'WOW AND FLUTTER', tip: 'A transport never quite steady, so the pitch wanders and shakes', about: 'A TRANSPORT NEVER QUITE STEADY: A SLOW WOW AND A QUICK FLUTTER MOVE THE HEAD, SO THE PITCH', knobs: ['WOW', 'FLUTTER', 'WOW RATE', 'FLUT RATE'], defaults: [35, 30, 50, 50], nodes: g.nodes, wires: g.wires };
}
/** a copy of a copy of a copy: the machine's TAPE three times over, the top lost again after each */
function generationLoss() {
  const g = patch(), { n, w } = g, fx = native('TAPE');
  n('in', 'IN', 0, 6); n('out', 'OUT', 7, 6);
  n('drive', 'KNOB', 0, 0, { knob: 0, lo: 0, hi: 100 }); n('wow', 'KNOB', 1, 0, { knob: 1, lo: 0, hi: 100 }); n('hiss', 'KNOB', 2, 0, { knob: 2, lo: 0, hi: 100 }); n('top', 'KNOB', 3, 0, { knob: 3, lo: 2500, hi: 15000, curve: 1 });
  let l = ['in', 'L'], r = ['in', 'R'];
  for (let k = 1; k <= 3; ++k) {
    const c = k * 2 - 1;
    n('copy' + k, 'NATIVE', c, 4, { fx, p4: 0 }); n('l' + k, 'LOWPASS', c + 1, 4); n('r' + k, 'LOWPASS', c + 1, 7);
    w(l[0], l[1], 'copy' + k, 'L'); w(r[0], r[1], 'copy' + k, 'R'); w('drive', 0, 'copy' + k, 'p1'); w('wow', 0, 'copy' + k, 'p2'); w('hiss', 0, 'copy' + k, 'p3');
    w('copy' + k, 'L', 'l' + k, 'in'); w('copy' + k, 'R', 'r' + k, 'in'); w('top', 0, 'l' + k, 'hz'); w('top', 0, 'r' + k, 'hz');
    l = ['l' + k, 'out']; r = ['r' + k, 'out'];
  }
  w(l[0], l[1], 'out', 'L'); w(r[0], r[1], 'out', 'R');
  return { name: 'GENERATION LOSS', tip: 'A copy of a copy of a copy, each duller, noisier and less steady', about: 'A COPY OF A COPY OF A COPY: THE MACHINE\'S TAPE THREE TIMES OVER, THE TOP LOST AGAIN EACH TIME', knobs: ['LEVEL', 'WOW', 'HISS', 'TOP'], defaults: [45, 25, 30, 55], nodes: g.nodes, wires: g.wires };
}

// ======================================================================= THE OSCILLATOR STUDIO
// the bank as it starts, tuned by hand: five sines, three squares (the VCO block's pulse, band-limited), and noise in a band
const BANK = /** @type {[string, number, number][]} */ ([['sine', 110, 0.16], ['sine', 164.8, 0.12], ['sine', 277.2, 0.1], ['sine', 466.2, 0.08], ['sine', 739.9, 0.06], ['square', 55, 0.07], ['square', 82.4, 0.05], ['square', 329.6, 0.03]]);
/** nine sources added: each oscillator's pitch on its TUNE node (A), its level on its GAIN; the track's own loudness may key them */
function oscBank() {
  const g = patch(), { n, w } = g;
  n('in', 'IN', 0, 20); n('out', 'OUT', 9, 10);
  n('level', 'KNOB', 6, 0, { knob: 0, lo: 0, hi: 2 }); n('tune', 'KNOB', 0, 0, { knob: 1, lo: 0.5, hi: 2, curve: 1 }); n('keyed', 'KNOB', 4, 20, { knob: 2, lo: 0, hi: 1 }); n('hiss', 'KNOB', 0, 18, { knob: 3, lo: 0, hi: 0.5 });
  let last = '';
  BANK.forEach(([kind, hz, lvl], i) => {
    const k = i + 1, row = 2 + i * 2;
    n('tune' + k, 'Cx', 1, row, { a: hz }); w('tune', 0, 'tune' + k, 'b');
    // a sine: a phase into SINE; a square: the VCO block's pulse, band-limited (BLEP), at half width
    let o = 'osc' + k;
    if (kind === 'square') { n(o, 'VCO', 3, row, { width: 0.5 }); w('tune' + k, 0, o, 'hz'); n('lvl' + k, 'GAIN', 5, row, { amt: lvl }); w(o, 'pulse', 'lvl' + k, 'in'); }
    else { n('ramp' + k, 'RAMP', 2, row, { phase: (i * 0.37) % 1 }); n(o, 'SINE', 3, row); w('tune' + k, 0, 'ramp' + k, 'hz'); w('ramp' + k, 0, o, 'in'); n('lvl' + k, 'GAIN', 5, row, { amt: lvl }); w(o, 0, 'lvl' + k, 'in'); }
    if (last) { n('add' + k, 'ADD', 6, row); w(last, 0, 'add' + k, 'a'); w('lvl' + k, 0, 'add' + k, 'b'); last = 'add' + k; } else last = 'lvl' + k;
  });
  n('noise', 'NOISE', 1, 18); n('band', 'LOWPASS', 2, 18, { hz: 2400, q: 3 }); n('lvl9', 'GAIN', 5, 18); n('add9', 'ADD', 6, 18);
  w('noise', 0, 'band', 'in'); w('band', 0, 'lvl9', 'in'); w('hiss', 0, 'lvl9', 'amt'); w(last, 0, 'add9', 'a'); w('lvl9', 0, 'add9', 'b');
  // the key: the track's own loudness, followed, opens the bank (KEYED 0: always open)
  mono(g, 1, 20);
  n('env', 'FOLLOW', 3, 20, { ms: 12 }); n('open', 'GAIN', 3, 22, { amt: 6 }); n('top', 'CLIP', 4, 22, { level: 1 }); n('one', 'NUMBER', 5, 22, { v: 1 }); n('key', 'MIX', 6, 20);
  w('mono', 0, 'env', 'in'); w('env', 0, 'open', 'in'); w('open', 0, 'top', 'in'); w('one', 0, 'key', 'a'); w('top', 0, 'key', 'b'); w('keyed', 0, 'key', 'x');
  n('gate', 'MULT', 7, 10); n('vol', 'GAIN', 8, 10);
  w('add9', 0, 'gate', 'a'); w('key', 0, 'gate', 'b'); w('gate', 0, 'vol', 'in'); w('level', 0, 'vol', 'amt'); w('vol', 0, 'out', 'L'); w('vol', 0, 'out', 'R');
  return { name: 'OSCILLATOR BANK', tip: 'Mix five sine waves, three square waves and noise', about: 'NINE SOURCES TUNED BY HAND: FIVE SINES, THREE SQUARES AND NOISE, ADDED. KEYED, THEY SOUND ONLY WHILE THE TRACK DOES', knobs: ['LEVEL', 'TUNE', 'KEYED', 'NOISE'], defaults: [50, 50, 0, 20], nodes: g.nodes, wires: g.wires };
}
/** a sine swept up and down by a slower one: a test oscillator, played */
function wobbulator() {
  const g = patch(), { n, w } = g;
  n('in', 'IN', 0, 8); n('out', 'OUT', 7, 4);
  n('centre', 'KNOB', 0, 0, { knob: 0, lo: 40, hi: 4000, curve: 1 }); n('width', 'KNOB', 0, 2, { knob: 1, lo: 0, hi: 0.9 }); n('rate', 'KNOB', 0, 4, { knob: 2, lo: 0.05, hi: 20, curve: 1 }); n('level', 'KNOB', 0, 6, { knob: 3, lo: 0, hi: 0.8 });
  n('sweep', 'LFO', 1, 3); n('one', 'NUMBER', 1, 6, { v: 1 }); n('about', 'ADD', 2, 4); n('read', 'CONTROL', 3, 4); n('hz', 'Cx', 4, 2);
  w('rate', 0, 'sweep', 'hz'); w('width', 0, 'sweep', 'depth'); w('sweep', 0, 'about', 'a'); w('one', 0, 'about', 'b'); w('about', 0, 'read', 'in'); w('centre', 0, 'hz', 'a'); w('read', 0, 'hz', 'b');
  n('ramp', 'RAMP', 5, 2); n('osc', 'SINE', 5, 4); n('vol', 'GAIN', 6, 4);
  w('hz', 0, 'ramp', 'hz'); w('ramp', 0, 'osc', 'in'); w('osc', 0, 'vol', 'in'); w('level', 0, 'vol', 'amt'); w('vol', 0, 'out', 'L'); w('vol', 0, 'out', 'R');
  return { name: 'WOBBULATOR', tip: 'A sine swept up and down by a slower one', about: 'A SINE SWEPT UP AND DOWN BY A SLOWER ONE: A TEST OSCILLATOR, PLAYED', knobs: ['CENTRE', 'WIDTH', 'RATE', 'LEVEL'], defaults: [45, 60, 45, 50], nodes: g.nodes, wires: g.wires };
}
/** the track times an oscillator, or the left channel times the right: sums and differences, nothing of either left */
function ringModulator() {
  const g = patch(), { n, w } = g;
  n('in', 'IN', 0, 6); n('out', 'OUT', 7, 6);
  n('pitch', 'KNOB', 0, 0, { knob: 0, lo: 20, hi: 5000, curve: 1 }); n('other', 'KNOB', 2, 0, { knob: 1, lo: 0, hi: 1 }); n('depth', 'KNOB', 4, 0, { knob: 2, lo: 0, hi: 1 }); n('level', 'KNOB', 5, 0, { knob: 3, lo: 0, hi: 2 });
  n('ramp', 'RAMP', 1, 2); n('osc', 'SINE', 2, 3); n('with', 'MIX', 3, 4); n('ring', 'MULT', 4, 5); n('wet', 'MIX', 5, 6); n('vol', 'GAIN', 6, 6);
  w('pitch', 0, 'ramp', 'hz'); w('ramp', 0, 'osc', 'in'); w('osc', 0, 'with', 'a'); w('in', 'R', 'with', 'b'); w('other', 0, 'with', 'x');
  w('in', 'L', 'ring', 'a'); w('with', 0, 'ring', 'b'); w('in', 'L', 'wet', 'a'); w('ring', 0, 'wet', 'b'); w('depth', 0, 'wet', 'x');
  w('wet', 0, 'vol', 'in'); w('level', 0, 'vol', 'amt'); w('vol', 0, 'out', 'L'); w('vol', 0, 'out', 'R');
  return { name: 'RING MODULATOR', tip: 'The track times an oscillator, or its left channel times its right', about: 'THE TRACK TIMES AN OSCILLATOR, OR ITS LEFT TIMES ITS RIGHT: THE SUMS AND DIFFERENCES OF THEIR PITCHES', knobs: ['PITCH', 'L X R', 'DEPTH', 'LEVEL'], defaults: [50, 0, 100, 50], nodes: g.nodes, wires: g.wires };
}
/** eight filters an octave apart, each band's level under one of four knobs (two octaves a knob) */
function octaveFilters() {
  const g = patch(), { n, w } = g, F = [63, 125, 250, 500, 1000, 2000, 4000, 8000];
  n('in', 'IN', 0, 9); n('out', 'OUT', 7, 9);
  ['low', 'lowmid', 'highmid', 'high'].forEach((id, k) => n(id, 'KNOB', 0, k * 2, { knob: k, lo: 0, hi: 2 }));
  mono(g, 0, 12);
  let last = '';
  F.forEach((f, i) => {
    const k = i + 1, row = i * 2;
    n('from' + k, 'HIGHPASS', 2, row, { hz: Math.round(f / Math.SQRT2), q: 0.9 }); n('to' + k, 'LOWPASS', 3, row, { hz: Math.round(f * Math.SQRT2), q: 0.9 }); n('band' + k, 'GAIN', 4, row);
    w('mono', 0, 'from' + k, 'in'); w('from' + k, 0, 'to' + k, 'in'); w('to' + k, 0, 'band' + k, 'in'); w(['low', 'lowmid', 'highmid', 'high'][i >> 1], 0, 'band' + k, 'amt');
    if (last) { n('add' + k, 'ADD', 5, row); w(last, 0, 'add' + k, 'a'); w('band' + k, 0, 'add' + k, 'b'); last = 'add' + k; } else last = 'band' + k;
  });
  w(last, 0, 'out', 'L'); w(last, 0, 'out', 'R');
  return { name: 'OCTAVE FILTERS', tip: 'Eight filters an octave apart, 63 Hz to 8 kHz, two octaves a knob', about: 'EIGHT FILTERS AN OCTAVE APART, 63 HZ TO 8 KHZ: FOUR KNOBS, TWO OCTAVES EACH. A BAND ALONE IS A VOICE OF ITS OWN', knobs: ['LOW', 'LOW MID', 'HIGH MID', 'HIGH'], defaults: [50, 50, 50, 50], nodes: g.nodes, wires: g.wires };
}
/** one of the machine's reverbs between two filters: a loudspeaker and a microphone in a bare room, or a steel plate */
function chamber(/** @type {string} */ name, /** @type {string} */ fx, /** @type {string} */ tip, /** @type {string} */ about, /** @type {string[]} */ knobs, /** @type {number[]} */ defaults) {
  const g = patch(), { n, w } = g;
  n('in', 'IN', 0, 6); n('out', 'OUT', 6, 6);
  n('k1', 'KNOB', 0, 0, { knob: 0, lo: 0, hi: 100 }); n('k2', 'KNOB', 1, 0, { knob: 1, lo: 0, hi: 100 }); n('tone', 'KNOB', 3, 0, { knob: 2, lo: 1200, hi: 14000, curve: 1 }); n('far', 'KNOB', 4, 0, { knob: 3, lo: 0, hi: 1 });
  n('thinl', 'HIGHPASS', 1, 5, { hz: 160 }); n('thinr', 'HIGHPASS', 1, 8, { hz: 160 }); n('room', 'NATIVE', 2, 5, { fx: native(fx), p3: 40, p4: 80 });
  n('darkl', 'LOWPASS', 3, 5); n('darkr', 'LOWPASS', 3, 8); n('xl', 'MIX', 5, 4); n('xr', 'MIX', 5, 8);
  w('in', 'L', 'thinl', 'in'); w('in', 'R', 'thinr', 'in'); w('thinl', 0, 'room', 'L'); w('thinr', 0, 'room', 'R'); w('k1', 0, 'room', 'p1'); w('k2', 0, 'room', 'p2');
  w('room', 'L', 'darkl', 'in'); w('room', 'R', 'darkr', 'in'); w('tone', 0, 'darkl', 'hz'); w('tone', 0, 'darkr', 'hz');
  w('in', 'L', 'xl', 'a'); w('darkl', 0, 'xl', 'b'); w('far', 0, 'xl', 'x'); w('in', 'R', 'xr', 'a'); w('darkr', 0, 'xr', 'b'); w('far', 0, 'xr', 'x'); w('xl', 0, 'out', 'L'); w('xr', 0, 'out', 'R');
  return { name, tip, about, knobs, defaults, nodes: g.nodes, wires: g.wires };
}

// ======================================================================= THE GRANULAR OSCILLATOR
// where SPRAY puts each of the four heads, as a part of it
const SPRAY = [0, 0.61, 0.27, 0.89];
/** four grains at once from the last seconds of the track: each a head crossing the tape under a window, a quarter of a
 * grain apart. The head's speed across the tape is the grain's pitch; where it starts, POSITION and its share of SPRAY */
function grainCloud() {
  const g = patch(), { n, w } = g;
  n('in', 'IN', 0, 14); n('out', 'OUT', 9, 12);
  n('rate', 'KNOB', 0, 0, { knob: 0, lo: 50, hi: 2.5, curve: 1 }); n('size', 'KNOB', 0, 2, { knob: 0, lo: 0.02, hi: 0.4, curve: 1 }); // (a grain of SIZE seconds: 1 / SIZE of them a second from each head)
  n('pitch', 'KNOB', 0, 4, { knob: 1, lo: 0.5, hi: 2, curve: 1 }); n('pos', 'KNOB', 0, 6, { knob: 2, lo: 0.005, hi: 1.5 }); n('spray', 'KNOB', 0, 8, { knob: 3, lo: 0, hi: 0.5 });
  n('less', 'Cx', 1, 4, { b: -1 }); n('slip', 'C+', 2, 4, { b: 1 }); n('cross', 'Cx', 3, 3); n('from', 'C+', 1, 6); // (the head crosses SIZE x (1 - PITCH) of tape in a grain)
  w('pitch', 0, 'less', 'a'); w('less', 0, 'slip', 'a'); w('size', 0, 'cross', 'a'); w('slip', 0, 'cross', 'b'); w('pos', 0, 'from', 'a'); w('size', 0, 'from', 'b');
  mono(g, 1, 14);
  n('tape', 'TAPE', 6, 10, { max: 2.6 }); w('mono', 0, 'tape', 'in');
  for (let k = 0; k < 4; ++k) {
    const i = k + 1, row = 10 + k * 5, h = 'h' + i;
    n('go' + i, 'RAMP', 3, row, { phase: k / 4 }); n('env' + i, 'RAMP', 3, row + 2, { phase: (k / 4 + 0.75) % 1 }); n('win' + i, 'SINE', 4, row + 2);
    n('move' + i, 'GAIN', 4, row); n('off' + i, 'Cx', 1, row, { b: SPRAY[k] }); n('at' + i, 'C+', 2, row); n('time' + i, 'ADD', 5, row);
    w('rate', 0, 'go' + i, 'hz'); w('rate', 0, 'env' + i, 'hz'); w('env' + i, 0, 'win' + i, 'in'); w('go' + i, 0, 'move' + i, 'in'); w('cross', 0, 'move' + i, 'amt');
    w('spray', 0, 'off' + i, 'a'); w('from', 0, 'at' + i, 'a'); w('off' + i, 0, 'at' + i, 'b'); w('move' + i, 0, 'time' + i, 'a'); w('at' + i, 0, 'time' + i, 'b'); w('time' + i, 0, 'tape', 't' + i);
    n('shut' + i, 'MULT', 7, row); n('grain' + i, 'ADD', 7, row + 2); // (the head under its window: h x (1 + sin), nothing at the grain's two ends)
    w('tape', h, 'shut' + i, 'a'); w('win' + i, 0, 'shut' + i, 'b'); w('shut' + i, 0, 'grain' + i, 'a'); w('tape', h, 'grain' + i, 'b');
  }
  n('l', 'ADD', 8, 10); n('r', 'ADD', 8, 15); n('gl', 'GAIN', 8, 12, { amt: 0.5 }); n('gr', 'GAIN', 8, 17, { amt: 0.5 });
  w('grain1', 0, 'l', 'a'); w('grain3', 0, 'l', 'b'); w('grain2', 0, 'r', 'a'); w('grain4', 0, 'r', 'b'); w('l', 0, 'gl', 'in'); w('r', 0, 'gr', 'in'); w('gl', 0, 'out', 'L'); w('gr', 0, 'out', 'R');
  return { name: 'GRAIN CLOUD', tip: 'Four grains at once from the last seconds of the track', about: 'FOUR GRAINS AT ONCE FROM THE TRACK\'S LAST SECONDS: THEIR SIZE, THEIR PITCH, HOW FAR BACK, AND HOW SCATTERED', knobs: ['SIZE', 'PITCH', 'POSITION', 'SPRAY'], defaults: [55, 50, 10, 20], nodes: g.nodes, wires: g.wires };
}

// ======================================================================= the keyboard tools
// A card's tools that are not inserts but the track's own sound: one pick makes the shown track play the recording
// chosen on SAMPLE from the keys. VARISPEED: a SAMPLE operator following the keys (an octave down is half the speed,
// twice as long, as tape is); GRAINS: SPECTRA's GRAINS model (THE GRANULAR OSCILLATOR, spec 56.2) on it.
/** @typedef {{ name: string, tip: string, about: string, ops: (group: string) => [string, CommandArgs][] }} StudioKeys */
const soundOf = (/** @type {string} */ type, /** @type {Record<string, number>} */ v, /** @type {number} */ ring) => (/** @type {string} */ group) => {
  /** @type {[string, CommandArgs][]} */ const l = [['op.kind', { k: 0, type }], ['op.sample', { k: 0, group }]];
  for (const [key, value] of Object.entries(v)) l.push(['op.value', { k: 0, key, value }]);
  l.push(['env.value', { k: 0, key: 'a', where: 'op', value: 2 }], ['env.value', { k: 0, key: 's', where: 'op', value: 100 }], ['env.value', { k: 0, key: 'r', where: 'op', value: ring }],
    ['patch.value', { key: 'cut', value: 127 }], ['patch.value', { key: 'res', value: 0 }], ['op.kind', { k: 1, type: 'OFF' }], ['op.kind', { k: 2, type: 'OFF' }], ['op.kind', { k: 3, type: 'OFF' }]);
  return l;
};
/** @type {StudioKeys} */
const VARISPEED = { name: 'VARISPEED', tip: 'The recording chosen on SAMPLE played from the keys, a key a speed', about: 'A RECORDING PLAYED FROM THE KEYS AT ANY SPEED: AN OCTAVE DOWN IS HALF THE SPEED, TWICE AS LONG',
  ops: soundOf('SAMPLE', { keytrack: 1, rrMode: 0, rev: 0 }, 600) };
/** @type {StudioKeys} */
const GRAINS = { name: 'GRAINS', tip: 'The recording chosen on SAMPLE as a cloud of grains, from the keys', about: 'THE RECORDING AS GRAINS AT THE KEY\'S PITCH: SIZE, DENSITY, PLACE, SPRAY ON SOUND',
  ops: soundOf('SPECTRA', { wave: 3, keytrack: 1, pos: 40, posY: 80, posZ: 30, dens: 70, detune: 15, pw: 50 }, 1500) };

// ======================================================================= the cards
/** @type {{ id: string, name: string, short: string, about: string, tools: StudioTool[], keys: StudioKeys[], pieces: { name: string, file: string, about: string }[] }[]} */
const STUDIOS = [
  { id: 'tape', name: 'THE TAPE STUDIO', short: 'TAPE', about: 'A RECORDING AS THE INSTRUMENT: ITS SPEED, ITS DIRECTION, THE LOOP, THE SPLICE, THE COPY OF A COPY',
    tools: [tapeLoop(), wowFlutter(), generationLoss()], keys: [VARISPEED],
    pieces: [{ name: 'TAPE STUDY', file: 'tape-study', about: 'A bell at five speeds and backwards, looped, then copied three times' },
      { name: 'SPLICE STUDY', file: 'splice-study', about: 'A gong on the AUDIO track, cut in four and joined out of order' }] },
  { id: 'osc', name: 'THE OSCILLATOR STUDIO', short: 'OSCILLATORS', about: 'TEST GEAR AS THE INSTRUMENT: OSCILLATORS TUNED BY HAND, FILTERS, A RING MODULATOR, A ROOM',
    tools: [oscBank(), wobbulator(), ringModulator(), octaveFilters(),
      chamber('ECHO CHAMBER', 'ROOM', 'A loudspeaker and a microphone in a bare room', 'A LOUDSPEAKER AND A MICROPHONE IN A BARE ROOM: THE MACHINE\'S ROOM BETWEEN TWO FILTERS', ['SIZE', 'DAMPING', 'TONE', 'DISTANCE'], [60, 40, 60, 35]),
      chamber('PLATE', 'PLATE', 'A steel plate on springs, driven and heard', 'A STEEL PLATE ON SPRINGS, DRIVEN AND HEARD: THE MACHINE\'S PLATE BETWEEN TWO FILTERS', ['DECAY', 'DAMPING', 'TONE', 'DISTANCE'], [55, 35, 75, 30])], keys: [],
    pieces: [{ name: 'OSCILLATOR STUDY', file: 'oscillator-study', about: 'The bank keyed by a drum, a wobbulator in the chamber, noise ring modulated' }] },
  { id: 'grains', name: 'THE GRANULAR OSCILLATOR', short: 'GRAINS', about: 'A SOUND AS A CLOUD OF SHORT GRAINS: THEIR SIZE, PITCH, PLACE AND SCATTER',
    tools: [grainCloud()], keys: [GRAINS],
    pieces: [{ name: 'GRAIN STUDY', file: 'grain-study', about: 'One held choir chord read as grains, longer and lower as it goes' },
      { name: 'GRAIN KEYS', file: 'grain-keys', about: 'The choir from the keys as grains, a bell slowed, a bell scattered' }] },
];
A.STUDIOS = STUDIOS;
// A script sees the factory ranges. Edited graphs in Mix use their own.
const panels=new WeakMap();
A.studioControlsOf=tool=>{
  if (!panels.has(tool)) {
    const face=A.studioFace({...tool,graph:A.studioGraph(tool)});
    panels.set(tool,face?.controls||[]);
  }
  return panels.get(tool);
};
// A study can clear the song before it gets to its first tool. Check literal
// calls first. Leave computed names and settings to the SPL interpreter.
A.durationError=id=>id==='insert.duration'?'Tape Loop takes up to one bar. Try "1 beat", "1 bar" or "Free ms".':
  'Choose 1 to 64 steps. Try "1/8", "3 beats" or "2 bars".'+(id==='loop.length'?' Use "Free" to stop by hand.':'');
A.studioToolIssue=parsed=>{
  if (!parsed.ok) return null;
  const checkTools=parsed.uses?.includes('studios') && !parsed.defs?.tool;
  const tools=STUDIOS.flatMap(c=>c.tools);
  const pending=[...(parsed.prog || []),...Object.values(parsed.defs || {})].reverse();
  while (pending.length) {
    const s=pending.pop();
    for (const block of [s.no,s.yes,s.body]) if (Array.isArray(block))
      for (let i=block.length-1;i>=0;i--) pending.push(block[i]);
    const times=A.durationWords.get(s.id), value=s.args?.value;
    if (times && value?.k==='lit' && typeof value.v==='string' && !Object.hasOwn(times,value.v.trim().toLowerCase()))
      return {line:value.line || s.line,error:A.durationError(s.id)};
    if (!checkTools || s.e?.k!=='call' || s.e.f!=='tool') continue;
    const [,name,settings]=s.e.args;
    if (name?.k!=='lit' || typeof name.v!=='string') continue;
    const tool=tools.find(t=>t.name===name.v.toUpperCase()), line=name.line || s.line;
    if (!tool) {
      const near=window.S88Spl.nearby(name.v,tools.map(t=>t.name));
      return {line,error:'Unknown studio tool "'+name.v+'". '+(near?'Did you mean '+near+'?':'Press Tab inside the quotes to see the tools.')};
    }
    if (settings?.k==='lit') return {line:settings.line || line,error:'Give '+tool.name+' a map of named knobs or a list of values.'};
    if (settings?.k!=='list' && settings?.k!=='map') continue;
    const seen=new Set();
    for (const [key,v] of settings.k==='list'?settings.items.entries():settings.kv) {
      const at=v.line || settings.line || line;
      const i=typeof key==='number'?key:tool.knobs.indexOf(key.replaceAll('_',' ').toUpperCase());
      if (i<0) {
        const near=window.S88Spl.nearby(key,tool.knobs.map(n=>n.toLowerCase().replaceAll(' ','_')));
        return {line:at,error:tool.name+' has no knob "'+key+'". '+(near?'Did you mean '+near+'?':'Choose '+tool.knobs.join(', ')+'.')};
      }
      if (seen.has(i)) return {line:at,error:'Set '+tool.knobs[i]+' only once.'};
      seen.add(i);
      if (i>=tool.knobs.length) return {line:at,error:tool.name+' takes up to '+tool.knobs.length+' settings in order. '+tool.knobs.join(', ')+'.'};
      const n=v.k==='lit'?v.v:v.k==='neg' && v.a.k==='lit'?-v.a.v:undefined;
      if (typeof n==='string') {
        const tape=tool.name==='TAPE LOOP' && i===0;
        if (tape && Object.hasOwn(A.tapeTimes,n.trim().toLowerCase())) continue;
        const {error}=window.S88Spl.knobValue(A.studioControlsOf(tool)[i],n);
        if (error) return {line:at,error:tool.name+' '+tool.knobs[i]+'. '+error+(tape?' Or use a length like "1/8", "2 beats" or "1 bar".':'')};
        continue;
      }
      if (n!==undefined && (!Number.isInteger(n) || n<0 || n>100))
        return {line:at,error:tool.name+' setting '+(i+1)+' is '+tool.knobs[i]+'. Use a whole number from 0 to 100. The default is '+tool.defaults[i]+'.'};
    }
  }
  return null;
};
/** a tool as a design's patch */
A.studioGraph = (/** @type {StudioTool} */ f) => /** @type {MicroGraph} */ ({ knobs: f.knobs.slice(), defaults: f.defaults.slice(),
  nodes: f.nodes.map(([id, type, x, y, p]) => ({ id, type, x, y, p: Object.assign({}, p) })), wires: f.wires.map(([from, out, to, inp]) => ({ from, out, to, in: inp })) });
/** a tool by its name (a script's way), or by its card and its place on it (the menu's) */
const toolAt = (/** @type {CommandArgs} */ a) => { if (a.name != null) { for (const c of STUDIOS) for (const f of c.tools) if (f.name === String(a.name).toUpperCase()) return f; return null; }
  const c = a.card != null && a.card >= 0 ? STUDIOS[a.card | 0] : null; return c && a.tool != null ? c.tools[a.tool | 0] || null : null; };
const pieceAt = (/** @type {CommandArgs} */ a) => { const c = STUDIOS[a.card | 0]; return c && a.card >= 0 ? c.pieces[a.k | 0] || null : null; };
const progs = (/** @type {Song} */ s) => /** @type {MicroProg[]} */ (/** @type {any} */ (s).micro || []);
const SCRIPT = 6, MUSIC = 2; // (DESIGN's tools: A.DESIGN_TOOLS)

// Compare the complete program, including graph, defaults and instructions.
// Keep designs in use independent even when their knob values happen to match.
const factory=new WeakMap();
/** @param {StudioTool} f */
function original(f) {
  if (!factory.has(f)) factory.set(f,A.effectEntry(A.studioGraph(f),f.name,f.about));
  return /** @type {MicroProg} */ (factory.get(f));
}
/** @param {string} name @param {string} base */
const named=(name,base)=>name===base ||
  name.startsWith(base+' ') && /^\d+$/.test(name.slice(base.length+1));
/** @param {Song} song @param {StudioTool} f */
function available(song,f) {
  const list=progs(song);
  if (!list.some(p=>named(p.name,f.name))) return -1;
  const used=new Set();
  A.remapInserts(song,x=>{if (x.type==='USER') used.add(x.prog);return x;});
  const entry=original(f);
  return list.findIndex((p,i)=>!used.has(i) && named(p.name,f.name) && O.equal(p,{...entry,name:p.name}));
}
/** @param {CommandCtx} c @param {StudioTool} f */
function prepare(c,f,reuse=false) {
  const list=progs(c.s), free=reuse?available(c.s,f):-1;
  const index=free<0?list.length:free;
  U.design.tool=MUSIC; U.design.prog=index; U.design.sel=''; U.design.wire=null;
  if (free>=0) return {entry:list[index],index,ops:[]};
  const entry=O.clone(original(f)), used=new Set(list.map(p=>p.name));
  let k=1;
  while (used.has(entry.name)) entry.name=(f.name.slice(0,21)+' '+(++k)).slice(0,24);
  return {entry,index,ops:[O.set(['micro'],list.concat([entry]))]};
}
C.defs('design', [
  { id: 'design.studioMenu', args: { open: 'fn?' }, label: 'STUDIOS', icon: 'folder', tip: 'Studio tools and pieces', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'design.studio', args: { name: 'str?', card: 'int?', tool: 'int?' }, label: (c, a) => { const f = toolAt(a); return f ? f.name : 'A STUDIO\'S TOOL'; }, icon: 'link',
    when: (c, a) => !!toolAt(a) && progs(c.s).length < 64, whyNot: c => progs(c.s).length >= 64 ? '64 designs at most' : 'No such tool on the cards',
    tip: (c, a) => { const f = toolAt(a); return f ? f.tip : 'Studio tool'; },
    gen: (c, r) => { const card = rnd(r, STUDIOS.length); return { card, tool: rnd(r, STUDIOS[card].tools.length) }; },
    run: (c, a) => {
      return prepare(c,/** @type {StudioTool} */ (toolAt(a))).ops;
    } },
  { id: 'design.studioPiece', args: { card: 'int', k: 'int' }, label: (c, a) => { const p = pieceAt(a); return p ? p.name : 'A STUDIO\'S PIECE'; }, icon: 'shText', when: (c, a) => !!pieceAt(a),
    tip: (c, a) => { const p = pieceAt(a); return p ? p.about : 'Studio piece'; },
    gen: (c, r) => { const card = rnd(r, STUDIOS.length); return { card, k: rnd(r, STUDIOS[card].pieces.length) }; },
    run: (c, a) => { const p = /** @type {NonNullable<ReturnType<typeof pieceAt>>} */ (pieceAt(a));
      return Promise.resolve(L.fetchText('spl/studios/' + p.file + '.spl')).then(src => {
        if (src == null) { Host.say('That script is not on the card here'); return null; }
        U.spl.src = String(src).slice(0, 20000); U.spl.err = ''; U.spl.line = 0; U.spl.name = 'studios/' + p.file; U.design.tool = SCRIPT; Host.say(p.name + ': RUN builds it on an empty song'); return null; }); } },
]);
// a tool straight onto the track (LO-RES's STUDIOS card; a script's `tool`): opened as a design of the song's, as
// design.studio does, and played on the track as a USER insert, design.use's way: one undo step
const tToolOn = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const t = a.t != null ? a.t | 0 : U.track; return c.s.tracks[t] || null; };
/** the insert slot on the track playing this tool (a design of its name, or its name and a number), or -1 */
const slotOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const f = toolAt(a), tr = tToolOn(c, a); if (!f || !tr) return -1; const l = progs(c.s);
  return A.inserts(tr).findIndex(x => x.type === 'USER' && !!l[x.prog] && named(l[x.prog].name,f.name)); };
A.studioSlot = a=>slotOf(C.ctx(),a);
// The chip reads BPM every block. One sixteenth is five knob units above
// the minimum, so common note lengths land exactly on integer settings.
const freeTape=A.studioGraph(tapeLoop());
const timedTape=A.studioGraph(tapeLoop());
const tapeTime=timedTape.nodes.find(n=>n.id==='len');
const tapeLine=timedTape.nodes.find(n=>n.id==='tape');
if (tapeTime && tapeLine && timedTape.knobs && timedTape.defaults) {
  timedTape.knobs[0]='BEATS'; timedTape.defaults[0]=15;
  tapeTime.p={knob:0,lo:.25,hi:5.25,curve:0};
  tapeLine.p={max:6.4};
  for (const wire of timedTape.wires) if (wire.from==='len') wire.from='seconds';
  timedTape.nodes.push({id:'beat',type:'BEATS',x:12,y:56,p:{beats:1}},
    {id:'seconds',type:'Cx',x:12,y:104,p:{}});
  timedTape.wires.push({from:'len',out:0,to:'seconds',in:'a'},{from:'beat',out:0,to:'seconds',in:'b'});
}
A.tapeDuration=where=>{
  const insert=A.insList(M.song,where)[where.slot??0];
  if (insert?.type!=='USER') return null;
  const program=progs(M.song)[insert.prog];
  if (!program || !named(program.name,'TAPE LOOP')) return null;
  if (O.equal(program.graph,timedTape)) return 1+(insert.p[0]??15)/5;
  return O.equal(program.graph,freeTape)?0:null;
};
A.tapeLengths=()=>[0,...A.durationSteps.filter(n=>n<=16 && n*15/M.song.bpm<=6.4)];
// Count the actual signal paths. A track's legacy first-insert mirror
// does not represent another listener.
function sharedTape(/** @type {Song} */ song,/** @type {number} */ prog) {
  let count=0;
  const visit=(/** @type {Insert|undefined|null} */ x)=>{if (x?.type==='USER' && x.prog===prog) count++;};
  song.tracks.forEach(tr=>{
    A.inserts(tr).forEach(visit);
    tr.kit?.forEach(pad=>visit(pad?.strip?.insert));
  });
  song.groups?.forEach(group=>group.inserts?.forEach(visit));
  return count>1;
}
function tapeProblem(/** @type {CommandCtx} */ c,/** @type {CommandArgs} */ a) {
  const steps=A.insOwner(c,a)?A.tapeDuration(a):null;
  if (steps===null) return 'Choose an unedited Tape Loop insert';
  if (!Number.isInteger(a.slot)) return 'Choose a tape slot';
  if (a.value===steps) return '';
  if (!Number.isInteger(a.value) || a.value<0 || a.value>16) return 'Use 1 to 16 sixteenths or 0 for milliseconds';
  if (a.value*15/c.s.bpm>6.4) return 'Choose a shorter loop at this tempo';
  if (!!steps!==!!a.value && progs(c.s).length>=64 && sharedTape(c.s,A.insList(c.s,a)[a.slot].prog))
    return 'No space for a separate tape design';
  return '';
}
C.defs('global', [
  {id:'insert.duration',label:'TAPE LOOP',short:'LOOP',icon:'studioTape',
    args:{t:'int?',pad:'int?',g:'int?',slot:'int',value:'int'},
    tip:'Length of one turn in sixteenths. Choose Free ms to set the time by hand.',
    when:(c,a)=>!tapeProblem(c,a),whyNot:tapeProblem,
    get:(c,a)=>A.tapeDuration(a)??0,
    opts:(c,a)=>{
      const lengths=A.tapeLengths(), current=A.tapeDuration(a);
      if (current && !lengths.includes(current)) lengths.push(current);
      return lengths.map(value=>({value,label:value?A.durationName(value).toUpperCase():'FREE MS'}));
    },
    gen:(c,r)=>{
      for(let t=0;t<c.s.tracks.length;t++) {
        const slot=A.inserts(c.s.tracks[t]).findIndex((_,slot)=>A.tapeDuration({t,slot})!==null);
        if (slot>=0) return {t,slot,value:rnd(r,17)};
      }
      return null;
    },
    run:(c,a)=>{
      const song=c.s, slot=a.slot, n=a.value, insert=A.insList(song,a)[slot];
      const steps=A.tapeDuration(a);
      if (steps===null || steps===n) return [];
      const list=progs(song), program=list[insert.prog], p=insert.p.slice();
      p[0]=n?(n-1)*5:Math.round(100*Math.log(Math.min(1.5,Math.max(.08,steps*15/song.bpm))/.08)/Math.log(1.5/.08));
      let prog=insert.prog;
      /** @type {Op[]} */ const ops=[];
      if (!!steps!==!!n) {
        const shared=sharedTape(song,prog);
        let name=program.name;
        if (shared) {
          prog=list.length;
          for(let i=2;list.some(x=>x.name===name);i++) name='TAPE LOOP '+i;
        }
        const next=A.effectEntry(O.clone(n?timedTape:freeTape),name,program.about);
        if (next.error) {Host.say(next.error);return [];}
        ops.push(shared?O.insert(['micro'],prog,next):O.set(['micro',prog],next));
      }
      return ops.concat(A.insOps(song,a,chain=>{chain[slot]={...chain[slot],prog,p};return chain;}));
    }}
]);
A.studioToolInfo=program=>{
  if (!program?.graph) return null;
  for (const {id,icon,tools} of A.editorStudios) {
    const tool=tools?.find(o=>named(program.name,o.name));
    if (tool) return {id,icon,...tool};
  }
  return null;
};
// SPL selects the readout by node id. Two nodes can share a knob (grain
// duration and its reciprocal), so an index alone would be ambiguous.
const factors=/** @type {Record<string,number>} */ ({ms:1000,Hz:1,'%':100,x:1});
A.studioFace=program=>{
  const graph=program.graph, tool=A.studioToolInfo(program);
  if (!graph?.nodes || !tool?.units) return null;
  const controls=(program.knobs||[]).map(label=>/** @type {FaceControl} */ (
    {label,tip:'',scale:'linear',low:0,high:100,unit:''}));
  for (const [id,unit] of Object.entries(tool.units)) {
    const node=graph.nodes.find(n=>n.id===id && n.type==='KNOB');
    if (!node || graph.wires?.some(w=>w.to===id)) continue;
    const {k,lo,hi,exp}=MC.knobRange(node);
    const beats=id==='len' && graph.knobs?.[k]==='BEATS' && graph.nodes.some(n=>n.id==='beat'&&n.type==='BEATS');
    const factor=beats?1:factors[unit], control=controls[k];
    if (!control || !Number.isFinite(factor) || !Number.isFinite(hi-lo) || hi<=lo) continue;
    Object.assign(control,{unit:beats?' beats':unit,low:lo*factor,high:hi*factor,scale:exp?'exp':'linear'});
  }
  return {title:program.name,meter:false,controls};
};
// Resolve the named knob on this particular insert. A hand-edited graph
// may have moved it, or no longer have it at all.
A.studioGuide=where=>{
  const insert=A.insList(M.song,where)[where.slot];
  if (insert?.type!=='USER') return null;
  const program=progs(M.song)[insert.prog];
  if (!program) return null;
  const tool=A.studioToolInfo(program);
  if (!tool) return null;
  const {id,knob,hint,name}=tool;
  const k=program.knobs?.indexOf(knob)??-1, disabled=insert.on===0;
  const face=A.studioFace(program), control=face?.controls[k];
  const choices=k<0?[]:tool.values.map((value,i)=>{
    const label=tool.labels[i],args={...where,k,value};
    const shown=control?.unit?A.faceValue(control,value,100):value;
    return {label,args,tip:label+', '+knob+' '+shown,disabled,on:(insert.p?.[k]??program.defaults?.[k])===value,
      click:()=>{window.S88Doc.seal();C.exec('insert.param',args);window.S88Doc.seal();}};
  });
  return {id,name,knob,k,face,hint:disabled?'Turn the tool on to compare settings.':hint,choices};
};
A.studioOn = (/** @type {CommandArgs} */ a) => slotOf(C.ctx(), a) >= 0;
C.defs('global', [
  { id: 'studio.put', args: { name: 'str?', card: 'int?', tool: 'int?', t: 'int?' }, label: (c, a) => { const f = toolAt(a); return f ? f.name : 'A STUDIO\'S TOOL ON THE TRACK'; }, icon: 'link',
    on: (c, a) => slotOf(c, a) >= 0, // (on the track: the same button takes it off)
    when: (c, a) => { const f = toolAt(a), tr = tToolOn(c, a); return !!f && !!tr && (slotOf(c, a) >= 0 || (tr.mode !== 4 && A.inserts(tr).length < 3 && (progs(c.s).length < 64 || available(c.s,f)>=0))); },
    whyNot: (c, a) => { const tr = tToolOn(c, a); return !toolAt(a) ? 'No such tool on the cards' : progs(c.s).length >= 64 ? '64 designs at most' : !tr ? 'No such track' : tr.mode === 4 ? 'An audio track plays its clips: no inserts' : 'The track has three inserts'; },
    tip: (c, a) => { const f = toolAt(a); if (!f) return 'One of a studio\'s tools, played on this track as a USER insert'; if (slotOf(c, a) >= 0) return 'Take ' + f.name + ' off this track'; const s = f.tip + ': on this track, as a USER insert'; return s.length <= 80 ? s : f.tip; }, // (a long tip alone: the copy rule's 80)
    gen: (c, r) => { const card = rnd(r, STUDIOS.length); return { card, tool: rnd(r, STUDIOS[card].tools.length) }; },
    run: (c,a) => {
      const f=/** @type {StudioTool} */ (toolAt(a)), t=a.t!=null?a.t|0:U.track, slot=slotOf(c,a);
      if (slot>=0) { C.exec('insert.remove',{t,slot}); Host.say(f.name+' OFF '+c.s.tracks[t].name); return; }
      if (U.track!==t) A.selectTrack(t);
      const {entry,index,ops}=prepare(c,f,true);
      if (entry.error) { Host.say(entry.error); return; }
      U.mix.sel=null; U.mix.slot=A.inserts(c.s.tracks[t]).length;
      Host.say(f.name+' ON '+c.s.tracks[t].name);
      return [...ops,...A.insertOps(t,list=>list.concat(A.userInsert(c.s,index,entry.defaults)))];
    } },
]);

// a keyboard tool on the track (both modes' menus; a script's `keys`): the recording chosen on SAMPLE (or GROUP) as the
// track's sound, an AUDIO or drum track made POLY first; one undo step
const keysAt = (/** @type {CommandArgs} */ a) => { if (a.name != null) { for (const c of STUDIOS) for (const f of c.keys) if (f.name === String(a.name).toUpperCase()) return f; return null; }
  const c = a.card != null && a.card >= 0 ? STUDIOS[a.card | 0] : null; return c && a.k != null ? c.keys[a.k | 0] || null : null; };
const keysGroup = (/** @type {CommandArgs} */ a) => { const gs = D.sampleGroups(), want = a.group || U.sample.sel; return (gs.find(g => g.group === want) || gs[0] || { group: '' }).group; };
C.defs('global', [
  { id: 'studio.keys', args: { name: 'str?', card: 'int?', k: 'int?', t: 'int?', group: 'str?' }, label: (c, a) => { const f = keysAt(a); return f ? f.name : 'A STUDIO\'S KEYBOARD'; }, icon: 'oSAMPLE',
    when: (c, a) => !!keysAt(a) && !!tToolOn(c, a) && !!keysGroup(a), whyNot: (c, a) => !keysAt(a) ? 'No such keyboard on the cards' : !tToolOn(c, a) ? 'No such track' : 'No recordings on this machine',
    tip: (c, a) => { const f = keysAt(a); return f ? f.tip : 'A recording played from the keys, as the track\'s sound'; },
    gen: (c, r) => { const ks = STUDIOS.flatMap((cd, card) => cd.keys.map((f, k) => ({ card, k }))); return ks[rnd(r, ks.length)]; },
    run: (c, a) => { const f = /** @type {StudioKeys} */ (keysAt(a)), t = a.t != null ? a.t | 0 : U.track, g = keysGroup(a), Doc = window.S88Doc, h0 = Doc.history.length; Doc.seal(); Doc.begin();
      try { if (U.track !== t) C.exec('track.select', { t }); const m = c.s.tracks[t].mode; if (m === 3 || m === 4) C.exec('track.mode', { v: 0 }); for (const [id, args] of f.ops(g)) C.exec(id, args); }
      finally { Doc.end(); Doc.collapse(h0, f.name.slice(0, 32)); }
      Host.say(f.name + ': ' + g + ' FROM THE KEYS ON ' + c.s.tracks[t].name); } },
]);

// ======================================================================= THE TAPE STUDIO on the AUDIO track: the razor blade
// A sample of the library's as a take (so a script can put a recording on tape from an empty machine); the cut (the
// chosen clip made two where the selection starts: nothing moves, nothing is heard); the splice (the clip after the
// chosen one butted against its end, the two overlapping by the splice's ANGLE: the clips' own fades, sin² out and in,
// so a join of a clip to what followed it on the take is the take again, and a join of strangers is a crossfade).
const D = window.S88D, M = window.S88, P = window.S88PNG, AU = () => A.audioParts, RATE = 44100;
const ast = () => { const a = AU().st(); if (a.angle == null) a.angle = 20; return a; };
const isAudio = (/** @type {CommandCtx} */ c) => c.tr.mode === 4;
const clips = (/** @type {CommandCtx} */ c) => /** @type {AudioClip[]} */ (c.tr.clips || []);
const chosen = (/** @type {CommandCtx} */ c) => clips(c)[ast().clip];
const framesOf = (/** @type {AudioClip | undefined} */ cl) => { const t = cl && AU().takeOf(cl.media); return t ? t.frames : 0; };
/** the take's frames a clip plays: [from, to) */
const span = (/** @type {AudioClip} */ cl) => { const f = cl.from || 0; return [f, cl.len && cl.len > 0 ? f + cl.len : framesOf(cl)]; };
/** the clip after this one on the bars (the nearest that starts later), or -1 */
const nextOf = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => { const l = clips(c), me = l[k]; let best = -1; if (!me) return -1;
  l.forEach((q, i) => { if (i !== k && (q.at || 0) > (me.at || 0) && (best < 0 || (q.at || 0) < (l[best].at || 0))) best = i; }); return best; };
const sampleGroup = (/** @type {unknown} */ name) => D.sampleGroups().find(g => g.group === (name || U.sample.sel));
/** @type {(c: CommandCtx) => [string, CommandArgs] | null} the walk's way in: an AUDIO track, then a clip with its take */
const tapeNeeds = c => { if (!isAudio(c)) return ['track.mode', { v: 3 }]; const cl = chosen(c); if (cl && framesOf(cl)) return null;
  const k = clips(c).findIndex(q => framesOf(q) > 0); if (k >= 0) return ['audio.clip', { k }]; const g = D.sampleGroups()[0]; return g ? ['audio.sample', { group: g.group }] : null; };
/** the clip a command names (K), else the chosen one */
const clipK = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a && a.k != null ? a.k | 0 : ast().clip;
/** where the cut goes, a frame of the take (AT, a drag's; else where the selection starts), or -1 if not inside the clip */
const cutAt = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a = {}) => { const cl = clips(c)[clipK(c, a)], s = ast().sel, x = a.at != null ? Math.round(+a.at) : s ? s[0] : -1; if (!cl || x < 0) return -1; const [f, t] = span(cl); return x > f + 8 && x < t - 8 ? x : -1; };
/** a splice's two clips, the earlier then the later: K and J named (a drag's), else the chosen and the one after it */
const pairOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const k = clipK(c, a), j = a.j != null ? a.j | 0 : nextOf(c, k); return clips(c)[k] && clips(c)[j] && j !== k ? [k, j] : null; };

C.defs('audio', [
  { id: 'audio.sample', needs: c => isAudio(c) ? null : ['track.mode', { v: 3 }], args: { group: 'str?' }, label: 'A SAMPLE TO TAPE', short: 'SAMPLE', icon: 'oSAMPLE', requires: ['audio.track'],
    when: (c, a) => isAudio(c) && !!sampleGroup(a.group) && clips(c).length < 256, whyNot: c => isAudio(c) ? 'Choose an instrument on SAMPLE first' : 'Make this an AUDIO track first',
    tip: (c, a) => { const g = sampleGroup(a.group); return g ? 'Put ' + g.group + ' from the library on the track as a take' : 'A recording from the library, as a take on the track'; },
    gen: (c, r) => { const gs = D.sampleGroups(); return gs.length ? { group: gs[rnd(r, gs.length)].group } : null; },
    run: async (c, a) => {
      const g = /** @type {SampleGroup} */ (sampleGroup(a.group)), s = M.samples[g.best] || M.samples[g.idx[0]];
      if (!s || !s.data || !M.call) { Host.say('That recording is not here'); return []; }
      const f = Float32Array.from(s.data), id = await M.call('audioImportPcm', P.toB64(new Uint8Array(f.buffer)), s.rate || 32000, 1, g.group.slice(0, 16));
      if (!(id > 0)) { Host.say('No room for it'); return []; }
      await M.refreshTakes();
      let e = 0; for (const q of clips(c)) e = Math.max(e, (q.at || 0) + A.clipSteps(q, c.s.bpm || 120));
      const cl = { media: id, at: Math.ceil(e / 16 - 1e-9) * 16, from: 0, len: 0, loops: 1, fadeIn: 0, fadeOut: 0, gain: 0, lock: 1, bpm: c.s.bpm || 120 };
      ast().clip = clips(c).length; ast().sel = null; Host.say(g.group + ' on tape, bar ' + (cl.at / 16 + 1));
      return [O.set(['tracks', c.t, 'clips'], clips(c).concat([cl]))];
    } },
  { id: 'audio.split', needs: c => tapeNeeds(c) || (cutAt(c) >= 0 ? null : ['audio.select', { from: Math.floor((span(chosen(c))[0] + span(chosen(c))[1]) / 2), to: span(chosen(c))[1] }]), args: { k: 'int?', at: 'int?' }, label: 'CUT THE TAPE HERE', short: 'CUT HERE', icon: 'del',
    when: (c, a) => isAudio(c) && cutAt(c, a) >= 0 && clips(c).length < 256 && (clips(c)[clipK(c, a)].loops || 1) === 1, whyNot: () => 'Select from where the cut goes, inside the clip, or drag in from its edge', tip: 'Cut the clip in two where the selection starts. Nothing moves', gen: () => ({}),
    run: (c, a) => {
      const k = clipK(c, a), cl = clips(c)[k], x = cutAt(c, a), [f, t] = span(cl), bpm = c.s.bpm || 120;
      const head = Object.assign({}, cl, { from: f, len: x - f, fadeOut: 0 }), tail = Object.assign({}, cl, { from: x, len: t - x, fadeIn: 0, at: (cl.at || 0) + A.clipSteps(Object.assign({}, cl, { from: f, len: x - f }), bpm) });
      const l = clips(c).slice(); l.splice(k, 1, head, tail); ast().sel = null; ast().clip = k; Host.say('Cut at ' + AU().fmtSecs(x - f) + ': two clips');
      return [O.set(['tracks', c.t, 'clips'], l)];
    } },
  // (a drag of one clip onto another splices them: K the earlier, J the later; BACK 1 when the earlier was the one
  // dragged, so it is the one that moves, back against the later)
  { id: 'audio.join', needs: c => tapeNeeds(c) || (nextOf(c, ast().clip) >= 0 ? null : clips(c).length > 1 ? ['audio.clip', { k: clips(c).reduce((b, q, i, l) => (q.at || 0) < (l[b].at || 0) ? i : b, 0) }] : ['audio.split', {}]), args: { k: 'int?', j: 'int?', back: 'int?' }, label: 'SPLICE THE NEXT CLIP ON', short: 'SPLICE', icon: 'link',
    when: (c, a) => isAudio(c) && !!pairOf(c, a), whyNot: () => 'A clip chosen, and one after it on the bars', tip: () => 'Butt the next clip against this one, overlapped by the ANGLE, ' + ast().angle + ' ms', gen: () => ({}),
    run: (c, x) => {
      const [k, j] = /** @type {number[]} */ (pairOf(c, x)), l = clips(c).map(q => Object.assign({}, q)), a = l[k], b = l[j], bpm = c.s.bpm || 120;
      const la = span(a)[1] - span(a)[0], lb = span(b)[1] - span(b)[0], n = Math.max(0, Math.min(Math.round(ast().angle * RATE / 1000), Math.floor(la / 2), Math.floor(lb / 2)));
      const steps = A.clipSteps(Object.assign({}, a, { len: la - n }), bpm) * (la - n > 0 ? 1 : 0);
      a.fadeOut = n; b.fadeIn = n;
      if (x.back) a.at = Math.max(0, (b.at || 0) - steps); else b.at = Math.max(0, (a.at || 0) + steps);
      ast().clip = k; Host.say('Spliced, ' + Math.round(n * 1000 / RATE) + ' ms across the join');
      return [O.set(['tracks', c.t, 'clips'], l)];
    } },
  { id: 'audio.angle', needs: tapeNeeds, args: { value: 'num' }, label: 'THE SPLICE\'S ANGLE', short: 'ANGLE', noIcon: 'a field', tip: 'How long a splice takes to cross from one clip to the next, in ms', get: () => ast().angle,
    gen: (c, r) => ({ value: rnd(r, 200) }), run: (c, a) => { ast().angle = Math.max(0, Math.min(500, Math.round(+a.value || 0))); } },
]);
})();
