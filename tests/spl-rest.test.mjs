// Effects written in SPL rest in silence (docs/machine/microcode.md 49.13).
//   1. Which may, worked out from the program: a tremolo, not an oscillator, not a noise.
//   2. Asleep or never asleep, the same sound: two engines side by side, one that may not rest (restOn 0).
//   3. What still sounds keeps it awake, and so does a KEY that could be heard.
// S88_ENGINE_DIR=build for a local WebAssembly build.
import S88L10n from '../ui/lib/l10n/index.js';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve, sep } from 'node:path';
import vm from 'node:vm';

const root = resolve(new URL('..', import.meta.url).pathname), base = resolve(process.env.S88_ENGINE_DIR || join(root, 'ui'), 's88engine');
const page = vm.createContext({ S88L10n, console });
page.window = page;
for (const mod of ['micro', 'micro-frame', 'micro-pix', 'micro-note', 'spl', 'spl-mangle', 'spl-game', 'spl-bands', 'spl-effect'])
  vm.runInContext(readFileSync(join(root, 'ui/os/core', mod + '.js'), 'utf8'), page);
const plain = x => JSON.parse(JSON.stringify(x));
const spl = text => { const r = page.S88Effect.from(text); assert(r && r.prog, r && r.error); return plain(r.prog); };
const small = body => spl('effect SMALL\n  about "A test."\n  knob AMOUNT = 50\n' + body + '\nend\n');
const files = join(root, 'ui/spl/effects');
const factory = name => {
  const text = readFileSync(join(files, readdirSync(files, { recursive: true }).find(f => f.endsWith(sep + name + '.spl') || f === name + '.spl')), 'utf8');
  if (!name.startsWith('patch-')) return spl(text);
  page.text = text;
  return plain(vm.runInContext(`(() => { const a = S88Pix.literalArgs(S88Spl.parse(text).prog.find(x => x.id === 'design.dsp').args); return S88Micro.compile(S88Micro.patch(a), a.name).prog; })()`, page));
};

const make = createRequire(import.meta.url)(base + '.js'), wasmBinary = readFileSync(base + '.wasm'), BLOCK = 128;
async function engine(rest) {
  const m = await make({ wasmBinary });
  m._s88_init(48000, BLOCK);
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } };
  call('restOn', rest);
  return { call, block() { m._s88_process(BLOCK); return [m._s88_out_left(), m._s88_out_right()].map(p => m.HEAPF32.slice(p >> 2, (p >> 2) + BLOCK)); } };
}

// ---------------------------------------------------------------- 1. the rule
{
  const e = await engine(1), ask = p => e.call('microRest', p);
  const may = (what, p, want) => { const r = ask(p); assert(r && r.ok, `${what}: the engine is older than this test: sh wasm/build.sh`); assert.equal(r.can, want, `${what}: ${r.why}`); return r; };
  assert.equal(may('a gain', small('  left = left * AMOUNT\n  right = right * AMOUNT'), true).runs, false);
  assert.equal(may('an LFO on the level', small('  let turn = phaseStep(3 / sr)\n  let g = 1 + sinTurns(turn) * AMOUNT\n  left = left * g\n  right = right * g'), true).runs, true);
  assert.match(may('an oscillator', small('  let turn = phaseStep(100 / sr)\n  left = left + sinTurns(turn) * AMOUNT'), false).why, /OSCILLATOR/);
  assert.match(may('a noise', small('  let n = noise(7)\n  left = left + n * AMOUNT'), false).why, /NOISE/);
  assert.equal(may('a noise that follows the sound', small('  let n = noise(7)\n  left = left * (1 + n * AMOUNT)'), true).runs, true);
  assert.equal(may('a bias taken out again', factory('drive'), true).settles, true);
  // (a phase added up by hand, that turns nothing but the sound; and one that is heard)
  may('a counted phase', small('  state turn = 0\n  turn = turn + 3 / sr\n  turn = turn - floor(turn)\n  left = left * sinTurns(turn)'), true);
  for (const name of ['tape', 'vinyl', 'vhs', 'lo-fi']) assert.match(may(name, factory(name), false).why, /NOISE/);
}

