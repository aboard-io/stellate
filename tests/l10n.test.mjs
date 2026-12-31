// SPDX-License-Identifier: MIT
// No network, sound, timers or browser. Also exercise the page's actual three classic scripts.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import L from '../ui/lib/l10n/index.js';
import W from '../ui/os/music/world.js';
import { check, worldWords } from '../tools/spl_world.mjs';
import { build } from '../tools/l10n-build.mjs';
import { scan, scannedUiFile } from '../tools/l10n-scan.mjs';
import { compare, known, messages, translation, uncommented, validate } from '../tools/l10n.mjs';

build(true);
const codes = ['en', 'zh-Hans', 'hi', 'es', 'ar', 'fr', 'bn', 'pt', 'ru', 'id', 'ur'];
assert.deepEqual(Object.keys(L.languages).sort(), codes.slice().sort());
for (const [code, meta] of Object.entries(L.languages)) {
  assert.ok(meta.name && meta.font && meta.numerals);
  assert.deepEqual(meta.plurals.slice().sort(), new Intl.PluralRules(code).resolvedOptions()
    .pluralCategories.sort());
  assert.equal(meta.dir, ['ar', 'ur'].includes(code) ? 'rtl' : 'ltr');
  const dir = new URL('../ui/locales/' + code + '/', import.meta.url);
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.ftl'));
  assert.equal(meta.words, files.length > 0);
  assert.equal(meta.files?.length, files.length || undefined);
}
const read = path => fs.readFileSync(new URL('../ui/' + path, import.meta.url), 'utf8');
const scripts = ['lib/l10n/fluent.js', 'lib/l10n/catalog.js', 'lib/l10n/catalog-en.js', 'lib/l10n/index.js', 'music-labels.js'];
for (const page of ['index.html']) {
  const html = read(page);
  let pos = -1;
  for (const file of scripts) {
    const name = "'" + file.split('/').pop() + "'";
    assert.ok(html.indexOf(name) > pos, file);
    pos = html.indexOf(name);
  }
}

function view(setting, without = [], extraEn = '') {
  const html = {};
  const storage = {
    getItem: k => k === 's88.lang' ? setting : null,
    setItem(k, v) { this[k] = v; }
  };
  const context = vm.createContext({
    document: { documentElement: html }, localStorage: storage, URLSearchParams,
    navigator: { languages: ['de', 'zh-CN', 'hi'] }, __JUCE__: {}, console: { error() {} }
  });
  for (const file of scripts) {
    if (without.some(name => file.endsWith('/' + name))) continue;
    vm.runInContext(read(file), context, { filename: file });
    // This fixture has only the English script, even when translations are installed.
    if (file.endsWith('/catalog.js')) for (const code of codes) {
      if (code !== 'en') context.S88Catalog[code].words = false;
    }
    if (extraEn && file.endsWith('/catalog-en.js')) {
      /** @type {{ en?: string[] } | undefined} */
      const words = Object(Reflect.get(context, 'S88Words'));
      if (words?.en) words.en.push(extraEn);
    }
  }
  return { html, storage, api: context.S88L10n, labels: context.S88MusicLabels };
}
assert.equal(view('bad').html.lang, 'zh-Hans');
const { api, html, labels, storage } = view('ur-PK');
assert.equal(html.lang, 'ur');
assert.equal(html.dir, 'rtl');
assert.equal(api.t('app-play'), 'Play');
assert.equal(api.missing.get('ur/app-play'), 1);
assert.equal(api.t('unknown'), 'unknown');
assert.ok(api.t('app-use-on', { name: 'A' }).includes('\u2068A\u2069'));
assert.equal(labels.METER_PRESETS[0].label(), '4/4');
assert.equal(labels.noteName(60), 'C4');

const element = () => ({
  textContent: 'icon',
  setAttribute(key, value) { this[key] = value; }
});
const button = api.el(element(), 'app-play');
assert.equal(button.textContent, 'Play');
const input = api.el(element(), 'video-room-find');
assert.equal(input.placeholder, 'Find');
assert.equal(input['aria-label'], 'Find footage');
assert.equal(input.textContent, 'icon');

