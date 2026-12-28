#!/usr/bin/env node
// One language, one spelling: every place SPL is written (the scripts, the manual's examples, the program's own
// templates, the tests) put into the forms docs/SPL.md says are SPL's. Run again it changes nothing.
//
//   node tools/spl-one.mjs                 say what would change      --write   change it      --diff   show the lines
//                                          --check   the same, and fail if there is any
//   node tools/spl-one.mjs ui/spl/songs    only these files or folders
//
//   track.level t=2                a command's argument by its whole word: track.level track=2 (ui/os/core/arg-words.js)
//   repeat 4 as i                  for i in 0..4
//   range(8), range(2, 8, 2)       0..8, 2..8 by 2
//   call(f, x)                     f(x)
//   format("{n} bars", {n: b})     f"{b} bars"
//   "BAR " + str(n) + " OF " + m   f"BAR {n} OF {m}"
//   (x: number)                    (x: num), and type(x) == "num"
//   note.add notes=[{s: 0, n: 60, l: 4}]   note.add notes=[[0, "C4", 4]]: a note is written as a row, and read as a map
//   xs[len(xs) - 1]              xs[-1]
//   film.dup                       film.duplicate: a command by the name it has now (NAMES below)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { number: 'num', string: 'str', boolean: 'bool', func: 'fn', function: 'fn', dyn: 'any' };
/** commands that have another name now, old to new: what takes a thing away is remove, a second one duplicate, how long length
 * @type {Record<string, string>} */
export const NAMES = {
  'tempo.pointDel': 'tempo.pointRemove', 'chord.dup': 'chord.duplicate', 'prog.dup': 'prog.duplicate',
  'voice.len': 'voice.length', 'voice.own.len': 'voice.own.length', 'table.delete': 'table.remove',
  'table.dupFrame': 'table.duplicateFrame', 'table.delFrame': 'table.removeFrame', 'morph.delLeg': 'morph.removeLeg',
  'drv.row.del': 'drv.row.remove', 'pattern.dup': 'pattern.duplicate', 'pattern.delete': 'pattern.remove',
  'pattern.len': 'pattern.length', 'sel.delete': 'sel.remove', 'sel.dup': 'sel.duplicate', 'sub.dupVar': 'sub.duplicateVar',
  'sub.delVar': 'sub.removeVar', 'section.txLen': 'section.txLength', 'remix.len': 'remix.length', 'scene.delete': 'scene.remove',
  'clip.dup': 'clip.duplicate', 'preset.delete': 'preset.remove', 'disk.delete': 'disk.remove',
  'feedback.delete': 'feedback.remove', 'vid.clipDel': 'vid.clipRemove', 'vid.libLen': 'vid.libLength',
  'vid.cueDel': 'vid.cueRemove', 'film.dup': 'film.duplicate', 'film.thingDup': 'film.thingDuplicate',
  'paint.delFrame': 'paint.removeFrame', 'paint.cycleDel': 'paint.cycleRemove', 'motion.del': 'motion.removeShape',
  'motion.keyDel': 'motion.keyRemove', 'solid.camKeyDel': 'solid.camKeyRemove', 'vid.boxDup': 'vid.boxDuplicate',
  'vid.boxDel': 'vid.boxRemove', 'vid.boxLen': 'vid.boxLength', 'path.delPlace': 'path.removePlace',
  'paths.delete': 'paths.remove', 'paths.delPlace': 'paths.removePlace', 'track.dup': 'track.duplicate',
  'macro.delete': 'macro.remove', 'auto.pointDel': 'auto.pointRemove', 'sdk.builder.delete': 'sdk.builder.remove',
  'room.melody.len': 'lesson.melody.length',
};

