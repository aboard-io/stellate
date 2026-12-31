/** Family IDs in SDK display order (frozen). A family identifies the renderer for the entire instrument. */
export declare const INSTRUMENT_FAMILIES: readonly ['model', 'rack', 'analog', 'cubic', 'fm', 'sampler', 'voice', 'drums'];

/** The six synthesizer, modular, sampler and drum families declared with eight standardized main controls (frozen). */
export declare const SIX_INSTRUMENT_FAMILIES: readonly ['rack', 'analog', 'cubic', 'fm', 'sampler', 'drums'];

/** The family ID stored in an SPL declaration and every setting saved from it. Pair it with the instrument ID when loading a sound. */
export type InstrumentFamily = (typeof INSTRUMENT_FAMILIES)[number];

/** One of the six standardized family IDs declared under `ui/spl/instruments/families/`. */
export type SixInstrumentFamily = (typeof SIX_INSTRUMENT_FAMILIES)[number];

/** Standardized positions for the eight main controls shared across the eight instrument families (frozen). */
export declare const MAIN_CONTROL_SLOTS: readonly [
  { readonly index: 0; readonly group: 0; readonly role: 'tone'; readonly name: 'Tone' },
  { readonly index: 1; readonly group: 0; readonly role: 'edge'; readonly name: 'Edge' },
  { readonly index: 2; readonly group: 1; readonly role: 'voice_a'; readonly name: 'Source A' },
  { readonly index: 3; readonly group: 1; readonly role: 'voice_b'; readonly name: 'Source B' },
  { readonly index: 4; readonly group: 2; readonly role: 'attack'; readonly name: 'Front' },
  { readonly index: 5; readonly group: 2; readonly role: 'decay'; readonly name: 'Tail' },
  { readonly index: 6; readonly group: 3; readonly role: 'level'; readonly name: 'Level' },
  { readonly index: 7; readonly group: 3; readonly role: 'tune'; readonly name: 'Tune' },
];

/** Canonical slot role at one of the eight standardized control places. */
export type MainControlRole = (typeof MAIN_CONTROL_SLOTS)[number]['role'];

/** Display unit for a standardized main control. */
export type MainControlUnit = 'Hz' | '%' | 'ms' | 'dB' | 'cents';

/** Binding connecting one of the eight standardized main controls to a song patch or rack target. */
export interface MainControlBinding {
  readonly index: number;
  readonly role: MainControlRole;
  readonly key: string;
  readonly target: string;
  readonly unit: MainControlUnit;
  readonly min: number;
  readonly max: number;
  readonly def: number;
}

/** Compiled family declaration bundled for offline browser and workstation hosts. */
export interface FamilyInstrumentEntry {
  readonly family: SixInstrumentFamily | 'voice';
  readonly id: SixInstrumentFamily | 'voice';
  readonly path: string;
  readonly preview: number;
  readonly spec: InstrumentSpec & { readonly source: string };
  readonly bindings: readonly MainControlBinding[];
}

/** One validation issue reported by `validateMainControlLayout`. */
export interface MainControlLayoutIssue {
  readonly path: string;
  readonly code: string;
  readonly message: string;
}

/** Result of validating an instrument specification against the eight-main-control layout. */
export interface MainControlLayoutReport {
  readonly ok: boolean;
  readonly issues: readonly MainControlLayoutIssue[];
}

/** Envelope times (ms) and sustain (%) on a Stellate 88 operator. */
export interface PatchEnvValues {
  over?: number;
  a?: number;
  d?: number;
  s?: number;
  r?: number;
}

/** Operator fields addressed by the standardized instrument families. */
export interface PatchOpValues {
  type?: string;
  table?: string;
  wave?: number;
  live?: number;
  level?:number;
  fm?: number[];
  sample?: string | number;
  unison?: number;
  engine?: number;
  keytrack?: number;
  voiceType?: number;
  style?: number;
  singFine?: number;
  pos?: number;
  posY?: number;
  posZ?: number;
  fb?: number;
  sub?: number;
  detune?: number;
  start?: number;
  snap?: number;
  fine?: number;
  env?: PatchEnvValues;
}

/** LFO depth field addressed by standardized family controls. */
export interface PatchLfoValues {
  depth?: number;
}

