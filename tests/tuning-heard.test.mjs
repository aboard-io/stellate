// The pitch that comes out of the engine, for the song's reference (song.ref) and for tunings, measured to a cent on a wave, a
// recording, a model of an instrument and a voice. S88_ENGINE_DIR=build/heap node tests/tuning-heard.test.mjs
import assert from 'node:assert/strict';
import { KINDS, hear, pitch } from './tuning-kit.mjs';
const T = globalThis.window.S88TuningLine, M = globalThis.window.S88, ok = s => console.log('ok   ' + s), env = { a: 5, d: 1000, s: 100, r: 60 };
/** how far, in cents, a key is from where the song puts it. as: the same sound at the plain pitch, whose own small faults are taken off */
const off = (patch, key, song, as = 0, o = {}) => { const want = T.pitchOf(song, null, key); return (pitch(hear(patch, key, song, o), want) - want) * 100 - as; };
{ // a kind of sound that plays exactly what it is asked for, to a tenth of a cent
  const bell = { ops: [M.op({ type: 'STRUCK', level: 60, env })] }, robot = { ops: [M.op({ type: 'VOICE', engine: 3, voiceType: 4, choir: 1, level: 60, env })] };
  for (const [name, p] of Object.entries({ wave: KINDS.wave, bell, robot })) for (const ref of [{ n: 69, hz: 440 }, { n: 69, hz: 415 }, { n: 69, hz: 432 }, { n: 69, hz: 466 }, { n: 60, hz: 256 }]) { const c = off(p, 57, { ref }); assert.ok(Math.abs(c) < 0.1, `${name} from ${ref.hz}: ${c.toFixed(2)} cents out`); }
  ok('a wave, a struck bar and a machine voice stand on 415, 432, 440, 466 and C 256');
}
{ // a recording has the pitch it was recorded at; the same few hundredths everywhere
  const was = off(KINDS.recording, 57, {}); for (const hz of [415, 432, 466]) { const c = off(KINDS.recording, 57, { ref: { n: 69, hz } }, was); assert.ok(Math.abs(c) < 1, `a recording from ${hz}: ${c.toFixed(2)}`); } ok('a recording goes with them to a cent');
}
{ // equal temperament at 440 is not touched
  const a = hear(KINDS.wave, 60, {}), b = hear(KINDS.wave, 60, { ref: { n: 69, hz: 440 } }); assert.ok(a.every((v, i) => v === b[i])); ok('440 is the same to the last sample');
}
{ // ten odd tunings, five keys of each from C3 to C5, on each way a sound is made. What a sound is off by itself, at the plain pitch nearest to it, is taken off
  const TEN = ['19 equal', '31 equal', '53 equal', '5 equal', '13 of 3/1', 'harmonics 8-16', '9/8 5/4 4/3 3/2 5/3 15/8 2/1', 'fifths 696.6 x12', '88 cents', '7 equal A=432'], own = {};
  const at = (patch, key, song) => { const want = T.pitchOf(song, null, key); return { want, got: pitch(hear(patch, key, song, { secs: 0.8 }), want) }; };
  for (const [name, p] of Object.entries({ ...KINDS, machine: { ops: [M.op({ type: 'VOICE', engine: 3, voiceType: 4, choir: 1, level: 60, env })] } })) { let far = 0, where = ''; const all = [];
    for (const line of TEN) { const r = T.read(line), song = { key: 0, tuning: r.t, ...(r.ref ? { ref: r.ref } : {}) }; assert.ok(r.t, line);
      for (const low of [48, 53, 58, 63, 69]) { let key = 0; for (let k = 1; k < 128; ++k) if (Math.abs(T.pitchOf(song, null, k) - low) < Math.abs(T.pitchOf(song, null, key) - low)) key = k;
        // the plain sound: the nearest half step of twelve, moved to the same pitch by the reference alone
        const { want, got } = at(p, key, song), near = Math.round(want), ref = { n: 69, hz: 440 * 2 ** ((want - near) / 12) }, id = name + want.toFixed(4), plain = own[id] ??= at(p, near, { ref }), sung = name === 'singer', c = (sung ? got - want : got - plain.got - (want - plain.want)) * 100; all.push(c);
        if (Math.abs(c) > Math.abs(far)) { far = c; where = line + ' key ' + key; } } }
    const mean = all.reduce((x, y) => x + y, 0) / all.length; console.log('     ' + name.padEnd(10) + 'at most ' + Math.abs(far).toFixed(2) + ' cents off, ' + mean.toFixed(2) + ' on average over ' + all.length + (where ? '; ' + where : ''));
    // (she sings as a person does, up to some 15 cents about the note, in twelve too: her middle is what is asked)
    assert.ok(name === 'singer' ? Math.abs(mean) < 3 && Math.abs(far) < 30 : Math.abs(far) < 1, name + ' ' + far.toFixed(2) + ' ' + where); }
  ok('ten odd tunings, on a wave, a recording, a model and a machine voice to a cent, and a singer about the note');
}
{ // a key that sounds C5 takes the recording, the strings and the registers that C5 takes in twelve
  const song = { key: 0, tuning: T.read('31 equal').t };
  for (const [name, p] of Object.entries({ recording: KINDS.recording, piano: { ops: [M.op({ type: 'PIANO', level: 60, env })] }, fm: { ops: [M.op({ type: 'FM6', ...M.opTypeDefaults('FM6'), level: 60, env })] } }))
    for (const [k31, k12] of [[91, 72], [29, 48]]) { const a = hear(p, k31, song, { secs: 0.4, skip: 0 }), b = hear(p, k12, { key: 0 }, { secs: 0.4, skip: 0 }); let far = 0, most = 0; a.forEach((v, i) => { far = Math.max(far, Math.abs(v - b[i])); most = Math.max(most, Math.abs(b[i])); }); assert.ok(most > 0.001 && far < most / 1000, `${name} ${k31}: ${far} of ${most}`); }
  ok('C5 in 31 is the same recording, piano string and FM key as C5 in twelve');
}
{ // the reference moves the same key on the page and in the engine, where a tuning leaves keys out
  const A415 = { n: 69, hz: 415 }, WHITE = '9/8 5/4 4/3 3/2 5/3 15/8 white keys';
  for (const [line, ref, keys] of [['12 equal only keys 72-127', A415, [72, 76]], ['19 equal only keys 80-127', A415, [80, 90]], [WHITE, { n: 70, hz: 466 }, [60, 69, 71]], [WHITE, { n: 61, hz: 280 }, [60, 62, 67]], ['7 equal keys . 0 . 1 . 2 3', { n: 60, hz: 256 }, [61, 63, 66]]])
    for (const k of keys) { const song = { key: 0, tuning: T.read(line).t, ref }, want = T.pitchOf(song, null, k), got = pitch(hear(KINDS.wave, k, song), want); assert.ok(Math.abs(got - want) < 0.01, `${line}, ${ref.n} at ${ref.hz}, key ${k}: page ${want.toFixed(3)}, engine ${got.toFixed(3)}`); }
  // (the key it starts from, or the one its pitch is given to, may be a key that plays nothing)
  for (const line of ['7 equal keys . 0 . 1 . 2 3', '7 equal keys 0 . 1 . . 2 3 key 61 = 280', WHITE + ' key 70 = 466']) for (const k of [61, 62, 63, 66, 69]) { const song = { key: 0, tuning: T.read(line).t }, want = T.pitchOf(song, null, k); if (want == null) continue; const got = pitch(hear(KINDS.wave, k, song), want); assert.ok(Math.abs(got - want) < 0.01, `${line}, key ${k}: page ${want.toFixed(3)}, engine ${got.toFixed(3)}`); }
  // A at 415 with only the upper keys tuned: they are where A at 415 has them, not an A put on the lowest key there is
  assert.ok(Math.abs(T.pitchOf({ key: 0, tuning: T.read('12 equal only keys 72-127').t, ref: A415 }, null, 72) - (72 + 12 * Math.log2(415 / 440))) < 1e-6);
  ok('a reference moves the same keys on the page and in the engine, where a tuning leaves keys out');
}
process.exit(0);
