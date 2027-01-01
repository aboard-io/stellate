// The STELLATE 85 as a whole instrument in a rack (src/stellate88/UnitEighty.cpp, ui/os/core/lab-s85.js, rack-tracks.js): its four parts
// are the engine's own tracks, lent to the rack. It plays its piece where the song is, as loud and as it is by itself on four tracks:
// stop, a jump and a rest are followed. It is one of the eight machines of a song, and is refused when four tracks are not free.
import assert from 'node:assert/strict';
import test from 'node:test';
import { A, C, Doc, Hosts, M, MC, O, R, SR, clone, engine, init, mountRack, peak, rms } from './hosts-kit.mjs';
const W = window.S88Wholes, L = window.S88RackLabs, D = window.S88S85, T = window.S88RackTracks, E = window.S88Edits;
const design = () => M.song.micro[R.rackAt(M.song, 1).design], graph = () => design().graph, box = (i = 0) => W.list(graph()).filter(x => x.whole.id === 'eightyfive')[i], state = (i = 0) => L.s85.state(box(i)), name = (i = 0) => box(i).node.mod;
const face = (set, i = 0) => C.exec('rack.face', { name: name(i), set }), inside = (run, args, i = 0) => C.exec('rack.inside', { name: name(i), run, args });
const put = async (n = 3) => { await init(n); await mountRack('stellate-85', 1); await C.exec('track.select', { t: 1 }); };
const start = async (song = Hosts.expand(M.song)) => { const e = await engine(song); e.call('transport', { mode: 'PATTERN' }); return e; }, going = async song => { const e = await start(song); e.call('play'); return e; };
const db = x => 20 * Math.log10(rms(x) + 1e-9), like = (a, b) => { let s = 0; for (let i = 0; i < a.length; ++i) s += a[i] * b[i]; return s / a.length / rms(a) / rms(b); };
/** the same piece as four tracks of the song, as its own page's KEEP puts them, each going round the chain as one long pattern */
const four = async piece => { await init(3); Doc.dispatch(D.keep(piece, M.song, O, E).ops, { label: 'K' }); const s = clone(Hosts.expand(M.song)), long = window.S88Lab85.tracks(L.s85.state({ node: { config: { state: { piece } } } })); long.forEach((t, k) => { s.tracks[3 + k].patterns = clone(t.patterns); }); s.scenes.forEach(q => { for (let k = 3; k < 7; ++k) q.pats[k] = 0; }); return s; };
const wire = async (...l) => { const g = clone(graph()); for (const [n, w] of l) { if (n) g.nodes.push({ x: 0, y: 0, p: {}, ...n }); for (const q of w) { if (q.cut) g.wires = g.wires.filter(z => z.to !== q.cut); else R.wire(g, MC.NODES, q); } } const r = R.editOps(M.song, R.rackAt(M.song, 1), g); assert(!r.error, r.error); Doc.dispatch(r.ops, { label: 'CORD' }); };
const out = () => graph().nodes.find(n => n.type === 'OUT').id;

const full = () => { const s = clone(Hosts.expand(M.song)); s.tracks[1].level = 100; return s; }; // (its strip, out of the way)

test('it plays its piece with the song, as four tracks of its own do, and no key is down', async () => {
  await put(); const piece = clone(state().piece), s = full(); assert.equal(s.tracks.length, 7); assert.equal(M.song.tracks.length, 3);
  const parts = s.tracks.slice(3); assert.deepEqual(parts.map(t => [t.joins, t.lent, t.patterns.length, t.patterns[0].len, t.patterns[0].clock]), Array(4).fill([1, 1, 1, 128, 'FREE']));
  const mine = (await going(s)).play(9), its = (await going(await four(piece))).play(9); assert(rms(mine) > .01 && Math.abs(db(mine) - db(its)) < .5, db(mine) + ' and ' + db(its)); assert(like(mine, its) > .97, 'the same sound: ' + like(mine, its));
});

