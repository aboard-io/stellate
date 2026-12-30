// Stellate 88 SPLKit App Builder — Layer 1 (MIT)
// Universal catalog, bidirectional SPL codegen, pure-JS recursive-descent parser,
// standalone AppKit bundle exporter, and LLM co-creation brief generator.
// Zero static node:* imports; works identically in browsers and Node.
import { readJson, optionalAsset } from '../shared/assets.mjs';
import { assertNonEmptyString, isRecord, readFields, readOptionalFields } from '../shared/validate.mjs';

/**
 * @typedef {import('../command-kit/index.js').Json} Json
 * @typedef {import('./builder.d.ts').EffectLabId} EffectLabId
 * @typedef {import('./builder.d.ts').SdkComponentDescriptor} SdkComponentDescriptor
 * @typedef {import('./builder.d.ts').SdkKitSummary} SdkKitSummary
 * @typedef {import('./builder.d.ts').SdkPalette} SdkPalette
 * @typedef {import('./builder.d.ts').AppBlueprintMeta} AppBlueprintMeta
 * @typedef {import('./builder.d.ts').AppVoice} AppVoice
 * @typedef {import('./builder.d.ts').AppFxNode} AppFxNode
 * @typedef {import('./builder.d.ts').AppAction} AppAction
 * @typedef {import('./builder.d.ts').AppRule} AppRule
 * @typedef {import('./builder.d.ts').AppKeyBinding} AppKeyBinding
 * @typedef {import('./builder.d.ts').AppTabItem} AppTabItem
 * @typedef {import('./builder.d.ts').AppLayoutNode} AppLayoutNode
 * @typedef {import('./builder.d.ts').AppBlueprint} AppBlueprint
 * @typedef {import('./builder.d.ts').AppTemplateDescriptor} AppTemplateDescriptor
 * @typedef {import('./builder.d.ts').BlueprintIssue} BlueprintIssue
 * @typedef {import('./builder.d.ts').BlueprintValidation} BlueprintValidation
 * @typedef {import('./builder.d.ts').ParseSplAppOptions} ParseSplAppOptions
 * @typedef {import('./builder.d.ts').ParsedSplApp} ParsedSplApp
 * @typedef {import('./builder.d.ts').AppBundle} AppBundle
 * @typedef {import('./builder.d.ts').BuildLlmPromptOptions} BuildLlmPromptOptions
 */

const MANIFEST_URL = new URL('../manifest.json', import.meta.url);

/** @type {readonly EffectLabId[]} */
export const EFFECT_LAB_IDS = Object.freeze([
  'VERBLAB',
  'DELAYLAB',
  'FREQLAB',
  'FILTERLAB',
  'FUZZLAB',
  'LIMITLAB',
  'MODLAB',
  'PITCHLAB',
  'BEATLAB',
  'LOOPLAB',
]);

/** @type {readonly SdkComponentDescriptor[]} */
export const SDK_COMPONENTS = Object.freeze([
  // Controls (ControlKit / Plain UI)
  {
    id: 'slider',
    label: 'Slider',
    category: 'controls',
    kit: 'control-kit',
    splFn: 'ui_slider',
    summary: 'Accessible range slider bound to an app state key.',
    icon: 'sliders',
    accent: '#2a7fff',
    defaultNode: { kind: 'slider', key: 'amount', label: 'Amount', min: 0, max: 100, step: 1, value: 50 },
  },
  {
    id: 'choice',
    label: 'Segmented Choice',
    category: 'controls',
    kit: 'control-kit',
    splFn: 'ui_choice',
    summary: 'Horizontal radio choice strip for modes and presets.',
    icon: 'list',
    accent: '#2a7fff',
    defaultNode: { kind: 'choice', key: 'mode', label: 'Mode', options: ['Warm', 'Bright', 'Dark'], value: 'Warm' },
  },
  {
    id: 'picker',
    label: 'Picker Menu',
    category: 'controls',
    kit: 'control-kit',
    splFn: 'ui_picker',
    summary: 'Compact dropdown selector for voices, resonators, or scales.',
    icon: 'chevron',
    accent: '#2a7fff',
    defaultNode: { kind: 'picker', key: 'resonator', label: 'Resonator', options: ['Native', 'Bell', 'Tube', 'Bar', 'Plate', 'Room'], value: 'Bell' },
  },
  {
    id: 'toggle',
    label: 'Toggle Switch',
    category: 'controls',
    kit: 'control-kit',
    splFn: 'ui_toggle',
    summary: 'Boolean on/off toggle for bypass, mute, or latch.',
    icon: 'toggle',
    accent: '#2a7fff',
    defaultNode: { kind: 'toggle', key: 'active', label: 'Active', value: true },
  },
  {
    id: 'field',
    label: 'Text Field',
    category: 'controls',
    kit: 'control-kit',
    splFn: 'ui_field',
    summary: 'Single-line input for titles, lyrics, or prompts.',
    icon: 'text',
    accent: '#2a7fff',
    defaultNode: { kind: 'field', key: 'lyrics', label: 'Lyrics', value: 'la', placeholder: 'Type words…' },
  },
  {
    id: 'steps',
    label: 'Step Strip',
    category: 'controls',
    kit: 'control-kit',
    splFn: 'ui_steps',
    summary: '16-step clickable pattern bar for rhythms and melodies.',
    icon: 'grid',
    accent: '#2a7fff',
    defaultNode: { kind: 'steps', key: 'steps', label: 'Pattern', count: 16, value: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0] },
  },
  {
    id: 'keyboard',
    label: 'Piano Keys',
    category: 'controls',
    kit: 'control-kit',
    splFn: 'ui_keyboard',
    summary: 'Playable touch/pointer keyboard sending MIDI notes.',
    icon: 'keys',
    accent: '#2a7fff',
    defaultNode: { kind: 'keyboard', key: 'notes', label: 'Keys', low: 48, octaves: 2 },
  },
  {
    id: 'xy',
    label: 'XY Pad',
    category: 'controls',
    kit: 'control-kit',
    splFn: 'ui_xy',
    summary: 'Two-axis tactile surface controlling two state keys at once.',
    icon: 'target',
    accent: '#2a7fff',
    defaultNode: { kind: 'xy', x: 'cutoff', y: 'res', label: 'Filter XY' },
  },
  {
    id: 'button',
    label: 'Action Button',
    category: 'controls',
    kit: 'command-kit',
    splFn: 'ui_button',
    summary: 'Button that fires an action (play, stop, note, export, command).',
    icon: 'play',
    accent: '#2a7fff',
    defaultNode: { kind: 'button', label: 'Play Phrase', action: { do: 'play', bpm: 112 } },
  },
  {
    id: 'text',
    label: 'Caption Text',
    category: 'controls',
    kit: 'control-kit',
    splFn: 'ui_text',
    summary: 'Inline heading or instruction note inside your form.',
    icon: 'note',
    accent: '#2a7fff',
    defaultNode: { kind: 'text', value: 'Drag controls from the left palette or edit SPL directly.' },
  },
  // Instruments (InstrumentKit / ModelKit / Rack / Synth)
  {
    id: 'view_factory',
    label: 'Instrument Factory',
    category: 'instruments',
    kit: 'instrument-kit',
    splFn: 'view_factory',
    summary: '12-family dual-voice instrument blender with shared resonator.',
    icon: 'spark',
    accent: '#ff633c',
    defaultNode: { kind: 'view_factory', title: 'Instrument Factory', voiceId: 'lead' },
  },
  {
    id: 'view_model',
    label: 'Physical Model',
    category: 'instruments',
    kit: 'model-kit',
    splFn: 'view_model',
    summary: 'Exciter, resonator body, and radiator physical workbench.',
    icon: 'wave',
    accent: '#ff633c',
    defaultNode: { kind: 'view_model', title: 'Physical Voice', voiceId: 'body' },
  },
  {
    id: 'view_rack',
    label: 'Modular Rack',
    category: 'instruments',
    kit: 'studio-kit',
    splFn: 'view_rack',
    summary: 'Patchable Eurorack modules and cable routing view.',
    icon: 'cable',
    accent: '#ff633c',
    defaultNode: { kind: 'view_rack', title: 'Modular Rack', voiceId: 'rack' },
  },
  {
    id: 'view_sampler',
    label: 'Live Sampler',
    category: 'instruments',
    kit: 'sampling-kit',
    splFn: 'view_sampler',
    summary: 'Capture bounded takes, trim start/end, and pitch across keys.',
    icon: 'mic',
    accent: '#ff633c',
    defaultNode: { kind: 'view_sampler', title: 'Sampler', maxSeconds: 4 },
  },
  // Effects (EffectKit 10 Labs)
  {
    id: 'view_lab',
    label: 'Effect Lab Display',
    category: 'effects',
    kit: 'effect-kit',
    splFn: 'view_lab',
    summary: 'Scientific display face for any of the 10 EffectKit Labs.',
    icon: 'dial',
    accent: '#00a37a',
    defaultNode: { kind: 'view_lab', title: 'Reverb Lab', lab: 'VERBLAB' },
  },
  // Visuals & Music Views (NotationKit / PhysicsKit / MusicKit / AnalysisKit / RoomKit / PublishKit)
  {
    id: 'view_score',
    label: 'SMuFL Score',
    category: 'visuals',
    kit: 'notation-kit',
    splFn: 'view_score',
    summary: 'Engraved musical notation view with live playhead tracking.',
    icon: 'score',
    accent: '#7c5cff',
    defaultNode: { kind: 'view_score', title: 'Score', clef: 'treble', bars: 4 },
  },
  {
    id: 'view_physics',
    label: 'Physics Stage',
    category: 'visuals',
    kit: 'physics-kit',
    splFn: 'view_physics',
    summary: 'Motion and collision stage turning impacts into timed audio.',
    icon: 'orbit',
    accent: '#7c5cff',
    defaultNode: { kind: 'view_physics', title: 'Physics Stage', scene: 'drop' },
  },
  {
    id: 'view_scope',
    label: 'Scope / Spectrum',
    category: 'visuals',
    kit: 'analysis-kit',
    splFn: 'view_scope',
    summary: 'Waveform, spectrum, and pitch monitor driven by AudioKit.',
    icon: 'scope',
    accent: '#7c5cff',
    defaultNode: { kind: 'view_scope', title: 'Oscilloscope', mode: 'wave' },
  },
  {
    id: 'view_fifths',
    label: 'Circle of Fifths',
    category: 'visuals',
    kit: 'music-kit',
    splFn: 'view_fifths',
    summary: 'Interactive key ring for modulation and chord proximity.',
    icon: 'ring',
    accent: '#7c5cff',
    defaultNode: { kind: 'view_fifths', title: 'Circle of Fifths', key: 'C' },
  },
  {
    id: 'view_chords',
    label: 'Chord Progression',
    category: 'visuals',
    kit: 'composition-kit',
    splFn: 'view_chords',
    summary: 'Editable harmonic strip driving accompaniment and voices.',
    icon: 'chords',
    accent: '#7c5cff',
    defaultNode: { kind: 'view_chords', title: 'Progression', prog: 'I - vi - IV - V' },
  },
  {
    id: 'view_mixer',
    label: 'Mixer Console',
    category: 'visuals',
    kit: 'room-kit',
    splFn: 'view_mixer',
    summary: 'Track levels, pan, mute/solo, and master headroom strip.',
    icon: 'fader',
    accent: '#7c5cff',
    defaultNode: { kind: 'view_mixer', title: 'Mixer' },
  },
  {
    id: 'view_stage',
    label: 'Acoustic Room',
    category: 'visuals',
    kit: 'room-kit',
    splFn: 'view_stage',
    summary: 'Spatial room placement for instruments and microphones.',
    icon: 'room',
    accent: '#7c5cff',
    defaultNode: { kind: 'view_stage', title: 'Acoustic Stage' },
  },
  {
    id: 'view_transport',
    label: 'Transport Bar',
    category: 'visuals',
    kit: 'audio-kit',
    splFn: 'view_transport',
    summary: 'Play/Stop, tempo BPM readout, and beat phase indicator.',
    icon: 'transport',
    accent: '#7c5cff',
    defaultNode: { kind: 'view_transport', title: 'Transport', bpm: 112 },
  },
  {
    id: 'view_export',
    label: 'Export & Share',
    category: 'visuals',
    kit: 'publish-kit',
    splFn: 'view_export',
    summary: 'One-click WAV, MIDI, SPL source, and standalone app export.',
    icon: 'export',
    accent: '#7c5cff',
    defaultNode: { kind: 'view_export', title: 'Export', formats: ['wav', 'midi', 'spl', 'app'] },
  },
  // Layout Containers
  {
    id: 'row',
    label: 'Row Split',
    category: 'layout',
    kit: 'atlas-kit',
    splFn: 'row',
    summary: 'Horizontal container arranging child widgets side by side.',
    icon: 'row',
    accent: '#8c96a4',
    defaultNode: { kind: 'row', items: [] },
  },
  {
    id: 'col',
    label: 'Column Stack',
    category: 'layout',
    kit: 'atlas-kit',
    splFn: 'col',
    summary: 'Vertical container stacking child widgets top to bottom.',
    icon: 'col',
    accent: '#8c96a4',
    defaultNode: { kind: 'col', items: [] },
  },
  {
    id: 'card',
    label: 'Section Card',
    category: 'layout',
    kit: 'atlas-kit',
    splFn: 'card',
    summary: 'Titled frame grouping related controls or instruments.',
    icon: 'card',
    accent: '#8c96a4',
    defaultNode: { kind: 'card', title: 'Section', body: { kind: 'col', items: [] } },
  },
  {
    id: 'grid',
    label: 'Grid Layout',
    category: 'layout',
    kit: 'atlas-kit',
    splFn: 'grid_view',
    summary: 'Responsive multi-column grid for knobs, pads, or cards.',
    icon: 'grid',
    accent: '#8c96a4',
    defaultNode: { kind: 'grid', cols: 2, items: [] },
  },
  {
    id: 'tabs',
    label: 'Tabs Container',
    category: 'layout',
    kit: 'atlas-kit',
    splFn: 'tabs_view',
    summary: 'Tabbed workspace switching cleanly between pages of your app.',
    icon: 'tabs',
    accent: '#8c96a4',
    defaultNode: { kind: 'tabs', tabs: [{ label: 'Main', body: { kind: 'col', items: [] } }] },
  },
]);

