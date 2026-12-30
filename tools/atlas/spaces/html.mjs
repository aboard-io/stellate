// AN ARTICLE'S HTML AS A TREE, AS WORDS AND AS MARKDOWN, for the spaces that come from an offline Wikipedia
// (docs/ZUI-SPACES.md). It reads what a
// wiki writes: tags that close, attributes in quotes. What it cannot read it leaves out. Nothing in it is
// run: scripts and styles are dropped,
// and what comes out is text, or Markdown whose only links are to other articles. MIT

/** @typedef {{ tag: string, at: Record<string, string>, kids: Array<El | string>, up: El | null }} El */

const VOID = new Set(['br', 'hr', 'img', 'input', 'link', 'meta', 'source', 'wbr', 'col', 'area', 'base',
  'track', 'embed', 'param']);
const DROP = new Set(['script', 'style', 'noscript', 'template', 'svg', 'math', 'object', 'iframe', 'form',
  'button', 'audio', 'video']);
/** what a tag closes when its end was left out */
const ENDS = /** @type {Record<string, string[]>} */ ({ li: ['li'], dt: ['dt', 'dd'], dd: ['dt', 'dd'],
  tr: ['tr', 'td', 'th'], td: ['td', 'th'], th: ['td', 'th'], p: ['p'] });
const HOLDS = new Set(['ul', 'ol', 'dl', 'table', 'details', 'section', 'div', 'body', 'blockquote']);
const NAMED = /** @type {Record<string, string>} */ ({
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '\u2013', mdash: '\u2014',
    hellip: '\u2026', minus: '\u2212', times: '\u00d7',
  lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d', thinsp: ' ', ensp: ' ', emsp: ' ',
    shy: '', zwj: '', zwnj: '',
});

/** @param {string} s */
export const decode = s => !s.includes('&') ? s : s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, /** @type {string} */ q) => {
  if (q[0] !== '#') return NAMED[q] ?? all;
  const n = q[1] === 'x' || q[1] === 'X' ? parseInt(q.slice(2), 16) : parseInt(q.slice(1), 10);
  return n > 31 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : ' ';
});

/** @param {string} html @returns {El} */
export function parse(html) {
  /** @type {El} */ const top = { tag: 'body', at: {}, kids: [], up: null };
  let at = top;
  const body = /<body(?:"[^"]*"|[^>"])*>/i.exec(html),
    rx = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  rx.lastIndex = body ? body.index + body[0].length : 0;
  /** @type {RegExpExecArray | null} */ let m;
  for (let last = rx.lastIndex; (m = rx.exec(html));) {
    if (m.index > last) at.kids.push(decode(html.slice(last, m.index)));
    last = rx.lastIndex;
    const [, ends, named, given = ''] = m;
    if (!named) continue;
    const tag = named.toLowerCase();
    if (ends) {
      let e = /** @type {El | null} */ (at);
      while (e && e.tag !== tag) e = e.up;
      if (e && e.up) at = e.up;
      continue;
    }
    if (DROP.has(tag)) {
      const end = new RegExp(`</${tag}\\s*>`, 'gi');
      end.lastIndex = last;
      if (!/\/\s*$/.test(given) && end.exec(html)) last = rx.lastIndex = end.lastIndex;
      continue;
    }
    const closes = ENDS[tag];
    if (closes) {
      let e = /** @type {El | null} */ (at);
      while (e && !HOLDS.has(e.tag) && !closes.includes(e.tag)) e = e.up;
      if (e && closes.includes(e.tag) && e.up) {
        at = e.up;
        if (tag === 'tr' && at.tag === 'tr' && at.up) at = at.up;
      }
    }
    /** @type {Record<string, string>} */ const attrs = {};
    for (const [, name = '', a, b, c] of given.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
      attrs[name.toLowerCase()] = decode(a ?? b ?? c ?? '');
    }
    /** @type {El} */ const e = { tag, at: attrs, kids: [], up: at };
    at.kids.push(e);
    if (!VOID.has(tag) && !/\/\s*$/.test(given)) at = e;
  }
  return top;
}

