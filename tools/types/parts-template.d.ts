// Minimal template declarations for typechecking parts/look.js, parts/plucked/carve.mjs,
// and parts/spiral/part.mjs inside tsconfig.tools.json without pulling UI globals into tools/.

interface PartsVec3 extends Array<number> { 0: number; 1: number; 2: number; length: 3; }

interface TableLookSpiralSpec {
  radius: number;
  apex: number;
  turns: number;
  growth: number;
  spire: number;
  pitch: number;
  canal: number;
  knobs: number;
  relief: number;
  flare: number;
  slit: number;
  angle: number;
  wall?: number;
  of?: string;
  lip?: string;
}

interface TableLookWear {
  channel: number;
  note: number;
  loss: number;
  count?: number;
  slot?: number;
}

interface TableLookMotion {
  rpm?: number;
  centre?: boolean;
  told?: number;
  dial?: string;
  channel?: number;
  raw?: boolean;
  unit?: boolean;
  feedback?: number;
  stroke?: ReadonlyArray<readonly [number, number]>;
  oneShot?: boolean;
  pressure?: boolean;
  osc?: number;
  period?: number;
  on?: number;
  rest?: number;
  factor?: number;
  min?: number;
  bias?: number;
  pitch?: boolean;
  wave?: string;
  restSpin?: number;
  phase?: number;
  full?: boolean;
  gain?: number;
  threshold?: number;
  vector?: number;
  pivot?: readonly [number, number, number];
  roll?: number;
  tip?: number;
  turn?: number;
  move?: readonly [number, number, number];
  scale?: readonly [number, number, number];
  reverseTravel?: boolean;
}

type TableLookMotionRef = string | number | TableLookMotion | ReadonlyArray<string | number | TableLookMotion> | null | undefined;

interface TableLookHandle {
  dial: string;
  by?: readonly [number, number, number];
  at: readonly [number, number, number];
  motion?: TableLookMotionRef;
  shape?: string;
}

interface TableLookStand {
  type?: string;
  centre?: readonly [number, number, number];
  span?: number | readonly number[];
  pose: { x: number; y: number; z: number; tip: number; roll: number; turn?: number };
}

interface TableLookPiece {
  of: string;
  at: readonly [number, number, number];
  piece: number;
  size?: readonly [number, number, number];
  rod?: readonly [number, number];
  rings?: ReadonlyArray<readonly [number, number]>;
  line?: ReadonlyArray<readonly [number, number, number]>;
  radii?: readonly number[];
  radius?: number;
  depth?: number;
  inlet?: number;
  curvature?: number;
  undercut?: number;
  arch?: ReadonlyArray<readonly [number, number, number, number?, number?]>;
  side?: number;
  outline?: ReadonlyArray<readonly [number, number]>;
  thickness?: number;
  edge?: number;
  spiral?: number | TableLookSpiralSpec;
  group?: number;
  axis?: string;
  angle?: number;
  turn?: number;
  offset?: number;
  mount?: { x?: number; y?: number; z?: number; turn?: number; tip?: number; roll?: number };
  motion?: TableLookMotionRef;
  colour?: string | readonly [number, number, number] | null;
  holder?: boolean;
  stretch?: boolean;
  bloom?: TableLookMotion;
  until?: number;
  flat?: number | readonly number[];
  glow?: string | TableLookMotion;
}

interface TableLookDescription {
  stand?: TableLookStand | null;
  path?: ReadonlyArray<readonly [number, number, number, number]>;
  draw: readonly TableLookPiece[];
  motions: Readonly<Record<string, TableLookMotion>>;
  handles: readonly TableLookHandle[];
  wear?: Readonly<Record<string, TableLookWear>>;
  outlets: ReadonlyArray<readonly number[] | undefined>;
  frames?: ReadonlyArray<readonly number[]>;
  play?: { kind: string; player?: string } | null;
}

type TableVec3 = [number, number, number];
interface RoomMeshData { v: number[]; i: number[]; transient?: boolean; }
interface StandTransformOpts {
  x?: number; y?: number; z?: number; turn?: number; tip?: number; roll?: number;
  size?: number | TableVec3 | number[]; glow?: number;
}
interface StandShapeKit {
  box(w: number, h: number, d: number, edge?: number): RoomMeshData;
  tube(points: ReadonlyArray<readonly [number, number, number]>, r: number, sides?: number): RoomMeshData;
  lathe(rings: ReadonlyArray<readonly [number, number]>, sides?: number): RoomMeshData;
  turn(a: number): Float32Array;
  join(...list: Array<[RoomMeshData, Float32Array?]>): RoomMeshData;
}
interface StandDrawPen {
  part(name: string, material: string, colour?: string | readonly [number, number, number] | null, o?: StandTransformOpts): void;
  in(o: Pick<StandTransformOpts, 'x' | 'y' | 'z' | 'turn' | 'tip' | 'roll'>, fn: () => void): void;
}
interface StandThingArg {
  still: boolean;
  secs: number;
  px: number;
  told: number[];
  lies: Array<[number, number, number]>;
  v(id: string): number;
  eased(i: number): number;
  more(i: number): number;
  detached?(form: number): number;
  action?: { notes: number[]; touching: boolean } | null;
  channels?: number[] | null;
}
interface StandGripRaw {
  at: TableVec3;
  by?: readonly [number, number, number] | undefined;
  dial?: string;
  part?: number;
  along?: number;
  lies?: number;
  way?: (f: number) => TableVec3;
  r?: number;
}

declare const DESCRIPTION: TableLookDescription;
declare const S88TablePlayMap: {
  bind(play: { kind: string; player?: string }): { play: { kind: string; player?: string } };
} | undefined;
declare function S88TableLook(name: string, look: {
  ends: { out: ReadonlyArray<readonly number[] | undefined> };
  frames?: ReadonlyArray<readonly number[]> | undefined;
  play?: { kind: string; player?: string } | null | undefined;
  members: boolean;
  shapes(K: StandShapeKit): Record<string, RoomMeshData>;
  more(K: StandShapeKit, name: string): RoomMeshData | null;
  moving: ((t: StandThingArg) => boolean) | undefined;
  draw(P: StandDrawPen, t: StandThingArg): void;
  piece(P: StandDrawPen, b: { parts: number; form: string }, t: StandThingArg): void;
  grips(t: StandThingArg): StandGripRaw[];
}): void;
declare function carved(spec: { outline: ReadonlyArray<readonly [number, number]>; thickness: number; edge: number }, fine: boolean): RoomMeshData;
declare function spiralMesh(p: TableLookSpiralSpec, fine: boolean): { v: number[]; groups: [number[], number[], number[]]; area: number };
declare const spirals: Map<TableLookPiece, Array<{ v: number[]; groups: [number[], number[], number[]]; area: number }>>;