/** @type {readonly AppTemplateDescriptor[]} */
export const APP_TEMPLATES = Object.freeze([
  {
    id: 'instrument-factory-mini',
    name: 'Instrument Factory Mini',
    about: 'Blend two instruments from the 12-family bank through a shared resonator and reverb lab.',
    color: '#ff633c',
    tags: ['instrument-kit', 'effect-kit', 'control-kit'],
    blueprint: {
      kind: 'app',
      meta: {
        id: 'instrument-factory-mini',
        title: 'Instrument Factory Mini',
        about: 'Blend two instruments through a shared resonator and EffectKit lab.',
        shell: 'instrument',
        color: '#ff633c',
        kits: ['app-kit', 'instrument-kit', 'model-kit', 'effect-kit', 'control-kit', 'spl-kit', 'audio-kit'],
      },
      state: { bpm: 108, blend: 42, resonator: 'Bell', verbMix: 34, steps: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 0] },
      voices: [
        {
          kind: 'factory',
          id: 'lead',
          name: 'Lead Blend',
          voiceA: 'Grand piano, model',
          voiceB: 'Bowed glass, sampled',
          blend: 42,
          resonator: 'Bell',
        },
      ],
      fx: [{ kind: 'lab', id: 'space', lab: 'VERBLAB', mix: 34, params: { decay: 62, size: 58, damp: 35 } }],
      layout: {
        kind: 'col',
        items: [
          { kind: 'view_transport', title: 'Transport', bpm: 108 },
          {
            kind: 'row',
            items: [
              { kind: 'view_factory', title: 'Dual Voice Blender', voiceId: 'lead' },
              { kind: 'view_lab', title: 'Reverb Lab', lab: 'VERBLAB' },
            ],
          },
          {
            kind: 'card',
            title: 'Performance',
            body: {
              kind: 'col',
              items: [
                {
                  kind: 'grid',
                  cols: 2,
                  items: [
                    { kind: 'slider', key: 'blend', label: 'A / B Blend', min: 0, max: 100, step: 1, value: 42 },
                    { kind: 'slider', key: 'verbMix', label: 'Space Mix', min: 0, max: 100, step: 1, value: 34 },
                  ],
                },
                { kind: 'steps', key: 'steps', label: 'Phrase Steps', count: 16, value: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 0] },
                { kind: 'keyboard', key: 'notes', label: 'Audition Keys', low: 48, octaves: 2 },
              ],
            },
          },
          { kind: 'view_export', title: 'Export', formats: ['wav', 'midi', 'spl', 'app'] },
        ],
      },
      rules: [{ on: 'beat', every: 1, action: { do: 'note', voiceId: 'lead', midi: 60, vel: 96 } }],
      keys: [{ key: 'space', action: { do: 'play', bpm: 108 } }],
    },
  },
  {
    id: 'modular-rack-synth',
    name: 'Modular Rack Synth',
    about: 'Patchable VCO, SVF, LFO, and delay rack with XY filter control and live oscilloscope.',
    color: '#00a37a',
    tags: ['studio-kit', 'effect-kit', 'analysis-kit'],
    blueprint: {
      kind: 'app',
      meta: {
        id: 'modular-rack-synth',
        title: 'Modular Rack Synth',
        about: 'Patchable modular synth rack with XY filter sweep and delay lab.',
        shell: 'instrument',
        color: '#00a37a',
        kits: ['app-kit', 'studio-kit', 'effect-kit', 'analysis-kit', 'control-kit', 'spl-kit', 'audio-kit'],
      },
      state: { bpm: 124, cutoff: 64, res: 38, drive: 22, delayMix: 28 },
      voices: [
        { kind: 'rack', id: 'rack', name: 'West Coast Skiff', modules: ['VCO', 'FOLD', 'SVF', 'LFO', 'VCA'], cables: ['VCO>FOLD', 'FOLD>SVF', 'LFO>SVF', 'SVF>VCA'] },
      ],
      fx: [
        { kind: 'lab', id: 'filt', lab: 'FILTERLAB', mix: 100, params: { cutoff: 64, res: 38 } },
        { kind: 'lab', id: 'echo', lab: 'DELAYLAB', mix: 28, params: { time: 45, feedback: 42 } },
      ],
      layout: {
        kind: 'col',
        items: [
          { kind: 'view_transport', title: 'Clock', bpm: 124 },
          {
            kind: 'row',
            items: [
              { kind: 'view_rack', title: 'Patch Bay', voiceId: 'rack' },
              { kind: 'view_scope', title: 'Live Scope', mode: 'wave' },
            ],
          },
          {
            kind: 'row',
            items: [
              { kind: 'xy', x: 'cutoff', y: 'res', label: 'Filter XY' },
              { kind: 'view_lab', title: 'Delay Lab', lab: 'DELAYLAB' },
            ],
          },
          { kind: 'keyboard', key: 'notes', label: 'Play Rack', low: 36, octaves: 2 },
        ],
      },
      rules: [{ on: 'change', key: 'cutoff', action: { do: 'cmd', cmd: 'track.cutoff', args: { value: 64 } } }],
      keys: [],
    },
  },
  {
    id: 'score-harmony-coach',
    name: 'Score & Harmony Coach',
    about: 'Pair SMuFL engraved notation with the circle of fifths and chord progression builder.',
    color: '#7c5cff',
    tags: ['notation-kit', 'composition-kit', 'music-kit'],
    blueprint: {
      kind: 'app',
      meta: {
        id: 'score-harmony-coach',
        title: 'Score & Harmony Coach',
        about: 'Interactive theory studio pairing SMuFL scores, fifths, and chords.',
        shell: 'instrument',
        color: '#7c5cff',
        kits: ['app-kit', 'notation-kit', 'composition-kit', 'music-kit', 'control-kit', 'spl-kit'],
      },
      state: { bpm: 92, key: 'C', prog: 'I - vi - IV - V', clef: 'treble' },
      voices: [
        { kind: 'synth', id: 'piano', name: 'Study Piano', preset: 'Grand piano, model', cutoff: 82, res: 12, drive: 8 },
      ],
      fx: [{ kind: 'lab', id: 'hall', lab: 'VERBLAB', mix: 22, params: { decay: 44, size: 52 } }],
      layout: {
        kind: 'col',
        items: [
          { kind: 'view_transport', title: 'Study Tempo', bpm: 92 },
          { kind: 'view_score', title: 'SMuFL Score', clef: 'treble', bars: 4 },
          {
            kind: 'row',
            items: [
              { kind: 'view_fifths', title: 'Circle of Fifths', key: 'C' },
              { kind: 'view_chords', title: 'Progression', prog: 'I - vi - IV - V' },
            ],
          },
          { kind: 'choice', key: 'clef', label: 'Clef', options: ['treble', 'bass', 'grand'], value: 'treble' },
          { kind: 'keyboard', key: 'notes', label: 'Answer Keys', low: 48, octaves: 2 },
        ],
      },
      rules: [{ on: 'beat', every: 4, action: { do: 'chord', voiceId: 'piano', notes: [60, 64, 67], vel: 88 } }],
      keys: [],
    },
  },
  {
    id: 'foley-physics-stage',
    name: 'Foley Physics Stage',
    about: 'Drop physical mallets onto resonant bars and plates inside an acoustic room.',
    color: '#d97706',
    tags: ['physics-kit', 'model-kit', 'room-kit'],
    blueprint: {
      kind: 'app',
      meta: {
        id: 'foley-physics-stage',
        title: 'Foley Physics Stage',
        about: 'Collision-driven acoustic foley stage powered by PhysicsKit and ModelKit.',
        shell: 'instrument',
        color: '#d97706',
        kits: ['app-kit', 'physics-kit', 'model-kit', 'room-kit', 'effect-kit', 'spl-kit', 'audio-kit'],
      },
      state: { bpm: 96, gravity: 65, ring: 58, touch: 50 },
      voices: [
        { kind: 'model', id: 'prop', name: 'Wooden Bar', exciter: 'mallet', body: 'bar', radiator: 'air', touch: 50, ring: 58 },
      ],
      fx: [{ kind: 'lab', id: 'room', lab: 'VERBLAB', mix: 38, params: { decay: 48, size: 64 } }],
      layout: {
        kind: 'col',
        items: [
          {
            kind: 'row',
            items: [
              { kind: 'view_physics', title: 'Collision Stage', scene: 'drop' },
              { kind: 'view_model', title: 'Prop Material', voiceId: 'prop' },
            ],
          },
          {
            kind: 'grid',
            cols: 2,
            items: [
              { kind: 'slider', key: 'gravity', label: 'Gravity', min: 10, max: 100, step: 1, value: 65 },
              { kind: 'slider', key: 'ring', label: 'Resonance', min: 0, max: 100, step: 1, value: 58 },
            ],
          },
          { kind: 'view_stage', title: 'Room Mic Placement' },
          { kind: 'button', label: 'Drop Prop', action: { do: 'note', voiceId: 'prop', midi: 62, vel: 112 } },
        ],
      },
      rules: [{ on: 'impact', source: 'prop', action: { do: 'note', voiceId: 'prop', midi: 62, vel: 105 } }],
      keys: [],
    },
  },
  {
    id: 'beat-fx-workbench',
    name: 'Beat & FX Workbench',
    about: '16-step beat maker wired through BEATLAB, FUZZLAB, and LIMITLAB with live scope.',
    color: '#e11d48',
    tags: ['effect-kit', 'sampling-kit', 'publish-kit'],
    blueprint: {
      kind: 'app',
      meta: {
        id: 'beat-fx-workbench',
        title: 'Beat & FX Workbench',
        about: 'Step sequencer and scientific mastering/effect rack in SPL.',
        shell: 'instrument',
        color: '#e11d48',
        kits: ['app-kit', 'effect-kit', 'sampling-kit', 'analysis-kit', 'publish-kit', 'control-kit', 'spl-kit'],
      },
      state: { bpm: 128, drive: 40, crush: 18, steps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0] },
      voices: [
        { kind: 'model', id: 'kick', name: 'Drum Head', exciter: 'mallet', body: 'drum', radiator: 'air', touch: 72, ring: 36 },
      ],
      fx: [
        { kind: 'lab', id: 'beat', lab: 'BEATLAB', mix: 55, params: { swing: 18, punch: 72 } },
        { kind: 'lab', id: 'fuzz', lab: 'FUZZLAB', mix: 32, params: { drive: 40, tone: 55 } },
        { kind: 'lab', id: 'lim', lab: 'LIMITLAB', mix: 100, params: { ceiling: 92, release: 35 } },
      ],
      layout: {
        kind: 'col',
        items: [
          { kind: 'view_transport', title: 'Beat Clock', bpm: 128 },
          { kind: 'steps', key: 'steps', label: '16-Step Pattern', count: 16, value: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0] },
          {
            kind: 'row',
            items: [
              { kind: 'view_lab', title: 'Beat Lab', lab: 'BEATLAB' },
              { kind: 'view_lab', title: 'Fuzz Lab', lab: 'FUZZLAB' },
              { kind: 'view_lab', title: 'Limit Lab', lab: 'LIMITLAB' },
            ],
          },
          { kind: 'view_sampler', title: 'One-Shot Capture', maxSeconds: 2 },
          { kind: 'view_export', title: 'Bounce', formats: ['wav', 'midi', 'spl'] },
        ],
      },
      rules: [{ on: 'beat', every: 0.25, action: { do: 'note', voiceId: 'kick', midi: 48, vel: 110 } }],
      keys: [],
    },
  },
  {
    id: 'blank-app',
    name: 'Blank App Canvas',
    about: 'Start clean and drag controls, instruments, labs, and SDK views onto your form.',
    color: '#2a7fff',
    tags: ['starter'],
    blueprint: {
      kind: 'app',
      meta: {
        id: 'my-spl-app',
        title: 'My SPL App',
        about: 'Built visually in Stellate App Builder with SPL and the SDK.',
        shell: 'instrument',
        color: '#2a7fff',
        kits: ['app-kit', 'control-kit', 'spl-kit', 'audio-kit'],
      },
      state: { bpm: 110, amount: 50 },
      voices: [
        { kind: 'synth', id: 'main', name: 'Main Voice', preset: 'Tine piano, FM', cutoff: 72, res: 24, drive: 12 },
      ],
      fx: [],
      layout: {
        kind: 'col',
        items: [
          { kind: 'text', value: 'Drag controls, instruments, or Effect Labs here to build your app.' },
          { kind: 'slider', key: 'amount', label: 'Amount', min: 0, max: 100, step: 1, value: 50 },
          { kind: 'button', label: 'Play Note', action: { do: 'note', voiceId: 'main', midi: 60, vel: 96 } },
        ],
      },
      rules: [],
      keys: [],
    },
  },
  {
    id: 'orbital-choir-cathedral',
    name: 'Orbital Choir Cathedral',
    about: '3-tab cathedral blending sung soprano, bowed glass, and a physical plate through four Effect Labs.',
    color: '#7c5cff',
    tags: ['instrument-kit', 'notation-kit', 'physics-kit', 'effect-kit'],
    blueprint: {
      kind: 'app',
      meta: {
        id: 'orbital-choir-cathedral',
        title: 'Orbital Choir Cathedral',
        about: 'Sung soprano, bowed glass, and resonant plate suspended in a four-lab cathedral.',
        shell: 'instrument',
        color: '#7c5cff',
        kits: ['app-kit', 'instrument-kit', 'model-kit', 'notation-kit', 'physics-kit', 'effect-kit', 'room-kit', 'spl-kit', 'audio-kit'],
      },
      state: { bpm: 74, blend: 62, shimmer: 48, plateRing: 88, prog: 'i - VI - III - VII', key: 'A', lyrics: 'lux aeterna' },
      voices: [
        { kind: 'factory', id: 'choir', name: 'Glass Choir', voiceA: 'Soprano, sung', voiceB: 'Bowed glass, sampled', blend: 62, resonator: 'Bell' },
        { kind: 'model', id: 'plate', name: 'Cathedral Plate', exciter: 'bow', body: 'plate.free', radiator: 'room', touch: 44, ring: 88 },
        { kind: 'rack', id: 'drone', name: 'Sub Halo', modules: ['VCO', 'CHORUS', 'SVF', 'VCA'], cables: ['VCO>CHORUS', 'CHORUS>SVF', 'SVF>VCA'] },
      ],
      fx: [
        { kind: 'lab', id: 'verb', lab: 'VERBLAB', mix: 48, params: { decay: 88, size: 94, damp: 22 } },
        { kind: 'lab', id: 'pitch', lab: 'PITCHLAB', mix: 26, params: { shift: 12 } },
        { kind: 'lab', id: 'echo', lab: 'DELAYLAB', mix: 32, params: { time: 68, feedback: 52 } },
        { kind: 'lab', id: 'mod', lab: 'MODLAB', mix: 22, params: { rate: 18, depth: 36 } },
      ],
      layout: {
        kind: 'tabs',
        tabs: [
          {
            label: 'Stage',
            body: {
              kind: 'col',
              items: [
                { kind: 'view_transport', title: 'Cathedral Clock', bpm: 74 },
                {
                  kind: 'row',
                  items: [
                    { kind: 'view_physics', title: 'Orbital Pendulum', scene: 'orbit' },
                    { kind: 'view_stage', title: 'Cathedral Mics' },
                  ],
                },
                {
                  kind: 'row',
                  items: [
                    { kind: 'view_factory', title: 'Glass Choir', voiceId: 'choir' },
                    { kind: 'view_scope', title: 'Halo Scope', mode: 'spectrum' },
                  ],
                },
              ],
            },
          },
          {
            label: 'Choir',
            body: {
              kind: 'col',
              items: [
                { kind: 'view_score', title: 'Cantus Firmus', clef: 'treble', bars: 8 },
                {
                  kind: 'row',
                  items: [
                    { kind: 'view_fifths', title: 'Modal Ring', key: 'A' },
                    { kind: 'view_chords', title: 'Progression', prog: 'i - VI - III - VII' },
                  ],
                },
                { kind: 'field', key: 'lyrics', label: 'Choir Lyrics', value: 'lux aeterna', placeholder: 'Latin syllables…' },
                { kind: 'keyboard', key: 'notes', label: 'Choir Manuals', low: 48, octaves: 2 },
              ],
            },
          },
          {
            label: 'Labs',
            body: {
              kind: 'col',
              items: [
                { kind: 'view_rack', title: 'Sub Halo Skiff', voiceId: 'drone' },
                {
                  kind: 'grid',
                  cols: 2,
                  items: [
                    { kind: 'view_lab', title: 'Verb Lab', lab: 'VERBLAB' },
                    { kind: 'view_lab', title: 'Pitch Lab', lab: 'PITCHLAB' },
                    { kind: 'view_lab', title: 'Delay Lab', lab: 'DELAYLAB' },
                    { kind: 'view_lab', title: 'Mod Lab', lab: 'MODLAB' },
                  ],
                },
                { kind: 'view_mixer', title: 'Choir Bus' },
                { kind: 'view_export', title: 'Bounce', formats: ['wav', 'midi', 'spl', 'app'] },
              ],
            },
          },
        ],
      },
      rules: [
        { on: 'beat', every: 4, action: { do: 'chord', voiceId: 'choir', notes: [57, 60, 64, 69], vel: 88 } },
        { on: 'impact', source: 'plate', action: { do: 'note', voiceId: 'plate', midi: 69, vel: 108 } },
        { on: 'change', key: 'blend', action: { do: 'set', key: 'shimmer', value: 68 } },
      ],
      keys: [
        { key: 'space', action: { do: 'play', bpm: 74 } },
        { key: 'c', action: { do: 'chord', voiceId: 'choir', notes: [57, 60, 64, 69], vel: 90 } },
      ],
    },
  },
  {
    id: 'euclidean-acid-machine',
    name: 'Euclidean Acid Machine',
    about: 'Combine an acid bass line, drums and four effects.',
    color: '#059669',
    tags: ['studio-kit', 'effect-kit', 'analysis-kit', 'model-kit'],
    blueprint: {
      kind: 'app',
      meta: {
        id: 'euclidean-acid-machine',
        title: 'Euclidean Acid Machine',
        about: 'Acid rack, drumhead, and sub bass through BEATLAB, FILTERLAB, FUZZLAB, and LIMITLAB.',
        shell: 'instrument',
        color: '#059669',
        kits: ['app-kit', 'studio-kit', 'model-kit', 'effect-kit', 'analysis-kit', 'room-kit', 'control-kit', 'spl-kit', 'audio-kit'],
      },
      state: { bpm: 138, cutoff: 58, res: 76, drive: 48, mode: 'Euclid 5/16', accent: true, steps: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0] },
      voices: [
        { kind: 'rack', id: 'acid', name: 'Acid Skiff', modules: ['VCO', 'LADDER', 'FOLD', 'ENV', 'VCA'], cables: ['VCO>LADDER', 'LADDER>FOLD', 'ENV>LADDER', 'FOLD>VCA'] },
        { kind: 'model', id: 'kick', name: 'Punch Drum', exciter: 'mallet', body: 'drum', radiator: 'air', touch: 82, ring: 30 },
        { kind: 'synth', id: 'sub', name: 'FM Sub', preset: 'Slow FM drone', cutoff: 38, res: 18, drive: 24 },
      ],
      fx: [
        { kind: 'lab', id: 'beat', lab: 'BEATLAB', mix: 62, params: { swing: 16, punch: 78 } },
        { kind: 'lab', id: 'filt', lab: 'FILTERLAB', mix: 100, params: { cutoff: 58, res: 76 } },
        { kind: 'lab', id: 'fuzz', lab: 'FUZZLAB', mix: 44, params: { drive: 48, tone: 62 } },
        { kind: 'lab', id: 'lim', lab: 'LIMITLAB', mix: 100, params: { ceiling: 94, release: 28 } },
      ],
      layout: {
        kind: 'col',
        items: [
          { kind: 'view_transport', title: 'Acid Clock', bpm: 138 },
          {
            kind: 'row',
            items: [
              { kind: 'choice', key: 'mode', label: 'Pattern', options: ['Euclid 5/16', 'Euclid 7/16', 'Acid Slide'], value: 'Euclid 5/16' },
              { kind: 'toggle', key: 'accent', label: 'Accent Drive', value: true },
            ],
          },
          { kind: 'steps', key: 'steps', label: 'Euclidean Acid Grid', count: 16, value: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0] },
          {
            kind: 'row',
            items: [
              { kind: 'xy', x: 'cutoff', y: 'res', label: 'Squeltch XY' },
              { kind: 'view_scope', title: 'Acid Scope', mode: 'wave' },
            ],
          },
          {
            kind: 'grid',
            cols: 2,
            items: [
              { kind: 'view_lab', title: 'Beat Lab', lab: 'BEATLAB' },
              { kind: 'view_lab', title: 'Filter Lab', lab: 'FILTERLAB' },
              { kind: 'view_lab', title: 'Fuzz Lab', lab: 'FUZZLAB' },
              { kind: 'view_lab', title: 'Limit Lab', lab: 'LIMITLAB' },
            ],
          },
          { kind: 'view_mixer', title: 'Acid Mixer' },
        ],
      },
      rules: [
        { on: 'beat', every: 0.25, action: { do: 'note', voiceId: 'acid', midi: 45, vel: 108 } },
        { on: 'beat', every: 1, action: { do: 'note', voiceId: 'kick', midi: 36, vel: 118 } },
        { on: 'change', key: 'accent', action: { do: 'set', key: 'drive', value: 72 } },
      ],
      keys: [
        { key: 'space', action: { do: 'play', bpm: 138 } },
        { key: 'a', action: { do: 'note', voiceId: 'acid', midi: 45, vel: 116 } },
        { key: 'k', action: { do: 'note', voiceId: 'kick', midi: 36, vel: 120 } },
      ],
    },
  },
  {
    id: 'glass-physics-poly-opera',
    name: 'Glass Physics Poly-Opera',
    about: 'Collision-driven acoustic opera combining physics impacts, live sampler capture, SMuFL score, and looper.',
    color: '#e11d48',
    tags: ['physics-kit', 'sampling-kit', 'notation-kit', 'effect-kit'],
    blueprint: {
      kind: 'app',
      meta: {
        id: 'glass-physics-poly-opera',
        title: 'Glass Physics Poly-Opera',
        about: 'Drop glass props into a resonant theater scored by cascading physics impacts and loops.',
        shell: 'instrument',
        color: '#e11d48',
        kits: ['app-kit', 'physics-kit', 'sampling-kit', 'notation-kit', 'instrument-kit', 'model-kit', 'effect-kit', 'publish-kit', 'spl-kit', 'audio-kit'],
      },
      state: { bpm: 98, gravity: 72, loopMix: 54, libretto: 'o glass heart' },
      voices: [
        { kind: 'factory', id: 'aria', name: 'Glass Aria', voiceA: 'Bowed glass, sampled', voiceB: 'Harp, model', blend: 50, resonator: 'Bell' },
        { kind: 'model', id: 'chime', name: 'Marimba Bar', exciter: 'mallet', body: 'bar', radiator: 'body', touch: 66, ring: 74 },
      ],
      fx: [
        { kind: 'lab', id: 'loop', lab: 'LOOPLAB', mix: 54, params: { length: 4, feedback: 70 } },
        { kind: 'lab', id: 'freq', lab: 'FREQLAB', mix: 80, params: { tilt: 58 } },
        { kind: 'lab', id: 'echo', lab: 'DELAYLAB', mix: 36, params: { time: 52, feedback: 46 } },
        { kind: 'lab', id: 'hall', lab: 'VERBLAB', mix: 42, params: { decay: 66, size: 78 } },
      ],
      layout: {
        kind: 'tabs',
        tabs: [
          {
            label: 'Theater',
            body: {
              kind: 'col',
              items: [
                {
                  kind: 'row',
                  items: [
                    { kind: 'view_physics', title: 'Drop Stage', scene: 'pendulum' },
                    { kind: 'view_sampler', title: 'Voice Capture', maxSeconds: 4 },
                  ],
                },
                {
                  kind: 'grid',
                  cols: 2,
                  items: [
                    { kind: 'slider', key: 'gravity', label: 'Gravity', min: 10, max: 100, step: 1, value: 72 },
                    { kind: 'slider', key: 'loopMix', label: 'Loop Feedback', min: 0, max: 100, step: 1, value: 54 },
                  ],
                },
                { kind: 'field', key: 'libretto', label: 'Libretto', value: 'o glass heart', placeholder: 'Enter sung words…' },
                { kind: 'button', label: 'Trigger Glass Drop', action: { do: 'chord', voiceId: 'aria', notes: [60, 67, 72, 76], vel: 112 } },
              ],
            },
          },
          {
            label: 'Score & Mix',
            body: {
              kind: 'col',
              items: [
                { kind: 'view_score', title: 'Opera Score', clef: 'grand', bars: 6 },
                {
                  kind: 'row',
                  items: [
                    { kind: 'view_lab', title: 'Loop Lab', lab: 'LOOPLAB' },
                    { kind: 'view_lab', title: 'Freq Lab', lab: 'FREQLAB' },
                  ],
                },
                { kind: 'view_mixer', title: 'Pit Orchestra' },
                { kind: 'view_export', title: 'Archive', formats: ['wav', 'midi', 'spl', 'app'] },
              ],
            },
          },
        ],
      },
      rules: [
        { on: 'impact', source: 'chime', action: { do: 'note', voiceId: 'chime', midi: 72, vel: 110 } },
        { on: 'impact', source: 'aria', action: { do: 'chord', voiceId: 'aria', notes: [64, 67, 71], vel: 94 } },
        { on: 'beat', every: 2, action: { do: 'note', voiceId: 'aria', midi: 60, vel: 88 } },
      ],
      keys: [
        { key: 'd', action: { do: 'note', voiceId: 'chime', midi: 74, vel: 114 } },
      ],
    },
  },
]);

