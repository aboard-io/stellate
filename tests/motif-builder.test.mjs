import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');

function loadMotifBuilder() {
  const ctx = { console, Math, Array, Object, String, Number, Boolean, Map, Set, JSON, Infinity };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui', 'motif-builder.js'), 'utf8'), ctx, { filename: 'motif-builder.js' });
  return ctx.S88MotifBuilder;
}

test('buildPitchRows creates bass/lead ranges, filters scaleOnly, and tags root + chord tones', () => {
  const MB = loadMotifBuilder();
  const bassScale = MB.buildPitchRows('bass', 0, [0, 2, 4, 5, 7, 9, 11], 0, [0, 4, 7], true);
  assert.ok(bassScale.length === 15, 'C2..C4 major has 15 scale tones, got ' + bassScale.length);
  assert.equal(bassScale[0].midi, 60);
  assert.equal(bassScale[bassScale.length - 1].midi, 36);
  assert.ok(bassScale.filter(r => r.isRoot).length === 3, 'C2, C3, C4 are all roots');
  assert.ok(bassScale.some(r => r.label === 'E3' && r.isChordTone && !r.isRoot));

  const leadChromatic = MB.buildPitchRows('lead', 0, [0, 2, 4, 5, 7, 9, 11], 0, [0, 4, 7], false);
  assert.equal(leadChromatic.length, 25, 'C4..C6 chromatic has 25 notes');
});

test('computeContourSegments sorts notes, identifies peak, and flags strong-beat chord tones', () => {
  const MB = loadMotifBuilder();
  const rows = MB.buildPitchRows('lead', 0, [0, 2, 4, 5, 7, 9, 11], 0, [0, 4, 7], true);
  const rowMap = new Map(rows.map((r, i) => [r.midi, i]));
  const notes = [
    { s: 8, n: 62, l: 2 }, // strong beat, D4 (off chord C)
    { s: 0, n: 64, l: 2 }, // strong beat, E4 (on chord C)
    { s: 4, n: 72, l: 2 }, // strong beat, C5 (on chord C, peak!)
  ];
  const res = MB.computeContourSegments(notes, rowMap, 40, 20, [0, 4, 7], 0);
  assert.equal(res.annotated.length, 3);
  assert.equal(res.annotated[0].s, 0);
  assert.equal(res.annotated[0].isStrong, true);
  assert.equal(res.annotated[0].onChord, true);
  assert.equal(res.annotated[1].isPeak, true);
  assert.equal(res.annotated[2].isStrong, true);
  assert.equal(res.annotated[2].onChord, false);
  assert.ok(res.pointsStr.split(' ').length === 3);
});

test('renderMiniPreviewSvg generates valid SVG for notes, drums, and multi-track section previews', () => {
  const MB = loadMotifBuilder();
  const svgLead = MB.renderMiniPreviewSvg([{ s: 0, n: 60, l: 2 }, { s: 4, n: 67, l: 4 }], { width: 200, height: 60, role: 'lead' });
  assert.ok(svgLead.includes('<svg') && svgLead.includes('<rect') && svgLead.includes('<polyline'));

  const svgDrum = MB.renderMiniPreviewSvg([{ s: 0, n: 0, l: 1 }, { s: 4, n: 1, l: 1 }], { width: 200, height: 60, isDrum: true });
  assert.ok(svgDrum.includes('<svg') && svgDrum.includes('<rect'));

  const svgMulti = MB.renderMiniPreviewSvg({
    len: 64,
    tracks: [
      { role: 'drums', isDrum: true, notes: [{ s: 0, n: 0, l: 1 }] },
      { role: 'bass', notes: [{ s: 0, n: 36, l: 4 }] },
      { role: 'lead', notes: [{ s: 0, n: 64, l: 2 }, { s: 8, n: 67, l: 4 }] },
    ],
  });
  assert.ok(svgMulti.includes('<svg') && (svgMulti.match(/<rect/g) || []).length >= 4);
});
