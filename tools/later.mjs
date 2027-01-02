// WHICH SCRIPTS OF THE PAGE CAN WAIT until something in them is used, and what the page has to know of each until then: writes
// ui/later-index.js, which ui/later.js reads. Beside it ui/os/menus.json: where each command is in the menus.
//   node tools/later.mjs            writes it          --check  fails when it is out of date
//   node tools/later.mjs --report   what starts with the page and why, the biggest first
// Every file is read (what it does as it is loaded: its globals, the members it adds, what it calls), and the song's commands
// are run once in node (tests/headless.js) to see what each file really adds. A file waits by itself when all it does is that.
// tools/later.json says what cannot be told from the code: which files the page wants at once, which belong together, and
// which calls may happen late.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseSync } from 'rolldown/utils';
import { loadList } from './os_files.mjs';

/** @typedef {any} Any */
/** what a text is, in a few letters, as the page tells it @type {(s: string) => string} */
export const hash = (() => { const w = vm.createContext({}); vm.runInContext(fs.readFileSync(new URL('../ui/later.js', import.meta.url), 'utf8'), w); return w.S88Later.hash; })();
const ROOT = fileURLToPath(new URL('..', import.meta.url)), UI = path.join(ROOT, 'ui/'), OUT = UI + 'later-index.js', MENUS = UI + 'os/menus.json';
const say = JSON.parse(fs.readFileSync(ROOT + 'tools/later.json', 'utf8'));
/** the page's own scripts, after the song's commands: ui/page.json */
export const pageList = /** @type {string[]} */ (JSON.parse(fs.readFileSync(UI + 'page.json', 'utf8')).files);

// ======================================================================= what a file does as it is loaded, read from its text
const BUILT_IN = /^(new )?~(Object|Array|Math|JSON|Map|Set|WeakMap|WeakSet|WeakRef|Number|String|Boolean|Symbol|RegExp|parseInt|parseFloat|isFinite|isNaN|\w+Array|ArrayBuffer|DataView|Promise|Proxy|Reflect|Date|Intl|TextEncoder|TextDecoder|URL|URLSearchParams|Error|require|matchMedia|encodeURIComponent|localStorage)\b/;
const READS = /\.(map|slice|find|filter|concat|flatMap|indexOf|includes|forEach|findIndex|some|every|join|replace|keys|values|entries|get|has|split|test)$/;
// f a function, a a list, o an object: a stand-in can be told from none of these until it is used. p: the thing itself is wanted at once
const GETTERS = new WeakSet(); // (what a property is read with: what it gives is known only when it is asked)
const kindOf = (/** @type {Any} */ v) => GETTERS.has(v) ? 'p' : typeof v === 'function' ? /^class\b/.test(Function.prototype.toString.call(v)) ? 'p' : 'f' : Array.isArray(v) ? 'a' : v && typeof v === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(v)) ? 'o' : 'p';

