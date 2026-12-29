import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { start, table, db, rms, SR } from './harness.mjs';

function level(x, hz) {
  let re = 0, im = 0;
  x.forEach((v, i) => {
    const a = 2 * Math.PI * i, y = v * (1 - Math.cos(a / x.length));
    re += y * Math.cos(a * hz / SR); im += y * Math.sin(a * hz / SR);
  });
  return db(2 * Math.hypot(re, im) / x.length);
}

for (const [kind, notes] of Object.entries({
  guitar: [40,45,50,55,59,64], cello: [36,43,50,57], violin: [55,62,69,76],
  'steel-guitar': [40,45,50,55,59,64],
})) test(kind + ' transmits a floor strike to every open string', async () => {
  const e = await start(table([[kind, 250]], [], { knocks: 4, flings: [[0,100,0,0,60]] }));
  const a = e.render(2);
  for (const note of notes) {
    const f = 440 * 2 ** ((note - 69) / 12);
    const x = a.L.subarray(SR * 1.15, SR * 1.55);
    const noise = (level(x, f - 9) + level(x, f + 9)) / 2;
    assert(level(x, f) > Math.max(-85, noise + 8), f + ' Hz at ' + level(x, f) + ' beside ' + noise);
  }
});

if (process.env.S88_CRASH_WAV) {
  const wav = readFileSync(process.env.S88_CRASH_WAV);
  const mono = (t, seconds) => Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => {
    const at = 44 + (Math.round(t * SR) + i) * 8;
    return (wav.readFloatLE(at) + wav.readFloatLE(at + 4)) / 2;
  });
  test('the film guitar still has six open pitches after the bounce', () => {
    const x = mono(134.1, .4);
    for (const f of [82,110,147,196,247,330]) assert(level(x, f) > -75, f + ' Hz');
  });
  test('the broken shell has no lingering glass chime', () => {
    const x = mono(140.25, .6);
    for (let f = 1700; f <= 1900; f += 2) assert(level(x, f) < -65, f + ' Hz');
  });
  // Resolved peaks in 700–3200 Hz, separated by at least 24 Hz.
  // Average over the passage so a single sharp break can't decide it.
  function lines(t, seconds) {
    let count = 0;
    for (let at = t; at < t + seconds; at += .25) {
      const x = mono(at, .25);
      for (let i = 0; i < x.length; ++i) x[i] *= 1 - Math.cos(2 * Math.PI * i / x.length);
      // Goertzel on 4 Hz Hann bins, same amplitude convention as level().
      const band = Array.from({ length: 626 }, (_, k) => {
        const c = 2 * Math.cos(2 * Math.PI * (700 + 4*k) / SR);
        let a = 0, b = 0;
        for (let i = 0; i < x.length; ++i) {
          const y = x[i] + c*a - b;
          b = a;
          a = y;
        }
        return db(2 * Math.sqrt(a*a + b*b - c*a*b) / x.length);
      });
      for (let i = 3; i < band.length - 3; ++i) {
        if (band[i] > -50 && band[i] > 10 + Math.max(band[i-3], band[i+3])) {
          ++count;
          i += 5;
        }
      }
    }
    return count / (4 * seconds);
  }
  test('the loose tubes still ring above the roll after the first bounce', () => {
    assert(lines(144, 1) >= 1);
  });
  test('many upper pitches carry through the strain and the second collapse', () => {
    for (const t of [154,158,164]) {
      const n = lines(t, 2);
      assert(n >= 6, t + ' s averaged ' + n + ' lines');
    }
  });
  test('the 88 Hz wire no longer dominates the wreck', () => {
    for (const t of [163,165,167,169]) {
      const x = mono(t, 1);
      const mean = db(Math.sqrt(x.reduce((sum, v) => sum + v*v, 0) / x.length));
      assert(level(x, 88) < mean - 10, t + ' s');
    }
  });
  test('the collapse carries to fourteen seconds and the wires beyond twenty', () => {
    for (const t of [150,152,154,156,158,160,162,170]) {
      let sum = 0;
      for (let i = 44 + t*8*SR; i < 44 + (t+2)*8*SR; i += 4) sum += wav.readFloatLE(i) ** 2;
      const level = db(Math.sqrt(sum / (4 * SR)));
      assert(level > (t < 170 ? -24 : -61), t + ' s at ' + level);
    }
  });
}

for (const [kind, spin] of [['cello',5],['guitar',3]]) test(kind + ' loses energy faster face down', async () => {
  const fall = async turn => {
    const e = await start(table([[kind,300,0,{ WEAR: 0 }]], [],
      { knocks: 4, flings: [[0,100,0,0,60,0,0,0,turn,0,0]] }));
    const a = e.render(3);
    const frame = e.status().tabletop.bodies.find(b => b[2] === -2);
    // The bridge points along local Y. Check its world vertical component.
    const up = 2*(frame[6]*frame[9]+frame[7]*frame[8]);
    assert(Math.sign(turn)*up > .95);
    return db(rms(a, SR, SR*1.35)) - db(rms(a, SR*2, SR*2.35));
  };
  assert(await fall(-spin) > await fall(spin) + 7);
});

test('a hand damps the covered harp string while its neighbour rings', async () => {
  const drop = async touch => {
    const e = await start(table([['harp',300]], [], { knocks: 4, flings: [[0,100,0,0,60]] }));
    e.render(.85);
    if (touch) assert(e.call('tabletopHand', 0, 0, 0, 'FINGER', 0, .05, .9));
    e.render(.25);
    const x = e.render(.4).L;
    return [level(x, 130.81), level(x, 196)];
  };
  const open = await drop(false), covered = await drop(true);
  assert(covered[0] < open[0] - 12, [open, covered].join(' / '));
  assert(Math.abs(covered[1] - open[1]) < 2);
});
