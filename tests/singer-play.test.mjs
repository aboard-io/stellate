// THE SINGER while a song is played with (docs/SINGER.md, "In the engine"): stopped, sought, replaced, muted, bent in
// tempo, taken over by hand, given a chord, a choir, too many notes, or a card that is broken. She sings what the song
// says at the moment it is heard, and never a note from another time.
//   node tests/singer-play.test.mjs [words of a name]      (ENGINE=folder: a test build of the engine)
import M from '../ui/model.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { patchOf, start } from '../tools/sing/engine/hear.mjs';

const RATE = 48000, only = process.argv.slice(2).join(' ');
const db = (x, a, b) => {
  let s = 0;
  const i0 = Math.round(a * RATE), i1 = Math.round(b * RATE);
  for (let i = i0; i < i1; ++i) s += x[i] ** 2;
  return 10 * Math.log10(s / (i1 - i0) + 1e-20);
};
const pitch = (x, a, b) => {
  const from = Math.round(a * RATE), n = Math.round((b - a) * RATE);
  const like = lag => { let s = 0, p = 0, q = 0; for (let i = from; i < from + n; ++i) { s += x[i] * x[i + lag]; p += x[i] ** 2; q += x[i + lag] ** 2; } return s / Math.sqrt(p * q + 1e-20); };
  const all = Array.from({ length: 500 }, (_, i) => like(i + 48)), most = Math.max(...all);
  return RATE / (48 + all.findIndex((v, i) => v > most * 0.97 && v >= (all[i + 1] ?? 0)));
};
const key = (x, a, b) => 69 + 12 * Math.log2(pitch(x, a, b) / 440);
// how open the mouth is, dB: AH has its second resonance from 900 to 1500 Hz, and EE from 2100 to 3300
const openness = (x, a, b) => {
  const n = Math.round(0.05 * RATE);
  let low = 0, high = 0;
  for (let from = Math.round(a * RATE); from + n <= b * RATE; from += n) for (let hz = 900; hz < 3300; hz += hz === 1480 ? 640 : 20) {
    let c = 0, s = 0;
    for (let i = 0; i < n; ++i) { const w = (1 - Math.cos(2 * Math.PI * i / n)) * x[from + i], p = 2 * Math.PI * hz * i / RATE; c += w * Math.cos(p); s += w * Math.sin(p); }
    if (hz < 1500) low += c * c + s * s; else high += c * c + s * s;
  }
  return 10 * Math.log10(low / (high + 1e-20) + 1e-20);
};
const says = (x, a, b, vowel, what) => { const o = openness(x, a, b); assert.ok(vowel === 'AH' ? o > 0 : o < 0, `${what}: ${vowel} by ${o.toFixed(1)} dB`); };
const apart = (a, b) => { let m = 0; for (let i = 0; i < Math.min(a.length, b.length); ++i) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
const near = (got, want, what, by = 0.6) => assert.ok(Math.abs(got - want) < by, `${what}: ${got.toFixed(2)}, not ${want}`);
const heard = (x, a, b, what) => assert.ok(db(x, a, b) > -40, `${what}: ${db(x, a, b).toFixed(0)} dB, she should sing`);
const silent = (x, a, b, what) => assert.ok(db(x, a, b) < -50, `${what}: ${db(x, a, b).toFixed(0)} dB, she should not`);

const note = (s, n, l, w, more) => ({ s: Math.round(s), o: (s - Math.round(s)) * 100, n, l, v: 100, w, ...more });
const track = (notes, more = {}) => ({ name: 'LEAD', mode: 1, level: 80, sends: [0, 0, 0], patch: patchOf(), patterns: [{ name: 'A', len: 64, notes }], ...more });
const song = (tracks, more = {}) => ({ v: 5, name: 'T', bpm: 120, mix: { gain: 1, glue: 0, tape: 0 }, tracks, ...more });
const tone = { name: 'TONE', algo: 11, filter: 0, level: 80, ops: [{ type: 'OSC', wave: 0, level: 100, env: { a: 1, d: 0, s: 100, r: 30 } }, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }] };
/** An engine with a song in it, its tempo settled. sec(n): the next n seconds, the left side. */
async function open(s, options) {
  const e = await start(options);
  assert.equal(e.call('setSong', JSON.stringify(s)), true);
  e.process(4800);
  return Object.assign(e, { sec: n => e.process(Math.round(n * RATE))[0], set: next => e.call('setSong', JSON.stringify(next)),
    on: (k, v = 100) => e.midi(0x90, k, v), off: k => e.midi(0x80, k, 0) });
}
const byHand = lyric => song([track([], { lyric, midiCh: 1 })]);

