// hires-a's members of the app (S88App) and the screen (S88V), for TypeScript's checker. Not loaded by the page.
// The members its files define: hires/pages/v-notes.js, hires/pages/v-table.js, hires/pages/v-sound.js, hires/pages/v-mix.js, hires/pages/v-vid.js, hires/pages/v-perform.js.

// ---- v-notes.js
/** a note as the schema keeps it: every field set */
type HiNote = Note & { l: number; v: number; p: number; c: number; r: number; o: number; g: number; a: number };
/** a pattern as the schema keeps it */
type HiPattern = Omit<Pattern, 'notes'> & { notes: HiNote[] };
/** a song as the schema keeps it: its key, scale and scene */
type HiSong = Song & { key: number; scale: string; curScene: number };
/** a box on a grid: x, y, w, h */
type HiBox = [number, number, number, number];
/** where a SUB (or the box it is becoming) is on a grid, or null when it is not in view */
type HiBoxOf = (u: SubRect) => HiBox | null;
/** a grid's rows, for a SUB's grips: the top, the pitch, how many, the note of a row, and whether notes go down */
interface HiSubRows { y0: number; rh: number; n: number; note(r: number): number | undefined; down: boolean }
/** a grid as the SUBs' grips see it: the SUB's box, the grid's clip, the steps' origin and width, its rows (none: the STEPS) */
interface HiSubGeo { box: HiBoxOf; clip: HiBox; gx: number; sw: number; rows: HiSubRows | null }
/** where a mangle chain is: the pattern's ({}), or an operator's ({ op: k }, SOUND's MANGLE tab) */
interface HiMangleAt { op?: number }
/** the strip's settings a row each (a narrow panel), down to bottom */
interface HiMangleStripOpts { rows?: boolean; bottom?: number; wide?: number }

// ---- v-perform.js
/** a PERFORM bar (V.perfBarOpts): its look, its command (args with value, final and smooth) and its right-click */
interface HiPerfBar {
  id?: string; col?: Colour; label?: string; fmt?: ((v: number) => string) | null; lane?: boolean; dest?: RouteDest | null; tip?: string;
  cmd: string; args: CommandArgs; menu?: ((x: number, y: number) => void) | null;
}
/** a track's PERFORM cell (V.perfCell): idp the id's prefix ('pf' on PERFORM, 'mx' on MIX) */
interface HiPerfCellOpts { idp?: string; col?: Colour; label?: string; fmt?: ((v: number) => string) | null }

// ---- v-mix.js
/** a column of MIX (A.mixCols' and the + TRACK beside them): a track's strip, a pad's, a GROUP's */
interface HiMixLay extends MixCol { addTrack?: boolean }
/** an insert slot of a track: where a dragged insert comes from or lands */
interface HiInsAt { t: number; slot: number }
/** the strips' rows (v-desk.js draws the pad and GROUP strips to them) */
interface HiMixStrip { BAR: number; ROW: number; CAP: number; TOP: number; compact: boolean }

// ---- v-vid.js
/** a clip's card as fields (CLIPS and LIBRARY): each field's command, and the key CAT. NO. is kept under */
interface HiClipCardIds { name: string; note: string; title: string; year: string; cat: string; catKey: string; licence: string }

// ---- v-sound.js
/** an envelope's place (V.envBox, the env.value command): an operator's, the mod envelope, a TABLE operator's MORPH */
type HiEnvWhere = 'op' | 'menv' | 'morph';
/** MORPH (14.8), for LO-RES's SOUND: the modes, the axes, an operator's mode, envelope, axes' drivers and names */
interface HiMorph {
  MODES: S88AppApi['soundParts']['MORPH_MODES'];
  AXES: S88AppApi['soundParts']['AXES'];
  mode: S88AppApi['soundParts']['morphMode'];
  envOf: S88AppApi['soundParts']['morphEnvOf'];
  /** the axis a new MORPH envelope moves */
  axisFor(op: Operator): string;
  drivers: S88AppApi['soundParts']['axisDrivers'];
  axisName(op: Operator, a: number): string;
  /** the operator's table's dimensions (a set of one row: [n, 1, 1]) */
  dims(op: Operator): number[];
}

