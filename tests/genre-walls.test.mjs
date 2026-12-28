// The walls the readers of the genres met (docs/GENRE-READING.md), one test each: what a script asks for is what plays.
import S88L10n from '../ui/lib/l10n/index.js';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { band } from '../tools/genre_songs.mjs';

const require = createRequire(import.meta.url), B = band(), G = require('../ui/genre-spl.js');
const box = vm.createContext({ S88L10n, window: {}, console });
vm.runInContext(readFileSync(new URL('../ui/os/core/spl.js', import.meta.url), 'utf8'), box);
const Spl = box.window.S88Spl, ok = s => console.log('ok   ' + s);
const PLAIN = 'tempo: 100, drums: {kick: [0, 8], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14]}, melody: {style: "song"}, form: {even: true}';
const BAND = PLAIN + ', bassline: {style: "rock eighths"}, comping: {style: "strum"}';
const FORM = 'form: {even: true, sections: [{role: "intro", bars: 4}, {role: "verse", bars: 8}, {role: "solo", bars: 8}, {role: "chorus", bars: 8}, {role: "outro", bars: 4}]}';
/** a line written a character a step ("5-3.", held and then a rest) as notes: [step, degree, length] */
const line = t => JSON.stringify([...t.matchAll(/([1-9a-i])(-*)/g)].map(m => [m.index, m[1] > '9' ? 96 - m[1].charCodeAt(0) : +m[1], 1 + m[2].length]));
/** a song of a script's fields: its parts by name, each a list of bars */
async function make(src, seed = 3) {
  const r = await G.run('let genre = {name: "TRY", ' + src + '}', { Spl, of: () => null });
  assert.deepEqual(r.errors, [], src);
  assert.deepEqual(G.differ(G.read(r.genre), r.whole), {}, 'the record reads back');
  B.setWrittenGenres([Object.assign(r.genre, { family: 'FOLK', x: 0, y: 0, kin: [] })]);
  const song = B.build(null, { genre: 'TRY', seed }), flat = t => { const l = B.flatten(song, t); return Array.from({ length: song.band.bars }, (_, b) => l[b] || []); };
  const track = n => song.tracks.find(t => t.name === n) || (/^\d$/.test(n) ? song.tracks[song.band.members[n]] : null);
  return { song, track, bars: n => { const t = song.tracks.indexOf(track(String(n))); return t < 0 ? Array.from({ length: song.band.bars }, () => []) : flat(t); } };
}
const sounds = l => l.filter(b => b.length).length, near = (a, b, by) => Math.abs(a - b) <= by;
/** a track's loudness as it is set: its fader and its instrument's own gain, in dB */
const loud = t => 20 * Math.log10(t.level / 100) + ((t.mode === 3 ? t.kit[0] : t.patch)?.gain || 0);

