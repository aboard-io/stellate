// S88Effect: an insert effect written in SPL (docs/STELLATE88.md 74; plan 5d2): the numeric part of the language, a
// sample at a time, compiled to the DSP-88's microcode (version 4: one SAMPLE region, sixteen knobs), as a design a
// USER insert plays. A block, its body SPL itself:
//
//   effect "ONE POLE"                    an effect, its name
//     about "A GENTLE LOW-PASS"          what it is, in a line
//     knob CUTOFF = 50                   a knob (16 at most, in order) and where it starts, 0 to 100; read as 0 to 1
//     state y = 0                        a number kept from one sample to the next, and where it starts
//     line echo = 0.5                    a delay line of so many seconds (8 at most, 25.6 seconds in all)
//     let c = 1 - exp(-6.283 * 20 * pow(1000, CUTOFF) / sr)
//     y = y + c * (left - y)             left and right: the sample coming in, and what goes out
//     left = y
//     right = y
//   end
//
// The body runs once a sample: `let` a value of this sample's, a state set for the next, IF (both sides worked out,
// the names each sets chosen between), REPEAT by a number (unrolled), a DEF of numbers (written in where it is called);
// numbers, + - * / %, comparisons, AND OR NOT, and SPL's functions of numbers but ATAN2; sr, bpm and pos (the song's
// sixteenths) read. tap(LINE, SECONDS) is the line that far back (between samples, the two either side), write(LINE,
// X) puts this sample's into it, once a sample. Anything else (strings, lists, reads of the song, commands) is not in an
// effect. What depends only on the knobs, sr and bpm is worked out once a chunk, before the region; the rest in it.
// SPL runs the block (S88Spl.block) as a call of the `effects` library (ui/spl/effects.spl): design.program puts the
// program in the song's designs, the block as written kept on it (its SPL view). reference() writes the same block as a
// plain SPL script over a list of samples: what the program is held to (tests/spl.test.mjs).
//
// A `voice NAME ... end` block (spec 74.1) is the same language compiled to a LIVE voice's program (52): straight code,
// run a sample a call, no region and no lines, 256 instructions at most. It reads `phase` (the note's, 0 to 1 a
// cycle), `gate` (1 held, 0 let go) and `velocity` (0 to 1), and `sr`, the samples a cycle (256 as it is printed: a
// time in seconds is in cycles, a frequency in harmonics); sets `out`, what is heard. Four knobs at most, the first the
// operator's SHAPE.
'use strict';
(function () {
  const MC = window.S88Micro;
  /** @param {number} line @param {string} m */
  const bad = (line, m) => { const e = /** @type {Error & { line: number }} */ (new Error(m)); e.line = line; return e; };
  const MAX_KNOBS = 16, MAX_LINES = 8, MAX_UNROLL = 64, MAX_INLINE = 8;
  // what a body reads: the chunk's (K4 SR, K5 BPM, K7 POS) and the sample's
  const READS = /** @type {Record<string, number>} */ ({ sr: 4, bpm: 5, pos: 7 });
  const IO = ['left', 'right'];
  // (a voice's: the rate, its key and its phase; what it sets)
  const VREADS = /** @type {Record<string, number>} */ ({ sr: 4, bpm: 5 }), VKEY = ['phase', 'gate', 'velocity'], VIO = ['out'], VOICE_KNOBS = ['SHAPE', 'K2', 'K3', 'K4'];
  const IDX = /** @type {Record<string, number>} */ (Object.fromEntries(MC.OPS.map((/** @type {any[]} */ o, /** @type {number} */ i) => [o[0], i])));
  // SPL's functions of numbers an effect has, [fewest arguments, most]
  const FNS = /** @type {Record<string, [number, number]>} */ ({ min: [2, 8], max: [2, 8], floor: [1, 1], round: [1, 1], ceil: [1, 1], abs: [1, 1], sign: [1, 1], sqrt: [1, 1],
    sin: [1, 1], cos: [1, 1], tan: [1, 1], exp: [1, 1], log: [1, 1], log2: [1, 1], pow: [2, 2], clamp: [3, 3] });
  const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
  // (each worked out at once where every argument is a number: as SPL's own)
  const CF = /** @type {Record<string, (...a: number[]) => number>} */ ({ min: Math.min, max: Math.max, floor: Math.floor, round: Math.round, ceil: Math.ceil, abs: Math.abs, sign: Math.sign,
    sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, log: Math.log, log2: Math.log2, pow: Math.pow, clamp: (x, lo, hi) => Math.max(lo, Math.min(hi, x)) });

  /**
   * A block read and compiled: { name, about, prog, knobs (as the code names them), lines ([name, secs]), states
   * ([name, start]), main (the body's lines, its DEFs apart), defs (theirs) }, or an Error thrown at its line.
   * @param {string} name @param {{ line: number, text: string }[]} lines @param {number} at the block's line @param {string} [text] the block as written
   * @param {boolean} [voice] a voice's block (74.1), not an effect's
   */
  function read(name, lines, at, text, voice) {
    const SP = window.S88Spl;
    /** @type {string[]} */ const knobs = []; /** @type {number[]} */ const defaults = [];
    /** @type {[string, number][]} */ const lns = []; /** @type {[string, number][]} */ const states = [];
    let about = '', started = false;
    const taken = (/** @type {string} */ n) => knobs.includes(n) || lns.some(l => l[0] === n) || states.some(s => s[0] === n);
    const word = (/** @type {string} */ n, /** @type {number} */ line) => {
      if (!NAME.test(n)) throw bad(line, 'A NAME IS A WORD');
      if (SP.KEYWORDS.includes(n) || SP.FUNCS.includes(n) || READS[n] != null || IO.includes(n) || VKEY.includes(n) || VIO.includes(n) || n === 'tap' || n === 'write') throw bad(line, n.toUpperCase() + ' IS A WORD OF SPL\'S: ANOTHER NAME');
      if (taken(n)) throw bad(line, n.toUpperCase() + ' TWICE');
      return n;
    };
    /** @type {string[]} */ const body = []; // (the lines SPL parses: a header's blank, so a line is where it was)
    for (const l of lines) {
      const t = l.text.replace(/#.*$/, '').trim();
      let m = /^about\s+"([^"]*)"$/i.exec(l.text.trim());
      if (m && !started) { about = m[1].toUpperCase().slice(0, 160); body.push(''); continue; }
      m = /^(knob|line|state)\s+(\S+)\s*(?:=\s*(-?[0-9.]+(?:e[+-]?\d+)?))?$/i.exec(t);
      if (m) {
        if (started) throw bad(l.line, 'THE KNOBS, LINES AND STATES COME FIRST');
        const kind = m[1].toLowerCase(), n = word(m[2], l.line), v = m[3] == null ? NaN : +m[3];
        if (kind === 'knob') {
          if (knobs.length >= (voice ? 4 : MAX_KNOBS)) throw bad(l.line, voice ? '4 KNOBS AT MOST IN A VOICE' : MAX_KNOBS + ' KNOBS AT MOST');
          const d = m[3] == null ? 50 : v; if (!(d >= 0 && d <= 100)) throw bad(l.line, 'A KNOB STARTS AT 0 TO 100');
          knobs.push(n); defaults.push(Math.round(d));
        } else if (kind === 'line') {
          if (voice) throw bad(l.line, 'A VOICE HAS NO LINES');
          if (lns.length >= MAX_LINES) throw bad(l.line, MAX_LINES + ' LINES AT MOST');
          if (!(v > 0)) throw bad(l.line, 'LINE NAME = SECONDS');
          lns.push([n, v]);
        } else {
          if (!Number.isFinite(v)) throw bad(l.line, 'STATE NAME = A NUMBER');
          states.push([n, v]);
        }
        body.push(''); continue;
      }
      if (!started && /^(knob|line|state)\s+[A-Za-z_]/i.test(t)) throw bad(l.line, ({ knob: 'KNOB NAME = 0 TO 100', line: 'LINE NAME = SECONDS', state: 'STATE NAME = A NUMBER' })[/** @type {'knob'} */ (t.split(/\s/)[0].toLowerCase())]);
      if (!started && /^about(\s|$)/i.test(t)) throw bad(l.line, 'ABOUT "WHAT IT IS"');
      if (t) started = true;
      body.push(l.text);
    }
    const secs = lns.reduce((a, l) => a + l[1], 0);
    if (secs > MC.LINE_SECS + 1e-9) throw bad(at, 'LINES OF ' + MC.LINE_SECS + ' SECONDS IN ALL AT MOST');
    const r = SP.parse(body.join('\n'));
    const lineOf = (/** @type {number} */ k) => (lines[k - 1] || { line: at }).line;
    if (!r.ok) throw bad(lineOf(r.line || 1), r.error || 'ERROR');
    if (r.uses && r.uses.length) throw bad(at, voice ? 'A VOICE USES NO LIBRARY' : 'AN EFFECT USES NO LIBRARY');
    const prog = compile(String(name).toUpperCase().slice(0, 24), about, knobs, defaults, lns, states, r.prog || [], r.defs || {}, lineOf, at, !!voice);
    if (text) prog.spl = text.slice(0, 20000);
    // the body apart from its DEFs (each to its END), for the reference script
    /** @type {string[]} */ const main = [], defs = []; let depth = 0, inDef = false;
    for (const s of body) {
      const opens = /^\s*(if|repeat|for|while|def)\b/.test(s), ends = /^\s*end\s*(#.*)?$/.test(s);
      if (!inDef && depth === 0 && /^\s*def\b/.test(s)) inDef = true;
      (inDef ? defs : main).push(s);
      if (opens) ++depth; else if (ends && --depth === 0 && inDef) inDef = false;
    }
    return { name: prog.name, about, prog, knobs, lines: lns, states, main, defs };
  }

  /**
   * The body compiled: the program. Each value is a constant ({ c }) or a scalar register ({ r, ch }: ch, known once a
   * chunk); b marks a comparison's (SPL keeps those apart from numbers).
   * @param {string} name @param {string} about @param {string[]} knobs @param {number[]} defaults @param {[string, number][]} lns
   * @param {[string, number][]} states @param {any[]} prog @param {Record<string, any>} defs @param {(k: number) => number} lineOf @param {number} at
   * @param {boolean} voice a LIVE voice's program (74.1): straight code a sample a call, its key and phase read, out heard
   * @returns {MicroProg}
   */
  function compile(name, about, knobs, defaults, lns, states, prog, defs, lineOf, at, voice) {
    const WHAT = voice ? 'A VOICE' : 'AN EFFECT';
    /** @typedef {{ c: number, b?: boolean } | { r: number, ch: boolean, b?: boolean }} Val */
    /** @typedef {{ kind: string, v: Val, at?: number, lazy?: () => Val }} Ent */
    /** @type {(string | number)[][]} */ const pre = [], body = [];
    /** @type {number[]} */ const init = [0, 0, 0, 0, 0, 0, 0, 0];
    let nk = 8, line = at, inIf = 0, inlined = 0;
    const alloc = () => { if (!voice && nk === MC.KP5) nk = MC.KP5 + MC.NKNOB - 4; if (nk >= (voice ? MC.NK3 : MC.NK)) throw bad(line, voice ? 'TOO MANY VALUES FOR ONE VOICE' : 'TOO MANY VALUES FOR ONE EFFECT'); init[nk] = 0; return nk++; };
    /** @param {boolean} ch @param {string} op @param {number} d @param {number} [a] @param {number} [b] @param {number} [imm] */
    const emit = (ch, op, d, a = 0, b = 0, imm) => { const c = /** @type {(string | number)[]} */ ([op, d, a, b]); if (imm != null) c.push(imm); (ch ? pre : body).push(c); return d; };
    /** @type {Map<number, number>} */ const consts = new Map();
    /** a value's register: a constant set once a chunk @param {Val} v @returns {{ r: number, ch: boolean }} */
    const reg = v => {
      if (!('c' in v)) return v;
      let r = consts.get(v.c); if (r == null) { r = alloc(); emit(true, 'KSET', r, 0, 0, v.c); consts.set(v.c, r); }
      return { r, ch: true };
    };
    const isC = (/** @type {Val} */ v) => 'c' in v;
    const chOf = (/** @type {Val[]} */ ...vs) => vs.every(v => 'c' in v || v.ch);
    /** an instruction of two values into a new register @param {string} op @param {Val} a @param {Val} [b] @param {number} [imm] @returns {Val} */
    const op2 = (op, a, b, imm) => { const ch = b ? chOf(a, b) : chOf(a), ra = reg(a), rb = b ? reg(b) : { r: 0 }, d = alloc(); emit(ch, op, d, ra.r, rb.r, imm); return { r: d, ch }; };
    const opI = (/** @type {string} */ op, /** @type {Val} */ a, /** @type {number} */ imm) => op2(op, a, undefined, imm);
    // (a value 1 where x is below 0, else 0: x's sign, -1 where below, then 0 or -1, then 1 or 0)
    /** @param {Val} x a register this may change */
    const ltz = x => {
      const v = /** @type {{ r: number, ch: boolean }} */ (x), m1 = reg({ c: -1 }), z = reg({ c: 0 });
      emit(v.ch, 'KIFNEG', v.r, m1.r); emit(v.ch, 'KMIN', v.r, v.r, z.r); emit(v.ch, 'KMULI', v.r, v.r, 0, -1); return { r: v.r, ch: v.ch, b: true };
    };
    const lt = (/** @type {Val} */ a, /** @type {Val} */ b) => isC(a) && isC(b) ? { c: +(a.c < b.c), b: true } : ltz(op2('KSUB', a, b));
    const nz = (/** @type {Val} */ x) => { if (isC(x)) return { c: +(x.c !== 0 && !Number.isNaN(x.c)), b: true }; const n = opI('KMULI', x, -1); const v = /** @type {{ r: number, ch: boolean }} */ (n); emit(v.ch, 'KMIN', v.r, v.r, reg(x).r); return ltz(n); }; // (-|x| below 0)
    const not = (/** @type {Val} */ x) => { const t = x.b ? x : nz(x); return isC(t) ? { c: 1 - t.c, b: true } : Object.assign(add(neg(t), { c: 1 }), { b: true }); };
    const bool = (/** @type {Val} */ x) => x.b ? x : nz(x);
    /** @param {Val} a @param {Val} b @returns {Val} */
    const add = (a, b) => isC(a) && isC(b) ? { c: a.c + b.c } : isC(b) ? opI('KADDI', a, b.c) : isC(a) ? opI('KADDI', b, a.c) : op2('KADD', a, b);
    const neg = (/** @type {Val} */ a) => isC(a) ? { c: -a.c } : opI('KMULI', a, -1);
    const sub = (/** @type {Val} */ a, /** @type {Val} */ b) => isC(a) && isC(b) ? { c: a.c - b.c } : isC(b) ? opI('KADDI', a, -b.c) : op2('KSUB', a, b);
    const mul = (/** @type {Val} */ a, /** @type {Val} */ b) => isC(a) && isC(b) ? { c: a.c * b.c } : isC(b) ? opI('KMULI', a, b.c) : isC(a) ? opI('KMULI', b, a.c) : op2('KMUL', a, b);
    const div = (/** @type {Val} */ a, /** @type {Val} */ b) => { if (isC(b) && b.c === 0) throw bad(line, 'DIVIDED BY 0'); return isC(a) && isC(b) ? { c: a.c / b.c } : op2('KDIV', a, b); };
    const mod = (/** @type {Val} */ a, /** @type {Val} */ b) => {
      if (isC(b) && b.c === 0) throw bad(line, 'DIVIDED BY 0');
      if (isC(a) && isC(b)) return { c: ((a.c % b.c) + b.c) % b.c };
      const q = op2('KDIV', a, b), v = /** @type {{ r: number, ch: boolean }} */ (q); emit(v.ch, 'KFLOOR', v.r, v.r); return sub(a, mul(q, b));
    };
    const floor = (/** @type {Val} */ a) => isC(a) ? { c: Math.floor(a.c) } : opI('KFLOOR', a, 0);
    /** a choice: c 1 or 0 between a and b, exactly (c a + (1 - c) b) @param {Val} c @param {Val} nc 1 - c @param {Val} a @param {Val} b */
    const pick = (c, nc, a, b) => isC(c) ? (c.c ? a : b) : Object.assign(add(mul(a, c), mul(b, nc)), a.b && b.b ? { b: true } : {});
    const fn = (/** @type {Val} */ a, /** @type {number} */ k, /** @type {number} */ scale) => { const x = scale === 1 ? a : mul(a, { c: scale }); return opI('KFN', x, k); };
    const want = (/** @type {Val} */ v, /** @type {string} */ o) => { if (v.b) throw bad(line, o + ' WANTS NUMBERS'); return v; };

    /** an expression @param {any} e @param {Map<string, Ent>} env @returns {Val} */
    function ex(e, env) {
      switch (e.k) {
        case 'lit':
          if (typeof e.v === 'number') return { c: e.v };
          if (typeof e.v === 'boolean') return { c: e.v ? 1 : 0, b: true };
          throw bad(line, WHAT + ' IS NUMBERS ONLY');
        case 'var': {
          const n = env.get(e.n);
          if (!n) throw bad(line, 'NO NAME ' + e.n.toUpperCase());
          if (n.lazy) return n.lazy();
          if (n.kind === 'line') throw bad(line, 'A LINE IS READ BY TAP(' + e.n.toUpperCase() + ', SECONDS)');
          return n.v;
        }
        case 'neg': return neg(want(ex(e.a, env), 'MINUS'));
        case 'not': return not(ex(e.a, env));
        case 'bin': {
          const o = e.o, a = ex(e.a, env), b = ex(e.b, env);
          if (o === 'and') { const x = bool(a), y = bool(b); return isC(x) && isC(y) ? { c: x.c * y.c, b: true } : Object.assign(op2('KMIN', x, y), { b: true }); }
          if (o === 'or') { const x = bool(a), y = bool(b); return isC(x) && isC(y) ? { c: Math.max(x.c, y.c), b: true } : Object.assign(op2('KMAX', x, y), { b: true }); }
          if (o === '==' || o === '!=') { if (a.b !== b.b) return { c: o === '!=' ? 1 : 0, b: true }; const d = isC(a) && isC(b) ? { c: +(a.c !== b.c), b: true } : nz(sub(a, b)); return o === '!=' ? d : not(d); }
          want(a, o); want(b, o);
          switch (o) {
            case '<': return lt(a, b);
            case '>': return lt(b, a);
            case '<=': return not(lt(b, a));
            case '>=': return not(lt(a, b));
            case '+': return add(a, b);
            case '-': return sub(a, b);
            case '*': return mul(a, b);
            case '/': return div(a, b);
            case '%': return mod(a, b);
          }
          throw bad(line, 'WHAT IS ' + o + '?');
        }
        case 'fn': {
          const f = FNS[e.f]; if (!f) throw bad(line, 'NO ' + e.f.toUpperCase() + ' IN ' + WHAT);
          if (e.args.length < f[0] || e.args.length > f[1]) throw bad(line, e.f.toUpperCase() + ' TAKES ' + (f[0] === f[1] ? f[0] : f[0] + ' OR MORE'));
          const a = /** @type {Val[]} */ (e.args.map((/** @type {any} */ x) => want(ex(x, env), e.f.toUpperCase())));
          if (a.every(isC)) return { c: CF[e.f](...a.map(x => /** @type {{ c: number }} */ (x).c)) };
          switch (e.f) {
            case 'min': case 'max': return a.slice(1).reduce((x, y) => op2(e.f === 'min' ? 'KMIN' : 'KMAX', x, y), a[0]);
            case 'clamp': return op2('KMIN', op2('KMAX', a[0], a[1]), a[2]); // (as SPL's: max(lo, min(hi, x)))
            case 'floor': return floor(a[0]);
            case 'round': return floor(add(a[0], { c: 0.5 }));
            case 'ceil': return neg(floor(neg(a[0])));
            case 'abs': return op2('KMAX', a[0], neg(a[0]));
            case 'sign': return sub(Object.assign({}, lt({ c: 0 }, a[0]), { b: false }), Object.assign({}, lt(a[0], { c: 0 }), { b: false }));
            case 'sqrt': return fn(a[0], 6, 1);
            case 'sin': return fn(a[0], 4, 1 / (2 * Math.PI));
            case 'cos': return fn(a[0], 5, 1 / (2 * Math.PI));
            case 'tan': return fn(a[0], 7, 1 / Math.PI);
            case 'exp': return fn(a[0], 1, Math.LOG2E);
            case 'log': return mul(fn(a[0], 0, 1), { c: Math.LN2 });
            case 'log2': return fn(a[0], 0, 1);
            case 'pow': return op2('KPOW', a[0], a[1]);
          }
          throw bad(line, 'NO ' + e.f.toUpperCase() + ' IN AN EFFECT');
        }
        case 'call': {
          if (e.f === 'tap') {
            if (voice) throw bad(line, 'A VOICE HAS NO LINES');
            if (e.args.length !== 2) throw bad(line, 'TAP(LINE, SECONDS)');
            const ln = e.args[0].k === 'var' ? env.get(e.args[0].n) : null; if (!ln || ln.kind !== 'line') throw bad(line, 'TAP(LINE, SECONDS): A LINE OF THE EFFECT\'S');
            const d = reg(mul(want(ex(e.args[1], env), 'TAP'), { r: READS.sr, ch: true })), r = alloc();
            emit(false, 'BK', 4, d.r); emit(false, 'DTAP', 5, 4, /** @type {number} */ (ln.at)); emit(false, 'KLAST', r, 5); return { r, ch: false };
          }
          if (e.f === 'write') throw bad(line, voice ? 'A VOICE HAS NO LINES' : 'WRITE(LINE, X) ON A LINE OF ITS OWN');
          return inline(e, env);
        }
      }
      throw bad(line, WHAT + ' IS NUMBERS ONLY');
    }
    /** a DEF written in where it is called: its inputs its only names, its value its last line's RETURN @param {any} e @param {Map<string, Ent>} env @returns {Val} */
    function inline(e, env) {
      const d = defs[e.f]; if (!d) throw bad(line, 'NO FUNCTION ' + e.f.toUpperCase());
      if (d.ps.length !== e.args.length) throw bad(line, e.f.toUpperCase() + ' TAKES ' + d.ps.length);
      if (inlined >= MAX_INLINE) throw bad(line, 'CALLS ' + MAX_INLINE + ' DEEP AT MOST IN AN EFFECT');
      const args = e.args.map((/** @type {any} */ x) => ex(x, env)), own = /** @type {Map<string, Ent>} */ (new Map()), keep = line, keepIf = inIf;
      d.ps.forEach((/** @type {string} */ p, /** @type {number} */ i) => own.set(p, { kind: 'let', v: args[i] }));
      const last = d.body[d.body.length - 1];
      if (!last || last.k !== 'return' || !last.e) throw bad(lineOf(d.line), 'A FUNCTION OF AN EFFECT ENDS IN RETURN AND A VALUE');
      ++inlined; inIf = 1; // (inside a function, no WRITE: its line is not its to see)
      try { sts(d.body.slice(0, -1), own); line = last.line; return ex(last.e, own); } finally { --inlined; inIf = keepIf; line = keep; }
    }
    /** statements @param {any[]} list @param {Map<string, Ent>} env */
    function sts(list, env) {
      for (const s of list) {
        line = lineOf(s.line);
        switch (s.k) {
          case 'let':
            if (env.has(s.n)) throw bad(line, s.n.toUpperCase() + ' IS ALREADY MADE');
            env.set(s.n, { kind: 'let', v: ex(s.e, env) }); break;
          case 'set': {
            const n = env.get(s.n); if (!n) throw bad(line, 'NO NAME ' + s.n.toUpperCase());
            if (!['let', 'state', 'io'].includes(n.kind)) throw bad(line, s.n.toUpperCase() + ' IS ' + (n.kind === 'knob' ? 'A KNOB' : n.kind === 'line' ? 'A LINE' : 'READ ONLY') + ': NOT SET');
            env.set(s.n, Object.assign({}, n, { v: ex(s.e, env) })); break;
          }
          case 'if': {
            const c = bool(ex(s.e, env));
            if (isC(c)) { const own = new Map(env); ++inIf; sts(c.c ? s.yes : s.no, own); --inIf; for (const k of env.keys()) env.set(k, /** @type {Ent} */ (own.get(k))); break; }
            const yes = new Map(env), no = new Map(env); ++inIf; sts(s.yes, yes); sts(s.no, no); --inIf;
            line = lineOf(s.line);
            const nc = sub({ c: 1 }, c);
            for (const [k, e0] of env) { const a = /** @type {Ent} */ (yes.get(k)), b = /** @type {Ent} */ (no.get(k)); if (a.v !== b.v) env.set(k, Object.assign({}, e0, { v: pick(c, nc, a.v, b.v) })); }
            break;
          }
          case 'repeat': {
            const n = ex(s.e, env);
            if (!isC(n) || n.b || !(n.c >= 0) || n.c > MAX_UNROLL) throw bad(line, 'REPEAT IN ' + WHAT + ': A NUMBER, 0 TO ' + MAX_UNROLL + ' (IT IS WRITTEN OUT)');
            for (let i = 0; i < Math.floor(n.c); ++i) {
              const own = new Map(env); if (s.as) own.set(s.as, { kind: 'const', v: { c: i } });
              sts(s.body, own); for (const k of env.keys()) env.set(k, /** @type {Ent} */ (own.get(k)));
            }
            break;
          }
          case 'expr': {
            const e = s.e;
            if (e.k === 'call' && e.f === 'write') {
              if (voice) throw bad(line, 'A VOICE HAS NO LINES');
              if (e.args.length !== 2) throw bad(line, 'WRITE(LINE, X)');
              const ln = e.args[0].k === 'var' ? env.get(e.args[0].n) : null; if (!ln || ln.kind !== 'line') throw bad(line, 'WRITE(LINE, X): A LINE OF THE EFFECT\'S');
              if (inIf) throw bad(line, 'WRITE A LINE OUTSIDE AN IF OR A FUNCTION, ONCE A SAMPLE');
              if (written.has(/** @type {number} */ (ln.at))) throw bad(line, 'A LINE IS WRITTEN ONCE A SAMPLE');
              written.add(/** @type {number} */ (ln.at));
              const x = reg(want(ex(e.args[1], env), 'WRITE')); emit(false, 'BK', 4, x.r); emit(false, 'DWRITE', /** @type {number} */ (ln.at), 4); break;
            }
            ex(e, env); break;
          }
          case 'return': throw bad(line, 'RETURN ENDS A FUNCTION, ON ITS LAST LINE');
          default: throw bad(line, 'NOT IN ' + WHAT + ': ' + (({ cmd: 'A COMMAND', put: 'SETTING A PART' })[/** @type {'cmd'} */ (s.k)] || String(s.k).toUpperCase()));
        }
      }
    }
    // the names a body starts with: the knobs (P1..P4 K0..K3, P5..P16 K128..K139, 0 to 1), the chunk's, the lines, the
    // states (each its register, kept), left and right (the sample, from B0 and B1)
    /** @type {Map<string, Ent>} */ const env = new Map();
    knobs.forEach((k, i) => env.set(k, { kind: 'knob', v: { r: i < 4 ? i : MC.KP5 + i - 4, ch: true } }));
    const RD = voice ? VREADS : READS;
    for (const k of Object.keys(RD)) env.set(k, { kind: 'read', v: { r: RD[k], ch: true } });
    lns.forEach(([n], i) => env.set(n, { kind: 'line', v: { c: 0 }, at: i }));
    /** @type {Map<string, number>} */ const sreg = new Map();
    for (const [n, v] of states) { const r = alloc(); init[r] = v; sreg.set(n, r); env.set(n, { kind: 'state', v: { r, ch: false } }); }
    if (voice) { // (74.1) the key and the phase, each read once where it is first wanted (KNOTE only where the key is: version 2)
      /** @type {Record<string, Val>} */ const got = {};
      VKEY.forEach((k, j) => env.set(k, { kind: 'read', v: { c: 0 }, lazy: () => got[k] || (got[k] = (() => { const r = alloc(); if (j === 0) emit(false, 'KLAST', r, 0); else emit(false, 'KNOTE', r, 0, 0, j - 1); return { r, ch: false }; })()) }));
      env.set('out', { kind: 'io', v: { c: 0 } });
    } else {
      const inL = alloc(), inR = alloc();
      emit(false, 'KLAST', inL, 0); emit(false, 'KLAST', inR, 1);
      env.set('left', { kind: 'io', v: { r: inL, ch: false } }); env.set('right', { kind: 'io', v: { r: inR, ch: false } });
    }
    /** @type {Set<number>} */ const written = new Set();
    sts(prog, env);
    line = at;
    // what goes out, before a state it reads is set for the next sample: a voice's OUT into B0 and B1, an effect's left and right into B2 and B3
    for (const [i, n] of (voice ? VIO : IO).entries()) { const v = /** @type {Ent} */ (env.get(n)).v; if (v.b) throw bad(at, n.toUpperCase() + ' IS A NUMBER, NOT A COMPARISON'); const o = reg(v).r; if (voice) { emit(false, 'BK', 0, o); emit(false, 'BK', 1, o); } else emit(false, 'BK', 2 + i, o); }
    // the states set for the next sample: each its new value, through a copy where it is another state's old one
    const sets = states.map(([n]) => [/** @type {number} */ (sreg.get(n)), /** @type {Ent} */ (env.get(n)).v]).filter(([r, v]) => !(!isC(/** @type {Val} */ (v)) && /** @type {any} */ (v).r === r));
    const olds = new Set(sreg.values());
    const moved = sets.map(([r, v]) => [r, !isC(/** @type {Val} */ (v)) && olds.has(/** @type {any} */ (v).r) ? opI('KMULI', /** @type {Val} */ (v), 1) : v]);
    for (const [r, v] of moved) { const x = /** @type {Val} */ (v); if (isC(x)) emit(false, 'KSET', /** @type {number} */ (r), 0, 0, x.c); else emit(false, 'KMOV', /** @type {number} */ (r), x.r); }
    if (voice) return voiceProg(name, about, knobs, defaults, init, nk, pre, body, at);
    const code = pre.concat([['SAMPLE', 0, 0, 0]], body, [['END', 0, 0, 0], ['BMOV', 0, 2], ['BMOV', 1, 3]]);
    const names = knobs.map(k => k.toUpperCase().slice(0, 10)); while (names.length < 4) names.push('P' + (names.length + 1));
    const dflt = defaults.slice(); while (dflt.length < names.length) dflt.push(50);
    /** @type {MicroProg} */
    const p = { mc: 4, name, knobs: names, defaults: dflt, lines: lns.map(l => l[1]), init: init.map(x => x || 0), code, tool: 'MUSIC EFFECT' };
    if (about) p.about = about;
    const v = MC.verify(p);
    if (!v.ok) throw bad(at, 'IT DOES NOT FIT THE DSP-88: ' + v.error);
    p.cost = v.cost;
    return p;
  }

  /**
   * (74.1) a voice's program: what it computes, OUT into B0 and B1 (the machine's L and R); no region, run a sample
   * a call. The version the earliest whose instructions and registers it uses; 256 instructions at most (MAXLIVE).
   * @param {string} name @param {string} about @param {string[]} knobs @param {number[]} defaults @param {number[]} init @param {number} nk
   * @param {(string | number)[][]} pre @param {(string | number)[][]} body @param {number} at
   * @returns {MicroProg}
   */
  function voiceProg(name, about, knobs, defaults, init, nk, pre, body, at) {
    const code = pre.concat(body);
    if (code.length > MC.MAXLIVE) throw bad(at, 'IT DOES NOT FIT A LIVE VOICE: ' + code.length + ' STEPS, ' + MC.MAXLIVE + ' AT MOST');
    const mc = Math.max(nk > MC.NK1 ? 2 : 1, code.reduce((v, c) => Math.max(v, +(MC.OPS[IDX[/** @type {string} */ (c[0])]][9] || 1)), 1));
    const names = knobs.map(k => k.toUpperCase().slice(0, 10)); while (names.length < 4) names.push(VOICE_KNOBS[names.length]);
    const dflt = defaults.slice(); while (dflt.length < 4) dflt.push(dflt.length ? 50 : 0);
    /** @type {MicroProg} */
    const p = { mc, name, knobs: names, defaults: dflt, lines: [], init: init.slice(0, nk).map(x => x || 0), code, tool: 'VOICE' };
    if (about) p.about = about;
    const v = MC.verify(p);
    if (!v.ok) throw bad(at, 'IT DOES NOT FIT THE DSP-88: ' + v.error);
    p.cost = v.cost;
    return p;
  }

  /**
   * The block as a plain SPL script over a list of samples: what the program is held to. A run says the left
   * samples, then the right, each a list. knobs 0 to 100 (as an insert's), sr, bpm; pos is 0.
   * @param {ReturnType<typeof read>} r @param {number[]} inL @param {number[]} inR @param {{ knobs?: number[], sr?: number, bpm?: number }} [o]
   */
  function reference(r, inL, inR, o = {}) {
    const sr = o.sr || 48000, num = (/** @type {number} */ x) => String(x), f32 = Math.fround;
    const out = ['spl 2'].concat(r.defs, [
      'def tap(ln, secs)', '  let n = len(ln.b)', '  let d = clamp(secs * ln.sr, 1, n - 2)', '  let i = floor(d)', '  let a = ln.b[(ln.w - i) % n]',
      '  return a + (ln.b[(ln.w - i - 1) % n] - a) * (d - i)', 'end',
      'def write(ln, x)', '  ln.b[ln.w] = x', '  ln.w = (ln.w + 1) % len(ln.b)', 'end',
      'let sr = ' + num(sr), 'let bpm = ' + num(o.bpm || 120), 'let pos = 0']);
    r.knobs.forEach((k, i) => out.push('let ' + k + ' = ' + num(f32(f32(Math.min(100, Math.max(0, o.knobs && o.knobs[i] != null ? o.knobs[i] : r.prog.defaults ? /** @type {number[]} */ (r.prog.defaults)[i] : 50))) / 100))));
    for (const [n, s] of r.lines) out.push('let ' + n + ' = {b: list(' + (Math.max(Math.floor(s * sr), MC.CHUNK) + 4) + ', 0), w: 0, sr: sr}');
    for (const [n, v] of r.states) out.push('let ' + n + ' = ' + num(v));
    out.push('let in_l_ = [' + Array.from(inL, x => num(f32(x))).join(', ') + ']', 'let in_r_ = [' + Array.from(inR, x => num(f32(x))).join(', ') + ']',
      'let out_l_ = []', 'let out_r_ = []', 'for left in in_l_ as n_', '  let right = in_r_[n_]');
    for (const l of r.main) out.push('  ' + l);
    out.push('  push(out_l_, left)', '  push(out_r_, right)', 'end', 'say out_l_', 'say out_r_');
    return out.join('\n') + '\n';
  }

  /**
   * (74.1) a voice's block as a plain SPL script over a list of phases: what its program is held to. A run says what
   * is heard, a list. knobs 0 to 100; sr the samples a cycle (256); gate a number or one a sample; velocity 0 to 1.
   * @param {ReturnType<typeof read>} r @param {number[]} phase @param {{ knobs?: number[], sr?: number, gate?: number | number[], velocity?: number }} [o]
   */
  function voiceReference(r, phase, o = {}) {
    const num = (/** @type {number} */ x) => String(x), f32 = Math.fround, g = o.gate == null ? 1 : o.gate;
    const out = ['spl 2'].concat(r.defs, ['let sr = ' + num(o.sr || 256), 'let bpm = 120', 'let velocity = ' + num(o.velocity == null ? 1 : o.velocity)]);
    r.knobs.forEach((k, i) => out.push('let ' + k + ' = ' + num(f32(f32(Math.min(100, Math.max(0, o.knobs && o.knobs[i] != null ? o.knobs[i] : r.prog.defaults ? /** @type {number[]} */ (r.prog.defaults)[i] : 50))) / 100))));
    for (const [n, v] of r.states) out.push('let ' + n + ' = ' + num(v));
    out.push('let ph_ = [' + Array.from(phase, x => num(f32(x))).join(', ') + ']', 'let gt_ = ' + (Array.isArray(g) ? '[' + g.map(num).join(', ') + ']' : 'none'),
      'let out_ = []', 'for phase in ph_ as n_', '  let gate = ' + (Array.isArray(g) ? 'gt_[n_]' : num(g)), '  let out = 0');
    for (const l of r.main) out.push('  ' + l);
    out.push('  push(out_, out)', 'end', 'say out_');
    return out.join('\n') + '\n';
  }

  /** a script's first block of a kind read (its lines found as SPL finds them), or an Error at its line @param {string} src @param {string} [word] effect (the default) or voice */
  function from(src, word = 'effect') {
    const W = word === 'voice' ? 'voice' : 'effect', U = W.toUpperCase();
    const ls = String(src).split('\n'), i = ls.findIndex(l => new RegExp('^\\s*' + W + '\\s+\\S').test(l));
    if (i < 0) throw bad(0, 'NO ' + U);
    const m = new RegExp('^\\s*' + W + '\\s+(?:"([^"]*)"|([A-Za-z_][A-Za-z0-9_]*))\\s*(#.*)?$').exec(ls[i]); if (!m) throw bad(i + 1, U + ' NAME');
    /** @type {{ line: number, text: string }[]} */ const lines = []; let depth = 0, n = i + 1;
    for (; n < ls.length; ++n) {
      const ends = /^\s*end\s*(#.*)?$/.test(ls[n]);
      if (ends && depth === 0) break;
      if (ends) --depth; else if (/^\s*(if|repeat|for|while|def)\b/.test(ls[n])) ++depth;
      lines.push({ line: n + 1, text: ls[n] });
    }
    if (n >= ls.length) throw bad(i + 1, U + ' WITHOUT END');
    let a = i; while (a > 0 && /^\s*#/.test(ls[a - 1])) --a; // (the comments just above it, as SPL keeps them)
    return read(m[1] != null ? m[1] : m[2], lines, i + 1, ls.slice(a, n + 1).map(l => l.replace(/\s+$/, '')).join('\n'), W === 'voice');
  }

  window.S88Effect = { FNS, READS, VREADS, read, from, reference, voiceReference };
  // SPL's block: effect NAME ... end, its body SPL
  if (window.S88Spl && window.S88Spl.block) window.S88Spl.block('effect', {
    nests: true,
    read: (/** @type {any[]} */ head, /** @type {{ line: number, text: string }[]} */ lines, /** @type {number} */ line, /** @type {string} */ text) => {
      if (head.length !== 1 || (head[0].t === 'id' && head[0].v.includes('.'))) throw bad(line, 'EFFECT NAME');
      return { lib: 'effects', calls: [['effect_build', read(String(head[0].v), lines, line, text).prog]] };
    },
  });
  // (74.1) voice NAME ... end: a LIVE voice's program, built as a VOICE design
  if (window.S88Spl && window.S88Spl.block) window.S88Spl.block('voice', {
    nests: true,
    read: (/** @type {any[]} */ head, /** @type {{ line: number, text: string }[]} */ lines, /** @type {number} */ line, /** @type {string} */ text) => {
      if (head.length !== 1 || (head[0].t === 'id' && head[0].v.includes('.'))) throw bad(line, 'VOICE NAME');
      return { lib: 'effects', calls: [['voice_build', read(String(head[0].v), lines, line, text, true).prog]] };
    },
  });
})();
