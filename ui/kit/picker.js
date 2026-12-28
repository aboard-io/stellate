// CHOOSE ONE OF MANY: a genre, a preset, a sound, a script, an effect. Groups with their counts, a search, every item with
// its picture, and what the one in hand is before it is chosen. Fast with 1000: a picture is drawn when it is first seen.
//
//   p_kit("picker", "", {label: "Genre", source: "genres", value: g.genre, act: {do: "guide_pick_genre"}, key: "genre"})
//
// The spec (plain data, so SPL can write it):
//   label        what is being chosen, for the search and a screen reader: "Genre"
//   source       a named source of items (below); or
//   items        [{id, label, group, sub, line, words, art, facts, near}] in the spec itself
//   value        the id chosen now
//   act, key     the action run with the id chosen in act[key] ("value" if none is named)
//   placeholder  the search's; "Search 516" if none
//   any          the label of a button that chooses at random; none: no button
//   recent       a name to keep the last six chosen under; they come first
//   fold         "start" or "after": in a narrow place (under 560 px), only what is chosen and CHANGE, from the start, or
//                after a choice
//
// An item: id, label; group (the shelf it is on); sub (under its name in the list: short); line (one sentence, in hand);
// words (more to search by); first (a number: it is also in the shelf of good starting points, in this order);
// art (an icon of the library, "fx:ECHO", when the source draws nothing); facts [[name, value]]; near [ids like it].
//
// A source knows more than data can say. S88Kit.picker.source(name, {items, picture, big, facts, near, hear, stop, firstName})
//   items()          the items, or a promise of them
//   picture(item)    the small picture, SVG text        big(item)   the one in hand (the small one if there is none)
//   facts(item)      [[name, value]]                    near(item)  ids
//   hear(item, on)   play it; on(true) as it starts, on(false) as it ends          stop()
//   pick(item, same) called in place of `act`, also for the one already chosen (same)
//
// The keys. In the search: Down goes to the list, Enter chooses the first found, Escape empties it. In the list: the arrows,
// Home, End, Page Up and Page Down put another in hand; Enter or Space chooses it; a letter goes back to the search.
// A click puts one in hand and chooses it.
(function (root) {
'use strict';
const K = root.S88Kit, doc = root.document;
if (!K || !doc) return;
const { h } = K;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** letters and digits only: "HIP-HOP", "hip hop" and "hiphop" are one word, "Düsseldorf" is "dusseldorf" */
const flat = s => String(s == null ? '' : s).normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** @type {Map<string, any>} */ const sources = new Map();
let made = 0;

const recentKey = name => 's88.recent.' + name;
function recentOf(name) {
  if (!name) return [];
  try { const l = JSON.parse(root.localStorage.getItem(recentKey(name)) || '[]'); return Array.isArray(l) ? l.map(String) : []; } catch (_) { return []; }
}
function keepRecent(name, id) {
  if (!name) return;
  try { root.localStorage.setItem(recentKey(name), JSON.stringify([id, ...recentOf(name).filter(x => x !== id)].slice(0, 6))); } catch (_) { /* private window */ }
}

/** the items a search finds, best first: the name's start, its inside, then place, year, kin and the rest */
function find(items, text) {
  const words = String(text || '').trim().split(/\s+/).map(flat).filter(Boolean);
  if (!words.length) return items;
  const whole = words.join('');
  const out = [];
  for (const it of items) {
    if (it._n == null) { it._n = flat(it.label); it._w = [it.label, it.group, it.sub, it.line, it.words].flat().map(flat).join(' '); }
    let score = it._n === whole ? 0 : it._n.startsWith(whole) ? 1 : it._n.includes(whole) ? 2 : 3;
    if (score === 3 && !words.every(w => it._w.includes(w))) continue;
    out.push([score, it]);
  }
  return out.sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
/** shelves in the order they are first met: [[name, items]] */
function shelve(items) {
  const m = new Map();
  for (const it of items) { const g = it.group || ''; if (!m.has(g)) m.set(g, []); m.get(g).push(it); }
  return [...m];
}

function mount(el, spec, api) {
  const src = (spec.source && sources.get(spec.source)) || {};
  const s = el._pick = { spec, src, api, uid: 'pick' + (++made), items: [], by: new Map(), group: '*', q: '', hand: null, rows: [], folded: spec.fold === 'start', playing: false, seen: null };
  const label = spec.label || S88L10n.t('ui-picker-choose-label');
  el.classList.add('k-pick');

  s.search = h('input.p-field.k-pick-search', { type: 'search', 'aria-label': S88L10n.t('ui-picker-search-label-spoken', { label: String(label) }), autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search',
    oninput: () => { s.q = s.search.value; paint(s); s.list.scrollTop = 0; }, onkeydown: ev => searchKey(s, ev) });
  s.any = spec.any ? h('button.p-btn', { title: S88L10n.t('ui-picker-choose-one-at-random-title'), onclick: () => { const l = shown(s); if (l.length) choose(s, l[Math.floor(Math.random() * l.length)].id, true); } }, spec.any) : null;
  s.select = h('select.p-field.k-pick-select', { 'aria-label': S88L10n.t('ui-picker-group-spoken'), onchange: () => { s.group = s.select.value; paint(s); s.list.scrollTop = 0; } });
  s.groups = h('div.k-pick-groups.k-rove', { role: 'radiogroup', 'aria-label': S88L10n.t('ui-picker-group-spoken') });
  s.count = h('span.k-sr', { role: 'status' });
  s.list = h('div.k-pick-list', { role: 'listbox', tabindex: '0', 'aria-label': label, id: s.uid,
    onclick: ev => { const o = ev.target.closest('[role=option]'); if (o) { hold(s, Number(o.dataset.i), false); choose(s, s.rows[Number(o.dataset.i)].id); } },
    onkeydown: ev => listKey(s, ev) });
  s.pane = h('div.k-pick-hand', { role: 'group', 'aria-label': S88L10n.t('ui-picker-label-in-hand-spoken', { label: String(label) }) });
  s.now = h('div.k-pick-now');
  s.body = h('div.k-pick-body', null, h('div.k-pick-top', null, s.search, s.select, s.any), s.groups, s.list, s.pane, s.count);
  el.append(s.now, s.body);
  s.eye = 'IntersectionObserver' in root ? new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { s.eye.unobserve(e.target); draw(s, e.target); } }, { root: s.list, rootMargin: '240px 0px' }) : null;

  const have = src.items ? src.items() : spec.items || [];
  if (have && have.then) { s.list.append(h('p.k-pick-none', null, 'Loading')); have.then(l => fill(s, l), () => { s.list.replaceChildren(h('p.k-pick-none', { role: 'alert' }, S88L10n.t('ui-picker-the-list-did-not-load-check-notice'))); }); }
  else fill(s, have);
}

function fill(s, items) {
  s.items = items || [];
  s.by = new Map(s.items.map(i => [String(i.id), i]));
  s.hand = s.by.get(String(s.spec.value)) || null;
  s.search.placeholder = s.spec.placeholder || S88L10n.t('ui-picker-search-length-placeholder', { length: String(s.items.length) });
  paint(s);
  reveal(s, 'center');
}

const shown = s => { const l = find(s.items, s.q); return s.group === '*' ? l : l.filter(i => (i.group || '') === s.group); };

/** the groups, the list, the one in hand: after a search, another group, or a choice while folded */
function paint(s) {
  const found = find(s.items, s.q), shelves = shelve(found), all = shelve(s.items);
  if (s.group !== '*' && !all.some(([g]) => g === s.group)) s.group = '*';
  const groups = [['*', 'All', found.length], ...all.map(([g]) => [g, g || 'Other', (shelves.find(x => x[0] === g) || [0, []])[1].length])];
  s.groups.hidden = s.select.hidden = all.length < 2;
  s.groups.replaceChildren(...groups.map(([g, name, n]) => h('button.k-pick-group' + (g === s.group ? '.active' : ''), { role: 'radio', 'aria-checked': g === s.group ? 'true' : 'false', 'data-g': g, onclick: () => { // (a new row of buttons: the keyboard stays on the one pressed)
    s.group = g; paint(s); s.list.scrollTop = 0;
    const b = [...s.groups.children].find(x => x.dataset.g === g); if (b) b.focus({ preventScroll: true });
  } }, h('span', null, name), h('span.k-pick-n', null, String(n)))));
  K.rove(s.groups);
  s.select.replaceChildren(...groups.map(([g, name, n]) => h('option', { value: g, selected: g === s.group }, name + ' (' + n + ')')));

  // the shelves to draw: while nothing is searched for, what was chosen lately and good places to start come first
  let rows = s.group === '*' ? shelves : shelves.filter(([g]) => g === s.group);
  if (s.q) rows = [['', rows.flatMap(x => x[1])]];
  else if (s.group === '*') {
    const recent = recentOf(s.spec.recent).map(id => s.by.get(id)).filter(Boolean);
    const first = s.items.filter(i => i.first != null).sort((a, b) => a.first - b.first);
    rows = [...(recent.length ? [['Lately', recent]] : []), ...(first.length ? [[s.src.firstName || S88L10n.t('ui-picker-good-places-to-start-notice'), first]] : []), ...rows];
  }
  s.rows = [];
  if (s.eye) s.eye.disconnect();
  const value = String(s.spec.value);
  s.list.innerHTML = rows.filter(r => r[1].length).map(([name, list], gi) => {
    const cells = list.map(it => {
      const i = s.rows.push(it) - 1, on = String(it.id) === value;
      return '<div class="k-pick-opt" role="option" id="' + s.uid + '-' + i + '" data-i="' + i + '" aria-selected="' + on + '"><span class="k-pick-pic" aria-hidden="true"></span><span class="k-pick-name">' +
        esc(it.label) + '</span>' + (it.sub ? '<span class="k-pick-sub">' + esc(it.sub) + '</span>' : '') + '</div>';
    }).join('');
    const id = s.uid + '-g' + gi, named = name && (rows.length > 1 || !s.q);
    return '<div class="k-pick-shelf" role="group"' + (named ? ' aria-labelledby="' + id + '"' : ' aria-label="Found"') + '>' + (named ? '<div class="k-pick-shelf-name" id="' + id + '">' + esc(name) + '</div>' : '') + '<div class="k-pick-grid">' + cells + '</div></div>';
  }).join('');
  s.opts = [...s.list.querySelectorAll('.k-pick-opt')];
  for (const o of s.opts) if (s.eye) s.eye.observe(o); else draw(s, o);
  if (!s.rows.length) {
    s.list.append(h('div.k-pick-none', null, h('p', null, s.q ? S88L10n.t('ui-picker-nothing-found-for-q-label', { q: String(s.q) }) : S88L10n.t('ui-picker-nothing-here-yet-label')), s.q ? h('button.p-btn', { onclick: () => { clear(s); s.search.focus(); } }, S88L10n.t('ui-picker-show-all-notice')) : null));
  }
  s.count.textContent = s.q ? S88L10n.t('ui-picker-length-found-textContent', { length: String(s.rows.length) }) : '';
  s.at = -1;
  const at = s.q ? 0 : s.rows.indexOf(s.hand);
  if (s.rows.length) hold(s, Math.max(0, at), false);
  hand(s);
  now(s);
}

function clear(s) { s.q = s.search.value = ''; s.group = '*'; paint(s); }

function draw(s, o) {
  const it = s.rows[Number(o.dataset.i)], box = o.firstChild;
  if (!it || !box || box.firstChild) return;
  box.innerHTML = art(s, it, false);
}
function art(s, it, big) {
  try {
    if (big && s.src.big) return s.src.big(it);
    if (s.src.picture) return s.src.picture(it);
  } catch (e) { root.S88Faults.error('the picture of ' + it.id, e); }
  const I = root.S88Icons;
  return it.art && I ? I.svg(it.art, big ? 48 : 24) : '';
}

/** put row i in hand: marked in the list, told in the pane, not yet chosen */
function hold(s, i, show) {
  const was = s.opts[s.at], o = s.opts[i];
  if (was) was.classList.remove('in-hand');
  s.at = i; s.hand = s.rows[i] || s.hand;
  if (o) { o.classList.add('in-hand'); s.list.setAttribute('aria-activedescendant', o.id); if (show) o.scrollIntoView({ block: 'nearest' }); }
  hand(s);
}
function reveal(s, block) {
  const o = s.opts && s.opts[s.at];
  if (!o || !s.at || !s.list.clientHeight) return;
  const a = o.getBoundingClientRect(), b = s.list.getBoundingClientRect();
  s.list.scrollTop += a.top - b.top - (block === 'center' ? (b.height - a.height) / 2 : 40); // (the list alone moves, not the page)
}

function choose(s, id, show) {
  const it = s.by.get(String(id));
  if (!it) return;
  if (s.src.stop) s.src.stop();
  const same = String(s.spec.value) === String(id);
  keepRecent(s.spec.recent, String(id));
  s.hand = it; mark(s, id);
  if (show) { let i = s.rows.indexOf(it); if (i < 0) { s.q = s.search.value = ''; s.group = '*'; paint(s); i = s.rows.indexOf(it); } hold(s, i, true); }
  if (s.spec.fold && el(s).clientWidth < 560) fold(s, true);
  if (s.src.pick) { K.announce(it.label + ' chosen'); s.src.pick(it, same); return; }
  if (!same) { K.announce(it.label + ' chosen'); s.api.act({ ...(s.spec.act || {}), [s.spec.key || 'value']: it.id }); }
}
const el = s => s.list.closest('.k-pick');
function mark(s, id) {
  s.spec = { ...s.spec, value: id };
  for (const o of s.opts || []) { const on = String(s.rows[Number(o.dataset.i)].id) === String(id); if ((o.getAttribute('aria-selected') === 'true') !== on) o.setAttribute('aria-selected', String(on)); }
  hand(s); now(s);
}

/** the pane: the one in hand, its picture, what it is, what is near it */
function hand(s) {
  const it = s.hand, chosen = it && String(it.id) === String(s.spec.value);
  const key = it ? it.id + '|' + chosen + '|' + s.playing : '';
  if (s.paneKey === key) return;
  s.paneKey = key;
  if (!it) { s.pane.replaceChildren(); return; }
  const hadFocus = s.pane.contains(doc.activeElement) ? doc.activeElement.dataset.pick : null;
  const facts = (s.src.facts ? s.src.facts(it) : it.facts) || [], near = ((s.src.near ? s.src.near(it) : it.near) || []).filter(id => s.by.has(String(id))).slice(0, 5);
  s.pane.replaceChildren(...[
    h('div.k-pick-big', { 'aria-hidden': 'true', html: art(s, it, true) }), h('div.k-pick-tiny', { 'aria-hidden': 'true', html: art(s, it, false) }), // (a phone shows the small one)
    h('div.k-pick-say', null,
      h('div.k-pick-title', null, h('strong', null, it.label), chosen ? h('span.k-pick-chosen', null, 'Chosen') : null),
      it.line ? h('p.k-pick-line', null, it.line) : null),
    h('div.k-pick-do', null,
      chosen ? null : h('button.p-btn.active', { 'data-pick': 'use', onclick: () => choose(s, it.id) }, 'Choose'),
      s.src.hear ? h('button.p-btn', { 'data-pick': 'hear', 'aria-pressed': s.playing ? 'true' : 'false', title: s.playing ? S88L10n.t('ui-picker-stop-title') : S88L10n.t('ui-picker-a-short-sketch-of-it-one-title'),
        onclick: () => { if (s.playing) s.src.stop(); else s.src.hear(it, on => { s.playing = on; hand(s); }); } }, s.playing ? 'Stop' : S88L10n.t('ui-picker-hear-a-bar-notice')) : null),
    facts.length ? h('dl.k-pick-facts', null, facts.map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))) : null,
    near.length ? h('div.k-pick-near', null, h('span.k-pick-near-lbl', null, 'Near it'), near.map(id => { const n = s.by.get(String(id));
      return h('button.k-pick-link', { onclick: () => { let i = s.rows.indexOf(n); if (i < 0) { clear(s); i = s.rows.indexOf(n); } hold(s, s.rows.lastIndexOf(n), true); s.list.focus({ preventScroll: true }); } }, n.label); })) : null].filter(Boolean));
  if (hadFocus) { const b = s.pane.querySelector('[data-pick=' + hadFocus + ']') || s.pane.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
}

