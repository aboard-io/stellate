// The four complex voices as racks (docs/COMPLEX-VOICES.md): Bellwether, Roundelay, Brigade and Spindrift, sixteen presets of each, as
// the page mounts them, through the browser's engine. What their units do by themselves is tests/complexvoices.cpp's.
//   S88_ENGINE_DIR=build/mine node tests/complex-voices.test.mjs      (ONLY=brigade for one of them, SAY=1 for figures)
import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync } from 'node:fs';
import { A, C, Hosts, M, R, SR, engine, init, mountRack, peak, rms, root } from './hosts-kit.mjs';
const W = window.S88Wholes, IDS = ['bellwether', 'roundelay', 'brigade', 'spindrift'].filter(id => !process.env.ONLY || id === process.env.ONLY);
const files = id => readdirSync(new URL('ui/spl/racks/', root)).map(f => f.replace('.spl', '')).filter(f => f === id || f.startsWith(id + '-'));
const graph = () => M.song.micro[R.rackAt(M.song, 1).design].graph;
const has = await (async () => { const e = await engine(M.song); return id => (e.call('net.units') || []).some(u => u.name === id); })();

for (const id of IDS) {
  const skip = has(id) ? false : 'this engine was built before ' + id;
  test(id + ': sixteen presets, each heard, none clipped, none stuck', { skip }, async () => {
    const list = files(id); assert.equal(list.length, 16);
    for (const f of list) {
      await init(2); const b = await mountRack(f, 1), song = Hosts.expand(M.song), n = b.notes[0].n; assert(b.notes.length > 0, f + ' has a line of its own');
      const e = await engine(song); e.call('noteOn', 1, n, 100); const x = e.play(1.6), top = peak(x), loud = rms(x); e.call('noteOff', 1, n);
      const t = process.cpuUsage().user; const { l, r } = e.stereo(1); const ms = (process.cpuUsage().user - t) / 1000;
      if (process.env.SAY) console.log(f.padEnd(28), 'peak', top.toFixed(3), 'rms', loud.toFixed(4), 'cpu', (ms / 10).toFixed(1) + '%');
      assert(loud > .003, f + ' is heard: ' + loud); assert(top < 1, f + ' is not clipped: ' + top); assert([...l, ...r].every(Number.isFinite), f);
    }
  });
  test(id + ': the same sound whatever the size of the block', { skip }, async () => {
    await init(2); const b = await mountRack(id, 1), song = Hosts.expand(M.song), say = async size => { const e = await engine(song); e.call('noteOn', 1, b.notes[0].n, 100); return e.stereo(.5, size); };
    const one = await say(128), two = await say(64); let far = 0; for (let i = 0; i < one.l.length; ++i) far = Math.max(far, Math.abs(one.l[i] - two.l[i]), Math.abs(one.r[i] - two.r[i])); assert(far < 1e-4, id + ': ' + far);
  });
  test(id + ': its knobs, its jacks, and a cord from another module', { skip }, async () => {
    await init(2); await mountRack(id, 1); await C.exec('track.select', { t: 1 }); const w = W.list(graph())[0]; assert.equal(w.whole.id, id);
    const units = window.S88NetUnits.get(id), key = k => W.headOf(w.node) + '.i_' + k + '.v', of = k => Hosts.params(M.song, 1).find(p => p.key === key(k));
    for (const i of units.in) if (!i.audio || i.name === 'cross') assert(of(i.name), i.name + ' is a knob of the track\'s');
    for (const j of w.whole.jacks) assert(units.in.some(i => i.name === j.port), j.name); for (const [o] of w.whole.outs) assert(units.out.some(q => q.name === o), o);
    assert.equal(new Set(Hosts.params(M.song, 1).filter(p => p.slot >= 0).map(p => p.slot)).size, 12, 'twelve of them are ridden'); // (eight of those stand first as well, by the names on its card)
    await C.exec('track.knob', { t: 1, key: key('volume'), value: 0 }); const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, 60, 100); assert(peak(e.play(.4)) < 1e-3, 'its volume at nothing is silence');
    await C.exec('edit.undo', {}); assert.notEqual(await C.exec('rack.module', { def: { whole: 'walnut' } }), false, A.rackError); assert.equal(W.list(graph()).length, 2, 'and another instrument stands beside it');
  });
}
