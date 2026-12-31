// The Synth Book's pages (ui/spl/sounds; docs/SYNTH-BOOK.md): nothing new of the app is without a page, each page's sound and sliders are
// the engine's own, and those written by hand are heard: an effect changes what goes into it, and one of its sliders changes it again.
//   node tests/synthbook-pages.test.mjs [word]    only the pages whose address holds the word are heard
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { list } from '../tools/synthbook/pages.mjs';
import { ready, render } from '../tools/synthbook/bench.mjs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ok = s => console.log('ok   ' + s);
const { pages, things, lacking } = await list(), was = new Set(read('tests/golden/synthbook-lacking.txt').trim().split('\n'));
assert.deepEqual(lacking.map(t => t.key).filter(k => !was.has(k)), [], 'these have no page in the Synth Book: write one in ui/spl/sounds, or name them in the "of" of a page that speaks for them');
assert.equal(new Set(things.map(t => t.key)).size, things.length, 'a thing is in the list twice');
ok(`${pages.length} pages; ${lacking.length} of ${things.length} things still lack one, and none that had one`);
assert.deepEqual(pages.flatMap(p => p.faults.map(f => p.id + ' ' + f)), []);
ok('every sound and every slider is there in the engine');

const { M, Play } = await ready(), word = process.argv[2] || '', far = (a, b) => { let d = 0, n = 0; for (let i = 0; i < a.length; ++i) { d += Math.abs(a[i] - b[i]); n += Math.abs(a[i]); } return d / (n || 1); };
// The Lab picker and the patch filter list have different orders. Check
// the actual solver selected by each page, including the Lab-only ones.
const source = read('ui/spl/libraries/labs/filters.spl');
const solvers = JSON.parse(source.split('def solvers()')[1].match(/\[[^\]]+\]/)[0]);
const heard = new Set();
for (const p of Object.values(JSON.parse(read('ui/synthbook/pages/filters.json')))) {
  if (p.sound !== 'effect:FILTERLAB' || !p.pins) continue;
  const solver = solvers[Math.round(p.set.kind1 * (solvers.length - 1) / 100)];
  assert.equal(p.set.kind2, 0);
  if (M.FILTERS[solver]) assert.ok(p.of.includes('filter:' + M.FILTERS[solver]), p.title);
  heard.add(solver);
}
assert.deepEqual(heard, new Set(solvers.slice(1)));
await import('../ui/synthbook/desk.js');
const desk = window.S88SynthbookDesk;
const top = a => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
for (const id of pages.map(p => p.id).filter(i => i.includes(word))) {
  const [s, k] = id.split('/'), p = JSON.parse(read(`ui/synthbook/pages/${s}.json`))[k];
  if (p.pins) {
    await desk.openPage(id);
    assert.equal(desk.dials.length, 3, id);
    assert.deepEqual(desk.dials.map(q => q.name), Object.keys(p.pins), id);
    for (const q of desk.dials) {
      const [value] = p.pins[q.name];
      assert.ok(value >= q.lo && value <= q.hi && Number.isFinite(q.now) && value !== q.now, id + ' ' + q.name);
      desk.turn(q.name, value);
      assert.equal(desk.stands(q), value);
      desk.turn(q.name, q.now);
    }
  }
  if (Play.works(p.sound)) {
    const at = async o => (await render(await Play.through(p, o), 2.5)).l, wet = await at({}), dry = await at({ on: false });
    assert.ok(top(dry) > 0.01 && top(wet) > 0.003, id + ' is silent'); assert.ok(far(dry, wet) > 0.05, id + ' changes nothing: ' + far(dry, wet));
    const all = await Play.settings(p.sound, p.set || {}); let moved = 0;
    for (const d of Object.keys(p.dials)) { const q = all.find(x => x.name === d), to = q.now - q.lo > (q.hi - q.lo) / 2 ? q.lo : q.hi; const f = far(wet, await at({ set: { [d]: to } })); if (f < 0.02) console.log(`     ${id}: ${d} at ${to} is hardly heard (${f.toFixed(3)})`); else ++moved; }
    assert.ok(moved >= 2, id + ' has sliders that change nothing');
  } else if (/^ops?:/.test(p.sound) || p.pins && p.sound.startsWith('patches:')) {
    const { notes, len, bpm } = await Play.riff({ ...p, play: { riff: p.riff, bpm: p.bpm || 100 } }), got = await render(await Play.song(p, { set: p.set, notes, len, bpm }), 3);
    assert.ok(top(got.l) > 0.01, id + ' is silent');
  } else if (p.sound.startsWith('thing:')) {
    const tune = await Play.riff({ ...p, play: { riff: p.riff, bpm: p.bpm || 100 } }), at = async set => (await render(await Play.song(p, { set, ...tune }), 2)).l, was = await at({}), all = await Play.settings(p.sound, p.set || {}); let moved = 0;
    assert.ok(top(was) > 0.01, id + ' is silent');
    for (const d of Object.keys(p.dials)) { const f = far(was, await at({ [d]: all.find(q => q.name === d).now > 50 ? 0 : 100 })); if (f < 0.02) console.log(`     ${id}: ${d} is hardly heard (${f.toFixed(3)})`); else ++moved; }
    assert.ok(moved >= 2, id + ' has sliders that change nothing');
  } else continue;
  ok(id + ' is heard');
}
