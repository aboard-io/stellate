// The Script room (ui/room-script.js) and its editors, with the page's small DOM: a completion finishes the word it stands at, what is
// typed is kept through a change of view, a closed room and a reload, a link in the console's answers opens what it names, and Tab has
// a way out both ways. node tests/script-room.test.mjs
import assert from 'node:assert/strict';
import nodeModule, { createRequire } from 'node:module';
import { Node } from './lab-dom.mjs';
const require = createRequire(import.meta.url), turn = () => new Promise(done => setTimeout(done, 0));

// (the build puts the kits under ui/; here they are beside it. The builder's own parts are stood in for)
Reflect.get(nodeModule, 'registerHooks')({ resolve: (/** @type {string} */ to, /** @type {{ parentURL?: string }} */ from, /** @type {(to: string, from: object) => object} */ next) => /^\.\/kits\/.*\.mjs$/.test(to) && from.parentURL?.includes('/ui/')
  ? { url: 'data:text/javascript,export const loadSdkPalette = async () => ({}), loadWorkshop = async () => null', shortCircuit: true } : next(to, from) });

/** @type {Map<string, Set<(event: object) => void>>} */
const heard = new Map();
const events = {
  addEventListener(/** @type {string} */ k, /** @type {(event: object) => void} */ f) { heard.set(k, (heard.get(k) || new Set()).add(f)); },
  removeEventListener(/** @type {string} */ k, /** @type {(event: object) => void} */ f) { heard.get(k)?.delete(f); },
};
const fire = (/** @type {string} */ k) => { for (const f of heard.get(k) || []) f({}); };
/** @type {Map<string, string>} */
const store = new Map();
const put = { getItem: (/** @type {string} */ k) => store.get(k) ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => { store.set(k, v); }, removeItem: (/** @type {string} */ k) => { store.delete(k); } };
class Kind { static [Symbol.hasInstance](/** @type {unknown} */ x) { return x instanceof Node && x.tag === Reflect.get(this, 'tag'); } }
class Element { static [Symbol.hasInstance](/** @type {unknown} */ x) { return x instanceof Node; } }
class TextArea extends Kind { static tag = 'textarea'; }
class Input extends Kind { static tag = 'input'; }
class Select extends Kind { static tag = 'select'; }
const make = (/** @type {string} */ tag) => new Node(tag), body = make('body');
const doc = { ...events, body, activeElement: body, createElement: make, createElementNS: (/** @type {string} */ _ns, /** @type {string} */ tag) => make(tag), createTextNode: String };
Object.assign(globalThis, { window: globalThis, document: doc, HTMLElement: Element, HTMLTextAreaElement: TextArea, HTMLInputElement: Input, HTMLSelectElement: Select, ...events });
Object.defineProperty(globalThis, 'localStorage', { value: put, configurable: true });
Object.defineProperty(Node.prototype, 'closest', { value: () => null, configurable: true });
Object.defineProperty(Node.prototype, 'tagName', { get() { return Reflect.get(this, 'tag'); }, configurable: true });
Object.defineProperty(Node.prototype, 'isConnected', { value: true, configurable: true });
Object.defineProperty(Node.prototype, 'className', { get() { return this.attrs.class || ''; }, set(v) { this.attrs.class = v; }, configurable: true });

