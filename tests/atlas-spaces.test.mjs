// THE SPACES THAT ARE NOT THIS REPOSITORY (docs/ZUI-SPACES.md), on small made-up things: a plain clone, a
// tree, an offline wiki of a few articles,
// and events in time. Nothing here is downloaded. MIT
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { buildIndex, folderGroups, plainRole } from '../tools/atlas/index.mjs';
import { clockIn, dateIn } from '../tools/atlas/spaces/dates.mjs';
import { gather, take } from '../tools/atlas/spaces/gather.mjs';
import { markdown, parse, text } from '../tools/atlas/spaces/html.mjs';
import { listed, religions } from '../tools/atlas/spaces/religions.mjs';
import { serveSpace } from '../tools/atlas/spaces/serve.mjs';
import { SUBJECTS, ofArticle, subjectOf } from '../tools/atlas/spaces/subjects.mjs';
import { moments, stepsOf, time } from '../tools/atlas/spaces/time.mjs';
import { indexTree } from '../tools/atlas/spaces/tree.mjs';
import { openZim } from '../tools/atlas/spaces/zim.mjs';
import { LEADS, PAGES, writeZim } from './atlas/made-wiki.mjs';

/** @typedef {import('../ui/lib/atlas/time.js').Ask} Ask @typedef {import('../ui/lib/atlas/time.js').Step} Step */
/** what a view may ask with @typedef {Record<string, string | number>} Asked */
/** @typedef {import('../tools/atlas/spaces/gather.mjs').Article} Article */
/** an event, and a step, as they are gathered @typedef {import('../tools/atlas/spaces/time.mjs').Moment} Gathered @typedef {import('../tools/atlas/spaces/time.mjs').Step} GatheredStep */

const need = createRequire(import.meta.url), /** @type {typeof import('../ui/lib/atlas/when.js')} */ W = need('../ui/lib/atlas/when.js'),
  /** @type {typeof import('../ui/lib/atlas/time.js')} */ T = need('../ui/lib/atlas/time.js');
