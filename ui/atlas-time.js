// @ts-check
// THE PAGE OF EVENTS IN TIME (docs/ZUI-SPACES.md). lib/atlas/time.js says what is where; this puts it on
// the page as headings and buttons, each at the
// size it is read at, so that a screen reader and a keyboard have the same events as a finger. An event is
// opened on the map's page, which has the
// article and the filmstrip of the events beside it. MIT
(() => {
'use strict';
const W = /** @type {any} */ (window), When = W.S88AtlasWhen, T = W.S88AtlasTime,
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
const main = $('#time'), axis = el('div', { className: 'tx', 'aria-hidden': 'true' }), boxes = el('div'),
  loose = el('div', { className: 'tl' }), none = el('div', { className: 'tn', hidden: true });
main.append(axis, boxes, none);
$('#foot').append(loose, el('span', { id: 'credit' }));
/** @type {Array<{ id: string, name: string, color: string, n: number }>} */ let kinds = [];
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
const color = (/** @type {string} */ k) => (kinds.find(q => q.id === k) || { color: '#999' }).color;
const px = (/** @type {number} */ n) => `translateY(${n.toFixed(2)}px)`;

function paint() {
  const u = time.size, left = parseFloat(getComputedStyle(axis).width), q = time.picture(left + 8 + 6),
    seen = new Set(), chosen = time.chosen ? time.chosen.id : '';
  const put = (/** @type {string} */ key, /** @type {() => any} */ make, /** @type {HTMLElement} */ into) =>
    {
    let e = had.get(key);
    if (!e) {
      e = make();
      had.set(key, e);
      into.append(e);
    }
    seen.add(key);
    return e;
  };
  for (const t of q.ticks) {
    const e = put('x' + t.t + t.text + t.held,
      () => el('span', { textContent: t.text, className: t.held ? 'held' : '' }), axis);
    e.style.transform = px(t.y);
  }
  for (const b of q.boxes) {
    const key = 'b' + b.key + '|' + b.step.to + '|' + b.step.n, one = b.step.n === 1, e = put(key, () => {
      const s = el('section',
        { className: one ? 'tb one' : 'tb', 'aria-label': b.head || b.step.some[0].text });
      const bar = el('div', { className: 'kb' });
      b.step.kinds.forEach((/** @type {number} */ n, /** @type {number} */ i) =>
        { if (n && kinds[i]) bar.append(el('b', { style: `flex:${n};background:${kinds[i].color}` })); });
      s.append(bar);
      if (!one) s.append(
        el('h2', {}, [el('button',
        { type: 'button', textContent: b.head,
        onclick: () => run('time.show', { from: b.step.from, to: b.step.to }) })]));
      s.rows = new Map();
      return s;
    }, boxes);
    e.style.transform = px(b.y);
    e.style.height = (one ? T.ROW * u : Math.max(4, b.h - 4)) + 'px';
    // (a heading is held at the top while what it is of goes by under it)
    const h = one ? null : e.children[1];
    if (h) h.style.transform = px(T.clamp(-b.y, 0, Math.max(0, b.h - 4 - T.HEAD * u)));
    const here = new Set();
    let last = null;
    for (const r of b.rows) {
      here.add(r.m.id);
      let w = e.rows.get(r.m.id);
      if (!w) {
        w = el('button', { type: 'button', className: 'te', title: r.m.text, tabIndex: -1 },
          [el('i', { style: `background:${color(r.m.kind)}` }),
          el('time', { textContent: T.dated(r.m, b.step), className: b.h < 200 ? 'far' : '' }),
          el('span', { textContent: r.m.text })]);
        w.moment = r.m;
        e.rows.set(r.m.id, w);
        if (last) last.after(w);
        else (h || e.children[0]).after(w);
      }
      last = w;
      w.className = r.m.id === chosen ? 'te on' : 'te';
      w.style.transform = `translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px)`;
      w.style.width = r.w + 'px';
    }
    if (b.more) {
      here.add('more');
      const room = Math.max(1, Math.floor((b.h - T.HEAD * u - 6) / (T.ROW * u))), i = b.rows.length;
      let w = e.rows.get('more');
      if (!w) {
        w = el('button', { type: 'button', className: 'te more', tabIndex: -1,
          onclick: () => run('time.show', { from: b.step.from, to: b.step.to }) });
        e.append(w);
        e.rows.set('more', w);
      }
      const wide = b.rows[0].w,
        fits = room * Math.round((b.rows[0].w ? (time.width - left - 14) / wide : 1)) > i;
      w.hidden = !fits;
      w.textContent = `and ${b.more.toLocaleString('en')} more`;
      w.style.transform =
        `translate(${(Math.floor(i / room) * wide).toFixed(1)}px,${(T.HEAD * u + (i % room) * T.ROW * u).toFixed(1)}px)`;
    }
    for (const [id, w] of e.rows) if (!here.has(id)) {
      w.remove();
      e.rows.delete(id);
    }
  }
  for (const [k, e] of had) if (!seen.has(k)) {
    e.remove();
    had.delete(k);
  }
  none.hidden = !q.whole || q.boxes.length > 0;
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
    const mine = ++n, r = await fetch(at + 'find?q=' + encodeURIComponent(field.value)).then(x => x.json())
      .catch(() => null);
    if (mine !== n || !finding) return;
    if (!r) { hits.replaceChildren(
      el('li', { className: 'none', textContent: 'The events could not be fetched' })); return; }
    hits.replaceChildren(
      ...r.hits.map((/** @type {any} */ m) =>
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
function keys() {
  const jump = el('select',
    { 'aria-label': 'Go to', onchange: (/** @type {any} */ e) => { run('time.age', { age: e.target.value });
    e.target.selectedIndex = 0; main.focus(); } },
    [el('option', { textContent: 'Go to', value: '', disabled: true, selected: true }),
    ...time.AGES.map((/** @type {any} */ a) => el('option', { textContent: a.name, value: a.id }))]);
  $('#key').replaceChildren(
    ...kinds.map(k =>
    el('button', { type: 'button', 'aria-pressed': String(time.liked === k.id),
    title: `${k.n.toLocaleString('en')} events`, onclick: () => { run('time.like', { like: k.id }); keys();
    settled(); } }, [el('i', { style: 'background:' + k.color }), k.name])), jump);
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
  const u = T.unitFor(time.height / (time.view.to - time.view.from), time.size),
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
        [el('i', { style: 'background:' + color(m.kind) }),
        el('span', { style: 'white-space:normal', textContent: m.text })])]))));
    };
    return b;
  }));
}
none.append('No events here', el('br'),
  el('button', { type: 'button', textContent: 'The one before', onclick: () => run('time.before') }),
  el('button', { type: 'button', textContent: 'The next one', onclick: () => run('time.next') }));

// ---- fingers, wheel and keys
main.addEventListener('wheel', e => {
  e.preventDefault();
  const y = e.clientY - main.getBoundingClientRect().top, d = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaY;
  if (e.ctrlKey || e.metaKey) time.zoom(Math.exp(-T.clamp(d, -80, 80) * 0.01), y);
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
  if (!about) { main.textContent = 'The events could not be fetched. Is the server running?'; return; }
  kinds = about.kinds;
  document.title = about.title;
  $('#credit').append(
    el('b', { textContent: `${about.n.toLocaleString('en')} events, in the words of their articles. ` }),
    about.credit);
  size();
  const from = Number(params.get('from')), to = Number(params.get('to'));
  time.set(params.has('from') && to > from ? { from, to } : time.age('all'));
  if (params.get('like')) time.like(params.get('like'));
  keys();
  await time.ready();
  W.timeReady = true;
})();
})();
