// LO-RES (ui/os/lores): V.lo, the phone surface's namespace. lo-kit.js builds its widgets, lo-frame.js its frame, its
// pages' registry and its sheets, each lo-<page>.js adds a page (LO.add) and what it shares, lo-parity.js the routes.
// Every file of ui/os/lores is in tsconfig.json's strict list (2026-12-11), and S88LoRes names every member: a page's
// file that shares something new names it here.

/** a view of a LO-RES page: its key, its name on the header, the commands it reaches */
interface LoView {
  key: string; name: string; covers?: string[]; tip?: string; icon?: string | null;
  /** the kind of track it wants ('drum', 'mono', 'pitched') */
  track?: string;
  /** reached from a button of its parent view, not a tab of the header */
  linked?: boolean; parent?: string;
  /** its tab's width on the header (K.cols) */
  w?: number | string;
}
/** a LO-RES page (LO.add): the HI-RES page it stands for, its views, the commands it reaches, how it is drawn */
interface LoPage {
  key: string; name: string; icon: string; tip?: string;
  /** 'more': a card of MORE; else the page is a tab itself */
  tab?: string;
  hi?: string | null;
  views?: LoView[];
  covers?: string[];
  draw(r: Rect, p: LoPage): void;
}
/** a tab of the bar at the bottom */
interface LoTab { key: string; name: string; icon: string; hi: string | null; tip: string }
/** a choice of LO.pick, a row of a sheet's list: a string is its label */
interface LoOpt { value?: number | string; disabled?: boolean; tip?: string; group?: string; label: string; hint?: string; icon?: string | null; col?: Colour; leads?: string[] | null; art?: any }
/** a row of LO.list: a caption (head), or a choice that runs its command (or act) */
interface LoItem {
  thumbnail?: () => RgbaCanvas | null;
  head?: string; label?: string; short?: (() => string | null | undefined) | null; hint?: string; icon?: string | null; col?: Colour; on?: boolean;
  disabled?: boolean; cmd?: string; cmds?: string[]; args?: CommandArgs; leads?: string[] | null; tip?: string; art?: any;
  act?: () => void; dbl?: (() => void) | null;
}
interface LoListOpts { reveal?:number; headInk?: Colour; per?: number; state?: FingerScroll; after?: (it: LoItem) => void }
interface LoScrollOpts { state?: FingerScroll; snap?: number; tip?: string; page?: number }
/** what a sheet shows: its title and its rows */
interface LoSheetDef { per?: number; title: string; items: LoItem[] }
/** a value's hooks for the number pad and the long press's card (TYPE, RESET): a region's own */
interface LoValueHooks {
  get: () => number; set: (v: number) => void; min: number; max: number; def?: number; step?: number;
  fmt?: ((v: number) => string) | null; dest?: RouteDest | null; tip?: string;
  /** a typed text as the value, in the field's own units (else parseFloat) */
  parse?: ((t: string) => number) | null;
}
/** a value control's binding (C.bind's, and a label) */
interface LoNumOpts {
  pixelsPerStep?: number;
  get: () => number; set: (v: number) => void; min: number; max: number; def?: number; step?: number;
  fmt?: ((v: number) => string) | null; dest?: RouteDest | null; label?: string | null; tip?: string; cmd?: string; args?: CommandArgs;
  disabled?: boolean;
  /** a typed text as the value, in the field's own units */
  parse?: ((t: string) => number) | null;
  /** named places to pick from, not a number to type (a tap opens the list) */
  picks?: { v: number; label: string }[];
}
/** a choice (LO.pick): its command, its name, its choices (else the command's) */
interface LoPickOpts { cmd: string; showIcon?: boolean; args?: CommandArgs; label?: string | null; opts?: (string | LoOpt)[]; fmt?: ((v: number) => string) | null; leads?: string[] | null }
/** a cell of a form's row: one of a bar, a number, a choice, a field, a button, a drawing, a label */
interface LoCell {
  showIcon?: boolean;
  bar?: string; num?: string; pick?: string; field?: string;
  btn?: ButtonOpts;
  draw?: (x: number, y: number, w: number, h: number) => unknown;
  args?: CommandArgs; label?: string | null; col?: Colour;
  /** more for the control's binding (a format, a range) */
  o?: Record<string, any>;
  opts?: (string | LoOpt)[]; fmt?: ((v: number) => string) | null;
  max?: number; upper?: boolean;
  /** its width in a row (K.cols: px or '2fr') */
  w?: number | string;
}
/** a row of a form: a caption, a line of words, cells side by side, or a cell of its own (h: its height; wide: never paired) */
interface LoRow extends LoCell {
  indent?: number; art?: any;
  head?: string; text?: string | number | null; row?: (LoCell | null | undefined | false)[]; h?: number; wide?: boolean;
  /** (the words as last wrapped: the form's own) */
  _l?: string[]; _w?: number; _s?: string | number | null;
}
type LoRows = (LoRow | null | undefined | false | 0 | '')[];
/** a step of a path a finger follows: [command, args, the kind of track it is done on] */
type LoStep = (string | CommandArgs)[];
interface LoRoute { page: string; view: string | null }
interface LoParity { missing: string[]; stale: string[]; nothing: string[]; pages: string[]; features: string[]; routes: Map<string, LoRoute[]> }
interface LoTrackHeaderOpts { owner?: InsWhere; icon?: string; title?: string; col?: Colour; noMS?: boolean; line?: string; extra?: { id: string; w: number; o: ButtonOpts }[] }

