// Makes the two records that WILD's TUTTI plays (src/stellate88/Tutti.cpp, docs/WILD.md): a whole orchestra on one stroke,
// every player one of our own models, in this engine. Nobody's recording goes into it. One is a full chord, scored low brass
// to piccolo. The other is one note in five octaves, from which the other chords are made.
//   node tools/wild/tutti.mjs                        writes src/stellate88/TuttiRecord.inc
//   node tools/wild/tutti.mjs --hear a.wav [stroke]  only mixes one, to listen to; [stroke|octaves] [strings|brass|floor|air]
//   --say tells how each take came out
// Run it again when a model it uses has changed for the better. The players, their seats and the hall are the tables below.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
// The famous one was slowed by a minor sixth, and an orchestra slowed is a larger one. So ours plays that much too high and
// too fast, and every time and key below is as it is HEARD at middle C.
const UP = 8, SLOW = 2 ** (-UP / 12);
const PLAYED = 40000, BLOCK = 128, SR = PLAYED * SLOW; // (frames a second as played, and as heard)
const SECS = 0.86, FRAMES = Math.round(SECS * SR);
const AT = 0.002;                      // when the blow lands
const HOLD = 0.36;                     // how long they hold it, then the hall has it

// ---- the players: sound, key, how many of them, level in dB, seat (-1 left to 1 right), and what is turned on the sound.
const bows = { pos: 127, posY: 14, vel: 0, env: { a: 0, d: 300, s: 100, r: 60 } };
const blown = { pos: 127, cons: 100, damp: 70, vel: 0, env: { a: 0, d: 400, s: 100, r: 60 } };
const reed = { vel: 0, env: { a: 0, d: 300, s: 100, r: 60 } };
const struck = { long: 0.4 }, metal = { dens: 0, damp: 60, breath: 60, posY: 90, long: 0.3 };
const LOW_END = [ // (the skins and the lowest notes are the same under both)
  ['Kettle drum, built', 36, 1, 9, 0, struck],
  ['Kettle drum, built', 43, 1, 4, 0, struck],
  ['Taiko, model', 24, 1, 9, 0, struck],
  ['Taiko, model', 36, 1, 8, 0, struck],
];
const METAL = [
  ['Reverse cymbal, model', 60, 1, 0, 0, metal],
  ['Reverse cymbal, model', 50, 1, -1, 0, metal],
  ['Reverse cymbal, model', 69, 1, -3, 0, metal],
];
const RECORDS = {
  // the stroke: a minor chord, its root and fifth in the low brass, its third from the horns up
  stroke: {
    tuned: [36, 48, 60, 63, 72],
    strings: [
      ['Violin section, model', 84, 2, 0, -0.6, bows],
      ['Violin section, model', 79, 2, 0, -0.55, bows],
      ['Violin section, model', 75, 2, 0, -0.4, bows],
      ['Violin section, model', 72, 2, 0, -0.35, bows],
      ['Viola section, model', 67, 1, 0, 0.25, bows],
      ['Viola section, model', 63, 1, 0, 0.3, bows],
      ['Viola section, model', 60, 1, 1, 0.2, bows],
      ['Cello section, model', 55, 1, 1, 0.5, bows],
      ['Cello section, model', 48, 2, 2, 0.5, bows],
      ['Piccolo, model', 96, 1, -10, 0.05, reed],
      ['Piccolo, model', 91, 1, -10, 0, reed],
      ['Flute, model', 87, 1, -8, -0.1, reed],
      ['Flute, model', 84, 1, -8, -0.1, reed],
      ['Oboe, model', 79, 1, -5, 0.1, reed],
      ['Oboe, model', 75, 1, -5, 0.1, reed],
      ['Oboe, model', 72, 1, -5, 0.1, reed],
      ['Clarinet, model', 84, 1, -8, -0.15, reed],
      ['Clarinet, model', 79, 1, -8, -0.15, reed],
      ['Clarinet, model', 75, 1, -8, -0.15, reed],
      ['Bass clarinet, model', 48, 1, -5, -0.1, reed],
      ['Bassoon, model', 43, 1, -3, 0.15, reed],
      ['Bassoon, model', 36, 2, -2, 0.15, reed],
    ],
    brass: [
      ['Trumpet, model', 75, 1, 1, 0.3, blown],
      ['Trumpet, model', 72, 1, 2, 0.35, blown],
      ['Trumpet, model', 67, 1, 1, 0.4, blown],
      ['French horn, model', 63, 1, 1, -0.45, blown],
      ['French horn, model', 60, 1, 1, -0.5, blown],
      ['French horn, model', 55, 1, 1, -0.55, blown],
      ['French horn, model', 48, 1, 1, -0.6, blown],
      ['Trombone, model', 48, 1, 3, 0.55, blown],
      ['Trombone, model', 43, 1, 3, 0.6, blown],
      ['Trombone, model', 36, 1, 4, 0.65, blown],
    ],
    floor: [
      ['Bass section, model', 36, 2, 2, 0, bows],
      ['Bass section, model', 24, 1, 2, 0, bows],
      ['Contrabassoon, model', 24, 1, 0, 0, reed],
      ['Tuba, model', 36, 1, 3, 0, blown],
      ...LOW_END,
    ],
    air: METAL,
  },
  // everybody on C, in five octaves. Its chords are the same people again, a third and a fifth up
  octaves: {
    tuned: [60, 48, 72],
    strings: [
      ['Violin section, model', 84, 2, -1, -0.6, bows],
      ['Violin section, model', 72, 3, 0, -0.5, bows],
      ['Viola section, model', 60, 3, 1, 0.25, bows],
      ['Cello section, model', 48, 3, 3, 0.5, bows],
      ['Piccolo, model', 96, 1, -13, 0.05, reed],
      ['Flute, model', 84, 2, -9, -0.1, reed],
      ['Oboe, model', 72, 2, -6, 0.1, reed],
      ['Clarinet, model', 72, 2, -8, -0.15, reed],
      ['Bassoon, model', 48, 2, -4, 0.15, reed],
      ['Bassoon, model', 36, 1, -4, 0.15, reed],
    ],
    brass: [
      ['Trumpet, model', 72, 3, 2, 0.3, blown],
      ['Trumpet, model', 60, 1, 0, 0.45, blown],
      ['French horn, model', 60, 3, 1, -0.45, blown],
      ['French horn, model', 48, 1, 0, -0.6, blown],
      ['Trombone, model', 48, 3, 3, 0.6, blown],
      ['Trombone, model', 36, 1, 3, 0.65, blown],
    ],
    floor: [
      ['Bass section, model', 36, 3, 3, 0, bows],
      ['Contrabassoon, model', 24, 1, -2, 0, reed],
      ['Tuba, model', 36, 1, 3, 0, blown],
      ...LOW_END,
    ],
    air: METAL,
  },
};
const STEMS = ['strings', 'brass', 'floor', 'air'], SIDES = { strings: 2, brass: 2, floor: 1, air: 1 };

