// A genre plays the model of an instrument wherever there is one, and a piano is two hands on one modelled piano: every genre, two seeds.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), B = require('../ui/stellate.js'), { genres } = require('../ui/genres.json');
B.setGenres(require('../ui/genres.json')); B.usePresets({ patches: require('../ui/presets/patches.json'), kits: require('../ui/presets/kits.json') });
const names = new Set(B.presets().patches.map(p => p.name)), old = B.MODELLED; for (const [was, now] of Object.entries(old)) assert.ok(names.has(was) && names.has(now), was + ' and ' + now + ' are sounds');
for (const g of genres) for (const was of Object.keys(old)) assert.ok(!JSON.stringify(g).includes('"' + was + '"') && !g.sounds.includes('PATCH:' + was), g.name + ' names ' + was);
for (const table of [B.SOUNDS, B.WHO, B.AMPS]) for (const [who, snd] of Object.entries(table)) assert.ok(!old[snd], who + ' is ' + old[snd]);
const PIANO = /^(Grand|Upright) piano, model$/; let pianos = 0;
for (const g of genres) for (const seed of [1, 2]) {
  const s = B.build(null, { genre: g.name, seed }), T = s.tracks, what = g.name + ' ' + seed;
  T.forEach((t, i) => {
    if (t.sound === 'Pipe organ, model' && (t.playsInto ?? -1) < 0) assert.equal(t.mode, 0, what + ' ' + t.name + ' needs independent pipe attacks');
    assert.ok(!old[t.sound], what + ': ' + t.sound); if ((t.playsInto ?? -1) >= 0) assert.equal(T[t.playsInto].sound, t.sound, what);
    for (const sc of s.scenes) assert.ok((sc.pats[i] ?? -1) < t.patterns.length, what + ': a pattern that is there');
    if (!PIANO.test(t.sound || '') || (t.playsInto ?? -1) >= 0 || (s.score || s.band.study)) return;
    pianos++; const hands = T.map((_, k) => k).filter(k => T[k].playsInto === i); assert.deepEqual(hands.map(k => T[k].name), ['LEFT HAND', 'RIGHT HAND'], what); assert.deepEqual(hands, [i - 2, i - 1], what + ': side by side');
    assert.equal(t.name, 'PIANO'); assert.ok(t.patterns.every(p => !p.notes.length), what + ': the piano has no notes of its own'); for (const k of hands) assert.ok(T[k].patterns.some(p => p.notes.length), what + ': ' + T[k].name + ' plays');
  });
  s.band.members.forEach((t, m) => { if (t >= 0) assert.ok(!(PIANO.test(T[t].sound || '') && (T[t].playsInto ?? -1) < 0) && (m === 0) === (T[t].mode === 3), what + ': its chairs'); });
}
{ const s = B.build(null, { genre: 'ETUDE', seed: 1 }); assert.deepEqual(s.tracks.filter(t => PIANO.test(t.sound)).map(t => t.name), ['LEFT HAND', 'RIGHT HAND', 'PIANO']); }
assert.ok(pianos > 60, 'pianos: ' + pianos); console.log('ok   ' + genres.length + ' genres, ' + pianos + ' pianos');
