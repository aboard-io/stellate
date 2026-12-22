// Moves named presets' loudness trims by some dB, in tools/levels.json and ui/presets/patches.json together (the
// presets' gain), leaving every other preset as it is: node tools/trim_presets.js "SPREAD CHOIR=+2.9" "WHISPER=-3"
// (build/s88level presets --write retrims all of them; this is for a change that moved a few: spec 20's voices)
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const levelsPath = path.join(R, 'tools/levels.json'), patchesPath = path.join(R, 'ui/presets/patches.json');
const levels = JSON.parse(fs.readFileSync(levelsPath, 'utf8')), patchesText = fs.readFileSync(patchesPath, 'utf8'), patches = JSON.parse(patchesText);
const round = v => Math.round(v * 100) / 100;
for (const arg of process.argv.slice(2)) {
  const m = arg.match(/^(.+)=([+-]?[\d.]+)$/);
  if (!m) throw new Error('NAME=+dB: ' + arg);
  const name = m[1], d = +m[2];
  const hits = [require('../ui/library.js').named(patches, name)].filter(Boolean);
  if (!hits.length) throw new Error('no preset ' + name);
  for (const p of hits) { p.patch.gain = round((p.patch.gain || 0) + d); if ("level" in p) p.level = p.patch.gain; }
  const holder = Object.values(levels).find(o => o && typeof o === 'object' && hits[0].name in o) || levels;
  if (hits[0].name in holder) holder[hits[0].name] = round(holder[hits[0].name] + d);
  console.log(name, (d >= 0 ? '+' : '') + d, '->', hits[0].patch.gain);
}
fs.writeFileSync(levelsPath, JSON.stringify(levels) + '\n');
fs.writeFileSync(patchesPath, '[' + patches.map(p => JSON.stringify(p)).join(',\n') + ']' + (patchesText.endsWith('\n') ? '\n' : ''));