/** @param {string} file @returns {{ writes: [string, number, string][], calls: [string, number][], reads: Set<string>, text: string, lines: number, size: number }} */
export function scan(file) {
  const text = fs.readFileSync(UI + file, 'utf8'), made = parseSync(file, text);
  if (made.errors.length) throw new Error(file + ': ' + made.errors[0].message);
  const writes = /** @type {[string, number, string][]} */ ([]), calls = /** @type {[string, number][]} */ ([]), reads = /** @type {Set<string>} */ (new Set()), ran = new Set();
  const lineOf = (/** @type {number} */ at) => text.slice(0, at).split('\n').length;
  /** @typedef {{ m: Map<string, Any>, up: Scope | null }} Scope */
  const look = (/** @type {Scope | null} */ sc, /** @type {string} */ n) => { for (let s = sc; s; s = s.up) if (s.m.has(n)) return s.m.get(n); return null; };
  const bare = (/** @type {Any} */ e) => { while (e && (e.type === 'ParenthesizedExpression' || e.type === 'ChainExpression')) e = e.expression; return e; };
  const isFn = (/** @type {Any} */ n) => !!n && /^(FunctionExpression|ArrowFunctionExpression|FunctionDeclaration)$/.test(n.type);
  /** where an expression leads from the page: 'S88App.foo', '~name' another global, '' the page itself; null something of the file's own @type {(e: Any, sc: Scope) => string | null} */
  const pathOf = (e, sc) => {
    e = bare(e);
    switch (e && e.type) {
      case 'Identifier': { const v = look(sc, e.name); if (v) return v.path ?? null; return ['window', 'globalThis', 'self'].includes(e.name) ? '' : /^S88/.test(e.name) ? e.name : '~' + e.name; }
      case 'MemberExpression': { const b = pathOf(e.object, sc); if (b == null) return null; const k = e.computed ? e.property.type === 'Literal' ? String(e.property.value) : '*' : e.property.name; return b ? b + '.' + k : k; }
      case 'LogicalExpression': return e.operator === '&&' ? pathOf(e.right, sc) ?? pathOf(e.left, sc) : pathOf(e.left, sc) ?? pathOf(e.right, sc);
      case 'ConditionalExpression': return pathOf(e.consequent, sc) ?? pathOf(e.alternate, sc);
      case 'AssignmentExpression': return pathOf(e.left, sc);
    }
    return null;
  };
  /** @type {(e: Any, sc: Scope) => string} */
  const kind = (e, sc) => { e = bare(e); if (isFn(e)) return 'f'; if (e?.type === 'ArrayExpression') return 'a'; if (/^(Literal|TemplateLiteral|NewExpression|ClassExpression|UnaryExpression|BinaryExpression)$/.test(e?.type)) return 'p'; if (e?.type === 'Identifier') return look(sc, e.name)?.fn ? 'f' : 'o'; if (e?.type === 'CallExpression' && e.arguments.length && pathOf(e.callee, sc) === '~Object.assign') return kind(e.arguments[0], sc); return 'o'; };
  /** @type {(p: Any, sc: Scope, v?: Any) => void} */
  const bind = (p, sc, v) => {
    if (!p) return;
    if (p.type === 'Identifier') sc.m.set(p.name, v || {});
    else if (p.type === 'AssignmentPattern') bind(p.left, sc);
    else if (p.type === 'RestElement') bind(p.argument, sc);
    else if (p.type === 'ArrayPattern') p.elements.forEach((/** @type {Any} */ q) => bind(q, sc));
    else if (p.type === 'ObjectPattern') for (const q of p.properties) bind(q.type === 'RestElement' ? q.argument : q.value, sc, v?.path != null && q.key?.name ? { path: v.path ? v.path + '.' + q.key.name : q.key.name } : undefined);
  };
  const hoist = (/** @type {Any[]} */ body, /** @type {Scope} */ sc) => {
    for (const d of body) if (d.type === 'FunctionDeclaration') sc.m.set(d.id.name, { fn: d, sc }); else if (d.type === 'ClassDeclaration') sc.m.set(d.id.name, {});
      else if (d.type === 'VariableDeclaration') for (const v of d.declarations) { const i = bare(v.init); if (isFn(i) && v.id.type === 'Identifier') sc.m.set(v.id.name, { fn: i, sc }); else bind(v.id, sc); }
  };
  /** a function that is called as the file is loaded @type {(fn: Any, sc: Scope, args?: Any[], from?: Scope) => void} */
  const run = (fn, sc, args = [], from = sc) => {
    if (ran.has(fn)) return; ran.add(fn);
    const s = /** @type {Scope} */ ({ m: new Map(), up: sc });
    fn.params.forEach((/** @type {Any} */ p, /** @type {number} */ i) => { const a = bare(args[i]), at = a ? pathOf(a, from) : null; bind(p, s, isFn(a) ? { fn: a, sc: from } : at != null ? { path: at } : undefined); });
    if (fn.body.type === 'BlockStatement') { hoist(fn.body.body, s); go(fn.body.body, s); } else go(fn.body, s);
  };
  /** @type {(n: Any, sc: Scope) => void} */
  const go = (n, sc) => {
    if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(x => go(x, sc)); return; }
    if (!n.type || isFn(n)) return;
    switch (n.type) {
      case 'ClassDeclaration': case 'ClassExpression': go(n.superClass, sc); for (const b of n.body.body) if (b.static && b.value) go(b.value, sc); return;
      case 'BlockStatement': { const s = { m: new Map(), up: sc }; hoist(n.body, s); go(n.body, s); return; }
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': { const s = { m: new Map(), up: sc }; for (const k of ['init', 'left']) if (n[k]?.type === 'VariableDeclaration') hoist([n[k]], s); for (const k of ['init', 'left', 'right', 'test', 'update', 'body']) go(n[k], s); return; }
      case 'VariableDeclaration': for (const d of n.declarations) { go(d.init, sc); const i = bare(d.init), at = i && !isFn(i) ? pathOf(i, sc) : null; if (at != null) bind(d.id, sc, { path: at }); } return;
      case 'AssignmentExpression': {
        go(n.right, sc); const l = bare(n.left);
        if (l.type === 'MemberExpression') { const at = pathOf(l, sc); if (at != null) writes.push([at, lineOf(n.start), kind(n.right, sc)]); go(l.object, sc); if (l.computed) go(l.property, sc); } else if (l.type === 'Identifier') { const v = look(sc, l.name), at = pathOf(n.right, sc); if (v && at != null) v.path = at; }
        return;
      }
      case 'MemberExpression': { const at = pathOf(n, sc); if (at != null) { reads.add(at); return; } go(n.object, sc); if (n.computed) go(n.property, sc); return; }
      case 'Identifier': { const at = pathOf(n, sc); if (at) reads.add(at); return; }
      case 'Property': if (n.computed) go(n.key, sc); go(n.value, sc); return;
      case 'NewExpression': case 'CallExpression': {
        const c = bare(n.callee), at = isFn(c) ? null : pathOf(c, sc), known = c.type === 'Identifier' ? look(sc, c.name) : null;
        if (isFn(c)) { go(n.arguments, sc); run(c, sc, n.arguments); return; }
        if (known?.fn) { go(n.arguments, sc); run(known.fn, known.sc, n.arguments, sc); return; }
        if (at === '~Object.assign') { const to = pathOf(n.arguments[0], sc); if (to != null) for (const o of n.arguments.slice(1)) for (const p of bare(o).properties || [{}]) writes.push([(to ? to + '.' : '') + (p.key?.name || p.key?.value || '*'), lineOf(n.start), p.kind === 'get' ? 'p' : p.value ? kind(p.value, sc) : 'o']); }
        if (at != null) calls.push([(n.type === 'NewExpression' ? 'new ' : '') + at, lineOf(n.start)]); else if (c.type === 'MemberExpression') go(c.object, sc);
        const now = c.type === 'MemberExpression' && /^(forEach|map|filter|reduce|flatMap|some|every|find|findIndex|sort|from|replace)$/.test(c.property.name || '');
        for (const a of n.arguments) { const u = bare(a), v = u.type === 'Identifier' ? look(sc, u.name) : null; if (!isFn(u)) go(a, sc); if (now && isFn(u)) run(u, sc); else if (now && v?.fn) run(v.fn, v.sc); }
        return;
      }
    }
    for (const k in n) if (k !== 'type' && k !== 'start' && k !== 'end' && k !== 'label') go(n[k], sc);
  };
  const top = /** @type {Scope} */ ({ m: new Map(), up: null }), body = /** @type {Any} */ (made.program).body;
  hoist(body, top); go(body, top);
  return { writes, calls, reads, text, lines: text.split('\n').length, size: text.length };
}

