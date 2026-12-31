// STELLATE 88: shared rack core types (rack-whole.js, rack-net.js, rack-case.js, rack-passes.js, racks.js).
// Not loaded by the page.

interface RackDialSpec {
  unit?: string;
  low?: number;
  high?: number;
  kind?: string;
  curve?: 'lin' | 'log';
  whole?: number;
  size?: string;
  cap?: string;
  names?: string[];
  tell?: (v: number) => string;
  def?: number;
}

interface RackDial {
  kind: 'knob' | 'slider' | 'switch' | 'choice';
  min: number;
  max: number;
  step: number;
  scale: number;
  curve: 'lin' | 'log' | 'time';
  unit: string;
  names?: string[];
  tell?: (v: number) => string;
}

interface RackInnerJack {
  port: number;
  into: string;
  by: number;
  how: 'add' | 'oct' | 'times';
}

interface RackInstrumentSlot {
  id: string;
  name: string;
  slot: number;
  start?: number;
}

interface RackInstrumentFace {
  family: string;
  slots: RackInstrumentSlot[];
  next: number;
}

interface MicroNode {
  unit?: string;
  whole?: string;
  port?: string;
  config?: object;
  inner?: MicroGraph;
  gain?: number;
  fx?: Insert[];
  mono?: number;
  hand?: { a?: number | undefined; d?: number | undefined; s?: number | undefined; r?: number | undefined; vel: number };
  trim?: number;
  sheet?: Record<string, number>;
  into?: string;
  by?: number;
  how?: 'add' | 'oct' | 'times';
}

interface MicroWire {
  normal?: number;
  cord?: number;
}

interface RackCase {
  grow?: number;
}

interface MicroGraph {
  juice?: number;
  jacks?: RackInnerJack[];
  ties?: MicroWire[];
  error?: string;
  instrument?: RackInstrumentFace;
}

interface MicroProg {
  juice?: number;
}

interface RackAt {
  design: number;
  table: number;
  op: number;
}

interface RackWants {
  cube: boolean;
  routes: { src: string; slot: number }[];
  short?: boolean;
}

interface RackKnobExt {
  name: string;
  node: string;
  param: string;
  value: number;
  min: number;
  max: number;
  def: number;
  dial?: RackDialSpec;
  own?: string;
  type?: string;
  part?: string;
}

interface RackModuleExt {
  name: string;
  face?: string;
  row?: number;
  nodes: string[];
  jacks: RackJackT[];
  knobs: RackKnobExt[];
  fx?: MicroNode;
  euro?: string;
}

interface RackCableExt {
  from: RackJackT;
  to: RackJackT;
  a: string;
  b: string;
  kind: string;
}

interface RackCord {
  to: string;
  in: number;
  from: string;
  out: number;
}

interface RackEnd {
  module: string;
  jack: RackJackT;
  lifted?: RackCord | null;
}

interface RackBuilt {
  t: number;
  graph: MicroGraph;
  name: string;
  about?: string;
  entry?: MicroProg;
  op: { live: number; a?: number; d?: number; s?: number; r?: number } | null;
  patch: Record<string, number>;
  inserts: string[];
  len: number;
  notes: Note[];
  trackName?: string;
  mode?: number;
}

interface RackCatalogDef {
  lib: string;
  fn: string;
  title: string;
  args?: (number | string)[];
  about: string;
  group?: string;
  src?: string;
  heavy?: boolean;
  kind?: string;
}

interface WholeJack {
  name: string;
  port?: string;
  into?: string;
  by?: number;
  how?: 'add' | 'oct' | 'times';
}

interface WholeSpec {
  id: string;
  title: string;
  rack: string;
  unit?: string;
  page?: string;
  lab?: string;
  machine?: string;
  kit?: string;
  w: number;
  h: number;
  rows: number;
  own?: boolean;
  alone?: number;
  jacks: WholeJack[];
  outs: [string, string][];
}

interface WholeRef {
  whole: WholeSpec;
  node: MicroNode;
  name: string;
}

interface WholeSize {
  rows: number;
  hp: number;
  h: number;
  k: number;
  w: number;
  plate: number;
  face: number;
}

interface WholeMenuItem {
  key: string;
  say: string;
  value?: string | number | boolean;
  choices?: [string, string, string?][];
  set?: object;
  run?: string;
}

interface WholeLabHandler {
  menu(x: WholeRef): WholeMenuItem[];
  ship?(n: MicroNode): void;
  heard?(n: MicroNode): object;
  state?(x: { node: MicroNode }): object;
  turned?(song: Song, t: number, at: RackAt, x: WholeRef, set: object, quick?: boolean): { error: string; ops: Op[] };
}

