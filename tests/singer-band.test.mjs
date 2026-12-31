// THE SINGER and the band keep one time (docs/SINGER.md, "In the engine"). A tone and she have the same notes, two pitches
// by turns. Where the pitch turns is heard in each track's own stem, and the two must turn together: in swing, in a tempo
// that bends, over a loop, after a jump, played live and exported. How far she is behind in a plain song is hers, and is
// taken off.   node tests/singer-band.test.mjs [words of a name]      (ENGINE=folder: a test build of the engine)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInThisContext } from 'node:vm';
import { patchOf } from '../tools/sing/engine/hear.mjs';

const root = fileURLToPath(new URL('..', import.meta.url)), ui = f => join(root, 'ui', f), only = process.argv.slice(2).join(' ');
const engine = resolve(process.env.ENGINE ?? join(root, 'ui')), factory = createRequire(import.meta.url)(join(engine, 's88engine.js'));
for (const f of ['os/doc/gm-table.js', 'os/music/tuning-line.js', 'model.js',
  'os/music/octave.js', 'os/music/automata.js', 'os/doc/ops.js', 'os/doc/sub-life.js',
  'os/doc/sub-types.js', 'os/doc/edits.js', 'os/doc/cell-music.js', 'os/doc/lock.js',
  'os/doc/heard.js', 'os/doc/note-score.js', 'os/doc/midi-file.js', 'os/doc/score-marks.js', 'os/doc/musicxml.js', 'export-core.js']) runInThisContext(readFileSync(ui(f), 'utf8'));
