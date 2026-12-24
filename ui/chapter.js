// A CHAPTER OF THE MANUAL, DRAWN: its Markdown (ui/docs) as headings, steps, tables, notes and figures, its links followed, and
// the search of every chapter's words (ui/doc-search.js). Uses vendored marked (ui/vendor/marked.js) when loaded, with a
// lightweight fallback parser otherwise. The cells of SPL in it are ui/doc-cells-plane.js. Defines S88Chapter:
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
const inlineFallback = s => safe(s).replace(/`([^`]+)`/g, (_, c) => '<code>' + c + '</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/!\[([^\]]*)\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => `<a href="${attr(safeUrl(u))}">${t}</a>`);
const slug = s => String(s).toLowerCase().replace(/`/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'part';
const markedLib = () => { const m = root.marked || (typeof globalThis !== 'undefined' ? globalThis.marked : null); return m && typeof m.Marked === 'function' && typeof m.Renderer === 'function' ? m : null; };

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
    const url = safeUrl(href), ttl = title ? ` title="${attr(title)}"` : '';
    return `<a href="${attr(url)}"${ttl}>${this.parser.parseInline(tokens)}</a>`;
  };
  r.html = function ({ text }) { return safe(text); };
  r.codespan = function ({ text }) { return `<code>${safe(text)}</code>`; };
  return new M.Marked({ gfm: true, breaks: false, renderer: r });
}

function inline(s) {
  const M = markedLib();
  if (!M) return inlineFallback(s);
  return makeMarked(M, slug).parseInline(String(s ?? ''));
}

function proseFallback(md) {
  let out = '', list = '', code = null, codeLang = '', table = false, note = false; const used = new Set();
  const place = t => { const s = slug(t); let id = s, n = 2; while (used.has(id)) id = s + '-' + n++; used.add(id); return id; };
  const shut = () => { if (list) { out += `</${list}>`; list = ''; } if (table) { out += '</table>'; table = false; } if (note) { out += '</div>'; note = false; } };
  for (const l of md.replace(/<!--[\s\S]*?-->/g, '').split('\n')) {
    const f = l.match(/^```(\w*)/); if (code != null) { if (f) { const cls = codeLang ? ` class="language-${attr(codeLang)}"` : ''; out += `<pre><code${cls}>${safe(code)}</code></pre>`; code = null; codeLang = ''; } else code += l + '\n'; continue; } if (f) { shut(); code = ''; codeLang = f[1] || ''; continue; }
    const t = l.match(/^(#{1,4}) (.*)/), b = l.match(/^\s*(?:[-*]|(\d+)\.) (.*)/), q = l.match(/^>\s?(.*)/), pic = l.match(/^!\[([^\]]*)\]\(([\w./-]+)\)\s*$/);
    if (t) { shut(); if (t[1].length > 1) out += `<h${t[1].length} data-at="${place(t[2])}">${inlineFallback(t[2])}</h${t[1].length}>`; else place(t[2]); }
    else if (q) { if (!note) { shut(); out += '<div class="wnote">'; note = true; } if (q[1].trim()) out += `<p>${inlineFallback(q[1])}</p>`; }
    else if (pic) { shut(); out += `<figure><img src="docs/${attr(cleanImg(pic[2]))}" alt="" loading="lazy" decoding="async"><figcaption>${inlineFallback(pic[1])}</figcaption></figure>`; }
    else if (/^\|/.test(l)) { if (/^\|[\s:|-]+$/.test(l)) continue; const cells = l.replace(/^\||\|\s*$/g, '').split('|').map(c => inlineFallback(c.trim())); if (!table) { shut(); out += '<table>'; table = true; } out += '<tr>' + cells.map(c => `<td>${c}</td>`).join('') + '</tr>'; }
    else if (b) { const k = b[1] ? 'ol' : 'ul'; if (list !== k) { shut(); out += `<${k}>`; list = k; } out += `<li>${inlineFallback(b[2])}`; }
    else if (!l.trim()) { if (!list) shut(); }
    else if (list && /^\s/.test(l)) out += '<br>' + inlineFallback(l.trim());
    else { shut(); out += `<p>${inlineFallback(l)}</p>`; }
  }
  shut(); return out;
}

function prose(md) {
  const M = markedLib(), src = String(md ?? '').replace(/<!--[\s\S]*?-->/g, '');
  if (!M) return proseFallback(src);
  const used = new Set();
  const place = t => { const s = slug(t); let id = s, n = 2; while (used.has(id)) id = s + '-' + n++; used.add(id); return id; };
  return makeMarked(M, place).parse(src);
}
/** a link of a chapter: the chapter it leads to and the place in it, or null */
function leads(href, name) { const m = /^(?:\.\.?\/|ref\/)*([\w-]+)\.md(?:#([\w.-]+))?$/.exec(href); if (m) return [m[1], m[2] || '']; const h = /^#([\w.-]+)$/.exec(href); return h ? [name, h[1]] : null; }
function follow(box, name, go) {
  box.addEventListener('click', e => { const a = e.target.closest('a'); if (!a || e.defaultPrevented) return; const u = a.getAttribute('href'), to = leads(u, name); if (/^https?:/.test(u)) { a.target = '_blank'; a.rel = 'noopener'; return; } e.preventDefault(); if (/^#(room|lab|studio|rack|learn|course):/.test(u)) go(u.slice(1).replace(/\/in$/, ''), null); else if (to) go(to[0], to[1]); });
}
function show(box, at) { const e = at && box.querySelector('[data-at="' + root.CSS.escape(at) + '"]'); if (!e) return false; e.scrollIntoView({ block: 'start', inline: 'start' }); return true; }
let engine = null;
async function search(q, index) {
  const S = await (engine || (engine = Promise.all([root.S88Rooms.need('doc-search.js'), fetch('docs/search.json').then(r => r.json())]).then(([, s]) => root.S88DocSearch.make(index, s)).catch(e => { engine = null; throw e; })));
  return S.find(q, { limit: 60 }).list.map(x => ({ name: index[x.at].name, title: x.title, head: x.head, at: x.id }));
}
/** each figure stands for a dozen lines */
const lines = md => md.split('\n').reduce((a, l) => a + (/^!\[/.test(l) ? 12 : l.trim() ? Math.max(1, Math.ceil(l.length / 58)) + (/^#/.test(l) ? 1.4 : /^[\w[*`]/.test(l) ? 0.5 : 0.1) : 0), 3);
root.S88Chapter = { prose, inline, follow, show, search, lines };
})(typeof window !== 'undefined' ? window : globalThis);