{ // ---- the players made from the tune
  for (const plays of ['answers', 'running']) {
    const a = await make(PLAIN.replace(/form.*/, FORM) + `, counter: {sound: "Flute, model", plays: "${plays}"}`), l = a.bars('COUNTER');
    for (const [role, from, to] of [['intro', 0, 4], ['verse', 4, 12], ['solo', 12, 20], ['chorus', 20, 28]]) assert(sounds(l.slice(from, to)) > 0, plays + ' plays in the ' + role);
  }
  // a tune that never stops is still answered
  const b = await make(PLAIN.replace('melody: {style: "song"}', 'lead: {line: ' + line('1---2---3---5---') + '}') + ', counter: {sound: "Flute, model", plays: "answers"}');
  assert(sounds(b.bars('COUNTER')) > b.song.band.bars / 8, 'one bar in four at least');
  ok('answers and running, wherever there is music');
}
{ // ---- level
  for (const [part, m] of [['lead', 3], ['chords', 2], ['bass', 1], ['drums', 0]]) {
    const sound = { lead: 'Flute, model', chords: 'Electric guitar, model', bass: 'Finger bass, model', drums: 'Electronic kit, sampled' }[part], at = [];
    for (const level of [-24, 0, 12, 24]) at.push(loud((await make(m ? BAND + `, ${part}: {sound: "${sound}", level: ${level}}` : BAND.replace('drums: {', `drums: {kit: "${sound}", level: ${level}, `))).track(String(m))));
    assert(near(at[1] - at[0], 12, 1.2), part + ' goes down: ' + at); assert(near(at[2] - at[1], 6, 0.8) && near(at[3] - at[2], 6, 0.8), part + ' goes up: ' + at);
  }
  ok('a level is half a decibel a step, up and down, for every player');
}
{ // ---- a piano in two hands
  const piano = level => make(BAND + `, chords: {sound: "Grand piano, model", level: ${level}}, bass: {sound: "Upright bass, model"}, lead: {sound: "Flute, model"}`), a = await piano(-12), b = await piano(12);
  assert(near(loud(b.track('PIANO')) - loud(a.track('PIANO')), 12, 1.5), 'its level'); assert(sounds(a.bars('LEFT HAND')) && sounds(a.bars('RIGHT HAND')), 'both hands play');
  const all = level => make(BAND + `, chords: {sound: "Grand piano, model", level: ${level}}, bass: {sound: "Grand piano, model", level: ${level}}, lead: {sound: "Grand piano, model", level: ${level}}`);
  assert(near(loud((await all(8)).track('PIANO')) - loud((await all(-8)).track('PIANO')), 8, 1.5), 'and where one piano is the whole band');
  ok('a piano is as loud as its genre asks');
}
{ // ---- a chord without the home note
  const a = await make(PLAIN.replace(', form: {even: true}', '') + ', scale: "dorian", harmony: {follow: "stay", verse: [1, 7], chorus: [1, 7], bridge: [1, 7]}, comping: {style: "strum"}, form: {even: true, sections: [{role: "verse", bars: 8}]}');
  assert.equal(sounds(a.bars(2)), 8, 'every bar has its chord'); ok('no chord goes silent');
}
{ // ---- written, and in an intro
  const two = 'bass: {line: ' + line('1.1.5.5.1.1.5.5.') + '}, form: {even: true, sections: [{role: "intro", bars: 4}, {role: "verse", bars: 8}]}', a = await make(PLAIN.replace(/form.*/, two));
  assert.equal(a.bars(1)[1].length, 8, 'the bass figure is whole');
  const named = await make(PLAIN.replace(/form.*/, 'form: {even: true, sections: [{role: "intro", bars: 4, with: ["drums", "lead"]}, {role: "verse", bars: 8}, {role: "break", bars: 4, with: ["drums"]}, {role: "verse", bars: 8}]}'));
  assert(named.bars(0).slice(0, 3).every(b => b.some(n => n.n === 0) && b.some(n => n.n === 1)), 'a drummer named in an intro plays the groove'); assert(sounds(named.bars(3).slice(0, 4)) > 2, 'and the lead its tune'); assert.equal(sounds(named.bars(0).slice(12, 16)), 4, 'and the drums in a break');
  ok('an intro plays what is written for it');
}
{ // ---- a hook
  const form = 'form: {even: true, sections: [{role: "verse", bars: 8}, {role: "chorus", bars: 8}]}', a = await make(PLAIN.replace(/form.*/, form) + ', voice: {sound: "Alto, sung", plays: "refrain"}'), v = a.bars('VOICE');
  assert.equal(sounds(v.slice(0, 8)), 0); assert.equal(sounds(v.slice(8)), 8, 'every bar of the chorus');
  const b = await make(PLAIN.replace(/form.*/, form) + ', voice: {sound: "Alto, sung", plays: "refrain", line: ' + line('5-5-6-5-3---....' + '5-5-6-5-1---....') + '}'), w = b.bars('VOICE').slice(8);
  assert.deepEqual(w[0].map(n => n.s), [0, 2, 4, 6, 8]); assert.deepEqual(w[1].map(n => (n.n - w[1].at(-1).n)), [7, 7, 9, 7, 0], 'as written'); assert.deepEqual(w[2].map(n => n.n), w[0].map(n => n.n));
  ok('a refrain carries a hook, made or written');
}
const shape = (...sections) => 'form: {even: true, sections: [' + sections.join(', ') + ']}', steady = PLAIN.replace(/, melody.*/, ''), pitch = l => l.map(n => n.n), root = n => ((n % 12) + 12) % 12;
{ // ---- a second player with a line of his own, note for note, beside a leader with another
  const mine = '[[0, 12, 2], [6, "b3", 2], [16, 1, 8], [70, 5, 4]]', a = await make(steady + `, counter: {sound: "Flute, model", plays: "as written", line: ${mine}}, ` + shape('{role: "verse", bars: 10}')), l = a.bars('COUNTER');
  assert.deepEqual(l.slice(0, 5).map(b => b.map(n => n.s)), [[0, 6], [0], [], [], [6]]); assert.deepEqual(l[5].map(n => n.n), l[0].map(n => n.n), 'round again'); assert.equal(l[0][0].n - l[1][0].n, 19, 'as high as it is written');
  const none = await G.run('let genre = {name: "TRY", ' + steady + ', counter: {sound: "Flute, model", plays: "as written"}}', { Spl, of: () => null }); assert.match(none.errors.map(e => e.text || e.message || JSON.stringify(e)).join(), /needs a line/);
  ok('a player beside the four plays his line as written');
}
{ // ---- a line as written
  const tune = '[[0, 1, 4], [4, "#4", 4], [8, 12, 8], [16, -3, 16], [64, 5, 16]]', a = await make(steady + `, lead: {sound: "Violin, model", phrases: "as written", line: ${tune}}, ` + shape('{role: "verse", bars: 12}'));
  const l = a.bars(3), at = l[0][0].n; assert.deepEqual(pitch(l[0]).map(n => n - at), [0, 6, 19]); assert.deepEqual(pitch(l[1]).map(n => n - at), [-5]);
  assert.equal(l[2].length, 0); assert.deepEqual(pitch(l[4]).map(n => n - at), [7]); assert.deepEqual(pitch(l[5]), pitch(l[0]), 'five bars, round and round');
  const s = await make(PLAIN.replace(/form.*/, shape('{role: "verse", bars: 8}', '{role: "chorus", bars: 4, line: [[0, 5, 8], [8, 3, 8], [16, 1, 16]]}')));
  assert.deepEqual(s.bars(3).slice(8).map(b => b.length), [2, 1, 2, 1], 'a section\'s own tune'); ok('a tune is played as it is written');
}
{ // ---- who has the tune
  const a = await make(BAND.replace(/form: .*?}, /, '') .replace(', form: {even: true}', '') + ', counter: {sound: "Flute, model", plays: "held"}, ' + shape('{role: "verse", bars: 8}', '{role: "verse", bars: 8, lead: "counter"}', '{role: "solo", bars: 8, lead: ["counter", "lead"]}'));
  const lead = a.bars(3), other = a.bars('COUNTER'); assert(sounds(lead.slice(0, 8)) > 5); assert.equal(sounds(lead.slice(8, 16)), 0, 'the lead rests'); assert(other.slice(8, 16).flat().length > 14, 'and the flute has its tune');
  assert(sounds(other.slice(16, 20)) > 2 && sounds(lead.slice(16, 20)) === 0 && sounds(lead.slice(20, 24)) > 2, 'four bars each in the solo'); ok('a second lead, and soloists who trade');
}
{ // ---- inner parts and kettledrums
  const a = await make(BAND + ', counter: {sound: "Alto, sung", plays: "alto"}, voice: {sound: "Tenor duet, sung", plays: "tenor"}, drone: {sound: "Kettle drum, built", plays: "kettledrums"}'), tune = a.bars(3).flat(), alto = a.bars('COUNTER').flat();
  assert(alto.length > tune.length * 0.9, 'it speaks with the tune'); assert(a.bars('VOICE').flat().length > tune.length * 0.9);
  const drums = new Set(a.bars('DRONE').flat().map(n => root(n.n - a.song.key - 0))); assert([...drums].every(p => [0, 7].includes(p) || a.song.band.lift), 'the key note and its fifth: ' + [...drums]); ok('an alto, a tenor and a pair of kettledrums');
}
{ // ---- a section's own metre, key, scale, chords and styles
  const a = await make(BAND.replace(', form: {even: true}', '') + ', ' + shape('{role: "verse", bars: 8}', '{role: "bridge", bars: 8, meter: "7/8", groove: {kick: [0], snare: [8]}}', '{role: "verse", bars: 8}')), f = a.song.band.form;
  assert.deepEqual(f.map(s => s.bars), [8, 7, 8], 'eight bars of seven eighths are seven bars of four'); const kicks = a.bars(0).slice(8, 15).flatMap((b, i) => b.filter(n => n.n === 0).map(n => i * 16 + n.s));
  assert.deepEqual(kicks, [0, 14, 28, 42, 56, 70, 84, 98]); assert(a.bars(2).slice(8, 15).flat().length > 7); assert(a.bars(3).slice(8, 15).flat().length > 3);
  const t = await make(BAND.replace(', form: {even: true}', '') + ', ' + shape('{role: "verse", bars: 4}', '{role: "chorus", bars: 4, meter: "12/8", groove: {hat: [0, 1, 2]}}')); assert(t.bars(0).slice(4).flat().length >= 12, 'triplets in a song of four');
  const k = await make(BAND.replace(', form: {even: true}', '').replace('melody: {style: "song"}', 'lead: {phrases: "as written", line: [[0, 1, 8], [8, 5, 8]]}') + ', ' + shape('{role: "verse", bars: 4}', '{role: "verse", bars: 4, key: "half step up"}')), n = k.bars(3);
  assert.equal(root(n[4][0].n - n[0][0].n), 1); assert.equal(root(k.bars(1)[4][0].n - k.bars(1)[0][0].n), 1, 'the bass too');
  const m = await make(BAND.replace(', form: {even: true}', '') + ', ' + shape('{role: "verse", bars: 8}', '{role: "verse", bars: 8, scale: "minor", chords: [1, 4], comping: "jazz comping"}')), third = l => new Set(l.flat().map(x => root(x.n - m.song.key)));
  assert(!third(m.bars(3).slice(8)).has(4), 'no major third in the minor section'); assert(!third(m.bars(2).slice(8)).has(4)); assert.equal(m.song.progs.length, 2); ok('a section with music of its own');
}
{ // ---- no beat
  const a = await make('meter: "none", tempo: 60, melody: {style: "song"}, drums: {plays: false}, drone: {sound: "Harmonium, model"}, form: {even: true}'); assert.equal(a.song.band.free, 1); assert(a.song.tempo.length > a.song.band.bars, 'the time is never still');
  const v = a.bars(3).flatMap(b => b.filter(n => n.s % 16 === 0)).map(n => n.v), w = a.bars(3).flatMap(b => b.filter(n => n.s % 4)).map(n => n.v), mean = l => l.reduce((p, q) => p + q, 0) / l.length; assert(near(mean(v), mean(w), 6), 'and no beat is louder'); ok('music with no beat');
}
{ // ---- where a player stands, a mute, a loop, a filter that opens, a riser
  const a = await make(BAND + ', chords: {sound: "Nylon guitar, model", mute: true}, bass: {loop: 5, opens: 8}, counter: {sound: "Trumpet, model", plays: "counter", pan: -60, reverb: 70, mute: true, loop: 7}');
  const c = a.track('COUNTER'); assert.equal(c.pan, -60); const dry = (await make(BAND + ', counter: {sound: "Trumpet, model", plays: "counter", reverb: 0}')).track('COUNTER'); assert(c.sends[2] > dry.sends[2] + 10, 'and more of the hall'); assert.equal(c.patch.ops.find(o => o.type === 'BRASS').snap, 90, 'a mute in its bell'); assert(a.bars(2).flat().every(n => n.l <= 2), 'a hand on the strings');
  const bass = a.bars(1).slice(0, 16).flatMap((b, i) => b.map(n => [i * 16 + n.s, n.n])), first = a.song.band.form.find(s => s.role === 'VERSE'), from = first.start * 16, at = bass.filter(([s]) => s >= from && s < from + first.bars * 16).map(([s]) => (s - from) % 20);
  assert(new Set(at).size <= bass.filter(([s]) => s >= from && s < from + 20).length, 'five beats, round and round'); assert(a.track('1').patterns.some(p => p.lanes.some(l => l.dst === 'CUTOFF' && l.vals.at(-1) > l.vals[0])), 'its filter opens');
  const r = await make(BAND.replace(', form: {even: true}', '') + ', ' + shape('{role: "verse", bars: 8}', '{role: "build", bars: 8, riser: true, opens: ["chords"]}', '{role: "drop", bars: 8}')); const up = r.bars('RISER');
  assert.equal(sounds(up.slice(0, 8)), 0); assert(sounds(up.slice(8, 16)) > 0); assert.equal(sounds(up.slice(16)), 0); ok('pan, reverb, mutes, loops, filters and a riser');
}
{ // ---- a syllable cut, a beat in three, a chord and a row outside the scale
  const held = 'lead: {sound: "Lead singer, sung", line: ' + line('1-------5-------') + ', chop: "always"}', a = await make(PLAIN.replace('melody: {style: "song"}', held)), l = a.bars(3).flat(); assert(l.filter(n => n.l <= 2).length > l.length * 0.8);
  const words = a.track('3').patterns.flatMap(p => p.notes).filter(n => n.w).sort((p, q) => p.s - q.s); assert(words.some((n, i) => i && n.w === words[i - 1].w), 'the same syllable again');
  const three = await make(PLAIN.replace('style: "song"', 'style: "song", rhythms: [[0, 1.33, 2.67, 4, 8]]')); assert(three.track('3').patterns.some(p => p.notes.some(n => n.o === 33)), 'three in a beat');
  const c = await make(PLAIN.replace('melody: {style: "song"}', 'harmony: {verse: [1, "b2"], chorus: [1, "b2"], bridge: [1, "b2"]}, bassline: {style: "rock eighths"}, comping: {style: "strum"}') + '');
  const b = c.bars(1).flatMap((x, i) => i % 2 ? x.slice(0, 1) : []); assert(b.filter(n => root(n.n - c.song.key) === 1).length > b.length * 0.6, 'the flat second in the bass'); assert(c.bars(2).flatMap((x, i) => i % 2 ? x : []).some(n => root(n.n - c.song.key) === 1));
  const row = [1, 6, 3, 12, 5, 8, 2, 11, 4, 9, 7, 10], t = await make(steady + `, tune_scale: "chromatic", harmony: {follow: "stay"}, lead: {phrases: "as written", line: ${JSON.stringify(row.map((d, i) => [i * 4, d, 4]))}}, ` + shape('{role: "verse", bars: 6}'));
  assert.equal(new Set(t.bars(3).slice(0, 3).flat().map(n => root(n.n))).size, 12, 'all twelve notes'); ok('chopped, in threes, and out of the scale');
}
