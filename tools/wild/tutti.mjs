// Makes the record that WILD's TUTTI plays (src/stellate88/Tutti.cpp, docs/WILD.md): a whole orchestra on one short note,
// every player one of our own models, in this engine. Nobody's recording goes into it.
//   node tools/wild/tutti.mjs                 writes src/stellate88/TuttiRecord.inc
//   node tools/wild/tutti.mjs --hear a.wav    only mixes it, to listen to
// Run it again when a model it uses has changed for the better. The players, their seats and the hall are the tables below.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const SR = 32000, BLOCK = 128;         // (the record's own rate, and the engine's while it is made)
const SECS = 0.95, FRAMES = Math.round(SECS * SR);
const AT = 0.009;                      // when the middle of the attack lands, in seconds
const HOLD = 0.34;                     // how long they hold it, then the hall has it

// ---- the players: sound, key, how many of them, level in dB, seat (-1 left to 1 right), and what is turned on the sound.
// Everybody plays C, in five octaves. The chord is made as the record is played: the same people again, a third and a fifth up.
const bows = { pos: 116, posY: 22, env: { a: 1, d: 300, s: 100, r: 60 } };
const blown = { pos: 124, cons: 100, damp: 66, env: { a: 1, d: 400, s: 100, r: 60 } }, reed = { env: { a: 1, d: 300, s: 100, r: 60 } };
const CAST = {
  strings: [
    ['Violin section, model', 84, 2, -2, -0.6, bows],
    ['Violin section, model', 72, 3, 0, -0.5, bows],
    ['Violin, model', 84, 2, -9, -0.7, bows],
    ['Violin, model', 72, 2, -7, -0.4, bows],
    ['Viola section, model', 60, 3, 1, 0.25, bows],
    ['Cello section, model', 48, 3, 3, 0.5, bows],
    ['Cello, model', 48, 2, -3, 0.55, bows],
    ['Piccolo, model', 96, 1, -15, 0.05, reed],
    ['Flute, model', 84, 2, -10, -0.1, reed],
    ['Oboe, model', 72, 2, -9, 0.1, reed],
    ['Clarinet, model', 72, 2, -10, -0.15, reed],
    ['Bassoon, model', 48, 2, -6, 0.15, reed],
  ],
  brass: [
    ['Trumpet, model', 84, 1, -7, 0.35, blown],
    ['Trumpet, model', 72, 3, 0, 0.3, blown],
    ['Trumpet, model', 60, 1, -4, 0.45, blown],
    ['French horn, model', 60, 4, 0, -0.45, blown],
    ['French horn, model', 48, 1, -4, -0.6, blown],
    ['Trombone, model', 60, 1, -2, 0.6, blown],
    ['Trombone, model', 48, 3, 2, 0.6, blown],
  ],
  floor: [
    ['Bass section, model', 36, 3, 3, 0, bows],
    ['Double bass, model', 36, 1, -2, 0, bows],
    ['Contrabassoon, model', 36, 1, -6, 0, reed],
    ['Tuba, model', 36, 2, 1, 0, blown],
    ['Kettle drum, built', 48, 1, 5, 0, { long: true }],
    ['Kettle drum, built', 36, 1, 5, 0, { long: true }],
    ['Taiko, model', 36, 1, 7, 0, { long: true }],
  ],
  air: [
    ['Reverse cymbal, model', 60, 1, 0, 0, { dens: 0, damp: 60, breath: 60, posY: 70, long: true }],
    ['Reverse cymbal, model', 53, 1, -2, 0, { dens: 0, damp: 60, breath: 70, posY: 80, long: true }],
  ],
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
engine._s88_init(SR, BLOCK);

function play(name, key, turned, cents) {
  const found = patches.find(p => p.name === name);
  if (!found) throw new Error('no sound ' + name);
  const patch = JSON.parse(JSON.stringify(found.patch)), { long, ...knobs } = turned;
  patch.gain = 0; patch.slop = 0;
  for (const op of patch.ops) if (op.type !== 'OFF') { Object.assign(op, knobs); op.fine = (op.fine || 0) + cents; }
  call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }));
  engine._s88_midi(0, 0xB0, 120, 0);
  for (let i = 0; i < 3 + Math.floor(40 * uni()); ++i) engine._s88_process(BLOCK); // (no two start their dice alike)
  engine._s88_midi(0, 0x90, key, 120);
  const blocks = Math.ceil((SECS + 0.4) * SR / BLOCK), out = new Float64Array(blocks * BLOCK);
  let off = Infinity;
  for (let b = 0; b < blocks; ++b) {
    if (!long && b * BLOCK > off) { engine._s88_midi(0, 0x80, key, 0); off = Infinity; }
    engine._s88_process(BLOCK);
    const l = engine._s88_out_left() >> 2, r = engine._s88_out_right() >> 2;
    // (a hand comes down on a drum)
    for (let i = 0; i < BLOCK; ++i) out[b * BLOCK + i] = (long ? Math.exp(-(b * BLOCK + i) / SR / 0.32) : 1) * 0.5 * (engine.HEAPF32[l + i] + engine.HEAPF32[r + i]);
    if (b === 0) off = (HOLD + 0.05 + 0.04 * uni()) * SR;
  }
  engine._s88_midi(0, 0x80, key, 0);
  return out;
}
// where a note begins (its level first at half of its best in the first fifth of a second), and that best level
function begins(x) {
  const w = Math.round(0.004 * SR), n = Math.round(0.2 * SR), level = [];
  let sum = 0, best = 0;
  for (let i = 0; i < n; ++i) { sum += x[i] ** 2 - (i >= w ? x[i - w] ** 2 : 0); level.push(Math.sqrt(Math.max(0, sum) / w)); best = Math.max(best, level[i]); }
  return { at: level.findIndex(v => v > 0.5 * best) - w / 2, best };
}

