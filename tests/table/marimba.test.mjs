// The marimba, and clay, a saw and water (ui/table/things/marimba, src/stellate88/table/Marimba.h, StruckKeys.cpp, Deeds.h).
//   node tests/table/marimba.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, change, T, note, near, rms, db, SR, instrument } from './harness.mjs';

standard('marimba', { note: 60, silent: {}, air: true, edge: 12 });
const marimba = instrument('marimba'), play = async (o, lies, n = 60, secs = 0.8) => (await start(marimba(o, lies), { notes: [[0, n, 8]] })).render(secs), at = (b, from, to) => db(rms(b, from * SR, to * SR)), on = i => 100 * i / 36;

test('it is in tune', async () => { for (const n of [48, 55, 60, 65]) near(note(await play({}, [], n), 0.1), n, 0.06, 'note ' + n); });
test('clay on one bar brings that bar down, more is lower, and no other', async () => {
  const some = note(await play({}, [['clay', 10, on(12)]]), 0.1), more = note(await play({}, [['clay', 60, on(12)]]), 0.05); assert(some < 59.8 && some > 59, 'some ' + some); assert(more < some - 1, 'more ' + more); near(note(await play({}, [['clay', 60, on(12)]], 62), 0.1), 62, 0.06, 'its neighbour');
});
test('a saw brings it down too', async () => { const cut = note(await play({}, [['saw', 5, on(12)]]), 0.08); assert(cut < 58.8 && cut > 54, String(cut)); });
test('the tubes give most of the sound, and water puts them out of tune', async () => { const whole = at(await play({}), 0, 0.2), shut = at(await play({ TUBES: 0 }), 0, 0.2), water = at(await play({}, [['water', 12, 50]]), 0, 0.2); assert(shut < whole - 8 && water < whole - 6, `${whole} ${shut} ${water}`); });
test('water silences a short tube before a long one', async () => { const lost = async n => at(await play({}, [], n), 0, 0.2) - at(await play({}, [['water', 3, 50]], n), 0, 0.2), low = await lost(48), high = await lost(60); assert(high > low + 3, `${low} ${high}`); });
test('where a bar was lifted off the mallet hits the rail', async () => { const b = await play({}, [['lifted', 2, on(12)]]), c = await play({}); assert(at(b, 0, 0.1) > -60 && at(b, 0, 0.1) < at(c, 0, 0.1) - 6); assert(at(b, 0.4, 0.7) < -80, 'and it does not ring'); });
test('two hands take turns', async () => { const e = await start(marimba(), { notes: [[0, 60, 1], [1, 60, 1], [2, 62, 1], [3, 60, 1]] }); e.render(1); const hits = e.status().tabletop.things[0].slice(7, 11); assert.equal(hits.reduce((a, b) => a + b, 0), 4, hits.join(' ')); assert(hits.filter(x => x).length > 1, hits.join(' ')); });
// ---- the hands
const told = e => e.status().tabletop.things[0].slice(3), more = e => Array.from(e.status().tabletop.more).slice(1, 38);
test('each note of a chord has a hand of its own, in their order from the left; a fifth note is rolled, and none is lost', async () => {
  const go = async notes => { const e = await start(marimba(), { notes: notes.map(n => [0, n, 4]) }); e.render(0.03); const first = told(e); e.render(0.3); return [first, told(e)]; };
  const [four] = await go([72, 48, 64, 55]); assert.deepEqual(four.slice(4, 8), [1, 1, 1, 1]); assert.deepEqual(four.slice(0, 4), [0, 7, 16, 24]);
  const [early, late] = await go([48, 52, 55, 60, 64, 67]), sum = l => l.slice(4, 8).reduce((a, b) => a + b, 0); assert.equal(sum(early), 4); assert.equal(sum(late), 6); assert(late.slice(0, 4).every((v, i, l) => !i || v >= l[i - 1]), 'no hand is across another: ' + late.slice(0, 4));
});
test('the two mallets of one hand are never further apart than it opens', async () => {
  const p = T.START.find(q => q.id === 'marimba-clay'), e = await start(marimba(), { notes: p.riff.notes.map(q => q.slice(0, 4)), bpm: 100 }); let most = 0; for (let i = 0; i < 240; ++i) { e.render(0.04); const t = told(e); most = Math.max(most, t[1] - t[0], t[3] - t[2]); assert(t[0] <= t[1] && t[1] <= t[2] && t[2] <= t[3], 'in their order ' + t.slice(0, 4)); } assert(most <= 13, 'bars apart: ' + most);
  assert.equal(told(e).slice(4, 8).reduce((a, b) => a + b, 0) > p.riff.notes.length * 0.9, true);
});
test('the slide shuts the tube of every bar that rings, not only of the last', async () => {
  const much = (b, n) => { const w = 2 * Math.PI * 440 * 2 ** ((n - 69) / 12) / SR; let c = 0, s = 0; for (let i = 0.1 * SR | 0; i < 0.35 * SR; ++i) { c += b.L[i] * Math.cos(w * i); s += b.L[i] * Math.sin(w * i); } return db(Math.hypot(c, s)); };
  const go = async shut => { const e = await start(marimba({ RING: 100 }), { notes: [[0, 48, 8], [0, 55, 8], [0, 60, 8]] }); e.render(0.1); if (shut) change(e, marimba({ RING: 100, TUBES: 0 })); return e.render(0.4); }, a = await go(false), b = await go(true);
  for (const n of [48, 55, 60]) assert(much(b, n) < much(a, n) - 4, `${n}: ${much(a, n)} ${much(b, n)}`);
});
test('more bars than it has voices: none is cut off with a click', async () => {
  const edge = b => { let d = 0; for (let i = 2; i < b.L.length; ++i) d = Math.max(d, Math.abs(b.L[i] - 2 * b.L[i - 1] + b.L[i - 2])); return d; };
  const go = async many => { const e = await start(marimba({ HARD: 0, RING: 100, TUBES: 0 }), { note: null }); for (let i = 0; i < many; ++i) { e.call('tabletopHand', 0, 0, 0, 'HIT', 0, (i * 2 + 0.5) / 37, 0.9); e.render(0.02); } e.render(0.1); e.call('noteOn', 0, 72, 5); return edge(e.render(0.02)); };
  const full = await go(8), free = await go(7); assert(full < free * 1.7 + 0.001, `${full}, with a place free ${free}`);
});
// ---- cords under steel. The machine stands at the player's side and finds its bars by their notes (Mallets.h)
const steel = (set, bars = 8) => { const K = T.kind('mallets'), s = marimba(set), dials = { TEETH: 4, OCTAVE: 4, DEGREE: 1, REACH: 60, HEADS: 4, FORCE: 620, NOISE: 0, COUNT: 16, GEAR: 5 }; return T.state({ ...s, bars, things: [...s.things, { slot: 2, kind: 'mallets', x: 0, y: 66, turn: 270, set: Object.fromEntries(Object.entries(dials).map(([id, v]) => [id, T.asked(T.dial(K, id), v)])), pins: [[0, 10], [4, 10], [8, 10], [12, 10]] }] }); };
test('steel shakes a bar off old cords: it goes down past the tubes, lies on the floor, and what comes next hits the frame', async () => {
  const e = await start(steel({ CORDS: 100 }), { note: null }), seen = []; let fell = -1; const loud = []; for (let i = 0; i < 90; ++i) { const b = e.render(0.05); loud.push(rms(b)); seen.push(more(e)[12]); if (fell < 0 && seen.at(-1) >= 100) fell = i; }
  assert(fell > 4, 'not at the first blow: ' + seen); assert.equal(seen.at(-1), 255); assert(seen.some(v => v > 100 && v < 200), 'seen on its way'); assert.equal(more(e).filter(v => v >= 100).length, 1, 'and no other'); assert.equal(told(e)[9], 1);
  const before = Math.max(...loud.slice(0, fell)), down = Math.max(...loud.slice(fell + 1, fell + 14)), mean = l => l.reduce((a, b) => a + b, 0) / l.length, after = mean(loud.slice(-20)), had = mean(loud.slice(0, fell)); assert(db(down) > db(before) - 16, `the tubes ring: ${db(down)} ${db(before)}`); assert(after < had * 0.5 && db(after) > -60, `then the frame: ${db(after)} ${db(had)}`);
  const f = await start(steel({ CORDS: 0 }), { note: null }); f.render(4.5); assert(more(f).every(v => v === 0), 'new cords hold');
});
test('a bar that fell is where it fell for whoever comes later, and is back when the round begins again', async () => {
  const a = await start(steel({ CORDS: 60 }), { note: null }); a.render(12.5); const b = await start(steel({ CORDS: 60 }), { note: null, from: 6 }); b.render(0.5); assert.deepEqual(more(a), more(b)); assert(more(a).some(v => v === 255));
  const c = await start(steel({ CORDS: 100 }, 4), { note: null }); c.render(7.9); assert(more(c).some(v => v === 255)); c.render(0.3); assert(more(c).every(v => v < 100), 'back');
});
// ---- what a machine meets
const cc = async () => { const { readFileSync } = await import('node:fs'); return readFileSync(new URL('../../src/stellate88/table/Marimba.h', import.meta.url), 'utf8'); };
test('a machine meets each bar at its own height, and the rail where the bars are gone', async () => {
  const roof = async lies => { const s = steel({ CORDS: 0 }), e = await start({ ...s, things: s.things.map(t => (t.slot ? t : { ...t, lies })) }, { note: null }); let loud = 0; const least = []; for (let i = 0; i < 1000; ++i) { loud += rms(e.render(0.002)) ** 2; e.status().tabletop.bodies.filter(q => q[1] === 2).forEach((q, k) => { least[k] = Math.min(least[k] ?? 1e9, q[5] - 0.6); }); } return [Math.min(...least), loud]; }; // (0.6: a steel head)
  const [bars, loud] = await roof([]), [rails, dull] = await roof([['lifted', 12, on(12)]]); assert(Math.abs(bars - 84.9) < 0.1, 'the bar: ' + bars); assert(Math.abs(rails - 81.2) < 0.1, 'and the rail: ' + rails); assert(dull < loud * 0.6);
});
test('the engine has its bars, rails and tubes where they are drawn, and no bar is where there is a gap', async () => {
  const { Stand } = await import('./drawn.mjs'), L = Stand.LOOKS.marimba, c = await cc(), k = s => c.includes(s);
  assert(k('5.2f - 1.2f * float(bar)') && k('36 - 15 * float(bar)') && k('-long_(bar) / 2 - 1.2f : long_(bar) / 2 - 1.2f') && k('0.276f * long_(bar)') && k('row ? 88.3f : 84.9f'));
  for (let i = 0; i < 37; ++i) { const s = [1, 3, 6, 8, 10].includes(i % 12); assert(Math.abs(L.broad(i) - (s ? 0.92 : 1) * (5.2 - 1.2 * i / 36)) < 1e-9 && Math.abs(L.long(i) - (36 - 15 * i / 36)) < 1e-9 && Math.abs(L.barY(i) + 0.9 - (s ? 88.3 : 84.9)) < 1e-3); }
});
// ---- the look
test('the slide turns the lids: its teeth stand in the wheel, shut, half way and open, and the link holds both cranks', async () => {
  const { drawn, Stand } = await import('./drawn.mjs'), L = Stand.LOOKS.marimba, [, y, z] = L.lid(0);
  for (const TUBES of [0, 37, 50, 100]) {
    const all = drawn('marimba', { set: { TUBES } }), of = n => all.filter(p => p.name === n).map(p => p.points), cog = of('wheel')[0], rack = of('rack')[0], near = rack.filter(p => Math.abs(p[1] - y) < 0.6 && p[2] < z + L.COG + 0.35);
    assert(near.length, 'the rod goes past the wheel'); const reach = Math.max(...cog.filter(p => Math.abs(p[1] - y) < 0.8).map(p => p[2])), to = Math.min(...rack.filter(p => Math.abs(p[1] - y) < 0.8).map(p => p[2])); assert(reach > to + 0.1 && reach < to + 0.7, `${TUBES}: the wheel to ${reach}, the rod from ${to}`);
    // (and no tooth of the one is in a tooth of the other)
    const tooth = cog.filter(p => Math.hypot(p[1] - y, p[2] - z) > L.COG + 0.25 && Math.abs(p[1] - y) < 0.52 && p[2] > z).map(p => p[1]), at = tooth.reduce((s, v) => s + v, 0) / tooth.length, corners = rack.filter(p => p[2] < to + 0.05).map(p => p[1]); if (TUBES !== 50) assert(Math.min(...corners.map(v => Math.abs(v - at))) > 0.12, `${TUBES}: tooth at ${at - y}`);
    const mid = l => [0, 1, 2].map(k => l.reduce((s, p) => s + p[k], 0) / l.length), [f, g] = of('crank').map(mid), link = mid(of('link')[0]); assert(Math.abs((f[1] + g[1]) / 2 - link[1]) < 1.2 && Math.abs((f[2] + g[2]) / 2 - link[2]) < 1.2, 'the link ' + link);
  }
});
test('a finger finds every bar where it is drawn, on a telephone too, and leaves alone what can be carried', async () => {
  const { Stand } = await import('./drawn.mjs'), L = Stand.LOOKS.marimba, up = (x, z) => () => [x, z];
  for (const px of [3, 20]) for (let n = 48; n < 85; ++n) { const [x, , z] = L.spot('key', n), q = L.touch(up(x, z), { lies: [], px }); assert.equal(q?.key, n); assert.equal(q.is, 'key'); assert(q.vel > 40 && q.vel < 127); }
  assert.equal(L.touch(up(L.spot('key', 60)[0], L.spot('key', 60)[2]), { lies: [['clay', 20, 100 * 12 / 36]], px: 20 }), null); assert.equal(L.touch(up(0, 60), { lies: [], px: 20 }), null);
});
test('a mallet is on its bar when the note sounds, and down on the rail where the bar is gone', async () => {
  const { Stand } = await import('./drawn.mjs'), L = Stand.LOOKS.marimba, K = T.kind('marimba'); let heads = [];
  const P = { part: (name, _m, _c, o = {}) => { if (name === 'head') heads.push([o.x, o.y, o.z]); }, in: (_o, f) => f(), light() {} }, keep = {};
  const at = (told, bytes = {}) => { heads = []; L.draw(P, { made: () => 'rosewood', v: id => T.dial(K, id).rest, at: id => T.dial(K, id).rest, told, more: i => bytes[i] || 0, still: false, keep, dt: 1 / 60, secs: 1, lies: [], dice: () => 0.5 }); return heads; };
  at([7, 14, 21, 28, 0, 0, 0, 0, 0.5]); const [, h] = at([7, 12, 21, 28, 0, 1, 0, 0, 0.5]), [x, y, z] = L.spot('key', 60); assert(Math.abs(h[0] - x) < 0.01 && Math.abs(h[2] - z) < 6); assert(Math.abs(h[1] - 1.4 - (y - 0.1)) < 0.2, `its head is at ${h[1]}, the bar's top at ${y}`);
  for (let i = 0; i < 30; ++i) at([7, 12, 21, 28, 0, 1, 0, 0, 0.5]); assert(heads[1][1] > h[1] + 3, 'and up again'); const gone = at([7, 12, 21, 28, 0, 2, 0, 0, 0.5], { 12: 255 })[1]; assert(gone[1] < h[1] - 1.5 && gone[1] > 80, 'on the rail: ' + gone[1]);
});
test('a bar that rings takes up what is laid on it: clay brings it down, and a bar that is lifted off is still', async () => {
  const go = async lies => { const e = await start(marimba(), { notes: [[0, 60, 16]] }); e.render(0.15); if (lies) change(e, marimba({}, lies)); return e.render(0.6); }, plain = await go(), clay = await go([['clay', 40, on(12)]]), off = await go([['lifted', 1, on(12)]]);
  near(note(plain, 0.05), 60, 0.06); const low = note(clay, 0.05); assert(low < 59.6 && low > 57, 'with clay ' + low); assert(at(off, 0.3, 0.5) < at(plain, 0.3, 0.5) - 25, 'lifted off');
});
// ---- it answers what sounds beside it (Tubes.h)
const { answers } = await import('./harness.mjs'), beside = async (n, set = {}, lies = [], o = {}) => (await answers('marimba', { HEARS: 100, ...set }, { at: [-85, 0], notes: [[0, n, 8, 100]], voice: 'SINE', lies, ...o })).render(1.6), hears = b => at(b, 0.6, 1);
test('each tube answers its own note, and between two of them there is less; shut they do not', async () => {
  const [low, mid, high, off, shut] = await Promise.all([beside(48), beside(60), beside(72), beside(40), beside(60, { TUBES: 0 })].map(async b => hears(await b))); console.log(`  C3 ${low.toFixed(1)}, C4 ${mid.toFixed(1)}, C5 ${high.toFixed(1)}; under all of them ${off.toFixed(1)}; shut ${shut.toFixed(1)} dB`);
  assert(Math.min(low, mid, high) > -40); assert(low > off + 10, 'one that it has not'); assert(mid > shut + 8);
});
test('a tube sings with no bar over it, and with water in it higher', async () => {
  const no = [['lifted', 12, 0], ['lifted', 12, 33], ['lifted', 12, 66], ['lifted', 1, 100]], of = async (n, lies) => hears(await beside(n, {}, lies));
  const [bar, bare, wet, d, e, high, full] = await Promise.all([of(48, []), of(48, no), of(48, [...no, ['water', 6, 50]]), of(50, [...no, ['lifted', 12, 0]]), of(50, [...no, ['water', 7.2, 50]]), of(84, no), of(84, [...no, ['water', 9, 50]])]);
  assert(bare > bar - 6 && bare > -45, `${bar} ${bare}`); assert(wet < bare - 8, `the lowest, with water ${wet}, ${bare}`); // (no lower one comes up to its note)
  assert(e > d - 6, `7.2 cm bring C up to D: ${e}, ${d}`); assert(full < high - 8, `the highest is full: ${full}, ${high}`);
});
test('the notes of what plays into the table are not struck on it', async () => {
  const go = async from => { const e = await start(T.state({ ...table([['in', -85, 0], ['marimba', 0, 0, { HEARS: 0 }], ['out', 85, 0]], [[0, 0, 1, 0], [1, 0, 2, 0]]), from, chosen: 1 }), { note: null }); e.call('noteOn', 0, 60, 100); return at(e.render(0.3), 0, 0.3); };
  assert(await go('TRACK') < -100); assert(await go('KEYS') > -40);
});