/**
 * Fallback kit summaries when manifest.json is unreachable.
 * @returns {SdkKitSummary[]}
 */
function fallbackKits() {
  return [
    { id: 'app-kit', name: 'AppKit', layer: 3, about: 'Mount a standalone app with history, persistence and cleanup.', env: ['node', 'browser'], uses: ['studio-kit', 'command-kit', 'control-kit', 'publish-kit'], entry: './kits/app-kit/index.mjs', skill: './kits/app-kit/SKILL.md' },
    { id: 'spl-kit', name: 'SPLKit', layer: 1, about: 'Connect SPL to commands, studios, and the visual App Builder.', env: ['node', 'browser'], uses: ['command-kit', 'music-kit', 'audio-kit'], entry: './kits/spl-kit/index.mjs', skill: './kits/spl-kit/SKILL.md' },
    { id: 'instrument-kit', name: 'InstrumentKit', layer: 1, about: 'Read an SPL instrument, edit its controls and blend voices.', env: ['node', 'browser'], uses: ['spl-kit'], entry: './kits/instrument-kit/index.mjs', skill: './kits/instrument-kit/SKILL.md' },
    { id: 'model-kit', name: 'ModelKit', layer: 1, about: 'Assemble physical instruments from exciters, resonators and radiators.', env: ['node', 'browser', 'cpp'], uses: ['command-kit', 'audio-kit', 'spl-kit'], entry: './kits/model-kit/index.mjs', skill: './kits/model-kit/SKILL.md' },
    { id: 'effect-kit', name: 'EffectKit', layer: 1, about: 'Build an effects panel across the 10 scientific Labs.', env: ['node', 'browser', 'cpp'], uses: ['locale-kit', 'command-kit', 'audio-kit', 'spl-kit'], entry: './kits/effect-kit/index.mjs', skill: './kits/effect-kit/SKILL.md' },
    { id: 'control-kit', name: 'ControlKit', layer: 2, about: 'Bind accessible knobs, sliders and plain controls to commands.', env: ['browser', 'node'], uses: ['locale-kit', 'command-kit', 'atlas-kit'], entry: './kits/control-kit/index.mjs', skill: './kits/control-kit/SKILL.md' },
  ];
}

/**
 * Load the full SDK palette from `kits/manifest.json` with built-in component and template catalogs.
 * @returns {Promise<SdkPalette>}
 */
