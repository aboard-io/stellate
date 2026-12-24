// @ts-check
// THE FILMSTRIP: what is beside the open thing, each with its name and a small picture, to go from one to the next. It is kept
// while one is changed for another, so that it does not jump. MIT
(function (root) {
'use strict';
/** @typedef {{ id: string, name: string }} Item */
/** @typedef {{ lines?: string[], spans?: number[][], classes?: string[], url?: string, sheet?: any }} Preview */

const W = 132, H = 74, AT_ONCE = 4;
const INKS = /** @type {Record<string, string>} */ ({ keyword: '#7b2cbf', string: '#0b6b3a', comment: '#8a8980', number: '#a33d00', name: '#1846c7' });

/** Where a text begins to say something of its own. Every file of a large repository starts with the same licence, and a strip of those is a strip
 * of one picture @param {string[]} lines */
function afterLicence(lines) {
  let i = 0;
  while (i < lines.length && (!lines[i].trim() || /^\s*(#!|\/\/go:build|\/\/ \+build)/.test(lines[i]))) ++i;
  const a = i, block = /^\s*(\/\*|<!--)/.test(lines[i] || ''), mark = /^\s*(\/\/|#|--|;)/.exec(lines[i] || '');
  if (block) while (i < lines.length && !/\*\/|-->/.test(lines[i])) ++i;
  else if (mark) while (i + 1 < lines.length && lines[i + 1].trimStart().startsWith(mark[1])) ++i;
  else return 0;
  if (!/copyright|licen[cs]e/i.test(lines.slice(a, i + 1).join(' '))) return 0;
  for (++i; i < lines.length && !lines[i].trim();) ++i;
  return i < lines.length ? i : 0;
}

/** The first lines of a text, as small as print seen from across a room
 * @param {HTMLCanvasElement} cv @param {Preview} p */
function draw(cv, p) {
  const k = 2, c = cv.getContext('2d');
  if (!c) return;
  cv.width = W * k;
  cv.height = H * k;
  c.scale(k, k);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, W, H);
  if (p.sheet) {
    // (set as it would be in a box four times as large: small print, with its headings to be told apart)
    const by = 0.42, l = /** @type {any} */ (root).S88AtlasSheet.lay(p.sheet, (W - 12) / by, (H - 8) / by, (/** @type {string} */ t, /** @type {number} */ w) => { c.font = `${w} 100px "Avenir Next", system-ui, sans-serif`; return c.measureText(t).width / 100; }, [13]);
    const inks = /** @type {Record<string, string>} */ ({ ink: '#1c1e21', soft: '#55585c', track: '#d3dadd', accent: '#2456b8' });
    c.translate(6, 4);
    c.scale(by, by);
    for (const m of l.marks) {
      c.fillStyle = inks[m.ink] || m.ink;
      if (m.op === 'rect') { c.fillRect(m.x, m.y, m.w, m.h); continue; }
      c.font = `${m.weight} ${m.size}px "Avenir Next", system-ui, sans-serif`;
      c.fillText(m.text, m.x, m.y);
    }
    return;
  }
  const lines = (p.lines || []).slice(0, 120), top = afterLicence(lines);
  let y = 9;
  lines.forEach((line, i) => {
    if (i < top || y > H + 4) return;
    const head = /^#{1,6}\s/.test(line), size = head ? 6.5 : 4.4;
    c.font = `${head ? 700 : 400} ${size}px ${head ? '"Avenir Next", system-ui, sans-serif' : 'ui-monospace, Menlo, monospace'}`;
    const step = c.measureText('0').width, text = line.slice(0, 60).replace(/\t/g, '  ');
    c.fillStyle = '#2b2b28';
    c.fillText(head ? text.replace(/^#+\s*/, '') : text, 6, y);
    if (!head) for (const s of (p.spans || []).filter(q => q[0] === i && q[1] < 60)) {
      const ink = INKS[(p.classes || [])[s[3]]];
      if (!ink) continue;
      c.fillStyle = '#fff';
      c.fillRect(6 + s[1] * step, y - size, (s[2] - s[1]) * step, size + 1.5);
      c.fillStyle = ink;
      c.fillText(text.slice(s[1], s[2]), 6 + s[1] * step, y);
    }
    y += head ? 9 : 5.8;
  });
}

/** @param {{ pick: (id: string) => void, preview: (id: string) => Promise<Preview>, label?: string }} o */
function create(o) {
  const el = document.createElement('nav'), row = document.createElement('div');
  el.className = 'strip';
  el.setAttribute('aria-label', o.label || 'Beside this one');
  row.className = 'strip-row';
  /** @type {Map<string, HTMLButtonElement>} */ const cards = new Map();
  /** @type {Item[]} */ let items = [];
  let at = '', busy = 0, key = '';
  /** @type {string[]} */ const queue = [];
  const next = () => {
    while (busy < AT_ONCE && queue.length) {
      const id = /** @type {string} */ (queue.shift()), card = cards.get(id);
      if (!card) continue;
      ++busy;
      o.preview(id).then(p => {
        const face = card.querySelector('.strip-face');
        if (!face) return;
        if (p.url) { const i = document.createElement('img'); i.src = p.url; i.alt = ''; face.replaceChildren(i); }
        else { const cv = document.createElement('canvas'); draw(cv, p); face.replaceChildren(cv); }
      }, () => {}).finally(() => { --busy; next(); });
    }
  };
  const seen = new IntersectionObserver(list => {
    for (const e of list) if (e.isIntersecting) { seen.unobserve(e.target); queue.push(/** @type {HTMLElement} */ (e.target).dataset.id || ''); }
    next();
  }, { root: row, rootMargin: '0px 400px' });

  const arrow = (/** @type {string} */ name, /** @type {number} */ way) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'strip-go';
    b.setAttribute('aria-label', name);
    b.textContent = way < 0 ? '\u2039' : '\u203a';
    b.onclick = () => step(way);
    return b;
  };
  /** to the next one, or the one before. false: there is none @param {number} way */
  function step(way) {
    const i = items.findIndex(q => q.id === at) + way;
    if (i < 0 || i >= items.length) return false;
    o.pick(items[i].id);
    return true;
  }
  const back = arrow('The one before', -1), on = arrow('The next one', 1);
  el.append(back, row, on);

  row.addEventListener('wheel', e => {
    // (a wheel that only goes up and down moves it along. With Command it is the map's)
    if (e.metaKey || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    row.scrollLeft += e.deltaY;
    e.preventDefault();
  }, { passive: false });
  row.addEventListener('keydown', e => {
    const way = { ArrowRight: 1, ArrowLeft: -1, Home: -1e9, End: 1e9 }[e.key], l = [...cards.values()];
    if (!way || e.altKey || e.metaKey) return;
    const i = l.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
    l[Math.max(0, Math.min(l.length - 1, i + way))]?.focus();
    e.preventDefault();
    e.stopPropagation();
  });

  /** what is in it, and which is open @param {Item[]} list @param {string} id */
  function show(list, id) {
    const k = list.map(q => q.id).join('|'), first = k !== key;
    if (first) {
      key = k;
      items = list;
      cards.clear();
      seen.disconnect();
      row.replaceChildren(...list.map(q => {
        const b = document.createElement('button'), face = document.createElement('span'), name = document.createElement('span');
        b.type = 'button';
        b.className = 'strip-card';
        b.dataset.id = q.id;
        b.title = q.name;
        face.className = 'strip-face';
        name.className = 'strip-name';
        name.textContent = q.name;
        b.append(face, name);
        b.onclick = () => o.pick(q.id);
        cards.set(q.id, b);
        seen.observe(b);
        return b;
      }));
    }
    at = id;
    for (const [i, b] of cards) { b.tabIndex = i === id ? 0 : -1; if (i === id) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
    const i = items.findIndex(q => q.id === id), card = cards.get(id);
    back.disabled = i <= 0;
    on.disabled = i < 0 || i >= items.length - 1;
    el.hidden = items.length < 2;
    if (card) requestAnimationFrame(() => {
      const left = card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2, near = card.offsetLeft >= row.scrollLeft && card.offsetLeft + card.offsetWidth <= row.scrollLeft + row.clientWidth;
      if (first || !near) row.scrollTo({ left, behavior: first ? 'auto' : 'smooth' });
    });
  }
  return { el, show, step, get at() { return at; } };
}
/** The cells of a CSV or a TSV: quotes hold what is between them, and two are one @param {string} text @param {string} by @returns {string[][]} */
function cells(text, by) {
  /** @type {string[][]} */ const rows = [];
  let row = /** @type {string[]} */ ([]), cell = '', held = false;
  const s = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const end = () => { row.push(cell); cell = ''; };
  for (let i = 0; i < s.length; ++i) {
    const c = s[i];
    if (held) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += c; ++i; } else held = false; }
    else if (c === '"' && !cell) held = true;
    else if (c === by) end();
    else if (c === '\n') { end(); rows.push(row); row = []; }
    else cell += c;
  }
  if (cell || row.length) { end(); rows.push(row); }
  return rows.filter(r => r.length > 1 || r[0]);
}
const api = { create, cells };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
/** @type {any} */ (root).S88AtlasStrip = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
