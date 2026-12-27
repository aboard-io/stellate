// STELLATE 88: the words SPL scripts show people, found and kept in one list for translation. The scripts stay
// in English; on deploy a translator (an LLM, all at once) turns ui/spl/strings.json into strings.LANG.json, and
// --apply writes a translated copy of ui/spl for that language. Nothing here runs a script.
//
//   node tools/spl_strings.mjs            write ui/spl/strings.json (the words, an id each, where each is used)
//   node tools/spl_strings.mjs --check    fail if it is stale (a script's words changed without it)
//   node tools/spl_strings.mjs --apply LANG TABLE OUT   copy ui/spl to OUT with TABLE's words ({id: text}) in place,
//                                         and ui/wipes, ui/transitions and ui/backdrops beside it (OUT/../wipes ...: index
//                                         them with S88_SPL, S88_WIPES, S88_TRANSITIONS and S88_BACKDROPS)
//   node tools/spl_strings.mjs --build LANG TABLE OUT   all a translated deploy needs, as files to lay over ui/: OUT/spl,
//                                         OUT/wipes, OUT/transitions, OUT/backdrops and the screen's catalog, pictures
//                                         and voices made from them
//   node tools/spl_strings.mjs --pseudo OUT   a pseudo-translated copy (every word bracketed and lengthened by a
//                                         third), to see that the scripts still read and run with other words
//
// A ROM wipe (ui/wipes/NN-name.json), a transition (ui/transitions/NAME.json) and a backdrop (ui/backdrops/NN-name.json)
// are data: a wipe's words are its title and about, kept as wipes/NN-name:1 @title and :2 @about; a transition's its
// about (transitions/NAME:2 @about); a backdrop's its about (backdrops/NN-name:3 @about, :2 with no preset): the lines
// they stood on when they were scripts.
// What counts as words, by where a string stands (a name is not words: a module, a jack, a command, a note):
//   say and fail; the @title, @about and @module tags; a map's value under a key in WORDS (title:, ask:, tip: ...);
//   an argument to a def (in the script or a library it uses) whose parameter is named in WORDS; a command's
//   argument named in WORDS (label=, tip=); a let whose name is in WORDS (let title = ...). {name} in a string is a placeholder the translation keeps.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SPL = path.join(ROOT, 'ui', 'spl'), TUTORIALS = path.join(ROOT, 'ui', 'tutorials'), OUT = path.join(SPL, 'strings.json');
/** the kinds that are data, not scripts: where each is, and its words ([text, line, how]) */
/** @type {Record<string, { dir: string, words: (d: any, src: string) => [string, number, string][], view?: boolean }>} */
const DATA = {
  // a Loss Studio panel: the words of the script Script shows for it, found as a script's are, each on the line of the
  // JSON file that holds it
  loss: { dir: path.join(ROOT, 'ui', 'loss'), words: (d, src) => viewWords(S.lossScript(d), 'loss', src), view: true },
  wipes: { dir: path.join(ROOT, 'ui', 'wipes'), words: d => [[d.title, 1, '@title'], [d.about, 2, '@about']] },
  transitions: { dir: path.join(ROOT, 'ui', 'transitions'), words: d => [[d.about, 2, '@about']] },
  backdrops: { dir: path.join(ROOT, 'ui', 'backdrops'), words: d => [[d.about, d.preset != null ? 3 : 2, '@about']] },
};
export const WORDS = new Set(['title', 'about', 'goal', 'ask', 'recap', 'done', 'miss', 'late', 'linked', 'added', 'removed', 'label', 'tip',
  'text', 'hint', 'message', 'prompt', 'task', 'intro', 'finish', 'why', 'fix', 'caption', 'question', 'answer', 'summary', 'detail', 'help',
  'guide', 'listen', 'listenFor', 'play', 'left', 'right', 'touch']);
