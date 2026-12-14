// HELP, the manual and its tutorials (ui/os/app/help.js, ui/os/hires/pages/v-help.js; the data in ui/manual)

/** a part of a page, as the manual explains it: the commands that live there */
/** pic: a moving picture of a cube drawn under its words (v-help.js's PICS: frames, point, path, step, wrap, origin, ribbon,
 * harmony, rhythm) */
interface HelpArea { name: string; where?: string; text: string; cmds: string[]; pic?: string }
/** one task, step by step */
interface HelpHowto { key?: string; title: string; steps: string[] }
/** a chapter: a page of the machine (or THE MACHINE, what is everywhere) */
interface HelpChapter { key: string; title: string; lead: string; about: string[]; areas: HelpArea[]; howto: HelpHowto[]; parts?: string }
/** an icon family in the glossary: each icon, what it is a picture of */
interface HelpIconFamily { family: string; title: string; icons: { name: string; is: string }[] }
/** a tutorial's step: done when cmd (or one of cmds) runs, with args among its arguments if given; try: an example of
 *  the rest of its arguments (what the test runs it with) */
interface LoopRuler { bars:number; steps:number; len:number; track:string }
interface HelpStep { mark?:{side:'left'|'right';span:number}; sweep?:{track:number;left:string;right:string}; listen?:string[]; loopTrack?:number; steps?:{track:number;count?:number;section?:number;compare?:number}; hits?:number[]; pointer?:number[]; focus?:string; miss?:string; done?:string; touch?: [string,string]; part?: {k:number;t:number;separate?:boolean;range?:[number,number];check?:'notes'|'beats'}; guide?:string; bar?: number; clipBar?: number; trimFrom?:number; midFade?:boolean; clipState?: 'mirror'|'bypassed'|'dissolve'; painting?: boolean; clipTool?: string; text: string; cmd?: string; cmds?: string[]; args?: Record<string, unknown>; try?: Record<string, unknown>; page?: string }
/** a tutorial: a first song, step by step; page: where it starts */
interface HelpTutorial { order?:number; chapters?: string[]; finish?: string; key: string; title: string; about: string; page?: string; steps: HelpStep[] }
/** THE BLOCKS: a microcode's node kinds, a page each (its ports and settings as text) */
interface HelpBlockFamily { key: string; title: string; about: string; nodes: { type: string; group: string; about: string; ins: string; outs: string; params: string }[] }
interface HelpApi {
  CHAPTERS: string[];
  /** the chapters after the pages': icons, blocks, tutorials */
  EXTRA: string[];
  titleOf(key: string): string;
  /** THE BLOCKS, read from the three microcodes' tables */
  blocks(): HelpBlockFamily[];
  ch: Record<string, HelpChapter>;
  icons: HelpIconFamily[];
  preview(t:HelpTutorial):void;
  tuts: HelpTutorial[];
  ready: Promise<void> | null;
  /** fetch the manual (once) */
  load(): Promise<void>;
  /** where a command is explained */
  find(id: string): { ch: string; area: string } | null;
  /** the icon of a chapter about a part of a page (GENRE DESIGN on DESIGN); '' for a page's own chapter */
  partIcon(key: string): string;
  /** the tutorial under way, and the step it is on */
  tut(): HelpTutorial | null;
  step(): HelpStep | null;
  stepGoal(): {count:number;total:number;focus:string;marks:number[];hint:string} | null;
  drumGoal(): {pad:number; label:string; missing:number[]; extra:number[]; count:number; total:number; hint:string} | null;
  noteTool(): {focus:string;hint:string}|null;
  noteGoal(): {count:number;total:number;first:number;last:number;pitch?:number;edge?:number;hint:string;repair:boolean}|null;
  noteScroll(start:number,visible:number):number;
  arrangeGoal(): {ready:boolean;hint:string;undo?:boolean;count?:string;ruler?:LoopRuler}|null;
  watchWrite(cmd:'file.save'|'file.export',write:Promise<Uint8Array|null>):Promise<Uint8Array|null>;
  markGoal():{hint:string;progress:number}|null;
  sweepGoal():{hint:string;progress:number;direction:number;track:number;wrongTrack:boolean}|null;
  listening():{section:number;hint:string;progress:number}|null;
  stepReady():boolean;
  fadeHint():string;
  guideBar():number|undefined;
  trimGoal():{start:number;bars:number;wanted:number;k:number}|null;
  clipTarget(s:HelpStep): {k:number; need:'trim'|'place'|'mirror'|'bypass'|'restore'|'dissolve'|null} | null;
  partAction(part:NonNullable<HelpStep['part']>): 'cell.editNotes'|'cell.copyNotes'|null;
  /** the command of the control under the pointer (the surface says: F1 looks it up) */
  hovered(): string;
}
interface S88AppApi {
  help: HelpApi;
}

interface IconDraft {
  name: string; n: number; base: string[]; pixels: string[]; back: string[][]; forward: string[][];
}
interface IconEditor {
  names: string[];
  current: IconDraft | null;
  ink: string; tool: string;
  sizes(name: string): number[];
  source(name: string, n: number): string[];
  install(name: string, n: number, px: string[] | null): void;
  load(): void;
  saved(d: IconDraft): string[];
  stroke(d: IconDraft, pts: number[][], tool: string, ink: string): string[];
  open(name: string, size?: number): void;
}
interface S88AppApi { iconEditor: IconEditor }
interface S88ScreenApi { iconEditor(r: Rect, small: boolean): void }
