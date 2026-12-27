// The book of Stoats (docs/STOATS.md): that every pattern of ui/stoats is whole and in its metre, that no two are the same, that
// what leads to what is there, and then the coach: a beat judged, and the hints for the mistakes people make.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), read = f => readFileSync(join(root, f), 'utf8');
const kept = new Map(), ctx = vm.createContext({ console, window: { localStorage: { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) } } });
for (const f of ['ui/stoats-book.js', 'ui/stoats-coach.js']) vm.runInContext(read(f), ctx);
const { S88StoatsBook: B, S88StoatsCoach: Coach } = ctx.window;
const index = JSON.parse(read('ui/stoats/index.json')), files = index.families.map(id => JSON.parse(read(`ui/stoats/${id}.json`))), book = B.make(index, files);
let failures = 0;
const test = (name, run) => { try { run(); console.log('ok   ' + name); } catch (e) { ++failures; console.log('FAIL ' + name + '\n     ' + e.message.split('\n').slice(0, 6).join('\n     ')); } };

const DRUMS = ['kick', 'snare', 'clap', 'hat', 'open', 'rim', 'bell', 'tom'];
test('every file is a family of the book, and every family has a group, a kit, a sky and patterns', () => {
  assert.deepEqual(readdirSync(join(root, 'ui/stoats')).sort(), [...index.families, 'index'].map(f => f + '.json').sort());
  const art = read('ui/stoats-land.js');
  for (const f of files) { assert(index.groups.some(g => g.id === f.group), f.id); assert(f.name && f.about && f.kit && f.patterns.length >= 5, f.id); assert(new RegExp(`\\b${f.sky}: \\{`).test(art), f.id + ' has no sky ' + f.sky); }
  for (const kit of Object.values(index.kits)) assert.deepEqual(Object.keys(kit).sort(), [...DRUMS].sort());
});
test('at least 200 patterns, each with its words, its tempo, its difficulty and its drums inside its metre', () => {
  assert(book.all.length >= 200); assert.equal(book.by.size, book.all.length, 'two patterns have one id');
  for (const f of files) for (const p of f.patterns) {
    const at = f.id + '/' + p.id, q = book.get(p.id); assert(/^[a-z0-9-]{3,16}$/.test(p.id), at);
    for (const k of ['name', 'adds', 'why', 'listen']) assert(p[k]?.length > 2 && !/\s\s|\u2014/.test(p[k]), at + ' ' + k);
    assert(p.why.length < 300 && p.listen.length < 170 && p.name.length <= 40, at); assert(p.tempo >= 40 && p.tempo <= 240 && p.level >= 1 && p.level <= 5, at); assert(!p.swing || (p.swing > 50 && p.swing <= 75), at);
    assert([1, 2].includes(q.bars), `${at}: ${q.bars} bars`); assert.equal(q.groups.reduce((a, b) => a + b), q.bar, at); assert(Object.keys(p.drums).length >= 1, at);
    for (const [k, r] of Object.entries(p.drums)) { assert(DRUMS.includes(k), at); assert(/^[xXo.\d\s]+\|?$/.test(r), at + ' ' + r); const c = q.drums[k]; assert(c.some(Boolean), at + ' ' + k + ' is empty'); assert(c.short ? c.length < q.len : c.length === q.len, `${at} ${k}: ${c.length} of ${q.len}`); }
    for (const k of Object.keys(p.names || {})) assert(p.drums[k], at + ' names a drum it has not');
  }
});
test('no two are the same: not the name, not the strokes', () => {
  const names = new Map(), sign = new Map();
  for (const p of book.all) { assert(!names.has(p.name), p.name); names.set(p.name, p.id); const s = [p.whole, p.len, p.bar, JSON.stringify(p.drums), p.swing || 0].join(); assert(!sign.has(s), p.id + ' is ' + sign.get(s)); sign.set(s, p.id); }
});
const at = (p, k) => Array.from({ length: p.len }, (_, s) => s).filter(s => p.drums[k]?.[s % p.drums[k].length]);
test('no two have the same drums at the same steps, whatever their weight or tempo', () => {
  const seen = new Map(); for (const p of book.all) { const s = [p.whole, p.bar, ...Object.keys(p.drums).sort().map(k => k + at(p, k))].join('|'); assert(!seen.has(s), p.id + ' has the strokes of ' + seen.get(s)); seen.set(s, p.id); }
});
test('where there is swing, a stroke is moved by it', () => { for (const p of book.all) if (p.swing) assert(p.whole === 16 && Object.keys(p.drums).some(k => at(p, k).some(s => s % 2)), p.id + ' swings and nobody can hear it'); });
test('the closed hat and the open one, which choke each other, are never struck together', () => { for (const p of book.all) if (!/tambourine|scrape|maracas/i.test(p.names?.hat || '')) { const open = new Set(at(p, 'open')); assert(!at(p, 'hat').some(s => open.has(s)), p.id); } });
test('inside a family it goes from easy to hard, and nothing is before what it comes from', () => {
  for (const f of book.families) { const ids = f.patterns.map(p => p.id); f.patterns.forEach((p, i) => { assert(!i || f.patterns[i - 1].level <= p.level, f.id + ': ' + p.id); for (const id of p.from) assert(ids.indexOf(id) < i, p.id + ' is before ' + id); }); }
});
test('three times the same and then home: a tihai ends on the first beat', () => { const p = book.get('india-tihai'), high = new Set(at(p, 'rim')); for (const from of [1, 7, 13]) for (const s of [0, 2, 3]) assert(high.has((from + s) % 16), from + '+' + s); for (const s of [4, 10, 0]) assert(p.drums.kick[s], 'no landing on ' + s); });
test('every link leads somewhere, nothing comes from itself, and all but the first come from something', () => {
  let roots = 0; for (const p of book.all) { if (!p.from.length) ++roots; for (const id of p.from) { assert(book.get(id), p.id + ' comes from ' + id); assert.notEqual(id, p.id); assert(book.get(id).to.includes(p.id)); } }
  assert(roots <= 12, roots + ' come from nothing');
});
test('the path begins easily, has every pattern once, and nothing before what it comes from', () => {
  assert.equal(new Set(book.path).size, book.all.length); assert.equal(book.path[0].level, 1); const at = new Map(book.path.map((p, i) => [p.id, i]));
  for (const p of book.all) for (const id of p.from) assert(at.get(id) < at.get(p.id), `${p.id} is before ${id}`);
});
test('no name of a company, a machine, a song, a band or a player', () => {
  const words = /\b(TR-?\d+|\d0[89]|roland|korg|yamaha|akai|mpc|linn\w*|oberheim|amen|funky drummer|apache|purdie|bonham|starr|dibango|fela|tony allen|marley|james brown|zeppelin|beatles|levee|rosanna|billie jean|we will rock|blue monday|take five)\b/i;
  for (const f of files) for (const s of [f.name, f.about, ...f.patterns.flatMap(p => [p.name, p.adds, p.why, p.listen, ...Object.values(p.names || {})])]) assert(!words.test(s), s);
});
test('looking for one: by its name, by a word without its accent, by tempo, metre and difficulty', () => {
  assert.match(book.find({ words: 'boom bap' })[0].name, /boom bap/i); assert(book.find({ words: 'cascara' }).some(p => p.id === 'cuba-cascara'));
  assert(book.find({ metre: 'odd' }).length >= 10); assert(book.find({ metre: 'three', level: 1 }).every(p => p.kind === 'three' && p.level === 1)); assert(book.find({ time: 'slow' }).every(p => p.tempo < 85)); assert.equal(book.find({ words: 'zzz' }).length, 0);
  assert.equal(B.TIMES.reduce((n, [time]) => n + book.find({ time }).length, 0), book.all.length); assert.equal(B.METRES.reduce((n, metre) => n + book.find({ metre }).length, 0), book.all.length);
});
test('there is always one like this, and one to go on to', () => {
  for (const p of book.all) { const q = book.like(p.id), n = book.next(p.id); assert(q && q.id !== p.id && !p.from.includes(q.id) && !p.to.includes(q.id), p.id); assert(n && n.id !== p.id, p.id); }
  const done = new Set(book.all.slice(1).map(p => p.id)); assert.equal(book.next(book.all[5].id, id => done.has(id)), book.all[0]);
});
test('how well it was built is kept, and only gets better', () => { B.keep('x', 1); B.keep('x', 3); B.keep('x', 2); assert.equal(B.grade('x'), 3); assert.equal(B.grade('y'), 0); });

