import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { SPLKit, StudioKit } from '../kits/index.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('loadSdkPalette exposes all 25 kits, 10 Effect Labs, components, and 9 templates', async () => {
  const palette = await SPLKit.loadSdkPalette();
  assert.equal(palette.kits.length, 25);
  assert.equal(palette.labs.length, 10);
  assert.ok(palette.labs.includes('VERBLAB'));
  assert.ok(palette.labs.includes('LOOPLAB'));
  assert.ok(palette.components.length >= 25);
  assert.equal(palette.templates.length, 9);
  const templateIds = new Set(palette.templates.map(t => t.id));
  assert.ok(templateIds.has('orbital-choir-cathedral'));
  assert.ok(templateIds.has('euclidean-acid-machine'));
  assert.ok(templateIds.has('glass-physics-poly-opera'));
  const kitIds = new Set(palette.kits.map(k => k.id));
  assert.ok(kitIds.has('app-kit'));
  assert.ok(kitIds.has('spl-kit'));
  assert.ok(kitIds.has('instrument-kit'));
  assert.ok(kitIds.has('notation-kit'));
  assert.ok(kitIds.has('physics-kit'));
});

test('blueprintToSpl <-> parseSplApp round-trips all 9 starter templates cleanly', async () => {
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

test('parseSplApp evaluates procedural SPL (let, def, for, if, arithmetic, fx_chain) identically to S88Spl', async () => {
  const procedural = `
use "app"
let base_bpm = 70 + 4
let shimmer_mix = 30 + 18
def lab_card(title, lab)
  return card(title, view_lab(title + " Lab", lab))
end
let labs = ["VERBLAB", "PITCHLAB", "DELAYLAB", "MODLAB"]
let lab_cards = []
for lab in labs
  lab_cards = push(lab_cards, lab_card(lower(lab), lab))
end
let steps = []
for i in 0..16
  if i % 3 == 0
    steps = push(steps, 1)
  else
    steps = push(steps, 0)
  end
end
let meta = app_meta("proc-cathedral", "Procedural Cathedral", "Built with loops and helpers.", "instrument", "#7c5cff", ["app-kit", "effect-kit", "spl-kit"])
let state = {bpm: base_bpm, shimmer: shimmer_mix, steps: steps}
let voices = [factory_voice("choir", "Glass Choir", "Soprano, sung", "Bowed glass, sampled", clamp(62, 0, 100), "Bell")]
let fx = fx_chain([
  fx_lab("verb", "VERBLAB", shimmer_mix, {decay: 88}),
  fx_lab("pitch", "PITCHLAB", 24, {shift: 12})
])
let layout = tabs_view([
  tab_item("Grid", grid_view(2, lab_cards)),
  tab_item("Seq", col([ui_steps("steps", "Euclid 3", len(steps), steps)]))
])
let rules = [on_beat(1, act_note("choir", 60, 96))]
let bindings = [on_key("space", act_play(base_bpm))]
return app_def(meta, state, voices, fx, layout, rules, bindings)
`;
  const parsed = SPLKit.parseSplApp(procedural);
  assert.equal(parsed.ok, true, parsed.errors.join(', '));
  assert.ok(parsed.blueprint);
  assert.equal(parsed.blueprint.state['bpm'], 74);
  assert.equal(parsed.blueprint.state['shimmer'], 48);
  assert.equal(parsed.blueprint.fx.length, 2);
  assert.equal(parsed.blueprint.layout.kind, 'tabs');
  assert.equal(parsed.blueprint.layout.tabs?.length, 2);
  assert.equal(parsed.blueprint.layout.tabs?.[0]?.body.items?.length, 4);

  // Run the same script inside the real S88Spl VM runtime!
  const appLib = fs.readFileSync(path.join(ROOT, 'ui/spl/libraries/app.spl'), 'utf8');
  /**
   * @typedef {{
   *   song: () => Readonly<Record<string, string>>,
   *   has: () => boolean,
   *   check: () => string[],
   *   exec: () => boolean,
   *   whyNot: () => string,
   *   lib: (n: string) => string | null
   * }} SplVmHost
   * @typedef {{
   *   window?: SplVmCtx,
   *   S88Spl?: { run: (src: string, host: SplVmHost) => Promise<{ ok: boolean; error?: string; out: string[] }> },
   *   console: Console
   * }} SplVmCtx
   */
  /** @type {SplVmCtx} */
  const vmCtx = { console };
  vmCtx.window = vmCtx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ui/os/core/spl.js'), 'utf8'), vmCtx);
  const splRuntime = vmCtx.S88Spl;
  assert.ok(splRuntime);
  const host = {
    song: () => ({}),
    has: () => false,
    check: () => [],
    exec: () => true,
    whyNot: () => '',
    lib: (/** @type {string} */ n) => (n === 'app' ? appLib : null),
  };
  const wrapped = 'use "app"\ndef __build()\n' + procedural.split('\n').filter(l => !/^use "app"/.test(l)).map(l => '  ' + l).join('\n') + '\nend\nsay __build()';
  const vmRes = await splRuntime.run(wrapped, host);
  assert.equal(vmRes.ok, true, vmRes.error || 'S88Spl failed');

  // Run the exported source directly, without the wrapper used by the fragment above.
  for (const { blueprint, id } of SPLKit.APP_TEMPLATES) {
    const program = SPLKit.blueprintToSpl(blueprint);
    const run = await splRuntime.run(program, host);
    assert.ok(run.ok, id + ' ' + run.error);
  }
  const title = ' "glass" \\ 🎵\nreturn nope()\r\n\t# {声} </title><b> & \u0001 ';
  const awkward = SPLKit.normalizeBlueprint({ meta: { title }, state: { [title]: [title, 1e-8, null] } });
  const printed = await splRuntime.run(SPLKit.blueprintToSpl(awkward) + '\nsay app.meta.title', host);
  assert.ok(printed.ok, printed.error);
  assert.equal(printed.out[0], title);
  assert.equal(printed.out.length, 1);
  const edited = SPLKit.blueprintToSpl(awkward).replace(/\r\n?/g, '\n');
  const again = await splRuntime.run(edited + '\nsay app.meta.title', host);
  assert.ok(again.ok, again.error);
  assert.equal(again.out[0], title);
  assert.deepEqual(SPLKit.parseSplApp(edited).blueprint, awkward);

  // Guard rails: division by zero and unknown call fail cleanly.
  assert.equal(SPLKit.parseSplApp('use "app"\nlet x = 1 / 0\nreturn x').ok, false);
  assert.equal(SPLKit.parseSplApp('use "app"\nreturn nope_fn()').ok, false);
});

test('apps/app-builder/main.mjs uses the real audioSession API', () => {
  const mainSrc = fs.readFileSync(path.join(ROOT, 'apps/app-builder/main.mjs'), 'utf8');
  assert.ok(mainSrc.includes('audio.unlock()'));
  assert.ok(mainSrc.includes('audio.render('));
  assert.ok(mainSrc.includes('audio.exportWave('));
  assert.ok(!mainSrc.includes('audio?.note('), 'audioSession does not expose .note()');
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
  assert.ok(bundle.files['main.mjs'].includes("initialMode: 'run'"));
  assert.ok(bundle.files['index.html'].includes('spl-builder.css'));
  assert.ok(bundle.files['index.html'].includes('spl-builder.js'));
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
  assert.match(prompt, /bindings/);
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

test('SPL metadata stays on comment lines and values survive both exports', () => {
  const text = ' "glass" \\ 🎵\nreturn nope()\r\n\t# {声} </title><b> & \u0001 ';
  const bp = SPLKit.normalizeBlueprint({
    meta: { id: 'a--b', title: text, about: text, shell: 'minimal' },
    state: { [text]: [text, 1e-8, null] },
    layout: { kind: 'choice', key: 'n', label: text, options: [text], value: 2 },
  });
  assert.equal(bp.meta.title, text);
  const bundle = SPLKit.blueprintToAppBundle(bp);
  const src = bundle.files['app.spl'];
  assert.doesNotMatch(src, /^return nope/m);
  assert.deepEqual(SPLKit.parseSplApp(src).blueprint, bp);
  assert.doesNotMatch(bundle.files['index.html'], /<b>/);
  assert.ok(!bundle.files['main.mjs'].includes('nope'));
  assert.ok(StudioKit.validateAppManifest(bundle.manifest).ok);
});

test('each palette helper has an SPL definition, a kit and a working round trip', async () => {
  const lib = fs.readFileSync(path.join(ROOT, 'ui/spl/libraries/app.spl'), 'utf8');
  const palette = await SPLKit.loadSdkPalette();
  for (const c of palette.components) {
    assert.ok(lib.includes('def ' + c.splFn + '('), c.id);
    assert.ok(palette.kits.some(k => k.id === c.kit), c.kit);
    const voices = c.defaultNode.voiceId ? [{ kind: 'synth', id: c.defaultNode.voiceId }] : [];
    const bp = { ...SPLKit.normalizeBlueprint({ voices }), layout: c.defaultNode };
    const result = SPLKit.parseSplApp(SPLKit.blueprintToSpl(bp));
    assert.ok(result.ok, c.id + ' ' + result.errors.join(' '));
    assert.deepEqual(result.blueprint, bp, c.id);
  }
});

test('SPL maps keep optional fields, sparse actions and IDs', () => {
  const bp = SPLKit.normalizeBlueprint({
    layout: { kind: 'col', items: [
      { kind: 'text', id: 'banner', value: 'Title' },
      { kind: 'button', label: 'Play', action: { do: 'play' } },
      { kind: 'slider', key: 'gain', min: 0, max: 1 },
    ] },
    rules: [{ on: 'beat', action: { do: 'custom', value: null } }],
    keys: [{ key: 'a', action: { do: 'set', key: 'gain', value: null } }],
  });
  assert.deepEqual(SPLKit.parseSplApp(SPLKit.blueprintToSpl(bp)).blueprint, bp);
  const broken = SPLKit.normalizeBlueprint({ keys: [{ key: 'a', action: { do: 'note', voiceId: 'missing' } }] });
  assert.equal(SPLKit.validateBlueprint(broken).issues[0]?.path, 'keys[0].action.voiceId');
});

const starter = SPLKit.APP_TEMPLATES[0]?.blueprint;
assert.ok(starter);
const source = SPLKit.blueprintToSpl(starter);
for (const [seed, rounds, limit] of [['"x"',16,65536], ['[1]',11,2048]]) {
  test('builder addition stops at '+limit, () => {
    const prefix = 'let x = '+seed+'\nfor i in 0..'+rounds+'\n  x = x + x\nend\n';
    assert.ok(SPLKit.parseSplApp(source.replace('let meta',prefix+'let meta')).ok);
    const result = SPLKit.parseSplApp(source.replace('let meta',prefix+'x = x + '+seed+'\nlet meta'));
    assert.equal(result.ok,false);
    assert.match(result.errors.join(' '),new RegExp(String(limit)));
  });
}

test('builder reports modulo by zero before normalizing state', () => {
  const result = SPLKit.parseSplApp(source.replace('bpm: 108','bpm: 1 % 0'));
  assert.equal(result.ok,false);
  assert.match(result.errors.join(' '),/zero/);
});

test('an exported app mounts even when workshop data is unavailable', async () => {
  const main = SPLKit.blueprintToAppBundle(starter).files['main.mjs'];
  const mount = main.slice(main.indexOf('const rootEl'));
  let mounted = false;
  await vm.runInNewContext('(async () => { '+mount+' })()', {
    document:{ getElementById:()=>({}) }, loadWorkshop:async()=>{throw Error('offline');},
    app:{onClose(){}}, splKit:SPLKit, palette:{}, blueprint:starter, preview:()=>({}),
    S88SplBuilder:{ mount(/** @type {unknown} */ _root, /** @type {{workshop:unknown}} */ options) { assert.equal(options.workshop,null); mounted=true; return {}; } },
  });
  assert.ok(mounted);
});

test('a nonnumeric BPM schedules sixteenths at the default tempo', () => {
  const code = fs.readFileSync(path.join(ROOT,'ui/kit/spl-builder.js'),'utf8');
  const clock = code.slice(code.indexOf('function startBeatClock()'),code.indexOf('const onGlobalKey'));
  let delay = 0;
  vm.runInNewContext(clock+';startBeatClock()', {
    runtimeState:{bpm:'slow'}, stopBeatClock(){}, beatTimer:0,
    window:{ setInterval(/** @type {unknown} */ _callback, /** @type {number} */ ms) { delay=ms; } },
  });
  assert.equal(delay,Math.round(60000 / 112 / 4));
});

{
  const { loadWorkshop } = await import('../kits/instrument-kit/index.mjs');
  const { buildPreviewSong, preview } = await import('../apps/spl-preview.mjs');
  const workshop = await loadWorkshop();
  const voice = starter.voices[0];
  assert.ok(voice?.kind === 'factory');
  for (const key of ['voiceA','voiceB']) test('factory preview keeps the valid layer when missing '+key, () => {
    const bp = { ...starter, voices:[{...voice,[key]:'missing'}] };
    const project = buildPreviewSong(bp,starter.state,workshop);
    assert.equal(project.tracks.length,1);
    assert.equal(project.tracks[0]?.name,key==='voiceA'?voice.voiceB:voice.voiceA);
  });
  for (const blend of [-1,101,'slow']) test('factory preview clamps blend '+blend, () => {
    const project = buildPreviewSong(starter,{blend},workshop);
    assert.equal(project.tracks.length,blend==='slow'?2:1);
  });
  for (const kind of ['wav','midi']) test(kind+' export errors stay handled', async () => {
    const broken = {...workshop, layer(){ throw Error('missing asset'); }};
    await preview(null,broken).onExport?.(kind,SPLKit.blueprintToAppBundle(starter),starter,starter.state);
  });
}

test('changing languages refreshes starters, controls, diagnostics and the brief without editing a draft', async () => {
  const { default: words } = await import('../ui/lib/l10n/index.js');
  const palette = await SPLKit.loadSdkPalette();
  const draft = structuredClone(starter);
  const en = words.lang();
  try {
    words.setLang('en-XA', false);
    const first = palette.templates[0];
    assert.ok(first);
    assert.notEqual(first.blueprint.meta.title, draft.meta.title);
    assert.notEqual(first.blueprint.voices[0]?.name, draft.voices[0]?.name);
    assert.notEqual(first.blueprint.layout.items?.[0]?.title, draft.layout.items?.[0]?.title);
    assert.equal(first.blueprint.meta.id, draft.meta.id);
    assert.deepEqual(first.blueprint.state, draft.state);
    assert.equal(palette.components[0]?.label, words.t('spl-builder-component-slider'));
    assert.deepEqual(SPLKit.parseSplApp(SPLKit.blueprintToSpl(draft)).blueprint, draft);
    const bad = SPLKit.parseSplApp('return no_such_call()');
    assert.deepEqual(bad.errors, [words.t('spl-builder-unknown-call', { name: 'no_such_call' })]);
    const dup = SPLKit.validateBlueprint({ ...draft, voices: [...draft.voices, ...draft.voices] });
    assert.equal(dup.errors[0], words.t('spl-builder-duplicate-voice', { name: 'lead' }));
    assert.ok(SPLKit.buildLlmPrompt(draft, palette).includes(words.t('spl-brief-goal')));
  } finally {
    words.setLang(en, false);
  }
  assert.deepEqual(palette.templates[0]?.blueprint, draft);
});
