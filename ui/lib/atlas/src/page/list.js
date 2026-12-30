// @ts-check
// ALL THINGS AS A LIST that opens and folds: the view `list`, and what a thing with children has in it when nobody says more.
// Only the rows in the window are made, and only their pages are asked for, so that it is as quick with 100,000 as with 10. MIT
import { SIGNS, h, sign } from './dom.js';
/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** @typedef {import('../../../../../types/data.js').Reading<import('../../../../../types/data.js').Range>} Rows some things in one, as they are read */
/** @typedef {import('../../../../../types/plugin.js').Kind} Kind */
/** @typedef {import('../core/places.js').Own} Own */
/** a kind with its color in this theme, the ink that is read on that, and the edge as CSS @typedef {Kind & { color: string, ink: string, edge: string }} Painted */
/** @typedef {{ readonly data: import('./tree.js').Read, words: (k: string, v?: string | number) => string, kind: (t: Thing) => Painted, opens: (t: Thing) => boolean, note: (t: Thing) => string, says: (t: Thing) => string,
 *   state: () => Own, choose: (id: string) => void, enter: (id: string) => void }} Of */
/** A thing that is open in the list. i: its number in what it is in. own: how many rows it has itself. all: with those in it that
 * are open too. first: it was opened by the list, and not by a person
 * @typedef {{ id: string, up: Node | null, i: number, own: number, all: number, open: Node[], first: boolean, known?: boolean }} Node */

/** things that are asked for at once */ const PAGE = 200;
/** more than this in one, and it is a list and not tiles */ const TILES = 200;
/** rows over and under the window that are made too */ const MORE = 8;

/** a sign on the color of its kind @param {{ color: string, ink: string, sign?: string | undefined }} kind @param {{ count: number }} t */
const chip = (kind, t) => h('span', { class: 'za-k', style: kind.color ? `--k:${kind.color};--ki:${kind.ink}` : null }, sign(kind.sign || (t.count ? SIGNS.things : SIGNS.thing)));

/** where a row is in the tree, as `aria-` says it @typedef {{ level: number, posinset: number, setsize: number }} Mark */
/** what stands where something is still to come, or did not @param {Of['words']} words @param {import('../../../../../types/data.js').Reading<unknown> | null} r a Reading, or null @returns {HTMLElement} */
const wait = (words, r) => r?.state === 'failed'
  ? h('div', { class: 'za-bad', role: 'alert' }, h('p', { text: words('lost') }), h('p', null, h('small', { text: r.fault.found })), h('button', { type: 'button', class: 'za-b edged', 'data-key': 'again', text: words('again'), onclick: () => r.retry() }))
  : h('div', { class: 'za-bad za-wait', role: 'status' }, h('p', { text: words('loading') }));

