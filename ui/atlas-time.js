// @ts-check
// THE PAGE OF EVENTS IN TIME (docs/ZUI-SPACES.md). lib/atlas/time.js says what is where; this puts it on
// the page as headings and buttons, each at the
// size it is read at, so that a screen reader and a keyboard have the same events as a finger. An event is
// opened on the map's page, which has the
// article and the filmstrip of the events beside it. MIT
import * as T from './lib/atlas/time.js';
import * as When from './lib/atlas/when.js';
/** An event on the page, with what it is of @typedef {HTMLElement & { moment?: T.Moment }} Row */
/** A thing on the page. A box has what is in it, by its key @typedef {HTMLElement & { rows?: Map<string, Row> }} Thing */
/** How an element is made: what it has, and its attributes
 * @template {keyof HTMLElementTagNameMap} K
 * @typedef {Partial<Omit<HTMLElementTagNameMap[K], 'style'>> & { style?: string, [aria: `aria-${string}`]: string }} Made */
/** Some events that are known only to a longer time @typedef {{ from: number, to: number, n: number, some: T.Moment[] }} Loose */
const W = /** @type {Window & { time?: typeof time, timeStats?: typeof stats, timeReady?: boolean }} */ (window),
  params = new URLSearchParams(location.search);
const $ = (/** @type {string} */ s) => /** @type {HTMLElement} */ (document.querySelector(s)),
  at = params.get('from-server') || 'time/';
/** @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag @param {Made<K>} [o] @param {Array<Node | string>} [kids] @returns {HTMLElementTagNameMap[K]}
 * */
const el = (tag, o = {}, kids = []) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(/** @type {Record<string, unknown>} */ (o))) if (k in e && k !== 'style') Object.assign(e, { [k]: v });
  else e.setAttribute(k, String(v));
  e.append(...kids);
  return e;
};
const icon = (/** @type {string} */ d) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const main = $('#time'), axis = el('div', { className: 'tx', 'aria-hidden': 'true' }), boxes = el('div'), over = el('div', { className: 'th' }),
  loose = el('div', { className: 'tl' });
main.append(axis, boxes, over);
$('#foot').append(loose, el('span', { id: 'credit' }));
/** @type {Map<string, T.Subject>} */ let subjects = new Map();
/** how wide words are in the letters they are set in, each reckoned once */
const pen = /** @type {CanvasRenderingContext2D} */ (document.createElement('canvas').getContext('2d')), /** @type {Map<string, number>} */ wide = new Map();
function measure(/** @type {string} */ t) {
  let w = wide.get(t);
  if (w == null) {
    if (wide.size > 50000) wide.clear();
    pen.font = `500 13px ${getComputedStyle(document.body).fontFamily}`;
    // (a hair more than it is, so that a line is never one more than was reckoned)
    wide.set(t, w = pen.measureText(t).width * 1.01);
  }
  return w;
}
let asked = false, loosely = '', settle = 0;

const time = T.create({
  now: new Date().getFullYear() + (Date.now() - new Date(new Date().getFullYear(), 0, 1)
    .getTime()) / 31557600000,
  ask: /** @type {T.Ask} */ (async (/** @type {string} */ what, /** @type {Record<string, string | number>} */ q) => {
    const r = await fetch(
      at + what + '?' + new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)])));
    if (!r.ok) throw Error(String(r.status));
    return r.json();
  }),
  measure,
  still: () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  say: (/** @type {string} */ s) => { $('#say').textContent = s; },
  opened: (/** @type {string} */ id) => { address();
    location.href = 'atlas.html#in/' + encodeURIComponent(id); },
  changed: () => wake(),
});
W.time = time;
const run = (/** @type {string} */ id, /** @type {{ readonly [name: string]: unknown }} */ a = {}) => time.run(id, a);

// ---- the picture
/** @type {{ frames: number, work: number[] }} */ const stats = { frames: 0, work: [] };
W.timeStats = stats;
function wake() {
  if (asked) return;
  asked = true;
  requestAnimationFrame(() => {
    asked = false;
    const t = performance.now(), more = time.tick();
    paint();
    ++stats.frames;
    stats.work.push(performance.now() - t);
    if (stats.work.length > 2000) stats.work.splice(0, 1000);
    if (more) wake();
    clearTimeout(settle);
    settle = window.setTimeout(settled, 220);
  });
}
/** the things on the page now, by what they are, so that one that stays is moved and not made again @type
 * {Map<string, Thing>} */ const had = new Map();
