// @ts-check
// The same ids as the map, in reading order. Only mount needs a page. MIT
import * as A from './math.js';
import * as Columns from './columns-view.js';
import { PARTS } from './scene.js';
/** @typedef {import('./index.js').Chunk} Chunk */
/** @typedef {import('./index.js').Doing} Doing */
/** @typedef {import('./index.js').Joined & { name?: string }} Joined */
/** @typedef {import('./index.js').Note} Note */
/** @typedef {import('./index.js').Rect} Rect */
/** @typedef {import('./atlas.js').Atlas} Atlas */
/** @typedef {{ id: string, name: string }} Ref */
/** A thing in the list. expanded: undefined for what has nothing in it. up, path: what it is in. parts: how much of each color is in it. most: the size of
 * the largest beside it. pending: what is in it is not here
 * @typedef {Ref & { box: Rect, level: number, setsize: number, posinset: number, expanded: boolean | undefined, facts: string, up: string | null,
 *   path: Ref[], siblings: Ref[], children: Ref[], pending: boolean, chosen: boolean, more: number, kind: string, color: string, like: string,
 *   size: number, parts: { size: number, color: string }[], most: number }} Row */
/** what is said of a thing, as far as it is known @typedef {{ name?: string | undefined, facts?: string | undefined }} Known */
/** What has happened, to be said in words. A `type` says which it is, and without one it is the message, or the thing itself
 * @typedef {{ name?: string | undefined, id?: string | undefined, node?: Known | undefined, person?: string | { name: string } | undefined, who?: string | undefined,
 *   error?: string | undefined, reason?: string | undefined, verb?: import('./index.js').Verb | undefined, what?: string | undefined, message?: string | undefined,
 *   facts?: string | undefined, working?: number | undefined, point?: { id: string } | undefined, view?: { id: string } | undefined, locked?: string | undefined }
 *   & ({ type: 'find', total: number, space?: string | undefined } | { type: 'news' | 'only', total: number }
 *   | { type: 'quiet', on: boolean, missed?: number | undefined } | { type: 'follow', on: boolean }
 *   | { type?: 'person' | 'lock' | 'unlock' | 'expand' | 'collapse' | 'loading' | 'failed' | undefined })} Said */
/** @typedef {'map' | 'tree' | 'card' | 'browser'} Mode */
/** what a page tells of itself. u: type times larger @typedef {{ u?: number | undefined, ground?: string | undefined, quiet?: boolean | undefined,
 *   news?: Doing[] | undefined, notes?: Note[] | undefined, joined?: Joined[] | undefined }} Told */
/** type: what a button for larger type is called, from its text and how large it is now
 * @typedef {Partial<Record<'fold' | 'unfold' | 'open' | 'smaller' | 'larger' | 'paper' | 'white' | 'black', string>
 *   & { type: (text: string, u: number) => string } & Columns.Words>} Words */
/** sign: the picture of a kind, as the map draws it. columns: false when there is to be no browser. navigation: the page has its own way from one mode to
 * another, and is told of each. running: what is said of what runs, by id
 * @typedef {Partial<Omit<Columns.Options<Atlas>, 'choose' | 'open' | 'words'>> & { noun?: Record<string, string> | undefined, columns?: boolean | undefined, words?: Words | undefined,
 *   navigation?: ((mode: Mode) => void) | undefined, running?: ((rows: Row[]) => ReadonlyMap<string, string> | null | undefined) | undefined }} Options */

/** what is at a place in a list that has one there @template T @param {readonly T[]} l @param {number} i */
const get = (l, i) => /** @type {T} */ (l[i]);

// Scale room for words along with the words. A touch target has a physical floor,
// and a hairline, a gesture threshold and the world's packing stay in screen or world units.
function size(u = 1) {
  u = Math.max(1, Math.min(4, Number(u) || 1));
  const px = (/** @type {number} */ n) => Math.ceil(n * u);
  /** @type {(n: number, h: number) => [size: number, line: number]} */ const pair = (n, h) => [px(n), px(h)];
  const target = Math.max(44, px(30)), zoom = Math.max(48, target);
  return { u, target, zoom, step: px(4), gap: px(8), group: px(16), column: px(288), measure: '68ch',
    desktop: { bar: target + 2 * px(6), pad: px(12), gap: px(8), outer: px(16) },
    phone: { bar: Math.max(target, px(36)) + 2 * px(4), pad: px(4), gap: px(4), outer: px(12),
      inset: px(12), reserve: zoom + 2 * px(12), footer: zoom + 2 * px(4) },
    breakpoint: px(820), icon: px(20), action: Math.max(44, px(24)), row: target, input: target,
    far: pair(11, 14), farMax: pair(14, 18), heading: pair(16, 20), fact: pair(12, 16),
    control: pair(14, 20), reading: pair(16, 24), code: pair(14, 21), title: pair(20, 26),
    omit: 1, markRoom: px(16), mark: px(12), clearance: px(4), inset: px(8), band: px(24),
    near: 160 * u, back: 137.6 * u, short: px(20), bars: px(7), words: px(9),
    meter: pair(32, 6), focus: 3, ringGap: 2, travel: 8 };
}

const join = (/** @type {readonly (string | number | false | null | undefined)[]} */ a) => a.filter(Boolean).join(', ');
const count = (/** @type {number | string} */ n, /** @type {string} */ word, plural = word + 's') => n + ' ' + (n === 1 ? word : plural);
/** @param {Ref} n @returns {Ref} */
const ref = n => ({ id: n.id, name: n.name });
/** @param {Chunk} c @param {number} i */
function facts(c, i) {
  const id = get(c.ids, i), kind = get(c.kinds, get(c.kind, i)), n = get(c.size, i), note = get(c.notes, i);
  // Size mixes units in the system index. Never call an aggregate a file count.
  if (id === 'song' || id.startsWith('song/')) {
    if (kind === 'note') return 'velocity ' + n;
    return join([n && count(n, kind === 'region' ? 'note' : 'bar'), note]);
  }
  if (note === 'KB') return n + ' KB';
  if (id.startsWith('j:')) return note;
  if (kind === 'part' || kind === 'role') return join([n && count(n.toLocaleString('en-US'), 'line'), note]);
  return join([n && (get(c.more, i) & 2) && /^(f:|s:)/.test(id) && count(n, 'line'), note || kind]);
}