// ---- chance, the same every time
let dice = 88;
const uni = () => { dice = (Math.imul(dice, 1664525) + 1013904223) >>> 0; return dice / 4294967296; };
const bi = () => 2 * uni() - 1, gain = dB => 10 ** (dB / 20);

// ---- the engine
const engine = await require(join(ROOT, 'ui/s88engine.js'))({ wasmBinary: readFileSync(join(ROOT, 'ui/s88engine.wasm')), print() {}, printErr() {} });
const patches = JSON.parse(readFileSync(join(ROOT, 'ui/presets/patches.json'), 'utf8'));
const text = s => { const n = engine.lengthBytesUTF8(s) + 1, p = engine._malloc(n); engine.stringToUTF8(s, p, n); return p; };
const call = (name, ...args) => { const a = text(name), b = text(JSON.stringify(args)); engine._s88_call(a, b); engine._free(a); engine._free(b); };
engine._s88_init(PLAYED, BLOCK);

function play(name, heard, turned, cents) {
  const found = patches.find(p => p.name === name), key = heard + UP;
  if (!found) throw new Error('no sound ' + name);
  const patch = JSON.parse(JSON.stringify(found.patch)), { long, ...knobs } = turned;
  patch.gain = 0; patch.slop = 0;
  for (const op of patch.ops) if (op.type !== 'OFF') { Object.assign(op, knobs); op.fine = (op.fine || 0) + cents; }
  call('setSong', JSON.stringify({ v: 5, tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }), 1);
  engine._s88_midi(0, 0xB0, 120, 0);
  for (let i = 0; i < 3 + Math.floor(40 * uni()); ++i) engine._s88_process(BLOCK); // (no two start their dice alike)
  engine._s88_midi(0, 0x90, key, 127);
  const blocks = Math.ceil((SECS + 0.5) * SR / BLOCK), out = new Float64Array(blocks * BLOCK);
  let off = Infinity;
  for (let b = 0; b < blocks; ++b) {
    if (!long && b * BLOCK > off) { engine._s88_midi(0, 0x80, key, 0); off = Infinity; }
    engine._s88_process(BLOCK);
    const l = engine._s88_out_left() >> 2, r = engine._s88_out_right() >> 2;
    // (a hand comes down on a drum)
    for (let i = 0; i < BLOCK; ++i) out[b * BLOCK + i] = (long ? Math.exp(-(b * BLOCK + i) / SR / long) : 1) * 0.5 * (engine.HEAPF32[l + i] + engine.HEAPF32[r + i]);
    if (b === 0) off = (HOLD + 0.4) * SR;
  }
  engine._s88_midi(0, 0x80, key, 0);
  return /Trumpet|Trombone|horn|Tuba/.test(name) ? blare(out) : out;
}
// Brass blown as hard as it will go: the top of each wave travels faster down the tube than its foot and catches it up,
// until the front is nearly a cliff (a shock wave). That is the tearing sound, and it is all high partials.
function blare(x) {
  let steep = 0;
  for (let i = 1; i < x.length; ++i) steep = Math.max(steep, Math.abs(x[i] - x[i - 1]));
  const far = 0.85 / (steep || 1);
  return x.map((v, i) => { const at = Math.max(0, i + far * v), k = Math.floor(at), f = at - k; return x[k] * (1 - f) + (x[k + 1] ?? 0) * f; });
}
// where a note is in full voice (its level first at so much of its best in the first third of a second), and that best level
function begins(x, part) {
  const w = Math.round(0.004 * SR), n = Math.round(0.35 * SR), level = [];
  let sum = 0, best = 0;
  for (let i = 0; i < n; ++i) { sum += x[i] ** 2 - (i >= w ? x[i - w] ** 2 : 0); level.push(Math.sqrt(Math.max(0, sum) / w)); best = Math.max(best, level[i]); }
  return { at: level.findIndex(v => v > part * best) - w / 2, best };
}

