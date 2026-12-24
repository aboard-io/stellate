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

const require = createRequire(import.meta.url), W = require('../ui/lib/atlas/when.js'),
  T = require('../ui/lib/atlas/time.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-spaces-')),
  near = (/** @type {number} */ a, /** @type {number} */ b, d = 1e-6) => Math.abs(a - b) < d;
let n = 0;
const ok = (/** @type {any} */ v, /** @type {string} */ m) => { ++n; assert.ok(v, m); };
const eq = (/** @type {any} */ a, /** @type {any} */ b, /** @type {string} */ m) => { ++n;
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
  eq(top.name, 'plain', 'a repository is called by its folder');
  eq(top.children.map((/** @type {any} */ c) => c.name).sort(), ['Top files', 'docs', 'server', 'vendor'],
    'its first level is its folders');
  eq([plainRole('a/b.go'), plainRole('a/b_test.go'), plainRole('vendor/a/b.go'), plainRole('a.yaml'),
    plainRole('docs/a.md')].map(r => r.id), ['code', 'tests', 'vendor', 'data', 'docs'],
    'kinds are told from paths');
  ok(ix.search('Pod', 5).some((/** @type {any} */ h) => h.name === 'Pod'), 'a type of a Go file is found');
  ok(!fs.existsSync(path.join(repo, '.atlas')), 'nothing is written into it');
  const many = Array.from({ length: 900 }, (_, i) => `src/k${i % 9}/f${i}.go`).concat(['a/x.go', 'b/y.go']),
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
  eq(first.names, ['Fruit', 'Zest', 'Two', 'One', 'Apple'],
    'what has an order keeps it, and a few things are open at once');
  eq(tree.nodes.get('system').size, 17, 'sizes add up');
  ok(first.when && first.when[6] === 1 && first.when[7] === 2 && first.when[0] === null,
    'what has a time has it in its chunk');
  for (const v of ['system~tall', 'system~kind', 'system~kind~tall']) {
    const c = tree.chunk(v);
    ok(c && c.names.length === 5, v + ' has everything the first level has');
    c.ids.forEach((/** @type {string} */ id, /** @type {number} */ i) =>
      { if (i && c.more[i] & 1) ok(tree.chunk(id), id + ' can be opened from ' + v); });
  }
  eq(tree.links.count, 1, 'a connection to nothing is left out');
  eq((await tree.readContent('f:2.md'))?.lines, ['# f:2.md'], 'its words are read when they are asked for');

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
  eq([clockIn('13:32 UTC'), clockIn('at 8:17 p.m.'), clockIn('25:00')], [812, 1217, null], 'clocks');
  for (const u of W.UNITS) for (const t of [-4.1e9, -65e6, -9999, -43, 1, 5, 1789.5, 1999.999, 2026.98]) {
    const a = W.floor(t, u), b = W.next(a, u);
    if (a > t + 1e-9 * Math.max(1, Math.abs(t)) || b <= t - 1e-9 * Math.max(1, Math.abs(t)) ||
      !(b > a)) assert.fail(`${t} is not in its step of ${u.id}: ${a} to ${b}`);
  }

  // ---- time: what is gathered, and what is said of it
  const day = 1 / 365,
    made = Array.from({ length: 312 },
    (_, i) => ({ from: 1789 + i * 0.035, to: 1789 + i * 0.035 + day, kind: 'happened',
    text: `The thing with the number ${i} took place in a town`, path: 'A' + (i % 50) }));
  const pages = new Map(
    Array.from({ length: 50 }, (_, i) => ['A' + i, { title: 'A' + i, lead: '', words: 100 + i, box: [] }]));
  const all = moments(
    [...made, { from: 1789, to: 1790, kind: 'happened',
    text: 'The year in which something was done by someone', path: 'A1' },
    { from: 1949, to: 1950, kind: 'died', text: 'A2 dies', path: 'A2' },
    { from: 1950, to: 1951, kind: 'happened', text: 'A2: Best Album', path: 'A2' }], pages);
  eq(all.length, 313, 'a play does not die, and a row of a table is no event');
  const ask = stepsOf(all), ten = ask.steps({ unit: '10', from: 1700, to: 1900 }),
    sum = (/** @type {any} */ q) =>
    q.steps.reduce((/** @type {number} */ a, /** @type {any} */ s) => a + s.n, 0);
  eq(sum(ten), 313, 'no event is lost between steps');
  eq(T.heading({ ...ten?.steps[1], n: 312 }), '312 events, 1790 to 1799',
    'a gathering says how many and when');
  eq(sum(ask.steps({ unit: 'm', from: 1789, to: 1790 })),
    sum(ask.steps({ unit: '1', from: 1789, to: 1790 })) - 1, 'what is known to its year is in no month');
  eq(ask.loose({ at: 1789.5, unit: 'm' })?.map(g => [g.from, g.to, g.n]), [[1789, 1790, 1]],
    'and is told beside them');
  eq(ask.steps({ unit: 'nonsense', from: 0, to: 1 }), null, 'an unknown unit');
  const step = /** @type {any} */ (ten).steps[1], measure = (/** @type {string} */ t) => t.length * 7,
    base = { x: 10, top: T.HEAD, seen: T.HEAD, labels: false, chosen: '' };
  for (const [h, w, type] of [[125, 150, 1], [200, 300, 1], [400, 160, 1], [400, 300, 2]]) for (const labels of [false, true]) {
    const l = step.some, half = l.length >> 1,
      groups = [{ id: 'a', n: half, l: l.slice(0, half) }, { id: 'b', n: step.n - half, l: l.slice(half) }],
      f = T.cell({ ...base, step, groups, h, w, type, top: T.HEAD * type, labels, measure });
    ok(f.rows.length > 0 && f.rows.length + (f.mores[0]?.n || 0) === step.n,
      `events and the rest are all of them, ${h} by ${w}`);
    const all1 = [...f.rows, ...f.labels.map((/** @type {any} */ q) => ({ ...q, h: T.LABEL * type })),
      ...f.mores.map((/** @type {any} */ q) => ({ ...q, h: T.LINE * type }))].sort((a, b) => a.y - b.y);
    all1.forEach((r, i) => {
      ok(r.y >= T.HEAD * type - 1e-6 && r.y + r.h <= h + 1e-6 && r.w <= w, `it is inside its box: ${r.y} ${r.h} of ${h}`);
      ok(!i || r.y >= all1[i - 1].y + all1[i - 1].h - 1e-6, 'and over no other');
    });
  }
  const two = { from: 1789, to: 1790, n: 2, counts: [], mid: 1789, rest: 0,
    some: [{ ...all[0], from: 1789.25, to: 1789.26 }, { ...all[1], from: 1789.75, to: 1789.76 }] };
  eq(T.cell({ ...base, step: two, groups: [{ id: 'a', n: 2, l: two.some }], h: 400, w: 300, type: 1, measure })
    .rows.map((/** @type {any} */ r) => r.y), [100, 300], 'where there is room each is at its own moment');
  // what was all day long stays in sight as long as the day does
  eq(T.cell({ ...base, seen: 5000, step: { ...two, n: 1 }, groups: [{ id: 'a', n: 1, l: [{ ...all[0], from: 1789, to: 1790 }] }],
    h: 9000, w: 300, type: 1, measure }).rows[0].y, 5000, 'what is known only to its day is held at the top');
  eq(T.linesOf('one two three', 35, measure), 3, 'a text is broken at its spaces');
  eq(T.linesOf('unbreakable', 35, measure), 3, 'and a word where it must be');
  const of9 = SUBJECTS.map(q => ({ ...q, n: 1 }));
  for (const w of [100, 300, 700, 1300]) for (let n = 0; n <= of9.length; ++n) {
    const l = T.columns(of9.slice(0, n), w);
    eq(l.flatMap((/** @type {any} */ c) => c.ids), of9.slice(0, n).map(q => q.id), 'every subject has one column, in their order');
  }
  for (const [a, b] of [[-13.8e9, 2027], [-3000, 2027], [1700, 1850], [1969.54, 1969.56],
    [1969.5480, 1969.5481]]) for (const h of [500, 900]) {
    const l = T.ticks({ from: a, to: b }, h);
    ok(l.length > 1 && l.every((/** @type {any} */ t) => t.text), `an axis has labels, ${a} to ${b}`);
    ok(l.every((/** @type {any} */ t, /** @type {number} */ i) => !i || t.y - l[i - 1].y >= 23),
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
  const m = T.create({ ask: async (/** @type {string} */ what, /** @type {any} */ q) => what === 'steps'
    ? ask.steps(q) : what === 'near' ? { ...ask.near({ ...q, back: !!q.back }), id: '1' } : null, now: 2027,
    height: 800, width: 1200, subjects: of9, still: () => true });
  await m.run('time.show', { from: 1780, to: 1810 });
  await m.ready();
  const pic = m.picture();
  ok(pic.whole && pic.boxes.length &&
    pic.boxes.every((/** @type {any} */ b) => b.head || b.rows.length === 1), 'no box is without a name');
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
  const want = m.picture().boxes.flatMap((/** @type {any} */ b) => b.rows).at(-1).m;
  for (let n = 0; n < 12; ++n) {
    m.zoom(1.5, 300, false, want.id);
    await m.ready();
  }
  ok(want.from >= m.view.from && want.from <= m.view.to, 'what is pointed at is what one comes to');
  // moving is never touched
  m.set({ from: 1900, to: 1910 });
  m.pan(4000);
  ok(near(m.view.from, 1950, 1e-9), 'and up and down one can go where there is nothing');
  m.zoom(1e-9, 200);
  ok(m.view.from >= -14.2e9 && m.view.to <= 2027 + 61, 'there is an end to time both ways');
  m.zoom(1e30, 200);
  ok(m.view.to - m.view.from > 25 / 525600, 'and to how close it is seen');
  await m.back();
  assert.throws(() => m.run('time.show', { from: 'x', to: 2 }), /does not take/);
  assert.throws(() => m.run('time.age', {}), /needs age/);
  eq(T.short([{ from: 1990, to: 2000, n: 2, counts: [2], mid: 1995, some: [], rest: 2 },
    { from: 2000, to: 2010, n: 3, counts: [3], mid: 2001, some: [], rest: 3 }], 2001, 5)
    .map((/** @type {any} */ s) => [s.from, s.to, s.n]), [[1990, 2001, 5]],
    'a step that has only begun is told with the one before');
  const lone = T.short([{ from: 1, to: 1e6, n: 3, counts: [3], mid: 1900, some: [], rest: 3 }], 2026, 9e5)[0];
  eq([lone.from, T.heading(lone)], [2026 - 9e5, '3 events, AD 1 to 2025'], 'or has the room it needs, when nothing is before it');

  // ---- an offline wiki, from the file to the map
  const zim = path.join(dir, 'made.zim'), out = path.join(dir, 'gathered');
  writeZim(zim, PAGES, LEADS);
  const z = openZim(zim);
  eq([z.article('Sun religion')?.title, z.article('Nothing')], ['Sunism', null],
    'a name leads to its article');
  ok(z.check(), 'the file is as it was written');
  const got = await gather(zim, out);
  eq(got.articles, 8, 'every article is read once');
  const ada = take({ title: 'Ada Ray', path: 'Ada_Ray', html: /** @type {any} */ (z.article('Ada Ray'))
    .html });
  eq(ada.events.map(e => [e.kind, W.said(e.from, e.to), e.text]),
    [['born', '5 June 1820', 'Ada Ray is born'], ['died', '1 May 1901', 'Ada Ray dies']], 'a life');
  eq(listed(PAGES['List_of_religions_and_spiritual_traditions']).map(q => [q.name, q.kids.map(k => k.name)]),
    [['World religions', ['Old']], ['Ethnoreligions', ['Island']]],
    'the list keeps its own order, and what is after it is not in it');

  const rel = religions({ from: out, zim: z }), sun = rel.nodes.get('t:Sunism'),
    of = (/** @type {string} */ k) => rel.nodes.get('k:t:Sunism/' + k);
  eq(sun.children.map((/** @type {any} */ c) => c.name),
    ['Branches', 'Texts', 'People', 'Festivals', 'About Sunism'],
    'a tradition holds its kinds, in one order');
  eq([of('festival').children[0].name, of('text').children[0].name, of('person').children[0].name],
    ['Day of Light', 'Book of Rays', 'Ada Ray'], 'told from their first sentences');
  eq(of('festival').children[0].note, 'The Day of Light is a festival of Sunism in which lamps are lit.',
    'which are their notes');
  ok(![...rel.nodes.values()].some(q => q.name === 'Football' || q.name === 'Not a religion'),
    'what is of no tradition is not there');
  const small = [...rel.nodes.values()].find(q => q.name === 'Small island religion');
  ok(small && small.parent.name === 'North' && small.weight > 0,
    'a small tradition without an article has its name and its place');
  ok((await rel.readContent(small.id))?.lines.join(' ').includes('has no article about it'), 'and says so');
  eq([...rel.nodes.values()].filter(q => q.name === 'Moonism').length, 2, 'a name in two places is in both');
  ok(rel.links.all().kinds.includes('same as'), 'and the second leads to the first');
  const words = /** @type {any} */ (await rel.readContent('f:Sunism.md')).lines.join('\n');
  ok(words.includes('[Dawn school](Dawn_school.md)') &&
    words.includes('Wikipedia article \u201cSunism\u201d') && words.includes('CC BY-SA 4.0'),
    'an article has its links, its source and its licence');
  ok(/** @type {any} */ (await rel.readContent('f:About this map.md')).lines.join(' ')
    .includes('puts no tradition under another'), 'the space explains itself');

  // ---- and in time, over the wire
  const tm = time({ from: out, zim: z }), s = await serveSpace(tm, { port: 0 });
  try {
    const get = async (/** @type {string} */ u) => { const r = await fetch(s.url + u);
      return r.ok ? r.json() : r.status; };
    const about = await get('time/about'), steps = await get('time/steps?unit=100&from=1000&to=2000');
    eq([about.n, about.credit.includes('CC BY-SA 4.0')], [4, true], 'what the space is');
    eq(steps.steps.map((/** @type {any} */ q) => [q.from, q.n]),
      [[1200, 1], [1400, 1], [1800, 1], [1900, 1]], 'steps with nothing in them are not sent');
    eq((await get('time/find?q=temple sun')).hits.map((/** @type {any} */ h) => h.title), ['Sunism'],
      'an event is found by its words');
    eq([await get('time/steps?unit=x&from=1&to=2'), await get('time/other'), await get('time/steps?unit=1')],
      [404, 404, 404], 'a bad question');
    eq((await get('time/near?at=1300')).text, 'Book of Rays', 'the next event');
    const man = await get('atlas/manifest.json');
    eq([man.about.title, man.about.unit, man.about.turns], ['Events in time', 'events', false],
      'and the ordinary map has it too');
    ok((await get('atlas/chunk/system')).when, 'with its times');
  } finally { await s.close(); }
  z.close?.();
  console.log(`atlas spaces: ${n} checks pass`);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }

// ---- what only tells of a thing is a small box in it, however much there is to read
{
  const { sharesOf } = await import('../tools/atlas/index.mjs');
  for (const words of [1, 900, 1e7]) {
    const l = sharesOf([{ weight: 500 }, { weight: words, aside: true }, { weight: 40 }]), sum = l[0] + l[1] + l[2];
    assert.ok(l[1] <= 0.04 * sum && l[1] < l[2], `an About of ${words} words is small: ${l}`);
  }
}
