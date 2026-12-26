// What a band does together (ui/generators/ensemble.js): how strings ring on, and how it comes to a new speed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { band } from '../tools/genre_songs.mjs';

const require = createRequire(import.meta.url), E = require('../ui/generators/ensemble.js'), B = band();
const ok = s => console.log('ok   ' + s), C = [0, 4, 7], F = [0, 5, 9];

{ // one table of strings and frets: the engine's
  const h = fs.readFileSync(new URL('../src/stellate88/GuitarTables.h', import.meta.url), 'utf8');
  const engine = Object.fromEntries([...h.matchAll(/\{ "([A-Z]+)",\s+\d+, \{ ([^}]*) \}, [\d.]+, (\d+)/g)].map(m => [m[1].toLowerCase(), [m[2].split(',').map(Number), +m[3]]]).reverse());
  for (const [k, v] of Object.entries(E.COURSES)) assert.deepEqual(v, engine[k], k + ' is strung and fretted as the engine has it');
  ok('strings and frets are the engine\'s');
}
{ // a string rings until it is played again, and a stopped one until the chord changes
  const row = l => l.map(([s, n, len = 1, o = 0]) => ({ s, n, l: len, o })), chord = b => (b % 2 ? F : C);
  const play = (bars, sound = 'Steel guitar, model') => { const h = bars.map(row); E.ringing({ hands: [h], sound, N: 16, chord }); return h.map(l => l.map(x => x.l)); };
  assert.deepEqual(play([[[0, 60, 1, 14], [4, 60]], [[0, 65]]])[0], [4, 12], 'a key struck again rings until it is');
  assert.deepEqual(play([[[0, 60, 8], [4, 60]], []])[0], [4, 12], 'and one written too long no further');
  assert.deepEqual(play([[[0, 40], [4, 41]], []])[0], [3, 12], 'for another key the finger is on the string a sixteenth before: a note still held would make it a slur');
  assert.deepEqual(play([[[8, 64]], [[4, 53]], []])[0], [8], 'an open E is not in F: it stops there');
  assert.deepEqual(play([[[8, 60]], [[4, 53]]], 'Harp, model')[0], [24], 'a harp\'s C is, and rings over the bar line');
  ok('strings ring until they are played again, or the hand moves');
}
{ // to a new speed: a step, the bar before, or as many bars as it says
  const at = into => E.pace([{ start: 0, bars: 16 }, { start: 16, bars: 8, tempo: 70, into }]).map(([b, x]) => [b, +x.toFixed(2)]);
  assert.deepEqual(at(undefined).slice(0, 4), [[0, 1], [15, 1], [16, 0.7], [16, 0.7]], 'a change this size is led into');
  assert.deepEqual(at('steps').slice(0, 3), [[0, 1], [16, 1], [16, 0.7]]);
  assert.deepEqual(at(4).slice(0, 3), [[0, 1], [12, 1], [16, 0.7]]);
  assert.ok(!E.leadsIn(2) && !E.leadsIn(0.5) && !E.leadsIn(1.5) && !E.leadsIn(1.05) && E.leadsIn(1.3));
  ok('a new speed is stepped to or led into');
}
{ // the built songs: a finale gathers, a player's strings ring over a pattern's end, and one key sounds one thing at a time in the notes
  const speed = (name, label) => { const s = B.build(null, { genre: name, seed: 7 }); let b = 0; const l = []; for (const x of s.sections) { const n = s.scenes.find(q => q.id === x.scene).name; if (n.startsWith(label)) l.push([b, b + x.bars]); b += x.bars; }
    const read = (at, after) => { let i = -1; s.tempo.forEach((p, k) => { if (after ? p.bar <= at : p.bar < at) i = k; }); const p = s.tempo[Math.max(0, i)], q = s.tempo[i + 1]; return q && q.bar > p.bar ? p.bpm + (q.bpm - p.bpm) * (at - p.bar) / (q.bar - p.bar) : p.bpm; };
    return [read(l[0][0], true), read(l[l.length - 1][1] - 1, false)]; };
  for (const [name, label] of [['SON CUBANO', 'MONTUNO'], ['DHRUPAD', 'JHALA'], ['RAGA', 'JHALA'], ['SIZHU', 'VERY QUICK'], ['OTTOMAN', 'FOURTH']]) { const [a, z] = speed(name, label); assert.ok(z > a, name + ' gathers in its ' + label + ': ' + a + ' to ' + z); }
  const s = B.build(null, { genre: 'DELTA BLUES', seed: 7 }), hands = s.tracks.filter(t => /THUMB|GUITAR/.test(t.name));
  assert.ok(hands.some(t => t.patterns.some(p => p.notes.some(x => x.s + x.l > p.len))), 'strings ring over the end of a pattern');
  for (const t of hands) for (const p of t.patterns) for (const x of p.notes) for (const y of p.notes) assert.ok(!(y.n === x.n && y.s > x.s && x.s + x.l > y.s), t.name + ' has ' + x.n + ' twice at once');
  ok('finales gather, strings ring over a pattern\'s end, one key at a time');
}
