// @ts-check
// THE PAGE OF EVENTS IN TIME (docs/ZUI-SPACES.md). lib/atlas/time.js says what is where; this puts it on
// the page as headings and buttons, each at the
// size it is read at, so that a screen reader and a keyboard have the same events as a finger. An event is
// opened on the map's page, which has the
// article and the filmstrip of the events beside it. MIT
import * as T from './lib/atlas/time.js';
import * as When from './lib/atlas/when.js';
const W = /** @type {any} */ (window),
  params = new URLSearchParams(location.search);
const $ = (/** @type {string} */ s) => /** @type {HTMLElement} */ (document.querySelector(s)),
  at = params.get('from-server') || 'time/';
/** @param {string} tag @param {Record<string, any>} [o] @param {Array<Node | string>} [kids] @returns {any}
 * */
const el = (tag, o = {}, kids = []) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(o)) if (k in e && k !== 'style') /** @type {any} */ (e)[k] = v;
  else e.setAttribute(k, v);
  e.append(...kids);
  return e;
};
const icon = (/** @type {string} */ d) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const main = $('#time'), axis = el('div', { className: 'tx', 'aria-hidden': 'true' }), boxes = el('div'), over = el('div', { className: 'th' }),
  loose = el('div', { className: 'tl' });
main.append(axis, boxes, over);
$('#foot').append(loose, el('span', { id: 'credit' }));
/** @type {Map<string, { id: string, name: string, color: string, n: number }>} */ let subjects = new Map();
/** how wide words are in the letters they are set in, each reckoned once */
const pen = /** @type {CanvasRenderingContext2D} */ (document.createElement('canvas').getContext('2d')), wide = new Map();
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
  ask: async (/** @type {string} */ what, /** @type {Record<string, any>} */ q) => {
    const r = await fetch(
      at + what + '?' + new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)])));
    if (!r.ok) throw Error(String(r.status));
    return r.json();
  },
  measure,
  still: () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  say: (/** @type {string} */ s) => { $('#say').textContent = s; },
  opened: (/** @type {string} */ id) => { address();
    location.href = 'atlas.html#in/' + encodeURIComponent(id); },
  changed: () => wake(),
});
W.time = time;
const run = (/** @type {string} */ id, /** @type {any} */ a = {}) => time.run(id, a);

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
 * {Map<string, any>} */ const had = new Map();
const px = (/** @type {number} */ n) => `translateY(${n.toFixed(2)}px)`,
  to = (/** @type {any} */ q) => `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`;
const swatch = (/** @type {string} */ id) => el('i', { style: 'background:' + subjects.get(id)?.color });
/** the name of a subject, which shows it alone and then all of them again */
const subject = (/** @type {string} */ id) => el('button', { type: 'button', 'aria-pressed': String(time.liked === id),
  onclick: () => { run('time.like', { like: id }); keys(); settled(); } }, [swatch(id), el('span', { textContent: subjects.get(id)?.name })]);

