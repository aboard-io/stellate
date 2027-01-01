// STELLATE 88: shared declarations for ui/room/hud/*.js

// ---------------------------------------------------------------------------
// Core geometry, colour, and 3D rendering primitives
// ---------------------------------------------------------------------------

type HudColor = readonly [number, number, number];
type HudVec2 = readonly [number, number];
type HudVec3 = readonly [number, number, number];
type HudMark = readonly [number, string];

interface HudRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface HudViewport {
  w: number;
  h: number;
}

interface HudScreenBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface HudEmitTransform {
  x?: number;
  y?: number;
  z?: number;
  turn?: number;
  tip?: number;
  roll?: number;
  size?: number | readonly [number, number, number];
}

type HudEmitFn = (
  meshName: string,
  matName: string,
  col: HudColor | number[],
  t?: HudEmitTransform,
  glow?: number,
  tex?: WebGLTexture | null,
) => void;

interface HudPicture {
  tex: WebGLTexture | null;
  again(src: TexImageSource): void;
  drop(): void;
}

interface S88TapeRoomHudHook {
  active(): boolean;
  dim(): number;
  solids(): { world: RoomDrawRow[]; front: RoomDrawRow[] };
  placeBounds?(): [number, number, number, number] | null;
}

// ---------------------------------------------------------------------------
// Springs (ui/room/hud/springs.js)
// ---------------------------------------------------------------------------

type HudSpringPresetName = 'crisp' | 'plate' | 'lid' | 'ring' | 'lift' | 'fade';

interface HudSpringPreset {
  k: number;
  d: number;
}

interface HudSpring {
  x: number;
  v: number;
  to: number;
  k: number;
  d: number;
}

interface HudSpringBank {
  get(key: string, initial?: number, preset?: HudSpringPresetName | HudSpringPreset): HudSpring;
  aim(key: string, to: number, preset?: HudSpringPresetName | HudSpringPreset, impulse?: number): HudSpring;
  value(key: string, fallback?: number): number;
  step(dt: number, reduced?: boolean): boolean;
  active(): boolean;
  snap(s: HudSpring, value: number): HudSpring;
  drop(key: string): void;
  clear(): void;
}

interface S88HudSpringsApi {
  PRESETS: Record<HudSpringPresetName, HudSpringPreset>;
  make(value?: number, preset?: HudSpringPresetName | HudSpringPreset): HudSpring;
  step(s: HudSpring, dt: number, reduced?: boolean): boolean;
  aim(s: HudSpring, to: number, impulse?: number): HudSpring;
  snap(s: HudSpring, value: number): HudSpring;
  settled(s: HudSpring): boolean;
  bank(): HudSpringBank;
}

// ---------------------------------------------------------------------------
// Procedural studio foley (ui/room/hud/sound.js)
// ---------------------------------------------------------------------------

type HudSoundMaterialName =
  | 'brass'
  | 'nickelSilver'
  | 'springSteel'
  | 'aluminium'
  | 'walnut'
  | 'birchPly'
  | 'damperFelt'
  | 'ivorySubstitute'
  | 'blackLacquer'
  | 'card';

type HudSoundMaterialSpec = readonly [number, number, number, number, number];

interface HudSoundOpts {
  enabled?: boolean;
  isSilent?(): boolean;
  isPlaying?(): boolean;
  isRecording?(): boolean;
}

interface HudSoundLogEntry {
  kind: string;
  pan: number;
  at: number;
}

type HudEngineKnockFn = (kind: string, pan: number, level: number) => boolean | void;

interface HudSoundVoice {
  play(kind: string, pan?: number, intensity?: number): boolean;
  readonly enabled: boolean;
  setEnabled(v: boolean): void;
  setEngineKnock(fn: HudEngineKnockFn | null): void;
  recent(): HudSoundLogEntry[];
  off(): void;
}

interface S88HudSoundApi {
  MATERIALS: Record<HudSoundMaterialName, HudSoundMaterialSpec>;
  speedOf(name: string): number;
  lossAt(name: string, hz: number): number;
  decayOf(name: string, hz: number, scale?: number): number;
  make(opts?: HudSoundOpts): HudSoundVoice;
}

// ---------------------------------------------------------------------------
// Labels, calibrated materials, and texture cache (ui/room/hud/label.js)
// ---------------------------------------------------------------------------

interface HudMaterials {
  drawerFelt: HudColor;
  drawerBay: HudColor;
  drawerHover: HudColor;
  walnut: HudColor;
  walnutDark: HudColor;
  beech: HudColor;
  beechDark: HudColor;
  oxblood: HudColor;
  oxbloodBay: HudColor;
  oxbloodHover: HudColor;
  oxbloodShade: HudColor;
  champagne: HudColor;
  keyUp: HudColor;
  keyHover: HudColor;
  keyDown: HudColor;
  capIvory: HudColor;
  capHover: HudColor;
  capSkirt: HudColor;
  bakeliteWell: HudColor;
  bakeliteBat: HudColor;
  ringIvory: HudColor;
  ringIvoryOn: HudColor;
  ringRed: HudColor;
  ringRedOn: HudColor;
}

interface HudLightEnv {
  id: string;
  nl: number;
  nh: number;
  nv: number;
  sun: HudColor;
  lie: HudColor;
  seen: number;
  fill: number;
}

