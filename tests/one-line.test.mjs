// A SONG IN ONE LINE (docs/ONE-LINE.md): the library's lines (ui/spl/lines) each play, in more than one part, in their scale, and give
// note for note what they gave when they were written in digits, as few as would do; and what each form of the language gives. node tests/one-line.test.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), H = require('./headless').boot(); await H.ready;
const w = globalThis.window, A = w.S88App, M = w.S88, C = w.S88C, One = A.oneLine; await One.ready();
/** the songs as they were heard and marked good, in digits: written in names they may not change by a note @type {Record<string, string>} */
const DIGITS = {
  acid: 'Am 126 AAaB <0 5 3 4>; acid:0702041 xDB !9 ^2 %4[97642023467] %8+-2 cut20..85 res60 stay / -2 5 -3 6 0 2 -3 xDB; pad:[0,2,4]x8 room15..55; stab:.|[0,2,4]x(3,16) echo0..60..15 / [0,2,4]x(5,16); drums:k8 c08 h2 %8s000F / k8 c08 hA %4s000B',
  blues: 'Amix 96 <000033004304> swing66 AABA; up:0245 %4[7654] / 0457; comp:[2b,6]x2 echo0..40..10 / [2b,6]x(3,8); sax:4[67]2b0|. %4[[54]2b0_] / [76][54]2b0|4_2b0; organ:.[0,2b,4]x(2,8) room15..45 / [0,2,4]x2; jazz:k8 b(3,8) %4s000B / k8 hA s08',
  drone: 'Dhij 60 AAaB; drone:[0,4] room20..65..25; tanpura:4770 / 7420; flute:<0 1 2 1> %4[5_42] %8+-2 / 2102|3210; sitar:.|7 8 9 (11) %4[5421] echo0..55..15 &2+0; hands:k(3,8) h(5,16) %4t000F / k(5,16) s08 %4t000F',
  dub: 'Am 144 AaBA <0034>; bass:04742xA38 %4[0]x(3,8) / 0742x8 %2+-1; skank:[0,2,4]x2 echo0..60..15 / [0,2,4]x(3,8); drums:k08 r02 hA %8s000B / k8 r08 hF %4s000F; clarinet:.|.|4764x(2,16) room20..60 / 7642x(3,8) %4_; pad:[0,4]x8 cut30..75 / [0,2,4]x4',
  fugue: 'C 92 AABACA; oboe,flute,cello:7453|[43][21]0_|[76]5_4|48_[76]|7675|4[56][56]5|7[87]_[65]|46_[78] / 7[87]65|4321 / 9876|5432 &2+4 &4-7; strings:0_4_ / 5_2_ / 3_4_ room20..50',
  gamelan: 'Cpel 100 AAaB; saron:1312|4310|5453|4120 / 5431|2104|3120|4531 %4+-1; kenong:_|...4 / .|..4.; vibes:t*4%5xA %4_ echo0..50..15 / t*3%5x(5,16); flute:.|4310|5_4_ / 5431 %4[5_42] room15..55; gamelan:k(1,64) h(5,16) / k(1,32) s08 %4hF; gong:0...|.... / 0_..',
  jungle: 'Fm 168 AAaB <0053>; breaks:kA030 s0949 hA %4s094F in1.75 / kA20 s094F hF %4s0F0F; reese:0 %2[0_7_] cut25..85 / 0420 %4+-1; pad:[0,2,4] room15..60 / [0,2,4,6] echo0..55..15; pluck:.|0474x(5,16) / 7642x(3,8) %4[0247]; sub:0 _ . _ / 0 . 4 .',
  lofi: 'Dm 82 AAaB <0364>; keys:[0,2,4,6] room20..55 / [0,2,4]x(3,8); up:0.4 0x9 %4[0246]x8 / 0420x8; lofi:k90 s08 hA %4k9A / k82 s08 h2 %4s000F; vibes:t*4%7x(5,16) %2_ echo0..55..15 / 420. x(3,8); guitar:.|420. %4[5420] cut35..80 / 0246 %4_ .',
  maths: 'Dpen 120 AABA; kalimba:t*5%12x(bits(t)%2) %4x(t%3<1) pan-45..45 / t*3%10x(bits(t+1)%2); marimba:t%7*2x(prime(t)) %8r echo0..50..15 / t%5*3x(t%4<2); bass:t%4x(t%8<1) cut25..80 / 0240x8; drums:k(3,8) h(fib(t%32)) %4s000F / k8 s08 h(bits(t)%2)',
  minuet: 'G 120 3/4 AABB; harpsi:479|864|752|[32]1_|[34]57|427|531|21_ / 468|[98]85|53#1|4_.|864|7[67]4|[54][32]1|0_.; harp:0|&-1*6|-3 / -3|-4#|-7-6_|-3|-4|-5|-4-6-3|-7',
  phases: 'Edor 144 AABA; marimba:0145610541652xF &.0625*2 echo0..50..15 / 64310134xF; up:0|5|3|4 / 0|2|3|4 %4+-1; flute:.|.|(-3) (-1) 0 1 %4_ room15..55 / 0 -1 -3 -4; drums:k8 hA %8s000B / k8 c08 h2 .',
  round: 'C 112 AABA; music:0120|&|234_|&|[45][43]20|&|0-30_|& / -3 -2 -1 4|234_|3210|-3 _ 0 _ &2*3 room20..60..20; cello:7_|4_|7_|4_ / 9_|8|7|4_ echo0..45..10; brushes:k800 h2 %4s000B / k8 s08 hA',
  samba: 'G 104 AaBA <0145>; guitar:[2,4,6]x(5,16) room15..50 / [0,2,4]x(7,16); up:04xB %4[0454] / 05xB; samba:k8 hF b(7,16) %4s000F / k8 hA b(5,16) %4c0F0F; flute:4.67|9_75|8. (10) (11)|(10)_97 / 9876|5424 echo0..55..15 stay',
  techno: 'Fm 132 AbBA; stab:[0,2,4]x(3,16) %4+-1 cut20..85 / [5,7,9][4,6,8]x(5,16) %4x(7,16) echo0..60..15; acid:-7 0 -1 -3 xA %4+-2 / -2 -1 0 -3 xF cut30..90 res65 room10..40; bass:0x2 / 5x2 %2+-1; drums:k8 c08 h2 %8s000F / k8 c08 hA %4s0F0F',
  waltz: 'F 168 3/4 AABACA <05140540>; up:0 / 3|4|0|2 / 5|2|4|0; comp:.[2,4][2,4] room15..50 / .[0,2][2,4]; violin:424|(12) _ (11)|535|8__|424|(12) _ (11)|868|7__ / 9_7|(10) [(11) (12)] (13)|(10)_8|8__ / (12) (11) (10)|987|896|7__ echo0..45..15 stay',
};
/** the notes outside the scale that are meant: the raised fourth that turns the minuet to D, the blue third @type {Record<string, number[]>} */
const OUTSIDE = { minuet: [1], blues: [0, 5, 7] };
let n = 0; const test = async (/** @type {string} */ name, /** @type {() => any} */ fn) => { await fn(); ++n; console.log('ok   ' + name); };
const dir = new URL('../ui/spl/lines/', import.meta.url), lineOf = (/** @type {string} */ id) => (/^song\.line .*?text="([^"]+)"/m.exec(readFileSync(new URL(id + '.spl', dir), 'utf8')) || [])[1] || '';
const ids = readdirSync(dir).map(f => f.replace('.spl', '')); assert.deepEqual(ids, Object.keys(DIGITS));
const engine = await require('../tools/spl-engine.js')(44100);

