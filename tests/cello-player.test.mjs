// The open D, with the same slow bow and no vibrato.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start, instrument, SR } from './table/harness.mjs';

async function stroke(FORCE, cross = false) {
  const notes = [[0, 50, 6, 100]];
  if (cross) notes.push([6, 47, 4, 80]);
  const e = await start(instrument('cello')({ FORCE, SPEED: 30, VIBRATO: 0 }), { notes });
  return e.render(1).L;
}

test('a firm stroke released on its own string keeps its original tail', async () => {
  // Note off at 750 ms. Compare 100 ms either side.
  const power = (x, t) => x.subarray(t * SR, (t + .02) * SR).reduce((a, b) => a + b * b, 0);
  const tail = x => power(x, .85) / power(x, .65);
  // The 55 ms string release also excites a longer tail in the wood. (It was .153 before the low plate resonances were shortened)
  assert(Math.abs(tail(await stroke(76)) - .045) < .01);
});

test('a firm crossing to B damps the abandoned open D', async () => {
  // Measure D alone. The new note also contributes to the total power.
  function power(x, t) {
    let re = 0, im = 0;
    const n = SR / 10;
    for (let i = 0; i < n; ++i) {
      const a = 2 * Math.PI * i / SR;
      const v = x[t * SR + i] * (1 - Math.cos(2 * Math.PI * i / n));
      re += v * Math.cos(146.83 * a);
      im += v * Math.sin(146.83 * a);
    }
    return re * re + im * im;
  }
  const tail = x => power(x, .85) / power(x, .65);
  assert(tail(await stroke(76, true)) < .25 * tail(await stroke(60, true)));
});

test('pressing through the limit breaks the once-per-period slip', async () => {
  const period = Math.round(SR / 146.83);
  function regular(x) {
    let a = 0, b = 0, c = 0;
    for (let i = .35 * SR; i < .7 * SR; ++i) {
      a += x[i] ** 2;
      b += x[i + period] ** 2;
      c += x[i] * x[i + period];
    }
    return c / Math.sqrt(a * b);
  }
  assert(regular(await stroke(80)) > .95);
  assert(regular(await stroke(100)) < .8);
});