interface RackNetUnitInput extends NetUnitInput {
  volt?: number;
  by?: number;
  to?: string;
  reach?: [number, number];
}

interface RackNetUnit extends Omit<NetUnit, 'in'> {
  in: RackNetUnitInput[];
}

interface RackNetModel {
  mod: string;
  n: MicroNode;
  slot: string;
  keyed?: number;
}

interface RackNetCable {
  from: string;
  slot: string;
  to?: MicroNode;
  back?: number;
  amount?: number;
}

interface RackNetSide {
  own: boolean;
  graph: MicroGraph;
  cables: RackNetCable[];
  models: RackNetModel[];
  heard: Map<string, number>;
  empty: boolean;
  seen: Set<string>;
  sent: Map<string, number>;
  got: Map<string, number>;
}

type RackNetEmpty = Omit<RackNetSide, 'seen' | 'sent' | 'got' | 'own'> & {own?: false};
interface RackNetParts {
  voice: RackNetSide | RackNetEmpty;
  own: RackNetSide | null;
  error: string;
}

interface RackNetSlot {
  name: string;
  unit: string;
  config?: object;
  level?: number;
  set?: Record<string, number>;
  life?: string;
  own?: number;
}

interface RackNetPatchBody {
  slots: RackNetSlot[];
  cables: [string, string, number][];
  joints: [string, string, string, { amount: number; ratio: number; stiff: number; loss: number }][];
  through?: Record<string, number[]>;
}

interface RackNetPatch {
  v: number;
  name: string;
  slots?: RackNetSlot[];
  cables?: [string, string, number][];
  joints?: [string, string, string, { amount: number; ratio: number; stiff: number; loss: number }][];
  through?: Record<string, number[]>;
  cube?: RackNetPatchBody[];
  place?: number[];
  paths?: [string, string, number][];
}

interface RackNetOpts {
  scale?: number;
  key?: number;
  effect?: boolean;
  hand?: { a?: number | undefined; d?: number | undefined; s?: number | undefined; r?: number | undefined; vel: number } | null;
  twin?: number;
}

interface RackCaseFace {
  lamps?: [RegExp, string][];
  cols?: [string, { test(name: string, p?: object): boolean }, string?][][];
}

interface RackCasePart {
  kind: string;
  name: string;
  knob?: RackKnobExt;
  dial?: RackDial;
  size?: string;
  jack?: RackJackT;
  lit?: boolean;
  r?: number;
}

interface RackCaseCell {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: string;
  part: RackCasePart;
}

interface RackCaseMark {
  x: number;
  y: number;
  w: number;
  title?: string;
  sign?: string;
  first?: boolean;
}

interface RackCaseTableRow {
  label: string;
  kind: string;
  h: number;
  y: number;
  cells: (RackCasePart | null)[];
}

interface RackCaseTable {
  x: number;
  y: number;
  gutter: number;
  cw: number;
  cols: string[];
  rows: RackCaseTableRow[];
  top: number;
  staged: boolean;
  w: number;
  least: number;
}

interface RackCaseLayout {
  w: number;
  h: number;
  tables: RackCaseTable[];
  cells: RackCaseCell[];
  marks: RackCaseMark[];
  posts: number[];
}

interface RackCasePanel extends RackCaseLayout {
  hp: number;
}

interface RackCasePlaced {
  name: string;
  hp: number;
  rows?: number;
  whole?: string;
  row: number;
  x: number;
  depth: number;
  plus: number;
  minus: number;
  five: number;
  group: string;
  plate: string;
}

interface RackCaseRowUsage {
  n: number;
  hp: number;
  depth: number;
  plus: number;
  minus: number;
  five: number;
  over: string[];
}

interface RackMatrixLine {
  line: number;
  outs: { n: MicroNode; port: number }[];
  ins: { n: MicroNode; port: number }[];
}

interface S88RackMatrixTypedApi {
  lines(g: MicroGraph): RackMatrixLine[];
  dial(name: string, type: string, mod: string): Partial<RackDial> | null;
  prune(g: MicroGraph): void;
  start(g: MicroGraph): void;
  side(g: MicroGraph, a: object): boolean;
  slider(g: MicroGraph, a: object): boolean;
  link(g: MicroGraph, a: object): boolean;
}