for (const id of ids) await test(id, async () => {
  const text = lineOf(id), music = (/** @type {string} */ t) => { const r = One.read(t); assert(r.ok, r.error); return r.tracks.map((/** @type {any} */ x) => ({ name: x.name, role: x.role, ride: x.ride, sets: x.sets, secs: x.secs.map((/** @type {any} */ s) => s.notes) })); }; assert.ok(text.length >= 240 && text.length <= 300, `${id} length ${text.length} should be a full 240..300 char post`); assert.deepEqual(music(text), music(DIGITS[id] || ''), 'the same music as in digits'); assert.equal(One.read(text).hint, '');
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
await test('notes by name: written together, a b that is a flat or a note, octaves, and steps beside them', () => {
  const said = (/** @type {string} */ t, bars = 1) => notes(t).filter((/** @type {any} */ x) => x.s < 16 * bars).map((/** @type {any} */ x) => w.S88Phrase.name(x.n, M.scaleSteps('MAJOR') && get(t).cx.key, get(t).cx.scale)).join(' ');
  assert.equal(said('G;violin:gabc'), 'g4 a4 b4 c4'); assert.equal(said('G;violin:f#gab'), 'f#4 g4 a4 b4'); assert.equal(said('F;violin:bbag'), 'bb4 a4 g4'); assert.equal(said('C;violin:bbag'), 'b4 b4 a4 g4'); assert.equal(said('Cm;violin:gabbb'), 'g4 ab4 bb4'); assert.equal(said('G;violin:[ab] c'), 'a4 b4 c4');
  
  // a space always parts two notes; written together the key decides, a word of two letters too
  for (const [t, sharp, flat] of [['ab', 'a4 b4', 'ab4'], ['a b', 'a4 b4', 'a4 b4'], ['[ab] c', 'a4 b4 c4', 'ab4 c4'], ['[a b] c', 'a4 b4 c4', 'a4 b4 c4'], ['gab', 'g4 a4 b4', 'g4 ab4'], ['g ab', 'g4 a4 b4', 'g4 ab4'], ['ga b', 'g4 a4 b4', 'g4 a4 b4'], ['eb4 g', 'e4 b4 g4', 'eb4 g4'], ['[c,eb]', 'c4 e4 b4', 'c4 eb4'], ['<ab c>', 'a4', 'ab4']]) { assert.equal(said('G;violin:' + t), sharp, t + ' in G'); assert.equal(said('Cm;violin:' + t), flat, t + ' in C minor'); }
  assert.match(get('G;violin:c eb').hint, /"eb" is e and then b.*write d#/); assert.equal(get('Cm;violin:c eb').hint, ''); assert.equal(get('G;violin:gab').hint, ''); assert.match(get('C <c bb>;bass:0').hint, /write a#/); assert.equal(on('C;violin:c d# g'), '0:60 5:63 11:67');
  assert.equal(on('C;violin:C E G'), on('C;violin:c e g')); assert.equal(on('C;violin:c_.e'), '0:60 12:64'); assert.equal(on('C;violin:cegx8'), '0:60 4:64 8:67 12:60'); assert.equal(on('C;violin:[c,e,g]'), '0:60 0:64 0:67'); assert.equal(on('C;violin:<c e g>', 3), '0:60 16:64 32:67');
  assert.equal(on('C;violin:c5|d', 2), '0:72 16:74', 'an octave carries on'); assert.equal(notes('C;violin:c5 d %4[e]').find((/** @type {any} */ x) => x.s === 48).n, 64, 'after % the part begins in its own'); assert.equal(on('C;violin:c5 0 2'), '0:72 5:60 11:64', 'steps count from the part\'s own octave'); assert.equal(on('C;violin:cdef|&+1', 2), on('C;violin:cdef|defg', 2));
  for (const k of ['C', 'G', 'Bm', 'Ab']) assert.equal(One.made(get(k + ';bass:a')).parts[0].notes[0].n, 45, 'a part begins in the same octave in every key');
  assert.match(get('C;violin:c5 b a').hint, /b after c5 is b5.*write b4/); assert.equal(get('C;violin:c5 b4 a').hint, ''); assert.equal(get('Eblu;bass:0').cx.key, 4);
});
await test('a chord by its name; what is named stays, what is a step goes with the chord', () => {
  const at = (/** @type {string} */ t, /** @type {number} */ bar, part = 0) => notes(t, part).filter((/** @type {any} */ x) => x.s === 16 * bar).map((/** @type {any} */ x) => x.n % 12);
  for (const h of ['<Am F C G>', '<a f c g>', '<afcg>', '<Am F | C G>']) assert.deepEqual(notes('Am ' + h + ';pad:[0,2,4]'), notes('Am <0526>;pad:[0,2,4]'), h);
  assert.deepEqual(at('Am <Am E>;organ:[0,2,4]', 1), [4, 8, 11], 'E has its g#'); assert.deepEqual(at('Am <a e>;organ:[0,2,4]', 1), [4, 7, 11], 'a small letter is the chord of the key'); assert.deepEqual(at('C <C Bb>;organ:[0,2,4]', 1).sort(), [10, 2, 5]); assert.deepEqual(at('C <C G7>;organ:[0,2,4,6]', 1).sort((/** @type {number} */ a, /** @type {number} */ b) => a - b), [2, 5, 7, 11]);
  assert.deepEqual([0, 1, 2, 3].map(b => at('Am <Am F C G>;violin:a 0', b)[0]), [9, 9, 9, 9]); assert.equal(on('Am <Am F C G>;violin:a 0', 2), '0:69 8:69 16:69 24:77'); assert.deepEqual(notes('Am <Am F>;pad:a5')[0].n, 81, 'a pad leaves a named note where it is');
  const s = One.build(get('Am <Am E7>;pad:[0,2,4]'), 'X'); assert.deepEqual(s.progs[0].chords.map((/** @type {any} */ c) => (c.deg || c.root) + ' ' + c.q), ['I MIN', 'E 7']);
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
await test('a part that joins finds the chords the line had, the ones out of the key too', async () => {
  await C.exec('song.line', { text: 'Am 126 <Am E7 Dm!2>;bass:0' }); await C.exec('song.line', { text: 'organ:[0,2,4]' }); const all = One.read('Am 126 <Am E7 Dm!2>;bass:0;organ:[0,2,4]'), v = M.song.tracks[1]; assert(all.ok);
  assert.deepEqual(v.patterns[0].notes.filter(x => x.s < 64).map(x => x.n), One.made(all).parts[1].notes.filter((/** @type {any} */ x) => x.s < 64).map((/** @type {any} */ x) => x.n));
});
await test('a _ that begins a bracket holds the note before it, over a bar line and under a rhythm too', () => {
  const long = (/** @type {string} */ t, end = 2) => notes(t).filter((/** @type {any} */ x) => x.s < end * 16).map((/** @type {any} */ x) => x.s + ':' + x.n + '+' + Math.round(x.l)).join(' ');
  assert.equal(long('D;violin:f# [_ e] e _', 1), long('D;violin:[f# _ _ e]@2 e _', 1), 'a dotted quarter and an eighth');
  const over = notes('C;violin:c d e f|[_ g] a b _'), whole = notes('C;violin:c d e f|. a b _'); const f = over.find((/** @type {any} */ x) => x.s === 12), g = over.find((/** @type {any} */ x) => x.s === 18), f0 = whole.find((/** @type {any} */ x) => x.s === 12);
  assert.equal(g.n, 67); assert.equal(Math.round(f.l - f0.l), 2, 'an eighth longer, over the bar line');
  assert.equal(on('C;violin:c e [_ g] x8', 2), on('C;violin:c e _ g x8', 2), 'under a rhythm it takes a stroke');
  for (const t of ['[_ e] c', 'c . [_ e] c', '. | [_ e]', '[_ d,f] c']) assert.throws(() => { const r = One.read('C;violin:' + t); if (!r.ok) throw new Error(r.error); One.made(r); }, /NOTHING BEFORE IT/i, t);
});
await test('after a chord the octave of its first note carries on', () => {
  const at = (/** @type {string} */ t, /** @type {number} */ s) => notes(t).filter((/** @type {any} */ x) => x.s === s).map((/** @type {any} */ x) => x.n).join();
  assert.equal(at('Dm 3/4 bars4;pad:[d,f,a,c5]|.|[d,f,a,c5]|.', 24), '62,65,69,72', 'the second chord is the first again');
  assert.equal(at('C;violin:[c,e5] d', 8), '62'); assert.equal(at('C;violin:[[c,e5] d]', 8), '62', 'in a bracket too'); assert.equal(at('C;violin:[c5,e] d', 8), '74'); assert.equal(at('C;violin:[c e5] d', 8), '74', 'a bracket that is no chord carries on as ever');
});
await test('what is wrong says what would have worked', () => {
  no('C;violin:c h', /no h here.*b/); no('C;violin:c4|a9', /c-1 to g9/); no('G 100 d4 g4 b4', /stand in a part/); no('C;violin:c42', /octave, one digit/); no('C;violin:do re', /"do" is no note/); no('C <Cxyz>;bass:0', /no chord that is known/); no('C <am>;bass:0', /Am/); no('C <Hm>;bass:0', /no h/); no('C <C\/E>;bass:0'.replace('\\', ''), /bass:e/); no('C <C5>;bass:0', /no third/); no('Cpen <Am>;bass:0', /small letters/);
  no('Am;bass:0 xQ', /x8 on the beat/); no('Am;bazz:0', /No sound is called.*bass/); no('Am;drums:q8', /k kick/); no('Am;bass:0 q', /a rest is/); no('Am;bass:&2', /Write the music first/); no('Am;piano:t*9', /%8/); no('Am;bass:0 cut900', /0 to 100/); no('Am;foo', /colon/); no('Am;bass:0 %4', /needs a word/); no('Am;bass:0 %4stay', /cannot stand/); no('Am;bass,drums:0', /a part for each/);
});
console.log(n + ' passed'); process.exit(0);
