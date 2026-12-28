// SPDX-License-Identifier: MIT
// SCORES, as a room: the server's library of printed music (ui/os/app/scores.js), found by words or by playing a few notes of the
// tune. With nothing asked it shows the composers. A press on a piece opens it as the song and plays it; one undo has the old song
// back. Where one is (?words, composer, tune) is in the address. Fills S88Rooms.made.scores.
(function () {
'use strict';
const msg = window.S88L10n.t, { h, icon } = window.S88Plain, A = window.S88App, M = window.S88, KB = window.S88Keybed;
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const LOW = 60, MOST = 16, ENOUGH = 4;
const noteOf = n => NAMES[n % 12] + (Math.floor(n / 12) - 1);
const order = new Intl.Collator('en', { sensitivity: 'base' }), surname = name => name.split(' ').at(-1) + ' ' + name;
const length = s => Math.floor(s / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');

window.S88Rooms.made.scores = async (el, g) => {
  await window.S88Rooms.need('room-scores.css');
  await A.scores.check();
  const ask = { q: '', composer: '', tune: [] };
  let turn = 0, timer = 0, items = [], more = false, failed = false, busy = '', on = '', shut = false;
  const asked = () => !!(ask.q.trim() || ask.composer || ask.tune.length >= ENOUGH);

  // ---- asking. An answer that comes after a later question is dropped
  async function find(from = 0) {
    clearTimeout(timer);
    const mine = ++turn;
    if (!from) { items = []; more = false; }
    failed = false;
    if (!asked()) return draw();
    try {
      const r = await A.scores.search({ q: ask.q, composer: ask.composer, from,
        ...(ask.tune.length >= ENOUGH ? { tune: ask.tune.map(noteOf).join(' ') } : {}) });
      if (mine !== turn || shut) return;
      items = from ? items.concat(r.items) : r.items;
      more = !!r.more && r.items.length > 0;
    } catch { if (mine !== turn || shut) return; failed = true; }
    draw();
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

  // ---- what there is
  const list = h('div', { class: 'sc-list' });
  const piece = it => h('button', { type: 'button', class: 'sc-piece' + ([busy, on].includes(it.id) ? ' on' : ''), 'data-k': 's' + it.id, 'aria-busy': String(busy === it.id), onclick: () => open(it) },
    h('span', { class: 'sc-go', 'aria-hidden': 'true' }, icon('play', 18)),
    h('span', { class: 'sc-name' }, h('b', null, it.title), h('span', null, [it.title.includes(it.subtitle) ? '' : it.subtitle, ask.composer ? '' : it.composer, it.instruments].filter(Boolean).join(' · '))),
    h('span', { class: 'sc-long' }, length(it.seconds)));
  function draw() {
    who.replaceChildren(...(ask.composer ? [h('button', { type: 'button', class: 'pl-b', 'data-k': 'who', 'aria-label': msg('scores-everybody', { name: ask.composer }), onclick: () => by('') }, ask.composer, icon('x', 14))] : []));
    const info = A.scores.summary();
    if (!info) return list.replaceChildren(h('p', { role: 'alert' }, msg('scores-none')));
    if (failed) return list.replaceChildren(h('p', { role: 'alert' }, msg('scores-failed')), h('button', { type: 'button', class: 'pl-b', onclick: () => find() }, msg('scores-again')));
    if (!asked()) return list.replaceChildren(h('div', { class: 'sc-people' }, [...info.composers].sort((a, b) => order.compare(surname(a.name), surname(b.name))).map(c =>
      h('button', { type: 'button', 'data-k': 'c' + c.name, onclick: () => by(c.name) }, h('b', null, c.name), h('span', null, window.S88Units.number(c.count))))));
    list.replaceChildren(...items.map(piece), ...(more ? [h('button', { type: 'button', class: 'pl-b sc-more', 'data-k': 'more', onclick: () => find(items.length) }, msg('scores-more'))] : []));
    if (!items.length && !timer) list.append(h('p', null, msg('scores-empty')));
  }
  const top = h('div', { class: 'sc-ask' }, h('div', { class: 'rbar' }, window.S88Rooms.title(msg('rooms-scores')), words, who), line, keys);
  el.classList.add('sc');
  el.replaceChildren(top, list);
  board(); tune(); draw();
  const seen = new ResizeObserver(board); seen.observe(el);
  window.S88Rooms.stand({
    view: () => asked() ? encodeURIComponent([ask.q.trim(), ask.composer, ask.tune.join('.')].join('~')) : '',
    go: view => {
      let v = ['', '', '']; try { v = decodeURIComponent(view).split('~'); } catch { /* a broken address says nothing */ }
      Object.assign(ask, { q: v[0] || '', composer: v[1] || '', tune: (v[2] || '').split('.').map(Number).filter(n => n >= LOW && n <= LOW + 24).slice(0, MOST) });
      words.value = ask.q; tune(); find();
    }
  });
  return { paint() {}, close: () => { shut = true; clearTimeout(timer); seen.disconnect(); } };
};
})();
