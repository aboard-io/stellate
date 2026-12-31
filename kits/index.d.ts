import * as LocaleKit from './locale-kit/index.js';
import * as CommandKit from './command-kit/index.js';
import * as MusicKit from './music-kit/index.js';
import * as SongKit from './song-kit/index.js';
import * as AudioKit from './audio-kit/index.js';
import * as SPLKit from './spl-kit/index.js';
import * as InstrumentKit from './instrument-kit/index.js';
import * as ModelKit from './model-kit/index.js';
import * as EffectKit from './effect-kit/index.js';
import * as ModKit from './mod-kit/index.js';
import * as VideoKit from './video-kit/index.js';
import * as AtlasKit from './atlas-kit/index.js';
import * as ControlKit from './control-kit/index.js';
import * as RoomKit from './room-kit/index.js';
import * as StudioKit from './studio-kit/index.js';
import * as DocKit from './doc-kit/index.js';
import * as CompositionKit from './composition-kit/index.js';
import * as PerformanceKit from './performance-kit/index.js';
import * as PerformerKit from './performer-kit/index.js';
import * as AnalysisKit from './analysis-kit/index.js';
import * as SamplingKit from './sampling-kit/index.js';
import * as NotationKit from './notation-kit/index.js';
import * as PhysicsKit from './physics-kit/index.js';
import * as PublishKit from './publish-kit/index.js';
import * as AppKit from './app-kit/index.js';
import * as VerifyKit from './verify-kit/index.js';

export {
  LocaleKit,
  CommandKit,
  MusicKit,
  SongKit,
  AudioKit,
  SPLKit,
  InstrumentKit,
  ModelKit,
  EffectKit,
  ModKit,
  VideoKit,
  AtlasKit,
  ControlKit,
  RoomKit,
  StudioKit,
  DocKit,
  VerifyKit,
  CompositionKit,
  PerformanceKit,
  PerformerKit,
  AnalysisKit,
  SamplingKit,
  NotationKit,
  PhysicsKit,
  PublishKit,
  AppKit,
};

export {
  KitError,
  KitTypeError,
  KitRangeError,
  KitSyntaxError,
  isKitError,
} from './shared/errors.js';
export type { KitErrorCode, KitErrorFields, AnyKitError } from './shared/errors.js';
export type {
  UnitBrand,
  TrackIndex,
  PatternId,
  Step,
  Tick,
  Beat,
  Bar,
  SampleFrame,
  Seconds,
  Hz,
  MidiNoteNumber,
  Cents,
  Decibels,
  LinearGain,
  StoredPitch,
  HeardPitch,
} from './shared/units.js';

/** Canonical kit identifiers in SDK catalog order. */
export type KitId = (typeof KIT_IDS)[number];

/** One kit entry in `kits/manifest.json`. */
export interface SdkManifestKit {
  readonly id: string;
  readonly name: string;
  readonly layer: number;
  readonly optional: boolean;
  readonly env: readonly string[];
  readonly uses: readonly string[];
  readonly about: string;
  readonly entry: string;
  readonly types: string;
  readonly skill: string;
  readonly sources: readonly string[];
}

/** Parsed SDK catalog from `kits/manifest.json`. */
export interface SdkManifest {
  readonly schemaVersion: number;
  readonly name: string;
  readonly description: string;
  readonly upstreams: Readonly<Record<string, { readonly repo: string; readonly path: string; readonly commit: string }>>;
  readonly kits: readonly SdkManifestKit[];
  readonly contentPacks: readonly { readonly id: string; readonly path: string; readonly about: string }[];
  readonly apps: readonly { readonly id: string; readonly name: string; readonly group: string; readonly shell: string; readonly about: string }[];
}

/** Kit identifiers in the order used by the SDK catalog (frozen). */
export declare const KIT_IDS: readonly [
  'locale-kit',
  'command-kit',
  'music-kit',
  'song-kit',
  'audio-kit',
  'spl-kit',
  'instrument-kit',
  'model-kit',
  'effect-kit',
  'mod-kit',
  'video-kit',
  'atlas-kit',
  'control-kit',
  'room-kit',
  'studio-kit',
  'doc-kit',
  'verify-kit',
  'composition-kit',
  'performance-kit',
  'performer-kit',
  'analysis-kit',
  'sampling-kit',
  'notation-kit',
  'physics-kit',
  'publish-kit',
  'app-kit',
];
/** Absolute URL of the catalog, resolved from the SDK module. */
export declare const manifestUrl: URL;
/** Read the catalog from disk in Node or over HTTP in a browser. Returns a fresh copy. */
export declare function loadManifest(): Promise<SdkManifest>;

export { hz, seconds, metres, midiNote, sampleFrame, trackIndex, step, bar,
  linearGain, decibels, cents, beat, patternId, tick, storedPitch, heardPitch,
} from './shared/units.js';
export type { Input, Scalar, Metres } from './shared/units.js';
