// Compile through the public export map, with the strictest TypeScript options under both
// NodeNext (tsconfig.kits.json) and Bundler (tsconfig.kits.bundler.json) with skipLibCheck: false.
import {
  AtlasKit,
  AudioKit,
  CommandKit,
  ControlKit,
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
  hz, seconds, trackIndex, midiNote, metres, bar, step,
} from 'stellate88/kits';
import { transposeNotes, quantizeNotes, type MidiNote } from 'stellate88/music-kit';
import { createAudioEngine, createMockHost } from 'stellate88/audio-kit';
import { parsePlayableDoc } from 'stellate88/doc-kit';
import {
  createInstrument,
  extractFamilyControls,
  formatControlValue,
  MAIN_CONTROL_SLOTS,
  projectFamilyControls,
  SIX_INSTRUMENT_FAMILIES,
  validateMainControlLayout,
  type MainControlBinding,
} from 'stellate88/instrument-kit';

// 1. Positive usage across all 25 kits + generics inferred without explicit type arguments
const notes = [{ s: 0, n: MusicKit.nameToMidi('Eb4'), l: 1, color: 'blue' }];
const shifted = transposeNotes(notes, 1);
const firstNote = shifted[0];
const color: string = firstNote ? firstNote.color : '';
const quantized: MidiNote[] = quantizeNotes(shifted, 1);
const raised = transposeNotes([{ n: 60, s: 0, l: 4 }] as const, 1);
// @ts-expect-error Transposition changes pitch, even on a literal input.
const original: 60 = raised[0]?.n ?? 60;
void original;
const pitchLabel: string = LocaleKit.formatPitchName(60, 'solfege');

const part = CommandKit.definePart({ name: 'example', state: { volume: 1 } });
const statelessPart = CommandKit.definePart({ name: 'stateless' });
const volume: number = part.state.volume;
const customSplHost = SPLKit.createSplHost<{ readonly bpm: number }>({
  graph: CommandKit.createEngine({ parts: [statelessPart] }),
  readState: () => ({ bpm: 120 }),
});
const customBpm: number = customSplHost.state.bpm;
void customBpm;
const engine: AudioKit.AudioEngine = createAudioEngine(createMockHost());
const quartet = SongKit.createQuartet({ name: 'Warm' });
const mix = SongKit.evaluateQuartetMix(quartet);

const model = ModelKit.createModelSpec('Bar');
ModelKit.addPart(model, 'hit', 'mallet');
ModelKit.addJoin(model, { excite: 'hit', on: 'bar' });

const lab = EffectKit.defineEffectLab({
  id: 'mini',
  params: { drive: { min: 0, max: 10, def: 2 } },
  choices: { mode: { values: ['tape', 'valve'] } },
});
const lfoVal: number = ModKit.evaluateLfo({ shape: 0 }, 0.25);
const laneVal: number = ModKit.evaluateLane([{ bar: 0, val: 10, to: 'HOLD' }], 1);

const video = VideoKit.createVideoEngine({ call: (cmd, ...args) => `${cmd}:${args.length}` });
const frameEcho: string = video.renderFrame(0.5);

const shellName: string = AtlasKit.MUSIC_SHELLS.daw.name;
const flowPluginName: string = AtlasKit.flowPlugin.name;

const cmdEngine = CommandKit.createEngine({ parts: [lab.toCommandPart()] });
const splHost = SPLKit.createSplHost({ graph: cmdEngine });
const bound = ControlKit.bindControl(cmdEngine, 'mini:set_drive', {
  el: { value: '', setAttribute() {}, addEventListener() {}, removeEventListener() {} },
  get: s => {
    const mini = s['mini'];
    return typeof mini === 'object' && mini !== null && 'drive' in mini ? mini['drive'] : undefined;
  },
});