const X = globalThis.S88Export, model = {};
new Function('window', 'fetch', readFileSync(ui('model.js'), 'utf8'))(model, () => Promise.reject(new Error('none')));
const bytes = f => { const b = readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const roms = { wasm: bytes(join(engine, 's88engine.wasm')), cards: [{ name: 'singer-soprano', buf: bytes(ui('cards/singer-soprano.bin')) }] };

const RATE = 48000, BLOCK = 128, LOW = 60, HIGH = 67, HOP = 96, WIDE = 1440; // (2 ms, 30 ms)
const tone = { name: 'TONE', algo: 11, filter: 0, level: 80, ops: [{ type: 'OSC', wave: 0, level: 100, env: { a: 1, d: 0, s: 100, r: 10 } }, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }] };
const EIGHTHS = Array.from({ length: 32 }, (_, i) => i * 2);
/** The tone and she, the same notes. `more`: the song's. `own`: both tracks'. */
function song(more = {}, own = {}, { places = EIGHTHS, len = 64, phrasing = 0 } = {}) {
  const notes = places.map((at, i) => ({ s: Math.round(at), o: (at - Math.round(at)) * 100, n: i % 2 ? HIGH : LOW, l: (places[i + 1] ?? len) - at, v: 100, w: 'la' }));
  const track = (name, patch, keep) => ({ name, mode: 1, level: 80, sends: [0, 0, 0], patch, patterns: [{ name: 'A', len, notes: notes.map(keep) }], ...own });
  return { v: 5, name: 'Meet', bpm: 100, seed: 3, mix: { gain: 1, glue: 0, tape: 0 }, scenes: [{ id: 's', name: 'S', pats: [0, 0] }], sections: [{ scene: 's', bars: 4 }],
    tracks: [track('BAND', tone, ({ w, ...n }) => n), track('LEAD', patchOf({ phrasing }), n => n)], ...more };
}
/** How strong a pitch is, every HOP samples */
function strength(x, midi) {
  const w = 2 * Math.PI * 440 * 2 ** ((midi - 69) / 12) / RATE, out = [];
  for (let from = 0; from + WIDE <= x.length; from += HOP) {
    let c = 0, s = 0;
    for (let i = 0; i < WIDE; ++i) { const v = x[from + i] * (1 - Math.cos(2 * Math.PI * i / WIDE)); c += v * Math.cos(w * i); s += v * Math.sin(w * i); }
    out.push(c * c + s * s);
  }
  return out;
}
/** The seconds at which the sound turns from one pitch to the other, with a turn nearer than 60 ms to the last left out */
function turns(x) {
  const low = strength(x, LOW), high = strength(x, HIGH), at = [];
  let now = 0;
  for (let i = 0; i < low.length; ++i) {
    if (low[i] + high[i] < 1) continue;
    const is = high[i] > low[i] * 4 ? 1 : low[i] > high[i] * 4 ? -1 : now;
    if (now && is !== now) { let j = i; while (j > 0 && (high[j] - low[j]) * is > 0) --j; at.push({ t: (j * HOP + WIDE / 2) / RATE, is }); }
    now = is;
  }
  return at;
}
/** Each turn of the band's, and how long after it she turns the same way (null: she does not) */
function meet([band, her]) {
  const b = turns(band), h = turns(her);
  return b.map(({ t, is }) => { const near = h.filter(x => x.is === is).sort((p, q) => Math.abs(p.t - t) - Math.abs(q.t - t))[0]; return { t, late: near && Math.abs(near.t - t) < 0.25 ? near.t - t : null }; });
}
/** Played as the page plays it: what each does (seconds, then a thing to do), and both stems */
async function live(s, secs, then = [], from = 0) {
  const e = await X.openEngine(factory, roms, RATE), out = s.tracks.map(() => new Float32Array(secs * RATE));
  assert.equal(e.call('setSong', JSON.stringify(s)), true);
  const n = e.openStems().tracks;
  assert.ok(n >= 2);
  for (let i = 0; i < 40; ++i) e.process(BLOCK);
  e.call('transport', { mode: s.sections ? 'SONG' : 'PATTERN', rec: false, metro: false });
  if (from) e.call('locate', { bar: from / 16 });
  e.call('play');
  const todo = [...then];
  for (let i = 0; i + BLOCK <= out[0].length; i += BLOCK) {
    if (todo.length && i >= todo[0][0] * RATE) todo.shift()[1](e);
    e.process(BLOCK);
    for (const k of out.keys()) out[k].set(e.stem(k, BLOCK)[0], i);
  }
  return out;
}
async function exported(s, from = 0, to = 64) {
  const map = model.S88.tempoMap(s), times = Float64Array.from({ length: to + 1 }, (_, i) => map ? map.at(i) : i * 15 / s.bpm);
  const r = await X.render(await X.openEngine(factory, roms, RATE), { song: s, rate: RATE, format: '32f', times, from, to, tail: 0, stems: true, midi: 'played', meter: { num: 4, den: 4 } }, {});
  return Promise.all(s.tracks.map(t => t.name).map(async name => {
    const f = r.stems.files.find(x => x.name.includes(name)), b = await new Blob(f.parts).arrayBuffer(), v = new DataView(b), at = b.byteLength - Math.round(r.seconds * RATE) * 8;
    return Float32Array.from({ length: Math.round(r.seconds * RATE) }, (_, i) => v.getFloat32(at + i * 8, true));
  }));
}

const plain = meet(await live(song(), 9.4)).filter(x => x.late !== null).map(x => x.late).sort((a, b) => a - b), usual = plain[plain.length >> 1];
console.log(`      in a plain song she turns ${(usual * 1000).toFixed(0)} ms after the band, from ${(plain[0] * 1000).toFixed(0)} to ${(plain.at(-1) * 1000).toFixed(0)}, ${plain.length} times`);
assert.ok(plain.length >= 29 && Math.abs(usual) < 0.04);
/** They meet: every turn of the band's but those in `skip` (seconds, from and to) has hers, within 50 ms of the usual: her
 *  own looseness is 9 ms, now and then four times that, where swing moves a note by 100 */
