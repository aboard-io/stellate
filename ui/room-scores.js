// SPDX-License-Identifier: MIT
// SCORES: unified composer-folder & tag explorer for both built-in repertoire (offline) and PDMX (online).
// Deduplicates editions/arrangements into single work rows with an arrangement picker.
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
const isAnon = (/** @type {string} */ name) => !name || /^(anonymous|traditional|unknown(\s+composer)?)\b/i.test(name.trim());
const composerName = (/** @type {string | undefined} */ raw) => {
  const c = label(raw || '');
  return isAnon(c) ? '' : c;
};
const coreTitle = (/** @type {string} */ title) => label(title)
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/,\s*(easy|first version|simplified|simple arrangement)\b.*$/i, '')
  .replace(/\s*\([^)]*\)\s*/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();
const splitList = (/** @type {string | undefined} */ raw) => String(raw || '').split(',').map(s => s.trim()).filter(Boolean);

/** @typedef {{ name: string, count: number, pieces?: ScorePiece[] }} Folder
 * @typedef {{ name: string, items: (Folder | ScorePiece)[] | null, set?: boolean, versions?: boolean }} Level */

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

/** Collapse PDMX duplicate arrangements (by work ID) or built-in adaptation duplicates (by canonical composer+coreTitle)
 * so each work appears once with its versions attached for an optional arrangement picker.
 * @param {ScorePiece[]} pieces @param {boolean} [isBuiltIn] @returns {ScorePiece[]} */
function deduplicateWorks(pieces, isBuiltIn = false) {
  /** @type {Map<string, ScorePiece[]>} */
  const byWork = new Map();
  /** @type {ScorePiece[]} */
  const out = [];
  for (const p of pieces) {
    const wKey = p.work
      ? 'w:' + p.work
      : isBuiltIn
        ? 'b:' + composerName(p.composer).toLowerCase() + '|' + coreTitle(p.title || '')
        : '';
    if (!wKey) { out.push(p); continue; }
    let list = byWork.get(wKey);
    if (!list) { list = []; byWork.set(wKey, list); }
    list.push(p);
  }
  for (const list of byWork.values()) {
    if (list.length === 1 && list[0]) { out.push(list[0]); continue; }
    list.sort((a, b) => ((b.workBest ? 1 : 0) - (a.workBest ? 1 : 0))
      || ((a.edition ? 1 : 0) - (b.edition ? 1 : 0))
      || ((/\beasy\b/i.test(a.title) ? 1 : 0) - (/\beasy\b/i.test(b.title) ? 1 : 0))
      || ((b.workVersions || 0) - (a.workVersions || 0))
      || order.compare(a.title || '', b.title || ''));
    const first = list[0];
    if (!first) continue;
    const primary = { ...first, versions: list, workVersions: Math.max(first.workVersions || 0, list.length) };
    out.push(primary);
  }
  return out;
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
  return [...together(pieces, it => composerName(it.composer))]
    .sort(([a], [b]) => Number(!a) - Number(!b) || order.compare(surname(a), surname(b)) || order.compare(a,b))
    .map(([who, group]) => ({
      name: who || (group.every(x => !x.composer) ? msg('scores-unknown') : msg('scores-traditional')),
      count: group.length, pieces: group
    }));
}

/** @param {ScorePiece[]} pieces */
const numbered = pieces => [...pieces].sort((a, b) => order.compare(a.catalogue || '', b.catalogue || '')
  || (a.movement || 0) - (b.movement || 0) || order.compare(a.subtitle || '', b.subtitle || ''));

/** Match a score piece against active exploration filters.
 * @param {ScorePiece} it @param {{ q: string, instrument: string, tag: string, level: string, key: string, meter: string }} f */