// ---- an editor in place of CodeMirror's: its text, and the keys it was given
/** @typedef {{ doc: { toString(): string, lines: number, line(n: number): { text: string, from: number, to: number }, lineAt(at: number): { number: number, text: string, from: number, to: number } }, selection: { main: { head: number, empty: boolean } } }} State */
/** @typedef {{ key: string, run?: (view: View) => boolean, shift?: (view: View) => boolean }} Key */
/** @typedef {{ insert?: string, from: number, to: number }} Change */
let status = '', chosen = false, moved = '';
class View {
  text = ''; at = 0; dom = make('div');
  /** @type {boolean | number} */
  tab = false;
  /** @type {{ keys?: Key[], update?: (u: object) => void, attrs?: Record<string, string>, on?: Record<string, (e: object, v: View) => void>, options?: object }} */
  got = {};
  /** @param {{ state: { doc: string, extensions: object[] }, parent: Node }} cfg */
  constructor(cfg) {
    this.text = cfg.state.doc; this.at = this.text.length;
    for (const x of cfg.state.extensions.flat()) Object.assign(this.got, x);
    cfg.parent.append(this.dom);
    views.push(this);
  }
  /** @returns {State} */
  get state() {
    const text = this.text;
    return { doc: { toString: () => text, lines: text.split('\n').length, line: n => { const rows = text.split('\n'), from = rows.slice(0, n - 1).join('\n').length + (n > 1 ? 1 : 0), row = rows[n - 1] || ''; return { text: row, from, to: from + row.length }; }, lineAt: at => { const from = text.lastIndexOf('\n', at - 1) + 1, end = text.indexOf('\n', at), to = end < 0 ? text.length : end; return { number: text.slice(0, from).split('\n').length, text: text.slice(from, to), from, to }; } }, selection: { main: { head: this.at, empty: true } } };
  }
  /** @param {{ changes?: Change, selection?: { anchor: number } }} spec */
  dispatch(spec) {
    const c = spec.changes;
    if (c) { this.text = this.text.slice(0, c.from) + (c.insert ?? '') + this.text.slice(c.to); this.at = this.text.length; }
    if (spec.selection) this.at = spec.selection.anchor;
    if (c || spec.selection) this.got.update?.({ docChanged: !!c, selectionSet: !!spec.selection, focusChanged: false, state: this.state });
  }
  focus() { this.dom.focus(); }
  destroy() {}
  setTabFocusMode(/** @type {boolean | number} */ to) { this.tab = to; }
  /** as a person types @param {string} text */
  type(text) { this.dispatch({ changes: { from: 0, to: this.text.length, insert: text }, selection: { anchor: text.length } }); }
  /** true when the editor takes the key, and false when it goes on to the page @param {string} key @param {boolean} [shift] */
  press(key, shift = false) {
    if (key === 'Tab' && this.tab) return false;
    return (this.got.keys || []).some(k => k.key === key && !!(shift ? k.shift : k.run)?.(this));
  }
  static theme = () => ({}); static lineWrapping = {};
  static contentAttributes = { of: (/** @type {Record<string, string>} */ attrs) => ({ attrs }) };
  static updateListener = { of: (/** @type {(u: object) => void} */ update) => ({ update }) };
  static domEventHandlers = (/** @type {Record<string, (e: object, v: View) => void>} */ on) => ({ on });
  static scrollIntoView = () => ({});
}
/** @type {View[]} */
const views = [];
const nothing = () => ({}), indent = (/** @type {View} */ v) => { v.type(v.text + '  '); return true; };
Object.assign(globalThis, { CodeMirror: {
  EditorView: View, EditorState: { create: (/** @type {object} */ x) => x }, StreamLanguage: { define: nothing }, HighlightStyle: { define: nothing },
  tags: { standard: nothing, function: nothing }, keymap: { of: (/** @type {Key[]} */ keys) => ({ keys }) }, indentUnit: { of: nothing },
  lineNumbers: nothing, highlightActiveLineGutter: nothing, highlightSpecialChars: nothing, history: nothing, foldGutter: nothing, lintGutter: nothing, drawSelection: nothing,
  dropCursor: nothing, indentOnInput: nothing, syntaxHighlighting: nothing, bracketMatching: nothing, highlightActiveLine: nothing, placeholder: nothing, setDiagnostics: nothing,
  autocompletion: (/** @type {object} */ options) => ({ options }), foldKeymap: [], historyKeymap: [], defaultKeymap: [], indentWithTab: { key: 'Tab', run: indent }, indentMore: indent, indentLess: () => true,
  completionStatus: () => status || null, acceptCompletion: () => chosen, startCompletion: () => { moved = 'offers'; return true; }, closeCompletion: () => { status = ''; return true; },
} });
require('../ui/kit/spl-cm.js');
const Cm = Reflect.get(globalThis, 'S88SplCodeMirror');

