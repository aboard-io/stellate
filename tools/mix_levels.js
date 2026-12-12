// MXA-88's levels, for the generators: tools/levels.json (written by build/s88level, tools/level_presets.cpp) holds
//   patches: {NAME: dB}, kits: {NAME: dB}          each preset's trim (its patch.gain, every pad's on a kit; the
//                                                  preset's own `level` field shows it)
//   songs: {FILE: {gain: dB, tracks: {NAME: dB}}}  each demo song's track trims against what tools/make_songs.js
//                                                  makes (a repeated track name is 'NAME #2'), and song.mix.gain
// tools/presets.js calls applyPresetLevels before it writes; make_songs.js calls applySongTrims in write().
'use strict';
const fs = require('fs'), path = require('path');
const LEVELS = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'levels.json'), 'utf8')); } catch (e) { return {}; } })();
const gain = d => Math.pow(10, d / 20);
const r1 = x => Math.round(x * 10) / 10;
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
// file: the song's file name in ui/songs ('river.json'); song: as make_songs.js built it, changed in place and returned
exports.applySongTrims = (file, song) => {
  const s = (LEVELS.songs || {})[file];
  if (!s) return song;
  const seen = {};
  for (const t of song.tracks) {
    seen[t.name] = (seen[t.name] || 0) + 1;
    const d = s.tracks && s.tracks[seen[t.name] > 1 ? t.name + ' #' + seen[t.name] : t.name];
    if (!d) continue;
    const was = t.level == null ? 80 : t.level;
    t.level = r1(Math.min(100, was * gain(d)));
    // a band song's LEVEL lanes (its swells and fades, docs/STELLATE88.md 28.4) were written from its fader: they move with it
    if (song.band && was > 0) (t.patterns || []).forEach(p => (p.lanes || []).forEach(l => { if (l.dst === 'LEVEL') l.vals = l.vals.map(v => v < 0 ? v : Math.max(0, Math.min(127, Math.round(v * t.level / was)))); }));
  }
  if (s.gain) song.mix = Object.assign({}, song.mix || {}, { gain: s.gain });
  return song;
};