// Dedicated combined value + .title + .aria-label fixture, including partial locale fallback.
{
  /** @type {{ languages: { es: { files: string[] } }; el(e: object, id: string): { textContent: string; title: string; 'aria-label': string }; setLang(c: string): void; missing: Map<string, number> }} */
  const combined = Object(view('en', [], 'test-fit = Fit\n    .title = Fit the song in view\n    .aria-label = Fit view\n').api);
  combined.languages.es.files = [
    'test-fit = Ajustar\n    .title = Ajustar la canción\n',
  ];
  const fit = combined.el(element(), 'test-fit');
  assert.equal(fit.textContent, 'Fit');
  assert.equal(fit.title, 'Fit the song in view');
  assert.equal(fit['aria-label'], 'Fit view');
  combined.setLang('es');
  assert.equal(fit.textContent, 'Ajustar');
  assert.equal(fit.title, 'Ajustar la canción');
  assert.equal(fit['aria-label'], 'Fit view');
  assert.equal(combined.missing.get('es/test-fit.aria-label'), 1);
}
const table = api.table(() => [api.t('app-play')]);
const changes = [];
const off = api.onChange(code => changes.push(code));
api.setLang('ar-XB');
assert.equal(html.dir, 'rtl');
assert.match(input.placeholder, /\u202e/);
api.setLang('en-XA');
assert.ok(button.textContent.length > 3);
assert.notEqual(table[0], 'Play');
off();
api.setLang('en');
assert.equal(html.dir, 'ltr');
assert.equal(table[0], 'Play');
assert.equal(api.t('export-range', { from: 29, to: 30, count: 2 }), 'Bars 29 to 30');
assert.equal(api.t('export-summary', {
  duration: '3:42', tail: 'yes', files: 'The song', estimate: 'normal', size: '36 MB'
}), '3:42 and the end ringing out. The song. About 36 MB.');
assert.ok(api.t('app-use-on', { name: 'صوت' }).includes('\u2068صوت\u2069'));
assert.equal(storage['s88.lang'], 'en');
assert.deepEqual(changes, ['ar-XB', 'en-XA']);
assert.match(api.t('notes-pattern-bars', { count: 1 }), /bar$/);
assert.match(api.t('notes-pattern-bars', { count: 2 }), /bars/);
assert.equal(api.t('voice-open-face', { kind: 'rack' }), 'Open the rack');
assert.equal(api.t('voice-open-face', { kind: 'unknown' }), 'Open the studio');
api.setLang('ar');
assert.equal(api.number(12), '١٢');
assert.equal(api.percent(50), new Intl.NumberFormat('ar-u-nu-arab', { style: 'percent' }).format(0.5));
assert.equal(api.unit(5, 'second'), new Intl.NumberFormat('ar-u-nu-arab', {
  style: 'unit', unit: 'second'
}).format(5));
assert.equal(api.list(['a', 'b']), new Intl.ListFormat('ar').format(['a', 'b']));
assert.equal(api.date(0), new Intl.DateTimeFormat('ar-u-nu-arab').format(0));

// The runtime parser can recover by skipping a malformed message. Exercise every English pattern.
L.setLang('en');
const entries = messages(L.languages.en.files);
/** @param {string} id */
function variables(id) {
  const { keys, refs } = entries.get(id);
  return [...keys, ...refs.flatMap(variables)];
}
for (const [id, entry] of entries) {
  if (id.startsWith('-')) continue;
  const args = Object.fromEntries(variables(id).map(k => [k, 2]));
  const node = L.el(element(), id, args);
  if (entry.value) assert.ok(node.textContent.trim() && node.textContent !== id, id);
  for (const attr of entry.attrs) assert.ok(node[attr]?.trim(), id);
}
assert.deepEqual([...L.missing], []);

