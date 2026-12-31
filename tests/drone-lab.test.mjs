// The Drone Lab's sound (ui/drone-voices.js), played by the machine's own engine in node: every kind sounds, as
// loud as the next, everything can be joined and heard, a patch thrown together stays bounded, nothing clicks when a value moves,
// and KEEP adds one valid track with the lab as its instrument. (The engine's own side: tests/s88drone.cpp.)
//   node tests/drone-lab.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), ui = (/** @type {string} */ f) => join(root, 'ui', f), require = createRequire(import.meta.url);
const ctx = vm.createContext({ console, setTimeout, clearTimeout, performance,
  S88L10n: require(ui('lib/l10n/index.js')) });
ctx.window = ctx;
for (const f of ['model.js', 'os/doc/ops.js', 'os/doc/names.js', 'os/music/automata.js', 'os/doc/sub-life.js', 'os/doc/sub-types.js', 'os/doc/schema.js', 'os/doc/edits.js', 'drone-tunings.js', 'drone-kinds.js', 'drone-voices.js', 'os/core/rack-tracks.js', 'os/core/hosts.js', 'os/core/host-studios.js']) vm.runInContext(readFileSync(ui(f), 'utf8'), ctx, { filename: f });
const D = ctx.S88DroneVoices, M = ctx.S88, T = ctx.S88DroneTunings, H = ctx.S88Hosts, O = ctx.S88Ops, E = ctx.S88Edits, S = ctx.S88Schema;
const base = resolve(process.env.S88_ENGINE_DIR || ui(''), 's88engine');
const S88Engine = require(base + '.js'), wasmBinary = readFileSync(base + '.wasm'), SR = 48000, N = 128;

async function engine() {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = (/** @type {string} */ s) => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(SR, N);
  const tw = readFileSync(ui('tables.wav')), tj = str(readFileSync(ui('tables.json'), 'utf8')), pt = m._malloc(tw.length);
  m.HEAPU8.set(tw, pt); m._s88_load_tables(tj, pt, tw.length); m._free(tj); m._free(pt);
  /** @param {string} cmd @param {...unknown} args */
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
  const render = (/** @type {number} */ secs) => {
    const n = Math.ceil(secs * SR / N), L = new Float32Array(n * N), R = new Float32Array(n * N);
    for (let k = 0; k < n; ++k) { m._s88_process(N); L.set(m.HEAPF32.subarray(m._s88_out_left() >> 2, (m._s88_out_left() >> 2) + N), k * N); R.set(m.HEAPF32.subarray(m._s88_out_right() >> 2, (m._s88_out_right() >> 2) + N), k * N); }
    return { L, R };
  };
  return { call, render, status: () => JSON.parse(m.UTF8ToString(m._s88_status(0))) };
}
const start = async s => { const e = await engine(); assert.equal(e.call('setSong', JSON.stringify(D.song(s))), true); e.call('transport', { mode: 'PATTERN' }); e.call('play'); e.call('noteOn', 0, D.root(s), 100); return e; };
const look = ({ L, R }) => { let peak = 0, sum = 0, dc = 0, bad = 0; for (const b of [L, R]) for (const x of b) { if (!Number.isFinite(x)) ++bad; peak = Math.max(peak, Math.abs(x)); sum += x * x; dc += x; } const n = 2 * L.length; return { peak, rms: Math.sqrt(sum / n), dc: dc / n, bad }; };
const db = x => 20 * Math.log10(Math.max(1e-9, x)), plain = (o={}) => D.state({ space: 0, level: 80, voices: [{ level: 70 }, { level: 0 }, { level: 0 }, { level: 0 }], ...o });
// as loud as it seems (BS.1770's weighting)
const weigh = x => [[1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585], [1, -2, 1, -1.99004745483398, 0.99007225036621]].reduce((a, [b0, b1, b2, a1, a2]) => { let p = 0, q = 0; return a.map(v => { const o = b0 * v + p; p = b1 * v - a1 * o + q; q = b2 * v - a2 * o; return o; }); }, x);
const loud = ({ L, R }) => { let s = 0; for (const b of [weigh(L), weigh(R)]) for (const x of b) s += x * x; return -0.691 + 10 * Math.log10(s / L.length + 1e-12); };

