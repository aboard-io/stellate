// SPDX-License-Identifier: MIT
// SCORES: every score there is, those that come with Stellate and those of a server, by composer, by kind of music, and then the
// pieces. What is in it, how it is filed and how one opens are the command graph's (ui/os/app/scores.js): this draws it.
// A work with several arrangements opens the list of them. On a phone only the innermost open folder is shown.
(function () {
'use strict';
const rooms = window.S88Rooms;
if (!rooms) return;
const msg = window.S88L10n.t, { h, icon } = window.S88Plain, A = window.S88App;
const COLUMN = 276;
const length = (/** @type {number} */ s) => Math.floor(Math.round(s) / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');
const splitList = (/** @type {string | undefined} */ raw) => String(raw || '').split(',').map(s => s.trim()).filter(Boolean);
/** a kind in the person's language, where the library has a word for it @param {string} name */
const said = name => window.S88LibraryFamilies?.title(name) ?? name; // (not there where a test mounts the room alone)

/** @typedef {{ name: string, items: (ScoreFolder | ScorePiece)[], set?: boolean, versions?: boolean }} Level */

rooms.made.scores = async (el, g) => {
  await rooms.need('room-scores.css');
  const S = A.scores;
  /** every work there is: ours at once, and the server's as soon as they have come @type {ScorePiece[]} */
  let pieces = S.works(await S.builtIn().catch(() => []));
  if (el.isConnected === false) return;
  /** @type {string[]} */
  let path = [];
  let coming = true, failed = false, busy = '', on = '', shut = false;
  /** @type {{ work: ScorePiece, items: ScorePiece[] } | null} */
  let pickedWork = null;

  const filter = { q: '', instrument: '', tag: '', level: '', meter: '' };
  const hasActiveFilter = () => Object.values(filter).some(Boolean);
  const visiblePieces = () => hasActiveFilter() ? pieces.filter(it => S.matches(it, filter)) : pieces;

  // An address is kept as far as there are folders for it. While the server's are still to come, one of theirs is kept whole.
  function levels() {
    /** @type {(ScoreFolder | ScorePiece)[]} */
    let items = S.tree(visiblePieces());
    /** @type {Level[]} */
    const out = [{ name: msg('rooms-scores'), items }], there = [];
    for (const want of path) {
      const found = items.find(it => 'items' in it && it.name === want);
      if (!found || !('items' in found)) break;
      items = found.items;
      out.push({ name: found.name, items, set: !!found.set });
      there.push(want);
    }
    if (!coming && !hasActiveFilter()) path = there;
    if (pickedWork && pickedWork.items.length > 1) out.push({ name: pickedWork.work.title, items: pickedWork.items, versions: true });
    return out;
  }

  async function fetchAll() {
    coming = true; failed = false; draw();
    try { pieces = await S.all(); } catch { failed = true; }
    coming = false;
    if (!shut) draw();
  }

  /** @param {string[]} to */
  function go(to, focus = '') { pickedWork = null; path = to; draw(focus); }

  /** @param {ScorePiece} it */
  async function open(it, choosingVersion = false) {
    if (busy) return;
    if (!choosingVersion && it.versions && it.versions.length > 1) {
      pickedWork = { work: it, items: it.versions };
      return draw('first');
    }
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
  const explore = h('div', { class: 'sc-explore', role: 'search', 'aria-label': msg('scores-filter-explore-scores') });
  const searchInput = h('input', {
    type: 'search',
    class: 'pl-in sc-search',
    'data-k': 'sc.search',
    value: filter.q,
    placeholder: msg('scores-filter-search-composer-work-instrument-key-meter'),
    'aria-label': msg('scores-filter-search-scores'),
    oninput: (/** @type {Event} */ ev) => {
      const tgt = ev.target;
      filter.q = tgt && typeof tgt === 'object' && 'value' in tgt ? String(tgt.value) : '';
      pickedWork = null;
      draw();
    },
  });
  const countLabel = h('span', { class: 'sc-count', role: 'status' });
  const clearHost = h('span', { class: 'sc-clear-host' });
  const clearBtn = h('button', {
    type: 'button',
    class: 'pl-b pl-q sc-clear',
    'data-k': 'sc.clear',
    onclick: () => {
      Object.assign(filter, { q: '', instrument: '', tag: '', level: '', meter: '' });
      pickedWork = null;
      fold(0);
      draw();
    },
  }, msg('scores-filter-clear'));
  const instRowEl = h('div', { class: 'sc-chips', role: 'group', 'aria-label': msg('scores-filter-instruments') });
  const attrRowEl = h('div', { class: 'sc-chips', role: 'group', 'aria-label': msg('scores-filter-tags-and-level') });
  const filters = h('div', { class: 'sc-filters' }, instRowEl, attrRowEl);
  explore.replaceChildren(h('div', { class: 'sc-explore-top' }, searchInput, countLabel, clearHost), filters);
  /** how much of the filters a scrolled list has folded away, and how high they are whole */
  let folded = 0, tall = 0;
  /** @param {number} to */
  function fold(to) {
    if (to === folded) return;
    if (!folded) tall = filters.clientHeight;
    folded = Math.max(0, Math.min(tall, to));
    filters.classList.toggle('shut', folded > 0 && folded >= tall);
    filters.style.maxHeight = folded ? tall - folded + 'px' : '';
  }
  /** The filters go with the first of the scrolling down, and come back at the top of the list. @type {WeakMap<Element, number>} */
  const stood = new WeakMap();
  box.addEventListener('scroll', e => {
    const list = e.target;
    if (!(list instanceof Element) || !list.classList.contains('sc-rows')) return;
    const at = Math.max(0, list.scrollTop), by = at - (stood.get(list) || 0);
    stood.set(list, at);
    if (!folded) tall = filters.clientHeight;
    fold(!at ? 0 : by > 0 ? folded + by : Math.min(folded, at));
  }, { capture: true, passive: true });
  const back = (/** @type {number} */ at) => {
    if (pickedWork && at > path.length) {
      const k = 's' + pickedWork.work.id;
      pickedWork = null;
      return draw(k);
    }
    go(path.slice(0, at - 1), 'f' + (at - 1) + (path[at - 1] || ''));
  };
  /** @param {ScoreFolder} it @param {number} at */
  const folderRow = (it, at) => h('button', { type: 'button', class: 'sc-row', 'data-k': 'f' + at + it.name,
    'aria-expanded': String(path[at] === it.name), 'aria-controls': path[at] === it.name ? 'sc-col-' + (at + 1) : null,
    onclick: () => go([...path.slice(0, at), it.name], 'first') },
    icon('folder', 21), h('b', null, said(it.name)), h('small', null, window.S88Units.number(it.count)), icon('right', 15));

  /** @param {ScorePiece} it @param {Level} level */
  function pieceRow(it, level) {
    const more = (it.subtitle || '').replace(/[[\]]/g, '');
    const versionNote = !level.versions && it.versions
      ? msg('scores-versions', { count: it.versions.length })
      : level.versions && it.arranger ? 'arr. ' + it.arranger : level.versions && it.edition ? it.edition : '';
    const facts = [more && !it.title.includes(more) ? more : '',
      it.instruments, / (major|minor)\b/i.test(it.title + ' ' + (it.subtitle || '')) ? '' : it.key, it.meter, versionNote];
    const name = level.versions ? (it.title + (it.level && it.level !== 'Standard' ? ' (' + it.level + ')' : ''))
      : level.set ? facts.shift() || it.catalogue || it.title : it.title;
    return h('button', { type: 'button', class: 'sc-row' + ([busy, on].includes(it.id) ? ' on' : ''), 'data-k': 's' + it.id,
      'aria-busy': String(busy === it.id), 'aria-current': on === it.id ? 'true' : null, onclick: () => open(it, !!level.versions) },
      icon('play', 18), h('b', null, name, h('span', null, facts.filter(Boolean).join(' · '))), h('small', null, length(it.seconds || 0)));
  }

  /** @param {Level} level @param {number} at @param {string} parent */
  function column(level, at, parent) {
    const rows = level.items.length ? level.items.map(it => ('items' in it ? folderRow(it, at) : pieceRow(it, level)))
      : [h('p', { class: 'sc-empty' }, msg('scores-filter-no-scores-match-these-tags'))];
    const name = at ? said(level.name) : level.name;
    const head = !at ? (path.length || pickedWork ? h('div', { class: 'sc-head' }) : '') : parent
      ? h('button', { type: 'button', class: 'sc-head', 'data-k': 'back', 'aria-label': msg('scores-back', { name: said(parent) }),
        onclick: () => back(at) }, icon('left', 18), h('b', null, name))
      : h('div', { class: 'sc-head' }, h('b', null, name));
    return h('section', { id: 'sc-col-' + at, 'data-at': at, 'data-name': JSON.stringify(path.slice(0, at)),
      'aria-label': level.name }, head, h('div', { class: 'sc-rows' }, ...rows));
  }

  function renderExplore() {
    const instCounts = new Map();
    const tagCounts = new Map();
    const levelCounts = new Map();
    for (const p of pieces) {
      for (const inst of splitList(p.instruments)) instCounts.set(inst, (instCounts.get(inst) || 0) + 1);
      for (const tg of splitList(p.tags)) tagCounts.set(tg, (tagCounts.get(tg) || 0) + 1);
      if (p.level) levelCounts.set(p.level, (levelCounts.get(p.level) || 0) + 1);
    }
    const topInst = [...instCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8).map(([n]) => n);
    const wantedTags = ['renaissance', 'baroque', 'classical', 'romantic', 'folk', 'hymn', 'carol', 'dance', 'ragtime', 'major', 'minor', 'modal']
      .filter(t => tagCounts.has(t));
    /** @param {'instrument' | 'tag' | 'level' | 'meter'} group @param {string} val @param {string} text @param {boolean} active */
    const chip = (group, val, text, active) => h('button', {
      type: 'button',
      class: 'sc-chip' + (active ? ' on' : ''),
      'data-k': 'sc.tag.' + group + '.' + val,
      'aria-pressed': String(active),
      onclick: () => {
        filter[group] = active ? '' : val;
        pickedWork = null;
        draw();
      },
    }, text);

    if ('value' in searchInput && searchInput.value !== filter.q) searchInput.value = filter.q;
    countLabel.textContent = [msg('scores-works', { count: window.S88Units.number(visiblePieces().length) }), coming ? msg('scores-looking') : failed ? msg('scores-failed') : ''].filter(Boolean).join(' · ');
    clearHost.replaceChildren(...(failed ? [h('button', { type: 'button', class: 'pl-b sc-clear', 'data-k': 'retry', onclick: fetchAll }, msg('scores-again'))] : []), ...(hasActiveFilter() ? [clearBtn] : []));

    instRowEl.hidden = !topInst.length;
    instRowEl.replaceChildren(...(topInst.length
      ? [h('span', { class: 'sc-chips-label' }, msg('scores-filter-instruments')), ...topInst.map(name => chip('instrument', name, name, filter.instrument === name))]
      : []));
    attrRowEl.replaceChildren(
      h('span', { class: 'sc-chips-label' }, msg('scores-filter-tags')),
      ...Object.entries({Beginner:msg('scores-beginner'), Easy:msg('scores-easy')})
        .filter(([lv]) => levelCounts.has(lv)).map(([lv,text]) => chip('level', lv, text, filter.level === lv)),
      ...wantedTags.slice(0, 8).map(tg => chip('tag', tg, (tg[0] || '').toUpperCase() + tg.slice(1), filter.tag === tg)),
      ...['4/4', '3/4', '2/4', '6/8'].map(m => chip('meter', m, m, filter.meter === m)));
  }

  const places = new Map();
  const capacity = () => Math.max(1, Math.floor((box.clientWidth + 12) / (COLUMN + 12)));
  function draw(focus = '') {
    renderExplore();
    const active = el.ownerDocument?.activeElement;
    if (!focus && active && active instanceof HTMLElement && box.contains(active)) focus = active.dataset.k || '';
    for (const s of box.querySelectorAll('section')) places.set(s.dataset.name, s.lastElementChild?.scrollTop);
    const all = levels(), from = Math.max(0, all.length - capacity());
    box.replaceChildren(...all.slice(from).map((level, i) => column(level, from + i, !i && from ? all[from - 1]?.name || '' : '')));
    for (const s of box.querySelectorAll('section')) if (s.lastElementChild) { s.lastElementChild.scrollTop = places.get(s.dataset.name) || 0; stood.set(s.lastElementChild, s.lastElementChild.scrollTop); }
    if (![...box.querySelectorAll('.sc-rows')].some(list => list.scrollTop > 0)) fold(0);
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
  el.replaceChildren(explore, box);
  void fetchAll();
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
      return go(to);
    },
  });
  return { paint() {}, keys, close: () => { shut = true; seen.disconnect(); } };
};
})();
