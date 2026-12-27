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
process.exit(0);
