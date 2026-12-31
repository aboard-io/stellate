import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, peak, same } from './table/harness.mjs';

test('a drum key before Play draws from the opened song on every track', async () => {
  const e = await engine();
  const patch = { filter: 0, ops: [{ type: 'DRUM', wave: 2 }] };
  const tracks = [1, 2].map(midiCh => ({ patch, midiCh, sends: [0, 0, 0] }));
  function strike(/** @type {number} */ seed, /** @type {number} */ channel) {
    assert(e.call('setSong', JSON.stringify({ v: 5, seed, tracks, mix: { dither: 0 } }), 1));
    e.render(.01);
    e.midi(144 + channel, 48, 90);
    return e.render(.25);
  }
  for (const channel of [0, 1]) {
    const first = strike(37, channel), other = strike(88, channel);
    assert(peak(first) > .01);
    assert(first.L.some((v, i) => Math.abs(v - (other.L[i] ?? 0)) > .01));
    same(first, strike(37, channel));
  }
});

for (const opening of [false, true]) test((opening ? 'an explicit open' : 'a bare seed edit') +
  ' while stopped uses the new seed before Play', async () => {
  const song = (/** @type {number} */ seed) => JSON.stringify({ v: 5, seed, mix: { dither: 0 },
    tracks: [{ midiCh: 1, patch: { filter: 0, ops: [{ type: 'DRUM', wave: 2 }] } }] });
  async function strike(previous = false) {
    const e = await engine();
    if (previous) {
      assert(e.call('setSong', song(37), +opening));
      e.render(.01);
    }
    assert(opening ? e.call('setSong', song(88), 1) : e.call('setSong', song(88)));
    // Allow equal settling time since the start of the performance.
    e.render(previous || opening ? .01 : .02);
    e.midi(144, 48, 90);
    return e.render(.25);
  }
  const fresh = await strike();
  assert(peak(fresh) > .01);
  same(fresh, await strike(true));
});

test('CC1 from 0 to 4 fades the tonewheel speaker in from the brake', async () => {
  // Drive the rotary control directly so a second cabinet effect cannot mask a click.
  const patch = { filter: 0, ops: [{ type: 'PHYS', wave: 33, pos: 72, posZ: 0, snap: 10,
    breath: 100, env: { a: 0, d: 100, s: 100, r: 40 } }], mod: [{ src: 7, dst: 'TABLE Z', amt: 100 }] };
  async function play(/** @type {number} */ wheel) {
    const e = await engine();
    assert(e.call('setSong', JSON.stringify({ v: 5, mix: { dither: 0 }, tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }), 1));
    e.midi(144, 60, 100);
    e.render(.31);
    e.midi(176, 1, wheel);
    return e.render(.1).L;
  }
  const moved = await play(4), still = await play(0);
  const delta = moved.map((v, i) => Math.abs(v - (still[i] ?? 0)));
  const at = delta.findIndex(v => v > 1e-6), full = Math.max(...delta);
  assert(at >= 0 && full > .03);
  const firstMs = Math.max(...delta.slice(at, at + 48));
  assert(firstMs < .1 * full, 'first millisecond ' + firstMs + ', full change ' + full);
});