const HINT_MAPS = new Set(['hints', 'labels', 'tips']); // (a map of words by key: every string in it is words)
// the hosts' own functions that take words (no def to read their parameters from)
const TAGS = /^#\s*@(title|about|module|focus|gallery|section)\s+(.+)$/, STUDY = /^#\s*@study\s+\d+\s+(.+)$/;
// How long a string may be where it is shown, as tools/spl_catalog.mjs checks it: [where (a script id or a prefix
// of one), how it was found, the most characters]. A string used in several places keeps the shortest; --apply
// refuses a translation longer than that, and --pseudo pads only up to it.
const LIMITS = /** @type {[string, string, number][]} */ ([
  ['', '@title', 40], ['', '@about', 180], ['', '@gallery', 24], ['', '@section', 20], ['', 'design.control label=', 16], ['', 'design.control tip=', 140], // (S88Spl.metadata, S88Effect)
  ['studios/tool-', '@about', 80],
  ['clip-mangles/', 'slider(label)', 12], ['clip-mangles/', 'choice(label)', 12], // (tools/clip_panel.mjs)
  ['libraries/studios', 'map:title', 12], ['libraries/studios', 'map:play', 80], ['libraries/studios', 'map:hint', 160],
  ['libraries/studios', 'map:label', 10], ['libraries/studios', 'map:labels', 14],
  ['loss/', 'map:tip', 80], ['loss/', 'map:label', 12], ['loss/machines', 'map:title', 16],
  ['loss/machines', 'map:hint', 104], ['loss/machines', 'map:detail', 104], ['loss/machines', 'map:listenFor', 104],
]);
const limitOf = (/** @type {string} */ where) => { const [id, ...rest] = where.split(' '), how = rest.join(' '); let max = Infinity;
  for (const [at, h, n] of LIMITS) if (id.replace(/:\d+$/, '').startsWith(at) && how === h) max = Math.min(max, n); return max; };

const ctx = { window: {}, console }; ctx.window.window = ctx.window; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui/os/core/spl.js'), 'utf8'), ctx, { filename: 'spl.js' });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui/os/core/spl-game.js'), 'utf8'), ctx, { filename: 'spl-game.js' });
const S = ctx.window.S88Spl;

/** kinds that tools/content.mjs reads: their words are in ui/locales/en/content.ftl, or found in what it makes (DATA), or not translated (the band's, the starts') */
const TOLD = new Set(['styles', 'rooms', 'stoats', 'film', 'band', 'starts']);
/** every script: [id (kind/name), path] (the guided tutorials lie beside ui/spl) */
function scripts() {
  /** @type {[string, string][]} */ const out = [];
  for (const p of fs.readdirSync(SPL, { recursive: true }).map(String).filter(f => /(?<!\.test)\.spl$/.test(f)).sort()) {
    const parts = p.split(path.sep); if ((parts[0] === 'mangles' && parts[1] === 'patched') || parts[0] in DATA || TOLD.has(parts[0])) continue;
    out.push([parts[0] + '/' + parts.at(-1).slice(0, -4), path.join(SPL, p)]);
  }
  for (const f of fs.readdirSync(TUTORIALS).filter(f => f.endsWith('.spl')).sort()) out.push(['tutorials/' + f.slice(0, -4), path.join(TUTORIALS, f)]);
  return out;
}
/** every wipe, transition and backdrop: [id (kind/name), path] */
const data = () => Object.entries(DATA).flatMap(([kind, { dir }]) => fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => /** @type {[string, string]} */ ([kind + '/' + f.slice(0, -5), path.join(dir, f)])));
/** a data file's words: [text, line, how] */
const dataWords = (/** @type {string} */ id, /** @type {string} */ src) => DATA[id.split('/')[0]].words(JSON.parse(src), src);
/** the words of a script view, each on the line of SRC (its JSON) that holds it: the first from the last word's line on */
function viewWords(/** @type {string} */ script, /** @type {string} */ kind, /** @type {string} */ src) {
  const lines = src.split('\n'); let from = 0;
  return wordsOf(script, kind).map(([text, , how]) => {
    const q = JSON.stringify(text), find = (/** @type {number} */ start) => lines.findIndex((l, k) => k >= start && l.includes(q));
    const k = find(from) >= 0 ? find(from) : find(0); if (k < 0) throw Error('cannot find ' + q + ' on a line of its own');
    from = k; return /** @type {[string, number, string]} */ ([text, k + 1, how]);
  });
}
const libPath = new Map(scripts().filter(([id]) => id.startsWith('libraries/')).map(([id, p]) => [id.slice(10), p]));
/** @type {Map<string, any>} */ const parsedCache = new Map();
const parsed = (/** @type {string} */ p) => { if (!parsedCache.has(p)) parsedCache.set(p, S.parse(fs.readFileSync(p, 'utf8'))); return parsedCache.get(p); };
/** a script's defs and its libraries', by name: their parameter names */
function paramsOf(/** @type {any} */ prog) {
  /** @type {Record<string, string[]>} */ const ps = {}; const seen = new Set();
  const add = (/** @type {any} */ pr) => { for (const [f, d] of Object.entries(pr.defs || {})) ps[f] = /** @type {any} */ (d).ps; for (const u of pr.uses || []) if (!seen.has(u) && libPath.has(u)) { seen.add(u); add(parsed(libPath.get(u))); } };
  add(prog); return ps;
}