/** folded: what is chosen, and CHANGE */
function now(s) {
  const it = s.by.get(String(s.spec.value)), host = el(s);
  host.classList.toggle('is-folded', !!(s.folded && it));
  if (!s.spec.fold) return;
  s.now.replaceChildren(...(it ? [h('span.k-pick-pic', { 'aria-hidden': 'true', html: art(s, it, false) }),
    h('span.k-pick-say', null, h('strong', null, it.label), h('span.k-pick-sub', null, it.line || it.sub || '')),
    h('button.p-btn', { 'aria-label': S88L10n.t('ui-picker-change-value-spoken', { value: String(String(s.spec.label || '').toLowerCase()) }), onclick: () => { fold(s, false); paint(s); reveal(s, 'center'); if (!root.matchMedia('(pointer: coarse)').matches) s.search.focus(); else s.list.focus({ preventScroll: true }); } }, 'Change')] : []));
}
function fold(s, on) { s.folded = on; now(s); if (on) { const b = s.now.querySelector('button'); if (b) b.focus({ preventScroll: true }); } }

function searchKey(s, ev) {
  if (ev.key === 'ArrowDown') { ev.preventDefault(); s.list.focus(); if (s.rows.length) hold(s, Math.max(0, s.at), true); }
  else if (ev.key === 'Enter') { ev.preventDefault(); if (s.rows[s.at]) choose(s, s.rows[s.at].id); }
  else if (ev.key === 'Escape' && s.q) { ev.preventDefault(); clear(s); }
  else if (ev.key === 'Escape') return; // (nothing to empty: the window closes)
  ev.stopPropagation();
}
function listKey(s, ev) {
  if (ev.metaKey || ev.ctrlKey || ev.altKey || !s.rows.length) return;
  const at = s.at, n = s.rows.length;
  let to = null;
  if (ev.key === 'ArrowRight') to = at + 1;
  else if (ev.key === 'ArrowLeft') to = at - 1;
  else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') to = line(s, ev.key === 'ArrowDown' ? 1 : -1, 1);
  else if (ev.key === 'PageDown' || ev.key === 'PageUp') to = line(s, ev.key === 'PageDown' ? 1 : -1, Math.max(1, Math.floor(s.list.clientHeight / s.opts[0].offsetHeight) - 1));
  else if (ev.key === 'Home') to = 0;
  else if (ev.key === 'End') to = n - 1;
  else if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) choose(s, s.rows[at].id); return; }
  else if (ev.key.length === 1) { ev.stopPropagation(); s.search.focus(); return; } // (the letter lands in the search)
  if (to == null) return;
  ev.preventDefault(); ev.stopPropagation();
  hold(s, Math.max(0, Math.min(n - 1, to)), true);
}
/** the row `count` lines up or down from the one in hand, nearest under it: shelves have their own grids */
function line(s, dir, count) {
  const x = s.opts[s.at].offsetLeft;
  let i = s.at, y = s.opts[i].offsetTop;
  for (let k = 0; k < count; k++) {
    let j = i; while (s.opts[j] && s.opts[j].offsetTop === y) j += dir;
    if (!s.opts[j]) return dir > 0 ? s.opts.length - 1 : 0;
    y = s.opts[j].offsetTop;
    let best = j; for (let m = j; s.opts[m] && s.opts[m].offsetTop === y; m += dir) if (Math.abs(s.opts[m].offsetLeft - x) < Math.abs(s.opts[best].offsetLeft - x)) best = m;
    i = best;
  }
  return i;
}

function update(host, spec) {
  const s = host._pick, was = s.spec;
  s.spec = spec;
  if (!spec.source && JSON.stringify(was.items) !== JSON.stringify(spec.items)) { fill(s, spec.items || []); return; }
  if (String(was.value) !== String(spec.value)) { const it = s.by.get(String(spec.value)); if (it) { s.hand = it; mark(s, spec.value); const i = s.rows.indexOf(it); if (i >= 0) { hold(s, i, false); reveal(s, 'center'); } } }
}
function drop(host) { const s = host._pick; if (s) { if (s.eye) s.eye.disconnect(); if (s.playing && s.src.stop) s.src.stop(); } host.classList.remove('k-pick', 'is-folded'); }

K.define('picker', { mount, update, drop });
K.picker = { source: (name, def) => { sources.set(name, def); }, find, shelve };
})(typeof window !== 'undefined' ? window : globalThis);
