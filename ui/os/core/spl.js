// STELLATE 88 system software: SPL, the Stellate Programming Language (roadmap 5; docs/STELLATE88.md 53 and 54).
// A line language over the core's commands, not over the song's data: each statement a command by its id with its
// arguments, so every guard, refusal and tip holds, and a feature is scriptable the day its command exists. Around
// the commands, a small language for the machine's algorithms (54): variables, lists and maps, functions, loops,
// libraries, a random source that is the same each run, and reads of the song. Sandboxed (no JavaScript: commands,
// reads and the language only); run off the audio thread (the microcode is the real-time layer).
//
//   # a comment                          (to the end of the line)
//   let n = 4                            a variable: a number, a string, true, false, none, a list or a map
//   n = n + 1                            set again; xs[2] = 5, m.name = "A", m["two words"] = 1
//   song.bpm value=124                   a command: its id, then name=value arguments (an expression each)
//   repeat 4 as i ... end                a loop (i 0 to 3); `repeat n` without a name
//   for x in xs as i ... end             each item of a list (a string's letters, a map's names)
//   while n < 10 ... end                 a loop while it holds; break and continue in any loop
//   if n > 2 ... else ... end            a choice
//   def f(a, b) ... return a + b end     a function; called as f(1, 2), alone on a line or in an expression
//   let g = f                            a function's name alone is the function, as a value (the string "f")
//   call(g, 1, 2)                        a function called by its name: f(1, 2) (one that runs no command)
//   use "euclid"                         a library's functions, from the host (ui/spl/libraries/euclid.spl)
//   say "BARS " + n                      a line to the output
//   fail "WHY"                           stop here, with why
//   let m = {a: 1,                       a bracket left open goes on to the next lines, until it closes
//            b: [2, 3]}
//
// Expressions: numbers, "strings", true, false, none, names; [lists], {maps: 1, "of names": 2}; x[i], x.name;
// + - * / % (+ joins strings and lists), == != < <= > >=, and or not, parentheses; the functions of FUNCS and the
// script's own; reads of the song (song.bpm, song.tracks[2].name: a copy, never the song itself) and of where the
// machine is (here.track, here.page: what is chosen, from the host). A run stops at
// the first line that fails (a command refused says why, as the page would), or past its bounds (steps, commands, a
// list's length, how deep the calls go). The host gives the commands (exec, has, check, whyNot), the song and the
// libraries (lib); nothing else is reached. Compiled (spec 53.1): one front end, the IR (parse, check), and back ends:
// JavaScript for control code, and blocks (MANGLE) lowered to the microcode. Defines window.S88Spl.
(function () {
  'use strict';
  // (the work a run may do, in steps: a program's, and a line typed in THE CONSOLE's, a person waiting on it)
  const MAX_STEPS = 50000000, MAX_STEPS_LIVE = 5000000, MAX_CMDS = 5000, MAX_LOOP = 1048576, MAX_LEN = 65536, MAX_DEPTH = 256, MAX_LIBS = 128;
  const BAD_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
  const KEYWORDS = new Set(['let', 'repeat', 'as', 'end', 'if', 'elif', 'else', 'say', 'fail', 'and', 'or', 'not', 'true', 'false', 'song',
    'for', 'in', 'while', 'break', 'continue', 'def', 'return', 'use', 'none', 'here']);
  // a word SPL keeps for itself, said as such where a name was wanted (break, list, type: not a name of the script's)
  /** @param {any} t @returns {string} */
  const reserved = t => !t || t.t !== 'id' ? '' : KEYWORDS.has(t.v) ? t.v.toUpperCase() + ' IS A RESERVED WORD: PICK ANOTHER NAME'
    : FUNCS.has(t.v) ? t.v.toUpperCase() + ' IS RESERVED (ONE OF SPL\'S OWN FUNCTIONS): PICK ANOTHER NAME' : '';
  // blocks written in a notation of their own (a MANGLE's formulas, os/core/spl-mangle.js): WORD NAME ... END, the lines
  // between kept as written and read by the block's reader into calls of a library's functions: { lib, calls: [[f, ...values]] }
  // (text: the block as written, the comment lines just above it to its END: what a design made by it shows as its SPL)
  // (nests: its body is SPL, so an END closing an IF or a REPEAT inside it is the body's, not the block's)
  /** @type {Record<string, Parameters<S88SplApi['block']>[1]>} */
  const BLOCKS = Object.create(null);

  // ---------------------------------------------------------------- the words of a line
  // (sticky: each read where the last left off)
  const RE_NUM = /(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/iy, RE_ID = /[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*/y, RE_DOT = /\.([A-Za-z_][A-Za-z0-9_]*)/y, RE_OP = /==|!=|<=|>=|\?\?|\?\.|[-+*/%<>()=,\[\]{}:?]/y;
  /** @param {RegExp} re @param {string} s @param {number} i */
  const at = (re, s, i) => { re.lastIndex = i; return re.exec(s); };
  // (a line's words kept by its text, as read: a line met again, in a library or a script, a later run or the same
  // file again, is not read again. Words are never changed once made; a line that fails is not kept, so it says where)
  const TOKS = new Map(), MAX_TOKS = 16384;
  /** @param {string} s @param {number} line */
  function tokens(s, line) {
    let tk = TOKS.get(s);
    if (tk) return tk;
    tk = lex(s, line);
    if (TOKS.size >= MAX_TOKS) TOKS.clear();
    TOKS.set(s, tk);
    return tk;
  }
  // a character's kind, by its code: 1 a digit, 2 a letter or _, 3 space; the rest by what they are
  const CK = new Uint8Array(128);
  for (let c = 48; c < 58; ++c) CK[c] = 1;
  for (let c = 65; c < 91; ++c) { CK[c] = 2; CK[c + 32] = 2; }
  CK[95] = 2; CK[32] = 3; CK[9] = 3; CK[13] = 3;
  /** a line read into words (by the first character's kind, then the sticky patterns) @param {string} s @param {number} line */
  function lex(s, line) {
    const out = []; let i = 0;
    const err = (/** @type {string} */ m) => { throw spErr(line, m); };
    while (i < s.length) {
      const cc = s.charCodeAt(i), kind = cc < 128 ? CK[cc] : 0;
      if (kind === 3) { ++i; continue; }
      if (cc === 35) break; // (#: a comment, to the end)
      if (cc === 34) { // (a "string")
        let j = i + 1, v = '';
        while (j < s.length && s[j] !== '"') { if (s[j] === '\\' && j + 1 < s.length) { const e = s[j + 1]; v += e === 'n' ? '\n' : e === 't' ? '\t' : e; j += 2; } else v += s[j++]; }
        if (j >= s.length) err('Add " at the end of the text.'); out.push({ t: 'str', v }); i = j + 1; continue;
      }
      if (kind === 1 || (cc === 46 && i + 1 < s.length && CK[s.charCodeAt(i + 1)] === 1)) { // (a number: 4, 2.5, .5, 1e3)
        const num = /** @type {RegExpExecArray} */ (at(RE_NUM, s, i)); out.push({ t: 'num', v: +num[0] }); i += num[0].length; continue;
      }
      if (kind === 2) { const id = /** @type {RegExpExecArray} */ (at(RE_ID, s, i)); out.push({ t: 'id', v: id[0] }); i += id[0].length; continue; }
      if (cc === 46) { // (a part after ']' or ')': song.tracks[0].name)
        const dot = at(RE_DOT, s, i);
        if (dot) { out.push({ t: 'dot', v: dot[1] }); i += dot[0].length; continue; }
      }
      const op = at(RE_OP, s, i);
      if (op) { out.push({ t: 'op', v: op[0] }); i += op[0].length; continue; }
      err('WHAT IS ' + s[i] + '?');
    }
    return out;
  }
  // Tokenization already removes comments and protects quoted punctuation.
  /** @param {any[]} words @param {number} line @param {{open:string,close:string,line:number}[]} stack */
  function brackets(words,line,stack) {
    for (const t of words) if (t.t==='op') {
      const i='([{'.indexOf(t.v);
      if (i>=0) stack.push({open:t.v,close:')]}'[i],line});
      else if (')]}'.includes(t.v)) {
        const last=stack.pop();
        if (!last) throw spErr(line,'Remove the extra '+t.v);
        if (last.close!==t.v) throw spErr(line,'Use '+last.close+' instead of '+t.v+' to close '+last.open+' on line '+last.line);
      }
    }
  }
  /** @param {number} line @param {string} m */
  function spErr(line, m) { const e = /** @type {Error & {line: number}} */ (new Error(m)); e.line = line; return e; }

  // ---------------------------------------------------------------- the functions every script has
  // a random source the same on every run (mulberry32), seeded by seed(n); a run starts at seed 88
  const RNG = { s: 88 };
  const rand = () => { let t = (RNG.s = (RNG.s + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const isInt = Number.isInteger, hasOwn = Object.prototype.hasOwnProperty; // (held: a global read is slow in some hosts' realms)
  const isNum = (/** @type {any} */ x) => typeof x === 'number', isList = Array.isArray, isMap = (/** @type {any} */ x) => x != null && typeof x === 'object' && !Array.isArray(x);
  // The same curve runs in both directions. A typed measurement selects
  // the closest physical value among the 101 possible insert settings.
  /** @param {FaceControl} c @param {number} t */
  function controlNumber(c,t) {
    return c.scale==='exp'?c.low*Math.pow(c.high/c.low,t):
      c.scale==='powers'?c.low*2**((c.high>c.low?1:-1)*Math.round(t*Math.abs(Math.log2(c.high/c.low)))):
      c.scale==='choice'?c.low+Math.round(t*(c.high-c.low)):
      c.scale==='steps'?c.low+Math.floor(t*(c.high-c.low+0.99)):c.low+t*(c.high-c.low);
  }
  /** @param {string} unit */
  function knobUnits(unit) {
    return unit==='ms'?['ms','s']:unit==='Hz'?['Hz','kHz']:[unit];
  }
  /** @param {FaceControl} c @param {string} text */
  function knobValue(c,text) {
    const {low,high,unit,scale}=c||{};
    if (!unit || typeof unit!=='string' || !Number.isFinite(low) || !Number.isFinite(high) || !Number.isFinite(high-low) || !(high>low) ||
        (scale!=='linear' && !(scale==='exp' && low>0 && Number.isFinite(high/low))))
      return {error:'Use a whole number from 0 to 100 for this knob.'};
    const match=typeof text==='string' && /^([+-]?(?:\d+\.?\d*|\.\d+))\s*([a-z%]+|:1)$/i.exec(text.trim());
    const suffix=match && match[2].toLowerCase();
    const index=knobUnits(unit).findIndex(u=>u.toLowerCase()===suffix);
    const target=match && index>=0?Number(match[1])*(index===0?1:1000):NaN;
    if (!Number.isFinite(target) || target<low || target>high)
      return {error:'Use '+low+unit+' to '+high+unit+' in quotes or a whole number from 0 to 100.'};
    const ratio=scale==='exp'?Math.log(target/low)/Math.log(high/low):(target-low)/(high-low);
    const left=Math.max(0,Math.min(99,Math.floor(100*ratio)));
    return {value:target-controlNumber(c,left/100)<controlNumber(c,(left+1)/100)-target?left:left+1};
  }
  const NUMS = /** @type {Record<string, (...a: number[]) => number>} */ ({ min: Math.min, max: Math.max, floor: Math.floor, round: Math.round, abs: Math.abs, ceil: Math.ceil,
    float32: Math.fround, sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan2: Math.atan2, exp: Math.exp, log: Math.log, pow: Math.pow, sign: Math.sign,
    clamp: (x, lo, hi) => Math.max(lo, Math.min(hi, x)), log2: Math.log2 });
  /** @type {Record<string, (line: number, ...a: any[]) => any>} */
  const MORE = {
    knobvalue: (l,c,text) => {
      const result=knobValue(c,text);
      if (result.error) throw spErr(l,(typeof c?.label==='string'?c.label+'. ':'')+result.error);
      return result.value;
    },
    len: (l, x) => isList(x) || typeof x === 'string' ? x.length : isMap(x) ? Object.keys(x).length : 0,
    str: (l, x) => show(x), num: (l, x) => { const n = Number(x); if (!Number.isFinite(n)) throw spErr(l, 'NOT A NUMBER: ' + show(x)); return n; },
    upper: (l, s) => String(s).toUpperCase(), lower: (l, s) => String(s).toLowerCase(), trim: (l, s) => String(s).trim(),
    type: (l, x) => x == null ? 'none' : isList(x) ? 'list' : isMap(x) ? 'map' : typeof x === 'boolean' ? 'bool' : typeof x === 'number' ? 'number' : 'string',
    slice: (l, x, a, b) => { if (!isList(x) && typeof x !== 'string') throw spErr(l, 'SLICE WANTS A LIST OR A STRING'); return x.slice(a == null ? 0 : a, b == null ? undefined : b); },
    join: (l, x, sep) => { if (!isList(x)) throw spErr(l, 'JOIN WANTS A LIST'); return x.map(show).join(sep == null ? '' : String(sep)); },
    split: (l, s, sep) => cap(l, String(s).split(sep == null ? '' : String(sep))),
    keys: (l, m) => { if (!isMap(m)) throw spErr(l, 'KEYS WANTS A MAP'); return Object.keys(m); },
    has: (l, m, k) => isMap(m) ? Object.prototype.hasOwnProperty.call(m, String(k)) : isList(m) ? m.includes(k) : String(m).includes(String(k)),
    index: (l, x, v) => isList(x) ? x.indexOf(v) : String(x).indexOf(String(v)),
    push: (l, x, v) => { if (!isList(x)) throw spErr(l, 'PUSH WANTS A LIST'); if (x.length >= MAX_LEN) throw spErr(l, 'A LIST OF ' + MAX_LEN + ' AT MOST'); x.push(v); return x; },
    pop: (l, x) => { if (!isList(x)) throw spErr(l, 'POP WANTS A LIST'); return x.length ? x.pop() : null; },
    range: (l, a, b, st) => { if (b == null) { b = a; a = 0; } st = st == null ? 1 : st; if (!isNum(a) || !isNum(b) || !isNum(st) || st === 0) throw spErr(l, 'RANGE WANTS NUMBERS'); const o = []; for (let i = a; st > 0 ? i < b : i > b; i += st) { if (o.length >= MAX_LEN) throw spErr(l, 'A LIST OF ' + MAX_LEN + ' AT MOST'); o.push(i); } return o; },
    list: (l, n, v) => { if (!isNum(n) || n < 0 || n > MAX_LEN) throw spErr(l, 'A LIST OF 0 TO ' + MAX_LEN); return Array.from({ length: Math.floor(n) }, () => copy(v)); },
    sort: (l, x) => { if (!isList(x)) throw spErr(l, 'SORT WANTS A LIST'); return x.slice().sort((a, b) => isNum(a) && isNum(b) ? a - b : show(a) < show(b) ? -1 : show(a) > show(b) ? 1 : 0); },
    reverse: (l, x) => isList(x) ? x.slice().reverse() : String(x).split('').reverse().join(''),
    sum: (l, x) => { if (!isList(x) || !x.every(isNum)) throw spErr(l, 'SUM WANTS A LIST OF NUMBERS'); return x.reduce((a, b) => a + b, 0); },
    seed: (l, n) => { if (!isNum(n)) throw spErr(l, 'SEED WANTS A NUMBER'); RNG.s = n | 0; return null; },
    rand: () => rand(),
    randint: (l, a, b) => { if (!isNum(a) || !isNum(b)) throw spErr(l, 'RANDINT WANTS NUMBERS'); return a + Math.floor(rand() * (b - a + 1)); },
    pick: (l, x) => { if (!isList(x) || !x.length) throw spErr(l, 'PICK WANTS A LIST WITH SOMETHING IN IT'); return x[Math.floor(rand() * x.length)]; },
    copy: (l, x) => copy(x),
    fill: (l, d, g) => fill(l, d, g),
    // format("Turn {knob} up", {knob: "CUTOFF"}): a sentence with its values in place, which translates as one sentence
    format: (l, s, m) => { if (typeof s !== 'string' || !isMap(m)) throw spErr(l, 'FORMAT WANTS A STRING AND A MAP'); return s.replace(/\{([A-Za-z][A-Za-z0-9]*)\}/g, (a, k) => Object.prototype.hasOwnProperty.call(m, k) ? (typeof m[k] === 'string' ? m[k] : show(m[k])) : a); },
  };
  // (call(f, ...): a function given by its name; map/filter/find/any/all: list helpers over a function name)
  const ARR_FNS = new Set(['map', 'filter', 'find', 'any', 'all']);
  const FUNCS = new Set(Object.keys(NUMS).concat(Object.keys(MORE), ['call'], [...ARR_FNS]));
  /** @param {number} l @param {any[]} x */
  const cap = (l, x) => { if (x.length > MAX_LEN) throw spErr(l, 'A LIST OF ' + MAX_LEN + ' AT MOST'); return x; };
  /** a value as words: what SAY prints @param {any} x @returns {string} */
  function show(x) {
    if (x == null) return 'none';
    if (isList(x)) return '[' + x.map(v => typeof v === 'string' ? JSON.stringify(v) : show(v)).join(', ') + ']';
    if (isMap(x)) return '{' + Object.keys(x).map(k => k + ': ' + (typeof x[k] === 'string' ? JSON.stringify(x[k]) : show(x[k]))).join(', ') + '}';
    return String(x);
  }
  /** a default filled in by what is given (a preset written as what differs from its kind's: ui/spl/libraries/presets.spl): maps
   * field by field, the default's fields first in its order, then the fields it lacks in the order given; lists place
   * by place, a place not given the default's; anything else what is given @param {number} l @param {any} d @param {any} g @returns {any} */
  function fill(l, d, g, n = 0) {
    if (n > 32) throw spErr(l, 'FILL GOES 32 DEEP AT MOST');
    if (isMap(d) && isMap(g)) {
      /** @type {Record<string, any>} */ const o = {};
      for (const k of Object.keys(d)) if (!BAD_KEYS.has(k)) o[k] = Object.prototype.hasOwnProperty.call(g, k) ? fill(l, d[k], g[k], n + 1) : copy(d[k]);
      for (const k of Object.keys(g)) if (!BAD_KEYS.has(k) && !Object.prototype.hasOwnProperty.call(d, k)) o[k] = copy(g[k]);
      return o;
    }
    if (isList(d) && isList(g)) return cap(l, g.map((v, i) => i < d.length ? fill(l, d[i], v, n + 1) : copy(v)).concat(d.slice(g.length).map(v => copy(v))));
    return copy(g);
  }
  /** a value copied all the way down (a read of the song; a list or map handed on by copy()) @param {any} x @returns {any} */
  function copy(x, d = 0) {
    if (x == null || typeof x !== 'object') return x === undefined ? null : x;
    if (d > 32) return null;
    if (isList(x)) return x.map(v => copy(v, d + 1));
    /** @type {Record<string, any>} */ const o = {}; for (const k of Object.keys(x)) if (!BAD_KEYS.has(k)) o[k] = copy(x[k], d + 1); return o;
  }

  // ---------------------------------------------------------------- expressions (a small Pratt parser)
  const PREC = { '??': 0.5, or: 1, and: 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };
  /** @param {any[]} tk @param {number} line */
  function expr(tk, line) {
    let p = 0;
    const peek = () => tk[p], next = () => tk[p++];
    const is = (/** @type {string} */ v) => peek() && (peek().t === 'op' || peek().t === 'id') && peek().v === v;
    const want = (/** @type {string} */ v) => { if (!is(v)) throw spErr(peek()?.line || tk[p-1]?.line || line, 'WANTED ' + v); ++p; };
    /** the parts after a name or a value: [i], .name, and ?.name / ?.[i] @param {any} base @returns {any} */
    function postfix(base) {
      /** @type {any[]} */ const path = [];
      for (;;) {
        if (is('[')) { ++p; path.push(ternary()); want(']'); }
        else if (peek() && peek().t === 'dot') path.push(next().v);
        else if (is('?.')) {
          ++p;
          if (is('[')) { ++p; path.push(ternary()); want(']'); }
          else if (peek() && peek().t === 'id') { for (const seg of next().v.split('.')) path.push(seg); }
          else throw spErr(peek()?.line || line, 'WANTED A NAME OR [ AFTER ?.');
        }
        else break;
      }
      if (!path.length) return base;
      if (base.k === 'read') { base.path = base.path.concat(path); return base; }
      return { k: 'get', a: base, path };
    }
    /** @returns {any} */
    function atom() {
      const t = next(); if (!t) throw spErr(t?.line || line, 'AN EXPRESSION ENDS TOO SOON');
      if (t.t === 'num' || t.t === 'str') return { k: 'lit', v: t.v };
      if (t.t === 'op' && t.v === '(') { const e = ternary(); want(')'); return postfix(e); }
      if (t.t === 'op' && t.v === '-') return { k: 'neg', a: atom() };
      if (t.t === 'op' && t.v === '[') { const items = []; if (!is(']')) { items.push(ternary()); while (is(',')) { ++p; if (is(']')) break; items.push(ternary()); } } want(']'); return postfix({ k: 'list', items }); }
      if (t.t === 'op' && t.v === '{') {
        /** @type {[string, any][]} */ const kv = [];
        while (!is('}')) {
          const k = next(); if (!k || (k.t !== 'id' && k.t !== 'str') || (k.t === 'id' && k.v.includes('.'))) throw spErr(k?.line || line, 'A MAP\'S NAMES ARE WORDS OR "STRINGS"');
          if (BAD_KEYS.has(k.v)) throw spErr(k.line || line, 'NO NAME ' + k.v); want(':'); kv.push([k.v, ternary()]); if (!is('}')) want(',');
        }
        ++p; return postfix({ k: 'map', kv });
      }
      if (t.t === 'id' && t.v === 'not') return { k: 'not', a: bin(PREC.and) }; // (looser than a comparison: not a == b is not (a == b))
      if (t.t === 'id') {
        if (t.v === 'true' || t.v === 'false') return { k: 'lit', v: t.v === 'true' };
        if (t.v === 'none') { return { k: 'lit', v: null }; }
        if (is('(')) { // a function: one of FUNCS, or the script's own
          ++p; const args = []; if (!is(')')) { args.push(ternary()); while (is(',')) { ++p; args.push(ternary()); } } want(')');
          if (t.v.includes('.') || KEYWORDS.has(t.v)) throw spErr(t?.line || line, 'NO FUNCTION ' + t.v.toUpperCase());
          if (t.v === 'call') { if (!args.length) throw spErr(t?.line || line, 'CALL WANTS A FUNCTION: call(f, ...)'); return postfix({ k: 'dcall', f: args[0], args: args.slice(1) }); }
          if (ARR_FNS.has(t.v)) { if (args.length !== 2) throw spErr(t?.line || line, t.v.toUpperCase() + ' WANTS (LIST, FN)'); return postfix({ k: 'arrop', f: t.v, xs: args[0], fn: args[1] }); }
          if (FUNCS.has(t.v)) return postfix({ k: 'fn', f: t.v, args });
          return postfix({ k: 'call', f: t.v, args });
        }
        // a name, or a read of the song (song.a.b, then [i] and .c)
        const parts = t.v.split('.');
        if (parts[0] === 'song') return postfix({ k: 'read', path: parts.slice(1) });
        if (parts[0] === 'here') { return postfix({ k: 'read', path: parts.slice(1), here: true }); }
        if (KEYWORDS.has(parts[0])) throw spErr(t?.line || line, parts[0].toUpperCase() + ' IS A RESERVED WORD, NOT A NAME');
        if (parts.length > 1) { return postfix({ k: 'get', a: { k: 'var', n: parts[0] }, path: parts.slice(1) }); }
        return postfix({ k: 'var', n: t.v });
      }
      throw spErr(t?.line || line, 'WHAT IS ' + String(t.v) + '?');
    }
    /** @param {number} min @returns {any} */
    function bin(min) {
      const start=peek()?.line;
      let a = atom();
      for (;;) {
        const t = peek(); if (!t || (t.t !== 'op' && t.t !== 'id')) break;
        const pr = /** @type {Record<string, number>} */ (PREC)[t.v]; if (pr == null || pr <= min) break;
        ++p; a = { k: 'bin', o: t.v, a, b: bin(pr) };
      }
      if (start) a.line=start;
      return a;
    }
    /** @returns {any} */
    function ternary() {
      const start = peek()?.line;
      const a = bin(0);
      if (is('?')) {
        ++p;
        const y = ternary();
        want(':');
        const n = ternary();
        const node = { k: 'tern', e: a, y, n };
        if (start) node.line = start;
        return node;
      }
      return a;
    }
    const e = ternary();
    return { e, rest: tk.slice(p) };
  }

  // ---------------------------------------------------------------- statements
  /** @param {string} src @param {SplCommandCheck} [inspect] Optional editor check, without evaluating arguments.
   * @returns {ReturnType<S88SplApi['parse']>} */
  function parse(src, inspect) {
    const lines = String(src || '').split('\n');
    /** @type {any[]} */ const root = [];
    /** @type {any[]} */ const stack = [{ body: root, kind: 'root', line: 0 }];
    /** @type {Record<string, any>} */ const defs = Object.create(null);
    /** @type {string[]} */ const uses = [];
    /** @type {any} */ let raw = null; // (inside a block of another notation: its lines as written, to its END)
    try {
      for (let n = 0; n < lines.length; ++n) {
        if (raw) {
          const ends = /^\s*end\s*(#.*)?$/.test(lines[n]);
          if (BLOCKS[raw.word].nests) { // (a block whose body is SPL itself, an EFFECT's: its own IF, REPEAT, FOR, WHILE and DEF end inside it)
            if (ends && raw.depth > 0) { --raw.depth; raw.lines.push({ line: n + 1, text: lines[n] }); continue; }
            if (/^\s*(?:(?:if|repeat|for|while|def)\b|oversample\s+\S*\d)/.test(lines[n])) ++raw.depth;
          }
          if (!ends) { raw.lines.push({ line: n + 1, text: lines[n] }); continue; }
          const r = raw; raw = null; let made;
          const text = r.above.concat(r.lines.map((/** @type {{ text: string }} */ l) => l.text), [lines[n].replace(/\s+$/, '')]).join('\n');
          try { made = BLOCKS[r.word].read(r.head, r.lines, r.line, text); } catch (e) { const x = /** @type {any} */ (e); if (!x.line) x.line = r.line; throw x; }
          if (!uses.includes(made.lib)) uses.push(made.lib);
          for (const [f, ...args] of made.calls) r.body.push({ k: 'expr', line: r.line, e: { k: 'call', f, args: args.map(v => ({ k: 'fn', f: 'copy', args: [{ k: 'lit', v }] })) } });
          continue;
        }
        const line = n + 1; let tk = tokens(lines[n], line);
        // An open bracket continues an expression on the next line.
        const open = /** @type {{open:string,close:string,line:number}[]} */ ([]);
        brackets(tk,line,open);
        if (open.length) tk=tk.slice();
        while (open.length) {
          if (++n >= lines.length) {
            const last=open[open.length-1];
            return {ok:false,line:last.line, continuation:line, error:'Add '+last.close+' to close '+last.open};
          }
          const more = tokens(lines[n], n + 1);
          brackets(more,n+1,open);
          // Tokens are cached by line text. Only the parser's private
          // continuation tokens can carry a physical source position.
          for (const token of more) tk.push({...token,line:n+1});
        }
        if (!tk.length) continue;
        const top = stack[stack.length - 1], add = (/** @type {any} */ s) => { s.line = line; top.body.push(s); return s; };
        const w = tk[0], kw = (/** @type {string} */ v) => w.t === 'id' && w.v === v;
        const rest = (/** @type {any[]} */ r) => { if (r.length) throw spErr(line, 'MORE THAN WANTED: ' + r.map(x => x.v).join(' ')); };
        const ex = (/** @type {any[]} */ t) => expr(t, line);
        const name = (/** @type {any} */ t, /** @type {string} */ why) => { if (reserved(t)) throw spErr(line, reserved(t)); if (!t || t.t !== 'id' || t.v.includes('.')) throw spErr(line, why); return t.v; };
        const inLoop = () => stack.some(s => s.kind === 'loop'), inDef = () => stack.some(s => s.kind === 'def');
        if (w.t === 'id' && BLOCKS[w.v] && tk[1] && (tk[1].t === 'id' || tk[1].t === 'str')) { let a = n; while (a > 0 && /^\s*#/.test(lines[a - 1])) --a;
          raw = { word: w.v, head: tk.slice(1), lines: [], line, depth: 0, body: top.body, above: lines.slice(a, n + 1).map(l => l.replace(/\s+$/, '')) }; continue; }
        if (kw('end')) { if (stack.length === 1) throw spErr(line, 'END WITH NOTHING TO END'); rest(tk.slice(1)); stack.pop(); continue; }
        if (kw('elif')) {
          if (top.kind !== 'if' || top.inElse) throw spErr(line, 'ELIF WITHOUT IF');
          const { e, rest: r } = ex(tk.slice(1)); rest(r);
          const sub = { k: 'if', e, yes: [], no: [], line };
          top.node.no.push(sub);
          top.node = sub;
          top.body = sub.yes;
          continue;
        }
        if (kw('else')) { if (top.kind !== 'if' || top.inElse) throw spErr(line, 'ELSE WITHOUT IF'); rest(tk.slice(1)); top.inElse = true; top.body = top.node.no; continue; }
        // a reserved word set as if it were a name: break = 1
        if (w.t === 'id' && KEYWORDS.has(w.v) && tk[1] && tk[1].t === 'op' && tk[1].v === '=') throw spErr(line, reserved(w));
        if (kw('let')) {
          if (tk[1] && tk[1].t === 'id' && KEYWORDS.has(tk[1].v)) throw spErr(line, reserved(tk[1]));
          if (!tk[1] || tk[1].t !== 'id' || KEYWORDS.has(tk[1].v) || tk[1].v.includes('.')) throw spErr(line, 'LET WANTS A NAME');
          if (!tk[2] || tk[2].v !== '=') throw spErr(line, 'LET WANTS =');
          const { e, rest: r } = ex(tk.slice(3)); rest(r); add({ k: 'let', n: tk[1].v, e }); continue;
        }
        if (kw('repeat')) {
          const { e, rest: r } = ex(tk.slice(1)); let as = null;
          if (r.length) { if (r[0].v === 'as' && r[1] && r[1].t === 'id' && KEYWORDS.has(r[1].v)) throw spErr(line, reserved(r[1])); if (r[0].v !== 'as' || !r[1] || r[1].t !== 'id' || KEYWORDS.has(r[1].v)) throw spErr(line, 'REPEAT N, OR REPEAT N AS A NAME'); as = r[1].v; rest(r.slice(2)); }
          const s = add({ k: 'repeat', e, as, body: [] }); stack.push({ body: s.body, kind: 'loop', what: 'REPEAT', line }); continue;
        }
        if (kw('for')) {
          const v = name(tk[1], 'FOR WANTS A NAME: FOR X IN XS'); if (!tk[2] || tk[2].v !== 'in') throw spErr(line, 'FOR X IN XS');
          const { e, rest: r } = ex(tk.slice(3)); let as = null;
          if (r.length) { if (r[0].v !== 'as') throw spErr(line, 'FOR X IN XS, OR FOR X IN XS AS I'); as = name(r[1], 'AS WANTS A NAME'); rest(r.slice(2)); }
          const s = add({ k: 'for', v, e, as, body: [] }); stack.push({ body: s.body, kind: 'loop', what: 'FOR', line }); continue;
        }
        if (kw('while')) { const { e, rest: r } = ex(tk.slice(1)); rest(r); const s = add({ k: 'while', e, body: [] }); stack.push({ body: s.body, kind: 'loop', what: 'WHILE', line }); continue; }
        if (kw('break') || kw('continue')) { rest(tk.slice(1)); if (!inLoop()) throw spErr(line, w.v.toUpperCase() + ' OUTSIDE A LOOP'); add({ k: w.v }); continue; }
        if (kw('if')) {
          const { e, rest: r } = ex(tk.slice(1)); rest(r);
          const s = add({ k: 'if', e, yes: [], no: [] }); stack.push({ body: s.yes, kind: 'if', node: s, what: 'IF', line }); continue;
        }
        if (kw('def')) {
          if (stack.length > 1) throw spErr(line, 'A FUNCTION IS MADE AT THE TOP, NOT INSIDE ANOTHER BLOCK');
          const f = name(tk[1], 'DEF WANTS A NAME'); if (defs[f]) throw spErr(line, f.toUpperCase() + ' IS MADE TWICE');
          if (!tk[2] || tk[2].v !== '(') throw spErr(line, 'DEF F(A, B)');
          /** @type {string[]} */ const ps = []; let i = 3;
          while (tk[i] && tk[i].v !== ')') { const pn = name(tk[i], 'A FUNCTION\'S INPUTS ARE NAMES'); if (ps.includes(pn)) throw spErr(line, pn.toUpperCase() + ' TWICE'); ps.push(pn); ++i; if (tk[i] && tk[i].v === ',') ++i; else if (!tk[i] || tk[i].v !== ')') throw spErr(line, 'DEF F(A, B)'); }
          if (!tk[i]) throw spErr(line, 'DEF F(A, B)'); rest(tk.slice(i + 1));
          const d = { k: 'def', f, ps, body: [], line }; defs[f] = d; stack.push({ body: d.body, kind: 'def', what: 'DEF', line }); continue;
        }
        if (kw('return')) { if (!inDef()) throw spErr(line, 'RETURN OUTSIDE A FUNCTION'); if (tk.length === 1) { add({ k: 'return', e: null }); continue; } const { e, rest: r } = ex(tk.slice(1)); rest(r); add({ k: 'return', e }); continue; }
        if (kw('use')) { if (stack.length > 1) throw spErr(line, 'USE GOES AT THE TOP'); if (!tk[1] || tk[1].t !== 'str' || !/^[a-z0-9-]{1,32}$/.test(tk[1].v)) throw spErr(line, 'USE "A-LIBRARY"'); rest(tk.slice(2)); if (!uses.includes(tk[1].v)) uses.push(tk[1].v); continue; }
        if (kw('say') || kw('fail')) { const { e, rest: r } = ex(tk.slice(1)); rest(r); add({ k: w.v, e }); continue; }
        // a function called on a line of its own: f(1, 2)
        if (w.t === 'id' && !w.v.includes('.') && !KEYWORDS.has(w.v) && tk[1] && tk[1].v === '(') { const { e, rest: r } = ex(tk); rest(r); add({ k: 'expr', e }); continue; }
        if (w.t === 'id' && (w.v.split('.')[0] === 'song' || w.v.split('.')[0] === 'here') && tk[1] && (tk[1].v === '=' || tk[1].v === '[' || tk[1].t === 'dot') && tk.some(t => t.t === 'op' && t.v === '=')) throw spErr(line, 'THE SONG CHANGES BY ITS COMMANDS, NOT BY =');
        // an assignment: x = 1; x[i] = 1; x.a.b = 1; x[i].a = 1 (a name, then its parts, then =)
        if (w.t === 'id' && !KEYWORDS.has(w.v.split('.')[0])) {
          const eq = tk.findIndex(t => t.t === 'op' && t.v === '=');
          const parts = w.v.split('.');
          if (eq === 1 && parts.length === 1) { const { e, rest: r } = ex(tk.slice(2)); rest(r); add({ k: 'set', n: w.v, e }); continue; }
          if (eq > 0 && (parts.length > 1 ? tk[1].v === '=' || tk[1].v === '[' || tk[1].t === 'dot' : tk[1].v === '[' || tk[1].t === 'dot')) {
            if (parts[0] === 'song') throw spErr(line, 'THE SONG CHANGES BY ITS COMMANDS, NOT BY =');
            const lhs = ex(tk.slice(0, eq)); rest(lhs.rest);
            if (lhs.e.k !== 'get') throw spErr(line, 'WHAT IS SET?');
            const { e, rest: r } = ex(tk.slice(eq + 1)); rest(r); add({ k: 'put', a: lhs.e.a, path: lhs.e.path, e }); continue;
          }
        }
        if (w.t === 'id' && w.v.includes('.')) {
          // a command: its id, then name=value pairs
          /** @type {Record<string, any>} */ const args = {}; let r = tk.slice(1);
          while (r.length) {
            if (r[0].t !== 'id' || !r[1] || r[1].v !== '=') throw spErr(line, 'A COMMAND\'S ARGUMENTS ARE NAME=VALUE');
            const nm = r[0].v; if (BAD_KEYS.has(nm)) throw spErr(line, 'NO ARGUMENT ' + nm);
            const { e, rest: rr } = ex(r.slice(2)); args[nm] = e; r = rr;
          }
          const problem = inspect?.(w.v, Object.keys(args));
          if (problem) throw spErr(line, problem);
          add({ k: 'cmd', id: w.v, args }); continue;
        }
        throw spErr(line, 'WHAT IS ' + String(w.v).toUpperCase() + '?');
      }
      if (raw) throw spErr(raw.line, raw.word.toUpperCase() + ' WITHOUT END');
      if (stack.length > 1) { const s = stack[stack.length - 1]; throw spErr(s.line, s.what + ' WITHOUT END'); }
    } catch (e) { const x = /** @type {any} */ (e); return { ok: false, error: explain(src, x.line, x.message), line: x.line || 0 }; }
    check(root, defs);
    return { ok: true, prog: root, defs, uses };
  }

  // ---------------------------------------------------------------- the IR: the parse, checked and typed
  // The front end is parse() then check(): the statements and expressions as parse made them, each node told what it is
  // and what it may do, the same for every back end. On an expression: `ty`, what it is known to be before it runs
  // ('num', 'str', 'bool', 'list', 'map', or 'dyn' when only running it can say: a name, a part, a call) and `cs`, the
  // script's functions it calls (null: none). On a statement: `cs` the same for all it holds, `cmd` true when it holds a
  // command (the only thing that may wait on the host); on a loop, `lets`, the names a time round makes (a scope each
  // time). On a def: `cs` and `cmd` of its body. The numeric subset (numeric(), below) is what a microcode back end can
  // take, a block's reader (BLOCKS: MANGLE) the seam where one plugs in; the rest is control code, the JS back end's.
  const NUM_FNS = new Set(Object.keys(NUMS).concat(['len', 'num', 'knobvalue', 'sum', 'randint', 'rand', 'index']));
  const STR_FNS = new Set(['str', 'upper', 'lower', 'trim', 'join', 'type']);
  /** @param {any[]} prog @param {Record<string, any>} defs */
  function check(prog, defs) {
    /** @param {any} e @returns {Set<string> | null} the functions of the script's it calls */
    function ex(e) {
      /** @type {Set<string> | null} */ let cs = null;
      const add = (/** @type {Set<string> | null} */ s) => { if (s) { if (!cs) cs = new Set(); for (const x of s) cs.add(x); } };
      const segs = (/** @type {any[]} */ path) => { for (const s of path) if (typeof s !== 'string') add(ex(s)); };
      switch (e.k) {
        case 'lit': e.ty = typeof e.v === 'number' ? 'num' : typeof e.v === 'string' ? 'str' : typeof e.v === 'boolean' ? 'bool' : 'dyn'; break;
        case 'var': e.ty = 'dyn'; break;
        case 'neg': add(ex(e.a)); e.ty = 'num'; break;
        case 'not': add(ex(e.a)); e.ty = 'bool'; break;
        case 'list': for (const x of e.items) add(ex(x)); e.ty = 'list'; break;
        case 'map': for (const kv of e.kv) add(ex(kv[1])); e.ty = 'map'; break;
        case 'read': segs(e.path); e.ty = 'dyn'; break;
        case 'get': add(ex(e.a)); segs(e.path); e.ty = 'dyn'; break;
        case 'fn': for (const x of e.args) add(ex(x)); e.ty = NUM_FNS.has(e.f) ? 'num' : STR_FNS.has(e.f) ? 'str' : 'dyn'; break;
        case 'call': for (const x of e.args) add(ex(x)); add(new Set([e.f])); e.ty = 'dyn'; break;
        case 'dcall': add(ex(e.f)); for (const x of e.args) add(ex(x)); add(new Set(['*'])); e.ty = 'dyn'; break; // ('*': it may call any)
        case 'arrop': add(ex(e.xs)); add(ex(e.fn)); add(new Set(['*'])); e.ty = e.f === 'any' || e.f === 'all' ? 'bool' : e.f === 'find' ? 'dyn' : 'list'; break;
        case 'tern': add(ex(e.e)); add(ex(e.y)); add(ex(e.n)); e.ty = e.y.ty === e.n.ty ? e.y.ty : 'dyn'; break;
        case 'bin': {
          add(ex(e.a)); add(ex(e.b)); const o = e.o;
          e.ty = o === '??' ? (e.a.ty === e.b.ty ? e.a.ty : 'dyn')
            : o === 'and' || o === 'or' || o === '==' || o === '!=' || o === '<' || o === '<=' || o === '>' || o === '>=' ? 'bool'
            : o !== '+' ? 'num' : e.a.ty === 'num' && e.b.ty === 'num' ? 'num' : e.a.ty === 'str' || e.b.ty === 'str' ? 'str' : 'dyn';
          break;
        }
      }
      e.cs = cs ? [...cs] : null; return cs;
    }
    /** a body's statements: what they call, whether they hold a command @param {any[]} body @param {string[] | null} lets (a loop's: the names its time round makes) */
    function block(body, lets) {
      /** @type {Set<string>} */ const cs = new Set(); let cmd = false;
      for (const s of body) {
        /** @type {Set<string>} */ const mine = new Set(); let c = false;
        const e1 = (/** @type {any} */ e) => { if (e) { const r = ex(e); if (r) for (const x of r) mine.add(x); } };
        const b1 = (/** @type {any[]} */ b, /** @type {string[] | null} */ l) => { const r = block(b, l); for (const x of r.cs) mine.add(x); if (r.cmd) c = true; };
        switch (s.k) {
          case 'let': e1(s.e); if (lets && !lets.includes(s.n)) lets.push(s.n); break;
          case 'set': case 'say': case 'fail': case 'expr': case 'return': e1(s.e); break;
          case 'put': e1(s.a); for (const g of s.path) if (typeof g !== 'string') e1(g); e1(s.e); break;
          case 'if': e1(s.e); b1(s.yes, lets); b1(s.no, lets); break;
          case 'repeat': case 'for': case 'while': e1(s.e); s.lets = []; b1(s.body, s.lets); break;
          case 'cmd': c = true; for (const k of Object.keys(s.args)) e1(s.args[k]); break;
        }
        s.cs = mine.size ? [...mine] : null; s.cmd = c;
        for (const x of mine) cs.add(x); if (c) cmd = true;
      }
      return { cs, cmd };
    }
    block(prog, null);
    for (const f of Object.keys(defs)) { const d = defs[f], r = block(d.body, null); d.cs = r.cs.size ? [...r.cs] : null; d.cmd = r.cmd; }
  }

  /** the numeric subset: what a microcode back end can take (numbers, names, arithmetic, comparisons, the functions
   * of numbers; no strings, lists, maps, reads or calls) @param {any} e @returns {boolean} */
  function numeric(e) {
    switch (e.k) {
      case 'lit': return typeof e.v === 'number';
      case 'var': return true;
      case 'neg': case 'not': return numeric(e.a);
      case 'bin': return numeric(e.a) && numeric(e.b);
      case 'fn': return e.f in NUMS && e.args.every(numeric);
    }
    return false;
  }

  // ---------------------------------------------------------------- the JS back end: the IR written as JavaScript
  // Each def becomes one JavaScript function (and a loop at a script's top another), written out as source and made with
  // Function (no script text reaches the source but its numbers; its strings, names, ids and libraries are quoted, and a
  // name of the script's is `v_` and the name, so nothing it says is JavaScript). A name is a local of the function
  // (U while it is not made yet); a top loop's names are read from the run's (or the console's) and written back at the
  // end, whatever happens. Loops are JavaScript loops, BREAK and CONTINUE theirs, a RETURN a return. Only a command waits
  // on the host (its exec may give a promise), so only a def that may reach one (it holds a command, or calls a def
  // that may, worked out over the run's defs until nothing changes) is an async function, and only its calls and the
  // commands are awaited: the algorithms between commands run straight through. A def's function is made once for each
  // way its callees wait and kept with its body (a library's, parsed once, across runs); the run's table (R.F) calls
  // them by name, so a name the script makes again is the script's. Each statement is a step and each time round a
  // WHILE (R.s against R.m), each error carries its line.
  /** the absent name */ const U = Object.freeze({ absent: true });
  /** @type {Map<string, any>} (a library's text, and a script's, parsed and checked once: the IR is never changed by a run) */
  const LIBS = new Map(), PARSED = new Map();
  /** a part of a list, a map or a string @param {any} v @param {any} k @param {number} line */
  const part = (v, k, line) => {
    if (typeof k === 'number' && isList(v)) { if (k < 0) k = v.length + k; if (k >= 0 && k < v.length && isInt(k)) { const x = v[k]; return x === undefined ? null : x; } return null; } // (a list's place: the common case)
    if (typeof k === 'string' && BAD_KEYS.has(k)) throw spErr(line, 'NO SUCH PART: ' + k);
    if (v == null || typeof v !== 'object') { if (typeof v === 'string' && isNum(k)) return k >= 0 && k < v.length ? v[k] : null; return null; }
    if (isList(v) && k === 'length') return v.length;
    if (isList(v) && isNum(k) && k < 0) k = v.length + k;
    return hasOwn.call(v, k) ? v[k] : null;
  };
  /** @param {number} L @param {string} o */ const want = (L, o) => spErr(L, o + ' WANTS NUMBERS');
  // what the written functions call: the operators, the checks, the commands (each given its line)
  /** @type {Record<string, any>} */
  const H = {
    U, part, copy, show, cap, NUMS, MORE, err: spErr,
    fail: (/** @type {number} */ line, /** @type {string} */ message) => Object.assign(spErr(line, message), { explicit: true }),
    // (a name that is no variable but a function's: the function, as its name, for call() / map() / filter())
    nn: (/** @type {any} */ R, /** @type {number} */ L, /** @type {string} */ n) => { if (R.defs[n] || n in MORE || n in NUMS) return n; throw spErr(L, 'NO NAME ' + n.toUpperCase()); },
    // call(f, ...): the function named f (a script's or a library's), checked as a call by name is; one that may wait
    // on a command is refused, as a call made by name at run time cannot be awaited where it was not foreseen
    dc: (/** @type {any} */ R, /** @type {number} */ L, /** @type {any} */ f, /** @type {any[]} */ a) => {
      if (typeof f !== 'string' || R.N[f] === undefined) throw spErr(L, 'CALL WANTS A FUNCTION\'S NAME, NOT ' + show(f).slice(0, 40).toUpperCase());
      if (R.N[f] !== a.length) H.bad(R, L, f, a.length);
      if (R.W[f]) throw spErr(L, 'CALL RUNS NO FUNCTION THAT RUNS A COMMAND: ' + f.toUpperCase());
      return R.F[f](R, L, ...a);
    },
    arrOp: (/** @type {any} */ R, /** @type {number} */ L, /** @type {string} */ op, /** @type {any} */ xs, /** @type {any} */ f) => {
      if (!isList(xs)) throw spErr(L, op.toUpperCase() + ' WANTS A LIST');
      if (typeof f !== 'string') throw spErr(L, op.toUpperCase() + ' WANTS A FUNCTION\'S NAME');
      let fn;
      let arity = 1;
      if (R.N[f] !== undefined) {
        if (R.W[f]) throw spErr(L, op.toUpperCase() + ' RUNS NO FUNCTION THAT RUNS A COMMAND: ' + f.toUpperCase());
        fn = R.F[f];
        arity = R.N[f];
      } else if (f in MORE) {
        const bf = /** @type {any} */ (MORE)[f];
        fn = (/** @type {any} */ _R, /** @type {number} */ _L, /** @type {any} */ x) => bf(_L, x);
      } else if (f in NUMS) {
        const nf = NUMS[f];
        fn = (/** @type {any} */ _R, /** @type {number} */ _L, /** @type {any} */ x) => nf(x);
      } else {
        throw spErr(L, op.toUpperCase() + ' WANTS A FUNCTION\'S NAME');
      }
      if (op === 'map') return xs.map((/** @type {any} */ x, /** @type {number} */ i) => fn(R, L, x, ...(arity > 1 ? [i] : [])));
      if (op === 'filter') return xs.filter((/** @type {any} */ x, /** @type {number} */ i) => !!fn(R, L, x, ...(arity > 1 ? [i] : [])));
      if (op === 'find') { const r = xs.find((/** @type {any} */ x, /** @type {number} */ i) => !!fn(R, L, x, ...(arity > 1 ? [i] : []))); return r === undefined ? null : r; }
      if (op === 'any') return xs.some((/** @type {any} */ x, /** @type {number} */ i) => !!fn(R, L, x, ...(arity > 1 ? [i] : [])));
      return xs.every((/** @type {any} */ x, /** @type {number} */ i) => !!fn(R, L, x, ...(arity > 1 ? [i] : [])));
    },
    too: (/** @type {any} */ R, /** @type {number} */ L) => spErr(L, 'MORE THAN ' + R.m + ' STEPS'),
    neg: (/** @type {number} */ L, /** @type {any} */ a) => { if (typeof a !== 'number') throw spErr(L, 'MINUS WANTS A NUMBER'); return -a; },
    eq: (/** @type {any} */ a, /** @type {any} */ b) => a === b || (a == null && b == null),
    add: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => {
      if (typeof a === 'number' && typeof b === 'number') return a + b;
      if (isList(a) && isList(b)) return cap(L, a.concat(b));
      if (typeof a === 'string' || typeof b === 'string') { const s = show(a) + show(b); if (s.length > MAX_LEN) throw spErr(L, 'A STRING OF ' + MAX_LEN + ' AT MOST'); return s; }
      throw want(L, '+');
    },
    sub: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { if (typeof a !== 'number' || typeof b !== 'number') throw want(L, '-'); return a - b; },
    mul: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { if (typeof a !== 'number' || typeof b !== 'number') throw want(L, '*'); return a * b; },
    div: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { if (typeof a !== 'number' || typeof b !== 'number') throw want(L, '/'); if (b === 0) throw spErr(L, 'DIVIDED BY 0'); return a / b; },
    mod: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { if (typeof a !== 'number' || typeof b !== 'number') throw want(L, '%'); if (b === 0) throw spErr(L, 'DIVIDED BY 0'); return ((a % b) + b) % b; },
    lt: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { if ((typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string')) return a < b; throw want(L, '<'); },
    le: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { if ((typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string')) return a <= b; throw want(L, '<='); },
    gt: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { if ((typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string')) return a > b; throw want(L, '>'); },
    ge: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { if ((typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string')) return a >= b; throw want(L, '>='); },
    // SPL's own functions of numbers: every argument a number, or why not
    n1: (/** @type {number} */ L, /** @type {string} */ f, /** @type {any} */ a) => { if (typeof a !== 'number') throw spErr(L, f.toUpperCase() + ' WANTS NUMBERS'); return NUMS[f](a); },
    n2: (/** @type {number} */ L, /** @type {string} */ f, /** @type {any} */ a, /** @type {any} */ b) => { if (typeof a !== 'number' || typeof b !== 'number') throw spErr(L, f.toUpperCase() + ' WANTS NUMBERS'); return NUMS[f](a, b); },
    nN: (/** @type {number} */ L, /** @type {string} */ f, /** @type {any[]} */ a) => { if (!a.every(isNum)) throw spErr(L, f.toUpperCase() + ' WANTS NUMBERS'); return NUMS[f](...a); },
    lenRead: (/** @type {any} */ x) => isList(x) || typeof x === 'string' ? x.length : isMap(x) ? Object.keys(x).filter(k => !BAD_KEYS.has(k)).length : 0,
    read: (/** @type {any} */ R, /** @type {boolean} */ here) => here ? (R.h.here ? R.h.here() : {}) : R.h.song(),
    say: (/** @type {any} */ R, /** @type {any} */ x) => { const o = R.out; o.push(show(x)); if (o.length > 2000) o.splice(0, o.length - 2000); },
    rep: (/** @type {number} */ L, /** @type {any} */ x) => {
      if (!isNum(x) || !Number.isFinite(x) || x < 0) throw spErr(L, 'REPEAT WANTS A NUMBER, 0 OR MORE');
      if (x > MAX_LOOP) throw spErr(L, 'REPEAT ' + MAX_LOOP + ' AT MOST');
      return Math.floor(x);
    },
    items: (/** @type {number} */ L, /** @type {any} */ x) => {
      const it = isList(x) ? x.slice() : typeof x === 'string' ? x.split('') : isMap(x) ? Object.keys(x) : null;
      if (!it) throw spErr(L, 'FOR WANTS A LIST, A STRING OR A MAP'); return it;
    },
    // where a part is set: the list or map at the path's end (at), and the place in it (place)
    at: (/** @type {number} */ L, /** @type {any} */ x, /** @type {any[]} */ keys) => {
      for (let i = 0; i < keys.length; ++i) { x = part(x, keys[i], L); if (x == null) throw spErr(L, 'NOTHING AT ' + show(keys[i]).toUpperCase()); }
      return x;
    },
    place: (/** @type {number} */ L, /** @type {any} */ x, /** @type {any} */ k) => {
      if (typeof k === 'string' && BAD_KEYS.has(k)) throw spErr(L, 'NO SUCH PART: ' + k);
      if (isList(x)) { if (!isNum(k) || k !== Math.floor(k)) throw spErr(L, 'A LIST\'S PLACES ARE WHOLE NUMBERS'); if (k < 0) k = x.length + k; if (k < 0 || k >= x.length) throw spErr(L, 'NO PLACE ' + k + ' IN A LIST OF ' + x.length); return k; }
      if (!isMap(x)) throw spErr(L, 'ONLY A LIST OR A MAP HAS PARTS TO SET');
      return String(k);
    },
    bad: (/** @type {any} */ R, /** @type {number} */ L, /** @type {string} */ f, /** @type {number} */ n) => { const k = R.N[f]; throw k === undefined ? spErr(L, 'NO FUNCTION ' + f.toUpperCase()) : spErr(L, f.toUpperCase() + ' TAKES ' + k + ', GOT ' + n + '. Try ' + f + '(' + R.defs[f].ps.join(', ') + ')'); },
    deep: (/** @type {number} */ L) => spErr(L, 'CALLS ' + MAX_DEPTH + ' DEEP AT MOST'),
    // a library's function that failed says where in the library, and the error is the call's line
    // (an error of JavaScript's own, not SPL's, is given the line the run was at)
    wrap: (/** @type {any} */ R, /** @type {any} */ er, /** @type {string} */ lib, /** @type {number} */ L) => { if (er && typeof er === 'object' && !er.line) er.line = R.l; if (er && !er.lib) { er.message = er.message + ' (IN ' + lib.toUpperCase() + ', LINE ' + er.line + ')'; er.lib = 1; er.line = L; } return er; },
    // a command: there, and not past the bound, before its arguments; then checked, run, and what it said
    cmd0: (/** @type {any} */ R, /** @type {number} */ L, /** @type {string} */ id) => {
      if (!R.h.has(id)) {
        const hint = R.h.suggest?.(id);
        throw spErr(L, 'NO COMMAND ' + id + (hint ? '. Did you mean ' + hint + '?' : ''));
      }
      if (++R.c > MAX_CMDS) throw spErr(L, 'MORE THAN ' + MAX_CMDS + ' COMMANDS');
    },
    cmd1: (/** @type {any} */ R, /** @type {number} */ L, /** @type {string} */ id, /** @type {Record<string, any>} */ a) => {
      const h = R.h, bad = h.check(id, a); if (bad.length) throw spErr(L, bad[0].toUpperCase());
      const done = (/** @type {any} */ r) => {
        if (r === false) throw spErr(L, id + ' REFUSED' + ((w => w ? ': ' + w.toUpperCase() : '')(h.whyNot(id, a))));
        if (r === 'asked') throw spErr(L, id + ' ASKS FOR A VALUE: GIVE IT VALUE=');
      };
      const r = h.exec(id, a);
      if (r && typeof r.then === 'function') return r.then(done);
      done(r); return undefined;
    },
  };
  const OPS = /** @type {Record<string, string>} */ ({ '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '%': 'mod', '<': 'lt', '<=': 'le', '>': 'gt', '>=': 'ge' });
  const Q = JSON.stringify;

  /**
   * A body as a JavaScript function's source.
   * @param {any[]} body
   * @param {{ top: boolean, ps: string[], lib: string | null, again: boolean, waits: (f: string) => boolean, async: boolean, origins?: boolean }} o
   */
  function writeJs(body, o) {
    const names = new Set(o.ps), temps = /** @type {string[]} */ ([]), K = /** @type {any[]} */ ([]); let uid = 0;
    // a value written as it is (a block's values, lists and maps among them, are constants: K)
    const lit = (/** @type {any} */ v) => typeof v === 'number' && Number.isFinite(v) ? '(' + String(v) + ')' : typeof v === 'string' ? Q(v) : v === true ? 'true' : v === false ? 'false' : v == null ? 'null' : 'K[' + (K.push(v) - 1) + ']';
    const T = () => { const t = '$t' + temps.length; temps.push(t); return t; };
    const V = (/** @type {string} */ n) => { names.add(n); return 'v_' + n; };
    /** an expression @param {any} e @param {number} L @param {boolean} [bare] (a read only measured: len, type; not copied) @returns {string} */
    function ex(e, L, bare) {
      L=e.line || L;
      switch (e.k) {
        case 'lit': return lit(e.v);
        case 'var': { const x = V(e.n); return '(' + x + ' === U ? nn(R, ' + L + ', ' + Q(e.n) + ') : ' + x + ')'; }
        case 'neg': return e.a.ty === 'num' ? '(-' + ex(e.a, L) + ')' : 'neg(' + L + ', ' + ex(e.a, L) + ')';
        case 'not': return '(!' + ex(e.a, L) + ')';
        case 'list': { const els = e.items.map((/** @type {any} */ x) => ex(x, L)); return els.length <= 64 ? '[' + els.join(', ') + ']' : 'cap(' + L + ', [' + els.join(', ') + '])'; }
        case 'map': { const bodyMap = '{' + e.kv.map((/** @type {any} */ kv) => Q(kv[0]) + ': ' + ex(kv[1], L)).join(', ') + '}'; return o.origins ? 'R.mapAt(' + L + ', ' + bodyMap + ')' : '(' + bodyMap + ')'; }
        case 'read': case 'get': {
          const base = e.k === 'get' ? ex(e.a, L) : 'read(R, ' + !!e.here + ')', fin = e.k === 'read' && !bare ? 'copy' : '';
          if (!e.path.length) return fin + '(' + base + ')';
          const t = T(), seg = (/** @type {any} */ s) => typeof s === 'string' ? Q(s) : ex(s, L);
          const chain = (/** @type {number} */ i) => i === e.path.length ? fin + '(' + t + ')'
            : '(' + t + ' = part(' + t + ', ' + seg(e.path[i]) + ', ' + L + '), ' + t + ' == null ? null : ' + chain(i + 1) + ')';
          return '(' + t + ' = ' + base + ', ' + chain(0) + ')';
        }
        case 'fn': {
          const a = e.args.map((/** @type {any} */ x) => ex(x, L));
          if (e.f in NUMS) {
            if (e.args.every((/** @type {any} */ x) => x.ty === 'num')) return 'NUMS.' + e.f + '(' + a.join(', ') + ')';
            return a.length === 1 ? 'n1(' + L + ', ' + Q(e.f) + ', ' + a[0] + ')' : a.length === 2 ? 'n2(' + L + ', ' + Q(e.f) + ', ' + a.join(', ') + ')' : 'nN(' + L + ', ' + Q(e.f) + ', [' + a.join(', ') + '])';
          }
          // (the length or the type of a read of the song: the song's own, measured where it is, as its copy's would be)
          if ((e.f === 'len' || e.f === 'type') && e.args.length === 1 && e.args[0].k === 'read') return (e.f === 'len' ? 'lenRead(' : 'MORE.type(' + L + ', ') + ex(e.args[0], L, true) + ')';
          return 'MORE.' + e.f + '(' + [String(L)].concat(a).join(', ') + ')';
        }
        case 'call': {
          const f = Q(e.f), a = e.args.map((/** @type {any} */ x) => ex(x, L));
          return '(R.N[' + f + '] === ' + a.length + ' || bad(R, ' + L + ', ' + f + ', ' + a.length + '), ' + (o.waits(e.f) ? 'await ' : '') + 'R.F[' + f + '](' + ['R', String(L)].concat(a).join(', ') + '))';
        }
        case 'dcall': return 'dc(R, ' + L + ', ' + ex(e.f, L) + ', [' + e.args.map((/** @type {any} */ x) => ex(x, L)).join(', ') + '])';
        case 'arrop': return 'arrOp(R, ' + L + ', ' + Q(e.f) + ', ' + ex(e.xs, L) + ', ' + ex(e.fn, L) + ')';
        case 'tern': return '(' + ex(e.e, L) + ' ? ' + ex(e.y, L) + ' : ' + ex(e.n, L) + ')';
        case 'bin': {
          const a = ex(e.a, L), b = ex(e.b, L), op = e.o, nums = e.a.ty === 'num' && e.b.ty === 'num';
          if (op === '??') { const t = T(); return '((' + t + ' = ' + a + ') != null ? ' + t + ' : ' + b + ')'; }
          if (op === 'and') return '(!!' + a + ' && !!' + b + ')';
          if (op === 'or') return '(!!' + a + ' || !!' + b + ')';
          if (op === '==') return 'eq(' + a + ', ' + b + ')';
          if (op === '!=') return '(!eq(' + a + ', ' + b + '))';
          if (nums && op !== '/' && op !== '%') return '(' + a + ' ' + op + ' ' + b + ')';
          return OPS[op] + '(' + L + ', ' + a + ', ' + b + ')';
        }
      }
      return '(() => { throw err(' + L + ', "WHAT IS THIS?"); })()';
    }
    /** the names a loop's time round makes, put back as they were before it @param {string[]} lets @param {string} id */
    const resets = (lets, id) => lets.map((n, j) => 'if ($h' + id + '_' + j + ') ' + V(n) + ' = U;').join(' ');
    /** statements @param {any[]} body @returns {string} */
    function sts(body) { return body.map(st).join('\n'); }
    /** @param {any} s @returns {string} */
    function st(s) {
      const L = s.line, step = 'R.l = ' + L + '; if (++R.s > R.m) throw too(R, ' + L + ');';
      const E = () => ex(s.e, L);
      switch (s.k) {
        case 'let': return step + (o.again ? '' : ' if (' + V(s.n) + ' !== U) throw err(' + L + ', ' + Q(s.n.toUpperCase() + ' IS ALREADY A NAME: SET IT WITHOUT LET') + ');') + ' ' + V(s.n) + ' = ' + E() + ';';
        case 'set': return step + ' if (' + V(s.n) + ' === U) throw err(' + L + ', ' + Q('NO NAME ' + s.n.toUpperCase() + ': LET MAKES ONE') + '); ' + V(s.n) + ' = ' + E() + ';';
        case 'put': {
          // (the parts worked out first, then followed, then the value: as written, left to right)
          const id = ++uid, ks = s.path.map((/** @type {any} */ g) => typeof g === 'string' ? Q(g) : ex(g, L)), last = ks.pop();
          return step + ' { let $o' + id + ' = ' + ex(s.a, L) + '; ' + (ks.length ? 'const $p' + id + ' = [' + ks.join(', ') + '], ' : 'const ') + '$k' + id + ' = ' + last + '; '
            + (ks.length ? '$o' + id + ' = at(' + L + ', $o' + id + ', $p' + id + '); ' : '') + '$o' + id + '[place(' + L + ', $o' + id + ', $k' + id + ')] = ' + E() + '; }';
        }
        case 'say': return step + ' say(R, ' + E() + ');';
        case 'fail': return step + ' throw H.fail(' + L + ', show(' + E() + '));';
        case 'expr': return step + ' ' + E() + ';';
        case 'break': return step + ' break;';
        case 'continue': return step + ' continue;';
        case 'return': return step + ' return ' + (s.e ? E() : 'null') + ';';
        case 'if': return step + ' if (' + E() + ') {\n' + sts(s.yes) + '\n} else {\n' + sts(s.no) + '\n}';
        case 'repeat': case 'for': case 'while': {
          const id = ++uid, lets = /** @type {string[]} */ (s.lets), name = s.k === 'repeat' ? s.as : s.v, idx = s.k === 'for' ? s.as : null;
          const pre = [step], post = [];
          for (const [j, x] of [name, idx].entries()) if (x != null) { pre.push('const $s' + id + '_' + j + ' = ' + V(x) + ';'); post.push(V(x) + ' = $s' + id + '_' + j + ';'); }
          lets.forEach((n, j) => pre.push('const $h' + id + '_' + j + ' = ' + V(n) + ' === U;'));
          let head, set = '';
          if (s.k === 'repeat') { pre.push('const $n' + id + ' = rep(' + L + ', ' + E() + ');'); head = 'for (let $i' + id + ' = 0; $i' + id + ' < $n' + id + '; ++$i' + id + ') {'; if (name != null) set = V(name) + ' = $i' + id + ';'; }
          else if (s.k === 'for') { pre.push('const $x' + id + ' = items(' + L + ', ' + E() + ');'); head = 'for (let $i' + id + ' = 0; $i' + id + ' < $x' + id + '.length; ++$i' + id + ') {'; set = V(name) + ' = $x' + id + '[$i' + id + '];' + (idx != null ? ' ' + V(idx) + ' = $i' + id + ';' : ''); }
          else head = 'for (;;) { if (!(' + E() + ')) break; if (++R.s > R.m) throw too(R, ' + L + ');';
          const loopSrc = head + ' ' + resets(lets, String(id)) + ' ' + set + '\n' + sts(s.body) + '\n}';
          // (at the top, a run that fails inside leaves no name of a time round behind it: the console keeps the rest)
          if (o.top && lets.length) return '{ ' + pre.join(' ') + '\ntry {\n' + loopSrc + '\n' + post.join(' ') + '\n} finally { ' + resets(lets, String(id)) + ' } }';
          return '{ ' + pre.join(' ') + '\n' + loopSrc + '\n' + post.join(' ') + ' ' + resets(lets, String(id)) + ' }';
        }
        case 'cmd': {
          const t = T();
          return step + ' cmd0(R, ' + L + ', ' + Q(s.id) + '); if ((' + t + ' = cmd1(R, ' + L + ', ' + Q(s.id) + ', {' + Object.keys(s.args).map(k => Q(k) + ': ' + ex(s.args[k], L)).join(', ') + '})) !== undefined) await ' + t + ';';
        }
      }
      return '';
    }
    let inner = sts(body);
    const locals = [...names].filter(n => !o.ps.includes(n));
    const decl = (o.top ? locals.map(n => 'let v_' + n + ' = M.has(' + Q(n) + ') ? M.get(' + Q(n) + ') : U;') : locals.map(n => 'let v_' + n + ' = U;')).join('\n')
      + (temps.length ? '\nlet ' + temps.join(', ') + ';' : '');
    if (o.top) inner = 'try {\n' + inner + '\n} finally {\n' + locals.map(n => 'if (v_' + n + ' === U) M.delete(' + Q(n) + '); else M.set(' + Q(n) + ', v_' + n + ');').join('\n') + '\n}';
    else inner = 'if (++R.d > ' + MAX_DEPTH + ') throw deep(L);\ntry {\n' + inner + '\nreturn null;\n}' + (o.lib ? ' catch (x) { throw wrap(R, x, ' + Q(o.lib) + ', L); }' : '') + ' finally { --R.d; }';
    const head = '"use strict";\nconst { U, part, copy, show, cap, NUMS, MORE, err, nn, dc, arrOp, too, neg, eq, add, sub, mul, div, mod, lt, le, gt, ge, n1, n2, nN, lenRead, read, say, rep, items, at, place, bad, deep, wrap, cmd0, cmd1 } = H;\n';
    // (a def: a function made by a function, the helpers held in its closure, as it is called many times; the top, run
    // once, the function itself)
    if (o.top) return { K, params: ['H', 'K', 'R', 'M'], src: head + decl + '\n' + inner };
    return { K, params: ['H', 'K'], src: head + 'return ' + (o.async ? 'async ' : '') + 'function (R, L' + o.ps.map(p => ', v_' + p).join('') + ') {\n' + decl + '\n' + inner + '\n};' };
  }
  const AsyncFunction = /** @type {FunctionConstructor} */ ((async () => {}).constructor);
  /** a body made a function: a def's (R, L, ...inputs), the top's (R, M) @param {any[]} body @param {any} o @returns {Function} */
  const makeJs = (body, o) => {
    const w = writeJs(body, o), F = o.top && o.async ? AsyncFunction : Function, f = /** @type {any} */ (new F(...w.params, w.src));
    return o.top ? (/** @type {any} */ R, /** @type {any} */ M) => f(H, w.K, R, M) : f(H, w.K);
  };

  // ---------------------------------------------------------------- the top, run once: closures
  // A script's top is run once, so it is not written as JavaScript (making a function costs more than running its lines
  // once): each statement a closure over the names (a Map: the run's, or the console's), synchronous unless it may
  // wait, as the JS back end decides. A loop at the top is where a run spends its time, so a loop is the JS back end's,
  // written once as a top of its own (its names read from the Map and written back) and kept with the statement.
  /** @param {any} f */ const mark = f => { f.w = true; return f; };
  /**
   * @param {any[]} body
   * @param {{ R: any, wf: (f: string) => boolean, again: boolean, sig: string }} X
   * @returns {any} vars => undefined, or a promise of it (marked w)
   */
  function closures(body, X) {
    const R = X.R, waitsAny = (/** @type {string[] | null} */ cs) => !!cs && cs.some(X.wf);
    /** @param {any} e @param {number} L @returns {any} */
    function cx(e, L) {
      L=e.line || L;
      const w = waitsAny(e.cs);
      /** many values, then what they make @param {any[]} F @param {(a: any[]) => any} f */
      const all = (F, f) => !w ? (/** @type {any} */ v) => f(F.map(x => x(v))) : mark(async (/** @type {any} */ v) => { const a = []; for (const x of F) a.push(x.w ? await x(v) : x(v)); return f(a); });
      switch (e.k) {
        case 'lit': { const val = e.v; return () => val; }
        case 'var': { const n = e.n; return (/** @type {Map<string, any>} */ v) => { const x = v.get(n); if (x === undefined && !v.has(n)) return H.nn(R, L, n); return x; }; }
        case 'neg': return all([cx(e.a, L)], a => H.neg(L, a[0]));
        case 'not': return all([cx(e.a, L)], a => !a[0]);
        case 'list': return all(e.items.map((/** @type {any} */ x) => cx(x, L)), a => cap(L, a));
        case 'map': return all(e.kv.map((/** @type {any} */ kv) => cx(kv[1], L)), a => { /** @type {Record<string, any>} */ const o = {}; e.kv.forEach((/** @type {any} */ kv, /** @type {number} */ i) => { o[kv[0]] = a[i]; }); return R.mapAt(L,o); });
        case 'read': case 'get': {
          const P = e.path.map((/** @type {any} */ s) => typeof s === 'string' ? s : cx(s, L)), base = e.k === 'get' ? cx(e.a, L) : () => H.read(R, !!e.here), fin = e.k === 'read' ? copy : (/** @type {any} */ x) => x;
          if (!w) return (/** @type {any} */ v) => {
            let x = base(v);
            for (const s of P) { x = part(x, typeof s === 'string' ? s : s(v), L); if (x == null) return null; }
            return fin(x);
          };
          return mark(async (/** @type {any} */ v) => {
            let x = base.w ? await base(v) : base(v);
            for (const s of P) { x = part(x, typeof s === 'string' ? s : s.w ? await s(v) : s(v), L); if (x == null) return null; }
            return fin(x);
          });
        }
        case 'fn': {
          const f = e.f;
          return all(e.args.map((/** @type {any} */ x) => cx(x, L)), f in NUMS ? a => H.nN(L, f, a) : a => MORE[f](L, ...a));
        }
        case 'call': {
          const f = e.f, n = e.args.length, F = e.args.map((/** @type {any} */ x) => cx(x, L)), wt = X.wf(f);
          const chk = () => { if (R.N[f] !== n) H.bad(R, L, f, n); };
          if (!w) return (/** @type {any} */ v) => { chk(); return R.F[f](R, L, ...F.map((/** @type {any} */ x) => x(v))); };
          return mark(async (/** @type {any} */ v) => { chk(); const a = []; for (const x of F) a.push(x.w ? await x(v) : x(v)); return wt ? await R.F[f](R, L, ...a) : R.F[f](R, L, ...a); });
        }
        case 'dcall': return all([cx(e.f, L)].concat(e.args.map((/** @type {any} */ x) => cx(x, L))), a => H.dc(R, L, a[0], a.slice(1)));
        case 'arrop': return all([cx(e.xs, L), cx(e.fn, L)], a => H.arrOp(R, L, e.f, a[0], a[1]));
        case 'tern': {
          const C = cx(e.e, L), Y = cx(e.y, L), N = cx(e.n, L);
          if (!w) return (/** @type {any} */ v) => C(v) ? Y(v) : N(v);
          return mark(async (/** @type {any} */ v) => (C.w ? await C(v) : C(v)) ? (Y.w ? await Y(v) : Y(v)) : (N.w ? await N(v) : N(v)));
        }
        case 'bin': {
          const A = cx(e.a, L), B = cx(e.b, L), o = e.o;
          if (o === '??') return w ? mark(async (/** @type {any} */ v) => { const x = A.w ? await A(v) : A(v); return x != null ? x : (B.w ? await B(v) : B(v)); }) : (/** @type {any} */ v) => { const x = A(v); return x != null ? x : B(v); };
          if (o === 'and') return w ? mark(async (/** @type {any} */ v) => !!(A.w ? await A(v) : A(v)) && !!(B.w ? await B(v) : B(v))) : (/** @type {any} */ v) => !!A(v) && !!B(v);
          if (o === 'or') return w ? mark(async (/** @type {any} */ v) => !!(A.w ? await A(v) : A(v)) || !!(B.w ? await B(v) : B(v))) : (/** @type {any} */ v) => !!A(v) || !!B(v);
          const g = o === '==' ? (/** @type {any} */ a, /** @type {any} */ b) => H.eq(a, b) : o === '!=' ? (/** @type {any} */ a, /** @type {any} */ b) => !H.eq(a, b) : (/** @type {any} */ a, /** @type {any} */ b) => H[OPS[o]](L, a, b);
          return all([A, B], a => g(a[0], a[1]));
        }
      }
      return () => { throw spErr(L, 'WHAT IS THIS?'); };
    }
    /** @param {any} s @returns {any} */
    function st(s) {
      const L = s.line, w = s.cmd || waitsAny(s.cs), E = s.e ? cx(s.e, L) : null;
      /** a value, then what is done with it @param {any} F @param {(v: any, x: any) => any} f */
      const then = (F, f) => !w ? (/** @type {any} */ v) => f(v, F(v)) : mark(async (/** @type {any} */ v) => f(v, F.w ? await F(v) : F(v)));
      switch (s.k) {
        case 'let': { const n = s.n, un = n.toUpperCase() + ' IS ALREADY A NAME: SET IT WITHOUT LET';
          return then(E.w ? mark((/** @type {any} */ v) => { if (!X.again && v.has(n)) throw spErr(L, un); return E(v); }) : (/** @type {any} */ v) => { if (!X.again && v.has(n)) throw spErr(L, un); return E(v); }, (v, x) => { v.set(n, x); }); }
        case 'set': { const n = s.n, un = 'NO NAME ' + n.toUpperCase() + ': LET MAKES ONE';
          return then(E.w ? mark((/** @type {any} */ v) => { if (!v.has(n)) throw spErr(L, un); return E(v); }) : (/** @type {any} */ v) => { if (!v.has(n)) throw spErr(L, un); return E(v); }, (v, x) => { v.set(n, x); }); }
        case 'put': {
          const A = cx(s.a, L), P = s.path.map((/** @type {any} */ g) => typeof g === 'string' ? g : cx(g, L));
          if (!w) return (/** @type {any} */ v) => {
            let o = A(v); const ks = P.map((/** @type {any} */ g) => typeof g === 'string' ? g : g(v));
            const k = ks.pop(); o = H.at(L, o, ks); o[H.place(L, o, k)] = E(v);
          };
          return mark(async (/** @type {any} */ v) => {
            let o = A.w ? await A(v) : A(v); const ks = []; for (const g of P) ks.push(typeof g === 'string' ? g : g.w ? await g(v) : g(v));
            const k = ks.pop(); o = H.at(L, o, ks); o[H.place(L, o, k)] = E.w ? await E(v) : E(v);
          });
        }
        case 'say': return then(E, (v, x) => { H.say(R, x); });
        case 'fail': return then(E, (v, x) => { throw H.fail(L, show(x)); });
        case 'expr': return then(E, () => undefined);
        case 'if': {
          const Y = closures(s.yes, X), N = closures(s.no, X);
          return then(E, (v, x) => { const b = x ? Y : N; return b(v); });
        }
        case 'cmd': {
          const id = s.id, K = Object.keys(s.args), V = K.map(k => cx(s.args[k], L));
          return mark(async (/** @type {any} */ v) => {
            H.cmd0(R, L, id);
            /** @type {Record<string, any>} */ const a = {}; for (let i = 0; i < K.length; ++i) a[K[i]] = V[i].w ? await V[i](v) : V[i](v);
            const r = H.cmd1(R, L, id, a); if (r !== undefined) await r;
          });
        }
        case 'repeat': case 'for': case 'while': {
          // (the step for the loop's own line is the written loop's)
          const memo = s.$js || (s.$js = new Map()), key = (X.again ? 1 : 0) + '|' + X.sig;
          let f = memo.get(key); if (!f) { f = makeJs([s], { top: true, ps: [], lib: null, again: X.again, waits: X.wf, async: w }); if (memo.size > 8) memo.clear(); memo.set(key, f); }
          const g = f; return w ? mark((/** @type {any} */ v) => g(R, v)) : (/** @type {any} */ v) => g(R, v);
        }
      }
      return () => undefined;
    }
    // each statement a step (a loop's is its own), in order
    const S = body.map(st), L = body.map(s => s.line), loops = body.map(s => s.k === 'repeat' || s.k === 'for' || s.k === 'while');
    const one = (/** @type {number} */ i) => { if (!loops[i]) { R.l = L[i]; if (++R.s > R.m) throw H.too(R, L[i]); } };
    if (!S.some(f => f.w)) return (/** @type {any} */ v) => { for (let i = 0; i < S.length; ++i) { one(i); S[i](v); } };
    return mark(async (/** @type {any} */ v) => { for (let i = 0; i < S.length; ++i) { one(i); const f = S[i]; if (f.w) await f(v); else f(v); } });
  }

  /**
   * @param {string} src
   * @param {SplHost} host
   * @param {SplSession} [sess] (THE CONSOLE, spec 54: what lives from one line to the next, its names, functions,
   * libraries and random source; at the top a LET may name a name again)
   * @returns {Promise<SplResult>}
   */
  async function run(src, host, sess) {
    let pr = PARSED.get(src); if (!pr) { pr = parse(src); if (PARSED.size >= 256) PARSED.clear(); PARSED.set(src, pr); }
    const out = /** @type {string[]} */ ([]);
    if (!pr.ok) return { ok: false, error: pr.error, line: pr.line, out, cmds: 0, steps: 0 };
    const lesson=tutorial(pr,'draft',host.has,host.inspect);
    if (lesson) {
      if (!lesson.ok) return {...lesson,out,cmds:0,steps:0};
      if (!host.tutorial) return {ok:false,error:'Open the tutorial in Stellate.',line:1,out,cmds:0,steps:0};
      host.tutorial(lesson.value);
      return {ok:true,tutorial:true,out:[lesson.value.title],cmds:0,steps:0};
    }
    /** @type {Record<string, any>} */ const defs = sess ? sess.defs : Object.create(null);
    // the libraries: each one's functions, and the ones it uses (a name the script makes again is the script's)
    /** @type {Set<string>} */ const loaded = sess ? sess.loaded : new Set();
    /** @param {string} lib @param {number} line */
    const load = async (lib, line) => {
      if (loaded.has(lib)) return; if (loaded.size >= MAX_LIBS) throw spErr(line, MAX_LIBS + ' LIBRARIES AT MOST'); loaded.add(lib);
      let text = host.lib ? host.lib(lib) : null; if (text && typeof text === 'object' && typeof text.then === 'function') text = await text; if (typeof text !== 'string') throw spErr(line, 'NO LIBRARY ' + lib.toUpperCase());
      let lp = LIBS.get(text); if (!lp) { lp = parse(text); if (LIBS.size >= 64) LIBS.clear(); LIBS.set(text, lp); }
      if (!lp.ok) throw spErr(line, 'LIBRARY ' + lib.toUpperCase() + ', LINE ' + lp.line + ': ' + lp.error);
      if ((lp.prog || []).length) throw spErr(line, 'LIBRARY ' + lib.toUpperCase() + ' DOES MORE THAN DEF AND USE');
      for (const u of lp.uses || []) await load(u, line);
      const own = lp.as && lp.as.lib === lib ? lp.as.defs : (lp.as = { lib, defs: Object.keys(lp.defs || {}).map(f => [f, Object.assign({}, lp.defs[f], { lib })]) }).defs;
      for (const [f, d] of own) defs[f] = d;
    };
    try { for (const u of pr.uses || []) await load(u, 0); }
    catch (e) { const x = /** @type {any} */ (e); return { ok: false, error: x.message, line: x.line || 1, out, cmds: 0, steps: 0 }; }
    Object.assign(defs, pr.defs);
    RNG.s = sess ? sess.rng : 88;
    // the defs the run can reach (from the top's calls, through theirs), and which of them may wait: hold a command,
    // or call one that may (worked out over those until nothing changes)
    const prog = pr.prog || [];
    /** @type {string[]} */ const reach = []; /** @type {Record<string, boolean>} */ const seen = Object.create(null);
    // (call(f, ...) may call any: then every def is in reach)
    /** @param {string[] | null} cs */ const visit = cs => { if (cs) for (const g of cs) if (g === '*') { for (const h of Object.keys(defs)) if (!seen[h]) { seen[h] = true; reach.push(h); } } else if (!seen[g] && defs[g]) { seen[g] = true; reach.push(g); } };
    for (const s of prog) visit(s.cs);
    for (let i = 0; i < reach.length; ++i) visit(defs[reach[i]].cs);
    /** @type {Record<string, boolean>} */ const waits = Object.create(null);
    for (let changed = true; changed;) {
      changed = false;
      for (const f of reach) if (!waits[f]) { const d = defs[f]; if (d.cmd || (d.cs && d.cs.some((/** @type {string} */ g) => waits[g]))) { waits[f] = true; changed = true; } }
    }
    const wf = (/** @type {string} */ f) => !!waits[f];
    // the run: its steps (R.s, to R.m: a program's bound, or a typed line's), commands, depth, output, and the table of
    // its functions by name (each made on its first call; a name not there is no function)
    /** @type {any} */ const R = { l: 0, s: 0, m: host.steps || (sess ? MAX_STEPS_LIVE : MAX_STEPS), c: 0, d: 0, out, h: host, defs, F: Object.create(null), N: Object.create(null), W: waits };
    // Both execution paths keep preview source locations outside SPL values.
    const origins=sess?.origins;
    R.mapAt=(/** @type {number} */ line, /** @type {object} */ value)=>{
      origins?.set(value,line);
      return value;
    };
    for (const f of reach) {
      const d = defs[f]; R.N[f] = d.ps.length;
      R.F[f] = (/** @type {any[]} */ ...a) => {
        const sig = (d.lib || '') + '|' + (origins ? 1 : 0) + '|' + (waits[f] ? 1 : 0) + (d.cs || []).map((/** @type {string} */ g) => waits[g] ? 1 : 0).join('');
        const memo = d.body.$js || (d.body.$js = new Map());
        let fn = memo.get(sig); if (!fn) { fn = makeJs(d.body, { top: false, ps: d.ps, lib: d.lib || null, again: false, origins: !!origins, waits: wf, async: !!waits[f] }); memo.set(sig, fn); }
        // Preview sessions can locate maps returned by synchronous library
        // constructors. Keep the shared compiled function and SPL data clean.
        if (origins && d.lib && !waits[f]) {
          const make=fn;
          fn=(/** @type {any[]} */ ...args)=>{
            const value=make(...args);
            if (isMap(value)) origins.set(value,args[1]);
            return value;
          };
        }
        R.F[f] = fn; return fn(...a);
      };
    }
    const top = sess ? sess.vars : new Map();
    try {
      const main = closures(prog, { R, wf, again: !!sess, sig: reach.map(f => (waits[f] ? 'w' : 's') + f).join(',') });
      if (main.w) await main(top); else main(top);
    } catch (e) {
      const x = /** @type {any} */ (e); if (sess) sess.rng = RNG.s;
      if (x instanceof RangeError) return { ok: false, error: 'CALLS TOO DEEP', line: R.l, out, cmds: R.c, steps: R.s };
      const line = x.line || R.l;
      const error = x.explicit ? x.message : explain(src, line, x.message, Object.keys(defs), sess ? [...sess.vars.keys()] : []);
      return { ok: false, error, line, out, cmds: R.c, steps: R.s };
    }
    if (sess) sess.rng = RNG.s;
    return { ok: true, out, cmds: R.c, steps: R.s };
  }

  /** a console's session: run(line) keeps what each line made @param {SplHost} host */
  const session = host => { /** @type {SplSession} */ const sess = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
    return { run: (/** @type {string} */ src) => run(src, host, sess), names: () => [...sess.vars.keys()], funcs: () => Object.keys(sess.defs) }; };

  // ---------------------------------------------------------------- the editor's colours
  // A kind for each character of a script, for the editor to colour (never an error: a broken line is coloured as far
  // as it reads): 0 the rest, 1 a keyword, 2 a number, 3 a string, 4 a comment, 5 a command (a dotted name), 6 a
  // function of SPL's own, 7 a block's word (mangle). Inside a block of another notation the words are coloured alike.
  const PAINT = { kw: 1, num: 2, str: 3, rem: 4, cmd: 5, fn: 6, block: 7 };
  /** @param {string} src @returns {Uint8Array} */
  function paint(src) {
    const k = new Uint8Array(src.length); let i = 0, start = true;
    while (i < src.length) {
      const c = src[i];
      if (c === '\n') { start = true; ++i; continue; }
      if (c === ' ' || c === '\t' || c === '\r') { ++i; continue; }
      if (c === '#') { while (i < src.length && src[i] !== '\n') k[i++] = PAINT.rem; continue; }
      if (c === '"') { const a = i++; while (i < src.length && src[i] !== '"' && src[i] !== '\n') i += src[i] === '\\' ? 2 : 1; if (src[i] === '"') ++i; k.fill(PAINT.str, a, Math.min(i, src.length)); start = false; continue; }
      const rest = src.slice(i, i + 64);
      const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(rest);
      if (num) { k.fill(PAINT.num, i, i + num[0].length); i += num[0].length; start = false; continue; }
      const id = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*/.exec(rest);
      if (id) { const w = id[0], n = w.length;
        const kind = KEYWORDS.has(w) ? PAINT.kw : start && BLOCKS[w] ? PAINT.block : start && w.includes('.') ? PAINT.cmd : FUNCS.has(w) && src[i + n] === '(' ? PAINT.fn : 0;
        if (kind) k.fill(kind, i, i + n); i += n; start = false; continue; }
      ++i; start = false;
    }
    return k;
  }

  // Editing an unfinished program must not run it or require a closing END.
  // Use the reader's own tokens so strings and comments cannot declare names.
  /** @param {string} above complete lines before the caret */
  function scope(above) {
    /** @returns {SplScope} */
    const root = () => ({ bindings:new Map(), parameters:Object.create(null), block: '', names: [], funcs: [], imports: [], knobs: [], words: [], local: false });
    let s = root();
    /** @type {{kind:string, outer:SplScope}[]} */ const stack = [];
    for (const line of above.split('\n')) {
      let t;
      try { t = tokens(line, 0); } catch { continue; }
      if (!t.length || t[0].t !== 'id') continue;
      const w = t[0].v, name = t[1]?.t === 'id' ? t[1].v : '';
      if (w === 'end' && t.length === 1) { s = stack.pop()?.outer || s; continue; }
      if (!s.block && BLOCKS[w] && (name || t[1]?.t === 'str')) {
        stack.push({ kind: w, outer: s });
        s = root(); s.block = w;
        const vocab = BLOCKS[w].vocabulary?.(t[2]?.v === 'makes');
        if (vocab) { s.names.push(...vocab.names); s.funcs.push(...vocab.funcs); s.words.push(...vocab.words); }
        continue;
      }
      if (w === 'use' && !s.block && t[1]?.t === 'str') s.imports.push(t[1].v);
      if (s.block && w.toLowerCase() === 'knob') {
        const knob = s.block === 'mangle' ? String(t[1]?.v || '').toUpperCase().slice(0, 10) : name;
        if (/^[a-z_]\w*$/i.test(knob)) { s.knobs.push(knob); s.names.push(knob); }
        continue;
      }
      if (s.block === 'mangle') {
        if (t[1]?.v === '=') s.names.push(w);
        continue;
      }
      if (w === 'def' && name) {
        s.funcs.push(name);
        stack.push({ kind: w, outer: s });
        s.parameters[name] = t.slice(2).filter(x => x.t === 'id').map(x => x.v);
        s = { ...s, local: true, bindings:new Map(), knobs: [], names: s.parameters[name].slice() };
      } else if (w === 'if' || w === 'repeat' || w === 'for' || w === 'while' || (s.block === 'effect' && w === 'oversample' && t[1]?.t === 'num')) {
        stack.push({ kind: w, outer: s });
        s = { ...s, names: s.names.slice(), bindings:new Map(s.bindings) };
        if (w === 'for' && name) {
          s.names.push(name); s.bindings.delete(name);
          if (s.block==='effect' && t[3]?.v!=='stereo') s.names.push('pan');
        }
        if (t[t.length - 2]?.v === 'as' && t[t.length - 1].t === 'id') { s.names.push(t[t.length - 1].v); s.bindings.delete(t[t.length - 1].v); }
      } else if ((w === 'else' || w === 'elif') && stack[stack.length - 1]?.kind === 'if') {
        s.names = stack[stack.length - 1].outer.names.slice();
        s.bindings = new Map(stack[stack.length - 1].outer.bindings);
      } else if (!s.block && w==='let' && name) {
        s.names.push(name);
        s.bindings.delete(name);
        if (t[2]?.v==='=' && t[3]?.t==='id' && t[4]?.v==='(') {
          try {
            const {e,rest}=expr(t.slice(3),0);
            if (!rest.length && e.k==='call') s.bindings.set(name,{fn:e.f,
              literals:e.args.map(scalarLiteral)});
          } catch { /* The declaration is still being typed. */ }
        }
      } else if (!s.block && t[1]?.v==='=') s.bindings.delete(w);
      else if (name && (w === 'let' || (s.block === 'effect' && /^(state|line)$/i.test(w)))) s.names.push(name);
    }
    if (!s.block) {
      s.funcs.push(...FUNCS);
      s.words.push(...KEYWORDS, ...Object.keys(BLOCKS));
    }
    return s;
  }

  /** @param {string} line */
  function nextIndent(line) {
    const pad = /^\s*/.exec(line)?.[0] || '';
    const word = /^\s*([a-z]+)\b/.exec(line)?.[1] || '';
    return pad + (BLOCKS[word] || /^(repeat|if|else|for|while|def|oversample)$/.test(word) ? '  ' : '');
  }

  // Suggest only an unambiguous single insertion, deletion, substitution or
  // adjacent swap. Preserve the spelling of the declaration in the hint.
  /** @param {string} name @param {string[]} pool */
  function nearby(name, pool) {
    const a = name.toLowerCase();
    if (a.length < 3) return '';
    const matches = [];
    for (const candidate of new Set(pool)) {
      const b = candidate.toLowerCase();
      if (a === b) return candidate;
      if (Math.abs(a.length - b.length) > 1) continue;
      let i = 0;
      while (i < a.length && a[i] === b[i]) ++i;
      const replace = a.slice(i + 1) === b.slice(i + 1);
      const swap = a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
      const drop = a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
      if (a.length === b.length ? replace || swap : drop) matches.push(candidate);
    }
    return matches.length === 1 ? matches[0] : '';
  }

  /** @param {string} src @param {number} line @param {string} message @param {string[]} [funcs] @param {string[]} [names] */
  function explain(src, line, message, funcs = [], names = []) {
    const m = /^NO (NAME|FUNCTION) (?:CALLED )?(\w+)(?::|$)/.exec(message);
    if (!m || !line) return message;
    const s = scope(src.split('\n').slice(0, line - 1).join('\n'));
    const hint = nearby(m[2], m[1] === 'FUNCTION' ? s.funcs.concat(funcs) : s.names.concat(s.local ? [] : names));
    if (hint && hint.toUpperCase() === m[2].toUpperCase()) return 'NO ' + m[1] + ' ' + m[2] + ' here. A function sees what it is given: put it in the brackets'; // (it is made outside this function)
    return hint ? 'NO ' + m[1] + ' ' + m[2] + '. Did you mean ' + hint + '?' : message;
  }

  // An open exercise describes what may change, without supplying an answer.
  /** @type {S88SplApi['studyGoal']} */
  function studyGoal(source) {
    const pitch=/^pitch last ([1-9]\d?)$/.exec(source);
    if (pitch) return {kind:'pitch',count:Number(pitch[1])};
    if (source==='time last 1') return {kind:'time'};
    const pad=/^move pad ([0-7])$/.exec(source);
    return pad?{kind:'pad',pad:Number(pad[1])}:null;
  }

  // A study suggests a single action. Parse its arguments without running
  // anything. Only these reversible controls may appear on the guide.
  /** @type {S88SplApi['studyAction']} */
  function studyAction(source) {
    const p=parse(source), row=p.prog?.[0];
    const allowed=/** @type {Record<string,string>} */ ({
      'step.pitch':'s n','step.gate':'s','step.slide':'s','step.accent':'s',
      'note.edit':'i n','paint.beats':'slot value','insert.param':'t slot k value',
      'op.value':'k key value','env.value':'k where key value',
      'lane.set':'j s v','track.select':'t','section.bars':'k bars','mangle.param':'i k value'
    });
    if (!p.ok || p.prog?.length!==1 || row?.k!=='cmd' || !Object.hasOwn(allowed,row.id) ||
        p.uses?.length || Object.keys(p.defs || {}).length) return null;
    const keys=allowed[row.id].split(' ');
    if (Object.keys(row.args).length!==keys.length || !keys.every(k=>{
      const e=row.args[k];
      if (e?.k!=='lit') return false;
      if (k==='where') return e.v==='op';
      if (k==='key') return row.id==='op.value'?e.v==='damp':e.v==='d';
      if (k==='n' && e.v>127) return false;
      if (k==='value') {
        if (row.id==='paint.beats' && (e.v<1 || e.v>16)) return false;
        if (row.id==='env.value' && (e.v<1 || e.v>10000)) return false;
        if (['op.value','insert.param'].includes(row.id) && e.v>100) return false;
      }
      return (row.id==='mangle.param' && k==='k'
        ? typeof e.v==='string' && /^[a-z][a-z0-9_]*$/i.test(e.v)
        : Number.isSafeInteger(e.v) && e.v>=0);
    })) return null;
    return {source,cmd:row.id,args:Object.fromEntries(keys.map(k=>[k,row.args[k].v]))};
  }

  /** @param {any} e */
  function scalarLiteral(e) {
    if (e.k==='lit') return e.v;
    if (e.k==='neg' && e.a.k==='lit' && typeof e.a.v==='number') return -e.a.v;
  }

  // Read a whole tutorial before starting it. No watched command, sample
  // argument or other line of contributed code runs while reading the file.
  /** @type {S88SplApi['tutorial']} */
  function tutorial(p,key='draft',has,inspect) {
    const prog=p.prog || [];
    if (prog[0]?.e?.f!=='tutorial' || prog[0].k!=='expr' || p.defs?.tutorial) return null;
    let line=prog[0].line;
    /** @param {any} e @returns {any} */
    function literal(e) {
      const value=scalarLiteral(e);
      if (value!==undefined) return value;
      if (e.k==='list') return e.items.map(literal);
      if (e.k==='map') {
        const keys=new Set();
        return Object.fromEntries(e.kv.map(([k,v])=>{
          if (keys.has(k)) throw spErr(line,'Duplicate tutorial field '+k);
          keys.add(k);
          return [k,literal(v)];
        }));
      }
      throw spErr(line,'Use a literal value in a tutorial.');
    }
    const header='page about chapters finish order';
    const fields='page touch pointer focus miss done args try hits steps part guide loopTrack listen sweep mark bar clipBar trimFrom midFade clipState painting clipTool';
    const string=(/** @type {any} */ v)=>typeof v==='string' && !!v.trim();
    const map=(/** @type {any} */ v)=>v && typeof v==='object' && !Array.isArray(v);
    /** @type {HelpStep[]} */
    const steps=[];
    let title='',options;
    try {
      if (p.uses?.length || Object.keys(p.defs || {}).length) throw spErr(line,'Keep only tutorial and watch calls in this file.');
      for (const [i,s] of prog.entries()) {
        line=s.line;
        const name=i?'watch':'tutorial';
        if (s.k!=='expr' || s.e.f!==name || s.e.args.length<(i?2:1) || s.e.args.length>(i?3:2))
          throw spErr(line,'Expected '+name+' here.');
        const args=s.e.args.map(literal), id=args[0], opts=args[i?2:1] ?? {};
        if (!string(id) || !map(opts)) throw spErr(line,'Give '+name+' a name and an options map.');
        for (const [k,v] of Object.entries(opts)) {
          const allowed=(i?fields:header).split(' ');
          if (!allowed.includes(k)) {
            const hint=nearby(k,allowed);
            throw spErr(line,'Unknown '+name+' option '+k+(hint?'. Did you mean '+hint+'?':''));
          }
          const valid=k==='pointer'?Array.isArray(v) && [2,4].includes(v.length) && v.every(n=>Number.isFinite(n) && n>=0 && n<=1)
            : k==='hits'?Array.isArray(v) && v.length>0 && v.length<=16 && new Set(v).size===v.length &&
                v.every(n=>Number.isInteger(n) && n>=1 && n<=16)
            : k==='listen'?Array.isArray(v) && v.length>=2 && v.length<=16 && v.every(cue=>string(cue) && cue.trim() && cue.length<=30)
            : ['args','try','part','steps','sweep','mark'].includes(k)?map(v)
            : ['touch','chapters'].includes(k)?Array.isArray(v) && v.every(string) && (k!=='touch' || v.length===2)
            : ['order','bar','clipBar','trimFrom','loopTrack'].includes(k)?Number.isInteger(v)
            : ['painting','midFade'].includes(k)?typeof v==='boolean':string(v);
          if (!valid) throw spErr(line,'Check the value of '+k);
        }
        if (!i) { title=id; options=opts; continue; }
        if (!string(args[1])) throw spErr(line,'Write an instruction for '+id);
        const error=inspect?.(id,Object.keys(opts.args || {}),'args') ||
          (opts.try && inspect?.(id,Object.keys(opts.try),'try'));
        if (error) throw spErr(line,error);
        if (has && !has(id)) throw spErr(line,'Unknown command '+id);
        if (opts.mark) {
          const {side,span}=opts.mark;
          if (id!=='paint.stroke' || !['left','right'].includes(side) || Object.keys(opts.mark).length!==2 ||
              !Number.isInteger(span) || span<1 || span>160)
            throw spErr(line,'Use mark with paint.stroke, side "left" or "right" and span from 1 to 160 pixels.');
          opts.page ??= 'vid';
          opts.focus ??= 'paint.canvas';
        }
        if (opts.sweep) {
          const {track,left,right}=opts.sweep;
          if (id!=='patch.value' || !string(opts.args?.key) || !Number.isInteger(track) || track<0 || track>7 ||
              Object.keys(opts.sweep).length!==3 || ![left,right].every(s=>string(s) && s.trim() && s.length<=30))
            throw spErr(line,'Use sweep with patch.value, args.key, a track from 0 to 7 and short left and right listening hints.');
          opts.page ??= 'sound';
        }
        if (opts.listen) {
          const k=opts.args?.k;
          if (id!=='section.launch' || !Number.isInteger(k) || k<0 || k+opts.listen.length>512)
            throw spErr(line,'Use listen with section.launch and a starting section k in args.');
          opts.page ??= 'arrange';
          opts.touch ??= ['PLAY FROM '+(k+1),'Follow each section.'];
        }
        if (opts.loopTrack!==undefined) {
          const {k,bars}=opts.args || {};
          if (id!=='section.bars' || opts.loopTrack<0 || opts.loopTrack>7)
            throw spErr(line,'Use loopTrack with section.bars and a track index from 0 to 7.');
          if (!Number.isInteger(k) || k<0 || k>=512 || !Number.isInteger(bars) || bars<1 || bars>256)
            throw spErr(line,'Give section.bars a section k from 0 to 511 and bars from 1 to 256 in args.');
          opts.page ??= 'arrange';
          opts.touch ??= ['SET '+bars+(bars===1?' BAR':' BARS'),'Tap the bar count.'];
        }
        if (id==='section.unlink') {
          const k=opts.args?.k;
          if (!Number.isInteger(k) || k<0 || k>=512)
            throw spErr(line,'Give section.unlink a section index from 0 to 511 in args.k.');
          opts.page ??= 'arrange';
          opts.touch ??= ['SECTION '+(k+1),'Tap UNLINK.'];
        }
        if (id==='pattern.len' && opts.part) {
          const length=opts.args?.value;
          if (!Number.isInteger(length) || length<1 || length>256)
            throw spErr(line,'Give pattern.len a value from 1 to 256 steps in args.');
          opts.page ??= 'notes';
          opts.touch ??= ['TRACK '+(opts.part.t+1),'Set STEPS to '+length+'.'];
        }
        if (opts.steps) {
          const {track,count,section,compare}=opts.steps;
          if (!['step.gate','step.pitch','step.slide','step.accent'].includes(id) ||
              !Number.isInteger(track) || track<0 || opts.args || opts.try || opts.focus || opts.part ||
              Object.keys(opts.steps).some(k=>!['track','count','section','compare'].includes(k)))
            throw spErr(line,'Use steps with a track index and step.gate, step.pitch, step.slide or step.accent.');
          if (section!==undefined || compare!==undefined) {
            if (id!=='step.accent' || section===compare || ![section,compare].every(k=>Number.isInteger(k) && k>=0 && k<512))
              throw spErr(line,'For step.accent choose two different sections from 0 to 511 in section and compare.');
            opts.part={k:section,t:track,separate:true};
          }
          if (count!==undefined && (id!=='step.gate' || !Number.isInteger(count) || count<1 || count>16))
            throw spErr(line,'Use count with step.gate and choose 1 to 16 notes.');
          opts.page ??= 'notes';
        }
        if (opts.hits && (id!=='drum.hit' || !Number.isInteger(opts.args?.pad) ||
            opts.args.pad<0 || opts.args.pad>7 || Object.keys(opts.args).length!==1 || opts.try))
          throw spErr(line,'Use hits with drum.hit and args containing only a pad from 0 to 7.');
        if (opts.hits) {
          opts.page ??= 'notes';
          opts.touch ??= ['DRUMS','Tap the marked step.'];
        }
        if (opts.part && (![opts.part.k,opts.part.t].every(n=>Number.isInteger(n) && n>=0)))
          throw spErr(line,'Give part a section k and a track t.');
        if (opts.part) {
          const {range,separate,check}=opts.part;
          if (Object.keys(opts.part).some(k=>!['k','t','separate','range','check'].includes(k)) ||
              (separate!==undefined && typeof separate!=='boolean'))
            throw spErr(line,'Use k, t, separate, check and range in part. Set separate to true or false.');
          if (check!==undefined) {
            if (id!=='note.add' || !['beats','notes'].includes(check) || range!==undefined || opts.args)
              throw spErr(line,'Use part.check "beats" or "notes" with note.add, without range or args.');
            const notes=opts.try?.notes;
            if (!Array.isArray(notes) || !notes.length || notes.length>32 ||
                notes.some(n=>!map(n) || ![n.s,n.n,n.l].every(Number.isInteger) ||
                  n.s<0 || n.n<0 || n.n>127 || n.l<1 || n.s+n.l>256) ||
                new Set(notes.map(n=>n.s+'/'+n.n)).size!==notes.length)
              throw spErr(line,'Give try.notes up to 32 distinct notes with step s, pitch n and length l.');
            if (check==='beats' && (notes.length!==1 || notes[0].s!==0))
              throw spErr(line,'For beats, put one example at step zero in try.notes.');
          }
          if (range!==undefined) {
            if (id!=='note.add' || !Array.isArray(range) || range.length!==2 ||
                !range.every(n=>Number.isInteger(n) && n>=1 && n<=256) || range[0]>range[1])
              throw spErr(line,'For note.add, give range a first and last step from 1 to 256.');
          }
          if (range!==undefined || check!==undefined) {
            opts.page ??= 'notes';
            opts.focus ??= 'roll.grid';
          }
        }
        // Derive both displays from one command address. Authors can still
        // override the hint or point to a different control.
        if (id==='track.select' && opts.args?.t!==undefined) {
          const t=opts.args.t;
          if (!Number.isInteger(t) || t<0) throw spErr(line,'Choose a track index starting at 0.');
          opts.focus ??= 'trk.'+t;
          opts.miss ??= 'Choose track '+(t+1)+'.';
          opts.page ??= options.page;
          if (opts.page==='notes' || opts.page==='sound') opts.touch ??= ['TRACK '+(t+1),'Pick it in the list.'];
        }
        if (id==='song.bpm' && Number.isInteger(opts.args?.value))
          opts.touch ??= ['TEMPO '+opts.args.value,'Tap BPM to type it.'];
        if (id==='song.key' && Number.isInteger(opts.args?.value))
          opts.touch ??= ['KEY','Choose the root.'];
        if (id==='song.scale' && string(opts.args?.value))
          opts.touch ??= ['SCALE','Choose '+opts.args.value+'.'];
        if (id==='preset.load' && ['kit','patch'].includes(opts.args?.for) && string(opts.args.name)) {
          opts.page ??= 'sound';
          opts.touch ??= [opts.args.for==='kit'?'KIT':'SOUND',opts.args.name];
        }
        steps.push({...opts,cmd:id,text:args[1]});
      }
      if (!steps.length) throw spErr(line,'Add a watch step.');
      return {ok:true,value:{about:'',...options,key,title,steps}};
    } catch (e) {
      return {ok:false,line,error:e instanceof Error?e.message:String(e)};
    }
  }

  // Inspect only the literal parts of a score. Expressions still belong to
  // the interpreter, including calculated weights and whole step lists.
  /** @type {S88SplApi['transitionIssue']} */
  function transitionIssue(p,ops,pads=[]) {
    if (!p.ok) return null;
    for (const cmd of p.prog || []) {
      if (cmd.id!=='section.transition') continue;
      const {mode,steps}=cmd.args;
      if (!steps) {
        if (pads.length && mode?.k==='lit' && mode.v && !pads.some(t=>t.name===mode.v)) {
          const name=String(mode.v), match=pads.find(t=>t.op===name.toUpperCase())?.name || nearby(name,pads.map(t=>t.name));
          return {line:mode.line || cmd.line,error:'Unknown transition "'+name+'". '+(match?'Try "'+match+'".':'Supply steps for a custom move.')};
        }
        continue;
      }
      if (mode?.k==='lit' && !/^[A-Z][A-Z0-9 ]{0,14}$/.test(mode.v))
        return {line:mode.line || cmd.line,error:'Name the move in 1 to 15 uppercase letters, spaces or digits. Start with a letter.'};
      if (steps.k!=='list') continue;
      const rows=steps.items;
      if (!rows.length || rows.length>16)
        return {line:rows[16]?.line || steps.line || cmd.line,error:'Use 1 to 16 transition steps.'};
      for (const [i,row] of rows.entries()) {
        const line=row.line || cmd.line, label='Step '+(i+1)+'. ';
        if (row.k==='lit' || row.k==='list') return {line,error:label+'Write {op: "DRY", parts: 1}.'};
        if (row.k!=='map') continue;
        const seen=new Set();
        for (const [key,value] of row.kv) {
          if (seen.has(key)) return {line:value.line || line,error:label+'Duplicate '+key+'.'};
          if (key!=='op' && key!=='parts') return {line:value.line || line,error:label+'Unknown '+key+'. Use op and parts.'};
          seen.add(key);
        }
        const {op,parts}=Object.fromEntries(row.kv);
        if (!op || !parts) return {line,error:label+'Add '+(!op?'op':'parts')+'.'};
        if (op.k==='lit') {
          if (!ops.includes(op.v)) {
            const name=String(op.v);
            const match=pads.find(t=>t.name===name.toUpperCase())?.op || nearby(name,ops);
            return {line:op.line || line,error:label+'Unknown operation "'+name+'". '+(match?'Try "'+match+'".':'Press Tab inside op quotes.')};
          }
          if (rows.length>1 && ['AUTO','SPLICER'].includes(op.v))
            return {line:op.line || line,error:label+op.v+' needs the whole transition.'};
        }
        if ((parts.k==='neg' && parts.a.k==='lit') ||
            (parts.k==='lit' && (!Number.isInteger(parts.v) || parts.v<1 || parts.v>16)))
          return {line:parts.line || line,error:label+'Use a whole number from 1 to 16 for parts.'};
      }
    }
    return null;
  }

  // Read a literal transition without running the script. Shared by the live
  // diagram and factory compiler. General SPL expressions still run normally.
  /** @param {ReturnType<S88SplApi['parse']>} p */
  function transition(p) {
    if (!p.ok || p.prog?.length !== 1 || p.uses?.length || Object.keys(p.defs || {}).length) return null;
    const cmd = p.prog[0], a = cmd.args;
    if (cmd.id !== 'section.transition' || !a?.k?.here || a.k.path.join('.') !== 'section' ||
        a.mode?.k !== 'lit' || typeof a.mode.v !== 'string' || a.steps?.k !== 'list' || Object.keys(a).length !== 3) return null;
    const steps = [];
    for (const item of a.steps.items) {
      if (item.k !== 'map' || item.kv.length !== 2) return null;
      const fields = Object.fromEntries(item.kv);
      if (fields.op?.k !== 'lit' || fields.parts?.k !== 'lit') return null;
      steps.push({ op: fields.op.v, parts: fields.parts.v });
    }
    return {mode: a.mode.v, steps};
  }

  // Only leading comment lines describe the file. A comment on a function
  // or a pasted example further down never changes the program's identity.
  /** @type {S88SplApi['metadata']} */
  function metadata(src, fail) {
    /** @type {SplMetadata} */
    const info = {};
    const limits = { title:40, icon:48, about:180, author:48, pad:80, gallery:24, section:20, factory:3, insert:32, revision:1 };
    for (let start=0; start<src.length;) {
      const end = src.indexOf('\n',start);
      const line = src.slice(start,end<0 ? src.length : end).replace(/\r$/,'');
      start = end<0 ? src.length : end+1;
      if (!/^\s*(#|$)/.test(line)) break;
      const match = /^\s*#\s*@(title|icon|about|author|pad|gallery|section|factory|insert|revision)\b(.*)$/.exec(line);
      if (!match) continue;
      const key = /** @type {keyof SplMetadata} */ (match[1]), value = match[2].trim();
      if (info[key] !== undefined) fail?.('Duplicate @'+key);
      else if (!value || value.length > limits[key]) fail?.('@'+key+' needs 1 to '+limits[key]+' characters');
      else info[key] = value;
    }
    return info;
  }

  // A transition is data (ui/transitions/NAME.json: name, icon, about, slot, colour, pad, steps); Script shows it as
  // the command that puts it on a section, to edit and run
  /** @param {{ name: string, about?: string, steps: { op: string, parts: number }[] }} d */
  function transitionScript(d) {
    return (d.about ? '# @about '+d.about+'\n' : '')+'section.transition k=here.section mode='+JSON.stringify(d.name)+' steps=[\n'+
      d.steps.map(x=>'  {op: '+JSON.stringify(x.op)+', parts: '+Number(x.parts)+'}').join(',\n')+'\n]\n';
  }

  // A value as an SPL literal, laid out as written by hand: short lists and maps on a line, longer ones a member a line
  /** @param {any} v @param {number} [ind] @returns {string} */
  function literalText(v,ind=0) {
    const pad='  '.repeat(ind);
    const flat=(/** @type {any} */ x)=>x==null ? 'null' : typeof x!=='object' ? JSON.stringify(x) : Array.isArray(x) ? '['+x.map(flat).join(', ')+']' :
      '{'+Object.entries(x).map(([k,y])=>k+': '+flat(y)).join(', ')+'}';
    const one=flat(v);
    if (v==null || typeof v!=='object' || one.length+pad.length<=116) return one;
    if (Array.isArray(v)) return '[\n'+v.map(x=>pad+'  '+literalText(x,ind+1)).join(',\n')+'\n'+pad+']';
    return '{\n'+Object.entries(v).map(([k,x])=>pad+'  '+k+': '+literalText(x,ind+1)).join(',\n')+'\n'+pad+'}';
  }
  // A factory tutorial is data (ui/tutorials/NAME.json: title, its header fields, steps each {watch, say, ...}); Script
  // shows it as the tutorial() and watch() calls a tutorial of your own is written in
  /** @param {{ title: string, steps: { watch: string, say: string }[] } & Record<string, any>} d */
  function tutorialScript(d) {
    const {title,steps,...head}=d;
    return 'tutorial('+JSON.stringify(title)+', '+literalText(head)+')\n'+steps.map(st=>{
      const {watch,say,...rest}=st;
      return '\nwatch('+JSON.stringify(watch)+', '+JSON.stringify(say)+(Object.keys(rest).length ? ', '+literalText(rest) : '')+')\n';
    }).join('');
  }
  // A Loss Studio panel is data (ui/loss/NAME.json: title, about, panel); Script shows it as its let panel
  /** @param {{ title: string, about: string, panel: any[] }} d */
  function lossScript(d) { return '# @title '+d.title+'\n# @about '+d.about+'\nlet panel = '+literalText(d.panel)+'\n'; }

  window.S88Spl = { controlNumber, literalText, tutorialScript, lossScript, transitionScript, knobUnits, knobValue, scope, nextIndent, nearby, metadata, studyAction, studyGoal, tutorial, MAX_STEPS, MAX_STEPS_LIVE, MAX_CMDS, MAX_LOOP, MAX_LEN, MAX_DEPTH, FUNCS: [...FUNCS].sort(), KEYWORDS: [...KEYWORDS], parse, transition, transitionIssue, ir: parse, numeric, run, show, session, paint, block: (/** @type {string} */ word, /** @type {any} */ reader) => { BLOCKS[word] = reader; }, NUMS: Object.keys(NUMS) };
  if (window.S88SongSpl) window.S88SongSpl.reserved = [...(window.S88Spl.KEYWORDS || []), ...(window.S88Spl.FUNCS || [])]; // (a script it writes names nothing after them)
})();