const px = (/** @type {number} */ n) => `translateY(${n.toFixed(2)}px)`,
  to = (/** @type {{ x: number, y: number }} */ q) => `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`;
const swatch = (/** @type {string} */ id) => el('i', { style: 'background:' + subjects.get(id)?.color });
/** the name of a subject, which shows it alone and then all of them again */
const subject = (/** @type {string} */ id) => el('button', { type: 'button', 'aria-pressed': String(time.liked === id),
  onclick: () => { run('time.like', { like: id }); keys(); settled(); } }, [swatch(id), el('span', { textContent: subjects.get(id)?.name ?? '' })]);

function paint() {
  const left = parseFloat(getComputedStyle(axis).width), q = time.picture(left + 8),
    /** @type {Set<string>} */ seen = new Set(), chosen = time.chosen ? time.chosen.id : '';
  /** what is in a holder by its key: made when it is new, and taken out when it is not asked for again
   * @template {HTMLElement} E
   * @param {Map<string, E>} map @param {Set<string>} kept @param {string} key @param {() => NoInfer<E>} make @param {HTMLElement} into */
  const put = (map, kept, key, make, into) => {
    let e = map.get(key);
    if (!e) {
      e = make();
      map.set(key, e);
      into.append(e);
    }
    kept.add(key);
    return e;
  };
  const clear = (/** @type {Map<string, HTMLElement>} */ map, /** @type {Set<string>} */ kept) => {
    for (const [k, e] of map) if (!kept.has(k)) {
      e.remove();
      map.delete(k);
    }
  };
  for (const t of q.ticks) {
    const e = put(had, seen, 'x' + t.t + t.text + t.held,
      () => el('span', { textContent: t.text, className: t.held ? 'held' : '' }), axis);
    e.style.transform = px(t.y);
  }
  if (q.now != null) put(had, seen, 'now', () => el('span', { textContent: 'Now', className: 'now' }), axis).style.transform = px(q.now);
  for (const s of q.strips) {
    const key = 's' + s.columns.map(c => c.id).join() + time.liked;
    const e = put(had, seen, key, () => el('div', { className: 'ths' }, s.columns.map(c => subject(c.id))), over);
    e.style.transform = px(s.y);
    s.columns.forEach((c, i) => { /** @type {HTMLElement} */ (e.children[i]).style.width = c.w + 'px'; });
  }
  for (const b of q.boxes) {
    const one = b.step.n === 1, e = put(had, seen, 'b' + b.key + '|' + b.step.to + '|' + b.step.n, () => {
      const s = el('section', { className: one ? 'tb one' : 'tb', 'aria-label': b.head || /** @type {T.Moment} */ (b.step.some[0]).text });
      if (!one) s.append(el('h2', {}, [el('button', { type: 'button', textContent: b.head,
        onclick: () => run('time.show', { from: b.step.from, to: b.step.to }) })]));
      return s;
    }, boxes), rows = e.rows ??= new Map();
    e.style.transform = px(b.y);
    e.style.height = Math.max(4, b.h - 4) + 'px';
    // (a heading is held at the top while what it is of goes by under it)
    if (!one) /** @type {HTMLElement} */ (e.children[0]).style.transform = px(b.top);
    /** @type {Set<string>} */ const here = new Set();
    for (const l of b.labels) {
      const w = put(rows, here, 'l' + l.id + time.liked, () => Object.assign(subject(l.id), { className: 'tn' }), e);
      w.style.transform = to(l);
      w.style.width = l.w + 'px';
    }
    for (const r of b.rows) {
      const w = put(rows, here, r.m.id, () => {
        /** @type {Row} */ const w = el('button', { type: 'button', className: 'te', title: r.m.text, tabIndex: -1 }, [
          el('span', {}, [el('time', { textContent: r.date }), r.m.text])]);
        w.moment = r.m;
        return w;
      }, e);
      w.className = r.m.id === chosen ? 'te on' : 'te';
      w.style.transform = to(r);
      w.style.width = r.w + 'px';
      w.style.height = r.h + 'px';
      /** @type {HTMLElement} */ (w.firstChild).style.webkitLineClamp = String(r.lines);
    }
    for (const m of b.mores) {
      const w = put(rows, here, 'more' + Math.round(m.x), () => el('button', { type: 'button', className: 'te rest', tabIndex: -1,
        onclick: () => run('time.show', { from: b.step.from, to: b.step.to }) }), e);
      w.textContent = `and ${m.n.toLocaleString('en')} more`;
      w.style.transform = to(m);
      w.style.width = m.w + 'px';
    }
    clear(rows, here);
  }
  clear(had, seen);
  bar(q.title);
}