interface HudPalette {
  ink: string;
  muted: string;
  caseBg: string;
  brassTag: string;
  ivoryTag: string;
  paperBg: string;
  plateBg: string;
  plateInk: string;
  plateMuted: string;
  plateRule: string;
  plateBtn: string;
  darkInk: string;
  keyOnInk: string;
  blue: string;
  plateBlue: string;
  orange: string;
  plateOrange: string;
  rule: string;
}

interface HudBadgeOpts {
  align?: CanvasTextAlign;
  accent?: string;
  bg?: string;
  light?: boolean;
  ink?: string;
  highContrast?: boolean;
}

interface HudLabelCache {
  draw(
    key: string,
    contentSig: string,
    seenW: number,
    seenH: number,
    paint: (ctx: CanvasRenderingContext2D, w: number, h: number, pal: HudPalette) => void,
    highContrast?: boolean,
  ): HudPicture | null;
  badge(
    key: string,
    text: string,
    sub: string,
    seenW: number,
    seenH: number,
    opts?: HudBadgeOpts,
  ): HudPicture | null;
  shelfThumb(srcPath: string, onLoad?: () => void): HudPicture | null;
  shelfThumbCropped(srcPath: string, targetAspect: number, onLoad?: () => void): HudPicture | null;
  roomThumb(id: string, onLoad?: () => void): HudPicture | null;
  sweep(): void;
  clear(): void;
  end(): void;
  drop(key: string): void;
  size(): number;
  readonly ttl?: number;
}

interface S88HudLabelApi {
  FONT_FAMILY: string;
  MAX_TEX: number;
  HUD_MAT: HudMaterials;
  LIGHT_ENVS: readonly HudLightEnv[];
  sizeFor(seenW: number, seenH: number, dpr?: number): { w: number; h: number; scale: number };
  measure(text: string, sizePx?: number, weight?: number): { width: number; height: number };
  luminance(hex: string): number;
  contrastRatio(hexA: string, hexB: string): number;
  toneOf(linearRgb: HudColor | readonly number[], matKind?: string): string;
  toneHex(hex: string, lit?: number): string;
  litColourOf(linearRgb: HudColor | readonly number[], matKind?: string, env?: HudLightEnv): string;
  sentenceCase(text: string): string;
  palette(highContrast?: boolean): HudPalette;
  isPhone(): boolean;
  cache(room: TapeRoomInstance | null | undefined, opts?: { phone?: boolean; ttl?: number }): HudLabelCache;
  fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number): void;
  cropBoundsFromRgba(data: Uint8ClampedArray | null | undefined, w: number, h: number): HudRect;
  fitRectToAspect(rect: HudRect, targetAspect: number): HudRect;
}

// ---------------------------------------------------------------------------
// Controls: Slide, Switch, Choice (slide.js, switch.js, choice.js)
// ---------------------------------------------------------------------------

interface HudSlideEmitOpts {
  value: number;
  min?: number;
  max?: number;
  def?: number | null | undefined;
  hover?: boolean;
  active?: boolean;
  sound?: boolean;
}

interface HudSlideLabelOpts {
  name?: string;
  shown?: string;
  active?: boolean;
  focused?: boolean;
  dark?: boolean;
}

interface S88HudSlideApi {
  BLUE_DRAG: HudColor;
  ratio(value: number, min?: number, max?: number): number;
  valueFrom(rect: HudRect, u: number, min?: number, max?: number): number;
  hit(rect: HudRect, u: number, v: number): boolean;
  emit3d(emit: HudEmitFn, rect: HudRect, plateW: number, plateH: number, scale: number, opts: HudSlideEmitOpts): void;
  paintLabel(ctx: CanvasRenderingContext2D, rect: HudRect, pal: HudPalette, opts: HudSlideLabelOpts): void;
}

interface HudSwitchEmitOpts {
  on?: boolean;
  pos?: number;
  hover?: boolean;
}

interface HudSwitchLabelOpts {
  name?: string;
  on?: boolean;
  focused?: boolean;
  dark?: boolean;
}

interface S88HudSwitchApi {
  hit(rect: HudRect, u: number, v: number): boolean;
  emit3d(emit: HudEmitFn, rect: HudRect, plateW: number, plateH: number, scale: number, opts: HudSwitchEmitOpts): void;
  paintLabel(ctx: CanvasRenderingContext2D, rect: HudRect, pal: HudPalette, opts: HudSwitchLabelOpts): void;
}

interface HudChoiceRect extends HudRect {
  labelH?: number;
  lever?: boolean;
}

interface HudChoiceKeyRect extends HudRect {
  index: number;
  value: number;
  label: string;
}

interface HudChoiceEmitOpts {
  value: number;
  active?: boolean;
  hoverIndex?: number;
  focusIndex?: number;
  pressAt?: (index: number) => number;
}

interface HudChoiceLabelOpts {
  name?: string;
  focused?: boolean;
  dark?: boolean;
  marks?: readonly HudMark[] | null | undefined;
  value?: number | undefined;
}

interface HudChoiceKeyCapOpts {
  value: number;
}

