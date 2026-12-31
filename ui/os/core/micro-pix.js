// S88Pix: the VSE-88's pixel microcode in the core (docs/STELLATE88.md 43.20): its instructions (src/vse88/Pix.h, in
// the same order: tests/vse88.test.mjs holds the two together), the verifier and price (as Pix.cpp's), an interpreter
// (every pixel as the chip gets it: DESIGN's preview and the tests), and the compiler from a graph of nodes (VIDEO
// EFFECT DESIGN's and WIPE DESIGN's patch) to a program. No drawing, no chip: a graph in, a program (data) out.
'use strict';
(function () {
  // name, what imm is ('-' none, 'n' a number, 'in' an input, 's' a shift, 'r' a register, 'w' a ROM wipe)
  /** @type {[string, string][]} */
  const OPS = [
    ['CONST', 'n'], ['IN', 'in'], ['ADD', '-'], ['SUB', '-'], ['MUL', '-'], ['MULS', '-'], ['DIV', '-'], ['MOD', '-'], ['AND', '-'], ['OR', '-'],
    ['XOR', '-'], ['SHL', 's'], ['SHR', 's'], ['SHRU', 's'], ['MIN', '-'], ['MAX', '-'], ['ABS', '-'], ['SIN', '-'], ['DIST', '-'], ['ANGLE', '-'],
    ['HASH', '-'], ['LT', '-'], ['SEL', 'r'], ['READ', '-'], ['WIPE', 'w'], ['BOX2', '-'], ['ROLL', 'draw'], ['AVG', '-'], ['HASHLOW', '-'], ['FIT', '-'], ['HASHMOD', 'limit'], ['RAMP', 'ramp']];
  /** @type {Record<string, number>} */
  const IDX = Object.fromEntries(OPS.map((o, i) => [o[0], i]));
  const INS = ['X', 'Y', 'T', 'NOTE', 'SPEED', 'W', 'H', 'SEED', 'K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7', 'K8'];
  const KINDS = ['GEN', 'FX', 'WIPE'];
  const REGS = 16, MAX = 64;
  // the palettes a USER source may name (Vse88.cpp namedPalette; 0 the seed's own)
  const PALETTES = ['OWN'];
  /** @type {number[][]} */ const stops = [];
  /** Loaded from libraries/palettes.spl before compiling the first picture.
   * @param {string[][]} rows */
  function loadPalettes(rows) {
    if (!Array.isArray(rows) || rows.length !== 8) throw Error('Supply eight video palettes');
    const names = new Set(['OWN']);
    for (const row of rows) {
      const nm = row[0];
      if (!Array.isArray(row) || row.length !== 5 || row.some(v => typeof v !== 'string') ||
          typeof nm !== 'string' || !/^[A-Z]{1,12}$/.test(nm) || names.has(nm) || row.slice(1).some(v => !/^[0-9A-F]{3}$/.test(v)))
        throw Error('Each palette needs a unique uppercase name and four RGB stops such as "F80"');
      names.add(nm);
    }
    PALETTES.splice(0, PALETTES.length, ...names);
    stops.splice(0, stops.length, ...rows.map(row => row.slice(1).map(v => parseInt(v, 16))));
  }

  // ---- the arithmetic, as Pix.cpp's (32-bit, wrapping; a division by zero 0; MOD floored)
  const sin8 = (/** @type {number} */ ph) => { const p = ph & 255, h = p & 127; let v = (h * (128 - h)) >> 5; if (v > 127) v = 127; return p < 128 ? v : -v; };
  const isqrt = (/** @type {number} */ v) => { let r = 0; for (let b = 1 << 28; b; b >>= 2) { if (v >= r + b) { v -= r + b; r = (r >> 1) + b; } else r >>= 1; } return r; };
  const angle = (/** @type {number} */ dx, /** @type {number} */ dy) => {
    if (dx === 0 && dy === 0) return 0;
    const ax = Math.abs(dx), ay = Math.abs(dy), oct = ax >= ay ? Math.trunc(32 * ay / ax) : 64 - Math.trunc(32 * ax / ay);
    return (dx >= 0 ? (dy < 0 ? 64 - oct : 64 + oct) : (dy >= 0 ? 192 - oct : 192 + oct)) & 255;
  };
  // Same integer rounding as namedPalette and smoothPalette in Vse88.cpp.
  /** @param {number} id @param {number} seed */
  function palette(id, seed) {
    const row = stops[id - 1], colours = new Uint16Array(256);
    if (id && !row) throw Error('No such video palette');
    if (!row) {
      let state = seed || 1;
      for (const shift of [8, 4, 0]) {
        state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
        for (let i = 0; i < 256; i++) colours[i] = (colours[i] ?? 0) | ((8 + Math.trunc(sin8(i + state) / 16)) << shift);
      }
    } else for (let i = 0; i < 128; i++) {
      const u = i * 2, seg = Math.floor(u / 86), fr = u % 86;
      for (const shift of [8, 4, 0]) {
        const a = ((row[seg] ?? 0) >> shift) & 15, b = ((row[seg + 1] ?? 0) >> shift) & 15;
        colours[i] = (colours[i] ?? 0) | (Math.floor((a * (85 - fr) + b * fr) / 85) << shift);
      }
      colours[255 - i] = colours[i] ?? 0;
    }
    // The display expands each four-bit gun to five bits before RGBA output.
    return Array.from(colours, c => [8, 4, 0].map(shift => {
      const gun = (c >> shift) & 15, wide = (gun << 1) | (gun >> 3);
      return (wide << 3) | (wide >> 2);
    }));
  }
  const hash = (/** @type {number} */ x, /** @type {number} */ y) => {
    let h = (Math.imul(x, 0x9E3779B1) ^ Math.imul((y + 0x7F4A7C15) | 0, 0x85EBCA77)) >>> 0;
    h = (h ^ (h >>> 15)) >>> 0; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h = (h ^ (h >>> 12)) >>> 0;
    return h;
  };
  const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => v < lo ? lo : v > hi ? hi : v;

  /** a program checked, as Pix.cpp's pixVerify: { ok, cost, error } @param {Partial<MicroProg> | null | undefined} p @param {number} [wipes] */
  function verify(p, wipes = 1e9) {
    const fail = (/** @type {string} */ e) => ({ ok: false, cost: 0, error: e });
    if (!p || !Array.isArray(p.px)) return fail('NOT A PICTURE PROGRAM');
    const kind = typeof p.kind === 'string' ? KINDS.indexOf(p.kind) : -1, code = p.px;
    if (p.black != null && (typeof p.black !== 'boolean' || (p.black && kind !== 0))) return fail('ONLY A SOURCE CAN RESERVE BLACK');
    if (kind < 0) return fail('NO SUCH KIND');
    if (!code.length) return fail('NO INSTRUCTIONS');
    if (code.length > MAX) return fail('MORE THAN 64 INSTRUCTIONS');
    if (!(Number.isInteger(p.pal || 0) && (p.pal || 0) >= 0 && (p.pal || 0) <= 8)) return fail('NO SUCH PALETTE');
    for (let i = 0; i < code.length; ++i) {
      const row = code[i], at = 'STEP ' + (i + 1) + ': ';
      if (!Array.isArray(row)) return fail(at + 'NO SUCH INSTRUCTION');
      const [op = -1, d = -1, a = -1, b = -1, imm = 0] = row, spec = OPS[op];
      if (!spec) return fail(at + 'NO SUCH INSTRUCTION');
      if (![d, a, b].every(r => Number.isInteger(r) && r >= 0 && r < REGS)) return fail(at + 'NO SUCH REGISTER');
      if (!Number.isInteger(imm) || imm !== (imm | 0)) return fail(at + 'A NUMBER OUT OF RANGE');
      const k = spec[1];
      if (op === IDX.FIT && (kind !== 2 || d !== 0 || i !== code.length - 1)) return fail(at + 'FIT MUST END A WIPE');
      if (k === 'limit' && (imm < 1 || imm > 1000000)) return fail(at + 'HASHMOD NEEDS A LIMIT OF 1 TO 1000000');
      if (k === 'draw' && (imm < 1 || imm > 8 || kind === 2)) return fail(at + 'ROLL NEEDS DRAW 1 TO 8 ON A SOURCE OR EFFECT');
      if (k === 'in') {
        const inp = INS[imm];
        if (imm < 0 || !inp) return fail(at + 'NO SUCH INPUT');
        if (kind === 2 && !['X', 'Y', 'W', 'H'].includes(inp)) return fail(at + 'A WIPE READS THE PIXEL AND THE PICTURE\'S SIZE ALONE');
      }
      if (k === 's' && (imm < 0 || imm > 31)) return fail(at + 'A SHIFT OF 0 TO 31');
      if (k === 'r' && (imm < 0 || imm >= REGS)) return fail(at + 'NO SUCH REGISTER');
      if (spec[0] === 'BOX2' && (d !== 0 || i !== code.length - 1)) return fail(at + 'CONNECT BOX2 DIRECTLY TO OUT');
      if ((spec[0] === 'READ' || spec[0] === 'BOX2') && kind !== 1) return fail(at + 'ONLY AN EFFECT READS THE PICTURE');
      if (k === 'w' && (imm < 0 || imm >= wipes)) return fail(at + 'NO SUCH WIPE');
    }
    return { ok: true, cost: cost(p), error: '' };
  }
  /** cycles a pixel: four instructions a cycle, rounded up @param {Partial<MicroProg> | null | undefined} p @param {boolean} [detail] */
  // Match Pix.cpp. Track X and Y dependencies through register reuse.
  // Frame, row and column work together reserve one instruction per pixel.
  const schedule = (p, detail = false) => {
    /** @type {{ scope: string, sources: number[] }[]} */ const steps = [];
    const last = detail ? new Int16Array(REGS).fill(-1) : null;
    const reg = new Uint8Array(REGS);
    let hot = 0, setup = 0;
    for (const row of p?.px || []) {
      const [op = 0, d = 0, a = 0, b = 0, k = 0] = row;
      let dep = (reg[a] ?? 0) | (reg[b] ?? 0), count = 2;
      switch (op) {
        case IDX.CONST: count = 0; dep = 0; break;
        case IDX.IN: count = 0; dep = k === 0 ? 1 : k === 1 ? 2 : 0; break;
        case IDX.WIPE: count = 0; dep = 3; break;
        case IDX.SHL: case IDX.SHR: case IDX.SHRU: case IDX.ABS: case IDX.SIN: case IDX.FIT: case IDX.RAMP: case IDX.ROLL: count = 1; dep = reg[a] ?? 0; break;
        case IDX.SEL: count = 3; dep |= reg[k] ?? 0; break;
      }
      if (last) {
        const inputs = count === 3 ? [k, a, b] : [a, b].slice(0, count);
        const sources = [...new Set(inputs.map(r => last[r] ?? -1).filter(i => i >= 0))];
        last[d] = steps.length;
        steps.push({ scope: ['FRAME', 'COL', 'ROW', 'PIXEL'][dep] || 'PIXEL', sources });
      }
      reg[d] = dep;
      if (dep === 3) hot += op === IDX.BOX2 ? 4 : 1;
      else setup = 1;
    }
    return { steps, cost: Math.max(1, Math.ceil((hot + setup) / 4)) };
  };
  /** @param {Partial<MicroProg>} p */
  const cost = p => schedule(p).cost;
  /** the chip's integers: [kind, pal (bit 4 reserves black), n, n x (op, d, a, b, imm)] (S88Vse.prog) @param {Partial<MicroProg>} p */
  const encode = p => {
    const px = p.px || [];
    const out = [typeof p.kind === 'string' ? KINDS.indexOf(p.kind) : -1, (p.pal || 0) | (p.black ? 16 : 0), px.length];
    for (const q of px) out.push(q[0] ?? 0, q[1] ?? 0, q[2] ?? 0, q[3] ?? 0, q[4] || 0);
    return out;
  };

  /**
   * One pixel, as the chip's pixRun. ctx: { t, note, speed, seed, k (8 settings), w, h, src(x, y) (READ: the picture's
   * index there, in range), wipe(id, x, y) (WIPE: the ROM's ramp) }
   * @param {Partial<MicroProg>} p @param {PixCtx} c @param {number} x @param {number} y
   */
  function run(p, c, x, y) {
    const value = raw(p, c, x, y), px = p.px || [];
    if (px[px.length - 1]?.[0] !== IDX.FIT) return value;
    const w = c.w || 320, h = c.h || 200;
    let range = ranges.get(px);
    if (!range || range.w !== w || range.h !== h || range.wipe !== c.wipe) {
      let lo = Infinity, hi = -Infinity;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const n = raw(p, c, i, j);
        lo = Math.min(lo, n); hi = Math.max(hi, n);
      }
      range = { lo, hi, w, h, wipe: c.wipe };
      ranges.set(px, range);
    }
    return range.lo === range.hi ? 0 : Math.trunc((value - range.lo) * 255 / (range.hi - range.lo));
  }
  /** @type {WeakMap<number[][], { lo: number, hi: number, w: number, h: number, wipe: PixCtx['wipe'] }>} */
  const ranges = new WeakMap();
  /** @param {Partial<MicroProg>} p @param {PixCtx} c @param {number} x @param {number} y */
  function raw(p, c, x, y) {
    const R = new Int32Array(REGS), W = c.w || 320, H = c.h || 200;
    for (const q of p.px || []) {
      const op = q[0] ?? -1, spec = OPS[op]; if (!spec) continue;
      const a = R[q[2] ?? 0] ?? 0, b = R[q[3] ?? 0] ?? 0, imm = q[4] || 0;
      let v = 0;
      switch (spec[0]) {
        case 'CONST': v = imm; break;
        case 'IN': {
          const ins = [x, y, (c.t ?? 0) | 0, c.note == null ? -1 : c.note, c.speed == null ? 64 : c.speed, W, H, (c.seed == null ? 1 : c.seed) & 0x7FFFFFFF];
          v = imm >= 8 ? (c.k ? (c.k[imm - 8] ?? 0) | 0 : 0) : (ins[imm] ?? 0);
          break;
        }
        case 'ROLL': {
          let state = ((c.seed ?? 0) >>> 0) || 1;
          for (let i = 0; i < imm; i++) { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; }
          v = a > 0 ? (state >>> 0) % a : 0;
          break;
        }
        case 'AVG': v = Math.trunc((a + b) / 2) | 0; break;
        case 'ADD': v = (a + b) | 0; break;
        case 'SUB': v = (a - b) | 0; break;
        case 'MUL': v = Math.imul(a, b); break;
        case 'MULS': v = Number((BigInt(a) * BigInt(b)) >> 8n) | 0; break;
        case 'DIV': v = b === 0 ? 0 : b === -1 ? (-a) | 0 : Math.trunc(a / b) | 0; break;
        case 'MOD': if (b === 0 || b === -1) v = 0; else { v = a % b; if (v !== 0 && ((v < 0) !== (b < 0))) v += b; } break;
        case 'AND': v = a & b; break;
        case 'OR': v = a | b; break;
        case 'XOR': v = a ^ b; break;
        case 'SHL': v = a << imm; break;
        case 'SHR': v = a >> imm; break;
        case 'SHRU': v = (a >>> imm) | 0; break;
        case 'MIN': v = Math.min(a, b); break;
        case 'MAX': v = Math.max(a, b); break;
        case 'ABS': v = a < 0 ? (-a) | 0 : a; break;
        case 'SIN': v = sin8(a & 255); break;
        case 'DIST': { const dx = clamp(a, -23170, 23170), dy = clamp(b, -23170, 23170); v = isqrt(dx * dx + dy * dy); break; }
        case 'ANGLE': v = angle(clamp(a, -65535, 65535), clamp(b, -65535, 65535)); break;
        case 'HASH': v = hash(a, b) >>> 24; break;
        case 'FIT': return a;
        case 'RAMP': {
          const start = imm & 255, length = ((imm >>> 8) & 255) + 1, rise = imm >> 16;
          v = Math.trunc(clamp(a - start, 0, length) * rise / length) | 0; break;
        }
        case 'HASHMOD': v = hash(a, b) % imm; break;
        case 'HASHLOW': v = hash(a, b) & 255; break;
        case 'LT': v = a < b ? 1 : 0; break;
        case 'SEL': v = R[imm] ? a : b; break;
        case 'READ': v = c.src && a >= 0 && a < W && b >= 0 && b < H ? c.src(a, b) : 0; break;
        case 'BOX2':
          for (let j = 0; j < 4; j++) {
            const sx = a + (j & 1), sy = b + (j >> 1);
            if (c.src && sx >= 0 && sx < W && sy >= 0 && sy < H) v |= (c.src(sx, sy) & 255) << (8 * j);
          }
          break;
        case 'WIPE': v = c.wipe ? c.wipe(imm, x, y) | 0 : 0; break;
      }
      R[q[1] ?? 0] = v;
    }
    return R[0] ?? 0;
  }

  /** the program, one line a step: what each register becomes @param {Partial<MicroProg> | null | undefined} p */
  function listing(p) {
    if (!p || !Array.isArray(p.px)) return [];
    const r = (/** @type {number} */ i) => 'R' + i;
    /** @type {Record<string, string>} */
    const SYM = { ADD: '+', SUB: '-', MUL: 'x', DIV: '/', MOD: 'MOD', AND: 'AND', OR: 'OR', XOR: 'XOR', MIN: 'MIN', MAX: 'MAX', LT: '<' };
    return p.px.map((q, i) => {
      const [op = -1, d = 0, a = 0, b = 0, imm = 0] = q, nm = OPS[op] ? OPS[op][0] : '?';
      let e;
      if (nm === 'CONST') e = String(imm);
      else if (nm === 'IN') e = INS[imm] || '?';
      else if (SYM[nm]) e = r(a) + ' ' + SYM[nm] + ' ' + r(b);
      else if (nm === 'MULS') e = r(a) + ' x ' + r(b) + ' / 256';
      else if (nm === 'SHL' || nm === 'SHR' || nm === 'SHRU') e = r(a) + (nm === 'SHL' ? ' << ' : nm === 'SHR' ? ' >> ' : ' >>> ') + imm;
      else if (nm === 'SEL') e = 'R' + imm + ' ? ' + r(a) + ' : ' + r(b);
      else if (nm === 'ABS' || nm === 'SIN' || nm === 'FIT') e = nm + ' ' + r(a);
      else if (nm === 'RAMP') e = 'RAMP ' + r(a) + ' FROM ' + (imm & 255) + ' FOR ' + (((imm >>> 8) & 255) + 1) + ' BY ' + (imm >> 16);
      else if (nm === 'HASHMOD') e = 'HASH ' + r(a) + ', ' + r(b) + ' MOD ' + imm;
      else if (nm === 'ROLL') e = 'ROLL ' + imm + ', ' + r(a);
      else if (nm === 'WIPE') e = 'WIPE ' + imm;
      else e = nm + ' ' + r(a) + ', ' + r(b);
      return String(i + 1).padStart(2, ' ') + '  ' + r(d) + ' = ' + e;
    });
  }

  // ---- the nodes. Each has one output (v) but OUT; an input not wired takes the param of its name, or 0.
  /** @param {string} i @returns {[string, 'a']} */
  const port = i => [i, 'a'];
  /** @type {(group: string, ins: string[], about: string, params?: [string, number, number, number][]) => MicroNodeType} */
  const N = (group, ins, about, params = []) => ({ group, ins: ins.map(port), outs: group === 'IO' ? [] : [['v', 'a']], params, about });
  const BIG = 1000000;
  /** @type {[string, number, number, number][]} */
  const two = [['a', 0, -BIG, BIG], ['b', 0, -BIG, BIG]];
  /** @type {Record<string, MicroNodeType>} */
  const NODES = {
    OUT: N('IO', ['v'], 'WHAT THE PIXEL BECOMES: A COLOUR (0 TO 255, ROUND THE PALETTE) OR, FOR A WIPE, WHEN IT IS REACHED'),
    X: N('PIXEL', [], 'THE PIXEL\'S COLUMN, 0 AT THE LEFT'),
    Y: N('PIXEL', [], 'THE PIXEL\'S ROW, 0 AT THE TOP'),
    WIDTH: N('PIXEL', [], 'THE PICTURE\'S WIDTH (320, OR 384 WIDE)'),
    HEIGHT: N('PIXEL', [], 'THE PICTURE\'S HEIGHT (200, OR 216 WIDE)'),
    TIME: N('CHANNEL', [], 'THE FRAME PERIODS SINCE THE START (30 A SECOND)'),
    NOTE: N('CHANNEL', [], 'THE CHANNEL\'S LAST NOTE (-1 BEFORE ONE)'),
    SPEED: N('CHANNEL', [], 'THE CHANNEL\'S SPEED (64 IS 1X)'),
    SEED: N('CHANNEL', [], 'THE CHANNEL\'S SEED'),
    SETTING: N('CHANNEL', [], 'ONE OF THE CHANNEL\'S EIGHT SETTINGS ON ITS SOURCE PAGE, 0 TO 255', [['k', 0, 0, 7]]),
    ROLL: N('CHANNEL', ['limit'], 'DRAW 1 TO 8 FROM THE CHANNEL SEED. THE RESULT STAYS BELOW LIMIT', [['limit', 256, 1, BIG], ['draw', 1, 1, 8]]),
    AVG: N('MATHS', ['a', 'b'], 'HALFWAY BETWEEN A AND B, ROUNDED TOWARD ZERO', two),
    NUMBER: N('PIXEL', [], 'A NUMBER', [['v', 1, -BIG, BIG]]),
    ADD: N('MATHS', ['a', 'b'], 'A + B', two), SUB: N('MATHS', ['a', 'b'], 'A - B', two), MULT: N('MATHS', ['a', 'b'], 'A x B', two),
    SCALE: N('MATHS', ['a', 'b'], 'A x B / 256: A SCALED BY B (256 IS 1)', [['a', 0, -BIG, BIG], ['b', 256, -BIG, BIG]]),
    DIV: N('MATHS', ['a', 'b'], 'A / B, WHOLE (0 FOR B 0)', [['a', 0, -BIG, BIG], ['b', 1, -BIG, BIG]]),
    MOD: N('MATHS', ['a', 'b'], 'A MOD B: WHAT IS LEFT, ROUND AND ROUND', [['a', 0, -BIG, BIG], ['b', 256, -BIG, BIG]]),
    MIN: N('MATHS', ['a', 'b'], 'THE SMALLER', two), MAX: N('MATHS', ['a', 'b'], 'THE LARGER', two),
    ABS: N('MATHS', ['a'], 'THE SIZE, NEVER BELOW 0'),
    LESS: N('LOGIC', ['a', 'b'], '1 WHERE A IS BELOW B, ELSE 0', two),
    PICK: N('LOGIC', ['if', 'a', 'b'], 'A WHERE IF IS NOT 0, ELSE B', [['if', 0, -BIG, BIG], ['a', 0, -BIG, BIG], ['b', 0, -BIG, BIG]]),
    AND: N('LOGIC', ['a', 'b'], 'THE BITS IN BOTH', two), OR: N('LOGIC', ['a', 'b'], 'THE BITS IN EITHER', two), XOR: N('LOGIC', ['a', 'b'], 'THE BITS IN ONE: THE MUNCHING SQUARES', two),
    SHIFT: N('LOGIC', ['a'], 'A MOVED N BITS: LEFT FOR N ABOVE 0, RIGHT BELOW', [['n', 1, -31, 31]]),
    SIN: N('SHAPE', ['phase'], 'A SINE, -127 TO 127: 256 A TURN'),
    DIST: N('SHAPE', ['dx', 'dy'], 'HOW FAR: THE SQUARE ROOT OF DX SQUARED AND DY SQUARED'),
    ANGLE: N('SHAPE', ['dx', 'dy'], 'WHICH WAY: 0 TO 255 ROUND, CLOCKWISE FROM UP'),
    RAMP: N('SHAPE', ['a'], 'RISE FROM ZERO BY THE GIVEN AMOUNT OVER A SPAN. HOLD THE END VALUE.',
      [['start', 0, 0, 255], ['span', 16, 1, 256], ['rise', 64, -32768, 32767]]),
    FIT: N('SHAPE', ['a'], 'SPREAD A WIPE FROM 0 TO 255 ACROSS THE PICTURE. CONNECT DIRECTLY TO OUT'),
    HASHMOD: N('SHAPE', ['a', 'b'], 'REPEATABLE NOISE BELOW LIMIT', [...two, ['limit', 256, 1, BIG]]),
    HASHLOW: N('SHAPE', ['a', 'b'], 'THE LOW BYTE OF THE SAME NOISE USED BY HASH', two),
    HASH: N('SHAPE', ['a', 'b'], 'A RANDOM 0 TO 255, THE SAME FOR THE SAME A AND B: NOISE'),
    BOX2: N('PICTURE', ['x', 'y'], 'BLEND FOUR PIXELS STARTING AT X, Y FOR HALF SIZE. CONNECT DIRECTLY TO OUT'),
    READ: N('PICTURE', ['x', 'y'], 'THE CHANNEL\'S PICTURE AT X, Y (0 OFF THE EDGE): A DESIGN THAT READS IT IS AN EFFECT'),
    WIPE: N('PICTURE', [], 'ONE OF THE WIPE ROM\'S PATTERNS: WHEN THE WIPE REACHES THIS PIXEL', [['wipe', 0, 0, 9999]]),
  };
  /** @type {Record<string, number>} */
  const SOURCE_IN = { X: 0, Y: 1, TIME: 2, NOTE: 3, SPEED: 4, WIDTH: 5, HEIGHT: 6, SEED: 7 };
  /** @type {Record<string, string>} */
  const BIN = { AVG: 'AVG', ADD: 'ADD', SUB: 'SUB', MULT: 'MUL', SCALE: 'MULS', DIV: 'DIV', MOD: 'MOD', MIN: 'MIN', MAX: 'MAX', LESS: 'LT', AND: 'AND', OR: 'OR', XOR: 'XOR', DIST: 'DIST', ANGLE: 'ANGLE', HASH: 'HASH', HASHLOW: 'HASHLOW', READ: 'READ' };

  /**
   * A graph compiled: { ok, prog, error, cost }. kind: 'WIPE' for WIPE DESIGN; otherwise an effect (FX) if it READs the
   * picture, else a source (GEN). The program: { pix: 1, kind, pal, px, name }.
   * @param {MicroGraph} graph @param {string} [name] @param {string} [want] @param {PixelTrace} [trace]
   */
  function compile(graph, name, want, trace) {
    const err = (/** @type {string} */ e, /** @type {string | undefined} */ node = undefined) => {
      if (trace && node) trace.node = node;
      return { ok: false, error: e, prog: null, cost: 0 };
    };
    if (!graph || !Array.isArray(graph.nodes)) return err('There is no graph');
    /** @type {Map<string, MicroNode>} */ const nodes = new Map();
    for (const n of graph.nodes) {
      if (!n || !NODES[n.type]) return err('A node of no known type: ' + (n && n.type));
      if (nodes.has(n.id)) return err('Two nodes called ' + n.id);
      nodes.set(n.id, n);
    }
    const outs = graph.nodes.filter(n => n.type === 'OUT'), out = outs[0];
    if (outs.length !== 1 || !out) return err(outs.length ? 'One OUT at most' : 'There is no OUT', outs[1]?.id);
    /** @type {Map<string, MicroNode>} */ const feeds = new Map(); // 'id:i' -> the node feeding that input
    for (const w of graph.wires || []) {
      const a = nodes.get(w.from), b = nodes.get(w.to);
      if (!a || !b) {
        if (!trace || !b) return err('A cable to nowhere');
        const guess = window.S88Spl.nearby(w.from, [...nodes.keys()]);
        return err(b.id + '.' + w.in + ' reads missing node "' + w.from + '".' + (guess ? ' Try "' + guess + '".' : ''), b.id);
      }
      const da = NODES[a.type], db = NODES[b.type];
      if (!da || !db) return err('A cable to no socket', b.id);
      const i = typeof w.in === 'number' ? w.in : db.ins.findIndex(q => q[0] === w.in);
      const inp = db.ins[i];
      if (i < 0 || !inp || !da.outs.length) return err('A cable to no socket', b.id);
      if (feeds.has(b.id + ':' + i)) return err('Two cables into ' + b.type + "'s " + inp[0]);
      feeds.set(b.id + ':' + i, a);
    }
    // the order: what OUT needs, each before what reads it; a loop is refused (a pixel has no past)
    /** @type {MicroNode[]} */ const order = [];
    /** @type {Map<string, number>} */ const state = new Map();
    const visit = (/** @type {MicroNode} */ n) => {
      if (state.get(n.id) === 2) return;
      if (state.get(n.id) === 1) {
        if (trace) trace.node = n.id;
        throw new Error('A loop: a pixel cannot read what it becomes');
      }
      state.set(n.id, 1);
      (NODES[n.type]?.ins || []).forEach((_, i) => { const f = feeds.get(n.id + ':' + i); if (f) visit(f); });
      state.set(n.id, 2); order.push(n);
    };
    try { visit(out); } catch (e) { return err(e instanceof Error ? e.message : String(e)); }
    const fit = order.find(n => n.type === 'FIT' && (want !== 'WIPE' || feeds.get(out.id + ':0') !== n));
    if (fit) return err('Connect FIT directly to a WIPE output', fit.id);
    const reads = order.some(n => n.type === 'READ' || n.type === 'BOX2');
    const box = order.find(n => n.type === 'BOX2' && feeds.get(out.id + ':0') !== n);
    if (box) return err('Connect BOX2 directly to OUT', box.id);
    const kind = want === 'WIPE' ? 'WIPE' : reads ? 'FX' : 'GEN';
    if (kind === 'WIPE') {
      const bad = order.find(n => ['TIME', 'NOTE', 'SPEED', 'SEED', 'SETTING', 'ROLL', 'READ', 'BOX2'].includes(n.type));
      if (bad) return err('A WIPE is drawn once: it reads no ' + bad.type, bad.id);
    }
    // registers: one a node's value, given back once the last node to read it has; R0 the last
    const P = (/** @type {MicroNode} */ n, /** @type {string} */ nm) => { const d = NODES[n.type]?.params.find(q => q[0] === nm); const v = n.p && n.p[nm] != null ? +n.p[nm] : d ? d[1] : 0; return Math.round(d ? clamp(v, d[2], d[3]) : v); };
    /** @type {Map<string, number>} */ const uses = new Map();
    for (const n of order) (NODES[n.type]?.ins || []).forEach((_, i) => { const f = feeds.get(n.id + ':' + i); if (f) uses.set(f.id, (uses.get(f.id) || 0) + 1); });
    /** @type {number[][]} */ const px = [];
    const free = Array.from({ length: REGS - 1 }, (_, i) => REGS - 1 - i); // (R1..R15; R0 for the end)
    /** @type {Map<string, number>} */ const regOf = new Map();
    const take = () => { const r = free.pop(); if (r == null) throw new Error('Too many values at once: 15 at most'); return r; };
    const emit = (/** @type {string} */ op, /** @type {number} */ d, a = 0, b = 0, imm = 0) => {
      if (px.length >= MAX) {
        if (!trace) throw new Error('More than 64 steps');
        const problem = trace.node + ' needs step ' + (MAX + 1) + ' of ' + MAX + '. ';
        // Each unwired, nonzero input costs a CONST. A reachable fixed
        // NUMBER with that value can supply it without another instruction.
        const fixed = new Map(order.filter(n => n.type === 'NUMBER' && !n.slider).map(n => [P(n, 'v'), n.id]));
        for (const n of order) {
          for (const [i, [key]] of (NODES[n.type]?.ins || []).entries()) {
            if (feeds.has(n.id + ':' + i)) continue;
            const value = P(n, key), other = fixed.get(value);
            if (!value || !other) continue;
            trace.node = n.id;
            throw new Error(problem + 'Use "' + other + '" for ' + n.id + '.' + key + ' instead of ' + value + '.');
          }
        }
        throw new Error(problem + 'Try sharing a NUMBER node.');
      }
      if (trace) trace.steps.push(trace.node);
      const idx = IDX[op]; if (idx === undefined) throw new Error('NO SUCH INSTRUCTION');
      px.push([idx, d, a, b, imm | 0]);
    };
    try {
      for (const n of order) {
        if (trace) trace.node = n.id;
        const T = n.type, nt = NODES[T]; if (!nt) continue;
        /** @type {number[]} */ const temps = [];
        // an input: the register of what feeds it, or its param as a number now
        const input = (/** @type {number} */ i) => {
          const f = feeds.get(n.id + ':' + i);
          if (f) return regOf.get(f.id) ?? 0;
          const literal = P(n, nt.ins[i]?.[0] || '');
          // R0 starts at zero and is only written by the final instruction.
          if (literal === 0 && T !== 'OUT') return 0;
          const r = take(); temps.push(r); emit('CONST', r, 0, 0, literal); return r;
        };
        const ins = nt.ins.map((_, i) => input(i));
        // what this node read is given back when nothing else will read it
        const release = () => {
          temps.forEach(r => free.push(r));
          nt.ins.forEach((_, i) => { const f = feeds.get(n.id + ':' + i); if (!f) return; const u = (uses.get(f.id) ?? 1) - 1; uses.set(f.id, u); const fr = regOf.get(f.id); if (!u && fr !== undefined) free.push(fr); });
        };
        const in0 = ins[0] ?? 0, in1 = ins[1] ?? 0, in2 = ins[2] ?? 0;
        if (T === 'BOX2') { emit('BOX2', 0, in0, in1); break; }
        // The last producer feeds OUT and has no later readers. Write R0
        // directly instead of spending another instruction copying the value.
        if (T === 'OUT') { const last = px[px.length - 1]; if (last) last[1] = 0; break; }
        let d = 0;
        const srcIn = SOURCE_IN[T], binOp = BIN[T];
        if (srcIn != null) { d = take(); emit('IN', d, 0, 0, srcIn); }
        else if (T === 'SETTING') { d = take(); emit('IN', d, 0, 0, 8 + P(n, 'k')); }
        else if (T === 'NUMBER') { d = take(); emit('CONST', d, 0, 0, P(n, 'v')); }
        else if (T === 'WIPE') { d = take(); emit('WIPE', d, 0, 0, P(n, 'wipe')); }
        else {
          release(); d = take(); // (an input's register may be the answer's: each step reads before it writes)
          if (binOp) emit(binOp, d, in0, in1);
          else if (T === 'RAMP') emit('RAMP', d, in0, 0, P(n, 'start') | ((P(n, 'span') - 1) << 8) | (P(n, 'rise') << 16));
          else if (T === 'HASHMOD') emit('HASHMOD', d, in0, in1, P(n, 'limit'));
          else if (T === 'ROLL') emit('ROLL', d, in0, 0, P(n, 'draw'));
          else if (T === 'ABS' || T === 'SIN' || T === 'FIT') emit(T, d, in0);
          else if (T === 'PICK') emit('SEL', d, in1, in2, in0);
          else if (T === 'SHIFT') { const k = P(n, 'n'); emit(k >= 0 ? 'SHL' : 'SHR', d, in0, 0, Math.abs(k)); }
          regOf.set(n.id, d);
          if (!uses.get(n.id)) free.push(d);
          continue;
        }
        release(); regOf.set(n.id, d);
        if (!uses.get(n.id)) free.push(d);
      }
    } catch (e) { return err(e instanceof Error ? e.message : String(e)); }
    /** @type {PixProg} */
    const prog = { pix: 1, name: String(name || 'PICTURE').toUpperCase().slice(0, 24), kind, ...(graph.black ? { black: true } : {}), pal: clamp(Math.round(+(graph.pal || 0)), 0, 8), px };
    const v = verify(prog);
    if (!v.ok) return { ok: false, error: v.error, prog, cost: 0 };
    return { ok: true, error: '', prog, cost: v.cost };
  }

  // A pixel row names one node. Numbers set parameters, names connect sockets.
  /** @param {object} a @param {PixelTrace} [trace] @returns {MicroGraph} */
  function patch(a, trace) {
    const name = Reflect.get(a, 'name'), nodes = Reflect.get(a, 'nodes'), rawKnobs = Reflect.get(a, 'knobs'), knobs = rawKnobs === undefined ? [] : rawKnobs;
    const rawPal = Reflect.get(a, 'palette'), black = Reflect.get(a, 'black'), wipe = Reflect.get(a, 'wipe');
    const palette = typeof rawPal === 'string' ? PALETTES.indexOf(rawPal.toUpperCase()) : rawPal === undefined ? 0 : rawPal;
    if (typeof name !== 'string' || !name.trim() || name.length > 24 || name === '__proto__') throw Error('Give the picture a name up to 24 characters');
    if (!Array.isArray(nodes) || !nodes.length) throw Error('Give the picture 1 to 64 nodes');
    if (nodes.length > MAX) {
      if (trace) trace.row = MAX;
      throw Error('The picture has ' + nodes.length + ' nodes. Keep at most ' + MAX + ', including OUT.');
    }
    if (!Array.isArray(knobs) || knobs.length > 8 || knobs.some(k => typeof k !== 'string' || !k.trim() || k.length > 16)) throw Error('Use up to eight short knob names');
    if (black != null && typeof black !== 'boolean') throw Error('Use black=true to reserve colour zero');
    if (typeof palette !== 'number' || !Number.isInteger(palette) || palette < 0 || palette > 8) throw Error('Choose a palette from 0 to 8 or ' + PALETTES.join(', '));
    /** @type {MicroGraph} */
    const graph = { pal: palette, ...(black ? { black: true } : {}), knobs: Array.from({ length: 8 }, (_, i) => String(knobs[i] || 'K' + (i + 1))), nodes: [], wires: [] };
    const ids = new Set();
    let sliders = 0;
    for (const [i, row] of nodes.entries()) {
      if (trace) trace.row = i;
      if (!Array.isArray(row) || row.length < 4 || row.length > 6) throw Error('Expected [name, type, x, y, settings, slider]');
      const id = row[0], type = row[1], x = row[2], y = row[3], settings = row[4] === undefined ? {} : row[4];
      if (typeof id !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_]{0,23}$/.test(id)) throw Error('Use a short node name starting with a letter');
      if (ids.has(id)) throw Error('Two nodes called "' + id + '". Rename this one.');
      ids.add(id);
      const def = typeof type === 'string' && Object.hasOwn(NODES, type) ? NODES[type] : undefined;
      if (!def || typeof type !== 'string') {
        const guess = trace && typeof type === 'string' && window.S88Spl.nearby(type, Object.keys(NODES));
        throw Error('Unknown pixel node at ' + id + '.' + (guess ? ' Try "' + guess + '".' : ''));
      }
      if (typeof x !== 'number' || typeof y !== 'number' || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x > 2000 || y < 0 || y > 2000) throw Error('Check the position of ' + id);
      if (!settings || typeof settings !== 'object' || Array.isArray(settings)) throw Error('Expected settings for ' + id);
      /** @type {Record<string, number>} */ const p = {};
      for (const [key, v] of Object.entries(settings)) {
        if (typeof v === 'string' && def.ins.some(s => s[0] === key)) {
          graph.wires.push({ from: v, out: 'v', to: id, in: key });
        } else {
          const param = def.params.find(s => s[0] === key);
          if (!param) {
            const keys = [...def.ins, ...def.params].map(port => port[0]);
            const guess = trace && window.S88Spl.nearby(key, keys);
            throw Error(id + ' has no "' + key + '".' + (guess ? ' Try "' + guess + '".' : keys.length ? ' Use ' + [...new Set(keys)].join(', ') + '.' : ''));
          }
          if (typeof v !== 'number' || !Number.isInteger(v) || v < param[2] || v > param[3]) throw Error(id + '.' + key + ' needs a whole number from ' + param[2] + ' to ' + param[3] + '.');
          p[key] = v;
        }
      }
      const rawSlider = row[5];
      /** @type {[string, number, number] | undefined} */ let slider;
      if (row.length === 6) {
        if (!wipe || type !== 'NUMBER' || ++sliders > 3 || !Array.isArray(rawSlider) || rawSlider.length !== 3)
          throw Error('Give up to three wipe NUMBER nodes a slider [label, low, high]');
        const label = rawSlider[0], lo = rawSlider[1], hi = rawSlider[2], pv = p.v;
        if (typeof label !== 'string' || !label.trim() || label.length > 12 ||
            typeof lo !== 'number' || typeof hi !== 'number' || !Number.isInteger(lo) || !Number.isInteger(hi) || lo < -BIG || hi > BIG ||
            lo >= hi || pv === undefined || pv < lo || pv > hi) throw Error('Check the slider for ' + id);
        slider = [label, lo, hi];
      }
      graph.nodes.push({ id, type, x, y, p, ...(slider ? { slider } : {}) });
    }
    if (trace) trace.row = -1;
    const result = compile(graph, name, wipe ? 'WIPE' : undefined, trace);
    if (!result.ok) throw Error(result.error);
    if (trace?.hints && result.prog) {
      const hints = trace.hints;
      const { px } = result.prog, { steps } = schedule(result.prog, true);
      const last = new Map(trace.steps.map((nm, i) => [nm, i]));
      const budget = px.length + '/' + MAX + ' steps  ' + result.cost + ' cyc/px';
      graph.nodes.forEach((n, i) => {
        const j = last.get(n.id) ?? -1, opRow = px[j], step = steps[j];
        hints.set(i, n.type === 'OUT' ? 'OUT  ' + budget : j < 0 || !opRow || !step ? n.id + ' does not feed OUT' :
          n.id + '  ' + (j + 1) + ' ' + (OPS[opRow[0] ?? -1]?.[0] || '?') + '  ' + step.scope + '  ' + budget);
      });
    }
    return graph;
  }

  // Preview and indexing never evaluate script expressions.
  /** @param {unknown} e @returns {PixLitValue} */
  function literal(e) {
    if (!e || typeof e !== 'object') throw Error('Use literal values in a pixel preview');
    const k = Reflect.get(e, 'k');
    if (k === 'lit') {
      const v = Reflect.get(e, 'v');
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || v === null || v === undefined) return v;
      throw Error('Use literal values in a pixel preview');
    }
    if (k === 'neg') {
      const a = Reflect.get(e, 'a');
      if (a && typeof a === 'object' && Reflect.get(a, 'k') === 'lit') {
        const av = Reflect.get(a, 'v');
        if (typeof av === 'number') return -av;
      }
    }
    if (k === 'list') {
      const items = Reflect.get(e, 'items');
      if (Array.isArray(items)) return items.map(literal);
    }
    if (k === 'map') {
      const kv = Reflect.get(e, 'kv');
      if (Array.isArray(kv)) {
        /** @type {PixLitMap} */ const out = {};
        for (const pair of kv) if (Array.isArray(pair)) out[String(pair[0])] = literal(pair[1]);
        return out;
      }
    }
    throw Error('Use literal values in a pixel preview');
  }
  /** @param {object} args @returns {PixLitMap} */
  const literalArgs = args => {
    /** @type {PixLitMap} */ const out = {};
    for (const [k, v] of Object.entries(args)) out[k] = literal(v);
    return out;
  };

  /** @param {MicroProg} p @returns {Record<number, number>} */
  function starts(p) {
    /** @type {Record<number, number>} */ const values = {};
    if (p.kind === 'GEN') for (const q of p.px || []) {
      const k = (q[4] ?? 0) - 8, start = p.graph?.controls?.[k]?.start;
      if (q[0] === IDX.IN && k >= 0 && k < 8 && start != null && Number.isInteger(start) && start >= 0 && start <= 255) values[k] = start;
    }
    return values;
  }

  // Associate compiler order with physical SPL rows, including forward
  // references. Leave expressions and generated graphs to the runtime.
  /** @param {ReturnType<S88SplApi['parse']>} parsed @param {Map<number, string>} [hints] */
  function inspectPictures(parsed, hints) {
    for (const cmd of parsed.prog || []) {
      if (cmd.id !== 'design.pixel') continue;
      /** @type {PixLitMap} */ let args;
      try { args = literalArgs(cmd.args); } catch { continue; }
      const rawNodes = cmd.args && typeof cmd.args === 'object' ? Reflect.get(cmd.args, 'nodes') : null;
      const rows = rawNodes && typeof rawNodes === 'object' && Array.isArray(Reflect.get(rawNodes, 'items')) ? Reflect.get(rawNodes, 'items') : [];
      /** @type {PixelTrace} */
      const trace = { node: '', row: -1, steps: [], hints: hints ? new Map() : undefined };
      try { patch(args, trace); }
      catch (e) {
        const list = Array.isArray(args.nodes) ? args.nodes : [];
        const i = trace.node ? list.findIndex(row => Array.isArray(row) && row[0] === trace.node) : trace.row;
        const rowAt = rows[i], rowLine = rowAt && typeof rowAt === 'object' ? Reflect.get(rowAt, 'line') : 0;
        return { line: (typeof rowLine === 'number' && rowLine) || cmd.line, error: e instanceof Error ? e.message : String(e) };
      }
      if (hints && trace.hints) for (const [i, hint] of trace.hints) {
        const rowAt = rows[i], rowLine = rowAt && typeof rowAt === 'object' ? Reflect.get(rowAt, 'line') : 0;
        const line = (typeof rowLine === 'number' && rowLine) || cmd.line;
        // No single node owns a compact line with several declarations.
        hints.set(line, hints.has(line) ? '' : hint);
      }
    }
    return null;
  }

  // Filled by micro-pictures.js from the editable graphs in ui/spl/pictures.
  /** @type {S88PixApi['GEN_OWN']} */
  const GEN_OWN = {};
  /** @type {S88PixApi['FX_OWN']} */
  const FX_OWN = {};
  /** @type {S88PixApi['WIPE_OWN']} */
  const WIPE_OWN = {};

  // A ROM wipe is data, not a script (ui/wipes/NN-name.json): its title, about, family, tile names, the graph's nodes
  // and, for a family, the NUMBER nodes' variants ({"origin": [4, 0, 1, 2, 3]}: the first value the node's own). The
  // variants form a product in node order, the last changing fastest; each is a wipe of its own, named by its tile.
  // wipeScripts makes each the script Script edits and the catalogue compiles: the graph with the four commands that
  // put it on a channel.
  /** @param {{ title: string, about: string, family?: string, name: string, tiles?: string[], variants?: Record<string, number[]>, nodes: unknown[][] }} w */
  function wipeScripts(w) {
    /** @type {unknown[][]} */
    const nodes = (w.nodes || []).map(n => { const c = JSON.parse(JSON.stringify(n)); return Array.isArray(c) ? c : []; });
    let variants = [nodes];
    for (const [id, values] of Object.entries(w.variants || {})) {
      const at = nodes.findIndex(n => n[0] === id), node = nodes[at];
      if (at < 0 || !node || node[1] !== 'NUMBER') throw Error('Give variants to a NUMBER node: ' + id);
      const rawP = node[4], pObj = rawP && typeof rawP === 'object' ? rawP : {};
      if (!values.length || new Set(values).size !== values.length || values[0] !== Reflect.get(pObj, 'v') ||
          values.some(v => !Number.isInteger(v) || Math.abs(v) > BIG))
        throw Error('List distinct integer variants starting with the NUMBER value');
      if (variants.length * values.length > 128) throw Error('A family holds at most 128 variants');
      variants = variants.flatMap(base => values.map(v => { const copy = base.slice(); copy[at] = [...node.slice(0, 4), { ...pObj, v }, ...node.slice(5)]; return copy; }));
    }
    const tiles = w.tiles || [];
    // one node a line, spaced as written by hand
    const line = (/** @type {unknown[]} */ n) => '  ' + JSON.stringify(n).replace(/("(?:[^"\\]|\\.)*")|([,:])/g, (_m, str, p) => str || p + ' ');
    return variants.map((ns, i) => {
      const label = variants.length > 1 && tiles[i] ? tiles[i] : '';
      return ['# @title ' + (label || w.title), '# @about ' + w.about, '', 'design.tool value=4',
        'design.pixel name=' + JSON.stringify(label || w.name) + ' wipe=true nodes=[', ns.map(line).join(',\n'), ']', 'vid.sel layer=0', 'design.use', ''].join('\n');
    });
  }
  // A backdrop is data (ui/backdrops/NN-name.json: name, icon, about, preset?, gen, speed, knobs, seed?); Script
  // shows it as the one command that makes the scene
  /** @param {{ name: string, about?: string, gen: string, speed: number, knobs: number[], seed?: number }} d */
  function backdropScript(d) {
    return (d.about ? '# @about ' + d.about + '\n\n' : '') + 'vid.backdrop name=' + JSON.stringify(d.name) + ' generator=' + JSON.stringify(d.gen) + ' speed=' + Number(d.speed) +
      ' knobs=[' + d.knobs.map(Number).join(', ') + ']' + (d.seed != null ? ' seed=' + Number(d.seed) : '') + '\n';
  }
  // The Script command and the catalogue accept the same VSE register values.
  /** @param {object} a */
  function backdropError(a) {
    if (Object.keys(a).some(k => !['name', 'gen', 'speed', 'knobs', 'seed'].includes(k))) return 'Use name, gen, speed, knobs and optional seed';
    const name = Reflect.get(a, 'name'), gen = Reflect.get(a, 'gen');
    if (typeof name !== 'string' || !name.trim() || name.trim().toUpperCase().length > 24 || /[\r\n]/.test(name))
      return 'Give the scene a name of up to 24 characters';
    if (typeof gen !== 'string' || !['BARS', 'PLASMA', 'CYCLE', 'TUNNEL', 'STARS', 'NOISE', 'CUBE', 'GRID', 'SWOOP', 'GLOBE', 'FLARE', 'LASER'].includes(gen))
      return 'Choose a built-in picture generator such as GLOBE';
    return registerError(a);
  }
  /** @param {object} a */
  function registerError(a) {
    const seed = Reflect.get(a, 'seed'), speed = Reflect.get(a, 'speed'), knobs = Reflect.get(a, 'knobs');
    if (seed !== undefined && (typeof seed !== 'number' || !Number.isInteger(seed) || seed < 1 || seed > 9999)) return 'Choose a seed from 1 to 9999';
    const byte = (/** @type {unknown} */ v) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 255;
    if (!byte(speed)) return 'Set speed to an integer from 0 to 255';
    if (!Array.isArray(knobs) || knobs.length > 8 || !knobs.every(byte)) return 'Supply up to eight knob values from 0 to 255';
    return '';
  }

  window.S88Pix = { inspectPictures, loadPalettes, palette, backdropError, registerError, starts, wipeScripts, backdropScript, OPS, INS, KINDS, REGS, MAX, PALETTES, NODES, verify, cost, schedule, encode, run, listing, compile, patch, literalArgs, WIPE_OWN, FX_OWN, GEN_OWN };
})();