function paint() {
  const u = time.size, left = parseFloat(getComputedStyle(axis).width), q = time.picture(left + 8),
    seen = new Set(), chosen = time.chosen ? time.chosen.id : '';
  /** what is in a holder by its key: made when it is new, and taken out when it is not asked for again
   * @param {Map<string, any>} map @param {Set<string>} kept @param {string} key @param {() => any} make @param {HTMLElement} into */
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
  const clear = (/** @type {Map<string, any>} */ map, /** @type {Set<string>} */ kept) => {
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
  if (q.now != null) put(had, seen, 'now', () => el('span', { textContent: S88L10n.t('ui-atlas-time-now-textContent'), className: 'now' }), axis).style.transform = px(q.now);
  for (const s of q.strips) {
    const key = 's' + s.columns.map((/** @type {any} */ c) => c.id).join() + time.liked;
    const e = put(had, seen, key, () => el('div', { className: 'ths' }, s.columns.map((/** @type {any} */ c) => subject(c.id))), over);
    e.style.transform = px(s.y);
    s.columns.forEach((/** @type {any} */ c, /** @type {number} */ i) => { e.children[i].style.width = c.w + 'px'; });
  }
  for (const b of q.boxes) {
    const one = b.step.n === 1, e = put(had, seen, 'b' + b.key + '|' + b.step.to + '|' + b.step.n, () => {
      const s = el('section', { className: one ? 'tb one' : 'tb', 'aria-label': b.head || b.step.some[0].text });
      if (!one) s.append(el('h2', {}, [el('button', { type: 'button', textContent: b.head,
        onclick: () => run('time.show', { from: b.step.from, to: b.step.to }) })]));
      s.rows = new Map();
      return s;
    }, boxes);
    e.style.transform = px(b.y);
    e.style.height = Math.max(4, b.h - 4) + 'px';
    // (a heading is held at the top while what it is of goes by under it)
    if (!one) e.children[0].style.transform = px(b.top);
    const here = new Set();
    for (const l of b.labels) {
      const w = put(e.rows, here, 'l' + l.id + time.liked, () => Object.assign(subject(l.id), { className: 'tn' }), e);
      w.style.transform = to(l);
      w.style.width = l.w + 'px';
    }
    for (const r of b.rows) {
      const w = put(e.rows, here, r.m.id, () => {
        const w = el('button', { type: 'button', className: 'te', title: r.m.text, tabIndex: -1 }, [
          el('span', {}, [el('time', { textContent: r.date }), r.m.text])]);
        w.moment = r.m;
        return w;
      }, e);
      w.className = r.m.id === chosen ? 'te on' : 'te';
      w.style.transform = to(r);
      w.style.width = r.w + 'px';
      w.style.height = r.h + 'px';
      w.firstChild.style.webkitLineClamp = String(r.lines);
    }
    for (const m of b.mores) {
      const w = put(e.rows, here, 'more' + Math.round(m.x), () => el('button', { type: 'button', className: 'te rest', tabIndex: -1,
        onclick: () => run('time.show', { from: b.step.from, to: b.step.to }) }), e);
      w.textContent = S88L10n.t('ui-atlas-time-and-value-more-textContent', { value: String(m.n.toLocaleString('en')) });
      w.style.transform = to(m);
      w.style.width = m.w + 'px';
    }
    clear(e.rows, here);
  }
  clear(had, seen);
  bar(q.title);
}

// ---- the bar: what holds what is seen, and what is seen
let wasBar = '', finding = false;
function bar(/** @type {string} */ title) {
  const ups = time.holders().filter((/** @type {any} */ h) => h.name !== title),
    key = title + '|' + ups.map((/** @type {any} */ h) => h.name).join('|') + time.canBack;
  if (finding || key === wasBar) return;
  wasBar = key;
  const where = el('div', { className: 'where' });
  where.append(el('button', { type: 'button', textContent: S88L10n.t('ui-atlas-time-all-time-textContent'), onclick: () => run('time.home') }),
    el('i', { textContent: '/' }));
  for (const h of ups) where.append(
    el('button', { type: 'button', textContent: h.name,
    onclick: () => run('time.show', { from: h.from, to: h.to }) }), el('i', { textContent: '/' }));
  where.append(el('button', { type: 'button', textContent: title, 'aria-current': 'true' }));
  const button = (/** @type {string} */ name, /** @type {string} */ d, /** @type {() => void} */ does) =>
    el('button', { type: 'button', className: 'sq', 'aria-label': name, title: name, innerHTML: icon(d),
    onclick: does });
  $('#bar').replaceChildren(where, button(S88L10n.t('ui-atlas-time-zoom-out-label'), 'M5 12h14', () => run('time.farther')),
    button(S88L10n.t('ui-atlas-time-zoom-in-label'), 'M12 5v14M5 12h14', () => run('time.closer')),
    button(S88L10n.t('ui-atlas-time-larger-type-label'), 'M3 18 8 6l5 12M5 14h6M15 18l3-7 3 7M16 16h4',
      () => { setType(time.size >= 1.75 ? 1 : time.size + 0.25); }),
      button(S88L10n.t('ui-atlas-time-find-an-event-label'), 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5', find));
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
    { className: 'field', type: 'search', placeholder: S88L10n.t('ui-atlas-time-find-an-event-placeholder'), 'aria-label': S88L10n.t('ui-atlas-time-find-an-event-spoken') }),
    hits = el('ul', { className: 'hits' });
  const shut = () => { finding = false; wasBar = ''; $('#bar').classList.remove('finding'); paint();
    main.focus(); };
  let n = 0;
  field.oninput = async () => {
    const mine = ++n, r = await fetch(at + 'find?q=' + encodeURIComponent(field.value)).then(x => x.json())
      .catch(() => null);
    if (mine !== n || !finding) return;
    if (!r) { hits.replaceChildren(
      el('li', { className: 'none', textContent: S88L10n.t('ui-atlas-time-the-events-could-not-be-fetched-textContent') })); return; }
    hits.replaceChildren(
      ...r.hits.map((/** @type {any} */ m) =>
      el('li', {}, [el('button', { type: 'button', onclick: () => { shut(); time.choose(m.id, true); } },
      [el('small', { textContent: When.said(m.from, m.to) }), el('span', { textContent: m.text })])])));
    if (!r.hits.length && field.value.trim()) hits.append(
      el('li', { className: 'none', textContent: S88L10n.t('ui-atlas-time-no-event-has-these-words-textContent') }));
  };
  field.onkeydown = (/** @type {KeyboardEvent} */ e) => {
    e.stopPropagation();
    if (e.key === 'Escape') shut();
    if (e.key === 'Enter' || e.key === 'ArrowDown') { const b = hits.querySelector('button');
      if (b) { if (e.key === 'Enter') b.click(); else b.focus(); } e.preventDefault(); }
  };
  $('#bar').classList.add('finding');
  $('#bar').replaceChildren(field,
    el('button', { type: 'button', className: 'sq', 'aria-label': S88L10n.t('ui-atlas-time-close-spoken'),
    innerHTML: icon('M6 6l12 12M18 6 6 18'), onclick: shut }), hits);
  field.focus();
}
/** the ages to go to, and on a narrow window, where the subjects have no headings of their own, a list of those */
function keys() {
  const list = (/** @type {string} */ name, /** @type {any[]} */ options, /** @type {(v: string) => void} */ does) => el('select',
    { 'aria-label': name, onchange: (/** @type {any} */ e) => { does(e.target.value); main.focus(); } },
    options.map(o => el('option', { textContent: o.name, value: o.id, selected: !!o.on, disabled: !!o.off })));
  const age = (/** @type {string} */ id) => run('time.age', { age: id });
  $('#key').replaceChildren(
    ...time.AGES.map((/** @type {any} */ a) => el('button', { type: 'button', className: 'age', textContent: a.name, onclick: () => age(a.id) })),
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
  if (seen.whole && !seen.boxes.length) $('#say').textContent = S88L10n.t('ui-atlas-time-no-events-title-textContent', { title: String(seen.title) });
  const u = time.unit(),
    mid = time.at(time.height / 2), key = u.id + '|' + When.floor(mid, u) + time.liked;
  if (key === loosely) return;
  loosely = key;
  const r = u.years > 200 ? { loose: [] }
    : await fetch(`${at}loose?unit=${u.id}&at=${mid}&like=${time.liked}`).then(x => x.json())
    .catch(() => ({ loose: [] }));
  if (loosely !== key) return;
  const l = r.loose.filter((/** @type {any} */ g) => g.to - g.from < 1100)
    .slice(0, matchMedia('(max-width: 700px)').matches ? 1 : 3);
  loose.replaceChildren(...l.map((/** @type {any} */ g) => {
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
        g.some.map((/** @type {any} */ m) =>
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
    const on = /** @type {any} */ (/** @type {Element} */ (e.target).closest('.te'));
    time.zoom(Math.exp(-T.clamp(d, -80, 80) * 0.01), y, false, on && on.moment ? on.moment.id : '');
    time.besides();
  }
  else time.pan(d);
}, { passive: false });
/** @type {Map<number, { x: number, y: number }>} */ const down = new Map();
let far = 0, speed = 0, lastT = 0, throwing = 0;
const gap = () => { const [a, b] = [...down.values()];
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
  const b = /** @type {any} */ (/** @type {Element} */ (e.target).closest('.te'));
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
  const c = time.commands.find((/** @type {any} */ q) => q.keys && q.keys.includes(e.key));
  if (!c) return;
  e.preventDefault();
  run(c.id, /^Page/.test(e.key) ? { by: 0.9 } : {});
});
function size() { const b = main.getBoundingClientRect(); time.resize(b.width, b.height); }
new ResizeObserver(size).observe(main);

(async () => {
  const about = await fetch(at + 'about').then(r => r.json()).catch(() => null);
  if (!about) { main.textContent = S88L10n.t('ui-atlas-time-the-events-could-not-be-fetched-textContent-2'); return; }
  subjects = new Map(about.subjects.map((/** @type {any} */ q) => [q.id, q]));
  time.setSubjects(about.subjects);
  document.title = about.title;
  $('#credit').append(
    el('b', { textContent: S88L10n.t('ui-atlas-time-value-events-in-the-words-of-textContent', { value: String(about.n.toLocaleString('en')) }) }),
    about.credit);
  size();
  const from = Number(params.get('from')), to = Number(params.get('to'));
  time.set(params.has('from') && to > from ? { from, to } : time.age('all'));
  if (subjects.has(params.get('like') || '')) time.like(params.get('like'));
  keys();
  await time.ready();
  W.timeReady = true;
})();