test('typing takes what the readout shows', () => {
  const s = D.state({}), typed = (id, text) => { const c = D.control(s, id), v = c.read(text, c.show(c.get())); if (v == null) return null; c.set(v); return c.show(c.get()); };
  for (const [id, text, shows] of [['v1.ratio', '3/2', '3/2'], ['v1.ratio', '1.25', '5/4'], ['v1.ratio', '702 ct', '3/2'], ['v1.ratio', '3', '3'], ['v1.ratio', 'x', null], ['v1.fine', '1.23', '+1.23ct'], ['v1.fine', '−0.01ct', '−0.01ct'], ['v1.fine', '70', '+50ct'],
    ['lfo1.rate', '600', '10.0 min'], ['lfo1.rate', '19 min', '19.0 min'], ['lfo1.rate', '600 s', '10.0 min'], ['lfo1.rate', '1:30', '1.5 min'], ['lfo1.rate', '2 Hz', '2.0 Hz'], ['lfo1.rate', '5', '5.0 Hz'], ['lfo1.rate', '82', '82 Hz'], ['lfo1.rate', '600', '10.0 min'], ['lfo1.rate', '10 h', '19.3 min'],
    ['delay.time', '3', '3.0 s'], ['delay.time', '250 ms', '250 ms'], ['delay.time', '400', '400 ms'], ['delay.time', '3', '3.0 s'], ['v1.period', '90', '90 s'], ['v1.period', '2 min', '2.0 min'], ['v1.size', '3', '3.0 m'], ['v1.size', '150 cm', '1.5 m'],
    ['v1.x', '50%', '50%'], ['v1.pan', 'L30', 'L30'], ['v1.pan', '20', 'R20'], ['v1.pan', '-20', 'L20'], ['v1.pan', 'C', 'C'], ['v1.color', 'violet', 'VIOLET'], ['v1.turn', '37°', '37°'], ['orbit.speed', '2', '×2.0'], ['orbit.speed', '×0.5', '×0.50'], ['f1.tune', '-7', '−7st'], ['f1.tune', '3/2', '+7.02st'], ['bank.3', '30%', '30%']])
    assert.equal(typed(id, text), shows, id + ' ' + text);
  D.retune(s, 'et12'); assert.equal(typed('v1.ratio', '5+1'), '5+1'); assert.equal(typed('v1.ratio', '3/2'), '5'); // (a name of the tuning's, then a ratio near one)
});

test('every kind of drone: whole, heard, as loud as the next, inside the limiter, no offset', async () => {
  assert.ok(D.PRESETS.length >= 30); assert.equal(new Set(D.PRESETS.map(p => p.id)).size, D.PRESETS.length);
  for (const p of D.PRESETS) {
    const s = D.preset(p.id); for (const k of ['routes', 'ties', 'inserts']) assert.equal(s[k].length, p.state[k].length, p.id + ': one of its ' + k + ' goes nowhere'); const flow = D.wires(s); for (const x of s.inserts) assert.ok(flow.some(w => w.to === 'i' + x.id && w.amt > 0), p.id + ': nothing goes into its ' + x.type); assert.deepEqual(D.state(s), s);
    const e = await start(s); e.render(3); const b = e.render(14), a = look(b), l = loud(b); console.log(`     ${p.name}: ${l.toFixed(1)}, peak ${db(a.peak).toFixed(1)}`);
    assert.equal(a.bad, 0); assert.ok(l > -23 && l < -17.5, p.id + ' ' + l); assert.ok(db(a.peak) < -2.7, p.id + ' peak'); assert.ok(Math.abs(a.dc) < 1e-3, p.id + ' offset');
  }
});

test('the tunings: rising, the root in each, and every example on a pitch of its own', () => {
  assert.ok(T.LIST.length >= 20);
  for (const t of T.LIST) {
    const r = t.pitches.map(p => p[1]); assert.ok(r.every((x, i) => !i || x > r[i - 1]) && r.length <= 256, t.id); assert.ok(Math.abs(r[t.home] - 1) < 1e-9, t.id + ' root'); assert.ok(t.about && t.tries.length > 1);
    for (const y of t.tries) for (const x of y.ratios) assert.ok(Math.abs(1200 * Math.log2(r[T.nearest(t, x)] / x)) < 4, `${t.id} ${y.name}: ${x}`);
  }
  const s = D.preset('cab55'), was = s.voices.map(v => D.ratio(s, v)[1]); D.retune(s, 'partch'); s.voices.forEach((v, k) => assert.ok(Math.abs(Math.log2(D.ratio(s, v)[1] / was[k])) < 0.03)); D.example(s, 0); assert.deepEqual([...s.voices.map(v => D.ratio(s, v)[0])], ['1', '5/4', '7/4', '11/8']);
});

