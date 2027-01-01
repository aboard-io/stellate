// THE HTML5 / WHATWG HTML LIVING STANDARD AS A ZOOM ATLAS SPACE (docs/ZUI-SPACES.md).
// Reads the full table of contents from the WHATWG HTML Living Standard (live with local disk cache,
// or offline from `--source <toc.html>` / `--cache <dir>`), lays out all chapters, sections, and elements
// as a zoomable hierarchy with cross-reference links, and renders any section on demand as clean Markdown
// with WebIDL interfaces and code examples intact. MIT
import fs from 'node:fs';
import path from 'node:path';
import { all, decode, parse, text } from './html.mjs';
import { indexTree } from './tree.mjs';

/** @import { El } from './html.mjs' */
/** @import { Join, Like, Thing } from './tree.mjs' */

export const SPEC_BASE = 'https://html.spec.whatwg.org/multipage/';

/** @type {Like[]} */
export const LIKES = [
  { id: 'foundation', name: 'Foundation & DOM', color: '#7fa6d6', main: true },
  { id: 'elements', name: 'Elements of HTML', color: '#86bf98', main: true },
  { id: 'interaction', name: 'Interaction & Microdata', color: '#e29a72' },
  { id: 'platform', name: 'Web Platform APIs', color: '#b59dcf' },
  { id: 'syntax', name: 'Syntax & Rendering', color: '#cdb565' },
  { id: 'reference', name: 'Obsolete & Reference', color: '#d98fa5' },
];

/** @typedef {{
 *   id: string,
 *   slug: string,
 *   secno: string,
 *   name: string,
 *   title: string,
 *   page: string,
 *   fragment: string,
 *   like: string,
 *   children: Section[],
 * }} Section */

/** Map a top-level chapter number or slug to one of the six spec discipline groups.
 * @param {string} secno @param {string} page @param {string} fragment @returns {string} */
function likeForChapter(secno, page, fragment) {
  const top = Number(secno.split('.')[0]);
  if (top >= 1 && top <= 3) return 'foundation';
  if (top === 4) return 'elements';
  if (top === 5 || top === 6) return 'interaction';
  if (top >= 7 && top <= 12) return 'platform';
  if (top >= 13 && top <= 15) return 'syntax';
  if (top >= 16) return 'reference';
  if (/(index|references|acknowledgments|ipr|obsolete|iana)/i.test(page + '#' + fragment)) return 'reference';
  return 'foundation';
}

/** Normalize a fragment or title into a safe path slug.
 * @param {string} raw @param {Set<string>} used */
function makeSlug(raw, used) {
  const base = raw.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'section';
  let slug = base;
  for (let n = 2; used.has(slug); ++n) slug = `${base}-${n}`;
  used.add(slug);
  return slug;
}

/** Split a TOC anchor `href` into `{ page, fragment }`.
 * @param {string} href */
function splitHref(href) {
  const hash = href.indexOf('#');
  if (hash < 0) return { page: href.trim(), fragment: '' };
  return { page: href.slice(0, hash).trim(), fragment: href.slice(hash + 1).trim() };
}

/** Extract section number and clean heading text from a TOC `<a>` element.
 * @param {El} a */
function readTocAnchor(a) {
  let secno = '';
  /** @type {string[]} */ const parts = [];
  const walk = (/** @type {El | string} */ n) => {
    if (typeof n === 'string') { parts.push(n); return; }
    if (n.tag === 'span' && /\bsecno\b/.test(n.at['class'] || '')) {
      secno = text(n).trim();
      return;
    }
    for (const k of n.kids) walk(k);
  };
  for (const k of a.kids) walk(k);
  const title = parts.join('').replace(/\s+/g, ' ').trim();
  return { secno, title: title || secno || 'Section' };
}

/** Parse the full `<ol class=toc>` hierarchy from the WHATWG HTML Living Standard TOC HTML.
 * Walks directly rather than via `html.mjs`'s `all()`, which treats `class="toc"` as Wikipedia noise.
 * @param {string} html @returns {Section[]} */
