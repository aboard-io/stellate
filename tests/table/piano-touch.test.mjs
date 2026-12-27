// The piano touched by several at once, and by hand (src/stellate88/PreparedStrings.h, FxPack.h's StruckNotes, table/World.h's Limbs;
// docs/table/ROUND-3-piano.md, "Third part"). The first test is of the strings alone, native: piano-touch.cpp.
//   node tests/table/piano-touch.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { start, table, rms, db, SR, T } from './harness.mjs';
import { with_ } from './players.mjs';
import { beside, worn } from './machines.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), dir = root + 'build/piano-touch', math = root + 'third_party/musl-math';
test('the strings alone: a pluck under a felt, the middle pedal, every string at once, numbers that are none, a coin on two keys', () => {
  mkdirSync(dir, { recursive: true });
  execFileSync('cc', ['-c', '-std=gnu99', '-O2', '-ffp-contract=off', '-fno-builtin', '-w', '-U__FP_FAST_FMA', '-U__FP_FAST_FMAF', '-I' + math, '-include', math + '/s88m_prefix.h', ...readdirSync(math).filter(f => f.endsWith('.c')).map(f => math + '/' + f)], { cwd: dir });
  const src = root + 'src/stellate88/';
  execFileSync('c++', ['-std=c++20', '-O2', '-ffp-contract=off', root + 'tests/table/piano-touch.cpp', src + 'PreparedStrings.cpp', src + 'Piano.cpp', ...readdirSync(dir).filter(f => f.endsWith('.o')).map(f => dir + '/' + f), '-o', dir + '/check']);
  const said = String(execFileSync(dir + '/check')).trim().split('\n').map(l => l.split(' ')), all = what => said.filter(l => l[0] === what).map(l => l.slice(1)), one = (what, k) => all(what).find(l => l[0] === String(k)).slice(1).map(Number);
  for (const [key, open, under, secs] of all('pluck').map(l => l.map(Number))) { assert(under < open * 0.95, `${key}: ${under} Hz under its damper, ${open} without`); assert(secs < 0.2, `${key}: ${secs} s`); }
  assert(one('release', 28)[0] > 1.8 * one('release', 60)[0], 'a bass damper takes longer'); assert.deepEqual([21, 60, 88, 90, 108].map(k => one('damper', k)[0]), [1, 1, 1, 0, 0], 'and the top has none');
  assert.deepEqual([0, 10, 20].map(ms => one('middle', ms)[1]), [1, 0, 0], 'the middle pedal takes a damper that is up, and none that is nearly down'); assert.equal(+all('together')[0][0], 1, 'and one whose key goes down with it');
  const [left, struck, later] = all('soft')[0].map(Number); assert(left < struck * 0.05 && later > left * 4, `the string left out: ${left} um, beside ${struck}, and later ${later}`);
  for (const [hz, blows, least] of all('trill').map(l => l.map(Number))) assert(blows === 12 && least > -40, `${hz} a second: ${blows} of 12, the softest ${least} dB`);
  assert.equal(all('plucks')[0][0], all('plucks')[0][1], 'every string plucked at once is'); assert(+all('silent')[0][0] < -97, `let alone at ${all('silent')[0][0]} dB`);
  assert.equal(all('none').length, 10); for (const [what, fine, note] of all('none')) assert(fine === '1' && Math.abs(note - all('none')[0][2]) < 0.2, `${what}: ${fine}, and then a note at ${note} dB`);
  const [a, b] = all('coin')[0].map(Number); assert(a > 0.4 && b > 0.4, `a coin under two dampers holds up both: ${a}, ${b}`); const [beside_, bare] = all('beside')[0].map(Number); assert(beside_ > 2 * bare, `struck, it stirs the key beside: ${beside_}, ${bare} without`);
});

