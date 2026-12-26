// The shelf of Stoats (docs/STOATS.md): the book of patterns as one looks through it. The families, one of them open, everything
// in one line from the easiest, what a search finds, and one pattern told about. It opens a pattern and changes nothing itself.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
// (each word by its whole id: docs/LANGUAGES.md)
const TIME = { slow: 'stoats-time-slow', walk: 'stoats-time-walk', dance: 'stoats-time-dance', fast: 'stoats-time-fast' };
const METRE = { four: 'stoats-metre-four', three: 'stoats-metre-three', six: 'stoats-metre-six', odd: 'stoats-metre-odd' };
const HARD = { 1: 'stoats-hard-1', 2: 'stoats-hard-2', 3: 'stoats-hard-3', 4: 'stoats-hard-4', 5: 'stoats-hard-5' };
const GRADE = { 1: 'stoats-grade-look', 2: 'stoats-grade-hints', 3: 'stoats-grade-ear' };

/** on: { cover(yes), open(id, track), grade(id), now(), tracks(), addDrums(), others(), shut(), retry() } */
function make(on) {
  const P = root.S88Plain, { h } = P; let book = null, where = { family: '', path: false, about: '' }, ask = { words: '', time: '', metre: '', level: 0 }, lost = false;
  const tick = size => h('span', { 'aria-hidden': 'true', class: 'st-tick', html: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13l5 6 11-14"></path></svg>` });
  const search = h('input', { type: 'search', class: 'st-find', 'data-k': 'find', autocomplete: 'off', oninput: () => { ask.words = search.value; draw(); } });
  const filters = h('div', { class: 'st-filters' }), body = h('div', { class: 'st-pages' }), top = h('div', { class: 'st-shelf-top' });
  const close = h('button', { type: 'button', class: 'pl-b', 'data-k': 'shut', title: msg('stoats-book-shut'), 'aria-label': msg('stoats-book-shut'), onclick: () => { shut(); on.shut(); } }, P.icon('close', 18));
  const own = h('button', { type: 'button', class: 'pl-b', 'data-k': 'own', onclick: () => { const l = on.tracks(); if (l.length === 1) on.open('own', l[0].t); else P.menu(own, l.length ? l.map(q => ({ label: q.name, go: () => on.open('own', q.t) })) : [{ label: msg('stoats-add-drums'), go: on.addDrums }], { label: msg('stoats-own') }); } }, msg('stoats-own'));
  const el = h('div', { class: 'st-shelf', role: 'dialog', 'aria-label': msg('stoats-book'), hidden: true }, top, body);
  el.addEventListener('keydown', e => { if (e.key !== 'Escape' || e.defaultPrevented) return; e.preventDefault(); e.stopPropagation(); if (where.about) go({ about: '' }); else if (search.value) { search.value = ask.words = ''; draw(); } else { shut(); on.shut(); } });

  const shut = () => { P.closeMenu(); el.hidden = true; on.cover(false); }, asking = () => !!(ask.words.trim() || ask.time || ask.metre || ask.level);
  const go = to => { const from = where.family; where = { ...where, ...to }; draw(); body.scrollTop = 0; (!where.family && from && body.querySelector(`[data-family="${from}"]`) || body.querySelector('[data-k=back], .st-onward, button'))?.focus({ preventScroll: !!where.family || !from }); }; // (what was pressed is gone: the keys go on from here)
  const got = list => list.filter(p => on.grade(p.id)).length, family = id => book.families.find(f => f.id === id);
  /** how hard: dots that are full or empty, so that it is not told by a colour */
  const hard = p => h('span', { class: 'st-hard', role: 'img', 'aria-label': msg('stoats-hard', { level: p.level }), title: msg('stoats-hard', { level: p.level }) }, [1, 2, 3, 4, 5].map(n => h('i', { class: n <= p.level ? 'on' : '' })));
  const mark = p => { const n = on.grade(p.id); return n ? h('span', { class: 'st-grade g' + n, title: msg(GRADE[n]) }, tick(16), h('small', null, msg(GRADE[n]))) : null; };
  const facts = p => [msg('stoats-bpm', { tempo: p.tempo }), p.metre !== '4/4' && p.metre, p.swing && msg('stoats-swung')].filter(Boolean).join(', ');
  const row = (p, more = '') => h('li', null, h('button', { type: 'button', class: 'st-one' + (on.now().level === p.id ? ' now' : ''), 'data-id': p.id, onclick: () => on.open(p.id) },
    h('b', null, p.name), h('span', { class: 'st-adds' }, more ? more + ': ' + p.adds : p.adds), h('span', { class: 'st-facts' }, facts(p)), hard(p), mark(p)));
  const list = (items, more) => h('ol', { class: 'st-list' }, items.map(p => row(p, more ? family(p.family).name : '')));
  const bar = (done, of) => h('span', { class: 'st-bar', role: 'img', 'aria-label': msg('stoats-book-done', { done, of }) }, h('i', { style: { width: 100 * done / of + '%' } }));

  function heads() {
    const pick = (id, label, now, items) => { const b = h('button', { type: 'button', class: 'pl-b st-pickone' + (ask[id] ? ' on' : ''), 'data-k': 'by-' + id, 'aria-haspopup': 'menu', onclick: () => P.menu(b, [{ label: msg('stoats-filter-any'), on: !ask[id], go: () => { ask[id] = id === 'level' ? 0 : ''; draw(); } }, ...items.map(([v, t]) => ({ label: t, on: ask[id] === v, go: () => { ask[id] = v; draw(); } }))], { label }) }, now || label, P.icon('down', 14)); return b; };
    filters.replaceChildren(pick('time', msg('stoats-filter-tempo'), ask.time && msg(TIME[ask.time]), Object.keys(TIME).map(k => [k, msg(TIME[k])])), pick('metre', msg('stoats-filter-metre'), ask.metre && msg(METRE[ask.metre]), Object.keys(METRE).map(k => [k, msg(METRE[k])])), pick('level', msg('stoats-filter-level'), ask.level && msg(HARD[ask.level]), Object.keys(HARD).map(k => [+k, msg(HARD[k])])),
      ...(asking() ? [h('button', { type: 'button', class: 'pl-b', 'data-k': 'clear', onclick: () => { ask = { words: '', time: '', metre: '', level: 0 }; search.value = ''; draw(); } }, msg('stoats-book-clear'))] : []));
    search.placeholder = msg('stoats-book-search', { count: book?.all.length || 0 }); search.setAttribute('aria-label', search.placeholder);
    if (!top.firstChild) top.append(h('div', { class: 'st-shelf-row' }, search, own, close), filters);
  }
  /** where to go on: what is open and not done, or the next on the path */
  function onward() { const p = book.path.find(q => !on.grade(q.id)); if (!p) return null; const n = got(book.all); return h('button', { type: 'button', class: 'st-onward', 'data-k': 'onward', onclick: () => on.open(p.id) }, h('small', null, msg(n ? 'stoats-book-on' : 'stoats-book-next')), h('b', null, p.name), h('span', null, p.adds), hard(p)); }
  function families() {
    const others = on.others();
    return [h('div', { class: 'st-first' }, onward(), h('button', { type: 'button', class: 'st-onward path', 'data-k': 'path', onclick: () => go({ path: true, family: '' }) }, h('small', null, msg('stoats-book-done', { done: got(book.all), of: book.all.length })), h('b', null, msg('stoats-book-path')), h('span', null, msg('stoats-book-path-about')), bar(got(book.all), book.all.length))),
      ...book.index.groups.map(g => h('section', { class: 'st-group' }, h('h2', null, g.name), h('div', { class: 'st-tiles' }, book.families.filter(f => f.group === g.id).map(f => h('button', { type: 'button', class: 'st-tile', 'data-family': f.id, onclick: () => go({ family: f.id, path: false }) }, h('b', null, f.name), h('span', null, f.about), h('small', null, msg('stoats-book-done', { done: got(f.patterns), of: f.patterns.length })), bar(got(f.patterns), f.patterns.length)))))),
      h('section', { class: 'st-group' }, h('h2', null, msg('stoats-mend')), h('p', null, msg('stoats-mend-about')), h('div', { class: 'st-mends' }, others.map(l => h('button', { type: 'button', class: 'pl-b', 'data-id': l.id, onclick: () => on.open(l.id) }, l.name, l.done && tick(14)))))];
  }
  const back = label => h('button', { type: 'button', class: 'pl-b st-back', 'data-k': 'back', onclick: () => go({ family: '', path: false, about: '' }) }, P.icon('back1', 16), label);
  function told(p) {
    const link = q => h('button', { type: 'button', class: 'pl-b', 'data-id': q.id, onclick: () => on.open(q.id) }, q.name), some = (title, l) => !l.length ? null : h('div', { class: 'st-links' }, h('h3', null, title), l.map(link)), f = family(p.family);
    return [h('div', { class: 'st-over' }, h('button', { type: 'button', class: 'pl-b st-back', 'data-k': 'back', onclick: () => go({ about: '', family: p.family }) }, P.icon('back1', 16), f.name)), h('article', { class: 'st-about' }, h('h2', null, p.name), h('p', { class: 'st-facts' }, facts(p), hard(p), mark(p)),
      h('h3', null, msg('stoats-about-first')), h('p', null, p.listen), h('h3', null, msg('stoats-about-why')), h('p', null, p.why), h('p', null, msg('stoats-learned', { adds: p.adds })), some(msg('stoats-about-from'), p.from.map(book.get)), some(msg('stoats-about-to'), p.to.map(book.get)), some(msg('stoats-about-like'), [book.like(p.id)].filter(Boolean)))];
  }
  function draw() {
    heads(); if (!book) { body.replaceChildren(h('p', { class: 'st-none' }, msg(lost ? 'stoats-book-lost' : 'stoats-book-wait')), ...(lost ? [h('button', { type: 'button', class: 'pl-b', 'data-k': 'retry', onclick: () => { lost = false; draw(); on.retry(); } }, msg('stoats-book-again'))] : [])); return; }
    let page; const about = where.about && book.get(where.about), f = where.family && family(where.family);
    if (asking()) { const found = book.find(ask); page = [h('p', { class: 'st-none', role: 'status' }, found.length ? msg('stoats-book-found', { count: found.length }) : msg('stoats-book-none')), list(found, true)]; }
    else if (about) page = told(about);
    else if (where.path) page = [h('div', { class: 'st-over' }, back(msg('stoats-book-all')), h('h2', null, msg('stoats-book-path')), h('p', null, msg('stoats-book-path-about'))), list(book.path, true)];
    else if (f) page = [h('div', { class: 'st-over' }, back(msg('stoats-book-all')), h('h2', null, f.name), h('p', null, f.about)), list(f.patterns)];
    else page = families();
    body.replaceChildren(...page.flat().filter(Boolean));
  }
  return { el, draw, shut, shown: () => !el.hidden, set(b) { book = b; if (!el.hidden) draw(); }, lost() { lost = true; if (!el.hidden) draw(); },
    /** @param {string} [about] a pattern to tell of, instead of where one was */
    open(about = '') { const now = book?.get(on.now().level); where = { ...where, about, ...(now && !about && !where.path ? { family: now.family } : {}) }; if (about) { ask = { words: '', time: '', metre: '', level: 0 }; search.value = ''; } el.hidden = false; on.cover(true); draw(); (body.querySelector('.st-one.now') || body).scrollIntoView?.({ block: 'nearest' }); (body.querySelector('.st-one.now, .st-onward, button') || search).focus({ preventScroll: true }); } };
}
root.S88StoatsShelf = { make };
})(window);