/** an event as it is sent to a view: there its id is a string, and it has a title @param {Gathered} m */
const sent = m => ({ ...m, id: String(m.id), title: m.path });
/** steps as they are gathered, for the view @param {GatheredStep[]} l @returns {Step[]} */
const drawn = l => l.map(s => ({ ...s, some: s.some.map(sent) }));
/** the answers to a view, with no server between. events: those that it may ask for by id @param {ReturnType<typeof stepsOf>} has @param {Gathered[]} [events] @returns {Ask} */
function asked(has, events = []) {
  /** @overload @param {'steps'} what @param {Asked} q @returns {Promise<{ steps: Step[] } | null>} */
  /** @overload @param {'near' | 'event'} what @param {Asked} q @returns {Promise<ReturnType<typeof sent> | null>} */
  /** @param {string} what @param {Asked} q @returns {Promise<{ steps: Step[] } | ReturnType<typeof sent> | null>} */
  async function ask(what, q) {
    const like = String(q['like'] ?? '');
    if (what === 'steps') {
      const s = has.steps({ unit: String(q['unit']), from: Number(q['from']), to: Number(q['to']), like });
      return s && { steps: drawn(s.steps) };
    }
    const m = what === 'event' ? events[Number(q['id'])] : has.near({ at: Number(q['at']), back: !!q['back'], like, within: Number(q['within'] ?? 0) });
    return m ? sent(m) : null;
  }
  return ask;
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-spaces-')),
  near = (/** @type {number} */ a, /** @type {number} */ b, d = 1e-6) => Math.abs(a - b) < d;
/** the lines of a text @param {Pick<import('../tools/atlas/index.mjs').Index, 'readContent'>} space @param {string} id */
const linesOf = async (space, id) => { const c = await space.readContent(id); return c && 'lines' in c ? c.lines : undefined; };
let n = 0;
const ok = (/** @type {unknown} */ v, /** @type {string} */ m) => { ++n; assert.ok(v, m); };
const eq = (/** @type {unknown} */ a, /** @type {unknown} */ b, /** @type {string} */ m) => { ++n;
  assert.deepEqual(a, b, m); };

try {
  // ---- a repository that has no list of products
  const repo = path.join(dir, 'plain'), put = (/** @type {string} */ f, /** @type {string} */ s) =>
    { fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true });
    fs.writeFileSync(path.join(repo, f), s); };
  put('README.md', '# Plain\n\nWords.\n');
  put('server/main.go',
    '// Copyright\npackage main\n\nfunc Serve() {\n\tprintln("x")\n}\n\ntype Pod struct {\n\tName string\n}\n');
  put('server/main_test.go', 'package main\n\nfunc TestServe() {}\n');
  put('server/config.yaml', 'a: 1\n');
  put('vendor/other/lib.go', 'package other\n\nfunc Lib() {}\n');
  put('docs/guide.md', '# Guide\n');
  const git = (/** @type {string[]} */ ...a) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.test', ...a], { cwd: repo });
  git('init', '-q');
  git('add', '-A');
  git('commit', '-qm', 'one');
  const ix = buildIndex(repo), top = ix.nodes.get(ix.rootId);
  assert(top);
  eq(top.name, 'plain', 'a repository is called by its folder');
  eq(top.children.map(c => c.name).sort(), ['Top files', 'docs', 'server', 'vendor'],
    'its first level is its folders');
  eq([plainRole('a/b.go'), plainRole('a/b_test.go'), plainRole('vendor/a/b.go'), plainRole('a.yaml'),
    plainRole('docs/a.md')].map(r => r.id), ['code', 'tests', 'vendor', 'data', 'docs'],
    'kinds are told from paths');
  ok(ix.search('Pod', 5).some(h => h.name === 'Pod'), 'a type of a Go file is found');
  ok(!fs.existsSync(path.join(repo, '.atlas')), 'nothing is written into it');
  const many = [...Array(900).keys()].map(i => `src/k${i % 9}/f${i}.go`).concat(['a/x.go', 'b/y.go']),
    groups = [...new Set(folderGroups(many).values())];
  ok(groups.length <= 24 && groups.length >= 9,
    'a folder with nearly all of it is opened: ' + groups.length);

  // ---- any tree
  const tree = indexTree({
    title: 'Fruit', unit: 'grams', credit: 'Made up',
      likes: [{ id: 'a', name: 'A', color: '#111111' }, { id: 'b', name: 'B', color: '#222222' }],
      ordered: true,
    things: [{ id: 't:z', name: 'Zest', kind: 'group', like: 'a', ordered: true,
      kids: [{ id: 'f:2.md', name: 'Two', kind: 'x', like: 'b', size: 5, words: true },
      { id: 'f:1.md', name: 'One', kind: 'x', like: 'a', size: 3, when: [1, 2] }] },
      { id: 't:a', name: 'Apple', kind: 'x', like: 'a', size: 9 }],
    joins: [{ from: 'f:1.md', to: 't:a', kind: 'mentions' },
      { from: 'f:1.md', to: 'nowhere', kind: 'mentions' }], read: id => ({ text: '# ' + id }),
  });
  const first = tree.chunk('system');
  assert(first);
  eq(first.names, ['Fruit', 'Zest', 'Two', 'One', 'Apple'],
    'what has an order keeps it, and a few things are open at once');
  eq(tree.nodes.get('system')?.size, 17, 'sizes add up');
  ok(first.when && first.when[6] === 1 && first.when[7] === 2 && first.when[0] === null,
    'what has a time has it in its chunk');
  for (const v of ['system~tall', 'system~kind', 'system~kind~tall']) {
    const c = tree.chunk(v);
    assert(c);
    ok(c.names.length === 5, v + ' has everything the first level has');
    c.ids.forEach((id, i) =>
      { if (i && Number(c.more[i]) & 1) ok(tree.chunk(id), id + ' can be opened from ' + v); });
  }
  eq(tree.links.count, 1, 'a connection to nothing is left out');
  eq(await linesOf(tree, 'f:2.md'), ['# f:2.md'], 'its words are read when they are asked for');

  // ---- an article's HTML
  const html = '<body><p>A <b>bold</b> <a href="./Other_Page#x">link</a>, <a href="https://x.test">out</a>.<sup class="reference">[1]</sup></p><table class="infobox"><tr><th>Type</th><td><ul><li>One</li><li><i>Two</i></li></ul></td></tr></table><h2>Next</h2><ul><li>a<ul><li>b</li></ul></li></ul><script>bad()</script></body>';
  eq(markdown(parse(html), t => t === 'Other Page' ? 'Other_Page.md' : ''),
    'A **bold** [link](Other_Page.md), out.\n\n|  |  |\n| --- | --- |\n| Type | One, Two |\n\n## Next\n\n- a\n  - b', 'an article as Markdown: facts after its first words, links only to what is there');
  ok(!text(parse(html)).includes('bad'), 'no script is read');

  // ---- dates as they are written
  const d = (/** @type {string} */ s) => { const q = dateIn(s); return q && W.said(q.from, q.to); };
  eq(['18 June 1815', 'July 16, 1969, 13:32 UTC', 'c. 1750 \u2013 c. 1050 BC', '15 March 44 BC',
    '8th century BC', '1790s', 'about 66 million years ago', '66.0\u201323.03 Ma', 'AD 79',
    'May 1977'].map(d),
    ['18 June 1815', '16 July 1969', '1,750 BC', '15 March 44 BC', '800 to 701 BC', '1790 to 1799',
      '66 million years ago', '66 million years ago', 'AD 79', 'May 1977'], 'dates');
  eq(['$13 billion in 2 parts', '2,500 men', 'on 21 July 20', '1850 km'].map(d), [null, null, null, null],
    'what is no date');
  eq(['12,000 years ago', 'around 45,000\u201343,000 years ago', '40 ka', '300 thousand years ago', 'between 45,000 and 43,000 years ago',
    '9500 BP', 'between 1914 and 1918', 'late 18th century', 'mid-to-late 18th century', 'late 17th or early 18th century',
    'the late 1800s', 'early 1960s', '1939\u20131945'].map(d),
    ['10,500 to 9,500 BC', '43,500 to 42,500 BC', '38,500 to 37,500 BC', '0.3 million years ago', '43,500 to 40,500 BC', '7,551 to 7,452 BC',
      '1914 to 1918', '1750 to 1799', '1725 to 1799', '1650 to 1749', '1850 to 1899', '1960 to 1964', '1939'],
    'thousands of years ago, what is between two, and parts of a century. What went on has the date it began');
  eq(['12,000 men', '500 years ago', '40 kg', '1,200 BP shares'.slice(0, 5)].map(d), [null, null, null, null], 'and what is none of those');
  eq([clockIn('13:32 UTC'), clockIn('at 8:17 p.m.'), clockIn('25:00')], [812, 1217, null], 'clocks');
  for (const u of W.UNITS) for (const t of [-4.1e9, -65e6, -9999, -43, 1, 5, 1789.5, 1999.999, 2026.98]) {
    const a = W.floor(t, u), b = W.next(a, u);
    if (a > t + 1e-9 * Math.max(1, Math.abs(t)) || b <= t - 1e-9 * Math.max(1, Math.abs(t)) ||
      !(b > a)) assert.fail(`${t} is not in its step of ${u.id}: ${a} to ${b}`);
  }

  const edgesOf = (/** @type {typeof W.UNEVEN[number]} */ u) => { assert(u.edges); return u.edges; };
  for (const u of W.UNEVEN) for (const [i, b] of edgesOf(u).slice(1).entries()) {
    const a = edgesOf(u)[i];
    if (a === undefined || !(b > a) || W.floor(a, u) !== a || W.floor((a + b) / 2, u) !== a || W.next(a, u) !== b) assert.fail(`the steps of ${u.id} at ${a}`);
  }

  // ---- the scale: one place for a moment, from the first of them to a minute of now
  const S = T.scaleOf(2026.98), moments1 = [-14.8e9, -4.6e9, -66e6, -3e5, -9999, 0, 1, 1500, 1969.5, 2026, 2026.99, 2027, 2027.5, 2300];
  for (const a of moments1) for (const b of moments1) {
    ok(near(S.away(a, S.apart(a, b)), b, 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))), `there and back, ${a} to ${b}`);
    for (const c of moments1) ok(near(S.apart(a, b) + S.apart(b, c), S.apart(a, c), 1e-12), 'and by way of a third');
  }
  ok(near(S.apart(1969, 1969 + 1e-7) / S.apart(1969, 1969 + 2e-7), 0.5, 1e-6), 'some seconds are told apart');
  ok(near(S.apart(-1e9, -1e8) / S.apart(-1e8, -1e7), 1, 1e-4), 'a power of ten has as much room as the next');
  ok(S.apart(2017, 2018) / S.apart(2026, 2027) > 0.95, 'and a decade is as good as even');

  // ---- time: what is gathered, and what is said of it
  const day = 1 / 365,
    made = [...Array(312).keys()].map(
    i => ({ from: 1789 + i * 0.035, to: 1789 + i * 0.035 + day, kind: 'happened',
    text: `The thing with the number ${i} took place in a town`, path: 'A' + (i % 50) }));
  /** @type {Map<string, Article>} */ const pages = new Map(
    [...Array(50).keys()].map(i => ['A' + i, { title: 'A' + i, path: 'A' + i, lead: '', words: 100 + i, links: [], box: [] }]));
  const all = moments(
    [...made, { from: 1789, to: 1790, kind: 'happened',
    text: 'The year in which something was done by someone', path: 'A1' },
    { from: 1949, to: 1950, kind: 'died', text: 'A2 dies', path: 'A2' },
    { from: 1950, to: 1951, kind: 'happened', text: 'A2: Best Album', path: 'A2' }], pages);
  eq(all.length, 313, 'a play does not die, and a row of a table is no event');
  const ask = stepsOf(all), ten = ask.steps({ unit: '10', from: 1700, to: 1900 }),
    sum = (/** @type {{ steps: { n: number }[] } | null} */ q) =>
    { assert(q); return q.steps.reduce((a, s) => a + s.n, 0); };
  eq(sum(ten), 313, 'no event is lost between steps');
  assert(ten);
  const [, step] = drawn(ten.steps);
  assert(step);
  eq(T.heading({ ...step, n: 312 }), '312 events, 1790 to 1799',
    'a gathering says how many and when');
  eq(sum(ask.steps({ unit: 'm', from: 1789, to: 1790 })),
    sum(ask.steps({ unit: '1', from: 1789, to: 1790 })) - 1, 'what is known to its year is in no month');
  {
    // (every moment is in one step of those by how long ago, or is known less closely than the step is long)
    const deep = moments([-13.8e9, -4.6e9, -5.2e8, -66e6, -2.1e6, -3e5, -4e4, -1e4, -9999, -3000, 0, 1, 1499, 1500, 1899.5, 2026]
      .map((t, i) => ({ from: t, to: t + Math.max(0.01, Math.abs(t) / 1000), kind: 'happened', text: `Something with the number ${i} took place`, path: 'A' + i })), pages);
    for (const u of W.UNEVEN) {
      const edges = edgesOf(u);
      eq(sum(stepsOf(deep).steps({ unit: u.id, from: Number(edges[0]), to: Number(edges.at(-1)) })), deep.length, 'none is lost by ' + u.id);
    }
  }
  eq(ask.loose({ at: 1789.5, unit: 'm' })?.map(g => [g.from, g.to, g.n]), [[1789, 1790, 1]],
    'and is told beside them');
  eq(ask.steps({ unit: 'nonsense', from: 0, to: 1 }), null, 'an unknown unit');
  const measure = (/** @type {string} */ t) => t.length * 7,
    base = { x: 10, top: T.HEAD, seen: T.HEAD, labels: false, chosen: '' };
  /** @type {[h: number, w: number, type: number][]} */ const cells = [[125, 150, 1], [200, 300, 1], [400, 160, 1], [400, 300, 2]];
  for (const [h, w, type] of cells) for (const labels of [false, true]) {
    const l = step.some, half = l.length >> 1,
      groups = [{ id: 'a', n: half, l: l.slice(0, half) }, { id: 'b', n: step.n - half, l: l.slice(half) }],
      f = T.cell({ ...base, step, groups, h, w, type, top: T.HEAD * type, labels, measure });
    ok(f.rows.length > 0 && f.rows.length + (f.mores[0]?.n || 0) === step.n,
      `events and the rest are all of them, ${h} by ${w}`);
    const all1 = [...f.rows, ...f.labels.map(q => ({ ...q, h: T.LABEL * type })),
      ...f.mores.map(q => ({ ...q, h: T.LINE * type }))].sort((a, b) => a.y - b.y);
    all1.forEach((r, i) => {
      const above = all1[i - 1];
      ok(r.y >= T.HEAD * type - 1e-6 && r.y + r.h <= h + 1e-6 && r.w <= w, `it is inside its box: ${r.y} ${r.h} of ${h}`);
      ok(!above || r.y >= above.y + above.h - 1e-6, 'and over no other');
    });
  }
  const [event0, event1] = all;
  assert(event0 && event1);
  const [two] = drawn([{ from: 1789, to: 1790, n: 2, counts: [], mid: 1789, rest: 0,
    some: [{ ...event0, from: 1789.25, to: 1789.26 }, { ...event1, from: 1789.75, to: 1789.76 }] }]);
  assert(two);
  eq(T.cell({ ...base, step: two, groups: [{ id: 'a', n: 2, l: two.some }], h: 400, w: 300, type: 1, measure })
    .rows.map(r => r.y), [100, 300], 'where there is room each is at its own moment');
  // what was all day long stays in sight as long as the day does
  eq(T.cell({ ...base, seen: 5000, step: { ...two, n: 1 }, groups: [{ id: 'a', n: 1, l: two.some.slice(0, 1).map(e => ({ ...e, from: 1789, to: 1790 })) }],
    h: 9000, w: 300, type: 1, measure }).rows[0]?.y, 5000, 'what is known only to its day is held at the top');
  eq(T.linesOf('one two three', 35, measure), 3, 'a text is broken at its spaces');
  eq(T.linesOf('unbreakable', 35, measure), 3, 'and a word where it must be');
  const of9 = SUBJECTS.map(q => ({ ...q, n: 1 }));
  for (const w of [100, 300, 700, 1300]) for (let n = 0; n <= of9.length; ++n) {
    const l = T.columns(of9.slice(0, n), w);
    eq(l.flatMap(c => c.ids), of9.slice(0, n).map(q => q.id), 'every subject has one column, in their order');
  }
  /** @type {[from: number, to: number][]} */ const spans = [[-13.8e9, 2027], [-3000, 2027], [1700, 1850], [1969.54, 1969.56],
    [1969.5480, 1969.5481]];
  for (const [a, b] of spans) for (const h of [500, 900]) {
    const l = T.ticks({ from: a, to: b }, h);
    ok(l.length > 1 && l.every(t => t.text), `an axis has labels, ${a} to ${b}`);
    ok(l.slice(1).every((t, i) => t.y - Number(l[i]?.y) >= 23),
      'and none is over another');
  }

  // ---- what an event is about
  const is = (/** @type {string} */ lead) => ofArticle({ lead });
  eq([is('Ada Ray was a French politician and writer.'), is('Ada Ray was a French writer and politician.'),
    is('The Sun Cup is a football tournament.'), is('Moon is a natural thing. It is a species of bird.')],
    ['states', 'arts', 'living', 'life'], 'an article is of what it says first');
  eq([subjectOf({ kind: 'happened', text: 'Ada: she was elected mayor and led the government', from: 1900 }, 'arts'),
    subjectOf({ kind: 'happened', text: 'Ada: she went home', from: 1900 }, 'arts'),
    subjectOf({ kind: 'happened', text: 'A king made war', from: -9000 }, 'states'),
    subjectOf({ kind: 'happened', text: 'A king made war', from: -9e9 }, 'states')],
    ['states', 'arts', 'living', 'sky'], 'an event goes by its own words, and no subject is there before its time');

  // ---- the view is run by commands
  const m = T.create({ ask: asked(ask), now: 2027,
    height: 800, width: 1200, subjects: of9, still: () => true });
  await m.run('time.show', { from: 1780, to: 1810 });
  await m.ready();
  const pic = m.picture();
  ok(pic.whole && pic.boxes.length &&
    pic.boxes.every(b => b.head || b.rows.length === 1), 'no box is without a name');
  const at = m.at(200);
  m.zoom(1 / 3, 200);
  ok(near(m.at(200), at, 1e-9), 'the moment under a finger stays under it, going out');
  // going in, one always comes to something: from anywhere in a window that has anything in it, and from blank time beside it
  let seed = 11, blank = 0;
  const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  for (let trip = 0; trip < 60; ++trip) {
    const long = 10 ** (1 + rnd() * 3), from = trip % 3 ? 1795 - long * rnd() : 1800 + long * (0.2 + 3 * rnd());
    m.set({ from, to: from + long });
    await m.ready();
    await m.besides();
    for (let n = 0; n < 34 && m.view.to - m.view.from > 0.2; ++n) {
      m.zoom(1.5, 80 + 640 * rnd());
      await m.ready();
      await m.besides();
    }
    if (!m.picture().boxes.length && m.view.to < 2027) ++blank;
  }
  eq(blank, 0, 'no way in ends where nothing is');
  // what is pointed at comes to the hand, though more is beside it
  m.set({ from: 1700, to: 2027 });
  await m.ready();
  const want = m.picture().boxes.flatMap(b => b.rows).at(-1)?.m;
  assert(want);
  for (let n = 0; n < 12; ++n) {
    m.zoom(1.5, 300, false, want.id);
    await m.ready();
  }
  ok(want.from >= m.view.from && want.from <= m.view.to, 'what is pointed at is what one comes to');
  // moving is never touched
  m.set({ from: 1900, to: 1910 });
  m.pan(4000);
  const at27 = T.scaleOf(2027);
  ok(near(at27.apart(1900, m.view.from), 5 * at27.apart(1900, 1910), 1e-9), 'and up and down one can go where there is nothing');
  m.zoom(1e-9, 200);
  ok(m.view.from >= -14.8e9 && m.view.to <= 2027 + 250, 'there is an end to time both ways');
  m.zoom(1e30, 200);
  ok(near((m.view.to - m.view.from) * 525600, 2, 0.01), 'and to how close it is seen: two minutes, of a time that is known so well');
  await m.back();
  assert.throws(() => m.run('time.show', { from: 'x', to: 2 }), /does not take/);
  assert.throws(() => m.run('time.age', {}), /needs age/);
  eq(T.short([{ from: 1990, to: 2000, n: 2, counts: [2], mid: 1995, some: [], rest: 2 },
    { from: 2000, to: 2010, n: 3, counts: [3], mid: 2001, some: [], rest: 3 }], 2001, 5)
    .map(s => [s.from, s.to, s.n]), [[1990, 2001, 5]],
    'a step that has only begun is told with the one before');
  const lone = T.short([{ from: 1, to: 1e6, n: 3, counts: [3], mid: 1900, some: [], rest: 3 }], 2026, 9e5)[0];
  assert(lone);
  eq([lone.from, T.heading(lone)], [2026 - 9e5, '3 events, AD 1 to 2025'], 'or has the room it needs, when nothing is before it');

  // ---- all of time, and any way through it
  {
    const long = moments([...Array(900).keys()].map(i => { const t = 2026 - 10 ** (10.13 * ((i * 0.618034) % 1));
      return { from: t, to: t + Math.max(day, (2026 - t) / 400), kind: 'happened', text: `The thing with the number ${i} took place in some town by the sea`, path: 'A' + (i % 50) }; }), pages);
    const has = stepsOf(long), NOW = 2026.98, words = ['', 'arts', 'states'];
    /** @type {[w: number, h: number][]} */ const windows = [[1330, 760], [1000, 600], [390, 680]];
    for (const [w, h] of windows) {
      let clock = 0, r = 7 + w;
      const rnd = () => (r = r * 48271 % 2147483647) / 2147483647;
      const v = T.create({ ask: asked(has, long),
      now: NOW, width: w, height: h, subjects: SUBJECTS.map(q => ({ ...q, n: 1 })), clock: () => clock });
      /** what is seen has to be whole, in order, and in its place */
      const holds = async (/** @type {string} */ why) => {
        await v.ready();
        const q = v.picture(100), z = v.view, bad = (/** @type {string} */ s) => assert.fail(`${why}, ${w} by ${h}, ${z.from} to ${z.to}: ${s}`);
        ++n;
        if (!(z.to > z.from) || z.from < -14.8e9 || z.to > 2300) bad('the view');
        if (Math.abs(v.yOf(z.to) - h) > 1e-3) bad('the window is not full');
        q.boxes.forEach((b, i) => {
          if (!(b.h > 0) || !Number.isFinite(b.y)) bad('a box of no height');
          const above = q.boxes[i - 1];
          if (above && b.y < above.y + above.h - 0.5) bad('a box over another');
          if (b.y >= 0 && b.h > 60 && !b.rows.length && !b.mores.length && !b.head) bad('a box that says nothing');
          if (b.step.some.length + b.step.rest !== b.step.n || b.step.counts.reduce((x, y) => x + y, 0) !== b.step.n) bad('events are lost');
          for (const e of b.rows) if (e.m.from < b.step.from - 1e-6 * Math.abs(e.m.from) || e.m.from >= b.step.to) bad('an event in the wrong box');
        });
        q.ticks.forEach((t, i) => { const over = q.ticks[i - 1]; if (!t.text || over && t.y - over.y < 19) bad(`the labels ${over?.text} and ${t.text}`); });
        return q;
      };
      v.run('time.home');
      clock += 1000;
      v.tick();
      const all1 = await holds('all of time');
      ok(all1.boxes.length >= (w < 500 ? 3 : 4) && all1.boxes.every(b => b.h >= 80), 'all of time is in some boxes, each with room: ' + all1.boxes.map(b => Math.round(b.h)));
      eq(all1.boxes.reduce((a, b) => a + b.step.n, 0), long.length, 'and has all there is');
      ok(all1.boxes.filter(b => b.rows.length).length >= all1.boxes.length - 1, 'and names some of each');
      v.zoom(1.6, h / 2);
      const heads = new Map((await holds('nearer')).boxes.map(b => /** @type {const} */ ([b.key, Math.round(b.h)])));
      v.pan(37);
      for (const b of (await holds('and lower')).boxes) ok(!heads.has(b.key) || heads.get(b.key) === Math.round(b.h), 'moving joins no other steps');
      for (let i = 0; i < 260; ++i) {
        const c = v.commands[Math.floor(rnd() * v.commands.length)], /** @type {{ [name: string]: import('../types/data.js').Json | undefined }} */ a = {};
        assert(c);
        for (const [k, s] of Object.entries(c.input.properties)) if (c.input.required.includes(k) || rnd() < 0.6) a[k] = s.enum ? s.enum[Math.floor(rnd() * s.enum.length)]
          : s.type === 'string' ? k === 'like' ? words[Math.floor(rnd() * 3)] : String(Math.floor(rnd() * 900))
            : s.minimum != null ? s.minimum + rnd() * Math.min(6, Number(s.maximum) - s.minimum) : k === 'at' ? rnd() * h : k === 'by' ? rnd() * 4 - 2 : 2026 - 10 ** (rnd() * 10);
        const { from, to } = a;
        if (c.id === 'time.show' && Number(from) > Number(to)) Object.assign(a, { from: to, to: from });
        v.run(c.id, a);
        for (let k = 0; k < 3; ++k) await null;
        // (in the middle of a way as well as at its end)
        clock += rnd() < 0.5 ? 90 : 900;
        v.tick();
        await holds(`${i}, ${c.id} ${JSON.stringify(a)}`);
      }
    }
  }

  // ---- an offline wiki, from the file to the map
  const zim = path.join(dir, 'made.zim'), out = path.join(dir, 'gathered');
  writeZim(zim, PAGES, LEADS);
  const z = openZim(zim);
  eq([z.article('Sun religion')?.title, z.article('Nothing')], ['Sunism', null],
    'a name leads to its article');
  ok(z.check(), 'the file is as it was written');
  const got = await gather(zim, out);
  eq(got.articles, 8, 'every article is read once');
  const ada = take({ title: 'Ada Ray', path: 'Ada_Ray', html: z.article('Ada Ray')?.html ?? '' });
  eq(ada.events.map(e => [e.kind, W.said(e.from, e.to), e.text]),
    [['born', '5 June 1820', 'Ada Ray is born'], ['died', '1 May 1901', 'Ada Ray dies']], 'a life');
  eq(listed(PAGES['List_of_religions_and_spiritual_traditions'] ?? '').map(q => [q.name, q.kids.map(k => k.name)]),
    [['World religions', ['Old']], ['Ethnoreligions', ['Island']]],
    'the list keeps its own order, and what is after it is not in it');

  const rel = religions({ from: out, zim: z }), sun = rel.nodes.get('t:Sunism'),
    of = (/** @type {string} */ k) => rel.nodes.get('k:t:Sunism/' + k);
  assert(sun);
  eq(sun.children.map(c => c.name),
    ['Branches', 'Texts', 'People', 'Festivals', 'About Sunism'],
    'a tradition holds its kinds, in one order');
  eq([of('festival')?.children[0]?.name, of('text')?.children[0]?.name, of('person')?.children[0]?.name],
    ['Day of Light', 'Book of Rays', 'Ada Ray'], 'told from their first sentences');
  eq(of('festival')?.children[0]?.note, 'The Day of Light is a festival of Sunism in which lamps are lit.',
    'which are their notes');
  ok(![...rel.nodes.values()].some(q => q.name === 'Football' || q.name === 'Not a religion'),
    'what is of no tradition is not there');
  const small = [...rel.nodes.values()].find(q => q.name === 'Small island religion');
  assert(small);
  ok(small.parent?.name === 'North' && small.weight > 0,
    'a small tradition without an article has its name and its place');
  ok((await linesOf(rel, small.id))?.join(' ').includes('has no article about it'), 'and says so');
  eq([...rel.nodes.values()].filter(q => q.name === 'Moonism').length, 2, 'a name in two places is in both');
  ok(rel.links.all().kinds.includes('same as'), 'and the second leads to the first');
  const words = (await linesOf(rel, 'f:Sunism.md') ?? []).join('\n');
  ok(words.includes('[Dawn school](Dawn_school.md)') &&
    words.includes('Wikipedia article \u201cSunism\u201d') && words.includes('CC BY-SA 4.0'),
    'an article has its links, its source and its licence');
  ok((await linesOf(rel, 'f:About this map.md'))?.join(' ')
    .includes('puts no tradition under another'), 'the space explains itself');

  // ---- and in time, over the wire
  const tm = time({ from: out, zim: z }), s = await serveSpace(tm, { port: 0 });
  try {
    const get = async (/** @type {string} */ u) => { const r = await fetch(s.url + u);
      return r.ok ? r.json() : r.status; };
    /** @type {{ n: number, credit: string }} */ const about = await get('time/about');
    /** @type {{ steps: Step[] }} */ const steps = await get('time/steps?unit=100&from=1000&to=2000');
    /** @type {{ hits: { title: string }[] }} */ const found = await get('time/find?q=temple sun');
    eq([about.n, about.credit.includes('CC BY-SA 4.0')], [4, true], 'what the space is');
    eq(steps.steps.map(q => [q.from, q.n]),
      [[1200, 1], [1400, 1], [1800, 1], [1900, 1]], 'steps with nothing in them are not sent');
    eq(found.hits.map(h => h.title), ['Sunism'],
      'an event is found by its words');
    eq([await get('time/steps?unit=x&from=1&to=2'), await get('time/other'), await get('time/steps?unit=1')],
      [404, 404, 404], 'a bad question');
    /** @type {{ text: string }} */ const next = await get('time/near?at=1300');
    eq(next.text, 'Book of Rays', 'the next event');
    /** @type {{ about: import('../ui/lib/atlas/index.js').About }} */ const man = await get('atlas/manifest.json');
    eq([man.about.title, man.about.unit, man.about.turns], ['Events in time', 'events', false],
      'and the ordinary map has it too');
    /** @type {import('../ui/lib/atlas/index.js').Chunk} */ const top = await get('atlas/chunk/system');
    ok(top.when, 'with its times');
  } finally { await s.close(); }
  z.close?.();
  console.log(`atlas spaces: ${n} checks pass`);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }

// ---- what only tells of a thing is a small box in it, however much there is to read
{
  const { sharesOf } = await import('../tools/atlas/index.mjs');
  for (const words of [1, 900, 1e7]) {
    const l = sharesOf([{ weight: 500, aside: false }, { weight: words, aside: true }, { weight: 40, aside: false }]);
    const [a, about, b] = l;
    assert(a && about && b);
    const sum = a + about + b;
    assert.ok(about <= 0.04 * sum && about < b, `an About of ${words} words is small: ${l}`);
  }
}
