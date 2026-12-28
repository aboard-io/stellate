// A held tone across both edges. Compare the whole bars, including the mixer's glide.
import test from 'node:test';
import assert from 'node:assert/strict';
import { M, C, Doc, SR, clone, engine, init, rms, pitchOf } from './hosts-kit.mjs';

test('sticky notes sound only in their bars and peel back to identical samples', async () => {
  await init(1);
  const s = clone(M.song);
  Object.assign(s.tracks[0], { mode: 0, level: 80, inserts: [],
    patterns: [{ name: 'A', len: 64, notes: [{ s: 0, n: 57, l: 64, v: 110 }] }],
    patch: M.patch({ filter: 0, cut: 127, res: 0, ops: [M.op({ type: 'OSC', wave: 0, level: 80, env: { a: 5, d: 100, s: 100, r: 50 } })] }) });
  s.bpm = 120; s.swing = 50;
  s.sections = [{ ...s.sections[0], bars: 4, repeat: 1 }];
  s.mix = Object.assign(M.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, limiter: 0, dither: 0 });
  Doc.load(s);
  const render = async () => {
    const e = await engine(JSON.parse(M.songForEngine()));
    e.call('transport', { mode: 'SONG' }); e.call('play');
    return e.play(6);
  };
  const dry = await render(), bar = 2 * SR;
  assert(rms(dry) > .01);
  for (const r of [...window.S88StickyData.fxStickies, ...window.S88StickyData.modStickies]) {
    assert(C.exec('sticky.put', { t: 0, id: r.id, bar: 1, beats: 4 }));
    const wet = await render(), delta = wet.map((v, i) => v - dry[i]);
    const diff = k => rms(delta.subarray(k * bar, (k + 1) * bar));
    assert(diff(0) < 2e-6 && diff(2) < 2e-6, r.id + ' outside ' + [diff(0), diff(2)]);
    assert(diff(1) > .001, r.id + ' inside ' + diff(1));
    if (r.id === 'riser') assert(pitchOf(wet.subarray(3.5 * SR, 3.9 * SR)).hz > 260);
    assert(C.exec('sticky.remove', { t: 0, i: 0 }));
  }
  assert.deepEqual(await render(), dry);
});
