// Reads CHANGELOG files: release versions with dates, counts, and latest release notes. MIT
import { clean, clip, compactTable, count } from '../shared/util.mjs';

/** @import { Branch, Fact, Match, Part, Read } from '../shared/util.mjs' */

/** Parse a changelog release heading line into version and date.
 * @param {string} line
 * @returns {{ version: string, date: string } | null} */
function parseReleaseHeading(line) {
  const md = /** @type {Match<1> | null} */ (/^#{1,3}\s+(.+)$/.exec(line));
  const body = md ? clean(md[1]) : '';
  if (!body) return null;
  const verPat = '^\\[?(Unreleased|v?\\d+\\.\\d+(?:\\.\\d+)?(?:-[0-9A-Za-z.-]+)?)\\]?(?:\\([^)]*\\))?'
    + '(?:\\s*(?:[-/|]\\s*|\\()\\s*(\\d{4}-\\d{2}-\\d{2}|\\d{4}\\/\\d{2}\\/\\d{2})\\)?)?';
  const verMatch = /** @type {Match<1> | null} */ (new RegExp(verPat, 'i').exec(body));
  if (!verMatch) return null;
  return { version: verMatch[1], date: (verMatch[2] || '').replace(/\//g, '-') };
}

/** @type {Read} */
export function read({ text, name }) {
  const lines = text.split(/\r?\n/);
  let docTitle = '';

  /** @typedef {{ name: string, items: string[] }} ReleaseSection */
  /** @typedef {{ version: string, date: string, sections: ReleaseSection[] }} Release */
  /** @type {Release[]} */
  const releases = [];
  /** @type {Release | null} */
  let cur = null;
  /** @type {{ name: string, items: string[] } | null} */
  let curSec = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    const rel = parseReleaseHeading(line);
    if (rel) {
      cur = { version: rel.version, date: rel.date, sections: [] };
      releases.push(cur);
      curSec = null;
      continue;
    }
    if (!docTitle && /^#\s+/.test(line)) {
      docTitle = clean(line.replace(/^#+\s*/, ''));
      continue;
    }
    if (!cur) continue;

    if (/^###+\s+/.test(line)) {
      const secName = clean(line.replace(/^#+\s*/, ''));
      if (secName) {
        curSec = { name: secName, items: [] };
        cur.sections.push(curSec);
      }
      continue;
    }
    if (/^[-*+]\s+/.test(line)) {
      const item = clean(line.slice(2));
      if (!item) continue;
      if (!curSec) {
        curSec = { name: 'Changes', items: [] };
        cur.sections.push(curSec);
      }
      curSec.items.push(clip(item, 90));
    }
  }

  if (!releases.length) return null;

  const released = releases.filter(r => r.version.toLowerCase() !== 'unreleased');
  const unreleased = releases.find(r => r.version.toLowerCase() === 'unreleased');
  const dates = released.map(r => r.date).filter(Boolean);

  /** @type {Fact[]} */
  const facts = [];
  if (released.length) facts.push(['Releases', count(released.length, 'release')]);
  if (released[0]) {
    const latest = released[0].date
      ? `${released[0].version} (${released[0].date})` : released[0].version;
    facts.push(['Latest', latest]);
  }
  if (unreleased) {
    const n = unreleased.sections.reduce((a, s) => a + s.items.length, 0);
    if (n > 0) facts.push(['Unreleased', count(n, 'change')]);
  }
  if (dates.length >= 2) {
    const oldest = dates[dates.length - 1];
    const newest = dates[0];
    if (oldest !== newest) facts.push(['Span', `${oldest} to ${newest}`]);
  }

  /** @type {Part[]} */
  const parts = [];
  const rows = releases.map(r => {
    const total = r.sections.reduce((a, s) => a + s.items.length, 0);
    const groups = r.sections
      .filter(s => s.items.length > 0 && s.name !== 'Changes')
      .map(s => `${s.name} (${s.items.length})`)
      .join(', ');
    const firstItem = r.sections[0] && r.sections[0].items[0] ? r.sections[0].items[0] : '';
    return [
      r.version,
      r.date,
      total ? count(total, 'change') : '',
      clip(groups || firstItem, 60)
    ];
  });
  const tbl = compactTable(['Version', 'Date', 'Changes', 'Summary'], rows);
  if (tbl) parts.push({ name: 'Versions', table: tbl });

  const highlight = released[0] || releases[0];
  if (highlight && highlight.sections.some(s => s.items.length)) {
    /** @type {Branch[]} */
    const tree = [];
    for (const sec of highlight.sections) {
      if (!sec.items.length) continue;
      if (highlight.sections.length === 1 && sec.name === 'Changes') {
        for (const it of sec.items.slice(0, 12)) tree.push([0, it]);
      } else {
        tree.push([0, sec.name, count(sec.items.length, 'item')]);
        for (const it of sec.items.slice(0, 10)) tree.push([1, it]);
      }
    }
    if (tree.length) parts.push({ name: `Latest (${highlight.version})`, tree });
  }

  return { name: docTitle || name, facts, parts };
}