test('an effect goes in the way of the sound, and comes out without a break: a voice\'s own before its place, the shared after', () => {
  const s = plain(), flow = () => D.wires(s).map(w => w.from + ':' + w.to).sort().join(' '), was = flow(), has = (...l) => l.forEach(x => assert.ok(flow().split(' ').includes(x), x + ' in ' + flow())); has('v1:p1', 'p1:bank', 'fb:bank', 'bank:out');
  const a = D.addInsert(s, 'MODLAB', 1, { gear: 1 }); D.through(s, a); const b = D.addInsert(s, 'FUZZLAB', 1, { gear: 1 }); D.through(s, b); const c = D.addInsert(s, 'VERBLAB', 2); D.through(s, c); has('v1:i1', 'i1:i2', 'i2:p1', 'v2:p2', 'p1:bank', 'bank:i9', 'i9:out'); assert.ok(!flow().includes('v1:p1')); assert.deepEqual([...D.branch(s, 0).on.map(x => x.type)], ['MODLAB', 'FUZZLAB']);
  D.connect(s, 2, 'i1.p1', 40); a.mix = 33; const m = D.carry(s, 1, 2); has('v1:i2', 'i2:p1', 'v3:i' + m.id, 'i' + m.id + ':p3'); assert.equal(m.mix, 33); assert.equal(D.route(s, 2, 'i' + m.id + '.p1').amt, 40); const all = D.carry(s, m.id, null); assert.equal(all.id, 10); has('v3:p3', 'i9:i10', 'i10:out'); assert.equal(D.route(s, 2, 'i10.p1').amt, 40);
  for (const id of [2, 9, 10]) D.without(s, id); assert.equal(flow(), was);
});

test('what can be joined, and what cannot', () => {
  const s = plain(); assert.ok(D.connect(s, 3, 'v1.ratio')); assert.equal(D.connect(s, 3, 'v1.ratio').amt, 30); assert.equal(s.routes.length, 1); assert.equal(D.connect(s, 3, 'lfo3.rate'), null); assert.ok(D.connect(s, 3, 'lfo4.rate')); assert.equal(D.connect(s, 3, 'i1.p1'), null);
  const a = D.addInsert(s, 'PHASER', 1), b = D.addInsert(s, 'PHASER', 1), c = D.addInsert(s, 'HALL', 2); assert.deepEqual([a.id, b.id, c.id], [1, 2, 9]);
  const flow = () => D.wires(s).map(w => w.from + ':' + w.to).sort().join(' '); assert.equal(flow(), 'bank:out fb:bank i1:p1 i2:p1 i9:out p1:bank p2:bank p3:bank p4:bank v1:p1 v2:p2 v3:p3 v4:p4');
  D.wire(s, 'v1', 'i1'); D.wire(s, 'i1', 'i2'); D.wire(s, 'i2', 'i1', 40); D.wire(s, 'bank', 'i9'); D.connect(s, 1, 'i1.p1'); D.connect(s, 1, 'v1:i1'); for (const [x, y] of [['v1', 'i7'], ['bank', 'bank'], ['v1', 'bank'], ['v1', 'out'], ['i1', 'i9'], ['i9', 'i1'], ['p1', 'i1'], ['fb', 'p1']]) assert.equal(D.wire(s, x, y), null, x + ' to ' + y);
  D.mix(s, 'p2', 50); assert.ok(flow().includes('p2:bank p2:out'), 'to OUT as well: ' + flow());
  D.removeInsert(s, 1); assert.ok(!JSON.stringify([s.wires, s.routes]).includes('i1')); for (let k = 0; k < 7; ++k) D.addInsert(s, 'DRIVE', 1); assert.equal(D.addInsert(s, 'DRIVE', 1), null);
  D.tie(s, 'v1', 'f1'); D.connect(s, 2, 'v1>f1'); D.untie(s, 'v1', 'f1'); assert.ok(!s.ties.length && !s.routes.some(r => r.to.includes('>')));
});

