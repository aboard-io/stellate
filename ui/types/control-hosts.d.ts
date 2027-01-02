// Services a host may supply independently, according to the controls it uses.
interface S88UndoHost {
  provisional?(): { keep(): void; cancel(): void };
}
type MeterSource = Pick<S88Model, 'watch' | 'activity' | 'sampleRate'>;
interface S88TrueApi {
  of(win: Window, source?: MeterSource): Pick<S88TrueApi, 'sounds' | 'clock'>;
}
interface S88PlainApi {
  meters?: {
    source: MeterSource;
    said?(frame: Float32Array, count: number, name: string): Float32Array | null;
  };
  onEdit?(heard: () => void): () => void;
  commandIcon?(id: string): NonNullable<ReturnType<S88CApi['get']>>['icon'];
  tableSets?(): TableSetView[];
  mainControls?(track: number): { slot: number; key: string; name: string; value: number; def: number; step: number }[];
  setting?(path: string[]): unknown;
  instrumentArt?: {
    model(type: string, wave: number): string;
    main(patch: Patch): Operator | null;
    racked(track: Track): boolean;
  };
  equalizer?: Pick<S88Model, 'eqDb' | 'eqLowHz' | 'eqMidHz' | 'eqHighHz' | 'eqCurve'>;
  filterPlot?: {
    types: string[];
    uses: S88Model['filterUses'];
    curve: S88DefsApi['filterCurve'];
  };
  lfo?: {
    model: Pick<S88Model, 'LFO_RATE_LOW' | 'LFO_DIVS' | 'LFO_POINTS_MAX' |
      'lfoPicture' | 'lfoPoints' | 'lfoShapeAt'> & { _internal: { LFO_DIV_BEATS: number[] } };
    points: S88DefsApi['lfoPoints'];
  };
  envelopeEditor?: {
    song(): Pick<Song, 'tracks' | 'bpm'>;
    model: Pick<S88Model, 'layers' | 'MSEG_MAX' | 'MOD_SRCS'>;
    definitions: Pick<S88DefsApi, 'envAs' | 'envBend' | 'envGate' | 'envInBeats' |
      'envKind' | 'envKinds' | 'envOwn' | 'envPoints' | 'envShown'>;
    shapes: Record<string, Partial<Env>>;
    exec: S88CApi['exec'];
  };
  filterEditor?: {
    song(): Pick<Song, 'tracks'>;
    model: Pick<S88Model, 'FILTERS' | 'FILTER_LIB' | 'filterUses'>;
    definitions: Pick<S88DefsApi, 'FILTER_FAMILIES' | 'filterIconPoints' | 'filterIconSvg' | 'filterStart'>;
    labels: Pick<S88SettingsApi, 'filterKey' | 'shapeName'>;
    exec: S88CApi['exec'];
  };
  transformGrid?: {
    transforms: S88TransformsApi;
    tiles: S88TransformTilesApi;
    current?: TransformProgram | null;
    key?: number;
    scale?: string;
    bpm?: number;
    track?: number;
    hear(notes: { n: number, v?: number, at?: number, ms?: number }[]): unknown;
    play(): boolean;
    tried(): void;
    select(program: TransformProgram): void;
    programs(): TransformProgram[] | undefined;
    save(name: string, program: TransformProgram): unknown;
  };
}
