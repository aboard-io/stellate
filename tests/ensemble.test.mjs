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
  // a run handed to the harp is a tune: it is held as written, where the same notes in a broken chord ring
  const run = [row([[0, 60, 2], [2, 64, 2], [4, 67, 2]]), []], secs = [{ start: 0, bars: 2, own: { lead: ['rhythm'] } }], tune = E.handed(run, secs, 'rhythm', [48, 84]);
  E.ringing({ hands: [tune], sound: 'Harp, model', N: 16, chord: () => C }); assert.deepEqual(tune[0].map(x => x.l), [2, 2, 2]);
  E.ringing({ hands: [run], sound: 'Harp, model', N: 16, chord: () => C }); assert.ok(run[0].every(x => x.l > 8), 'a chord rings');
  ok('strings ring until they are played again, or the hand moves');
}
{ // however long a string was written, the hand that leaves it stops it; and a caller plays his bar and no other
  const h = [[{ s: 14, n: 41, l: 6 }], []], g = [[{ s: 14, n: 41, l: 6 }], [{ s: 8, n: 60, l: 1 }]], open = [[{ s: 14, n: 64, l: 6 }], [{ s: 8, n: 60, l: 1 }]], chords = z => b => b ? z : C.concat(5);
  E.ringing({ hands: [h], sound: 'Steel guitar, model', N: 16, chord: () => C }); assert.equal(h[0][0].l, 2, 'into a bar of rest'); E.ringing({ hands: [g], sound: 'Steel guitar, model', N: 16, chord: chords([2, 7, 11]) }); assert.equal(g[0][0].l, 2, 'into another chord');
  E.ringing({ hands: [open], sound: 'Steel guitar, model', N: 16, chord: chords([4, 7, 11]) }); assert.ok(open[0][0].l > 6, 'an open string that is in it rings on');
  const secs = [{ start: 0, bars: 4, calls: ['drums'] }, { start: 4, bars: 2 }], bars = Array.from({ length: 6 }, () => [{ s: 0 }]), in_ = (n, l = secs) => E.seated(bars, l, n).map(b => b.length);
  assert.deepEqual(in_('drums'), [0, 0, 0, 1, 1, 1]); assert.deepEqual(in_('bass'), [1, 1, 1, 1, 1, 1]);
  assert.deepEqual(in_('drums', [{ ...secs[0], with: ['bass', 'drums'] }, secs[1]]), [1, 1, 1, 1, 1, 1], 'with the others all through, if it says so'); assert.deepEqual(in_('lead', [{ ...secs[0], with: ['bass'] }, secs[1]]), [0, 0, 0, 0, 1, 1]);
  ok('a string stops where the hand leaves it, and a caller comes in for the last bar');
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
{ // a strummer's soft strokes: those between the beats are stopped by the left hand, and the rest are as written
  const chord = (s, v) => [55, 60, 64, 67].map(n => ({ s, n, l: 1, v })), bars = [[...chord(0, 100), ...chord(1, 60), ...chord(2, 90), ...chord(3, 60), ...chord(6, 60), ...chord(7, 60)], [...chord(0, 100), ...chord(1, 95), ...chord(4, 90), ...chord(6, 60)]], many = E.strummed(bars, 8), at = (s, b = 0) => bars[b].filter(x => x.s === s);
  assert.equal(many, 3); assert.deepEqual([...new Set(bars[0].filter(x => x.hush).map(x => x.s))], [1, 3, 7]); assert.deepEqual([0, 1, 2, 3, 6, 7].map(s => at(s).length), [4, 4, 4, 4, 4, 4], 'every stroke has its strings');
  assert.ok(at(1)[0].v < 60 && at(6)[0].v === 60 && at(0)[0].v === 100); assert.ok(bars[0].every(x => x.l === 1), 'a hand dulls and shortens the ring: it does not cut the note');
  assert.ok(at(1, 1).every(x => !x.hush && x.v === 95) && at(6, 1).length === 4, 'a bar with no choke in it is left whole, whatever the bar before has');
  const even = [[...chord(0, 100), ...chord(2, 60), ...chord(4, 100)]], was = JSON.stringify(even); E.strummed(even, 8); assert.equal(JSON.stringify(even), was, 'nothing between the beats: nothing is changed');
  // the damping is where the stroke is, in the pattern as it will be played: moved, in its own bar, and under a SUB
  const p = { len: 16, notes: [{ s: 3, n: 60, hush: 1 }, { s: 3, n: 64, hush: 1 }, { s: 9, n: 60, hush: 1 }, { s: 13, n: 60, hush: 1 }, { s: 14, n: 60 }], subs: [{ s: 8, len: 8, lo: 60, hi: 64, vars: [{ notes: [] }, { notes: [{ s: 1, n: 0, hush: 1 }, { s: 5, n: 4 }] }] }] };
  E.offBeats(p, false); assert.deepEqual([...E.hushed(p)].sort((a, b) => a - b), [2, 9], 'where both ways choke, and the one that moved'); assert.ok(!JSON.stringify(p).includes('hush'));
  const either = { notes: [{ s: 1, n: 60, v: 51, hush: 60 }, { s: 3, n: 60, v: 51, hush: 60 }], subs: [{ s: 0, len: 2, lo: 0, hi: 127, vars: [{ notes: [] }, { notes: [{ s: 1, n: 60, v: 60 }] }] }] }; assert.deepEqual([...E.hushed(either)], [3]); assert.deepEqual(either.notes.map(x => x.v), [60, 51], 'one that rings in another way rings in all, and is as loud as it was');
  assert.equal(E.hushed(p), null);
  const damped = (name, part) => { const s = B.build(null, { genre: name, seed: 7 }), t = s.tracks.find(t => t.name === part); return t.patterns.some(p => (p.lanes || []).some(l => l.dst === 'OP A DAMP' && l.vals.some(v => v >= 0 && v < 64))); };
  for (const [g, part] of [['FUNK', 'CHANK GUITAR'], ['DISCO', 'GUITAR']]) assert.ok(damped(g, part), g + ' ' + part);
  for (const [g, part] of [['SAMBA', 'CAVAQUINHO'], ['CHORO', 'CAVAQUINHO'], ['HUAYNO', 'CHARANGO'], ['SKIFFLE', 'GUITAR'], ['BLUEGRASS', 'GUITAR'], ['SURF', 'GUITAR']]) if (B.build(null, { genre: g, seed: 7 }).tracks.some(t => t.name === part)) assert.ok(!damped(g, part), g + ' strums and lets it ring');
  ok('a strummer has more than one stroke');
}
{ // a swung off-beat moves to the eighth: a chord and what a SUB may play there all together, a run not at all
  const at = l => l.notes.map(x => [x.s, x.n]), n = (s, n, o) => ({ s, n, ...(o ? { o } : {}) }), sub = (s, len, ...ways) => ({ s, len, lo: 0, hi: 127, vars: [{ notes: [] }, ...ways.map(notes => ({ notes }))] });
  const p = { notes: [n(3, 60), n(3, 64), n(6, 60), n(7, 62)] }; E.offBeats(p, false); assert.deepEqual(at(p), [[2, 60], [2, 64], [6, 60], [7, 62]]);
  const spread = { notes: [n(3, 60), n(3, 64, 12), n(3, 67, 24), n(7, 60, 33), n(7, 64, 34)] }; E.offBeats(spread, false); assert.deepEqual(at(spread), [[2, 60], [2, 64], [2, 67], [7, 60], [7, 64]], 'a strum is spread over its strings, and moves as one; a third of a beat stays');
  // a SUB's notes are written from its corner. This one has the bar's second half: a stroke at its step 3 is at 11
  const line = { notes: [n(2, 60), n(11, 62)], subs: [sub(8, 8, [n(3, 64), n(3, 67, 24)], [n(2, 60), n(3, 62)])] }; E.offBeats(line, false);
  assert.deepEqual([at(line), at(line.subs[0].vars[1]), at(line.subs[0].vars[2])], [[[2, 60], [10, 62]], [[2, 64], [2, 67]], [[2, 60], [3, 62]]], 'each way by what is heard with it');
  const kit = { notes: [n(3, 0), n(3, 1), n(2, 1)] }; E.offBeats(kit, true); assert.deepEqual(at(kit), [[2, 0], [2, 1]]);
  const kicks = { notes: [n(2, 0), n(10, 1)], subs: [sub(8, 8, [n(3, 0)], [n(2, 0), n(3, 0)])] }; E.offBeats(kicks, true);
  assert.deepEqual([at(kicks), at(kicks.subs[0].vars[1]), at(kicks.subs[0].vars[2])], [[[2, 0], [10, 1]], [[2, 0]], [[2, 0]]], 'a kick at 2 takes nothing from a fill in the second half; a double in the fill goes');
  ok('a chord on an off-beat moves whole');
}
{ // sung syllables have time to be said: the quickest part of a dhrupad gathers, and no step of the song is under 0.21 s
  // (a step's own length in time as it is sung, at the speeds the genre is made at: its middle, and a quarter either way)
  const g = B.genre('DHRUPAD'); for (const bpm of [g.bpm, Math.round(g.bpm * 0.9), Math.round(g.bpm * 1.1)]) { const s = B.build(null, { genre: 'DHRUPAD', seed: 7, bpm }), voice = s.tracks.findIndex(t => /VOICE|SING|VOX/i.test(t.name)), top = Math.max(...s.tempo.map(p => p.bpm)), l = (B.flatten(s, voice) || []).flatMap(b => b || []).map(x => x.l);
    assert.ok(voice >= 0 && l.length > 20 && Math.min(...l) * 15 / top >= 1 / 6, 'at ' + bpm + ' the shortest syllable lasts ' + (Math.min(...l) * 15 / top).toFixed(3)); }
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
  for (const [name, label] of [['SON CUBANO', 'MONTUNO'], ['DHRUPAD', 'JOR'], ['RAGA', 'JHALA'], ['SIZHU', 'VERY QUICK'], ['OTTOMAN', 'FOURTH']]) { const [a, z] = speed(name, label); assert.ok(z > a, name + ' gathers in its ' + label + ': ' + a + ' to ' + z); }
  const s = B.build(null, { genre: 'DELTA BLUES', seed: 7 }), hands = s.tracks.filter(t => /THUMB|GUITAR/.test(t.name));
  assert.ok(hands.some(t => t.patterns.some(p => p.notes.some(x => x.s + x.l > p.len))), 'strings ring over the end of a pattern');
  // (over the whole song, where a pattern follows itself or another, and as they are placed, a hair early or late)
  for (const t of hands) { let from = 0; const l = []; for (const x of s.sections) { const sc = s.scenes.find(q => q.id === x.scene), p = t.patterns[sc.pats[s.tracks.indexOf(t)]], long = x.bars * (x.repeat || 1) * 16; if (p) for (let at = 0; at < long; at += p.len) for (const n of p.notes) if (at + n.s < long) l.push({ n: n.n, a: from + at + n.s, z: from + at + n.s + n.l, bar: from / 16 }); from += long; }
    l.sort((a, b) => a.n - b.n || a.a - b.a); l.forEach((x, i) => { const y = l[i + 1]; assert.ok(!y || y.n !== x.n || y.a === x.a || x.z <= y.a + 1e-9, t.name + ' has ' + x.n + ' twice at once: ' + JSON.stringify([x, y])); }); }
  ok('finales gather, strings ring over a pattern\'s end, one key at a time');
}
