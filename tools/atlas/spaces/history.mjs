// THE LINES OF A PAGE THAT TELLS BY THE DATE (docs/ZUI-SPACES.md): a timeline, a year, a century, a history.
// Each line of its lists and tables is an event, in the page's own words with the links they had. Its date is
// the line's own, completed from the headings it stands under (dates.mjs); what has no date, or one that does
// not fit under them, is left out. MIT
import { dateAt, heading } from './dates.mjs';
import { noise, parse, sections, titleOf } from './html.mjs';

/** @typedef {import('./dates.mjs').Under} Under */
/** @typedef {import('./dates.mjs').Front} Front */
/** @typedef {import('./html.mjs').El} El */
/** @typedef {{ text: string, links: Array<{ at: number, title: string, name: string }> }} Said */
/** @typedef {{ from: number, to: number, text: string, links: string[], date: string,
 * listed?: boolean }} Line date: the words it was read from. listed: a line of a list or a table, and so an
 * event by its place, however short */

const MOST = 2000, LONGEST = 220;
/** what under a heading is not history, or is told better by the article of whom it is about */
const SKIP = /^(references?|see also|external links?|notes?|further reading|sources?|citations?|bibliography|footnotes?|gallery|in (popular )?culture|in fiction|popular culture|births?|deaths?|nobel prizes?)\b/i;
/** a line that leans on the one before says nothing by itself */
const LEANS = /^["\u201c(]?(He|She|It|They|His|Her|Its|Their|This|That|These|Those|The (latter|former|same)|However|But|Also|Then|Another|Both|Meanwhile|As a result|Afterwards?)\b/;
/** words that begin like a date: one that cannot be read is not then given the heading's */
const DATELIKE = /^\W*(\d|(before|after|until|between|c\.|circa|early|mid|late)\b|(January|February|March|April|June|July|August|September|October|November|December)\b|May \d)/i;
const LISTS = ['ul', 'ol', 'dl'];

/** what a page's name says of the dates in it: "802", "44 BC", "1960s", "12th century", "1905 in science"
 * @param {string} title @returns {Under | null} */
export function pageUnder(title) {
  const t = title.replace(/^(Timeline|Chronology) of (the )?/i, '').replace(/ in .*$/, '');
  return t.length <= 24 && /^(AD )?\d[^(]*$/.test(t) ? heading(t) : null;
}
/** @param {string} title */
export const chronological = title =>
  /^(timeline|chronology|history) of\b|\btimeline$/i.test(title) || !!pageUnder(title);

/** the words of a thing and where in them its links are; lists within it are not its words
 * @param {El} el @returns {Said} */
function said(el) {
  /** @type {Said} */ const out = { text: '', links: [] };
  const walk = (/** @type {El | string} */ e) => {
    if (typeof e === 'string') out.text += e.replace(/\s+/g, ' ');
    else if (e === el || !noise(e) && ![...LISTS, 'table', 'figure'].includes(e.tag)) {
      const title = e.tag === 'a' ? titleOf(e) : '';
      const at = out.text.length;
      if (e.tag === 'br') out.text += ' ';
      e.kids.forEach(walk);
      if (title) out.links.push({ at, title, name: out.text.slice(at).trim() });
    }
  };
  walk(el);
  const lead = out.text.length - out.text.trimStart().length;
  return { text: out.text.trim(), links: out.links.map(l => ({ ...l, at: l.at - lead })) };
}
/** @param {Said} s @param {number} n @returns {Said} without its first n letters */
const after = (s, n) => ({ text: s.text.slice(n).trimStart(),
  links: s.links.map(l => ({ ...l, at:
    l.at - n - (s.text.slice(n).length - s.text.slice(n).trimStart().length) }))
    .filter(l => l.at >= 0) });
const kids = (/** @type {El} */ e, /** @type {string[]} */ tags) =>
  /** @type {El[]} */ (e.kids.filter(k => typeof k !== 'string' && tags.includes(k.tag) && !noise(k)));

/** @param {string} title @param {string} html @returns {Line[]} */
export function history(title, html) {
  /** @type {Line[]} */ const out = [];
  const page = pageUnder(title) || {};

  /** a line with what is known of its date; says whether it was told
   * @param {Said} s @param {Under} u @param {{ from: number, to: number } | null} own the date of what
   * holds it @param {string} date @param {string} label */
  const put = (s, u, own, date, label) => {
    let d = dateAt(s.text, u), words = s;
    if (d) {
      date = s.text.slice(0, d.end);
      words = after(s, d.end);
      // ("1176: On September 17, \u2026")
      const finer = d.year !== undefined && d.month === undefined ? dateAt(words.text, d) : null;
      if (finer && finer.month !== undefined) {
        date = words.text.slice(0, finer.end);
        words = after(words, finer.end);
        d = finer;
      }
// ("1987 Lieyu massacre" under 1987: the line begins with the heading's own year, and is no date of its
    // own)
    } else if (DATELIKE.test(s.text) && !(u.year !== undefined && !u.bc && new RegExp(`^${u.year} \\p{Lu}`,
      'u').test(s.text))) return false;
    const at = d || own || (u.year === undefined || u.from === undefined ? null
      : { from: u.from, to: /** @type {number} */ (u.to) });
    let t = words.text.replace(/(\s*\[[^\]]{0,20}\])+/g, '').replace(/^[\s:;,.\u2013\u2014-]+/, '');
    if (!at || t.length < 12 || !/\p{Ll}{2}.*\s\p{L}{2}/u.test(t) || LEANS.test(t) ||
      out.length >= MOST) return false;
    // (several links and no word between them is a row of ways elsewhere, and tells nothing)
    const rest = words.links.reduce((q, l) => q.replace(l.name, ' '), t);
    if (words.links.length > 1 && !/\p{L}{2}/u.test(rest)) return false;
    if (label && !t.startsWith(label)) t = `${label}: ${t}`;
    if (t.length > LONGEST) t = t.slice(0, LONGEST).replace(/\s+\S*$/, '') + '\u2026';
    // (a link that is only a date leads to no part of what happened)
    const links = words.links.map(l => l.title).filter(q => !/^(\w+ )?\d+( BC)?$|^(AD )?\d+/.test(q));
    out.push({ from: at.from, to: at.to, text: t.charAt(0).toUpperCase() + t.slice(1), links: [...new Set(links)],
      listed: true,
      date });
    return true;
  };

  /** @param {El} list @param {Under} u @param {{ from: number, to: number } | null} own @param {string} date
   * @param {string} label */
  const items = (list, u, own, date, label) => {
    /** what a term of a list says of what is described under it @type {{ d: Front, date: string } | null} */
    let term = null;
    for (const k of kids(list, ['li', 'dt', 'dd'])) {
      const s = said(k), inner = kids(k, LISTS), here = term ? term.d : u, d = dateAt(s.text, here),
        held = term ? term.d : own, was = term ? term.date : date;
      const only = d && d.end >= s.text.length;
      if (k.tag === 'dt') term = only ? { d, date: s.text } : null;
      if (only || !s.text || k.tag === 'dt') {
        for (const q of inner) items(q, only ? d : here, only ? d : held, only ? s.text : was, label);
        continue;
      }
      // ("July 10 \u2013 The war:" with what happened in a list of its own)
      const words = d ? s.text.slice(d.end).replace(/[:.]$/, '').trim() : '';
      if (d && inner.length && words.length < 45) {
        for (const q of inner) items(q, d, d, s.text.slice(0, d.end), words);
        continue;
      }
      const told = put(s, here, held, was, label);
      for (const q of inner) {
        if (!told) items(q, here, held, was, label);
        // (what stands under an event only adds to it, unless it has a day of its own)
        else for (const c of kids(q, ['li'])) {
          const cs = said(c), cd = dateAt(cs.text, d || here);
          if (cd && cd.month !== undefined) put(cs, d || here, null, '', label);
        }
      }
    }
  };

  /** @param {El} e @param {Under} u */
  const table = (e, u) => {
    if (/\b(infobox|navbox|sidebar|metadata)\b/i.test(e.at['class'] || '')) return;
    const rows = [e, ...kids(e, ['thead', 'tbody', 'tfoot'])].flatMap(q => kids(q, ['tr'])).slice(0, MOST);
    // (a cell that goes over several rows or columns stands in each of its rows, once)
    /** @type {Array<Array<El | null>>} */ const grid = [];
    /** @type {Array<{ c: El, left: number } | undefined>} */ const hold = [];
    for (const r of rows) {
      /** @type {Array<El | null>} */ const line = [];
      let x = 0;
      const kept = () => {
        for (let h = hold[x]; h && h.left > 0; h = hold[++x]) { line[x] = h.c; --h.left; }
      };
      for (const c of kids(r, ['td', 'th'])) {
        kept();
        const w = Math.min(20, Number(c.at['colspan']) || 1), h = Math.min(600, Number(c.at['rowspan']) || 1);
        for (let i = 0; i < w; ++i, ++x) {
          line[x] = i ? null : c;
          hold[x] = h > 1 && !i ? { c, left: h - 1 } : undefined;
        }
      }
      kept();
      grid.push(line);
    }
    const wide = Math.max(0, ...grid.map(r => r.length));
    const head = grid.slice(0, 3).findIndex(r => r.filter(Boolean).length > 1 && r.every(c => !c ||
      c.tag === 'th'));
    const names = (grid[head] || []).map(c => c ? said(c).text : ''), body = grid.slice(head + 1);
    const cols = Array.from({ length: wide <= 9 ? wide : 0 }, (/** @type {undefined} */ _, x) => {
      const full = body.map(r => r[x]).map(c => c ? said(c).text : '').filter(Boolean), name = names[x] || '';
      return { x, name, full: full.length,
        dates: full.filter(t => { const d = dateAt(t, { ...u, year: u.year ?? 1900, from: undefined,
          to: undefined }); return d && d.end >= t.length; }).length,
        long: full.join('').length / Math.max(1, full.length),
        drop: /^(ref|source|notes?|image|picture|photo|map|citation|no\.?|#|links?|coordinates)/i.test(name) };
    });
    const dates = cols.filter(c => !c.drop && c.full && c.dates >= c.full * 0.6 &&
      (c.x < 2 || /date|year|when/i.test(c.name))).slice(0, 2);
    const rest = cols.filter(c => !c.drop && !dates.includes(c));
    const what = (/** @type {typeof cols[0]} */ c) =>
      c.long * (/event|descri|development|detail|what|achievement|discover|invention|summary/i.test(c.name) ? 2 : 1);
    const words = rest.sort((a, b) => what(b) - what(a))[0];
    if (!dates.length || !words || words.long < 24) {
      // (a table that only sets lists side by side)
      for (const r of grid) for (const c of r) if (c) for (const q of kids(c, LISTS)) items(q, u, null, '',
        '');
      return;
    }
    const name = rest.find(c => c !== words && c.x < words.x &&
      /^(name|title|event|battle|treaty|invention|mission)$/i.test(c.name));
    let under = u;
    for (const r of body) {
      const [one, ...more] = r.filter(c => c != null);
      if (one && !more.length && wide > 1) {
        under = heading(said(one).text, u) || under;
        continue;
      }
      /** @type {Front | null} */ let at = null;
      let date = '', wrong = false;
      for (const c of dates) {
        const cell = r[c.x], t = cell ? said(cell).text : '';
        if (!t) continue;
        const d = dateAt(t, at || under);
        if (d && d.end >= t.length) { at = d; date = t; }
        else if (!at) wrong = true;
      }
      const c = r[words.x];
      if (wrong || !c) continue;
      const called = name && r[name.x], label = called ? said(called).text : '';
      put(said(c), at || under, at, date, label.length < 60 ? label : '');
    }
  };

  /** @type {Array<{ level: number, name: string, u: Under }>} */ const over = [];
  for (const sec of sections(parse(html))) {
    if (sec.level > 1) {
      // (a month at the level of its year is still in that year)
      const monthly = /^(January|February|March|April|May|June|July|August|September|October|November|December|Date unknown|Unknown date)$/i.test(sec.name);
      for (let top = over.at(-1); top && (top.level > sec.level ||
        top.level === sec.level && !(monthly && top.u.year !== undefined &&
          top.u.month === undefined)); top = over.at(-1)) over.pop();
      const u = over.at(-1)?.u ?? page;
      over.push({ level: sec.level, name: sec.name, u: heading(sec.name, u) || u });
    }
    if (over.some(q => SKIP.test(q.name))) continue;
    // (before the first heading only a line that says its own date is told)
    const u = over.at(-1)?.u ?? { ...page, year: undefined };
    const walk = (/** @type {El} */ e) => {
      if (LISTS.includes(e.tag)) items(e, u, null, '', '');
      else if (e.tag === 'table') table(e, u);
      else if (e.tag === 'p') {
        // ("1851 \u2013 The town is founded." as a paragraph of its own)
        const s = said(e), d = dateAt(s.text, u);
        // (it is prose still: what it says has to be a sentence, where a line of a list need not be)
        if (d && /[:\u2013\u2014|]\s*$/.test(s.text.slice(0, d.end)) && put(s, u, null, '', '')) {
          const last = out.at(-1);
          if (last) delete last.listed;
        }
      } else if (e.tag !== 'figure') for (const k of e.kids) if (typeof k !== 'string' && !noise(k)) walk(k);
    };
    sec.els.forEach(walk);
  }
  return out;
}
