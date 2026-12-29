// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { MUSIC_SHELLS } from '../kits/atlas-kit/index.mjs';
import { createS88CommandAdapter, createEngine, definePart } from '../kits/command-kit/index.mjs';
import { bindControl } from '../kits/control-kit/index.mjs';
import { parsePlayableDoc, createContextualHelp, generateKitSummary } from '../kits/doc-kit/index.mjs';
import { formatPitchName, NOTE_NAMING_MODES, LTR_MUSICAL_RULES } from '../kits/locale-kit/index.mjs';
import { validateAppManifest } from '../kits/studio-kit/index.mjs';
import { verifyAudio } from '../kits/verify-kit/index.mjs';
import { VIDEO_MODES, VIDEO_SPEC, createVideoEngine } from '../kits/video-kit/index.mjs';

test('AtlasKit and StudioKit share the available shells, including the compact layout', () => {
  const base = { id: 'my-room', title: 'My room', kits: ['room-kit'], entry: './start.js' };
  for (const [shell, layout] of Object.entries(MUSIC_SHELLS)) {
    assert.equal(validateAppManifest({ ...base, shell }).ok, true);
    assert.equal(layout.routes[0].to, 'window');
  }
  assert.deepEqual(MUSIC_SHELLS.daw.columns, [240, '*']);
  assert.equal(MUSIC_SHELLS.instrument.narrow[0].under, 640);
  assert.equal(MUSIC_SHELLS.pocket.regions.main.view, 'list');
  const invalid = validateAppManifest({ ...base, shell: 'pocket', id: '--', title: ' ', entry: '', kits: [3] });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.errors.length, 4);
});

test('CommandKit retains a usable registry when refreshing S88C metadata fails', () => {
  const watchers = [];
  const registry = {
    watchers,
    all: () => [{ id: 'mixer.set' }],
    info: () => ({
      args: [{ name: 'gain', type: 'int', min: 0, max: 10, choices: [{ value: 0 }, 5] }],
    }),
  };
  const adapter = createS88CommandAdapter(registry);
  const commands = adapter.registry.commands;
  const entry = commands.get('mixer.set');
  assert.deepEqual(entry.command.input.properties.gain, {
    type: 'integer', description: '', minimum: 0, maximum: 10, enum: [0, 5],
  });
  registry.info = () => { throw new Error('Missing metadata'); };
  assert.throws(() => adapter.refresh(), /Missing metadata/);
  assert.equal(commands.get('mixer.set'), entry);
  /** @type {string[]} */
  const heard = [];
  adapter.heard(event => heard.push(event.command));
  watchers[0]('mixer.set', { gain: 5 });
  assert.deepEqual(heard, ['mixer.set']);
  adapter.close();
  assert.equal(watchers.length, 0);
});

test('External command subscriptions are released exactly once', () => {
  let count = 0;
  const adapter = createS88CommandAdapter({ all: () => [] }, { onHeard: () => () => count++ });
  const stop = adapter.heard(() => {});
  adapter.heard(() => {});
  stop();
  adapter.close();
  stop();
  adapter.close();
  assert.equal(count, 2);
  assert.throws(() => adapter.heard(() => {}), { code: 'DISPOSED', path: 'adapter' });
  assert.throws(() => adapter.refresh(), { code: 'DISPOSED', path: 'adapter' });
});

class TestElement extends EventTarget {
  attrs = new Map();
  children = [];
  value = '';
  setAttribute(name, value) { this.attrs.set(name, value); }
  appendChild(node) { this.children.push(node); }
}

test('ControlKit dispatches button clicks, preserves numeric choices and stops listening on destroy', () => {
  const commands = new Map();
  const values = {};
  const graph = {
    registry: { commands },
    can: () => true,
    run(id, args) { values[id] = args; },
  };
  function bind(id, property) {
    commands.set(id, { command: { input: { properties: { value: property } } } });
    return bindControl(graph, id, { createElement: () => new TestElement(), get: () => values[id]?.value });
  }
  const action = bind('go');
  action.el.dispatchEvent(new Event('click'));
  assert.deepEqual(values.go, {});
  const toggle = bind('mute', { type: 'boolean' });
  toggle.el.dispatchEvent(new Event('click'));
  assert.equal(toggle.meta.value, true);
  assert.equal(toggle.el.attrs.get('aria-pressed'), 'true');
  toggle.destroy();
  toggle.destroy();
  assert.throws(() => toggle.set(false), { code: 'DISPOSED', path: 'control' });
  assert.throws(() => toggle.update(), { code: 'DISPOSED', path: 'control' });
  toggle.el.dispatchEvent(new Event('click'));
  assert.equal(values.mute.value, true);

  const menu = bind('beats', { enum: [2, 4] });
  assert.equal(menu.el.children.length, 2);
  menu.el.selectedIndex = 1;
  menu.el.dispatchEvent(new Event('change'));
  assert.equal(values.beats.value, 4);
  menu.destroy();
  action.destroy();
});