let count = 0;
/** @param {string} name @param {() => void | Promise<void>} fn */
const check = async (name, fn) => { await fn(); ++count; console.log('ok   ' + name); };

// ---- the room, with the real shelf of scripts and the real reader of addresses
const h = (/** @type {string} */ tag, /** @type {object | null} */ attrs, /** @type {unknown[]} */ ...kids) => {
  const e = make(tag);
  for (const [k, v] of Object.entries(attrs || {})) if (k.startsWith('on')) Reflect.set(e, k, v); else if (v != null && v !== false) e.setAttribute(k, String(v));
  for (const c of kids.flat(3)) if (c instanceof Node || typeof c === 'string') e.append(c);
  return e;
};
/** @type {string[]} */
const went = [];
/** @type {{ onSplChange(spl: string): void, onDraft?(spl: string): void } | null} */
let builder = null;
let built = '';
const no = () => null, L10n = require('../ui/lib/l10n/index.js');
/** what the next line in the console answers @type {(line: string, push: (kind: string, text: string) => void) => { prefill: string | null } | null} */
let answer = no;
Object.assign(globalThis, {
  S88L10n: L10n, S88Plain: { h, slider: no, menu: (/** @type {Node} */ _at, /** @type {object[]} */ items) => { menu = items.filter(i => i && typeof i === 'object'); }, choice: no }, S88C: { exec: no, front: () => ({}) }, S88Doc: { history: [], errors: [] },
  S88App: { U: { arrange: {} }, macroQuestions: () => [], scriptPanel: no }, S88: { song: { tracks: [{ name: 'Bass' }], sections: [{}] } },
  S88Rooms: { made: {}, need: async () => {}, pairs: no }, S88Audition: { player: () => ({ end: no, stop: no }) }, S88SplBridge: { ensureReady: async () => {} },
  S88Spl: { parse: () => ({ uses: [] }) }, S88Songs: { release: no },
  S88SplBuilder: { mount(/** @type {Node} */ _el, /** @type {typeof builder} */ o) { builder = o; return { getSpl: () => built, setSpl: (/** @type {string} */ s) => { built = s; return true; }, stop: no, dispose: no }; } },
  S88Repl: { create: () => ({ suggest: () => ({ items: [], help: '' }), histUp: () => '', histDown: () => '', run: async (/** @type {string} */ line, /** @type {(kind: string, text: string) => void} */ push) => answer(line, push) }) },
  S88Ide: { analyze: () => ({ ok: true }), notes: () => [], getCompletions: () => ide },
});
/** @type {object} */
let ide = { word: '', items: [] };
/** @type {object[]} */
let menu = [];
require('../ui/scripts-kept.js');
require('../ui/repl-line.js');
Object.assign(Reflect.get(globalThis, 'S88ReplLine'), { starts: () => [], library: async () => [] });
require('../ui/room-script.js');
const g = { U: { t: 0, k: 0 }, nice: String, secName: String, paint: no, say: no, enter: (/** @type {string} */ id) => { went.push(id); }, browse: { get: no } };
/** @param {string} id */
const enter = async id => {
  const at = views.length, el = make('div'), room = await Reflect.get(globalThis, 'S88Rooms').made.script(el, g, id), of = (/** @type {number} */ i) => { const v = views[at + i]; assert(v); return v; };
  /** @param {string} k */
  const button = k => { const b = el.querySelectorAll('button').find(x => x.attrs['data-k'] === k); assert(b, k); return b; };
  return { el, room, prompt: of(0), ed: of(1), press: (/** @type {string} */ k) => Reflect.get(button(k), 'onclick')({ currentTarget: button(k) }) };
};
const APP = 'use "app"\nreturn app_def(app_meta("a"))\n';

