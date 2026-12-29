import type { Call, Found, HelpSource, Hint, vouch } from '../command-kit/index.js';

/** A complete SPL block with the library imports in scope at its end. */
export interface PlayableDocCell {
  /** Zero-based position among playable cells. */
  index: number;
  /** One-based line of the opening fence. */
  line: number;
  flags: string[];
  code: string;
  uses: string[];
  heading: string;
}

/** Markdown source and its top-level navigation and playback data. */
export interface ParsedPlayableDoc {
  id: string;
  title: string;
  headings: Array<{ level: number; heading: string; line: number }>;
  cells: PlayableDocCell[];
  text: string;
}

/** Read top-level headings and closed SPL fences. Does not run the code. */
export declare function parsePlayableDoc(markdown: string, opts?: { id?: string; title?: string }): ParsedPlayableDoc;

/** A result preview. The score counts distinct matching query terms. */
export interface ChapterMatch {
  id: string;
  title: string;
  headings: ParsedPlayableDoc['headings'];
  cells: number;
  score: number;
}

/** Link help for live commands to at most five related chapters. Call close() when the view unmounts. */
export declare function createContextualHelp(opts: {
  graph: HelpSource;
  docs?: readonly (string | ParsedPlayableDoc)[];
  locale?: { has?(id: string): boolean; t(id: string): string };
}): {
  helpFor(commandId: string, args?: Record<string, unknown>): {
    id: string;
    exists: boolean;
    label: string;
    doc: string;
    enabled: boolean;
    why: string;
    way: Call[] | null;
    next: Hint[];
    docs: ChapterMatch[];
  };
  search(query: string): { query: string; commands: Found[]; chapters: ChapterMatch[] };
  next(): Hint[];
  close(): void;
  vouch: typeof vouch;
};

/** First paragraph line and locally declared symbols for a kit. */
export interface KitSummary {
  name: string;
  version: string;
  summary: string;
  exports: string[];
  skillLines: number;
}

/** Read a kit by ID or a local directory in Node. Follows sibling type declaration files. */
export declare function generateKitSummary(kitIdOrDir: string): Promise<KitSummary>;
