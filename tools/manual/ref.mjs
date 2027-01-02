// Writes the reference of the manual, ui/docs/ref/*.md: facts.mjs (what the program has) joined with tools/manual/data (the
// sentences) and the examples, each run to see what it leaves. The form of an entry is docs/MANUAL-STANDARD.md, 3.4.
//   node tools/manual/ref.mjs            write what is old
//   node tools/manual/ref.mjs --only cmd-note   write that page alone, and say what is wrong with it: a missing sentence, an example that
//                                               does not run, a name that is not there, a rule of the standard
//   node tools/manual/ref.mjs --check    say what is old, and fail
//   node tools/manual/ref.mjs --all      run every example again (else only the ones that changed; data/results.json keeps the rest)
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { COMMAND_PAGES, facts, root } from './facts.mjs';
import { diff, machine } from './machine.mjs';
import { index as bookIndex } from '../docs_index.mjs';
import { controls } from './controls.mjs';
import * as modules from './modules.mjs';

const DATA = join(root, 'tools/manual/data'), OUT = join(root, 'ui/docs/ref');
const read = (/** @type {string} */ f, or = {}) => (existsSync(join(DATA, f)) ? JSON.parse(readFileSync(join(DATA, f), 'utf8')) : or);
const slug = (/** @type {unknown} */ s) => String(s).toLowerCase().replace(/`/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'part';

/** the sentences: every file of data/, and what was missing or left over when they were asked for */
export const words = { commands: {}, libraries: {}, tables: {}, functions: read('functions.json'), args: read('args.json'), examples: read('examples.json'), keywords: read('keywords.json'), repl: read('repl.json'), controls: controls() };
for (const k of ['commands', 'libraries', 'tables']) { const d = join(DATA, k); if (existsSync(d)) for (const f of readdirSync(d).filter(f => f.endsWith('.json'))) words[k][f.slice(0, -5)] = JSON.parse(readFileSync(join(d, f), 'utf8')); }

/** an example's result, as the reader is shown it */
export async function outcome(src) {
  const m = await machine(), dice = 41617, last = src.split('\n').length;
  // (what a run is compared with has thrown the same dice, or a sound picked by chance is taken for the command's doing)
  const run = async text => { const own = Math.random; let n = dice; Math.random = () => (n = (n * 16807 + 11) % 2147483647) / 2147483647; try { return await m.run(text); } finally { Math.random = own; } };
  const r = await run(src); if (!r.ok) return { ok: false, error: r.error, line: r.line };
  const out = r.out.slice(0, 12).map(x => String(x).slice(0, 200));
  let base = r.before; if (last > 1 && !out.length) { const lines = src.split('\n'), l = lines[last - 1]; if (/^[a-z]+(\.\w+)+( |$)/.test(l)) { const b = await run(lines.slice(0, -1).join('\n')); if (b.ok) base = b.after; } }
  const told = v => { const s = v === undefined ? 'nothing' : typeof v === 'number' && !Number.isInteger(v) ? String(+v.toFixed(4)) : JSON.stringify(v); return s.length > 56 ? (Array.isArray(v) ? 'a list of ' + v.length : v && typeof v === 'object' ? 'a map' : s.slice(0, 53) + '...') : s; };
  const d = out.length ? [] : diff(JSON.parse(base), JSON.parse(r.after), 4), text = out.slice();
  for (const [at, was, now] of d) text.push(was === undefined ? at + ': added ' + told(now) : now === undefined ? at + ': removed' : at + ': was ' + told(was) + ', now ' + told(now));
  if (d.total > d.length) text.push('and ' + (d.total - d.length) + ' more changes');
  return { ok: true, text: text.join('\n') };
}
let again = process.argv.includes('--all'); const KEPT = read('results.json'), used = {}; export const broken = [];

const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : ''; let now = '';
/** `--share 2/8`: run the examples of that share of the pages alone, and print what they left (write() starts these) */
const SHARE = process.argv.includes('--share') ? String(process.argv[process.argv.indexOf('--share') + 1]).split('/').map(Number) : null;
const shareOf = (/** @type {string} */ page) => parseInt(createHash('sha1').update(page).digest('hex').slice(0, 6), 16) % (SHARE?.[1] || 1);
async function result(src, where) {
  if (ONLY && now !== ONLY) return '';
  if (SHARE && shareOf(now) !== SHARE[0]) return '';
  const key = createHash('sha1').update(src).digest('hex').slice(0, 12);
  if (!(key in KEPT) || again) { const t0 = Date.now(); if (process.env.SLOW) process.stderr.write(now + ' ' + where + ' '); const r = await outcome(src); if (!r.ok) { broken.push(where + ': line ' + r.line + ': ' + r.error); return null; } const s = await outcome(src); KEPT[key] = s.text === r.text ? r.text : r.text.split('\n').map(l => l.replace(/: (was|added) .*$/, ': changed')).join('\n'); if (process.env.SLOW) process.stderr.write(Date.now() - t0 + 'ms\n');  }
  used[key] = KEPT[key]; return KEPT[key];
}

// ---------------------------------------------------------------- how a value is written
const TYPES = { num: 'number', int: 'whole number', str: 'string', bool: 'true or false', list: 'list', obj: 'map', fn: 'function', any: 'any value', null: '`none`' };
const typeOf = t => String(t).replace(/\?$/, '').split('|').map(x => TYPES[x] || x).join(' or ');
const cell = s => String(s == null ? '' : s).replace(/\|/g, '/').replace(/\n/g, ' ');
const rows = (caption, head, list) => ['Table: ' + caption, '', '| ' + head.join(' | ') + ' |', '|' + head.map(() => ' --- |').join(''), ...list.map(r => '| ' + r.map(cell).join(' | ') + ' |'), ''];
const range = (q, unit) => (q.list ? choices(q.list) : q.min == null ? '' : q.min + ' to ' + q.max + (unit ? ' ' + unit : ''));
const choices = l => ((l = l.filter(x => x !== '')).length <= 12 ? l.join(', ') : l.length + ' choices: ' + l.slice(0, 5).join(', ') + ' and on to ' + l[l.length - 1]);
const deflt = q => (q.def == null ? '' : q.list ? q.list[q.def - (q.min || 0)] ?? q.def : q.def);
/** the program's own words made a sentence, where nobody has written one yet */
const plain = s => { s = String(s || '').trim(); if (!s) return ''; if (/^[^a-z]*$/.test(s)) s = s.toLowerCase(); s = s[0].toUpperCase() + s.slice(1); return /[.!?]$/.test(s) ? s : s + '.'; };
const stop = s => (s ? (/[.!?:]$/.test(s) ? s : s + '.') : '');

/** the sections of a chapter: a link to one that has gone leads to the chapter */
const headings = new Map(), headsOf = n => { if (!headings.has(n)) { const f = join(root, 'ui/docs', n + '.md'); headings.set(n, new Set(existsSync(f) ? [...readFileSync(f, 'utf8').replace(/^```[\s\S]*?^```/gm, '').matchAll(/^#{2,4} (.+)$/gm)].map(m => slug(m[1])) : [])); } return headings.get(n); };
/** make every page: a Map of name to text */
export async function pages() {
  const F = await facts(), out = new Map(), miss = [], left = [], where = new Map();
  const need = (kind, id, text, fallback) => { if (!text) miss.push([kind, id, now]); return text ? stop(text) : plain(fallback); };
  const over = (kind, given, real) => { for (const k of Object.keys(given || {})) if (!real.has(k)) left.push([kind, k, now]); };
  // ---- where each entry is, so that one can lead to another
  const put = (id, page) => { if (!where.has(id)) where.set(id, page + '.md#' + slug(id)); };
  for (const c of F.commands) if (c.spl) put(c.id, 'cmd-' + (c.page || 'additional'));
  for (const f of F.functions) put(f, 'functions');
  for (const [l, L] of Object.entries(F.libraries)) if (!L.screen) { where.set('use ' + l, 'lib-' + l + '.md'); const W = words.libraries[l] || {}; for (const f of Object.keys(L.funcs)) { const at = 'lib-' + l + '.md#' + slug(((W.functions || {})[f] || {}).row ? W.tableTitle || 'The rest of ' + l : f); where.set(l + ':' + f, at); if (!where.has(f)) where.set(f, at); } }
  for (const t of Object.values(F.tables)) if (!t.flat) for (const i of t.items) where.set(t.name + ':' + i.name, tablePage(t) + '.md#' + slug(i.name));
  const chapters = new Map(bookIndex().map(d => [d.name, d.title]));
  const linkTo = id => { if (where.has(id)) return '[`' + id.replace(/^\w[\w-]*:/, '') + '`](' + where.get(id) + ')'; let [n, h] = id.split('#'); if (h && !headsOf(n).has(h)) h = ''; if (chapters.has(n)) return '[' + chapters.get(n) + '](' + (existsSync(join(root, 'ui/docs', n + '.md')) ? '../' : '') + n + '.md' + (h ? '#' + h : '') + ')'; return null; };
  const related = (l, from) => { const got = [...new Set(l)].map(id => { const x = linkTo(id); if (!x) left.push(['see', from + ' > ' + id, now]); return x; }).filter(Boolean); return got.length ? ['See also: ' + got.join(', ') + '.', ''] : []; };
  const example = async (src, from) => { if (!src) { miss.push(['example', from, now]); return []; } const r = await result(src, from); return r == null ? [] : ['```spl alone', src, '```', '', ...(r ? ['```result', r.trimEnd(), '```', ''] : ['The song does not change.', ''])]; };
  const page = (name, title, about, body, kind = 'reference') => out.set(name, ['# ' + title, '', '<!-- ' + kind + ' -->', '<!-- Generated by tools/manual/ref.mjs -->', '', about, '', ...body].join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n');

  // ---------------------------------------------------------------- the commands
  const syntax = c => c.id + c.args.map(([k, t]) => (/\?$/.test(t) ? ' [' + k + '=' + short(t) + ']' : ' ' + k + '=' + short(t))).join('');
  // Some views register commands outside the chapter families. Keep these
  // searchable by their public SPL names, including the optional arguments.
  const additional = F.commands.filter(c => c.spl && !c.page);
  if (additional.length) {
    now = 'cmd-additional';
    const body = [];
    for (const c of additional.sort((a, b) => a.id.localeCompare(b.id, 'en'))) {
      const tip = (c.tip || c.label).replace(/\bmetre\b/g, 'meter').replace(/\bcolour\b/g, 'color')
        .replace('quavers or semiquavers', 'eighth or sixteenth notes').replace('has just played', 'played');
      body.push('## ' + c.id, '', '```text', syntax(c), '```', '', need('command', c.id, plain(tip), ''), '');
    }
    page(now, 'More SPL commands', 'Look up the arguments for a command by name. Brackets mark optional arguments. Some commands need a particular view, instrument or lesson open.', body);
  }
  for (const [name, title] of COMMAND_PAGES) {
    now = 'cmd-' + name; const W = words.commands[name] || {}, mine = F.commands.filter(c => c.page === name && c.spl).sort((a, b) => (a.id < b.id ? -1 : 1)), body = []; if (!mine.length) continue;
    over('command', W.commands, new Set(mine.map(c => c.id)));
    if (W.intro) body.push(W.intro, '');
    body.push(...rows('Commands on this page', ['Command', 'What it does'], mine.map(c => ['[`' + c.id + '`](#' + slug(c.id) + ')', firstSentence(((W.commands || {})[c.id] || {}).about) || plain(c.tip || c.label)])));
    for (const c of mine) {
      const w = (W.commands || {})[c.id] || {}, given = c.value && c.args.length <= 1; body.push('## ' + c.id, '');
      body.push('```text', syntax(c), '```', '');
      body.push(need('command', c.id, w.about, c.tip || c.label), '');
      if (c.args.length) body.push(...rows('Arguments of ' + c.id, ['Argument', 'Type', 'Needed', 'Range', 'Default', 'Description'], c.args.map(([k, t]) => {
        // (the sentences are kept by the name the program has for an argument, or by the word a script says)
        const own = c.names?.[k] ?? k, by = (/** @type {any} */ o) => (o || {})[k] ?? (o || {})[own], a = by(w.args) || by(W.args) || by(words.args) || (typeof c.tips?.[k] === 'string' && c.tips[k] ? c.tips[k].replace(/\.?$/, '.') : ''), q = k === 'value' && c.range ? c.range : null, unit = by(w.units);
        return ['`' + k + '`', q && q.opts && q.min == null && t !== 'str' ? 'string' : typeOf(t), /\?$/.test(t) ? 'No' : 'Yes', by(w.ranges) || (q ? choicesOr(q, unit) : ''), q && q.def != null && given ? q.def : '', need('argument', c.id + ' ' + k, a, '')]; })));
      if (w.needs || w.changes) body.push([w.needs && 'Needs: ' + stop(w.needs), w.changes && 'Changes: ' + stop(w.changes)].filter(Boolean).join(' '), '');
      if (c.confirm) body.push('> **Note:** On the screen this command asks before it acts. In a script it acts at once.', '');
      if (w.errors) body.push('Errors: ' + stop(w.errors), '');
      for (const n of w.notes ? [].concat(w.notes) : []) body.push('> **Note:** ' + stop(n), '');
      const e = w.example ? { src: w.example } : words.examples[c.id]; if (w.why) body.push('This command has no example here. ' + stop(w.why), ''); else body.push(...await example(e && e.src, c.id));
      body.push(...related([...(w.see || near(c.id, mine))], c.id));
    }
    page('cmd-' + name, title, need('page', 'cmd-' + name, W.about, title), body.concat(relatedPages(W, chapters)));
  }
  // ---------------------------------------------------------------- the functions every script has
  { now = 'functions'; const W = words.functions, body = [W.intro || '', '']; over('function', W.functions, new Set(F.functions));
    body.push(...rows('Built-in functions', ['Function', 'What it does'], F.functions.slice().sort().map(f => ['[`' + f + '`](#' + slug(f) + ')', firstSentence(((W.functions || {})[f] || {}).about)])));
    for (const f of F.functions.slice().sort()) body.push(...await entry(f, (W.functions || {})[f] || {}, null, 'function', f, ''));
    page('functions', 'Built-in functions', need('page', 'functions', W.about, ''), body.concat(relatedPages(W, chapters))); }
  /** a function's entry: a built-in one's or a library's */
  async function entry(f, w, d, kind, id, lib) {
    // a module that ADD MODULE offers says what it does over its def; its jacks and knobs are read from one that is made
    const M = d && !w.about && d.module, name = M && modules.nameOf(M.title), shape = M ? await modules.made(lib, modules.callOf(f, M.args, name), name) : w.panel ? await modules.made(lib, w.panel.call, w.panel.name) : null;
    if (M) w = { ...w, about: 'Adds the module ' + name + '. ' + d.comment, returns: w.returns || (shape.jacks.length ? 'a map of its jacks' : ''), example: w.example || modules.example(lib, f, M.args, name, M.group, shape) };
    const ps = d ? d.params : Object.keys(w.params || {}), body = ['## ' + f, '', '```text', w.syntax || f + '(' + ps.join(', ') + ')', '```', '', need(kind, id, w.about, d && d.comment), ''];
    if (d) over('parameter of ' + id, w.params, new Set(ps));
    if (ps.length) body.push(...rows('Parameters of ' + f, ['Parameter', 'Type', 'Description'], ps.map(p => { const x = (w.params || {})[p] || (d && F.libraries[lib].modular && words.args['()' + p] || ''), m = /^\(([^)]*)\)\s*(.*)$/.exec(x); return ['`' + p + '`', m ? m[1] : '', need('parameter', id + ' ' + p, m ? m[2] : x, '')]; })));
    if (w.returns) body.push('Returns: ' + stop(w.returns), ''); else if (kind === 'function') miss.push(['returns', id, now]);
    if (shape) for (const t of modules.tables(f, shape)) body.push(...rows(...t));
    if (w.errors) body.push('Errors: ' + stop(w.errors), '');
    for (const n of w.notes ? [].concat(w.notes) : []) body.push('> **Note:** ' + stop(n), '');
    if (w.why) body.push('This function has no example here. ' + stop(w.why), ''); else body.push(...await example(w.example, (lib ? lib + ' ' : '') + f)); body.push(...related(w.see || [], id)); return body;
  }

  /** every effect that can be a module, by kind, as os/core/rack-fx.js reads them */
  function effectModules() {
    const X = F.w.S88RackFx, cell = x => String(x).replace(/\|/g, '\\|'), out = ['## The effects', ''];
    for (const [kind] of X.KINDS) { const list = X.all().filter(d => d.kind === kind), title = kind[0].toUpperCase() + kind.slice(1); if (!list.length) continue;
      out.push('### ' + title, '', ...rows(title + ' effects', ['Name', 'Settings', 'Heavy'], list.map(d => ['`' + cell(d.name) + '`',
        (d.modes ? ['MODE'] : []).concat(d.settings.map(q => q.name), d.mix == null ? [] : ['MIX']).map(cell).join(', '), X.slotsOf(d.cost(0)) >= X.HEAVY ? 'Yes' : 'No']))); }
    return out;
  }

  // ---------------------------------------------------------------- the libraries
  for (const [n, L] of Object.entries(F.libraries)) {
    if (L.screen) continue; now = 'lib-' + n; const W = words.libraries[n] || {}, fs = Object.entries(L.funcs), body = [];
    over('function of ' + n, W.functions, new Set(fs.map(x => x[0])));
    body.push('```text', 'use "' + n + '"', '```', ''); if (L.uses.length) body.push('It brings in ' + L.uses.map(u => (F.libraries[u] && !F.libraries[u].screen ? '[`' + u + '`](lib-' + u + '.md)' : '`' + u + '`')).join(', ') + '.', '');
    if (W.intro) body.push(W.intro, '');
    const wordy = fs.filter(([f]) => !((W.functions || {})[f] || {}).row), table = fs.filter(([f]) => ((W.functions || {})[f] || {}).row);
    if (fs.length) body.push(...rows('Functions of ' + n, ['Function', 'What it does'], wordy.map(([f]) => ['[`' + f + '`](#' + slug(f) + ')', firstSentence(((W.functions || {})[f] || {}).about) || firstSentence(plain(L.funcs[f].comment))])));
    for (const [f, d] of wordy) body.push(...await entry(f, (W.functions || {})[f] || {}, d, 'library function', n + ' ' + f, n));
    if (table.length) { body.push('## ' + (W.tableTitle || 'The rest of ' + n), '', W.tableIntro || '', '', ...rows(W.tableTitle || 'The rest of ' + n, ['Function', 'What it does'], table.map(([f, d]) => ['`' + f + '(' + d.params.join(', ') + ')`', stop(((W.functions || {})[f] || {}).about)])), ...(await example(W.tableExample, n + ' table'))); }
    if (W.effects) body.push(...effectModules());
    page('lib-' + n, 'The ' + n + ' library', need('page', 'lib-' + n, W.about, L.comment.split('\n')[0]), body.concat(relatedPages(W, chapters)));
  }

  // ---------------------------------------------------------------- the tables
  for (const t of Object.values(F.tables)) {
    now = tablePage(t); const W = words.tables[t.name] || {}, body = [W.intro || '', ''], of = i => (W.items || {})[i.name] || {}; over('item of ' + t.name, W.items, new Set(t.items.map(i => i.name)));
    if (W.example) body.push(...await example(W.example, t.name));
    const about = i => need(t.name, i.name, of(i).about, i.tip);
    if (t.flat) {
      const groups = t.grouped ? [...new Set(t.items.map(i => i.group))] : [''], extra = columns(t.name);
      for (const g of groups) { if (g) body.push('## ' + g, ''); const l = t.items.filter(i => i.name.trim() && (!t.grouped || i.group === g)); body.push(...rows((g ? g + ': ' : '') + t.title.toLowerCase(), ['Name', ...extra.map(x => x[0]), 'Description'], l.map(i => [t.words ? '`' + i.name + '`' : '**' + i.name + '**', ...extra.map(x => x[1](i)), about(i)]))); }
      for (const [h, l] of t.extra || []) body.push('## ' + h, '', l.join(', ') + '.', '');
    } else for (const i of t.items) {
      const w = of(i); body.push('## ' + (i.name || 'OFF'), '', about(i), '');
      if (i.models) body.push('Models: ' + i.models.filter(Boolean).join(', ') + '.', ''); if (i.modes) body.push(t.name === 'mangles' ? 'Works on: ' + i.modes.map(m => ['poly', 'mono', 'chord', 'drum', 'chord', 'audio'][m] || m).join(', ') + ' tracks.' : 'Modes: ' + i.modes.join(', ') + '.', '');
      if (i.side) body.push('It listens to a second track, its key track.', '');
      if (t.words && (i.ins.length || i.outs.length)) body.push([i.ins.length && 'Inputs: ' + i.ins.map(x => '`' + x[0] + '`').join(', ') + '.', i.outs.length && 'Outputs: ' + i.outs.map(x => '`' + x[0] + '`').join(', ') + '.'].filter(Boolean).join(' '), '');
      if (i.names) body.push(...rows(i.name + ' sets', ['Name', 'Frames'], i.names));
      if (i.params && i.params.length) body.push(...rows((t.words ? 'Parameters of ' : 'Controls of ') + (i.name || 'OFF'), ['Control', 'Range', ...(i.params.some(q => q.def != null) ? ['Default'] : []), ...(i.params.some(q => q.need) ? ['Needs'] : []), 'Function'], i.params.map(q => [t.words ? '`' + q.label + '`' : '**' + q.label + '**' + (q.models ? ' ' + modelNote(q.models) : ''), range(q, (w.units || {})[q.label]) || '0 to 127', ...(i.params.some(q => q.def != null) ? [deflt(q)] : []), ...(i.params.some(q => q.need) ? [q.need ? '**' + q.need + '** operator' : ''] : []), need(t.name + ' control', i.name + ' ' + q.id, (w.params || {})[q.id] || (w.params || {})[q.label] || (W.params || {})[q.label] || (t.name === 'destinations' ? destination(q) : ''), q.tip)])));
      if (w.notes) for (const n of [].concat(w.notes)) body.push('> **Note:** ' + stop(n), '');
      const auto = TEMPLATES[t.name] && TEMPLATES[t.name](i, F); if (w.example || auto) body.push(...await example(w.example || auto, t.name + ' ' + i.name)); body.push(...related(w.see || [], t.name + ' ' + i.name));
    }
    page(tablePage(t), t.title, need('page', tablePage(t), W.about, ''), body.concat(relatedPages(W, chapters)));
  }
  // the REPL's words
  { now = 'ref-repl'; const W = words.repl, cats = [...new Set(F.repl.map(r => r.cat))]; page('ref-repl', 'REPL commands', need('page', 'ref-repl', W.about, ''), [W.intro || '', '', ...cats.flatMap(c => ['## ' + c[0] + c.slice(1).toLowerCase(), '', ...rows(c[0] + c.slice(1).toLowerCase() + ' commands', ['Command', 'Write', 'What it does', 'Example'], F.repl.filter(r => r.cat === c).map(r => ['`' + r.cmd + '`', '`' + r.syntax + '`', need('REPL command', r.cmd, (W.commands || {})[r.cmd], r.desc), '`' + r.example + '`']))]), ...relatedPages(W, chapters)]); }
  // the keys, by hand (data/keys.json)
  { now = 'ref-keys'; const W = read('keys.json', { groups: [] }); page('ref-keys', 'Keyboard shortcuts', need('page', 'ref-keys', W.about, ''), [W.intro || '', '', ...W.groups.flatMap(g => ['## ' + g.title, '', g.about || '', '', ...rows(g.title, ['Key', 'What it does'], g.keys)]), ...relatedPages(W, chapters)]); }
  // the controls of the window, screen by screen and part by part (data/controls.json, whose links are written as in a chapter)
  { now = 'ref-controls'; const W = words.controls; page('ref-controls', 'Controls', need('page', 'ref-controls', W.about, ''), [W.intro || '', '', ...(W.screens || []).flatMap(s => ['## ' + s.title, '', s.about || '', '', ...(s.address ? ['Open it at ' + (/[.:]/.test(s.address) ? '[`' + s.address + '`](' + s.address + ')' : '`' + s.address + '`') + '.', ''] : []), ...[...new Set(s.controls.map(c => c.part || ''))].flatMap(p => rows(s.title + (p ? '. ' + p : ''), ['Control', 'Range', 'Function'], s.controls.filter(c => (c.part || '') === p).map(c => ['**' + c.name + '**', c.range || 'Button', need('control', s.title + ' ' + c.name, c.about, '').replace(/\]\((ref\/)?([\w-]+\.md)/g, (m, r, f) => '](' + (r ? '' : '../') + f)])))]), ...relatedPages(W, chapters)]); }
  return { pages: out, miss, left, where };
}
function tablePage(t) { return t.words ? 'words-' + t.name.replace(/-words$/, '') : 'ref-' + t.name; }
const sentence = s => (/[a-z]/.test(s) ? s : s[0] + s.slice(1).toLowerCase());
const short = t => String(t).replace(/\?$/, '').replace(/\bnum\b/, 'NUMBER').replace(/\bint\b/, 'WHOLE').replace(/\bstr\b/, 'TEXT').replace(/\bbool\b/, 'TRUE').replace(/\blist\b/, 'LIST').replace(/\bobj\b/, 'MAP').toUpperCase();
/** a value picked from a list: by its name, or (where the range has numbers) by its number, which the names are given beside */
const optsOf = q => (Array.isArray(q.opts) ? q.opts.map(c => (Array.isArray(c) ? c[1] : c && c.label) ?? c) : null);
const choicesOr = (q, unit) => { const o = optsOf(q); return o && o.length ? (q.min != null ? o.length <= 12 ? o.map((x, i) => (q.min + i) + ' ' + x).join(', ') : q.min + ' to ' + q.max : choices(o)) : q.min != null ? q.min + ' to ' + q.max + (unit ? ' ' + unit : '') : ''; };
const firstSentence = s => { const m = /^.*?[.!?](?=\s|$)/.exec(s || ''); return m ? m[0] : s || ''; };
const near = (id, all) => { const at = all.findIndex(c => c.id === id), fam = id.split('.').slice(0, -1).join('.'); return all.filter((c, i) => c.id !== id && c.id.startsWith(fam + '.') && Math.abs(i - at) <= 2).map(c => c.id); };
const relatedPages = (W, chapters) => { const l = [...new Set((W.guide || []).filter(n => chapters.has(n.split('#')[0])).map(n => (n.includes('#') && !headsOf(n.split('#')[0]).has(n.split('#')[1]) ? n.split('#')[0] : n)))]; return l.length ? ['## Related topics', '', ...l.map(n => { const [c, h] = n.split('#'); return '- [' + chapters.get(c) + '](' + (existsSync(join(root, 'ui/docs', c + '.md')) ? '../' : '') + c + '.md' + (h ? '#' + h : '') + ')'; }), ''] : []; };
const modelNote = l => '(' + (l.length > 4 ? l.length + ' models' : l.join(', ')) + ')';
const keyName = k => String(k).split('+').map(x => ({ cmd: 'Command or Control', shift: 'Shift', alt: 'Option or Alt', ' ': 'Space', space: 'Space', esc: 'Escape', escape: 'Escape', enter: 'Return', up: 'Up', down: 'Down', left: 'Left', right: 'Right' }[x.toLowerCase()] || (x.length === 1 ? x.toUpperCase() : x))).join('-');
/** the columns a table has besides its names and its sentences */
function columns(name) {
  const notes = 'C C# D D# E F F# G G# A A# B'.split(' ');
  return { scales: [['Steps from the root', i => i.steps.join(' ')], ['On C', i => i.steps.map(s => notes[s % 12]).join(' ')]], chords: [['Written on C', i => 'C' + (i.sign || '')], ['Tones', i => (i.tones || []).join(' ')]], tunings: [['Notes', i => (i.scale ? i.scale.length : 12)]], filters: [['Cost', i => i.cost], ['SHAPE sets', i => (i.shape ? i.shape.toLowerCase() : 'nothing')]], algorithms: [['Heard', i => i.algo.out.map(o => 'ABCD'[o]).join(' ')]], 'effect-words': [['Takes', i => (Array.isArray(i.takes) && typeof i.takes[0] === 'number' ? i.takes[0] + (i.takes[1] !== i.takes[0] ? ' to ' + i.takes[1] : '') + ' values' : (i.takes || []).map(x => '`' + x + '`').join(', '))]] }[name] || [];
}
const destination = q => (q.whole ? 'Moves **' + q.label + '** in whole steps.' : 'Moves **' + q.label + '**' + (q.curve === 'exp' ? ' by ratio, so equal amounts sound equal' : '') + '.');
/** an example for each item of a table, where the way to use one is the same for all */
const TEMPLATES = {
  inserts: i => 'track.select track=2\ninsert.add track=2 type=' + JSON.stringify(i.name),
  mangles: i => 'track.select track=' + (i.modes && !i.modes.includes(0) && i.modes.includes(3) ? 0 : 2) + '\nmangle.add type=' + JSON.stringify(i.name),
  operators: i => 'track.select track=2\nsound.put sound={patch: {ops: [{type: ' +
    JSON.stringify(i.name) + ', level: 100}]}}',
};

if (ONLY) {
  const { check } = await import('./check.mjs'), r = await pages(), text = r.pages.get(ONLY); if (!text) { console.log('There is no page ' + ONLY + '. They are: ' + [...r.pages.keys()].join(' ')); process.exit(1); }
  mkdirSync(OUT, { recursive: true }); writeFileSync(join(OUT, ONLY + '.md'), text);
  const m = r.miss.filter(x => x[2] === ONLY), l = r.left.filter(x => x[2] === ONLY), rules = check(text, ONLY, { generated: true }).filter(b => b.rule !== 'heading'); const lines = text.split('\n');
  for (const [k, id] of m) console.log('no ' + k + ': ' + id); for (const [k, id] of l) console.log('not there: ' + k + ' ' + id); for (const b of broken) console.log('does not run: ' + b); for (const b of rules) console.log('[' + b.rule + '] ' + b.why + '  <- ' + (lines[b.line - 1] || '').slice(0, 90));
  console.log(ONLY + ': ' + m.length + ' missing, ' + l.length + ' not there, ' + broken.length + ' broken, ' + rules.length + ' against the standard'); process.exit(m.length + l.length + broken.length + rules.length ? 1 : 0);
}
/** every example again, a share of the pages to a process: what each left is kept, and the pages are then made from that */
async function runAll() {
  const many = +(process.env.SHARES || 0) || Math.max(1, Math.min(10, cpus().length >> 1));
  /** @typedef {{ used: Record<string, string>, broken: string[] }} Share */
  const got = await Promise.all(Array.from({ length: many }, (_, i) => new Promise((/** @type {(s: Share) => void} */ done, fail) => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--all', '--share', i + '/' + many], { stdio: ['ignore', 'pipe', 'inherit'] }); let out = '';
    p.stdout.on('data', d => { out += d; }); p.on('error', fail);
    p.on('close', code => { const line = out.split('\n').find(l => l.startsWith('SHARE ')); if (code || !line) fail(new Error('share ' + i + ' of the examples stopped: ' + code)); else done(JSON.parse(line.slice(6))); });
  })));
  for (const k of Object.keys(KEPT)) delete KEPT[k];
  for (const g of got) { Object.assign(KEPT, g.used); broken.push(...g.broken); }
  again = false;
}
if (SHARE) { await pages(); await new Promise(done => process.stdout.write('SHARE ' + JSON.stringify({ used, broken }) + '\n', () => done(null))); process.exit(0); }
export async function write({ check = false } = {}) {
  if (again) await runAll();
  const made = await pages(), old = []; mkdirSync(OUT, { recursive: true });
  for (const [n, text] of made.pages) { const f = join(OUT, n + '.md'); if (existsSync(f) && readFileSync(f, 'utf8') === text) continue; old.push(n); if (!check) writeFileSync(f, text); }
  for (const f of readdirSync(OUT)) if (f.endsWith('.md') && !made.pages.has(f.slice(0, -3)) && !/^index-/.test(f)) { old.push(f.slice(0, -3) + ' (gone)'); if (!check) rmSync(join(OUT, f)); }
  const cache = join(DATA, 'results.json');
  const results = JSON.stringify(Object.fromEntries(Object.entries(used).sort(([a], [b]) => a < b ? -1 : 1)), null, 1) + '\n';
  if (!existsSync(cache) || readFileSync(cache, 'utf8') !== results) {
    if (check) old.push('tools/manual/data/results.json');
    else writeFileSync(cache, results);
  }
  return { ...made, old, broken };
}
if (process.argv[1] && process.argv[1].endsWith('ref.mjs')) {
  const check = process.argv.includes('--check'), r = await write({ check });
  if (r.broken.length) console.log('Examples that do not run:\n  ' + r.broken.join('\n  '));
  if (check && r.old.length) console.log('Old: ' + r.old.join(' ') + '\nRun node tools/manual/ref.mjs'); else console.log(r.pages.size + ' pages, ' + r.old.length + ' written, ' + r.miss.length + ' without a sentence, ' + r.left.length + ' sentences for things that are not there');
  for (const [kind, name, page] of r.miss) console.error(page + ': missing ' + kind + ' for ' + name);
  for (const [kind, name, page] of r.left) console.error(page + ': unknown ' + kind + ' ' + name);
  process.exit((check && r.old.length) || r.broken.length || r.miss.length || r.left.length ? 1 : 0);
}