test('each part is as loud as its own track, and its volume and mute are its strip\'s', async () => {
  const names = ['chip', 'fm', 'speech', 'drums'];
  for (const [k, level] of [[0, 15], [1, 9], [2, 15], [3, 12]]) {
    await put(); await face({ ...Object.fromEntries(names.map((n, i) => [n + '.mute', i === k ? 0 : 1])), [names[k] + '.level']: level }); const mine = (await going(full())).play(9), its = (await going(await four(clone(state().piece)))).play(9);
    assert(rms(mine) > .001 && Math.abs(db(mine) - db(its)) < .5, names[k] + ': ' + db(mine) + ' and ' + db(its)); assert(like(mine, its) > .95, names[k] + ': ' + like(mine, its));
  }
  await put(); await face(Object.fromEntries(names.map(n => [n + '.mute', 1]))); assert(peak((await going()).play(2)) < 1e-4, 'all four muted');
});

test('stop lets what sounds die away, a jump is where the song is, and a rest is a rest', async () => {
  await put(); let e = await start(); assert(peak(e.play(1)) < 1e-6, 'nothing before the song runs'); e.call('play'); assert(rms(e.play(3)) > .01); e.call('stop'); e.play(4); assert(peak(e.play(1)) < 1e-4, 'and then it is still'); e.call('play'); assert(rms(e.play(1)) > .01, 'and it goes on');
  // a jump forward and one back, in a song of eight bars with two scenes of the same: what four tracks of their own play there
  const bar = 240 / M.song.bpm, bars = s => { s.scenes = [s.scenes[0], clone(s.scenes[0])]; s.sections = [0, 1].map(k => ({ ...clone(s.sections[0] || {}), scene: k, bars: 4, reps: 1, repeat: 1 })); return s; }, piece = clone(state().piece), mine = bars(full()), its = bars(await four(piece));
  const jumps = async song => { const q = await engine(song); q.call('transport', { mode: 'SONG' }); q.call('play'); q.play(.7); q.call('locate', { bar: 5 }); const on = q.play(2 * bar); q.call('locate', { bar: 1 }); return [on, q.play(2 * bar)]; }, [a, b] = [await jumps(mine), await jumps(its)];
  for (const k of [0, 1]) assert(rms(a[k]) > .01 && like(a[k], b[k]) > .93, 'jump ' + (k + 1) + ': ' + like(a[k], b[k])); assert(like(a[0], a[1]) < .9, 'another place in the piece');
  // (a scene does not start the piece again: bar 5 is the second pattern's, played straight on from the first)
  const through = async song => { const q = await engine(song); q.call('transport', { mode: 'SONG' }); q.call('play'); q.play(3.5 * bar); return q.play(2 * bar); }; assert(like(await through(mine), await through(its)) > .93, 'and from one scene to the next');
  const s = bars(full()); s.scenes[1].pats = s.scenes[1].pats.map((p, i) => (i === 0 || i === 2 ? p : -1)); await put(); M.song.scenes; const g = await engine(s); g.call('transport', { mode: 'SONG' }); g.call('play'); const one = g.play(4 * bar), hush = g.play(4 * bar); assert(rms(one) > .01); assert(rms(hush.subarray(hush.length >> 1)) < rms(one) * .02, 'it rests');
});

test('a scene that rests the track rests its four parts, and the patterns can go with the track\'s', async () => {
  await put(); const s0 = clone(M.song); s0.scenes = [s0.scenes[0], { ...clone(s0.scenes[0]), id: 'rest' }]; s0.scenes[1].pats[1] = -1; s0.scenes[0].pats[1] = 0; s0.sections = s0.scenes.map(q => ({ ...clone(s0.sections[0]), scene: String(q.id) })); Doc.load(s0); assert.deepEqual(Hosts.expand(M.song).scenes.map(q => q.pats.slice(3)), [[0, 0, 0, 0], [-1, -1, -1, -1]]);
  await C.exec('pattern.new', {}); await C.exec('pattern.new', {}); assert(M.song.tracks[1].patterns.length >= 3); await face({ plays: 'PATTERNS' }); const x = Hosts.expand(M.song), p = state().piece.pats; assert.deepEqual(x.tracks[3].patterns.map(q => q.notes.length), M.song.tracks[1].patterns.map((_, i) => p[i % 2].notes[0].length)); assert.equal(x.tracks[3].cur, M.song.tracks[1].cur); assert.equal(x.tracks[3].patterns[0].clock || '', '');
});

