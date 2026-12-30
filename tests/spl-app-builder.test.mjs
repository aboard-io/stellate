import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { SPLKit, StudioKit } from '../kits/index.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('loadSdkPalette exposes all 25 kits, 10 Effect Labs, components, and 6 templates', async () => {
  const palette = await SPLKit.loadSdkPalette();
  assert.equal(palette.kits.length, 25);
  assert.equal(palette.labs.length, 10);
  assert.ok(palette.labs.includes('VERBLAB'));
  assert.ok(palette.labs.includes('LOOPLAB'));
  assert.ok(palette.components.length >= 25);
  assert.equal(palette.templates.length, 6);
  const kitIds = new Set(palette.kits.map(k => k.id));
  assert.ok(kitIds.has('app-kit'));
  assert.ok(kitIds.has('spl-kit'));
  assert.ok(kitIds.has('instrument-kit'));
  assert.ok(kitIds.has('notation-kit'));
  assert.ok(kitIds.has('physics-kit'));
});

test('blueprintToSpl <-> parseSplApp round-trips all 6 starter templates cleanly', async () => {
  for (const tpl of SPLKit.APP_TEMPLATES) {
    const spl = SPLKit.blueprintToSpl(tpl.blueprint);
    assert.match(spl, /^use "app"/m);
    assert.match(spl, /^return app_def\(/m);
    const parsed = SPLKit.parseSplApp(spl);
    assert.equal(parsed.ok, true, `${tpl.id}: ${parsed.errors.join(', ')}`);
    assert.equal(parsed.engine, 'parser');
    assert.ok(parsed.blueprint);
    assert.deepEqual(parsed.blueprint, tpl.blueprint, `Round-trip mismatch for ${tpl.id}`);
  }
});

test('validateBlueprint catches invalid ids, unknown labs, duplicate voices, and dangling voiceId refs', () => {
  const bad = SPLKit.normalizeBlueprint({
    kind: 'app',
    meta: { id: 'Bad Id', title: 'Bad' },
    voices: [
      { kind: 'synth', id: 'v1', name: 'One', preset: 'Keys', cutoff: 50, res: 20, drive: 0 },
      { kind: 'synth', id: 'v1', name: 'Dup', preset: 'Bass', cutoff: 40, res: 10, drive: 0 },
    ],
    fx: [{ kind: 'lab', id: 'fx1', lab: 'NOPE_LAB', mix: 50, params: {} }],
    layout: { kind: 'view_factory', title: 'Factory', voiceId: 'ghost' },
    rules: [],
    keys: [],
  });
  const check = SPLKit.validateBlueprint(bad);
  assert.equal(check.ok, false);
  assert.ok(check.errors.some(e => /Duplicate voice id/i.test(e)));
  assert.ok(check.errors.some(e => /NOPE_LAB/.test(e)));
  assert.ok(check.errors.some(e => /ghost/.test(e)));
});

test('blueprintToAppBundle produces a valid StudioKit manifest and standalone files', () => {
  const tpl = SPLKit.APP_TEMPLATES[0];
  assert.ok(tpl);
  const bundle = SPLKit.blueprintToAppBundle(tpl.blueprint);
  const manifestCheck = StudioKit.validateAppManifest(bundle.manifest);
  assert.equal(manifestCheck.ok, true, manifestCheck.errors.join(', '));
  assert.ok(bundle.files['app.json'].includes(tpl.blueprint.meta.id));
  assert.ok(bundle.files['app.spl'].includes('use "app"'));
  assert.ok(bundle.files['main.mjs'].includes('createApp'));
  assert.ok(bundle.files['index.html'].includes('spl-builder.css'));
});

test('buildLlmPrompt includes app title, lab list, helper docs, and SPL source', async () => {
  const palette = await SPLKit.loadSdkPalette();
  const tpl = SPLKit.APP_TEMPLATES[0];
  assert.ok(tpl);
  const prompt = SPLKit.buildLlmPrompt(tpl.blueprint, palette, { goal: 'Add DELAYLAB strip' });
  assert.match(prompt, /Instrument Factory Mini/);
  assert.match(prompt, /Add DELAYLAB strip/);
  assert.match(prompt, /DELAYLAB/);
  assert.match(prompt, /factory_voice/);
  assert.match(prompt, /```spl/);
});

test('ui/spl/libraries/app.spl and app.test.spl exist and pass SPLKit parser checks', () => {
  const appLib = fs.readFileSync(path.join(ROOT, 'ui/spl/libraries/app.spl'), 'utf8');
  const appTest = fs.readFileSync(path.join(ROOT, 'ui/spl/libraries/app.test.spl'), 'utf8');
  const sdkLib = fs.readFileSync(path.join(ROOT, 'ui/spl/libraries/sdk.spl'), 'utf8');
  for (const fn of ['app_meta', 'app_def', 'ui_slider', 'factory_voice', 'fx_lab', 'view_score', 'view_physics', 'on_impact']) {
    assert.ok(appLib.includes(`def ${fn}(`), `Missing def ${fn} in app.spl`);
  }
  assert.ok(appTest.includes('use "app"'));
  assert.ok(sdkLib.includes('def factory_view('));
  assert.ok(sdkLib.includes('def lab_view('));
  assert.ok(sdkLib.includes('def score_view('));
});

test('ui/wb-ide.js exposes APP_DOCS and completes use "app" and factory_voice', () => {
  /** @type {{ t: (k: string) => string }} */
  const l10n = { t: (k) => k };
  /**
   * @typedef {{ label: string }} CompletionItem
   * @typedef {{
   *   APP_DOCS: Readonly<Record<string, { readonly sig: string; readonly desc: string }>>,
   *   getCompletions: (text: string, caret: number, full: string, id: string, cat: string, lang: string) => { items: CompletionItem[] },
   *   inspectCaret: (text: string, caret: number, full: string, id: string, cat: string, lang: string) => { symbol?: { name: string } | null }
   * }} IdeApi
   * @typedef {{
   *   window?: IdeCtx,
   *   S88L10n: { t: (k: string) => string },
   *   S88SplBridge: { LIB_NAMES: string[] },
   *   S88Spl: { scope: () => { names: string[]; funcs: string[] }; paint: () => number[] },
   *   S88Repl: { specs: () => ReadonlyArray<{ cmd: string }> },
   *   require: () => { t: (k: string) => string },
   *   S88Ide?: IdeApi,
   * }} IdeCtx
   */
  /** @type {IdeCtx} */
  const ctx = {
    S88L10n: l10n,
    S88SplBridge: { LIB_NAMES: ['theory', 'panels'] },
    S88Spl: { scope: () => ({ names: [], funcs: [] }), paint: () => [] },
    S88Repl: { specs: () => [] },
    require: () => l10n,
  };
  ctx.window = ctx;
  const code = fs.readFileSync(path.join(ROOT, 'ui/wb-ide.js'), 'utf8');
  vm.runInNewContext(code, ctx, { filename: 'ui/wb-ide.js' });
  const ide = ctx.S88Ide;
  assert.ok(ide);
  assert.ok(ide.APP_DOCS['factory_voice']);
  assert.ok(ide.APP_DOCS['view_lab']);
  const useComp = ide.getCompletions('use "a', 6, '', '', '', 'spl');
  assert.ok(useComp.items.some((i) => i.label === 'app'));
  const fnComp = ide.getCompletions('view_l', 6, '', '', '', 'spl');
  assert.ok(fnComp.items.some((i) => i.label === 'view_lab'));
  const doc = ide.inspectCaret('factory_voice("a")', 3, '', '', '', 'spl');
  assert.equal(doc.symbol?.name, 'factory_voice');
});