test('an LFO on anything, a line, an insert, a colour of noise: each is heard', async () => {
  const play = async s => (await (async () => { const e = await start(s); e.render(1); return e.render(1.5); })()), apart = (a, b) => { let d = 0, n = 0; a.L.forEach((x, i) => { d += (x - b.L[i]) ** 2; n += b.L[i] ** 2; }); return d / n; };
  const base = () => { const s = plain({ space: 40, delay: { time: 40, feedback: 50, mix: 40 }, voices: [{ level: 70, noise: 40, orbit: 1, period: 25, size: 30, tilt: 30 }, { level: 40, ratio: 11 }, { level: 0 }, { level: 0 }], lfos: [{ rate: 60 }, { rate: 70 }], ties: [{ from: 'v1', to: 'f1', amt: 50 }] }); D.addInsert(s, 'FILTERLAB', 1, { mix: 100 }); D.wire(s, 'v1', 'i1', 80); D.connect(s, 2, 'v2.x', 40); return s; }, still = await play(base());
  for (const id of ['v1.ratio', 'v1.fine', 'v1.level', 'v2.pan', 'v1.size', 'v1.stretch', 'v1.turn', 'v1.tilt', 'v1.period', 'v1.start', 'orbit.speed', 'orbit.doppler', 'v1.noise', 'v1.color', 'v1.x', 'v1.y', 'v1.z', 'f1.tune', 'f1.tone', 'f1.level', 'lfo2.rate', 'lfo2.depth', 'bank.5', 'drive', 'space', 'level', 'delay.time', 'delay.feedback', 'delay.tone', 'delay.mix', 'feed', 'i1.p1', 'i1.mix', 'v1>f1', 'v1:i1', 'i1:p1', 'p2:bank']) { const s = base(); assert.ok(D.connect(s, 1, id, -80), id); assert.ok(apart(await play(s), still) > 1e-5, id + ' does nothing'); }
  for (const change of [s => { s.delay.div = 4; }, s => { s.voices[0].orbit = 0; }, s => { s.voices[0].back = 1; }, s => { s.orbit.for = 'SPEAKERS'; }, s => D.tie(s, 'v1', 'v2', 60), s => D.wire(s, 'v2', 'i1'), s => { s.voices[0].color = 4; }, s => { D.addInsert(s, 'FUZZLAB', 2); D.wire(s, 'bank', 'i9'); }, s => { s.modules[0].kind = 'FOLD'; }]) { const s = base(); change(s); assert.ok(apart(await play(s), still) > 1e-3, String(change)); }
});

test('patches thrown together at random: finite and under the limiter', async () => {
  let seed = 7; const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647, pick = a => a[Math.floor(r() * a.length)], h = () => r() * 100;
  for (let n = 0; n < 12; ++n) {
    const s = D.state({ tuning: pick(T.LIST).id, drive: h(), space: h(), level: 100, feed: 100, delay: { time: h(), div: Math.floor(r() * 16), feedback: 100, tone: h(), mix: h() }, spread: h(), bank: Array.from({ length: 13 }, h) }); for (let k = 0; k < 8; ++k) D.addInsert(s, pick(D.EFFECTS()), 1 + (k & 1), { gear: 1 + (k >> 1) });
    s.voices.forEach(v => Object.assign(v, { ratio: Math.floor(r() * D.tuning(s).pitches.length), cube: pick(D.CUBES), x: h(), y: h(), z: h(), noise: h(), color: r() * 4, level: 100 })); s.modules.forEach(m => Object.assign(m, { kind: pick(D.MODULE_KINDS)[0], tune: r() * 72 - 36, tone: h(), level: h() }));
    for (let k = 0; k < 24; ++k) D.tie(s, pick(D.NODES), pick(D.NODES), h()); for (let k = 0; k < 20; ++k) D.wire(s, pick(D.sources(s)), pick(['bank', 'out', ...D.PLACES, ...s.inserts.map(x => 'i' + x.id)]), h());
    const ids = H.get('drone').params(s).map(p => p.key); for (let k = 0; k < 40; ++k) D.connect(s, 1 + Math.floor(r() * 12), pick(ids), r() * 200 - 100); s.lfos.forEach(l => { l.shape = pick([0, 3, 4, 6, 7, 9, 13]); l.rate = r() * 175 - 48; });
    const e = await start(s), a = look(e.render(4)); assert.equal(a.bad, 0, 'case ' + n); assert.ok(a.peak <= 0.75, 'case ' + n + ' ' + a.peak);
  }
});