await check('a completion finishes the word, and does not stand in its place', async () => {
  const x = await enter('room:script'), complete = Reflect.get(x.ed.got.options || {}, 'override')[0];
  /** @param {string} text @param {object} found */
  const after = (text, found) => {
    ide = found;
    const got = complete({ state: { doc: text }, pos: text.length, explicit: true }), one = got.options[0];
    return text.slice(0, got.from) + (one.apply ?? one.label);
  };
  assert.equal(after('say clam', { word: 'clam', items: [{ label: 'clamp', insert: 'p', replace: 0 }] }), 'say clamp');
  assert.equal(after('let x = le', { word: 'le', items: [{ label: 'len', insert: 'n', replace: 0 }] }), 'let x = len');
  assert.equal(after('say CLA', { word: 'CLA', items: [{ label: 'clamp', insert: 'clamp', replace: 3 }] }), 'say clamp');
  x.room.close();
});
await check('what is typed in the builder’s code is there in the other view, after the room is closed, and after a reload', async () => {
  store.clear();
  let x = await enter('spl:mine/app');
  x.ed.type(APP);
  built = APP;
  x.press('script-mode-builder');
  for (let i = 0; i < 400 && !builder; ++i) await new Promise(done => setTimeout(done, 10));
  assert(builder, 'the builder is there');
  const half = APP + '# half a tho';
  builder.onDraft?.(half);
  x.press('script-mode-code');
  assert.equal(x.ed.text, half, 'the other view');
  x.room.close();
  x = await enter('spl:mine/app');
  assert.equal(x.ed.text, half, 'the room closed and opened');
  // (a reload, at once: nothing waits for a clock)
  x.ed.type(half + 'ught');
  fire('pagehide');
  assert.equal(JSON.parse(store.get('s88.script-drafts') || '{}')['spl:mine/app'], half + 'ught', 'a reload');
  x.room.close();
});
await check('a script the builder writes over is kept, and comes back from the menu', async () => {
  store.clear();
  builder = null;
  const x = await enter('room:script'), mine = 'say "mine"\n';
  x.ed.type(mine);
  x.press('script-mode-builder');
  for (let i = 0; i < 400 && !builder; ++i) await new Promise(done => setTimeout(done, 10));
  assert(builder);
  Reflect.apply(Reflect.get(builder, 'onSplChange'), null, [APP]);
  assert.equal(x.ed.text, APP);
  x.press('script-more');
  const back = menu.find(i => Reflect.get(i, 'label') === L10n.t('script-before-the-builder'));
  assert(back, 'it is in the menu');
  Reflect.get(back, 'go')();
  assert.equal(x.ed.text, mine);
  x.room.close();
});
await check('a link in an answer opens its chapter, and the prompt and the script are as they were', async () => {
  store.clear();
  let x = await enter('room:script');
  answer = (_line, push) => { push('out', 'Docs: #/docs/labs · #manual.repl · #room:voice'); return null; };
  x.prompt.type('labs');
  x.prompt.press('Enter');
  await turn();
  x.prompt.type('= c4 e g');
  x.ed.type('say "not yet"\n');
  const links = x.el.querySelectorAll('a').filter(a => /^#/.test(a.attrs['href'] || ''));
  assert.deepEqual(links.map(a => a.attrs['href']), ['#manual.effects-rack', '#manual.repl'], 'an address of nowhere is no link');
  went.length = 0;
  Reflect.get(links[0] || {}, 'onclick')({ preventDefault() {} });
  assert.deepEqual(went, ['manual.effects-rack']);
  x.room.close(); // (the chapter takes the room's place)
  x = await enter('room:script');
  assert.equal(x.prompt.text, '= c4 e g');
  assert.equal(x.ed.text, 'say "not yet"\n');
  fire('pagehide');
  x.room.close();
});
await check('a refused line comes back to the prompt, but never over one that has been begun', async () => {
  store.clear();
  const x = await enter('room:script');
  x.prompt.type('');
  answer = (line, push) => { push('err', 'no'); return { prefill: line }; };
  x.prompt.type('lab nolab'); x.prompt.press('Enter'); await turn();
  assert.equal(x.prompt.text, 'lab nolab');
  x.prompt.press('Enter'); x.prompt.type('bpm 1'); await turn();
  assert.equal(x.prompt.text, 'bpm 1');
  x.room.close();
});

await check('the script’s editor: Tab indents, and after Escape both ways lead out, until something is typed', async () => {
  const x = await enter('room:script');
  assert.match(x.ed.got.attrs?.['aria-describedby'] || '', /script-editor-keys/);
  assert(x.el.querySelectorAll('p').some(p => p.attrs['id'] === 'script-editor-keys' && /Escape/.test(p.textContent)));
  assert.equal(x.ed.press('Tab'), true);
  assert.equal(x.ed.press('Escape'), true);
  assert.equal(x.ed.press('Tab'), false); assert.equal(x.ed.press('Tab', true), false);
  x.ed.got.on?.['blur']?.({}, x.ed);
  assert.equal(x.ed.press('Tab'), true, 'coming back, it indents again');
  x.room.close();
});
await check('the prompt: Enter runs what is typed, Tab completes or moves on, Escape opens the way out and then empties', () => {
  /** @type {string[]} */
  const ran = [];
  const cm = Cm.mountRepl(make('div'), {
    complete: (/** @type {string} */ text) => ({ from: 0, options: text.startsWith('gen') ? ['genre ', 'genres '].map(apply => ({ label: apply, apply })) : text === 'lab' ? [{ label: 'labs', apply: 'labs' }] : [{ label: text, apply: text }] }),
    onSubmit: () => { ran.push(cm.value); }, onHistUp: (/** @type {string} */ now) => 'before ' + now, onHistDown: () => 'after',
  }), view = cm.view;
  assert(view instanceof View);
  view.type('genr'); status = 'pending'; assert.equal(view.press('Enter'), true); assert.deepEqual(ran, ['genr']);
  status = 'active'; chosen = false; view.press('Enter'); assert.deepEqual(ran, ['genr', 'genr'], 'the offers do not take the line’s place'); assert.equal(view.text, 'genr');
  status = ''; moved = ''; assert.equal(view.press('Tab'), true); assert.equal(moved, 'offers');
  view.type('lab'); assert.equal(view.press('Tab'), true); assert.equal(view.text, 'labs');
  view.type('bpm 9'); assert.equal(view.press('Tab'), false, 'nothing to complete: on to the button');
  view.type('genr'); view.press('Escape'); assert.equal(view.text, 'genr', 'nothing is lost'); assert.equal(view.press('Tab'), false, 'and Tab leads out');
  view.press('Escape'); assert.equal(view.text, '');
  view.type('x'); view.press('ArrowUp'); assert.equal(view.text, 'before x', 'the history is told what stood there');
});

// ---- the real builder
await check('the builder makes its code editor when it is looked at, keeps it, and hands on each key', async () => {
  require('../ui/kit/spl-builder.js');
  const { SPLKit } = await import('../kits/index.mjs'), palette = await SPLKit.loadSdkPalette();
  /** @type {string[]} */
  const drafts = [];
  const from = views.length, mount = Reflect.get(Reflect.get(globalThis, 'S88SplBuilder'), 'mount');
  const b = mount(make('div'), { splKit: SPLKit, palette, workshop: null, initialMode: 'design', onDraft: (/** @type {string} */ x) => { drafts.push(x); } });
  assert.equal(views.length, from, 'none while designing');
  b.setMode('code'); b.setMode('split');
  assert.equal(views.length, from + 1, 'one');
  const cm = views[from];
  assert(cm);
  cm.type('use "app"\nretur');
  assert.equal(drafts.at(-1), 'use "app"\nretur');
  assert.equal(b.getSpl(), 'use "app"\nretur');
  cm.focus(); b.setMode('code');
  assert.equal(doc.activeElement, cm.dom, 'the cursor is still in the code');
  b.dispose();
});
console.log(count + ' checks passed');
process.exit(0);
