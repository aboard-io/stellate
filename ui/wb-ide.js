// STELLATE 88 — Smalltalk System Browser IDE Engine (window.S88Ide)
// Pure analysis, syntax highlighting, caret help, autocomplete & visual previews.
(function (root) {
'use strict';

const KW_DOCS = {
  let:      { sig: 'let name = expr', desc: 'Declare a local variable in the current block scope.', ex: 'let x = 42' },
  def:      { sig: 'def name(a, b) ... end', desc: 'Define a function. Last expression or return value is returned.', ex: 'def add(a, b)\n  return a + b\nend' },
  return:   { sig: 'return expr', desc: 'Return immediately from the enclosing def.', ex: 'return clamp(v, 0, 127)' },
  end:      { sig: 'end', desc: 'Close def, if, for, while, repeat, or effect block.', ex: 'if x > 0\n  x = x - 1\nend' },
  if:       { sig: 'if cond ... elif ... else ... end', desc: 'Conditional branch. Use elif (never "else if").', ex: 'if n == 0\n  return "rest"\nelif n < 60\n  return "low"\nelse\n  return "high"\nend' },
  elif:     { sig: 'elif cond', desc: 'Else-if branch inside an if block. SPL rejects "else if".', ex: 'elif x == 2' },
  else:     { sig: 'else', desc: 'Fallback branch inside an if block.', ex: 'else\n  return 0\nend' },
  for:      { sig: 'for x in list ... end', desc: 'Iterate over each element of a list (or range).', ex: 'for n in range(0, 8)\n  push(out, n * 2)\nend' },
  in:       { sig: 'for x in seq', desc: 'Membership / iteration keyword used with for.', ex: 'for k in keys(m)' },
  while:    { sig: 'while cond ... end', desc: 'Loop while condition stays true (bounded by step limit).', ex: 'while i < len(xs)\n  i = i + 1\nend' },
  repeat:   { sig: 'repeat n ... end', desc: 'Repeat a block n times.', ex: 'repeat 4\n  push(bar, 1)\nend' },
  oversample: { sig: 'oversample 2 ... end', desc: 'In an effect: run these lines 2, 4 or 8 times as fast, so a curve does not fold back.', ex: 'oversample 4\n  left = saturate(left * drive)\nend' },
  as:       { sig: 'repeat n as i', desc: 'Bind the 0-based loop counter in repeat.', ex: 'repeat 8 as i' },
  break:    { sig: 'break', desc: 'Exit the innermost loop immediately.', ex: 'if x == 0\n  break\nend' },
  continue: { sig: 'continue', desc: 'Skip to the next iteration of the innermost loop.', ex: 'if x < 0\n  continue\nend' },
  use:      { sig: 'use "library"', desc: 'Import a library from spl/libraries/ into this module.', ex: 'use "ui-prim"' },
  and:      { sig: 'a and b', desc: 'Short-circuit logical AND.', ex: 'if a > 0 and b > 0' },
  or:       { sig: 'a or b', desc: 'Short-circuit logical OR.', ex: 'let v = x or 0' },
  not:      { sig: 'not expr', desc: 'Logical negation.', ex: 'if not playing' },
  true:     { sig: 'true', desc: 'Boolean true literal.', ex: 'let active = true' },
  false:    { sig: 'false', desc: 'Boolean false literal.', ex: 'let muted = false' },
  none:     { sig: 'none', desc: 'Empty / null sentinel value (use with ?? fallback).', ex: 'let v = st.foo ?? 0' },
  say:      { sig: 'say expr', desc: 'Emit a value/message to the REPL output log.', ex: 'say "BPM " + str(song.bpm)' },
  fail:     { sig: 'fail "message"', desc: 'Abort execution with an explicit error message.', ex: 'fail "Bad track index"' },
  song:     { sig: 'song', desc: 'Current song map in console/script execution.', ex: 'say song.bpm' },
  here:     { sig: 'here', desc: 'Current editing context map (track, pattern, notes).', ex: 'say here.track' },
};

const FN_DOCS = {
  abs:       { sig: 'abs(x)', desc: 'Absolute value of a number.' },
  all:       { sig: 'all(list)', desc: 'True if every element in list is truthy.' },
  any:       { sig: 'any(list)', desc: 'True if at least one element in list is truthy.' },
  atan2:     { sig: 'atan2(y, x)', desc: 'Arc tangent of y / x in radians.' },
  call:      { sig: 'call(fn, ...args)', desc: 'Invoke a function value with arguments.' },
  ceil:      { sig: 'ceil(x)', desc: 'Round number up to the nearest integer.' },
  clamp:     { sig: 'clamp(x, lo, hi)', desc: 'Restrict x to the inclusive range [lo, hi].' },
  copy:      { sig: 'copy(v)', desc: 'Deep copy a list or map.' },
  cos:       { sig: 'cos(rad)', desc: 'Cosine of angle in radians.' },
  exp:       { sig: 'exp(x)', desc: 'Natural exponential e^x.' },
  fill:      { sig: 'fill(n, val)', desc: 'Create a list of length n filled with val.' },
  filter:    { sig: 'filter(list, fn)', desc: 'Keep elements where fn(item) is truthy.' },
  find:      { sig: 'find(str, sub)', desc: 'Index of first substring match, or -1.' },
  float32:   { sig: 'float32(x)', desc: 'Round number to IEEE-754 32-bit float precision.' },
  floor:     { sig: 'floor(x)', desc: 'Round number down to the nearest integer.' },
  format:    { sig: 'format(fmt, ...vals)', desc: 'Format string with placeholders.' },
  has:       { sig: 'has(map, key)', desc: 'True if map contains key.' },
  index:     { sig: 'index(list, val)', desc: 'Index of val in list, or -1.' },
  join:      { sig: 'join(list, sep)', desc: 'Join list items into a string separated by sep.' },
  keys:      { sig: 'keys(map)', desc: 'List of all keys in a map.' },
  knobvalue: { sig: 'knobvalue(ctrl, raw)', desc: 'Parse a knob literal string into a numeric 0..100 value.' },
  len:       { sig: 'len(seq)', desc: 'Length of a list, string, or map.' },
  list:      { sig: 'list(...items)', desc: 'Construct a list from arguments or copy a sequence.' },
  log:       { sig: 'log(x)', desc: 'Natural logarithm ln(x).' },
  log2:      { sig: 'log2(x)', desc: 'Base-2 logarithm log₂(x).' },
  lower:     { sig: 'lower(s)', desc: 'Convert string to lowercase.' },
  map:       { sig: 'map(list, fn)', desc: 'Transform each element via fn(item).' },
  max:       { sig: 'max(a, b, ...)', desc: 'Largest of the given numbers.' },
  min:       { sig: 'min(a, b, ...)', desc: 'Smallest of the given numbers.' },
  num:       { sig: 'num(x)', desc: 'Convert string or value to a number.' },
  pick:      { sig: 'pick(list)', desc: 'Choose one element using the deterministic RNG.' },
  pop:       { sig: 'pop(list)', desc: 'Remove and return the last element of list.' },
  pow:       { sig: 'pow(a, b)', desc: 'Raise a to the power b.' },
  push:      { sig: 'push(list, val)', desc: 'Append val to list in place.' },
  rand:      { sig: 'rand()', desc: 'Deterministic uniform random float in [0, 1).' },
  randint:   { sig: 'randint(lo, hi)', desc: 'Deterministic random integer in [lo, hi].' },
  range:     { sig: 'range(a, b)', desc: 'List of integers from a up to b (exclusive).' },
  reverse:   { sig: 'reverse(list)', desc: 'Return a reversed copy of list.' },
  round:     { sig: 'round(x)', desc: 'Round number to the nearest integer.' },
  seed:      { sig: 'seed(n)', desc: 'Seed the deterministic RNG for reproducible output.' },
  sign:      { sig: 'sign(x)', desc: 'Return -1, 0, or 1 according to the sign of x.' },
  sin:       { sig: 'sin(rad)', desc: 'Sine of angle in radians.' },
  slice:     { sig: 'slice(seq, a, b)', desc: 'Sub-list or substring from index a to b.' },
  sort:      { sig: 'sort(list)', desc: 'Return a sorted copy of list.' },
  split:     { sig: 'split(s, sep)', desc: 'Split string s into a list on separator sep.' },
  sqrt:      { sig: 'sqrt(x)', desc: 'Square root of x.' },
  str:       { sig: 'str(x)', desc: 'Convert any value to a string.' },
  sum:       { sig: 'sum(list)', desc: 'Sum all numeric values in list.' },
  tan:       { sig: 'tan(rad)', desc: 'Tangent of angle in radians.' },
  trim:      { sig: 'trim(s)', desc: 'Strip leading and trailing whitespace.' },
  type:      { sig: 'type(x)', desc: 'Type name: "number", "string", "bool", "list", "map", "none".' },
  upper:     { sig: 'upper(s)', desc: 'Convert string to uppercase.' },
};

const DSP_DOCS = {
  effect:    { sig: 'effect NAME ... end', desc: 'Declare a DSP-88 stereo audio effect compiled to microcode.' },
  knob:      { sig: 'knob NAME = 0..100', desc: 'Declare a control knob (default value 0..100).' },
  line:      { sig: 'line name = seconds', desc: 'Allocate a delay line buffer (max 25.6s total).' },
  control:   { sig: 'control KNOB "Label" scale lo hi "unit" "help"', desc: 'Define faceplate display curve and unit for a knob.' },
  handle:    { sig: 'handle KNOB dir', desc: 'Bind a graph drag axis (up, width, etc.) to a knob.' },
  picture:   { sig: 'picture kind', desc: 'Select faceplate graph visualizer (cycle, taps, space, transfer, response).' },
  faceplate: { sig: 'faceplate "Title"', desc: 'Set effect unit faceplate title.' },
  meter:     { sig: 'meter kind', desc: 'Attach a level/GR meter to the faceplate.' },
  scope:     { sig: 'scope mode', desc: 'Attach a stereo or mono mini oscilloscope.' },
  signal:    { sig: 'signal kind', desc: 'Choose audition signal when testing in isolation.' },
  about:     { sig: 'about "Description"', desc: 'Short summary displayed in FX picker and inspector.' },
  left:      { sig: 'left = expr', desc: 'Output sample for the left stereo channel.' },
  right:     { sig: 'right = expr', desc: 'Output sample for the right stereo channel.' },
  sinTurns:  { sig: 'sinTurns(turns)', desc: 'Sine evaluated in normalized cycles (0..1 = 2π rad).' },
  cosTurns:  { sig: 'cosTurns(turns)', desc: 'Cosine evaluated in normalized cycles (0..1 = 2π rad).' },
  beatPhase: { sig: 'beatPhase(beats)', desc: 'Song-synced ramp 0..1 repeating every N beats.' },
  scaled:    { sig: 'scaled(KNOB)', desc: 'Read a knob mapped through its declared control() curve.' },
  lowpass:   { sig: 'lowpass(sig, hz, q)', desc: '2-pole resonant low-pass filter.' },
  highpass:  { sig: 'highpass(sig, hz, q)', desc: '2-pole resonant high-pass filter.' },
  bandpass:  { sig: 'bandpass(sig, hz, q)', desc: '2-pole band-pass filter.' },
  allpass:   { sig: 'allpass(sig, hz, q)', desc: 'Phase-shifting all-pass filter stage.' },
  read:      { sig: 'read(line, samples)', desc: 'Read interpolated sample from a delay line.' },
  write:     { sig: 'write(line, val)', desc: 'Write one sample into a delay line (once per sample).' },
  delay:     { sig: 'delay(line, val, samp)', desc: 'Single-line delay helper.' },
};

const DSP_DIRECTIVES = new Set(['effect', 'knob', 'line', 'control', 'handle', 'picture', 'faceplate', 'meter', 'scope', 'signal', 'about', 'switch', 'mark', 'stereo']);
const DSP_BUILTIN_FNS = new Set(['sinTurns', 'cosTurns', 'beatPhase', 'scaled', 'lowpass', 'highpass', 'bandpass', 'allpass', 'read', 'write', 'delay']);
const SPL_KW_SET = new Set(Object.keys(KW_DOCS));

function escHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function detectLang(cat, meta, text) {
  if (cat === 'commands') return 'cmd';
  if (cat === 'manual') return 'doc';
  const s = String(text || '');
  if (cat === 'micro' || /^\s*effect\s+[A-Za-z0-9_-]+/m.test(s)) return 'dsp';
  if (/^\s*[\[{]/.test(s) && cat !== 'spllib' && cat !== 'ui' && cat !== 'music') {
    try { JSON.parse(s); return 'json'; } catch (e) {}
  }
  return 'spl';
}

function parseParamsList(argsStr) {
  return String(argsStr || '').split(',').map(p => p.trim()).filter(Boolean);
}

// Lightweight cache for cross-library symbol index
const symCache = { key: '', map: new Map() };

function indexDefsInText(map, text, lib, cat) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const dm = /^\s*def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/.exec(lines[i]);
    if (!dm) continue;
    const name = dm[1];
    const params = parseParamsList(dm[2]);
    const docLines = [];
    for (let k = i - 1; k >= 0 && docLines.length < 4; k--) {
      const t = lines[k].trim();
      if (t.startsWith('#')) docLines.unshift(t.replace(/^#+\s?/, ''));
      else break;
    }
    const existing = map.get(name);
    if (!existing || lib === symCache.curId) {
      map.set(name, {
        name,
        params,
        sig: 'def ' + name + '(' + params.join(', ') + ')',
        doc: docLines.join(' ').trim(),
        lib,
        cat,
        line: i + 1,
      });
    }
  }
}

function buildSymbolIndex(fullCode, curId, curCat) {
  const br = root.S88SplBridge;
  const libNames = (br && Array.isArray(br.LIB_NAMES)) ? br.LIB_NAMES : [];
  const key = (curId || '') + ':' + (curCat || '') + ':' + (fullCode ? fullCode.length : 0) + ':' + libNames.length;
  if (symCache.key === key) return symCache.map;
  const map = new Map();
  symCache.key = key;
  symCache.curId = curId || '';
  for (const name of libNames) {
    if (name === curId) continue;
    const src = br.getLibSource ? br.getLibSource(name) : null;
    if (typeof src === 'string' && src.length) {
      const c = (name === 'ui-prim' || name === 'ui-home') ? 'ui' : 'music';
      indexDefsInText(map, src, name, c);
    }
  }
  if (fullCode) indexDefsInText(map, fullCode, curId || 'module', curCat || 'ui');
  symCache.map = map;
  return map;
}

function spliceMethod(fullCode, method, editBuf) {
  if (!method || method.kind === 'cmd') return String(fullCode || '');
  const lines = String(fullCode || '').replace(/\r\n/g, '\n').split('\n');
  const next = String(editBuf || '').replace(/\r\n/g, '\n').split('\n');
  return lines.slice(0, method.docStartLine).concat(next, lines.slice(method.endLine + 1)).join('\n');
}

function stripLineCode(line) {
  let out = '', q = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '\\') { i++; continue; }
      if (ch === q) q = '';
      continue;
    }
    if (ch === '"' || ch === "'") { q = ch; continue; }
    if (ch === '#') break;
    out += ch;
  }
  return out;
}

function validateDsp(src) {
  const lines = String(src || '').replace(/\r\n/g, '\n').split('\n');
  const stack = [];
  let sawEffect = false;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const clean = stripLineCode(raw).trim();
    if (!clean) continue;
    // Check unmatched quotes
    let q = '';
    for (let k = 0; k < raw.length; k++) {
      const ch = raw[k];
      if (!q && ch === '#') break;
      if (q) {
        if (ch === '\\') { k++; continue; }
        if (ch === q) q = '';
      } else if (ch === '"') q = ch;
    }
    if (q) return { ok: false, line: i + 1, error: 'Unterminated string literal' };
    // Check paren/bracket balance on line
    let dp = 0, db = 0;
    for (const ch of clean) {
      if (ch === '(') dp++;
      else if (ch === ')') dp--;
      else if (ch === '[') db++;
      else if (ch === ']') db--;
    }
    if (dp < 0) return { ok: false, line: i + 1, error: 'Extra closing parenthesis ")"' };
    if (db < 0) return { ok: false, line: i + 1, error: 'Extra closing bracket "]"' };
    const wMatch = /^([A-Za-z_][A-Za-z0-9_]*)/.exec(clean);
    const w = wMatch ? wMatch[1] : '';
    if (w === 'effect') {
      if (!/^effect\s+([A-Za-z0-9_-]+|"[^"]+")/.test(raw.trim())) return { ok: false, line: i + 1, error: 'Expected effect NAME' };
      sawEffect = true;
      stack.push({ w: 'effect', line: i + 1 });
    } else if (w === 'if' || w === 'for' || w === 'while' || w === 'repeat' || w === 'def' || (w === 'oversample' && sawEffect)) {
      stack.push({ w, line: i + 1 });
    } else if (w === 'end') {
      if (!stack.length) return { ok: false, line: i + 1, error: 'Unexpected "end" without opening block' };
      stack.pop();
    } else if (w === 'else' && /\belse\s+if\b/.test(clean)) {
      return { ok: false, line: i + 1, error: 'Use "elif" instead of "else if"' };
    } else if (w === 'knob') {
      if (!/^knob\s+[A-Za-z_][A-Za-z0-9_]*(\s*=\s*-?\d+(\.\d+)?)?/.test(clean)) {
        return { ok: false, line: i + 1, error: 'Expected knob NAME = value' };
      }
    } else if (w === 'line') {
      if (!/^line\s+[A-Za-z_][A-Za-z0-9_]*\s*=\s*/.test(clean)) {
        return { ok: false, line: i + 1, error: 'Expected line name = seconds' };
      }
    } else if (root.S88Spl && root.S88Spl.parse && (w === 'let' || /^(left|right|[A-Za-z_][A-Za-z0-9_]*)\s*=/.test(clean))) {
      // Validate assignment RHS as a standalone SPL expression if single-line balanced
      if (dp === 0 && db === 0 && !/[\[{]\s*$/.test(clean)) {
        const rhs = clean.includes('=') ? clean.slice(clean.indexOf('=') + 1).trim() : '';
        if (rhs) {
          const ep = root.S88Spl.parse('let __x = ' + rhs);
          if (ep && !ep.ok && !/WHAT IS|UNKNOWN/.test(String(ep.error || '').toUpperCase())) {
            return { ok: false, line: i + 1, error: ep.error || 'Expression error' };
          }
        }
      }
    }
  }
  if (stack.length) {
    const unclosed = stack[stack.length - 1];
    return { ok: false, line: unclosed.line, error: 'Unclosed "' + unclosed.w + '" block (missing end)' };
  }
  if (!sawEffect) return { ok: false, line: 1, error: 'Expected an "effect NAME ... end" block' };
  return { ok: true, line: 0, error: '' };
}

function validateJson(src) {
  try {
    JSON.parse(src);
    return { ok: true, line: 0, error: '' };
  } catch (e) {
    const msg = String(e && e.message || e);
    let line = 1;
    const lm = /line\s+(\d+)/i.exec(msg);
    const pm = /position\s+(\d+)/i.exec(msg);
    if (lm) line = Math.max(1, parseInt(lm[1], 10));
    else if (pm) {
      const pos = Math.max(0, Math.min(src.length, parseInt(pm[1], 10)));
      line = src.slice(0, pos).split('\n').length;
    }
    return { ok: false, line, error: msg };
  }
}

function extractCallsFromText(text, selfName) {
  const seen = new Set();
  const calls = [];
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const s = stripLineCode(lines[i]);
    const re = /\b([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;
    let m;
    while ((m = re.exec(s))) {
      const nm = m[1];
      if (nm === selfName || SPL_KW_SET.has(nm) || seen.has(nm)) continue;
      // Ignore `def name(` declarations
      const pre = s.slice(0, m.index);
      if (/\bdef\s+$/.test(pre)) continue;
      seen.add(nm);
      calls.push(nm);
      if (calls.length >= 24) return calls;
    }
  }
  return calls;
}

function analyze(fullCode, editBuf, viewMode, method, cat, meta) {
  const t0 = (root.performance && performance.now) ? performance.now() : Date.now();
  const buf = String(editBuf || '').replace(/\r\n/g, '\n');
  const full = String(fullCode || '').replace(/\r\n/g, '\n');
  const lang = detectLang(cat, meta, buf || full);
  const candidate = (viewMode === 'method' && method && method.kind !== 'cmd' && lang !== 'json' && lang !== 'doc')
    ? spliceMethod(full, method, buf)
    : buf;
  const bufLines = buf.split('\n');
  const uses = [];
  const usesRe = /^\s*use\s+"([^"]+)"/gm;
  let um;
  while ((um = usesRe.exec(full))) {
    if (!uses.includes(um[1])) uses.push(um[1]);
  }
  const defs = [];
  const defRe = /^\s*def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/gm;
  let dm;
  while ((dm = defRe.exec(full))) defs.push({ name: dm[1], args: parseParamsList(dm[2]) });

  // Active method metadata
  let activeParams = [];
  const selfName = (method && method.kind === 'def') ? method.name : '';
  const fm = /^\s*def\s+[A-Za-z_][A-Za-z0-9_]*\s*\(([^)]*)\)/m.exec(buf);
  if (fm) activeParams = parseParamsList(fm[1]);
  else if (method && method.args) activeParams = parseParamsList(method.args);

  const locals = [];
  const locRe = /^\s*let\s+([A-Za-z_][A-Za-z0-9_]*)\b/gm;
  let lm;
  while ((lm = locRe.exec(buf))) {
    if (!locals.includes(lm[1])) locals.push(lm[1]);
  }
  const outgoingCalls = (lang === 'spl' || lang === 'dsp') ? extractCallsFromText(buf, selfName) : [];

  let ok = true, error = '', fullLine = 0, editorLine = 0;
  // (an effect or a mangle is read by its chip's own compiler, which the browser fetches when one is opened)
  const unread = lang === 'spl' && !root.S88Mangle && /^\s*mangle\s+\S/m.test(candidate);
  if (!unread && (lang === 'spl' || (lang === 'dsp' && cat !== 'micro' && root.S88Effect)) && root.S88Spl && typeof root.S88Spl.parse === 'function') {
    const pr = root.S88Spl.parse(candidate);
    if (pr && !pr.ok) {
      ok = false;
      fullLine = pr.line || 1;
      error = pr.error || 'Syntax error';
      if (viewMode === 'method' && method && method.kind !== 'cmd') {
        const start1 = (method.docStartLine || 0) + 1;
        if (fullLine >= start1 && fullLine <= start1 + bufLines.length - 1) {
          editorLine = fullLine - start1 + 1;
        } else if (fullLine >= start1) {
          editorLine = bufLines.length;
        } else {
          editorLine = 0;
        }
      } else {
        editorLine = fullLine;
      }
    }
  } else if (lang === 'dsp') {
    const dr = validateDsp(candidate);
    if (!dr.ok) {
      ok = false;
      fullLine = dr.line || 1;
      error = dr.error || 'DSP effect error';
      editorLine = (viewMode === 'method' && method && method.kind !== 'cmd')
        ? Math.max(1, fullLine - (method.docStartLine || 0))
        : fullLine;
    }
  } else if (lang === 'json') {
    const jr = validateJson(buf);
    if (!jr.ok) {
      ok = false;
      fullLine = jr.line || 1;
      editorLine = jr.line || 1;
      error = jr.error || 'Invalid JSON';
    }
  }

  const t1 = (root.performance && performance.now) ? performance.now() : Date.now();
  return {
    lang,
    ok,
    error,
    fullLine,
    editorLine,
    lineCount: bufLines.length,
    fullLineCount: full ? full.split('\n').length : 0,
    defsCount: defs.length,
    uses,
    params: activeParams,
    locals,
    outgoingCalls,
    parseMs: Math.round((t1 - t0) * 10) / 10,
  };
}

// ---------- Syntax Highlighter ----------

function highlightSplLine(line, baseKinds, offset, lang) {
  const n = line.length;
  if (!n) return '&#8203;';
  // Build fine-grained class array per char
  const cls = new Array(n);
  const paintKindToCls = ['', 'tok-kw', 'tok-num', 'tok-str', 'tok-rem', 'tok-cmd', 'tok-fn', 'tok-block'];
  if (baseKinds) {
    for (let i = 0; i < n; i++) cls[i] = paintKindToCls[baseKinds[offset + i]] || '';
  } else {
    for (let i = 0; i < n; i++) cls[i] = '';
  }

  // Refine def / effect names, DSP directives, user calls, and map keys outside strings/comments
  const markRange = (start, end, c) => {
    for (let k = start; k < end && k < n; k++) {
      if (cls[k] !== 'tok-str' && cls[k] !== 'tok-rem') cls[k] = c;
    }
  };
  const dm = /^(\s*)(def|effect)(\s+)([A-Za-z_][A-Za-z0-9_-]*)/.exec(line);
  if (dm) {
    const kwStart = dm[1].length;
    const kwEnd = kwStart + dm[2].length;
    const nmStart = kwEnd + dm[3].length;
    markRange(kwStart, kwEnd, dm[2] === 'effect' ? 'tok-block' : 'tok-kw');
    markRange(nmStart, nmStart + dm[4].length, 'tok-def');
  }
  if (lang === 'dsp') {
    const dirM = /^(\s*)([A-Za-z_][A-Za-z0-9_]*)\b/.exec(line);
    if (dirM && DSP_DIRECTIVES.has(dirM[2])) {
      markRange(dirM[1].length, dirM[1].length + dirM[2].length, 'tok-block');
    }
    const reDsp = /\b([A-Za-z_][A-Za-z0-9_]*)\b/g;
    let m;
    while ((m = reDsp.exec(line))) {
      if (DSP_BUILTIN_FNS.has(m[1])) markRange(m.index, m.index + m[1].length, 'tok-fn');
      else if (m[1] === 'left' || m[1] === 'right') markRange(m.index, m.index + m[1].length, 'tok-key');
    }
  }
  // Map keys (`foo:`) and calls (`foo(`)
  const reCall = /\b([A-Za-z_][A-Za-z0-9_]*)\s*(?=\()/g;
  let mc;
  while ((mc = reCall.exec(line))) {
    const i0 = mc.index;
    if (cls[i0] === 'tok-str' || cls[i0] === 'tok-rem' || cls[i0] === 'tok-def' || cls[i0] === 'tok-kw' || cls[i0] === 'tok-fn') continue;
    markRange(i0, i0 + mc[1].length, 'tok-call');
  }
  const reKey = /(?:^|[{,]\s*)([A-Za-z_][A-Za-z0-9_]*)(?=\s*:(?!:))/g;
  let mk;
  while ((mk = reKey.exec(line))) {
    const full = mk[0];
    const kStart = mk.index + (full.length - mk[1].length);
    if (cls[kStart] === 'tok-str' || cls[kStart] === 'tok-rem' || cls[kStart] === 'tok-kw') continue;
    markRange(kStart, kStart + mk[1].length, 'tok-key');
  }

  let html = '';
  let i = 0;
  while (i < n) {
    const c = cls[i];
    let j = i + 1;
    while (j < n && cls[j] === c) j++;
    const seg = escHtml(line.slice(i, j));
    html += c ? '<span class="' + c + '">' + seg + '</span>' : seg;
    i = j;
  }
  return html;
}

function highlightJsonLine(line) {
  if (!line.length) return '&#8203;';
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  let out = '', last = 0, m;
  while ((m = re.exec(line))) {
    if (m.index > last) out += escHtml(line.slice(last, m.index));
    if (m[1] !== undefined) {
      if (m[2]) out += '<span class="tok-key">' + escHtml(m[1]) + '</span>' + escHtml(m[2]);
      else out += '<span class="tok-str">' + escHtml(m[1]) + '</span>';
    } else if (m[3] !== undefined) {
      out += '<span class="tok-kw">' + escHtml(m[3]) + '</span>';
    } else {
      out += '<span class="tok-num">' + escHtml(m[0]) + '</span>';
    }
    last = re.lastIndex;
  }
  if (last < line.length) out += escHtml(line.slice(last));
  return out;
}

function highlightDocLine(line, lang) {
  if (!line.length) return '&#8203;';
  if (/^\s*#{1,3}\s+/.test(line)) {
    return '<span class="' + (lang === 'cmd' ? 'tok-rem' : 'tok-def') + '">' + escHtml(line) + '</span>';
  }
  if (lang === 'cmd' && /^\s*#/.test(line)) {
    return '<span class="tok-rem">' + escHtml(line) + '</span>';
  }
  if (lang === 'cmd') {
    const cm = /^(\s*)([a-z][a-z0-9._-]*)(.*)$/i.exec(line);
    if (cm) return escHtml(cm[1]) + '<span class="tok-cmd">' + escHtml(cm[2]) + '</span>' + highlightSplLine(cm[3], null, 0, 'spl');
  }
  // Markdown inline `code`
  return escHtml(line).replace(/`([^`]+)`/g, '<span class="tok-str">`$1`</span>');
}

function renderHighlightedHtml(text, lang, startLine1, errorLine1, activeLine1) {
  const src = String(text || '').replace(/\r\n/g, '\n');
  const lines = src.split('\n');
  const baseLine = Math.max(1, Number(startLine1) || 1);
  const paint = ((lang === 'spl' || lang === 'dsp') && root.S88Spl && typeof root.S88Spl.paint === 'function')
    ? root.S88Spl.paint(src)
    : null;
  const gut = [];
  const code = [];
  let offset = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const local1 = i + 1;
    const isErr = errorLine1 > 0 && local1 === errorLine1;
    const isCur = activeLine1 > 0 && local1 === activeLine1;
    const rowCls = (isErr ? ' is-err' : '') + (isCur ? ' is-cur' : '');
    gut.push('<div class="wb-gut-ln' + rowCls + '">' + (baseLine + i) + '</div>');
    let inner = '';
    if (lang === 'spl' || lang === 'dsp') inner = highlightSplLine(line, paint, offset, lang);
    else if (lang === 'json') inner = highlightJsonLine(line);
    else inner = highlightDocLine(line, lang);
    code.push('<div class="wb-hl-line' + rowCls + '">' + inner + '</div>');
    offset += line.length + 1;
  }
  return { gutterHtml: gut.join(''), codeHtml: code.join('') };
}

// ---------- Caret Inspector & Autocomplete ----------

function findWordAt(text, caret) {
  const s = String(text || '');
  const c = Math.max(0, Math.min(s.length, Number(caret) || 0));
  let lo = c, hi = c;
  while (lo > 0 && /[A-Za-z0-9_.]/.test(s[lo - 1])) lo--;
  while (hi < s.length && /[A-Za-z0-9_.]/.test(s[hi])) hi++;
  return { word: s.slice(lo, hi), lo, hi };
}

function findEnclosingCall(text, caret, lang) {
  if (lang !== 'spl' && lang !== 'dsp') return null;
  const before = String(text || '').slice(0, caret);
  const paint = (root.S88Spl && root.S88Spl.paint) ? root.S88Spl.paint(before) : null;
  let depth = 0, arg = 0;
  for (let i = before.length - 1; i >= 0; i--) {
    const k = paint ? paint[i] : 0;
    if (k === 3 || k === 4) continue;
    const ch = before[i];
    if (ch === ')' || ch === ']' || ch === '}') { depth++; continue; }
    if (depth === 0 && ch === ',') { arg++; continue; }
    if (ch === '(' || ch === '[' || ch === '{') {
      if (depth > 0) { depth--; continue; }
      if (ch !== '(') { arg = 0; continue; }
      const pre = before.slice(0, i);
      const nm = /([A-Za-z_][A-Za-z0-9_]*)\s*$/.exec(pre);
      if (!nm) return null;
      const name = nm[1];
      if (/\bdef\s+$/.test(pre.slice(0, nm.index)) || SPL_KW_SET.has(name)) return null;
      return { name, argIndex: arg };
    }
  }
  return null;
}

function lookupDoc(name, symMap, lang) {
  if (!name) return null;
  const bare = name.includes('.') ? name.split('.').pop() : name;
  if (symMap && symMap.has(name)) {
    const d = symMap.get(name);
    return { kind: 'DEF', name: d.name, sig: d.sig, params: d.params, doc: d.doc || ('Defined in ' + d.lib + '.spl (line ' + d.line + ').'), lib: d.lib, cat: d.cat, line: d.line, callable: true };
  }
  if (FN_DOCS[name]) {
    const f = FN_DOCS[name];
    const pm = /\(([^)]*)\)/.exec(f.sig);
    return { kind: 'BUILTIN', name, sig: f.sig, params: pm ? parseParamsList(pm[1]) : [], doc: f.desc, callable: true };
  }
  if (lang === 'dsp' && DSP_DOCS[name]) {
    const d = DSP_DOCS[name];
    const pm = /\(([^)]*)\)/.exec(d.sig);
    return { kind: 'DSP', name, sig: d.sig, params: pm ? parseParamsList(pm[1]) : [], doc: d.desc, callable: !!pm };
  }
  if (KW_DOCS[name]) {
    const k = KW_DOCS[name];
    return { kind: 'KEYWORD', name, sig: k.sig, params: [], doc: k.desc, ex: k.ex, callable: false };
  }
  const specs = (root.S88Repl && Array.isArray(root.S88Repl.CMD_SPECS)) ? root.S88Repl.CMD_SPECS : [];
  const cs = specs.find(s => s.cmd === name || s.cmd === bare);
  if (cs) {
    return { kind: 'CMD', name: cs.cmd, sig: cs.syntax || cs.cmd, params: [], doc: cs.desc || '', ex: cs.example || '', callable: false };
  }
  return null;
}

function inspectCaret(text, caret, fullCode, curId, curCat, lang) {
  const src = String(text || '').replace(/\r\n/g, '\n');
  const pos = Math.max(0, Math.min(src.length, Number(caret) || 0));
  const upTo = src.slice(0, pos);
  const line = upTo.split('\n').length;
  const col = pos - upTo.lastIndexOf('\n');
  const symMap = buildSymbolIndex(fullCode, curId, curCat);
  const { word } = findWordAt(src, pos);
  const callInfo = findEnclosingCall(src, pos, lang);
  let callDoc = null;
  if (callInfo) {
    const d = lookupDoc(callInfo.name, symMap, lang);
    if (d) callDoc = { ...d, argIndex: callInfo.argIndex };
  }
  const symDoc = lookupDoc(word, symMap, lang);
  return { line, col, word, call: callDoc, symbol: symDoc };
}

function getCompletions(text, caret, fullCode, curId, curCat, lang) {
  const src = String(text || '').replace(/\r\n/g, '\n');
  const pos = Math.max(0, Math.min(src.length, Number(caret) || 0));
  const lineStart = src.lastIndexOf('\n', pos - 1) + 1;
  const before = src.slice(lineStart, pos);

  // Inside `use "..."`
  const useM = /^\s*use\s+"([A-Za-z0-9_-]*)$/.exec(before);
  if (useM) {
    const word = useM[1];
    const br = root.S88SplBridge;
    const libs = (br && Array.isArray(br.LIB_NAMES)) ? br.LIB_NAMES : [];
    const items = libs
      .filter(l => l.toLowerCase().startsWith(word.toLowerCase()))
      .map(l => ({ label: l, kind: 'LIB', sig: 'use "' + l + '"', insert: l.slice(word.length), doc: 'SPL library' }))
      .slice(0, 14);
    return { word, replace: 0, items };
  }

  if (lang !== 'spl' && lang !== 'dsp') return { word: '', replace: 0, items: [] };
  const wm = /([A-Za-z_][A-Za-z0-9_]*)$/.exec(before);
  const word = wm ? wm[1] : '';
  const wl = word.toLowerCase();
  const seen = new Set();
  const pool = [];
  const add = (label, kind, sig, doc, prio) => {
    if (!label || seen.has(label)) return;
    if (word && !label.toLowerCase().startsWith(wl)) return;
    if (label === word && word.length > 0 && !wm) return;
    seen.add(label);
    const exactCase = !word || label.startsWith(word);
    pool.push({
      label, kind, sig, doc: doc || '',
      insert: exactCase ? label.slice(word.length) : label,
      replace: exactCase ? 0 : word.length,
      prio: prio + (exactCase ? 0 : 10),
    });
  };

  // Scope locals & params
  if (root.S88Spl && typeof root.S88Spl.scope === 'function') {
    const sc = root.S88Spl.scope(src.slice(0, lineStart));
    for (const nm of sc.names || []) add(nm, 'VAR', 'local ' + nm, '', 1);
    for (const fn of sc.funcs || []) add(fn, 'DEF', fn + '()', '', 2);
  }
  // Cross-library & module defs
  const symMap = buildSymbolIndex(fullCode, curId, curCat);
  for (const d of symMap.values()) {
    const p = d.lib === curId ? 2 : 4;
    add(d.name, 'DEF', d.sig, d.doc || (d.lib + '.spl'), p);
  }
  // Builtins
  for (const [k, v] of Object.entries(FN_DOCS)) add(k, 'FN', v.sig, v.desc, 5);
  // DSP directives / fns
  if (lang === 'dsp') {
    for (const [k, v] of Object.entries(DSP_DOCS)) add(k, 'DSP', v.sig, v.desc, 3);
  }
  // Keywords
  for (const [k, v] of Object.entries(KW_DOCS)) add(k, 'KW', v.sig, v.desc, 6);

  pool.sort((a, b) => (a.prio - b.prio) || a.label.localeCompare(b.label));
  return { word, replace: 0, items: pool.slice(0, 14) };
}

// ---------- Visual Previews ----------

function renderFxCardHtml(meta) {
  const cost = Math.max(0, Number(meta.cost) || 0);
  const pct = Math.min(100, Math.round((cost / 256) * 100));
  const knobs = Array.isArray(meta.knobs) ? meta.knobs : [];
  const defs = Array.isArray(meta.defaults) ? meta.defaults : [];
  const knobRows = knobs.map((k, i) => {
    const v = Math.max(0, Math.min(100, Number(defs[i] != null ? defs[i] : 50)));
    return '<div class="wb-fx-knob">' +
      '<div class="wb-fx-knob-fill" style="width:' + v + '%"></div>' +
      '<span>' + escHtml(k) + '</span><span>' + v + '</span>' +
    '</div>';
  }).join('');
  return '<div class="wb-vis-card wb-fx-card">' +
    '<div class="wb-vis-hdr"><span class="wb-badge t-cyan">DSP-88 FX</span><span class="wb-badge">' + escHtml(meta.tool || 'EFFECT') + '</span></div>' +
    '<div class="wb-vis-title">' + escHtml(meta.name || meta.id || '') + '</div>' +
    (meta.about ? '<p class="wb-vis-desc">' + escHtml(meta.about) + '</p>' : '') +
    '<div class="wb-meter-row"><span class="wb-meta-lbl">CPU BUDGET</span><div class="wb-meter-bar"><div class="wb-meter-fill" style="width:' + pct + '%;background:' + (pct > 75 ? 'var(--red)' : 'var(--green)') + '"></div></div><span class="wb-meta-val">' + cost + ' / 256 cyc</span></div>' +
    (knobRows ? '<div class="wb-meta-lbl" style="margin-top:6px">DEFAULT KNOBS</div><div class="wb-fx-knobs">' + knobRows + '</div>' : '') +
  '</div>';
}

function renderWipeGraphHtml(meta) {
  const nodes = Array.isArray(meta.nodes) ? meta.nodes : [];
  if (!nodes.length) {
    return '<div class="wb-vis-card"><div class="wb-vis-hdr"><span class="wb-badge t-amber">WIPE GRAPH</span></div><p class="wb-vis-desc">' + escHtml(meta.about || 'No node graph data.') + '</p></div>';
  }
  const NW = 96, NH = 38;
  const pos = new Map();
  let maxX = 480, maxY = 160;
  for (const n of nodes) {
    const id = String(n[0] || '');
    const x = Number(n[2]) || 0;
    const y = Number(n[3]) || 0;
    pos.set(id, { id, op: String(n[1] || ''), x, y, params: (n[4] && typeof n[4] === 'object') ? n[4] : {} });
    if (x + NW + 20 > maxX) maxX = x + NW + 20;
    if (y + NH + 24 > maxY) maxY = y + NH + 24;
  }
  const edges = [];
  for (const nd of pos.values()) {
    for (const [pk, pv] of Object.entries(nd.params)) {
      if (typeof pv === 'string' && pos.has(pv)) {
        const src = pos.get(pv);
        const x1 = src.x + NW, y1 = src.y + NH / 2;
        const x2 = nd.x, y2 = nd.y + NH / 2;
        const mx = (x1 + x2) / 2;
        edges.push('<path d="M ' + x1 + ' ' + y1 + ' C ' + mx + ' ' + y1 + ', ' + mx + ' ' + y2 + ', ' + x2 + ' ' + y2 + '" fill="none" stroke="var(--ink)" stroke-width="2" marker-end="url(#wb-arr)" />');
        edges.push('<text x="' + (mx) + '" y="' + ((y1 + y2) / 2 - 3) + '" font-size="8" font-family="monospace" text-anchor="middle" fill="var(--mut)">' + escHtml(pk) + '</text>');
      }
    }
  }
  const boxes = [];
  for (const nd of pos.values()) {
    const isOut = nd.op === 'OUT';
    const isIn = nd.op === 'X' || nd.op === 'Y' || nd.op === 'WIDTH' || nd.op === 'HEIGHT';
    const fill = isOut ? '#00A859' : (isIn ? '#0099CC' : '#FFB800');
    const ink = (isOut || isIn) ? '#FFFFFF' : '#111111';
    boxes.push(
      '<g>' +
      '<rect x="' + nd.x + '" y="' + nd.y + '" width="' + NW + '" height="' + NH + '" fill="var(--surf)" stroke="var(--ink)" stroke-width="2.5" />' +
      '<rect x="' + nd.x + '" y="' + nd.y + '" width="' + NW + '" height="16" fill="' + fill + '" stroke="var(--ink)" stroke-width="1.5" />' +
      '<text x="' + (nd.x + 5) + '" y="' + (nd.y + 11.5) + '" font-size="9" font-weight="900" font-family="monospace" fill="' + ink + '">' + escHtml(nd.op) + '</text>' +
      '<text x="' + (nd.x + 5) + '" y="' + (nd.y + 30) + '" font-size="9" font-weight="700" font-family="monospace" fill="var(--ink)">' + escHtml(nd.id) + '</text>' +
      '</g>'
    );
  }
  return '<div class="wb-vis-card">' +
    '<div class="wb-vis-hdr"><span class="wb-badge t-amber">WIPE GRAPH</span><span class="wb-badge">' + escHtml(meta.family || 'WIPE') + '</span></div>' +
    '<div class="wb-vis-title">' + escHtml(meta.title || meta.name || '') + '</div>' +
    (meta.about ? '<p class="wb-vis-desc">' + escHtml(meta.about) + '</p>' : '') +
    '<svg class="wb-wipe-svg" viewBox="0 0 ' + maxX + ' ' + maxY + '">' +
    '<defs><marker id="wb-arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 8 4 L 0 8 z" fill="var(--ink)"/></marker></defs>' +
    edges.join('') + boxes.join('') +
    '</svg></div>';
}

function renderManualHtml(meta) {
  const about = Array.isArray(meta.about) ? meta.about : [];
  const areas = Array.isArray(meta.areas) ? meta.areas : [];
  return '<div class="wb-vis-card wb-manual-view">' +
    '<div class="wb-vis-hdr"><span class="wb-badge t-cyan">MANUAL</span><span class="wb-badge">' + areas.length + ' AREAS</span></div>' +
    '<div class="wb-vis-title">' + escHtml(meta.title || '') + '</div>' +
    (meta.lead ? '<p class="wb-manual-lead">' + escHtml(meta.lead) + '</p>' : '') +
    about.slice(0, 3).map(p => '<p class="wb-vis-desc">' + escHtml(p) + '</p>').join('') +
    (areas.length ? '<div class="wb-manual-areas">' + areas.slice(0, 8).map(a =>
      '<div class="wb-manual-area"><strong>' + escHtml(a.name || '') + '</strong>' +
      (a.where ? '<div class="wb-manual-where">' + escHtml(a.where) + '</div>' : '') +
      '<p>' + escHtml(a.text || '') + '</p>' +
      (Array.isArray(a.cmds) && a.cmds.length ? '<div class="wb-chips">' + a.cmds.map(c => '<span class="wb-chip">' + escHtml(c) + '</span>').join('') + '</div>' : '') +
      '</div>'
    ).join('') + '</div>' : '') +
  '</div>';
}

function renderCommandCardHtml(method) {
  if (!method) return '';
  return '<div class="wb-vis-card">' +
    '<div class="wb-vis-hdr"><span class="wb-badge t-green">REPL CMD</span></div>' +
    '<div class="wb-vis-title">' + escHtml(method.name || '') + '</div>' +
    '<div class="wb-sig-line">' + escHtml(method.sig || '') + '</div>' +
    (method.example ? '<button type="button" class="p-btn active t-green wb-run-cmd-btn" data-wb-run="' + escHtml(method.example) + '">RUN: ' + escHtml(method.example) + '</button>' : '') +
  '</div>';
}

function renderVisualHtml(opts) {
  const { cat, selId, selName, method, analysis, caretInfo, meta, canReload, code } = opts || {};
  const parts = [];

  // 0. Rich synchronous visual preview for studios, racks, pictures, songs, courses, tutorials, repertoire
  if (root.S88SysPreviews && root.S88SysPreviews.renderSourcePreviewHtml && code &&
      ['studios', 'racks', 'pictures', 'songs', 'courses', 'tutorials', 'repertoire'].includes(String(cat || '').toLowerCase())) {
    const srcPrev = root.S88SysPreviews.renderSourcePreviewHtml(cat, code, Object.assign({ id: selId, name: selName }, meta || {}));
    if (srcPrev) parts.push(srcPrev);
  }

  // 1. Active Call Signature Help
  if (caretInfo && caretInfo.call) {
    const c = caretInfo.call;
    const pHtml = (c.params || []).map((p, i) =>
      '<span class="wb-sig-arg' + (i === c.argIndex ? ' active' : '') + '">' + escHtml(p) + '</span>'
    ).join(', ');
    parts.push(
      '<div class="wb-help-card call">' +
      '<div class="wb-vis-hdr"><span class="wb-badge t-blue">CALL</span><span class="wb-meta-val">ARG ' + (c.argIndex + 1) + '</span></div>' +
      '<div class="wb-sig-line">' + escHtml(c.name) + '(' + pHtml + ')</div>' +
      (c.doc ? '<p class="wb-vis-desc">' + escHtml(c.doc) + '</p>' : '') +
      '</div>'
    );
  }

  // 2. Symbol Under Caret Help
  if (caretInfo && caretInfo.symbol) {
    const s = caretInfo.symbol;
    const tone = s.kind === 'DEF' ? 't-blue' : (s.kind === 'BUILTIN' ? 't-green' : (s.kind === 'DSP' ? 't-cyan' : 't-amber'));
    parts.push(
      '<div class="wb-help-card">' +
      '<div class="wb-vis-hdr"><span class="wb-badge ' + tone + '">' + escHtml(s.kind) + '</span>' +
      (s.lib ? '<span class="wb-meta-val">' + escHtml(s.lib) + '.spl:' + s.line + '</span>' : '') + '</div>' +
      '<div class="wb-sig-line">' + escHtml(s.sig) + '</div>' +
      (s.doc ? '<p class="wb-vis-desc">' + escHtml(s.doc) + '</p>' : '') +
      (s.ex ? '<pre class="wb-mini-ex">' + escHtml(s.ex) + '</pre>' : '') +
      (s.callable ? '<div class="wb-chip-row">' +
        '<button type="button" class="wb-chip act" data-wb-xref="senders" data-wb-sym="' + escHtml(s.name) + '">SENDERS</button>' +
        '<button type="button" class="wb-chip act" data-wb-xref="implementors" data-wb-sym="' + escHtml(s.name) + '">IMPL</button>' +
      '</div>' : '') +
      '</div>'
    );
  }

  // 3. Kind-specific Visual Preview Card
  if (cat === 'micro' && meta && meta.type === 'micro') {
    parts.push(renderFxCardHtml(meta));
  } else if (cat === 'wipes' && meta && meta.type === 'wipes') {
    parts.push(renderWipeGraphHtml(meta));
  } else if (cat === 'manual' && meta && meta.type === 'manual') {
    parts.push(renderManualHtml(meta));
  } else if (cat === 'commands' && method) {
    parts.push(renderCommandCardHtml(method));
  } else if (analysis) {
    const usesHtml = analysis.uses && analysis.uses.length
      ? '<div class="wb-meta-lbl">USES</div><div class="wb-chips">' + analysis.uses.map(u =>
          '<button type="button" class="wb-chip lib" data-wb-jump-lib="' + escHtml(u) + '">' + escHtml(u) + '</button>'
        ).join('') + '</div>'
      : '';
    const paramsHtml = analysis.params && analysis.params.length
      ? '<div class="wb-meta-lbl">PARAMS</div><div class="wb-chips">' + analysis.params.map(p =>
          '<span class="wb-chip param">' + escHtml(p) + '</span>'
        ).join('') + '</div>'
      : '';
    const callsHtml = analysis.outgoingCalls && analysis.outgoingCalls.length
      ? '<div class="wb-meta-lbl">CALLS (' + analysis.outgoingCalls.length + ')</div><div class="wb-chips">' + analysis.outgoingCalls.map(nm =>
          '<button type="button" class="wb-chip call" data-wb-xref="implementors" data-wb-sym="' + escHtml(nm) + '">' + escHtml(nm) + '()</button>'
        ).join('') + '</div>'
      : '';
    parts.push(
      '<div class="wb-vis-card">' +
      '<div class="wb-vis-hdr">' +
        '<span class="wb-badge ' + (canReload ? 't-green' : '') + '">' + (canReload ? 'LIVE HOT-RELOAD' : escHtml(String(cat || 'MODULE').toUpperCase())) + '</span>' +
        '<span class="wb-meta-val">' + analysis.defsCount + ' DEFS · ' + analysis.fullLineCount + 'L</span>' +
      '</div>' +
      '<div class="wb-vis-title">' + escHtml(method ? method.name : (selName || selId || 'MODULE')) + '</div>' +
      (method && method.sig ? '<div class="wb-sig-line">' + escHtml(method.sig) + '</div>' : '') +
      (method && method.protocol ? '<div class="wb-meta-row"><span class="wb-meta-lbl">PROTOCOL</span><span class="wb-chip">' + escHtml(method.protocol) + '</span></div>' : '') +
      usesHtml + paramsHtml + callsHtml +
      '</div>'
    );
  }

  // 4. Quick keymap cheat sheet
  parts.push(
    '<div class="wb-keys-card">' +
    '<div class="wb-meta-lbl">KEYBOARD IDE</div>' +
    '<div class="wb-key-grid">' +
      '<span><kbd>← →</kbd> Panes</span>' +
      '<span><kbd>↑ ↓</kbd> Select</span>' +
      '<span><kbd>↵</kbd> Edit</span>' +
      '<span><kbd>ESC</kbd> Panes</span>' +
      '<span><kbd>TAB</kbd> Complete</span>' +
      '<span><kbd>/</kbd> Filter</span>' +
      '<span><kbd>⌘S</kbd> Accept</span>' +
      '<span><kbd>⌘↵</kbd> Do It</span>' +
    '</div></div>'
  );

  return parts.join('');
}

root.S88Ide = {
  KW_DOCS,
  FN_DOCS,
  DSP_DOCS,
  detectLang,
  buildSymbolIndex,
  analyze,
  renderHighlightedHtml,
  inspectCaret,
  getCompletions,
  renderVisualHtml,
  escHtml,
};
})(window);