const tests = {
  async 'a tune with no words goes on over the line into the next section as loud as before'() {
    const tune = (from, more = {}) => [0, 12, 24, 36, 48].map((s, i) => note(s + (i ? 0 : from), [64, 67, 69, 67, 65][i], 12 - (i ? 0 : from), undefined, more));
    const patterns = [0, 0, 4].map((from, i) => ({ name: 'P' + i, len: 64, notes: [...tune(from), note(60, 64, i === 1 ? 8 : 4)] }));
    const s = song([track([], { patterns, patch: patchOf({ phrasing: 80, phraseAs: 0 }) })], { bpm: 150,
      scenes: [0, 1, 2].map(i => ({ id: 's' + i, name: 'S' + i, pats: [i] })), sections: [0, 1, 2].map(i => ({ scene: 's' + i, bars: 4 })) });
    const e = await start();
    assert.equal(e.call('setSong', JSON.stringify(s)), true); e.call('transport', { mode: 'SONG' }); e.call('play');
    const x = e.process(Math.round(19.2 * RATE))[0], bar = 1.6;
    for (const at of [4, 8]) for (let q = 1; q < 6; ++q) {
      const before = db(x, 1 * bar, 3 * bar), now = db(x, (at + q / 2) * bar, (at + q / 2 + 0.5) * bar);
      assert.ok(now > before - 9, `bar ${at + q / 2}: ${now.toFixed(0)} dB, and ${before.toFixed(0)} in the first section`);
    }
  },
  async 'all notes off (CC 123) and all sound off (CC 120) end her note'() {
    for (const cc of [123, 120]) {
      const e = await open(byHand('la'));
      e.on(64); heard(e.sec(1), 0.6, 1, 'the key');
      e.midi(0xB0, cc, 0);
      silent(e.sec(1.5), 0.8, 1.5, `CC ${cc}`);
    }
  },
  async 'a burst of keys, all let go, leaves nothing sounding'() {
    const e = await open(byHand('la lee loo'));
    for (let k = 50; k < 74; ++k) e.on(k);
    for (let k = 50; k < 74; ++k) e.off(k);
    e.sec(1);
    silent(e.sec(1), 0, 1, 'every key is up');
  },
  async 'a shorter lyric while a chord is struck'() {
    const e = await open(byHand('la '.repeat(200)));
    for (let i = 0; i < 150; ++i) { e.on(60); e.process(256); e.off(60); e.process(256); }
    e.sec(0.5); e.on(60); e.process(512);
    e.set(byHand('lee')); e.on(67);
    const x = e.sec(1);
    assert.ok(x.every(Number.isFinite));
    e.off(60); e.off(67);
    e.sec(1);
  },
  async 'another song from the next bar: her new words at their pitch, and not one of the old'() {
   for (const mode of ['SONG', 'PATTERN']) {
    const four = { scenes: [{ id: 's', name: 'S', pats: [0] }], sections: [{ scene: 's', bars: 4 }] };
    const e = await open(song([track(Array.from({ length: 16 }, (_, i) => note(i * 4, 72, 4, 'lee')))], four));
    e.call('transport', { mode }); e.call('play');
    e.sec(1.2);
    // (the new one lies low, and is brought up an octave: the old one is not)
    e.call('replaceSong', JSON.stringify(song([track(Array.from({ length: 8 }, (_, i) => note(i * 8 + 4, 52, 4, 'la')))], four)));
    const x = e.sec(4.6);
    near(key(x, 0.35, 0.5), 72, 'the old song up to its bar');
    silent(x, 1.1, 1.15, 'the new one begins with a rest');
    for (const at of [2.35, 3.35]) near(key(x, at - 0.95, at - 0.8), 64, 'the new song');
    for (const at of [1.4, 2.4, 3.4]) says(x, at, at + 0.2, 'AH', 'the new words');
   }
  },
  async 'stop, and play again: the same as the first time, whatever was sung last'() {
    const notes = [note(4, 60, 8, '-'), note(16, 64, 8, 'loo'), note(24, 69, 7, 'lee')];
    const s = song([track(notes)]), e = await open(s);
    e.call('play'); const first = e.sec(4);
    e.call('stop'); e.sec(1.5);
    e.call('play'); const again = e.sec(4);
    heard(first, 0.7, 1.2, 'the first note');
    assert.ok(apart(first, again) < 0.03, `the two are ${apart(first, again).toFixed(3)} apart`);
  },
  async 'back to the start in the middle of a phrase'() {
    const e = await open(song([track([note(0, 60, 14, 'la'), note(16, 72, 8, 'lee'), note(24, 76, 8, '-'), note(32, 72, 16, 'lee')])],
      { scenes: [{ id: 's', name: 'S', pats: [0] }], sections: [{ scene: 's', bars: 4 }] }));
    e.call('transport', { mode: 'SONG' }); e.call('play');
    e.sec(1.95 + 1.2);
    e.call('stop'); e.call('play');
    const x = e.sec(1.6);
    near(key(x, 0.4, 0.6), 60, 'the first note again'); near(key(x, 1.0, 1.3), 60, 'and still');
    says(x, 0.5, 1, 'AH', 'with its own vowel');
  },
  async 'a queued pattern: nothing of the old one after its bar'() {
    // (from step 4, so that the second note is sung a little before its beat)
    const e = await open(song([track([note(4, 60, 11, 'la'), note(16, 72, 14, 'lee'), note(32, 72, 30, 'lee')], {
      patterns: [{ name: 'A', len: 64, notes: [note(4, 60, 11, 'la'), note(16, 72, 14, 'lee'), note(32, 72, 30, 'lee')] },
        { name: 'B', len: 32, notes: [note(0, 64, 14, 'loo'), note(20, 64, 10, 'loo')] }] })]));
    e.call('play'); e.sec(1);
    e.call('queuePattern', 0, 1);
    const x = e.sec(4.8);
    near(key(x, 0.6, 0.85), 60, 'the old one, before the bar');
    for (const at of [1.2, 1.6, 2.2, 3.7, 4.2]) near(key(x, at, at + 0.12), 64, `the new one, ${at} s`);
    silent(x, 3, 3.3, 'its rest');
  },
  async 'a queued pattern: a note that had begun early, for its consonants, is let go'() {
    const beside = { ...tone.ops[0], level: 60 }, patch = patchOf();
    patch.ops[1] = beside; // (a tone that sounds as long as the key is down)
    const e = await open(song([{ ...track(Array.from({ length: 16 }, (_, i) => note(i * 4, 64, 4, '[S T R AA1]')), { patch }) }].map(t => ({ ...t, patterns: [{ ...t.patterns[0], len: 16, notes: t.patterns[0].notes.slice(0, 4) }, { name: 'B', len: 16, notes: [] }] }))));
    e.call('play'); heard(e.sec(1.95), 1, 1.9, 'the first pattern'); // (50 ms before the bar: its first consonants have begun)
    e.call('queuePattern', 0, 1);
    e.sec(2.5);
    silent(e.sec(1), 0, 1, 'the second');
  },
  async 'a section whose sound is hers, after one that is not'() {
    const s = song([track([], { patch: tone, sounds: [{ name: 'HER', patch: patchOf() }], patterns: [{ name: 'A', len: 16, notes: [note(0, 60, 15, 'la')] }, { name: 'B', len: 16, notes: [note(0, 67, 15, 'lee')] }] })],
      { scenes: [{ id: 'a', name: 'A', pats: [0] }, { id: 'b', name: 'B', pats: [1] }], sections: [{ scene: 'a', bars: 1 }, { scene: 'b', bars: 1, pc: [1] }, { scene: 'a', bars: 1, pc: [0] }] });
    const e = await open(s);
    e.call('transport', { mode: 'SONG' }); e.call('play');
    const x = e.sec(5.5);
    heard(x, 2.3, 3.6, 'the first note of her section');
    near(key(x, 2.4, 2.8), 67, 'at its pitch');
    near(key(x, 4.8, 5.2), 60, 'and the other sound after it');
  },
  async 'a key played in a song: the notes after it are still sung'() {
    const e = await open(song([track(Array.from({ length: 8 }, (_, i) => note(i * 8, 64, 6, 'la')), { midiCh: 1 })]));
    e.call('play'); e.sec(0.85);
    e.on(72); e.sec(0.1); e.off(72);
    const x = e.sec(3); // from 0.95 s
    for (const beat of [2, 3]) { heard(x, beat - 0.95 + 0.2, beat - 0.95 + 0.6, `the word at ${beat} s`); near(key(x, beat - 0.65, beat - 0.45), 64, 'at its pitch'); }
  },
  async 'a track for other gear (LOCAL OFF), and a muted track on her instrument, give her nothing'() {
    const la = Array.from({ length: 8 }, (_, i) => note(i * 8, 64, 6, 'la'));
    const e = await open(song([track(la, { midiPort: 1, midiLocal: 0 })]));
    e.call('play'); silent(e.sec(2.5), 0, 2.5, 'LOCAL OFF');
    const two = mute => song([track(la, { patterns: [{ name: 'A', len: 64, notes: [note(0, 60, 30, 'la')] }] }), track(la.map(n => ({ ...n, n: 72, w: 'lee' })), { patch: tone, playsInto: 0, mute })]);
    const f = await open(two(1));
    f.call('play');
    const x = f.sec(3.6);
    for (const at of [0.7, 1.3, 2.2, 3.2]) near(key(x, at, at + 0.2), 60, 'the open track alone');
  },
  async 'a tempo curve changed as she sings: her words stay on the beat'() {
    const steps = [4, 12, 20, 28, 36, 44, 52];
    const play = async (patch, l) => {
      const s = more => song([track(steps.map((s, i) => note(s, i % 2 ? 67 : 60, l, 'la')), { patch })], { bpm: 100, ...more });
      const e = await open(s({ swell: 40 }));
      e.call('play');
      const a = e.sec(1.2);
      e.set(s({ swell: -40, bpm: 170 }));
      return Float32Array.from([...a, ...e.sec(5)]);
    };
    const clicks = await play(tone, 1), x = await play(patchOf(), 7.5), beats = [];
    for (let i = 0; i < clicks.length - 240; i += 240) if (db(clicks, i / RATE, i / RATE + 0.005) > -35 && !(i / RATE < beats.at(-1) + 0.2)) beats.push(i / RATE);
    assert.equal(beats.length, steps.length, `beats at ${beats}`);
    beats.forEach((t, i) => near(key(x, t + 0.06, t + 0.2), i % 2 ? 67 : 60, `the word at the beat at ${t.toFixed(2)} s`));
  },
  async 'thirty words a second: what sounds is what is written there'() {
    const e = await open(song([track(Array.from({ length: 60 }, (_, i) => note(4 + i / 2, 64, 0.5, i < 16 ? '[S T R AA1 NG K TH S]' : '[S T R IY1 NG K TH S]')))], { bpm: 225 }));
    e.call('play');
    const x = e.sec(4), at = 4 / 15 + 0.03;
    const early = openness(x, at, at + 0.4), late = openness(x, at + 1.2, at + 1.7);
    assert.ok(early > late + 5, `AH first and EE later: ${early.toFixed(1)} and ${late.toFixed(1)} dB`);
  },
  async 'a very long word keeps its last vowel, and the note after goes on with it'() {
    const e = await open(song([track([note(4, 64, 16, '[' + 'B AA1 '.repeat(14) + 'B IY1]'), note(20, 64, 12, '-')], { patch: patchOf({ phrasing: 0 }) })], { bpm: 60 }));
    e.call('play');
    const x = e.sec(7.8);
    says(x, 1, 1.3, 'AH', 'its first'); says(x, 5.5, 7.5, 'EE', 'the last');
  },
  async 'a "-" after a long note is the note going on'() { // (it comes when the vowel has long begun)
    const sing = async notes => { const e = await open(song([track(notes, { patch: patchOf({ phrasing: 0 }) })], { bpm: 60 })); e.call('play'); return e.sec(7.5); };
    const two = await sing([note(4, 64, 16, 'la'), note(20, 64, 12, '-')]), one = await sing([note(4, 64, 28, 'la')]);
    for (let t = 1.5; t < 7.4; t += 0.2) near(db(two, t, t + 0.2), db(one, t, t + 0.2), `the level at ${t.toFixed(1)}`, 1.5);
  },
  async 'a chord by hand takes one word'() {
    const e = await open(byHand('la lee la'));
    e.on(60); e.on(64); const one = e.sec(1); e.off(60); e.off(64); e.sec(0.5);
    e.on(64); const two = e.sec(1); e.off(64); e.sec(0.5);
    e.on(64); const three = e.sec(1); e.off(64);
    says(one, 0.5, 1, 'AH', 'the chord'); says(two, 0.5, 1, 'EE', 'the key after it'); says(three, 0.5, 1, 'AH', 'and the next');
  },
  async 'COARSE moves the note that is sounding'() {
    const s = c => song([track([], { lyric: 'la', midiCh: 1, patch: patchOf({ singCoarse: c }) })]);
    const e = await open(s(1)); // (1, so that no octave is chosen for her)
    e.on(60); near(key(e.sec(1), 0.6, 0.9), 61, 'the key');
    e.set(s(8)); near(key(e.sec(0.6), 0.2, 0.5), 68, 'moved');
  },
  async 'VIB DEPTH 100 is half a semitone either way'() {
    const e = await open(song([track([note(0, 69, 60, 'la')], { patch: patchOf({ vibRate: 5, vibDelay: 0 }, { vib: 100 }) })]));
    e.call('play');
    const x = e.sec(6), all = [];
    for (let t = 1.5; t < 5.5; t += 0.02) all.push(key(x, t, t + 0.03));
    all.sort((a, b) => a - b);
    const wide = (all[Math.floor(all.length * 0.93)] - all[Math.floor(all.length * 0.07)]) / 2;
    assert.ok(wide > 0.3 && wide < 0.65, `${(wide * 100).toFixed(0)} cents either way`);
  },
  async 'a note says how long before its beat its consonants begin'() {
    const from = async cl => { const e = await open(song([track([note(16, 64, 8, 'so', { cl })], { patch: patchOf({ phrasing: 0 }) })])); e.call('play'); const x = e.sec(3); for (let i = 0; i < x.length; i += 48) if (db(x, i / RATE, i / RATE + 0.005) > -55) return i / RATE - 2; };
    const none = await from(0), long = await from(300);
    near(none, -0.04, 'as short as they can be', 0.04); near(long, -0.3, '300 ms before', 0.05);
  },
  async 'PHRASING: at 0 she keeps to the notes, at 80 she sings them, and a loop is not the same twice'() {
    const words = ['row', 'row', 'row', 'your', 'boat'], at = [0, 6, 12, 17, 18], long = [6, 6, 5, 1, 8];
    const line = phrasing => song([track(words.map((w, i) => note(at[i], 62 + [0, 0, 0, 2, 4][i], long[i], w)), { patch: patchOf({ phrasing }) })].map(t => ({ ...t, patterns: [{ ...t.patterns[0], len: 32 }] })));
    const sing = async p => { const e = await open(line(p)); e.call('play'); return e.sec(8.2); };
    const plain = await sing(0), sung = await sing(80), half = Math.round(4 * RATE);
    const level = (x, i) => db(x, at[i] / 8 + 0.15, (at[i] + 5) / 8);
    assert.ok(apart(plain, sung) > 0.05, 'the two are the same');
    assert.ok(level(sung, 0) - level(sung, 2) > level(plain, 0) - level(plain, 2) + 0.5, 'the same word again is softer');
    assert.ok(apart(sung.slice(0, half), sung.slice(half, 2 * half)) > apart(plain.slice(0, half), plain.slice(half, 2 * half)), 'the second time is another');
  },
  async 'PHRASING by hand: she slides and swells, and lets go when the key does'() {
    const by = async phrasing => { const e = await open(song([track([], { lyric: 'la', patch: patchOf({ phrasing }), midiCh: 1 })])); e.midi(0x90, 64, 100); const x = e.sec(2); e.midi(0x80, 64, 0); return [x, e.sec(1.2)]; };
    const [plain] = await by(0), [held, after] = await by(100);
    heard(held, 0.4, 1.9, 'the key held');
    assert.ok(apart(plain, held) > 0.02, 'nothing of hers in it');
    assert.ok(db(after, 0.8, 1.2) < -60, 'the end');
  },
  async 'PHRASING turned while she sings is heard in the notes to come'() {
    const s = p => song([track(Array.from({ length: 8 }, (_, i) => note(i * 8, 62 + i % 3, 7, 'la')), { patch: patchOf({ phrasing: p }) })]);
    const run = async p => { const e = await open(s(80)); e.call('play'); e.sec(1); if (p !== 80) assert.equal(e.call('setValues', [[['tracks', 0, 'patch', 'ops', 0, 'phrasing'], p]]), true); return e.sec(6); };
    const kept = await run(80), turned = await run(0);
    assert.ok(apart(kept.slice(3 * RATE), turned.slice(3 * RATE)) > 0.02);
  },
  async 'SAY IT is heard'() {
    const e = await open(song([track([note(0, 60, 4, 'hello')])]), { cards: ['singer-soprano', 'vox-ml'] });
    e.call('say', 0);
    heard(e.sec(0.6), 0, 0.6, 'the word');
  },
  async 'four singers in harmony are more than her'() {
    const chord = (more, voices = [[60, 8]]) => song([track(voices.map(([n]) => note(0, n, 28, 'la')), { patch: patchOf(more) })]);
    const cards = { cards: ['singer-soprano', 'vox-ml'] };
    const sing = async s => { const e = await open(s, cards); e.call('play'); return e.sec(3); };
    const choir = await sing(chord({ choir: 4, members: [{ sings: 5 }, { sings: 5 }, { sings: 3 }, { sings: 1 }] })), one = await sing(chord({})), same = await sing(chord({ choir: 4, members: [{ sings: 5 }, { sings: 5 }, { sings: 3 }, { sings: 1 }] }));
    assert.ok(apart(choir, one) > 0.02, 'they are not her alone');
    assert.ok(apart(choir, same) < 1e-6, 'the same four each time');
    heard(choir, 1, 2, 'the choir');
  },
  async 'a second SINGER in the patch is heard too'() {
    const two = patchOf(); two.ops[1] = { ...two.ops[0], pan: 60 }; two.ops[0] = { ...two.ops[0], pan: -64 };
    const e = await open(song([track([note(0, 64, 28, 'la')], { patch: two })]), { cards: ['singer-soprano', 'vox-ml'] });
    e.call('play');
    heard(e.process(RATE * 2)[1], 1, 2, 'the right side');
  },
  async 'a track taken away and put back takes no time to catch up'() {
    const e = await open(byHand('la'));
    e.on(64); e.sec(0.5);
    e.set(song([track([], { mode: 4, clips: [] })]));
    e.sec(40);
    e.set(byHand('la'));
    let worst = 0;
    for (let i = 0; i < 20; ++i) { const t = performance.now(); e.process(128); worst = Math.max(worst, performance.now() - t); }
    assert.ok(worst < 60, `${worst.toFixed(0)} ms in one block`);
  },
  async 'a card with numbers that cannot be is refused'() {
    const good = readFileSync(new URL('../ui/cards/singer-soprano.bin', import.meta.url));
    const load = (e, bytes) => { const p = e.m._malloc(bytes.length), n = e.m._malloc(8); e.m.stringToUTF8('singer', n, 8); assert.ok(p, 'there is room for the file'); e.m.HEAPU8.set(bytes, p); const took = e.m._s88_load_card(n, 0, p, bytes.length); e.m._free(p); e.m._free(n); return took; };
    const e = await start({ cards: [] }), v = new DataView(good.buffer, good.byteOffset);
    const bad = (at, x) => { const b = Uint8Array.from(good), d = new DataView(b.buffer); d.setFloat32(at, x, true); return b; };
    const floats = 8 + 32 + 14, end = good.length;                       // (the marks, the shape, the blocks' reaches)
    assert.equal(v.getUint16(8 + 10 + 2, true), 7);
    const high = end - 4 * (3 + 12 * 64 + 15 * 9 * 64), life = high - 4 * (17 + 64 + 15 * 20); // (what she does as she climbs; the numbers of life.py)
    for (const [at, x, what] of [[high + 8, 1.5, 'more than all of what she does as she climbs'], [end - 4, 104, 'a level 104 dB up on a high note'], [life, NaN, 'a pitch that strays by no number'], [floats + 16, v.getFloat32(floats + 12, true), 'no range of pitch'], [floats + 8, 400, 'a gain of 400 dB'], [floats + 32, Infinity, 'a weight without end'], [life - 4 * (64 + 40), 7, 'a breath seven times itself']])
      assert.equal(load(e, bad(at, x)), 0, what);
    assert.equal(load(e, good), 1, 'and the card itself is taken');
    assert.equal(load(e, good), 1, 'twice');
  },
  async 'keys on four singers at once: each is heard at once and whole, in blocks of any size'() {
    const four = song([0, 1, 2, 3].map(t => track([], { lyric: 'strong winds', midiCh: 1, level: t ? 0 : 80, patch: patchOf({ phrasing: 0 }) })));
    const sing = async block => { const e = await open(four, { block }); e.on(64); const x = e.process(RATE)[0]; return x; };
    const [a, b, c] = [await sing(128), await sing(32), await sing(2048)];
    const begins = a.findIndex(v => Math.abs(v) > 1e-4) / 48;
    assert.ok(begins < 40, `she begins ${begins.toFixed(0)} ms after the key`);
    assert.ok(apart(a, b) < 1e-4 && apart(a.slice(0, 22 * 2048), c.slice(0, 22 * 2048)) < 1e-4, `blocks of 32: ${apart(a, b).toFixed(3)} apart, of 2048: ${apart(a, c).toFixed(3)}`);
  },
  async 'four singers sought into the middle of a song: the same in blocks of any size'() {
    const words = ['strong', 'winds', 'break', 'stone'];
    const four = song([0, 1, 2, 3].map(t => track(Array.from({ length: 16 }, (_, i) => note(i * 4, 60 + t * 3 + i % 3, 4, words[(i + t) % 4]))) ),
      { scenes: [{ id: 's', name: 'S', pats: [0, 0, 0, 0] }], sections: [{ scene: 's', bars: 4 }] });
    const sing = async block => { const e = await open(four, { block }); e.call('transport', { mode: 'SONG' }); e.call('locate', { bar: 2 }); e.call('play'); return e.process(3 * 48128)[0]; };
    const [a, b, c] = [await sing(128), await sing(32), await sing(1024)];
    assert.ok(apart(a, b) < 1e-4 && apart(a, c) < 1e-4, `blocks of 32: ${apart(a, b).toFixed(3)} apart, of 1024: ${apart(a, c).toFixed(3)}`);
  },
  async 'stop and play, or a jump back, in the middle of a word: the same as the first time'() {
    const e = await open(song([track([note(0, 60, 14, 'la'), note(16, 67, 14, 'lee')])], { scenes: [{ id: 's', name: 'S', pats: [0] }], sections: [{ scene: 's', bars: 4 }] }));
    e.call('transport', { mode: 'SONG' }); e.call('play');
    const first = e.sec(3), gone = Math.round(0.02 * RATE); // (what was sounding fades in 10 ms)
    for (const at of [0.08, 0.11, 0.6, 2.05]) {
      for (const how of [() => { e.call('stop'); e.call('play'); }, () => e.call('locate', { bar: 0 })]) {
        e.call('stop'); e.sec(1); e.call('play'); e.sec(at);
        how();
        if (how.toString().includes('locate')) continue; // (a locate waits for its bar)
        const again = e.sec(3);
        assert.ok(apart(first.slice(gone), again.slice(gone)) < 0.03, `after ${at} s they are ${apart(first.slice(gone), again.slice(gone)).toFixed(3)} apart`);
      }
    }
  },
  async 'a late note at the end of a bar is that bar\'s, whatever comes next'() {
    const e = await open(song([track([], { patterns: [{ name: 'A', len: 16, notes: [note(4, 60, 8, 'la'), { ...note(15, 67, 6, 'la'), o: 70 }] }, { name: 'B', len: 16, notes: [] }] })]));
    e.call('play'); e.sec(1.99);
    e.call('queuePattern', 0, 1);
    const x = e.sec(1.5);
    near(key(x, 0.2, 0.5), 67, 'the late note goes on to its end');
    silent(x, 1.1, 1.5, 'then the empty pattern');
  },
  async 'the first note with a muted track on her instrument, in big blocks'() {
    const la = [note(0, 72, 30, 'lee')];
    const e = await open(song([track([]), track(la, { patch: tone, playsInto: 0, mute: 1 })]), { block: 4096 });
    e.call('play');
    silent(e.process(4096 * 24)[0], 0, 2, 'a muted hand');
  },
  async 'other notes and words, and another swing, while she sings: hers are the new ones when the band\'s are'() {
    const line = (n, w, more) => song([track(Array.from({ length: 16 }, (_, i) => note(i * 4, n, 4, w))), track(Array.from({ length: 16 }, (_, i) => note(i * 4, n, 4)), { patch: tone, level: 0 })], more);
    const e = await open(line(60, 'la'));
    e.call('play'); e.sec(2.1);
    e.set(line(67, 'lee'));
    const x = e.sec(1.4);
    near(key(x, 0.1, 0.3), 60, 'the word she is in');
    for (const at of [0.55, 1.05]) { near(key(x, at, at + 0.2), 67, `the new notes ${at} s after`); says(x, at, at + 0.25, 'EE', 'and the new words'); }
  },
  async 'her card comes while a song plays: the other voice ends its word, and no word is lost'() {
    const e = await open(song([track(Array.from({ length: 16 }, (_, i) => note(i * 4, 64, 4, 'la')))]), { cards: ['vox-ml'] });
    const bytes = readFileSync(new URL('../ui/cards/singer-soprano.bin', import.meta.url));
    e.call('play'); heard(e.sec(1.7), 1, 1.6, 'the other voice');
    const p = e.m._malloc(bytes.length), n = e.m._malloc(8);
    e.m.stringToUTF8('singer', n, 8); e.m.HEAPU8.set(bytes, p);
    assert.equal(e.m._s88_load_card(n, 0, p, bytes.length), 1);
    const x = e.sec(4);
    for (let t = 0; t < 3.9; t += 0.25) heard(x, t, t + 0.25, `${t} s after her card came`);
  },
  async 'room is made for her only while she is heard'() {
    // (the bells of mix.voiceRoom, 4 dB at 2.5 kHz and 3 dB at 800 Hz, keyed by her track)
    const room = M.insert({ type: 'FREQLAB', mix: 100 });
    room.key = 0;
    room.p.splice(9, 20,
      100 / 13, 0, 71, 50, 8.8, 25, 38.9, 65, 59, 100,
      100 / 13, 0, 54.2, 50, 17.1, 25, 41.7, 65, 59, 100);
    const s = (mute, keyed) => song([track(Array.from({ length: 16 }, (_, i) => note(i * 4, 64, 4, 'la')), { mute }), track(Array.from({ length: 16 }, (_, i) => note(i * 4, 79, 4)), { patch: tone, inserts: keyed ? [room] : [] })]);
    const band = async (mute, keyed) => { const e = await open(s(mute, keyed)); e.call('play'); const x = e.sec(2.5); return db(x, 1, 2.4); };
    const plain = await band(1, false), muted = await band(1, true);
    near(muted, plain, 'the band with her muted, in dB', 0.1);
    assert.ok(await band(0, true) < await band(0, false) - 0.1, 'and there is room when she is heard');
  },
  async 'the first word of a section whose sound is hers is sung as that sound asks'() {
    const two = first => song([track([], { patch: first, sounds: [{ name: 'HER', patch: patchOf({ cons: 20, phrasing: 0 }) }], patterns: [{ name: 'A', len: 16, notes: [] }, { name: 'B', len: 16, notes: [note(0, 67, 15, 'strong')] }] })],
      { scenes: [{ id: 'a', name: 'A', pats: [0] }, { id: 'b', name: 'B', pats: [1] }], sections: [{ scene: 'a', bars: 1 }, { scene: 'b', bars: 1, pc: [1] }] });
    const sing = async first => { const e = await open(two(first)); e.call('transport', { mode: 'SONG' }); e.call('play'); return e.sec(3); };
    const after = await sing(tone), same = await sing(patchOf({ cons: 20, phrasing: 0 }));
    heard(after, 2, 3, 'the word');
    assert.ok(apart(after, same) < 0.02, `after another sound it is ${apart(after, same).toFixed(2)} from what it is after her own`);
  },
  async 'another sample rate while she sings: the next key is heard at once'() {
    const e = await open(byHand('la'));
    e.on(60); e.sec(1);
    e.m._s88_init(96000, 128);
    e.off(60); e.process(9600); e.on(67);
    const x = e.process(96000 / 2)[0], begins = x.findIndex(v => Math.abs(v) > 0.01) / 96;
    assert.ok(begins > 0 && begins < 100, `she begins ${begins.toFixed(0)} ms after the key`);
  },
  async 'a knob that is not hers does not have her phrases worked out again'() {
    const e = await open(song([track(Array.from({ length: 16 }, (_, i) => note(i * 4, 64, 4, 'la')), { patch: patchOf({ phrasing: 80 }) }), track([], { patch: tone })]));
    const read = e.call('singer').read;
    assert.equal(read, 1);
    for (const [path, v] of [[['tracks', 1, 'patch', 'cut'], 60], [['tracks', 0, 'patch', 'ops', 0, 'breath'], 70], [['tracks', 0, 'patch', 'res'], 20]]) e.call('setValues', [[path, v]]);
    assert.equal(e.call('singer').read, read, 'three other knobs');
    e.call('setValues', [[['tracks', 0, 'patch', 'ops', 0, 'phrasing'], 30]]);
    assert.equal(e.call('singer').read, read + 1, 'PHRASING itself');
  },
  async 'a word over two notes swells the same at a tempo that is not the song\'s'() {
    const sing = async (bpm, tempo) => {
      const e = await open(song([track([note(0, 64, 12, 'la'), note(12, 67, 20, '-'), note(40, 60, 8, 'lee')], { patch: patchOf({ phrasing: 80 }) })], { bpm, ...(tempo ? { tempo } : {}), scenes: [{ id: 's', name: 'S', pats: [0] }], sections: [{ scene: 's', bars: 4 }] }));
      e.call('transport', { mode: 'SONG' }); e.call('play'); return e.sec(11);
    };
    const right = await sing(60), other = await sing(180, [{ bar: 0, bpm: 60 }]);
    for (let t = 0.5; t < 7.4; t += 0.3) near(db(other, t, t + 0.3), db(right, t, t + 0.3), `the level at ${t.toFixed(1)} s, dB`, 2.5);
  },
  async 'the engine says whether she can sing'() {
    const e = await start({ cards: [] });
    assert.equal(e.call('singer').cards.includes(0), false);
    const f = await start();
    assert.equal(f.call('singer').cards.includes(0), true);
  },
};

let failed = 0;
for (const [name, run] of Object.entries(tests)) {
  if (only && !name.includes(only)) continue;
  try { await run(); console.log('ok    ' + name); } catch (e) { ++failed; console.log('FAIL  ' + name + '\n        ' + String(e.message).split('\n')[0]); }
}
console.log(failed ? `${failed} failed` : 'singer, played with: ok');
process.exitCode = failed ? 1 : 0;
