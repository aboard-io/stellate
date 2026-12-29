export interface PlayableDocCell {
  index: number;
  line: number;
  flags: string[];
  code: string;
  uses: string[];
  heading: string;
}

export interface ParsedPlayableDoc {
  id: string;
  title: string;
  headings: Array<{ level: number; heading: string; line: number }>;
  cells: PlayableDocCell[];
  text: string;
}

export declare function parsePlayableDoc(markdown: string, opts?: { id?: string; title?: string }): ParsedPlayableDoc;
export declare function createContextualHelp(opts: {
  graph: any;
  docs?: Array<string | ParsedPlayableDoc>;
  locale?: { has?(id: string): boolean; t(id: string, args?: any): string };
}): {
  helpFor(commandId: string, args?: Record<string, any>): {
    id: string;
    exists: boolean;
    label: string;
    doc: string;
    enabled: boolean;
    why: string;
    way: any;
    next: any[];
    docs: any[];
  };
  search(query: string): { query: string; commands: any[]; chapters: any[] };
  next(): any[];
  vouch(...args: any[]): any;
};
export interface KitSummary {
  name: string;
  version: string;
  summary: string;
  exports: string[];
  skillLines: number;
}

export declare function generateKitSummary(kitIdOrDir: string): Promise<KitSummary>;
