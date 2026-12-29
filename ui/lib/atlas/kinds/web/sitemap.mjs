// Reads XML sitemaps and sitemap indexes: URL count, hosts, dates, sections, and entries. MIT
import { clamp01, clean, compactTable, count } from '../shared/util.mjs';

/** @import { Bar, Fact, Match, Part, Read } from '../shared/util.mjs' */

/** Extract the text inside the first matching simple XML tag within a block.
 * @param {string} block
 * @param {string} tag
 * @returns {string} */
function tagText(block, tag) {
  const open = `<${tag}`;
  const at = block.indexOf(open);
  if (at < 0) return '';
  const gt = block.indexOf('>', at + open.length);
  if (gt < 0) return '';
  const close = block.indexOf(`</${tag}>`, gt + 1);
  if (close < 0) return '';
  return clean(block.slice(gt + 1, close));
}

/** Collect all <itemTag>...</itemTag> blocks linearly.
 * @param {string} xml
 * @param {string} itemTag
 * @returns {string[]} */
function collectBlocks(xml, itemTag) {
  /** @type {string[]} */
  const out = [];
  const open = `<${itemTag}`;
  const close = `</${itemTag}>`;
  let i = 0;
  while (i < xml.length) {
    const start = xml.indexOf(open, i);
    if (start < 0) break;
    const nextChar = xml[start + open.length];
    if (nextChar !== '>' && nextChar !== ' ' && nextChar !== '\n' && nextChar !== '\r' && nextChar !== '\t') {
      i = start + open.length;
      continue;
    }
    const end = xml.indexOf(close, start + open.length);
    if (end < 0) break;
    out.push(xml.slice(start, end + close.length));
    i = end + close.length;
  }
  return out;
}

/** Split a URL into host and path cleanly.
 * @param {string} raw
 * @returns {{ host: string, path: string, section: string }} */
function splitUrl(raw) {
  const m = /** @type {Match<1> | null} */ (/^https?:\/\/([^/]+)(\/.*)?$/i.exec(raw));
  if (!m) return { host: '', path: raw, section: '' };
  const host = m[1];
  const p = m[2] || '/';
  const seg = p.split('/').filter(Boolean)[0] || '';
  return { host, path: p, section: seg ? '/' + seg : '/' };
}

/** @type {Read} */
export function read({ text, name }) {
  const isIndex = /<sitemapindex\b/i.test(text);
  const isUrlSet = /<urlset\b/i.test(text);
  if (!isIndex && !isUrlSet) return null;

  const blocks = collectBlocks(text, isIndex ? 'sitemap' : 'url');
  if (!blocks.length) return null;

  /** @type {Set<string>} */
  const hosts = new Set();
  /** @type {string[]} */
  const dates = [];
  /** @type {Map<string, number>} */
  const sections = new Map();
  /** @type {string[][]} */
  const rows = [];

  for (const blk of blocks) {
    const loc = tagText(blk, 'loc');
    if (!loc) continue;
    const lastmod = tagText(blk, 'lastmod');
    const freq = tagText(blk, 'changefreq');
    const prio = tagText(blk, 'priority');
    const parsed = splitUrl(loc);
    if (parsed.host) hosts.add(parsed.host);
    if (lastmod) dates.push(lastmod);
    if (parsed.section) sections.set(parsed.section, (sections.get(parsed.section) || 0) + 1);
    rows.push([hosts.size <= 1 && parsed.host ? parsed.path : loc, lastmod, freq, prio]);
  }
  if (!rows.length) return null;

  // If multiple hosts were discovered partway through, keep full URLs consistently
  if (hosts.size > 1) {
    rows.length = 0;
    for (const blk of blocks) {
      const loc = tagText(blk, 'loc');
      if (!loc) continue;
      rows.push([loc, tagText(blk, 'lastmod'), tagText(blk, 'changefreq'), tagText(blk, 'priority')]);
    }
  }

  dates.sort();
  /** @type {Fact[]} */
  const facts = [
    ['Kind', isIndex ? 'Sitemap index' : 'URL list'],
    [isIndex ? 'Sitemaps' : 'URLs', count(rows.length, isIndex ? 'sitemap' : 'URL')]
  ];
  const [host] = hosts;
  if (host && hosts.size === 1) facts.push(['Host', host]);
  else if (hosts.size > 1) facts.push(['Hosts', count(hosts.size, 'host')]);
  const latest = dates.at(-1);
  if (latest) facts.push(['Latest update', latest]);

  /** @type {Part[]} */
  const parts = [];
  const top = [...sections.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  if (!isIndex && top[0] && top.length > 1 && rows.length >= 4) {
    const max = top[0][1];
    /** @type {Bar[]} */
    const bars = top.map(([sec, n]) => [sec, clamp01(n / max), count(n, 'URL')]);
    parts.push({ name: 'Sections', bars });
  }
  const tbl = compactTable(
    [isIndex ? 'Sitemap' : 'Path', 'Updated', 'Changes', 'Priority'],
    rows,
    [false, false, false, true]
  );
  if (tbl) parts.push({ name: isIndex ? 'Sitemaps' : 'URLs', table: tbl });

  return { name: isIndex ? 'Sitemap index' : (name === 'sitemap.xml' ? 'Sitemap' : name), facts, parts };
}