function matchesFilter(it, f) {
  if (f.instrument) {
    const inst = String(it.instruments || '').toLowerCase();
    if (!inst.includes(f.instrument.toLowerCase())) return false;
  }
  if (f.level && String(it.level || '').toLowerCase() !== f.level.toLowerCase()) return false;
  if (f.key) {
    const k = String(it.key || '').toLowerCase();
    if (!k.includes(f.key.toLowerCase())) return false;
  }
  if (f.meter && String(it.meter || it.metre || '') !== f.meter) return false;
  if (f.tag) {
    const hay = [it.tags, it.genres, it.family, it.beginner, it.set].filter(Boolean).join(', ').toLowerCase();
    if (!hay.includes(f.tag.toLowerCase())) return false;
  }
  if (f.q) {
    const q = f.q.toLowerCase();
    const hay = [it.title, it.subtitle, it.composer, it.instruments, it.key, it.meter, it.tags, it.family, it.set, it.about].filter(Boolean).join(' ').toLowerCase();
    if (!q.split(/\s+/).every(w => hay.includes(w))) return false;
  }
  return true;
}

rooms.made.scores = async (el, g) => {
  await rooms.need('room-scores.css');
  await A.scores.check();
  if (el.isConnected === false) return;
  const builtInFn = A.scores.builtIn;
  const hasBuiltInApi = typeof builtInFn === 'function';
  /** @type {ScorePiece[]} */
  let builtInList = [];
  if (builtInFn) {
    try { builtInList = await builtInFn(); } catch { builtInList = []; }
    if (!el.isConnected) return;
  }
  const BUILTIN_SHELF = msg('scores-built-in');
  const builtInWorks = deduplicateWorks(builtInList.map(e => ({ ...e, shelf: BUILTIN_SHELF, builtIn: true })), true);
  const serverSummary = A.scores.summary();
  const serverShelves = (serverSummary?.shelves || []).filter(s => s.count);
  const kinds = hasBuiltInApi && builtInWorks.length
    ? [{ name: BUILTIN_SHELF, count: builtInWorks.length, works: builtInWorks.length, builtIn: true }, ...serverShelves]
    : serverShelves;

  const standaloneOffline = hasBuiltInApi && builtInWorks.length > 0 && !serverSummary;
  /** @type {string[]} */
  let path = standaloneOffline ? [BUILTIN_SHELF] : [];
  /** @type {ScorePiece[] | null} */
  let pieces = standaloneOffline ? builtInWorks : null;
  /** @type {ScorePiece[] | null} */
  let filteredRemote = null;
  let failed = false, busy = '', on = '', shut = false, turn = 0;
  /** @type {{ work: ScorePiece, items: ScorePiece[] } | null} */
  let pickedWork = null;

  const filter = { q: '', instrument: '', tag: '', level: '', key: '', meter: '' };
  const hasActiveFilter = () => !!(filter.q || filter.instrument || filter.tag || filter.level || filter.key || filter.meter);

  const visiblePieces = () => {
    // The server also searches fields such as catalogue and genres.
    if (filteredRemote) return filteredRemote;
    const src = pieces;
    if (!src) return null;
    if (!hasActiveFilter()) return src;
    return src.filter(it => (it.versions || [it]).some(version => matchesFilter(version, filter)));
  };

  // Keep a requested address while loading. Once we know the folders, retain
  // only the valid prefix and use the spelling on the shelf.
  function levels() {
    /** @type {Level[]} */
    const out = standaloneOffline ? [] : [{ name: msg('rooms-scores'), items: kinds }];
    const shelf = path[0];
    if (!shelf) return out;
    const shownPieces = visiblePieces();
    let items = shownPieces && kind(shelf, shownPieces);
    out.push({ name: shelf, items });
    if (!items) return out;
    const tail = [];
    for (const [i, want] of path.slice(1).entries()) {
      const composer = !i && !BY_NAME.has(shelf);
      /** @type {Folder | ScorePiece | undefined} */
      const found = items.find(it => 'name' in it && (composer ? it.name === want : titleKey(it.name) === titleKey(want)));
      if (!found || !('pieces' in found) || !found.pieces) break;
      items = composer ? sets(found.pieces) : numbered(found.pieces);
      out.push({ name: found.name, items, set: !composer });
      tail.push(found.name);
    }
    path = [shelf, ...tail];
    if (pickedWork && pickedWork.items.length > 1) {
      out.push({ name: pickedWork.work.title, items: pickedWork.items, versions: true });
    }
    return out;
  }

  let filterTurn = 0, more = false, loading = false, offset = 0, total = 0;
  function resetSearch() {
    ++filterTurn;
    filteredRemote = null;
    more = loading = false;
    total = offset = 0;
  }
  async function refreshFilteredRemote(append = false) {
    if (!append) resetSearch();
    const mine = filterTurn, shelf = path[0], find = A.scores.find;
    if (!shelf || shelf === BUILTIN_SHELF || !find || !hasActiveFilter() || loading) return;
    loading = true;
    try {
      const page = await find({ shelf, group: '1', ...filter, from: offset });
      if (shut || mine !== filterTurn) return;
      if (!page.items || (page.more && !page.items.length)) throw Error(msg('scores-failed'));
      offset += page.items.length;
      filteredRemote = deduplicateWorks([...(filteredRemote || []), ...page.items]);
      more = !!page.more;
      total = page.total ?? 0;
    } catch {
      if (!shut && mine === filterTurn && typeof g.say === 'function') g.say(msg('scores-failed'));
    } finally {
      if (mine === filterTurn) loading = false;
    }
  }

  /** @param {string[]} to */
  async function go(to, focus = '') {
    const mine = ++turn, shelf = to[0];
    if (shelf !== path[0]) {
      pieces = shelf === BUILTIN_SHELF ? builtInWorks : null;
      resetSearch();
      pickedWork = null;
    }
    path = to;
    failed = false;
    draw(focus);
    if (!shelf || pieces) return;
    try {
      if (typeof A.scores.find === 'function' && hasActiveFilter()) {
        await refreshFilteredRemote();
        if (shut || mine !== turn) return;
      }
      const got = await A.scores.shelf(shelf);
      if (shut || mine !== turn) return;
      pieces = deduplicateWorks(got, false);
    } catch { if (shut || mine !== turn) return; failed = true; }
    draw();
  }

  /** @param {ScorePiece} it */
  async function open(it, choosingVersion = false) {
    if (busy) return;
    // If this work has multiple arrangements and we are not already inside its arrangement picker, open the picker
    const versionCount = it.versions?.length || it.workVersions || 1;
    if (versionCount > 1 && !choosingVersion) {
      if (it.versions && it.versions.length > 1) {
        pickedWork = { work: it, items: it.versions };
        draw('first');
        return;
      }
      if (it.work && typeof A.scores.arrangements === 'function') {
        const mine = turn;
        busy = it.id; draw();
        try {
          const all = await A.scores.arrangements(it.work);
          if (!shut && mine === turn && all.length > 1) {
            pickedWork = { work: it, items: all };
            busy = '';
            draw('first');
            return;
          }
        } catch { /* Never open an edition when the picker failed. */ }
        busy = '';
        if (!shut && mine === turn) { if (typeof g.say === 'function') g.say(msg('scores-failed')); draw(); }
        return;
      }
    }
    busy = it.id; draw();
    try {
      const ok = it.builtIn && typeof A.scores.openBuiltIn === 'function'
        ? await A.scores.openBuiltIn(it)
        : await window.S88C.exec('scores.open', { id: it.id });
      if (ok !== false && !shut) {
        on = it.id;
        await window.S88C.exec('transport.from', { bar: 0 });
        if (!shut && typeof g.songChosen === 'function') g.songChosen();
      }
    } catch (e) { if (!shut && typeof g.say === 'function') g.say(e instanceof Error ? e.message : String(e)); }
    busy = '';
    if (!shut) draw();
  }

  const box = h('div', { class: 'sc-columns' });
  const explore = hasBuiltInApi ? h('div', { class: 'sc-explore', role: 'search', 'aria-label': msg('scores-filter-explore-scores') }) : null;
  const searchInput = explore ? h('input', {
    type: 'search',
    class: 'pl-in sc-search',
    'data-k': 'sc.search',
    value: filter.q,
    placeholder: msg('scores-filter-search-composer-work-instrument-key-meter'),
    'aria-label': msg('scores-filter-search-scores'),
    oninput: async (/** @type {Event} */ ev) => {
      const tgt = ev.target;
      filter.q = tgt && typeof tgt === 'object' && 'value' in tgt ? String(tgt.value) : '';
      pickedWork = null;
      await refreshFilteredRemote();
      draw();
    },
  }) : null;
  const countLabel = explore ? h('span', { class: 'sc-count', role: 'status' }) : null;
  const clearHost = explore ? h('span', { class: 'sc-clear-host' }) : null;
  const clearBtn = explore ? h('button', {
    type: 'button',
    class: 'pl-b pl-q sc-clear',
    'data-k': 'sc.clear',
    onclick: async () => {
      Object.assign(filter, { q: '', instrument: '', tag: '', level: '', key: '', meter: '' });
      resetSearch();
      pickedWork = null;
      draw();
    },
  }, msg('scores-filter-clear')) : null;
  const topRow = explore && searchInput && countLabel && clearHost
    ? h('div', { class: 'sc-explore-top' }, searchInput, countLabel, clearHost) : null;
  const instRowEl = explore ? h('div', { class: 'sc-chips', role: 'group', 'aria-label': msg('scores-filter-instruments') }) : null;
  const attrRowEl = explore ? h('div', { class: 'sc-chips', role: 'group', 'aria-label': msg('scores-filter-tags-and-level') }) : null;
  if (explore && topRow && instRowEl && attrRowEl) explore.replaceChildren(topRow, instRowEl, attrRowEl);
  const back = (/** @type {number} */ at) => {
    if (pickedWork && at >= path.length) {
      pickedWork = null;
      return draw('s' + (path[path.length - 1] || ''));
    }
    if (standaloneOffline && at <= 1) return;
    pickedWork = null;
    go(path.slice(0, at - 1), 'f' + (at - 1) + (path[at - 1] || ''));
  };
  /** @param {Folder} it @param {number} at */
  const folderRow = (it, at) => h('button', { type: 'button', class: 'sc-row', 'data-k': 'f' + at + it.name,
    'aria-expanded': String(path[at] === it.name), 'aria-controls': path[at] === it.name ? 'sc-col-' + (at + 1) : null,
    onclick: () => (pickedWork = null, go([...path.slice(0, at), it.name], 'first')) },
    icon('folder', 21), h('b', null, it.name), h('small', null, window.S88Units.number(it.count)), icon('right', 15));

  /** @param {ScorePiece} it @param {Level} level */
  function pieceRow(it, level) {
    const more = (it.subtitle || '').replace(/[[\]]/g, '');
    const versionNote = !level.versions && ((it.versions && it.versions.length > 1) || (it.workVersions && it.workVersions > 1))
      ? msg('scores-versions', {count:it.versions?.length || it.workVersions || 0})
      : level.versions && it.arranger ? 'arr. ' + it.arranger : level.versions && it.edition ? it.edition : '';
    const said = [more && !it.title.includes(more) ? more : '', BY_NAME.has(path[0] || '') ? it.composer : '',
      it.instruments, / (major|minor)\b/i.test(it.title + ' ' + (it.subtitle || '')) ? '' : it.key, it.meter, versionNote];
    const name = level.versions ? (it.title + (it.level && it.level !== 'Standard' ? ' (' + it.level + ')' : ''))
      : level.set ? said.shift() || it.catalogue || it.title : it.title;
    return h('button', { type: 'button', class: 'sc-row' + ([busy, on].includes(it.id) ? ' on' : ''), 'data-k': 's' + it.id,
      'aria-busy': String(busy === it.id), 'aria-current': on === it.id ? 'true' : null, onclick: () => open(it, !!level.versions) },
      icon('play', 18), h('b', null, name, h('span', null, said.filter(Boolean).join(' · '))), h('small', null, length(it.seconds || 0)));
  }

  /** @param {Level} level @param {number} at @param {string} parent */
  function column(level, at, parent) {
    const rows = failed && at ? [h('p', { role: 'alert' }, msg('scores-failed')),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'retry', onclick: () => go(path, 'first') }, msg('scores-again'))]
      : level.items ? (level.items.length ? level.items.map(it => ('id' in it ? pieceRow(it, level) : folderRow(it, at)))
        : [h('p', { class: 'sc-empty' }, msg('scores-filter-no-scores-match-these-tags'))])
        : [h('p', { role: 'status', tabindex: -1, 'data-k': 'loading' }, msg('scores-looking'))];
    const head = !at ? (path.length && !standaloneOffline ? h('div', { class: 'sc-head' }) : '') : parent
      ? h('button', { type: 'button', class: 'sc-head', 'data-k': 'back', 'aria-label': msg('scores-back', { name: parent }),
        onclick: () => back(at) }, icon('left', 18), h('b', null, level.name))
      : h('div', { class: 'sc-head' }, h('b', null, level.name));
    return h('section', { id: 'sc-col-' + at, 'data-at': at, 'data-name': JSON.stringify(path.slice(0, at)),
      'aria-label': level.name }, head, h('div', { class: 'sc-rows' }, ...rows));
  }

  function renderExplore() {
    if (!explore || !searchInput || !countLabel || !clearHost || !clearBtn || !instRowEl || !attrRowEl) return;
    const base = pieces || builtInWorks;
    const instCounts = new Map();
    const tagCounts = new Map();
    const levelCounts = new Map();
    for (const p of base) {
      for (const inst of splitList(p.instruments)) instCounts.set(inst, (instCounts.get(inst) || 0) + 1);
      for (const tg of splitList(p.tags)) tagCounts.set(tg, (tagCounts.get(tg) || 0) + 1);
      if (p.level) levelCounts.set(p.level, (levelCounts.get(p.level) || 0) + 1);
    }
    const topInst = [...instCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8).map(([n]) => n);
    const wantedTags = ['renaissance', 'baroque', 'classical', 'romantic', 'folk', 'hymn', 'carol', 'dance', 'ragtime', 'major', 'minor', 'modal']
      .filter(t => tagCounts.has(t));
    const shownCount = (visiblePieces() || base).length;
    /** @param {'q' | 'instrument' | 'tag' | 'level' | 'key' | 'meter'} group @param {string} val @param {string} text @param {boolean} active */
    const chip = (group, val, text, active) => h('button', {
      type: 'button',
      class: 'sc-chip' + (active ? ' on' : ''),
      'data-k': 'sc.tag.' + group + '.' + val,
      'aria-pressed': String(active),
      onclick: async () => {
        filter[group] = active ? '' : val;
        pickedWork = null;
        await refreshFilteredRemote();
        draw();
      },
    }, text);

    if ('value' in searchInput && searchInput.value !== filter.q) searchInput.value = filter.q;
    const number = window.S88Units.number;
    countLabel.textContent = total ? msg('scores-partial', {count:number(shownCount), total:number(total)}) : msg('scores-works', {count:number(shownCount)});
    const next = more && h('button', {
      type: 'button', class: 'pl-b sc-clear', 'data-k': 'sc.more',
      onclick: async () => {
        await refreshFilteredRemote(true);
        if (!shut) draw();
      },
    }, msg('scores-filter-show-more'));
    clearHost.replaceChildren(...(next ? [next] : []), ...(hasActiveFilter() ? [clearBtn] : []));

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
    if (!kinds.length) return box.replaceChildren(h('p', { role: 'alert' }, msg('scores-none')));
    renderExplore();
    const active = el.ownerDocument?.activeElement;
    if (!focus && active && active instanceof HTMLElement && box.contains(active)) focus = active.dataset.k || '';
    for (const s of box.querySelectorAll('section')) places.set(s.dataset.name, s.lastElementChild?.scrollTop);
    const all = levels(), from = Math.max(0, all.length - capacity()), baseAt = standaloneOffline ? 1 : 0;
    box.replaceChildren(...all.slice(from).map((level, i) => column(level, from + i + baseAt, !i && from ? all[from - 1]?.name || '' : '')));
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
  el.replaceChildren(...(explore ? [explore, box] : [box]));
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
      pickedWork = null;
      return go(kinds.some(s => s.name === to[0]) ? to : (standaloneOffline ? [BUILTIN_SHELF] : []));
    },
  });
  return { paint() {}, keys, close: () => { shut = true; seen.disconnect(); } };
};
})();
