// The Fourth Hand (docs/FOURTH-HAND.md) in the machine's own engine, as a song plays it: the three starts are heard and near one
// loudness, each part of the movement makes the difference it is there for, the page is told what happened, and a song that
// starts in the middle plays what one from the top does there. (The movement alone: tests/s88fourth.cpp.)
//   node tests/fourth-hand.test.mjs          WAV=1 writes them to build/watch
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), ui = f => join(root, 'ui', f), require = createRequire(import.meta.url);
const ctx = vm.createContext({ console, setTimeout, clearTimeout, performance, S88L10n: require(ui('lib/l10n/index.js')) });
ctx.window = ctx;
for (const f of ['model.js', 'os/doc/ops.js', 'os/doc/names.js', 'os/music/automata.js', 'os/doc/sub-life.js', 'os/doc/sub-types.js', 'os/doc/schema.js', 'os/doc/edits.js',
  'os/core/rack-tracks.js', 'os/core/hosts.js', 'os/core/lab-store.js', 'os/core/lab-fourth.js', 'os/core/host-studios.js'])
  vm.runInContext(readFileSync(ui(f), 'utf8'), ctx, { filename: f });
const F = ctx.S88Fourth, H = ctx.S88Hosts, M = ctx.S88, O = ctx.S88Ops, E = ctx.S88Edits;
const S88Engine = require(ui('s88engine.js')), wasmBinary = readFileSync(ui('s88engine.wasm')), SR = 48000, N = 128;

async function engine(song) {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(SR, N);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
  const render = secs => {
    const n = Math.ceil(secs * SR / N), L = new Float32Array(n * N), R = new Float32Array(n * N), at = f => (f() >> 2);
    for (let k = 0; k < n; ++k) { m._s88_process(N); L.set(m.HEAPF32.subarray(at(m._s88_out_left), at(m._s88_out_left) + N), k * N); R.set(m.HEAPF32.subarray(at(m._s88_out_right), at(m._s88_out_right) + N), k * N); }
    return { L, R };
  };
  assert.equal(call('setSong', JSON.stringify(song)), true); call('transport', { mode: 'PATTERN' });
  return { call, render, status: () => JSON.parse(m.UTF8ToString(m._s88_status(0))) };
}
const level = ({ L, R }) => { let s = 0; for (let i = 0; i < L.length; ++i) s += L[i] ** 2 + R[i] ** 2; return 10 * Math.log10(s / (2 * L.length) + 1e-12); };
const peak = ({ L, R }) => [L, R].reduce((a, b) => b.reduce((x, y) => Math.max(x, Math.abs(y)), a), 0);
const changed = (id, more) => { const s = JSON.parse(JSON.stringify(F.start(id))); for (const k in more) Object.assign(s[k], more[k]); return F.read(s); };
const played = async (s, secs, bpm = 110) => { const g = F.song(s); g.bpm = bpm; const e = await engine(g); e.call('play'); return { ...e.render(secs), e }; };
function wav({ L, R }, name) {
  const b = Buffer.alloc(44 + L.length * 4), pcm = x => Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(L.length * 4, 40);
  for (let i = 0; i < L.length; ++i) { b.writeInt16LE(pcm(L[i]), 44 + i * 4); b.writeInt16LE(pcm(R[i]), 46 + i * 4); }
  mkdirSync(join(root, 'build/watch'), { recursive: true }); writeFileSync(join(root, 'build/watch', name + '.wav'), b);
}
const hits = (e, s, from, to) => { const l = e.call('fourthHits', F.spec(s), from, to), out = []; for (let i = 0; i < l.length; i += 7) out.push({ at: l[i], meant: l[i + 1], how: l[i + 2], wheel: l[i + 3], pin: l[i + 4], lane: l[i + 5], kind: l[i + 6] }); return out; };

// as loud as it is heard (BS.1770: weighted, and the quiet parts left out)
function loudness({ L, R }) {
  const pass = (b, a, x) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return Float64Array.from(x, v => { const y = b[0] * v + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; }); };
  const [l, r] = [L, R].map(v => pass([1, -2, 1], [-1.99004745483398, 0.99007225036621], pass([1.53512485958697, -2.69169618940638, 1.19839281085285], [-1.69065929318241, 0.73248077421585], v)));
  const n = SR * 0.4, all = [], db = v => -0.691 + 10 * Math.log10(v), mean = a => a.reduce((p, q) => p + q, 0) / a.length;
  for (let s = 0; s + n <= l.length; s += n / 4) { let e = 0; for (let i = s; i < s + n; ++i) e += l[i] ** 2 + r[i] ** 2; all.push(e / n); }
  const some = all.filter(v => db(v) > -70), floor = db(mean(some)) - 10; return db(mean(some.filter(v => db(v) > floor)));
}

