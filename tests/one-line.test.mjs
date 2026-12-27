// A SONG IN ONE LINE (docs/ONE-LINE.md): the library's lines (ui/spl/lines) each play, in more than one part, in their scale, and are
// no longer than their record; and what each form of the language gives. node tests/one-line.test.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), H = require('./headless').boot(); await H.ready;
const w = globalThis.window, A = w.S88App, M = w.S88, C = w.S88C, One = A.oneLine; await One.ready();
/** each line's record: its characters. A shorter one takes its place; a longer one is refused */
const RECORDS = { acid: 90, blues: 107, drone: 66, dub: 118, fugue: 106, gamelan: 85, jungle: 84, lofi: 97, maths: 104, minuet: 156, phases: 55, round: 51, samba: 100, techno: 126, waltz: 91 };
/** the notes outside the scale that are meant: the raised fourth that turns the minuet to D, the blue third */
const OUTSIDE = { minuet: [1], blues: [0, 5, 7] };
let n = 0; const test = async (/** @type {string} */ name, /** @type {() => any} */ fn) => { await fn(); ++n; console.log('ok   ' + name); };
const dir = new URL('../ui/spl/lines/', import.meta.url), lineOf = (/** @type {string} */ id) => (/^song\.line .*?text="([^"]+)"/m.exec(readFileSync(new URL(id + '.spl', dir), 'utf8')) || [])[1];
const ids = readdirSync(dir).map(f => f.replace('.spl', '')); assert.deepEqual(ids, Object.keys(RECORDS));
const engine = await require('../tools/spl-engine.js')(44100);

for (const id of ids) await test(id, async () => {
  const text = lineOf(id); assert([...text].length <= RECORDS[id], id + ' has ' + text.length + ' characters, its record ' + RECORDS[id]);
  const r = await A.splRun(readFileSync(new URL(id + '.spl', dir), 'utf8')); assert(r.ok, r.error); H.frames(1);
  const s = M.song, sounding = s.tracks.filter(t => t.patterns.some(p => p.notes.length)); assert(sounding.length > 1, 'more than one part');
  const pcs = M.scaleSteps(s.scale).map(x => (x + s.key) % 12).concat(OUTSIDE[id] || []); for (const t of s.tracks) if (t.mode !== 3) for (const p of t.patterns) for (const x of p.notes) assert(pcs.includes(x.n % 12), t.name + ' has ' + x.n);
  assert(s.sections.reduce((a, x) => a + x.bars, 0) * 240 / s.bpm >= 15, 'long enough to be one');
  // it is heard, and not too loud
  engine.call('setSong', JSON.stringify(s)); engine.call('setMode', 'SONG'); engine.call('play'); let peak = 0, sum = 0; const blocks = Math.round(5 * 44100 / 128);
  for (let b = 0; b < blocks; ++b) { const [L] = engine.process(128); for (const x of L) { peak = Math.max(peak, Math.abs(x)); sum += x * x; } } engine.call('stop');
  const rms = 10 * Math.log10(sum / blocks / 128); assert(peak < 1 && rms > -34 && rms < -12, 'peak ' + peak.toFixed(2) + ', ' + rms.toFixed(1) + ' dB');
});

