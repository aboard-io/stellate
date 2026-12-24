// A CHAPTER OF THE MANUAL, DRAWN: its Markdown (ui/docs) as headings, steps, tables, notes and figures, its links followed, and
// the search of every chapter's words (ui/doc-search.js). The cells of SPL in it are ui/doc-cells-plane.js. Defines S88Chapter:
//   prose(md)              the chapter as HTML. Its headings carry their places (data-at), as ui/doc-cells.js names them
//   follow(box, name, go)  its links: go(chapter, place) for one that leads into the manual
//   show(box, place)       brings a heading to the top
//   search(q, index)       a promise of the sections that have these words, best first: [{ name, title, head, at }]
//   lines(md)              how long it is, in lines of a column
(function (root) {
'use strict';
const safe = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), attr = s => s.replace(/"/g, '&quot;');
const inline = s => safe(s).replace(/`([^`]+)`/g, (_, c) => '<code>' + c + '</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/!\[([^\]]*)\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => `<a href="${attr(u)}">${t}</a>`);
const slug = s => String(s).toLowerCase().replace(/`/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'part';
function prose(md) {
  let out = '', list = '', code = null, table = false, note = false; const used = new Set();
  const place = t => { const s = slug(t); let id = s, n = 2; while (used.has(id)) id = s + '-' + n++; used.add(id); return id; };
  const shut = () => { if (list) { out += `</${list}>`; list = ''; } if (table) { out += '</table>'; table = false; } if (note) { out += '</div>'; note = false; } };
  for (const l of md.replace(/<!--[\s\S]*?-->/g, '').split('\n')) {
    const f = l.match(/^```(\w*)/); if (code != null) { if (f) { out += `<pre>${safe(code)}</pre>`; code = null; } else code += l + '\n'; continue; } if (f) { shut(); code = ''; continue; }
    const t = l.match(/^(#{1,4}) (.*)/), b = l.match(/^\s*(?:[-*]|(\d+)\.) (.*)/), q = l.match(/^>\s?(.*)/), pic = l.match(/^!\[([^\]]*)\]\(([\w./-]+)\)\s*$/);
    if (t) { shut(); if (t[1].length > 1) out += `<h${t[1].length} data-at="${place(t[2])}">${inline(t[2])}</h${t[1].length}>`; else place(t[2]); }
    else if (q) { if (!note) { shut(); out += '<div class="wnote">'; note = true; } if (q[1].trim()) out += `<p>${inline(q[1])}</p>`; }
    else if (pic) { shut(); out += `<figure><img src="docs/${pic[2].replace(/^(\.\.?\/)+/, '')}" alt="" loading="lazy" decoding="async"><figcaption>${inline(pic[1])}</figcaption></figure>`; }
    else if (/^\|/.test(l)) { if (/^\|[\s:|-]+$/.test(l)) continue; const cells = l.replace(/^\||\|\s*$/g, '').split('|').map(c => inline(c.trim())); if (!table) { shut(); out += '<table>'; table = true; } out += '<tr>' + cells.map(c => `<td>${c}</td>`).join('') + '</tr>'; }
    else if (b) { const k = b[1] ? 'ol' : 'ul'; if (list !== k) { shut(); out += `<${k}>`; list = k; } out += `<li>${inline(b[2])}`; }
    else if (!l.trim()) { if (!list) shut(); }
    else if (list && /^\s/.test(l)) out += '<br>' + inline(l.trim());
    else { shut(); out += `<p>${inline(l)}</p>`; }
  }
  shut(); return out;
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
})(window);
