// THE FINDER: the tree of ui/browse.js as a list beside the plane, which has the same tree laid out (ui/surface-map.js). A shelf,
// its families, their things; or whatever a few words find, by shelf. What is chosen stands at the foot, with what can be done
// with it, whether it was chosen here or on the plane. Defines S88Finder: a function of the page's helpers and what the page does.
(function () {
'use strict';
const P = window.S88Plain, { h, icon } = P;
window.S88Finder = (g, page) => {
const B = g.browse, Icons = window.S88Icons, pic = (e, size) => /^synth:/.test(e.icon || '') ? h('span', { class: 'ic' }, icon(e.icon, size + 2)) : h('span', { class: 'ic', html: (e.icon && Icons.svg(e.icon, size)) || '' });
let q = '', at = '', e = null, shut = true, more = '';
const field = h('input', { class: 'pl-in', type: 'search', 'aria-label': 'Find', placeholder: 'Find anything', spellcheck: 'false' }), way = h('nav', { class: 'way', 'aria-label': 'Shelf' }), list = h('div', { class: 'list' }), hand = h('section', { class: 'hand', 'aria-label': 'Chosen' });
const el = h('aside', { class: 'finder', 'aria-label': 'Library' }, h('div', { class: 'top' }, field, h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': 'Close the library', onclick: () => close() }, icon('close', 16))), way, list);
const row = (x, note) => h('button', { type: 'button', class: 'row' + (e && e.id === x.id ? ' on' : '') + (B.on === x.id ? ' playing' : ''), 'data-id': x.id, 'aria-pressed': String(!!e && e.id === x.id), onclick: () => pick(x), ondblclick: () => act(x) }, pic(x, 18), h('span', null, x.name), note !== '' && h('small', null, note || x.says));
const shelfOf = id => B.shelves.find(s => s.id === id), famOf = id => B.family(id);
function paint(top) {
  if (shut) return; const s = shelfOf(at.split('.')[0]), f = at.includes('.') && famOf(at), was = list.scrollTop, had = document.activeElement && list.contains(document.activeElement) ? document.activeElement.dataset.id : null; let out = [];
  way.replaceChildren(...(at ? [h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => to('') }, 'Library'), h('i', null, '\u203a'), f ? h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => to(s.id) }, s.name) : h('b', null, s.name), ...(f ? [h('i', null, '\u203a'), h('b', null, f.name)] : [])] : []));
  if (q) { const hits = B.search(q), here = page.own(q), groups = [...(here.length ? [['In this song', here]] : []), ...B.shelves.filter(x => x.id !== 'commands').map(x => [x.name, hits.filter(y => y.shelf === x.id), x.id]), ['Manual', page.chapters(q)], ['Commands', hits.filter(y => y.shelf === 'commands'), 'commands']].filter(x => x[1].length); if (s) { const i = groups.findIndex(x => x[2] === s.id); if (i > 0) groups.unshift(...groups.splice(i, 1)); } // (the shelf that is open comes first)
   
    g.found = new Set(hits.map(x => x.id)); for (const [name, l, id] of groups) { const n = groups.length === 1 || more === name ? 200 : 6; out.push(h('h3', null, name, h('small', null, l.length)), ...l.slice(0, n).map(x => row(x, id && x.family !== x.says ? x.family : x.says))); if (l.length > n) out.push(h('button', { type: 'button', class: 'more', onclick: () => { more = name; paint(); } }, 'All ' + l.length)); }
    if (!out.length) out = [h('p', { class: 'none' }, 'Nothing is called that.')]; }
  else { g.found = null; if (f) out = f.items.map(x => row(x)); else if (s) out = s.families.map(x => h('button', { type: 'button', class: 'row fam', 'data-id': x.id, onclick: () => to(x.id) }, pic(x.items[0], 18), h('span', null, x.name), h('small', null, x.items.length)));
    else out = B.shelves.map(x => h('button', { type: 'button', class: 'row shelf', 'data-id': x.id, onclick: () => to(x.id) }, pic(x, 22), h('span', null, h('b', null, x.name), h('em', null, x.about)), h('small', null, x.n))).concat(h('button', { type: 'button', class: 'row shelf', onclick: () => page.fly('manual') }, pic({ icon: 'studyCode' }, 22), h('span', null, h('b', null, 'Manual'), h('em', null, 'Every chapter')), h('small', null, page.chapters('').length || ''))); }
  list.replaceChildren(...out); list.scrollTop = top ? 0 : was; if (had) { const b = list.querySelector('[data-id="' + CSS.escape(had) + '"]'); if (b) b.focus({ preventScroll: true }); } page.dirty();
}
function to(id, still) { at = id; q = field.value = ''; more = ''; paint(true); if (!still) page.look(id); }
/** chosen: it is at the foot, and heard if it can be */
function pick(x, quiet) { if (x.go) return x.go(); e = x; g.shown = x.id; if (!quiet && x.hear && B.on !== x.id) B.hear(x); page.chosen(x, quiet); paint(); paintHand(); }
const act = x => { if (x.go) return x.go(); if (x.open) return page.enter(x); if (x.use) return B.use(x, g.U.t); };
function paintHand() { if (!e || shut) { hand.replaceChildren(); hand.hidden = true; el.style.setProperty('--hand-h', '0px'); return; } hand.hidden = false; const on = B.on === e.id, t = g.track(), whole = e.shelf === 'songs' || e.shelf === 'genres' || e.shelf === 'commands';
  hand.replaceChildren(h('header', null, pic(e, 30), h('span', null, h('b', null, e.name), h('small', null, [page.shelf(e.shelf), e.family].filter(Boolean).join(', '))), h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': 'Put it away', onclick: () => put(null) }, icon('close', 15))), e.about && h('p', null, e.about),
    h('div', { class: 'acts' }, e.hear && h('button', { type: 'button', class: 'pl-b', 'data-k': 'hear', 'aria-pressed': String(on), onclick: () => B.hear(e) }, on ? h('i', { class: 'sq' }) : icon('audio', 17), on ? 'Stop' : 'Hear'), e.use && h('button', { type: 'button', class: 'pl-b go', 'data-k': 'use', onclick: () => B.use(e, g.U.t) }, whole ? e.verb : 'Use on ' + g.nice(t.name)), e.open && h('button', { type: 'button', class: 'pl-b' + (e.use ? '' : ' go'), 'data-k': 'open', onclick: () => page.enter(e) }, e.shelf === 'learn' ? 'Start' : 'Open'), e.shelf === 'genres' && h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'change', onclick: () => g.enter('room:compose?genre=' + e.src.raw.name) }, 'Change it first'), e.del && h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'del', title: 'Throw it away', 'aria-label': 'Throw ' + e.name + ' away', onclick: ev => window.S88Plain.menu(ev.currentTarget, [{ head: 'Throw ' + e.name + ' away for good?' }, { label: 'Throw it away', bad: true, go: async () => { const n = e.name; await B.remove(e); put(null); g.say(n + ' is gone'); } }], { label: 'Throw away' }) }, icon('bin', 16)), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'show', title: 'Where it stands on the plane', onclick: () => page.show(e) }, icon('search', 16), 'Show')));
  requestAnimationFrame(() => { if (!hand.hidden && hand.offsetHeight) el.style.setProperty('--hand-h', hand.offsetHeight + 22 + 'px'); }); }
