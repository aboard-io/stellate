// The face of a built-in effect (ui/kit/fx-face.js, fx-shapes.js): what an effect says of itself in SPL, the one list
// that is made of it, and the drawing of a dip held to what the engine does.
//   node tests/fx-face.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engine, X } from '../tools/make_fx_pictures.mjs';
const ok = t => console.log('ok   ' + t), at = f => new URL('../ui/' + f, import.meta.url);
for (const f of ['os/core/micro.js', 'os/core/micro-frame.js', 'os/core/spl.js', 'os/core/spl-bands.js', 'os/core/spl-effect.js', 'os/core/micro-ported.js', 'kit/fx-shapes.js', 'kit/fx-face.js']) (0, eval)(readFileSync(at(f), 'utf8'));
const E = globalThis.S88Effect, S = globalThis.S88FxShapes, F = globalThis.S88FxFace, { OWN, PORTED } = globalThis.S88Micro;

// ---- the words of the language
const effect = more => `effect T\n  about "A test."\n  knob A = 10\n  knob B = 20\n  knob C = 0\n  faceplate "T"\n  control A "First" linear 0 100 "%" "One."\n  control B "Second" exp 10 1000 "ms" "Two."\n  switch C "Third" "Three."\n${more}\n  left = left * scaled(A) * 0.01 + scaled(B) * 0 + scaled(C) * 0\nend\n`;
const sheet = more => E.sheet({ spl: effect(more) }), wrong = more => { try { E.from(effect(more)); } catch (e) { return e.message; } return ''; };
const s = sheet('  family dynamics\n  main B\n  group "Rest" C\n  live gain level\n  preset "One" { A: 40, B: "100ms", C: 100 }');
assert.equal(s.family, 'dynamics'); assert.equal(s.main, 1); assert.deepEqual([...s.out], [1, 0]); assert.deepEqual([...s.live], ['gain', 'level']);
assert.equal(s.groups[0].label, 'Rest'); assert.deepEqual([...s.groups[0].knobs], [2]);
assert.deepEqual({ ...s.presets[0].values }, { 0: 40, 1: 50, 2: 100 }); // (100 ms is half way along 10 to 1000)
ok('family, main, group, live and preset make one list');
const plain = sheet('');
assert.equal(plain.family, ''); assert.equal(plain.main, 0); assert.deepEqual([...plain.out], [0, 1, 2]); assert.equal(plain.presets.length, 0);
ok('an effect without the new words has a list too');
for (const [line, what] of [['  family bananas', /famil/i], ['  main NOBODY', /NOBODY/], ['  live smell', /live|gain/i], ['  preset "X" { NOBODY: 3 }', /NOBODY/], ['  preset "X" { B: "5000ms" }', /B|1000/]]) assert.match(wrong(line), what, line + ' -> ' + wrong(line));
ok('a word that is wrong is said, with what would be right');
for (const [n, p] of [...Object.entries(PORTED), ...Object.entries(OWN)]) { const q = E.sheet(p); assert.ok(q && q.out.length >= 1 && q.out.length <= 6 && q.out[0] === q.main, n); assert.equal(new Set([...q.out, ...q.groups.flatMap(g => [...g.knobs]), ...(q.listen == null ? [] : [q.listen])]).size, q.params.length, n + ': every setting has a place'); }
ok(Object.keys(PORTED).length + Object.keys(OWN).length + ' effects: at most six out, the main one first, and none of the rest lost');

// ---- values, said and typed
const pump = E.sheet(OWN.PUMP), comp = E.sheet(PORTED.COMPRESSOR), nice = x => x, by = (q, id) => q.params.find(p => p.id === id);
assert.equal(F.valueOf(by(comp, 'THRESHOLD'), 60, nice), '−24 dB'); assert.equal(F.valueOf(by(comp, 'RATIO'), 46, nice), '4:1'); assert.equal(F.valueOf(by(pump, 'EVERY'), 40, nice), '1/4');
for (const [q, text, want] of [[by(comp, 'THRESHOLD'), '-24', 60], [by(comp, 'THRESHOLD'), '−24 dB', 60], [by(comp, 'RATIO'), '4:1', 46], [by(pump, 'KEYTOP'), '20k', 100], [by(pump, 'KEYTOP'), '1 kHz', 48], [by(comp, 'ATTACK'), '900', 100]]) assert.equal(Math.round(F.typed(q, text)), want, text);
assert.equal(F.typed(by(comp, 'RATIO'), 'loud'), null);
ok('a value is said with its unit, and read back as it is typed');