// ---- the bar: what holds what is seen, and what is seen
let wasBar = '', finding = false;
function bar(/** @type {string} */ title) {
  const ups = time.holders().filter(h => h.name !== title),
    key = title + '|' + ups.map(h => h.name).join('|') + time.canBack;
  if (finding || key === wasBar) return;
  wasBar = key;
  const where = el('div', { className: 'where' });
  where.append(el('button', { type: 'button', textContent: 'All time', onclick: () => run('time.home') }),
    el('i', { textContent: '/' }));
  for (const h of ups) where.append(
    el('button', { type: 'button', textContent: h.name,
    onclick: () => run('time.show', { from: h.from, to: h.to }) }), el('i', { textContent: '/' }));
  where.append(el('button', { type: 'button', textContent: title, 'aria-current': 'true' }));
  const button = (/** @type {string} */ name, /** @type {string} */ d, /** @type {() => void} */ does) =>
    el('button', { type: 'button', className: 'sq', 'aria-label': name, title: name, innerHTML: icon(d),
    onclick: does });
  $('#bar').replaceChildren(where, button('Zoom out', 'M5 12h14', () => run('time.farther')),
    button('Zoom in', 'M12 5v14M5 12h14', () => run('time.closer')),
    button('Larger type', 'M3 18 8 6l5 12M5 14h6M15 18l3-7 3 7M16 16h4',
      () => { setType(time.size >= 1.75 ? 1 : time.size + 0.25); }),
      button('Find an event', 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5', find));
}
function setType(/** @type {number} */ n) {
  document.documentElement.style.setProperty('--u', String(n));
  run('time.type', { size: n });
  size();
}
/** words -> events, in time order */
function find() {
  finding = true;
  const field = el('input',
    { className: 'field', type: 'search', placeholder: 'Find an event', 'aria-label': 'Find an event' }),
    hits = el('ul', { className: 'hits' });
  const shut = () => { finding = false; wasBar = ''; $('#bar').classList.remove('finding'); paint();
    main.focus(); };
  let n = 0;
  field.oninput = async () => {
    const mine = ++n, r = await fetch(at + 'find?q=' + encodeURIComponent(field.value))
      .then(x => /** @type {Promise<{ hits: T.Moment[] }>} */ (x.json()))
      .catch(() => null);
    if (mine !== n || !finding) return;
    if (!r) { hits.replaceChildren(
      el('li', { className: 'none', textContent: 'The events could not be fetched' })); return; }
    hits.replaceChildren(
      ...r.hits.map(m =>
      el('li', {}, [el('button', { type: 'button', onclick: () => { shut(); time.choose(m.id, true); } },
      [el('small', { textContent: When.said(m.from, m.to) }), el('span', { textContent: m.text })])])));
    if (!r.hits.length && field.value.trim()) hits.append(
      el('li', { className: 'none', textContent: 'No event has these words' }));
  };
  field.onkeydown = (/** @type {KeyboardEvent} */ e) => {
    e.stopPropagation();
    if (e.key === 'Escape') shut();
    if (e.key === 'Enter' || e.key === 'ArrowDown') { const b = hits.querySelector('button');
      if (b) { if (e.key === 'Enter') b.click(); else b.focus(); } e.preventDefault(); }
  };
  $('#bar').classList.add('finding');
  $('#bar').replaceChildren(field,
    el('button', { type: 'button', className: 'sq', 'aria-label': 'Close',
    innerHTML: icon('M6 6l12 12M18 6 6 18'), onclick: shut }), hits);
  field.focus();
}
/** the ages to go to, and on a narrow window, where the subjects have no headings of their own, a list of those */
function keys() {
  const list = (/** @type {string} */ name, /** @type {ReadonlyArray<{ id: string, name: string, on?: boolean, off?: boolean }>} */ options, /** @type {(v: string) => void} */ does) => el('select',
    { 'aria-label': name, onchange: e => { does(/** @type {HTMLSelectElement} */ (e.target).value); main.focus(); } },
    options.map(o => el('option', { textContent: o.name, value: o.id, selected: !!o.on, disabled: !!o.off })));
  const age = (/** @type {string} */ id) => run('time.age', { age: id });
  $('#key').replaceChildren(
    ...time.AGES.map(a => el('button', { type: 'button', className: 'age', textContent: a.name, onclick: () => age(a.id) })),
    list('Go to', [{ id: '', name: 'Go to', on: true, off: true }, ...time.AGES], id => { age(id); keys(); }),
    list('Subject', [{ id: '', name: 'All subjects' }, ...[...subjects.values()].map(s => ({ ...s, on: s.id === time.liked }))],
      id => { if (id !== time.liked) run('time.like', { like: id || time.liked }); settled(); paint(); }));
}

// ---- when it has come to rest: the address, and what is only known to a year or a century here
function address() {
  const v = time.view, q = new URLSearchParams(location.search);
  q.set('from', String(v.from));
  q.set('to', String(v.to));
  if (time.liked) q.set('like', time.liked); else q.delete('like');
  history.replaceState(null, '', '?' + q);
}
async function settled() {
  if (time.moving) return;
  address();
  // (where nothing is known to have happened there is only time, and one goes on through it: it is told to who cannot see that)
  const seen = time.picture();
  time.besides();
  if (seen.whole && !seen.boxes.length) $('#say').textContent = 'No events, ' + seen.title;
  const u = time.unit(),
    mid = time.at(time.height / 2), key = u.id + '|' + When.floor(mid, u) + time.liked;
  if (key === loosely) return;
  loosely = key;
  const r = u.years > 200 ? { loose: [] }
    : await fetch(`${at}loose?unit=${u.id}&at=${mid}&like=${time.liked}`).then(x => /** @type {Promise<{ loose: Loose[] }>} */ (x.json()))
    .catch(() => ({ loose: [] }));
  if (loosely !== key) return;
  const l = r.loose.filter(g => g.to - g.from < 1100)
    .slice(0, matchMedia('(max-width: 700px)').matches ? 1 : 3);
  loose.replaceChildren(...l.map(g => {
    const when = g.to - g.from > 1.01 ? When.span(g.from, g.to) : When.said(g.from, g.to);
    const said = `Some time in ${when}: ${g.n.toLocaleString('en')} ${g.n === 1 ? 'event' : 'events'}`;
    const b = el('button', { type: 'button', textContent: said, 'aria-expanded': 'false' });
    b.onclick = () => {
      const open = b.getAttribute('aria-expanded') === 'true';
      for (const x of loose.querySelectorAll('ul')) x.remove();
      for (const x of loose.querySelectorAll('[aria-expanded]')) x.setAttribute('aria-expanded', 'false');
      if (open) return;
      b.setAttribute('aria-expanded', 'true');
      loose.prepend(el('ul', { 'aria-label': said },
        g.some.map(m =>
        el('li', {}, [el('button',
        { type: 'button', className: 'te', onclick: () => run('time.open', { id: m.id }) },
        [swatch(m.about),
        el('span', { style: 'white-space:normal', textContent: m.text })])]))));
    };
    return b;
  }));
}
// ---- fingers, wheel and keys
main.addEventListener('wheel', e => {
  e.preventDefault();
  const y = e.clientY - main.getBoundingClientRect().top, d = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaY;
  if (e.ctrlKey || e.metaKey) {
    /** @type {Row | null} */ const on = /** @type {Element} */ (e.target).closest('.te');
    time.zoom(Math.exp(-T.clamp(d, -80, 80) * 0.01), y, false, on && on.moment ? on.moment.id : '');
    time.besides();
  }
  else time.pan(d);
}, { passive: false });
/** @type {Map<number, { x: number, y: number }>} */ const down = new Map();
let far = 0, speed = 0, lastT = 0, throwing = 0;
const gap = () => { const [a, b] = /** @type {[a: { x: number, y: number }, b: { x: number, y: number }]} */ ([...down.values()]);
  return { d: Math.max(20, Math.abs(a.y - b.y), Math.hypot(a.x - b.x, a.y - b.y)), y: (a.y + b.y) / 2 }; };
main.addEventListener('pointerdown', e => {
  if (e.button) return;
  cancelAnimationFrame(throwing);
  time.stop();
  down.set(e.pointerId, { x: e.clientX, y: e.clientY });
  far = down.size > 1 ? 99 : 0;
  speed = 0;
  lastT = e.timeStamp;
});
window.addEventListener('pointermove', e => {
  const p = down.get(e.pointerId);
  if (!p) return;
  const dy = e.clientY - p.y, was = down.size === 2 ? gap() : null;
  far += Math.abs(dy) + Math.abs(e.clientX - p.x);
  if (far < 5) return;
  down.set(e.pointerId, { x: e.clientX, y: e.clientY });
  main.classList.add('held');
  if (was) {
    const is = gap();
    time.pan(was.y - is.y);
    time.zoom(is.d / was.d, is.y - main.getBoundingClientRect().top);
    time.besides();
    return;
  }
  time.pan(-dy);
  speed = 0.7 * speed + 0.3 * (-dy / Math.max(1, e.timeStamp - lastT));
  lastT = e.timeStamp;
});
const up = (/** @type {PointerEvent} */ e) => {
  if (!down.delete(e.pointerId) || down.size) return;
  main.classList.remove('held');
  if (far < 5 || Math.abs(speed) < 0.15 || e.timeStamp - lastT > 80 ||
    matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let t = performance.now();
  const on = (/** @type {number} */ now) => {
    const d = Math.min(40, now - t);
    t = now;
    time.pan(speed * d);
    speed *= Math.exp(-d / 325);
    if (Math.abs(speed) > 0.02) throwing = requestAnimationFrame(on);
  };
  throwing = requestAnimationFrame(on);
};
window.addEventListener('pointerup', up);
window.addEventListener('pointercancel', up);
// (a drag that ends on a name does not open it. The first touch of a name chooses it, and the next opens it)
main.addEventListener('click', e => {
  if (far >= 5) {
    e.preventDefault();
    e.stopPropagation();
    far = 0;
    return;
  }
  /** @type {Row | null} */ const b = /** @type {Element} */ (e.target).closest('.te');
  if (b && b.moment) {
    if (time.chosen && time.chosen.id === b.moment.id) run('time.open', { id: b.moment.id });
    else time.pick(b.moment);
  }
}, true);
main.addEventListener('dblclick',
  e => { if (!/** @type {Element} */ (e.target).closest('button')) run('time.closer',
  { at: e.clientY - main.getBoundingClientRect().top }); });
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || finding ||
    /^(INPUT|SELECT)$/.test(/** @type {Element} */ (e.target).tagName)) return;
  if (e.key === '/') { e.preventDefault(); find(); return; }
  const inButton = /** @type {Element} */ (e.target).closest('button');
  if (e.key === 'Enter' && inButton) return;
  const c = time.commands.find(q => q.keys && q.keys.includes(e.key));
  if (!c) return;
  e.preventDefault();
  run(c.id, /^Page/.test(e.key) ? { by: 0.9 } : {});
});
function size() { const b = main.getBoundingClientRect(); time.resize(b.width, b.height); }
new ResizeObserver(size).observe(main);

(async () => {
  const about = await fetch(at + 'about').then(r =>
    /** @type {Promise<{ title: string, n: number, credit: string, subjects: T.Subject[] }>} */ (r.json())).catch(() => null);
  if (!about) { main.textContent = 'The events could not be fetched. Is the server running?'; return; }
  subjects = new Map(about.subjects.map(q => [q.id, q]));
  time.setSubjects(about.subjects);
  document.title = about.title;
  $('#credit').append(
    el('b', { textContent: `${about.n.toLocaleString('en')} events, in the words of their articles. ` }),
    about.credit);
  size();
  const from = Number(params.get('from')), to = Number(params.get('to'));
  time.set(params.has('from') && to > from ? { from, to } : time.age('all'));
  const like = params.get('like') || '';
  if (subjects.has(like)) time.like(like);
  keys();
  await time.ready();
  W.timeReady = true;
})();
