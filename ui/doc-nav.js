// The manual's own furniture round a chapter: the tree of parts, chapters and sections, the search, the breadcrumbs, the
// contents of the page, the neighbours, and the two pages that are not chapters: the contents (#/docs) and the results of
// a search (#/docs/search/WORDS). The chapters and their order are ui/docs/book.json and index.json (tools/docs_index.mjs);
// what is found is doc-search.js; a chapter itself is doc-page.js. Defines S88DocNav.
(function (root) {
'use strict';
const { el } = root.S88DocViews, S = root.S88DocSearch;
const nav = { index: [], book: { title: 'Manual', parts: [] } }, seen = { parts: new Set(), chapters: new Set(), top: 0 };
const json = f => fetch(f).then(r => { if (!r.ok) throw new Error(f + ' is missing'); return r.json(); });
nav.ready = Promise.all([json('docs/index.json'), json('docs/book.json')]).then(([i, b]) => { nav.index.push(...i); nav.book = b; }).catch(e => console.warn('The manual: ' + e.message));
const to = (name, id) => '#/docs/' + name + (id ? '/' + id : ''), find = name => nav.index.find(d => d.name === name), partOf = id => nav.book.parts.find(p => p.id === id);
const a = (href, text, cls) => { const x = el('a', cls || '', text); x.href = href; return x; };
const list = (cls, items) => { const u = el('ul', cls || ''); for (const i of items) { const l = el('li'); l.append(...[].concat(i)); u.append(l); } return u; };

// ---------------------------------------------------------------- the search
let engine = null;
const search = () => engine || (engine = Promise.all([nav.ready, json('docs/search.json')]).then(([, s]) => S.make(nav.index, s)).catch(e => { engine = null; throw e; }));
const marked = parts => { const p = el('span', 'doc-hit-text'); for (const [t, m] of parts) p.append(m ? el('mark', '', t) : t); return p; };
const where = d => [partOf(d.part)?.title, d.group !== partOf(d.part)?.title ? d.group : ''].filter(Boolean).join(' › ');
/** the field, and under it the best few as they are typed. Return opens the one picked, or all the results */
function searchBox(value) {
  const box = el('div', 'doc-search'), f = el('input', 'doc-search-field'), drop = el('div', 'doc-search-drop'); let at = -1, turn = 0;
  Object.assign(f, { type: 'search', value: value || '', placeholder: 'Search the manual', spellcheck: false }); for (const [k, v] of Object.entries({ 'aria-label': 'Search the manual', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'doc-search-drop', 'aria-autocomplete': 'list', autocapitalize: 'off', autocomplete: 'off' })) f.setAttribute(k, v);
  f.title = 'Search the manual (press / to come here)'; drop.id = 'doc-search-drop'; drop.setAttribute('role', 'listbox'); drop.setAttribute('aria-label', 'Results'); drop.hidden = true;
  const show = on => { drop.hidden = !on; f.setAttribute('aria-expanded', String(on)); if (!on) { at = -1; f.removeAttribute('aria-activedescendant'); } };
  const pick = i => { const l = [...drop.querySelectorAll('[role=option]')]; at = l.length ? (i + l.length) % l.length : -1; l.forEach((x, k) => x.setAttribute('aria-selected', String(k === at))); if (at >= 0) { f.setAttribute('aria-activedescendant', l[at].id); l[at].scrollIntoView({ block: 'nearest' }); } };
  const all = () => { const q = f.value.trim(); if (q) { show(false); location.hash = to('search', encodeURIComponent(q)); } };
  f.addEventListener('input', async () => {
    const q = f.value.trim(), mine = ++turn; if (!q) { show(false); return; }
    let e; try { e = await search(); } catch (x) { drop.replaceChildren(el('p', 'doc-none', 'The search needs the manual’s index, and it did not load.')); show(true); return; } if (mine !== turn) return;
    const r = e.find(q, { limit: 8 }); at = -1; f.removeAttribute('aria-activedescendant');
    drop.replaceChildren(...r.list.map((h, i) => { const x = a(to(nav.index[h.at].name, h.id), '', 'doc-hit'); x.id = 'doc-hit-' + i; x.setAttribute('role', 'option'); x.setAttribute('aria-selected', 'false'); x.tabIndex = -1; x.append(el('b', '', h.head), el('i', '', h.id ? h.title : where(nav.index[h.at])), marked(e.passage(h.n, q, 110))); x.addEventListener('click', () => show(false)); return x; }));
    if (r.count > r.list.length) { const m = el('button', 'doc-hit doc-hit-all', 'All ' + r.count + ' results'); m.type = 'button'; m.onclick = all; drop.append(m); } if (!r.count) drop.append(el('p', 'doc-none', 'Nothing in the manual has these words.')); show(true);
  });
  f.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (drop.hidden) f.dispatchEvent(new Event('input')); else pick(at + (e.key === 'ArrowDown' ? 1 : at < 0 ? 0 : -1)); } else if (e.key === 'Enter') { e.preventDefault(); const x = at >= 0 && drop.querySelectorAll('[role=option]')[at]; if (x) x.click(); else all(); } else if (e.key === 'Escape') { if (drop.hidden) f.blur(); else show(false); } });
  box.addEventListener('focusout', e => { if (!box.contains(e.relatedTarget)) setTimeout(() => show(false), 150); }); f.addEventListener('focus', () => { search().catch(() => {}); });
  box.append(f, drop); return box;
}