assert.equal(L.t('lesson-room-finished', { name: 'A round' }), 'You finished “A round”.');
assert.equal(L.t('lesson-room-finished', { name: 'Bali' }), 'You finished “Bali”.');
const world = messages([await worldWords()]);
assert.equal(world.get('world-lesson-rhythm-pulse-step-1-goal').words, 'Tap along');
assert.equal(world.get('world-lesson-rhythm-pulse-step-7-goal').words, 'Take it with you');
const pair = JSON.parse(read('spl/theory/index.json')).find(x => x.id === 'harmony/bali/a-pair-that-beats');
const mark = 'world-record-harmony--bali--a-pair-that-beats-mark-1-says';
assert.equal(world.get(mark).words, pair.marks[0].says);
for (const tune of [101, -101, '23', null, Infinity]) {
  const bad = structuredClone(pair);
  bad.parts[1].tune = tune;
  assert(check('example', bad).some(e => e.includes('tune')));
  assert(!W.valid(bad));
}
const sampleLang = view('en').api;
sampleLang.languages.es.files = [mark + ' = Test\nworld-lesson-rhythm-pulse-step-1-ask = Try'];
sampleLang.setLang('es');
const shown = W.recordWords(pair, sampleLang.fromSource);
assert.equal(shown.marks[0].says, 'Test');
assert.equal(shown.use, pair.use);
assert.notEqual(shown.marks[0].says, pair.marks[0].says);
const step = { goal: 'Tap along', ask: 'Tap', recap: 'Beat', check: { heard: ['GE'] } };
const shownRoom = W.lessonWords('studio:rhythm-pulse', { lesson: [step] }, sampleLang.fromSource);
assert.deepEqual(shownRoom.lesson, [{ ...step, ask: 'Try' }]);
assert.equal(sampleLang.fromSource('world-unknown', 'File'), 'File');

// A partial locale can supply one attribute while missing another.
const partial = view('en').api;
partial.languages.es.files = ['video-room-find =\n    .placeholder = Buscar', 'video-room-find =\n    .placeholder = Twice\napp-play = {'];
partial.setLang('es');
const fallback = partial.el(element(), 'video-room-find');
assert.equal(fallback.placeholder, 'Buscar');
assert.equal(fallback['aria-label'], 'Find footage');
assert.equal(partial.missing.get('es/video-room-find.aria-label'), 1);

// The page starts when a file of words is missing.
for (const lost of ['fluent.js', 'catalog.js', 'catalog-en.js']) {
  const { api: bare, labels: names } = view('ar', [lost]);
  assert.equal(bare.t('app-play'), 'Play', lost);
  assert.equal(bare.el(element(), 'app-play').textContent, 'Play');
  assert.equal(names.noteName(60), 'C4');
}
// Numbers in a message use the digits of the language.
const digits = view('en').api;
digits.languages.ar.files = ['app-play = { NUMBER($n) }'];
digits.setLang('ar');
assert.match(digits.t('app-play', { n: 12 }), /١٢/);

const sample = scan('demo.js', `
  h('button', {class: 'pl-b', title: 'Help', 'data-k': 'mute'}, 'Mute');
  el.textContent = on ? 'On' : 'Off';
  el.setAttribute('aria-label', 'Play');
  say('Saved ' + file);
  toast(\`Open \${file}\`);
  console.log('debug');
  C.exec('song.new');
  const command = { label: 'bpm 120', insert: 'bpm 120' };
  S88L10n.t('greeting', { name });
`);
assert.deepEqual(sample.found.map(x => x.text).sort(),
  ['Help', 'Mute', 'Off', 'On', 'Open {file}', 'Play', 'Saved {file}']);
