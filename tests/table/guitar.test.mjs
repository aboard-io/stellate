// The guitar and what is put on it and in it (ui/table/things/guitar, src/stellate88/table/Guitar.h, Guitar.cpp, Deeds.h).
//   node tests/table/guitar.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, change, peak, note, near, rms, db, SR, T, instrument, answers } from './harness.mjs';

standard('guitar', { note: 45, silent: {}, air: true, edge: 12 });
const guitar = instrument('guitar'), play = async (o, lies, n = 45) => (await start(guitar(o, lies), { notes: [[0, n, 16]] })).render(1.2), at = (b, from, to) => db(rms(b, from * SR, to * SR));

test('it is in tune on every string', async () => { for (const n of [40, 47, 52, 57, 62, 69, 76]) near(note(await play({}, [], n), 0.4), n, 0.05, 'note ' + n); });
test('a chord takes a string for each note, and a seventh note takes one away', async () => {
  const chord = async notes => { const e = await start(guitar(), { notes: notes.map(n => [0, n, 8]) }); e.render(0.3); return e.status().tabletop.things[0].slice(3, 9).map(x => x % 32 - 1); };
  assert.deepEqual(await chord([40, 47, 52, 56, 59, 64]), [0, 2, 2, 1, 0, 0]); assert.equal((await chord([40, 47, 52, 56, 59, 64, 67])).filter(x => x >= 0).length, 6);
});
test('a peg lets one string down, and while it rings', async () => {
  near(note(await play({ PEG2: -5 }), 0.4), 40, 0.08, 'A down to E'); near(note(await play({ PEG1: -5 }), 0.4), 45, 0.05, 'another string'); const e = await start(guitar(), { notes: [[0, 45, 32]] }); e.render(0.5); change(e, guitar({ PEG2: -5 })); near(note(e.render(1), 0.3), 40, 0.1, 'let down under a ringing string');
});
test('under the capo nothing can be played', async () => { near(note(await play({ CAPO: 5 }, [], 40), 0.4), 45, 0.05, 'the open string at the fifth fret'); near(note(await play({ CAPO: 5 }, [], 57), 0.4), 57, 0.05, 'over it, as before'); });
test('a screw splits the string where it is, and a cloth takes its ring', async () => {
  near(note(await play({}, [['screw', 5, 50]], 50), 0.3), 62, 0.5, 'in the middle: an octave up'); const whole = await play({}), cloth = await play({}, [['cloth', 40, 80]]); assert(at(cloth, 0.6, 1.1) < at(whole, 0.6, 1.1) - 8, `${at(whole, 0.6, 1.1)} ${at(cloth, 0.6, 1.1)}`);
});
test('the air in the box goes up when there is less of it, or a wider way out', async () => { const whole = at(await play({}), 0.05, 0.3), brick = at(await play({}, [['brick', 7, 50]]), 0.05, 0.3), hole = at(await play({}, [['hole', 120, 50]]), 0.05, 0.3); assert(brick < whole - 1.5, `bricks ${whole} ${brick}`); assert(hole < whole - 1.5, `hole ${hole}`); });
test('a finger that hits it is heard, harder is louder', async () => { const hit = async how => { const e = await start(guitar(), { note: null }); e.render(0.3); assert.equal(e.call('tabletopHand', 0, 0, 0, 'HIT', 0, 0.2, how), true); return peak(e.render(0.5)); }, a = await hit(0.3), b = await hit(1); assert(a > 0.002 && b > 2 * a, `${a} ${b}`); });

