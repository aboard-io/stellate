// SPDX-License-Identifier: MIT
// SCORES, as a room: the server's library of printed music (ui/os/app/scores.js), found by words or by playing a few notes of the
// tune. With nothing asked it shows the shelves; on a shelf, its composers
// and its pieces. A piece that is there many times is one line, and its versions open under it. A press on a piece opens it as the song and plays it; one undo has the old song
// back. Where one is (words, composer, tune, shelf) is in the address. Fills S88Rooms.made.scores.
(function () {
'use strict';
const msg = window.S88L10n.t, { h, icon } = window.S88Plain, A = window.S88App, M = window.S88, KB = window.S88Keybed;
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const LOW = 60, MOST = 16, ENOUGH = 4;
const noteOf = n => NAMES[n % 12] + (Math.floor(n / 12) - 1);
const length = s => Math.floor(s / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');

window.S88Rooms.made.scores = async (el, g) => {
  await window.S88Rooms.need('room-scores.css');
  await A.scores.check();
  const ask = { q: '', shelf: '', composer: '', tune: [] };
  let cursor = '';
  let turn = 0, timer = 0, items = [], more = false, failed = false, busy = '', on = '', shut = false;
  let everybody = null, apart = {}, shown = 12; // (who is on the shelf; the works whose versions are laid out; how many of the people)
  const asked = () => !!(ask.q.trim() || ask.shelf || ask.composer || ask.tune.length >= ENOUGH);

  // ---- asking. An answer that comes after a later question is dropped
  async function find(from = 0) {
    clearTimeout(timer);
    const mine = ++turn;
    if (!from) {
      cursor = ''; items = []; more = false; apart = {};
      if (everybody?.shelf !== ask.shelf) {
        everybody = null; shown = 12;
        if (ask.shelf) persons(0);
      }
    }
    failed = false;
    if (!asked()) return draw();
    try {
      const withTune = ask.tune.length >= ENOUGH;
      const r = await A.scores.search({
        q: ask.q, shelf: ask.shelf, composer: ask.composer, cursor, from: cursor ? 0 : from,
        sort: ask.composer && !ask.q.trim() && !withTune ? 'catalogue' : '',
        tune: withTune ? ask.tune.map(noteOf).join(' ') : '',
      });
      if (mine !== turn || shut) return;
      cursor = r.next || '';
      items = from ? items.concat(r.items) : r.items;
      more = !!r.more && r.items.length > 0;
    } catch { if (mine !== turn || shut) return; failed = true; }
    draw();
  }
  async function persons(from) {
    const shelf = ask.shelf;
    try {
      const r = await A.scores.people(shelf, from);
      if (shut || ask.shelf !== shelf) return;
      everybody = { shelf, more: r.more, items: from ? everybody.items.concat(r.items) : r.items };
      draw();
    } catch { /* the pieces are there without them */ }
  }
  const soon = () => { clearTimeout(timer); ++turn; timer = setTimeout(() => find(), 220); };

  async function open(it) {
    if (busy) return;
    busy = it.id; draw();
    try { if (await window.S88C.exec('scores.open', { id: it.id }) !== false) { on = it.id; if (!shut) await window.S88C.exec('transport.from', { bar: 0 }); } }
    catch (e) { g.say(String(e.message || e)); }
    busy = '';
    if (!shut) draw();
  }

  // ---- what is asked
  const words = h('input', { type: 'search', class: 'pl-in', 'data-k': 'words', enterkeyhint: 'search', autocomplete: 'off', spellcheck: 'false',
    placeholder: msg('scores-words'), 'aria-label': msg('scores-words'), oninput: () => { ask.q = words.value; soon(); },
    onkeydown: e => { e.stopPropagation(); if (e.key === 'Enter') find(); if (e.key === 'Escape') words.blur(); } });
  const who = h('div', { class: 'sc-who' });
  const line = h('div', { class: 'sc-tune', 'aria-live': 'polite' });
  const keys = h('div', { class: 'sc-keys', role: 'group', 'aria-label': msg('scores-tune') });
  function press(n) {
    const t = Math.min(g.U.t | 0, M.song.tracks.length - 1), sounds = [0, 2].includes(M.song.tracks[t]?.mode | 0);
    if (sounds) { M.start(); M.noteOn(t, n, 96); setTimeout(() => M.noteOff(t, n), 320); }
    if (ask.tune.length < MOST) ask.tune.push(n);
    tune(); soon();
  }
  function board() {
    const wide = el.clientWidth > 620, { keys: laid } = KB.lay(LOW, LOW + (wide ? 24 : 12));
    keys.replaceChildren(...laid.map(({ n, black, x, w }) => h('button', { type: 'button', class: black ? 'dark' : '', 'data-k': 'key' + n, 'aria-label': noteOf(n),
      style: `inset-inline-start:${x * 100}%;width:${w * 100}%${black ? `;height:${KB.LONG * 100}%` : ''}`, onclick: () => press(n) })));
  }
  function tune() {
    line.replaceChildren(...(ask.tune.length ? [h('b', null, ask.tune.map(noteOf).join(' ')),
      h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'back', onclick: () => { ask.tune.pop(); tune(); find(); } }, msg('scores-last')),
      h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'clear', onclick: () => { ask.tune = []; tune(); find(); } }, msg('scores-clear'))]
      : [h('span', null, msg('scores-tune'))]));
  }
  const by = name => { ask.composer = name; find(); el.scrollTop = 0; };
  const at = shelf => { Object.assign(ask, { shelf, composer: '' }); find(); el.scrollTop = 0; };

  // ---- what there is: the shelves; on one, who is on it and its pieces; of a composer, everything in the order of its numbers
  const list = h('div', { class: 'sc-list' });
  const under = (it, inside) => [
    it.alias, inside || ask.composer ? '' : it.composer,
    !inside && it.catalogue && !it.title.includes(it.catalogue) ? it.catalogue : '',
    it.arranger, it.instruments, it.level, it.key,
  ].filter(Boolean).join(' · ');
  function movementName(it) {
    if (!it.movement && it.title === it.parentTitle && it.sequence)
      return [it.metre, window.S88Units.number(it.bars)].filter(Boolean).join(' · ');
    const name = it.title !== it.parentTitle ? it.title : it.catalogue;
    return [it.movement || '', name].filter(Boolean).join(' · ') || it.title;
  }
  const piece = (it, inside, child = false) => h('div', { class: 'sc-row' + (inside || child ? ' in' : '') },
    h('button', { type: 'button', class: 'sc-piece' + ([busy, on].includes(it.id) ? ' on' : ''), 'data-k': 's' + it.id, 'aria-busy': String(busy === it.id), onclick: () => open(it) },
      h('span', { class: 'sc-go', 'aria-hidden': 'true' }, icon('play', 18)),
      h('span', { class: 'sc-name' }, h('b', null, child ? movementName(it) : it.title),
        h('span', null, under(it, inside || child))),
      h('span', { class: 'sc-long' }, length(it.seconds))),
    !inside && it.versions > 1 && h('button', { type: 'button', class: 'sc-more-of', 'data-k': 'v' + it.id, 'aria-expanded': String(!!apart[it.work]), 'aria-label': msg('scores-versions', { count: it.versions, name: it.title }),
      onclick: () => versions(it) }, icon('copy', 16), window.S88Units.number(it.versions)));
  function workRows(it, child = false) {
    return [piece(it, false, child), ...(apart[it.work] || []).map(x => piece(x, true))];
  }
  function results() {
    const drawn = new Set(), rows = [];
    for (const it of items) {
      if (!it.parent) { rows.push(...workRows(it)); continue; }
      if (drawn.has(it.parent)) continue;
      drawn.add(it.parent);
      const expanded = apart[it.parent];
      rows.push(h('div', { class: 'sc-row' }, h('button', { type: 'button', class: 'sc-piece',
        'aria-expanded': String(!!expanded), 'data-k': it.parent, onclick: () => versions({ work: it.parent }, true) },
        icon('copy', 16), h('span', { class: 'sc-name' }, h('b', null, it.parentTitle),
          !ask.composer && h('span', null, it.composer)))));
      if (expanded) for (const child of expanded) rows.push(...workRows(child, true));
    }
    return rows;
  }
  async function versions(it, parent = false) {
    if (apart[it.work]) { delete apart[it.work]; return draw(); }
    const mine = turn;
    const filters = { work: it.work, q: ask.q, composer: ask.composer, shelf: ask.shelf,
      tune: ask.tune.length >= ENOUGH ? ask.tune.map(noteOf).join(' ') : '' };
    try {
      const versions = [];
      for (;;) {
        const r = await A.scores.search({ ...filters, from: versions.length });
        if (shut || mine !== turn) return;
        versions.push(...r.items);
        if (!r.more || !r.items.length) break;
      }
      apart[it.work] = parent ? versions.sort((a,b) => a.sequence - b.sequence || b.bars - a.bars)
        : versions.filter(x => x.id !== it.id);
      draw();
    }
    catch { g.say(msg('scores-failed')); }
  }
  const tile = (key, name, count, press) => h('button', { type: 'button', 'data-k': key, onclick: press }, h('b', null, name), h('span', null, window.S88Units.number(count)));
  const crumb = (key, name, press) => h('button', { type: 'button', class: 'pl-b', 'data-k': key, 'aria-label': msg('scores-everybody', { name }), onclick: press }, name, icon('close', 14));
  function draw() {
    who.replaceChildren(...[ask.shelf && crumb('shelf', ask.shelf, () => at('')), ask.composer && crumb('who', ask.composer, () => by(''))].filter(Boolean));
    const info = A.scores.summary();
    if (!info) return list.replaceChildren(h('p', { role: 'alert' }, msg('scores-none')));
    if (failed) return list.replaceChildren(h('p', { role: 'alert' }, msg('scores-failed')), h('button', { type: 'button', class: 'pl-b', onclick: () => find() }, msg('scores-again')));
    if (!asked()) return list.replaceChildren(h('div', { class: 'sc-shelves' }, (info.shelves || []).filter(s => s.works).map(s => tile('h' + s.name, s.name, s.works, () => at(s.name)))));
    const people = !ask.composer && !ask.q.trim() && !ask.tune.length ? everybody : null;
    list.replaceChildren(...(people?.items.length ? [h('div', { class: 'sc-people' }, people.items.slice(0, shown).map(c => tile('c' + c.name, c.name, c.works, () => by(c.name))),
      (people.more || people.items.length > shown) && h('button', { type: 'button', 'data-k': 'people', onclick: () => { shown += 38; if (people.items.length < shown && people.more) persons(people.items.length); else draw(); } }, h('b', null, msg('scores-more'))))] : []),
      ...results(),
      ...(more ? [h('button', { type: 'button', class: 'pl-b sc-more', 'data-k': 'more', onclick: () => find(items.length) }, msg('scores-more'))] : []));
    if (!items.length && !timer) list.append(h('p', null, msg('scores-empty')));
  }
  const top = h('div', { class: 'sc-ask' }, h('div', { class: 'rbar' }, window.S88Rooms.title(msg('rooms-scores')), words, who), line, keys);
  el.classList.add('sc');
  el.replaceChildren(top, list);
  board(); tune(); draw();
  const seen = new ResizeObserver(board); seen.observe(el);
  window.S88Rooms.stand({
    view: () => asked() ? encodeURIComponent([ask.q.trim(), ask.composer, ask.tune.join('.'), ask.shelf].join('~')) : '',
    go: view => {
      let v = ['', '', '', '']; try { v = decodeURIComponent(view).split('~'); } catch { /* a broken address says nothing */ }
      Object.assign(ask, { q: v[0] || '', composer: v[1] || '', shelf: v[3] || '', tune: (v[2] || '').split('.').map(Number).filter(n => n >= LOW && n <= LOW + 24).slice(0, MOST) });
      words.value = ask.q; tune(); find();
    }
  });
  return { paint() {}, close: () => { shut = true; clearTimeout(timer); seen.disconnect(); } };
};
})();
