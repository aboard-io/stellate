// Public hands and the private lane destinations sent by song-automation.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from '../tools/sing/engine/hear.mjs';
import bank from '../ui/presets/patches.json' with { type: 'json' };

const path = ['tracks', 0, 'patch'];
const hand = key => [...path, 'instrument', 'controls', key];
const patch = bank.find(p => p.patch.instrument?.id === 'drawbar-organ').patch;
async function organ(autos = [], tuningCents = 0) {
  const e = await start({ cards: [] });
  const song = { v: 5, bpm: 120, mix: { gain: 1, glue: 0, tape: 0 }, autos,
    tracks: [{ mode: 0, level: 80, patch: { ...patch, tuningCents }, patterns: [{ name: 'A', len: 32, notes: [{ s: 0, n: 60, l: 24, v: 95 }] }] }] };
  assert(e.call('setSong', JSON.stringify(song)));
  e.process(4800);
  e.call('transport', { mode: 'SONG' });
  e.call('play');
  e.process(24000);
  return e;
}

test('a model hand takes only its own lane until stop', async () => {
  const e = await organ([['level', ['level']], ['click', ['ops', 0, 'damp']], ['bars', ['ops', 0, 'pos']]]
    .map(([id, dest]) => ({ id, at: hand(id).join('.'), lo: 0, hi: 100,
      pts: [0, .3, 0, 1, .9, 0], to: [{ p: [...path, ...dest] }] })));
  const live = () => JSON.parse(e.m.UTF8ToString(e.m._s88_status(0))).transport.autos.map(x => x != null);
  assert.deepEqual(live(), [true, true, true]);
  assert(e.call('setValues', [[hand('level'), 73], [hand('click'), 40]]));
  e.process(4800);
  assert.deepEqual(live(), [false, false, true]);
  e.call('stop');
  e.process(4800);
  e.call('play');
  e.process(4800);
  assert.deepEqual(live(), [true, true, true]);
});

test('a public Level move takes about 20 ms', async () => {
  const e = await organ(), reference = await organ();
  assert(e.call('setValues', [[hand('level'), 45]]));
  const x = e.process(2400)[0], y = reference.process(2400)[0];
  const power = a => a.reduce((s, v) => s + v * v, 0);
  const ratio = i => Math.sqrt(power(x.subarray(i, i + 240)) / power(y.subarray(i, i + 240)));
  assert(ratio(0) > .85 && ratio(480) < .85 && ratio(480) > .55 && ratio(1800) < .55);
});

test('a public lane moves a held note just like its bound field', async () => {
  const level = hand('level');
  async function take(p) {
    const e = await organ(p ? [{ id: 'v', at: level.join('.'), lo: 45, hi: 110,
      pts: [0, 45 / 65, 0, .2, 0, 0], to: [{ p }] }] : []);
    return e.process(2400)[0];
  }
  const x = await take(level), y = await take([...path, 'level']), full = await take();
  const power = a => a.reduce((s, v) => s + v * v, 0);
  assert(power(x.map((a, i) => a - y[i])) < 1e-9 * power(y));
  assert(Math.abs(Math.sqrt(power(x) / power(full)) - .5) < .02);
});

test('an additive Tune lane counts the program tuning once', async () => {
  const tune = hand('tune');
  const e = await organ([{ id: 't', at: tune.join('.'), lo: -50, hi: 50, add: 1,
    pts: [0, .6, 0], to: [{ p: tune }] }], 20);
  const h = JSON.parse(e.m.UTF8ToString(e.m._s88_status(0))).transport.autos[0];
  assert(h != null && Math.abs(h - 10) < .001);
});

const energy = x => x.reduce((sum, v) => sum + v * v, 0);
const model = id => bank.find(p => p.patch.instrument?.id === id).patch;
for (const [id, key, value] of [
  ['steel-guitar', 'decay', 65], ['violin', 'expression', 0], ['melodic-tom', 'velocity', 100],
]) test(`a ${id} ${key} drag agrees with rebuilding the track`, async () => {
  async function take(command) {
    const e = await start({ cards: [] });
    const patch = { ...model(id), ...(id === 'melodic-tom' && { modelVelocity: 20 }) };
    const notes = [{ s: 1, n: 60, l: 6, v: 55, j: id === 'violin' ? 4 : 0 }];
    assert(e.call('setSong', JSON.stringify({ v: 5, bpm: 120, tracks: [
      { mode: 0, level: 80, patch, decay: 80, patterns: [{ name: 'A', len: 32, notes }] }] })));
    e.process(4800);
    assert(e.call(command, [[hand(key), value]]));
    e.process(4800);
    e.call('play');
    return e.process(48000)[0];
  }
  const x = await take('setValues'), y = await take('editSong');
  assert(energy(y) > 1e-6 && energy(x.map((v, i) => v - y[i])) < 1e-9 * energy(y));
});

const flat = key => [{ id: key, at: hand(key).join('.'), lo: 0, hi: 100, pts: [0, .45, 0], to: [{ p: hand(key) }] }];
const height = e => JSON.parse(e.m.UTF8ToString(e.m._s88_status(0))).transport.autos[0];

test('Tune follows a change of tuningCents', async () => {
  const e = await organ([{ ...flat('tune')[0], add: 1, lo: -50, hi: 50, pts: [0, .6, 0] }]);
  assert(e.call('setValues', [[[...path, 'tuningCents'], 40]]));
  e.process(4800);
  assert(Math.abs(height(e) - 10) < .001, String(height(e)));
});

test('replacing an organ drops its Bars binding', async () => {
  const e = await organ(flat('bars'));
  assert.equal(height(e), 45);
  assert(e.call('editSong', [[path, model('violin')]]));
  e.process(4800);
  assert.equal(height(e), null);
});

test('editSong takes a flat lane with the same ramp as setValues', async () => {
  async function take(command) {
    const e = await organ(flat('level'));
    assert(e.call(command, [[hand('level'), 100]]));
    return e.process(960)[0];
  }
  const x = await take('editSong'), y = await take('setValues');
  assert(energy(x.map((v, i) => v - y[i])) < 1e-9 * energy(y));
});

test('quick replay restores a flat lane during a hand ramp', async () => {
  async function take(value) {
    const e = await organ(flat('level'));
    assert(e.call('setValues', [[hand('level'), value]]));
    e.process(128);
    e.call('stop');
    e.process(128);
    e.call('play');
    e.process(24000);
    return energy(e.process(4800)[0]);
  }
  const ratio = await take(100) / await take(45);
  assert(Math.abs(ratio - 1) < .01, String(ratio));
});

test('a cutoff lane reaches a held flugelhorn with its own modulation copy', async () => {
  async function take(cut) {
    const e = await start({ cards: [] });
    const patch = { ...model('flugelhorn'), filter: 1, cut: 110, keytrack: 0 };
    const autos = [{ id: 'cut', at: 'tracks.0.patch.cut', lo: 0, hi: 127,
      pts: [0, 110 / 127, 4, .15, cut / 127, 0], to: [{ p: [...path, 'cut'] }] }];
    const notes = [{ s: 0, n: 60, l: 24, v: 95 }];
    assert(e.call('setSong', JSON.stringify({ v: 5, bpm: 120, autos, tracks: [
      { mode: 0, level: 80, patch, patterns: [{ name: 'A', len: 32, notes }] }] })));
    e.process(4800);
    e.call('transport', { mode: 'SONG' });
    e.call('play');
    e.process(24000);
    return energy(e.process(4800)[0]);
  }
  assert(await take(15) < .1 * await take(110));
});
