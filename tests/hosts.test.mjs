// STUDIOS AS INSTRUMENTS (ui/os/core/hosts.js, host-studios.js, rack-passes.js; docs/STUDIO-INSTRUMENTS.md), heard through
// the browser's engine (ui/s88engine.wasm): what one is on a track, its state there and back, undo, songs that have none,
// two that differ, its knobs moved by the song, and the engine's copy of a studio taken apart again.
//   node tests/hosts.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { root, H, M, R, Doc, Hosts, O, clone, init, file, lib, engine, rms, peak, mountRack, pitchOf } from './hosts-kit.mjs';

const n = (s, k, l = 4) => M.note({ s, n: k, l, v: 100 });
const play = async (song, secs = 2) => { const e = await engine(JSON.parse(M.songForEngine(song))); e.call('transport', { mode: 'PATTERN' }); e.call('play'); return e.play(secs); };

test('a song with no studio on a track goes to the engine as it is, byte for byte', async () => {
  for (const f of readdirSync(new URL('ui/songs/', root)).filter(x => x.endsWith('.json')).slice(0, 4)) {
    const s = window.S88Schema.migrate(JSON.parse(readFileSync(new URL('ui/songs/' + f, root), 'utf8')));
    assert.equal(Hosts.expand(s), s, f); assert.deepEqual([...window.S88Schema.validate(s)], [], f);
  }
});

test('an old song\'s rack is an instrument already', async () => {
  await init(); await mountRack('cabinet-15-bass', 1); const a = Hosts.at(M.song, 1);
  assert.equal(a.kind, 'rack'); assert.equal(M.song.tracks[1].host || null, null); assert.ok(Hosts.params(M.song, 1).length > 20);
  assert.equal(Hosts.at(M.song, 0), null);
});

for (const id of ['drone', 's85']) test(id + ' on a track: heard, saved, undone', async () => {
  await init(); const before = JSON.stringify(M.song);
  assert.ok(Doc.dispatch(Hosts.mountOps(M.song, 1, id), { label: 'INSTRUMENT' }));
  Doc.dispatch([O.set(['tracks', 1, 'patterns', 0, 'notes'], [n(0, 50, 16)])], { label: 'NOTES' });
  assert.deepEqual([...window.S88Schema.validate(M.song)], []);
  const sent = JSON.parse(M.songForEngine()); assert.deepEqual([...window.S88Schema.validate(sent)], [], 'what the engine gets is a whole song');
  const a = await play(M.song, 3); assert.ok(rms(a) > 0.01 && peak(a) < 0.99, id + ' ' + rms(a) + ' ' + peak(a));
  if (id === 's85') { const p = pitchOf(a.subarray(24000, 60000)); assert.ok(Math.abs(1200 * Math.log2(p.hz / 146.83)) < 25, 'D3 is ' + p.hz); }
  // saved and read again: the same sound, sample for sample
  const again = window.S88Schema.migrate(JSON.parse(JSON.stringify(M.song))); assert.deepEqual(await play(again, 3), a, 'the same after a reload');
  // and as a script
  const built = window.S88SongSpl.build((await (async () => { const s = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 }; let data; const r = await window.S88Spl.run(window.S88SongSpl.write(M.song), { song: () => M.song, here: () => ({}), has: () => true, check: () => [], whyNot: () => '', lib: () => null, exec: (c, q) => { data = q.value; return true; } }, s); assert.ok(r.ok, r.error); return data; })()));
  assert.deepEqual(clone(built.tracks[1].host), clone(M.song.tracks[1].host), 'its state through SPL');
  Doc.undo(); Doc.undo(); assert.equal(JSON.stringify(M.song), before);
});

test('two of one studio on two tracks differ, and a knob of one leaves the other', async () => {
  await init(); Doc.dispatch(Hosts.mountOps(M.song, 0, 's85').concat(Hosts.mountOps(M.song, 1, 's85')), { label: 'TWO' });
  const r = Hosts.setOps(M.song, 1, '0.0', 5); assert.equal(r.error, ''); Doc.dispatch(r.ops, { label: 'KNOB' });
  assert.notDeepEqual(M.song.tracks[0].host.state, M.song.tracks[1].host.state);
  const x = Hosts.expand(M.song); assert.notDeepEqual(x.tracks[0].patch.chip.wram, x.tracks[1].patch.chip.wram);
});