function together(stems, count, skip = [], by = 0.05) {
  const all = meet(stems).filter(({ t }) => !skip.some(([a, b]) => t >= a && t <= b)), off = all.map(x => x.late === null ? 9 : Math.abs(x.late - usual));
  if (process.env.SAY) console.log(all.map(x => `${x.t.toFixed(2)}:${x.late === null ? '-' : (x.late * 1000).toFixed(0)}`).join(' '));
  assert.ok(all.length >= count, `${all.length} turns are heard, not ${count}`);
  const worst = off.indexOf(Math.max(...off));
  assert.ok(off[worst] < by, `at ${all[worst].t.toFixed(2)} s she is ${all[worst].late === null ? 'not there' : (all[worst].late * 1000).toFixed(0) + ' ms after it'}`);
}
const LINE = { tempo: [{ bar: 0, bpm: 80, to: 'LINE' }, { bar: 4, bpm: 140 }] }, SWUNG = { swing: 66, swingDiv: 8 };
const written = [0, 1.5, 4, 6, 8, 9.5, 12, 13, 14, 16, 18.67, 21.33, 24, 27, 28, 30].flatMap(x => [x, x + 32]).sort((a, b) => a - b); // (dots, sixteenths, and thirds, which swing leaves)
const SCORE = { amount: 100, phrases: [0, 8, 16, 24, 32, 40, 48, 56, 64] }; // (where a phrase begins, where it is loudest, by turns)
const SONGS = {
  'swung eighths': [song(SWUNG)],
  'swung sixteenths, a shuffle and a groove': [song({ swing: 60, swingDiv: 16 }, { shuffle: 40, groove: 30 })],
  'dots, sixteenths and thirds in swing': [song({ ...SWUNG, bpm: 80 }, {}, { places: written })],
  'a tempo that climbs': [song(LINE)],
  'a tempo that climbs, swung': [song({ ...LINE, ...SWUNG })],
  'a swell': [song({ swell: 50, ...SWUNG })],
  'another tempo at each bar': [song({ tempo: [{ bar: 0, bpm: 80 }, { bar: 1, bpm: 150 }, { bar: 2, bpm: 70 }, { bar: 3, bpm: 130 }] })],
  'a score that waits at the end of each phrase': [song({ play: SCORE })],
};
const tests = {};
for (const [name, [s]] of Object.entries(SONGS)) {
  const map = model.S88.tempoMap(s), secs = map ? map.at(64) : 64 * 15 / s.bpm;
  tests[`${name}, live`] = async () => together(await live(s, secs - 0.2), 28);
  tests[`${name}, exported`] = async () => together(await exported(s), 28);
  // (the first of them after a jump is there too soon for her consonant)
  tests[`${name}, from bar 3, exported`] = async () => together(await exported(s, 32), 12, [[0, 0.2]]);
}
for (const [what, more] of [['swung', SWUNG], ['on a climbing tempo, swung', { ...LINE, ...SWUNG }]]) {
  tests[`over the song's end and round, ${what}`] = async () => {
    const s = song(more), map = model.S88.tempoMap(s), once = map ? map.at(64) : 64 * 15 / s.bpm;
    together(await live(s, once + 4), 38);
  };
  tests[`after a jump forward and back, ${what}`] = async () => {
    const s = song(more), stems = await live(s, 9, [[2.1, e => e.call('locate', { bar: 2 })], [5.3, e => e.call('locate', { bar: 1 })]]);
    together(stems, 18, [[1.8, 3.2], [5, 6.4]]);
  };
}
tests['a pattern of one bar, looped, swung'] = async () => { const { scenes, sections, ...s } = song(SWUNG, {}, { places: EIGHTHS.slice(0, 8), len: 16 }); together(await live(s, 9.4), 28); };
// where a note ends: the last moment, from `a` to `b`, that is within 20 dB of the loudest
const ends = (x, a, b) => {
  const loud = []; let most = 0;
  for (let i = Math.round(a * RATE); i + 240 < b * RATE; i += 240) { let s = 0; for (let k = 0; k < 240; ++k) s += x[i + k] ** 2; loud.push(s); most = Math.max(most, s); }
  return a + loud.findLastIndex(v => v > most / 100) * 240 / RATE;
};
tests['a short note ends with the band\'s, swung'] = async () => {
  const lasts = async more => {
    const s = song({ ...more, bpm: 60 }, {}, { places: EIGHTHS.filter(x => x % 8 === 0) });
    for (const t of s.tracks) for (const n of t.patterns[0].notes) n.l = 2; // (an eighth, so that it ends where the swung one begins)
    const [band, her] = await live(s, 15.5);
    return [1, 2, 3, 4, 5, 6].map(i => ends(her, i * 2 + 0.2, i * 2 + 1.6) - ends(band, i * 2 + 0.2, i * 2 + 1.6));
  };
  const even = await lasts({}), swung = await lasts(SWUNG);
  if (process.env.SAY) console.log(even.map(x => x.toFixed(3)).join(' '), '|', swung.map(x => x.toFixed(3)).join(' '));
  swung.forEach((x, i) => assert.ok(Math.abs(x - even[i]) < 0.06, `note ${i + 2}: ${(x * 1000).toFixed(0)} ms after the band's, and ${(even[i] * 1000).toFixed(0)} unswung`));
};
tests['PHRASING takes the same liberties, whatever the time'] = async () => {
  const [a, b] = await Promise.all([song({}, {}, { phrasing: 80 }), song(SWUNG, {}, { phrasing: 80 })].map(s => live(s, 9.4))), p = meet(a), q = meet(b);
  if (process.env.SAY) for (const x of [p, q]) console.log(x.map(y => `${y.t.toFixed(2)}:${y.late === null ? '-' : (y.late * 1000).toFixed(0)}`).join(' '));
  for (const x of [p, q]) assert.ok(x.length >= 28 && x.every(y => y.late !== null && Math.abs(y.late - usual) < 0.15));
};

