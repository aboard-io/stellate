// WHAT TWO SPACES NEED OF AN OFFLINE WIKIPEDIA, gathered once (docs/ZUI-SPACES.md):
//   node tools/atlas/spaces/gather.mjs --zim <file.zim> --out <a folder that is not in the repository>
// It reads every article one time and writes what the religions and the timeline are made of: for an
// article its first paragraph, how long it is,
// what it links to at its start, and the rows of its box that are dates; for a date, what happened, in the
// article's own words. Each keeps the
// title it came from. The articles themselves stay in the ZIM file and are read from it when one is opened.
// MIT
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import threads, { isMainThread, parentPort, Worker } from 'node:worker_threads';
import os from 'node:os';
import { clockIn, dateIn } from './dates.mjs';
import { chronological, history } from './history.mjs';
import { all, decode, parse, text, titleOf } from './html.mjs';
import { openZim, sentTo } from './zim.mjs';

/** @typedef {{ title: string, path: string, words: number, lead: string, links: string[], box:
 * Array<[string, string]> }} Article */
/** @typedef {import('./html.mjs').El} El */
/** kind: born, died, happened, made, founded or earth. text: in the words of the article it is from. links:
 * the articles that the words of a line of a list or a table lead to.
 * listed: it is such a line, on a page that tells by the date
 * @typedef {{ from: number, to: number, kind: string, text: string, path: string, links?: string[], listed?: boolean }} Event */
/** what a ZIM file says of itself, and how many articles were taken from it
 * @typedef {{ name: string, title: string, date: string, flavour: string, source: string, articles: number }} About */
/** what one of the readers has of its share. sent: the pages that only lead to another, with where
 * @typedef {{ articles: Article[], events: Event[], sent: Array<[string, string]> }} Share */

const LEAD = 700, LINKS = 60, MOST_TOLD = 16, LONGEST = 220;
/** the rows of an article's box that are a date, and what kind of thing happened then @type {Array<[RegExp,
 * string, string]>} */
const ROWS = [
  [/^born$/i, 'born', '% is born'],
  [/^died$/i, 'died', '% dies'],
  [/^dates?$/i, 'happened', '%'],
  [/^(launch date|landing date|date of (?:impact|event|attack))$/i, 'happened', '%: $'],
  [/^(released|release dates?|published|publication date|premiered|original release|original run|first (?:appearance|publication)|premiere(?: date)?|year|first published)$/i, 'made', '%'],
  [/^(founded|established|formation|incorporated|opened|opening|inaugurated|completed|consecrated|foundation|first flight|introduced)$/i, 'founded', '%: $'],
];
const PRONOUN = /^(he|she|it|they|his|her|its|their|the (?:album|film|band|song|company|team|game|series|show|book|city|group|club|episode|single|company|couple|event))\b/i;

/** @param {{ title: string, path: string, html: string }} a @returns {{ article: Article, events: Event[]
 * }} */
export function take(a) {
  const cut = a.html.search(/<h2[\s>]/i), top = parse(cut < 0 ? a.html : a.html.slice(0, cut) + '</body>');
  /** @type {Array<[string, string]>} */ const box = [];
  const [facts] = all(top, e => e.tag === 'table' && /\binfobox\b/i.test(e.at['class'] || ''));
  for (const r of facts ? all(facts, e => e.tag === 'tr') : []) {
    const cells = r.kids.filter(c => typeof c !== 'string' && (c.tag === 'th' || c.tag === 'td')),
      [k, v] = cells;
    if (cells.length === 2 && k && v) box.push([text(k).slice(0, 60), text(v).slice(0, 200)]);
  }
  const inBox = (/** @type {El} */ e) => {
    /** @type {El | null} */ let q = e;
    for (; q; q = q.up) if (q.tag === 'table' || q.tag === 'figure') return true;
    return false;
  };
  const paras = all(top, e => e.tag === 'p' && !inBox(e)), first = paras.findIndex(p => text(p).length > 40),
    said = paras[first], lead = said ? text(said) : '';
  const links = [...new Set(paras.slice(Math.max(0, first))
    .flatMap(p => all(p, e => e.tag === 'a').map(titleOf).filter(Boolean)))].slice(0, LINKS);
  const plain = a.html.replace(/<(script|style|sup)\b[\s\S]*?<\/\1>/gi, ' ');
  const words = (plain.replace(/<[^>]+>/g, ' ').match(/[\p{L}\p{N}]+/gu) || []).length;
  const article = { title: a.title, path: a.path, words, lead: lead.slice(0, LEAD), links,
    box: box.filter(([k]) => ROWS.some(([rx]) => rx.test(k)) ||
    /found|origin|region|members|scripture|language/i.test(k)).slice(0, 14) };
  return { article, events: dated(a, box, lead, plain) };
}

/** @param {{ title: string, path: string, html: string }} a @param {Array<[string, string]>} box @param {string} lead
 * @param {string} html @returns {Event[]} */