// ---- v-table.js
/** a picture of a set (V.tableLo): the set, its dimensions, the TABLE operator, whether it plays the set, where it reads */
type HiTableView = (set: TableSetView, d: number[], op: Operator, plays: boolean, live: number[], x: number, y: number, w: number, h: number) => void;
/** GRID's options: its ids' prefix, no leg times (LO-RES), the Z bar's height, the well's left margin */
interface HiTableGridOpts { id?: string; noTimes?: boolean; zH?: number; left?: number }
type HiTableParts = S88AppApi['tableParts'];
/** TABLE's pictures and helpers, for LO-RES's TABLE (V.tableLo) */
interface HiTableLo {
  harmonics(f:ArrayLike<number>):number[];
  sets: HiTableParts['sets']; curSet: HiTableParts['curSet']; curOp: HiTableParts['curOp']; dimsOf: HiTableParts['dimsOf'];
  isCube: HiTableParts['isCube']; axesOf: HiTableParts['axesOf']; axisName: HiTableParts['axisName']; playsSet: HiTableParts['playsSet'];
  morphOf: HiTableParts['morphOf']; fCoord: HiTableParts['fCoord']; build: HiTableParts['build']; paint: HiTableParts['paint'];
  stagePoint: HiTableParts['stagePoint']; fromXYZ: HiTableParts['fromXYZ']; editable: HiTableParts['editable'];
  LOOPS: HiTableParts['LOOPS']; SHAPES: HiTableParts['SHAPES']; TOOLS: HiTableParts['TOOLS'];
  /** where the operator reads now: the engine's, else the morph played here */
  livePos(op: Operator, d: number[]): number[];
  /** the set as a cube (K.cube): its description for a view, the same on HI-RES CUBE and LO-RES CUBE */
  cubeDesc(set: TableSetView, d: number[], op: Operator, plays: boolean): (view: CubeViewName) => CubeDesc;
  waterfall: HiTableView;
  grid(set: TableSetView, d: number[], op: Operator, plays: boolean, live: number[], x: number, y: number, w: number, h: number, o?: HiTableGridOpts): void;
  /** a wave, a point a logical pixel */
  wave(f: ArrayLike<number>, x: number, y: number, w: number, h: number, c: Colour, wd: number): void;
}

