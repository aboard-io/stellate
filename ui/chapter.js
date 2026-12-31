// A CHAPTER OF THE MANUAL, DRAWN: its Markdown (ui/docs) as headings, steps, tables, notes and figures, its links followed, and
// the search of every chapter's words (ui/doc-search.js). marked (ui/vendor/marked.js) reads the Markdown, and is
// fetched when the first chapter is opened: wait for ready() before prose() or inline(). The cells of SPL in it are ui/doc-cells-plane.js. Defines S88Chapter:
//   ready()                a promise that Markdown can be read
//   prose(md)              the chapter as HTML. Its headings carry their places (data-at), as ui/doc-cells.js names them
//   follow(box, name, go)  its links: go(chapter, place) for one that leads into the manual
//   show(box, place)       brings a heading to the top
//   search(q, index)       a promise of the sections that have these words, best first: [{ name, title, head, at }]
//   lines(md)              how long it is, in lines of a column
(function (root) {
'use strict';
const safe = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const safeUrl = u => {
  const s = String(u || '').trim();
  if (!s) return '#';
  const low = s.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
  if (/^(javascript|vbscript|data):/.test(low)) return '#';
  return s;
};
const cleanImg = u => String(u || '').replace(/^(\.\.?\/)+/, '');
const isSafeImg = u => /^[\w./-]+$/.test(u);
const slug = s => String(s).toLowerCase().replace(/`/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'part';
const lib = () => { const m = root.marked || globalThis.marked; if (!m) throw new Error('marked has not loaded: wait for S88Chapter.ready()'); return m; };
const ready = () => root.marked ? Promise.resolve() : root.S88Rooms.need('vendor/marked.js');

function makeMarked(M, place) {
  const r = new M.Renderer();
  r.heading = function ({ tokens, depth, text }) {
    const id = place(text);
    if (depth <= 1) return '';
    const d = Math.min(6, Math.max(2, depth | 0));
    return `<h${d} data-at="${attr(id)}">${this.parser.parseInline(tokens)}</h${d}>\n`;
  };
  r.code = function ({ text, lang }) {
    const info = String(lang || '').trim().split(/\s+/)[0].replace(/[^\w-]/g, '');
    const cls = info ? ` class="language-${attr(info)}"` : '';
    return `<pre><code${cls}>${safe(text)}</code></pre>\n`;
  };
  r.blockquote = function ({ tokens }) {
    return `<div class="wnote">${this.parser.parse(tokens)}</div>\n`;
  };
  r.paragraph = function ({ tokens }) {
    if (tokens && tokens.length === 1 && tokens[0].type === 'image') {
      const img = tokens[0], src = String(img.href || '');
      if (isSafeImg(src)) return `<figure><img src="docs/${attr(cleanImg(src))}" alt="" loading="lazy" decoding="async"><figcaption>${safe(img.text || '')}</figcaption></figure>\n`;
      return '';
    }
    return `<p>${this.parser.parseInline(tokens)}</p>\n`;
  };
  r.image = function () { return ''; };
  r.link = function ({ href, title, tokens }) {
    const raw = safeUrl(href), url = /^\.\.\/[\w.-]+\.txt$/i.test(raw) ? raw.slice(3) : raw, ttl = title ? ` title="${attr(title)}"` : '';
    return `<a href="${attr(url)}"${ttl}>${this.parser.parseInline(tokens)}</a>`;
  };
  r.html = function ({ text }) { return safe(text); };
  r.codespan = function ({ text }) { return `<code>${safe(text)}</code>`; };
  return new M.Marked({ gfm: true, breaks: false, renderer: r });
}

const inline = s => makeMarked(lib(), slug).parseInline(String(s ?? ''));

function prose(md) {
  const src = String(md ?? '').replace(/<!--[\s\S]*?-->/g, ''), used = new Set();
  const place = t => { const s = slug(t); let id = s, n = 2; while (used.has(id)) id = s + '-' + n++; used.add(id); return id; };
  return makeMarked(lib(), place).parse(src);
}
/** a link of a chapter: the chapter it leads to and the place in it, or null */
function leads(href, name) { const m = /^(?:\.\.?\/|ref\/)*((?:sources\/)?[\w-]+)\.md(?:#([\w.-]+))?$/.exec(href); if (m) return [(/^sources\//.test(name) && /^(?:\.\/)?[\w-]+\.md/.test(href) ? 'sources/' : '') + m[1], m[2] || '']; const h = /^#([\w.-]+)$/.exec(href); return h ? [name, h[1]] : null; }
function follow(box, name, go) {
  box.addEventListener('click', e => { const a = e.target.closest('a'); if (!a || e.defaultPrevented) return; const u = a.getAttribute('href'), to = leads(u, name); if (/^https?:/.test(u) || /^[\w.-]+\.txt$/i.test(u)) { a.target = '_blank'; a.rel = 'noopener'; return; } e.preventDefault(); if (/^#(room|lab|studio|rack|learn|course|spl):/.test(u)) go(u.slice(1).replace(/\/in$/, ''), null); else if (to) go(to[0], to[1]); });
}
function show(box, at) { const e = at && box.querySelector('[data-at="' + root.CSS.escape(at) + '"]'); if (!e) return false; e.scrollIntoView({ block: 'start', inline: 'start' }); return true; }
// The manual's search is a worker's (ui/doc-search-worker.js): its words are 4 MB, and putting them in order would hold the page
let worker = null, count = 0; const waiting = new Map();
async function search(q, index) {
  await root.S88Later?.sure();
  if (!worker) {
    worker = new root.Worker('doc-search-worker.js');
    worker.onmessage = ({ data }) => { const x = waiting.get(data.n); waiting.delete(data.n); data.error ? x.no(new Error(data.error)) : x.ok(data.list); };
    worker.onerror = e => { for (const x of waiting.values()) x.no(new Error(e.message || 'the search did not come')); waiting.clear(); worker.terminate(); worker = null; };
    worker.postMessage({ index: index.map(({ name, title, part }) => ({ name, title, part })) });
  }
  return new Promise((ok, no) => { waiting.set(++count, { ok, no }); worker.postMessage({ n: count, q }); });
}
root.S88Chapter = { ready, prose, inline, follow, show, search, leads };
})(typeof window !== 'undefined' ? window : globalThis);