// how far from its key a held note is, in cents: the strongest pitch within half a semitone, over the time it is held
function astray(x, key, from) {
  let best = 0, most = -1;
  for (let c = -50; c <= 50; c += 2) { const s = strength(x, key + c / 100, from + 0.03 * SR, 0.24); if (s > most) { most = s; best = c; } }
  return best;
}
// how strong one pitch is in so many seconds from there, and where in its cycle
const strength = (x, key, from, secs) => arrow(x, key, from, secs).long;
function arrow(x, key, from, secs) {
  const w = 2 * Math.PI * 440 * 2 ** ((key - 69) / 12) / SR, n = Math.round(secs * SR), at = Math.round(from);
  let re = 0, im = 0;
  for (let i = 0; i < n; ++i) { const v = x[at + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)); re += v * Math.cos(w * i); im += v * Math.sin(w * i); }
  return { long: Math.hypot(re, im), turn: Math.atan2(im, re) / (2 * Math.PI) };
}
// how far a pitch sinks below its best while the note is held, in dB: players nearly together can cancel for a while
function sags(x, key) {
  const levels = [0.02, 0.08, 0.14, 0.2, 0.25].map(t => 20 * Math.log10(strength(x, key, (AT + t) * SR, 0.09)));
  return Math.max(...levels) - Math.min(...levels);
}

