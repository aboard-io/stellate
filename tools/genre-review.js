// node tools/genre-review.js > docs/GENRES.tsv
// Resolve both casting layers. A row describes this machine's interpretation.
'use strict';
const { named } = require('../ui/library.js'); // (a preset by the name it has or one it had)
const assert = require('node:assert/strict');
const B = require('../ui/stellate.js');
const { genres } = require('../ui/genres.json');
const patches = require('../ui/presets/patches.json'), kits = require('../ui/presets/kits.json');
B.setGenres(genres);
B.usePresets({ patches, kits });
const row = fields => console.log(fields.join('\t'));
row(['Genre', 'Browse group', 'Production', 'Place reference', 'Map year', 'Year source', 'Form', 'Meter', 'Practice', 'Tuning', 'BPM', 'Song scale', 'Melody', 'Kit', 'Low', 'Middle', 'Lead', 'Template', 'Review']);
const meter = Object.fromEntries(B.meters.map(p => [p.id, p.name]));
for (const raw of [...genres].sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
  const g = B.genre(raw.name), sounds = B.castOf(g).sounds, issues = [];
  assert(g.tradition && B.MODES[g.mode] && B.MODES[g.subj] && meter[g.meter], g.name);
  assert(B.FORMS[g.form || g.plan], g.name + ' unknown form');
  sounds.forEach((sound, m) => {
    assert(named((m ? patches : kits), sound), g.name + ' missing ' + sound);
    if (g.sounds[m].startsWith('PATCH:')) assert.equal(sound, g.sounds[m].slice(6), g.name);
  });
  if (!Object.keys(g.drums).length || g.flags.includes('NOKIT')) sounds[0] = '';
  if (B.chantKind(g.name) === 'plain') sounds[1] = '';
  if (g.tuning) issues.push('preset tuning approximation');
  else if (['PELOG','HIJAZ','SHUR','HOMAYUN','CHAHARGAH'].includes(g.mode)) issues.push('12-TET approximation');
  if (['CARNATIC','HINDUSTANI'].includes(g.tradition)) issues.push('raga grammar and tala');
  if (['SERIAL','FUGUE','COUNTERPOINT','ISORHYTHM','PIANO SONATA'].includes(g.name)) issues.push('form and development');
  if (['PIPA','GUQIN','GAGAKU','DHRUPAD','CARNATIC','VARNAM','KRITI','DASTGAH','TASNIF','GAMELAN'].includes(g.name)) issues.push('instrument proxy');
  if (['TAQSIM','SEANNOS','FIELD HOLLER','DOINA'].includes(g.name) || B.chantKind(g.name)) issues.push('free timing');
  if (['BULGARIAN','BALKAN BRASS','BARCAROLLE','JIG','IRISH TRAD'].includes(g.name)) issues.push('meter alternatives');
  if (['ANCIENT','MEDIEVAL'].includes(g.tradition)) issues.push('historical reconstruction');
  if (g.name === 'PYGMY') issues.push('replace umbrella name with specific community and repertoire');
  row([g.name, g.tradition, g.styleTag, g.place || '', g.year || '', g.yearSource || '', g.sections?.length ? 'CUSTOM' : g.form || g.plan, meter[g.meter], g.practice || '', g.tuning?.name || '', g.bpm, B.scaleOfGenre(g.name), B.SCALE_NAME[g.subj],
    ...sounds, g.family, issues.join(', ') || '—']);
}