// ---- the drawing of the dip, and the dip
const e = await engine(), P = more => pump.params.map(q => (more[q.id] == null ? q.def : typeof more[q.id] === 'string' ? +Object.keys(q.marks).find(k => q.marks[k] === more[q.id]) : S.knobAt(q, more[q.id])));
let worst = 0;
// (with only the lows, a little of the 40 Hz test tone is left by the slope of the split)
for (const [bpm, more] of [[120, {}], [87, { EVERY: '1/2', LENGTH: 100, BEND: -60 }], [174, { EVERY: '1/8', HOLD: 40, BEND: 80, DEPTH: 100 }], [140, { EVERY: '1/4', LOWS: 100, LENGTH: 40, AHEAD: 20 }], [120, { EVERY: '1/4', PATTERN: 'Off beat' }], [120, { EVERY: '1/8', PATTERN: 'Gallop' }]]) {
  const p = P(more).map(Math.round), d = S.dip(pump, p, bpm, 100), got = X.measure(e, { type: 'USER', micro: OWN.PUMP, p, mix: 100, bpm, view: 'dip', turn: d.beats, hears: d.hits, odd: d.pattern > 1, depth: 0 });
  assert.equal(got.kind, 'dip');
  got.gain.forEach((g, i) => { const x = got.from + got.wide * i / (got.gain.length - 1); if (x < -d.fall - 0.01 || (x > -0.01 - d.fall && x < 0.01) || x > 1 - d.fall - 0.02) return; const off = Math.abs(g - S.dipGain(d, x)); worst = Math.max(worst, off); assert.ok(off < (d.lows ? 0.06 : 0.035), `${JSON.stringify(more)} at ${bpm}, ${x.toFixed(3)} of a note: ${g} and not ${S.dipGain(d, x).toFixed(3)}`); });
}
ok('the drawing of a dip is the dip the engine makes, within ' + (worst * 100).toFixed(1) + ' %');
{ const d = S.dip(pump, P({ ON: 'Hits' }), 120), got = X.measure(e, { type: 'USER', micro: OWN.PUMP, p: P({ ON: 'Hits' }).map(Math.round), mix: 100, bpm: 120, view: 'dip', turn: 1, hears: true, depth: 0 });
  const low = got.gain.indexOf(Math.min(...got.gain)), ms = (got.from + got.wide * low / (got.gain.length - 1)) * d.note * 1000; assert.ok(ms > -3 && ms < 8 && Math.min(...got.gain) < 0.35, 'lowest ' + ms.toFixed(1) + ' ms after the hit'); ok('a hit of another track sets the test off: lowest ' + ms.toFixed(1) + ' ms after it'); }

// ---- the compressor's test: nothing below the threshold is turned down, and what is, by its ratio
const loud = X.measure(e, { type: 'COMPRESSOR', p: [60, 46, 50, 50], mix: 100, bpm: 120, view: 'loudness' });
assert.equal(loud.kind, 'loudness'); assert.equal(loud.before.length, loud.gr.length); assert.ok(Math.min(...loud.gr) < -6 && Math.max(...loud.gr) > -0.2);
const none = X.measure(e, { type: 'COMPRESSOR', p: [100, 46, 50, 50], mix: 100, bpm: 120, view: 'loudness' }); assert.ok(Math.min(...none.gr) > -2.5, 'at 0 dB it leaves the hits alone: ' + Math.min(...none.gr));
ok('the test of loudness: turned down ' + (-Math.min(...loud.gr)).toFixed(1) + ' dB, and hardly at all with the threshold at the top');

