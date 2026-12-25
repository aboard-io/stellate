// @ts-check
// WORDS WITH FORMATTING, FOR A NOTE OR A MESSAGE: TinyLittleOffice's editor (ui/vendor/tlo/text.js) in a box with its
// buttons above it. What is written is kept as text, Markdown and a little more, so a note can be read anywhere and given
// to a model as it is. Until the editor has come, or if it never does, the box is a plain one that takes the same text. MIT
(() => {
'use strict';
/** @typedef {{ blocks: any[] }} Doc */
/** @typedef {{ oninput?: () => void, onsend?: () => void, load?: () => Promise<any>, say?: (text: string) => void }} Options */

/** [what it does, its name, its keys, its picture: lines in a box of 20, or a letter] @type {Array<[string, string, string, string]>} */
const BUTTONS = [
  ['b', 'Bold', 'B', 'B'],
  ['i', 'Italic', 'I', 'I'],
  ['c', 'Code', 'E', 'M7 5 2.5 10 7 15M13 5l4.5 5L13 15'],
  ['link', 'Link', 'K', 'M8.5 11.5 a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1M11.5 8.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1'],
  ['ul', 'List', '', 'M8 5h9M8 10h9M8 15h9M3.5 5h.1M3.5 10h.1M3.5 15h.1'],
  ['ol', 'Numbered list', '', 'M9 5h8M9 10h8M9 15h8M3 4l1.5-1v5M2.5 12.5c0-2 3-2 3 0 0 1.5-3 2-3 4h3'],
  ['quote', 'Quote', '', 'M3 4v12M8 6h9M8 10h9M8 14h6'],
  ['undo', 'Undo', 'Z', 'M7 4 3 8l4 4M3 8h9a4.5 4.5 0 0 1 0 9H8'],
];

/** A name of a place or a person is not Markdown, whatever is in it: `#f:my_file.js`, not `#f:my\_file.js` @param {string} text */
const names = text => text.replace(/(^|[\s(])([#@][^\s]+)/g, (_, before, name) => before + name.replace(/\\([_*~`])/g, '$1'));

/** What is written, as the text that is kept @param {any} kit @param {Doc} doc */
const textOf = (kit, doc) => names(kit.write(doc)).replace(/\s+$/, '');

/** Written text as the inside of an element. Nothing in it can run, and no picture is fetched for it.
 * @param {any} view S88AtlasDoc @param {any} reader ui/vendor/tlo/doc.js @param {string} text @returns {string} */
function toHtml(view, reader, text) {
  let fence = '';
  // (a line's end is meant here: a file is wrapped where its writer liked, a note is not)
  const lines = text.split('\n').map(line => {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1] || '';
    if (mark && !fence) fence = mark;
    else if (mark.startsWith(fence)) fence = '';
    return fence || mark || !line.trim() ? line : line.trimEnd() + '  ';
  });
  return view.toHtml(reader, lines.join('\n'));
}

/** @param {string} name @param {string} keys @param {string} look @param {() => void} press */
function button(name, keys, look, press) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'rt-b';
  b.title = keys ? `${name} (${/Mac|iP/.test(navigator.platform) ? '⌘' : 'Ctrl '}${keys})` : name;
  b.setAttribute('aria-label', name);
  if (look.length === 1) b.innerHTML = look === 'B' ? '<b>B</b>' : '<i>I</i>';
  else b.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${look}"/></svg>`;
  // (the words stay in hand, and a phone's keyboard stays up)
  b.onpointerdown = b.onmousedown = e => e.preventDefault();
  b.onclick = press;
  return b;
}

/** @param {Options} [o] */
function create(o = {}) {
  const el = document.createElement('div');
  el.className = 'rt';
  const plain = document.createElement('textarea');
  plain.rows = 2;
  el.append(plain);
  /** @type {any} */ let kit = null;
  /** @type {any} */ let box = null;
  /** @type {any} */ let past = null;
  /** @type {Doc} */ let doc = { blocks: [] };
  /** @type {HTMLElement[]} */ let buttons = [];
  let label = '', placeholder = '', loading = false;
  /** @type {Array<{ name: string, detail?: string }>} */ let people = [];

  const blank = () => kit.parse('');
  const changed = () => { if (o.oninput) o.oninput(); };
  const draw = () => {
    if (!box) return;
    box.blocks = doc.blocks;
    box.label = label;
    box.placeholder = placeholder;
    box.mentions = people;
  };
  const pressed = () => {
    const marks = box.marks || {}, kind = box.kind;
    for (const b of buttons) {
      const does = b.dataset.does || '';
      if (does === 'undo') b.setAttribute('aria-disabled', String(!past.canUndo));
      else if (does !== 'link') b.setAttribute('aria-pressed', String(!!marks[does] || kind === does));
    }
  };
  /** @param {any} step */
  const go = step => {
    if (!step) return;
    doc = kit.applyAll(doc, step.ops);
    draw();
    if (step.sel) box.sel = step.sel;
    pressed();
    changed();
  };
  const press = (/** @type {string} */ does) => {
    if (does === 'undo') { go(past.undo()); return; }
    if (!box.hasFocus()) box.focus();
    // (a list, or a quote, pressed again is words again)
    box.exec(does === box.kind ? 'p' : does);
  };

  function become(/** @type {any} */ k) {
    if (box || !k) return;
    const had = plain.value, held = document.activeElement === plain;
    kit = k;
    past = new kit.History();
    doc = had ? kit.parse(had) : blank();
    box = document.createElement('to-text');
    box.setAttribute('shape', 'doc');
    box.shape = 'doc';
    const bar = document.createElement('div');
    bar.className = 'rt-bar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Formatting');
    buttons = BUTTONS.map(([does, name, keys, look]) => {
      const b = button(name, keys, look, () => press(does));
      b.dataset.does = does;
      return b;
    });
    bar.append(...buttons);
    // One stop for Tab, and the arrows go along it
    const stop = (/** @type {number} */ n) => buttons.forEach((b, i) => { b.tabIndex = i === n ? 0 : -1; });
    stop(0);
    bar.onkeydown = e => {
      const at = buttons.indexOf(/** @type {HTMLElement} */ (e.target)), last = buttons.length - 1;
      const to = { ArrowRight: at < last ? at + 1 : 0, ArrowLeft: at > 0 ? at - 1 : last, Home: 0, End: last }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      stop(to);
      buttons[to].focus();
    };
    box.addEventListener('text-ops', (/** @type {any} */ e) => {
      const { ops, sel, before, kind } = e.detail;
      past.record(doc, ops, before, sel, kind === 'type' ? 'type:' + (before ?? sel).focus.block : undefined);
      doc = kit.applyAll(doc, ops);
      draw();
      pressed();
      changed();
    });
    box.addEventListener('text-select', pressed);
    box.addEventListener('docundo', (/** @type {Event} */ e) => { e.preventDefault(); go(past.undo()); });
    box.addEventListener('docredo', (/** @type {Event} */ e) => { e.preventDefault(); go(past.redo()); });
    draw();
    el.replaceChildren(bar, box);
    pressed();
    if (held) box.focus();
  }

  el.addEventListener('keydown', e => {
    if (e.isComposing || !(e.metaKey || e.ctrlKey)) return;
    const key = e.key.toLowerCase();
    if (key === 'enter') {
      e.preventDefault();
      e.stopPropagation();
      if (o.onsend) o.onsend();
    } else if (box && key === 'z') {
      e.preventDefault();
      e.stopPropagation();
      go(e.shiftKey ? past.redo() : past.undo());
    }
  }, true);
  plain.oninput = changed;

  const field = {
    el,
    /** the editor is fetched the first time it is wanted */
    ready() {
      if (loading || box) return;
      loading = true;
      (o.load || load)().then(become, () => { /* (the plain box stays, and works) */ });
    },
    get rich() { return !!box; },
    get value() { return box ? textOf(kit, doc) : plain.value; },
    set value(text) {
      if (text === field.value) return;
      plain.value = text;
      if (!box) return;
      doc = text ? kit.parse(text) : blank();
      past.clear();
      draw();
      pressed();
    },
    /** @param {string} name @param {string} hint */
    name(name, hint) {
      label = name;
      placeholder = plain.placeholder = hint;
      plain.setAttribute('aria-label', name);
      draw();
    },
    /** who "@" offers @param {Array<{ name: string, detail?: string }>} all */
    people(all) { people = all; draw(); },
    /** @param {string} text put in where the caret is, with room around it */
    insert(text) {
      if (!box) {
        plain.setRangeText(' ' + text + ' ', plain.selectionStart, plain.selectionEnd, 'end');
        plain.focus();
        changed();
        return;
      }
      const at = box.sel?.focus ?? { block: doc.blocks.length - 1, offset: Infinity };
      box.sel = { anchor: at, focus: at };
      // ('icon' puts in as words whatever is not the name of an icon)
      box.exec('icon', ' ' + text + ' ');
    },
    focus() { (box || plain).focus(); },
  };
  return field;
}

/** @type {Map<string, Promise<any>>} */ const coming = new Map();
/** One of the editor's files, from beside this one, once @param {string} file @param {string} name */
function bring(file, name) {
  const W = /** @type {any} */ (globalThis);
  if (W[name]) return Promise.resolve(W[name]);
  const had = coming.get(file);
  if (had) return had;
  const p = new Promise((yes, no) => {
    const s = document.createElement('script');
    s.src = home + file;
    s.onload = () => yes(W[name]);
    s.onerror = () => { coming.delete(file); no(Error('no ' + file)); };
    document.head.append(s);
  });
  coming.set(file, p);
  return p;
}
/** The editor and its look */
function load() {
  if (!document.querySelector('link[data-rich]')) {
    const look = document.createElement('link');
    look.rel = 'stylesheet';
    look.href = home + 'text.css';
    look.dataset.rich = '';
    // (first, so that a page's own rules come after it)
    document.head.prepend(look);
  }
  return bring('text.js', 'TLOText');
}
/** What reads the text that is kept */
const reader = () => bring('doc.js', 'TLODoc');
const here = typeof document !== 'undefined' && document.currentScript instanceof HTMLScriptElement ? document.currentScript.src : '';
const home = here ? new URL('../../vendor/tlo/', here).href : 'vendor/tlo/';

const api = { create, toHtml, textOf, names, reader };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else /** @type {any} */ (globalThis).S88AtlasRich = api;
})();