// the sharpest corner: a click stands above the sound on both sides of it
const corners = ({ L, R }) => { let m = 0; for (const b of [L, R]) for (let i = 3; i < b.length; ++i) m = Math.max(m, Math.abs(b[i] - 3 * b[i - 1] + 3 * b[i - 2] - b[i - 3])); return m; };
test('a value moved while it sounds does not click, and the note slides', async () => {
  for (const [name, change] of Object.entries({ level: s => { s.voices[0].level = 10; }, mute: s => { s.voices[0].mute = 1; }, cube: s => { s.voices[0].cube = 'ORGAN CUBE'; }, fine: s => { s.voices[0].fine = 40; }, line: s => D.tie(s, 'v1', 'f1', 70), insert: s => { D.addInsert(s, 'DRIVE', 1); D.wire(s, 'v1', 'i1'); }, bank: s => { s.bank[3] = 100; }, orbit: s => { s.voices[0].orbit = 1; }, delay: s => { s.delay.mix = 60; s.delay.time = 20; } })) {
    const s = plain(), e = await start(s); e.render(3); const before = corners(e.render(0.5)); change(s); assert.equal(e.call('setValues', D.told(s)), true); const at = corners(e.render(0.4)); e.render(1); const after = corners(e.render(0.5)); assert.ok(at < 2 * Math.max(before, after) + 0.004, `${name}: ${at} beside ${before} and ${after}`);
  }
  const s = plain({ glide: 6 }), e = await start(s), hz = () => e.status().drone[0].hz[0]; e.render(1); const a = hz(); e.call('noteOn', 0, D.root(s) + 12, 100); e.call('noteOff', 0, D.root(s), 64); e.render(0.5); assert.ok(hz() / a < 1.03); e.render(2.5); assert.ok(Math.abs(Math.log2(hz() / a) - 0.5) < 0.05, 'halfway'); e.render(3.5); assert.ok(Math.abs(hz() / a - 2) < 1e-3);
});

test('KEEP: one track with the lab as its instrument, in one edit, which undoes; and as a song of its own', async () => {
  const s = D.preset('west'), song = M.initSong(3); song.name = 'MINE'; const before = JSON.stringify(song), k = D.keep(s, song, O, E);
  for (const op of k.ops) assert.deepEqual([...S.checkOp(song, op)], []);
  const next = O.applyAll(song, k.ops); assert.equal(JSON.stringify(song), before); assert.deepEqual([...S.validate(next)], []); assert.equal(next.tracks.length, 4); assert.deepEqual(JSON.parse(JSON.stringify(next.tracks[3].host.state)), JSON.parse(JSON.stringify(s)));
  assert.equal(JSON.stringify(O.applyAll(next, O.invertAll(song, k.ops))), before); assert.ok(D.keep(s, M.initSong(M.MAX_TRACKS), O, E).full);
  for (const g of [next, D.newSong(s, E)]) { const e = await engine(); assert.deepEqual([...S.validate(g)], []); assert.equal(e.call('setSong', JSON.stringify(H.expand(g))), true); e.call('transport', { mode: 'PATTERN' }); e.call('play'); e.render(2); assert.ok(look(e.render(2)).rms > 0.02, 'the kept drone plays'); e.call('stop'); e.render(8); assert.ok(look(e.render(1)).peak < 1e-3, 'and stops'); }
});

test('the pictures: beats between voices, partials and their notes', () => {
  assert.ok(Math.abs(D.beats(100, 150.5).hz - 1) < 1e-9); assert.equal(D.beats(100, 191), null);
  const db0 = new Float32Array(4096).fill(-120); db0[100] = -20; db0[99] = db0[101] = -26; db0[300] = -40; db0[299] = -44; db0[301] = -50;
  const p = D.partials(db0, 4.4, 5); assert.equal(p.length, 2); assert.ok(Math.abs(p[0].hz - 440) < 0.1); assert.ok(p[1].hz < 1320); assert.deepEqual({ ...D.noteName(440) }, { name: 'A4', cents: 0 });
});