function dated(a, box, lead, html) {
  const name = a.title.replace(/ \([^)]*\)$/, '');
  /** @type {Event[]} */ const out = [];
  /** @type {Set<string>} */ const had = new Set();
  const add = (/** @type {{ from: number, to: number } | null} */ d, /** @type {string} */ kind,
    /** @type {string} */ said, /** @type {string} */ words, /** @type {string[]} */ links = [],
    listed = false) => {
    // (the farther back, the less closely anything is known)
    if (!d || d.from > 2027 || d.to - d.from > Math.max(1001, -d.from / 4) && d.from > -1e5) return;
    const min = d.to - d.from < 1.5 / 365 ? clockIn(words) : null, at = min == null ? d
      : { from: d.from + min / 527040, to: d.from + (min + 1) / 527040 };
    const key = kind + at.from.toFixed(5) + said.slice(0, 40);
    if (had.has(key)) return;
    had.add(key);
    out.push({ from: at.from, to: at.to, kind, text: said, path: a.path, ...links.length && { links },
      ...listed && { listed } });
  };
  for (const [k, v] of box) {
    const row = ROWS.find(([rx]) => rx.test(k));
    if (row) add(dateIn(v), row[1], row[2].replace('%', name).replace('$', k.toLowerCase()), v);
    if (/^(temporal range|fossil range|age|time span|formation age)/i.test(k)) add(dateIn(v) ||
      dateIn(v.replace(/((?:b|m)illion)\s+years(?!\s+ago)/, '$1 years ago')), 'earth', name, v);
  }
  // a life that has no box: "(12 May 1820 – 13 August 1910)", "(born 12 May 1947)"
  if (!out.some(e => e.kind === 'born' || e.kind === 'died')) {
    const p = /\(([^()]*\d{3,4}[^()]*)\)/.exec(lead.slice(0, 260)),
      within = p?.[1] ?? '', two = /^(.*?\d{3,4}(?:\s*BC)?)\s*[\u2013\u2014-]\s*(.*?\d{3,4}.*)$/.exec(within);
    const life = /\b(was|is) (an?|the) [^.]{0,120}\b(\w+(?:er|or|ist|ian|man|woman|king|queen|poet|monk|saint|emperor|general|pope|artist|actress|player|leader|philosopher|priest))\b/.test(lead);
    if (two && life) {
      const [, from = '', to = ''] = two;
      add(dateIn(from), 'born', name + ' is born', '');
      add(dateIn(to), 'died', name + ' dies', '');
    } else if (life && /\bborn\b/.test(within)) add(dateIn(within), 'born', name + ' is born', '');
  }
  const range = /\b(?:lived|existed|began|started|lasted|extinct|dating|formed|appeared|originated|diverged|ranges?)\b[^.]{0,90}?((?:between\s+)?\d[\d.,]*(?:\s*(?:[\u2013\u2014-]|to|and)\s*[\d.,]+)?\s*(?:(?:million|billion|thousand)\s+)?years\s+ago)/i.exec(lead),
    since = range?.[1] ? dateIn(range[1]) : null;
  if (since) add(since, since.from < -1e5 ? 'earth' : 'happened', name, '');
  // a page that tells by the date: every line of its lists and tables (history.mjs), and then its sentences
  const listed = chronological(a.title);
  if (listed) for (const l of history(a.title, a.html)) add(l, l.from < -1e5 ? 'earth' : 'happened', l.text, l.date, l.links, l.listed);
  // what the article tells with its day: a sentence that begins with one, or a line of a list that does
  let told = 0;
  for (const [, tag, inner = ''] of html.matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    if (told >= MOST_TOLD) break;
    if (!/\d{3}/.test(inner) || listed && tag === 'li') continue;
    const s = decode(inner.replace(/<[^>]+>/g, '')).replace(/\[[^\]]{1,20}\]/g, '').replace(/\s+/g, ' ')
      .trim();
    if (tag === 'li') {
      const [, day = '', what = ''] =
        /^((?:c\.\s*)?[^:\u2013\u2014-]{3,40}?)\s*[:\u2013\u2014-]\s+(.{12,})$/.exec(s) || [], d = dateIn(day);
      if (d && d.length >= day.length - 6) {
        add(d, d.from < -1e5 ? 'earth' : 'happened', tell(name, what), day);
        ++told;
      }
      continue;
    }
    for (const [, clock = '', day = '', what = ''] of s.matchAll(
      /(?:^|[.!?]["\u201d]?\s)(?:At (?:about |approximately |around )?(\d{1,2}:\d{2}[^,]{0,12}?),? )?(?:[Oo]n|[Ii]n|About|Around|Some|By) ((?:the |early |late |mid-)*(?:(?:about |around |approximately )?\d{1,3},(?=\d{3} ))?[^,.]{3,24}(?:\.\d+[^,.]{0,20})?(?:,\s*\d{3,4})?),?\s([^.]{24,}?(?:\.(?!\s[A-Z])[^.]*?)*\.)(?=\s|$)/g)) {
      const d = dateIn(day);
      // (of our own time only days and months: of older times, what is known)
      const vague = d && d.to - d.from > 0.09;
      if (!d || d.at > 10 || vague && d.from > 1800 || vague &&
        !/^[\s,a-z-]*$/.test(day.slice(0, d.at) + day.slice(d.at + d.length))) continue;
      add(d, d.from < -1e5 ? 'earth' : 'happened', tell(name, what),
        clock + ' ' + (/\bat (\d{1,2}:\d{2}[^,.]{0,8})/.exec(what)?.[1] ?? ''));
      if (++told >= MOST_TOLD) break;
    }
  }
  return out;
}

/** a sentence that can stand alone: with the name of what it is about, when it does not say it itself
 * @param {string} name @param {string} s */
function tell(name, s) {
  s = s.trim();
  if (s.length > LONGEST) s = s.slice(0, LONGEST).replace(/\s+\S*$/, '') + '\u2026';
  const key = name.split(' ').pop() || name, said = s.includes(key) && !PRONOUN.test(s) ? s
    : `${name}: ${s}`;
  return said.charAt(0).toUpperCase() + said.slice(1);
}

/** a share of the articles, by their place in the file @param {string} file @param {number} part @param
 * {number} parts @returns {Share} */
function share(file, part, parts) {
  const zim = openZim(file);
  /** @type {Article[]} */ const articles = [];
  /** @type {Event[]} */ const events = [];
  /** @type {Array<[string, string]>} */ const sent = [];
  let i = 0;
  for (const a of zim.articles(part, parts)) {
    const html = a.html(), on = sentTo(html);
    if (on) sent.push([a.path, on]);
    else {
      const r = take({ title: a.title, path: a.path, html });
      articles.push(r.article);
      events.push(...r.events);
    }
    if (parentPort && ++i % 1000 === 0) parentPort.postMessage({ done: 1000 });
  }
  return { articles, events, sent };
}

/** @param {string} file @param {string} out */
export async function gather(file, out) {
  const t0 = performance.now(), parts = Math.max(1, Math.min(10, os.availableParallelism() - 2));
  /** @param {number} part @returns {Promise<Share>} */
  const runPart = part => new Promise((done, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { file, part, parts } });
    w.on('message', (/** @type {Share | { done: number }} */ m) => { if ('articles' in m) done(m); });
    w.on('error', fail);
  });
  const got = await Promise.all(Array.from({ length: parts }, (_, part) => runPart(part)));
  const zim = openZim(file), names = zim.names();
  for (const g of got) for (const [from, to] of g.sent) names.set(from, names.get(to.replace(/ /g, '_')) ||
    '');
  const leads = (/** @type {string} */ t) => { const p = names.get(t.replace(/ /g, '_')) || '';
    return names.get(p) || p; };
  const articles = got.flatMap(g => g.articles)
    .map(a => ({ ...a, links: [...new Set(a.links.map(leads).filter(p => p && p !== a.path))] }))
    .sort((a, b) => a.path < b.path ? -1 : 1);
  const events = got.flatMap(g => g.events)
    .map(e => e.links ? { ...e, links: [...new Set(e.links.map(leads).filter(Boolean))] } : e)
    .sort((a, b) => a.from - b.from || b.to - a.to || (a.path < b.path ? -1 : 1));
  /** @type {About} */ const about = { name: zim.about('Name'), title: zim.about('Title'), date: zim.about('Date'),
    flavour: zim.about('Flavour'), source: zim.about('Source'), articles: articles.length };
  fs.mkdirSync(out, { recursive: true });
  const lines = (/** @type {string} */ n, /** @type {readonly unknown[]} */ l) => fs.writeFileSync(path.join(out, n),
    l.map(q => JSON.stringify(q)).join('\n') + '\n');
  lines('articles.jsonl', articles);
  lines('events.jsonl', events);
  // (the names that lead to an article, so that a link in one can be followed without looking in the file)
  fs.writeFileSync(path.join(out, 'names.json'),
    JSON.stringify([...names].filter(([k, v]) => v && k !== v)));
  fs.writeFileSync(path.join(out, 'about.json'), JSON.stringify(about));
  return { ...about, events: events.length, ms: Math.round(performance.now() - t0) };
}

/** What was gathered, as it was written @template {'articles.jsonl' | 'events.jsonl'} N @param {string} dir @param {N} name
 * @returns {Array<N extends 'articles.jsonl' ? Article : Event>} */
export const readLines = (dir, name) => fs.readFileSync(path.join(dir, name), 'utf8').split('\n')
  .filter(Boolean).map(l => JSON.parse(l));

/** a reader's own share, as gather hands it over @type {{ file: string, part: number, parts: number } | null} */
const mine = threads.workerData;
if (!isMainThread && mine && parentPort) parentPort.postMessage(share(mine.file, mine.part, mine.parts));
else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (/** @type {string} */ k) => process.argv[process.argv.indexOf('--' + k) + 1],
    zim = process.argv.includes('--zim') && arg('zim'), out = process.argv.includes('--out') && arg('out');
  if (!zim || !out) {
    console.log('node tools/atlas/spaces/gather.mjs --zim <file.zim> --out <folder>');
    process.exit(2);
  }
  console.log(await gather(zim, out));
}
