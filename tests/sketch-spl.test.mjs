import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const SKETCH_SRC = fs.readFileSync(path.join(ROOT, 'ui', 'kit', 'sketch-paper.js'), 'utf8');

function loadSketch() {
  const ctx = { Math, Number, String, Array, Object, JSON, Map, console, setTimeout, clearTimeout };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ui', 'kit', 'keybed.js'), 'utf8'), ctx, { filename: 'keybed.js' });
  vm.runInNewContext(SKETCH_SRC, ctx, { filename: 'sketch-paper.js' });
  return ctx.S88Sketch;
}

test('S88Sketch exports drawing primitives and renders thick scribbly vector paths with zero <text> tags', () => {
  const sk = loadSketch();
  assert.equal(typeof sk.handWrite, 'function');
  assert.equal(typeof sk.crookedBoxPaths, 'function');
  assert.equal(typeof sk.sketchCircleD, 'function');
  assert.equal(typeof sk.woodCheek, 'function');
  assert.equal(typeof sk.createSplHost, 'function');

  const svg = sk.handWrite('MONO SYNTH', 40, 20, { size: 13.5, italic: true, classPrefix: 'md', seed: 42 });
  assert.ok(svg.includes('class="md-hand-writing"'));
  assert.ok(svg.includes('class="md-hand-stroke"'));
  assert.ok(svg.includes('class="md-hand-stroke md-hand-bleed"'));
  assert.equal(svg.includes('<text'), false);
  assert.ok(svg.includes('Q '), 'should emit curved quadratic Bezier strokes');

  const host = sk.createSplHost({ rackPath: 'spl/racks/model-d.spl', track: 1, title: '3 OSCILLATOR MONO' });
  assert.equal(host.available(), false, 'no S88 runtime inside plain Node VM');
  assert.equal(host.rackPath, 'spl/racks/model-d.spl');
});

test('model-d.spl and west-distributor.spl exist and execute cleanly via tools/spl.js', () => {
  const splTool = path.join(ROOT, 'tools', 'spl.js');
  for (const rel of ['ui/spl/racks/model-d.spl', 'ui/spl/racks/west-distributor.spl']) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `missing ${rel}`);
    const res = spawnSync(process.execPath, [splTool, abs], { encoding: 'utf8' });
    assert.equal(res.status, 0, `${rel} failed: ${res.stderr}`);
    const out = `${res.stdout || ''}\n${res.stderr || ''}`.trim();
    assert.match(out, /commands,\s*\d+\s*steps/, `unexpected SPL output for ${rel}: ${out}`);
  }
});
