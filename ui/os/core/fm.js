// STELLATE 88 system software: FM6 and FM4's voices as bulk-dump files (docs/STELLATE88.md 70). An FM6 or FM4 operator
// carries its whole voice as the numbers of a single-voice file (src/stellate88/FmVoice.h has the same layout), so a
// voice goes out byte for byte as it came in. Read: a six-operator bank (.syx, 32 packed voices) or one voice; a
// four-operator bank, or one voice with its additional numbers; a four-operator performance (its eight instruments);
// any other dump of the maker's kept as it came, to go out again with the bank. Written: the same files. Headless
// (tests/fm.test.mjs).
// Defines window.S88Fm.
(function () {
'use strict';
const F = window.S88Fm = /** @type {S88FmApi} */ ({});

// ======================================================================= the numbers
// FM6: six operators of 21 (operator 6 first), then the voice's 29 (the last ten its name)
const OP6 = [S88L10n.t('ui-fm-r1-label'), S88L10n.t('ui-fm-r2-tip'), 'R3', 'R4', 'L1', 'L2', 'L3', 'L4', 'BP', 'LD', 'RD', 'LC', 'RC', 'RS', 'AMS', 'KVS', 'OL', 'MODE', 'FC', 'FF', 'DET'];
const MAXOP6 = [99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 3, 3, 7, 3, 7, 99, 1, 31, 99, 14];
const G6 = [S88L10n.t('ui-fm-pr1-label'), S88L10n.t('ui-fm-pr2-tip'), 'PR3', 'PR4', 'PL1', 'PL2', 'PL3', 'PL4', 'ALG', 'FB', 'OKS', 'LFS', 'LFD', 'PMD', 'AMD', 'LKS', 'LFW', 'PMS', 'TRNSP'];
const MAXG6 = [99, 99, 99, 99, 99, 99, 99, 99, 31, 7, 1, 99, 99, 99, 99, 1, 5, 7, 48];
// FM4: four operators of 13 (in the order 4, 2, 3, 1), the voice's 41 (name at 77), then 23 more: each operator's 5, then 3
const OP4 = [S88L10n.t('ui-fm-ar-label'), S88L10n.t('ui-fm-d1r-tip'), 'D2R', 'RR', 'D1L', 'LS', 'RS', 'EBS', 'AME', 'KVS', 'OUT', 'CRS', 'DET'];
const MAXOP4 = [31, 31, 31, 15, 15, 99, 3, 7, 1, 7, 99, 63, 6];
const G4 = [S88L10n.t('ui-fm-alg-label'), S88L10n.t('ui-fm-fb-tip'), 'LFS', 'LFD', 'PMD', 'AMD', 'SY', 'LFW', 'PMS', 'AMS', 'TRPS', 'MONO', 'PBR', 'PMODE', 'PTIME', 'FCVOL', 'SUS', 'PORT', 'CHO',
  'MWP', 'MWA', 'BCP', 'BCA', 'BCPB', 'BCEB'];
const MAXG4 = [7, 7, 99, 99, 99, 99, 1, 3, 7, 3, 48, 1, 12, 1, 99, 99, 1, 1, 1, 99, 99, 99, 99, 99, 99];
const X4 = ['FIX', 'FIXRG', 'FINE', 'OSW', 'SHFT'], MAXX4 = [1, 7, 15, 7, 3];
const NAME = [127, 127, 127, 127, 127, 127, 127, 127, 127, 127];
F.LEN = { FM6: 155, FM4: 116 };
F.ORDER4 = [4, 2, 3, 1];
/** @type {Record<string, number[]>} */
F.MAX = {
  FM6: /** @type {number[]} */ ([]).concat(...Array(6).fill(MAXOP6), MAXG6, NAME),
  FM4: /** @type {number[]} */ ([]).concat(...Array(4).fill(MAXOP4), MAXG4, NAME, [99, 99, 99, 99, 99, 99], ...Array(4).fill(MAXX4), [7, 99, 99]),
};
const name10 = 'INIT VOICE'.split('').map(c => c.charCodeAt(0));
const iop6 = (/** @type {number} */ ol) => [99, 99, 99, 99, 99, 99, 99, 0, 39, 0, 0, 0, 0, 0, 0, 0, ol, 0, 1, 0, 7];
const iop4 = (/** @type {number} */ out) => [31, 31, 0, 15, 15, 0, 0, 0, 0, 0, out, 4, 3];
// the INIT voices: one sine at the note (as FmVoice.cpp's)
/** @type {Record<string, number[]>} */
F.INIT = {
  FM6: /** @type {number[]} */ ([]).concat(iop6(0), iop6(0), iop6(0), iop6(0), iop6(0), iop6(99), [99, 99, 99, 99, 50, 50, 50, 50, 0, 0, 1, 35, 0, 0, 0, 1, 0, 3, 24], name10),
  FM4: /** @type {number[]} */ ([]).concat(iop4(0), iop4(0), iop4(0), iop4(90), [0, 0, 35, 0, 0, 0, 1, 2, 0, 0, 24, 0, 2, 0, 0, 40, 0, 0, 0, 50, 0, 0, 0, 50, 0], name10,
    [99, 99, 99, 50, 50, 50], Array(23).fill(0)),
};
// where an operator's numbers start (op 1..6 or 1..4); the voice's own by name
F.opAt = (kind, op) => kind === 'FM6' ? (6 - op) * 21 : F.ORDER4.indexOf(op) * 13;
F.xAt = op => 93 + F.ORDER4.indexOf(op) * 5;
/** @type {Record<string, Record<string, number>>} */
F.AT = { FM6: {}, FM4: {} };
G6.forEach((k, i) => { F.AT.FM6[k] = 126 + i; }); F.AT.FM6.NAME = 145;
G4.forEach((k, i) => { F.AT.FM4[k] = 52 + i; }); F.AT.FM4.NAME = 77; F.AT.FM4.PEG = 87; F.AT.FM4.REV = 113; F.AT.FM4.FCP = 114; F.AT.FM4.FCA = 115;
OP6.forEach((k, i) => { F.AT.FM6['op.' + k] = i; }); OP4.forEach((k, i) => { F.AT.FM4['op.' + k] = i; }); X4.forEach((k, i) => { F.AT.FM4['x.' + k] = i; });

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
  const [m, out, fb] = s.split('/'), w = m ? m.split(' ') : [];
  return { mods: Array.from({ length: n }, (_, i) => digits(w[i] || '')), out: digits(out), fb: [Number(fb[0]), Number(fb[1])] };
};
F.ALGS = { FM6: A6.map(s => alg(s, 6)), FM4: A4.map(s => alg(s, 4)) };
// where each operator sits in a diagram: carriers on the bottom row (column by order), each modulator a row above the
// highest of those it modulates, over its first target
/** @param {string} kind @param {number} a 0-based @returns {{ x: number, y: number }[]} 1-based op -> cell */
F.layout = (kind, a) => {
  const A = F.ALGS[kind][a], n = A.mods.length, cell = /** @type {{ x: number, y: number }[]} */ (Array(n + 1));
  let col = 0;
  for (const c of A.out) { cell[c] = { x: col, y: 0 }; col += 1 + width(A, c) - 1; }
  /** @param {FmAlg} A @param {number} op @returns {number} */
  function width(A, op) { const m = A.mods[op - 1].filter(j => j !== op && firstTarget(A, j) === op); return Math.max(1, m.reduce((s, j) => s + width(A, j), 0)); }
  const place = (/** @type {number} */ op) => {
    let x = cell[op].x;
    for (const j of A.mods[op - 1]) if (j !== op && firstTarget(A, j) === op && !cell[j]) { cell[j] = { x, y: cell[op].y + 1 }; x += width(A, j); place(j); }
  };
  for (const c of A.out) place(c);
  for (let i = 1; i <= n; i++) if (!cell[i]) cell[i] = { x: col++, y: 0 };
  return cell;
};
// the lowest-numbered operator j modulates (the one it is drawn over)
/** @param {FmAlg} A @param {number} j */
function firstTarget(A, j) { for (let i = 0; i < A.mods.length; i++) if (i + 1 !== j && A.mods[i].includes(j)) return i + 1; return 0; }

// ======================================================================= a voice
/** @param {string} kind @param {ArrayLike<number> | null | undefined} fm @returns {number[]} the numbers, whole */
F.voice = (kind, fm) => { const I = F.INIT[kind], v = I.slice(); if (fm) for (let i = 0; i < Math.min(fm.length, v.length); i++) v[i] = fm[i] & 127; return v; };
/** @param {string} kind @param {ArrayLike<number>} fm */
F.name = (kind, fm) => { const at = F.AT[kind].NAME; let s = ''; for (let i = 0; i < 10; i++) { const c = fm[at + i] | 0; s += c >= 32 && c < 127 ? String.fromCharCode(c) : ' '; } return s.trim(); };
/** @param {string} kind @param {number[]} fm @param {string} name */
F.setName = (kind, fm, name) => { const at = F.AT[kind].NAME, s = String(name).toUpperCase().padEnd(10).slice(0, 10); for (let i = 0; i < 10; i++) { const c = s.charCodeAt(i); fm[at + i] = c >= 32 && c < 127 ? c : 32; } return fm; };
// an operator's frequency as it reads: a ratio (FM6: coarse 0 is 0.5, fine a percent; FM4: its table) or hertz
/** @param {string} kind @param {ArrayLike<number>} fm @param {number} op */
F.freq = (kind, fm, op) => {
  const o = F.opAt(kind, op);
  if (kind === 'FM6') {
    const fc = fm[o + 18], ff = fm[o + 19];
    if (fm[o + 17]) { const hz = Math.pow(10, (fc & 3) + Math.min(99, ff) / 100); return (hz < 100 ? hz.toFixed(1) : String(Math.round(hz))) + ' Hz'; }
    return ((fc || 0.5) * (1 + ff / 100)).toFixed(2);
  }
  const x = F.xAt(op), crs = fm[o + 11];
  if (fm[x]) { const c = (crs & 63) >> 2; return ((c === 0 ? 8 : c * 16) + (fm[x + 2] & 15)) * (1 << (fm[x + 1] & 7)) + ' Hz'; }
  return F.ratio4(crs, fm[x + 2]).toFixed(2);
};
// FM4's ratio by its coarse (0..63) and fine (0..15), as FmVoice.cpp's ratio4
const RATIOS4 = [0.50, 0.71, 0.78, 0.87, 1.00, 1.41, 1.57, 1.73, 2.00, 2.82, 3.00, 3.14, 3.46, 4.00, 4.24, 4.71, 5.00, 5.19, 5.65, 6.00, 6.28, 6.92, 7.00,
  7.07, 7.85, 8.00, 8.48, 8.65, 9.00, 9.42, 9.89, 10.00, 10.38, 10.99, 11.00, 11.30, 12.00, 12.11, 12.56, 12.72, 13.00, 13.84, 14.00, 14.10, 14.13,
  15.00, 15.55, 15.57, 15.70, 16.96, 17.27, 17.30, 18.37, 18.84, 19.03, 19.78, 20.41, 20.76, 21.20, 21.98, 22.49, 23.55, 24.22, 25.95];
F.ratio4 = (crs, fine) => {
  const r = RATIOS4[Math.max(0, Math.min(63, crs | 0))];
  // FINE fills the gap to the next of its family (multiples of 1, of the root of 2, of half pi, of the root of 3) in sixteenths
  let base = r < 1 ? r : 1;
  if (r >= 1) for (const f of [1, 1.41421356, 1.57079633, 1.73205081]) { const q = r / f; if (Math.abs(q - Math.round(q)) < 0.02) { base = f; break; } }
  return r + base * Math.max(0, Math.min(15, fine | 0)) / 16;
};

// ======================================================================= packed voices (a bank's 128 bytes)
/** @param {ArrayLike<number>} b @param {number} at @returns {number[]} */
function unpack6(b, at) {
  const v = Array(155).fill(0);
  for (let i = 0; i < 6; i++) {
    const p = at + i * 17, o = i * 21;
    for (let k = 0; k < 11; k++) v[o + k] = b[p + k] & 127;
    v[o + 11] = b[p + 11] & 3; v[o + 12] = (b[p + 11] >> 2) & 3;
    v[o + 13] = b[p + 12] & 7; v[o + 20] = (b[p + 12] >> 3) & 15;
    v[o + 14] = b[p + 13] & 3; v[o + 15] = (b[p + 13] >> 2) & 7;
    v[o + 16] = b[p + 14] & 127; v[o + 17] = b[p + 15] & 1; v[o + 18] = (b[p + 15] >> 1) & 31; v[o + 19] = b[p + 16] & 127;
  }
  for (let k = 0; k < 8; k++) v[126 + k] = b[at + 102 + k] & 127;
  v[134] = b[at + 110] & 31; v[135] = b[at + 111] & 7; v[136] = (b[at + 111] >> 3) & 1;
  for (let k = 0; k < 4; k++) v[137 + k] = b[at + 112 + k] & 127;
  v[141] = b[at + 116] & 1; v[142] = (b[at + 116] >> 1) & 7; v[143] = (b[at + 116] >> 4) & 7;
  v[144] = b[at + 117] & 127;
  for (let k = 0; k < 10; k++) v[145 + k] = b[at + 118 + k] & 127;
  return v;
}
/** @param {ArrayLike<number>} v @returns {number[]} */
function pack6(v) {
  const b = Array(128).fill(0);
  for (let i = 0; i < 6; i++) {
    const p = i * 17, o = i * 21;
    for (let k = 0; k < 11; k++) b[p + k] = v[o + k] & 127;
    b[p + 11] = (v[o + 11] & 3) | ((v[o + 12] & 3) << 2);
    b[p + 12] = (v[o + 13] & 7) | ((v[o + 20] & 15) << 3);
    b[p + 13] = (v[o + 14] & 3) | ((v[o + 15] & 7) << 2);
    b[p + 14] = v[o + 16] & 127; b[p + 15] = (v[o + 17] & 1) | ((v[o + 18] & 31) << 1); b[p + 16] = v[o + 19] & 127;
  }
  for (let k = 0; k < 8; k++) b[102 + k] = v[126 + k] & 127;
  b[110] = v[134] & 31; b[111] = (v[135] & 7) | ((v[136] & 1) << 3);
  for (let k = 0; k < 4; k++) b[112 + k] = v[137 + k] & 127;
  b[116] = (v[141] & 1) | ((v[142] & 7) << 1) | ((v[143] & 7) << 4);
  b[117] = v[144] & 127;
  for (let k = 0; k < 10; k++) b[118 + k] = v[145 + k] & 127;
  return b;
}
/** @param {ArrayLike<number>} b @param {number} at @returns {number[]} */
function unpack4(b, at) {
  const v = Array(116).fill(0);
  for (let i = 0; i < 4; i++) {
    const p = at + i * 10, o = i * 13, x = 93 + i * 5;
    v[o] = b[p] & 31; v[o + 1] = b[p + 1] & 31; v[o + 2] = b[p + 2] & 31; v[o + 3] = b[p + 3] & 15; v[o + 4] = b[p + 4] & 15; v[o + 5] = b[p + 5] & 127;
    v[o + 9] = b[p + 6] & 7; v[o + 7] = (b[p + 6] >> 3) & 7; v[o + 8] = (b[p + 6] >> 6) & 1;
    v[o + 10] = b[p + 7] & 127; v[o + 11] = b[p + 8] & 63; v[o + 12] = b[p + 9] & 7; v[o + 6] = (b[p + 9] >> 3) & 3;
    const e = b[at + 73 + i * 2], f = b[at + 74 + i * 2];
    v[x + 1] = e & 7; v[x] = (e >> 3) & 1; v[x + 4] = (e >> 4) & 3; v[x + 2] = f & 15; v[x + 3] = (f >> 4) & 7;
  }
  const g = at + 40;
  v[52] = b[g] & 7; v[53] = (b[g] >> 3) & 7; v[58] = (b[g] >> 6) & 1;
  v[54] = b[g + 1] & 127; v[55] = b[g + 2] & 127; v[56] = b[g + 3] & 127; v[57] = b[g + 4] & 127;
  v[59] = b[g + 5] & 3; v[61] = (b[g + 5] >> 2) & 3; v[60] = (b[g + 5] >> 4) & 7;
  v[62] = b[g + 6] & 127; v[64] = b[g + 7] & 127;
  v[65] = b[g + 8] & 1; v[69] = (b[g + 8] >> 1) & 1; v[68] = (b[g + 8] >> 2) & 1; v[63] = (b[g + 8] >> 3) & 1; v[70] = (b[g + 8] >> 4) & 1;
  v[66] = b[g + 9] & 127; v[67] = b[g + 10] & 127;
  for (let k = 0; k < 6; k++) v[71 + k] = b[g + 11 + k] & 127; // MWP .. BCEB
  for (let k = 0; k < 10; k++) v[77 + k] = b[at + 57 + k] & 127;
  for (let k = 0; k < 6; k++) v[87 + k] = b[at + 67 + k] & 127;
  v[113] = b[at + 81] & 7; v[114] = b[at + 82] & 127; v[115] = b[at + 83] & 127;
  return v;
}
/** @param {ArrayLike<number>} v @returns {number[]} */
function pack4(v) {
  const b = Array(128).fill(0);
  for (let i = 0; i < 4; i++) {
    const p = i * 10, o = i * 13, x = 93 + i * 5;
    b[p] = v[o] & 31; b[p + 1] = v[o + 1] & 31; b[p + 2] = v[o + 2] & 31; b[p + 3] = v[o + 3] & 15; b[p + 4] = v[o + 4] & 15; b[p + 5] = v[o + 5] & 127;
    b[p + 6] = (v[o + 9] & 7) | ((v[o + 7] & 7) << 3) | ((v[o + 8] & 1) << 6);
    b[p + 7] = v[o + 10] & 127; b[p + 8] = v[o + 11] & 63; b[p + 9] = (v[o + 12] & 7) | ((v[o + 6] & 3) << 3);
    b[73 + i * 2] = (v[x + 1] & 7) | ((v[x] & 1) << 3) | ((v[x + 4] & 3) << 4);
    b[74 + i * 2] = (v[x + 2] & 15) | ((v[x + 3] & 7) << 4);
  }
  b[40] = (v[52] & 7) | ((v[53] & 7) << 3) | ((v[58] & 1) << 6);
  b[41] = v[54] & 127; b[42] = v[55] & 127; b[43] = v[56] & 127; b[44] = v[57] & 127;
  b[45] = (v[59] & 3) | ((v[61] & 3) << 2) | ((v[60] & 7) << 4);
  b[46] = v[62] & 127; b[47] = v[64] & 127;
  b[48] = (v[65] & 1) | ((v[69] & 1) << 1) | ((v[68] & 1) << 2) | ((v[63] & 1) << 3) | ((v[70] & 1) << 4);
  b[49] = v[66] & 127; b[50] = v[67] & 127;
  for (let k = 0; k < 6; k++) b[51 + k] = v[71 + k] & 127;
  for (let k = 0; k < 10; k++) b[57 + k] = v[77 + k] & 127;
  for (let k = 0; k < 6; k++) b[67 + k] = v[87 + k] & 127;
  b[81] = v[113] & 7; b[82] = v[114] & 127; b[83] = v[115] & 127;
  return b;
}
F.pack = { FM6: pack6, FM4: pack4 };
F.unpack = { FM6: (b, at) => unpack6(b, at || 0), FM4: (b, at) => unpack4(b, at || 0) };

// ======================================================================= the files
F.checksum = (/** @type {ArrayLike<number>} */ d) => { let s = 0; for (let i = 0; i < d.length; i++) s += d[i]; return (128 - (s & 127)) & 127; };
const HEAD4X = 'LM  8976AE'.split('').map(c => c.charCodeAt(0));
/** a message: F0 43 0n format count-hi count-lo data checksum F7 @param {number} fmt @param {number[]} data @param {number} [ch] */
function msg(fmt, data, ch) { const n = data.length; return [0xF0, 0x43, (ch || 0) & 15, fmt, (n >> 7) & 127, n & 127, ...data, F.checksum(data), 0xF7]; }
/** @param {number[]} fm @param {number} [ch] */
F.single6 = (fm, ch) => new Uint8Array(msg(0, F.voice('FM6', fm), ch));
/** the additional numbers, then the voice (as the four-operator module sends them) @param {number[]} fm @param {number} [ch] */
F.single4 = (fm, ch) => { const v = F.voice('FM4', fm); return new Uint8Array([...msg(0x7E, HEAD4X.concat(v.slice(93)), ch), ...msg(3, v.slice(0, 93), ch)]); };
/** @param {string} kind @param {number[][]} voices up to 32 (the rest INIT) @param {number} [ch] */
F.bank = (kind, voices, ch) => {
  const d = []; for (let i = 0; i < 32; i++) d.push(...F.pack[kind](F.voice(kind, voices[i])));
  return new Uint8Array(msg(kind === 'FM6' ? 9 : 4, d, ch));
};
/** @param {string} kind @param {number[]} fm @param {number} [ch] */
F.single = (kind, fm, ch) => kind === 'FM6' ? F.single6(fm, ch) : F.single4(fm, ch);

// the messages in some bytes, F0 to F7
/** @param {ArrayLike<number>} b @returns {number[][]} */
F.split = b => {
  const out = []; let cur = null;
  for (let i = 0; i < b.length; i++) {
    const x = b[i] & 255;
    if (x === 0xF0) cur = [x];
    else if (cur) { cur.push(x); if (x === 0xF7) { out.push(cur); cur = null; } else if (x > 0x7F) cur = null; }
  }
  return out;
};
// what a file holds: its voices (kind, name, numbers) and what could not be read
/** @param {ArrayLike<number>} bytes @returns {{ voices: FmVoiceFile[], errors: string[], perfs: FmPerf[], kept: number[][] }} */
F.parse = bytes => {
  /** @type {FmVoiceFile[]} */ const voices = []; const errors = []; /** @type {FmPerf[]} */ const perfs = []; /** @type {number[][]} */ const kept = [];
  /** @type {number[] | null} */ let extra = null;
  for (const m of F.split(bytes)) {
    if (m[1] !== 0x43 || (m[2] & 0xF0) !== 0) continue; // (not a dump of this maker's: left)
    const fmt = m[3], n = (m[4] << 7) | m[5], data = m.slice(6, 6 + n);
    if (m.length !== n + 8) { errors.push('a message cut short'); continue; }
    if (F.checksum(data) !== m[6 + n]) { errors.push('a bad checksum'); continue; }
    const add = (/** @type {string} */ kind, /** @type {number[]} */ fm) => voices.push({ kind, name: F.name(kind, fm), fm });
    if (fmt === 0 && n === 155) add('FM6', data.map(x => x & 127));
    else if (fmt === 9 && n === 4096) for (let i = 0; i < 32; i++) add('FM6', unpack6(data, i * 128));
    else if (fmt === 4 && n === 4096) for (let i = 0; i < 32; i++) add('FM4', unpack4(data, i * 128));
    else if (fmt === 0x7E && n === 33 && HEAD4X.every((c, i) => data[i] === c)) extra = data.slice(10);
    else if (fmt === 3 && n === 93) { add('FM4', data.concat(extra || Array(23).fill(0))); extra = null; }
    else if (fmt === 0x7E && n === 120 && HEAD4P.every((c, i) => data[i] === c)) { const d = data.slice(10).map(x => x & 127); perfs.push({ name: F.perfName(d), data: d }); }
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
F.PERF = { LEN: 110, INST: 8, ILEN: 12, NAME: 100, KEYS: PI4, MAX: /** @type {number[]} */ ([]).concat(...Array(8).fill(MAXPI4), [12, 1, 3, 11], NAME) };
const HEAD4P = 'LM  8976PE'.split('').map(c => c.charCodeAt(0));
/** an instrument's numbers by name @param {ArrayLike<number>} d @param {number} i 0..7 @returns {Record<string, number>} */
F.inst = (d, i) => {
  /** @type {Record<string, number>} */ const o = {}; PI4.forEach((k, j) => { o[k] = d[i * 12 + j] | 0; }); return o; };
/** @param {ArrayLike<number>} d */
F.perfName = d => { let s = ''; for (let i = 0; i < 10; i++) { const c = d[100 + i] | 0; s += c >= 32 && c < 127 ? String.fromCharCode(c) : ' '; } return s.trim(); };
/** a performance as its message @param {number[]} d @param {number} [ch] */
F.perf4 = (d, ch) => new Uint8Array(msg(0x7E, HEAD4P.concat(Array.from({ length: 110 }, (_, i) => (d[i] | 0) & 127)), ch));
/** a bank and what came with it, as one file: the bank, its performances, the dumps kept as they came
 * @param {string} kind @param {number[][]} voices @param {{ perfs?: FmPerf[], kept?: number[][] }} [more] @param {number} [ch] */
F.bankFile = (kind, voices, more, ch) => {
  const out = Array.from(F.bank(kind, voices, ch));
  for (const p of (more && more.perfs) || []) out.push(...F.perf4(p.data, ch));
  for (const m of (more && more.kept) || []) out.push(...m);
  return new Uint8Array(out);
};

F.looks = (/** @type {ArrayLike<number>} */ b) => b.length > 6 && b[0] === 0xF0 && b[1] === 0x43;
})();