// ======================================================================= what the song's files add, seen as they are run in node
/** @typedef {{ globals: Record<string, string>, members: [string, string, string][], changes: string[], commands: string[], needs: string[], keeps: Record<string, string[]> }} Seen */
/** @returns {Promise<{ seen: Record<string, Seen>, menus: string, cards: Map<string, Any>, sets: Map<string, string> }>} */
async function watch() {
  const g = /** @type {Any} */ (globalThis), seen = /** @type {Record<string, Seen>} */ ({}), { boot } = createRequire(import.meta.url)('../tests/headless.js');
  /** every object the page's globals lead to, three steps deep, and what it holds */
  const look = () => {
    const out = /** @type {Map<Any, [string, Map<string, Any>]>} */ (new Map()), q = /** @type {[Any, string, number][]} */ (Object.getOwnPropertyNames(g).filter(k => /^S88/.test(k)).map(k => [g[k], k, 0]));
    for (let i = 0; i < q.length; ++i) {
      const [o, at, deep] = q[i]; if (!o || typeof o !== 'object' && typeof o !== 'function' || out.has(o) || ArrayBuffer.isView(o)) continue;
      const names = Object.getOwnPropertyNames(o), whole = Array.isArray(o) || names.length > 3000, m = new Map(whole ? [['length', names.length]] : []);
      if (!whole) for (const k of names) if (typeof o !== 'function' || !/^(length|name|prototype|arguments|caller)$/.test(k)) { const d = Object.getOwnPropertyDescriptor(o, k); m.set(k, d && 'value' in d ? d.value : d?.get); if (d?.get) GETTERS.add(d.get); }
      if (o instanceof Map || o instanceof Set) m.set('size', o.size);
      out.set(o, [at, m]); if (deep < 3 && !whole && at !== 'S88.song') for (const [k, v] of m) q.push([v, at + '.' + k, deep + 1]);
    }
    return out;
  };
  let was = look(); const ids = new Set(), needs = new Set(), kept = new Set(), all = () => /** @type {Any[]} */ (g.S88C?.all ? g.S88C.all() : []);
  const H = boot({ around: (/** @type {string} */ f, /** @type {() => Any} */ go) => {
    const had = new Set(Object.getOwnPropertyNames(g)), r = go(), is = look(), s = seen[f] = /** @type {Seen} */ ({ globals: {}, members: [], changes: [], commands: [], needs: [], keeps: {} });
    for (const k of Object.getOwnPropertyNames(g)) if (/^S88/.test(k) && !had.has(k)) s.globals[k] = kindOf(g[k]);
    for (const [o, [at, m]] of was) { const now = is.get(o)?.[1]; if (now) for (const [k, v] of now) if (!m.has(k)) s.members.push([at, k, kindOf(v)]); else if (m.get(k) !== v) s.changes.push(at + '.' + k); }
    for (const c of all()) if (!ids.has(c.id)) { ids.add(c.id); s.commands.push(c.id); }
    for (const n of g.S88C?.needList ? g.S88C.needList() : []) if (!needs.has(n.name)) { needs.add(n.name); s.needs.push(n.name); }
    for (const [kind, list] of /** @type {[string, string[]][]} */ ([['labs', g.S88LabStore?.all() || []], ['hosts', (g.S88Hosts?.defs() || []).map((/** @type {Any} */ d) => d.id)], ['programs', Object.keys(g.S88Micro?.OWN || {})]])) for (const id of list) if (!kept.has(kind + id)) { kept.add(kind + id); (s.keeps[kind] ||= []).push(id); }
    was = is; return r;
  } });
  await H.ready;
  if (H.errors.length) throw new Error('the commands did not start: ' + H.errors[0]);
  // where each command is in the menus, for the page to say without making them all (ui/finder.js)
  const menus = '{\n' + all().map(c => JSON.stringify(c.id) + ': ' + JSON.stringify(g.S88Menu.of(c.id) || '')).join(',\n') + '\n}\n';
  // where the commands that hold a value put it, with each kind of track and layer in front: # a number, * any name (an argument
  // of its own). One whose place depends on what it is given is asked with what it makes up for itself, and told by the
  // beginning of each place: up to the second name after the last number
  const sets = /** @type {Map<string, string>} */ (new Map()), M = g.S88, U = g.S88State.U, had = /** @type {Map<string, Set<string>>} */ (new Map());
  let seed = 1; const r = () => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return (seed >>> 0) / 4294967296; };
  const word = (/** @type {Any} */ k, /** @type {Any} */ c) => typeof k === 'number' ? '#' : k[0] === '$' ? /^(int|num)/.test(c.args?.[k.slice(1)] || '') ? '#' : '*' : k;
  for (const song of ['river', ...fs.readdirSync(UI + 'songs').filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).slice(0, 12)]) {
    try { g.S88Doc.load(JSON.parse(fs.readFileSync(UI + 'songs/' + song + '.json', 'utf8'))); } catch { continue; }
    for (let t = 0; t < M.song.tracks.length; ++t) for (let op = 0; op < 4; ++op) {
      U.track = t; U.op = op;
      for (const c of all()) if (c.value) {
        const s = /** @type {Set<string>} */ (had.get(c.id) || had.set(c.id, new Set()).get(c.id)), p = g.S88C.markedPath(c.id);
        if (p) s.add(p.map((/** @type {Any} */ k) => word(k, c)).join('.') + (p.length < 2 ? '.**' : ''));
        if (c.gen) for (let i = 0; i < 4; ++i) try {
          const ctx = g.S88C.ctx(), a = c.gen(ctx, r), q = a && c.value.path(ctx, a); if (!Array.isArray(q) || !q.length || q.some(k => k == null)) continue;
          const k = q.map(x => word(x, c)), end = k.lastIndexOf('#'); if (!s.has(k.join('.')) && ![...s].some(w => w.endsWith('*') && !w.endsWith('**') && w.slice(0, w.lastIndexOf('.')) === k.slice(0, -1).join('.'))) s.add(end + 3 > k.length - 1 ? k.join('.') : [...k.slice(0, end + 3), '**'].join('.'));
        } catch { /* (not with this song) */ }
      }
    }
  }
  // (a few places each: where there are more, by less of each)
  const few = (/** @type {string[]} */ l) => { while (l.length > 6 && l.some(w => w.split('.').length > 3)) { const most = Math.max(...l.map(w => w.split('.').length)); l = [...new Set(l.map(w => { const k = w.split('.'); return k.length < most ? w : [...k.slice(0, k.at(-1) === '**' ? -2 : -1), '**'].join('.'); }))]; } return l; };
  for (const [id, s] of had) sets.set(id, s.size ? few([...s]).sort().join(' ') : '**');
  return { seen, menus, cards: new Map(all().map(c => [c.id, c])), sets };
}