tests['she breathes where a phrase of the score begins'] = async () => {
  // (the last tenth of a second before each phrase, beside the note before it)
  const quarters = EIGHTHS.filter(x => x % 4 === 0), hushed = async play => {
    const s = song({ play }, {}, { places: quarters, phrasing: 60 }), map = model.S88.tempoMap(s), her = (await live(s, map ? map.at(64) - 0.2 : 9.4))[1];
    const loud = (a, b) => Math.hypot(...her.slice(Math.round(a * RATE), Math.round(b * RATE)).filter((_, i) => i % 8 === 0)) / Math.sqrt(b - a);
    return [16, 32, 48].map(at => { const t = map ? map.at(at) : at * 0.15; return 20 * Math.log10(loud(t - 0.15, t - 0.05) / loud(t - 0.5, t - 0.3)); });
  };
  const scored = await hushed(SCORE), plain = await hushed(undefined);
  if (process.env.SAY) console.log(scored.map(x => x.toFixed(0)).join(' '), '|', plain.map(x => x.toFixed(0)).join(' '));
  scored.forEach((x, i) => assert.ok(x < -8 && plain[i] > -6, `before phrase ${i + 2} she is only ${(-x).toFixed(0)} dB down`));
};

tests['SMART MIX sets her by her words'] = async () => {
  // three saws under her, loud and then soft: as clear above either, and there to stay
  const saw = { ...tone, ops: [{ ...tone.ops[0], wave: 2 }, ...tone.ops.slice(1)] };
  const among = level => { const s = song(), [band, her] = s.tracks; s.tracks = [her, ...[36, 50, 65].map((n, i) => ({ ...band, patch: saw, name: 'BAND ' + i, level, patterns: [{ name: 'A', len: 64, notes: EIGHTHS.map(at => ({ s: at, n, l: 2, v: 100 })) }] }))]; s.scenes[0].pats = [0, 0, 0, 0]; return s; };
  const e = await X.openEngine(factory, roms, RATE), set = [];
  for (const level of [100, 40]) {
    const s = among(level), mix = () => { const { ops, report } = e.call('smartMixHeard', { song: JSON.stringify(s), eq: 0, inserts: 0, first: 4, most: 9, enough: 6 }); for (const o of ops) o.path.slice(0, -1).reduce((at, k) => at[k], s)[o.path.at(-1)] = o.value; return { ...report.words, moved: report.tracks.map(x => x.moved) }; };
    const first = mix(), again = mix();
    set.push([first, again]);
    assert.ok(first.t === 0 && Math.abs(first.after - 0.55) < 0.01, `she is ${first.after} clear`);
    assert.ok(again.moved.every(x => Math.abs(x) < 1.5), `a second time the faders move ${again.moved} dB`);
  }
  if (process.env.SAY) console.log(JSON.stringify(set));
};