const piano = (more = {}) => { const s = table([['piano', 0, 0, {}], ['out', 170, 0]], [[0, 0, 1, 0]], { from: 'KEYS', chosen: 0, bars: 8 }); return T.state({ ...s, things: s.things.map(t => (t.kind === 'piano' ? { ...t, ...more } : t)) }); };
const down = (e, key) => !!(e.status().tabletop.more[1 + key - 21] & 64);
test('two machines on one key: it comes up with the second finger', async () => {
  const e = await start(with_('piano', [['fingers', {}, [[1, 60, 12, 0.5]]], ['fingers', {}, [[2, 60, 3, 0.5]]]]), { note: null, bars: 32 }); // (until 1.6 s, and until 0.6)
  e.render(0.5); assert(down(e, 60)); e.render(0.7); assert(down(e, 60), 'the first still holds it'); e.render(0.6); assert(!down(e, 60), 'and then nobody');
});
test('a hand and the song on one key: whichever lets go first, it stays down for the other', async () => {
  const e = await start(piano(), { notes: [[0, 60, 16, 90], [20, 62, 4, 90]] }), at = [];
  e.render(0.5); e.call('noteOn', 0, 60, 90); e.render(0.3); e.call('noteOff', 0, 60); e.render(0.3); at.push(down(e, 60)); e.render(1.1); at.push(down(e, 60)); // (the song's ends at 2 s)
  e.render(0.4); e.call('noteOn', 0, 62, 90); e.render(0.7); at.push(down(e, 62)); e.call('noteOff', 0, 62); e.render(0.2); at.push(down(e, 62)); e.call('stop'); assert.deepEqual(at, [true, false, true, false]);
});
test('after a jump the roll strikes as hard as if it had come there by itself', async () => {
  for (const how of [25, 100]) {
    const roll = { name: 'x', length: 256, notes: [2, 60, 8, 100, 36, 64, 40, how] }, loudest = b => { let m = -200; for (let t = 0; t + 0.2 < b.L.length / SR; t += 0.1) m = Math.max(m, db(rms(b, Math.round(t * SR), Math.round((t + 0.2) * SR)))); return m; };
    const a = await start(piano({ roll }), { note: null }); a.render(4.4); const b = await start(piano({ roll }), { note: null, from: 2 }); b.render(0.4); const [x, y] = [loudest(a.render(0.6)), loudest(b.render(0.6))]; assert(x > -60 && Math.abs(x - y) < 0.6, `${how}: ${x} dB, after a jump ${y}`);
  }
});
test('the tuner turns one pin of three, and leaves the other two', async () => {
  const e = await start(beside('tuner', { EVERY: 0, TWIST: 1, EACH: 1 }), { note: null }), all = []; for (let i = 0; i < 12; ++i) { e.render(0.12); all.push(JSON.stringify(worn(e))); } const first = JSON.parse(all.find(l => l !== '[]'));
  assert.equal(first.length, 1, JSON.stringify(first)); assert.match(first[0][0], /^tune[123]$/);
});

test('three machines on C4 wait for the last finger', async () => {
  const players = [12, 5, 2].map((length, i) => ['fingers', {}, [[1 + i, 60, length, 0.5]]]);
  const e = await start(with_('piano', players), { bars: 32 });
  e.render(1.2); assert(down(e, 60)); e.render(0.6); assert(!down(e, 60));
});

test('locating inside a roll hole restores its ringing at the age of the note', async () => {
  for (const how of [25, 100]) {
    const roll = { name: 'x', length: 256, notes: [2, 60, 8, 100, 36, 64, 40, how] };
    const a = await start(piano({ roll })); a.render(6);
    const b = await start(piano({ roll }), { from: 3 });
    const x = db(rms(a.render(0.5))), y = db(rms(b.render(0.5)));
    assert(x > -65 && Math.abs(x - y) < 1, [x, y].join(', '));
    b.render(3.2); assert(!down(b, 64));
  }
});

test('locate keeps a live finger sounding until its own release, alone and in the room', async () => {
  const { band, play } = await import('./room.test.mjs');
  for (const track of [0, 1]) {
    const e = track ? await play(band(piano(), [{ slot: 0 }], { bpm: 120 })) : await start(piano());
    e.render(0.1); e.call('liveNoteOn', track, 60, 80); e.render(0.3);
    e.call('locate', { bar: 3 }); e.render(1.6); // leave at the next bar
    assert(db(rms(e.render(0.3))) > -55 && down(e, 60));
    e.call('liveNoteOff', track, 60); e.render(0.2); assert(!down(e, 60));
  }
});

test('a Fourth Hand post over a held key ends before the live finger leaves', async () => {
  const { engine, song, H } = await import('./harness.mjs');
  const { F, O, E, H: fourth } = await import('../fourth-kit.mjs');
  const box = F.part('box', 2, { teeth: 16, by: 1, at: 42, len: 16, voice: 0, notes: [{ s: 3, l: 2, v: 110, n: 60 }] });
  const machine = F.read({ ...F.start('empty'), drive: { weight: 8, fly: 60, error: 0 }, parts: [box] });
  const base = song(piano()), expanded = fourth.expand(O.applyAll(base, F.keep(machine, base, O, E).ops));
  expanded.tracks[0] = H.expand(base).tracks[0];
  const e = await engine();
  assert(e.call('setSong', JSON.stringify(expanded))); e.call('play'); e.render(0.05);
  e.call('liveNoteOn', 0, 60, 60); e.render(0.2);
  const blow = () => e.status().tabletop.more[1 + 88 + 12 + 3 + (39 >> 3)] & 128;
  const first = blow(); e.render(0.8);
  assert.notEqual(blow(), first); assert(down(e, 60));
  e.call('liveNoteOff', 0, 60); e.render(0.2); assert(!down(e, 60));
});