// ---------------------------------------------------------------- the coach
const l10n = read('ui/locales/en/studio.ftl');
// (a message as its name and the values it shows: only those it has a place for)
const body = id => new RegExp(`^${id} = ([\\s\\S]*?)(?=^\\S|(?![\\s\\S]))`, 'm').exec(l10n)?.[1];
const t = (id, a = {}) => { const words = body(id); assert(words, 'no words for ' + id); const used = [...new Set([...words.matchAll(/\$(\w+)/g)].map(m => m[1]))]; for (const k of used) assert(a[k] != null && !/undefined|NaN/.test(a[k]), id + ' wants ' + k); return id.replace('stoats-', '') + '(' + used.map(k => k + ': ' + a[k]).join(', ') + ')'; };
const how = { msg: t, name: k => k.toUpperCase() };
const rows = (p, over = {}) => Object.fromEntries(Object.keys({ ...p.drums, ...over }).map(k => [k, over[k] != null ? B.cells(over[k]) : p.drums[k]]));
const bare = p => Object.fromEntries(Object.keys(p.drums).map(k => [k, Array(p.len).fill(null)]));
const hints = (p, mine, swing = 0, last = '') => { const j = Coach.judge(p, mine, swing); return [1, 2, 3].map(n => Coach.hint(p, j, n, { ...how, last })); };
const row = c => Array.from(c, x => (x ? { hit: 'x', loud: 'X', soft: 'o' }[x.tile] + (x.count > 1 ? x.count : '') : '.')).join('') + (c.short ? '|' : '');
const p = book.get('hh-boom-bap'), kick = row(p.drums.kick), first = Coach.order(p)[0];