export async function loadSdkPalette() {
  const raw = await optionalAsset(MANIFEST_URL, readJson, null);
  /** @type {SdkKitSummary[]} */
  let kits = [];
  if (raw !== null && isRecord(raw)) {
    const manifestFields = readFields(raw, 'manifest', 'SDK manifest');
    const rawKits = manifestFields.get('kits');
    if (Array.isArray(rawKits)) {
      kits = rawKits.flatMap((entry, i) => {
        if (!isRecord(entry)) return [];
        const f = readFields(entry, `manifest.kits[${i}]`, `Kit ${i}`);
        const id = f.get('id');
        if (typeof id !== 'string' || !id) return [];
        const usesRaw = f.get('uses');
        const envRaw = f.get('env');
        return [{
          id,
          name: typeof f.get('name') === 'string' ? String(f.get('name')) : id,
          layer: typeof f.get('layer') === 'number' ? Number(f.get('layer')) : 0,
          about: typeof f.get('about') === 'string' ? String(f.get('about')) : '',
          env: Array.isArray(envRaw) ? envRaw.map(String) : ['node', 'browser'],
          uses: Array.isArray(usesRaw) ? usesRaw.map(String) : [],
          entry: typeof f.get('entry') === 'string' ? String(f.get('entry')) : `./kits/${id}/index.mjs`,
          skill: typeof f.get('skill') === 'string' ? String(f.get('skill')) : `./kits/${id}/SKILL.md`,
        }];
      });
    }
  }
  if (!kits.length) kits = fallbackKits();
  return {
    kits,
    components: SDK_COMPONENTS,
    labs: EFFECT_LAB_IDS,
    templates: APP_TEMPLATES,
  };
}

/** @param {unknown} value @returns {value is Json} */
function isJson(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJson);
  if (typeof value === 'object' && value !== null) return Object.values(value).every(isJson);
  return false;
}

/** @param {unknown} raw @returns {Record<string, Json>} */
function cloneJsonRecord(raw) {
  /** @type {Record<string, Json>} */
  const out = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (k === '__proto__') continue;
    if (isJson(v)) out[k] = structuredClone(v);
  }
  return out;
}

/** @param {unknown} value @returns {Record<string, number>} */
function cloneNumRecord(value) {
  /** @type {Record<string, number>} */
  const out = {};
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return out;
  for (const [k, v] of Object.entries(value)) {
    if (k !== '__proto__' && typeof v === 'number' && Number.isFinite(v)) out[k] = v;
  }
  return out;
}

/** @param {unknown} raw @returns {string[]} */
function toStringArray(raw) {
  return Array.isArray(raw) ? raw.filter(item => typeof item === 'string').map(String) : [];
}

/** @param {unknown} raw @returns {number[]} */
function toNumberArray(raw) {
  return Array.isArray(raw) ? raw.filter(item => typeof item === 'number' && Number.isFinite(item)).map(Number) : [];
}

/**
 * Normalize an action payload.
 * @param {unknown} raw
 * @returns {AppAction}
 */
function normalizeAction(raw) {
  const f = readOptionalFields(raw, 'action', 'Action');
  const doKind = typeof f.get('do') === 'string' ? String(f.get('do')) : 'play';
  const bpm = f.get('bpm');
  const voiceId = f.get('voiceId');
  const midi = f.get('midi');
  const vel = f.get('vel');
  const notes = f.get('notes');
  const key = f.get('key');
  const value = f.get('value');
  const cmd = f.get('cmd');
  const args = f.get('args');
  const format = f.get('format');
  const room = f.get('room');
  return {
    do: doKind,
    ...(typeof bpm === 'number' && Number.isFinite(bpm) ? { bpm } : {}),
    ...(typeof voiceId === 'string' ? { voiceId } : {}),
    ...(typeof midi === 'number' && Number.isFinite(midi) ? { midi } : {}),
    ...(typeof vel === 'number' && Number.isFinite(vel) ? { vel } : {}),
    ...(Array.isArray(notes) ? { notes: toNumberArray(notes) } : {}),
    ...(typeof key === 'string' ? { key } : {}),
    ...(value !== undefined && isJson(value) ? { value: structuredClone(value) } : {}),
    ...(typeof cmd === 'string' ? { cmd } : {}),
    ...(isRecord(args) ? { args: cloneJsonRecord(args) } : {}),
    ...(typeof format === 'string' ? { format } : {}),
    ...(typeof room === 'string' ? { room } : {}),
  };
}

/**
 * Normalize a single voice node.
 * @param {unknown} raw
 * @param {number} index
 * @returns {AppVoice}
 */
function normalizeVoice(raw, index) {
  const f = readOptionalFields(raw, `voices[${index}]`, 'Voice');
  const kind = typeof f.get('kind') === 'string' ? String(f.get('kind')) : 'synth';
  const id = typeof f.get('id') === 'string' && String(f.get('id')).trim() ? String(f.get('id')).trim() : `voice_${index + 1}`;
  const name = typeof f.get('name') === 'string' && String(f.get('name')).trim() ? String(f.get('name')).trim() : `Voice ${index + 1}`;
  if (kind === 'factory') {
    return {
      kind: 'factory',
      id,
      name,
      voiceA: typeof f.get('voiceA') === 'string' ? String(f.get('voiceA')) : 'Grand piano, model',
      voiceB: typeof f.get('voiceB') === 'string' ? String(f.get('voiceB')) : 'None',
      blend: typeof f.get('blend') === 'number' && Number.isFinite(f.get('blend')) ? Number(f.get('blend')) : 40,
      resonator: typeof f.get('resonator') === 'string' ? String(f.get('resonator')) : 'Native',
    };
  }
  if (kind === 'model') {
    return {
      kind: 'model',
      id,
      name,
      exciter: typeof f.get('exciter') === 'string' ? String(f.get('exciter')) : 'mallet',
      body: typeof f.get('body') === 'string' ? String(f.get('body')) : 'bar',
      radiator: typeof f.get('radiator') === 'string' ? String(f.get('radiator')) : 'air',
      touch: typeof f.get('touch') === 'number' && Number.isFinite(f.get('touch')) ? Number(f.get('touch')) : 50,
      ring: typeof f.get('ring') === 'number' && Number.isFinite(f.get('ring')) ? Number(f.get('ring')) : 55,
    };
  }
  if (kind === 'rack') {
    return {
      kind: 'rack',
      id,
      name,
      modules: toStringArray(f.get('modules')),
      cables: toStringArray(f.get('cables')),
    };
  }
  return {
    kind: 'synth',
    id,
    name,
    preset: typeof f.get('preset') === 'string' ? String(f.get('preset')) : 'Tine piano, FM',
    cutoff: typeof f.get('cutoff') === 'number' && Number.isFinite(f.get('cutoff')) ? Number(f.get('cutoff')) : 72,
    res: typeof f.get('res') === 'number' && Number.isFinite(f.get('res')) ? Number(f.get('res')) : 24,
    drive: typeof f.get('drive') === 'number' && Number.isFinite(f.get('drive')) ? Number(f.get('drive')) : 12,
  };
}

/**
 * Normalize a single Effect Lab node.
 * @param {unknown} raw
 * @param {number} index
 * @returns {AppFxNode}
 */
function normalizeFx(raw, index) {
  const f = readOptionalFields(raw, `fx[${index}]`, 'FX node');
  const id = typeof f.get('id') === 'string' && String(f.get('id')).trim() ? String(f.get('id')).trim() : `fx_${index + 1}`;
  const lab = typeof f.get('lab') === 'string' && String(f.get('lab')).trim() ? String(f.get('lab')).trim().toUpperCase() : 'VERBLAB';
  const mix = typeof f.get('mix') === 'number' && Number.isFinite(f.get('mix')) ? Number(f.get('mix')) : 35;
  return {
    kind: 'lab',
    id,
    lab,
    mix,
    params: cloneNumRecord(f.get('params')),
  };
}

/**
 * Normalize a recursive layout node.
 * @param {unknown} raw
 * @returns {AppLayoutNode}
 */
function normalizeLayout(raw) {
  if (!isRecord(raw)) return { kind: 'col', items: [] };
  const f = readFields(raw, 'layout', 'Layout node');
  const kind = typeof f.get('kind') === 'string' && String(f.get('kind')).trim() ? String(f.get('kind')).trim() : 'col';
  const id = f.get('id');
  const key = f.get('key');
  const label = f.get('label');
  const title = f.get('title');
  const value = f.get('value');
  const placeholder = f.get('placeholder');
  const min = f.get('min');
  const max = f.get('max');
  const step = f.get('step');
  const count = f.get('count');
  const low = f.get('low');
  const octaves = f.get('octaves');
  const x = f.get('x');
  const y = f.get('y');
  const cols = f.get('cols');
  const options = f.get('options');
  const voiceId = f.get('voiceId');
  const lab = f.get('lab');
  const clef = f.get('clef');
  const bars = f.get('bars');
  const scene = f.get('scene');
  const mode = f.get('mode');
  const maxSeconds = f.get('maxSeconds');
  const prog = f.get('prog');
  const bpm = f.get('bpm');
  const formats = f.get('formats');
  const action = f.get('action');
  const body = f.get('body');
  const items = f.get('items');
  const tabsRaw = f.get('tabs');

  /** @type {AppTabItem[] | undefined} */
  let tabs;
  if (kind === 'tabs') {
    const src = Array.isArray(tabsRaw) ? tabsRaw : Array.isArray(items) ? items : [];
    tabs = src.map((entry, idx) => {
      if (!isRecord(entry)) return { label: `Tab ${idx + 1}`, body: { kind: 'col', items: [] } };
      const tf = readFields(entry, `tabs[${idx}]`, 'Tab item');
      return {
        label: typeof tf.get('label') === 'string' ? String(tf.get('label')) : `Tab ${idx + 1}`,
        body: normalizeLayout(tf.get('body')),
      };
    });
  }

  return {
    kind,
    ...(typeof id === 'string' ? { id } : {}),
    ...(typeof key === 'string' ? { key } : {}),
    ...(typeof label === 'string' ? { label } : {}),
    ...(typeof title === 'string' ? { title } : {}),
    ...(value !== undefined && isJson(value) ? { value: structuredClone(value) } : {}),
    ...(typeof placeholder === 'string' ? { placeholder } : {}),
    ...(typeof min === 'number' && Number.isFinite(min) ? { min } : {}),
    ...(typeof max === 'number' && Number.isFinite(max) ? { max } : {}),
    ...(typeof step === 'number' && Number.isFinite(step) ? { step } : {}),
    ...(typeof count === 'number' && Number.isFinite(count) ? { count } : {}),
    ...(typeof low === 'number' && Number.isFinite(low) ? { low } : {}),
    ...(typeof octaves === 'number' && Number.isFinite(octaves) ? { octaves } : {}),
    ...(typeof x === 'string' ? { x } : {}),
    ...(typeof y === 'string' ? { y } : {}),
    ...(typeof cols === 'number' && Number.isFinite(cols) ? { cols } : {}),
    ...(Array.isArray(options) ? { options: toStringArray(options) } : {}),
    ...(typeof voiceId === 'string' ? { voiceId } : {}),
    ...(typeof lab === 'string' ? { lab } : {}),
    ...(typeof clef === 'string' ? { clef } : {}),
    ...(typeof bars === 'number' && Number.isFinite(bars) ? { bars } : {}),
    ...(typeof scene === 'string' ? { scene } : {}),
    ...(typeof mode === 'string' ? { mode } : {}),
    ...(typeof maxSeconds === 'number' && Number.isFinite(maxSeconds) ? { maxSeconds } : {}),
    ...(typeof prog === 'string' ? { prog } : {}),
    ...(typeof bpm === 'number' && Number.isFinite(bpm) ? { bpm } : {}),
    ...(Array.isArray(formats) ? { formats: toStringArray(formats) } : {}),
    ...(isRecord(action) ? { action: normalizeAction(action) } : {}),
    ...(isRecord(body) ? { body: normalizeLayout(body) } : {}),
    ...(kind !== 'tabs' && Array.isArray(items) ? { items: items.map(normalizeLayout) } : {}),
    ...(tabs !== undefined ? { tabs } : {}),
  };
}

/**
 * Normalize a rule entry.
 * @param {unknown} raw
 * @returns {AppRule | null}
 */
function normalizeRule(raw) {
  if (!isRecord(raw)) return null;
  const f = readFields(raw, 'rule', 'Rule');
  const onRaw = f.get('on');
  /** @type {AppRule['on']} */
  const on = onRaw === 'beat' || onRaw === 'key' || onRaw === 'impact' ? onRaw : 'change';
  const key = f.get('key');
  const every = f.get('every');
  const source = f.get('source');
  return {
    on,
    ...(typeof key === 'string' ? { key } : {}),
    ...(typeof every === 'number' && Number.isFinite(every) ? { every } : {}),
    ...(typeof source === 'string' ? { source } : {}),
    action: normalizeAction(f.get('action')),
  };
}

/**
 * Normalize a raw blueprint object into a fresh `AppBlueprint`.
 * @param {AppBlueprint | Readonly<Record<string, Json>>} raw
 * @returns {AppBlueprint}
 */
export function normalizeBlueprint(raw) {
  const f = readFields(raw, 'blueprint', 'App blueprint');
  const metaF = readOptionalFields(f.get('meta'), 'blueprint.meta', 'App metadata');
  const shellRaw = metaF.get('shell');
  /** @type {AppBlueprintMeta['shell']} */
  const shell = shellRaw === 'daw' || shellRaw === 'minimal' ? shellRaw : 'instrument';
  const idRaw = typeof metaF.get('id') === 'string' ? String(metaF.get('id')).trim() : 'my-spl-app';
  const safeId = idRaw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'my-spl-app';
  const kitsRaw = metaF.get('kits');
  const kits = Array.isArray(kitsRaw) && kitsRaw.length ? toStringArray(kitsRaw) : ['app-kit', 'spl-kit', 'control-kit'];

  const voicesRaw = f.get('voices');
  const fxRaw = f.get('fx');
  const rulesRaw = f.get('rules');
  const keysRaw = f.get('keys');

  /** @type {AppKeyBinding[]} */
  const keys = Array.isArray(keysRaw)
    ? keysRaw.flatMap(entry => {
        if (!isRecord(entry)) return [];
        const kf = readFields(entry, 'keyBinding', 'Key binding');
        const k = kf.get('key');
        if (typeof k !== 'string' || !k) return [];
        return [{ key: k, action: normalizeAction(kf.get('action')) }];
      })
    : [];

  const fxChainItems = typeof fxRaw === 'object' && fxRaw !== null && !Array.isArray(fxRaw) && Reflect.get(fxRaw, 'kind') === 'fx_chain'
    ? Reflect.get(fxRaw, 'items')
    : null;
  const fxSource = Array.isArray(fxChainItems)
    ? fxChainItems
    : Array.isArray(fxRaw)
      ? fxRaw
      : [];

  return {
    kind: 'app',
    meta: {
      id: safeId,
      title: typeof metaF.get('title') === 'string' && String(metaF.get('title')).trim() ? String(metaF.get('title')) : 'Untitled App',
      about: typeof metaF.get('about') === 'string' ? String(metaF.get('about')) : 'Built with Stellate SPL App Builder.',
      shell,
      color: typeof metaF.get('color') === 'string' && /^#[0-9a-fA-F]{6}$/.test(String(metaF.get('color'))) ? String(metaF.get('color')) : '#2a7fff',
      kits,
    },
    state: cloneJsonRecord(f.get('state')),
    voices: Array.isArray(voicesRaw) ? voicesRaw.map(normalizeVoice) : [],
    fx: fxSource.map(normalizeFx),
    layout: normalizeLayout(f.get('layout')),
    rules: Array.isArray(rulesRaw) ? rulesRaw.map(normalizeRule).filter(r => r !== null) : [],
    keys,
  };
}

