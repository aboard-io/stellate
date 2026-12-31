// Plain JavaScript consumer of Stellate 88 SDK kits.
// Both typechecked under full strict checkJs (tsconfig.kits.js.json) AND executed directly in Node.
import {
  AudioKit,
  CommandKit,
  DocKit,
  EffectKit,
  InstrumentKit,
  LocaleKit,
  ModKit,
  ModelKit,
  MusicKit,
  RoomKit,
  SPLKit,
  SongKit,
  StudioKit,
  VerifyKit,
  VideoKit,
  isKitError,
  loadManifest,
} from 'stellate88/kits';

const manifest = await loadManifest();
if (manifest.kits.length !== 26) throw new Error('Expected 26 kits');

const shifted = MusicKit.transposeNotes([{ s: 0, n: MusicKit.nameToMidi('C4'), l: 4 }], 7);
if (shifted[0]?.n !== 67) throw new Error('Expected G4');

if (LocaleKit.formatPitchName(60, 'german') !== 'C4') throw new Error('Expected C4');

const quartet = SongKit.createQuartet({ name: 'Plain JS' });
const mix = SongKit.evaluateQuartetMix(quartet);
if (mix.length !== 4) throw new Error('Expected 4 mix entries');

const model = ModelKit.createModelSpec('JS Bar');
ModelKit.addPart(model, 'hit', 'mallet');
ModelKit.addPart(model, 'bar', 'bar');
ModelKit.addJoin(model, { excite: 'hit', on: 'bar' });
ModelKit.setPlay(model, { exciters: ['hit'] });
if (!ModelKit.validateModelSpec(model).ok) throw new Error('Expected valid model');

const lab = EffectKit.defineEffectLab({ id: 'js-fx', params: { gain: { min: 0, max: 10, def: 5 } } });
const engine = CommandKit.createEngine({ parts: [lab.toCommandPart()] });
const spl = SPLKit.createSplHost({ graph: engine });
if (!spl.exec('js-fx.set_gain', { value: 8 }).ok) throw new Error('Expected spl exec ok');

if (ModKit.evaluateLane([{ bar: 0, val: 10, to: 'HOLD' }, { bar: 2, val: 50 }], 1) !== 10) {
  throw new Error('Expected held lane value');
}

const audioHost = AudioKit.createMockHost();
const audio = AudioKit.createAudioEngine(audioHost);
await audio.start();
const rendered = audio.renderBlocks(4);
if (rendered.metrics.hasNaN || rendered.metrics.peak <= 0) throw new Error('Expected mock tone');
audio.dispose();

const video = VideoKit.createVideoEngine({ call: (cmd, ...args) => [cmd, ...args] });
video.setSize(320, 200);
video.dispose();

const inst = InstrumentKit.createInstrument({
  family: 'model',
  id: 'js-bell',
  controls: [{ key: 'tone', min: 0, max: 100, def: 40 }],
}, { tone: 70 });
if (inst.controls['tone'] !== 70) throw new Error('Expected tone 70');
if (InstrumentKit.SIX_INSTRUMENT_FAMILIES.length !== 6) throw new Error('Expected 6 standardized families');
if (InstrumentKit.MAIN_CONTROL_SLOTS.length !== 8) throw new Error('Expected 8 main control slots');

const rt60 = RoomKit.estimateRt60({ width: 8, depth: 6, height: 3, material: 'WOOD' });
if (!(rt60 > 0)) throw new Error('Expected positive RT60');

const plugin = StudioKit.createStudioPlugin({ kinds: ['quartet'] });
if (!plugin.kinds['quartet']) throw new Error('Expected quartet kind');

const doc = DocKit.parsePlayableDoc('# Hello\n```spl\nsong.init\n```\n');
if (doc.cells.length !== 1) throw new Error('Expected 1 SPL cell');

const verified = VerifyKit.verifyCommandParts(lab.toCommandPart());
if (!verified.ok) throw new Error('Expected verified part');

// Verify typed KitError at runtime from plain JS
let caught = false;
try {
  MusicKit.midiToName(NaN);
} catch (err) {
  if (isKitError(err) && err.code === 'OUT_OF_RANGE' && err.path === 'midi') caught = true;
}
if (!caught) throw new Error('Expected typed KitRangeError');

engine.close();

import { AnalysisKit, CompositionKit, AppKit, PerformanceKit, NotationKit, SamplingKit, PhysicsKit, PublishKit } from 'stellate88/kits';
const phrase = CompositionKit.arrange([{steps:16, notes:[{n:60,s:0,l:4}]}]);
const solo = AppKit.createApp({manifest:{id:'solo',title:'Solo',entry:'./main.mjs',kits:['app-kit'],shell:'instrument'},initial:phrase});
PerformanceKit.practice(NotationKit.activeNotes(solo.state,0),100).press(60,0);
const frames = SamplingKit.slice(new Float32Array(1024),0,512);
AnalysisKit.pitch(frames,44100);
PublishKit.wave(frames,44100);
PhysicsKit.drop({height:1,velocity:0},1);
const starterTpl = SPLKit.APP_TEMPLATES[0];
if (!starterTpl) throw new Error('Expected at least one SPL App Builder template');
const appSpl = SPLKit.blueprintToSpl(starterTpl.blueprint);
const parsedApp = SPLKit.parseSplApp(appSpl);
if (!parsedApp.ok || !parsedApp.blueprint) throw new Error('Expected SPL App Builder round-trip ok');
const appBundle = SPLKit.blueprintToAppBundle(parsedApp.blueprint);
if (!StudioKit.validateAppManifest(appBundle.manifest).ok) throw new Error('Expected valid AppBuilder bundle manifest');
solo.dispose();
