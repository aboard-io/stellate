// STELLATE 88 — Smalltalk System Browser IDE Engine (window.S88Ide)
// Pure analysis, syntax highlighting, caret help, autocomplete & visual previews.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const KW_DOCS = {
  let:      { sig: 'let name = expr', get desc() { return msg('spl-word-let'); }, ex: 'let x = 42' },
  def:      { sig: 'def name(a, b) ... end', get desc() { return msg('spl-word-def'); }, ex: 'def add(a, b)\n  return a + b\nend' },
  return:   { sig: 'return expr', get desc() { return msg('spl-word-return'); }, ex: 'return clamp(v, 0, 127)' },
  end:      { sig: 'end', get desc() { return msg('spl-word-end'); }, ex: 'if x > 0\n  x = x - 1\nend' },
  if:       { sig: 'if cond ... elif ... else ... end', get desc() { return msg('spl-word-if'); }, ex: 'if n == 0\n  return "rest"\nelif n < 60\n  return "low"\nelse\n  return "high"\nend' },
  elif:     { sig: 'elif cond', get desc() { return msg('spl-word-elif'); }, ex: 'elif x == 2' },
  else:     { sig: 'else', get desc() { return msg('spl-word-else'); }, ex: 'else\n  return 0\nend' },
  for:      { sig: 'for x in list ... end', get desc() { return msg('spl-word-for'); }, ex: 'for n in 0..8\n  push(out, n * 2)\nend' },
  in:       { sig: 'for x in seq', get desc() { return msg('spl-word-in'); }, ex: 'for k in keys(m)' },
  while:    { sig: 'while cond ... end', get desc() { return msg('spl-word-while'); }, ex: 'while i < len(xs)\n  i = i + 1\nend' },
  by:       { sig: 'a..b by step', get desc() { return msg('spl-word-by'); }, ex: 'for s in 0..64 by 16\n  push(bars, s)\nend' },
  repeat:   { sig: 'repeat n ... end', get desc() { return msg('spl-word-repeat'); }, ex: 'repeat 4\n  push(bar, 1)\nend' },
  oversample: { sig: 'oversample 2 ... end', get desc() { return msg('spl-word-oversample'); }, ex: 'oversample 4\n  left = saturate(left * drive)\nend' },
  break:    { sig: 'break', get desc() { return msg('spl-word-break'); }, ex: 'if x == 0\n  break\nend' },
  continue: { sig: 'continue', get desc() { return msg('spl-word-continue'); }, ex: 'if x < 0\n  continue\nend' },
  use:      { sig: 'use "library"', get desc() { return msg('spl-word-use'); }, ex: 'use "theory"' },
  and:      { sig: 'a and b', get desc() { return msg('spl-word-and'); }, ex: 'if a > 0 and b > 0' },
  or:       { sig: 'a or b', get desc() { return msg('spl-word-or'); }, ex: 'let v = x or 0' },
  not:      { sig: 'not expr', get desc() { return msg('spl-word-not'); }, ex: 'if not playing' },
  true:     { sig: 'true', get desc() { return msg('spl-word-true'); }, ex: 'let active = true' },
  false:    { sig: 'false', get desc() { return msg('spl-word-false'); }, ex: 'let muted = false' },
  none:     { sig: 'none', get desc() { return msg('spl-word-none'); }, ex: 'let v = st.foo ?? 0' },
  say:      { sig: 'say expr', get desc() { return msg('spl-word-say'); }, ex: 'say "BPM " + str(song.bpm)' },
  fail:     { sig: 'fail "message"', get desc() { return msg('spl-word-fail'); }, ex: 'fail "Bad track index"' },
  song:     { sig: 'song', get desc() { return msg('spl-word-song'); }, ex: 'say song.bpm' },
  here:     { sig: 'here', get desc() { return msg('spl-word-here'); }, ex: 'say here.track' },
};