/** @param {HTMLElement} box what scrolls @param {string} root @param {Of} of */
function mountList(box, root, of) {
  const { data } = of, list = h('div', { class: 'za-list', role: 'tree', 'aria-label': data.thing(root)?.name || of.words('all') });
  /** @type {Node} */ const top = { id: root, up: null, i: 0, own: 1, all: 1, open: [], first: false };
  /** what was open in a thing when it was folded @type {Map<string, Node>} */ const folded = new Map();
  /** the rows that are made, by the id of their thing, or by their number while that has not come @type {Map<string, HTMLElement>} */ const rows = new Map();
  /** the pages that are looked at @type {Map<string, { stop: () => void, r: Rows | null }>} */ const looks = new Map();
  /** the row that the keys are at @type {{ n: Node, i: number, id: string | null }} */ let at = { n: top, i: 0, id: null };
  /** its thing is to be chosen when it has come, or to be shown */ let owed = '';
  let high = 0, typed = '', when = 0, due = false, shut = false, begun = false, chosen = of.state().chosen, finding = new AbortController();
  const message = h('p', { class: 'za-page', role: 'status', hidden: true });
  box.append(list, message);

  // A sparse Fenwick tree sums the extra height of wrapped rows.
  // Unknown rows cost one line until they enter the window.
  /** @type {Map<number, number>} */ const extra = new Map();
  /** @param {number} r */
  function offset(r) {
    let y = r * high;
    for (let i = r; i > 0; i -= i & -i) y += extra.get(i) || 0;
    return y;
  }
  /** @param {number} y */
  function index(y) {
    let lo = 0, hi = top.all;
    while (lo < hi) {
      const mid = Math.floor((lo + hi + 1) / 2);
      if (offset(mid) > y) hi = mid - 1;
      else lo = mid;
    }
    return lo;
  }

  // ---- which row is which
  /** what is open has another number, or is gone, when others have come or gone @param {Node} n */
  function count(n) {
    const total = data.total(n.id);
    n.open = n.open.filter(k => data.is(k.id) !== 'gone' || data.nth(n.id, k.i) === null);
    for (const k of n.open) { const i = data.at(k.id); if (i >= 0) k.i = i; }
    n.open.sort((a, b) => a.i - b.i);
    n.known = total !== null;
    // (while nobody knows how many there are, one more row stands for the rest)
    n.own = total ?? Math.max(data.kids(n.id).length, (n.open.at(-1)?.i ?? -1) + 1, at.n === n && owed ? at.i : 0) + 1;
    n.all = n.own;
    for (const k of [...n.open]) { count(k); if (k.first && k.own > 30) shutNode(k); else n.all += k.all; }
  }
  /** @param {number} r @returns {{ n: Node, i: number, d: number }} */
  function rowAt(r, n = top, d = 0) {
    let before = 0;
    for (const k of n.open) {
      const own = k.i + 1 + before;
      if (r < own) break;
      if (r < own + k.all) return rowAt(r - own, k, d + 1);
      before += k.all;
    }
    return { n, i: r - before, d };
  }
  /** @param {Node} n @param {number} i @returns {number} */
  const numberOf = (n, i) => n.open.reduce((r, k) => k.i < i ? r + k.all : r, i) + (n.up ? numberOf(n.up, n.i) + 1 : 0);
  const nodeOf = (/** @type {Node} */ n, /** @type {string | null} */ id) => id === null ? undefined : n.open.find(k => k.id === id);
  /** @param {Node} n @param {string} id @param {number} i @returns {Node} */
  function openNode(n, id, i, first = false) {
    const was = nodeOf(n, id);
    if (was) return was;
    const k = folded.get(id) || { id, up: n, i, own: 1, all: 1, open: [], first };
    folded.delete(id);
    Object.assign(k, { up: n, i });
    n.open.push(k);
    count(top);
    return k;
  }
  /** @param {Node} k */
  function shutNode(k) {
    const up = /** @type {Node} */ (k.up);
    up.open = up.open.filter(q => q !== k);
    k.first = false;
    folded.set(k.id, k);
    for (let n = /** @type {Node | null} */ (at.n); n; n = n.up) if (n === k) at = { n: up, i: k.i, id: k.id };
  }

  // ---- what is seen
  const soon = () => { if (due || shut) return; due = true; queueMicrotask(() => { due = false; if (!shut) show(); }); };
  /** @param {Set<string>} want each is a number, a space and an id */
  function ask(want) {
    for (const [k, l] of looks) if (!want.has(k)) { looks.delete(k); l.stop(); }
    for (const k of want) if (!looks.has(k)) {
      const l = { stop: () => {}, r: /** @type {Rows | null} */ (null) }, cut = k.indexOf(' ');
      looks.set(k, l);
      l.stop = data.children(k.slice(cut + 1), { from: Number(k.slice(0, cut)), limit: PAGE }, (/** @type {Rows} */ r) => { l.r = r; soon(); });
    }
  }
  const pageOf = (/** @type {Node} */ n, /** @type {number} */ i) => `${i - i % PAGE} ${n.id}`;
  /** a list that comes anew, in another order: until it is here, what is seen stays as it is */
  const anew = /** @returns {boolean} */ (/** @type {Node} */ n) => n.known && data.total(n.id) === null && looks.get('0 ' + n.id)?.r?.state === 'loading' || n.open.some(anew);
  function show() {
    if (anew(top)) return;
    count(top);
    // (what is only a list of others is open from the start, as far as a window of rows)
    if (!begun && data.total(root) !== null) {
      begun = true;
      if (/** @type {number} */ (data.total(root)) <= 12) data.kids(root).forEach((/** @type {string} */ id, /** @type {number} */ i) => { if (/** @type {Thing} */ (data.thing(id)).count && top.open.length < 3) openNode(top, id, i, true); });
      count(top);
    }
    if (at.id !== null) { const i = data.at(at.id); if (i >= 0) at.i = i; }
    if (at.i >= at.n.own && data.total(at.n.id) !== null) at.i = Math.max(0, at.n.own - 1);
    at.id = data.nth(at.n.id, at.i);
    message.hidden = top.all > 0;
    if (!message.hidden) message.textContent = of.words('empty');
    const atlas = /** @type {HTMLElement | null} */ (box.closest('.za'));
    const scale = atlas?.style.getPropertyValue('--za-type') || '';
    if (!high || list.dataset['scale'] !== scale) {
      list.dataset['scale'] = scale;
      extra.clear();
      const e = h('div', { class: 'za-row' });
      list.append(e);
      high = e.offsetHeight || 32;
      e.remove();
    }
    list.style.height = offset(top.all) + 'px';
    const here = numberOf(at.n, at.i);
    if (owed) seen(here);
    const pad = list.offsetTop, start = box.scrollTop - pad;
    const from = Math.max(0, index(start) - MORE);
    const to = Math.min(top.all, index(start + box.clientHeight) + MORE + 1);
    const s = of.state(), had = list.contains(document.activeElement), want = /** @type {Set<string>} */ (new Set()), wanted = /** @type {Set<string>} */ (new Set()), said = /** @type {Set<string>} */ (new Set());
    const begin = (/** @type {Node} */ n) => { wanted.add('0 ' + n.id); n.open.forEach(begin); };
    begin(top);
    /** @type {HTMLElement | null} */ let focus = null;
    // (the row that has the focus is there wherever the window is)
    const l = Array.from({ length: Math.max(0, to - from) }, (/** @type {undefined} */ _, i) => from + i);
    if (here < from) l.unshift(here); else if (here >= to && here < top.all) l.push(here);
    let before = list.firstChild;
    for (const r of l) {
      const { n, i, d } = rowAt(r), id = data.nth(n.id, i), blank = `\n${i} ${n.id}`, key = id ?? blank, page = pageOf(n, i);
      wanted.add(page);
      // (what has come takes the row that waited for it, with the focus)
      if (id !== null && rows.has(blank)) { const e = /** @type {HTMLElement} */ (rows.get(blank)); rows.delete(blank); if (rows.has(id)) e.remove(); else { rows.set(id, e); e.replaceChildren(); } }
      let e = rows.get(key);
      if (!e) rows.set(key, e = h('div', { class: 'za-row', role: 'treeitem' }));
      want.add(key);
      if (e === before) before = e.nextSibling; else list.insertBefore(e, before);
      e.style.setProperty('--d', String(d));
      e.tabIndex = r === here ? 0 : -1;
      if (r === here) focus = e;
      e.dataset['row'] = String(r);
      const mark = { level: d + 1, posinset: i + 1, setsize: data.total(n.id) ?? -1 };
      if (id !== null) fill(e, id, !!nodeOf(n, id), s, mark);
      else {
        const bad = looks.get(page)?.r?.state === 'failed', first = !said.has(page) && offset(r) >= start;
        if (first) said.add(page);
        empty(e, bad, first || bad && r === here, mark);
      }
    }
    for (const [k, e] of rows) if (!want.has(k)) { rows.delete(k); e.remove(); }
    const visible = [...rows.values()];
    const heights = visible.map(e => e.offsetHeight || high);
    visible.forEach((e, i) => {
      const r = Number(e.dataset['row']);
      const change = /** @type {number} */ (heights[i]) - (offset(r + 1) - offset(r));
      if (change) for (let j = r + 1; j < 2 ** 31; j += j & -j)
        extra.set(j, (extra.get(j) || 0) + change);
    });
    for (const e of visible)
      e.style.transform = 'translateY(' + offset(Number(e.dataset['row'])) + 'px)';
    list.style.height = offset(top.all) + 'px';
    if (owed) seen(here);
    if (had && focus && !list.contains(document.activeElement)) focus.focus({ preventScroll: true });
    ask(wanted);
    if (owed && at.id !== null) { const c = owed === 'choose'; owed = ''; if (c) of.choose(at.id); }
  }
  /** @param {HTMLElement} e @param {Record<string, string | number | boolean | null>} l */
  const aria = (e, l) => { for (const [k, v] of Object.entries(l)) if (v == null) e.removeAttribute('aria-' + k); else if (e.getAttribute('aria-' + k) !== String(v)) e.setAttribute('aria-' + k, String(v)); };
  /** @param {HTMLElement} e @param {string} id @param {boolean} on @param {Own} s @param {Mark} mark */
  function fill(e, id, on, s, mark) {
    const t = /** @type {Thing} */ (data.thing(id)), kind = of.kind(t);
    const opened = s.open.some(p => p.id === id);
    const look = [kind.color, kind.ink, kind.sign, !!t.count].join(' ');
    if (!e.firstChild || e.dataset['look'] !== look || !e.dataset['id']) {
      const arrow = sign(SIGNS.fold);
      e.replaceChildren(arrow, chip(kind, t), h('span', { class: 'n' }), h('small'), h('span', { class: 'o', 'aria-hidden': 'true' }));
      arrow.classList.add('t');
    }
    Object.assign(e.dataset, { id, key: 'row ' + id, look });
    e.style.borderInlineStart = kind.edge;
    e.classList.remove('wait', 'lost');
    e.classList.toggle('front', id === s.front);
    const [arrow, , name, note, dot] = /** @type {[SVGElement, Element, HTMLElement, HTMLElement, HTMLElement]} */ (/** @type {unknown} */ ([...e.children])), words = of.note(t);
    arrow.style.visibility = t.count ? '' : 'hidden';
    if (name.textContent !== t.name) name.textContent = t.name || id;
    if (note.textContent !== words) note.textContent = words;
    dot.hidden = !opened;
    const label = [t.name || id, words, opened ? of.words('open') : ''].filter(Boolean).join(', ');
    aria(e, { ...mark, selected: id === s.chosen, expanded: t.count ? on : null, label, busy: null });
  }
  /** a row whose thing has not come @param {HTMLElement} e @param {boolean} bad @param {boolean} first @param {Mark} mark */
  function empty(e, bad, first, mark) {
    const text = !first ? '' : of.words(bad ? 'lostRows' : 'loading');
    e.classList.add('wait');
    e.classList.toggle('lost', bad);
    delete e.dataset['id'];
    e.dataset['key'] = 'row ' + mark.posinset;
    if (e.textContent !== text || !e.firstChild) e.replaceChildren(h('span', { class: 'n', text }));
    aria(e, { ...mark, selected: null, expanded: null, label: of.words(bad ? 'lostRows' : 'loading'), busy: bad ? null : true });
  }

  // ---- going about in it
  /** the window goes where a row is seen @param {number} r */
  function seen(r) {
    const y = list.offsetTop + offset(r), edge = Math.min(6, high / 4);
    const height = offset(r + 1) - offset(r);
    if (y - edge < box.scrollTop || height + 2 * edge >= box.clientHeight)
      box.scrollTop = Math.max(0, y - edge);
    else if (y + height + edge > box.scrollTop + box.clientHeight)
      box.scrollTop = y + height + edge - box.clientHeight;
  }
  const rowNow = () => /** @type {HTMLElement | undefined} */ ([...rows.values()].find(e => e.tabIndex === 0));
  /** @param {number} r @param {boolean} [choose] */
  function go(r, choose = true) {
    const q = rowAt(Math.max(0, Math.min(top.all - 1, r)));
    at = { n: q.n, i: q.i, id: data.nth(q.n.id, q.i) };
    seen(numberOf(at.n, at.i));
    owed = choose && at.id === null ? 'choose' : '';
    show();
    seen(numberOf(at.n, at.i));
    rowNow()?.focus({ preventScroll: true });
    if (choose && at.id !== null) of.choose(at.id);
  }
  /** @param {string} id */
  function fold(id) {
    const k = nodeOf(at.n, id);
    extra.clear();
    if (k) shutNode(k); else openNode(at.n, id, at.i);
    show();
  }
  /** asks again for the page that a row is in */
  const again = () => { const r = looks.get(pageOf(at.n, at.i))?.r; if (r?.state === 'failed') r.retry(); };
  /** opens everything over a thing and goes to its row, wherever it is @param {string} id */
  async function reveal(id) {
    finding.abort();
    const stop = finding = new AbortController();
    /** @type {{ id: string, at: number }[]} */ let way = data.way(id).map(t => ({ id: t.id, at: data.at(t.id) }));
    const known = () => way.findIndex(q => q.id === root);
    if (known() < 0 || way.slice(known() + 1).some(q => q.at < 0)) {
      try { way = [{ id: data.source.root, at: 0 }, ...await data.find(id, stop.signal) || []]; } catch { return; }
      if (stop.signal.aborted || shut) return;
    }
    const l = known() < 0 ? [] : way.slice(known() + 1), last = l.pop();
    if (!last || last.id !== id) return;
    let n = top;
    for (const q of l) n = openNode(n, q.id, q.at);
    at = { n, i: last.at, id: data.thing(id) ? id : null };
    owed = 'show';
    show();
  }

  list.addEventListener('click', (/** @type {MouseEvent} */ e) => {
    const row = /** @type {Element} */ (e.target).closest('.za-row');
    if (!(row instanceof HTMLElement)) return;
    go(Number(row.dataset['row']), false);
    const id = at.id;
    if (id === null) { again(); return; }
    const t = /** @type {Thing} */ (data.thing(id));
    if (t.count && (/** @type {Element} */ (e.target).closest('.t') || !of.opens(t))) { fold(id); of.choose(id); } else of.enter(id);
  });
  // (a row may have the focus from elsewhere, as from a screen reader)
  list.addEventListener('focusin', (/** @type {FocusEvent} */ e) => {
    const row = /** @type {HTMLElement} */ (e.target);
    if (row.tabIndex === 0 || !row.dataset['row']) return;
    const q = rowAt(Number(row.dataset['row']));
    at = { n: q.n, i: q.i, id: data.nth(q.n.id, q.i) };
    for (const r of rows.values()) r.tabIndex = r === row ? 0 : -1;
  });
  list.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const { id } = at, t = id === null ? null : data.thing(id), r = numberOf(at.n, at.i), page = Math.max(1, Math.floor(box.clientHeight / high) - 1), on = !!nodeOf(at.n, id);
    if (e.key === 'ArrowDown') { if (r + 1 < top.all) go(r + 1); }
    else if (e.key === 'ArrowUp') { if (r > 0) go(r - 1); }
    else if (e.key === 'PageDown') go(r + page);
    else if (e.key === 'PageUp') go(r - page);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(top.all - 1);
    else if (e.key === 'ArrowRight') { if (t?.count) { if (on) go(r + 1); else fold(t.id); } }
    else if (e.key === 'ArrowLeft') { if (on && t) fold(t.id); else if (at.n.up) go(numberOf(at.n.up, at.n.i)); }
    else if (e.key === 'Enter' || e.key === ' ') {
      if (!t) again();
      else if (t.count && (e.key === ' ' || !of.opens(t))) fold(t.id);
      else if (e.key === ' ') of.choose(t.id); else of.enter(t.id);
    } else if (e.key.length === 1) {
      typed = e.timeStamp - when < 700 ? typed + e.key.toLowerCase() : e.key.toLowerCase();
      when = e.timeStamp;
      // (of those that are here)
      for (let k = typed.length > 1 ? 0 : 1; k <= top.all; ++k) {
        const q = rowAt((r + k) % top.all), n = data.nth(q.n.id, q.i);
        if (n !== null && /** @type {Thing} */ (data.thing(n)).name.toLowerCase().startsWith(typed)) { go((r + k) % top.all); break; }
      }
    } else return;
    e.preventDefault();
    e.stopPropagation();
  });
  // (a hand that scrolls has given up what was to be shown)
  const hand = () => { if (owed === 'show') owed = ''; };
  box.addEventListener('wheel', hand, { passive: true });
  box.addEventListener('touchmove', hand, { passive: true });
  box.addEventListener('scroll', show, { passive: true });
  show();
  if (chosen !== null) reveal(chosen);
  return {
    show() {
      const s = of.state();
      // what was chosen elsewhere is shown here
      if (s.chosen !== chosen) { chosen = s.chosen; if (chosen !== null && chosen !== at.id) { reveal(chosen); return; } }
      show();
    },
    update: soon,
    renew() { high = 0; },
    resize() { high = 0; show(); },
    close() {
      shut = true;
      finding.abort();
      box.removeEventListener('wheel', hand);
      box.removeEventListener('touchmove', hand);
      box.removeEventListener('scroll', show);
      for (const l of looks.values()) l.stop();
      looks.clear();
      list.remove();
      message.remove();
    },
  };
}
/** The things in a thing, large enough to choose from at a glance. Of very many it is a list @param {HTMLElement} box @param {string} id @param {Of} of */
function mountTiles(box, id, of) {
  const list = h('ul', { class: 'za-tiles' });
  /** @type {ReturnType<typeof mountList> | null} */ let long = null;
  /** @type {HTMLElement | null} */ let sign1 = null;
  let key = '';
  /** @type {Rows} */ let last;
  function show() {
    const r = last;
    if (long) { long.show(); return; }
    sign1?.remove();
    sign1 = null;
    if (r.value?.total === 0) {
      list.remove();
      box.append(sign1 = h('p', { class: 'za-page', role: 'status', text: of.words('empty') }));
      return;
    }
    if (r.value === null) { box.append(sign1 = wait(of.words, r)); return; }
    if ((r.value.total ?? Infinity) > TILES) { list.remove(); long = mountList(box, id, of); return; }
    const l = r.value.things.map(t => {
      const { color, ink, sign, edge } = of.kind(t);
      return { id: t.id, name: t.name || t.id, count: t.count, note: of.note(t), color, ink, sign, edge };
    });
    const now = JSON.stringify(l);
    if (!list.isConnected) box.append(list);
    if (now === key) return;
    key = now;
    const had = list.contains(document.activeElement) ? /** @type {HTMLElement} */ (document.activeElement).dataset['key'] : null;
    list.replaceChildren(...l.map(t => {
      const button = h('button', { type: 'button', 'data-key': 'tile ' + t.id, onclick: () => of.enter(t.id) },
        chip(t, t), h('span', null, h('b', { text: t.name }), t.note ? h('small', { text: t.note }) : null));
      button.style.borderInlineStart = t.edge;
      return h('li', null, button);
    }));
    if (had) [...list.querySelectorAll('button')].find(b => b.dataset['key'] === had)?.focus({ preventScroll: true });
  }
  const stop = of.data.children(id, { from: 0, limit: TILES }, (/** @type {Rows} */ r) => {
    last = r;
    show();
  });
  return { resize() { long?.resize(); }, show, close() { stop(); long?.close(); list.remove(); sign1?.remove(); } };
}
export { chip, mountList, mountTiles, wait };
