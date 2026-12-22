// The Drone Lab's sound (ui/drone-voices.js), played by the machine's own engine in node: it sounds, every feedback stays
// bounded at its most, nothing clicks when a value moves, STOP falls silent, and KEEP adds four valid tracks.
//   node tests/drone-lab.test.mjs [--wav]
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), ui = f => join(root, 'ui', f), require = createRequire(import.meta.url);
const ctx = vm.createContext({ console, setTimeout, clearTimeout, performance });
ctx.window = ctx;
for (const f of ['model.js', 'os/doc/ops.js', 'os/doc/names.js', 'os/doc/schema.js', 'os/doc/edits.js', 'drone-programs.js', 'drone-voices.js']) vm.runInContext(readFileSync(ui(f), 'utf8'), ctx, { filename: f });
const D = ctx.S88DroneVoices, M = ctx.S88, O = ctx.S88Ops, E = ctx.S88Edits, S = ctx.S88Schema;
const S88Engine = require(ui('s88engine.js')), wasmBinary = readFileSync(ui('s88engine.wasm')), SR = 48000, N = 128;

async function engine() {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(SR, N);
  const tw = readFileSync(ui('tables.wav')), tj = str(readFileSync(ui('tables.json'), 'utf8')), pt = m._malloc(tw.length);
  m.HEAPU8.set(tw, pt); m._s88_load_tables(tj, pt, tw.length); m._free(tj); m._free(pt);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
  const render = secs => {
    const n = Math.ceil(secs * SR / N), L = new Float32Array(n * N), R = new Float32Array(n * N);
    for (let k = 0; k < n; ++k) { m._s88_process(N); L.set(m.HEAPF32.subarray(m._s88_out_left() >> 2, (m._s88_out_left() >> 2) + N), k * N); R.set(m.HEAPF32.subarray(m._s88_out_right() >> 2, (m._s88_out_right() >> 2) + N), k * N); }
    return { L, R };
  };
  return { call, render, status: () => JSON.parse(m.UTF8ToString(m._s88_status(0))) };
}
const start = async s => { const e = await engine(), song = D.song(s); assert.equal(e.call('setSong', JSON.stringify(song)), true); s.voices.forEach((v, k) => e.call('noteOn', k, D.pitch(s, v).note, 100)); return e; };
const look = ({ L, R }) => { let peak = 0, sum = 0, dc = 0, bad = 0; for (const b of [L, R]) for (const x of b) { if (!Number.isFinite(x)) ++bad; peak = Math.max(peak, Math.abs(x)); sum += x * x; dc += x; } const n = 2 * L.length; return { peak, rms: Math.sqrt(sum / n), dc: dc / n, bad }; };
const db = x => 20 * Math.log10(Math.max(1e-9, x));

// one voice (or four) through the master alone, its limiter off: what the feedback itself does
const bare = async (o, all) => {
  const s = D.preset('cab55'); s.voices = s.voices.map((v, k) => D.voice({ ratio: [4, 11, 1, 16][k], mute: all || !k ? 0 : 1, ...o }));
  const song = D.song(s); song.groups[0].inserts = []; song.tracks.forEach(t => { t.out = 0; }); song.mix.limiter = 0; song.mix.consoleOn = 0;
  const e = await engine(); assert.equal(e.call('setSong', JSON.stringify(song)), true); s.voices.forEach((v, k) => e.call('noteOn', k, D.pitch(s, v).note, 100)); return { e, s };
};

test('the programs are the ones tools/drone compiles to', () => { execFileSync(process.execPath, [join(root, 'tools/make_drone_programs.mjs'), '--check']); });

test('six presets, four voices each: a valid song, heard, level, inside the limiter, no offset', async () => {
  assert.equal(D.PRESETS.length, 6);
  for (const p of D.PRESETS) {
    const s = D.preset(p.id); assert.equal(s.voices.length, 4); assert.equal(s.bands.length, 12); assert.deepEqual([...S.validate(D.song(s))], []);
    const e = await start(s); e.render(2); const a = look(e.render(6));
    console.log(`     ${p.name}: ${db(a.rms).toFixed(1)} dB rms, peak ${db(a.peak).toFixed(1)}, offset ${a.dc.toExponential(1)}`);
    assert.equal(a.bad, 0); assert.ok(db(a.rms) > -26 && db(a.rms) < -12, p.id + ' level ' + db(a.rms)); assert.ok(a.peak < 0.75, p.id + ' peak'); assert.ok(Math.abs(a.dc) < 1e-3, p.id + ' offset');
  }
});