const FN_DOCS = {
  abs:       { sig: 'abs(x)', get desc() { return msg('spl-word-abs'); } },
  all:       { sig: 'all(list)', get desc() { return msg('spl-word-all'); } },
  any:       { sig: 'any(list)', get desc() { return msg('spl-word-any'); } },
  atan2:     { sig: 'atan2(y, x)', get desc() { return msg('spl-word-atan2'); } },
  ceil:      { sig: 'ceil(x)', get desc() { return msg('spl-word-ceil'); } },
  clamp:     { sig: 'clamp(x, lo, hi)', get desc() { return msg('spl-word-clamp'); } },
  copy:      { sig: 'copy(v)', get desc() { return msg('spl-word-copy'); } },
  cos:       { sig: 'cos(rad)', get desc() { return msg('spl-word-cos'); } },
  exp:       { sig: 'exp(x)', get desc() { return msg('spl-word-exp'); } },
  fill:      { sig: 'fill(n, val)', get desc() { return msg('spl-word-fill'); } },
  filter:    { sig: 'filter(list, fn)', get desc() { return msg('spl-word-filter'); } },
  find:      { sig: 'find(str, sub)', get desc() { return msg('spl-word-find'); } },
  float32:   { sig: 'float32(x)', get desc() { return msg('spl-word-float32'); } },
  floor:     { sig: 'floor(x)', get desc() { return msg('spl-word-floor'); } },
  has:       { sig: 'has(map, key)', get desc() { return msg('spl-word-has'); } },
  index:     { sig: 'index(list, val)', get desc() { return msg('spl-word-index'); } },
  join:      { sig: 'join(list, sep)', get desc() { return msg('spl-word-join'); } },
  keys:      { sig: 'keys(map)', get desc() { return msg('spl-word-keys'); } },
  knobvalue: { sig: 'knobvalue(ctrl, raw)', get desc() { return msg('spl-word-knobvalue'); } },
  len:       { sig: 'len(seq)', get desc() { return msg('spl-word-len'); } },
  list:      { sig: 'list(...items)', get desc() { return msg('spl-word-list'); } },
  log:       { sig: 'log(x)', get desc() { return msg('spl-word-log'); } },
  log2:      { sig: 'log2(x)', get desc() { return msg('spl-word-log2'); } },
  lower:     { sig: 'lower(s)', get desc() { return msg('spl-word-lower'); } },
  map:       { sig: 'map(list, fn)', get desc() { return msg('spl-word-map'); } },
  max:       { sig: 'max(a, b, ...)', get desc() { return msg('spl-word-max'); } },
  min:       { sig: 'min(a, b, ...)', get desc() { return msg('spl-word-min'); } },
  num:       { sig: 'num(x)', get desc() { return msg('spl-word-num'); } },
  pick:      { sig: 'pick(list)', get desc() { return msg('spl-word-pick'); } },
  pop:       { sig: 'pop(list)', get desc() { return msg('spl-word-pop'); } },
  pow:       { sig: 'pow(a, b)', get desc() { return msg('spl-word-pow'); } },
  push:      { sig: 'push(list, val)', get desc() { return msg('spl-word-push'); } },
  rand:      { sig: 'rand()', get desc() { return msg('spl-word-rand'); } },
  randint:   { sig: 'randint(lo, hi)', get desc() { return msg('spl-word-randint'); } },
  reverse:   { sig: 'reverse(list)', get desc() { return msg('spl-word-reverse'); } },
  round:     { sig: 'round(x)', get desc() { return msg('spl-word-round'); } },
  seed:      { sig: 'seed(n)', get desc() { return msg('spl-word-seed'); } },
  sign:      { sig: 'sign(x)', get desc() { return msg('spl-word-sign'); } },
  sin:       { sig: 'sin(rad)', get desc() { return msg('spl-word-sin'); } },
  slice:     { sig: 'slice(seq, a, b)', get desc() { return msg('spl-word-slice'); } },
  sort:      { sig: 'sort(list)', get desc() { return msg('spl-word-sort'); } },
  split:     { sig: 'split(s, sep)', get desc() { return msg('spl-word-split'); } },
  sqrt:      { sig: 'sqrt(x)', get desc() { return msg('spl-word-sqrt'); } },
  str:       { sig: 'str(x)', get desc() { return msg('spl-word-str'); } },
  sum:       { sig: 'sum(list)', get desc() { return msg('spl-word-sum'); } },
  tan:       { sig: 'tan(rad)', get desc() { return msg('spl-word-tan'); } },
  trim:      { sig: 'trim(s)', get desc() { return msg('spl-word-trim'); } },
  type:      { sig: 'type(x)', get desc() { return msg('spl-word-type'); } },
  upper:     { sig: 'upper(s)', get desc() { return msg('spl-word-upper'); } },
};