const RAW = /^\s*(?:mangle|clipmangle|panel|rack|voice|game)\s+(?:[A-Za-z_]|")/;
const LOW = new Set(['|', '??', 'or', 'and', 'not', '==', '!=', '<', '<=', '>', '>=', '..', '?', '=>']);
const TIGHT = new Set(['+', '-', '*', '/', '%', '..', '...', '[', '?.', '|']);
const STOP = new Set(['==', '!=', '<', '<=', '>', '>=', '??', '|', '..', '...', '?', ':', ',', '=', '=>', '->']);
const WORDS = new Set(['if', 'elif', 'while', 'for', 'in', 'return', 'say', 'fail', 'and', 'or', 'not', 'let', 'repeat', 'as', 'is', 'expect', 'by', 'else']);
/** words of expect that are names elsewhere: near(a, b) is a function */
const SOFT = new Set(['near', 'between', 'has', 'plays', 'changes']);
const RE = /(?<ws>[ \t\r]+)|(?<nl>\n)|(?<com>#[^\n]*)|(?<fstr>f"(?:\\.|\{\{|\}\}|\{(?:[^{}"]|"(?:\\.|[^"\\])*"|\{[^{}]*\})*\}|[^"\\{}])*")|(?<str>"(?:\\.|[^"\\\n])*")|(?<num>(?:\d+(?:\.(?!\.)\d*)?|\.\d+)(?:e[+-]?\d+)?)|(?<id>[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)|(?<op>==|!=|<=|>=|\?\?|\?\.|\.\.\.|\.\.|=>|->|[^\s])/gy;

/** @typedef {{ t: string, v: string, s: number, e: number, line: number, d: number, mate?: number }} Tok */
/** a script's words, where each stands, and how deep in brackets @param {string} src @returns {Tok[]} */
function read(src) {
  const out = /** @type {Tok[]} */ ([]), open = /** @type {number[]} */ ([]); let line = 1;
  RE.lastIndex = 0;
  for (let m; RE.lastIndex < src.length && (m = RE.exec(src));) {
    const t = Object.keys(m.groups).find(k => m.groups[k] !== undefined), v = m[0], s = m.index;
    if (t === 'nl') { ++line; if (!open.length) out.push({ t, v, s, e: s + 1, line: line - 1, d: 0 }); continue; }
    if (t === 'ws' || t === 'com') continue;
    const tok = /** @type {Tok} */ ({ t, v, s, e: s + v.length, line, d: open.length });
    if (t === 'op' && '([{'.includes(v)) open.push(out.length);
    else if (t === 'op' && ')]}'.includes(v) && open.length) { const o = open.pop(); tok.d = open.length; tok.mate = o; out[o].mate = out.length; }
    out.push(tok);
  }
  return out;
}

const PITCHES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** the notes written out in note.add and notes.put as rows: [step, pitch, length, velocity, {what else}] @param {string} src */
export function rows(src) {
  const T = read(src); let out = '', from = 0;
  for (let i = 0; i < T.length; ++i) {
    if (T[i].t !== 'id' || !/^(note\.add|notes\.put)$/.test(T[i].v)) continue;
    let j = i + 1; while (j < T.length && T[j].t !== 'nl' && !(T[j].d === T[i].d && T[j].v === 'notes' && T[j + 1]?.v === '=' && T[j + 2]?.v === '[')) ++j;
    if (T[j]?.v !== 'notes') continue;
    const open = j + 2, close = T[open].mate, maps = [];
    for (let k = open + 1; k < close; ++k) if (T[k].v === '{' && T[k].t === 'op') {
      const end = T[k].mate, parts = /** @type {Record<string, string>} */ ({}); let ok = T[k].d === T[open].d + 1 && (k === open + 1 || T[k - 1].v === ',');
      for (let a = k + 1; a < end;) {
        let b = a; while (b < end && !(T[b].v === ',' && T[b].t === 'op' && T[b].d === T[k].d + 1)) ++b;
        if (T[a].t !== 'id' || T[a + 1]?.v !== ':' || b === a + 2) { ok = false; break; }
        parts[T[a].v] = src.slice(T[a + 2].s, T[b - 1].e); a = b + 1;
      }
      if (!ok || !parts.s || !parts.n || /[#\n]/.test(src.slice(T[k].s, T[end].e).replace(/"[^"]*"/g, ''))) { maps.length = 0; break; }
      const { s, n, l, v, ...more } = parts, row = [s, /^\d+$/.test(n) && +n >= 16 ? JSON.stringify(PITCHES[+n % 12] + (Math.floor(+n / 12) - 1)) : n];
      if ((l && l !== '1') || (v && v !== '100')) row.push(l || '1'); if (v && v !== '100') row.push(v);
      const rest = Object.entries(more); if (rest.length) row.push('{' + rest.map(([a, b]) => a + ': ' + b).join(', ') + '}');
      maps.push({ a: T[k].s, b: T[end].e, row: '[' + row.join(', ') + ']' }); k = end;
    }
    for (const m of maps) { out += src.slice(from, m.a) + m.row; from = m.b; }
    i = close;
  }
  return out + src.slice(from);
}

/** the last of a list: xs[-1] @param {string} src */
export const lasts = src => src.replace(/(?<![\w.])([a-z_][\w.]*)\[len\(\1\) - 1\]/g, '$1[-1]'); // (in f"{...}" too)

/** @param {any} C the registry of commands @returns {(src: string) => string} */
export function rewriter(C) {
  const named = (/** @type {string} */ id) => NAMES[id] || id;
  // (the name the registry has: the new one, or, before the program itself is renamed, the old)
  const OLD = Object.fromEntries(Object.entries(NAMES).map(([a, b]) => [b, a])), known = (/** @type {string} */ id) => C.get(id) ? id : OLD[id] || id;
  const has = (/** @type {string} */ id) => !!C.get(known(id));
  const keyOf = (/** @type {string} */ id, /** @type {string} */ w) => C.keyOfWord(known(id), w), wordOf = (/** @type {string} */ id, /** @type {string} */ k) => C.wordOf(known(id), k);

  /** a name of the program's own, no word of a script's: then all of the command's are (note=, of free.noteEdit, is either) */
  const short = (/** @type {string} */ id, /** @type {string} */ k) => keyOf(id, k) === undefined && wordOf(id, k) !== k;

  /** a line of anything (a comment, a program's text, a sentence): the commands in it that are given arguments @param {string} text */
  const loose = text => (/** @type {string} */ (text)).replace(/(['"`])([a-z]\w*(?:\.\w+)+)\1/g, (all, q, id) => NAMES[id] ? q + NAMES[id] + q : all).replace(/((?<=\\n)|(?<![\w.$/'\\-])|(?<=['"`]))([a-z]\w*(?:\.[A-Za-z]\w*)+)(?![\w(])((?:(?!(?:(?<=\\n)|(?<![\w.$/\\-]))[a-z]\w*\.[A-Za-z][\w.]*\s+[A-Za-z]\w*=)[^\n])*)/g, (all, lead, id, tail, at) => {
    let now = named(id); if (!has(now)) return all;
    // (pattern.len may be a list's length: a command only where it is quoted alone or given something)
    if (now !== id && !/^\s+[A-Za-z]\w*=/.test(tail) && !(/^['"`]/.test(tail) && /['"`]$/.test(all.slice(0, lead.length) || text.slice(at - 1, at)))) now = id;
    // (command('track.level'), t = 0: the program's own code after it, no argument)
    const KEY = /(?<=[\s'"`{])([A-Za-z]\w*)=(?![=>])/g, old = !/^(['"`])\)/.test(tail) && [...tail.matchAll(KEY)].some(m => short(now, m[1]));
    return lead + now + (old ? tail.replace(KEY, (a, k) => wordOf(now, k) + '=') : tail);
  });

  /** a script @param {string} src */
  const strict = src => {
    src = lasts(rows(src)); const T = read(src), as = new Map(/** @type {[number, string][]} */ ([])), fail = [];
    // ---- a command's words and name
    for (let i = 0; i < T.length; ++i) {
      if (T[i].t !== 'id' || !T[i].v.includes('.') || T[i + 1]?.v === '(') continue;
      const id = named(T[i].v); if (!has(id)) continue;
      if (id !== T[i].v && (i === 0 || T[i - 1].t === 'nl' || T[i - 1].v === 'expect' || T[i + 1]?.t === 'id')) as.set(i, id);
      if (T[i + 1]?.t !== 'id' || T[i + 2]?.v !== '=') continue;
      const d = T[i].d, keys = [];
      for (let j = i + 1; j < T.length && T[j].t !== 'nl' && T[j].d >= d; ++j)
        if (T[j].d === d && T[j].t === 'id' && T[j + 1]?.v === '=' && (T[j - 1].t !== 'op' || ')]}'.includes(T[j - 1].v))) keys.push(j);
      if (keys.some(j => short(id, T[j].v))) for (const j of keys) as.set(j, wordOf(id, T[j].v));
    }
    const word = (/** @type {number} */ i) => T[i]?.t === 'id' && (WORDS.has(T[i].v) || SOFT.has(T[i].v) && T[i + 1]?.v !== '(');
    const first = (/** @type {number} */ i) => i === 0 || T[i - 1].t === 'nl';
    // ---- the names of the types
    for (let i = 0; i < T.length; ++i) {
      if (first(i) && /^(def|export|dsp)$/.test(T[i].v)) for (let j = i; j < T.length && T[j].t !== 'nl'; ++j) if ((T[j].v === ':' || T[j].v === '->') && TYPES[T[j + 1]?.v]) as.set(j + 1, TYPES[T[j + 1].v]);
      if (T[i].v === 'type' && T[i + 1]?.v === '(') { const e = T[i + 1].mate, w = T[e + 2]; if (w?.t === 'str' && /^(==|!=|is)$/.test(T[e + 1].v) && TYPES[JSON.parse(w.v)]) as.set(e + 2, JSON.stringify(TYPES[JSON.parse(w.v)])); }
    }
    /** what is written before a word, kept: the space and the comments @param {number} i @param {number} from */
    const gap = (i, from) => src.slice(i === from ? T[i].s : T[i - 1].e, T[i].s);
    const only = (/** @type {number} */ i, /** @type {number} */ j, /** @type {Set<string>} */ set) => { for (let k = i; k < j; ++k) if (T[k].d === T[i].d && set.has(T[k].v) && T[k].t !== 'str' && !(k === i && T[k].v === '-')) return true; return false; };
    /** the parts of a bracket, by its commas @param {number} o @returns {[number, number][]} */
    const parts = o => { const out = []; let a = o + 1; for (let k = o + 1; k <= T[o].mate; ++k) if (k === T[o].mate || (T[k].v === ',' && T[k].t === 'op' && T[k].d === T[o].d + 1)) { if (k > a) out.push([a, k]); a = k + 1; } return out; };
    const wrap = (/** @type {number} */ a, /** @type {number} */ b) => only(a, b, LOW) ? '(' + write(a, b) + ')' : write(a, b);

    /** a chain of + as one f"" where text and values stand on one line @param {[number, number][]} terms @returns {string | null} */
    const joined = terms => {
      const lit = (/** @type {[number, number]} */ [a, b]) => b === a + 1 && (T[a].t === 'str' || T[a].t === 'fstr'), at = terms.findIndex(lit);
      if (at < 0 || terms.every(t => lit(t) && T[t[0]].t === 'str')) return null;
      const inside = (/** @type {[number, number]} */ [a, b]) => {
        if (T[a].v === 'str' && T[a + 1]?.v === '(' && T[a + 1].mate === b - 1 && parts(a + 1).length === 1) { a += 2; b -= 1; }
        while (T[a].v === '(' && T[a].mate === b - 1) { a += 1; b -= 1; }
        const text = write(a, b); return /["\\#\n{}]/.test(text) ? null : text;
      };
      /** @type {{ text: string, val: boolean, lit: boolean, raw: string, line: number, end: number, a: number }[]} */ const xs = [];
      let from = 0;
      if (at >= 2) {
        const t = /** @type {[number, number]} */ ([terms[0][0], terms[at - 1][1]]), text = inside(t);
        if (text != null) xs.push({ text, val: true, lit: false, raw: write(...t), line: T[t[0]].line, end: T[t[1] - 1].line, a: t[0] });
        else for (let k = 0; k < at; ++k) xs.push({ text: '', val: false, lit: false, raw: write(...terms[k]), line: T[terms[k][0]].line, end: T[terms[k][1] - 1].line, a: terms[k][0] });
        from = at;
      }
      for (let k = from; k < terms.length; ++k) {
        const t = terms[k], w = T[t[0]], base = { raw: write(...t), line: w.line, end: T[t[1] - 1].line, a: t[0] };
        if (lit(t)) xs.push({ ...base, lit: true, val: false, text: w.t === 'fstr' ? w.v.slice(2, -1) : w.v.slice(1, -1).replace(/[{}]/g, c => c + c) });
        else { const text = inside(t); xs.push({ ...base, lit: false, val: text != null, text: text ?? '' }); }
      }
      let out = '', changed = false;
      for (let k = 0; k < xs.length;) {
        let j = k; while (j < xs.length && (xs[j].lit || xs[j].val) && xs[j].line === xs[k].line && xs[j].end === xs[k].line) ++j;
        const run = xs.slice(k, j), sep = k ? src.slice(T[xs[k].a - 1].e, T[xs[k].a].s) : '', plus = k ? src.slice(T[xs[k].a - 2].e, T[xs[k].a - 1].s) + '+' + sep : '';
        if (run.length > 1 && run.some(x => x.lit) && run.some(x => x.val || T[x.a].t === 'fstr')) { out += plus + 'f"' + run.map(x => x.lit ? x.text : '{' + x.text + '}').join('') + '"'; k = j; changed = true; }
        else { out += plus + xs[k].raw; ++k; }
      }
      return changed ? out : null;
    };

    /** the words from i up to j, rewritten @param {number} i @param {number} j @returns {string} */
    function write(i, j) {
      let out = '';
      const from = i;
      while (i < j) {
        const t = T[i], pre = gap(i, from), prev = i > 0 ? T[i - 1] : undefined;
        // ---- a chain of + at this depth
        const starts = i === from || prev.t === 'nl' || (prev.t === 'op' && (STOP.has(prev.v) || '([{'.includes(prev.v))) || word(i - 1) || (prev.t !== 'op' && t.t !== 'op') || (prev.t === 'op' && ')]}'.includes(prev.v) && t.t !== 'op');
        if (starts && t.t !== 'nl' && !word(i) && !(t.t === 'op' && (STOP.has(t.v) || ')]}'.includes(t.v)))) {
          const terms = /** @type {[number, number][]} */ ([]); let a = i, k = i;
          for (; k < j; ++k) {
            const x = T[k]; if (x.d < t.d || x.t === 'nl') break;
            if (x.d > t.d || (x.t === 'op' && ')]}'.includes(x.v))) continue;
            if (x.t === 'op' && STOP.has(x.v) || word(k) || k > a && k > i && x.t !== 'op' && (T[k - 1].t !== 'op' || ')]}'.includes(T[k - 1].v))) break;
            if (x.t === 'op' && x.v === '+' && k > a) { terms.push([a, k]); a = k + 1; }
          }
          if (terms.length && k > a) { terms.push([a, k]); const one = joined(terms); if (one != null) { out += pre + one; i = k; continue; } }
        }
        if (t.t === 'id' && T[i + 1]?.v === '(' && T[i + 1].mate < j) {
          const o = i + 1, end = T[o].mate + 1, p = parts(o);
          if (t.v === 'range' && p.length && p.length < 4) {
            const [a, b, s] = p.length === 1 ? [null, p[0]] : p, text = (a ? wrap(...a) : '0') + '..' + wrap(...b) + (s ? ' by ' + wrap(...s) : '');
            const next = T[end]; const tight = prev && i > from && prev.t === 'op' && TIGHT.has(prev.v) && prev.v !== '[' && prev.v !== '|' || next && end < j && next.t === 'op' && TIGHT.has(next.v) && next.v !== '|' && !(next.v === '[' && next.s !== T[end - 1].e);
            out += pre + (tight ? '(' + text + ')' : text); i = end; continue;
          }
          if (t.v === 'call' && p.length && p[0][1] === p[0][0] + 1) { out += pre + write(...p[0]) + '(' + p.slice(1).map(x => write(...x)).join(', ') + ')'; i = end; continue; }
          if (t.v === 'format' && p.length === 2 && T[p[0][0]].t === 'str' && T[p[1][0]].v === '{') {
            const vals = new Map(parts(p[1][0]).map(([a, b]) => [T[a].v, write(a + 2, b)]));
            if (![...vals.values()].some(v => /["\\#\n{}]/.test(v))) { out += pre + 'f' + T[p[0][0]].v.replace(/\{(\w+)\}/g, (all, k) => vals.has(k) ? '{' + vals.get(k) + '}' : '{' + all + '}'); i = end; continue; }
          }
        }
        if (t.v === 'repeat' && t.t === 'id' && (prev?.t === 'nl' || i === 0 || t.d === 0 && prev.t !== 'op')) {
          let k = i + 1; while (k < j && T[k].t !== 'nl' && !(T[k].v === 'as' && T[k].d === t.d)) ++k;
          if (T[k]?.v === 'as') { out += pre + 'for ' + T[k + 1].v + ' in 0..' + wrap(i + 1, k); i = k + 2; continue; }
        }
        out += pre + (as.get(i) ?? t.v); ++i;
      }
      return out;
    }
    const body = T.length ? src.slice(0, T[0].s) + write(0, T.length) + src.slice(T[T.length - 1].e) : src;
    if (fail.length) throw Error(fail[0]);
    return body;
  };

  /** a script whole: a block in a notation of its own is left as it is @param {string} src */
  return Object.assign((/** @type {string} */ src) => {
    const out = [], lines = src.split('\n'); let run = /** @type {string[]} */ ([]);
    const flush = () => { if (run.length) out.push(strict(run.join('\n'))); run = []; };
    for (let n = 0; n < lines.length; ++n) {
      if (!RAW.test(lines[n]) || /^\s*(panel|voice|rack|game)\s+\w+\s*=/.test(lines[n])) { run.push(lines[n]); continue; }
      const end = lines.findIndex((l, k) => k > n && /^\s*end\s*(#.*)?$/.test(l)); if (end < 0) { run.push(lines[n]); continue; }
      flush(); out.push(lines.slice(n, end + 1).join('\n')); n = end;
    }
    flush();
    // (a comment may show a command)
    return out.join('\n').replace(/#[^\n"]*/g, loose);
  }, { loose });
}

/** a file's text with the SPL in it rewritten, by the kind of file @param {string} file @param {string} src @param {ReturnType<typeof rewriter>} one */
export function rewriteFile(file, src, one) {
  // (format() gone, its f"" may join the text beside it: again, until nothing changes)
  if (file.endsWith('.spl')) { let was = src, now = one(src); for (let n = 0; n < 4 && now !== was; ++n) { was = now; now = one(now); } return now; }
  // (a page's lines of code in words of its own, a step in or in a sentence, too)
  if (file.endsWith('.md')) return one.loose(src).replace(/(^[ \t]*```)([a-z]*)([^\n]*\n)([\s\S]*?)(^[ \t]*```)|(`[^`\n]+`)/gm, (all, a, lang, rest, body, b, code) => {
    if (code) return one.loose(code);
    if (lang !== 'spl' && lang !== 'text' && lang !== 'repl' && lang !== '') return all;
    let text; try { text = lang === 'spl' ? one(body) : one.loose(body); } catch { text = one.loose(body); }
    return a + lang + rest + text + b;
  });
  if (file.endsWith('.json')) return src.replace(/"(?:\\.|[^"\\])*"/g, q => { if (!/[a-z]\.[a-z]|repeat|range\(/.test(q)) return q; const s = JSON.parse(q); let now = s; if (NAMES[s]) return JSON.stringify(NAMES[s]);
    try { now = /\n|^(let|say|use|def|for|repeat) |^[a-z]\w*(\.\w+)+ \w+=/.test(s) && !/`/.test(s) ? one(s) : s.replace(/`[^`\n]+`|^[^`]+$/g, one.loose); } catch { now = one.loose(s); }
    return now === s ? q : JSON.stringify(now); });
  return src.split('\n').map(one.loose).join('\n').replace(/\b(type\(\w+\) (?:==|!=) \\?")(number|string)(?=\\?")/g, (all, a, t) => a + TYPES[t]).replace(/(?<=\\n *|(?<![\w\\]))repeat ([\w.]+) as (\w+)/g, 'for $2 in 0..$1');
}

/** every file that has SPL in it */
export function places() {
  const out = /** @type {string[]} */ (['README.md']);
  const walk = (/** @type {string} */ dir, /** @type {RegExp} */ want, /** @type {RegExp | null} */ not = null) => { for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) { const p = dir + '/' + e.name; if (not?.test(p)) continue; if (e.isDirectory()) walk(p, want, not); else if (want.test(e.name)) out.push(p); } };
  walk('ui/spl', /\.(spl|md)$/); walk('ui/tutorials', /\.(spl|md|json)$/); walk('ui/docs', /\.md$/, /\/ref\/|search\.json/); walk('tools/manual/data', /\.json$/); walk('ui/table', /\.(spl|md|json|js)$/, /vendor/);
  walk('ui/os', /\.js$/, /later-index|catalog-en|micro-ported/); walk('ui/kit', /\.js$/, /vendor|three/); walk('ui/library-kinds', /\.(js|json)$/); walk('tools/manual/data', /\.txt$/); walk('docs', /\.md$/, /\/llm\/|SPL-REVIEW|docs\/SPL\.md/); walk('tests', /\.(m?js|spl)$/, /fixtures|spl-v2|spl-lint/); walk('ui/locales', /spl\.ftl$/);
  for (const e of fs.readdirSync(path.join(ROOT, 'ui'))) if (/\.js$/.test(e) && !/^(later-index|catalog|s88engine)/.test(e)) out.push('ui/' + e);
  for (const e of fs.readdirSync(path.join(ROOT, 'tools'))) if (/\.(m?js)$/.test(e) && !/^spl-one/.test(e)) out.push('tools/' + e);
  return out.sort();
}

/** the registry, from the machine without a screen */
export async function commands() {
  const H = createRequire(import.meta.url)('../tests/headless.js').boot(); await H.ready;
  const W = /** @type {any} */ (globalThis).window; if (W.S88App.ready) await W.S88App.ready();
  for (const c of W.S88C.all()) W.S88C.wordOf(c.id, 't');
  return W.S88C;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), only = args.filter(a => !a.startsWith('--')), one = rewriter(await commands());
  const own = only.filter(f => fs.existsSync(f) && fs.statSync(f).isFile()).map(f => path.relative(ROOT, path.resolve(f)));
  const files = [...new Set([...places().filter(f => !only.length || only.some(o => f.startsWith(o.replace(/^\.\//, '')))), ...own])]; let n = 0, bad = 0;
  for (const f of files) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8'); let now;
    try { now = rewriteFile(f, src, one); } catch (e) { console.log('CANNOT  ' + f + ': ' + /** @type {Error} */ (e).message); ++bad; continue; }
    if (now === src) continue; ++n;
    if (args.includes('--diff')) { const a = src.split('\n'), b = now.split('\n'); console.log('=== ' + f); a.forEach((l, i) => { if (l !== b[i]) console.log('- ' + l + '\n+ ' + b[i]); }); }
    else if (!args.includes('--write')) console.log(f);
    if (args.includes('--write')) fs.writeFileSync(path.join(ROOT, f), now);
  }
  console.log(`${n} of ${files.length} files ${args.includes('--write') ? 'changed' : 'would change'}`);
  process.exit(bad || args.includes('--check') && n ? 1 : 0);
}
