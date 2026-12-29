// Reads HTML documents: title, description, heading tree, loaded assets, and links. MIT
import { clean, clip, compactTable, count } from '../shared/util.mjs';

/** @import { Fact, Part, Read, Words } from '../shared/util.mjs' */

/** Decode common HTML character entities.
 * @param {string} s
 * @returns {string} */
function decodeEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

/** Strip inner HTML tags and decode entities.
 * @param {string} s
 * @returns {string} */
function stripTags(s) {
  let out = '';
  let inTag = false;
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (c === '<') {
      inTag = true;
      continue;
    }
    if (c === '>') {
      inTag = false;
      out += ' ';
      continue;
    }
    if (!inTag) out += c;
  }
  return clean(decodeEntities(out));
}

/** @typedef {Words<'lang' | 'charset' | 'name' | 'property' | 'content' | 'src' | 'type' | 'href' | 'rel' | 'aria-label'>} HtmlAttrs */

/** Parse attributes from a tag's inner text without backtracking.
 * @param {string} raw
 * @returns {HtmlAttrs} */
function parseAttrs(raw) {
  /** @type {HtmlAttrs} */
  const attrs = {};
  let i = 0;
  const len = raw.length;
  while (i < len) {
    while (i < len && /\s/.test(raw.charAt(i))) i += 1;
    if (i >= len || raw[i] === '/') break;
    const start = i;
    while (i < len && !/[\s=/>]/.test(raw.charAt(i))) i += 1;
    const key = raw.slice(start, i).toLowerCase();
    if (!key) {
      i += 1;
      continue;
    }
    while (i < len && /\s/.test(raw.charAt(i))) i += 1;
    if (raw[i] !== '=') {
      attrs[key] = '';
      continue;
    }
    i += 1;
    while (i < len && /\s/.test(raw.charAt(i))) i += 1;
    let val = '';
    if (raw[i] === '"' || raw[i] === "'") {
      const q = raw[i];
      i += 1;
      const vStart = i;
      while (i < len && raw[i] !== q) i += 1;
      val = raw.slice(vStart, i);
      if (raw[i] === q) i += 1;
    } else {
      const vStart = i;
      while (i < len && !/[\s>]/.test(raw.charAt(i))) i += 1;
      val = raw.slice(vStart, i);
    }
    attrs[key] = decodeEntities(val);
  }
  return attrs;
}

/** Scan HTML tags linearly, skipping comments, script bodies, and style bodies.
 * @param {string} html
 * @param {(tag: string, attrs: HtmlAttrs, inner: string) => void} onTag */
function scanHtml(html, onTag) {
  let i = 0;
  const len = html.length;
  while (i < len) {
    const lt = html.indexOf('<', i);
    if (lt < 0) break;
    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4);
      i = end < 0 ? len : end + 3;
      continue;
    }
    if (html[lt + 1] === '!' || html[lt + 1] === '?' || html[lt + 1] === '/') {
      const gt = html.indexOf('>', lt + 2);
      i = gt < 0 ? len : gt + 1;
      continue;
    }
    let j = lt + 1;
    while (j < len && /[A-Za-z0-9:-]/.test(html.charAt(j))) j += 1;
    const tag = html.slice(lt + 1, j).toLowerCase();
    if (!tag) {
      i = lt + 1;
      continue;
    }
    let k = j;
    let quote = '';
    while (k < len) {
      const c = html[k];
      if (quote) {
        if (c === quote) quote = '';
      } else if (c === '"' || c === "'") {
        quote = c;
      } else if (c === '>') {
        break;
      }
      k += 1;
    }
    if (k >= len) break;
    const attrs = parseAttrs(html.slice(j, k));
    const afterOpen = k + 1;
    if (tag === 'script' || tag === 'style') {
      const closeTag = '</' + tag;
      const closeAt = html.toLowerCase().indexOf(closeTag, afterOpen);
      const inner = closeAt < 0 ? '' : html.slice(afterOpen, closeAt);
      onTag(tag, attrs, inner);
      if (closeAt < 0) {
        i = len;
      } else {
        const gt = html.indexOf('>', closeAt + closeTag.length);
        i = gt < 0 ? len : gt + 1;
      }
      continue;
    }
    if (tag === 'title' || /^h[1-6]$/.test(tag) || tag === 'a') {
      const closeTag = '</' + tag;
      const closeAt = html.toLowerCase().indexOf(closeTag, afterOpen);
      const inner = closeAt >= 0 && closeAt - afterOpen < 4000 ? html.slice(afterOpen, closeAt) : '';
      onTag(tag, attrs, inner);
      i = afterOpen;
      continue;
    }
    onTag(tag, attrs, '');
    i = afterOpen;
  }
}