test('DocKit respects Markdown fence boundaries and preserves source lines and import order', async () => {
  const doc = parsePlayableDoc([
    '# Title', '````md', '## Not a chapter', '```spl', 'use "ignored"', '```', '````',
    '## Section', '~~~spl alone', 'use "a"', '~~~', '```spl', 'use "b"', 'use "a"', '```',
    '```spl', 'use "unfinished"',
  ].join('\r\n'));
  assert.deepEqual(doc.headings.map(h => h.heading), ['Title', 'Section']);
  assert.deepEqual(doc.cells.map(c => c.line), [9, 12]);
  assert.deepEqual(doc.cells[0].flags, ['alone']);
  assert.deepEqual(doc.cells[1].uses, ['a', 'b']);
  assert.equal(doc.cells[1].heading, 'Section');
  const summary = await generateKitSummary('control-kit');
  assert.ok(summary.exports.includes('bindControl'));
  const commands = await generateKitSummary('command-kit');
  assert.ok(commands.exports.includes('createEngine'));
  assert.ok(commands.exports.includes('Help'));
  assert.ok(commands.exports.every(name => /^\w+$/.test(name)));
});

test('DocKit finds short and non-Latin terms without counting repeated words twice', () => {
  const graph = createEngine({ parts: [definePart({ name: 'test' })] });
  const help = createContextualHelp({ graph, docs: ['# EQ', '# 声音', '# Réglages'] });
  assert.equal(help.search('EQ EQ').chapters[0].score, 1);
  assert.equal(help.search('声音').chapters[0].id, 'doc-1');
  assert.equal(help.search('Re\u0301glages').chapters[0].id, 'doc-2');
  help.close();
  graph.close();
});

test('LocaleKit rounds pitches, rejects nonfinite values and protects shared policies', () => {
  assert.equal(formatPitchName(-1, 'german'), 'H-2');
  assert.equal(formatPitchName(61.5, 'solfege', false), 'Ré');
  assert.throws(() => formatPitchName(NaN), RangeError);
  assert.ok(Object.isFrozen(NOTE_NAMING_MODES));
  assert.ok(Object.isFrozen(LTR_MUSICAL_RULES.keepLtr));
});

test('VideoKit validates dimensions and times before dispatch and supports synchronous hosts', () => {
  /** @type {unknown[][]} */
  const calls = [];
  const video = createVideoEngine({ call: (...args) => calls.push(args) });
  assert.throws(() => video.setSize(0, 200), RangeError);
  assert.throws(() => video.renderFrame(Infinity), RangeError);
  assert.equal(video.setSize(319.9, 199.8), 1);
  assert.deepEqual(calls, [['setSize', 320, 200]]);
  assert.ok(Object.isFrozen(VIDEO_MODES[0]));
  assert.ok(Object.isFrozen(VIDEO_SPEC.presets.classic));
});

test('VerifyKit checks both passes and compares reused buffers against the original samples', async () => {
  const samples = Float32Array.of(0.5, -0.5);
  const host = { call() {}, renderBlocks: () => ({ left: samples, right: samples }) };
  const change = value => verifyAudio(host, undefined, {
    mutateFn() { samples.fill(value); }, requireChange: true,
  });
  const first = await change(0);
  assert.equal(first.ok, true);
  assert.equal(first.deltaRms, 0.5);
  assert.equal((await change(0)).ok, false);
  assert.match((await change(2)).issues.join(' '), /After mutation: .*clipped/);
  samples.fill(0);
  const invalid = await change(NaN);
  assert.equal(invalid.ok, false);
  assert.equal(invalid.deltaRms, null);
  await assert.rejects(verifyAudio(host, undefined, { requireChange: true }), /mutateFn/);
  await assert.rejects(verifyAudio(host, undefined, { blocks: Infinity }), /blocks/);
});

test('MusicKit re-exports the real chord, course and notation contracts', async () => {
  const { Chords, Counterpoint, Harmony, Abc } = await import('../kits/music-kit/index.mjs');
  const triad = Chords.spell({ deg: 'I', q: 'MAJ' }, { key: 0, scale: 'MAJOR' });
  assert.deepEqual(triad, [60, 64, 67]);
  assert.equal(Harmony.identify(triad)?.q, 'MAJ');
  const result = Counterpoint.check({ cf: [], cp: [] });
  assert.equal(result.ok, false);
  assert.equal(result.marks[0]?.rule, 'empty');
  assert.equal(Abc.abcToPattern('X:1\nK:C\nC').len, 16);
});

test('CommandKit reports the offending prerequisite before dispatch', () => {
  const adapter = createS88CommandAdapter({
    all: () => [{ id: 'mixer.set', needs: () => ['open', { channel: NaN }] }],
  });
  const needs = adapter.registry.commands.get('mixer.set')?.command.needs;
  assert.ok(needs);
  assert.throws(() => needs({}, {}), {
    code: 'INVALID_TYPE', path: 'mixer.set.needs[1].channel',
  });
  adapter.close();
});
