import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const CE = require('../ui/chord-editor.js');

function loadTheoryAndSpl() {
  const ctx = { console, window: {}, S88: { SCALES: { MAJOR: [0, 2, 4, 5, 7, 9, 11], MINOR: [0, 2, 3, 5, 7, 8, 10] } } };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(new URL('../ui/os/music/theory.js', import.meta.url), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(new URL('../ui/os/core/spl.js', import.meta.url), 'utf8'), ctx);
  return ctx;
}

test('cofGeometry places tonic at 12 o clock (slot 0) for major and minor keys', () => {
  const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  // G major (pc=7)
  const gGeo = CE.cofGeometry(7, [0, 2, 4, 5, 7, 9, 11], names);
  const gTonic = gGeo.wedges.find(w => w.slot === 0 && w.z === 0);
  assert.equal(gTonic.pc, 7);
  assert.equal(gTonic.isTonic, true);
  assert.equal(gTonic.roman, 'I');
  assert.ok(gTonic.cy < gGeo.cy - 100, 'tonic wedge should sit at the top of the circle');

  // E minor (pc=4) -> relative major G (pc=7) sits at slot 0 outer, Em at slot 0 inner
  const emGeo = CE.cofGeometry(4, [0, 2, 3, 5, 7, 8, 10], names);
  const emTonic = emGeo.wedges.find(w => w.slot === 0 && w.z === 1);
  assert.equal(emTonic.pc, 4);
  assert.equal(emTonic.isTonic, true);
  assert.equal(emTonic.roman, 'i');
});

test('cofCellFromPoint maps outer/inner coordinates and rejects hub/outside', () => {
  const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const geo = CE.cofGeometry(0, [0, 2, 4, 5, 7, 9, 11], names);
  assert.equal(CE.cofCellFromPoint(geo, 180, 180), null); // hub center
  assert.equal(CE.cofCellFromPoint(geo, 180, 1), null);   // outside rim (r=179 > r2+8=178)

  const topMaj = CE.cofCellFromPoint(geo, 180, 40);
  assert.ok(topMaj);
  assert.equal(topMaj.pc, 0);
  assert.equal(topMaj.z, 0);

  const topMin = CE.cofCellFromPoint(geo, 180, 90);
  assert.ok(topMin);
  assert.equal(topMin.pc, 9);
  assert.equal(topMin.z, 1);
});

test('cofDotPositions spreads repeated chords on the same wedge', () => {
  const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const geo = CE.cofGeometry(4, [0, 2, 3, 5, 7, 8, 10], names);
  const dots = CE.cofDotPositions(geo, [
    { pc: 4, z: 1, beats: 4, label: 'Em' },
    { pc: 0, z: 0, beats: 4, label: 'C' },
    { pc: 2, z: 0, beats: 4, label: 'D' },
    { pc: 4, z: 1, beats: 4, label: 'Em' },
  ]);
  assert.equal(dots.length, 4);
  const d0 = dots[0];
  const d3 = dots[3];
  const dist = Math.hypot(d0.x - d3.x, d0.y - d3.y);
  assert.ok(dist > 8, `repeated Em dots must be separated (got dist=${dist.toFixed(2)})`);

  // Single dot on C major (dots[1]) must stay separated from wedge label position
  const cWedge = geo.byKey['0:0'];
  const lblDist = Math.hypot(dots[1].x - cWedge.lblX, dots[1].y - cWedge.lblY);
  assert.ok(lblDist >= 20, `dot must stay separated from wedge label (got ${lblDist.toFixed(2)}px)`);
  const emWedge = geo.byKey['1:4'];
  const minLblDist = Math.hypot(dots[0].x - emWedge.lblX, dots[0].y - emWedge.lblY);
  assert.ok(minLblDist >= 18, `minor dot must stay separated from minor wedge label (got ${minLblDist.toFixed(2)}px)`);
});

test('voicesLayout computes voice-leading edges and pedal spans via S88Chords', () => {
  const { S88Chords } = loadTheoryAndSpl();
  const song = { key: 4, scale: 'MINOR' };
  const chords = [
    { deg: 'i', q: 'MIN', beats: 4, pedal: { note: 'E', span: 2 } },
    { deg: 'VI', q: 'MAJ', beats: 4 },
    { deg: 'VII', q: 'MAJ', beats: 4 },
  ];
  const layout = CE.voicesLayout(chords, song, S88Chords);
  assert.equal(layout.columns.length, 3);
  assert.ok(layout.edges.length >= 6, 'expected voice-leading edges between adjacent chords');
  assert.equal(layout.pedals.length, 1);
  assert.equal(layout.pedals[0].fromCol, 0);
  assert.equal(layout.pedals[0].toCol, 1);
  assert.equal(layout.pedals[0].note, 'E');
  assert.ok(layout.minMidi <= 60 && layout.maxMidi >= 68);
});

test('tonnetzGeometry keeps every vertex and circle margin strictly inside viewBox', () => {
  const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const tz = CE.tonnetzGeometry(4, [0, 2, 3, 5, 7, 8, 10], names);
  assert.equal(tz.vbW, 490);
  assert.equal(tz.vbH, 228);
  assert.equal(tz.vertices.length, 24);
  const minX = Math.min(...tz.vertices.map(v => v.x));
  const maxX = Math.max(...tz.vertices.map(v => v.x));
  const minY = Math.min(...tz.vertices.map(v => v.y));
  const maxY = Math.max(...tz.vertices.map(v => v.y));
  // Root vertex circle radius is 10.5px + stroke width 2px -> >= 12px clearance
  assert.ok(minX >= 12, `left vertex margin too small (${minX})`);
  assert.ok(tz.vbW - maxX >= 12, `right vertex margin too small (${tz.vbW - maxX})`);
  assert.ok(minY >= 12, `top vertex margin too small (${minY})`);
  assert.ok(tz.vbH - maxY >= 12, `bottom vertex margin too small (${tz.vbH - maxY})`);
  // Symmetric padding
  assert.equal(minX, tz.vbW - maxX);
  assert.equal(minY, tz.vbH - maxY);
});

test('ui-home.spl and split ui-*.spl modules parse cleanly with zero duplicate top-level defs', () => {
  const { S88Spl } = loadTheoryAndSpl();
  const libDir = new URL('../ui/spl/libraries/', import.meta.url);
  const files = fs.readdirSync(libDir).filter(f => f.startsWith('ui-') && f.endsWith('.spl')).sort();
  assert.ok(files.includes('ui-home.spl') && files.includes('ui-prim.spl'));
  const seen = new Map();
  for (const fname of files) {
    const rel = '../ui/spl/libraries/' + fname;
    const src = fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.ok(src.length < 20000, `${fname} exceeds 20000 chars (${src.length})`);
    const parsed = S88Spl.parse(src);
    assert.ok(parsed.ok, `${fname} parse error line ${parsed.line}: ${parsed.error}`);
    src.split(/\n/).forEach((ln, i) => {
      const m = /^def\s+([A-Za-z_]\w*)/.exec(ln);
      if (m) {
        const k = m[1].toUpperCase();
        assert.ok(!seen.has(k), `Duplicate def ${k} at ${rel}:${i + 1} (already at ${seen.get(k)})`);
        seen.set(k, `${rel}:${i + 1}`);
      }
    });
  }
});
