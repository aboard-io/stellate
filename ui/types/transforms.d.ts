// STELLATE 88: shared declarations for the Transformation Toolkit
// (ui/os/music/transform-tiles.js, ui/os/music/transforms.js, ui/os/app/transforms.js,
// ui/kit/transform-grid.js, ui/daw-transforms.js). Zero `any`, zero open unknown records.

type TransformFamilyId = 'pitch' | 'time' | 'shape' | 'voices' | 'choice' | 'flow';

interface TransformFamily {
  id: TransformFamilyId;
  color: string;
  order: number;
}

interface TransformNote extends Note {
  l: number;
  track?: number;
}

interface TransformParam {
  key: string;
  type: 'int' | 'num' | 'choice' | 'bool' | 'str';
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  choices?: readonly (string | number)[];
  def: TransformParamValue;
}

interface TransformCsEntry {
  relT: number;
  l: number;
  degInDom: number;
  acc: number;
  domMidi: number;
  tonMidi: number;
  v: number;
}

interface TransformCountersubjectTemplate {
  leadRest: number;
  subjSpan: number;
  entries: TransformCsEntry[];
}

interface TransformCtx {
  key: number;
  scale: string;
  chords: readonly Chord[];
  chordAt?: ((step: number) => number[]) | undefined;
  barSteps: number;
  beatSteps: number;
  bars: number;
  drums: boolean;
  seed: number;
  against: TransformNote[];
  secondary: TransformNote[];
  library: Record<string, TransformProgram>;
  depth: number;
  subject?: TransformNote[] | undefined;
  csTemplate?: TransformCountersubjectTemplate | null | undefined;
  runProgram?: ((prog: TransformProgram, notes: TransformNote[], ctx: TransformCtx) => TransformRunResult) | undefined;
}

interface TransformCtxInput {
  key?: number;
  scale?: string;
  chords?: readonly Chord[];
  chordAt?: ((step: number) => number[]) | undefined;
  barSteps?: number;
  beatSteps?: number;
  bars?: number;
  drums?: boolean;
  seed?: number | undefined;
  library?: readonly TransformProgram[] | Record<string, TransformProgram>;
  depth?: number;
}

interface TransformTile {
  id: string;
  family: TransformFamilyId;
  icon: string;
  color: string;
  in: string;
  out: string;
  params: TransformParam[];
  run(notes: TransformNote[], params: TransformParams, ctx: TransformCtx): TransformNote[];
}

interface TransformVoiceIssue {
  step: number;
  rule: string;
  voices: number[];
  text: string;
}

interface TransformCheckResult {
  ok: boolean;
  issues: TransformVoiceIssue[];
  stats: {
    voices: number;
    parallel: number;
    dissonance: number;
    crossing: number;
    range: number;
  };
}

interface TransformSubjectKey {
  key: number;
  scale: string;
  inferred: boolean;
}

interface TransformSubjectBars {
  fromBar: number;
  toBar: number;
  bars: number;
  notes: TransformNote[];
}

interface TransformRunResult {
  notes: TransformNote[];
  rows: Record<number, TransformNote[]>;
  trace: TransformNote[][][];
  check: TransformCheckResult;
  program: TransformProgram;
  empty?: boolean;
  keyInfo?: TransformSubjectKey;
}

interface TransformCellPatch {
  bypass?: boolean;
  mute?: boolean;
  down?: boolean;
  up?: boolean;
  params?: TransformParams;
  key?: string;
  value?: TransformParamValue;
}

interface S88TransformTilesApi {
  FAMILIES: Record<TransformFamilyId, TransformFamily>;
  VOICE_RANGES: Record<string, [number, number]>;
  VOICE_NAMES: string[];
  LIST: TransformTile[];
  BY_ID: Record<string, TransformTile>;
  get(id: string): TransformTile | null;
  byFamily(fam: string): TransformTile[];
  defaultsOf(id: string, given?: TransformParams): TransformParams;
  inferSubjectKey(notes: readonly TransformNote[], songKey: number, songScale: string): TransformSubjectKey;
  detectSubjectBars(notes: readonly TransformNote[], barSteps?: number): TransformSubjectBars;
  generateCountersubjectTemplate(subjectNotes: readonly TransformNote[], ctx: TransformCtx): TransformCountersubjectTemplate;
  checkVoices(notes: readonly TransformNote[], ctx?: Pick<TransformCtx, 'beatSteps'>): TransformCheckResult;
  cleanVoiceNotes(notes: readonly TransformNote[]): TransformNote[];
  sortNotes(notes: readonly TransformNote[]): TransformNote[];
  cloneNotes(notes: readonly TransformNote[]): TransformNote[];
  spanOf(notes: readonly Note[], ctx?: { barSteps?: number }): { from: number; to: number; span: number };
  stepBy(n: number, by: number, ctx: Pick<TransformCtx, 'key' | 'scale'>): number;
  spellFor(n: number, ctx: Pick<TransformCtx, 'key' | 'scale'>, dominantContext: boolean): number;
  fitRange(ns: readonly TransformNote[], lo: number, hi: number, preferBelow?: number): TransformNote[];
  startOf(x: Pick<Note, 's' | 'o'>): number;
  packTime(t: number, base: TransformNote): TransformNote;
  rng(seed: number): () => number;
  HA: S88HarmonyApi | null;
  CP: S88CounterpointApi | null;
}

