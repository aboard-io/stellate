// Cellular automata that make music: the rules and systems of LifeLab (ui/life-lab.js) and of a LIFE SUB
// (ui/os/doc/sub-types.js). src/stellate88/Life.cpp is the same machine for the engine, and tests/fixtures/life.json holds
// both to it generation by generation (tests/automata.test.mjs, tests/s88life.cpp): change one, change the other, then
// node tools/life_fixture.mjs. Whole numbers only, and every die is a hash of the seed, so a run repeats exactly.
// Written from the published descriptions of each system.
//
// A picture is rows by columns, row 0 the lowest. A rule is one line of text:
//   B3/S23           born with 3 neighbours, stays with 2 or 3. B2/S/C3: a cell that dies fades through C states
//   LTL 2 S6-9 B4-5 the same with a neighbourhood of 2 cells each way, and ranges
//   W30, W150R, T777 one line of cells growing step by step along the columns, on from one picture to the next: an
//                    elementary rule, one that also looks two steps back, a rule of three states by their sum. The line
//                    is 31 cells long at least, and a lower box shows its middle: a short line soon repeats itself
//   CYC 6 1          a wheel of 6 states: a cell moves on when 1 neighbour is already there (CYC 6 1 N: of the four beside it)
//   FLOW 24          a level from 0 to 255: the mean of the nine round it, plus 24, back to 0 at the top
//   WIRE             Wireworld: 3 wire, 1 the head of a pulse, 2 its tail
//   ANT RL 1         ants that turn by the colour they stand on, change it and step on; how many. TUR and 12 digits: an
//                    ant with two states, four times what it writes, its turn (0 on, 1 right, 2 back, 3 left), its next state
//   BLOCK 0123..     two by two blocks changed whole by a table of 16, the blocks shifted by one each time
//   SAND, FIRE 6 8   grains that topple four at a time; trees that grow (%) and are struck (in 1000)
// Defines window.S88Automata.
(function (root) {
'use strict';
const hash32 = (/** @type {number} */ a, b = 0, c = 0, d = 0) => { // (Mangles.h's)
  let h = Math.imul(a, 0x9E3779B1) ^ Math.imul((b + 0x7F4A7C15) | 0, 0x85EBCA77);
  h ^= h >>> 15; h = Math.imul(h, 0xC2B2AE3D); h ^= (Math.imul(c, 0x27D4EB2F) + (h >>> 13)) | 0;
  h = Math.imul(h, 0x165667B1); h ^= (Math.imul(d, 0x9E3779B1) + (h >>> 16)) | 0; h = Math.imul(h, 0x85EBCA77); h ^= h >>> 13;
  return h >>> 0;
};
const LINE = 31, CELLS = 4096, ROWS = 64, COLS = 256, WORK = 262144, SETTLES = 12, SKIPS = 32;
/** how many pictures a run holds before it starts again */
const longest = (/** @type {number} */ rows, /** @type {number} */ cols) => Math.max(64, Math.min(1024, Math.floor(WORK / (rows * cols))));

// ---- the rules
const bits = (/** @type {string} */ t) => [...(t || '')].reduce((m, c) => m | 1 << Number(c), 0);
const counts = (/** @type {number} */ m) => [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(n => m >> n & 1).join('');
/** a rule read from its text, or null. {kind, ...}, as Life.cpp's */
function parse(/** @type {string} */ text) {
  const t = String(text || '').trim().toUpperCase(); let m;
  if ((m = /^B([0-8]*)\/S([0-8]*)(?:\/C(\d+))?$/.exec(t))) { const n = m[3] ? Number(m[3]) : 2; return n >= 2 && n <= 64 ? { kind: 'LIFE', born: bits(m[1]), stay: bits(m[2]), n } : null; }
  if ((m = /^LTL ([1-4]) S(\d+)-(\d+) B(\d+)-(\d+)$/.exec(t))) return { kind: 'LTL', r: +m[1], s0: +m[2], s1: +m[3], b0: +m[4], b1: +m[5] };
  if ((m = /^W(\d{1,3})(R?)$/.exec(t))) return +m[1] < 256 ? { kind: 'LINE', code: +m[1], n: 2, back: !!m[2] } : null;
  if ((m = /^T(\d{1,4})$/.exec(t))) return +m[1] < 2187 ? { kind: 'LINE', code: +m[1], n: 3, back: false } : null;
  if ((m = /^CYC (\d{1,2}) ([1-8])( N)?$/.exec(t))) return +m[1] >= 3 && +m[1] <= 24 ? { kind: 'CYC', n: +m[1], at: +m[2], four: !!m[3] } : null;
  if ((m = /^FLOW (\d{1,3})$/.exec(t))) return +m[1] >= 1 && +m[1] < 256 ? { kind: 'FLOW', add: +m[1] } : null;
  if (t === 'WIRE') return { kind: 'WIRE' };
  if ((m = /^ANT ([LRNU]{2,16}) ([1-4])$/.exec(t))) return { kind: 'ANT', turns: [...m[1]].map(c => 'NRUL'.indexOf(c)), n: m[1].length, ants: +m[2] };
  if ((m = /^TUR ((?:[01][0-3][01]){4})$/.exec(t))) return { kind: 'ANT', table: [...m[1]].map(Number), n: 2, ants: 1 };
  if ((m = /^BLOCK ([0-9A-F]{16})$/.exec(t))) return { kind: 'BLOCK', table: [...m[1]].map(c => parseInt(c, 16)) };
  if (t === 'SAND') return { kind: 'SAND' };
  if ((m = /^FIRE (\d{1,3}) (\d{1,3})$/.exec(t))) return +m[1] <= 100 ? { kind: 'FIRE', grow: +m[1], struck: +m[2] } : null;
  return null;
}
/** what a person types, as a rule's text, or null: b36s23, 23/3, B2/S/C3, 110 */
function typed(/** @type {string} */ text) {
  const t = String(text || '').trim().toUpperCase().replace(/\s+/g, ' '); let m;
  if (parse(t)) return t;
  const sorted = (/** @type {string} */ d) => counts(bits(d));
  if ((m = /^B([0-8]*)[ /]?S([0-8]*)(?:[ /]?[CG]?(\d+))?$/.exec(t))) { const r = 'B' + sorted(m[1]) + '/S' + sorted(m[2]) + (m[3] && +m[3] > 2 ? '/C' + +m[3] : ''); return parse(r) ? r : null; }
  if ((m = /^([0-8]*)\/([0-8]*)(?:\/(\d+))?$/.exec(t))) { const r = 'B' + sorted(m[2]) + '/S' + sorted(m[1]) + (m[3] && +m[3] > 2 ? '/C' + +m[3] : ''); return parse(r) ? r : null; } // (stays/born)
  if ((m = /^(?:RULE )?(\d{1,3}R?)$/.exec(t))) return parse('W' + m[1]) ? 'W' + m[1] : null;
  return null;
}
/** the states a press on a cell goes through, before it is empty again */
const pens = (/** @type {any} */ r) => (r && r.kind === 'WIRE' ? [3, 1] : r && r.kind === 'SAND' ? [3] : [1]);
/** drawn over a field that is full to begin with */
const full = (/** @type {any} */ r) => r.kind === 'CYC' || r.kind === 'FLOW' || r.kind === 'SAND';

// ---- one run
/** @param {{rule: string, rows: number, cols: number, wrap?: number, seed?: number, fill?: number, cells?: number[] | null, end?: string}} o
 * cells: the drawn first picture, each a column + 256 rows + 65536 states (0 is the usual state); without: by the seed, fill % full */
function begin(o) {
  const R = parse(o.rule) || /** @type {any} */ (parse('B3/S23')), rows = o.rows, cols = o.cols, N = rows * cols, wrap = !!o.wrap, seed = (o.seed || 0) >>> 0, fill = o.fill ?? 30, end = o.end || 'AGAIN';
  let cells = new Uint8Array(N), next = new Uint8Array(N), loud = new Uint8Array(N), gen = 0, epoch = 0;
  const W = Math.max(rows, LINE), off = (W - rows) >> 1, line = new Uint8Array(R.kind === 'LINE' ? W * cols : 0); // (a LINE's own cells; the picture is some of its rows)
  let side = new Uint8Array(2 * W), done = false, ended = false; // side: the two columns before this picture, of a LINE
  /** @type {{ c: number, r: number, d: number, s: number }[]} */ let ants = [];
  /** @type {number[]} */ let ring = [];
  /** @type {{ cells: Uint8Array, loud: Uint8Array }[]} */ const frames = [];
  const most = longest(rows, cols), flips = R.kind === 'BLOCK' && R.table[0] === 15;
  const at = (/** @type {number} */ r, /** @type {number} */ c) => (wrap ? cells[((r + rows) % rows) * cols + (c + cols) % cols] : r < 0 || c < 0 || r >= rows || c >= cols ? 0 : cells[r * cols + c]);
  const dice = () => (seed + Math.imul(epoch, 7919)) >>> 0;
  const digits = R.kind === 'LINE' && R.n === 3 ? [0, 1, 2, 3, 4, 5, 6].map(k => Math.floor(R.code / 3 ** k) % 3) : [];

  /** a LINE's columns from the one before; only: the cells of the first picture */
  function grow(/** @type {number} */ from, /** @type {Uint8Array | null} */ only) {
    const near = (/** @type {(r: number) => number} */ get, /** @type {number} */ r) => (wrap ? get((r + W) % W) : r < 0 || r >= W ? 0 : get(r));
    for (let c = from; c < cols; ++c) {
      const a = (/** @type {number} */ r) => (c > 0 ? line[r * cols + c - 1] : side[r]), b = (/** @type {number} */ r) => (c > 1 ? line[r * cols + c - 2] : c > 0 ? side[r] : side[W + r]);
      for (let r = 0; r < W; ++r) {
        const x = near(a, r - 1), y = a(r), z = near(a, r + 1), q = r - off; let v = R.n === 3 ? digits[x + y + z] : R.code >> (4 * x + 2 * y + z) & 1;
        if (R.back) v ^= b(r);
        if (only && q >= 0 && q < rows && only[q * cols + c]) v = only[q * cols + c];
        line[r * cols + c] = v; if (q >= 0 && q < rows) show(q * cols + c, v, y);
      }
    }
  }
  const show = (/** @type {number} */ i, /** @type {number} */ v, /** @type {number} */ was) => { cells[i] = v; loud[i] = v === 0 ? 0 : R.n === 3 ? (v === 2 ? 100 : 65) : was ? 70 : 100; };
  function start() {
    gen = 0; ring = []; cells.fill(0); loud.fill(0); side.fill(0);
    const drawn = epoch === 0 && o.cells ? o.cells : null;
    if (!drawn || full(R)) for (let r = 0; r < rows; ++r) for (let c = 0; c < cols; ++c) {
      const h = hash32(dice(), c + r * 256, 0x11FE), i = r * cols + c, x = Math.floor(h / 128) >>> 0;
      if (R.kind === 'CYC') cells[i] = x % R.n; else if (R.kind === 'FLOW') cells[i] = x & 255; else if (R.kind === 'SAND') cells[i] = x % 4;
      else if (R.kind === 'LINE') break;
      else if (h % 100 < fill) cells[i] = R.kind === 'WIRE' ? (x % 6 === 0 ? 1 : 3) : R.kind === 'ANT' ? 1 + x % (R.n - 1) : 1;
    }
    if (drawn) for (const v of drawn) { const c = v & 255, r = v >> 8 & 255, s = (v >> 16 & 255) || pens(R)[0]; if (c < cols && r < rows) cells[r * cols + c] = Math.min(s, states(R) - 1); }
    if (R.kind === 'ANT') { ants = Array.from({ length: R.ants }, (_, i) => ({ c: Math.floor((2 * i + 1) * cols / (2 * R.ants)), r: rows >> 1, d: i & 3, s: 0 })); }
    if (R.kind === 'LINE') {
      const only = cells.slice(); line.fill(0);
      for (let r = 0; r < W; ++r) { const h = hash32(dice(), r, 0x11FE), q = r - off, v = drawn ? (q >= 0 && q < rows ? only[q * cols] : 0) : h % 100 < fill ? (R.n === 3 ? 1 + Math.floor(h / 128) % 2 : 1) : 0; line[r * cols] = v; if (q >= 0 && q < rows) show(q * cols, v, 0); }
      grow(1, only); return;
    }
    if (R.kind === 'FIRE') strike();
    for (let i = 0; i < N; ++i) loud[i] = R.kind === 'CYC' ? (cells[i] === 1 ? 100 : 0) : R.kind === 'FLOW' ? (cells[i] < 32 ? 100 : 0) : R.kind === 'WIRE' ? (cells[i] === 1 ? 100 : 0) : R.kind === 'SAND' ? (cells[i] === 3 ? 60 : 0) : R.kind === 'FIRE' ? (cells[i] === 2 ? 100 : 0) : cells[i] ? 100 : 0;
    for (const a of ants) loud[a.r * cols + a.c] = 100;
  }
  /** lightning, where nothing burns: the first tree from a place the dice name */
  function strike() {
    if (cells.includes(2)) return;
    const from = hash32(dice(), gen, 0xF19E) % N; for (let k = 0; k < N; ++k) { const i = (from + k) % N; if (cells[i] === 1) { cells[i] = 2; return; } }
  }
  function step() {
    gen++;
    switch (R.kind) {
    case 'LIFE': for (let r = 0; r < rows; ++r) for (let c = 0; c < cols; ++c) {
      const i = r * cols + c, v = cells[i]; let n = 0;
      if (v <= 1) for (let y = -1; y <= 1; ++y) for (let x = -1; x <= 1; ++x) if ((x || y) && at(r + y, c + x) === 1) n++;
      next[i] = v === 0 ? R.born >> n & 1 : v === 1 && R.stay >> n & 1 ? 1 : (v + 1) % R.n; loud[i] = next[i] !== 1 ? 0 : v === 1 ? 70 : 100;
    } [cells, next] = [next, cells]; break;
    case 'LTL': for (let r = 0; r < rows; ++r) for (let c = 0; c < cols; ++c) {
      const i = r * cols + c, v = cells[i]; let n = 0;
      for (let y = -R.r; y <= R.r; ++y) for (let x = -R.r; x <= R.r; ++x) if (x || y) n += wrap ? cells[((r + y + 4 * rows) % rows) * cols + (c + x + 4 * cols) % cols] : at(r + y, c + x);
      next[i] = v ? Number(n >= R.s0 && n <= R.s1) : Number(n >= R.b0 && n <= R.b1); loud[i] = !next[i] ? 0 : v ? 70 : 100;
    } [cells, next] = [next, cells]; break;
    case 'LINE':
      for (let r = 0; r < W; ++r) { const last = line[r * cols + cols - 1]; side[W + r] = cols > 1 ? line[r * cols + cols - 2] : side[r]; side[r] = last; }
      grow(0, null); break;
    case 'CYC': for (let r = 0; r < rows; ++r) for (let c = 0; c < cols; ++c) {
      const i = r * cols + c, v = cells[i], to = (v + 1) % R.n; let n = 0;
      for (let y = -1; y <= 1; ++y) for (let x = -1; x <= 1; ++x) if ((x || y) && !(R.four && x && y) && (wrap || (r + y >= 0 && r + y < rows && c + x >= 0 && c + x < cols)) && at(r + y, c + x) === to) n++;
      next[i] = n >= R.at ? to : v; loud[i] = next[i] === 1 && v !== 1 ? 100 : 0;
    } [cells, next] = [next, cells]; break;
    case 'FLOW': for (let r = 0; r < rows; ++r) for (let c = 0; c < cols; ++c) {
      const i = r * cols + c; let n = 0; for (let y = -1; y <= 1; ++y) for (let x = -1; x <= 1; ++x) n += at(r + y, c + x);
      const v = Math.floor(n / 9) + R.add; next[i] = v & 255; loud[i] = v > 255 ? 100 : 0;
    } [cells, next] = [next, cells]; break;
    case 'WIRE': for (let r = 0; r < rows; ++r) for (let c = 0; c < cols; ++c) {
      const i = r * cols + c, v = cells[i]; let n = 0;
      if (v === 3) for (let y = -1; y <= 1; ++y) for (let x = -1; x <= 1; ++x) if ((x || y) && at(r + y, c + x) === 1) n++;
      next[i] = v === 1 ? 2 : v === 2 ? 3 : v === 3 && (n === 1 || n === 2) ? 1 : v; loud[i] = next[i] === 1 ? 100 : 0;
    } [cells, next] = [next, cells]; break;
    case 'ANT': loud.fill(0); for (let k = 0; k < cols; ++k) for (const a of ants) {
      const i = a.r * cols + a.c, v = cells[i]; let turn, to;
      if (R.table) { const q = 3 * (2 * a.s + v); to = R.table[q]; turn = R.table[q + 1]; a.s = R.table[q + 2]; } else { turn = R.turns[v]; to = (v + 1) % R.n; }
      cells[i] = to; loud[i] = to ? 100 : 70; a.d = (a.d + turn) & 3;
      let r = a.r + [1, 0, -1, 0][a.d], c = a.c + [0, 1, 0, -1][a.d];
      if (wrap) { r = (r + rows) % rows; c = (c + cols) % cols; } else if (r < 0 || c < 0 || r >= rows || c >= cols) { a.d = (a.d + 2) & 3; r = a.r; c = a.c; }
      a.r = r; a.c = c;
    } break;
    case 'BLOCK': { next.set(cells); const off = gen & 1 ? 0 : 1, turn = flips && !(gen & 1);
      for (let r = off; r < rows; r += 2) for (let c = off; c < cols; c += 2) {
        let r1 = r + 1, c1 = c + 1; if (r1 >= rows) { if (!wrap || rows & 1) continue; r1 = 0; } if (c1 >= cols) { if (!wrap || cols & 1) continue; c1 = 0; }
        const p = [r * cols + c, r * cols + c1, r1 * cols + c, r1 * cols + c1], v = p.reduce((m, i, k) => m | (cells[i] & 1) << k, 0), w = flips ? (turn ? R.table[15 - v] : 15 - R.table[v]) : R.table[v];
        p.forEach((i, k) => { next[i] = w >> k & 1; });
      }
      for (let i = 0; i < N; ++i) loud[i] = !next[i] ? 0 : cells[i] ? 70 : 100;
      [cells, next] = [next, cells]; break; }
    case 'SAND': loud.fill(0); for (let drop = 0, fell = false; drop < 64 && !fell; ++drop) {
      cells[hash32(dice(), gen, drop, 0x5A4D) % N]++;
      for (let more = true; more;) { more = false; for (let i = 0; i < N; ++i) if (cells[i] >= 4) {
        cells[i] -= 4; more = fell = true; loud[i] = Math.min(100, (loud[i] || 45) + 15); const r = Math.floor(i / cols), c = i % cols;
        if (r > 0) cells[i - cols]++; if (r < rows - 1) cells[i + cols]++; // (it falls off the top and the bottom, so it always ends)
        if (c > 0) cells[i - 1]++; else if (wrap) cells[i + cols - 1]++; if (c < cols - 1) cells[i + 1]++; else if (wrap) cells[i - cols + 1]++;
      } }
    } break;
    case 'FIRE': for (let r = 0; r < rows; ++r) for (let c = 0; c < cols; ++c) {
      const i = r * cols + c, v = cells[i], h = hash32(dice(), gen, i, 0xF14E); let hot = false;
      if (v === 1) for (let y = -1; y <= 1; ++y) for (let x = -1; x <= 1; ++x) if ((x || y) && at(r + y, c + x) === 2) hot = true;
      next[i] = v === 2 ? 0 : v === 1 ? (hot || h % 1000 < R.struck ? 2 : 1) : h % 100 < R.grow ? 1 : 0;
    } [cells, next] = [next, cells]; strike(); for (let i = 0; i < N; ++i) loud[i] = cells[i] === 2 ? 100 : 0; break;
    }
  }
  const sounds = () => loud.some(v => v > 0);
  /** on to a picture that sounds; false when none comes */
  const wake = () => { for (let k = 0; !sounds(); ++k) { if (k === SKIPS) return false; step(); } return true; };
  function mark() { let h = 2166136261; const eat = (/** @type {number} */ v) => { h = Math.imul(h ^ v, 16777619); }; for (const v of R.kind === 'LINE' ? line : cells) eat(v); for (const v of side) eat(v); for (const a of ants) { eat(a.c); eat(a.r); eat(a.d); eat(a.s); } if (R.kind === 'BLOCK') eat(gen & 1); return h >>> 0; }
  /** a picture of the last few again (what draws lots each time never settles) */
  function settled() { if (R.kind === 'SAND' || R.kind === 'FIRE') return false; const m = mark(), was = ring.includes(m); ring.push(m); if (ring.length > SETTLES) ring.shift(); return was; }
  const keep = () => { frames.push({ cells: cells.slice(), loud: loud.slice() }); };
  /** a new first picture, by the next seed: up to 16 tries at one that sounds */
  const renew = () => { for (let k = 0; k < 16; ++k) { epoch++; start(); if (wake()) return true; } return false; };
  function more() { // the next picture, or done
    if (frames.length >= most) { done = true; return; }
    if (!frames.length) { start(); if (!wake()) { start(); if (end !== 'NEW' || !renew()) { keep(); done = ended = true; return; } } settled(); keep(); return; }
    step(); const alive = wake(), still = settled();
    if (alive && (!still || end === 'HOLD')) return keep();
    if (end !== 'NEW' || !renew()) { done = ended = true; return; }
    settled(); keep();
  }
  return {
    rule: R, rows, cols,
    /** picture g: the run starts again after its last, or (HOLD, when it has died) stays there */
    frame(/** @type {number} */ g) { while (!done && frames.length <= g) more(); const n = frames.length; return frames[g < n ? g : end === 'HOLD' && ended ? n - 1 : g % n]; },
    /** how many pictures before it starts again, looking no further than g */
    length(g = most) { while (!done && frames.length <= g) more(); return done ? frames.length : 0; },
  };
}
/** how many states a rule's cells have */
const states = (/** @type {any} */ r) => (r.kind === 'WIRE' ? 4 : r.kind === 'SAND' ? 4 : r.kind === 'FIRE' ? 3 : r.kind === 'FLOW' ? 256 : r.n || 2);

/** a picture's notes: {c, r, len, v}, at most `most` at once, spread over those that sound; join: cells side by side are one
 * note; v the velocity, less for the quieter cells unless flat; fresh: only the cells that are new */
function notes(/** @type {any} */ f, /** @type {number} */ rows, /** @type {number} */ cols, /** @type {any} */ o) {
  const out = [], most = Math.max(1, o.most || 4), open = new Int32Array(rows).fill(-1);
  for (let c = 0; c < cols; ++c) {
    const on = []; for (let r = 0; r < rows; ++r) if (f.loud[r * cols + c] >= (o.fresh ? 100 : 1)) on.push(r);
    const n = on.length, pick = new Uint8Array(rows); if (n <= most) for (const r of on) pick[r] = 1; else if (most === 1) pick[on[n - 1]] = 1; else for (let i = 0; i < most; ++i) pick[on[Math.floor(i * (n - 1) / (most - 1))]] = 1;
    for (let r = 0; r < rows; ++r) {
      if (!pick[r]) { open[r] = -1; continue; }
      if (o.join && open[r] >= 0) { out[open[r]].len++; continue; }
      open[r] = out.length; out.push({ c, r, len: 1, v: Math.max(1, Math.min(127, o.flat ? o.v : Math.floor(o.v * f.loud[r * cols + c] / 100))) });
    }
  }
  return out;
}

// ---- the ones to choose from. from: the shape it is best begun with; fill: how full a random start is
const FAMILIES = [
  ['LIFE', S88L10n.t('ui-automata-cells-are-born-and-stay-by-tip')],
  ['FADES', 'A cell that dies takes a while to go, and nothing is born there meanwhile'],
  ['LINES', S88L10n.t('ui-automata-one-line-of-cells-step-after-tip')],
  ['WAVES', 'Wheels, levels and pulses that spread'],
  ['ANTS', S88L10n.t('ui-automata-an-ant-walks-turns-by-the-tip')],
  ['NATURE', 'Sand, fire and gas'],
];
const RULES = [
  ['LIFE', 'CONWAY', 'B3/S23', S88L10n.t('ui-automata-gliders-blinkers-sudden-calm-about'), 'gliders'],
  ['LIFE', 'HIGHLIFE', 'B36/S23', S88L10n.t('ui-automata-like-conway-with-a-pattern-that-about'), 'random', 32],
  ['LIFE', 'SEEDS', 'B2/S', S88L10n.t('ui-automata-nothing-lasts-every-note-is-new-about'), 'pair'],
  ['LIFE', 'DAY & NIGHT', 'B3678/S34678', S88L10n.t('ui-automata-slow-solid-blocks-with-moving-edges-about'), 'random', 50],
  ['LIFE', 'REPLICATOR', 'B1357/S1357', S88L10n.t('ui-automata-copies-whatever-you-draw-about'), 'corner'],
  ['LIFE', 'FREDKIN', 'B1357/S02468', S88L10n.t('ui-automata-copies-too-and-turns-on-itself-about'), 'corner'],
  ['LIFE', 'MAZE', 'B3/S12345', S88L10n.t('ui-automata-grows-corridors-then-holds-them-about'), 'random', 12],
  ['LIFE', 'CORAL', 'B3/S45678', S88L10n.t('ui-automata-thickens-slowly-from-the-edges-about'), 'random', 45],
  ['LIFE', '2 BY 2', 'B36/S125', S88L10n.t('ui-automata-small-blocks-that-blink-in-time-about'), 'random', 35],
  ['LIFE', 'MOVE', 'B368/S245', S88L10n.t('ui-automata-slow-with-long-lived-walkers-about'), 'random', 40],
  ['LIFE', 'GNARL', 'B1/S1', S88L10n.t('ui-automata-explodes-from-one-cell-about'), 'dot'],
  ['LIFE', 'LONG LIFE', 'B345/S5', S88L10n.t('ui-automata-long-loops-about'), 'random', 45],
  ['LIFE', 'AMOEBA', 'B357/S1358', S88L10n.t('ui-automata-a-shape-that-never-keeps-its-about'), 'random', 45],
  ['LIFE', 'DOTS', 'B3/S023', S88L10n.t('ui-automata-conway-with-lone-cells-that-stay-about'), 'random', 22],
  ['LIFE', 'SERVIETTES', 'B234/S', S88L10n.t('ui-automata-folded-patterns-all-new-each-time-about'), 'pair'],
  ['LIFE', 'WALLS', 'B45678/S2345', S88L10n.t('ui-automata-closed-rooms-busy-inside-about'), 'random', 50],
  ['LIFE', 'BUGS', 'LTL 2 S6-9 B4-5', S88L10n.t('ui-automata-looks-two-cells-away-big-soft-about'), 'random', 40],
  ['FADES', "BRIAN'S BRAIN", 'B2/S/C3', S88L10n.t('ui-automata-sparks-that-never-stop-about'), 'random', 25],
  ['FADES', 'STAR WARS', 'B2/S345/C4', S88L10n.t('ui-automata-walls-that-shoot-about'), 'random', 35],
  ['FADES', 'FROGS', 'B34/S12/C3', S88L10n.t('ui-automata-hops-and-answers-about'), 'random', 35],
  ['FADES', 'BURSTS', 'B2/S23/C8', S88L10n.t('ui-automata-a-burst-a-long-rest-about'), 'random', 25],
  ['FADES', 'SWIRL', 'B34/S23/C8', S88L10n.t('ui-automata-fronts-that-curl-back-about'), 'random', 40],
  ['FADES', 'EDGE', 'B3/S345/C6', S88L10n.t('ui-automata-lives-where-it-is-busy-about'), 'random', 45],
  ['FADES', 'FIREWORKS', 'B2/S2/C21', S88L10n.t('ui-automata-rare-and-bright-about'), 'random', 20],
  ['FADES', 'RIPPLE', 'B12345678/S/C6', S88L10n.t('ui-automata-rings-that-spread-from-every-spark-about'), 'dots'],
  ['LINES', 'RULE 30', 'W30', S88L10n.t('ui-automata-never-repeats-about'), 'dot'],
  ['LINES', 'RULE 90', 'W90', S88L10n.t('ui-automata-triangles-inside-triangles-about'), 'dot'],
  ['LINES', 'RULE 110', 'W110', S88L10n.t('ui-automata-figures-that-meet-and-change-about'), 'dot'],
  ['LINES', 'RULE 54', 'W54', S88L10n.t('ui-automata-woven-almost-regular-about'), 'random', 40],
  ['LINES', 'RULE 150', 'W150', S88L10n.t('ui-automata-triangles-thicker-about'), 'dot'],
  ['LINES', 'RULE 184', 'W184', S88L10n.t('ui-automata-traffic-runs-up-the-scale-about'), 'random', 45],
  ['LINES', 'RULE 73', 'W73', S88L10n.t('ui-automata-walls-with-movement-between-about'), 'random', 40],
  ['LINES', 'RULE 45', 'W45', S88L10n.t('ui-automata-restless-about'), 'dot'],
  ['LINES', 'RULE 37 BACK', 'W37R', S88L10n.t('ui-automata-two-steps-of-memory-patches-that-about'), 'random', 30],
  ['LINES', 'RULE 214 BACK', 'W214R', S88L10n.t('ui-automata-two-steps-of-memory-threads-that-about'), 'dot'],
  ['LINES', 'RULE 90 BACK', 'W90R', S88L10n.t('ui-automata-two-steps-of-memory-goes-out-about'), 'dot'],
  ['LINES', 'RULE 150 BACK', 'W150R', S88L10n.t('ui-automata-out-and-home-thicker-about'), 'dot'],
  ['LINES', 'THREE 777', 'T777', S88L10n.t('ui-automata-loud-and-soft-cells-about'), 'dot'],
  ['LINES', 'THREE 1599', 'T1599', S88L10n.t('ui-automata-loud-and-soft-less-regular-about'), 'dot'],
  ['WAVES', 'CYCLE 5', 'CYC 5 1 N', S88L10n.t('ui-automata-spirals-often-about'), 'random'],
  ['WAVES', 'CYCLE 8', 'CYC 8 1', S88L10n.t('ui-automata-spirals-wider-about'), 'random'],
  ['WAVES', 'CYCLE 12', 'CYC 12 1', S88L10n.t('ui-automata-a-slow-wheel-about'), 'random'],
  ['WAVES', 'BOIL', 'FLOW 24', S88L10n.t('ui-automata-levels-that-rise-and-spill-about'), 'random'],
  ['WAVES', 'TIDE', 'FLOW 9', S88L10n.t('ui-automata-the-same-slowly-about'), 'random'],
  ['WAVES', 'WIREWORLD', 'WIRE', S88L10n.t('ui-automata-pulses-round-a-circuit-you-draw-about'), 'loop'],
  ['ANTS', "LANGTON'S ANT", 'ANT RL 1', S88L10n.t('ui-automata-disorder-first-about'), 'empty'],
  ['ANTS', 'TWO ANTS', 'ANT RL 2', S88L10n.t('ui-automata-they-undo-each-other-about'), 'empty'],
  ['ANTS', 'SQUARES', 'ANT LRRL 1', S88L10n.t('ui-automata-keeps-its-symmetry-about'), 'empty'],
  ['ANTS', 'FOUR COLOURS', 'ANT RLLR 2', S88L10n.t('ui-automata-even-growth-about'), 'empty'],
  ['ANTS', 'HIGHWAY', 'ANT RRLL 1', S88L10n.t('ui-automata-a-widening-heart-about'), 'empty'],
  ['ANTS', 'SPIRAL', 'TUR 131131121010', S88L10n.t('ui-automata-an-ant-with-two-minds-about'), 'empty'],
  ['NATURE', 'SANDPILE', 'SAND', S88L10n.t('ui-automata-one-grain-and-sometimes-a-landslide-about'), 'random'],
  ['NATURE', 'FOREST FIRE', 'FIRE 6 4', S88L10n.t('ui-automata-grows-quietly-burns-fast-about'), 'random', 60],
  ['NATURE', 'CRITTERS', 'BLOCK FED38BA74653210', S88L10n.t('ui-automata-never-dies-what-is-there-only-about'), 'random', 20],
  ['NATURE', 'BILLIARDS', 'BLOCK 0842657', S88L10n.t('ui-automata-balls-that-bounce-about'), 'random', 20],
  ['NATURE', 'TUMBLE', 'BLOCK 0', S88L10n.t('ui-automata-lone-cells-turn-round-and-round-about'), 'random', 25],
].map((/** @type {any[]} */ [family, name, rule, about, from, fill]) => ({ family, name, rule, about, from, fill: fill || 30 }));
// (the block tables, worked out: bits 1 2 below, 4 8 above)
const table = (/** @type {any} */ f) => 'BLOCK ' + Array.from({ length: 16 }, (_, v) => f(v).toString(16).toUpperCase()).join('');
const size = (/** @type {number} */ v) => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1) + (v >> 3), round = (/** @type {number} */ v) => (v & 1) << 3 | (v & 2) << 1 | (v & 4) >> 1 | v >> 3; // round: half a turn
const named = (/** @type {string} */ n) => /** @type {any} */ (RULES.find(r => r.name === n));
named('CRITTERS').rule = table((/** @type {number} */ v) => (size(v) === 2 ? v : size(v) === 3 ? round(15 - v) : 15 - v));
named('BILLIARDS').rule = table((/** @type {number} */ v) => (size(v) === 1 || v === 6 || v === 9 ? (size(v) === 1 ? round(v) : 15 - v) : v));
named('TUMBLE').rule = table((/** @type {number} */ v) => (size(v) === 1 ? [0, 2, 8, 0, 1, 0, 0, 0, 4][v] : v));

// ---- first pictures, each a list of cells round the middle
/** @type {{ [name: string]: string[] }} */ const art = { // rows from the top
  dot: ['#'], pair: ['##'], corner: ['##', '#.'], dots: ['#.....', '......', '....#.', '.#....'],
  glider: ['.#.', '..#', '###'], ship: ['.#..#', '#....', '#...#', '####.'], pento: ['.##', '##.', '.#.'], acorn: ['.#.....', '...#...', '##..###'],
  line: ['##########'], pulsar: ['.###...###.', '#....#....#', '#....#....#', '.###...###.'], cross: ['.#.', '###', '.#.'], ring: ['.##.', '#..#', '#..#', '.##.'],
};
/** the cells of a named first picture on a grid, or null for the seed's own */
function shape(/** @type {string} */ name, /** @type {number} */ rows, /** @type {number} */ cols, /** @type {string} */ rule) {
  const R = parse(rule) || { kind: 'LIFE' }; if (name === 'random') return null; if (name === 'empty') return [];
  const put = (/** @type {string[]} */ rowsOf, /** @type {number} */ c0, /** @type {number} */ r0) => rowsOf.flatMap((/** @type {string} */ t, /** @type {number} */ y) => [...t].flatMap((ch, x) => (ch !== '#' ? [] : [[c0 + x, r0 - y]])));
  const cell = (/** @type {number[]} */ [c, r], s = 0) => ((c % cols + cols) % cols) + 256 * ((r % rows + rows) % rows) + 65536 * s, once = (/** @type {number[]} */ l) => [...new Set(l)];
  if (name === 'loop') { // a circuit: two rings of wire of different length, a pulse on each
    const out = [], ringOf = (/** @type {number} */ c0, /** @type {number} */ r0, /** @type {number} */ w, /** @type {number} */ h) => { const p = []; for (let c = 1; c < w - 1; ++c) p.push([c0 + c, r0]); for (let r = 1; r < h - 1; ++r) p.push([c0 + w - 1, r0 + r]); for (let c = w - 2; c > 0; --c) p.push([c0 + c, r0 + h - 1]); for (let r = h - 2; r > 0; --r) p.push([c0, r0 + r]); p.forEach((q, i) => out.push(cell(q, i === 1 ? 1 : i === 0 ? 2 : 3))); };
    if (rows >= 8 && cols >= 8) { const h = Math.floor((rows - 2) / 2); ringOf(0, 0, cols - 1, h); ringOf(0, h + 1, cols - 4, rows - h - 2); } else if (rows >= 4 && cols >= 4) ringOf(0, 0, cols - 1, rows - 1); else for (let c = 0; c < cols; ++c) out.push(cell([c, 0], c === 1 ? 1 : c ? 3 : 2));
    return once(out);
  }
  if (R.kind === 'LINE') { // (a line begins at its first step)
    const m = rows >> 1; return once((name === 'pair' ? [0, 1] : name === 'dots' ? [-(rows >> 2), 0, (rows >> 2) + 1] : name === 'line' ? Array.from({ length: rows }, (_, i) => i - m) : name === 'glider' ? [-1, 1, 2] : [0]).map(d => cell([0, m + d], R.n === 3 ? 1 : 0)));
  }
  if (name === 'gliders') return once([...put(art.glider, 1, rows - 1), ...(cols >= 12 ? put(art.glider, cols >> 1, rows >> 1) : [])].map(p => cell(p)));
  const a = art[name]; if (!a) return null; const w = Math.max(...a.map(t => t.length));
  return once(put(a, Math.max(0, cols - w >> 1), Math.min(rows - 1, (rows >> 1) + (a.length >> 1))).map((/** @type {number[]} */ p) => cell(p)));
}
/** @type {[string, string][]} */ const SHAPES = [['random', 'RANDOM'], ['dot', 'DOT'], ['pair', 'PAIR'], ['corner', 'CORNER'], ['dots', 'THREE'], ['line', 'LINE'], ['glider', 'GLIDER'], ['gliders', 'TWO GLIDERS'], ['ship', 'SHIP'], ['pento', 'R'], ['acorn', 'ACORN'], ['pulsar', 'PULSAR'], ['cross', 'CROSS'], ['ring', 'RING'], ['loop', 'CIRCUIT'], ['empty', 'EMPTY']];
/** the shapes that suit a rule */
const shapesFor = (/** @type {string} */ rule) => { const k = (parse(rule) || { kind: '' }).kind; return SHAPES.filter(([id]) => (id === 'loop' ? k === 'WIRE' : k === 'LINE' ? /^(random|dot|pair|dots|line|glider|empty)$/.test(id) : k === 'WIRE' ? /^(random|empty)$/.test(id) : k === 'CYC' || k === 'FLOW' || k === 'SAND' ? id === 'random' : true)).map(([id, name]) => ({ id, name })); };
const byRule = new Map(RULES.map(r => [r.rule, r]));
/** what a rule is called: its name, or its own text */
const nameOf = (/** @type {string} */ rule) => (byRule.get(rule) || { name: rule.replace(/^W(\d+)/, 'RULE $1') }).name;

root.S88Automata = { begin, parse, typed, notes, states, pens, full, shape, shapesFor, nameOf, longest, hash32, counts, bits, RULES, FAMILIES, SHAPES, CELLS, ROWS, COLS };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Automata;
})(typeof window !== 'undefined' ? window : globalThis);