const instSpec = {
  family: 'model',
  id: 'bell',
  controls: [{ key: 'tone', min: 0, max: 100, def: 50 }],
} as const;
const instState = createInstrument(instSpec, { tone: 80 });
const toneVal: number = instState.controls.tone;
const families = InstrumentKit.INSTRUMENT_FAMILIES;
const sixFamilies = SIX_INSTRUMENT_FAMILIES;
const slot0Role: 'tone' = MAIN_CONTROL_SLOTS[0].role;
const sampleBindings: readonly MainControlBinding[] = [
  { index: 0, role: 'tone', key: 'cutoff', target: 'patch.cut', unit: 'Hz', min: 0, max: 127, def: 78 },
  { index: 1, role: 'edge', key: 'resonance', target: 'patch.res', unit: '%', min: 0, max: 127, def: 24 },
  { index: 2, role: 'voice_a', key: 'sub', target: 'op.sub', unit: '%', min: 0, max: 100, def: 30 },
  { index: 3, role: 'voice_b', key: 'detune', target: 'op.detune', unit: '%', min: 0, max: 100, def: 16 },
  { index: 4, role: 'attack', key: 'attack', target: 'op.env.a', unit: 'ms', min: 0, max: 100, def: 8 },
  { index: 5, role: 'decay', key: 'decay', target: 'op.env.d', unit: 'ms', min: 0, max: 100, def: 48 },
  { index: 6, role: 'level', key: 'level', target: 'patch.level', unit: 'dB', min: 0, max: 100, def: 90 },
  { index: 7, role: 'tune', key: 'tune', target: 'op.fine', unit: 'cents', min: -50, max: 50, def: 0 },
];
const analogSpec = {
  family: 'analog',
  id: 'analog',
  title: 'fam-analog-title',
  preview: 60,
  groups: [
    { label: 'fam-g0', about: 'fam-a0' },
    { label: 'fam-g1', about: 'fam-a1' },
    { label: 'fam-g2', about: 'fam-a2' },
    { label: 'fam-g3', about: 'fam-a3' },
  ],
  controls: sampleBindings.map(b => ({
    key: b.key, min: b.min, max: b.max, def: b.def,
    icon: 'filter', hue: 'tone', label: 'fam-lbl', low: 'fam-lo', high: 'fam-hi',
  })),
} as const;
const layoutReport = validateMainControlLayout(analogSpec, sampleBindings);
const [firstBinding] = sampleBindings;
const formattedHz: string = firstBinding ? formatControlValue(firstBinding, 78) : '';
const analogState = createInstrument(analogSpec);
const projectedPatch = projectFamilyControls(analogState, sampleBindings);
const extractedState = extractFamilyControls(analogSpec, sampleBindings, projectedPatch);

const room = await RoomKit.loadStudioTemplate('house');
if (room) {
  const report = await RoomKit.verifyStudioTemplate(room);
  if (report.ok) console.log(RoomKit.templateToSpl(room));
}
const manifest = await loadManifest();
const help = parsePlayableDoc('# ' + manifest.name);
const studioPlugin = StudioKit.createStudioPlugin({ kinds: ['quartet'] });
const studioKindKeys: string[] = Object.keys(studioPlugin.kinds);
const cmdVerify = VerifyKit.verifyCommandParts(lab.toCommandPart());

// Branded unit check
const freq = hz(440);
const dur = seconds(0.5);
const note = midiNote(60);
const track = trackIndex(0);
RoomKit.micProximity(1, metres(0.25), freq);
engine.noteOn(track, note);
video.renderFrame(dur);
ModKit.evaluateLane([], bar(1));

// Typed error guard
try {
  engine.dispose();
} catch (err: unknown) {
  if (isKitError(err)) console.log(err.code, err.path, err.message);
}

bound.destroy();
cmdEngine.close();
video.dispose();
void [color, quantized, pitchLabel, volume, mix, lfoVal, laneVal, frameEcho, shellName, flowPluginName, splHost, toneVal, families, sixFamilies, slot0Role, layoutReport, formattedHz, extractedState, help, studioKindKeys, cmdVerify];

// =========================================================================
// 2. Compiler refusal proofs (@ts-expect-error) across every kit's exports
// =========================================================================

// Branded units cannot mix
// @ts-expect-error Frequencies are not frame times.
video.renderFrame(freq);
// @ts-expect-error A note cannot select a track.
engine.noteOn(note, track);
// @ts-expect-error Seconds cannot be passed as Hz.
RoomKit.micProximity(1, metres(1), dur);
// @ts-expect-error Pattern steps are not bars.
ModKit.evaluateLane([], step(1));
// @ts-expect-error A frequency is not a MIDI pitch.
MusicKit.midiToName(freq);
// @ts-expect-error Do not silently relabel a duration.
hz(dur);