interface S88HudChoiceApi {
  KEY_FRONT_Z: number;
  MIN_KEY_W: number;
  MIN_KEY_H: number;
  KEY_UP: HudColor;
  KEY_DOWN: HudColor;
  KEY_HOVER: HudColor;
  KEY_UP_MAT: string;
  KEY_DOWN_MAT: string;
  ORANGE_ON: HudColor;
  minWidthFor(marks: readonly HudMark[] | null | undefined): number;
  keyRects(rect: HudChoiceRect, marks: readonly HudMark[]): HudChoiceKeyRect[];
  heightFor(marksOrCount: readonly HudMark[] | number | null | undefined, w: number, labelH?: number, lever?: boolean): number;
  hit(rect: HudChoiceRect, marks: readonly HudMark[], u: number, v: number): number;
  leverValueFrom(rect: HudChoiceRect, marks: readonly HudMark[] | null | undefined, u: number): number;
  valueFor(marks: readonly HudMark[], index: number): number;
  activeIndex(marks: readonly HudMark[], value: number | null | undefined): number;
  emit3d(emit: HudEmitFn, rect: HudChoiceRect, marks: readonly HudMark[], plateW: number, plateH: number, scale: number, opts: HudChoiceEmitOpts): void;
  paintLabel(ctx: CanvasRenderingContext2D, rect: HudChoiceRect, pal: HudPalette, opts: HudChoiceLabelOpts): void;
  paintKeyCaps(ctx: CanvasRenderingContext2D, rect: HudChoiceRect, marks: readonly HudMark[], pal: HudPalette, opts: HudChoiceKeyCapOpts): void;
}

// ---------------------------------------------------------------------------
// Adjust plate (ui/room/hud/panel.js)
// ---------------------------------------------------------------------------

interface HudPanelControl {
  id: string;
  name: string;
  type: 'slide' | 'switch' | 'choice' | 'action' | 'status';
  shown: string;
  command?: string;
  lever?: boolean;
  value?: number;
  def?: number;
  min?: number;
  max?: number;
  unit?: string;
  hint?: string;
  marks?: readonly HudMark[] | null;
  part?: string;
  ofList?: readonly string[];
  stringIndex?: number;
  fxTrack?: number;
  fxSlot?: number;
  labTypes?: readonly string[];
}

interface HudPanelPlacedControl extends HudPanelControl, HudRect {
  _col?: number;
  _spanAll?: boolean;
}

interface HudPanelHeading extends HudRect {
  title: string;
  _col?: number;
  _spanAll?: boolean;
}

interface HudPanelHeadButton extends HudRect {
  id: string;
  label: string;
  command: string;
}

interface HudPanelTab extends HudRect {
  index: number;
  active: boolean;
  label: string;
  groups?: readonly string[];
}

interface HudPanelPage {
  firstGroup: string;
  groups: string[];
  headings: HudPanelHeading[];
  items: HudPanelPlacedControl[];
  height: number;
}

interface HudPanelGroup {
  title: string;
  items: HudPanelControl[];
}

interface HudPanelPreset {
  name: string;
  label: string;
}

interface HudPanelSpec {
  chooseInstrument?: string;
  slot: number;
  kind: string;
  title: string;
  about?: string;
  main?: string;
  wears: boolean;
  breaks?: boolean;
  hurts?: boolean;
  presets: HudPanelPreset[];
  groups: HudPanelGroup[];
  dialCount?: number;
  totalControls: number;
}

interface HudPanelLayout {
  phone: boolean;
  w: number;
  h: number;
  stableH: number;
  maxH: number;
  page: number;
  pageCount: number;
  pages: HudPanelPage[];
  dragRect: HudRect;
  headButtons: HudPanelHeadButton[];
  tabs: HudPanelTab[];
  headings: HudPanelHeading[];
  items: HudPanelPlacedControl[];
  hasChoices: boolean;
}

type HudPanelHit =
  | { kind: 'head'; id: string; button: HudPanelHeadButton }
  | { kind: 'drag' }
  | { kind: 'tab'; index: number }
  | { kind: 'control'; item: HudPanelPlacedControl; choiceIndex: number }
  | { kind: 'plate' };

interface HudPanelSpecCtx {
  table?: TableState | null;
  song?: Song | null;
  A?: S88AppApi | null;
  C?: S88CApi | null;
  LABS?: Record<string, unknown>;
  fxTrack?: number;
  worn?: ((slot: number) => { told?: readonly number[] } | null | undefined) | undefined;
  filmList?: ReadonlyArray<{ ref?: string; name?: string; slot?: number }>;
}

interface HudPanelUiState {
  hoverId?: string;
  hoverChoice?: number;
  dragId?: string;
  focusId?: string;
  focusChoice?: number;
  soundId?: string;
  spring?: (key: string, def: number) => number;
}

type HudThingLike = Pick<TableThing, 'slot' | 'kind' | 'x' | 'y' | 'turn'> & Partial<TableThing>;

interface S88HudPanelApi {
  MIN_TARGET: number;
  HEAD_H: number;
  TAB_H: number;
  TETHER_COL: HudColor;
  shortGroupLabel(title: string): string;
  specFor(kindDef: S88BenchKind, thingState: HudThingLike, T?: S88TabletopApi | null, ctx?: HudPanelSpecCtx): HudPanelSpec;
  layout(spec: HudPanelSpec, viewport: HudViewport | null | undefined, pageIndex?: number): HudPanelLayout;
  hit(lay: HudPanelLayout, u: number, v: number): HudPanelHit | null;
  paintFace(ctx: CanvasRenderingContext2D, w: number, h: number, pal: HudPalette, spec: HudPanelSpec, lay: HudPanelLayout, uiState?: HudPanelUiState): void;
  paintKeyOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, pal: HudPalette, lay: HudPanelLayout): void;
  emit3d(emit: HudEmitFn, lay: HudPanelLayout, scale: number, faceTex: WebGLTexture | null, keyTex: WebGLTexture | null, uiState?: HudPanelUiState): void;
}

