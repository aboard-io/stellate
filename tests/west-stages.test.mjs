// The 208's sequencer in its own rack: every note starts at stage 1, and no stage is missed or held for two pulses. Its
// counter is an oscillator, and a rack's oscillators run free (JUICE): this one is told to keep time (VCO's STEADY).
// Read as the lamps are, from inside the voice (src/stellate88/RackLook.h).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as K from './hosts-kit.mjs';
const require = createRequire(import.meta.url);
for (const f of ['rack-signals', 'rack-looks', 'rack-faces']) require('../ui/kit/' + f + '.js');
const { S88RackFaces: F, S88RackLooks: L, S88RackCase: C, S88Racks: R } = window, RACK = 8;

await K.init(1);
await K.mountRack('west-208', 0);
const song = K.clone(K.M.song), at = R.rackAt(song, 0), entry = song.micro[at.design], g = entry.graph;
const rack = g.case ? C.faces(g) : R.rackOf(g);
const lamps = rack.modules.flatMap(m => F.lamps(m, g).map(l => ({ ...l, module: m.name })));
const plan = L.plan(entry, lamps), got = { lo: 0, hi: 0, last: 0 };
const stages = lamps.map((l, i) => i).filter(i => /208 SEQ/.test(lamps[i].module) && lamps[i].kind === 'stage');
assert.equal(stages.length, 5, 'a lamp for each stage');

for (const juice of [50, 100]) for (const note of [45, 53, 60]) {
  entry.juice = g.juice = juice;
  const e = await K.engine(K.Hosts.expand(song)), tap = e.call('tapWatch', 0, 0, -1, RACK);
  e.call('rackLook', 7, 0, at.op, plan.size, plan.asks);
  const read = () => {
    const b = Uint8Array.from(atob(e.call('tapPack', tap.id)), c => c.charCodeAt(0)), v = new DataView(b.buffer);
    return b[6] & 1 ? Array.from({ length: v.getUint32(8, true) }, (_, i) => v.getFloat32(24 + 4 * i, true)) : null;
  };
  e.call('noteOn', 0, note, 100);
  // which stage is lit, 30 ms at a time, and for how long
  const runs = [];
  for (let k = 0; k < 400; ++k) {
    e.play(0.03);
    const f = read(), on = f ? stages.findIndex(i => L.engine(f, plan.at[i], got) && got.last > 0.5) : -1;
    if (on < 0) continue;
    if (runs.at(-1)?.on === on) ++runs.at(-1).long; else runs.push({ on, long: 1 });
  }
  const what = 'key ' + note + ', juice ' + juice;
  assert(runs.length > 50, what + ': it steps');
  assert.deepEqual(runs.map(r => r.on), runs.map((_, k) => k % 5), what + ': in order, from stage 1');
  const longest = Math.max(...runs.map(r => r.long)), usual = runs.map(r => r.long).sort((a, b) => a - b)[runs.length >> 1];
  assert(longest < 1.6 * usual, what + ': none held for two pulses: ' + longest + ', ' + usual);
}
console.log('west 208: every note from stage 1, in order');
process.exit(0);
