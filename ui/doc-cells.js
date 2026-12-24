// A DOCUMENT: Markdown with cells of SPL in it, run in place (ui/doc-cells-plane.js). Pure text here: a document read into its
// parts, what each cell makes and uses, and so which cells it runs after. No page, no sound (tests/doc-cells.test.mjs).
//
//   ```spl            a cell: SPL. What it makes says how it is shown: a song, an effect, a picture, notes, a number
//   ```spl staff      the same, opened on one view of it: roll, staff, scope
//   ```repl           lines as they are typed at the REPL, a line an entry
//   ```repl new       the same, from an empty song
//   ```spl alone      a cell that hangs on nothing: a reference entry's example. It runs when RUN is pressed, not on sight
//   ```result         what the example above it leaves, as the generator saw it (tools/manual)
//   ``` anything else is text to read
//
// Prose, as docs/MANUAL-STANDARD.md sets it: a numbered step's indented line is its result; "> **Note:**", "> **Warning:**"
// and "> **Tip:**" are boxes; "Table: words" above a table and "![words](img/x.png)" are its caption and a figure.
//
// A cell runs after the cells above it that it needs, and no others:
//   - a name it uses (LET, DEF) comes from the nearest cell above that makes it
//   - a cell that changes or reads the song goes on from the nearest cell above that changed it, unless it starts its
//     own (song.init, song.put or band.newSong as its first command)
//   - USE holds for the rest of the document
// Each cell has its own copy of what it is given: only setting a name (x = ..., x.y = ...) reaches the cells below.
// Defines S88DocCells.
(function (root) {
'use strict';
const VIEWS = ['roll', 'staff', 'scope'], STARTS = ['song.init', 'song.put', 'band.newSong'];
const BLOCK = /^\s*(clipmangle|effect|mangle|panel|rack|voice)\s+("[^"]*"|[A-Za-z_][\w-]*)/;
const slug = s => String(s).toLowerCase().replace(/`/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'part';
const hash = s => { let h = 5381; for (let i = 0; i < s.length; ++i) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

// ---------------------------------------------------------------- the text
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** a link's address in the Studio: another document (acid.md#the-filter, ref/functions.md#clamp), a place in the Studio (#/...), or a web page; '' where it is none of them */
const link = (to, here) => {
  if (/^#\//.test(to) || /^https:\/\//.test(to)) return to;
  const m = /^(?:(?:\.\.\/|ref\/)?([\w-]+)\.md)?(?:#([\w-]+))?$/.exec(to);
  return m && (m[1] || m[2]) ? '#/docs/' + (m[1] || here) + (m[2] ? '/' + m[2] : '') : '';
};
/** a line of prose as HTML */
function inline(s, here) {
  const code = [];
  return esc(String(s).replace(/`([^`]+)`/g, (_, c) => { code.push(c); return '\u0001' + (code.length - 1) + '\u0001'; }))
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (a, t, to) => { const h = link(to.replace(/&amp;/g, '&'), here); return h ? '<a href="' + esc(h) + '"' + (h[0] === '#' ? '' : ' target="_blank" rel="noopener"') + '>' + t + '</a>' : t; })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>')
    .replace(/\u0001(\d+)\u0001/g, (_, i) => '<code>' + esc(code[+i]) + '</code>');
}

/** a document read: { title, about, group, order, blocks, heads, cells }. A block is {kind: 'html', html}, {kind: 'head', level, text, id}
 *  or {kind: 'cell', cell}; a cell is {i, lang: 'spl' | 'repl', src, view, fresh, id, key, under} */
function read(text, here = '') {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n'), blocks = [], heads = [], cells = [], ids = new Set(), seen = {};
  const doc = { title: '', about: '', group: '', order: 0, blocks, heads, cells };
  const html = h => blocks.push({ kind: 'html', html: h });
  const unique = id => { let k = id, n = 2; while (ids.has(k)) k = id + '-' + n++; ids.add(k); return k; };
  let para = [], caption = '';
  const flush = () => { if (!para.length) return; const t = para.join(' '); para = []; if (!doc.about) doc.about = t.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*]/g, ''); html('<p>' + inline(t, here) + '</p>'); };
  for (let n = 0; n < lines.length; ++n) {
    const l = lines[n]; let m;
    if ((m = /^```\s*(\w*)\s*(.*)$/.exec(l))) {
      flush(); const body = [], first = n + 2;
      for (++n; n < lines.length && !/^```\s*$/.test(lines[n]); ++n) body.push(lines[n]);
      const src = body.join('\n'), words = m[2].trim().split(/\s+/).filter(Boolean);
      if (m[1] === 'result') { html('<div class="doc-result"><span>Result</span><pre>' + esc(src) + '</pre></div>'); continue; }
      if (m[1] !== 'spl' && m[1] !== 'repl') { html('<pre>' + esc(src) + '</pre>'); continue; }
      const h = m[1] + '-' + hash(src), again = seen[h] = (seen[h] || 0) + 1, i = cells.length;
      const cell = { i, lang: m[1], src, line: first, view: words.find(w => VIEWS.includes(w)) || '', fresh: words.includes('new'), alone: words.includes('alone'), id: unique('cell-' + (i + 1)), key: h + (again > 1 ? '.' + again : ''),
        odd: words.filter(w => !VIEWS.includes(w) && !(w === 'new' && m[1] === 'repl') && !(w === 'alone' && m[1] === 'spl')) };
      cells.push(cell); blocks.push({ kind: 'cell', cell });
    } else if ((m = /^<!--\s*(.*?)\s*-->$/.exec(l))) { const g = /^(.*?)\s+(\d+)$/.exec(m[1]); if (g && !doc.group) { doc.group = g[1]; doc.order = +g[2]; } }
    else if ((m = /^(#{1,4})\s+(.*?)\s*$/.exec(l))) {
      flush();
      if (m[1].length === 1 && !doc.title) { doc.title = m[2]; continue; }
      const h = { level: m[1].length, text: m[2], html: inline(m[2], here), id: unique(slug(m[2])) }; heads.push(h); blocks.push({ kind: 'head', ...h });
    } else if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      flush(); const ordered = /^\s*\d/.test(l), items = [], after = [];
      for (; n < lines.length && lines[n].trim(); ++n) { const it = /^\s*(?:[-*]|\d+\.)\s+(.*)$/.exec(lines[n]); if (it) items.push(it[1]); else if (ordered && /^\s{2,}/.test(lines[n])) { const k = items.length - 1; after[k] = (after[k] ? after[k] + ' ' : '') + lines[n].trim(); } else items[items.length - 1] += ' ' + lines[n].trim(); }
      --n; const t = ordered ? 'ol' : 'ul'; html('<' + t + (after.length ? ' class="doc-steps-list"' : '') + '>' + items.map((x, k) => '<li>' + inline(x, here) + (after[k] ? '<span class="doc-step-result">' + inline(after[k], here) + '</span>' : '') + '</li>').join('') + '</' + t + '>');
    } else if (/^\|.*\|\s*$/.test(l) && /^\|[\s:|-]+\|\s*$/.test(lines[n + 1] || '')) {
      flush(); const row = s => s.trim().slice(1, -1).split('|').map(c => inline(c.trim(), here)), top = row(l), out = [];
      for (n += 2; n < lines.length && /^\|.*\|\s*$/.test(lines[n]); ++n) out.push('<tr>' + row(lines[n]).map(c => '<td>' + c + '</td>').join('') + '</tr>');
      --n; const named = caption; caption = ''; if (named) doc.tables = (doc.tables || 0) + 1;
      html('<div class="doc-table"><table>' + (named ? '<caption>' + inline(named, here) + '</caption>' : '') + '<thead><tr>' + top.map(c => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>' + out.join('') + '</tbody></table></div>');
    } else if ((m = /^Table: (.+)$/.exec(l)) && /^\|/.test(lines[n + 1] || lines[n + 2] || '')) { flush(); caption = m[1]; }
    else if ((m = /^!\[([^\]]+)\]\((img\/[\w-]+\.png)\)$/.exec(l))) {
      flush(); html('<figure class="doc-figure"><img src="docs/' + m[2] + '" alt="' + esc(m[1]) + '"><figcaption>' + inline(m[1], here) + '</figcaption></figure>');
    } else if (/^>\s?/.test(l)) {
      flush(); const q = []; for (; n < lines.length && /^>/.test(lines[n]); ++n) q.push(lines[n].replace(/^>\s?/, '')); --n;
      const box = /^\*\*(Note|Warning|Tip):\*\*\s*(.*)$/.exec(q.join(' '));
      html(box ? '<div class="doc-note doc-note-' + box[1].toLowerCase() + '" role="note"><b>' + box[1] + '</b><p>' + inline(box[2], here) + '</p></div>' : '<blockquote>' + inline(q.join(' '), here) + '</blockquote>');
    } else if (!l.trim()) flush(); else para.push(l.trim());
  }
  flush(); return doc;
}

// ---------------------------------------------------------------- what a cell makes and uses
/** the blocks written in a notation of their own (effect ... end) taken out, their lines left empty: { text, blocks: [{word, name, line}] } */
function plain(src) {
  const out = [], blocks = []; let depth = -1;
  src.split('\n').forEach((l, n) => {
    const bare = l.replace(/"[^"]*"/g, '""').replace(/#.*/, '');
    if (depth >= 0) { if (/^\s*end\s*$/.test(bare)) --depth; else if (/^\s*(?:(?:if|repeat|for|while|def)\b|oversample\s+\S*\d)/.test(bare)) ++depth; out.push(''); return; }
    const m = BLOCK.exec(l); if (m && !/^\s*\w+\s*=/.test(l)) { blocks.push({ word: m[1], name: m[2].replace(/"/g, ''), line: n + 1 }); depth = 0; out.push(''); return; }
    out.push(l);
  });
  return { text: out.join('\n'), blocks };
}
/** @param {any} cell @param {(src: string) => any} parse SPL's own (S88Spl.parse) */
function facts(cell, parse) {
  const f = { ok: true, uses: new Set(), makes: new Set(), libs: [], calls: new Set(), cmds: [], reads: false, blocks: [], defs: {}, first: null, last: '', asked: false, run: cell.src };
  if (cell.lang === 'repl') { f.cmds = ['repl']; f.first = cell.fresh ? { cmd: 'song.init' } : { cmd: 'repl' }; return f; }
  const { text, blocks } = plain(cell.src); let p = parse(text); f.blocks = blocks; f.run = cell.src;
  if (p && !p.ok) { // (the last line a value, which SPL has no statement for: it is what the cell shows)
    const t = text.split('\n'); let n = t.length - 1; while (n > 0 && !t[n].replace(/#.*/, '').trim()) --n;
    const own = t[n]; t[n] = 'let it_ = ' + own; const q = parse(t.join('\n')); if (q && q.ok) { p = q; const r = cell.src.split('\n'); r[n] = 'let it_ = ' + r[n]; f.run = r.join('\n'); }
  }
  if (!p || !p.ok) { f.ok = false; for (const w of cell.src.replace(/"[^"]*"|#.*/g, ' ').match(/[A-Za-z_]\w*/g) || []) f.uses.add(w); f.cmds = ['?']; return f; } // (it cannot be read yet: what it might need)
  f.libs = p.uses || [];
  const walk = (x, own, into) => {
    if (Array.isArray(x)) { for (const y of x) walk(y, own, into); return; }
    if (!x || typeof x !== 'object') return;
    if (x.k === 'var' && !own.has(x.n)) into.uses.add(x.n);
    if (x.k === 'call') { into.calls.add(x.f); into.uses.add(x.f); }
    if (x.k === 'read' && !x.here) into.reads = true;
    if (x.k === 'cmd') into.cmds.push(x.id);
    for (const k of Object.keys(x)) if (k !== 'cs' && typeof x[k] === 'object') walk(x[k], own, into);
  };
  const names = (body, into) => { for (const s of body || []) { if (s.k === 'let') into.add(s.n); if (s.k === 'for') { into.add(s.v); if (s.as) into.add(s.as); } if (s.k === 'repeat' && s.as) into.add(s.as); names(s.body, into); names(s.yes, into); names(s.no, into); } return into; };
  const own = new Set(), top = p.prog || [];
  for (const s of top) { if (s.k === 'let') { f.makes.add(s.n); own.add(s.n); } if (s.k === 'set') { f.makes.add(s.n); if (!own.has(s.n)) f.uses.add(s.n); } if (s.k === 'put' && s.a.k === 'var') f.makes.add(s.a.n); }
  for (const s of top) names([s], own);
  walk(top, own, f);
  // (a test's words are read only when it runs: what it might need from the cells above is any of them)
  for (const t of p.tests || []) for (const w of t.text.replace(/"[^"]*"|#.*/g, ' ').match(/[A-Za-z_]\w*/g) || []) if (!own.has(w)) f.uses.add(w);
  for (const n of Object.keys(p.defs || {})) { f.makes.add(n); const d = f.defs[n] = { uses: new Set(), calls: new Set(), cmds: [], reads: false }; walk(p.defs[n].body, names(p.defs[n].body, new Set(p.defs[n].ps)), d); for (const u of d.uses) if (!own.has(u)) f.uses.add(u); }
  for (const n of Object.keys(p.defs || {})) f.uses.delete(n);
  const act = top.find(s => s.cmd || s.k === 'cmd' || s.k === 'expr' || (s.cs && s.cs.length));
  f.first = act ? act.k === 'cmd' ? { cmd: act.id } : { calls: act.cs || [] } : null;
  const l = top[top.length - 1]; f.last = l && l.k === 'expr' ? 'it_' : l && (l.k === 'let' || l.k === 'set') ? l.n : ''; f.asked = f.last === 'it_'; f.makes.delete('it_');
  if (l && l.k === 'expr') { const r = cell.src.split('\n'); r[l.line - 1] = 'let it_ = ' + r[l.line - 1].trimStart(); f.run = r.join('\n'); }
  return f;
}
/** what a library's (or a cell's) functions do to the song: a Map name -> 'acts' | 'reads', from their facts and what is known already */
function doing(defs, known = new Map()) {
  const out = new Map(known);
  for (let more = true; more;) { more = false;
    for (const n of Object.keys(defs)) { const d = defs[n], was = out.get(n), all = [...d.calls].map(c => out.get(c));
      const is = d.cmds.length || all.includes('acts') ? 'acts' : d.reads || all.includes('reads') ? 'reads' : undefined; if (is && is !== was && was !== 'acts') { out.set(n, is); more = true; } } }
  return out;
}
/** the cells' plan: for each, what it needs above it. libs: a library's functions as doing() says them, by the library's name.
 *  Each: { facts, changes, touches, starts, from (the cell whose song it goes on from, or -1), names: {name: cell}, needs: [cells], libs } */
function plan(cells, parse, libs = () => new Map()) {
  const out = [], uses = []; let song = -1; const maker = {}; let known = new Map();
  for (const c of cells) {
    const f = facts(c, parse); if (c.alone) { out.push({ facts: f, changes: f.blocks.length > 0 || f.cmds.length > 0 || [...f.calls].some(n => f.libs.some(l => libs(l).get(n) === 'acts')), touches: true, starts: true, from: -1, names: {}, needs: [], libs: f.libs.slice() }); continue; } for (const l of f.libs) if (!uses.includes(l)) { uses.push(l); known = new Map([...known, ...libs(l)]); }
    known = doing(f.defs, known);
    const does = [...f.calls].map(n => known.get(n)), changes = f.blocks.length > 0 || f.cmds.length > 0 || does.includes('acts'), touches = changes || f.reads || does.includes('reads');
    const starts = changes && !!f.first && !f.blocks.some(b => !f.ok || b.line < cellLine(c, f)) && STARTS.includes(f.first.cmd);
    const names = {}; for (const n of f.uses) if (Object.prototype.hasOwnProperty.call(maker, n)) names[n] = maker[n];
    const from = touches && !starts ? song : -1, needs = new Set(Object.values(names)); if (from >= 0) needs.add(from);
    for (const n of [...needs]) for (const m of out[n].needs) needs.add(m);
    out.push({ facts: f, changes, touches, starts, from, names, needs: [...needs].sort((a, b) => a - b), libs: uses.slice() });
    if (changes) song = c.i; for (const n of f.makes) maker[n] = c.i;
  }
  return out;
}
const cellLine = (c, f) => { const at = c.src.split('\n').findIndex(l => new RegExp('^\\s*' + String(f.first && f.first.cmd).replace('.', '\\.')).test(l)); return at < 0 ? 0 : at + 1; };
/** the cells that run again when cell i changes: those that need it */
const after = (made, i) => made.map((p, k) => (p.needs.includes(i) ? k : -1)).filter(k => k >= 0);

// ---------------------------------------------------------------- what a value is, so how it is shown
const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v);
const CONTROLS = ['slider', 'knob', 'choice', 'toggle', 'xy', 'steps', 'grid', 'cube', 'field'];
const control = v => isMap(v) && CONTROLS.includes(v.kind) && typeof v.key === 'string';
/** the controls in a value: one, or a list of them (a panel, made in a loop) */
const controls = v => control(v) ? [v] : Array.isArray(v) && v.length && v.every(control) ? v : [];
/** 'control' | 'notes' | 'hits' | 'steps' | 'wave' | 'value' */
function shape(v) {
  if (controls(v).length) return 'control';
  if (Array.isArray(v) && v.length) {
    if (v.every(x => isMap(x) && typeof x.s === 'number' && typeof x.n === 'number')) return v.every(x => x.n < 16) ? 'hits' : 'notes';
    if (v.length >= 4 && v.length <= 64 && (v.every(x => typeof x === 'boolean') || v.every(x => x === 0 || x === 1))) return 'steps';
    if (v.length >= 16 && v.every(x => typeof x === 'number' && Number.isFinite(x))) return 'wave';
  }
  return 'value';
}

root.S88DocCells = { VIEWS, STARTS, CONTROLS, read, inline, link, slug, hash, plain, facts, doing, plan, after, control, controls, shape };
})(typeof window !== 'undefined' ? window : globalThis);