const htmlText = scan('demo.html', '<!-- Hi --><p title="Tip">Hello</p><script>say("Yes")</script>');
assert.deepEqual(htmlText.found.map(x => x.text), ['Tip', 'Hello', 'Yes']);
assert.deepEqual(compare(['same'], ['same', 'same']), [['same', 1]]);
assert.deepEqual(compare(['gone'], []), [['gone', -1]]);
const good = messages(['greeting = Hello { $name }']);
assert.deepEqual(validate(good, sample.uses), []);
const alias = scan('alias.js', `
  const { t: text, el } = window.S88L10n;
  text('greeting', { name });
  el(button, 'greeting', { name });
`);
assert.deepEqual(alias.uses.map(x => x.fn), ['t', 'el']);
assert.deepEqual(validate(good, alias.uses), []);
assert.match(validate(messages(['other = Other']), sample.uses).join(), /Missing greeting.*Unused other/);
assert.match(validate(messages(['greeting = { $wrong }']), sample.uses).join(), /expects/);
assert.throws(() => messages(['broken = {']), /Invalid Fluent/);
// a translation keeps the arguments and attributes, and has every plural of its language
const beats = messages(['beats = { $n ->\n    [one] { $n } beat\n   *[other] { $n } beats\n    }\nfind = Find\n    .title = Find a sound']);
const polish = one => messages(['beats = { $n ->\n    [one] { $n } a\n' + one + '   *[other] { $n } d\n    }']);
assert.deepEqual(translation('pl', beats, polish('    [few] { $n } b\n    [many] { $n } c\n')), []);
assert.match(translation('pl', beats, polish('')).join(), /pl plural many, few missing in beats/);
assert.match(translation('ja', beats, messages(['find = 検索'])).join(), /attributes/);
// a word or two that can be read two ways needs a comment
assert.deepEqual(uncommented(messages(['a = Key', '# The key of the music.\nb = Key', 'c = Take it away', 'd = Choose a key to begin with'])), ['a']);
// in the page's own files, text is found wherever it stands
const loose = src => scan('room-test.js', src).found.map(x => x.text);
assert.deepEqual(loose("const f = v => v < 1 ? 'Off' : v + ' beats'; const T = [['a', 'Louder notes']]; if (k === 'Yours') act('song.put', { k: 'x y' });"), ['Louder notes', 'Off', ' beats']);

// An id may come from a choice, a table, a list or what a function of the file is given. Each is checked. One put together is not known.
{
  const ids = src => scan('daw-x.js', "const msg = window.S88L10n.t;\n" + src).uses.map(x => x.id);
  assert.deepEqual(ids("msg(a ? 'one-a' : 'one-b')"), ['one-a', 'one-b']);
  assert.deepEqual(ids("const T = { a: 'one-a', b: 'one-b' }; msg(T[k]); msg(T.b)"), ['one-a', 'one-b', 'one-b']);
  assert.deepEqual(ids("[['a', 'one-a'], ['b', 'one-b']].map(([k, w]) => msg(w))"), ['one-a', 'one-b']);
  assert.deepEqual(ids("function say(x, w) { if (w) msg(w); } say(1, 'one-a'); say(2); say(3, on ? 'one-b' : null)"), ['one-a', 'one-b']);
  assert.deepEqual(ids("function say(x, w) { msg(w); } say(1, 'one-a'); say(2)"), [null]);
  assert.deepEqual(ids("msg('one-' + k)"), [null]);
  assert.deepEqual(ids("const T = { a: 'one-a', b: other }; msg(T[k])"), [null]);
  assert.deepEqual(ids("function say(w) { msg(w); } list.forEach(say)"), [null]);
  // the first thing given is a control's key, and the second its words
  const button = "const button = (id, label) => h('button', { 'data-k': id }, label); button('keep', 'Keep it now')";
  assert.ok(!scan('weather.js', button).found.some(x => x.text === 'keep'));
  assert.ok(scan('weather.js', "const button = label => h('button', {}, label); button('Keep')").found.some(x => x.text === 'Keep'));
  // L3: if the first parameter is used in BOTH data-k and a display child, do NOT exempt it.
  assert.ok(scan('weather.js', "const button = label => h('button', { 'data-k': label }, label); button('Keep')").found.some(x => x.text === 'Keep'));
  // L3: fromKey with literal IDs is validated; concat follows all concatenated arrays.
  const fk = scan('daw-x.js', "window.S88L10n.fromKey('missing-id');");
  assert.deepEqual(fk.uses.map(x => x.id), ['missing-id']);
  assert.match(validate(messages(['other = Other']), fk.uses).join(), /Missing missing-id/);
  assert.deepEqual(ids("['one-a'].concat(['one-b']).map(k => msg(k))"), ['one-a', 'one-b']);
}