/**
 * Validate an `AppBlueprint` for structural errors, duplicate IDs, unknown labs, and broken voice refs.
 * @param {AppBlueprint} blueprint
 * @returns {BlueprintValidation}
 */
export function validateBlueprint(blueprint) {
  /** @type {BlueprintIssue[]} */
  const issues = [];
  if (!isRecord(blueprint) || blueprint.kind !== 'app') {
    issues.push({ severity: 'error', path: 'kind', message: 'Blueprint must be an object with kind "app".' });
    return { ok: false, errors: issues.map(i => i.message), warnings: [], issues };
  }
  const meta = blueprint.meta;
  if (!meta.id || !/^[a-z0-9][a-z0-9-]*$/.test(meta.id)) {
    issues.push({ severity: 'error', path: 'meta.id', message: 'meta.id must be lowercase kebab-case (letters, digits, hyphens).' });
  }
  if (!meta.title.trim()) {
    issues.push({ severity: 'error', path: 'meta.title', message: 'meta.title must not be empty.' });
  }
  if (!['instrument', 'daw', 'minimal'].includes(meta.shell)) {
    issues.push({ severity: 'error', path: 'meta.shell', message: `Unsupported shell "${meta.shell}".` });
  }
  if (!meta.kits.length) {
    issues.push({ severity: 'warn', path: 'meta.kits', message: 'meta.kits is empty; include at least "app-kit" and "spl-kit".' });
  }

  /** @type {Set<string>} */
  const voiceIds = new Set();
  blueprint.voices.forEach((v, i) => {
    if (voiceIds.has(v.id)) {
      issues.push({ severity: 'error', path: `voices[${i}].id`, message: `Duplicate voice id "${v.id}".` });
    }
    voiceIds.add(v.id);
    if (v.kind === 'factory' && (v.blend < 0 || v.blend > 100)) {
      issues.push({ severity: 'warn', path: `voices[${i}].blend`, message: `Voice "${v.id}" blend should stay between 0 and 100.` });
    }
  });

  const labSet = new Set(EFFECT_LAB_IDS.map(String));
  /** @type {Set<string>} */
  const fxIds = new Set();
  blueprint.fx.forEach((fx, i) => {
    if (fxIds.has(fx.id)) {
      issues.push({ severity: 'error', path: `fx[${i}].id`, message: `Duplicate effect id "${fx.id}".` });
    }
    fxIds.add(fx.id);
    if (!labSet.has(fx.lab)) {
      issues.push({ severity: 'error', path: `fx[${i}].lab`, message: `Unknown Effect Lab "${fx.lab}". Expected one of ${EFFECT_LAB_IDS.join(', ')}.` });
    }
  });

  /** @param {AppLayoutNode} node @param {string} path */
  const checkNode = (node, path) => {
    if (node.voiceId && !voiceIds.has(node.voiceId)) {
      issues.push({ severity: 'error', path: `${path}.voiceId`, message: `Unknown voiceId "${node.voiceId}".` });
    }
    if (node.kind === 'view_lab' && node.lab && !labSet.has(node.lab)) {
      issues.push({ severity: 'error', path: `${path}.lab`, message: `Unknown Effect Lab "${node.lab}".` });
    }
    if (node.action?.voiceId && !voiceIds.has(node.action.voiceId)) {
      issues.push({ severity: 'error', path: `${path}.action.voiceId`, message: `Action references unknown voiceId "${node.action.voiceId}".` });
    }
    if (node.body) checkNode(node.body, `${path}.body`);
    if (node.items) node.items.forEach((child, i) => checkNode(child, `${path}.items[${i}]`));
    if (node.tabs) node.tabs.forEach((tab, i) => checkNode(tab.body, `${path}.tabs[${i}].body`));
  };
  checkNode(blueprint.layout, 'layout');

  blueprint.rules.forEach((rule, i) => {
    if (rule.action.voiceId && !voiceIds.has(rule.action.voiceId)) {
      issues.push({ severity: 'error', path: `rules[${i}].action.voiceId`, message: `Rule references unknown voiceId "${rule.action.voiceId}".` });
    }
  });
  blueprint.keys.forEach(({ action }, i) => {
    if (action.voiceId && !voiceIds.has(action.voiceId)) {
      issues.push({ severity: 'error', path: `keys[${i}].action.voiceId`, message: `Key references unknown voiceId "${action.voiceId}".` });
    }
  });

  const errors = issues.filter(i => i.severity === 'error').map(i => i.message);
  const warnings = issues.filter(i => i.severity === 'warn').map(i => i.message);
  return { ok: errors.length === 0, errors, warnings, issues };
}

/** @param {string} s */
function splStr(s) {
  // Keep carriage returns intact through textarea newline normalization.
  return '"' + String(s).replaceAll('\\', '\\\\').replaceAll('"', '\\"')
    .replaceAll('\r', '\\r').replaceAll('\n', '\\n').replaceAll('\t', '\\t') + '"';
}

/**
 * Format any JSON value as an SPL literal.
 * @param {Json} val
 * @param {number} indent
 * @returns {string}
 */
function splVal(val, indent = 0) {
  if (val === null) return 'none';
  if (typeof val === 'string') return splStr(val);
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '0';
  if (Array.isArray(val)) {
    if (!val.length) return '[]';
    return '[' + val.map(v => splVal(v, indent)).join(', ') + ']';
  }
  const entries = Object.entries(val);
  if (!entries.length) return '{}';
  const parts = entries.flatMap(([k, v]) => {
    if (v === undefined) return [];
    const keyText = /^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : splStr(k);
    return [`${keyText}: ${splVal(v, indent)}`];
  });
  return '{' + parts.join(', ') + '}';
}

// Helpers have fixed signatures. Use literal maps for sparse fields and
// extensions so a trip through the editor neither adds nor drops properties.
/** @param {object} value @param {unknown} shape */
function sameFields(value, shape) {
  if (typeof shape !== 'object' || shape === null || Array.isArray(shape)) return false;
  const keys = Object.keys(value);
  return keys.length === Object.keys(shape).length && keys.every(k => Object.hasOwn(shape, k));
}

/** @param {AppAction} act @returns {string} */
function splAction(act) {
  if (!['play', 'stop', 'note', 'chord', 'set', 'toggle', 'cmd', 'export', 'open_daw'].includes(act.do)
      || !sameFields(act, callAppBuiltin('act_' + act.do, []))) return splVal(cloneJsonRecord(act));
  if (act.do === 'play') return `act_play(${act.bpm ?? 112})`;
  if (act.do === 'stop') return 'act_stop()';
  if (act.do === 'note') return `act_note(${splStr(act.voiceId ?? 'main')}, ${act.midi ?? 60}, ${act.vel ?? 96})`;
  if (act.do === 'chord') return `act_chord(${splStr(act.voiceId ?? 'main')}, ${splVal([...(act.notes ?? [60, 64, 67])])}, ${act.vel ?? 88})`;
  if (act.do === 'set') return `act_set(${splStr(act.key ?? 'amount')}, ${splVal(act.value === undefined ? 0 : act.value)})`;
  if (act.do === 'toggle') return `act_toggle(${splStr(act.key ?? 'active')})`;
  if (act.do === 'cmd') return `act_cmd(${splStr(act.cmd ?? 'song.play')}, ${splVal(act.args ?? {})})`;
  if (act.do === 'export') return `act_export(${splStr(act.format ?? 'wav')})`;
  if (act.do === 'open_daw') return `act_open_daw(${splStr(act.room ?? 'arrange')})`;
  return splVal(cloneJsonRecord(act));
}

/** @param {AppVoice} v @returns {string} */
function splVoice(v) {
  if (v.kind === 'factory') {
    return `factory_voice(${splStr(v.id)}, ${splStr(v.name)}, ${splStr(v.voiceA)}, ${splStr(v.voiceB)}, ${v.blend}, ${splStr(v.resonator)})`;
  }
  if (v.kind === 'model') {
    return `model_voice(${splStr(v.id)}, ${splStr(v.name)}, ${splStr(v.exciter)}, ${splStr(v.body)}, ${splStr(v.radiator)}, ${v.touch}, ${v.ring})`;
  }
  if (v.kind === 'rack') {
    return `rack_voice(${splStr(v.id)}, ${splStr(v.name)}, ${splVal([...v.modules])}, ${splVal([...v.cables])})`;
  }
  return `synth_voice(${splStr(v.id)}, ${splStr(v.name)}, ${splStr(v.preset)}, ${v.cutoff}, ${v.res}, ${v.drive})`;
}

/** @param {AppFxNode} fx @returns {string} */
function splFx(fx) {
  return `fx_lab(${splStr(fx.id)}, ${splStr(fx.lab)}, ${fx.mix}, ${splVal(fx.params)})`;
}

/** @param {AppRule} r @returns {string} */
function splRule(r) {
  if (!sameFields(r, callAppBuiltin('on_' + r.on, []))) return splVal(cloneJsonRecord(r));
  if (r.on === 'beat') return `on_beat(${r.every ?? 1}, ${splAction(r.action)})`;
  if (r.on === 'key') return `on_key(${splStr(r.key ?? 'space')}, ${splAction(r.action)})`;
  if (r.on === 'impact') return `on_impact(${splStr(r.source ?? 'prop')}, ${splAction(r.action)})`;
  return `on_change(${splStr(r.key ?? 'amount')}, ${splAction(r.action)})`;
}

/** @param {AppLayoutNode} node @param {number} depth @returns {string} */
function splNode(node, depth) {
  const sample = SDK_COMPONENTS.find(c => c.defaultNode.kind === node.kind)?.defaultNode;
  if (!sample || !sameFields(node, sample)
      || (node.kind !== 'choice' && node.kind !== 'picker' && typeof sample.value !== typeof node.value)
      || (node.kind === 'steps' && !Array.isArray(node.value))) return splVal(cloneJsonRecord(node));
  const pad = '  '.repeat(depth);
  const childPad = '  '.repeat(depth + 1);
  if (node.kind === 'row' || node.kind === 'col') {
    const items = node.items ?? [];
    if (!items.length) return `${node.kind}([])`;
    return `${node.kind}([\n${items.map(c => childPad + splNode(c, depth + 1)).join(',\n')}\n${pad}])`;
  }
  if (node.kind === 'grid') {
    const items = node.items ?? [];
    if (!items.length) return `grid_view(${node.cols ?? 2}, [])`;
    return `grid_view(${node.cols ?? 2}, [\n${items.map(c => childPad + splNode(c, depth + 1)).join(',\n')}\n${pad}])`;
  }
  if (node.kind === 'card') {
    const body = node.body ?? { kind: 'col', items: [] };
    return `card(${splStr(node.title ?? 'Section')}, ${splNode(body, depth)})`;
  }
  if (node.kind === 'tabs') {
    const tabs = node.tabs ?? [];
    if (!tabs.length) return 'tabs_view([])';
    const body = tabs.map(t => `${childPad}tab_item(${splStr(t.label)}, ${splNode(t.body, depth + 1)})`).join(',\n');
    return `tabs_view([\n${body}\n${pad}])`;
  }
  if (node.kind === 'slider') {
    return `ui_slider(${splStr(node.key ?? 'amount')}, ${splStr(node.label ?? 'Amount')}, ${node.min ?? 0}, ${node.max ?? 100}, ${node.step ?? 1}, ${typeof node.value === 'number' ? node.value : 50})`;
  }
  if (node.kind === 'choice') {
    return `ui_choice(${splStr(node.key ?? 'mode')}, ${splStr(node.label ?? 'Mode')}, ${splVal([...(node.options ?? [])])}, ${splVal(node.value === undefined ? node.options?.[0] ?? '' : node.value)})`;
  }
  if (node.kind === 'picker') {
    return `ui_picker(${splStr(node.key ?? 'pick')}, ${splStr(node.label ?? 'Choice')}, ${splVal([...(node.options ?? [])])}, ${splVal(node.value === undefined ? node.options?.[0] ?? '' : node.value)})`;
  }
  if (node.kind === 'toggle') {
    return `ui_toggle(${splStr(node.key ?? 'active')}, ${splStr(node.label ?? 'Active')}, ${node.value === true ? 'true' : 'false'})`;
  }
  if (node.kind === 'field') {
    return `ui_field(${splStr(node.key ?? 'text')}, ${splStr(node.label ?? 'Text')}, ${splStr(String(node.value ?? ''))}, ${splStr(node.placeholder ?? '')})`;
  }
  if (node.kind === 'steps') {
    return `ui_steps(${splStr(node.key ?? 'steps')}, ${splStr(node.label ?? 'Steps')}, ${node.count ?? 16}, ${splVal(Array.isArray(node.value) ? node.value : [])})`;
  }
  if (node.kind === 'keyboard') {
    return `ui_keyboard(${splStr(node.key ?? 'notes')}, ${splStr(node.label ?? 'Keys')}, ${node.low ?? 48}, ${node.octaves ?? 2})`;
  }
  if (node.kind === 'xy') {
    return `ui_xy(${splStr(node.x ?? 'cutoff')}, ${splStr(node.y ?? 'res')}, ${splStr(node.label ?? 'XY Pad')})`;
  }
  if (node.kind === 'button') {
    return `ui_button(${splStr(node.label ?? 'Action')}, ${splAction(node.action ?? { do: 'play', bpm: 112 })})`;
  }
  if (node.kind === 'text') {
    return `ui_text(${splStr(String(node.value ?? node.label ?? ''))})`;
  }
  if (node.kind === 'view_factory') return `view_factory(${splStr(node.title ?? 'Instrument Factory')}, ${splStr(node.voiceId ?? 'lead')})`;
  if (node.kind === 'view_model') return `view_model(${splStr(node.title ?? 'Physical Model')}, ${splStr(node.voiceId ?? 'body')})`;
  if (node.kind === 'view_rack') return `view_rack(${splStr(node.title ?? 'Modular Rack')}, ${splStr(node.voiceId ?? 'rack')})`;
  if (node.kind === 'view_lab') return `view_lab(${splStr(node.title ?? 'Effect Lab')}, ${splStr(node.lab ?? 'VERBLAB')})`;
  if (node.kind === 'view_score') return `view_score(${splStr(node.title ?? 'Score')}, ${splStr(node.clef ?? 'treble')}, ${node.bars ?? 4})`;
  if (node.kind === 'view_physics') return `view_physics(${splStr(node.title ?? 'Physics Stage')}, ${splStr(node.scene ?? 'drop')})`;
  if (node.kind === 'view_scope') return `view_scope(${splStr(node.title ?? 'Scope')}, ${splStr(node.mode ?? 'wave')})`;
  if (node.kind === 'view_sampler') return `view_sampler(${splStr(node.title ?? 'Sampler')}, ${node.maxSeconds ?? 4})`;
  if (node.kind === 'view_fifths') return `view_fifths(${splStr(node.title ?? 'Circle of Fifths')}, ${splStr(node.key ?? 'C')})`;
  if (node.kind === 'view_chords') return `view_chords(${splStr(node.title ?? 'Progression')}, ${splStr(node.prog ?? 'I - vi - IV - V')})`;
  if (node.kind === 'view_mixer') return `view_mixer(${splStr(node.title ?? 'Mixer')})`;
  if (node.kind === 'view_stage') return `view_stage(${splStr(node.title ?? 'Acoustic Stage')})`;
  if (node.kind === 'view_transport') return `view_transport(${splStr(node.title ?? 'Transport')}, ${node.bpm ?? 112})`;
  if (node.kind === 'view_export') return `view_export(${splStr(node.title ?? 'Export')}, ${splVal([...(node.formats ?? ['wav', 'midi', 'spl'])])})`;
  return splVal(cloneJsonRecord(node));
}