const put = x => { e = x; g.shown = x ? x.id : ''; if (!x) B.stop(); paint(); paintHand(); page.dirty(); };
function open(id, words) { shut = false; document.body.classList.add('finding'); if (id != null) at = id; if (words != null) field.value = q = words; paint(true); paintHand(); field.focus({ preventScroll: true }); field.select(); page.dirty(); page.room(); }
function close() { shut = true; g.found = null; hand.hidden = true; el.style.setProperty('--hand-h', '0px'); document.body.classList.remove('finding'); page.dirty(); page.room(); if (el.contains(document.activeElement)) document.activeElement.blur(); }
let wait = 0; field.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => { q = field.value.trim(); more = ''; paint(true); }, 70); });
el.addEventListener('keydown', ev => { ev.stopPropagation(); const rows = [...list.querySelectorAll('.row')], i = rows.indexOf(document.activeElement);
  if (ev.key === 'Escape') { ev.preventDefault(); if (field.value) { field.value = q = ''; paint(true); field.focus(); } else if (at) { to(at.includes('.') ? at.split('.')[0] : ''); field.focus(); } else close(); }
  else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); const n = rows[ev.key === 'ArrowDown' ? i + 1 : i - 1]; if (n) { n.focus(); const x = B.get(n.dataset.id); if (x) pick(x); } else if (ev.key === 'ArrowUp') field.focus(); }
  else if (ev.key === 'Enter' && document.activeElement === field && rows[0]) { ev.preventDefault(); rows[0].focus(); rows[0].click(); }
  else if (ev.key === 'Enter' && i >= 0 && e && rows[i].dataset.id === e.id) { ev.preventDefault(); act(e); } });
return { el, hand, open, close, put, pick, to, paint: () => { paint(); paintHand(); }, get shut() { return shut; }, get at() { return at; }, get chosen() { return e; } };
};
})();
