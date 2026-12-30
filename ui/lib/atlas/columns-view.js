// @ts-check
// The columns and their shared preview. MIT
//
// mount(parent, map, options). The map is only asked for its space and its
// model's type and ground, so a page may give those without a map. Options:
//   choose(id, how)   chosen; how: 'press', 'key' or 'path'. again(id): pressed when it was already
//   open(node)        Enter, or the button in the head
//   preview(node, box, map, choose)   draws a thing, and gives back { close }
//   previews(node)    false: this one has none, and the lists have the whole height
//   row(row, item)    draws a row { name, node, count }, and gives back what is said of it
//   moved()           told after each change of place
//   words             the words of the view, by the names in WORDS
//   one               the widest place, in px, that has a single column
//   keep              the name the height of the preview is kept by
import * as Columns from './columns.js';
import { count as brief, PARTS } from './scene.js';
import { tops } from './text-view.js';
/** @typedef {import('./columns.js').Node} Node */
/** @typedef {import('./columns.js').Column} Column */
/** what the columns ask of a map @typedef {{ readonly space: import('./space.js').Space, model: { readonly set: { type: number, ground: string } } }} Host */
/** @typedef {typeof WORDS} Words */
/** what draws the rows. count: what is said of how much is in a thing
 * @typedef {{ sign?: ((like: string, ink: string) => string) | undefined, count?: ((n: Node) => string | null | undefined) | undefined,
 *   row?: ((row: HTMLElement, item: { name: string, node: Node, count: string }) => string) | undefined }} RowOptions */
/** The options above. unit: what a size counts. bar: the page has a bar of its own, and the head is only for what failed
 * @template {Host} M
 * @typedef {RowOptions & { choose: (id: string, how: 'press' | 'key' | 'path') => void, again?: ((id: string) => void) | undefined, open: (n: Node) => void,
 *   preview?: ((n: Node, box: HTMLElement, map: M, choose: (id: string) => void) => { close?: () => void } | null | void) | undefined,
 *   previews?: ((n: Node) => boolean) | undefined, moved?: (() => void) | undefined, unit?: (() => string | undefined) | undefined, bar?: boolean | undefined,
 *   words?: Partial<Words> | undefined, one?: number | undefined, keep?: string | undefined }} Options */
/** how it looks now @typedef {{ type: number, ink: string, unit: string | undefined }} Look */
const HEIGHT = 's88.atlas.preview';
const WORDS = {
  back: 'Back', path: 'Path', open: 'Open in map', columns: 'Columns', height: 'Preview height',
  retry: 'Try again', use: 'Press Enter to use the preview. Escape returns to the columns.',
  inside: (/** @type {string} */ name) => 'Inside ' + name, preview: (/** @type {string} */ name) => 'Preview of ' + name,
  again: (/** @type {string} */ name) => 'Try loading ' + name + ' again', loading: (/** @type {string} */ name) => 'Loading ' + name,
  failed: (/** @type {string} */ name) => 'Could not load ' + name
};
const coarse = () => globalThis.matchMedia?.('(pointer: coarse)').matches ?? true;
const clamp = (/** @type {number} */ n) => Math.max(20, Math.min(80, Math.round(n)));

// What holds several kinds has the color of each, as much of it as there is.
/** @param {Node} n */
function mixed(n) {
  const c = n.own?.c;
  /** @type {[color: string | undefined, size: number][]} */ const parts = c ? n.kids.map(i => [c.colors[c.color[i] ?? -1], c.size[i] || 1]) : [];
  if (new Set(parts.map(p => p[0])).size < 2) return '';
  const all = parts.reduce((sum, p) => sum + p[1], 0);
  let at = 0;
  const bands = parts.map(([color, size]) => {
    const from = at;
    at += 100 * size / all;
    return color + ' ' + from.toFixed(1) + '% ' + at.toFixed(1) + '%';
  });
  return 'linear-gradient(90deg, ' + bands.join(', ') + ')';
}