// ======================================================================= who waits
/** @typedef {{ file: string, os: boolean, scan: ReturnType<typeof scan>, seen?: Seen, why: string }} File */
/** @returns {Promise<{ files: File[], cards: Map<string, Any>, owner: Map<string, string>, sets: Map<string, string> }>} */
export async function plan() {
  const { seen, menus, cards, sets } = await watch(), os = loadList, page = pageList.filter(f => f.endsWith('.js') && !os.includes(f));
  const files = /** @type {File[]} */ ([...os, ...page].map(file => ({ file, os: os.includes(file), scan: scan(file), seen: seen[file], why: say.start[file] || (say.used.includes(file) ? 'every song uses it' : '') })));
  // (what a file asked node for is not its own)
  for (const f of files) if (f.seen) for (const k of Object.keys(f.seen.globals)) if (!f.scan.writes.some(w => w[0] === k)) delete f.seen.globals[k];
  // (whose each name is: the first file that writes it)
  const owner = /** @type {Map<string, string>} */ (new Map());
  for (const f of files) { const own = f.seen ? [...Object.keys(f.seen.globals), ...f.seen.members.map(m => m[0] + '.' + m[1])] : f.scan.writes.map(w => w[0]); for (const n of own) if (/^S88/.test(n) && !owner.has(n)) owner.set(n, f.file); }
  const fine = (/** @type {string} */ what) => Object.keys(say.fine).some(k => k === what || k.endsWith('*') && what.startsWith(k.slice(0, -1)));
  // (what a file puts there only in a browser is not seen in node: that is read from its text)
  for (const f of files) if (f.seen) for (const [w, , kind] of f.scan.writes) {
    const up = w.split('.').slice(0, -1).join('.'), of = owner.get(up); if (!/^S88[\w$.]+$/.test(w) || owner.has(w) || fine(w) || f.seen.changes.includes(w)) continue;
    if (!up) f.seen.globals[w] = kind; else if (of ? of !== f.file : /^S88(Host|Web)?$/.test(up)) f.seen.members.push([up, w.slice(up.length + 1), kind]); else continue;
    owner.set(w, f.file);
  }
  for (const f of files) {
    const odd = f.scan.calls.filter(([c]) => !BUILT_IN.test(c) && !READS.test(c) && !fine(c)).map(([c, l]) => c + ', line ' + l);
    const over = f.seen ? f.seen.changes.filter(c => !fine(c)) : f.scan.writes.filter(([w]) => !w.startsWith('~') && (/\*/.test(w) || owner.get(w) !== f.file) && !fine(w)).map(w => w[0]);
    f.why ||= [...odd, ...over.map(c => 'changes ' + c)].join('; ');
  }
  for (const group of say.together) { const l = files.filter(f => group.includes(f.file)), held = l.find(f => f.why); if (l.length !== group.length) throw new Error('tools/later.json: no file ' + group.find((/** @type {string} */ g) => !l.some(f => f.file === g))); if (held) for (const f of l) f.why ||= 'belongs with ' + held.file; }
  for (const f of [...Object.keys(say.start), ...say.used, ...say.near, ...say.next]) if (!files.some(x => x.file === f)) throw new Error('tools/later.json: ' + f + ' is not a script of the page');
  return { files, menus, cards, owner, sets };
}