// L4 & L6: no exempted visible font errors or Steps, standalone tray resolves Fluent labels, demo.html loads Fluent first.
{
  const dataTxt = fs.readFileSync(new URL('../tools/l10n-data.txt', import.meta.url), 'utf8');
  assert.ok(!dataTxt.includes('"Using Bravura for "'), 'font fallback error must not be exempted in l10n-data.txt');
  assert.ok(!dataTxt.includes('synthbook-pages.js\t"Steps"'), 'Steps must not be exempted in l10n-data.txt');
  const demoHtml = read('room/hud/demo.html');
  assert.ok(demoHtml.indexOf('lib/l10n/fluent.js') > 0 && demoHtml.indexOf('lib/l10n/index.js') < demoHtml.indexOf('tray.js'),
    'room/hud/demo.html must load Fluent and its catalog before tray.js');
  const trayCtx = vm.createContext({ console, require: createRequire(new URL('../ui/room/hud/tray.js', import.meta.url)) });
  trayCtx.window = trayCtx;
  vm.runInContext(read('room/hud/tray.js'), trayCtx, { filename: 'room/hud/tray.js' });
  /** @type {{ SECTIONS: Array<{ label: string }> }} */
  const trayApi = Object(Reflect.get(trayCtx, 'S88HudTray'));
  const labelsOut = trayApi.SECTIONS.map(s => s.label);
  assert.ok(labelsOut.includes('Add') && labelsOut.includes('Rooms') && labelsOut.includes('Mix'),
    'standalone Node tray must localize labels, got: ' + JSON.stringify(labelsOut));
  assert.ok(!labelsOut.some(s => /^(hud-|room-kind-|desk-)/.test(s)), 'no raw Fluent keys in tray SECTIONS');
}

// L2: design does not depend on presets/engine, hw-controls does not touch S88Doc, racks does not touch S88Spl.
{
  /** @type {{ products: { design: { uses: string[] } } }} */
  const prod = JSON.parse(fs.readFileSync(new URL('../products/products.json', import.meta.url), 'utf8'));
  assert.ok(!prod.products.design.uses.includes('presets') && !prod.products.design.uses.includes('engine'),
    'design.uses must not include presets or engine');
  assert.doesNotMatch(read('hw-controls.js'), /\bS88Doc\b/, 'hw-controls.js must use shared undo interface, not S88Doc');
  assert.doesNotMatch(read('os/core/racks.js'), /window\.S88Spl\b/, 'os/core/racks.js must use shared SPL interface, not window.S88Spl');
}

// A name in less and less room: whole, then shorter, then none, and never with dots.
{
  const { nameIn, wholeIn } = createRequire(import.meta.url)('../ui/music-labels.js'), room = n => x => x.length <= n;
  const down = name => [20, 7, 4, 2, 1, 0].map(n => nameIn(name, room(n)));
  assert.deepEqual(down('Chorus 1'), ['Chorus 1', 'Ch 1', 'Ch 1', 'C1', 'C', '']);
  assert.deepEqual(down('Verse 12'), ['Verse 12', 'V 12', 'V 12', 'V', 'V', '']);
  assert.deepEqual(down('Outro'), ['Outro', 'Outro', 'Out', 'O', 'O', '']);
  assert.deepEqual(down('Without drums'), ['Without drums', 'Without', 'Wit', 'W', 'W', '']);
  assert.deepEqual(down('Guitar'), ['Guitar', 'Guitar', 'Gui', 'G', 'G', '']);
  assert.equal(nameIn('サビ 2', room(3)), 'サ 2');
  assert.equal(nameIn('', room(3)), '');
  assert.equal(wholeIn(['E7', 'C#m7', 'A7'], room(10)), 'E7   C#m7');
  assert.equal(wholeIn(['C#m7'], room(3)), '');
}