// Keep one scroll surface per parent. Names can wrap at any type size.
// Reuse the reader's line heights to find a row without measuring its siblings.
/** @param {HTMLElement} box @param {(id: string) => void} select @param {RowOptions} options @param {Words} say */
function list(box, select, options, say) {
  const { sign, count: countOf } = options;
  const doc = box.ownerDocument, sheet = doc.createElement('div');
  sheet.className = 'browser-sheet';
  box.append(sheet);
  /** @type {Map<number, HTMLElement>} */ const rows = new Map();
  /** @type {Column | undefined} */ let col;
  /** @type {string | undefined} */ let unit;
  let heights = tops(0), minimum = 0, cursor = -1, width = 0, ink = '';

  function paint(reveal = false) {
    if (!col) return;
    const now = col, keep = (/** @type {number} */ i) => i === cursor || i === now.index;
    const first = heights.at(box.scrollTop / minimum);
    const last = Math.min(col.length, first + Math.ceil(box.clientHeight / minimum) + 2);
    const start = Math.max(0, first - 1);
    // Keep the Tab stop even when a wheel scrolls it out of sight.
    for (const [i, row] of rows) {
      if ((i < start || i >= last) && !keep(i)) {
        row.remove();
        rows.delete(i);
      }
    }
    function draw(/** @type {number} */ i) {
      const item = /** @type {import('./columns.js').Row} */ (now.at(i)), selected = i === now.index;
      const n = selected && now.selected || item.node;
      const count = countOf?.(n) ?? Columns.count(n, unit);
      let row = rows.get(i);
      if (!row) {
        row = doc.createElement('div');
        row.setAttribute('role', 'option');
        row.setAttribute('aria-posinset', String(i + 1));
        row.setAttribute('aria-setsize', String(now.length));
        const next = [...rows.keys()].filter(k => k > i).sort((a, b) => a - b)[0];
        sheet.insertBefore(row, next !== undefined && rows.get(next) || null);
        rows.set(i, row);
      }
      const plain = [item.name, n.kind, count].filter(Boolean).join(', ');
      // A page that draws its own rows is asked again only for another thing.
      const label = !options.row ? plain
        : row.dataset['id'] === n.id && row.dataset['ink'] === ink ? row.getAttribute('aria-label') || ''
          : options.row(row, { name: item.name, node: n, count });
      if (options.row) {
        row.setAttribute('aria-label', label);
        row.dataset['ink'] = ink;
      } else if (row.getAttribute('aria-label') !== label || row.dataset['ink'] !== ink) {
        const icon = doc.createElement('span'), words = doc.createElement('span');
        const fact = doc.createElement('small');
        icon.setAttribute('aria-hidden', 'true');
        const image = n.like && sign?.(n.like, '#1c1e21');
        // As on the map: a thing has its kind's color and sign, and a part of a file its letter.
        const part = PARTS[n.kind];
        if (part) {
          icon.className = 'part';
          icon.textContent = part[0];
          icon.style.setProperty('--p', part[1]);
        } else {
          icon.className = 'tile';
          if (n.color) icon.style.setProperty('--c', n.color);
          if (!image) icon.style.background = mixed(n);
          if (image) icon.style.backgroundImage = 'url("' + image + '")';
        }
        row.style.setProperty('--c', part ? part[1] : n.color || '');
        words.textContent = item.name;
        // The number alone is the map's way of saying it; the words are in the label.
        fact.textContent = unit && n.size
          ? brief(n.size) + (n.note === 'KB' ? ' KB' : '') : count;
        row.replaceChildren(icon, words, fact);
        row.setAttribute('aria-label', label);
        row.dataset['ink'] = ink;
      }
      row.dataset['id'] = n.id;
      row.onclick = () => select(item.node.id);
      row.tabIndex = i === cursor ? 0 : -1;
      if (row.getAttribute('aria-selected') !== String(selected)) {
        row.setAttribute('aria-selected', String(selected));
      }
    }
    for (let i = start; i < last; ++i) draw(i);
    for (const i of new Set([cursor, col.index])) {
      if (i >= 0 && (i < start || i >= last)) draw(i);
    }
    const before = heights.top(first);
    for (const [i, row] of rows) heights.set(i, Math.max(1, row.offsetHeight / minimum));
    sheet.style.height = heights.all * minimum + 'px';
    for (const [i, row] of rows) row.style.top = heights.top(i) * minimum + 'px';
    const shift = (heights.top(first) - before) * minimum;
    if (shift) box.scrollTop += shift;
    const here = Math.max(cursor, col.index);
    if (reveal && here >= 0) {
      const top = heights.top(here) * minimum, bottom = heights.top(here + 1) * minimum;
      if (top < box.scrollTop || bottom > box.scrollTop + box.clientHeight) {
        box.scrollTop = top < box.scrollTop ? top : Math.min(top, bottom - box.clientHeight);
      }
    }
  }
  box.onscroll = () => paint();
  return {
    box,
    /** @param {Column} next @param {boolean} active @param {Look} look @param {boolean} reveal */
    update(next, active, look, reveal) {
      const size = Math.max(coarse() ? 44 : 34, Math.ceil(34 * look.type));
      if (size !== minimum || next.length !== col?.length || width !== box.clientWidth) {
        minimum = size;
        width = box.clientWidth;
        heights = tops(next.length);
        for (const row of rows.values()) row.remove();
        rows.clear();
        reveal = true;
      }
      unit = look.unit;
      ink = look.ink;
      col = next;
      cursor = active ? Math.max(0, next.index) : -1;
      box.style.setProperty('--minimum', minimum + 'px');
      box.setAttribute('aria-label', say.inside(next.parent.name));
      box.tabIndex = -1;
      paint(reveal);
    },
    focus() {
      rows.get(cursor)?.focus({ preventScroll: true });
      // At large type the controls may have taken the whole height.
      box.scrollIntoView?.({ block: 'nearest' });
    }
  };
}

