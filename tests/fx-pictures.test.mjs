// The pictures of effects (ui/kit/fx-measure.js, fx-pictures.js): measured in the engine, so checked against what the settings say.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {engine, M, X} from '../tools/make_fx_pictures.mjs';
await import('../ui/kit/icons.js'); await import('../ui/kit/fx-pictures.js');
const P = globalThis.S88FxPictures, I = globalThis.S88Icons;
const start = JSON.parse(readFileSync(new URL('../ui/kit/fx-start.json', import.meta.url), 'utf8'));
const e = await engine(), unit = (type, p, more) => ({type, p, mode: 0, mix: 100, bpm: 120, ...more});

test('every insert and send has a family, a picture and a small one', () => {
  const known = Object.values(I.MEMBERS).join('|').split('|');
  for (const t of new Set(M.INSERT_TYPES.map(x => x.name).concat(M.FX_TYPES))) {
    if (t === 'OFF' || t === 'USER') continue;
    assert(known.includes(t), t + ' has a family');
    if (t === 'AUTO-TALENT') continue;
    if (M.INSERT_TYPES.some(x => x.name === t && x.idle)) { assert(!M.offeredInserts().some(x => x.name === t), t + ' does nothing yet, so no menu offers it'); continue; }
    assert(start[t], t + ' is measured'); const d = P.draw(start[t], 220, 84);
    assert(/fx-(line|fill|stem)/.test(d.html), t + ' is drawn'); assert(!/NaN|undefined/.test(d.html), t);
  }
});
test('an echo repeats on its beats, a hall lasts longer when it is larger, a compressor turns down what is loud', () => {
  const echo = X.measure(e, unit('ECHO', [4, 60, 50, 0], {send: true, sync: 1, div: 5})), at = echo.taps.map(c => (c + 0.5) / echo.left.length * echo.beats);
  assert(Math.abs(at[0] - 1) < 0.05 && Math.abs(at[1] - 2) < 0.05, 'a beat apart: ' + at);
  const slow = X.measure(e, unit('ECHO', [6, 60, 50, 0], {bpm: 90})); assert(slow.taps.length > 1, 'a slow echo is not cut off: ' + slow.taps);
  const t60 = size => X.measure(e, unit('HALL', [size, 20, 50, 80])).t60; assert(t60(90) > t60(20) * 1.3);
  const c = X.measure(e, unit('COMPRESSOR', [20, 90, 50, 50])), out = db => c.y[c.x.findIndex(x => x >= db)];
  assert(out(-10) - out(-30) < 6, 'twenty dB in, under six out');
});
test('a tone comes back in tune and in time: the test sound is read at its own rate', () => {
  const plain = X.measure(e, unit('LIMITER', M.insert({type: 'LIMITER'}).p)); assert(plain.y.every((v, i) => i > 17 || Math.abs(v - plain.y[0] - 3 * i) < 0.3), 'steps of three dB: ' + plain.y);
  const drive = X.measure(e, unit('DRIVE', M.insert({type: 'DRIVE'}).p)), mid = drive.y.length >> 1; assert(Math.abs(drive.y[mid]) < 0.03 && drive.y[0] < -0.3 && drive.y.at(-1) > 0.3, 'through the middle: ' + drive.y);
});