interface S88RackFxTypedApi {
  front(m: RackModuleExt): RackModuleExt;
  KINDS: [string, string][];
  HEAVY: number;
  MOST: number;
  FULL: string;
  CROWDED: string;
  isFx(unit: unknown): boolean;
  once(unit: unknown): boolean;
  add(g: MicroGraph, a: object): string;
  unit(n: MicroNode): RackNetUnit;
  slot(n: MicroNode, o?: RackNetOpts): { unit: string; config?: object };
  heavy(g: MicroGraph): number;
  dials(g: MicroGraph, n: MicroNode): Record<string, RackDialSpec> | null;
  face(n: MicroNode): RackCaseFace;
  defs(song?: Song): RackCatalogDef[];
}

interface S88WholesTypedApi {
  ALL: WholeSpec[];
  SEP: string;
  earOf(g: MicroGraph): WholeRef | null;
  adopt(g: MicroGraph): MicroGraph;
  lab(w: WholeSpec): WholeLabHandler | null;
  faced(w: WholeSpec): boolean;
  renamed(song: Song, was: string, name: string): Op[];
  menu(x: WholeRef | null | undefined): WholeMenuItem[];
  get(id: unknown): WholeSpec | null;
  kind(n: MicroNode | null | undefined): WholeSpec | null;
  list(g: MicroGraph | null | undefined): WholeRef[];
  at(g: MicroGraph | null | undefined, name: string): WholeRef | null;
  headOf(n: MicroNode): string;
  split(g: MicroGraph, id: unknown): [MicroNode, string] | null;
  nodeOf(g: MicroGraph, id: unknown): MicroNode | null;
  find(g: MicroGraph, id: string, name?: string): string;
  knobs(n: MicroNode): RackKnobExt[];
  inner(g: MicroGraph, n: MicroNode): MicroGraph;
  entry(g: MicroGraph, n: MicroNode): MicroProg;
  played(e: MicroProg): MicroProg;
  effects(node: MicroNode): Insert[];
  tail(e: MicroProg | null | undefined): Insert[];
  fit(node: MicroNode, built: RackBuilt, patch?: Patch | null): void;
  wrong(g: MicroGraph): string;
  jacks(g: MicroGraph): void;
  plate(g: MicroGraph, n: MicroNode, w: WholeSpec): void;
  put(g: MicroGraph, w: WholeSpec): string;
  wrap(x: RackBuilt, id: string, fx?: string[]): string;
  join(g: MicroGraph, built: RackBuilt, patch?: Patch | null): { graph: MicroGraph; name: string } | null;
  apart(g: MicroGraph, name: string): string;
  program(g: MicroGraph, name: string, other: MicroGraph): string;
  size(w: WholeSpec): WholeSize;
  cased(g: MicroGraph): void;
}

interface S88RackPassesTypedApi {
  SLOTS: number;
  SOURCES: string[];
  ride(g: MicroGraph, a: { id: string; name?: string }): string;
  stand(g: MicroGraph, rack?: number[], of?: ((m: RackMove) => boolean) | null): number[];
  wants(g: MicroGraph | null | undefined): RackWants;
  prepare(g: MicroGraph, whole?: boolean): MicroGraph;
  movable(g: MicroGraph, node: string, param: string): { ok: boolean; how?: string; why?: string };
  norm(m: Pick<RackMove, 'lo' | 'hi' | 'curve'>, v: number): number;
  denorm(m: Pick<RackMove, 'lo' | 'hi' | 'curve'>, q: number): number;
  inPort(n: MicroNode, x: string | number): number;
  outPort(n: MicroNode, x: string | number): number;
}

interface S88RackNetTypedApi {
  CABLES: number;
  MODELS: number;
  unitOf(n: MicroNode): RackNetUnit | null;
  has(g: MicroGraph | null | undefined): boolean;
  add(g: MicroGraph, a: object): string;
  split(g: MicroGraph): { graph: MicroGraph; cables: RackNetCable[]; error: string };
  parts(g: MicroGraph): RackNetParts;
  netOf(e: MicroProg, o?: RackNetOpts): RackNetPatch | null;
  over(e: MicroProg): string;
  config(e: MicroProg, o?: RackNetOpts): object;
  filled(net: string | RackNetPatch | null | undefined, micro: MicroProg[], o?: RackNetOpts): string | RackNetPatch | null | undefined;
  norm(i: RackNetUnitInput, v: number): number;
  sides(u: RackNetUnit, p: RackNetUnit['port'][number]): string[];
  own(n: MicroNode, k: string): number;
  slotName(mod: string): string;
}

