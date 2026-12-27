// How large a synth is in the song is how large its body is made: every instrument in one piece by the table in ui/os/app/stand.js, every other
// rack by its modules. The day a synth is new in the racks, this says so: --write writes the table again
//   node tests/table/synth-size.test.mjs [--write]
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { patches, racks } from '../synth-look-data.mjs';
const { S88Wholes: W, S88SynthLook: Look, S88SynthPanel: P, S88Hosts: H, S88Tabletop: T } = window, made = {}, file = new URL('../../ui/os/app/stand.js', import.meta.url);
const sizeOf = (id, patch) => Look.make(id, P.panel(id, patch)).size.map(v => Math.round(v * 10) / 10);
for (const { id } of racks) { const patch = (await patches(id))[0], g = patch.graph, own = g.case || g.matrix ? [] : W.list(g); if (own.length === 1) made[own[0].whole.id] ??= sizeOf(id, patch); }
for (const w of W.ALL) if (w.machine) { const g = { nodes: [], wires: [] }; W.put(g, w); made[w.id] = sizeOf(w.id, g); }
const line = `const SIZE = /** @type {Record<string, number[]>} */ (${JSON.stringify(made).replace(/"([a-z]\w*)":/g, '$1:').replace(/,(?=\w+:|")/g, ', ').replace(/"/g, "'")});`, text = readFileSync(file, 'utf8'), now = /^const SIZE = .*$/m;
if (process.argv.includes('--write')) { writeFileSync(file, text.replace(now, () => line)); console.log(Object.keys(made).length, 'written'); process.exit(0); }
assert.equal(now.exec(text)[0], line, 'an instrument is new or another size: node tests/table/synth-size.test.mjs --write');
const at = H.at, off = [];
for (const { id } of racks) {
  const patch = (await patches(id))[0], song = { tracks: [{}], micro: { d: { graph: patch.graph } } }; H.at = (s, t) => (s === song ? { kind: 'rack', design: 'd' } : at(s, t));
  const box = T.stands.caseOf(song, 0), size = sizeOf(id, patch), by = box.map((v, i) => v / size[i]); H.at = at; if (process.env.LIST) console.log(id, box.join(' '), size.join(' ')); if (by.some(v => v < 0.8 || v > 1.25)) off.push(id + ' ' + box + ' for ' + size);
}
assert.deepEqual(off, [], 'the case of the song is that of the body'); console.log(racks.length, 'racks as large as their bodies'); process.exit(0);