/** Song patch or rack fields projected to and extracted from an instrument state. */
export interface PatchControlValues {
  name?: string;
  instrument?: {family:string; id:string; controls:Record<string,number>};
  tuningCents?: number;
  modelVelocity?: number;
  slop?: number;
  crush?: number;
  filter?: number;
  chip?:{rate?:number;voice?:number[]};
  drv?:{filter?:{rows?:{t?:number;c?:number}[]}};
  algo?:number;
  filter2?:number;
  kit?: PatchControlValues[];
  graph?: NativeGraph;
  sampler?: unknown;
  cut?: number;
  res?: number;
  drive?: number;
  accent?: number;
  age?: number;
  level?: number;
  rack?: number[];
  ops?: PatchOpValues[];
  lfo?: PatchLfoValues[];
}

/** Inclusive integer bounds in instrument units. Label and endpoint strings are translation IDs. */
export interface InstrumentControl {
  readonly key: string;
  readonly min: number;
  readonly max: number;
  readonly def: number;
  readonly icon?: string;
  readonly hue?: string;
  readonly label?: string;
  readonly low?: string;
  readonly high?: string;
}

/** Controls appear in the order declared in SPL. */
export interface InstrumentSpec {
  readonly family: InstrumentFamily;
  readonly id: string;
  readonly controls: readonly InstrumentControl[];
  /** Fluent message ID for the display name. */
  readonly title?: string;
  /** MIDI key for a preview note, from 0 through 127. */
  readonly preview?: number;
  /** Four pairs of controls in order. Both fields are Fluent message IDs. */
  readonly groups?: readonly { readonly label: string; readonly about: string }[];
  /** Original SPL text for a loaded declaration. */
  readonly source?: string;
}

/** A fresh, editable set of values for one instrument. */
export interface InstrumentState<Spec extends InstrumentSpec = InstrumentSpec> {
  readonly family: Spec['family'];
  readonly id: Spec['id'];
  /** Exact native snapshot for a view extracted from a song. Save the projected patch with the song. */
  native?: PatchControlValues;
  controls: Record<Spec['controls'][number]['key'], number>;
}

/** The small part of S88Spl used to evaluate a declaration in a fresh session. */
export interface InstrumentInterpreter {
  /** Required for interpreters that dispatch test blocks to a separate host. */
  parse?(source: string): { tests?: readonly { line: number }[] };
  session(host: {
    song(): Readonly<Record<string, never>>;
    has(id: string): boolean;
    check(id: string, args: unknown): string[];
    whyNot(id: string): string;
    exec(id: string, args: unknown): never;
  }): {
    run(source: string): Promise<{ readonly ok: boolean; readonly error?: string; readonly line?: number }>;
    sess(): { readonly vars: ReadonlyMap<string, unknown> };
  };
}

/** Copy the defaults and apply integer edits (returns a fresh copy). Unknown keys and values outside the declared range throw. */
export declare function createInstrument<const Spec extends InstrumentSpec>(
  spec: Spec,
  overrides?: Partial<InstrumentState<Spec>['controls']>
): InstrumentState<Spec>;

/** Read instrument_spec from a trusted SPL program (returns a fresh copy). The source is retained verbatim. */
export declare function readInstrumentSpec(
  source: string,
  spl: InstrumentInterpreter
): Promise<InstrumentSpec & { readonly source: string }>;

/** Read instrument_state from trusted SPL (returns a fresh copy). All keys must be present and match the receiving specification. */
export declare function readInstrumentState<const Spec extends InstrumentSpec>(
  source: string,
  spec: Spec,
  spl: InstrumentInterpreter
): Promise<InstrumentState<Spec>>;

/** Write a setting as SPL. Passing its spec checks the ranges and includes a fresh declaration with the edited defaults. */
export declare function instrumentToSpl<const Spec extends InstrumentSpec>(
  state: InstrumentState<Spec>,
  spec?: Spec
): string;

/** Check that a spec declares four pairs of controls (eight main controls) with valid presentation fields and optional slot bindings. */
export declare function validateMainControlLayout(
  spec: InstrumentSpec,
  bindings?: readonly MainControlBinding[]
): MainControlLayoutReport;

