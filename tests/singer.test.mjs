// THE SINGER on a track (src/stellate88/SingerTrack.cpp, docs/SINGER.md "In the engine"), through the engine as the
// browser runs it: a song sung the same at any block size and twice over, her vowels on their beats, a tune brought to
// her by octaves, keys that take the words in turn and stop when they are let go, a pattern changed on its bar, and
// SUNG without her card.
//   node tests/singer.test.mjs          (ENGINE=folder: a test build of the engine)
import assert from 'node:assert/strict';
import { SINGER, patchOf, songOf, start } from '../tools/sing/engine/hear.mjs';

const SUNG = 5; // (the voice's engine before her, Speech.h)
const db = (x, a, b, rate = 48000) => {
  let s = 0;
  const i0 = Math.round(a * rate), i1 = Math.round(b * rate);
  for (let i = i0; i < i1; ++i) s += x[i] ** 2;
  return 10 * Math.log10(s / (i1 - i0) + 1e-20);
};
// the pitch between two moments, in Hz, from the lag at which the sound is most like itself
const pitch = (x, a, b, rate = 48000) => {
  const from = Math.round(a * rate), n = Math.round((b - a) * rate);
  const like = lag => { let s = 0, p = 0, q = 0; for (let i = from; i < from + n; ++i) { s += x[i] * x[i + lag]; p += x[i] ** 2; q += x[i + lag] ** 2; } return s / Math.sqrt(p * q + 1e-20); };
  const all = Array.from({ length: 500 }, (_, i) => like(i + 48)), most = Math.max(...all);
  return rate / (48 + all.findIndex((v, i) => v > most * 0.97 && v >= (all[i + 1] ?? 0)));
};
// how much of a vowel is up where EE has its second and third formants, in dB against where AH has its first two
const bright = (x, a, b, rate = 48000) => {
  const from = Math.round(a * rate), n = Math.round((b - a) * rate);
  const at = f => { let c = 0, s = 0; for (let i = 0; i < n; ++i) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), p = 2 * Math.PI * f * i / rate; c += w * x[from + i] * Math.cos(p); s += w * x[from + i] * Math.sin(p); } return c * c + s * s; };
  const band = (lo, hi) => { let s = 0; for (let f = lo; f < hi; f += 10) s += at(f); return s; };
  return 10 * Math.log10(band(2000, 3400) / band(600, 1400));
};
const hz = key => 440 * 2 ** ((key - 69) / 12);
const near = (got, key, what) => assert.ok(Math.abs(1200 * Math.log2(got / hz(key))) < 60, `${what}: ${got.toFixed(1)} Hz, not ${hz(key).toFixed(1)}`);
const sing = async (song, secs, options) => {
  const e = await start(options);
  e.call('setSong', JSON.stringify(song)); e.call('play');
  return e.process(Math.ceil(secs * e.rate))[0];
};
const tune = (notes, more = {}) => ({ v: 5, name: 'T', bpm: 120, mix: { gain: 1, glue: 0, tape: 0 }, tracks: [{ name: 'LEAD', mode: 1, level: 80, sends: [0, 0, 0],
  patch: patchOf(), patterns: [{ name: 'A', len: 32, notes }], ...more }] });