interface S88TransformsApi {
  PRESETS: TransformProgram[];
  preset(id: string): TransformProgram | null;
  normalize(raw: unknown): TransformProgram;
  empty(name?: string, rows?: number, cols?: number): TransformProgram;
  cellAt(prog: Partial<TransformProgram>, r: number, c: number): TransformCell | null;
  addTile(
    prog: TransformProgram,
    r: number,
    c: number,
    tileId: string,
    params?: TransformParams,
    flags?: { down?: boolean; up?: boolean },
  ): TransformProgram;
  moveTile(prog: TransformProgram, r: number, c: number, toR: number, toC: number): TransformProgram;
  removeTile(prog: TransformProgram, r: number, c: number): TransformProgram;
  setTile(prog: TransformProgram, r: number, c: number, patch: TransformCellPatch): TransformProgram;
  toggleBranch(prog: TransformProgram, r: number, c: number, on?: boolean): TransformProgram;
  toggleJoin(prog: TransformProgram, r: number, c: number, on?: boolean): TransformProgram;
  run(rawProgram: unknown, inputNotes: readonly Note[], rawCtx?: TransformCtxInput): TransformRunResult;
  validate(prog: TransformProgram, library?: readonly TransformProgram[] | Record<string, TransformProgram>): void;
  toSpl(raw: unknown): string;
  fromSpl(src: string): TransformProgram;
  checkVoices(notes: readonly TransformNote[], ctx?: Pick<TransformCtx, 'beatSteps'>): TransformCheckResult;
  tiles: S88TransformTilesApi;
}

interface S88IconSvgDef {
  p: ReadonlyArray<readonly [string, number, number, number?, number?, number?]>;
  a?: string;
  c?: readonly string[];
}

interface S88IconSvgMap {
  icons?: Record<string, S88IconSvgDef>;
  [key: string]: S88IconSvgDef | Record<string, S88IconSvgDef> | undefined;
}

interface TransformGridOpts {
  program?: TransformProgram | null | undefined;
  title?: string;
  closeKey?: string;
  attached?: boolean;
  hearOriginal?: boolean;
  allowEmptyApply?: boolean;
  previewOnMount?: boolean;
  sourceNotes?: readonly Note[] | (() => readonly Note[]);
  context?: TransformCtxInput | (() => TransformCtxInput);
  onPreview?(result: TransformRunResult | null, prog: TransformProgram, opts: { live: boolean }): void;
  onApply?(prog: TransformProgram, opts: { live: boolean; result: TransformRunResult | null }): void;
  onWriteOut?(prog: TransformProgram): void;
  onRemove?(prog: TransformProgram): void;
  onHearOriginal?(original: boolean): void;
  onPlay?(result: TransformRunResult | null, prog: TransformProgram, opts?: { original: boolean }): void;
  onHear?(notes: readonly Note[], cell: TransformCell | null): void;
  onClose?(): void;
}

interface TransformGridHandle {
  el: HTMLElement;
  getProgram(): TransformProgram;
  getResult(): TransformRunResult | null;
  setProgram(next: TransformProgram, notify?: boolean): void;
  refresh(): void;
  destroy(): void;
}

interface S88TransformGridApi {
  mount(host: HTMLElement, opts?: TransformGridOpts): TransformGridHandle;
  makeIconSvg(name: string, accentColor?: string): SVGSVGElement;
  makeMiniRoll(notes: readonly Note[], color?: string): SVGSVGElement;
}

interface TransformSource {
  notes: Note[];
  rest: Note[];
  fromStep: number;
  toStep: number;
}

interface TransformSourceArgs {
  pat?: Pattern;
  notes?: readonly number[];
  fromBar?: number;
  toBar?: number;
  fromStep?: number;
  toStep?: number;
}