// ---------------------------------------------------------------------------
// Mechanical action ring (ui/room/hud/ring.js)
// ---------------------------------------------------------------------------

interface HudRingAction {
  id: string;
  label: string;
  icon: string;
  accent: string;
  command: string;
  args: Record<string, unknown>;
}

interface HudRingToken extends HudRingAction, HudRect {
  index: number;
  cx: number;
  cy: number;
  anchorX: number;
  anchorY: number;
  angle: number;
}

interface HudRingCamPoint {
  x: number;
  y: number;
  z: number;
  scale: number;
}

interface HudRingUiState {
  dragId?: string;
  hoverId?: string;
  focusId?: string;
  highContrast?: boolean;
  spring?: (key: string, target: number) => number;
}

interface S88HudRingApi {
  MIN_TARGET: number;
  HEAD_SIZE: number;
  ENAMEL_IVORY: HudColor;
  ENAMEL_ACTIVE: HudColor;
  ENAMEL_RED: HudColor;
  ENAMEL_RED_ACTIVE: HudColor;
  actionsFor(
    thing: HudThingLike | null | undefined,
    T: S88TabletopApi | null | undefined,
    C: S88CApi | null | undefined,
    A: S88AppApi | null | undefined,
    stand?: S88TableStandInstance | null,
  ): HudRingAction[];
  layout(actions: readonly HudRingAction[], cx: number, cy: number, viewport: HudViewport | null | undefined, open?: number): HudRingToken[];
  hit(tokens: readonly HudRingToken[], px: number, py: number): HudRingToken | null;
  pickByDrag(tokens: readonly HudRingToken[], originX: number, originY: number, px: number, py: number): HudRingToken | null;
  emit3d(
    emit: HudEmitFn,
    tokens: readonly HudRingToken[],
    projectToCamera: (x: number, y: number) => HudRingCamPoint | null,
    labels: HudLabelCache | null | undefined,
    uiState?: HudRingUiState,
  ): void;
}

// ---------------------------------------------------------------------------
// Touring flight case & five studio objects (ui/room/hud/tray.js)
// ---------------------------------------------------------------------------

interface HudMiniFocus {
  box: readonly [number, number, number, number, number, number];
  yaw: number;
  tilt: number;
  crop: StandMiniCrop;
}

interface HudMiniFit {
  mx: number;
  my: number;
  mz: number;
  sc: number;
  yaw: number;
  tilt: number;
  crop: StandMiniCrop | null;
  projected: { minU: number; maxU: number; minV: number; maxV: number };
  recess: { rx0: number; rx1: number; ry0: number; ry1: number; rw: number; rh: number };
  nameplateTop: number;
}

interface HudTrayState {
  open: boolean;
  section: string;
  shelf?: string;
  folder?: string;
  mixTab?: string;
  page: number;
}

interface HudTraySection {
  id: string;
  label: string;
  command: string;
  args: Record<string, unknown>;
  ready: boolean;
}

interface HudTrayShelfDef {
  id: string;
  label: string;
}

interface HudTrayAddItem {
  id: string;
  title: string;
  about: string;
  size: readonly [number, number, number];
  faces?: number | undefined;
  playable: boolean;
  command: string;
  args: Record<string, unknown>;
  repKind?: string;
  synthFace?: string;
  instrumentId?: string;
  imgPath?: string;
  presetId?: string;
  bring?: boolean;
}

interface HudTrayShelf extends HudTrayShelfDef {
  items: HudTrayAddItem[];
}

interface HudTrayRoomBox {
  id: string;
  name: string;
  folder?: string;
  wall: string;
  things: Array<Partial<TableThing> & { slot?: number; kind: string }>;
  isPiece?: boolean;
  command: string;
  args: Record<string, unknown>;
}

interface HudTrayRoomFolder extends HudTrayShelfDef {
  items: HudTrayRoomBox[];
}

interface HudTrayTab extends HudRect {
  id: string;
  label: string;
  count: number;
  active: boolean;
  row: number;
  col: number;
  stagger: number;
}

interface HudTrayCell extends HudRect {
  kind: 'section' | 'thing' | 'room';
  id: string;
  command: string;
  args: Record<string, unknown>;
  label?: string;
  ready?: boolean;
  title?: string;
  about?: string;
  size?: readonly [number, number, number];
  faces?: number | undefined;
  playable?: boolean;
  available?: boolean;
  repKind?: string;
  synthFace?: string;
  instrumentId?: string;
  imgPath?: string;
  presetId?: string;
  bring?: boolean;
  name?: string;
  folder?: string;
  wall?: string;
  things?: Array<Partial<TableThing> & { slot?: number; kind: string }>;
  isPiece?: boolean;
}

interface HudTrayControl {
  id: string;
  name: string;
  type: 'slide' | 'switch' | 'choice' | 'action';
  value?: number;
  def?: number;
  min?: number;
  max?: number;
  marks?: readonly HudMark[] | null;
  shown: string;
  command: string;
  lever?: boolean;
}

interface HudTrayPlacedControl extends HudTrayControl, HudRect {}

interface HudTrayStrip {
  id: string;
  label: string;
  track: number;
  level: number;
  mute: boolean;
  solo: boolean;
  shown: string;
  command: string;
}

interface HudTrayStripButton extends HudRect {
  id: string;
  label: string;
  on: boolean;
}

interface HudTrayStripSlide extends HudRect {
  id: string;
  name: string;
  shown: string;
  value: number;
  min: number;
  max: number;
  def: number;
}