// LocaleKit
// @ts-expect-error Invalid note naming mode must be rejected.
LocaleKit.formatPitchName(60, 'latin');
// @ts-expect-error String cannot be passed as MIDI note.
LocaleKit.formatPitchName('C4');
// @ts-expect-error LTR_MUSICAL_RULES is readonly.
LocaleKit.LTR_MUSICAL_RULES.mirrorControls = false;

// MusicKit
// @ts-expect-error A pitch alone does not specify a note.
transposeNotes([{ n: 60 }], 2);
// @ts-expect-error Semitones must be a number, not a string.
transposeNotes(notes, '2');
// @ts-expect-error Grid must be a number.
quantizeNotes(notes, '1/16');

// CommandKit
// @ts-expect-error definePart requires a name field.
CommandKit.definePart({ state: { a: 1 } });
// @ts-expect-error definePart<S> with a custom state type requires state.
CommandKit.definePart<{ count: number }>({ name: 'counter' });
// @ts-expect-error createS88CommandAdapter requires an object with .all().
CommandKit.createS88CommandAdapter({});

// SongKit
// @ts-expect-error Invalid Quartet slot kind must be rejected.
SongKit.createQuartet({ slots: [{ kind: 'NEURON' }] });
// @ts-expect-error blendWeights requires two numeric coordinates.
SongKit.blendWeights(0.5);

// AudioKit
// @ts-expect-error analyzeBuffer requires Float32Array channels, not number[].
AudioKit.analyzeBuffer([0, 1], [0, 1]);
// @ts-expect-error createAudioEngine requires an AudioHost, not a plain string.
createAudioEngine('mock');
// @ts-expect-error CPP_TARGETS is readonly.
AudioKit.CPP_TARGETS.push({ id: 'x', about: 'y' });

// SPLKit
// @ts-expect-error createSplHost requires { graph }.
SPLKit.createSplHost({});
// @ts-expect-error createSplHost<State> with custom state requires readState.
SPLKit.createSplHost<{ bpm: number }>({ graph: cmdEngine });
// @ts-expect-error createSplHost<State> with optional-only custom state still requires readState.
SPLKit.createSplHost<{ bpm?: number }>({ graph: cmdEngine });

// InstrumentKit
// @ts-expect-error Unknown control key on const spec must be rejected.
createInstrument(instSpec, { brightness: 50 });
// @ts-expect-error Unknown instrument family must be rejected.
createInstrument({ family: 'operator', id: 'bad', controls: [] });
// @ts-expect-error SIX_INSTRUMENT_FAMILIES is readonly.
SIX_INSTRUMENT_FAMILIES.push('voice');
// @ts-expect-error Invalid unit on MainControlBinding must be rejected.
formatControlValue({ index: 0, role: 'tone', key: 'cutoff', target: 'patch.cut', unit: 'volts', min: 0, max: 127, def: 64 }, 64);

// ModelKit
// @ts-expect-error Unrecognized join shape must be rejected.
ModelKit.addJoin(model, { bogus: 'x' });
// @ts-expect-error Curve must be 'linear' or 'exp'.
ModelKit.addControl(model, 'X', 'tip', 0.5, [{ part: 'hit', param: 'p', lo: 0, hi: 1, curve: 'log' }]);

// EffectKit
// @ts-expect-error defineEffectLab requires an id.
EffectKit.defineEffectLab({ title: 'No ID' });
// @ts-expect-error EFFECT_LABS is readonly.
EffectKit.EFFECT_LABS[0].front.push('Extra');

// ModKit
// @ts-expect-error Lane segment mode must be 'LINEAR' or 'HOLD'.
ModKit.evaluateLane([{ bar: 0, val: 1, to: 'CURVE' }], 0);
// @ts-expect-error evaluateLfo requires numeric cycles.
ModKit.evaluateLfo({ shape: 0 }, '0.5');

