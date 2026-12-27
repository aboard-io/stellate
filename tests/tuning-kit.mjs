// A key pressed on a real engine and the pitch it sounds at, for the tests of tunings. S88_ENGINE_DIR=build/heap for a build of
// your own.
import { createRequire } from 'node:module';
const need = createRequire(import.meta.url);
export const H = need('./headless.js').boot(); await H.ready;
export const RATE = 48000, { S88: M } = globalThis.window, engine = await need('../tools/spl-engine.js')(RATE);

const held = { a: 5, d: 1000, s: 100, r: 60 }, op = o => M.op({ level: 60, env: held, ...o });
/** one of each way a sound is made: a wave, a recording, a model of an instrument, a voice */
export const KINDS = {
  wave: { ops: [op({ type: 'OSC', wave: 0 })] },
  recording: { ops: [op({ type: 'SAMPLE', smp: 'STRINGS' })] },
  model: { ops: [op({ type: 'WIND', wave: 2, pos: 80, posY: 50, posZ: 40, damp: 50, breath: 5, snap: 0, cons: 60 })] },
  singer: { ops: [op({ type: 'VOICE', engine: 0, voiceType: 2, choir: 1, spread: 0, vibDepth: 0, breath: 0 })], speech: { rate: 100, size: 100, vib: 0, glide: 0 } }
};
/** SECS of KEY on a patch, in SONG (its tuning, its reference, its key), after it has settled */
export function hear(patch, key, song = {}, { secs = 1, skip = 0.5, track = {} } = {}) {
  const s = M.newSong ? M.newSong() : {};
  const t = { ...M.newTrack(0, { mode: 0 }), level: 80, sends: [0, 0, 0], patch: M.patch({ filter: 0, width: 0, slop: 0, ...patch }), ...track };
  engine.call('setSong', JSON.stringify({ ...s, bpm: 120, tracks: [t], ...song })); engine.process(4800 / 100 | 0);
  const run = n => { const out = new Float32Array(Math.round(n * RATE)); for (let at = 0; at < out.length; at += 128) out.set(engine.process(128)[0].subarray(0, Math.min(128, out.length - at)), at); return out; };
  run(0.2); engine.call('noteOn', 0, key, 100); run(skip); const out = run(secs); engine.call('noteOff', 0, key); run(0.4); return out;
}
/** how loud a tone of HZ is in SOUND, and its true pitch: the turn of its phase, by the best line through it */
function tone(sound, hz) {
  const size = Math.round(RATE * Math.max(0.04, 6 / hz)), hop = size >> 2, w = 2 * Math.PI * hz / RATE, pts = []; let last = 0, turns = 0, all = 0;
  for (let at = 0; at + size <= sound.length; at += hop) {
    let re = 0, im = 0; for (let i = 0; i < size; ++i) { const v = sound[at + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / size)); re += v * Math.cos(w * (at + i)); im -= v * Math.sin(w * (at + i)); }
    const p = Math.atan2(im, re), m = Math.hypot(re, im); if (pts.length) turns += Math.round((last - p) / (2 * Math.PI)); last = p; all += m; pts.push([at / RATE, p + 2 * Math.PI * turns, m]);
  }
  const n = pts.reduce((s, x) => s + x[2], 0) + 1e-20, mt = pts.reduce((s, x) => s + x[0] * x[2], 0) / n, mp = pts.reduce((s, x) => s + x[1] * x[2], 0) / n;
  const slope = pts.reduce((s, x) => s + x[2] * (x[0] - mt) * (x[1] - mp), 0) / (pts.reduce((s, x) => s + x[2] * (x[0] - mt) ** 2, 0) + 1e-20);
  return { level: all / pts.length, hz: hz + slope / (2 * Math.PI) };
}
/** the pitch of SOUND, a key's number with its fraction (69 is 440 Hz), looked for near a number: its strongest low harmonic says */
export function pitch(sound, near) {
  const hz = 440 * 2 ** ((near - 69) / 12), got = [1, 2, 3, 4].map(k => { const t = tone(sound, hz * k); return { ...t, k }; }), best = got.reduce((a, b) => b.level > a.level ? b : a);
  return 69 + 12 * Math.log2(best.hz / best.k / 440);
}