export function parseToc(html) {
  const doc = parse(html);
  /** @type {El | null} */ let rootOl = null;
  const findOl = (/** @type {El} */ node) => {
    for (const k of node.kids) {
      if (typeof k === 'string' || rootOl) continue;
      if (k.tag === 'ol' && /\btoc\b/.test(k.at['class'] || '') && !/\bbrief\b/.test(k.at['class'] || '')) {
        rootOl = k;
        return;
      }
      findOl(k);
    }
  };
  findOl(doc);
  if (!rootOl) return [];

  /** @type {Set<string>} */ const used = new Set();

  /** @param {El} ol @param {string} inheritedLike @returns {Section[]} */
  const walkOl = (ol, inheritedLike) => {
    /** @type {Section[]} */ const out = [];
    for (const li of ol.kids) {
      if (typeof li === 'string' || li.tag !== 'li') continue;
      const anchor = li.kids.find(k => typeof k !== 'string' && k.tag === 'a');
      if (!anchor || typeof anchor === 'string') continue;
      const { page, fragment } = splitHref(anchor.at['href'] || '');
      const { secno, title } = readTocAnchor(anchor);
      const like = inheritedLike || likeForChapter(secno, page, fragment);
      const slug = makeSlug(fragment || (secno ? `sec-${secno}` : title), used);
      const id = `f:html5/${slug}.md`;
      const name = secno ? `${secno} ${title}` : title;
      const subOl = li.kids.find(k => typeof k !== 'string' && k.tag === 'ol');
      const children = subOl && typeof subOl !== 'string' ? walkOl(subOl, like) : [];
      out.push({ id, slug, secno, name, title, page, fragment, like, children });
    }
    return out;
  };

  return walkOl(rootOl, '');
}

/** Flatten all sections in pre-order.
 * @param {readonly Section[]} list @returns {Section[]} */
function flatten(list) {
  /** @type {Section[]} */ const out = [];
  const walk = (/** @type {readonly Section[]} */ items) => {
    for (const s of items) {
      out.push(s);
      walk(s.children);
    }
  };
  walk(list);
  return out;
}

/** Compute an intuitive layout size for each section based on subtree richness.
 * @param {Section} s @returns {number} */
function sectionSize(s) {
  if (!s.children.length) return 4;
  return Math.max(4, s.children.reduce((n, c) => n + sectionSize(c), 0));
}

/** Extract canonical HTML element / attribute tokens mentioned in a section title (e.g. `The dialog element` -> `dialog`).
 * @param {string} title @returns {string[]} */
function topicTokens(title) {
  /** @type {string[]} */ const out = [];
  const elem = /\bThe\s+([a-z][a-z0-9-]*)\s+element\b/i.exec(title);
  if (elem?.[1]) out.push('el:' + elem[1].toLowerCase());
  const attr = /\bThe\s+([a-z][a-z0-9-]*)\s+attribute\b/i.exec(title);
  if (attr?.[1]) out.push('attr:' + attr[1].toLowerCase());
  return out;
}

/** Build cross-reference joins linking elements, attributes, rendering rules, syntax, and obsolete notes.
 * @param {readonly Section[]} allSections @returns {Join[]} */
