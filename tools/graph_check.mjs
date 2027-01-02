// Every write to the song that goes round the commands, by file and line. The command registry (ui/os/core/commands.js) is the
// one description of what the system can do (docs/GRAPH.md), so a page changes the song by running a command: C.exec, or
// A.editBy, which finds the command that makes a given change. This reads the pages' code and lists what does neither.
//   node tools/graph_check.mjs             the list, and the count of each file
//   node tools/graph_check.mjs --count     the counts only
//   node tools/graph_check.mjs --loose     what is given to A.editBy or song.edit as a list of changes, not to a command by its name: right for a
//                                          control drawn from the song's shape (a value at a place); an act of its own wants a command
//   node tools/graph_check.mjs --acts      what a page does to the machine itself (sound, transport, files) and not by a command: nothing, in any file
//   node tools/graph_check.mjs --calls     every function of the app (A.) and of the engine (M.) that a page calls and that tools/graph_reads.json does
//                                          not name: under `asks` what only answers (it changes nothing and sounds nothing), under `told` the few that
//                                          do something, each with why no command is missing. Whatever else acts is a command
//   node tools/graph_check.mjs --doors     what a page opens by itself and tools/graph_doors.json does not allow: the browser's sound, its store, a
//                                          microphone or a clipboard, a file. There each file that may says how often and why
//   node tools/graph_check.mjs --json      [{ file, line, kind, text }]
// The commands themselves (ui/os/app, ui/os/core, ui/os/video) are the registry's side and are not read; nor is ui/os/doc, the song's store.
// tests/graph.test.mjs fails on what this finds outside the exceptions (tools/graph_exceptions.json).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), UI = join(ROOT, 'ui');
const SKIP = new Set(['os', 'vendor', 'spl', 'songs', 'docs', 'manual', 'tutorials', 'fonts', 'icons', 'clips', 'generators', 'types', 'presets', 's88engine.js', 's88fit.js']);

/** the page's own code, with what is in comments and strings blanked, so that a word in one is not a write (lines and columns kept) @param {string} src */
export function bare(src) {
  let out = '', i = 0; const n = src.length, blank = (/** @type {string} */ s) => s.replace(/[^\n]+/g, x => ' '.repeat(x.length)), plainRun = /[^'"`/{}]+/y;
  /** @type {number[]} */ const braces = []; // (the ${ }s open: code again until its brace closes)
  const string = (/** @type {string} */ q) => { // from after the quote to after its end, or to a ${
    let j = i; while (j < n && src[j] !== q) { if (src[j] === '\\') j++; else if (q === '`' && src[j] === '$' && src[j + 1] === '{') { out += blank(src.slice(i, j)) + '  '; i = j + 2; braces.push(0); return; } else if (q !== '`' && src[j] === '\n') break; j++; }
    out += blank(src.slice(i, Math.min(n, j))) + (j < n ? src[j] : ''); i = j + 1;
  };
  while (i < n) {
    plainRun.lastIndex = i; const run = plainRun.exec(src); if (run) { out += run[0]; i += run[0].length; continue; }
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { const e = src.indexOf('\n', i), end = e < 0 ? n : e; out += blank(src.slice(i, end)); i = end; }
    else if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2), end = e < 0 ? n : e + 2; out += blank(src.slice(i, end)); i = end; }
    else if (c === '/' && /(^|[=(,:;!&|?{}[\n+]|=>|\breturn)\s*$/.test(out.slice(-24))) { // a regular expression
      let j = i + 1, cls = false; while (j < n && src[j] !== '\n' && (cls || src[j] !== '/')) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; j++; }
      out += blank(src.slice(i, j + 1)); i = j + 1; }
    else if (c === "'" || c === '"' || c === '`') { out += c; i++; string(c); }
    else if (c === '{' && braces.length) { braces[braces.length - 1]++; out += c; i++; }
    else if (c === '}' && braces.length) { if (braces[braces.length - 1]-- === 0) { braces.pop(); out += ' '; i++; string('`'); } else { out += c; i++; } }
    else { out += c; i++; }
  }
  return out;
}