/** what is never the article's own words: notes, edit links, boxes of links, warnings */
const NOISE = /\b(reference|mw-ref|noprint|navbox|mw-editsection|hatnote|ambox|metadata|toc|sidebar|sistersitebox|reflist|mw-references|Inline-Template|portalbox|shortdescription)\b/i;
/** @param {El} e */
export const noise = e => NOISE.test(e.at['class'] || '') || e.tag === 'sup' && /\[/.test(raw(e)) ||
  e.at['style'] === 'display:none' || e.at['style'] === 'display: none';
/** @param {El | string} e @returns {string} */
const raw = e => typeof e === 'string' ? e : e.kids.map(raw).join('');
/** the words of a thing, without its notes @param {El | string} e @returns {string} */
const words = e => typeof e === 'string' ? e : noise(e) ? '' : e.tag === 'br' ? ' '
  : e.kids.map(words).join('');
/** @param {El | string} e */
export const text = e => words(e).replace(/\s+/g, ' ').trim();

/** everything in a thing that is of one of these tags, in order. what is noise is passed over
 * @param {El} e @param {(e: El) => boolean} want @returns {El[]} */
export function all(e, want) {
  /** @type {El[]} */ const out = [];
  const walk = (/** @type {El} */ q) => {
    for (const k of q.kids) if (typeof k !== 'string' && !noise(k)) {
      if (want(k)) out.push(k);
      walk(k);
    }
  };
  walk(e);
  return out;
}

/** the title a link leads to, or '' when it leads out of the wiki or into the same page @param {El} a */
export function titleOf(a) {
  const h = a.at['href'] || '';
  if (!h || /^(#|https?:|\/\/|mailto:|javascript:|geo:)/i.test(h) ||
    /\bextiw|external|new\b/.test(a.at['class'] || '')) return '';
  let t = h.replace(/[?#].*$/, '').replace(/^(\.\.?\/)+/, '').replace(/^\/?(wiki|A|C)\//, '');
  try { t = decodeURIComponent(t); } catch { return ''; }
  t = t.replace(/_/g, ' ').trim();
  return !t || /^(File|Image|Category|Help|Wikipedia|Template|Special|Portal|Talk):/i.test(t) ? '' : t;
}

/** a line of words in Markdown: its links lead to other articles by their path, and only where `link` says
 * there is one
 * @param {El | string} e @param {(title: string) => string} link @param {boolean} [cell] @returns {string}
 * */
function inline(e, link, cell = false) {
  if (typeof e === 'string') return e.replace(/\s+/g, ' ').replace(/([\\`*_[\]<>|])/g, '\\$1');
  if (noise(e)) return '';
  const inner = e.kids.map(k => inline(k, link, cell)).join('');
  // (a list in a cell has no lines of its own there: its items are told one after another)
  if (cell && e.tag === 'li') return e.up && e.up.kids.filter(k => typeof k !== 'string').pop() === e ? inner
    : inner.trim() + ', ';
  if (e.tag === 'br') return cell ? ', ' : ' ';
  if (e.tag === 'a') {
    const t = titleOf(e), to = t && inner.trim() ? link(t) : '';
    return to ? `[${inner.trim()}](${to})` : inner;
  }
  const mark = cell ? '' : e.tag === 'b' || e.tag === 'strong' ? '**' : e.tag === 'i' || e.tag === 'em' ? '*'
    : '';
  const m = mark && !inner.includes('*') ? /^(\s*)(.*?\S)(\s*)$/.exec(inner) : null;
  return m ? m[1] + mark + m[2] + mark + m[3] : inner;
}

/** An article as Markdown: headings, paragraphs, lists, tables and quotes, in their order
 * @param {El} top @param {(title: string) => string} [link] a title -> where it leads, or '' */
export function markdown(top, link = () => '') {
  /** @type {string[]} */ const out = [];
  const line = (/** @type {El} */ e) => inline(e, link).replace(/\s+/g, ' ').trim();
  const inCell = (/** @type {El} */ e) => inline(e, link, true).replace(/\s+/g, ' ')
    .replace(/(,\s*)+,/g, ',').replace(/\s+,/g, ',').replace(/^[\s,]+|[\s,]+$/g, '');
  /** the box of facts beside an article comes after its first paragraphs, where a page has one column @type
   * {string[]} */ const facts = [];
  const put = (/** @type {string} */ s) => { if (s) out.push(s, ''); };
  /** @param {El} e @param {number} deep */
  const list = (e, deep) => {
    let n = 0;
    for (const k of e.kids) if (typeof k !== 'string' && !noise(k)) {
      if (k.tag === 'ul' || k.tag === 'ol' || k.tag === 'dl') list(k, deep + 1);
      if (!['li', 'dt', 'dd'].includes(k.tag)) continue;
      const own = { ...k,
        kids: k.kids.filter(q => typeof q === 'string' || !['ul', 'ol', 'dl'].includes(q.tag)) },
        said = line(own);
      if (said) out.push('  '.repeat(deep) + (e.tag === 'ol' ? ++n + '. ' : '- ') + (k.tag === 'dt' &&
        !said.includes('*') ? `**${said}**` : said));
      for (const q of k.kids) if (typeof q !== 'string' && ['ul', 'ol', 'dl'].includes(q.tag)) list(q,
        deep + 1);
    }
  };
  /** @param {El} e */
  const table = e => {
    const rows = all(e, q => q.tag === 'tr')
      .map(r => r.kids.flatMap(c => typeof c !== 'string' && (c.tag === 'td' || c.tag === 'th') ? [inCell(c)]
      : []));
    const good = rows.filter(r => r.some(Boolean)), wide = Math.max(0, ...good.map(r => r.length));
    if (!good.length) return;
    const box = /\binfobox\b/i.test(e.at['class'] || '');
    const [first, ...others] = box ? [['', ''], ...good.filter(r => r.length === 2)] : good, w = box ? 2 : wide;
    if (!first || !others.length) return;
    const row = (/** @type {string[]} */ r) => '| ' + Array.from({ length: w }, (/** @type {undefined} */ _, i) => r[i] || '')
      .join(' | ') + ' |';
    (box ? facts : out).push(row(first), row(Array.from({ length: w }, () => '---')), ...others.map(row), '');
  };
  /** @param {El} e */
  const walk = e => {
    let loose = '';
    const flush = () => { put(loose.replace(/\s+/g, ' ').trim()); loose = ''; };
    for (const k of e.kids) {
      if (typeof k === 'string') {
        loose += inline(k, link);
        continue;
      }
      if (noise(k)) continue;
      const h = /^h([1-6])$/.exec(k.tag);
      if (h || ['p', 'ul', 'ol', 'dl', 'table', 'blockquote', 'pre', 'div', 'section', 'details', 'summary',
        'figure', 'header', 'main', 'article'].includes(k.tag)) flush();
      if (h && h[1] !== '1') out.push(...facts.splice(0));
      if (h) put('#'.repeat(Number(h[1])) + ' ' + text(k));
      else if (k.tag === 'p') put(line(k));
      else if (k.tag === 'ul' || k.tag === 'ol' || k.tag === 'dl') {
        list(k, 0);
        out.push('');
      } else if (k.tag === 'table') table(k);
      else if (k.tag === 'blockquote') put('> ' + line(k));
      else if (['div', 'section', 'details', 'summary', 'header', 'main', 'article',
        'center'].includes(k.tag)) walk(k);
      else if (k.tag !== 'figure' && k.tag !== 'pre') loose += inline(k, link);
    }
    flush();
  };
  walk(top);
  out.push(...facts);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** The parts of an article under its headings, in order: { name, level, els }. What is before the first
 * heading has the name ''
 * @param {El} top @returns {Array<{ name: string, level: number, els: El[] }>} */
export function sections(top) {
  /** @typedef {{ name: string, level: number, els: El[] }} Part */
  /** @type {Part} */ let last = { name: '', level: 1, els: [] };
  const out = [last];
  const walk = (/** @type {El} */ e) => {
    for (const k of e.kids) if (typeof k !== 'string' && !noise(k)) {
      const h = /^h([1-6])$/.exec(k.tag);
      if (h) out.push(last = { name: text(k), level: Number(h[1]), els: [] });
      else if (['div', 'section', 'details', 'summary', 'header', 'main', 'article'].includes(k.tag)) walk(
        k);
      else last.els.push(k);
    }
  };
  walk(top);
  return out;
}
