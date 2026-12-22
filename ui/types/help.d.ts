// HELP, the manual (ui/os/app/help.js; the data in ui/manual). Not loaded by the page.

/** a part of a page, as the manual explains it: the commands that live there */
/** pic: a moving picture of a cube under its words (frames, point, path, step, wrap, origin, ribbon,
 * harmony, rhythm) */
interface HelpArea { name: string; where?: string; text: string; cmds: string[]; pic?: string }
/** one task, step by step */
interface HelpHowto { key?: string; title: string; steps: string[] }
/** a chapter: a page of the machine (or THE MACHINE, what is everywhere) */
interface HelpChapter { key: string; title: string; lead: string; about: string[]; areas: HelpArea[]; howto: HelpHowto[]; parts?: string }
/** an icon family in the glossary: each icon, what it is a picture of */
interface HelpIconFamily { family: string; title: string; icons: { name: string; is: string }[] }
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
  ready: Promise<void> | null;
  /** fetch the manual (once) */
  load(): Promise<void>;
  /** where a command is explained */
  find(id: string): { ch: string; area: string } | null;
  /** the icon of a chapter about a part of a page (GENRE DESIGN on DESIGN); '' for a page's own chapter */
  partIcon(key: string): string;
  /** the command of the control under the pointer (whoever shows the controls says: F1 looks it up) */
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
  traced(d: IconDraft, pts: number[][], tool: string, ink: string): string[];
  open(name: string, size?: number): void;
}
interface S88AppApi { iconEditor: IconEditor }