test('what the engine gives back is the song: its parts gone, its notes as they were played', async () => {
  await init(); Doc.dispatch(Hosts.mountOps(M.song, 1, 's85').concat([O.set(['tracks', 1, 'host', 'state', 'part'], 'ALL'), O.set(['tracks', 1, 'patterns', 0, 'notes'], [n(0, 45), n(8, 52)])]), { label: 'S85' });
  const x = clone(Hosts.expand(M.song)); assert.equal(x.tracks.length, M.song.tracks.length + 2);
  assert.equal(new Set([0, 1, 2].map(k => Hosts.partOf(1, k))).size, 3); assert.equal(Hosts.keysOf(1, 45).length, 3);
  const plain = g => { const c = clone(g); for (const q of c.tracks[1].patterns[0].notes) delete q.v; return c; }; // (the chip's keys play at a loudness of their own)
  assert.deepEqual(plain(Hosts.strip(x, M.song)), plain(M.song));
  x.tracks[1].patterns[0].notes.push({ ...n(12, Hosts.keysOf(1, 57)[0][1]) }); // (played in and recorded)
  assert.equal(Hosts.strip(x, M.song).tracks[1].patterns[0].notes[2].n, 57);
});

test('a full song says what is not heard, and stays a song', async () => {
  await init(); while (M.song.tracks.length < M.MAX_TRACKS) { const k = M.song.tracks.length; Doc.dispatch([O.set(['tracks'], M.song.tracks.concat([M.newTrack(k)])), O.set(['scenes'], M.song.scenes.map(s => ({ ...s, pats: s.pats.concat([0]) })))], { label: 'TRACK' }); }
  Doc.dispatch(Hosts.mountOps(M.song, 1, 's85').concat([O.set(['tracks', 1, 'host', 'state', 'part'], 'ALL')]), { label: 'S85' }); const x = Hosts.expand(M.song);
  assert.equal(x.tracks.length, M.MAX_TRACKS); assert.match(Hosts.noteOf(1), /2 of its 3 parts are not heard/); assert.deepEqual([...window.S88Schema.validate(clone(x))], []);
});

test('a rack\'s knob on one of the twelve: the same sound, then moved by a lane, an LFO and a hand under a held note', async () => {
  await init(); await mountRack('cabinet-15-bass', 1); Doc.dispatch([O.set(['tracks', 1, 'patterns', 0, 'notes'], [n(0, 33, 16)])], { label: 'N' });
  const bright = x => { let d = 0; for (let i = 1; i < x.length; ++i) d += (x[i] - x[i - 1]) ** 2; return Math.sqrt(d / x.length) / rms(x); };
  const cut = Hosts.params(M.song, 1).find(p => p.name === '904A LOW PASS CUTOFF'); assert.ok(cut, 'the cutoff');
  const was = await play(M.song, 1), a = Hosts.assignOps(M.song, 1, cut.key); assert.equal(a.error, undefined); assert.ok(Doc.dispatch(a.ops, { label: 'AUTOMATE' }));
  assert.equal(Hosts.slotNames(M.song, 1)[a.slot], '904A LOW PASS CUTOFF'); assert.ok(Math.abs(Hosts.params(M.song, 1).find(p => p.key === cut.key).value - cut.value) < 0.01);
  const now = await play(M.song, 1); assert.ok(Math.abs(rms(now) / rms(was) - 1) < 0.05 && Math.abs(bright(now) / bright(was) - 1) < 0.05, 'assigned, it sounds as it did');
  const lane = clone(M.song); lane.tracks[1].patterns[0].lanes = [{ dst: 'RACK 1', vals: Array(lane.tracks[1].patterns[0].len).fill(127), play: 'LOOP', on: 1, shape: 'STEP', intensity: 50 }];
  assert.ok(bright(await play(lane, 1)) > bright(now) * 1.3, 'a lane opens it');
  const lfo = clone(M.song); Object.assign(lfo.tracks[1].patch.lfo[0], { shape: 0, rate: 90, depth: 100 }); lfo.tracks[1].patch.mod = [M.route({ src: M.MOD_SRCS.findIndex(x => (x.name || x) === 'LFO 1'), dst: 'RACK 1', amt: 100 })];
  assert.notDeepEqual(await play(lfo, 1), now);
  const e = await engine(M.song); e.call('noteOn', 1, 33, 100); e.play(1); const dull = e.play(0.4), r = Hosts.setOps(M.song, 1, cut.key, cut.max * 0.5); assert.equal(r.ops.length, 1, 'no compiling'); Doc.dispatch(r.ops, { label: 'TURN' });
  assert.equal(e.call('setValues', [[['tracks', 1, 'patch', 'rack', a.slot], M.song.tracks[1].patch.rack[a.slot]]]), true); e.play(0.05); assert.ok(bright(e.play(0.4)) > bright(dull) * 1.3, 'under the held note');
  Doc.dispatch(Hosts.releaseOps(M.song, 1, cut.key).ops, { label: 'RELEASE' }); assert.ok(Math.abs(Hosts.params(M.song, 1).find(p => p.key === cut.key).value - cut.max * 0.5) < 0.1, 'taken off, it stays where it was put');
});