export function buildJoins(allSections) {
  /** @type {Map<string, Section[]>} */ const byTopic = new Map();
  for (const s of allSections) {
    for (const tok of topicTokens(s.title)) {
      const list = byTopic.get(tok);
      if (list) list.push(s);
      else byTopic.set(tok, [s]);
    }
  }
  /** @type {Join[]} */ const joins = [];
  /** @type {Set<string>} */ const seen = new Set();
  for (const group of byTopic.values()) {
    if (group.length < 2) continue;
    const primary = group.find(s => s.like === 'elements') ?? group[0];
    if (!primary) continue;
    for (const other of group) {
      if (other.id === primary.id) continue;
      const key = `${primary.id}->${other.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      joins.push({ from: primary.id, to: other.id, kind: other.like === 'syntax' ? 'rendering' : other.like === 'reference' ? 'obsolete' : 'related' });
    }
  }
  return joins;
}

/** Elements that are browser-support popups or page navigation chrome in WHATWG multipage files.
 * @param {El} e */
function specNoise(e) {
  const cls = e.at['class'] || '';
  return /\b(mdn-anno|self-link|status|head)\b/.test(cls) || e.tag === 'nav' || e.tag === 'header' || e.tag === 'footer';
}

/** Collect raw unescaped text for `<pre>` code blocks (preserving indentation and line breaks).
 * @param {El | string} node @returns {string} */
function rawText(node) {
  if (typeof node === 'string') return node;
  if (specNoise(node)) return '';
  if (node.tag === 'br') return '\n';
  return node.kids.map(rawText).join('');
}

/** Render inline HTML to clean Markdown, preserving inline code spans and resolving internal spec links.
 * @param {El | string} node @param {(href: string) => string} resolveLink @param {boolean} [inCell] @returns {string} */
function renderInline(node, resolveLink, inCell = false) {
  if (typeof node === 'string') return node.replace(/\s+/g, ' ');
  if (specNoise(node)) return '';
  if (node.tag === 'br') return inCell ? ', ' : ' ';
  if (node.tag === 'code' || node.tag === 'kbd' || node.tag === 'samp') {
    const code = rawText(node).replace(/\s+/g, ' ').trim();
    if (!code) return '';
    const fence = code.includes('`') ? '``' : '`';
    return `${fence}${code}${fence}`;
  }
  const inner = node.kids.map(k => renderInline(k, resolveLink, inCell)).join('');
  if (node.tag === 'a') {
    const href = node.at['href'] || '';
    const to = href ? resolveLink(href) : '';
    const label = inner.trim();
    return to && label ? `[${label}](${to})` : inner;
  }
  if (inCell && node.tag === 'li') return inner.trim() + '; ';
  if (!inCell && (node.tag === 'strong' || node.tag === 'b')) {
    const trimmed = inner.trim();
    return trimmed ? `**${trimmed}**` : '';
  }
  if (!inCell && (node.tag === 'em' || node.tag === 'i' || node.tag === 'var')) {
    const trimmed = inner.trim();
    return trimmed ? `*${trimmed}*` : '';
  }
  return inner;
}

/** Convert a slice of parsed WHATWG HTML elements into clean Markdown with WebIDL/HTML code blocks and tables.
 * @param {readonly El[]} nodes @param {(href: string) => string} resolveLink @returns {string} */
function nodesToMarkdown(nodes, resolveLink) {
  /** @type {string[]} */ const out = [];
  const put = (/** @type {string} */ s) => { if (s) out.push(s, ''); };
  const line = (/** @type {El} */ e) => renderInline(e, resolveLink).replace(/\s+/g, ' ').trim();

  /** @param {El} e @param {number} depth */
  const renderList = (e, depth) => {
    let n = 0;
    for (const k of e.kids) {
      if (typeof k === 'string' || specNoise(k)) continue;
      if (k.tag === 'ul' || k.tag === 'ol' || k.tag === 'dl') { renderList(k, depth + 1); continue; }
      if (k.tag !== 'li' && k.tag !== 'dt' && k.tag !== 'dd') continue;
      const own = { ...k, kids: k.kids.filter(q => typeof q === 'string' || !['ul', 'ol', 'dl'].includes(q.tag)) };
      const txt = line(own);
      const pad = '  '.repeat(depth);
      if (txt) {
        if (k.tag === 'dt') out.push(`${pad}- **${txt}**`);
        else if (k.tag === 'dd') out.push(`${pad}  ${txt}`);
        else out.push(`${pad}${e.tag === 'ol' ? `${++n}. ` : '- '}${txt}`);
      }
      for (const q of k.kids) {
        if (typeof q !== 'string' && ['ul', 'ol', 'dl'].includes(q.tag)) renderList(q, depth + 1);
      }
    }
  };

  /** @param {El} e */
  const renderTable = e => {
    const rows = all(e, q => q.tag === 'tr').map(r =>
      r.kids.flatMap(c => typeof c !== 'string' && (c.tag === 'td' || c.tag === 'th')
        ? [renderInline(c, resolveLink, true).replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim()]
        : []),
    ).filter(r => r.some(Boolean));
    const width = Math.max(0, ...rows.map(r => r.length));
    const first = rows[0];
    if (!first || width === 0) return;
    const fmt = (/** @type {string[]} */ r) => '| ' + Array.from({ length: width }, (_, i) => r[i] || '').join(' | ') + ' |';
    out.push(fmt(first), fmt(Array.from({ length: width }, () => '---')), ...rows.slice(1).map(fmt), '');
  };

  /** @param {El} e */
  const walk = e => {
    if (specNoise(e)) return;
    const h = /^h([1-6])$/.exec(e.tag);
    if (h) {
      put('#'.repeat(Number(h[1])) + ' ' + text(e).replace(/\s+/g, ' ').trim());
      return;
    }
    if (e.tag === 'pre') {
      const cls = e.at['class'] || '';
      const codeChild = e.kids.find(k => typeof k !== 'string' && k.tag === 'code');
      const codeCls = codeChild && typeof codeChild !== 'string' ? (codeChild.at['class'] || '') : '';
      const lang = /\bidl\b/.test(cls + ' ' + codeCls) ? 'webidl'
        : /\bhtml\b/.test(cls + ' ' + codeCls) ? 'html'
        : /\bjs|javascript\b/.test(cls + ' ' + codeCls) ? 'js'
        : /\bcss\b/.test(cls + ' ' + codeCls) ? 'css' : '';
      const body = rawText(e).replace(/^\n+|\n+$/g, '');
      if (body) put('```' + lang + '\n' + body + '\n```');
      return;
    }
    if (e.tag === 'p') { put(line(e)); return; }
    if (e.tag === 'blockquote') { const t = line(e); if (t) put('> ' + t); return; }
    if (e.tag === 'ul' || e.tag === 'ol' || e.tag === 'dl') { renderList(e, 0); out.push(''); return; }
    if (e.tag === 'table') { renderTable(e); return; }
    if (e.tag === 'hr') { put('---'); return; }
    for (const k of e.kids) if (typeof k !== 'string') walk(k);
  };

  for (const n of nodes) walk(n);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Extract a single `#fragment` section from a WHATWG multipage HTML document and render it as Markdown.
 * Stops at the next heading of equal or higher level (`hN <= startLevel`).
 * @param {string} pageHtml @param {string} fragment @param {{ resolveLink?: (href: string) => string, canonicalUrl?: string }} [options]
 * @returns {string} */
export function extractSection(pageHtml, fragment, options = {}) {
  const resolveLink = options.resolveLink ?? (() => '');
  const doc = parse(pageHtml);

  /** Flatten top-level content blocks while descending into structural wrappers (`div`, `section`, `main`, `article`).
   * @type {El[]} */
  const blocks = [];
  const collect = (/** @type {El} */ parent) => {
    for (const k of parent.kids) {
      if (typeof k === 'string' || specNoise(k)) continue;
      if (['div', 'section', 'main', 'article'].includes(k.tag) && !k.at['id']) {
        collect(k);
      } else {
        blocks.push(k);
      }
    }
  };
  collect(doc);

  let start = -1;
  let startLevel = 6;
  if (fragment) {
    for (let i = 0; i < blocks.length; ++i) {
      const b = blocks[i];
      if (!b) continue;
      const h = /^h([1-6])$/.exec(b.tag);
      const idMatch = b.at['id'] === fragment || (h && all(b, q => q.at['id'] === fragment).length > 0);
      if (idMatch) {
        start = i;
        startLevel = h ? Number(h[1]) : 6;
        break;
      }
    }
  }

  /** @type {El[]} */ let slice;
  if (start >= 0) {
    let end = blocks.length;
    for (let i = start + 1; i < blocks.length; ++i) {
      const b = blocks[i];
      if (!b) continue;
      const h = /^h([1-6])$/.exec(b.tag);
      if (h && Number(h[1]) <= startLevel) { end = i; break; }
    }
    slice = blocks.slice(start, end);
  } else {
    slice = blocks.slice(0, 80);
  }

  const body = nodesToMarkdown(slice, resolveLink);
  const footer = options.canonicalUrl ? `\n\n---\nSource: ${options.canonicalUrl}` : '';
  return (body || '*No content extracted for this section.*') + footer;
}

/** Build the Markdown overview for the "About this map" aside card.
 * @param {readonly Section[]} chapters @param {number} total @param {number} joinCount @param {string} sourceLabel */
function aboutText(chapters, total, joinCount, sourceLabel) {
  const rows = chapters.map(c => `- **${c.name}** — ${flatten(c.children).length + 1} sections (${c.page || 'index'})`).join('\n');
  return [
    '# HTML Living Standard — Zoom Atlas',
    '',
    `This Atlas maps **${total.toLocaleString('en')} sections** of the WHATWG HTML Living Standard with **${joinCount.toLocaleString('en')} cross-reference links** connecting elements to their rendering rules, syntax definitions, and obsolete notes.`,
    '',
    '## Navigating this Atlas',
    '- **Zoom out** to inspect all 17 chapters and appendices colored by discipline.',
    '- **Zoom in** on any chapter or element family (such as `4 The elements of HTML`) to reveal every subsection and element.',
    '- **Open any section** to read its specification prose, element summary table, and WebIDL interfaces in place.',
    '- **Toggle Links** to see how elements connect to Rendering (Chapter 15), HTML Syntax (Chapter 13), and Obsolete features (Chapter 16).',
    '- **Switch to Outline or Columns** in the top bar for linear or Miller-column browsing, or press `/` to search.',
    '',
    '## Chapters',
    rows,
    '',
    `Source: ${sourceLabel} (WHATWG HTML Living Standard, CC BY 4.0).`,
  ].join('\n');
}

/** Convert a parsed `Section` tree into `indexTree` `Thing` nodes.
 * @param {Section} s @returns {Thing} */
function toThing(s) {
  const count = flatten(s.children).length;
  return {
    id: s.id,
    name: s.name,
    kind: s.children.length ? 'section' : 'spec',
    like: s.like,
    size: sectionSize(s),
    note: count ? `${count} subsections · ${s.page}` : `${s.page}${s.fragment ? '#' + s.fragment : ''}`,
    ordered: true,
    words: true,
    kids: s.children.map(toThing),
  };
}

/** Create the HTML5 / WHATWG HTML Living Standard space for `tools/atlas/spaces/serve.mjs`.
 * Supports offline mode via `--source <toc.html>` or cached pages in `--cache <dir>`, or live fetch with automatic disk caching.
 * @param {{
 *   source?: string,
 *   cache?: string,
 *   baseUrl?: string,
 *   fetchPage?: (url: string) => Promise<string>,
 * }} [options] */
export async function html5(options = {}) {
  const baseUrl = options.baseUrl || SPEC_BASE;
  const cacheDir = options.cache ? path.resolve(options.cache) : path.resolve('.cache/html5');
  const fetchPage = options.fetchPage || (async (/** @type {string} */ url) => {
    const res = await fetch(url);
    if (!res.ok) throw Error(`Could not fetch ${url} (${res.status})`);
    return res.text();
  });

  /** Load a spec HTML file from disk cache or fetch and store it.
   * @param {string} rel */
  async function loadPage(rel) {
    const clean = rel.replace(/^\/+/, '').replace(/[^a-zA-Z0-9._-]/g, '_') || 'index.html';
    const cached = path.join(cacheDir, clean);
    if (fs.existsSync(cached)) return fs.readFileSync(cached, 'utf8');
    const url = new URL(rel || '', baseUrl).href;
    const html = await fetchPage(url);
    try {
      fs.mkdirSync(cacheDir, { recursive: true });
      fs.writeFileSync(cached, html);
    } catch { /* read-only environments still work in memory */ }
    return html;
  }

  const tocHtml = options.source
    ? fs.readFileSync(path.resolve(options.source), 'utf8')
    : await loadPage('index.html');

  const chapters = parseToc(tocHtml);
  const allSections = flatten(chapters);
  const byId = new Map(allSections.map(s => [s.id, s]));
  const byFragment = new Map(allSections.filter(s => s.fragment).map(s => [s.fragment, s]));
  const byPageFrag = new Map(allSections.map(s => [`${s.page}#${s.fragment}`, s]));
  const joins = buildJoins(allSections);

  const ABOUT_ID = 'f:html5/about.md';
  const sourceLabel = options.source ? path.basename(options.source) : baseUrl;
  const aboutMd = aboutText(chapters, allSections.length, joins.length, sourceLabel);

  /** @type {Thing[]} */
  const things = [
    ...chapters.map(toThing),
    {
      id: ABOUT_ID,
      name: 'About this map',
      kind: 'about',
      like: 'reference',
      size: 6,
      note: 'How the HTML Living Standard is laid out here',
      aside: true,
      words: true,
    },
  ];

  return indexTree({
    title: 'HTML Living Standard',
    note: `${allSections.length.toLocaleString('en')} sections · WHATWG HTML5`,
    unit: 'sections',
    credit: 'WHATWG HTML Living Standard (CC BY 4.0)',
    likes: LIKES,
    things,
    ordered: true,
    joins,
    async read(id) {
      if (id === ABOUT_ID) return { text: aboutMd, end: 'md', path: 'html5/about.md' };
      const sec = byId.get(id);
      if (!sec) return null;
      /** @param {string} href */
      const resolveLink = href => {
        if (/^https?:\/\//i.test(href)) return href;
        const { page, fragment } = splitHref(href);
        const target = byPageFrag.get(`${page || sec.page}#${fragment}`) || (fragment ? byFragment.get(fragment) : undefined);
        return target ? `#open=${encodeURIComponent(target.id)}` : '';
      };
      const canonicalUrl = new URL((sec.page || '') + (sec.fragment ? `#${sec.fragment}` : ''), baseUrl).href;
      try {
        const pageHtml = options.source && !sec.page
          ? tocHtml
          : await loadPage(sec.page || 'index.html');
        const md = extractSection(pageHtml, sec.fragment, { resolveLink, canonicalUrl });
        const header = sec.children.length
          ? `> **${sec.name}** — ${sec.children.length} immediate subsections\n\n`
          : '';
        return { text: header + md, end: 'md', path: `html5/${sec.slug}.md` };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const subs = sec.children.map(c => `- **${c.name}**`).join('\n');
        return {
          text: `# ${decode(sec.name)}\n\n*Could not load \`${sec.page}\`: ${msg}*\n\n${subs}\n\nSource: ${canonicalUrl}`,
          end: 'md',
          path: `html5/${sec.slug}.md`,
        };
      }
    },
  });
}