for (const file of ['kit/controls.js', 'kit/spl-builder.js', 'kits/spl-kit/builder.mjs', 'model.js']) {
  assert.deepEqual(scan(file, "const x = {label:'New label'}; el('p', null, 'New text')").found.map(x => x.text), ['New label', 'New text']);
}
assert.equal(scan('kit/controls.js', "if (!M) throw Error('Missing filter plot')").found.length, 0);
assert.equal(scan('kit/controls.js', "say('Missing filter plot')").found.length, 1);
assert.equal(scan('kit/spl-builder.js', "t('spl-builder-issues', { n: 1 })").uses[0]?.id, 'spl-builder-issues');
assert.equal(scan('kits/spl-kit/builder.mjs', "throw new Error('Unknown name')").found.length, 1);
assert.deepEqual(scan('model.js', `
  const mangleLabels = { STEPS: 'tx-param-steps' };
  msg(mangleLabels[key]);
  M.MANGLES = [{params: [{label: 'STEPS'}, {label: 'NEW'}]}];
  const control = {label: 'STEPS'};
`).found.map(x => x.text), ['STEPS', 'NEW']);
assert.deepEqual(scan('kits/spl-kit/builder.mjs', `
  const node = { kind: 'text', value: 'Try it' };
  const issues = [{ message: 'Invalid kit' }];
  const meta = { title: 'My new app' };
`).found.map(x => x.text), ['Try it', 'Invalid kit', 'My new app']);
assert.equal(L.t('spl-builder-counts', { voices: 1, labs: 2, rules: 0, kits: 1 }), '1 voice · 2 effects · 0 rules · 1 kit');
assert.equal(L.t('spl-builder-score-bars', { clef: 'Bass', bars: 1 }), 'Bass · 1 bar');
assert.equal(L.t('spl-builder-issues', { n: 2 }), '2 issues');
{
  const ctx = vm.createContext({ window: { S88L10n: L } });
  vm.runInContext(read('model.js'), ctx);
  vm.runInContext(read('os/core/defs.js'), ctx);
  const engine = vm.runInContext('JSON.stringify(window.S88.MANGLES)', ctx);
  const labels = () => [
    'window.S88D.OPTYPE_TIP.PHYS',
    'window.S88.TRANSITIONS[0].tip',
    "window.S88D.mangleDef('EUCLID').p[0][1]",
  ].map(expr => vm.runInContext(expr, ctx));
  const original = labels();
  try {
    L.setLang('en-XA', false);
    for (const [i, label] of labels().entries()) assert.notEqual(label, original[i]);
    assert.equal(vm.runInContext('JSON.stringify(window.S88.MANGLES)', ctx), engine);
  } finally {
    L.setLang('en', false);
  }
}

const captions = scan('kit/spl-builder.js', `
  const captions = { Warm: 'spl-caption-warm', Dark: 'spl-caption-dark' };
  t(captions[value]);
`).mapped;
assert.deepEqual(scan('kits/spl-kit/builder.mjs', `
  const node = { options: ['Warm', 'Cool', 'other'], label: 'Warm' };
`, captions).found.map(x => x.text), ['Cool', 'other', 'Warm']);

assert.deepEqual(scan('kits/spl-kit/builder.mjs', `
  const chant = 'New raw text';
  const verse = 'New words';
  const label = 'lux aeterna';
`).found.map(x => x.text).sort(), ['New raw text', 'New words', 'lux aeterna']);

const mainFile = 'apps/app-builder/main.mjs';
const mainSource = read('../' + mainFile);
const mainText = scan(mainFile, mainSource + '\nthrow new Error("Failed to start"); const note = "Raw notice";').found;
assert.deepEqual(mainText.map(x => [x.kind, x.text]), [['error', 'Failed to start'], ['loose', 'Raw notice']]);
assert.deepEqual(compare([], known(mainText)), [
  [mainFile + '\t"Failed to start"', 1], [mainFile + '\t"Raw notice"', 1],
]);