// A cut appears twice in storage. Its entry in the outer chunk owns the name,
// position and parent. Only the child list comes from the inner chunk.
/** @param {{ source: { root: string }, peek: (id: string) => import('./space.js').Held | null }} space
 * @param {{ expanded?: ReadonlySet<string> | undefined, of?: ((id: string) => { up: string | null } | null) | undefined } | null} scene @param {string | null} chosen */
function tree(space, scene, chosen) {
  const held = space.peek(space.source.root);
  /** @type {Row[]} */ const rows = [];
  if (!held) return rows;
  const open = scene && scene.expanded, of = scene?.of;
  /** @type {Set<string>} */ const path = new Set();
  for (let s = chosen === null ? null : of?.(chosen); s && s.up; s = of?.(s.up)) path.add(s.up);
  /** @param {import('./space.js').Held} h @param {readonly number[]} indexes @param {Row | null} parent @param {Rect} frame */
  function walk(h, indexes, parent, frame) {
    const c = h.c, siblings = indexes.map(i => ({ id: get(c.ids, i), name: c.names[i] || get(c.ids, i) }));
    const trail = parent ? parent.path.concat(ref(parent)) : [];
    const most = Math.max(1, ...indexes.map(q => c.size[q] || 0));
    indexes.forEach((i, j) => {
      const { id, name } = get(siblings, j), cut = i > 0 && (get(c.more, i) & 1);
      const own = cut ? space.peek(id) : h, k0 = cut ? 0 : i, kids = own ? get(own.kids, k0) : [], o = own?.c;
      const expanded = !own ? false : kids.length ? !open || open.has(id) || path.has(id) : undefined;
      // A neighbour can be just outside the window at the end of a trip.
      // Keep its place for the same directional test the camera uses.
      const k = 4 * i, r = c.rects;
      const box = { x: frame.x + get(r, k) * frame.w, y: frame.y + get(r, k+1) * frame.h,
        w: get(r, k+2) * frame.w, h: get(r, k+3) * frame.h };
      const likeOf = (/** @type {Chunk} */ c, /** @type {number} */ i) => c.likes?.[c.like?.[i] ?? -1] || '';
      /** @type {Row} */ const row = { id, name, box, level: trail.length + 1, setsize: siblings.length, posinset: j + 1,
        expanded, facts: facts(c, i), up: parent && parent.id, path: trail, siblings,
        children: o ? kids.map(k => ({ id: get(o.ids, k), name: o.names[k] || get(o.ids, k) })) : [],
        pending: !own, chosen: id === chosen, more: get(c.more, i), kind: get(c.kinds, get(c.kind, i)), color: c.colors[get(c.color, i)] || '', like: likeOf(c, i), size: get(c.size, i),
        parts: o && !cut && kids.length && o.like && kids.every(k => likeOf(o, k)) && !likeOf(o, i) ? kids.map(k => ({ size: o.size[k] || 0, color: get(o.colors, get(o.color, k)) })) : [],
        most };
      rows.push(row);
      if (own && expanded) walk(own, kids, row, cut ? box : frame);
    });
  }
  walk(held, [0], null, { x: 0, y: 0, w: 1, h: 1 / held.c.aspect });
  return rows;
}

/** @type {Record<import('./index.js').Verb, string>} */
const verbs = { read: 'is reading', edit: 'is editing', test: 'is testing', run: 'is running',
  wait: 'is waiting on', done: 'finished', failed: 'failed on' };
/** @param {{ node?: Known | undefined, name?: string | undefined, chosen?: string | null | undefined, spaceName?: string | undefined } | null} model @param {Said} [event] */
function say(model, event = {}) {
  const m = model || {}, e = event;
  /** @type {Known} */ const node = e.node || m.node || {};
  const name = e.name || node.name || m.name || e.id || m.chosen || 'Map';
  const person = (typeof e.person === 'object' ? e.person.name : e.person) || e.who;
  /** @type {string | undefined} */ let s;
  if (e.error || e.reason) s = e.error || e.reason;
  else if (e.verb) s = join([person + ' ' + verbs[e.verb] + ' ' + name, e.what && e.what !== name && e.what]);
  else if (e.type === 'person' || e.who && (e.point || e.view || e.locked))
    s = person + (e.locked ? ' has ' + (e.name || e.locked) + ' open' : ' is at ' + (e.name || e.point?.id || e.view?.id || name));
  else switch (e.type) {
    case 'lock': s = 'Opened ' + name; break;
    case 'unlock': s = 'Back to ' + name; break;
    case 'expand': s = 'Expanded ' + name; break;
    case 'collapse': s = 'Collapsed ' + name; break;
    case 'find': s = (e.total ? count(e.total, 'match', 'matches') : 'No matches') + ' in ' + (e.space || m.spaceName || name); break;
    case 'news': s = count(e.total, 'update'); break;
    case 'quiet': s = e.on ? 'Quiet on' : join(['Quiet off', e.missed && count(e.missed, 'update') + ' missed']); break;
    case 'only': s = join(['Only ' + name, count(e.total, 'match', 'matches')]); break;
    case 'follow': s = (e.on ? 'Following ' : 'Stopped following ') + person; break;
    case 'loading': s = 'Loading ' + name; break;
    case 'failed': s = 'Could not load ' + name; break;
    default: s = e.message || join([name, e.facts || node.facts, e.working && e.working + ' being worked on']);
  }
  return String(s).replace(/\s+/g, ' ').trim().replace(/([^.!?])$/, '$1.');
}