// A reader may bring its own controls. Tab visits the preview once. Enter
// gives the reader its normal Tab order and Escape returns to the columns.
/** @param {HTMLElement} box @param {() => void} focus */
function previewKeys(box, focus) {
  /** @type {Map<HTMLElement, number>} */ const stops = new Map();
  let entered = false;
  function settle() {
    if (entered) return;
    for (const e of stops.keys()) if (!box.contains(e)) stops.delete(e);
    for (const e of /** @type {NodeListOf<HTMLElement>} */ (box.querySelectorAll('button,input,select,a[href],audio,[tabindex]'))) {
      if (e.tabIndex < 0) continue;
      stops.set(e, e.tabIndex);
      e.tabIndex = -1;
    }
  }
  const observer = new MutationObserver(settle);
  observer.observe(box, { childList: true, subtree: true, attributes: true,
    attributeFilter: ['tabindex'] });
  function enter() {
    entered = true;
    for (const [e, value] of stops) e.tabIndex = value;
    stops.clear();
  }
  box.addEventListener('focusin', e => { if (e.target !== box) enter(); });
  box.addEventListener('focusout', e => {
    if (!box.contains(/** @type {HTMLElement | null} */ (e.relatedTarget))) { entered = false; settle(); }
  });
  box.onkeydown = e => {
    if (e.key === 'Escape') {
      focus();
      // (the lists may be out of sight, and then the page that has the columns says where to go)
      if (box.contains(box.ownerDocument.activeElement)) return;
    }
    else if (e.target !== box || e.altKey || e.metaKey || e.ctrlKey) return;
    else if (e.key === 'Enter') {
      enter();
      /** @type {HTMLElement | null} */ (box.querySelector('[tabindex="0"],button:not(:disabled),input,select,a[href],audio'))?.focus();
    } else {
      const pane = box.querySelector('.cv,.dp,.dv-pane') || box;
      const page = pane.clientHeight * .9;
      const by = /** @type {Record<string, number>} */ ({ ArrowUp: -44, ArrowDown: 44, PageUp: -page, PageDown: page,
        Home: -pane.scrollHeight, End: pane.scrollHeight })[e.key];
      if (!by) return;
      pane.scrollTop += by;
    }
    e.preventDefault();
    e.stopPropagation();
  };
  return () => observer.disconnect();
}