/**
 * Serialize an `AppBlueprint` into clean, readable `use "app"` SPL source code.
 * @param {AppBlueprint} blueprint
 * @returns {string}
 */
export function blueprintToSpl(blueprint) {
  const bp = normalizeBlueprint(blueprint);
  const m = bp.meta;
  const lines = [
    `# @title ${m.title.replace(/[\r\n\u2028\u2029]+/g, " ")}`,
    `# @about ${m.about.replace(/[\r\n\u2028\u2029]+/g, " ")}`,
    `# @surface app`,
    `use "app"`,
    'def build_app()',
    '',
    `let meta = app_meta(${splStr(m.id)}, ${splStr(m.title)}, ${splStr(m.about)}, ${splStr(m.shell)}, ${splStr(m.color)}, ${splVal([...m.kits])})`,
    '',
    `let state = ${splVal(bp.state)}`,
    '',
    bp.voices.length
      ? `let voices = [\n${bp.voices.map(v => '  ' + splVoice(v)).join(',\n')}\n]`
      : 'let voices = []',
    '',
    bp.fx.length
      ? `let fx = [\n${bp.fx.map(fx => '  ' + splFx(fx)).join(',\n')}\n]`
      : 'let fx = []',
    '',
    `let layout = ${splNode(bp.layout, 0)}`,
    '',
    bp.rules.length
      ? `let rules = [\n${bp.rules.map(r => '  ' + splRule(r)).join(',\n')}\n]`
      : 'let rules = []',
    '',
    bp.keys.length
      ? `let keys = [\n${bp.keys.map(k => `  on_key(${splStr(k.key)}, ${splAction(k.action)})`).join(',\n')}\n]`
      : 'let keys = []',
    '',
    'return app_def(meta, state, voices, fx, layout, rules, keys)',
    'end',
    'let app = build_app()',
    '',
  ];
  return lines.join('\n');
}

// ---- Pure-JS recursive-descent parser for `use "app"` SPL scripts

/** @param {string} name @param {readonly Json[]} args @returns {Json} */
function callAppBuiltin(name, args) {
  /** @param {number} i */
  const a = i => args[i];
  /** @param {number} i @param {string} fallback */
  const s = (i, fallback) => (typeof args[i] === 'string' ? String(args[i]) : fallback);
  /** @param {number} i @param {number} fallback */
  const n = (i, fallback) => (typeof args[i] === 'number' && Number.isFinite(args[i]) ? Number(args[i]) : fallback);
  /** @param {number} i @returns {Json[]} */
  const arr = i => {
    const v = args[i];
    return Array.isArray(v) ? v.filter(isJson) : [];
  };
  /** @param {number} i @returns {Record<string, Json>} */
  const rec = i => (isRecord(args[i]) ? cloneJsonRecord(args[i]) : {});

  switch (name) {
    case 'app_meta':
      return { id: s(0, 'my-spl-app'), title: s(1, 'Untitled App'), about: s(2, ''), shell: s(3, 'instrument'), color: s(4, '#2a7fff'), kits: arr(5) };
    case 'app_def': {
      const fxArg = a(3);
      const fxVal = Array.isArray(fxArg)
        ? fxArg.filter(isJson)
        : (typeof fxArg === 'object' && fxArg !== null && !Array.isArray(fxArg) && Reflect.get(fxArg, 'kind') === 'fx_chain'
            ? cloneJsonRecord(fxArg)
            : []);
      return { kind: 'app', meta: rec(0), state: rec(1), voices: arr(2), fx: fxVal, layout: rec(4), rules: arr(5), keys: arr(6) };
    }
    case 'row': return { kind: 'row', items: arr(0) };
    case 'col': return { kind: 'col', items: arr(0) };
    case 'card': return { kind: 'card', title: s(0, 'Section'), body: rec(1) };
    case 'tab_item': return { label: s(0, 'Tab'), body: rec(1) };
    case 'tabs_view': return { kind: 'tabs', items: arr(0) };
    case 'grid_view': return { kind: 'grid', cols: n(0, 2), items: arr(1) };
    case 'ui_slider': return { kind: 'slider', key: s(0, 'amount'), label: s(1, 'Amount'), min: n(2, 0), max: n(3, 100), step: n(4, 1), value: n(5, 50) };
    case 'ui_choice': return { kind: 'choice', key: s(0, 'mode'), label: s(1, 'Mode'), options: arr(2), value: args.length > 3 ? args[3] ?? null : '' };
    case 'ui_picker': return { kind: 'picker', key: s(0, 'pick'), label: s(1, 'Choice'), options: arr(2), value: args.length > 3 ? args[3] ?? null : '' };
    case 'ui_toggle': return { kind: 'toggle', key: s(0, 'active'), label: s(1, 'Active'), value: Boolean(a(2)) };
    case 'ui_field': return { kind: 'field', key: s(0, 'text'), label: s(1, 'Text'), value: s(2, ''), placeholder: s(3, '') };
    case 'ui_steps': return { kind: 'steps', key: s(0, 'steps'), label: s(1, 'Steps'), count: n(2, 16), value: arr(3) };
    case 'ui_keyboard': return { kind: 'keyboard', key: s(0, 'notes'), label: s(1, 'Keys'), low: n(2, 48), octaves: n(3, 2) };
    case 'ui_xy': return { kind: 'xy', x: s(0, 'cutoff'), y: s(1, 'res'), label: s(2, 'XY Pad') };
    case 'ui_button': return { kind: 'button', label: s(0, 'Action'), action: rec(1) };
    case 'ui_text': return { kind: 'text', value: s(0, '') };
    case 'factory_voice': return { kind: 'factory', id: s(0, 'lead'), name: s(1, 'Factory Voice'), voiceA: s(2, 'Grand piano, model'), voiceB: s(3, 'None'), blend: n(4, 40), resonator: s(5, 'Native') };
    case 'model_voice': return { kind: 'model', id: s(0, 'body'), name: s(1, 'Physical Voice'), exciter: s(2, 'mallet'), body: s(3, 'bar'), radiator: s(4, 'air'), touch: n(5, 50), ring: n(6, 55) };
    case 'rack_voice': return { kind: 'rack', id: s(0, 'rack'), name: s(1, 'Modular Rack'), modules: arr(2), cables: arr(3) };
    case 'synth_voice': return { kind: 'synth', id: s(0, 'synth'), name: s(1, 'Synth'), preset: s(2, 'Tine piano, FM'), cutoff: n(3, 72), res: n(4, 24), drive: n(5, 12) };
    case 'fx_lab': return { kind: 'lab', id: s(0, 'fx'), lab: s(1, 'VERBLAB'), mix: n(2, 35), params: rec(3) };
    case 'fx_chain': return { kind: 'fx_chain', items: arr(0) };
    case 'view_factory': return { kind: 'view_factory', title: s(0, 'Instrument Factory'), voiceId: s(1, 'lead') };
    case 'view_model': return { kind: 'view_model', title: s(0, 'Physical Model'), voiceId: s(1, 'body') };
    case 'view_rack': return { kind: 'view_rack', title: s(0, 'Modular Rack'), voiceId: s(1, 'rack') };
    case 'view_lab': return { kind: 'view_lab', title: s(0, 'Effect Lab'), lab: s(1, 'VERBLAB') };
    case 'view_score': return { kind: 'view_score', title: s(0, 'Score'), clef: s(1, 'treble'), bars: n(2, 4) };
    case 'view_physics': return { kind: 'view_physics', title: s(0, 'Physics Stage'), scene: s(1, 'drop') };
    case 'view_scope': return { kind: 'view_scope', title: s(0, 'Scope'), mode: s(1, 'wave') };
    case 'view_sampler': return { kind: 'view_sampler', title: s(0, 'Sampler'), maxSeconds: n(1, 4) };
    case 'view_fifths': return { kind: 'view_fifths', title: s(0, 'Circle of Fifths'), key: s(1, 'C') };
    case 'view_chords': return { kind: 'view_chords', title: s(0, 'Progression'), prog: s(1, 'I - vi - IV - V') };
    case 'view_mixer': return { kind: 'view_mixer', title: s(0, 'Mixer') };
    case 'view_stage': return { kind: 'view_stage', title: s(0, 'Acoustic Stage') };
    case 'view_transport': return { kind: 'view_transport', title: s(0, 'Transport'), bpm: n(1, 112) };
    case 'view_export': return { kind: 'view_export', title: s(0, 'Export'), formats: arr(1) };
    case 'act_play': return { do: 'play', bpm: n(0, 112) };
    case 'act_stop': return { do: 'stop' };
    case 'act_note': return { do: 'note', voiceId: s(0, 'main'), midi: n(1, 60), vel: n(2, 96) };
    case 'act_chord': return { do: 'chord', voiceId: s(0, 'main'), notes: arr(1), vel: n(2, 88) };
    case 'act_set': return { do: 'set', key: s(0, 'amount'), value: args.length > 1 ? args[1] ?? null : 0 };
    case 'act_toggle': return { do: 'toggle', key: s(0, 'active') };
    case 'act_cmd': return { do: 'cmd', cmd: s(0, ''), args: rec(1) };
    case 'act_export': return { do: 'export', format: s(0, 'wav') };
    case 'act_open_daw': return { do: 'open_daw', room: s(0, 'arrange') };
    case 'on_change': return { on: 'change', key: s(0, 'amount'), action: rec(1) };
    case 'on_beat': return { on: 'beat', every: n(0, 1), action: rec(1) };
    case 'on_key': return { on: 'key', key: s(0, 'space'), action: rec(1) };
    case 'on_impact': return { on: 'impact', source: s(0, 'prop'), action: rec(1) };
    default:
      throw new Error(`Unknown app builder call "${name}"`);
  }
}

/**
 * Tokenize SPL app scripts for safe pure-JS evaluation (zero eval / zero Function).
 * @param {string} src
 * @returns {Array<{ t: 'str' | 'num' | 'id' | 'sym' | 'op', v: string }>}
 */
