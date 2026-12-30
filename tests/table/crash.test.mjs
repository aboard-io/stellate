import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { db, rms, start, table, SR, T, same, note, peak, near, click } from './harness.mjs';

const room = { w: 900, d: 760, h: 380, walls: 'WOOD', mix: 35 };

test('without throws both attacks repeat at the played pitch and level', async () => {
  // Rounded dBFS for the two-note phrase. Tight enough to catch a halved
  // level (-6 dB), 30-cent detune, dropped second attack or abrupt click.
  const levels = { piano: -23, snare: -24, saxophone: -19, trombone: -22, guitar: -20,
    cello: -20, kick: -22, marimba: -12, harp: -23, vibraphone: -20, clarinet: -17, clavkeys: -37.5 };
  for (const [kind, level] of Object.entries(levels)) {
    const play = async () => (await start(table([[kind], ['out', 180]], [[0, 0, 1, 0]], { chosen: 0, room }),
      { notes: [[0, 48, 1, 80], [4, 60, 2, 120]] })).render(1.5);
    const a = await play();
    same(a, await play());
    near(db(rms(a)), level, 3.5, kind);
    assert(peak(a) < 2, kind);
    assert(click(a) < 0.2, kind + ' click');
    assert(db(rms(a, .5 * SR, .625 * SR)) > db(rms(a, .42 * SR, .5 * SR)) + 2, kind + ' second attack');
    for (const t of [0, .5]) {
      const at = t * SR;
      assert(db(rms(a, at, at + .125 * SR)) > level - 15, kind + ' attack at ' + t);
      // The drums have their own tuning. The six bars fold up an octave
      // and the open harp strings can keep the lower octave ringing.
      if (kind === 'snare' || kind === 'kick') continue;
      const pitch = note(a, t + .035, 3648);
      const key = kind === 'vibraphone' ? 60 : t ? 60 : 48;
      near(kind === 'harp' && t && pitch < 54 ? pitch + 12 : pitch, key, .25, kind);
    }
  }
});

test('more energy in the same soundboard makes a louder landing', async () => {
  let last = -Infinity;
  for (const speed of [100, 240, 500, 900]) {
    const e = await start(table([['guitar', 240, 0]], [], { room, flings: [[1, 100, 0, 0, 10, 0, 0, -speed]] }));
    const impact = .125 + (Math.sqrt(speed * speed + 19620) - speed) / 981;
    const at = Math.floor(impact * SR);
    const level = db(rms(e.render(.6), at, at + .3 * SR));
    assert(level > last + 1, speed + ' cm/s gave ' + level + ' dB after ' + last);
    last = level;
  }
});

test('loose resonators roll audibly and go silent when they stop', async () => {
  const s = table([['cello'], ['marimba', 330, 0, { CORDS: 100 }]], [],
    { bars: 16, chosen: 1, flings: [[1, 101, 0, 158, 56, 0, -900, 80]] });
  const e = await start(s, { bars: 16 });
  const pipes = () => e.status().tabletop.bodies.filter(b => b[1] === 1 && (b[2] === 2 || b[2] === 3));
  e.render(3);
  const before = pipes();
  assert.equal(before.length, 37);
  const roll = e.render(2);
  assert(db(rms(roll, SR)) > -50);
  // Turning and translating at the same time, after the first bounces.
  assert(pipes().some(b => {
    const a = before.find(q => q[0] === b[0]);
    return a && Math.hypot(...b.slice(10, 12)) > 10 && Math.abs(b[9] - a[9]) > .05;
  }));
  e.render(17);
  const still = pipes();
  assert(still.length > 30);
  assert.equal(rms(e.render(1)), 0);
  assert.deepEqual(pipes(), still);
});

// Optional integration check on the local 48 kHz float render. Use
// S88_CRASH_WAV=build/out/loud.wav after rendering cello-everything.
if (process.env.S88_CRASH_WAV) test('the eight landings grow in order over the playing', () => {
  const wav = readFileSync(process.env.S88_CRASH_WAV);
  assert.equal(wav.readUInt32LE(24), SR);
  assert.equal(wav.readUInt16LE(20), 3);
  assert.equal(wav.readUInt16LE(22), 2);
  // The performance preceding the first fall is audible and unclipped.
  let energy = 0;
  for (let byte = 44; byte < 44 + 121 * SR * 8; byte += 4) {
    const x = wav.readFloatLE(byte);
    assert(Math.abs(x) < 1);
    energy += x * x;
  }
  assert(db(Math.sqrt(energy / (242 * SR))) > -60);
  const targets = [-21.47, -17.78, -17.23, -16.46, -15.18, -13.68, -13, -11.53];
  let last = 0;
  // First solved contact above 0.1 J, including the glance before
  // the main hit in the case of the marimba.
  for (const t of [121.99515, 125.70389, 129.44802, 133.08903, 136.22066, 139.34252, 142.93363, 150.27964]) {
    const start = 44 + Math.round(t * SR) * 8;
    let sum = 0;
    for (let byte = start; byte < start + .3 * SR * 8; byte += 4) {
      const value = wav.readFloatLE(byte);
      assert(Math.abs(value) < 1);
      sum += value * value;
    }
    const delta = db(Math.sqrt(sum / (.6 * SR))) - targets.shift();
    assert(Math.abs(delta) <= 2, 'landing at ' + t + ' s changed by ' + delta + ' dB');
    assert(sum > last, 'landing at ' + t + ' s');
    last = sum;
  }
});

// Repeated sharp edges over the local bed after the bodies have
// settled. First differences suppress the residual slow string motion.
if (process.env.S88_CRASH_WAV) test('a shower of small hits survives ten seconds past the grand', () => {
  const wav = readFileSync(process.env.S88_CRASH_WAV);
  const power = [];
  for (let i = 160 * SR; i < 163 * SR; i += SR / 200) {
    let energy = 0;
    for (let j = i; j < i + SR / 200; ++j)
      for (let at = 44 + 8 * j; at < 52 + 8 * j; at += 4)
        energy += (wav.readFloatLE(at) - wav.readFloatLE(at - 8)) ** 2;
    power.push(energy / (SR / 100));
  }
  let hits = 0;
  for (let i = 60; i < power.length; ++i) {
    const bed = power.slice(i - 6, i - 1).reduce((a, b) => a + b) / 5;
    if (power[i] > 8 * bed && power[i] > 1e-6) { ++hits; i += 5; }
  }
  assert(hits > 8, hits + ' distinct attacks');
});

test('opening a room with bricks already at rest preserves the mechanical pickup', async () => {
  const robot = JSON.parse(readFileSync(new URL('../../ui/table/things/robot/start-bricks.json', import.meta.url), 'utf8'));
  const play = async () => (await start(T.state(robot), { bpm: 108, bars: 10,
    notes: [[0, 48, 1, 80], [4, 60, 2, 120]] })).render(4);
  const a = await play();
  same(a, await play());
  assert.equal(rms(a, 0, SR / 2), 0, 'no landing on open');
  near(db(rms(a, SR / 2, SR)), -33, 3.5, 'pickup');
  assert(peak(a) < .5 && click(a) < 0.2 && db(rms(a, 2 * SR)) < -80);
});