/** Format one integer control value using its declared musical unit (`Hz`, `%`, `ms`, `dB`, or `cents`). */
export declare function formatControlValue(
  binding: MainControlBinding,
  value: number
): string;

/** Project a validated family instrument state onto a fresh Stellate 88 patch/rack control map without mutating caller inputs. */
export declare function projectFamilyControls(
  state: InstrumentState,
  bindings: readonly MainControlBinding[]
): PatchControlValues;

/** Read a Stellate 88 patch/rack object back into a fresh, validated instrument state using the family's eight control bindings. */
export declare function extractFamilyControls<const Spec extends InstrumentSpec>(
  spec: Spec,
  bindings: readonly MainControlBinding[],
  patch: PatchControlValues
): InstrumentState<Spec>;

/** A main panel and the original SPL declaration for its deep editor. */
export interface InstrumentEntry {
  /** Native controls on the complete model below the primary eight. */
  readonly extra?: readonly InstrumentControl[];
  readonly spec: InstrumentSpec & {readonly source:string};
  readonly panel: InstrumentSpec;
  readonly bindings: readonly MainControlBinding[];
  readonly seed?: PatchOpValues;
  readonly built?: {
    entry:{
      mc:number; name:string; knobs:string[]; tool:string; cost:number; lines:number[]; init:number[];
      code:(number|string)[][]; defaults:number[];
      wave:{mc:number;name:string;lines:number[];init:number[];code:(number|string)[][]}; juice:number; gain:number;
      graph:{moves:{node:string;param:string;slot:number;lo:number;hi:number;curve:number}[];
        knobs:string[]; defaults:number[]; nodes:{id:string;type:string;x:number;y:number;p?:Record<string,number>}[];
        wires:{from:string;out:string|number;to:string;in:string|number}[];
        instrument:{family:string;next:number;slots:{id:string;name:string;slot:number;start:number}[]}; juice:number};
    };
    op:PatchEnvValues & {live:number}; patch:PatchControlValues & {glide:number;glideMode:number;keep:number;gain:number}; inserts:string[]; mode:number; name:string;
  };
  readonly path: string;
  readonly preview: number;
  readonly family: InstrumentFamily;
  readonly id: string;
}
/** Approved instruments by ID. Each entry owns the only accepted binding order. */
export declare const instrumentRegistry: Readonly<Record<string, InstrumentEntry>>;
/** Identify a native model, operator or live rack. Returns null for an unsupported voice. */
export declare function instrumentId(patch: PatchControlValues): string | null;
/** Return the native path and value for a single integer dial movement. */
export declare function controlEdit(binding: MainControlBinding, value: number): {path:(number|string)[]; value:number};
/** First invalid named setting in an incoming track, or the empty string. */
export declare function soundIssue(track:unknown):string;
/** Eight main dials with native paths and integer display values, or no dials for an unsupported sound. */
export declare function instrumentPanel(patch:PatchControlValues): {binding:MainControlBinding;label:string;graphKey?:string;name?:string;reason?:string;path:(string|number)[];value:number}[];
/** Internal input compiled from the approved SPL declarations. */
export interface NativeGraph {
  nodes:{id:string;type?:string;p?:Record<string,number>;inner?:NativeGraph}[];
  moves?:{node:string;param:string;slot:number}[];
}
/** Instrument definitions, panel controls and seed operators indexed by instrument ID. */
export interface InstrumentSources {
  racks?: {params:[string,string,string,number,number][];byTable:Record<string,number[]>};
  sources:Record<string,string>;
  main:Record<string,string[]>;
  panelLabels:Record<string,string[]>;
  velocity:Record<string,number>;
  players:Record<string,number>;
  seeds:Record<string,PatchOpValues>;
  families:Record<string,Omit<InstrumentEntry,'spec'|'panel'>>;
}
/** Pass a native sound through its main panel. Legacy sounds with no panel are copied read-only. */
export declare function projectNativeSound(sound:PatchControlValues,edits?:Readonly<Record<string,number>>):PatchControlValues;

/** All edits for one dial, including activation of its signal path. Apply together. */
export declare function controlEdits(patch:PatchControlValues, binding:MainControlBinding, value:number): {path:(number|string)[];value:number}[];
