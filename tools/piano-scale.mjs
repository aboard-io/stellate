// The scale of the Table's piano for the engine: where each of its 88 keys has its strings, as ui/table/things/piano/look.js has it
// and draws it. Written into src/stellate88/table/PianoScale.h, so that what falls on a string falls on the one that is seen there.
//   node tools/piano-scale.mjs            write it
//   node tools/piano-scale.mjs --check    say whether it is as it should be
import fs from 'node:fs';
import { Stand } from '../tests/table/drawn.mjs';

const file = new URL('../src/stellate88/table/PianoScale.h', import.meta.url), look = Stand.LOOKS.piano, f = v => { const t = (Math.round(v * 100) / 100).toString(); return (t.includes('.') ? t : t + '.') + 'f'; };
const text = `// Written by tools/piano-scale.mjs from ui/table/things/piano/look.js: change it there.
// Where a key's strings lie, cm from the piano's middle: x along it from the keys, y across from the bass. From the agraffe (or the
// bar that the treble goes under) to the bridge. The first twenty go over the others; and where a finger finds the key itself.
#pragma once
namespace s88 {
namespace tabletop {
struct PianoLine { float x0, y0, x1, y1, key; };
constexpr PianoLine PIANO_SCALE[88] = {
${look.STRINGS.map(s => `    { ${[s.x0, s.z0, s.x1, s.z1, look.keyAt(s.k)].map(f).join(', ')} },`).join('\n')}
};
// the treble side of the case, every 9 cm from x = -115
constexpr float PIANO_BEND[29] = { ${Array.from({ length: 29 }, (_, i) => f(look.bend(-115 + i * 9))).join(', ')} };
// the three bars of the plate that stand up between the strings
constexpr PianoLine PIANO_BARS[3] = {
${look.BARS.map(b => `    { ${[b.line[0][0], b.line[0][1], b.line.at(-1)[0], b.line.at(-1)[1], 0].map(f).join(', ')} },`).join('\n')}
};
} // namespace tabletop
} // namespace s88
`;
if (process.argv.includes('--check')) { if (fs.readFileSync(file, 'utf8') !== text) { console.error('PianoScale.h is not as the look has it: node tools/piano-scale.mjs'); process.exit(1); } } else fs.writeFileSync(file, text);