// ---- the hall: the walls answer once, close and hard, and then a rain of echoes that thins and darkens
const ECHOES = 1500, ROOM = 0.6, WET = { strings: 0.5, brass: 0.45, floor: 0.16, air: 0.3 };
const echo = (t, g) => ({ at: Math.round(t * SR), g: (uni() < 0.5 ? -1 : 1) * g });
const echoes = [0, 1].map(() => [
  ...Array.from({ length: 6 }, () => echo(0.018 + 0.05 * uni(), 0.3)),
  ...Array.from({ length: ECHOES }, () => { const t = 0.02 + ROOM * uni(); return echo(t, Math.exp(-t / 0.13) / Math.sqrt(ECHOES * 0.22)); }),
]);
const lowpass = (x, hz) => { const k = 1 - Math.exp(-2 * Math.PI * hz / SR), y = new Float64Array(x.length); let v = 0; x.forEach((s, i) => { y[i] = v += k * (s - v); }); return y; };
function ring(seats) {
  for (const stem of STEMS) {
    const [L, R] = seats[stem], dark = lowpass(L.map((v, i) => v + R[i]), 5200);
    const wet = echoes.map(list => { const y = new Float64Array(FRAMES); for (const { at, g } of list) for (let i = at; i < FRAMES; ++i) y[i] += g * dark[i - at]; return y; });
    for (let i = 0; i < FRAMES; ++i) { L[i] += WET[stem] * wet[0][i]; R[i] += WET[stem] * wet[1][i]; }
  }
}

// ---- everybody in their seats
const smooth = v => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
function take(record, n) {
  const sum = new Float64Array(FRAMES); // (everybody seated so far)
  dice = 88 + 1000 * n;
  const seats = Object.fromEntries(STEMS.map(s => [s, [new Float64Array(FRAMES), new Float64Array(FRAMES)]]));
  // (the low ones first: who plays an octave up has their overtones to agree with)
  const parts = STEMS.flatMap(stem => record[stem].map(part => [stem, ...part])).sort((a, b) => a[2] - b[2]);
  for (const [stem, name, key, count, level, seat, turned] of parts) for (let k = 0; k < count; ++k) {
    let x = play(name, key, turned, 0);
    // Everybody is cut in where they are in full voice, so there is no swell to wait for: all of them are there within some
    // 3 ms, as when a sampler's start is set on the blow itself. A drum is cut in as the stick lands.
    const part = turned.long ? 0.3 : 0.85;
    if (!turned.long) { // (each tunes, and then the desks sit a few cents apart, as they do)
      const apart = count > 1 ? 4 * Math.min(1, 2 ** ((60 - key) / 12)) * (2 * k / (count - 1) - 1) : 0;
      x = play(name, key, turned, apart - astray(x, key, begins(x, part).at));
    }
    const { at, best } = begins(x, part);
    let late = 0;
    if (!turned.long) { // each comes in so as to add to the note that is there. By chance alone they would cancel it as often
      const from = (AT + 0.03) * SR, cycle = SR / (440 * 2 ** ((key - 69) / 12));
      const there = arrow(sum, key, from, 0.15), own = arrow(x, key, at - AT * SR + from, 0.15);
      const apart = there.long > 0 ? own.turn - there.turn + 0.06 * bi() : 0;
      late = (apart - Math.floor(apart)) * cycle;
    }
    const start = Math.round(at - AT * SR + late), enter = AT - 0.001 + (turned.long ? 0 : 0.003 * uni());
    const pan = Math.max(-1, Math.min(1, seat + 0.18 * bi())), g = gain(level) / best / Math.sqrt(count);
    const [L, R] = seats[stem];
    for (let i = 0; i < FRAMES; ++i) {
      const t = i / SR, bite = 1 + 1.2 * Math.exp(-Math.max(0, t - AT) / 0.04); // (struck, and then held at less)
      const held = turned.long ? 1 : smooth((HOLD + 0.03 - t) / 0.05) * bite;
      const v = (x[i + start] || 0) * g * held * smooth((t - enter) / 0.0012);
      sum[i] += v;
      L[i] += v * Math.sqrt(0.5 * (1 - pan)); R[i] += v * Math.sqrt(0.5 * (1 + pan));
    }
  }
  ring(seats);
  const all = new Float64Array(FRAMES);
  for (const s of STEMS) for (const side of seats[s]) side.forEach((v, i) => { all[i] += v; });
  const out = record.tuned.map(key => astray(all, key, AT * SR)), sunk = record.tuned.map(key => sags(all, key));
  if (process.argv.includes('--say')) console.log(`take ${n + 1}: keys ${record.tuned.join(', ')} are ${out.join(', ')} cents out and sag ${sunk.map(v => v.toFixed(0)).join(', ')} dB`);
  const wrong = record.tuned.reduce((sum, key, i) => sum + (key === 60 ? 2 : 1) * (Math.abs(out[i]) + 0.7 * sunk[i]), 0);
  return { seats, wrong };
}
// (so many people still beat against each other, so no two takes are equally in tune or equally full: the best is kept)
const TAKES = 10;
const best = record => Array.from({ length: TAKES }, (_, n) => take(record, n)).reduce((a, b) => b.wrong < a.wrong ? b : a).seats;