test('its face is one command, one Undo, and goes with the song; its acts are the lab\'s', async () => {
  await put(); const was = clone(graph()), depth = Doc.history.length; await face({ chip: 'BELL', 'fm.level': 6, part: 'ALL' }); assert.equal(state().piece.tracks[0].code, D.codeOf(0, 'BELL')); assert.equal(state().piece.tracks[1].level, 6); assert.equal(state().part, 'ALL'); assert.equal(Doc.history.length, depth + 1); Doc.undo(); assert.deepEqual(graph(), was); Doc.redo();
  await inside('s85.fm', { digit: 2, value: 'C' }); assert.equal(state().piece.tracks[1].code[1], 'C'); await inside('s85.notes', { pattern: 1, part: 'CHIP', value: [{ s: 0, n: 60, l: 4 }] }); assert.deepEqual(state().piece.pats[0].notes[0], [{ s: 0, n: 60, l: 4 }]);
  const Store = window.S88LabStore, now = clone(state()); now.piece.chain = [1, 0, 1]; now.piece.pats[1].notes[3] = []; now.piece.tracks[3].code = '11111112'; const acts = Store.acts('s85', state(), now); await face({ acts }); assert.deepEqual(clone(state()), clone(L.s85.state({ node: { config: { state: now } } })));
  assert.equal(await face({ chip: 'NO SUCH SOUND' }), false); assert.equal(await inside('s85.keep', {}), false); assert.equal(await face({ nothing: 1 }), false);
  const saved = JSON.parse(JSON.stringify(M.song)), told = clone(state()); await init(3); Doc.load(saved); assert.deepEqual(clone(state()), told); assert.equal(Hosts.expand(M.song).tracks.length, 7); const e = await engine(Hosts.expand(M.song)); assert.equal(Hosts.shrink ? 3 : 3, M.song.tracks.length); assert(e);
});

test('two in one rack are two, each with its own piece; nine of them, or no room for four tracks, is refused in words', async () => {
  await put(); assert.notEqual(await C.exec('rack.module', { def: { whole: 'eightyfive' } }), false, A.rackError); await face({ piece: { ...clone(state(1).piece), name: 'OTHER', chain: [1] } }, 1); assert.equal(state(0).piece.name, 'ONE BOX'); assert.equal(state(1).piece.name, 'OTHER'); await face(Object.fromEntries(['chip', 'fm', 'speech', 'drums'].map(n => [n + '.mute', 1])), 0);
  let x = Hosts.expand(M.song); const heard = T.eighties(M.song, 1).filter(n => graph().wires.some(w => w.from.startsWith(W.headOf(n) + '.o_'))).length; assert.equal(x.tracks.length, 3 + 4 * heard);
  const g = clone(graph()), end = out(); g.wires = g.wires.filter(w => w.to !== end); ['left', 'right'].forEach((o, i) => { const id = 'mix' + i; g.nodes.push({ id, type: 'ADD', mod: 'MIX', x: 0, y: 0, p: {} }); [0, 1].forEach(k => R.wire(g, MC.NODES, { from: W.headOf(box(k).node) + '.o_' + o, out: 0, to: id, in: k })); R.wire(g, MC.NODES, { from: id, out: 0, to: end, in: i }); });
  const r = R.editOps(M.song, R.rackAt(M.song, 1), g); assert(!r.error, r.error); Doc.dispatch(r.ops, { label: 'BOTH' }); x = Hosts.expand(M.song); assert.equal(x.tracks.length, 11); assert.equal(x.tracks[3].patterns[0].len, 128); assert.equal(x.tracks[7].patterns[0].len, 64); assert.equal(T.count(M.song), 2);
  const e = await going(); assert(rms(e.play(3)) > .01, 'the second is heard'); await face({ 'chip.mute': 1, 'fm.mute': 1, 'speech.mute': 1, 'drums.mute': 1 }, 1); assert(peak((await going()).play(2)) < 1e-4, 'and nothing else is');
  // the ninth of a song
  await init(8); for (let t = 0; t < 4; ++t) await mountRack('stellate-85', t); assert.equal(T.full(M.song), ''); assert.equal(Hosts.expand(M.song).tracks.length, 24); await mountRack('stellate-85', 4); await mountRack('stellate-85', 5); assert.equal(Hosts.expand(M.song).tracks.length, 32); assert.equal(T.full(M.song), '');
  const had = clone(M.song); await C.exec('track.select', { t: 6 }); await mountRack('stellate-85', 6); assert.deepEqual(clone(M.song.tracks[6].patch), had.tracks[6].patch, 'a seventh has no four tracks left'); assert.match(window.S88L10n.t('rack-tracks-room', { most: 32 }), /STELLATE 85 is four/);
  await C.exec('track.select', { t: 5 }); assert.equal(await C.exec('rack.module', { def: { whole: 'eightyfive' } }), false); 
});

