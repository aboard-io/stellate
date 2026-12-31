// MOTION, the picture programs that move (docs/ROADMAP.md 2): their types, loose where the cores are plain
// data and arithmetic. The cores: ui/os/app/motion-core.js; the scenes in the song, the commands and
// the source: ui/os/app/motion.js.

/** a key: the whole pose at a time in sixteenths */
interface MotionKey { t: number; x: number; y: number; s: number; r: number; p: number; ease: string; wait: number; [k: string]: unknown }
/** a shape on the stage */
interface MotionShape { kind: string; col: number; fill: number; w: number; h: number; n: number; pts: number[][]; text: string; face?: number; fit?: number; clip: number; path: number[][]; follow: number; vel: number; pitch: string; keys: MotionKey[]; [k: string]: unknown }
/** a scene: the stage, its length in bars, and its shapes */
interface MotionScene {  pal?: number[]; panel?: Pick<SubPanel, 'src' | 'controls'>; name: string; slot: number; bars: number; loop: number; bg: number; track: number; shapes: MotionShape[]; [k: string]: unknown }
/** a frame drawn: palette indexes and rendering statistics */
interface MotionFrame { px: Uint8Array; pixels: number; cost: number; tris: number; [k: string]: unknown }
/** window.S88Motion (pure) */
interface S88MotionApi { [k: string]: any; render(sc: MotionScene, t: number, o?: any): MotionFrame }
/** window.S88App.motion */
interface PictureRevision {
  slot: number; palette: Map<number, number>; changed: boolean;
}
interface PictureBuild {
  colours: Map<number,number>; result:SplResult; song:Song; widgets:ScriptWidget[]; selection:{sel:number;at:number};
}
interface PictureDraft extends PictureBuild {
  revision?: PictureRevision; source:boolean; values:Record<string,PanelValue>; libraries:Map<string,string>;
  src:string; base:Song; k:number; at:number; playing:boolean; clock:number; error:string;
}
interface MotionApp {
  atStep(s:Song,k:number,t:number,surface?:DrawingSurface):ReturnType<MotionApp["render"]>;
  sceneNames(s:Song):string[];
  sceneRoute(s:Song,k:number):string;
  nextScene(s:Song): number;
  pictureSlots(s:Song): number[];
  sceneTitle(sc: MotionScene): string;
  scenePattern(s:Song,sc:MotionScene): Pattern | null;
  draft(src:string,base:Song,k:number,values?:Record<string,PanelValue>,libraries?:Map<string,string>, revision?: PictureRevision):Promise<PictureBuild>;
  slotScene(s: Song, slot: number): number; [k: string]: any }
interface Window { S88Motion: S88MotionApi; }
interface S88AppApi { motion: MotionApp }
interface UiState { motion?: { scene: number; sel: number; at: number } }