/** @param {Ref & Partial<Row>} node @param {readonly Doing[]} [news] @param {readonly Note[]} [notes] @param {readonly Joined[]} [joined] */
function card(node, news = [], notes = [], joined = []) {
  /** @type {Set<string>} */ const seen = new Set();
  const updates = news.filter(e => e.id === node.id).sort((a, b) => b.at - a.at).filter(e => {
    const key = JSON.stringify([e.who, e.verb]);
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
  return { ...ref(node), facts: node.facts || '', where: node.path || [], inside: node.children || [],
    beside: (node.siblings || []).filter(n => n.id !== node.id), pending: node.pending,
    news: updates, notes: notes.filter(n => n.on === node.id && !n.deleted_at),
    uses: joined.filter(j => j.dir === 'out'), usedBy: joined.filter(j => j.dir === 'in') };
}

/** what a row says it is, in a word, where its name does not: a tag beside it */
/** @type {Record<string, string>} */ const TAGS = { command: 'command', class: 'class', function: 'function', table: 'table' };
/** @param {HTMLElement} el @param {Atlas} map @param {Options} [look] */
function mount(el, map, look = {}) {
  const doc = el.ownerDocument;
  // The map changes its space when it is turned about, stood on end, or shows only a scope.
  let space = map.space, first = space.source.root;
  /** @template {keyof HTMLElementTagNameMap} K @param {Element} parent @param {K} tag @param {string} [text] @param {string} [role] @returns {HTMLElementTagNameMap[K]} */
  function add(parent, tag, text, role) {
    const e = doc.createElement(tag);
    if (text) e.textContent = text;
    if (role) e.setAttribute('role', role);
    parent.append(e); return e;
  }
  const nav = add(el, 'nav'), bar = add(nav, 'div'), items = add(nav, 'div', '', 'tree');
  const article = add(nav, 'article'), title = add(article, 'h2'), body = add(article, 'div');
  const live = add(el, 'div', '', 'status'), old = el.querySelector('.atlas-say');
  const dialog = /** @type {HTMLElement | null} */ (el.querySelector('.atlas-lock')), hostRole = el.getAttribute('role');
  // The original status is written on press, sometimes again on arrival.
  if (old) { old.removeAttribute('role'); old.setAttribute('aria-hidden', 'true'); }
  if (hostRole === 'application') el.setAttribute('role', 'region');
  nav.className = 'atlas-access'; bar.className = 'access-bar'; live.className = 'access-live';
  live.setAttribute('aria-live', 'polite'); live.setAttribute('aria-atomic', 'true');
  nav.setAttribute('aria-label', 'Places'); items.setAttribute('aria-label', 'Places');
  title.tabIndex = 0;
  const expanded = new Set([first]);
  /** @type {Map<string, HTMLElement>} */ const cells = new Map();
  /** @type {Mode} */ let mode = 'map';
  /** @type {Row[]} */ let rows = [];
  /** @type {Told} */ let data = {};
  /** what is in it is on its way, since when, and whether that was said @type {{ id: string, start: number, told: boolean } | null} */ let waiting = null;
  /** @type {{ id: string, open: boolean } | null} */ let destination = null;
  let current = map.chosen || first, selected = current;
  let message = '', frame = 0, shut = false, lastFrame = -1, locked = false;
  let travelling = false, lastCard = '';
  /** @type {ReturnType<typeof setTimeout> | undefined} */ let later;
  /** the chosen thing, while its row has not come @type {string | null} */ let wanted = null;
  /** what had the focus when the outline was opened, until that row has it @type {Element | null} */ let owed = null;
  /* root: the item zoomed in on, or '' for everything. range: whole items chosen, from a to b. Both are the view's, as folds are */
  let root = ''; let /** @type {{ a: string, b: string } | null} */ range = null;
  const row = () => rows.find(r => r.id === current), within = (/** @type {Row} */ r, /** @type {string} */ id) => r.id === id || r.path.some(p => p.id === id);
  /** what a range takes: its rows and all that is under them */
  function span() {
    const at = range; if (!at) return []; const i = rows.findIndex(r => r.id === at.a), j = rows.findIndex(r => r.id === at.b); if (i < 0 || j < 0) return [];
    const lo = Math.min(i, j); let hi = Math.max(i, j); for (const last = get(rows, hi); hi + 1 < rows.length && within(get(rows, hi + 1), last.id); ) ++hi; return rows.slice(lo, hi + 1);
  }
  function extend(/** @type {1 | -1} */ by) {
    const was = range, now = was || { a: current, b: current };
    if (!was) range = now;
    else { let i = rows.findIndex(r => r.id === now.b); const at = rows[i]; if (!at) return; let /** @type {Row | undefined} */ to; if (by > 0) { do to = rows[++i]; while (to && within(to, at.id)); } else to = rows[--i]; if (to) now.b = to.id; }
    refresh(); cells.get(now.b)?.scrollIntoView({ block: 'nearest' }); announce({ message: count(span().length, 'item') + ' chosen' });
  }
  /** as the outliner writes a list: a dash, and two spaces for each level under the shallowest */
  function listed() { const l = span(), base = Math.min(...l.map(r => r.level)); return l.map(r => '  '.repeat(r.level - base) + '- ' + r.name).join('\n') + '\n'; }
  function fold(/** @type {string} */ id, /** @type {boolean} */ shut) {
    const r = rows.find(q => q.id === id); if (!r || r.expanded == null || r.expanded === !shut) return; range = null;
    if (shut) { expanded.delete(id); return choose(within(row() || r, id) ? id : current, false, { message: 'Folded ' + r.name }); }
    if (space.gone(id)) space.retry(); expanded.add(id); choose(id, false, { type: 'expand' });
  }
  function foldAll(/** @type {boolean} */ shut) {
    range = null; if (shut) { for (const r of rows) if (r.id !== (root || first)) expanded.delete(r.id); const at = row(), top = at && at.path.concat(ref(at)).find(p => p.id !== first && p.id !== root && rows.find(q => q.id === p.id)?.level === 2); choose(top ? top.id : current, false, { message: 'Folded all' }); return; }
    // (all there is can be a hundred thousand rows: a level at a time, and never more than can be scrolled)
    let n = rows.length; for (const r of rows.slice()) { if (r.expanded !== false || n > 1500) continue; expanded.add(r.id); n += r.children.length || 12; if (r.pending) space.soon(r.id, 0); } space.end(); refresh(); focus(); announce({ message: 'Unfolded a level' });
  }
  function zoomTo(/** @type {string} */ id) { const r = rows.find(q => q.id === id); range = null; if (!r || r.expanded == null) return announce({ message: 'Nothing inside to zoom to' }); root = id === first ? '' : id; expanded.add(id); choose(id, false, { message: 'Zoomed in on ' + r.name }); }
  function zoomOut() { if (!root) return announce({ message: 'This is everything' }); const p = row()?.path, up = rows[0]?.up; range = null; const was = root; root = up && up !== first ? up : ''; choose(p ? was : first, false, { message: 'Zoomed out' }); }
  function trail() {
    const at = root && rows[0] ? rows[0].path.concat(ref(rows[0])) : [], key = at.map(p => p.id + p.name).join('|'); if (key === crumbs.dataset['key']) return; crumbs.dataset['key'] = key; crumbs.hidden = !at.length; crumbs.replaceChildren();
    at.forEach((p, i) => { if (i) add(crumbs, 'span', '\u203a').setAttribute('aria-hidden', 'true'); const b = button(crumbs, i ? p.name : 'Everything', () => { root = i ? p.id : ''; choose(p.id, false, { message: i ? 'Zoomed in on ' + p.name : 'Everything' }); }); if (i === at.length - 1) b.setAttribute('aria-current', 'true'); });
  }
  function button(/** @type {Element} */ parent, /** @type {string} */ text, /** @type {(e: PointerEvent) => void} */ fn) {
    const b = add(parent, 'button', text); b.type = 'button'; b.onclick = fn; return b;
  }
  /** @type {ReturnType<typeof Columns.mount> | null} */ let browser = null;
  /** @type {Partial<Record<Mode, string>>} */ const modes = { map: 'Map', tree: 'Outline', card: 'One at a time' };
  /** @type {Record<string, HTMLButtonElement>} */ const switches = {};
  if (look.columns !== false) modes.browser = 'Browser';
  const words = look.words || {};
  if (look.navigation) bar.hidden = true;
  else for (const [k, name] of Object.entries(modes))
    switches[k] = button(bar, name, () => show(/** @type {Mode} */ (k)));
  const actions = add(nav, 'div');
  nav.insertBefore(actions, items);
  actions.className = 'access-bar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'How to look'); actions.setAttribute('role', 'toolbar'); actions.setAttribute('aria-label', 'Outline');
  const crumbs = add(nav, 'nav'); nav.insertBefore(crumbs, items); crumbs.className = 'access-trail'; crumbs.hidden = true; crumbs.setAttribute('aria-label', 'Zoomed in on'); items.setAttribute('aria-multiselectable', 'true');
  function zoom(/** @type {number} */ by) { return by > 1 ? zoomTo(current) : zoomOut(); }
  if (!look.navigation) {
    button(actions, 'Zoom in', () => zoom(2));
    button(actions, 'Zoom out', zoomOut);
  }
  button(actions, words.fold || 'Fold all', () => foldAll(true));
  button(actions, words.unfold || 'Unfold a level', () => foldAll(false));
  button(actions, words.open || 'Open', enter);
  const outlineTools = /** @type {HTMLElement[]} */ ([...actions.children]);
  function resize(/** @type {1 | -1} */ delta) {
    if (map.run) return void map.run(delta > 0 ? 'type.larger' : 'type.smaller');
    const u = size(size(data.u).u + delta).u;
    update({ u }); announce({ message: 'Type ' + u + ' of 4' });
  }
  add(actions, 'span').className = 'access-gap';
  const typeButtons = [
    button(actions, words.smaller || 'Type −', () => resize(-1)),
    button(actions, words.larger || 'Type +', () => resize(1))
  ];
  /** @type {Record<string, HTMLButtonElement>} */ const grounds = {};
  for (const ground of /** @type {const} */ (['paper', 'white', 'black'])) {
    const b = grounds[ground] = button(actions, words[ground] || ground.charAt(0).toUpperCase() + ground.slice(1), () => {
      if (map.run) return void map.run('type.ground', { name: ground });
      update({ ground }); announce({ message: b.textContent + ' ground' });
    });
  }
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchmove', 'wheel'])
    nav.addEventListener(t, e => e.stopPropagation());

  function focus() {
    if (browser) return browser.focus();
    const target = mode === 'tree' ? cells.get(current) : mode === 'card' ? title : el;
    if (!target) { owed = doc.activeElement; return; }
    if (wanted && mode === 'tree') owed = target;
    target.focus({ preventScroll: true });
    if (target !== el) target.scrollIntoView({ block: 'nearest' });
  }
  function show(/** @type {Mode} */ k, take = true) {
    mode = k; nav.dataset['view'] = el.dataset['view'] = k;
    look.navigation?.(mode);
    for (const [key, b] of Object.entries(switches)) b.setAttribute('aria-pressed', String(key === mode));
    actions.hidden = mode === 'map'; article.hidden = mode !== 'card';
    const browsing = mode === 'browser';
    nav.classList.toggle('barred', !!look.bar);
    items.hidden = browsing;
    el.tabIndex = browsing ? -1 : 0;
    for (const b of outlineTools) b.hidden = browsing;
    actions.setAttribute('aria-label', browsing ? 'Reading preferences' : 'Outline');
    map.setBrowser?.(browsing);
    if (browsing) {
      if (!browser) current = map.chosen || map.space.source.root;
      range = waiting = null;
      crumbs.hidden = true;
      browser ??= Columns.mount(nav, map, {
        ...look,
        choose(id) {
          current = id;
          map.run('eye.go', { id, now: true });
        },
        open(n) {
          show('map');
          map.run('eye.go', { id: n.id, open: !!(n.more & 2), now: true });
        }
      });
      browser.update(current, true);
    } else if (browser) {
      // The canvas can gather a small row that was chosen in Browser.
      // Keep the way to it open even if it has no rectangle in the scene.
      for (const n of browser.path.slice(0, -1)) expanded.add(n.id);
      browser.close();
      browser = null;
      lastFrame = -1;
      refresh();
      crumbs.hidden = !root;
    }
    if (mode === 'card') { expanded.add(current); refresh(); load(); }
    else if (lastCard) { lastCard = ''; body.replaceChildren(); title.textContent = ''; }
    lieOnTiles();
    if (take) focus();
    map.wake?.(); poke(); // (a page that follows the map hears of it too)
  }
  const restore = (/** @type {Event} */ e) => show(/** @type {CustomEvent<boolean>} */ (e).detail ? 'browser' : 'map');
  el.addEventListener('atlas-view', restore);
  function announce(/** @type {Said} */ e) { message = say({ node: row() }, e); poke(); }
  function renderCard(/** @type {Row} */ r) {
    const c = card(r, data.quiet ? [] : data.news, data.notes, data.joined);
    // Frames and late content often leave the card unchanged. Do not replace
    // the button under someone's finger when the picture catches up.
    const key = JSON.stringify([c, space.gone(r.id)]);
    if (key === lastCard) return;
    lastCard = key;
    title.textContent = c.name; body.replaceChildren();
    add(body, 'p', c.facts);
    /** @template T @param {string} name @param {readonly T[]} list @param {(n: T) => void} put */
    function section(name, list, put) {
      add(body, 'h3', name);
      if (!list.length) add(body, 'p', 'None');
      for (const n of list) put(n);
    }
    const line = (/** @type {string} */ words) => add(body, 'p', words), to = (/** @type {Ref} */ n) => button(body, n.name, () => choose(n.id));
    section('Where', c.where, to);
    if (c.pending) add(body, 'p', say({}, { type: space.gone(r.id) ? 'failed' : 'loading', name: r.name }));
    else section('Inside', c.inside, to);
    section('Beside', c.beside, to);
    section('News', c.news, ({ who, verb, what }) => line(say({}, { who, verb, what, name: r.name })));
    section('Notes', c.notes, n => line(join([n.by, n.moved_from && 'moved from ' + n.moved_from, n.quote, n.text])));
    const end = (/** @type {Joined} */ j) => line(join([j.name || j.id, count(j.n, 'link'), j.under && j.under + ' inside']));
    section('Uses', c.uses, end); section('Used by', c.usedBy, end);
  }
  /** Over the map each row lies on the tile that it names, for a reader that points at what it says. One that is out of
   * sight, or too small to be drawn, lies on what it is in */
  function lieOnTiles() {
    const on = mode === 'map' && !nav.contains(doc.activeElement), home = { x: 0, y: 0, w: el.clientWidth, h: el.clientHeight };
    nav.classList.toggle('on-tiles', on);
    for (const r of rows) {
      const e = cells.get(r.id);
      if (!e) continue;
      if (!on) { if (e.style.left) for (const k of /** @type {const} */ (['left', 'top', 'width', 'height'])) e.style[k] = ''; continue; }
      /** @type {Rect | null} */ let at = null;
      for (const id of [r.id, ...r.path.map(p => p.id).reverse()]) {
        const s = map.scene.of(id);
        if (!s) continue;
        const x = Math.max(s.x, 0), y = Math.max(s.y, map.model?.top || 0);
        const w = Math.min(s.x + s.w, home.w) - x, h = Math.min(s.y + s.h, home.h) - y;
        if (w > 1 && h > 1) { at = { x, y, w, h }; break; }
      }
      at ||= home;
      for (const [k, v] of /** @type {const} */ ([['left', at.x], ['top', at.y], ['width', at.w], ['height', at.h]])) {
        const px = Math.round(v) + 'px';
        if (e.style[k] !== px) e.style[k] = px;
      }
    }
  }
  // Keep the actual focused element mounted across insertions and revision changes.
  function refresh() {
    if (browser) return browser.update(current);
    const prior = row(), active = doc.activeElement, had = items.contains(active), inCard = body.contains(active);
    rows = tree(space, { expanded, of: map.scene.of }, current);
    const running = !data.quiet && look.running?.(rows);
    if (running && running.size) for (const r of rows) {
      if (running.has(r.id)) r.facts = join([running.get(r.id), r.facts]);
    }
    if (root) { // (inside a zoom only what is in it, and its levels from there)
      const z = rows.find(r => r.id === root), at = row() || prior; if (!z || at && !within(at, root) && rows.some(r => r.id === at.id)) root = ''; else rows = rows.filter(r => within(r, root)).map(r => ({ ...r, level: r.level - z.level + 1, ...(r === z ? { setsize: 1, posinset: 1 } : {}) }));
    }
    trail(); const taken = new Set(span().map(r => r.id));
    const ids = new Set(rows.map(r => r.id));
    if (!ids.has(current)) {
      if (current === map.chosen && mode !== 'map') { wanted = current; poke(); }
      current = prior?.path.slice().reverse().find(p => ids.has(p.id))?.id || first;
    }
    for (const p of row()?.path || []) expanded.add(p.id);
    for (const [id, e] of cells) if (!ids.has(id)) { e.remove(); cells.delete(id); expanded.delete(id); }
    let before = items.firstChild;
    for (const r of rows) {
      let e = cells.get(r.id);
      if (!e) {
        e = doc.createElement('div'); cells.set(r.id, e); e.dataset['id'] = r.id;
        e.setAttribute('role', 'treeitem');
        // The arrow folds, the bullet zooms in, and the words choose: three things to press, and the row's keys do all of them.
        const arrow = add(e, 'span'), dot = add(e, 'span'), words = add(e, 'span'); arrow.className = 'fold'; dot.className = 'dot'; words.className = 'words'; add(words, 'b'); add(words, 'em'); add(words, 'small'); add(e, 'u').className = 'much'; add(e, 'i').className = 'inside'; for (const q of [arrow, dot]) q.setAttribute('aria-hidden', 'true');
        arrow.title = 'Fold or unfold'; dot.title = 'Zoom in';
        const id = r.id; e.onclick = ev => { const on = /** @type {Node} */ (ev.target), q = rows.find(n => n.id === id); if (!q) return; if (ev.shiftKey) { range = { a: range ? range.a : current, b: id }; refresh(); announce({ message: count(span().length, 'item') + ' chosen' }); return; } range = null; if (arrow.contains(on) && q.expanded != null) fold(id, q.expanded); else if (dot.contains(on) && q.expanded != null) zoomTo(id); else choose(id); };
        e.ondblclick = ev => { if (words.contains(/** @type {Node} */ (ev.target))) enter(); };
      }
      if (before !== e) items.insertBefore(e, before);
      before = e.nextSibling;
      // Rewriting an unchanged ARIA state can itself cause speech.
      for (const key of /** @type {const} */ (['level', 'posinset', 'setsize', 'expanded'])) {
        const attr = 'aria-' + key;
        if (r[key] == null) e.removeAttribute(attr);
        else if (e.getAttribute(attr) !== String(r[key])) e.setAttribute(attr, String(r[key]));
      }
      if (e.style.getPropertyValue('--depth') !== String(r.level - 1)) e.style.setProperty('--depth', String(r.level - 1));
      const name = join([r.name, r.facts]), cell = e, one = (/** @type {string} */ q) => /** @type {HTMLElement} */ (cell.querySelector(q));
      if (e.dataset['name'] !== name) { e.dataset['name'] = name; e.setAttribute('aria-label', name); one('b').textContent = r.name; one('small').textContent = r.facts || '';
        // How it looks: the kind's own sign and color where the thing is all of one kind, a bullet in that color where it is in one, and a bar for how much of its level it is. A reader hears the name and the facts, once.
        const sign = (r.kind === 'part' || r.kind === 'role') && r.like && look.sign ? look.sign(r.like, '#111') : '', tag = TAGS[r.kind] || '', em = one('em');
        const part = PARTS[r.kind], dot = one('.dot'); dot.textContent = part ? part[0] : ''; dot.classList.toggle('glyph', !!part); if (part) dot.style.setProperty('--p', part[1]); e.dataset['kind'] = r.kind; e.dataset['level'] = String(r.path.length); e.style.setProperty('--c', r.color || 'var(--edge)'); e.classList.toggle('signed', !!sign); dot.style.backgroundImage = sign ? `url("${sign}")` : ''; em.textContent = tag; em.hidden = !tag;
        const much = one('.much'), share = r.setsize > 1 && r.size ? Math.max(0.03, r.size / r.most) : 0; let at = 0; const all = r.parts.reduce((q, n) => q + n.size, 0) || 1; if (r.parts.length) much.style.setProperty('--mix', r.parts.map(n => { const a = at; at += n.size / all * 100; return `${n.color} ${a.toFixed(1)}% ${at.toFixed(1)}%`; }).join(', ')); much.style.setProperty('--n', String(Math.round(share * 100) / 100)); much.hidden = !share; much.setAttribute('aria-hidden', 'true'); }
      const n = r.expanded === false && r.children.length ? String(r.children.length) : ''; const inside = /** @type {ChildNode} */ (e.lastChild); if (inside.textContent !== n) inside.textContent = n;
      const pic = space.source.picture && r.more & 8 ? space.source.picture(r.id) : '', was = e.dataset['pic'] || ''; // (what a sound or a picture looks like, before its name)
      if (pic !== was) { e.dataset['pic'] = pic; let i = e.querySelector('img'); if (pic) { if (!i) { i = doc.createElement('img'); i.alt = ''; i.loading = 'lazy'; e.insertBefore(i, e.querySelector('.much')); } i.src = pic; } else { delete e.dataset['pic']; if (i) i.remove(); } }
      const selected = taken.size ? taken.has(r.id) : r.id === current, here = r.id === current;
      if (e.getAttribute('aria-selected') !== String(selected) || (e.tabIndex === 0) !== here) {
        e.tabIndex = here ? 0 : -1;
        e.setAttribute('aria-selected', String(selected));
      }
    }
    lieOnTiles();
    const at = row(); if (mode === 'card' && at) renderCard(at);
    if (had && doc.activeElement !== cells.get(current) || inCard && !active?.isConnected) focus();
  }
  function load() {
    if (waiting) cells.get(waiting.id)?.removeAttribute('aria-busy');
    waiting = null;
    const r = row();
    if (r?.pending && expanded.has(current)) {
      waiting = { id: current, start: performance.now(), told: false };
      cells.get(current)?.setAttribute('aria-busy', 'true');
      poke();
    }
  }
  /** The chosen thing has no row yet: what holds it is asked for, from the inside out, and opened. Gives whether it is there now,
   * or cannot come */
  function reveal() {
    if (wanted === null) return true;
    /** @type {string[]} */ const way = [];
    for (let id = wanted; id !== first;) {
      const at = space.holder(id), h = at && space.peek(at);
      if (!h) return seek();
      const { ids, up } = h.c;
      for (let i = get(up, h.at.get(id) ?? 0); i > 0; i = get(up, i)) way.push(get(ids, i));
      id = h.c.id; way.push(id);
    }
    for (const id of way) expanded.add(id);
    current = wanted; wanted = null;
    refresh(); load();
    // (the focus is given only if nobody has taken it somewhere else in the meantime)
    const active = doc.activeElement;
    if (row() && owed && (active === owed || active === doc.body || items.contains(active))) { focus(); announce({}); }
    owed = null;
    return true;
  }
  /** its chunks, by the way to it, which the source knows @type {{ id: string, space: import('./space.js').Space, path: string[] | null } | null} */
  let sought = null;
  function seek() {
    const id = wanted;
    if (id === null) return true;
    if (sought?.id !== id || sought.space !== space) {
      /** @type {NonNullable<typeof sought>} */ const mine = { id, space, path: null };
      sought = mine;
      Promise.resolve().then(() => space.source.path(id)).then(p => { mine.path = p; }, () => { mine.path = []; }).then(poke);
      return false;
    }
    if (!sought.path) return false;
    const missing = sought.path.filter(id => !space.peek(id));
    if (!missing.length || missing.some(id => space.gone(id))) { wanted = owed = null; announce({ type: 'failed', name: map.chosen && map.scene.of(map.chosen)?.name || 'what is chosen' }); return true; }
    if (!space.size.going) { for (const id of missing) space.soon(id, 0); space.end(); }
    return false;
  }
  // go awaits Source.path before setting the map's selection. Serialise trips
  // so late replies cannot overtake a later Home or a run of repeated keys.
  async function travel() {
    if (travelling) return;
    travelling = true;
    try {
      while (destination && !shut) {
        const { id, open } = destination; destination = null;
        const ok = await map.go(id, { ms: 0, lock: open });
        selected = map.chosen || first;
        if (!ok && !destination) announce({ type: 'failed' });
      }
    } finally { travelling = false; poke(); }
  }
  function choose(/** @type {string | null | undefined} */ id, open = false, /** @type {Said | undefined} */ event = undefined) {
    if (!id) return;
    if (current !== id) data.joined = [];
    current = id; wanted = owed = null;
    if (mode === 'card') expanded.add(id);
    refresh(); focus(); load();
    announce(event || {});
    destination = { id, open }; travel();
  }
  function expand(/** @type {boolean} */ inward) {
    const r = row(); if (!r || r.expanded == null) return;
    if (r.expanded && inward) return choose(r.children[0]?.id);
    if (r.expanded) return;
    if (space.gone(current)) space.retry();
    expanded.add(current); choose(current, false, { type: 'expand' });
  }
  function collapse() {
    const r = row(); if (!r) return;
    if (!r.expanded && !waiting) return choose(r.up);
    expanded.delete(current); choose(current, false, { type: 'collapse' });
  }
  function enter() {
    const r = row(); if (!r) return;
    if (r.expanded != null && !(r.more & 2)) expand(true);
    else choose(current, true);
  }
  /** @type {Record<string, [dx: number, dy: number]>} */ const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  nav.addEventListener('copy', e => { if (!range || !e.clipboardData) return; e.clipboardData.setData('text/plain', listed()); e.preventDefault(); announce({ message: count(span().length, 'item') + ' copied' }); });
  nav.addEventListener('focusout', () => { lastFrame = -1; poke(); });
  nav.onkeydown = e => {
    e.stopPropagation();
    if (browser) {
      if (e.key === 'Escape') { e.preventDefault(); show('map'); }
      return;
    }
    const r = row(); if (!r) return;
    if (!e.shiftKey && range && /^(Arrow|Home|End|Enter)/.test(e.key)) { current = range.b; range = null; }
    const k = e.key, at = row() || r, i = rows.indexOf(at), mod = e.ctrlKey || e.metaKey, on = /** @type {Node} */ (e.target), way = directions[k];
    // (the keys of the outliner in TinyLittleOffice: fold, zoom, whole families chosen, and copied as a list)
    if (mod && mode === 'tree' && items.contains(on)) {
      if (e.altKey && (k === 'ArrowUp' || k === 'ArrowDown')) fold(current, k === 'ArrowUp');
      else if (e.shiftKey && e.code === 'Period') zoomTo(current);
      else if (e.shiftKey && e.code === 'Comma') zoomOut();
      else if (!e.altKey && k.toLowerCase() === 'a') { range = { a: get(rows, 0).id, b: get(rows, rows.length - 1).id }; refresh(); announce({ message: count(rows.length, 'item') + ' chosen' }); }
      else return; // (Mod+C is the page's copy event)
      e.preventDefault(); return;
    }
    if (mod || e.altKey) return;
    if (e.shiftKey && mode === 'tree' && items.contains(on) && (k === 'ArrowUp' || k === 'ArrowDown')) { extend(k === 'ArrowUp' ? -1 : 1); e.preventDefault(); return; }
    if (k === 'Escape' && range) { range = null; refresh(); e.preventDefault(); return; }
    if (k === 'Escape') show('map');
    else if (!items.contains(on) && on !== title) return;
    else if (k === 'Enter') enter();
    else if (k === 'Home') choose(rows[0]?.id);
    else if (k === 'End') choose(rows.at(-1)?.id);
    else if (k === '[') choose(at.up);
    else if (k === ']') {
      if (at.children.length) { expanded.add(current); choose(at.children[0]?.id); }
      else expand(true);
    }
    else if (mode === 'card' && way) {
      const all = rows.filter(n => n.level === at.level);
      // Offscreen rows need the same projected centres as visible siblings.
      const box = (/** @type {Row} */ n) => map.model.placeOf(n.id) || n.box;
      choose(all[A.nextTo(box(at), all.map(box), ...way)]?.id);
    } else if (k === 'ArrowRight') expand(true);
    else if (k === 'ArrowLeft') collapse();
    else if (k === 'ArrowDown' || k === 'ArrowUp') choose(rows[i + (k === 'ArrowDown' ? 1 : -1)]?.id);
    else return;
    e.preventDefault();
  };

  // The demo's Close may be the only tab stop. Tab must still stay inside
  // the dialog until the lock is released, including on a backwards visit.
  function tab(/** @type {KeyboardEvent} */ e) {
    if (e.key !== 'Tab' || e.defaultPrevented || !dialog) return;
    const stops = /** @type {HTMLElement[]} */ ([...dialog.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')])
      .filter(b => b.tabIndex >= 0 && !('disabled' in b && b.disabled) && !b.closest('[inert]') && b.getClientRects().length);
    const i = stops.indexOf(/** @type {HTMLElement} */ (doc.activeElement));
    if (stops.length && (i < 0 || i === (e.shiftKey ? 0 : stops.length - 1))) {
      e.preventDefault(); stops.at(e.shiftKey ? -1 : 0)?.focus();
    }
  }
  dialog?.addEventListener('keydown', tab);
  // It is looked at after each frame of the map, and when something here has changed. In between there is nothing to see
  function poke() { if (!frame && !shut) frame = requestAnimationFrame(tick); }
  const unwatch = map.watch(poke);
  function tick() {
    frame = 0;
    if (shut || !nav.isConnected) return;
    const state = map.lock.state, set = map.model && map.model.set;
    if (map.space !== space) {
      space = map.space; first = space.source.root; expanded.add(first); waiting = null;
      if (!space.peek(current)) current = selected = map.chosen || first;
      lastFrame = -1;
    }
    if (set && (set.type !== data.u || set.ground !== data.ground || set.quiet !== data.quiet))
      update({ u: set.type, ground: set.ground, quiet: set.quiet });
    if (state === 'locked' && !locked) {
      const { id } = map.lock, open = id && map.scene.of(id)?.name || current;
      locked = true; nav.inert = true; nav.hidden = true;
      dialog?.setAttribute('aria-modal', 'true');
      const close = dialog?.querySelector('.atlas-x');
      if (close) close.setAttribute('aria-label', 'Close and return to ' + open);
      announce({ type: 'lock', name: open });
    }
    if (map.moving || travelling || state === 'pulling') return;
    const id = map.chosen || first, changed = selected !== id;
    if (browser) current = id;
    if (changed) { current = selected = id; data.joined = []; if (mode === 'card') expanded.add(id); }
    if (map.stats.frames !== lastFrame || changed) {
      lastFrame = map.stats.frames; refresh();
      if (changed && !locked && !browser) { if (!message) announce({}); load(); }
    }
    if (locked && state !== 'locked') {
      locked = false; nav.inert = false; nav.hidden = false;
      focus(); announce({ type: 'unlock' });
    }
    if (browser?.waiting && !space.size.going) browser.update(current);
    if (wanted && !locked) reveal();
    if (waiting) {
      const id = waiting.id;
      if (id !== current || space.peek(id) || space.gone(id)) {
        cells.get(id)?.removeAttribute('aria-busy'); waiting = null; refresh();
        if (id === current) announce({ type: space.gone(id) ? 'failed' : 'expand' });
      } else {
        // A short window can never cross the map's near threshold. Ask through
        // the same bounded queue after the frame, without walking into siblings.
        if (!space.size.going) { space.soon(id, 0); space.end(); }
        const left = 200 - (performance.now() - waiting.start);
        if (left > 0) { clearTimeout(later); later = setTimeout(poke, left); return; }
        if (!waiting.told) { waiting.told = true; announce({ type: 'loading' }); }
      }
    }
    if (message) { live.textContent = message; message = ''; }
  }
  function update(/** @type {Told} */ q = {}) {
    data = { ...data, ...q };
    const ground = el.dataset['ground'] = data.ground || 'paper';
    const u = size(data.u).u;
    el.style.setProperty('--atlas-u', String(u));
    for (const [key, b] of Object.entries(grounds))
      b.setAttribute('aria-pressed', String(key === ground));
    for (const b of typeButtons) b.setAttribute('aria-label',
      words.type?.(b.textContent, u) || b.textContent + ', now ' + u + ' of 4');
    refresh();
  }
  update(); show('map', false); poke();
  return {
    show, zoom, get mode() { return mode; },
    /** the way to what is chosen in the browser */ get path() { return browser ? browser.path : null; },
     update, announce, close() {
    if (browser) {
      browser.close();
      map.setBrowser?.(false);
      el.tabIndex = 0;
    }
    el.removeEventListener('atlas-view', restore);
    shut = true; cancelAnimationFrame(frame); clearTimeout(later); unwatch(); nav.remove(); live.remove();
    old?.removeAttribute('aria-hidden'); old?.setAttribute('role', 'status');
    dialog?.removeAttribute('aria-modal'); dialog?.removeEventListener('keydown', tab);
    if (hostRole) el.setAttribute('role', hostRole);
    delete el.dataset['ground']; delete el.dataset['view']; el.style.removeProperty('--atlas-u');
  } };
}
export { tree, say, card, size, mount };