interface HudTrayPlacedStrip extends HudTrayStrip, HudRect {
  slide: HudTrayStripSlide;
  muteBtn: HudTrayStripButton | null;
  soloBtn: HudTrayStripButton | null;
}

interface HudTrayRoomThingBase {
  id: string;
  slot: number;
  kind: string;
  label: string;
  canTake: boolean;
  canAdjust: boolean;
}

interface HudTraySlotBtn extends HudRect {
  id: string;
  label: string;
  slot: number;
}

interface HudTrayRoomThing extends HudTrayRoomThingBase, HudRect {
  adjustBtn: HudTraySlotBtn | null;
  takeBtn: HudTraySlotBtn | null;
}

interface HudTrayFilmActionBase {
  id: string;
  label: string;
  command: string;
  args: Record<string, unknown>;
}

interface HudTrayFilmAction extends HudTrayFilmActionBase, HudRect {
  large: boolean;
}

interface HudTrayCameraBase {
  id: string;
  slot: number;
  label: string;
  lens: string;
  lookCmd: string;
  adjustCmd: string;
}

interface HudTrayCamera extends HudTrayCameraBase, HudRect {
  lookBtn: HudTraySlotBtn;
  adjustBtn: HudTraySlotBtn;
}

interface HudTraySongPartBase {
  index: number;
  name: string;
  bars: number;
  barsLabel: string;
  label: string;
  active: boolean;
  playing: boolean;
  command: string;
  args: Record<string, unknown>;
}

interface HudTraySongPart extends HudTraySongPartBase, HudRect {
  large: boolean;
}

interface HudTrayPagerBtn extends HudRect {
  id: string;
  label: string;
  disabled: boolean;
}

interface HudTrayPager {
  page: number;
  pageCount: number;
  prev: HudTrayPagerBtn;
  next: HudTrayPagerBtn;
}

interface HudTrayButton extends HudRect {
  id: string;
  label: string;
}

interface HudTrayLayout {
  kind: string;
  phone: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  headH: number;
  backBtn: HudTrayButton | null;
  closeBtn: HudTrayButton;
  tabs: HudTrayTab[];
  cells: HudTrayCell[];
  controls: HudTrayPlacedControl[];
  strips: HudTrayPlacedStrip[];
  roomThings?: HudTrayRoomThing[];
  actions: HudTrayFilmAction[];
  cameras: HudTrayCamera[];
  parts: HudTraySongPart[];
  pager: HudTrayPager | null;
  hasChoices: boolean;
  shelf?: string;
  folder?: string;
  mixTab?: string;
  songTitle?: string;
  swipeable?: boolean;
}

type HudTrayHit =
  | { kind: 'back' }
  | { kind: 'close' }
  | { kind: 'shelf' | 'folder' | 'mixTab'; id: string; shelf: string; folder: string; mixTab: string }
  | { kind: 'roomCtrl'; item: HudTrayPlacedControl; choiceIndex: number }
  | { kind: 'mixMute'; strip: HudTrayPlacedStrip }
  | { kind: 'mixSolo'; strip: HudTrayPlacedStrip }
  | { kind: 'mixSlide'; strip: HudTrayPlacedStrip }
  | { kind: 'roomThingAdjust'; thing: HudTrayRoomThing }
  | { kind: 'roomThingTake'; thing: HudTrayRoomThing }
  | { kind: 'filmAct'; action: HudTrayFilmAction }
  | { kind: 'camLook'; camera: HudTrayCamera }
  | { kind: 'camAdjust'; camera: HudTrayCamera }
  | { kind: 'songPart'; part: HudTraySongPart }
  | { kind: 'cell'; cell: HudTrayCell }
  | { kind: 'page'; delta: number }
  | { kind: 'case' };

interface HudTrayExtras {
  tableState?: TableState | null | undefined;
  song?: Song | null | undefined;
  A?: S88AppApi | null | undefined;
  C?: S88CApi | null | undefined;
  playing?: boolean;
  activeSection?: number;
  keeps?: boolean;
  soundEnabled?: boolean;
}

interface HudTrayUiState {
  hoverId?: string;
  hoverChoice?: number;
  dragId?: string;
  focusId?: string;
  swipePx?: number;
  reelSpin?: number;
  miniBounds?: ((kind: string, crop?: StandMiniCrop | null) => TableVec3[] | null) | null;
}

type HudEmitMiniFn = (
  kind: string,
  mx: number,
  my: number,
  mz: number,
  sc: number,
  angle: number,
  tilt?: number,
  crop?: StandMiniCrop | null,
  singer?: number | null,
) => void;

