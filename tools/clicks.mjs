// Clicks: a burst above 6 kHz, four times as high as the 12 ms either side of it, no further than 22 dB under the music.
// Heard in a song played by the engine with no loudspeaker (tools/spl-engine.js):
//   clicks(x)              how many there are in X
//   play(song, secs)       SONG from its start, one channel, as a page plays it to be heard (ui/audition.js)
//   heard(song, secs)      the clicks in each of its tracks alone, but for a sound's own edge: a burst no higher than its note has
//                          when it is struck with nothing before it is a drum or a plectrum, and is meant
import { createRequire } from 'node:module';

const offline = createRequire(import.meta.url)('./spl-engine.js');
export const RATE = 48000;
const MS = RATE / 1000, NEAR = 12, OWN = 1.6; // (a stroke is not twice the same: so much more of an edge is still its own)

/** the height of X above 6 kHz, by the millisecond, and the level under which nothing counts @param {Float32Array} x */
export function edges(x) {
  const y = Float64Array.from(x); let sum = 0;
  for (const v of x) sum += v * v;
  for (const q of [.5412, 1.3066]) { // (a Butterworth high-pass, 24 dB an octave)
    const w = 2 * Math.PI * 6000 / RATE, c = Math.cos(w), a = Math.sin(w) / 2 / q; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; ++i) { const v = y[i], o = ((1 + c) / 2 * (v - 2 * x1 + x2) + 2 * c * y1 - (1 - a) * y2) / (1 + a); x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; }
  }
  const p = Array.from({ length: Math.floor(y.length / MS) }, (_, i) => y.subarray(i * MS, (i + 1) * MS).reduce((a, v) => Math.max(a, Math.abs(v)), 0));
  return { p, rms: Math.sqrt(sum / x.length) };
}
/** @typedef {{ at: number, high: number, db: number, over: number }} Click seconds, its height, that over the music in dB, and how many times its neighbours' */
/** @param {ReturnType<typeof edges>} heights @returns {Click[]} */
export function found({ p, rms }) {
  const list = [], floor = rms * 0.08;
  for (let i = NEAR; i < p.length - NEAR; ++i) {
    if (p[i] < floor || p[i] < p[i - 1] || p[i] < p[i + 1]) continue;
    const near = Math.max(...p.slice(i - NEAR, i - 1), ...p.slice(i + 2, i + NEAR + 1));
    if (p[i] < 4 * near) continue;
    // (a low string slips once in a period, and that may be longer than 12 ms: what comes round again as high is its tone)
    const wide = Math.max(...p.slice(Math.max(0, i - 2 * NEAR), i - 1), ...p.slice(i + 2, i + 2 * NEAR + 1));
    if (p[i] > 2 * wide) list.push({ at: i / 1000, high: p[i], db: 20 * Math.log10(p[i] / rms), over: p[i] / near });
  }
  return list;
}
/** @param {Float32Array} x */
export const clicks = x => found(edges(x)).length;

/** @param {any} song @param {number} secs */
export async function play(song, secs) {
  const e = await offline(RATE), x = new Float32Array(Math.floor(secs * RATE / 128) * 128);
  e.call('setSong', JSON.stringify(song));
  e.call('transport', { mode: 'SONG', rec: false, metro: false });
  e.call('locate', 0);
  e.call('play');
  for (let i = 0; i < x.length; i += 128) {
    const [l, r] = e.process(128);
    for (let k = 0; k < 128; ++k) x[i + k] = (l[k] + r[k]) / 2;
    if (i % 1536 === 0) e.status(); // (a page asks 30 times a second, and the engine tidies up then)
  }
  return x;
}
const steps = (/** @type {any} */ song) => song.sections.reduce((/** @type {number} */ a, /** @type {any} */ s) => a + s.bars, 0) * 16;
/** SONG with only the notes that KEEP says yes to @param {any} song @param {(track: number, note: any, pattern: any) => boolean} keep */
const only = (song, keep) => ({ ...song, tracks: song.tracks.map((/** @type {any} */ t, /** @type {number} */ i) => ({ ...t, patterns: t.patterns.map((/** @type {any} */ p) => ({ ...p, notes: p.notes.filter((/** @type {any} */ n) => keep(i, n, p)) })) })) });
/** the seconds that hear SONG go round three times, 10 to 30 of them @param {any} song */
export const rounds = song => Math.min(30, Math.max(10, 3 * steps(song) * 15 / song.bpm + 1));

/** @param {any} song @param {{ secs?: number, seen?: Map<string, any>, tracks?: number[] }} [how] SEEN: the tracks heard before, and what was found (songs share them) */
export async function heard(song, { secs = rounds(song), seen = new Map(), tracks } = {}) {
  /** @type {{ track: number, name: string, sound: string, clicks: Click[], own: number }[]} */ const all = [];
  const step = 15 / song.bpm, round = steps(song);
  for (const [t, track] of song.tracks.entries()) {
    if (track.mute || !track.patterns.some((/** @type {any} */ p) => p.notes.length) || tracks && !tracks.includes(t)) continue;
    const solo = only(song, i => i === t), key = JSON.stringify([{ ...solo, name: 0, id: 0, theory: 0, room: 0, lesson: 0 }, secs]);
    const sound = track.mode === 3 ? 'a kit' : track.patch.name;
    let was = seen.get(key);
    if (!was) {
      const all = found(edges(await play(solo, secs))), edge = new Map(); was = { clicks: [], own: 0 };
      for (const c of all) {
        const at = c.at / step, near = (/** @type {any} */ n, /** @type {any} */ p) => { const d = ((at - n.s * (track.div || 1)) % (p.len * (track.div || 1)) + p.len * (track.div || 1)) % (p.len * (track.div || 1)); return d < 1 || d > p.len * (track.div || 1) - .5; };
        // the same place in the song with the notes about it and no others: is it as high there?
        const place = Math.floor(at % round * 2);
        if (!edge.has(place)) {
          const alone = only(song, (i, n, p) => i === t && near(n, p));
          edge.set(place, alone.tracks[t].patterns.some((/** @type {any} */ p) => p.notes.length) ? edges(await play(alone, secs)) : null);
        }
        const e = edge.get(place), all = round * step;
        let high = 0; // (in every round: a player's strokes are not alike)
        if (e) for (let q = c.at % all; q < secs; q += all) high = Math.max(high, ...e.p.slice(Math.max(0, Math.round(q * 1000) - 8), Math.round(q * 1000) + 9));
        if (high * OWN >= c.high) ++was.own; else was.clicks.push(c);
      }
      seen.set(key, was);
    }
    all.push({ track: t, name: track.name, sound, ...was });
  }
  return all;
}