test('from one state to another: gone to, half way, back, stayed at, and in the engine', async () => {
  const s = D.preset('cab55'), a = D.plain(s), b = D.preset('bronze'), near = (x, y, by, m) => assert.ok(Math.abs(x - y) <= by, m + ': ' + x + ', ' + y);
  assert.equal(D.go(s, 'B'), false); D.store(s, 'A'); s.stops.B = D.plain(b); s.secs = 4; assert.deepEqual(D.state(s), s); assert.ok(D.go(s, 'B')); assert.deepEqual(D.plain(s), D.plain(b)); assert.deepEqual(s.travel.from, a); assert.deepEqual(D.state(s), s);
  assert.deepEqual(D.between(a, D.plain(b), 0).voices, a.voices); const end = D.between(a, D.plain(b), 1); end.voices.forEach((v, k) => { for (const q in v) if (typeof v[q] === 'number') near(v[q], b.voices[k][q], 0.02, 'voice ' + k + ' ' + q); });
  const mid = D.here(s, 0.5); mid.voices.forEach((v, k) => near(D.pitch({ ...mid, root: 0, oct: 0 }, v).note, (D.pitch({ ...a, root: 0, oct: 0 }, a.voices[k]).note + D.pitch({ ...b, root: 0, oct: 0 }, b.voices[k]).note) / 2, 0.51, 'half way in pitch'));
  const e = await start(s), said = () => e.status().drone[0]; e.render(2); near(said().moved, 0.5, 0.01, 'half way');
  const back = D.state(s); assert.ok(D.back(back, 0.5)); assert.equal(back.travel.to, 'A'); near(back.travel.secs, 2, 0.01, 'back in the time it took'); assert.deepEqual(D.plain(back), a); e.call('setValues', D.told(back)); e.render(0.1); assert.ok(said().moved < 0.1); e.render(2.2); assert.equal(said().moved, 1); assert.equal(said().blend, 1);
  assert.ok(D.stay(back, 1)); assert.equal(back.travel, null); assert.deepEqual(D.plain(back), a);
  // its knobs, as a script and a lane have them; no LFO on them
  const k = D.state(s); k.travel = null; D.control(k, 'travel.time').set(90); D.control(k, 'travel.to').set(2); assert.equal(k.travel.to, 'B'); assert.equal(k.travel.secs, 90); const n = k.travel.n; D.control(k, 'travel.to').set(2); assert.equal(k.travel.n, n); D.control(k, 'travel.store').set(3); assert.ok(k.stops.C); assert.equal(D.connect(k, 1, 'weight'), null);
  const c = D.control(k, 'weight'); c.set(c.read('2 min', '')); assert.equal(k.weight, 120); assert.ok(JSON.parse(D.spec(k)).travel.from.ratios.length > 1); assert.equal(JSON.parse(D.spec(k)).stops, undefined);
});
test('the pulse: pegs, their damper, and a move between two rhythms', () => {
  const near = (x, y, by, what) => assert.ok(Math.abs(x - y) <= by, what + ': ' + x);
  const s = D.preset('cab55'), v = s.voices[0]; assert.equal(v.shut, 0, 'a drone unless it has pegs'); D.peg(v, 3); assert.equal(v.shut, 100); assert.equal(v.pegs.map((p, i) => p && i).filter(Boolean).join(), "3"); D.peg(v, 5, 40); assert.equal(v.pegs[5], 40); D.peg(v, 3); D.peg(v, 5); assert.equal(v.shut, 0, 'without any it sounds on');
  D.peg(v, 0); v.holes = 40; const t = D.state(s); assert.equal(t.voices[0].holes, 16); assert.deepEqual(D.state(t), t); near(D.ticks(D.rateFor(120)), 120, 1e-6, 'the tempo'); const c = D.control(t, 'pulse.rate'); c.set(c.read('90', '')); near(D.ticks(t.pulse.rate), 90, 0.01, 'typed');
  D.control(t, 'v2.peg4').set(70); assert.equal(t.voices[1].pegs[3], 70); const a = D.plain(D.state(t)), b = D.plain(D.state(t)); b.voices[1].pegs[3] = 10; near(D.between(a, b, 0.5).voices[1].pegs[3], 40, 1, 'half way');
});

