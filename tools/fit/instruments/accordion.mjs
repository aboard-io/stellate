// THE FIT's accordion (docs/FIT.md): the free reed ACCORDION (FreeReed.cpp, FitTables.h's FREE rows) against the first
// take of each key of the recorded accordion. The preset's two banks sound, as they do in the song. The keys the audit
// of General MIDI holds out (57, 64, 70: tools/fit/audit.mjs) are held out here too.
import { referenceRoot } from '../../reference-root.mjs';
import { join } from 'node:path';
import { presetOp } from './brass.mjs';

const NAMES = ['accordion', 'harmonica', 'reedorgan', 'melodica'];
export default {
  name: 'accordion', kind: 'phys', table: 'FREE', modelNames: NAMES, models: [0], waveOffset: 13,
  range: { 0: [42, 93] }, op: { 0: presetOp('Accordion, model') },
  ref: join(referenceRoot, 'organs/accordion-tinysol/Keyboards/Accordion'),
  recordings: [{ match: /^Acc-ord-[A-G]#?\d-(pp|mf|ff)-N-N\.wav$/, model: 0 }],
  heldOut: n => [57, 64, 70].includes(n.key),
  params: [
    { name: 'REST', line: true, rail: [-1.2, 1.2] },              // the tongue's rest over its slot
    { name: 'THICK', rail: [0.2, 1.8] },                          // the slot's depth
    { name: 'LEAK', fitp: 'leakw', rail: [0, 0.2] },              // the leak round its edges
    { name: 'SIZE', line: true, rail: [0.4, 2.5] },               // its swing fully blown
    { name: 'GROW', rail: [0.04, 0.5] },                          // how soon it is swinging
    { name: 'MASS', line: true, rail: [1, 60], log: true },       // the air's own mass in the slot
    { name: 'CUT', rail: [0.5, 12], log: true },                  // how much sooner the flow is cut off than it rises
  ],
  play: [
    { name: 'play.breath.ff', rail: [70, 127], x0: 120 },
    { name: 'play.breath.mf', rail: [50, 127], x0: 100 },
    { name: 'play.breath.pp', rail: [30, 127], x0: 75 },
  ],
  gesture: n => ({ breath: 'play.breath.' + n.dyn, attack: Math.max(3, n.attackMs ?? 24), vel: 100 }),
  maxNotes: 45,
  cpu: { nsPerSample: 90, slack: 1.2 },
  tests: [],
};
