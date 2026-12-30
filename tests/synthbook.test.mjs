import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import S88L10n from '../ui/lib/l10n/index.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const SKETCH_SRC = fs.readFileSync(path.join(ROOT, 'ui', 'kit', 'sketch-paper.js'), 'utf8');
const DRUMS_SRC = fs.readFileSync(path.join(ROOT, 'ui', 'synthbook-drums.js'), 'utf8');
const PAGES_SRC = fs.readFileSync(path.join(ROOT, 'ui', 'synthbook-pages.js'), 'utf8');

function loadAll() {
  const ctx = { S88L10n, Math, Number, String, Array, Object, JSON, Map, console, setTimeout, clearTimeout };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ui', 'kit', 'keybed.js'), 'utf8'), ctx, { filename: 'keybed.js' });
  vm.runInNewContext(SKETCH_SRC, ctx, { filename: 'sketch-paper.js' });
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ui', 'synthbook-monos.js'), 'utf8'), ctx, { filename: 'synthbook-monos.js' });
  vm.runInNewContext(DRUMS_SRC, ctx, { filename: 'synthbook-drums.js' });
  vm.runInNewContext(PAGES_SRC, ctx, { filename: 'synthbook-pages.js' });
  return { sk: ctx.S88Sketch, pg: ctx.S88SynthbookPages };
}

test('Synthbook defines 37 pages across 5 chapters and all referenced SPL rack files exist', () => {
  const { pg } = loadAll();
  assert.equal(pg.CHAPTERS.length, 5);
  assert.equal(pg.PAGES.length, 37);
  for (const p of pg.PAGES) {
    const abs = path.join(ROOT, 'ui', p.rackPath);
    assert.ok(fs.existsSync(abs), `missing rack ${p.rackPath} for page ${p.id}`);
  }
});

test('All declarative Synthbook pages compile cleanly via S88Sketch.compilePage with zero <text> tags', () => {
  const { sk, pg } = loadAll();
  let compiled = 0;
  for (const p of pg.PAGES) {
    if (p.customMount) continue;
    const svg = sk.compilePage(p.spec, {});
    assert.ok(svg.startsWith('<svg class="sb-svg"'), `${p.id} must emit SVG`);
    assert.equal(svg.includes('<text'), false, `${p.id} must contain zero <text> font tags`);
    assert.ok(svg.includes('sb-hand-stroke'), `${p.id} must emit scribbly vector handwriting`);
    compiled++;
  }
  assert.equal(compiled, 35);
});

test('every control drawn on a page is wired to its sound, and every wire has a control', () => {
  const { pg } = loadAll();
  for (const p of pg.PAGES) {
    if (p.customMount) continue;
    const s = p.spec, all = [...(s.knobs || []), ...(s.sliders || []), ...(s.rockers || [])].map(k => k.id);
    for (const k of s.xys || []) all.push(k.id + '.x', k.id + '.y');
    if (s.ribbon) all.push(s.ribbon.id);
    for (const k of s.matrices || []) for (let r = 1; r <= k.rows; r++) for (let c = 1; c <= k.cols; c++) all.push(`${k.id}.${r}.${c}`);
    for (const k of [...(s.bars || []), ...(s.steps || [])]) for (let i = 1; i <= (k.count || 16); i++) all.push(`${k.id}.${i}`);
    assert.equal(new Set(all).size, all.length, `${p.id}: two controls of one name`);
    for (const k of Object.keys(p.wire || {})) assert.ok(all.includes(k), `${p.id}: ${k} is wired and not drawn`);
    // (what more and notes read of the controls, as they are worked out)
    const read = new Set(Object.keys(p.wire || {})), v = new Proxy({}, { get: (_, k) => { read.add(String(k)); return 1; } });
    if (p.more) p.more(v); if (p.notes) p.notes(v);
    for (const k of all) assert.ok(read.has(k), `${p.id}: ${k} is drawn and does nothing`);
  }
});

test('All Synthbook sb-*.spl racks (15 base + presets) execute cleanly via tools/spl.js', () => {
  const splTool = path.join(ROOT, 'tools', 'spl.js');
  const rackDir = path.join(ROOT, 'ui', 'spl', 'racks');
  const files = fs.readdirSync(rackDir).filter(f => f.startsWith('sb-') && f.endsWith('.spl')).sort();
  assert.ok(files.length >= 15, `expected at least 15 sb-*.spl racks, got ${files.length}`);
  for (const base of [
    'sb-additive.spl', 'sb-phase.spl', 'sb-fm6.spl', 'sb-ensemble.spl', 'sb-chorus6.spl',
    'sb-tapekeys.spl', 'sb-ondes.spl', 'sb-wavetable.spl', 'sb-radiophonic.spl', 'sb-sampler.spl',
    'sb-modular3.spl', 'sb-theremin.spl', 'sb-tonewheel.spl', 'sb-pinmatrix.spl', 'sb-vector.spl',
  ]) assert.ok(files.includes(base), `missing base Synthbook rack ${base}`);
  for (const f of files) {
    const res = spawnSync(process.execPath, [splTool, path.join(rackDir, f)], { encoding: 'utf8' });
    assert.equal(res.status, 0, `${f} failed: ${res.stderr}`);
    const out = `${res.stdout || ''}\n${res.stderr || ''}`;
    assert.match(out, /commands,\s*\d+\s*steps/, `unexpected SPL output for ${f}: ${out}`);
  }
});