{ // a song, whatever the block
  const { song } = songOf('row'), a = await sing(song, 6), b = await sing(song, 6), c = await sing(song, 6, { block: 480 });
  assert.deepEqual(a, b, 'the same twice');
  let far = 0;
  for (let i = 0; i < a.length; ++i) far = Math.max(far, Math.abs(a[i] - c[i]));
  assert.ok(far < 0.02, `blocks of 128 and 480 are ${far} apart`);
  assert.ok(db(a, 0, 1.5) < -90, 'nothing before her first word');
  assert.ok(db(a, 2.1, 5) > -40, 'and then she sings');
  const e = await start(), twice = [];
  e.call('setSong', JSON.stringify(song));
  for (let i = 0; i < 2; ++i) {
    e.call('locate', 0); e.call('play');
    twice.push(e.process(6 * e.rate)[0]);
    e.call('stop'); e.process(2 * e.rate);
  }
  assert.ok(db(twice[1], 2.1, 5) > -40, 'she sings again when it is played again');
  assert.ok(Math.abs(db(twice[0], 2.1, 5) - db(twice[1], 2.1, 5)) < 0.5, 'as loud as before');
}
{ // held notes at their pitch, on their beats
  const x = await sing(tune([{ s: 8, n: 60, l: 8, v: 100, w: 'la' }, { s: 16, n: 67, l: 8, v: 100, w: '-' }]), 4);
  near(pitch(x, 1.3, 1.7), 60, 'the first note');
  near(pitch(x, 2.3, 2.7), 67, 'the note it goes on to');
  assert.ok(db(x, 3.4, 3.9) < -60, 'silent after her last note');
}
{ // a bass line comes up to her, unless COARSE says where it goes
  const low = [{ s: 4, n: 40, l: 12, v: 100, w: 'la' }];
  near(pitch(await sing(tune(low), 2.2), 1, 1.7), 64, 'a low tune, two octaves up');
  near(pitch(await sing(tune(low, { patch: patchOf({ singCoarse: 12 }) }), 2.2), 1, 1.7), 52, 'COARSE 12: where it is put');
}
{ // a tempo that changes while she sings: she keeps to the song's new beats
  const song = { ...tune([{ s: 4, n: 60, l: 4, v: 100, w: 'la' }, { s: 12, n: 67, l: 4, v: 100, w: 'la' }, { s: 24, n: 60, l: 6, v: 100, w: 'la' }]), bpm: 90 };
  const e = await start();
  e.call('setSong', JSON.stringify(song)); e.process(4800); e.call('play');
  const before = e.process(48000)[0];
  e.call('setSong', JSON.stringify({ ...song, bpm: 140 }));
  const x = Float32Array.from([...before, ...e.process(48000 * 4)[0]]);
  // (the tempo glides there in 2 s)
  const at = place => { const left = place - 6; for (let t = 0, done = 0; ; t += 1e-4) { done += (90 + 25 * Math.min(t, 2)) / 15 * 1e-4; if (done >= left) return 1 + t; } };
  for (const [place, key] of [[12, 67], [24, 60]]) {
    const beat = at(place);
    assert.ok(db(x, beat + 0.02, beat + 0.12) > -35, `she sings at ${beat.toFixed(2)} s`);
    assert.ok(db(x, beat - 0.3, beat - 0.2) < -45, `and not before ${beat.toFixed(2)} s`);
    near(pitch(x, beat + 0.08, beat + 0.25), key, 'after the change');
  }
}
{ // by hand: each key takes the next syllable, holds it, and lets it go
  const e = await start(), song = tune([], { lyric: 'la lee la', midiCh: 1 });
  e.call('setSong', JSON.stringify(song));
  e.process(4800);
  e.midi(0x90, 62, 100);
  const one = e.process(72000)[0];
  e.midi(0x80, 62, 0);
  const gone = e.process(48000)[0];
  e.midi(0x90, 69, 100);
  const two = e.process(48000)[0];
  e.midi(0x80, 69, 0);
  near(pitch(one, 0.8, 1.4), 62, 'the first key, still held');
  assert.ok(db(one, 0, 0.25) > -50, 'heard within a quarter of a second of the key');
  assert.ok(db(gone, 0.6, 1) < -60, 'silent when it is let go');
  near(pitch(two, 0.4, 0.9), 69, 'the second key');
  e.process(48000);
  e.midi(0x90, 62, 100);
  const three = e.process(72000)[0];
  const [la, lee, again] = [bright(one, 0.8, 1), bright(two, 0.7, 0.9), bright(three, 0.8, 1)];
  assert.ok(lee > la + 8 && lee > again + 8, `LA, LEE, LA by their vowels: ${[la, lee, again].map(v => v.toFixed(1))} dB`);
}
{ // another pattern, asked for as the first plays: it starts on its bar, and none of the first is sung after it
  const song = tune([0, 8, 16, 24].map(s => ({ s, n: 60, l: 7, v: 100, w: 'la' })));
  song.tracks[0].patterns.push({ name: 'B', len: 32, notes: [{ s: 0, n: 67, l: 14, v: 100, w: 'la' }] });
  const e = await start();
  e.call('setSong', JSON.stringify(song)); e.call('play');
  e.process(48000);
  e.call('queuePattern', 0, 1);
  const x = e.process(48000 * 3)[0];
  for (let at = 1.15; at < 2.6; at += 0.2) near(pitch(x, at, at + 0.15), 67, `the second pattern alone, ${at.toFixed(2)} s`);
  assert.ok(db(x, 0.1, 0.9) > -40, 'and the first until its bar');
}
{ // without the card another singer has the tune, and nothing breaks
  const line = patch => tune([{ s: 4, n: 60, l: 12, v: 100, w: 'la' }], { patch });
  // With a piece provider the engine can fetch a singer even if none
  // was preloaded. Without one the same patch must fall back to SUNG.
  const offline = { cards: [], automatic: false };
  const x = await sing(line(patchOf()), 2, offline);
  const sung = await sing(line(patchOf({ engine: SUNG })), 2, offline);
  const loaded = await start({ cards: [] });
  loaded.call('setSong', JSON.stringify(line(patchOf())));
  assert.deepEqual(loaded.call('singer').cards, [0]);
  assert.ok(x.every(Number.isFinite) && db(x, 1, 1.5) > -60, 'somebody sings');
  assert.deepEqual(x, sung, 'and it is SUNG');
  assert.notDeepEqual(await sing(line(patchOf()), 2), sung, 'who is not she');
  for (const cards of [[], undefined]) {
    const e = await start(cards && offline);
    e.call('setSong', JSON.stringify(line(patchOf())));
    const { cards: loaded, tracks } = e.call('singer'), card = loaded.includes(0);
    assert.deepEqual({ card, tracks }, { card: !cards, tracks: [0] }, 'and the engine says which');
  }
}
{ // the man: a tenor's voice type is his, with a card of his own, and a tune comes to him by octaves too
  const his = { cards: ['singer-soprano', 'singer-baritone'] }, song = (n, voiceType) => tune([{ s: 4, n, l: 12, v: 100, w: 'la' }], { patch: patchOf({ voiceType }) });
  near(pitch(await sing(song(50, 1), 2.2, his), 1, 1.7), 50, 'a low note is his where it is written');
  near(pitch(await sing(song(67, 1), 2.2, his), 1, 1.7), 55, 'a high one comes down');
  near(pitch(await sing(song(50, 2), 2.2, his), 1, 1.7), 62, 'and the same low one goes up to her');
  assert.deepEqual(await sing(song(50, 1), 2, { automatic: false }), await sing(tune([{ s: 4, n: 50, l: 12, v: 100, w: 'la' }], { patch: patchOf({ voiceType: 1, engine: SUNG }) }), 2), 'without his card SUNG has his notes');
  const e = await start({ cards: ['singer-baritone'], automatic: false }), duet = song(50, 1);
  duet.tracks.push(...song(64, 2).tracks);
  e.call('setSong', JSON.stringify(duet));
  const { cards, tracks, singers } = e.call('singer');
  assert.deepEqual({ cards, tracks, singers }, { cards: [4], tracks: [0, 1], singers: [[4], [0]] }, 'the engine says who is in, and whose the tracks are');
}
assert.equal(SINGER, SUNG + 1);
console.log('singer: ok');