test('the pattern itself is right in every one of them, and bare it is not', () => {
  for (const q of book.all) { const j = Coach.judge(q, q.drums); assert(j.perfect && j.found === j.of, q.id); assert.equal(Coach.hint(q, j, 1, how), null); const e = Coach.judge(q, bare(q)); assert(e.empty && !e.built && e.found === 0, q.id); }
});
test('a hint that is asked for again gets plainer: never a step at first, and the step in the end', () => {
  for (const q of book.all) { // every pattern, built a stroke at a time by doing what the third hint says
    const mine = bare(q); for (const k of Object.keys(mine)) if (q.drums[k].short) mine[k] = Object.assign(mine[k].slice(0, q.drums[k].length), { short: true });
    let n = 0; for (;;) { const j = Coach.judge(q, mine); const m = Coach.matter(q, j); if (!m) break; const [one, two, three] = hints(q, mine); const at = Coach.place(q, m.s, t);
      if (j.empty || ['missing', 'ghost'].includes(m.kind)) { assert(!one.text.includes(at), q.id + ': ' + one.text); assert(two.text !== one.text && !two.text.includes(at), q.id + ': ' + two.text); }
      assert(three.text.includes(at) && three.plain, q.id + ': ' + three.text); mine[m.drum][m.s] = q.drums[m.drum][m.s]; assert(++n < 200, q.id); }
    assert(Coach.judge(q, mine).perfect, q.id); }
});
test('1. nothing yet: the pulse first, and the drum to begin with', () => { const h = hints(p, bare(p)); assert.match(h[0].text, /coach-pulse/); assert.equal(h[0].hear, first); });
test('2. the snare is there and the kick is not: what the kick does between', () => { const h = hints(p, { ...bare(p), snare: p.drums.snare }); assert.match(h[0].text, /coach-kick/); assert.equal(h[0].hear, 'kick'); });
test('3. a kick a step early, and a step late', () => {
  const s = [...kick].findIndex((c, i) => i && c !== '.' && kick[i - 1] === '.' && kick[i + 1] === '.' || false), at = s < 0 ? [...kick].lastIndexOf('x') : s, put = (from, to) => { const r = [...kick]; r[from] = '.'; r[to] = 'x'; return r.join(''); };
  const q = book.get('rock-first'), k = row(q.drums.kick), i = [...k].findIndex((c, n) => n > 0 && c !== '.'), move = d => { const r = [...k]; r[i] = '.'; r[i + d] = 'x'; return rows(q, { kick: r.join('') }); };
  assert.match(hints(q, move(-1))[0].text, /coach-early/); assert.match(hints(q, move(1))[2].text, /coach-move/); assert(at > 0 && put(at, at - 1));
});
test('4. the right moment on the wrong drum', () => { const q = book.get('rock-first'), r = [...'.'.repeat(q.len)]; q.drums.snare.forEach((c, i) => { if (c) r[i] = 'x'; }); const mine = { ...rows(q, { snare: '.'.repeat(q.len) }), clap: B.cells(r.join('')) }, h = hints(q, mine, 0, 'clap'); assert.match(h[0].text, /coach-other/); assert.match(h[2].text, /other: SNARE/); });
test('5. a kick on the 1 where the 1 is empty', () => { const q = book.all.find(x => x.drums.kick && x.drums.snare !== undefined && !x.drums.kick.some((c, s) => c && s % x.bar === 0)), r = [...row(q.drums.kick)]; r[0] = 'x'; const h = hints(q, rows(q, { kick: r.join('') }), 0, 'kick'); assert.match(h[0].text, /coach-one\(/); assert.match(h[2].text, /coach-take/); });
test('6. one too many', () => { const q = book.get('rock-first'), r = [...row(q.drums.snare)]; r[q.len - 5] = r[q.len - 5] === '.' ? 'x' : r[q.len - 5]; const h = hints(q, rows(q, { snare: '....X..x....X...'.slice(0, q.len) })); assert(['extra', 'late', 'other'].includes(h[0].kind), h[0].text); assert.match(h[2].text, /coach-take|coach-other-is/); });
test('7. a ghost note played as loud as the rest, and one that is missing', () => {
  const q = book.get('funk-ghosts'), k = ['snare', 'hat', 'rim'].find(x => q.drums[x]?.some(c => c?.tile === 'soft')), r = row(q.drums[k]);
  assert.match(hints(q, rows(q, { [k]: r.replace('o', 'x') }))[2].text, /coach-soft-at/); assert.match(hints(q, rows(q, { [k]: r.replace('o', '.') }))[0].text, /coach-ghosts/);
});
test('8. a roll played as one stroke', () => { const q = book.all.find(x => Object.values(x.drums).some(c => c.some(s => s?.count > 1))), k = Object.keys(q.drums).find(x => q.drums[x].some(s => s?.count > 1)), h = hints(q, rows(q, { [k]: row(q.drums[k]).replace(/\d/, '') })); assert.match(h[0].text, /coach-roll/); assert.match(h[2].text, /coach-roll-at/); });
test('9. every stroke is there but it marches, or it limps too much', () => { assert.match(hints(p, p.drums, 48)[0].text, /coach-swing/); assert.match(hints(p, p.drums, -40)[0].text, /coach-straight/); assert(!Coach.judge(p, p.drums, 48).built); });
test('10. the accents are missing: it is the pattern all the same', () => { const q = book.get('rock-first').drums.snare.some(c => c?.tile === 'loud') ? book.get('rock-first') : p, j = Coach.judge(q, rows(q, { snare: row(q.drums.snare).replace(/X/g, 'x') })); assert(j.built && !j.perfect); assert.match(Coach.hint(q, j, 3, how).text, /coach-accent-at/); });
test('what is done is answered: right and how many more, all of a drum, another beat that is good, a near miss', () => {
  const say = (q, mine, edit, known) => Coach.answer(q, Coach.judge(q, mine), { has: true, had: false, ...edit }, { ...how, known })?.text || '';
  const one = [...'.'.repeat(p.len)]; one[0] = 'x'; const a = say(p, { ...bare(p), kick: B.cells(one.join('')) }, { drum: 'kick', s: 0 }); assert.match(a, /coach-right-more/); const next = p.drums.kick.findIndex((c, i) => i && c); assert(!a.includes(Coach.place(p, next, t)), 'it gives a step away: ' + a);
  assert.match(say(p, { ...bare(p), snare: p.drums.snare }, { drum: 'snare', s: 12 }), /coach-row\(/);
  assert.match(say(p, p.drums, { drum: 'kick', s: 0 }, { name: 'Another' }), /coach-known/); const off = [...'.'.repeat(p.len)]; off[5] = 'x'; assert.match(say(p, { ...bare(p), snare: B.cells(off.join('')) }, { drum: 'snare', s: 5 }), /near-late/);
});
test('another pattern of the book is known when it is built', () => { const q = book.get('rock-first'); assert.equal(book.known(B.strokes(q), q.whole, q.len, p.id)?.id, 'rock-first'); assert.equal(book.known(B.strokes(q), q.whole, q.len, 'rock-first'), null); });

console.log(failures ? failures + ' failed' : 'all passed'); process.exit(failures ? 1 : 0);