// ---- four of them, who enter together on a beat, over a tone with the same notes: eight bars, a rest before the fifth
const FOUR = [1, 2, 3, 4].map(i => 'LEAD ' + i);
function quartet() {
  const places = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30].flatMap(x => [x, x + 64]).sort((a, b) => a - b);
  const s = song({ swing: 62, swingDiv: 8, tempo: [{ bar: 0, bpm: 90, to: 'LINE' }, { bar: 8, bpm: 130 }], sections: [{ scene: 's', bars: 8 }], scenes: [{ id: 's', name: 'S', pats: [0, 0, 0, 0, 0] }] }, {}, { places, len: 128, phrasing: 60 });
  for (const t of s.tracks) for (const n of t.patterns[0].notes) n.l = 2;
  const [band, her] = s.tracks;
  return { ...s, tracks: [band, ...FOUR.map(name => ({ ...her, name }))] };
}
const far = (a, b) => { let d = 0, s = 0; for (let i = 0; i < Math.min(a.length, b.length); ++i) { d += (a[i] - b[i]) ** 2; s += b[i] ** 2; } return 10 * Math.log10(d / (s + 1e-20) + 1e-12); };
/** the same, a sample earlier or later at the most (a place on a tempo curve falls between two) */
const alike = (x, y) => Math.min(...[-1, 0, 1].map(k => far(k < 0 ? x : x.slice(k), k < 0 ? y.slice(-k) : y)));
const cut = (x, a, b) => x.slice(Math.round(a * RATE), Math.round(b * RATE));
tests['four singers together, in swing on a tempo curve: twice round, sought and exported, as they are heard live'] = async () => {
  const s = quartet(), map = model.S88.tempoMap(s), once = map.at(128), fifth = map.at(64);
  const twice = await live(s, 2 * once - 0.3), over = 0.1; // (after a rest, the turn from the last pitch before it is made in silence)
  const rest = [[map.at(32) - over, fifth + over], [map.at(96) - over, once + over], [once + map.at(32) - over, once + fifth + over]];
  // each meets the band, the first time and the second
  for (const k of [1, 2, 3, 4]) together([twice[0], twice[k]], 50, rest, 0.15);
  // a file of it all is what was heard, and so is one from bar 5: the same sound, not only the same time
  const file = await exported(s, 0, 128), late = await exported(s, 64, 128);
  for (const k of [1, 2, 3, 4]) {
    const all = far(cut(file[k], 0, once - 0.4), cut(twice[k], 0, once - 0.4)), five = alike(cut(late[k], 0.02, once - fifth - 0.4), cut(twice[k], fifth + 0.02, once - 0.4));
    if (process.env.SAY) console.log(FOUR[k - 1], all.toFixed(0), five.toFixed(0));
    assert.ok(all < -60, `${FOUR[k - 1]}: the file is ${all.toFixed(0)} dB from what is heard`);
    assert.ok(five < -20, `${FOUR[k - 1]}: the file from bar 5 is ${five.toFixed(0)} dB from it`);
  }
  // four are four, not one four times as loud
  assert.ok(far(twice[1], twice[2]) > -6, 'the first two sing alike');
  // PLAY from bar 5: only the first word has no time for its consonants
  const jump = await live(s, once - fifth - 0.3, [], 64);
  for (const k of [1, 2, 3, 4]) together([jump[0], jump[k]], 14, [[0, 0.4], [map.at(96) - fifth - 0.1, 99]], 0.15);
};

let failed = 0;
for (const [name, run] of Object.entries(tests)) {
  if (only && !name.includes(only)) continue;
  try { await run(); console.log('ok    ' + name); } catch (e) { ++failed; console.log('FAIL  ' + name + '\n        ' + String(e.stack).split('\n').slice(0, process.env.SAY ? 4 : 1).join('\n')); }
}
console.log(failed ? `${failed} failed` : 'singer and band: ok');
process.exit(failed ? 1 : 0);