interface S88LoApi {
  stepFlag(cmd:string):number;
  stepPrompt(goal:NonNullable<ReturnType<HelpApi['stepGoal']>>): {id:string;hint?:string;tool?:number};
  tutorial(x:number, y:number, w:number, h:number): boolean;
  // ----------------------------------------------------------------- lo-kit.js: the widgets
  /** commands LO-RES leaves out, and why; HI-RES's features and the LO-RES page that has each */
  EXCLUDE: Record<string, string>;
  FEATURES: Record<string, Record<string, string>>;
  /** the smallest target, a row of controls, the gap between two (logical px) */
  MIN: number; ROW: number; GAP: number;
  /** a form this wide puts two single values side by side */
  PAIR_W: number;
  btn(id: string, x: number, y: number, w: number, h: number, o: ButtonOpts): Region;
  fitCols(x: number, w: number, needs: number[], gap?: number): [number, number][];
  cut(s: unknown, w: number, f?: FontName): string;
  short(s: unknown, w: number, f?: FontName): string;
  padCaption(id:string,x:number,y:number,w:number,h:number,tr:Track,k:number,ink:Colour,mark?:string|null):void;
  name2(id: string, x: number, cy: number, w: number, s: unknown, c: Colour, o?: { one?: boolean }): void;
  title(x: number, y: number, w: number, s: string, c?: Colour): void;
  head(id: string, x: number, y: number, w: number, s: string, ink?: Colour): void;
  num(id: string, x: number, y: number, w: number, h: number, o: LoNumOpts): Region;
  faceRow(c: FaceControl, cmd: string, args: CommandArgs, max: number, def: number, col: Colour, value?:number): LoRow;
  bar(id: string, x: number, y: number, w: number, h: number, o: Bound<BarOpts, 'get' | 'set'>, label?: string | null, col?: Colour): Region;
  pick(id: string, x: number, y: number, w: number, h: number, o: LoPickOpts): Region;
  /** a command's choices and its value now, where the command itself does not say (copies: they move into the commands) */
  opts: Record<string, (args: CommandArgs) => (string | LoOpt)[]>;
  gets: Record<string, (args: CommandArgs) => number>;
  icons: Record<string, (label: string) => string | null>;
  getOf(cmd: string, args?: CommandArgs): number;
  optsOf(cmd: string, args?: CommandArgs): (string | LoOpt)[];
  innerW(r: Rect, contentH: number): number;
  scroller(id: string, r: Rect, contentH: number, draw: (y0: number, w: number) => void, o?: LoScrollOpts): FingerScroll;
  scrollBy(id: string, by: number): void;
  textW(r: Rect): number;
  form(id: string, r: Rect, rows: LoRows, o?: LoScrollOpts & { pair?: boolean; startRow?: number }): FingerScroll;
  controlRows(widgets:ScriptWidget[],prefix:string,scene?:boolean):LoRow[];
  pictureRows(d:PictureDraft,scene?:boolean):LoRow[];
  audRows(): LoRow[]; // (lo-kit.js: LOOP, its phrase, a row of keys)
  numpad(title: unknown, h: LoValueHooks): void;
  drawNumpad(): void;
  drawKeyboard(): void;
  drawMenu(): void;
  list(id: string, r: Rect, items: LoItem[], o?: LoListOpts): FingerScroll;
  look(f: () => void): void;
  /** the point of a cube to a place (0..127 each), its three bound values in one undo */
  cubeJump(desc: CubeDesc, at: number[]): void;
  /** LO-RES's one cube screen (docs/HIG.md 13): the cube bare, its named places, REC, WANDER (and the view), as rows of a form */
  cube(id: string, desc: CubeDesc, o?: { edit?: boolean, h?: number, cols?: number, places?: LoCubePlace[], mark?: (at: number[]) => void, views?: boolean, after?: LoRow[] }): LoRow[];
  /** a hold on operator k's named place: the place added to the path walked (none: a path from the point) */
  markPath(k: number): (at: number[]) => void;
  /** the sound's paths as a row: walk one, stop it, CLEAR, RETRACE (cube id's trail) */
  pathRow(k: number, id: string, col: Colour): LoRow;