const DSP_DOCS = {
  effect:    { sig: 'effect NAME ... end', get desc() { return msg('spl-word-effect'); } },
  knob:      { sig: 'knob NAME = 0..100', get desc() { return msg('spl-word-knob'); } },
  line:      { sig: 'line name = seconds', get desc() { return msg('spl-word-line'); } },
  control:   { sig: 'control KNOB "Label" scale lo hi "unit" "help"', get desc() { return msg('spl-word-control'); } },
  handle:    { sig: 'handle KNOB dir', get desc() { return msg('spl-word-handle'); } },
  picture:   { sig: 'picture kind', get desc() { return msg('spl-word-picture'); } },
  faceplate: { sig: 'faceplate "Title"', get desc() { return msg('spl-word-faceplate'); } },
  meter:     { sig: 'meter kind', get desc() { return msg('spl-word-meter'); } },
  scope:     { sig: 'scope mode', get desc() { return msg('spl-word-scope'); } },
  signal:    { sig: 'signal kind', get desc() { return msg('spl-word-signal'); } },
  about:     { sig: 'about "Description"', get desc() { return msg('spl-word-about'); } },
  left:      { sig: 'left = expr', get desc() { return msg('spl-word-left'); } },
  right:     { sig: 'right = expr', get desc() { return msg('spl-word-right'); } },
  sinTurns:  { sig: 'sinTurns(turns)', get desc() { return msg('spl-word-sin-turns'); } },
  cosTurns:  { sig: 'cosTurns(turns)', get desc() { return msg('spl-word-cos-turns'); } },
  beatPhase: { sig: 'beatPhase(beats)', get desc() { return msg('spl-word-beat-phase'); } },
  scaled:    { sig: 'scaled(KNOB)', get desc() { return msg('spl-word-scaled'); } },
  lowpass:   { sig: 'lowpass(sig, hz, q)', get desc() { return msg('spl-word-lowpass'); } },
  highpass:  { sig: 'highpass(sig, hz, q)', get desc() { return msg('spl-word-highpass'); } },
  bandpass:  { sig: 'bandpass(sig, hz, q)', get desc() { return msg('spl-word-bandpass'); } },
  allpass:   { sig: 'allpass(sig, hz, q)', get desc() { return msg('spl-word-allpass'); } },
  read:      { sig: 'read(line, samples)', get desc() { return msg('spl-word-read'); } },
  write:     { sig: 'write(line, val)', get desc() { return msg('spl-word-write'); } },
  delay:     { sig: 'delay(line, val, samp)', get desc() { return msg('spl-word-delay'); } },
};