// what a command says of itself that is only words: the rest of it is a function, or has one in it, and is read by running its file
const WORDS = ['label', 'words', 'danger', 'prompt', 'tip', 'short', 'icon', 'keys', 'args', 'requires', 'place', 'placeArg', 'toggles', 'shadows', 'screen', 'line'];
const plain = (/** @type {Any} */ v) => { let ok = v !== undefined; const see = (/** @type {Any} */ x) => { if (typeof x === 'function') ok = false; else if (x && typeof x === 'object') Object.values(x).forEach(see); }; see(v); return ok; };

/** the text of ui/later-index.js, one line for each file that waits, so branches join @param {Awaited<ReturnType<typeof plan>>} p */
export function write({ files, cards, owner, sets }) {
  const waits = files.filter(f => !f.why), at = new Map(waits.map((f, i) => [f.file, i])), shapes = /** @type {string[]} */ ([]);
  const rows = waits.map(f => {
    const names = f.seen ? [...Object.entries(f.seen.globals).map(([k, v]) => [k, v]), ...f.seen.members.map(([a, k, v]) => [a + '.' + k, v])] : f.scan.writes.filter(([w]) => /^S88/.test(w)).map(([w, , k]) => [w, k]);
    const mates = new Set(say.together.find((/** @type {string[]} */ g) => g.includes(f.file)) || [f.file]);
    // (a name it alone puts there, on something that is not its own or its group's: with that it is there already)
    const mine = names.filter(([n]) => owner.get(n) === f.file && /^[\w$.]+$/.test(n) && !say.hooks[n] && !mates.has(owner.get(n.split('.').slice(0, -1).join('.')) || '') && !names.some(([m]) => m !== n && n.startsWith(m + '.'))), by = /** @type {Record<string, string>} */ ({}); for (const [n, k] of mine) by[n] = k;
    const with_ = say.together.find((/** @type {string[]} */ g) => g.includes(f.file));
    const commands = (f.seen?.commands || []).map(id => {
      const c = cards.get(id), words = /** @type {Any} */ ({}), more = [];
      for (const k in c) if (k === 'id' || k === 'scope' || c[k] === undefined) continue; else if (WORDS.includes(k) && plain(c[k])) words[k] = c[k]; else more.push((typeof c[k] === 'function' ? ':' : '') + k);
      // (C.settersOf asks only those that may set the place it is asked for)
      if (c.value) words.sets = sets.get(id);
      const s = more.sort().join(' '); let i = shapes.indexOf(s); if (i < 0) i = shapes.push(s) - 1;
      return [id, c.scope, i, words];
    });
    return JSON.stringify({ file: f.file, lines: f.scan.lines, hash: hash(f.scan.text), names: by, ...(with_ ? { with: with_ } : {}), ...(f.seen?.needs.length ? { needs: f.seen.needs } : {}), ...(Object.keys(f.seen?.keeps || {}).length ? { keeps: f.seen?.keeps } : {}), ...(f.scan.calls.some(([c]) => c === 'S88C.about') ? { about: 1 } : {}), ...(commands.length ? { commands } : {}) });
  });
  // the page's other scripts that come late: those its files name (a room's, a worker's). A page that is open tells by them that the site
  // has changed (S88Later.same)
  const all = new Set(files.map(f => f.file)), late = /** @type {Set<string>} */ (new Set());
  for (const f of files) for (const [, n] of f.scan.text.matchAll(/'((?:[\w-]+\/)*[\w-]+\.m?js)'/g)) if (!all.has(n) && !/^(lib|vendor)\/|^(s88engine|later|later-index|sw)\.js$/.test(n) && fs.existsSync(UI + n)) late.add(n);
  // (every command's name in its order, the lists being in it: a file at the start by its own ids)
  const order = files.filter(f => f.seen?.commands.length).map(f => JSON.stringify(at.has(f.file) ? f.file : f.seen?.commands.join(' ')));
  return `// Written by tools/later.mjs: the scripts that wait until they are used, and what the page knows of them until then (ui/later.js).\n(typeof window === 'undefined' ? globalThis : window).S88LaterIndex = {\nshapes: ${JSON.stringify(shapes)},\nlate: [\n${[...late].sort().map(f => JSON.stringify([f, hash(fs.readFileSync(UI + f, 'utf8'))])).join(',\n')}\n],\nnear: ${JSON.stringify(say.near)},\nnext: ${JSON.stringify(say.next)},\norder: [\n${order.join(',\n')}\n],\nfiles: [\n${rows.join(',\n')}\n] };\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const p = await plan(), kb = (/** @type {File[]} */ l) => l.length + ' files, ' + Math.round(l.reduce((a, f) => a + f.scan.size, 0) / 1024) + ' KB';
  if (process.argv.includes('--report')) for (const f of p.files.filter(f => f.why).sort((a, b) => b.scan.size - a.scan.size)) console.log(String(Math.round(f.scan.size / 1024)).padStart(4) + 'k ' + f.file + ': ' + f.why);
  const text = write(p), old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (process.argv.includes('--check')) { if (text !== old || p.menus !== fs.readFileSync(MENUS, 'utf8')) { console.log('ui/later-index.js is out of date: node tools/later.mjs'); process.exit(1); } } else { fs.writeFileSync(OUT, text); fs.writeFileSync(MENUS, p.menus); }
  console.log(`start: ${kb(p.files.filter(f => f.why))}   wait: ${kb(p.files.filter(f => !f.why))}   index ${Math.round(text.length / 1024)} KB`);
  process.exit(0);
}
