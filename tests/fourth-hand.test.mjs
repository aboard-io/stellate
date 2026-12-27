// The Fourth Hand (docs/FOURTH-HAND.md) in the machine's own engine, as a song plays it: every start is heard and near one
// loudness, each part of the movement makes the difference it is there for, the page is told what happened, and a song that
// starts in the middle plays what one from the top does there. (The movement alone: tests/s88fourth.cpp.)
//   node tests/fourth-hand.test.mjs          WAV=1 writes them to build/watch
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), ui = f => join(root, 'ui', f), require = createRequire(import.meta.url);
const ctx = vm.createContext({ console, setTimeout, clearTimeout, performance, S88L10n: require(ui('lib/l10n/index.js')) });
ctx.window = ctx;
for (const f of ['model.js', 'os/doc/ops.js', 'os/doc/names.js', 'os/music/automata.js', 'os/doc/sub-life.js', 'os/doc/sub-types.js', 'os/doc/schema.js', 'os/doc/edits.js',
  'os/core/rack-tracks.js', 'os/core/hosts.js', 'os/core/lab-store.js', 'os/core/fourth-plate.js', 'os/core/fourth-starts.js', 'os/core/lab-fourth.js', 'os/core/host-studios.js'])
  vm.runInContext(readFileSync(ui(f), 'utf8'), ctx, { filename: f });
const F = ctx.S88Fourth, H = ctx.S88Hosts, M = ctx.S88, O = ctx.S88Ops, E = ctx.S88Edits;
const dir = process.env.S88_ENGINE_DIR ? resolve(root, process.env.S88_ENGINE_DIR) : ui(''), S88Engine = require(join(dir, 's88engine.js')), wasmBinary = readFileSync(join(dir, 's88engine.wasm')), SR = 48000, N = 128;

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

