import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { FluentBundle, FluentResource } from '@fluent/bundle';
import { InstrumentKit, SPLKit } from '../kits/index.mjs';
import { createInstrument, instrumentToSpl, readInstrumentSpec, readInstrumentState } from '../kits/instrument-kit/index.mjs';
import { language } from '../tools/spl_tests.mjs';

const { S88Spl } = language();
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const source = read('ui/spl/instruments/concert-grand.spl');
const spec = await readInstrumentSpec(source, S88Spl);

test('Concert grand is a runnable declaration with the same values in SPL and the SDK', async () => {
  assert.equal(InstrumentKit.createInstrument, createInstrument);
  assert.equal(typeof SPLKit.verifySplFile, 'function');
  assert.deepEqual(InstrumentKit.INSTRUMENT_FAMILIES, ['model', 'rack', 'analog', 'cubic', 'fm', 'sampler', 'voice', 'drums']);
  assert.equal(spec.source, source);
  assert.deepEqual(spec.controls.map(c => c.max), [127,127,127,100,100,100,100,100]);
  assert.ok(spec.controls.every(c => c.min === 0 && c.icon && c.hue && c.label && c.low && c.high));
  const defaults = { family: 'model', id: 'concert-grand', controls: {
    hardness: 64, strike: 64, stiffness: 64, spread: 12, decay: 50, body: 50, lid: 0, stretch: 50,
  }};
  assert.deepEqual(createInstrument(spec), defaults);
  const session = S88Spl.session({});
  assert.equal((await session.run(source)).ok, true);
  assert.deepEqual(structuredClone(session.sess().vars.get('instrument_state')), defaults);
});

test('save and read an edit without changing the factory defaults', async () => {
  const edit = createInstrument(spec, { strike: 127, lid: 100 });
  assert.deepEqual(await readInstrumentState(instrumentToSpl(edit), spec, S88Spl), edit);
  const full = instrumentToSpl(edit, spec);
  assert.deepEqual(await readInstrumentState(full, spec, S88Spl), edit);
  assert.deepEqual(createInstrument(await readInstrumentSpec(full, S88Spl)), edit);
  assert.equal(createInstrument(spec).controls.strike, 64);
});

test('invalid controls, wrong instruments and host commands are rejected', async () => {
  for (const bad of [{ lid: 101 }, { strike: -1 }, { stretch: NaN }, { body: 1.5 }, { hardness: '64' }, { operator: 1 }]) {
    assert.throws(() => createInstrument(spec, bad));
  }
  assert.throws(() => createInstrument({ ...spec, family: 'operator' }));
  assert.throws(() => createInstrument({ ...spec, controls: [...spec.controls, spec.controls[0]] }));
  await assert.rejects(readInstrumentSpec('song.bpm value=120', S88Spl), SyntaxError);
  await assert.rejects(readInstrumentSpec('let x = 1', S88Spl), TypeError);
  for (const mismatch of [{ family: 'rack' }, { id: 'other' }]) {
    const saved = instrumentToSpl({ ...createInstrument(spec), ...mismatch });
    await assert.rejects(readInstrumentState(saved, spec, S88Spl), TypeError);
  }
});

test('classic browser script exposes the same source and editing API offline', async () => {
  const window = {};
  runInNewContext(read('ui/kit/instrument-specs.js'), { window });
  const built = window.S88InstrumentSpecs['concert-grand'];
  assert.deepEqual(structuredClone(built), spec);
  const kit = window.S88InstrumentKit;
  const edit = kit.createInstrument(built, { spread: 25 });
  const saved = kit.instrumentToSpl(edit, built);
  assert.equal(saved, instrumentToSpl(edit, spec));
  assert.deepEqual(structuredClone(await kit.readInstrumentState(saved, built, S88Spl)), structuredClone(edit));
});

