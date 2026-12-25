// The copy lint for the STELLATE 88 screen: node tools/check_copy.js (also run by node tests/commands/run.js, with the
// tooltips and status messages the running screen shows).
// Every string literal in the screen's code (comments skipped) is checked for words that sell instead of say, emoji,
// "//" or "01 -" eyebrows, and "it's not X, it's Y". Tooltips and status lines get the stricter tipFaults(). The real
// names taken out of the machine (tools/real_names.js) are checked with it.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const FILES = () => {
  const out = [];
  const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.js$/.test(f)) out.push(p); } };
  walk(path.join(ROOT, 'ui/os'));
  for (const f of ['ui/stellate.js', 'ui/model.js', 'ui/bridge.js']) out.push(path.join(ROOT, f));
  return out;
};

const CATALOG = path.join('ui', 'os', 'app', 'spl-catalog.js');
const MARKETING = ['elevate', 'unleash', 'supercharge', 'seamless', 'seamlessly', 'intuitive', 'empower', 'empowers', 'unlock', 'unlocks',
  'transform', 'transforms', 'streamline', 'streamlined', 'effortless', 'effortlessly', 'magic', 'magical', 'delightful', 'powerful', 'robust',
  'cutting-edge', 'next-level', 'game-changing', 'revolutionary', 'world-class', 'beautifully'];