const plays = F.START.filter(p => p.id !== 'empty');
test('every start is heard, near one loudness, inside the limiter; an empty plate is silent', async () => {
  const heard = [];
  for (const p of plays) {
    const { e, ...x } = await played(F.start(p.id), 18); heard.push(loudness(x)); console.log(`     ${p.id}: ${heard.at(-1).toFixed(1)} LUFS, ${level(x).toFixed(1)} dB, peak ${(20 * Math.log10(peak(x))).toFixed(1)}`);
    assert.ok(peak(x) < 0.95 && level(x) > -32, p.id); const n = e.status().fourth[0], P = F.plate(F.start(p.id)); assert.ok(n.on); assert.equal(n.load.length, P.arbors.length); assert.ok(n.frames.length >= 2 * P.arbors.length && n.events.length >= 7); assert.ok(n.frames.every(Number.isFinite)); assert.ok(!n.stalled);
    if (process.env.WAV) wav(x, 'fourth-' + p.id);
  }
  assert.ok(Math.max(...heard) - Math.min(...heard) < 1.5, 'within 1.5 dB: ' + heard);
  const { e, ...x } = await played(F.start('empty'), 2); assert.ok(level(x) < -100);
});
test('where the page draws an arbor is where the engine has it', async () => {
  for (const p of plays) {
    const s = F.start(p.id), P = F.plate(s), e = await engine(F.song(s)); let most = 0;
    e.call('play'); for (let k = 0; k < 40; ++k) { e.render(0.21); const n = e.status().fourth[0], w = P.arbors.length, at = n.from; for (let i = 0; i < w; ++i) { if (P.arbors[i].way || !P.arbors[i].even) continue; const want = ctx.S88FourthPlate.turns(P, at)[i], is = n.frames[i] / 65536, d = is - want; most = Math.max(most, Math.abs(d - Math.round(d)) * 16); } }
    console.log(`     ${p.id}: off an even turn by ${most.toFixed(2)} of a tooth of sixteen at most`); assert.ok(most < 0.9, p.id + ' ' + most);
  }
});
test('the comb gives: held in a clamp, notes that were missing come back', async () => {
  const s = JSON.parse(JSON.stringify(F.start('empty'))); s.comb.stiff = 0.8; s.parts = [F.part('box', 2, { teeth: 16, by: 1, at: 20, len: 16, notes: [0, 4, 8, 12].flatMap(k => [{ s: k, n: 48, l: 4, v: 127 }, { s: k, n: 72, l: 1, v: 22 }, { s: k + 2, n: 76, l: 1, v: 40 }]) })];
  const c = JSON.parse(JSON.stringify(s)); c.comb.held = 1; const e = await engine(F.song(s)), free = hits(e, s, 0, 64), held = hits(e, c, 0, 64), n = (l, k) => l.filter(x => x.kind === k).length;
  console.log(`     ${n(free, 3)} of ${n(free, 2) + n(free, 3)} notes miss in four bars; clamped, ${n(held, 3)}`); assert.ok(n(free, 3) >= 4); assert.equal(n(held, 3), 0); assert.equal(n(held, 2), n(free, 2) + n(free, 3));
});
test('locked to the chord, what sounds is in the chord that the song has there', async () => {
  // (C minor for a bar, then F minor; the pin is a D, which is in neither)
  const s = JSON.parse(JSON.stringify(F.start('empty'))); s.lock = 'CHORD'; s.felt = 40; s.parts = [F.part('box', 2, { teeth: 16, by: 1, at: 20, len: 16, notes: [{ s: 4, n: 62, l: 2, v: 110 }] })];
  const g = M.initSong(1); g.progs[0].chords = ['i', 'iv'].map(deg => ({ deg, q: 'MIN', beats: 4 }));
  const tone = (x, n) => { const w = 2 * Math.PI * 440 * 2 ** ((n - 69) / 12) / SR; let a = 0, b = 0; for (let i = 0; i < x.length; ++i) { a += x[i] * Math.cos(w * i); b += x[i] * Math.sin(w * i); } return Math.hypot(a, b) / x.length; };
  const best = v => { let k = 57; for (let n = 57; n < 70; ++n) if (tone(v, n) > tone(v, k)) k = n; return k; };
  const heard = async lock => { const song = F.song(F.read({ ...s, lock }), g); song.bpm = 120; const e = await engine(song); e.call('play'); const { L } = e.render(4); return [0, 1].map(b => best(L.subarray((b * 2 + 0.55) * SR, (b * 2 + 1.1) * SR))); };
  const got = { OFF: await heard('OFF'), SCALE: await heard('SCALE'), CHORD: await heard('CHORD') }; console.log('     ' + JSON.stringify(got));
  assert.deepEqual(got, { OFF: [62, 62], SCALE: [62, 62], CHORD: [63, 60] });
});
test('a part that plays a track is heard on that track, to the sample, and not in the machine', async () => {
  const s = JSON.parse(JSON.stringify(F.start('empty'))); s.parts = [F.part('box', 2, { teeth: 16, by: 1, at: 20, len: 16, notes: [{ s: 4, n: 60, l: 4, v: 110 }] }), F.part('hammer', 3, { teeth: 16, by: 2, at: 40, len: 16, notes: [{ s: 8, v: 100 }] })];
  const g = M.initSong(1); g.bpm = 120; g.tracks[0].patch = M.patch({ name: 'SAW', ops: [M.op({ type: 'OSC', level: 90, env: { a: 0, d: 100, s: 100, r: 50 } })] }); const sung = F.read(s); sung.parts[0].voice = 0; sung.parts[1].voice = 0; sung.parts[1].note = 72;
  const song = F.song(sung, g); song.bpm = 120; assert.equal(F.voices(sung, g).join(), '0'); assert.equal(F.seat(sung, g), 1);
  const e = await engine(song); e.call('play'); const { L } = e.render(2), first = L.findIndex(v => Math.abs(v) > 1e-4); console.log(`     first heard at ${(first / SR * 8).toFixed(3)} sixteenths`);
  assert.ok(Math.abs(first / SR * 8 - 4) < 0.12, 'at its step ' + first / SR * 8); const mute = JSON.parse(JSON.stringify(song)); mute.tracks[0].level = 0; mute.tracks[0].mute = true; const f = await engine(mute); f.call('play'); assert.ok(peak(f.render(2)) < 0.02, 'nothing of it in the machine itself');
});
test('a finger brakes it and it falls behind; let go, it is in time again; with the song still a push turns it and it sounds', async () => {
  const s = F.start('lullaby'), e = await engine(F.song(s)), now = () => e.status().fourth[0];
  e.call('play'); e.render(2); assert.equal(e.call('fourthTouch', 0, 0, 3, 0, 16), true); e.render(1.2); const held = now(); console.log(`     held for 1.2 s it is ${held.owed.toFixed(1)} sixteenths behind`); assert.ok(held.owed > 2 && !held.stalled);
  e.call('fourthTouch', 0, 0, -1, 0, 0); e.render(8); assert.ok(Math.abs(now().owed) < 0.3 && !now().stalled, 'back in time ' + now().owed);
  e.call('stop'); e.render(9); assert.ok(level(e.render(0.5)) < -75, 'silent when stopped'); const was = now().frames.slice(-8);
  e.call('fourthTouch', 0, 0, 0, 0, 8); let loud = -200; for (let i = 0; i < 40; ++i) { e.call('fourthTouch', 0, 0, 0, 0.35 * (i + 1), 8); loud = Math.max(loud, level(e.render(0.05))); } e.call('fourthTouch', 0, 0, -1, 0, 0);
  assert.ok(loud > -45, 'by hand it sounds ' + loud); assert.notDeepEqual(now().frames.slice(-8), was); e.render(14); assert.ok(level(e.render(0.5)) < -75, 'and it runs down');
});
test('as a track of a song: it turns with the song, loses nothing where its crank is held again, and stops with it', async () => {
  const s = F.start('tune'), g = M.initSong(1), kept = F.keep(s, g, O, E); g.tracks[0].level = 0; const song = H.expand(O.applyAll(g, kept.ops)); song.bpm = 120;
  const e = await engine(song); e.call('play'); const x = e.render(8); assert.ok(level(x) > -45, 'it sounds ' + level(x)); const now = e.status().fourth.find(Boolean); assert.ok(Math.abs(now.pos - 64) < 0.2, 'the engine\'s own place ' + now.pos);
  // the crank is one bar long, held again each bar: nothing is lost at the join
  const lone = await played(s, 8, 120); const bar = i => { const a = { L: x.L.subarray(i * 96000, i * 96000 + 96000), R: x.R.subarray(i * 96000, i * 96000 + 96000) }; return level(a) - level({ L: lone.L.subarray(i * 96000, i * 96000 + 96000), R: lone.R.subarray(i * 96000, i * 96000 + 96000) }); };
  const gaps = [0, 1, 2, 3].map(bar); assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.6, 'bars ' + gaps); e.call('stop'); e.render(9); assert.ok(level(e.render(1)) < -75, 'silent when stopped');
});
test('a setting turned as it plays makes no click; a gear put in or out leaves the rest turning', async () => {
  const bare = F.read({ ...F.start('tune'), parts: F.start('tune').parts.map(p => ({ ...p, notes: p.notes && [] })) }), e = await engine(F.song(bare)); e.call('play'); e.render(2); let most = 0, was = 0;
  for (let i = 0; i < 40; ++i) { e.call('setValues', F.told(F.read({ ...bare, felt: i, board: 100 - i, level: 80 - i, comb: { stiff: 1 + i / 4 }, drive: { weight: 1 + i / 20 } }))); const { L } = e.render(0.03); for (const v of L) { most = Math.max(most, Math.abs(v - was)); was = v; } }
  assert.ok(most < 0.05, 'the largest step ' + most);
  const s = F.start('tune'), m = JSON.parse(JSON.stringify(s)); m.parts.push(F.part('gear', m.next, { by: 5, at: 90 })); const f = await engine(F.song(s)); f.call('play'); f.render(3.3); f.call('setValues', F.told(F.read(m))); f.render(0.4);
  const n = f.status().fourth[0]; assert.ok(Math.abs(n.owed) < 0.3, 'behind ' + n.owed); assert.equal(n.load.length, F.plate(F.read(m)).arbors.length);
});

test('a part lifted out and set back: what its teeth meet turns again, whichever part it is', () => {
  const P = ctx.S88FourthPlate, turns = s => { const V = P.plate(s); return JSON.stringify([...V.parts.values()].map(v => [v.id, V.arbors[v.out].rate, V.arbors[v.out].dir]).sort((a, b) => a[0] - b[0])); };
  for (const id of ['lullaby', 'tune', 'three', 'beat', 'five', 'swing', 'fourth', 'breath']) {
    const s = JSON.parse(JSON.stringify(F.start(id))), was = turns(s), V = P.plate(s);
    for (const v of V.order) {
      const out = P.lifted(s, v.id), alone = { ...out, parts: out.parts.map(q => (q.id === v.id ? { ...q, by: undefined, on: undefined, at: undefined, x: 240, y: 112 } : q)) }, f = P.fit(alone, alone.parts.find(q => q.id === v.id), v.x + 0.8, v.y - 0.8, 6, { far: 8 });
      assert(f, id + ' ' + v.id); assert.equal(turns(P.set(alone, f.part)), was, `${id}: ${v.kind} ${v.id} back in its place`);
    }
  }
});