test('presets are scripts, there and back', async () => {
  await init(); await mountRack('cabinet-15-bass', 1); const a = Hosts.assignOps(M.song, 1, Hosts.params(M.song, 1).find(p => !p.why).key); Doc.dispatch(a.ops, { label: 'A' });
  Doc.dispatch([O.set(['tracks', 1, 'patterns', 0, 'notes'], [n(0, 33, 16)])], { label: 'N' }); const heard = await play(M.song, 1.5), src = Hosts.write(M.song, 1); assert.doesNotMatch(src, /"nodes":/, 'SPL, not JSON');
  const d = await Hosts.read(src); assert.equal(d.error, undefined); const p = Hosts.presetOps(M.song, 1, d.data); assert.equal(p.error, undefined); assert.ok(Doc.dispatch(p.ops, { label: 'PRESET' }));
  const back = await play(M.song, 1.5); assert.ok(Math.abs(rms(back) - rms(heard)) < 1e-4, rms(back) + ' ' + rms(heard));
  Doc.dispatch(Hosts.mountOps(M.song, 1, 'drone'), { label: 'D' }); const q = await Hosts.read(Hosts.write(M.song, 1)); assert.deepEqual(q.data.state, clone(M.song.tracks[1].host.state));
});

test('a studio with a song of its own: its tracks, programs and wave sets come with it, a scene a pattern', async () => {
  await init(); await mountRack('acid-pair', 1); Doc.dispatch([O.set(['tracks', 1, 'patterns', 0, 'notes'], [n(0, 36), n(4, 39)])], { label: 'N' }); const small = clone(M.song); 
  await init(); Doc.dispatch(Hosts.mountOps(M.song, 1, 'acid', { state: { play: 1, song: small } }), { label: 'ACID' });
  const x = clone(Hosts.expand(M.song)); assert.equal(x.tracks.length, M.song.tracks.length + 2); assert.deepEqual([...window.S88Schema.validate(x)], []); assert.ok(x.tables.some(q => q.design >= 0 && x.micro[q.design]));
  assert.ok(rms(await play(M.song, 2)) > 0.005, 'heard');
});

test('a studio beside the song: its steps and the song\'s undone in turn, the latest first, and only while it is there', async () => {
  await init(); const said = [], b = { history: [], future: [], step(back) { const e = (back ? b.history : b.future).pop(); (back ? b.future : b.history).push(e); said.push((back ? '-' : '+') + e.name); return e.name; } }, mine = name => { b.history.push({ name, when: Doc.tick() }); b.future.length = Doc.future.length = 0; }, song = bpm => Doc.dispatch([O.set(['bpm'], bpm)], { label: 'BPM ' + bpm });
  Doc.beside = b; song(101); mine('a'); song(102); mine('b');
  assert.deepEqual([Doc.undo(), Doc.undo(), Doc.undo()], ['b', 'BPM 102', 'a']); assert.equal(M.song.bpm, 101);
  assert.deepEqual([Doc.redo(), Doc.redo(), Doc.redo()], ['a', 'BPM 102', 'b']); assert.equal(M.song.bpm, 102);
  Doc.undo(); song(103); assert.equal(b.future.length, 0, 'a new edit: nothing to do again, there or here'); Doc.beside = null; assert.equal(Doc.undo(), 'BPM 103'); assert.equal(Doc.undo(), 'BPM 102'); assert.equal(b.history.length, 1); assert.deepEqual(said.slice(-1), ['-b']);
});

test('a studio\'s state kept by name, on no track, read again and let go', async () => {
  const D = window.S88DroneVoices, was = window.localStorage, m = new Map(); Object.defineProperty(window, 'localStorage', { value: { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }, configurable: true, writable: true });
  try { const s = D.preset('bronze'); s.voices[0].fine = 1.23; assert.equal(Hosts.saveState('NIGHT', 'drone', s), ''); const [x] = Hosts.saved(); assert.equal(x.name, 'NIGHT'); const d = await Hosts.read(x.src); assert.deepEqual(clone(D.state(d.data.state)), clone(s)); Hosts.forget('NIGHT'); assert.equal(Hosts.saved().length, 0); }
  finally { Object.defineProperty(window, 'localStorage', { value: was, configurable: true, writable: true }); }
});