// ---------------------------------------------------------------- the tree
/** the sections of a chapter, as links */
const sections = (d, cls) => list(cls, (d.heads || []).filter(h => !h.sub).map(h => a(to(d.name, h.id), h.text)));
function chapter(d, now, key) {
  const here = d.name === now, row = el('div', 'doc-tree-row'), link = a(to(d.name), '', here ? 'active' : ''), out = [row]; if (here) link.setAttribute('aria-current', 'page');
  if (d.number) link.append(el('span', 'doc-tree-no', d.number)); link.append(el('span', '', d.title));
  if (!(d.heads || []).length) { row.append(el('span', 'doc-tree-gap'), link); return out; }
  const b = el('button', 'doc-tree-more'); let kids = null; b.type = 'button';
  const set = on => { b.textContent = on ? '−' : '+'; b.setAttribute('aria-expanded', String(on)); b.setAttribute('aria-label', 'Sections of ' + d.title); if (on && !kids) row.after(kids = sections(d, 'doc-tree-heads')); else if (kids) kids.hidden = !on; };
  b.onclick = () => { const on = b.getAttribute('aria-expanded') !== 'true'; if (key) key[on ? 'add' : 'delete'](d.name); set(on); };
  row.append(b, link); const box = el('div'); box.append(row); if (here || key && key.has(d.name)) set(true); else set(false); return [box];
}
function parts(now, open, wide) {
  const d0 = find(now), out = [];
  for (const p of nav.book.parts) {
    const mine = nav.index.filter(d => d.part === p.id); if (!mine.length) continue;
    const no = (mine.find(d => d.number) || { number: '' }).number.split('.')[0], box = el('details', 'doc-tree-part'), sum = el('summary'); if (no) sum.append(el('span', 'doc-tree-no', no)); sum.append(el(wide ? 'h2' : 'span', '', p.title)); box.append(sum); box.open = open(p.id) || (d0 && d0.part === p.id);
    box.addEventListener('toggle', () => { if (!wide) seen.parts[box.open ? 'add' : 'delete'](p.id); }); if (wide && p.about) box.append(el('p', 'doc-tree-about', p.about));
    const groups = [...new Set(mine.map(d => d.group))];
    for (const g of groups) { const l = mine.filter(d => d.group === g); if (groups.length > 1) box.append(el(wide ? 'h3' : 'div', 'doc-tree-group', g)); box.append(list('doc-tree-list', l.map(d => { const c = chapter(d, now, wide ? null : seen.chapters); if (wide && d.about) c.push(el('p', 'doc-tree-about', d.about.length > 170 ? d.about.slice(0, d.about.lastIndexOf(' ', 165)) + ' …' : d.about)); return c; }))); }
    out.push(box);
  }
  return out;
}