// how far from its key a held note is, in cents: the strongest pitch within half a semitone, over the time it is held
function astray(x, key, from) {
  let best = 0, most = -1;
  for (let c = -50; c <= 50; c += 2) { const s = strength(x, key + c / 100, from + 0.075 * SR, 0.24); if (s > most) { most = s; best = c; } }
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
  const levels = [0.05, 0.1, 0.15, 0.2, 0.25].map(t => 20 * Math.log10(strength(x, key, (AT + t) * SR, 0.09)));
  return Math.max(...levels) - Math.min(...levels);
}

// ---- the hall: a short bright room, a rain of echoes that thins and darkens
const ECHOES = 1500, ROOM = 0.6, WET = { strings: 0.5, brass: 0.42, floor: 0.2, air: 0.35 };
const echoes = [0, 1].map(() => Array.from({ length: ECHOES }, () => { const t = 0.011 + ROOM * uni(); return { at: Math.round(t * SR), g: (uni() < 0.5 ? -1 : 1) * Math.exp(-t / 0.13) / Math.sqrt(ECHOES * 0.22) }; }));
const lowpass = (x, hz) => { const k = 1 - Math.exp(-2 * Math.PI * hz / SR), y = new Float64Array(x.length); let v = 0; x.forEach((s, i) => { y[i] = v += k * (s - v); }); return y; };
function ring(seats) {
  for (const stem of STEMS) {
    const [L, R] = seats[stem], dark = lowpass(L.map((v, i) => v + R[i]), 5200);
    const wet = echoes.map(list => { const y = new Float64Array(FRAMES); for (const { at, g } of list) for (let i = at; i < FRAMES; ++i) y[i] += g * dark[i - at]; return y; });
    for (let i = 0; i < FRAMES; ++i) { L[i] += WET[stem] * wet[0][i]; R[i] += WET[stem] * wet[1][i]; }
  }
}

