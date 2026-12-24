// MXA-88's levels, for the generators: tools/levels.json (written by build/s88level, tools/level_presets.cpp) holds
//   patches: {NAME: dB}, kits: {NAME: dB}          each preset's trim (its patch.gain, every pad's on a kit; the
//                                                  preset's own `level` field shows it)
// tools/presets.js calls applyPresetLevels before it writes.
'use strict';
const fs = require('fs'), path = require('path');
const LEVELS = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'levels.json'), 'utf8')); } catch (e) { return {}; } })();
// kind: 'patches' | 'kits' | 'inserts'; list: the presets ({name, patch} or {name, kit}), changed in place and returned
exports.applyPresetLevels = (kind, list) => {
  const t = LEVELS[kind] || {};
  for (const p of list) {
    const d = t[p.name];
    if (d == null) continue;
    if (p.insert) { p.insert.gain = d; continue; }   // (spec 74) an insert preset: its wet's trim, dB
    if (p.kit) p.kit.forEach(k => { k.gain = d; });  // patch.gain: dB, applied by the MXA-88 per track
    else if (p.patch) p.patch.gain = d;
    p.level = d;
  }
  return list;
};
