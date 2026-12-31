// Exercise the routing that ships in the editor, including layered tracks.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { inspect } = require('../tools/genre-effects.js');
const B = require('../ui/stellate.js'), M = global.window.S88;
const make = (genre, seed = 7) => B.build(null, { genre, seed });
const lanes = tr => tr.patterns.flatMap(p => p.lanes);
const moving = (tr, dst) => lanes(tr).find(l => l.dst === dst && new Set(l.vals).size > 1);
const report = readFileSync(new URL('../docs/GENRE-EFFECTS.tsv', import.meta.url), 'utf8').trim().split('\n');
assert.equal(report.length, B.genres().length + 1);
for (const line of report.slice(1)) {
  const [name, style, seed, a, b, c, chains, destinations, cost, issues, pads, mods] = line.split('\t');
  assert.equal(issues, '—', name);
  const s = make(name, +seed), result = inspect(s);
  assert.deepEqual([...result.issues], [], name);
  assert.equal(result.pads.join(' / '), pads, name);
  assert.equal([...result.mods].sort().join(', ') || '—', mods, name);
  assert.deepEqual([s.band.style, ...result.buses, result.chains.join(' / '), [...result.lanes].sort().join(', '), String(result.load)],
    [style, a, b, c, chains, destinations, cost], 'Refresh tools/genre-effects.js report for ' + name);
  for (const x of B.genre(name).motion || []) {
    const own = s.band.members[x.m], t = own >= 0 ? own : s.tracks.findIndex(tr => tr.name === 'PIANO'); assert(t >= 0, name + ' has no track for ' + x.type); // (a part shared between the hands is the piano's)
    for (const tr of s.tracks.filter((tr, i) => i === (s.tracks[t].playsInto ?? -1) || (i === t && !(tr.playsInto >= 0)) || tr.band?.layer?.of === t)) {
      const idx = tr.inserts.findIndex(ins => ins.type === x.type && ins.band === 'motion');
      assert(idx >= 0, name + ' missing ' + x.type);
      const l = moving(tr, 'INSERT ' + (idx + 1) + ' MIX');
      assert(l, name + ' static ' + x.type);
      assert(l.vals.every(v => v >= Math.round(1.27 * x.low) && v <= Math.round(1.27 * x.high)));
    }
  }
}
for (const name of ['PIANO SONATA', 'GREGORIAN', 'GAMELAN', 'KHYAL', 'STRING QT']) {
  const s = make(name);
  assert.equal(s.buses.length, 1);
  assert(M.isReverbFx(s.buses[0].inserts[0].type) && s.tracks.some(t => t.sends[0]));
}
for (const name of ['DUBSTEP', 'REGGAETON', 'MENTO', 'CALYPSO'])
  assert(!make(name).buses.flatMap(b => b.inserts).some(f => f.type === 'VERBLAB' && Math.round(f.p[4] * .11) === 6), name);
const dub = make('DUB');
assert.deepEqual(dub.buses.map(b => b.inserts[0].type), ['DELAYLAB', 'MODLAB', 'VERBLAB']);
const feedback = moving(dub.tracks[dub.band.members[3]], 'FX A P2');
assert(feedback && Math.max(...feedback.vals) <= Math.round(1.27 * 80));
const acid = make('ACID HOUSE');
assert(moving(acid.tracks[1], 'RESONANCE'));
assert(moving(acid.tracks[acid.band.members[3]], 'SEND A'));
const body = make('ELECTROPOP'), track = body.tracks[2];
assert.deepEqual(track.inserts.map(x => x.type), ['PITCHLAB', 'FILTERLAB', 'FUZZLAB']);
assert(moving(track, 'INSERT 2 P1') && !moving(track, 'INSERT 1 P1'));
const hp = acid.tracks[1].patterns.map(p => p.lanes.find(l => l.dst === 'INSERT 3 P1')).filter(Boolean);
assert(hp.length > 1 && hp[0].vals.at(-1) === hp[1].vals[0] && hp[1].vals.at(-1) === 70);
for (const [from, to] of [['ELECTRO BODY', 'HOUSE'], ['DUB', 'JAZZ'], ['HOUSE', 'PIANO SONATA'],
    ['AMBIENT', 'HOUSE'], ['ACID HOUSE', 'DUB'], ['TRANCE', 'DUBSTEP']]) {
  const source = make(from);
  const mixed = B.moreLike(source, { genre: to, seed: 7, amount: 100 });
  assert.deepEqual([...inspect(mixed).issues], [], from + ' into ' + to);
  if (from === 'DUB') {
    // The delay keeps its bus when Jazz adds its own returns.
    assert.equal(mixed.buses[0].inserts[0].type, 'DELAYLAB');
    assert(lanes(mixed.tracks[3]).some(l => l.dst === 'FX A P2' && l.on));
    assert(lanes(source.tracks[3]).every(l => l.on));
  }
}
const saved = M.dspLoad;
try {
  M.dspLoad = song => ({ bypassed: song.band.pack?.length ? 1 : 0 });
  const reduced = make('ELECTROPOP');
  assert(moving(reduced.tracks[2], 'INSERT 1 P1'));
  assert(!reduced.tracks[2].inserts.some(i => i.type === 'PITCHLAB'));
  M.dspLoad = saved;
  assert.deepEqual([...inspect(reduced).issues], []);
} finally { M.dspLoad = saved; }
console.log('Factory effects report, mix motion, doubles, full chains and DSP rollback passed.');