test('the keys play the part that is chosen, and let it go; a cord in GATE plays one note', async () => {
  await put(); await face({ part: 'CHIP', chip: '14031AF3' }); let e = await start(); e.call('noteOn', 1, 69, 100); e.play(.3); const held = e.play(.6); assert(rms(held) > .005, 'the song not running: ' + rms(held)); const hz = (await import('./hosts-kit.mjs')).pitchOf(held, 200, 900); assert(Math.abs(hz.hz - 440) < 8, hz.hz); e.call('noteOff', 1, 69); e.play(2); assert(peak(e.play(.5)) < 1e-4, 'and it is let go');
  // a chord, on a track that plays several notes, one key of it let go; and drums, from C1
  Doc.dispatch([O.set(['tracks', 1, 'mode'], 0)], { label: 'POLY' }); e = await start();
  e.call('noteOn', 1, 60, 100); e.call('noteOn', 1, 67, 100); e.play(.5); const both = rms(e.play(.4)); e.call('noteOff', 1, 67); e.play(1.5); const one = rms(e.play(.4)); assert(one > .003 && one < both * .95); e.call('noteOff', 1, 60); e.play(2); assert(peak(e.play(.3)) < 1e-4);
  await face({ part: 'DRUMS' }); e = await start(); e.call('noteOn', 1, 36, 100); assert(rms(e.play(.2)) > .005, 'a kick'); e.call('noteOff', 1, 36); e.play(3); e.call('noteOn', 1, 62, 100); const pad = e.play(.2); assert(rms(pad) > .0005, 'and the pads go round'); 
  await face({ part: 'ALL' }); e = await start(); e.call('noteOn', 1, 60, 100); assert(rms(e.play(.4)) > .01); e.call('noteOff', 1, 60);
  // its notes in the track's own pattern, over the piece
  await face({ part: 'CHIP', ...Object.fromEntries(['fm', 'speech', 'drums'].map(n => [n + '.mute', 1])) }); await face({ piece: D.blank() }); assert(peak((await going()).play(1)) < 1e-4, 'an empty piece'); const s = clone(M.song); s.tracks[1].patterns[0].notes = [M.note({ s: 0, n: 60, l: 4, v: 100 })]; Doc.load(s); assert(rms((await going()).play(.5)) > .003, 'the pattern plays it');
  const head = W.headOf(box().node); await wire([{ id: 'one', type: 'NUMBER', p: { v: 1 } }, [{ from: 'one', out: 0, to: head + '.i_gate', in: 0 }]]); const t = clone(M.song); t.tracks[1].patterns[0].notes = []; Doc.load(t); e = await start(); assert(rms(e.play(1)) > .003, 'a gate that is up holds a note');
});

test('each part has a jack of its own, and the engine keeps to the memory it took when the song was read', async () => {
  await put(); const head = W.headOf(box().node), end = out(); await wire([null, [{ cut: end }, { from: head + '.o_drums', out: 0, to: end, in: 0 }, { from: head + '.o_drums', out: 0, to: end, in: 1 }]]); const drums = (await going()).play(4); await face({ 'drums.mute': 1 }); assert(rms(drums) > .003); assert(peak((await going()).play(2)) < 1e-4, 'only DRUMS is on that cord');
  await put(); const block = async size => { const e = await start(); e.call('play'); return e.stereo(3, size).l; }; const a = await block(128), b = await block(32); assert(like(a.subarray(0, b.length), b.subarray(0, a.length)) > .97, 'the same in blocks of another size: ' + like(a.subarray(0, b.length), b.subarray(0, a.length)));
});
