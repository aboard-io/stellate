// THE SINGER while a song is played with (docs/SINGER.md, "In the engine"): stopped, sought, replaced, muted, bent in
// tempo, taken over by hand, given a chord, a choir, too many notes, or a card that is broken. She sings what the song
// says at the moment it is heard, and never a note from another time.
//   node tests/singer-play.test.mjs [words of a name]      (ENGINE=folder: a test build of the engine)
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
const song = (tracks, more = {}) => ({ v: 4, name: 'T', bpm: 120, mix: { gain: 1, glue: 0, tape: 0 }, tracks, ...more });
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
    const e = await open(song([track([note(0, 60, 4, 'hello')])]), { cards: ['singer', 'vox-ml'] });
    e.call('say', 0);
    heard(e.sec(0.6), 0, 0.6, 'the word');
  },
  async 'four singers in harmony are more than her'() {
    const chord = (more, voices = [[60, 8]]) => song([track(voices.map(([n]) => note(0, n, 28, 'la')), { patch: patchOf(more) })]);
    const cards = { cards: ['singer', 'vox-ml'] };
    const sing = async s => { const e = await open(s, cards); e.call('play'); return e.sec(3); };
    const choir = await sing(chord({ choir: 4, harmony: 3 })), sung = await sing(chord({ choir: 4, harmony: 3, engine: 5 }));
    assert.ok(apart(choir, sung) < 1e-6, 'a choir of hers is SUNG');
    heard(choir, 1, 2, 'the choir');
  },
  async 'a second SINGER in the patch is heard too'() {
    const two = patchOf(); two.ops[1] = { ...two.ops[0], pan: 60 }; two.ops[0] = { ...two.ops[0], pan: -64 };
    const e = await open(song([track([note(0, 64, 28, 'la')], { patch: two })]), { cards: ['singer', 'vox-ml'] });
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
    const good = readFileSync(new URL('../ui/cards/singer.bin', import.meta.url));
    const load = (e, bytes) => { const p = e.m._malloc(bytes.length), n = e.m._malloc(8); e.m.stringToUTF8('singer', n, 8); e.m.HEAPU8.set(bytes, p); return e.m._s88_load_card(n, 0, p, bytes.length); };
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
  async 'the engine says whether she can sing'() {
    const e = await start({ cards: [] });
    assert.equal(e.call('singer').card, false);
    const f = await start();
    assert.equal(f.call('singer').card, true);
  },
};

let failed = 0;
for (const [name, run] of Object.entries(tests)) {
  if (only && !name.includes(only)) continue;
  try { await run(); console.log('ok    ' + name); } catch (e) { ++failed; console.log('FAIL  ' + name + '\n        ' + String(e.message).split('\n')[0]); }
}
console.log(failed ? `${failed} failed` : 'singer, played with: ok');
process.exitCode = failed ? 1 : 0;
