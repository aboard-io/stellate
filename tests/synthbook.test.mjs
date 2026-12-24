import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const SKETCH_SRC = fs.readFileSync(path.join(ROOT, 'ui', 'kit', 'sketch-paper.js'), 'utf8');
const PAGES_SRC = fs.readFileSync(path.join(ROOT, 'ui', 'synthbook-pages.js'), 'utf8');

function loadAll() {
  const ctx = { Math, Number, String, Array, Object, JSON, Map, console, setTimeout, clearTimeout };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(SKETCH_SRC, ctx, { filename: 'sketch-paper.js' });
  vm.runInNewContext(PAGES_SRC, ctx, { filename: 'synthbook-pages.js' });
  return { sk: ctx.S88Sketch, pg: ctx.S88SynthbookPages };
}

test('Synthbook defines 22 historical pages across 5 chapters and all referenced SPL rack files exist', () => {
  const { pg } = loadAll();
  assert.equal(pg.CHAPTERS.length, 5);
  assert.equal(pg.PAGES.length, 22);
  for (const p of pg.PAGES) {
    const abs = path.join(ROOT, 'ui', p.rackPath);
    assert.ok(fs.existsSync(abs), `missing rack ${p.rackPath} for page ${p.id}`);
  }
});

test('All 20 declarative Synthbook pages compile cleanly via S88Sketch.compilePage with zero <text> tags', () => {
  const { sk, pg } = loadAll();
  let compiled = 0;
  for (const p of pg.PAGES) {
    if (p.customMount) continue;
    const svg = sk.compilePage(p.spec, {});
    assert.ok(svg.startsWith('<svg class="sb-svg"'), `${p.id} must emit SVG`);
    assert.equal(svg.includes('<text'), false, `${p.id} must contain zero <text> font tags`);
    assert.ok(svg.includes('sb-hand-writing'), `${p.id} must emit scribbly vector handwriting`);
    compiled++;
  }
  assert.equal(compiled, 20);
});

test('All 14 new Synthbook sb-*.spl racks execute cleanly via tools/spl.js', () => {
  const splTool = path.join(ROOT, 'tools', 'spl.js');
  const rackDir = path.join(ROOT, 'ui', 'spl', 'racks');
  const files = fs.readdirSync(rackDir).filter(f => f.startsWith('sb-') && f.endsWith('.spl')).sort();
  assert.equal(files.length, 14);
  for (const f of files) {
    const res = spawnSync(process.execPath, [splTool, path.join(rackDir, f)], { encoding: 'utf8' });
    assert.equal(res.status, 0, `${f} failed: ${res.stderr}`);
    const out = `${res.stdout || ''}\n${res.stderr || ''}`;
    assert.match(out, /commands,\s*\d+\s*steps/, `unexpected SPL output for ${f}: ${out}`);
  }
});