test('wheel ties survive commands, stops and the engine file', () => {
  for (const f of ['os/core/lab-store.js', 'os/core/lab-drone.js']) vm.runInContext(readFileSync(ui(f), 'utf8'), ctx, { filename: f });
  const store = ctx.S88LabStore, lab = store.get('drone');
  let s = plain({ lfos: [{ div: 9 }] });
  const set = (key, value) => {
    const control = 'lfo1.' + key;
    assert.ok(lab.keys(s).includes(control));
    s = store.change('drone', s, key === 'div' ? 'choose' : 'set', { control, value }).state;
  };
  const tie = () => { const l = s.lfos[0]; return [l.div, l.wheel, l.over, l.under]; };
  assert.deepEqual(tie(), [9, 0, 1, 1]);
  set('wheel', 2); set('over', 5); set('under', 7);
  assert.deepEqual(tie(), [0, 2, 5, 7]);
  const longest = M.LFO_DIVS.length - 1;
  s = store.change('drone', s, 'choose', { control: 'pulse.div', value: M.LFO_DIVS[longest] }).state;
  assert.equal(D.pulse(s.pulse).div, longest);
  assert.equal(D.lfoTime(s.lfos[0]), 'Wheel 2 × 5/7');
  assert.equal(D.lfoSecs(s.lfos[0], 120, { ...s, pulse: { div: 9 } }), 5.6);
  s = store.change('drone', s, 'set', { control: 'pulse.follower', value: 150 }).state;
  assert.equal(s.pulse.follower, 100);
  s = store.change('drone', s, 'set', { control: 'pulse.bar', value: -140 }).state;
  assert.equal(s.pulse.bar, -100);
  assert.equal(D.pulse({bar: NaN, follower: Infinity}).bar, 0);
  assert.equal(D.pulse({bar: NaN, follower: Infinity}).follower, 0);
  D.store(s, 'A'); set('div', '1/4'); assert.deepEqual(tie(), [9, 0, 5, 7]);
  set('wheel', 9); assert.equal(tie()[1], 4); set('rate', 44); assert.deepEqual(tie(), [0, 0, 5, 7]);
  D.go(s, 'A'); s = D.state(JSON.parse(D.spec(s)));
  assert.deepEqual(tie(), [0, 2, 5, 7]); assert.equal(s.travel.from.lfos[0].wheel, 0);
  assert.equal(s.pulse.follower, 100);
  assert.equal(s.pulse.bar, -100);
  assert.ok(D.gears.every((g, i, a) => !i || g.over / g.under > a[i-1].over / a[i-1].under));
  s = plain({ lfos: [{ wheel: NaN, over: Infinity, under: -3, div: 999 }] });
  assert.deepEqual(tie(), [M.LFO_DIVS.length - 1, 0, 1, 1]);
});

test('timed and wheel rates keep removable routes until freed', () => {
  const s = plain({ pulse: { div: 9 }, lfos: [{}, { wheel: 1 }, { div: 9 }] });
  for (const to of ['lfo2.rate', 'lfo3.rate', 'pulse.rate']) {
    D.connect(s, 1, to);
    assert.ok(D.ratePaused(s, to));
    assert.ok(D.route(D.state(s), 1, to));
    D.unroute(s, 1, to);
    assert.equal(D.route(s, 1, to), null);
  }
  s.lfos[1].wheel = s.lfos[2].div = s.pulse.div = 0;
  for (const to of ['lfo2.rate', 'lfo3.rate', 'pulse.rate', 'lfo2.depth']) assert.equal(D.ratePaused(s, to), false);
});

test('the track exposes both damper controls', () => {
  const host = H.get('drone'), s = plain({});
  for (const [key, value] of [['pulse.follower', 80], ['pulse.bar', -75]]) {
    host.set(s, key, value);
    const param = host.params(s).find(p => p.key === key);
    assert.match(param.name, /damper/i);
    assert.equal(param.value, value);
  }
});

