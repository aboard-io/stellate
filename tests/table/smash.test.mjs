// EVERY BLOW IS HEARD TWICE: in the instrument's own sound as it lands, and in how the instrument plays from then on (docs/PHYSICS.md, "What
// a blow does to what plays"). A phrase is played, a brick is thrown at each part that has a name, at two speeds, and against the same phrase
// unhurt there must be (a) a burst of the instrument's own, not only the brick's, and (b) after the hard one another sound a second later.
// What an instrument says by itself goes to the loudspeaker by a string, and what the brick says goes by the air to the microphones: the same
// throw heard from two distances parts them exactly.
//   node tests/table/smash.test.mjs [cello ...]      SAY=1 prints every line
import test from 'node:test';
import assert from 'node:assert/strict';
import { start, table, T, SR } from './harness.mjs';

const every = (n, len = 4, from = 0, to = 128) => { const o = []; for (let i = 0, t = from; t < to; ++i, t += len) o.push([t, n[i % n.length], len, 100]); return o; };
const front = [0, -1, 0], down = [0, 0, -1];
// each: what it plays; its parts, where the brick is aimed in the instrument's own centimetres and which way it goes. still: why a hard one leaves nothing
export const ALL = {
  cello: { notes: every([38, 45, 50, 57], 8), parts: { strings: [[0, 12, 60], front], bridge: [[0, 12, 42], front], belly: [[14, 8, 26], front], head: [[0, 6, 112], front] } },
  guitar: { notes: every([40, 47, 52, 55, 59, 64], 2), parts: { strings: [[0, 7, 40], front], bridge: [[0, 7, 23], front], belly: [[11, 5, 14], front], head: [[0, 4, 97], front] } },
  harp: { notes: [], set: {}, parts: { strings: [[0, 0, 13], down] } },
  clavinet: { notes: every([48, 55, 60, 64], 2), parts: { keys: [[-14, 0, 74], down], case: [[8, 0, 71], down] } },
  snare: { notes: every([60], 4), parts: { head: [[0, 0, 75], down], shell: [[0, 19, 66], front] } },
  kick: { notes: every([60], 4), parts: { head: [[0, 24, 30], front], shell: [[0, 0, 57], down] } },
  marimba: { notes: every([60, 64, 67, 72], 2), parts: { bars: [[0, 10, 86], down], tubes: [[0, -21, 50], [0, 1, 0]] } },
  vibraphone: { notes: every([60, 64, 67, 72], 2), parts: { bars: [[0, 0, 80], down] } },
  trombone: { notes: every([46, 53, 58, 50], 8), parts: { bell: [[7, 11, 116], front], slide: [[-7, 2, 90], front] } },
  saxophone: { notes: every([49, 53, 58, 50], 8), parts: { bell: [[13.4, 6, 61], front], body: [[0, 3, 70], front] } },
  clarinet: { notes: every([55, 60, 64, 67], 8), parts: { body: [[0, 2, 45], front] } },
  piano: { notes: every([[43, 50, 55, 59], 67], 4).flatMap(([a, n, l, v]) => [n].flat().map(m => [a, m, l, v])), set: { LID: 100 }, parts: { keys: [[-128, 0, 75], down], strings: [[-60, 0, 92], down] } },
};
const AT = 1.0, SECS = 3.6, REACH = 45; // (when it lands, how long it is heard, from how far it is thrown)

async function heard(kind, set, notes, flings) {
  const run = async d => { const e = await start(T.state({ ...table([[kind, 0, 0, set || {}], ['out', 0, 260]], [[0, 0, 1, 0]], { from: 'KEYS', chosen: 0 }), flings, bars: 8, mics: [[-1, d, 60], [1, d, 60]] }), { notes, bars: 8 }); return [e.render(SECS).L, e]; };
  const [[a, e], [b]] = [await run(200), await run(600)], brick = a.map((v, i) => (v - b[i]) * 1.5);
  return { own: a.map((v, i) => v - brick[i]), brick, told: e.status().tabletop.things[0].slice(3) };
}
const db = v => 20 * Math.log10(v + 1e-9), level = (x, a, b) => { let s = 0; const i = Math.round(a * SR), j = Math.round(b * SR); for (let k = i; k < j; ++k) s += x[k] * x[k]; return db(Math.sqrt(s / (j - i))); };
// twelfths of an octave, dB, over a stretch: fine enough that a string a quarter of a tone flat is another
export function bands(x, a, b) {
  const o = [];
  for (let f = 50; f < 9000; f *= 2 ** (1 / 12)) {
    const w = 2 * Math.PI * f / SR, r = Math.exp(-w * 0.029), c1 = 2 * r * Math.cos(w), c2 = -r * r, g = (1 - r * r) / 2; let y1 = 0, y2 = 0, x1 = 0, x2 = 0, s = 0;
    for (let k = Math.round((a - 0.1) * SR), from = Math.round(a * SR), to = Math.round(b * SR); k < to; ++k) { const y = g * (x[k] - x2) + c1 * y1 + c2 * y2; x2 = x1; x1 = x[k]; y2 = y1; y1 = y; if (k >= from) s += y * y; }
    o.push(10 * Math.log10(s / ((b - a) * SR) + 1e-12));
  }
  return o;
}
export const differs = (p, q) => { const top = Math.max(...p, ...q) - 35; let s = 0, n = 0; p.forEach((v, i) => { if (Math.max(v, q[i]) > top) { s += Math.abs(Math.max(v, top) - Math.max(q[i], top)); ++n; } }); return s / n; };
export async function smash(kind, part, v, whole) {
  const k = ALL[kind], [at, way] = k.parts[part], secs = REACH / v, from = at.map((c, i) => c - way[i] * (REACH + (way[i] ? 4 : 0)));
  const go = way.map(c => c * v); go[2] += 490 * secs * (way[2] ? 0 : 1);
  const hit = await heard(kind, k.set, k.notes, [[(AT - secs) * 8, 0, ...from, ...go, 0, 0, 0]]);
  const more = hit.own.map((x, i) => x - whole.own[i]);
  return { ...hit, burst: level(more, AT - 0.05, AT + 0.15), plays: level(whole.own, 0.5, 3.5), brick_: level(hit.brick, AT - 0.05, AT + 0.15), after: differs(bands(whole.own, AT + 1, SECS), bands(hit.own, AT + 1, SECS)), later: level(hit.own, AT + 1, SECS), was: level(whole.own, AT + 1, SECS) };
}

const only = process.argv.slice(2).filter(a => ALL[a]);
if (process.argv[1]?.endsWith('smash.test.mjs')) for (const kind of only.length ? only : Object.keys(ALL)) test(kind, async () => {
  const k = ALL[kind], whole = await heard(kind, k.set, k.notes, []), wrong = [];
  for (const part of Object.keys(k.parts)) for (const v of [300, 1200]) {
    const r = await smash(kind, part, v, whole), n = x => x.toFixed(1);
    if (process.env.SAY) console.log(`${kind} ${part} ${v / 100} m/s: plays ${n(r.plays)}, burst ${n(r.burst)} (the brick ${n(r.brick_)}), a second later ${n(r.later)} against ${n(r.was)}, other by ${n(r.after)} dB a band`);
    if (r.burst < r.plays - 8 && r.burst < -40) wrong.push(`${part} at ${v / 100} m/s says nothing itself: ${n(r.burst)} dB, and it plays at ${n(r.plays)}`);
    if (v > 1000 && r.after < 1 && !k.still?.[part]) wrong.push(`${part} at ${v / 100} m/s: it plays on as if nothing had been (${n(r.after)} dB)`);
  }
  assert.deepEqual(wrong, []);
});