test('group labels, description IDs and MIDI preview survive a complete SPL round trip', async () => {
  const groups = ['hammers', 'strings', 'body', 'setup'].map(name => ({
    label: 'model-lab-' + name, about: 'model-lab-' + name + '-about',
  }));
  const rich = { ...spec, title: 'model-lab-concert-grand', preview: 0, groups };
  const edit = createInstrument(rich, { body: 0, stretch: 100 });
  const full = instrumentToSpl(edit, rich);
  const copy = await readInstrumentSpec(full, S88Spl);
  assert.equal(copy.preview, 0);
  assert.equal(copy.title, rich.title);
  assert.deepEqual(copy.groups, groups);
  assert.deepEqual(await readInstrumentState(full, rich, S88Spl), edit);
  const declaration = 'let instrument_spec = ' + JSON.stringify({ ...rich, source: undefined });
  assert.deepEqual(await readInstrumentState(declaration, rich, S88Spl), createInstrument(rich));
  for (const invalid of [
    { groups: groups.slice(0, 3) }, { groups: [{ label: 'missing-about' }, ...groups.slice(1)] },
    { preview: -1 }, { preview: 128 }, { preview: 63.5 }, { title: 'A sentence.' },
    { controls: rich.controls.slice(1) }, { engine: 'fm' },
  ]) assert.throws(() => createInstrument({ ...rich, ...invalid }));
});

test('the browser catalogue only contains approved declarations and each loads its own state', async () => {
  const window = {};
  runInNewContext(read('ui/kit/instrument-specs.js'), { window });
  const approved = JSON.parse(read('kits/instrument-kit/instruments.json'));
  assert.deepEqual(Object.keys(window.S88InstrumentSpecs), approved);
  for (const id of approved) {
    const item = window.S88InstrumentSpecs[id];
    assert.equal(item.source, read('ui/spl/instruments/' + id + '.spl'));
    assert.equal(item.id, id);
    assert.equal(item.family, ['melodic-tom', 'kettle-drum', 'taiko', 'gm-kit'].includes(id) ? 'drums' : 'model');
    assert.equal(item.controls.length, 8);
    assert.deepEqual(await readInstrumentState(item.source, item, S88Spl), createInstrument(item));
  }
});

test('fitted models have a name, four listening exercises and both endpoints in English', () => {
  const bundle = new FluentBundle('en');
  assert.deepEqual(bundle.addResource(new FluentResource(read('ui/locales/en/fitted-lab.ftl'))), []);
  const window = {};
  runInNewContext(read('ui/kit/instrument-specs.js'), { window });
  for (const item of Object.values(window.S88InstrumentSpecs)) {
    if (item.id === 'concert-grand') continue;
    assert.equal(item.groups.length, 4);
    const ids = [item.title, ...item.groups.flatMap(g => [g.label, g.about]),
      ...item.controls.flatMap(c => [c.label, c.low, c.high])];
    for (const id of ids) assert.ok(bundle.getMessage(id)?.value, item.id + ': ' + id);
  }
});

test('signed tuning and drum pan retain their limits through SPL save and reload', async () => {
  const window = {};
  runInNewContext(read('ui/kit/instrument-specs.js'), { window });
  for (const id of ['celesta', 'marimba', 'vibraphone', 'melodic-tom']) {
    const model = window.S88InstrumentSpecs[id];
    const drum = model.family === 'drums';
    const controls = createInstrument(model).controls;
    assert.equal(controls.tuning, 0);
    assert.ok(!('handling' in controls));
    if (drum) {
      assert.equal(controls.pan, 0);
      assert.equal(controls.velocity, 0);
      assert.ok(!('damping' in controls || 'width' in controls));
      assert.throws(() => createInstrument(model, { pan: -65 }), RangeError);
    }
    for (const direction of [-1, 1]) {
      const edits = { tuning: 50 * direction, ...(drum ? { pan: 64 * direction, velocity: 100 } : {}) };
      const state = createInstrument(model, edits);
      const saved = instrumentToSpl(state, model);
      assert.deepEqual(await readInstrumentState(saved, model, S88Spl), state);
    }
    assert.throws(() => createInstrument(model, { tuning: 51 }), RangeError);
  }
});

test('instrument declarations reject test blocks before running a session', async () => {
  const draft = 'test "one"\n  expect 1 is 1\nend\n' + source;
  await assert.rejects(readInstrumentState(draft, spec, S88Spl), /SPL line 1: .*test/i);
});

test('SPL charges calls, loop iterations, snapshots and copied map entries', async () => {
  for (const draft of [
    'let twice = x => x + x\nlet n = twice(twice(twice(twice(1))))',
    'repeat 12\nend',
    'for n in [1,2,3,4,5,6,7,8]\nend',
    'let a = copy({a:1,b:2,c:3,d:4})',
  ]) assert.match((await S88Spl.run(draft, { steps: draft.includes('copy') ? 10 : 5 })).error, /steps/, draft);
});

