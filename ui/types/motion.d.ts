// MOTION and SOLID, the picture programs that move (docs/ROADMAP.md 2): their types, loose where the cores are plain
// data and arithmetic. The cores: ui/os/app/motion-core.js, solid-core.js; the scenes in the song, the commands and
// the source: ui/os/app/motion.js; the views: ui/os/hires/pages/v-motion.js, ui/os/lores/lo-motion.js.

/** a key: the whole pose at a time in sixteenths */
interface MotionKey { t: number; x: number; y: number; z: number; s: number; r: number; rx: number; ry: number; p: number; ease: string; wait: number; [k: string]: any }
/** a shape (flat) or a solid on the stage */
interface MotionShape { kind: string; col: number; fill: number; w: number; h: number; n: number; pts: number[][]; text: string; face?: number; fit?: number; clip: number; path: number[][]; follow: number; vel: number; pitch: string; shade: string; dither: number; keys: MotionKey[]; [k: string]: any }
/** a scene: the stage, its length in bars, the camera and the lights */
interface MotionScene { variation?:VidMangle; pal?: number[]; panel?: Pick<SubPanel, 'src' | 'controls'>; name: string; slot: number; bars: number; loop: number; bg: number; track: number; shapes: MotionShape[]; cam: { yaw: number; pitch: number; eye: number }; lights: { az: number; el: number; level: number }[]; amb: number; camKeys?: MotionCamKey[]; [k: string]: any }
/** a camera key (43.34): the camera, the room and the two lights at a time */
interface MotionCamKey { t: number; ease: string; yaw: number; pitch: number; eye: number; amb: number; az0: number; el0: number; level0: number; az1: number; el1: number; level1: number; [k: string]: any }
/** a frame drawn: 320 by 200 palette indexes, what it cost in the chip's cycles */
interface MotionFrame { px: Uint8Array; pixels: number; cost: number; tris: number; [k: string]: any }
/** window.S88Motion (pure) */
interface S88MotionApi { [k: string]: any; render(sc: MotionScene, t: number, o?: any): MotionFrame }
/** window.S88Solid (pure) */
interface S88SolidApi { [k: string]: any }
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
  sceneNames(s:Song):string[];
  sceneRoute(s:Song,k:number):string;
  nextScene(s:Song): number;
  pictureSlots(s:Song): number[];
  sceneTitle(sc: MotionScene): string;
  scenePattern(s:Song,sc:MotionScene): Pattern | null;
  draft(src:string,base:Song,k:number,values?:Record<string,PanelValue>,libraries?:Map<string,string>, revision?: PictureRevision):Promise<PictureBuild>;
  slotScene(s: Song, slot: number): number; [k: string]: any }
/** window.S88SolidLib (pure): SOLID's LIBRARY, its folders and items, a model brought in */
interface S88SolidLibApi { [k: string]: any }
interface Window { S88Motion: S88MotionApi; S88Solid: S88SolidApi; S88SolidLib: S88SolidLibApi }
interface S88AppApi { motion: MotionApp }
interface S88ScreenApi {
  openPictureScript(name:string,ch?:number,clip?:{ch:number;bar:number}):void;
  wipeChoice(k:number|null,id:number):{cmd:string,args:CommandArgs,tip:string,click:()=>void};
  wipeScriptButton(id:number,ch:number):ButtonOpts|null;
  chipPictures():(ReturnType<S88ScreenApi["newTitle"]> & {hint:string;tip?:string})[];
  newTitle():{label:string;icon:string;cmd:string;args:CommandArgs;act:()=>void};
  backdropButton(generator:number,clip?:{ch:number;bar:number}):ButtonOpts|null;
  editorPreview(kind:string,touch?:boolean):ButtonOpts;
  layerDefaults(paint:boolean):{label:string;cmd:string;args:{ch:number}}[];
  layerEye(s:Song,ch:number):ButtonOpts;
  sequenceScene(ch:number,k:number|null):{label:string;icon:string;edit:ButtonOpts|null}|null;
  pixelScriptButton(ch:number,key:string):ButtonOpts|null;
  pictureAction(current:boolean): ButtonOpts;
  pictureControls(d:PictureDraft,x:number,y:number,w:number,scene?:boolean):number;
  pictureFrame(draft:PictureDraft,x:number,y:number,w:number,h:number): MotionFrame;
  sceneStrip(x:number,y:number,w:number,h:number):void;
  sceneItems<T extends {args?:CommandArgs}>(items:T[]): (T & {thumbnail?:()=>RgbaCanvas|null})[];
  sceneStill(s: Song, k: number, at: number): RgbaCanvas | null;
  /** the views of VID a program brings: its canvas and its panel, by the view's name */
  vidViews: Record<string, { canvas(x: number, y: number, w: number, h: number): void; panel(x: number, y: number, w: number, h: number): void }>;
}
interface UiState { motion?: { scene: number; sel: number; at: number; tool: string; tab: string } }
interface VidVideo { motion?: (MotionScene | null)[] }
interface VidApi {
  /** the scene that plays into this slot (43.33): the clip under it (the slot's own, or a blank one), its scene list
   * for the chip, its time now in 256ths of a sixteenth (null: the song's own clip plays) */
  liveScene?(s: Song, slot: number): { clip: any; list: Int32Array; t: number } | null;
  libTarget(o?: any): any;
}