interface S88RackCaseTypedApi {
  GROUPS: string[];
  CAPS: string[];
  H: number;
  BODY: number;
  HP: number;
  CASES: { name: string; rows: number; hp: number; depth: number; plus: number; minus: number; five: number }[];
  SIZES: Record<string, [number, number]>;
  familyOf(name: unknown): string;
  groupOf(d: RackCatalogDef): string;
  titleOf(d: RackCatalogDef): string;
  encased(g: MicroGraph | null | undefined): boolean;
  shelves(g: MicroGraph | null | undefined, o: { all: RackCatalogDef[]; wholes?: RackCatalogDef[]; song?: Song }): RackCatalogDef[];
  seek(list: RackCatalogDef[], q: string, o?: { group?: string; kind?: string; tell?: (d: RackCatalogDef) => string }): { d: RackCatalogDef; i: number }[];
  layout(m: RackModuleExt, dialOf: (k: RackKnobExt) => RackDial, o?: { cell?: number; pad?: number; face?: RackCaseFace; width?: number; size?: (p: RackKnobExt) => string }): RackCaseLayout;
  panel(m: RackModuleExt, dialOf: (k: RackKnobExt) => RackDial): RackCasePanel;
  dial(d: RackDialSpec): Partial<RackDial>;
  setDial(g: MicroGraph, a: object): boolean | string;
  start(g: MicroGraph, a?: object): boolean;
  place(g: MicroGraph, a: object): boolean;
  faces(g: MicroGraph): { modules: RackModuleExt[]; cables: RackCableExt[] };
  sizes(g: MicroGraph): RackCasePlaced[];
  places(g: MicroGraph): { list: RackCasePlaced[]; rows: RackCasePlaced[][] };
  fix(g: MicroGraph): void;
  move(g: MicroGraph, name: string, row: number, x: number): boolean;
  usage(g: MicroGraph): RackCaseRowUsage[];
  prune(g: MicroGraph): void;
  own(src: string): { error: string; defs: RackCatalogDef[] };
  keep(g: MicroGraph, src: string): string;
  script(g: MicroGraph): string[];
}

interface PatPlayed {
  notes?: Note[];
  mangles?: Mangle[];
  lanes?: Lane[];
  subs?: Sub[];
  padSteps?: number[];
  spans?: unknown[];
  srcs?: unknown[];
  shaped?: unknown[];
}

interface TrackUnit {
  mode?: number;
  kit?: Patch[] | null;
  sounds?: unknown[];
  shuffle?: number;
  groove?: number;
  human?: number;
  dynamics?: number;
  padMute?: number;
  padSolo?: number;
  decay?: number;
  div?: number;
  lyric?: string;
  patch?: Patch;
}

interface Pattern {
  units?: Record<string, PatPlayed>;
}

interface Lane {
  steps?: number;
}

interface S88RackTracksTypedApi {
  holder(song: SongData, t: number): boolean;
  kept(song: SongData, t: number): { at: RackAt | null; tracks: number[] };
  expand(song: SongData, current: boolean, orig: SongData): SongData;
  shrink(got: SongData, song: SongData): SongData;
  aimed(): { t: number; i: number } | null;
}

interface S88RacksTypedApi {
  JUICE: number;
  juiceOf(g: { juice?: number }): number;
  rackOf(g: MicroGraph | null | undefined, NTs?: Record<string, MicroNodeType>, voice?: boolean): { modules: RackModuleExt[]; cables: RackCableExt[] };
  dial(k: RackKnobExt, type: string, moduleName?: string): RackDial;
  param(g: MicroGraph, NTs: Record<string, MicroNodeType>, a: { id: string; name: string; value: number }): void;
  add(g: MicroGraph, NTs: Record<string, MicroNodeType>, a: object): MicroNode;
  entry(g: MicroGraph, name: string, about?: string, gain?: number): MicroProg;
  retire(graph: MicroGraph): MicroGraph;
  install(song: SongData, entry: MicroProg, ops: Op[], old?: RackAt | null): string;
  mountOps(song: SongData, t: number, built: RackBuilt | object, o?: { notes?: boolean; effects?: Insert[] | undefined }): Op[];
  rackInserts(tr: Track, brought: Insert[]): Insert[];
  editOps(song: SongData, at: { design: number; table: number }, g: MicroGraph, o?: { gain?: boolean; quick?: boolean }): { error: string; ops: Op[]; entry?: MicroProg };
  rackAt(song: SongData, t: number): RackAt | null;
  follow(patch: Patch | object, op: Operator | object, was: MicroGraph | null | undefined, g: MicroGraph | null | undefined): boolean;
}