const get = (/** @type {string} */ t) => { const r = One.read(t); assert(r.ok, t + ': ' + r.error); return r; }, notes = (/** @type {string} */ t, part = 0) => One.made(get(t)).parts[part].notes, on = (/** @type {string} */ t, bars = 1, part = 0) => notes(t, part).filter((/** @type {any} */ x) => x.s < 16 * bars).map((/** @type {any} */ x) => x.s + ':' + x.n).join(' ');
const no = (/** @type {string} */ t, /** @type {RegExp} */ re) => { const r = One.read(t); assert.equal(r.ok, false, t); assert.match(r.error, re, t); };
await test('digits are a note each, and a rhythm takes them in turn', () => {
  assert.equal(on('C;piano:0242'), '0:60 4:64 8:67 12:64'); assert.equal(on('C;piano:0.4_'), '0:60 8:67'); assert.equal(on('C;piano:(12) 3#2b'), '0:81 5:66 11:63'); assert.equal(on('C;piano:31-1_'), '0:65 4:62 8:59'); assert.equal(notes('C;piano:0__2|_4|_')[1].l, 12); assert.equal(on('C;piano:024x8'), '0:60 4:64 8:67 12:60'); assert.equal(on('C;piano:0x(3,8)'), '0:60 3:60 6:60 8:60 11:60 14:60'); assert.equal(on('C;piano:0 x(t%5<1)'), '0:60 5:60 10:60 15:60');
});
await test('drums, accents, slides, formulas', () => {
  assert.equal(on('C;drums:k8 c08'), '0:0 4:0 4:2 8:0 12:0 12:2'); assert.deepEqual(notes('C;acid:0 xF !8').filter((/** @type {any} */ x) => x.a && x.s < 8).map((/** @type {any} */ x) => x.s), [0, 4]);
  assert.equal(on('C;piano:t*2%7x8'), '0:60 4:62 8:64 12:65');
});
await test('the same again: a bar, a voice, a section, upside down', () => {
  assert.equal(on('C;piano:0242|&+1', 2), on('C;piano:0242|1353', 2)); const r = get('C;piano:0|1 &2+4'); assert.equal(r.tracks.length, 2); assert.equal(One.made(r).parts[1].notes[0].s, 32); assert.equal(One.made(r).parts[1].notes[0].n, 67);
  assert.equal(on('C;piano:024|&i', 2).split(' ').slice(3).join(' '), '16:60 21:57 27:53'); assert.equal(get('C AB;piano:0 / &+4').tracks[0].secs[1].notes[0].n, 67);
});
await test('%4 and a word: that word in every fourth bar only', () => {
  const bar = (/** @type {string} */ t, /** @type {number} */ b, part = 0) => notes(t, part).filter((/** @type {any} */ x) => x.s >= b * 16 && x.s < b * 16 + 16).map((/** @type {any} */ x) => x.s - b * 16 + ':' + x.n).join(' ');
  const t = 'C;piano:0242 %4[42]'; assert.equal(bar(t, 2), '0:60 4:64 8:67 12:64'); assert.equal(bar(t, 3), '0:67 8:64'); assert.equal(bar(t, 7), '0:67 8:64');
  assert.equal(bar('C;piano:0 x8 %2xA', 1), '0:60 2:60 4:60 6:60 8:60 10:60 12:60 14:60'); assert.equal(bar('C;piano:02 %4+-1', 3), '0:59 8:62'); assert.equal(bar('C;piano:02 %2r', 1), '0:64 8:60');
  assert.equal(notes('C;piano:0 %2_')[0].l > 16, true, 'it rings on'); assert.equal(bar('C;piano:0 %2.', 1), ''); assert.equal(bar('C;drums:k8 %4s000F', 3), '0:0 4:0 8:0 12:0 12:1 13:1 14:1 15:1'); assert.equal(bar('C;drums:k8 %4.', 3), '');
  assert.equal(bar('C AA;piano:0 %16+4', 15), '0:67', 'more bars than a section has are counted in the song'); assert.equal(bar('C AA;piano:0 %16+4', 7), '0:60');
});
await test('a comma gives each voice its sound, and a part can come in inside a section', () => {
  const r = get('C;oboe,flute,cello:0 &1+4 &2-7'); assert.deepEqual(r.tracks.map((/** @type {any} */ x) => x.name), ['oboe', 'flute', 'cello']); assert.equal(One.made(r).parts[2].notes[0].n, 48);
  assert.equal(notes('C;bass:0 in1.75')[0].s, 96);
});
await test('harmony moves every part, a small letter leaves the drums out, sections alike are one', () => {
  assert.deepEqual(notes('Am <0534>;bass:0').slice(0, 4).map((/** @type {any} */ x) => x.n), [33, 41, 38, 40]); assert.deepEqual(notes('Am <0534>;piano:0 stay').slice(0, 3).map((/** @type {any} */ x) => x.n), [69, 69, 69]); C.exec('song.init', {}, { confirmed: true });
  const s = One.build(get('Am AaA;bass:0;drums:k8'), 'X'); assert.deepEqual(s.sections.map((/** @type {any} */ x) => x.scene), ['s1', 's2', 's1']); assert.equal(s.scenes[1].pats[1], -1); assert.equal(s.tracks[0].patterns[0].len, 64, 'it comes round every four bars');
});
await test('played with others: the tune in front, accents by the metre, no two alike, the octave the second time', () => {
  const r = get('F 168 3/4 AA;up:0;comp:.[2,4][2,4];violin:424|7_6'), role = Object.fromEntries(r.tracks.map((/** @type {any} */ t) => [t.name, t.role])); assert.deepEqual(role, { up: 'bass', comp: 'under', violin: 'tune', 'violin high': 'octave' });
  const s = One.build(r, 'X'), level = (/** @type {string} */ n) => s.tracks.find((/** @type {any} */ t) => t.name === n).level; assert(level('Comp') < 0.6 * level('Violin')); assert(level('Violin high') < 0.5 * level('Violin'));
  const v = r.tracks[2].secs[0].notes; assert(v[0].v > v[1].v && v[0].v > v[2].v, 'the first beat is strongest'); for (let i = 1; i < v.length; ++i) assert.notEqual(v[i].v, v[i - 1].v);
  assert.equal(r.tracks[3].secs[0].notes.length, 0); assert.equal(r.tracks[3].secs[1].notes.length, v.length); assert.equal(JSON.stringify(get('F 168 3/4 AA;up:0;comp:.[2,4][2,4];violin:424|7_6').tracks[2].secs), JSON.stringify(r.tracks[2].secs), 'the same each time');
  assert.deepEqual(get('C AA;bass:0;violin:0242 plain').tracks.map((/** @type {any} */ t) => t.name), ['bass', 'violin']);
});
await test('a round: an octave for each voice, and who comes in stands out', () => {
  const r = get('C;music:0120 &2*2'), s = One.build(r, 'X'); assert.deepEqual(One.made(r).parts.map((/** @type {any} */ p) => p.notes[0].n), [72, 60, 84]); assert.deepEqual(One.made(get('C;music:0120 &2+0')).parts.map((/** @type {any} */ p) => p.notes[0].n), [72, 72], 'a move that is written is kept');
  const lane = s.automation.find((/** @type {any} */ a) => a.target.track === 0); assert.equal(lane.target.param, 'level'); assert(lane.points.at(-1).val < lane.points[0].val);
});
await test('lines in one range are of one weight and struck evenly; a bass that comes in is lighter, and those over it thinner', () => {
  const r = get('Cpel 100 AA;saron:1312|4310|5453|4120;kenong:_|...4;vibes:t*4%5xA'), s = One.build(r, 'X'), role = (/** @type {string} */ n) => r.tracks.find((/** @type {any} */ t) => t.name === n); assert.equal(role('saron').role, 'equal'); assert.equal(role('vibes').role, 'equal');
  const v = role('saron').secs[0].notes.map((/** @type {any} */ x) => x.v); assert(Math.max(...v) - Math.min(...v) < 14, 'even'); assert.equal(s.tracks[0].level, 74); assert(r.tracks.some((/** @type {any} */ t) => t.name === 'vibes high'));
  const f = get('C;oboe,flute,cello:0242|4320 &2+4 &4-7'), ends = f.tracks.map((/** @type {any} */ t) => t.ride.at(-1)[1]); assert.deepEqual(ends, [0.45, 0.45, 0.7]);
});
await test('echo and room have a bus to go to, one for the song', () => {
  const s = One.build(get('C;stab:0;skank:0 room0..50;bass:0'), 'X'); assert.equal(s.buses.length, 2); for (const t of s.tracks.slice(0, 2)) assert(t.sends[0] > 0); const lane = s.automation[0]; assert.deepEqual([lane.target.param, lane.target.k], ['send', 1]);
});
await test('a part alone joins the open song, one Undo, and the rest stays', async () => {
  await C.exec('song.line', { text: 'Am 126 <0534> AaA;bass:0x8;drums:k8' }); const was = JSON.stringify(M.song); await C.exec('song.line', { text: 'violin:024' });
  assert.equal(M.song.tracks.length, 3); assert.equal(M.song.bpm, 126); assert.equal(M.song.sections.length, 3); const v = M.song.tracks[2], p = v.patterns[M.song.scenes[0].pats[2]]; assert.equal(p.notes.find((/** @type {any} */ x) => x.s === 16).n - p.notes[0].n, 8, 'it goes with the harmony');
  await C.exec('song.line', { text: 'bass:0x2' }); assert.equal(M.song.tracks.length, 3); assert.equal(M.song.tracks[0].patterns[0].notes[0].s, 2); w.S88Doc.undo(); w.S88Doc.undo(); assert.equal(JSON.stringify(M.song), was);
});
await test('what is wrong says what would have worked', () => {
  no('Am;bass:0 xQ', /x8 on the beat/); no('Am;bazz:0', /No sound is called.*bass/); no('Am;drums:q8', /k kick/); no('Am;bass:0 q', /a rest is/); no('Am;bass:&2', /Write the music first/); no('Am;piano:t*9', /%8/); no('Am;bass:0 cut900', /0 to 100/); no('Am;foo', /colon/); no('Am;bass:0 %4', /needs a word/); no('Am;bass:0 %4stay', /cannot stand/); no('Am;bass,drums:0', /a part for each/);
});
console.log(n + ' passed'); process.exit(0);