function tokenizeSpl(src) {
  /** @type {Array<{ t: 'str' | 'num' | 'id' | 'sym' | 'op', v: string }>} */
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i] ?? '';
    const nextCh = src[i + 1] ?? '';
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') { i++; continue; }
    if (ch === '#') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (ch === '"') {
      let j = i + 1;
      let buf = '';
      while (j < src.length && src[j] !== '"') {
        const c = src[j] ?? '';
        if (c === '\\' && j + 1 < src.length) {
          const esc = src[j + 1] ?? '';
          if (esc === 'n') buf += '\n';
          else if (esc === 't') buf += '\t';
          else if (esc === 'r') buf += '\r';
          else buf += esc;
          j += 2;
        } else {
          buf += c;
          j++;
        }
      }
      if (j >= src.length) throw new Error('Unterminated string literal.');
      tokens.push({ t: 'str', v: buf });
      i = j + 1;
      continue;
    }
    if (ch >= '0' && ch <= '9') {
      let j = i + 1;
      while (j < src.length && /[0-9]/.test(src[j] ?? '')) j++;
      if (src[j] === '.' && src[j + 1] !== '.' && /[0-9]/.test(src[j + 1] ?? '')) {
        j++;
        while (j < src.length && /[0-9]/.test(src[j] ?? '')) j++;
      }
      const exponent = /^[eE][+-]?\d+/.exec(src.slice(j));
      if (exponent) j += exponent[0].length;
      tokens.push({ t: 'num', v: src.slice(i, j) });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j] ?? '')) j++;
      tokens.push({ t: 'id', v: src.slice(i, j) });
      i = j;
      continue;
    }
    const two = ch + nextCh;
    if (two === '==' || two === '!=' || two === '<=' || two === '>=' || two === '..') {
      tokens.push({ t: 'op', v: two });
      i += 2;
      continue;
    }
    if ('+-*/%<>'.includes(ch)) {
      tokens.push({ t: 'op', v: ch });
      i++;
      continue;
    }
    if ('()[]{},:=.'.includes(ch)) {
      tokens.push({ t: 'sym', v: ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected character "${ch}" in SPL app source.`);
  }
  return tokens;
}

/**
 * Call a safe stdlib helper available inside pure-JS `parseSplApp`.
 * @param {string} name
 * @param {readonly Json[]} args
 * @returns {{ matched: true, value: Json } | { matched: false }}
 */
function callSplStdlib(name, args) {
  const num = (/** @type {number} */ i, /** @type {number} */ fb = 0) => (typeof args[i] === 'number' && Number.isFinite(args[i]) ? Number(args[i]) : fb);
  const str = (/** @type {number} */ i) => (args[i] === null || args[i] === undefined ? '' : typeof args[i] === 'string' ? args[i] : JSON.stringify(args[i]));
  switch (name) {
    case 'len': {
      const x = args[0];
      if (typeof x === 'string' || Array.isArray(x)) return { matched: true, value: x.length };
      if (typeof x === 'object' && x !== null) return { matched: true, value: Object.keys(x).length };
      return { matched: true, value: 0 };
    }
    case 'str': return { matched: true, value: str(0) };
    case 'num': { const n = Number(args[0]); return { matched: true, value: Number.isFinite(n) ? n : 0 }; }
    case 'min': return { matched: true, value: Math.min(...args.filter(x => typeof x === 'number')) };
    case 'max': return { matched: true, value: Math.max(...args.filter(x => typeof x === 'number')) };
    case 'clamp': return { matched: true, value: Math.max(num(1, 0), Math.min(num(2, 100), num(0, 0))) };
    case 'round': return { matched: true, value: Math.round(num(0, 0)) };
    case 'floor': return { matched: true, value: Math.floor(num(0, 0)) };
    case 'ceil': return { matched: true, value: Math.ceil(num(0, 0)) };
    case 'abs': return { matched: true, value: Math.abs(num(0, 0)) };
    case 'sin': return { matched: true, value: Math.sin(num(0, 0)) };
    case 'cos': return { matched: true, value: Math.cos(num(0, 0)) };
    case 'pow': return { matched: true, value: Math.pow(num(0, 0), num(1, 1)) };
    case 'sqrt': return { matched: true, value: Math.sqrt(Math.max(0, num(0, 0))) };
    case 'upper': return { matched: true, value: str(0).toUpperCase() };
    case 'lower': return { matched: true, value: str(0).toLowerCase() };
    case 'join': {
      const xs = args[0];
      const sep = args[1] !== undefined ? str(1) : ',';
      return { matched: true, value: Array.isArray(xs) ? xs.map(v => (typeof v === 'string' ? v : JSON.stringify(v))).join(sep) : '' };
    }
    case 'slice': {
      const xs = args[0];
      const a = Math.trunc(num(1, 0));
      const b = args[2] !== undefined ? Math.trunc(num(2, 0)) : undefined;
      if (typeof xs === 'string') return { matched: true, value: xs.slice(a, b) };
      if (Array.isArray(xs)) return { matched: true, value: xs.slice(a, b) };
      return { matched: true, value: '' };
    }
    case 'list': {
      const count = Math.max(0, Math.min(2048, Math.trunc(num(0, 0))));
      const val = args[1] ?? 0;
      return { matched: true, value: Array.from({ length: count }, () => structuredClone(val)) };
    }
    case 'keys': {
      const x = args[0];
      return { matched: true, value: typeof x === 'object' && x !== null && !Array.isArray(x) ? Object.keys(x) : [] };
    }
    case 'push': {
      const xs = args[0];
      const val = args[1] ?? null;
      if (!Array.isArray(xs)) return { matched: true, value: [val] };
      if (xs.length >= 2048) throw new Error('List exceeds maximum builder size (2048).');
      const next = [...xs, structuredClone(val)];
      // Mutate in place only if runtime created it as a mutable array inside evaluator.
      Reflect.set(xs, xs.length, structuredClone(val));
      return { matched: true, value: next };
    }
    default:
      return { matched: false };
  }
}

/** @param {Json} v @returns {boolean} */
function isSplTruthy(v) {
  return !(v === false || v === null || v === 0 || v === '');
}

/**
 * Parse `use "app"` SPL source code into an `AppBlueprint`.
 * Supports `let`, reassignment, `def` helper functions, `if / elif / else / end`,
 * `for x in seq ... end`, ranges `a..b`, arithmetic/comparison/logic operators,
 * property/index access, and all `use "app"` constructors with strict step/depth limits.
 * @param {string} source
 * @param {ParseSplAppOptions} [opts={}]
 * @returns {ParsedSplApp}
 */
export function parseSplApp(source, opts = {}) {
  if (typeof source !== 'string' || !source.trim()) {
    return { ok: false, blueprint: null, errors: ['SPL source is empty.'], engine: 'parser' };
  }
  const safeOpts = readOptionalFields(opts, 'opts', 'parseSplApp options');
  const evaluate = safeOpts.get('evaluate');
  if (typeof evaluate === 'function') {
    try {
      /** @type {unknown} */
      const evaluated = Reflect.apply(evaluate, undefined, [source]);
      if (typeof evaluated === 'object' && evaluated !== null && !Array.isArray(evaluated) && Reflect.get(evaluated, 'kind') === 'app') {
        const bp = normalizeBlueprint(cloneJsonRecord(evaluated));
        const val = validateBlueprint(bp);
        return { ok: val.ok, blueprint: bp, errors: val.errors, engine: 'evaluator' };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, blueprint: null, errors: [msg], engine: 'evaluator' };
    }
  }
  try {
    const tokens = tokenizeSpl(source);
    let pos = 0;
    let steps = 0;
    let depth = 0;
    const MAX_STEPS = 50000;
    const MAX_DEPTH = 32;
    const tick = () => {
      if (++steps > MAX_STEPS) throw new Error('SPL app script exceeded maximum evaluation steps.');
    };
    const peek = (offset = 0) => tokens[pos + offset];
    const next = () => tokens[pos++];
    /** @param {string} v */
    const isSym = v => peek()?.t === 'sym' && peek()?.v === v;
    /** @param {string} v */
    const isOp = v => peek()?.t === 'op' && peek()?.v === v;
    /** @param {string} v */
    const isKw = v => peek()?.t === 'id' && peek()?.v === v;
    /** @param {string} v */
    const expectSym = v => {
      const tok = next();
      if (!tok || tok.t !== 'sym' || tok.v !== v) {
        throw new Error(`Expected "${v}" but found ${tok ? JSON.stringify(tok.v) : 'end of input'}.`);
      }
    };
    /** @param {string} v */
    const expectKw = v => {
      const tok = next();
      if (!tok || tok.t !== 'id' || tok.v !== v) {
        throw new Error(`Expected "${v}" but found ${tok ? JSON.stringify(tok.v) : 'end of input'}.`);
      }
    };

    /**
     * @typedef {{ kind: 'use' }
     * | { kind: 'let', name: string, expr: SplExpr }
     * | { kind: 'assign', name: string, expr: SplExpr }
     * | { kind: 'return', expr: SplExpr }
     * | { kind: 'def', name: string, params: string[], body: SplStmt[] }
     * | { kind: 'if', branches: Array<{ cond: SplExpr, body: SplStmt[] }>, elseBody: SplStmt[] }
     * | { kind: 'for', name: string, iter: SplExpr, body: SplStmt[] }
     * | { kind: 'expr', expr: SplExpr }} SplStmt
     * @typedef {{ kind: 'lit', value: Json }
     * | { kind: 'var', name: string }
     * | { kind: 'list', items: SplExpr[] }
     * | { kind: 'map', entries: Array<{ key: string, expr: SplExpr }> }
     * | { kind: 'unary', op: string, expr: SplExpr }
     * | { kind: 'bin', op: string, left: SplExpr, right: SplExpr }
     * | { kind: 'call', name: string, args: SplExpr[] }
     * | { kind: 'prop', target: SplExpr, prop: string }
     * | { kind: 'index', target: SplExpr, index: SplExpr }} SplExpr
     */

    /** @returns {SplExpr} */
    const parsePrimary = () => {
      const tok = peek();
      if (!tok) throw new Error('Unexpected end of input.');
      if (tok.t === 'str') { next(); return { kind: 'lit', value: tok.v }; }
      if (tok.t === 'num') { next(); return { kind: 'lit', value: Number(tok.v) }; }
      if (tok.t === 'sym' && tok.v === '(') {
        next();
        const inner = parseOr();
        expectSym(')');
        return inner;
      }
      if (tok.t === 'sym' && tok.v === '[') {
        next();
        /** @type {SplExpr[]} */
        const items = [];
        while (peek() && !isSym(']')) {
          items.push(parseOr());
          if (isSym(',')) next();
          else break;
        }
        expectSym(']');
        return { kind: 'list', items };
      }
      if (tok.t === 'sym' && tok.v === '{') {
        next();
        /** @type {Array<{ key: string, expr: SplExpr }>} */
        const entries = [];
        while (peek() && !isSym('}')) {
          const kt = next();
          if (!kt || (kt.t !== 'id' && kt.t !== 'str')) throw new Error('Expected map key.');
          expectSym(':');
          entries.push({ key: kt.v, expr: parseOr() });
          if (isSym(',')) next();
          else break;
        }
        expectSym('}');
        return { kind: 'map', entries };
      }
      if (tok.t === 'id') {
        next();
        if (tok.v === 'true') return { kind: 'lit', value: true };
        if (tok.v === 'false') return { kind: 'lit', value: false };
        if (tok.v === 'none') return { kind: 'lit', value: null };
        if (isSym('(')) {
          next();
          /** @type {SplExpr[]} */
          const args = [];
          while (peek() && !isSym(')')) {
            args.push(parseOr());
            if (isSym(',')) next();
            else break;
          }
          expectSym(')');
          return { kind: 'call', name: tok.v, args };
        }
        return { kind: 'var', name: tok.v };
      }
      throw new Error(`Unexpected token ${JSON.stringify(tok.v)}.`);
    };

    /** @returns {SplExpr} */
    const parsePostfix = () => {
      let expr = parsePrimary();
      while (peek()) {
        if (isSym('.')) {
          next();
          const prop = next();
          if (!prop || prop.t !== 'id') throw new Error('Expected property name after ".".');
          expr = { kind: 'prop', target: expr, prop: prop.v };
        } else if (isSym('[')) {
          next();
          const index = parseOr();
          expectSym(']');
          expr = { kind: 'index', target: expr, index };
        } else {
          break;
        }
      }
      return expr;
    };

    /** @returns {SplExpr} */
    const parseUnary = () => {
      if (isOp('-')) { next(); return { kind: 'unary', op: '-', expr: parseUnary() }; }
      if (isKw('not')) { next(); return { kind: 'unary', op: 'not', expr: parseUnary() }; }
      return parsePostfix();
    };

    /** @returns {SplExpr} */
    const parseMul = () => {
      let left = parseUnary();
      while (isOp('*') || isOp('/') || isOp('%')) {
        const op = next()?.v ?? '*';
        left = { kind: 'bin', op, left, right: parseUnary() };
      }
      return left;
    };

    /** @returns {SplExpr} */
    const parseAdd = () => {
      let left = parseMul();
      while (isOp('+') || isOp('-')) {
        const op = next()?.v ?? '+';
        left = { kind: 'bin', op, left, right: parseMul() };
      }
      return left;
    };

    /** @returns {SplExpr} */
    const parseRange = () => {
      let left = parseAdd();
      if (isOp('..')) {
        next();
        left = { kind: 'bin', op: '..', left, right: parseAdd() };
      }
      return left;
    };

    /** @returns {SplExpr} */
    const parseCmp = () => {
      let left = parseRange();
      while (isOp('==') || isOp('!=') || isOp('<') || isOp('<=') || isOp('>') || isOp('>=')) {
        const op = next()?.v ?? '==';
        left = { kind: 'bin', op, left, right: parseRange() };
      }
      return left;
    };

    /** @returns {SplExpr} */
    const parseAnd = () => {
      let left = parseCmp();
      while (isKw('and')) { next(); left = { kind: 'bin', op: 'and', left, right: parseCmp() }; }
      return left;
    };

    /** @returns {SplExpr} */
    const parseOr = () => {
      let left = parseAnd();
      while (isKw('or')) { next(); left = { kind: 'bin', op: 'or', left, right: parseAnd() }; }
      return left;
    };

    /** @param {ReadonlySet<string>} terminators @returns {SplStmt[]} */
    const parseBlock = (terminators) => {
      /** @type {SplStmt[]} */
      const stmts = [];
      while (peek()) {
        const tok = peek();
        if (tok && tok.t === 'id' && terminators.has(tok.v)) break;
        stmts.push(parseStmt());
      }
      return stmts;
    };

    /** @returns {SplStmt} */
    const parseStmt = () => {
      if (isKw('use')) {
        next();
        const mod = next();
        if (!mod || mod.t !== 'str') throw new Error('Expected library name string after "use".');
        return { kind: 'use' };
      }
      if (isKw('let')) {
        next();
        const nameTok = next();
        if (!nameTok || nameTok.t !== 'id') throw new Error('Expected variable name after "let".');
        expectSym('=');
        return { kind: 'let', name: nameTok.v, expr: parseOr() };
      }
      if (isKw('return')) {
        next();
        return { kind: 'return', expr: parseOr() };
      }
      if (isKw('def')) {
        next();
        const nameTok = next();
        if (!nameTok || nameTok.t !== 'id') throw new Error('Expected function name after "def".');
        expectSym('(');
        /** @type {string[]} */
        const params = [];
        while (peek() && !isSym(')')) {
          const p = next();
          if (!p || p.t !== 'id') throw new Error('Expected parameter name.');
          params.push(p.v);
          if (isSym(',')) next();
          else break;
        }
        expectSym(')');
        const body = parseBlock(new Set(['end']));
        expectKw('end');
        return { kind: 'def', name: nameTok.v, params, body };
      }
      if (isKw('if')) {
        next();
        /** @type {Array<{ cond: SplExpr, body: SplStmt[] }>} */
        const branches = [{ cond: parseOr(), body: parseBlock(new Set(['elif', 'else', 'end'])) }];
        while (isKw('elif')) {
          next();
          branches.push({ cond: parseOr(), body: parseBlock(new Set(['elif', 'else', 'end'])) });
        }
        /** @type {SplStmt[]} */
        let elseBody = [];
        if (isKw('else')) {
          next();
          elseBody = parseBlock(new Set(['end']));
        }
        expectKw('end');
        return { kind: 'if', branches, elseBody };
      }
      if (isKw('for')) {
        next();
        const nameTok = next();
        if (!nameTok || nameTok.t !== 'id') throw new Error('Expected loop variable name after "for".');
        expectKw('in');
        const iter = parseOr();
        const body = parseBlock(new Set(['end']));
        expectKw('end');
        return { kind: 'for', name: nameTok.v, iter, body };
      }
      if (peek()?.t === 'id' && peek(1)?.t === 'sym' && peek(1)?.v === '=') {
        const nameTok = next();
        expectSym('=');
        return { kind: 'assign', name: nameTok?.v ?? '', expr: parseOr() };
      }
      return { kind: 'expr', expr: parseOr() };
    };

    const program = parseBlock(new Set());
    /** @type {Map<string, { params: string[], body: SplStmt[] }>} */
    const funcs = new Map();

    /** @param {ReadonlyArray<Map<string, Json>>} scopes @param {string} name @returns {Json | undefined} */
    const lookupVar = (scopes, name) => {
      for (let i = scopes.length - 1; i >= 0; i--) {
        const sc = scopes[i];
        if (sc && sc.has(name)) return sc.get(name);
      }
      return undefined;
    };

    /** @param {ReadonlyArray<Map<string, Json>>} scopes @param {string} name @param {Json} value */
    const assignVar = (scopes, name, value) => {
      for (let i = scopes.length - 1; i >= 0; i--) {
        const sc = scopes[i];
        if (sc && sc.has(name)) { sc.set(name, value); return; }
      }
      const top = scopes[scopes.length - 1];
      if (top) top.set(name, value);
    };

    /** @param {SplExpr} expr @param {Map<string, Json>[]} scopes @returns {Json} */
    const evalExpr = (expr, scopes) => {
      tick();
      if (expr.kind === 'lit') return structuredClone(expr.value);
      if (expr.kind === 'var') {
        const v = lookupVar(scopes, expr.name);
        if (v === undefined) throw new Error(`Unknown identifier "${expr.name}".`);
        return v;
      }
      if (expr.kind === 'list') return expr.items.map(item => evalExpr(item, scopes));
      if (expr.kind === 'map') {
        /** @type {Record<string, Json>} */
        const obj = {};
        for (const entry of expr.entries) {
          if (entry.key !== '__proto__') obj[entry.key] = evalExpr(entry.expr, scopes);
          else evalExpr(entry.expr, scopes);
        }
        return obj;
      }
      if (expr.kind === 'unary') {
        const v = evalExpr(expr.expr, scopes);
        if (expr.op === '-') return typeof v === 'number' ? -v : 0;
        return !isSplTruthy(v);
      }
      if (expr.kind === 'prop') {
        const tgt = evalExpr(expr.target, scopes);
        if (typeof tgt === 'object' && tgt !== null && !Array.isArray(tgt) && expr.prop !== '__proto__') {
          const val = Reflect.get(tgt, expr.prop);
          return isJson(val) ? val : null;
        }
        return null;
      }
      if (expr.kind === 'index') {
        const tgt = evalExpr(expr.target, scopes);
        const idx = evalExpr(expr.index, scopes);
        if (Array.isArray(tgt) && typeof idx === 'number') return tgt[Math.trunc(idx)] ?? null;
        if (typeof tgt === 'object' && tgt !== null && !Array.isArray(tgt) && typeof idx === 'string' && idx !== '__proto__') {
          const val = Reflect.get(tgt, idx);
          return isJson(val) ? val : null;
        }
        return null;
      }
      if (expr.kind === 'bin') {
        if (expr.op === 'and') {
          const l = evalExpr(expr.left, scopes);
          return isSplTruthy(l) ? evalExpr(expr.right, scopes) : l;
        }
        if (expr.op === 'or') {
          const l = evalExpr(expr.left, scopes);
          return isSplTruthy(l) ? l : evalExpr(expr.right, scopes);
        }
        const l = evalExpr(expr.left, scopes);
        const r = evalExpr(expr.right, scopes);
        switch (expr.op) {
          case '+': {
            if (typeof l === 'number' && typeof r === 'number') return l + r;
            if (Array.isArray(l) && Array.isArray(r)) {
              if (l.length + r.length > 2048) throw new Error('List exceeds maximum builder size (2048).');
              return l.concat(r);
            }
            const left = l === null ? 'none' : String(l);
            const right = r === null ? 'none' : String(r);
            if (left.length + right.length > 65536) throw new Error('Text exceeds maximum builder size (65536).');
            return left + right;
          }
          case '-': return Number(l) - Number(r);
          case '*': return Number(l) * Number(r);
          case '/':
          case '%': {
            const d = Number(r);
            if (d === 0) throw new Error('Division by zero in SPL app source.');
            return expr.op === '/' ? Number(l) / d : Number(l) % d;
          }
          case '==': return JSON.stringify(l) === JSON.stringify(r);
          case '!=': return JSON.stringify(l) !== JSON.stringify(r);
          case '<': return Number(l) < Number(r);
          case '<=': return Number(l) <= Number(r);
          case '>': return Number(l) > Number(r);
          case '>=': return Number(l) >= Number(r);
          case '..': {
            const lo = Math.trunc(Number(l));
            const hi = Math.trunc(Number(r));
            const size = Math.max(0, Math.min(2048, hi - lo));
            return Array.from({ length: size }, (_, k) => lo + k);
          }
          default: return null;
        }
      }
      // call
      const args = expr.args.map(a => evalExpr(a, scopes));
      const fn = funcs.get(expr.name);
      if (fn) {
        if (++depth > MAX_DEPTH) throw new Error('SPL app function recursion exceeded maximum depth.');
        try {
          /** @type {Map<string, Json>} */
          const local = new Map();
          fn.params.forEach((p, idx) => local.set(p, args[idx] ?? null));
          const outcome = evalBlock(fn.body, [...scopes, local]);
          return outcome.returned ? outcome.value : null;
        } finally {
          depth--;
        }
      }
      const std = callSplStdlib(expr.name, args);
      if (std.matched) return std.value;
      return callAppBuiltin(expr.name, args);
    };

    /** @param {SplStmt[]} stmts @param {Map<string, Json>[]} scopes @returns {{ returned: boolean, value: Json }} */
    const evalBlock = (stmts, scopes) => {
      /** @type {Json} */
      let last = null;
      const top = scopes[scopes.length - 1];
      for (const stmt of stmts) {
        tick();
        if (stmt.kind === 'use') continue;
        if (stmt.kind === 'def') {
          funcs.set(stmt.name, { params: stmt.params, body: stmt.body });
          continue;
        }
        if (stmt.kind === 'let') {
          const v = evalExpr(stmt.expr, scopes);
          if (top) top.set(stmt.name, v);
          last = v;
          continue;
        }
        if (stmt.kind === 'assign') {
          const v = evalExpr(stmt.expr, scopes);
          assignVar(scopes, stmt.name, v);
          last = v;
          continue;
        }
        if (stmt.kind === 'return') {
          return { returned: true, value: evalExpr(stmt.expr, scopes) };
        }
        if (stmt.kind === 'if') {
          let ran = false;
          for (const br of stmt.branches) {
            if (isSplTruthy(evalExpr(br.cond, scopes))) {
              const out = evalBlock(br.body, scopes);
              if (out.returned) return out;
              last = out.value;
              ran = true;
              break;
            }
          }
          if (!ran && stmt.elseBody.length) {
            const out = evalBlock(stmt.elseBody, scopes);
            if (out.returned) return out;
            last = out.value;
          }
          continue;
        }
        if (stmt.kind === 'for') {
          const seq = evalExpr(stmt.iter, scopes);
          /** @type {Json[]} */
          const items = Array.isArray(seq)
            ? seq
            : typeof seq === 'string'
              ? [...seq]
              : typeof seq === 'object' && seq !== null
                ? Object.keys(seq)
                : [];
          if (items.length > 2048) throw new Error('SPL app loop exceeded maximum iteration count (2048).');
          for (const entry of items) {
            if (top) top.set(stmt.name, entry);
            const out = evalBlock(stmt.body, scopes);
            if (out.returned) return out;
            last = out.value;
          }
          continue;
        }
        last = evalExpr(stmt.expr, scopes);
      }
      return { returned: false, value: last };
    };

    /** @type {Map<string, Json>} */
    const rootScope = new Map();
    const result = evalBlock(program, [rootScope]).value;

    if (typeof result !== 'object' || result === null || Array.isArray(result) || Reflect.get(result, 'kind') !== 'app') {
      return { ok: false, blueprint: null, errors: ['SPL app source must return app_def(...).'], engine: 'parser' };
    }
    const bp = normalizeBlueprint(cloneJsonRecord(result));
    const val = validateBlueprint(bp);
    return { ok: val.ok, blueprint: bp, errors: val.errors, engine: 'parser' };
  } catch (err) {
    return { ok: false, blueprint: null, errors: [err instanceof Error ? err.message : String(err)], engine: 'parser' };
  }
}

/**
 * Export an `AppBlueprint` as a complete standalone AppKit bundle.
 * @param {AppBlueprint} blueprint
 * @returns {AppBundle}
 */
export function blueprintToAppBundle(blueprint) {
  const bp = normalizeBlueprint(blueprint);
  const m = bp.meta;
  /** @type {AppBundle['manifest']} */
  const manifest = {
    id: m.id,
    title: m.title,
    about: m.about,
    entry: './main.mjs',
    shell: m.shell === 'minimal' ? 'pocket' : m.shell,
    color: m.color,
    kits: [...new Set(['app-kit', 'spl-kit', 'instrument-kit', 'composition-kit', 'audio-kit', 'publish-kit', ...m.kits])],
  };
  const splSource = blueprintToSpl(bp);
  const mainMjs = [
    `import { createApp } from '../../kits/app-kit/index.mjs';`,
    `import * as splKit from '../../kits/spl-kit/builder.mjs';`,
    `import { loadWorkshop } from '../../kits/instrument-kit/index.mjs';`,
    `import { preview } from '../spl-preview.mjs';`,
    `import { audioSession } from '../audio.mjs';`,
    `import { readText } from '../../kits/shared/assets.mjs';`,
    '',
    `const manifest = await (await fetch(new URL('./app.json', import.meta.url))).json();`,
    `const splText = await readText(new URL('./app.spl', import.meta.url));`,
    `const parsed = splKit.parseSplApp(splText);`,
    `const palette = await splKit.loadSdkPalette();`,
    `if (!parsed.ok || !parsed.blueprint) throw new Error(parsed.errors.join(' '));`,
    `const blueprint = parsed.blueprint;`,
    '',
    `export const app = createApp({ manifest, initial: { blueprint, spl: splText } });`,
    `const rootEl = document.getElementById('app');`,
    `if (rootEl && globalThis.S88SplBuilder) {`,
    `  const workshop = await loadWorkshop().catch(() => null);`,
    `  const mounted = globalThis.S88SplBuilder.mount(rootEl, {`,
    `    splKit,`,
    `    palette,`,
    `    initialBlueprint: blueprint,`,
    `    initialMode: 'run',`,
    `    workshop,`,
    `    ...preview(typeof Worker === "function" ? audioSession(app, () => {}) : null, workshop),`,
    `    onSplChange(spl, nextBp) { app.edit({ blueprint: nextBp, spl }, 'spl-edit'); },`,
    `  });`,
    `  app.onClose(() => mounted.dispose());`,
    `}`,
    '',
  ].join('\n');
  const indexHtml = [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width,initial-scale=1">',
    `  <title>${m.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</title>`,
    '  <link rel="stylesheet" href="../../kits/app-kit/shell.css">',
    '  <link rel="stylesheet" href="../../ui/lib/plain/theme.css">',
    '  <link rel="stylesheet" href="../../ui/kit/plain.css">',
    '  <link rel="stylesheet" href="../../ui/kit/spl-builder.css">',
    ...['fluent', 'catalog', 'catalog-en', 'index'].map(file => `  <script src="../../ui/lib/l10n/${file}.js"></script>`),
    '  <script src="../../ui/kit/spl-builder.js"></script>',
    '</head>',
    '<body>',
    '  <main id="app"></main>',
    '  <script type="module" src="./main.mjs"></script>',
    '</body>',
    '</html>',
    '',
  ].join('\n');

  return {
    manifest,
    files: {
      'app.json': JSON.stringify(manifest, null, 2) + '\n',
      'index.html': indexHtml,
      'main.mjs': mainMjs,
      'app.spl': splSource,
    },
  };
}

/**
 * Generate a structured co-creation prompt so an LLM can read, modify, or expand an SPL app cleanly.
 * @param {AppBlueprint} blueprint
 * @param {SdkPalette} palette
 * @param {BuildLlmPromptOptions} [opts={}]
 * @returns {string}
 */
export function buildLlmPrompt(blueprint, palette, opts = {}) {
  const bp = normalizeBlueprint(blueprint);
  const safeOpts = readOptionalFields(opts, 'opts', 'buildLlmPrompt options');
  const goalRaw = safeOpts.get('goal');
  const goal = typeof goalRaw === 'string' && goalRaw.trim()
    ? goalRaw.trim()
    : 'Enhance this Stellate app with richer controls, expressive sound routing, and cohesive layout.';
  const includeCatalog = safeOpts.get('includeCatalog') !== false;
  const spl = blueprintToSpl(bp);

  const lines = [
    `# Stellate SPL App Builder Brief — ${bp.meta.title}`,
    '',
    `## Goal`,
    goal,
    '',
    `## Rules`,
    `- Return ONLY a complete, valid \`use "app"\` SPL program with \`return app_def(meta, state, voices, fx, layout, rules, bindings)\` inside \`def build_app() ... end\`. Finish with \`let app = build_app()\`.`,
    `- You may use \`let\`, \`def ... end\` helpers, \`for x in 0..n ... end\`, \`if / elif / else / end\`, arithmetic, and string concatenation.`,
    `- Keep \`meta.id\` lowercase kebab-case (\`${bp.meta.id}\`).`,
    `- Only use these Effect Lab IDs: ${EFFECT_LAB_IDS.join(', ')}.`,
    `- Reference only voice IDs declared inside \`voices\` (currently: ${bp.voices.map(v => v.id).join(', ') || 'none'}).`,
    '',
  ];

  if (includeCatalog) {
    lines.push('## Available SPL App Builder Helpers');
    for (const c of palette.components) {
      lines.push(`- \`${c.splFn}(...)\` (${c.kit}): ${c.summary}`);
    }
    lines.push('', `## Available SDK Kits (${palette.kits.length})`);
    for (const k of palette.kits) {
      lines.push(`- **${k.name}** (\`${k.id}\`, Layer ${k.layer}): ${k.about}`);
    }
    lines.push('');
  }

  lines.push(
    '## Current SPL Source',
    '```spl',
    spl.trimEnd(),
    '```',
    '',
    'Reply with the updated SPL source block so it can be pasted directly into Apply.',
  );
  // Keep assertNonEmptyString referenced for boundary validation consistency when needed
  void assertNonEmptyString(bp.meta.id, 'meta.id', 'App id');
  return lines.join('\n');
}