test('an effect\'s settings get to the engine whole, and past the seven that an LFO can move', async () => {
  const heard = [], whole = M.INSERT_TYPES.find(t => t.name === 'VERBLAB').params.length;
  for (const id of ['harmonium', 'amp', 'ice']) {
    const s = plain(), x = D.addInsert(s, 'VERBLAB', 2, { p: D.preset(id).inserts.find(q => q.type === 'VERBLAB').p, mix: 100 }); D.through(s, x);
    x.p.splice(0, 7, 50, 50, 5, 50, 0, 50, 50); assert.equal(JSON.parse(D.spec(s)).inserts[0].p.length, whole);
    const e = await start(s); e.render(1); const b = e.render(2); assert.equal(look(b).bad, 0); heard.push(loud(b).toFixed(2));
  }
  assert.equal(new Set(heard).size, 3, 'only the first seven are heard: ' + heard);
});
test('on the way from one room to another both are heard, and an old drone with few knobs is made whole', async () => {
  const room = kind => { const s = plain({ secs: 6 }), x = D.addInsert(s, 'VERBLAB', 2, { mix: 100 }); D.through(s, x); x.p[4] = 100 / 11 * kind; return s; };
  for (const [a, b] of [[5, 11], [10, 6], [6, 5]]) {
    const s = room(b); s.travel = { from: room(a), n: 1, at: 0, to: 'A' };
    const e = await start(s); e.render(0.6); for (let i = 0; i < 9; ++i) { const l = look(e.render(1)); assert.equal(l.bad, 0); assert.ok(l.rms > 0.0005, 'from ' + a + ' to ' + b + ', silent in second ' + (i + 1)); }
  }
  // there and back, and on to a third: none is lost
  const e = await start(room(5)); e.render(0.6);
  for (const k of [11, 5, 10, 5, 6, 10]) { e.call('setSong', JSON.stringify(D.song(room(k)))); e.render(0.4); const l = look(e.render(1)); assert.ok(!l.bad && l.rms > 0.0005, 'room ' + k + ' is silent'); }
  const old = D.state({ inserts: [{ id: 9, type: 'VERBLAB', p: [20, 30, 40, 50] }] }).inserts[0]; assert.equal(old.p.length, M.INSERT_TYPES.find(t => t.name === 'VERBLAB').params.length); assert.deepEqual([...old.p.slice(0, 4)], [20, 30, 40, 50]);
});
test('the effects of a start stand in a row: none feeds one before it', () => {
  for (const p of D.PRESETS) { const s = D.preset(p.id); for (const w of D.wires(s)) if (/^i/.test(w.from) && /^i/.test(w.to)) assert.ok(+w.from.slice(1) < +w.to.slice(1), p.id + ': ' + w.from + ' into ' + w.to); }
});
test('as many effects as there is room for: the engine takes the memory, new and while it plays', async () => {
  for (const type of ['BEATLAB', 'DELAYLAB']) {
    const s = plain(), e = await start(s), tell = () => e.call('setSong', JSON.stringify(D.song(s)));
    for (let i = 0; i < 16; ++i) { assert.ok(D.addInsert(s, type, i < 8 ? 1 : 2)); tell(); const a = look(e.render(0.1)); assert.equal(a.bad, 0); assert.ok(a.peak > 0.001, type + ' ' + (i + 1) + ': it went silent'); }
    const n = await start(s); n.render(1); assert.ok(look(n.render(0.5)).peak > 0.001, type + ': silent as a new song');
  }
});

test('Drone Lab passes the last DelayLab tap color through to playback', async () => {
  const levels = [];
  for (const TAPCOLOUR16 of [0, 17]) {
    const s = plain(), x = D.addInsert(s, 'DELAYLAB', 2, { mix: 100 });
    D.through(s, x);
    const fields = M.LABS.DELAYLAB.fields;
    for (const [id, value] of Object.entries({ KIND1: 0, KIND16: 100, POS16: 10, VOL16: 100, TAPCOLOUR16 })) {
      const k = fields.findIndex((/** @type {string[]} */ f) => f[0] === id);
      assert.ok(k >= 0, id);
      x.p[k] = value;
    }
    assert.equal(JSON.parse(D.spec(s)).inserts[0].p.at(-1), TAPCOLOUR16);
    const e = await start(s);
    e.render(1);
    const audio = e.render(1);
    assert.equal(look(audio).bad, 0);
    levels.push(loud(audio));
  }
  assert.ok(Number(levels[0]) > Number(levels[1]), String(levels));
});