test('every feedback at its most, and all together: bounded, finite, no offset, never silent', async () => {
  const most = { fbPitch: 100, fbDelay: 100, fbFilter: 100 }, cases = [[{}], [{ fbPitch: 100 }], [{ fbDelay: 100, tone: 100 }], [{ fbDelay: 100, tune: -24, tone: 0 }], [{ fbDelay: 100, tune: 24, tone: 100 }], [{ fbFilter: 100, cutoff: 0 }], [{ fbFilter: 100, cutoff: 100 }], [{ ...most, noise: 100, tone: 100, cutoff: 100, level: 100 }]];
  for (let m = 0; m < 4; ++m) cases.push([{ ...most, next: 100, nextMode: m, level: 100 }, true]);
  for (const [o, all] of cases) {
    const { e } = await bare(o, all), a = look(e.render(3)), b = look(e.render(6)), late = look(e.render(3));
    console.log(`     ${all ? 'all four ' : ''}${JSON.stringify(o)}: ${db(b.rms).toFixed(1)} dB rms, peak ${db(Math.max(a.peak, b.peak)).toFixed(1)}, offset ${b.dc.toExponential(1)}`);
    assert.equal(a.bad + b.bad + late.bad, 0); assert.ok(b.rms > 0.01, 'silent'); assert.ok(Math.max(a.peak, b.peak, late.peak) < (all ? 3 : 1), 'peak'); assert.ok(late.rms < b.rms * 1.6 + 0.02, 'it grows'); assert.ok(Math.abs(b.dc) < 2e-3, 'offset');
  }
});

test('the whole lab at its most stays under the limiter', async () => {
  const s = D.preset('west'); s.drive = s.space = 1; s.level = 100; s.bands = s.bands.map(() => 1);
  s.voices.forEach((v, k) => Object.assign(v, { level: 100, fbPitch: 100, fbDelay: 100, fbFilter: 100, next: 100, nextMode: k, move: 100, swell: 100, noise: 100, rate: 100 }));
  const e = await start(s), a = look(e.render(10)); assert.equal(a.bad, 0); assert.ok(a.peak <= 0.72, String(a.peak)); assert.ok(Math.abs(a.dc) < 2e-3);
});

// the sharpest corner in each 5 ms: a click stands above the sound on both sides of it
const corners = ({ L, R }) => { let m = 0; for (const b of [L, R]) for (let i = 3; i < b.length; ++i) m = Math.max(m, Math.abs(b[i] - 3 * b[i - 1] + 3 * b[i - 2] - b[i - 3])); return m; };
test('a value moved while it sounds does not click', async () => {
  const base = { cube: 'ANALOG CUBE', x: 0, y: 0, z: 0, move: 0, swell: 0 };
  for (const [name, a, b] of [['delay up', {}, { fbDelay: 100 }], ['delay down', { fbDelay: 100 }, { fbDelay: 0 }], ['filter up', {}, { fbFilter: 100 }], ['filter down', { fbFilter: 100 }, { fbFilter: 0 }], ['pitch up', {}, { fbPitch: 100 }], ['pitch down', { fbPitch: 100 }, { fbPitch: 0 }],
    ['tune', { fbDelay: 80, tune: -12 }, { tune: 12 }], ['cutoff', { fbFilter: 100, cutoff: 20 }, { cutoff: 90 }], ['level', {}, { level: 20 }], ['mute', {}, { mute: 1 }], ['fine', {}, { fine: 40 }]]) {
    const { e, s } = await bare({ ...base, ...a }); e.render(3); const was = D.allValues(s), before = corners(e.render(0.5));
    Object.assign(s.voices[0], b); assert.equal(e.call('setValues', D.changes(was, D.allValues(s)).filter(([p]) => p[0] === 'tracks')), true);
    const at = corners(e.render(0.4)); e.render(2); const after = corners(e.render(0.5));
    assert.ok(at < 2 * Math.max(before, after) + 0.002, `${name}: ${at} beside ${before} and ${after}`);
  }
});

