// SOUNDS LIKE THIS ONE: the fingerprints (ui/alike-ear.js), and whether what is near by them is near to the ear
// (ui/alike.js), with sounds really played in the engine. node tools/judge_alike.mjs prints the numbers of the last part.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { app, jobsOf, measure } from '../tools/make_alike.mjs';
import { judge } from '../tools/judge_alike.mjs';

const kit = await app(), { S88Alike: Alike, S88Audition: Audition, S88SoundKinds: SK, S88Library: Lib, S88Ops: O } = window;
const file = JSON.parse(readFileSync(new URL('../ui/presets/alike.json', import.meta.url)));
await import('../ui/alike-ear.js');
const Ear = window.S88AlikeEar;
await Alike.ready();
const clone = x => JSON.parse(JSON.stringify(x)), song = s => JSON.parse(kit.M.songForEngine(s));

// ---- the file: one number for each name, and every sound of the library as it is now
assert.deepEqual(Alike.NAMES, Ear.NAMES);
assert.equal(file.scale.length, Ear.NAMES.length);
const jobs = await jobsOf(kit), silent = new Set(file.silent.map(x => x.slice(0, -5)));
for (const j of jobs) assert(Alike.of(j.id) || silent.has(j.id), j.id + ' has no fingerprint: node tools/make_alike.mjs');
assert.equal(jobs.map(j => silent.has(j.id) ? '' : j.hash).sort().join(''), file.hashes.match(/.{5}/g).sort().join(''), 'a sound has changed: node tools/make_alike.mjs');

// ---- loudness is not in it, and silence has none
const rate = 48000, tone = (hz, fall, loud) => Float32Array.from({ length: rate * 2 }, (_, i) => {
  const t = i / rate;
  return loud * Math.exp(-t * fall) * [1, 2, 3, 4, 5].reduce((sum, k) => sum + Math.sin(2 * Math.PI * hz * k * t) / k, 0) / 3;
});
const heard = (x, how) => Ear.measure(x, x, rate, how);
const loud = heard(tone(220, 2, 0.8)), soft = heard(tone(220, 2, 0.02));
loud.print.forEach((v, i) => assert(Math.abs(v - soft.print[i]) < 0.02, Ear.NAMES[i] + ' changes with loudness'));
assert(Math.abs(loud.loud - soft.loud - 20 * Math.log10(40)) < 0.1);
assert.equal(heard(new Float32Array(rate)), null);
assert(heard(tone(220, 2, 1)).print[Ear.NAMES.indexOf('length')] > heard(tone(220, 20, 1)).print[Ear.NAMES.indexOf('length')]);

// ---- the same measurement twice is the same, and what is in the file
const some = jobs.filter((j, i) => i % 200 === 7);
const again = await measure(some);
for (const j of some) assert.deepEqual(Alike.packed(again.get(j.id).print), [...Buffer.from(file.prints, 'base64').subarray(...place(j.id))], j.id);
function place(id) {
  let k = 0;
  for (const [, start, names] of file.sounds) for (const n of names.split(' ')) { if (start + n === id) return [k * file.scale.length, (k + 1) * file.scale.length]; ++k; }
}

// ---- a sound that is changed a little finds the one it was
const patches = jobs.filter(j => /^patches:/.test(j.id) && j.sort === 'note' && Array.isArray(j.song.tracks[0].patch.ops)).filter((_, i) => i % 9 === 4);
const changes = {
  'softer by half': p => { p.level = (p.level ?? 100) * 0.5; },
  'its filter a little lower': p => { p.cut = Math.max(20, (p.cut ?? 127) - 8); },
  /** @param {{ instrument?: unknown, ops: { env?: { r: number } }[] }} p @param {{ song: { tracks: [{ patterns: [{ notes: [{ l: number }] }] }] } }} j */
  'longer release or hold': (p, j) => {
    // Native instruments own their decay. Delay key-up instead.
    if (p.instrument) {
      const note = j.song.tracks[0].patterns[0].notes[0];
      note.l = Math.round(note.l * 1.35);
    } else for (const o of p.ops) if (o.env) o.env.r = Math.round(o.env.r * 1.35);
  },
  'five keys higher': (p, j) => { j.note += 5; j.song.tracks[0].patterns[0].notes[0].n += 5; },
  'five keys lower': (p, j) => { j.note -= 5; j.song.tracks[0].patterns[0].notes[0].n -= 5; }
};
const copies = Object.entries(changes).flatMap(([name, change]) => patches.map(j => {
  const copy = { ...clone(j), id: name + '|' + j.id };
  change(copy.song.tracks[0].patch, copy);
  return copy;
}));
const got = await measure(copies), rank = {};
for (const c of copies) {
  const [name, id] = c.id.split('|'), from = Alike.point(got.get(c.id).print, 'note', c.note);
  const far = Alike.between(from, Alike.of(id));
  (rank[name] ??= []).push(1 + Alike.ids().filter(x => x !== id && Alike.between(from, Alike.of(x)) < far).length);
}
const part = (l, most) => l.filter(r => r <= most).length / l.length;
for (const [name, l] of Object.entries(rank)) {
  console.log('  ' + name + ': the one it came from is first for ' + Math.round(part(l, 1) * 100) + '%, in the first ten for ' + Math.round(part(l, 10) * 100) + '% of ' + l.length);
  assert(part(l, 10) >= 0.85, name);
}