// ---- the balance of the four, and then a needle that rides all of them together, so that what follows the blow stays up with it
const LEVEL = { strings: 0, brass: 5, floor: 9, air: 12 };
const BRIGHT = { strings: 9, brass: 9, floor: 2, air: 1 };     // the desk's treble, added from 2 kHz up
const DEEP = { strings: 0, brass: 0, floor: 2.2, air: 0 };       // and its bass, under 130 Hz
const BUS = 0.5, SQUASH = 0.7, CEILING = 0.4;
function finish(stems) {
  for (const s of STEMS) for (const side of stems[s]) {
    // (forwards and then backwards, so that it adds to what is there and takes nothing from it)
    const treble = lowpass(lowpass(side, 2000).reverse(), 2000).reverse().map((v, i) => side[i] - v), deep = lowpass(lowpass(side, 130), 130);
    for (let i = 0; i < FRAMES; ++i) side[i] = gain(LEVEL[s]) * (side[i] + BRIGHT[s] * treble[i] + DEEP[s] * deep[i]);
  }
  const mix = i => { let l = 0, r = 0; for (const s of STEMS) { l += stems[s][0][i]; r += stems[s][1][i]; } return Math.max(Math.abs(l), Math.abs(r)); };
  let peak = 0; for (let i = 0; i < FRAMES; ++i) peak = Math.max(peak, mix(i));
  const quick = 1 - Math.exp(-1 / (0.001 * SR)), slow = 1 - Math.exp(-1 / (0.05 * SR));
  let follow = 0;
  for (let i = 0; i < FRAMES; ++i) {
    const v = mix(i) / peak, t = i / SR;
    follow += (v > follow ? quick : slow) * (v - follow);
    const ride = (Math.max(follow, 0.12) / BUS) ** -SQUASH * (0.6 + 0.4 * Math.exp(-t / 0.12)), end = smooth((SECS - t) / 0.2); // (and the hall is cut off early)
    for (const s of STEMS) for (const side of stems[s]) side[i] *= ride * end / peak;
  }
  // and nothing stands out over the rest: a limiter that sees a peak 1.5 ms before it comes and lets go in 20
  const ahead = Math.round(0.0015 * SR), go = Math.exp(-1 / (0.02 * SR));
  const want = Float64Array.from({ length: FRAMES }, (_, i) => Math.min(1, CEILING / Math.max(1e-9, mix(i))));
  const held = want.map((_, i) => { let v = 1; for (let k = Math.max(0, i - ahead); k <= Math.min(FRAMES - 1, i + ahead); ++k) v = Math.min(v, want[k]); return v; });
  let down = 1;
  const eased = held.map(v => (down = Math.min(v, 1 - (1 - down) * go)));
  for (let i = 0, sum = eased[0] * ahead; i < FRAMES; ++i) {
    sum += eased[i] - (i >= ahead ? eased[i - ahead] : eased[0]);
    for (const s of STEMS) for (const side of stems[s]) side[i] *= sum / ahead;
  }
  for (const s of STEMS) { // each fills the record's eight bits; how loud it is among the four is written beside it
    let top = 0;
    if (SIDES[s] === 1) stems[s] = [stems[s][0].map((v, i) => 0.7071 * (v + stems[s][1][i]))];
    for (const side of stems[s]) for (const v of side) top = Math.max(top, Math.abs(v));
    stems[s].top = top;
  }
  return stems;
}

