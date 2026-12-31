// Install every single SDK kit (all 26) alone in its own clean temporary folder,
// packed as an npm tarball so no import can escape into the repository checkout.
// Each kit is exercised from both plain JavaScript (node) and strict TypeScript (tsc)
// with real @ts-expect-error refusal proofs.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { packKit } from '../tools/kits-pack.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const TSC_BIN = path.join(ROOT, 'node_modules/.bin/tsc');

/**
 * @typedef {{
 *   id: string;
 *   pkg: string;
 *   js: string;
 *   tsExtra: string;
 * }} KitInstallCase
 */

/** @type {readonly KitInstallCase[]} */
const KIT_CASES = [
  {
    id: 'analysis-kit',
    pkg: '@stellate/analysis-kit',
    js: `
      import { pitch } from '@stellate/analysis-kit';
      if (pitch(new Float32Array(4096), 48000).hz !== 0) throw Error('analysis failed');
    `,
    tsExtra: `
      // @ts-expect-error Invalid analysis input.
      pitch([], 48000);
    `,
  },
  {
    id: 'app-kit',
    pkg: '@stellate/app-kit',
    js: `
      import { createApp } from '@stellate/app-kit';
      const app = createApp({
        manifest: { id: 'demo', title: 'Demo', shell: 'instrument', entry: './main.mjs', kits: ['app-kit'] },
        initial: { pitch: 60 },
      });
      if (app.state.pitch !== 60) throw Error('app failed');
      app.dispose();
    `,
    tsExtra: `
      // @ts-expect-error Invalid app input.
      app.edit({ pitch: "A" });
    `,
  },
  {
    id: 'composition-kit',
    pkg: '@stellate/composition-kit',
    js: `
      import { arrange } from '@stellate/composition-kit';
      if (arrange([{ notes: [{ n: 60, s: 0, l: 4 }], steps: 16 }]).steps !== 16) throw Error('composition failed');
    `,
    tsExtra: `
      // @ts-expect-error Invalid composition input.
      arrange([42]);
    `,
  },
  {
    id: 'notation-kit',
    pkg: '@stellate/notation-kit',
    js: `
      import { scorePage } from '@stellate/notation-kit';
      if (!scorePage({ notes: [{ n: 60, s: 0, l: 4 }], steps: 16 }).svg.includes('<svg')) throw Error('notation failed');
    `,
    tsExtra: `
      // @ts-expect-error Invalid notation input.
      scorePage(42);
    `,
  },
  {
    id: 'performance-kit',
    pkg: '@stellate/performance-kit',
    js: `
      import { practice } from '@stellate/performance-kit';
      if (practice([{ n: 60, s: 0, l: 1 }], 60).press(60, 20).delta !== 20) throw Error('performance failed');
    `,
    tsExtra: `
      // @ts-expect-error Invalid performance input.
      practice([], "fast");
    `,
  },
  {
    id: 'performer-kit',
    pkg: '@stellate/performer-kit',
    js: `
      import { interpret } from '@stellate/performer-kit';
      const notes = [{ n: 65, s: 0, l: 4, v: 68 }];
      const [note] = interpret(notes, [{ shift: 0.5, gain: 8, hold: 0.5 }], 1);
      if (!note || note.s !== 0.5 || note.v !== 76 || note.l !== 2 || notes[0]?.v !== 68)
        throw Error('Incorrect interpretation or altered score');
    `,
    tsExtra: `
      // @ts-expect-error A gesture must specify its duration multiplier.
      interpret(notes, [{ shift: 0, gain: 1 }], 1);
    `,
  },
  {
    id: 'physics-kit',
    pkg: '@stellate/physics-kit',
    js: `
      import { drop } from '@stellate/physics-kit';
      if (drop({ height: 1, velocity: 0 }, 0.5, { bounce: 0.4 }).hits.length !== 1) throw Error('physics failed');
    `,
    tsExtra: `
      // @ts-expect-error Invalid physics input.
      drop({}, 1);
    `,
  },
  {
    id: 'publish-kit',
    pkg: '@stellate/publish-kit',
    js: `
      import { pack, unpack } from '@stellate/publish-kit';
      if (JSON.stringify(unpack('demo', pack('demo', { pitch: 60 }))) !== '{"pitch":60}') throw Error('publish failed');
    `,
    tsExtra: `
      // @ts-expect-error Invalid publish input.
      pack('demo', 42);
    `,
  },
  {
    id: 'sampling-kit',
    pkg: '@stellate/sampling-kit',
    js: `
      import { playSample } from '@stellate/sampling-kit';
      if (playSample(new Float32Array(100), { note: 72, root: 60 }).length !== 50) throw Error('sampling failed');
    `,
    tsExtra: `
      // @ts-expect-error Invalid sampling input.
      playSample([], {});
    `,
  },
  {
    id: 'locale-kit',
    pkg: '@stellate/locale-kit',
    js: `
      import { formatPitchName, LTR_MUSICAL_RULES, locales, t } from '@stellate/locale-kit';
      if (formatPitchName(60, 'solfege') !== 'Do4') throw Error('bad solfege');
      if (LTR_MUSICAL_RULES.direction !== 'ltr') throw Error('bad ltr');
      if (!locales['en']) throw Error('missing en locale');
      if (typeof t('yard-tempo') !== 'string') throw Error('bad t()');
    `,
    tsExtra: `
      // @ts-expect-error Invalid note naming mode must be rejected.
      formatPitchName(60, 'latin');
      // @ts-expect-error LTR_MUSICAL_RULES is readonly.
      LTR_MUSICAL_RULES.mirrorControls = false;
    `,
  },
  {
    id: 'command-kit',
    pkg: '@stellate/command-kit',
    js: `
      import { createEngine, definePart, explore } from '@stellate/command-kit';
      const part = definePart({
        name: 'counter',
        state: { n: 0 },
        commands: {
          inc: {
            doc: 'Increment counter',
            input: { type: 'object', properties: {} },
            can: c => c.state.n < 2 || 'At max',
            does: c => ({ set: { n: c.state.n + 1 }, back: [['dec', {}]] }),
          },
          dec: {
            doc: 'Decrement counter',
            input: { type: 'object', properties: {} },
            can: c => c.state.n > 0 || 'At min',
            does: c => ({ set: { n: c.state.n - 1 }, back: [['inc', {}]] }),
          },
        },
      });
      const graph = explore([part]);
      if (!graph.whole || graph.broken) throw Error('explore failed');
      const engine = createEngine({ parts: [part] });
      if (!engine.run('counter:inc', {}).ok) throw Error('inc failed');
      engine.close();
    `,
    tsExtra: `
      // @ts-expect-error definePart requires a name.
      definePart({ state: { n: 0 } });
    `,
  },
  {
    id: 'music-kit',
    pkg: '@stellate/music-kit',
    js: `
      import { Chords, midiToName, nameToMidi, quantizeNotes, transposeNotes } from '@stellate/music-kit';
      if (midiToName(nameToMidi('Eb4')) !== 'D#4') throw Error('bad pitch roundtrip');
      const shifted = transposeNotes([{ s: 0, n: 60, l: 4, tag: 'lead' }], 7);
      if (shifted[0]?.n !== 67 || shifted[0]?.tag !== 'lead') throw Error('bad transpose');
      const q = quantizeNotes([{ s: 1.1, n: 60, l: 2 }], 1);
      if (q[0]?.s !== 1) throw Error('bad quantize');
      if (Chords.intervals('MAJ7').length !== 4) throw Error('bad chord');
    `,
    tsExtra: `
      // @ts-expect-error Pitch alone is missing s and l.
      transposeNotes([{ n: 60 }], 1);
      // @ts-expect-error Semitones must be a number.
      transposeNotes([{ s: 0, n: 60, l: 1 }], '2');
    `,
  },
  {
    id: 'song-kit',
    pkg: '@stellate/song-kit',
    js: `
      import { blendWeights, createQuartet, evaluateQuartetMix, listScores, SOUND_KINDS } from '@stellate/song-kit';
      if (!SOUND_KINDS.includes('QUARTET')) throw Error('missing QUARTET');
      const q = createQuartet({ name: 'Solo Pack', blend: { x: 0.25, y: 0.75 } });
      const mix = evaluateQuartetMix(q);
      if (mix.length !== 4) throw Error('bad quartet mix');
      const w = blendWeights(0.25, 0.75);
      if (Math.abs(w[0] + w[1] + w[2] + w[3] - 1) > 1e-12) throw Error('bad blend weights');
      const scores = await listScores();
      if (scores.length === 0) throw Error('empty score index');
    `,
    tsExtra: `
      // @ts-expect-error Unknown quartet slot kind must be rejected.
      createQuartet({ slots: [{ kind: 'NEURON' }] });
    `,
  },
  {
    id: 'audio-kit',
    pkg: '@stellate/audio-kit',
    js: `
      import { analyzeBuffer, CPP_TARGETS, createAudioEngine, createMockHost } from '@stellate/audio-kit';
      if (CPP_TARGETS.length < 4) throw Error('missing targets');
      const host = createMockHost();
      const engine = createAudioEngine(host);
      await engine.setSong({ name: 'Pack Song', bpm: 120 });
      await engine.start();
      const rendered = engine.renderBlocks(4);
      const metrics = analyzeBuffer(rendered.left, rendered.right);
      if (metrics.hasNaN || metrics.peak <= 0) throw Error('silent mock render');
      engine.dispose();
    `,
    tsExtra: `
      // @ts-expect-error analyzeBuffer requires Float32Array, not number[].
      analyzeBuffer([0, 1], [0, 1]);
      // @ts-expect-error CPP_TARGETS is readonly.
      CPP_TARGETS.push({ id: 'x', about: 'y' });
    `,
  },
  {
    id: 'spl-kit',
    pkg: '@stellate/spl-kit',
    js: `
      import { compileSplStudioToAtlas, loadSplSpec } from '@stellate/spl-kit';
      const compiled = compileSplStudioToAtlas({
        id: 'pack-studio',
        title: 'Pack Studio',
        kind: 'split_h',
        items: [{ kind: 'piano_roll', title: 'Notes' }, { kind: 'mixer', title: 'Mix' }],
      });
      if (compiled.leafKinds.length !== 2) throw Error('bad compiled studio');
      const spec = await loadSplSpec();
      if (!spec || spec.keywords.length === 0) throw Error('missing spec.json');
    `,
    tsExtra: `
      // @ts-expect-error compileSplStudioToAtlas requires an object spec.
      compileSplStudioToAtlas('not-a-spec');
    `,
  },
  {
    id: 'instrument-kit',
    pkg: '@stellate/instrument-kit',
    js: `
      import { createInstrument, instrumentToSpl } from '@stellate/instrument-kit';
      const state = createInstrument({
        family: 'model', id: 'bell',
        controls: [{ key: 'tone', min: 0, max: 10, def: 4 }],
      }, { tone: 7 });
      if (!instrumentToSpl(state).includes('tone: 7')) throw Error('lost edit');
    `,
    tsExtra: `
      // @ts-expect-error No such control in this instrument.
      state.controls.pitch = 2;
      // @ts-expect-error Unknown instrument family must be rejected.
      createInstrument({ family: 'operator', id: 'bad', controls: [] });
    `,
  },
  {
    id: 'model-kit',
    pkg: '@stellate/model-kit',
    js: `
      import { addControl, addJoin, addPart, createModelSpec, loadModelRegistry, modelSpecToSpl, setPlay, validateModelSpec } from '@stellate/model-kit';
      const spec = createModelSpec('Pack Bar');
      addPart(spec, 'hit', 'mallet');
      addPart(spec, 'bar', 'bar');
      addJoin(spec, { excite: 'hit', on: 'bar' });
      addControl(spec, 'Hard', 'Mallet hardness', 0.5, [{ part: 'hit', param: 'hard', lo: 0.1, hi: 1 }]);
      setPlay(spec, { exciters: ['hit'] });
      if (!validateModelSpec(spec).ok) throw Error('invalid model spec');
      if (!modelSpecToSpl(spec).includes('design.instrument')) throw Error('bad spl output');
      const reg = await loadModelRegistry();
      if (!Array.isArray(reg.registry.models)) throw Error('bad registry');
    `,
    tsExtra: `
      // @ts-expect-error Unknown join form must be rejected.
      addJoin(spec, { bogus: 'x' });
      // @ts-expect-error Unknown curve must be rejected.
      addControl(spec, 'C', 'tip', 0.5, [{ part: 'hit', param: 'p', lo: 0, hi: 1, curve: 'log' }]);
    `,
  },
  {
    id: 'effect-kit',
    pkg: '@stellate/effect-kit',
    js: `
      import { defineEffectLab, EFFECT_LABS, loadEffectLabFaces } from '@stellate/effect-kit';
      if (EFFECT_LABS.length !== 10) throw Error('expected 10 labs');
      const lab = defineEffectLab({
        id: 'pack-fx',
        params: { drive: { min: 0, max: 10, def: 3 } },
        choices: { mode: { values: ['tape', 'valve'] } },
      });
      const part = lab.toCommandPart();
      if (part.state['drive'] !== 3) throw Error('bad default drive');
      const faces = await loadEffectLabFaces();
      if (!Array.isArray(faces) || faces.length === 0) throw Error('missing faces.json');
    `,
    tsExtra: `
      // @ts-expect-error defineEffectLab requires an id.
      defineEffectLab({ title: 'No ID' });
      // @ts-expect-error EFFECT_LABS is readonly.
      EFFECT_LABS.pop();
    `,
  },
  {
    id: 'mod-kit',
    pkg: '@stellate/mod-kit',
    js: `
      import { createModPart, evaluateLane, evaluateLfo, LFO_SHAPES } from '@stellate/mod-kit';
      if (LFO_SHAPES.length === 0) throw Error('missing LFO shapes');
      if (Math.abs(evaluateLfo({ shape: 0 }, 0.25) - 1) > 1e-9) throw Error('bad sine peak');
      if (evaluateLane([{ bar: 0, val: 10, to: 'HOLD' }, { bar: 2, val: 90 }], 1) !== 10) throw Error('bad hold lane');
      const mod = createModPart({ name: 'mod', sources: ['LFO1'], targets: ['cutoff'] });
      if (mod.name !== 'mod') throw Error('bad mod part');
    `,
    tsExtra: `
      // @ts-expect-error Unknown lane mode must be rejected.
      evaluateLane([{ bar: 0, val: 1, to: 'CURVE' }], 0);
    `,
  },
  {
    id: 'video-kit',
    pkg: '@stellate/video-kit',
    js: `
      import { createVideoEngine, VIDEO_MODES, VIDEO_SPEC } from '@stellate/video-kit';
      if (VIDEO_SPEC.chip !== 'VSE-88' || VIDEO_MODES.length === 0) throw Error('bad spec');
      const v = createVideoEngine({ call: (cmd, ...args) => cmd + ':' + args.length });
      if (v.renderFrame(0.5) !== 'renderFrame:1') throw Error('bad renderFrame');
      v.dispose();
    `,
    tsExtra: `
      // @ts-expect-error Video host requires call().
      createVideoEngine({});
      // @ts-expect-error VIDEO_SPEC is readonly.
      VIDEO_SPEC.maxInstructions = 128;
    `,
  },
  {
    id: 'atlas-kit',
    pkg: '@stellate/atlas-kit',
    js: `
      import { defineShell, flowPlugin, MUSIC_SHELLS } from '@stellate/atlas-kit';
      if (MUSIC_SHELLS.daw.name !== 'stellate-daw') throw Error('bad daw shell');
      if (!flowPlugin.name) throw Error('missing flowPlugin');
      const custom = defineShell({
        name: 'custom-shell',
        area: ['main'],
        columns: ['*'],
        rows: ['*'],
        regions: { main: { view: 'map' } },
        routes: [{ to: 'main' }],
      });
      if (custom.name !== 'custom-shell') throw Error('bad custom shell');
    `,
    tsExtra: `
      // @ts-expect-error MUSIC_SHELLS is readonly.
      MUSIC_SHELLS.daw = MUSIC_SHELLS.pocket;
    `,
  },
  {
    id: 'control-kit',
    pkg: '@stellate/control-kit',
    js: `
      import { HUES, inferControlKind, Sketch } from '@stellate/control-kit';
      if (HUES.level !== '#22875a') throw Error('bad hue');
      const kind = inferControlKind({ command: { input: { properties: { value: { type: 'number', minimum: 0, maximum: 100 } } } } });
      if (kind !== 'knob') throw Error('expected knob');
      if (typeof Sketch.handWrite !== 'function') throw Error('missing Sketch');
    `,
    tsExtra: `
      // @ts-expect-error HUES is readonly.
      HUES.level = '#000000';
    `,
  },
  {
    id: 'room-kit',
    pkg: '@stellate/room-kit',
    js: `
      import { createRoomPart, estimateRt60, loadConsoles, loadStudioTemplate, ROOM_MATERIALS, seatAcoustics, templateToSpl } from '@stellate/room-kit';
      if (!(estimateRt60({ width: 8, depth: 6, height: 3, material: 'WOOD' }) > 0)) throw Error('bad rt60');
      const seat = seatAcoustics({ width: 8, depth: 6, height: 3 }, [1, 2]);
      if (!(seat.r > 0)) throw Error('bad seat acoustics');
      const part = createRoomPart({ material: 'STONE' });
      if (part.state.material !== 'STONE') throw Error('bad room part');
      const consoles = await loadConsoles();
      if (consoles.length === 0) throw Error('missing consoles.json');
      const tpl = await loadStudioTemplate('house');
      if (!tpl || !templateToSpl(tpl).includes('room.use')) throw Error('missing template');
      if (!ROOM_MATERIALS.WOOD.absorption) throw Error('missing wood material');
    `,
    tsExtra: `
      // @ts-expect-error Seat requires at least [x, y].
      seatAcoustics({ width: 8 }, [1]);
      // @ts-expect-error ROOM_MATERIALS is readonly.
      ROOM_MATERIALS.WOOD.absorption = 0.9;
    `,
  },
  {
    id: 'studio-kit',
    pkg: '@stellate/studio-kit',
    js: `
      import { createStudioPlugin, STUDIO_KINDS, validateAppManifest } from '@stellate/studio-kit';
      if (STUDIO_KINDS.length === 0) throw Error('missing studio kinds');
      const plugin = createStudioPlugin({ kinds: ['quartet', 'room_3d'] });
      if (!plugin.kinds['quartet'] || !plugin.kinds['room_3d']) throw Error('missing plugin kinds');
      const ok = validateAppManifest({ id: 'mini-app', title: 'Mini', kits: ['studio-kit'], shell: 'daw', entry: './app.mjs' });
      if (!ok.ok) throw Error('manifest rejected: ' + ok.errors.join('; '));
    `,
    tsExtra: `
      // @ts-expect-error kinds must be strings.
      createStudioPlugin({ kinds: [42] });
      // @ts-expect-error STUDIO_KINDS is readonly.
      STUDIO_KINDS.pop();
    `,
  },
  {
    id: 'doc-kit',
    pkg: '@stellate/doc-kit',
    js: `
      import { parsePlayableDoc } from '@stellate/doc-kit';
      const doc = parsePlayableDoc('# Hello\\n\`\`\`spl\\nsong.init\\n\`\`\`\\n', { id: 'intro' });
      if (doc.title !== 'Hello' || doc.cells.length !== 1) throw Error('bad playable doc');
    `,
    tsExtra: `
      // @ts-expect-error parsePlayableDoc requires string markdown.
      parsePlayableDoc(123);
    `,
  },
  {
    id: 'verify-kit',
    pkg: '@stellate/verify-kit',
    js: `
      import { verifyCommandParts } from '@stellate/verify-kit';
      const report = verifyCommandParts({
        name: 'gate',
        state: { open: false },
        commands: {
          flip: {
            doc: 'Flip gate',
            input: { type: 'object', properties: {} },
            can: () => true,
            does: c => {
              if (!c.state || typeof c.state !== 'object' || !('open' in c.state)) throw Error('missing gate');
              return { set: { open: !c.state.open }, back: [['flip', {}]] };
            },
          },
        },
      });
      if (!report.ok || !report.whole) throw Error('verifyCommandParts failed');
    `,
    tsExtra: `
      // @ts-expect-error verifyCommandParts requires Part or Part[].
      verifyCommandParts(42);
    `,
  },
];