interface S88HudTrayApi {
  MIN_TARGET: number;
  SECTIONS: readonly HudTraySection[];
  SHELVES: readonly HudTrayShelfDef[];
  ROOM_FOLDERS: readonly HudTrayShelfDef[];
  WALL_IDS: readonly string[];
  WALL_MARKS: readonly HudMark[];
  STYLE_IDS: readonly string[];
  ROOM_PRESETS: ReadonlyArray<{ id: string; label: string; args: Record<string, unknown> }>;
  BARS_VALUES: readonly number[];
  MINI_FOCUS: Record<string, HudMiniFocus>;
  photoRect(c: HudRect): HudRect;
  titleSurfaceHex(kind: string): string;
  bestTurn(kindDef: { id?: string; repKind?: string; faces?: number | undefined; size?: readonly [number, number, number] } | null | undefined): number;
  fitMini(
    kindDef: { id?: string; repKind?: string; faces?: number | undefined; size?: readonly [number, number, number] } | null | undefined,
    cell: HudRect,
    lay: Pick<HudTrayLayout, 'w' | 'h'>,
    scale: number,
    hudDepth?: number,
    boundsFn?: ((kind: string, crop?: StandMiniCrop | null) => TableVec3[] | null) | null,
  ): HudMiniFit;
  shelfOf(thingDef: { id: string; shelf?: string } | null | undefined): string;
  addShelves(T: S88TabletopApi | null | undefined): HudTrayShelf[];
  roomBoxes(T: S88TabletopApi | null | undefined, starts?: readonly TableStartPreset[] | null): HudTrayRoomBox[];
  roomFolders(T: S88TabletopApi | null | undefined, starts?: readonly TableStartPreset[] | null): HudTrayRoomFolder[];
  roomControls(tableState: TableState | null | undefined, extras?: HudTrayExtras): HudTrayControl[];
  roomThingList(tableState: TableState | null | undefined, T: S88TabletopApi | null | undefined): HudTrayRoomThingBase[];
  mixStrips(tableState: TableState | null | undefined, song: Song | null | undefined, A: S88AppApi | null | undefined): HudTrayStrip[];
  filmData(tableState: TableState | null | undefined, T: S88TabletopApi | null | undefined): { actions: HudTrayFilmActionBase[]; cameras: HudTrayCameraBase[] };
  songsData(song: Song | null | undefined, extras?: HudTrayExtras): { title: string; parts: HudTraySongPartBase[] };
  layout(
    state: HudTrayState,
    viewport: HudViewport | null | undefined,
    T: S88TabletopApi | null | undefined,
    C?: S88CApi | null,
    starts?: readonly TableStartPreset[] | null,
    extras?: HudTrayExtras,
  ): HudTrayLayout;
  hit(lay: HudTrayLayout, u: number, v: number): HudTrayHit | null;
  paintFace(ctx: CanvasRenderingContext2D, w: number, h: number, pal: HudPalette, lay: HudTrayLayout, uiState?: HudTrayUiState): void;
  paintKeyOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, pal: HudPalette, lay: HudTrayLayout): void;
  emit3d(
    emit: HudEmitFn,
    lay: HudTrayLayout,
    scale: number,
    openProg: number,
    trayProg: number,
    spinAngle: number,
    faceTex: WebGLTexture | null,
    keyTex: WebGLTexture | null,
    emitMini: HudEmitMiniFn | null,
    thumbFor: ((id: string) => HudPicture | null) | null,
    uiState?: HudTrayUiState,
  ): void;
}

// ---------------------------------------------------------------------------
// Accessible backing tree (ui/room/hud/focus.js)
// ---------------------------------------------------------------------------

interface HudDeskControl extends RoomHudControl {
  wing?: boolean;
  x: number;
  z?: number;
  r?: number;
  kind?: string;
  legend?: string;
  strip?: unknown;
  round?: boolean;
  min?: number;
  max?: number;
  loop?: number | null;
  command?: string;
  args: { band?: string; slot?: number | null; k?: number | null };
}

interface HudDeskPanel {
  wing?: {
    field: number;
    module: number;
    active?: { slot:number };
    labs: ReadonlyArray<{slot:number; type:string}>;
  };
  pose?: { y: number; z: number; roll: number };
  words: ReadonlyArray<readonly [string, ...unknown[]]>;
  strips?: ReadonlyArray<{ x: number; at: { t: number; g?: number | null }; controls: readonly HudDeskControl[] }>;
  controls: readonly HudDeskControl[];
}

interface HudDeskEntry {
  panel: HudDeskPanel;
}

interface HudFocusItem {
  id: string;
  role: string;
  label: string;
  action?: string;
  disabled?: boolean;
  pressed?: boolean;
  checked?: boolean;
  group?: string;
  value?: number | undefined;
  valueText?: string | undefined;
  min?: number | undefined;
  max?: number | undefined;
  rect?: HudRect;
  q?: HudDeskControl | undefined;
}

interface HudFocusPlateEntry {
  slot: number;
  spec: HudPanelSpec;
  layout: HudPanelLayout;
  frame: HudRect;
}

interface HudFocusSnapshot {
  barred?: boolean;
  playing?: boolean;
  canUndo?: boolean;
  tray?: HudTrayLayout | null;
  plates?: readonly HudFocusPlateEntry[];
  ring?: readonly HudRingToken[];
  cabinets?: readonly HudFocusItem[];
  placeButtons?: ReadonlyArray<HudRect & { id: string; label: string }>;
}

interface HudEscapeState {
  placing?: boolean;
  trayOpen?: boolean;
  traySection?: string;
  platesCount?: number;
  ringOpen?: boolean;
  nearOpen?: boolean;
  selected?: boolean;
}

type HudEscapeAction =
  | 'cancel-place'
  | 'tray-back'
  | 'tray-close'
  | 'plate-close'
  | 'ring-close'
  | 'look-back'
  | 'deselect'
  | 'none';

interface HudFocusActions {
  dispatch?: (action: string) => void;
  onFocus?: (id: string, restoring?: boolean) => void;
  activate?: (id: string) => void;
  nudge?: (id: string, delta: number) => void;
}

interface HudFocusMount {
  sync(snapshot: HudFocusSnapshot): void;
  announce(text: string): void;
  moveFocus(delta: number): void;
  off(): void;
  focused(): string;
}

