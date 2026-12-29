import type { Call, Found, HelpSource, Hint, Json, vouch } from '../command-kit/index.js';

/** A complete SPL block with the library imports in scope at its end. */
export interface PlayableDocCell {
  /** Zero-based position among playable cells. */
  readonly index: number;
  /** One-based line of the opening fence. */
  readonly line: number;
  readonly flags: string[];
  readonly code: string;
  readonly uses: string[];
  readonly heading: string;
}

/** One heading entry in a parsed Markdown chapter. */
export interface DocHeading {
  readonly level: number;
  readonly heading: string;
  readonly line: number;
}

/** Markdown source and its top-level navigation and playback data. */
export interface ParsedPlayableDoc {
  readonly id: string;
  readonly title: string;
  readonly headings: DocHeading[];
  readonly cells: PlayableDocCell[];
  readonly text: string;
}

/** Options for parsePlayableDoc. */
export interface ParsePlayableDocOptions {
  readonly id?: string;
  readonly title?: string;
}

/** Read top-level headings and closed SPL fences (returns a fresh copy). Does not run the code. */
export declare function parsePlayableDoc(markdown: string, opts?: ParsePlayableDocOptions): ParsedPlayableDoc;

/** A result preview. The score counts distinct matching query terms. */
export interface ChapterMatch {
  readonly id: string;
  readonly title: string;
  readonly headings: DocHeading[];
  readonly cells: number;
  readonly score: number;
}

/** Options for createContextualHelp. */
export interface ContextualHelpOptions {
  readonly graph: HelpSource;
  readonly docs?: readonly (string | ParsedPlayableDoc)[];
  readonly locale?: { has?(id: string): boolean; t(id: string): string };
}

/** Detailed contextual help response for a command. */
export interface CommandHelpResult {
  readonly id: string;
  readonly exists: boolean;
  readonly label: string;
  readonly doc: string;
  readonly enabled: boolean;
  readonly why: string;
  readonly way: Call[] | null;
  readonly next: Hint[];
  readonly docs: ChapterMatch[];
}

/** Contextual help facade returned by createContextualHelp. */
export interface ContextualHelp {
  helpFor(commandId: string, args?: Readonly<Record<string, Json | undefined>>): CommandHelpResult;
  search(query: string): { readonly query: string; readonly commands: Found[]; readonly chapters: ChapterMatch[] };
  next(): Hint[];
  close(): void;
  readonly vouch: typeof vouch;
}

/** Link help for live commands to at most five related chapters. Call close() when the view unmounts. */
export declare function createContextualHelp(opts: ContextualHelpOptions): ContextualHelp;

/** First paragraph line and locally declared symbols for a kit. */
export interface KitSummary {
  readonly name: string;
  readonly version: string;
  readonly summary: string;
  readonly exports: string[];
  readonly skillLines: number;
}

/** Read a kit by ID or a local directory in Node. Follows sibling type declaration files. */
export declare function generateKitSummary(kitIdOrDir: string): Promise<KitSummary>;
