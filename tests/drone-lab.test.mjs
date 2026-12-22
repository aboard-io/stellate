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
  s.voices.forEach((v, k) => Object.assign(v, { level: 100, fbPitch: 100, fbDelay: 100, fbFilter: 100, next: 100, nextMode: k, noise: 100, lfo: [['X', 'Y', 'FBD', 'PITCH'], ['Z', 'FBF', 'CUT', 'R1'], ['FBP', 'TUNE', 'TONE', 'D2'], ['LEVEL', 'PAN', 'R3', 'D1']].map((to, i) => D.lfo({ rate: [20, 60, 90, 127][(i + k) % 4], shape: [0, 4, 7, 6][i], to: to.map(dst => ({ dst, amt: 100 })) })) }));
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

// ---------------------------------------------------------------- the LFOs
const lfos = (...l) => [0, 1, 2, 3].map(i => D.lfo(l[i])), go = (dst, amt = 100) => ({ dst, amt });
const built = JSON.stringify((await engine()).status()).includes('"lfoNow"'); // (a wasm from before the slow rates and the phases: those two tests wait for wasm/build.sh)

test('every place an LFO can go is the engine\'s, and is heard', async () => {
  const v0 = { fbPitch: 40, fbDelay: 50, fbFilter: 50, ins: [{ type: 'PHASER' }, { type: 'ENSEMBLE' }] }, ids = D.places(D.voice(v0), 0).map(([id]) => id), dests = new Set(M.DESTS.map(d => d.id));
  const play = async lfo => { const { e } = await bare({ ...v0, lfo }); return e.render(1.5); };
  const other = { rate: 70, to: [go('Y', 60)] }, still = await play(lfos({ rate: 60 }, other, other, other));
  for (const id of ids) {
    assert.ok(dests.has(D.place(id).dst), id); const a = await play(lfos({ rate: 60, to: [go(id)] }, other, other, other)); let d = 0, n = 0;
    for (let i = 0; i < a.L.length; ++i) { d += (a.L[i] - still.L[i]) ** 2; n += still.L[i] ** 2; } assert.ok(d > n * 1e-6, id + ' does nothing: ' + d / n);
  }
});

test('LFOs at full depth on every feedback: bounded at every speed and shape, one voice and four', async () => {
  const most = { fbPitch: 100, fbDelay: 100, fbFilter: 100, level: 100 }, worst = [];
  const cases = []; for (const rate of [20, 60, 90, 127]) for (const shape of [0, 4, 6]) cases.push([rate, shape, false, 0]); for (let m = 0; m < 4; ++m) cases.push([75, 0, true, m], [127, 4, true, m]);
  for (const [rate, shape, all, nextMode] of cases) {
    const one = { rate, shape }, lfo = lfos({ ...one, to: [go('FBP'), go('TUNE'), go('R2')] }, { ...one, rate: rate * 0.9, to: [go('FBD'), go('TONE'), go('R3')] }, { ...one, rate: rate * 0.8, to: [go('FBF'), go('CUT'), go('D1')] }, { ...one, rate: rate * 0.7, to: [go('PITCH'), go('LEVEL'), go('X'), go('PAN')] });
    const { e } = await bare({ ...most, next: all ? 100 : 0, nextMode, lfo }, all), a = look(e.render(3)), b = look(e.render(5)), p = Math.max(a.peak, b.peak);
    worst.push([p, Math.abs(b.dc), `${all ? 'four, ' + D.NEXT_MODES[nextMode][0] : 'one'}, ${D.lfoTime({ rate })}, ${M.LFO_SHAPES[shape]}`]);
    assert.equal(a.bad + b.bad, 0); assert.ok(p < (all ? 3 : 1), 'peak ' + p); assert.ok(Math.abs(b.dc) < 5e-3, 'offset ' + b.dc); assert.ok(b.rms < a.rms * 2 + 0.02, 'it grows'); assert.ok(b.rms > 0.002, 'silent');
  }
  for (const all of ['one', 'four']) { const w = worst.filter(x => x[2].startsWith(all)).sort((x, y) => y[0] - x[0])[0]; console.log(`     the loudest of ${all}: peak ${db(w[0]).toFixed(1)} dB (${w[2]}); most offset ${Math.max(...worst.filter(x => x[2].startsWith(all)).map(x => x[1])).toExponential(1)}`); }
});

