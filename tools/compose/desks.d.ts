// The parts of the headless host and the gesture harness used by the rehearsal desks.
declare const __dirname: string, __filename: string;
type DeskArgs = Record<string, string | number | boolean | object>;
type DeskPoint = { x: number; y: number };
type DeskRect = { left: number; top: number; width: number; height: number };
type DeskKeys = { shiftKey?: boolean; altKey?: boolean; metaKey?: boolean; ctrlKey?: boolean; button?: number };
type DeskPointer = DeskPoint & DeskKeys & { clientX: number; clientY: number };
type DeskPlace = { bar: number; t?: number; lane?: string; val?: number; on?: number; end?: string; part?: number; loop?: number; parts?: boolean };
interface DeskTarget<T> {
  box(): DeskPoint & { w: number; h: number };
  point?(q: T): DeskPoint | null;
  place?(p: DeskPoint): object;
  down?(e: DeskPointer): void;
  move?(e: DeskPointer): void;
  up?(e: DeskPointer): void;
  twice?(e: DeskPointer): void;
  menu?(e: DeskPointer): void;
  scroll?(x: number, y: number): void;
  pinch?(by: number, p: DeskPoint): void;
}
interface DeskHand {
  things: string[];
  log: {on: string; hand?: string}[];
  clear(): void;
  put<T>(name: string, target: DeskTarget<T>): () => void;
  reach(name: string, point?: object): void;
  press(name: string, point?: object, keys?: DeskKeys): unknown;
  twice(name: string, point: object): unknown;
  rest(name: string, point?: object): unknown;
  drag(name: string, a: object | number | undefined, b: object | number | undefined, keys?: DeskKeys, via?: object[]): unknown;
  saw<T>(motion: object, act: () => T): T;
  friction(log: DeskHand['log']): unknown;
}
interface DeskNote { n: number; s: number; l: number; v: number; o?: number }
interface DeskPattern { name: string; len: number; notes: DeskNote[]; mangles: unknown[]; lanes: unknown[] }
interface DeskLfo {
  shape:number; depth:number; div:number; phase:number; pts:[number,number,number][]; steps:number[];
}
interface DeskPatch { name: string; strip?: { level: number }; cut: number; lfo: DeskLfo[]; mod: {src:number;dst:string}[] }
interface DeskTrack {
  name: string; level: number; pan: number; out: number; mode: number; sends: number[];
  kit: DeskPatch[]; patch: DeskPatch; patterns: DeskPattern[]; clips: {at:number;media:number;len:number;from:number}[];
}
interface DeskSong {
  name: string; bpm: number; swing: number; tempo:{bpm:number}[]; tracks: DeskTrack[]; buses: {level: number}[];
  scenes: {id: string; name: string; pats: number[]}[]; sections: {scene: string; bars: number}[];
  tapeTable: {name: string; bars: number; lock: string};
}
interface DeskSession {
  H: HeadlessHarness;
  C: { hand: DeskHand; exec(id: string, args?: object, options?: object): unknown;
    get(id:string):unknown; can(id:string, args?:object):boolean; when?(id:string, args?:object):boolean;
    whyNot(id:string, args?:object):string;
    help?: { friction(): unknown; find(text: string): unknown; next(o?: { most?: number }): { command: string }[] };
    run(id: string, args?: object): Promise<{ok: boolean; why?: string; gave?: object}> };
  M: {song: DeskSong; initSong(n: number): DeskSong; patch(data: object): DeskPatch; newId(): string;
    tempoMap(s:DeskSong):object; tempoAt(s:DeskSong, step:number):number;
    takes:object[]; lfo(o?:object):DeskLfo; lfoShapeAt(shape:number,p:number,l?:DeskLfo):number;
    lfoPoints(points:number[][],p:number):number; lfoPicture(l:DeskLfo,cycles:number,pts:number):number[];
  };
  song(): DeskSong;
  log: {id: string; wrote: boolean}[];
  next(): {command:string; args:object; ask?:string[]; why:string}[];
  run(id: string, args?: object): Promise<{ok: boolean; why?: string; said?: string; gave?: unknown; try?: string}>;
}
type DeskThing = { kind: string; slot: number; x: number; y: number; pins?: unknown[]; turn?: number };
type DeskTable = { things: DeskThing[]; strings: [number, number, number, number, number, number][] };
type DeskPreset = { id: string; name?: string; title?: string };
type DeskAction = { command: string; word: string; args: DeskArgs };
type DeskStroke = {s: number; v: number};
interface DrumSpace {
  place(x: number, y: number): {s: number; n: number};
  point(s: number, n: number): DeskPoint | null;
  hit(q: {s: number; n: number}): unknown;
  under: unknown; x: unknown; rowOf: unknown; drag: unknown; louder: unknown;
  lasso(e: DeskPointer, where: (e: DeskPointer) => {s:number; n:number}, pick: (ids:number[]) => void, was: number[], still: boolean): void;
  hold(o: object): void; off?: {move?(e: DeskPointer): void}; letGo(): ((e: DeskPointer) => void) | undefined;
}
interface DeskHost {
  S88: DeskSession['M'];
  S88Plain: object;
  S88App: {
    tabletop(): DeskTable; tapeTables: DeskPreset[]; nav: {bars?(by: number): void};
    U: {pad: number; track: number; page: string; roll: {tool: number; snap: number; sel: number[]; fold: number; selKey: string; zoom: {drum?: DeskPoint}; editCell?: object}};
    padStrip(tr: DeskTrack, n: number): {level: number};
    setSong(s: DeskSong & {id:string}, name: string, options: object): void;
  };
  S88Tabletop: { START: DeskPreset[]; THINGS: DeskPreset[]; called(t:DeskTable, x:DeskThing): string;
    trains(t:DeskTable): Record<number,{root:number}>; at(t:DeskTable, slot:number): DeskThing;
    rim(x:DeskThing): number; value(x:DeskThing, key:string): number;
    kind?(id: string): { id: string; pins?: boolean; outs?: string[]; ins?: string[]; dials?: unknown[] } };
  S88L10n: {t(id: string): string};
  S88Host: {say(...args:unknown[]): void};
  S88Phrase: {name(n:number): string};
  S88Edits: { sceneOf(s:DeskSong,k:number): DeskSong['scenes'][number] | undefined; gridLength(p:DeskPattern, drum:boolean): number; padLength(p:DeskPattern,n:number): number };
  S88Ops: {clone<T>(x:T):T};
  S88Doc: {load(song: DeskSong): boolean};
  S88Piece: {notes(s:DeskSong, t:number, from:number, to:number): {s:number; n:number}[]};
  S88Schema: {readSong(s: DeskSong): DeskSong};
  S88L: {loadPresets(id:'kits'): {name:string;kit:DeskPatch[]}[]};
  S88DawNoteDrums: {
    fit(o:object): DeskPoint; highOf(o:{v:number}): number; laneAt(y:number,h:number):number;
    stroke(notes:DeskNote[],a:DeskStroke,b:DeskStroke,chosen:number[],pad:number):object[];
    row(n:number,o:object): (DeskAction | '-')[]; lengths(o:object): (DeskAction & {bars:number})[];
    over?(n:number): [DeskAction, DeskAction];
  };
  S88DawNoteSpace: { (o:object): DrumSpace; rowsOf(o:object): {rows:number[]} };
  S88DawNoteHands(o:object): (options:object) => {down(e: DeskPointer & {touch:boolean},q:object,hit:unknown,phone:boolean):void};
}
type DeskRoomPoint = [number, number];
type DeskRoomPosition = [number, number, number];
interface DeskRoomRect { x: number; y: number; w: number; h: number }
interface DeskRoomCell extends DeskRoomRect { id: string; command?: string; presetId?: string }
interface DeskRoomTab extends DeskRoomRect { id: string; index?: number }
interface DeskRoomPager { page?: number; pageCount?: number; next?: DeskRoomRect; prev?: DeskRoomRect }
interface DeskRoomTrayLayout {
  x: number; y: number; w: number; h: number;
  cells: DeskRoomCell[]; tabs: DeskRoomTab[]; controls: DeskRoomCell[];
  pager?: DeskRoomPager; closeBtn?: DeskRoomRect; pageCount?: number;
}
interface DeskRoomPanelLayout {
  w: number; h: number; pageCount: number;
  items: (DeskRoomRect & { id: string; name?: string; command?: string })[];
  tabs: (DeskRoomRect & { index: number; title?: string })[];
  headButtons: (DeskRoomRect & { id: string })[];
}
interface DeskRoomToken { id: string; cx: number; cy: number }
interface DeskRoomPlateRect extends DeskRoomRect { slot: number }
interface DeskRoomPlacing { x: number; y: number; buttons: (DeskRoomRect & { id: string })[] }
interface DeskRoomHud {
  ringSlot(): number;
  closeRing(): void;
  plateRects(): DeskRoomPlateRect[];
  placing(): DeskRoomPlacing | null;
  isModal(): boolean;
}
interface DeskRoom3D {
  all(fast?: boolean): void;
  middle(id: string): [number, number, number, number] | null;
  at(p: DeskRoomPosition): DeskRoomPosition;
  floor(x: number, y: number): DeskRoomPoint | null;
  pick(x: number, y: number, r?: number): { id: string } | null;
  state: { goal?: object | null; view: { x: number; y: number; d: number; yaw: number; pitch: number } };
}
interface DeskRoomPage { room: DeskRoom3D; hud: DeskRoomHud }
interface DeskRoomRuntime extends DeskHost {
  S88Table: { mount(el: object, host: object): void; stop(): void; readonly page: DeskRoomPage | null };
  S88TapeRoom: { feed: () => { now(): object; map(): void; barks(): void; end(): void } };
  S88HudTray: { layout(ui: object, vp: { w: number; h: number }, T: object, C: object, starts?: object | null, extras?: object): DeskRoomTrayLayout };
  S88HudPanel: {
    specFor(kind: object, thing: object, T: object, ctx: object): object;
    layout(spec: object, vp: { w: number; h: number }, page: number): DeskRoomPanelLayout;
  };
  S88HudRing: {
    actionsFor(thing: DeskThing, T: object, C: object, A: object): object[];
    layout(actions: object[], cx: number, cy: number, vp: { w: number; h: number }, open?: number): DeskRoomToken[];
  };
}
