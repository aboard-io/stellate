// A rod in the room turns a knob of a rack (docs/ROOM-SYNTHS.md): a cam at a synth moves the rack's own knob, whichever it is and whatever rack
//   S88_ENGINE_DIR=build/mine node tests/table/synth-rod.test.mjs      (SAY=1 for figures)
import test from 'node:test';
import assert from 'node:assert/strict';
import { C, Hosts, M, engine, init, mountRack, peak, rms } from '../hosts-kit.mjs';
const T = window.S88Tabletop, table = () => M.song.tracks.find(x => x.host?.id === 'tabletop').host.state, cam = () => table().things.find(t => t.kind === 'cam'), synth = () => table().things.find(t => t.kind === 'synth');
/** how bright a sound is: its steps from sample to sample against itself */
const bright = x => { let d = 0, a = 0; for (let i = 1; i < x.length; ++i) { d += (x[i] - x[i - 1]) ** 2; a += x[i] ** 2; } return Math.sqrt(d / (a || 1)); };
/** a rack in the room, and a cam whose rod ends at it and pushes THROW */
const stage = async (id, set) => {
  await init(2); await mountRack(id, 1); assert.notEqual(await C.exec('stand.put', { t: 1, kind: 'synth', x: 0, y: 0 }), false);
  const box = synth().box; assert.notEqual(await C.exec('tabletop.add', { kind: 'cam', x: -box[0] / 2 - 60, y: 0 }), false);
  for (const [key, value] of Object.entries({ COUNT: 100, SHAPE: 100, SPRING: 100, LEVEL: 0, ...set })) await C.exec('tabletop.set', { slot: cam().slot, key, value });
  const q = T.leans(table(), cam()), x = cam().x + (-box[0] / 2 - q.x) + 1; await C.exec('tabletop.move', { slot: cam().slot, x, y: 0 });
  await C.exec('tabletop.add', { kind: 'mainspring', x: x - 5.8 - T.rim(cam()), y: 0 }); for (const key of ['TICK', 'BEAT']) await C.exec('tabletop.set', { slot: table().things.find(t => t.kind === 'mainspring').slot, key, value: 0 }); // (what turns it, and is silent)
  await C.exec('tabletop.room', { mix: 0 });
};
/** each fifth of a second of a held note: how loud and how bright it is, and how far the rod has the knob */
const heard = async (secs = 4, note = 48) => { const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, note, 100); const l = []; e.call('play'); for (let i = 0; i < secs * 5; ++i) { const x = e.play(.2), s = e.status().tabletop.things[synth().slot]; l.push({ loud: rms(x), bright: bright(x), told: s, peak: peak(x) }); } return l; };
/** how much of K there is while the rod is out, against while it is in */
const moved = (l, k) => { const mean = a => a.reduce((n, q) => n + q[k], 0) / a.length, far = l.slice(3).map(q => [Math.abs(q.told[5]), q]), most = Math.max(...far.map(q => q[0])); const out = far.filter(q => q[0] > most * 0.8), back = far.filter(q => q[0] < most * 0.2); assert(out.length && back.length, 'the rod goes out and back: ' + far.map(q => q[0].toFixed(2)).join(' ')); return mean(out.map(q => q[1])) / mean(back.map(q => q[1])); };

for (const id of ['taproot', 'cabinet-35', 'matrix-cabinet']) test(id + ': a cam opens and shuts its filter', async () => {
  await stage(id, { THROW: 75 }); const key = synth().knob; assert(key, 'it has a knob for a rod from the start'); const on = T.leans(table(), cam()); assert.equal(on.slot, synth().slot); assert.equal(on.key, key);
  const t0 = Date.now(), s = Hosts.expand(M.song), ms = Date.now() - t0, op = s.tracks[1].patch.ops.find(o => o.turn); assert(op, 'the engine is told of the knob'); assert.equal(op.turn.moves[0][1].length, 25);
  const other = Hosts.params(M.song, 1).filter(q => q.node && q.slot < 0 && q.key !== key && q.max > q.min)[3]; await C.exec('track.knob', { t: 1, key: other.key, value: (other.min + other.max) / 2 }); const t1 = Date.now(), again = Hosts.expand(M.song).tracks[1].patch.ops.find(o => o.turn), ms1 = Date.now() - t1; await C.exec('edit.undo', {}); assert.deepEqual(again.turn, op.turn, 'another knob changes nothing of it');
  const l = await heard(6), by = moved(l, 'bright'); if (process.env.SAY) console.log(id, key, 'made in', ms, 'ms, after another knob', ms1, 'ms,', op.turn.moves.length, 'numbers move; brighter by', by.toFixed(2), l.map(q => q.bright.toFixed(3) + ':' + q.told[5].toFixed(2)).join(' '));
  assert(l.every(q => q.peak < 3.9)); assert(by > 1.1, 'the rod out it is brighter: ' + by);
});
test('taproot: with the rod at rest the knob is where the song has it, and any other knob can be chosen', async () => {
  await stage('taproot', { THROW: 50 }); const a = await heard(1.6); await C.exec('stand.leave', { t: 1 }); await C.exec('stand.by', { slot: synth().slot, track: 1 }); await C.exec('stand.knob', { slot: synth().slot }); const b = await heard(1.6);
  for (let i = 2; i < a.length; ++i) assert(Math.abs(a[i].loud / b[i].loud - 1) < 0.05, `${a[i].loud} and ${b[i].loud}`);
  const p = Hosts.params(M.song, 1).find(q => /VOLUME/.test(q.name) && q.node); assert.notEqual(await C.exec('stand.knob', { slot: synth().slot, key: p.name }), false); assert.equal(synth().knob, p.key);
  await C.exec('tabletop.set', { slot: cam().slot, key: 'THROW', value: 0 }); const l = await heard(6); if (process.env.SAY) console.log('volume', l.map(q => q.loud.toFixed(4)).join(' ')); assert(moved(l, 'loud') < 0.7, 'its volume goes down with the rod: ' + moved(l, 'loud'));
  await C.exec('edit.undo', {}); await C.exec('edit.undo', {}); assert.notEqual(synth().knob, p.key, 'and undone'); assert.equal(C.when('stand.knob', { slot: synth().slot, key: 'NO SUCH' }), false);
});
test('played from the start again, the rod is as far out as in a fresh engine: nothing is left of where it was', async () => {
  await stage('taproot', { THROW: 75 }); const song = Hosts.expand(M.song), out = e => e.status().tabletop.things[synth().slot][5], e = await engine(song), fresh = await engine(song); let far = 0;
  e.call('play'); for (let i = 0; i < 60 && far < .2; ++i) { e.play(.05); far = Math.abs(out(e)); } assert(far >= .2, 'the rod is out: ' + far); e.call('stop'); e.play(.05); assert(Math.abs(out(e)) > .1, 'stopped, it stays where it lies, and so does the knob');
  for (const q of [e, fresh]) { q.call('play'); q.play(.05); } assert(Math.abs(out(e) - out(fresh)) < .02, `${out(e)} and ${out(fresh)}`);
});
