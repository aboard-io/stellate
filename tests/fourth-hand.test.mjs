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
  'os/core/rack-tracks.js', 'os/core/hosts.js', 'os/core/lab-store.js', 'os/core/fourth-plate.js', 'os/core/lab-fourth.js', 'os/core/host-studios.js'])
  vm.runInContext(readFileSync(ui(f), 'utf8'), ctx, { filename: f });
const F = ctx.S88Fourth, H = ctx.S88Hosts, M = ctx.S88, O = ctx.S88Ops, E = ctx.S88Edits;
const dir = process.env.S88_ENGINE_DIR ? resolve(root, process.env.S88_ENGINE_DIR) : ui(''), S88Engine = require(join(dir, 's88engine.js')), wasmBinary = readFileSync(join(dir, 's88engine.wasm')), SR = 48000, N = 128;

async function engine(song, rate = SR) {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(rate, N);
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
test('of two notes at one key on another track the later one lasts as long as it says', async () => {
  const notes = [{ s: 2, n: 60, l: 4, v: 110 }, { s: 4, n: 60, l: 8, v: 110 }], g = M.initSong(1);
  const s = F.read({ ...F.start('empty'), parts: [{ ...F.part('box', 2, { teeth: 16, by: 1, at: 20, len: 16, notes }), voice: 0 }] });
  g.tracks[0].patch = M.patch({ name: 'SAW', ops: [M.op({ type: 'OSC', level: 90, env: { a: 0, d: 100, s: 100, r: 5 } })] });
  const song = F.song(s, g); song.bpm = 120; const e = await engine(song); e.call('play'); const x = e.render(2);
  const at = step => level({ L: x.L.subarray(step / 8 * SR, (step / 8 + 0.05) * SR), R: x.R.subarray(step / 8 * SR, (step / 8 + 0.05) * SR) });
  console.log('     ' + [3, 7, 11, 13].map(k => k + ': ' + at(k).toFixed(0) + ' dB').join(', ')); assert.ok(at(7) > -30 && at(11) > -30, 'it sounds on'); assert.ok(at(13) < -60, 'and ends');
});
test('the lab hears the chords in the order of the song', async () => {
  // (a scene of C minor for a bar, one of F minor for the next: each has a progression of its own)
  const g = M.initSong(1), one = g.progs[0], sc = g.scenes[0], chord = (id, deg) => ({ ...one, id, chords: [{ deg, q: 'MIN', beats: 4 }] });
  g.progs = [chord('p1', 'i'), chord('p2', 'iv')]; g.scenes = [{ ...sc, id: 's1', prog: 'p1' }, { ...sc, id: 's2', prog: 'p2' }]; g.sections = [{ scene: 's1', bars: 1, repeat: 1 }, { scene: 's2', bars: 1, repeat: 1 }];
  const s = F.read({ ...F.start('empty'), lock: 'CHORD', felt: 40, parts: [F.part('box', 2, { teeth: 16, by: 1, at: 20, len: 16, notes: [{ s: 4, n: 62, l: 2, v: 110 }] })] });
  const song = F.song(s, g); song.bpm = 120; const e = await engine(song); e.call('transport', { mode: 'SONG' }); e.call('play'); const { L } = e.render(8);
  const power = (x, n) => { const w = 2 * Math.PI * 440 * 2 ** ((n - 69) / 12) / SR; let a = 0, b = 0; x.forEach((v, i) => { a += v * Math.cos(w * i); b += v * Math.sin(w * i); }); return a * a + b * b; };
  const got = [0, 1, 2, 3].map(b => { const x = L.subarray((b * 2 + 0.55) * SR, (b * 2 + 1.1) * SR); return [60, 61, 62, 63, 64, 65].reduce((k, n) => (power(x, n) > power(x, k) ? n : k), 60); });
  console.log('     ' + got); assert.deepEqual(got, [63, 60, 63, 60], 'and goes round with it'); assert.ok(Math.abs(e.status().fourth[0].pos - 64) < 0.3, 'the wheels turn on');
});
test('the rod of a machine on a track moves that track\'s effects, and the sound of the track beside it', async () => {
  const at = async (routes, beside) => {
    const s = F.read({ ...F.start('tune'), parts: F.start('tune').parts.concat(F.part('rod', 30, { teeth: 32, by: 2, at: 200 })) });
    let g = M.initSong(1); g.tracks[0].level = 0; g = O.applyAll(g, F.keep(s, g, O, E).ops); g.bpm = 120; const t = g.tracks[1];
    t.inserts = [Object.assign(M.insert({ type: 'FILTER' }), { p: [45, 10, 0, 0], on: 1, mix: 100 })]; t.patch = { ...t.patch, mod: routes };
    if (beside) { t.level = 0; const q = g.tracks[0]; q.level = 80; q.patch = M.patch({ name: 'SAW', cut: 60, ops: [M.op({ type: 'OSC', level: 80, env: { a: 0, d: 100, s: 100, r: 50 } })] }); q.patch.mod = beside; q.patterns = [{ ...M.newPattern('A', 16), notes: [M.note({ s: 0, n: 60, l: 16 })] }]; }
    const song = H.expand(g), e = await engine(song); e.call('play'); return { song, x: e.render(6) };
  };
  const ROD = M.MOD_SRCS.indexOf('ROD'), swing = x => { const l = []; for (let k = 0; k < 28; ++k) l.push(level({ L: x.L.subarray(k * SR / 5, (k + 1) * SR / 5), R: x.R.subarray(k * SR / 5, (k + 1) * SR / 5) })); return Math.max(...l) - Math.min(...l); };
  const still = swing((await at([], [])).x), moved = swing((await at([], [{ src: ROD, dst: 'CUTOFF', amt: 60 }])).x);
  console.log(`     beside it a held note swings by ${still.toFixed(1)} dB, with the rod on its cutoff by ${moved.toFixed(1)}`); assert.ok(moved > still + 10);
  // (its own tune, through a low filter whose cutoff the rod moves: the same notes with the rod out and in)
  const bright = x => { let a = 0, b = 0; for (let i = 1; i < x.length; ++i) { a += (x[i] - x[i - 1]) ** 2; b += x[i] ** 2; } return 10 * Math.log10(a / b); };
  const bars = x => [0, 1].map(k => bright(x.L.subarray(k * 2 * SR, (k * 2 + 1) * SR))), plain = bars((await at([])).x), { song, x } = await at([{ src: ROD, dst: 'INSERT 1 P1', amt: 100 }]), kept = song.tracks[1].patch.mod.find(r => r.amt);
  assert.deepEqual([kept.src, kept.dst, kept.amt], [ROD, 'INSERT 2 P1', 100], 'the machine stands before the track\'s own effects');
  const by = bars(x); console.log(`     its own brightness, bar and bar: ${plain.map(v => v.toFixed(1))}; with the rod on its filter ${by.map(v => v.toFixed(1))}`); assert.ok(Math.abs(by[0] - plain[0]) > 1 || Math.abs(by[1] - plain[1]) > 1);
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

// ---- what a second reader found
const alone = (part, more = {}) => F.read({ ...F.start('empty'), felt: 0, board: 50, level: 80, parts: [].concat(part), ...more });
const every = n => Array.from({ length: n }, (_, s) => ({ s, v: 100 }));
test('sixteen steps on eight teeth, or on a soft spring, are all struck', async () => {
  const e = await engine(M.initSong(1));
  const blows = s => { const l = e.call('fourthHits', F.spec(s), 0, 32), out = []; for (let i = 0; i < l.length; i += 7) if (l[i + 6] === 4 && l[i + 1] >= 0 && l[i + 1] < 32) out.push(l[i + 1]); return new Set(out).size; };
  // (so many lifts ask for a heavier weight: with the usual one the train stalls, and says so)
  const fast = blows(alone(F.part('hammer', 2, { teeth: 8, by: 1, at: 42, len: 16, notes: every(16) }), { drive: { fly: 50, error: 0, weight: 8 } })), soft = blows(alone(F.part('hammer', 2, { teeth: 16, by: 1, at: 42, len: 16, spring: 0, notes: every(16) })));
  console.log(`     in two bars: ${fast} of 64 on eight teeth, ${soft} of 32 on no spring`); assert.ok(fast >= 62, 'fast ' + fast); assert.ok(soft >= 28, 'soft ' + soft);
});
test('a drum of the highest pitch dies away, at the slowest rate the engine has too', async () => {
  for (const rate of [16000, 48000]) {
    const e = await engine(F.song(alone(F.part('hammer', 2, { teeth: 16, by: 1, at: 42, len: 16, hz: 4000, pad: 0, notes: [{ s: 2, v: 127 }] }))), rate); e.call('play');
    const { L } = e.render(1.8 * rate / SR), ten = Math.round(rate / 10), loud = Array.from({ length: 18 }, (_, k) => Math.hypot(...L.subarray(k * ten, (k + 1) * ten))), top = loud.indexOf(Math.max(...loud));
    assert.ok(loud[top] > 0.05 && top <= 3, `${rate}: loudest at once, not ${top}`); assert.ok(loud[top + 5] < loud[top] / 3, 'and it dies away');
  }
});
/** a song: the machine on track 1, and beside it a track of its own making */
const pair = (state, make) => {
  let g = M.initSong(2); g = O.applyAll(g, F.keep(state, g, O, E).ops); g.bpm = 120;
  make(g.tracks[0], g); return g;
};
test('a hammer that plays a kit strikes the pad it is given: key 36 is the first', async () => {
  const pad = (hz, k) => M.patch({ name: 'P' + k, filter: 0, ops: [M.op({ type: 'OSC', wave: 0, fixed: 1, hz, keytrack: 0, level: 90, vel: 0, env: { a: 0, d: 400, s: 0, r: 50 } })] });
  const kit = Array.from({ length: 8 }, (_, k) => pad(k === 0 ? 220 : k === 4 ? 880 : 3000, k));
  const s = alone(F.part('hammer', 2, { teeth: 16, by: 1, at: 42, len: 16, notes: [{ s: 4, v: 110 }], voice: 0, note: 36 }));
  const e = await engine(H.expand(pair(s, t => Object.assign(t, { mode: 3, kit, patterns: [M.newPattern('A', 16)] })))); e.call('play');
  const x = e.render(1.5).L, at = hz => { let a = 0, b = 0; for (let i = 24000; i < 40000; ++i) { a += x[i] * Math.cos(2 * Math.PI * hz * i / SR); b += x[i] * Math.sin(2 * Math.PI * hz * i / SR); } return Math.hypot(a, b); };
  assert.ok(at(220) > 20 * at(880) && at(220) > 1, `pad 1 ${at(220).toFixed(1)}, pad 5 ${at(880).toFixed(1)}`);
});
test('its crank pressed by hand: what stands at the first sample is heard on the other track too', async () => {
  const s = alone(F.part('hammer', 2, { teeth: 16, by: 1, at: 42, len: 16, notes: [{ s: 0, v: 110 }, { s: 8, v: 110 }], voice: 0, note: 60 }));
  const g = H.expand(pair(s, t => Object.assign(t, { patch: M.patch({ name: 'S', ops: [M.op({ type: 'OSC', level: 90, env: { a: 0, d: 100, s: 0, r: 20 } })] }) })));
  const at = g.tracks.length - 1; g.tracks[at].patterns.forEach(p => { p.notes = []; });
  const e = await engine(g); e.call('noteOn', at, 0, 100); e.call('play');
  const a = e.render(0.4), first = level({ L: a.L, R: a.R });
  assert.ok(first > -60, 'the first blow ' + first.toFixed(1));
});
test('bellows behind a clutch sound while it turns and are out of breath while it stands', async () => {
  const clutch = F.part('clutch', 2, { teeth: 16, by: 1, at: 42 }), s = alone([clutch, F.part('bellows', 3, { teeth: 16, by: 2, at: 0, len: 16, notes: [{ s: 0, l: 12, v: 100 }] })]);
  const { e, L, R } = await played(s, 8, 120), bars = Array.from({ length: 4 }, (_, k) => level({ L: L.subarray(k * 2 * SR + SR * 1.2, (k * 2 + 2) * SR), R: R.subarray(k * 2 * SR + SR * 1.2, (k * 2 + 2) * SR) }));
  console.log('     bar by bar: ' + bars.map(v => v.toFixed(1)).join(' ')); assert.ok(Math.max(...bars) - Math.min(...bars) > 20 || Math.max(...bars) < -80);
});
test('put on the track that a part plays, that part has its own sound again', () => {
  let g = M.initSong(2); const s = alone(F.part('hammer', 2, { teeth: 16, by: 1, at: 42, notes: [{ s: 0, v: 100 }], voice: 0 }));
  g = O.applyAll(g, H.mountOps(g, 0, 'fourth', { state: s }));
  assert.equal(F.from(F.read(g.tracks[0].host.state), g.tracks[0], g).parts[0].voice, undefined);
  const spec = JSON.stringify(H.expand(g).tracks[0].inserts[0]); assert.ok(!/"to":0/.test(spec), 'the engine is told so');
});
