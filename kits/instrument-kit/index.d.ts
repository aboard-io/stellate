/** Family IDs in SDK display order (frozen). A family identifies the renderer for the entire instrument. */
export declare const INSTRUMENT_FAMILIES: readonly ['model', 'rack', 'analog', 'cubic', 'fm', 'sampler', 'voice', 'drums'];

/** The family ID stored in an SPL declaration and every setting saved from it. Pair it with the instrument ID when loading a sound. */
export type InstrumentFamily = (typeof INSTRUMENT_FAMILIES)[number];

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