/** @type {Read} */
export function read({ text, name }) {
  const htmlTag = /<(?:!doctype\s+html|html|head|body|title|h[1-6]|div|main|section|article|script|link)\b/i;
  if (!htmlTag.test(text)) {
    return null;
  }
  let pageTitle = '';
  let about = '';
  let lang = '';
  let charset = '';
  let imgCount = 0;
  let formCount = 0;
  /** @type {Array<[number, string]>} */
  const rawHeadings = [];
  /** @type {Array<[string, string]>} */
  const loads = [];
  /** @type {Set<string>} */
  const seenLoads = new Set();
  /** @type {Array<[string, string]>} */
  const links = [];
  /** @type {Set<string>} */
  const seenLinks = new Set();

  scanHtml(text, (tag, attrs, inner) => {
    if (tag === 'html' && attrs.lang && !lang) lang = clean(attrs.lang);
    if (tag === 'title' && !pageTitle) pageTitle = stripTags(inner);
    if (tag === 'meta') {
      if (attrs.charset && !charset) charset = clean(attrs.charset).toUpperCase();
      const metaName = (attrs.name || attrs.property || '').toLowerCase();
      if ((metaName === 'description' || metaName === 'og:description') && attrs.content && !about) {
        about = clean(attrs.content);
      }
    }
    if (/^h[1-6]$/.test(tag)) {
      const heading = stripTags(inner);
      if (heading) rawHeadings.push([Number(tag[1]), heading]);
    }
    if (tag === 'script' && attrs.src) {
      const src = clean(attrs.src);
      const kind = attrs.type === 'module' ? 'Module' : 'Script';
      const key = kind + ':' + src;
      if (src && !seenLoads.has(key)) {
        seenLoads.add(key);
        loads.push([kind, src]);
      }
    }
    if (tag === 'link' && attrs.href) {
      const rel = clean(attrs.rel || '').toLowerCase();
      const href = clean(attrs.href);
      let kind = '';
      if (rel.includes('stylesheet')) kind = 'Stylesheet';
      else if (rel === 'manifest') kind = 'Manifest';
      else if (rel.includes('icon')) kind = 'Icon';
      else if (rel === 'preload' || rel === 'modulepreload') kind = 'Preload';
      if (kind && href) {
        const key = kind + ':' + href;
        if (!seenLoads.has(key)) {
          seenLoads.add(key);
          loads.push([kind, href]);
        }
      }
    }
    if (tag === 'a' && attrs.href) {
      const href = clean(attrs.href);
      if (href && !href.startsWith('javascript:')) {
        const label = clip(stripTags(inner) || attrs['aria-label'] || href, 60);
        const key = label + '|' + href;
        if (!seenLinks.has(key)) {
          seenLinks.add(key);
          links.push([label, href]);
        }
      }
    }
    if (tag === 'img') imgCount += 1;
    if (tag === 'form') formCount += 1;
  });

  /** @type {Fact[]} */
  const facts = [];
  if (lang) facts.push(['Language', lang]);
  if (charset) facts.push(['Charset', charset]);
  if (rawHeadings.length) facts.push(['Headings', count(rawHeadings.length, 'heading')]);
  if (loads.length) facts.push(['Loads', count(loads.length, 'asset')]);
  if (links.length) facts.push(['Links', count(links.length, 'link')]);
  if (imgCount) facts.push(['Images', count(imgCount, 'image')]);
  if (formCount) facts.push(['Forms', count(formCount, 'form')]);

  /** @type {Part[]} */
  const parts = [];
  if (rawHeadings.length) {
    const base = Math.min(...rawHeadings.map(h => h[0]));
    /** @type {Array<[number, string]>} */
    const tree = rawHeadings.map(([lvl, txt]) => [lvl - base, clip(txt, 80)]);
    parts.push({ name: 'Headings', tree });
  }
  if (loads.length) {
    const tbl = compactTable(['Kind', 'Source'], loads);
    if (tbl) parts.push({ name: 'Loads', table: tbl });
  }
  if (links.length) {
    const tbl = compactTable(['Text', 'Target'], links);
    if (tbl) parts.push({ name: 'Links', table: tbl });
  }

  if (!pageTitle && !about && !facts.length && !parts.length) return null;
  return { name: pageTitle || name, ...(about ? { about } : {}), facts, parts };
}