const DSP_DIRECTIVES = new Set(['effect', 'knob', 'line', 'control', 'handle', 'picture', 'faceplate', 'meter', 'scope', 'signal', 'about', 'switch', 'mark', 'stereo', 'family', 'main', 'group', 'live', 'listen', 'preset', 'input', 'beside']);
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
      const c = 'music';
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
          if (ep && !ep.ok && !/WHAT IS|UNKNOWN|THERE IS NO/.test(String(ep.error || '').toUpperCase())) {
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

// the commands and their arguments, from the graph: in a script with a host of its own, a command's name is not checked
const commandCheck = () => { const A = root.S88App; return A && A.splHost && root.S88Spl.commandCheck ? A.splHost.inspect : undefined; };

// what is left over or wrong in a script that parses (the linter's: ui/os/core/spl-lint.js), from the graph and the
// functions each library gives (the catalogue), with nothing fetched and nothing run
function notes(src) {
  const A = root.S88App, C = root.S88C, S = root.S88Spl;
  if (!String(src).trim() || !A?.splLibraries || !C || !S || !root.S88SplLint) return [];
  const gives = (name, seen = new Set()) => {
    if (/^fx-/.test(name)) return new Map([[name.replace('-', '_'), { params: null, ps: null, from: name }]]);
    const lib = A.splLibraries[name];
    if (!lib) return null;
    if (seen.has(name)) return new Map();
    seen.add(name);
    const out = new Map();
    for (const u of lib.uses || []) for (const [f, d] of gives(u, seen) || []) out.set(f, d);
    for (const f of Object.keys(lib.funcs || {})) out.set(f, { params: null, ps: null, from: name });
    return out;
  };
  return root.S88SplLint.lint(src, {
    parse: S.parse, gives, builtins: S.FUNCS, near: S.nearby,
    command: id => (A.splHost.has(id) ? { args: C.argsOf(id), asks: true } : null),
    commands: () => C.all().map(c => c.id),
  });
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
    const pr = root.S88Spl.parse(candidate, commandCheck());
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

const APP_DOCS = {
  app_meta:       { sig: 'app_meta(id, title, about, shell, color, kits)', get desc() { return msg('spl-app-doc-app-meta'); } },
  app_def:        { sig: 'app_def(meta, state, voices, fx, layout, rules, bindings)', get desc() { return msg('spl-app-doc-app-def'); } },
  row:            { sig: 'row(items)', get desc() { return msg('spl-app-doc-row'); } },
  col:            { sig: 'col(items)', get desc() { return msg('spl-app-doc-col'); } },
  card:           { sig: 'card(title, body)', get desc() { return msg('spl-app-doc-card'); } },
  tab_item:       { sig: 'tab_item(label, body)', get desc() { return msg('spl-app-doc-tab-item'); } },
  tabs_view:      { sig: 'tabs_view(items)', get desc() { return msg('spl-app-doc-tabs-view'); } },
  grid_view:      { sig: 'grid_view(cols, items)', get desc() { return msg('spl-app-doc-grid-view'); } },
  ui_slider:      { sig: 'ui_slider(key, label, min_val, max_val, step, value)', get desc() { return msg('spl-app-doc-ui-slider'); } },
  ui_choice:      { sig: 'ui_choice(key, label, options, value)', get desc() { return msg('spl-app-doc-ui-choice'); } },
  ui_picker:      { sig: 'ui_picker(key, label, options, value)', get desc() { return msg('spl-app-doc-ui-picker'); } },
  ui_toggle:      { sig: 'ui_toggle(key, label, value)', get desc() { return msg('spl-app-doc-ui-toggle'); } },
  ui_field:       { sig: 'ui_field(key, label, value, placeholder)', get desc() { return msg('spl-app-doc-ui-field'); } },
  ui_steps:       { sig: 'ui_steps(key, label, count, value)', get desc() { return msg('spl-app-doc-ui-steps'); } },
  ui_keyboard:    { sig: 'ui_keyboard(key, label, low, octaves)', get desc() { return msg('spl-app-doc-ui-keyboard'); } },
  ui_xy:          { sig: 'ui_xy(x_key, y_key, label)', get desc() { return msg('spl-app-doc-ui-xy'); } },
  ui_button:      { sig: 'ui_button(label, action)', get desc() { return msg('spl-app-doc-ui-button'); } },
  ui_text:        { sig: 'ui_text(value)', get desc() { return msg('spl-app-doc-ui-text'); } },
  factory_voice:  { sig: 'factory_voice(id, name, voice_a, voice_b, blend, resonator)', get desc() { return msg('spl-app-doc-factory-voice'); } },
  model_voice:    { sig: 'model_voice(id, name, exciter, body, radiator, touch, ring)', get desc() { return msg('spl-app-doc-model-voice'); } },
  rack_voice:     { sig: 'rack_voice(id, name, modules, cables)', get desc() { return msg('spl-app-doc-rack-voice'); } },
  synth_voice:    { sig: 'synth_voice(id, name, preset, cutoff, res, drive)', get desc() { return msg('spl-app-doc-synth-voice'); } },
  fx_lab:         { sig: 'fx_lab(id, lab, mix, params)', get desc() { return msg('spl-app-doc-fx-lab'); } },
  fx_chain:       { sig: 'fx_chain(items)', get desc() { return msg('spl-app-doc-fx-chain'); } },
  view_factory:   { sig: 'view_factory(title, voice_id)', get desc() { return msg('spl-app-doc-view-factory'); } },
  view_model:     { sig: 'view_model(title, voice_id)', get desc() { return msg('spl-app-doc-view-model'); } },
  view_rack:      { sig: 'view_rack(title, voice_id)', get desc() { return msg('spl-app-doc-view-rack'); } },
  view_lab:       { sig: 'view_lab(title, lab)', get desc() { return msg('spl-app-doc-view-lab'); } },
  view_score:     { sig: 'view_score(title, clef, bars)', get desc() { return msg('spl-app-doc-view-score'); } },
  view_physics:   { sig: 'view_physics(title, scene)', get desc() { return msg('spl-app-doc-view-physics'); } },
  view_scope:     { sig: 'view_scope(title, mode)', get desc() { return msg('spl-app-doc-view-scope'); } },
  view_sampler:   { sig: 'view_sampler(title, max_seconds)', get desc() { return msg('spl-app-doc-view-sampler'); } },
  view_fifths:    { sig: 'view_fifths(title, key_name)', get desc() { return msg('spl-app-doc-view-fifths'); } },
  view_chords:    { sig: 'view_chords(title, prog)', get desc() { return msg('spl-app-doc-view-chords'); } },
  view_mixer:     { sig: 'view_mixer(title)', get desc() { return msg('spl-app-doc-view-mixer'); } },
  view_stage:     { sig: 'view_stage(title)', get desc() { return msg('spl-app-doc-view-stage'); } },
  view_transport: { sig: 'view_transport(title, bpm)', get desc() { return msg('spl-app-doc-view-transport'); } },
  view_export:    { sig: 'view_export(title, formats)', get desc() { return msg('spl-app-doc-view-export'); } },
  act_play:       { sig: 'act_play(bpm)', get desc() { return msg('spl-app-doc-act-play'); } },
  act_stop:       { sig: 'act_stop()', get desc() { return msg('spl-app-doc-act-stop'); } },
  act_note:       { sig: 'act_note(track, midi, vel)', get desc() { return msg('spl-app-doc-act-note'); } },
  act_chord:      { sig: 'act_chord(track, notes, vel)', get desc() { return msg('spl-app-doc-act-chord'); } },
  act_set:        { sig: 'act_set(key, value)', get desc() { return msg('spl-app-doc-act-set'); } },
  act_toggle:     { sig: 'act_toggle(key)', get desc() { return msg('spl-app-doc-act-toggle'); } },
  act_cmd:        { sig: 'act_cmd(cmd, args)', get desc() { return msg('spl-app-doc-act-cmd'); } },
  act_export:     { sig: 'act_export(format)', get desc() { return msg('spl-app-doc-act-export'); } },
  act_open_daw:   { sig: 'act_open_daw(room)', get desc() { return msg('spl-app-doc-act-open-daw'); } },
  on_change:      { sig: 'on_change(key, action)', get desc() { return msg('spl-app-doc-on-change'); } },
  on_beat:        { sig: 'on_beat(every, target, value)', get desc() { return msg('spl-app-doc-on-beat'); } },
  on_key:         { sig: 'on_key(key, action)', get desc() { return msg('spl-app-doc-on-key'); } },
  on_impact:      { sig: 'on_impact(source, action)', get desc() { return msg('spl-app-doc-on-impact'); } },
  factory_view:   { sig: 'factory_view(title, voice_id)', get desc() { return msg('spl-app-doc-factory-view'); } },
  model_view:     { sig: 'model_view(title, voice_id)', get desc() { return msg('spl-app-doc-model-view'); } },
  score_view:     { sig: 'score_view(title, clef, bars)', get desc() { return msg('spl-app-doc-score-view'); } },
  lab_view:       { sig: 'lab_view(title, lab)', get desc() { return msg('spl-app-doc-lab-view'); } },
  physics_view:   { sig: 'physics_view(title, scene)', get desc() { return msg('spl-app-doc-physics-view'); } },
  scope_view:     { sig: 'scope_view(title, mode)', get desc() { return msg('spl-app-doc-scope-view'); } },
  sampler_view:   { sig: 'sampler_view(title, max_seconds)', get desc() { return msg('spl-app-doc-sampler-view'); } },
  transport_bar:  { sig: 'transport_bar(title, bpm)', get desc() { return msg('spl-app-doc-transport-bar'); } },
  export_bar:     { sig: 'export_bar(title, formats)', get desc() { return msg('spl-app-doc-export-bar'); } },
};

function lookupDoc(name, symMap, lang) {
  if (!name) return null;
  const bare = name.includes('.') ? name.split('.').pop() : name;
  if (symMap && symMap.has(name)) {
    const d = symMap.get(name);
    return { kind: 'DEF', name: d.name, sig: d.sig, params: d.params, doc: d.doc || ('Defined in ' + d.lib + '.spl (line ' + d.line + ').'), lib: d.lib, cat: d.cat, line: d.line, callable: true };
  }
  if (Object.hasOwn(APP_DOCS, name)) {
    const a = APP_DOCS[name];
    const pm = /\(([^)]*)\)/.exec(a.sig);
    return { kind: 'APP', name, sig: a.sig, params: pm ? parseParamsList(pm[1]) : [], doc: a.desc, callable: true };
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
  const specs = root.S88Repl ? root.S88Repl.specs() : [];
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
    const baseLibs = (br && Array.isArray(br.LIB_NAMES)) ? br.LIB_NAMES : [];
    const libs = [...new Set(['app', 'sdk', ...baseLibs])];
    const items = libs
      .filter(l => l.toLowerCase().startsWith(word.toLowerCase()))
      .map(l => ({ label: l, kind: 'LIB', sig: 'use "' + l + '"', insert: l.slice(word.length), doc: l === 'app' ? msg('spl-app-lib-doc') : l === 'sdk' ? msg('spl-sdk-lib-doc') : msg('spl-lib-doc') }))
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
  // App Builder & SDK helpers
  for (const [k, v] of Object.entries(APP_DOCS)) add(k, 'APP', v.sig, v.desc, 4);
  // Builtins
  for (const [k, v] of Object.entries(FN_DOCS)) add(k, 'FN', v.sig, v.desc, 5);
  // DSP directives / fns
  if (lang === 'dsp') {
    for (const [k, v] of Object.entries(DSP_DOCS)) add(k, 'DSP', v.sig, v.desc, 3);
  }
  // Keywords
  for (const [k, v] of Object.entries(KW_DOCS)) add(k, 'KW', v.sig, v.desc, 6);

  pool.sort((a, b) => (a.prio - b.prio) || a.label.localeCompare(b.label));
  // what tends to come here in the SPL there is (ui/spl-next.js), first; then the rest as they were
  const likely = lang === 'spl' && root.S88SplNext ? root.S88SplNext.next(src.slice(0, pos), { most: 10, names: true }) : [];
  if (!likely.length) return { word, replace: 0, items: pool.slice(0, 14) };
  const by = new Map(pool.map(x => [x.label, x])), first = likely.map(x => by.get(x.word) || { label: x.word, kind: 'NEXT', sig: x.word, doc: 'Often comes here', insert: x.word.startsWith(word) ? x.word.slice(word.length) : x.word, replace: x.word.startsWith(word) ? 0 : word.length, prio: 0 });
  return { word, replace: 0, items: first.concat(pool.filter(x => !first.includes(x))).slice(0, 14) };
}

root.S88Ide = {
  KW_DOCS,
  FN_DOCS,
  DSP_DOCS,
  APP_DOCS,
  detectLang,
  buildSymbolIndex,
  analyze,
  notes,
  renderHighlightedHtml,
  inspectCaret,
  getCompletions,
  escHtml,
};
})(window);
