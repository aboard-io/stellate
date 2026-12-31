// S88Note: MANGLER DESIGN's note microcode in the core (docs/STELLATE88.md 49, MANGLER DESIGN): its instructions (src/stellate88/Model.h
// and Mangles.h, in the same order: tests/micro.test.mjs holds the two together), the verifier (as Mangles.cpp's
// noteVerify), an interpreter (a note as the engine runs it: DESIGN's preview and the tests), and the compiler from a
// graph of nodes (MANGLER DESIGN's patch) to a program. No notes played here: a graph in, a program (data) out.
'use strict';
(function () {
  // name, what imm is ('-' none, 'n' a number, 'in' an input, 's' a shift, 'r' a register)
  /** @type {[string, string][]} */
  const OPS = [
    ['CONST', 'n'], ['IN', 'in'], ['ADD', '-'], ['SUB', '-'], ['MUL', '-'], ['DIV', '-'], ['MOD', '-'], ['AND', '-'], ['OR', '-'], ['XOR', '-'],
    ['SHL', 's'], ['SHR', 's'], ['MIN', '-'], ['MAX', '-'], ['ABS', '-'], ['LT', '-'], ['EQ', '-'], ['SEL', 'r'], ['HASH', '-'], ['SNAP', '-'],
    ['DEG', '-'], ['TONE', '-'], ['EMIT', '-'], ['DIGIT', '-'], ['FADE', '-'], ['SEMIS', '-']];
  /** @type {Record<string, number>} */
  const IDX = Object.fromEntries(OPS.map((o, i) => [o[0], i]));
  const INS = ['NOTE', 'VEL', 'START', 'LEN', 'INDEX', 'COUNT', 'BAR', 'STEPS', 'ROOT', 'ACCENT', 'K1', 'K2', 'K3', 'K4', 'COPY', 'OCTAVE'];
  const KINDS = ['REW', 'GEN'];
  const REGS = 16, MAX = 48, COPIES = 32; // (a pass at most MAX steps; a note at most COPIES passes, so 1,536 steps)

  // ---- the engine's helpers, as Mangles.cpp's
  const pmod = (/** @type {number} */ a, /** @type {number} */ b) => { const r = a % b; return r < 0 ? r + b : r; };
  const floorDiv = (/** @type {number} */ a, /** @type {number} */ b) => a >= 0 ? Math.trunc(a / b) : -Math.trunc((-a + b - 1) / b);
  const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => v < lo ? lo : v > hi ? hi : v;
  /** Mangles.h's hash32 */
  const hash32 = (/** @type {number} */ a, b = 0, c = 0, d = 0) => {
    let h = (Math.imul(a, 0x9E3779B1) ^ Math.imul((b + 0x7F4A7C15) | 0, 0x85EBCA77)) >>> 0;
    h = (h ^ (h >>> 15)) >>> 0; h = Math.imul(h, 0xC2B2AE3D) >>> 0; h = (h ^ ((Math.imul(c, 0x27D4EB2F) + (h >>> 13)) >>> 0)) >>> 0;
    h = Math.imul(h, 0x165667B1) >>> 0; h = (h ^ ((Math.imul(d, 0x9E3779B1) + (h >>> 16)) >>> 0)) >>> 0; h = Math.imul(h, 0x85EBCA77) >>> 0; h = (h ^ (h >>> 13)) >>> 0;
    return h;
  };
  /** the scale: steps in keys, per keys to the octave */
  const scaleOf = (/** @type {number} */ key, /** @type {number[]} */ sc, per = 12) => {
    const L = sc.length;
    if (!L) return { snap: (/** @type {number} */ n) => n, shift: (/** @type {number} */ n, /** @type {number} */ d) => n + d };
    const inS = (/** @type {number} */ n) => sc.includes(pmod(n - key, per));
    /** @param {number} n @returns {[number, number]} */
    const degOf = n => { const rel = n - key, oct = floorDiv(rel, per), pc = rel - oct * per; let k = 0; for (let i = 0; i < L; ++i) if ((sc[i] ?? 0) <= pc) k = i; return [oct * L + k, pc - (sc[k] ?? 0)]; };
    const note = (/** @type {number} */ g) => { const oct = floorDiv(g, L); return key + oct * per + (sc[g - oct * L] ?? 0); };
    return {
      snap: (/** @type {number} */ n) => { for (let d = 0; d < per; ++d) { if (inS(n - d)) return n - d; if (inS(n + d)) return n + d; } return n; },
      shift: (/** @type {number} */ n, /** @type {number} */ d) => { const [g, rem] = degOf(n); return note(g + d) + rem; },
    };
  };

  /** a program checked, as Mangles.cpp's noteVerify: { ok, error } */
  function verify(/** @type {Partial<MicroProg> | null | undefined} */ p) {
    const fail = (/** @type {string} */ e) => ({ ok: false, error: e });
    if (!p || !Array.isArray(p.nm)) return fail('NOT A MANGLE PROGRAM');
    if (typeof p.kind !== 'string' || !KINDS.includes(p.kind)) return fail('NO SUCH KIND');
    if (!p.nm.length) return fail('NO INSTRUCTIONS');
    if (p.nm.length > MAX) return fail('MORE THAN ' + MAX + ' INSTRUCTIONS');
    for (let i = 0; i < p.nm.length; ++i) {
      const row = p.nm[i], at = 'STEP ' + (i + 1) + ': ';
      if (!Array.isArray(row)) return fail(at + 'NO SUCH INSTRUCTION');
      const [op = -1, d = -1, a = -1, b = -1, imm = 0] = row, spec = OPS[op];
      if (!spec) return fail(at + 'NO SUCH INSTRUCTION');
      if (![d, a, b].every(r => Number.isInteger(r) && r >= 0 && r <= REGS) || d === REGS || a === REGS || (b === REGS && spec[1] !== '-')) return fail(at + 'NO SUCH REGISTER'); // (b R16: the number, imm)
      if (!Number.isInteger(imm) || imm !== (imm | 0)) return fail(at + 'A NUMBER OUT OF RANGE');
      const k = spec[1];
      if (k === 'in' && (imm < 0 || imm >= INS.length)) return fail(at + 'NO SUCH INPUT');
      if (k === 's' && (imm < 0 || imm > 31)) return fail(at + 'A SHIFT OF 0 TO 31');
      if (k === 'r' && (imm < 0 || imm >= REGS)) return fail(at + 'NO SUCH REGISTER');
    }
    return { ok: true, error: '' };
  }

  /**
   * One run, as the engine's noteRun. inp: the inputs, INS's order; salt: the dice's; key, scale (keys above the
   * key); chord { root, tones } (tones above the root, the first 0). inp[14] (COPY) says which pass this is. Returns
   * [note, velocity, shift, length, more]: more 1 where an EMIT ended the pass (another copy of the note follows).
   * @param {Partial<MicroProg>} p @param {number[]} inp @param {number} salt @param {number} key @param {number[]} scale
   * @param {{ root: number, tones: number[] }} chord @param {S88OctaveOf | null} [octave]
   */
  function run(p, inp, salt, key, scale, chord, octave = null) {
    const R = new Int32Array(REGS), gen = p.kind === 'GEN', per = octave?.per || 12, sc = scaleOf(key, scale, per);
    if (gen) { R[0] = -1; R[1] = 100; R[2] = 0; R[3] = 12; } else { R[0] = inp[0] ?? 0; R[1] = inp[1] ?? 0; R[2] = 0; R[3] = inp[3] ?? 0; }
    const tones = chord && chord.tones && chord.tones.length ? chord.tones : [0], root = chord ? chord.root | 0 : 0, copy = (inp[14] ?? 0) | 0;
    for (const q of p.nm || []) {
      const spec = OPS[q[0] ?? -1]; if (!spec) continue;
      const imm = q[4] || 0, a = R[q[2] ?? 0] ?? 0, b = q[3] === REGS ? imm : (R[q[3] ?? 0] ?? 0);
      let v = 0;
      switch (spec[0]) {
        case 'CONST': v = imm; break;
        case 'IN': v = INS[imm] === 'OCTAVE' ? per : (inp[imm] ?? 0) | 0; break;
        case 'ADD': v = (a + b) | 0; break;
        case 'SUB': v = (a - b) | 0; break;
        case 'MUL': v = Math.imul(a, b); break;
        case 'DIV': v = b === 0 ? 0 : b === -1 ? (-a) | 0 : Math.trunc(a / b) | 0; break;
        case 'MOD': if (b === 0 || b === -1) v = 0; else { v = a % b; if (v !== 0 && ((v < 0) !== (b < 0))) v += b; } break;
        case 'AND': v = a & b; break;
        case 'OR': v = a | b; break;
        case 'XOR': v = a ^ b; break;
        case 'SHL': v = a << imm; break;
        case 'SHR': v = a >> imm; break;
        case 'MIN': v = Math.min(a, b); break;
        case 'MAX': v = Math.max(a, b); break;
        case 'ABS': v = a < 0 ? (-a) | 0 : a; break;
        case 'LT': v = a < b ? 1 : 0; break;
        case 'EQ': v = a === b ? 1 : 0; break;
        case 'SEL': v = R[imm] ? a : b; break;
        case 'HASH': v = hash32(salt >>> 0, a >>> 0, b >>> 0) % 100; break;
        case 'SEMIS': v = a + (octave && per !== 12 ? octave.over(clamp(a, -128, 255), clamp(b, -256, 256)) : b); break;
        case 'SNAP': v = sc.snap(clamp(a, -128, 255)); break;
        case 'DEG': v = sc.shift(clamp(a, -128, 255), clamp(b, -64, 64)); break;
        case 'TONE': {
          const n = tones.length, k = clamp(b, -64, 64), o = floorDiv(k, n), i = k - o * n, a0 = clamp(a, -128, 255), pc = pmod(root + (tones[i] ?? 0), per);
          v = a0 + pmod(pc - a0, per) + per * o; break;
        }
        case 'EMIT': if (copy + 1 < Math.min(a, COPIES)) return [R[0] ?? 0, R[1] ?? 0, R[2] ?? 0, R[3] ?? 0, 1]; continue; // (writes nothing)
        case 'DIGIT': { let x = Math.abs(a); for (let k = clamp(b, 0, 9); k > 0; --k) x = Math.floor(x / 10); v = x % 10; break; }
        case 'FADE': v = fade(a, b); break;
      }
      R[q[1] ?? 0] = v;
    }
    return [R[0] ?? 0, R[1] ?? 0, R[2] ?? 0, R[3] ?? 0, 0];
  }
  /** FADE: 1000 softened by a% b times over (a 0..100, b 0..64), in whole steps as the engine's: 1000 none */
  function fade(/** @type {number} */ a, /** @type {number} */ b) {
    const q = 100 - clamp(a, 0, 100), n = clamp(b, 0, 64);
    let f = 65536;
    for (let i = 0; i < n && f; ++i) f = Math.floor((f * q + 50) / 100);
    return Math.floor((f * 1000 + 32768) / 65536);
  }
  /**
   * Every note one note becomes: the program run once a copy (COPY 0, 1, ...) while an EMIT asks for another, COPIES at
   * most. inp as run's (its COPY ignored). Returns [[note, velocity, shift, length, copy]], notes or not.
   * @param {Partial<MicroProg>} p @param {number[]} inp @param {number} salt @param {number} key @param {number[]} scale
   * @param {{ root: number, tones: number[] }} chord @param {S88OctaveOf | null} [octave]
   */
  function notes(p, inp, salt, key, scale, chord, octave = null) {
    /** @type {number[][]} */ const out = []; const i = inp.slice(0, 14);
    for (let c = 0; c < COPIES; ++c) { i[14] = c; const r = run(p, i, salt, key, scale, chord, octave); out.push([r[0] ?? 0, r[1] ?? 0, r[2] ?? 0, r[3] ?? 0, c]); if (!r[4]) break; }
    return out;
  }

  /** the program, one line a step: what each register becomes @param {Partial<MicroProg> | null | undefined} p */
  function listing(p) {
    if (!p || !Array.isArray(p.nm)) return [];
    /** @type {(i: number, imm?: number) => string} */ const r = (i, imm) => i === REGS ? String(imm) : ['NOTE', 'VEL', 'SHIFT', 'LEN'][i] || 'R' + i;
    /** @type {Record<string, string>} */
    const SYM = { ADD: '+', SUB: '-', MUL: 'x', DIV: '/', MOD: 'MOD', AND: 'AND', OR: 'OR', XOR: 'XOR', MIN: 'MIN', MAX: 'MAX', LT: '<', EQ: '=' };
    return p.nm.map((q, i) => {
      const [op = -1, d = 0, a = 0, b = 0, imm = 0] = q, nm = OPS[op] ? OPS[op][0] : '?';
      let e;
      if (nm === 'CONST') e = String(imm);
      else if (nm === 'IN') e = INS[imm] || '?';
      else if (SYM[nm]) e = r(a) + ' ' + SYM[nm] + ' ' + r(b, imm);
      else if (nm === 'SHL' || nm === 'SHR') e = r(a) + (nm === 'SHL' ? ' << ' : ' >> ') + imm;
      else if (nm === 'SEL') e = r(imm) + ' ? ' + r(a) + ' : ' + r(b);
      else if (nm === 'ABS' || nm === 'SNAP') e = nm + ' ' + r(a);
      else if (nm === 'HASH') e = 'DICE ' + r(a) + ', ' + r(b, imm);
      else if (nm === 'EMIT') return String(i + 1).padStart(2, ' ') + '  EMIT: ' + r(a) + ' COPIES';
      else e = nm + ' ' + r(a) + ', ' + r(b, imm);
      return String(i + 1).padStart(2, ' ') + '  ' + r(d) + ' = ' + e;
    });
  }

  // ---- the nodes. Each has one output (v) but the two ends; an input not wired takes the param of its name, or 0.
  /** @param {string} i @returns {[string, 'a']} */
  const port = i => [i, 'a'];
  /** @type {(group: string, ins: string[], about: string, params?: [string, number, number, number][]) => MicroNodeType} */
  const N = (group, ins, about, params = []) => ({ group, ins: ins.map(port), outs: group === 'IO' ? [] : [['v', 'a']], params, about });
  const BIG = 100000;
  /** @type {[string, number, number, number][]} */
  const two = [['a', 0, -BIG, BIG], ['b', 0, -BIG, BIG]];
  /** @type {Record<string, MicroNodeType>} */
  const NODES = {
    OUT: N('IO', ['note', 'vel', 'shift', 'len', 'copies'], 'THE NOTE IT BECOMES: ITS NOTE (OFF 0 TO 127: NONE), VELOCITY (0: NONE), A SHIFT AND A LENGTH IN TWELFTHS OF A STEP; COPIES: HOW MANY NOTES OF ONE, EACH RUN WITH ITS COPY. NOT WIRED: AS IT CAME, ONE'),
    MAKE: N('IO', ['note', 'vel', 'shift', 'len', 'copies'], 'A NOTE MADE ON THIS STEP: ITS NOTE (OFF 0 TO 127: NONE), VELOCITY, A SHIFT AND A LENGTH IN TWELFTHS OF A STEP; COPIES: HOW MANY, EACH RUN WITH ITS COPY'),
    NOTE: N('NOTE', [], 'THE NOTE GOING PAST (ON DRUMS, ITS PAD)'),
    VELOCITY: N('NOTE', [], 'ITS VELOCITY, 1 TO 127'),
    START: N('NOTE', [], 'WHERE IT STARTS IN THE BAR, IN TWELFTHS OF A STEP (A STEP IS 12)'),
    LENGTH: N('NOTE', [], 'HOW LONG IT IS, IN TWELFTHS OF A STEP'),
    INDEX: N('NOTE', [], 'WHICH NOTE OF THE BAR IT IS, 0 THE FIRST (MAKING NOTES: THE STEP)'),
    COUNT: N('NOTE', [], 'HOW MANY NOTES THE BAR HAS (MAKING NOTES: ITS STEPS)'),
    ACCENT: N('NOTE', [], '1 IF IT IS ACCENTED'),
    COPY: N('NOTE', [], 'WHICH COPY OF THE NOTE THIS IS, 0 THE FIRST: THE END\'S COPIES SAYS HOW MANY'),
    BAR: N('SONG', [], 'THE BAR, COUNTED FROM THE START'),
    STEPS: N('SONG', [], 'THE STEPS IN A BAR'),
    ROOT: N('SONG', [], 'THE ROOT OF THE CHORD THERE, 0 (C) TO 11'),
    SETTING: N('SONG', [], 'ONE OF THE MANGLE\'S FOUR SETTINGS, 0 TO 127', [['k', 0, 0, 3]]),
    NUMBER: N('SONG', [], 'A NUMBER', [['v', 1, -2147483647, 2147483647]]),
    ADD: N('MATHS', ['a', 'b'], 'A + B', two), SUB: N('MATHS', ['a', 'b'], 'A - B', two), MULT: N('MATHS', ['a', 'b'], 'A x B', two),
    DIV: N('MATHS', ['a', 'b'], 'A / B, WHOLE (0 FOR B 0)', [['a', 0, -BIG, BIG], ['b', 1, -BIG, BIG]]),
    MOD: N('MATHS', ['a', 'b'], 'A MOD B: WHAT IS LEFT, ROUND AND ROUND', [['a', 0, -BIG, BIG], ['b', 12, -BIG, BIG]]),
    MIN: N('MATHS', ['a', 'b'], 'THE SMALLER', two), MAX: N('MATHS', ['a', 'b'], 'THE LARGER', two),
    ABS: N('MATHS', ['a'], 'THE SIZE, NEVER BELOW 0'),
    DIGIT: N('MATHS', ['a', 'b'], 'DIGIT B OF A, 0 THE ONES: A ROW OF NUMBERS 0 TO 9 IN ONE', [['a', 0, -2147483647, 2147483647], ['b', 0, 0, 9]]),
    LESS: N('LOGIC', ['a', 'b'], '1 WHERE A IS BELOW B, ELSE 0', two),
    SAME: N('LOGIC', ['a', 'b'], '1 WHERE A IS B, ELSE 0', two),
    PICK: N('LOGIC', ['if', 'a', 'b'], 'A WHERE IF IS NOT 0, ELSE B', [['if', 0, -BIG, BIG], ['a', 0, -BIG, BIG], ['b', 0, -BIG, BIG]]),
    AND: N('LOGIC', ['a', 'b'], 'THE BITS IN BOTH', two), OR: N('LOGIC', ['a', 'b'], 'THE BITS IN EITHER', two), XOR: N('LOGIC', ['a', 'b'], 'THE BITS IN ONE', two),
    SHIFT: N('LOGIC', ['a'], 'A MOVED N BITS: LEFT FOR N ABOVE 0, RIGHT BELOW', [['n', 1, -31, 31]]),
    DICE: N('MUSIC', ['a', 'b'], 'A THROW OF THE DICE, 0 TO 99: THE SAME FOR THE SAME A AND B IN THE SAME BAR, SO A BAR PLAYS THE SAME EACH TIME', two),
    OCTAVE: N('SONG', [], 'KEYS TO THE OCTAVE'),
    SEMITONES: N('MUSIC', ['a', 'b'], 'NOTE A MOVED BY B SEMITONES', [['a', 60, -BIG, BIG], ['b', 7, -256, 256]]),
    SNAP: N('MUSIC', ['a'], 'A NOTE MOVED INTO THE SONG\'S SCALE (THE NEAREST, DOWN FIRST)'),
    DEGREES: N('MUSIC', ['a', 'b'], 'A NOTE MOVED B STEPS OF THE SCALE: UP, OR DOWN BELOW 0', [['a', 60, -BIG, BIG], ['b', 2, -64, 64]]),
    TONE: N('MUSIC', ['a', 'b'], 'THE CHORD\'S TONE B (0 ITS ROOT, THEN UP IN ORDER) AT OR ABOVE NOTE A', [['a', 48, -BIG, BIG], ['b', 0, -64, 64]]),
    FADE: N('MUSIC', ['a', 'b'], 'A THOUSAND MADE A % SOFTER, B TIMES OVER: X FADE / 1000 IS X FADED', [['a', 30, 0, 100], ['b', 1, 0, 64]]),
  };
  /** @type {Record<string, number>} */
  const SOURCE_IN = { NOTE: 0, VELOCITY: 1, START: 2, LENGTH: 3, INDEX: 4, COUNT: 5, BAR: 6, STEPS: 7, ROOT: 8, ACCENT: 9, COPY: 14, OCTAVE: 15 };
  /** @type {Record<string, string>} */
  const BIN = { ADD: 'ADD', SUB: 'SUB', MULT: 'MUL', DIV: 'DIV', MOD: 'MOD', MIN: 'MIN', MAX: 'MAX', LESS: 'LT', SAME: 'EQ', AND: 'AND', OR: 'OR', XOR: 'XOR', DICE: 'HASH', DEGREES: 'DEG', TONE: 'TONE', DIGIT: 'DIGIT', FADE: 'FADE', SEMITONES: 'SEMIS' };
  const NOTE_ONLY = ['NOTE', 'VELOCITY', 'LENGTH', 'ACCENT'];
  const SWAPS = ['ADD', 'MULT', 'MIN', 'MAX', 'AND', 'OR', 'XOR', 'SAME'];

  /**
   * A graph compiled: { ok, prog, error }. Its end says what it is: OUT a rewriter (REW, once a note going past), MAKE a
   * generator (GEN, once a step). The program: { kind, nm, name }. R0..R3 are the note it makes (as it came, until set).
   * @param {MicroGraph} graph @param {string} [name]
   */
  function compile(graph, name) {
    const err = (/** @type {string} */ e) => ({ ok: false, error: e, prog: null });
    if (!graph || !Array.isArray(graph.nodes)) return err('There is no graph');
    /** @type {Map<string, MicroNode>} */ const nodes = new Map();
    for (const n of graph.nodes) {
      if (!n || !NODES[n.type]) return err('A node of no known type: ' + (n && n.type));
      if (nodes.has(n.id)) return err('Two nodes called ' + n.id);
      nodes.set(n.id, n);
    }
    const ends = graph.nodes.filter(n => n.type === 'OUT' || n.type === 'MAKE');
    const end = ends[0];
    if (ends.length !== 1 || !end) return err(ends.length ? 'One end at most: OUT or make' : 'There is no OUT');
    const kind = end.type === 'MAKE' ? 'GEN' : 'REW';
    /** @type {Map<string, MicroNode>} */ const feeds = new Map();
    for (const w of graph.wires || []) {
      const a = nodes.get(w.from), b = nodes.get(w.to);
      if (!a || !b) return err('A cable to nowhere');
      const da = NODES[a.type], db = NODES[b.type];
      if (!da || !db) return err('A cable to no socket');
      const i = typeof w.in === 'number' ? w.in : db.ins.findIndex(q => q[0] === w.in);
      const inp = db.ins[i];
      if (i < 0 || !inp || !da.outs.length) return err('A cable to no socket');
      if (feeds.has(b.id + ':' + i)) return err('Two cables into ' + b.type + "'s " + inp[0]);
      feeds.set(b.id + ':' + i, a);
    }
    /** @type {MicroNode[]} */ const order = [];
    /** @type {Map<string, number>} */ const state = new Map();
    const visit = (/** @type {MicroNode} */ n) => {
      if (state.get(n.id) === 2) return;
      if (state.get(n.id) === 1) throw new Error('A loop: a note cannot read what it becomes');
      state.set(n.id, 1);
      (NODES[n.type]?.ins || []).forEach((_, i) => { const f = feeds.get(n.id + ':' + i); if (f) visit(f); });
      state.set(n.id, 2); order.push(n);
    };
    try { visit(end); } catch (e) { return err(e instanceof Error ? e.message : String(e)); }
    if (kind === 'GEN') { const bad = order.find(n => NOTE_ONLY.includes(n.type)); if (bad) return err('Making notes, there is no note going past: no ' + bad.type); }
    const P = (/** @type {MicroNode} */ n, /** @type {string} */ nm) => { const d = NODES[n.type]?.params.find(q => q[0] === nm); const v = n.p && n.p[nm] != null ? +n.p[nm] : d ? d[1] : 0; return Math.round(d ? clamp(v, d[2], d[3]) : v) | 0; };
    /** @type {Map<string, number>} */ const uses = new Map();
    for (const n of order) (NODES[n.type]?.ins || []).forEach((_, i) => { const f = feeds.get(n.id + ':' + i); if (f) uses.set(f.id, (uses.get(f.id) || 0) + 1); });
    /** @type {number[][]} */ const nm = [];
    const free = Array.from({ length: REGS - 4 }, (_, i) => REGS - 1 - i); // (R4..R15; R0..R3 the note, set at the end)
    /** @type {Map<string, number>} */ const regOf = new Map();
    const take = () => { const r = free.pop(); if (r == null) throw new Error('Too many values at once: 12 at most'); return r; };
    // (a value only the end reads is made in its own register, R0..R3: no move at the end)
    /** @type {Map<string, number>} */ const endReg = new Map();
    (NODES[end.type]?.ins || []).forEach((_, i) => { const f = feeds.get(end.id + ':' + i); if (f && i < 4 && uses.get(f.id) === 1) endReg.set(f.id, i); });
    const dest = (/** @type {MicroNode} */ n) => { const r = endReg.get(n.id); return r !== undefined ? r : take(); };
    const emit = (/** @type {string} */ op, /** @type {number} */ d, a = 0, b = 0, imm = 0) => {
      if (nm.length >= MAX) throw new Error('More than ' + MAX + ' steps');
      const idx = IDX[op]; if (idx === undefined) throw new Error('NO SUCH INSTRUCTION');
      nm.push([idx, d, a, b, imm | 0]);
    };
    try {
      for (const n of order) {
        const T = n.type, nt = NODES[T]; if (!nt) continue;
        /** @type {number[]} */ const temps = [];
        if (n === end) { nt.ins.forEach((_, i) => { const f = feeds.get(n.id + ':' + i); if (f) { const fr = regOf.get(f.id) ?? 0; if (i >= 4) emit('EMIT', 0, fr); else if (fr !== i) emit('MAX', i, fr, fr); } }); break; }
        const input = (/** @type {number} */ i) => {
          const f = feeds.get(n.id + ':' + i);
          if (f) return regOf.get(f.id) ?? 0;
          const r = take(); temps.push(r); emit('CONST', r, 0, 0, P(n, nt.ins[i]?.[0] || '')); return r;
        };
        // (a two-input instruction's B not wired is its number, imm: no CONST; A not wired, where A and B may change places, too)
        const binOp = BIN[T];
        const swap = !!binOp && SWAPS.includes(T) && !feeds.get(n.id + ':0') && !!feeds.get(n.id + ':1');
        const num = swap ? P(n, nt.ins[0]?.[0] || '') : binOp && !feeds.get(n.id + ':1') ? P(n, nt.ins[1]?.[0] || '') : null;
        const ins = swap ? [input(1), REGS] : nt.ins.map((_, i) => i === 1 && num != null ? REGS : input(i));
        const release = () => {
          temps.forEach(r => free.push(r));
          nt.ins.forEach((_, i) => { const f = feeds.get(n.id + ':' + i); if (!f) return; const u = (uses.get(f.id) ?? 1) - 1; uses.set(f.id, u); const fr = regOf.get(f.id); if (!u && fr !== undefined) free.push(fr); });
        };
        let d = 0;
        const srcIn = SOURCE_IN[T];
        if (srcIn != null) { d = dest(n); emit('IN', d, 0, 0, srcIn); }
        else if (T === 'SETTING') { d = dest(n); emit('IN', d, 0, 0, 10 + P(n, 'k')); }
        else if (T === 'NUMBER') { d = dest(n); emit('CONST', d, 0, 0, P(n, 'v')); }
        else {
          release(); d = dest(n);
          const in0 = ins[0] ?? 0, in1 = ins[1] ?? 0, in2 = ins[2] ?? 0;
          if (binOp) emit(binOp, d, in0, in1, num == null ? 0 : num);
          else if (T === 'ABS' || T === 'SNAP') emit(T, d, in0);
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
    if (!nm.length) emit('MAX', 0, 0, 0); // (an OUT with nothing wired: the note as it came)
    const prog = { name: String(name || 'MANGLE').toUpperCase().slice(0, 24), kind, nm };
    const v = verify(prog);
    if (!v.ok) return { ok: false, error: v.error, prog };
    return { ok: true, error: '', prog };
  }

  // ---- the machine's own mangles, as patches: the ones a note in and a note out can say (EUCLID and ACID make notes
  // a step at a time; OCTAVE, VELOCITY, THIN, HUMANIZE and SCALE change each going past). Their settings are the
  // mangle's, on the four knobs; their dice are the microcode's, so they are the machine's in what they do, not
  // note for note. (CHORD, HARMONY, ROLL, ECHO and SPLIT, more than one note of one, are PORTS below: written in SPL.)
  // The mangles that hold notes (ARP) or read the whole bar (JOIN, STRUM, DEVELOP) are past what this microcode says.
  /** @type {(knobs: string[], defaults: number[], about: string, nodes: [string, string, number, number, Record<string, number>?][], wires: [string, string, string, string][]) => { graph: MicroGraph, about: string, defaults: number[] }} */
  const G = (knobs, defaults, about, nodes, wires) => {
    /** @type {MicroGraph} */
    const graph = { knobs, nodes: nodes.map(([id, type, x, y, p]) => ({ id, type, x, y, p: Object.assign({}, p || {}) })), wires: wires.map(([from, out, to, inp]) => ({ from, out, to, in: inp })) };
    return { about, defaults, graph };
  };
  /** @type {Record<string, { graph: MicroGraph, about: string, defaults: number[] }>} */
  const OWN = {
    // a hit where (step x hits) mod length is below hits: the hits spread as evenly as they go (3 in 8: the tresillo)
    EUCLID: G(['HITS', 'LENGTH', 'TURN', 'NOTE'], [3, 8, 0, 36], 'HITS SPREAD AS EVENLY AS THEY GO OVER A LENGTH OF STEPS, TURNED: THE RHYTHMS OF THE WORLD',
      [['i', 'INDEX', 30, 20], ['rot', 'SETTING', 30, 80, { k: 2 }], ['s', 'ADD', 150, 40], ['len', 'SETTING', 30, 150, { k: 1 }], ['m', 'MOD', 270, 70], ['hits', 'SETTING', 30, 220, { k: 0 }],
        ['mh', 'MULT', 390, 110], ['m2', 'MOD', 510, 110], ['hit', 'LESS', 630, 150], ['nt', 'SETTING', 510, 230, { k: 3 }], ['p', 'PICK', 750, 170, { b: -1 }], ['out', 'MAKE', 870, 170]],
      [['i', 'v', 's', 'a'], ['rot', 'v', 's', 'b'], ['s', 'v', 'm', 'a'], ['len', 'v', 'm', 'b'], ['m', 'v', 'mh', 'a'], ['hits', 'v', 'mh', 'b'], ['mh', 'v', 'm2', 'a'], ['len', 'v', 'm2', 'b'],
        ['m2', 'v', 'hit', 'a'], ['hits', 'v', 'hit', 'b'], ['hit', 'v', 'p', 'if'], ['nt', 'v', 'p', 'a'], ['p', 'v', 'out', 'note']]),
    // a line in the scale from the dice: a note where they fall under DENSITY, its pitch over RANGE above LOW, some accented
    ACID: G(['DENSITY', 'RANGE', 'LOW', 'ACCENT'], [60, 12, 36, 30], 'A LINE FROM THE DICE, IN THE SCALE: NOTES WHERE THEY FALL UNDER DENSITY, OVER RANGE ABOVE LOW, SOME ACCENTED',
      [['i', 'INDEX', 30, 20], ['d1', 'DICE', 150, 20, { b: 1 }], ['den', 'SETTING', 30, 90, { k: 0 }], ['on', 'LESS', 270, 40], ['d2', 'DICE', 150, 160, { b: 2 }], ['rng', 'SETTING', 30, 220, { k: 1 }],
        ['mr', 'MULT', 270, 180], ['dv', 'DIV', 390, 180, { b: 100 }], ['low', 'SETTING', 270, 260, { k: 2 }], ['n', 'ADD', 510, 200], ['sn', 'SNAP', 630, 200], ['p', 'PICK', 750, 120, { b: -1 }],
        ['d3', 'DICE', 150, 320, { b: 3 }], ['acc', 'SETTING', 30, 360, { k: 3 }], ['ac', 'LESS', 390, 330], ['v', 'PICK', 630, 330, { a: 127, b: 90 }], ['out', 'MAKE', 870, 200]],
      [['i', 'v', 'd1', 'a'], ['d1', 'v', 'on', 'a'], ['den', 'v', 'on', 'b'], ['i', 'v', 'd2', 'a'], ['d2', 'v', 'mr', 'a'], ['rng', 'v', 'mr', 'b'], ['mr', 'v', 'dv', 'a'], ['dv', 'v', 'n', 'a'], ['low', 'v', 'n', 'b'],
        ['n', 'v', 'sn', 'a'], ['on', 'v', 'p', 'if'], ['sn', 'v', 'p', 'a'], ['i', 'v', 'd3', 'a'], ['d3', 'v', 'ac', 'a'], ['acc', 'v', 'ac', 'b'], ['ac', 'v', 'v', 'if'], ['p', 'v', 'out', 'note'], ['v', 'v', 'out', 'vel']]),
    // up (or down) by OCTAVES where the dice fall under CHANCE
    OCTAVE: G(['CHANCE', 'OCTAVES', 'K3', 'K4'], [50, 1, 0, 0], 'SOME NOTES AN OCTAVE OR TWO AWAY: WHERE THE DICE FALL UNDER CHANCE',
      [['n', 'NOTE', 30, 20], ['i', 'INDEX', 30, 80], ['d', 'DICE', 150, 80], ['ch', 'SETTING', 30, 150, { k: 0 }], ['go', 'LESS', 270, 110], ['oc', 'SETTING', 30, 220, { k: 1 }], ['per', 'OCTAVE', 30, 280], ['by', 'MULT', 150, 220],
        ['up', 'ADD', 270, 30], ['p', 'PICK', 390, 70], ['out', 'OUT', 510, 70]],
      [['i', 'v', 'd', 'a'], ['d', 'v', 'go', 'a'], ['ch', 'v', 'go', 'b'], ['oc', 'v', 'by', 'a'], ['per', 'v', 'by', 'b'], ['n', 'v', 'up', 'a'], ['by', 'v', 'up', 'b'], ['go', 'v', 'p', 'if'], ['up', 'v', 'p', 'a'], ['n', 'v', 'p', 'b'], ['p', 'v', 'out', 'note']]),
    // an accent every so many steps, the rest softer
    VELOCITY: G(['EVERY', 'ACCENT', 'THE REST', 'K4'], [4, 120, 80, 0], 'AN ACCENT EVERY SO MANY STEPS, THE REST SOFTER',
      [['s', 'START', 30, 20], ['ev', 'SETTING', 30, 80, { k: 0 }], ['e12', 'MULT', 150, 80, { b: 12 }], ['m', 'MOD', 270, 40], ['z', 'SAME', 390, 40, { b: 0 }], ['ac', 'SETTING', 270, 140, { k: 1 }],
        ['rest', 'SETTING', 270, 200, { k: 2 }], ['p', 'PICK', 510, 100], ['out', 'OUT', 630, 100]],
      [['ev', 'v', 'e12', 'a'], ['s', 'v', 'm', 'a'], ['e12', 'v', 'm', 'b'], ['m', 'v', 'z', 'a'], ['z', 'v', 'p', 'if'], ['ac', 'v', 'p', 'a'], ['rest', 'v', 'p', 'b'], ['p', 'v', 'out', 'vel']]),
    // notes dropped where the dice fall under CHANCE, but on the beat
    THIN: G(['CHANCE', 'K2', 'K3', 'K4'], [30, 0, 0, 0], 'NOTES DROPPED WHERE THE DICE FALL UNDER CHANCE: NEVER ONE ON THE BEAT',
      [['n', 'NOTE', 30, 20], ['i', 'INDEX', 30, 80], ['d', 'DICE', 150, 80], ['ch', 'SETTING', 30, 150, { k: 0 }], ['go', 'LESS', 270, 110], ['s', 'START', 30, 220], ['m', 'MOD', 150, 220, { b: 48 }],
        ['drop', 'MIN', 270, 200], ['p', 'PICK', 510, 80, { a: -1 }], ['out', 'OUT', 630, 80]],
      [['i', 'v', 'd', 'a'], ['d', 'v', 'go', 'a'], ['ch', 'v', 'go', 'b'], ['s', 'v', 'm', 'a'], ['m', 'v', 'drop', 'a'], ['go', 'v', 'drop', 'b'],
        ['drop', 'v', 'p', 'if'], ['n', 'v', 'p', 'b'], ['p', 'v', 'out', 'note']]),
    // each note a little early or late, a little louder or softer
    HUMANIZE: G(['TIME', 'VELOCITY', 'K3', 'K4'], [12, 20, 0, 0], 'EACH NOTE A LITTLE EARLY OR LATE, A LITTLE LOUDER OR SOFTER: TIME IN TWELFTHS OF A STEP, BOTH WAYS',
      [['i', 'INDEX', 30, 20], ['d1', 'DICE', 150, 20, { b: 1 }], ['c1', 'SUB', 270, 20, { b: 50 }], ['tm', 'SETTING', 150, 90, { k: 0 }], ['m1', 'MULT', 390, 40], ['s', 'DIV', 510, 40, { b: 100 }],
        ['d2', 'DICE', 150, 160, { b: 2 }], ['c2', 'SUB', 270, 160, { b: 50 }], ['vv', 'SETTING', 150, 230, { k: 1 }], ['m2', 'MULT', 390, 180], ['dv', 'DIV', 510, 180, { b: 100 }], ['v', 'VELOCITY', 510, 250],
        ['nv', 'ADD', 630, 200], ['nv1', 'MAX', 750, 200, { b: 1 }], ['out', 'OUT', 870, 110]],
      [['i', 'v', 'd1', 'a'], ['d1', 'v', 'c1', 'a'], ['c1', 'v', 'm1', 'a'], ['tm', 'v', 'm1', 'b'], ['m1', 'v', 's', 'a'], ['i', 'v', 'd2', 'a'], ['d2', 'v', 'c2', 'a'], ['c2', 'v', 'm2', 'a'], ['vv', 'v', 'm2', 'b'],
        ['m2', 'v', 'dv', 'a'], ['v', 'v', 'nv', 'a'], ['dv', 'v', 'nv', 'b'], ['nv', 'v', 'nv1', 'a'], ['s', 'v', 'out', 'shift'], ['nv1', 'v', 'out', 'vel']]),
    // every note into the song's scale
    SCALE: G(['K1', 'K2', 'K3', 'K4'], [0, 0, 0, 0], 'EVERY NOTE MOVED INTO THE SONG\'S SCALE, THE NEAREST',
      [['n', 'NOTE', 30, 20], ['sn', 'SNAP', 150, 20], ['out', 'OUT', 270, 20]], [['n', 'v', 'sn', 'a'], ['sn', 'v', 'out', 'note']]),
  };

  // the machine's own written in SPL (55): CHORD, HARMONY, ROLL, ECHO and SPLIT, as their scripts in ui/spl/mangles make
  // them. The machine plays these programs (MangleProgs.h); OPEN THE MACHINE'S opens these designs, to fork
  // ---- PORTS: made by tools/mangle_progs.mjs from ui/spl/mangles (do not edit here)
  /** @type {Record<string, { graph: MicroGraph, about: string, defaults: number[], spl?: string }>} */
  const PORTS = {
    CHORD: {"about":"EVERY NOTE A CHORD BUILT ON IT IN THE SCALE: ITS KIND, ITS LOWEST TONES UP AN OCTAVE, OPENED BY OCTAVES","defaults":[0,0,0,0],"graph":{"knobs":["KIND","INVERSION","SPREAD","K4"],"nodes":[{"id":"k1","type":"SETTING","x":30,"y":20,"p":{"k":0}},{"id":"tones","type":"DIGIT","x":150,"y":20,"p":{"a":54223343}},{"id":"copy","type":"COPY","x":30,"y":90,"p":{}},{"id":"less","type":"LESS","x":150,"y":90,"p":{"b":2}},{"id":"less2","type":"LESS","x":150,"y":160,"p":{"b":3}},{"id":"less3","type":"LESS","x":150,"y":230,"p":{"b":4}},{"id":"number","type":"NUMBER","x":30,"y":160,"p":{"v":65000060}},{"id":"number2","type":"NUMBER","x":30,"y":230,"p":{"v":80000000}},{"id":"pick","type":"PICK","x":270,"y":20,"p":{}},{"id":"number3","type":"NUMBER","x":30,"y":300,"p":{"v":44009444}},{"id":"pick2","type":"PICK","x":390,"y":20,"p":{}},{"id":"number4","type":"NUMBER","x":30,"y":370,"p":{"v":22074322}},{"id":"row","type":"PICK","x":510,"y":20,"p":{}},{"id":"digit","type":"DIGIT","x":630,"y":20,"p":{}},{"id":"up","type":"PICK","x":750,"y":20,"p":{"b":0}},{"id":"same","type":"SAME","x":870,"y":20,"p":{"b":7}},{"id":"octave","type":"OCTAVE","x":30,"y":440,"p":{}},{"id":"sub","type":"SUB","x":150,"y":300,"p":{"b":12}},{"id":"mult","type":"MULT","x":990,"y":20,"p":{}},{"id":"note","type":"NOTE","x":30,"y":510,"p":{}},{"id":"add","type":"ADD","x":150,"y":370,"p":{}},{"id":"degrees","type":"DEGREES","x":870,"y":90,"p":{}},{"id":"scaled","type":"PICK","x":1110,"y":20,"p":{}},{"id":"same2","type":"SAME","x":150,"y":440,"p":{"b":5}},{"id":"mult2","type":"MULT","x":150,"y":510,"p":{"a":7}},{"id":"semitones","type":"SEMITONES","x":270,"y":90,"p":{}},{"id":"t","type":"PICK","x":1230,"y":20,"p":{}},{"id":"k2","type":"SETTING","x":30,"y":580,"p":{"k":1}},{"id":"sub2","type":"SUB","x":270,"y":160,"p":{"b":1}},{"id":"min","type":"MIN","x":390,"y":90,"p":{}},{"id":"low","type":"LESS","x":510,"y":90,"p":{}},{"id":"k3","type":"SETTING","x":30,"y":650,"p":{"k":2}},{"id":"mult3","type":"MULT","x":150,"y":580,"p":{}},{"id":"div","type":"DIV","x":270,"y":230,"p":{"b":2}},{"id":"add2","type":"ADD","x":630,"y":90,"p":{}},{"id":"mult4","type":"MULT","x":750,"y":90,"p":{}},{"id":"add3","type":"ADD","x":1350,"y":20,"p":{}},{"id":"out","type":"OUT","x":1470,"y":20,"p":{}}],"wires":[{"from":"k1","out":"v","to":"tones","in":"b"},{"from":"tones","out":"v","to":"out","in":"copies"},{"from":"copy","out":"v","to":"less","in":"a"},{"from":"copy","out":"v","to":"less2","in":"a"},{"from":"copy","out":"v","to":"less3","in":"a"},{"from":"less3","out":"v","to":"pick","in":"if"},{"from":"number","out":"v","to":"pick","in":"a"},{"from":"number2","out":"v","to":"pick","in":"b"},{"from":"less2","out":"v","to":"pick2","in":"if"},{"from":"number3","out":"v","to":"pick2","in":"a"},{"from":"pick","out":"v","to":"pick2","in":"b"},{"from":"less","out":"v","to":"row","in":"if"},{"from":"number4","out":"v","to":"row","in":"a"},{"from":"pick2","out":"v","to":"row","in":"b"},{"from":"row","out":"v","to":"digit","in":"a"},{"from":"k1","out":"v","to":"digit","in":"b"},{"from":"copy","out":"v","to":"up","in":"if"},{"from":"digit","out":"v","to":"up","in":"a"},{"from":"up","out":"v","to":"same","in":"a"},{"from":"octave","out":"v","to":"sub","in":"a"},{"from":"same","out":"v","to":"mult","in":"a"},{"from":"sub","out":"v","to":"mult","in":"b"},{"from":"note","out":"v","to":"add","in":"a"},{"from":"octave","out":"v","to":"add","in":"b"},{"from":"note","out":"v","to":"degrees","in":"a"},{"from":"up","out":"v","to":"degrees","in":"b"},{"from":"mult","out":"v","to":"scaled","in":"if"},{"from":"add","out":"v","to":"scaled","in":"a"},{"from":"degrees","out":"v","to":"scaled","in":"b"},{"from":"k1","out":"v","to":"same2","in":"a"},{"from":"copy","out":"v","to":"mult2","in":"b"},{"from":"note","out":"v","to":"semitones","in":"a"},{"from":"mult2","out":"v","to":"semitones","in":"b"},{"from":"same2","out":"v","to":"t","in":"if"},{"from":"semitones","out":"v","to":"t","in":"a"},{"from":"scaled","out":"v","to":"t","in":"b"},{"from":"tones","out":"v","to":"sub2","in":"a"},{"from":"k2","out":"v","to":"min","in":"a"},{"from":"sub2","out":"v","to":"min","in":"b"},{"from":"copy","out":"v","to":"low","in":"a"},{"from":"min","out":"v","to":"low","in":"b"},{"from":"copy","out":"v","to":"mult3","in":"a"},{"from":"k3","out":"v","to":"mult3","in":"b"},{"from":"mult3","out":"v","to":"div","in":"a"},{"from":"low","out":"v","to":"add2","in":"a"},{"from":"div","out":"v","to":"add2","in":"b"},{"from":"octave","out":"v","to":"mult4","in":"a"},{"from":"add2","out":"v","to":"mult4","in":"b"},{"from":"t","out":"v","to":"add3","in":"a"},{"from":"mult4","out":"v","to":"add3","in":"b"},{"from":"add3","out":"v","to":"out","in":"note"}]},"spl":"# CHORD: the machine's own, written in SPL; the machine plays this. A note becomes a chord built on it in the song's\n# scale: `copies` tones, the block run once for each (`copy` 0 the note itself, then up). A kind's tones are rows of\n# digits, one digit a kind: digit(row, KIND) is the kind's. KIND: 0 TRIAD, 1 SEVENTH, 2 SUS, 3 OPEN, 4 OCTAVE,\n# 5 POWER (a fifth in semitones), 6 SIXTH, 7 NINTH.\nmangle CHORD\n  about \"EVERY NOTE A CHORD BUILT ON IT IN THE SCALE: ITS KIND, ITS LOWEST TONES UP AN OCTAVE, OPENED BY OCTAVES\"\n  knob KIND = 0\n  knob INVERSION = 0\n  knob SPREAD = 0\n  tones = digit(54223343, KIND)           # the tones of each kind\n  copies = tones\n  row = pick(copy < 2, 22074322, pick(copy < 3, 44009444, pick(copy < 4, 65000060, 80000000)))\n  up = pick(copy, digit(row, KIND), 0)    # the tone's scale steps above the note\n  # In twelve keep the original seven-degree shape even on shorter scales.\n  scaled = pick((up == 7) * (octave - 12), note + octave, degrees(note, up))\n  t = pick(KIND == 5, semitones(note, 7 * copy), scaled)\n  low = copy < min(INVERSION, tones - 1) # the lowest tones, an octave up\n  note = t + octave * (low + copy * SPREAD / 2)\nend"},
    HARMONY: {"about":"A SECOND VOICE IN THE SCALE, ABOVE OR BELOW, ON THE NOTES WHERE THE DICE FALL UNDER CHANCE","defaults":[5,100,0,0],"graph":{"knobs":["INTERVAL","CHANCE","K3","K4"],"nodes":[{"id":"index","type":"INDEX","x":30,"y":20,"p":{}},{"id":"dice","type":"DICE","x":150,"y":20,"p":{}},{"id":"k2","type":"SETTING","x":30,"y":90,"p":{"k":1}},{"id":"less","type":"LESS","x":270,"y":20,"p":{}},{"id":"add","type":"ADD","x":390,"y":20,"p":{"a":1}},{"id":"k1","type":"SETTING","x":30,"y":160,"p":{"k":0}},{"id":"mult","type":"MULT","x":150,"y":90,"p":{"b":2}},{"id":"sub","type":"SUB","x":270,"y":90,"p":{"b":9}},{"id":"abs","type":"ABS","x":390,"y":90,"p":{}},{"id":"sub2","type":"SUB","x":510,"y":20,"p":{"b":1}},{"id":"div","type":"DIV","x":630,"y":20,"p":{"b":2}},{"id":"size","type":"DIGIT","x":750,"y":20,"p":{"a":75432}},{"id":"less2","type":"LESS","x":150,"y":160,"p":{"b":5}},{"id":"sub3","type":"SUB","x":870,"y":20,"p":{"a":0}},{"id":"by","type":"PICK","x":990,"y":20,"p":{}},{"id":"note","type":"NOTE","x":30,"y":230,"p":{}},{"id":"less3","type":"LESS","x":1110,"y":20,"p":{"b":0}},{"id":"octave","type":"OCTAVE","x":30,"y":300,"p":{}},{"id":"sub4","type":"SUB","x":150,"y":230,"p":{"a":0}},{"id":"pick","type":"PICK","x":1230,"y":20,"p":{}},{"id":"across","type":"ADD","x":1350,"y":20,"p":{}},{"id":"copy","type":"COPY","x":30,"y":370,"p":{}},{"id":"same","type":"SAME","x":870,"y":90,"p":{"b":7}},{"id":"sub5","type":"SUB","x":150,"y":300,"p":{"b":12}},{"id":"mult2","type":"MULT","x":990,"y":90,"p":{}},{"id":"degrees","type":"DEGREES","x":1110,"y":90,"p":{}},{"id":"pick2","type":"PICK","x":1470,"y":20,"p":{}},{"id":"pick3","type":"PICK","x":1590,"y":20,"p":{}},{"id":"vel","type":"VELOCITY","x":30,"y":440,"p":{}},{"id":"mult3","type":"MULT","x":150,"y":370,"p":{"b":85}},{"id":"add2","type":"ADD","x":270,"y":160,"p":{"b":50}},{"id":"div2","type":"DIV","x":390,"y":160,"p":{"b":100}},{"id":"pick4","type":"PICK","x":510,"y":90,"p":{}},{"id":"out","type":"OUT","x":1710,"y":20,"p":{}}],"wires":[{"from":"index","out":"v","to":"dice","in":"a"},{"from":"dice","out":"v","to":"less","in":"a"},{"from":"k2","out":"v","to":"less","in":"b"},{"from":"less","out":"v","to":"add","in":"b"},{"from":"add","out":"v","to":"out","in":"copies"},{"from":"k1","out":"v","to":"mult","in":"a"},{"from":"mult","out":"v","to":"sub","in":"a"},{"from":"sub","out":"v","to":"abs","in":"a"},{"from":"abs","out":"v","to":"sub2","in":"a"},{"from":"sub2","out":"v","to":"div","in":"a"},{"from":"div","out":"v","to":"size","in":"b"},{"from":"k1","out":"v","to":"less2","in":"a"},{"from":"size","out":"v","to":"sub3","in":"b"},{"from":"less2","out":"v","to":"by","in":"if"},{"from":"sub3","out":"v","to":"by","in":"a"},{"from":"size","out":"v","to":"by","in":"b"},{"from":"by","out":"v","to":"less3","in":"a"},{"from":"octave","out":"v","to":"sub4","in":"b"},{"from":"less3","out":"v","to":"pick","in":"if"},{"from":"sub4","out":"v","to":"pick","in":"a"},{"from":"octave","out":"v","to":"pick","in":"b"},{"from":"note","out":"v","to":"across","in":"a"},{"from":"pick","out":"v","to":"across","in":"b"},{"from":"size","out":"v","to":"same","in":"a"},{"from":"octave","out":"v","to":"sub5","in":"a"},{"from":"same","out":"v","to":"mult2","in":"a"},{"from":"sub5","out":"v","to":"mult2","in":"b"},{"from":"note","out":"v","to":"degrees","in":"a"},{"from":"by","out":"v","to":"degrees","in":"b"},{"from":"mult2","out":"v","to":"pick2","in":"if"},{"from":"across","out":"v","to":"pick2","in":"a"},{"from":"degrees","out":"v","to":"pick2","in":"b"},{"from":"copy","out":"v","to":"pick3","in":"if"},{"from":"pick2","out":"v","to":"pick3","in":"a"},{"from":"note","out":"v","to":"pick3","in":"b"},{"from":"pick3","out":"v","to":"out","in":"note"},{"from":"vel","out":"v","to":"mult3","in":"a"},{"from":"mult3","out":"v","to":"add2","in":"a"},{"from":"add2","out":"v","to":"div2","in":"a"},{"from":"copy","out":"v","to":"pick4","in":"if"},{"from":"div2","out":"v","to":"pick4","in":"a"},{"from":"vel","out":"v","to":"pick4","in":"b"},{"from":"pick4","out":"v","to":"out","in":"vel"}]},"spl":"# HARMONY: the machine's own, written in SPL; the machine plays this. Each note where the dice fall under CHANCE gets a\n# second voice: a second copy, INTERVAL in scale steps away, a little softer. INTERVAL: 0 -OCT, 1 -6TH, 2 -5TH,\n# 3 -4TH, 4 -3RD, 5 +3RD, 6 +4TH, 7 +5TH, 8 +6TH, 9 +OCT (its scale steps, 7 5 4 3 2, digit by digit).\nmangle HARMONY\n  about \"A SECOND VOICE IN THE SCALE, ABOVE OR BELOW, ON THE NOTES WHERE THE DICE FALL UNDER CHANCE\"\n  knob INTERVAL = 5\n  knob CHANCE = 100\n  copies = 1 + (dice(index) < CHANCE)\n  size = digit(75432, (abs(INTERVAL * 2 - 9) - 1) / 2)\n  by = pick(INTERVAL < 5, -size, size)\n  across = note + pick(by < 0, 0 - octave, octave)\n  note = pick(copy, pick((size == 7) * (octave - 12), across, degrees(note, by)), note)\n  vel = pick(copy, (vel * 85 + 50) / 100, vel)\nend"},
    ROLL: {"about":"NOTES TURNED INTO ROLLS WHERE THE DICE FALL UNDER CHANCE: COUNT HITS IN A STEP, RISING TO THE LAST","defaults":[25,3,30,0],"graph":{"knobs":["CHANCE","COUNT","DECAY","K4"],"nodes":[{"id":"index","type":"INDEX","x":30,"y":20,"p":{}},{"id":"dice","type":"DICE","x":150,"y":20,"p":{}},{"id":"k1","type":"SETTING","x":30,"y":90,"p":{"k":0}},{"id":"less","type":"LESS","x":270,"y":20,"p":{}},{"id":"k2","type":"SETTING","x":30,"y":160,"p":{"k":1}},{"id":"min","type":"MIN","x":150,"y":90,"p":{"a":8}},{"id":"max","type":"MAX","x":270,"y":90,"p":{"a":2}},{"id":"hits","type":"PICK","x":390,"y":20,"p":{"b":1}},{"id":"copy","type":"COPY","x":30,"y":230,"p":{}},{"id":"mult","type":"MULT","x":150,"y":160,"p":{"b":24}},{"id":"add","type":"ADD","x":510,"y":20,"p":{}},{"id":"mult2","type":"MULT","x":510,"y":90,"p":{"b":2}},{"id":"at","type":"DIV","x":630,"y":20,"p":{}},{"id":"mult3","type":"MULT","x":510,"y":160,"p":{"b":5}},{"id":"add2","type":"ADD","x":630,"y":90,"p":{"a":108}},{"id":"mult4","type":"MULT","x":510,"y":230,"p":{"b":10}},{"id":"gap","type":"DIV","x":750,"y":20,"p":{}},{"id":"add3","type":"ADD","x":150,"y":230,"p":{"b":1}},{"id":"less2","type":"LESS","x":510,"y":300,"p":{}},{"id":"len","type":"LENGTH","x":30,"y":300,"p":{}},{"id":"min2","type":"MIN","x":870,"y":20,"p":{}},{"id":"sub","type":"SUB","x":750,"y":90,"p":{}},{"id":"max2","type":"MAX","x":990,"y":20,"p":{}},{"id":"pick","type":"PICK","x":1110,"y":20,"p":{}},{"id":"vel","type":"VELOCITY","x":30,"y":370,"p":{}},{"id":"k3","type":"SETTING","x":30,"y":440,"p":{"k":2}},{"id":"div","type":"DIV","x":150,"y":300,"p":{"b":2}},{"id":"sub2","type":"SUB","x":510,"y":370,"p":{"b":1}},{"id":"sub3","type":"SUB","x":630,"y":160,"p":{}},{"id":"fade","type":"FADE","x":750,"y":160,"p":{}},{"id":"mult5","type":"MULT","x":870,"y":90,"p":{}},{"id":"div2","type":"DIV","x":990,"y":90,"p":{"b":1000}},{"id":"max3","type":"MAX","x":1110,"y":90,"p":{"a":1}},{"id":"out","type":"OUT","x":1230,"y":20,"p":{}}],"wires":[{"from":"index","out":"v","to":"dice","in":"a"},{"from":"dice","out":"v","to":"less","in":"a"},{"from":"k1","out":"v","to":"less","in":"b"},{"from":"k2","out":"v","to":"min","in":"b"},{"from":"min","out":"v","to":"max","in":"b"},{"from":"less","out":"v","to":"hits","in":"if"},{"from":"max","out":"v","to":"hits","in":"a"},{"from":"hits","out":"v","to":"out","in":"copies"},{"from":"copy","out":"v","to":"mult","in":"a"},{"from":"mult","out":"v","to":"add","in":"a"},{"from":"hits","out":"v","to":"add","in":"b"},{"from":"hits","out":"v","to":"mult2","in":"a"},{"from":"add","out":"v","to":"at","in":"a"},{"from":"mult2","out":"v","to":"at","in":"b"},{"from":"hits","out":"v","to":"mult3","in":"a"},{"from":"mult3","out":"v","to":"add2","in":"b"},{"from":"hits","out":"v","to":"mult4","in":"a"},{"from":"add2","out":"v","to":"gap","in":"a"},{"from":"mult4","out":"v","to":"gap","in":"b"},{"from":"at","out":"v","to":"out","in":"shift"},{"from":"copy","out":"v","to":"add3","in":"a"},{"from":"add3","out":"v","to":"less2","in":"a"},{"from":"hits","out":"v","to":"less2","in":"b"},{"from":"gap","out":"v","to":"min2","in":"a"},{"from":"len","out":"v","to":"min2","in":"b"},{"from":"len","out":"v","to":"sub","in":"a"},{"from":"at","out":"v","to":"sub","in":"b"},{"from":"min2","out":"v","to":"max2","in":"a"},{"from":"sub","out":"v","to":"max2","in":"b"},{"from":"less2","out":"v","to":"pick","in":"if"},{"from":"gap","out":"v","to":"pick","in":"a"},{"from":"max2","out":"v","to":"pick","in":"b"},{"from":"pick","out":"v","to":"out","in":"len"},{"from":"k3","out":"v","to":"div","in":"a"},{"from":"hits","out":"v","to":"sub2","in":"a"},{"from":"sub2","out":"v","to":"sub3","in":"a"},{"from":"copy","out":"v","to":"sub3","in":"b"},{"from":"div","out":"v","to":"fade","in":"a"},{"from":"sub3","out":"v","to":"fade","in":"b"},{"from":"vel","out":"v","to":"mult5","in":"a"},{"from":"fade","out":"v","to":"mult5","in":"b"},{"from":"mult5","out":"v","to":"div2","in":"a"},{"from":"div2","out":"v","to":"max3","in":"b"},{"from":"max3","out":"v","to":"out","in":"vel"}]},"spl":"# ROLL: the machine's own, written in SPL; the machine plays this. Where the dice fall under CHANCE a note becomes\n# COUNT hits in a step (`copies`, the block run once a hit), each one before the last softer by DECAY / 2 % again;\n# the last as long as what is left of the note.\nmangle ROLL\n  about \"NOTES TURNED INTO ROLLS WHERE THE DICE FALL UNDER CHANCE: COUNT HITS IN A STEP, RISING TO THE LAST\"\n  knob CHANCE = 25\n  knob COUNT = 3\n  knob DECAY = 30\n  hits = pick(dice(index) < CHANCE, max(2, min(8, COUNT)), 1)\n  copies = hits\n  at = (copy * 24 + hits) / (hits * 2)    # the hit's place: a step (12) in hits, rounded\n  gap = (108 + hits * 5) / (hits * 10)    # nine tenths of a hit\n  shift = at\n  len = pick(copy + 1 < hits, gap, max(min(gap, len), len - at))\n  vel = max(1, vel * fade(DECAY / 2, hits - 1 - copy) / 1000)\nend"},
    ECHO: {"about":"EACH NOTE REPEATED, TIME APART, EACH REPEAT SOFTER AND SOME SEMITONES ON","defaults":[3,2,40,24],"graph":{"knobs":["TIME","REPEATS","DECAY","PITCH"],"nodes":[{"id":"k2","type":"SETTING","x":30,"y":20,"p":{"k":1}},{"id":"min","type":"MIN","x":150,"y":20,"p":{"a":8}},{"id":"max","type":"MAX","x":270,"y":20,"p":{"a":1}},{"id":"add","type":"ADD","x":390,"y":20,"p":{"a":1}},{"id":"steps","type":"STEPS","x":30,"y":90,"p":{}},{"id":"mod","type":"MOD","x":150,"y":90,"p":{"b":3}},{"id":"eighths","type":"PICK","x":270,"y":90,"p":{"a":8,"b":12}},{"id":"k1","type":"SETTING","x":30,"y":160,"p":{"k":0}},{"id":"same","type":"SAME","x":150,"y":160,"p":{"b":8}},{"id":"mult","type":"MULT","x":390,"y":90,"p":{"b":6}},{"id":"digit","type":"DIGIT","x":150,"y":230,"p":{"a":421100000}},{"id":"mult2","type":"MULT","x":270,"y":160,"p":{"b":10}},{"id":"digit2","type":"DIGIT","x":150,"y":300,"p":{"a":848289643}},{"id":"add2","type":"ADD","x":390,"y":160,"p":{}},{"id":"beat","type":"PICK","x":510,"y":20,"p":{}},{"id":"mult3","type":"MULT","x":630,"y":20,"p":{}},{"id":"mult4","type":"MULT","x":750,"y":20,"p":{"b":2}},{"id":"gap","type":"DIV","x":870,"y":20,"p":{}},{"id":"copy","type":"COPY","x":30,"y":230,"p":{}},{"id":"mult5","type":"MULT","x":990,"y":20,"p":{}},{"id":"len","type":"LENGTH","x":30,"y":300,"p":{}},{"id":"mult6","type":"MULT","x":990,"y":90,"p":{"b":9}},{"id":"add3","type":"ADD","x":1110,"y":20,"p":{"b":5}},{"id":"div","type":"DIV","x":1230,"y":20,"p":{"b":10}},{"id":"min2","type":"MIN","x":1350,"y":20,"p":{}},{"id":"pick","type":"PICK","x":1470,"y":20,"p":{}},{"id":"vel","type":"VELOCITY","x":30,"y":370,"p":{}},{"id":"k3","type":"SETTING","x":30,"y":440,"p":{"k":2}},{"id":"fade","type":"FADE","x":150,"y":370,"p":{}},{"id":"mult7","type":"MULT","x":270,"y":230,"p":{}},{"id":"div2","type":"DIV","x":390,"y":230,"p":{"b":1000}},{"id":"max2","type":"MAX","x":510,"y":90,"p":{"a":1}},{"id":"note","type":"NOTE","x":30,"y":510,"p":{}},{"id":"k4","type":"SETTING","x":30,"y":580,"p":{"k":3}},{"id":"min3","type":"MIN","x":150,"y":440,"p":{"a":48}},{"id":"max3","type":"MAX","x":270,"y":300,"p":{"a":0}},{"id":"sub","type":"SUB","x":390,"y":300,"p":{"b":24}},{"id":"mult8","type":"MULT","x":510,"y":160,"p":{}},{"id":"semitones","type":"SEMITONES","x":630,"y":90,"p":{}},{"id":"out","type":"OUT","x":1590,"y":20,"p":{}}],"wires":[{"from":"k2","out":"v","to":"min","in":"b"},{"from":"min","out":"v","to":"max","in":"b"},{"from":"max","out":"v","to":"add","in":"b"},{"from":"add","out":"v","to":"out","in":"copies"},{"from":"steps","out":"v","to":"mod","in":"a"},{"from":"mod","out":"v","to":"eighths","in":"if"},{"from":"k1","out":"v","to":"same","in":"a"},{"from":"eighths","out":"v","to":"mult","in":"a"},{"from":"k1","out":"v","to":"digit","in":"b"},{"from":"digit","out":"v","to":"mult2","in":"a"},{"from":"k1","out":"v","to":"digit2","in":"b"},{"from":"mult2","out":"v","to":"add2","in":"a"},{"from":"digit2","out":"v","to":"add2","in":"b"},{"from":"same","out":"v","to":"beat","in":"if"},{"from":"mult","out":"v","to":"beat","in":"a"},{"from":"add2","out":"v","to":"beat","in":"b"},{"from":"beat","out":"v","to":"mult3","in":"a"},{"from":"steps","out":"v","to":"mult3","in":"b"},{"from":"mult3","out":"v","to":"mult4","in":"a"},{"from":"mult4","out":"v","to":"gap","in":"a"},{"from":"eighths","out":"v","to":"gap","in":"b"},{"from":"copy","out":"v","to":"mult5","in":"a"},{"from":"gap","out":"v","to":"mult5","in":"b"},{"from":"mult5","out":"v","to":"out","in":"shift"},{"from":"gap","out":"v","to":"mult6","in":"a"},{"from":"mult6","out":"v","to":"add3","in":"a"},{"from":"add3","out":"v","to":"div","in":"a"},{"from":"len","out":"v","to":"min2","in":"a"},{"from":"div","out":"v","to":"min2","in":"b"},{"from":"copy","out":"v","to":"pick","in":"if"},{"from":"min2","out":"v","to":"pick","in":"a"},{"from":"len","out":"v","to":"pick","in":"b"},{"from":"pick","out":"v","to":"out","in":"len"},{"from":"k3","out":"v","to":"fade","in":"a"},{"from":"copy","out":"v","to":"fade","in":"b"},{"from":"vel","out":"v","to":"mult7","in":"a"},{"from":"fade","out":"v","to":"mult7","in":"b"},{"from":"mult7","out":"v","to":"div2","in":"a"},{"from":"div2","out":"v","to":"max2","in":"b"},{"from":"max2","out":"v","to":"out","in":"vel"},{"from":"k4","out":"v","to":"min3","in":"b"},{"from":"min3","out":"v","to":"max3","in":"b"},{"from":"max3","out":"v","to":"sub","in":"a"},{"from":"copy","out":"v","to":"mult8","in":"a"},{"from":"sub","out":"v","to":"mult8","in":"b"},{"from":"note","out":"v","to":"semitones","in":"a"},{"from":"mult8","out":"v","to":"semitones","in":"b"},{"from":"semitones","out":"v","to":"out","in":"note"}]},"spl":"# ECHO: the machine's own, written in SPL; the machine plays this. A note and REPEATS echoes of it (`copies`, the\n# block run once each, `copy` 0 the note), TIME apart, each DECAY % softer than the one before and PITCH - 24\n# semitones on (24 none: -24 to 24). TIME: 0 1/16, 1 1/8 T, 2 1/8, 3 1/8 DOT, 4 1/4 T, 5 1/4, 6 1/4 DOT, 7 1/2, 8 A BAR:\n# its twelfths of a quarter (3 4 6 9 8 12 18 24) are two rows of digits, the tens and the ones. The times follow the\n# track's meter: a bar is 8 eighths, or 12 where its steps count in threes (12/8), and A BAR is its steps, whatever they are.\nmangle ECHO\n  about \"EACH NOTE REPEATED, TIME APART, EACH REPEAT SOFTER AND SOME SEMITONES ON\"\n  knob TIME = 3\n  knob REPEATS = 2\n  knob DECAY = 40\n  knob PITCH = 24\n  copies = 1 + max(1, min(8, REPEATS))\n  eighths = pick(steps % 3, 8, 12)       # in a bar\n  beat = pick(TIME == 8, eighths * 6, digit(421100000, TIME) * 10 + digit(848289643, TIME))\n  gap = beat * steps * 2 / eighths       # in twelfths of a step\n  shift = copy * gap\n  len = pick(copy, min(len, (gap * 9 + 5) / 10), len)\n  vel = max(1, vel * fade(DECAY, copy) / 1000)\n  note = semitones(note, copy * (max(0, min(48, PITCH)) - 24))\nend"},
    SPLIT: {"about":"EACH NOTE DIVIDED INTO REPEATS: A COUNT OF PIECES OR ONE A STEP, THEIR VELOCITIES SHAPED","defaults":[0,2,0,80],"graph":{"knobs":["HOW","COUNT","SHAPE","GATE"],"nodes":[{"id":"k1","type":"SETTING","x":30,"y":20,"p":{"k":0}},{"id":"len","type":"LENGTH","x":30,"y":90,"p":{}},{"id":"add","type":"ADD","x":150,"y":20,"p":{"b":11}},{"id":"div","type":"DIV","x":270,"y":20,"p":{"b":12}},{"id":"min","type":"MIN","x":390,"y":20,"p":{"a":32}},{"id":"max","type":"MAX","x":510,"y":20,"p":{"a":1}},{"id":"k2","type":"SETTING","x":30,"y":160,"p":{"k":1}},{"id":"min2","type":"MIN","x":150,"y":90,"p":{"a":8}},{"id":"max2","type":"MAX","x":270,"y":90,"p":{"a":2}},{"id":"n","type":"PICK","x":630,"y":20,"p":{}},{"id":"copy","type":"COPY","x":30,"y":230,"p":{}},{"id":"mult","type":"MULT","x":150,"y":160,"p":{}},{"id":"div2","type":"DIV","x":750,"y":20,"p":{}},{"id":"k4","type":"SETTING","x":30,"y":300,"p":{"k":3}},{"id":"min3","type":"MIN","x":150,"y":230,"p":{"a":100}},{"id":"max3","type":"MAX","x":270,"y":160,"p":{"a":10}},{"id":"mult2","type":"MULT","x":390,"y":90,"p":{}},{"id":"mult3","type":"MULT","x":750,"y":90,"p":{"b":100}},{"id":"div3","type":"DIV","x":870,"y":20,"p":{}},{"id":"max4","type":"MAX","x":990,"y":20,"p":{"a":1}},{"id":"mult4","type":"MULT","x":150,"y":300,"p":{"b":50}},{"id":"sub","type":"SUB","x":750,"y":160,"p":{"b":1}},{"id":"max5","type":"MAX","x":870,"y":90,"p":{"a":1}},{"id":"f","type":"DIV","x":990,"y":90,"p":{}},{"id":"k3","type":"SETTING","x":30,"y":370,"p":{"k":2}},{"id":"same","type":"SAME","x":150,"y":370,"p":{"b":1}},{"id":"sub2","type":"SUB","x":1110,"y":20,"p":{"a":100}},{"id":"same2","type":"SAME","x":150,"y":440,"p":{"b":2}},{"id":"add2","type":"ADD","x":1110,"y":90,"p":{"a":50}},{"id":"same3","type":"SAME","x":150,"y":510,"p":{"b":3}},{"id":"pick","type":"PICK","x":150,"y":580,"p":{"a":70,"b":100}},{"id":"pick2","type":"PICK","x":270,"y":230,"p":{"b":100}},{"id":"pick3","type":"PICK","x":1230,"y":20,"p":{}},{"id":"g","type":"PICK","x":1350,"y":20,"p":{}},{"id":"vel","type":"VELOCITY","x":30,"y":440,"p":{}},{"id":"mult5","type":"MULT","x":1470,"y":20,"p":{}},{"id":"add3","type":"ADD","x":1590,"y":20,"p":{"b":50}},{"id":"div4","type":"DIV","x":1710,"y":20,"p":{"b":100}},{"id":"max6","type":"MAX","x":1830,"y":20,"p":{"a":1}},{"id":"out","type":"OUT","x":1950,"y":20,"p":{}}],"wires":[{"from":"len","out":"v","to":"add","in":"a"},{"from":"add","out":"v","to":"div","in":"a"},{"from":"div","out":"v","to":"min","in":"b"},{"from":"min","out":"v","to":"max","in":"b"},{"from":"k2","out":"v","to":"min2","in":"b"},{"from":"min2","out":"v","to":"max2","in":"b"},{"from":"k1","out":"v","to":"n","in":"if"},{"from":"max","out":"v","to":"n","in":"a"},{"from":"max2","out":"v","to":"n","in":"b"},{"from":"n","out":"v","to":"out","in":"copies"},{"from":"copy","out":"v","to":"mult","in":"a"},{"from":"len","out":"v","to":"mult","in":"b"},{"from":"mult","out":"v","to":"div2","in":"a"},{"from":"n","out":"v","to":"div2","in":"b"},{"from":"div2","out":"v","to":"out","in":"shift"},{"from":"k4","out":"v","to":"min3","in":"b"},{"from":"min3","out":"v","to":"max3","in":"b"},{"from":"len","out":"v","to":"mult2","in":"a"},{"from":"max3","out":"v","to":"mult2","in":"b"},{"from":"n","out":"v","to":"mult3","in":"a"},{"from":"mult2","out":"v","to":"div3","in":"a"},{"from":"mult3","out":"v","to":"div3","in":"b"},{"from":"div3","out":"v","to":"max4","in":"b"},{"from":"max4","out":"v","to":"out","in":"len"},{"from":"copy","out":"v","to":"mult4","in":"a"},{"from":"n","out":"v","to":"sub","in":"a"},{"from":"sub","out":"v","to":"max5","in":"b"},{"from":"mult4","out":"v","to":"f","in":"a"},{"from":"max5","out":"v","to":"f","in":"b"},{"from":"k3","out":"v","to":"same","in":"a"},{"from":"f","out":"v","to":"sub2","in":"b"},{"from":"k3","out":"v","to":"same2","in":"a"},{"from":"f","out":"v","to":"add2","in":"b"},{"from":"k3","out":"v","to":"same3","in":"a"},{"from":"copy","out":"v","to":"pick","in":"if"},{"from":"same3","out":"v","to":"pick2","in":"if"},{"from":"pick","out":"v","to":"pick2","in":"a"},{"from":"same2","out":"v","to":"pick3","in":"if"},{"from":"add2","out":"v","to":"pick3","in":"a"},{"from":"pick2","out":"v","to":"pick3","in":"b"},{"from":"same","out":"v","to":"g","in":"if"},{"from":"sub2","out":"v","to":"g","in":"a"},{"from":"pick3","out":"v","to":"g","in":"b"},{"from":"vel","out":"v","to":"mult5","in":"a"},{"from":"g","out":"v","to":"mult5","in":"b"},{"from":"mult5","out":"v","to":"add3","in":"a"},{"from":"add3","out":"v","to":"div4","in":"a"},{"from":"div4","out":"v","to":"max6","in":"b"},{"from":"max6","out":"v","to":"out","in":"vel"}]},"spl":"# SPLIT: the machine's own, written in SPL; the machine plays this. A note into pieces (`copies`, the block run once a\n# piece): COUNT of them, or with HOW at 1 one a step; each GATE % of its piece long, their velocities shaped by\n# SHAPE: 0 FLAT, 1 FALLING, 2 RISING, 3 ACCENT FIRST.\nmangle SPLIT\n  about \"EACH NOTE DIVIDED INTO REPEATS: A COUNT OF PIECES OR ONE A STEP, THEIR VELOCITIES SHAPED\"\n  knob HOW = 0\n  knob COUNT = 2\n  knob SHAPE = 0\n  knob GATE = 80\n  n = pick(HOW, max(1, min(32, (len + 11) / 12)), max(2, min(8, COUNT)))\n  copies = n\n  shift = copy * len / n\n  len = max(1, len * max(10, min(100, GATE)) / (n * 100))\n  f = copy * 50 / max(1, n - 1)           # 0 to 50 over the pieces\n  g = pick(SHAPE == 1, 100 - f, pick(SHAPE == 2, 50 + f, pick(SHAPE == 3, pick(copy, 70, 100), 100)))\n  vel = max(1, (vel * g + 50) / 100)\nend"},
  };
  // ---- end of PORTS

  window.S88Note = { OPS, INS, KINDS, REGS, MAX, COPIES, NODES, verify, run, notes, fade, listing, compile, hash32, OWN, PORTS };
})();