// ---- everybody in their seats
const TAKES = 12;
let people = 0;
function take(n) {
  const sum = new Float64Array(FRAMES); // (everybody seated so far)
  dice = 88 + 1000 * n; people = 0;
  const seats = Object.fromEntries(STEMS.map(s => [s, [new Float64Array(FRAMES), new Float64Array(FRAMES)]]));
  // (the low ones first: who plays an octave up has their overtones to agree with)
  const parts = STEMS.flatMap(stem => CAST[stem].map(part => [stem, ...part])).sort((a, b) => a[2] - b[2]);
  for (const [stem, name, key, count, level, seat, turned] of parts) for (let k = 0; k < count; ++k) {
    let x = play(name, key, turned, 0);
    if (!turned.long) { // (each tunes, and then the desks sit a few cents apart, as they do)
      const apart = count > 1 ? 4 * Math.min(1, 2 ** ((60 - key) / 12)) * (2 * k / (count - 1) - 1) : 0;
      x = play(name, key, turned, apart - astray(x, key, begins(x).at));
    }
    const { at, best } = begins(x);
    let late = turned.long ? 0 : 0.0045 * SR * bi(); // (all of them within some 10 ms)
    if (!turned.long) { // each comes in so as to add to the note that is there. By chance alone they would cancel it as often
      const from = (AT + 0.06) * SR, cycle = SR / (440 * 2 ** ((key - 69) / 12));
      const there = arrow(sum, key, from, 0.15), own = arrow(x, key, at - AT * SR + from + late, 0.15);
      let apart = there.long > 0 ? own.turn - there.turn + 0.08 * bi() : 0;
      apart -= Math.round(apart);
      late += apart * cycle;
    }
    const start = Math.round(at - AT * SR + late);
    const pan = Math.max(-1, Math.min(1, seat + 0.18 * bi())), g = gain(level) / best / Math.sqrt(count);
    const [L, R] = seats[stem];
    for (let i = 0; i < FRAMES; ++i) {
      const t = i / SR, bite = 1 + 1.9 * Math.exp(-Math.max(0, t - AT) / 0.05);        // (struck, and then held at less)
      const v = (x[i + start] || 0) * g * (turned.long ? 1 : bite * (0.5 + 0.5 * Math.exp(-t / 0.22)));
      sum[i] += v;
      L[i] += v * Math.sqrt(0.5 * (1 - pan)); R[i] += v * Math.sqrt(0.5 * (1 + pan));
    }
    ++people;
  }
  ring(seats);
  const all = new Float64Array(FRAMES);
  for (const s of STEMS) for (const side of seats[s]) side.forEach((v, i) => { all[i] += (s === 'brass' ? 0.84 : 1) * v; }); // (as they are played at first)
  const out = [60, 48, 72].map(key => astray(all, key, AT * SR)), sunk = [60, 48, 72].map(key => sags(all, key));
  if (process.argv.includes('--say')) console.log(`take ${n + 1}: ${out.join(', ')} cents out at C4, C3 and C5; they sag ${sunk.map(v => v.toFixed(0)).join(', ')} dB`);
  return { seats, wrong: 2 * Math.abs(out[0]) + Math.abs(out[1]) + Math.abs(out[2]) + sunk[0] + 0.5 * sunk[1] + sunk[2] };
}
// (fifty people still beat against each other, so no two takes are equally in tune or equally full: the best is kept)
const stems = Array.from({ length: TAKES }, (_, n) => take(n)).reduce((a, b) => b.wrong < a.wrong ? b : a).seats;

