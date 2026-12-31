// SPDX-License-Identifier: MIT
// SCORES: a shelf, its composers, their pieces, and sets of pieces with the same title.
// On a phone only the innermost open folder is shown.
(function () {
'use strict';
const rooms = window.S88Rooms;
if (!rooms) return;
const msg = window.S88L10n.t, { h, icon } = window.S88Plain, A = window.S88App;
const COLUMN = 276;
const BY_NAME = new Set(['Hymns', 'Carols', 'Dance tunes', "Beginner's pieces", 'Pop and jazz']);
const order = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const length = (/** @type {number} */ s) => Math.floor(Math.round(s) / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');
const surname = (/** @type {string} */ name) => name.trim().split(/\s+/).pop() || name;
const label = (/** @type {string} */ name) => name.trim().replace(/\s+/g, ' ');
const titleKey = (/** @type {string} */ name) => label(name).normalize().toLowerCase();

/** @typedef {{ name: string, count: number, pieces?: ScorePiece[] }} Folder
 * @typedef {{ name: string, items: (Folder | ScorePiece)[] | null, set?: boolean }} Level */

/** @param {ScorePiece[]} pieces @param {(piece: ScorePiece) => string} by */
function together(pieces, by) {
  /** @type {Map<string, ScorePiece[]>} */
  const groups = new Map();
  for (const piece of pieces) {
    const key = by(piece), group = groups.get(key);
    if (group) group.push(piece);
    else groups.set(key, [piece]);
  }
  return groups;
}

/** @param {ScorePiece[]} pieces */
function sets(pieces) {
  /** @type {(Folder | ScorePiece)[]} */
  const items = [];
  for (const group of together(pieces, it => titleKey(it.title)).values()) {
    const first = group[0];
    if (first) items.push(group.length === 1 ? first : { name: label(first.title), count: group.length, pieces: group });
  }
  return items.sort((a, b) => order.compare('name' in a ? a.name : a.title, 'name' in b ? b.name : b.title));
}

/** @param {string} name @param {ScorePiece[]} pieces */
function kind(name, pieces) {
  if (BY_NAME.has(name)) return sets(pieces);
  return [...together(pieces, it => it.composer || msg('scores-unknown'))]
    .map(([name, group]) => ({ name, count: group.length, pieces: group }))
    .sort((a, b) => order.compare(surname(a.name), surname(b.name)) || order.compare(a.name, b.name));
}

/** @param {ScorePiece[]} pieces */
const numbered = pieces => [...pieces].sort((a, b) => order.compare(a.catalogue || '', b.catalogue || '')
  || (a.movement || 0) - (b.movement || 0) || order.compare(a.subtitle || '', b.subtitle || ''));

rooms.made.scores = async (el, g) => {
  await rooms.need('room-scores.css');
  await A.scores.check();
  if (el.isConnected === false) return;
  /** @type {string[]} */
  let path = [];
  /** @type {ScorePiece[] | null} */
  let pieces = null;
  let failed = false, busy = '', on = '', shut = false, turn = 0;
  const kinds = (A.scores.summary()?.shelves || []).filter(s => s.count);

  // Keep a requested address while loading. Once we know the folders, retain
  // only the valid prefix and use the spelling on the shelf.
  function levels() {
    /** @type {Level[]} */
    const out = [{ name: msg('rooms-scores'), items: kinds }];
    const shelf = path[0];
    if (!shelf) return out;
    let items = pieces && kind(shelf, pieces);
    out.push({ name: shelf, items });
    if (!items) return out;
    for (const [i, want] of path.slice(1).entries()) {
      const composer = !i && !BY_NAME.has(shelf);
      /** @type {ScorePiece | Folder | undefined} */
      const found = items.find(it => 'name' in it && (composer ? it.name === want : titleKey(it.name) === titleKey(want)));
      if (!found || !('pieces' in found) || !found.pieces) break;
      items = composer ? sets(found.pieces) : numbered(found.pieces);
      out.push({ name: found.name, items, set: !composer });
    }
    path = out.slice(1).map(level => level.name);
    return out;
  }

  /** @param {string[]} to */
  async function go(to, focus = '') {
    const mine = ++turn, shelf = to[0];
    if (shelf !== path[0]) pieces = null;
    path = to;
    failed = false;
    draw(focus);
    if (!shelf || pieces) return;
    try {
      const got = await A.scores.shelf(shelf);
      if (shut || mine !== turn) return;
      pieces = got;
    } catch { if (shut || mine !== turn) return; failed = true; }
    draw();
  }
  /** @param {ScorePiece} it */
  async function open(it) {
    if (busy) return;
    busy = it.id; draw();
    try {
      if (await window.S88C.exec('scores.open', { id: it.id }) !== false && !shut) {
        on = it.id;
        await window.S88C.exec('transport.from', { bar: 0 });
        if (!shut && typeof g.songChosen === 'function') g.songChosen();
      }
    } catch (e) { if (!shut && typeof g.say === 'function') g.say(e instanceof Error ? e.message : String(e)); }
    busy = '';
    if (!shut) draw();
  }

  const box = h('div', { class: 'sc-columns' });
  const back = (/** @type {number} */ at) => go(path.slice(0, at - 1), 'f' + (at - 1) + path[at - 1]);
  /** @param {Folder} it @param {number} at */
  const folderRow = (it, at) => h('button', { type: 'button', class: 'sc-row', 'data-k': 'f' + at + it.name,
    'aria-expanded': String(path[at] === it.name), 'aria-controls': path[at] === it.name ? 'sc-col-' + (at + 1) : null,
    onclick: () => go([...path.slice(0, at), it.name], 'first') },
    icon('folder', 21), h('b', null, it.name), h('small', null, window.S88Units.number(it.count)), icon('right', 15));
  /** @param {ScorePiece} it @param {Level} level */
  function pieceRow(it, level) {
    const more = (it.subtitle || '').replace(/[[\]]/g, '');
    const said = [more && !it.title.includes(more) ? more : '', BY_NAME.has(path[0] || '') ? it.composer : '',
      it.instruments, / (major|minor)\b/i.test(it.title + ' ' + (it.subtitle || '')) ? '' : it.key];
    const name = level.set ? said.shift() || it.catalogue || it.title : it.title;
    return h('button', { type: 'button', class: 'sc-row' + ([busy, on].includes(it.id) ? ' on' : ''), 'data-k': 's' + it.id,
      'aria-busy': String(busy === it.id), 'aria-current': on === it.id ? 'true' : null, onclick: () => open(it) },
      icon('play', 18), h('b', null, name, h('span', null, said.filter(Boolean).join(' · '))), h('small', null, length(it.seconds)));
  }
  /** @param {Level} level @param {number} at @param {string} parent */
  function column(level, at, parent) {
    const rows = failed && at ? [h('p', { role: 'alert' }, msg('scores-failed')),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'retry', onclick: () => go(path, 'first') }, msg('scores-again'))]
      : level.items ? level.items.map(it => ('id' in it ? pieceRow(it, level) : folderRow(it, at)))
        : [h('p', { role: 'status', tabindex: -1, 'data-k': 'loading' }, msg('scores-looking'))];
    const head = !at ? (path.length ? h('div', { class: 'sc-head' }) : '') : parent
      ? h('button', { type: 'button', class: 'sc-head', 'data-k': 'back', 'aria-label': msg('scores-back', { name: parent }),
        onclick: () => back(at) }, icon('left', 18), h('b', null, level.name))
      : h('div', { class: 'sc-head' }, h('b', null, level.name));
    return h('section', { id: 'sc-col-' + at, 'data-at': at, 'data-name': JSON.stringify(path.slice(0, at)),
      'aria-label': level.name }, head, h('div', { class: 'sc-rows' }, ...rows));
  }

  const places = new Map();
  const capacity = () => Math.max(1, Math.floor((box.clientWidth + 12) / (COLUMN + 12)));
  function draw(focus = '') {
    if (!A.scores.summary()) return box.replaceChildren(h('p', { role: 'alert' }, msg('scores-none')));
    const active = el.ownerDocument?.activeElement;
    if (!focus && active && active instanceof HTMLElement && box.contains(active)) focus = active.dataset.k || '';
    for (const s of box.querySelectorAll('section')) places.set(s.dataset.name, s.lastElementChild?.scrollTop);
    const all = levels(), from = Math.max(0, all.length - capacity());
    box.replaceChildren(...all.slice(from).map((level, i) => column(level, from + i, !i && from ? all[from - 1]?.name || '' : '')));
    for (const s of box.querySelectorAll('section')) if (s.lastElementChild) s.lastElementChild.scrollTop = places.get(s.dataset.name) || 0;
    if (focus && el.ownerDocument) {
      const target = [...box.querySelectorAll('button')].find(b => b.dataset.k === focus)
        || box.lastElementChild?.querySelector('.sc-rows [data-k]');
      if (target instanceof HTMLElement) target.focus();
    }
  }

  /** @param {KeyboardEvent} e */
  function keys(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || !(e.target instanceof HTMLElement) || !box.contains(e.target)) return false;
    const section = e.target.closest('section');
    if (!section) return false;
    const at = Number(section.dataset.at), rows = [...section.querySelectorAll('button')], i = rows.findIndex(row => row === e.target);
    if (e.key === 'ArrowLeft' && at) back(at);
    else if (e.key === 'ArrowRight' && e.target.hasAttribute('aria-expanded')) e.target.click();
    else if (e.key === 'ArrowDown') rows[Math.min(i + 1, rows.length - 1)]?.focus();
    else if (e.key === 'ArrowUp') rows[Math.max(i - 1, 0)]?.focus();
    else if (e.key === 'Home') rows[0]?.focus();
    else if (e.key === 'End') rows.at(-1)?.focus();
    else return false;
    return true;
  }

  el.classList.add('sc');
  el.replaceChildren(box);
  draw();
  let wide = capacity();
  const seen = new ResizeObserver(() => {
    const now = capacity();
    if (!shut && now !== wide) { wide = now; draw(); }
  });
  seen.observe(box);
  rooms.stand({
    bare: true,
    view: () => path.map(encodeURIComponent).join('/'),
    go: view => {
      /** @type {string[]} */
      let to = [];
      try { to = view.split('/').filter(Boolean).slice(0, 3).map(decodeURIComponent); } catch { /* a broken address opens the root */ }
      return go(kinds.some(s => s.name === to[0]) ? to : []);
    },
  });
  return { paint() {}, keys, close: () => { shut = true; seen.disconnect(); } };
};
})();
