// EVENTS IN TIME AS A SPACE (docs/ZUI-SPACES.md), from the dates in an offline Wikipedia (gather.mjs). It
// is served in two ways. As a tree of the
// calendar (years, months) it is a space like any other, for the ordinary map. And it answers one question
// more, for a page whose axis is time
// (ui/atlas-time.html): what is there between two moments, by steps of one unit? A step says how many
// events are in it and of what kinds, and
// names those there is room for, so that nothing is ever a box without a name. MIT
import fs from 'node:fs';
import path from 'node:path';
import { markdown, parse } from './html.mjs';
import { readLines } from './gather.mjs';
import { ofArticle, subjectOf, SUBJECTS } from './subjects.mjs';
import { indexTree } from './tree.mjs';

/** @typedef {import('./gather.mjs').Article} Article */
/** @typedef {import('./gather.mjs').Event} Event */
/** @typedef {import('./subjects.mjs').Subject} Subject */
/** @typedef {import('./tree.mjs').Thing} Thing */

import * as W from '../../../ui/lib/atlas/when.js';

/** id: its place in time order. about: its subject. weight: how much is written about it, by which some are named before others
 * @typedef {{ id: number, from: number, to: number, kind: string, about: Subject, text: string, path: string, weight:
 * number }} Moment */
/** counts: how many of each subject. mid: when the middle one of them was, which is where most is told of
 * @typedef {{ from: number, to: number, n: number, counts: number[], mid: number, some: Moment[], rest: number }} Step */

const MOST_NAMED = 40, EACH = 14, MOST_STEPS = 400, PARTS = 16, NOW = 2030, MOST_LIST = 300;
/** where a subject is among them @type {Map<string, number>} */ const NO = new Map(SUBJECTS.map((k, i) => [k.id, i]));

/** What was gathered, without what only looks like an event: a row of a table, a play that "dies", a date
 * that is a mistake
 * @param {readonly Event[]} events @param {ReadonlyMap<string, Article>} articles @returns {Moment[]} */