// ---- the balance of the four, then the squash of all of them together, as a desk and a tape would have it
const LEVEL = { strings: 0, brass: 0, floor: 9, air: 5 }, BRIGHT = { strings: 6, brass: 5, floor: 0, air: 0 }; // (and the desk's treble, added from 3.4 kHz up)
const CHEST = { strings: 0.2, brass: 0.2, floor: 0, air: 0 };                    // (and what it adds from 250 to 900 Hz)
const BUS = 0.32, DRIVE = 1.25;
const mix = i => { let l = 0, r = 0; for (const s of STEMS) { l += stems[s][0][i]; r += stems[s][1][i]; } return Math.max(Math.abs(l), Math.abs(r)); };
for (const s of STEMS) for (const side of stems[s]) {
  // (forwards and then backwards, so that it adds to what is there and takes nothing from it)
  const treble = lowpass(lowpass(side, 3400).reverse(), 3400).reverse().map((v, i) => side[i] - v), chest = lowpass(side, 900), below = lowpass(side, 250);
  for (let i = 0; i < FRAMES; ++i) side[i] = gain(LEVEL[s]) * (side[i] + BRIGHT[s] * treble[i] + CHEST[s] * (chest[i] - below[i]));
}
let follow = 0; const quick = 1 - Math.exp(-1 / (0.0015 * SR)), slow = 1 - Math.exp(-1 / (0.16 * SR));
let peak = 0; for (let i = 0; i < FRAMES; ++i) peak = Math.max(peak, mix(i));
for (let i = 0; i < FRAMES; ++i) {
  const v = mix(i) / peak;
  follow += (v > follow ? quick : slow) * (v - follow);
  const t = i / SR, squash = (Math.max(follow, 0.02) / BUS) ** -0.38;
  const end = Math.min(1, (SECS - t) / 0.22) ** 1.5;                                      // (the hall, cut off early)
  for (const s of STEMS) for (const side of stems[s]) side[i] = Math.tanh(1.5 * side[i] / peak * squash * DRIVE) / 1.5 * end;
}
for (const s of STEMS) { // each fills the record's eight bits; how loud it is among the four is written beside it
  let top = 0;
  if (SIDES[s] === 1) stems[s] = [stems[s][0].map((v, i) => 0.7071 * (v + stems[s][1][i]))];
  for (const side of stems[s]) for (const v of side) top = Math.max(top, Math.abs(v));
  stems[s].top = top;
}

// ---- eight bits, their steps finer near silence (the telephone's curve, MU 255)
const MU = 255, press = v => Math.round(127 * Math.sign(v) * Math.log1p(MU * Math.abs(v)) / Math.log1p(MU));
const open = b => Math.sign(b) * (Math.expm1(Math.abs(b) / 127 * Math.log1p(MU))) / MU;
const bytes = Object.fromEntries(STEMS.map(s => [s, stems[s].map(side => Array.from(side, v => press(v / stems[s].top)))]));

const hear = process.argv.indexOf('--hear');
if (hear >= 0) {
  const solo = process.argv[hear + 2], n = FRAMES, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; ++i) for (let e = 0; e < 2; ++e) {
    let v = 0; for (const s of STEMS) if (!solo || solo === s) { const side = bytes[s]; v += open((side[e] || side[0])[i]) * stems[s].top * (side.length < 2 ? 0.7071 : 1); }
    b.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, 0.6 * v))), 44 + 4 * i + 2 * e);
  }
  writeFileSync(process.argv[hear + 1], b);
} else {
  const lines = a => { const rows = []; for (let i = 0; i < a.length; i += 40) rows.push(a.slice(i, i + 40).join(',')); return rows.join(',\n'); };
  const all = STEMS.flatMap(s => bytes[s].map((a, e) => `// ${s}${bytes[s].length > 1 ? (e ? ', right' : ', left') : ''}\n{ ${lines(a)} }`));
  writeFileSync(join(ROOT, 'src/stellate88/TuttiRecord.inc'), `// written by tools/wild/tutti.mjs: ${people} players and sections of our own models, on one note
constexpr int FRAMES = ${FRAMES}, RATE = ${SR}, TRACKS = ${all.length};
constexpr float TOP[4] = { ${STEMS.map(s => stems[s].top.toFixed(4) + 'f').join(', ')} }; // how loud strings, brass, floor and air are together
const signed char TAPE[TRACKS][FRAMES] = {
${all.join(',\n')}
};
`);
}
console.log(people, 'parts;', STEMS.map(s => `${s} ${stems[s].top.toFixed(2)}`).join(', '), `; ${(FRAMES * 6 / 1024).toFixed(0)} KB`);
process.exit(0);