test('SPL limits text and map growth, including computed keys', async () => {
  for (const [draft, issue] of [
    ['let a = str(list(200, list(200, 1)))', /text holds/],
    ['let a = join(list(7000, ""), "1234567890")', /text holds/],
    ['let m = {}\nfor n in 0..65537\n  m[n] = n\nend', /map holds/],
    ['let m = {}\nm[["constructor"]] = 1', /no part called/],
  ]) assert.match((await S88Spl.run(draft, {})).error, issue);
});

test('each listening exercise stays with its own pair of controls', () => {
  const window = {};
  runInNewContext(read('ui/kit/instrument-specs.js'), { window });
  const bundle = new FluentBundle('en');
  bundle.addResource(new FluentResource(read('ui/locales/en/fitted-lab.ftl')));
  assert.deepEqual(bundle.addResource(new FluentResource(read('ui/locales/en/model-lab.ftl'))), []);
  const pairs = new Map();
  for (const spec of Object.values(window.S88InstrumentSpecs)) {
    spec.groups?.forEach(({ about }, i) => {
      const keys = spec.controls.slice(2*i, 2*i+2).map(c => c.key).join('/');
      const lesson = bundle.formatPattern(bundle.getMessage(about).value);
      if (!pairs.has(lesson)) pairs.set(lesson, keys);
      assert.equal(pairs.get(lesson), keys, spec.id + ' ' + lesson);
      const words = {
        'body/touch': [/body/i, /variation/i], 'coil/touch': [/pickup|body/i, /variation/i],
        'pick/coil': [/pick /i, /pickup/i], 'knock/touch': [/impact/i, /variation/i],
        'stick/grip': [/stick/i, /grip/i], 'ring/touch': [/ring/i, /variation/i],
        'octave/knock': [/octave/i, /impact/i], 'mouth/chiff': [/jet/i, /puff/i],
        'tongue/lift': [/pluck/i, /tip/i], 'kettle/ring': [/air/i, /ring/i],
        'smalllevel/smallpitch': [/level/i, /tune/i],
      }[keys];
      for (const word of words || []) assert.match(lesson, word, spec.id);
    });
  }
});

test('empty functions charge a step before evaluating defaults', async () => {
  const f = 'def f(n, a = n <= 0 ? false : (f(n-1) or f(n-1)))\nend\nlet x = f(8)';
  for (const draft of [f, 'if true\n' + f + '\nend', 'def outer()\n' + f + '\nend\nouter()']) {
    assert.match((await S88Spl.run(draft, { steps: 50 })).error, /steps/, draft);
  }
});

test('each copy pays for its size in both execution paths', async () => {
  for (const expr of ['upper(s)', 'lower(s)', 'trim(s)', 'slice(s, 0)', 'keys(m)', 'len(m)', '[...xs]', 'xs']) {
    const head = 'let s = "' + 'a'.repeat(100) + '"\nlet xs = list(100, 1)\nlet m = {' +
      Array.from({ length: 100 }, (_, i) => 'k' + i + ': 1').join(', ') + '}\n';
    const copy = 'let ' + (expr === 'xs' ? '[a, ...rest]' : 'out') + ' = ' + expr;
    for (const body of [copy, 'def make(xs,s,m)\n' + copy + '\nend\nmake(xs,s,m)']) {
      const draft = head + body;
      const result = await S88Spl.run(draft, {});
      assert.ok(result.ok, result.error);
      const baseline = await S88Spl.run(head, {});
      assert.ok(result.steps >= baseline.steps + 99, expr);
      assert.match((await S88Spl.run(draft, { steps: baseline.steps + 50 })).error, /steps/, expr);
    }
  }
});

test('measuring a map directly on the song pays for its keys', async () => {
  const data = Object.fromEntries(Array.from({ length: 100 }, (_, i) => ['k' + i, i]));
  const host = { song: () => ({ data }) };
  const draft = 'say len(song.data)';
  assert.deepEqual([...(await S88Spl.run(draft, host)).out], ['100']);
  assert.match((await S88Spl.run(draft, { ...host, steps: 50 })).error, /steps/);
});

test('display, interpolation, sort and case expansion obey the text limit', async () => {
  const head = 'let xs = list(100, "' + 'a'.repeat(660) + '")\n';
  for (const body of ['say xs', 'fail xs', 'let s = "" + xs', 'let s = f"{xs}"', 'let s = sort([xs,xs])',
    'let s = upper("' + 'ß'.repeat(33000) + '")']) {
    const result = await S88Spl.run(head + body, {});
    assert.match(result.error, /text holds/);
    assert.equal(result.out.length, 0);
  }
});