test('the notes let go: silent in a few seconds, whatever was going round', async () => {
  const s = D.preset('tanpura'); s.voices.forEach(v => Object.assign(v, { fbPitch: 100, fbDelay: 100, fbFilter: 100, next: 100, nextMode: 2 }));
  const e = await start(s); e.render(3); e.call('allOffSoft'); e.render(6); assert.ok(look(e.render(1)).peak < 1e-4);
});

test('KEEP: four tracks and a bus in one edit, which undoes; a full song is left alone; a new song plays', async () => {
  const s = D.preset('west'), song = M.initSong(3); song.name = 'MINE'; const before = JSON.stringify(song), k = D.keep(s, song, O, E);
  for (const op of k.ops) assert.deepEqual([...S.checkOp(song, op)], []);
  const next = O.applyAll(song, k.ops); assert.equal(JSON.stringify(song), before); assert.deepEqual([...S.validate(next)], []);
  assert.equal(next.tracks.length, 7); assert.equal(next.groups.length, 1); assert.deepEqual([...next.tracks.slice(3).map(t => t.patch.n9Input[0][0])], [6, 3, 4, 5]); assert.equal(next.tracks[3].inserts[0].prog, 0);
  assert.equal(JSON.stringify(O.applyAll(next, O.invertAll(song, k.ops))), before);
  assert.ok(D.keep(s, M.initSong(8), O, E).full);
  for (const g of [next, D.newSong(s, E)]) { const e = await engine(); assert.deepEqual([...S.validate(g)], []); assert.equal(e.call('setSong', JSON.stringify(g)), true); e.call('transport', { mode: 'PATTERN' }); e.call('play'); e.render(2); const a = look(e.render(3)); assert.ok(a.rms > 0.02, 'the kept drone plays'); e.call('stop'); e.render(6); assert.ok(look(e.render(1)).peak < 1e-3, 'and stops'); }
});

test('the pictures: beats between voices, partials and their notes', () => {
  assert.ok(Math.abs(D.beats(100, 150.5).hz - 1) < 1e-9); assert.equal(D.beats(100, 191), null);
  const db0 = new Float32Array(4096).fill(-120); db0[100] = -20; db0[99] = db0[101] = -26; db0[300] = -40; db0[299] = -44; db0[301] = -50;
  const p = D.partials(db0, 4.4, 5); assert.equal(p.length, 2); assert.ok(Math.abs(p[0].hz - 440) < 0.1); assert.ok(p[1].hz < 1320); assert.deepEqual({ ...D.noteName(440) }, { name: 'A4', cents: 0 });
});

if (process.argv.includes('--wav')) { // build/listen/drone-lab.wav: the six presets, six seconds each, then WEST COAST's feedback opened to its most
  const parts = [], fade = ({ L, R }) => { const n = SR * 0.3; for (const b of [L, R]) for (let i = 0; i < n; ++i) { b[i] *= i / n; b[b.length - 1 - i] *= i / n; } parts.push([L, R]); };
  for (const p of D.PRESETS) { const e = await start(D.preset(p.id)); e.render(1); fade(e.render(6)); }
  const s = D.preset('west'), e = await start(s), L = [], R = []; e.render(1);
  for (let i = 0; i <= 200; ++i) { const was = D.allValues(s); s.voices.forEach(v => { v.fbDelay = v.fbFilter = i / 2; v.next = i / 2; }); e.call('setValues', D.changes(was, D.allValues(s))); const b = e.render(0.05); L.push(...b.L); R.push(...b.R); }
  fade({ L: Float32Array.from(L), R: Float32Array.from(R) });
  const n = parts.reduce((a, [l]) => a + l.length, 0), out = Buffer.alloc(44 + n * 4); out.write('RIFF', 0); out.writeUInt32LE(36 + n * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(n * 4, 40);
  let o = 44; for (const [l, r] of parts) for (let i = 0; i < l.length; ++i) { out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l[i])) * 32767), o); out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r[i])) * 32767), o + 2); o += 4; }
  mkdirSync(join(root, 'build/listen'), { recursive: true }); writeFileSync(join(root, 'build/listen/drone-lab.wav'), out); console.log('build/listen/drone-lab.wav', (n / SR).toFixed(0) + ' s');
}