test('voices thrown together at random, everything routed: finite and under the limiter', async () => {
  let seed = 7; const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647, pick = a => a[Math.floor(r() * a.length)], h = () => r() * 100;
  for (let n = 0; n < 16; ++n) {
    const s = D.preset('cab55'); Object.assign(s, { drive: r(), space: r(), level: 100, spread: h() });
    s.voices = [0, 1, 2, 3].map(() => { const v = D.voice({ ratio: Math.floor(r() * 26), cube: pick(D.CUBES), x: h(), y: h(), z: h(), noise: h(), level: 100, fbPitch: h(), fbDelay: h(), fbFilter: h(), next: h(), nextMode: Math.floor(r() * 4), tune: r() * 48 - 24, tone: h(), cutoff: h(), ins: [{ type: pick(['PHASER', 'ENSEMBLE', 'MULTIMODE', 'OFF']) }] });
      v.lfo = [0, 1, 2, 3].map(k => D.lfo({ shape: pick([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13]), rate: r() * 175 - 48, div: r() < 0.2 ? 1 + Math.floor(r() * 20) : 0, phase: r() * 360, to: [0, 1, 2, 3].map(() => go(pick(D.places(v, k))[0], r() * 200 - 100)) })); return v; });
    assert.deepEqual([...S.validate(D.song(s))], []); const e = await start(s), a = look(e.render(3)); assert.equal(a.bad, 0, 'case ' + n); assert.ok(a.peak <= 0.75, 'case ' + n + ' ' + a.peak); assert.ok(Math.abs(a.dc) < 5e-3, 'case ' + n + ' offset ' + a.dc);
  }
});

test('LEVEL swings under the voice\'s own level, and a slow LFO or a changed one does not click', async () => {
  const v = { cube: 'ANALOG CUBE', x: 0, y: 0, z: 0 }, plain = await bare({ ...v }), top = look(plain.e.render(4)).peak, sw = await bare({ ...v, lfo: lfos({ rate: 75, to: [go('LEVEL')] }) }), a = look(sw.e.render(4)); assert.ok(a.peak < top * 1.1, a.peak + ' over ' + top); assert.ok(a.peak > top * 0.8);
  plain.e.render(1); const quiet = corners(plain.e.render(1));
  for (const id of ['LEVEL', 'PAN', 'PITCH', 'X', 'FBD', 'FBF']) { const { e, s } = await bare({ ...v, fbDelay: 50, fbFilter: 50, lfo: lfos({ rate: 40, to: [go(id, 60)] }) }); e.render(3); const c = corners(e.render(3)); assert.ok(c < 3 * quiet + 0.004, `${id} at 5 s: ${c} beside ${quiet}`);
    const was = D.allValues(s); s.voices[0].lfo[0].to[0].amt = 0; e.call('setValues', D.changes(was, D.allValues(s))); const d = corners(e.render(0.4)); assert.ok(d < 3 * quiet + 0.01, `${id} let go: ${d} beside ${quiet}`); }
});

test('the slowest cycles, and the four voices held apart in phase', { skip: !built && 'the wasm is older than the LFOs\' phase: sh wasm/build.sh' }, async () => {
  const s = D.preset('cab55'); s.spread = 90; s.voices.forEach(v => { v.lfo = lfos({ rate: -48, to: [go('X')] }, { rate: 0, phase: 180, to: [go('Y')] }, { div: 20, to: [go('Z')] }, { shape: 7, rate: 40, to: [go('PAN')] }); });
  const e = await start(s), one = e.render(1) && e.status().lfoNow, two = e.render(10) && e.status().lfoNow, gone = (k, i) => ((two[k][i][0] - one[k][i][0]) + 1) % 1;
  assert.ok(Math.abs(gone(0, 0) - 10 / D.lfoSecs({ rate: -48 })) < 2e-3, String(gone(0, 0))); assert.ok(Math.abs(gone(0, 1) - 0.2) < 5e-3); assert.ok(Math.abs(gone(0, 2) - 10 / 64) < 5e-3, String(gone(0, 2)));
  for (let k = 0; k < 4; ++k) { assert.ok(Math.abs((two[k][0][0] - two[0][0][0] + 1) % 1 - k / 4) < 2e-3); assert.ok(Math.abs(two[k][1][1] - Math.sin(2 * Math.PI * two[k][1][0])) < 1e-2); }
  assert.ok(new Set(two.map(x => x[3][1].toFixed(3))).size === 4, 'each voice its own drift');
  const t = D.preset('tanpura'); t.spread = 30; const f = await start(t), was = D.allValues(t); f.render(7); D.copyLfo(t, 1, 0, f.status().lfoNow); f.call('setValues', D.changes(was, D.allValues(t))); f.render(1); // (COPY TO ALL: in step from there on)
  const now = f.status().lfoNow; for (let k = 0; k < 4; ++k) assert.ok(Math.abs(((now[k][0][0] - now[1][0][0] - (k - 1) / 12 + 2.5) % 1) - 0.5) < 5e-3, 'voice ' + (k + 1) + ' out of step');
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
  assert.ok(D.keep(s, M.initSong(M.MAX_TRACKS), O, E).full);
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