test('kit install suite covers all 26 kits in kits/manifest.json', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'kits/manifest.json'), 'utf8'));
  const expected = manifest.kits.map((/** @type {{ id: string }} */ k) => k.id).sort();
  const actual = KIT_CASES.map(c => c.id).sort();
  assert.deepEqual(actual, expected, 'Every kit in manifest.json must have a standalone install test');
});

for (const kitCase of KIT_CASES) {
  test(`${kitCase.id} works alone from its packed npm tarball (plain JS + strict TS)`, () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), `s88-install-${kitCase.id}-`));
    const opts = { cwd, stdio: /** @type {const} */ ('pipe'), encoding: /** @type {const} */ ('utf8') };
    try {
      const tar = packKit(kitCase.id, cwd);
      fs.writeFileSync(path.join(cwd, 'package.json'), '{"private":true,"type":"module"}\n');
      execFileSync('npm', [
        'install', '--offline', '--cache', cwd, '--ignore-scripts', '--no-audit', '--no-fund', './' + tar,
      ], opts);

      fs.writeFileSync(path.join(cwd, 'play.mjs'), kitCase.js.trim() + '\n');
      fs.writeFileSync(path.join(cwd, 'check.mts'), kitCase.js.trim() + '\n' + kitCase.tsExtra.trim() + '\n');

      // 1. Plain JavaScript runtime execution in isolation
      execFileSync(process.execPath, ['play.mjs'], opts);

      // 2. Strict TypeScript check against the installed package's .d.ts + plain JS consumer
      execFileSync(TSC_BIN, [
        '--strict', '--module', 'NodeNext', '--target', 'ES2022',
        '--noUncheckedIndexedAccess', '--exactOptionalPropertyTypes',
        '--noPropertyAccessFromIndexSignature',
        '--skipLibCheck', 'false', '--allowJs', '--checkJs', '--noEmit',
        'check.mts', 'play.mjs',
      ], opts);
    } catch (err) {
      const stderr = err && typeof err === 'object' && 'stderr' in err ? String(err.stderr || '') : '';
      const stdout = err && typeof err === 'object' && 'stdout' in err ? String(err.stdout || '') : '';
      throw new Error(`${kitCase.id} standalone install failed:\n${stdout}\n${stderr}`, { cause: err });
    } finally {
      fs.rmSync(cwd, { recursive: true, force: true });
    }
  });
}