// ---- eight bits, their steps finer near silence (the telephone's curve, MU 255)
const MU = 255, press = v => Math.round(127 * Math.sign(v) * Math.log1p(MU * Math.abs(v)) / Math.log1p(MU));
const open = b => Math.sign(b) * (Math.expm1(Math.abs(b) / 127 * Math.log1p(MU))) / MU;
const inBytes = stems => Object.fromEntries(STEMS.map(s => [s, stems[s].map(side => Array.from(side, v => press(v / stems[s].top)))]));
const tops = stems => STEMS.map(s => stems[s].top);

function wav(path, stems, solo) {
  const bytes = inBytes(stems), n = FRAMES, b = Buffer.alloc(44 + n * 4), rate = Math.round(SR);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; ++i) for (let e = 0; e < 2; ++e) {
    let v = 0; for (const s of STEMS) if (!solo || solo === s) { const side = bytes[s]; v += open((side[e] || side[0])[i]) * stems[s].top * (side.length < 2 ? 0.7071 : 1); }
    b.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, 0.4 * v))), 44 + 4 * i + 2 * e);
  }
  writeFileSync(path, b);
}

const hear = process.argv.indexOf('--hear');
if (hear >= 0) {
  const words = process.argv.slice(hear + 2), which = words.find(w => RECORDS[w]) || 'stroke';
  const stems = finish(best(RECORDS[which]));
  wav(process.argv[hear + 1], stems, words.find(w => STEMS.includes(w)));
  console.log(which, STEMS.map((s, i) => `${s} ${tops(stems)[i].toFixed(2)}`).join(', '));
} else {
  const lines = a => { const rows = []; for (let i = 0; i < a.length; i += 40) rows.push(a.slice(i, i + 40).join(',')); return rows.join(',\n'); };
  const made = Object.entries(RECORDS).map(([name, record]) => [name, finish(best(record))]);
  const tracks = ([name, stems]) => { const bytes = inBytes(stems); return STEMS.flatMap(s => bytes[s].map((a, e) => `// ${name}: ${s}${bytes[s].length > 1 ? (e ? ', right' : ', left') : ''}\n{ ${lines(a)} }`)); };
  const parts = record => STEMS.reduce((n, s) => n + record[s].reduce((m, part) => m + part[2], 0), 0);
  writeFileSync(join(ROOT, 'src/stellate88/TuttiRecord.inc'), `// written by tools/wild/tutti.mjs: ${Object.entries(RECORDS).map(([n, r]) => `${n}, ${parts(r)} players and sections`).join('; ')}, all our own models
constexpr int FRAMES = ${FRAMES}, RECORDS = ${made.length}, TRACKS = 6;
constexpr float RATE = ${SR.toFixed(2)}f;                                       // frames a second, heard at middle C
constexpr float TOP[RECORDS][4] = { ${made.map(([, stems]) => `{ ${tops(stems).map(v => v.toFixed(4) + 'f').join(', ')} }`).join(', ')} }; // how loud strings, brass, floor and air are together
const signed char TAPE[RECORDS * TRACKS][FRAMES] = {
${made.flatMap(tracks).join(',\n')}
};
`);
  for (const [name, stems] of made) console.log(name, parts(RECORDS[name]), 'parts;', STEMS.map((s, i) => `${s} ${tops(stems)[i].toFixed(2)}`).join(', '));
  console.log((FRAMES * 6 * made.length / 1024).toFixed(0), 'KB');
}
process.exit(0);
