// SPDX-License-Identifier: MIT
// SCORES, as a room: the server's library of printed music, as folders. A kind of music holds
// composers, a composer holds pieces, and a set of pieces is a folder of its own. As many folders
// stand side by side as the window has room for; a phone shows one. Nothing is searched: a whole
// kind is fetched once (ui/os/app/scores.js) and put in order here. A press on a piece opens it as
// the song and plays it; one Undo has the old song back. The open folders are in the address.
// Fills S88Rooms.made.scores.
(function () {
'use strict';
const msg = window.S88L10n.t, { h, icon } = window.S88Plain, A = window.S88App;
const COLUMN = 276;
// These are known by their names, not by who wrote them down.
const BY_NAME = new Set(['Hymns', 'Carols', 'Dance tunes', "Beginner's pieces", 'Pop and jazz']);

const order = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const length = s => Math.floor(s / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');
const surname = name => name.replace(/^.* (?=(?:van|von|de|di|da|des|du|d’|la|le)\b)|^.* /i, '') || name;
/** things with the same word, together @param {any[]} list @param {(it: any) => string} by */
const together = (list, by) => {
  const out = new Map();
  for (const it of list) out.set(by(it), [...out.get(by(it)) || [], it]);
  return out;
};
const folder = (name, pieces) => ({ name, count: pieces.length, pieces });

/** what is in a folder of pieces: sets of the same name become folders */
function sets(pieces) {
  const groups = [...together(pieces, it => it.title)].map(([name, l]) => (l.length > 1 ? folder(name, l) : l[0]));
  return groups.sort((a, b) => order.compare(a.name || a.title, b.name || b.title));
}
/** what is in a kind of music */
function kind(name, pieces) {
  if (BY_NAME.has(name)) return sets(pieces);
  return [...together(pieces, it => it.composer || msg('scores-unknown'))]
    .map(([who, l]) => folder(who, l))
    .sort((a, b) => order.compare(surname(a.name), surname(b.name)) || order.compare(a.name, b.name));
}
/** the pieces of one set, in the order of their numbers */
const numbered = pieces => [...pieces].sort((a, b) => order.compare(a.catalogue || a.subtitle, b.catalogue || b.subtitle)
  || (a.movement || 0) - (b.movement || 0) || order.compare(a.subtitle, b.subtitle));

window.S88Rooms.made.scores = async (el, g) => {
  await window.S88Rooms.need('room-scores.css');
  await A.scores.check();
  let path = [], pieces = null, failed = false, busy = '', on = '', shut = false, turn = 0;

  /** the open folders, each with what is in it; the first holds the kinds of music */
  function levels() {
    const kinds = (A.scores.summary()?.shelves || []).filter(s => s.count).map(s => ({ name: s.name, count: s.count }));
    const out = [{ name: msg('rooms-scores'), items: kinds }];
    if (!path.length) return out;
    out.push({ name: path[0], items: pieces && kind(path[0], pieces) });
    for (let i = 1; i < path.length && out[i].items; ++i) {
      const found = out[i].items.find(it => it.pieces && it.name === path[i]);
      if (!found) break;
      const composer = i === 1 && !BY_NAME.has(path[0]);
      out.push({ name: found.name, items: composer ? sets(found.pieces) : numbered(found.pieces), set: !composer });
    }
    return out;
  }
  async function go(to) {
    const mine = ++turn, other = to[0] !== path[0];
    path = to;
    if (other || failed) { pieces = null; failed = false; }
    draw();
    if (!to.length || pieces) return;
    try {
      const got = await A.scores.shelf(to[0]);
      if (shut || mine !== turn) return;
      pieces = got;
    } catch { if (shut || mine !== turn) return; failed = true; }
    draw();
  }
  async function open(it) {
    if (busy) return;
    busy = it.id; draw();
    try {
      if (await window.S88C.exec('scores.open', { id: it.id }) !== false) {
        on = it.id;
        if (!shut) await window.S88C.exec('transport.from', { bar: 0 });
      }
    } catch (e) { g.say(String(e.message || e)); }
    busy = '';
    if (!shut) draw();
  }

  // ---- drawing
  const box = h('div', { class: 'sc-columns' });
  const folderRow = (it, at) => h('button', { type: 'button', class: 'sc-row', 'data-k': 'f' + at + it.name,
    'aria-expanded': String(path[at] === it.name), onclick: () => go([...path.slice(0, at), it.name]) },
    icon('folder', 21), h('b', null, it.name), h('small', null, window.S88Units.number(it.count)), icon('right', 15));
  function pieceRow(it, level) {
    const more = (it.subtitle || '').replace(/[[\]]/g, ''); // (an editor's brackets round letters)
    const said = [more && !it.title.includes(more) ? more : '', BY_NAME.has(path[0]) ? it.composer : '',
      it.instruments, / (major|minor)\b/i.test(it.title + it.subtitle) ? '' : it.key];
    const name = level.set ? said.shift() || it.catalogue || it.title : it.title;
    return h('button', { type: 'button', class: 'sc-row' + ([busy, on].includes(it.id) ? ' on' : ''), 'data-k': 's' + it.id,
      'aria-busy': String(busy === it.id), onclick: () => open(it) },
      icon('play', 18), h('b', null, name, h('span', null, said.filter(Boolean).join(' · '))), h('small', null, length(it.seconds)));
  }
  function column(level, at, back) {
    const rows = failed && at ? [h('p', { role: 'alert' }, msg('scores-failed')),
      h('button', { type: 'button', class: 'pl-b', onclick: () => go(path) }, msg('scores-again'))]
      : level.items ? level.items.map(it => (it.id ? pieceRow(it, level) : folderRow(it, at)))
        : [h('p', { role: 'status' }, msg('scores-looking'))];
    // (the window's own title names the first folder; beside others it keeps their line)
    const head = !at ? (path.length ? h('div', { class: 'sc-head' }) : '') : back
      ? h('button', { type: 'button', class: 'sc-head', 'data-k': 'back', onclick: () => go(path.slice(0, at - 1)) }, icon('left', 18), h('b', null, level.name))
      : h('div', { class: 'sc-head' }, h('b', null, level.name));
    return h('section', { 'data-k': 'column' + at, 'data-name': level.name, 'aria-label': level.name }, head, h('div', { class: 'sc-rows' }, ...rows));
  }
  function draw() {
    if (!A.scores.summary()) return box.replaceChildren(h('p', { role: 'alert' }, msg('scores-none')));
    // (a folder that stays open keeps its place)
    const places = new Map([...box.querySelectorAll('section')].map(s => [s.dataset.name, s.lastElementChild.scrollTop]));
    const all = levels(), most = Math.max(1, Math.floor(el.clientWidth / COLUMN)), from = Math.max(0, all.length - most);
    box.replaceChildren(...all.slice(from).map((level, i) => column(level, from + i, i === 0 && from > 0)));
    for (const s of box.querySelectorAll('section')) s.lastElementChild.scrollTop = places.get(s.dataset.name) || 0;
  }

  el.classList.add('sc');
  el.replaceChildren(box);
  draw();
  let wide = Math.floor(el.clientWidth / COLUMN);
  const seen = new ResizeObserver(() => {
    const now = Math.floor(el.clientWidth / COLUMN);
    if (now !== wide) { wide = now; draw(); }
  });
  seen.observe(el);
  window.S88Rooms.stand({
    view: () => path.map(encodeURIComponent).join('/'),
    go: view => {
      let to = [];
      try { to = view.split('/').filter(Boolean).map(decodeURIComponent); } catch { /* a broken address opens the first folder */ }
      go((A.scores.summary()?.shelves || []).some(s => s.name === to[0]) ? to : []);
    },
  });
  return { paint() {}, close: () => { shut = true; seen.disconnect(); } };
};
})();