const FILLER = ['simply', 'just', 'easily', 'basically', 'actually', 'really', 'perhaps', 'arguably'];
const wordRe = list => new RegExp('\\b(' + list.map(w => w.replace(/-/g, '\\-')).join('|') + ')\\b', 'i');
const MARKET_RE = wordRe(MARKETING), FILLER_RE = wordRe(FILLER);
const EMOJI_RE = /\p{Extended_Pictographic}/u;
// the glyphs the pixel fonts draw on purpose (transport and key symbols, the check mark)
const GLYPHS_OK = /[⌘⇧⌥▶■●○◆◇★☆✓✕←→↑↓↔↕▲▼◀►♪♯♭…·×÷±°]/gu;
const DATA_RE = /^[A-Za-z0-9+/=]{60,}$/; // (a file kept in the code as base64, which may well begin with //)
const SCRIPT_WRITER = path.join('ui', 'os', 'doc', 'song-spl.js'); // (it writes a song as a script: its # lines are the script's comments)
const EYEBROW_RE = /^\s*(\/\/|\d{2}\s*[—–-]\s|#\s)/;
const NOT_X_RE = /\b(it's|it is|this is)\s+not\b[^.]*[—,;]\s*(it's|it is)\b/i;

// faults any user-visible string can have
function faults(s) {
  const out = [];
  const said = s.replace(/\btransform=/g, ''); // (an SVG attribute, not a word said to anyone)
  if (MARKET_RE.test(said)) out.push('marketing word "' + MARKET_RE.exec(said)[1] + '"');
  if (EMOJI_RE.test(s.replace(GLYPHS_OK, ''))) out.push('emoji');
  if (EYEBROW_RE.test(s)) out.push('eyebrow prefix');
  if (NOT_X_RE.test(s)) out.push('"it\'s not X, it\'s Y"');
  return out;
}
// a tooltip or a status line: short, one plain phrase
const TIP_MAX = 80;
// Tooltips allowed past TIP_MAX, by their opening words, each with the reason. Empty: none needs it. (80: at most
// three lines of the tooltip box, with room for the shortcut the registry appends.)
const TIP_LONG = [
];
function tipFaults(s, o = {}) {
  const out = faults(s);
  const body = s.replace(/ \((?:[⌘⇧⌥A-Z0-9 ,+\-\/←→↑↓]|SPACE|ESC|TAB|ENTER|DELETE|BACKSPACE)+\)$/u, ''); // (the shortcut the registry adds)
  if (body.length > TIP_MAX && !TIP_LONG.some(p => body.startsWith(p))) out.push('over ' + TIP_MAX + ' characters (' + body.length + ')');
  const plain = body.replace(/\bJUST\b/g, '').replace(/\bjust(?= intonation\b|, meantone\b)/gi, ''); // (JUST, in capitals, is a tuning's name; just intonation, or just beside meantone, is one)
  if (FILLER_RE.test(plain)) out.push('filler word "' + FILLER_RE.exec(plain)[1] + '"');
  if (/;/.test(body)) out.push('a semicolon');
  if (/—|–| -- /.test(body)) out.push('a dash aside');
  if ((body.match(/:/g) || []).length > 1) out.push('stacked colons');
  if ((body.match(/\(/g) || []).length > 1) out.push('stacked parentheses');
  if (/\((shift|option|alt|cmd)\b|\b(shift|option|alt):/i.test(body)) out.push('a modifier aside (say it plainly, or leave it out)');
  if (!o.status && /^[A-Z][A-Z0-9 \-]{2,}: .*[a-z]{3}/.test(body)) out.push('opens by restating a label');
  return out;
}

// the string literals of a JS source, comments skipped: [{s, line}] (a template's text between its ${})
function literals(src) {
  const out = []; let i = 0, line = 1; const n = src.length;
  const regexOk = () => { let j = i - 1; while (j >= 0 && /\s/.test(src[j])) j--; return j < 0 || /[(,=:[!&|?{};+\-*%<>~^]/.test(src[j]) || /\b(return|typeof|case)$/.test(src.slice(Math.max(0, j - 6), j + 1)); };
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') line++; i++; } i += 2; continue; }
    if (c === '/' && regexOk()) { i++; let cls = false; while (i < n && src[i] !== '\n') { if (src[i] === '\\') { i += 2; continue; } if (src[i] === '[') cls = true; else if (src[i] === ']') cls = false; else if (src[i] === '/' && !cls) break; i++; } i++; continue; }
    if (c === "'" || c === '"' || c === '`') {
      const q = c, l0 = line; let s = ''; i++;
      while (i < n && src[i] !== q) {
        if (src[i] === '\\') { s += src[i + 1] === 'n' ? '\n' : src[i + 1]; i += 2; continue; }
        if (q === '`' && src[i] === '$' && src[i + 1] === '{') { let d = 1; i += 2; s += ' '; while (i < n && d) { if (src[i] === '{') d++; else if (src[i] === '}') d--; i++; } continue; }
        if (src[i] === '\n') line++;
        s += src[i++];
      }
      i++; out.push({ s, line: l0 }); continue;
    }
    i++;
  }
  return out;
}

// the static pass: every literal in the screen's files
function scan() {
  const bad = [];
  for (const f of FILES()) {
    const rel = path.relative(ROOT, f);
    for (const { s, line } of literals(fs.readFileSync(f, 'utf8'))) {
      if (!/[a-z]{2}/i.test(s) || DATA_RE.test(s)) continue;
      if (rel === CATALOG && /^[\w./-]+$/.test(s)) continue; // (a file's name or a function's in the generated index: "transform-lanes" is not said to anyone)
      // (an SPL block kept as written, a mangle's or an effect's: its # lines are the script's comments, not eyebrows;
      // nor is a script's header tag, # @title or # @about, which spl.js metadata() reads)
      const script = (rel === SCRIPT_WRITER && s.startsWith('# ')) || (s.includes('\n') && /^\s*(mangle|effect)\s/m.test(s)) || /^\s*#\s*@(title|icon|about|author|pad|gallery|section|factory|insert|revision)\b/.test(s);
      for (const why of faults(s)) if (!(script && why === 'eyebrow prefix')) bad.push(rel + ':' + line + ' ' + why + ': "' + s.slice(0, 90) + '"');
    }
  }
  // the presets' descriptions, shown in the preset menus
  const pdir = path.join(ROOT, 'ui/presets');
  if (fs.existsSync(pdir)) for (const f of fs.readdirSync(pdir).filter(f => f.endsWith('.json'))) {
    const walk = (v, where) => { if (typeof v === 'string') { if (/[a-z]{2}/i.test(v)) for (const why of faults(v)) bad.push('ui/presets/' + f + ' ' + where + ' ' + why + ': "' + v.slice(0, 90) + '"'); } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, where + '.' + k); };
    walk(JSON.parse(fs.readFileSync(path.join(pdir, f), 'utf8')), '');
  }
  // the real names taken out, anywhere in the machine (tools/real_names.js keeps the list)
  for (const b of require('./real_names.js').scan()) bad.push(b + ': a real name');
  for (const b of require('./real_names.js').shown()) bad.push(b);
  return bad;
}

module.exports = { faults, tipFaults, scan, literals, TIP_MAX };
if (require.main === module) {
  const bad = scan();
  for (const b of bad) console.log(b);
  console.log(bad.length ? bad.length + ' copy faults' : 'copy OK');
  process.exit(bad.length ? 1 : 0);
}
