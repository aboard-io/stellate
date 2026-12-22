// A RACK'S KNOB TURNED WHILE IT SOUNDS: each step goes to the engine as the few numbers that changed, not as the song
// (which held the audio thread for longer than a block lasts), and the sound moves with no click.
import assert from 'node:assert/strict';
import { M, engine, init, mountRack, clone, R } from './hosts-kit.mjs';
const NODES = window.S88Micro.NODES, RACKS = process.argv.slice(2).length ? process.argv.slice(2) : ['west-cabinet-bell', 'west-208', 'cabinet-15', 'matrix-cabinet-bass'];
// the sharpest corner in a wave (its third difference): a click is far over what the sound has by itself
const corner = x => { let m = 0; for (let i = 3; i < x.length; ++i) m = Math.max(m, Math.abs(x[i] - 3 * x[i - 1] + 3 * x[i - 2] - x[i - 3])); return m; };
let turned = 0;
for (const id of RACKS) {
  await init(2); await mountRack(id, 0);
  const base = clone(M.song), at = R.rackAt(M.song, 0), e = base.micro[at.design];
  const knobs = e.graph.nodes.flatMap(n => Object.entries(n.p || {}).filter(([k, v]) => typeof v === 'number' && v && n.knobs && n.knobs[k]).map(([k, v]) => ({ id: n.id, name: k, v })));
  const step = Math.max(1, Math.floor(knobs.length / 10));
  const play = async k => {
    const eng = await engine(clone(base)), out = []; let was = base; eng.midi(0x90, 45, 100); eng.play(0.4);
    for (let s = 1; s <= 12; ++s) {
      if (k) {
        const now = { ...base, micro: base.micro.slice() }, g = clone(e.graph); R.param(g, NODES, { id: k.id, name: k.name, value: k.v * (1 - 0.04 * s) });
        const r = R.editOps(base, at, g, { gain: true, quick: true }); if (r.error) return null; now.micro[at.design] = r.entry;
        const edits = M.editsBetween(was, now); assert(edits && edits.length && edits.length < 40, id + ' ' + k.id + '.' + k.name + ': a few numbers, not the song'); was = now;
        assert.equal(eng.call('setValues', clone(edits)), true, 'the engine takes them');
      }
      out.push(...eng.play(0.05));
    }
    return out;
  };
  const still = corner(await play(null));
  for (let i = 0; i < knobs.length; i += step) { const x = await play(knobs[i]); if (!x) continue; ++turned; assert(x.every(Number.isFinite)); const c = corner(x); assert(c < still * 2 + 2e-3, `${id} ${knobs[i].id}.${knobs[i].name} clicks: ${c.toFixed(4)}, still ${still.toFixed(4)}`); }
  // where it comes to rest is where a song that began there is: the same program, and a cable goes as a part of the design
  const g = clone(e.graph), w = g.wires.pop(); if (!w) continue; const r = R.editOps(base, at, g); if (r.error) continue;
  const now = { ...base, micro: base.micro.slice() }; now.micro[at.design] = r.entry; const edits = M.editsBetween(base, now); assert(edits && edits.length <= 64);
  const a = await engine(clone(base)), b = await engine(clone(now)); assert.equal(a.call('setValues', clone(edits)), true);
  a.midi(0x90, 45, 100); b.midi(0x90, 45, 100); const x = a.play(0.4), y = b.play(0.4); assert(x.some(v => v) === y.some(v => v), 'a cable out: both sound, or neither');
}
console.log('racks: ' + turned + ' knobs turned under a held note, no click, no whole song sent'); process.exit(0);