/** what counts as a write round the commands: [kind, what it looks like] @type {[string, RegExp][]} */
export const WRITES = [
  ['ops', /(?:\b(?:Doc|S88Doc)|\bDoc\(\))\s*\.\s*(?:dispatch|fromEngine|engineSong)\b|(?<!function )\bdispatchQuiet\b/g], // the store given changes (also handed on as a function)
  ['song', /(?:\b(?:Doc|S88Doc)|\bDoc\(\))\s*\.\s*load\b|\b(?:A|S88App)\s*\.\s*(?:setSong|replaceSong)\b/g], // another song put in
  ['undo', /(?:\b(?:Doc|S88Doc)|\bDoc\(\))\s*\.\s*(?:undo|redo)\b/g], // edit.undo, edit.redo
  ['front', /\b(?:A|S88App|State|S88State)\s*\.\s*U(?:\.\w+|\[[^\]\n]*\])+\s*(?:=(?![=>])|\+=|-=|\|\|=|\?\?=|\+\+|--|\.(?:push|splice|unshift|pop|shift|sort|reverse)\()|\bdelete\s+(?:A|S88App|State|S88State)\.U\./g], // what is in front, set by hand: C.front says it, or a command
  ['in place', /\b(?:M|S88|root\.S88|window\.S88)\.song(?:\.\w+|\[[^\]\n]*\])*\s*(?:=(?![=>])|\+=|-=|\+\+|--|\.(?:push|splice|unshift|pop|shift|sort|reverse)\()/g], // the song changed where it stands
];
/** changes handed over as changes, for the graph to find the command (the Studio's are editSong and editQuiet) @type {[string, RegExp][]} */
export const LOOSE = [['loose', /(?<!function )\b(?:editSong|editQuiet|editBy)\s*\(|(?<=\.\s*exec\s*\(\s*')song\.edit/g]];
/** what a page does to the machine itself, which a command should do: a list of changes it worked out, a note sounded, the transport, the
 * app around it, a file kept. Starting the audio (M.start) is the browser's own rule, and is not one @type {[string, RegExp][]} */
export const ACTS = [
  ['list', /(?<!function )\bg\.edit\s*\((?!\s*\[\s*(?:W\.S88Ops|root\.S88Ops|O|ops)\.set\()/g],
  ['notes', /\b(?:M|S88)\.(?:noteOn|noteOff|liveNoteOn|liveNoteOff|preview)\s*\(/g],
  ['transport', /\b(?:M|S88)\.transport\.\w+\s*=(?!=)|\bA\.transport\s*\(/g],
  ['engine', /\b(?:M|S88)\.call\s*\(/g],
  ['app', /\b(?:M|S88)\.(?:host|io|files)\??\.\w+\s*\(/g],
  ['kept', /\b(?:L|S88L)\.(?:save\w*|api|exportFile|del\w*)\s*\(/g],
];
/** a function of the app's or the engine's, by its name @type {[string, RegExp][]} */
export const CALLS = [['app', /(?<![\w.$])(?:A|S88App|window\.S88App|root\.S88App|W\.S88App)\s*\??\.\s*[a-zA-Z]\w*(?:\??\.\w+)?\s*(?:\?\.)?\(/g], ['engine', /(?<![\w.$])(?:M|window\.S88|root\.S88|W\.S88)\s*\??\.\s*[a-zA-Z]\w*(?:\??\.\w+)?\s*(?:\?\.)?\(/g]];
/** what a page opens by itself @type {[string, RegExp][]} */
export const DOORS = [
  ['sound', /\bnew\s+(?:\w+\.)?(?:webkit)?(?:Offline)?AudioContext\b|\.create(?:Oscillator|BufferSource|ScriptProcessor|MediaStreamSource)\s*\(|\bnew\s+Audio\s*\(/g],
  ['store', /\blocalStorage\s*\.\s*(?:setItem|removeItem|clear)\s*\(|\bindexedDB\s*\.\s*\w+|\blocalStorage\s*\[[^\]]+\]\s*=(?!=)/g],
  ['device', /\brequestMIDIAccess\s*\(|\bgetUserMedia\s*\(|\bclipboard\.\w+\s*\(|\bgetDisplayMedia\s*\(|\bnew\s+(?:\w+\.)?MediaRecorder\b/g],
  ['file', /\.download\s*=(?!=)|\bshow(?:Open|Save)FilePicker\s*\(/g],
];
/** the name that a call has @param {string} text */
export const called = text => text.replace(/\?/g, '').replace(/^(?:(?:window|root|W)\.)?(?:A|S88App|M|S88)\./, '').replace(/\s*\.?\(.*$/s, '');
/** what the engine, the host and the store are only asked, not told to do */
const ASKED = /^\w+\.call\s*\(\s*(?:'(?:audio(?:Pcm|Reserve|Next)|table\w+|lyricSplit|sungState)'|\.\.\.)|\.(?:host\??\.(?:listPlugins|getParams|onEvent)|io\??\.devices)\s*\(|\.api\s*\(\s*'(?:listSongs|scala)'/;
const json = (/** @type {string} */ f) => JSON.parse(readFileSync(join(ROOT, 'tools', f), 'utf8'));
/** the files that are the machine itself, and no page: tools/graph_reads.json says of each what it is @param {string} file */
export const machine = file => Object.keys(json('graph_reads.json').machine).some(m => (m.endsWith('/') ? file.startsWith(m) : file === m));
/** the pages' files @returns {string[]} */
export function files(dir = UI) {
  return readdirSync(dir).sort().flatMap(name => { if (dir === UI && SKIP.has(name)) return []; const p = join(dir, name); return statSync(p).isDirectory() ? files(p) : /\.js$/.test(name) ? [p] : []; });
}
/** @typedef {{ file: string, line: number, kind: string, text: string }} Write */
/** the other names that a file has for one of the system's: `const d = window.S88Doc`, `doc = () => root.S88Doc`, `{ S88Doc: D }`
 * @param {string} code @param {string} name @returns {string[]} each as it is written where it is used: d, doc() */
const aliases = (code, name) => !code.includes(name) ? [] : [...code.matchAll(new RegExp('\\b(\\w+)\\s*=\\s*(\\(\\s*\\)\\s*=>\\s*)?\\(?\\s*(?:\\w+\\.)*' + name + '\\b(?!\\s*[.(\\[?])|\\b' + name + '\\s*:\\s*(\\w+)\\b', 'g'))].map(m => m[3] || m[1] + (m[2] ? '()' : ''));
/** the code with each such name written as the system's own, and where each place of it was @param {string} code @returns {{ code: string, back: (i: number) => number }} */
const plain = code => {
  /** @type {Map<string, string>} */ const own = new Map();
  for (const [name, as] of [['S88Doc', 'Doc'], ['S88App', 'A'], ['S88', 'M'], ['S88State', 'State']]) for (const a of aliases(code, name)) if (a !== as) own.set(a, as);
  if (!own.size) return { code, back: i => i };
  const re = new RegExp('(?<![\\w.$])(' + [...own.keys()].sort((a, b) => b.length - a.length).map(k => k.replace('()', '\\(\\)')).join('|') + ')(?=\\s*\\??\\.)', 'g');
  /** @type {[number, number][]} how far the text has moved, from where on */ const moved = []; let shift = 0;
  const out = code.replace(re, (m, _n, at) => { const as = /** @type {string} */ (own.get(m)); shift += as.length - m.length; moved.push([at + m.length + shift, shift]); return as; });
  return { code: out, back: i => { let by = 0; for (const [from, n] of moved) { if (from > i) break; by = n; } return i - by; } };
};
/** a file's code as it is looked through, read once for all that is looked for @type {Map<string, { code: string, back: (i: number) => number, lines: string[], at: number[] }>} */
const seen = new Map();
const through = (/** @type {string} */ src) => {
  let x = seen.get(src); if (x) return x;
  const said = bare(src), at = [0]; for (let i = said.indexOf('\n'); i >= 0; i = said.indexOf('\n', i + 1)) at.push(i + 1);
  seen.set(src, x = { ...plain(said), lines: src.split('\n'), at }); return x;
};
/** the writes of one file's code @param {string} file @param {string} src @param {[string, RegExp][]} [kinds] @returns {Write[]} */
export function read(file, src, kinds = WRITES) {
  const { code, back, lines, at } = through(src);
  const lineOf = (/** @type {number} */ i) => { let a = 0, b = at.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (at[m] <= i) a = m; else b = m - 1; } return a + 1; };
  /** @type {Write[]} */ const out = [];
  for (const [kind, re] of kinds) for (const m of code.matchAll(re)) { const i = back(m.index), line = lineOf(i), col = i - at[line - 1]; out.push({ file, line, kind, text: lines[line - 1].slice(col, col + 110).trim() }); }
  return out.filter(w => kinds !== ACTS || !ASKED.test(w.text)).sort((a, b) => a.line - b.line);
}
/** every write round the commands, in every page @returns {Write[]} */
export const writes = (/** @type {[string, RegExp][]} */ kinds = WRITES) => files().flatMap(p => read(relative(ROOT, p), readFileSync(p, 'utf8'), kinds));

/** what the pages do to the machine without a command @returns {Write[]} */
export const acted = () => writes(ACTS).filter(w => !machine(w.file));
/** the functions of the app and the engine that the pages call and that nobody has said only answer @returns {Write[]} */
export const unsaid = () => { const r = json('graph_reads.json'); return writes(CALLS).filter(w => !machine(w.file) && !r.asks[w.kind].includes(called(w.text)) && !r.told[w.kind][called(w.text)]); };
/** the doors that are opened and not allowed, and those allowed and not there: [file, how many there are, how many it may have] @returns {[string, number, number][]} */
export const doors = () => {
  const allowed = json('graph_doors.json'), /** @type {Record<string, number>} */ is = {}; for (const w of writes(DOORS)) if (!machine(w.file)) is[w.file] = (is[w.file] || 0) + 1;
  return [...new Set([...Object.keys(is), ...Object.keys(allowed)])].map(f => /** @type {[string, number, number]} */ ([f, is[f] || 0, allowed[f]?.opens || 0])).filter(([, a, b]) => a !== b);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const flag = process.argv[2], has = (/** @type {string} */ f) => process.argv.includes(f), over = has('--doors') ? new Set(doors().map(([f]) => f)) : new Set();
  const [all, words] = has('--calls') ? [unsaid(), 'calls of a function that tools/graph_reads.json does not name']
    : has('--doors') ? [writes(DOORS).filter(w => over.has(w.file)), 'doors in files that open more, or fewer, than tools/graph_doors.json allows']
    : has('--acts') ? [acted(), 'things done to the machine without a command']
    : has('--loose') ? [writes(LOOSE), 'lists of changes, not commands by name'] : [writes(), 'writes to the song that go round the commands'];
  if (flag === '--json') console.log(JSON.stringify(all, null, 1));
  else {
    if (flag !== '--count') for (const w of all) console.log(w.file + ':' + w.line + '  ' + w.kind + '  ' + w.text);
    const by = new Map(); for (const w of all) by.set(w.file, (by.get(w.file) || 0) + 1);
    console.log((flag === '--count' ? '' : '\n') + [...by].sort((a, b) => b[1] - a[1]).map(([f, n]) => String(n).padStart(5) + '  ' + f).join('\n') + '\n' + String(all.length).padStart(5) + '  ' + words);
  }
}