interface S88AppApi {
}
interface S88ScreenApi {
  pixelView(d:PixelDraft,frame:PixelFrame,x:number,y:number,w:number,h:number):void;
  pixelChannel(plan:PixelPlan):ButtonOpts;
  draftControl(id:string,r:Rect,c:FaceControl,j:number,value:number,def:number,cmd?:'spl.voice'|'spl.picture'|'spl.effect'|'design.preview'|'design.setting'):void;
  effectScope(d:EffectDraft,x:number,y:number,w:number,h:number,held?:boolean):void;
  /** an effect's picture in the editor, measured from its code at its knobs; what of the box is left */
  effectPicture(read:S88EffectRead,values:number[],id:string,b:Rect,set:((k:number,v:number)=>void)|null):Rect;
  effectSettings(d:EffectDraft):{k:number;heading:string;control:FaceControl;value:number;def:number}[];
  effectButton(d:EffectDraft,dry:boolean):ButtonOpts;
  effectTip(d:EffectDraft):string;
  testInputs(d:EffectDraft):Array<Bound<SliderOpts,'get'|'set'>&{key:string,label:string}>;
  sideButton(d:EffectDraft):ButtonOpts;
  signalButton(d:EffectDraft):ButtonOpts;
  voiceScope(d:VoicePrint,x:number,y:number,w:number,h:number):void;
  voiceSettings(d:VoicePrint):{k:number;heading:string;control:FaceControl;value:number}[];
  titleField(id:string,d:PixelDraft,x:number,y:number,w:number,h:number):void;
  pixelSettings(d:PixelDraft):{j:number;opts?:string[];fmt?:(v:number)=>string;control?:FaceControl;heading?:string;min:number;max:number;label:string;tip:string;get:()=>number;set:(v:number)=>void}[];
  /** (os/hires/course-card.js) a course's card over any page; the roll's overlay while it shows its voices */
  courseCard(): void;
  courseStaff(score: NonNullable<ReturnType<typeof window.S88App.courseScore>>, x:number,y:number,w:number): void;
  rollOverlay(g: { X: (s: number) => number, Y: (n: number) => number | null, rh: number, sw: number }): void;
  /** DESIGN's GENRE DESIGN, drawn (hires/pages/v-design-genre.js): the genres to open, and the genre being designed */
  faceRows(controls: Record<number, FaceControl>, keys: number[]): { k: number; heading: string }[];
  faceValue(c: FaceControl, value: number, max: number): string;
  insertBadge(it: Insert): {name:string; icon:string; glyph:string; program:MicroProg | null; face:EffectFace | null};
  effectFace(p?: MicroProg | null): EffectFace | null;
  /** an SPL program's read (its face and compiled program), for its picture; null for none */
  effectRead(p?: MicroProg | null): S88EffectRead | null;
  effectControl(id: string, r: Rect, c: FaceControl, where: CommandArgs, def: number, col: Colour): void;
  scriptKeys(o:ScriptWidget, x:number, y:number, w:number, h:number):void;
  scriptLevels(view: ScriptPanel, x:number, y:number, w:number, h:number): void;
  scriptPreview(view: ScriptPanel, x: number, y: number, w: number, h: number): void;
  voiceKnobs(k: number): number[];
  voiceFace(id: string, k: number, x: number, y: number, w: number, col: Colour, link: boolean): number;
  pixelControl(id: string, r: Rect, ch: number, j: number, label: string): void;
  designGenre: { list(x: number, y: number, w: number, h: number): void; draw(x: number, y: number, w: number, h: number): void };
  /** SPL's code editor's colours by kind and its keys (v-design.js), for GENRE DESIGN's CODE too */
  splCode: { commandMenu(topic:ScriptTopic,x:number,y:number):void; icons(browse:(group:string)=>void, group:string): MenuItem[] };
  splFindOpts: TextOpts;
  designField(p: MicroProg, saved: string): {field: SplField; face: ReturnType<S88AppApi['designDraft']> | null};
  splField(mode: SplEditorMode, saved: string, previous?: SplIssue, preview?: (src: string, parsed: ReturnType<S88SplApi['parse']>) => SplIssue | null): SplField;
  scriptField(): SplField;
  // (v-notes.js)
  /** a mangle chain and the selected mangle's settings; returns the height it took past its first row */
  mangleStrip(tr: Track, list: Mangle[], x0: number, y0: number, w: number, at?: HiMangleAt, opts?: HiMangleStripOpts): number;
  /** the piano roll's steps in view, last drawn */
  rollVis: number;
  // (v-table.js)
  /** a track's cube, 16 x 16, and where its TABLE operator reads now; a click opens TABLE */
  cubeGlyph(t: number, x: number, y: number, id: string): void;
  tableLo: HiTableLo;
  // (v-sound.js)
  /** a set's cube for any page: its lattice, the wave at a place */
  cubeOfSet: { dims(name: string): number[]; read(name: string, d: number[], op?: Operator): (x: number, y: number, z: number) => CubeRead };
  /** an LFO's cube (a CUBE LFO): its set and where it stands; hands: the point dragged (MOD) */
  lfoCube(L: Lfo, k: number, hands?: boolean): CubeDesc;
  /** an oscillator's cube (K.cube) of the selected track's sound, operator k; wide: EXPAND's */
  opCube(op: Operator, k: number, x: number, y: number, w: number, h: number, tabbed?: boolean, bar?: boolean): void;
  /** an oscillator's cube, described (v-sound.js): LO-RES SOUND draws the same */
  opCubeDesc(op: Operator, k: number, tabbed?: boolean): CubeDesc;
  /** PLACE's stage, described (v-place.js): LO-RES PLACE draws the same */
  placeCube(): CubeDesc;
  /** (v-mix.js) the insert's SETTING cube: its three settings a point, its automation a path; null where it has none */
  fxCube(a: InsWhere & { slot: number }): CubeDesc | null;
  /** an insert's PICTURE as its face: measured at its settings (where a path has them, playing), its handles its settings; null: the cube is its face */
  fxPicture(a: InsWhere & { slot: number }, id: string, o?: { touch?: number, expand?: string }, at?: number[]): PictureDesc | null;
  /** (v-chords.js) the harmony cube of progression p: the 24 triads, the sequence a path, HOME a mark, the moves as arrows */
  harmonyCube(id: string, x: number, y: number, w: number, h: number, p: number): void;
  /** the harmony cube of sequence p as K.cube takes it (LO-RES CHORDS draws it bare) */
  harmonyDesc(id: string, p: number): CubeDesc;
  /** SOUND's filter as a cube (CUT, RES, ENV; the envelope its path), null when FILTER is OFF or the face's cube is another */
  filterCube(pt: Patch): CubeDesc | null;
  /** (v-chords.js) the harmony cube's description for K.cube in song s: the lattice, its axes, each place read as its chord */
  harmonyLook(s: { key?: number, scale?: string }, rel: (pt: number[]) => number[]): CubeDesc;
  /** (v-notes.js) the rhythm cube's panel for the selected track's row: the cube and the feel under it */
  rhythmPanel(x: number, y: number, w: number, h: number): void;
  /** the pop-over open (U.pop) */
  pop: string | null;
  /** a pop-over (shared with TABLE), when it is the one open: body draws in it; returns its inside, or null */
  popover(id: string, x: number, y: number, w: number, h: number, title: string, body: (r: Rect) => void): Rect | null;
  /** an envelope: its picture (drag the corners) and its four fields */
  envBox(e: Env, id: string, x: number, y: number, w: number, h: number, col: Colour, where?: HiEnvWhere, k?: number): void;
  morph: HiMorph;
  /** ADDITIVE's sixteen partials as bars, drawn by dragging */
  partialsBox(op: Operator, k: number, x: number, y: number, w: number, h: number, tc: Colour): void;
  rsBox(op: Operator, k: number, x: number, y: number, w: number, h: number, tc: Colour): void; // (57.8: ADD RESYNTH kept)
  // (v-mix.js)
  MIX_STRIP: HiMixStrip;
  insertStrip(id:string,it:Insert,x:number,y:number,w:number,selected:boolean,remove?:boolean):void;
  /** a stage of a strip: its caption, a rule, a reading at the right */
  mixStage(id: string, x: number, y: number, w: number, s: string, right?: string): void;
  // (v-perform.js)
  perfBarOpts(cl: PerfCtl, o: HiPerfBar): BarOpts;
  /** the master volume as a bar (the transport row; MIX's MASTER) */
  masterBar(x: number, y: number, w: number, h: number, o?: { id?: string; label?: string }): void;
  perfCell(t: number, k: string, x: number, y: number, w: number, h: number, o?: HiPerfCellOpts): void;
  perfColHeads(x: number, y: number, w: number, h: number): void;
  perfSlideBar(x: number, y: number, w: number, area: Rect): void;
  perfRow(ti: number, x: number, y: number, w: number, h: number, base: number): void;
  /** RECORD, the play mode, SMOOTH, LATCH or HOLD; returns the height used */
  movesBlock(ix: number, yy: number, iw: number, compact?: boolean): number;
  perfPanel(x: number, y: number, w: number, h: number): void;
}

interface SplIssue { error?: string; line?: number }
interface SplField {
  goToLine(line:number):void;
  src: string; parsed: ReturnType<S88SplApi['parse']>; current: boolean; message: string; hint: string;
  draw(x: number, y: number, w: number, h: number): void;
}