const told = e => e.status().tabletop.things[0].slice(3), hand = (e, key, along, how = 0.7) => e.call('tabletopHand', 0, 0, 0, 'PLUCK', key, along, how);
test('a screw loads the two strings beside it, and the others do not know of it', async () => {
  const near_ = { 40: 0, 45: 0, 50: 1, 55: 1, 59: 0, 64: 0 }, same = (a, b) => { let d = 0; for (let i = 0; i < a.L.length; ++i) d = Math.max(d, Math.abs(a.L[i] - b.L[i])); return d; };
  for (const [n, on] of Object.entries(near_)) { const d = same(await play({}, [], +n), await play({}, [['screw', 5, 40]], +n)); assert(on ? d > 0.01 : d === 0, `string ${n}: ${d}`); }
  assert(same(await play({}, [['screw', 5, 40]], 59), await play({}, [['screw', 5, 40], ['screw', 5, 40]], 59)) > 0.01, 'a second one goes between G and B');
});
test('a hand plucks each string by itself, at the note it is held at, and nearer the bridge is brighter', async () => {
  for (const n of [40, 45, 50, 55, 59, 64]) { const e = await start(guitar(), { note: null }); e.render(0.2); hand(e, n, 0.4); near(note(e.render(1), 0.3), n, 0.06, 'open ' + n); const t = told(e); assert.equal(t.slice(0, 6).filter(x => Math.floor(x % 256 / 32)).length, 1); assert(t.some(x => x >= 256), 'a hand did it'); }
  const e = await start(guitar(), { notes: [[0, 47, 32]] }); e.render(0.4); hand(e, 45, 0.4); near(note(e.render(1), 0.3), 47, 0.06, 'at the fret a finger is on');
  const top = async along => { const e = await start(guitar(), { note: null }); e.render(0.2); hand(e, 45, along); const b = e.render(0.5); let h = 0, a = 0; for (let i = 1; i < b.L.length; ++i) { h += (b.L[i] - b.L[i - 1]) ** 2; a += b.L[i] ** 2; } return h / a; };
  assert(await top(0.12) > 2 * await top(0.9), 'by the bridge');
});
test('no two strokes are the same, and none is far from the others', async () => {
  const e = await start(guitar(), { notes: [0, 1, 2, 3, 4, 5].map(i => [i * 8, 45, 7, 90]) }), l = []; e.render(0.02); for (let i = 0; i < 6; ++i) { const b = e.render(1), s = []; for (const [f, t] of [[0.05, 0.35]]) for (const k of [1, 2, 3, 4, 5, 6, 8]) { let c = 0, d = 0; for (let j = f * SR; j < t * SR; ++j) { c += b.L[j] * Math.cos(2 * Math.PI * 110 * k * j / SR); d += b.L[j] * Math.sin(2 * Math.PI * 110 * k * j / SR); } s.push(10 * Math.log10(c * c + d * d)); } l.push(s); }
  const apart = l.slice(1).map((s, i) => s.reduce((q, v, k) => q + Math.abs(v - l[i][k]), 0) / s.length); assert(apart.every(d => d > 0.6 && d < 7), 'dB from one to the next, over seven partials: ' + apart.map(d => d.toFixed(1)));
});

// ---- what sounds near it: a loudspeaker 60 cm off plays half a second, and what is heard is what the guitar goes on with
const rung = async (set, n, { lies, finger } = {}) => { const e = await answers('guitar', set, { notes: [[1, n, 4]], lies }); e.render(0.1); if (finger) e.call('tabletopHand', 0, 0, 0, 'FINGER', finger, 0.5, 0.6); e.render(0.4); const t = told(e).slice(6, 12); e.render(0.2); return [db(rms(e.render(0.4))), t]; };
test('an open string answers what sounds near it at its own note, and is seen to; a palm, a cloth and a finger stop it', async () => {
  const [open, seen] = await rung({}, 45), [beside] = await rung({}, 46), [palm, still] = await rung({ RING: 0 }, 45), [cloth] = await rung({}, 45, { lies: [['cloth', 40, 80]] }), [finger] = await rung({}, 45, { finger: 45 });
  console.log(`  the A string goes on at ${open.toFixed(1)} dB; under a palm ${palm.toFixed(1)}, a cloth ${cloth.toFixed(1)}, a finger ${finger.toFixed(1)}`);
  assert(open > -55 && open > beside + 12, `${open} ${beside}`); assert(palm < open - 25 && cloth < open - 20 && finger < open - 12, `${palm} ${cloth} ${finger}`); assert(seen[1] > 0.02 && seen[1] > 4 * still[1], `seen: ${seen} and ${still}`);
});
test('the capo stops them all, and they answer from there', async () => { const c = T.asked(T.dial(T.kind('guitar'), 'CAPO'), 1), [under] = await rung({ CAPO: c }, 45), [there] = await rung({ CAPO: c }, 46), [open] = await rung({}, 45); assert(under < open - 12 && there > open - 6, `${under} ${there} ${open}`); });
test('a screw stays between its two strings when another is taken out, and the next goes where that one was', async () => {
  const act = (s, id, a) => T.acts[id](s, { slot: 0, ...a }), lies = s => s.things[0].lies, one = guitar({}, [['screw', 5, 40], ['screw', 5, 40]]), left = act(one, 'lift', { one: 0 }), again = act(left, 'lay', { what: 'screw', key: 5, along: 40 });
  const b = async s => (await start(s, { notes: [[0, 59, 16]] })).render(0.5), d = (x, y) => { let m = 0; for (let i = 0; i < x.L.length; ++i) m = Math.max(m, Math.abs(x.L[i] - y.L[i])); return m; };
  const both = await b(one), stays = await b(left); assert(d(both, stays) < 1e-6, 'it is on G and B still: ' + d(both, stays)); assert.equal(JSON.stringify(lies(left)), '[["screw",5,40,1]]'); assert.equal(lies(again).map(q => q[3] ?? 'its own').sort().join(), '0,1');
});
