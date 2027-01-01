// @ts-check
// THE PAGE OF THE SYSTEM'S MAP (atlas.html): the bar (where, find, what the colors say, zoom) and what a file is when it is locked.
// The map itself is ui/lib/atlas/. Every number of the look is docs/ZUI-DESIGN.md's. MIT
(function () {
'use strict';
/** @typedef {typeof import('./lib/atlas/index.js')} Parts */
/** @typedef {import('./lib/atlas/atlas.js').Atlas} Atlas */
/** @typedef {import('./lib/atlas/src/core/walk.js').Shown} Shown */
/** @typedef {import('./lib/atlas/index.js').Hit} Hit */
/** @typedef {import('./lib/atlas/index.js').Links} Links */
/** @typedef {import('./lib/atlas/ties.js').End} End */
/** What the bridge (lib/atlas/bridge.js) and this page put on the window. TLODoc: vendor/tlo/doc.js, once it is asked for
 * @typedef {{ S88Atlas: Parts['atlas'], S88AtlasSourceHttp: Parts['sourceHttp'], S88AtlasStrip: Parts['strip'], S88AtlasData: Parts['dataView'],
 *   S88AtlasSheetView: Parts['sheetView'], S88AtlasDoc: Parts['docView'], S88AtlasText: Parts['textView'], S88AtlasScope: Parts['scope'],
 *   S88AtlasPeople: Parts['peopleView'], S88AtlasAccess: Parts['access'], S88AtlasScene: Parts['scene'], S88AtlasFind: Parts['find'],
 *   S88AtlasTies: Parts['ties'], TLODoc: Parameters<Parts['docView']['mount']>[1]['reader'], map: Atlas }} Names */
/** a thing, as far as the bar goes by it @typedef {{ id: string, name: string, kind?: string, parts?: boolean, more?: number, up?: string | null, size?: number, note?: string }} Place */
/** a sort of thing, with its color, as the manifest has them @typedef {import('./lib/atlas/commands.js').Like & { color: string }} Sort */
/** what goes in an element @typedef {Node | string | null | undefined | false} Kid */
/** its attributes. true: it is there. A function hears what `on...` names @typedef {{ readonly [name: string]: string | number | boolean | null | undefined | ((e: Event) => void) }} Has */
/** what is open in a box @typedef {{ close(): void }} Open */
/** @param {Window} w @returns {w is Window & Names} */
const atlasWindow = w => 'S88Atlas' in w;
if (!atlasWindow(window)) return;
const W = window, $ = (/** @type {string} */ q) => /** @type {HTMLElement} */ (document.querySelector(q)), bar = $('#bar'), phone = matchMedia('(max-width: 820px)');
/** @template {HTMLElement} E @param {E} e @param {Has} [at] @param {(Kid | readonly Kid[])[]} [kids] @returns {E} */
const fill = (e, at, kids = []) => { for (const [k, v] of Object.entries(at || {})) if (typeof v === 'function') e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else if (v != null && v !== false) e.setAttribute(k, String(v)); e.append(...kids.flat().filter(q => q != null && q !== false)); return e; };
/** @template {keyof HTMLElementTagNameMap} K @param {K} tag @param {Has} [at] @param {...(Kid | readonly Kid[])} kids */
const h = (tag, at, ...kids) => fill(document.createElement(tag), at, kids);
const pic = (/** @type {string} */ d) => { const s = document.createElement('span'); s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return /** @type {Node} */ (s.firstChild); };
const UP = 'M12 19V5M5 12l7-7 7 7', CLOSE = 'M6 6l12 12M18 6L6 18', FIND = 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4', PLUS = 'M12 5v14M5 12h14', LESS = 'M5 12h14';
const LAYERS = /** @type {const} */ ([['', 'Color by kind'], ['age', 'Age: new to old'], ['churn', 'Churn: few to many changes'], ['tests', 'Named by a test']]);
const READ = 'M3 18L8 6l5 12M5 14h6M15 18l3-7 3 7M16 16h4';
const MORE = 'M5 12h.01M12 12h.01M19 12h.01';
const TURN = 'M4 9h13M13 5l4 4-4 4M20 15H7M11 11l-4 4 4 4';
const { PARTS } = W.S88AtlasScene;
/** the sign of each kind of thing, the same wherever it is: a window, a wave, a wrench, a tick, a page */
const SIGNS = /** @type {Record<string, string>} */ ({ ui: 'M4 5h16v14H4zM4 9.500h16', code: 'M4 5h16v14H4zM4 9.500h16', engine: 'M3 12h3l3-7 5 14 3-7h4', vendor: 'M3 12h3l3-7 5 14 3-7h4', tools: 'M14.500 6.500a4 4 0 015-1.500l-2.500 2.500 2 2 2.500-2.500a4 4 0 01-5.500 5l-7 7a1.800 1.800 0 01-2.500-2.500l7-7a4 4 0 011-3z', data: 'M14.500 6.500a4 4 0 015-1.500l-2.500 2.500 2 2 2.500-2.500a4 4 0 01-5.500 5l-7 7a1.800 1.800 0 01-2.500-2.500l7-7a4 4 0 011-3z', tests: 'M5 12.500l4.500 4.500L19 7', docs: 'M6 3h8l4 4v14H6zM9 12h6M9 16h6' });
/** @type {Map<string, string>} */
const signs = new Map();
const icon = (/** @type {string} */ like) => SIGNS[like] || '';
/** the same as a picture, for a list */
const signed = (/** @type {string} */ like, /** @type {string} */ ink) => { if (!SIGNS[like]) return ''; const k = like + ink; let u = signs.get(k); if (!u) signs.set(k, u = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="${ink}" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="${SIGNS[like]}"/></svg>`)); return u; };
const FROM = new URLSearchParams(location.search).get('from') || 'atlas/', KEY = invitation();
/** @type {import('./lib/atlas/source-http.js').HttpSource & { likes?: Sort[] }} */
const source = W.S88AtlasSourceHttp.create({ base: FROM, token: KEY });
/** The key of an invitation (`atlas.html?key=...`). It is taken out of the address at once and kept for this tab, so that
 * an address that is copied, or seen on a screen that is shared, does not let its reader in under this person's name */
function invitation() {
  const at = new URL(location.href), name = 's88.atlas.key ' + FROM, given = at.searchParams.get('key');
  try {
    if (!given) return sessionStorage.getItem(name) || '';
    sessionStorage.setItem(name, given);
  } catch { return given || ''; /* (no storage: it stays in the address, or a reload would lose it) */ }
  at.searchParams.delete('key');
  history.replaceState(history.state, '', at);
  return given;
}
/** what the space says of itself: its name, what its sizes count, whose it is, how it can be coloured and turned
 * @type {{ title?: string, unit?: string, credit?: string, layers?: string[], turns?: boolean, langs?: Record<string, string> }} */
let about = {};
/** the ways this space can be coloured. One that says nothing of it has them all */
const layers = () => LAYERS.filter(([v]) => !v || !about.layers || about.layers.includes(v));
fetch(FROM.replace(/\/?$/, '/manifest.json'), KEY ? { headers: { Authorization: 'Bearer ' + KEY } } : undefined).then(r => r.json()).then((/** @type {{ likes?: Sort[], about?: typeof about }} */ q) => {
  source.likes = q.likes || [];
  about = q.about || {};
  if (about.langs) Object.assign(LANG, about.langs);
  if (reads?.mode === 'browser') reads.update();
  if (about.title) document.title = about.title;
  key = keyNow = '';
  paintBar();
  paintKey();
}).catch(() => {});

// ---- what is open. A document is a page, a list of like things is a table, and anything can be seen as the text it is
/** @type {Map<string, Promise<void>>} */ const loaded = new Map();
/** a script that is only wanted now and then @param {string} src */
function script(src) {
  let p = loaded.get(src);
  if (!p) loaded.set(src, p = new Promise((/** @type {(v: void) => void} */ done, fail) => document.head.append(h('script', { src, onload: () => done(), onerror: () => { loaded.delete(src); fail(Error('no ' + src)); } }))));
  return p;
}
const endOf = (/** @type {string} */ id) => (fileOf(id).split('.').pop() || '').toLowerCase();
/** the view that is made for a kind of file, where there is one */
const madeFor = (/** @type {string} */ id) => endOf(id) === 'md' ? 'page' : ['json', 'csv', 'tsv'].includes(endOf(id)) && W.S88AtlasData ? 'data' : /^(js|mjs|cjs|jsx|ts|mts|cts|tsx|css)$/.test(endOf(id)) ? 'code' : '';
/** whether files are shown as the text they are, though there is a view for them */ let plain = false;
/** what is mounted now, to be mounted again another way @type {(() => void) | null} */ let again = null;
const film = W.S88AtlasStrip.create({ pick: (/** @type {string} */ id) => map.run('lock.swap', { id }), preview: async (/** @type {string} */ id) => { const url = source.picture && source.picture(id); return url ? { url } : source.content(id, 0); } });

/** from a file to what it names, as a place on the map @param {string} from @param {string} href */
function near(from, href) {
  const to = decodeURI(href.replace(/[?#].*$/s, '')), l = to.startsWith('/') ? [] : from.split('/').slice(0, -1);
  if (!to) return null;
  for (const q of to.split('/')) { if (q === '..') { if (!l.length) return null; l.pop(); } else if (q && q !== '.') l.push(q); }
  return /\.\w+$/.test(l[l.length - 1] || '') ? 'f:' + l.join('/') : null;
}
/** opens a thing from inside another: beside it at once, and elsewhere by the map */
function follow(/** @type {string} */ id) {
  if (browsing()) { map.go(id); return; }
  if (map.run('lock.swap', { id }) !== false) return;
  map.run('lock.close');
  const w = setInterval(() => { if (map.lock.state === 'free') { clearInterval(w); map.go(id, { lock: true }); } }, 30);
}

function viewer(/** @type {{ id: string, name: string, note: string }} */ n, /** @type {HTMLElement} */ box,
  /** @type {Atlas} */ map, preview = false) {
  // In Browser the columns already show the neighbours. Leave focus there
  // even when a slow document finishes loading after a new selection.
  const inner = h('div', { class: 'vw-in' });
  const el = h('div', { class: 'vw' }, preview ? null : film.el, inner);
  /** @type {Open | null} */ let now = null;
  let gone = false, of = n.id, at = -1;
  for (const id of [n.id, n.id + '~written']) if (map.space.failed(id)) map.space.retry(id); /* (opened again, it is asked for again) */
  const beside = () => film.show([...map.model.beside()], of);
  const open = async () => {
    if (now) now.close();
    inner.replaceChildren();
    now = null;
    const t = map.space.text(n.id, 0, 0);
    if (t.total < 0 && !t.failed) { setTimeout(() => { if (!gone) open(); }, 20); return; }
    if (t.whole) { of = t.whole; at = t.at ?? -1; }
    if (!preview) beside();
    if (t.sheet && !plain) {
      now = W.S88AtlasSheetView.mount(inner, { sheet: t.sheet, u: map.model.set.type, ground: map.model.set.ground, focus: !preview, go: (/** @type {string} */ p) => follow('f:' + p) });
      return;
    }
    const made = t.type === 'text' && !plain ? madeFor(of) : '', how = made !== 'code' ? made : t.data && of === n.id ? 'values' : '';
    if (how) try {
      if (how === 'values') { now = show(t.data); return; }
      if (how === 'page') await script('vendor/tlo/doc.js');
      const lines = await all(of + (how === 'data' ? '~written' : ''));
      if (gone) return;
      now = how === 'page' ? page(lines) : show(rowsOf(lines.join('\n'), endOf(of)));
      return;
    } catch (e) { if (gone) return; console.warn('shown as text:', e); inner.replaceChildren(); }
    now = lines(n, inner, map, !preview);
  };
  /** every line of a text */
  const all = async (/** @type {string} */ id) => {
    for (let i = 0; !gone && i < 600; ++i) {
      const t = map.space.text(id, 0, Math.max(0, map.space.text(id, 0, 0).total - 1));
      if (t.failed) throw Error('it did not come');
      if (t.total >= 0) { let k = 0; while (k < t.total && t.lines[k] != null) ++k; if (k >= t.total) return t.lines.slice(0, t.total); }
      await new Promise(r => setTimeout(r, 20));
    }
    throw Error('it did not come');
  };
  const page = (/** @type {string[]} */ l) => {
    const file = fileOf(of), v = W.S88AtlasDoc.mount(inner, {
      reader: W.TLODoc, text: l.join('\n'), name: n.name, at, focus: !preview,
      top: places.get(of + ' page'), go: follow, ways: {
      link: (/** @type {string} */ href) => { if (href.startsWith('#')) return { href }; const id = near(file, href); return id ? { href: '#in/' + encodeURIComponent(id), id } : null; },
      picture: (/** @type {string} */ src) => { const id = near(file, src); return id && source.picture ? source.picture(id) : null; },
    } });
    return { close() { if (at < 0) places.set(of + ' page', v.top); v.close(); } };
  };
  const show = (/** @type {unknown} */ value) => W.S88AtlasData.mount(inner, { value, name: n.name, at: keysOf(n.id), u: map.model.set.type, ground: map.model.set.ground });
  box.append(el);
  if (!preview) again = open;
  open();
  return { close() { gone = true; if (!preview) again = null; if (now) now.close(); } };
}
/** the keys that lead to a part of a JSON file, from its place on the map: `j:a.json#/x/[0]/3` (the brackets are a range the map made) */
const keysOf = (/** @type {string} */ id) => id.startsWith('j:') && id.includes('#/') ? id.slice(id.indexOf('#/') + 2).split('/').filter(k => !/^\[\d+\]$/.test(k)).map(k => k.replace(/~1/g, '/').replace(/~0/g, '~')) : [];
/** what a data file holds: rows with names, from the text of one @returns {unknown} */
function rowsOf(/** @type {string} */ text, /** @type {string} */ end) {
  if (end === 'json') return JSON.parse(text);
  const rows = W.S88AtlasStrip.cells(text, end === 'tsv' ? '\t' : ','), [head = [], ...rest] = rows;
  return rest.map(r => Object.fromEntries(head.map((k, i) => [k || 'Column ' + (i + 1), /^-?\d+(\.\d+)?$/.test(r[i] || '') ? Number(r[i]) : r[i] ?? ''])));
}

/** where each file was left @type {Map<string, number>} */
const places = new Map();
/** a file, as text to read (lib/atlas/text-view.js). A part of a file opens the whole of it, there */
function lines(/** @type {{ id: string, name: string, note: string }} */ n, /** @type {HTMLElement} */ box,
  /** @type {Atlas} */ map, focus = true) {
  const as = plain ? '~written' : '';
  let of = n.id;
  const view = W.S88AtlasText.mount(box, {
    focus, name: n.name,
    note: n.note,
    row: Math.ceil(21 * map.model.set.type),
    top: places.get(n.id) ?? 0,
    make: (tag, at, ...kids) => fill(document.createElement(tag), at, kids),
    retry: () => map.space.retry(of + as),
    text(/** @type {number} */ a, /** @type {number} */ b) {
      const t = map.space.text(of + as, a, b);
      if (t.whole) of = t.whole;
      return t;
    },
  });
  return {
    close() {
      if (!view.part) places.set(n.id, view.top);
      view.close();
    },
  };
}

/** what the page adds to the commands of the map @type {import('./lib/command-graph/index.js').Part<{ plain: boolean }, 'page'>} */
const SOURCE = { name: 'page', local: true, state: { plain: false }, commands: { 'view.source': { touch: 'bar', keys: 'V', doc: 'Shows an open document as the text it is written in, or as a page or table again',
  can: c => { const w = c.world; const held = typeof w === 'object' && w !== null && 'held' in w && typeof w.held === 'string' ? w.held : ''; return !!held && !!madeFor(held) || 'Nothing with two views is open'; }, does: c => ({ set: { plain: !c.state.plain }, say: c.state.plain ? 'Laid out to be read' : 'As it is written' }) } } };
/** @type {ReturnType<Parts['access']['mount']> | null} */ let reads = null;
let keyNow = '';
/** @type {Atlas} */ const map = W.map = W.S88Atlas.create($('#map'), { source, icon, address: true, over: (shown, win, map, list) => connections(shown, win, map).concat(people ? people.over(shown, win, list) : []), only: W.S88AtlasScope && W.S88AtlasScope.only, ground: '#f4f3ee', words: { map: 'Map of the system. Arrows move, Enter opens, Escape goes out' },
  /* (what has parts is gone into. It is text when that is asked for: docs/ZUI.md, 16) */ traits: (n, text) => n.more & 2 && (text || !n.parts) ? { width: 960, height: 680, scroll: 'both', zoom: 'none' } : null, mount: viewer, use: [SOURCE], moved: () => { paintBar(); paintKey(); }, told: t => reads && reads.announce({ message: t }) });
/** who is here, what is said of a thing, and what is being done (docs/ZUI.md, 9) @type {ReturnType<Parts['peopleView']['mount']> | null} */ let people = null;
try { people = W.S88AtlasPeople.mount(map, source, () => whereNow()?.id ?? ''); } catch (e) { console.warn('no people:', e); }
map.model.engine.on(() => { const s = map.model.engine.slice('page'); const now = typeof s === 'object' && s !== null && 'plain' in s && Boolean(s['plain']); if (now !== plain) { plain = now; if (again) again(); paintBar(); } });
map.el.addEventListener('atlas-ready', () => { const w = () => { paintBar(); if (map.moving) requestAnimationFrame(w); }; requestAnimationFrame(w); });
reads = W.S88AtlasAccess.mount(map.el, map, {
  running: rows => people?.runningText(rows),
  sign: signed, unit: () => about.unit || 'lines',
  bar: true,
  preview: (n, box, map, choose) => n.more & 2 ? viewer(n, box, map, true) : small(n, box, choose)
});
const LANG = /** @type {Record<string, string>} */ ({ js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', ts: 'TypeScript', css: 'CSS', json: 'JSON', md: 'Markdown', html: 'HTML', py: 'Python', cpp: 'C++', hpp: 'C++', cc: 'C++', h: 'C++', c: 'C', mm: 'Objective-C++', sh: 'Shell', cmake: 'CMake', yml: 'YAML', txt: 'text' });
/** the file a thing is, or is in */ const fileOf = (/** @type {string} */ id) => /^(?:f:|s:|j:)([^#]+)/.exec(id)?.[1] || '';
/** the language of what a thing is in, by its file */ const langOf = (/** @type {Place} */ n) => LANG[(/^(?:f:|s:|j:)([^#]+)/.exec(n.id)?.[1]?.split('.').pop() || '').toLowerCase()] || 'a file';
/** the kinds, as the key to the colors: pressing one lights it everywhere */
function paintKey() {
  const k = $('#key'); if (!k || !map) return; const l = map.model.likes, inn = locked(), n = inn && map.scene.of(inn), t = inn ? map.space.text(inn, 0, 0) : null, fact = n ? n.size && !n.id.startsWith('j:') ? W.S88AtlasScene.count(n.size) + (n.note === 'KB' ? ' KB' : ' ' + (about.unit || 'lines') + (n.note ? ', ' + n.note : '')) : n.note : '';
  const scope = map.model.set.scope;
  const activity = scope?.running ? 'Running' : scope?.doing ? 'Being worked on' : '';
  const now = [activity, map.model.lit?.total, inn, fact, t && t.note, map.model.set.like, map.model.set.layer, l.length, map.model.set.links ? linksOf + !!linked : ''].join('|'); const had = document.activeElement instanceof HTMLElement && k.contains(document.activeElement) ? document.activeElement.dataset['k'] : null;
  // Inside a file the key says what its parts are, in the same place: one can always tell how deep one is
  const cols = browsing() && !inn;
  /** @type {Place | null | undefined} */
  const at = inn || cols ? null : whereNow();
  const deep = at && (PARTS[at.kind ?? ''] || at.parts && LANG[(at.name.split('.').pop() || '').toLowerCase()]) ? at : null, seen = deep ? [...new Set(map.scene.shown.filter(s => fileOf(s.id) === fileOf(deep.id)).map(s => s.kind))].filter(q => PARTS[q]) : []; const now2 = now + '|' + browsing() + (deep ? deep.id + seen.join() : ''); if (now2 === keyNow) return; keyNow = now2;
  if (activity && !inn && !cols) {
    k.replaceChildren(h('button', { type: 'button', 'data-k': 'activity',
      onclick: () => map.run('see.all') }, activity + ' (' + (map.model.lit?.total ?? '…') + ') ×'),
      h('span', { class: 'gap' }), zoomer(LESS, 'out', 1 / 1.6), zoomer(PLUS, 'in', 1.6));
  } else if (deep && !map.model.set.links) k.replaceChildren(h('span', { class: 'fact in' }, 'Inside ' + langOf(deep)), ...Object.entries(PARTS).filter(([q]) => seen.includes(q)).map(([, [g, c, w]]) => h('span', { class: 'part', style: `--p:${c}` }, h('b', { 'aria-hidden': 'true' }, g), w)), h('span', { class: 'gap' }), zoomer(LESS, 'out', 1 / 1.6), zoomer(PLUS, 'in', 1.6));
  else if (cols) k.replaceChildren(...l.map(q => h('span', { class: 'kind', style: `--c:${q.color}` }, pic(SIGNS[q.id] || ''), q.name)), h('span', { class: 'gap' }), h('span', { class: 'fact wide' }, about.credit || ''));
  else if (inn) k.replaceChildren(h('span', { class: 'fact' }, [fact, t && t.note].filter(Boolean).join(', ')));
  else if (map.model.set.links) k.replaceChildren(...[tiesButton(), h('span', { class: 'gap' }), h('button', { type: 'button', class: 'as', 'data-k': 'untie', onclick: () => map.run('see.links', { on: false }) }, 'Hide connections')].filter(q => q != null));
  else k.replaceChildren(...l.map(q => h('button', { type: 'button', 'data-k': 'k' + q.id, 'aria-pressed': String(map.model.set.like === q.id), title: about.title ? `${q.name}: ${q.n}` : `${q.name}, in ${q.n} products`, style: `--c:${q.color}`, onclick: () => { map.run('see.like', { like: q.id }); paintKey(); } }, pic(SIGNS[q.id] || ''), q.name)), h('span', { class: 'gap' }), about.credit ? h('span', { class: 'fact wide' }, about.credit) : '',
    layers().length < 2 ? '' : h('select', { class: 'wide', 'data-k': 'layer', 'aria-label': 'What the colors say', onchange: e => { if (e.target instanceof HTMLSelectElement) map.color(e.target.value); } }, layers().map(([v, w]) => { const o = h('option', { value: v }, w); if (v === map.model.set.layer) o.setAttribute('selected', ''); return o; })), zoomer(LESS, 'out', 1 / 1.6), zoomer(PLUS, 'in', 1.6));
  if (had) { const e = k.querySelector(`[data-k="${had}"]`); if (e instanceof HTMLElement) e.focus(); }
}

// ---- the bar: where you are is the way out of it too
/** THE MAP, SMALL: what holds other things is shown in the browser as it is on the map, and a press in it goes there. There is one, and it is kept
 * @type {{ el: HTMLElement, map: Atlas, choose: (id: string) => void, at: string } | null} */ let little = null;
function small(/** @type {{ id: string }} */ n, /** @type {HTMLElement} */ box, /** @type {(id: string) => void} */ choose) {
  if (!little) {
    const el = h('div', { class: 'browser-map' });
    const l = little = { el, choose, at: '', map: W.S88Atlas.create(el, { source, icon, ground: '#f4f3ee', likes: [...map.model.likes], words: { map: 'What is in it' }, traits: () => null, moved: m => { const id = m.chosen; if (id && l.at && id !== l.at) { l.at = id; setTimeout(() => l.choose(id)); } } }) };
    // (the columns say all of it in words)
    el.setAttribute('aria-hidden', 'true');
    el.tabIndex = -1;
  }
  const l = little;
  l.choose = choose;
  l.at = '';
  box.append(l.el);
  l.map.run('type.size', { times: map.model.set.type });
  l.map.run('type.ground', { name: map.model.set.ground });
  l.map.go(n.id, { now: true, share: 1 }).then(() => { l.at = n.id; });
  return { close() { l.at = ''; l.el.remove(); } };
}
let finding = false, key = '', live = false;
/** @type {readonly Hit[]} */ let hits = [];
let pickAt = 0, asking = 0;
/** @type {(() => void) | null} */ let stopFind = null;
/** the columns are shown, and not the map */ function browsing() { return reads?.mode === 'browser'; }
/** what is open, or '' */ function locked() { return map.lock.state === 'locked' || map.lock.state === 'pulling' ? map.lock.id ?? '' : ''; }
/** @returns {Place[]} */ function trail() {
  if (browsing() && reads?.path?.length) return reads.path;
  const inn = locked();
  /** @type {Place[]} */
  const out = [];
  /** @type {Place | null | undefined} */
  let q = inn ? map.scene.of(inn) || { id: inn, name: inn.split('/').pop() ?? '' } : whereNow();
  for (; q; q = 'up' in q && q.up ? map.scene.of(q.up) : null) out.unshift(q);
  return out.length ? out : [{ id: source.root, name: 'System' }];
}
/** the thing the window is about: the one at its middle, or what holds it when that is only a part of what is to be seen */
function whereNow() { if (browsing()) return reads?.path?.at(-1); const c = map.chosen && map.scene.of(map.chosen); if (c && c.kind !== 'bundle' && Math.max(c.w / map.size.w, c.h / map.size.h) > 0.5) return c; const r = map.scene.of(map.space.source.root); if (r && r.w <= map.size.w * 1.02 && r.h <= map.size.h * 1.02) return r; let n = map.facing(); while (n && n.up && Math.max(n.w / map.size.w, n.h / map.size.h) < 0.7) n = map.scene.of(n.up); return n; }
/** @type {Place[]} */ let lastTrail = [];
// (the rows of the key wrap, and the map begins under them)
if ($('#key')) new ResizeObserver(([e]) => { const px = e?.borderBoxSize[0]?.blockSize; if (px) document.documentElement.style.setProperty('--keys', px + 'px'); }).observe($('#key'));
function paintBar() {
  // (the bars are on the same ground as the map)
  document.documentElement.dataset['ground'] = map.model.set.ground;
  if (people) people.update(); if (finding) return; const l = locked() && lastTrail.at(-1)?.id === locked() ? lastTrail : trail(), k = l.map(q => q.id + ' ' + q.name).join('|') + !!locked() + map.model.set.layer + live + plain + map.model.set.turn + reads?.mode + !!people; if (k === key) return; key = k; lastTrail = l; const n = l[l.length - 1]; if (!n) return; const kind = PARTS[n.kind ?? ''], inn = locked(), partly = !!n.parts, had = document.activeElement instanceof HTMLElement && bar.contains(document.activeElement) ? document.activeElement.dataset['k'] : null;
  bar.className = 'ab';
  /** @type {(HTMLElement | null)[]} */
  const barItems = [h('button', { class: 'sq', 'data-k': 'up', type: 'button', 'aria-label': inn ? 'Close and return to the map' : 'Up', title: inn ? 'Close (Escape)' : 'Up (Escape)', onclick: () => { if (inn || !browsing()) map.run('back'); else { const up = l.at(-2); if (up) map.go(up.id, { now: true }); } } }, pic(inn ? CLOSE : UP)),
    h('nav', { class: 'where', 'aria-label': 'Where' }, l.flatMap((q, i) => { const part = PARTS[q.kind ?? '']; return [i ? h('i', { 'aria-hidden': 'true' }, '/') : null, h('button', { type: 'button', 'data-k': 'w' + i, title: part ? part[2] + ' ' + q.name : q.name, 'aria-current': i === l.length - 1 ? 'true' : null, onclick: () => { if (locked()) { map.run('lock.close'); if (i < l.length - 1) { const w = setInterval(() => { if (map.lock.state === 'free') { clearInterval(w); map.go(q.id); } }, 30); } } else map.go(q.id); } }, part ? h('b', { class: 'sig', style: `--p:${part[1]}`, 'aria-hidden': 'true' }, part[0]) : null, q.name)]; })),
    kind || partly && LANG[(n.name.split('.').pop() || '').toLowerCase()] ? h('span', { class: 'what' }, kind ? kind[2] : LANG[(n.name.split('.').pop() || '').toLowerCase()] + ' file') : null,
    (n.more ?? 0) & 2 && (partly) && !(browsing() && !inn) ? h('button', { class: 'as', 'data-k': 'as', type: 'button', title: inn ? 'Back to its parts (Escape)' : 'As text (F)', onclick: () => map.run(inn ? 'lock.close' : 'choose.file', inn ? undefined : { id: n.id }) }, inn ? 'Map' : 'File') : null,
    inn && (madeFor(n.id) || map.space.text(n.id, 0, 0).sheet) ? h('button', { class: 'as', 'data-k': 'plain', type: 'button', 'aria-pressed': String(plain), title: 'The text as it is written (V)', onclick: () => map.run('view.source') }, 'Source') : null,
    inn || browsing() || about.turns === false ? null : h('button', { class: 'sq', 'data-k': 'turn', 'data-wide': true, type: 'button', 'aria-pressed': String(!!map.model.set.turn), 'aria-label': 'Turn the map: by product or by kind', title: map.model.set.turn ? 'By product (T)' : 'By kind (T)', onclick: () => map.run('see.turn') }, pic(TURN)),
    inn || browsing() ? null : h('button', { class: 'sq', 'data-k': 'read', type: 'button', 'aria-label': 'Read as a list, larger type, other grounds', title: 'As a list', onclick: () => reads?.show(reads.mode === 'map' ? 'tree' : 'map') }, pic(READ)),
    browsing() && !inn ? h('button', { class: 'as', 'data-k': 'tomap', type: 'button', title: 'This place on the map', onclick: () => { const id = map.chosen; reads?.show('map'); if (id) map.go(id, { now: true }); } }, 'Map') : null,
    h('button', { class: 'sq', 'data-k': 'find', type: 'button', 'aria-label': 'Find', title: 'Find (/)', onclick: () => find(true) }, pic(FIND)),
    inn ? null : h('button', { class: 'sq dots', 'data-k': 'more', type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': String(!!more), 'aria-label': 'More', title: 'More', onclick: openMore }, pic(MORE))];
  bar.replaceChildren(...barItems.filter(q => q != null)); if (people) bar.insertBefore(people.button, bar.querySelector('[data-k=more]'));
  if (had) { const e = bar.querySelector(`[data-k="${had}"]`); if (e instanceof HTMLElement) e.focus(); }
}
const zoomer = (/** @type {string} */ d, /** @type {string} */ way, /** @type {number} */ f) => h('button', { class: 'sq zoom ' + way, 'data-k': 'z' + way, type: 'button', 'aria-label': 'Zoom ' + way, onclick: () => map.run(f > 1 ? 'eye.closer' : 'eye.farther') }, pic(d));

// ---- find: what is found is lit where it is, and the rest goes pale
/** the way to a thing that was found, in words: its product always, and then what is between */
function wayOf(/** @type {Hit} */ q) {
  /** @type {string[]} */ const said = [];
  const ids = q.path.slice(1), first = ids[0]?.replace(/^\w+:/, '').split('/')[0] ?? '';
  for (const id of ids) {
    const w = id.replace(/^\w+:/, '').split(/[/#]/).pop();
    if (w && w !== said[said.length - 1]) said.push(w);
  }
  if (first && said[0] !== first) said.unshift(first);
  return said.map(w => /^[a-z]+$/.test(w) ? w.charAt(0).toUpperCase() + w.slice(1) : w).join(' / ');
}
function find(/** @type {boolean} */ on) {
  finding = on;
  key = '';
  hits = [];
  pickAt = 0;
  stopFind?.();
  stopFind = null;
  ++asking;
  closeMore();
  if (!on) { map.find(null); paintBar(); $('#map').focus(); return; }
  const inp = /** @type {HTMLInputElement} */ (h('input', { class: 'field', type: 'search', 'aria-label': 'Find', placeholder: 'A file, a function, a sound', autocomplete: 'off', spellcheck: 'false' }));
  const list = h('ul', { class: 'hits', role: 'listbox', 'aria-label': 'Found' }), none = h('div', { class: 'none', role: 'status' });
  const tell = (/** @type {string} */ t) => { none.textContent = t; none.hidden = !t; };
  const show = () => {
    list.replaceChildren(...hits.map((q, i) => h('li', {}, h('button', { type: 'button', role: 'option', 'aria-selected': String(i === pickAt), onclick: () => visit(q) },
      source.picture(q.id) ? h('img', { src: source.picture(q.id), alt: '', loading: 'lazy' }) : null, q.name, h('small', {}, wayOf(q))))));
    const e = list.querySelector('[aria-selected=true]');
    if (e) e.scrollIntoView({ block: 'nearest' });
  };
  const visit = async (/** @type {Hit} */ q) => {
    find(false);
    const mine = asking;
    map.find([q.id]);
    if (locked()) {
      map.run('lock.close');
      while (map.lock.state !== 'free') await new Promise(r => setTimeout(r, 30));
    }
    await map.go(q.id);
    setTimeout(() => { if (mine === asking) map.find(null); tiedNow = ''; }, 1800);
  };
  const search = W.S88AtlasFind.create(t => source.search(t, 60),
    (state, rows) => {
      hits = rows;
      pickAt = 0;
      map.find(state === 'found' || state === 'empty' ? hits.map(q => q.id) : null);
      show();
      tell(state === 'looking' ? 'Looking…' : state === 'failed' ? 'The search did not load. Type again to retry'
        : state === 'empty' ? 'No matches in System' : '');
    });
  stopFind = search.stop;
  inp.addEventListener('input', () => search.look(inp.value));
  inp.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); find(false); }
    else if (e.key === 'Enter') { const hit = hits[pickAt]; if (hit) { e.preventDefault(); visit(hit); } }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      pickAt = Math.max(0, Math.min(hits.length - 1, pickAt + (e.key === 'ArrowDown' ? 1 : -1)));
      show();
    }
  });
  bar.className = 'ab finding';
  bar.replaceChildren(h('button', { class: 'sq', type: 'button', 'aria-label': 'Done', onclick: () => find(false) }, pic(CLOSE)), inp, list, none);
  tell('');
  inp.focus();
}

// ---- More: what is done now and then, at the top too, with its words. Each is a command, and is there when it can be done
/** @type {HTMLElement | null} */ let more = null;
function closeMore() { if (more) { more.remove(); more = null; key = ''; } }
function openMore() {
  if (more) { closeMore(); paintBar(); return; }
  const m = map.model;
  const item = (/** @type {string} */ words, /** @type {string} */ id, /** @type {import('../types/data.js').Json} */ args = {}, /** @type {boolean | null} */ on = null) => {
    const c = m.commands.get(id), can = m.can(id, args);
    return h('button', { type: 'button', role: on == null ? 'menuitem' : 'menuitemcheckbox', 'aria-checked': on == null ? null : String(on), disabled: can !== true, title: can === true ? c?.command.doc : String(can), onclick: () => { closeMore(); map.run(id, args); paintBar(); paintKey(); } },
      h('span', {}, words), c?.keys[0] && !phone.matches ? h('kbd', {}, c.keys[0].replace('Mod+', '\u2318')) : null);
  };
  const group = (/** @type {string} */ name, /** @type {(Kid | readonly Kid[])[]} */ ...l) => h('div', { role: 'group', 'aria-label': name }, h('p', { 'aria-hidden': 'true' }, name), ...l);
  showMore([
    group('Go', item('All of it', 'eye.home'), item('Undo', 'undo')),
    group('Show', item('Connections', 'see.links', {}, m.set.links),
      about.turns === false ? '' : item('Grouped by kind', 'see.turn', {}, !!m.set.turn),
      ...(/** @type {const} */ ([['tree', 'Outline'], ['card', 'One at a time'], ['browser', 'Browser']]))
        .map(([mode, name]) => h('button', { type: 'button', role: 'menuitem',
          onclick: () => { closeMore(); reads?.show(mode); } }, h('span', {}, name)))),
    people && !people.button.hidden ? group('Activity',
      item('Being worked on', 'see.scope', { scope: { doing: true }, calm: 'lit' }),
      item('Running', 'see.scope', { scope: { running: true }, calm: 'lit' })) : null,
    group('Reading', item('Larger type', 'type.larger'), item('Smaller type', 'type.smaller'), ...(/** @type {const} */ ([['paper', 'On paper'], ['white', 'On white'], ['black', 'On black']])).map(([name, w]) => item(w, 'type.ground', { name }, m.set.ground === name))),
    layers().length > 1 ? group('Colors say', ...layers().map(([v, w]) => item(w, 'see.layer', { name: v }, m.set.layer === v))) : null,
    about.credit ? h('p', { class: 'credit' }, about.credit) : null].filter(q => q != null), 'More');
}
/** a list of things to press, under the bar. Arrows go along it, and Escape closes it */
function showMore(/** @type {readonly Kid[]} */ kids, /** @type {string} */ name) {
  more = h('div', { class: 'more', role: 'menu', 'aria-label': name }, kids);
  document.body.append(more);
  more.addEventListener('keydown', e => {
    const l = /** @type {HTMLElement[]} */ ([.../** @type {HTMLElement} */ (more).querySelectorAll('button:not([disabled])')]), i = l.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    if (e.key === 'Escape') { closeMore(); paintBar(); const b = bar.querySelector('[data-k=more]'); if (b instanceof HTMLElement) b.focus(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length]?.focus();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  key = '';
  paintBar();
  const f = more.querySelector('button:not([disabled])');
  if (f instanceof HTMLElement) f.focus();
}
addEventListener('pointerdown', e => { if (more && !more.contains(/** @type {Node} */ (e.target)) && !/** @type {HTMLElement} */ (e.target).closest('[data-k=more]')) { closeMore(); paintBar(); } }, true);

// ---- connections of the chosen thing: asked for when they are to be seen, lit in their places, and all of them in a list at the top
/** @type {Links | null} */ let linked = null;
let linksOf = '', tiedNow = '';
function connections(/** @type {readonly Shown[]} */ shown, /** @type {{ w: number, h: number }} */ win, /** @type {Atlas} */ map) {
  const m = map.model, c = m.set.links && m.chosen ? m.scene.of(m.chosen) : null, of = c && c.kind !== 'bundle' && c.depth > 0 ? c.id : '';
  if (of !== linksOf) {
    linksOf = of;
    linked = null;
    if (of) source.links(of).then(l => { if (linksOf === of) { linked = l; keyNow = ''; map.wake(); } }, () => { if (linksOf === of) m.say('The connections did not load'); });
  }
  const ties = linked ? W.S88AtlasTies.near(linked, new Map(shown.map(s => [s.id, s])), of) : [];
  const lit = linked ? [of, ...ties.map(t => t.id)] : [], now = lit.join('\n');
  if (now !== tiedNow && !finding) { tiedNow = now; 
    /** what holds a lit thing, however far up @type {Record<string, number>} */ const under = {};
    for (const id of lit) for (let s = m.scene.of(id); s && s.up; s = m.scene.of(s.up)) under[s.up] = (under[s.up] || 0) + 1;
    queueMicrotask(() => map.find(lit.length ? lit : null, under));
  }
  return W.S88AtlasTies.draw(shown, win, ties, { unit: m.unit, ground: m.set.ground, top: m.top, measure: map.draw.measure });
}
/** whether a thing is the chosen one, or in it */
const inChosen = (/** @type {string} */ id) => {
  const bare = (/** @type {string} */ q) => q.replace(/^\w+:/, '');
  return id === linksOf || bare(id).startsWith(bare(linksOf) + '/') || bare(id).startsWith(bare(linksOf) + '#');
};
/** the button that says how many, and opens the list */
function tiesButton() {
  if (!map.model.set.links) return null;
  if (!linksOf) return h('span', { class: 'fact' }, 'Choose something to see what it is connected to');
  if (!linked) return h('span', { class: 'fact' }, 'Looking for connections');
  const l = W.S88AtlasTies.all(linked, inChosen);
  if (!l.uses.length && !l.used.length) return h('span', { class: 'fact' }, 'Connected to nothing');
  return h('button', { type: 'button', class: 'ties', 'data-k': 'ties', 'aria-haspopup': 'menu', onclick: () => tiesList(l) }, `Uses ${l.uses.length}, used by ${l.used.length}`);
}
function tiesList(/** @type {{ uses: End[], used: End[] }} */ l) {
  closeMore();
  const row = (/** @type {End} */ q) => {
    const [file = '', part] = q.id.replace(/^\w+:/, '').split('#'), name = part || file.split('/').pop();
    return h('button', { type: 'button', role: 'menuitem', onclick: () => { closeMore(); map.go(q.id); } }, h('span', {}, name, h('small', {}, part ? file : file.split('/').slice(0, -1).join(' / '))), h('small', {}, q.kinds.join(', ')));
  };
  const group = (/** @type {string} */ name, /** @type {End[]} */ of) => of.length ? h('div', { role: 'group', 'aria-label': name }, h('p', { 'aria-hidden': 'true' }, name), ...of.slice(0, 100).map(row), of.length > 100 ? h('p', {}, `and ${of.length - 100} more`) : null) : null;
  showMore([group(`Uses ${l.uses.length}`, l.uses), group(`Used by ${l.used.length}`, l.used)], 'Connections');
}
addEventListener('keydown', e => {
  if (!locked() || /** @type {HTMLElement} */ (e.target).closest('input, select, textarea')) return;
  const c = e.altKey && !e.metaKey && !e.ctrlKey ? (e.key === 'ArrowRight' ? 'lock.next' : e.key === 'ArrowLeft' ? 'lock.before' : '') : (e.key === 'v' || e.key === 'V') && !e.metaKey && !e.ctrlKey && !e.altKey ? 'page:view.source' : '';
  if (c && map.run(c) !== false) { e.preventDefault(); e.stopPropagation(); }
}, true);
addEventListener('keydown', e => { if (e.key === '/' && !finding && !/** @type {HTMLElement} */ (e.target).closest('input, select')) { e.preventDefault(); find(true); } });


// The bar follows the eye: after a frame of the map or a change of the reading view, a few times a second at most, and not at all at rest
let painting = 0;
const paintSoon = () => { painting ||= setTimeout(() => { painting = 0; paintBar(); paintKey(); }, 160); };
map.watch(paintSoon);
map.el.addEventListener('atlas-view', paintSoon); // (a reading view was shown)
paintBar();
// a new person is told once that there is something inside
try { if (!localStorage.getItem('s88.atlas.seen')) { const t = h('div', { class: 'tip' }, matchMedia('(pointer: coarse)').matches ? 'Pinch to see inside' : 'Scroll with a pinch, or press +, to see inside'); document.body.append(t); const z = () => map.ready ? map.view.z : 0; let z0 = 0; const w = map.watch(() => { if (!z0) z0 = z(); else if (z() > z0 * 1.3 || locked()) { w(); t.remove(); localStorage.setItem('s88.atlas.seen', '1'); } }); } } catch { /* no storage: no tip */ }
})();
