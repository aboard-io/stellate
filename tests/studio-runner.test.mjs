import S88L10n from '../ui/lib/l10n/index.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const STUDIOS_DIR = path.join(ROOT, 'ui', 'spl', 'studios');
const LIBS_DIR = path.join(ROOT, 'ui', 'spl', 'libraries');

function loadStudioRuntime() {
  const ctx = {
    console,
    Math,
    Date,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Map,
    Set,
    RegExp,
    JSON,
    Float32Array,
    Uint8Array,
    Promise,
    require: createRequire(path.join(ROOT, 'ui', 'studio-runner.js')),
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(Object.assign(ctx, { S88L10n }));
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui', 'os', 'core', 'spl.js'), 'utf8'), ctx, { filename: 'spl.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui', 'studio-runner.js'), 'utf8'), ctx, { filename: 'studio-runner.js' });
  return ctx;
}

const diskLibLoader = async name => {
  const clean = String(name || '').replace(/[^a-zA-Z0-9_/-]/g, '');
  const p = path.join(LIBS_DIR, clean + '.spl');
  if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
  return '';
};

test('all 51 SPL studio files parse into valid interactive studio specs', async () => {
  const ctx = loadStudioRuntime();
  const runner = ctx.S88StudioRunner;
  const files = fs.readdirSync(STUDIOS_DIR).filter(f => f.endsWith('.spl')).sort();
  assert.ok(files.length >= 50, 'expected >= 50 studio files, got ' + files.length);

  const byId = new Map();
  const errors = [];
  for (const f of files) {
    const id = f.replace(/\.spl$/, '');
    const src = fs.readFileSync(path.join(STUDIOS_DIR, f), 'utf8');
    const spec = await runner.parseStudioSource(id, src, diskLibLoader, ctx.S88Spl);
    byId.set(id, spec);
    assert.ok(spec.title && spec.title.length > 0, id + ' missing title');
    assert.ok(spec.kind && spec.kind !== 'unknown', id + ' missing kind');
    if (spec.error) errors.push(`${id} (${spec.kind}): ${spec.error}`);
  }

  // Representative payload assertions across every studio family
  const acid = byId.get('acid');
  assert.equal(acid.kind, 'loop');
  assert.ok(acid.data.parts.length >= 3, 'acid has 3 parts');
  assert.ok(acid.data.pads.length >= 8, 'acid has 8 pads');
  assert.ok(acid.data.sliders.length >= 4, 'acid has 4 sliders');
  assert.ok(acid.data.start.length >= 2, 'acid has starter patterns');

  const dub = byId.get('dub-cartridge');
  assert.equal(dub.kind, 'sdk');
  assert.ok(dub.data.layout && dub.data.layout.kind, 'dub-cartridge has layout');
  assert.ok(Array.isArray(dub.data.lesson) && dub.data.lesson.length >= 3, 'dub-cartridge has 3 lesson steps');

  const west = byId.get('west-200');
  assert.equal(west.kind, 'rack');
  assert.ok(Array.isArray(west.data.knobs) && west.data.knobs.length >= 4, 'west-200 has knobs');
  assert.ok(Array.isArray(west.data.lesson) && west.data.lesson.length >= 4, 'west-200 has lesson steps');

  const echo = byId.get('tool-echo-chamber');
  assert.equal(echo.kind, 'dsp');
  assert.equal(echo.data.knobs.length, 4, 'echo chamber has 4 knobs');
  assert.ok(echo.data.nodes.length >= 8, 'echo chamber has DSP nodes');
  assert.ok(echo.data.wires.length >= 8, 'echo chamber has DSP wires');

  const dj = byId.get('dj');
  assert.equal(dj.kind, 'dj');
  assert.equal(dj.data.lesson.length, 8, 'dj has 8 lesson steps');

  const dnb = byId.get('drum-and-bass');
  assert.equal(dnb.kind, 'dnb');
  assert.equal(dnb.data.slices.length, 8, 'drum-and-bass has 8 slices');

  const tape = byId.get('tape');
  assert.equal(tape.kind, 'tape');
  assert.equal(tape.data.lesson.length, 12, 'tape has 12 lesson steps');

  const melody = byId.get('melody');
  assert.equal(melody.kind, 'melody');
  assert.equal(melody.data.lesson.length, 13, 'melody has 13 lesson steps');

  const mix = byId.get('mix');
  assert.equal(mix.kind, 'mix');
  assert.equal(mix.data.lesson.length, 6, 'mix has 6 lesson steps');

  const cubes = byId.get('cubes');
  assert.equal(cubes.kind, 'cube');
  assert.equal(cubes.data.lesson.length, 8, 'cubes has 8 lesson steps');

  const osc = byId.get('oscillator-study');
  assert.equal(osc.kind, 'study');
  assert.ok(osc.data.toolCalls.length >= 3, 'oscillator-study has tool calls');

  console.log(`Parsed ${files.length} studios cleanly. Non-fatal parse notes: ${errors.length}`);
  if (errors.length) console.log(errors.join('\n'));
  assert.equal(errors.length, 0, 'Expected zero SPL parse/eval errors across all studios:\n' + errors.join('\n'));
});