/** the words in one script: [text, line, how] */
export function wordsOf(/** @type {string} */ src, kind = '') {
  const lines = src.split('\n'), out = /** @type {[string, number, string][]} */ ([]);
  lines.forEach((l, k) => { const m = TAGS.exec(l), st = STUDY.exec(l); if (m) out.push([m[1] === 'module' ? m[2].replace(/(\s-?[0-9.]+)+$/, '') : m[2].trim(), k + 1, '@' + m[1]]); if (st) out.push([st[1].trim(), k + 1, '@study']); });
  // the lines under an @module: what ADD MODULE says the module does
  lines.forEach((l, k) => { if (!/^#\s*@module\s/.test(l)) return; for (let j = k + 1; j < lines.length && /^#(?!\s*@)\s*\S/.test(lines[j]); j++) out.push([lines[j].replace(/^#\s?/, '').trim(), j + 1, '@module about']); });
  // a panel's tip and a voice's about: the first plain comment line (tools/spl_catalog.mjs, tools/spl_voices.mjs)
  if (kind === 'panels' || kind === 'voices') { const k = lines.findIndex(l => /^# (?!@)(.+)/.test(l)); if (k >= 0) out.push([lines[k].slice(2).trim(), k + 1, 'header']); }
  // an effect or mangle block is a chip's own language: its words are its tags and its about "..." lines
  if (/^\s*(effect|mangle)\s/m.test(src)) { lines.forEach((l, k) => { const m = /^\s+about\s+"((?:[^"\\]|\\.)*)"/.exec(l); if (m) out.push([JSON.parse('"' + m[1] + '"'), k + 1, 'about']); }); return out; }
  const prog = S.parse(src); if (!prog.ok) throw Error('line ' + prog.line + ': ' + prog.error);
  const ps = paramsOf(prog);
  // the line a literal is on: the first from the statement's line that holds it, quoted
  const lineOf = (/** @type {string} */ v, /** @type {number} */ from) => { const q = JSON.stringify(v).slice(1, -1); for (let k = Math.max(0, from - 1); k < lines.length; k++) if (lines[k].includes('"' + q + '"') || lines[k].includes('"' + v + '"')) return k + 1; return from; };
  /** @param {any} e @param {number} line @param {boolean} words @param {string} how */
  const walk = (e, line, words, how) => {
    if (!e || typeof e !== 'object') return;
    if (Array.isArray(e)) { for (const x of e) walk(x, line, words, how); return; }
    if (e.line) line = e.line;
    switch (e.k) {
      case 'lit': if (words && e.ty === 'str' && /[A-Za-z]{2}/.test(e.v)) out.push([e.v, lineOf(e.v, line), how]); return;
      case 'say': case 'fail': walk(e.e, line, true, e.k); return;
      case 'map': for (const [key, v] of e.kv) walk(v, line, words || WORDS.has(key) || HINT_MAPS.has(key), WORDS.has(key) || HINT_MAPS.has(key) ? 'map:' + key : how); return;
      case 'call': { const names = ps[e.f] || []; e.args.forEach((/** @type {any} */ a, /** @type {number} */ i) => walk(a, line, words || WORDS.has(names[i]), WORDS.has(names[i]) ? e.f + '(' + names[i] + ')' : how)); return; }
      case 'let': { const own = WORDS.has(e.n) && (e.e.k === 'lit' || e.e.k === 'bin'); walk(e.e, line, words || own, own ? 'let ' + e.n : how); return; } // (let title = "...", not let label = field("key", ...))
      case 'cmd': for (const [key, v] of Object.entries(e.args || {})) walk(v, line, WORDS.has(key), e.id + ' ' + key + '='); return;
      // (f"BAR {n} OF {m}": one sentence, its values where they stand)
      case 'fstr': { const said = JSON.parse('"' + e.raw + '"'); if (words && /[A-Za-z]{2}/.test(said.replace(/\{[^{}]*\}/g, ''))) out.push([said, lineOf(said, line), how]); return; }
      case 'bin': walk(e.a, line, words, how); walk(e.b, line, words, how); return;
      default: for (const [key, v] of Object.entries(e)) if (key !== 'cs' && key !== 'k' && v && typeof v === 'object') walk(v, line, words, how);
    }
  };
  walk(prog.prog, 1, false, '');
  for (const d of Object.values(prog.defs)) walk(/** @type {any} */ (d).body, /** @type {any} */ (d).line, false, '');
  return out;
}

export const idOf = (/** @type {string} */ text) => crypto.createHash('sha1').update(text).digest('hex').slice(0, 10);

function catalog() {
  /** @type {Map<string, { id: string, text: string, vars?: string[], max?: number, at: string[] }>} */ const words = new Map();
  // (in the order of the paths, a data file where its script stood: kind/name.spl)
  const all = [...scripts().map(([id, p]) => [id, p, placeOf(p).split(path.sep).join('/')]), ...data().map(([id, p]) => [id, p, id + '.spl'])].sort((a, b) => a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0);
  for (const [id, p] of all) {
    let found; try { const src = fs.readFileSync(p, 'utf8'); found = p.endsWith('.json') ? dataWords(id, src) : wordsOf(src, id.split('/')[0]); } catch (e) { throw Error(id + ': ' + /** @type {Error} */ (e).message); }
    for (const [text, line, how] of found) {
      const w = words.get(text) || { id: idOf(text), text, at: [] };
      const vars = [...text.matchAll(/(?<!\{)\{([a-z][^{}]*)\}/gi)].map(m => m[1]); if (vars.length) w.vars = vars;
      const where = id + ':' + line + (how ? ' ' + how : '');
      if (!w.at.includes(where)) w.at.push(where);
      const max = limitOf(where); if (max < (w.max ?? Infinity)) w.max = max;
      words.set(text, w);
    }
  }
  const list = [...words.values()].sort((a, b) => a.id < b.id ? -1 : 1);
  return JSON.stringify({ about: 'The words SPL scripts show people, an id each (the text\'s hash), for translation: tools/spl_strings.mjs. {name} is a placeholder to keep as it is; max, where there is one, the most characters the place it is shown holds.', count: list.length, strings: list }, null, 1) + '\n';
}

/** where a script stands: under ui/spl, or tutorials/NAME.spl beside it */
const placeOf = (/** @type {string} */ p) => p.startsWith(TUTORIALS + path.sep) ? path.join('tutorials', path.basename(p)) : path.relative(SPL, p);

/** a copy of ui/spl with TABLE's words ({id: text}) in place of the English, on the lines they were found */
function apply(/** @type {Record<string, string>} */ table, /** @type {string} */ out) {
  let n = 0;
  for (const w of JSON.parse(catalog()).strings) { const t = table[w.id]; if (t == null) continue;
    if (t.length > (w.max ?? Infinity)) throw Error(w.id + ' (' + JSON.stringify(w.text) + '): the translation has ' + t.length + ' characters; ' + w.at[0] + ' holds ' + w.max);
    for (const v of w.vars || []) if (!t.includes('{' + v + '}')) throw Error(w.id + ' (' + JSON.stringify(w.text) + '): the translation drops {' + v + '}'); }
  for (const [, p] of scripts()) {
    const src = fs.readFileSync(p, 'utf8'), lines = src.split('\n');
    for (const [text, line, how] of wordsOf(src, placeOf(p).split(path.sep)[0])) {
      const t = table[idOf(text)]; if (t == null) continue;
      const k = line - 1;
      if (how.startsWith('@') || how === 'header') { lines[k] = lines[k].replace(text, () => t.replace(/\n/g, ' ')); n++; continue; }
      const q = JSON.stringify(text), tq = JSON.stringify(t);
      if (lines[k].includes(q)) { lines[k] = lines[k].split(q).join(tq); n++; }
    }
    const to = p.startsWith(TUTORIALS + path.sep) ? path.join(path.dirname(path.resolve(out)), placeOf(p)) : path.join(out, placeOf(p)); fs.mkdirSync(path.dirname(to), { recursive: true });
    const res = lines.join('\n'), block = /^\s*(effect|mangle)\s/m.test(src), check = block ? { ok: true, line: 0, error: "" } : S.parse(res);
    if (block && res.split('\n').some((l, k) => l !== src.split('\n')[k] && !/^#|^\s+about\s/.test(l))) throw Error(placeOf(p) + ': a translation reached past its tags and about lines');
    if (!check.ok) throw Error(placeOf(p) + ' no longer reads after translation: line ' + check.line + ': ' + check.error);
    fs.writeFileSync(to, res);
  }
  // the wipes, transitions, backdrops and loss panels, beside the copy of ui/spl: their words translated in place
  for (const kind of Object.keys(DATA)) fs.mkdirSync(path.join(path.dirname(path.resolve(out)), kind), { recursive: true });
  for (const [id, p] of data()) {
    let src = fs.readFileSync(p, 'utf8'); const own = JSON.parse(src);
    if (DATA[id.split('/')[0]].view) {
      // as a script's: on the line it was found, every quoted copy there (a tag's words on one line)
      const lines = src.split('\n'), found = dataWords(id, src), words = new Set(found.map(([text]) => text));
      for (const [text, line, how] of found) {
        const t = table[idOf(text)]; if (t == null) continue;
        const q = JSON.stringify(text), tq = JSON.stringify(how.startsWith('@') ? t.replace(/\n/g, ' ') : t);
        if (lines[line - 1].includes(q)) { lines[line - 1] = lines[line - 1].split(q).join(tq); n++; }
      }
      src = lines.join('\n');
      /** the same shape, every string that changed one of the words @param {any} a @param {any} b @returns {boolean} */
      const same = (a, b) => typeof a === 'string' ? typeof b === 'string' && (a === b || words.has(a)) :
        !a || typeof a !== 'object' ? a === b : !!b && typeof b === 'object' && Array.isArray(a) === Array.isArray(b) &&
          Object.keys(a).join() === Object.keys(b).join() && Object.keys(a).every(k => same(a[k], b[k]));
      let res; try { res = JSON.parse(src); } catch (e) { throw Error(id + ' no longer reads after translation: ' + /** @type {Error} */ (e).message); }
      if (!same(own, res)) throw Error(id + ': the translation reached past its words');
      fs.writeFileSync(path.join(path.dirname(path.resolve(out)), id.split('/')[0], path.basename(p)), src);
      continue;
    }
    for (const [text, , how] of dataWords(id, src)) {
      const t = table[idOf(text)], key = how.slice(1); if (t == null) continue;
      src = src.replace(new RegExp('("' + key + '"\\s*:\\s*)"(?:[^"\\\\]|\\\\.)*"'), (_, k) => k + JSON.stringify(t.replace(/\n/g, ' '))); own[key] = t.replace(/\n/g, ' '); n++;
    }
    if (JSON.stringify(JSON.parse(src)) !== JSON.stringify(own)) throw Error(id + ': the translation reached past its title and about');
    fs.writeFileSync(path.join(path.dirname(path.resolve(out)), id.split('/')[0], path.basename(p)), src);
  }
  const done = new Set(scripts().map(([, p]) => p)); // (everything else as it is: README, json, mangles/patched)
  for (const f of fs.readdirSync(SPL, { recursive: true }).map(String).filter(f => !done.has(path.join(SPL, f)) && !(f.split(path.sep)[0] in DATA))) { const from = path.join(SPL, f); if (fs.statSync(from).isFile()) { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.copyFileSync(from, path.join(out, f)); } }
  return n;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
function main(/** @type {string[]} */ argv) {
const [mode, a1, a2, a3] = argv;
if (mode === '--build') {
  const spl = path.join(a3, 'spl'), n = apply(JSON.parse(fs.readFileSync(a2, 'utf8')), spl), env = { ...process.env, S88_SPL: spl, S88_WIPES: path.join(a3, 'wipes'), S88_TRANSITIONS: path.join(a3, 'transitions'), S88_BACKDROPS: path.join(a3, 'backdrops'), S88_LOSS: path.join(a3, 'loss'), S88_TUTORIALS: path.join(a3, 'tutorials') };
  const node = (/** @type {string} */ tool, /** @type {Record<string, string>} */ more) => execFileSync(process.execPath, [path.join(ROOT, 'tools', tool)], { env: { ...env, ...more }, stdio: 'inherit' });
  node('spl_catalog.mjs', { S88_SPL_CATALOG: path.join(a3, 'os/app/spl-catalog.js') });
  fs.mkdirSync(path.join(a3, 'os/core'), { recursive: true }); fs.renameSync(path.join(a3, 'os/app/micro-pictures.js'), path.join(a3, 'os/core/micro-pictures.js'));
  node('spl_voices.mjs', { S88_VOICES: path.join(a3, 'os/core/micro-voices.js') });
  console.log('spl strings: ' + n + ' put in (' + a1 + '); lay ' + a3 + ' over ui/');
} else if (mode === '--apply') { const n = apply(JSON.parse(fs.readFileSync(a2, 'utf8')), a3); console.log('spl strings: ' + n + ' put in (' + a1 + ') -> ' + a3 + ' and ' + Object.keys(DATA).map(k => path.join(path.dirname(path.resolve(a3)), k)).join(', ')); }
else if (mode === '--pseudo') {
  const { strings } = JSON.parse(catalog());
  /** @type {Record<string, string>} */ const table = {};
  /** @param {{text: string, max?: number}} w @param {string} t a third longer, in brackets, within its max */
  const pad = (w, t) => { const long = t + ' ' + '~'.repeat(Math.ceil(w.text.length / 3)) + ']'; return long.length <= (w.max ?? Infinity) ? long : t.slice(1, w.max + 1); };
  for (const w of strings) table[w.id] = pad(w, '[' + w.text.replace(/[a-z]/g, c => 'àbçdéfghìjklmñöpqrštùvwxýz'['abcdefghijklmnopqrstuvwxyz'.indexOf(c)]).replace(/\{[^}]*\}/g, m => m.normalize('NFD').replace(/[̀-ͯ]/g, '')))
  console.log('spl strings: ' + apply(table, a1) + ' pseudo-translated -> ' + a1);
} else {
  const text = catalog();
  if (mode === '--check') { if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text) { console.error('ui/spl/strings.json is stale: node tools/spl_strings.mjs'); process.exit(1); } console.log('spl strings: up to date'); }
  else { fs.writeFileSync(OUT, text); const n = JSON.parse(text).count; console.log('spl strings: ' + n + ' -> ui/spl/strings.json'); }
}
}
export { catalog, apply };