interface TransformResolveArgs {
  program?: unknown;
  id?: string;
  preset?: string;
  spl?: string;
}

interface TransformApplyArgs extends TransformResolveArgs, TransformSourceArgs {
  t?: number;
  p?: number;
  live?: boolean;
  separateVoices?: boolean;
  seed?: number;
}

interface TransformApplyResult {
  ops: Op[];
  error: string;
  result: TransformRunResult | null;
  program?: TransformProgram;
  targetLen?: number;
  multiVoice?: boolean;
}

interface TransformInputBundle {
  notes: TransformNote[];
  context: TransformCtxInput;
  write(x: TransformNote): TransformNote;
}

interface TransformScoreSelection {
  fromBar?: number;
  toBar?: number;
  notes?: readonly { t: number; p: number; i: number }[];
}

interface TransformRemoveArgs {
  t?: number;
  p?: number;
  id?: string;
  keepTracks?: boolean;
  force?: boolean;
}

interface TransformRemoveResult {
  ops: Op[];
  error: string;
  edited: Array<{ t: number; name: string }>;
}

interface S88AppTransformsApi {
  moveBinding(s: Song, home: [number, number], t: number, p: number): Op[];
  portable(s: Song, t: number, p: number): Pattern;
  restoredNotes(notes: Note[], state: NonNullable<Pattern['transform']>): Note[];
  current: TransformProgram | null;
  bypassed: Set<string>;
  isOriginal(t: number, p: number, id?: string): boolean;
  setOriginal(t: number, p: number, on: boolean, id?: string): void;
  clearOriginal(t: number, p: number, id?: string): void;
  playedSong(song: Song): Song;
  attachedFor(s: Song | null | undefined, t: number, p?: number): Array<{ id: string; kind: 'pattern' | 'link'; state: NonNullable<Pattern['transform']> | NonNullable<Song['transformLinks']>[number]; label: string }>;
  editedTracks(s: Song, t: number, p?: number, id?: string): Array<{ t: number; name: string }>;
  buildRemoveOps(s: Song, a?: TransformRemoveArgs): TransformRemoveResult;
  resolve(s: Song, a?: TransformResolveArgs): TransformProgram | null;
  ctxOf(s: Song, t: number, extra?: { bars?: number; start?: number; seed?: number }): TransformCtxInput & { barSteps: number; beatSteps: number };
  readSourceNotes(s: Song, t: number, p: number, a?: TransformSourceArgs): TransformSource;
  scoreSelection(s: Song, t: number, selection: TransformScoreSelection): { p: number; notes?: number[] } | null;
  buildApplyOps(s: Song, a?: TransformApplyArgs): TransformApplyResult;
  schemaNote(note: TransformNote): Note;
  lengthFor(notes: readonly Note[], len: number, bar: number): number;
  inputOf(s: Song, t: number, p: number, source: Pick<TransformSource, 'notes' | 'fromStep' | 'toStep'>): TransformInputBundle;
  previewInput(s: Song, t: number, p: number, a?: TransformSourceArgs): TransformInputBundle;
  project(s: Song, t: number, p: number, pat: Pattern, program: TransformProgram, range?: TransformSourceArgs): Pattern;
  valid(s: Song, prog: TransformProgram): boolean;
  allPrograms(s?: Song | null): TransformProgram[];
  activeLinkFor(s: Song | null | undefined, t: number, p?: number): NonNullable<Song['transformLinks']>[number] | null;
  preview(a: TransformApplyArgs): TransformApplyResult;
}

interface ScoreClefSpec {
  staff: number;
  sign: string;
  line: number;
  octaveChange?: number;
}

interface Song {
  labs?: { builder?: { transform?: TransformProgram }; mono3?: Record<string, number> };
}

interface S88AppApi {
  transformSyncRule(was: Song | null, song: Song, ops?: Op[]): Op[] | { no: string } | null;
}

interface S88NotationApi {
  timeline(s: Song): { count: number; bar(i: number): { start: number; len: number }; hits(t: number, bar: number): { t: number; p: number; i: number }[] };
  restore?(sel: unknown): void;
}

interface S88Model {
  notePreview?(track: number, note: number, velocity: number, durationMs: number): void;
  preview?(track: number, note: number, velocity: number): void;
  txPlayed?: ((song: Song) => Song) | undefined;
}

declare var S88TransformTiles: S88TransformTilesApi;
declare var S88Transforms: S88TransformsApi;
declare var S88TransformGrid: S88TransformGridApi;
declare var S88IconSvgs: S88IconSvgMap | undefined;