  // ----------------------------------------------------------------- lo-frame.js: the frame, the pages, the sheets
  /** the page's rect; the grid (logical px) */
  R: Rect;
  readonly W: number; readonly H: number; readonly TABY: number;
  TOP: number;
  WIDTHS: number[]; HEIGHTS: number[];
  fitWidth(aspect: number): number;
  fitHeight(aspect: number): number;
  /** the grid the host or the page chose ({w, h, d}); null: what the window's shape holds */
  grid: { w?: number; h?: number; d?: number } | null;
  gridQuery(search: string | null | undefined): { w: number; h: number; d: number } | null;
  phoneBox(): boolean;
  pages: LoPage[];
  add(p: LoPage): LoPage;
  page(key: string | null | undefined): LoPage | undefined;
  TABS: LoTab[];
  cards(): LoPage[];
  kindOk(kind: string | null | undefined): boolean;
  viewsOk(p: LoPage): LoView[];
  viewOf(key: string): string | null;
  viewBtn(id: string, x: number, y: number, w: number, key: string): void;
  pageFor(hi: string): string | null;
  openStudio(id:string):void;
  go(key: string): void;
  goTab(tab: string): void;
  /** PLAY's sets of three bars: [name, V.PERF's keys, what it says] */
  SETS: [string, string[], string][];
  setOk(v: number): boolean;
  step(d: number): void;
  header(r: Rect, p: LoPage, o?: { right?: number; title?: string }): Rect;
  SHEETS: Record<string, (s: LoSheet) => LoSheetDef>;
  sheetDef(s: LoSheet): LoSheetDef | undefined;
  patternActions():LoItem[];
  patternUses(places?:PatternPlace[]):{cmd:string;args:CommandArgs;label:string;icon:string;tip:string};
  newNotes(): LoItem[];
  tipOf(h: { tip?: string; cmd?: string } | null | undefined): string;
  touchWords(s: unknown): string;
  /** the pointer of the last press ('touch', 'mouse', 'pen') */
  pointer?: string;
  targetLint(from?: number): void;
  query(search: string | null | undefined): boolean | null;
  phone(w: number, h: number, coarse: boolean): boolean;
  ios(nav: { userAgent?: string; maxTouchPoints?: number } | null | undefined): boolean;
  startMode(): boolean;
  /** draws LO-RES's frame; false when it is off */
  frame(): boolean;

  // ----------------------------------------------------------------- lo-parity.js: the routes
  /** the frame's own commands */
  FRAME: string[];
  routes(): Map<string, LoRoute[]>;
  excluded(id: string): boolean;
  parity(): LoParity;
  navTo(key: string, view?: string | null): LoStep[];
  /** what a finger does before a command can run */
  PATHS: Record<string, LoStep[]>;
  pathOf(id: string): LoStep[] | null;

  // ----------------------------------------------------------------- what a page shares with the others
  /** lo-play.js */
  trackHeader(x: number, y: number, w: number, h: number, o?: LoTrackHeaderOpts): void;
  perfBar(id: string, t: number, k: string, x: number, y: number, w: number, h: number, o?: { master?: boolean; label?: string; col?: Colour }): Region | null;
  patternChips(x: number, y: number, w: number, h: number): void;
  smoothNow(): string;
  /** lo-notes.js */
  rowsOf(pat: Pattern): number[];
  mangleRows(mg: Mangle[], at: { op?: number }, idp: string): LoRow[];
  /** lo-sound.js */
  soundEnvRows(where: string, k: number, e: Partial<Env>): LoRow[];
  /** lo-voice.js */
  VOICE_VIEWS: (LoView & { covers: string[] })[];
  voiceView(r: Rect, p: LoPage, v: string | null): boolean;
  /** lo-paint.js */
  paintView(b: Rect): void;
  PAINT_COVERS: string[];
  /** lo-motion.js: VID's MOTION and SOLID views (lo-vid.js adds them), the commands each covers */
  motionView(b: Rect, solid: boolean): void;
  MOTION_COVERS: string[]; SOLID_COVERS: string[];
}
/** LO-RES on the screen (V.lo, ui/os/lores/): its pages, its frame, the mode it starts in */
interface S88LoRes extends S88LoApi {}
/** a named place of LO.cube, a big button: a tap goes to at, or runs its own command (a track chosen, a scene added) */
interface LoCubePlace { name: string; at: number[]; cmd?: string; args?: CommandArgs; tip?: string; short?: string }
/** a page's own helper: a button as a cell of a form (its command, its args, its label, its icon, more for the button) */
type LoBtnCell = (cmd: string, args: CommandArgs, label?: string | null, icon?: string | null, o?: ButtonOpts) => LoCell & { btn: ButtonOpts };