/** @template {Host} M @param {HTMLElement} parent @param {M} map @param {Options<M>} options */
function mount(parent, map, options) {
  const doc = parent.ownerDocument;
  /** @type {Words} */ const say = { ...WORDS, ...options.words };
  const kept = options.keep || HEIGHT;
  /** @template {keyof HTMLElementTagNameMap} K @param {HTMLElement} to @param {K} tag @param {string} name @param {string} [text]
   * @returns {HTMLElementTagNameMap[K]} */
  function add(to, tag, name, text = '') {
    const e = doc.createElement(tag);
    e.className = name;
    e.textContent = text;
    to.append(e);
    return e;
  }
  const panel = add(parent, 'div', 'atlas-browser');
  const head = add(panel, 'div', 'browser-head');
  const back = add(head, 'button', '', say.back);
  const path = add(head, 'nav', 'browser-path');
  path.setAttribute('aria-label', say.path);
  const retry = add(head, 'button', '', say.retry);
  retry.hidden = true;
  const open = add(head, 'button', '', say.open);
  back.disabled = open.disabled = true;
  // A page with its own bar says there where one is, and what one may do.
  const plain = options.bar;
  back.hidden = path.hidden = open.hidden = !!plain;
  const split = add(panel, 'div', 'browser-split');
  // Each column has one selection of its own. Listboxes let a reader hear
  // the parent's name and position without implying other branches are open.
  const lists = add(split, 'div', 'browser-lists');
  lists.setAttribute('role', 'group');
  lists.setAttribute('aria-label', say.columns);
  const grip = add(split, 'div', 'browser-grip');
  const preview = add(split, 'div', 'browser-preview');
  preview.setAttribute('role', 'region');
  preview.tabIndex = 0;
  grip.setAttribute('role', 'separator');
  grip.setAttribute('aria-label', say.height);
  grip.setAttribute('aria-valuemin', '20');
  grip.setAttribute('aria-valuemax', '80');
  grip.tabIndex = 0;
  let height = 50;
  try { height = clamp(Number(localStorage.getItem(kept)) || 50); } catch {}
  function resize(/** @type {number} */ value, save = true) {
    height = clamp(value);
    // Fractions share the space left after the handle, even on a short screen.
    split.style.gridTemplateRows = grip.hidden ? 'minmax(0, 1fr)'
      : (100 - height) + 'fr ' + (coarse() ? 44 : 14) + 'px ' + height + 'fr';
    grip.setAttribute('aria-valuenow', String(height));
    grip.setAttribute('aria-valuetext', height + ' percent');
    if (save) try { localStorage.setItem(kept, String(height)); } catch {}
  }
  resize(height, false);
  grip.onkeydown = e => {
    const value = /** @type {Record<string, number>} */ ({ ArrowUp: height + 5, ArrowDown: height - 5, Home: 20, End: 80 })[e.key];
    if (!value) return;
    e.preventDefault();
    resize(value);
  };
  grip.onpointerdown = e => {
    if (e.button !== 0) return;
    grip.setPointerCapture(e.pointerId);
    const initial = height, room = Math.max(1, split.clientHeight - grip.offsetHeight);
    grip.onpointermove = p => resize(initial + 100 * (e.clientY - p.clientY) / room, false);
    grip.onlostpointercapture = () => { grip.onpointermove = null; resize(height); };
  };

  /** @type {Map<string, ReturnType<typeof list>>} */ const panes = new Map();
  /** @type {import('./columns.js').State | null} */ let state = null;
  /** @type {string | undefined} */ let selected;
  /** @type {{ close?: () => void } | null} */ let mounted = null;
  let space = map.space, inside = false, contentKey = '', pathKey = '';
  let prefix = '', typed = 0, waiting = false;
  function focus() {
    const col = state?.columns[state.active];
    if (col) panes.get(col.parent.id)?.focus();
    else preview.focus();
  }
  const stop = previewKeys(preview, focus);
  /** @param {string} id @param {boolean} [push] @param {'press' | 'key' | 'path'} [how] */
  function choose(id, push = false, how = 'path') {
    inside = push && Columns.room(lists.clientWidth, map.model.set.type, options.one) === 1;
    if (space.gone(id)) space.retry();
    if (id !== selected) options.choose(id, how);
    else if (how === 'press') options.again?.(id);
    update(id, true);
    focus();
  }
  function move(/** @type {string} */ key, /** @type {string} */ word = '') {
    if (!state) return;
    const n = Columns.move(state, key, word);
    if (n) choose(n.id, false, 'key');
    else if (state.pending && (key === 'ArrowRight' || key === ']')) {
      space.retry();
      update(selected);
    }
  }
  back.onclick = () => move('ArrowLeft');
  retry.onclick = () => { space.retry(); update(selected); focus(); };
  open.onclick = () => { if (state) options.open(state.current); };
  lists.onkeydown = e => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing || !state) return;
    const key = e.key;
    if (key === 'Enter') {
      const col = state.columns[state.active];
      options.open(col && col.index < 0 && col.at(0)?.node || state.current);
    }
    else if (/^(Arrow(Up|Down|Right|Left)|Home|End|\[|\])$/.test(key)) {
      prefix = '';
      move(key);
    } else if ([...key].length === 1) {
      if (e.timeStamp - typed > 800) prefix = '';
      typed = e.timeStamp;
      prefix += key;
      move('find', prefix);
    } else return;
    e.preventDefault();
  };

  function showPath(/** @type {import('./columns.js').State} */ state) {
    const key = JSON.stringify(state.path.map(n => [n.id, n.name]));
    if (key === pathKey) return;
    pathKey = key;
    path.replaceChildren();
    for (const n of state.path) {
      if (path.firstChild) add(path, 'span', '', '›').setAttribute('aria-hidden', 'true');
      const step = add(path, 'button', '', n.name);
      step.onclick = () => choose(n.id, true);
      if (n === state.current) step.setAttribute('aria-current', 'true');
    }
    path.scrollTop = path.scrollHeight;
  }

  function showPreview(/** @type {import('./columns.js').State} */ state, /** @type {Look} */ look) {
    const n = state.current, own = n.own?.c, failed = state.pending && space.gone(state.pending.id);
    const key = JSON.stringify([n.id, n.rev, own?.rev, look, failed]);
    if (key === contentKey) return;
    contentKey = key;
    if (preview.contains(doc.activeElement)) preview.focus({ preventScroll: true });
    mounted?.close?.();
    mounted = null;
    preview.replaceChildren();
    preview.scrollTop = 0;
    preview.setAttribute('aria-label', say.preview(n.name));
    preview.setAttribute('aria-description', n.more & 2 ? say.use : '');
    if (grip.hidden) return;
    mounted = options.preview?.(n, preview, map, choose) || null;
    if (mounted) return;
    add(preview, 'h2', '', n.name);
    if (n.note) add(preview, 'p', '', n.note);
    if (!own) {
      add(preview, 'p', '', failed ? say.failed(n.name) : say.loading(n.name));
    } else if (n.kids.length) {
      const names = n.kids.slice(0, 32).map(i => own.names[i] || own.ids[i]);
      const rest = n.kids.length - names.length;
      add(preview, 'p', '', names.join(', ') + (rest ? ' and ' + rest + ' more' : ''));
    } else add(preview, 'p', '', Columns.count(n, look.unit));
  }

  function update(/** @type {string | undefined} */ id, reveal = false) {
    if (!panel.isConnected) return;
    const had = lists.contains(doc.activeElement);
    if (map.space !== space) {
      space = map.space;
      contentKey = pathKey = '';
      panes.clear();
      lists.replaceChildren();
    }
    if (selected !== id && !reveal) inside = false;
    const now = state = Columns.read(space, id, inside);
    if (!now) return;
    reveal ||= selected !== id;
    selected = id;
    const { type, ground } = map.model.set;
    const look = { type, ink: ground === 'black' ? '#fff' : '#111', unit: options.unit?.() };
    const seen = Columns.visible(now, lists.clientWidth, type, options.one);
    // A folder may have nothing to show that its list does not.
    const bare = options.previews?.(now.current) === false;
    if (bare !== grip.hidden) {
      grip.hidden = preview.hidden = bare;
      resize(height, false);
    }
    open.disabled = false;
    back.disabled = now.current.id === space.source.root;
    showPath(now);
    for (const [key, pane] of panes) {
      if (!seen.some(c => c.parent.id === key)) {
        pane.box.remove();
        panes.delete(key);
      }
    }
    let before = lists.firstChild;
    for (const col of seen) {
      const key = col.parent.id;
      let pane = panes.get(key);
      if (!pane) {
        const box = doc.createElement('div');
        box.setAttribute('role', 'listbox');
        pane = list(box, id => choose(id, true, 'press'), options, say);
        panes.set(key, pane);
      }
      if (before !== pane.box) lists.insertBefore(pane.box, before);
      before = pane.box.nextSibling;
    }
    for (const col of seen) {
      panes.get(col.parent.id)?.update(col, col === now.columns[now.active], look, reveal);
    }
    const on = /** @type {HTMLElement | null} */ (doc.activeElement);
    if (had && (!on || !lists.contains(on) || on.tabIndex !== 0)) {
      focus();
    }
    showPreview(now, look);
    const pending = now.pending;
    retry.hidden = !pending || !space.gone(pending.id);
    head.hidden = !!plain && retry.hidden;
    if (pending && !retry.hidden) retry.textContent = say.again(pending.name);
    waiting = !!pending && retry.hidden;
    lists.setAttribute('aria-busy', String(waiting));
    if (pending && waiting) {
      space.soon(pending.id, 0);
      space.end();
    }
    options.moved?.();
  }
  const observer = new ResizeObserver(() => update(selected, true));
  observer.observe(lists);
  return {
    update, focus, lists, split, preview,
    /** to a thing, or into a folder @param {string} id @param {boolean} [into] */
    go(id, into = false) {
      inside = into;
      update(id, true);
    },
    back: () => move('ArrowLeft'),
    /** the folder whose list has the keys */
    get at() { return state?.columns[state.active]?.parent.id; },
    get waiting() { return waiting; },
    get path() { return state?.path || []; },
    close() {
      observer.disconnect();
      stop();
      mounted?.close?.();
      panel.remove();
    }
  };
}
export { mount };