export function moments(events, articles) {
  /** @type {Set<string>} */ const had = new Set();
  /** @type {Map<string, Subject | ''>} */ const of = new Map();
  /** @type {Moment[]} */ const out = [];
  for (const e of events) {
    const a = articles.get(e.path);
    if (!a || !(e.to > e.from) || e.from < -13.9e9 || e.to - e.from > 0.4 * Math.abs(e.from) + 1100 ||
      e.kind === 'earth' && e.from > -5000) continue;
    const own = a.box.some(([k]) => /^(born|died)$/i.test(k));
    const has = (/** @type {RegExp} */ rx) =>
      a.box.some(([k]) => rx.test(k)), life = has(/^born$/i);
    // (a war has a row of its dead, and a pope one of when he was chosen)
    if (e.kind === 'died' && !life && has(/^dates?$/i) || e.kind === 'happened' && life &&
      e.text === a.title) continue;
    if (e.kind === 'born' || e.kind === 'died') {
      if (/\b(fictional|is a (?:play|novel|film)|mytholog)/i.test(a.lead.slice(0, 300))) continue;
      if (!own && !/^[^(]{2,90}\((?:[^()\d]*[;,]\s*)?(?:c\.\s*|born\s*|died\s*)?(?:\w+\s+){0,2}\d/.test(
        a.lead)) continue;
    }
    const name = a.title.replace(/ \([^)]*\)$/, ''), said = e.text.startsWith(name + ': ')
      ? e.text.slice(name.length + 2) : e.text;
    // (out of prose an event is a sentence: it has words that are not names. A line of a list or a table of a
    // page that tells by the date is one by its place, however short, if it has words at all)
    if (e.listed && !/\p{L}{2}/u.test(said)) continue;
    if (e.kind === 'happened' && !e.listed && e.text !== name &&
      (said.length < 30 || (said.match(/(?:^|\s)[a-z]{2,}/g) || []).length < 4)) continue;
    const key = Math.round(e.from * 366) + '|' + said.slice(0, 60);
    if (had.has(key)) continue;
    had.add(key);
    const whole = e.text === name || e.kind === 'earth' ? 3 : e.kind === 'happened' ? 0.5 : 1, list = /^(List|Lists|Timeline|Index|Outline) of/.test(a.title) ? 0.1 : 1;
    if (!of.has(e.path)) of.set(e.path, ofArticle(a));
    out.push({ id: 0, from: e.from, to: e.to, kind: e.kind, about: subjectOf(e, of.get(e.path) || ''), text: e.text, path: e.path,
      weight: Math.round(a.words * whole * list) });
  }
  out.sort((x, y) => x.from - y.from || y.to - x.to || y.weight - x.weight);
  out.forEach((m, i) => { m.id = i; });
  return out;
}

/** The answers for an axis @param {Moment[]} all in time order */
export function stepsOf(all) {
  const from = Float64Array.from(all, m => m.from);
  /** the first at or after a moment @param {number} t */
  const first = t => {
    let a = 0, b = from.length;
    while (a < b) {
      const mid = (a + b) >> 1;
      if (/** @type {number} */ (from[mid]) < t) a = mid + 1;
      else b = mid;
    }
    return a;
  };
  const longest = all.reduce((x, m) => m.from > -5000 ? Math.max(x, m.to - m.from) : x, 0);
  /** @param {{ unit: string, from: number, to: number, like?: string }} q @returns {{ unit: string, steps:
   * Step[], loose: Moment[] } | null} */
  const steps = q => {
    const u = W.unit(q.unit);
    if (!u || !u.bin || !(q.to > q.from)) return null;
    /** @type {Step[]} */ const out = [];
    let i = first(W.floor(q.from, u) < q.from ? W.next(W.floor(q.from, u), u) : q.from);
    const end = first(q.to);
    for (let m0 = all[i]; m0 && i < end; m0 = all[i]) {
      const at = W.floor(m0.from + 1e-9 * Math.min(1, u.years), u), next = W.next(at, u);
      /** @type {Step} */
      const s = { from: at, to: next, n: 0, counts: SUBJECTS.map(() => 0), mid: 0, some: [], rest: 0 };
      // (a step is wider than it is said to be in a leap year, and a month has 31 days)
      const least = u.edges ? next - at : u.years * 1.03;
      /** @type {Moment[]} */ const l = [];
      const start = i;
      for (let m = all[i]; m && m.from < next - 1e-9 * Math.min(1, u.years); m = all[++i]) {
        if (m.to - m.from > least || q.like && m.about !== q.like) continue;
        const no = NO.get(m.about) ?? 0;
        ++s.n;
        s.counts[no] = (s.counts[no] ?? 0) + 1;
        l.push(m);
      }
      if (i === start) ++i;
      const middle = l[l.length >> 1];
      if (!middle) continue;
      // (when there are few, all are sent; those that come second from an article keep their place after
      // the others)
      // (of each subject some, or the one that most is written about would leave the others' columns bare)
      const begin = q.like ? named(l, MOST_NAMED) : SUBJECTS.flatMap(k => named(l.filter(m => m.about === k.id), EACH));
      const at1 = new Map(begin.map(m => [m.id, m]));
      s.some = l.length <= MOST_NAMED ? l.map(m => at1.get(m.id) || { ...m, weight: 0 }) : begin.sort((a, b) => a.id - b.id);
      s.mid = middle.from;
      s.rest = l.length - s.some.length;
      out.push(s);
      if (out.length >= MOST_STEPS) break;
    }
    return { unit: u.id, steps: out, loose: [] };
  };
  /** Those to be named first, from all through the step and not only from its busiest years: it is cut in
   * parts, and the most written about of each
   * is named before the second of any. The parts are even as seen from now, so that in five billion years
   * the Sun has a place beside the wars.
   * Each article once, in time order; the weight becomes the place in the queue @param {Moment[]} l @param {number} most */
  const named = (l, most) => {
    const [head] = l, tail = l.at(-1);
    if (!head || !tail) return [];
    const old = (/** @type {Moment} */ m) => Math.log(Math.max(1, NOW - m.from)), a = old(head),
      long = Math.max(1e-9, a - old(tail));
    /** @type {Moment[][]} */ const parts = Array.from({ length: PARTS }, () => []);
    for (const m of l) parts[Math.min(PARTS - 1, Math.max(0, Math.floor((a - old(m)) / long * PARTS)))]?.push(
      m);
    for (const p of parts) p.sort((x, y) => y.weight - x.weight);
    /** @type {Set<string>} */ const of = new Set();
    /** @type {Moment[]} */ const out = [];
    for (let left = true; left && out.length < most;) {
      left = false;
      // (the best of the round first, so that a box with room for three has the three that most is written
      // about)
      const round = parts.flatMap(p => { while (p[0] && of.has(p[0].path)) p.shift();
        const m = p.shift(); return m ? [m] : []; }).sort((x, y) => y.weight - x.weight);
      for (const m of round) if (!of.has(m.path) && out.length < most) {
        of.add(m.path);
        out.push({ ...m, weight: 1e6 - out.length });
        left = true;
      }
    }
    return out.sort((x, y) => x.id - y.id);
  };
  /** What is only known to within more than a step, and could be anywhere here: "some time in 1789" @param
   * {{ at: number, unit: string, like?: string }} q */
  const loose = q => {
    const u = W.unit(q.unit);
    if (!u) return null;
    /** @type {Map<string, { from: number, to: number, n: number, some: Moment[] }>} */ const by = new Map();
    for (let i = first(q.at - longest - 1); i < all.length; ++i) {
      const m = /** @type {Moment} */ (all[i]);
      if (m.from > q.at) break;
      if (m.to <= q.at || m.to - m.from <= u.years * 1.03 || q.like && m.about !== q.like) continue;
      const k = m.from + '|' + m.to, g = by.get(k);
      if (g) g.some.push(m);
      else by.set(k, { from: m.from, to: m.to, n: 0, some: [m] });
    }
    return [...by.values()].sort((a, b) => a.to - a.from - (b.to - b.from))
      .map(g => ({ ...g, n: g.some.length, some: g.some.length > MOST_NAMED ? named(g.some, MOST_NAMED) : g.some }));
  };
  /** the next event, or the one before. within: whose time is known at least so well, in years
   * @param {{ at: number, back?: boolean, like?: string, within?: number }} q @returns
   * {Moment | null} */
  const near = q => {
    let i = q.back ? first(q.at) - 1 : first(q.at), m = all[i];
    while (m && (q.like && m.about !== q.like || q.within && m.to - m.from > q.within)) m = all[i += q.back ? -1 : 1];
    return m || null;
  };
  return { steps, loose, near };
}

/** @param {{ from: string, zim: { article: (name: string) => { title: string, path: string, html: string }
 * | null } }} o */
export function time(o) {
  const about = /** @type {import('./gather.mjs').About} */ (
      JSON.parse(fs.readFileSync(path.join(o.from, 'about.json'), 'utf8'))),
    articles = new Map(readLines(o.from, 'articles.jsonl').map(a => [a.path, a]));
  const all = moments(readLines(o.from, 'events.jsonl'), articles), ask = stepsOf(all),
    credit = `Text from Wikipedia, CC BY-SA 4.0. ${about.name}, ${about.date}`;
  const idOf = (/** @type {Moment} */ m) => `f:when/${String(m.id).padStart(6, '0')}.md`,
    momentOf = (/** @type {string} */ id) => all[Number(/^f:when\/(\d+)\.md$/.exec(id)?.[1])] || null;

  // ---- the tree of the calendar: whole things only, so what is known to a year is beside the months and
  // not in one of them
  const LADDER = ['5000000000', '1000000000', '100000000', '10000000', '1000000', '1000', '100', '10', '1',
    'm', 'd'].flatMap(id => W.unit(id) ?? []), FEW = 24;
  /** @param {Moment[]} l @param {number} deep @param {string} of the name of what holds them @returns
   * {Thing[]} */
  const inside = (l, deep, of) => {
    const u = LADDER[deep];
    if (l.length <= FEW || !u) return l.map(leaf);
    /** @type {Map<number, Moment[]>} */ const by = new Map();
    /** @type {Moment[]} */ const wide = [];
    for (const m of l) {
      if (m.to - m.from > u.years * 1.03) {
        wide.push(m);
        continue;
      }
      const at = W.floor(m.from + 1e-9, u), g = by.get(at);
      if (g) g.push(m);
      else by.set(at, [m]);
    }
    if (by.size === 1 && !wide.length) return inside(l, deep + 1, of);
    const [first] = wide;
    /** @type {Array<Thing & { at: number }>} */
    const out = !first || wide.length < 3 ? wide.map(m => ({ ...leaf(m), at: m.from }))
      : [{ id: `t:some/${u.id}/${first.id}`, name: 'Some time in ' + of, kind: 'span', like: most(wide),
        note: `${wide.length.toLocaleString('en')} events whose date is known no closer`, ordered: true,
        kids: wide.map(leaf), at: -Infinity }];
    for (const [at, g] of by) {
      const [one, ...more] = g;
      if (one && !more.length) out.push({ ...leaf(one), at });
      else out.push({ id: `t:${u.id}/${at}`, name: W.span(at, W.next(at, u)), kind: 'span', like: most(g),
        note: `${g.length.toLocaleString('en')} events`, ordered: true, when: [at, W.next(at, u)],
        kids: inside(g, deep + 1, W.span(at, W.next(at, u))), at });
    }
    return out.sort((a, b) => a.at - b.at);
  };
  const most = (/** @type {Moment[]} */ g) => {
    const n = SUBJECTS.map(() => 0);
    for (const m of g) {
      const no = NO.get(m.about) ?? 0;
      n[no] = (n[no] ?? 0) + 1;
    }
    return /** @type {typeof SUBJECTS[number]} */ (SUBJECTS[n.indexOf(Math.max(...n))]).id;
  };
  const leaf = (/** @type {Moment} */ m) =>
    /** @type {Thing} */ (
    { id: idOf(m), name: m.text.length > 90 ? m.text.slice(0, 88).replace(/\s+\S*$/, '') + '\u2026' : m.text,
    kind: 'event', like: m.about, size: 1, words: true, note: W.said(m.from, m.to), when: [m.from, m.to] });
  /** the ages a person looks for first, each with what is in it */
  const AGES = /** @type {Array<[string, number, number]>} */ (
    [['Before people', -14e9, -3e6], ['Before writing', -3e6, -2999], ['The first cities', -2999, -499],
    ['Antiquity', -499, 500], ['Middle Ages', 500, 1500], ['1500 to 1799', 1500, 1800],
    ['19th century', 1800, 1900], ['1900 to 1949', 1900, 1950], ['1950 to now', 1950, 2100]]);
  const things = () => AGES.map(([name, a, b]) => {
    const l = all.filter(m => m.from >= a && m.from < b);
    return { id: 'age:' + name, name, kind: 'age', like: most(l),
      note: `${l.length.toLocaleString('en')} events, ${W.span(a, Math.min(b, 2027))}`, ordered: true,
      when: /** @type {[number, number]} */ ([a, b]), kids: inside(l, a < -5000 ? 0 : 6, name) };
  }).filter(t => t.kids.length);

  const index = indexTree({
    title: 'Events in time', note: `${all.length.toLocaleString('en')} events`, unit: 'events', credit,
      likes: SUBJECTS.map(k => ({ id: k.id, name: k.name, color: k.color })), things: things(), ordered: true,
    read(id) {
      const m = momentOf(id), a = m && o.zim.article(m.path);
      if (!m || !a) return null;
      const whole = markdown(parse(a.html)).replace(/^# .*\n+/, '');
      return { text: `# ${m.text.replace(/([*_[\]])/g, '\\$1')}\n\n**${W.said(m.from, m.to)}**\n\nFrom the Wikipedia article \u201c${a.title}\u201d, ${about.date}. Its authors are in the history of that article. CC BY-SA 4.0.\n\n---\n\n## ${a.title}\n\n${whole}`, end: 'md' };
    },
  });
  const send = (/** @type {Moment} */ m) =>
    ({ id: idOf(m), from: m.from, to: m.to, about: m.about, text: m.text, title: m.path.replace(/_/g, ' '),
    weight: m.weight });
  /** what the page asks: /time/about, /time/steps?unit=&from=&to=&like=, /time/loose?unit=&at=,
   * /time/near?at=&back=1, /time/find?q=, /time/event?id=
   * @param {string} what @param {URLSearchParams} q */
  const answer = (what, q) => {
    const like = NO.has(q.get('like') || '') ? q.get('like') || '' : '',
      num = (/** @type {string} */ k) => { const v = q.get(k);
      return v == null || v === '' ? NaN : Number(v); };
    const [begin] = all, last = all.at(-1);
    if (what === 'about') return begin && last && { title: 'Events in time', n: all.length, credit, from: begin.from,
      to: last.to,
      subjects: SUBJECTS.map(k => ({ ...k, n: all.filter(m => m.about === k.id).length })) };
    if (what === 'steps') {
      const s = ask.steps({ unit: q.get('unit') || '', from: num('from'), to: num('to'), like });
      return s && { unit: s.unit, steps: s.steps.map(x => ({ ...x, some: x.some.map(send) })) };
    }
    if (what === 'loose') {
      const l = Number.isFinite(num('at')) ? ask.loose({ at: num('at'), unit: q.get('unit') || '', like })
        : null;
      return l && { loose: l.map(x => ({ ...x, some: x.some.map(send) })) };
    }
    if (what === 'near') {
      const m = Number.isFinite(num('at')) ? ask.near({ at: num('at'), back: q.get('back') === '1', like, within: num('within') || 0 })
        : null;
      return m ? send(m) : { id: '' };
    }
    if (what === 'event') { const m = momentOf(q.get('id') || ''); return m && send(m); }
    if (what === 'find') {
      const words = (q.get('q') || '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
      if (!words.length) return { hits: [], n: 0 };
      const hits = all.filter(m => { const s = (m.text + ' ' + m.path).toLowerCase();
        return words.every(w => s.includes(w)); });
      return { n: hits.length, hits: hits.sort((a, b) => b.weight - a.weight).slice(0, MOST_LIST)
        .sort((a, b) => a.id - b.id).map(send) };
    }
    return null;
  };
  return Object.assign(index, { page: '/atlas-time.html', routes: { '/time/': answer }, moments: all });
}