interface S88HudFocusApi {
  MIN_PX: number;
  order(snapshot: HudFocusSnapshot): HudFocusItem[];
  cabinets(
    things: readonly TableThing[],
    active: string,
    rect: (t: TableThing, q?: HudDeskControl) => HudRect,
    room: TapeRoomInstance,
  ): HudFocusItem[];
  escapeStep(state: HudEscapeState): HudEscapeAction;
  mount(container: HTMLElement, actions: HudFocusActions): HudFocusMount;
}

// ---------------------------------------------------------------------------
// Room HUD coordinator types (merged into S88RoomHudApi / RoomHudController)
// ---------------------------------------------------------------------------

type HudSynthHorn = [number, number, number];

interface HudSpotVisibility {
  openFrac: number;
  midBlocked: boolean;
  hornClear: boolean;
  inSafe: boolean;
  shortSide: number;
  minShort?: number;
  facingDeg: number;
  ok: boolean;
  box?: (HudScreenBox & { w: number; h: number }) | null;
  caseBox?: (HudScreenBox & { w: number; h: number }) | null;
}

interface HudSeenSpotResult {
  x: number;
  y: number;
  turn: number;
  horn: HudSynthHorn | null;
  view: TapeRoomView | null;
  vis: HudSpotVisibility;
}

interface HudFindSpotOpts {
  allowCamera?: boolean;
  strictWant?: boolean;
  fixedTurn?: number | undefined;
  horn?: HudSynthHorn | null;
}

interface HudPlaceButton extends HudRect {
  id: string;
  label: string;
  style: 'set' | 'cancel';
}

interface HudPlaceBtnStyle {
  mat: string;
  albedo: HudColor;
  ink: string;
  label: string;
}

interface HudActiveBox extends HudRect {
  tag: string;
  z0: number;
  z1: number;
}

interface HudPlacingState {
  kind: string;
  synthFace: string;
  singer?: number | undefined;
  imgPath: string;
  title: string;
  x: number;
  y: number;
  turn: number;
  horn: HudSynthHorn | null;
  userTurned: boolean;
  playable?: boolean | undefined;
}

interface HudRoomUiState {
  menu: { open: boolean; section: string; shelf: string; folder?: string };
  plates: number[];
  look?: { at: string; slot: number | null };
  throwing?: boolean;
  emit: ((kind: string, data: { open?: boolean; section?: string; shelf?: string; folder?: string; plates?: number[]; at?: string; slot?: number | null }) => void) | null;
}

interface HudMakeHost {
  barred?: boolean;
  playing?(): boolean;
  play?(): void;
  undo?(): void;
  canUndo?(): boolean;
  leave?(): void;
}

interface HudMakeOptions {
  room: TapeRoomInstance;
  stand: S88TableStandInstance | null | undefined;
  stage: HTMLElement;
  host?: HudMakeHost | null;
  run: (id: string, args?: Record<string, unknown>, merge?: string) => unknown;
  table: () => TableState | null | undefined;
  T: S88TabletopApi;
  C: S88CApi;
  A: S88AppApi;
  say?: (text: string) => void;
  startsHere?: () => readonly TableStartPreset[];
  where?: () => string;
  onBack?: () => void;
  onLook?: (data: { at?: string; slot?: number | null }) => void;
  onLock?: (data: { on?: boolean; slot?: number | null; pan?: number }) => void;
  onModal?: (modal: boolean) => void;
  isPlaying?: () => boolean;
  isRecording?: () => boolean;
  isNear?: () => boolean;
  /** the slot of the thing that is chosen */
  chosen?: () => number | undefined;
  onThrow?: () => void;
  selected?: () => unknown;
  deselect?: () => void;
  zoom?: (factor: number) => void;
  patch?: (fromSlot: number) => void;
  worn?: (slot: number) => { told?: readonly number[] } | null | undefined;
  onControl?: (slot: number, q: HudDeskControl, delta?: number) => void;
}

interface S88RoomFilmApi {
  slotOf(ref?: string): number;
  preview(slot: number, wake?: () => void): HTMLCanvasElement | null;
  list(): Array<{ ref: string; name: string }>;
}

interface S88UiApi {
  arrange?: { at?: number };
}

// ---------------------------------------------------------------------------
// Interface merges onto existing globals declared in table.d.ts / video-synth.d.ts
// (NEVER duplicate `declare var` for globals declared in other .d.ts files!)
// ---------------------------------------------------------------------------

interface TableThing {
  made?: Record<string, string>;
  face?: string;
  _table?: TableState | null;
}

interface TableState {
  bars?: number;
  frailty?: number;
  gestures?: unknown[];
  pour?: unknown;
  level?: number;
}

interface TableStandsApi {
  faceSize?(face: string): TableVec3 | null;
}

interface S88BenchKind {
  main?: string;
  wears?: boolean;
  belt?: boolean;
  prints?: boolean;
  faces?: number;
}

interface S88TabletopApi {
  THINGS: S88BenchKind[];
  STYLES: readonly string[];
  TRAY: number;
  seqKinds?: readonly string[];
  solidsOf(thing: Pick<TableThing, 'kind'> & Partial<TableThing>): TableSolidSpec[];
  sizeOf(thing: Pick<TableThing, 'kind'> & Partial<TableThing>): TableVec3;
  cased(o: { box: readonly [number, number, number]; horn?: HudSynthHorn | null }): TableSolidSpec[];
  lift(box: readonly [number, number, number]): number;
  frame(box: readonly [number, number, number]): { foot: number };
}

