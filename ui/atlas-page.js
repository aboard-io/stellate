// @ts-check
// THE PAGE OF THE SYSTEM'S MAP (atlas.html): the bar (where, find, what the colors say, zoom) and what a file is when it is locked.
// The map itself is ui/lib/atlas/. Every number of the look is docs/ZUI-DESIGN.md's. MIT
(function () {
'use strict';
const W = /** @type {any} */ (window), $ = (/** @type {string} */ q) => /** @type {HTMLElement} */ (document.querySelector(q)), bar = $('#bar'), phone = matchMedia('(max-width: 820px)');
/** @param {string} tag @param {Record<string, any>} [at] @param {...any} kids */
const h = (tag, at, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(at || {})) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else if (v != null && v !== false) e.setAttribute(k, v); e.append(...kids.flat().filter(q => q != null && q !== false)); return e; };
const pic = (/** @type {string} */ d) => { const s = document.createElement('span'); s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return /** @type {Node} */ (s.firstChild); };
const UP = 'M12 19V5M5 12l7-7 7 7', CLOSE = 'M6 6l12 12M18 6L6 18', FIND = 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4', PLUS = 'M12 5v14M5 12h14', LESS = 'M5 12h14';
const LAYERS = /** @type {const} */ ([['', 'Color by kind'], ['age', 'Age: new to old'], ['churn', 'Churn: few to many changes'], ['tests', 'Named by a test']]);
const READ = 'M3 18L8 6l5 12M5 14h6M15 18l3-7 3 7M16 16h4';
const TURN = 'M4 9h13M13 5l4 4-4 4M20 15H7M11 11l-4 4 4 4';
/** the sign of each kind of thing, the same wherever it is: a window, a wave, a wrench, a tick, a page */
const SIGNS = /** @type {Record<string, string>} */ ({ ui: 'M4 5h16v14H4zM4 9.500h16', engine: 'M3 12h3l3-7 5 14 3-7h4', tools: 'M14.500 6.500a4 4 0 015-1.500l-2.500 2.500 2 2 2.500-2.500a4 4 0 01-5.500 5l-7 7a1.800 1.800 0 01-2.500-2.500l7-7a4 4 0 011-3z', tests: 'M5 12.500l4.500 4.500L19 7', docs: 'M6 3h8l4 4v14H6zM9 12h6M9 16h6' }), signs = new Map();
const icon = (/** @type {string} */ like, /** @type {string} */ ink) => { if (!SIGNS[like]) return ''; const k = like + ink; let u = signs.get(k); if (!u) signs.set(k, u = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="${ink}" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="${SIGNS[like]}"/></svg>`)); return u; };
const FROM = new URLSearchParams(location.search).get('from') || 'atlas/', source = W.S88AtlasSourceHttp.create({ base: FROM });
fetch(FROM.replace(/\/?$/, '/manifest.json')).then(r => r.json()).then(q => { source.likes = q.likes || []; paintKey(); }).catch(() => {});

// ---- what is open. A document is a page, a list of like things is a table, and anything can be seen as the text it is
/** @type {Map<string, Promise<void>>} */ const loaded = new Map();
/** a script that is only wanted now and then @param {string} src */
function script(src) {
  let p = loaded.get(src);
  if (!p) loaded.set(src, p = new Promise((done, fail) => document.head.append(h('script', { src, onload: () => done(), onerror: () => { loaded.delete(src); fail(Error('no ' + src)); } }))));
  return p;
}
const endOf = (/** @type {string} */ id) => (fileOf(id).split('.').pop() || '').toLowerCase();
/** the view that is made for a kind of file, where there is one */
const madeFor = (/** @type {string} */ id) => endOf(id) === 'md' ? 'page' : ['json', 'csv', 'tsv'].includes(endOf(id)) && W.S88AtlasData ? 'data' : '';
/** whether files are shown as the text they are, though there is a view for them */ let plain = false;
/** what is mounted now, to be mounted again another way @type {(() => void) | null} */ let again = null;
const film = W.S88AtlasStrip.create({ pick: (/** @type {string} */ id) => map.run('lock.swap', { id }), preview: async (/** @type {string} */ id) => { const url = source.picture && source.picture(id); return url ? { url } : source.content(id, 0); } });

/** from a file to what it names, as a place on the map @param {string} from @param {string} href */
function near(from, href) {
  const to = decodeURI(href.split(/[?#]/)[0]), l = to.startsWith('/') ? [] : from.split('/').slice(0, -1);
  if (!to) return null;
  for (const q of to.split('/')) { if (q === '..') { if (!l.length) return null; l.pop(); } else if (q && q !== '.') l.push(q); }
  return /\.\w+$/.test(l[l.length - 1] || '') ? 'f:' + l.join('/') : null;
}
/** opens a thing from inside another: beside it at once, and elsewhere by the map */
function follow(/** @type {string} */ id) {
  if (map.model.trade(id)) return;
  map.run('lock.close');
  const w = setInterval(() => { if (map.lock.state === 'free') { clearInterval(w); map.go(id, { lock: true }); } }, 30);
}

function viewer(/** @type {any} */ n, /** @type {HTMLElement} */ box, /** @type {any} */ map) {
  const inner = h('div', { class: 'vw-in' }), el = h('div', { class: 'vw' }, film.el, inner);
  let gone = false, now = /** @type {any} */ (null), of = n.id, at = -1;
  const beside = () => film.show(map.model.beside(), of);
  const open = async () => {
    if (now) now.close();
    inner.replaceChildren();
    now = null;
    const t = map.space.text(n.id, 0, 0);
    if (t.total < 0 && !t.failed) { setTimeout(() => { if (!gone) open(); }, 20); return; }
    if (t.whole) { of = t.whole; at = t.at; }
    beside();
    const how = t.type === 'text' && !plain ? madeFor(of) : '';
    if (how) try {
      if (how === 'page') await script('vendor/tlo/doc.js');
      const lines = await all(of);
      if (gone) return;
      now = how === 'page' ? page(lines) : data(lines.join('\n'));
      return;
    } catch (e) { if (gone) return; console.warn('shown as text:', e); inner.replaceChildren(); }
    now = lines(n, inner, map);
  };
  /** every line of a text */
  const all = async (/** @type {string} */ id) => {
    for (let i = 0; i < 600; ++i) {
      const t = map.space.text(id, 0, Math.max(0, map.space.text(id, 0, 0).total - 1));
      if (t.failed) throw Error('it did not come');
      if (t.total >= 0) { let k = 0; while (k < t.total && t.lines[k] != null) ++k; if (k >= t.total) return t.lines.slice(0, t.total); }
      await new Promise(r => setTimeout(r, 20));
    }
    throw Error('it did not come');
  };
  const page = (/** @type {string[]} */ l) => {
    const file = fileOf(of), v = W.S88AtlasDoc.mount(inner, { reader: W.TLODoc, text: l.join('\n'), name: n.name, at, top: places.get(of + ' page'), go: follow, ways: {
      link: (/** @type {string} */ href) => { if (href.startsWith('#')) return { href }; const id = near(file, href); return id && { href: '#in/' + encodeURIComponent(id), id }; },
      picture: (/** @type {string} */ src) => { const id = near(file, src); return id && source.picture ? source.picture(id) : null; },
    } });
    return { close() { if (at < 0) places.set(of + ' page', v.top); v.close(); } };
  };
  const data = (/** @type {string} */ text) => W.S88AtlasData.mount(inner, { value: rowsOf(text, endOf(of)), name: n.name, at: keysOf(n.id), u: map.model.set.type, ground: map.model.set.ground });
  box.append(el);
  again = open;
  open();
  return { close() { gone = true; again = null; if (now) now.close(); } };
}
/** the keys that lead to a part of a JSON file, from its place on the map: `j:a.json#/x/[0]/3` (the brackets are a range the map made) */
const keysOf = (/** @type {string} */ id) => id.startsWith('j:') && id.includes('#/') ? id.slice(id.indexOf('#/') + 2).split('/').filter(k => !/^\[\d+\]$/.test(k)).map(k => k.replace(/~1/g, '/').replace(/~0/g, '~')) : [];
/** what a data file holds: rows with names, from the text of one */
function rowsOf(/** @type {string} */ text, /** @type {string} */ end) {
  if (end === 'json') return JSON.parse(text);
  const rows = W.S88AtlasStrip.cells(text, end === 'tsv' ? '\t' : ','), [head, ...rest] = rows;
  return rest.map((/** @type {string[]} */ r) => Object.fromEntries(head.map((/** @type {string} */ k, /** @type {number} */ i) => [k || 'Column ' + (i + 1), /^-?\d+(\.\d+)?$/.test(r[i] || '') ? Number(r[i]) : r[i] ?? ''])));
}

/** a file, as text to read: only the lines in sight are elements, so a file of any length opens at once. Its place is kept for next time */
const places = new Map();
function lines(/** @type {any} */ n, /** @type {HTMLElement} */ box, /** @type {any} */ map) {
  const ROW = Math.ceil(21 * map.model.set.type); /* (a part of a file opens the whole of it, there) */ let of = n.id, at = -1, to = -1;
  const el = h('div', { class: 'cv', style: `--row:${ROW}px`, tabindex: 0, role: 'region', 'aria-label': n.name }), lines = h('div', { class: 'lines' }), kept = places.get(n.id); el.append(lines); box.append(el); let gone = false, asked = false, set = false;
  /** @type {Map<number, HTMLElement>} */ const here = new Map();
  const paint = () => {
    asked = false; if (gone) return; const a = Math.max(0, Math.floor(el.scrollTop / ROW) - 10), b = Math.ceil((el.scrollTop + el.clientHeight) / ROW) + 10, t = map.space.text(of, a, b); if (t.whole && of === n.id) { of = t.whole; at = t.at; to = t.to; later(); return; }
    if (t.total < 0 && !t.failed) { setTimeout(later, 30); return; }
    if (t.type === 'image' || t.type === 'audio') { el.classList.add('media'); el.replaceChildren(h('img', { src: t.url, alt: n.name, class: t.file ? 'made' : null }), ...[t.type === 'audio' && t.file ? h('audio', { controls: true, preload: 'metadata', src: t.file, 'aria-label': 'Play ' + n.name }) : null, t.note ? h('p', {}, t.note) : null].filter(q => q != null)); return; }
    if (t.failed && !t.lines.length) { el.replaceChildren(h('div', { class: 'pad' }, 'Could not load ' + n.name + '. Close, and open it again to retry.')); return; }
    if (t.type !== 'text') { el.replaceChildren(h('div', { class: 'pad' }, n.name + (n.note ? ', ' + n.note : '') + ' has nothing to read.', t.url ? h('p', {}, h('a', { href: t.url, download: n.name }, 'Open the file')) : null)); return; }
    lines.style.height = t.total * ROW + 'px'; if (!set) { set = true; el.scrollTop = at >= 0 ? Math.max(0, at - 2) * ROW : kept || 0; if (el.scrollTop) { later(); return; } }
    for (const [i, e] of here) if (i < a || i > b) { e.remove(); here.delete(i); }
    for (let i = a; i <= Math.min(b, t.total - 1); ++i) { const s = t.lines[i]; if (s == null) { setTimeout(later, 30); continue; } if (here.has(i)) continue; const e = h('div', { class: i >= at && i < to ? 'ln hot' : 'ln', 'data-n': i + 1, style: `top:${i * ROW}px` }); let p = 0; for (const q of t.spans.get(i) || []) { if (q[1] > p) e.append(s.slice(p, q[1])); e.append(h('span', { class: t.classes[q[3]] }, s.slice(q[1], q[2]))); p = q[2]; } e.append(s.slice(p) || (p ? '' : ' ')); lines.append(e); here.set(i, e); }
  };
  const later = () => { if (!asked) { asked = true; requestAnimationFrame(paint); } }; el.addEventListener('scroll', later, { passive: true }); const sized = new ResizeObserver(later); sized.observe(el); paint(); el.focus({ preventScroll: true });
  return { close() { gone = true; if (at < 0) places.set(n.id, el.scrollTop); sized.disconnect(); } };
}

let reads = /** @type {any} */ (null), keyNow = '';
const map = W.map = W.S88Atlas.create($('#map'), { source, icon, address: true, ground: '#f4f3ee', words: { map: 'Map of the system. Arrows move, Enter opens, Escape goes out' }, code: { keyword: '#7b2cbf', string: '#0b6b3a', comment: '#6e6d66', number: '#a33d00', name: '#1846c7' },
  /* (what has parts is gone into. It is text when that is asked for: docs/ZUI.md, 16) */ traits: (/** @type {any} */ n, /** @type {boolean} */ text) => n.more & 2 && (text || !n.parts) ? { width: 960, height: 680, scroll: 'both', zoom: 'none' } : null, mount: viewer, commands: [{ id: 'view.source', touch: 'bar', keys: 'V', doc: 'Shows an open document as the text it is written in, or as a page or table again', when: (/** @type {any} */ m) => m.lock.state === 'locked' && !!madeFor(m.L.id) || 'nothing with two views is open', does() { plain = !plain; if (again) again(); paintBar(); return plain ? 'As it is written' : 'As a page'; } }], moved: () => { paintBar(); paintKey(); }, told: (/** @type {string} */ t) => reads && reads.announce({ message: t }) });
map.el.addEventListener('atlas-ready', () => { const w = () => { paintBar(); if (map.moving) requestAnimationFrame(w); }; requestAnimationFrame(w); });
/** the same map as words: a tree, or one thing at a time, at any size of type (docs/ZUI.md, 12) */ reads = W.S88AtlasAccess.mount(map.el, map, { sign: icon });
const LANG = /** @type {Record<string, string>} */ ({ js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', ts: 'TypeScript', css: 'CSS', json: 'JSON', md: 'Markdown', html: 'HTML', py: 'Python', cpp: 'C++', hpp: 'C++', cc: 'C++', h: 'C++', c: 'C', mm: 'Objective-C++', spl: 'SPL', sh: 'Shell', cmake: 'CMake', yml: 'YAML', txt: 'text' });
/** the file a thing is, or is in */ const fileOf = (/** @type {string} */ id) => /^(?:f:|s:|j:)([^#]+)/.exec(id)?.[1] || '';
/** the language of what a thing is in, by its file */ const langOf = (/** @type {any} */ n) => LANG[(/^(?:f:|s:|j:)([^#]+)/.exec(n.id)?.[1].split('.').pop() || '').toLowerCase()] || 'a file';
/** the kinds, as the key to the colors: pressing one lights it everywhere */
function paintKey() {
  const k = $('#key'); if (!k || !map) return; const l = map.model.likes, inn = locked(), n = inn && map.scene.of(map.lock.id), t = map.space.text && inn ? map.space.text(map.lock.id, 0, 0) : null, fact = n ? n.size && !n.id.startsWith('j:') ? W.S88AtlasScene.count(n.size) + (n.note === 'KB' ? ' KB' : ' lines' + (n.note ? ', ' + n.note : '')) : n.note : '';
  const now = [inn, fact, t && t.note, map.model.set.like, map.model.set.layer, l.length].join('|'); const had = document.activeElement instanceof HTMLElement && k.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  // Inside a file the key says what its parts are, in the same place: one can always tell how deep one is
  const at = inn ? null : whereNow(), deep = at && (W.S88AtlasScene.PARTS[at.kind] || at.parts && LANG[(at.name.split('.').pop() || '').toLowerCase()]) ? at : null, seen = deep ? [...new Set(map.scene.shown.filter((/** @type {any} */ s) => fileOf(s.id) === fileOf(deep.id)).map((/** @type {any} */ s) => s.kind))].filter(q => W.S88AtlasScene.PARTS[q]) : []; const now2 = now + '|' + (deep ? deep.id + seen.join() : ''); if (now2 === keyNow) return; keyNow = now2;
  if (deep) k.replaceChildren(h('span', { class: 'fact in' }, 'Inside ' + langOf(deep)), ...Object.keys(W.S88AtlasScene.PARTS).filter(q => seen.includes(q)).map(q => { const [g, c, w] = W.S88AtlasScene.PARTS[q]; return h('span', { class: 'part', style: `--p:${c}` }, h('b', { 'aria-hidden': 'true' }, g), w); }), h('span', { class: 'gap' }), zoomer(LESS, 'out', 1 / 1.6), zoomer(PLUS, 'in', 1.6));
  else if (inn) k.replaceChildren(h('span', { class: 'fact' }, [fact, t && t.note].filter(Boolean).join(', ')));
  else k.replaceChildren(...l.map((/** @type {any} */ q) => h('button', { type: 'button', 'data-k': 'k' + q.id, 'aria-pressed': String(map.model.set.like === q.id), title: `${q.name}, in ${q.n} products`, style: `--c:${q.color}`, onclick: () => { map.run('see.like', { like: q.id }); paintKey(); } }, pic(SIGNS[q.id] || ''), q.name)), h('span', { class: 'gap' }),
    h('select', { class: 'wide', 'data-k': 'layer', 'aria-label': 'What the colors say', onchange: (/** @type {any} */ e) => { map.color(e.target.value); } }, LAYERS.map(([v, w]) => { const o = h('option', { value: v }, w); if (v === map.model.set.layer) o.setAttribute('selected', ''); return o; })), zoomer(LESS, 'out', 1 / 1.6), zoomer(PLUS, 'in', 1.6));
  if (had) { const e = k.querySelector(`[data-k="${had}"]`); if (e instanceof HTMLElement) e.focus(); }
}

// ---- the bar: where you are is the way out of it too
let finding = false, key = '', live = false; /** @type {any[]} */ let hits = []; let pickAt = 0, asking = 0;
function locked() { return map.lock.state === 'locked' || map.lock.state === 'pulling'; }
function trail() { const n = locked() ? map.scene.of(map.lock.id) || { id: map.lock.id, name: map.lock.id.split('/').pop() } : whereNow(), out = []; for (let q = n; q; q = q.up && map.scene.of(q.up)) out.unshift(q); return out.length ? out : [{ id: source.root, name: 'System' }]; }
/** the thing the window is about: the one at its middle, or what holds it when that is only a part of what is to be seen */
function whereNow() { const c = map.chosen && map.scene.of(map.chosen); if (c && c.kind !== 'bundle' && Math.max(c.w / map.size.w, c.h / map.size.h) > 0.5) return c; const r = map.scene.of(map.space.source.root); if (r && r.w <= map.size.w * 1.02 && r.h <= map.size.h * 1.02) return r; let n = map.facing(); while (n && n.up && Math.max(n.w / map.size.w, n.h / map.size.h) < 0.7) n = map.scene.of(n.up); return n; }
let lastTrail = /** @type {any[]} */ ([]);
function paintBar() {
  if (finding) return; const l = locked() && lastTrail.length && lastTrail[lastTrail.length - 1].id === map.lock.id ? lastTrail : trail(), k = l.map(q => q.id + ' ' + q.name).join('|') + locked() + map.model.set.layer + live + plain + map.model.set.turn; if (k === key) return; key = k; lastTrail = l; const n = l[l.length - 1], inn = locked(), partly = !!n.parts, had = document.activeElement instanceof HTMLElement && bar.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  bar.className = 'ab'; bar.replaceChildren(...[h('button', { class: 'sq', 'data-k': 'up', type: 'button', 'aria-label': inn ? 'Close and return to the map' : 'Up', title: inn ? 'Close (Escape)' : 'Up (Escape)', onclick: () => map.run('back') }, pic(inn ? CLOSE : UP)),
    h('nav', { class: 'where', 'aria-label': 'Where' }, l.flatMap((q, i) => [i ? h('i', { 'aria-hidden': 'true' }, '/') : null, h('button', { type: 'button', 'data-k': 'w' + i, title: W.S88AtlasScene.PARTS[q.kind] ? W.S88AtlasScene.PARTS[q.kind][2] + ' ' + q.name : q.name, 'aria-current': i === l.length - 1 ? 'true' : null, onclick: () => { if (locked()) { map.run('lock.close'); if (i < l.length - 1) { const w = setInterval(() => { if (map.lock.state === 'free') { clearInterval(w); map.go(q.id); } }, 30); } } else map.go(q.id); } }, W.S88AtlasScene.PARTS[q.kind] ? h('b', { class: 'sig', style: `--p:${W.S88AtlasScene.PARTS[q.kind][1]}`, 'aria-hidden': 'true' }, W.S88AtlasScene.PARTS[q.kind][0]) : null, q.name)])),
    W.S88AtlasScene.PARTS[n.kind] || partly && LANG[(n.name.split('.').pop() || '').toLowerCase()] ? h('span', { class: 'what' }, W.S88AtlasScene.PARTS[n.kind] ? W.S88AtlasScene.PARTS[n.kind][2] : LANG[(n.name.split('.').pop() || '').toLowerCase()] + ' file') : null,
    n.more & 2 && (partly) ? h('button', { class: 'as', 'data-k': 'as', type: 'button', title: inn ? 'Back to its parts (Escape)' : 'As text (F)', onclick: () => map.run(inn ? 'lock.close' : 'choose.file', inn ? undefined : { id: n.id }) }, inn ? 'Map' : 'File') : null,
    inn && madeFor(n.id) ? h('button', { class: 'as', 'data-k': 'plain', type: 'button', 'aria-pressed': String(plain), title: 'The text as it is written (V)', onclick: () => map.run('view.source') }, 'Source') : null,
    inn ? null : h('button', { class: 'sq', 'data-k': 'turn', type: 'button', 'aria-pressed': String(!!map.model.set.turn), 'aria-label': 'Turn the map: by product or by kind', title: map.model.set.turn ? 'By product (T)' : 'By kind (T)', onclick: () => map.run('see.turn') }, pic(TURN)),
    inn ? null : h('button', { class: 'sq', 'data-k': 'read', type: 'button', 'aria-label': 'Read as a list, larger type, other grounds', title: 'As a list', onclick: () => reads.show(reads.mode === 'map' ? 'tree' : 'map') }, pic(READ)),
    h('button', { class: 'sq', 'data-k': 'find', type: 'button', 'aria-label': 'Find', title: 'Find (/)', onclick: () => find(true) }, pic(FIND))].filter(Boolean));
  if (had) { const e = bar.querySelector(`[data-k="${had}"]`); if (e instanceof HTMLElement) e.focus(); }
}
const zoomer = (/** @type {string} */ d, /** @type {string} */ way, /** @type {number} */ f) => h('button', { class: 'sq zoom ' + way, 'data-k': 'z' + way, type: 'button', 'aria-label': 'Zoom ' + way, onclick: () => map.run(f > 1 ? 'eye.closer' : 'eye.farther') }, pic(d));

// ---- find: what is found is lit where it is, and the rest goes pale
function find(/** @type {boolean} */ on) { finding = on; key = ''; hits = []; pickAt = 0; if (!on) { map.find(null); paintBar(); $('#map').focus(); return; } const inp = /** @type {HTMLInputElement} */ (h('input', { class: 'field', type: 'search', 'aria-label': 'Find', placeholder: 'A file, a function, a sound', autocomplete: 'off', spellcheck: 'false' })), list = h('ul', { class: 'hits', role: 'listbox' }), none = h('div', { class: 'none', role: 'status' });
  const show = () => { list.replaceChildren(...hits.slice(0, phone.matches ? 3 : 8).map((q, i) => h('li', {}, h('button', { type: 'button', role: 'option', 'aria-selected': String(i === pickAt), onclick: () => visit(q) }, source.picture(q.id) ? h('img', { src: source.picture(q.id), alt: '', loading: 'lazy' }) : null, q.name, h('small', {}, q.path.slice(1).map((/** @type {string} */ s) => s.split('/').pop()?.replace(/^\w:/, '')).join(' / ')))))); none.textContent = inp.value.trim() && !hits.length ? 'No matches in System' : ''; none.hidden = !none.textContent; };
  const visit = async (/** @type {any} */ q) => { find(false); map.find([q.id]); if (locked()) { map.run('lock.close'); while (map.lock.state !== 'free') await new Promise(r => setTimeout(r, 30)); } await map.go(q.id); setTimeout(() => map.find(null), 1800); };
  inp.addEventListener('input', () => { const n = ++asking, t = inp.value.trim(); if (!t) { hits = []; map.find(null); show(); return; } setTimeout(async () => { if (n !== asking) return; const r = await source.search(t, 60).catch(() => []); if (n !== asking) return; hits = r; pickAt = 0; map.find(r.map((/** @type {any} */ q) => q.id)); show(); }, 90); });
  inp.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); find(false); } else if (e.key === 'Enter' && hits[pickAt]) { e.preventDefault(); visit(hits[pickAt]); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pickAt = Math.max(0, Math.min(hits.length - 1, pickAt + (e.key === 'ArrowDown' ? 1 : -1))); show(); } });
  bar.className = 'ab finding'; bar.replaceChildren(h('button', { class: 'sq', type: 'button', 'aria-label': 'Done', onclick: () => find(false) }, pic(CLOSE)), inp, list, none); show(); inp.focus(); }
addEventListener('keydown', e => {
  if (!locked() || /** @type {HTMLElement} */ (e.target).closest('input, select, textarea')) return;
  const c = e.altKey && !e.metaKey && !e.ctrlKey ? { ArrowRight: 'lock.next', ArrowLeft: 'lock.before' }[e.key] : (e.key === 'v' || e.key === 'V') && !e.metaKey && !e.ctrlKey && !e.altKey ? 'view.source' : '';
  if (c && map.run(c) !== false) { e.preventDefault(); e.stopPropagation(); }
}, true);
addEventListener('keydown', e => { if (e.key === '/' && !finding && !/** @type {HTMLElement} */ (e.target).closest('input, select')) { e.preventDefault(); find(true); } });

// (the bar follows the eye: looked at a few times a second, not every frame)
setInterval(() => { paintBar(); paintKey(); }, 160); paintBar();
// a new person is told once that there is something inside
try { if (!localStorage.getItem('s88.atlas.seen')) { const t = h('div', { class: 'tip' }, matchMedia('(pointer: coarse)').matches ? 'Pinch or press + to see inside' : 'Scroll with a pinch, or press +, to see inside'); document.body.append(t); const z = () => map.ready && map.view.z; let z0 = 0; const w = setInterval(() => { if (!z0) z0 = z(); else if (z() > z0 * 1.3 || locked()) { clearInterval(w); t.remove(); localStorage.setItem('s88.atlas.seen', '1'); } }, 200); } } catch { /* no storage: no tip */ }
})();
