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
  const way = into => E.pace([{ start: 0, bars: 8, tempo: [56, 58, 55, 57, 56] }, { start: 8, bars: 8, tempo: 96, into }]).map(([b, x]) => [b, +x.toFixed(3)]);
  assert.deepEqual(way('steps').slice(0, 6), [[0, 0.56], [2, 0.58], [4, 0.55], [6, 0.57], [8, 0.56], [8, 0.96]], 'a way through more than two speeds');
  assert.deepEqual(way(3).slice(0, 5), [[0, 0.56], [2, 0.58], [4, 0.55], [5, 0.56], [8, 0.96]], 'left where the turn starts');
  ok('a new speed is stepped to or led into');
}
{ // a chop on a guitar's neck: the strong strokes ring into the next, the hand stops the soft ones between, and picked strings are left alone
  const chord = (s, v, l = 1) => [60, 64].map(n => ({ s, n, l, v })), bars = [[...chord(0, 100), ...chord(1, 60), ...chord(2, 90), ...chord(3, 60), ...chord(6, 60), ...chord(7, 60)], [...chord(0, 60), { s: 4, n: 70, l: 1, v: 50 }, { s: 5, n: 70, l: 1, v: 50 }, ...chord(6, 60, 2)]];
  E.choked(bars, 8); assert.deepEqual(bars.map(b => b.map(x => x.l)), [[1, 1, .5, .5, 1, 1, .5, .5, .5, .5, .5, .5], [.5, .5, 1, 1, 2, 2]]);
  const lens = (name, part) => { const s = B.build(null, { genre: name, seed: 7 }), t = s.tracks.find(t => t.name === part); return new Set(t.patterns.flatMap(p => [...p.notes, ...(p.subs || []).flatMap(u => u.vars.flatMap(v => v.notes))]).map(x => x.l)); };
  for (const [g, part] of [['SAMBA', 'CAVAQUINHO'], ['SAMBA', 'GUITAR'], ['CHORO', 'CAVAQUINHO'], ['FUNK', 'CHANK GUITAR'], ['DISCO', 'GUITAR']]) { const l = lens(g, part); assert.ok(l.has(0.5) && l.has(1), g + ' ' + part + ' ' + [...l]); }
  for (const [g, part] of [['HUAYNO', 'CHARANGO'], ['SKIFFLE', 'GUITAR'], ['BLUEGRASS', 'GUITAR']]) assert.ok(!lens(g, part).has(0.5), g + ' strums and lets it ring');
  ok('a chop is stopped by the hand, a strum rings');
}
{ // sung syllables have time to be said: the quickest part of a dhrupad gathers, and no step of the song is under 0.21 s
  const s = B.build(null, { genre: 'DHRUPAD', seed: 7 }), top = Math.max(...s.tempo.map(p => p.bpm)); assert.ok(60 / top / 4 >= 0.21, 'a step lasts ' + (60 / top / 4).toFixed(3));
}
{ // a swing someone asks for is the swing they get, however fast the song
  const swing = o => B.build(null, { genre: 'DELTA BLUES', seed: 7, ...o }).swing;
  assert.equal(swing({ swing: 100, bpm: 104 }), 75); assert.equal(swing({ swing: 100, bpm: 180 }), 75); assert.equal(swing({ swing: 40, bpm: 60 }), 60);
  assert.ok(swing({ bpm: 180 }) < swing({ bpm: 80 }), 'the genre\'s own comes nearer to even as it gets faster');
  ok('a swing asked for is left as it is');
}
{ // Gong kebyar's slow part stays slow, and the drums bring the speed back in its last bar, louder as they go
  const s = B.build(null, { genre: 'GONG KEBYAR', seed: 7 }), f = s.band.form.find(x => /PENGAWAK/.test(x.label)), end = f.start + f.bars, slow = s.tempo.filter(p => p.bar >= f.start && p.bar < end).map(p => p.bpm);
  const drums = B.flatten(s, s.tracks.findIndex(t => t.name === 'DRUMS')), loud = l => l.reduce((n, x) => n + x.v, 0) / l.length;
  assert.ok(slow.length > 4 && Math.max(...slow) < Math.min(...slow) * 1.08, 'it breathes, and no more: ' + slow.map(Math.round));
  assert.equal(s.tempo.filter(p => p.bar > end - 1 && p.bar < end).length, 0); assert.ok(s.tempo.find(p => p.bar === end).bpm > slow[0] * 1.6, 'the next part has its own speed');
  for (let b = f.start; b < end - 1; ++b) assert.ok(!drums[b]?.length, 'no drums in the slow part'); const call = drums[end - 1];
  assert.ok(call.length > 6 && loud(call.slice(-4)) > loud(call.slice(0, 4)) && loud(call) > loud(drums[end]) * 0.7, 'the drums call the turn');
  ok('a slow part breathes and stays slow, and the drums call the end of it');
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