for (const path of ['index.html', 'audio-visuals/demo.html', 'music/demo.html', 'ops/demo.html', 'plain/demo.html', 'surface/demo.html']) {
  assert.equal(scannedUiFile('lib/' + path), false, path);
}
for (const path of ['lib/new/demo.html', 'lib/plain/index.html', 'lib/plain/demo.js', 'lib/index.js']) {
  assert.equal(scannedUiFile(path), true, path);
}

for (const [id, facts] of Object.entries({
  'spl-builder-kit-video-kit': [/VSE-88/, /procedural 2D/i, /limits/i],
  'model-kind-spectra-tip': [/phase vocoder/i, /grain/i],
  'model-kind-fm6-tip': [/six/i, /32 algorithms/i, /read SysEx banks/i],
  'model-kind-fm4-tip': [/four/i, /eight waveforms/i, /read SysEx banks/i, /read-only/i],
  'model-kind-built-tip': [/saxoflute/i],
  'model-kind-wild-tip': [/bodies/i],
  'model-transition-dropify': [/groove/i, /roll/i, /silence/i],
  'spl-default-cantus-firmus': [/Cantus Firmus/],
  'spl-app-starter-instrument-factory-mini-about': [/12/, /resonator/i, /reverb/i],
  'spl-app-starter-modular-rack-synth-about': [/VCO/, /SVF/, /LFO/, /delay/i, /XY/, /scope/i],
  'spl-app-starter-score-harmony-coach-about': [/SMuFL/, /fifths/i, /progression/i],
  'spl-app-starter-foley-physics-stage-about': [/mallet/i, /bar/i, /acoustic/i],
  'spl-app-starter-beat-fx-workbench-about': [/16/, /BEATLAB/, /FUZZLAB/, /LIMITLAB/],
  'spl-app-starter-blank-app-about': [/SDK views/],
  'spl-app-starter-orbital-choir-cathedral-about': [/three tabs/i, /bowed glass/i, /plate/i, /four/i],
  'spl-app-starter-glass-physics-poly-opera-about': [/impact/i, /sampler/i, /SMuFL/, /loop/i],
  'spl-app-doc-ui-slider': [/accessible/i, /state key/i],
  'spl-app-doc-model-voice': [/exciter/i, /body/i, /radiator/i],
  'spl-app-doc-view-mixer': [/room/i, /level/i],
  'spl-app-doc-view-stage': [/acoustic/i, /microphone/i],
  'spl-app-doc-view-physics': [/physics/i, /collision/i],
  'spl-app-doc-act-cmd': [/command/i, /arguments/i],
  'spl-app-doc-on-impact': [/physics/i, /collide/i],
  'spl-app-doc-fx-lab': [/10/],
  'spl-app-doc-view-lab': [/10/],
  'spl-app-doc-view-export': [/WAV/, /MIDI/, /SPL/, /bundle/i],
  'spl-app-doc-score-view': [/SMuFL/],
  'spl-builder-kit-spl-kit': [/studio definition/i, /Atlas/],
  'spl-builder-kit-instrument-kit': [/SPL/, /controls/i, /playable/i],
  'spl-builder-kit-verify-kit': [/Node/],
})) {
  for (const fact of facts) assert.match(L.t(id), fact, id);
}
for (const [file, key, caption] of [
  ['../kits/spl-kit/builder.mjs', 'spl-cathedral-stage-tab', 'Stage'],
  ['kit/spl-builder.js', 'spl-caption-bell-resonator', 'Bell'],
  ['model.js', 'mangle-label-ride', 'Ride'],
]) {
  assert.ok(key && file);
  assert.equal(L.t(key), caption);
  assert.ok(scan(file, read(file)).uses.some(use => use.id === key), key);
}

console.log('l10n: English patterns, web view, language changes, Intl and source checks passed');
