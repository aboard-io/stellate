// The columns and their shared preview. MIT
(function (root) {
'use strict';
const Columns = root.S88AtlasColumns;
const HEIGHT = 's88.atlas.preview';
const coarse = () => root.matchMedia?.('(pointer: coarse)').matches ?? true;
const clamp = n => Math.max(20, Math.min(80, Math.round(n)));

// What holds several kinds has the color of each, as much of it as there is.
function mixed(n) {
  const c = n.own?.c, parts = c ? n.kids.map(i => [c.colors[c.color[i]], c.size[i] || 1]) : [];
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
function list(box, select, sign, countOf) {
  const doc = box.ownerDocument, sheet = doc.createElement('div');
  sheet.className = 'browser-sheet';
  box.append(sheet);
  const rows = new Map();
  let col, heights, minimum, cursor, unit, width, ink;
  const keep = i => i === cursor || i === col.index;

  function paint(reveal = false) {
    if (!col) return;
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
    function draw(i) {
      const item = col.at(i), selected = i === col.index;
      const n = selected ? col.selected : item.node;
      const count = countOf?.(n) ?? Columns.count(n, unit);
      let row = rows.get(i);
      if (!row) {
        row = doc.createElement('div');
        row.setAttribute('role', 'option');
        row.setAttribute('aria-posinset', i + 1);
        row.setAttribute('aria-setsize', col.length);
        const next = [...rows.keys()].filter(k => k > i).sort((a, b) => a - b)[0];
        sheet.insertBefore(row, rows.get(next) || null);
        rows.set(i, row);
      }
      const label = [item.name, n.kind, count].filter(Boolean).join(', ');
      if (row.getAttribute('aria-label') !== label || row.dataset.ink !== ink) {
        const icon = doc.createElement('span'), words = doc.createElement('span');
        const fact = doc.createElement('small');
        icon.setAttribute('aria-hidden', 'true');
        const image = n.like && sign?.(n.like, '#1c1e21');
        // As on the map: a thing has its kind's color and sign, and a part of a file its letter.
        const part = root.S88AtlasScene?.PARTS[n.kind];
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
        const brief = root.S88AtlasScene?.count;
        fact.textContent = unit && n.size && brief
          ? brief(n.size) + (n.note === 'KB' ? ' KB' : '') : count;
        row.replaceChildren(icon, words, fact);
        row.setAttribute('aria-label', label);
        row.dataset.ink = ink;
      }
      row.dataset.id = n.id;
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
    update(next, active, look, reveal) {
      const size = Math.max(coarse() ? 44 : 34, Math.ceil(34 * look.type));
      if (size !== minimum || next.length !== col?.length || width !== box.clientWidth) {
        minimum = size;
        width = box.clientWidth;
        heights = root.S88AtlasText.tops(next.length);
        for (const row of rows.values()) row.remove();
        rows.clear();
        reveal = true;
      }
      unit = look.unit;
      ink = look.ink;
      col = next;
      cursor = active ? Math.max(0, col.index) : -1;
      box.style.setProperty('--minimum', minimum + 'px');
      box.setAttribute('aria-label', 'Inside ' + col.parent.name);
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
function previewKeys(box, focus) {
  const stops = new Map();
  let entered = false;
  function settle() {
    if (entered) return;
    for (const e of stops.keys()) if (!box.contains(e)) stops.delete(e);
    for (const e of box.querySelectorAll('button,input,select,a[href],audio,[tabindex]')) {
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
  box.onfocusin = e => { if (e.target !== box) enter(); };
  box.onfocusout = e => {
    if (!box.contains(e.relatedTarget)) { entered = false; settle(); }
  };
  box.onkeydown = e => {
    if (e.key === 'Escape') {
      focus();
      if (box.ownerDocument.activeElement === box) return;
    }
    else if (e.target !== box || e.altKey || e.metaKey || e.ctrlKey) return;
    else if (e.key === 'Enter') {
      enter();
      box.querySelector('[tabindex="0"],button:not(:disabled),input,a[href],audio')?.focus();
    } else {
      const pane = box.querySelector('.cv,.dp,.dv-pane') || box;
      const page = pane.clientHeight * .9;
      const by = { ArrowUp: -44, ArrowDown: 44, PageUp: -page, PageDown: page,
        Home: -pane.scrollHeight, End: pane.scrollHeight }[e.key];
      if (!by) return;
      pane.scrollTop += by;
    }
    e.preventDefault();
    e.stopPropagation();
  };
  return () => observer.disconnect();
}

function mount(parent, map, options) {
  const doc = parent.ownerDocument;
  function add(to, tag, name, text = '') {
    const e = doc.createElement(tag);
    e.className = name;
    e.textContent = text;
    to.append(e);
    return e;
  }
  const panel = add(parent, 'div', 'atlas-browser');
  const head = add(panel, 'div', 'browser-head');
  const back = add(head, 'button', '', 'Back');
  const path = add(head, 'nav', 'browser-path');
  path.setAttribute('aria-label', 'Path');
  const retry = add(head, 'button', '', 'Try again');
  retry.hidden = true;
  const open = add(head, 'button', '', 'Open in map');
  back.disabled = open.disabled = true;
  // A page with its own bar says there where one is, and what one may do.
  const plain = options.bar;
  back.hidden = path.hidden = open.hidden = !!plain;
  const split = add(panel, 'div', 'browser-split');
  // Each column has one selection of its own. Listboxes let a reader hear
  // the parent's name and position without implying other branches are open.
  const lists = add(split, 'div', 'browser-lists');
  lists.setAttribute('role', 'group');
  lists.setAttribute('aria-label', 'Columns');
  const grip = add(split, 'div', 'browser-grip');
  const preview = add(split, 'div', 'browser-preview');
  preview.setAttribute('role', 'region');
  preview.tabIndex = 0;
  grip.setAttribute('role', 'separator');
  grip.setAttribute('aria-label', 'Preview height');
  grip.setAttribute('aria-valuemin', '20');
  grip.setAttribute('aria-valuemax', '80');
  grip.tabIndex = 0;
  let height = 50;
  try { height = clamp(Number(localStorage.getItem(HEIGHT)) || 50); } catch {}
  function resize(value, save = true) {
    height = clamp(value);
    // Fractions share the space left after the handle, even on a short screen.
    split.style.gridTemplateRows = (100 - height) + 'fr ' + (coarse() ? 44 : 14) + 'px ' + height + 'fr';
    grip.setAttribute('aria-valuenow', height);
    grip.setAttribute('aria-valuetext', height + ' percent');
    if (save) try { localStorage.setItem(HEIGHT, String(height)); } catch {}
  }
  resize(height, false);
  grip.onkeydown = e => {
    const value = { ArrowUp: height + 5, ArrowDown: height - 5, Home: 20, End: 80 }[e.key];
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

  const panes = new Map();
  let state, space, selected, inside = false, mounted, contentKey, pathKey;
  let prefix = '', typed = 0, waiting = false;
  function focus() {
    const col = state?.columns[state.active];
    if (col) panes.get(col.parent.id)?.focus();
    else preview.focus();
  }
  const stop = previewKeys(preview, focus);
  function choose(id, push = false) {
    inside = push && Columns.room(lists.clientWidth, map.model.set.type) === 1;
    if (space.gone(id)) space.retry();
    if (id !== selected) options.choose(id);
    update(id, true);
    focus();
  }
  function move(key, word) {
    const n = Columns.move(state, key, word);
    if (n) choose(n.id);
    else if (state.pending && (key === 'ArrowRight' || key === ']')) {
      space.retry();
      update(selected);
    }
  }
  back.onclick = () => move('ArrowLeft');
  retry.onclick = () => { space.retry(); update(selected); focus(); };
  open.onclick = () => options.open(state.current);
  lists.onkeydown = e => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing || !state) return;
    const key = e.key;
    if (key === 'Enter') {
      const col = state.columns[state.active];
      options.open(col.index < 0 ? col.at(0).node : state.current);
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

  function showPath() {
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

  function showPreview(look) {
    const n = state.current, failed = state.pending && space.gone(state.pending.id);
    const key = JSON.stringify([n.id, n.rev, n.own?.c.rev, look, failed]);
    if (key === contentKey) return;
    contentKey = key;
    if (preview.contains(doc.activeElement)) preview.focus({ preventScroll: true });
    mounted?.close?.();
    mounted = null;
    preview.replaceChildren();
    preview.scrollTop = 0;
    preview.setAttribute('aria-label', 'Preview of ' + n.name);
    preview.setAttribute('aria-description', n.more & 2
      ? 'Press Enter to use the preview. Escape returns to the columns.' : '');
    mounted = options.preview?.(n, preview, map, choose) || null;
    if (mounted) return;
    add(preview, 'h2', '', n.name);
    if (n.note) add(preview, 'p', '', n.note);
    if (!n.own) {
      add(preview, 'p', '', (failed ? 'Could not load ' : 'Loading ') + n.name);
    } else if (n.kids.length) {
      const names = n.kids.slice(0, 32).map(i => n.own.c.names[i] || n.own.c.ids[i]);
      const rest = n.kids.length - names.length;
      add(preview, 'p', '', names.join(', ') + (rest ? ' and ' + rest + ' more' : ''));
    } else add(preview, 'p', '', Columns.count(n, look.unit));
  }

  function update(id, reveal = false) {
    if (!panel.isConnected) return;
    const had = lists.contains(doc.activeElement);
    if (map.space !== space) {
      space = map.space;
      contentKey = pathKey = null;
      panes.clear();
      lists.replaceChildren();
    }
    if (selected !== id && !reveal) inside = false;
    state = Columns.read(space, id, inside);
    if (!state) return;
    reveal ||= selected !== id;
    selected = id;
    const { type, ground } = map.model.set;
    const look = { type, ink: ground === 'black' ? '#fff' : '#111', unit: options.unit?.() };
    const seen = Columns.visible(state, lists.clientWidth, type);
    open.disabled = false;
    back.disabled = state.current.id === space.source.root;
    showPath();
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
        pane = list(box, id => choose(id, true), options.sign, options.count);
        panes.set(key, pane);
      }
      if (before !== pane.box) lists.insertBefore(pane.box, before);
      before = pane.box.nextSibling;
    }
    for (const col of seen) {
      panes.get(col.parent.id).update(col, col === state.columns[state.active], look, reveal);
    }
    if (had && (!lists.contains(doc.activeElement) || doc.activeElement.tabIndex !== 0)) {
      focus();
    }
    showPreview(look);
    const pending = state.pending;
    retry.hidden = !pending || !space.gone(pending.id);
    head.hidden = !!plain && retry.hidden;
    if (!retry.hidden) retry.textContent = 'Try loading ' + pending.name + ' again';
    waiting = !!pending && retry.hidden;
    lists.setAttribute('aria-busy', String(waiting));
    if (waiting) {
      space.soon(pending.id, 0);
      space.end();
    }
  }
  const observer = new ResizeObserver(() => update(selected, true));
  observer.observe(lists);
  return {
    update, focus,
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
const api = { mount };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.S88AtlasColumnsView = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