// ---------------------------------------------------------------- the frame every page of the manual stands in
/** @param {{ name?: string, query?: string, heads?: any[] }} o  @returns {{ wrap: HTMLElement, art: HTMLElement }} */
nav.frame = function ({ name = '', query = '', heads = [] } = {}) {
  const wrap = el('div', 'doc-layout'), top = el('div', 'doc-top'), side = el('nav', 'doc-side'), main = el('div', 'doc-main'), art = el('article', 'doc-page'), d = find(name), part = d && partOf(d.part);
  const show = el('button', 'p-btn doc-show', 'CONTENTS'); show.type = 'button'; show.setAttribute('aria-expanded', 'false'); show.onclick = () => { const on = wrap.classList.toggle('doc-tree-open'); show.setAttribute('aria-expanded', String(on)); if (on) side.querySelector('a.active, a')?.focus(); };
  const print = el('button', 'p-btn doc-print', 'PRINT'); print.type = 'button'; print.title = 'Print this page, or keep it as a PDF'; print.onclick = () => root.print();
  top.append(show, searchBox(query), print); side.setAttribute('aria-label', 'Contents of the manual'); side.append(a('#/docs', nav.book.title, 'doc-tree-home' + (name || query ? '' : ' active')), ...parts(name, id => seen.parts.has(id)));
  const crumbs = el('nav', 'doc-crumbs'); crumbs.setAttribute('aria-label', 'Place in the manual');
  crumbs.append(a('#/library/all', 'Library'), name || query ? a('#/docs', 'Manual') : el('span', '', 'Manual'));
  if (name) crumbs.append(...(part ? [a('#/docs/contents/' + part.id, part.title)] : []), ...(d && part && d.group !== part.title ? [el('span', '', d.group)] : []), el('span', '', d ? (d.number ? d.number + ' ' : '') + d.title : name)); else if (query) crumbs.append(el('span', '', 'Search'));
  main.append(crumbs, art); wrap.append(top, side, main); art.tabIndex = -1;
  const h2 = heads.filter(h => h.level === 2 || (h.level === 3 && heads.length < 40));
  if (h2.length > 1) { const toc = el('nav', 'doc-toc'); toc.setAttribute('aria-label', 'On this page'); toc.append(el('div', 'doc-toc-title', 'On this page'), list('', h2.map(h => a(to(name, h.id), h.text.replace(/[`*]/g, ''), h.level === 3 ? 'sub' : '')))); wrap.append(toc); wrap.classList.add('has-toc'); }
  side.addEventListener('scroll', () => { seen.top = side.scrollTop; });
  wrap.addEventListener('keydown', e => { const t = /** @type {HTMLElement} */ (e.target); if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return; if (e.key === '/' && !e.metaKey && !e.ctrlKey) { e.preventDefault(); wrap.querySelector('.doc-search-field').focus(); } if (!e.metaKey && !e.ctrlKey && !e.altKey) { const kit = /** @type {any} */ (window).S88Kit; if (kit) kit.arrows(e); e.stopPropagation(); } }); // the arrows in a row of tabs are: (the Studio's own keys, Space for play, are not for a page being read)
  return { wrap, art };
};
/** after the frame is on the page: the tree where it was left, and the section being read shown in the contents of the page */
nav.settle = function (wrap) {
  const side = wrap.querySelector('.doc-side'), on = side.querySelector('a.active'); side.scrollTop = seen.top;
  if (on && getComputedStyle(side).position !== 'static') { const r = on.getBoundingClientRect(), b = side.getBoundingClientRect(); if (r.top < b.top || r.bottom > b.bottom) side.scrollTop += r.top - b.top - b.height / 3; }
  const links = new Map([...wrap.querySelectorAll('.doc-toc a')].map(x => ['doc-' + x.getAttribute('href').split('/').pop(), x])); if (!links.size) return null;
  const heads = [...wrap.querySelectorAll('.doc-page h2, .doc-page h3')].filter(h => links.has(h.id)), seek = new IntersectionObserver(() => { const top = wrap.querySelector('.doc-top').getBoundingClientRect().bottom + 60; let now = null; for (const h of heads) { if (h.getBoundingClientRect().top > top) break; now = h; } for (const [id, x] of links) { const is = !!now && id === now.id; if (is && !x.classList.contains('active')) x.scrollIntoView({ block: 'nearest' }); x.classList.toggle('active', is); if (is) x.setAttribute('aria-current', 'location'); else x.removeAttribute('aria-current'); } }, { rootMargin: '-60px 0px -60% 0px', threshold: [0, 1] });
  heads.forEach(h => seek.observe(h)); return seek;
};
/** a new page starts at its top */
nav.toTop = function (x) { for (let e = x; e; e = e.parentElement) if (e.scrollTop && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = 0; };
/** the chapters before and after */
nav.pager = function (name) {
  const at = nav.index.findIndex(d => d.name === name), foot = el('nav', 'doc-pager'); foot.setAttribute('aria-label', 'Neighbouring chapters');
  for (const [d, word, cls] of [[nav.index[at - 1], 'Previous', 'prev'], [nav.index[at + 1], 'Next', 'next']]) { if (!d || at < 0) { foot.append(el('span')); continue; } const x = a(to(d.name), '', cls); x.rel = cls; x.append(el('small', '', word), el('b', '', (d.number ? d.number + ' ' : '') + d.title)); foot.append(x); } return foot;
};

// ---------------------------------------------------------------- the two pages that are not chapters
/** the parts that the manual had before it was arranged by product: their addresses lead to where the chapters are now */
const MOVED = { about: 'intro', start: 'intro', guide: 'studio', tutorials: 'spl', reference: 'shared', machine: 'studio', appendices: 'shared' };
/** the contents: every part, chapter and section */
nav.contents = function (part) {
  part = MOVED[part] || part;
  const { wrap, art } = nav.frame(), words = nav.index.length + ' chapters'; art.append(el('h1', '', nav.book.title), el('p', '', 'The manual has ' + nav.book.parts.length + ' parts and ' + words + '. Type in the search field to find a subject, a control or a word of SPL, or open a part below.'));
  const quick = el('p', 'doc-quick'); for (const [n, t] of [['products', 'The seven products'], ['first-song', 'Make a first song'], ['about-manual', 'How to use this manual'], ['ref-controls', 'Every control'], ['spl', 'Learn SPL'], ['glossary', 'Glossary'], ['index-a-z', 'Index A to Z']]) if (find(n)) quick.append(a(to(n), t, 'p-btn')); art.append(quick);
  const box = el('div', 'doc-contents'); box.append(...parts('', id => (part ? id === part : /^(intro|composer|studio)$/.test(id)), true)); art.append(box); [...box.children].forEach((x, i) => { x.id = 'doc-' + nav.book.parts.filter(p => nav.index.some(d => d.part === p.id))[i].id; }); return wrap;
};
/** every section a search finds, with the passage it was found in; and one part of the manual alone */
nav.results = async function (q) {
  const { wrap, art } = nav.frame({ query: q }); art.append(el('h1', '', 'Search')); const say = el('p', 'doc-found', 'Searching…'), pick = el('div', 'doc-filter'), out = el('ol', 'doc-results'); say.setAttribute('role', 'status'); art.append(say, pick, out);
  let e; try { e = await search(); } catch (x) { say.textContent = 'The search needs the manual’s index, and it did not load. Open the manual once while you are online.'; return wrap; }
  const every = e.find(q, { limit: 1e9 }), counts = new Map(); for (const h of every.list) { const p = nav.index[h.at].part; counts.set(p, (counts.get(p) || 0) + 1); } let part = '', most = 30;
  const draw = () => {
    const l = every.list.filter(h => !part || nav.index[h.at].part === part); say.textContent = !l.length ? 'Nothing in the manual has “' + q + '”. Try fewer words, or another word for the same thing.' : (l.length === 1 ? 'One section has' : l.length + ' sections have') + ' “' + q + '”' + (every.all ? '.' : ', or the nearest words to it.');
    pick.replaceChildren(...(counts.size > 1 ? [['', 'All', every.count], ...nav.book.parts.filter(p => counts.has(p.id)).map(p => [p.id, p.title, counts.get(p.id)])].map(([id, t, n]) => { const b = el('button', 'p-btn' + (id === part ? ' active' : ''), t + ' ' + n); b.type = 'button'; b.setAttribute('aria-pressed', String(id === part)); b.onclick = () => { part = id; most = 30; draw(); }; return b; }) : []));
    out.replaceChildren(...l.slice(0, most).map(h => { const d = nav.index[h.at], x = el('li'); x.append(a(to(d.name, h.id), h.head, 'doc-result-link'), el('span', 'doc-result-where', [where(d), h.id ? d.title : ''].filter(Boolean).join(' › ')), marked(e.passage(h.n, q))); return x; }));
    if (l.length > most) { const m = el('li', 'doc-more'), b = el('button', 'p-btn', 'SHOW MORE'); b.type = 'button'; b.onclick = () => { most += 50; draw(); }; m.append(b); out.append(m); }
  }; draw(); return wrap;
};

// ---------------------------------------------------------------- on paper: the page alone, out of the Studio's window
root.addEventListener('beforeprint', () => { const art = document.querySelector('.doc-layout .doc-page'); if (!art) return; const p = el('div', 'doc-paper'), c = /** @type {HTMLElement} */ (art.cloneNode(true)), from = art.querySelectorAll('canvas'); /* (a copy of a picture is empty until it loads, and paper does not wait: each is drawn) */ const draw = (v, w, h, src) => { const m = el('canvas'); m.width = w; m.height = h; m.className = v.className; try { m.getContext('2d').drawImage(src, 0, 0); } catch (e) { return; } v.replaceWith(m); }; c.querySelectorAll('canvas').forEach((v, i) => { if (from[i].width && from[i].height) draw(v, from[i].width, from[i].height, from[i]); }); const pics = art.querySelectorAll('.doc-figure img'); c.querySelectorAll('.doc-figure img').forEach((v, i) => { if (pics[i].complete && pics[i].naturalWidth) draw(v, pics[i].naturalWidth, pics[i].naturalHeight, pics[i]); }); p.append(c); document.body.append(p); document.documentElement.classList.add('doc-printing'); });
root.addEventListener('afterprint', () => { document.querySelectorAll('.doc-paper').forEach(x => x.remove()); document.documentElement.classList.remove('doc-printing'); });
root.S88DocNav = Object.assign(nav, { find, to, search });
})(window);
