import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import S88L10n from '../ui/lib/l10n/index.js';
import path from 'node:path';

const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadGQ() {
  const ctx = { S88L10n,
    window: null,
    globalThis: null,
    console,
    Math,
    Object,
    Array,
    Number,
    String,
    Set,
    Map,
    JSON,
    RegExp,
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(rootDir, 'ui/genre-qualities.js'), 'utf8'), ctx, { filename: 'ui/genre-qualities.js' });
  return ctx.S88GenreQual;
}

const GQ = loadGQ();

function makeSong() {
  return {
    key: 0,
    scale: 'MAJOR',
    swing: 50,
    sections: [
      { scene: 0, bars: 4, repeat: 1 },
      { scene: 1, bars: 4, repeat: 1 },
    ],
    scenes: [
      { id: 0, name: 'A', pats: [0, 0] },
      { id: 1, name: 'B', pats: [0, 0] }, // intentionally shared pattern to test unlinking
    ],
    tracks: [
      {
        name: 'DRUMS',
        mode: 3,
        sends: [20, 10, 0],
        patterns: [
          {
            name: 'BEAT',
            len: 64,
            notes: [
              { s: 0, n: 0, l: 1, v: 90 },
              { s: 4, n: 1, l: 1, v: 85 },
              { s: 8, n: 0, l: 1, v: 90 },
              { s: 12, n: 1, l: 1, v: 85 },
              { s: 16, n: 0, l: 1, v: 90 },
              { s: 20, n: 1, l: 1, v: 85 },
            ],
          },
        ],
      },
      {
        name: 'LEAD',
        mode: 0,
        sends: [30, 20, 10],
        patch: { cutoff: 80, res: 25, drive: 10 },
        patterns: [
          {
            name: 'MEL',
            len: 64,
            notes: [
              { s: 0, n: 60, l: 4, v: 80 },
              { s: 4, n: 64, l: 4, v: 80 },
              { s: 8, n: 67, l: 4, v: 80 },
              { s: 12, n: 72, l: 4, v: 80 },
              { s: 16, n: 69, l: 4, v: 80 },
              { s: 22, n: 67, l: 2, v: 78 },
            ],
          },
        ],
      },
    ],
  };
}

test('QUALITIES has 6 dimensions and all ARC_PRESETS generate valid curves', () => {
  const ids = GQ.QUALITIES.map(q => q.id);
  assert.deepEqual(Array.from(ids), ['energy', 'complexity', 'tension', 'groove', 'space', 'warmth']);
  for (const arc of GQ.ARC_ORDER) {
    const curves = GQ.makePresetCurves(arc, 12);
    for (const qid of ids) {
      const pts = curves[qid];
      assert.ok(pts.length >= 2, `preset ${arc}/${qid} needs >= 2 pts`);
      assert.equal(pts[0].bar, 0);
      assert.equal(pts[pts.length - 1].bar, 12);
    }
  }
});

test('sampleCurve interpolates accurately and clamps bounds', () => {
  const pts = [{ bar: 0, val: 0.2 }, { bar: 4, val: 1.0 }, { bar: 8, val: 0.6 }];
  assert.equal(GQ.sampleCurve(pts, -2), 0.2);
  assert.equal(GQ.sampleCurve(pts, 0), 0.2);
  assert.ok(Math.abs(GQ.sampleCurve(pts, 2) - 0.6) < 1e-6);
  assert.equal(GQ.sampleCurve(pts, 4), 1.0);
  assert.ok(Math.abs(GQ.sampleCurve(pts, 6) - 0.8) < 1e-6);
  assert.equal(GQ.sampleCurve(pts, 99), 0.6);
});

test('transformSong does not mutate baseline and unlinks shared patterns across divergent sections', () => {
  const base = makeSong();
  const snap = JSON.stringify(base);
  const curves = GQ.makePresetCurves('flat', 8);
  curves.energy = [{ bar: 0, val: 0.1 }, { bar: 4, val: 0.15 }, { bar: 4.25, val: 0.98 }, { bar: 8, val: 0.98 }];
  curves.complexity = [{ bar: 0, val: 0.1 }, { bar: 4, val: 0.1 }, { bar: 4.25, val: 0.95 }, { bar: 8, val: 0.95 }];

  const res = GQ.transformSong(base, curves);
  assert.equal(JSON.stringify(base), snap, 'baseline song must not be mutated');
  assert.notEqual(res.scenes[0].pats[0], res.scenes[1].pats[0], 'shared drum pattern must be unlinked');
  assert.notEqual(res.scenes[0].pats[1], res.scenes[1].pats[1], 'shared melodic pattern must be unlinked');

  const sec1Drums = res.tracks[0].patterns[res.scenes[0].pats[0]].notes;
  const sec2Drums = res.tracks[0].patterns[res.scenes[1].pats[0]].notes;
  assert.ok(sec2Drums.length > sec1Drums.length, 'high energy/complexity section must be denser than low section');
  const avgVel = ns => ns.reduce((a, b) => a + b.v, 0) / ns.length;
  assert.ok(avgVel(sec2Drums) > avgVel(sec1Drums), 'high energy section must have higher velocity');
});

test('groove raises swing and space lengthens notes and sends', () => {
  const base = makeSong();
  const curvesHi = GQ.makePresetCurves('flat', 8);
  curvesHi.groove = [{ bar: 0, val: 0.95 }, { bar: 8, val: 0.95 }];
  curvesHi.space = [{ bar: 0, val: 0.95 }, { bar: 8, val: 0.95 }];
  const resHi = GQ.transformSong(base, curvesHi);
  assert.ok(resHi.swing >= 62, `expected swung groove >= 62, got ${resHi.swing}`);
  assert.ok(resHi.tracks[1].sends[0] > base.tracks[1].sends[0], 'high space must boost send depth');

  const curvesLo = GQ.makePresetCurves('flat', 8);
  curvesLo.groove = [{ bar: 0, val: 0.1 }, { bar: 8, val: 0.1 }];
  curvesLo.space = [{ bar: 0, val: 0.1 }, { bar: 8, val: 0.1 }];
  const resLo = GQ.transformSong(base, curvesLo);
  assert.equal(resLo.swing, 50);
  const avgLen = ns => ns.reduce((a, b) => a + b.l, 0) / ns.length;
  assert.ok(avgLen(resHi.tracks[1].patterns[0].notes) > avgLen(resLo.tracks[1].patterns[0].notes), 'high space must sustain longer than low space');
});
