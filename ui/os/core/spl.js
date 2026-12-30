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
//   for i in 0..4 ... end                a loop (i 0 to 3; `0..64 by 16` in steps); `repeat 4` with no name
//   for x in xs as i ... end             each item of a list (a string's letters, a map's names)
//   while n < 10 ... end                 a loop while it holds; break and continue in any loop
//   if n > 2 ... else ... end            a choice
//   def f(a, b) ... return a + b end     a function; called as f(1, 2), alone on a line or in an expression
//   let g = f                            a function's name alone is the function, as a value (the string "f")
//   use "euclid"                         a library's functions, from the host (ui/spl/libraries/euclid.spl)
//   say "BARS " + n                      a line to the output
//   fail "WHY"                           stop here, with why
//   test "an octave" ... end             a test: kept, and run only when tests are (ui/os/core/spl-test.js)
//   expect f(2) is 4                     what must hold: is, near, between, has, plays, repeats every, fails, changes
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
  // SPL maps only gain keys. Count additions without scanning the map on each write.
  const sizes = new WeakMap();
  function mapSize(/** @type {number} */ line, /** @type {number} */ n) {
    if (n > MAX_LEN) throw spErr(line, 'A map holds ' + MAX_LEN + ' names at most');
    return n;
  }
  const BAD_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
  const KEYWORDS = new Set(['let', 'repeat', 'as', 'end', 'if', 'elif', 'else', 'say', 'fail', 'and', 'or', 'not', 'true', 'false', 'song',
    'for', 'in', 'while', 'break', 'continue', 'def', 'return', 'use', 'none', 'here', 'export']);
  const TYPE_MAP = /** @type {Record<string, string>} */ ({ num: 'num', str: 'str', bool: 'bool', list: 'list', map: 'map', fn: 'fn', none: 'none', any: 'any' });
  const VALID_TYPES = 'num, str, bool, list, map, fn, none, any';
  const CLOSURES = new WeakMap(); // fn -> { name, ps, minArity, maxArity, hasRest, env, file, line, async, defaults }
  /** @param {string} raw @param {number} line */
  const normType = (raw, line) => { const t = TYPE_MAP[raw]; if (!t) throw spErr(line, 'There is no type ' + String(raw) + ': use ' + VALID_TYPES); return t; };
  /** @param {any} f @param {any} meta */
  const mkFn = (f, meta) => { CLOSURES.set(f, meta); return f; };
  // a word SPL keeps for itself, said as such where a name was wanted (break, list, type: not a name of the script's)
  /** @param {any} t @returns {string} */
  const reserved = t => !t || t.t !== 'id' ? '' : KEYWORDS.has(t.v) ? t.v + ' is a word of SPL\'s own: pick another name'
    : FUNCS.has(t.v) ? t.v + ' is one of SPL\'s own functions: pick another name' : '';
  // blocks written in a notation of their own (a MANGLE's formulas, os/core/spl-mangle.js): WORD NAME ... END, the lines
  // between kept as written and read by the block's reader into calls of a library's functions: { lib, calls: [[f, ...values]] }
  // (text: the block as written, the comment lines just above it to its END: what a design made by it shows as its SPL)
  // (nests: its body is SPL, so an END closing an IF or a REPEAT inside it is the body's, not the block's)
  /** @type {Record<string, Parameters<S88SplApi['block']>[1]>} */
  const BLOCKS = Object.create(null);

  // ---------------------------------------------------------------- the words of a line
  // (sticky: each read where the last left off)
  const RE_NUM = /(\d+(?:\.(?!\.)\d*)?|\.\d+)(e[+-]?\d+)?/iy, RE_ID = /[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*/y, RE_DOT = /\.([A-Za-z_][A-Za-z0-9_]*)/y, RE_OP = /==|!=|<=|>=|\?\?|\?\.|\.\.\.|\.\.|=>|->|[-+*/%<>()=,\[\]{}:?|]/y;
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
      if (cc === 102 && i + 1 < s.length && s.charCodeAt(i + 1) === 34) { // (an f"..." interpolated string)
        let j = i + 2, litBuf = '';
        /** @type {({ k: 'str', v: string } | { k: 'expr', tk: any[] })[]} */ const parts = [];
        const flush = () => { if (litBuf) { parts.push({ k: 'str', v: litBuf }); litBuf = ''; } };
        while (j < s.length && s[j] !== '"') {
          textSize(line, litBuf.length + 1);
          const ch = s[j];
          if (ch === '\\' && j + 1 < s.length) { const e = s[j + 1]; litBuf += e === 'n' ? '\n' : e === 'r' ? '\r' : e === 't' ? '\t' : e; j += 2; continue; }
          if (ch === '{') {
            if (s[j + 1] === '{') { litBuf += '{'; j += 2; continue; }
            flush();
            let depth = 1, k = j + 1, inStr = false;
            while (k < s.length && depth > 0) {
              const c2 = s[k];
              if (inStr) { if (c2 === '\\' && k + 1 < s.length) { k += 2; continue; } if (c2 === '"') inStr = false; k++; continue; }
              if (c2 === '"') { inStr = true; k++; continue; }
              if (c2 === '{') depth++;
              else if (c2 === '}') depth--;
              k++;
            }
            if (depth !== 0) err('Add } to close { in f-string.');
            const inner = s.slice(j + 1, k - 1);
            if (!inner.trim()) err('{} in f"..." wants something in it. For the braces themselves, {{ }}');
            parts.push({ k: 'expr', tk: lex(inner, line) });
            j = k; continue;
          }
          if (ch === '}' && s[j + 1] === '}') { litBuf += '}'; j += 2; continue; }
          litBuf += ch; j++;
        }
        if (j >= s.length) err('Add " at the end of the text.');
        flush();
        out.push({ t: 'fstr', parts, raw: s.slice(i + 2, j) }); i = j + 1; continue;
      }
      if (cc === 34) { // (a "string")
        let j = i + 1, v = '';
        while (j < s.length && s[j] !== '"') { textSize(line, v.length + 1); if (s[j] === '\\' && j + 1 < s.length) { const e = s[j + 1]; v += e === 'n' ? '\n' : e === 'r' ? '\r' : e === 't' ? '\t' : e; j += 2; } else v += s[j++]; }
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
      err(s[i] === '&' ? 'In SPL it is and: a > 1 and b > 1' : s[i] === '!' ? 'In SPL it is not: not a' : s[i] === ';' ? 'Each statement has a line of its own, with no ;' : 'What is ' + s[i] + '?');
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
  // A step is a line run or a time round a loop. What a function does to a long list or text is work too, so it is
  // charged for by its length: no few lines can hold the page, or fill its memory. METER is the run that pays.
  /** @type {{ s: number, m: number, l: number, done?: boolean }} */ const NOBODY = { s: 0, m: Infinity, l: 0 };
  let METER = NOBODY;
  /** @param {number} l the line (0: the one being run) @param {number} n */
  const work = (l, n) => { if ((METER.s += Math.ceil(n)) > METER.m) throw spErr(l || METER.l, tooMuch(METER.m)); };
  const tooMuch = (/** @type {number} */ m) => 'This takes more than ' + m + ' steps. Is there a loop that does not end?';
  const isInt = Number.isInteger, hasOwn = Object.prototype.hasOwnProperty; // (held: a global read is slow in some hosts' realms)
  const isNum = (/** @type {any} */ x) => typeof x === 'number', isList = Array.isArray, isMap = (/** @type {any} */ x) => x != null && typeof x === 'object' && !Array.isArray(x);
  // The same curve runs in both directions. A typed measurement selects
  // the closest physical value among the 101 possible insert settings.
  /** @param {FaceControl} c @param {number} t */
  function controlNumber(c,t) {
    return c.scale==='exp'?c.low*Math.pow(c.high/c.low,t):
      c.scale==='powers'?c.low*2**((c.high>c.low?1:-1)*Math.round(t*Math.abs(Math.log2(c.high/c.low)))):
      c.scale==='choice'?c.low+Math.round(t*(c.high-c.low)):
      c.scale==='steps'?c.low+Math.round(t*(c.high-c.low)):c.low+t*(c.high-c.low);
  }
  /** @param {string} unit */
  function knobUnits(unit) {
    return unit==='ms'?['ms','s']:unit==='Hz'?['Hz','kHz']:[unit];
  }
  /** a setting that goes in whole steps: "F1" where it is a note, else the step and its unit ("-5st", "3/16")
   * @param {FaceControl} c @param {string} text */
  function stepValue({low,high,unit},text) {
    const said=converted(METER.l,'trim',text), note=unit==='note' && /^([A-G])(#|b)?(-?\d)$/.exec(said), plain=/^([+-]?\d+)\s*([\s\S]*)$/.exec(said);
    const at=note?[9,11,0,2,4,5,7]['ABCDEFG'.indexOf(note[1])]+(note[2]==='#'?1:note[2]?-1:0)+12*(number(METER.l, note[3])+1):
      unit!=='note' && plain && converted(METER.l,'lower',plain[2])===converted(METER.l,'lower',unit||'')?number(METER.l, plain[1]):NaN;
    if (!(at>=low && at<=high)) return {error:unit==='note'?'Use a note in quotes, such as "C2".':'Use '+low+unit+' to '+high+unit+' in quotes or a whole number from 0 to 100.'};
    return {value:Math.round(100*(at-low)/(high-low))};
  }
  /** @param {FaceControl} c @param {string} text */
  function knobValue(c,text) {
    const {low,high,unit,scale}=c||{};
    if (!Number.isFinite(low) || !Number.isFinite(high) || (unit != null && typeof unit !== 'string'))
      return {error:'Use a whole number from 0 to 100 for this knob.'};
    if (scale==='steps' && high>low && high-low<=100) return stepValue(c,text);
    if (!unit || !Number.isFinite(high-low) || !(high>low) ||
        (scale!=='linear' && !(scale==='exp' && low>0 && Number.isFinite(high/low))))
      return {error:'Use a whole number from 0 to 100 for this knob.'};
    const match=typeof text==='string' && /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*([a-z%]+|:1)$/i.exec(text.trim());
    const suffix=match && converted(METER.l,'lower',match[2]);
    const index=knobUnits(unit).findIndex(u=>converted(METER.l,'lower',u)===suffix);
    const target=match && index>=0?number(METER.l, match[1])*(index===0?1:1000):NaN;
    if (!Number.isFinite(target) || target<low || target>high)
      return {error:'Use '+low+unit+' to '+high+unit+' in quotes or a whole number from 0 to 100.'};
    const ratio=scale==='exp'?Math.log(target/low)/Math.log(high/low):(target-low)/(high-low);
    const left=Math.max(0,Math.min(99,Math.floor(100*ratio)));
    return {value:target-controlNumber(c,left/100)<controlNumber(c,(left+1)/100)-target?left:left+1};
  }
  const NUMS = /** @type {Record<string, (...a: number[]) => number>} */ ({ min: Math.min, max: Math.max, floor: Math.floor, round: Math.round, abs: Math.abs, ceil: Math.ceil,
    float32: Math.fround, sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan2: Math.atan2, exp: Math.exp, log: Math.log, pow: Math.pow, sign: Math.sign,
    clamp: (x, lo, hi) => Math.max(lo, Math.min(hi, x)), log2: Math.log2 });
  /** a function by its name in a sentence; one with none @param {string} name @param {boolean} [first] */
  const called = (name, first) => (name !== '<lambda>' ? name : first ? 'This function' : 'f');
  /** what MAP and the like give a function: the item, and its place too if it cannot do without (one with a value of its own keeps it) @param {number} l @param {string} op @param {number} needs @param {number} takes */
  const handed = (l, op, needs, takes) => { if (needs > 2) throw spErr(l, op + ' gives its function the item and its place, and this one wants ' + needs); return needs > 1 ? 2 : Math.min(takes, 1); };
  /** @param {number} line @param {number} n */
  function textSize(line, n, left = MAX_LEN) {
    if (n > left) throw spErr(line, 'A text holds ' + MAX_LEN + ' at most');
  }
  /** Only scalar text is accepted by string operations. All rendering goes through show.
   * @param {number} l @param {string} who @param {any} x */
  function text(l, who, x) {
    const s = show(x, 0, MAX_LEN, l);
    if (typeof x === 'string' || isNum(x) || typeof x === 'boolean') return s;
    throw spErr(l, who + ' wants some text, not ' + s);
  }
  /** @param {number} l @param {any} x */
  function number(l, x) {
    if (x == null || typeof x === 'boolean') return x ? 1 : 0;
    if (isNum(x) && Number.isFinite(x)) return x;
    const s = show(x, 0, MAX_LEN, l), n = Number(s);
    if (!Number.isFinite(n)) throw spErr(l, 'This is no number: ' + s);
    return n;
  }
  /** @param {number} line @param {string} name @param {any} value */
  function converted(line, name, value) {
    const s = text(line, name, value);
    work(line, s.length);
    if (name === 'trim') return s.trim();
    const change = (/** @type {string} */ v) => name === 'upper' ? v.toUpperCase() : v.toLowerCase();
    // Unicode default casing expands one code point to at most three. Measure
    // near the limit, then convert together to preserve contextual final sigma.
    if (s.length * 3 > MAX_LEN) {
      let n = 0;
      for (const ch of s) textSize(line, n += change(ch).length);
    }
    return change(s);
  }
  /** @param {number} l @param {any} a @param {any} b */
  function compare(l, a, b) {
    if (typeof a === 'string' && typeof b === 'string') work(l, (a.length + b.length) / 8);
  }
  /** @param {number} l @param {any[]} xs @param {any} v */
  function indexOf(l, xs, v) {
    if (typeof v !== 'string') return xs.indexOf(v);
    return xs.findIndex(x => { compare(l, x, v); return x === v; });
  }
  /** @param {number} l @param {any} m */
  function names(l, m) {
    const keys = Object.keys(m);
    work(l, keys.length);
    mapSize(l, keys.length);
    for (const k of keys) { textSize(l, k.length); if (k.length > 8) work(l, k.length / 8); }
    return keys;
  }
  /** @type {Record<string, (line: number, ...a: any[]) => any>} */
  const MORE = {
    // SPL lists are mutable. Leave the model's cached intervals alone.
    scale_steps: (l, name) => { const s = show(name); return copy(window.S88?.scaleSteps?.(s)); },
    kind_tones: (l, q) => { const s = show(q); return copy(window.S88?.chordTones?.(s)); },
    read_kind: (l, symbol) => { const s = show(symbol); return window.S88Chords?.parseKind?.(s) ?? null; },
    knobvalue: (l,c,text) => {
      if (typeof c?.unit === 'string') show(c.unit);
      const result=knobValue(c,show(text));
      if (result.error) throw spErr(l,(typeof c?.label==='string'?show(c.label)+'. ':'')+result.error);
      return result.value;
    },
    len: (l, x) => isList(x) || typeof x === 'string' ? x.length : isMap(x) ? MORE.keys(l, x).length : 0,
    str: (l, x) => show(x, 0, MAX_LEN, l), num: number,
    upper: (l, s) => converted(l, 'upper', s), lower: (l, s) => converted(l, 'lower', s), trim: (l, s) => converted(l, 'trim', s),
    type: (l, x) => x == null ? 'none' : typeof x === 'function' ? 'fn' : isList(x) ? 'list' : isMap(x) ? 'map' : typeof x === 'boolean' ? 'bool' : typeof x === 'number' ? 'num' : 'str',
    slice: (l, x, a, b) => { if (!isList(x) && typeof x !== 'string') throw spErr(l, 'slice wants a list or some text'); return x.slice(a == null ? 0 : number(l, a), b == null ? undefined : number(l, b)); },
    join: (l, x, sep) => {
      if (!isList(x)) throw spErr(l, 'join wants a list');
      const glue = sep == null ? '' : text(l, 'join', sep);
      const separators = glue.length * Math.max(0, x.length - 1);
      textSize(l, separators);
      work(l, separators / 8);
      let left = MAX_LEN - separators;
      return x.map(v => {
        const part = show(v, 0, left, l);
        left -= part.length;
        return part;
      }).join(glue);
    },
    split: (l, s, sep) => {
      const value = text(l, 'split', s), by = sep == null ? '' : text(l, 'split', sep);
      // Only one case can produce more fields than the input limit.
      if (value.length === MAX_LEN && by.length === 1) {
        let i = 0;
        while (value[i] === by) ++i;
        if (i === MAX_LEN) throw spErr(l, 'A list holds ' + MAX_LEN + ' at most');
      }
      return value.split(by);
    },
    keys: (l, m) => { if (!isMap(m)) throw spErr(l, 'keys wants a map'); return names(l, m); },
    has: (l, m, k) => isMap(m) ? hasOwn.call(m, mapKey(l, k)) : isList(m) ? (Number.isNaN(k) ? m.includes(k) : indexOf(l, m, k) >= 0) : text(l, 'has', m).includes(show(k)),
    index: (l, x, v) => isList(x) ? indexOf(l, x, v) : text(l, 'index', x).indexOf(show(v)),
    push: (l, x, v) => { if (!isList(x)) throw spErr(l, 'push wants a list'); if (x.length >= MAX_LEN) throw spErr(l, 'A list holds ' + MAX_LEN + ' at most'); x.push(v); return x; },
    pop: (l, x) => { if (!isList(x)) throw spErr(l, 'pop wants a list'); return x.length ? x.pop() : null; },
    list: (l, n, v) => { if (!isNum(n) || n < 0 || n > MAX_LEN) throw spErr(l, 'A list holds from 0 to ' + MAX_LEN); return Array.from({ length: Math.floor(n) }, () => copy(v)); },
    sort: (l, x) => { if (!isList(x)) throw spErr(l, 'sort wants a list'); return x.slice().sort((a, b) => isNum(a) && isNum(b) ? a - b : show(a) < show(b) ? -1 : show(a) > show(b) ? 1 : 0); },
    reverse: (l, x) => isList(x) ? x.slice().reverse() : text(l, 'reverse', x).split('').reverse().join(''),
    sum: (l, x) => { if (!isList(x) || !x.every(isNum)) throw spErr(l, 'sum wants a list of numbers'); return x.reduce((a, b) => a + b, 0); },
    seed: (l, n) => { if (!isNum(n)) throw spErr(l, 'seed wants a number'); RNG.s = n | 0; return null; },
    rand: () => rand(),
    randint: (l, a, b) => { if (!isNum(a) || !isNum(b)) throw spErr(l, 'randint wants numbers'); return a + Math.floor(rand() * (b - a + 1)); },
    pick: (l, x) => { if (!isList(x) || !x.length) throw spErr(l, 'pick wants a list with something in it'); return x[Math.floor(rand() * x.length)]; },
    copy: (l, x) => copy(x),
    fill: (l, d, g) => fill(l, d, g),
  };
  /** what each does to what it is given, for one item of a list or eight letters of a text @type {Record<string, number>} */
  const DOES = { join: 4, split: 2, has: 0.125, index: 0.125, sort: 8, reverse: 1, sum: 1 };
  for (const f of Object.keys(DOES)) { const does = MORE[f], by = DOES[f]; MORE[f] = (l, x, ...more) => { work(l, 1 + (isList(x) ? x.length : typeof x === 'string' ? x.length / 8 : 0) * by); return does(l, x, ...more); }; }
  { const { slice, list } = MORE; MORE.slice = (l, x, a, b) => { const y = slice(l, x, a, b); work(l, y.length); return y; }; MORE.list = (l, n, v) => { if (isNum(n) && n > 0 && n <= MAX_LEN) work(l, n); return list(l, n, v); }; }
  // (map/filter/find/any/all: list helpers over a function or its name)
  const ARR_FNS = new Set(['map', 'filter', 'find', 'any', 'all']);
  const FUNCS = new Set(Object.keys(NUMS).concat(Object.keys(MORE), [...ARR_FNS]));
  /** @param {number} l @param {any[]} x */
  const cap = (l, x) => { if (x.length > MAX_LEN) throw spErr(l, 'A list holds ' + MAX_LEN + ' at most'); return x; };
  /** Measure JSON escapes before constructing a quoted string.
   * @param {number} line @param {string} s */
  function quoted(line, s, left = MAX_LEN) {
    work(line, s.length / 8);
    let n = 2;
    for (const ch of s) {
      const c = ch.charCodeAt(0);
      n += ch.length === 2 || /["\\\b\f\n\r\t]/.test(ch) ? 2 : c < 32 || (c >= 0xd800 && c <= 0xdfff) ? 6 : 1;
      textSize(line, n, left);
    }
    textSize(line, n, left);
    return JSON.stringify(s);
  }
  /** @param {number} deep */
  function checkDepth(deep, line = METER.l) {
    if (deep > 100) throw spErr(line, 'This goes more than 100 deep: does it hold itself?');
  }
  /** a value as words: what SAY prints @param {any} x @returns {string} */
  function show(x, deep = 0, left = MAX_LEN, line = METER.l, key = false) {
    const take = (/** @type {string} */ text) => {
      textSize(line, text.length, left); left -= text.length;
      if (text.length > 8) work(line, text.length / 8);
      return text;
    };
    if (x == null) return take(key && deep ? '' : 'none');
    if (typeof x === 'function') { const nm = CLOSURES.get(x)?.name; return nm && nm !== '<lambda>' ? take('the function ') + take(nm) : take('a function'); }
    if (typeof x !== 'object') return take(typeof x === 'string' ? x : '' + x);
    checkDepth(deep, line);
    // Check the remaining space before expanding the next nested value.
    const list = isList(x), keys = list ? null : names(line, x);
    const n = keys ? keys.length : x.length;
    work(line, 20 + 20 * n);
    // A list used as a key has always joined its items with commas.
    const flat = key && list;
    let out = flat ? '' : take(list ? '[' : '{');
    for (let i = 0; i < n; ++i) {
      if (i) out += take(flat ? ',' : ', ');
      if (keys) out += take(keys[i]) + take(': ');
      const v = x[keys ? keys[i] : i];
      out += take(!flat && typeof v === 'string' ? quoted(line, v, left) : show(v, deep + 1, left, line, flat));
    }
    return flat ? out : out + take(list ? ']' : '}');
  }
  /** @param {number} line @param {any} value */
  function mapKey(line, value) {
    const k = show(value, 0, MAX_LEN, line, true);
    if (BAD_KEYS.has(k)) throw spErr(line, 'There is no part called ' + k);
    return k;
  }
  /** a default filled in by what is given (a preset written as what differs from its kind's: ui/spl/libraries/presets.spl): maps
   * field by field, the default's fields first in its order, then the fields it lacks in the order given; lists place
   * by place, a place not given the default's; anything else what is given @param {number} l @param {any} d @param {any} g @returns {any} */
  function fill(l, d, g, n = 0) {
    if (n > 32) throw spErr(l, 'fill goes 32 deep at most');
    if (isMap(d) && isMap(g)) {
      /** @type {Record<string, any>} */ const o = {};
      let count = 0;
      for (const k of names(l, d)) if (!BAD_KEYS.has(k)) { ++count; o[k] = Object.prototype.hasOwnProperty.call(g, k) ? fill(l, d[k], g[k], n + 1) : copy(d[k]); }
      for (const k of names(l, g)) if (!BAD_KEYS.has(k) && !hasOwn.call(d, k)) {
        mapSize(l, ++count);
        o[k] = copy(g[k]);
      }
      sizes.set(o, count);
      return o;
    }
    if (isList(d) && isList(g)) {
      const size = Math.max(d.length, g.length);
      work(l, 8 + size);
      const out = new Array(size);
      for (let i = 0; i < size; ++i)
        out[i] = i >= g.length ? copy(d[i]) : i >= d.length ? copy(g[i]) : fill(l, d[i], g[i], n + 1);
      return out;
    }
    return copy(g);
  }
  /** a value copied all the way down (a read of the song; a list or map handed on by copy()) @param {any} x @returns {any} */
  function copy(x, d = 0) {
    if (typeof x === 'string') textSize(METER.l, x.length);
    if (x == null || typeof x !== 'object') return x === undefined ? null : x;
    if (d > 32) return null;
    const keys = isList(x) ? null : names(METER.l, x);
    work(0, 8 + (keys ? keys.length : x.length));
    if (!keys) return cap(METER.l, x).map(v => copy(v, d + 1));
    /** @type {Record<string, any>} */ const o = {}; for (const k of keys) if (!BAD_KEYS.has(k)) o[k] = copy(x[k], d + 1); return o;
  }

  // ---------------------------------------------------------------- expressions (a small Pratt parser)
  const PREC = { '|': 0.25, '??': 0.5, or: 1, and: 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, '..': 4.5, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };
  /** check whether an AST node contains an unshadowed `_` pipe placeholder @param {any} node @returns {number} */
  function countPlaceholder(node) {
    if (!node || typeof node !== 'object') return 0;
    if (node.k === 'var') return node.n === '_' ? 1 : 0;
    if (node.k === 'lambda' && node.ps && node.ps.includes('_')) return 0;
    if (node.k === 'def') return 0;
    if (node.k === 'comp' && (node.v === '_' || node.as === '_')) return 0;
    let c = 0;
    if (node.a) c += countPlaceholder(node.a);
    if (node.b) c += countPlaceholder(node.b);
    if (node.e) c += countPlaceholder(node.e);
    if (node.y) c += countPlaceholder(node.y);
    if (node.n && typeof node.n === 'object') c += countPlaceholder(node.n);
    if (node.f && typeof node.f === 'object') c += countPlaceholder(node.f);
    if (node.xs) c += countPlaceholder(node.xs);
    if (node.fn && typeof node.fn === 'object') c += countPlaceholder(node.fn);
    if (node.cond) c += countPlaceholder(node.cond);
    if (node.iter) c += countPlaceholder(node.iter);
    if (node.items) for (const x of node.items) c += countPlaceholder(x);
    if (node.args) for (const x of node.args) c += countPlaceholder(x);
    if (node.kw) for (const kv of node.kw) c += countPlaceholder(kv[1]);
    if (node.kv) for (const kv of node.kv) c += countPlaceholder(kv[1]);
    if (node.parts) for (const x of node.parts) c += countPlaceholder(x);
    if (node.path) for (const x of node.path) if (typeof x !== 'string') c += countPlaceholder(x);
    return c;
  }
  /** substitute unshadowed `_` pipe placeholders @param {any} node @param {any} rep @returns {any} */
  function substPlaceholder(node, rep) {
    if (!node || typeof node !== 'object') return node;
    if (node.k === 'var' && node.n === '_') return rep;
    if (node.k === 'lambda' && node.ps && node.ps.includes('_')) return node;
    if (node.k === 'def') return node;
    if (node.k === 'comp' && (node.v === '_' || node.as === '_')) return node;
    const o = { ...node };
    if (o.a) o.a = substPlaceholder(o.a, rep);
    if (o.b) o.b = substPlaceholder(o.b, rep);
    if (o.e) o.e = substPlaceholder(o.e, rep);
    if (o.y) o.y = substPlaceholder(o.y, rep);
    if (o.n && typeof o.n === 'object') o.n = substPlaceholder(o.n, rep);
    if (o.f && typeof o.f === 'object') o.f = substPlaceholder(o.f, rep);
    if (o.xs) o.xs = substPlaceholder(o.xs, rep);
    if (o.fn && typeof o.fn === 'object') o.fn = substPlaceholder(o.fn, rep);
    if (o.cond) o.cond = substPlaceholder(o.cond, rep);
    if (o.iter) o.iter = substPlaceholder(o.iter, rep);
    if (o.items) o.items = o.items.map((/** @type {any} */ x) => substPlaceholder(x, rep));
    if (o.args) o.args = o.args.map((/** @type {any} */ x) => substPlaceholder(x, rep));
    if (o.kw) o.kw = o.kw.map((/** @type {[string, any]} */ kv) => [kv[0], substPlaceholder(kv[1], rep)]);
    if (o.kv) o.kv = o.kv.map((/** @type {any} */ kv) => kv.spread ? { ...kv, e: substPlaceholder(kv.e, rep) } : [kv[0], substPlaceholder(kv[1], rep)]);
    if (o.parts) o.parts = o.parts.map((/** @type {any} */ x) => substPlaceholder(x, rep));
    if (o.path) o.path = o.path.map((/** @type {any} */ x) => typeof x === 'string' ? x : substPlaceholder(x, rep));
    return o;
  }
  /** check for leftover unpiped partial arrOp calls @param {any} node @param {number} line */
  function assertNoPartialArrOp(node, line) {
    if (!node || typeof node !== 'object') return;
    if (node.k === 'arrop_part') throw spErr(node.line || line, node.f + ' wants a list, then a function');
    if (node.a) assertNoPartialArrOp(node.a, line);
    if (node.b) assertNoPartialArrOp(node.b, line);
    if (node.e) assertNoPartialArrOp(node.e, line);
    if (node.y) assertNoPartialArrOp(node.y, line);
    if (node.n && typeof node.n === 'object') assertNoPartialArrOp(node.n, line);
    if (node.f && typeof node.f === 'object') assertNoPartialArrOp(node.f, line);
    if (node.xs) assertNoPartialArrOp(node.xs, line);
    if (node.fn && typeof node.fn === 'object') assertNoPartialArrOp(node.fn, line);
    if (node.cond) assertNoPartialArrOp(node.cond, line);
    if (node.iter) assertNoPartialArrOp(node.iter, line);
    if (node.items) for (const x of node.items) assertNoPartialArrOp(x, line);
    if (node.args) for (const x of node.args) assertNoPartialArrOp(x, line);
    if (node.kw) for (const kv of node.kw) assertNoPartialArrOp(kv[1], line);
    if (node.kv) for (const kv of node.kv) assertNoPartialArrOp(kv.spread ? kv.e : kv[1], line);
    if (node.parts) for (const x of node.parts) assertNoPartialArrOp(x, line);
    if (node.path) for (const x of node.path) if (typeof x !== 'string') assertNoPartialArrOp(x, line);
  }
  /** desugar `lhs | rhs` @param {any} lhs @param {any} rhs @param {number} line */
  function makePipe(lhs, rhs, line) {
    if (rhs.k === 'arrop_part') {
      const node = { k: 'arrop', f: rhs.f, xs: lhs, fn: rhs.fn, line };
      return node;
    }
    if (rhs.k === 'var' && !rhs.n.includes('.')) {
      if (FUNCS.has(rhs.n)) return { k: 'fn', f: rhs.n, args: [lhs], line };
      return { k: 'call', f: rhs.n, args: [lhs], line };
    }
    if (rhs.k === 'get' || rhs.k === 'lambda') {
      return { k: 'dcall', f: rhs, args: [lhs], line };
    }
    if (rhs.k === 'call' || rhs.k === 'fn' || rhs.k === 'dcall' || rhs.k === 'arrop') {
      const hits = countPlaceholder(rhs);
      if (hits === 1) return substPlaceholder(rhs, lhs);
      if (hits > 1) return { k: 'pipe_bind', a: lhs, body: substPlaceholder(rhs, { k: 'pipe_ref' }), line };
      if (rhs.k === 'arrop') return { k: 'dcall', f: { k: 'var', n: rhs.f }, args: [lhs, rhs.xs, rhs.fn], line };
      return { ...rhs, args: [lhs].concat(rhs.args), line: rhs.line || line };
    }
    throw spErr(line, 'What follows | is a function: xs | sort');
  }
  /** parse parameter declarations shared by def, dsp, and lambdas
   * @param {any[]} tk @param {number} start @param {number} line @param {boolean} allowDefaults @param {boolean} allowTypes */
  function parseParams(tk, start, line, allowDefaults = true, allowTypes = true) {
    /** @type {{ name: string, type: string | null, default: any }[]} */ const params = [];
    /** @type {string[]} */ const ps = [];
    let i = start, seenDefault = false;
    while (tk[i] && tk[i].v !== ')') {
      const t = tk[i];
      if (reserved(t)) throw spErr(t.line || line, reserved(t));
      if (!t || t.t !== 'id' || t.v.includes('.')) throw spErr(t?.line || line, 'What a function is given is named: def f(a, b)');
      const pn = t.v;
      if (ps.includes(pn)) throw spErr(t.line || line, 'Two inputs are called ' + pn);
      ++i;
      let type = null;
      if (allowTypes && tk[i]?.t === 'op' && tk[i].v === ':') {
        ++i;
        if (!tk[i] || tk[i].t !== 'id' || tk[i].v.includes('.')) throw spErr(tk[i]?.line || line, 'A type follows the colon: def f(a: num)');
        type = normType(tk[i].v, tk[i].line || line);
        ++i;
      }
      let dflt = null;
      if (allowDefaults && tk[i]?.t === 'op' && tk[i].v === '=') {
        ++i;
        const startD = i; let depth = 0;
        while (i < tk.length) {
          const x = tk[i];
          if (x.t === 'op') {
            if ('([{'.includes(x.v)) depth++;
            else if (')]}'.includes(x.v)) { if (depth === 0) break; depth--; }
            else if (x.v === ',' && depth === 0) break;
          }
          ++i;
        }
        if (i === startD) throw spErr(line, 'Nothing after = for ' + pn);
        const dr = expr(tk.slice(startD, i), line);
        if (dr.rest.length) throw spErr(line, 'This does not belong after the default: ' + dr.rest.map(x => x.v).join(' '));
        dflt = dr.e;
        seenDefault = true;
      } else if (seenDefault) {
        throw spErr(t.line || line, '' + pn + ' needs a default too: it follows one that has');
      }
      ps.push(pn);
      params.push({ name: pn, type, default: dflt });
      if (tk[i] && tk[i].v === ',') ++i;
      else if (!tk[i] || tk[i].v !== ')') throw spErr(tk[i]?.line || line, 'A function is written def name(a, b), then its lines, then end');
    }
    if (!tk[i]) throw spErr(line, 'A function is written def name(a, b), then its lines, then end');
    ++i; // consume ')'
    let retType = null;
    if (allowTypes && tk[i]?.t === 'op' && tk[i].v === '->') {
      ++i;
      if (!tk[i] || tk[i].t !== 'id' || tk[i].v.includes('.')) throw spErr(tk[i]?.line || line, 'A type follows ->: def f(a) -> num');
      retType = normType(tk[i].v, tk[i].line || line);
      ++i;
    }
    return { ps, params, retType, next: i };
  }
  /** @param {any[]} tk @param {number} line */
  function expr(tk, line) {
    let p = 0;
    const peek = () => tk[p], next = () => tk[p++];
    const is = (/** @type {string} */ v) => peek() && (peek().t === 'op' || peek().t === 'id') && peek().v === v;
    const want = (/** @type {string} */ v) => { if (!is(v)) throw spErr(peek()?.line || tk[p-1]?.line || line, 'Here a ' + v + ' is wanted' + (peek() && peek().line === (tk[p-1]?.line || line) ? ', not ' + String(peek().v) : '')); ++p; };
    /** parse positional and named call arguments (inside parentheses, after '(') */
    function callArgs() {
      /** @type {any[]} */ const args = [];
      /** @type {[string, any][]} */ const kw = [];
      const seenKw = new Set();
      if (!is(')')) {
        for (;;) {
          if (peek() && peek().t === 'id' && !peek().v.includes('.') && tk[p + 1]?.t === 'op' && tk[p + 1].v === '=') {
            const kn = next().v; ++p; // consume '='
            if (BAD_KEYS.has(kn)) throw spErr(line, 'There is no argument ' + kn);
            if (seenKw.has(kn)) throw spErr(line, 'Given twice: ' + kn);
            seenKw.add(kn);
            kw.push([kn, ternary()]);
          } else {
            if (kw.length) throw spErr(peek()?.line || line, 'Those without a name come first: f(1, b=2)');
            args.push(ternary());
          }
          if (is(',')) { ++p; if (is(')')) break; } else break;
        }
      }
      want(')');
      return { args, kw: kw.length ? kw : null };
    }
    /** look ahead from '(' to see if this is a parenthesized lambda parameter list `(...) [-> type] =>` */
    function isParenLambda() {
      let depth = 0, i = p;
      while (i < tk.length) {
        const t = tk[i];
        if (t.t === 'op' && t.v === '(') depth++;
        else if (t.t === 'op' && t.v === ')') {
          depth--;
          if (depth === 0) {
            let j = i + 1;
            if (tk[j]?.t === 'op' && tk[j].v === '->' && tk[j + 1]?.t === 'id') j += 2;
            return tk[j]?.t === 'op' && tk[j].v === '=>';
          }
        }
        i++;
      }
      return false;
    }
    /** the parts after a name or a value: [i], .name, ?.name / ?.[i], and direct call (args) @param {any} base @returns {any} */
    function postfix(base) {
      /** @type {any} */ let cur = base;
      /** @type {any[]} */ let path = [];
      const flush = () => {
        if (!path.length) return;
        if (cur.k === 'read') cur.path = cur.path.concat(path);
        else cur = { k: 'get', a: cur, path };
        path = [];
      };
      for (;;) {
        if (is('[')) { ++p; path.push(ternary()); want(']'); }
        else if (peek() && peek().t === 'dot') path.push(next().v);
        else if (is('?.')) {
          ++p;
          if (is('[')) { ++p; path.push(ternary()); want(']'); }
          else if (peek() && peek().t === 'id') { for (const seg of next().v.split('.')) path.push(seg); }
          else throw spErr(peek()?.line || line, 'A name or [ follows ?.');
        } else if (is('(')) {
          flush();
          ++p;
          const { args, kw } = callArgs();
          cur = kw ? { k: 'dcall', f: cur, args, kw, line } : { k: 'dcall', f: cur, args, line };
        }
        else break;
      }
      flush();
      return cur;
    }
    /** @returns {any} */
    function atom() {
      const t = next(); if (!t) throw spErr(t?.line || line, 'Something is missing at the end of this line');
      const tl = t.line || line;
      if (t.t === 'num' || t.t === 'str') return { k: 'lit', v: t.v, line: tl };
      if (t.t === 'fstr') {
        const parts = t.parts.map((/** @type {any} */ pt) => {
          if (pt.k === 'str') return { k: 'lit', v: pt.v, line: tl };
          const er = expr(pt.tk, tl);
          if (er.rest.length) throw spErr(tl, 'This does not belong in { }: ' + er.rest.map((/** @type {any} */ x) => x.v).join(' '));
          return er.e;
        });
        return { k: 'fstr', parts, raw: t.raw, line: tl };
      }
      if (t.t === 'op' && t.v === '(') {
        p--; // step back so isParenLambda sees '('
        if (isParenLambda()) {
          const parsed = parseParams(tk, p + 1, tl, true, true);
          p = parsed.next;
          want('=>');
          const body = ternary();
          return postfix({ k: 'lambda', ps: parsed.ps, params: parsed.params, retType: parsed.retType, body, line: tl });
        }
        ++p; // consume '('
        const e = ternary(); want(')'); return postfix(e);
      }
      if (t.t === 'op' && t.v === '-') return { k: 'neg', a: atom(), line: tl };
      if (t.t === 'op' && t.v === '[') {
        if (is(']')) { ++p; return postfix({ k: 'list', items: [], line: tl }); }
        if (is('...')) {
          const items = [];
          while (!is(']')) {
            if (is('...')) { ++p; items.push({ k: 'spread', e: ternary(), line: tl }); }
            else items.push(ternary());
            if (is(',')) { ++p; if (is(']')) break; } else break;
          }
          want(']'); return postfix({ k: 'list', items: cap(tl, items), line: tl });
        }
        const first = ternary();
        if (is('for')) {
          ++p;
          const vt = next();
          if (reserved(vt)) throw spErr(vt?.line || tl, reserved(vt));
          if (!vt || vt.t !== 'id' || vt.v.includes('.')) throw spErr(tl, 'A list made from another is written [x * 2 for x in xs]');
          want('in');
          const iter = ternary();
          let as = null;
          if (is('as')) {
            ++p;
            const at = next();
            if (reserved(at)) throw spErr(at?.line || tl, reserved(at));
            if (!at || at.t !== 'id' || at.v.includes('.')) throw spErr(tl, 'A name follows as');
            as = at.v;
          }
          let cond = null;
          if (is('if')) { ++p; cond = ternary(); }
          want(']');
          return postfix({ k: 'comp', e: first, v: vt.v, iter, as, cond, line: tl });
        }
        const items = [first];
        while (is(',')) {
          ++p; if (is(']')) break;
          if (is('...')) { ++p; items.push({ k: 'spread', e: ternary(), line: tl }); }
          else items.push(ternary());
        }
        want(']'); return postfix({ k: 'list', items: cap(tl, items), line: tl });
      }
      if (t.t === 'op' && t.v === '{') {
        /** @type {any[]} */ const kv = [];
        while (!is('}')) {
          if (is('...')) { ++p; kv.push({ spread: true, e: ternary() }); if (!is('}')) want(','); continue; }
          const k = next(); if (!k || (k.t !== 'id' && k.t !== 'str') || (k.t === 'id' && k.v.includes('.'))) throw spErr(k?.line || tl, 'A map\'s names are words, or text in quotes: {a: 1, "b c": 2}');
          textSize(tl, k.v.length);
          if (BAD_KEYS.has(k.v)) throw spErr(k.line || tl, 'There is no name ' + k.v); want(':'); kv.push([k.v, ternary()]); if (!is('}')) want(',');
        }
        mapSize(tl, kv.length); ++p; return postfix({ k: 'map', kv, line: tl });
      }
      if (t.t === 'id' && t.v === 'not') return { k: 'not', a: bin(PREC.and), line: tl }; // (looser than a comparison: not a == b is not (a == b))
      if (t.t === 'id') {
        if (t.v === 'true' || t.v === 'false') return { k: 'lit', v: t.v === 'true', line: tl };
        if (t.v === 'none') { return { k: 'lit', v: null, line: tl }; }
        // single-parameter lambda: x => x * 2
        if (!t.v.includes('.') && is('=>')) {
          if (reserved(t)) throw spErr(tl, reserved(t));
          ++p;
          const body = ternary();
          return postfix({ k: 'lambda', ps: [t.v], params: [{ name: t.v, type: null, default: null }], retType: null, body, line: tl });
        }
        if (is('(')) { // a function: one of FUNCS, or the script's own (or a local callable variable)
          ++p; const { args, kw } = callArgs();
          if (t.v.includes('.')) {
            const parts = t.v.split('.');
            const base = parts[0] === 'song' ? { k: 'read', path: parts.slice(1) }
              : parts[0] === 'here' ? { k: 'read', path: parts.slice(1), here: true }
              : KEYWORDS.has(parts[0]) ? (() => { throw spErr(tl, 'There is no function ' + t.v); })()
              : { k: 'get', a: { k: 'var', n: parts[0] }, path: parts.slice(1) };
            return postfix(kw ? { k: 'dcall', f: base, args, kw, line: tl } : { k: 'dcall', f: base, args, line: tl });
          }
          if (KEYWORDS.has(t.v)) throw spErr(tl, 'There is no function ' + t.v);
          if (ARR_FNS.has(t.v)) {
            if (kw) throw spErr(tl, t.v + ' takes a list, then a function, with no names');
            if (args.length === 1) return postfix({ k: 'arrop_part', f: t.v, fn: args[0], line: tl });
            if (args.length !== 2) throw spErr(tl, t.v + ' wants a list, then a function');
            return postfix({ k: 'arrop', f: t.v, xs: args[0], fn: args[1], line: tl });
          }
          if (FUNCS.has(t.v) && !kw) return postfix({ k: 'fn', f: t.v, args, line: tl });
          if (FUNCS.has(t.v) && kw) throw spErr(tl, t.v + ' takes its values in order, with no names');
          return postfix(kw ? { k: 'call', f: t.v, args, kw, line: tl } : { k: 'call', f: t.v, args, line: tl });
        }
        // a name, or a read of the song (song.a.b, then [i] and .c)
        const parts = t.v.split('.');
        if (parts[0] === 'song') return postfix({ k: 'read', path: parts.slice(1) });
        if (parts[0] === 'here') { return postfix({ k: 'read', path: parts.slice(1), here: true }); }
        if (KEYWORDS.has(parts[0])) throw spErr(tl, parts[0] + ' is a word of SPL\'s own, not a name');
        if (parts.length > 1) { return postfix({ k: 'get', a: { k: 'var', n: parts[0] }, path: parts.slice(1) }); }
        return postfix({ k: 'var', n: t.v, line: tl });
      }
      throw spErr(tl, 'What is ' + String(t.v) + '?');
    }
    /** @param {number} min @returns {any} */
    function bin(min) {
      const start=peek()?.line;
      let a = atom();
      for (;;) {
        const t = peek(); if (!t || (t.t !== 'op' && t.t !== 'id')) break;
        const pr = /** @type {Record<string, number>} */ (PREC)[t.v]; if (pr == null || pr <= min) break;
        ++p;
        const b = bin(pr);
        if (t.v === '|') a = makePipe(a, b, t.line || start || line);
        else if (t.v === '..') {
          a = { k: 'range', a, b, by: null, line: t.line || start || line };
          // (0..64 by 16: a step. by= is a command's argument)
          if (tk[p]?.t === 'id' && tk[p].v === 'by' && !(tk[p + 1]?.t === 'op' && tk[p + 1].v === '=')) { ++p; a.by = bin(pr); }
        }
        else a = { k: 'bin', o: t.v, a, b };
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
    assertNoPartialArrOp(e, line);
    return { e, rest: tk.slice(p) };
  }

  // ---------------------------------------------------------------- tests, and what they expect
  // TEST and EXPECT are read as such only where they stand first on a line and are followed as no name could be, so a
  // script may still call something test. A test's lines are kept as written and read only when it is run: a file
  // loaded to be played pays for finding their END and nothing more, and a mistake in a test never stops the music.
  const OPENS = /^\s*(?:export\s+)?(?:if|repeat|for|while|def)\b|^\s*(?:export\s+)?dsp\s+\w+\s*\(|^\s*oversample\s+\S*\d/;
  /** the line a test's END stands on, from its first line (-1: none) @param {string[]} lines @param {number} from */
  function testEnd(lines, from) {
    let depth = 0, open = 0, raw = false;
    for (let n = from; n < lines.length; ++n) {
      // (its strings emptied and its comment gone, so a word or a bracket in them counts for nothing)
      const code = lines[n].replace(/"(?:\\.|[^"\\])*"/g, '""').replace(/#.*$/, '');
      // (END alone on a line is never inside a bracket: one left open before it is a mistake for the test to tell)
      if (/^\s*end\s*$/.test(code)) {
        open = 0;
        if (raw) raw = false;
        else if (depth === 0) return n;
        else --depth;
        continue;
      }
      if (raw) continue;
      const head = !open && /^\s*([a-z]\w*)\s+(?:"|[A-Za-z_])/.exec(code);
      if (head && BLOCKS[head[1]]) {
        if (BLOCKS[head[1]].nests) ++depth; else raw = true;
        continue;
      }
      if (!open && OPENS.test(code)) ++depth;
      for (const c of code) {
        if ('([{'.includes(c)) ++open;
        else if (')]}'.includes(c)) open = Math.max(0, open - 1);
      }
    }
    return -1;
  }
  /** the place of a sign outside every bracket (-1: none) @param {any[]} tk @param {string} sign */
  function signAt(tk, sign) {
    let depth = 0;
    return tk.findIndex(t => { if (t.t !== 'op') return false; if ('([{'.includes(t.v)) ++depth; else if (')]}'.includes(t.v)) --depth; return depth === 0 && t.v === sign; });
  }
  /** the place of a word outside every bracket (-1: none) @param {any[]} tk @param {string} word */
  function wordAt(tk, word) {
    let depth = 0;
    for (let i = 0; i < tk.length; ++i) {
      const t = tk[i];
      if (t.t === 'op' && '([{'.includes(t.v)) ++depth;
      else if (t.t === 'op' && ')]}'.includes(t.v)) --depth;
      else if (depth === 0 && t.t === 'id' && t.v === word) return i;
    }
    return -1;
  }
  const HOWS = 'is, is not, near, between, has, plays, repeats every, fails or changes';
  /**
   * EXPECT's line, after the word: what is looked at (an expression, or a command with its arguments), then how it is
   * judged. xs: the expressions in the order they are worked out, the one looked at first; act: the command, if it is one.
   * @param {any[]} tk @param {number} line
   */
  function expectation(tk, line) {
    /** @param {any[]} t */ const whole = t => {
      const { e, rest } = expr(t, line);
      if (rest.length) throw spErr(line, 'This does not belong at the end of the line: ' + rest.map(x => x.v).join(' '));
      return e;
    };
    /** @type {any} */ const node = { k: 'expect', how: 'true', xs: [], act: null, not: false };
    let r = tk;
    const isName = (/** @type {any} */ t) => t?.t === 'id';
    const second = tk[1], given = isName(second) && tk[2]?.t === 'op' && tk[2].v === '=';
    if (isName(tk[0]) && tk[0].v.includes('.') && (given || (isName(second) && /^(changes|fails)$/.test(second.v)))) {
      /** @type {Record<string, any>} */ const args = {};
      r = tk.slice(1);
      while (r.length && isName(r[0]) && r[1]?.t === 'op' && r[1].v === '=') {
        if (BAD_KEYS.has(r[0].v)) throw spErr(line, 'There is no argument ' + r[0].v);
        const got = expr(r.slice(2), line);
        args[r[0].v] = got.e;
        r = got.rest;
      }
      node.act = { k: 'cmd', id: tk[0].v, args, line };
      node.how = 'runs';
    } else {
      const got = expr(tk, line);
      node.xs.push(got.e);
      r = got.rest;
    }
    if (!r.length) {
      // (a comparison alone keeps its two sides, so a failure can show them)
      const e = node.xs[0];
      if (e?.k === 'bin' && /^(==|!=|<|<=|>|>=)$/.test(e.o)) Object.assign(node, { how: 'cmp', o: e.o, xs: [e.a, e.b] });
      return node;
    }
    const how = isName(r[0]) ? r[0].v : '';
    r = r.slice(1);
    if (node.act && how !== 'fails' && how !== 'changes') throw spErr(line, 'A command is expected to fail or to change something: expect track.add fails');
    node.how = how;
    if (how === 'is') {
      if (isName(r[0]) && r[0].v === 'not') { node.not = true; r = r.slice(1); }
      node.xs.push(whole(r));
    } else if (how === 'near') {
      const at = wordAt(r, 'within');
      node.xs.push(whole(at < 0 ? r : r.slice(0, at)));
      if (at >= 0) node.xs.push(whole(r.slice(at + 1)));
    } else if (how === 'between') {
      const at = wordAt(r, 'and');
      if (at < 0) throw spErr(line, 'It is written expect x between 1 and 5');
      node.xs.push(whole(r.slice(0, at)), whole(r.slice(at + 1)));
    } else if (how === 'repeats') {
      if (!isName(r[0]) || r[0].v !== 'every') throw spErr(line, 'It is written expect x repeats every 16');
      node.xs.push(whole(r.slice(1)));
    } else if (how === 'has' || how === 'plays' || how === 'fails') {
      if (!r.length) throw spErr(line, 'expect x ' + how + ' what?');
      node.xs.push(whole(r));
    } else if (how === 'changes') {
      if (r.length === 1 && isName(r[0]) && r[0].v === 'nothing') return node;
      while (r.length) {
        const got = expr(r, line);
        node.xs.push(got.e);
        r = got.rest;
        if (r.length && r[0].v !== ',') throw spErr(line, 'It is written expect ... changes "bpm", "tracks"');
        r = r.slice(1);
      }
      if (node.xs.length === (node.act ? 0 : 1)) throw spErr(line, 'changes what? A part of the song, or nothing');
    } else throw spErr(line, 'After expect comes what is tried, then ' + HOWS);
    return node;
  }

  // ---------------------------------------------------------------- statements
  /** @param {string} src @param {SplCommandCheck} [inspect] Optional editor check, without evaluating arguments.
   * @param {Record<string, any>} [known] functions made elsewhere (the file a test stands in), for their types
   * @returns {ReturnType<S88SplApi['parse']>} */
  function parse(src, inspect, known) {
    const lines = String(src || '').split('\n');
    /** @type {any[]} */ const root = [];
    /** @type {any[]} */ const stack = [{ body: root, kind: 'root', line: 0 }];
    /** @type {Record<string, any>} */ const defs = Object.create(null);
    /** @type {Record<string, any>} */ const dsps = Object.create(null);
    /** @type {string[]} */ const uses = [];
    /** @type {{ path: string, alias: string | null, line: number }[]} */ const imports = [];
    /** @type {SplTest[]} */ const tests = [];
    let hasExport = false;
    /** @type {any} */ let raw = null; // (inside a block of another notation: its lines as written, to its END)
    /** @type {any} */ let rawDsp = null; // (inside a dsp module definition: its raw body lines, to its END)
    try {
      for (let n = 0; n < lines.length; ++n) {
        if (rawDsp) {
          const ends = /^\s*end\s*(#.*)?$/.test(lines[n]);
          if (ends && rawDsp.depth > 0) { --rawDsp.depth; rawDsp.lines.push({ line: n + 1, text: lines[n] }); continue; }
          if (/^\s*(?:(?:if|repeat|for|while|def|dsp)\b|export\s+(?:def|dsp)\b|oversample\s+\S*\d)/.test(lines[n])) ++rawDsp.depth;
          if (!ends) { rawDsp.lines.push({ line: n + 1, text: lines[n] }); continue; }
          const rd = rawDsp; rawDsp = null;
          dsps[rd.f] = { k: 'dsp', f: rd.f, ps: rd.ps, params: rd.params, retType: rd.retType, exported: rd.exported, lines: rd.lines, line: rd.line };
          continue;
        }
        if (raw) {
          const ends = /^\s*end\s*(#.*)?$/.test(lines[n]);
          if (BLOCKS[raw.word].nests) { // (a block whose body is SPL itself, an EFFECT's: its own IF, REPEAT, FOR, WHILE, DEF and DSP end inside it)
            if (ends && raw.depth > 0) { --raw.depth; raw.lines.push({ line: n + 1, text: lines[n] }); continue; }
            if (/^\s*(?:(?:if|repeat|for|while|def|dsp)\b|export\s+(?:def|dsp)\b|oversample\s+\S*\d)/.test(lines[n])) ++raw.depth;
          }
          if (!ends) { raw.lines.push({ line: n + 1, text: lines[n] }); continue; }
          const r = raw; raw = null; let made;
          const text = r.above.concat(r.lines.map((/** @type {{ text: string }} */ l) => l.text), [lines[n].replace(/\s+$/, '')]).join('\n');
          try { made = BLOCKS[r.word].read(r.head, r.lines, r.line, text, r.imports); } catch (e) { const x = /** @type {any} */ (e); if (!x.line) x.line = r.line; throw x; }
          if (!uses.includes(made.lib)) uses.push(made.lib);
          if (!imports.some(x => x.path === made.lib && !x.alias)) imports.push({ path: made.lib, alias: null, line: r.line });
          for (const [f, ...args] of made.calls) r.body.push({ k: 'expr', line: r.line, e: { k: 'call', f, args: args.map(v => ({ k: 'fn', f: 'copy', args: [{ k: 'lit', v }] })) } });
          continue;
        }
        const line = n + 1; let tk = tokens(lines[n], line);
        // An open bracket continues an expression on the next line.
        const open = /** @type {{open:string,close:string,line:number}[]} */ ([]);
        brackets(tk,line,open);
        // (and so does a comma at the end of a test's first line: for a in ..., / b in ...)
        const more = () => tk[0]?.v === 'test' && tk[1]?.t === 'str'
          && tk.at(-1)?.t === 'op' && tk.at(-1)?.v === ',';
        if (open.length || more()) tk=tk.slice();
        while (open.length || more()) {
          if (++n >= lines.length) {
            if (!open.length) throw spErr(line, 'Something is missing after the comma: test "name" for x in xs, y in ys');
            const last=open[open.length-1];
            return {ok:false,line:last.line, continuation:line, error:'Add '+last.close+' to close '+last.open};
          }
          const next = tokens(lines[n], n + 1);
          brackets(next,n+1,open);
          // Tokens are cached by line text. Only the parser's private
          // continuation tokens can carry a physical source position.
          for (const token of next) tk.push({...token,line:n+1});
        }
        if (!tk.length) continue;
        const top = stack[stack.length - 1], add = (/** @type {any} */ s) => { s.line = line; top.body.push(s); return s; };
        const w = tk[0], kw = (/** @type {string} */ v) => w.t === 'id' && w.v === v;
        const rest = (/** @type {any[]} */ r) => { if (r.length) throw spErr(line, 'This does not belong at the end of the line: ' + r.map(x => x.v).join(' ')); };
        const ex = (/** @type {any[]} */ t) => expr(t, line);
        const name = (/** @type {any} */ t, /** @type {string} */ why) => { if (reserved(t)) throw spErr(line, reserved(t)); if (!t || t.t !== 'id' || t.v.includes('.')) throw spErr(line, why); return t.v; };
        const inLoop = () => stack.some(s => s.kind === 'loop'), inDef = () => stack.some(s => s.kind === 'def');
        if (w.t === 'id' && BLOCKS[w.v] && tk[1] && (tk[1].t === 'id' || tk[1].t === 'str')) { let a = n; while (a > 0 && /^\s*#/.test(lines[a - 1])) --a;
          raw = { word: w.v, head: tk.slice(1), lines: [], line, depth: 0, body: top.body, imports: imports.slice(), above: lines.slice(a, n + 1).map(l => l.replace(/\s+$/, '')) }; continue; }
        if (kw('test') && tk[1]?.t === 'str') {
          if (stack.length > 1) throw spErr(line, 'A test goes at the top, not inside another block');
          const title = tk[1].v.trim(), to = testEnd(lines, n + 1);
          if (!title) throw spErr(line, 'A test wants a name that says what holds when it passes: test "it ends on C"');
          if (to < 0) throw spErr(line, 'This test has no end');
          if (tests.some(t => t.name === title)) throw spErr(line, 'Two tests are called "' + title + '"');
          tests.push({ name: title, line, head: tk.slice(2), from: n + 2, text: lines.slice(n + 1, to).join('\n') });
          n = to;
          continue;
        }
        if (kw('expect') && tk[1] && !(tk[1].t === 'op' && tk[1].v === '=')) { add(expectation(tk.slice(1), line)); continue; }
        if (kw('end')) { if (stack.length === 1) throw spErr(line, 'This end has nothing to end'); rest(tk.slice(1)); stack.pop(); continue; }
        if (kw('elif')) {
          if (top.kind !== 'if' || top.inElse) throw spErr(line, 'This elif has no if');
          const { e, rest: r } = ex(tk.slice(1)); rest(r);
          const sub = { k: 'if', e, yes: [], no: [], line };
          top.node.no.push(sub);
          top.node = sub;
          top.body = sub.yes;
          continue;
        }
        if (kw('else')) {
          if (tk[1]?.v === 'if') throw spErr(line, 'In SPL it is one word: elif');
          if (top.kind !== 'if' || top.inElse) throw spErr(line, 'This else has no if'); rest(tk.slice(1)); top.inElse = true; top.body = top.node.no; continue; }
        // a reserved word set as if it were a name: break = 1
        if (w.t === 'id' && KEYWORDS.has(w.v) && tk[1] && tk[1].t === 'op' && tk[1].v === '=') throw spErr(line, reserved(w));
        if (kw('let')) {
          // List destructuring: let [a, b, ...rest] = expr
          if (tk[1] && tk[1].t === 'op' && tk[1].v === '[') {
            /** @type {(string | null)[]} */ const names = []; let restName = null, i = 2;
            while (tk[i] && tk[i].v !== ']') {
              if (tk[i].t === 'op' && tk[i].v === '...') {
                ++i;
                restName = name(tk[i], 'A name follows ...');
                ++i;
                if (tk[i] && tk[i].v === ',') ++i;
                if (!tk[i] || tk[i].v !== ']') throw spErr(line, '...name comes last: let [a, ...others] = xs');
                break;
              }
              if (tk[i].t === 'id' && tk[i].v === '_') names.push(null);
              else names.push(name(tk[i], 'It is written let [a, b] = xs'));
              ++i;
              if (tk[i] && tk[i].v === ',') ++i;
              else if (!tk[i] || tk[i].v !== ']') throw spErr(line, 'It is written let [a, b] = xs');
            }
            if (!tk[i]) throw spErr(line, 'It is written let [a, b] = xs');
            ++i;
            if (!tk[i] || tk[i].v !== '=') throw spErr(line, 'let gives a name to something: let x = 1');
            const { e, rest: r } = ex(tk.slice(i + 1)); rest(r);
            add({ k: 'let_list', names, rest: restName, e }); continue;
          }
          // Map destructuring: let { cutoff, res } = expr  (or { cutoff: c })
          if (tk[1] && tk[1].t === 'op' && tk[1].v === '{') {
            /** @type {{ key: string, name: string }[]} */ const fields = []; let i = 2;
            while (tk[i] && tk[i].v !== '}') {
              const kt = tk[i];
              if (!kt || kt.t !== 'id' || kt.v.includes('.')) throw spErr(line, 'It is written let {a, b} = m');
              if (BAD_KEYS.has(kt.v)) throw spErr(line, 'There is no name ' + kt.v);
              let bn = kt.v;
              ++i;
              if (tk[i]?.t === 'op' && tk[i].v === ':') { ++i; bn = name(tk[i], 'It is written let {a: name} = m'); ++i; }
              else if (reserved(kt)) throw spErr(line, reserved(kt));
              fields.push({ key: kt.v, name: bn });
              if (tk[i] && tk[i].v === ',') ++i;
              else if (!tk[i] || tk[i].v !== '}') throw spErr(line, 'It is written let {a, b} = m');
            }
            if (!tk[i]) throw spErr(line, 'It is written let {a, b} = m');
            ++i;
            if (!tk[i] || tk[i].v !== '=') throw spErr(line, 'let gives a name to something: let x = 1');
            const { e, rest: r } = ex(tk.slice(i + 1)); rest(r);
            add({ k: 'let_map', fields, e }); continue;
          }
          if (tk[1] && tk[1].t === 'id' && KEYWORDS.has(tk[1].v)) throw spErr(line, reserved(tk[1]));
          if (!tk[1] || tk[1].t !== 'id' || KEYWORDS.has(tk[1].v) || tk[1].v.includes('.')) throw spErr(line, 'let gives a name to something: let x = 1');
          if (!tk[2] || tk[2].v !== '=') throw spErr(line, 'let gives a name to something: let x = 1');
          const { e, rest: r } = ex(tk.slice(3)); rest(r); add({ k: 'let', n: tk[1].v, e }); continue;
        }
        if (kw('repeat')) {
          const { e, rest: r } = ex(tk.slice(1));
          if (r[0]?.v === 'as') throw spErr(line, 'repeat n does it n times. To count as it goes: for ' + (r[1]?.v || 'i') + ' in 0..n');
          rest(r);
          const s = add({ k: 'repeat', e, as: null, body: [] }); stack.push({ body: s.body, kind: 'loop', what: 'repeat', line }); continue;
        }
        if (kw('for')) {
          const v = name(tk[1], 'It is written for x in xs'); if (!tk[2] || tk[2].v !== 'in') throw spErr(line, 'It is written for x in xs');
          const { e, rest: r } = ex(tk.slice(3)); let as = null;
          if (r.length) { if (r[0].v !== 'as') throw spErr(line, 'It is written for x in xs, or for x in xs as i'); as = name(r[1], 'A name follows as'); rest(r.slice(2)); }
          const s = add({ k: 'for', v, e, as, body: [] }); stack.push({ body: s.body, kind: 'loop', what: 'for', line }); continue;
        }
        if (kw('while')) { const { e, rest: r } = ex(tk.slice(1)); rest(r); const s = add({ k: 'while', e, body: [] }); stack.push({ body: s.body, kind: 'loop', what: 'while', line }); continue; }
        if (kw('break') || kw('continue')) { rest(tk.slice(1)); if (!inLoop()) throw spErr(line, w.v + ' is only for inside a loop'); add({ k: w.v }); continue; }
        if (kw('if')) {
          const { e, rest: r } = ex(tk.slice(1)); rest(r);
          const s = add({ k: 'if', e, yes: [], no: [] }); stack.push({ body: s.yes, kind: 'if', node: s, what: 'if', line }); continue;
        }
        // export def / export dsp / contextual dsp name(...) ... end
        if (kw('export') || (kw('dsp') && tk[1]?.t === 'id' && !tk[1].v.includes('.') && tk[2]?.v === '(')) {
          const exported = kw('export');
          if (exported) {
            if (stack.length > 1) throw spErr(line, 'export goes at the top');
            hasExport = true;
            if (!tk[1] || tk[1].t !== 'id' || (tk[1].v !== 'def' && tk[1].v !== 'dsp')) throw spErr(line, 'def or dsp follows export');
          }
          const isDsp = (exported ? tk[1].v : tk[0].v) === 'dsp';
          const off = exported ? 2 : 1;
          const f = name(tk[off], isDsp ? 'A dsp wants a name: dsp name(in, amount=0.5)' : 'A def wants a name: def name(a, b)');
          if (isDsp) {
            if (stack.length > 1) throw spErr(line, 'A dsp goes at the top');
            if (dsps[f]) throw spErr(line, f + ' is made twice');
            if (!tk[off + 1] || tk[off + 1].v !== '(') throw spErr(line, 'A dsp is written dsp name(in, amount=0.5), then its lines, then end');
            const parsedP = parseParams(tk, off + 2, line, true, true);
            rest(tk.slice(parsedP.next));
            rawDsp = { f, ps: parsedP.ps, params: parsedP.params, retType: parsedP.retType, exported, lines: [], line, depth: 0 };
            continue;
          }
          if (defs[f]) throw spErr(line, f + ' is made twice');
          if (!tk[off + 1] || tk[off + 1].v !== '(') throw spErr(line, 'A function is written def name(a, b), then its lines, then end');
          const parsedP = parseParams(tk, off + 2, line, true, true);
          rest(tk.slice(parsedP.next));
          const d = { k: 'def', f, ps: parsedP.ps, params: parsedP.params, retType: parsedP.retType, exported: true, body: [], line };
          defs[f] = d; stack.push({ body: d.body, kind: 'def', what: 'def', line }); continue;
        }
        if (kw('def')) {
          const f = name(tk[1], 'A def wants a name: def name(a, b)');
          if (stack.length === 1 && defs[f]) throw spErr(line, f + ' is made twice');
          if (!tk[2] || tk[2].v !== '(') throw spErr(line, 'A function is written def name(a, b), then its lines, then end');
          const parsedP = parseParams(tk, 3, line, true, true);
          rest(tk.slice(parsedP.next));
          const d = { k: 'def', f, ps: parsedP.ps, params: parsedP.params, retType: parsedP.retType, exported: false, body: [], line };
          if (stack.length === 1) defs[f] = d;
          else add(d); // nested def: lexical closure bound in enclosing scope!
          stack.push({ body: d.body, kind: 'def', what: 'def', line }); continue;
        }
        if (kw('return')) { if (!inDef()) throw spErr(line, 'return is only for inside a def'); if (tk.length === 1) { add({ k: 'return', e: null }); continue; } const { e, rest: r } = ex(tk.slice(1)); rest(r); add({ k: 'return', e }); continue; }
        if (kw('use')) {
          if (stack.length > 1) throw spErr(line, 'use goes at the top');
          if (!tk[1] || tk[1].t !== 'str') throw spErr(line, 'use names a library: use "theory"');
          const lp = tk[1].v;
          if (!lp || lp.length > 64 || lp.startsWith('/') || lp.endsWith('/') || lp.includes('..') || !/^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(lp)) throw spErr(line, 'use names a library, in small letters: use "theory"');
          let alias = null;
          if (tk[2]) {
            if (tk[2].t !== 'id' || tk[2].v !== 'as') throw spErr(line, 'It is written use "theory", or use "theory" as th');
            alias = name(tk[3], 'A name follows as');
            rest(tk.slice(4));
          }
          if (!uses.includes(lp)) uses.push(lp);
          imports.push({ path: lp, alias, line });
          continue;
        }
        if (kw('say') || kw('fail')) { const { e, rest: r } = ex(tk.slice(1)); rest(r); add({ k: w.v, e }); continue; }
        // a function call or pipe expression on a line of its own: f(1, 2), eu.hits(16, 5), fns[0](v), x | f | g
        const hasTopPipe = (() => { let d = 0; for (const t of tk) { if (t.t === 'op') { if ('([{'.includes(t.v)) d++; else if (')]}'.includes(t.v)) d--; else if (t.v === '|' && d === 0) return true; } } return false; })();
        const hasTopEq = (() => { let d = 0; for (const t of tk) { if (t.t === 'op') { if ('([{'.includes(t.v)) d++; else if (')]}'.includes(t.v)) d--; else if (t.v === '=' && d === 0) return true; } } return false; })();
        const isDottedCall = w.t === 'id' && tk[1] && (tk[1].v === '(' || tk[1].v === '[' || tk[1].t === 'dot') && !hasTopEq;
        if ((w.t === 'id' && !w.v.includes('.') && !KEYWORDS.has(w.v) && tk[1] && tk[1].v === '(') || isDottedCall || (hasTopPipe && !hasTopEq) || (w.t === 'op' && w.v === '(' && !hasTopEq)) {
          const { e, rest: r } = ex(tk); rest(r); add({ k: 'expr', e }); continue;
        }
        if (w.t === 'id' && (w.v.split('.')[0] === 'song' || w.v.split('.')[0] === 'here') && tk[1] && (tk[1].v === '=' || tk[1].v === '[' || tk[1].t === 'dot') && tk.some(t => t.t === 'op' && t.v === '=')) throw spErr(line, 'The song changes by its commands, not by =: song.bpm value=120');
        // an assignment: x = 1; x[i] = 1; x.a.b = 1; x[i].a = 1 (a name, then its parts, then =)
        if (w.t === 'id' && !KEYWORDS.has(w.v.split('.')[0])) {
          const eq = signAt(tk, '=');
          const parts = w.v.split('.');
          if (eq === 1 && parts.length === 1) { const { e, rest: r } = ex(tk.slice(2)); rest(r); add({ k: 'set', n: w.v, e }); continue; }
          if (eq > 0 && (parts.length > 1 ? tk[1].v === '=' || tk[1].v === '[' || tk[1].t === 'dot' : tk[1].v === '[' || tk[1].t === 'dot')) {
            if (parts[0] === 'song') throw spErr(line, 'The song changes by its commands, not by =: song.bpm value=120');
            const lhs = ex(tk.slice(0, eq)); rest(lhs.rest);
            if (lhs.e.k !== 'get') throw spErr(line, 'What is set here? It is written m.a = 1 or xs[0] = 1');
            const { e, rest: r } = ex(tk.slice(eq + 1)); rest(r); add({ k: 'put', a: lhs.e.a, path: lhs.e.path, e }); continue;
          }
        }
        if (w.t === 'id' && w.v.includes('.')) {
          // a command: its id, then name=value pairs
          /** @type {Record<string, any>} */ const args = {}; let r = tk.slice(1);
          while (r.length) {
            if (r[0].t !== 'id' || !r[1] || r[1].v !== '=') throw Object.assign(spErr(line, 'What a command is given has a name: track.level track=0 value=70'), { bare: { id: w.v, said: r[0].t === 'str' ? JSON.stringify(r[0].v) : String(r[0].v) } });
            const nm = r[0].v; if (BAD_KEYS.has(nm)) throw spErr(line, 'There is no argument ' + nm);
            const { e, rest: rr } = ex(r.slice(2)); args[nm] = e; r = rr;
          }
          const problem = inspect?.(w.v, Object.keys(args));
          if (problem) throw spErr(line, problem);
          add({ k: 'cmd', id: w.v, args }); continue;
        }
        if (w.t === 'id' && tk[1]?.t === 'op' && /^[-+*/]$/.test(tk[1].v) && (tk[2]?.v === '=' || tk[2]?.v === tk[1].v)) throw spErr(line, 'It is written ' + w.v + ' = ' + w.v + ' ' + tk[1].v + ' 1');
        throw spErr(line, 'What is ' + String(w.v) + '?');
      }
      if (rawDsp) throw spErr(rawDsp.line, 'This dsp has no end');
      if (raw) throw spErr(raw.line, 'This ' + raw.word + ' has no end');
      if (stack.length > 1) { const s = stack[stack.length - 1]; throw spErr(s.line, 'This ' + s.what + ' has no end'); }
      check(root, defs, known);
    } catch (e) { const x = /** @type {any} */ (e); return { ok: false, error: explain(src, x.line, x.message), line: x.line || 0, ...(x.bare ? { bare: x.bare } : {}) }; }
    return { ok: true, prog: root, defs, dsps, uses, imports, hasExport, tests };
  }

  /**
   * What a test's first line gives each of its cases: `for x in xs`, `for [name, want] in rows`, `for n in any_int(0, 9),
   * k in keys`. targets: the names each value goes to (one name, or a list's places); prog: a LET that works the lists out.
   * @param {SplTest} test @param {Record<string, any>} [known] @returns {SplGiven | null}
   */
  function given(test, known) {
    const { head, line } = test;
    if (!head.length) return null;
    if (head[0].t !== 'id' || head[0].v !== 'for') throw spErr(line, 'It is written test "name", or test "name" for x in xs');
    /** @type {(string | string[])[]} */ const targets = [];
    /** @type {any[]} */ const items = [];
    let r = head.slice(1);
    for (;;) {
      const at = wordAt(r, 'in');
      if (at < 1) throw spErr(line, 'It is written test "name" for x in xs');
      const names = r.slice(0, at).filter(t => t.t === 'id').map(t => t.v), one = r[0].t === 'id';
      const bad = names.find(n => KEYWORDS.has(n) || FUNCS.has(n) || n.includes('.'));
      if (bad) throw spErr(line, bad + ' is a word of SPL\'s own: pick another name');
      if (one ? at !== 1 : r[0].v !== '[' || r[at - 1].v !== ']' || !names.length) throw spErr(line, 'It is written for x in xs, or for [a, b] in rows');
      targets.push(one ? names[0] : names);
      const got = expr(r.slice(at + 1), line);
      items.push(got.e);
      r = got.rest;
      if (!r.length) break;
      if (r[0].v !== ',') throw spErr(line, 'This does not belong at the end of the line: ' + r.map(x => x.v).join(' '));
      r = r.slice(1);
    }
    const prog = [{ k: 'let', n: GIVEN, e: { k: 'list', items, line }, line }];
    check(prog, {}, known);
    return { targets, prog };
  }
  /** (no script can say this name) */ const GIVEN = '(given)';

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
  /** @param {string | null | undefined} want @param {string | null | undefined} got */
  const tyCompat = (want, got) => !want || want === 'any' || !got || got === 'dyn' || got === 'any' || want === got;
  /** @param {any[]} prog @param {Record<string, any>} defs @param {Record<string, any>} [known] */
  function check(prog, defs, known) {
    /** @type {Map<string, any>} */ const sigs = new Map(Object.entries(known || {}));
    for (const f of Object.keys(defs)) sigs.set(f, defs[f]);
    /** @param {any} e @param {any} [curDef] @returns {Set<string> | null} the functions of the script's it calls */
    function ex(e, curDef) {
      /** @type {Set<string> | null} */ let cs = null;
      const add = (/** @type {Set<string> | null} */ s) => { if (s) { if (!cs) cs = new Set(); for (const x of s) cs.add(x); } };
      const segs = (/** @type {any[]} */ path) => { for (const s of path) if (typeof s !== 'string') add(ex(s, curDef)); };
      const checkCallTypes = (/** @type {any} */ sig, /** @type {any[]} */ args, /** @type {[string, any][] | undefined} */ kw, /** @type {number} */ line) => {
        if (!sig?.params) return;
        for (let i = 0; i < args.length && i < sig.params.length; ++i) {
          const p = sig.params[i], a = args[i];
          if (p.type && !tyCompat(p.type, a.ty)) throw spErr(a.line || line, '' + sig.f + '(' + p.name + ') wants ' + p.type + ', not ' + String(a.ty));
        }
        if (kw) for (const [kn, av] of kw) {
          const p = sig.params.find((/** @type {any} */ x) => x.name === kn);
          if (p?.type && !tyCompat(p.type, av.ty)) throw spErr(av.line || line, '' + sig.f + '(' + p.name + ') wants ' + p.type + ', not ' + String(av.ty));
        }
      };
      switch (e.k) {
        case 'lit': e.ty = typeof e.v === 'number' ? 'num' : typeof e.v === 'string' ? 'str' : typeof e.v === 'boolean' ? 'bool' : e.v === null ? 'none' : 'dyn'; break;
        case 'var': add(new Set(['&' + e.n])); e.ty = 'dyn'; break;
        case 'pipe_ref': e.ty = 'dyn'; break;
        case 'fstr': for (const x of e.parts) add(ex(x, curDef)); e.ty = 'str'; break;
        case 'range': add(ex(e.a, curDef)); add(ex(e.b, curDef)); if (e.by) add(ex(e.by, curDef)); e.ty = 'list'; break;
        case 'spread': add(ex(e.e, curDef)); e.ty = 'dyn'; break;
        case 'neg': add(ex(e.a, curDef)); e.ty = 'num'; break;
        case 'not': add(ex(e.a, curDef)); e.ty = 'bool'; break;
        case 'list': for (const x of e.items) add(ex(x, curDef)); e.ty = 'list'; break;
        case 'map': for (const kv of e.kv) add(ex(kv.spread ? kv.e : kv[1], curDef)); e.ty = 'map'; break;
        case 'comp': add(ex(e.iter, curDef)); add(ex(e.e, curDef)); if (e.cond) add(ex(e.cond, curDef)); e.ty = 'list'; break;
        case 'pipe_bind': add(ex(e.a, curDef)); add(ex(e.body, curDef)); e.ty = e.body.ty || 'dyn'; break;
        case 'lambda':
          if (e.params) for (const p of e.params) if (p.default) add(ex(p.default, curDef));
          add(ex(e.body, e));
          if (e.retType && !tyCompat(e.retType, e.body.ty)) throw spErr(e.body.line || e.line, 'This function is to return ' + e.retType + ', not ' + String(e.body.ty));
          e.ty = 'fn'; break;
        case 'read': segs(e.path); e.ty = 'dyn'; break;
        case 'get': add(ex(e.a, curDef)); segs(e.path); e.ty = 'dyn'; break;
        case 'fn': for (const x of e.args) add(ex(x, curDef)); e.ty = NUM_FNS.has(e.f) ? 'num' : STR_FNS.has(e.f) ? 'str' : 'dyn'; break;
        case 'call':
          for (const x of e.args) add(ex(x, curDef));
          if (e.kw) for (const kv of e.kw) add(ex(kv[1], curDef));
          add(new Set([e.f]));
          checkCallTypes(sigs.get(e.f), e.args, e.kw, e.line);
          e.ty = 'dyn';
          e.hintTy = sigs.get(e.f)?.retType || null;
          break;
        case 'dcall':
          add(ex(e.f, curDef));
          for (const x of e.args) add(ex(x, curDef));
          if (e.kw) for (const kv of e.kw) add(ex(kv[1], curDef));
          add(new Set(['*']));
          e.ty = 'dyn'; break; // ('*': it may call any)
        case 'arrop': add(ex(e.xs, curDef)); add(ex(e.fn, curDef)); add(new Set(['*'])); e.ty = e.f === 'any' || e.f === 'all' ? 'bool' : e.f === 'find' ? 'dyn' : 'list'; break;
        case 'tern': add(ex(e.e, curDef)); add(ex(e.y, curDef)); add(ex(e.n, curDef)); e.ty = e.y.ty === e.n.ty ? e.y.ty : 'dyn'; break;
        case 'bin': {
          add(ex(e.a, curDef)); add(ex(e.b, curDef)); const o = e.o;
          e.ty = o === '??' ? (e.a.ty === e.b.ty ? e.a.ty : 'dyn')
            : o === 'and' || o === 'or' || o === '==' || o === '!=' || o === '<' || o === '<=' || o === '>' || o === '>=' ? 'bool'
            : o !== '+' ? 'num' : e.a.ty === 'num' && e.b.ty === 'num' ? 'num' : e.a.ty === 'str' || e.b.ty === 'str' ? 'str' : 'dyn';
          break;
        }
      }
      e.cs = cs ? [...cs] : null; return cs;
    }
    /** check a def's param defaults and body @param {any} d */
    function checkDef(d) {
      /** @type {Set<string>} */ const dcs = new Set();
      let dcmd = false;
      if (d.params) for (const p of d.params) if (p.default) {
        const r = ex(p.default, d);
        if (r) for (const x of r) dcs.add(x);
        if (p.type && !tyCompat(p.type, p.default.ty)) throw spErr(p.default.line || d.line, 'The default for ' + p.name + ' wants ' + p.type + ', not ' + String(p.default.ty));
      }
      const r = block(d.body, null, d);
      for (const x of r.cs) dcs.add(x);
      if (r.cmd) dcmd = true;
      d.cs = dcs.size ? [...dcs] : null; d.cmd = dcmd;
      return { cs: dcs, cmd: dcmd };
    }
    /** a body's statements: what they call, whether they hold a command @param {any[]} body @param {string[] | null} lets (a loop's: the names its time round makes) @param {any} [curDef] */
    function block(body, lets, curDef) {
      /** @type {Set<string>} */ const cs = new Set(); let cmd = false;
      for (const s of body) {
        /** @type {Set<string>} */ const mine = new Set(); let c = false;
        const e1 = (/** @type {any} */ e) => { if (e) { const r = ex(e, curDef); if (r) for (const x of r) mine.add(x); } };
        const b1 = (/** @type {any[]} */ b, /** @type {string[] | null} */ l) => { const r = block(b, l, curDef); for (const x of r.cs) mine.add(x); if (r.cmd) c = true; };
        switch (s.k) {
          case 'let': e1(s.e); if (lets && !lets.includes(s.n)) lets.push(s.n); break;
          case 'let_list':
            e1(s.e);
            if (lets) {
              for (const nm of s.names) if (nm && !lets.includes(nm)) lets.push(nm);
              if (s.rest && !lets.includes(s.rest)) lets.push(s.rest);
            }
            break;
          case 'let_map':
            e1(s.e);
            if (lets) for (const fd of s.fields) if (!lets.includes(fd.name)) lets.push(fd.name);
            break;
          case 'def': {
            if (lets && !lets.includes(s.f)) lets.push(s.f);
            const r = checkDef(s);
            for (const x of r.cs) mine.add(x);
            if (r.cmd) c = true;
            break;
          }
          case 'return':
            e1(s.e);
            if (curDef?.retType) {
              const got = s.e ? s.e.ty : 'none';
              if (!tyCompat(curDef.retType, got)) throw spErr(s.line, '' + (curDef.f || 'This function') + ' is to return ' + curDef.retType + ', not ' + String(got));
            }
            break;
          case 'set': case 'say': case 'fail': case 'expr': e1(s.e); break;
          case 'put': e1(s.a); for (const g of s.path) if (typeof g !== 'string') e1(g); e1(s.e); break;
          case 'if': e1(s.e); b1(s.yes, lets); b1(s.no, lets); break;
          case 'repeat': case 'for': case 'while': e1(s.e); s.lets = []; b1(s.body, s.lets); break;
          case 'cmd': c = true; for (const k of Object.keys(s.args)) e1(s.args[k]); break;
          case 'expect':
            for (const x of s.xs) e1(x);
            if (s.act) { c = true; for (const k of Object.keys(s.act.args)) e1(s.act.args[k]); }
            break;
        }
        s.cs = mine.size ? [...mine] : null; s.cmd = c;
        for (const x of mine) cs.add(x); if (c) cmd = true;
      }
      return { cs, cmd };
    }
    block(prog, null, null);
    for (const f of Object.keys(defs)) checkDef(defs[f]);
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
    if (v == null || typeof v !== 'object') { if (typeof v === 'string' && isNum(k)) return k >= 0 && k < v.length ? v[k] : null; return null; }
    k = mapKey(line, k);
    if (isList(v) && typeof k === 'string') { // (a list of things with names: song.tracks["BASS"])
      if (k === 'length') return v.length;
      work(line, v.length);
      const it = v.find(x => { if (!isMap(x)) return false; compare(line, x.name, k); return x.name === k; });
      if (it) return it;
      const up = converted(line, 'upper', k);
      work(line, v.length);
      for (const x of v) if (isMap(x) && typeof x.name === 'string' && converted(line, 'upper', x.name) === up) return x;
    }
    return hasOwn.call(v, k) ? v[k] : null;
  };
  /** display name stripping internal library prefix */
  const dispName = (/** @type {string} */ f) => { const i = f.lastIndexOf('::'); return i >= 0 ? f.slice(i + 2) : f; };
  /** check if an AST body contains any closure (nested def or lambda) @param {any} node @returns {boolean} */
  function hasClosure(node) {
    if (!node || typeof node !== 'object') return false;
    if (Array.isArray(node)) return node.some(hasClosure);
    if (node.k === 'lambda' || node.k === 'def') return true;
    for (const k of Object.keys(node)) {
      if (k === 'line' || k === 'ty' || k === 'hintTy' || k === 'cs' || k === 'lets') continue;
      if (hasClosure(node[k])) return true;
    }
    return false;
  }
  /** collect local variable/def names declared within a body (without crossing into nested def/lambda) @param {any[]} body @param {Set<string>} [out] */
  function collectLocals(body, out = new Set()) {
    for (const s of body) {
      if (!s) continue;
      if (s.k === 'let') out.add(s.n);
      else if (s.k === 'let_list') { for (const n of s.names) if (n) out.add(n); if (s.rest) out.add(s.rest); }
      else if (s.k === 'let_map') { for (const fd of s.fields) out.add(fd.name); }
      else if (s.k === 'def') out.add(s.f);
      else if (s.k === 'if') { collectLocals(s.yes, out); collectLocals(s.no, out); }
      else if (s.k === 'repeat' || s.k === 'for' || s.k === 'while') collectLocals(s.body, out);
    }
    return out;
  }
  /** the names a body's loops give their values: FOR f IN [parallel, relative] can call f @param {any[]} body @param {Set<string>} out */
  function loopNames(body, out = new Set()) {
    for (const s of body) {
      if (!s) continue;
      if (s.k === 'if') {
        loopNames(s.yes, out);
        loopNames(s.no, out);
      }
      if (s.k !== 'repeat' && s.k !== 'for' && s.k !== 'while') continue;
      if (s.v) out.add(s.v);
      if (s.as) out.add(s.as);
      loopNames(s.body, out);
    }
    return out;
  }
  /** build final argument array for a callable given positional + optional keyword args */
  function resolveCallArgs(/** @type {number} */ L, /** @type {string} */ label, /** @type {string[]} */ ps, /** @type {number} */ minArity, /** @type {any[]} */ pos, /** @type {[string, any][] | null | undefined} */ kw) {
    if (pos.length > ps.length) throw spErr(L, called(label, true) + ' takes ' + ps.length + ', not ' + pos.length + '. Try ' + called(label) + '(' + ps.join(', ') + ')');
    const out = new Array(ps.length).fill(U);
    for (let i = 0; i < pos.length; ++i) out[i] = pos[i];
    if (kw) {
      for (let i = 0; i < kw.length; ++i) {
        const [kn, kv] = kw[i], idx = ps.indexOf(kn);
        if (idx < 0) throw spErr(L, label + ' takes no ' + kn);
        if (out[idx] !== U) throw spErr(L, label + ' was given ' + kn + ' twice');
        out[idx] = kv;
      }
    }
    for (let i = 0; i < ps.length; ++i) {
      if (out[i] === U && i < minArity) {
        throw spErr(L, called(label, true) + ' takes ' + (minArity === ps.length ? ps.length : minArity + '..' + ps.length) + ', not ' + pos.length + '. Try ' + called(label) + '(' + ps.join(', ') + ')');
      }
    }
    return out;
  }
  /** capture SPL call stack once at the innermost error site */
  function capErr(/** @type {any} */ R, /** @type {any} */ er, /** @type {string} */ fnName, /** @type {string} */ file, /** @type {number} */ line) {
    if (er && typeof er === 'object' && !er.splFrames) {
      const frames = [{ fn: fnName, file: file || R.file || '<script>', line: er.line || line || R.l || 0 }];
      const st = R.stack || [];
      for (let i = st.length - 1; i >= 0; --i) {
        const cur = st[i], prev = i > 0 ? st[i - 1] : null;
        frames.push({ fn: prev ? prev.fn : '<top>', file: prev ? prev.file : (R.file || '<script>'), line: cur.callLine || 0 });
      }
      er.splFrames = frames;
    }
    return er;
  }
  /** format captured SPL call frames */
  function fmtStack(/** @type {any[]} */ frames) {
    return frames.map(fr => '  at ' + fr.fn + ' (' + fr.file + ':' + fr.line + ')').join('\n');
  }
  /** a value in a message: text in its quotes @param {any} x */
  const said = x => (typeof x === 'string' ? quoted(METER.l, x) : show(x));
  /** @param {number} L @param {string} o @param {any} a @param {any} b */ const want = (L, o, a, b) => {
    const odd = said(typeof a === 'number' ? b : a);
    return spErr(L, o + ' wants numbers, not ' + (odd.length > 60 ? odd.slice(0, 60) + '...' : odd));
  };
  /** who judges an EXPECT @type {{ now: SplJudge | null }} */
  const JUDGE = { now: null };
  /** an error EXPECT ... FAILS was waiting for; any other goes on, and so does a run past its bounds
   * @param {any} R @param {any} m @param {any} x */
  const caught = (R, m, x) => {
    if (m.how !== 'fails' || R.s > R.m || x?.expect) throw x;
    return x instanceof RangeError ? spErr(R.l, 'Functions call each other without an end') : x;
  };
  // A second script can run while a command waits. Reclaim the meter in
  // the continuation itself, before using the returned value.
  /** @param {any} run @param {any} value */
  function resume(run, value) { METER = run; return value; }

  // what the written functions call: the operators, the checks, the commands (each given its line)
  /** @type {Record<string, any>} */
  const H = {
    U, part, copy, show, cap, work, resume, NUMS, MORE, err: spErr, mkFn, capErr,
    fail: (/** @type {number} */ line, /** @type {string} */ message) => Object.assign(spErr(line, message), { explicit: true }),
    /** a..b by c: the numbers from a up to b, b not among them; by less than 0, down */
    rng: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b, /** @type {any} */ by) => {
      const c = by == null ? 1 : by;
      if (!isNum(a) || !isNum(b) || !isNum(c)) throw spErr(L, 'a..b counts from one number to another, not from ' + said(a) + ' to ' + said(b) + (by == null ? '' : ' by ' + said(by)));
      if (c === 0) throw spErr(L, 'a..b by 0 never ends');
      const o = [];
      for (let i = a; c > 0 ? i < b : i > b; i += c) {
        work(L, 1);
        if (o.length >= MAX_LEN) throw spErr(L, 'A list holds ' + MAX_LEN + ' at most');
        o.push(i);
      }
      return o;
    },
    fstr: (/** @type {number} */ L, /** @type {any[]} */ parts) => {
      let s = '';
      work(L, parts.length);
      for (let i = 0; i < parts.length; ++i) s += show(parts[i], 0, MAX_LEN - s.length, L);
      return s;
    },
    spreadList: (/** @type {number} */ L, /** @type {any[]} */ parts) => {
      work(L, parts.length);
      const out = [];
      for (let i = 0; i < parts.length; ++i) {
        const p = parts[i];
        if (p && p.sp) {
          if (!isList(p.v)) throw spErr(L, 'What follows ... in a list is a list');
          work(L, p.v.length);
          for (let j = 0; j < p.v.length; ++j) {
            if (out.length >= MAX_LEN) throw spErr(L, 'A list holds ' + MAX_LEN + ' at most');
            out.push(p.v[j]);
          }
        } else {
          if (out.length >= MAX_LEN) throw spErr(L, 'A list holds ' + MAX_LEN + ' at most');
          out.push(p.v);
        }
      }
      return out;
    },
    spreadMap: (/** @type {number} */ L, /** @type {any[]} */ entries) => {
      /** @type {Record<string, any>} */ const o = {};
      work(L, entries.length);
      for (let i = 0; i < entries.length; ++i) {
        const e = entries[i];
        if (e.sp) {
          if (!isMap(e.v)) throw spErr(L, 'What follows ... in a map is a map');
          const keys = names(L, e.v);
          for (const k of keys) if (!BAD_KEYS.has(k)) o[H.place(L, o, k)] = e.v[k];
        } else {
          o[H.place(L, o, e.k)] = e.v;
        }
      }
      return o;
    },
    destrList: (/** @type {number} */ L, /** @type {any} */ val) => {
      if (!isList(val)) throw spErr(L, 'let [a, b] = wants a list');
      return val;
    },
    destrMap: (/** @type {number} */ L, /** @type {any} */ val) => {
      if (!isMap(val)) throw spErr(L, 'let {a, b} = wants a map');
      return val;
    },
    // (a name that is no variable but a function's: the function, as its name, for call() / map() / filter())
    nn: (/** @type {any} */ R, /** @type {number} */ L, /** @type {string} */ n, /** @type {Record<string, string> | null} */ env) => {
      if (env && hasOwn.call(env, n)) return env[n];
      if (R.defs[n] || n in MORE || n in NUMS) return n;
      throw spErr(L, 'There is no name ' + n);
    },
    callDef: (/** @type {any} */ R, /** @type {number} */ L, /** @type {string} */ f, /** @type {any[]} */ pos, /** @type {[string, any][] | null} */ kw) => {
      const d = R.defs[f];
      if (!d || R.N[f] === undefined) throw spErr(L, 'There is no function ' + dispName(f));
      const minA = R.MIN[f] ?? d.ps.length;
      if (!kw && pos.length === d.ps.length) return R.F[f](R, L, ...pos);
      const args = resolveCallArgs(L, dispName(f), d.ps, minA, pos, kw);
      return R.F[f](R, L, ...args);
    },
    // call(f, ...) and direct call f(...): supports both closure functions AND string function names
    dc: (/** @type {any} */ R, /** @type {number} */ L, /** @type {any} */ f, /** @type {any[]} */ a, /** @type {[string, any][] | null} */ kw) => {
      if (typeof f === 'function') {
        const m = CLOSURES.get(f);
        if (!m) throw spErr(L, 'This is no function, and only a function can be called');
        if (m.async) throw spErr(L, 'A function that runs a command is called on a line of its own, by its name: ' + m.name);
        const args = (!kw && a.length === m.ps.length) ? a : resolveCallArgs(L, m.name, m.ps, m.minArity, a, kw);
        return f(R, L, ...args);
      }
      if (typeof f === 'string') show(f, 0, MAX_LEN, L);
      if (typeof f === 'string' && !kw && R.N[f] === undefined) { // (one of the language's own: let shape = sin)
        if (hasOwn.call(NUMS, f)) { if (!a.length || !a.every(isNum)) throw spErr(L, f + ' wants numbers, not ' + (a.length ? show(a.find(x => !isNum(x))).slice(0, 40) : 'nothing')); return NUMS[f](...a); }
        if (hasOwn.call(MORE, f)) return MORE[f](L, ...a);
      }
      if (typeof f !== 'string' || R.N[f] === undefined) throw spErr(L, 'Only a function can be called, not ' + show(f).slice(0, 40));
      if (R.W[f]) throw spErr(L, 'A function that runs a command is called on a line of its own, by its name: ' + dispName(f));
      const d = R.defs[f], minA = R.MIN[f] ?? R.N[f];
      const args = (!kw && a.length === R.N[f]) ? a : resolveCallArgs(L, dispName(f), d.ps, minA, a, kw);
      return R.F[f](R, L, ...args);
    },
    arrOp: (/** @type {any} */ R, /** @type {number} */ L, /** @type {string} */ op, /** @type {any} */ xs, /** @type {any} */ f) => {
      if (!isList(xs)) throw spErr(L, op + ' wants a list'); work(L, xs.length);
      let fn;
      let arity = 1;
      if (typeof f === 'function') {
        const m = CLOSURES.get(f);
        if (!m) throw spErr(L, op + ' wants a function');
        if (m.async) throw spErr(L, op + ' runs no function that runs a command: ' + m.name);
        arity = handed(L, op, m.minArity ?? m.ps.length, m.ps.length);
        fn = (/** @type {any} */ _R, /** @type {number} */ _L, /** @type {any} */ x, /** @type {number} */ i) => {
          const pos = arity > 1 ? [x, i] : arity === 0 ? [] : [x];
          const args = pos.length < m.ps.length ? pos.concat(new Array(m.ps.length - pos.length).fill(U)) : pos;
          return f(_R, _L, ...args);
        };
      } else if (typeof f === 'string') {
        show(f, 0, MAX_LEN, L);
        if (R.N[f] !== undefined) {
          if (R.W[f]) throw spErr(L, op + ' runs no function that runs a command: ' + dispName(f));
          const d = R.defs[f];
          arity = handed(L, op, R.MIN[f] ?? R.N[f], R.N[f]);
          fn = (/** @type {any} */ _R, /** @type {number} */ _L, /** @type {any} */ x, /** @type {number} */ i) => {
            const pos = arity > 1 ? [x, i] : arity === 0 ? [] : [x];
            const args = pos.length < d.ps.length ? pos.concat(new Array(d.ps.length - pos.length).fill(U)) : pos;
            return R.F[f](_R, _L, ...args);
          };
        } else if (hasOwn.call(MORE, f)) {
          const bf = /** @type {any} */ (MORE)[f];
          fn = (/** @type {any} */ _R, /** @type {number} */ _L, /** @type {any} */ x) => bf(_L, x);
        } else if (hasOwn.call(NUMS, f)) {
          fn = (/** @type {any} */ _R, /** @type {number} */ _L, /** @type {any} */ x) => H.n1(_L, f, x);
        } else {
          throw spErr(L, op + ' wants a function');
        }
      } else {
        throw spErr(L, op + ' wants a function');
      }
      if (op === 'map') return xs.map((/** @type {any} */ x, /** @type {number} */ i) => fn(R, L, x, i));
      if (op === 'filter') return xs.filter((/** @type {any} */ x, /** @type {number} */ i) => !!fn(R, L, x, i));
      if (op === 'find') { const r = xs.find((/** @type {any} */ x, /** @type {number} */ i) => !!fn(R, L, x, i)); return r === undefined ? null : r; }
      if (op === 'any') return xs.some((/** @type {any} */ x, /** @type {number} */ i) => !!fn(R, L, x, i));
      return xs.every((/** @type {any} */ x, /** @type {number} */ i) => !!fn(R, L, x, i));
    },
    // EXPECT: its parts worked out, then judged (ui/os/core/spl-test.js puts the judge in). T: the parts, each to be
    // called; the first is what is looked at, run last where it is meant to fail, so the words wanted are known
    expect: (/** @type {any} */ R, /** @type {number} */ L, /** @type {any} */ m, /** @type {(() => any)[]} */ T) => {
      const judge = JUDGE.now;
      if (!judge) throw spErr(L, 'expect needs ui/os/core/spl-test.js');
      const rest = T.slice(1).map(f => f()), was = judge.before(R, m);
      let got, error = null;
      try { got = T[0](); } catch (x) { error = caught(R, m, x); }
      judge.after(R, L, m, [got, ...rest], error, was);
    },
    expectWaits: async (/** @type {any} */ R, /** @type {number} */ L, /** @type {any} */ m, /** @type {(() => any)[]} */ T) => {
      const judge = JUDGE.now;
      if (!judge) throw spErr(L, 'expect needs ui/os/core/spl-test.js');
      const rest = [];
      for (const f of T.slice(1)) rest.push(resume(R, await f()));
      const was = judge.before(R, m);
      let got, error = null;
      try { got = resume(R, await T[0]()); } catch (x) { METER = R; error = caught(R, m, x); }
      judge.after(R, L, m, [got, ...rest], error, was);
    },
    too: (/** @type {any} */ R, /** @type {number} */ L) => spErr(L, tooMuch(R.m)),
    neg: (/** @type {number} */ L, /** @type {any} */ a) => { if (typeof a !== 'number') throw spErr(L, '- wants a number'); return -a; },
    eq: (/** @type {any} */ a, /** @type {any} */ b) => { compare(METER.l, a, b); return a === b || (a == null && b == null); },
    add: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => {
      if (typeof a === 'number' && typeof b === 'number') return a + b;
      if (isList(a) && isList(b)) { if (a.length + b.length > MAX_LEN) throw spErr(L, 'A list holds ' + MAX_LEN + ' at most');
        work(L, (a.length + b.length) / 2); return a.concat(b); }
      if (typeof a === 'string' || typeof b === 'string') { const s = show(a, 0, MAX_LEN, L); return s + show(b, 0, MAX_LEN - s.length, L); }
      throw want(L, '+', a, b);
    },
    sub: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { if (typeof a !== 'number' || typeof b !== 'number') throw want(L, '-', a, b); return a - b; },
    mul: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { if (typeof a !== 'number' || typeof b !== 'number') throw want(L, '*', a, b); return a * b; },
    div: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { if (typeof a !== 'number' || typeof b !== 'number') throw want(L, '/', a, b); if (b === 0) throw spErr(L, 'This divides by 0'); return a / b; },
    mod: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { if (typeof a !== 'number' || typeof b !== 'number') throw want(L, '%', a, b); if (b === 0) throw spErr(L, 'This divides by 0'); return ((a % b) + b) % b; },
    lt: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { compare(L, a, b); if ((typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string')) return a < b; throw want(L, '<', a, b); },
    le: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { compare(L, a, b); if ((typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string')) return a <= b; throw want(L, '<=', a, b); },
    gt: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { compare(L, a, b); if ((typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string')) return a > b; throw want(L, '>', a, b); },
    ge: (/** @type {number} */ L, /** @type {any} */ a, /** @type {any} */ b) => { compare(L, a, b); if ((typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string')) return a >= b; throw want(L, '>=', a, b); },
    // SPL's own functions of numbers: every argument a number, or why not
    n1: (/** @type {number} */ L, /** @type {string} */ f, /** @type {any} */ a) => { if (typeof a !== 'number') throw spErr(L, f + ' wants numbers'); return NUMS[f](a); },
    n2: (/** @type {number} */ L, /** @type {string} */ f, /** @type {any} */ a, /** @type {any} */ b) => { if (typeof a !== 'number' || typeof b !== 'number') throw spErr(L, f + ' wants numbers'); return NUMS[f](a, b); },
    nN: (/** @type {number} */ L, /** @type {string} */ f, /** @type {any[]} */ a) => { if (!a.every(isNum)) throw spErr(L, f + ' wants numbers'); return NUMS[f](...a); },
    lenRead: (/** @type {any} */ x) => isList(x) || typeof x === 'string' ? x.length : isMap(x) ? MORE.keys(METER.l, x).filter((/** @type {string} */ k) => !BAD_KEYS.has(k)).length : 0,
    read: (/** @type {any} */ R, /** @type {boolean} */ here) => here ? (R.h.here ? R.h.here() : {}) : R.h.song(),
    say: (/** @type {any} */ R, /** @type {any} */ x) => { const o = R.out, s = show(x); work(0, 10 + s.length / 16); o.push(s); if (o.length > 4000) o.splice(0, o.length - 2000); },
    rep: (/** @type {number} */ L, /** @type {any} */ x) => {
      if (!isNum(x) || !Number.isFinite(x) || x < 0) throw spErr(L, 'repeat wants a number, 0 or more');
      if (x > MAX_LOOP) throw spErr(L, 'A loop goes round ' + MAX_LOOP + ' at most');
      return Math.floor(x);
    },
    items: (/** @type {number} */ L, /** @type {any} */ x) => {
      if (isMap(x)) return names(L, x);
      if (!isList(x) && typeof x !== 'string') throw spErr(L, 'for goes through a list, a text or a map');
      work(L, x.length);
      return isList(x) ? x.slice() : x.split('');
    },
    // where a part is set: the list or map at the path's end (at), and the place in it (place)
    at: (/** @type {number} */ L, /** @type {any} */ x, /** @type {any[]} */ keys) => {
      for (let i = 0; i < keys.length; ++i) { x = part(x, keys[i], L); if (x == null) throw spErr(L, 'There is nothing at ' + show(keys[i])); }
      return x;
    },
    place: (/** @type {number} */ L, /** @type {any} */ x, /** @type {any} */ k) => {
      if (isList(x)) { if (!isNum(k) || k !== Math.floor(k)) throw spErr(L, 'A list\'s places are whole numbers, from 0'); if (k < 0) k = x.length + k; if (k < 0 || k >= x.length) throw spErr(L, 'There is no place ' + k + ' in a list of ' + x.length); return k; }
      if (!isMap(x)) throw spErr(L, 'Only a list or a map has parts to set');
      k = mapKey(L, k);
      if (!hasOwn.call(x, k)) sizes.set(x, mapSize(L, 1 + (sizes.get(x) ?? names(L, x).length)));
      return k;
    },
    bad: (/** @type {any} */ R, /** @type {number} */ L, /** @type {string} */ f, /** @type {number} */ n) => { const k = R.N[f], dn = dispName(f); throw k === undefined ? spErr(L, 'There is no function ' + dn) : spErr(L, dn + ' takes ' + k + ', not ' + n + '. Try ' + dn + '(' + R.defs[f].ps.join(', ') + ')'); },
    deep: (/** @type {number} */ L) => spErr(L, 'Functions call each other ' + MAX_DEPTH + ' deep at most'),
    // a library's function that failed says where in the library, and the error is the call's line
    // (an error of JavaScript's own, not SPL's, is given the line the run was at)
    wrap: (/** @type {any} */ R, /** @type {any} */ er, /** @type {string} */ lib, /** @type {number} */ L) => { if (er && typeof er === 'object' && !er.line) er.line = R.l; if (er && !er.lib) { er.message = er.message + ' (in ' + lib + ', line ' + er.line + ')'; er.lib = 1; } if (er) er.line = L; /* the line of the last call out of the script, whatever the library calls inside */ return er; },
    // a command: there, and not past the bound, before its arguments; then checked, run, and what it said
    cmd0: (/** @type {any} */ R, /** @type {number} */ L, /** @type {string} */ id) => {
      if (!R.h.has(id)) {
        const hint = R.h.suggest?.(id);
        throw spErr(L, 'There is no command ' + id + (hint ? '. Did you mean ' + hint + '?' : ''));
      }
      if (++R.c > MAX_CMDS) throw spErr(L, 'This takes more than ' + MAX_CMDS + ' commands');
    },
    cmd1: (/** @type {any} */ R, /** @type {number} */ L, /** @type {string} */ id, /** @type {Record<string, any>} */ given) => {
      const h = R.h, C = window.S88C;
      // (a script's words as the program's names: by the host's own way, else by the registry's)
      const { args: a, error } = h.args ? h.args(id, given) : { args: C?.argsIn && C.get(id) ? C.argsIn(id, given) : given }; if (error) throw spErr(L, error);
      const bad = h.check(id, a); if (bad.length) throw spErr(L, bad[0]);
      const done = (/** @type {any} */ r) => {
        if (r === false) { const why = h.whyNot(id, a); throw spErr(L, String(why).startsWith(id + ':') ? why : id + (why ? ' cannot run here: ' + why : ' cannot run here')); }
        if (r === 'asked') throw spErr(L, id + ' asks for a value. Give it value=');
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
   * @param {{ top: boolean, ps: string[], params?: any[], fnName?: string, file?: string | null, lib: string | null, env?: Record<string, string> | null, ns?: Record<string, any> | null, again: boolean, waits: (f: string) => boolean, async: boolean, origins?: boolean }} o
   */
  function writeJs(body, o) {
    const names = new Set(o.ps), temps = /** @type {string[]} */ ([]), K = /** @type {any[]} */ ([]); let uid = 0;
    const localNames = collectLocals(body);
    for (const p of o.ps) localNames.add(p);
    const loops = loopNames(body);
    const fnName = o.fnName || (o.top ? '<top>' : '<fn>');
    const fileLabel = o.file || o.lib || null;
    const envK = o.env ? K.push(o.env) - 1 : -1;
    // a value written as it is (a block's values, lists and maps among them, are constants: K)
    const lit = (/** @type {any} */ v) => typeof v === 'number' && Number.isFinite(v) ? '(' + String(v) + ')' : typeof v === 'string' ? Q(v) : v === true ? 'true' : v === false ? 'false' : v == null ? 'null' : 'K[' + (K.push(v) - 1) + ']';
    const T = () => { const t = '$t' + temps.length; temps.push(t); return t; };
    /** @type {Map<string, string>} */ const shadow = new Map();
    const V = (/** @type {string} */ n) => { const sh = shadow.get(n); if (sh) return sh; names.add(n); return 'v_' + n; };
    const envExpr = envK >= 0 ? 'K[' + envK + ']' : 'null';
    const emitKw = (/** @type {[string, any][] | null | undefined} */ kw, /** @type {number} */ L) => kw && kw.length ? '[' + kw.map(([k, v]) => '[' + Q(k) + ', ' + ex(v, L) + ']').join(', ') + ']' : 'null';
    /** an expression @param {any} e @param {number} L @param {boolean} [bare] (a read only measured: len, type; not copied) @returns {string} */
    function ex(e, L, bare) {
      L=e.line || L;
      switch (e.k) {
        case 'lit': return lit(e.v);
        case 'pipe_ref': return '$pv_' + (pipeStack.length ? pipeStack[pipeStack.length - 1] : 0);
        case 'pipe_bind': {
          const id = ++uid; pipeStack.push(id);
          const rhs = ex(e.body, L);
          pipeStack.pop();
          return '((() => { const $pv_' + id + ' = ' + ex(e.a, L) + '; return ' + rhs + '; })())';
        }
        case 'var': {
          if (o.ns && hasOwn.call(o.ns, e.n) && !localNames.has(e.n)) return lit(o.ns[e.n]);
          const x = V(e.n);
          return '(' + x + ' === U ? nn(R, ' + L + ', ' + Q(e.n) + ', ' + envExpr + ') : ' + x + ')';
        }
        case 'fstr': return 'fstr(' + L + ', [' + e.parts.map((/** @type {any} */ x) => ex(x, L)).join(', ') + '])';
        case 'range': return 'rng(' + L + ', ' + ex(e.a, L) + ', ' + ex(e.b, L) + ', ' + (e.by ? ex(e.by, L) : 'null') + ')';
        case 'neg': return e.a.ty === 'num' ? '(-' + ex(e.a, L) + ')' : 'neg(' + L + ', ' + ex(e.a, L) + ')';
        case 'not': return '(!' + ex(e.a, L) + ')';
        case 'list': {
          const hasSp = e.items.some((/** @type {any} */ x) => x.k === 'spread');
          if (hasSp) return 'spreadList(' + L + ', [' + e.items.map((/** @type {any} */ x) => x.k === 'spread' ? '{sp:1,v:' + ex(x.e, L) + '}' : '{sp:0,v:' + ex(x, L) + '}').join(', ') + '])';
          const els = e.items.map((/** @type {any} */ x) => ex(x, L));
          return '(H.work(' + L + ', ' + els.length + '), [' + els.join(', ') + '])';
        }
        case 'map': {
          const hasSp = e.kv.some((/** @type {any} */ kv) => kv.spread);
          if (hasSp) {
            const ents = e.kv.map((/** @type {any} */ kv) => kv.spread ? '{sp:1,v:' + ex(kv.e, L) + '}' : '{sp:0,k:' + Q(kv[0]) + ',v:' + ex(kv[1], L) + '}').join(', ');
            const exprMap = 'spreadMap(' + L + ', [' + ents + '])';
            return o.origins ? 'R.mapAt(' + L + ', ' + exprMap + ')' : exprMap;
          }
          const bodyMap = '(H.work(' + L + ', ' + e.kv.length + '), {' + e.kv.map((/** @type {any} */ kv) => Q(kv[0]) + ': ' + ex(kv[1], L)).join(', ') + '})'; return o.origins ? 'R.mapAt(' + L + ', ' + bodyMap + ')' : '(' + bodyMap + ')';
        }
        case 'comp': {
          const id = ++uid, saveV = shadow.get(e.v), saveA = e.as ? shadow.get(e.as) : undefined;
          const iterCode = e.iter.k === 'range' && !e.iter.by
            ? 'const $ca' + id + ' = ' + ex(e.iter.a, L) + ', $cb' + id + ' = ' + ex(e.iter.b, L) + '; if (typeof $ca' + id + ' !== "number" || typeof $cb' + id + ' !== "number") rng(' + L + ', $ca' + id + ', $cb' + id + '); for (let $ci' + id + ' = $ca' + id + '; ' + '$ci' + id + ' < $cb' + id + '; ++$ci' + id + ') { const $cv' + id + ' = $ci' + id + '; const $cx' + id + ' = Math.round($ci' + id + ' - $ca' + id + ');'
            : 'const $cs' + id + ' = items(' + L + ', ' + ex(e.iter, L) + '); for (let $ci' + id + ' = 0; $ci' + id + ' < $cs' + id + '.length; ++$ci' + id + ') { const $cv' + id + ' = $cs' + id + '[$ci' + id + ']; const $cx' + id + ' = $ci' + id + ';';
          shadow.set(e.v, '$cv' + id);
          if (e.as) shadow.set(e.as, '$cx' + id);
          const condCode = e.cond ? 'if (' + ex(e.cond, L) + ') ' : '';
          const valCode = ex(e.e, L);
          if (saveV === undefined) shadow.delete(e.v); else shadow.set(e.v, saveV);
          if (e.as) { if (saveA === undefined) shadow.delete(e.as); else shadow.set(e.as, saveA); }
          return '(() => { const $out' + id + ' = []; ' + iterCode + ' if (++R.s > R.m) throw too(R, ' + L + '); ' + condCode + '{ if ($out' + id + '.length >= ' + MAX_LEN + ') throw err(' + L + ', "A list holds ' + MAX_LEN + ' at most"); $out' + id + '.push(' + valCode + '); } } return $out' + id + '; })()';
        }
        case 'lambda': {
          const id = ++uid, ps = /** @type {string[]} */ (e.ps || []), params = e.params || ps.map((/** @type {string} */ name) => ({ name, default: null }));
          const minA = params.filter((/** @type {any} */ p) => !p.default).length;
          const savedShadow = new Map(shadow);
          const savedLocals = new Set(localNames);
          const paramVars = ps.map((p, idx) => { const v = '$lp' + id + '_' + idx; shadow.set(p, v); localNames.add(p); return v; });
          const defCode = params.map((/** @type {any} */ p, /** @type {number} */ idx) => p.default ? 'if (' + paramVars[idx] + ' === U) ' + paramVars[idx] + ' = ' + ex(p.default, L) + ';' : '').filter(Boolean).join(' ');
          const bCode = ex(e.body, L);
          shadow.clear(); for (const [k, v] of savedShadow) shadow.set(k, v);
          localNames.clear(); for (const k of savedLocals) localNames.add(k);
          const meta = '{name:"<lambda>",ps:' + Q(ps) + ',minArity:' + minA + ',async:false}';
          return 'mkFn(function (R, L' + paramVars.map(v => ', ' + v).join('') + ') { if (++R.s > R.m) throw too(R, L); if (++R.d > ' + MAX_DEPTH + ') throw deep(L); R.stack.push({fn:"<lambda>",file:' + Q(fileLabel || '') + ',callLine:L}); try { ' + defCode + ' return ' + bCode + '; } catch (x) { throw capErr(R, x, "<lambda>", ' + Q(fileLabel || '') + ', ' + L + '); } finally { R.stack.pop(); --R.d; } }, ' + meta + ')';
        }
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
          const key = o.env && hasOwn.call(o.env, e.f) ? o.env[e.f] : e.f;
          const fq = Q(key), a = e.args.map((/** @type {any} */ x) => ex(x, L));
          const kwStr = emitKw(e.kw, L);
          const waits = o.waits(key);
          const args = '[' + a.join(', ') + '], ' + kwStr;
          const call = 'callDef(R, ' + L + ', ' + fq + ', ' + args + ')';
          const other = waits ? 'H.resume(R, await ' + call + ')' : call;
          if (localNames.has(e.f)) {
            const lv = V(e.f);
            return '(' + lv + ' !== U ? dc(R, ' + L + ', ' + lv + ', [' + a.join(', ') + '], ' + kwStr + ') : ' + other + ')';
          }
          // (a loop's name is called when it holds a function: for note in notes, with a function note beside it, is common)
          // (and at the top a name may be a variable of the script's, made before this loop)
          if (loops.has(e.f) || o.top) {
            const lv = V(e.f);
            const isF = '(typeof ' + lv + ' === "function" || (typeof ' + lv + ' === "string" && R.N[' + lv + '] !== U))';
            return '(' + isF + ' ? dc(R, ' + L + ', ' + lv + ', ' + args + ') : ' + other + ')';
          }
          if (o.ns && hasOwn.call(o.ns, e.f)) {
            return 'dc(R, ' + L + ', ' + lit(o.ns[e.f]) + ', [' + a.join(', ') + '], ' + kwStr + ')';
          }
          if (!e.kw && !waits) {
            return '((R.N[' + fq + '] === ' + a.length + ' && (R.MIN[' + fq + '] === undefined || ' + a.length + ' >= R.MIN[' + fq + '])) ? R.F[' + fq + '](' + ['R', String(L)].concat(a).join(', ') + ') : callDef(R, ' + L + ', ' + fq + ', [' + a.join(', ') + '], null))';
          }
          return '(' + other + ')';
        }
        case 'dcall': return 'dc(R, ' + L + ', ' + ex(e.f, L) + ', [' + e.args.map((/** @type {any} */ x) => ex(x, L)).join(', ') + '], ' + emitKw(e.kw, L) + ')';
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
      return '(() => { throw err(' + L + ', "What is this?"); })()';
    }
    /** @type {number[]} */ const pipeStack = [];
    /** the names a loop's time round makes, put back as they were before it @param {string[]} lets @param {string} id */
    const resets = (lets, id) => lets.map((n, j) => 'if ($h' + id + '_' + j + ') ' + V(n) + ' = U;').join(' ');
    /** statements @param {any[]} body @returns {string} */
    function sts(body) { return body.map(st).join('\n'); }
    /** @param {any} s @returns {string} */
    function st(s) {
      const L = s.line, step = 'R.l = ' + L + ';' + (fileLabel ? ' R.f = ' + Q(fileLabel) + ';' : '') + ' if (++R.s > R.m) throw too(R, ' + L + ');';
      const E = () => ex(s.e, L);
      switch (s.k) {
        case 'let': return step + (o.again ? '' : ' if (' + V(s.n) + ' !== U) throw err(' + L + ', ' + Q(s.n + ' is already a name: set it without let') + ');') + ' ' + V(s.n) + ' = ' + E() + ';';
        case 'let_list': {
          const id = ++uid;
          const linesOut = [step + ' { const $dl' + id + ' = destrList(' + L + ', ' + E() + ');'];
          s.names.forEach((/** @type {string | null} */ nm, /** @type {number} */ idx) => {
            if (!nm) return;
            if (!o.again) linesOut.push('if (' + V(nm) + ' !== U) throw err(' + L + ', ' + Q(nm + ' is already a name: set it without let') + ');');
            linesOut.push(V(nm) + ' = ' + idx + ' < $dl' + id + '.length ? ($dl' + id + '[' + idx + '] === undefined ? null : $dl' + id + '[' + idx + ']) : null;');
          });
          if (s.rest) {
            if (!o.again) linesOut.push('if (' + V(s.rest) + ' !== U) throw err(' + L + ', ' + Q(s.rest + ' is already a name: set it without let') + ');');
            linesOut.push(V(s.rest) + ' = MORE.slice(' + L + ', $dl' + id + ', ' + s.names.length + ');');
          }
          linesOut.push('}');
          return linesOut.join(' ');
        }
        case 'let_map': {
          const id = ++uid;
          const linesOut = [step + ' { const $dm' + id + ' = destrMap(' + L + ', ' + E() + ');'];
          for (const fd of s.fields) {
            if (!o.again) linesOut.push('if (' + V(fd.name) + ' !== U) throw err(' + L + ', ' + Q(fd.name + ' is already a name: set it without let') + ');');
            linesOut.push(V(fd.name) + ' = part($dm' + id + ', ' + Q(fd.key) + ', ' + L + ');');
          }
          linesOut.push('}');
          return linesOut.join(' ');
        }
        case 'def': {
          // nested def compiled directly inside JS lexical scope -> real closure!
          const id = ++uid, ps = /** @type {string[]} */ (s.ps), params = s.params || ps.map((/** @type {string} */ name) => ({ name, default: null }));
          const minA = params.filter((/** @type {any} */ p) => !p.default).length;
          // Share outer variables via JS closure! Only shadow inner's own params + inner's own locals.
          const innerLocals = collectLocals(s.body);
          for (const p of ps) innerLocals.add(p);
          const savedShadow = new Map(shadow);
          const savedLocals = new Set(localNames);
          const savedNames = new Set(names);
          // Temporarily capture inner locals as fresh shadow names while leaving outer names intact!
          for (const n of innerLocals) { localNames.add(n); shadow.set(n, '$fn' + id + '_' + n); }
          const innerTempsStart = temps.length;
          const defPro = params.map((/** @type {any} */ p) => p.default ? 'if (' + shadow.get(p.name) + ' === U) ' + shadow.get(p.name) + ' = ' + ex(p.default, s.line) + ';' : '').filter(Boolean).join('\n');
          const innerSts = sts(s.body);
          const innerTemps = temps.splice(innerTempsStart);
          const innerLocalDecls = [...innerLocals].filter(n => !ps.includes(n)).map(n => 'let ' + shadow.get(n) + ' = U;').join(' ');
          const innerParamList = ps.map(p => shadow.get(p)).join(', ');
          // Make sure any outer variable touched inside inner stays declared in outer `names`!
          for (const n of [...names]) if (innerLocals.has(n) && !savedNames.has(n)) names.delete(n);
          shadow.clear(); for (const [k, v] of savedShadow) shadow.set(k, v);
          localNames.clear(); for (const k of savedLocals) localNames.add(k);
          const meta = '{name:' + Q(s.f) + ',ps:' + Q(ps) + ',minArity:' + minA + ',async:' + (!!s.cmd) + '}';
          const fnSrc = 'mkFn(' + (s.cmd ? 'async ' : '') + 'function (R, L' + (innerParamList ? ', ' + innerParamList : '') + ') {\n' + innerLocalDecls + (innerTemps.length ? ' let ' + innerTemps.join(', ') + ';' : '') + '\nif (++R.s > R.m) throw too(R, L); if (++R.d > ' + MAX_DEPTH + ') throw deep(L);\nR.stack.push({fn:' + Q(s.f) + ',file:' + Q(fileLabel || '') + ',callLine:L});\ntry {\n' + defPro + '\n' + innerSts + '\nreturn null;\n} catch (x) { throw capErr(R, x, ' + Q(s.f) + ', ' + Q(fileLabel || '') + ', ' + s.line + '); } finally { R.stack.pop(); --R.d; }\n}, ' + meta + ')';
          return step + ' ' + V(s.f) + ' = ' + fnSrc + ';';
        }
        case 'set': return step + ' if (' + V(s.n) + ' === U) throw err(' + L + ', ' + Q('There is no name ' + s.n + '. Make it with let') + '); ' + V(s.n) + ' = ' + E() + ';';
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
          // If the loop body contains any closure, give loop vars and loop-local lets per-iteration JS `let` bindings!
          if (hasClosure(s.body)) {
            const savedShadow = new Map(shadow);
            const perIter = [];
            for (const nm of [name, idx, ...lets]) if (nm != null && !shadow.has(nm)) { shadow.set(nm, '$li' + id + '_' + nm); perIter.push(nm); }
            let iterHead, initVars = '';
            const preC = [step];
            if (s.k === 'repeat') {
              preC.push('const $n' + id + ' = rep(' + L + ', ' + E() + ');');
              iterHead = 'for (let $i' + id + ' = 0; $i' + id + ' < $n' + id + '; ++$i' + id + ') {';
              if (name != null) initVars += ' let ' + shadow.get(name) + ' = $i' + id + ';';
            } else if (s.k === 'for') {
              if (s.e.k === 'range' && !s.e.by) {
                preC.push('const $ra' + id + ' = ' + ex(s.e.a, L) + ', $rb' + id + ' = ' + ex(s.e.b, L) + '; if (typeof $ra' + id + ' !== "number" || typeof $rb' + id + ' !== "number") rng(' + L + ', $ra' + id + ', $rb' + id + ');');
                iterHead = 'for (let $i' + id + ' = $ra' + id + ', $c' + id + ' = 0; ' + '$i' + id + ' < $rb' + id + '; ++$i' + id + ', ++$c' + id + ') {';
                initVars += ' let ' + shadow.get(name) + ' = $i' + id + ';';
                if (idx != null) initVars += ' let ' + shadow.get(idx) + ' = $c' + id + ';';
              } else {
                preC.push('const $x' + id + ' = items(' + L + ', ' + E() + ');');
                iterHead = 'for (let $i' + id + ' = 0; $i' + id + ' < $x' + id + '.length; ++$i' + id + ') {';
                initVars += ' let ' + shadow.get(name) + ' = $x' + id + '[$i' + id + '];';
                if (idx != null) initVars += ' let ' + shadow.get(idx) + ' = $i' + id + ';';
              }
            } else {
              iterHead = 'for (;;) { if (!(' + E() + ')) break; if (++R.s > R.m) throw too(R, ' + L + ');';
            }
            for (const nm of lets) if (nm !== name && nm !== idx) initVars += ' let ' + shadow.get(nm) + ' = U;';
            if (s.k !== 'while') iterHead += step;
            const bodySrc = sts(s.body);
            shadow.clear(); for (const [k, v] of savedShadow) shadow.set(k, v);
            return '{ ' + preC.join(' ') + '\n' + iterHead + initVars + '\n' + bodySrc + '\n} }';
          }
          const pre = [step], post = [];
          for (const [j, x] of [name, idx].entries()) if (x != null) { pre.push('const $s' + id + '_' + j + ' = ' + V(x) + ';'); post.push(V(x) + ' = $s' + id + '_' + j + ';'); }
          lets.forEach((n, j) => pre.push('const $h' + id + '_' + j + ' = ' + V(n) + ' === U;'));
          let head, set = '';
          if (s.k === 'repeat') { pre.push('const $n' + id + ' = rep(' + L + ', ' + E() + ');'); head = 'for (let $i' + id + ' = 0; $i' + id + ' < $n' + id + '; ++$i' + id + ') {'; if (name != null) set = V(name) + ' = $i' + id + ';'; }
          else if (s.k === 'for' && s.e.k === 'range' && !s.e.by) {
            pre.push('const $ra' + id + ' = ' + ex(s.e.a, L) + ', $rb' + id + ' = ' + ex(s.e.b, L) + '; if (typeof $ra' + id + ' !== "number" || typeof $rb' + id + ' !== "number") rng(' + L + ', $ra' + id + ', $rb' + id + ');');
            head = 'for (let $i' + id + ' = $ra' + id + ', $c' + id + ' = 0; ' + '$i' + id + ' < $rb' + id + '; ++$i' + id + ', ++$c' + id + ') {';
            set = V(name) + ' = $i' + id + ';' + (idx != null ? ' ' + V(idx) + ' = $c' + id + ';' : '');
          }
          else if (s.k === 'for') { pre.push('const $x' + id + ' = items(' + L + ', ' + E() + ');'); head = 'for (let $i' + id + ' = 0; $i' + id + ' < $x' + id + '.length; ++$i' + id + ') {'; set = V(name) + ' = $x' + id + '[$i' + id + '];' + (idx != null ? ' ' + V(idx) + ' = $i' + id + ';' : ''); }
          else head = 'for (;;) { if (!(' + E() + ')) break; if (++R.s > R.m) throw too(R, ' + L + ');';
          if (s.k !== 'while') head += step;
          const loopSrc = head + ' ' + resets(lets, String(id)) + ' ' + set + '\n' + sts(s.body) + '\n}';
          // (at the top, a run that fails inside leaves no name of a time round behind it: the console keeps the rest)
          if (o.top && lets.length) return '{ ' + pre.join(' ') + '\ntry {\n' + loopSrc + '\n' + post.join(' ') + '\n} finally { ' + resets(lets, String(id)) + ' } }';
          return '{ ' + pre.join(' ') + '\n' + loopSrc + '\n' + post.join(' ') + ' ' + resets(lets, String(id)) + ' }';
        }
        case 'expect': {
          // (its parts as functions: the judge says when each is worked out)
          const wait = !!s.act || (s.cs || []).some((/** @type {string} */ g) => o.waits(o.env && hasOwn.call(o.env, g) ? o.env[g] : g));
          const arrow = wait ? 'async () => ' : '() => ', parts = s.xs.map((/** @type {any} */ x) => arrow + ex(x, L));
          if (s.act) parts.unshift('async () => {' + st(s.act) + ' return null; }');
          const what = 'K[' + (K.push(s) - 1) + ']';
          const args = '(R, ' + L + ', ' + what + ', [' + parts.join(', ') + '])';
          return step + (wait ? ' H.resume(R, await expectWaits' + args + ');' : ' expect' + args + ';');
        }
        case 'cmd': {
          const t = T();
          return step + ' cmd0(R, ' + L + ', ' + Q(s.id) + '); if ((' + t + ' = cmd1(R, ' + L + ', ' + Q(s.id) + ', {' + Object.keys(s.args).map(k => Q(k) + ': ' + ex(s.args[k], L)).join(', ') + '})) !== undefined) H.resume(R, await ' + t + ');';
        }
      }
      return '';
    }
    const defPrologue = !o.top && o.params ? o.params.map((/** @type {any} */ p) => p.default ? 'if (v_' + p.name + ' === U) v_' + p.name + ' = ' + ex(p.default, 0) + ';' : '').filter(Boolean).join('\n') : '';
    let inner = (defPrologue ? defPrologue + '\n' : '') + sts(body);
    const locals = [...names].filter(n => !o.ps.includes(n));
    const decl = (o.top ? locals.map(n => 'let v_' + n + ' = M.has(' + Q(n) + ') ? M.get(' + Q(n) + ') : U;') : locals.map(n => 'let v_' + n + ' = U;')).join('\n')
      + (temps.length ? '\nlet ' + temps.join(', ') + ';' : '');
    if (o.top) inner = 'try {\n' + inner + '\n} finally {\n' + locals.map(n => 'if (v_' + n + ' === U) M.delete(' + Q(n) + '); else M.set(' + Q(n) + ', v_' + n + ');').join('\n') + '\n}';
    else inner = 'if (++R.s > R.m) throw too(R, L); if (++R.d > ' + MAX_DEPTH + ') throw deep(L);\nR.stack.push({fn:' + Q(fnName) + ',file:' + Q(fileLabel || '') + ',callLine:L});\ntry {\n' + inner + '\nreturn null;\n} catch (x) { capErr(R, x, ' + Q(fnName) + ', ' + Q(fileLabel || '') + ', R.l); ' + (o.lib ? 'throw wrap(R, x, ' + Q(o.lib) + ', L);' : 'throw x;') + ' } finally { R.stack.pop(); --R.d; }';
    const head = '"use strict";\nconst { U, part, copy, show, cap, NUMS, MORE, err, mkFn, capErr, rng, fstr, spreadList, spreadMap, destrList, destrMap, nn, callDef, dc, arrOp, too, neg, eq, add, sub, mul, div, mod, lt, le, gt, ge, n1, n2, nN, lenRead, read, say, rep, items, at, place, bad, deep, wrap, cmd0, cmd1, expect, expectWaits } = H;\n';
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
  /** lightweight linked scope for top-level closures / lambdas @param {any} map @param {any} [parent] */
  const mkScope = (map, parent = null) => ({
    map, parent,
    has(/** @type {string} */ k) { return map.has(k) || (parent ? parent.has(k) : false); },
    get(/** @type {string} */ k) { return map.has(k) ? map.get(k) : parent ? parent.get(k) : undefined; },
    set(/** @type {string} */ k, /** @type {any} */ val) { map.set(k, val); },
    assign(/** @type {string} */ k, /** @type {any} */ val) {
      if (map.has(k)) { map.set(k, val); return true; }
      return parent ? parent.assign(k, val) : false;
    },
  });
  /**
   * @param {any[]} body
   * @param {{ R: any, wf: (f: string) => boolean, again: boolean, sig: string, rootNs?: Record<string, any> | null }} X
   * @returns {any} vars => undefined, or a promise of it (marked w)
   */
  function closures(body, X) {
    const R = X.R, waitsAny = (/** @type {string[] | null} */ cs) => !!cs && cs.some(X.wf);
    const hasVar = (/** @type {any} */ v, /** @type {string} */ n) => v.has(n);
    const getVar = (/** @type {any} */ v, /** @type {string} */ n) => v.get(n);
    const setVar = (/** @type {any} */ v, /** @type {string} */ n, /** @type {any} */ val) => { v.set(n, val); };
    const updVar = (/** @type {any} */ v, /** @type {string} */ n, /** @type {any} */ val) => {
      if (typeof v.assign === 'function') return v.assign(n, val);
      if (!v.has(n)) return false;
      v.set(n, val); return true;
    };
    const isRet = (/** @type {any} */ x) => x && x.__spl_ret;
    /** @param {any} e @param {number} L @returns {any} */
    function cx(e, L) {
      L=e.line || L;
      const w = waitsAny(e.cs);
      /** many values, then what they make @param {any[]} F @param {(a: any[]) => any} f */
      const all = (F, f) => !w ? (/** @type {any} */ v) => f(F.map(x => x(v))) : mark(async (/** @type {any} */ v) => { const a = []; for (const x of F) a.push(x.w ? resume(R, await x(v)) : x(v)); return f(a); });
      switch (e.k) {
        case 'lit': { const val = e.v; return () => val; }
        case 'pipe_ref': return () => R.pipeVals[R.pipeVals.length - 1];
        case 'pipe_bind': {
          const A = cx(e.a, L), B = cx(e.body, L);
          if (!w) return (/** @type {any} */ v) => { R.pipeVals.push(A(v)); try { return B(v); } finally { R.pipeVals.pop(); } };
          return mark(async (/** @type {any} */ v) => { R.pipeVals.push(A.w ? resume(R, await A(v)) : A(v)); try { return B.w ? resume(R, await B(v)) : B(v); } finally { R.pipeVals.pop(); } });
        }
        case 'var': { const n = e.n; return (/** @type {any} */ v) => { const x = getVar(v, n); if (x === undefined && !hasVar(v, n)) return H.nn(R, L, n); return x; }; }
        case 'fstr': return all(e.parts.map((/** @type {any} */ x) => cx(x, L)), a => H.fstr(L, a));
        case 'range': return all([cx(e.a, L), cx(e.b, L)].concat(e.by ? [cx(e.by, L)] : []), a => H.rng(L, a[0], a[1], a[2]));
        case 'neg': return all([cx(e.a, L)], a => H.neg(L, a[0]));
        case 'not': return all([cx(e.a, L)], a => !a[0]);
        case 'list': {
          const hasSp = e.items.some((/** @type {any} */ x) => x.k === 'spread');
          if (hasSp) {
            const flags = e.items.map((/** @type {any} */ x) => x.k === 'spread');
            return all(e.items.map((/** @type {any} */ x) => cx(x.k === 'spread' ? x.e : x, L)), a => H.spreadList(L, a.map((v, i) => ({ sp: flags[i], v }))));
          }
          return all(e.items.map((/** @type {any} */ x) => cx(x, L)), a => { work(L, a.length); return a; });
        }
        case 'map': {
          const hasSp = e.kv.some((/** @type {any} */ kv) => kv.spread);
          if (hasSp) {
            return all(e.kv.map((/** @type {any} */ kv) => cx(kv.spread ? kv.e : kv[1], L)), a => R.mapAt(L, H.spreadMap(L, e.kv.map((/** @type {any} */ kv, /** @type {number} */ i) => kv.spread ? { sp: 1, v: a[i] } : { sp: 0, k: kv[0], v: a[i] }))));
          }
          return all(e.kv.map((/** @type {any} */ kv) => cx(kv[1], L)), a => { /** @type {Record<string, any>} */ const o = {}; work(L, a.length); e.kv.forEach((/** @type {any} */ kv, /** @type {number} */ i) => { o[kv[0]] = a[i]; }); return R.mapAt(L,o); });
        }
        case 'comp': {
          const I = cx(e.iter, L), E = cx(e.e, L), C = e.cond ? cx(e.cond, L) : null;
          return (/** @type {any} */ v) => {
            const xs = H.items(L, I(v));
            const out = [];
            for (let i = 0; i < xs.length; ++i) {
              if (++R.s > R.m) throw H.too(R, L);
              const sc = mkScope(new Map(), v);
              sc.set(e.v, xs[i]); if (e.as) sc.set(e.as, i);
              if (!C || C(sc)) {
                if (out.length >= MAX_LEN) throw spErr(L, 'A list holds ' + MAX_LEN + ' at most');
                out.push(E(sc));
              }
            }
            return out;
          };
        }
        case 'lambda': {
          const ps = e.ps || [], params = e.params || ps.map((/** @type {string} */ name) => ({ name, default: null }));
          const minA = params.filter((/** @type {any} */ p) => !p.default).length;
          const B = cx(e.body, L);
          const D = params.map((/** @type {any} */ p) => p.default ? cx(p.default, L) : null);
          return (/** @type {any} */ v) => mkFn((/** @type {any} */ _R, /** @type {number} */ cL, /** @type {any[]} */ ...args) => {
            if (++R.s > R.m) throw H.too(R, cL);
            if (++R.d > MAX_DEPTH) throw H.deep(cL);
            R.stack.push({ fn: '<lambda>', file: R.file || '<script>', callLine: cL });
            try {
              const sc = mkScope(new Map(), v);
              for (let i = 0; i < ps.length; ++i) sc.set(ps[i], args[i] === U || args[i] === undefined ? (D[i] ? D[i](sc) : null) : args[i]);
              return B(sc);
            } catch (x) { throw capErr(R, x, '<lambda>', R.file || '<script>', L); }
            finally { R.stack.pop(); --R.d; }
          }, { name: '<lambda>', ps, minArity: minA, async: false });
        }
        case 'read': case 'get': {
          const P = e.path.map((/** @type {any} */ s) => typeof s === 'string' ? s : cx(s, L)), base = e.k === 'get' ? cx(e.a, L) : () => H.read(R, !!e.here), fin = e.k === 'read' ? copy : (/** @type {any} */ x) => x;
          if (!w) return (/** @type {any} */ v) => {
            let x = base(v);
            for (const s of P) { x = part(x, typeof s === 'string' ? s : s(v), L); if (x == null) return null; }
            return fin(x);
          };
          return mark(async (/** @type {any} */ v) => {
            let x = base.w ? resume(R, await base(v)) : base(v);
            for (const s of P) { x = part(x, typeof s === 'string' ? s : s.w ? resume(R, await s(v)) : s(v), L); if (x == null) return null; }
            return fin(x);
          });
        }
        case 'fn': {
          const f = e.f;
          return all(e.args.map((/** @type {any} */ x) => cx(x, L)), f in NUMS ? a => H.nN(L, f, a) : a => MORE[f](L, ...a));
        }
        case 'call': {
          const f = e.f, F = e.args.map((/** @type {any} */ x) => cx(x, L)), wt = X.wf(f);
          const kwF = e.kw ? e.kw.map((/** @type {[string, any]} */ kv) => [kv[0], cx(kv[1], L)]) : null;
          if (!w) return (/** @type {any} */ v) => {
            const a = F.map((/** @type {any} */ x) => x(v));
            const kw = kwF ? kwF.map((/** @type {[string, any]} */ [kn, kf]) => [kn, kf(v)]) : null;
            if (hasVar(v, f)) return H.dc(R, L, getVar(v, f), a, kw);
            return H.callDef(R, L, f, a, kw);
          };
          return mark(async (/** @type {any} */ v) => {
            const a = []; for (const x of F) a.push(x.w ? resume(R, await x(v)) : x(v));
            const kw = kwF ? resume(R, await Promise.all(kwF.map(async (/** @type {[string, any]} */ [kn, kf]) => [kn, kf.w ? resume(R, await kf(v)) : kf(v)]))) : null;
            if (hasVar(v, f)) return H.dc(R, L, getVar(v, f), a, kw);
            const r = H.callDef(R, L, f, a, kw);
            return wt && r && typeof r.then === 'function' ? await r : r;
          });
        }
        case 'dcall': {
          const kwF = e.kw ? e.kw.map((/** @type {[string, any]} */ kv) => [kv[0], cx(kv[1], L)]) : null;
          if (!kwF) return all([cx(e.f, L)].concat(e.args.map((/** @type {any} */ x) => cx(x, L))), a => H.dc(R, L, a[0], a.slice(1), null));
          const allF = [cx(e.f, L)].concat(e.args.map((/** @type {any} */ x) => cx(x, L)), kwF.map((/** @type {[string, any]} */ kv) => kv[1]));
          return all(allF, a => {
            const posEnd = 1 + e.args.length;
            const kw = kwF.map((/** @type {[string, any]} */ kv, /** @type {number} */ i) => [kv[0], a[posEnd + i]]);
            return H.dc(R, L, a[0], a.slice(1, posEnd), kw);
          });
        }
        case 'arrop': return all([cx(e.xs, L), cx(e.fn, L)], a => H.arrOp(R, L, e.f, a[0], a[1]));
        case 'tern': {
          const C = cx(e.e, L), Y = cx(e.y, L), N = cx(e.n, L);
          if (!w) return (/** @type {any} */ v) => C(v) ? Y(v) : N(v);
          return mark(async (/** @type {any} */ v) => (C.w ? resume(R, await C(v)) : C(v)) ? (Y.w ? resume(R, await Y(v)) : Y(v)) : (N.w ? resume(R, await N(v)) : N(v)));
        }
        case 'bin': {
          const A = cx(e.a, L), B = cx(e.b, L), o = e.o;
          if (o === '??') return w ? mark(async (/** @type {any} */ v) => { const x = A.w ? resume(R, await A(v)) : A(v); return x != null ? x : (B.w ? resume(R, await B(v)) : B(v)); }) : (/** @type {any} */ v) => { const x = A(v); return x != null ? x : B(v); };
          if (o === 'and') return w ? mark(async (/** @type {any} */ v) => !!(A.w ? resume(R, await A(v)) : A(v)) && !!(B.w ? resume(R, await B(v)) : B(v))) : (/** @type {any} */ v) => !!A(v) && !!B(v);
          if (o === 'or') return w ? mark(async (/** @type {any} */ v) => !!(A.w ? resume(R, await A(v)) : A(v)) || !!(B.w ? resume(R, await B(v)) : B(v))) : (/** @type {any} */ v) => !!A(v) || !!B(v);
          const g = o === '==' ? (/** @type {any} */ a, /** @type {any} */ b) => H.eq(a, b) : o === '!=' ? (/** @type {any} */ a, /** @type {any} */ b) => !H.eq(a, b) : (/** @type {any} */ a, /** @type {any} */ b) => H[OPS[o]](L, a, b);
          return all([A, B], a => g(a[0], a[1]));
        }
      }
      return () => { throw spErr(L, 'What is this?'); };
    }
    /** @param {any} s @returns {any} */
    function st(s) {
      const L = s.line, w = s.cmd || waitsAny(s.cs), E = s.e ? cx(s.e, L) : null;
      /** a value, then what is done with it @param {any} F @param {(v: any, x: any) => any} f */
      const then = (F, f) => (!w && !F?.w) ? (/** @type {any} */ v) => f(v, F(v)) : mark(async (/** @type {any} */ v) => f(v, F.w ? resume(R, await F(v)) : F(v)));
      switch (s.k) {
        case 'let': { const n = s.n, un = n + ' is already a name: set it without let';
          return then(E, (v, x) => { if (!X.again && (typeof v.map?.has === 'function' ? v.map.has(n) : v.has(n))) throw spErr(L, un); setVar(v, n, x); }); }
        case 'let_list': return then(E, (v, x) => {
          const arr = H.destrList(L, x);
          s.names.forEach((/** @type {string | null} */ nm, /** @type {number} */ i) => {
            if (!nm) return;
            if (!X.again && (typeof v.map?.has === 'function' ? v.map.has(nm) : v.has(nm))) throw spErr(L, nm + ' is already a name: set it without let');
            setVar(v, nm, i < arr.length ? (arr[i] === undefined ? null : arr[i]) : null);
          });
          if (s.rest) {
            if (!X.again && (typeof v.map?.has === 'function' ? v.map.has(s.rest) : v.has(s.rest))) throw spErr(L, s.rest + ' is already a name: set it without let');
            setVar(v, s.rest, MORE.slice(L, arr, s.names.length));
          }
        });
        case 'let_map': return then(E, (v, x) => {
          const mp = H.destrMap(L, x);
          for (const fd of s.fields) {
            if (!X.again && (typeof v.map?.has === 'function' ? v.map.has(fd.name) : v.has(fd.name))) throw spErr(L, fd.name + ' is already a name: set it without let');
            setVar(v, fd.name, part(mp, fd.key, L));
          }
        });
        case 'def': {
          const ps = s.ps, params = s.params || ps.map((/** @type {string} */ name) => ({ name, default: null }));
          const minA = params.filter((/** @type {any} */ p) => !p.default).length;
          const B = closures(s.body, X);
          const D = params.map((/** @type {any} */ p) => p.default ? cx(p.default, L) : null);
          return (/** @type {any} */ v) => {
            const fn = mkFn((/** @type {any} */ _R, /** @type {number} */ cL, /** @type {any[]} */ ...args) => {
              if (++R.s > R.m) throw H.too(R, cL);
              if (++R.d > MAX_DEPTH) throw H.deep(cL);
              R.stack.push({ fn: s.f, file: R.file || '<script>', callLine: cL });
              const sc = mkScope(new Map(), v);
              for (let i = 0; i < ps.length; ++i) sc.set(ps[i], args[i] === U || args[i] === undefined ? (D[i] ? D[i](sc) : null) : args[i]);
              const done = (/** @type {any} */ res) => isRet(res) ? res.v : null;
              try {
                const r = B(sc);
                if (r && typeof r.then === 'function') return r.then(done, (/** @type {any} */ x) => { throw capErr(R, x, s.f, R.file || '<script>', L); }).finally(() => { R.stack.pop(); --R.d; });
                R.stack.pop(); --R.d;
                return done(r);
              } catch (x) { R.stack.pop(); --R.d; throw capErr(R, x, s.f, R.file || '<script>', L); }
            }, { name: s.f, ps, minArity: minA, async: !!s.cmd });
            setVar(v, s.f, fn);
          };
        }
        case 'return': return then(E || (() => null), (_v, x) => ({ __spl_ret: true, v: x }));
        case 'set': { const n = s.n, un = 'There is no name ' + n + '. Make it with let';
          return then(E, (v, x) => { if (!updVar(v, n, x)) throw spErr(L, un); }); }
        case 'put': {
          const A = cx(s.a, L), P = s.path.map((/** @type {any} */ g) => typeof g === 'string' ? g : cx(g, L));
          if (!w) return (/** @type {any} */ v) => {
            let o = A(v); const ks = P.map((/** @type {any} */ g) => typeof g === 'string' ? g : g(v));
            const k = ks.pop(); o = H.at(L, o, ks); o[H.place(L, o, k)] = E(v);
          };
          return mark(async (/** @type {any} */ v) => {
            let o = A.w ? resume(R, await A(v)) : A(v); const ks = []; for (const g of P) ks.push(typeof g === 'string' ? g : g.w ? resume(R, await g(v)) : g(v));
            const k = ks.pop(); o = H.at(L, o, ks); o[H.place(L, o, k)] = E.w ? resume(R, await E(v)) : E(v);
          });
        }
        case 'say': return then(E, (_v, x) => { H.say(R, x); });
        case 'fail': return then(E, (_v, x) => { throw H.fail(L, show(x)); });
        case 'expr': return then(E, () => undefined);
        case 'expect': {
          const F = s.xs.map((/** @type {any} */ x) => cx(x, L));
          if (s.act) F.unshift(st(s.act));
          if (!w && !s.act) return (/** @type {any} */ v) => { H.expect(R, L, s, F.map((/** @type {any} */ f) => () => f(v))); };
          return mark(async (/** @type {any} */ v) => { await H.expectWaits(R, L, s, F.map((/** @type {any} */ f) => () => f(v))); });
        }
        case 'if': {
          const Y = closures(s.yes, X), N = closures(s.no, X);
          return then(E, (v, x) => { const b = x ? Y : N; return b(v); });
        }
        case 'cmd': {
          const id = s.id, K = Object.keys(s.args), V = K.map(k => cx(s.args[k], L));
          return mark(async (/** @type {any} */ v) => {
            H.cmd0(R, L, id);
            /** @type {Record<string, any>} */ const a = {}; for (let i = 0; i < K.length; ++i) a[K[i]] = V[i].w ? resume(R, await V[i](v)) : V[i](v);
            const r = H.cmd1(R, L, id, a); if (r !== undefined) await r;
          });
        }
        case 'repeat': case 'for': case 'while': {
          // (the step for the loop's own line is the written loop's)
          const memo = s.$js || (s.$js = new Map()), key = (X.again ? 1 : 0) + '|' + X.sig;
          let f = memo.get(key); if (!f) { f = makeJs([s], { top: true, ps: [], lib: null, ns: X.rootNs || null, again: X.again, waits: X.wf, async: w }); if (memo.size > 8) memo.clear(); memo.set(key, f); }
          const g = f;
          const runLoop = (/** @type {any} */ v) => g(R, v.map instanceof Map ? v.map : v);
          return w ? mark(runLoop) : runLoop;
        }
      }
      return () => undefined;
    }
    // each statement a step (a loop's is its own), in order
    const S = body.map(st), L = body.map(s => s.line), loops = body.map(s => s.k === 'repeat' || s.k === 'for' || s.k === 'while');
    const one = (/** @type {number} */ i) => { if (!loops[i]) { R.l = L[i]; if (++R.s > R.m) throw H.too(R, L[i]); } };
    if (!S.some(f => f.w)) return (/** @type {any} */ v) => { for (let i = 0; i < S.length; ++i) { one(i); const r = S[i](v); if (isRet(r)) return r; } };
    return mark(async (/** @type {any} */ v) => { for (let i = 0; i < S.length; ++i) { one(i); const f = S[i]; const r = f.w ? resume(R, await f(v)) : f(v); if (isRet(r)) return r; } });
  }

  // A block that is compiled as it is read (an effect) may call what a library has, and reading does not wait: so the
  // libraries a script with one names are fetched first, with the ones they use, and kept here by name
  const SOURCES = /** @type {Map<string, string>} */ (new Map());
  const COMPILED = /^\s*effect\s/m; // (a script with none starts at once: what is done next must not come before it)
  const USES = /^\s*use\s+"([^"]+)"/gm;
  async function fetchFor(/** @type {string} */ src, /** @type {SplHost} */ host) {
    if (!host.lib) return;
    const todo = [...src.matchAll(USES)].map(m => m[1]), seen = new Set();
    for (let name; (name = todo.pop()) !== undefined;) {
      if (seen.has(name) || seen.size >= MAX_LIBS) continue; seen.add(name);
      const text = await host.lib(name); if (typeof text !== 'string') continue; // (run says which is missing, at its line)
      if (SOURCES.get(name) !== text) { SOURCES.set(name, text); PARSED.clear(); } // (what was compiled against the last one is stale)
      for (const m of text.matchAll(USES)) todo.push(m[1]);
    }
  }

  /**
   * @param {string | SplProgram} from a script, or one already read (a test: its file's lines, then its own)
   * @param {SplHost} host
   * @param {SplSession} [sess] (THE CONSOLE, spec 54: what lives from one line to the next, its names, functions,
   * libraries and random source; at the top a LET may name a name again)
   * @returns {Promise<SplResult>}
   */
  async function run(from, host, sess) {
    const src = typeof from === 'string' ? from : from.src;
    if (typeof from === 'string' && COMPILED.test(src)) await fetchFor(src, host);
    let pr = typeof from === 'string' ? PARSED.get(src) : from; if (!pr) { pr = parse(src); if (PARSED.size >= 256) PARSED.clear(); PARSED.set(src, pr); }
    const out = /** @type {string[]} */ ([]);
    const file = host.file || '<script>';
    if (!pr.ok) {
      // (what the reader cannot know, the program does: what this command is given, and which command a word is for)
      const what = /^What is ([A-Za-z]\w*)\?$/.exec(pr.error), { bare } = pr;
      const more = bare ? host.has(bare.id) && host.unnamed?.(bare.id, bare.said) : what && host.meant?.([what[1]]);
      if (more) pr = { ...pr, error: bare ? more : pr.error + ' The command is ' + more };
    }
    if (!pr.ok) return { ok: false, error: pr.error, line: pr.line, out, cmds: 0, steps: 0, stack: '  at <top> (' + file + ':' + (pr.line || 0) + ')', frames: [{ fn: '<top>', file, line: pr.line || 0 }] };
    /** @type {Record<string, any>} */ const defs = sess ? sess.defs : Object.create(null);
    /** @type {Record<string, any>} */ const libInfo = Object.create(null); // lib -> { env, ns, exports, flatExports, hasExport }
    /** @type {Record<string, any>} */ const rootNs = Object.create(null);
    // the libraries: each one's functions, and the ones it uses (a name the script makes again is the script's)
    /** @type {Set<string>} */ const loading = new Set();
    /** @type {Set<string>} */ const loaded = sess ? sess.loaded : new Set();
    /** @param {string} lib @param {number} line */
    const loadLib = async (lib, line) => {
      if (libInfo[lib]) return libInfo[lib];
      if (loading.has(lib)) return { lib, env: Object.create(null), ns: Object.create(null), nsObj: {}, nsKeys: [], flatMap: Object.create(null), hasExport: false };
      if (Object.keys(libInfo).length >= MAX_LIBS) throw spErr(line, MAX_LIBS + ' libraries at most');
      loading.add(lib);
      let text = host.lib ? host.lib(lib) : null; if (text && typeof text === 'object' && typeof text.then === 'function') text = await text; if (typeof text !== 'string') { const hint = host.libs ? nearby(lib, await host.libs()) : ''; throw spErr(line, 'There is no library ' + lib + (hint ? '. Did you mean ' + hint + '?' : '')); }
      let lp = LIBS.get(text); if (!lp) { lp = parse(text); if (LIBS.size >= 64) LIBS.clear(); LIBS.set(text, lp); }
      if (!lp.ok) throw spErr(line, 'The library ' + lib + ', line ' + lp.line + ': ' + lp.error);
      if ((lp.prog || []).length) throw spErr(line, 'The library ' + lib + ' does more than def and use');
      /** @type {Record<string, string>} */ const libEnv = Object.create(null);
      /** @type {Record<string, any>} */ const libNs = Object.create(null);
      const flatNames = [];
      for (const imp of lp.imports || []) {
        const sub = await loadLib(imp.path, imp.line || line);
        if (imp.alias) {
          libNs[imp.alias] = sub.nsObj;
        } else {
          for (const [fn, key] of Object.entries(sub.flatMap)) {
            libEnv[fn] = key;
            flatNames.push([fn, key]);
          }
        }
      }
      const ownKeys = Object.keys(lp.defs || {});
      for (const f of ownKeys) {
        const key = lib + '::' + f;
        libEnv[f] = key;
        defs[key] = Object.assign({}, lp.defs[f], { lib, origName: f, env: libEnv, ns: libNs });
      }
      /** @type {Record<string, string>} */ const flatMap = Object.create(null);
      for (const [fn, key] of flatNames) flatMap[fn] = key;
      for (const f of ownKeys) {
        const d = lp.defs[f];
        if (!lp.hasExport || d.exported) flatMap[f] = lib + '::' + f;
      }
      // Namespace object entries are populated as closures once R.F is wired!
      const nsKeys = ownKeys.filter(f => lp.hasExport ? !!lp.defs[f].exported : !f.startsWith('_'));
      /** @type {Record<string, any>} */ const nsObj = {};
      const info = { lib, env: libEnv, ns: libNs, nsObj, nsKeys, flatMap, hasExport: !!lp.hasExport };
      libInfo[lib] = info;
      loaded.add(lib);
      loading.delete(lib);
      return info;
    };
    // (the host's own functions, a test's sound() among them: anything the script or a library makes has the name first)
    for (const [f, d] of Object.entries(host.natives || {}))
      defs[f] = { k: 'def', f, ps: d.params.map((/** @type {any} */ p) => p.name), params: d.params, body: [], cs: null, cmd: !!d.waits, native: d.run };
    try {
      for (const imp of pr.imports || []) {
        const info = await loadLib(imp.path, imp.line || 0);
        if (imp.alias) {
          rootNs[imp.alias] = info.nsObj;
        } else {
          for (const [fn, key] of Object.entries(info.flatMap)) {
            defs[fn] = defs[key];
          }
        }
      }
    } catch (e) { const x = /** @type {any} */ (e); return { ok: false, error: x.message, line: x.line || 1, out, cmds: 0, steps: 0, stack: '  at <top> (' + file + ':' + (x.line || 1) + ')', frames: [{ fn: '<top>', file, line: x.line || 1 }] }; }
    Object.assign(defs, pr.defs);
    RNG.s = sess ? sess.rng : 88;
    // the defs the run can reach (from the top's calls, through theirs, plus all aliased namespace exports), and which of them may wait
    const prog = pr.prog || [];
    /** @type {string[]} */ const reach = []; /** @type {Record<string, boolean>} */ const seen = Object.create(null);
    const visitOne = (/** @type {string} */ g) => { if (!seen[g] && defs[g]) { seen[g] = true; reach.push(g); } };
    /** @param {string[] | null} cs @param {Record<string, string> | null} [env] */
    const visit = (cs, env) => {
      if (!cs) return;
      for (const g of cs) {
        if (g === '*') { for (const h of Object.keys(defs)) visitOne(h); }
        // (&f: its name given as a value, to be called by whoever it is given to)
        else if (g[0] === '&') { const f = g.slice(1); visitOne(env && hasOwn.call(env, f) ? env[f] : f); }
        else { const key = env && hasOwn.call(env, g) ? env[g] : g; visitOne(key); }
      }
    };
    for (const info of Object.values(libInfo)) for (const f of info.nsKeys) visitOne(info.lib + '::' + f);
    for (const s of prog) visit(s.cs);
    for (const f of Object.keys(pr.defs || {})) visitOne(f);
    for (let i = 0; i < reach.length; ++i) { const d = defs[reach[i]]; visit(d.cs, d.env); }
    /** @type {Record<string, boolean>} */ const waits = Object.create(null);
    for (let changed = true; changed;) {
      changed = false;
      for (const f of reach) if (!waits[f]) {
        const d = defs[f];
        if (d.cmd || (d.cs && d.cs.some((/** @type {string} */ g) => { const k = d.env && hasOwn.call(d.env, g) ? d.env[g] : g; return waits[k]; }))) { waits[f] = true; changed = true; }
      }
    }
    const wf = (/** @type {string} */ f) => !!waits[f];
    // the run: its steps (R.s, to R.m: a program's bound, or a typed line's), commands, depth, output, call stack, and function table
    /** @type {any} */ const R = { l: 0, f: file, file, stack: [], pipeVals: [], s: 0, m: host.steps || (sess ? MAX_STEPS_LIVE : MAX_STEPS), c: 0, d: 0, out, h: host, defs, F: Object.create(null), N: Object.create(null), MIN: Object.create(null), W: waits };
    // Both execution paths keep preview source locations outside SPL values.
    const origins=sess?.origins;
    R.mapAt=(/** @type {number} */ line, /** @type {object} */ value)=>{
      origins?.set(value,line);
      return value;
    };
    for (const f of reach) {
      const d = defs[f];
      const ps = d.ps || [];
      const minArity = d.params ? d.params.filter((/** @type {any} */ p) => !p.default).length : ps.length;
      R.N[f] = ps.length;
      R.MIN[f] = minArity;
      if (d.native) { R.F[f] = d.native; continue; }
      R.F[f] = (/** @type {any[]} */ ...a) => {
        host.touch?.(d.lib ? d.lib + '::' + d.origName : f); // (the first call of a run is told: what a test touches)
        const sig = (d.lib || '') + '|' + (origins ? 1 : 0) + '|' + (waits[f] ? 1 : 0) + (d.cs || []).map((/** @type {string} */ g) => { const k = d.env && hasOwn.call(d.env, g) ? d.env[g] : g; return waits[k] ? 1 : 0; }).join('');
        const memo = !d.lib && Object.keys(rootNs).length ? null : (d.body.$js || (d.body.$js = new Map()));
        let fn = memo ? memo.get(sig) : null;
        if (!fn) {
          const fnFile = d.lib ? 'libraries/' + d.lib + '.spl' : file;
          fn = makeJs(d.body, { top: false, ps, params: d.params, fnName: d.origName || dispName(f), file: fnFile, lib: d.lib || null, env: d.env || null, ns: d.ns || (d.lib ? null : rootNs), again: false, origins: !!origins, waits: wf, async: !!waits[f] });
          if (memo) memo.set(sig, fn);
        }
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
    // Populate namespace map objects with real callable closures bound to R.F[lib::fn]
    for (const info of Object.values(libInfo)) {
      for (const f of info.nsKeys) {
        const key = info.lib + '::' + f, d = defs[key];
        const minArity = R.MIN[key] ?? d.ps.length;
        info.nsObj[f] = mkFn((/** @type {any} */ _R, /** @type {number} */ cL, /** @type {any[]} */ ...args) => R.F[key](_R, cL, ...args), {
          name: info.lib + '.' + f, ps: d.ps, minArity, async: !!waits[key],
        });
      }
    }
    const top = sess ? sess.vars : new Map();
    for (const [alias, nsObj] of Object.entries(rootNs)) top.set(alias, nsObj);
    const before = METER; METER = R; // (a script may run another: a test, a card)
    try {
      const main = closures(prog, { R, wf, again: !!sess && !sess.strict, sig: reach.map(f => (waits[f] ? 'w' : 's') + f).join(','), rootNs });
      if (main.w) await main(top); else main(top);
    } catch (e) {
      const x = /** @type {any} */ (e); if (sess) sess.rng = RNG.s;
      if (x instanceof RangeError) return { ok: false, error: 'Functions call each other without an end', line: R.l, out, cmds: R.c, steps: R.s, stack: fmtStack([{ fn: '<top>', file, line: R.l }]), frames: [{ fn: '<top>', file, line: R.l }] };
      capErr(R, x, '<top>', file, x.line || R.l);
      const line = x.line || R.l;
      const error = x.explicit ? x.message : explain(src, line, x.message, Object.keys(defs), sess ? [...sess.vars.keys()] : []);
      const frames = x.splFrames || [{ fn: '<top>', file, line }];
      return { ok: false, error, line, out, cmds: R.c, steps: R.s, stack: fmtStack(frames), frames, expect: x.expect };
    } finally { R.done = true; if (METER === R) METER = before.done ? NOBODY : before; }
    if (sess) sess.rng = RNG.s;
    return { ok: true, out, cmds: R.c, steps: R.s, call: (/** @type {any} */ f, /** @type {any[]} */ a) => {
      const old = METER; METER = R;
      try { return H.dc(R, R.l, f, a, null); } finally { METER = old; }
    } };
  }

  /** a console's session: run(line) keeps what each line made; a test typed in it is run at once, on what it knows
   * @param {SplHost} host */
  const session = host => { /** @type {SplSession} */ const sess = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
    const line = async (/** @type {string} */ src) => {
      const r = await run(src, host, sess);
      return r.ok && window.S88SplTest && parse(src).tests?.length ? window.S88SplTest.typed(src, host, sess, r) : r;
    };
    // the tests typed so far, run again on what the session knows now (all, or those whose names have these words)
    const test = async (/** @type {string} */ words) => window.S88SplTest
      ? window.S88SplTest.again(words, host, sess) : { count: 0, bad: 0, out: [] };
    return { run: line, test, sess: () => sess, names: () => [...sess.vars.keys()], funcs: () => Object.keys(sess.defs) }; };

  // ---------------------------------------------------------------- a note as it is written
  // [step, pitch, length, velocity, {more}]: "C4" or a number, on a kit a pad by name. The length is 1 and the velocity 100
  // where they are left off. (what the song holds, and a script reads, is a map: {s, n, l, v ...})
  const LETTER = /** @type {Record<string, number>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }), PADS = ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN HAT', 'TOM', 'RIM', 'BELL'];
  /** @param {any} w @param {any[] | null} pads the names of the kit's pads, null where it is no kit @param {string} where @returns {number} */
  const pitchOf = (w, pads, where) => {
    if (typeof w === 'number') return w;
    const t = converted(METER.l, 'trim', w);
    if (pads) { work(0, pads.length); const k = [PADS, pads.map(p => converted(METER.l, 'upper', p))].map(l => l.indexOf(converted(METER.l, 'upper', t))).find(i => i >= 0); if (k !== undefined) return k; throw new Error(where + ': no pad called "' + t + '". Use ' + PADS.join(', ') + ' or its number'); }
    const m = /^([A-Ga-g])([#sb]?)(-?\d+)$/.exec(t), n = m ? LETTER[m[1].toUpperCase()] + (m[2] === 'b' ? -1 : m[2] ? 1 : 0) + (number(METER.l, m[3]) + 1) * 12 : -1;
    if (n < 0 || n > 127) throw new Error(where + ': "' + t + '" is not a pitch. Write one like "D2" or "F#3"');
    return n;
  };
  /** the notes a command is given, as maps: only what was said. A map with its pitch as a number is left as it is @param {any[]} notes @param {any[] | null} pads @returns {any[]} */
  const notesOf = (notes, pads) => {
    work(0, notes.length);
    return notes.map((x, i) => {
      const where = 'Note ' + (i + 1), wrong = () => new Error(where + ': write a note as [step, pitch, length, velocity]: ' + (pads ? '[0, "KICK"]' : '[0, "C4", 4]'));
      if (isMap(x) && typeof x.n !== 'string') return x;
      if (isMap(x)) { names(METER.l, x); return { ...x, n: pitchOf(x.n, pads, where) }; }
      if (!isList(x) || x.length > 5) throw wrong();
      const last = x[x.length - 1], more = isMap(last) ? last : {}, a = isMap(last) ? x.slice(0, -1) : x;
      if (isMap(last)) names(METER.l, last);
      if (a.length < 2 || a.length > 4 || !a.every((v, k) => typeof v === 'number' || (k === 1 && typeof v === 'string'))) throw wrong();
      return { s: a[0], n: pitchOf(a[1], pads, where), ...(a.length > 2 ? { l: a[2] } : {}), ...(a.length > 3 ? { v: a[3] } : {}), ...more };
    });
  };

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
      if (c === 'f' && src[i + 1] === '"' && (i === 0 || !/[A-Za-z0-9_]/.test(src[i - 1]))) { const a = i; i += 2; while (i < src.length && src[i] !== '"' && src[i] !== '\n') i += src[i] === '\\' ? 2 : 1; if (src[i] === '"') ++i; k.fill(PAINT.str, a, Math.min(i, src.length)); start = false; continue; }
      if (c === '"') { const a = i++; while (i < src.length && src[i] !== '"' && src[i] !== '\n') i += src[i] === '\\' ? 2 : 1; if (src[i] === '"') ++i; k.fill(PAINT.str, a, Math.min(i, src.length)); start = false; continue; }
      const rest = src.slice(i, i + 64);
      const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(rest);
      if (num) { k.fill(PAINT.num, i, i + num[0].length); i += num[0].length; start = false; continue; }
      const id = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*/.exec(rest);
      if (id) { const w = id[0], n = w.length;
        const tests = start && (w === 'expect' ? !/^\s*=/.test(src.slice(i + n, i + n + 8)) : w === 'test' && /^\s*"/.test(src.slice(i + n, i + n + 8)));
        const kind = KEYWORDS.has(w) || tests ? PAINT.kw : start && BLOCKS[w] ? PAINT.block : start && w.includes('.') ? PAINT.cmd : FUNCS.has(w) && src[i + n] === '(' ? PAINT.fn : 0;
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
      if (!s.block && w === 'test' && t[1]?.t === 'str') {
        stack.push({ kind: w, outer: s });
        s = { ...s, names: s.names.slice(), bindings: new Map(s.bindings) };
        // (what each case gives it: for x in xs, for [a, b] in rows)
        const given = t.slice(2, Math.max(2, t.findIndex(x => x.v === 'in')));
        s.names.push(...given.filter(x => x.t === 'id' && x.v !== 'for').map(x => x.v));
        continue;
      }
      if (!s.block && BLOCKS[w] && (name || t[1]?.t === 'str')) {
        stack.push({ kind: w, outer: s });
        s = root(); s.block = w;
        const vocab = BLOCKS[w].vocabulary?.(t[2]?.v === 'makes');
        if (vocab) { s.names.push(...vocab.names); s.funcs.push(...vocab.funcs); s.words.push(...vocab.words); }
        continue;
      }
      if (w === 'use' && !s.block && t[1]?.t === 'str') {
        s.imports.push(t[1].v);
        if (t[2]?.v === 'as' && t[3]?.t === 'id') s.names.push(t[3].v);
      }
      if (s.block && w.toLowerCase() === 'knob') {
        const knob = s.block === 'mangle' ? String(t[1]?.v || '').toUpperCase().slice(0, 10) : name;
        if (/^[a-z_]\w*$/i.test(knob)) { s.knobs.push(knob); s.names.push(knob); }
        continue;
      }
      if (s.block === 'mangle') {
        if (t[1]?.v === '=') s.names.push(w);
        continue;
      }
      if ((w === 'export' && (t[1]?.v === 'def' || t[1]?.v === 'dsp')) || (w === 'def' && name) || (w === 'dsp' && name && t[2]?.v === '(')) {
        const isExp = w === 'export', off = isExp ? 2 : 1, fnName = t[off]?.t === 'id' ? t[off].v : '';
        if (fnName) {
          s.funcs.push(fnName);
          stack.push({ kind: w, outer: s });
          const ps = t.slice(off + 2).filter((x, i, a) => x.t === 'id' && a[i - 1]?.v !== ':' && a[i - 1]?.v !== '->').map(x => x.v);
          s.parameters[fnName] = ps;
          s = { ...s, local: true, bindings:new Map(), knobs: [], names: ps.slice() };
        }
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
    const word = /^\s*(?:export\s+)?([a-z]+)\b/.exec(line)?.[1] || '';
    return pad + (BLOCKS[word] || /^(repeat|if|else|elif|for|while|def|dsp|oversample|test)$/.test(word) ? '  ' : '');
  }

  // Suggest only an unambiguous single insertion, deletion, substitution or
  // adjacent swap. Preserve the spelling of the declaration in the hint.
  /** @param {string} name @param {Iterable<string>} pool */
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
    const what = /^What is (\S+)\?$/.exec(message);
    if (what && line) {
      const w = what[1].toLowerCase(), hint = OTHERS[w] || nearby(w, KEYWORDS);
      return hint ? 'There is no ' + what[1] + ' in SPL. ' + (OTHERS[w] ? 'It is ' : 'Did you mean ') + hint + (OTHERS[w] ? '' : '?') : message;
    }
    const m = /^There is no (name|function) (\w+)(?:[.:]|$)/.exec(message);
    if (!m || !line) return message;
    if (OTHERS[m[2].toLowerCase()]) return 'There is no ' + m[1] + ' ' + m[2] + '. In SPL it is ' + OTHERS[m[2].toLowerCase()];
    const s = scope(src.split('\n').slice(0, line - 1).join('\n'));
    const hint = nearby(m[2], m[1] === 'function' ? s.funcs.concat(funcs) : [...s.names, ...(s.local ? [] : names)]);
    if (hint && hint.toUpperCase() === m[2].toUpperCase()) return 'There is no ' + m[1] + ' ' + m[2] + ' here. A function sees what it is given: put it in the brackets'; // (it is made outside this function)
    return hint ? 'There is no ' + m[1] + ' ' + m[2] + '. Did you mean ' + hint + '?' : message;
  }
  /** what other languages call it, and SPL's way @type {Record<string, string>} */
  const OTHERS = Object.assign(Object.create(null), {
    print: 'say "text"', println: 'say "text"', echo: 'say "text"', console: 'say "text"', puts: 'say "text"',
    var: 'let x = 1', const: 'let x = 1', local: 'let x = 1', function: 'def name(a, b)', func: 'def name(a, b)', fn: 'def name(a, b)', fun: 'def name(a, b)',
    elseif: 'elif', elsif: 'elif', null: 'none', nil: 'none', undefined: 'none', void: 'none', throw: 'fail "why"', raise: 'fail "why"', error: 'fail "why"',
    import: 'use "library"', require: 'use "library"', include: 'use "library"', assert: 'expect, in a test', loop: 'repeat 4', foreach: 'for x in xs',
    range: '0..n, or a..b by c', format: 'f"text {x}"', call: 'f(x)', append: 'push(xs, x)', length: 'len(xs)', size: 'len(xs)', count: 'len(xs)', int: 'floor(x)', string: 'str(x)', number: 'num(x)', random: 'rand()', reduce: 'a for loop', contains: 'has(xs, x)', indexof: 'index(xs, x)',
  });

  // An open exercise describes what may change, without supplying an answer.
  /** @type {S88SplApi['studyGoal']} */
  function studyGoal(source) {
    const pitch=/^pitch last ([1-9]\d?)$/.exec(source);
    if (pitch) return {kind:'pitch',count:Number(pitch[1])};
    if (source==='time last 1') return {kind:'time'};
    const pad=/^move pad (\d|1[0-5])$/.exec(source);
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
    const keys=allowed[row.id].split(' '), given=window.S88C?.argsIn ? window.S88C.argsIn(row.id,row.args) : row.args;
    if (Object.keys(given).length!==keys.length || !keys.every(k=>{
      const e=given[k];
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
    return {source,cmd:row.id,args:Object.fromEntries(keys.map(k=>[k,given[k].v]))};
  }

  /** @param {any} e */
  function scalarLiteral(e) {
    if (e.k==='lit') return e.v;
    if (e.k==='neg' && e.a.k==='lit' && typeof e.a.v==='number') return -e.a.v;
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
    if (cmd.id !== 'section.transition' || !a?.section?.here || a.section.path.join('.') !== 'section' ||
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
    return (d.about ? '# @about '+d.about+'\n' : '')+'section.transition section=here.section mode='+JSON.stringify(d.name)+' steps=[\n'+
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
  // A Loss Studio panel is data (ui/loss/NAME.json: title, about, panel); Script shows it as its let panel
  /** @param {{ title: string, about: string, panel: any[] }} d */
  function lossScript(d) { return '# @title '+d.title+'\n# @about '+d.about+'\nlet panel = '+literalText(d.panel)+'\n'; }

  /** The check of a command's name and its arguments' names as a script is typed (parse's second argument): nothing is run
   * and no song is read. argsOf: a command's arguments, or null for one there is not; all: every command's name
   * @param {(id: string) => string[] | null} argsOf @param {() => string[]} all @returns {SplCommandCheck} */
  const commandCheck = (argsOf, all) => (id, keys) => {
    const allowed = argsOf(id);
    if (!allowed) { const hint = nearby(id, all()); return hint ? 'Did you mean ' + hint + '?' : 'No command ' + id; }
    const key = keys.find(k => !allowed.includes(k)); if (!key) return undefined;
    const hint = nearby(key, allowed);
    return hint ? 'Try ' + hint + '= instead of ' + key + '= on ' + id : id + ' takes no ' + key + (allowed.length ? '. Use ' + allowed.join(', ') : '');
  };
  /** a function's value called, by a function the host adds @param {any} R @param {number} line @param {any} f @param {any[]} args */
  const callValue = (R, line, f, args) => H.dc(R, line, f, args, null);
  /** Share the current run's metered operations with the EXPECT judge. @param {SplJudge} j */
  function judge(j) {
    JUDGE.now = j;
    return {
      work, checkDepth, said, eq: H.eq,
      order: (/** @type {string} */ op, /** @type {any} */ a, /** @type {any} */ b) => H[OPS[op]](METER.l, a, b),
      lower: (/** @type {string} */ s) => converted(METER.l, 'lower', s),
      names: (/** @type {any} */ x) => names(METER.l, x),
      number: (/** @type {any} */ x) => number(METER.l, x),
      has: (/** @type {any} */ xs, /** @type {any} */ x) => MORE.has(METER.l, xs, x),
      join: (/** @type {any[]} */ xs, /** @type {string} */ sep) => MORE.join(METER.l, xs, sep),
    };
  }

  window.S88Spl = { source: (/** @type {string} */ name) => SOURCES.get(name) ?? null, callValue, notesOf, pitchOf, commandCheck, controlNumber, literalText, lossScript, transitionScript, knobUnits, knobValue, scope, nextIndent, nearby, metadata, studyAction, studyGoal, MAX_STEPS, MAX_STEPS_LIVE, MAX_CMDS, MAX_LOOP, MAX_LEN, MAX_DEPTH, FUNCS: [...FUNCS].sort(), KEYWORDS: [...KEYWORDS], parse, transition, transitionIssue, ir: parse, numeric, run, show, copy, given, session, paint, judge, block: (/** @type {string} */ word, /** @type {any} */ reader) => { BLOCKS[word] = reader; }, NUMS: Object.keys(NUMS) };
  if (window.S88Ops) window.S88Ops._spl = window.S88Spl;
})();