// ---- the words are true: what is made darker, shorter or slower is said to be
const saw = ops => Audition.probe(() => [O.set(['tracks', 0, 'patch'], kit.M.patch({ name: 'SAW', algo: 11, filter: 1, cut: 90, ops: [kit.M.op({ type: 'OSC', wave: 2, env: { a: 2, d: 600, s: 80, r: 200 }, ...ops })] }))], { note: 48 });
const made = { plain: saw({}), short: saw({ env: { a: 2, d: 120, s: 0, r: 60 } }), slow: saw({ env: { a: 700, d: 600, s: 80, r: 200 } }), dark: saw({}) };
made.dark.tracks[0].patch.cut = 60;
const said = await measure(Object.entries(made).map(([id, s]) => ({ id, sort: 'note', note: 48, song: song(s) })));
const at = id => Alike.point(said.get(id).print, 'note', 48), first = id => Alike.words(at('plain'), at(id)).map(w => w[0]);
assert(first('dark').includes('darker'), 'dark: ' + first('dark'));
assert(first('short').includes('shorter'), 'short: ' + first('short'));
assert(first('slow').includes('slower to start'), 'slow: ' + first('slow'));
assert.deepEqual(Alike.words(at('plain'), at('plain')), []);

// ---- a file somebody drops: the drum itself, as it is recorded, finds the one in the library
for (const ref of ['STD SNARE', 'STD KICK', 'TRIANGLE', 'SEASHORE', 'POWER HAT', 'CONGA']) {
  const s = kit.M.samples.find(x => (x.group || x.name) === ref), x = Float32Array.from(s.data || await kit.M.sampleData(s));
  const list = Alike.nearest(Alike.point(Ear.measure(x, x, s.rate).print), { most: 5 });
  const id = Lib.items().find(i => i.kind === 'recordings' && i.ref === ref).id;
  assert(list.slice(0, 3).some(l => l.id === id || /^pad:/.test(l.id)) && Alike.between(Alike.point(Ear.measure(x, x, s.rate).print), Alike.of(id)) < 0.8, ref + ' finds ' + list.map(l => l.id));
}

// ---- strangers are far, and neighbours are nearer than strangers
const far = (a, b) => Alike.between(Alike.of(a), Alike.of(b));
for (const [a, near, stranger] of [
  ['patches:grand-piano-sampled', 'gm:acoustic-grand', 'patches:violin-model'], ['patches:violin-sampled', 'gm:violin', 'patches:sub-bass'],
  ['patches:trumpet-sampled', 'gm:trumpet', 'patches:kalimba-sampled'], ['recordings:std-kick', 'recordings:room-kick', 'recordings:std-hat'],
  ['recordings:std-hat', 'recordings:room-hat', 'patches:warm-pad-sampled'], ['kits:standard-kit-sampled', 'kits:room-kit-sampled', 'kits:chip-kit']
]) assert(far(a, near) < far(a, stranger) * 0.7, a + ': ' + near + ' ' + far(a, near).toFixed(2) + ', ' + stranger + ' ' + far(a, stranger).toFixed(2));

// ---- steering: everything found is further that way, and a kind is kept to
for (const way of Object.keys(Alike.WAYS)) {
  const l = Alike.nearest(Alike.of('patches:poly-synth'), { toward: [way], kind: 'instruments', most: 12 });
  assert(l.length > 3, way + ' finds ' + l.length);
  for (const x of l) assert(x.words.some(w => w[0] === way) && Alike.kindOf(x.id) === 'instruments', way + ': ' + x.id);
}
assert(!Alike.nearest(Alike.of('patches:poly-synth'), { not: 'patches:poly-synth' }).some(x => x.id === 'patches:poly-synth'));

// ---- over the whole library
const { numbers, ranks } = judge(Alike);
// General MIDI uses models and synths. Compare neighbors with chance.
assert(numbers['note family'] > 3.5 * numbers['note chance'] && numbers['hit family'] > 7 * numbers['hit chance'], JSON.stringify(numbers));
// (0.7 while General MIDI's were the same recordings as their namesakes)
assert(part(ranks, 10) > 0.55, 'the same instrument in another library');
console.log('alike: ' + Alike.ids().length + ' sounds; of ten found, of the same family: ' + Math.round(numbers['note family'] * 100) + '% (chance ' + Math.round(numbers['note chance'] * 100) + '%), drums ' + Math.round(numbers['hit family'] * 100) + '% (' + Math.round(numbers['hit chance'] * 100) + '%)');
process.exit(0);