test('the three starts are heard, near one loudness, inside the limiter', async () => {
  const at = [], heard = [];
  for (const p of F.START) {
    const { e, ...x } = await played(F.start(p.id), 18); at.push(level(x)); heard.push(loudness(x)); console.log(`     ${p.name}: ${heard.at(-1).toFixed(1)} LUFS, ${level(x).toFixed(1)} dB, peak ${(20 * Math.log10(peak(x))).toFixed(1)}`);
    assert.ok(peak(x) < 0.92 && level(x) > -30, p.id); const n = e.status().fourth[0]; assert.equal(n.on, 1); assert.equal(n.ring.length, 50); assert.ok(n.frames.length >= 4 && n.events.length >= 7); assert.ok(n.frames.every(Number.isFinite));
    if (process.env.WAV) wav(x, 'fourth-' + p.id);
  }
  for (const l of [heard, at]) assert.ok(Math.max(...l) - Math.min(...l) < 1, 'within 1 dB: ' + l);
});
test('the comb gives: held in a clamp, notes that were missing come back', async () => {
  for (const id of ['tune', 'three']) {
    const s = F.start(id), c = changed(id, { comb: { held: 1 } }), e = await engine(F.song(s)), free = hits(e, s, 0, 64), held = hits(e, c, 0, 64), n = (l, k) => l.filter(x => x.kind === k).length;
    console.log(`     ${id}: ${n(free, 3)} of ${n(free, 2) + n(free, 3)} notes miss in four bars; clamped, ${n(held, 3)}`); assert.ok(n(free, 3) >= 4); assert.equal(n(held, 3), 0); assert.equal(n(held, 2), n(free, 2) + n(free, 3));
    const { e: _e, ...x } = await played(c, 18); if (process.env.WAV) wav(x, 'fourth-' + id + '-clamped');
  }
});
test('the drive and the hammer\'s spring are heard', async () => {
  const s = F.start('three'), d = changed('three', { drive: { direct: 1 } }), e = await engine(F.song(s)), a = hits(e, s, 15.5, 31.5), b = hits(e, d, 15.5, 31.5).filter(x => x.kind === 2);
  const moved = a.filter(x => x.kind === 2).map(x => { const y = b.find(q => q.wheel === x.wheel && q.pin === x.pin); return y ? Math.abs(y.at - x.at) * 15000 / 110 : 0; }); console.log(`     direct drive moves an attack by up to ${Math.max(...moved).toFixed(1)} ms at 110`); assert.ok(Math.max(...moved) > 20);
  const loose = changed('beat', { hammer: { spring: 0 } }), x = await played(F.start('beat'), 9), y = await played(loose, 9), z = await played(changed('beat', { drive: { direct: 1 } }), 9);
  console.log(`     with no spring in the hammer the beat is ${(level(x) - level(y)).toFixed(1)} dB softer`); assert.ok(level(x) - level(y) > 4); if (process.env.WAV) { wav(y, 'fourth-beat-no-spring'); wav(z, 'fourth-beat-direct'); }
});
test('as a track of a song: it turns with the song, loses nothing where its crank is held again, and stops with it', async () => {
  const s = F.start('tune'), g = M.initSong(1), kept = F.keep(s, g, O, E); g.tracks[0].level = 0; const song = H.expand(O.applyAll(g, kept.ops)); song.bpm = 120;
  const e = await engine(song); e.call('play'); const x = e.render(8); assert.ok(level(x) > -45, 'it sounds ' + level(x)); const now = e.status().fourth.find(Boolean); assert.ok(Math.abs(now.pos - 64) < 0.2, 'the engine\'s own place ' + now.pos);
  // the crank is one bar long, held again each bar: nothing is lost at the join
  const lone = await played(s, 8, 120); const bar = i => { const a = { L: x.L.subarray(i * 96000, i * 96000 + 96000), R: x.R.subarray(i * 96000, i * 96000 + 96000) }; return level(a) - level({ L: lone.L.subarray(i * 96000, i * 96000 + 96000), R: lone.R.subarray(i * 96000, i * 96000 + 96000) }); };
  const gaps = [0, 1, 2, 3].map(bar); assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.6, 'bars ' + gaps); e.call('stop'); e.render(9); assert.ok(level(e.render(1)) < -75, 'silent when stopped');
});
test('a setting turned as it plays makes no click', async () => {
  const g = F.song(changed('tune', { })), e = await engine(g); e.call('play'); e.render(2); let most = 0, was = 0;
  const quiet = F.read({ ...F.start('tune'), wheels: [{ teeth: 32, pins: [] }, { teeth: 16, pins: [] }] }); e.call('setValues', F.told(quiet)); e.render(0.3);
  for (let i = 0; i < 40; ++i) { e.call('setValues', F.told(F.read({ ...quiet, felt: i, board: 100 - i, level: 80 - i, comb: { stiff: 1 + i / 4 } }))); const { L } = e.render(0.03); for (const v of L) { most = Math.max(most, Math.abs(v - was)); was = v; } }
  assert.ok(most < 0.05, 'the largest step ' + most);
});
test('a key plucks a tongue and the machine goes on', async () => {
  const e = await engine(F.song(F.start('tune'))); e.call('play'); e.render(1); e.call('noteOn', 0, 64, 100); e.render(0.3); assert.equal(e.status().fourth[0].on, 1); e.call('noteOff', 0, 64, 64); e.render(0.6); assert.equal(e.status().fourth[0].on, 1, 'and when the key is let go');
});
test('the block that starts it, with every pin there can be, is made in time', async () => {
  const wheels = [0, 1].map(() => ({ teeth: 5, pins: Array.from({ length: 48 }, (_, i) => ({ turn: i / 48, high: 0.4, ...(i % 9 ? { tongue: i % 25 } : { drum: 1 }) })) })), s = F.read({ wheels, drive: { fly: 100 } }), e = await engine(F.song(s));
  const block = f => { let best = 1e9; for (let k = 0; k < 15; ++k) { f(); const t = performance.now(); e.render(N / SR); best = Math.min(best, performance.now() - t); } return best; }; // (the quickest: other work may be running)
  e.call('play'); e.render(1); const plain = block(() => {}), start = block(() => { e.call('stop'); e.render(0.05); e.call('play'); });
  console.log(`     a block of ${(N / SR * 1000).toFixed(2)} ms takes ${plain.toFixed(2)} ms, the one that starts ${start.toFixed(2)}`); assert.ok(start < N / SR * 1000);
});