interface TapeRoomState {
  right?: TableVec3;
  up?: TableVec3;
  dir?: TableVec3;
  eye?: TableVec3;
  vp?: unknown;
  calls?: number;
  renewed?: (() => void) | null;
  studio?: { room?(): readonly [number, number, number, number] };
}

interface TapeRoomInstance {
  farthest?: boolean;
  picture(src: TexImageSource): HudPicture;
  hud(hook: S88TapeRoomHudHook | null): void;
  floor(x: number, y: number, h?: number, view?: TapeRoomView | null): TableVec2 | null;
  zoom(x: number, y: number, by: number, quick?: boolean): void;
  projectAt?(pt: TableVec3, view?: TapeRoomView | null): TableVec3 | null;
  eyeAt?(view?: TapeRoomView | null): TableVec3;
  clampView?(view: TapeRoomView, extra?: readonly [number, number, number, number]): TapeRoomView;
  setView?(view: TapeRoomView, quick?: boolean): void;
  projectBox?(slot: number): HudScreenBox | null;
  visibleOcclusion?(slot: number): ReadonlyArray<{ id: string; coverage: number }>;
  frameSlot?(slot: number, rect: { left: number; top: number; right: number; bottom: number }, opts?: { fill?: number; minFill?: number }): HudScreenBox | null;
}

interface RoomHudController {
  dispatch(action: string): boolean;
  sound: HudSoundVoice | null;
  activeBoxes(): HudActiveBox[];
  placing(): (HudPlacingState & { buttons: HudPlaceButton[] }) | null;
  plateRects(): Array<HudRect & { slot: number }>;
  busy(): boolean;
}

interface S88RoomHudApi {
  make(o: HudMakeOptions): RoomHudController;
  placePlate(thingBox: HudScreenBox, plateW: number, plateH: number, vp: HudViewport, existingCount?: number): { x: number; y: number; side: string; panPx: number };
  checkOverlap3d(boxes: readonly HudActiveBox[]): Array<[string, string]>;
  safeAreaFor(vp: HudViewport | null | undefined, forPlacement?: boolean): { left: number; top: number; right: number; bottom: number };
  spotVisibility(
    x: number,
    y: number,
    box: readonly [number, number, number],
    room: TapeRoomInstance | null | undefined,
    flatsList: readonly TableFlat[],
    vp: HudViewport | null | undefined,
    viewOpt?: TapeRoomView | null,
    forPlacement?: boolean,
    turnDeg?: number,
    hornOpt?: HudSynthHorn | null,
  ): HudSpotVisibility;
  findSeenSpot(
    kindId: string,
    synthFace: string,
    wantXY: HudVec2 | null | undefined,
    room: TapeRoomInstance | null | undefined,
    tableState: TableState | null | undefined,
    T: S88TabletopApi | null | undefined,
    vp: HudViewport | null | undefined,
    opts?: HudFindSpotOpts,
  ): HudSeenSpotResult;
  findFreeSpot(
    kindId: string,
    synthFace: string,
    wantXY: HudVec2 | null | undefined,
    room: TapeRoomInstance | null | undefined,
    tableState: TableState | null | undefined,
    T: S88TabletopApi | null | undefined,
    vp: HudViewport | null | undefined,
    opts?: HudFindSpotOpts,
  ): [number, number];
  SYNTH_HORN: readonly [number, number, number];
  defaultSynthHorn(box: readonly [number, number, number], side?: number): HudSynthHorn;
  facingTurnToEye(x: number, y: number, eye: HudVec3 | null | undefined): number;
  facingErrorDeg(x: number, y: number, turnDeg: number, eye: HudVec3 | null | undefined): number;
  placePrompt(touch: boolean): string;
  placeButtonsLayout(p: { x: number; y: number }, room: TapeRoomInstance | null | undefined, vp: HudViewport | null | undefined): HudPlaceButton[];
  PLACE_BTN_STYLE: Record<'set' | 'cancel', HudPlaceBtnStyle>;
}

interface S88RoomDeskApi {
  entryOf(t: TableThing, room: TapeRoomInstance): HudDeskEntry | null | undefined;
}

interface S88RoomHandApi {
  reading(q: RoomHudControl): number;
}

interface S88RoomPartsApi {
  need(...names: string[]): Promise<void>;
}

interface S88AppApi {
  tabletopAstray?(song?: Song): number[];
  tabletopBeats?(): ReadonlyArray<{ name: string }>;
}

interface Section {
  name?: string;
}

interface Song {
  _sectionIndex?: number;
}

// ---------------------------------------------------------------------------
// Global declarations unique to ui/room/hud/ (none duplicated in other .d.ts)
// ---------------------------------------------------------------------------

declare var S88HudSprings: S88HudSpringsApi;
declare var S88HudSound: S88HudSoundApi;
declare var S88HudLabel: S88HudLabelApi;
declare var S88HudSlide: S88HudSlideApi;
declare var S88HudSwitch: S88HudSwitchApi;
declare var S88HudChoice: S88HudChoiceApi;
declare var S88HudPanel: S88HudPanelApi;
declare var S88HudRing: S88HudRingApi;
declare var S88HudTray: S88HudTrayApi;
declare var S88HudFocus: S88HudFocusApi;
declare var S88RoomFilm: S88RoomFilmApi | undefined;
declare var S88Ui: S88UiApi | undefined;