// VideoKit
// @ts-expect-error Video host must provide call().
VideoKit.createVideoEngine({});
// @ts-expect-error VIDEO_SPEC is readonly.
VideoKit.VIDEO_SPEC.maxInstructions = 128;

// AtlasKit
// @ts-expect-error MUSIC_SHELLS is readonly.
AtlasKit.MUSIC_SHELLS.daw = AtlasKit.MUSIC_SHELLS.pocket;

// ControlKit
// @ts-expect-error Unknown control kind override must be rejected.
ControlKit.bindControl(cmdEngine, 'mini:set_drive', { kind: 'wheel' });
// @ts-expect-error HUES is readonly.
ControlKit.HUES.level = '#000000';

// RoomKit
// @ts-expect-error The template can be absent.
RoomKit.templateToSpl(room);
// @ts-expect-error Seat must be a 2-tuple or 3-tuple of numbers.
RoomKit.seatAcoustics({ width: 8 }, [1]);
// @ts-expect-error ROOM_MATERIALS is readonly.
RoomKit.ROOM_MATERIALS.WOOD.absorption = 0.9;

// StudioKit
// @ts-expect-error createStudioPlugin rejects non-string kinds.
StudioKit.createStudioPlugin({ kinds: [42] });
// @ts-expect-error STUDIO_KINDS is readonly.
StudioKit.STUDIO_KINDS.pop();

// DocKit
// @ts-expect-error parsePlayableDoc requires a string, not a number.
parsePlayableDoc(123);
// @ts-expect-error createContextualHelp requires { graph }.
DocKit.createContextualHelp({});

// VerifyKit
// @ts-expect-error verifyAudio requires an AudioHost, not a number.
VerifyKit.verifyAudio(42);

MusicKit.Chords.spell({ deg: 'I', q: 'MAJ' }, { key: 0 });
MusicKit.Counterpoint.check({ cf: [], cp: [] }).marks.map(mark => mark.text);
// @ts-expect-error Counterpoint takes one named input.
MusicKit.Counterpoint.check([], []);
// @ts-expect-error The runtime exports spell, never spellChord.
MusicKit.Chords.spellChord('C');
// @ts-expect-error This property does not exist in the loaded library.
EffectKit.FxPictures.snapped;

import {createApp, mountShell} from 'stellate88/app-kit';
import {pitch} from 'stellate88/analysis-kit';
import {arrange} from 'stellate88/composition-kit';
import {practice} from 'stellate88/performance-kit';
import {activeNotes} from 'stellate88/notation-kit';
import {drop} from 'stellate88/physics-kit';
import {recorder} from 'stellate88/sampling-kit';
import {wave} from 'stellate88/publish-kit';
const phrase = arrange([{steps:16,notes:[{n:60,s:0,l:2}]}]);
const projectApp = createApp({manifest:{id:'solo',title:'Solo',entry:'./main.mjs',kits:['app-kit'],shell:'instrument'},initial:phrase});
practice(activeNotes(projectApp.state,0),90).press(60,0);
const take = recorder(1024);
take.write(new Float32Array(1024));
const frames = take.finish();
wave(frames,48000);
pitch(frames,48000);
drop({height:1,velocity:0},1);
// @ts-expect-error preserve the project shape
projectApp.edit({steps:2});
// @ts-expect-error pitch accepts floating-point PCM
pitch(new Uint8Array(1024),48000);
projectApp.dispose();

import { loadWorkshop } from 'stellate88/instrument-kit';
const workshop = await loadWorkshop();
const pairing = workshop.combine(workshop.layer('FM bell'), workshop.layer('Soprano, sung'), {resonator:'Plate'});
pairing.map(track => track.inserts);
if (!pairing[0]) throw Error('Expected a workshop layer');
// @ts-expect-error the resonator must be an engine body
workshop.combine(pairing[0], undefined, {resonator:'unknown'});

async function exampleShell(host: HTMLElement) {
  const shell = await mountShell(host, { title: 'Keys', change() {} });
  shell.monitor.append(shell.keyboard('awsedftgyhujk'));
  shell.header.append(shell.plain.action('Play', {}, { symbol: 'play' }));
  shell.dispose();
}
void exampleShell;
