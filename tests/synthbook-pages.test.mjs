// The Synth Book's pages (ui/spl/sounds; docs/SYNTH-BOOK.md): nothing new of the app is without a page, each page's sound and sliders are
// the engine's own, and those written by hand are heard: an effect changes what goes into it, and one of its sliders changes it again.
//   node tests/synthbook-pages.test.mjs [word]    only the pages whose address holds the word are heard
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { list, filterChoices } from '../tools/synthbook/pages.mjs';
import { ready, render } from '../tools/synthbook/bench.mjs';

const read = (/** @type {string} */ f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ok = (/** @type {string} */ s) => console.log('ok   ' + s);
const { pages, things, lacking } = await list(), was = new Set(read('tests/golden/synthbook-lacking.txt').trim().split('\n'));
assert.deepEqual(lacking.map(t => t.key).filter(k => !was.has(k)), [], 'these have no page in the Synth Book: write one in ui/spl/sounds, or name them in the "of" of a page that speaks for them');
assert.equal(new Set(things.map(t => t.key)).size, things.length, 'a thing is in the list twice');
ok(`${pages.length} pages; ${lacking.length} of ${things.length} things still lack one, and none that had one`);
assert.deepEqual(pages.flatMap(p => p.faults.map(f => p.id + ' ' + f)), []);
ok('every sound and every slider is there in the engine');

const { M, Play } = await ready(), word = process.argv[2] || '', far = (/** @type {Float32Array} */ a, /** @type {Float32Array} */ b) => { let d = 0, n = 0; for (let i = 0; i < a.length; ++i) { d += Math.abs(a[i] - b[i]); n += Math.abs(a[i]); } return d / (n || 1); };
// The Lab picker and the patch filter list have different orders. Check
// the actual solver selected by each page, including the Lab-only ones.
const source = read('ui/spl/libraries/labs/filters.spl');
const solvers = JSON.parse(source.split('def solvers()')[1].match(/\[[^\]]+\]/)[0]);
const choices = filterChoices(M), heard = new Set(), taught = new Set();
await import('../ui/synthbook/desk.js');
const desk = window.S88SynthbookDesk;
const index = JSON.parse(read('ui/synthbook/pages/index.json'));
const chapters = Object.fromEntries(index.map((/** @type {{ id: string }} */ s) => [s.id, JSON.parse(read('ui/synthbook/pages/' + s.id + '.json'))]));
const all = Object.values(chapters).flatMap(c => Object.values(c)).filter(p => p.pins);
assert.ok(all.filter(p => /listen for the/i.test(p.say)).length <= all.length / 8);
for (const s of index) for (const row of s.pages) {
  const [key, title, sound, of] = row;
  const p = chapters[s.id][key];
  assert.deepEqual([title, sound, of], [p.title, p.sound, p.of || []], key);
  for (const name of of) {
    assert.ok(desk.names(row).includes(name), name);
    if (choices.includes(name)) {
      const solver = solvers[choices.indexOf(name)];
      assert.ok(!heard.has(solver), 'two pages for ' + name);
      heard.add(solver);
    }
  }
  if (p.pins && p.riff) {
    const notes = Play.notesOf(p.riff).notes, keys = new Set(notes.map((/** @type {{ n: number }} */ n) => n.n));
    if (/\bchords?\b/i.test(p.say)) assert.ok(p.riff.includes('+'), title);
    if (s.id === 'table' || sound.startsWith('op:WILD.') || s.id === 'skins' && !/TIMPANI|gm-drums/.test(sound)) {
      assert.ok(keys.size <= (sound.startsWith('op:HAND.') ? 2 : 1), title + ' needs a rhythm');
    }
    if (/^op:(GUITAR\.(BASS|FRETLESS|SLAP|UPRIGHT)|PHYS.ARCO BASS|BRASS\.(TUBA|TROMBONE))$/.test(sound)) assert.ok(Math.max(...keys) <= 43, title);
    if (/^op:.*(VIOLINS|MANDOLIN|UKULELE|RECORDER|OCARINA|PAN PIPES|MUSIC BOX)$/.test(sound)) assert.ok(Math.min(...keys) >= 60 && Math.max(...keys) <= 84, title);
  }
  if (p.sound !== 'effect:FILTERLAB') continue;
  const slot = Math.round(p.set.kind1 * (solvers.length - 1) / 100);
  assert.equal(p.set.kind2, 0);
  assert.ok(of.includes(choices[slot]), title);
  assert.ok(!taught.has(solvers[slot]), title + ' repeats a solver');
  taught.add(solvers[slot]);
}
assert.deepEqual(heard, new Set(solvers.slice(1)));
// Even folded variants must still work at their actual picker positions.
if (!word || word === 'filters') {
  const page = chapters.filters['low-pass-ladder'];
  const dry = (await render(await Play.through(page, { on: false }), 2.5)).l;
  for (let i = 1; i < solvers.length; ++i) {
    const kind1 = Math.round(100 * i / (solvers.length - 1));
    // Avoid the neutral center on bell, tilt and flange.
    const shape = ['filter:PEAK', 'filter:TILT', 'filter:FLANGE'].includes(choices[i]) ? { shape1: 85 } : {};
    const song = await Play.through(page, { set: { kind1, cutoff: 51, resonance: 47, drive: 20, ...shape } });
    const wet = (await render(song, 2.5)).l;
    assert.ok(wet.some(x => Math.abs(x) > .003) && far(dry, wet) > .05, choices[i]);
  }
}
const top = (/** @type {Float32Array} */ a) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
for (const id of pages.map(p => p.id).filter(i => i.includes(word))) {
  const [s, k] = id.split('/'), p = chapters[s][k];
  if (p.pins) {
    await desk.openPage(id);
    assert.equal(desk.dials.length, 3, id);
    assert.deepEqual(desk.dials.map((/** @type {{ name: string }} */ q) => q.name), Object.keys(p.pins), id);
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
    const tune = await Play.riff({ ...p, play: { riff: p.riff, bpm: p.bpm || 100 } }), at = async (/** @type {Record<string, number>} */ set) => (await render(await Play.song(p, { set, ...tune }), 2)).l, was = await at({}), all = await Play.settings(p.sound, p.set || {}); let moved = 0;
    assert.ok(top(was) > 0.01, id + ' is silent');
    for (const d of Object.keys(p.dials)) { const f = far(was, await at({ [d]: all.find((/** @type {{ name: string }} */ q) => q.name === d).now > 50 ? 0 : 100 })); if (f < 0.02) console.log(`     ${id}: ${d} is hardly heard (${f.toFixed(3)})`); else ++moved; }
    assert.ok(moved >= 2, id + ' has sliders that change nothing');
  } else continue;
  ok(id + ' is heard');
}
