// STELLATE 88 system software: FM6 and FM4's voices as bulk-dump files (docs/STELLATE88.md 70). An FM6 or FM4 operator
// carries its whole voice as the numbers of a single-voice file (src/stellate88/FmVoice.h has the same layout), so a
// voice goes out byte for byte as it came in. Read: a six-operator bank (.syx, 32 packed voices) or one voice; a
// four-operator bank, or one voice with its additional numbers; a four-operator performance (its eight instruments);
// any other dump of the maker's kept as it came, to go out again with the bank. Written: the same files. Headless
// (tests/fm.test.mjs).
// Defines window.S88Fm.
(function () {
'use strict';
const rep = (/** @type {number} */ n, /** @type {number[]} */ a) => {
  /** @type {number[]} */ const out = [];
  for (let i = 0; i < n; i++) out.push(...a);
  return out;
};
const zeros = (/** @type {number} */ n) => Array.from({ length: n }, () => 0);

// ======================================================================= the numbers
// FM6: six operators of 21 (operator 6 first), then the voice's 29 (the last ten its name)
const OP6 = ['R1', 'R2', 'R3', 'R4', 'L1', 'L2', 'L3', 'L4', 'BP', 'LD', 'RD', 'LC', 'RC', 'RS', 'AMS', 'KVS', 'OL', 'MODE', 'FC', 'FF', 'DET'];
const MAXOP6 = [99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 3, 3, 7, 3, 7, 99, 1, 31, 99, 14];
const G6 = ['PR1', 'PR2', 'PR3', 'PR4', 'PL1', 'PL2', 'PL3', 'PL4', 'ALG', 'FB', 'OKS', 'LFS', 'LFD', 'PMD', 'AMD', 'LKS', 'LFW', 'PMS', 'TRNSP'];
const MAXG6 = [99, 99, 99, 99, 99, 99, 99, 99, 31, 7, 1, 99, 99, 99, 99, 1, 5, 7, 48];
// FM4: four operators of 13 (in the order 4, 2, 3, 1), the voice's 41 (name at 77), then 23 more: each operator's 5, then 3
const OP4 = ['AR', 'D1R', 'D2R', 'RR', 'D1L', 'LS', 'RS', 'EBS', 'AME', 'KVS', 'OUT', 'CRS', 'DET'];
const MAXOP4 = [31, 31, 31, 15, 15, 99, 3, 7, 1, 7, 99, 63, 6];
const G4 = ['ALG', 'FB', 'LFS', 'LFD', 'PMD', 'AMD', 'SY', 'LFW', 'PMS', 'AMS', 'TRPS', 'MONO', 'PBR', 'PMODE', 'PTIME', 'FCVOL', 'SUS', 'PORT', 'CHO',
  'MWP', 'MWA', 'BCP', 'BCA', 'BCPB', 'BCEB'];
const MAXG4 = [7, 7, 99, 99, 99, 99, 1, 3, 7, 3, 48, 1, 12, 1, 99, 99, 1, 1, 1, 99, 99, 99, 99, 99, 99];
const X4 = ['FIX', 'FIXRG', 'FINE', 'OSW', 'SHFT'], MAXX4 = [1, 7, 15, 7, 3];
const NAME = [127, 127, 127, 127, 127, 127, 127, 127, 127, 127];
const LEN = { FM6: 155, FM4: 116 };
const ORDER4 = [4, 2, 3, 1];
/** @type {Record<string, number[]>} */
const MAX = {
  FM6: [...rep(6, MAXOP6), ...MAXG6, ...NAME],
  FM4: [...rep(4, MAXOP4), ...MAXG4, ...NAME, 99, 99, 99, 99, 99, 99, ...rep(4, MAXX4), 7, 99, 99],
};
const name10 = 'INIT VOICE'.split('').map(c => c.charCodeAt(0));
const iop6 = (/** @type {number} */ ol) => [99, 99, 99, 99, 99, 99, 99, 0, 39, 0, 0, 0, 0, 0, 0, 0, ol, 0, 1, 0, 7];
const iop4 = (/** @type {number} */ out) => [31, 31, 0, 15, 15, 0, 0, 0, 0, 0, out, 4, 3];
// the INIT voices: one sine at the note (as FmVoice.cpp's)
const INIT6 = [...iop6(0), ...iop6(0), ...iop6(0), ...iop6(0), ...iop6(0), ...iop6(99), 99, 99, 99, 99, 50, 50, 50, 50, 0, 0, 1, 35, 0, 0, 0, 1, 0, 3, 24, ...name10];
const INIT4 = [...iop4(0), ...iop4(0), ...iop4(0), ...iop4(90), 0, 0, 35, 0, 0, 0, 1, 2, 0, 0, 24, 0, 2, 0, 0, 40, 0, 0, 0, 50, 0, 0, 0, 50, 0, ...name10,
  99, 99, 99, 50, 50, 50, ...zeros(23)];
/** @type {Record<string, number[]>} */
const INIT = { FM6: INIT6, FM4: INIT4 };
// where an operator's numbers start (op 1..6 or 1..4); the voice's own by name
const opAt = (/** @type {string} */ kind, /** @type {number} */ op) => kind === 'FM6' ? (6 - op) * 21 : ORDER4.indexOf(op) * 13;
const xAt = (/** @type {number} */ op) => 93 + ORDER4.indexOf(op) * 5;
/** @type {Record<string, number>} */ const at6 = {};
/** @type {Record<string, number>} */ const at4 = {};
G6.forEach((k, i) => { at6[k] = 126 + i; }); at6.NAME = 145;
G4.forEach((k, i) => { at4[k] = 52 + i; }); at4.NAME = 77; at4.PEG = 87; at4.REV = 113; at4.FCP = 114; at4.FCA = 115;
OP6.forEach((k, i) => { at6['op.' + k] = i; }); OP4.forEach((k, i) => { at4['op.' + k] = i; }); X4.forEach((k, i) => { at4['x.' + k] = i; });
/** @type {Record<string, Record<string, number>>} */
const AT = { FM6: at6, FM4: at4 };

// ======================================================================= the algorithms
// each: the operators modulating operator 1, 2, ... (digits; '-' none), the carriers, feedback from and to
const A6 = ['2 - 4 5 6/13/66', '2 - 4 5 6/13/22', '2 3 - 5 6/14/66', '2 3 - 5 6/14/46', '2 - 4 - 6/135/66', '2 - 4 - 6/135/56', '2 - 45 - 6/13/66',
  '2 - 45 - 6/13/44', '2 - 45 - 6/13/22', '2 3 - 56/14/33', '2 3 - 56/14/66', '2 - 456/13/22', '2 - 456/13/66', '2 - 4 56/13/66', '2 - 4 56/13/22',
  '235 - 4 - 6/1/66', '235 - 4 - 6/1/22', '234 - - 5 6/1/33', '2 3 - 6 6/145/66', '3 3 - 56/124/33', '3 3 - 6 6/1245/33', '2 - 6 6 6/1345/66',
  '- 3 - 6 6/1245/66', '- - 6 6 6/12345/66', '- - - 6 6/12345/66', '- 3 - 56/124/66', '- 3 - 56/124/33', '2 - 4 5/136/55', '- - 4 - 6/1235/66',
  '- - 4 5/1236/55', '- - - - 6/12345/66', '/123456/66'];
const A4 = ['2 3 4/1/44', '2 34/1/44', '24 3/1/44', '23 - 4/1/44', '2 - 4/13/44', '4 4 4/123/44', '- - 4/123/44', '/1234/44'];
const digits = (/** @type {string} */ s) => s.split('').filter(c => c >= '1' && c <= '9').map(Number);
/** @param {string} s @param {number} n @returns {FmAlg} */
const alg = (s, n) => {
  const parts = s.split('/'), m = parts[0] || '', out = parts[1] || '', fb = parts[2] || '00', w = m ? m.split(' ') : [];
  return { mods: Array.from({ length: n }, (_, i) => digits(w[i] || '')), out: digits(out), fb: [Number(fb[0]), Number(fb[1])] };
};
/** @type {Record<string, FmAlg[]>} */
const ALGS = { FM6: A6.map(s => alg(s, 6)), FM4: A4.map(s => alg(s, 4)) };
// where each operator sits in a diagram: carriers on the bottom row (column by order), each modulator a row above the
// highest of those it modulates, over its first target
/** @param {string} kind @param {number} a 0-based @returns {{ x: number, y: number }[]} 1-based op -> cell */
const layout = (kind, a) => {
  const list = ALGS[kind], A = list && list[a];
  if (!A) throw new TypeError('Unknown FM algorithm');
  const n = A.mods.length;
  /** @type {{ x: number, y: number }[]} */ const cell = [];
  let col = 0;
  for (const c of A.out) { cell[c] = { x: col, y: 0 }; col += 1 + width(A, c) - 1; }
  /** @param {FmAlg} A @param {number} op @returns {number} */
  function width(A, op) {
    const m = (A.mods[op - 1] || []).filter(j => j !== op && firstTarget(A, j) === op);
    return Math.max(1, m.reduce((s, j) => s + width(A, j), 0));
  }
  const place = (/** @type {number} */ op) => {
    const cur = cell[op];
    if (!cur) return;
    let x = cur.x;
    for (const j of A.mods[op - 1] || []) if (j !== op && firstTarget(A, j) === op && !cell[j]) { cell[j] = { x, y: cur.y + 1 }; x += width(A, j); place(j); }
  };
  for (const c of A.out) place(c);
  for (let i = 1; i <= n; i++) if (!cell[i]) cell[i] = { x: col++, y: 0 };
  return cell;
};
// the lowest-numbered operator j modulates (the one it is drawn over)
/** @param {FmAlg} A @param {number} j */
function firstTarget(A, j) { for (let i = 0; i < A.mods.length; i++) if (i + 1 !== j && (A.mods[i] || []).includes(j)) return i + 1; return 0; }

// ======================================================================= a voice
/** @param {string} kind @param {ArrayLike<number> | null | undefined} fm @returns {number[]} the numbers, whole */
const voice = (kind, fm) => {
  const I = INIT[kind]; if (!I) throw new TypeError('Unknown FM kind');
  const v = I.slice();
  if (fm) for (let i = 0; i < Math.min(fm.length, v.length); i++) v[i] = Number(fm[i]) & 127;
  return v;
};
/** @param {string} kind @param {ArrayLike<number>} fm */
const name = (kind, fm) => {
  const spec = AT[kind]; if (!spec) throw new TypeError('Unknown FM kind');
  const at = Number(spec.NAME); let s = '';
  for (let i = 0; i < 10; i++) { const c = Number(fm[at + i]) | 0; s += c >= 32 && c < 127 ? String.fromCharCode(c) : ' '; }
  return s.trim();
};
/** @param {string} kind @param {number[]} fm @param {string} nm */
const setName = (kind, fm, nm) => {
  const at = AT[kind]?.NAME ?? 0, s = String(nm).toUpperCase().padEnd(10).slice(0, 10);
  for (let i = 0; i < 10; i++) { const c = s.charCodeAt(i); fm[at + i] = c >= 32 && c < 127 ? c : 32; }
  return fm;
};
// an operator's frequency as it reads: a ratio (FM6: coarse 0 is 0.5, fine a percent; FM4: its table) or hertz
/** @param {string} kind @param {ArrayLike<number>} fm @param {number} op */
const freq = (kind, fm, op) => {
  const o = opAt(kind, op);
  if (kind === 'FM6') {
    const fc = Number(fm[o + 18]), ff = Number(fm[o + 19]);
    if (Number(fm[o + 17])) { const hz = Math.pow(10, (fc & 3) + Math.min(99, ff) / 100); return (hz < 100 ? hz.toFixed(1) : String(Math.round(hz))) + ' Hz'; }
    return ((fc || 0.5) * (1 + ff / 100)).toFixed(2);
  }
  const x = xAt(op), crs = Number(fm[o + 11]);
  if (Number(fm[x])) { const c = (crs & 63) >> 2; return ((c === 0 ? 8 : c * 16) + (Number(fm[x + 2]) & 15)) * (1 << (Number(fm[x + 1]) & 7)) + ' Hz'; }
  return ratio4(crs, Number(fm[x + 2])).toFixed(2);
};
// FM4's ratio by its coarse (0..63) and fine (0..15), as FmVoice.cpp's ratio4
const RATIOS4 = [0.50, 0.71, 0.78, 0.87, 1.00, 1.41, 1.57, 1.73, 2.00, 2.82, 3.00, 3.14, 3.46, 4.00, 4.24, 4.71, 5.00, 5.19, 5.65, 6.00, 6.28, 6.92, 7.00,
  7.07, 7.85, 8.00, 8.48, 8.65, 9.00, 9.42, 9.89, 10.00, 10.38, 10.99, 11.00, 11.30, 12.00, 12.11, 12.56, 12.72, 13.00, 13.84, 14.00, 14.10, 14.13,
  15.00, 15.55, 15.57, 15.70, 16.96, 17.27, 17.30, 18.37, 18.84, 19.03, 19.78, 20.41, 20.76, 21.20, 21.98, 22.49, 23.55, 24.22, 25.95];
/** @param {number} crs @param {number} fine */
const ratio4 = (crs, fine) => {
  const r = RATIOS4[Math.max(0, Math.min(63, crs | 0))] ?? 0.5;
  // FINE fills the gap to the next of its family (multiples of 1, of the root of 2, of half pi, of the root of 3) in sixteenths
  let base = r < 1 ? r : 1;
  if (r >= 1) for (const f of [1, 1.41421356, 1.57079633, 1.73205081]) { const q = r / f; if (Math.abs(q - Math.round(q)) < 0.02) { base = f; break; } }
  return r + base * Math.max(0, Math.min(15, fine | 0)) / 16;
};

// ======================================================================= packed voices (a bank's 128 bytes)
/** @param {ArrayLike<number>} b @param {number} at @returns {number[]} */
function unpack6(b, at) {
  const v = zeros(155);
  for (let i = 0; i < 6; i++) {
    const p = at + i * 17, o = i * 21;
    for (let k = 0; k < 11; k++) v[o + k] = Number(b[p + k]) & 127;
    v[o + 11] = Number(b[p + 11]) & 3; v[o + 12] = (Number(b[p + 11]) >> 2) & 3;
    v[o + 13] = Number(b[p + 12]) & 7; v[o + 20] = (Number(b[p + 12]) >> 3) & 15;
    v[o + 14] = Number(b[p + 13]) & 3; v[o + 15] = (Number(b[p + 13]) >> 2) & 7;
    v[o + 16] = Number(b[p + 14]) & 127; v[o + 17] = Number(b[p + 15]) & 1; v[o + 18] = (Number(b[p + 15]) >> 1) & 31; v[o + 19] = Number(b[p + 16]) & 127;
  }
  for (let k = 0; k < 8; k++) v[126 + k] = Number(b[at + 102 + k]) & 127;
  v[134] = Number(b[at + 110]) & 31; v[135] = Number(b[at + 111]) & 7; v[136] = (Number(b[at + 111]) >> 3) & 1;
  for (let k = 0; k < 4; k++) v[137 + k] = Number(b[at + 112 + k]) & 127;
  v[141] = Number(b[at + 116]) & 1; v[142] = (Number(b[at + 116]) >> 1) & 7; v[143] = (Number(b[at + 116]) >> 4) & 7;
  v[144] = Number(b[at + 117]) & 127;
  for (let k = 0; k < 10; k++) v[145 + k] = Number(b[at + 118 + k]) & 127;
  return v;
}
/** @param {ArrayLike<number>} v @returns {number[]} */
function pack6(v) {
  const b = zeros(128);
  for (let i = 0; i < 6; i++) {
    const p = i * 17, o = i * 21;
    for (let k = 0; k < 11; k++) b[p + k] = Number(v[o + k]) & 127;
    b[p + 11] = (Number(v[o + 11]) & 3) | ((Number(v[o + 12]) & 3) << 2);
    b[p + 12] = (Number(v[o + 13]) & 7) | ((Number(v[o + 20]) & 15) << 3);
    b[p + 13] = (Number(v[o + 14]) & 3) | ((Number(v[o + 15]) & 7) << 2);
    b[p + 14] = Number(v[o + 16]) & 127; b[p + 15] = (Number(v[o + 17]) & 1) | ((Number(v[o + 18]) & 31) << 1); b[p + 16] = Number(v[o + 19]) & 127;
  }
  for (let k = 0; k < 8; k++) b[102 + k] = Number(v[126 + k]) & 127;
  b[110] = Number(v[134]) & 31; b[111] = (Number(v[135]) & 7) | ((Number(v[136]) & 1) << 3);
  for (let k = 0; k < 4; k++) b[112 + k] = Number(v[137 + k]) & 127;
  b[116] = (Number(v[141]) & 1) | ((Number(v[142]) & 7) << 1) | ((Number(v[143]) & 7) << 4);
  b[117] = Number(v[144]) & 127;
  for (let k = 0; k < 10; k++) b[118 + k] = Number(v[145 + k]) & 127;
  return b;
}
/** @param {ArrayLike<number>} b @param {number} at @returns {number[]} */
function unpack4(b, at) {
  const v = zeros(116);
  for (let i = 0; i < 4; i++) {
    const p = at + i * 10, o = i * 13, x = 93 + i * 5;
    v[o] = Number(b[p]) & 31; v[o + 1] = Number(b[p + 1]) & 31; v[o + 2] = Number(b[p + 2]) & 31; v[o + 3] = Number(b[p + 3]) & 15; v[o + 4] = Number(b[p + 4]) & 15; v[o + 5] = Number(b[p + 5]) & 127;
    v[o + 9] = Number(b[p + 6]) & 7; v[o + 7] = (Number(b[p + 6]) >> 3) & 7; v[o + 8] = (Number(b[p + 6]) >> 6) & 1;
    v[o + 10] = Number(b[p + 7]) & 127; v[o + 11] = Number(b[p + 8]) & 63; v[o + 12] = Number(b[p + 9]) & 7; v[o + 6] = (Number(b[p + 9]) >> 3) & 3;
    const e = Number(b[at + 73 + i * 2]), f = Number(b[at + 74 + i * 2]);
    v[x + 1] = e & 7; v[x] = (e >> 3) & 1; v[x + 4] = (e >> 4) & 3; v[x + 2] = f & 15; v[x + 3] = (f >> 4) & 7;
  }
  const g = at + 40;
  v[52] = Number(b[g]) & 7; v[53] = (Number(b[g]) >> 3) & 7; v[58] = (Number(b[g]) >> 6) & 1;
  v[54] = Number(b[g + 1]) & 127; v[55] = Number(b[g + 2]) & 127; v[56] = Number(b[g + 3]) & 127; v[57] = Number(b[g + 4]) & 127;
  v[59] = Number(b[g + 5]) & 3; v[61] = (Number(b[g + 5]) >> 2) & 3; v[60] = (Number(b[g + 5]) >> 4) & 7;
  v[62] = Number(b[g + 6]) & 127; v[64] = Number(b[g + 7]) & 127;
  v[65] = Number(b[g + 8]) & 1; v[69] = (Number(b[g + 8]) >> 1) & 1; v[68] = (Number(b[g + 8]) >> 2) & 1; v[63] = (Number(b[g + 8]) >> 3) & 1; v[70] = (Number(b[g + 8]) >> 4) & 1;
  v[66] = Number(b[g + 9]) & 127; v[67] = Number(b[g + 10]) & 127;
  for (let k = 0; k < 6; k++) v[71 + k] = Number(b[g + 11 + k]) & 127; // MWP .. BCEB
  for (let k = 0; k < 10; k++) v[77 + k] = Number(b[at + 57 + k]) & 127;
  for (let k = 0; k < 6; k++) v[87 + k] = Number(b[at + 67 + k]) & 127;
  v[113] = Number(b[at + 81]) & 7; v[114] = Number(b[at + 82]) & 127; v[115] = Number(b[at + 83]) & 127;
  return v;
}
/** @param {ArrayLike<number>} v @returns {number[]} */
function pack4(v) {
  const b = zeros(128);
  for (let i = 0; i < 4; i++) {
    const p = i * 10, o = i * 13, x = 93 + i * 5;
    b[p] = Number(v[o]) & 31; b[p + 1] = Number(v[o + 1]) & 31; b[p + 2] = Number(v[o + 2]) & 31; b[p + 3] = Number(v[o + 3]) & 15; b[p + 4] = Number(v[o + 4]) & 15; b[p + 5] = Number(v[o + 5]) & 127;
    b[p + 6] = (Number(v[o + 9]) & 7) | ((Number(v[o + 7]) & 7) << 3) | ((Number(v[o + 8]) & 1) << 6);
    b[p + 7] = Number(v[o + 10]) & 127; b[p + 8] = Number(v[o + 11]) & 63; b[p + 9] = (Number(v[o + 12]) & 7) | ((Number(v[o + 6]) & 3) << 3);
    b[73 + i * 2] = (Number(v[x + 1]) & 7) | ((Number(v[x]) & 1) << 3) | ((Number(v[x + 4]) & 3) << 4);
    b[74 + i * 2] = (Number(v[x + 2]) & 15) | ((Number(v[x + 3]) & 7) << 4);
  }
  b[40] = (Number(v[52]) & 7) | ((Number(v[53]) & 7) << 3) | ((Number(v[58]) & 1) << 6);
  b[41] = Number(v[54]) & 127; b[42] = Number(v[55]) & 127; b[43] = Number(v[56]) & 127; b[44] = Number(v[57]) & 127;
  b[45] = (Number(v[59]) & 3) | ((Number(v[61]) & 3) << 2) | ((Number(v[60]) & 7) << 4);
  b[46] = Number(v[62]) & 127; b[47] = Number(v[64]) & 127;
  b[48] = (Number(v[65]) & 1) | ((Number(v[69]) & 1) << 1) | ((Number(v[68]) & 1) << 2) | ((Number(v[63]) & 1) << 3) | ((Number(v[70]) & 1) << 4);
  b[49] = Number(v[66]) & 127; b[50] = Number(v[67]) & 127;
  for (let k = 0; k < 6; k++) b[51 + k] = Number(v[71 + k]) & 127;
  for (let k = 0; k < 10; k++) b[57 + k] = Number(v[77 + k]) & 127;
  for (let k = 0; k < 6; k++) b[67 + k] = Number(v[87 + k]) & 127;
  b[81] = Number(v[113]) & 7; b[82] = Number(v[114]) & 127; b[83] = Number(v[115]) & 127;
  return b;
}
/** @type {Record<string, (v: ArrayLike<number>) => number[]>} */
const pack = { FM6: pack6, FM4: pack4 };
/** @type {Record<string, (b: ArrayLike<number>, at?: number) => number[]>} */
const unpack = { FM6: (b, at) => unpack6(b, at || 0), FM4: (b, at) => unpack4(b, at || 0) };

// ======================================================================= the files
const checksum = (/** @type {ArrayLike<number>} */ d) => { let s = 0; for (let i = 0; i < d.length; i++) s += Number(d[i]); return (128 - (s & 127)) & 127; };
const HEAD4X = 'LM  8976AE'.split('').map(c => c.charCodeAt(0));
/** a message: F0 43 0n format count-hi count-lo data checksum F7 @param {number} fmt @param {number[]} data @param {number} [ch] */
function msg(fmt, data, ch) { const n = data.length; return [0xF0, 0x43, (ch || 0) & 15, fmt, (n >> 7) & 127, n & 127, ...data, checksum(data), 0xF7]; }
/** @param {number[]} fm @param {number} [ch] */
const single6 = (fm, ch) => new Uint8Array(msg(0, voice('FM6', fm), ch));
/** the additional numbers, then the voice (as the four-operator module sends them) @param {number[]} fm @param {number} [ch] */
const single4 = (fm, ch) => { const v = voice('FM4', fm); return new Uint8Array([...msg(0x7E, HEAD4X.concat(v.slice(93)), ch), ...msg(3, v.slice(0, 93), ch)]); };
/** @param {string} kind @param {(number[] | undefined)[]} voices up to 32 (the rest INIT) @param {number} [ch] */
const bank = (kind, voices, ch) => {
  const pk = pack[kind] || pack4;
  /** @type {number[]} */ const d = [];
  for (let i = 0; i < 32; i++) d.push(...pk(voice(kind, voices[i])));
  return new Uint8Array(msg(kind === 'FM6' ? 9 : 4, d, ch));
};
/** @param {string} kind @param {number[]} fm @param {number} [ch] */
const single = (kind, fm, ch) => kind === 'FM6' ? single6(fm, ch) : single4(fm, ch);

// the messages in some bytes, F0 to F7
/** @param {ArrayLike<number>} b @returns {number[][]} */
const split = b => {
  /** @type {number[][]} */ const out = []; /** @type {number[] | null} */ let cur = null;
  for (let i = 0; i < b.length; i++) {
    const x = Number(b[i]) & 255;
    if (x === 0xF0) cur = [x];
    else if (cur) { cur.push(x); if (x === 0xF7) { out.push(cur); cur = null; } else if (x > 0x7F) cur = null; }
  }
  return out;
};
// what a file holds: its voices (kind, name, numbers) and what could not be read
/** @param {ArrayLike<number>} bytes @returns {{ voices: FmVoiceFile[], errors: string[], perfs: FmPerf[], kept: number[][] }} */
const parse = bytes => {
  /** @type {FmVoiceFile[]} */ const voices = []; /** @type {string[]} */ const errors = []; /** @type {FmPerf[]} */ const perfs = []; /** @type {number[][]} */ const kept = [];
  /** @type {number[] | null} */ let extra = null;
  for (const m of split(bytes)) {
    if (m[1] !== 0x43 || (Number(m[2]) & 0xF0) !== 0) continue; // (not a dump of this maker's: left)
    if (m.length < 8) { errors.push('a message cut short'); continue; }
    const fmt = Number(m[3]), n = (Number(m[4]) << 7) | Number(m[5]), data = m.slice(6, 6 + n);
    if (m.length !== n + 8) { errors.push('a message cut short'); continue; }
    if (checksum(data) !== m[6 + n]) { errors.push('a bad checksum'); continue; }
    const add = (/** @type {string} */ kind, /** @type {number[]} */ fm) => voices.push({ kind, name: name(kind, fm), fm });
    if (fmt === 0 && n === 155) add('FM6', data.map(x => x & 127));
    else if (fmt === 9 && n === 4096) for (let i = 0; i < 32; i++) add('FM6', unpack6(data, i * 128));
    else if (fmt === 4 && n === 4096) for (let i = 0; i < 32; i++) add('FM4', unpack4(data, i * 128));
    else if (fmt === 0x7E && n === 33 && HEAD4X.every((c, i) => data[i] === c)) extra = data.slice(10);
    else if (fmt === 3 && n === 93) { add('FM4', data.concat(extra || zeros(23))); extra = null; }
    else if (fmt === 0x7E && n === 120 && HEAD4P.every((c, i) => data[i] === c)) { const d = data.slice(10).map(x => x & 127); perfs.push({ name: perfName(d), data: d }); }
    else if (fmt === 0x7E && n >= 10 && data[0] === 0x4C && data[1] === 0x4D) kept.push(m.slice()); // (another of the maker's: a bank of performances, tunings, a later model's extras)
    else errors.push('a dump of another kind');
  }
  return { voices, errors, perfs, kept };
};
// the bytes as a file's, for a test: is it one of these (F0 43 0n ...)
// ======================================================================= performances (the four-operator module's)
// a performance: eight instruments of twelve numbers (notes, the voice's number in two, the channel, the key range,
// detune, note shift, volume, output, which LFO, micro tuning on), then the table, assign mode, effect, the micro
// tuning's key, ten characters of name: 110 numbers
const PI4 = ['NOTES', 'VOICE HI', 'VOICE', 'CH', 'LOW', 'HIGH', 'DETUNE', 'SHIFT', 'VOL', 'OUT', 'LFO', 'MICRO'];
const MAXPI4 = [8, 1, 127, 16, 127, 127, 14, 48, 99, 3, 3, 1];
const PERF = { LEN: 110, INST: 8, ILEN: 12, NAME: 100, KEYS: PI4, MAX: [...rep(8, MAXPI4), 12, 1, 3, 11, ...NAME] };
const HEAD4P = 'LM  8976PE'.split('').map(c => c.charCodeAt(0));
/** an instrument's numbers by name @param {ArrayLike<number>} d @param {number} i 0..7 @returns {Record<string, number>} */
const inst = (d, i) => {
  /** @type {Record<string, number>} */ const o = {}; PI4.forEach((k, j) => { o[k] = Number(d[i * 12 + j]) | 0; }); return o;
};
/** @param {ArrayLike<number>} d */
const perfName = d => { let s = ''; for (let i = 0; i < 10; i++) { const c = Number(d[100 + i]) | 0; s += c >= 32 && c < 127 ? String.fromCharCode(c) : ' '; } return s.trim(); };
/** a performance as its message @param {number[]} d @param {number} [ch] */
const perf4 = (d, ch) => new Uint8Array(msg(0x7E, HEAD4P.concat(Array.from({ length: 110 }, (_, i) => (Number(d[i]) | 0) & 127)), ch));
/** a bank and what came with it, as one file: the bank, its performances, the dumps kept as they came
 * @param {string} kind @param {number[][]} voices @param {{ perfs?: FmPerf[], kept?: number[][] }} [more] @param {number} [ch] */
const bankFile = (kind, voices, more, ch) => {
  const out = Array.from(bank(kind, voices, ch));
  for (const p of (more && more.perfs) || []) out.push(...perf4(p.data, ch));
  for (const m of (more && more.kept) || []) out.push(...m);
  return new Uint8Array(out);
};

const looks = (/** @type {ArrayLike<number>} */ b) => b.length > 6 && b[0] === 0xF0 && b[1] === 0x43;
/** @type {S88FmApi} */
const F = { LEN, ORDER4, MAX, INIT, opAt, xAt, AT, ALGS, layout, voice, name, setName, freq, ratio4, pack, unpack, checksum, single6, single4, bank, single, split, parse, PERF, inst, perfName, perf4, bankFile, looks };
window.S88Fm = F;
})();