// ---------------------------------------------------------------- 2. the same sound
const voice = { mode: 0, patch: { ops: [{ type: 'OSC', level: 60 }] } };
const fifty = Array(16).fill(50);
async function both(tracks, micro, score, seconds) { // (its largest difference, when it slept, and the blocks it slept)
  const pair = [await engine(1), await engine(0)], song = JSON.stringify({ v: 4, bpm: 120, micro, tracks });
  for (const e of pair) { e.call('setSong', song); e.call('play'); }
  let far = 0, loud = 0;
  const slept = [], blocks = Math.round(seconds * 375), last = tracks.length - 1;
  for (let i = 0; i < blocks; ++i) {
    for (const [at, ...cmd] of score) if (Math.round(at * 375) === i) for (const e of pair) e.call(...cmd);
    const [a, b] = pair.map(e => e.block());
    for (let c = 0; c < 2; ++c) for (let j = 0; j < BLOCK; ++j) { far = Math.max(far, Math.abs(a[c][j] - b[c][j])); assert(a[c][j] === a[c][j]); loud = Math.max(loud, Math.abs(b[c][j])); }
    if (i % 25 === 0 && pair[0].call('restingNow', last).length) slept.push(i / 375);
    if (i % 25 === 0) assert.deepEqual(pair[1].call('restingNow', last), []);
  }
  assert(loud > 0.01, 'something is heard');
  return { far, slept };
}
const track = (p = fifty) => ({ ...voice, inserts: [{ type: 'USER', prog: 0, on: 1, mix: 100, p }] });
const twice = [[0.01, 'noteOn', 0, 57, 100], [0.3, 'noteOff', 0, 57], [2.51, 'noteOn', 0, 60, 100]];
for (const name of ['tremolo', 'flanger', 'compressor', 'drive', 'one-cell', 'line-enhancer', 'patch-spectral-blur', 'patch-whisper-robot']) {
  const r = await both([track()], [factory(name)], twice, 3);
  assert(r.slept.some(t => t > 1 && t < 2.5), `${name} rests between the notes`);
  assert(!r.slept.some(t => t > 2.55), `${name} wakes for the second`);
  assert(r.far < 1e-7, `${name}: asleep or never asleep, the same (${r.far})`);
}
{ // a knob moved while it sleeps
  const micro = [factory('compressor'), factory('drive')], at = p => JSON.stringify({ v: 4, bpm: 120, micro, tracks: [{ ...voice, inserts: [0, 1].map(prog => ({ type: 'USER', prog, on: 1, mix: 100, p })) }] });
  const moved = [...twice.slice(0, 2), [1.8, 'setSong', at(fifty.map(x => x + 30))], twice[2]];
  const r = await both(JSON.parse(at(fifty)).tracks, micro, moved, 3);
  assert(r.slept.length && r.far < 1e-7, `a knob moved in its sleep (${r.far})`);
}

// ---------------------------------------------------------------- 3. what keeps it awake
{
  const ringing = await both([track()], [factory('echo')], twice.slice(0, 2), 3);
  assert.deepEqual(ringing.slept, [], 'an echo still turning');
  assert.equal(ringing.far, 0);
  // the KEY added to what is heard: silent itself, it plays when its KEY does
  const side = small('  left = left + inputB * AMOUNT\n  right = right + inputB * AMOUNT');
  const keyed = { ...voice, inserts: [{ type: 'USER', prog: 0, on: 1, mix: 100, p: fifty, key: 0 }] };
  const r = await both([{ ...voice, inserts: [] }, keyed], [side], twice, 3);
  assert(r.slept.some(t => t > 1 && t < 2.5) && !r.slept.some(t => t < 0.2 || t > 2.55), 'asleep while its KEY is silent');
  assert(r.far < 1e-7, `the KEY wakes it (${r.far})`);
}
console.log('spl-rest: the rule, eight effects asleep and awake, a knob, an echo, a KEY');
